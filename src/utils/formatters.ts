import type { EmiInstallment, EmiTenure } from '../types';

export const DEMO_TODAY = '2026-12-04';

const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function formatINR(amount: number): string {
  const rounded = Math.round(amount);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(rounded);
}

/**
 * Formats YYYY-MM-DD or ISO timestamp into DD MMM YYYY (Asia/Kolkata).
 */
export function formatDate(dateStr?: string): string {
  if (!dateStr) return '—';
  const normalized = dateStr.length === 10 ? `${dateStr}T00:00:00+05:30` : dateStr;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return dateStr;

  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).formatToParts(date);

  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  const month = parts.find((p) => p.type === 'month')?.value ?? MONTHS_SHORT[0];
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  return `${day} ${month} ${year}`;
}

export function formatDateTime(dateStr?: string): string {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;

  const formattedDate = formatDate(dateStr);
  const time = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);

  return `${formattedDate}, ${time} IST`;
}

export function maskImei(imei: string): string {
  if (!imei || imei.length < 4) return imei;
  return `•••••••••••${imei.slice(-4)}`;
}

export function validateImei(imei: string): { valid: boolean; error?: string } {
  const cleaned = imei.trim();
  if (!/^\d{15}$/.test(cleaned)) {
    return { valid: false, error: 'IMEI must be exactly 15 numeric digits.' };
  }
  return { valid: true };
}

export function daysBetween(fromDateStr: string, toDateStr: string): number {
  const from = new Date(`${fromDateStr.slice(0, 10)}T00:00:00+05:30`).getTime();
  const to = new Date(`${toDateStr.slice(0, 10)}T00:00:00+05:30`).getTime();
  return Math.round((to - from) / (1000 * 60 * 60 * 24));
}

export function addMonths(dateStr: string, months: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, d));
  const yy = target.getUTCFullYear();
  const mm = String(target.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(target.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export interface EmiCalculationResult {
  monthlyEmi: number;
  totalPayable: number;
  totalInterest: number;
  schedule: Array<{
    installmentNumber: number;
    dueDate: string;
    emiAmount: number;
    principalPart: number;
    interestPart: number;
  }>;
}

export function calculateEmiSchedule(
  financedAmount: number,
  annualInterestRate: number,
  tenureMonths: EmiTenure,
  firstDueDate: string
): EmiCalculationResult {
  if (financedAmount <= 0 || tenureMonths <= 0) {
    return { monthlyEmi: 0, totalPayable: 0, totalInterest: 0, schedule: [] };
  }

  const monthlyRate = annualInterestRate / 12 / 100;
  let monthlyEmi = 0;

  if (monthlyRate === 0) {
    monthlyEmi = Math.round(financedAmount / tenureMonths);
  } else {
    const factor = Math.pow(1 + monthlyRate, tenureMonths);
    monthlyEmi = Math.round((financedAmount * monthlyRate * factor) / (factor - 1));
  }

  let remainingBalance = financedAmount;
  const schedule: EmiCalculationResult['schedule'] = [];

  for (let i = 1; i <= tenureMonths; i++) {
    const interestPart =
      monthlyRate === 0 ? 0 : Math.round(remainingBalance * monthlyRate);
    let principalPart = monthlyEmi - interestPart;
    let emiForMonth = monthlyEmi;

    if (i === tenureMonths) {
      principalPart = remainingBalance;
      emiForMonth = principalPart + interestPart;
    }

    remainingBalance = Math.max(0, remainingBalance - principalPart);
    schedule.push({
      installmentNumber: i,
      dueDate: addMonths(firstDueDate, i - 1),
      emiAmount: emiForMonth,
      principalPart,
      interestPart,
    });
  }

  const totalPayable = schedule.reduce((acc, s) => acc + s.emiAmount, 0);
  const totalInterest = totalPayable - financedAmount;

  return {
    monthlyEmi,
    totalPayable,
    totalInterest,
    schedule,
  };
}

export function computeInstallmentStatus(
  dueDate: string,
  emiAmount: number,
  paidAmount: number,
  today: string = DEMO_TODAY
): EmiInstallment['status'] {
  if (paidAmount >= emiAmount) return 'Paid';
  if (dueDate < today) return 'Overdue';
  if (dueDate === today) return 'Due Today';
  return 'Upcoming';
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>
): void {
  const escapeCell = (cell: string | number) => {
    const str = String(cell ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
