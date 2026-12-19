import React, { useMemo, useState } from 'react';
import { Eye, Search } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { StatusBadge } from '../../components/common/StatusBadge';
import { usePhoneFin } from '../../services/phoneFinStore';
import type { EmiContract, PaymentMethod } from '../../types';
import { formatDate, formatINR } from '../../utils/formatters';

export const EmiManagementPage: React.FC = () => {
  const { state, recordPayment } = usePhoneFin();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [selectedContract, setSelectedContract] = useState<EmiContract | null>(null);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('UPI');
  const [paidToast, setPaidToast] = useState<string>('');

  const rows = useMemo(() => {
    return state.contracts.map((c) => {
      const customer = state.customers.find((cu) => cu.id === c.customerId);
      const product = state.products.find((p) => p.id === c.productId);
      const insts = state.installments
        .filter((i) => i.contractId === c.id)
        .sort((a, b) => a.installmentNumber - b.installmentNumber);

      const amountPaid = insts.reduce((sum, i) => sum + i.paidAmount, 0);
      const remainingAmount = insts.reduce(
        (sum, i) => sum + Math.max(0, i.emiAmount - i.paidAmount),
        0
      );
      const nextDue = insts.find((i) => i.status !== 'Paid');

      return {
        contract: c,
        customer,
        product,
        insts,
        amountPaid,
        remainingAmount,
        nextDueDate: nextDue?.dueDate,
      };
    });
  }, [state]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const matchSearch =
        !q ||
        r.contract.id.toLowerCase().includes(q) ||
        (r.customer?.fullName.toLowerCase().includes(q) ?? false) ||
        r.contract.imei.includes(q);
      const matchStatus = statusFilter === 'All' || r.contract.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [rows, search, statusFilter]);

  const selectedDetail = selectedContract
    ? rows.find((r) => r.contract.id === selectedContract.id)
    : null;

  const handleQuickPayInstallment = (instId: string, amount: number) => {
    if (!selectedDetail) return;
    const p = recordPayment({
      customerId: selectedDetail.contract.customerId,
      saleId: selectedDetail.contract.saleId,
      contractId: selectedDetail.contract.id,
      installmentId: instId,
      amount,
      method: payMethod,
      notes: 'Recorded from EMI Contract Details',
    });
    setPaidToast(`Payment recorded (${p.receiptNumber}) — ${formatINR(amount)}`);
    setTimeout(() => setPaidToast(''), 4000);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">EMI Contract Management</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Click any EMI contract to inspect its complete installment schedule and record payments
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Contract ID, Customer Name, or IMEI..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
        >
          <option value="All">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Payment Due">Payment Due</option>
          <option value="Overdue">Overdue</option>
          <option value="Under Review">Under Review</option>
          <option value="Completed">Completed</option>
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="px-4 py-3">Contract</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Phone &amp; IMEI</th>
                <th className="px-4 py-3 text-right">Financed</th>
                <th className="px-4 py-3 text-right">Down Pmt</th>
                <th className="px-4 py-3 text-right">Monthly EMI</th>
                <th className="px-4 py-3 text-right">Paid / Remaining</th>
                <th className="px-4 py-3">Next Due</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">View</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.map((r) => (
                <tr
                  key={r.contract.id}
                  onClick={() => setSelectedContract(r.contract)}
                  className="hover:bg-slate-50 cursor-pointer"
                >
                  <td className="px-4 py-3 font-mono font-semibold text-blue-900">
                    {r.contract.id}
                    <div className="text-[11px] text-slate-500 font-sans font-normal">
                      {r.contract.tenureMonths}m @ {r.contract.interestRate}%
                    </div>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {r.customer?.fullName ?? r.contract.customerId}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800">
                      {r.product?.brand} {r.product?.modelName}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500">{r.contract.imei}</div>
                  </td>
                  <td className="px-4 py-3 text-right font-medium">
                    {formatINR(r.contract.financedAmount)}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-600">
                    {formatINR(r.contract.downPayment)}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-slate-900">
                    {formatINR(r.contract.monthlyEmi)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="font-semibold text-emerald-700">{formatINR(r.amountPaid)}</div>
                    <div className="text-slate-500">{formatINR(r.remainingAmount)}</div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {r.nextDueDate ? formatDate(r.nextDueDate) : 'Completed'}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={r.contract.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedContract(r.contract);
                      }}
                      className="p-1.5 rounded-lg text-slate-600 hover:bg-blue-50 hover:text-blue-700"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Contract Detail & Schedule Modal */}
      <Modal
        open={Boolean(selectedDetail)}
        onClose={() => {
          setSelectedContract(null);
          setPaidToast('');
        }}
        title={
          selectedDetail
            ? `EMI Contract ${selectedDetail.contract.id}`
            : 'EMI Contract Details'
        }
        subtitle={
          selectedDetail
            ? `${selectedDetail.customer?.fullName} • ${selectedDetail.product?.brand} ${selectedDetail.product?.modelName}`
            : ''
        }
        maxWidthClass="max-w-3xl"
      >
        {selectedDetail && (
          <div className="space-y-5">
            {paidToast && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                {paidToast}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
              <div>
                <p className="text-slate-500">Finance Partner</p>
                <p className="font-semibold text-slate-900">
                  {selectedDetail.contract.financePartner}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Agreement Ref</p>
                <p className="font-mono font-semibold text-slate-900">
                  {selectedDetail.contract.agreementRef}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Paid / Total Payable</p>
                <p className="font-semibold text-slate-900">
                  {formatINR(selectedDetail.amountPaid)} /{' '}
                  {formatINR(selectedDetail.contract.totalPayable)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Status</p>
                <StatusBadge status={selectedDetail.contract.status} className="mt-0.5" />
              </div>
            </div>

            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                Installment Schedule ({selectedDetail.insts.length} Months)
              </h4>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-500">Quick Pay Method:</span>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                  className="px-2 py-1 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="UPI">UPI</option>
                  <option value="Cash">Cash</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Payment Gateway">Payment Gateway</option>
                </select>
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden max-h-80 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                  <tr>
                    <th className="px-3 py-2.5">Installment</th>
                    <th className="px-3 py-2.5">Due Date</th>
                    <th className="px-3 py-2.5 text-right">EMI Amount</th>
                    <th className="px-3 py-2.5 text-right">Paid Amount</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selectedDetail.insts.map((inst) => {
                    const due = Math.max(0, inst.emiAmount - inst.paidAmount);
                    return (
                      <tr key={inst.id} className="hover:bg-slate-50/60">
                        <td className="px-3 py-2.5 font-medium">{inst.installmentNumber}</td>
                        <td className="px-3 py-2.5">{formatDate(inst.dueDate)}</td>
                        <td className="px-3 py-2.5 text-right font-semibold">
                          {formatINR(inst.emiAmount)}
                        </td>
                        <td className="px-3 py-2.5 text-right text-emerald-700 font-medium">
                          {formatINR(inst.paidAmount)}
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusBadge status={inst.status} />
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {due > 0 ? (
                            <button
                              type="button"
                              onClick={() => handleQuickPayInstallment(inst.id, due)}
                              className="px-2.5 py-1 rounded bg-blue-900 text-white text-[11px] font-medium hover:bg-blue-800"
                            >
                              Record {formatINR(due)}
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400">
                              {inst.paidDate ? `Paid ${formatDate(inst.paidDate)}` : 'Settled'}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
