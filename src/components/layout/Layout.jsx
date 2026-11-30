import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  PiggyBank,
  HandCoins,
  ReceiptIndianRupee,
  CalendarDays,
  BookOpenCheck,
  FileSpreadsheet,
  BarChart3,
  FolderOpen,
  Bell,
  Settings,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  Database,
  Cloud,
  Languages,
  Sprout
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Badge, ToastContainer } from '../common/UI';

export default function Layout() {
  const {
    group,
    currentUser,
    role,
    isMember,
    language,
    updateGroupSettings,
    logout,
    t,
    toasts,
    dismissToast,
    firebaseActive,
    isDemoMode,
    allNotifications
  } = useApp();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const unreadCount = allNotifications.filter((n) => !n.read).length;

  const navItems = [
    { to: '/dashboard', label: t('nav.dashboard'), icon: LayoutDashboard, roles: ['leader', 'member', 'supervisor'] },
    { to: '/members', label: isMember ? 'My Profile' : t('nav.members'), icon: Users, roles: ['leader', 'member', 'supervisor'] },
    { to: '/savings', label: isMember ? 'My Savings' : t('nav.savings'), icon: PiggyBank, roles: ['leader', 'member', 'supervisor'] },
    { to: '/loans', label: isMember ? 'My Loans' : t('nav.loans'), icon: HandCoins, roles: ['leader', 'member', 'supervisor'] },
    { to: '/repayments', label: isMember ? 'My Repayments' : t('nav.repayments'), icon: ReceiptIndianRupee, roles: ['leader', 'member', 'supervisor'] },
    { to: '/meetings', label: t('nav.meetings'), icon: CalendarDays, roles: ['leader', 'member', 'supervisor'] },
    { to: '/cashbook', label: t('nav.cashbook'), icon: BookOpenCheck, roles: ['leader', 'supervisor'] },
    { to: '/ledger', label: isMember ? 'My Ledger' : t('nav.ledger'), icon: FileSpreadsheet, roles: ['leader', 'member', 'supervisor'] },
    { to: '/reports', label: t('nav.reports'), icon: BarChart3, roles: ['leader', 'supervisor'] },
    { to: '/documents', label: t('nav.documents'), icon: FolderOpen, roles: ['leader', 'member', 'supervisor'] },
    { to: '/notifications', label: t('nav.notifications'), icon: Bell, badge: unreadCount, roles: ['leader', 'member', 'supervisor'] },
    { to: '/settings', label: t('nav.settings'), icon: Settings, roles: ['leader', 'member', 'supervisor'] }
  ].filter((item) => item.roles.includes(role));

  const toggleLang = () => {
    updateGroupSettings({ language: language === 'en' ? 'kn' : 'en' });
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const SidebarContent = ({ mobile = false }) => (
    <div className="flex flex-col h-full bg-[#14532D] text-white">
      {/* Brand */}
      <div className="flex items-center justify-between px-4 py-4 border-b border-emerald-800/70">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#198754] flex items-center justify-center shrink-0 shadow-sm">
            <Sprout className="w-5 h-5 text-white" />
          </div>
          {(!collapsed || mobile) && (
            <div className="min-w-0">
              <p className="text-sm font-bold leading-tight truncate">{t('shortAppName')}</p>
              <p className="text-[11px] text-emerald-200 truncate">{group.name}</p>
            </div>
          )}
        </div>
        {mobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="p-1.5 rounded-lg hover:bg-emerald-800"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:flex p-1.5 rounded-lg hover:bg-emerald-800 text-emerald-200 hover:text-white"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => mobile && setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#198754] text-white shadow-sm'
                    : 'text-emerald-100 hover:bg-emerald-800/60 hover:text-white'
                }`
              }
              title={collapsed && !mobile ? item.label : undefined}
            >
              <Icon className="w-5 h-5 shrink-0" />
              {(!collapsed || mobile) && (
                <>
                  <span className="flex-1 truncate">{item.label}</span>
                  {item.badge > 0 && (
                    <span className="px-1.5 py-0.5 text-[11px] font-semibold bg-amber-400 text-slate-900 rounded-full">
                      {item.badge}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Footer / Logout */}
      <div className="p-3 border-t border-emerald-800/70">
        {(!collapsed || mobile) && (
          <div className="mb-2.5 px-2 py-2 rounded-xl bg-emerald-950/50">
            <p className="text-xs font-semibold truncate">{currentUser?.name}</p>
            <p className="text-[11px] text-emerald-200 truncate">{t(`roles.${role}`)}</p>
          </div>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-emerald-100 hover:bg-rose-600/90 hover:text-white transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {(!collapsed || mobile) && <span>{t('nav.logout')}</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8FAFC]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 no-print ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[82vw] h-full z-50">
            <SidebarContent mobile />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 sm:px-6 py-3 no-print">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-sm sm:text-base font-bold text-[#14532D] truncate">
                    {group.name}
                  </h2>
                  {isDemoMode && <Badge variant="amber">{t('demoBadge')}</Badge>}
                </div>
                <p className="text-xs text-slate-500 hidden sm:block">
                  {group.village ? `${group.village}, ${group.district}` : t('tagline')}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Storage / Firebase Mode Indicator */}
              <button
                type="button"
                onClick={() => navigate('/settings')}
                className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                  firebaseActive
                    ? 'bg-[#E8F5E9] text-[#14532D] border-emerald-200'
                    : 'bg-slate-100 text-slate-700 border-slate-200'
                }`}
                title="Storage status - click to configure in Settings"
              >
                {firebaseActive ? (
                  <Cloud className="w-3.5 h-3.5 text-[#198754]" />
                ) : (
                  <Database className="w-3.5 h-3.5 text-slate-500" />
                )}
                <span>{firebaseActive ? t('firebaseMode') : t('localMode')}</span>
              </button>

              {/* Language Switch */}
              <button
                type="button"
                onClick={toggleLang}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#E8F5E9] text-[#14532D] hover:bg-emerald-100 border border-emerald-200"
                title="Switch Language (English / ಕನ್ನಡ)"
              >
                <Languages className="w-3.5 h-3.5" />
                <span>{language === 'en' ? 'ಕನ್ನಡ' : 'English'}</span>
              </button>

              {/* Notification Bell */}
              <button
                type="button"
                onClick={() => navigate('/notifications')}
                className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 w-4 h-4 text-[10px] font-bold bg-rose-600 text-white rounded-full flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
