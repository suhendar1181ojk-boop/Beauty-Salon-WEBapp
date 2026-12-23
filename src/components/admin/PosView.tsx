import { useEffect, useMemo, useState } from 'react';
import { Minus, Plus, Printer, Search, ShoppingBag, Trash2, X } from 'lucide-react';
import type {
  CashDrawerSessionRecord,
  CustomerRecord,
  EmployeeRecord,
  ProductRecord,
  ServiceRecord,
  SettingsRecord,
  TransactionRecord,
} from '../../types';
import { apiFetch } from '../../lib/api';
import { formatRupiah, formatTanggalWaktuID } from '../../utils/format';
import { CashDrawerPanel } from './CashDrawerPanel';

interface CartItem {
  key: string;
  item_type: 'SERVICE' | 'PRODUCT';
  item_id: string;
  item_name: string;
  unit_price: number;
  quantity: number;
  discount: number;
  employee_id?: string;
}

interface PosViewProps {
  onNotify: (type: 'success' | 'error' | 'warning', message: string) => void;
  onChanged: () => void;
}

export function PosView({ onNotify, onChanged }: PosViewProps) {
  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [settings, setSettings] = useState<SettingsRecord | null>(null);

  const [tab, setTab] = useState<'SERVICE' | 'PRODUCT'>('SERVICE');
  const [query, setQuery] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [voucherCode, setVoucherCode] = useState('');
  const [manualDiscount, setManualDiscount] = useState(0);
  const [extraFee, setExtraFee] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<'Tunai' | 'Transfer Bank' | 'QRIS' | 'Kombinasi'>('Tunai');
  const [cashSplit, setCashSplit] = useState(0);
  const [transferSplit, setTransferSplit] = useState(0);
  const [paidAmount, setPaidAmount] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<TransactionRecord | null>(null);
  const [drawerRefreshKey, setDrawerRefreshKey] = useState(0);
  const [activeDrawer, setActiveDrawer] = useState<CashDrawerSessionRecord | null>(null);
  const [zReportPrintOpen, setZReportPrintOpen] = useState(false);

  const loadCatalog = async () => {
    try {
      const [svcRes, prdRes, empRes, cusRes, setRes] = await Promise.all([
        apiFetch<{ services: ServiceRecord[] }>('/api/services'),
        apiFetch<{ products: ProductRecord[] }>('/api/products'),
        apiFetch<{ employees: EmployeeRecord[] }>('/api/employees'),
        apiFetch<CustomerRecord[]>('/api/customers'),
        apiFetch<{ settings: SettingsRecord }>('/api/settings'),
      ]);
      setServices(svcRes.services.filter((s) => s.status === 'Aktif'));
      setProducts(prdRes.products.filter((p) => p.status === 'Aktif'));
      setEmployees(empRes.employees.filter((e) => e.status === 'Aktif'));
      setCustomers(cusRes);
      setSettings(setRes.settings);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memuat katalog POS.');
    }
  };

  useEffect(() => {
    void loadCatalog();
  }, []);

  const filteredServices = useMemo(
    () =>
      services.filter(
        (s) => s.name.toLowerCase().includes(query.toLowerCase()) || s.category.toLowerCase().includes(query.toLowerCase())
      ),
    [services, query]
  );

  const filteredProducts = useMemo(
    () =>
      products.filter(
        (p) => p.name.toLowerCase().includes(query.toLowerCase()) || p.sku.toLowerCase().includes(query.toLowerCase())
      ),
    [products, query]
  );

  const addServiceToCart = (svc: ServiceRecord) => {
    const price = svc.promo_price > 0 ? svc.promo_price : svc.normal_price;
    setCart((prev) => {
      const existing = prev.find((c) => c.item_type === 'SERVICE' && c.item_id === svc.id);
      if (existing) {
        return prev.map((c) => (c.key === existing.key ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [
        ...prev,
        {
          key: `SVC-${svc.id}-${Date.now()}`,
          item_type: 'SERVICE',
          item_id: svc.id,
          item_name: svc.name,
          unit_price: price,
          quantity: 1,
          discount: 0,
          employee_id: employees[0]?.id || '',
        },
      ];
    });
  };

  const addProductToCart = (prd: ProductRecord) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.item_type === 'PRODUCT' && c.item_id === prd.id);
      if (existing) {
        return prev.map((c) => (c.key === existing.key ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [
        ...prev,
        {
          key: `PRD-${prd.id}-${Date.now()}`,
          item_type: 'PRODUCT',
          item_id: prd.id,
          item_name: prd.name,
          unit_price: prd.sell_price,
          quantity: 1,
          discount: 0,
        },
      ];
    });
  };

  const subtotal = useMemo(
    () => cart.reduce((s, c) => s + Math.max(0, c.unit_price * c.quantity - c.discount), 0),
    [cart]
  );
  const taxPct = settings?.tax_percent || 0;
  const taxable = Math.max(0, subtotal - manualDiscount);
  const taxAmount = Math.round((taxable * taxPct) / 100);
  const grandTotal = taxable + taxAmount + Number(extraFee || 0);

  useEffect(() => {
    setPaidAmount(grandTotal);
  }, [grandTotal]);

  const handleCheckout = async () => {
    if (cart.length === 0) {
      onNotify('warning', 'Keranjang transaksi masih kosong.');
      return;
    }
    setSubmitting(true);
    try {
      const breakdown =
        paymentMethod === 'Kombinasi'
          ? [
              { method: 'Tunai', amount: Number(cashSplit) },
              { method: 'Transfer Bank', amount: Number(transferSplit) },
            ].filter((b) => b.amount > 0)
          : [{ method: paymentMethod, amount: grandTotal }];

      const trx = await apiFetch<TransactionRecord>('/api/transactions', {
        method: 'POST',
        body: JSON.stringify({
          customer_id: selectedCustomerId,
          customer_name: walkInName || undefined,
          customer_phone: walkInPhone || undefined,
          items: cart,
          discount_amount: manualDiscount,
          voucher_code: voucherCode,
          tax_percent: taxPct,
          extra_fee: extraFee,
          payment_method: paymentMethod,
          payment_breakdown: breakdown,
          paid_amount: paymentMethod === 'Kombinasi' ? Number(cashSplit) + Number(transferSplit) : paidAmount,
        }),
      });
      setReceipt(trx);
      setCart([]);
      setManualDiscount(0);
      setExtraFee(0);
      setVoucherCode('');
      setWalkInName('');
      setWalkInPhone('');
      onNotify('success', `Transaksi ${trx.invoice_number} berhasil diposting ke keuangan & stok.`);
      onChanged();
      setDrawerRefreshKey((k) => k + 1);
      void loadCatalog();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Transaksi gagal diproses.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className={receipt || zReportPrintOpen ? 'no-print' : undefined}>
        <h1 className="text-2xl font-bold text-[#29213A]">Kasir (POS) &amp; Laci Uang Fisik</h1>
        <p className="text-xs text-[#594A6B]">Stok resep layanan, komisi terapis, poin loyalitas, laci kasir fisik, dan jurnal keuangan tercatat otomatis.</p>
      </div>

      <CashDrawerPanel
        refreshKey={drawerRefreshKey}
        settings={settings}
        onNotify={onNotify}
        onChanged={onChanged}
        onActiveChange={setActiveDrawer}
        onReportPrintModeChange={setZReportPrintOpen}
      />

      <div className={`grid grid-cols-1 lg:grid-cols-12 gap-5 ${receipt || zReportPrintOpen ? 'no-print' : ''}`}>
        {/* Catalog */}
        <div className="lg:col-span-7 space-y-3.5">
          <div className="flex flex-wrap items-center gap-2.5 rounded-2xl bg-white p-3 bcm-soft-border">
            <div className="flex gap-1 bg-[#FCE4EF]/70 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setTab('SERVICE')}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  tab === 'SERVICE' ? 'bg-[#E60073] text-white' : 'text-[#29213A]'
                }`}
              >
                Layanan ({services.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('PRODUCT')}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  tab === 'PRODUCT' ? 'bg-[#E60073] text-white' : 'text-[#29213A]'
                }`}
              >
                Produk ({products.length})
              </button>
            </div>
            <div className="relative flex-1 min-w-[180px]">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari layanan atau produk..."
                className="w-full rounded-xl border border-[#E6C5D5] pl-9 pr-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#E60073]/30"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[600px] overflow-y-auto pr-1">
            {tab === 'SERVICE'
              ? filteredServices.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => addServiceToCart(s)}
                    className="text-left rounded-2xl bg-white p-4 bcm-soft-border hover:border-[#E60073] transition-colors cursor-pointer"
                  >
                    <p className="text-[11px] font-semibold text-[#7B2CBF]">{s.category} · {s.duration_minutes} mnt</p>
                    <p className="text-sm font-bold text-[#29213A] mt-0.5">{s.name}</p>
                    <p className="text-sm font-bold text-[#E60073] tabular-nums mt-2">
                      {formatRupiah(s.promo_price > 0 ? s.promo_price : s.normal_price)}
                    </p>
                  </button>
                ))
              : filteredProducts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => addProductToCart(p)}
                    className="text-left rounded-2xl bg-white p-4 bcm-soft-border hover:border-[#E60073] transition-colors cursor-pointer"
                  >
                    <div className="flex justify-between text-[11px] text-[#594A6B]">
                      <span>{p.category}</span>
                      <span className={p.stock <= p.min_stock ? 'text-amber-600 font-bold' : ''}>
                        Stok {p.stock} {p.unit}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#29213A] mt-0.5">{p.name}</p>
                    <p className="text-sm font-bold text-[#E60073] tabular-nums mt-2">{formatRupiah(p.sell_price)}</p>
                  </button>
                ))}
          </div>
        </div>

        {/* Cart & Checkout */}
        <div className="lg:col-span-5 rounded-2xl bg-white p-5 bcm-soft-border bcm-card-shadow space-y-4">
          <div className="flex items-center justify-between border-b border-[#FCE4EF] pb-3">
            <h2 className="text-base font-bold text-[#29213A] flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-[#E60073]" /> Keranjang Belanja
            </h2>
            {cart.length > 0 && (
              <button type="button" onClick={() => setCart([])} className="text-xs text-rose-600 hover:underline cursor-pointer">
                Kosongkan
              </button>
            )}
          </div>

          <div className="space-y-2 text-xs">
            <select
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2 text-sm"
            >
              <option value="">-- Pelanggan Walk-In / Baru --</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.phone}) · {c.member_tier}
                </option>
              ))}
            </select>
            {!selectedCustomerId && (
              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder="Nama pelanggan (opsional)"
                  value={walkInName}
                  onChange={(e) => setWalkInName(e.target.value)}
                  className="rounded-xl border border-[#E6C5D5] px-3 py-1.5 text-xs"
                />
                <input
                  placeholder="No. HP (opsional)"
                  value={walkInPhone}
                  onChange={(e) => setWalkInPhone(e.target.value)}
                  className="rounded-xl border border-[#E6C5D5] px-3 py-1.5 text-xs"
                />
              </div>
            )}
          </div>

          <div className="space-y-2.5 max-h-[240px] overflow-y-auto pr-1">
            {cart.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-6">Pilih layanan atau produk dari katalog.</p>
            ) : (
              cart.map((item) => (
                <div key={item.key} className="rounded-xl bg-[#FFF8FB] border border-[#F6D5E5] p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-[#29213A]">{item.item_name}</p>
                      <p className="text-xs text-[#E60073] tabular-nums">{formatRupiah(item.unit_price)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCart((p) => p.filter((c) => c.key !== item.key))}
                      className="text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setCart((p) =>
                            p.map((c) => (c.key === item.key ? { ...c, quantity: Math.max(1, c.quantity - 1) } : c))
                          )
                        }
                        className="h-6 w-6 rounded-md border border-[#E6C5D5] bg-white flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-6 text-center text-xs font-bold tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setCart((p) =>
                            p.map((c) => (c.key === item.key ? { ...c, quantity: c.quantity + 1 } : c))
                          )
                        }
                        className="h-6 w-6 rounded-md border border-[#E6C5D5] bg-white flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    {item.item_type === 'SERVICE' && (
                      <select
                        value={item.employee_id || ''}
                        onChange={(e) =>
                          setCart((p) =>
                            p.map((c) => (c.key === item.key ? { ...c, employee_id: e.target.value } : c))
                          )
                        }
                        className="rounded-lg border border-[#E6C5D5] bg-white px-2 py-1 text-[11px]"
                      >
                        {employees.map((e) => (
                          <option key={e.id} value={e.id}>{e.name}</option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs">
            <input
              placeholder="Kode voucher"
              value={voucherCode}
              onChange={(e) => setVoucherCode(e.target.value.toUpperCase())}
              className="rounded-xl border border-[#E6C5D5] px-2.5 py-1.5 font-mono-num"
            />
            <input
              type="number"
              min={0}
              placeholder="Diskon Rp"
              value={manualDiscount || ''}
              onChange={(e) => setManualDiscount(Number(e.target.value || 0))}
              className="rounded-xl border border-[#E6C5D5] px-2.5 py-1.5 tabular-nums"
            />
            <input
              type="number"
              min={0}
              placeholder="Biaya lain"
              value={extraFee || ''}
              onChange={(e) => setExtraFee(Number(e.target.value || 0))}
              className="rounded-xl border border-[#E6C5D5] px-2.5 py-1.5 tabular-nums"
            />
          </div>

          <div className="space-y-1.5 border-t border-[#FCE4EF] pt-3 text-sm">
            <div className="flex justify-between text-[#594A6B]"><span>Subtotal</span><span className="tabular-nums">{formatRupiah(subtotal)}</span></div>
            <div className="flex justify-between text-[#594A6B]"><span>Diskon</span><span className="tabular-nums">-{formatRupiah(manualDiscount)}</span></div>
            <div className="flex justify-between text-[#594A6B]"><span>Pajak ({taxPct}%)</span><span className="tabular-nums">{formatRupiah(taxAmount)}</span></div>
            <div className="flex justify-between text-base font-bold text-[#29213A] pt-1 border-t border-[#FCE4EF]">
              <span>Total Tagihan</span>
              <span className="text-[#E60073] tabular-nums">{formatRupiah(grandTotal)}</span>
            </div>
          </div>

          <div className="space-y-2">
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as typeof paymentMethod)}
              className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2 text-sm font-medium"
            >
              <option value="Tunai">Tunai</option>
              <option value="Transfer Bank">Transfer Bank</option>
              <option value="QRIS">QRIS</option>
              <option value="Kombinasi">Pembayaran Kombinasi</option>
            </select>
            {paymentMethod === 'Kombinasi' ? (
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  placeholder="Nominal Tunai"
                  value={cashSplit || ''}
                  onChange={(e) => setCashSplit(Number(e.target.value || 0))}
                  className="rounded-xl border border-[#E6C5D5] px-3 py-2 text-sm tabular-nums"
                />
                <input
                  type="number"
                  placeholder="Nominal Transfer"
                  value={transferSplit || ''}
                  onChange={(e) => setTransferSplit(Number(e.target.value || 0))}
                  className="rounded-xl border border-[#E6C5D5] px-3 py-2 text-sm tabular-nums"
                />
              </div>
            ) : (
              <div>
                <label className="text-xs text-[#594A6B] block mb-1">Uang Diterima</label>
                <input
                  type="number"
                  min={0}
                  value={paidAmount || ''}
                  onChange={(e) => setPaidAmount(Number(e.target.value || 0))}
                  className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2 text-sm font-bold tabular-nums"
                />
                {paymentMethod === 'Tunai' && grandTotal > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    <button
                      type="button"
                      onClick={() => setPaidAmount(grandTotal)}
                      className="rounded-lg bg-[#FCE4EF] px-2.5 py-1 text-[11px] font-semibold text-[#E60073] cursor-pointer"
                    >
                      Uang Pas
                    </button>
                    {[50000, 100000, 150000, 200000, 500000]
                      .filter((v) => v >= grandTotal)
                      .slice(0, 4)
                      .map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => setPaidAmount(v)}
                          className="rounded-lg bg-slate-100 hover:bg-slate-200 px-2.5 py-1 text-[11px] font-semibold text-[#29213A] cursor-pointer"
                        >
                          {v / 1000}rb
                        </button>
                      ))}
                  </div>
                )}
                {paidAmount > grandTotal && (
                  <p className="text-xs text-emerald-700 font-semibold mt-1 tabular-nums">
                    Kembalian: {formatRupiah(paidAmount - grandTotal)}
                  </p>
                )}
                {paymentMethod === 'Tunai' && (
                  <p className={`text-[11px] mt-1 font-medium ${activeDrawer ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {activeDrawer
                      ? `Masuk otomatis ke laci ${activeDrawer.session_code}.`
                      : 'Tip: Buka laci uang fisik di atas agar penjualan tunai tercatat di Z-Report.'}
                  </p>
                )}
              </div>
            )}
            {paymentMethod === 'Kombinasi' && cashSplit > 0 && (
              <p className={`text-[11px] font-medium ${activeDrawer ? 'text-emerald-700' : 'text-amber-700'}`}>
                {activeDrawer
                  ? `Porsi tunai (${formatRupiah(cashSplit)}) masuk otomatis ke laci ${activeDrawer.session_code}.`
                  : 'Tip: Buka laci uang fisik di atas agar porsi tunai tercatat di Z-Report.'}
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={submitting || cart.length === 0}
            onClick={handleCheckout}
            className="w-full rounded-full bcm-sidebar-active py-3 text-sm font-bold text-white shadow-md hover:opacity-95 disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Memproses...' : 'Bayar & Cetak Struk'}
          </button>
        </div>
      </div>

      {/* Receipt Print Modal */}
      {receipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#29213A]/50 p-4 print:static print:bg-white print:p-0 print:block">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-[#F6D5E5] print:mx-auto print:shadow-none print:border-0">
            <div className="flex justify-between items-start mb-3 no-print">
              <h3 className="font-bold text-[#29213A]">Struk Transaksi</h3>
              <button type="button" onClick={() => setReceipt(null)} className="text-slate-400 cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            <div className="text-center border-b border-dashed border-slate-300 pb-3 mb-3">
              <p className="font-display text-lg font-bold text-[#E60073]">{settings?.company_name || 'Beauty Care Me'}</p>
              <p className="text-xs text-slate-500">{settings?.address}</p>
              <p className="text-xs font-mono-num mt-1">{receipt.invoice_number}</p>
              <p className="text-[11px] text-slate-500">{formatTanggalWaktuID(receipt.created_at)}</p>
            </div>
            <div className="space-y-1.5 text-xs border-b border-dashed border-slate-300 pb-3 mb-3">
              {receipt.items.map((it, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>{it.item_name} x{it.quantity}</span>
                  <span className="tabular-nums">{formatRupiah(it.subtotal)}</span>
                </div>
              ))}
            </div>
            <div className="space-y-1 text-xs mb-4">
              <div className="flex justify-between font-bold text-sm"><span>Total</span><span className="tabular-nums">{formatRupiah(receipt.total_amount)}</span></div>
              <div className="flex justify-between"><span>Bayar ({receipt.payment_method})</span><span className="tabular-nums">{formatRupiah(receipt.paid_amount)}</span></div>
              <div className="flex justify-between"><span>Kembalian</span><span className="tabular-nums">{formatRupiah(receipt.change_amount)}</span></div>
            </div>
            <p className="text-[11px] text-center text-slate-500 mb-4">{settings?.receipt_footer}</p>
            <div className="flex gap-2 no-print">
              <button type="button" onClick={() => window.print()} className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-[#E60073] py-2 text-xs font-semibold text-white cursor-pointer">
                <Printer className="h-3.5 w-3.5" /> Cetak Struk
              </button>
              <button type="button" onClick={() => setReceipt(null)} className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold cursor-pointer">
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
