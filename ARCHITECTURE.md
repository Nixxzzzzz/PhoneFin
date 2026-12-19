# PhoneFin Architecture & Module Documentation

## 1. System Architecture

PhoneFin uses a single-page application (SPA) architecture with a shared reactive state store (`src/services/phoneFinStore.tsx`) backed by `localStorage`. Both the **Admin Web Portal** and the **Customer Mobile App** subscribe to the same `PhoneFinContext`, ensuring real-time synchronization across sales, EMI schedules, payments, notifications, support grievances, and simulated device-management states.

```
src/
├── types/index.ts                          # Domain interfaces (Customer, Product, Sale, EMI, Payment, Device, Notification, Ticket)
├── utils/formatters.ts                     # INR formatting, DD MMM YYYY (Asia/Kolkata), IMEI validation, EMI amortization engine, CSV export
├── data/
│   ├── roles.ts                            # 6 RBAC role definitions & Finance Partners
│   └── seedData.ts                         # 15 Customers, 20 Smartphones, 12 EMI Contracts, 5 Cash Sales, Installments, Payments, Devices
├── services/
│   └── phoneFinStore.tsx                   # Mock API & localStorage-persisted state store + business workflow mutations
├── components/
│   ├── common/                             # DemoBanner, Modal, StatusBadge, ReceiptModal
│   ├── admin/AdminLayout.tsx               # Responsive sidebar, RBAC route guards, role switcher, notification popover
│   └── customer/SimulatedRestrictionOverlay.tsx # Policy-compliant demo restriction screen (SOS & calls protected)
└── pages/
    ├── admin/
    │   ├── AdminDashboard.tsx              # 8 live KPIs, 6 Recharts visualizations, recent transactions, deadlines & alerts
    │   ├── CustomersPage.tsx               # Customer CRUD, search, payment-status filter, full purchase/EMI/payment profile
    │   ├── InventoryPage.tsx               # Smartphone CRUD, unique 15-digit IMEI validation, stock updates, sold tracking
    │   ├── NewSalePage.tsx                 # 4-step Cash/EMI checkout wizard, live schedule preview, consent & confirmation
    │   ├── EmiManagementPage.tsx           # Contract table, installment schedule modal, quick payment recording
    │   ├── PaymentsPage.tsx                # Payment recording, Pending->Successful verification, receipt generation
    │   ├── OverduePage.tsx                 # Categorized overdue management (Due Soon, Due Today, Overdue, Escalated, Disputed)
    │   ├── DeviceManagementPage.tsx        # Enrollment, 5-point policy eligibility checklist, Simulate Restriction & Restoration
    │   ├── RemindersPage.tsx               # Configurable reminder schedule, auto-check runner, manual reminders & grievance desk
    │   └── ReportsPage.tsx                 # 8 operational/financial reports with date filters & CSV export
    └── customer/
        └── CustomerApp.tsx                 # Mobile-first PWA: OTP login, Home, My Devices, EMI Schedule, Simulated Pay, Alerts, Support
```

## 2. Core Business Logic

- **Reducing-Balance EMI Engine (`calculateEmiSchedule`)**: Computes monthly EMI, principal/interest split per installment, and exact due dates in `Asia/Kolkata`.
- **Policy-Gated Simulated Device Restriction**: Enforces a 5-point compliance checklist (`rbiComplianceReviewed`, `lenderAuthorized`, `explicitConsent`, `oemOsSupported`, `noticePeriodServed`) before allowing simulated restriction, and maintains an immutable `history` audit trail.
- **Automated Restoration (`applySuccessfulPaymentToContract`)**: When an overdue installment payment is verified and no overdue installments remain on the contract, the linked device automatically transitions through `Restoration Pending` to `Restored`.
