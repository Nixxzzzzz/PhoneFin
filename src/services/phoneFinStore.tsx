import React, { createContext, useContext, useEffect, useState } from 'react';
import type {
  ComplaintCategory,
  ComplaintStatus,
  ComplaintTicket,
  Customer,
  DeviceManagementRecord,
  EmiContract,
  EmiInstallment,
  EmiTenure,
  NotificationChannel,
  NotificationRecord,
  Payment,
  PaymentMethod,
  PaymentType,
  PaymentVerificationStatus,
  PhoneFinState,
  PolicyEligibility,
  ReminderScheduleConfig,
  Sale,
  SmartphoneProduct,
  UserRole,
} from '../types';
import { buildSeedState } from '../data/seedData';
import {
  calculateEmiSchedule,
  computeInstallmentStatus,
  daysBetween,
  DEMO_TODAY,
  formatINR,
} from '../utils/formatters';

const STORAGE_KEY = 'phonefin_demo_state_v1';
const ROLE_STORAGE_KEY = 'phonefin_demo_role_v1';
const CUSTOMER_AUTH_KEY = 'phonefin_demo_customer_id_v1';

export interface NewSaleInput {
  customerId: string;
  productId: string;
  paymentType: PaymentType;
  paymentMethod: PaymentMethod;
  downPayment: number;
  interestRate: number;
  tenureMonths: EmiTenure;
  firstDueDate: string;
  financePartner: string;
  agreementRef: string;
  consentRecorded: boolean;
}

export interface RecordPaymentInput {
  customerId: string;
  saleId: string;
  contractId?: string;
  installmentId?: string;
  amount: number;
  method: PaymentMethod;
  referenceNo?: string;
  notes?: string;
  verificationStatus?: PaymentVerificationStatus;
}

interface PhoneFinContextValue {
  state: PhoneFinState;
  currentRole: UserRole;
  activeCustomerId: string | null;
  setRole: (role: UserRole) => void;
  loginAsCustomer: (customerId: string) => void;
  logoutCustomer: () => void;
  resetDemoData: () => void;

  // Customers
  addCustomer: (data: Omit<Customer, 'id' | 'registrationDate'>) => Customer;
  updateCustomer: (id: string, patch: Partial<Customer>) => void;

  // Inventory
  addProduct: (data: Omit<SmartphoneProduct, 'id' | 'availabilityStatus'>) => { ok: boolean; error?: string; product?: SmartphoneProduct };
  updateProduct: (id: string, patch: Partial<SmartphoneProduct>) => { ok: boolean; error?: string };
  updateStock: (id: string, newQty: number) => void;

  // Sales & EMI
  createSale: (input: NewSaleInput) => { ok: boolean; error?: string; sale?: Sale; contract?: EmiContract };

  // Payments
  recordPayment: (input: RecordPaymentInput) => Payment;
  updatePaymentStatus: (paymentId: string, status: PaymentVerificationStatus) => void;

  // Reminders & Notifications
  updateReminderConfig: (config: ReminderScheduleConfig) => void;
  runAutomaticReminders: () => number;
  sendManualReminder: (
    customerId: string,
    contractId: string | undefined,
    channel: NotificationChannel,
    title: string,
    message: string
  ) => void;
  markNotificationRead: (id: string) => void;

  // Device Management
  issueDeviceNotice: (deviceId: string, actor: string) => void;
  updateDevicePolicyChecklist: (deviceId: string, patch: Partial<PolicyEligibility>) => void;
  simulateDeviceRestriction: (deviceId: string, reason: string, actor: string) => { ok: boolean; error?: string };
  simulateDeviceRestoration: (deviceId: string, actor: string, reason?: string) => void;

  // Complaints / Support
  createComplaint: (
    customerId: string,
    contractId: string | undefined,
    category: ComplaintCategory,
    subject: string,
    description: string
  ) => void;
  updateComplaintStatus: (id: string, status: ComplaintStatus, resolutionNote?: string) => void;
}

const PhoneFinContext = createContext<PhoneFinContextValue | null>(null);

function loadInitialState(): PhoneFinState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PhoneFinState;
      if (parsed && Array.isArray(parsed.customers) && Array.isArray(parsed.products)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to seed data
  }
  return buildSeedState();
}

function nowIstIso(): string {
  return new Date().toISOString();
}

function recalculateContractStatus(
  contractId: string,
  installments: EmiInstallment[],
  currentStatus: EmiContract['status']
): EmiContract['status'] {
  const rows = installments.filter((i) => i.contractId === contractId);
  if (rows.length === 0) return currentStatus;
  if (rows.every((i) => i.status === 'Paid')) return 'Completed';
  if (rows.some((i) => i.status === 'Overdue')) {
    return currentStatus === 'Under Review' ? 'Under Review' : 'Overdue';
  }
  if (rows.some((i) => i.status === 'Due Today')) return 'Payment Due';
  return 'Active';
}

export const PhoneFinProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PhoneFinState>(loadInitialState);
  const [currentRole, setCurrentRole] = useState<UserRole>(() => {
    const saved = localStorage.getItem(ROLE_STORAGE_KEY) as UserRole | null;
    return saved ?? 'super_admin';
  });
  const [activeCustomerId, setActiveCustomerId] = useState<string | null>(() => {
    return localStorage.getItem(CUSTOMER_AUTH_KEY) || 'CUST-1001';
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  const setRole = (role: UserRole) => {
    setCurrentRole(role);
    localStorage.setItem(ROLE_STORAGE_KEY, role);
  };

  const loginAsCustomer = (customerId: string) => {
    setActiveCustomerId(customerId);
    localStorage.setItem(CUSTOMER_AUTH_KEY, customerId);
  };

  const logoutCustomer = () => {
    setActiveCustomerId(null);
    localStorage.removeItem(CUSTOMER_AUTH_KEY);
  };

  const resetDemoData = () => {
    const fresh = buildSeedState();
    setState(fresh);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
  };

  const addCustomer = (data: Omit<Customer, 'id' | 'registrationDate'>): Customer => {
    const nextNum = 1001 + state.customers.length;
    const newCustomer: Customer = {
      ...data,
      id: `CUST-${nextNum}`,
      registrationDate: DEMO_TODAY,
    };
    setState((prev) => ({
      ...prev,
      customers: [newCustomer, ...prev.customers],
    }));
    return newCustomer;
  };

  const updateCustomer = (id: string, patch: Partial<Customer>) => {
    setState((prev) => ({
      ...prev,
      customers: prev.customers.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  };

  const addProduct = (
    data: Omit<SmartphoneProduct, 'id' | 'availabilityStatus'>
  ): { ok: boolean; error?: string; product?: SmartphoneProduct } => {
    const duplicate = state.products.some((p) => p.imei === data.imei.trim());
    if (duplicate) {
      return { ok: false, error: 'A smartphone with this IMEI number already exists in inventory.' };
    }
    const nextNum = 2001 + state.products.length;
    const availabilityStatus: SmartphoneProduct['availabilityStatus'] =
      data.stockQty <= 0 ? 'Out of Stock' : data.stockQty <= 2 ? 'Low Stock' : 'In Stock';

    const newProduct: SmartphoneProduct = {
      ...data,
      id: `PRD-${nextNum}`,
      imei: data.imei.trim(),
      availabilityStatus,
    };

    setState((prev) => ({
      ...prev,
      products: [newProduct, ...prev.products],
    }));
    return { ok: true, product: newProduct };
  };

  const updateProduct = (
    id: string,
    patch: Partial<SmartphoneProduct>
  ): { ok: boolean; error?: string } => {
    if (patch.imei) {
      const duplicate = state.products.some(
        (p) => p.id !== id && p.imei === patch.imei!.trim()
      );
      if (duplicate) {
        return { ok: false, error: 'IMEI number must be unique across all devices.' };
      }
    }
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) => {
        if (p.id !== id) return p;
        const updated = { ...p, ...patch };
        if (updated.availabilityStatus !== 'Sold') {
          updated.availabilityStatus =
            updated.stockQty <= 0
              ? 'Out of Stock'
              : updated.stockQty <= 2
              ? 'Low Stock'
              : 'In Stock';
        }
        return updated;
      }),
    }));
    return { ok: true };
  };

  const updateStock = (id: string, newQty: number) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) => {
        if (p.id !== id) return p;
        const qty = Math.max(0, newQty);
        const availabilityStatus: SmartphoneProduct['availabilityStatus'] =
          qty === 0 ? 'Out of Stock' : qty <= 2 ? 'Low Stock' : 'In Stock';
        return { ...p, stockQty: qty, availabilityStatus };
      }),
    }));
  };

  const createSale = (
    input: NewSaleInput
  ): { ok: boolean; error?: string; sale?: Sale; contract?: EmiContract } => {
    const product = state.products.find((p) => p.id === input.productId);
    const customer = state.customers.find((c) => c.id === input.customerId);
    if (!product) return { ok: false, error: 'Selected smartphone not found.' };
    if (!customer) return { ok: false, error: 'Selected customer not found.' };
    if (product.stockQty <= 0 || product.availabilityStatus === 'Sold') {
      return { ok: false, error: 'Selected smartphone is out of stock.' };
    }

    const saleId = `SALE-${3001 + state.sales.length}`;
    const paymentId = `PAY-${5001 + state.payments.length}`;
    const receiptNumber = `RCP-2026-${String(101 + state.payments.length).padStart(4, '0')}`;

    if (input.paymentType === 'Cash') {
      const newSale: Sale = {
        id: saleId,
        customerId: customer.id,
        productId: product.id,
        imei: product.imei,
        saleDate: DEMO_TODAY,
        paymentType: 'Cash',
        sellingPrice: product.sellingPrice,
        downPayment: product.sellingPrice,
        financedAmount: 0,
      };

      const newPayment: Payment = {
        id: paymentId,
        receiptNumber,
        saleId,
        customerId: customer.id,
        amount: product.sellingPrice,
        paymentDate: DEMO_TODAY,
        method: input.paymentMethod,
        verificationStatus: 'Successful',
        referenceNo: `CASH-${Date.now().toString().slice(-6)}`,
        notes: `Full cash purchase: ${product.brand} ${product.modelName}`,
      };

      setState((prev) => ({
        ...prev,
        sales: [newSale, ...prev.sales],
        payments: [newPayment, ...prev.payments],
        products: prev.products.map((p) => {
          if (p.id !== product.id) return p;
          const remainingQty = Math.max(0, p.stockQty - 1);
          return {
            ...p,
            stockQty: remainingQty,
            availabilityStatus:
              remainingQty === 0 ? 'Sold' : remainingQty <= 2 ? 'Low Stock' : 'In Stock',
            soldToCustomerId: remainingQty === 0 ? customer.id : p.soldToCustomerId,
            soldSaleId: remainingQty === 0 ? saleId : p.soldSaleId,
          };
        }),
      }));

      return { ok: true, sale: newSale };
    }

    // EMI Purchase
    if (!input.consentRecorded) {
      return { ok: false, error: 'Customer financing and device-management consent must be recorded.' };
    }

    const financedAmount = Math.max(0, product.sellingPrice - input.downPayment);
    if (financedAmount <= 0) {
      return { ok: false, error: 'Financed amount must be greater than ₹0 for EMI purchase.' };
    }

    const contractId = `EMI-${4001 + state.contracts.length}`;
    const calc = calculateEmiSchedule(
      financedAmount,
      input.interestRate,
      input.tenureMonths,
      input.firstDueDate
    );

    const newSale: Sale = {
      id: saleId,
      customerId: customer.id,
      productId: product.id,
      imei: product.imei,
      saleDate: DEMO_TODAY,
      paymentType: 'EMI',
      sellingPrice: product.sellingPrice,
      downPayment: input.downPayment,
      financedAmount,
      emiContractId: contractId,
    };

    const newContract: EmiContract = {
      id: contractId,
      saleId,
      customerId: customer.id,
      productId: product.id,
      imei: product.imei,
      sellingPrice: product.sellingPrice,
      downPayment: input.downPayment,
      financedAmount,
      interestRate: input.interestRate,
      tenureMonths: input.tenureMonths,
      monthlyEmi: calc.monthlyEmi,
      totalPayable: calc.totalPayable,
      firstDueDate: input.firstDueDate,
      financePartner: input.financePartner,
      agreementRef: input.agreementRef,
      consentRecorded: true,
      consentTimestamp: nowIstIso(),
      status: 'Active',
    };

    const newInstallments: EmiInstallment[] = calc.schedule.map((row) => ({
      id: `INST-${contractId.slice(-4)}-${String(row.installmentNumber).padStart(2, '0')}`,
      contractId,
      installmentNumber: row.installmentNumber,
      dueDate: row.dueDate,
      emiAmount: row.emiAmount,
      principalPart: row.principalPart,
      interestPart: row.interestPart,
      paidAmount: 0,
      status: computeInstallmentStatus(row.dueDate, row.emiAmount, 0, DEMO_TODAY),
    }));

    const downPaymentRecord: Payment = {
      id: paymentId,
      receiptNumber,
      contractId,
      saleId,
      customerId: customer.id,
      amount: input.downPayment,
      paymentDate: DEMO_TODAY,
      method: input.paymentMethod,
      verificationStatus: 'Successful',
      referenceNo: `DP-${saleId.slice(-4)}-${Date.now().toString().slice(-4)}`,
      notes: `Down payment for ${product.brand} ${product.modelName}`,
    };

    const deviceRecord: DeviceManagementRecord = {
      id: `DEV-${6001 + state.devices.length}`,
      imei: product.imei,
      customerId: customer.id,
      contractId,
      deviceModel: `${product.brand} ${product.modelName}`,
      enrollmentStatus: 'Enrolled',
      financeConsentStatus: 'Consented',
      managementStatus: 'Active',
      lastSyncAt: nowIstIso(),
      currentRestrictionStatus: 'None',
      policyChecklist: {
        rbiComplianceReviewed: false,
        lenderAuthorized: false,
        explicitConsent: true,
        oemOsSupported: true,
        noticePeriodServed: false,
      },
      history: [
        {
          id: `AUD-${Date.now()}`,
          timestamp: nowIstIso(),
          action: 'Device Enrolled',
          actor: 'Store POS Checkout',
          details: `Enrolled under ${input.financePartner} (${input.agreementRef}) with explicit customer consent.`,
        },
      ],
    };

    const welcomeNotif: NotificationRecord = {
      id: `NOTIF-${7001 + state.notifications.length}`,
      customerId: customer.id,
      contractId,
      title: 'EMI Plan Activated',
      message: `Your ${product.brand} ${product.modelName} EMI plan (${contractId}) is active. Monthly EMI: ${formatINR(calc.monthlyEmi)}.`,
      channel: 'Mobile Push',
      triggerType: 'manual',
      status: 'Sent',
      scheduledFor: nowIstIso(),
      sentAt: nowIstIso(),
      read: false,
      linkTarget: 'emi',
    };

    setState((prev) => ({
      ...prev,
      sales: [newSale, ...prev.sales],
      contracts: [newContract, ...prev.contracts],
      installments: [...prev.installments, ...newInstallments],
      payments: [downPaymentRecord, ...prev.payments],
      devices: [deviceRecord, ...prev.devices],
      notifications: [welcomeNotif, ...prev.notifications],
      products: prev.products.map((p) => {
        if (p.id !== product.id) return p;
        const remainingQty = Math.max(0, p.stockQty - 1);
        return {
          ...p,
          stockQty: remainingQty,
          availabilityStatus:
            remainingQty === 0 ? 'Sold' : remainingQty <= 2 ? 'Low Stock' : 'In Stock',
          soldToCustomerId: customer.id,
          soldSaleId: saleId,
        };
      }),
    }));

    return { ok: true, sale: newSale, contract: newContract };
  };

  const applySuccessfulPaymentToContract = (
    prev: PhoneFinState,
    contractId: string | undefined,
    installmentId: string | undefined,
    amount: number
  ): {
    installments: EmiInstallment[];
    contracts: EmiContract[];
    devices: DeviceManagementRecord[];
    extraNotifications: NotificationRecord[];
  } => {
    let updatedInstallments = prev.installments;

    if (installmentId) {
      updatedInstallments = prev.installments.map((inst) => {
        if (inst.id !== installmentId) return inst;
        const newPaid = Math.min(inst.emiAmount, inst.paidAmount + amount);
        return {
          ...inst,
          paidAmount: newPaid,
          paidDate: DEMO_TODAY,
          status: computeInstallmentStatus(inst.dueDate, inst.emiAmount, newPaid, DEMO_TODAY),
        };
      });
    }

    const updatedContracts = prev.contracts.map((c) => {
      if (c.id !== contractId) return c;
      return {
        ...c,
        status: recalculateContractStatus(c.id, updatedInstallments, c.status),
      };
    });

    const extraNotifications: NotificationRecord[] = [];
    let updatedDevices = prev.devices;

    if (contractId) {
      const stillHasOverdue = updatedInstallments.some(
        (i) => i.contractId === contractId && i.status === 'Overdue'
      );

      updatedDevices = prev.devices.map((dev) => {
        if (dev.contractId !== contractId) return dev;
        const wasRestrictedOrNoticed =
          dev.managementStatus === 'Restriction Simulated' ||
          dev.managementStatus === 'Notice Issued' ||
          dev.managementStatus === 'Restoration Pending' ||
          dev.currentRestrictionStatus === 'Simulated Restriction';

        if (!stillHasOverdue && wasRestrictedOrNoticed) {
          extraNotifications.push({
            id: `NOTIF-${7001 + prev.notifications.length + extraNotifications.length + 1}`,
            customerId: dev.customerId,
            contractId,
            title: 'Device Access Restored',
            message: `Overdue balance cleared for ${contractId}. Device management status moved to Restoration Pending and Restored.`,
            channel: 'Mobile Push',
            triggerType: 'device_notice',
            status: 'Sent',
            scheduledFor: nowIstIso(),
            sentAt: nowIstIso(),
            read: false,
            linkTarget: 'devices',
          });

          return {
            ...dev,
            managementStatus: 'Restored',
            currentRestrictionStatus: 'Restored',
            lastSyncAt: nowIstIso(),
            history: [
              ...dev.history,
              {
                id: `AUD-${Date.now()}-1`,
                timestamp: nowIstIso(),
                action: 'Restoration Pending',
                actor: 'PhoneFin Automated Engine',
                details: 'Overdue installment payment verified; restoration workflow initiated.',
              },
              {
                id: `AUD-${Date.now()}-2`,
                timestamp: nowIstIso(),
                action: 'Device Restored (Simulated)',
                actor: 'PhoneFin Automated Engine',
                details: 'Simulated restriction cleared; full device access restored.',
              },
            ],
          };
        }
        return dev;
      });
    }

    return {
      installments: updatedInstallments,
      contracts: updatedContracts,
      devices: updatedDevices,
      extraNotifications,
    };
  };

  const recordPayment = (input: RecordPaymentInput): Payment => {
    const verificationStatus = input.verificationStatus ?? 'Successful';
    const newPayment: Payment = {
      id: `PAY-${5001 + state.payments.length}`,
      receiptNumber: `RCP-2026-${String(101 + state.payments.length).padStart(4, '0')}`,
      contractId: input.contractId,
      saleId: input.saleId,
      customerId: input.customerId,
      installmentId: input.installmentId,
      amount: input.amount,
      paymentDate: DEMO_TODAY,
      method: input.method,
      verificationStatus,
      referenceNo: input.referenceNo || `TXN${Date.now().toString().slice(-8)}`,
      notes: input.notes,
    };

    setState((prev) => {
      const successEffects =
        verificationStatus === 'Successful'
          ? applySuccessfulPaymentToContract(
              prev,
              input.contractId,
              input.installmentId,
              input.amount
            )
          : {
              installments: prev.installments,
              contracts: prev.contracts,
              devices: prev.devices,
              extraNotifications: [],
            };

      const paymentNotif: NotificationRecord = {
        id: `NOTIF-${7001 + prev.notifications.length}`,
        customerId: input.customerId,
        contractId: input.contractId,
        title:
          verificationStatus === 'Successful'
            ? 'EMI Payment Received'
            : `Payment ${verificationStatus}`,
        message:
          verificationStatus === 'Successful'
            ? `Your EMI payment of ${formatINR(input.amount)} (${newPayment.receiptNumber}) has been received successfully.`
            : `Your payment of ${formatINR(input.amount)} is currently marked as ${verificationStatus}.`,
        channel: 'Mobile Push',
        triggerType: 'payment_success',
        status: 'Sent',
        scheduledFor: nowIstIso(),
        sentAt: nowIstIso(),
        read: false,
        linkTarget: 'payments',
      };

      return {
        ...prev,
        payments: [newPayment, ...prev.payments],
        installments: successEffects.installments,
        contracts: successEffects.contracts,
        devices: successEffects.devices,
        notifications: [
          paymentNotif,
          ...successEffects.extraNotifications,
          ...prev.notifications,
        ],
      };
    });

    return newPayment;
  };

  const updatePaymentStatus = (paymentId: string, status: PaymentVerificationStatus) => {
    setState((prev) => {
      const target = prev.payments.find((p) => p.id === paymentId);
      if (!target) return prev;

      const updatedPayments = prev.payments.map((p) =>
        p.id === paymentId ? { ...p, verificationStatus: status } : p
      );

      if (status === 'Successful' && target.verificationStatus !== 'Successful') {
        const effects = applySuccessfulPaymentToContract(
          prev,
          target.contractId,
          target.installmentId,
          target.amount
        );

        const notif: NotificationRecord = {
          id: `NOTIF-${7001 + prev.notifications.length}`,
          customerId: target.customerId,
          contractId: target.contractId,
          title: 'Payment Verified & Applied',
          message: `Your payment of ${formatINR(target.amount)} (Ref: ${target.referenceNo}) has been verified.`,
          channel: 'Mobile Push',
          triggerType: 'payment_success',
          status: 'Sent',
          scheduledFor: nowIstIso(),
          sentAt: nowIstIso(),
          read: false,
          linkTarget: 'payments',
        };

        return {
          ...prev,
          payments: updatedPayments,
          installments: effects.installments,
          contracts: effects.contracts,
          devices: effects.devices,
          notifications: [notif, ...effects.extraNotifications, ...prev.notifications],
        };
      }

      return { ...prev, payments: updatedPayments };
    });
  };

  const updateReminderConfig = (config: ReminderScheduleConfig) => {
    setState((prev) => ({ ...prev, reminderConfig: config }));
  };

  const runAutomaticReminders = (): number => {
    let generated = 0;
    const newNotifs: NotificationRecord[] = [];
    const activeChannels = (
      Object.entries(state.reminderConfig.channels) as Array<[NotificationChannel, boolean]>
    )
      .filter(([, enabled]) => enabled)
      .map(([ch]) => ch);

    const primaryChannel: NotificationChannel = activeChannels[0] ?? 'Mobile Push';

    state.installments.forEach((inst) => {
      if (inst.status === 'Paid') return;
      const contract = state.contracts.find((c) => c.id === inst.contractId);
      if (!contract) return;
      const product = state.products.find((p) => p.id === contract.productId);
      const diff = daysBetween(DEMO_TODAY, inst.dueDate); // positive = days until due, negative = days past due

      let trigger: NotificationRecord['triggerType'] | null = null;
      let title = '';
      let message = '';

      if (diff > 0 && state.reminderConfig.daysBefore.includes(diff)) {
        trigger = diff === 7 ? '7d_before' : diff === 3 ? '3d_before' : '1d_before';
        title = `EMI Due in ${diff} Day${diff > 1 ? 's' : ''}`;
        message = `Your EMI of ${formatINR(inst.emiAmount)} for ${product?.modelName ?? 'Smartphone'} is due on ${inst.dueDate}.`;
      } else if (diff === 0 && state.reminderConfig.onDueDate) {
        trigger = 'on_due';
        title = 'EMI Due Today';
        message = `Your EMI of ${formatINR(inst.emiAmount)} for ${product?.modelName ?? 'Smartphone'} is due today.`;
      } else if (diff < 0) {
        trigger = 'after_due';
        title = 'Overdue EMI Reminder';
        message = `Your EMI of ${formatINR(inst.emiAmount)} is ${Math.abs(diff)} days overdue. Please review your outstanding balance.`;
      }

      if (trigger) {
        const alreadySentToday = state.notifications.some(
          (n) =>
            n.contractId === contract.id &&
            n.triggerType === trigger &&
            n.scheduledFor.startsWith(DEMO_TODAY)
        );
        if (!alreadySentToday) {
          generated += 1;
          newNotifs.push({
            id: `NOTIF-${7001 + state.notifications.length + generated}`,
            customerId: contract.customerId,
            contractId: contract.id,
            title,
            message,
            channel: primaryChannel,
            triggerType: trigger,
            status: 'Sent',
            scheduledFor: nowIstIso(),
            sentAt: nowIstIso(),
            read: false,
            linkTarget: 'emi',
          });
        }
      }
    });

    if (newNotifs.length > 0) {
      setState((prev) => ({
        ...prev,
        notifications: [...newNotifs, ...prev.notifications],
      }));
    }
    return generated;
  };

  const sendManualReminder = (
    customerId: string,
    contractId: string | undefined,
    channel: NotificationChannel,
    title: string,
    message: string
  ) => {
    const newNotif: NotificationRecord = {
      id: `NOTIF-${7001 + state.notifications.length}`,
      customerId,
      contractId,
      title,
      message,
      channel,
      triggerType: 'manual',
      status: 'Sent',
      scheduledFor: nowIstIso(),
      sentAt: nowIstIso(),
      read: false,
      linkTarget: 'emi',
    };
    setState((prev) => ({
      ...prev,
      notifications: [newNotif, ...prev.notifications],
    }));
  };

  const markNotificationRead = (id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  };

  const issueDeviceNotice = (deviceId: string, actor: string) => {
    setState((prev) => {
      const target = prev.devices.find((d) => d.id === deviceId);
      if (!target) return prev;
      const notif: NotificationRecord = {
        id: `NOTIF-${7001 + prev.notifications.length}`,
        customerId: target.customerId,
        contractId: target.contractId,
        title: 'Formal Overdue & Device Notice',
        message: `Your device finance account (${target.contractId}) has an important overdue notice. Please clear dues to avoid simulated restriction.`,
        channel: 'SMS',
        triggerType: 'device_notice',
        status: 'Sent',
        scheduledFor: nowIstIso(),
        sentAt: nowIstIso(),
        read: false,
        linkTarget: 'devices',
      };

      return {
        ...prev,
        devices: prev.devices.map((d) =>
          d.id === deviceId
            ? {
                ...d,
                managementStatus: 'Notice Issued',
                currentRestrictionStatus: 'Notice Issued',
                lastSyncAt: nowIstIso(),
                policyChecklist: { ...d.policyChecklist, noticePeriodServed: true },
                history: [
                  ...d.history,
                  {
                    id: `AUD-${Date.now()}`,
                    timestamp: nowIstIso(),
                    action: 'Formal Overdue Notice Issued',
                    actor,
                    details: 'Formal notice logged and delivered to customer.',
                  },
                ],
              }
            : d
        ),
        notifications: [notif, ...prev.notifications],
      };
    });
  };

  const updateDevicePolicyChecklist = (deviceId: string, patch: Partial<PolicyEligibility>) => {
    setState((prev) => ({
      ...prev,
      devices: prev.devices.map((d) =>
        d.id === deviceId
          ? { ...d, policyChecklist: { ...d.policyChecklist, ...patch } }
          : d
      ),
    }));
  };

  const simulateDeviceRestriction = (
    deviceId: string,
    reason: string,
    actor: string
  ): { ok: boolean; error?: string } => {
    const dev = state.devices.find((d) => d.id === deviceId);
    if (!dev) return { ok: false, error: 'Device record not found.' };

    const { policyChecklist } = dev;
    const allMet =
      policyChecklist.rbiComplianceReviewed &&
      policyChecklist.lenderAuthorized &&
      policyChecklist.explicitConsent &&
      policyChecklist.oemOsSupported &&
      policyChecklist.noticePeriodServed;

    if (!allMet) {
      return {
        ok: false,
        error:
          'Policy eligibility requirements not satisfied. Ensure RBI review, lender authorization, explicit consent, OEM/OS support, and formal notice are all verified.',
      };
    }

    setState((prev) => {
      const notif: NotificationRecord = {
        id: `NOTIF-${7001 + prev.notifications.length}`,
        customerId: dev.customerId,
        contractId: dev.contractId,
        title: 'Simulated Device Restriction Notice',
        message: `Your device finance account (${dev.contractId}) has entered Simulated Restriction mode. Essential calls & SOS remain active.`,
        channel: 'Mobile Push',
        triggerType: 'device_notice',
        status: 'Sent',
        scheduledFor: nowIstIso(),
        sentAt: nowIstIso(),
        read: false,
        linkTarget: 'devices',
      };

      return {
        ...prev,
        devices: prev.devices.map((d) =>
          d.id === deviceId
            ? {
                ...d,
                managementStatus: 'Restriction Simulated',
                currentRestrictionStatus: 'Simulated Restriction',
                lastSyncAt: nowIstIso(),
                history: [
                  ...d.history,
                  {
                    id: `AUD-${Date.now()}`,
                    timestamp: nowIstIso(),
                    action: 'Simulated Restriction Triggered',
                    actor,
                    details: `Reason: ${reason}. Policy checklist verified. Emergency SOS & incoming calls remain protected.`,
                  },
                ],
              }
            : d
        ),
        notifications: [notif, ...prev.notifications],
      };
    });

    return { ok: true };
  };

  const simulateDeviceRestoration = (deviceId: string, actor: string, reason = 'Admin manual restoration') => {
    setState((prev) => {
      const dev = prev.devices.find((d) => d.id === deviceId);
      if (!dev) return prev;

      const notif: NotificationRecord = {
        id: `NOTIF-${7001 + prev.notifications.length}`,
        customerId: dev.customerId,
        contractId: dev.contractId,
        title: 'Device Access Restored',
        message: `Simulated restriction for ${dev.deviceModel} (${dev.contractId}) has been lifted and restored.`,
        channel: 'Mobile Push',
        triggerType: 'device_notice',
        status: 'Sent',
        scheduledFor: nowIstIso(),
        sentAt: nowIstIso(),
        read: false,
        linkTarget: 'devices',
      };

      return {
        ...prev,
        devices: prev.devices.map((d) =>
          d.id === deviceId
            ? {
                ...d,
                managementStatus: 'Restored',
                currentRestrictionStatus: 'Restored',
                lastSyncAt: nowIstIso(),
                history: [
                  ...d.history,
                  {
                    id: `AUD-${Date.now()}-1`,
                    timestamp: nowIstIso(),
                    action: 'Restoration Pending',
                    actor,
                    details: reason,
                  },
                  {
                    id: `AUD-${Date.now()}-2`,
                    timestamp: nowIstIso(),
                    action: 'Device Restored (Simulated)',
                    actor,
                    details: 'Full device experience restored in Customer App.',
                  },
                ],
              }
            : d
        ),
        notifications: [notif, ...prev.notifications],
      };
    });
  };

  const createComplaint = (
    customerId: string,
    contractId: string | undefined,
    category: ComplaintCategory,
    subject: string,
    description: string
  ) => {
    const newTicket: ComplaintTicket = {
      id: `TKT-${8001 + state.complaints.length}`,
      customerId,
      contractId,
      category,
      subject,
      description,
      status: 'Open',
      createdAt: nowIstIso(),
      updatedAt: nowIstIso(),
    };
    setState((prev) => ({
      ...prev,
      complaints: [newTicket, ...prev.complaints],
    }));
  };

  const updateComplaintStatus = (
    id: string,
    status: ComplaintStatus,
    resolutionNote?: string
  ) => {
    setState((prev) => ({
      ...prev,
      complaints: prev.complaints.map((t) =>
        t.id === id
          ? {
              ...t,
              status,
              resolutionNote: resolutionNote ?? t.resolutionNote,
              updatedAt: nowIstIso(),
            }
          : t
      ),
    }));
  };

  return (
    <PhoneFinContext.Provider
      value={{
        state,
        currentRole,
        activeCustomerId,
        setRole,
        loginAsCustomer,
        logoutCustomer,
        resetDemoData,
        addCustomer,
        updateCustomer,
        addProduct,
        updateProduct,
        updateStock,
        createSale,
        recordPayment,
        updatePaymentStatus,
        updateReminderConfig,
        runAutomaticReminders,
        sendManualReminder,
        markNotificationRead,
        issueDeviceNotice,
        updateDevicePolicyChecklist,
        simulateDeviceRestriction,
        simulateDeviceRestoration,
        createComplaint,
        updateComplaintStatus,
      }}
    >
      {children}
    </PhoneFinContext.Provider>
  );
};

export function usePhoneFin(): PhoneFinContextValue {
  const ctx = useContext(PhoneFinContext);
  if (!ctx) throw new Error('usePhoneFin must be used within PhoneFinProvider');
  return ctx;
}
