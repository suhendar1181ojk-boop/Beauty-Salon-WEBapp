import { useCallback, useEffect, useState } from 'react';
import type { PublicWebsiteData, RoleRecord, UserRecord } from './types';
import { apiFetch, setAuthToken } from './lib/api';
import { PublicWebsite } from './components/PublicWebsite';
import { AuthScreen } from './components/AuthScreen';
import { AdminShell } from './components/AdminShell';
import { ToastContainer, type ToastItem } from './components/Toast';
import type { AppTheme } from './components/ThemeToggle';

const THEME_STORAGE_KEY = 'bcm_theme';

function getInitialTheme(): AppTheme {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

type ViewMode = 'public' | 'login' | 'admin';

export default function App() {
  const [view, setView] = useState<ViewMode>('public');
  const [websiteData, setWebsiteData] = useState<PublicWebsiteData | null>(null);
  const [authStatus, setAuthStatus] = useState({ hasAdmin: false, passcodeConfigured: false });
  const [user, setUser] = useState<UserRecord | null>(null);
  const [role, setRole] = useState<RoleRecord | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [loadError, setLoadError] = useState('');
  const [theme, setTheme] = useState<AppTheme>(getInitialTheme);

  useEffect(() => {
    document.documentElement.classList.toggle('theme-dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage quota/privacy errors
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const notify = useCallback((type: ToastItem['type'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const loadWebsite = useCallback(async () => {
    try {
      const [web, auth] = await Promise.all([
        apiFetch<PublicWebsiteData>('/api/public/website'),
        apiFetch<{ hasAdmin: boolean; passcodeConfigured: boolean }>('/api/auth/status'),
      ]);
      setWebsiteData(web);
      setAuthStatus(auth);
      setLoadError('');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Gagal memuat aplikasi.');
    }
  }, []);

  useEffect(() => {
    void loadWebsite();
  }, [loadWebsite]);

  const handleOpenLogin = async () => {
    if (user && role) {
      setView('admin');
      return;
    }
    try {
      const auth = await apiFetch<{ hasAdmin: boolean; passcodeConfigured: boolean }>('/api/auth/status');
      setAuthStatus(auth);
    } catch {
      // keep existing status
    }
    setView('login');
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // proceed clearing client session
    }
    setAuthToken('');
    setUser(null);
    setRole(null);
    setView('public');
    notify('success', 'Anda telah keluar dari dashboard.');
  };

  if (loadError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FFF8FB] p-6 text-center">
        <div className="max-w-md rounded-2xl bg-white p-8 bcm-soft-border shadow-md space-y-3">
          <h1 className="font-display text-2xl font-bold text-[#E60073]">Beauty Care Me</h1>
          <p className="text-sm text-[#594A6B]">{loadError}</p>
          <button
            type="button"
            onClick={() => void loadWebsite()}
            className="rounded-full bg-[#E60073] px-5 py-2 text-sm font-semibold text-white cursor-pointer"
          >
            Muat Ulang
          </button>
        </div>
      </div>
    );
  }

  if (!websiteData) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FFF8FB]">
        <div className="text-center space-y-2">
          <div className="mx-auto h-10 w-10 rounded-full border-4 border-[#FCE4EF] border-t-[#E60073] animate-spin" />
          <p className="font-display text-lg font-bold text-[#C2005B]">Beauty Care Me</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {view === 'public' && (
        <PublicWebsite
          data={websiteData}
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenLogin={() => void handleOpenLogin()}
          onNotify={notify}
        />
      )}

      {view === 'login' && (
        <AuthScreen
          hasAdmin={authStatus.hasAdmin}
          passcodeConfigured={authStatus.passcodeConfigured}
          logoUrl={websiteData.settings.logo_url}
          companyName={websiteData.settings.company_name}
          theme={theme}
          onToggleTheme={toggleTheme}
          onSuccess={(u, r) => {
            setUser(u);
            setRole(r);
            setAuthStatus((s) => ({ ...s, hasAdmin: true }));
            setView('admin');
          }}
          onBackToSite={() => setView('public')}
          onNotify={notify}
        />
      )}

      {view === 'admin' && user && role && (
        <AdminShell
          user={user}
          role={role}
          settings={websiteData.settings}
          theme={theme}
          onToggleTheme={toggleTheme}
          onLogout={() => void handleLogout()}
          onViewWebsite={() => setView('public')}
          onWebsiteUpdated={() => void loadWebsite()}
          onNotify={notify}
        />
      )}

      <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))} />
    </>
  );
}
