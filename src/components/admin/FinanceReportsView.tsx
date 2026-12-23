import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { ChartConfiguration } from 'chart.js';
import { Download, Printer } from 'lucide-react';
import type { CashBankAccount, ExpenseRecord, JournalRecord } from '../../types';
import { apiFetch } from '../../lib/api';
import { exportToCsv, formatRupiah, formatTanggalID } from '../../utils/format';
import { ChartCanvas } from '../ChartCanvas';

interface FinanceSummary {
  profitLoss: {
    salonRevenue: number;
    productRevenue: number;
    weddingRevenue: number;
    otherRevenue: number;
    totalRevenue: number;
    totalExpenses: number;
    expensesByCategory: Record<string, number>;
    netProfit: number;
  };
  balanceSheet: {
    assets: {
      kas: number;
      bank: number;
      piutangWedding: number;
      persediaan: number;
      totalAssets: number;
    };
    liabilities: {
      utangVendor: number;
      totalLiabilities: number;
    };
    equity: {
      modal: number;
      labaBerjalan: number;
      totalEquity: number;
    };
  };
  cashFlow: {
    kasBalance: number;
    bankBalance: number;
    totalLiquidity: number;
    cashIn: number;
    cashOut: number;
    netCashFlow: number;
  };
  cashBankAccounts: CashBankAccount[];
  journals: JournalRecord[];
  expenses: ExpenseRecord[];
}

interface PayrollDivisionReport {
  division: string;
  slips: number;
  baseSalary: number;
  allowance: number;
  bonus: number;
  commission: number;
  deduction: number;
  netSalary: number;
}

interface ReportsPayload {
  topServices: { name: string; qty: number; revenue: number }[];
  topProducts: { name: string; qty: number; revenue: number }[];
  therapistPerformance: { name: string; services: number; revenue: number; commission: number }[];
  projectProfits: { id: string; project_name: string; event_date: string; revenue: number; paid: number; receivable: number; total_cost: number; profit: number }[];
  payrollByDivision?: PayrollDivisionReport[];
  payrollTotals?: {
    slips: number;
    baseSalary: number;
    allowance: number;
    bonus: number;
    commission: number;
    deduction: number;
    netSalary: number;
  };
  inventoryValuation: number;
}

export function ExpensesView({
  onNotify,
  onChanged,
}: {
  onNotify: (type: 'success' | 'error' | 'warning', message: string) => void;
  onChanged: () => void;
}) {
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [form, setForm] = useState({ business_unit: 'SALON', category: 'Operasional', description: '', amount: 0, account_id: 'ACC-KAS' });

  const load = async () => {
    setSummary(await apiFetch<FinanceSummary>('/api/finance/summary'));
  };
  useEffect(() => { void load(); }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/expenses', { method: 'POST', body: JSON.stringify(form) });
      setForm({ ...form, description: '', amount: 0 });
      onNotify('success', 'Pengeluaran berhasil dicatat & dijurnal otomatis.');
      void load();
      onChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mencatat pengeluaran.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#29213A]">Pengeluaran Operasional</h1>
          <p className="text-xs text-[#594A6B]">Otomatis mengurangi saldo Kas/Bank dan membuat jurnal akuntansi berimbang.</p>
        </div>
        {summary && (
          <button
            type="button"
            onClick={() => exportToCsv('pengeluaran-bcm.csv', summary.expenses as unknown as Record<string, unknown>[])}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E6C5D5] bg-white px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" /> Ekspor CSV
          </button>
        )}
      </div>

      <form onSubmit={submit} className="rounded-2xl bg-white p-4 bcm-soft-border grid grid-cols-1 sm:grid-cols-6 gap-2.5 text-xs">
        <select value={form.business_unit} onChange={(e) => setForm({ ...form, business_unit: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-2 py-2">
          <option value="SALON">Unit Salon</option>
          <option value="WEDDING">Unit Wedding</option>
          <option value="UMUM">Umum</option>
        </select>
        <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-2 py-2">
          {['Operasional', 'Pembelian Produk', 'Gaji Karyawan', 'Komisi Terapis', 'Pembayaran Vendor', 'Transportasi', 'Sewa', 'Listrik dan Air', 'Biaya Lainnya'].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <input required placeholder="Deskripsi pengeluaran" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
        <input required type="number" min={1} placeholder="Nominal Rp" value={form.amount || ''} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
        <select value={form.account_id} onChange={(e) => setForm({ ...form, account_id: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-2 py-2">
          {summary?.cashBankAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <button type="submit" className="rounded-xl bg-[#E60073] text-white font-semibold py-2 cursor-pointer">+ Catat</button>
      </form>

      <div className="rounded-2xl bg-white bcm-soft-border overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-[#FFF5FA] text-xs font-semibold text-[#594A6B] border-b border-[#FCE4EF]">
            <tr><th className="px-4 py-3">Tanggal</th><th className="px-4 py-3">Unit &amp; Kategori</th><th className="px-4 py-3">Deskripsi</th><th className="px-4 py-3">Sumber Dana</th><th className="px-4 py-3 text-right">Nominal</th></tr>
          </thead>
          <tbody className="divide-y divide-[#FCE4EF]">
            {!summary || summary.expenses.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">Belum ada pengeluaran tercatat.</td></tr>
            ) : summary.expenses.map((ex) => (
              <tr key={ex.id}>
                <td className="px-4 py-2.5 text-xs whitespace-nowrap">{formatTanggalID(ex.expense_date)}</td>
                <td className="px-4 py-2.5 text-xs"><span className="font-semibold text-[#7B2CBF]">{ex.business_unit}</span> · {ex.category}</td>
                <td className="px-4 py-2.5">{ex.description}</td>
                <td className="px-4 py-2.5 text-xs">{ex.account_name}</td>
                <td className="px-4 py-2.5 text-right tabular-nums font-bold text-rose-600">{formatRupiah(ex.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function FinanceBalanceView({
  onNotify,
  onChanged,
}: {
  onNotify: (type: 'success' | 'error' | 'warning', message: string) => void;
  onChanged: () => void;
}) {
  const [unit, setUnit] = useState('ALL');
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [transferForm, setTransferForm] = useState({ from_account_id: 'ACC-KAS', to_account_id: 'ACC-BCA', amount: 0, notes: '' });
  const [capitalAmount, setCapitalAmount] = useState(0);

  const load = async (u = unit) => {
    setSummary(await apiFetch<FinanceSummary>(`/api/finance/summary?unit=${encodeURIComponent(u)}`));
  };
  useEffect(() => { void load(unit); }, [unit]);

  const handleTransfer = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/finance/transfer', { method: 'POST', body: JSON.stringify(transferForm) });
      setTransferForm({ ...transferForm, amount: 0, notes: '' });
      onNotify('success', 'Transfer antar rekening berhasil dijurnal.');
      void load(unit);
      onChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal transfer saldo.');
    }
  };

  const handleCapital = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/finance/capital', { method: 'POST', body: JSON.stringify({ account_id: 'ACC-BCA', amount: capitalAmount, description: 'Setoran Modal Tambahan' }) });
      setCapitalAmount(0);
      onNotify('success', 'Setoran modal tercatat & masuk neraca.');
      void load(unit);
      onChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mencatat modal.');
    }
  };

  if (!summary) return <p className="text-sm text-[#594A6B] py-8">Memuat neraca keuangan...</p>;

  const { profitLoss, balanceSheet, cashFlow } = summary;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#29213A]">Neraca Keuangan &amp; Jurnal Umum</h1>
          <p className="text-xs text-[#594A6B]">Laporan keuangan terintegrasi dengan prinsip debit-kredit seimbang.</p>
        </div>
        <div className="flex items-center gap-2 no-print">
          <select value={unit} onChange={(e) => setUnit(e.target.value)} className="rounded-xl border border-[#E6C5D5] bg-white px-3 py-1.5 text-xs font-semibold">
            <option value="ALL">Gabungan Salon &amp; WO</option>
            <option value="SALON">Unit Salon Saja</option>
            <option value="WEDDING">Unit Wedding Saja</option>
          </select>
          <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-full border border-[#E6C5D5] bg-white px-4 py-1.5 text-xs font-semibold cursor-pointer">
            <Printer className="h-3.5 w-3.5" /> Cetak PDF
          </button>
        </div>
      </div>

      {/* Rekening Kas & Bank */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {summary.cashBankAccounts.map((acc) => (
          <div key={acc.id} className="rounded-2xl bg-white p-4 bcm-soft-border">
            <p className="text-xs font-semibold text-[#7B2CBF]">{acc.type} · {acc.account_number}</p>
            <p className="text-sm font-bold text-[#29213A] mt-0.5">{acc.name}</p>
            <p className="text-xl font-bold text-[#E60073] tabular-nums mt-2">{formatRupiah(acc.balance)}</p>
          </div>
        ))}
      </div>

      {/* Neraca & Laba Rugi */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white p-5 bcm-soft-border space-y-2.5 text-sm">
          <h2 className="text-base font-bold text-[#29213A] border-b border-[#FCE4EF] pb-2">Laporan Laba Rugi ({unit})</h2>
          <div className="flex justify-between"><span>Pendapatan Layanan Salon</span><span className="tabular-nums">{formatRupiah(profitLoss.salonRevenue)}</span></div>
          <div className="flex justify-between"><span>Pendapatan Penjualan Produk</span><span className="tabular-nums">{formatRupiah(profitLoss.productRevenue)}</span></div>
          <div className="flex justify-between"><span>Pendapatan Wedding Organizer</span><span className="tabular-nums">{formatRupiah(profitLoss.weddingRevenue)}</span></div>
          <div className="flex justify-between font-bold border-t border-[#FCE4EF] pt-2"><span>Total Pendapatan</span><span className="tabular-nums text-emerald-700">{formatRupiah(profitLoss.totalRevenue)}</span></div>
          <div className="flex justify-between text-rose-600"><span>Total Beban &amp; Pengeluaran</span><span className="tabular-nums">-{formatRupiah(profitLoss.totalExpenses)}</span></div>
          <div className="flex justify-between text-base font-bold border-t-2 border-[#FCE4EF] pt-2">
            <span>Laba Bersih</span>
            <span className={`tabular-nums ${profitLoss.netProfit < 0 ? 'text-rose-600' : 'text-[#E60073]'}`}>{formatRupiah(profitLoss.netProfit)}</span>
          </div>
          <p className="text-xs text-[#594A6B] pt-2">Arus Kas Bersih: <strong className="tabular-nums">{formatRupiah(cashFlow.netCashFlow)}</strong></p>
        </div>

        <div className="rounded-2xl bg-white p-5 bcm-soft-border space-y-2.5 text-sm">
          <h2 className="text-base font-bold text-[#29213A] border-b border-[#FCE4EF] pb-2">Neraca Keuangan</h2>
          <p className="text-xs font-bold text-[#7B2CBF]">ASET</p>
          <div className="flex justify-between text-xs"><span>Kas Operasional</span><span className="tabular-nums">{formatRupiah(balanceSheet.assets.kas)}</span></div>
          <div className="flex justify-between text-xs"><span>Bank &amp; QRIS</span><span className="tabular-nums">{formatRupiah(balanceSheet.assets.bank)}</span></div>
          <div className="flex justify-between text-xs"><span>Piutang Usaha Wedding</span><span className="tabular-nums">{formatRupiah(balanceSheet.assets.piutangWedding)}</span></div>
          <div className="flex justify-between text-xs"><span>Persediaan Produk</span><span className="tabular-nums">{formatRupiah(balanceSheet.assets.persediaan)}</span></div>
          <div className="flex justify-between font-bold border-t border-[#FCE4EF] pt-1.5"><span>Total Aset</span><span className="tabular-nums">{formatRupiah(balanceSheet.assets.totalAssets)}</span></div>
          <p className="text-xs font-bold text-[#7B2CBF] pt-2">LIABILITAS &amp; EKUITAS</p>
          <div className="flex justify-between text-xs"><span>Utang Vendor Wedding</span><span className="tabular-nums">{formatRupiah(balanceSheet.liabilities.utangVendor)}</span></div>
          <div className="flex justify-between text-xs"><span>Ekuitas / Modal Bersih</span><span className="tabular-nums">{formatRupiah(balanceSheet.equity.totalEquity)}</span></div>
        </div>
      </div>

      {/* Transfer & Setoran Modal */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 no-print">
        <form onSubmit={handleTransfer} className="rounded-2xl bg-white p-4 bcm-soft-border space-y-2.5 text-xs">
          <p className="font-bold text-sm text-[#29213A]">Transfer Antar Rekening Kas/Bank</p>
          <div className="grid grid-cols-3 gap-2">
            <select value={transferForm.from_account_id} onChange={(e) => setTransferForm({ ...transferForm, from_account_id: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-2 py-2">
              {summary.cashBankAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
            <select value={transferForm.to_account_id} onChange={(e) => setTransferForm({ ...transferForm, to_account_id: e.target.value })} className="rounded-xl border border-[#E6C5D5] px-2 py-2">
              {summary.cashBankAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
            <input required type="number" min={1} placeholder="Nominal" value={transferForm.amount || ''} onChange={(e) => setTransferForm({ ...transferForm, amount: Number(e.target.value) })} className="rounded-xl border border-[#E6C5D5] px-3 py-2" />
          </div>
          <button type="submit" className="rounded-full bg-[#7B2CBF] px-4 py-1.5 text-white font-semibold cursor-pointer">Transfer Saldo</button>
        </form>

        <form onSubmit={handleCapital} className="rounded-2xl bg-white p-4 bcm-soft-border space-y-2.5 text-xs">
          <p className="font-bold text-sm text-[#29213A]">Catat Setoran Modal Awal / Tambahan</p>
          <div className="flex gap-2">
            <input required type="number" min={1} placeholder="Nominal setoran ke BCA" value={capitalAmount || ''} onChange={(e) => setCapitalAmount(Number(e.target.value))} className="flex-1 rounded-xl border border-[#E6C5D5] px-3 py-2" />
            <button type="submit" className="rounded-full bg-[#E60073] px-5 py-2 text-white font-semibold cursor-pointer">Posting Modal</button>
          </div>
        </form>
      </div>

      {/* Jurnal Umum */}
      <div className="rounded-2xl bg-white bcm-soft-border overflow-x-auto">
        <div className="px-4 py-3 border-b border-[#FCE4EF] flex justify-between items-center">
          <h3 className="text-sm font-bold text-[#29213A]">Jurnal Umum Otomatis</h3>
          <button
            type="button"
            onClick={() => exportToCsv('jurnal-umum-bcm.csv', summary.journals.map((j) => ({
              id: j.id,
              tanggal: j.journal_date,
              unit: j.business_unit,
              keterangan: j.description,
              debit: j.total_debit,
              kredit: j.total_credit,
            })))}
            className="text-xs font-semibold text-[#E60073] hover:underline cursor-pointer"
          >
            Unduh CSV
          </button>
        </div>
        <table className="w-full text-xs text-left">
          <thead className="bg-[#FFF5FA] text-[#594A6B] border-b border-[#FCE4EF]">
            <tr><th className="px-4 py-2.5">ID / Tanggal</th><th className="px-4 py-2.5">Unit</th><th className="px-4 py-2.5">Keterangan &amp; Akun</th><th className="px-4 py-2.5 text-right">Debit</th><th className="px-4 py-2.5 text-right">Kredit</th></tr>
          </thead>
          <tbody className="divide-y divide-[#FCE4EF]">
            {summary.journals.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">Belum ada jurnal diposting.</td></tr>
            ) : summary.journals.map((j) => (
              <tr key={j.id}>
                <td className="px-4 py-2.5 whitespace-nowrap"><span className="font-mono-num font-bold text-[#E60073]">{j.id}</span><br />{j.journal_date}</td>
                <td className="px-4 py-2.5 font-semibold text-[#7B2CBF]">{j.business_unit}</td>
                <td className="px-4 py-2.5">
                  <p className="font-semibold text-[#29213A]">{j.description}</p>
                  <p className="text-[11px] text-[#594A6B]">{j.lines.map((l) => `${l.account_name} (D:${l.debit.toLocaleString('id-ID')}/K:${l.credit.toLocaleString('id-ID')})`).join(' · ')}</p>
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums font-semibold">{formatRupiah(j.total_debit)}</td>
                <td className="px-4 py-2.5 text-right tabular-nums font-semibold">{formatRupiah(j.total_credit)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ReportsView() {
  const [reports, setReports] = useState<ReportsPayload | null>(null);
  const [summary, setSummary] = useState<FinanceSummary | null>(null);

  useEffect(() => {
    void Promise.all([
      apiFetch<ReportsPayload>('/api/reports'),
      apiFetch<FinanceSummary>('/api/finance/summary'),
    ]).then(([r, s]) => {
      setReports(r);
      setSummary(s);
    });
  }, []);

  const revenueMixConfig = useMemo<ChartConfiguration>(
    () => ({
      type: 'doughnut',
      data: {
        labels: ['Layanan Salon', 'Produk Retail', 'Wedding Organizer'],
        datasets: [
          {
            data: [
              summary?.profitLoss.salonRevenue || 0,
              summary?.profitLoss.productRevenue || 0,
              summary?.profitLoss.weddingRevenue || 0,
            ],
            backgroundColor: ['#E60073', '#D4A64A', '#7B2CBF'],
          },
        ],
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } },
    }),
    [summary]
  );

  if (!reports || !summary) return <p className="text-sm text-[#594A6B] py-8">Memuat laporan &amp; analitik...</p>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#29213A]">Laporan &amp; Analitik</h1>
          <p className="text-xs text-[#594A6B]">Performa layanan, produk terlaris, kinerja terapis, dan profitabilitas proyek wedding.</p>
        </div>
        <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-full bg-[#E60073] px-4 py-2 text-xs font-semibold text-white cursor-pointer no-print">
          <Printer className="h-3.5 w-3.5" /> Cetak Laporan
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 rounded-2xl bg-white p-5 bcm-soft-border">
          <h2 className="text-sm font-bold text-[#29213A] mb-3">Komposisi Pendapatan per Unit</h2>
          <ChartCanvas config={revenueMixConfig} height={220} />
        </div>
        <div className="lg:col-span-7 rounded-2xl bg-white p-5 bcm-soft-border">
          <h2 className="text-sm font-bold text-[#29213A] mb-3">Kinerja Terapis &amp; Komisi</h2>
          <table className="w-full text-xs text-left">
            <thead className="border-b border-[#FCE4EF] text-[#594A6B]">
              <tr><th className="py-2">Nama</th><th className="py-2 text-right">Layanan</th><th className="py-2 text-right">Omzet</th><th className="py-2 text-right">Komisi</th></tr>
            </thead>
            <tbody className="divide-y divide-[#FCE4EF]">
              {reports.therapistPerformance.length === 0 ? (
                <tr><td colSpan={4} className="py-6 text-center text-slate-400">Belum ada data transaksi terapis.</td></tr>
              ) : reports.therapistPerformance.map((tp) => (
                <tr key={tp.name}>
                  <td className="py-2 font-semibold">{tp.name}</td>
                  <td className="py-2 text-right tabular-nums">{tp.services}</td>
                  <td className="py-2 text-right tabular-nums">{formatRupiah(tp.revenue)}</td>
                  <td className="py-2 text-right tabular-nums text-[#E60073] font-bold">{formatRupiah(tp.commission)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white p-5 bcm-soft-border">
          <h2 className="text-sm font-bold text-[#29213A] mb-3">Layanan Salon Paling Populer</h2>
          {reports.topServices.length === 0 ? <p className="text-xs text-slate-400">Belum ada data.</p> : reports.topServices.map((s) => (
            <div key={s.name} className="flex justify-between py-1.5 text-xs border-b border-[#FCE4EF] last:border-0">
              <span>{s.name} ({s.qty}x)</span>
              <span className="font-bold tabular-nums">{formatRupiah(s.revenue)}</span>
            </div>
          ))}
        </div>
        <div className="rounded-2xl bg-white p-5 bcm-soft-border">
          <h2 className="text-sm font-bold text-[#29213A] mb-3">Keuntungan per Proyek Wedding</h2>
          {reports.projectProfits.length === 0 ? <p className="text-xs text-slate-400">Belum ada proyek wedding.</p> : reports.projectProfits.map((p) => (
            <div key={p.id} className="flex justify-between py-1.5 text-xs border-b border-[#FCE4EF] last:border-0">
              <span>{p.project_name}</span>
              <span className="font-bold text-emerald-700 tabular-nums">{formatRupiah(p.profit)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-white p-5 bcm-soft-border space-y-3 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#29213A]">Rekap Payroll &amp; Pengeluaran per Golongan / Bidang</h2>
            <p className="text-[11px] text-[#594A6B]">Terintegrasi langsung dari pembayaran slip gaji, komisi, bonus, dan pencatatan beban di Pengeluaran &amp; Jurnal Umum.</p>
          </div>
          {reports.payrollByDivision && reports.payrollByDivision.length > 0 && (
            <button
              type="button"
              onClick={() =>
                exportToCsv(
                  'laporan-payroll-bidang-bcm.csv',
                  reports.payrollByDivision!.map((r) => ({
                    bidang: r.division,
                    jumlah_slip: r.slips,
                    gaji_pokok: r.baseSalary,
                    tunjangan: r.allowance,
                    bonus: r.bonus,
                    komisi: r.commission,
                    potongan: r.deduction,
                    total_dibayar: r.netSalary,
                  }))
                )
              }
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E6C5D5] bg-white px-3.5 py-1.5 text-xs font-semibold cursor-pointer no-print"
            >
              <Download className="h-3.5 w-3.5" /> Ekspor CSV
            </button>
          )}
        </div>
        <table className="w-full text-xs text-left">
          <thead className="bg-[#FFF5FA] text-[#594A6B] border-b border-[#FCE4EF]">
            <tr>
              <th className="px-3 py-2.5">Golongan / Bidang</th>
              <th className="px-3 py-2.5 text-center">Slip</th>
              <th className="px-3 py-2.5 text-right">Gaji Pokok</th>
              <th className="px-3 py-2.5 text-right">Tunjangan</th>
              <th className="px-3 py-2.5 text-right">Bonus</th>
              <th className="px-3 py-2.5 text-right">Komisi</th>
              <th className="px-3 py-2.5 text-right">Potongan</th>
              <th className="px-3 py-2.5 text-right">Total Dibayar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#FCE4EF]">
            {!reports.payrollByDivision || reports.payrollByDivision.length === 0 ? (
              <tr><td colSpan={8} className="py-6 text-center text-slate-400">Belum ada data payroll tercatat.</td></tr>
            ) : (
              reports.payrollByDivision.map((row) => (
                <tr key={row.division}>
                  <td className="px-3 py-2 font-semibold text-[#29213A]">{row.division}</td>
                  <td className="px-3 py-2 text-center tabular-nums">{row.slips}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatRupiah(row.baseSalary)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatRupiah(row.allowance)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatRupiah(row.bonus)}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-[#E60073] font-semibold">{formatRupiah(row.commission)}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-rose-600">{row.deduction > 0 ? `-${formatRupiah(row.deduction)}` : '-'}</td>
                  <td className="px-3 py-2 text-right tabular-nums font-bold">{formatRupiah(row.netSalary)}</td>
                </tr>
              ))
            )}
          </tbody>
          {reports.payrollTotals && reports.payrollTotals.slips > 0 && (
            <tfoot className="bg-[#FFF8FB] border-t-2 border-[#FCE4EF] font-bold text-[#29213A]">
              <tr>
                <td className="px-3 py-2.5">TOTAL PAYROLL</td>
                <td className="px-3 py-2.5 text-center tabular-nums">{reports.payrollTotals.slips}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatRupiah(reports.payrollTotals.baseSalary)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatRupiah(reports.payrollTotals.allowance)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatRupiah(reports.payrollTotals.bonus)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums text-[#E60073]">{formatRupiah(reports.payrollTotals.commission)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums text-rose-600">{reports.payrollTotals.deduction > 0 ? `-${formatRupiah(reports.payrollTotals.deduction)}` : '-'}</td>
                <td className="px-3 py-2.5 text-right tabular-nums text-[#7B2CBF]">{formatRupiah(reports.payrollTotals.netSalary)}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
