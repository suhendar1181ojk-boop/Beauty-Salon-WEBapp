import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Code2,
  Copy,
  Database,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import type {
  ActivityLogRecord,
  GalleryRecord,
  PromotionRecord,
  RoleRecord,
  SettingsRecord,
  TestimonialRecord,
  UserRecord,
} from '../../types';
import { apiFetch } from '../../lib/api';
import { downloadTextFile, formatTanggalWaktuID, safeImageUrl } from '../../utils/format';
import { BrandLogo } from '../BrandLogo';
import { ConfirmModal } from '../ConfirmModal';
import { ImageUploadField } from '../ImageUploadField';
import { FacebookIcon, InstagramIcon, ThreadsIcon, TikTokIcon, XSocialIcon, YouTubeIcon } from '../SocialIcons';

export function CmsPromoView({
  onNotify,
  onWebsiteUpdated,
}: {
  onNotify: (type: 'success' | 'error' | 'warning', message: string) => void;
  onWebsiteUpdated: () => void;
}) {
  const [promos, setPromos] = useState<PromotionRecord[]>([]);
  const [testimonials, setTestimonials] = useState<TestimonialRecord[]>([]);
  const [gallery, setGallery] = useState<GalleryRecord[]>([]);
  const [promoForm, setPromoForm] = useState({ code: '', title: '', description: '', promo_type: 'Diskon Persen', business_unit: 'SALON', value: 10, min_spend: 100000 });
  const [testiForm, setTestiForm] = useState({ customer_name: '', service_label: '', rating: 5, comment: '', photo_url: '' });
  const [editingTesti, setEditingTesti] = useState<TestimonialRecord | null>(null);
  const [galleryForm, setGalleryForm] = useState<{ title: string; category: GalleryRecord['category']; description: string; image_url: string }>({
    title: '',
    category: 'Salon',
    description: '',
    image_url: '',
  });
  const [editingGallery, setEditingGallery] = useState<GalleryRecord | null>(null);

  const load = async () => {
    const res = await apiFetch<{ promotions: PromotionRecord[]; testimonials: TestimonialRecord[]; gallery: GalleryRecord[] }>('/api/cms');
    setPromos(res.promotions);
    setTestimonials(res.testimonials);
    setGallery(res.gallery);
  };
  useEffect(() => { void load(); }, []);

  const addPromo = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/cms/promotions', { method: 'POST', body: JSON.stringify(promoForm) });
      setPromoForm({ code: '', title: '', description: '', promo_type: 'Diskon Persen', business_unit: 'SALON', value: 10, min_spend: 100000 });
      onNotify('success', 'Promo & voucher berhasil ditambahkan.');
      void load();
      onWebsiteUpdated();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menambah promo.');
    }
  };

  const addTesti = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/cms/testimonials', { method: 'POST', body: JSON.stringify(testiForm) });
      setTestiForm({ customer_name: '', service_label: '', rating: 5, comment: '', photo_url: '' });
      onNotify('success', 'Testimoni ditambahkan ke website publik.');
      void load();
      onWebsiteUpdated();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menambah testimoni.');
    }
  };

  const saveEditTesti = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingTesti) return;
    try {
      await apiFetch(`/api/cms/testimonials/${editingTesti.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          customer_name: editingTesti.customer_name,
          service_label: editingTesti.service_label,
          rating: editingTesti.rating,
          comment: editingTesti.comment,
          photo_url: editingTesti.photo_url || '',
        }),
      });
      setEditingTesti(null);
      onNotify('success', 'Testimoni berhasil diperbarui.');
      void load();
      onWebsiteUpdated();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memperbarui testimoni.');
    }
  };

  const addGallery = async (e: FormEvent) => {
    e.preventDefault();
    if (!galleryForm.image_url) {
      onNotify('warning', 'Silakan upload foto galeri terlebih dahulu.');
      return;
    }
    try {
      await apiFetch('/api/cms/gallery', { method: 'POST', body: JSON.stringify(galleryForm) });
      setGalleryForm({ title: '', category: 'Salon', description: '', image_url: '' });
      onNotify('success', 'Foto galeri berhasil ditambahkan.');
      void load();
      onWebsiteUpdated();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menambah foto galeri.');
    }
  };

  const saveEditGallery = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingGallery) return;
    try {
      await apiFetch(`/api/cms/gallery/${editingGallery.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: editingGallery.title,
          category: editingGallery.category,
          description: editingGallery.description,
          image_url: editingGallery.image_url,
        }),
      });
      setEditingGallery(null);
      onNotify('success', 'Item galeri berhasil diperbarui.');
      void load();
      onWebsiteUpdated();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memperbarui galeri.');
    }
  };

  const deleteGallery = async (id: string) => {
    try {
      await apiFetch(`/api/cms/gallery/${id}`, { method: 'DELETE' });
      onNotify('success', 'Foto galeri dihapus.');
      void load();
      onWebsiteUpdated();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus galeri.');
    }
  };

  const galleryCategories: GalleryRecord['category'][] = ['Salon', 'Facial', 'Hair', 'Nail & Spa', 'Bridal', 'Wedding'];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#29213A]">Promo &amp; Konten Website</h1>
        <p className="text-xs text-[#594A6B]">Upload foto galeri, testimoni, dan promo — perubahan langsung tampil pada website publik Beauty Care Me.</p>
      </div>

      <div className="rounded-2xl bg-white p-5 bcm-soft-border space-y-3">
        <h2 className="text-base font-bold text-[#29213A]">Voucher &amp; Promo</h2>
        <form onSubmit={addPromo} className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs">
          <input required placeholder="KODE" value={promoForm.code} onChange={(e) => setPromoForm({ ...promoForm, code: e.target.value.toUpperCase() })} className="rounded-xl border border-[#E6C5D5] px-3 py-2 font-mono-num" />
          <input required placeholder="Judul promo" value={promoForm.title} onChange={(e) => setPromoForm({ ...promoForm, title: e.target.value })} className="col-span-2 rounded-xl border border-[#E6C5D5] px-3 py-2" />
          <input type="number" placeholder="Nilai" value={promoForm.value} onChange={(e) => setPromoForm({ ...promoForm, value: Number(e.target.value) })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
          <input type="number" placeholder="Min transaksi" value={promoForm.min_spend} onChange={(e) => setPromoForm({ ...promoForm, min_spend: Number(e.target.value) })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
          <button type="submit" className="rounded-xl bg-[#E60073] text-white font-semibold py-2 cursor-pointer">+ Promo</button>
        </form>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {promos.map((p) => (
            <div key={p.id} className="rounded-xl bg-[#FFF8FB] p-3 border border-[#F6D5E5] flex justify-between items-start gap-2 text-xs">
              <div>
                <p className="font-mono-num font-bold text-[#E60073]">{p.code}</p>
                <p className="font-semibold text-[#29213A]">{p.title}</p>
                <p className="text-[#594A6B]">{p.promo_type} · {p.value}</p>
              </div>
              <button type="button" onClick={() => void apiFetch(`/api/cms/promotions/${p.id}`, { method: 'DELETE' }).then(() => { void load(); onWebsiteUpdated(); })} className="text-slate-400 hover:text-rose-600 cursor-pointer">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-white p-5 bcm-soft-border space-y-4">
        <h2 className="text-base font-bold text-[#29213A]">Testimoni Pelanggan</h2>
        <form onSubmit={addTesti} className="space-y-3 rounded-xl bg-[#FFF8FB] p-4 border border-[#F6D5E5] text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input required placeholder="Nama pelanggan" value={testiForm.customer_name} onChange={(e) => setTestiForm({ ...testiForm, customer_name: e.target.value })} className="rounded-xl border border-[#E6C5D5] bg-white px-3 py-2" />
            <input required placeholder="Layanan / Paket" value={testiForm.service_label} onChange={(e) => setTestiForm({ ...testiForm, service_label: e.target.value })} className="rounded-xl border border-[#E6C5D5] bg-white px-3 py-2" />
            <select value={testiForm.rating} onChange={(e) => setTestiForm({ ...testiForm, rating: Number(e.target.value) })} className="rounded-xl border border-[#E6C5D5] bg-white px-3 py-2">
              {[5, 4, 3, 2, 1].map((r) => <option key={r} value={r}>{r} Bintang</option>)}
            </select>
            <input required placeholder="Komentar testimoni" value={testiForm.comment} onChange={(e) => setTestiForm({ ...testiForm, comment: e.target.value })} className="rounded-xl border border-[#E6C5D5] bg-white px-3 py-2" />
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex-1 min-w-[260px]">
              <ImageUploadField
                label="Foto Pelanggan (Opsional)"
                value={testiForm.photo_url}
                onChange={(url) => setTestiForm({ ...testiForm, photo_url: url })}
                onError={(msg) => onNotify('error', msg)}
                aspect="square"
              />
            </div>
            <button type="submit" className="inline-flex items-center gap-1.5 rounded-xl bg-[#7B2CBF] px-5 py-2.5 text-white font-semibold cursor-pointer">
              <Plus className="h-3.5 w-3.5" /> Tambah Testimoni
            </button>
          </div>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {testimonials.map((t) => {
            const avatar = safeImageUrl(t.photo_url);
            return (
              <div key={t.id} className="rounded-xl bg-[#FFF8FB] p-3.5 border border-[#F6D5E5] flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  {avatar ? (
                    <img src={avatar} alt={t.customer_name} referrerPolicy="no-referrer" className="h-11 w-11 rounded-full object-cover shrink-0 border border-[#F6D5E5]" />
                  ) : (
                    <div className="h-11 w-11 rounded-full bg-[#FCE4EF] text-[#E60073] font-bold flex items-center justify-center shrink-0">
                      {t.customer_name.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="font-bold text-[#29213A]">{t.customer_name} · <span className="text-[#E60073]">{t.service_label}</span></p>
                    <div className="flex items-center gap-0.5 text-[#D4A64A] my-0.5">
                      {Array.from({ length: t.rating }).map((_, idx) => (
                        <Star key={idx} className="h-3 w-3 fill-[#D4A64A]" />
                      ))}
                    </div>
                    <p className="text-[#594A6B] mt-1">“{t.comment}”</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button type="button" onClick={() => setEditingTesti({ ...t })} className="text-slate-400 hover:text-[#7B2CBF] cursor-pointer" title="Edit Testimoni">
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => void apiFetch(`/api/cms/testimonials/${t.id}`, { method: 'DELETE' }).then(() => { void load(); onWebsiteUpdated(); })} className="text-slate-400 hover:text-rose-600 cursor-pointer" title="Hapus Testimoni">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl bg-white p-5 bcm-soft-border space-y-4">
        <h2 className="text-base font-bold text-[#29213A]">Galeri Aktif ({gallery.length} foto)</h2>
        <form onSubmit={addGallery} className="space-y-3 rounded-xl bg-[#FFF8FB] p-4 border border-[#F6D5E5] text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input required placeholder="Judul foto galeri" value={galleryForm.title} onChange={(e) => setGalleryForm({ ...galleryForm, title: e.target.value })} className="rounded-xl border border-[#E6C5D5] bg-white px-3 py-2" />
            <select value={galleryForm.category} onChange={(e) => setGalleryForm({ ...galleryForm, category: e.target.value as GalleryRecord['category'] })} className="rounded-xl border border-[#E6C5D5] bg-white px-3 py-2">
              {galleryCategories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <input placeholder="Deskripsi singkat" value={galleryForm.description} onChange={(e) => setGalleryForm({ ...galleryForm, description: e.target.value })} className="rounded-xl border border-[#E6C5D5] bg-white px-3 py-2" />
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex-1 min-w-[260px]">
              <ImageUploadField
                label="Upload Foto Galeri"
                value={galleryForm.image_url}
                onChange={(url) => setGalleryForm({ ...galleryForm, image_url: url })}
                onError={(msg) => onNotify('error', msg)}
                aspect="wide"
              />
            </div>
            <button type="submit" className="inline-flex items-center gap-1.5 rounded-xl bg-[#E60073] px-5 py-2.5 text-white font-semibold cursor-pointer">
              <Plus className="h-3.5 w-3.5" /> Tambah ke Galeri
            </button>
          </div>
        </form>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {gallery.map((g) => (
            <div key={g.id} className="rounded-xl overflow-hidden border border-[#F6D5E5] bg-white flex flex-col justify-between">
              <div>
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#FCE4EF]">
                  <img src={safeImageUrl(g.image_url)} alt={g.title} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                </div>
                <div className="p-2.5">
                  <p className="text-[10px] font-semibold text-[#E60073]">{g.category}</p>
                  <p className="text-xs font-bold text-[#29213A] truncate">{g.title}</p>
                  {g.description && <p className="text-[11px] text-[#594A6B] line-clamp-1">{g.description}</p>}
                </div>
              </div>
              <div className="px-2.5 pb-2.5 flex items-center justify-end gap-2">
                <button type="button" onClick={() => setEditingGallery({ ...g })} className="inline-flex items-center gap-1 rounded-lg bg-[#FCE4EF]/70 px-2.5 py-1 text-[11px] font-semibold text-[#7B2CBF] hover:bg-[#FCE4EF] cursor-pointer">
                  <Pencil className="h-3 w-3" /> Edit
                </button>
                <button type="button" onClick={() => void deleteGallery(g.id)} className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-100 cursor-pointer">
                  <Trash2 className="h-3 w-3" /> Hapus
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {editingTesti && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#29213A]/45 p-4">
          <form onSubmit={saveEditTesti} className="w-full max-w-md rounded-2xl bg-white p-6 space-y-3 bcm-soft-border shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg text-[#29213A]">Edit Testimoni</h3>
              <button type="button" onClick={() => setEditingTesti(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            <input required value={editingTesti.customer_name} onChange={(e) => setEditingTesti({ ...editingTesti, customer_name: e.target.value })} placeholder="Nama pelanggan" className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2 text-xs" />
            <input required value={editingTesti.service_label} onChange={(e) => setEditingTesti({ ...editingTesti, service_label: e.target.value })} placeholder="Layanan / Paket" className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2 text-xs" />
            <select value={editingTesti.rating} onChange={(e) => setEditingTesti({ ...editingTesti, rating: Number(e.target.value) })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2 text-xs">
              {[5, 4, 3, 2, 1].map((r) => <option key={r} value={r}>{r} Bintang</option>)}
            </select>
            <textarea required rows={3} value={editingTesti.comment} onChange={(e) => setEditingTesti({ ...editingTesti, comment: e.target.value })} placeholder="Komentar" className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2 text-xs" />
            <ImageUploadField
              label="Foto Pelanggan"
              value={editingTesti.photo_url || ''}
              onChange={(url) => setEditingTesti({ ...editingTesti, photo_url: url })}
              onError={(msg) => onNotify('error', msg)}
              aspect="square"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingTesti(null)} className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold cursor-pointer">Batal</button>
              <button type="submit" className="rounded-full bg-[#7B2CBF] px-5 py-2 text-xs font-semibold text-white cursor-pointer">Simpan Perubahan</button>
            </div>
          </form>
        </div>
      )}

      {editingGallery && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#29213A]/45 p-4">
          <form onSubmit={saveEditGallery} className="w-full max-w-md rounded-2xl bg-white p-6 space-y-3 bcm-soft-border shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg text-[#29213A]">Edit Foto Galeri</h3>
              <button type="button" onClick={() => setEditingGallery(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            <input required value={editingGallery.title} onChange={(e) => setEditingGallery({ ...editingGallery, title: e.target.value })} placeholder="Judul foto" className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2 text-xs" />
            <select value={editingGallery.category} onChange={(e) => setEditingGallery({ ...editingGallery, category: e.target.value as GalleryRecord['category'] })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2 text-xs">
              {galleryCategories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <textarea rows={2} value={editingGallery.description} onChange={(e) => setEditingGallery({ ...editingGallery, description: e.target.value })} placeholder="Deskripsi" className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2 text-xs" />
            <ImageUploadField
              label="Foto Galeri"
              value={editingGallery.image_url}
              onChange={(url) => setEditingGallery({ ...editingGallery, image_url: url })}
              onError={(msg) => onNotify('error', msg)}
              aspect="wide"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingGallery(null)} className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold cursor-pointer">Batal</button>
              <button type="submit" className="rounded-full bg-[#E60073] px-5 py-2 text-xs font-semibold text-white cursor-pointer">Simpan Perubahan</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function SettingsView({
  onNotify,
  onChanged,
  onWebsiteUpdated,
}: {
  onNotify: (type: 'success' | 'error' | 'warning', message: string) => void;
  onChanged: () => void;
  onWebsiteUpdated: () => void;
}) {
  const [subTab, setSubTab] = useState<'company' | 'users' | 'logs' | 'gas'>('company');
  const [settings, setSettings] = useState<SettingsRecord | null>(null);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [roles, setRoles] = useState<RoleRecord[]>([]);
  const [logs, setLogs] = useState<ActivityLogRecord[]>([]);
  const [newUser, setNewUser] = useState({ username: '', full_name: '', email: '', role_id: 'KASIR', password: '' });
  const [gasFiles, setGasFiles] = useState<{ name: string; size: number; lines: number }[]>([]);
  const [selectedGas, setSelectedGas] = useState<{ name: string; content: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const [restoreBusy, setRestoreBusy] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<{
    filename: string;
    sizeKb: number;
    payload: Record<string, unknown>;
    summary: { label: string; count: number }[];
  } | null>(null);

  // Server-verified Google Apps Script password lock (token kept strictly in React memory)
  const [gasStatus, setGasStatus] = useState<{
    configured: boolean;
    source: 'env' | 'db' | 'none';
    unlocked: boolean;
    expiresAt: number | null;
    canChangePassword: boolean;
  } | null>(null);
  const [gasUnlockToken, setGasUnlockToken] = useState('');
  const [gasPwdInput, setGasPwdInput] = useState('');
  const [gasShowPwd, setGasShowPwd] = useState(false);
  const [gasSetupForm, setGasSetupForm] = useState({ password: '', confirmPassword: '' });
  const [gasBusy, setGasBusy] = useState(false);
  const [gasChangeOpen, setGasChangeOpen] = useState(false);
  const [gasChangeForm, setGasChangeForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });

  const loadGasStatus = async (tokenOverride?: string) => {
    const token = tokenOverride !== undefined ? tokenOverride : gasUnlockToken;
    const headers: Record<string, string> = token ? { 'X-Gas-Unlock-Token': token } : {};
    const status = await apiFetch<{
      configured: boolean;
      source: 'env' | 'db' | 'none';
      unlocked: boolean;
      expiresAt: number | null;
      canChangePassword: boolean;
    }>('/api/gas/status', { headers });
    setGasStatus(status);
    if (!status.unlocked) {
      setGasFiles([]);
      setSelectedGas(null);
      if (token) setGasUnlockToken('');
    }
    return status;
  };

  const loadGasFiles = async (token: string) => {
    const gas = await apiFetch<{ files: { name: string; size: number; lines: number }[] }>('/api/gas/files', {
      headers: { 'X-Gas-Unlock-Token': token },
    });
    setGasFiles(gas.files);
  };

  const load = async () => {
    const res = await apiFetch<{ settings: SettingsRecord; users: UserRecord[]; roles: RoleRecord[]; logs: ActivityLogRecord[] }>('/api/settings');
    setSettings(res.settings);
    setUsers(res.users);
    setRoles(res.roles);
    setLogs(res.logs);
    const status = await loadGasStatus();
    if (status.unlocked && gasUnlockToken) {
      await loadGasFiles(gasUnlockToken);
    }
  };
  useEffect(() => { void load(); }, []);

  const saveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    try {
      const updated = await apiFetch<SettingsRecord>('/api/settings', { method: 'PUT', body: JSON.stringify(settings) });
      setSettings(updated);
      onNotify('success', 'Pengaturan perusahaan & website berhasil disimpan.');
      onWebsiteUpdated();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    }
  };

  const handleLogoChange = async (url: string) => {
    if (!settings) return;
    const prevUrl = settings.logo_url || '';
    setSettings((prev) => (prev ? { ...prev, logo_url: url } : prev));
    try {
      const updated = await apiFetch<SettingsRecord>('/api/settings', {
        method: 'PUT',
        body: JSON.stringify({ logo_url: url }),
      });
      setSettings(updated);
      onWebsiteUpdated();
      onNotify(
        'success',
        url
          ? 'Logo perusahaan berhasil diunggah & langsung ditampilkan di dashboard dan website.'
          : 'Logo dikembalikan ke logo default.'
      );
    } catch (err) {
      setSettings((prev) => (prev ? { ...prev, logo_url: prevUrl } : prev));
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan logo perusahaan.');
    }
  };

  const addUser = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/users', { method: 'POST', body: JSON.stringify(newUser) });
      setNewUser({ username: '', full_name: '', email: '', role_id: 'KASIR', password: '' });
      onNotify('success', 'Akun pengguna baru berhasil dibuat.');
      void load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal membuat akun.');
    }
  };

  const handleSeedDemo = async () => {
    try {
      const res = await apiFetch<{ message?: string }>('/api/system/seed-demo', { method: 'POST' });
      onNotify('success', res.message || '25 input data demo lengkap berhasil dimuat ke seluruh modul!');
      onChanged();
      onWebsiteUpdated();
      void load();
    } catch (err) {
      onNotify('warning', err instanceof Error ? err.message : 'Data demo sudah terisi.');
    }
  };

  const handleBackup = async () => {
    const data = await apiFetch<Record<string, unknown>>('/api/system/backup');
    downloadTextFile('beauty-care-me-backup.json', JSON.stringify(data, null, 2), 'application/json');
    onNotify('success', 'File backup JSON berhasil diunduh.');
  };

  const handleSelectRestoreFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!/\.json$/i.test(file.name) && file.type && file.type !== 'application/json') {
      onNotify('error', 'Format file tidak didukung. Pilih file backup berekstensi .json.');
      return;
    }
    if (file.size > 9 * 1024 * 1024) {
      onNotify('error', 'Ukuran file JSON terlalu besar. Maksimal 9 MB.');
      return;
    }

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Isi file JSON harus berupa objek database Beauty Care Me.');
      }
      const obj = parsed as Record<string, unknown>;
      const countOf = (key: string) => (Array.isArray(obj[key]) ? (obj[key] as unknown[]).length : 0);
      const hasSettings = Boolean(obj.Settings && typeof obj.Settings === 'object' && !Array.isArray(obj.Settings));
      const coreCount =
        countOf('Roles') +
        countOf('Customers') +
        countOf('Services') +
        countOf('Products') +
        countOf('Transactions') +
        countOf('Employees');

      if (!hasSettings && coreCount === 0) {
        throw new Error('File JSON ini tidak memiliki struktur database Beauty Care Me yang valid.');
      }

      const summary = [
        { label: 'Pelanggan', count: countOf('Customers') },
        { label: 'Layanan', count: countOf('Services') },
        { label: 'Produk', count: countOf('Products') },
        { label: 'Karyawan', count: countOf('Employees') },
        { label: 'Transaksi POS', count: countOf('Transactions') },
        { label: 'Booking Salon', count: countOf('Salon_Bookings') },
        { label: 'Booking Wedding', count: countOf('Wedding_Bookings') },
        { label: 'Pengeluaran', count: countOf('Expenses') },
        { label: 'Gaji / Payroll', count: countOf('Salaries') },
        { label: 'Laci Kas', count: countOf('Cash_Drawers') },
        { label: 'Jurnal Neraca', count: countOf('Journal') },
        { label: 'Galeri & Testimoni', count: countOf('Gallery') + countOf('Testimonials') },
      ];

      setPendingRestore({
        filename: file.name,
        sizeKb: Math.max(1, Math.round(file.size / 1024)),
        payload: obj,
        summary,
      });
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? `Gagal membaca file JSON: ${err.message}` : 'File JSON tidak valid.'
      );
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore) return;
    setRestoreBusy(true);
    try {
      const res = await apiFetch<{ ok: boolean; message?: string }>('/api/system/restore', {
        method: 'POST',
        body: JSON.stringify({
          filename: pendingRestore.filename,
          database: pendingRestore.payload,
        }),
      });
      setPendingRestore(null);
      onNotify('success', res.message || 'Database JSON berhasil dipulihkan.');
      onChanged();
      onWebsiteUpdated();
      void load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memulihkan database JSON.');
    } finally {
      setRestoreBusy(false);
    }
  };

  const handleReset = async () => {
    await apiFetch('/api/system/reset-operational', { method: 'POST' });
    setConfirmReset(false);
    onNotify('success', 'Data operasional direset bersih (Rp 0). Akun admin tetap tersimpan.');
    onChanged();
    void load();
  };

  const handleGasSetup = async (e: FormEvent) => {
    e.preventDefault();
    setGasBusy(true);
    try {
      const res = await apiFetch<{ unlockToken: string; expiresAt: number }>('/api/gas/setup', {
        method: 'POST',
        body: JSON.stringify(gasSetupForm),
      });
      setGasUnlockToken(res.unlockToken);
      setGasSetupForm({ password: '', confirmPassword: '' });
      await loadGasStatus(res.unlockToken);
      await loadGasFiles(res.unlockToken);
      onNotify('success', 'Password proteksi Google Apps Script berhasil diatur dan akses dibuka.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mengatur password.');
    } finally {
      setGasBusy(false);
    }
  };

  const handleGasUnlock = async (e: FormEvent) => {
    e.preventDefault();
    setGasBusy(true);
    try {
      const res = await apiFetch<{ unlockToken: string; expiresAt: number }>('/api/gas/unlock', {
        method: 'POST',
        body: JSON.stringify({ password: gasPwdInput }),
      });
      setGasUnlockToken(res.unlockToken);
      setGasPwdInput('');
      setGasShowPwd(false);
      await loadGasStatus(res.unlockToken);
      await loadGasFiles(res.unlockToken);
      onNotify('success', 'Akses Google Apps Script terbuka selama 15 menit.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Password salah.');
    } finally {
      setGasBusy(false);
    }
  };

  const handleGasLock = async () => {
    try {
      if (gasUnlockToken) {
        await apiFetch('/api/gas/lock', {
          method: 'POST',
          headers: { 'X-Gas-Unlock-Token': gasUnlockToken },
        });
      }
    } finally {
      setGasUnlockToken('');
      setGasFiles([]);
      setSelectedGas(null);
      setGasStatus((prev) => (prev ? { ...prev, unlocked: false, expiresAt: null } : prev));
      onNotify('success', 'Akses Google Apps Script dikunci kembali.');
    }
  };

  const handleGasChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setGasBusy(true);
    try {
      const res = await apiFetch<{ unlockToken: string; expiresAt: number }>('/api/gas/change-password', {
        method: 'POST',
        body: JSON.stringify(gasChangeForm),
      });
      setGasUnlockToken(res.unlockToken);
      setGasChangeForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setGasChangeOpen(false);
      await loadGasStatus(res.unlockToken);
      onNotify('success', 'Password Google Apps Script berhasil diperbarui.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mengganti password.');
    } finally {
      setGasBusy(false);
    }
  };

  const openGasFile = async (name: string) => {
    try {
      const res = await apiFetch<{ name: string; content: string }>(`/api/gas/download/${encodeURIComponent(name)}`, {
        headers: { 'X-Gas-Unlock-Token': gasUnlockToken },
      });
      setSelectedGas(res);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Sesi kunci berakhir. Masukkan password kembali.');
      void loadGasStatus('');
    }
  };

  const downloadGasFile = async (name: string) => {
    try {
      const r = await apiFetch<{ name: string; content: string }>(`/api/gas/download/${encodeURIComponent(name)}`, {
        headers: { 'X-Gas-Unlock-Token': gasUnlockToken },
      });
      downloadTextFile(r.name, r.content);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Sesi kunci berakhir. Masukkan password kembali.');
      void loadGasStatus('');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-[#29213A]">Pengaturan &amp; Deploy Apps Script</h1>
        <div className="flex flex-wrap gap-1 bg-white p-1 rounded-xl bcm-soft-border">
          {([
            ['company', 'Profil & Database'],
            ['users', 'Akun & Hak Akses'],
            ['logs', 'Log Aktivitas'],
            ['gas', 'Google Apps Script'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setSubTab(id);
                if (id === 'gas') void loadGasStatus();
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${subTab === id ? 'bg-[#E60073] text-white' : 'text-[#29213A]'}`}
            >
              {id === 'gas' && (gasStatus?.unlocked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />)}
              {label}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'company' && settings && (
        <div className="space-y-4">
          <form onSubmit={saveSettings} className="rounded-2xl bg-white p-5 bcm-soft-border space-y-4 text-sm">
            <h2 className="font-bold text-[#29213A]">Profil Perusahaan &amp; Website</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <ImageUploadField
                label="Logo Perusahaan"
                value={settings.logo_url || ''}
                onChange={(url) => void handleLogoChange(url)}
                onError={(msg) => onNotify('error', msg)}
                hint="Rekomendasi PNG transparan / JPG / WebP (kotak atau memanjang, maks. 5 MB). Otomatis tersimpan & tampil di Dashboard dan Website."
                aspect="logo"
              />
              <ImageUploadField
                label="Foto Utama / Hero Banner Website"
                value={settings.hero_image_url || ''}
                onChange={(url) => setSettings({ ...settings, hero_image_url: url })}
                onError={(msg) => onNotify('error', msg)}
                hint="Disarankan rasio landscape 16:9 (JPG/PNG/WebP, maks. 5 MB)"
                aspect="wide"
              />
            </div>
            <div className="rounded-xl border border-[#F6D5E5] bg-[#FFF8FB] p-3.5 space-y-2">
              <p className="text-[11px] font-semibold text-[#594A6B]">Pratinjau Tampilan Logo</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex items-center justify-between gap-2 rounded-xl bg-white border border-[#FCE4EF] px-4 py-2.5">
                  <BrandLogo size="sm" logoUrl={settings.logo_url} companyName={settings.company_name} />
                  <span className="text-[10px] font-medium text-[#594A6B]">Header &amp; Navbar</span>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#29213A] px-4 py-2.5">
                  <BrandLogo size="sm" tone="dark" logoUrl={settings.logo_url} companyName={settings.company_name} />
                  <span className="text-[10px] font-medium text-pink-100/75">Footer Website</span>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div><label className="font-semibold block mb-1">Nama Perusahaan</label><input value={settings.company_name} onChange={(e) => setSettings({ ...settings, company_name: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div><label className="font-semibold block mb-1">WhatsApp</label><input value={settings.whatsapp} onChange={(e) => setSettings({ ...settings, whatsapp: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div><label className="font-semibold block mb-1">Headline Hero Website</label><input value={settings.hero_headline} onChange={(e) => setSettings({ ...settings, hero_headline: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div><label className="font-semibold block mb-1">Email</label><input value={settings.email} onChange={(e) => setSettings({ ...settings, email: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div className="md:col-span-2"><label className="font-semibold block mb-1">Alamat</label><input value={settings.address} onChange={(e) => setSettings({ ...settings, address: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div><label className="font-semibold block mb-1">Pajak POS (%)</label><input type="number" value={settings.tax_percent} onChange={(e) => setSettings({ ...settings, tax_percent: Number(e.target.value) })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div><label className="font-semibold block mb-1">Komisi Default Terapis (%)</label><input type="number" value={settings.default_commission_percent} onChange={(e) => setSettings({ ...settings, default_commission_percent: Number(e.target.value) })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
            </div>

            <div className="pt-4 mt-4 border-t border-[#FCE4EF] space-y-3">
              <div>
                <h3 className="font-bold text-sm text-[#29213A]">Media Sosial &amp; Tautan Resmi</h3>
                <p className="text-[11px] text-[#594A6B]">Masukkan link profil lengkap (contoh: https://www.instagram.com/namaakun) atau cukup @username. Ikon media sosial di website publik otomatis aktif saat diisi.</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="font-semibold flex items-center gap-1.5 mb-1"><InstagramIcon className="h-3.5 w-3.5 text-[#E1306C]" /> Instagram (Label / Handle)</label>
                  <input value={settings.instagram || ''} onChange={(e) => setSettings({ ...settings, instagram: e.target.value })} placeholder="@beautycareme.id" className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" />
                </div>
                <div>
                  <label className="font-semibold flex items-center gap-1.5 mb-1"><InstagramIcon className="h-3.5 w-3.5 text-[#E1306C]" /> Link Instagram</label>
                  <input value={settings.instagram_url || ''} onChange={(e) => setSettings({ ...settings, instagram_url: e.target.value })} placeholder="https://www.instagram.com/beautycareme.id" className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" />
                </div>
                <div>
                  <label className="font-semibold flex items-center gap-1.5 mb-1"><TikTokIcon className="h-3.5 w-3.5 text-[#29213A]" /> TikTok</label>
                  <input value={settings.tiktok_url || ''} onChange={(e) => setSettings({ ...settings, tiktok_url: e.target.value })} placeholder="https://www.tiktok.com/@beautycareme.id" className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" />
                </div>
                <div>
                  <label className="font-semibold flex items-center gap-1.5 mb-1"><FacebookIcon className="h-3.5 w-3.5 text-[#1877F2]" /> Facebook</label>
                  <input value={settings.facebook_url || ''} onChange={(e) => setSettings({ ...settings, facebook_url: e.target.value })} placeholder="https://www.facebook.com/beautycareme.id" className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" />
                </div>
                <div>
                  <label className="font-semibold flex items-center gap-1.5 mb-1"><YouTubeIcon className="h-3.5 w-3.5 text-[#FF0000]" /> YouTube</label>
                  <input value={settings.youtube_url || ''} onChange={(e) => setSettings({ ...settings, youtube_url: e.target.value })} placeholder="https://www.youtube.com/@beautycareme" className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" />
                </div>
                <div>
                  <label className="font-semibold flex items-center gap-1.5 mb-1"><ThreadsIcon className="h-3.5 w-3.5 text-[#29213A]" /> Threads</label>
                  <input value={settings.threads_url || ''} onChange={(e) => setSettings({ ...settings, threads_url: e.target.value })} placeholder="https://www.threads.net/@beautycareme.id" className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" />
                </div>
                <div>
                  <label className="font-semibold flex items-center gap-1.5 mb-1"><XSocialIcon className="h-3.5 w-3.5 text-[#29213A]" /> X (Twitter)</label>
                  <input value={settings.x_url || ''} onChange={(e) => setSettings({ ...settings, x_url: e.target.value })} placeholder="https://x.com/beautycareme" className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" />
                </div>
                <div>
                  <label className="font-semibold flex items-center gap-1.5 mb-1">Google Maps Lokasi</label>
                  <input value={settings.google_maps_url || ''} onChange={(e) => setSettings({ ...settings, google_maps_url: e.target.value })} placeholder="https://maps.app.goo.gl/..." className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" />
                </div>
              </div>
            </div>

            <button type="submit" className="rounded-full bg-[#E60073] px-5 py-2 text-xs font-semibold text-white cursor-pointer">Simpan Pengaturan</button>
          </form>

          <div className="rounded-2xl bg-white p-5 bcm-soft-border space-y-3">
            <h2 className="font-bold text-[#29213A] flex items-center gap-2"><Database className="h-4 w-4 text-[#7B2CBF]" /> Manajemen Database &amp; Demo</h2>
            <p className="text-xs text-[#594A6B]">Muat <strong>25 input data demo lengkap</strong> yang mencakup CRM, Stok, Booking, Kasir POS, Absensi, Gaji &amp; Komisi, Pengeluaran, Wedding Organizer, Vendor, Jurnal Neraca, dan CMS Website.</p>
            <div className="flex flex-wrap gap-2.5">
              <button type="button" onClick={() => void handleSeedDemo()} className="inline-flex items-center gap-1.5 rounded-full bg-[#7B2CBF] px-4 py-2 text-xs font-semibold text-white cursor-pointer">
                <Sparkles className="h-3.5 w-3.5" /> Muat 25 Data Demo Lengkap
              </button>
              <button type="button" onClick={() => void handleBackup()} className="inline-flex items-center gap-1.5 rounded-full border border-[#E6C5D5] bg-white px-4 py-2 text-xs font-semibold cursor-pointer hover:bg-[#FFF5FA]">
                <Download className="h-3.5 w-3.5" /> Backup Database JSON
              </button>
              <input
                ref={restoreInputRef}
                type="file"
                accept=".json,application/json"
                onChange={(e) => void handleSelectRestoreFile(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={restoreBusy}
                onClick={() => restoreInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E60073]/40 bg-[#FCE4EF]/60 px-4 py-2 text-xs font-semibold text-[#C2005B] hover:bg-[#FCE4EF] cursor-pointer disabled:opacity-60"
              >
                {restoreBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                Upload Database JSON
              </button>
              <button type="button" onClick={() => setConfirmReset(true)} className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 cursor-pointer">
                <RotateCcw className="h-3.5 w-3.5" /> Reset Operasional (Rp 0)
              </button>
            </div>
            <p className="text-[11px] text-[#594A6B]">
              Upload file backup <code className="font-mono-num">.json</code> (maks. 9 MB) untuk memulihkan data. Khusus Super Admin — akun login &amp; password Apps Script tetap aman dipertahankan.
            </p>
          </div>
        </div>
      )}

      {subTab === 'users' && (
        <div className="space-y-4">
          <form onSubmit={addUser} className="rounded-2xl bg-white p-4 bcm-soft-border grid grid-cols-2 sm:grid-cols-6 gap-2.5 text-xs">
            <input required placeholder="Username" value={newUser.username} onChange={(e) => setNewUser({ ...newUser, username: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
            <input required placeholder="Nama lengkap" value={newUser.full_name} onChange={(e) => setNewUser({ ...newUser, full_name: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
            <input type="email" placeholder="Email" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
            <select value={newUser.role_id} onChange={(e) => setNewUser({ ...newUser, role_id: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-2 py-2">
              {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
            <input required type="password" minLength={6} placeholder="Password min 6" value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
            <button type="submit" className="rounded-xl bg-[#E60073] text-white font-semibold py-2 cursor-pointer">+ Akun</button>
          </form>

          <div className="rounded-2xl bg-white bcm-soft-border overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FFF5FA] text-[#594A6B] border-b border-[#FCE4EF]">
                <tr><th className="px-4 py-2.5">Username</th><th className="px-4 py-2.5">Nama</th><th className="px-4 py-2.5">Jabatan (Role)</th><th className="px-4 py-2.5">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-[#FCE4EF]">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-2.5 font-mono-num font-semibold">{u.username}</td>
                    <td className="px-4 py-2.5">{u.full_name}</td>
                    <td className="px-4 py-2.5 text-[#7B2CBF] font-semibold">{u.role_id}</td>
                    <td className="px-4 py-2.5 text-emerald-700 font-semibold">{u.is_online ? 'Online' : 'Offline'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'logs' && (
        <div className="rounded-2xl bg-white bcm-soft-border overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#FFF5FA] text-[#594A6B] border-b border-[#FCE4EF]">
              <tr><th className="px-4 py-2.5">Waktu</th><th className="px-4 py-2.5">Pengguna</th><th className="px-4 py-2.5">Modul</th><th className="px-4 py-2.5">Aktivitas</th></tr>
            </thead>
            <tbody className="divide-y divide-[#FCE4EF]">
              {logs.length === 0 ? <tr><td colSpan={4} className="px-4 py-6 text-center text-slate-400">Belum ada log aktivitas.</td></tr> : logs.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2 whitespace-nowrap">{formatTanggalWaktuID(l.created_at)}</td>
                  <td className="px-4 py-2 font-semibold">{l.user_name} ({l.role_id})</td>
                  <td className="px-4 py-2 text-[#7B2CBF]">{l.module}</td>
                  <td className="px-4 py-2">{l.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'gas' && (
        <div className="space-y-4">
          {!gasStatus && (
            <div className="rounded-2xl bg-white p-8 bcm-soft-border text-center text-xs text-[#594A6B]">
              Memeriksa status keamanan Google Apps Script...
            </div>
          )}

          {/* First-run Password Setup */}
          {gasStatus && !gasStatus.configured && (
            <form onSubmit={handleGasSetup} className="max-w-lg mx-auto rounded-2xl bg-white p-6 bcm-soft-border bcm-card-shadow space-y-4">
              <div className="flex items-start gap-3">
                <div className="h-11 w-11 rounded-2xl bg-[#FCE4EF] text-[#E60073] flex items-center justify-center shrink-0">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-bold text-base text-[#29213A]">Atur Password Proteksi Google Apps Script</h2>
                  <p className="text-xs text-[#594A6B] mt-0.5">
                    Buat password khusus untuk mengunci akses lihat &amp; unduh file source code (<strong>Code.gs</strong>, <strong>index.html</strong>, panduan deploy). Password disimpan terenkripsi di server.
                  </p>
                </div>
              </div>
              <div className="space-y-2.5 text-xs">
                <div>
                  <label className="font-semibold block mb-1">Password Baru (min. 6 karakter)</label>
                  <input
                    required
                    type="password"
                    minLength={6}
                    value={gasSetupForm.password}
                    onChange={(e) => setGasSetupForm({ ...gasSetupForm, password: e.target.value })}
                    placeholder="Masukkan password proteksi"
                    className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Konfirmasi Password</label>
                  <input
                    required
                    type="password"
                    minLength={6}
                    value={gasSetupForm.confirmPassword}
                    onChange={(e) => setGasSetupForm({ ...gasSetupForm, confirmPassword: e.target.value })}
                    placeholder="Ulangi password proteksi"
                    className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={gasBusy}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[#E60073] py-2.5 text-xs font-bold text-white hover:bg-[#C20060] cursor-pointer disabled:opacity-60"
              >
                <Lock className="h-3.5 w-3.5" /> {gasBusy ? 'Menyimpan...' : 'Aktifkan Proteksi & Buka File'}
              </button>
            </form>
          )}

          {/* Locked Password Prompt */}
          {gasStatus && gasStatus.configured && !gasStatus.unlocked && (
            <form onSubmit={handleGasUnlock} className="max-w-md mx-auto rounded-2xl bg-white p-6 bcm-soft-border bcm-card-shadow space-y-4">
              <div className="flex flex-col items-center text-center gap-2">
                <div className="h-12 w-12 rounded-2xl bg-purple-50 text-[#7B2CBF] flex items-center justify-center">
                  <Lock className="h-6 w-6" />
                </div>
                <h2 className="font-bold text-base text-[#29213A]">Akses Google Apps Script Terkunci</h2>
                <p className="text-xs text-[#594A6B]">
                  Masukkan password proteksi untuk melihat, menyalin, atau mengunduh file deploy Google Apps Script.
                </p>
              </div>
              <div className="relative">
                <input
                  required
                  autoFocus
                  type={gasShowPwd ? 'text' : 'password'}
                  value={gasPwdInput}
                  onChange={(e) => setGasPwdInput(e.target.value)}
                  placeholder="Masukkan password proteksi..."
                  className="w-full rounded-xl border border-[#E6C5D5] pl-3.5 pr-10 py-2.5 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setGasShowPwd((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label="Tampilkan password"
                >
                  {gasShowPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <button
                type="submit"
                disabled={gasBusy}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[#7B2CBF] py-2.5 text-xs font-bold text-white hover:bg-[#6A23A8] cursor-pointer disabled:opacity-60"
              >
                <Unlock className="h-3.5 w-3.5" /> {gasBusy ? 'Memverifikasi...' : 'Buka Akses'}
              </button>
              <p className="text-[11px] text-center text-[#594A6B]">
                Sesi terbuka berlaku selama 15 menit dan otomatis tercatat di Log Aktivitas.
              </p>
            </form>
          )}

          {/* Unlocked File Export Panel */}
          {gasStatus && gasStatus.unlocked && (
            <>
              <div className="rounded-2xl bg-white p-5 bcm-soft-border space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Code2 className="h-5 w-5 text-[#E60073]" />
                    <h2 className="font-bold text-[#29213A]">File Siap Deploy: Google Apps Script + Google Sheets</h2>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      <Unlock className="h-3 w-3" /> Terbuka
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {gasStatus.canChangePassword && (
                      <button
                        type="button"
                        onClick={() => setGasChangeOpen(true)}
                        className="inline-flex items-center gap-1 rounded-full border border-[#E6C5D5] bg-white px-3 py-1.5 text-xs font-semibold text-[#29213A] hover:bg-pink-50 cursor-pointer"
                      >
                        <KeyRound className="h-3.5 w-3.5" /> Ganti Password
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleGasLock()}
                      className="inline-flex items-center gap-1 rounded-full bg-[#29213A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#3A2F52] cursor-pointer"
                    >
                      <Lock className="h-3.5 w-3.5" /> Kunci Kembali
                    </button>
                  </div>
                </div>
                <p className="text-xs text-[#594A6B]">
                  Salin atau unduh file <strong>Code.gs</strong> (40 sheet otomatis, autentikasi hash SHA-256 + garam, LockService, RBAC, jurnal debit-kredit) dan <strong>index.html</strong> lengkap untuk langsung dipasang sebagai Google Apps Script Web App.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {gasFiles.map((f) => (
                    <div key={f.name} className="rounded-xl bg-[#FFF8FB] border border-[#F6D5E5] p-3.5 flex flex-col justify-between gap-2">
                      <div>
                        <p className="font-mono-num text-sm font-bold text-[#E60073]">{f.name}</p>
                        <p className="text-[11px] text-[#594A6B]">{f.lines} baris · {(f.size / 1024).toFixed(1)} KB</p>
                      </div>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => void openGasFile(f.name)} className="flex-1 rounded-lg bg-[#7B2CBF] py-1.5 text-xs font-semibold text-white cursor-pointer">Lihat</button>
                        <button
                          type="button"
                          onClick={() => void downloadGasFile(f.name)}
                          className="flex-1 rounded-lg border border-[#E6C5D5] bg-white py-1.5 text-xs font-semibold cursor-pointer"
                        >
                          Unduh
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {selectedGas && (
                <div className="rounded-2xl bg-[#1E192B] text-pink-50 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="font-mono-num text-xs font-bold text-[#FF85B8]">{selectedGas.name}</p>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(selectedGas.content);
                        onNotify('success', `Isi ${selectedGas.name} disalin ke clipboard.`);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#E60073] px-3 py-1 text-xs font-semibold text-white cursor-pointer"
                    >
                      <Copy className="h-3 w-3" /> Salin Semua
                    </button>
                  </div>
                  <pre className="max-h-[420px] overflow-auto text-[11px] font-mono leading-relaxed whitespace-pre">
                    {selectedGas.content}
                  </pre>
                </div>
              )}
            </>
          )}

          {/* Change Password Modal */}
          {gasChangeOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#29213A]/50 p-4">
              <form onSubmit={handleGasChangePassword} className="w-full max-w-md rounded-2xl bg-white p-6 space-y-3.5 shadow-2xl bcm-soft-border text-xs">
                <div className="flex items-center justify-between border-b border-[#FCE4EF] pb-2.5">
                  <h3 className="font-bold text-base text-[#29213A]">Ganti Password Google Apps Script</h3>
                  <button type="button" onClick={() => setGasChangeOpen(false)} className="text-slate-400 cursor-pointer">
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Password Lama</label>
                  <input
                    required
                    type="password"
                    value={gasChangeForm.currentPassword}
                    onChange={(e) => setGasChangeForm({ ...gasChangeForm, currentPassword: e.target.value })}
                    className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Password Baru (min. 6 karakter)</label>
                  <input
                    required
                    type="password"
                    minLength={6}
                    value={gasChangeForm.newPassword}
                    onChange={(e) => setGasChangeForm({ ...gasChangeForm, newPassword: e.target.value })}
                    className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Konfirmasi Password Baru</label>
                  <input
                    required
                    type="password"
                    minLength={6}
                    value={gasChangeForm.confirmPassword}
                    onChange={(e) => setGasChangeForm({ ...gasChangeForm, confirmPassword: e.target.value })}
                    className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button type="button" onClick={() => setGasChangeOpen(false)} className="rounded-full border border-slate-200 px-4 py-2 font-semibold cursor-pointer">Batal</button>
                  <button type="submit" disabled={gasBusy} className="rounded-full bg-[#E60073] px-5 py-2 font-bold text-white cursor-pointer disabled:opacity-60">
                    {gasBusy ? 'Menyimpan...' : 'Simpan Password'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {pendingRestore && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#29213A]">Pulihkan Database dari File JSON?</h3>
                <p className="text-xs text-[#594A6B] mt-0.5">
                  File: <strong className="text-[#29213A]">{pendingRestore.filename}</strong> ({pendingRestore.sizeKb} KB)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                disabled={restoreBusy}
                className="text-slate-400 hover:text-[#29213A] cursor-pointer"
                aria-label="Tutup"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              {pendingRestore.summary.map((item) => (
                <div key={item.label} className="rounded-xl bg-[#FFF8FB] border border-[#FCE4EF] px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-[#594A6B] truncate">{item.label}</span>
                  <span className="font-mono-num font-bold text-[#29213A]">{item.count}</span>
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-[11px] text-amber-900 leading-relaxed">
              Seluruh data operasional saat ini akan diganti dengan isi file backup tersebut (salinan cadangan otomatis disimpan di server sebelum pemulihan). <strong>Akun login &amp; password proteksi Google Apps Script tetap aman dipertahankan.</strong>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={restoreBusy}
                onClick={() => setPendingRestore(null)}
                className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-[#29213A] cursor-pointer disabled:opacity-60"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={restoreBusy}
                onClick={() => void handleConfirmRestore()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#E60073] px-5 py-2 text-xs font-bold text-white hover:bg-[#C20060] cursor-pointer disabled:opacity-60"
              >
                {restoreBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                {restoreBusy ? 'Memulihkan...' : 'Pulihkan Database'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={confirmReset}
        title="Reset Data Operasional?"
        message="Seluruh transaksi, booking, pengeluaran, jurnal, dan data demo akan dihapus bersih kembali ke Rp 0. Akun admin dan master katalog tetap aman."
        confirmLabel="Ya, Reset"
        onConfirm={() => void handleReset()}
        onCancel={() => setConfirmReset(false)}
      />
    </div>
  );
}
