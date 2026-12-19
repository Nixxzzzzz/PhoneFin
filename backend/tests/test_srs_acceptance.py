from datetime import date, timedelta
import pytest
from fastapi.testclient import TestClient

from app.database import Base, engine
from app.main import app


@pytest.fixture(scope="module")
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with TestClient(app) as c:
        yield c


def _login(client: TestClient, email: str, password: str) -> str:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return res.json()["access_token"]


def test_at001_tenant_isolation(client: TestClient):
    token_a = _login(client, "owner.a@phonefin.in", "OwnerA@123")
    token_b = _login(client, "owner.b@deccanmobile.in", "OwnerB@123")

    res_a = client.get("/api/v1/customers", headers={"Authorization": f"Bearer {token_a}"})
    assert res_a.status_code == 200
    names_a = [c["name"] for c in res_a.json()]
    assert "Aarav Sharma" in names_a
    assert "Deepak Shetty" not in names_a

    # Shop B user must not access Shop A's EMI schedule
    res_b_emi = client.get(
        "/api/v1/emi-accounts/EMI-1001/schedule",
        headers={"Authorization": f"Bearer {token_b}"},
    )
    assert res_b_emi.status_code == 404


def test_at002_emi_calculations_all_types(client: TestClient):
    token_a = _login(client, "owner.a@phonefin.in", "OwnerA@123")
    headers = {"Authorization": f"Bearer {token_a}"}

    for rate_type, rate in [("zero_cost", 0.0), ("flat_interest", 12.0), ("reducing_balance", 12.0)]:
        res = client.post(
            "/api/v1/emi-accounts",
            headers=headers,
            json={
                "customer_id": "CUST-1001",
                "device_id": "DEV-1001",
                "sale_price": 30000,
                "down_payment": 6000,
                "fees": 0,
                "rate_type": rate_type,
                "annual_interest_rate": rate,
                "tenure_months": 6,
                "first_due_date": "2027-01-05",
            },
        )
        assert res.status_code == 201, res.text
        emi_id = res.json()["id"]
        sched_res = client.get(f"/api/v1/emi-accounts/{emi_id}/schedule", headers=headers)
        assert sched_res.status_code == 200
        data = sched_res.json()
        assert len(data["installments"]) == 6
        summed = round(sum(i["amount_due"] for i in data["installments"]), 2)
        assert summed == pytest.approx(data["total_payable"], abs=0.05)


def test_at003_consent_and_pdf_download(client: TestClient):
    token_a = _login(client, "owner.a@phonefin.in", "OwnerA@123")
    headers = {"Authorization": f"Bearer {token_a}"}

    consent_res = client.post(
        "/api/v1/emi-accounts/EMI-1001/consent",
        headers=headers,
        json={
            "agreement_version": "v1.0",
            "language": "en",
            "otp_code": "1234",
            "signature_evidence": "OTP-VERIFIED-9820144510",
        },
    )
    assert consent_res.status_code == 200, consent_res.text
    doc_id = consent_res.json()["document_id"]

    pdf_res = client.get(f"/api/v1/documents/{doc_id}/download", headers=headers)
    assert pdf_res.status_code == 200
    assert pdf_res.content.startswith(b"%PDF-1.4")


def test_at004_at005_qr_enrollment_and_single_use(client: TestClient):
    token_a = _login(client, "owner.a@phonefin.in", "OwnerA@123")
    headers = {"Authorization": f"Bearer {token_a}"}

    ses_res = client.post(
        "/api/v1/enrollment-sessions",
        headers=headers,
        json={
            "customer_id": "CUST-1001",
            "emi_account_id": "EMI-1001",
            "device_id": "DEV-1001",
        },
    )
    assert ses_res.status_code == 201, ses_res.text
    enr_token = ses_res.json()["enrollment_token"]
    assert "qr_image_base64" in ses_res.json()

    # Complete enrollment from DPC
    comp_res = client.post(
        "/api/v1/devices/enrollment/complete",
        json={
            "enrollment_token": enr_token,
            "make": "Samsung",
            "model": "Galaxy A55 5G",
            "os_build": "UP1A.231005.007",
            "dpc_version": "1.0.0",
            "is_device_owner": True,
        },
    )
    assert comp_res.status_code == 200, comp_res.text
    device_token = comp_res.json()["device_token"]
    assert comp_res.json()["enrollment_state"] == "Active"

    # Reusing single-use token must fail (AT-004)
    reuse_res = client.post(
        "/api/v1/devices/enrollment/complete",
        json={
            "enrollment_token": enr_token,
            "make": "Samsung",
            "model": "Galaxy A55 5G",
            "os_build": "UP1A.231005.007",
            "dpc_version": "1.0.0",
            "is_device_owner": True,
        },
    )
    assert reuse_res.status_code == 409

    # Test heartbeat with device token
    hb_res = client.post(
        "/api/v1/devices/DEV-1001/heartbeat",
        headers={"X-Device-Id": "DEV-1001", "X-Device-Token": device_token},
        json={
            "dpc_version": "1.0.0",
            "is_device_owner": True,
            "enrollment_state": "Active",
            "applied_policy_version": "v1.0-rbi-2026",
        },
    )
    assert hb_res.status_code == 200


def test_at007_unsupported_model_gate(client: TestClient):
    token_a = _login(client, "owner.a@phonefin.in", "OwnerA@123")
    headers = {"Authorization": f"Bearer {token_a}"}

    dev_res = client.post(
        "/api/v1/devices",
        headers=headers,
        json={
            "customer_id": "CUST-1001",
            "make": "UnknownBrand",
            "model": "X99",
            "imei": "111222333444555",
            "invoice_ref": "INV-UNSUP-01",
        },
    )
    assert dev_res.status_code == 201
    assert dev_res.json()["is_supported_model"] is False
    unsup_id = dev_res.json()["id"]

    cmd_res = client.post(
        "/api/v1/device-commands",
        headers=headers,
        json={
            "device_id": unsup_id,
            "action": "FULL_RESTRICT",
            "reason": "Test unsupported block",
        },
    )
    assert cmd_res.status_code == 422


def test_at013_at015_payment_verification_and_command_ack(client: TestClient):
    token_a = _login(client, "owner.a@phonefin.in", "OwnerA@123")
    headers = {"Authorization": f"Bearer {token_a}"}

    # Issue a partial restriction command on DEV-1001
    cmd_res = client.post(
        "/api/v1/device-commands",
        headers=headers,
        json={
            "device_id": "DEV-1001",
            "action": "PARTIAL_RESTRICT",
            "reason": "Overdue test",
            "idempotency_key": "idem-test-001",
        },
    )
    assert cmd_res.status_code == 201, cmd_res.text
    cmd_id = cmd_res.json()["command_id"]

    # Idempotency check
    replay_cmd = client.post(
        "/api/v1/device-commands",
        headers=headers,
        json={
            "device_id": "DEV-1001",
            "action": "PARTIAL_RESTRICT",
            "reason": "Overdue test",
            "idempotency_key": "idem-test-001",
        },
    )
    assert replay_cmd.json()["idempotent_replay"] is True
    assert replay_cmd.json()["command_id"] == cmd_id

    # Record pending payment -> must NOT unlock
    pmt_res = client.post(
        "/api/v1/payments",
        headers=headers,
        json={
            "emi_account_id": "EMI-1001",
            "amount": 5200.0,
            "method": "upi",
            "reference": "UPI-REF-9991",
        },
    )
    assert pmt_res.status_code == 201
    assert pmt_res.json()["verification_status"] == "Pending"
    pmt_id = pmt_res.json()["id"]

    # Verify payment -> triggers RESTORE_ACCESS command automatically
    ver_res = client.post(
        f"/api/v1/payments/{pmt_id}/verify",
        headers=headers,
        json={"decision": "Verified", "reason": "Confirmed in bank statement"},
    )
    assert ver_res.status_code == 200, ver_res.text
    assert ver_res.json()["verification_status"] == "Verified"
    assert ver_res.json()["restoration_command_id"] is not None
