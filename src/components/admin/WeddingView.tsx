import { useEffect, useState, type FormEvent } from 'react';
import { CalendarHeart, CheckSquare, Pencil, Plus, Trash2, Wallet, X } from 'lucide-react';
import type {
  EmployeeRecord,
  VendorBookingRecord,
  VendorRecord,
  WeddingBookingRecord,
  WeddingExpenseRecord,
  WeddingPackageRecord,
  WeddingProjectRecord,
  WeddingTaskRecord,
  WeddingTimelineRecord,
} from '../../types';
import { apiFetch } from '../../lib/api';
import { formatRupiah, formatTanggalID, safeImageUrl } from '../../utils/format';
import { ConfirmModal } from '../ConfirmModal';
import { ImageUploadField } from '../ImageUploadField';

interface WeddingOverviewPayload {
  packages: WeddingPackageRecord[];
  bookings: WeddingBookingRecord[];
  projects: WeddingProjectRecord[];
  timeline: WeddingTimelineRecord[];
  tasks: WeddingTaskRecord[];
  vendors: VendorRecord[];
  vendorBookings: VendorBookingRecord[];
  weddingExpenses: WeddingExpenseRecord[];
  employees: EmployeeRecord[];
}

const EMPTY_PKG: Omit<WeddingPackageRecord, 'id' | 'created_at' | 'updated_at'> = {
  name: '',
  category: 'Gold Package',
  price: 25000000,
  guest_count: 300,
  description: '',
  photo_url: '',
  decoration: '',
  catering: '',
  documentation: '',
  makeup: '',
  attire: '',
  mc: '',
  entertainment: '',
  venue: '',
  bonus: '',
  included_service_ids: [],
  featured: false,
  status: 'Aktif',
};

export function WeddingView({
  onNotify,
  onChanged,
  onWebsiteUpdated,
}: {
  onNotify: (type: 'success' | 'error' | 'warning', message: string) => void;
  onChanged: () => void;
  onWebsiteUpdated?: () => void;
}) {
  const [data, setData] = useState<WeddingOverviewPayload | null>(null);
  const [tab, setTab] = useState<'bookings' | 'projects' | 'packages' | 'vendors' | 'budget'>('bookings');
  const [payTarget, setPayTarget] = useState<WeddingBookingRecord | null>(null);
  const [payAmount, setPayAmount] = useState(0);
  const [payNotes, setPayNotes] = useState('Pembayaran DP / Cicilan');
  const [newBooking, setNewBooking] = useState({ groom_name: '', bride_name: '', phone: '', event_date: '', event_location: '', package_id: '' });
  const [newTask, setNewTask] = useState({ project_id: '', title: '', assignee_id: '', deadline: '', priority: 'Sedang' });
  const [newVendor, setNewVendor] = useState({ name: '', category: 'Catering', contact_person: '', phone: '', base_price: 0 });
  const [vendorAssign, setVendorAssign] = useState({ project_id: '', vendor_id: '', cost: 0, paid_amount: 0 });
  const [expenseForm, setExpenseForm] = useState({ project_id: '', category: 'Operasional Event', description: '', planned_amount: 0, actual_amount: 0 });
  const [pkgModalOpen, setPkgModalOpen] = useState(false);
  const [editingPkgId, setEditingPkgId] = useState<string | null>(null);
  const [pkgForm, setPkgForm] = useState<Omit<WeddingPackageRecord, 'id' | 'created_at' | 'updated_at'>>(EMPTY_PKG);
  const [deletePkgTarget, setDeletePkgTarget] = useState<WeddingPackageRecord | null>(null);

  const load = async () => {
    try {
      const res = await apiFetch<WeddingOverviewPayload>('/api/wedding/overview');
      setData(res);
      if (res.packages[0] && !newBooking.package_id) {
        setNewBooking((p) => ({ ...p, package_id: res.packages[0].id }));
      }
      if (res.projects[0] && !newTask.project_id) {
        setNewTask((p) => ({ ...p, project_id: res.projects[0].id }));
        setVendorAssign((p) => ({ ...p, project_id: res.projects[0].id }));
        setExpenseForm((p) => ({ ...p, project_id: res.projects[0].id }));
      }
      if (res.vendors[0] && !vendorAssign.vendor_id) {
        setVendorAssign((p) => ({ ...p, vendor_id: res.vendors[0].id, cost: res.vendors[0].base_price }));
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memuat data Wedding Organizer.');
    }
  };

  useEffect(() => { void load(); }, []);

  if (!data) {
    return <p className="text-sm text-[#594A6B] py-8">Memuat modul Wedding Organizer...</p>;
  }

  const createBooking = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/wedding/bookings', { method: 'POST', body: JSON.stringify(newBooking) });
      setNewBooking({ groom_name: '', bride_name: '', phone: '', event_date: '', event_location: '', package_id: data.packages[0]?.id || '' });
      onNotify('success', 'Booking wedding berhasil ditambahkan.');
      void load();
      onChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal membuat booking wedding.');
    }
  };

  const recordPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    try {
      await apiFetch(`/api/wedding/bookings/${payTarget.id}/payment`, {
        method: 'POST',
        body: JSON.stringify({ amount: payAmount, account_id: 'ACC-BCA', notes: payNotes }),
      });
      onNotify('success', 'Pembayaran wedding tercatat di jurnal & proyek otomatis dibuat.');
      setPayTarget(null);
      setPayAmount(0);
      void load();
      onChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mencatat pembayaran.');
    }
  };

  const updateWeddingStatus = async (id: string, status: WeddingBookingRecord['status']) => {
    await apiFetch(`/api/wedding/bookings/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
    onNotify('success', `Status wedding diubah menjadi ${status}.`);
    void load();
    onChanged();
  };

  const toggleTimeline = async (tl: WeddingTimelineRecord) => {
    const nextStatus = tl.status === 'Selesai' ? 'Belum' : tl.status === 'Proses' ? 'Selesai' : 'Proses';
    await apiFetch(`/api/wedding/timeline/${tl.id}`, { method: 'PATCH', body: JSON.stringify({ status: nextStatus }) });
    void load();
  };

  const toggleTask = async (t: WeddingTaskRecord) => {
    const nextStatus = t.status === 'Selesai' ? 'Belum' : 'Selesai';
    await apiFetch(`/api/wedding/tasks/${t.id}`, { method: 'PATCH', body: JSON.stringify({ status: nextStatus }) });
    void load();
  };

  const addTask = async (e: FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/wedding/tasks', { method: 'POST', body: JSON.stringify(newTask) });
    setNewTask({ ...newTask, title: '' });
    onNotify('success', 'Tugas proyek ditambahkan.');
    void load();
  };

  const addVendor = async (e: FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/wedding/vendors', { method: 'POST', body: JSON.stringify(newVendor) });
    setNewVendor({ name: '', category: 'Catering', contact_person: '', phone: '', base_price: 0 });
    onNotify('success', 'Vendor berhasil ditambahkan.');
    void load();
  };

  const bookVendor = async (e: FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/wedding/vendor-bookings', { method: 'POST', body: JSON.stringify({ ...vendorAssign, account_id: 'ACC-BCA' }) });
    onNotify('success', 'Vendor berhasil dipesan untuk proyek.');
    void load();
    onChanged();
  };

  const addExpense = async (e: FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/wedding/expenses', { method: 'POST', body: JSON.stringify({ ...expenseForm, payment_account_id: 'ACC-BCA' }) });
    setExpenseForm({ ...expenseForm, description: '', planned_amount: 0, actual_amount: 0 });
    onNotify('success', 'Biaya wedding dicatat & masuk jurnal.');
    void load();
    onChanged();
  };

  const openCreatePackage = () => {
    setEditingPkgId(null);
    setPkgForm(EMPTY_PKG);
    setPkgModalOpen(true);
  };

  const openEditPackage = (pkg: WeddingPackageRecord) => {
    setEditingPkgId(pkg.id);
    setPkgForm({
      name: pkg.name,
      category: pkg.category,
      price: pkg.price,
      guest_count: pkg.guest_count,
      description: pkg.description,
      photo_url: pkg.photo_url || '',
      decoration: pkg.decoration,
      catering: pkg.catering,
      documentation: pkg.documentation,
      makeup: pkg.makeup,
      attire: pkg.attire,
      mc: pkg.mc,
      entertainment: pkg.entertainment,
      venue: pkg.venue,
      bonus: pkg.bonus,
      included_service_ids: pkg.included_service_ids || [],
      featured: Boolean(pkg.featured),
      status: pkg.status || 'Aktif',
    });
    setPkgModalOpen(true);
  };

  const savePackage = async (e: FormEvent) => {
    e.preventDefault();
    try {
      if (editingPkgId) {
        await apiFetch(`/api/wedding/packages/${editingPkgId}`, { method: 'PUT', body: JSON.stringify(pkgForm) });
        onNotify('success', 'Paket & foto wedding berhasil diperbarui.');
      } else {
        await apiFetch('/api/wedding/packages', { method: 'POST', body: JSON.stringify(pkgForm) });
        onNotify('success', 'Paket wedding baru berhasil ditambahkan.');
      }
      setPkgModalOpen(false);
      void load();
      onChanged();
      onWebsiteUpdated?.();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan paket wedding.');
    }
  };

  const confirmDeletePackage = async () => {
    if (!deletePkgTarget) return;
    try {
      await apiFetch(`/api/wedding/packages/${deletePkgTarget.id}`, { method: 'DELETE' });
      setDeletePkgTarget(null);
      onNotify('success', 'Paket wedding berhasil dihapus.');
      void load();
      onChanged();
      onWebsiteUpdated?.();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus paket wedding.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#29213A]">Wedding Organizer</h1>
          <p className="text-xs text-[#594A6B]">Terintegrasi dengan jadwal MUA, perawatan prewedding salon, CRM, dan akuntansi.</p>
        </div>
        <div className="flex flex-wrap gap-1 bg-white p-1 rounded-xl bcm-soft-border">
          {([
            ['bookings', 'Booking & Pembayaran'],
            ['projects', 'Proyek & Timeline'],
            ['packages', 'Master Paket'],
            ['vendors', 'Vendor'],
            ['budget', 'Anggaran'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                tab === id ? 'bg-[#7B2CBF] text-white' : 'text-[#29213A]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'bookings' && (
        <>
          <form onSubmit={createBooking} className="rounded-2xl bg-white p-4 bcm-soft-border grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-7 gap-2.5 text-xs">
            <input required placeholder="Nama pengantin wanita" value={newBooking.bride_name} onChange={(e) => setNewBooking({ ...newBooking, bride_name: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
            <input required placeholder="Nama pengantin pria" value={newBooking.groom_name} onChange={(e) => setNewBooking({ ...newBooking, groom_name: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
            <input required placeholder="No. HP" value={newBooking.phone} onChange={(e) => setNewBooking({ ...newBooking, phone: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
            <input required type="date" value={newBooking.event_date} onChange={(e) => setNewBooking({ ...newBooking, event_date: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
            <input placeholder="Lokasi / Gedung" value={newBooking.event_location} onChange={(e) => setNewBooking({ ...newBooking, event_location: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
            <select value={newBooking.package_id} onChange={(e) => setNewBooking({ ...newBooking, package_id: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-2 py-2">
              {data.packages.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <button type="submit" className="rounded-xl bg-[#7B2CBF] text-white font-semibold py-2 cursor-pointer">+ Booking WO</button>
          </form>

          <div className="rounded-2xl bg-white bcm-soft-border overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#FFF5FA] text-xs font-semibold text-[#594A6B] border-b border-[#FCE4EF]">
                <tr>
                  <th className="px-4 py-3">Kode / Pasangan</th>
                  <th className="px-4 py-3">Paket &amp; Acara</th>
                  <th className="px-4 py-3 text-right">Kontrak</th>
                  <th className="px-4 py-3 text-right">Terbayar</th>
                  <th className="px-4 py-3 text-right">Piutang</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Pembayaran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FCE4EF]">
                {data.bookings.length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-400">Belum ada booking wedding organizer.</td></tr>
                ) : data.bookings.map((w) => (
                  <tr key={w.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#29213A]">{w.bride_name} &amp; {w.groom_name}</p>
                      <p className="text-[11px] font-mono-num text-[#7B2CBF]">{w.booking_number} · {w.phone}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-semibold">{w.package_name}</p>
                      <p className="text-[#594A6B]">{formatTanggalID(w.event_date)} · {w.event_location}</p>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-xs font-semibold">{formatRupiah(w.contract_value)}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-xs text-emerald-700 font-semibold">{formatRupiah(w.paid_amount)}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-xs text-[#E60073] font-semibold">{formatRupiah(Math.max(0, w.contract_value - w.paid_amount))}</td>
                    <td className="px-4 py-3">
                      <select
                        value={w.status}
                        onChange={(e) => void updateWeddingStatus(w.id, e.target.value as WeddingBookingRecord['status'])}
                        className="rounded-lg border border-[#E6C5D5] px-2 py-1 text-xs"
                      >
                        {['Prospek', 'Konsultasi', 'Penawaran', 'Menunggu DP', 'Booking dikonfirmasi', 'Persiapan', 'Pelaksanaan', 'Selesai', 'Dibatalkan'].map((st) => (
                          <option key={st}>{st}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setPayTarget(w);
                          setPayAmount(Math.max(0, w.contract_value - w.paid_amount));
                        }}
                        className="inline-flex items-center gap-1 rounded-full bg-[#7B2CBF] px-3 py-1 text-xs font-semibold text-white cursor-pointer"
                      >
                        <Wallet className="h-3 w-3" /> Bayar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'projects' && (
        <div className="space-y-4">
          {data.projects.length === 0 ? (
            <div className="rounded-2xl bg-white p-10 text-center text-slate-400 bcm-soft-border">
              Proyek otomatis dibuat saat booking wedding dikonfirmasi atau menerima pembayaran DP.
            </div>
          ) : data.projects.map((prj) => {
            const tls = data.timeline.filter((t) => t.project_id === prj.id);
            const tasks = data.tasks.filter((t) => t.project_id === prj.id);
            return (
              <div key={prj.id} className="rounded-2xl bg-white p-5 bcm-soft-border bcm-card-shadow space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#FCE4EF] pb-3">
                  <div>
                    <p className="text-xs font-mono-num text-[#7B2CBF]">{prj.id} · {formatTanggalID(prj.event_date)}</p>
                    <h3 className="text-lg font-bold text-[#29213A]">{prj.project_name}</h3>
                    <p className="text-xs text-[#594A6B]">{prj.location} · Koordinator: {prj.coordinator_name}</p>
                  </div>
                  <div className="text-right min-w-[140px]">
                    <p className="text-xs text-[#594A6B]">Progress: <strong className="text-[#7B2CBF] tabular-nums">{prj.progress}%</strong></p>
                    <div className="mt-1 h-2 w-36 rounded-full bg-[#FCE4EF] overflow-hidden">
                      <div className="h-full bg-[#7B2CBF] rounded-full transition-all" style={{ width: `${prj.progress}%` }} />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <div>
                    <h4 className="text-xs font-bold text-[#29213A] mb-2 flex items-center gap-1.5">
                      <CalendarHeart className="h-3.5 w-3.5 text-[#E60073]" /> Timeline Persiapan
                    </h4>
                    <div className="space-y-1.5">
                      {tls.map((tl) => (
                        <button
                          key={tl.id}
                          type="button"
                          onClick={() => void toggleTimeline(tl)}
                          className="w-full flex items-center justify-between rounded-lg bg-[#FFF8FB] px-3 py-2 text-xs hover:bg-[#FCE4EF]/60 cursor-pointer"
                        >
                          <span className={tl.status === 'Selesai' ? 'line-through text-slate-400' : 'font-medium'}>{tl.stage}</span>
                          <span className={`font-semibold ${tl.status === 'Selesai' ? 'text-emerald-600' : tl.status === 'Proses' ? 'text-[#7B2CBF]' : 'text-slate-400'}`}>
                            {tl.status}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h4 className="text-xs font-bold text-[#29213A] mb-2 flex items-center gap-1.5">
                      <CheckSquare className="h-3.5 w-3.5 text-[#7B2CBF]" /> Checklist Tugas
                    </h4>
                    <div className="space-y-1.5 mb-3">
                      {tasks.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => void toggleTask(t)}
                          className="w-full flex items-center justify-between rounded-lg bg-[#FFF8FB] px-3 py-2 text-xs hover:bg-purple-50 cursor-pointer text-left"
                        >
                          <div>
                            <p className={t.status === 'Selesai' ? 'line-through text-slate-400' : 'font-semibold'}>{t.title}</p>
                            <p className="text-[10px] text-[#594A6B]">{t.assignee_name || 'Tim WO'} · {t.deadline}</p>
                          </div>
                          <span className="font-semibold text-[#7B2CBF]">{t.status}</span>
                        </button>
                      ))}
                    </div>
                    <form onSubmit={addTask} className="flex gap-2">
                      <input
                        required
                        placeholder="Tambah tugas baru..."
                        value={newTask.title}
                        onChange={(e) => setNewTask({ ...newTask, project_id: prj.id, title: e.target.value })}
                        className="flex-1 rounded-xl border border-[#E6C5D5] px-3 py-1.5 text-xs"
                      />
                      <button type="submit" className="rounded-xl bg-[#7B2CBF] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer">
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'packages' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#594A6B]">Kelola foto, harga, dan rincian paket wedding yang tampil di website publik.</p>
            <button
              type="button"
              onClick={openCreatePackage}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#7B2CBF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#61209B] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Paket Wedding
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {data.packages.map((p) => {
              const photo = safeImageUrl(p.photo_url);
              return (
                <div key={p.id} className="rounded-2xl bg-white overflow-hidden bcm-soft-border flex flex-col justify-between text-xs">
                  <div>
                    <div className="aspect-[16/10] w-full overflow-hidden bg-[#FCE4EF]">
                      {photo && <img src={photo} alt={p.name} referrerPolicy="no-referrer" className="h-full w-full object-cover" />}
                    </div>
                    <div className="p-4 space-y-1.5">
                      <p className="font-mono-num text-[#7B2CBF]">{p.id}</p>
                      <h3 className="text-base font-bold text-[#29213A]">{p.name}</h3>
                      <p className="text-base font-bold text-[#E60073] tabular-nums">{formatRupiah(p.price)}</p>
                      <p className="text-[#594A6B]">{p.guest_count} tamu · {p.category}</p>
                      <p className="text-[#29213A]"><strong>Makeup:</strong> {p.makeup || '-'}</p>
                      <p className="text-[#29213A]"><strong>Dekorasi:</strong> {p.decoration || '-'}</p>
                      <p className="text-[#D4A64A] font-medium">Bonus: {p.bonus || '-'}</p>
                    </div>
                  </div>
                  <div className="px-4 pb-4 flex items-center justify-end gap-2">
                    <button type="button" onClick={() => openEditPackage(p)} className="inline-flex items-center gap-1 rounded-lg bg-[#FCE4EF]/70 px-3 py-1.5 font-semibold text-[#7B2CBF] hover:bg-[#FCE4EF] cursor-pointer">
                      <Pencil className="h-3 w-3" /> Edit
                    </button>
                    <button type="button" onClick={() => setDeletePkgTarget(p)} className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-3 py-1.5 font-semibold text-rose-600 hover:bg-rose-100 cursor-pointer">
                      <Trash2 className="h-3 w-3" /> Hapus
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'vendors' && (
        <div className="space-y-4">
          <form onSubmit={addVendor} className="rounded-2xl bg-white p-4 bcm-soft-border grid grid-cols-2 sm:grid-cols-6 gap-2.5 text-xs">
            <input required placeholder="Nama vendor" value={newVendor.name} onChange={(e) => setNewVendor({ ...newVendor, name: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
            <select value={newVendor.category} onChange={(e) => setNewVendor({ ...newVendor, category: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-2 py-2">
              {['Catering', 'Dekorasi', 'Fotografer', 'Videografer', 'Gedung', 'Sound System', 'MC', 'Hiburan', 'Busana'].map((c) => <option key={c}>{c}</option>)}
            </select>
            <input placeholder="PIC / Kontak" value={newVendor.contact_person} onChange={(e) => setNewVendor({ ...newVendor, contact_person: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
            <input placeholder="No. HP" value={newVendor.phone} onChange={(e) => setNewVendor({ ...newVendor, phone: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
            <input type="number" placeholder="Harga kerja sama" value={newVendor.base_price || ''} onChange={(e) => setNewVendor({ ...newVendor, base_price: Number(e.target.value) })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
            <button type="submit" className="rounded-xl bg-[#7B2CBF] text-white font-semibold py-2 cursor-pointer">+ Vendor</button>
          </form>

          {data.projects.length > 0 && (
            <form onSubmit={bookVendor} className="rounded-2xl bg-[#FCE4EF]/40 p-4 bcm-soft-border grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
              <select value={vendorAssign.project_id} onChange={(e) => setVendorAssign({ ...vendorAssign, project_id: e.target.value })} className="rounded-xl border border-[#E6C5D5] bg-white px-2 py-2">
                {data.projects.map((p) => <option key={p.id} value={p.id}>{p.project_name}</option>)}
              </select>
              <select value={vendorAssign.vendor_id} onChange={(e) => setVendorAssign({ ...vendorAssign, vendor_id: e.target.value })} className="rounded-xl border border-[#E6C5D5] bg-white px-2 py-2">
                {data.vendors.map((v) => <option key={v.id} value={v.id}>{v.name} ({v.category})</option>)}
              </select>
              <input type="number" placeholder="Biaya vendor" value={vendorAssign.cost || ''} onChange={(e) => setVendorAssign({ ...vendorAssign, cost: Number(e.target.value) })} className="rounded-xl border border-[#E6C5D5] bg-white px-3 py-2" />
              <input type="number" placeholder="Sudah dibayar" value={vendorAssign.paid_amount || ''} onChange={(e) => setVendorAssign({ ...vendorAssign, paid_amount: Number(e.target.value) })} className="rounded-xl border border-[#E6C5D5] bg-white px-3 py-2" />
              <button type="submit" className="rounded-xl bg-[#E60073] text-white font-semibold py-2 cursor-pointer">Pesan Vendor</button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {data.vendors.map((v) => (
              <div key={v.id} className="rounded-2xl bg-white p-4 bcm-soft-border text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="font-semibold text-[#7B2CBF]">{v.category}</span>
                  <span className="font-mono-num text-[#594A6B]">{v.id}</span>
                </div>
                <p className="text-sm font-bold text-[#29213A]">{v.name}</p>
                <p className="text-[#594A6B]">{v.contact_person} · {v.phone}</p>
                <p className="font-bold text-[#E60073] tabular-nums">{formatRupiah(v.base_price)}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'budget' && (
        <div className="space-y-4">
          {data.projects.length > 0 && (
            <form onSubmit={addExpense} className="rounded-2xl bg-white p-4 bcm-soft-border grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
              <select value={expenseForm.project_id} onChange={(e) => setExpenseForm({ ...expenseForm, project_id: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-2 py-2">
                {data.projects.map((p) => <option key={p.id} value={p.id}>{p.project_name}</option>)}
              </select>
              <input required placeholder="Deskripsi biaya event" value={expenseForm.description} onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
              <input type="number" placeholder="Anggaran awal" value={expenseForm.planned_amount || ''} onChange={(e) => setExpenseForm({ ...expenseForm, planned_amount: Number(e.target.value) })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
              <input type="number" placeholder="Realisasi biaya" value={expenseForm.actual_amount || ''} onChange={(e) => setExpenseForm({ ...expenseForm, actual_amount: Number(e.target.value) })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
              <button type="submit" className="rounded-xl bg-[#7B2CBF] text-white font-semibold py-2 cursor-pointer">+ Catat Biaya</button>
            </form>
          )}
          <div className="rounded-2xl bg-white bcm-soft-border overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#FFF5FA] text-xs font-semibold text-[#594A6B] border-b border-[#FCE4EF]">
                <tr><th className="px-4 py-3">Proyek</th><th className="px-4 py-3 text-right">Nilai Kontrak</th><th className="px-4 py-3 text-right">Biaya Vendor</th><th className="px-4 py-3 text-right">Biaya Lain</th><th className="px-4 py-3 text-right">Estimasi Laba</th></tr>
              </thead>
              <tbody className="divide-y divide-[#FCE4EF]">
                {data.projects.length === 0 ? <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">Belum ada proyek wedding aktif.</td></tr> : data.projects.map((p) => {
                  const vendorCost = data.vendorBookings.filter((v) => v.project_id === p.id).reduce((s, v) => s + v.cost, 0);
                  const otherCost = data.weddingExpenses.filter((e) => e.project_id === p.id).reduce((s, e) => s + e.actual_amount, 0);
                  const profit = p.contract_value - vendorCost - otherCost;
                  return (
                    <tr key={p.id}>
                      <td className="px-4 py-3 font-semibold">{p.project_name}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-xs">{formatRupiah(p.contract_value)}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-xs">{formatRupiah(vendorCost)}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-xs">{formatRupiah(otherCost)}</td>
                      <td className={`px-4 py-3 text-right tabular-nums font-bold ${profit < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>{formatRupiah(profit)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {payTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#29213A]/45 p-4">
          <form onSubmit={recordPayment} className="w-full max-w-md rounded-2xl bg-white p-6 space-y-3 bcm-soft-border shadow-2xl">
            <h3 className="font-bold text-lg text-[#29213A]">Pembayaran Wedding</h3>
            <p className="text-xs text-[#594A6B]">{payTarget.bride_name} &amp; {payTarget.groom_name} · Sisa tagihan: <strong>{formatRupiah(Math.max(0, payTarget.contract_value - payTarget.paid_amount))}</strong></p>
            <input type="number" required min={1} value={payAmount} onChange={(e) => setPayAmount(Number(e.target.value))} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2 text-sm font-bold" placeholder="Nominal pembayaran" />
            <input value={payNotes} onChange={(e) => setPayNotes(e.target.value)} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2 text-sm" placeholder="Keterangan (DP / Cicilan / Pelunasan)" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPayTarget(null)} className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold cursor-pointer">Batal</button>
              <button type="submit" className="rounded-full bg-[#7B2CBF] px-5 py-2 text-xs font-semibold text-white cursor-pointer">Simpan Pembayaran</button>
            </div>
          </form>
        </div>
      )}

      {pkgModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#29213A]/45 p-4 overflow-y-auto">
          <form onSubmit={savePackage} className="w-full max-w-2xl rounded-2xl bg-white p-6 space-y-3 bcm-soft-border shadow-2xl my-8">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg text-[#29213A]">{editingPkgId ? 'Edit Paket Wedding' : 'Tambah Paket Wedding'}</h3>
              <button type="button" onClick={() => setPkgModalOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            <ImageUploadField
              label="Foto Paket Wedding"
              value={pkgForm.photo_url}
              onChange={(url) => setPkgForm({ ...pkgForm, photo_url: url })}
              onError={(msg) => onNotify('error', msg)}
              aspect="wide"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div><label className="font-semibold block mb-1">Nama Paket</label><input required value={pkgForm.name} onChange={(e) => setPkgForm({ ...pkgForm, name: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div><label className="font-semibold block mb-1">Kategori</label><input value={pkgForm.category} onChange={(e) => setPkgForm({ ...pkgForm, category: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div><label className="font-semibold block mb-1">Harga Paket (Rp)</label><input type="number" required value={pkgForm.price} onChange={(e) => setPkgForm({ ...pkgForm, price: Number(e.target.value) })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div><label className="font-semibold block mb-1">Jumlah Tamu</label><input type="number" value={pkgForm.guest_count} onChange={(e) => setPkgForm({ ...pkgForm, guest_count: Number(e.target.value) })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div className="sm:col-span-2"><label className="font-semibold block mb-1">Deskripsi</label><textarea rows={2} value={pkgForm.description} onChange={(e) => setPkgForm({ ...pkgForm, description: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div><label className="font-semibold block mb-1">Dekorasi</label><input value={pkgForm.decoration} onChange={(e) => setPkgForm({ ...pkgForm, decoration: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div><label className="font-semibold block mb-1">Catering</label><input value={pkgForm.catering} onChange={(e) => setPkgForm({ ...pkgForm, catering: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div><label className="font-semibold block mb-1">Makeup &amp; Hairdo</label><input value={pkgForm.makeup} onChange={(e) => setPkgForm({ ...pkgForm, makeup: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div><label className="font-semibold block mb-1">Dokumentasi</label><input value={pkgForm.documentation} onChange={(e) => setPkgForm({ ...pkgForm, documentation: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div><label className="font-semibold block mb-1">Busana / Attire</label><input value={pkgForm.attire} onChange={(e) => setPkgForm({ ...pkgForm, attire: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div><label className="font-semibold block mb-1">Venue</label><input value={pkgForm.venue} onChange={(e) => setPkgForm({ ...pkgForm, venue: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div><label className="font-semibold block mb-1">MC</label><input value={pkgForm.mc} onChange={(e) => setPkgForm({ ...pkgForm, mc: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div><label className="font-semibold block mb-1">Entertainment</label><input value={pkgForm.entertainment} onChange={(e) => setPkgForm({ ...pkgForm, entertainment: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div className="sm:col-span-2"><label className="font-semibold block mb-1">Bonus</label><input value={pkgForm.bonus} onChange={(e) => setPkgForm({ ...pkgForm, bonus: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPkgModalOpen(false)} className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold cursor-pointer">Batal</button>
              <button type="submit" className="rounded-full bg-[#7B2CBF] px-5 py-2 text-xs font-semibold text-white cursor-pointer">Simpan Paket</button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deletePkgTarget)}
        title="Hapus Paket Wedding?"
        message={`Paket "${deletePkgTarget?.name}" akan dihapus dari katalog dan website publik.`}
        confirmLabel="Ya, Hapus"
        onConfirm={() => void confirmDeletePackage()}
        onCancel={() => setDeletePkgTarget(null)}
      />
    </div>
  );
}
