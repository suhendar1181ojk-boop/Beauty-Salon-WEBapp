export function formatRupiah(amount: number | undefined | null): string {
  const num = Number(amount || 0);
  const rounded = Math.round(Number.isFinite(num) ? num : 0);
  const sign = rounded < 0 ? '-' : '';
  return `${sign}Rp ${Math.abs(rounded).toLocaleString('id-ID')}`;
}

export function formatNumber(amount: number | undefined | null): string {
  const num = Number(amount || 0);
  return Math.round(Number.isFinite(num) ? num : 0).toLocaleString('id-ID');
}

export function formatTanggalID(dateStr?: string): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(d);
}

export function formatTanggalWaktuID(dateStr?: string): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(d);
}

export function getJakartaNowParts(): { date: string; time: string; isoDate: string } {
  const now = new Date();
  const date = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(now);
  const time = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  })
    .format(now)
    .replace(/\./g, ':');
  const isoDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  return { date, time, isoDate };
}

export function exportToCsv(filename: string, rows: Record<string, unknown>[]): void {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const escapeCell = (val: unknown): string => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [
    headers.join(','),
    ...rows.map((r) => headers.map((h) => escapeCell(r[h])).join(',')),
  ].join('\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function safeImageUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return trimmed;
  } catch {
    return undefined;
  }
  return undefined;
}

export type SocialPlatform = 'instagram' | 'tiktok' | 'facebook' | 'youtube' | 'threads' | 'x' | 'maps';

export function safeExternalUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function normalizeSocialUrl(raw?: string, platform?: SocialPlatform): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  // Reject dangerous schemes explicitly
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return undefined;

  // Full URL with scheme
  if (/^https?:\/\//i.test(trimmed)) {
    return safeExternalUrl(trimmed);
  }

  // Domain without scheme (e.g. instagram.com/akun, www.tiktok.com/@akun, maps.app.goo.gl/...)
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(trimmed)) {
    return safeExternalUrl(`https://${trimmed}`);
  }

  // Plain handle conversion for known social platforms
  const handle = trimmed.replace(/^@+/, '').replace(/[^a-zA-Z0-9._-]/g, '');
  if (!handle || !platform || platform === 'maps') return undefined;

  switch (platform) {
    case 'instagram':
      return `https://www.instagram.com/${handle}`;
    case 'tiktok':
      return `https://www.tiktok.com/@${handle}`;
    case 'facebook':
      return `https://www.facebook.com/${handle}`;
    case 'youtube':
      return `https://www.youtube.com/@${handle}`;
    case 'threads':
      return `https://www.threads.net/@${handle}`;
    case 'x':
      return `https://x.com/${handle}`;
    default:
      return undefined;
  }
}

export function formatSocialHandle(raw?: string, fallbackLabel = ''): string {
  if (!raw) return fallbackLabel;
  const trimmed = raw.trim();
  if (!trimmed) return fallbackLabel;
  if (!/^https?:\/\//i.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    const seg = parsed.pathname.split('/').filter(Boolean).pop();
    if (!seg) return fallbackLabel;
    return seg.startsWith('@') ? seg : `@${seg}`;
  } catch {
    return fallbackLabel;
  }
}

