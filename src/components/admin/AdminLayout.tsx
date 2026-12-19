import React, { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  CalendarClock,
  ChevronDown,
  CreditCard,
  FileSpreadsheet,
  LayoutDashboard,
  Lock,
  Menu,
  PlusCircle,
  ShieldCheck,
  Smartphone,
  Users,
  X,
} from 'lucide-react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { ROLE_DEFINITIONS } from '../../data/roles';
import { usePhoneFin } from '../../services/phoneFinStore';
import type { UserRole } from '../../types';
import { DemoBanner } from '../common/DemoBanner';
import { formatDate } from '../../utils/formatters';

interface NavItem {
  key: string;
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export const AdminLayout: React.FC = () => {
  const { state, currentRole, setRole } = usePhoneFin();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const roleDef = ROLE_DEFINITIONS.find((r) => r.id === currentRole) ?? ROLE_DEFINITIONS[0];

  const overdueCount = state.contracts.filter((c) => c.status === 'Overdue' || c.status === 'Under Review').length;
  const openTickets = state.complaints.filter((t) => t.status !== 'Resolved').length;

  const navItems: NavItem[] = [
    { key: 'dashboard', label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard },
    { key: 'new-sale', label: 'New Sale & EMI', to: '/admin/new-sale', icon: PlusCircle },
    { key: 'customers', label: 'Customers', to: '/admin/customers', icon: Users },
    { key: 'inventory', label: 'Inventory', to: '/admin/inventory', icon: Smartphone },
    { key: 'emis', label: 'EMI Contracts', to: '/admin/emis', icon: CalendarClock },
    { key: 'payments', label: 'Payments', to: '/admin/payments', icon: CreditCard },
    { key: 'overdue', label: 'Overdue EMIs', to: '/admin/overdue', icon: AlertTriangle, badge: overdueCount },
    { key: 'devices', label: 'Device Control', to: '/admin/devices', icon: ShieldCheck },
    { key: 'reminders', label: 'Reminders & Support', to: '/admin/reminders', icon: Bell, badge: openTickets },
    { key: 'reports', label: 'Reports & Export', to: '/admin/reports', icon: FileSpreadsheet },
  ];

  const handleRoleChange = (newRole: UserRole) => {
    setRole(newRole);
    if (newRole === 'customer') {
      navigate('/customer');
    } else {
      const def = ROLE_DEFINITIONS.find((r) => r.id === newRole);
      if (def && !def.allowedAdminRoutes.includes('dashboard')) {
        navigate(`/admin/${def.allowedAdminRoutes[0]}`);
      }
    }
  };

  const recentNotifs = state.notifications.slice(0, 6);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <DemoBanner />

      <div className="flex flex-1 min-h-0">
        {/* Mobile Sidebar Backdrop */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-slate-900/40 z-30 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Sidebar */}
        <aside
          className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          }`}
        >
          <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-blue-900 text-white flex items-center justify-center font-bold shadow-sm">
                PF
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900 leading-tight">PhoneFin</div>
                <div className="text-[11px] font-medium text-slate-500">Retail &amp; EMI Suite</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1 text-slate-400 hover:text-slate-600"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
            {navItems.map((item) => {
              const allowed = roleDef.allowedAdminRoutes.includes(item.key);
              const Icon = item.icon;

              if (!allowed) {
                return (
                  <div
                    key={item.key}
                    className="flex items-center justify-between px-3 py-2 rounded-lg text-sm text-slate-400 cursor-not-allowed opacity-60"
                    title={`Restricted for ${roleDef.label}`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </span>
                    <Lock className="w-3.5 h-3.5" />
                  </div>
                );
              }

              return (
                <NavLink
                  key={item.key}
                  to={item.to}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-blue-50 text-blue-900 border border-blue-100'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`
                  }
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded-full bg-rose-100 text-rose-700">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>

          <div className="p-4 border-t border-slate-200 bg-slate-50/70">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <BarChart3 className="w-4 h-4 text-blue-900" />
              <span className="font-medium">Store TZ: Asia/Kolkata</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              {state.customers.length} customers • {state.contracts.length} EMI plans
            </p>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Navigation Bar */}
          <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="hidden sm:block">
                <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">
                  PhoneFin Admin Portal
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* Demo Role Selector */}
              <div className="flex items-center gap-2 bg-slate-100 rounded-lg px-2.5 py-1.5 border border-slate-200">
                <span className="text-[11px] font-semibold text-slate-500 uppercase hidden md:inline">
                  Role:
                </span>
                <div className="relative">
                  <select
                    value={currentRole}
                    onChange={(e) => handleRoleChange(e.target.value as UserRole)}
                    className="appearance-none bg-transparent pr-6 text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer"
                    aria-label="Select demo role"
                  >
                    {ROLE_DEFINITIONS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-0 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              {/* Notifications Popover */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 border border-slate-200"
                  aria-label="Notifications"
                >
                  <Bell className="w-4 h-4" />
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-rose-500" />
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-lg border border-slate-200 z-30 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-900">
                        Recent Store Notifications
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          navigate('/admin/reminders');
                        }}
                        className="text-xs text-blue-700 hover:underline"
                      >
                        View all
                      </button>
                    </div>
                    <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                      {recentNotifs.map((n) => (
                        <div key={n.id} className="px-4 py-2.5 hover:bg-slate-50">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-800 truncate">
                              {n.title}
                            </span>
                            <span className="text-[10px] text-slate-400 shrink-0">
                              {formatDate(n.scheduledFor)}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 line-clamp-2 mt-0.5">
                            {n.message}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Active User Profile */}
              <div className="hidden sm:flex items-center gap-2.5 pl-2 border-l border-slate-200">
                <div className="w-8 h-8 rounded-full bg-blue-900 text-white text-xs font-bold flex items-center justify-center">
                  {roleDef.demoName
                    .split(' ')
                    .map((p) => p[0])
                    .join('')
                    .slice(0, 2)}
                </div>
                <div className="leading-tight">
                  <div className="text-xs font-semibold text-slate-900">{roleDef.demoName}</div>
                  <div className="text-[11px] text-slate-500">{roleDef.label}</div>
                </div>
              </div>
            </div>
          </header>

          <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
};
