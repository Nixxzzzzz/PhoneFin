import React, { useMemo } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  IndianRupee,
  Plus,
  Smartphone,
  TrendingUp,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { usePhoneFin } from '../../services/phoneFinStore';
import { DEMO_TODAY, daysBetween, formatDate, formatINR } from '../../utils/formatters';
import { StatusBadge } from '../../components/common/StatusBadge';

const MONTH_LABELS: Record<string, string> = {
  '2026-07': 'Jul 26',
  '2026-08': 'Aug 26',
  '2026-09': 'Sep 26',
  '2026-10': 'Oct 26',
  '2026-11': 'Nov 26',
  '2026-12': 'Dec 26',
};

const PIE_COLORS = ['#059669', '#64748b', '#d97706', '#e11d48'];

export const AdminDashboard: React.FC = () => {
  const { state } = usePhoneFin();

  const metrics = useMemo(() => {
    const totalCustomers = state.customers.length;
    const totalPhonesSold = state.sales.length;
    const totalEmiPurchases = state.contracts.length;
    const totalSalesValue = state.sales.reduce((sum, s) => sum + s.sellingPrice, 0);

    const successfulPayments = state.payments.filter(
      (p) => p.verificationStatus === 'Successful'
    );
    const totalEmiCollected = successfulPayments
      .filter((p) => Boolean(p.contractId) && Boolean(p.installmentId))
      .reduce((sum, p) => sum + p.amount, 0);

    const totalOutstanding = state.installments.reduce(
      (sum, inst) => sum + Math.max(0, inst.emiAmount - inst.paidAmount),
      0
    );

    const overdueInstallments = state.installments.filter((i) => i.status === 'Overdue');
    const totalOverdueAmount = overdueInstallments.reduce(
      (sum, inst) => sum + Math.max(0, inst.emiAmount - inst.paidAmount),
      0
    );

    const upcomingInstallments = state.installments.filter(
      (i) => i.status === 'Upcoming' || i.status === 'Due Today'
    );
    const upcomingAmount = upcomingInstallments.reduce(
      (sum, inst) => sum + Math.max(0, inst.emiAmount - inst.paidAmount),
      0
    );

    return {
      totalCustomers,
      totalPhonesSold,
      totalEmiPurchases,
      totalSalesValue,
      totalEmiCollected,
      totalOutstanding,
      totalOverdueAmount,
      upcomingCount: upcomingInstallments.length,
      upcomingAmount,
    };
  }, [state]);

  // Chart 1 & 3: Monthly Sales Overview & Monthly Revenue
  const monthlyData = useMemo(() => {
    const months = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
    return months.map((m) => {
      const monthSales = state.sales.filter((s) => s.saleDate.startsWith(m));
      const emiSalesValue = monthSales
        .filter((s) => s.paymentType === 'EMI')
        .reduce((acc, s) => acc + s.sellingPrice, 0);
      const cashSalesValue = monthSales
        .filter((s) => s.paymentType === 'Cash')
        .reduce((acc, s) => acc + s.sellingPrice, 0);

      const monthCollected = state.payments
        .filter((p) => p.verificationStatus === 'Successful' && p.paymentDate.startsWith(m))
        .reduce((acc, p) => acc + p.amount, 0);

      const monthOverdue = state.installments
        .filter((i) => i.status === 'Overdue' && i.dueDate.startsWith(m))
        .reduce((acc, i) => acc + Math.max(0, i.emiAmount - i.paidAmount), 0);

      return {
        month: MONTH_LABELS[m],
        emiSales: Math.round(emiSalesValue / 1000),
        cashSales: Math.round(cashSalesValue / 1000),
        revenue: Math.round(monthCollected / 1000),
        overdue: Math.round(monthOverdue / 1000),
      };
    });
  }, [state]);

  // Chart 2: EMI Collection vs Outstanding (Top 6 contracts)
  const collectionVsOutstandingData = useMemo(() => {
    return state.contracts.slice(0, 6).map((c) => {
      const cust = state.customers.find((cu) => cu.id === c.customerId);
      const rows = state.installments.filter((i) => i.contractId === c.id);
      const collected = rows.reduce((s, r) => s + r.paidAmount, 0);
      const outstanding = rows.reduce((s, r) => s + Math.max(0, r.emiAmount - r.paidAmount), 0);
      return {
        name: cust?.fullName.split(' ')[0] ?? c.id,
        Collected: collected,
        Outstanding: outstanding,
      };
    });
  }, [state]);

  // Chart 5: Payment Status Distribution
  const installmentDistribution = useMemo(() => {
    const counts = { Paid: 0, Upcoming: 0, 'Due Today': 0, Overdue: 0 };
    state.installments.forEach((i) => {
      counts[i.status] = (counts[i.status] ?? 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [state.installments]);

  // Chart 6: Top Selling Smartphone Models
  const topModelsData = useMemo(() => {
    const map = new Map<string, number>();
    state.sales.forEach((s) => {
      const prod = state.products.find((p) => p.id === s.productId);
      if (!prod) return;
      const key = `${prod.brand} ${prod.modelName}`;
      map.set(key, (map.get(key) ?? 0) + 1);
    });
    return Array.from(map.entries())
      .map(([model, units]) => ({ model, units }))
      .sort((a, b) => b.units - a.units)
      .slice(0, 6);
  }, [state.sales, state.products]);

  const recentTransactions = state.payments.slice(0, 6);

  const upcomingDeadlines = useMemo(() => {
    return state.installments
      .filter((i) => i.status === 'Due Today' || i.status === 'Upcoming')
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 5);
  }, [state.installments]);

  const overdueAlerts = useMemo(() => {
    return state.installments
      .filter((i) => i.status === 'Overdue')
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 5);
  }, [state.installments]);

  const kpis = [
    {
      label: 'Total Customers',
      value: metrics.totalCustomers.toString(),
      sub: `${state.customers.filter((c) => c.kycStatus === 'Verified').length} KYC Verified`,
      icon: Users,
      accent: 'text-blue-700 bg-blue-50',
    },
    {
      label: 'Smartphones Sold',
      value: metrics.totalPhonesSold.toString(),
      sub: `${state.products.filter((p) => p.stockQty > 0).reduce((a, b) => a + b.stockQty, 0)} units in stock`,
      icon: Smartphone,
      accent: 'text-indigo-700 bg-indigo-50',
    },
    {
      label: 'Total EMI Purchases',
      value: metrics.totalEmiPurchases.toString(),
      sub: `${state.sales.filter((s) => s.paymentType === 'Cash').length} Cash purchases`,
      icon: CreditCard,
      accent: 'text-violet-700 bg-violet-50',
    },
    {
      label: 'Total Sales Value',
      value: formatINR(metrics.totalSalesValue),
      sub: 'Combined Cash & EMI',
      icon: IndianRupee,
      accent: 'text-emerald-700 bg-emerald-50',
    },
    {
      label: 'EMI Amount Collected',
      value: formatINR(metrics.totalEmiCollected),
      sub: 'Verified installments',
      icon: CheckCircle2,
      accent: 'text-emerald-700 bg-emerald-50',
    },
    {
      label: 'Total Outstanding',
      value: formatINR(metrics.totalOutstanding),
      sub: 'Remaining principal + interest',
      icon: TrendingUp,
      accent: 'text-amber-700 bg-amber-50',
    },
    {
      label: 'Total Overdue Amount',
      value: formatINR(metrics.totalOverdueAmount),
      sub: `${state.installments.filter((i) => i.status === 'Overdue').length} overdue installments`,
      icon: AlertCircle,
      accent: 'text-rose-700 bg-rose-50',
    },
    {
      label: 'Upcoming EMI Payments',
      value: formatINR(metrics.upcomingAmount),
      sub: `${metrics.upcomingCount} scheduled installments`,
      icon: CalendarClock,
      accent: 'text-sky-700 bg-sky-50',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Store &amp; EMI Operations Dashboard
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Real-time overview as of {formatDate(DEMO_TODAY)} • All metrics calculated from live store records
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            to="/admin/new-sale"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-900 text-white text-sm font-medium hover:bg-blue-800 transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            New Sale / EMI
          </Link>
        </div>
      </div>

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs hover:shadow-sm transition-shadow"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                  <p className="text-xl font-bold text-slate-900 mt-1">{kpi.value}</p>
                </div>
                <div className={`p-2 rounded-lg ${kpi.accent}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className="text-xs text-slate-500 mt-2">{kpi.sub}</p>
            </div>
          );
        })}
      </div>

      {/* 6 Interactive Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Monthly Sales Overview */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">
              1. Monthly Sales Overview (₹ in Thousands)
            </h2>
            <p className="text-xs text-slate-500">EMI vs Cash smartphone sales value</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="#64748b" />
                <YAxis tick={{ fontSize: 12 }} stroke="#64748b" />
                <Tooltip formatter={(v) => `₹${Number(v ?? 0)}k`} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="emiSales" name="EMI Sales (₹k)" fill="#1e3a8a" radius={[4, 4, 0, 0]} />
                <Bar dataKey="cashSales" name="Cash Sales (₹k)" fill="#059669" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 2. EMI Collection vs Outstanding */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">
              2. EMI Collection vs Outstanding (Top Contracts)
            </h2>
            <p className="text-xs text-slate-500">Collected vs remaining EMI balance (₹)</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={collectionVsOutstandingData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="#64748b" />
                <YAxis tick={{ fontSize: 12 }} stroke="#64748b" />
                <Tooltip formatter={(v) => formatINR(Number(v ?? 0))} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Collected" fill="#059669" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Outstanding" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 3. Monthly Revenue */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">
              3. Monthly Revenue Collected (₹ in Thousands)
            </h2>
            <p className="text-xs text-slate-500">Down payments, cash sales &amp; EMI installments</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="#64748b" />
                <YAxis tick={{ fontSize: 12 }} stroke="#64748b" />
                <Tooltip formatter={(v) => `₹${Number(v ?? 0)}k`} />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue (₹k)"
                  stroke="#1e3a8a"
                  fill="#dbeafe"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 4. Overdue EMI Trend */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">
              4. Overdue EMI Trend (₹ in Thousands)
            </h2>
            <p className="text-xs text-slate-500">Unpaid overdue installments by due month</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="#64748b" />
                <YAxis tick={{ fontSize: 12 }} stroke="#64748b" />
                <Tooltip formatter={(v) => `₹${Number(v ?? 0)}k`} />
                <Line
                  type="monotone"
                  dataKey="overdue"
                  name="Overdue (₹k)"
                  stroke="#e11d48"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 5. Payment Status Distribution */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">
              5. EMI Installment Status Distribution
            </h2>
            <p className="text-xs text-slate-500">Breakdown across all active &amp; completed contracts</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={installmentDistribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={3}
                >
                  {installmentDistribution.map((_, index) => (
                    <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 6. Top Selling Smartphone Models */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">
              6. Top Selling Smartphone Models
            </h2>
            <p className="text-xs text-slate-500">Units sold across Cash &amp; EMI</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topModelsData} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} stroke="#64748b" />
                <YAxis
                  type="category"
                  dataKey="model"
                  width={130}
                  tick={{ fontSize: 11 }}
                  stroke="#64748b"
                />
                <Tooltip />
                <Bar dataKey="units" name="Units Sold" fill="#3b82f6" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Operational Lists: Recent Transactions, Upcoming EMIs, Overdue Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Transactions */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Recent Transactions</h2>
            <Link
              to="/admin/payments"
              className="text-xs font-medium text-blue-700 hover:underline inline-flex items-center gap-1"
            >
              View all <ArrowUpRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentTransactions.map((p) => {
              const cust = state.customers.find((c) => c.id === p.customerId);
              return (
                <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {cust?.fullName ?? p.customerId}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {p.method} • {formatDate(p.paymentDate)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-bold text-slate-900">{formatINR(p.amount)}</p>
                    <StatusBadge status={p.verificationStatus} className="mt-0.5" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Upcoming EMI Deadlines */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Upcoming EMI Deadlines</h2>
            <Link
              to="/admin/emis"
              className="text-xs font-medium text-blue-700 hover:underline inline-flex items-center gap-1"
            >
              EMI Plans <ArrowUpRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {upcomingDeadlines.map((inst) => {
              const contract = state.contracts.find((c) => c.id === inst.contractId);
              const cust = state.customers.find((c) => c.id === contract?.customerId);
              return (
                <div key={inst.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {cust?.fullName ?? contract?.customerId}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {inst.contractId} • Due {formatDate(inst.dueDate)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-bold text-slate-900">{formatINR(inst.emiAmount)}</p>
                    <StatusBadge status={inst.status} className="mt-0.5" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Overdue Customer Alerts */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Overdue Customer Alerts</h2>
            <Link
              to="/admin/overdue"
              className="text-xs font-medium text-rose-700 hover:underline inline-flex items-center gap-1"
            >
              Manage <ArrowUpRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {overdueAlerts.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No overdue installments.</p>
            ) : (
              overdueAlerts.map((inst) => {
                const contract = state.contracts.find((c) => c.id === inst.contractId);
                const cust = state.customers.find((c) => c.id === contract?.customerId);
                const dpd = Math.max(1, daysBetween(inst.dueDate, DEMO_TODAY));
                return (
                  <div key={inst.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {cust?.fullName ?? contract?.customerId}
                      </p>
                      <p className="text-[11px] text-rose-600 font-medium">
                        {dpd} days past due • Due {formatDate(inst.dueDate)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-bold text-rose-700">
                        {formatINR(inst.emiAmount - inst.paidAmount)}
                      </p>
                      <StatusBadge status="Overdue" className="mt-0.5" />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
