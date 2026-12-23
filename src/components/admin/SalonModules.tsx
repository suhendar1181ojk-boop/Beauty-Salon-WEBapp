import { useEffect, useState, type FormEvent } from 'react';
import { Download, Pencil, Plus, Trash2, Ban, X } from 'lucide-react';
import type {
  AttendanceRecord,
  CustomerRecord,
  EmployeeRecord,
  ProductRecord,
  SalonBookingRecord,
  ServiceRecipeRecord,
  ServiceRecord,
  SettingsRecord,
  StockMovementRecord,
  SupplierRecord,
  TransactionRecord,
} from '../../types';
import { apiFetch } from '../../lib/api';
import { exportToCsv, formatRupiah, formatTanggalID, formatTanggalWaktuID, getJakartaNowParts, safeImageUrl } from '../../utils/format';
import { ConfirmModal } from '../ConfirmModal';
import { ImageUploadField } from '../ImageUploadField';
import { PayrollView } from './PayrollView';

interface CommonProps {
  onNotify: (type: 'success' | 'error' | 'warning', message: string) => void;
  onChanged: () => void;
  onWebsiteUpdated?: () => void;
  settings?: SettingsRecord;
}

/* =================== BOOKINGS =================== */
export function BookingsView({ onNotify, onChanged }: CommonProps) {
  const [bookings, setBookings] = useState<SalonBookingRecord[]>([]);
  const [filterStatus, setFilterStatus] = useState('Semua');
  const [search, setSearch] = useState('');

  const load = async () => {
    try {
      setBookings(await apiFetch<SalonBookingRecord[]>('/api/bookings'));
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memuat booking.');
    }
  };

  useEffect(() => { void load(); }, []);

  const updateStatus = async (id: string, status: SalonBookingRecord['status']) => {
    try {
      await apiFetch(`/api/bookings/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
      onNotify('success', `Status booking diubah menjadi "${status}".`);
      void load();
      onChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memperbarui status.');
    }
  };

  const rows = bookings.filter((b) => {
    if (filterStatus !== 'Semua' && b.status !== filterStatus) return false;
    if (search && !`${b.booking_number} ${b.customer_name} ${b.service_name}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const statuses: SalonBookingRecord['status'][] = [
    'Menunggu konfirmasi',
    'Dikonfirmasi',
    'Menunggu pembayaran',
    'Sudah dibayar',
    'Sedang dilayani',
    'Selesai',
    'Dibatalkan',
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#29213A]">Booking Online Salon</h1>
          <p className="text-xs text-[#594A6B]">Terintegrasi otomatis dengan jadwal bridal makeup dari Wedding Organizer.</p>
        </div>
        <button
          type="button"
          onClick={() => exportToCsv('booking-salon.csv', rows as unknown as Record<string, unknown>[])}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#E6C5D5] bg-white px-4 py-2 text-xs font-semibold cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" /> Ekspor CSV
        </button>
      </div>

      <div className="flex flex-wrap gap-2.5 bg-white p-3.5 rounded-2xl bcm-soft-border">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari kode, nama pelanggan, atau layanan..."
          className="flex-1 min-w-[200px] rounded-xl border border-[#E6C5D5] px-3 py-1.5 text-sm"
        />
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="rounded-xl border border-[#E6C5D5] px-3 py-1.5 text-sm"
        >
          <option>Semua</option>
          {statuses.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>

      <div className="rounded-2xl bg-white bcm-soft-border overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-[#FFF5FA] text-xs font-semibold text-[#594A6B] border-b border-[#FCE4EF]">
            <tr>
              <th className="px-4 py-3">Kode</th>
              <th className="px-4 py-3">Pelanggan</th>
              <th className="px-4 py-3">Layanan &amp; Terapis</th>
              <th className="px-4 py-3">Jadwal</th>
              <th className="px-4 py-3 text-right">Biaya</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#FCE4EF]">
            {rows.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-400">Belum ada data booking salon.</td></tr>
            ) : (
              rows.map((b) => (
                <tr key={b.id} className="hover:bg-[#FFF8FB]">
                  <td className="px-4 py-3 font-mono-num text-xs font-semibold text-[#E60073] whitespace-nowrap">
                    {b.booking_number}
                    {b.source_wedding_id && <span className="block text-[10px] text-[#7B2CBF]">Bridal WO</span>}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#29213A]">{b.customer_name}</p>
                    <p className="text-xs text-[#594A6B]">{b.customer_phone}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#29213A]">{b.service_name}</p>
                    <p className="text-xs text-[#594A6B]">{b.employee_name}</p>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-xs">
                    <p className="font-semibold">{formatTanggalID(b.booking_date)}</p>
                    <p className="text-[#594A6B] tabular-nums">{b.start_time} - {b.end_time}</p>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums whitespace-nowrap">{formatRupiah(b.price)}</td>
                  <td className="px-4 py-3">
                    <select
                      value={b.status}
                      onChange={(e) => void updateStatus(b.id, e.target.value as SalonBookingRecord['status'])}
                      className="rounded-lg border border-[#E6C5D5] bg-white px-2 py-1 text-xs font-medium"
                    >
                      {statuses.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* =================== TRANSACTIONS =================== */
export function TransactionsView({ onNotify, onChanged }: CommonProps) {
  const [list, setList] = useState<TransactionRecord[]>([]);
  const [voidTarget, setVoidTarget] = useState<TransactionRecord | null>(null);

  const load = async () => {
    try {
      setList(await apiFetch<TransactionRecord[]>('/api/transactions'));
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memuat riwayat transaksi.');
    }
  };
  useEffect(() => { void load(); }, []);

  const confirmVoid = async () => {
    if (!voidTarget) return;
    try {
      await apiFetch(`/api/transactions/${voidTarget.id}/void`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Pembatalan terotorisasi dari menu Transaksi' }),
      });
      onNotify('success', `Transaksi ${voidTarget.invoice_number} dibatalkan dengan jurnal pembalik.`);
      setVoidTarget(null);
      void load();
      onChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal membatalkan transaksi.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#29213A]">Riwayat Transaksi</h1>
          <p className="text-xs text-[#594A6B]">Setiap pembatalan otomatis membuat jurnal pembalik dan memerlukan otorisasi.</p>
        </div>
        <button
          type="button"
          onClick={() => exportToCsv('transaksi-salon.csv', list.map((t) => ({
            invoice: t.invoice_number,
            tanggal: t.created_at,
            pelanggan: t.customer_name,
            metode: t.payment_method,
            total: t.total_amount,
            status: t.status,
          })))}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#E6C5D5] bg-white px-4 py-2 text-xs font-semibold cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" /> Ekspor CSV
        </button>
      </div>

      <div className="rounded-2xl bg-white bcm-soft-border overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-[#FFF5FA] text-xs font-semibold text-[#594A6B] border-b border-[#FCE4EF]">
            <tr>
              <th className="px-4 py-3">No. Invoice</th>
              <th className="px-4 py-3">Waktu</th>
              <th className="px-4 py-3">Pelanggan</th>
              <th className="px-4 py-3">Item</th>
              <th className="px-4 py-3">Metode</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#FCE4EF]">
            {list.length === 0 ? (
              <tr><td colSpan={8} className="px-4 py-10 text-center text-slate-400">Belum ada transaksi tercatat.</td></tr>
            ) : (
              list.map((t) => (
                <tr key={t.id} className="hover:bg-[#FFF8FB]">
                  <td className="px-4 py-3 font-mono-num text-xs font-semibold text-[#E60073] whitespace-nowrap">{t.invoice_number}</td>
                  <td className="px-4 py-3 text-xs text-[#594A6B] whitespace-nowrap">{formatTanggalWaktuID(t.created_at)}</td>
                  <td className="px-4 py-3 font-medium">{t.customer_name}</td>
                  <td className="px-4 py-3 text-xs text-[#594A6B]">{t.items.map((i) => `${i.item_name} (${i.quantity})`).join(', ')}</td>
                  <td className="px-4 py-3 text-xs">{t.payment_method}</td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums whitespace-nowrap">{formatRupiah(t.total_amount)}</td>
                  <td className="px-4 py-3 text-xs font-semibold">{t.status}</td>
                  <td className="px-4 py-3 text-right">
                    {t.status !== 'Dibatalkan' && (
                      <button
                        type="button"
                        onClick={() => setVoidTarget(t)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                      >
                        <Ban className="h-3.5 w-3.5" /> Batalkan
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <ConfirmModal
        open={Boolean(voidTarget)}
        title="Batalkan Transaksi?"
        message={`Transaksi ${voidTarget?.invoice_number} senilai ${formatRupiah(voidTarget?.total_amount)} akan dibatalkan dan saldo kas/bank akan dikembalikan melalui jurnal pembalik.`}
        confirmLabel="Ya, Batalkan"
        onConfirm={() => void confirmVoid()}
        onCancel={() => setVoidTarget(null)}
      />
    </div>
  );
}

/* =================== INVENTORY =================== */
export function InventoryView({ onNotify, onChanged }: CommonProps) {
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([]);
  const [movements, setMovements] = useState<StockMovementRecord[]>([]);
  const [subTab, setSubTab] = useState<'products' | 'movements' | 'suppliers'>('products');
  const [form, setForm] = useState({ name: '', sku: '', category: 'Skincare & Serum', supplier_id: '', unit: 'botol', buy_price: 0, sell_price: 0, stock: 0, min_stock: 5 });
  const [adjustModal, setAdjustModal] = useState<ProductRecord | null>(null);
  const [adjForm, setAdjForm] = useState({ movement_type: 'IN', quantity: 1, notes: '', record_purchase_expense: true, account_id: 'ACC-BCA' });

  const load = async () => {
    try {
      const res = await apiFetch<{ products: ProductRecord[]; suppliers: SupplierRecord[]; movements: StockMovementRecord[] }>('/api/products');
      setProducts(res.products);
      setSuppliers(res.suppliers);
      setMovements(res.movements);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memuat stok.');
    }
  };
  useEffect(() => { void load(); }, []);

  const addProduct = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/products', { method: 'POST', body: JSON.stringify(form) });
      setForm({ name: '', sku: '', category: 'Skincare & Serum', supplier_id: '', unit: 'botol', buy_price: 0, sell_price: 0, stock: 0, min_stock: 5 });
      onNotify('success', 'Produk berhasil ditambahkan.');
      void load();
      onChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menambah produk.');
    }
  };

  const submitAdjust = async (e: FormEvent) => {
    e.preventDefault();
    if (!adjustModal) return;
    try {
      await apiFetch('/api/stock/adjust', {
        method: 'POST',
        body: JSON.stringify({ product_id: adjustModal.id, ...adjForm }),
      });
      onNotify('success', `Stok ${adjustModal.name} berhasil diperbarui.`);
      setAdjustModal(null);
      void load();
      onChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyesuaikan stok.');
    }
  };

  const totalInventoryValue = products.reduce((s, p) => s + Math.max(0, p.stock) * p.buy_price, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#29213A]">Stok Barang &amp; Produk</h1>
          <p className="text-xs text-[#594A6B]">Total nilai persediaan: <strong className="text-[#E60073] tabular-nums">{formatRupiah(totalInventoryValue)}</strong></p>
        </div>
        <div className="flex gap-1 bg-white p-1 rounded-xl bcm-soft-border">
          {([['products', 'Data Produk'], ['movements', 'Kartu Stok'], ['suppliers', 'Supplier']] as const).map(([id, label]) => (
            <button key={id} type="button" onClick={() => setSubTab(id)} className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${subTab === id ? 'bg-[#E60073] text-white' : 'text-[#29213A]'}`}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'products' && (
        <>
          <form onSubmit={addProduct} className="rounded-2xl bg-white p-4 bcm-soft-border grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 text-xs">
            <input required placeholder="Nama produk" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="col-span-2 rounded-xl border border-[#E6C5D5] px-3 py-2" />
            <input placeholder="SKU" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
            <input type="number" placeholder="Harga beli" value={form.buy_price || ''} onChange={(e) => setForm({ ...form, buy_price: Number(e.target.value) })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
            <input type="number" placeholder="Harga jual" value={form.sell_price || ''} onChange={(e) => setForm({ ...form, sell_price: Number(e.target.value) })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
            <input type="number" placeholder="Stok awal" value={form.stock || ''} onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
            <input type="number" placeholder="Stok min" value={form.min_stock} onChange={(e) => setForm({ ...form, min_stock: Number(e.target.value) })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
            <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#E60073] text-white font-semibold py-2 cursor-pointer">
              <Plus className="h-3.5 w-3.5" /> Tambah
            </button>
          </form>

          <div className="rounded-2xl bg-white bcm-soft-border overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#FFF5FA] text-xs font-semibold text-[#594A6B] border-b border-[#FCE4EF]">
                <tr>
                  <th className="px-4 py-3">SKU / Produk</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3 text-right">Harga Beli</th>
                  <th className="px-4 py-3 text-right">Harga Jual</th>
                  <th className="px-4 py-3 text-right">Stok</th>
                  <th className="px-4 py-3 text-right">Nilai Aset</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FCE4EF]">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-[#FFF8FB]">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#29213A]">{p.name}</p>
                      <p className="text-[11px] font-mono-num text-[#594A6B]">{p.sku}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">{p.category}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-xs">{formatRupiah(p.buy_price)}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-xs font-semibold">{formatRupiah(p.sell_price)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      <span className={p.stock <= p.min_stock ? 'font-bold text-amber-600' : 'font-semibold'}>
                        {p.stock} {p.unit}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-xs">{formatRupiah(p.stock * p.buy_price)}</td>
                    <td className="px-4 py-3 text-right">
                      <button type="button" onClick={() => setAdjustModal(p)} className="text-xs font-semibold text-[#E60073] hover:underline cursor-pointer">
                        Stok In / Out / Opname
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {subTab === 'movements' && (
        <div className="rounded-2xl bg-white bcm-soft-border overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#FFF5FA] text-xs font-semibold text-[#594A6B] border-b border-[#FCE4EF]">
              <tr>
                <th className="px-4 py-3">Waktu</th>
                <th className="px-4 py-3">Produk</th>
                <th className="px-4 py-3">Jenis</th>
                <th className="px-4 py-3 text-right">Perubahan</th>
                <th className="px-4 py-3 text-right">Stok Akhir</th>
                <th className="px-4 py-3">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#FCE4EF]">
              {movements.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">Belum ada mutasi stok.</td></tr>
              ) : movements.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-2.5 text-xs whitespace-nowrap">{formatTanggalWaktuID(m.created_at)}</td>
                  <td className="px-4 py-2.5 font-medium">{m.product_name}</td>
                  <td className="px-4 py-2.5 text-xs font-semibold">{m.movement_type}</td>
                  <td className={`px-4 py-2.5 text-right tabular-nums font-bold ${m.quantity < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                    {m.quantity > 0 ? `+${m.quantity}` : m.quantity}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{m.after_stock}</td>
                  <td className="px-4 py-2.5 text-xs text-[#594A6B]">{m.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'suppliers' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {suppliers.map((s) => (
            <div key={s.id} className="rounded-2xl bg-white p-4 bcm-soft-border space-y-1 text-sm">
              <p className="text-[11px] font-mono-num text-[#E60073]">{s.id}</p>
              <p className="font-bold text-[#29213A]">{s.name}</p>
              <p className="text-xs text-[#594A6B]">{s.phone} · {s.email}</p>
              <p className="text-xs text-[#594A6B]">{s.address}</p>
            </div>
          ))}
        </div>
      )}

      {adjustModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#29213A]/45 p-4">
          <form onSubmit={submitAdjust} className="w-full max-w-md rounded-2xl bg-white p-6 space-y-3 bcm-soft-border shadow-2xl">
            <h3 className="font-bold text-lg text-[#29213A]">Mutasi Stok: {adjustModal.name}</h3>
            <p className="text-xs text-[#594A6B]">Stok saat ini: <strong>{adjustModal.stock} {adjustModal.unit}</strong></p>
            <select value={adjForm.movement_type} onChange={(e) => setAdjForm({ ...adjForm, movement_type: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2 text-sm">
              <option value="IN">Stok Masuk / Pembelian</option>
              <option value="OUT">Stok Keluar</option>
              <option value="ADJUST">Stok Opname (Set Nilai Akhir)</option>
            </select>
            <input type="number" min={0} required value={adjForm.quantity} onChange={(e) => setAdjForm({ ...adjForm, quantity: Number(e.target.value) })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2 text-sm" placeholder="Jumlah" />
            <input value={adjForm.notes} onChange={(e) => setAdjForm({ ...adjForm, notes: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2 text-sm" placeholder="Catatan mutasi" />
            {adjForm.movement_type === 'IN' && (
              <label className="flex items-center gap-2 text-xs text-[#29213A]">
                <input type="checkbox" checked={adjForm.record_purchase_expense} onChange={(e) => setAdjForm({ ...adjForm, record_purchase_expense: e.target.checked })} />
                Catat pembelian otomatis ke jurnal persediaan
              </label>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAdjustModal(null)} className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold cursor-pointer">Batal</button>
              <button type="submit" className="rounded-full bg-[#E60073] px-5 py-2 text-xs font-semibold text-white cursor-pointer">Simpan Mutasi</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* =================== SERVICES & EMPLOYEES =================== */
export function ServicesEmployeesView({ onNotify, onChanged, onWebsiteUpdated, settings }: CommonProps) {
  const [subTab, setSubTab] = useState<'services' | 'employees' | 'attendance' | 'salaries'>('services');
  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [recipes, setRecipes] = useState<ServiceRecipeRecord[]>([]);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);

  const [svcForm, setSvcForm] = useState({ name: '', category: 'Facial Treatment', normal_price: 200000, promo_price: 0, duration_minutes: 60, commission_rate: 12, description: '', photo_url: '', featured: false });
  const [editingSvc, setEditingSvc] = useState<ServiceRecord | null>(null);
  const [empForm, setEmpForm] = useState({ name: '', position: 'Terapis', role_id: 'TERAPIS', specialty: '', phone: '', base_salary: 3000000, commission_rate: 12, photo_url: '' });
  const [editingEmp, setEditingEmp] = useState<EmployeeRecord | null>(null);
  const { isoDate } = getJakartaNowParts();

  const serviceCategories = ['Facial Treatment', 'Skin Care', 'Hair Treatment', 'Hair Styling', 'Hair Coloring', 'Manicure', 'Pedicure', 'Body Spa', 'Massage', 'Eyelash Extension', 'Eyebrow Treatment', 'Make Up', 'Bridal Make Up', 'Paket Perawatan'];

  const load = async () => {
    try {
      const [sRes, pRes, eRes] = await Promise.all([
        apiFetch<{ services: ServiceRecord[]; recipes: ServiceRecipeRecord[] }>('/api/services'),
        apiFetch<{ products: ProductRecord[] }>('/api/products'),
        apiFetch<{ employees: EmployeeRecord[]; attendance: AttendanceRecord[] }>('/api/employees'),
      ]);
      setServices(sRes.services);
      setRecipes(sRes.recipes);
      setProducts(pRes.products);
      setEmployees(eRes.employees);
      setAttendance(eRes.attendance);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memuat layanan & karyawan.');
    }
  };
  useEffect(() => { void load(); }, []);

  const addService = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/services', { method: 'POST', body: JSON.stringify(svcForm) });
      setSvcForm({ name: '', category: 'Facial Treatment', normal_price: 200000, promo_price: 0, duration_minutes: 60, commission_rate: 12, description: '', photo_url: '', featured: false });
      onNotify('success', 'Layanan salon berhasil ditambahkan.');
      void load();
      onChanged();
      onWebsiteUpdated?.();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menambah layanan.');
    }
  };

  const saveEditService = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingSvc) return;
    try {
      await apiFetch(`/api/services/${editingSvc.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: editingSvc.name,
          category: editingSvc.category,
          normal_price: Number(editingSvc.normal_price),
          promo_price: Number(editingSvc.promo_price || 0),
          duration_minutes: Number(editingSvc.duration_minutes || 60),
          commission_rate: Number(editingSvc.commission_rate || 0),
          description: editingSvc.description,
          featured: Boolean(editingSvc.featured),
          photo_url: editingSvc.photo_url || '',
        }),
      });
      setEditingSvc(null);
      onNotify('success', 'Data & foto layanan berhasil diperbarui.');
      void load();
      onChanged();
      onWebsiteUpdated?.();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memperbarui layanan.');
    }
  };

  const addEmployee = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/employees', { method: 'POST', body: JSON.stringify(empForm) });
      setEmpForm({ name: '', position: 'Terapis', role_id: 'TERAPIS', specialty: '', phone: '', base_salary: 3000000, commission_rate: 12, photo_url: '' });
      onNotify('success', 'Karyawan berhasil ditambahkan.');
      void load();
      onWebsiteUpdated?.();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menambah karyawan.');
    }
  };

  const saveEditEmployee = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingEmp) return;
    try {
      await apiFetch(`/api/employees/${editingEmp.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: editingEmp.name,
          position: editingEmp.position,
          role_id: editingEmp.role_id,
          specialty: editingEmp.specialty,
          phone: editingEmp.phone,
          work_schedule: editingEmp.work_schedule,
          day_off: editingEmp.day_off,
          base_salary: Number(editingEmp.base_salary || 0),
          commission_rate: Number(editingEmp.commission_rate || 0),
          photo_url: editingEmp.photo_url || '',
        }),
      });
      setEditingEmp(null);
      onNotify('success', 'Profil & foto karyawan berhasil diperbarui.');
      void load();
      onWebsiteUpdated?.();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memperbarui karyawan.');
    }
  };

  const recordAttendance = async (employeeId: string, status: AttendanceRecord['status']) => {
    try {
      await apiFetch('/api/attendance', { method: 'POST', body: JSON.stringify({ employee_id: employeeId, date: isoDate, status }) });
      onNotify('success', 'Absensi berhasil dicatat.');
      void load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mencatat absensi.');
    }
  };

  const deleteService = async (id: string) => {
    await apiFetch(`/api/services/${id}`, { method: 'DELETE' });
    void load();
    onWebsiteUpdated?.();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-[#29213A]">Layanan, Terapis &amp; Karyawan</h1>
        <div className="flex flex-wrap gap-1 bg-white p-1 rounded-xl bcm-soft-border">
          {([['services', 'Master Layanan'], ['employees', 'Terapis & Tim'], ['attendance', 'Absensi'], ['salaries', 'Komisi & Gaji']] as const).map(([id, label]) => (
            <button key={id} type="button" onClick={() => setSubTab(id)} className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${subTab === id ? 'bg-[#E60073] text-white' : 'text-[#29213A]'}`}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'services' && (
        <>
          <form onSubmit={addService} className="rounded-2xl bg-white p-4 bcm-soft-border space-y-3 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
              <input required placeholder="Nama layanan" value={svcForm.name} onChange={(e) => setSvcForm({ ...svcForm, name: e.target.value })} className="col-span-2 rounded-xl border border-[#E6C5D5] px-3 py-2" />
              <select value={svcForm.category} onChange={(e) => setSvcForm({ ...svcForm, category: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-2 py-2">
                {serviceCategories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <input type="number" placeholder="Harga Normal" value={svcForm.normal_price} onChange={(e) => setSvcForm({ ...svcForm, normal_price: Number(e.target.value) })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
              <input type="number" placeholder="Harga Promo" value={svcForm.promo_price || ''} onChange={(e) => setSvcForm({ ...svcForm, promo_price: Number(e.target.value) })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
              <input type="number" placeholder="Durasi mnt" value={svcForm.duration_minutes} onChange={(e) => setSvcForm({ ...svcForm, duration_minutes: Number(e.target.value) })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
            </div>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex-1 min-w-[260px]">
                <ImageUploadField
                  label="Foto Layanan"
                  value={svcForm.photo_url}
                  onChange={(url) => setSvcForm({ ...svcForm, photo_url: url })}
                  onError={(msg) => onNotify('error', msg)}
                  aspect="wide"
                />
              </div>
              <div className="flex flex-col gap-2 min-w-[180px]">
                <label className="flex items-center gap-2 text-xs text-[#29213A]">
                  <input type="checkbox" checked={svcForm.featured} onChange={(e) => setSvcForm({ ...svcForm, featured: e.target.checked })} />
                  Tampilkan di Layanan Unggulan
                </label>
                <button type="submit" className="rounded-xl bg-[#E60073] px-5 py-2.5 text-white font-semibold cursor-pointer">+ Tambah Layanan</button>
              </div>
            </div>
          </form>

          <div className="rounded-2xl bg-white bcm-soft-border overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#FFF5FA] text-xs font-semibold text-[#594A6B] border-b border-[#FCE4EF]">
                <tr>
                  <th className="px-4 py-3">ID / Layanan</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3 text-right">Harga Normal</th>
                  <th className="px-4 py-3 text-right">Promo</th>
                  <th className="px-4 py-3 text-right">Komisi</th>
                  <th className="px-4 py-3">Resep Produk (BOM)</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FCE4EF]">
                {services.map((s) => {
                  const bom = recipes.filter((r) => r.service_id === s.id).map((r) => products.find((p) => p.id === r.product_id)?.name).filter(Boolean);
                  const photo = safeImageUrl(s.photo_url);
                  return (
                    <tr key={s.id}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {photo ? (
                            <img src={photo} alt={s.name} referrerPolicy="no-referrer" className="h-11 w-14 rounded-lg object-cover shrink-0 border border-[#F6D5E5]" />
                          ) : (
                            <div className="h-11 w-14 rounded-lg bg-[#FCE4EF] shrink-0" />
                          )}
                          <div>
                            <p className="font-semibold text-[#29213A]">{s.name}</p>
                            <p className="text-[11px] font-mono-num text-[#594A6B]">{s.id} · {s.duration_minutes} mnt{s.featured ? ' · Unggulan' : ''}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">{s.category}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-xs">{formatRupiah(s.normal_price)}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-xs text-[#E60073] font-semibold">{s.promo_price > 0 ? formatRupiah(s.promo_price) : '-'}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-xs">{s.commission_rate}%</td>
                      <td className="px-4 py-3 text-xs text-[#594A6B]">{bom.length ? bom.join(', ') : '-'}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button type="button" onClick={() => setEditingSvc({ ...s })} className="text-slate-400 hover:text-[#7B2CBF] cursor-pointer" title="Edit & Upload Foto"><Pencil className="h-4 w-4" /></button>
                          <button type="button" onClick={() => void deleteService(s.id)} className="text-slate-400 hover:text-rose-600 cursor-pointer" title="Hapus Layanan"><Trash2 className="h-4 w-4" /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {subTab === 'employees' && (
        <>
          <form onSubmit={addEmployee} className="rounded-2xl bg-white p-4 bcm-soft-border space-y-3 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <input required placeholder="Nama lengkap" value={empForm.name} onChange={(e) => setEmpForm({ ...empForm, name: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
              <input required placeholder="Jabatan" value={empForm.position} onChange={(e) => setEmpForm({ ...empForm, position: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
              <input placeholder="Keahlian" value={empForm.specialty} onChange={(e) => setEmpForm({ ...empForm, specialty: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
              <input placeholder="No. HP" value={empForm.phone} onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
              <input type="number" placeholder="Gaji pokok" value={empForm.base_salary} onChange={(e) => setEmpForm({ ...empForm, base_salary: Number(e.target.value) })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
            </div>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex-1 min-w-[260px]">
                <ImageUploadField
                  label="Foto Terapis / Karyawan"
                  value={empForm.photo_url}
                  onChange={(url) => setEmpForm({ ...empForm, photo_url: url })}
                  onError={(msg) => onNotify('error', msg)}
                  aspect="square"
                />
              </div>
              <button type="submit" className="rounded-xl bg-[#E60073] px-5 py-2.5 text-white font-semibold cursor-pointer">+ Tambah Karyawan</button>
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {employees.map((e) => {
              const photo = safeImageUrl(e.photo_url);
              return (
                <div key={e.id} className="rounded-2xl bg-white p-4 bcm-soft-border space-y-2.5 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      {photo ? (
                        <img src={photo} alt={e.name} referrerPolicy="no-referrer" className="h-12 w-12 rounded-full object-cover shrink-0 border border-[#F6D5E5]" />
                      ) : (
                        <div className="h-12 w-12 rounded-full bg-[#FCE4EF] text-[#E60073] font-bold flex items-center justify-center shrink-0">
                          {e.name.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-bold text-[#29213A] truncate">{e.name}</p>
                        <p className="text-xs text-[#E60073] font-medium truncate">{e.position}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="font-mono-num text-[11px] text-[#594A6B]">{e.id}</span>
                      <button type="button" onClick={() => setEditingEmp({ ...e })} className="text-slate-400 hover:text-[#7B2CBF] cursor-pointer" title="Edit Profil & Foto">
                        <Pencil className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-[#594A6B]">Keahlian: {e.specialty || '-'}</p>
                  <p className="text-xs text-[#594A6B]">Jadwal: {e.work_schedule} · Libur: {e.day_off}</p>
                  <p className="text-xs font-semibold tabular-nums">Gaji: {formatRupiah(e.base_salary)} · Komisi: {e.commission_rate}%</p>
                </div>
              );
            })}
          </div>
        </>
      )}

      {editingSvc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#29213A]/45 p-4 overflow-y-auto">
          <form onSubmit={saveEditService} className="w-full max-w-lg rounded-2xl bg-white p-6 space-y-3 bcm-soft-border shadow-2xl my-8">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg text-[#29213A]">Edit Layanan Salon</h3>
              <button type="button" onClick={() => setEditingSvc(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            <ImageUploadField
              label="Foto Layanan"
              value={editingSvc.photo_url || ''}
              onChange={(url) => setEditingSvc({ ...editingSvc, photo_url: url })}
              onError={(msg) => onNotify('error', msg)}
              aspect="wide"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="sm:col-span-2"><label className="font-semibold block mb-1">Nama Layanan</label><input required value={editingSvc.name} onChange={(e) => setEditingSvc({ ...editingSvc, name: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div>
                <label className="font-semibold block mb-1">Kategori</label>
                <select value={editingSvc.category} onChange={(e) => setEditingSvc({ ...editingSvc, category: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-2 py-2">
                  {serviceCategories.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div><label className="font-semibold block mb-1">Durasi (menit)</label><input type="number" value={editingSvc.duration_minutes} onChange={(e) => setEditingSvc({ ...editingSvc, duration_minutes: Number(e.target.value) })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div><label className="font-semibold block mb-1">Harga Normal</label><input type="number" value={editingSvc.normal_price} onChange={(e) => setEditingSvc({ ...editingSvc, normal_price: Number(e.target.value) })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div><label className="font-semibold block mb-1">Harga Promo (0 = nonaktif)</label><input type="number" value={editingSvc.promo_price} onChange={(e) => setEditingSvc({ ...editingSvc, promo_price: Number(e.target.value) })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div><label className="font-semibold block mb-1">Komisi Terapis (%)</label><input type="number" value={editingSvc.commission_rate} onChange={(e) => setEditingSvc({ ...editingSvc, commission_rate: Number(e.target.value) })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={editingSvc.featured} onChange={(e) => setEditingSvc({ ...editingSvc, featured: e.target.checked })} />
                  Tampilkan di Layanan Unggulan
                </label>
              </div>
              <div className="sm:col-span-2"><label className="font-semibold block mb-1">Deskripsi</label><textarea rows={2} value={editingSvc.description} onChange={(e) => setEditingSvc({ ...editingSvc, description: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingSvc(null)} className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold cursor-pointer">Batal</button>
              <button type="submit" className="rounded-full bg-[#E60073] px-5 py-2 text-xs font-semibold text-white cursor-pointer">Simpan Perubahan</button>
            </div>
          </form>
        </div>
      )}

      {editingEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#29213A]/45 p-4 overflow-y-auto">
          <form onSubmit={saveEditEmployee} className="w-full max-w-lg rounded-2xl bg-white p-6 space-y-3 bcm-soft-border shadow-2xl my-8">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg text-[#29213A]">Edit Profil Karyawan</h3>
              <button type="button" onClick={() => setEditingEmp(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            <ImageUploadField
              label="Foto Profil"
              value={editingEmp.photo_url || ''}
              onChange={(url) => setEditingEmp({ ...editingEmp, photo_url: url })}
              onError={(msg) => onNotify('error', msg)}
              aspect="square"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div><label className="font-semibold block mb-1">Nama Lengkap</label><input required value={editingEmp.name} onChange={(e) => setEditingEmp({ ...editingEmp, name: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div><label className="font-semibold block mb-1">Jabatan</label><input required value={editingEmp.position} onChange={(e) => setEditingEmp({ ...editingEmp, position: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div><label className="font-semibold block mb-1">Keahlian</label><input value={editingEmp.specialty} onChange={(e) => setEditingEmp({ ...editingEmp, specialty: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div><label className="font-semibold block mb-1">No. HP</label><input value={editingEmp.phone} onChange={(e) => setEditingEmp({ ...editingEmp, phone: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div><label className="font-semibold block mb-1">Jadwal Kerja</label><input value={editingEmp.work_schedule} onChange={(e) => setEditingEmp({ ...editingEmp, work_schedule: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div><label className="font-semibold block mb-1">Hari Libur</label><input value={editingEmp.day_off} onChange={(e) => setEditingEmp({ ...editingEmp, day_off: e.target.value })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div><label className="font-semibold block mb-1">Gaji Pokok</label><input type="number" value={editingEmp.base_salary} onChange={(e) => setEditingEmp({ ...editingEmp, base_salary: Number(e.target.value) })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
              <div><label className="font-semibold block mb-1">Komisi (%)</label><input type="number" value={editingEmp.commission_rate} onChange={(e) => setEditingEmp({ ...editingEmp, commission_rate: Number(e.target.value) })} className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2" /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingEmp(null)} className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold cursor-pointer">Batal</button>
              <button type="submit" className="rounded-full bg-[#E60073] px-5 py-2 text-xs font-semibold text-white cursor-pointer">Simpan Perubahan</button>
            </div>
          </form>
        </div>
      )}

      {subTab === 'attendance' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {employees.map((e) => (
              <div key={e.id} className="rounded-2xl bg-white p-4 bcm-soft-border flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold">{e.name}</p>
                  <p className="text-xs text-[#594A6B]">{e.position}</p>
                </div>
                <div className="flex gap-1.5">
                  <button type="button" onClick={() => void recordAttendance(e.id, 'Hadir')} className="rounded-lg bg-emerald-50 text-emerald-700 px-2.5 py-1 text-xs font-semibold cursor-pointer">Hadir</button>
                  <button type="button" onClick={() => void recordAttendance(e.id, 'Izin')} className="rounded-lg bg-amber-50 text-amber-700 px-2.5 py-1 text-xs font-semibold cursor-pointer">Izin</button>
                </div>
              </div>
            ))}
          </div>
          <div className="rounded-2xl bg-white bcm-soft-border overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#FFF5FA] text-xs font-semibold text-[#594A6B] border-b border-[#FCE4EF]">
                <tr><th className="px-4 py-3">Tanggal</th><th className="px-4 py-3">Karyawan</th><th className="px-4 py-3">Shift</th><th className="px-4 py-3">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-[#FCE4EF]">
                {attendance.length === 0 ? <tr><td colSpan={4} className="px-4 py-6 text-center text-slate-400">Belum ada absensi hari ini.</td></tr> : attendance.map((a) => (
                  <tr key={a.id}><td className="px-4 py-2.5 text-xs">{formatTanggalID(a.date)}</td><td className="px-4 py-2.5 font-medium">{a.employee_name}</td><td className="px-4 py-2.5 text-xs">{a.shift}</td><td className="px-4 py-2.5 text-xs font-semibold text-emerald-700">{a.status}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'salaries' && (
        <PayrollView settings={settings} onNotify={onNotify} onChanged={onChanged} />
      )}
    </div>
  );
}

/* =================== CUSTOMERS CRM =================== */
export function CustomersView({ onNotify }: CommonProps) {
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '', birth_date: '', preferences: '', source_unit: 'SALON' });

  const load = async () => {
    try {
      setCustomers(await apiFetch<CustomerRecord[]>('/api/customers'));
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memuat pelanggan.');
    }
  };
  useEffect(() => { void load(); }, []);

  const addCustomer = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/customers', { method: 'POST', body: JSON.stringify(form) });
      setForm({ name: '', phone: '', email: '', address: '', birth_date: '', preferences: '', source_unit: 'SALON' });
      onNotify('success', 'Pelanggan baru ditambahkan ke database CRM terpadu.');
      void load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menambah pelanggan.');
    }
  };

  const rows = customers.filter((c) => `${c.name} ${c.phone} ${c.id}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#29213A]">Data Pelanggan (CRM Terpadu)</h1>
          <p className="text-xs text-[#594A6B]">Satu database tanpa duplikasi untuk pelanggan Salon &amp; klien Wedding Organizer.</p>
        </div>
        <button
          type="button"
          onClick={() => exportToCsv('pelanggan-bcm.csv', rows as unknown as Record<string, unknown>[])}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#E6C5D5] bg-white px-4 py-2 text-xs font-semibold cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" /> Ekspor CSV
        </button>
      </div>

      <form onSubmit={addCustomer} className="rounded-2xl bg-white p-4 bcm-soft-border grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
        <input required placeholder="Nama lengkap" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
        <input required placeholder="No. HP (unik)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
        <input placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
        <input type="date" value={form.birth_date} onChange={(e) => setForm({ ...form, birth_date: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
        <select value={form.source_unit} onChange={(e) => setForm({ ...form, source_unit: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-3 py-2">
          <option value="SALON">Unit Salon</option>
          <option value="WEDDING">Unit Wedding</option>
          <option value="BOTH">Salon &amp; Wedding</option>
        </select>
        <button type="submit" className="rounded-xl bg-[#E60073] text-white font-semibold py-2 cursor-pointer">+ Tambah</button>
      </form>

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Cari nama, nomor HP, atau ID pelanggan..."
        className="w-full max-w-md rounded-xl border border-[#E6C5D5] bg-white px-3.5 py-2 text-sm"
      />

      <div className="rounded-2xl bg-white bcm-soft-border overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-[#FFF5FA] text-xs font-semibold text-[#594A6B] border-b border-[#FCE4EF]">
            <tr>
              <th className="px-4 py-3">ID / Nama</th>
              <th className="px-4 py-3">Kontak</th>
              <th className="px-4 py-3">Unit</th>
              <th className="px-4 py-3">Tier</th>
              <th className="px-4 py-3 text-right">Poin</th>
              <th className="px-4 py-3 text-right">Total Transaksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#FCE4EF]">
            {rows.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">Belum ada data pelanggan.</td></tr>
            ) : (
              rows.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{c.name}</p>
                    <p className="text-[11px] font-mono-num text-[#594A6B]">{c.id}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">{c.phone}<br /><span className="text-[#594A6B]">{c.email}</span></td>
                  <td className="px-4 py-3 text-xs font-semibold text-[#7B2CBF]">{c.source_unit}</td>
                  <td className="px-4 py-3 text-xs font-semibold text-[#D4A64A]">{c.member_tier}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-xs">{c.loyalty_points}</td>
                  <td className="px-4 py-3 text-right tabular-nums font-bold text-[#E60073]">{formatRupiah(c.total_spent)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
