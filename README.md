# PhoneFin – Smart Device & EMI Management System (SRS v1.0)

PhoneFin is a multi-tier **EMI Phone Management System** built across three interconnected layers:

1. **Shop Admin Portal & Web Prototype** (`src/` — React + TypeScript + Tailwind CSS + Recharts)
2. **Python FastAPI Backend & Policy Engine** (`backend/` — FastAPI + SQLAlchemy + Celery/Redis + PostgreSQL/SQLite)
3. **Android Customer App & Device Policy Controller (DPC)** (`android/` — Kotlin + Jetpack Compose + `DevicePolicyManager` + WorkManager)

---

## 1. Shop Admin Portal (React + TypeScript)

```bash
npm install
npm run dev       # http://localhost:5173/admin/dashboard & /customer
npm run build
```

- Includes standalone interactive demo mode (`localStorage`) plus `src/services/apiClient.ts` for connecting to the FastAPI backend (`VITE_API_BASE_URL`).

---

## 2. Python FastAPI Backend (`backend/`)

Implements the SRS v1.0 backend specification:
- **Multi-tenancy & RBAC (`FR-001`–`FR-004`, `AT-001`)**: Platform Admin, Shop Owner, Sales Associate, Collections Staff with strict `tenant_id` isolation.
- **EMI Calculation & PDF Agreements (`FR-008`–`FR-012`, `AT-002`, `AT-003`)**: Zero-cost, flat-interest, and reducing-balance EMI engines, OTP/signature consent capture, and downloadable PDF agreements with SHA-256 hash.
- **QR Provisioning & Enrollment (`FR-013`–`FR-017`, `AT-004`–`AT-007`)**: Single-use, time-bound enrollment tokens (SHA-256 hashed), Android Setup-Time QR payload generation, and supported device matrix gating.
- **Append-Only Payment Ledger (`FR-019`–`FR-021`, `AT-013`)**: Pending → Verified/Rejected/Reversed workflow; verified payments trigger automatic `RESTORE_ACCESS` commands.
- **Signed Device Command Queue (`FR-030`–`FR-034`, `AT-014`–`AT-015`)**: HMAC-SHA256 signed commands with idempotency keys, expiry, acknowledgement outcomes, and heartbeat tracking.

### Running the Backend & Tests

```bash
cd backend
python -m venv .venv
.\.venv\Scripts\activate      # Windows
pip install -r requirements.txt

# Run SRS Acceptance Tests (AT-001..AT-015)
pytest -v

# Start FastAPI server (Swagger UI at http://localhost:8000/docs)
uvicorn app.main:app --reload --port 8000
```

### Seeded Demo Credentials
- **Platform Admin:** `platform@phonefin.in` / `Platform@123`
- **Shop A Owner:** `owner.a@phonefin.in` / `OwnerA@123`
- **Shop A Sales:** `sales.a@phonefin.in` / `SalesA@123`
- **Shop A Collections:** `collections.a@phonefin.in` / `CollA@123`
- **Shop B Owner (Tenant Isolation Test):** `owner.b@deccanmobile.in` / `OwnerB@123`

---

## 3. Android Customer App + DPC (`android/`)

Single-package Kotlin + Jetpack Compose application (`com.phonefin.app`) containing both the Customer EMI UI and the Device Policy Controller (`DeviceAdminReceiver`):
- **DPC (`com.phonefin.app.dpc`)**:
  - `PhoneFinDeviceAdminReceiver`: Setup-time Device Owner provisioning (`PROVISIONING_ADMIN_EXTRAS_BUNDLE`).
  - `DpcPolicyManager`: `setPackagesSuspended()`, `setLockTaskPackages()` + `setLockTaskFeatures()`, `DISALLOW_FACTORY_RESET`, `setUninstallBlocked()`, and essential service protection.
  - `BootCompletedReceiver` & `CommandPollingWorker`: Reboot recovery and periodic WorkManager command polling + heartbeat.
- **UI (`com.phonefin.app.ui`)**:
  - `MainActivity`: Enrollment token binding and customer EMI status dashboard.
  - `RestrictionActivity`: Custom Lock Task Mode screen displaying shop identity, outstanding balance, offline warning, grievance support call button, and **Emergency SOS / Dialer (112)**.

### Building & Testing the Android App

Open `android/` in Android Studio or run Gradle:

```bash
cd android
gradle testDebugUnitTest --no-daemon
gradle assembleDebug --no-daemon
```
