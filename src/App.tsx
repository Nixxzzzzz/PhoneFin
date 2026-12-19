import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from './components/admin/AdminLayout';
import { ROLE_DEFINITIONS } from './data/roles';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { CustomersPage } from './pages/admin/CustomersPage';
import { DeviceManagementPage } from './pages/admin/DeviceManagementPage';
import { EmiManagementPage } from './pages/admin/EmiManagementPage';
import { InventoryPage } from './pages/admin/InventoryPage';
import { NewSalePage } from './pages/admin/NewSalePage';
import { OverduePage } from './pages/admin/OverduePage';
import { PaymentsPage } from './pages/admin/PaymentsPage';
import { RemindersPage } from './pages/admin/RemindersPage';
import { ReportsPage } from './pages/admin/ReportsPage';
import { CustomerApp } from './pages/customer/CustomerApp';
import { PhoneFinProvider, usePhoneFin } from './services/phoneFinStore';

const RoleGuard: React.FC<{ routeKey: string; children: React.ReactNode }> = ({
  routeKey,
  children,
}) => {
  const { currentRole } = usePhoneFin();
  const def = ROLE_DEFINITIONS.find((r) => r.id === currentRole);
  if (!def || !def.allowedAdminRoutes.includes(routeKey)) {
    const fallback = def?.allowedAdminRoutes[0];
    if (fallback) return <Navigate to={`/admin/${fallback}`} replace />;
    return <Navigate to="/customer" replace />;
  }
  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <PhoneFinProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route
              path="dashboard"
              element={
                <RoleGuard routeKey="dashboard">
                  <AdminDashboard />
                </RoleGuard>
              }
            />
            <Route
              path="customers"
              element={
                <RoleGuard routeKey="customers">
                  <CustomersPage />
                </RoleGuard>
              }
            />
            <Route
              path="inventory"
              element={
                <RoleGuard routeKey="inventory">
                  <InventoryPage />
                </RoleGuard>
              }
            />
            <Route
              path="new-sale"
              element={
                <RoleGuard routeKey="new-sale">
                  <NewSalePage />
                </RoleGuard>
              }
            />
            <Route
              path="emis"
              element={
                <RoleGuard routeKey="emis">
                  <EmiManagementPage />
                </RoleGuard>
              }
            />
            <Route
              path="payments"
              element={
                <RoleGuard routeKey="payments">
                  <PaymentsPage />
                </RoleGuard>
              }
            />
            <Route
              path="overdue"
              element={
                <RoleGuard routeKey="overdue">
                  <OverduePage />
                </RoleGuard>
              }
            />
            <Route
              path="devices"
              element={
                <RoleGuard routeKey="devices">
                  <DeviceManagementPage />
                </RoleGuard>
              }
            />
            <Route
              path="reminders"
              element={
                <RoleGuard routeKey="reminders">
                  <RemindersPage />
                </RoleGuard>
              }
            />
            <Route
              path="reports"
              element={
                <RoleGuard routeKey="reports">
                  <ReportsPage />
                </RoleGuard>
              }
            />
          </Route>
          <Route path="/customer" element={<CustomerApp />} />
          <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </PhoneFinProvider>
  );
};

export default App;
