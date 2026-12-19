import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Calendar,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  HelpCircle,
  Home,
  LogOut,
  Phone,
  ShieldAlert,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { DemoBanner } from '../../components/common/DemoBanner';
import { Modal } from '../../components/common/Modal';
import { ReceiptModal } from '../../components/common/ReceiptModal';
import { StatusBadge } from '../../components/common/StatusBadge';
import { SimulatedRestrictionOverlay } from '../../components/customer/SimulatedRestrictionOverlay';
import { usePhoneFin } from '../../services/phoneFinStore';
import type {
  ComplaintCategory,
  EmiInstallment,
  Payment,
  PaymentMethod,
} from '../../types';
import { formatDate, formatDateTime, formatINR, maskImei } from '../../utils/formatters';

type CustomerTab = 'home' | 'devices' | 'schedule' | 'alerts' | 'support';

const DEMO_QUICK_ACCOUNTS = [
  { id: 'CUST-1001', label: 'Aarav Sharma (Active EMI)' },
  { id: 'CUST-1002', label: 'Priya Nair (EMI Due Today)' },
  { id: 'CUST-1003', label: 'Rohan Deshmukh (Overdue Notice)' },
  { id: 'CUST-1009', label: 'Arjun Verma (Simulated Restriction)' },
];

export const CustomerApp: React.FC = () => {
  const {
    state,
    activeCustomerId,
    loginAsCustomer,
    logoutCustomer,
    recordPayment,
    markNotificationRead,
    createComplaint,
  } = usePhoneFin();

  // Auth / Onboarding state
  const [authStep, setAuthStep] = useState<'welcome' | 'otp'>('welcome');
  const [loginMobile, setLoginMobile] = useState('+91 98201 44510');
  const [otpInput, setOtpInput] = useState('1234');
  const [authError, setAuthError] = useState('');

  // App state
  const [tab, setTab] = useState<CustomerTab>('home');
  const [revealedImeis, setRevealedImeis] = useState<Record<string, boolean>>({});
  const [selectedInstallment, setSelectedInstallment] = useState<EmiInstallment | null>(null);

  // Payment Flow State
  const [payModalInst, setPayModalInst] = useState<EmiInstallment | null>(null);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('UPI');
  const [paySuccess, setPaySuccess] = useState<Payment | null>(null);
  const [receiptPayment, setReceiptPayment] = useState<Payment | null>(null);

  // Simulated Restriction Preview
  const [restrictionPreviewOpen, setRestrictionPreviewOpen] = useState(false);

  // Support Complaint Form
  const [ticketCategory, setTicketCategory] = useState<ComplaintCategory>('Payment Issue');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketDesc, setTicketDesc] = useState('');
  const [ticketToast, setTicketToast] = useState('');

  const customer = state.customers.find((c) => c.id === activeCustomerId) ?? null;

  const customerSales = useMemo(
    () => (customer ? state.sales.filter((s) => s.customerId === customer.id) : []),
    [state.sales, customer]
  );

  const customerContracts = useMemo(
    () => (customer ? state.contracts.filter((c) => c.customerId === customer.id) : []),
    [state.contracts, customer]
  );

  const customerInstallments = useMemo(() => {
    const ids = new Set(customerContracts.map((c) => c.id));
    return state.installments
      .filter((i) => ids.has(i.contractId))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [state.installments, customerContracts]);

  const customerDevices = useMemo(
    () => (customer ? state.devices.filter((d) => d.customerId === customer.id) : []),
    [state.devices, customer]
  );

  const customerNotifs = useMemo(
    () => (customer ? state.notifications.filter((n) => n.customerId === customer.id) : []),
    [state.notifications, customer]
  );

  const customerTickets = useMemo(
    () => (customer ? state.complaints.filter((t) => t.customerId === customer.id) : []),
    [state.complaints, customer]
  );

  const unreadCount = customerNotifs.filter((n) => !n.read).length;

  // Aggregate EMI KPIs for customer
  const totalFinanced = customerContracts.reduce((s, c) => s + c.financedAmount, 0);
  const totalPayable = customerContracts.reduce((s, c) => s + c.totalPayable, 0);
  const totalPaid = customerInstallments.reduce((s, i) => s + i.paidAmount, 0);
  const remainingBalance = Math.max(0, totalPayable - totalPaid);
  const progressPct = totalPayable > 0 ? Math.round((totalPaid / totalPayable) * 100) : 100;

  const nextInstallment =
    customerInstallments.find((i) => i.status === 'Overdue') ??
    customerInstallments.find((i) => i.status === 'Due Today') ??
    customerInstallments.find((i) => i.status === 'Upcoming') ??
    null;

  const restrictedDevice = customerDevices.find(
    (d) => d.currentRestrictionStatus === 'Simulated Restriction'
  );

  const handleMobileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const digits = loginMobile.replace(/\D/g, '').slice(-10);
    const match = state.customers.find((c) => c.mobile.replace(/\D/g, '').slice(-10) === digits);
    if (!match) {
      setAuthError('No customer found with this mobile number. Try a demo account below.');
      return;
    }
    setAuthStep('otp');
  };

  const handleOtpVerify = (e: React.FormEvent) => {
    e.preventDefault();
    if (otpInput.trim().length < 4) {
      setAuthError('Enter any 4-digit demo OTP (e.g. 1234).');
      return;
    }
    const digits = loginMobile.replace(/\D/g, '').slice(-10);
    const match = state.customers.find((c) => c.mobile.replace(/\D/g, '').slice(-10) === digits);
    if (match) {
      loginAsCustomer(match.id);
      setAuthStep('welcome');
    }
  };

  const handleConfirmCustomerPayment = () => {
    if (!payModalInst || !customer) return;
    const contract = state.contracts.find((c) => c.id === payModalInst.contractId);
    if (!contract) return;
    const due = Math.max(0, payModalInst.emiAmount - payModalInst.paidAmount);

    const payment = recordPayment({
      customerId: customer.id,
      saleId: contract.saleId,
      contractId: contract.id,
      installmentId: payModalInst.id,
      amount: due,
      method: payMethod,
      notes: 'Simulated customer app EMI payment',
    });

    setPayModalInst(null);
    setPaySuccess(payment);
  };

  const handleCreateTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer || !ticketSubject.trim() || !ticketDesc.trim()) return;
    createComplaint(
      customer.id,
      customerContracts[0]?.id,
      ticketCategory,
      ticketSubject.trim(),
      ticketDesc.trim()
    );
    setTicketSubject('');
    setTicketDesc('');
    setTicketToast('Your grievance has been logged and is visible in the Admin Support Desk.');
    setTimeout(() => setTicketToast(''), 4000);
  };

  // Auth Screen if logged out
  if (!customer) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col">
        <DemoBanner />
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
            <div className="bg-blue-900 text-white p-6 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center mx-auto font-bold text-lg">
                PF
              </div>
              <h1 className="text-xl font-bold">PhoneFin Customer App</h1>
              <p className="text-xs text-blue-100">
                Manage your smartphone EMI, schedule &amp; instant receipts
              </p>
            </div>

            <div className="p-6 space-y-5">
              {authError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  {authError}
                </div>
              )}

              {authStep === 'welcome' ? (
                <form onSubmit={handleMobileSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Registered Mobile Number
                    </label>
                    <input
                      type="text"
                      value={loginMobile}
                      onChange={(e) => setLoginMobile(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl"
                      placeholder="+91 98201 44510"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-blue-900 text-white text-sm font-semibold hover:bg-blue-800"
                  >
                    Send Simulated OTP
                  </button>
                </form>
              ) : (
                <form onSubmit={handleOtpVerify} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Enter 4-Digit Demo OTP (sent to {loginMobile})
                    </label>
                    <input
                      type="text"
                      maxLength={6}
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl text-center font-mono tracking-widest"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
                  >
                    Verify &amp; Login
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthStep('welcome')}
                    className="w-full text-xs text-slate-500 hover:underline"
                  >
                    Change mobile number
                  </button>
                </form>
              )}

              <div className="pt-4 border-t border-slate-200 space-y-2">
                <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  One-Click Demo Customer Accounts
                </p>
                <div className="space-y-1.5">
                  {DEMO_QUICK_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => loginAsCustomer(acc.id)}
                      className="w-full text-left px-3 py-2 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/50 text-xs font-medium text-slate-800 transition-colors"
                    >
                      {acc.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      <DemoBanner />

      {/* Mobile-First PWA Frame */}
      <div className="flex-1 flex justify-center py-0 sm:py-6 px-0 sm:px-4">
        <div className="w-full sm:max-w-[430px] bg-slate-50 sm:rounded-[32px] sm:border sm:border-slate-300 sm:shadow-2xl flex flex-col overflow-hidden min-h-[calc(100vh-40px)] sm:min-h-[780px] sm:max-h-[860px]">
          {/* App Top Bar */}
          <header className="bg-blue-900 text-white px-5 pt-4 pb-5 rounded-b-3xl shadow-sm shrink-0">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center font-bold text-sm">
                  {customer.fullName
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .slice(0, 2)}
                </div>
                <div>
                  <p className="text-[11px] text-blue-200">Welcome back,</p>
                  <h1 className="text-sm font-bold leading-tight">{customer.fullName}</h1>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={customer.id}
                  onChange={(e) => loginAsCustomer(e.target.value)}
                  className="bg-blue-800 text-white text-[11px] rounded-lg px-2 py-1 border border-blue-700 focus:outline-none max-w-[130px]"
                  aria-label="Switch demo customer"
                >
                  {state.customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.fullName}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={logoutCustomer}
                  className="p-1.5 rounded-lg bg-blue-800 hover:bg-blue-700 text-blue-100"
                  title="Sign out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          </header>

          {/* Scrollable Content */}
          <main className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Simulated Restriction Alert Banner */}
            {restrictedDevice && (
              <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3.5 flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div className="flex-1 text-xs">
                  <p className="font-bold text-rose-900">
                    Simulated Device Restriction Active
                  </p>
                  <p className="text-rose-700 mt-0.5">
                    {restrictedDevice.deviceModel} has an overdue EMI. Pay overdue amount to
                    restore access.
                  </p>
                  <button
                    type="button"
                    onClick={() => setRestrictionPreviewOpen(true)}
                    className="mt-2 px-3 py-1 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700"
                  >
                    Open Demo Restriction Screen
                  </button>
                </div>
              </div>
            )}

            {/* HOME TAB */}
            {tab === 'home' && (
              <div className="space-y-4">
                {/* Prominent Your Next EMI Card */}
                {nextInstallment ? (
                  <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Your Next EMI
                      </span>
                      <StatusBadge status={nextInstallment.status} />
                    </div>
                    <div className="flex items-baseline justify-between">
                      <div>
                        <p className="text-2xl font-bold text-slate-900">
                          {formatINR(nextInstallment.emiAmount - nextInstallment.paidAmount)}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Due on {formatDate(nextInstallment.dueDate)} • Installment #
                          {nextInstallment.installmentNumber}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPayModalInst(nextInstallment)}
                        className="px-4 py-2.5 rounded-xl bg-blue-900 text-white text-xs font-semibold hover:bg-blue-800 shadow-sm"
                      >
                        Pay Now
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-center">
                    <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto mb-1" />
                    <p className="text-sm font-bold text-emerald-900">All EMIs Paid!</p>
                    <p className="text-xs text-emerald-700">You have zero pending installments.</p>
                  </div>
                )}

                {/* Repayment Progress */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-slate-800">EMI Repayment Progress</span>
                    <span className="font-bold text-blue-900">{progressPct}%</span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                    <div className="bg-slate-50 rounded-xl p-2">
                      <p className="text-[10px] text-slate-500">Financed</p>
                      <p className="text-xs font-bold text-slate-900">{formatINR(totalFinanced)}</p>
                    </div>
                    <div className="bg-emerald-50 rounded-xl p-2">
                      <p className="text-[10px] text-emerald-700">Paid</p>
                      <p className="text-xs font-bold text-emerald-800">{formatINR(totalPaid)}</p>
                    </div>
                    <div className="bg-amber-50 rounded-xl p-2">
                      <p className="text-[10px] text-amber-700">Remaining</p>
                      <p className="text-xs font-bold text-amber-900">
                        {formatINR(remainingBalance)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Purchased Smartphones Summary */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <h2 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                      My Smartphones ({customerSales.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => setTab('devices')}
                      className="text-xs font-semibold text-blue-800"
                    >
                      View all
                    </button>
                  </div>
                  {customerSales.map((s) => {
                    const prod = state.products.find((p) => p.id === s.productId);
                    const contract = state.contracts.find((c) => c.id === s.emiContractId);
                    return (
                      <div
                        key={s.id}
                        className="bg-white rounded-2xl border border-slate-200 p-3.5 flex items-center justify-between"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-900 flex items-center justify-center">
                            <Smartphone className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-slate-900">
                              {prod?.brand} {prod?.modelName}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {prod?.storage} • {s.paymentType}
                            </p>
                          </div>
                        </div>
                        <StatusBadge status={contract?.status ?? 'Paid'} />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* MY DEVICES TAB */}
            {tab === 'devices' && (
              <div className="space-y-3">
                <h2 className="text-xs font-semibold text-slate-700 uppercase tracking-wider px-1">
                  Purchased Devices ({customerSales.length})
                </h2>
                {customerSales.map((s) => {
                  const prod = state.products.find((p) => p.id === s.productId);
                  const contract = state.contracts.find((c) => c.id === s.emiContractId);
                  const dev = state.devices.find((d) => d.contractId === s.emiContractId);
                  const isRevealed = Boolean(revealedImeis[s.id]);

                  return (
                    <div
                      key={s.id}
                      className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-xs"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">
                            {prod?.brand} {prod?.modelName}
                          </h3>
                          <p className="text-xs text-slate-500">
                            {prod?.storage} • {prod?.colour}
                          </p>
                        </div>
                        <StatusBadge status={contract?.status ?? 'Cash Paid'} />
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 text-xs bg-slate-50 p-3 rounded-xl">
                        <div>
                          <p className="text-slate-500 text-[11px]">IMEI</p>
                          <div className="flex items-center gap-1.5 font-mono font-semibold text-slate-900">
                            <span>{isRevealed ? s.imei : maskImei(s.imei)}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setRevealedImeis((prev) => ({ ...prev, [s.id]: !isRevealed }))
                              }
                              className="text-blue-800"
                              title="Toggle IMEI visibility"
                            >
                              {isRevealed ? (
                                <EyeOff className="w-3.5 h-3.5" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>
                        <div>
                          <p className="text-slate-500 text-[11px]">Purchase Date</p>
                          <p className="font-semibold text-slate-900">{formatDate(s.saleDate)}</p>
                        </div>
                        <div>
                          <p className="text-slate-500 text-[11px]">Purchase Price</p>
                          <p className="font-semibold text-slate-900">
                            {formatINR(s.sellingPrice)}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500 text-[11px]">Down Payment</p>
                          <p className="font-semibold text-slate-900">
                            {formatINR(s.downPayment)}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500 text-[11px]">Financed Amount</p>
                          <p className="font-semibold text-slate-900">
                            {formatINR(s.financedAmount)}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500 text-[11px]">Device Mgmt Status</p>
                          <StatusBadge
                            status={dev?.managementStatus ?? 'Not Enrolled'}
                            className="mt-0.5"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* EMI SCHEDULE TAB */}
            {tab === 'schedule' && (
              <div className="space-y-3">
                <h2 className="text-xs font-semibold text-slate-700 uppercase tracking-wider px-1">
                  EMI Installment Calendar
                </h2>
                {customerInstallments.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-xs text-slate-500">
                    No active EMI schedules found for your account.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {customerInstallments.map((inst) => (
                      <button
                        key={inst.id}
                        type="button"
                        onClick={() => setSelectedInstallment(inst)}
                        className="w-full text-left bg-white rounded-2xl border border-slate-200 p-3.5 flex items-center justify-between hover:border-blue-300 transition-colors"
                      >
                        <div>
                          <p className="text-xs font-bold text-slate-900">
                            Installment #{inst.installmentNumber} ({inst.contractId})
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Due {formatDate(inst.dueDate)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs font-bold text-slate-900">
                            {formatINR(inst.emiAmount)}
                          </p>
                          <StatusBadge status={inst.status} className="mt-1" />
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ALERTS / NOTIFICATIONS TAB */}
            {tab === 'alerts' && (
              <div className="space-y-3">
                <h2 className="text-xs font-semibold text-slate-700 uppercase tracking-wider px-1">
                  Notifications ({customerNotifs.length})
                </h2>
                {customerNotifs.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-xs text-slate-500">
                    No notifications yet.
                  </div>
                ) : (
                  customerNotifs.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        markNotificationRead(n.id);
                        if (n.linkTarget === 'devices') setTab('devices');
                        else if (n.linkTarget === 'support') setTab('support');
                        else setTab('schedule');
                      }}
                      className={`w-full text-left rounded-2xl border p-3.5 transition-colors ${
                        n.read
                          ? 'bg-white border-slate-200'
                          : 'bg-blue-50/70 border-blue-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">{n.title}</span>
                        <span className="text-[10px] text-slate-400">
                          {formatDateTime(n.sentAt ?? n.scheduledFor)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">{n.message}</p>
                      <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
                        <span>Channel: {n.channel}</span>
                        <span className="text-blue-700 font-semibold">Tap to view →</span>
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}

            {/* HELP & SUPPORT TAB */}
            {tab === 'support' && (
              <div className="space-y-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-slate-900">Contact PhoneFin Store</p>
                    <p className="text-[11px] text-slate-500">
                      Mon–Sun • 10:00 AM – 8:30 PM IST
                    </p>
                  </div>
                  <a
                    href="tel:+912240001234"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 text-blue-900 text-xs font-semibold"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Call Store
                  </a>
                </div>

                {ticketToast && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                    {ticketToast}
                  </div>
                )}

                <form
                  onSubmit={handleCreateTicket}
                  className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3"
                >
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                    Raise a Complaint / Query
                  </h3>
                  <select
                    value={ticketCategory}
                    onChange={(e) => setTicketCategory(e.target.value as ComplaintCategory)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="Payment Issue">Payment Issue</option>
                    <option value="Wrong EMI Amount">Wrong EMI Amount</option>
                    <option value="Request Payment Confirmation">
                      Request Payment Confirmation
                    </option>
                    <option value="Device Restriction Query">Device Restriction Query</option>
                  </select>
                  <input
                    type="text"
                    value={ticketSubject}
                    onChange={(e) => setTicketSubject(e.target.value)}
                    placeholder="Subject"
                    required
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                  />
                  <textarea
                    rows={3}
                    value={ticketDesc}
                    onChange={(e) => setTicketDesc(e.target.value)}
                    placeholder="Describe your issue..."
                    required
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                  />
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-blue-900 text-white text-xs font-semibold hover:bg-blue-800"
                  >
                    Submit Grievance
                  </button>
                </form>

                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider px-1">
                    Grievance Tracking ({customerTickets.length})
                  </h3>
                  {customerTickets.map((t) => (
                    <div
                      key={t.id}
                      className="bg-white rounded-2xl border border-slate-200 p-3.5 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-semibold text-slate-900">{t.id}</span>
                        <StatusBadge status={t.status} />
                      </div>
                      <p className="font-semibold text-slate-900">{t.subject}</p>
                      <p className="text-slate-500">{t.category}</p>
                      {t.resolutionNote && (
                        <p className="text-emerald-700 bg-emerald-50 p-2 rounded-lg mt-1">
                          {t.resolutionNote}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </main>

          {/* Bottom Navigation */}
          <nav className="bg-white border-t border-slate-200 px-2 py-2 grid grid-cols-5 gap-1 shrink-0">
            {(
              [
                { id: 'home', label: 'Home', icon: Home },
                { id: 'devices', label: 'Devices', icon: Smartphone },
                { id: 'schedule', label: 'Schedule', icon: Calendar },
                { id: 'alerts', label: 'Alerts', icon: Bell, badge: unreadCount },
                { id: 'support', label: 'Support', icon: HelpCircle },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`relative flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-medium transition-colors ${
                    active ? 'text-blue-900 bg-blue-50' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4 mb-0.5" />
                  <span>{item.label}</span>
                  {'badge' in item && item.badge ? (
                    <span className="absolute top-1 right-2.5 w-4 h-4 rounded-full bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Installment Detail Modal */}
      <Modal
        open={Boolean(selectedInstallment)}
        onClose={() => setSelectedInstallment(null)}
        title={`Installment #${selectedInstallment?.installmentNumber ?? ''}`}
        subtitle={selectedInstallment?.contractId}
        maxWidthClass="max-w-sm"
      >
        {selectedInstallment && (
          <div className="space-y-4 text-xs">
            <div className="bg-slate-50 rounded-xl p-4 space-y-2 border border-slate-200">
              <div className="flex justify-between">
                <span className="text-slate-500">Due Date</span>
                <span className="font-semibold">{formatDate(selectedInstallment.dueDate)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">EMI Amount</span>
                <span className="font-bold">{formatINR(selectedInstallment.emiAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Paid Amount</span>
                <span className="font-semibold text-emerald-700">
                  {formatINR(selectedInstallment.paidAmount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Status</span>
                <StatusBadge status={selectedInstallment.status} />
              </div>
            </div>
            {selectedInstallment.status !== 'Paid' && (
              <button
                type="button"
                onClick={() => {
                  const inst = selectedInstallment;
                  setSelectedInstallment(null);
                  setPayModalInst(inst);
                }}
                className="w-full py-2.5 rounded-xl bg-blue-900 text-white font-semibold hover:bg-blue-800"
              >
                Pay Now
              </button>
            )}
          </div>
        )}
      </Modal>

      {/* Simulated Payment Modal */}
      <Modal
        open={Boolean(payModalInst)}
        onClose={() => setPayModalInst(null)}
        title="Simulated EMI Payment"
        subtitle="Demo Mode — No real payment gateway transaction"
        maxWidthClass="max-w-sm"
      >
        {payModalInst && (
          <div className="space-y-4 text-xs">
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-amber-900 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                This is a simulated payment demonstration. Confirming will update both the
                Customer App and Admin Portal.
              </span>
            </div>

            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Contract</span>
                <span className="font-mono font-semibold">{payModalInst.contractId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Installment</span>
                <span className="font-semibold">#{payModalInst.installmentNumber}</span>
              </div>
              <div className="flex justify-between text-sm pt-1 border-t border-slate-200">
                <span className="font-semibold text-slate-700">Payable Amount</span>
                <span className="font-bold text-blue-900">
                  {formatINR(payModalInst.emiAmount - payModalInst.paidAmount)}
                </span>
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1.5">
                Select Payment Method
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['UPI', 'Payment Gateway', 'Bank Transfer', 'Cash'] as PaymentMethod[]).map(
                  (m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPayMethod(m)}
                      className={`py-2 px-3 rounded-xl border font-medium ${
                        payMethod === m
                          ? 'border-blue-900 bg-blue-50 text-blue-900'
                          : 'border-slate-200 text-slate-700'
                      }`}
                    >
                      {m}
                    </button>
                  )
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleConfirmCustomerPayment}
              className="w-full py-3 rounded-xl bg-emerald-600 text-white font-semibold hover:bg-emerald-700 flex items-center justify-center gap-2"
            >
              <CreditCard className="w-4 h-4" />
              Confirm Simulated Payment
            </button>
          </div>
        )}
      </Modal>

      {/* Payment Success Modal */}
      <Modal
        open={Boolean(paySuccess)}
        onClose={() => setPaySuccess(null)}
        title="Payment Recorded (Demo)"
        maxWidthClass="max-w-sm"
      >
        {paySuccess && (
          <div className="text-center space-y-4 text-xs">
            <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <p className="text-lg font-bold text-slate-900">{formatINR(paySuccess.amount)}</p>
              <p className="text-slate-500 mt-0.5">
                Simulated payment verified • Receipt {paySuccess.receiptNumber}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const p = paySuccess;
                setPaySuccess(null);
                setReceiptPayment(p);
              }}
              className="w-full py-2.5 rounded-xl bg-blue-900 text-white font-semibold hover:bg-blue-800"
            >
              View &amp; Download Receipt
            </button>
          </div>
        )}
      </Modal>

      <ReceiptModal
        payment={receiptPayment}
        customer={customer}
        product={
          receiptPayment
            ? state.products.find(
                (p) =>
                  p.id === state.sales.find((s) => s.id === receiptPayment.saleId)?.productId
              )
            : undefined
        }
        onClose={() => setReceiptPayment(null)}
      />

      <SimulatedRestrictionOverlay
        open={restrictionPreviewOpen && Boolean(restrictedDevice)}
        deviceModel={restrictedDevice?.deviceModel ?? ''}
        contractId={restrictedDevice?.contractId ?? ''}
        overdueAmount={
          nextInstallment ? nextInstallment.emiAmount - nextInstallment.paidAmount : 0
        }
        onPayNow={() => {
          setRestrictionPreviewOpen(false);
          if (nextInstallment) setPayModalInst(nextInstallment);
        }}
        onDismissPreview={() => setRestrictionPreviewOpen(false)}
      />
    </div>
  );
};
