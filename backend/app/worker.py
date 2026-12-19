from datetime import datetime, timedelta, timezone
from celery import Celery

from .config import settings
from .database import SessionLocal
from .models import Device, DeviceCommand, EmiAccount, EmiSchedule, Notification
from .services.policy_engine import create_signed_command, get_active_policy, has_valid_consent

celery_app = Celery("phonefin_worker", broker=settings.redis_url, backend=settings.redis_url)


@celery_app.task(name="phonefin.evaluate_overdue_and_reminders")
def evaluate_overdue_and_reminders() -> dict:
    """
    Periodic background task:
    1. Evaluates EMI schedules for due/overdue accounts.
    2. Queues scheduled notifications.
    3. Evaluates policy stages & dispatches signed commands only when consent + policy rules pass.
    """
    db = SessionLocal()
    now = datetime.now(timezone.utc)
    today = now.date()
    reminders_created = 0
    commands_created = 0

    try:
        active_accounts = (
            db.query(EmiAccount)
            .filter(EmiAccount.status.in_(["Active", "Overdue"]))
            .all()
        )
        for account in active_accounts:
            if account.status == "Disputed":
                continue
            schedules = (
                db.query(EmiSchedule)
                .filter(EmiSchedule.emi_account_id == account.id, EmiSchedule.status != "Paid")
                .order_by(EmiSchedule.due_date.asc())
                .all()
            )
            if not schedules:
                continue
            earliest = schedules[0]
            days_until = (earliest.due_date - today).days

            if days_until in (7, 3, 1, 0):
                db.add(
                    Notification(
                        id=f"NTF-{account.id}-{earliest.sequence}-{today.isoformat()}",
                        tenant_id=account.tenant_id,
                        customer_id=account.customer_id,
                        emi_account_id=account.id,
                        channel="push",
                        template="emi_due_reminder",
                        message=f"EMI #{earliest.sequence} of Rs.{earliest.amount_due:.0f} is due on {earliest.due_date}.",
                        scheduled_at=now,
                        sent_at=now,
                        delivery_status="Sent",
                    )
                )
                reminders_created += 1

            if earliest.due_date < today:
                earliest.status = "Overdue"
                account.status = "Overdue"
                dpd = (today - earliest.due_date).days
                policy = get_active_policy(db, account.tenant_id)
                device = db.query(Device).filter(Device.id == account.device_id).first()
                if policy and device and device.enrollment_state == "Active" and device.is_supported_model:
                    if has_valid_consent(db, account.id):
                        rules = policy.rules_json or {}
                        full_days = int(rules.get("full_restrict_days_after_due", 15))
                        partial_days = int(rules.get("partial_restrict_days_after_due", 7))
                        notice_days = int(rules.get("notice_days_after_due", 3))

                        target_action = None
                        if dpd >= full_days and device.restriction_state != "Full Restricted":
                            target_action = "FULL_RESTRICT"
                        elif dpd >= partial_days and device.restriction_state not in (
                            "Partial Restricted",
                            "Full Restricted",
                        ):
                            target_action = "PARTIAL_RESTRICT"
                        elif dpd >= notice_days and device.restriction_state == "Active":
                            target_action = "ISSUE_NOTICE"

                        if target_action:
                            create_signed_command(
                                db,
                                tenant_id=account.tenant_id,
                                device=device,
                                action=target_action,
                                policy_version=policy.policy_version,
                                actor_id="system:celery_worker",
                                reason=f"Automated policy evaluation at {dpd} DPD",
                                idempotency_key=f"{device.id}:{target_action}:{today.isoformat()}",
                            )
                            commands_created += 1

        # Mark expired queued/sent commands
        expired_cmds = (
            db.query(DeviceCommand)
            .filter(DeviceCommand.status.in_(["Queued", "Sent"]), DeviceCommand.expires_at < now)
            .all()
        )
        for cmd in expired_cmds:
            cmd.status = "Expired"

        # Mark unreachable devices if no check-in in 48 hours
        cutoff = now - timedelta(hours=48)
        stale_devices = (
            db.query(Device)
            .filter(
                Device.enrollment_state == "Active",
                Device.last_checkin_at.isnot(None),
                Device.last_checkin_at < cutoff,
            )
            .all()
        )
        for dev in stale_devices:
            dev.restriction_state = "Unreachable"

        db.commit()
    finally:
        db.close()

    return {"reminders_created": reminders_created, "commands_created": commands_created}
