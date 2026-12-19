import React, { useMemo, useState } from 'react';
import { CheckCircle2, FileText, Plus, Search } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { ReceiptModal } from '../../components/common/ReceiptModal';
import { StatusBadge } from '../../components/common/StatusBadge';
import { usePhoneFin } from '../../services/phoneFinStore';
import type { Payment, PaymentMethod, PaymentVerificationStatus } from '../../types';
import { formatDate, formatINR } from '../../utils/formatters';

export const PaymentsPage: React.FC = () => {
  const { state, recordPayment, updatePaymentStatus } = usePhoneFin();
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('');
  const [receiptPayment, setReceiptPayment] = useState<Payment | null>(null);
  const [recordOpen, setRecordOpen] = useState(false);

  // Record payment form
  const [selectedContractId, setSelectedContractId] = useState<string>(
    state.contracts.find((c) => c.status !== 'Completed')?.id ?? state.contracts[0]?.id ?? ''
  );
  const [selectedInstallmentId, setSelectedInstallmentId] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [method, setMethod] = useState<PaymentMethod>('UPI');
  const [referenceNo, setReferenceNo] = useState<string>('');
  const [verificationStatus, setVerificationStatus] =
    useState<PaymentVerificationStatus>('Successful');

  const activeContract = state.contracts.find((c) => c.id === selectedContractId);
  const unpaidInstallments = useMemo(() => {
    if (!activeContract) return [];
    return state.installments
      .filter((i) => i.contractId === activeContract.id && i.status !== 'Paid')
      .sort((a, b) => a.installmentNumber - b.installmentNumber);
  }, [activeContract, state.installments]);

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.payments.filter((p) => {
      const cust = state.customers.find((c) => c.id === p.customerId);
      const matchSearch =
        !q ||
        (cust?.fullName.toLowerCase().includes(q) ?? false) ||
        (p.contractId?.toLowerCase().includes(q) ?? false) ||
        p.receiptNumber.toLowerCase().includes(q) ||
        p.referenceNo.toLowerCase().includes(q);
      const matchMethod = methodFilter === 'All' || p.method === methodFilter;
      const matchDate = !dateFilter || p.paymentDate === dateFilter;
      return matchSearch && matchMethod && matchDate;
    });
  }, [state.payments, state.customers, search, methodFilter, dateFilter]);

  const openRecordModal = () => {
    const firstUnpaid = unpaidInstallments[0];
    setSelectedInstallmentId(firstUnpaid?.id ?? '');
    setAmount(firstUnpaid ? String(firstUnpaid.emiAmount - firstUnpaid.paidAmount) : '');
    setReferenceNo(`UTR${Date.now().toString().slice(-8)}`);
    setVerificationStatus('Successful');
    setRecordOpen(true);
  };

  const handleRecordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeContract) return;
    const numAmount = Number(amount);
    if (numAmount <= 0) return;

    const payment = recordPayment({
      customerId: activeContract.customerId,
      saleId: activeContract.saleId,
      contractId: activeContract.id,
      installmentId: selectedInstallmentId || undefined,
      amount: numAmount,
      method,
      referenceNo: referenceNo.trim(),
      verificationStatus,
      notes: 'Recorded by Store Accounts',
    });

    setRecordOpen(false);
    setReceiptPayment(payment);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Payment Management</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Record EMI/Cash payments, verify pending transfers &amp; generate receipts
          </p>
        </div>
        <button
          type="button"
          onClick={openRecordModal}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-900 text-white text-sm font-medium hover:bg-blue-800"
        >
          <Plus className="w-4 h-4" />
          Record EMI Payment
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Customer, Contract ID, Receipt, or Reference..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>
        <select
          value={methodFilter}
          onChange={(e) => setMethodFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
        >
          <option value="All">All Methods</option>
          <option value="UPI">UPI</option>
          <option value="Cash">Cash</option>
          <option value="Bank Transfer">Bank Transfer</option>
          <option value="Payment Gateway">Payment Gateway</option>
        </select>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          aria-label="Filter by date"
        />
      </div>

      {/* Payments Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="px-4 py-3">Receipt</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Contract / Sale</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Method &amp; Ref</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3">Verification</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredPayments.map((p) => {
                const cust = state.customers.find((c) => c.id === p.customerId);
                return (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                      {p.receiptNumber}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {cust?.fullName ?? p.customerId}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700">
                      {p.contractId ?? p.saleId}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{formatDate(p.paymentDate)}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">{p.method}</div>
                      <div className="font-mono text-[11px] text-slate-500">{p.referenceNo}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900">
                      {formatINR(p.amount)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={p.verificationStatus} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {p.verificationStatus === 'Pending' && (
                          <button
                            type="button"
                            onClick={() => updatePaymentStatus(p.id, 'Successful')}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-600 text-white text-[11px] font-medium hover:bg-emerald-700"
                            title="Verify & Apply Payment"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            Verify
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setReceiptPayment(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 text-slate-700 hover:bg-slate-100 text-[11px] font-medium"
                        >
                          <FileText className="w-3 h-3" />
                          Receipt
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Payment Modal */}
      <Modal
        open={recordOpen}
        onClose={() => setRecordOpen(false)}
        title="Record EMI Payment"
        subtitle="Simulated payment recording — updates both Admin Portal and Customer App"
      >
        <form onSubmit={handleRecordSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              EMI Contract
            </label>
            <select
              value={selectedContractId}
              onChange={(e) => {
                const cid = e.target.value;
                setSelectedContractId(cid);
                const nextUnpaid = state.installments
                  .filter((i) => i.contractId === cid && i.status !== 'Paid')
                  .sort((a, b) => a.installmentNumber - b.installmentNumber)[0];
                setSelectedInstallmentId(nextUnpaid?.id ?? '');
                setAmount(
                  nextUnpaid ? String(nextUnpaid.emiAmount - nextUnpaid.paidAmount) : ''
                );
              }}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              {state.contracts.map((c) => {
                const cust = state.customers.find((cu) => cu.id === c.customerId);
                return (
                  <option key={c.id} value={c.id}>
                    {c.id} — {cust?.fullName} ({c.status})
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Installment
            </label>
            <select
              value={selectedInstallmentId}
              onChange={(e) => {
                setSelectedInstallmentId(e.target.value);
                const inst = unpaidInstallments.find((i) => i.id === e.target.value);
                if (inst) setAmount(String(inst.emiAmount - inst.paidAmount));
              }}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              {unpaidInstallments.length === 0 ? (
                <option value="">All installments paid</option>
              ) : (
                unpaidInstallments.map((i) => (
                  <option key={i.id} value={i.id}>
                    EMI #{i.installmentNumber} — Due {formatDate(i.dueDate)} (
                    {formatINR(i.emiAmount - i.paidAmount)}) [{i.status}]
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Amount (₹)</label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                min={1}
                required
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Payment Method
              </label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as PaymentMethod)}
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
                Reference No
              </label>
              <input
                type="text"
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Verification Status
              </label>
              <select
                value={verificationStatus}
                onChange={(e) =>
                  setVerificationStatus(e.target.value as PaymentVerificationStatus)
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="Successful">Successful</option>
                <option value="Pending">Pending</option>
                <option value="Failed">Failed</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRecordOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-900 text-white text-sm font-medium hover:bg-blue-800"
            >
              Confirm Payment
            </button>
          </div>
        </form>
      </Modal>

      <ReceiptModal
        payment={receiptPayment}
        customer={
          receiptPayment
            ? state.customers.find((c) => c.id === receiptPayment.customerId)
            : undefined
        }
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
    </div>
  );
};
