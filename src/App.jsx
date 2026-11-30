import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import Layout from './components/layout/Layout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import MembersPage from './pages/MembersPage';
import SavingsPage from './pages/SavingsPage';
import LoansPage from './pages/LoansPage';
import RepaymentsPage from './pages/RepaymentsPage';
import MeetingsPage from './pages/MeetingsPage';
import CashBookPage from './pages/CashBookPage';
import LedgerPage from './pages/LedgerPage';
import ReportsPage from './pages/ReportsPage';
import DocumentsPage from './pages/DocumentsPage';
import NotificationsPage from './pages/NotificationsPage';
import SettingsPage from './pages/SettingsPage';

function ProtectedRoute({ children, allowedRoles }) {
  const { currentUser, role } = useApp();
  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }
  if (allowedRoles && !allowedRoles.includes(role)) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

function PublicOnlyRoute({ children }) {
  const { currentUser } = useApp();
  if (currentUser) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

function AppRoutes() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <LoginPage />
          </PublicOnlyRoute>
        }
      />

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="members" element={<MembersPage />} />
        <Route path="savings" element={<SavingsPage />} />
        <Route path="loans" element={<LoansPage />} />
        <Route path="repayments" element={<RepaymentsPage />} />
        <Route path="meetings" element={<MeetingsPage />} />
        <Route
          path="cashbook"
          element={
            <ProtectedRoute allowedRoles={['leader', 'supervisor']}>
              <CashBookPage />
            </ProtectedRoute>
          }
        />
        <Route path="ledger" element={<LedgerPage />} />
        <Route
          path="reports"
          element={
            <ProtectedRoute allowedRoles={['leader', 'supervisor']}>
              <ReportsPage />
            </ProtectedRoute>
          }
        />
        <Route path="documents" element={<DocumentsPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AppRoutes />
      </AppProvider>
    </BrowserRouter>
  );
}
