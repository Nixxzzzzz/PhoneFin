import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  ShieldCheck,
  Smartphone,
  UserPlus,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { FINANCE_PARTNERS } from '../../data/roles';
import { usePhoneFin } from '../../services/phoneFinStore';
import type { EmiTenure, PaymentMethod, PaymentType } from '../../types';
import {
  addMonths,
  calculateEmiSchedule,
  DEMO_TODAY,
  formatDate,
  formatINR,
} from '../../utils/formatters';

const TENURES: EmiTenure[] = [3, 6, 9, 12, 18, 24];

export const NewSalePage: React.FC = () => {
  const { state, addCustomer, createSale } = usePhoneFin();

  const [step, setStep] = useState<number>(1);
  const [customerId, setCustomerId] = useState<string>(state.customers[0]?.id ?? '');
  const [showQuickRegister, setShowQuickRegister] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustMobile, setNewCustMobile] = useState('+91 ');
  const [newCustEmail, setNewCustEmail] = useState('');
  const [newCustCity, setNewCustCity] = useState('');

  const availableProducts = useMemo(
    () => state.products.filter((p) => p.stockQty > 0 && p.availabilityStatus !== 'Sold'),
    [state.products]
  );

  const [productId, setProductId] = useState<string>(availableProducts[0]?.id ?? '');
  const selectedProduct = state.products.find((p) => p.id === productId);
  const selectedCustomer = state.customers.find((c) => c.id === customerId);

  const [paymentType, setPaymentType] = useState<PaymentType>('EMI');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [downPayment, setDownPayment] = useState<number>(20000);
  const [interestRate, setInterestRate] = useState<number>(12);
  const [tenureMonths, setTenureMonths] = useState<EmiTenure>(12);
  const [firstDueDate, setFirstDueDate] = useState<string>(addMonths(DEMO_TODAY, 1));
  const [financePartner, setFinancePartner] = useState<string>(FINANCE_PARTNERS[0]);
  const [agreementRef, setAgreementRef] = useState<string>(
    `AGR-PF-${Math.floor(100000 + Math.random() * 900000)}`
  );
  const [consentRecorded, setConsentRecorded] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [confirmedResult, setConfirmedResult] = useState<{
    saleId: string;
    contractId?: string;
  } | null>(null);

  const financedAmount = selectedProduct
    ? Math.max(0, selectedProduct.sellingPrice - downPayment)
    : 0;

  const emiCalc = useMemo(() => {
    return calculateEmiSchedule(financedAmount, interestRate, tenureMonths, firstDueDate);
  }, [financedAmount, interestRate, tenureMonths, firstDueDate]);

  const handleQuickRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustName.trim() || !newCustMobile.trim() || !newCustEmail.trim()) return;
    const created = addCustomer({
      fullName: newCustName.trim(),
      mobile: newCustMobile.trim(),
      email: newCustEmail.trim(),
      address: 'Walk-in Store Registration',
      city: newCustCity.trim() || 'Mumbai',
      kycStatus: 'Verified',
      accountStatus: 'Active',
    });
    setCustomerId(created.id);
    setShowQuickRegister(false);
    setNewCustName('');
    setNewCustMobile('+91 ');
    setNewCustEmail('');
    setNewCustCity('');
  };

  const handleConfirmSale = () => {
    setError('');
    if (!selectedCustomer || !selectedProduct) {
      setError('Please select a customer and smartphone.');
      return;
    }
    if (paymentType === 'EMI' && !consentRecorded) {
      setError('Customer consent for financing and device-management terms is required.');
      return;
    }

    const res = createSale({
      customerId: selectedCustomer.id,
      productId: selectedProduct.id,
      paymentType,
      paymentMethod,
      downPayment: paymentType === 'Cash' ? selectedProduct.sellingPrice : downPayment,
      interestRate,
      tenureMonths,
      firstDueDate,
      financePartner,
      agreementRef,
      consentRecorded,
    });

    if (!res.ok || !res.sale) {
      setError(res.error ?? 'Failed to complete sale.');
      return;
    }

    setConfirmedResult({
      saleId: res.sale.id,
      contractId: res.contract?.id,
    });
  };

  if (confirmedResult) {
    return (
      <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-slate-200 p-8 shadow-sm text-center space-y-5">
        <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Sale Confirmed Successfully!</h1>
          <p className="text-sm text-slate-500 mt-1">
            Inventory updated, IMEI linked to customer, and Customer App synchronized.
          </p>
        </div>

        <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 text-sm text-left space-y-2">
          <div className="flex justify-between">
            <span className="text-slate-500">Sales ID</span>
            <span className="font-mono font-bold text-slate-900">{confirmedResult.saleId}</span>
          </div>
          {confirmedResult.contractId && (
            <div className="flex justify-between">
              <span className="text-slate-500">EMI Contract ID</span>
              <span className="font-mono font-bold text-blue-900">
                {confirmedResult.contractId}
              </span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-slate-500">Customer</span>
            <span className="font-semibold text-slate-900">{selectedCustomer?.fullName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Smartphone</span>
            <span className="font-semibold text-slate-900">
              {selectedProduct?.brand} {selectedProduct?.modelName}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-3 pt-2">
          {confirmedResult.contractId && (
            <Link
              to="/admin/emis"
              className="px-4 py-2.5 rounded-lg bg-blue-900 text-white text-sm font-medium hover:bg-blue-800"
            >
              View EMI Contract
            </Link>
          )}
          <Link
            to="/customer"
            className="px-4 py-2.5 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50"
          >
            Open Customer App
          </Link>
          <button
            type="button"
            onClick={() => {
              setConfirmedResult(null);
              setStep(1);
              setConsentRecorded(false);
            }}
            className="px-4 py-2.5 rounded-lg bg-slate-100 text-slate-700 text-sm font-medium hover:bg-slate-200"
          >
            Create Another Sale
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">New Sale &amp; EMI Registration</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Complete customer selection, device IMEI assignment, EMI calculation &amp; consent
        </p>
      </div>

      {/* Stepper */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between text-xs font-medium overflow-x-auto gap-2">
        {[
          '1. Customer',
          '2. Smartphone',
          '3. Payment & EMI Terms',
          '4. Schedule & Consent',
        ].map((label, idx) => {
          const num = idx + 1;
          const active = step === num;
          const done = step > num;
          return (
            <button
              key={label}
              type="button"
              onClick={() => setStep(num)}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors ${
                active
                  ? 'bg-blue-900 text-white'
                  : done
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'text-slate-500 hover:bg-slate-100'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-6">
        {/* STEP 1: Customer */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                Step 1: Select or Register Customer
              </h2>
              <button
                type="button"
                onClick={() => setShowQuickRegister((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-800 hover:underline"
              >
                <UserPlus className="w-4 h-4" />
                {showQuickRegister ? 'Select Existing Customer' : 'Quick Register Customer'}
              </button>
            </div>

            {showQuickRegister ? (
              <form
                onSubmit={handleQuickRegister}
                className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200"
              >
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={newCustName}
                    onChange={(e) => setNewCustName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Mobile Number *
                  </label>
                  <input
                    type="text"
                    value={newCustMobile}
                    onChange={(e) => setNewCustMobile(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email *</label>
                  <input
                    type="email"
                    value={newCustEmail}
                    onChange={(e) => setNewCustEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
                  <input
                    type="text"
                    value={newCustCity}
                    onChange={(e) => setNewCustCity(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  />
                </div>
                <div className="sm:col-span-2 flex justify-end">
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-blue-900 text-white text-xs font-medium hover:bg-blue-800"
                  >
                    Save &amp; Select Customer
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-3">
                <label className="block text-xs font-medium text-slate-700">
                  Choose Customer
                </label>
                <select
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  {state.customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.fullName} ({c.id}) — {c.mobile} • {c.city}
                    </option>
                  ))}
                </select>
                {selectedCustomer && (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div>
                      <span className="text-slate-500">Email:</span>{' '}
                      <span className="font-medium text-slate-900">{selectedCustomer.email}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">KYC Status:</span>{' '}
                      <span className="font-semibold text-emerald-700">
                        {selectedCustomer.kycStatus}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">Account:</span>{' '}
                      <span className="font-semibold text-slate-900">
                        {selectedCustomer.accountStatus}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* STEP 2: Smartphone */}
        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-blue-900" />
              Step 2: Select Smartphone from Available Inventory
            </h2>
            {availableProducts.length === 0 ? (
              <div className="p-4 rounded-lg bg-amber-50 text-amber-800 text-sm">
                No smartphones currently in stock. Please add stock in Inventory first.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {availableProducts.map((p) => {
                  const selected = p.id === productId;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setProductId(p.id);
                        setDownPayment(Math.round(p.sellingPrice * 0.2));
                      }}
                      className={`text-left p-4 rounded-xl border transition-all ${
                        selected
                          ? 'border-blue-900 bg-blue-50/50 ring-2 ring-blue-900/20'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="text-sm font-bold text-slate-900">
                            {p.brand} {p.modelName}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {p.storage} • {p.colour}
                          </div>
                        </div>
                        <span className="text-sm font-bold text-blue-900">
                          {formatINR(p.sellingPrice)}
                        </span>
                      </div>
                      <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500 font-mono">
                        <span>IMEI: {p.imei}</span>
                        <span className="text-emerald-700 font-sans font-semibold">
                          {p.stockQty} in stock
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* STEP 3: Payment Type & EMI Terms */}
        {step === 3 && selectedProduct && (
          <div className="space-y-5">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-blue-900" />
              Step 3: Choose Payment Type &amp; Financing Terms
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(['EMI', 'Cash'] as PaymentType[]).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setPaymentType(type)}
                  className={`p-4 rounded-xl border text-left transition-all ${
                    paymentType === type
                      ? 'border-blue-900 bg-blue-50/50 ring-2 ring-blue-900/20'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="text-sm font-bold text-slate-900">
                    {type === 'EMI' ? 'EMI Purchase (Installments)' : 'Full Cash Payment'}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {type === 'EMI'
                      ? 'Down payment + flexible 3–24 month EMI schedule'
                      : `One-time full settlement of ${formatINR(selectedProduct.sellingPrice)}`}
                  </div>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {paymentType === 'EMI' ? 'Down Payment Method' : 'Payment Method'}
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="UPI">UPI</option>
                  <option value="Cash">Cash</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Payment Gateway">Payment Gateway</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Smartphone Selling Price
                </label>
                <input
                  type="text"
                  readOnly
                  value={formatINR(selectedProduct.sellingPrice)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 font-semibold"
                />
              </div>
            </div>

            {paymentType === 'EMI' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-200">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Down Payment (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={selectedProduct.sellingPrice - 1000}
                    value={downPayment}
                    onChange={(e) => setDownPayment(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Financed Amount
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={formatINR(financedAmount)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 font-bold text-blue-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Interest Rate (% p.a.)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={36}
                    step={0.5}
                    value={interestRate}
                    onChange={(e) => setInterestRate(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    EMI Tenure (Months)
                  </label>
                  <select
                    value={tenureMonths}
                    onChange={(e) => setTenureMonths(Number(e.target.value) as EmiTenure)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    {TENURES.map((t) => (
                      <option key={t} value={t}>
                        {t} Months
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    First EMI Due Date
                  </label>
                  <input
                    type="date"
                    value={firstDueDate}
                    onChange={(e) => setFirstDueDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Calculated Monthly EMI
                  </label>
                  <div className="px-3 py-2 text-sm border border-blue-200 rounded-lg bg-blue-50 font-bold text-blue-900">
                    {formatINR(emiCalc.monthlyEmi)} / mo
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Finance Partner
                  </label>
                  <select
                    value={financePartner}
                    onChange={(e) => setFinancePartner(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    {FINANCE_PARTNERS.map((fp) => (
                      <option key={fp} value={fp}>
                        {fp}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Agreement Reference No
                  </label>
                  <input
                    type="text"
                    value={agreementRef}
                    onChange={(e) => setAgreementRef(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 4: Schedule & Consent */}
        {step === 4 && selectedProduct && selectedCustomer && (
          <div className="space-y-5">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-blue-900" />
              Step 4: Review Schedule, Record Consent &amp; Confirm Sale
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
              <div>
                <p className="text-slate-500">Customer</p>
                <p className="font-semibold text-slate-900">{selectedCustomer.fullName}</p>
              </div>
              <div>
                <p className="text-slate-500">Smartphone</p>
                <p className="font-semibold text-slate-900">
                  {selectedProduct.brand} {selectedProduct.modelName}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Payment Mode</p>
                <p className="font-semibold text-slate-900">{paymentType}</p>
              </div>
              <div>
                <p className="text-slate-500">
                  {paymentType === 'EMI' ? 'Total Payable (EMI)' : 'Total Paid'}
                </p>
                <p className="font-bold text-blue-900">
                  {paymentType === 'EMI'
                    ? formatINR(emiCalc.totalPayable)
                    : formatINR(selectedProduct.sellingPrice)}
                </p>
              </div>
            </div>

            {paymentType === 'EMI' && (
              <>
                <div className="border border-slate-200 rounded-xl overflow-hidden max-h-60 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                      <tr>
                        <th className="px-3 py-2">#</th>
                        <th className="px-3 py-2">Due Date</th>
                        <th className="px-3 py-2 text-right">EMI Amount</th>
                        <th className="px-3 py-2 text-right">Principal</th>
                        <th className="px-3 py-2 text-right">Interest</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {emiCalc.schedule.map((row) => (
                        <tr key={row.installmentNumber}>
                          <td className="px-3 py-2 font-medium">{row.installmentNumber}</td>
                          <td className="px-3 py-2">{formatDate(row.dueDate)}</td>
                          <td className="px-3 py-2 text-right font-semibold">
                            {formatINR(row.emiAmount)}
                          </td>
                          <td className="px-3 py-2 text-right text-slate-600">
                            {formatINR(row.principalPart)}
                          </td>
                          <td className="px-3 py-2 text-right text-slate-600">
                            {formatINR(row.interestPart)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <label className="flex items-start gap-3 p-4 rounded-xl border border-blue-200 bg-blue-50/60 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentRecorded}
                    onChange={(e) => setConsentRecorded(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-slate-300 text-blue-900"
                  />
                  <span className="text-xs text-slate-700 leading-relaxed">
                    <strong>Customer Financing &amp; Device-Management Consent:</strong> Customer{' '}
                    <strong>{selectedCustomer.fullName}</strong> has reviewed and explicitly
                    consented to the {financePartner} EMI agreement ({agreementRef}) and
                    policy-governed device-management terms (with emergency SOS &amp; incoming calls
                    always protected).
                  </span>
                </label>
              </>
            )}
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-200">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 disabled:opacity-40 hover:bg-slate-50"
          >
            <ArrowLeft className="w-4 h-4" />
            Previous
          </button>

          {step < 4 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(4, s + 1))}
              disabled={step === 2 && !selectedProduct}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-blue-900 text-white text-sm font-medium hover:bg-blue-800 disabled:opacity-50"
            >
              Next
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleConfirmSale}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 shadow-sm"
            >
              <CheckCircle2 className="w-4 h-4" />
              Confirm Sale
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
