import { useState, type FormEvent } from 'react';
import { ArrowLeft, Lock, ShieldCheck, User } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { AppWatermark } from './AppWatermark';
import { ThemeToggle, type AppTheme } from './ThemeToggle';
import { apiFetch, setAuthToken } from '../lib/api';
import type { RoleRecord, UserRecord } from '../types';

interface AuthScreenProps {
  hasAdmin: boolean;
  passcodeConfigured: boolean;
  logoUrl?: string;
  companyName?: string;
  theme: AppTheme;
  onToggleTheme: () => void;
  onSuccess: (user: UserRecord, role: RoleRecord) => void;
  onBackToSite: () => void;
  onNotify: (type: 'success' | 'error' | 'warning', message: string) => void;
}

export function AuthScreen({
  hasAdmin,
  passcodeConfigured,
  logoUrl,
  companyName,
  theme,
  onToggleTheme,
  onSuccess,
  onBackToSite,
  onNotify,
}: AuthScreenProps) {
  const needsSetup = !hasAdmin && !passcodeConfigured;
  const [username, setUsername] = useState(needsSetup ? 'admin' : '');
  const [fullName, setFullName] = useState('Pemilik : Admin');
  const [email, setEmail] = useState('halo@beautycareme.id');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (needsSetup && password !== confirmPassword) {
      setError('Konfirmasi password tidak cocok.');
      return;
    }
    setLoading(true);
    try {
      const endpoint = needsSetup ? '/api/auth/setup' : '/api/auth/login';
      const payload = needsSetup
        ? { username, full_name: fullName, email, password }
        : { username, password };
      const res = await apiFetch<{ token: string; user: UserRecord; role: RoleRecord }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setAuthToken(res.token);
      onNotify(
        'success',
        needsSetup
          ? 'Akun Super Admin pertama berhasil dibuat dan aktif.'
          : `Selamat datang kembali, ${res.user.full_name}.`
      );
      onSuccess(res.user, res.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses login.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bcm-auth-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-white p-7 sm:p-8 bcm-card-shadow bcm-soft-border">
        <div className="flex items-center justify-between gap-2 mb-6">
          <BrandLogo size="md" logoUrl={logoUrl} companyName={companyName} />
          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle theme={theme} onToggle={onToggleTheme} variant="surface" className="h-8 w-8" />
            <button
              type="button"
              onClick={onBackToSite}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#594A6B] hover:text-[#E60073] cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Website
            </button>
          </div>
        </div>

        <div className="mb-6">
          <h1 className="font-display text-2xl font-bold text-[#29213A]">
            {needsSetup ? 'Pengaturan Awal Admin' : 'Login Dashboard Admin'}
          </h1>
          <p className="mt-1.5 text-sm text-[#594A6B]">
            {needsSetup
              ? 'Buat akun Super Admin pertama untuk mengamankan sistem Beauty Care Me. Password di-hash secara aman di server.'
              : 'Masuk dengan akun karyawan atau pemilik sesuai hak akses jabatan.'}
          </p>
        </div>

        {needsSetup && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-[#FCE4EF]/70 px-3.5 py-2.5 text-xs text-[#8C1D4F]">
            <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-[#E60073]" />
            <span>Formulir ini hanya tampil sekali saat belum ada akun Super Admin terdaftar.</span>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-[#29213A] mb-1">Username</label>
            <div className="relative">
              <User className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                className="w-full rounded-xl border border-[#E6C5D5] pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#E60073]/30"
              />
            </div>
          </div>

          {needsSetup && (
            <>
              <div>
                <label className="block text-xs font-semibold text-[#29213A] mb-1">Nama Lengkap / Jabatan</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#E60073]/30"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#29213A] mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#E60073]/30"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#29213A] mb-1">Password</label>
            <div className="relative">
              <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={needsSetup ? 6 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={needsSetup ? 'Minimal 6 karakter' : 'Masukkan password'}
                className="w-full rounded-xl border border-[#E6C5D5] pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#E60073]/30"
              />
            </div>
          </div>

          {needsSetup && (
            <div>
              <label className="block text-xs font-semibold text-[#29213A] mb-1">Konfirmasi Password</label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi password"
                  className="w-full rounded-xl border border-[#E6C5D5] pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#E60073]/30"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bcm-sidebar-active py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60 cursor-pointer shadow-md mt-2"
          >
            {loading ? 'Memproses...' : needsSetup ? 'Buat Akun Super Admin' : 'Masuk ke Dasbor'}
          </button>
        </form>

        <AppWatermark variant="auth" />
      </div>
    </div>
  );
}
