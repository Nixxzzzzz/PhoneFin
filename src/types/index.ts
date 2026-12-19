export type UserRole =
  | 'super_admin'
  | 'store_owner'
  | 'store_manager'
  | 'accounts_executive'
  | 'sales_executive'
  | 'customer';

export interface RoleDefinition {
  id: UserRole;
  label: string;
  description: string;
  demoName: string;
  demoEmail: string;
  allowedAdminRoutes: string[];
}

export type KycStatus = 'Verified' | 'Pending' | 'Rejected';
export type CustomerAccountStatus = 'Active' | 'Flagged' | 'Closed';

export interface Customer {
  id: string;
  fullName: string;
  mobile: string;
  email: string;
  address: string;
  city: string;
  registrationDate: string; // YYYY-MM-DD
  kycStatus: KycStatus;
  accountStatus: CustomerAccountStatus;
}

export type SmartphoneBrand =
  | 'Apple'
  | 'Samsung'
  | 'OnePlus'
  | 'Vivo'
  | 'Oppo'
  | 'Xiaomi';

export type AvailabilityStatus = 'In Stock' | 'Low Stock' | 'Out of Stock' | 'Sold';

export interface SmartphoneProduct {
  id: string;
  brand: SmartphoneBrand;
  modelName: string;
  storage: string;
  colour: string;
  imei: string;
  serialNumber: string;
  purchasePrice: number;
  sellingPrice: number;
  stockQty: number;
  availabilityStatus: AvailabilityStatus;
  soldToCustomerId?: string;
  soldSaleId?: string;
}

export type PaymentType = 'Cash' | 'EMI';

export interface Sale {
  id: string;
  customerId: string;
  productId: string;
  imei: string;
  saleDate: string; // YYYY-MM-DD
  paymentType: PaymentType;
  sellingPrice: number;
  downPayment: number;
  financedAmount: number;
  emiContractId?: string;
}

export type EmiTenure = 3 | 6 | 9 | 12 | 18 | 24;

export type EmiContractStatus =
  | 'Active'
  | 'Completed'
  | 'Payment Due'
  | 'Overdue'
  | 'Under Review';

export interface EmiContract {
  id: string;
  saleId: string;
  customerId: string;
  productId: string;
  imei: string;
  sellingPrice: number;
  downPayment: number;
  financedAmount: number;
  interestRate: number; // annual %
  tenureMonths: EmiTenure;
  monthlyEmi: number;
  totalPayable: number;
  firstDueDate: string; // YYYY-MM-DD
  financePartner: string;
  agreementRef: string;
  consentRecorded: boolean;
  consentTimestamp: string;
  status: EmiContractStatus;
}

export type InstallmentStatus = 'Paid' | 'Upcoming' | 'Due Today' | 'Overdue';

export interface EmiInstallment {
  id: string;
  contractId: string;
  installmentNumber: number;
  dueDate: string; // YYYY-MM-DD
  emiAmount: number;
  principalPart: number;
  interestPart: number;
  paidAmount: number;
  paidDate?: string;
  status: InstallmentStatus;
}

export type PaymentMethod = 'UPI' | 'Cash' | 'Bank Transfer' | 'Payment Gateway';
export type PaymentVerificationStatus = 'Pending' | 'Successful' | 'Failed' | 'Reversed';

export interface Payment {
  id: string;
  receiptNumber: string;
  contractId?: string;
  saleId: string;
  customerId: string;
  installmentId?: string;
  amount: number;
  paymentDate: string; // YYYY-MM-DD
  method: PaymentMethod;
  verificationStatus: PaymentVerificationStatus;
  referenceNo: string;
  notes?: string;
}

export type DeviceManagementStatus =
  | 'Not Enrolled'
  | 'Enrolled'
  | 'Active'
  | 'Notice Issued'
  | 'Pending Eligibility Review'
  | 'Restriction Simulated'
  | 'Restoration Pending'
  | 'Restored';

export interface DeviceAuditEntry {
  id: string;
  timestamp: string;
  action: string;
  actor: string;
  details: string;
}

export interface PolicyEligibility {
  rbiComplianceReviewed: boolean;
  lenderAuthorized: boolean;
  explicitConsent: boolean;
  oemOsSupported: boolean;
  noticePeriodServed: boolean;
}

export interface DeviceManagementRecord {
  id: string;
  imei: string;
  customerId: string;
  contractId: string;
  deviceModel: string;
  enrollmentStatus: 'Enrolled' | 'Not Enrolled';
  financeConsentStatus: 'Consented' | 'Pending';
  managementStatus: DeviceManagementStatus;
  lastSyncAt: string;
  currentRestrictionStatus:
    | 'None'
    | 'Notice Issued'
    | 'Simulated Restriction'
    | 'Restoration Pending'
    | 'Restored';
  policyChecklist: PolicyEligibility;
  history: DeviceAuditEntry[];
}

export type NotificationChannel = 'Mobile Push' | 'SMS' | 'Email' | 'WhatsApp';
export type NotificationStatus = 'Sent' | 'Scheduled' | 'Failed';
export type NotificationTrigger =
  | '7d_before'
  | '3d_before'
  | '1d_before'
  | 'on_due'
  | 'after_due'
  | 'payment_success'
  | 'device_notice'
  | 'manual';

export interface NotificationRecord {
  id: string;
  customerId: string;
  contractId?: string;
  title: string;
  message: string;
  channel: NotificationChannel;
  triggerType: NotificationTrigger;
  status: NotificationStatus;
  scheduledFor: string;
  sentAt?: string;
  read: boolean;
  linkTarget: 'emi' | 'payments' | 'devices' | 'support';
}

export interface ReminderScheduleConfig {
  daysBefore: number[]; // e.g., [7, 3, 1]
  onDueDate: boolean;
  daysAfterDue: number[]; // e.g., [1, 7, 15]
  channels: Record<NotificationChannel, boolean>;
}

export type ComplaintCategory =
  | 'Payment Issue'
  | 'Wrong EMI Amount'
  | 'Request Payment Confirmation'
  | 'Device Restriction Query'
  | 'General';

export type ComplaintStatus = 'Open' | 'In Review' | 'Resolved';

export interface ComplaintTicket {
  id: string;
  customerId: string;
  contractId?: string;
  category: ComplaintCategory;
  subject: string;
  description: string;
  status: ComplaintStatus;
  createdAt: string;
  updatedAt: string;
  resolutionNote?: string;
}

export interface PhoneFinState {
  customers: Customer[];
  products: SmartphoneProduct[];
  sales: Sale[];
  contracts: EmiContract[];
  installments: EmiInstallment[];
  payments: Payment[];
  devices: DeviceManagementRecord[];
  notifications: NotificationRecord[];
  reminderConfig: ReminderScheduleConfig;
  complaints: ComplaintTicket[];
}
