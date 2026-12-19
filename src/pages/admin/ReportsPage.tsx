import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { usePhoneFin } from '../../services/phoneFinStore';
import { DEMO_TODAY, daysBetween, downloadCsv, formatDate, formatINR } from '../../utils/formatters';

type ReportType =
  | 'daily_sales'
  | 'monthly_sales'
  | 'customer_purchase'
  | 'emi_collection'
  | 'outstanding_emi'
  | 'overdue_customers'
  | 'inventory'
  | 'device_management';

const REPORT_DEFS: Array<{ id: ReportType; title: string; desc: string }> = [
  { id: 'daily_sales', title: 'Daily Sales Report', desc: 'Sales filtered by date range' },
  { id: 'monthly_sales', title: 'Monthly Sales Report', desc: 'Month-by-month Cash & EMI totals' },
  { id: 'customer_purchase', title: 'Customer Purchase Report', desc: 'Customer-wise devices & spend' },
  { id: 'emi_collection', title: 'EMI Collection Report', desc: 'Verified EMI & down payments' },
  { id: 'outstanding_emi', title: 'Outstanding EMI Report', desc: 'Remaining balances per contract' },
  { id: 'overdue_customers', title: 'Overdue Customers Report', desc: 'Past-due installments & DPD' },
  { id: 'inventory', title: 'Smartphone Inventory Report', desc: 'Stock, IMEI & pricing' },
  { id: 'device_management', title: 'Device Management Report', desc: 'Enrollment, consent & restriction state' },
];

export const ReportsPage: React.FC = () => {
  const { state } = usePhoneFin();
  const [activeReport, setActiveReport] = useState<ReportType>('daily_sales');
  const [fromDate, setFromDate] = useState('2026-07-01');
  const [toDate, setToDate] = useState(DEMO_TODAY);

  const reportData = useMemo((): {
    headers: string[];
    rows: Array<Array<string | number>>;
  } => {
    switch (activeReport) {
      case 'daily_sales': {
        const list = state.sales.filter((s) => s.saleDate >= fromDate && s.saleDate <= toDate);
        return {
          headers: ['Sale ID', 'Date', 'Customer', 'Device', 'IMEI', 'Type', 'Selling Price'],
          rows: list.map((s) => {
            const c = state.customers.find((cu) => cu.id === s.customerId);
            const p = state.products.find((pr) => pr.id === s.productId);
            return [
              s.id,
              formatDate(s.saleDate),
              c?.fullName ?? s.customerId,
              p ? `${p.brand} ${p.modelName}` : s.productId,
              s.imei,
              s.paymentType,
              formatINR(s.sellingPrice),
            ];
          }),
        };
      }
      case 'monthly_sales': {
        const map = new Map<string, { count: number; total: number }>();
        state.sales.forEach((s) => {
          const m = s.saleDate.slice(0, 7);
          const cur = map.get(m) ?? { count: 0, total: 0 };
          cur.count += 1;
          cur.total += s.sellingPrice;
          map.set(m, cur);
        });
        return {
          headers: ['Month', 'Units Sold', 'Total Sales Value'],
          rows: Array.from(map.entries())
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([m, v]) => [m, v.count, formatINR(v.total)]),
        };
      }
      case 'customer_purchase': {
        return {
          headers: ['Customer ID', 'Customer Name', 'Mobile', 'City', 'Purchases', 'KYC'],
          rows: state.customers.map((c) => [
            c.id,
            c.fullName,
            c.mobile,
            c.city,
            state.sales.filter((s) => s.customerId === c.id).length,
            c.kycStatus,
          ]),
        };
      }
      case 'emi_collection': {
        const list = state.payments.filter(
          (p) =>
            p.verificationStatus === 'Successful' &&
            p.paymentDate >= fromDate &&
            p.paymentDate <= toDate
        );
        return {
          headers: ['Receipt', 'Date', 'Customer', 'Contract/Sale', 'Method', 'Amount'],
          rows: list.map((p) => {
            const c = state.customers.find((cu) => cu.id === p.customerId);
            return [
              p.receiptNumber,
              formatDate(p.paymentDate),
              c?.fullName ?? p.customerId,
              p.contractId ?? p.saleId,
              p.method,
              formatINR(p.amount),
            ];
          }),
        };
      }
      case 'outstanding_emi': {
        return {
          headers: ['Contract ID', 'Customer', 'Financed', 'Paid', 'Remaining', 'Status'],
          rows: state.contracts.map((c) => {
            const cust = state.customers.find((cu) => cu.id === c.customerId);
            const insts = state.installments.filter((i) => i.contractId === c.id);
            const paid = insts.reduce((s, i) => s + i.paidAmount, 0);
            const rem = insts.reduce((s, i) => s + Math.max(0, i.emiAmount - i.paidAmount), 0);
            return [
              c.id,
              cust?.fullName ?? c.customerId,
              formatINR(c.financedAmount),
              formatINR(paid),
              formatINR(rem),
              c.status,
            ];
          }),
        };
      }
      case 'overdue_customers': {
        const overdue = state.installments.filter((i) => i.status === 'Overdue');
        return {
          headers: ['Contract ID', 'Customer', 'Due Date', 'Days Past Due', 'Overdue Amount'],
          rows: overdue.map((i) => {
            const c = state.contracts.find((ct) => ct.id === i.contractId);
            const cust = state.customers.find((cu) => cu.id === c?.customerId);
            return [
              i.contractId,
              cust?.fullName ?? c?.customerId ?? '',
              formatDate(i.dueDate),
              daysBetween(i.dueDate, DEMO_TODAY),
              formatINR(i.emiAmount - i.paidAmount),
            ];
          }),
        };
      }
      case 'inventory': {
        return {
          headers: ['Product ID', 'Brand', 'Model', 'IMEI', 'Selling Price', 'Stock', 'Status'],
          rows: state.products.map((p) => [
            p.id,
            p.brand,
            p.modelName,
            p.imei,
            formatINR(p.sellingPrice),
            p.stockQty,
            p.availabilityStatus,
          ]),
        };
      }
      case 'device_management': {
        return {
          headers: ['Device ID', 'Model', 'IMEI', 'Contract', 'Management Status', 'Restriction'],
          rows: state.devices.map((d) => [
            d.id,
            d.deviceModel,
            d.imei,
            d.contractId,
            d.managementStatus,
            d.currentRestrictionStatus,
          ]),
        };
      }
    }
  }, [activeReport, fromDate, toDate, state]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Reports &amp; CSV Exports</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Generate and export operational, financial, inventory &amp; compliance reports
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            downloadCsv(`phonefin_${activeReport}_${DEMO_TODAY}.csv`, reportData.headers, reportData.rows)
          }
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-900 text-white text-sm font-medium hover:bg-blue-800"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </div>

      {/* Report Selector Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {REPORT_DEFS.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => setActiveReport(r.id)}
            className={`text-left p-3.5 rounded-xl border transition-all ${
              activeReport === r.id
                ? 'border-blue-900 bg-blue-50/60 ring-2 ring-blue-900/15'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <FileSpreadsheet className="w-4 h-4 text-blue-900 shrink-0" />
              {r.title}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">{r.desc}</p>
          </button>
        ))}
      </div>

      {/* Date Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center gap-4 text-xs">
        <span className="font-semibold text-slate-700">Date Range Filter:</span>
        <div className="flex items-center gap-2">
          <label className="text-slate-500">From</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="px-2.5 py-1.5 border border-slate-200 rounded-lg"
          />
        </div>
        <div className="flex items-center gap-2">
          <label className="text-slate-500">To</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="px-2.5 py-1.5 border border-slate-200 rounded-lg"
          />
        </div>
        <span className="text-slate-500 ml-auto">
          Showing {reportData.rows.length} record(s)
        </span>
      </div>

      {/* Preview Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                {reportData.headers.map((h) => (
                  <th key={h} className="px-4 py-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {reportData.rows.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/70">
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="px-4 py-3 text-slate-800 whitespace-nowrap">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
