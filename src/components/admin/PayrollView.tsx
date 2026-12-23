import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { ChartConfiguration } from 'chart.js';
import {
  Award,
  Banknote,
  CheckCircle2,
  Download,
  FileText,
  Layers,
  Plus,
  Printer,
  Search,
  Users,
  X,
} from 'lucide-react';
import type {
  AttendanceRecord,
  CashBankAccount,
  CommissionRecord,
  EmployeeRecord,
  SalaryRecord,
  SettingsRecord,
} from '../../types';
import { apiFetch } from '../../lib/api';
import {
  exportToCsv,
  formatRupiah,
  formatTanggalID,
  getJakartaNowParts,
} from '../../utils/format';
import {
  deriveEmployeeDivision,
  formatPeriodLabelID,
  PAYROLL_DIVISIONS,
  PAYROLL_GRADES,
} from '../../utils/payroll';
import { AppWatermark } from '../AppWatermark';
import { BrandLogo } from '../BrandLogo';
import { ChartCanvas } from '../ChartCanvas';

interface PayrollViewProps {
  onNotify: (type: 'success' | 'error' | 'warning', message: string) => void;
  onChanged: () => void;
  settings?: SettingsRecord;
}

interface EmployeesResponse {
  employees: EmployeeRecord[];
  attendance: AttendanceRecord[];
  commissions: CommissionRecord[];
  salaries: SalaryRecord[];
  cashBankAccounts?: CashBankAccount[];
}

export function PayrollView({ onNotify, onChanged, settings }: PayrollViewProps) {
  const { isoDate } = getJakartaNowParts();
  const defaultPeriod = isoDate.slice(0, 7);

  const [subTab, setSubTab] = useState<'proses' | 'rekap' | 'bonus' | 'slips'>('proses');
  const [loading, setLoading] = useState(true);
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [commissions, setCommissions] = useState<CommissionRecord[]>([]);
  const [salaries, setSalaries] = useState<SalaryRecord[]>([]);
  const [accounts, setAccounts] = useState<CashBankAccount[]>([]);

  const [period, setPeriod] = useState(defaultPeriod);
  const [divisionFilter, setDivisionFilter] = useState<string>('ALL');
  const [defaultAccountId, setDefaultAccountId] = useState('ACC-BCA');

  // Rekap scope
  const [rekapScope, setRekapScope] = useState<'period' | 'all'>('all');

  // Slip filter
  const [slipSearch, setSlipSearch] = useState('');
  const [slipPeriodFilter, setSlipPeriodFilter] = useState('ALL');
  const [slipDivisionFilter, setSlipDivisionFilter] = useState('ALL');

  // Bonus filter
  const [commStatusFilter, setCommStatusFilter] = useState<'ALL' | 'Terhitung' | 'Dibayar'>('ALL');

  // Individual Payroll Modal
  const [payTarget, setPayTarget] = useState<EmployeeRecord | null>(null);
  const [paySubmitting, setPaySubmitting] = useState(false);
  const [payForm, setPayForm] = useState({
    period: defaultPeriod,
    division: '',
    grade: '',
    allowance: 0,
    bonus: 0,
    bonus_notes: '',
    deduction: 0,
    deduction_notes: '',
    account_id: 'ACC-BCA',
    notes: '',
  });

  // Batch Payroll Modal
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchSubmitting, setBatchSubmitting] = useState(false);
  const [batchForm, setBatchForm] = useState({
    period: defaultPeriod,
    division: 'ALL',
    account_id: 'ACC-BCA',
    use_default_allowance: true,
    bonus_per_employee: 0,
    bonus_notes: '',
  });

  // Manual Bonus Form
  const [bonusSubmitting, setBonusSubmitting] = useState(false);
  const [bonusMode, setBonusMode] = useState<'fixed' | 'percent'>('fixed');
  const [bonusForm, setBonusForm] = useState({
    employee_id: '',
    title: '',
    amount: 0,
    base_amount: 0,
    rate: 5,
  });

  // Active Printable Slip Modal
  const [activeSlip, setActiveSlip] = useState<SalaryRecord | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<EmployeesResponse>('/api/employees');
      setEmployees(res.employees || []);
      setAttendance(res.attendance || []);
      setCommissions(res.commissions || []);
      setSalaries(res.salaries || []);
      const accs = res.cashBankAccounts || [];
      setAccounts(accs);
      if (accs.length > 0 && !accs.some((a) => a.id === defaultAccountId)) {
        setDefaultAccountId(accs[0].id);
      }
      if (!bonusForm.employee_id && res.employees.length > 0) {
        setBonusForm((prev) => ({ ...prev, employee_id: res.employees[0].id }));
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memuat data payroll.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const activeEmployees = useMemo(
    () => employees.filter((e) => e.status === 'Aktif'),
    [employees]
  );

  const pendingCommByEmp = useMemo(() => {
    const map: Record<string, CommissionRecord[]> = {};
    commissions.forEach((c) => {
      if (c.status !== 'Terhitung') return;
      map[c.employee_id] = map[c.employee_id] || [];
      map[c.employee_id].push(c);
    });
    return map;
  }, [commissions]);

  const attStatsByEmp = useMemo(() => {
    const map: Record<string, { present: number; permit: number }> = {};
    attendance.forEach((a) => {
      if (!String(a.date || '').startsWith(period)) return;
      map[a.employee_id] = map[a.employee_id] || { present: 0, permit: 0 };
      if (a.status === 'Hadir' || a.status === 'Terlambat') map[a.employee_id].present += 1;
      else if (a.status === 'Izin' || a.status === 'Sakit') map[a.employee_id].permit += 1;
    });
    return map;
  }, [attendance, period]);

  const paidSlipForEmpPeriod = (empId: string, targetPeriod: string) =>
    salaries.find((s) => s.employee_id === empId && s.period === targetPeriod);

  // KPI calculations
  const estBaseAndAllowance = useMemo(
    () =>
      activeEmployees.reduce((sum, e) => {
        const meta = deriveEmployeeDivision(e.role_id, e.position);
        return sum + e.base_salary + meta.defaultAllowance;
      }, 0),
    [activeEmployees]
  );

  const totalPendingCommission = useMemo(
    () =>
      commissions
        .filter((c) => c.status === 'Terhitung')
        .reduce((sum, c) => sum + c.commission_amount, 0),
    [commissions]
  );

  const periodSlips = useMemo(
    () => salaries.filter((s) => s.period === period),
    [salaries, period]
  );

  const totalPaidPeriod = useMemo(
    () => periodSlips.reduce((sum, s) => sum + (s.net_salary || 0), 0),
    [periodSlips]
  );

  const filteredEmployees = useMemo(
    () =>
      activeEmployees.filter((emp) => {
        if (divisionFilter === 'ALL') return true;
        return deriveEmployeeDivision(emp.role_id, emp.position).division === divisionFilter;
      }),
    [activeEmployees, divisionFilter]
  );

  // Rekap by division
  const divisionSummaryRows = useMemo(() => {
    const sourceSlips = rekapScope === 'period' ? periodSlips : salaries;
    return PAYROLL_DIVISIONS.map((div) => {
      const divEmps = activeEmployees.filter(
        (e) => deriveEmployeeDivision(e.role_id, e.position).division === div
      );
      const divSlips = sourceSlips.filter((s) => {
        if (s.division) return s.division === div;
        const emp = employees.find((e) => e.id === s.employee_id);
        return deriveEmployeeDivision(emp?.role_id, emp?.position).division === div;
      });
      const baseSalary = divSlips.reduce((s, x) => s + (x.base_salary || 0), 0);
      const allowance = divSlips.reduce((s, x) => s + (x.allowance || 0), 0);
      const bonus = divSlips.reduce((s, x) => s + (x.bonus || 0), 0);
      const commission = divSlips.reduce((s, x) => s + (x.commission_total || 0), 0);
      const deduction = divSlips.reduce((s, x) => s + (x.deduction || 0), 0);
      const netSalary = divSlips.reduce((s, x) => s + (x.net_salary || 0), 0);
      const pendingComm = divEmps.reduce(
        (sum, e) => sum + (pendingCommByEmp[e.id] || []).reduce((a, c) => a + c.commission_amount, 0),
        0
      );
      return {
        division: div,
        empCount: divEmps.length,
        slipCount: divSlips.length,
        baseSalary,
        allowance,
        bonus,
        commission,
        deduction,
        netSalary,
        pendingComm,
      };
    }).filter((row) => row.empCount > 0 || row.slipCount > 0);
  }, [activeEmployees, employees, salaries, periodSlips, rekapScope, pendingCommByEmp]);

  const divisionChartConfig = useMemo<ChartConfiguration>(
    () => ({
      type: 'bar',
      data: {
        labels: divisionSummaryRows.map((r) => r.division.replace(' Specialist', '').replace(' & Beautician', '')),
        datasets: [
          {
            label: 'Gaji Pokok',
            data: divisionSummaryRows.map((r) => r.baseSalary),
            backgroundColor: '#7B2CBF',
            borderRadius: 4,
          },
          {
            label: 'Tunjangan & Bonus',
            data: divisionSummaryRows.map((r) => r.allowance + r.bonus),
            backgroundColor: '#D4A64A',
            borderRadius: 4,
          },
          {
            label: 'Komisi Layanan/Proyek',
            data: divisionSummaryRows.map((r) => r.commission),
            backgroundColor: '#E60073',
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom' },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ${formatRupiah(Number(ctx.raw || 0))}`,
            },
          },
        },
        scales: {
          x: { stacked: true, grid: { display: false } },
          y: {
            stacked: true,
            ticks: {
              callback: (v) => `Rp ${(Number(v) / 1000000).toFixed(1)}jt`,
            },
          },
        },
      },
    }),
    [divisionSummaryRows]
  );

  // Batch preview
  const batchEligible = useMemo(
    () =>
      activeEmployees.filter((emp) => {
        const meta = deriveEmployeeDivision(emp.role_id, emp.position);
        if (batchForm.division !== 'ALL' && meta.division !== batchForm.division) return false;
        return !paidSlipForEmpPeriod(emp.id, batchForm.period);
      }),
    [activeEmployees, batchForm.division, batchForm.period, salaries]
  );

  const batchTotalEstimate = useMemo(
    () =>
      batchEligible.reduce((sum, emp) => {
        const meta = deriveEmployeeDivision(emp.role_id, emp.position);
        const pending = (pendingCommByEmp[emp.id] || []).reduce((a, c) => a + c.commission_amount, 0);
        const allow = batchForm.use_default_allowance ? meta.defaultAllowance : 0;
        const bns = Math.max(0, Number(batchForm.bonus_per_employee || 0));
        return sum + emp.base_salary + allow + bns + pending;
      }, 0),
    [batchEligible, batchForm.use_default_allowance, batchForm.bonus_per_employee, pendingCommByEmp]
  );

  const openPayModal = (emp: EmployeeRecord) => {
    const meta = deriveEmployeeDivision(emp.role_id, emp.position);
    setPayTarget(emp);
    setPayForm({
      period,
      division: meta.division,
      grade: meta.grade,
      allowance: meta.defaultAllowance,
      bonus: 0,
      bonus_notes: '',
      deduction: 0,
      deduction_notes: '',
      account_id: defaultAccountId || 'ACC-BCA',
      notes: '',
    });
  };

  const handlePaySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setPaySubmitting(true);
    try {
      const slr = await apiFetch<SalaryRecord>('/api/salaries/pay', {
        method: 'POST',
        body: JSON.stringify({
          employee_id: payTarget.id,
          ...payForm,
        }),
      });
      onNotify('success', `Slip ${slr.slip_number} dibayarkan & tercatat di Pengeluaran serta Jurnal Umum.`);
      setPayTarget(null);
      await load();
      onChanged();
      setActiveSlip(slr);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memproses pembayaran gaji.');
    } finally {
      setPaySubmitting(false);
    }
  };

  const handleBatchSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBatchSubmitting(true);
    try {
      const res = await apiFetch<{ count: number; totalNet: number; slips: SalaryRecord[] }>(
        '/api/salaries/pay-batch',
        {
          method: 'POST',
          body: JSON.stringify(batchForm),
        }
      );
      onNotify(
        'success',
        `Payroll kolektif selesai: ${res.count} slip gaji (${formatRupiah(res.totalNet)}) tercatat ke Pengeluaran & Jurnal.`
      );
      setBatchOpen(false);
      await load();
      onChanged();
      setSubTab('slips');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memproses payroll kolektif.');
    } finally {
      setBatchSubmitting(false);
    }
  };

  const handleBonusSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBonusSubmitting(true);
    try {
      const payload =
        bonusMode === 'fixed'
          ? {
              employee_id: bonusForm.employee_id,
              title: bonusForm.title,
              amount: Number(bonusForm.amount || 0),
            }
          : {
              employee_id: bonusForm.employee_id,
              title: bonusForm.title,
              base_amount: Number(bonusForm.base_amount || 0),
              rate: Number(bonusForm.rate || 0),
            };
      await apiFetch('/api/salaries/manual-bonus', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      onNotify('success', 'Komisi / bonus proyek berhasil ditambahkan dan siap masuk slip gaji.');
      setBonusForm((prev) => ({ ...prev, title: '', amount: 0, base_amount: 0 }));
      await load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menambah bonus/komisi.');
    } finally {
      setBonusSubmitting(false);
    }
  };

  const distinctPeriods = useMemo(
    () => Array.from(new Set(salaries.map((s) => s.period))).sort((a, b) => b.localeCompare(a)),
    [salaries]
  );

  const filteredSlips = useMemo(
    () =>
      salaries.filter((s) => {
        if (slipPeriodFilter !== 'ALL' && s.period !== slipPeriodFilter) return false;
        const emp = employees.find((e) => e.id === s.employee_id);
        const div = s.division || deriveEmployeeDivision(emp?.role_id, emp?.position).division;
        if (slipDivisionFilter !== 'ALL' && div !== slipDivisionFilter) return false;
        if (
          slipSearch &&
          !`${s.slip_number || s.id} ${s.employee_name} ${div} ${s.expense_id || ''}`
            .toLowerCase()
            .includes(slipSearch.toLowerCase())
        ) {
          return false;
        }
        return true;
      }),
    [salaries, employees, slipPeriodFilter, slipDivisionFilter, slipSearch]
  );

  const filteredCommissions = useMemo(
    () =>
      commissions.filter((c) => {
        if (commStatusFilter !== 'ALL' && c.status !== commStatusFilter) return false;
        return true;
      }),
    [commissions, commStatusFilter]
  );

  const payTargetPending = payTarget ? pendingCommByEmp[payTarget.id] || [] : [];
  const payTargetCommTotal = payTargetPending.reduce((s, c) => s + c.commission_amount, 0);
  const payTargetGross =
    (payTarget?.base_salary || 0) +
    Math.max(0, Number(payForm.allowance || 0)) +
    Math.max(0, Number(payForm.bonus || 0)) +
    payTargetCommTotal;
  const payTargetNet = Math.max(0, payTargetGross - Math.max(0, Number(payForm.deduction || 0)));

  return (
    <div className="space-y-5">
      {/* Main Payroll Content (hidden when printing a single payslip) */}
      <div className={activeSlip ? 'space-y-5 no-print' : 'space-y-5'}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#29213A]">Payroll, Komisi &amp; Slip Gaji</h1>
            <p className="text-xs text-[#594A6B]">
              Penggajian per golongan/bidang, pembagian komisi &amp; bonus proyek, otomatis terhubung ke Pengeluaran, Jurnal Umum &amp; Laporan.
            </p>
          </div>
          <div className="flex flex-wrap gap-1 bg-white p-1 rounded-xl bcm-soft-border">
            {(
              [
                ['proses', 'Proses Payroll', Banknote],
                ['rekap', 'Rekap Bidang', Layers],
                ['bonus', 'Bonus & Komisi', Award],
                ['slips', 'Riwayat & Slip', FileText],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSubTab(id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  subTab === id ? 'bg-[#E60073] text-white' : 'text-[#29213A] hover:bg-[#FCE4EF]/60'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-2xl bg-gradient-to-br from-[#7B2CBF] to-[#9B4DE0] text-white p-4 bcm-card-shadow">
            <p className="text-xs text-white/85 font-medium">Est. Gaji Pokok &amp; Tunjangan</p>
            <p className="text-xl font-bold tabular-nums mt-1">{formatRupiah(estBaseAndAllowance)}</p>
            <p className="text-[11px] text-white/80 mt-1">{activeEmployees.length} karyawan aktif</p>
          </div>
          <div className="rounded-2xl bg-gradient-to-br from-[#E60073] to-[#FF3D9A] text-white p-4 bcm-card-shadow">
            <p className="text-xs text-white/85 font-medium">Komisi &amp; Bonus Tertahan</p>
            <p className="text-xl font-bold tabular-nums mt-1">{formatRupiah(totalPendingCommission)}</p>
            <p className="text-[11px] text-white/80 mt-1">
              {commissions.filter((c) => c.status === 'Terhitung').length} item belum dibayar
            </p>
          </div>
          <div className="rounded-2xl bg-gradient-to-br from-[#D4A64A] to-[#E2BA64] text-[#29213A] p-4 bcm-card-shadow">
            <p className="text-xs font-semibold opacity-85">Payroll Dibayar ({formatPeriodLabelID(period)})</p>
            <p className="text-xl font-bold tabular-nums mt-1">{formatRupiah(totalPaidPeriod)}</p>
            <p className="text-[11px] opacity-80 mt-1">{periodSlips.length} slip terbit periode ini</p>
          </div>
          <div className="rounded-2xl bg-white p-4 bcm-soft-border bcm-card-shadow">
            <p className="text-xs text-[#594A6B] font-medium">Total Slip Tersimpan</p>
            <p className="text-xl font-bold text-[#29213A] tabular-nums mt-1">{salaries.length} Slip</p>
            <p className="text-[11px] text-emerald-700 font-semibold mt-1">
              Terhubung ke Pengeluaran &amp; Jurnal
            </p>
          </div>
        </div>

        {loading && (
          <p className="text-sm text-[#594A6B] py-8 text-center">Memuat data penggajian...</p>
        )}

        {/* =================== TAB 1: PROSES PAYROLL =================== */}
        {!loading && subTab === 'proses' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-white p-3.5 bcm-soft-border flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="flex items-center gap-1.5 font-semibold text-[#29213A]">
                  Periode:
                  <input
                    type="month"
                    value={period}
                    onChange={(e) => setPeriod(e.target.value || defaultPeriod)}
                    className="rounded-xl border border-[#E6C5D5] px-2.5 py-1.5 font-medium"
                  />
                </label>
                <select
                  value={divisionFilter}
                  onChange={(e) => setDivisionFilter(e.target.value)}
                  className="rounded-xl border border-[#E6C5D5] px-3 py-1.5 font-medium"
                >
                  <option value="ALL">Semua Golongan / Bidang</option>
                  {PAYROLL_DIVISIONS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
                <select
                  value={defaultAccountId}
                  onChange={(e) => setDefaultAccountId(e.target.value)}
                  className="rounded-xl border border-[#E6C5D5] px-3 py-1.5 font-medium"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      Dana: {a.name} ({formatRupiah(a.balance)})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => {
                  setBatchForm({
                    period,
                    division: divisionFilter,
                    account_id: defaultAccountId,
                    use_default_allowance: true,
                    bonus_per_employee: 0,
                    bonus_notes: '',
                  });
                  setBatchOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#7B2CBF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#6A23A8] cursor-pointer"
              >
                <Users className="h-3.5 w-3.5" /> Bayar Kolektif Bidang
              </button>
            </div>

            <div className="rounded-2xl bg-white bcm-soft-border overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#FFF5FA] text-xs font-semibold text-[#594A6B] border-b border-[#FCE4EF]">
                  <tr>
                    <th className="px-4 py-3">Karyawan</th>
                    <th className="px-4 py-3">Golongan / Bidang</th>
                    <th className="px-4 py-3 text-center">Absensi</th>
                    <th className="px-4 py-3 text-right">Gaji Pokok</th>
                    <th className="px-4 py-3 text-right">Est. Tunjangan</th>
                    <th className="px-4 py-3 text-right">Komisi Tertahan</th>
                    <th className="px-4 py-3 text-right">Est. Take Home</th>
                    <th className="px-4 py-3 text-right">Status / Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#FCE4EF]">
                  {filteredEmployees.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
                        Tidak ada karyawan aktif pada golongan/bidang ini.
                      </td>
                    </tr>
                  ) : (
                    filteredEmployees.map((emp) => {
                      const meta = deriveEmployeeDivision(emp.role_id, emp.position);
                      const pendingItems = pendingCommByEmp[emp.id] || [];
                      const pendingTotal = pendingItems.reduce((s, c) => s + c.commission_amount, 0);
                      const att = attStatsByEmp[emp.id] || { present: 0, permit: 0 };
                      const existingSlip = paidSlipForEmpPeriod(emp.id, period);
                      const estTakeHome = emp.base_salary + meta.defaultAllowance + pendingTotal;

                      return (
                        <tr key={emp.id} className="hover:bg-[#FFF8FB]">
                          <td className="px-4 py-3">
                            <p className="font-bold text-[#29213A]">{emp.name}</p>
                            <p className="text-[11px] text-[#594A6B]">
                              <span className="font-mono-num">{emp.id}</span> · {emp.position}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-block rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}>
                              {meta.division}
                            </span>
                            <p className="text-[10px] text-[#594A6B] mt-0.5">{meta.grade}</p>
                          </td>
                          <td className="px-4 py-3 text-center text-xs whitespace-nowrap">
                            <span className="font-semibold text-emerald-700">{att.present} H</span>
                            <span className="text-slate-300 mx-1">/</span>
                            <span className="text-amber-600">{att.permit} I</span>
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums text-xs">{formatRupiah(emp.base_salary)}</td>
                          <td className="px-4 py-3 text-right tabular-nums text-xs text-[#594A6B]">
                            {formatRupiah(meta.defaultAllowance)}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums text-xs">
                            <span className={pendingTotal > 0 ? 'font-bold text-[#E60073]' : 'text-slate-400'}>
                              {formatRupiah(pendingTotal)}
                            </span>
                            {pendingItems.length > 0 && (
                              <span className="block text-[10px] text-[#594A6B]">{pendingItems.length} item</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums font-bold text-[#29213A] whitespace-nowrap">
                            {formatRupiah(estTakeHome)}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            {existingSlip ? (
                              <div className="inline-flex flex-col items-end gap-1">
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                                  <CheckCircle2 className="h-3.5 w-3.5" /> Lunas
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setActiveSlip(existingSlip)}
                                  className="text-[11px] font-semibold text-[#7B2CBF] hover:underline cursor-pointer"
                                >
                                  Lihat Slip ({existingSlip.slip_number || existingSlip.id})
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openPayModal(emp)}
                                className="inline-flex items-center gap-1 rounded-full bg-[#E60073] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#C20060] cursor-pointer"
                              >
                                <Banknote className="h-3.5 w-3.5" /> Proses &amp; Buat Slip
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* =================== TAB 2: REKAP GOLONGAN / BIDANG =================== */}
        {!loading && subTab === 'rekap' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-2xl bcm-soft-border text-xs">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[#29213A]">Cakupan Rekap:</span>
                <button
                  type="button"
                  onClick={() => setRekapScope('all')}
                  className={`px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                    rekapScope === 'all' ? 'bg-[#E60073] text-white' : 'bg-[#FFF5FA] text-[#29213A]'
                  }`}
                >
                  Semua Periode
                </button>
                <button
                  type="button"
                  onClick={() => setRekapScope('period')}
                  className={`px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                    rekapScope === 'period' ? 'bg-[#E60073] text-white' : 'bg-[#FFF5FA] text-[#29213A]'
                  }`}
                >
                  Periode {formatPeriodLabelID(period)}
                </button>
              </div>
              <button
                type="button"
                onClick={() =>
                  exportToCsv(
                    `rekap-payroll-bidang-${rekapScope === 'period' ? period : 'semua'}.csv`,
                    divisionSummaryRows.map((r) => ({
                      bidang: r.division,
                      karyawan_aktif: r.empCount,
                      slip_terbit: r.slipCount,
                      gaji_pokok: r.baseSalary,
                      tunjangan: r.allowance,
                      bonus: r.bonus,
                      komisi_dibayar: r.commission,
                      potongan: r.deduction,
                      total_dibayar: r.netSalary,
                      komisi_tertahan: r.pendingComm,
                    }))
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E6C5D5] bg-white px-4 py-1.5 font-semibold cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" /> Ekspor CSV
              </button>
            </div>

            <div className="rounded-2xl bg-white p-5 bcm-soft-border">
              <h2 className="text-sm font-bold text-[#29213A] mb-3">
                Distribusi Payroll per Golongan / Bidang (Gaji Pokok, Tunjangan/Bonus &amp; Komisi)
              </h2>
              {divisionSummaryRows.every((r) => r.netSalary === 0) ? (
                <p className="text-xs text-slate-400 py-10 text-center">
                  Belum ada slip gaji dibayarkan pada cakupan periode ini.
                </p>
              ) : (
                <ChartCanvas config={divisionChartConfig} height={260} />
              )}
            </div>

            <div className="rounded-2xl bg-white bcm-soft-border overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#FFF5FA] font-semibold text-[#594A6B] border-b border-[#FCE4EF]">
                  <tr>
                    <th className="px-4 py-3">Golongan / Bidang</th>
                    <th className="px-3 py-3 text-center">Aktif</th>
                    <th className="px-3 py-3 text-center">Slip</th>
                    <th className="px-3 py-3 text-right">Gaji Pokok</th>
                    <th className="px-3 py-3 text-right">Tunjangan</th>
                    <th className="px-3 py-3 text-right">Bonus</th>
                    <th className="px-3 py-3 text-right">Komisi</th>
                    <th className="px-3 py-3 text-right">Potongan</th>
                    <th className="px-4 py-3 text-right">Total Dibayar</th>
                    <th className="px-4 py-3 text-right">Komisi Tertahan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#FCE4EF]">
                  {divisionSummaryRows.map((r) => (
                    <tr key={r.division} className="hover:bg-[#FFF8FB]">
                      <td className="px-4 py-3 font-bold text-[#29213A]">{r.division}</td>
                      <td className="px-3 py-3 text-center tabular-nums">{r.empCount}</td>
                      <td className="px-3 py-3 text-center tabular-nums">{r.slipCount}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{formatRupiah(r.baseSalary)}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{formatRupiah(r.allowance)}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{formatRupiah(r.bonus)}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-[#E60073] font-semibold">{formatRupiah(r.commission)}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-rose-600">{r.deduction > 0 ? `-${formatRupiah(r.deduction)}` : '-'}</td>
                      <td className="px-4 py-3 text-right tabular-nums font-bold text-[#29213A]">{formatRupiah(r.netSalary)}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-amber-700 font-semibold">{formatRupiah(r.pendingComm)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* =================== TAB 3: BONUS & KOMISI PROYEK =================== */}
        {!loading && subTab === 'bonus' && (
          <div className="space-y-4">
            <form onSubmit={handleBonusSubmit} className="rounded-2xl bg-white p-4 bcm-soft-border space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#29213A]">Tambah Komisi / Bonus Proyek Manual</h2>
                  <p className="text-[11px] text-[#594A6B]">
                    Untuk pembagian bonus Wedding Organizer, kru lapangan, MUA, hairstylist, atau insentif target di luar kasir POS.
                  </p>
                </div>
                <div className="flex rounded-lg border border-[#E6C5D5] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setBonusMode('fixed')}
                    className={`px-3 py-1 font-semibold cursor-pointer ${bonusMode === 'fixed' ? 'bg-[#E60073] text-white' : 'bg-white text-[#29213A]'}`}
                  >
                    Nominal Tetap
                  </button>
                  <button
                    type="button"
                    onClick={() => setBonusMode('percent')}
                    className={`px-3 py-1 font-semibold cursor-pointer ${bonusMode === 'percent' ? 'bg-[#E60073] text-white' : 'bg-white text-[#29213A]'}`}
                  >
                    Persentase (%)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <select
                  required
                  value={bonusForm.employee_id}
                  onChange={(e) => setBonusForm({ ...bonusForm, employee_id: e.target.value })}
                  className="sm:col-span-3 rounded-xl border border-[#E6C5D5] px-3 py-2"
                >
                  {activeEmployees.map((emp) => {
                    const meta = deriveEmployeeDivision(emp.role_id, emp.position);
                    return (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({meta.division})
                      </option>
                    );
                  })}
                </select>
                <input
                  required
                  placeholder="Keterangan (mis. Bonus Proyek Wedding Gold Royal)"
                  value={bonusForm.title}
                  onChange={(e) => setBonusForm({ ...bonusForm, title: e.target.value })}
                  className="sm:col-span-4 rounded-xl border border-[#E6C5D5] px-3 py-2"
                />
                {bonusMode === 'fixed' ? (
                  <input
                    required
                    type="number"
                    min={1000}
                    placeholder="Nominal Bonus (Rp)"
                    value={bonusForm.amount || ''}
                    onChange={(e) => setBonusForm({ ...bonusForm, amount: Number(e.target.value) })}
                    className="sm:col-span-3 rounded-xl border border-[#E6C5D5] px-3 py-2"
                  />
                ) : (
                  <>
                    <input
                      required
                      type="number"
                      min={1000}
                      placeholder="Nilai Proyek / Dasar (Rp)"
                      value={bonusForm.base_amount || ''}
                      onChange={(e) => setBonusForm({ ...bonusForm, base_amount: Number(e.target.value) })}
                      className="sm:col-span-2 rounded-xl border border-[#E6C5D5] px-3 py-2"
                    />
                    <input
                      required
                      type="number"
                      min={0.1}
                      max={100}
                      step="0.1"
                      placeholder="Tarif %"
                      value={bonusForm.rate}
                      onChange={(e) => setBonusForm({ ...bonusForm, rate: Number(e.target.value) })}
                      className="sm:col-span-1 rounded-xl border border-[#E6C5D5] px-2.5 py-2"
                    />
                  </>
                )}
                <button
                  type="submit"
                  disabled={bonusSubmitting}
                  className="sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-xl bg-[#E60073] text-white font-semibold py-2 px-3 cursor-pointer disabled:opacity-60"
                >
                  <Plus className="h-3.5 w-3.5" /> {bonusSubmitting ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
              {bonusMode === 'percent' && bonusForm.base_amount > 0 && (
                <p className="text-[11px] text-[#7B2CBF] font-semibold">
                  Hasil perhitungan komisi: {formatRupiah(Math.round((bonusForm.base_amount * bonusForm.rate) / 100))}
                </p>
              )}
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-1.5 text-xs">
                {(['ALL', 'Terhitung', 'Dibayar'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setCommStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-lg font-semibold border cursor-pointer ${
                      commStatusFilter === st
                        ? 'bg-[#7B2CBF] text-white border-[#7B2CBF]'
                        : 'bg-white text-[#29213A] border-[#E6C5D5]'
                    }`}
                  >
                    {st === 'ALL' ? 'Semua Status' : st === 'Terhitung' ? 'Belum Dibayar' : 'Sudah Dibayar'}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  exportToCsv(
                    'daftar-komisi-bonus-bcm.csv',
                    filteredCommissions.map((c) => ({
                      id: c.id,
                      tanggal: c.created_at,
                      karyawan: c.employee_name,
                      sumber: c.transaction_id,
                      layanan_proyek: c.service_name,
                      nilai_dasar: c.base_amount,
                      tarif_persen: c.rate,
                      nominal_komisi: c.commission_amount,
                      status: c.status,
                    }))
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E6C5D5] bg-white px-4 py-1.5 text-xs font-semibold cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" /> Ekspor CSV
              </button>
            </div>

            <div className="rounded-2xl bg-white bcm-soft-border overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#FFF5FA] font-semibold text-[#594A6B] border-b border-[#FCE4EF]">
                  <tr>
                    <th className="px-4 py-3">Tanggal</th>
                    <th className="px-4 py-3">Karyawan</th>
                    <th className="px-4 py-3">Keterangan / Layanan</th>
                    <th className="px-4 py-3">Sumber</th>
                    <th className="px-4 py-3 text-right">Nilai Dasar</th>
                    <th className="px-4 py-3 text-right">Tarif</th>
                    <th className="px-4 py-3 text-right">Komisi / Bonus</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#FCE4EF]">
                  {filteredCommissions.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                        Belum ada data komisi atau bonus pada filter ini.
                      </td>
                    </tr>
                  ) : (
                    filteredCommissions.map((c) => (
                      <tr key={c.id} className="hover:bg-[#FFF8FB]">
                        <td className="px-4 py-2.5 whitespace-nowrap">{formatTanggalID(c.created_at)}</td>
                        <td className="px-4 py-2.5 font-semibold text-[#29213A]">{c.employee_name}</td>
                        <td className="px-4 py-2.5">{c.service_name}</td>
                        <td className="px-4 py-2.5 font-mono-num text-[11px] text-[#7B2CBF]">
                          {c.transaction_id}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{formatRupiah(c.base_amount)}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">{c.rate}%</td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-bold text-[#E60073]">
                          {formatRupiah(c.commission_amount)}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`inline-block rounded-lg px-2 py-0.5 font-semibold ${
                              c.status === 'Dibayar'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {c.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* =================== TAB 4: RIWAYAT & SLIP GAJI =================== */}
        {!loading && subTab === 'slips' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2.5 bg-white p-3.5 rounded-2xl bcm-soft-border text-xs">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={slipSearch}
                  onChange={(e) => setSlipSearch(e.target.value)}
                  placeholder="Cari nomor slip, nama karyawan, bidang, atau kode EXP..."
                  className="w-full rounded-xl border border-[#E6C5D5] pl-8 pr-3 py-1.5"
                />
              </div>
              <select
                value={slipPeriodFilter}
                onChange={(e) => setSlipPeriodFilter(e.target.value)}
                className="rounded-xl border border-[#E6C5D5] px-3 py-1.5 font-medium"
              >
                <option value="ALL">Semua Periode</option>
                {distinctPeriods.map((p) => (
                  <option key={p} value={p}>{formatPeriodLabelID(p)}</option>
                ))}
              </select>
              <select
                value={slipDivisionFilter}
                onChange={(e) => setSlipDivisionFilter(e.target.value)}
                className="rounded-xl border border-[#E6C5D5] px-3 py-1.5 font-medium"
              >
                <option value="ALL">Semua Bidang</option>
                {PAYROLL_DIVISIONS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() =>
                  exportToCsv(
                    'riwayat-slip-gaji-bcm.csv',
                    filteredSlips.map((s) => {
                      const emp = employees.find((e) => e.id === s.employee_id);
                      const div = s.division || deriveEmployeeDivision(emp?.role_id, emp?.position).division;
                      return {
                        no_slip: s.slip_number || s.id,
                        periode: s.period,
                        karyawan: s.employee_name,
                        bidang: div,
                        grade: s.grade || '',
                        gaji_pokok: s.base_salary,
                        tunjangan: s.allowance || 0,
                        komisi: s.commission_total,
                        bonus: s.bonus,
                        potongan: s.deduction,
                        gaji_bersih: s.net_salary,
                        ref_pengeluaran: s.expense_id || '',
                        rekening: s.account_name || '',
                        tanggal_bayar: s.paid_at,
                      };
                    })
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E6C5D5] bg-white px-4 py-1.5 font-semibold cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" /> Ekspor CSV
              </button>
            </div>

            <div className="rounded-2xl bg-white bcm-soft-border overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#FFF5FA] font-semibold text-[#594A6B] border-b border-[#FCE4EF]">
                  <tr>
                    <th className="px-4 py-3">No. Slip &amp; Periode</th>
                    <th className="px-4 py-3">Karyawan &amp; Golongan</th>
                    <th className="px-3 py-3 text-right">Gaji Pokok</th>
                    <th className="px-3 py-3 text-right">Tunjangan</th>
                    <th className="px-3 py-3 text-right">Komisi</th>
                    <th className="px-3 py-3 text-right">Bonus</th>
                    <th className="px-3 py-3 text-right">Potongan</th>
                    <th className="px-4 py-3 text-right">Gaji Bersih</th>
                    <th className="px-4 py-3">Ref. Pengeluaran</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#FCE4EF]">
                  {filteredSlips.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="px-4 py-10 text-center text-slate-400">
                        Belum ada slip gaji yang sesuai filter.
                      </td>
                    </tr>
                  ) : (
                    filteredSlips.map((s) => {
                      const emp = employees.find((e) => e.id === s.employee_id);
                      const divMeta = deriveEmployeeDivision(emp?.role_id, emp?.position);
                      const divLabel = s.division || divMeta.division;
                      return (
                        <tr key={s.id} className="hover:bg-[#FFF8FB]">
                          <td className="px-4 py-3 whitespace-nowrap">
                            <p className="font-mono-num font-bold text-[#E60073]">{s.slip_number || s.id}</p>
                            <p className="text-[11px] text-[#594A6B]">{formatPeriodLabelID(s.period)}</p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-bold text-[#29213A]">{s.employee_name}</p>
                            <p className="text-[11px] text-[#7B2CBF] font-medium">{divLabel}</p>
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums">{formatRupiah(s.base_salary)}</td>
                          <td className="px-3 py-3 text-right tabular-nums">{formatRupiah(s.allowance || 0)}</td>
                          <td className="px-3 py-3 text-right tabular-nums text-[#E60073] font-semibold">
                            {formatRupiah(s.commission_total)}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums">{formatRupiah(s.bonus)}</td>
                          <td className="px-3 py-3 text-right tabular-nums text-rose-600">
                            {s.deduction > 0 ? `-${formatRupiah(s.deduction)}` : '-'}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums font-bold text-[#29213A] whitespace-nowrap">
                            {formatRupiah(s.net_salary)}
                          </td>
                          <td className="px-4 py-3 font-mono-num text-[10px] text-[#594A6B]">
                            {s.expense_id || '-'}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setActiveSlip(s)}
                              className="inline-flex items-center gap-1 rounded-full bg-[#FCE4EF] px-3 py-1 text-[11px] font-bold text-[#E60073] hover:bg-[#E60073] hover:text-white cursor-pointer transition-colors"
                            >
                              <Printer className="h-3 w-3" /> Lihat / Cetak Slip
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* =================== MODAL PROSES PAYROLL INDIVIDU =================== */}
      {payTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#29213A]/50 p-4 overflow-y-auto no-print">
          <form
            onSubmit={handlePaySubmit}
            className="w-full max-w-xl rounded-2xl bg-white p-6 space-y-4 bcm-soft-border shadow-2xl my-8"
          >
            <div className="flex items-start justify-between gap-2 border-b border-[#FCE4EF] pb-3">
              <div>
                <h3 className="font-bold text-lg text-[#29213A]">Proses Payroll &amp; Buat Slip Gaji</h3>
                <p className="text-xs text-[#594A6B]">
                  {payTarget.name} · {payTarget.position} ({payTarget.id})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">Periode Gaji</label>
                <input
                  required
                  type="month"
                  value={payForm.period}
                  onChange={(e) => setPayForm({ ...payForm, period: e.target.value })}
                  className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Rekening Pembayaran</label>
                <select
                  value={payForm.account_id}
                  onChange={(e) => setPayForm({ ...payForm, account_id: e.target.value })}
                  className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({formatRupiah(a.balance)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">Golongan / Bidang</label>
                <select
                  value={payForm.division}
                  onChange={(e) => setPayForm({ ...payForm, division: e.target.value })}
                  className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2"
                >
                  {PAYROLL_DIVISIONS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">Grade Jabatan</label>
                <select
                  value={payForm.grade}
                  onChange={(e) => setPayForm({ ...payForm, grade: e.target.value })}
                  className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2"
                >
                  {PAYROLL_GRADES.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">Tunjangan Jabatan / Hadir (Rp)</label>
                <input
                  type="number"
                  min={0}
                  value={payForm.allowance}
                  onChange={(e) => setPayForm({ ...payForm, allowance: Number(e.target.value) })}
                  className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Bonus Tambahan (Rp)</label>
                <input
                  type="number"
                  min={0}
                  value={payForm.bonus}
                  onChange={(e) => setPayForm({ ...payForm, bonus: Number(e.target.value) })}
                  className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="font-semibold block mb-1">Keterangan Bonus (opsional)</label>
                <input
                  value={payForm.bonus_notes}
                  onChange={(e) => setPayForm({ ...payForm, bonus_notes: e.target.value })}
                  placeholder="mis. Bonus pencapaian target bulanan / event wedding"
                  className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Potongan (Rp)</label>
                <input
                  type="number"
                  min={0}
                  value={payForm.deduction}
                  onChange={(e) => setPayForm({ ...payForm, deduction: Number(e.target.value) })}
                  className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Alasan Potongan (opsional)</label>
                <input
                  value={payForm.deduction_notes}
                  onChange={(e) => setPayForm({ ...payForm, deduction_notes: e.target.value })}
                  placeholder="mis. Kasbon / keterlambatan"
                  className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="font-semibold block mb-1">Catatan pada Slip Gaji</label>
                <input
                  value={payForm.notes}
                  onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
                  placeholder="mis. Terima kasih atas dedikasi pelayanan terbaik"
                  className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2"
                />
              </div>
            </div>

            {payTargetPending.length > 0 && (
              <div className="rounded-xl bg-[#FFF5FA] border border-[#FCE4EF] p-3 text-xs space-y-1">
                <p className="font-bold text-[#7B2CBF]">
                  {payTargetPending.length} Komisi / Bonus Tertahan yang akan dicairkan:
                </p>
                <div className="max-h-24 overflow-y-auto space-y-0.5 pr-1">
                  {payTargetPending.map((c) => (
                    <div key={c.id} className="flex justify-between gap-2 text-[11px]">
                      <span className="truncate">{c.service_name}</span>
                      <span className="font-semibold tabular-nums shrink-0">{formatRupiah(c.commission_amount)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-xl bg-[#29213A] text-white p-4 space-y-1 text-xs">
              <div className="flex justify-between"><span>Gaji Pokok</span><span className="tabular-nums">{formatRupiah(payTarget.base_salary)}</span></div>
              <div className="flex justify-between"><span>Tunjangan + Bonus</span><span className="tabular-nums">{formatRupiah(Number(payForm.allowance || 0) + Number(payForm.bonus || 0))}</span></div>
              <div className="flex justify-between"><span>Komisi Layanan/Proyek</span><span className="tabular-nums">{formatRupiah(payTargetCommTotal)}</span></div>
              <div className="flex justify-between text-rose-300"><span>Potongan</span><span className="tabular-nums">-{formatRupiah(payForm.deduction || 0)}</span></div>
              <div className="flex justify-between text-sm font-bold border-t border-white/20 pt-2 mt-1">
                <span>Take Home Pay</span>
                <span className="tabular-nums text-[#FF7AC0]">{formatRupiah(payTargetNet)}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPayTarget(null)} className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold cursor-pointer">
                Batal
              </button>
              <button
                type="submit"
                disabled={paySubmitting}
                className="rounded-full bg-[#E60073] px-5 py-2 text-xs font-semibold text-white hover:bg-[#C20060] cursor-pointer disabled:opacity-60"
              >
                {paySubmitting ? 'Memproses...' : 'Bayar & Terbitkan Slip Gaji'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =================== MODAL PAYROLL KOLEKTIF =================== */}
      {batchOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#29213A]/50 p-4 overflow-y-auto no-print">
          <form
            onSubmit={handleBatchSubmit}
            className="w-full max-w-lg rounded-2xl bg-white p-6 space-y-4 bcm-soft-border shadow-2xl my-8"
          >
            <div className="flex items-start justify-between border-b border-[#FCE4EF] pb-3">
              <div>
                <h3 className="font-bold text-lg text-[#29213A]">Payroll Kolektif per Bidang</h3>
                <p className="text-xs text-[#594A6B]">Karyawan yang sudah dibayar pada periode ini akan dilewati otomatis.</p>
              </div>
              <button type="button" onClick={() => setBatchOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">Periode</label>
                <input
                  required
                  type="month"
                  value={batchForm.period}
                  onChange={(e) => setBatchForm({ ...batchForm, period: e.target.value })}
                  className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Golongan / Bidang</label>
                <select
                  value={batchForm.division}
                  onChange={(e) => setBatchForm({ ...batchForm, division: e.target.value })}
                  className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2"
                >
                  <option value="ALL">Semua Golongan / Bidang</option>
                  {PAYROLL_DIVISIONS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="font-semibold block mb-1">Rekening Sumber Dana</label>
                <select
                  value={batchForm.account_id}
                  onChange={(e) => setBatchForm({ ...batchForm, account_id: e.target.value })}
                  className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({formatRupiah(a.balance)})
                    </option>
                  ))}
                </select>
              </div>
              <label className="sm:col-span-2 flex items-center gap-2 font-medium text-[#29213A]">
                <input
                  type="checkbox"
                  checked={batchForm.use_default_allowance}
                  onChange={(e) => setBatchForm({ ...batchForm, use_default_allowance: e.target.checked })}
                />
                Sertakan tunjangan standar masing-masing bidang
              </label>
              <div>
                <label className="font-semibold block mb-1">Bonus Kolektif / Orang (Rp)</label>
                <input
                  type="number"
                  min={0}
                  value={batchForm.bonus_per_employee}
                  onChange={(e) => setBatchForm({ ...batchForm, bonus_per_employee: Number(e.target.value) })}
                  className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Keterangan Bonus</label>
                <input
                  value={batchForm.bonus_notes}
                  onChange={(e) => setBatchForm({ ...batchForm, bonus_notes: e.target.value })}
                  placeholder="mis. THR / Bonus akhir tahun"
                  className="w-full rounded-xl border border-[#E6C5D5] px-3 py-2"
                />
              </div>
            </div>

            <div className="rounded-xl bg-[#FFF5FA] border border-[#FCE4EF] p-3 text-xs space-y-1.5">
              <p className="font-bold text-[#29213A]">
                {batchEligible.length} Karyawan Akan Dibayar · Estimasi Total:{' '}
                <span className="text-[#E60073] tabular-nums">{formatRupiah(batchTotalEstimate)}</span>
              </p>
              {batchEligible.length === 0 ? (
                <p className="text-slate-400">Semua karyawan pada bidang &amp; periode ini sudah dibayar.</p>
              ) : (
                <ul className="max-h-28 overflow-y-auto space-y-0.5 text-[11px] text-[#594A6B]">
                  {batchEligible.map((emp) => (
                    <li key={emp.id}>• {emp.name} — {deriveEmployeeDivision(emp.role_id, emp.position).division}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setBatchOpen(false)} className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold cursor-pointer">
                Batal
              </button>
              <button
                type="submit"
                disabled={batchSubmitting || batchEligible.length === 0}
                className="rounded-full bg-[#7B2CBF] px-5 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
              >
                {batchSubmitting ? 'Memproses...' : `Bayar ${batchEligible.length} Karyawan`}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =================== PRINTABLE FORMAL SLIP GAJI MODAL =================== */}
      {activeSlip && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#29213A]/60 p-4 overflow-y-auto print:static print:bg-white print:p-0 print:block">
          <div className="w-full max-w-3xl rounded-2xl bg-white shadow-2xl border border-[#F6D5E5] my-6 overflow-hidden print:my-0 print:max-w-none print:rounded-none print:shadow-none print:border-0">
            {/* Modal Action Toolbar (hidden when printing) */}
            <div className="flex items-center justify-between bg-[#FFF5FA] border-b border-[#FCE4EF] px-5 py-3 no-print">
              <p className="text-xs font-bold text-[#29213A]">
                Pratinjau Slip Gaji Resmi · {activeSlip.slip_number || activeSlip.id}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#E60073] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#C20060] cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" /> Cetak / Simpan PDF
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSlip(null)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E6C5D5] bg-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" /> Tutup
                </button>
              </div>
            </div>

            {/* Printable Payslip Body */}
            <div className="p-6 sm:p-8 space-y-6 text-[#29213A]">
              {/* Letterhead */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#E60073] pb-4">
                <div className="space-y-1">
                  <BrandLogo size="md" logoUrl={settings?.logo_url} companyName={settings?.company_name || 'Beauty Care Me'} />
                  <p className="text-[11px] text-[#594A6B] max-w-sm">
                    {settings?.address || 'Beauty Care Me Salon & Wedding Organizer'}
                  </p>
                  <p className="text-[11px] text-[#594A6B]">
                    WA: {settings?.whatsapp || '-'} · Email: {settings?.email || '-'}
                  </p>
                </div>
                <div className="text-right space-y-1">
                  <h2 className="font-display text-xl font-bold tracking-wide text-[#E60073]">
                    SLIP GAJI KARYAWAN
                  </h2>
                  <p className="font-mono-num text-xs font-bold text-[#29213A]">
                    No. {activeSlip.slip_number || activeSlip.id}
                  </p>
                  <p className="text-xs text-[#594A6B]">
                    Periode: <strong>{formatPeriodLabelID(activeSlip.period)}</strong>
                  </p>
                  <p className="text-[11px] text-emerald-700 font-bold">
                    STATUS: {activeSlip.status.toUpperCase()}
                  </p>
                </div>
              </div>

              {/* Employee Identity */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 rounded-xl bg-[#FFF8FB] border border-[#FCE4EF] p-4 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-[#594A6B]">Nama Karyawan</span>
                  <span className="font-bold text-right">{activeSlip.employee_name}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#594A6B]">ID Karyawan</span>
                  <span className="font-mono-num font-semibold text-right">{activeSlip.employee_id}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#594A6B]">Jabatan</span>
                  <span className="font-semibold text-right">{activeSlip.position || '-'}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#594A6B]">Golongan / Bidang</span>
                  <span className="font-bold text-[#7B2CBF] text-right">{activeSlip.division || '-'}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#594A6B]">Grade</span>
                  <span className="font-semibold text-right">{activeSlip.grade || '-'}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#594A6B]">Kehadiran Periode</span>
                  <span className="font-semibold text-right">
                    {activeSlip.attendance_present ?? 0} Hadir · {activeSlip.attendance_permit ?? 0} Izin/Sakit
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#594A6B]">Tanggal Bayar</span>
                  <span className="font-semibold text-right">{formatTanggalID(activeSlip.paid_at)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#594A6B]">Rekening Sumber</span>
                  <span className="font-semibold text-right">{activeSlip.account_name || 'Transfer Bank'}</span>
                </div>
              </div>

              {/* Earnings vs Deductions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="rounded-xl border border-[#FCE4EF] overflow-hidden">
                  <div className="bg-[#FCE4EF]/70 px-3.5 py-2 font-bold text-[#29213A]">
                    A. PENERIMAAN (PENGHASILAN)
                  </div>
                  <div className="p-3.5 space-y-2">
                    <div className="flex justify-between">
                      <span>Gaji Pokok</span>
                      <span className="tabular-nums font-semibold">{formatRupiah(activeSlip.base_salary)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Tunjangan Jabatan &amp; Hadir</span>
                      <span className="tabular-nums font-semibold">{formatRupiah(activeSlip.allowance || 0)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Komisi Layanan &amp; Proyek</span>
                      <span className="tabular-nums font-semibold text-[#E60073]">
                        {formatRupiah(activeSlip.commission_total)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span>
                        Bonus
                        {activeSlip.bonus_notes && (
                          <span className="block text-[10px] text-[#594A6B]">{activeSlip.bonus_notes}</span>
                        )}
                      </span>
                      <span className="tabular-nums font-semibold">{formatRupiah(activeSlip.bonus)}</span>
                    </div>
                    <div className="flex justify-between font-bold border-t border-[#FCE4EF] pt-2 text-[#29213A]">
                      <span>Total Penerimaan</span>
                      <span className="tabular-nums">
                        {formatRupiah(
                          activeSlip.base_salary +
                            (activeSlip.allowance || 0) +
                            activeSlip.commission_total +
                            activeSlip.bonus
                        )}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-[#FCE4EF] overflow-hidden flex flex-col justify-between">
                  <div>
                    <div className="bg-rose-50 px-3.5 py-2 font-bold text-rose-700">
                      B. POTONGAN
                    </div>
                    <div className="p-3.5 space-y-2">
                      <div className="flex justify-between gap-2">
                        <span>
                          Potongan Karyawan
                          {activeSlip.deduction_notes && (
                            <span className="block text-[10px] text-[#594A6B]">{activeSlip.deduction_notes}</span>
                          )}
                        </span>
                        <span className="tabular-nums font-semibold text-rose-600">
                          {formatRupiah(activeSlip.deduction)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="px-3.5 pb-3.5 pt-2">
                    <div className="flex justify-between font-bold border-t border-[#FCE4EF] pt-2 text-rose-700">
                      <span>Total Potongan</span>
                      <span className="tabular-nums">{formatRupiah(activeSlip.deduction)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Commission Breakdown */}
              {activeSlip.commission_items && activeSlip.commission_items.length > 0 && (
                <div className="space-y-1.5 text-xs">
                  <p className="font-bold text-[#7B2CBF]">Rincian Komisi Layanan &amp; Bonus Proyek</p>
                  <table className="w-full border border-[#FCE4EF] rounded-xl overflow-hidden text-left">
                    <thead className="bg-[#FFF5FA] text-[11px] text-[#594A6B] border-b border-[#FCE4EF]">
                      <tr>
                        <th className="px-3 py-2">Uraian</th>
                        <th className="px-3 py-2 text-right">Nilai Dasar</th>
                        <th className="px-3 py-2 text-right">Tarif</th>
                        <th className="px-3 py-2 text-right">Komisi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#FCE4EF]">
                      {activeSlip.commission_items.map((item) => (
                        <tr key={item.id}>
                          <td className="px-3 py-1.5">{item.service_name}</td>
                          <td className="px-3 py-1.5 text-right tabular-nums">{formatRupiah(item.base_amount)}</td>
                          <td className="px-3 py-1.5 text-right tabular-nums">{item.rate}%</td>
                          <td className="px-3 py-1.5 text-right tabular-nums font-semibold">
                            {formatRupiah(item.commission_amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Take Home Pay Banner */}
              <div className="rounded-xl bg-[#29213A] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-white/75">
                    Take Home Pay (Gaji Bersih Diterima)
                  </p>
                  <p className="text-[11px] text-white/70 mt-0.5">
                    Ref. Pencatatan Pengeluaran: <span className="font-mono-num text-amber-300">{activeSlip.expense_id || '-'}</span>
                  </p>
                </div>
                <p className="text-2xl font-bold tabular-nums text-[#FF7AC0]">
                  {formatRupiah(activeSlip.net_salary)}
                </p>
              </div>

              {activeSlip.notes && (
                <p className="text-xs italic text-[#594A6B]">Catatan: {activeSlip.notes}</p>
              )}

              {/* Signatures */}
              <div className="grid grid-cols-2 gap-8 pt-6 text-center text-xs">
                <div>
                  <p className="text-[#594A6B]">Disetujui oleh,</p>
                  <p className="font-bold mt-16 border-t border-[#29213A]/30 pt-1.5 inline-block px-6">
                    Manajemen / Keuangan
                  </p>
                </div>
                <div>
                  <p className="text-[#594A6B]">Diterima oleh,</p>
                  <p className="font-bold mt-16 border-t border-[#29213A]/30 pt-1.5 inline-block px-6">
                    {activeSlip.employee_name}
                  </p>
                </div>
              </div>

              <AppWatermark variant="print" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
