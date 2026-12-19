from datetime import date, datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    email: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: str
    tenant_id: Optional[str]
    role: str
    name: str


class ShopCreateRequest(BaseModel):
    legal_name: str
    display_name: str
    contact_phone: str
    contact_email: str
    address: Optional[str] = None
    owner_name: str
    owner_email: str
    owner_password: str


class ShopStatusUpdate(BaseModel):
    status: Literal["pending", "active", "suspended", "closed"]
    reason: str


class CustomerCreateRequest(BaseModel):
    name: str
    phone: str
    email: Optional[str] = None
    address: Optional[str] = None
    kyc_status: Literal["verified", "pending", "rejected"] = "verified"


class CustomerUpdateRequest(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    status: Optional[Literal["active", "inactive"]] = None


class DeviceCreateRequest(BaseModel):
    customer_id: str
    make: str
    model: str
    imei: Optional[str] = None
    serial_number: Optional[str] = None
    os_build: Optional[str] = None
    invoice_ref: str


class EnrollmentSessionCreateRequest(BaseModel):
    customer_id: str
    emi_account_id: str
    device_id: str


class EnrollmentCompleteRequest(BaseModel):
    enrollment_token: str
    make: str
    model: str
    os_build: str
    dpc_version: str
    is_device_owner: bool
    serial_or_identifier: Optional[str] = None
    capability_profile: Optional[Dict[str, Any]] = None


class EmiAccountCreateRequest(BaseModel):
    customer_id: str
    device_id: str
    sale_price: float = Field(gt=0)
    down_payment: float = Field(ge=0)
    fees: float = Field(ge=0, default=0.0)
    rate_type: Literal["zero_cost", "flat_interest", "reducing_balance"]
    annual_interest_rate: float = Field(ge=0, le=60, default=0.0)
    tenure_months: int = Field(ge=1, le=36)
    first_due_date: date


class ConsentRecordRequest(BaseModel):
    agreement_version: str = "v1.0"
    language: str = "en"
    otp_code: str = Field(min_length=4, max_length=8)
    signature_evidence: str


class PaymentCreateRequest(BaseModel):
    emi_account_id: str
    installment_id: Optional[str] = None
    amount: float = Field(gt=0)
    method: Literal["cash", "upi", "bank_transfer"]
    reference: str
    evidence_note: Optional[str] = None


class PaymentVerifyRequest(BaseModel):
    decision: Literal["Verified", "Rejected", "Reversed"]
    reason: str = Field(min_length=3)


class DeviceCommandCreateRequest(BaseModel):
    device_id: str
    action: Literal[
        "ISSUE_NOTICE",
        "PARTIAL_RESTRICT",
        "FULL_RESTRICT",
        "RESTORE_ACCESS",
        "CLOSE_LOAN",
    ]
    reason: str = Field(min_length=3)
    idempotency_key: Optional[str] = None


class DeviceCommandAckRequest(BaseModel):
    outcome: Literal["Applied", "Rejected", "Expired", "Failed"]
    result_code: str
    details: Optional[str] = None
    device_timestamp: Optional[datetime] = None


class DeviceHeartbeatRequest(BaseModel):
    dpc_version: str
    is_device_owner: bool
    enrollment_state: str
    applied_policy_version: Optional[str] = None
    os_build: Optional[str] = None


class NotificationSendRequest(BaseModel):
    customer_id: str
    emi_account_id: Optional[str] = None
    channel: Literal["push", "sms", "whatsapp", "email"] = "push"
    template: str = "emi_reminder"
    message: str
