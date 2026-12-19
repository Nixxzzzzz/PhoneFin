import base64
import io
import json
import re
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from typing import Optional

import qrcode
from qrcode.image.svg import SvgPathImage
from fastapi import Depends, FastAPI, HTTPException, Response, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from .config import settings
from .database import Base, SessionLocal, engine, get_db
from .models import (
    AuditLog,
    ConsentRecord,
    Customer,
    Device,
    DeviceCommand,
    DeviceCommandEvent,
    DocumentRecord,
    EmiAccount,
    EmiSchedule,
    EnrollmentSession,
    Notification,
    Payment,
    PaymentAdjustment,
    RestrictionPolicy,
    SupportedDeviceModel,
    Tenant,
    User,
)
from .schemas import (
    ConsentRecordRequest,
    CustomerCreateRequest,
    CustomerUpdateRequest,
    DeviceCommandAckRequest,
    DeviceCommandCreateRequest,
    DeviceCreateRequest,
    DeviceHeartbeatRequest,
    EmiAccountCreateRequest,
    EnrollmentCompleteRequest,
    EnrollmentSessionCreateRequest,
    LoginRequest,
    NotificationSendRequest,
    PaymentCreateRequest,
    PaymentVerifyRequest,
    ShopCreateRequest,
    ShopStatusUpdate,
    TokenResponse,
)
from .security import (
    create_access_token,
    generate_token,
    get_authenticated_device,
    get_current_user,
    hash_password,
    require_roles,
    sha256_hex,
    verify_password,
)
from .seed import seed_database
from .services.audit import record_audit
from .services.emi_calculator import calculate_emi_plan
from .services.pdf_generator import generate_agreement_pdf
from .services.policy_engine import (
    create_signed_command,
    evaluate_emi_and_maybe_restore,
    get_active_policy,
    has_valid_consent,
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="Multi-tenant Android-first EMI Phone Management & DPC Backend (SRS v1.0)",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _require_tenant_scope(user: User) -> str:
    if not user.tenant_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Platform-level user must operate via platform endpoints or scoped tenant.",
        )
    return user.tenant_id


@app.get("/health")
def health_check():
    return {"status": "ok", "service": "phonefin-backend", "version": "1.0.0"}


# ---------------------------------------------------------------------------
# 1. Authentication (FR-001)
# ---------------------------------------------------------------------------
@app.post("/api/v1/auth/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if user.status != "active":
        raise HTTPException(status_code=403, detail="User account is inactive")

    if user.tenant_id:
        tenant = db.query(Tenant).filter(Tenant.id == user.tenant_id).first()
        if not tenant or tenant.status != "active":
            raise HTTPException(status_code=403, detail="Shop tenant is suspended or inactive")

    record_audit(
        db,
        tenant_id=user.tenant_id,
        actor_id=user.id,
        action="auth.login",
        entity_type="user",
        entity_id=user.id,
    )
    db.commit()

    token = create_access_token(user)
    return TokenResponse(
        access_token=token,
        user_id=user.id,
        tenant_id=user.tenant_id,
        role=user.role,
        name=user.name,
    )


# ---------------------------------------------------------------------------
# 2. Shop Tenant Management (Platform Admin Only - FR-004)
# ---------------------------------------------------------------------------
@app.get("/api/v1/shops")
def list_shops(
    _admin: User = Depends(require_roles("platform_admin")),
    db: Session = Depends(get_db),
):
    tenants = db.query(Tenant).order_by(Tenant.created_at.desc()).all()
    return [
        {
            "id": t.id,
            "legal_name": t.legal_name,
            "display_name": t.display_name,
            "status": t.status,
            "contact_phone": t.contact_phone,
            "contact_email": t.contact_email,
            "created_at": t.created_at,
        }
        for t in tenants
    ]


@app.post("/api/v1/shops", status_code=201)
def create_shop(
    payload: ShopCreateRequest,
    admin: User = Depends(require_roles("platform_admin")),
    db: Session = Depends(get_db),
):
    if db.query(User).filter(User.email == payload.owner_email).first():
        raise HTTPException(status_code=409, detail="Owner email already exists")

    tenant_id = f"TEN-{uuid.uuid4().hex[:8].upper()}"
    tenant = Tenant(
        id=tenant_id,
        legal_name=payload.legal_name,
        display_name=payload.display_name,
        status="active",
        contact_phone=payload.contact_phone,
        contact_email=payload.contact_email,
        address=payload.address,
    )
    owner = User(
        id=f"USR-{uuid.uuid4().hex[:8].upper()}",
        tenant_id=tenant_id,
        name=payload.owner_name,
        email=payload.owner_email,
        phone=payload.contact_phone,
        role="shop_owner",
        password_hash=hash_password(payload.owner_password),
    )
    db.add_all([tenant, owner])
    record_audit(
        db,
        tenant_id=tenant_id,
        actor_id=admin.id,
        action="shop.created",
        entity_type="tenant",
        entity_id=tenant_id,
    )
    db.commit()
    return {"tenant_id": tenant.id, "owner_user_id": owner.id, "status": tenant.status}


@app.patch("/api/v1/shops/{shop_id}/status")
def update_shop_status(
    shop_id: str,
    payload: ShopStatusUpdate,
    admin: User = Depends(require_roles("platform_admin")),
    db: Session = Depends(get_db),
):
    tenant = db.query(Tenant).filter(Tenant.id == shop_id).first()
    if not tenant:
        raise HTTPException(status_code=404, detail="Shop tenant not found")
    old_status = tenant.status
    tenant.status = payload.status
    record_audit(
        db,
        tenant_id=shop_id,
        actor_id=admin.id,
        action="shop.status_changed",
        entity_type="tenant",
        entity_id=shop_id,
        reason=payload.reason,
        metadata={"before": old_status, "after": payload.status},
    )
    db.commit()
    return {"id": tenant.id, "status": tenant.status}


# ---------------------------------------------------------------------------
# 3. Customers (Tenant-Scoped - FR-002, FR-005)
# ---------------------------------------------------------------------------
@app.get("/api/v1/customers")
def list_customers(
    user: User = Depends(require_roles("shop_owner", "sales_associate", "collections_staff")),
    db: Session = Depends(get_db),
):
    tenant_id = _require_tenant_scope(user)
    rows = (
        db.query(Customer)
        .filter(Customer.tenant_id == tenant_id)
        .order_by(Customer.created_at.desc())
        .all()
    )
    return [
        {
            "id": c.id,
            "tenant_id": c.tenant_id,
            "name": c.name,
            "phone": c.phone,
            "email": c.email,
            "address": c.address,
            "kyc_status": c.kyc_status,
            "status": c.status,
            "created_at": c.created_at,
        }
        for c in rows
    ]


@app.post("/api/v1/customers", status_code=201)
def create_customer(
    payload: CustomerCreateRequest,
    user: User = Depends(require_roles("shop_owner", "sales_associate")),
    db: Session = Depends(get_db),
):
    tenant_id = _require_tenant_scope(user)
    cust = Customer(
        id=f"CUST-{uuid.uuid4().hex[:8].upper()}",
        tenant_id=tenant_id,
        name=payload.name.strip(),
        phone=payload.phone.strip(),
        email=payload.email,
        address=payload.address,
        kyc_status=payload.kyc_status,
    )
    db.add(cust)
    record_audit(
        db,
        tenant_id=tenant_id,
        actor_id=user.id,
        action="customer.created",
        entity_type="customer",
        entity_id=cust.id,
    )
    db.commit()
    return {
        "id": cust.id,
        "tenant_id": cust.tenant_id,
        "name": cust.name,
        "phone": cust.phone,
        "email": cust.email,
        "status": cust.status,
    }


@app.patch("/api/v1/customers/{customer_id}")
def update_customer(
    customer_id: str,
    payload: CustomerUpdateRequest,
    user: User = Depends(require_roles("shop_owner", "sales_associate")),
    db: Session = Depends(get_db),
):
    tenant_id = _require_tenant_scope(user)
    cust = (
        db.query(Customer)
        .filter(Customer.id == customer_id, Customer.tenant_id == tenant_id)
        .first()
    )
    if not cust:
        raise HTTPException(status_code=404, detail="Customer not found")

    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(cust, field, val)
    record_audit(
        db,
        tenant_id=tenant_id,
        actor_id=user.id,
        action="customer.updated",
        entity_type="customer",
        entity_id=cust.id,
    )
    db.commit()
    return {"id": cust.id, "status": cust.status}


# ---------------------------------------------------------------------------
# 4. Devices & Compatibility Matrix (FR-006, FR-007, FR-017)
# ---------------------------------------------------------------------------
@app.get("/api/v1/supported-models")
def list_supported_models(
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    models = db.query(SupportedDeviceModel).filter(SupportedDeviceModel.active.is_(True)).all()
    return [
        {
            "id": m.id,
            "manufacturer": m.manufacturer,
            "model_name": m.model_name,
            "min_android_sdk": m.min_android_sdk,
        }
        for m in models
    ]


@app.get("/api/v1/devices")
def list_devices(
    user: User = Depends(require_roles("shop_owner", "sales_associate", "collections_staff")),
    db: Session = Depends(get_db),
):
    tenant_id = _require_tenant_scope(user)
    rows = (
        db.query(Device)
        .filter(Device.tenant_id == tenant_id)
        .order_by(Device.created_at.desc())
        .all()
    )
    return [
        {
            "id": d.id,
            "tenant_id": d.tenant_id,
            "customer_id": d.customer_id,
            "make": d.make,
            "model": d.model,
            "imei": d.imei,
            "serial_number": d.serial_number,
            "invoice_ref": d.invoice_ref,
            "is_supported_model": d.is_supported_model,
            "is_device_owner": d.is_device_owner,
            "enrollment_state": d.enrollment_state,
            "restriction_state": d.restriction_state,
            "last_checkin_at": d.last_checkin_at,
        }
        for d in rows
    ]


@app.post("/api/v1/devices", status_code=201)
def create_device(
    payload: DeviceCreateRequest,
    user: User = Depends(require_roles("shop_owner", "sales_associate")),
    db: Session = Depends(get_db),
):
    tenant_id = _require_tenant_scope(user)
    cust = (
        db.query(Customer)
        .filter(Customer.id == payload.customer_id, Customer.tenant_id == tenant_id)
        .first()
    )
    if not cust:
        raise HTTPException(status_code=404, detail="Customer not found in this shop tenant")

    if payload.imei:
        if not re.fullmatch(r"\d{15}", payload.imei.strip()):
            raise HTTPException(status_code=422, detail="IMEI must be exactly 15 numeric digits")
        dup = (
            db.query(Device)
            .filter(Device.tenant_id == tenant_id, Device.imei == payload.imei.strip())
            .first()
        )
        if dup:
            raise HTTPException(status_code=409, detail="Duplicate IMEI within tenant")

    supported = (
        db.query(SupportedDeviceModel)
        .filter(
            SupportedDeviceModel.manufacturer.ilike(payload.make.strip()),
            SupportedDeviceModel.model_name.ilike(payload.model.strip()),
            SupportedDeviceModel.active.is_(True),
        )
        .first()
    )

    device = Device(
        id=f"DEV-{uuid.uuid4().hex[:8].upper()}",
        tenant_id=tenant_id,
        customer_id=cust.id,
        make=payload.make.strip(),
        model=payload.model.strip(),
        imei=payload.imei.strip() if payload.imei else None,
        serial_number=payload.serial_number,
        os_build=payload.os_build,
        invoice_ref=payload.invoice_ref,
        is_supported_model=supported is not None,
        enrollment_state="Pending Enrollment" if supported else "Unsupported",
        restriction_state="Active",
    )
    db.add(device)
    record_audit(
        db,
        tenant_id=tenant_id,
        actor_id=user.id,
        action="device.created",
        entity_type="device",
        entity_id=device.id,
        metadata={"is_supported_model": device.is_supported_model},
    )
    db.commit()
    return {
        "id": device.id,
        "is_supported_model": device.is_supported_model,
        "enrollment_state": device.enrollment_state,
    }


# ---------------------------------------------------------------------------
# 5. EMI Accounts, Schedule, Consent & PDF Agreement (FR-008..FR-012)
# ---------------------------------------------------------------------------
@app.get("/api/v1/emi-accounts")
def list_emi_accounts(
    user: User = Depends(require_roles("shop_owner", "sales_associate", "collections_staff")),
    db: Session = Depends(get_db),
):
    tenant_id = _require_tenant_scope(user)
    rows = (
        db.query(EmiAccount)
        .filter(EmiAccount.tenant_id == tenant_id)
        .order_by(EmiAccount.created_at.desc())
        .all()
    )
    return [
        {
            "id": e.id,
            "tenant_id": e.tenant_id,
            "customer_id": e.customer_id,
            "device_id": e.device_id,
            "sale_price": e.sale_price,
            "down_payment": e.down_payment,
            "financed_amount": e.financed_amount,
            "rate_type": e.rate_type,
            "annual_interest_rate": e.annual_interest_rate,
            "tenure_months": e.tenure_months,
            "monthly_emi": e.monthly_emi,
            "total_payable": e.total_payable,
            "status": e.status,
            "created_at": e.created_at,
        }
        for e in rows
    ]


@app.post("/api/v1/emi-accounts", status_code=201)
def create_emi_account(
    payload: EmiAccountCreateRequest,
    user: User = Depends(require_roles("shop_owner", "sales_associate")),
    db: Session = Depends(get_db),
):
    tenant_id = _require_tenant_scope(user)
    cust = (
        db.query(Customer)
        .filter(Customer.id == payload.customer_id, Customer.tenant_id == tenant_id)
        .first()
    )
    device = (
        db.query(Device)
        .filter(Device.id == payload.device_id, Device.tenant_id == tenant_id)
        .first()
    )
    if not cust or not device:
        raise HTTPException(status_code=404, detail="Customer or device not found in tenant")

    try:
        calc = calculate_emi_plan(
            sale_price=payload.sale_price,
            down_payment=payload.down_payment,
            fees=payload.fees,
            rate_type=payload.rate_type,
            annual_interest_rate=payload.annual_interest_rate,
            tenure_months=payload.tenure_months,
            first_due_date=payload.first_due_date,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))

    emi_id = f"EMI-{uuid.uuid4().hex[:8].upper()}"
    emi = EmiAccount(
        id=emi_id,
        tenant_id=tenant_id,
        customer_id=cust.id,
        device_id=device.id,
        sale_price=payload.sale_price,
        down_payment=payload.down_payment,
        financed_amount=calc.financed_principal,
        fees=payload.fees,
        rate_type=payload.rate_type,
        annual_interest_rate=payload.annual_interest_rate,
        tenure_months=payload.tenure_months,
        first_due_date=payload.first_due_date,
        monthly_emi=calc.monthly_emi,
        total_payable=calc.total_payable,
        calculation_snapshot=calc.snapshot,
        status="Draft",
    )
    db.add(emi)

    for row in calc.schedule:
        db.add(
            EmiSchedule(
                id=f"INST-{emi_id[-6:]}-{row.sequence:02d}",
                emi_account_id=emi_id,
                tenant_id=tenant_id,
                sequence=row.sequence,
                due_date=row.due_date,
                principal=row.principal,
                interest=row.interest,
                fees=row.fees,
                amount_due=row.amount_due,
                amount_paid=0.0,
                remaining_balance=row.remaining_balance,
                status="Upcoming",
            )
        )

    record_audit(
        db,
        tenant_id=tenant_id,
        actor_id=user.id,
        action="emi_account.created",
        entity_type="emi_account",
        entity_id=emi_id,
        metadata=calc.snapshot,
    )
    db.commit()
    return {
        "id": emi.id,
        "status": emi.status,
        "financed_amount": emi.financed_amount,
        "monthly_emi": emi.monthly_emi,
        "total_payable": emi.total_payable,
        "calculation_snapshot": emi.calculation_snapshot,
    }


@app.get("/api/v1/emi-accounts/{emi_id}/schedule")
def get_emi_schedule(
    emi_id: str,
    user: User = Depends(require_roles("shop_owner", "sales_associate", "collections_staff")),
    db: Session = Depends(get_db),
):
    tenant_id = _require_tenant_scope(user)
    emi = (
        db.query(EmiAccount)
        .filter(EmiAccount.id == emi_id, EmiAccount.tenant_id == tenant_id)
        .first()
    )
    if not emi:
        raise HTTPException(status_code=404, detail="EMI account not found")
    rows = (
        db.query(EmiSchedule)
        .filter(EmiSchedule.emi_account_id == emi.id, EmiSchedule.tenant_id == tenant_id)
        .order_by(EmiSchedule.sequence.asc())
        .all()
    )
    total_paid = round(sum(r.amount_paid for r in rows), 2)
    outstanding = round(max(0.0, emi.total_payable - total_paid), 2)
    return {
        "emi_account_id": emi.id,
        "status": emi.status,
        "total_payable": emi.total_payable,
        "total_paid": total_paid,
        "outstanding_balance": outstanding,
        "installments": [
            {
                "id": r.id,
                "sequence": r.sequence,
                "due_date": r.due_date,
                "principal": r.principal,
                "interest": r.interest,
                "fees": r.fees,
                "amount_due": r.amount_due,
                "amount_paid": r.amount_paid,
                "remaining_balance": r.remaining_balance,
                "status": r.status,
            }
            for r in rows
        ],
    }


@app.post("/api/v1/emi-accounts/{emi_id}/consent")
def record_emi_consent(
    emi_id: str,
    payload: ConsentRecordRequest,
    user: User = Depends(require_roles("shop_owner", "sales_associate")),
    db: Session = Depends(get_db),
):
    tenant_id = _require_tenant_scope(user)
    emi = (
        db.query(EmiAccount)
        .filter(EmiAccount.id == emi_id, EmiAccount.tenant_id == tenant_id)
        .first()
    )
    if not emi:
        raise HTTPException(status_code=404, detail="EMI account not found")

    tenant = db.query(Tenant).filter(Tenant.id == tenant_id).first()
    cust = db.query(Customer).filter(Customer.id == emi.customer_id).first()
    device = db.query(Device).filter(Device.id == emi.device_id).first()

    lines = [
        f"PHONEFIN EMI FINANCING & DEVICE MANAGEMENT AGREEMENT ({payload.agreement_version})",
        f"Shop / Lender: {tenant.display_name if tenant else tenant_id} ({tenant.contact_phone if tenant else ''})",
        f"EMI Account ID: {emi.id} | Language: {payload.language}",
        f"Customer: {cust.name if cust else emi.customer_id} | Phone: {cust.phone if cust else ''}",
        f"Device: {device.make if device else ''} {device.model if device else ''} | IMEI: {device.imei or 'N/A'}",
        f"Sale Price: INR {emi.sale_price:.2f} | Down Payment: INR {emi.down_payment:.2f}",
        f"Financed Principal: INR {emi.financed_amount:.2f} | Tenure: {emi.tenure_months} months",
        f"Rate Type: {emi.rate_type} ({emi.annual_interest_rate}% p.a.) | Monthly EMI: INR {emi.monthly_emi:.2f}",
        f"Total Payable: INR {emi.total_payable:.2f}",
        "Device Management & Overdue Policy:",
        "- Essential services (incoming calls, SMS, emergency SOS) remain protected.",
        "- Personal contacts, photos, SMS content, and call logs are never accessed.",
        f"- Grievance Support: {tenant.contact_email if tenant else ''} / {tenant.contact_phone if tenant else ''}",
        f"Consent Evidence: OTP Verified | Signature: {payload.signature_evidence}",
        f"Accepted At (UTC): {datetime.now(timezone.utc).isoformat()}",
    ]
    pdf_bytes = generate_agreement_pdf(lines)
    doc_hash = sha256_hex(pdf_bytes.hex())
    doc_id = f"DOC-{uuid.uuid4().hex[:8].upper()}"

    doc = DocumentRecord(
        id=doc_id,
        tenant_id=tenant_id,
        related_entity="emi_account",
        related_id=emi.id,
        filename=f"agreement_{emi.id}.pdf",
        sha256_hash=doc_hash,
        version=payload.agreement_version,
        content_bytes_hex=pdf_bytes.hex(),
    )
    consent = ConsentRecord(
        id=f"CNS-{uuid.uuid4().hex[:8].upper()}",
        tenant_id=tenant_id,
        emi_account_id=emi.id,
        agreement_version=payload.agreement_version,
        language=payload.language,
        otp_verified=True,
        signature_evidence=payload.signature_evidence,
        document_id=doc_id,
        document_hash=doc_hash,
    )
    emi.status = "Active"
    db.add_all([doc, consent])
    record_audit(
        db,
        tenant_id=tenant_id,
        actor_id=user.id,
        action="emi_account.consent_recorded",
        entity_type="consent_record",
        entity_id=consent.id,
        metadata={"document_id": doc_id, "document_hash": doc_hash},
    )
    db.commit()
    return {
        "consent_id": consent.id,
        "document_id": doc_id,
        "document_hash": doc_hash,
        "emi_status": emi.status,
    }


@app.get("/api/v1/documents/{doc_id}/download")
def download_document(
    doc_id: str,
    user: User = Depends(require_roles("shop_owner", "sales_associate", "collections_staff")),
    db: Session = Depends(get_db),
):
    tenant_id = _require_tenant_scope(user)
    doc = (
        db.query(DocumentRecord)
        .filter(DocumentRecord.id == doc_id, DocumentRecord.tenant_id == tenant_id)
        .first()
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    return Response(
        content=bytes.fromhex(doc.content_bytes_hex),
        media_type=doc.mime_type,
        headers={"Content-Disposition": f'attachment; filename="{doc.filename}"'},
    )


# ---------------------------------------------------------------------------
# 6. Enrollment Sessions & QR Provisioning (FR-013..FR-016, AT-004..AT-006)
# ---------------------------------------------------------------------------
@app.post("/api/v1/enrollment-sessions", status_code=201)
def create_enrollment_session(
    payload: EnrollmentSessionCreateRequest,
    user: User = Depends(require_roles("shop_owner", "sales_associate")),
    db: Session = Depends(get_db),
):
    tenant_id = _require_tenant_scope(user)
    device = (
        db.query(Device)
        .filter(Device.id == payload.device_id, Device.tenant_id == tenant_id)
        .first()
    )
    emi = (
        db.query(EmiAccount)
        .filter(
            EmiAccount.id == payload.emi_account_id,
            EmiAccount.tenant_id == tenant_id,
            EmiAccount.customer_id == payload.customer_id,
        )
        .first()
    )
    if not device or not emi:
        raise HTTPException(status_code=404, detail="Device or EMI account not found for customer")
    if device.customer_id != payload.customer_id:
        raise HTTPException(status_code=400, detail="Device does not belong to selected customer")

    raw_token = f"ENR-{generate_token(24)}"
    expires_at = datetime.now(timezone.utc) + timedelta(
        minutes=settings.enrollment_token_expire_minutes
    )
    session = EnrollmentSession(
        id=f"SES-{uuid.uuid4().hex[:8].upper()}",
        tenant_id=tenant_id,
        customer_id=payload.customer_id,
        emi_account_id=emi.id,
        device_id=device.id,
        token_hash=sha256_hex(raw_token),
        expires_at=expires_at,
        status="active",
    )
    db.add(session)

    # Android Device Owner Setup-Time Provisioning QR Payload (FR-014)
    # Contains NO password or long-lived credential — only short-lived single-use enrollment_token
    provisioning_payload = {
        "android.app.extra.PROVISIONING_DEVICE_ADMIN_COMPONENT_NAME": settings.dpc_admin_receiver,
        "android.app.extra.PROVISIONING_SKIP_ENCRYPTION": False,
        "android.app.extra.PROVISIONING_ADMIN_EXTRAS_BUNDLE": {
            "enrollment_token": raw_token,
            "api_base_url": settings.public_api_base_url,
            "tenant_id": tenant_id,
            "emi_account_id": emi.id,
        },
    }
    if settings.dpc_apk_download_url:
        provisioning_payload[
            "android.app.extra.PROVISIONING_DEVICE_ADMIN_PACKAGE_DOWNLOAD_LOCATION"
        ] = settings.dpc_apk_download_url
    if settings.dpc_apk_sha256_checksum:
        provisioning_payload[
            "android.app.extra.PROVISIONING_DEVICE_ADMIN_PACKAGE_CHECKSUM"
        ] = settings.dpc_apk_sha256_checksum
    qr = qrcode.QRCode(box_size=6, border=2)
    qr.add_data(json.dumps(provisioning_payload, separators=(",", ":")))
    qr.make(fit=True)
    img = qr.make_image(image_factory=SvgPathImage)
    buf = io.BytesIO()
    img.save(buf)
    qr_base64 = base64.b64encode(buf.getvalue()).decode("ascii")

    record_audit(
        db,
        tenant_id=tenant_id,
        actor_id=user.id,
        action="enrollment_session.created",
        entity_type="enrollment_session",
        entity_id=session.id,
    )
    db.commit()

    return {
        "session_id": session.id,
        "enrollment_token": raw_token,
        "expires_at": expires_at,
        "provisioning_payload": provisioning_payload,
        "qr_image_base64": f"data:image/svg+xml;base64,{qr_base64}",
    }


@app.post("/api/v1/enrollment-sessions/{session_id}/revoke")
def revoke_enrollment_session(
    session_id: str,
    user: User = Depends(require_roles("shop_owner", "sales_associate")),
    db: Session = Depends(get_db),
):
    tenant_id = _require_tenant_scope(user)
    session = (
        db.query(EnrollmentSession)
        .filter(EnrollmentSession.id == session_id, EnrollmentSession.tenant_id == tenant_id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=404, detail="Enrollment session not found")
    session.status = "revoked"
    db.commit()
    return {"session_id": session.id, "status": session.status}


@app.post("/api/v1/devices/enrollment/complete")
def complete_device_enrollment(
    payload: EnrollmentCompleteRequest,
    db: Session = Depends(get_db),
):
    token_h = sha256_hex(payload.enrollment_token)
    session = db.query(EnrollmentSession).filter(EnrollmentSession.token_hash == token_h).first()
    if not session:
        raise HTTPException(status_code=401, detail="Invalid enrollment token")
    if session.status != "active":
        raise HTTPException(status_code=409, detail=f"Enrollment token is {session.status}")
    now = datetime.now(timezone.utc)
    exp = session.expires_at
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp < now:
        session.status = "expired"
        db.commit()
        raise HTTPException(status_code=410, detail="Enrollment token expired")

    device = db.query(Device).filter(Device.id == session.device_id).first()
    if not device:
        raise HTTPException(status_code=404, detail="Bound device record missing")

    supported = (
        db.query(SupportedDeviceModel)
        .filter(
            SupportedDeviceModel.manufacturer.ilike(payload.make.strip()),
            SupportedDeviceModel.model_name.ilike(payload.model.strip()),
            SupportedDeviceModel.active.is_(True),
        )
        .first()
    )

    device.os_build = payload.os_build
    device.dpc_version = payload.dpc_version
    device.is_device_owner = payload.is_device_owner
    device.is_supported_model = supported is not None
    device.capability_profile = payload.capability_profile or {}
    device.last_checkin_at = now

    if not device.is_supported_model or not payload.is_device_owner:
        device.enrollment_state = "Rejected"
        session.status = "consumed"
        session.consumed_at = now
        db.commit()
        raise HTTPException(
            status_code=422,
            detail="Device rejected: requires supported model and active Device Owner state",
        )

    device_credential = f"DEVTOK-{generate_token(32)}"
    device.device_token_hash = sha256_hex(device_credential)
    device.enrollment_state = "Active"
    session.status = "consumed"
    session.consumed_at = now

    record_audit(
        db,
        tenant_id=session.tenant_id,
        actor_id=f"device:{device.id}",
        action="device.enrollment_completed",
        entity_type="device",
        entity_id=device.id,
        metadata={"emi_account_id": session.emi_account_id, "dpc_version": payload.dpc_version},
    )
    db.commit()

    return {
        "device_id": device.id,
        "tenant_id": device.tenant_id,
        "customer_id": device.customer_id,
        "emi_account_id": session.emi_account_id,
        "device_token": device_credential,
        "enrollment_state": device.enrollment_state,
    }


# ---------------------------------------------------------------------------
# 7. Payments & Append-Only Verification Ledger (FR-019..FR-021, AT-013)
# ---------------------------------------------------------------------------
@app.post("/api/v1/payments", status_code=201)
def record_payment(
    payload: PaymentCreateRequest,
    user: User = Depends(require_roles("shop_owner", "sales_associate", "collections_staff")),
    db: Session = Depends(get_db),
):
    tenant_id = _require_tenant_scope(user)
    emi = (
        db.query(EmiAccount)
        .filter(EmiAccount.id == payload.emi_account_id, EmiAccount.tenant_id == tenant_id)
        .first()
    )
    if not emi:
        raise HTTPException(status_code=404, detail="EMI account not found")

    pmt = Payment(
        id=f"PAY-{uuid.uuid4().hex[:8].upper()}",
        tenant_id=tenant_id,
        emi_account_id=emi.id,
        installment_id=payload.installment_id,
        amount=payload.amount,
        method=payload.method,
        reference=payload.reference,
        evidence_note=payload.evidence_note,
        recorded_by=user.id,
        verification_status="Pending",
    )
    db.add(pmt)
    record_audit(
        db,
        tenant_id=tenant_id,
        actor_id=user.id,
        action="payment.recorded_pending",
        entity_type="payment",
        entity_id=pmt.id,
        metadata={"amount": pmt.amount, "method": pmt.method},
    )
    db.commit()
    return {
        "id": pmt.id,
        "verification_status": pmt.verification_status,
        "amount": pmt.amount,
    }


@app.post("/api/v1/payments/{payment_id}/verify")
def verify_payment(
    payment_id: str,
    payload: PaymentVerifyRequest,
    user: User = Depends(require_roles("shop_owner", "collections_staff")),
    db: Session = Depends(get_db),
):
    tenant_id = _require_tenant_scope(user)
    pmt = (
        db.query(Payment)
        .filter(Payment.id == payment_id, Payment.tenant_id == tenant_id)
        .first()
    )
    if not pmt:
        raise HTTPException(status_code=404, detail="Payment not found")

    emi = db.query(EmiAccount).filter(EmiAccount.id == pmt.emi_account_id).first()
    if not emi:
        raise HTTPException(status_code=404, detail="EMI account not found")

    old_status = pmt.verification_status
    pmt.verification_status = payload.decision
    pmt.verified_by = user.id
    pmt.verified_at = datetime.now(timezone.utc)
    pmt.verification_reason = payload.reason

    restoration_cmd = None
    if payload.decision == "Verified" and old_status != "Verified":
        # Allocate verified payment to target installment or oldest unpaid installments
        remaining = pmt.amount
        query = db.query(EmiSchedule).filter(EmiSchedule.emi_account_id == emi.id)
        if pmt.installment_id:
            target = query.filter(EmiSchedule.id == pmt.installment_id).first()
            if target:
                need = max(0.0, round(target.amount_due - target.amount_paid, 2))
                applied = min(remaining, need)
                target.amount_paid = round(target.amount_paid + applied, 2)
                remaining = round(remaining - applied, 2)
        if remaining > 0:
            unpaid = (
                query.filter(EmiSchedule.amount_paid < EmiSchedule.amount_due)
                .order_by(EmiSchedule.sequence.asc())
                .all()
            )
            for row in unpaid:
                if remaining <= 0:
                    break
                need = max(0.0, round(row.amount_due - row.amount_paid, 2))
                applied = min(remaining, need)
                row.amount_paid = round(row.amount_paid + applied, 2)
                remaining = round(remaining - applied, 2)

        restoration_cmd = evaluate_emi_and_maybe_restore(
            db,
            emi_account=emi,
            actor_id=user.id,
            reason=f"Verified payment {pmt.id}: {payload.reason}",
        )

    elif payload.decision == "Reversed" and old_status == "Verified":
        adj = PaymentAdjustment(
            id=f"ADJ-{uuid.uuid4().hex[:8].upper()}",
            tenant_id=tenant_id,
            payment_id=pmt.id,
            adjustment_type="reversal",
            reason=payload.reason,
            approved_by=user.id,
        )
        db.add(adj)
        # Deduct reversed amount from latest paid schedules without silently reinstating restriction (8.2)
        to_reverse = pmt.amount
        paid_rows = (
            db.query(EmiSchedule)
            .filter(EmiSchedule.emi_account_id == emi.id, EmiSchedule.amount_paid > 0)
            .order_by(EmiSchedule.sequence.desc())
            .all()
        )
        for row in paid_rows:
            if to_reverse <= 0:
                break
            take = min(to_reverse, row.amount_paid)
            row.amount_paid = round(row.amount_paid - take, 2)
            row.status = "Upcoming"
            to_reverse = round(to_reverse - take, 2)

    record_audit(
        db,
        tenant_id=tenant_id,
        actor_id=user.id,
        action=f"payment.{payload.decision.lower()}",
        entity_type="payment",
        entity_id=pmt.id,
        reason=payload.reason,
        metadata={"before": old_status, "after": payload.decision},
    )
    db.commit()

    return {
        "payment_id": pmt.id,
        "verification_status": pmt.verification_status,
        "emi_status": emi.status,
        "restoration_command_id": restoration_cmd.id if restoration_cmd else None,
    }


# ---------------------------------------------------------------------------
# 8. Device Commands, Pending Polling, Ack & Heartbeat (FR-018, FR-030..FR-034)
# ---------------------------------------------------------------------------
@app.post("/api/v1/device-commands", status_code=201)
def issue_device_command(
    payload: DeviceCommandCreateRequest,
    user: User = Depends(require_roles("shop_owner", "collections_staff")),
    db: Session = Depends(get_db),
):
    tenant_id = _require_tenant_scope(user)
    device = (
        db.query(Device)
        .filter(Device.id == payload.device_id, Device.tenant_id == tenant_id)
        .first()
    )
    if not device:
        raise HTTPException(status_code=404, detail="Device not found in tenant")
    if not device.is_supported_model:
        raise HTTPException(
            status_code=422,
            detail="Unsupported device model/build cannot receive restriction commands",
        )

    if payload.action in ("PARTIAL_RESTRICT", "FULL_RESTRICT"):
        emis = (
            db.query(EmiAccount)
            .filter(EmiAccount.device_id == device.id, EmiAccount.tenant_id == tenant_id)
            .order_by(EmiAccount.created_at.desc())
            .all()
        )
        if not any(has_valid_consent(db, e.id) for e in emis):
            raise HTTPException(
                status_code=412,
                detail="Cannot restrict device without verified customer consent (FR-011)",
            )

    policy = get_active_policy(db, tenant_id)
    policy_ver = policy.policy_version if policy else "v1.0"
    extra = {}
    if policy:
        extra["suspended_packages"] = policy.suspended_packages
        extra["essential_packages"] = policy.essential_packages

    if payload.idempotency_key:
        existing = (
            db.query(DeviceCommand)
            .filter(DeviceCommand.idempotency_key == payload.idempotency_key)
            .first()
        )
        if existing:
            return {
                "command_id": existing.id,
                "status": existing.status,
                "idempotent_replay": True,
            }

    cmd = create_signed_command(
        db,
        tenant_id=tenant_id,
        device=device,
        action=payload.action,
        policy_version=policy_ver,
        actor_id=user.id,
        reason=payload.reason,
        extra_payload=extra,
        idempotency_key=payload.idempotency_key,
    )
    db.commit()
    return {
        "command_id": cmd.id,
        "status": cmd.status,
        "signature": cmd.signature,
        "expires_at": cmd.expires_at,
    }


@app.get("/api/v1/device-commands/pending")
def get_pending_device_commands(
    device: Device = Depends(get_authenticated_device),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    cmds = (
        db.query(DeviceCommand)
        .filter(
            DeviceCommand.device_id == device.id,
            DeviceCommand.status.in_(["Queued", "Sent"]),
        )
        .order_by(DeviceCommand.issued_at.asc())
        .all()
    )
    result = []
    for cmd in cmds:
        exp = cmd.expires_at
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if exp < now:
            cmd.status = "Expired"
            continue
        cmd.status = "Sent"
        result.append(
            {
                "command_id": cmd.id,
                "action": cmd.action,
                "policy_version": cmd.policy_version,
                "idempotency_key": cmd.idempotency_key,
                "issued_at": cmd.issued_at,
                "expires_at": cmd.expires_at,
                "signature": cmd.signature,
                "payload": cmd.payload_json,
            }
        )
    db.commit()
    return {"device_id": device.id, "commands": result}


@app.post("/api/v1/device-commands/{command_id}/ack")
def ack_device_command(
    command_id: str,
    payload: DeviceCommandAckRequest,
    device: Device = Depends(get_authenticated_device),
    db: Session = Depends(get_db),
):
    cmd = (
        db.query(DeviceCommand)
        .filter(DeviceCommand.id == command_id, DeviceCommand.device_id == device.id)
        .first()
    )
    if not cmd:
        raise HTTPException(status_code=404, detail="Command not found for authenticated device")

    if cmd.status in ("Applied", "Expired", "Rejected"):
        raise HTTPException(status_code=409, detail=f"Command already finalized as {cmd.status}")

    cmd.status = payload.outcome
    ev = DeviceCommandEvent(
        id=f"EVT-{uuid.uuid4().hex[:10].upper()}",
        command_id=cmd.id,
        event_type=payload.outcome.lower(),
        result_code=payload.result_code,
        details=payload.details,
        device_timestamp=payload.device_timestamp,
    )
    db.add(ev)

    if payload.outcome == "Applied":
        if cmd.action == "ISSUE_NOTICE":
            device.restriction_state = "Notice"
        elif cmd.action == "PARTIAL_RESTRICT":
            device.restriction_state = "Partial Restricted"
        elif cmd.action == "FULL_RESTRICT":
            device.restriction_state = "Full Restricted"
        elif cmd.action == "RESTORE_ACCESS":
            device.restriction_state = "Active"
        elif cmd.action == "CLOSE_LOAN":
            device.restriction_state = "Closed"

    record_audit(
        db,
        tenant_id=device.tenant_id,
        actor_id=f"device:{device.id}",
        action=f"device_command.ack_{payload.outcome.lower()}",
        entity_type="device_command",
        entity_id=cmd.id,
        metadata={"result_code": payload.result_code, "details": payload.details},
    )
    db.commit()
    return {"command_id": cmd.id, "status": cmd.status, "restriction_state": device.restriction_state}


@app.post("/api/v1/devices/{device_id}/heartbeat")
def device_heartbeat(
    device_id: str,
    payload: DeviceHeartbeatRequest,
    device: Device = Depends(get_authenticated_device),
    db: Session = Depends(get_db),
):
    if device.id != device_id:
        raise HTTPException(status_code=403, detail="Device ID mismatch")
    device.dpc_version = payload.dpc_version
    device.is_device_owner = payload.is_device_owner
    device.applied_policy_version = payload.applied_policy_version
    if payload.os_build:
        device.os_build = payload.os_build
    device.last_checkin_at = datetime.now(timezone.utc)
    if device.restriction_state == "Unreachable":
        device.restriction_state = "Active"
    db.commit()
    return {
        "device_id": device.id,
        "last_checkin_at": device.last_checkin_at,
        "restriction_state": device.restriction_state,
    }


# ---------------------------------------------------------------------------
# 9. Notifications, Reports & Audit Logs (FR-035..FR-037)
# ---------------------------------------------------------------------------
@app.get("/api/v1/notifications")
def list_notifications(
    user: User = Depends(require_roles("shop_owner", "sales_associate", "collections_staff")),
    db: Session = Depends(get_db),
):
    tenant_id = _require_tenant_scope(user)
    rows = (
        db.query(Notification)
        .filter(Notification.tenant_id == tenant_id)
        .order_by(Notification.scheduled_at.desc())
        .limit(100)
        .all()
    )
    return [
        {
            "id": n.id,
            "customer_id": n.customer_id,
            "channel": n.channel,
            "template": n.template,
            "message": n.message,
            "delivery_status": n.delivery_status,
            "sent_at": n.sent_at,
        }
        for n in rows
    ]


@app.post("/api/v1/notifications", status_code=201)
def send_notification(
    payload: NotificationSendRequest,
    user: User = Depends(require_roles("shop_owner", "collections_staff")),
    db: Session = Depends(get_db),
):
    tenant_id = _require_tenant_scope(user)
    now = datetime.now(timezone.utc)
    ntf = Notification(
        id=f"NTF-{uuid.uuid4().hex[:8].upper()}",
        tenant_id=tenant_id,
        customer_id=payload.customer_id,
        emi_account_id=payload.emi_account_id,
        channel=payload.channel,
        template=payload.template,
        message=payload.message,
        scheduled_at=now,
        sent_at=now,
        delivery_status="Sent",
    )
    db.add(ntf)
    db.commit()
    return {"id": ntf.id, "delivery_status": ntf.delivery_status}


@app.get("/api/v1/reports/collections")
def collections_report(
    user: User = Depends(require_roles("shop_owner", "collections_staff")),
    db: Session = Depends(get_db),
):
    tenant_id = _require_tenant_scope(user)
    verified_total = sum(
        p.amount
        for p in db.query(Payment)
        .filter(Payment.tenant_id == tenant_id, Payment.verification_status == "Verified")
        .all()
    )
    pending_total = sum(
        p.amount
        for p in db.query(Payment)
        .filter(Payment.tenant_id == tenant_id, Payment.verification_status == "Pending")
        .all()
    )
    overdue_accounts = (
        db.query(EmiAccount)
        .filter(EmiAccount.tenant_id == tenant_id, EmiAccount.status == "Overdue")
        .count()
    )
    return {
        "tenant_id": tenant_id,
        "verified_collections": round(verified_total, 2),
        "pending_verifications": round(pending_total, 2),
        "overdue_accounts_count": overdue_accounts,
    }


@app.get("/api/v1/audit-logs")
def get_audit_logs(
    user: User = Depends(require_roles("platform_admin", "shop_owner", "collections_staff")),
    db: Session = Depends(get_db),
):
    query = db.query(AuditLog)
    if user.role != "platform_admin":
        tenant_id = _require_tenant_scope(user)
        query = query.filter(AuditLog.tenant_id == tenant_id)
    rows = query.order_by(AuditLog.timestamp.desc()).limit(200).all()
    return [
        {
            "id": a.id,
            "tenant_id": a.tenant_id,
            "actor_id": a.actor_id,
            "action": a.action,
            "entity_type": a.entity_type,
            "entity_id": a.entity_id,
            "reason": a.reason,
            "timestamp": a.timestamp,
        }
        for a in rows
    ]
