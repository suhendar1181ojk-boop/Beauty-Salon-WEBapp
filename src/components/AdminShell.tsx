import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Banknote,
  BarChart3,
  Bell,
  Box,
  CalendarClock,
  CalendarHeart,
  Coins,
  Globe,
  Home,
  LogOut,
  Megaphone,
  Menu,
  Receipt,
  Settings,
  Sparkles,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type { NotificationRecord, RoleRecord, SettingsRecord, UserRecord } from '../types';
import { BrandLogo } from './BrandLogo';
import { AppWatermark } from './AppWatermark';
import { ThemeToggle, type AppTheme } from './ThemeToggle';
import { apiFetch } from '../lib/api';
import { formatTanggalWaktuID, getJakartaNowParts } from '../utils/format';
import { DashboardHome, type DashboardPayload } from './admin/DashboardHome';
import { PosView } from './admin/PosView';
import { BookingsView, CustomersView, InventoryView, ServicesEmployeesView, TransactionsView } from './admin/SalonModules';
import { PayrollView } from './admin/PayrollView';
import { WeddingView } from './admin/WeddingView';
import { ExpensesView, FinanceBalanceView, ReportsView } from './admin/FinanceReportsView';
import { CmsPromoView, SettingsView } from './admin/CmsSettingsView';

interface AdminShellProps {
  user: UserRecord;
  role: RoleRecord;
  settings?: SettingsRecord;
  theme: AppTheme;
  onToggleTheme: () => void;
  onLogout: () => void;
  onViewWebsite: () => void;
  onWebsiteUpdated: () => void;
  onNotify: (type: 'success' | 'error' | 'warning', message: string) => void;
}

export function AdminShell({
  user,
  role,
  settings,
  theme,
  onToggleTheme,
  onLogout,
  onViewWebsite,
  onWebsiteUpdated,
  onNotify,
}: AdminShellProps) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawer, setMobileDrawer] = useState(false);
  const [clock, setClock] = useState(getJakartaNowParts());
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);

  const loadDashboard = async () => {
    try {
      const [d, n] = await Promise.all([
        apiFetch<DashboardPayload>('/api/dashboard'),
        apiFetch<NotificationRecord[]>('/api/notifications'),
      ]);
      setDashboard(d);
      setNotifications(n);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memuat dasbor.');
    }
  };

  useEffect(() => {
    void loadDashboard();
    const t = setInterval(() => setClock(getJakartaNowParts()), 1000);
    return () => clearInterval(t);
  }, []);

  const can = (perm: string) => user.role_id === 'SUPER_ADMIN' || role.permissions.includes(perm);

  const navItems = [
    { id: 'dashboard', label: 'Dasbor', icon: Home, color: 'text-[#E60073]', perm: 'dashboard' },
    { id: 'pos', label: 'Kasir', icon: Receipt, color: 'text-sky-600', perm: 'pos' },
    { id: 'bookings', label: 'Booking Online', icon: CalendarClock, color: 'text-pink-600', perm: 'bookings' },
    { id: 'transactions', label: 'Transaksi', icon: ArrowLeftRight, color: 'text-emerald-600', perm: 'transactions' },
    { id: 'inventory', label: 'Stok Barang', icon: Box, color: 'text-amber-600', perm: 'inventory' },
    { id: 'services', label: 'Layanan & Terapis', icon: Sparkles, color: 'text-purple-600', perm: 'services' },
    { id: 'payroll', label: 'Payroll & Slip Gaji', icon: Banknote, color: 'text-teal-600', perm: 'employees' },
    { id: 'wedding', label: 'Wedding Organizer', icon: CalendarHeart, color: 'text-fuchsia-600', perm: 'wedding' },
    { id: 'customers', label: 'Pelanggan', icon: Users, color: 'text-blue-600', perm: 'customers' },
    { id: 'expenses', label: 'Pengeluaran', icon: Wallet, color: 'text-green-600', perm: 'expenses' },
    { id: 'reports', label: 'Laporan', icon: BarChart3, color: 'text-indigo-600', perm: 'reports' },
    { id: 'finance', label: 'Neraca Keuangan', icon: Coins, color: 'text-yellow-600', perm: 'finance' },
    { id: 'promo_cms', label: 'Promo & Website', icon: Megaphone, color: 'text-rose-500', perm: 'promo_cms' },
    { id: 'settings', label: 'Pengaturan', icon: Settings, color: 'text-slate-600', perm: 'settings' },
  ].filter((item) => can(item.perm));

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const markAllRead = async () => {
    await apiFetch('/api/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-white">
      {/* User Avatar Card (matching reference image 2) */}
      <div className="p-4 flex items-center gap-3 border-b border-[#FCE4EF]">
        <div className="h-12 w-12 shrink-0 rounded-full bg-gradient-to-br from-[#FCE4EF] to-[#E6D6FF] flex items-center justify-center ring-2 ring-[#F6D5E5] text-base font-bold text-[#E60073]">
          {user.full_name.slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-bold text-[#29213A] truncate">{user.full_name}</p>
          <p className="text-xs text-emerald-600 font-medium truncate">{role.name}</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileDrawer(false);
              }}
              className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                active
                  ? 'bcm-sidebar-active text-white shadow-sm'
                  : 'text-[#29213A] hover:bg-[#FCE4EF]/60'
              }`}
            >
              <Icon className={`h-4.5 w-4.5 shrink-0 ${active ? 'text-white' : item.color}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}

        <div className="pt-3 mt-3 border-t border-[#FCE4EF] space-y-1">
          <button
            type="button"
            onClick={onViewWebsite}
            className="w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#29213A] hover:bg-[#FCE4EF]/60 cursor-pointer whitespace-nowrap"
          >
            <Globe className="h-4.5 w-4.5 text-sky-600 shrink-0" />
            <span>Lihat Website</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer whitespace-nowrap"
          >
            <LogOut className="h-4.5 w-4.5 shrink-0" />
            <span>Keluar</span>
          </button>
        </div>

        <AppWatermark variant="sidebar" />
      </nav>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#FFF7FA]">
      {/* TOP HEADER (matching reference image 2 vibrant pink gradient) */}
      <header className="sticky top-0 z-40 h-[68px] bcm-header-gradient text-white shadow-md no-print">
        <div className="flex h-full items-center justify-between gap-3 px-3 sm:px-5">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="bcm-logo-ribbon rounded-r-full -ml-3 sm:-ml-5 bg-white h-[54px] flex items-center pl-3.5 pr-5 sm:pl-5 sm:pr-6 shadow-sm shrink-0">
              <BrandLogo
                size="sm"
                logoUrl={settings?.logo_url}
                companyName={settings?.company_name}
                onClick={() => setActiveTab('dashboard')}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 1024) setMobileDrawer((v) => !v);
                else setSidebarOpen((v) => !v);
              }}
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/20 hover:bg-white/30 text-white cursor-pointer"
              aria-label="Toggle Menu"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-4">
            {/* Dark / Light Violet Theme Toggle */}
            <ThemeToggle theme={theme} onToggle={onToggleTheme} variant="header" />

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative flex h-10 w-10 items-center justify-center rounded-full border border-white/60 bg-white/15 hover:bg-white/25 cursor-pointer"
                aria-label="Notifikasi"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-bold text-[#29213A] shadow">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-white text-[#29213A] shadow-2xl border border-[#F6D5E5] p-3 z-50">
                  <div className="flex items-center justify-between border-b border-[#FCE4EF] pb-2 mb-2">
                    <p className="text-xs font-bold">Notifikasi ({unreadCount} baru)</p>
                    <button type="button" onClick={() => void markAllRead()} className="text-[11px] font-semibold text-[#E60073] hover:underline cursor-pointer">
                      Tandai dibaca
                    </button>
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-2">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-slate-400 py-4 text-center">Belum ada notifikasi.</p>
                    ) : notifications.slice(0, 8).map((n) => (
                      <div key={n.id} className={`rounded-xl p-2.5 text-xs ${n.is_read ? 'bg-slate-50' : 'bg-[#FFF5FA] border border-[#FCE4EF]'}`}>
                        <p className="font-bold text-[#29213A]">{n.title}</p>
                        <p className="text-[#594A6B] mt-0.5">{n.message}</p>
                        <p className="text-[10px] text-slate-400 mt-1">{formatTanggalWaktuID(n.created_at)}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Live Indonesia Date & Clock */}
            <div className="hidden md:flex items-center gap-2.5 border-l border-white/30 pl-4 text-right">
              <CalendarClock className="h-5 w-5 text-white/90" />
              <div className="leading-tight">
                <p className="text-xs font-medium text-white/95">{clock.date}</p>
                <p className="font-mono-num text-sm font-bold tracking-wide">{clock.time}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="bcm-header-logout inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#E60073] hover:bg-pink-50 shadow-sm cursor-pointer whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              Keluar
            </button>
          </div>
        </div>
      </header>

      {/* MAIN BODY */}
      <div className="flex flex-1 min-h-0">
        {/* Desktop Sidebar */}
        {sidebarOpen && (
          <aside className="hidden lg:block w-[245px] shrink-0 border-r border-[#F6D5E5] bg-white no-print">
            {renderSidebarContent()}
          </aside>
        )}

        {/* Mobile Drawer */}
        {mobileDrawer && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="fixed inset-0 bg-[#29213A]/45" onClick={() => setMobileDrawer(false)} />
            <aside className="relative w-64 max-w-[82vw] bg-white shadow-2xl h-full z-10">
              <button
                type="button"
                onClick={() => setMobileDrawer(false)}
                className="absolute top-3 right-3 p-1.5 text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
              {renderSidebarContent()}
            </aside>
          </div>
        )}

        {/* Content Viewport */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 overflow-x-hidden">
          <div className="mx-auto max-w-[1320px]">
            {activeTab === 'dashboard' && dashboard && (
              <DashboardHome data={dashboard} onNavigate={(t) => setActiveTab(t)} />
            )}
            {activeTab === 'dashboard' && !dashboard && (
              <p className="text-sm text-[#594A6B] py-12 text-center">Memuat data dasbor...</p>
            )}
            {activeTab === 'pos' && <PosView onNotify={onNotify} onChanged={() => void loadDashboard()} />}
            {activeTab === 'bookings' && <BookingsView onNotify={onNotify} onChanged={() => void loadDashboard()} />}
            {activeTab === 'transactions' && <TransactionsView onNotify={onNotify} onChanged={() => void loadDashboard()} />}
            {activeTab === 'inventory' && <InventoryView onNotify={onNotify} onChanged={() => void loadDashboard()} />}
            {activeTab === 'services' && (
              <ServicesEmployeesView settings={settings} onNotify={onNotify} onChanged={() => void loadDashboard()} onWebsiteUpdated={onWebsiteUpdated} />
            )}
            {activeTab === 'payroll' && (
              <PayrollView settings={settings} onNotify={onNotify} onChanged={() => void loadDashboard()} />
            )}
            {activeTab === 'wedding' && (
              <WeddingView onNotify={onNotify} onChanged={() => void loadDashboard()} onWebsiteUpdated={onWebsiteUpdated} />
            )}
            {activeTab === 'customers' && <CustomersView onNotify={onNotify} onChanged={() => void loadDashboard()} />}
            {activeTab === 'expenses' && <ExpensesView onNotify={onNotify} onChanged={() => void loadDashboard()} />}
            {activeTab === 'finance' && <FinanceBalanceView onNotify={onNotify} onChanged={() => void loadDashboard()} />}
            {activeTab === 'reports' && <ReportsView />}
            {activeTab === 'promo_cms' && <CmsPromoView onNotify={onNotify} onWebsiteUpdated={onWebsiteUpdated} />}
            {activeTab === 'settings' && (
              <SettingsView onNotify={onNotify} onChanged={() => void loadDashboard()} onWebsiteUpdated={onWebsiteUpdated} />
            )}
            <AppWatermark variant="footer-admin" />
          </div>
        </main>
      </div>
    </div>
  );
}
