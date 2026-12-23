import { useMemo } from 'react';
import type { ChartConfiguration } from 'chart.js';
import {
  ArrowLeftRight,
  BarChart3,
  Box,
  CalendarClock,
  Coins,
  Landmark,
  Play,
  Star,
  Users,
  Wallet,
} from 'lucide-react';
import type { ProductRecord, SalonBookingRecord, TransactionRecord, WeddingBookingRecord } from '../../types';
import { ChartCanvas } from '../ChartCanvas';
import { formatRupiah, formatTanggalID } from '../../utils/format';

export interface DashboardPayload {
  salon: {
    todaySales: number;
    todayTransactionsCount: number;
    todayBookingsCount: number;
    pendingBookingsCount: number;
    totalCustomers: number;
    activeTherapists: number;
    lowStockCount: number;
    monthlyRevenue: number;
    monthlyExpense: number;
    monthlyNetProfit: number;
    kasBalance: number;
    bankBalance: number;
  };
  wedding: {
    totalClients: number;
    upcomingEvents: number;
    newBookings: number;
    inPreparation: number;
    completed: number;
    totalContractValue: number;
    totalPaid: number;
    receivables: number;
    eventExpenses: number;
    estimatedProfit: number;
  };
  todayBookings: SalonBookingRecord[];
  lowStockProducts: ProductRecord[];
  recentTransactions: TransactionRecord[];
  upcomingWeddings: WeddingBookingRecord[];
  charts: {
    labels: string[];
    salonSeries: number[];
    weddingSeries: number[];
  };
  unreadNotifications: number;
}

interface DashboardHomeProps {
  data: DashboardPayload;
  onNavigate: (tab: string) => void;
}

export function DashboardHome({ data, onNavigate }: DashboardHomeProps) {
  const { salon, wedding } = data;

  const salesChartConfig = useMemo<ChartConfiguration>(
    () => ({
      type: 'bar',
      data: {
        labels: data.charts.labels,
        datasets: [
          {
            label: 'Pendapatan Salon',
            data: data.charts.salonSeries,
            backgroundColor: '#E60073',
            borderRadius: 6,
          },
          {
            label: 'Pendapatan Wedding',
            data: data.charts.weddingSeries,
            backgroundColor: '#7B2CBF',
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 12 } } },
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              callback: (v) => `Rp ${Number(v).toLocaleString('id-ID')}`,
            },
          },
        },
      },
    }),
    [data.charts]
  );

  return (
    <div className="space-y-5">
      {/* Header Title + CTA (matching reference image 2) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#29213A]">Dasbor</h1>
          <p className="text-xs text-[#594A6B] mt-0.5">Ringkasan operasional terintegrasi Beauty Salon &amp; Wedding Organizer</p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('pos')}
          className="inline-flex items-center gap-2 rounded-full bcm-sidebar-active px-5 py-2.5 text-sm font-semibold text-white shadow-md hover:opacity-95 cursor-pointer whitespace-nowrap"
        >
          <Play className="h-3.5 w-3.5 fill-white" />
          Transaksi baru
        </button>
      </div>

      {/* 5 COLORFUL KPI CARDS (matching reference image 2) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
        <div className="rounded-2xl bg-gradient-to-br from-[#2F80ED] to-[#1A56C4] p-4 text-white shadow-md flex items-center gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[#2F80ED]">
            <Wallet className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs text-blue-100 font-medium truncate">Penjualan Hari ini</p>
            <p className="text-xl font-bold tabular-nums truncate mt-0.5">{formatRupiah(salon.todaySales)}</p>
          </div>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-[#27AE60] to-[#1B7D44] p-4 text-white shadow-md flex items-center gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[#27AE60]">
            <Users className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs text-emerald-100 font-medium truncate">Transaksi Hari ini</p>
            <p className="text-xl font-bold tabular-nums mt-0.5">{salon.todayTransactionsCount}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('bookings')}
          className="text-left rounded-2xl bg-gradient-to-br from-[#8B3DFF] to-[#6B21A8] p-4 text-white shadow-md flex items-center gap-3.5 cursor-pointer hover:opacity-95"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[#7B2CBF]">
            <CalendarClock className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs text-purple-100 font-medium leading-tight">Booking menunggu konfirmasi</p>
            <p className="text-xl font-bold tabular-nums mt-0.5">{salon.pendingBookingsCount}</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('inventory')}
          className="text-left rounded-2xl bg-gradient-to-br from-[#F2994A] to-[#C96206] p-4 text-white shadow-md flex items-center gap-3.5 cursor-pointer hover:opacity-95"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[#D97706]">
            <Star className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs text-orange-100 font-medium truncate">Barang stok menipis</p>
            <p className="text-xl font-bold tabular-nums mt-0.5">{salon.lowStockCount}</p>
          </div>
        </button>

        <div className="rounded-2xl bg-white p-4 bcm-soft-border bcm-card-shadow flex items-center gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-cyan-50 text-cyan-600">
            <BarChart3 className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs text-[#594A6B] font-medium truncate">Laba bersih bulan ini</p>
            <p className={`text-xl font-bold tabular-nums truncate mt-0.5 ${salon.monthlyNetProfit < 0 ? 'text-rose-600' : 'text-[#29213A]'}`}>
              {formatRupiah(salon.monthlyNetProfit)}
            </p>
          </div>
        </div>
      </div>

      {/* ROW 2: Booking hari ini & Stok menipis (matching reference image 2) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white p-5 bcm-soft-border bcm-card-shadow">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FCE4EF] text-[#E60073]">
                <CalendarClock className="h-5 w-5" />
              </span>
              <h2 className="text-base font-bold text-[#29213A]">Booking hari ini</h2>
            </div>
            <button type="button" onClick={() => onNavigate('bookings')} className="text-xs font-semibold text-[#E60073] hover:underline cursor-pointer">
              Lihat semua
            </button>
          </div>
          {data.todayBookings.length === 0 ? (
            <p className="text-sm text-slate-500 pl-13">Tidak ada booking hari ini.</p>
          ) : (
            <div className="divide-y divide-[#FCE4EF]">
              {data.todayBookings.slice(0, 4).map((b) => (
                <div key={b.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#29213A] truncate">{b.customer_name} · {b.service_name}</p>
                    <p className="text-xs text-[#594A6B]">{b.start_time} - {b.end_time} · {b.employee_name}</p>
                  </div>
                  <span className="text-xs font-semibold text-[#7B2CBF] whitespace-nowrap">{b.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white p-5 bcm-soft-border bcm-card-shadow">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FCE4EF] text-[#E60073]">
                <Box className="h-5 w-5" />
              </span>
              <h2 className="text-base font-bold text-[#29213A]">Stok menipis</h2>
            </div>
            <button type="button" onClick={() => onNavigate('inventory')} className="text-xs font-semibold text-[#E60073] hover:underline cursor-pointer">
              Kelola stok
            </button>
          </div>
          {data.lowStockProducts.length === 0 ? (
            <p className="text-sm text-slate-500">Semua stok aman.</p>
          ) : (
            <div className="divide-y divide-[#FCE4EF]">
              {data.lowStockProducts.slice(0, 4).map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                  <span className="font-semibold text-[#29213A] truncate">{p.name}</span>
                  <span className="text-xs font-bold text-amber-700 tabular-nums whitespace-nowrap">
                    Sisa {p.stock} / Min {p.min_stock} {p.unit}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ROW 3: Transaksi terakhir + Saldo kas + Saldo bank (matching reference image 2) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 rounded-2xl bg-white p-5 bcm-soft-border bcm-card-shadow">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FCE4EF] text-[#E60073]">
                <ArrowLeftRight className="h-5 w-5" />
              </span>
              <h2 className="text-base font-bold text-[#29213A]">Transaksi terakhir</h2>
            </div>
            <button type="button" onClick={() => onNavigate('transactions')} className="text-xs font-semibold text-[#E60073] hover:underline cursor-pointer">
              Riwayat
            </button>
          </div>
          {data.recentTransactions.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada transaksi.</p>
          ) : (
            <div className="divide-y divide-[#FCE4EF]">
              {data.recentTransactions.slice(0, 4).map((t) => (
                <div key={t.id} className="py-2 flex items-center justify-between gap-2 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#29213A] truncate">{t.customer_name}</p>
                    <p className="text-xs text-[#594A6B] font-mono-num">{t.invoice_number} · {t.payment_method}</p>
                  </div>
                  <p className="font-bold text-[#E60073] tabular-nums whitespace-nowrap">{formatRupiah(t.total_amount)}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-3 rounded-2xl bg-white p-5 bcm-soft-border bcm-card-shadow flex items-center gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-[#D4A64A]">
            <Coins className="h-6 w-6" />
          </span>
          <div className="min-w-0">
            <p className="text-xs text-[#594A6B] font-medium">Saldo kas</p>
            <p className="text-xl font-bold text-[#29213A] tabular-nums truncate mt-0.5">{formatRupiah(salon.kasBalance)}</p>
          </div>
        </div>

        <div className="lg:col-span-3 rounded-2xl bg-white p-5 bcm-soft-border bcm-card-shadow flex items-center gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
            <Landmark className="h-6 w-6" />
          </span>
          <div className="min-w-0">
            <p className="text-xs text-[#594A6B] font-medium">Saldo bank / non-tunai</p>
            <p className="text-xl font-bold text-[#29213A] tabular-nums truncate mt-0.5">{formatRupiah(salon.bankBalance)}</p>
          </div>
        </div>
      </div>

      {/* ROW 4: Chart & Wedding Organizer Integrated Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-2xl bg-white p-5 bcm-soft-border bcm-card-shadow">
          <h2 className="text-base font-bold text-[#29213A] mb-3">Grafik Penjualan 7 Hari Terakhir (Salon vs Wedding)</h2>
          <ChartCanvas config={salesChartConfig} height={240} />
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-white p-5 bcm-soft-border bcm-card-shadow flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-[#29213A]">Ringkasan Wedding Organizer</h2>
              <button type="button" onClick={() => onNavigate('wedding')} className="text-xs font-semibold text-[#7B2CBF] hover:underline cursor-pointer">
                Kelola WO
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-[#FCE4EF]/45 p-3">
                <p className="text-xs text-[#594A6B]">Total Kontrak</p>
                <p className="font-bold text-[#29213A] tabular-nums mt-0.5">{formatRupiah(wedding.totalContractValue)}</p>
              </div>
              <div className="rounded-xl bg-purple-50 p-3">
                <p className="text-xs text-[#594A6B]">Piutang Klien</p>
                <p className="font-bold text-[#7B2CBF] tabular-nums mt-0.5">{formatRupiah(wedding.receivables)}</p>
              </div>
              <div className="rounded-xl bg-emerald-50 p-3">
                <p className="text-xs text-[#594A6B]">Pembayaran Diterima</p>
                <p className="font-bold text-emerald-700 tabular-nums mt-0.5">{formatRupiah(wedding.totalPaid)}</p>
              </div>
              <div className="rounded-xl bg-amber-50 p-3">
                <p className="text-xs text-[#594A6B]">Proyek Aktif / Mendatang</p>
                <p className="font-bold text-amber-800 tabular-nums mt-0.5">{wedding.inPreparation} / {wedding.upcomingEvents}</p>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#FCE4EF]">
            <p className="text-xs font-semibold text-[#594A6B] mb-2">Event Terdekat</p>
            {data.upcomingWeddings.length === 0 ? (
              <p className="text-xs text-slate-400">Belum ada jadwal wedding mendatang.</p>
            ) : (
              <div className="space-y-1.5">
                {data.upcomingWeddings.slice(0, 3).map((w) => (
                  <div key={w.id} className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#29213A] truncate">{w.bride_name} &amp; {w.groom_name}</span>
                    <span className="text-[#7B2CBF] whitespace-nowrap">{formatTanggalID(w.event_date)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Extra quick stats bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
        {[
          { label: 'Total Pelanggan CRM', val: salon.totalCustomers },
          { label: 'Terapis & Tim Aktif', val: salon.activeTherapists },
          { label: 'Pendapatan Bulan Ini', val: formatRupiah(salon.monthlyRevenue) },
          { label: 'Pengeluaran Bulan Ini', val: formatRupiah(salon.monthlyExpense) },
        ].map((item) => (
          <div key={item.label} className="rounded-xl bg-white px-4 py-3 bcm-soft-border">
            <p className="text-[11px] text-[#594A6B]">{item.label}</p>
            <p className="text-base font-bold text-[#29213A] tabular-nums mt-0.5">{item.val}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
