import React, { useMemo, useState } from 'react';
import { Edit2, Eye, Plus, Search, UserCheck } from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { StatusBadge } from '../../components/common/StatusBadge';
import { usePhoneFin } from '../../services/phoneFinStore';
import type { Customer, CustomerAccountStatus, KycStatus } from '../../types';
import { formatDate, formatINR } from '../../utils/formatters';

export const CustomersPage: React.FC = () => {
  const { state, addCustomer, updateCustomer } = usePhoneFin();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  // Form fields
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('+91 ');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [kycStatus, setKycStatus] = useState<KycStatus>('Verified');
  const [accountStatus, setAccountStatus] = useState<CustomerAccountStatus>('Active');
  const [formError, setFormError] = useState('');

  const enrichedCustomers = useMemo(() => {
    return state.customers.map((c) => {
      const sales = state.sales.filter((s) => s.customerId === c.id);
      const contracts = state.contracts.filter((ct) => ct.customerId === c.id);
      const contractIds = new Set(contracts.map((ct) => ct.id));
      const insts = state.installments.filter((i) => contractIds.has(i.contractId));
      const outstanding = insts.reduce(
        (sum, i) => sum + Math.max(0, i.emiAmount - i.paidAmount),
        0
      );
      const hasOverdue = contracts.some((ct) => ct.status === 'Overdue' || ct.status === 'Under Review');
      const hasDue = contracts.some((ct) => ct.status === 'Payment Due');
      const paymentStatus = hasOverdue
        ? 'Overdue'
        : hasDue
        ? 'Payment Due'
        : outstanding > 0
        ? 'Active'
        : 'Cleared';

      return {
        ...c,
        totalPhones: sales.length,
        totalContracts: contracts.length,
        outstanding,
        paymentStatus,
      };
    });
  }, [state]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedCustomers.filter((c) => {
      const matchesSearch =
        !q ||
        c.fullName.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.mobile.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'All' || c.paymentStatus === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [enrichedCustomers, search, statusFilter]);

  const openAddModal = () => {
    setEditingCustomer(null);
    setFullName('');
    setMobile('+91 ');
    setEmail('');
    setAddress('');
    setCity('');
    setKycStatus('Verified');
    setAccountStatus('Active');
    setFormError('');
    setFormModalOpen(true);
  };

  const openEditModal = (c: Customer) => {
    setEditingCustomer(c);
    setFullName(c.fullName);
    setMobile(c.mobile);
    setEmail(c.email);
    setAddress(c.address);
    setCity(c.city);
    setKycStatus(c.kycStatus);
    setAccountStatus(c.accountStatus);
    setFormError('');
    setFormModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !mobile.trim() || !email.trim()) {
      setFormError('Full Name, Mobile Number, and Email are required.');
      return;
    }
    if (editingCustomer) {
      updateCustomer(editingCustomer.id, {
        fullName: fullName.trim(),
        mobile: mobile.trim(),
        email: email.trim(),
        address: address.trim(),
        city: city.trim(),
        kycStatus,
        accountStatus,
      });
    } else {
      addCustomer({
        fullName: fullName.trim(),
        mobile: mobile.trim(),
        email: email.trim(),
        address: address.trim(),
        city: city.trim(),
        kycStatus,
        accountStatus,
      });
    }
    setFormModalOpen(false);
  };

  const profileSales = selectedCustomer
    ? state.sales.filter((s) => s.customerId === selectedCustomer.id)
    : [];
  const profileContracts = selectedCustomer
    ? state.contracts.filter((c) => c.customerId === selectedCustomer.id)
    : [];
  const profilePayments = selectedCustomer
    ? state.payments.filter((p) => p.customerId === selectedCustomer.id)
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Customer Management</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage KYC status, purchase history, EMI contracts &amp; outstanding balances
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-900 text-white text-sm font-medium hover:bg-blue-800 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Customer
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Customer ID, Name, Mobile, or Email..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          aria-label="Filter by payment status"
        >
          <option value="All">All Payment Statuses</option>
          <option value="Active">Active EMI</option>
          <option value="Payment Due">Payment Due</option>
          <option value="Overdue">Overdue</option>
          <option value="Cleared">Cleared / Cash Only</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">KYC</th>
                <th className="px-4 py-3 text-center">Phones</th>
                <th className="px-4 py-3 text-center">EMIs</th>
                <th className="px-4 py-3 text-right">Outstanding</th>
                <th className="px-4 py-3">Account</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{c.fullName}</div>
                    <div className="text-xs text-slate-500 font-mono">
                      {c.id} • {formatDate(c.registrationDate)}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-slate-800">{c.mobile}</div>
                    <div className="text-xs text-slate-500">{c.city}</div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={c.kycStatus} />
                  </td>
                  <td className="px-4 py-3 text-center font-medium text-slate-800">
                    {c.totalPhones}
                  </td>
                  <td className="px-4 py-3 text-center font-medium text-slate-800">
                    {c.totalContracts}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-slate-900">
                    {formatINR(c.outstanding)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col gap-1 items-start">
                      <StatusBadge status={c.accountStatus} />
                      {c.paymentStatus === 'Overdue' && <StatusBadge status="Overdue" />}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setSelectedCustomer(c)}
                        className="p-1.5 rounded-lg text-slate-600 hover:bg-blue-50 hover:text-blue-700"
                        title="View Profile"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(c)}
                        className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                        title="Edit Customer"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      <Modal
        open={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        title={editingCustomer ? `Edit Customer (${editingCustomer.id})` : 'Register New Customer'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-lg bg-rose-50 text-rose-700 text-xs border border-rose-200">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Mobile Number *</label>
              <input
                type="text"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email Address *</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Address</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">KYC Status</label>
              <select
                value={kycStatus}
                onChange={(e) => setKycStatus(e.target.value as KycStatus)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="Verified">Verified</option>
                <option value="Pending">Pending</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Account Status</label>
              <select
                value={accountStatus}
                onChange={(e) => setAccountStatus(e.target.value as CustomerAccountStatus)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="Active">Active</option>
                <option value="Flagged">Flagged</option>
                <option value="Closed">Closed</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-900 text-white text-sm font-medium hover:bg-blue-800"
            >
              {editingCustomer ? 'Save Changes' : 'Create Customer'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Customer Profile Modal */}
      <Modal
        open={Boolean(selectedCustomer)}
        onClose={() => setSelectedCustomer(null)}
        title={selectedCustomer?.fullName ?? 'Customer Profile'}
        subtitle={`${selectedCustomer?.id} • Registered ${formatDate(selectedCustomer?.registrationDate)}`}
        maxWidthClass="max-w-3xl"
      >
        {selectedCustomer && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
              <div>
                <p className="text-slate-500">Mobile &amp; Email</p>
                <p className="font-semibold text-slate-900 mt-0.5">{selectedCustomer.mobile}</p>
                <p className="text-slate-600">{selectedCustomer.email}</p>
              </div>
              <div>
                <p className="text-slate-500">Address</p>
                <p className="font-medium text-slate-900 mt-0.5">{selectedCustomer.address}</p>
                <p className="text-slate-600">{selectedCustomer.city}</p>
              </div>
              <div>
                <p className="text-slate-500">Verification &amp; Status</p>
                <div className="flex items-center gap-2 mt-1">
                  <StatusBadge status={selectedCustomer.kycStatus} />
                  <StatusBadge status={selectedCustomer.accountStatus} />
                </div>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-blue-900" />
                Purchase History ({profileSales.length})
              </h4>
              {profileSales.length === 0 ? (
                <p className="text-xs text-slate-500">No purchases recorded yet.</p>
              ) : (
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 text-xs">
                  {profileSales.map((s) => {
                    const prod = state.products.find((p) => p.id === s.productId);
                    return (
                      <div key={s.id} className="p-3 flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-slate-900">
                            {prod?.brand} {prod?.modelName} ({prod?.storage})
                          </p>
                          <p className="text-slate-500 font-mono">
                            {s.id} • IMEI: {s.imei} • {formatDate(s.saleDate)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-slate-900">{formatINR(s.sellingPrice)}</p>
                          <StatusBadge status={s.paymentType} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
                EMI Contracts ({profileContracts.length})
              </h4>
              {profileContracts.length === 0 ? (
                <p className="text-xs text-slate-500">No EMI contracts.</p>
              ) : (
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 text-xs">
                  {profileContracts.map((c) => (
                    <div key={c.id} className="p-3 flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-slate-900">
                          {c.id} • {c.tenureMonths} months @ {c.interestRate}%
                        </p>
                        <p className="text-slate-500">
                          {c.financePartner} • Monthly EMI: {formatINR(c.monthlyEmi)}
                        </p>
                      </div>
                      <StatusBadge status={c.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
                Recent Payments ({profilePayments.length})
              </h4>
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 text-xs max-h-48 overflow-y-auto">
                {profilePayments.map((p) => (
                  <div key={p.id} className="p-3 flex items-center justify-between">
                    <div>
                      <p className="font-medium text-slate-900">
                        {p.receiptNumber} • {p.method}
                      </p>
                      <p className="text-slate-500">{formatDate(p.paymentDate)}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-slate-900">{formatINR(p.amount)}</p>
                      <StatusBadge status={p.verificationStatus} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
