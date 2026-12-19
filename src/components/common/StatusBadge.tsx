import React from 'react';

const STATUS_STYLES: Record<string, string> = {
  // Positive / Active
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Completed: 'bg-blue-50 text-blue-700 border-blue-200',
  Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Successful: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'In Stock': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Enrolled: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Consented: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Restored: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Sent: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',

  // Warning / Pending / Upcoming
  Upcoming: 'bg-slate-100 text-slate-700 border-slate-200',
  'Due Today': 'bg-amber-50 text-amber-700 border-amber-200',
  'Payment Due': 'bg-amber-50 text-amber-700 border-amber-200',
  'Due Soon': 'bg-amber-50 text-amber-700 border-amber-200',
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  'Low Stock': 'bg-amber-50 text-amber-700 border-amber-200',
  'Under Review': 'bg-violet-50 text-violet-700 border-violet-200',
  'Pending Eligibility Review': 'bg-violet-50 text-violet-700 border-violet-200',
  'Notice Issued': 'bg-orange-50 text-orange-700 border-orange-200',
  'Restoration Pending': 'bg-sky-50 text-sky-700 border-sky-200',
  Scheduled: 'bg-sky-50 text-sky-700 border-sky-200',
  'In Review': 'bg-violet-50 text-violet-700 border-violet-200',
  Open: 'bg-amber-50 text-amber-700 border-amber-200',
  Sold: 'bg-slate-100 text-slate-600 border-slate-200',
  'Not Enrolled': 'bg-slate-100 text-slate-600 border-slate-200',
  None: 'bg-slate-100 text-slate-600 border-slate-200',

  // Critical / Overdue / Failed
  Overdue: 'bg-rose-50 text-rose-700 border-rose-200',
  Escalated: 'bg-rose-100 text-rose-800 border-rose-300',
  Disputed: 'bg-purple-50 text-purple-700 border-purple-200',
  Failed: 'bg-rose-50 text-rose-700 border-rose-200',
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  Flagged: 'bg-rose-50 text-rose-700 border-rose-200',
  'Out of Stock': 'bg-rose-50 text-rose-700 border-rose-200',
  'Restriction Simulated': 'bg-rose-50 text-rose-700 border-rose-200',
  'Simulated Restriction': 'bg-rose-50 text-rose-700 border-rose-200',
  Reversed: 'bg-slate-100 text-slate-700 border-slate-300',
  Closed: 'bg-slate-100 text-slate-600 border-slate-200',
};

export const StatusBadge: React.FC<{ status: string; className?: string }> = ({
  status,
  className = '',
}) => {
  const style =
    STATUS_STYLES[status] ?? 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${style} ${className}`}
    >
      {status}
    </span>
  );
};
