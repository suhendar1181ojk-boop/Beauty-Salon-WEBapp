import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Calculator,
  CheckCircle2,
  Download,
  History,
  KeyRound,
  Lock,
  Printer,
  Unlock,
  Wallet,
  X,
} from 'lucide-react';
import type {
  CashDrawerDenomination,
  CashDrawerMovementRecord,
  CashDrawerSessionRecord,
  SettingsRecord,
} from '../../types';
import { apiFetch } from '../../lib/api';
import { exportToCsv, formatRupiah, formatTanggalWaktuID } from '../../utils/format';
import { AppWatermark } from '../AppWatermark';
import { BrandLogo } from '../BrandLogo';

const IDR_DENOMINATIONS = [100000, 75000, 50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100];

const MOVEMENT_LABELS: Record<CashDrawerMovementRecord['type'], { label: string; badge: string }> = {
  OPENING: { label: 'Modal Awal', badge: 'bg-sky-50 text-sky-700' },
  SALE_CASH: { label: 'Penjualan Tunai', badge: 'bg-emerald-50 text-emerald-700' },
  CASH_IN: { label: 'Kas Masuk', badge: 'bg-teal-50 text-teal-700' },
  CASH_OUT: { label: 'Kas Keluar', badge: 'bg-rose-50 text-rose-700' },
  VOID_REFUND: { label: 'Refund Void', badge: 'bg-amber-50 text-amber-700' },
  OPEN_MANUAL: { label: 'Buka Manual', badge: 'bg-purple-50 text-[#7B2CBF]' },
  CLOSING: { label: 'Tutup Shift', badge: 'bg-slate-100 text-slate-700' },
};

interface CashDrawerApiResponse {
  activeSession: CashDrawerSessionRecord | null;
  activeMovements: CashDrawerMovementRecord[];
  history: CashDrawerSessionRecord[];
  kasBalance: number;
  bcaBalance: number;
}

interface CashDrawerPanelProps {
  refreshKey: number;
  settings?: SettingsRecord | null;
  onNotify: (type: 'success' | 'error' | 'warning', message: string) => void;
  onChanged: () => void;
  onActiveChange?: (active: CashDrawerSessionRecord | null) => void;
  onReportPrintModeChange?: (open: boolean) => void;
}

function DenominationGrid({
  counts,
  onChange,
}: {
  counts: Record<number, number>;
  onChange: (value: number, count: number) => void;
}) {
  const total = IDR_DENOMINATIONS.reduce((sum, val) => sum + val * Math.max(0, counts[val] || 0), 0);
  return (
    <div className="rounded-xl bg-[#FFF8FB] border border-[#FCE4EF] p-3 space-y-2 text-xs">
      <div className="flex items-center justify-between">
        <span className="font-bold text-[#7B2CBF] inline-flex items-center gap-1">
          <Calculator className="h-3.5 w-3.5" /> Hitung Pecahan Uang (IDR)
        </span>
        <span className="font-bold text-[#E60073] tabular-nums">{formatRupiah(total)}</span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {IDR_DENOMINATIONS.map((val) => {
          const cnt = counts[val] || 0;
          return (
            <div key={val} className="flex items-center justify-between gap-1.5 rounded-lg bg-white border border-[#E6C5D5] px-2 py-1">
              <span className="font-mono-num text-[11px] font-semibold text-[#29213A] whitespace-nowrap">
                {val >= 1000 ? `${val / 1000}rb` : val}
              </span>
              <div className="flex items-center gap-1">
                <span className="text-[10px] text-slate-400">×</span>
                <input
                  type="number"
                  min={0}
                  value={cnt || ''}
                  onChange={(e) => onChange(val, Math.max(0, Math.floor(Number(e.target.value || 0))))}
                  placeholder="0"
                  className="w-12 rounded border border-[#FCE4EF] px-1.5 py-0.5 text-right tabular-nums text-xs"
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function countsToDenominations(counts: Record<number, number>): CashDrawerDenomination[] {
  return IDR_DENOMINATIONS.map((value) => ({ value, count: Math.max(0, counts[value] || 0) })).filter(
    (d) => d.count > 0
  );
}

function sumCounts(counts: Record<number, number>): number {
  return IDR_DENOMINATIONS.reduce((s, val) => s + val * Math.max(0, counts[val] || 0), 0);
}

export function CashDrawerPanel({
  refreshKey,
  settings,
  onNotify,
  onChanged,
  onActiveChange,
  onReportPrintModeChange,
}: CashDrawerPanelProps) {
  const [data, setData] = useState<CashDrawerApiResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const [openModal, setOpenModal] = useState(false);
  const [openAmount, setOpenAmount] = useState(500000);
  const [openNotes, setOpenNotes] = useState('');
  const [openUseDenom, setOpenUseDenom] = useState(false);
  const [openCounts, setOpenCounts] = useState<Record<number, number>>({});

  const [moveModal, setMoveModal] = useState(false);
  const [moveType, setMoveType] = useState<'CASH_IN' | 'CASH_OUT'>('CASH_OUT');
  const [moveAmount, setMoveAmount] = useState(0);
  const [moveReason, setMoveReason] = useState('');
  const [moveRecordExpense, setMoveRecordExpense] = useState(true);
  const [moveCategory, setMoveCategory] = useState('Operasional');

  const [kickModal, setKickModal] = useState(false);
  const [kickReason, setKickReason] = useState('Tukar uang kembalian');

  const [closeModal, setCloseModal] = useState(false);
  const [closeActual, setCloseActual] = useState(0);
  const [closeUseDenom, setCloseUseDenom] = useState(true);
  const [closeCounts, setCloseCounts] = useState<Record<number, number>>({});
  const [closeDeposit, setCloseDeposit] = useState(0);
  const [closeDepositNotes, setCloseDepositNotes] = useState('');
  const [closeNotes, setCloseNotes] = useState('');

  const [historyModal, setHistoryModal] = useState(false);
  const [reportTarget, setReportTarget] = useState<{
    session: CashDrawerSessionRecord;
    movements: CashDrawerMovementRecord[];
  } | null>(null);

  const [submitting, setSubmitting] = useState(false);

  const loadDrawer = async () => {
    try {
      const res = await apiFetch<CashDrawerApiResponse>('/api/cash-drawer');
      setData(res);
      onActiveChange?.(res.activeSession);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memuat status laci kasir.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDrawer();
  }, [refreshKey]);

  useEffect(() => {
    onReportPrintModeChange?.(Boolean(reportTarget));
  }, [reportTarget, onReportPrintModeChange]);

  const active = data?.activeSession || null;
  const activeMovements = data?.activeMovements || [];

  const handleOpenSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const finalCash = openUseDenom ? sumCounts(openCounts) : openAmount;
      await apiFetch('/api/cash-drawer/open', {
        method: 'POST',
        body: JSON.stringify({
          opening_cash: finalCash,
          opening_denominations: openUseDenom ? countsToDenominations(openCounts) : [],
          opening_notes: openNotes,
        }),
      });
      onNotify('success', `Laci uang fisik dibuka dengan modal awal ${formatRupiah(finalCash)}.`);
      setOpenModal(false);
      setOpenNotes('');
      setOpenCounts({});
      await loadDrawer();
      onChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal membuka laci kasir.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMoveSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch('/api/cash-drawer/movement', {
        method: 'POST',
        body: JSON.stringify({
          type: moveType,
          amount: moveAmount,
          reason: moveReason,
          record_expense: moveType === 'CASH_OUT' && moveRecordExpense,
          category: moveCategory,
        }),
      });
      onNotify(
        'success',
        `${moveType === 'CASH_IN' ? 'Kas Masuk' : 'Kas Keluar'} sebesar ${formatRupiah(moveAmount)} berhasil dicatat di laci.`
      );
      setMoveModal(false);
      setMoveAmount(0);
      setMoveReason('');
      await loadDrawer();
      onChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mencatat mutasi laci.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleKickSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch('/api/cash-drawer/kick', {
        method: 'POST',
        body: JSON.stringify({ reason: kickReason }),
      });
      onNotify('success', `Perintah buka laci fisik dicatat (${kickReason}).`);
      setKickModal(false);
      await loadDrawer();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mencatat buka laci.');
    } finally {
      setSubmitting(false);
    }
  };

  const openCloseDialog = () => {
    if (!active) return;
    setCloseActual(active.expected_cash);
    setCloseCounts({});
    setCloseUseDenom(false);
    setCloseDeposit(0);
    setCloseDepositNotes('');
    setCloseNotes('');
    setCloseModal(true);
  };

  const closeCalculatedActual = closeUseDenom ? sumCounts(closeCounts) : closeActual;
  const closeVariance = active ? closeCalculatedActual - active.expected_cash : 0;

  const handleCloseSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!active) return;
    setSubmitting(true);
    try {
      const res = await apiFetch<{
        session: CashDrawerSessionRecord;
        movements: CashDrawerMovementRecord[];
      }>('/api/cash-drawer/close', {
        method: 'POST',
        body: JSON.stringify({
          actual_cash: closeCalculatedActual,
          closing_denominations: closeUseDenom ? countsToDenominations(closeCounts) : [],
          deposit_amount: closeDeposit,
          deposit_notes: closeDepositNotes,
          closing_notes: closeNotes,
        }),
      });
      onNotify(
        res.session.variance === 0 ? 'success' : 'warning',
        `Shift ${res.session.session_code} ditutup. Selisih: ${formatRupiah(res.session.variance)}.`
      );
      setCloseModal(false);
      setReportTarget(res);
      await loadDrawer();
      onChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menutup laci kasir.');
    } finally {
      setSubmitting(false);
    }
  };

  const viewSessionReport = async (sessionId: string) => {
    try {
      const res = await apiFetch<{
        session: CashDrawerSessionRecord;
        movements: CashDrawerMovementRecord[];
      }>(`/api/cash-drawer/${sessionId}/movements`);
      setHistoryModal(false);
      setReportTarget(res);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memuat detail Z-Report.');
    }
  };

  const netInOut = useMemo(() => (active ? active.cash_in - active.cash_out - active.cash_refund : 0), [active]);

  if (loading) {
    return (
      <div className="rounded-2xl bg-white p-3.5 bcm-soft-border text-xs text-[#594A6B] no-print">
        Memuat status laci uang fisik...
      </div>
    );
  }

  return (
    <>
      {/* TOP CASH DRAWER BAR */}
      <div className="no-print">
        {!active ? (
          <div className="rounded-2xl bg-gradient-to-r from-[#FFF5FA] to-[#F7EEFF] border border-[#F6D5E5] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#29213A]">Laci Uang Fisik (Cash Drawer) Belum Dibuka</p>
                <p className="text-xs text-[#594A6B]">
                  Buka shift untuk mencatat modal awal, penjualan tunai, uang keluar/masuk, dan hitung selisih tutup kasir.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setHistoryModal(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E6C5D5] bg-white px-4 py-2 text-xs font-semibold text-[#29213A] hover:bg-pink-50 cursor-pointer"
              >
                <History className="h-3.5 w-3.5" /> Riwayat Shift
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpenAmount(500000);
                  setOpenUseDenom(false);
                  setOpenCounts({});
                  setOpenModal(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#E60073] px-4 py-2 text-xs font-bold text-white hover:bg-[#C20060] shadow-sm cursor-pointer"
              >
                <Unlock className="h-3.5 w-3.5" /> Buka Laci &amp; Isi Modal Awal
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-white bcm-soft-border bcm-card-shadow p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#FCE4EF] pb-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                  <Unlock className="h-3 w-3" /> Laci Terbuka
                </span>
                <span className="font-mono-num text-xs font-bold text-[#E60073]">{active.session_code}</span>
                <span className="text-xs text-[#594A6B]">
                  Kasir: <strong className="text-[#29213A]">{active.opened_by_name}</strong> · {formatTanggalWaktuID(active.opened_at)}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setKickReason('Tukar uang kembalian');
                    setKickModal(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-purple-50 text-[#7B2CBF] border border-purple-200 px-3 py-1.5 text-[11px] font-bold hover:bg-purple-100 cursor-pointer"
                >
                  <KeyRound className="h-3.5 w-3.5" /> Buka Laci Fisik
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoveType('CASH_OUT');
                    setMoveAmount(0);
                    setMoveReason('');
                    setMoveRecordExpense(true);
                    setMoveModal(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#FFF5FA] text-[#E60073] border border-[#F6D5E5] px-3 py-1.5 text-[11px] font-bold hover:bg-[#FCE4EF] cursor-pointer"
                >
                  <Wallet className="h-3.5 w-3.5" /> Kas Masuk / Keluar
                </button>
                <button
                  type="button"
                  onClick={() => setReportTarget({ session: active, movements: activeMovements })}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E6C5D5] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#29213A] hover:bg-slate-50 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" /> Log / X-Report
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryModal(true)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E6C5D5] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#29213A] hover:bg-slate-50 cursor-pointer"
                >
                  <History className="h-3.5 w-3.5" /> Riwayat
                </button>
                <button
                  type="button"
                  onClick={openCloseDialog}
                  className="inline-flex items-center gap-1 rounded-full bg-[#29213A] text-white px-3.5 py-1.5 text-[11px] font-bold hover:bg-[#3A2F52] cursor-pointer"
                >
                  <Lock className="h-3.5 w-3.5" /> Tutup Laci
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 text-xs">
              <div className="rounded-xl bg-[#FFF8FB] px-3 py-2">
                <p className="text-[10px] text-[#594A6B] font-medium">Modal Awal</p>
                <p className="font-bold tabular-nums text-[#29213A] mt-0.5">{formatRupiah(active.opening_cash)}</p>
              </div>
              <div className="rounded-xl bg-emerald-50/70 px-3 py-2">
                <p className="text-[10px] text-emerald-700 font-medium">Penjualan Tunai</p>
                <p className="font-bold tabular-nums text-emerald-800 mt-0.5">+{formatRupiah(active.cash_sales)}</p>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2">
                <p className="text-[10px] text-[#594A6B] font-medium">Kas Masuk / Keluar</p>
                <p className={`font-bold tabular-nums mt-0.5 ${netInOut < 0 ? 'text-rose-600' : 'text-teal-700'}`}>
                  {netInOut >= 0 ? '+' : ''}
                  {formatRupiah(netInOut)}
                </p>
              </div>
              <div className="rounded-xl bg-purple-50/70 px-3 py-2">
                <p className="text-[10px] text-[#7B2CBF] font-medium">Buka Laci Manual</p>
                <p className="font-bold tabular-nums text-[#7B2CBF] mt-0.5">{active.manual_open_count} kali</p>
              </div>
              <div className="col-span-2 md:col-span-1 rounded-xl bg-gradient-to-br from-[#E60073] to-[#FF3D9A] text-white px-3 py-2">
                <p className="text-[10px] text-white/85 font-medium">Saldo Laci Seharusnya</p>
                <p className="font-bold text-sm tabular-nums mt-0.5">{formatRupiah(active.expected_cash)}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* MODAL BUKA LACI */}
      {openModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#29213A]/50 p-4 overflow-y-auto no-print">
          <form
            onSubmit={handleOpenSubmit}
            className="w-full max-w-xl rounded-2xl bg-white p-6 space-y-4 shadow-2xl bcm-soft-border my-8"
          >
            <div className="flex items-start justify-between border-b border-[#FCE4EF] pb-3">
              <div>
                <h3 className="text-lg font-bold text-[#29213A]">Buka Laci Uang Fisik</h3>
                <p className="text-xs text-[#594A6B]">Masukkan modal awal uang tunai (float) di dalam laci kasir.</p>
              </div>
              <button type="button" onClick={() => setOpenModal(false)} className="text-slate-400 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex gap-2 text-xs">
              <button
                type="button"
                onClick={() => setOpenUseDenom(false)}
                className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                  !openUseDenom ? 'bg-[#E60073] text-white' : 'bg-[#FFF5FA] text-[#29213A]'
                }`}
              >
                Input Nominal Langsung
              </button>
              <button
                type="button"
                onClick={() => setOpenUseDenom(true)}
                className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                  openUseDenom ? 'bg-[#E60073] text-white' : 'bg-[#FFF5FA] text-[#29213A]'
                }`}
              >
                Hitung Pecahan Uang
              </button>
            </div>

            {!openUseDenom ? (
              <div className="space-y-2">
                <label className="text-xs font-semibold block">Modal Awal (Rp)</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={openAmount}
                  onChange={(e) => setOpenAmount(Number(e.target.value || 0))}
                  className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2 text-base font-bold tabular-nums"
                />
                <div className="flex flex-wrap gap-1.5">
                  {[200000, 300000, 500000, 1000000, 1500000].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setOpenAmount(v)}
                      className="rounded-lg bg-[#FCE4EF] px-2.5 py-1 text-[11px] font-semibold text-[#E60073] cursor-pointer"
                    >
                      {formatRupiah(v)}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <DenominationGrid
                counts={openCounts}
                onChange={(val, cnt) => setOpenCounts((prev) => ({ ...prev, [val]: cnt }))}
              />
            )}

            <div>
              <label className="text-xs font-semibold block mb-1">Catatan Buka Shift (opsional)</label>
              <input
                value={openNotes}
                onChange={(e) => setOpenNotes(e.target.value)}
                placeholder="mis. Pecahan kecil cukup untuk shift pagi"
                className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setOpenModal(false)}
                className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-full bg-[#E60073] px-5 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Membuka...' : `Buka Laci (${formatRupiah(openUseDenom ? sumCounts(openCounts) : openAmount)})`}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL KAS MASUK / KELUAR */}
      {moveModal && active && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#29213A]/50 p-4 overflow-y-auto no-print">
          <form
            onSubmit={handleMoveSubmit}
            className="w-full max-w-md rounded-2xl bg-white p-6 space-y-4 shadow-2xl bcm-soft-border"
          >
            <div className="flex items-start justify-between border-b border-[#FCE4EF] pb-3">
              <div>
                <h3 className="text-lg font-bold text-[#29213A]">Kas Masuk / Keluar Laci</h3>
                <p className="text-xs text-[#594A6B]">Shift {active.session_code} · Saldo saat ini {formatRupiah(active.expected_cash)}</p>
              </div>
              <button type="button" onClick={() => setMoveModal(false)} className="text-slate-400 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setMoveType('CASH_IN')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2.5 font-bold cursor-pointer ${
                  moveType === 'CASH_IN'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-[#29213A] border-[#E6C5D5]'
                }`}
              >
                <ArrowDownCircle className="h-4 w-4" /> Kas Masuk
              </button>
              <button
                type="button"
                onClick={() => setMoveType('CASH_OUT')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2.5 font-bold cursor-pointer ${
                  moveType === 'CASH_OUT'
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-white text-[#29213A] border-[#E6C5D5]'
                }`}
              >
                <ArrowUpCircle className="h-4 w-4" /> Kas Keluar
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">Nominal (Rp)</label>
                <input
                  type="number"
                  min={100}
                  required
                  value={moveAmount || ''}
                  onChange={(e) => setMoveAmount(Number(e.target.value || 0))}
                  placeholder="mis. 50000"
                  className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2 text-sm font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Keterangan / Alasan</label>
                <input
                  required
                  value={moveReason}
                  onChange={(e) => setMoveReason(e.target.value)}
                  placeholder={moveType === 'CASH_IN' ? 'mis. Tambah uang pecahan kembalian' : 'mis. Beli air mineral & tisu salon'}
                  className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2"
                />
              </div>
              {moveType === 'CASH_OUT' && (
                <div className="rounded-xl bg-[#FFF5FA] border border-[#FCE4EF] p-3 space-y-2">
                  <label className="flex items-center gap-2 font-medium text-[#29213A]">
                    <input
                      type="checkbox"
                      checked={moveRecordExpense}
                      onChange={(e) => setMoveRecordExpense(e.target.checked)}
                    />
                    Catat otomatis ke Pengeluaran &amp; Jurnal Umum (Kas Operasional)
                  </label>
                  {moveRecordExpense && (
                    <select
                      value={moveCategory}
                      onChange={(e) => setMoveCategory(e.target.value)}
                      className="w-full rounded-lg border border-[#E6C5D5] bg-white px-2.5 py-1.5 text-xs"
                    >
                      {['Operasional', 'Transportasi', 'Listrik dan Air', 'Sewa & Pemeliharaan', 'Biaya Lainnya'].map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  )}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMoveModal(false)}
                className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className={`rounded-full px-5 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-60 ${
                  moveType === 'CASH_IN' ? 'bg-emerald-600' : 'bg-rose-600'
                }`}
              >
                {submitting ? 'Menyimpan...' : moveType === 'CASH_IN' ? 'Simpan Kas Masuk' : 'Simpan Kas Keluar'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL BUKA LACI FISIK MANUAL */}
      {kickModal && active && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#29213A]/50 p-4 no-print">
          <form
            onSubmit={handleKickSubmit}
            className="w-full max-w-md rounded-2xl bg-white p-6 space-y-4 shadow-2xl bcm-soft-border"
          >
            <div className="flex items-start justify-between border-b border-[#FCE4EF] pb-3">
              <div>
                <h3 className="text-lg font-bold text-[#29213A]">Buka Laci Fisik (Manual)</h3>
                <p className="text-xs text-[#594A6B]">Setiap pembukaan laci di luar transaksi dicatat untuk keamanan audit.</p>
              </div>
              <button type="button" onClick={() => setKickModal(false)} className="text-slate-400 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex flex-wrap gap-1.5">
                {['Tukar uang kembalian', 'Cek fisik uang tunai', 'Ambil uang setoran'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setKickReason(preset)}
                    className={`rounded-lg px-2.5 py-1 font-semibold cursor-pointer ${
                      kickReason === preset ? 'bg-[#7B2CBF] text-white' : 'bg-purple-50 text-[#7B2CBF]'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <input
                required
                value={kickReason}
                onChange={(e) => setKickReason(e.target.value)}
                placeholder="Alasan membuka laci fisik..."
                className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setKickModal(false)}
                className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-full bg-[#7B2CBF] px-5 py-2 text-xs font-bold text-white cursor-pointer"
              >
                {submitting ? 'Mencatat...' : 'Catat & Buka Laci'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL TUTUP LACI & REKONSILIASI */}
      {closeModal && active && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#29213A]/55 p-4 overflow-y-auto no-print">
          <form
            onSubmit={handleCloseSubmit}
            className="w-full max-w-2xl rounded-2xl bg-white p-6 space-y-4 shadow-2xl bcm-soft-border my-8"
          >
            <div className="flex items-start justify-between border-b border-[#FCE4EF] pb-3">
              <div>
                <h3 className="text-lg font-bold text-[#29213A]">Tutup Laci &amp; Rekonsiliasi Kasir</h3>
                <p className="text-xs text-[#594A6B]">
                  Shift {active.session_code} · Hitung uang fisik di dalam laci untuk menerbitkan Z-Report.
                </p>
              </div>
              <button type="button" onClick={() => setCloseModal(false)} className="text-slate-400 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="rounded-xl bg-[#FFF8FB] p-2.5">
                <p className="text-[10px] text-[#594A6B]">Modal Awal</p>
                <p className="font-bold tabular-nums">{formatRupiah(active.opening_cash)}</p>
              </div>
              <div className="rounded-xl bg-emerald-50 p-2.5">
                <p className="text-[10px] text-emerald-700">Penjualan Tunai</p>
                <p className="font-bold tabular-nums text-emerald-800">+{formatRupiah(active.cash_sales)}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-2.5">
                <p className="text-[10px] text-[#594A6B]">Masuk - Keluar</p>
                <p className="font-bold tabular-nums">{formatRupiah(netInOut)}</p>
              </div>
              <div className="rounded-xl bg-[#29213A] text-white p-2.5">
                <p className="text-[10px] text-white/75">Seharusnya</p>
                <p className="font-bold tabular-nums text-[#FF7AC0]">{formatRupiah(active.expected_cash)}</p>
              </div>
            </div>

            <div className="flex gap-2 text-xs">
              <button
                type="button"
                onClick={() => setCloseUseDenom(false)}
                className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                  !closeUseDenom ? 'bg-[#E60073] text-white' : 'bg-[#FFF5FA] text-[#29213A]'
                }`}
              >
                Input Total Fisik
              </button>
              <button
                type="button"
                onClick={() => setCloseUseDenom(true)}
                className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                  closeUseDenom ? 'bg-[#E60073] text-white' : 'bg-[#FFF5FA] text-[#29213A]'
                }`}
              >
                Hitung Pecahan Uang
              </button>
            </div>

            {!closeUseDenom ? (
              <div>
                <label className="text-xs font-semibold block mb-1">Uang Fisik Dihitung (Rp)</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={closeActual}
                  onChange={(e) => setCloseActual(Number(e.target.value || 0))}
                  className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2 text-base font-bold tabular-nums"
                />
              </div>
            ) : (
              <DenominationGrid
                counts={closeCounts}
                onChange={(val, cnt) => setCloseCounts((prev) => ({ ...prev, [val]: cnt }))}
              />
            )}

            {/* Live Variance Display */}
            <div
              className={`rounded-xl border px-4 py-3 flex items-center justify-between text-xs ${
                closeVariance === 0
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : closeVariance > 0
                  ? 'bg-sky-50 border-sky-200 text-sky-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              <span className="font-bold inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" />
                {closeVariance === 0
                  ? 'Sesuai (Tidak Ada Selisih)'
                  : closeVariance > 0
                  ? 'Uang Lebih (Over)'
                  : 'Uang Kurang (Short)'}
              </span>
              <span className="text-base font-bold tabular-nums">
                {closeVariance > 0 ? '+' : ''}
                {formatRupiah(closeVariance)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">Setor Tunai ke Bank BCA (opsional, Rp)</label>
                <input
                  type="number"
                  min={0}
                  max={closeCalculatedActual}
                  value={closeDeposit || ''}
                  onChange={(e) => setCloseDeposit(Number(e.target.value || 0))}
                  placeholder="0 (semua tetap di kas)"
                  className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2 tabular-nums"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Keterangan Setoran</label>
                <input
                  value={closeDepositNotes}
                  onChange={(e) => setCloseDepositNotes(e.target.value)}
                  placeholder="mis. Setoran CRM malam hari"
                  className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="font-semibold block mb-1">Catatan Tutup Shift</label>
                <input
                  value={closeNotes}
                  onChange={(e) => setCloseNotes(e.target.value)}
                  placeholder="mis. Diserahkan kepada supervisor / alasan selisih jika ada"
                  className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setCloseModal(false)}
                className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-full bg-[#29213A] px-5 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Menutup...' : 'Tutup Shift & Terbitkan Z-Report'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL RIWAYAT SHIFT */}
      {historyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#29213A]/50 p-4 overflow-y-auto no-print">
          <div className="w-full max-w-4xl rounded-2xl bg-white p-6 space-y-4 shadow-2xl bcm-soft-border my-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#FCE4EF] pb-3">
              <div>
                <h3 className="text-lg font-bold text-[#29213A]">Riwayat Shift &amp; Laci Uang Fisik</h3>
                <p className="text-xs text-[#594A6B]">Pantau modal awal, penjualan tunai, dan selisih kas setiap shift.</p>
              </div>
              <div className="flex items-center gap-2">
                {data && data.history.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      exportToCsv(
                        'riwayat-laci-kasir-bcm.csv',
                        data.history.map((h) => ({
                          kode_shift: h.session_code,
                          status: h.status,
                          buka_oleh: h.opened_by_name,
                          waktu_buka: h.opened_at,
                          tutup_oleh: h.closed_by_name || '',
                          waktu_tutup: h.closed_at || '',
                          modal_awal: h.opening_cash,
                          penjualan_tunai: h.cash_sales,
                          kas_masuk: h.cash_in,
                          kas_keluar: h.cash_out,
                          refund_void: h.cash_refund,
                          saldo_seharusnya: h.expected_cash,
                          uang_fisik: h.actual_cash ?? '',
                          selisih: h.variance ?? '',
                          setor_bank: h.deposit_amount ?? 0,
                        }))
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-full border border-[#E6C5D5] bg-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" /> Ekspor CSV
                  </button>
                )}
                <button type="button" onClick={() => setHistoryModal(false)} className="text-slate-400 cursor-pointer">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#FFF5FA] text-[#594A6B] border-b border-[#FCE4EF]">
                  <tr>
                    <th className="px-3 py-2.5">Kode &amp; Waktu</th>
                    <th className="px-3 py-2.5">Kasir</th>
                    <th className="px-3 py-2.5 text-right">Modal Awal</th>
                    <th className="px-3 py-2.5 text-right">Tunai</th>
                    <th className="px-3 py-2.5 text-right">Seharusnya</th>
                    <th className="px-3 py-2.5 text-right">Fisik</th>
                    <th className="px-3 py-2.5 text-right">Selisih</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Laporan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#FCE4EF]">
                  {!data || data.history.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-slate-400">
                        Belum ada riwayat pembukaan laci kasir.
                      </td>
                    </tr>
                  ) : (
                    data.history.map((h) => (
                      <tr key={h.id} className="hover:bg-[#FFF8FB]">
                        <td className="px-3 py-2 whitespace-nowrap">
                          <p className="font-mono-num font-bold text-[#E60073]">{h.session_code}</p>
                          <p className="text-[10px] text-[#594A6B]">{formatTanggalWaktuID(h.opened_at)}</p>
                        </td>
                        <td className="px-3 py-2">{h.opened_by_name}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{formatRupiah(h.opening_cash)}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-emerald-700 font-semibold">
                          {formatRupiah(h.cash_sales)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">{formatRupiah(h.expected_cash)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {typeof h.actual_cash === 'number' ? formatRupiah(h.actual_cash) : '-'}
                        </td>
                        <td
                          className={`px-3 py-2 text-right tabular-nums font-bold ${
                            !h.variance
                              ? 'text-emerald-700'
                              : h.variance > 0
                              ? 'text-sky-700'
                              : 'text-rose-600'
                          }`}
                        >
                          {typeof h.variance === 'number'
                            ? `${h.variance > 0 ? '+' : ''}${formatRupiah(h.variance)}`
                            : '-'}
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`rounded-lg px-2 py-0.5 font-semibold ${
                              h.status === 'Buka' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {h.status}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => void viewSessionReport(h.id)}
                            className="text-[#7B2CBF] font-bold hover:underline cursor-pointer"
                          >
                            {h.status === 'Buka' ? 'X-Report' : 'Z-Report'}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* PRINTABLE X-REPORT / Z-REPORT MODAL */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#29213A]/60 p-4 overflow-y-auto print:static print:bg-white print:p-0 print:block">
          <div className="w-full max-w-3xl rounded-2xl bg-white shadow-2xl border border-[#F6D5E5] my-6 overflow-hidden print:my-0 print:max-w-none print:rounded-none print:shadow-none print:border-0">
            <div className="flex items-center justify-between bg-[#FFF5FA] border-b border-[#FCE4EF] px-5 py-3 no-print">
              <p className="text-xs font-bold text-[#29213A]">
                {reportTarget.session.status === 'Buka' ? 'Laporan Sementara (X-Report)' : 'Laporan Tutup Kasir (Z-Report)'} · {reportTarget.session.session_code}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#E60073] px-4 py-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" /> Cetak / PDF
                </button>
                <button
                  type="button"
                  onClick={() => setReportTarget(null)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E6C5D5] bg-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" /> Tutup
                </button>
              </div>
            </div>

            <div className="p-6 sm:p-8 space-y-5 text-[#29213A] text-xs">
              <div className="flex flex-wrap justify-between items-start gap-4 border-b-2 border-[#E60073] pb-4">
                <div>
                  <BrandLogo size="md" logoUrl={settings?.logo_url} companyName={settings?.company_name || 'Beauty Care Me'} />
                  <p className="text-[11px] text-[#594A6B] mt-1">{settings?.address}</p>
                </div>
                <div className="text-right">
                  <h2 className="font-display text-xl font-bold text-[#E60073]">
                    {reportTarget.session.status === 'Buka' ? 'LAPORAN X-REPORT' : 'LAPORAN Z-REPORT'}
                  </h2>
                  <p className="font-mono-num font-bold">{reportTarget.session.session_code}</p>
                  <p className="text-[#594A6B]">Buka: {formatTanggalWaktuID(reportTarget.session.opened_at)}</p>
                  {reportTarget.session.closed_at && (
                    <p className="text-[#594A6B]">Tutup: {formatTanggalWaktuID(reportTarget.session.closed_at)}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl bg-[#FFF8FB] border border-[#FCE4EF] p-3">
                  <p className="text-[10px] text-[#594A6B]">Modal Awal</p>
                  <p className="font-bold text-sm tabular-nums">{formatRupiah(reportTarget.session.opening_cash)}</p>
                </div>
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
                  <p className="text-[10px] text-emerald-700">Penjualan Tunai</p>
                  <p className="font-bold text-sm tabular-nums text-emerald-800">+{formatRupiah(reportTarget.session.cash_sales)}</p>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <p className="text-[10px] text-[#594A6B]">Kas Masuk / Keluar</p>
                  <p className="font-bold text-sm tabular-nums">
                    +{formatRupiah(reportTarget.session.cash_in)} / -{formatRupiah(reportTarget.session.cash_out + reportTarget.session.cash_refund)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#29213A] text-white p-3">
                  <p className="text-[10px] text-white/75">Saldo Seharusnya</p>
                  <p className="font-bold text-sm tabular-nums text-[#FF7AC0]">{formatRupiah(reportTarget.session.expected_cash)}</p>
                </div>
              </div>

              {reportTarget.session.status === 'Tutup' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-[#FCE4EF] bg-[#FFF8FB] p-4">
                  <div>
                    <p className="text-[#594A6B]">Uang Fisik Dihitung</p>
                    <p className="text-base font-bold tabular-nums">{formatRupiah(reportTarget.session.actual_cash)}</p>
                  </div>
                  <div>
                    <p className="text-[#594A6B]">Selisih (Over / Short)</p>
                    <p
                      className={`text-base font-bold tabular-nums ${
                        !reportTarget.session.variance
                          ? 'text-emerald-700'
                          : reportTarget.session.variance > 0
                          ? 'text-sky-700'
                          : 'text-rose-600'
                      }`}
                    >
                      {reportTarget.session.variance && reportTarget.session.variance > 0 ? '+' : ''}
                      {formatRupiah(reportTarget.session.variance)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#594A6B]">Setoran ke Bank BCA</p>
                    <p className="text-base font-bold tabular-nums text-[#7B2CBF]">
                      {formatRupiah(reportTarget.session.deposit_amount || 0)}
                    </p>
                  </div>
                </div>
              )}

              <div>
                <p className="font-bold text-[#7B2CBF] mb-2">
                  Log Mutasi &amp; Audit Laci ({reportTarget.movements.length} aktivitas · Buka manual {reportTarget.session.manual_open_count}x)
                </p>
                <table className="w-full border border-[#FCE4EF] text-left">
                  <thead className="bg-[#FFF5FA] text-[11px] text-[#594A6B] border-b border-[#FCE4EF]">
                    <tr>
                      <th className="px-3 py-2">Waktu</th>
                      <th className="px-3 py-2">Aktivitas</th>
                      <th className="px-3 py-2">Keterangan</th>
                      <th className="px-3 py-2">Petugas</th>
                      <th className="px-3 py-2 text-right">Nominal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#FCE4EF]">
                    {reportTarget.movements.map((m) => {
                      const meta = MOVEMENT_LABELS[m.type];
                      return (
                        <tr key={m.id}>
                          <td className="px-3 py-1.5 whitespace-nowrap text-[11px]">{formatTanggalWaktuID(m.created_at)}</td>
                          <td className="px-3 py-1.5">
                            <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${meta.badge}`}>
                              {meta.label}
                            </span>
                          </td>
                          <td className="px-3 py-1.5">
                            {m.reason}
                            {m.expense_id && <span className="ml-1 font-mono-num text-[10px] text-[#7B2CBF]">({m.expense_id})</span>}
                          </td>
                          <td className="px-3 py-1.5 whitespace-nowrap">{m.actor_name}</td>
                          <td
                            className={`px-3 py-1.5 text-right tabular-nums font-semibold whitespace-nowrap ${
                              m.amount < 0 ? 'text-rose-600' : m.amount > 0 ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            {m.amount === 0 ? '-' : `${m.amount > 0 ? '+' : ''}${formatRupiah(m.amount)}`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-2 gap-8 pt-6 text-center">
                <div>
                  <p className="text-[#594A6B]">Kasir Bertugas,</p>
                  <p className="font-bold mt-14 border-t border-[#29213A]/30 pt-1.5 inline-block px-6">
                    {reportTarget.session.closed_by_name || reportTarget.session.opened_by_name}
                  </p>
                </div>
                <div>
                  <p className="text-[#594A6B]">Diperiksa Oleh,</p>
                  <p className="font-bold mt-14 border-t border-[#29213A]/30 pt-1.5 inline-block px-6">
                    Supervisor / Pemilik
                  </p>
                </div>
              </div>

              <AppWatermark variant="print" />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
