from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from .database import Base


def utcnow():
    return datetime.now(timezone.utc)


class Tenant(Base):
    __tablename__ = "tenants"

    id = Column(String(40), primary_key=True)
    legal_name = Column(String(200), nullable=False)
    display_name = Column(String(160), nullable=False)
    status = Column(String(32), nullable=False, default="active")  # pending, active, suspended, closed
    contact_phone = Column(String(32), nullable=False)
    contact_email = Column(String(160), nullable=False)
    address = Column(String(300), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class User(Base):
    __tablename__ = "users"

    id = Column(String(40), primary_key=True)
    tenant_id = Column(String(40), ForeignKey("tenants.id"), nullable=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(160), unique=True, nullable=False, index=True)
    phone = Column(String(32), nullable=True)
    role = Column(
        String(40), nullable=False
    )  # platform_admin, shop_owner, sales_associate, collections_staff, customer
    password_hash = Column(String(255), nullable=False)
    status = Column(String(32), nullable=False, default="active")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class Customer(Base):
    __tablename__ = "customers"

    id = Column(String(40), primary_key=True)
    tenant_id = Column(String(40), ForeignKey("tenants.id"), nullable=False, index=True)
    name = Column(String(140), nullable=False)
    phone = Column(String(32), nullable=False, index=True)
    email = Column(String(160), nullable=True)
    address = Column(String(300), nullable=True)
    kyc_status = Column(String(32), nullable=False, default="verified")
    status = Column(String(32), nullable=False, default="active")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class SupportedDeviceModel(Base):
    __tablename__ = "supported_device_models"

    id = Column(String(40), primary_key=True)
    manufacturer = Column(String(80), nullable=False)
    model_name = Column(String(120), nullable=False)
    min_android_sdk = Column(Integer, nullable=False, default=29)
    supports_lock_task = Column(Boolean, nullable=False, default=True)
    supports_app_suspension = Column(Boolean, nullable=False, default=True)
    supports_factory_reset_restriction = Column(Boolean, nullable=False, default=True)
    active = Column(Boolean, nullable=False, default=True)


class Device(Base):
    __tablename__ = "devices"
    __table_args__ = (UniqueConstraint("tenant_id", "imei", name="uq_tenant_imei"),)

    id = Column(String(40), primary_key=True)
    tenant_id = Column(String(40), ForeignKey("tenants.id"), nullable=False, index=True)
    customer_id = Column(String(40), ForeignKey("customers.id"), nullable=False, index=True)
    make = Column(String(80), nullable=False)
    model = Column(String(120), nullable=False)
    imei = Column(String(20), nullable=True, index=True)
    serial_number = Column(String(80), nullable=True)
    os_build = Column(String(120), nullable=True)
    dpc_version = Column(String(40), nullable=True)
    invoice_ref = Column(String(80), nullable=False)
    is_supported_model = Column(Boolean, nullable=False, default=False)
    is_device_owner = Column(Boolean, nullable=False, default=False)
    enrollment_state = Column(
        String(40), nullable=False, default="Pending Enrollment"
    )  # Pending Enrollment, Active, Rejected, Unreachable, Closed
    restriction_state = Column(
        String(40), nullable=False, default="Active"
    )  # Active, Notice, Partial Restricted, Full Restricted, Command Pending, Unreachable, Closed
    device_token_hash = Column(String(128), nullable=True)
    applied_policy_version = Column(String(40), nullable=True)
    last_checkin_at = Column(DateTime(timezone=True), nullable=True)
    capability_profile = Column(JSON, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class EmiAccount(Base):
    __tablename__ = "emi_accounts"

    id = Column(String(40), primary_key=True)
    tenant_id = Column(String(40), ForeignKey("tenants.id"), nullable=False, index=True)
    customer_id = Column(String(40), ForeignKey("customers.id"), nullable=False, index=True)
    device_id = Column(String(40), ForeignKey("devices.id"), nullable=False, index=True)
    sale_price = Column(Float, nullable=False)
    down_payment = Column(Float, nullable=False)
    financed_amount = Column(Float, nullable=False)
    fees = Column(Float, nullable=False, default=0.0)
    rate_type = Column(String(32), nullable=False)  # zero_cost, flat_interest, reducing_balance
    annual_interest_rate = Column(Float, nullable=False, default=0.0)
    tenure_months = Column(Integer, nullable=False)
    first_due_date = Column(Date, nullable=False)
    monthly_emi = Column(Float, nullable=False)
    total_payable = Column(Float, nullable=False)
    calculation_snapshot = Column(JSON, nullable=False)
    status = Column(
        String(32), nullable=False, default="Draft"
    )  # Draft, Active, Overdue, Disputed, Closed
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    schedules = relationship("EmiSchedule", back_populates="emi_account", cascade="all, delete-orphan")


class EmiSchedule(Base):
    __tablename__ = "emi_schedules"

    id = Column(String(40), primary_key=True)
    emi_account_id = Column(String(40), ForeignKey("emi_accounts.id"), nullable=False, index=True)
    tenant_id = Column(String(40), ForeignKey("tenants.id"), nullable=False, index=True)
    sequence = Column(Integer, nullable=False)
    due_date = Column(Date, nullable=False)
    principal = Column(Float, nullable=False)
    interest = Column(Float, nullable=False)
    fees = Column(Float, nullable=False, default=0.0)
    amount_due = Column(Float, nullable=False)
    amount_paid = Column(Float, nullable=False, default=0.0)
    remaining_balance = Column(Float, nullable=False)
    status = Column(String(32), nullable=False, default="Upcoming")  # Upcoming, Due Today, Overdue, Paid

    emi_account = relationship("EmiAccount", back_populates="schedules")


class ConsentRecord(Base):
    __tablename__ = "consent_records"

    id = Column(String(40), primary_key=True)
    tenant_id = Column(String(40), ForeignKey("tenants.id"), nullable=False, index=True)
    emi_account_id = Column(String(40), ForeignKey("emi_accounts.id"), nullable=False, index=True)
    agreement_version = Column(String(32), nullable=False, default="v1.0")
    language = Column(String(16), nullable=False, default="en")
    otp_verified = Column(Boolean, nullable=False, default=False)
    signature_evidence = Column(String(200), nullable=False)
    document_id = Column(String(40), nullable=True)
    document_hash = Column(String(128), nullable=False)
    accepted_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class DocumentRecord(Base):
    __tablename__ = "documents"

    id = Column(String(40), primary_key=True)
    tenant_id = Column(String(40), ForeignKey("tenants.id"), nullable=False, index=True)
    related_entity = Column(String(60), nullable=False)
    related_id = Column(String(40), nullable=False)
    filename = Column(String(160), nullable=False)
    mime_type = Column(String(80), nullable=False, default="application/pdf")
    sha256_hash = Column(String(128), nullable=False)
    version = Column(String(24), nullable=False, default="1.0")
    content_bytes_hex = Column(Text, nullable=False)  # Private encrypted/stored bytes for demo portability
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class EnrollmentSession(Base):
    __tablename__ = "enrollment_sessions"

    id = Column(String(40), primary_key=True)
    tenant_id = Column(String(40), ForeignKey("tenants.id"), nullable=False, index=True)
    customer_id = Column(String(40), ForeignKey("customers.id"), nullable=False)
    emi_account_id = Column(String(40), ForeignKey("emi_accounts.id"), nullable=False)
    device_id = Column(String(40), ForeignKey("devices.id"), nullable=False)
    token_hash = Column(String(128), unique=True, nullable=False, index=True)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    consumed_at = Column(DateTime(timezone=True), nullable=True)
    status = Column(String(24), nullable=False, default="active")  # active, consumed, expired, revoked
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class Payment(Base):
    __tablename__ = "payments"

    id = Column(String(40), primary_key=True)
    tenant_id = Column(String(40), ForeignKey("tenants.id"), nullable=False, index=True)
    emi_account_id = Column(String(40), ForeignKey("emi_accounts.id"), nullable=False, index=True)
    installment_id = Column(String(40), ForeignKey("emi_schedules.id"), nullable=True)
    amount = Column(Float, nullable=False)
    method = Column(String(40), nullable=False)  # cash, upi, bank_transfer
    reference = Column(String(120), nullable=False)
    evidence_note = Column(String(250), nullable=True)
    paid_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    recorded_by = Column(String(40), nullable=False)
    verification_status = Column(
        String(24), nullable=False, default="Pending"
    )  # Pending, Verified, Rejected, Reversed
    verified_by = Column(String(40), nullable=True)
    verified_at = Column(DateTime(timezone=True), nullable=True)
    verification_reason = Column(String(250), nullable=True)


class PaymentAdjustment(Base):
    __tablename__ = "payment_adjustments"

    id = Column(String(40), primary_key=True)
    tenant_id = Column(String(40), ForeignKey("tenants.id"), nullable=False, index=True)
    payment_id = Column(String(40), ForeignKey("payments.id"), nullable=False)
    adjustment_type = Column(String(32), nullable=False)  # reversal, refund, adjustment
    reason = Column(String(250), nullable=False)
    approved_by = Column(String(40), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class RestrictionPolicy(Base):
    __tablename__ = "restriction_policies"

    id = Column(String(40), primary_key=True)
    tenant_id = Column(String(40), ForeignKey("tenants.id"), nullable=True, index=True)
    policy_version = Column(String(32), nullable=False)
    rules_json = Column(JSON, nullable=False)
    suspended_packages = Column(JSON, nullable=False)
    essential_packages = Column(JSON, nullable=False)
    active = Column(Boolean, nullable=False, default=True)
    effective_from = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    approved_by = Column(String(80), nullable=False)


class DeviceCommand(Base):
    __tablename__ = "device_commands"
    __table_args__ = (UniqueConstraint("idempotency_key", name="uq_cmd_idempotency"),)

    id = Column(String(40), primary_key=True)
    tenant_id = Column(String(40), ForeignKey("tenants.id"), nullable=False, index=True)
    device_id = Column(String(40), ForeignKey("devices.id"), nullable=False, index=True)
    action = Column(
        String(40), nullable=False
    )  # ISSUE_NOTICE, PARTIAL_RESTRICT, FULL_RESTRICT, RESTORE_ACCESS, CLOSE_LOAN
    payload_version = Column(String(16), nullable=False, default="1.0")
    policy_version = Column(String(32), nullable=False)
    idempotency_key = Column(String(80), nullable=False)
    signature = Column(String(128), nullable=False)
    payload_json = Column(JSON, nullable=False)
    status = Column(
        String(24), nullable=False, default="Queued"
    )  # Queued, Sent, Acknowledged, Applied, Failed, Rejected, Expired
    issued_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)


class DeviceCommandEvent(Base):
    __tablename__ = "device_command_events"

    id = Column(String(40), primary_key=True)
    command_id = Column(String(40), ForeignKey("device_commands.id"), nullable=False, index=True)
    event_type = Column(String(32), nullable=False)
    result_code = Column(String(40), nullable=False)
    details = Column(Text, nullable=True)
    device_timestamp = Column(DateTime(timezone=True), nullable=True)
    received_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(String(40), primary_key=True)
    tenant_id = Column(String(40), ForeignKey("tenants.id"), nullable=False, index=True)
    customer_id = Column(String(40), ForeignKey("customers.id"), nullable=False, index=True)
    emi_account_id = Column(String(40), nullable=True)
    channel = Column(String(24), nullable=False)  # push, sms, whatsapp, email
    template = Column(String(64), nullable=False)
    message = Column(Text, nullable=False)
    scheduled_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    sent_at = Column(DateTime(timezone=True), nullable=True)
    delivery_status = Column(String(24), nullable=False, default="Scheduled")  # Scheduled, Sent, Failed


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(String(40), primary_key=True)
    tenant_id = Column(String(40), nullable=True, index=True)
    actor_id = Column(String(60), nullable=False)
    action = Column(String(80), nullable=False)
    entity_type = Column(String(60), nullable=False)
    entity_id = Column(String(60), nullable=False)
    source = Column(String(40), nullable=False, default="api")
    reason = Column(String(250), nullable=True)
    metadata_json = Column(JSON, nullable=True)
    timestamp = Column(DateTime(timezone=True), default=utcnow, nullable=False)
