import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  History,
  Info,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { StatusBadge } from '../../components/common/StatusBadge';
import { usePhoneFin } from '../../services/phoneFinStore';
import type { DeviceManagementRecord } from '../../types';
import { formatDateTime } from '../../utils/formatters';

export const DeviceManagementPage: React.FC = () => {
  const {
    state,
    issueDeviceNotice,
    updateDevicePolicyChecklist,
    simulateDeviceRestriction,
    simulateDeviceRestoration,
  } = usePhoneFin();

  const [selectedDevice, setSelectedDevice] = useState<DeviceManagementRecord | null>(null);
  const [confirmRestrictDevice, setConfirmRestrictDevice] =
    useState<DeviceManagementRecord | null>(null);
  const [restrictReason, setRestrictReason] = useState(
    'Overdue > 15 days after formal 7-day notice and lender authorization'
  );
  const [actionError, setActionError] = useState('');
  const [toast, setToast] = useState('');

  const liveSelected = selectedDevice
    ? state.devices.find((d) => d.id === selectedDevice.id) ?? selectedDevice
    : null;

  const liveConfirmDevice = confirmRestrictDevice
    ? state.devices.find((d) => d.id === confirmRestrictDevice.id) ?? confirmRestrictDevice
    : null;

  const handleConfirmRestrict = () => {
    if (!liveConfirmDevice) return;
    const res = simulateDeviceRestriction(liveConfirmDevice.id, restrictReason, 'Super Admin');
    if (!res.ok) {
      setActionError(res.error ?? 'Eligibility check failed.');
      return;
    }
    setActionError('');
    setConfirmRestrictDevice(null);
    setToast(
      `Simulated restriction activated for ${liveConfirmDevice.deviceModel}. Customer App now displays the demo restriction screen.`
    );
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          Device Management &amp; Simulated Restriction
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Policy-governed device financing status, notice history &amp; simulated restriction workflow
        </p>
      </div>

      {/* Compliance Safeguard Notice */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-start gap-3 text-xs text-blue-900">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-blue-700" />
        <div>
          <strong>Prototype Safeguard &amp; Compliance Policy:</strong> Actual remote phone locking
          is <strong>not</strong> implemented. Any restriction in this demo is strictly simulated.
          Before simulating restriction, all 5 policy checks (RBI compliance review, lender
          authorization, explicit customer consent, certified OEM/OS support, and formal notice
          period) must be verified. Emergency SOS, incoming calls &amp; SMS remain protected;
          personal data (contacts, photos, call logs) is never accessed.
        </div>
      </div>

      {toast && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
          {toast}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="px-4 py-3">Device &amp; IMEI</th>
                <th className="px-4 py-3">Customer &amp; Contract</th>
                <th className="px-4 py-3">Enrollment &amp; Consent</th>
                <th className="px-4 py-3">Management Status</th>
                <th className="px-4 py-3">Restriction Status</th>
                <th className="px-4 py-3">Last Sync</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {state.devices.map((d) => {
                const cust = state.customers.find((c) => c.id === d.customerId);
                const contract = state.contracts.find((c) => c.id === d.contractId);
                return (
                  <tr key={d.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{d.deviceModel}</div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {d.id} • {d.imei}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{cust?.fullName}</div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {d.contractId} ({contract?.status})
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-1 items-start">
                        <StatusBadge status={d.enrollmentStatus} />
                        <StatusBadge status={d.financeConsentStatus} />
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={d.managementStatus} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={d.currentRestrictionStatus} />
                    </td>
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                      {formatDateTime(d.lastSyncAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedDevice(d)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 font-medium"
                        >
                          <History className="w-3.5 h-3.5" />
                          Manage
                        </button>
                        {d.currentRestrictionStatus === 'Simulated Restriction' ? (
                          <button
                            type="button"
                            onClick={() => {
                              simulateDeviceRestoration(d.id, 'Super Admin');
                              setToast(`Simulated restoration completed for ${d.deviceModel}.`);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 font-medium"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Simulate Restoration
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setActionError('');
                              setConfirmRestrictDevice(d);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 text-white hover:bg-rose-700 font-medium"
                          >
                            <ShieldAlert className="w-3.5 h-3.5" />
                            Simulate Restriction
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Device Details, Policy Checklist & History Modal */}
      <Modal
        open={Boolean(liveSelected)}
        onClose={() => setSelectedDevice(null)}
        title={`Device Control — ${liveSelected?.deviceModel ?? ''}`}
        subtitle={`${liveSelected?.id} • IMEI: ${liveSelected?.imei} • Contract: ${liveSelected?.contractId}`}
        maxWidthClass="max-w-2xl"
      >
        {liveSelected && (
          <div className="space-y-5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div className="space-y-1">
                <p className="text-slate-500">Current Management State</p>
                <div className="flex items-center gap-2">
                  <StatusBadge status={liveSelected.managementStatus} />
                  <StatusBadge status={liveSelected.currentRestrictionStatus} />
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    issueDeviceNotice(liveSelected.id, 'Super Admin');
                    setToast('Formal notice issued & recorded.');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-orange-600 text-white font-medium hover:bg-orange-700"
                >
                  Issue Formal Notice
                </button>
              </div>
            </div>

            {/* Policy Eligibility Checklist */}
            <div className="border border-slate-200 rounded-xl p-4 space-y-2.5">
              <h4 className="font-semibold text-slate-800 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-blue-900" />
                Lender &amp; Regulatory Policy Eligibility Checklist
              </h4>
              {(
                [
                  ['rbiComplianceReviewed', 'RBI Fair Practices & Digital Lending Review Completed'],
                  ['lenderAuthorized', 'Finance Partner / Lender Written Authorization Recorded'],
                  ['explicitConsent', 'Explicit Customer Contractual Consent Verified'],
                  ['oemOsSupported', 'Certified OEM / OS Enterprise Management Support Verified'],
                  ['noticePeriodServed', 'Formal 7-Day Overdue Notice Served to Customer'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={liveSelected.policyChecklist[key]}
                    onChange={(e) =>
                      updateDevicePolicyChecklist(liveSelected.id, { [key]: e.target.checked })
                    }
                    className="w-4 h-4 rounded border-slate-300 text-blue-900"
                  />
                  <span className="text-slate-700">{label}</span>
                </label>
              ))}
            </div>

            {/* Audit Trail */}
            <div>
              <h4 className="font-semibold text-slate-700 uppercase tracking-wider mb-2">
                Restriction &amp; Sync Audit History
              </h4>
              <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-56 overflow-y-auto">
                {liveSelected.history.map((h) => (
                  <div key={h.id} className="p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">{h.action}</span>
                      <span className="text-slate-400">{formatDateTime(h.timestamp)}</span>
                    </div>
                    <p className="text-slate-600 mt-0.5">{h.details}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">Actor: {h.actor}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Confirm Simulate Restriction Modal */}
      <Modal
        open={Boolean(liveConfirmDevice)}
        onClose={() => setConfirmRestrictDevice(null)}
        title="Confirm Simulated Device Restriction"
        subtitle="Demonstration workflow — no actual device lock is performed"
        maxWidthClass="max-w-lg"
      >
        {liveConfirmDevice && (
          <div className="space-y-4 text-xs">
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                You are about to trigger a <strong>Simulated Restriction</strong> screen in the
                Customer App for <strong>{liveConfirmDevice.deviceModel}</strong> (
                {liveConfirmDevice.contractId}). Emergency SOS, incoming calls &amp; SMS remain
                accessible.
              </div>
            </div>

            {actionError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700">
                {actionError}
              </div>
            )}

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-1.5">
              <p className="font-semibold text-slate-800">Policy Eligibility Status:</p>
              {Object.entries(liveConfirmDevice.policyChecklist).map(([k, val]) => (
                <div key={k} className="flex items-center gap-2">
                  <CheckCircle2
                    className={`w-3.5 h-3.5 ${val ? 'text-emerald-600' : 'text-slate-300'}`}
                  />
                  <span className={val ? 'text-slate-800' : 'text-rose-600 font-medium'}>
                    {k} {val ? '(Verified)' : '(Missing — update in Manage)'}
                  </span>
                </div>
              ))}
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Restriction Reason (Logged in Audit Trail)
              </label>
              <textarea
                rows={2}
                value={restrictReason}
                onChange={(e) => setRestrictReason(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmRestrictDevice(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRestrict}
                className="px-4 py-2 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700"
              >
                Confirm Simulated Restriction
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
