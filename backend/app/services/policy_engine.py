import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional
from sqlalchemy.orm import Session

from ..models import (
    ConsentRecord,
    Device,
    DeviceCommand,
    EmiAccount,
    EmiSchedule,
    RestrictionPolicy,
)
from ..security import sign_device_command
from .audit import record_audit


def get_active_policy(db: Session, tenant_id: str) -> Optional[RestrictionPolicy]:
    policy = (
        db.query(RestrictionPolicy)
        .filter(RestrictionPolicy.tenant_id == tenant_id, RestrictionPolicy.active.is_(True))
        .order_by(RestrictionPolicy.effective_from.desc())
        .first()
    )
    if policy:
        return policy
    return (
        db.query(RestrictionPolicy)
        .filter(RestrictionPolicy.tenant_id.is_(None), RestrictionPolicy.active.is_(True))
        .order_by(RestrictionPolicy.effective_from.desc())
        .first()
    )


def create_signed_command(
    db: Session,
    *,
    tenant_id: str,
    device: Device,
    action: str,
    policy_version: str,
    actor_id: str,
    reason: str,
    extra_payload: Optional[dict] = None,
    idempotency_key: Optional[str] = None,
    ttl_hours: int = 72,
) -> DeviceCommand:
    if not device.is_supported_model:
        raise ValueError("Unsupported device model/build cannot receive restriction commands (FR-017)")

    cmd_id = f"CMD-{uuid.uuid4().hex[:12].upper()}"
    idem_key = idempotency_key or f"{device.id}:{action}:{uuid.uuid4().hex[:10]}"
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(hours=ttl_hours)

    sig = sign_device_command(
        command_id=cmd_id,
        device_id=device.id,
        action=action,
        policy_version=policy_version,
        issued_at_iso=now.isoformat(),
        expires_at_iso=expires_at.isoformat(),
        idempotency_key=idem_key,
    )

    payload = {
        "command_id": cmd_id,
        "device_id": device.id,
        "action": action,
        "policy_version": policy_version,
        "issued_at": now.isoformat(),
        "expires_at": expires_at.isoformat(),
        "idempotency_key": idem_key,
        "reason": reason,
        **(extra_payload or {}),
    }

    cmd = DeviceCommand(
        id=cmd_id,
        tenant_id=tenant_id,
        device_id=device.id,
        action=action,
        payload_version="1.0",
        policy_version=policy_version,
        idempotency_key=idem_key,
        signature=sig,
        payload_json=payload,
        status="Queued",
        issued_at=now,
        expires_at=expires_at,
    )
    db.add(cmd)
    device.restriction_state = "Command Pending"

    record_audit(
        db,
        tenant_id=tenant_id,
        actor_id=actor_id,
        action=f"device_command.{action.lower()}",
        entity_type="device_command",
        entity_id=cmd_id,
        reason=reason,
        metadata={"device_id": device.id, "policy_version": policy_version},
    )
    return cmd


def evaluate_emi_and_maybe_restore(
    db: Session,
    *,
    emi_account: EmiAccount,
    actor_id: str,
    reason: str,
) -> Optional[DeviceCommand]:
    """
    Recomputes EMI account status from authoritative verified payments/schedules.
    If no overdue installments remain and device was restricted/noticed,
    automatically creates a RESTORE_ACCESS command (FR-032).
    """
    schedules = (
        db.query(EmiSchedule)
        .filter(EmiSchedule.emi_account_id == emi_account.id)
        .order_by(EmiSchedule.sequence.asc())
        .all()
    )
    today = datetime.now(timezone.utc).date()
    has_overdue = False
    all_paid = True

    for s in schedules:
        if round(s.amount_paid, 2) >= round(s.amount_due, 2):
            s.status = "Paid"
        else:
            all_paid = False
            if s.due_date < today:
                s.status = "Overdue"
                has_overdue = True
            elif s.due_date == today:
                s.status = "Due Today"
            else:
                s.status = "Upcoming"

    if all_paid:
        emi_account.status = "Closed"
    elif has_overdue:
        if emi_account.status != "Disputed":
            emi_account.status = "Overdue"
    else:
        emi_account.status = "Active"

    device = db.query(Device).filter(Device.id == emi_account.device_id).first()
    if not device:
        return None

    if not has_overdue and device.restriction_state in (
        "Notice",
        "Partial Restricted",
        "Full Restricted",
        "Command Pending",
    ):
        policy = get_active_policy(db, emi_account.tenant_id)
        policy_ver = policy.policy_version if policy else "v1.0"
        action = "CLOSE_LOAN" if all_paid else "RESTORE_ACCESS"
        if device.is_supported_model and device.enrollment_state == "Active":
            return create_signed_command(
                db,
                tenant_id=emi_account.tenant_id,
                device=device,
                action=action,
                policy_version=policy_ver,
                actor_id=actor_id,
                reason=reason,
                extra_payload={"essential_packages": policy.essential_packages if policy else []},
            )
        device.restriction_state = "Closed" if all_paid else "Active"
    return None


def has_valid_consent(db: Session, emi_account_id: str) -> bool:
    consent = (
        db.query(ConsentRecord)
        .filter(ConsentRecord.emi_account_id == emi_account_id, ConsentRecord.otp_verified.is_(True))
        .first()
    )
    return consent is not None
