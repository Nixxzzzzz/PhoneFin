import React, { useMemo, useState } from 'react';
import { BellRing, CheckCircle2, MessageSquare, Play, Send } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { StatusBadge } from '../../components/common/StatusBadge';
import { usePhoneFin } from '../../services/phoneFinStore';
import type { ComplaintStatus, NotificationChannel } from '../../types';
import { formatDateTime } from '../../utils/formatters';

export const RemindersPage: React.FC = () => {
  const {
    state,
    updateReminderConfig,
    runAutomaticReminders,
    sendManualReminder,
    updateComplaintStatus,
  } = usePhoneFin();

  const [tab, setTab] = useState<'Sent' | 'Scheduled' | 'Failed' | 'Support'>('Sent');
  const [manualOpen, setManualOpen] = useState(false);
  const [customerId, setCustomerId] = useState(state.customers[0]?.id ?? '');
  const [channel, setChannel] = useState<NotificationChannel>('Mobile Push');
  const [title, setTitle] = useState('EMI Payment Reminder');
  const [message, setMessage] = useState(
    'Your upcoming EMI installment is due soon. Please pay via PhoneFin Customer App.'
  );
  const [toast, setToast] = useState('');

  const filteredNotifications = useMemo(() => {
    if (tab === 'Support') return [];
    return state.notifications.filter((n) => n.status === tab);
  }, [state.notifications, tab]);

  const handleRunAuto = () => {
    const count = runAutomaticReminders();
    setToast(
      count > 0
        ? `Generated ${count} new automatic EMI reminder(s) based on schedule. Visible in Customer App.`
        : 'All due/upcoming reminders for today have already been generated.'
    );
  };

  const handleSendManual = (e: React.FormEvent) => {
    e.preventDefault();
    const contract = state.contracts.find((c) => c.customerId === customerId);
    sendManualReminder(customerId, contract?.id, channel, title, message);
    setManualOpen(false);
    setToast(`Simulated ${channel} reminder sent to customer.`);
  };

  const toggleDayBefore = (day: number) => {
    const exists = state.reminderConfig.daysBefore.includes(day);
    const daysBefore = exists
      ? state.reminderConfig.daysBefore.filter((d) => d !== day)
      : [...state.reminderConfig.daysBefore, day].sort((a, b) => b - a);
    updateReminderConfig({ ...state.reminderConfig, daysBefore });
  };

  const toggleChannel = (ch: NotificationChannel) => {
    updateReminderConfig({
      ...state.reminderConfig,
      channels: {
        ...state.reminderConfig.channels,
        [ch]: !state.reminderConfig.channels[ch],
      },
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Reminders, Notifications &amp; Customer Support
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure automated EMI schedules, send manual reminders &amp; manage customer grievances
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleRunAuto}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
          >
            <Play className="w-3.5 h-3.5" />
            Run Automatic Reminder Check
          </button>
          <button
            type="button"
            onClick={() => setManualOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-900 text-white text-xs font-semibold hover:bg-blue-800"
          >
            <Send className="w-3.5 h-3.5" />
            Send Manual Reminder
          </button>
        </div>
      </div>

      {toast && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
          {toast}
        </div>
      )}

      {/* Configurable Schedule Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2 mb-3">
            <BellRing className="w-4 h-4 text-blue-900" />
            Automatic Reminder Schedule
          </h2>
          <div className="flex flex-wrap gap-2 text-xs">
            {[7, 3, 1].map((d) => {
              const active = state.reminderConfig.daysBefore.includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => toggleDayBefore(d)}
                  className={`px-3 py-1.5 rounded-lg border font-medium ${
                    active
                      ? 'bg-blue-50 border-blue-300 text-blue-900'
                      : 'bg-white border-slate-200 text-slate-500'
                  }`}
                >
                  {d} Day{d > 1 ? 's' : ''} Before Due
                </button>
              );
            })}
            <button
              type="button"
              onClick={() =>
                updateReminderConfig({
                  ...state.reminderConfig,
                  onDueDate: !state.reminderConfig.onDueDate,
                })
              }
              className={`px-3 py-1.5 rounded-lg border font-medium ${
                state.reminderConfig.onDueDate
                  ? 'bg-blue-50 border-blue-300 text-blue-900'
                  : 'bg-white border-slate-200 text-slate-500'
              }`}
            >
              On EMI Due Date
            </button>
            <span className="px-3 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-medium">
              After Due Date (Auto)
            </span>
          </div>
        </div>

        <div>
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            Simulated Notification Channels
          </h2>
          <div className="flex flex-wrap gap-2 text-xs">
            {(['Mobile Push', 'SMS', 'Email', 'WhatsApp'] as NotificationChannel[]).map((ch) => {
              const enabled = state.reminderConfig.channels[ch];
              return (
                <button
                  key={ch}
                  type="button"
                  onClick={() => toggleChannel(ch)}
                  className={`px-3 py-1.5 rounded-lg border font-medium ${
                    enabled
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'bg-white border-slate-200 text-slate-500'
                  }`}
                >
                  {ch} {ch === 'WhatsApp' ? '(Placeholder)' : enabled ? '• Active' : '• Off'}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(['Sent', 'Scheduled', 'Failed', 'Support'] as const).map((t) => {
          const count =
            t === 'Support'
              ? state.complaints.length
              : state.notifications.filter((n) => n.status === t).length;
          return (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border ${
                tab === t
                  ? 'bg-blue-900 text-white border-blue-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {t === 'Support' ? 'Customer Grievances' : `${t} Notifications`} ({count})
            </button>
          );
        })}
      </div>

      {/* Content */}
      {tab === 'Support' ? (
        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
          {state.complaints.map((t) => {
            const cust = state.customers.find((c) => c.id === t.customerId);
            return (
              <div key={t.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="w-3.5 h-3.5 text-blue-900" />
                    <span className="font-mono font-semibold text-slate-900">{t.id}</span>
                    <StatusBadge status={t.status} />
                    <span className="text-slate-500">• {t.category}</span>
                  </div>
                  <p className="font-semibold text-slate-900 text-sm">{t.subject}</p>
                  <p className="text-slate-600">{t.description}</p>
                  <p className="text-slate-400">
                    Customer: {cust?.fullName} • {formatDateTime(t.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {t.status !== 'Resolved' && (
                    <button
                      type="button"
                      onClick={() =>
                        updateComplaintStatus(
                          t.id,
                          'Resolved' as ComplaintStatus,
                          'Resolved by Store Support Desk'
                        )
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-medium hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark Resolved
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Channel</th>
                  <th className="px-4 py-3">Title &amp; Message</th>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredNotifications.map((n) => {
                  const cust = state.customers.find((c) => c.id === n.customerId);
                  return (
                    <tr key={n.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {cust?.fullName ?? n.customerId}
                        <div className="font-mono text-[11px] text-slate-400">
                          {n.contractId ?? 'General'}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-700">{n.channel}</td>
                      <td className="px-4 py-3 max-w-md">
                        <div className="font-semibold text-slate-900">{n.title}</div>
                        <div className="text-slate-600">{n.message}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                        {formatDateTime(n.sentAt ?? n.scheduledFor)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={n.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Manual Reminder Modal */}
      <Modal
        open={manualOpen}
        onClose={() => setManualOpen(false)}
        title="Send Manual Reminder (Simulated)"
      >
        <form onSubmit={handleSendManual} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Customer</label>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
            >
              {state.customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName} ({c.mobile})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Channel</label>
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value as NotificationChannel)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
            >
              <option value="Mobile Push">Mobile Push</option>
              <option value="SMS">SMS</option>
              <option value="Email">Email</option>
              <option value="WhatsApp">WhatsApp (Placeholder)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Message</label>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setManualOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-900 text-white font-medium hover:bg-blue-800"
            >
              Send Reminder
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
