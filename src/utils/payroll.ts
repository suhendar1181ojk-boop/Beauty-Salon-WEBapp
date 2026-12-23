export interface DivisionMeta {
  division: string;
  grade: string;
  unit: 'SALON' | 'WEDDING' | 'UMUM';
  defaultAllowance: number;
  badgeClass: string;
}

export const PAYROLL_DIVISIONS = [
  'Makeup Artist (MUA)',
  'Terapis & Beautician',
  'Hairstylist',
  'Nail & Lash Specialist',
  'Wedding Organizer',
  'Staff & Crew',
  'Manajemen & Admin',
] as const;

export const PAYROLL_GRADES = [
  'Gol. M — Manajemen / Koordinator',
  'Gol. A — Senior Specialist',
  'Gol. B — Madya / Regular',
  'Gol. C — Junior / Crew',
] as const;

export function deriveEmployeeDivision(roleId?: string, position?: string): DivisionMeta {
  const role = String(roleId || '').toUpperCase();
  const pos = String(position || '').toLowerCase();

  if (role === 'MUA' || pos.includes('mua') || pos.includes('makeup') || pos.includes('bridal')) {
    return {
      division: 'Makeup Artist (MUA)',
      grade: 'Gol. A — Senior Specialist',
      unit: 'SALON',
      defaultAllowance: 500000,
      badgeClass: 'bg-pink-50 text-[#E60073] border-pink-200',
    };
  }
  if (role === 'WEDDING_ORGANIZER' || pos.includes('wedding') || pos.includes('wo') || pos.includes('planner')) {
    return {
      division: 'Wedding Organizer',
      grade: 'Gol. M — Manajemen / Koordinator',
      unit: 'WEDDING',
      defaultAllowance: 600000,
      badgeClass: 'bg-purple-50 text-[#7B2CBF] border-purple-200',
    };
  }
  if (role === 'HAIRSTYLIST' || pos.includes('hair')) {
    return {
      division: 'Hairstylist',
      grade: 'Gol. B — Madya / Regular',
      unit: 'SALON',
      defaultAllowance: 350000,
      badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    };
  }
  if (pos.includes('nail') || pos.includes('lash') || pos.includes('brow') || pos.includes('manicure')) {
    return {
      division: 'Nail & Lash Specialist',
      grade: 'Gol. B — Madya / Regular',
      unit: 'SALON',
      defaultAllowance: 300000,
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    };
  }
  if (role === 'TERAPIS' || pos.includes('terapis') || pos.includes('beautician') || pos.includes('spa')) {
    return {
      division: 'Terapis & Beautician',
      grade: 'Gol. B — Madya / Regular',
      unit: 'SALON',
      defaultAllowance: 350000,
      badgeClass: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200',
    };
  }
  if (role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'MANAGER_SALON' || role === 'KASIR' || pos.includes('admin') || pos.includes('kasir') || pos.includes('manager')) {
    return {
      division: 'Manajemen & Admin',
      grade: 'Gol. M — Manajemen / Koordinator',
      unit: 'UMUM',
      defaultAllowance: 500000,
      badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    };
  }
  return {
    division: 'Staff & Crew',
    grade: 'Gol. C — Junior / Crew',
    unit: 'WEDDING',
    defaultAllowance: 250000,
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  };
}

export function formatPeriodLabelID(period?: string): string {
  if (!period || !/^\d{4}-\d{2}$/.test(period)) return period || '-';
  const [y, m] = period.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1, 1));
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);
}
