from datetime import date, datetime, timezone
from sqlalchemy.orm import Session

from .models import (
    Customer,
    Device,
    EmiAccount,
    EmiSchedule,
    RestrictionPolicy,
    SupportedDeviceModel,
    Tenant,
    User,
)
from .security import hash_password
from .services.emi_calculator import calculate_emi_plan


def seed_database(db: Session) -> None:
    if db.query(Tenant).count() > 0:
        return

    # 1. Tenants (Two independent shops for multi-tenant isolation)
    shop_a = Tenant(
        id="TEN-SHOP-A",
        legal_name="PhoneFin Mumbai Retail Pvt Ltd",
        display_name="PhoneFin Andheri Flagship",
        status="active",
        contact_phone="+91 22 4000 1234",
        contact_email="support@phonefin-mumbai.in",
        address="Shop 14, Link Road, Andheri West, Mumbai",
    )
    shop_b = Tenant(
        id="TEN-SHOP-B",
        legal_name="Deccan Mobile World LLP",
        display_name="Deccan Mobile Bengaluru",
        status="active",
        contact_phone="+91 80 4111 9876",
        contact_email="support@deccanmobile.in",
        address="100 Feet Road, Indiranagar, Bengaluru",
    )
    db.add_all([shop_a, shop_b])
    db.flush()

    # 2. Users across all SRS roles
    users = [
        User(
            id="USR-PLAT-1",
            tenant_id=None,
            name="Platform Super Admin",
            email="platform@phonefin.in",
            role="platform_admin",
            password_hash=hash_password("Platform@123"),
        ),
        User(
            id="USR-SHOPA-OWNER",
            tenant_id="TEN-SHOP-A",
            name="Suresh Agarwal",
            email="owner.a@phonefin.in",
            role="shop_owner",
            password_hash=hash_password("OwnerA@123"),
        ),
        User(
            id="USR-SHOPA-SALES",
            tenant_id="TEN-SHOP-A",
            name="Pranav Joshi",
            email="sales.a@phonefin.in",
            role="sales_associate",
            password_hash=hash_password("SalesA@123"),
        ),
        User(
            id="USR-SHOPA-COLL",
            tenant_id="TEN-SHOP-A",
            name="Nitin Kulkarni",
            email="collections.a@phonefin.in",
            role="collections_staff",
            password_hash=hash_password("CollA@123"),
        ),
        User(
            id="USR-SHOPB-OWNER",
            tenant_id="TEN-SHOP-B",
            name="Kiran Gowda",
            email="owner.b@deccanmobile.in",
            role="shop_owner",
            password_hash=hash_password("OwnerB@123"),
        ),
    ]
    db.add_all(users)
    db.flush()

    # 3. Supported Device Matrix (FR-017)
    supported_models = [
        SupportedDeviceModel(
            id="MDL-SAM-A55",
            manufacturer="Samsung",
            model_name="Galaxy A55 5G",
            min_android_sdk=34,
        ),
        SupportedDeviceModel(
            id="MDL-SAM-S24",
            manufacturer="Samsung",
            model_name="Galaxy S24",
            min_android_sdk=34,
        ),
        SupportedDeviceModel(
            id="MDL-ONP-13",
            manufacturer="OnePlus",
            model_name="OnePlus 13",
            min_android_sdk=34,
        ),
        SupportedDeviceModel(
            id="MDL-ONP-12R",
            manufacturer="OnePlus",
            model_name="OnePlus 12R",
            min_android_sdk=34,
        ),
        SupportedDeviceModel(
            id="MDL-EMU-PIXEL",
            manufacturer="Google",
            model_name="sdk_gphone64_x86_64",
            min_android_sdk=29,
        ),
    ]
    db.add_all(supported_models)

    # 4. Default Configurable Restriction Policy (FR-023, 8.3)
    policy = RestrictionPolicy(
        id="POL-V1-DEFAULT",
        tenant_id=None,
        policy_version="v1.0-rbi-2026",
        rules_json={
            "notice_days_after_due": 3,
            "partial_restrict_days_after_due": 7,
            "full_restrict_days_after_due": 15,
            "require_explicit_consent": True,
            "pause_on_dispute": True,
        },
        suspended_packages=[
            "com.instagram.android",
            "com.google.android.youtube",
            "com.netflix.mediaclient",
        ],
        essential_packages=[
            "com.android.dialer",
            "com.google.android.dialer",
            "com.android.messaging",
            "com.google.android.apps.messaging",
            "com.phonefin.app",
        ],
        active=True,
        effective_from=datetime.now(timezone.utc),
        approved_by="Legal & Compliance Sign-off",
    )
    db.add(policy)

    # 5. Sample Customers & Devices
    cust_a = Customer(
        id="CUST-1001",
        tenant_id="TEN-SHOP-A",
        name="Aarav Sharma",
        phone="+919820144510",
        email="aarav.sharma@example.in",
        address="402 Sapphire Heights, Andheri West, Mumbai",
    )
    cust_b = Customer(
        id="CUST-2001",
        tenant_id="TEN-SHOP-B",
        name="Deepak Shetty",
        phone="+919845099112",
        email="deepak.shetty@example.in",
        address="12 Indiranagar, Bengaluru",
    )
    db.add_all([cust_a, cust_b])
    db.flush()

    dev_a = Device(
        id="DEV-1001",
        tenant_id="TEN-SHOP-A",
        customer_id="CUST-1001",
        make="Samsung",
        model="Galaxy A55 5G",
        imei="356910283746710",
        serial_number="SAM-A55-1001",
        invoice_ref="INV-MUM-2026-001",
        is_supported_model=True,
        enrollment_state="Pending Enrollment",
        restriction_state="Active",
    )
    db.add(dev_a)
    db.flush()

    calc = calculate_emi_plan(
        sale_price=38999,
        down_payment=8999,
        fees=0,
        rate_type="reducing_balance",
        annual_interest_rate=12.0,
        tenure_months=6,
        first_due_date=date(2026, 12, 10),
    )
    emi_a = EmiAccount(
        id="EMI-1001",
        tenant_id="TEN-SHOP-A",
        customer_id="CUST-1001",
        device_id="DEV-1001",
        sale_price=38999,
        down_payment=8999,
        financed_amount=calc.financed_principal,
        fees=0,
        rate_type="reducing_balance",
        annual_interest_rate=12.0,
        tenure_months=6,
        first_due_date=date(2026, 12, 10),
        monthly_emi=calc.monthly_emi,
        total_payable=calc.total_payable,
        calculation_snapshot=calc.snapshot,
        status="Draft",
    )
    db.add(emi_a)
    db.flush()

    for row in calc.schedule:
        db.add(
            EmiSchedule(
                id=f"INST-1001-{row.sequence:02d}",
                emi_account_id="EMI-1001",
                tenant_id="TEN-SHOP-A",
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

    db.commit()
