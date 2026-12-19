import React, { useMemo, useState } from 'react';
import { Bell, Eye, ShieldAlert } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { StatusBadge } from '../../components/common/StatusBadge';
import { usePhoneFin } from '../../services/phoneFinStore';
import { DEMO_TODAY, daysBetween, formatDate, formatINR } from '../../utils/formatters';

type OverdueCategory = 'All' | 'Due Soon' | 'Due Today' | 'Overdue' | 'Escalated' | 'Disputed';

export const OverduePage: React.FC = () => {
  const { state, sendManualReminder, issueDeviceNotice } = usePhoneFin();
  const [categoryFilter, setCategoryFilter] = useState<OverdueCategory>('All');
  const [selectedContractId, setSelectedContractId] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  const overdueRows = useMemo(() => {
    return state.contracts
      .map((c) => {
        const cust = state.customers.find((cu) => cu.id === c.customerId);
        const prod = state.products.find((p) => p.id === c.productId);
        const dev = state.devices.find((d) => d.contractId === c.id);
        const insts = state.installments
          .filter((i) => i.contractId === c.id && i.status !== 'Paid')
          .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

        if (insts.length === 0) return null;
        const earliest = insts[0];
        const diff = daysBetween(earliest.dueDate, DEMO_TODAY); // >0 means overdue
        const totalOutstanding = insts.reduce(
          (s, i) => s + Math.max(0, i.emiAmount - i.paidAmount),
          0
        );

        const hasTicket = state.complaints.some(
          (t) => t.contractId === c.id && t.status !== 'Resolved'
        );

        let category: Exclude<OverdueCategory, 'All'> = 'Due Soon';
        if (hasTicket && c.status === 'Under Review') category = 'Disputed';
        else if (diff >= 25) category = 'Escalated';
        else if (diff > 0) category = 'Overdue';
        else if (diff === 0) category = 'Due Today';
        else if (diff >= -5) category = 'Due Soon';
        else return null; // Not due soon

        const lastPayment = state.payments
          .filter((p) => p.contractId === c.id && p.verificationStatus === 'Successful')
          .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate))[0];

        const notifs = state.notifications.filter((n) => n.contractId === c.id);
        const eligible =
          dev &&
          dev.policyChecklist.rbiComplianceReviewed &&
          dev.policyChecklist.lenderAuthorized &&
          dev.policyChecklist.explicitConsent &&
          dev.policyChecklist.oemOsSupported &&
          dev.policyChecklist.noticePeriodServed;

        return {
          contract: c,
          customer: cust,
          product: prod,
          device: dev,
          earliest,
          daysPastDue: Math.max(0, diff),
          totalOutstanding,
          lastPaymentDate: lastPayment?.paymentDate,
          reminderCount: notifs.length,
          category,
          restrictionEligibility: eligible ? 'Eligible (Policy Met)' : 'Not Eligible',
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);
  }, [state]);

  const filtered = useMemo(() => {
    if (categoryFilter === 'All') return overdueRows;
    return overdueRows.filter((r) => r.category === categoryFilter);
  }, [overdueRows, categoryFilter]);

  const selectedDetail = selectedContractId
    ? overdueRows.find((r) => r.contract.id === selectedContractId)
    : null;

  const selectedNotifs = selectedDetail
    ? state.notifications.filter((n) => n.contractId === selectedDetail.contract.id)
    : [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Overdue EMI Management</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Track due soon, due today, overdue, escalated &amp; disputed EMI accounts
        </p>
      </div>

      {toast && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
          {toast}
        </div>
      )}

      {/* Category Pills */}
      <div className="flex flex-wrap gap-2">
        {(['All', 'Due Soon', 'Due Today', 'Overdue', 'Escalated', 'Disputed'] as OverdueCategory[]).map(
          (cat) => {
            const count =
              cat === 'All'
                ? overdueRows.length
                : overdueRows.filter((r) => r.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  categoryFilter === cat
                    ? 'bg-blue-900 text-white border-blue-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {cat} ({count})
              </button>
            );
          }
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Phone &amp; IMEI</th>
                <th className="px-4 py-3 text-right">EMI Due</th>
                <th className="px-4 py-3">Due Date / DPD</th>
                <th className="px-4 py-3 text-right">Total Outstanding</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Restriction Eligibility</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.map((r) => (
                <tr key={r.contract.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{r.customer?.fullName}</div>
                    <div className="text-[11px] text-slate-500">
                      {r.contract.id} • Last paid:{' '}
                      {r.lastPaymentDate ? formatDate(r.lastPaymentDate) : 'None'}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800">
                      {r.product?.brand} {r.product?.modelName}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500">{r.contract.imei}</div>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-slate-900">
                    {formatINR(r.earliest.emiAmount - r.earliest.paidAmount)}
                  </td>
                  <td className="px-4 py-3">
                    <div>{formatDate(r.earliest.dueDate)}</div>
                    <div
                      className={`text-[11px] font-semibold ${
                        r.daysPastDue > 0 ? 'text-rose-600' : 'text-amber-600'
                      }`}
                    >
                      {r.daysPastDue > 0 ? `${r.daysPastDue} days past due` : 'Due / Upcoming'}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-slate-900">
                    {formatINR(r.totalOutstanding)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={r.category} />
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`text-[11px] font-medium ${
                        r.restrictionEligibility.startsWith('Eligible')
                          ? 'text-rose-700'
                          : 'text-slate-500'
                      }`}
                    >
                      {r.restrictionEligibility}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedContractId(r.contract.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 hover:bg-blue-50 hover:text-blue-800 font-medium"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Profile
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Customer Overdue Profile Modal */}
      <Modal
        open={Boolean(selectedDetail)}
        onClose={() => setSelectedContractId(null)}
        title={`Overdue Profile — ${selectedDetail?.customer?.fullName ?? ''}`}
        subtitle={`${selectedDetail?.contract.id} • ${selectedDetail?.product?.brand} ${selectedDetail?.product?.modelName}`}
        maxWidthClass="max-w-2xl"
      >
        {selectedDetail && (
          <div className="space-y-5 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div>
                <p className="text-slate-500">Days Past Due</p>
                <p className="font-bold text-rose-700 text-sm">{selectedDetail.daysPastDue} days</p>
              </div>
              <div>
                <p className="text-slate-500">Total Outstanding</p>
                <p className="font-bold text-slate-900 text-sm">
                  {formatINR(selectedDetail.totalOutstanding)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Reminders Sent</p>
                <p className="font-bold text-slate-900 text-sm">{selectedDetail.reminderCount}</p>
              </div>
              <div>
                <p className="text-slate-500">Device Status</p>
                <StatusBadge
                  status={selectedDetail.device?.managementStatus ?? 'Active'}
                  className="mt-0.5"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  sendManualReminder(
                    selectedDetail.contract.customerId,
                    selectedDetail.contract.id,
                    'SMS',
                    'Overdue EMI Reminder',
                    `Reminder: Your EMI of ${formatINR(
                      selectedDetail.earliest.emiAmount
                    )} for ${selectedDetail.contract.id} is overdue. Please review your balance.`
                  );
                  setToast('Manual SMS reminder sent to customer.');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-900 text-white font-medium hover:bg-blue-800"
              >
                <Bell className="w-3.5 h-3.5" />
                Send Manual Reminder
              </button>
              {selectedDetail.device && selectedDetail.daysPastDue > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    issueDeviceNotice(selectedDetail.device!.id, 'Overdue Desk');
                    setToast('Formal overdue notice issued & logged.');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-orange-600 text-white font-medium hover:bg-orange-700"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Issue Formal Notice
                </button>
              )}
            </div>

            <div>
              <h4 className="font-semibold text-slate-700 uppercase tracking-wider mb-2">
                Reminder &amp; Notice History
              </h4>
              <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-56 overflow-y-auto">
                {selectedNotifs.length === 0 ? (
                  <p className="p-4 text-slate-500 text-center">No reminders recorded yet.</p>
                ) : (
                  selectedNotifs.map((n) => (
                    <div key={n.id} className="p-3 flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900">
                          {n.title} ({n.channel})
                        </p>
                        <p className="text-slate-600 mt-0.5">{n.message}</p>
                      </div>
                      <StatusBadge status={n.status} />
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
