import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  addActivityLog,
  addNotification,
  createPreRestoreSnapshot,
  getDb,
  nextId,
  nowIso,
  postJournalEntry,
  replaceDbState,
  resetOperationalData,
  saveDb,
  todayJakarta,
  type DatabaseState,
  type StoredUserRecord,
} from './server/db';
import { runSeedDemoData } from './server/seedDemo';
import type {
  CashDrawerDenomination,
  CashDrawerMovementRecord,
  CashDrawerSessionRecord,
  RoleId,
  SalaryRecord,
  TransactionItem,
  UserRecord,
} from './src/types';
import { deriveEmployeeDivision } from './src/utils/payroll';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const ADMIN_PASSCODE_ENV = (process.env.ADMIN_PASSCODE || '').trim();
const GAS_EXPORT_PASSCODE_ENV = (process.env.GAS_EXPORT_PASSCODE || '').trim();
const GAS_UNLOCK_TTL_MS = 1000 * 60 * 15; // 15 minutes
const GAS_MAX_FAILED_ATTEMPTS = 5;
const GAS_LOCKOUT_MS = 1000 * 60 * 5; // 5 minutes

interface SessionEntry {
  token: string;
  userId: string;
  roleId: RoleId;
  createdAt: number;
  expiresAt: number;
}

interface GasUnlockEntry {
  token: string;
  userId: string;
  expiresAt: number;
}

const sessions = new Map<string, SessionEntry>();
const gasUnlockTokens = new Map<string, GasUnlockEntry>();
const gasFailedAttempts = new Map<string, { count: number; lockedUntil: number }>();

function hashPassword(password: string, saltHex?: string): { hash: string; salt: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(storedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function sanitizeUser(u: StoredUserRecord): UserRecord {
  return {
    id: u.id,
    username: u.username,
    full_name: u.full_name,
    email: u.email,
    phone: u.phone,
    role_id: u.role_id,
    employee_id: u.employee_id,
    is_online: u.is_online,
    last_login: u.last_login,
    status: u.status,
    created_at: u.created_at,
    updated_at: u.updated_at,
  };
}

function getBearerToken(req: Request): string {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return '';
}

function getSessionUser(req: Request): { user: StoredUserRecord; permissions: string[] } | null {
  const token = getBearerToken(req);
  if (!token) return null;
  const entry = sessions.get(token);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    sessions.delete(token);
    return null;
  }
  const db = getDb();
  const user = db.Users.find((u) => u.id === entry.userId && u.status === 'Aktif');
  if (!user) return null;
  const role = db.Roles.find((r) => r.id === user.role_id);
  return { user, permissions: role ? role.permissions : [] };
}

interface AuthedRequest extends Request {
  authUser?: StoredUserRecord;
  authPermissions?: string[];
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const session = getSessionUser(req);
  if (!session) {
    res.status(401).json({ error: 'Sesi tidak valid atau telah berakhir. Silakan login kembali.' });
    return;
  }
  req.authUser = session.user;
  req.authPermissions = session.permissions;
  next();
}

function requirePerm(perm: string) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Autentikasi diperlukan.' });
      return;
    }
    if (req.authUser.role_id === 'SUPER_ADMIN' || (req.authPermissions || []).includes(perm)) {
      next();
      return;
    }
    res.status(403).json({ error: `Akses ditolak. Jabatan Anda tidak memiliki izin '${perm}'.` });
  };
}

function timeToMinutes(hhmm: string): number {
  const [h, m] = String(hhmm || '00:00').split(':').map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

function minutesToTime(totalMin: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMin));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function normalizePhone(raw: string): string {
  return String(raw || '').replace(/[^\d]/g, '');
}

function upsertCustomer(
  db: DatabaseState,
  input: {
    name: string;
    phone: string;
    email?: string;
    address?: string;
    source_unit: 'SALON' | 'WEDDING';
  }
) {
  const cleanPhone = normalizePhone(input.phone);
  let existing = db.Customers.find((c) => normalizePhone(c.phone) === cleanPhone && cleanPhone.length >= 6);
  const now = nowIso();
  if (existing) {
    if (existing.source_unit !== input.source_unit) {
      existing.source_unit = 'BOTH';
    }
    if (!existing.email && input.email) existing.email = input.email;
    if (!existing.address && input.address) existing.address = input.address;
    existing.updated_at = now;
    return existing;
  }
  const customer = {
    id: nextId(db, 'CUS'),
    name: input.name.trim(),
    phone: input.phone.trim(),
    email: (input.email || '').trim(),
    address: (input.address || '').trim(),
    birth_date: '',
    member_tier: 'Reguler' as const,
    loyalty_points: 0,
    total_spent: 0,
    visit_count: 0,
    preferences: '',
    notes: '',
    source_unit: input.source_unit,
    status: 'Aktif',
    created_at: now,
    updated_at: now,
  };
  db.Customers.unshift(customer);
  return customer;
}

function computeMemberTier(totalSpent: number): 'Reguler' | 'Silver' | 'Gold' | 'VIP' {
  if (totalSpent >= 20000000) return 'VIP';
  if (totalSpent >= 5000000) return 'Gold';
  if (totalSpent >= 1500000) return 'Silver';
  return 'Reguler';
}

function ensureProjectForWedding(db: DatabaseState, weddingId: string, actorName: string) {
  const wb = db.Wedding_Bookings.find((w) => w.id === weddingId);
  if (!wb) return null;
  let existing = db.Wedding_Projects.find((p) => p.wedding_booking_id === weddingId);
  if (existing) return existing;

  const now = nowIso();
  const prjId = nextId(db, 'PRJ');
  const woCoordinator = db.Employees.find((e) => e.role_id === 'WEDDING_ORGANIZER') || db.Employees[0];
  existing = {
    id: prjId,
    wedding_booking_id: wb.id,
    project_name: `${wb.bride_name} & ${wb.groom_name}`,
    event_date: wb.event_date,
    location: wb.event_location,
    coordinator_id: woCoordinator ? woCoordinator.id : '',
    coordinator_name: woCoordinator ? woCoordinator.name : actorName,
    contract_value: wb.contract_value,
    progress: 10,
    notes: wb.notes,
    status: 'Persiapan',
    created_at: now,
    updated_at: now,
  };
  db.Wedding_Projects.unshift(existing);

  const stages = [
    'Konsultasi awal',
    'Pemilihan paket',
    'Survey lokasi',
    'Pemilihan dekorasi',
    'Fitting busana',
    'Trial makeup',
    'Final meeting',
    'Persiapan hari H',
    'Pelaksanaan pernikahan',
    'Evaluasi akhir',
  ];
  stages.forEach((stage, idx) => {
    db.Wedding_Timeline.push({
      id: nextId(db, 'WTL'),
      project_id: prjId,
      stage,
      target_date: wb.event_date,
      notes: '',
      status: idx === 0 ? 'Selesai' : idx === 1 ? 'Proses' : 'Belum',
      created_at: now,
    });
  });

  // Auto-create Bridal Makeup booking on salon calendar if MUA assigned
  if (wb.mua_id && wb.event_date) {
    const hasBridalBooking = db.Salon_Bookings.some((b) => b.source_wedding_id === wb.id);
    if (!hasBridalBooking) {
      const mua = db.Employees.find((e) => e.id === wb.mua_id);
      const bridalSvc = db.Services.find((s) => s.category === 'Bridal Make Up') || db.Services[0];
      if (mua && bridalSvc) {
        db.Salon_Bookings.unshift({
          id: nextId(db, 'BKG'),
          booking_number: `BKG-WED-${wb.id.slice(-3)}`,
          customer_id: wb.customer_id,
          customer_name: wb.bride_name,
          customer_phone: wb.phone,
          service_id: bridalSvc.id,
          service_name: bridalSvc.name,
          employee_id: mua.id,
          employee_name: mua.name,
          booking_date: wb.event_date,
          start_time: '05:00',
          end_time: '08:00',
          duration_minutes: 180,
          price: 0,
          payment_method: 'Termasuk Paket Wedding',
          payment_proof_note: wb.id,
          source_wedding_id: wb.id,
          notes: `Jadwal otomatis dari proyek ${existing.project_name}`,
          status: 'Dikonfirmasi',
          created_at: now,
          updated_at: now,
        });
      }
    }
  }

  return existing;
}

function recalcProjectProgress(db: DatabaseState, projectId: string): void {
  const project = db.Wedding_Projects.find((p) => p.id === projectId);
  if (!project) return;
  const tasks = db.Wedding_Tasks.filter((t) => t.project_id === projectId);
  const timeline = db.Wedding_Timeline.filter((t) => t.project_id === projectId);
  const totalItems = tasks.length + timeline.length;
  if (totalItems === 0) return;
  const doneCount =
    tasks.filter((t) => t.status === 'Selesai').length + timeline.filter((t) => t.status === 'Selesai').length;
  project.progress = Math.round((doneCount / totalItems) * 100);
  project.updated_at = nowIso();
}

function computeBalanceFromJournal(db: DatabaseState) {
  const totals: Record<string, number> = {};
  db.Accounts.forEach((a) => {
    totals[a.code] = 0;
  });
  db.Journal.forEach((j) => {
    j.lines.forEach((l) => {
      const acct = db.Accounts.find((a) => a.code === l.account_code);
      if (!acct) return;
      if (acct.normal_balance === 'DEBIT') {
        totals[l.account_code] = (totals[l.account_code] || 0) + l.debit - l.credit;
      } else {
        totals[l.account_code] = (totals[l.account_code] || 0) + l.credit - l.debit;
      }
    });
  });
  return totals;
}

function computeFinancialSummary(db: DatabaseState, unitFilter = 'ALL', startDate = '', endDate = '') {
  const filteredJournals = db.Journal.filter((j) => {
    if (unitFilter !== 'ALL' && j.business_unit !== unitFilter) return false;
    if (startDate && j.journal_date < startDate) return false;
    if (endDate && j.journal_date > endDate) return false;
    return true;
  });

  let salonRevenue = 0;
  let productRevenue = 0;
  let weddingRevenue = 0;
  let otherRevenue = 0;
  const expensesByCategory: Record<string, number> = {};
  let totalExpenses = 0;

  filteredJournals.forEach((j) => {
    j.lines.forEach((l) => {
      const acct = db.Accounts.find((a) => a.code === l.account_code);
      if (!acct) return;
      if (acct.type === 'PENDAPATAN') {
        const val = l.credit - l.debit;
        if (l.account_code === '4101') salonRevenue += val;
        else if (l.account_code === '4102') productRevenue += val;
        else if (l.account_code === '4103') weddingRevenue += val;
        else otherRevenue += val;
      } else if (acct.type === 'BEBAN') {
        const val = l.debit - l.credit;
        totalExpenses += val;
        expensesByCategory[acct.name] = (expensesByCategory[acct.name] || 0) + val;
      }
    });
  });

  const totalRevenue = salonRevenue + productRevenue + weddingRevenue + otherRevenue;
  const netProfit = totalRevenue - totalExpenses;

  // Balance Sheet (cumulative)
  const cumulative = computeBalanceFromJournal(db);
  const kasBalance = db.Cash_Bank.filter((c) => c.type === 'KAS').reduce((s, c) => s + c.balance, 0);
  const bankBalance = db.Cash_Bank.filter((c) => c.type === 'BANK').reduce((s, c) => s + c.balance, 0);
  const inventoryValue = db.Products.reduce((s, p) => s + Math.max(0, p.stock) * p.buy_price, 0);
  const weddingReceivables = db.Wedding_Bookings.filter((w) => w.status !== 'Dibatalkan').reduce(
    (s, w) => s + Math.max(0, w.contract_value - w.paid_amount),
    0
  );
  const vendorPayables = db.Vendor_Bookings.reduce(
    (s, v) => s + Math.max(0, v.cost - v.paid_amount),
    0
  );

  return {
    profitLoss: {
      salonRevenue,
      productRevenue,
      weddingRevenue,
      otherRevenue,
      totalRevenue,
      totalExpenses,
      expensesByCategory,
      netProfit,
    },
    balanceSheet: {
      assets: {
        kas: kasBalance,
        bank: bankBalance,
        piutangWedding: weddingReceivables,
        persediaan: inventoryValue,
        totalAssets: kasBalance + bankBalance + weddingReceivables + inventoryValue,
      },
      liabilities: {
        utangVendor: vendorPayables,
        totalLiabilities: vendorPayables,
      },
      equity: {
        modal: Math.max(0, cumulative['3101'] || 0),
        labaBerjalan: netProfit,
        totalEquity: kasBalance + bankBalance + weddingReceivables + inventoryValue - vendorPayables,
      },
      rawAccounts: cumulative,
    },
    cashFlow: {
      kasBalance,
      bankBalance,
      totalLiquidity: kasBalance + bankBalance,
      cashIn: totalRevenue,
      cashOut: totalExpenses,
      netCashFlow: totalRevenue - totalExpenses,
    },
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // Basic security headers (do not set X-Frame-Options because preview runs in iframe)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Ensure DB initialized on startup
  getDb();

  // ================= SECURE IMAGE UPLOADS =================
  const UPLOAD_DIR = path.resolve(process.cwd(), 'data', 'uploads');
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
  const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
  const SAFE_UPLOAD_NAME_RE = /^[a-f0-9-]{16,}\.(jpg|png|webp)$/;

  function detectImageType(buf: Buffer): { ext: 'jpg' | 'png' | 'webp'; mime: string } | null {
    if (buf.length < 12) return null;
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
      return { ext: 'jpg', mime: 'image/jpeg' };
    }
    if (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    ) {
      return { ext: 'png', mime: 'image/png' };
    }
    if (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      return { ext: 'webp', mime: 'image/webp' };
    }
    return null;
  }

  app.post('/api/upload', requireAuth, (req: AuthedRequest, res) => {
    const rawDataUrl = String(req.body?.dataUrl || '');
    const match = /^data:(image\/(?:jpeg|jpg|pjpeg|png|x-png|webp)|application\/octet-stream);base64,([A-Za-z0-9+/=\s]+)$/i.exec(rawDataUrl);
    if (!match) {
      res.status(400).json({ error: 'Format file tidak didukung. Gunakan gambar JPG, PNG, atau WebP.' });
      return;
    }
    const base64Payload = match[2].replace(/\s+/g, '');
    const buffer = Buffer.from(base64Payload, 'base64');
    if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
      res.status(400).json({ error: 'Ukuran gambar maksimal 5 MB.' });
      return;
    }
    const detected = detectImageType(buffer);
    if (!detected) {
      res.status(400).json({ error: 'Isi file bukan gambar JPG, PNG, atau WebP yang valid.' });
      return;
    }
    const safeName = `${crypto.randomUUID()}.${detected.ext}`;
    const destPath = path.resolve(UPLOAD_DIR, safeName);
    if (!destPath.startsWith(UPLOAD_DIR + path.sep)) {
      res.status(400).json({ error: 'Lokasi file tidak valid.' });
      return;
    }
    fs.writeFileSync(destPath, buffer);
    addActivityLog(
      getDb(),
      req.authUser!,
      'UPLOAD_IMAGE',
      'Media',
      `Mengunggah gambar ${safeName} (${Math.round(buffer.length / 1024)} KB).`
    );
    saveDb();
    res.status(201).json({ url: `/api/uploads/${safeName}`, filename: safeName });
  });

  app.get('/api/uploads/:filename', (req, res) => {
    const filename = String(req.params.filename || '');
    if (!SAFE_UPLOAD_NAME_RE.test(filename)) {
      res.status(404).json({ error: 'File tidak ditemukan.' });
      return;
    }
    const resolved = path.resolve(UPLOAD_DIR, filename);
    if (!resolved.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'File tidak ditemukan.' });
      return;
    }
    const ext = path.extname(filename).toLowerCase();
    const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    res.setHeader('Content-Type', mime);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(resolved);
  });

  // ================= AUTH =================
  app.get('/api/auth/status', (_req, res) => {
    const db = getDb();
    res.json({
      hasAdmin: db.Users.some((u) => u.role_id === 'SUPER_ADMIN'),
      passcodeConfigured: Boolean(ADMIN_PASSCODE_ENV),
      companyName: db.Settings.company_name,
    });
  });

  app.post('/api/auth/setup', (req, res) => {
    const db = getDb();
    if (ADMIN_PASSCODE_ENV) {
      res.status(403).json({ error: 'ADMIN_PASSCODE telah dikonfigurasi di server. Gunakan halaman login.' });
      return;
    }
    if (db.Users.some((u) => u.role_id === 'SUPER_ADMIN')) {
      res.status(409).json({ error: 'Akun Super Admin sudah dibuat. Silakan login.' });
      return;
    }
    const { username, full_name, email, password } = req.body || {};
    if (!username || String(username).trim().length < 3) {
      res.status(400).json({ error: 'Username minimal 3 karakter.' });
      return;
    }
    if (!password || String(password).length < 6) {
      res.status(400).json({ error: 'Password minimal 6 karakter.' });
      return;
    }
    const cleanUser = String(username).trim().toLowerCase();
    const { hash, salt } = hashPassword(String(password));
    const now = nowIso();
    const newUser: StoredUserRecord = {
      id: nextId(db, 'USR'),
      username: cleanUser,
      password_hash: hash,
      password_salt: salt,
      full_name: String(full_name || 'Pemilik Beauty Care Me').trim(),
      email: String(email || db.Settings.email).trim(),
      phone: '',
      role_id: 'SUPER_ADMIN',
      employee_id: '',
      is_online: true,
      last_login: now,
      status: 'Aktif',
      created_at: now,
      updated_at: now,
    };
    db.Users.push(newUser);
    addActivityLog(db, newUser, 'SETUP_ADMIN', 'Autentikasi', `Akun Super Admin pertama (${cleanUser}) berhasil dibuat.`);
    saveDb();

    const token = crypto.randomBytes(32).toString('hex');
    sessions.set(token, {
      token,
      userId: newUser.id,
      roleId: newUser.role_id,
      createdAt: Date.now(),
      expiresAt: Date.now() + SESSION_TTL_MS,
    });
    const role = db.Roles.find((r) => r.id === newUser.role_id);
    res.status(201).json({
      token,
      user: sanitizeUser(newUser),
      role,
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const db = getDb();
    const { username, password } = req.body || {};
    const cleanUser = String(username || '').trim().toLowerCase();
    const pwd = String(password || '');
    if (!cleanUser || !pwd) {
      res.status(400).json({ error: 'Username dan password wajib diisi.' });
      return;
    }

    // Optional env override passcode for Super Admin
    if (ADMIN_PASSCODE_ENV && cleanUser === 'admin' && pwd === ADMIN_PASSCODE_ENV) {
      let adminUser = db.Users.find((u) => u.role_id === 'SUPER_ADMIN');
      if (!adminUser) {
        const now = nowIso();
        const { hash, salt } = hashPassword(pwd);
        adminUser = {
          id: nextId(db, 'USR'),
          username: 'admin',
          password_hash: hash,
          password_salt: salt,
          full_name: 'Pemilik : Admin',
          email: db.Settings.email,
          phone: '',
          role_id: 'SUPER_ADMIN',
          employee_id: '',
          is_online: true,
          last_login: now,
          status: 'Aktif',
          created_at: now,
          updated_at: now,
        };
        db.Users.push(adminUser);
      } else {
        adminUser.is_online = true;
        adminUser.last_login = nowIso();
      }
      addActivityLog(db, adminUser, 'LOGIN', 'Autentikasi', 'Login Super Admin berhasil.');
      saveDb();
      const token = crypto.randomBytes(32).toString('hex');
      sessions.set(token, {
        token,
        userId: adminUser.id,
        roleId: adminUser.role_id,
        createdAt: Date.now(),
        expiresAt: Date.now() + SESSION_TTL_MS,
      });
      const role = db.Roles.find((r) => r.id === adminUser!.role_id);
      res.json({ token, user: sanitizeUser(adminUser), role });
      return;
    }

    const user = db.Users.find((u) => u.username.toLowerCase() === cleanUser);
    if (!user || user.status !== 'Aktif' || !verifyPassword(pwd, user.password_salt, user.password_hash)) {
      res.status(401).json({ error: 'Username atau password tidak sesuai.' });
      return;
    }

    user.is_online = true;
    user.last_login = nowIso();
    addActivityLog(db, user, 'LOGIN', 'Autentikasi', `Pengguna ${user.username} berhasil login.`);
    saveDb();

    const token = crypto.randomBytes(32).toString('hex');
    sessions.set(token, {
      token,
      userId: user.id,
      roleId: user.role_id,
      createdAt: Date.now(),
      expiresAt: Date.now() + SESSION_TTL_MS,
    });
    const role = db.Roles.find((r) => r.id === user.role_id);
    res.json({ token, user: sanitizeUser(user), role });
  });

  app.post('/api/auth/logout', (req: AuthedRequest, res) => {
    const token = getBearerToken(req);
    const session = getSessionUser(req);
    if (token) sessions.delete(token);
    if (session) {
      session.user.is_online = false;
      addActivityLog(getDb(), session.user, 'LOGOUT', 'Autentikasi', `Pengguna ${session.user.username} logout.`);
      saveDb();
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const role = db.Roles.find((r) => r.id === req.authUser!.role_id);
    res.json({ user: sanitizeUser(req.authUser!), role });
  });

  app.post('/api/auth/change-password', requireAuth, (req: AuthedRequest, res) => {
    const { currentPassword, newPassword } = req.body || {};
    if (!newPassword || String(newPassword).length < 6) {
      res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
      return;
    }
    if (!verifyPassword(String(currentPassword || ''), req.authUser!.password_salt, req.authUser!.password_hash)) {
      res.status(400).json({ error: 'Password saat ini salah.' });
      return;
    }
    const { hash, salt } = hashPassword(String(newPassword));
    req.authUser!.password_hash = hash;
    req.authUser!.password_salt = salt;
    req.authUser!.updated_at = nowIso();
    addActivityLog(getDb(), req.authUser!, 'CHANGE_PASSWORD', 'Akun', 'Password akun diperbarui.');
    saveDb();
    res.json({ ok: true });
  });

  // ================= PUBLIC WEBSITE & BOOKING =================
  app.get('/api/public/website', (_req, res) => {
    const db = getDb();
    res.json({
      settings: db.Settings,
      services: db.Services.filter((s) => s.status === 'Aktif'),
      serviceCategories: db.Service_Categories.filter((c) => c.status === 'Aktif'),
      weddingPackages: db.Wedding_Packages.filter((w) => w.status === 'Aktif'),
      gallery: db.Gallery.filter((g) => g.status === 'Aktif'),
      testimonials: db.Testimonials.filter((t) => t.status === 'Aktif'),
      team: db.Employees.filter((e) => e.status === 'Aktif'),
      promotions: db.Promotions.filter((p) => p.status === 'Aktif'),
    });
  });

  app.post('/api/public/bookings/salon', (req, res) => {
    const db = getDb();
    const {
      customer_name,
      customer_phone,
      customer_email,
      service_id,
      employee_id,
      booking_date,
      start_time,
      payment_method,
      payment_proof_note,
      notes,
    } = req.body || {};

    if (!customer_name || !customer_phone || !service_id || !booking_date || !start_time) {
      res.status(400).json({ error: 'Mohon lengkapi nama, nomor HP, layanan, tanggal, dan jam booking.' });
      return;
    }

    const svc = db.Services.find((s) => s.id === service_id && s.status === 'Aktif');
    if (!svc) {
      res.status(404).json({ error: 'Layanan tidak ditemukan.' });
      return;
    }

    const emp =
      db.Employees.find((e) => e.id === employee_id && e.status === 'Aktif') ||
      db.Employees.find((e) => e.status === 'Aktif');
    if (!emp) {
      res.status(400).json({ error: 'Belum ada terapis aktif.' });
      return;
    }

    const startMin = timeToMinutes(String(start_time));
    const endMin = startMin + svc.duration_minutes;
    const conflict = db.Salon_Bookings.find((b) => {
      if (b.booking_date !== booking_date) return false;
      if (b.employee_id !== emp.id) return false;
      if (b.status === 'Dibatalkan') return false;
      const bStart = timeToMinutes(b.start_time);
      const bEnd = timeToMinutes(b.end_time);
      return startMin < bEnd && endMin > bStart;
    });
    if (conflict) {
      res.status(409).json({
        error: `Jadwal bentrok! ${emp.name} sudah memiliki booking pada ${conflict.start_time} - ${conflict.end_time}. Silakan pilih jam atau terapis lain.`,
      });
      return;
    }

    const customer = upsertCustomer(db, {
      name: String(customer_name),
      phone: String(customer_phone),
      email: customer_email ? String(customer_email) : '',
      source_unit: 'SALON',
    });

    const id = nextId(db, 'BKG');
    const bookingNumber = `${db.Settings.booking_prefix || 'BKG'}-${booking_date.replace(/-/g, '')}-${id.slice(-3)}`;
    const now = nowIso();
    const record = {
      id,
      booking_number: bookingNumber,
      customer_id: customer.id,
      customer_name: customer.name,
      customer_phone: customer.phone,
      service_id: svc.id,
      service_name: svc.name,
      employee_id: emp.id,
      employee_name: emp.name,
      booking_date: String(booking_date),
      start_time: minutesToTime(startMin),
      end_time: minutesToTime(endMin),
      duration_minutes: svc.duration_minutes,
      price: svc.promo_price > 0 ? svc.promo_price : svc.normal_price,
      payment_method: String(payment_method || 'Bayar di Salon'),
      payment_proof_note: String(payment_proof_note || ''),
      source_wedding_id: '',
      notes: String(notes || ''),
      status: 'Menunggu konfirmasi' as const,
      created_at: now,
      updated_at: now,
    };
    db.Salon_Bookings.unshift(record);
    addNotification(
      db,
      'Booking Salon Baru',
      `${customer.name} memesan ${svc.name} pada ${booking_date} pukul ${record.start_time} (${bookingNumber}).`,
      'BOOKING'
    );
    saveDb();
    res.status(201).json(record);
  });

  app.post('/api/public/bookings/wedding', (req, res) => {
    const db = getDb();
    const {
      groom_name,
      bride_name,
      phone,
      email,
      address,
      event_date,
      event_location,
      guest_count,
      package_id,
      budget_estimate,
      notes,
    } = req.body || {};

    if (!groom_name || !bride_name || !phone || !event_date) {
      res.status(400).json({ error: 'Nama kedua calon pengantin, nomor HP, dan tanggal acara wajib diisi.' });
      return;
    }

    const pkg = db.Wedding_Packages.find((p) => p.id === package_id);
    if (!pkg) {
      res.status(404).json({ error: 'Paket wedding tidak ditemukan.' });
      return;
    }

    const dateConflict = db.Wedding_Bookings.find(
      (w) =>
        w.event_date === event_date &&
        w.status !== 'Dibatalkan' &&
        (w.event_location || '').toLowerCase() === String(event_location || '').toLowerCase() &&
        Boolean(event_location)
    );
    if (dateConflict) {
      res.status(409).json({
        error: `Tanggal ${event_date} di lokasi tersebut sudah terdaftar. Silakan hubungi tim untuk ketersediaan jadwal.`,
      });
      return;
    }

    const customer = upsertCustomer(db, {
      name: String(bride_name),
      phone: String(phone),
      email: email ? String(email) : '',
      address: address ? String(address) : '',
      source_unit: 'WEDDING',
    });

    const id = nextId(db, 'WED');
    const bookingNumber = `${db.Settings.wedding_prefix || 'WED'}-${String(event_date).replace(/-/g, '')}-${id.slice(-3)}`;
    const defaultMua = db.Employees.find((e) => e.role_id === 'MUA' && e.status === 'Aktif');
    const now = nowIso();
    const record = {
      id,
      booking_number: bookingNumber,
      customer_id: customer.id,
      groom_name: String(groom_name).trim(),
      bride_name: String(bride_name).trim(),
      phone: String(phone).trim(),
      email: String(email || '').trim(),
      address: String(address || '').trim(),
      event_date: String(event_date),
      event_location: String(event_location || 'Akan dikonfirmasi').trim(),
      guest_count: Number(guest_count || pkg.guest_count || 200),
      package_id: pkg.id,
      package_name: pkg.name,
      contract_value: pkg.price,
      dp_required: Math.round(pkg.price * 0.3),
      paid_amount: 0,
      budget_estimate: Number(budget_estimate || Math.round(pkg.price * 0.7)),
      mua_id: defaultMua ? defaultMua.id : '',
      mua_name: defaultMua ? defaultMua.name : '',
      consultation_date: '',
      notes: String(notes || '').trim(),
      proof_note: '',
      status: 'Konsultasi' as const,
      created_at: now,
      updated_at: now,
    };
    db.Wedding_Bookings.unshift(record);
    addNotification(
      db,
      'Konsultasi Wedding Baru',
      `${record.bride_name} & ${record.groom_name} memilih ${pkg.name} untuk tanggal ${event_date}.`,
      'WEDDING'
    );
    saveDb();
    res.status(201).json(record);
  });

  app.get('/api/public/bookings/check/:code', (req, res) => {
    const db = getDb();
    const code = String(req.params.code || '').trim().toUpperCase();
    const salon = db.Salon_Bookings.find((b) => b.booking_number.toUpperCase() === code || b.id.toUpperCase() === code);
    if (salon) {
      res.json({ type: 'SALON', booking: salon });
      return;
    }
    const wedding = db.Wedding_Bookings.find((w) => w.booking_number.toUpperCase() === code || w.id.toUpperCase() === code);
    if (wedding) {
      res.json({ type: 'WEDDING', booking: wedding });
      return;
    }
    res.status(404).json({ error: 'Nomor booking tidak ditemukan.' });
  });

  // ================= DASHBOARD =================
  app.get('/api/dashboard', requireAuth, requirePerm('dashboard'), (_req, res) => {
    const db = getDb();
    const today = todayJakarta();
    const monthPrefix = today.slice(0, 7);

    const todayTransactions = db.Transactions.filter(
      (t) => t.status !== 'Dibatalkan' && t.created_at.slice(0, 10) === today
    );
    const todaySales = todayTransactions.reduce((s, t) => s + t.total_amount, 0);
    const todayBookings = db.Salon_Bookings.filter((b) => b.booking_date === today && b.status !== 'Dibatalkan');
    const pendingBookings = db.Salon_Bookings.filter((b) => b.status === 'Menunggu konfirmasi');
    const lowStockProducts = db.Products.filter((p) => p.status === 'Aktif' && p.stock <= p.min_stock);

    const financeMonth = computeFinancialSummary(db, 'ALL', `${monthPrefix}-01`, `${monthPrefix}-31`);
    const financeAll = computeFinancialSummary(db, 'ALL');

    // Last 7 days chart series
    const chartLabels: string[] = [];
    const salonSeries: number[] = [];
    const weddingSeries: number[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(d);
      const label = new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        timeZone: 'Asia/Jakarta',
      }).format(d);
      chartLabels.push(label);
      const salonDay = db.Journal.filter((j) => j.journal_date === iso && j.business_unit === 'SALON').reduce(
        (s, j) => s + j.lines.filter((l) => l.account_code === '4101' || l.account_code === '4102').reduce((a, l) => a + l.credit - l.debit, 0),
        0
      );
      const wedDay = db.Journal.filter((j) => j.journal_date === iso && j.business_unit === 'WEDDING').reduce(
        (s, j) => s + j.lines.filter((l) => l.account_code === '4103').reduce((a, l) => a + l.credit - l.debit, 0),
        0
      );
      salonSeries.push(salonDay);
      weddingSeries.push(wedDay);
    }

    const activeWeddingBookings = db.Wedding_Bookings.filter((w) => w.status !== 'Dibatalkan');
    const totalContractValue = activeWeddingBookings.reduce((s, w) => s + w.contract_value, 0);
    const totalWeddingPaid = activeWeddingBookings.reduce((s, w) => s + w.paid_amount, 0);
    const totalWeddingReceivable = Math.max(0, totalContractValue - totalWeddingPaid);
    const totalWeddingExpense = db.Wedding_Expenses.reduce((s, e) => s + e.actual_amount, 0) + db.Vendor_Bookings.reduce((s, v) => s + v.paid_amount, 0);

    res.json({
      salon: {
        todaySales,
        todayTransactionsCount: todayTransactions.length,
        todayBookingsCount: todayBookings.length,
        pendingBookingsCount: pendingBookings.length,
        totalCustomers: db.Customers.length,
        activeTherapists: db.Employees.filter((e) => e.status === 'Aktif').length,
        lowStockCount: lowStockProducts.length,
        monthlyRevenue: financeMonth.profitLoss.totalRevenue,
        monthlyExpense: financeMonth.profitLoss.totalExpenses,
        monthlyNetProfit: financeMonth.profitLoss.netProfit,
        kasBalance: financeAll.cashFlow.kasBalance,
        bankBalance: financeAll.cashFlow.bankBalance,
      },
      wedding: {
        totalClients: activeWeddingBookings.length,
        upcomingEvents: activeWeddingBookings.filter((w) => w.event_date >= today && w.status !== 'Selesai').length,
        newBookings: activeWeddingBookings.filter((w) => ['Prospek', 'Konsultasi', 'Penawaran', 'Menunggu DP'].includes(w.status)).length,
        inPreparation: db.Wedding_Projects.filter((p) => ['Aktif', 'Persiapan', 'Pelaksanaan'].includes(p.status)).length,
        completed: activeWeddingBookings.filter((w) => w.status === 'Selesai').length,
        totalContractValue,
        totalPaid: totalWeddingPaid,
        receivables: totalWeddingReceivable,
        eventExpenses: totalWeddingExpense,
        estimatedProfit: totalContractValue - activeWeddingBookings.reduce((s, w) => s + w.budget_estimate, 0),
      },
      todayBookings,
      lowStockProducts,
      recentTransactions: db.Transactions.slice(0, 6),
      upcomingWeddings: activeWeddingBookings
        .filter((w) => w.event_date >= today)
        .sort((a, b) => a.event_date.localeCompare(b.event_date))
        .slice(0, 5),
      charts: {
        labels: chartLabels,
        salonSeries,
        weddingSeries,
      },
      unreadNotifications: db.Notifications.filter((n) => !n.is_read).length,
    });
  });

  // ================= CUSTOMERS (CRM) =================
  app.get('/api/customers', requireAuth, requirePerm('customers'), (_req, res) => {
    const db = getDb();
    res.json(db.Customers);
  });

  app.post('/api/customers', requireAuth, requirePerm('customers'), (req: AuthedRequest, res) => {
    const db = getDb();
    const { name, phone, email, address, birth_date, preferences, notes, source_unit } = req.body || {};
    if (!name || !phone) {
      res.status(400).json({ error: 'Nama dan nomor HP pelanggan wajib diisi.' });
      return;
    }
    const cleanPhone = normalizePhone(String(phone));
    if (db.Customers.some((c) => normalizePhone(c.phone) === cleanPhone && cleanPhone.length >= 6)) {
      res.status(409).json({ error: 'Nomor HP sudah terdaftar. Sistem mencegah data pelanggan ganda.' });
      return;
    }
    const now = nowIso();
    const customer = {
      id: nextId(db, 'CUS'),
      name: String(name).trim(),
      phone: String(phone).trim(),
      email: String(email || '').trim(),
      address: String(address || '').trim(),
      birth_date: String(birth_date || ''),
      member_tier: 'Reguler' as const,
      loyalty_points: 0,
      total_spent: 0,
      visit_count: 0,
      preferences: String(preferences || ''),
      notes: String(notes || ''),
      source_unit: (source_unit === 'WEDDING' || source_unit === 'BOTH' ? source_unit : 'SALON') as 'SALON' | 'WEDDING' | 'BOTH',
      status: 'Aktif',
      created_at: now,
      updated_at: now,
    };
    db.Customers.unshift(customer);
    addActivityLog(db, req.authUser!, 'CREATE_CUSTOMER', 'Pelanggan', `Menambah pelanggan ${customer.name} (${customer.id}).`);
    saveDb();
    res.status(201).json(customer);
  });

  app.put('/api/customers/:id', requireAuth, requirePerm('customers'), (req: AuthedRequest, res) => {
    const db = getDb();
    const cust = db.Customers.find((c) => c.id === req.params.id);
    if (!cust) {
      res.status(404).json({ error: 'Pelanggan tidak ditemukan.' });
      return;
    }
    const allowed = ['name', 'phone', 'email', 'address', 'birth_date', 'preferences', 'notes', 'status', 'member_tier', 'loyalty_points'];
    allowed.forEach((k) => {
      if (req.body[k] !== undefined) {
        (cust as unknown as Record<string, unknown>)[k] = req.body[k];
      }
    });
    cust.updated_at = nowIso();
    addActivityLog(db, req.authUser!, 'UPDATE_CUSTOMER', 'Pelanggan', `Memperbarui pelanggan ${cust.name} (${cust.id}).`);
    saveDb();
    res.json(cust);
  });

  app.delete('/api/customers/:id', requireAuth, requirePerm('customers'), (req: AuthedRequest, res) => {
    const db = getDb();
    const idx = db.Customers.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Pelanggan tidak ditemukan.' });
      return;
    }
    const [removed] = db.Customers.splice(idx, 1);
    addActivityLog(db, req.authUser!, 'DELETE_CUSTOMER', 'Pelanggan', `Menghapus pelanggan ${removed.name} (${removed.id}).`);
    saveDb();
    res.json({ ok: true });
  });

  // ================= SERVICES & RECIPES =================
  app.get('/api/services', requireAuth, (_req, res) => {
    const db = getDb();
    res.json({
      services: db.Services,
      categories: db.Service_Categories,
      recipes: db.Service_Recipes,
    });
  });

  app.post('/api/services', requireAuth, requirePerm('services'), (req: AuthedRequest, res) => {
    const db = getDb();
    const { name, category, description, normal_price, promo_price, duration_minutes, commission_rate, photo_url, featured, status } = req.body || {};
    if (!name || !category || Number(normal_price) < 0) {
      res.status(400).json({ error: 'Nama layanan, kategori, dan harga normal wajib diisi.' });
      return;
    }
    const now = nowIso();
    const svc = {
      id: nextId(db, 'SAL'),
      name: String(name).trim(),
      category: String(category),
      description: String(description || ''),
      normal_price: Number(normal_price || 0),
      promo_price: Number(promo_price || 0),
      duration_minutes: Math.max(15, Number(duration_minutes || 60)),
      commission_rate: Math.max(0, Math.min(100, Number(commission_rate ?? db.Settings.default_commission_percent))),
      photo_url: String(photo_url || '/src/assets/images/salon_facial_treatment_1798012351982.jpg'),
      featured: Boolean(featured),
      status: String(status || 'Aktif'),
      created_at: now,
      updated_at: now,
    };
    db.Services.unshift(svc);
    addActivityLog(db, req.authUser!, 'CREATE_SERVICE', 'Layanan', `Menambah layanan ${svc.name} (${svc.id}).`);
    saveDb();
    res.status(201).json(svc);
  });

  app.put('/api/services/:id', requireAuth, requirePerm('services'), (req: AuthedRequest, res) => {
    const db = getDb();
    const svc = db.Services.find((s) => s.id === req.params.id);
    if (!svc) {
      res.status(404).json({ error: 'Layanan tidak ditemukan.' });
      return;
    }
    const fields = ['name', 'category', 'description', 'normal_price', 'promo_price', 'duration_minutes', 'commission_rate', 'photo_url', 'featured', 'status'];
    fields.forEach((f) => {
      if (req.body[f] !== undefined) (svc as unknown as Record<string, unknown>)[f] = req.body[f];
    });
    svc.updated_at = nowIso();
    addActivityLog(db, req.authUser!, 'UPDATE_SERVICE', 'Layanan', `Memperbarui layanan ${svc.name}.`);
    saveDb();
    res.json(svc);
  });

  app.delete('/api/services/:id', requireAuth, requirePerm('services'), (req: AuthedRequest, res) => {
    const db = getDb();
    const idx = db.Services.findIndex((s) => s.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Layanan tidak ditemukan.' });
      return;
    }
    const [removed] = db.Services.splice(idx, 1);
    addActivityLog(db, req.authUser!, 'DELETE_SERVICE', 'Layanan', `Menghapus layanan ${removed.name}.`);
    saveDb();
    res.json({ ok: true });
  });

  app.post('/api/recipes', requireAuth, requirePerm('services'), (req: AuthedRequest, res) => {
    const db = getDb();
    const { service_id, product_id, quantity } = req.body || {};
    if (!service_id || !product_id || Number(quantity) <= 0) {
      res.status(400).json({ error: 'Layanan, produk, dan jumlah pemakaian wajib diisi.' });
      return;
    }
    const rec = {
      id: nextId(db, 'RCP'),
      service_id: String(service_id),
      product_id: String(product_id),
      quantity: Number(quantity),
      status: 'Aktif',
    };
    db.Service_Recipes.push(rec);
    saveDb();
    res.status(201).json(rec);
  });

  app.delete('/api/recipes/:id', requireAuth, requirePerm('services'), (req, res) => {
    const db = getDb();
    db.Service_Recipes = db.Service_Recipes.filter((r) => r.id !== req.params.id);
    saveDb();
    res.json({ ok: true });
  });

  // ================= EMPLOYEES, ATTENDANCE, COMMISSIONS, SALARIES =================
  app.get('/api/employees', requireAuth, (_req, res) => {
    const db = getDb();
    res.json({
      employees: db.Employees,
      attendance: db.Attendance,
      commissions: db.Employee_Commissions,
      salaries: db.Salaries,
      cashBankAccounts: db.Cash_Bank,
    });
  });

  app.post('/api/employees', requireAuth, requirePerm('employees'), (req: AuthedRequest, res) => {
    const db = getDb();
    const { name, position, role_id, specialty, phone, work_schedule, day_off, commission_rate, base_salary, photo_url, status } = req.body || {};
    if (!name || !position) {
      res.status(400).json({ error: 'Nama dan jabatan karyawan wajib diisi.' });
      return;
    }
    const now = nowIso();
    const emp = {
      id: nextId(db, 'EMP'),
      name: String(name).trim(),
      photo_url: String(photo_url || '/src/assets/images/salon_facial_treatment_1798012351982.jpg'),
      position: String(position).trim(),
      role_id: (role_id || 'TERAPIS') as RoleId,
      specialty: String(specialty || ''),
      phone: String(phone || ''),
      work_schedule: String(work_schedule || '09:00 - 18:00'),
      day_off: String(day_off || 'Senin'),
      commission_rate: Number(commission_rate || 10),
      base_salary: Number(base_salary || 0),
      status: String(status || 'Aktif'),
      created_at: now,
      updated_at: now,
    };
    db.Employees.push(emp);
    addActivityLog(db, req.authUser!, 'CREATE_EMPLOYEE', 'Karyawan', `Menambah karyawan ${emp.name} (${emp.id}).`);
    saveDb();
    res.status(201).json(emp);
  });

  app.put('/api/employees/:id', requireAuth, requirePerm('employees'), (req: AuthedRequest, res) => {
    const db = getDb();
    const emp = db.Employees.find((e) => e.id === req.params.id);
    if (!emp) {
      res.status(404).json({ error: 'Karyawan tidak ditemukan.' });
      return;
    }
    const fields = ['name', 'position', 'role_id', 'specialty', 'phone', 'work_schedule', 'day_off', 'commission_rate', 'base_salary', 'photo_url', 'status'];
    fields.forEach((f) => {
      if (req.body[f] !== undefined) (emp as unknown as Record<string, unknown>)[f] = req.body[f];
    });
    emp.updated_at = nowIso();
    saveDb();
    res.json(emp);
  });

  app.post('/api/attendance', requireAuth, requirePerm('employees'), (req: AuthedRequest, res) => {
    const db = getDb();
    const { employee_id, date, shift, check_in, check_out, status, notes } = req.body || {};
    const emp = db.Employees.find((e) => e.id === employee_id);
    if (!emp) {
      res.status(404).json({ error: 'Karyawan tidak ditemukan.' });
      return;
    }
    const rec = {
      id: nextId(db, 'ATT'),
      employee_id: emp.id,
      employee_name: emp.name,
      date: String(date || todayJakarta()),
      shift: String(shift || emp.work_schedule),
      check_in: String(check_in || '09:00'),
      check_out: String(check_out || ''),
      status: (status || 'Hadir') as 'Hadir' | 'Izin' | 'Sakit' | 'Libur' | 'Terlambat',
      notes: String(notes || ''),
      created_at: nowIso(),
    };
    db.Attendance.unshift(rec);
    saveDb();
    res.status(201).json(rec);
  });

  const processEmployeePayroll = (
    db: DatabaseState,
    actor: UserRecord,
    opts: {
      employee_id: string;
      period?: string;
      allowance?: number;
      bonus?: number;
      bonus_notes?: string;
      deduction?: number;
      deduction_notes?: string;
      division?: string;
      grade?: string;
      account_id?: string;
      notes?: string;
    }
  ): SalaryRecord => {
    const emp = db.Employees.find((e) => e.id === opts.employee_id);
    if (!emp) {
      throw new Error('Karyawan tidak ditemukan.');
    }

    const period = String(opts.period || todayJakarta().slice(0, 7)).trim();
    const divMeta = deriveEmployeeDivision(emp.role_id, emp.position);
    const division = String(opts.division || divMeta.division).trim();
    const grade = String(opts.grade || divMeta.grade).trim();

    const allowance = Math.max(0, Number.isFinite(Number(opts.allowance)) ? Number(opts.allowance) : 0);
    const bonus = Math.max(0, Number.isFinite(Number(opts.bonus)) ? Number(opts.bonus) : 0);
    const deduction = Math.max(0, Number.isFinite(Number(opts.deduction)) ? Number(opts.deduction) : 0);

    const pendingComms = db.Employee_Commissions.filter((c) => c.employee_id === emp.id && c.status === 'Terhitung');
    const commTotal = pendingComms.reduce((s, c) => s + c.commission_amount, 0);
    const grossTotal = emp.base_salary + allowance + bonus + commTotal;
    const netSalary = Math.max(0, grossTotal - deduction);

    // Non-negative balanced split between salary expense (5102) and commission expense (5103)
    const salaryPartRaw = emp.base_salary + allowance + bonus - deduction;
    const salaryExpenseDebit = salaryPartRaw >= 0 ? salaryPartRaw : 0;
    const commExpenseDebit = salaryPartRaw >= 0 ? commTotal : Math.max(0, commTotal + salaryPartRaw);

    const acc = db.Cash_Bank.find((a) => a.id === opts.account_id) || db.Cash_Bank.find((a) => a.id === 'ACC-BCA') || db.Cash_Bank[0];
    acc.balance -= netSalary;
    acc.updated_at = nowIso();

    const commItems = pendingComms.map((c) => ({
      id: c.id,
      service_name: c.service_name,
      base_amount: c.base_amount,
      rate: c.rate,
      commission_amount: c.commission_amount,
      created_at: c.created_at,
    }));
    pendingComms.forEach((c) => {
      c.status = 'Dibayar';
    });

    const periodAtt = db.Attendance.filter((a) => a.employee_id === emp.id && String(a.date || '').startsWith(period));
    const attendancePresent = periodAtt.filter((a) => a.status === 'Hadir' || a.status === 'Terlambat').length;
    const attendancePermit = periodAtt.filter((a) => a.status === 'Izin' || a.status === 'Sakit').length;

    const slrId = nextId(db, 'SLR');
    const slipNumber = `SLIP-${period.replace(/-/g, '')}-${slrId.slice(-3)}`;
    const now = nowIso();
    const expenseIds: string[] = [];

    // Automatically link Payroll payout into Expenses so it appears in Pengeluaran & CSV exports
    if (salaryExpenseDebit > 0) {
      const expSalId = nextId(db, 'EXP');
      expenseIds.push(expSalId);
      db.Expenses.unshift({
        id: expSalId,
        business_unit: divMeta.unit,
        category: 'Gaji Karyawan',
        description: `Payroll ${slipNumber} - ${emp.name} (${division}) · Gaji${allowance > 0 ? ' + Tunjangan' : ''}${bonus > 0 ? ' + Bonus' : ''}`,
        amount: salaryExpenseDebit,
        account_id: acc.id,
        account_name: acc.name,
        expense_date: todayJakarta(),
        reference_id: slrId,
        created_by: actor.full_name,
        status: 'Dibayar',
        created_at: now,
      });
    }
    if (commExpenseDebit > 0) {
      const expComId = nextId(db, 'EXP');
      expenseIds.push(expComId);
      db.Expenses.unshift({
        id: expComId,
        business_unit: divMeta.unit === 'WEDDING' ? 'WEDDING' : 'SALON',
        category: 'Komisi Terapis',
        description: `Komisi Payroll ${slipNumber} - ${emp.name} (${pendingComms.length} item)`,
        amount: commExpenseDebit,
        account_id: acc.id,
        account_name: acc.name,
        expense_date: todayJakarta(),
        reference_id: slrId,
        created_by: actor.full_name,
        status: 'Dibayar',
        created_at: now,
      });
    }

    const slr: SalaryRecord = {
      id: slrId,
      slip_number: slipNumber,
      employee_id: emp.id,
      employee_name: emp.name,
      position: emp.position,
      division,
      grade,
      period,
      base_salary: emp.base_salary,
      allowance,
      commission_total: commTotal,
      bonus,
      bonus_notes: String(opts.bonus_notes || '').trim(),
      deduction,
      deduction_notes: String(opts.deduction_notes || '').trim(),
      net_salary: netSalary,
      attendance_present: attendancePresent,
      attendance_permit: attendancePermit,
      commission_items: commItems,
      account_id: acc.id,
      account_name: acc.name,
      expense_id: expenseIds.join(', '),
      notes: String(opts.notes || '').trim(),
      status: 'Dibayar',
      paid_at: now,
      created_at: now,
    };
    db.Salaries.unshift(slr);

    const journalLines: { account_code: string; debit: number; credit: number }[] = [];
    if (salaryExpenseDebit > 0) journalLines.push({ account_code: '5102', debit: salaryExpenseDebit, credit: 0 });
    if (commExpenseDebit > 0) journalLines.push({ account_code: '5103', debit: commExpenseDebit, credit: 0 });
    if (netSalary > 0) journalLines.push({ account_code: acc.type === 'KAS' ? '1101' : '1102', debit: 0, credit: netSalary });
    if (journalLines.length > 0) {
      postJournalEntry(db, {
        business_unit: divMeta.unit,
        reference_type: 'SALARY',
        reference_id: slr.id,
        description: `Payroll ${slipNumber} - ${emp.name} (${division})`,
        lines: journalLines,
        created_by: actor.full_name,
      });
    }

    addActivityLog(
      db,
      actor,
      'PAY_SALARY',
      'Payroll',
      `Membayar payroll ${slipNumber} (${emp.name} · ${division}) sebesar Rp ${netSalary.toLocaleString('id-ID')}.`
    );
    return slr;
  };

  app.post('/api/salaries/pay', requireAuth, requirePerm('employees'), (req: AuthedRequest, res) => {
    try {
      const db = getDb();
      const body = req.body || {};
      const slr = processEmployeePayroll(db, req.authUser!, {
        employee_id: String(body.employee_id || ''),
        period: body.period,
        allowance: body.allowance,
        bonus: body.bonus,
        bonus_notes: body.bonus_notes,
        deduction: body.deduction,
        deduction_notes: body.deduction_notes,
        division: body.division,
        grade: body.grade,
        account_id: body.account_id,
        notes: body.notes,
      });
      addNotification(
        db,
        'Payroll Dibayarkan',
        `Slip ${slr.slip_number} untuk ${slr.employee_name} (${slr.division}) tercatat di Pengeluaran & Jurnal.`,
        'FINANCE'
      );
      saveDb();
      res.status(201).json(slr);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal memproses payroll.' });
    }
  });

  app.post('/api/salaries/pay-batch', requireAuth, requirePerm('employees'), (req: AuthedRequest, res) => {
    const db = getDb();
    const { period, division, account_id, use_default_allowance, bonus_per_employee, bonus_notes } = req.body || {};
    const targetPeriod = String(period || todayJakarta().slice(0, 7)).trim();
    const targetDivision = String(division || 'ALL').trim();

    const eligible = db.Employees.filter((emp) => {
      if (emp.status !== 'Aktif') return false;
      const meta = deriveEmployeeDivision(emp.role_id, emp.position);
      if (targetDivision !== 'ALL' && meta.division !== targetDivision) return false;
      // Avoid paying someone twice for the same period in batch mode
      const alreadyPaid = db.Salaries.some((s) => s.employee_id === emp.id && s.period === targetPeriod);
      return !alreadyPaid;
    });

    if (eligible.length === 0) {
      res.status(400).json({ error: 'Tidak ada karyawan aktif yang belum dibayar pada bidang & periode ini.' });
      return;
    }

    const slips: SalaryRecord[] = [];
    const safeBonus = Math.max(0, Number.isFinite(Number(bonus_per_employee)) ? Number(bonus_per_employee) : 0);
    eligible.forEach((emp) => {
      const meta = deriveEmployeeDivision(emp.role_id, emp.position);
      slips.push(
        processEmployeePayroll(db, req.authUser!, {
          employee_id: emp.id,
          period: targetPeriod,
          division: meta.division,
          grade: meta.grade,
          allowance: use_default_allowance ? meta.defaultAllowance : 0,
          bonus: safeBonus,
          bonus_notes: safeBonus > 0 ? String(bonus_notes || 'Bonus kolektif periode') : '',
          account_id,
          notes: `Payroll kolektif ${targetDivision === 'ALL' ? 'Semua Bidang' : targetDivision}`,
        })
      );
    });

    const totalNet = slips.reduce((s, x) => s + x.net_salary, 0);
    addNotification(
      db,
      'Payroll Kolektif Selesai',
      `${slips.length} slip gaji (${targetDivision === 'ALL' ? 'Semua Bidang' : targetDivision}) periode ${targetPeriod} dibayarkan senilai Rp ${totalNet.toLocaleString('id-ID')}.`,
      'FINANCE'
    );
    saveDb();
    res.status(201).json({ count: slips.length, totalNet, slips });
  });

  app.post('/api/salaries/manual-bonus', requireAuth, requirePerm('employees'), (req: AuthedRequest, res) => {
    const db = getDb();
    const { employee_id, title, base_amount, rate, amount } = req.body || {};
    const emp = db.Employees.find((e) => e.id === employee_id);
    if (!emp) {
      res.status(404).json({ error: 'Karyawan tidak ditemukan.' });
      return;
    }
    const cleanTitle = String(title || '').trim();
    const baseAmt = Math.max(0, Number(base_amount || 0));
    const commRate = Math.max(0, Math.min(100, Number(rate || 0)));
    const fixedAmt = Math.max(0, Number(amount || 0));
    const computed = fixedAmt > 0 ? Math.round(fixedAmt) : Math.round((baseAmt * commRate) / 100);
    if (!cleanTitle || computed <= 0) {
      res.status(400).json({ error: 'Judul bonus/komisi dan nominal (> 0) wajib diisi.' });
      return;
    }
    const com = {
      id: nextId(db, 'COM'),
      employee_id: emp.id,
      employee_name: emp.name,
      transaction_id: 'BONUS-MANUAL',
      service_name: cleanTitle,
      base_amount: baseAmt || computed,
      rate: fixedAmt > 0 ? 100 : commRate,
      commission_amount: computed,
      status: 'Terhitung' as const,
      created_at: nowIso(),
    };
    db.Employee_Commissions.unshift(com);
    addActivityLog(
      db,
      req.authUser!,
      'ADD_BONUS_COMMISSION',
      'Payroll',
      `Menambahkan komisi/bonus "${cleanTitle}" untuk ${emp.name} sebesar Rp ${computed.toLocaleString('id-ID')}.`
    );
    saveDb();
    res.status(201).json(com);
  });

  // ================= INVENTORY / PRODUCTS / SUPPLIERS =================
  app.get('/api/products', requireAuth, (_req, res) => {
    const db = getDb();
    res.json({
      products: db.Products,
      categories: db.Product_Categories,
      suppliers: db.Suppliers,
      movements: db.Stock_Movements.slice(0, 150),
    });
  });

  app.post('/api/products', requireAuth, requirePerm('inventory'), (req: AuthedRequest, res) => {
    const db = getDb();
    const { name, sku, category, supplier_id, unit, buy_price, sell_price, stock, min_stock } = req.body || {};
    if (!name) {
      res.status(400).json({ error: 'Nama produk wajib diisi.' });
      return;
    }
    const now = nowIso();
    const id = nextId(db, 'PRD');
    const prod = {
      id,
      name: String(name).trim(),
      sku: String(sku || id),
      category: String(category || 'Skincare & Serum'),
      supplier_id: String(supplier_id || ''),
      unit: String(unit || 'pcs'),
      buy_price: Number(buy_price || 0),
      sell_price: Number(sell_price || 0),
      stock: Number(stock || 0),
      min_stock: Number(min_stock || 5),
      status: 'Aktif',
      created_at: now,
      updated_at: now,
    };
    db.Products.unshift(prod);
    if (prod.stock > 0) {
      db.Stock_Movements.unshift({
        id: nextId(db, 'STK'),
        product_id: prod.id,
        product_name: prod.name,
        movement_type: 'IN',
        quantity: prod.stock,
        before_stock: 0,
        after_stock: prod.stock,
        reference_id: 'STOK-AWAL',
        notes: 'Input produk baru',
        created_by: req.authUser!.full_name,
        created_at: now,
      });
    }
    saveDb();
    res.status(201).json(prod);
  });

  app.put('/api/products/:id', requireAuth, requirePerm('inventory'), (req: AuthedRequest, res) => {
    const db = getDb();
    const prod = db.Products.find((p) => p.id === req.params.id);
    if (!prod) {
      res.status(404).json({ error: 'Produk tidak ditemukan.' });
      return;
    }
    const fields = ['name', 'sku', 'category', 'supplier_id', 'unit', 'buy_price', 'sell_price', 'min_stock', 'status'];
    fields.forEach((f) => {
      if (req.body[f] !== undefined) (prod as unknown as Record<string, unknown>)[f] = req.body[f];
    });
    prod.updated_at = nowIso();
    saveDb();
    res.json(prod);
  });

  app.post('/api/stock/adjust', requireAuth, requirePerm('inventory'), (req: AuthedRequest, res) => {
    const db = getDb();
    const { product_id, movement_type, quantity, notes, record_purchase_expense, account_id } = req.body || {};
    const prod = db.Products.find((p) => p.id === product_id);
    if (!prod) {
      res.status(404).json({ error: 'Produk tidak ditemukan.' });
      return;
    }
    const qty = Number(quantity || 0);
    if (qty === 0) {
      res.status(400).json({ error: 'Jumlah stok tidak boleh 0.' });
      return;
    }
    const before = prod.stock;
    let delta = qty;
    if (movement_type === 'OUT') delta = -Math.abs(qty);
    else if (movement_type === 'IN') delta = Math.abs(qty);
    else if (movement_type === 'ADJUST') delta = qty - before; // absolute opname target

    const after = Math.max(0, before + delta);
    prod.stock = after;
    prod.updated_at = nowIso();

    const stk = {
      id: nextId(db, 'STK'),
      product_id: prod.id,
      product_name: prod.name,
      movement_type: (movement_type || 'ADJUST') as 'IN' | 'OUT' | 'ADJUST',
      quantity: after - before,
      before_stock: before,
      after_stock: after,
      reference_id: 'MANUAL',
      notes: String(notes || (movement_type === 'IN' ? 'Pembelian / stok masuk' : movement_type === 'OUT' ? 'Stok keluar' : 'Stok opname')),
      created_by: req.authUser!.full_name,
      created_at: nowIso(),
    };
    db.Stock_Movements.unshift(stk);

    if (movement_type === 'IN') {
      db.Stock_In.unshift(stk);
      if (record_purchase_expense && delta > 0) {
        const purchaseCost = delta * prod.buy_price;
        const acc = db.Cash_Bank.find((a) => a.id === account_id) || db.Cash_Bank[0];
        acc.balance -= purchaseCost;
        acc.updated_at = nowIso();
        db.Expenses.unshift({
          id: nextId(db, 'EXP'),
          business_unit: 'SALON',
          category: 'Pembelian Produk',
          description: `Pembelian ${delta} ${prod.unit} ${prod.name}`,
          amount: purchaseCost,
          account_id: acc.id,
          account_name: acc.name,
          expense_date: todayJakarta(),
          reference_id: stk.id,
          created_by: req.authUser!.full_name,
          status: 'Dibayar',
          created_at: nowIso(),
        });
        postJournalEntry(db, {
          business_unit: 'SALON',
          reference_type: 'STOCK_PURCHASE',
          reference_id: stk.id,
          description: `Pembelian stok ${prod.name}`,
          lines: [
            { account_code: '1104', debit: purchaseCost, credit: 0 },
            { account_code: acc.type === 'KAS' ? '1101' : '1102', debit: 0, credit: purchaseCost },
          ],
          created_by: req.authUser!.full_name,
        });
      }
    } else if (movement_type === 'OUT') {
      db.Stock_Out.unshift(stk);
    }

    if (prod.stock <= prod.min_stock) {
      addNotification(
        db,
        'Stok Produk Menipis',
        `${prod.name} tersisa ${prod.stock} ${prod.unit} (minimum ${prod.min_stock}).`,
        'STOCK'
      );
    }

    addActivityLog(db, req.authUser!, 'STOCK_ADJUST', 'Stok', `${movement_type} ${prod.name}: ${before} -> ${after}`);
    saveDb();
    res.json({ product: prod, movement: stk });
  });

  app.post('/api/suppliers', requireAuth, requirePerm('inventory'), (req: AuthedRequest, res) => {
    const db = getDb();
    const { name, phone, email, address, notes } = req.body || {};
    if (!name) {
      res.status(400).json({ error: 'Nama supplier wajib diisi.' });
      return;
    }
    const now = nowIso();
    const sup = {
      id: nextId(db, 'SUP'),
      name: String(name).trim(),
      phone: String(phone || ''),
      email: String(email || ''),
      address: String(address || ''),
      notes: String(notes || ''),
      status: 'Aktif',
      created_at: now,
      updated_at: now,
    };
    db.Suppliers.unshift(sup);
    saveDb();
    res.status(201).json(sup);
  });

  // ================= SALON BOOKINGS =================
  app.get('/api/bookings', requireAuth, requirePerm('bookings'), (_req, res) => {
    const db = getDb();
    res.json(db.Salon_Bookings);
  });

  app.patch('/api/bookings/:id/status', requireAuth, requirePerm('bookings'), (req: AuthedRequest, res) => {
    const db = getDb();
    const b = db.Salon_Bookings.find((x) => x.id === req.params.id);
    if (!b) {
      res.status(404).json({ error: 'Booking tidak ditemukan.' });
      return;
    }
    b.status = req.body.status;
    b.updated_at = nowIso();
    addActivityLog(db, req.authUser!, 'UPDATE_BOOKING', 'Booking', `Status ${b.booking_number} diubah menjadi ${b.status}.`);
    saveDb();
    res.json(b);
  });

  // ================= POS TRANSACTIONS =================
  app.get('/api/transactions', requireAuth, requirePerm('transactions'), (_req, res) => {
    const db = getDb();
    res.json(db.Transactions);
  });

  // ================= CASH DRAWER (LACI UANG FISIK) =================
  const sanitizeDenominations = (input: unknown): CashDrawerDenomination[] => {
    if (!Array.isArray(input)) return [];
    return input
      .map((item) => ({
        value: Math.max(0, Math.round(Number((item as { value?: unknown })?.value || 0))),
        count: Math.max(0, Math.round(Number((item as { count?: unknown })?.count || 0))),
      }))
      .filter((d) => d.value > 0 && d.count > 0);
  };

  const getActiveCashDrawer = (db: DatabaseState): CashDrawerSessionRecord | undefined =>
    db.Cash_Drawers.find((d) => d.status === 'Buka');

  const recalcCashDrawer = (db: DatabaseState, session: CashDrawerSessionRecord): CashDrawerSessionRecord => {
    const movs = db.Cash_Drawer_Movements.filter((m) => m.drawer_id === session.id);
    let cashSales = 0;
    let cashIn = 0;
    let cashOut = 0;
    let cashRefund = 0;
    let manualOpenCount = 0;
    movs.forEach((m) => {
      if (m.type === 'SALE_CASH') cashSales += Math.max(0, m.amount);
      else if (m.type === 'CASH_IN') cashIn += Math.max(0, m.amount);
      else if (m.type === 'CASH_OUT') cashOut += Math.abs(m.amount);
      else if (m.type === 'VOID_REFUND') cashRefund += Math.abs(m.amount);
      else if (m.type === 'OPEN_MANUAL') manualOpenCount += 1;
    });
    session.cash_sales = cashSales;
    session.cash_in = cashIn;
    session.cash_out = cashOut;
    session.cash_refund = cashRefund;
    session.manual_open_count = manualOpenCount;
    session.expected_cash = session.opening_cash + cashSales + cashIn - cashOut - cashRefund;
    if (session.status === 'Tutup' && typeof session.actual_cash === 'number') {
      session.variance = session.actual_cash - session.expected_cash;
    }
    return session;
  };

  app.get('/api/cash-drawer', requireAuth, requirePerm('pos'), (_req, res) => {
    const db = getDb();
    const active = getActiveCashDrawer(db);
    if (active) recalcCashDrawer(db, active);
    const activeMovements = active
      ? db.Cash_Drawer_Movements.filter((m) => m.drawer_id === active.id)
      : [];
    const kasAcc = db.Cash_Bank.find((a) => a.id === 'ACC-KAS');
    const bcaAcc = db.Cash_Bank.find((a) => a.id === 'ACC-BCA');
    res.json({
      activeSession: active || null,
      activeMovements,
      history: db.Cash_Drawers.slice(0, 50),
      kasBalance: kasAcc?.balance || 0,
      bcaBalance: bcaAcc?.balance || 0,
    });
  });

  app.get('/api/cash-drawer/:id/movements', requireAuth, requirePerm('pos'), (req, res) => {
    const db = getDb();
    const session = db.Cash_Drawers.find((d) => d.id === req.params.id);
    if (!session) {
      res.status(404).json({ error: 'Sesi laci kasir tidak ditemukan.' });
      return;
    }
    recalcCashDrawer(db, session);
    const movements = db.Cash_Drawer_Movements.filter((m) => m.drawer_id === session.id);
    res.json({ session, movements });
  });

  app.post('/api/cash-drawer/open', requireAuth, requirePerm('pos'), (req: AuthedRequest, res) => {
    const db = getDb();
    if (getActiveCashDrawer(db)) {
      res.status(409).json({ error: 'Laci uang fisik masih dalam status Buka. Tutup shift sebelumnya terlebih dahulu.' });
      return;
    }
    const { opening_cash, opening_denominations, opening_notes } = req.body || {};
    const openingAmount = Math.max(0, Math.round(Number(opening_cash || 0)));
    if (!Number.isFinite(openingAmount)) {
      res.status(400).json({ error: 'Nominal modal awal tidak valid.' });
      return;
    }
    const now = nowIso();
    const today = todayJakarta();
    const id = nextId(db, 'DRW');
    const sessionCode = `DRW-${today.replace(/-/g, '')}-${id.slice(-3)}`;
    const session: CashDrawerSessionRecord = {
      id,
      session_code: sessionCode,
      opened_by_id: req.authUser!.id,
      opened_by_name: req.authUser!.full_name,
      opening_cash: openingAmount,
      opening_denominations: sanitizeDenominations(opening_denominations),
      cash_sales: 0,
      cash_in: 0,
      cash_out: 0,
      cash_refund: 0,
      expected_cash: openingAmount,
      opening_notes: String(opening_notes || '').trim(),
      manual_open_count: 0,
      status: 'Buka',
      opened_at: now,
    };
    db.Cash_Drawers.unshift(session);
    const mov: CashDrawerMovementRecord = {
      id: nextId(db, 'DRM'),
      drawer_id: session.id,
      type: 'OPENING',
      amount: openingAmount,
      reference_id: session.session_code,
      reason: session.opening_notes || 'Modal awal buka laci kasir',
      actor_name: req.authUser!.full_name,
      created_at: now,
    };
    db.Cash_Drawer_Movements.unshift(mov);
    addActivityLog(
      db,
      req.authUser!,
      'OPEN_CASH_DRAWER',
      'Kasir POS',
      `Membuka laci kasir ${sessionCode} dengan modal awal Rp ${openingAmount.toLocaleString('id-ID')}.`
    );
    saveDb();
    res.status(201).json({ session, movements: [mov] });
  });

  app.post('/api/cash-drawer/movement', requireAuth, requirePerm('pos'), (req: AuthedRequest, res) => {
    const db = getDb();
    const session = getActiveCashDrawer(db);
    if (!session) {
      res.status(400).json({ error: 'Laci uang fisik belum dibuka. Buka laci terlebih dahulu.' });
      return;
    }
    const { type, amount, reason, record_expense, category } = req.body || {};
    if (type !== 'CASH_IN' && type !== 'CASH_OUT') {
      res.status(400).json({ error: 'Jenis mutasi harus CASH_IN atau CASH_OUT.' });
      return;
    }
    const cleanAmount = Math.round(Number(amount || 0));
    const cleanReason = String(reason || '').trim();
    if (!Number.isFinite(cleanAmount) || cleanAmount <= 0 || !cleanReason) {
      res.status(400).json({ error: 'Nominal (> 0) dan keterangan wajib diisi.' });
      return;
    }

    const now = nowIso();
    let expenseId = '';
    if (type === 'CASH_OUT' && record_expense) {
      const allowedCats: Record<string, string> = {
        Operasional: '5105',
        Transportasi: '5107',
        'Listrik dan Air': '5105',
        'Sewa & Pemeliharaan': '5106',
        'Biaya Lainnya': '5105',
      };
      const safeCat = typeof category === 'string' && allowedCats[category] ? category : 'Operasional';
      const coaDebit = allowedCats[safeCat];
      const kasAcc = db.Cash_Bank.find((a) => a.id === 'ACC-KAS');
      if (kasAcc) {
        kasAcc.balance -= cleanAmount;
        kasAcc.updated_at = now;
      }
      expenseId = nextId(db, 'EXP');
      db.Expenses.unshift({
        id: expenseId,
        business_unit: 'SALON',
        category: safeCat,
        description: `[Laci ${session.session_code}] ${cleanReason}`,
        amount: cleanAmount,
        account_id: kasAcc?.id || 'ACC-KAS',
        account_name: kasAcc?.name || 'Kas Operasional',
        expense_date: todayJakarta(),
        reference_id: session.id,
        created_by: req.authUser!.full_name,
        status: 'Dibayar',
        created_at: now,
      });
      postJournalEntry(db, {
        business_unit: 'SALON',
        reference_type: 'EXPENSE',
        reference_id: expenseId,
        description: `Petty Cash Laci ${session.session_code}: ${cleanReason}`,
        lines: [
          { account_code: coaDebit, debit: cleanAmount, credit: 0 },
          { account_code: '1101', debit: 0, credit: cleanAmount },
        ],
        created_by: req.authUser!.full_name,
      });
    }

    const mov: CashDrawerMovementRecord = {
      id: nextId(db, 'DRM'),
      drawer_id: session.id,
      type,
      amount: type === 'CASH_OUT' ? -cleanAmount : cleanAmount,
      reference_id: expenseId || session.session_code,
      expense_id: expenseId || undefined,
      reason: cleanReason,
      actor_name: req.authUser!.full_name,
      created_at: now,
    };
    db.Cash_Drawer_Movements.unshift(mov);
    recalcCashDrawer(db, session);
    addActivityLog(
      db,
      req.authUser!,
      type === 'CASH_IN' ? 'DRAWER_CASH_IN' : 'DRAWER_CASH_OUT',
      'Kasir POS',
      `${type === 'CASH_IN' ? 'Kas Masuk' : 'Kas Keluar'} laci ${session.session_code} Rp ${cleanAmount.toLocaleString('id-ID')}: ${cleanReason}${expenseId ? ` (Ref ${expenseId})` : ''}.`
    );
    saveDb();
    res.status(201).json({ session, movement: mov });
  });

  app.post('/api/cash-drawer/kick', requireAuth, requirePerm('pos'), (req: AuthedRequest, res) => {
    const db = getDb();
    const session = getActiveCashDrawer(db);
    if (!session) {
      res.status(400).json({ error: 'Laci uang fisik belum dibuka.' });
      return;
    }
    const reason = String(req.body?.reason || '').trim() || 'Buka laci fisik manual';
    const now = nowIso();
    const mov: CashDrawerMovementRecord = {
      id: nextId(db, 'DRM'),
      drawer_id: session.id,
      type: 'OPEN_MANUAL',
      amount: 0,
      reference_id: session.session_code,
      reason,
      actor_name: req.authUser!.full_name,
      created_at: now,
    };
    db.Cash_Drawer_Movements.unshift(mov);
    recalcCashDrawer(db, session);
    addActivityLog(
      db,
      req.authUser!,
      'MANUAL_OPEN_DRAWER',
      'Kasir POS',
      `Membuka laci fisik secara manual (${session.session_code}): ${reason}.`
    );
    saveDb();
    res.status(201).json({ session, movement: mov });
  });

  app.post('/api/cash-drawer/close', requireAuth, requirePerm('pos'), (req: AuthedRequest, res) => {
    const db = getDb();
    const session = getActiveCashDrawer(db);
    if (!session) {
      res.status(400).json({ error: 'Tidak ada sesi laci kasir yang sedang buka.' });
      return;
    }
    recalcCashDrawer(db, session);
    const { actual_cash, closing_denominations, closing_notes, deposit_amount, deposit_notes } = req.body || {};
    const actualAmount = Math.max(0, Math.round(Number(actual_cash ?? session.expected_cash)));
    const safeDeposit = Math.max(0, Math.min(actualAmount, Math.round(Number(deposit_amount || 0))));
    const now = nowIso();

    if (safeDeposit > 0) {
      const kasAcc = db.Cash_Bank.find((a) => a.id === 'ACC-KAS');
      const bcaAcc = db.Cash_Bank.find((a) => a.id === 'ACC-BCA');
      if (kasAcc && bcaAcc) {
        kasAcc.balance -= safeDeposit;
        kasAcc.updated_at = now;
        bcaAcc.balance += safeDeposit;
        bcaAcc.updated_at = now;
        postJournalEntry(db, {
          business_unit: 'UMUM',
          reference_type: 'TRANSFER',
          reference_id: session.id,
          description: `Setoran tutup laci ${session.session_code} ke ${bcaAcc.name}${deposit_notes ? ` (${String(deposit_notes).trim()})` : ''}`,
          lines: [
            { account_code: '1102', debit: safeDeposit, credit: 0 },
            { account_code: '1101', debit: 0, credit: safeDeposit },
          ],
          created_by: req.authUser!.full_name,
        });
      }
    }

    session.actual_cash = actualAmount;
    session.closing_denominations = sanitizeDenominations(closing_denominations);
    session.variance = actualAmount - session.expected_cash;
    session.deposit_amount = safeDeposit;
    session.deposit_notes = String(deposit_notes || '').trim();
    session.closing_notes = String(closing_notes || '').trim();
    session.closed_by_id = req.authUser!.id;
    session.closed_by_name = req.authUser!.full_name;
    session.closed_at = now;
    session.status = 'Tutup';

    const mov: CashDrawerMovementRecord = {
      id: nextId(db, 'DRM'),
      drawer_id: session.id,
      type: 'CLOSING',
      amount: actualAmount,
      reference_id: session.session_code,
      reason: `Tutup shift — Fisik: Rp ${actualAmount.toLocaleString('id-ID')}, Selisih: ${session.variance >= 0 ? '+' : ''}Rp ${session.variance.toLocaleString('id-ID')}${safeDeposit > 0 ? `, Setor bank: Rp ${safeDeposit.toLocaleString('id-ID')}` : ''}`,
      actor_name: req.authUser!.full_name,
      created_at: now,
    };
    db.Cash_Drawer_Movements.unshift(mov);

    if (session.variance !== 0) {
      addNotification(
        db,
        'Selisih Tutup Laci Kasir',
        `Shift ${session.session_code} (${req.authUser!.full_name}) ditutup dengan selisih ${session.variance > 0 ? '+' : ''}Rp ${session.variance.toLocaleString('id-ID')}.`,
        'FINANCE'
      );
    }

    addActivityLog(
      db,
      req.authUser!,
      'CLOSE_CASH_DRAWER',
      'Kasir POS',
      `Menutup laci ${session.session_code} — Ekspektasi Rp ${session.expected_cash.toLocaleString('id-ID')}, Fisik Rp ${actualAmount.toLocaleString('id-ID')}, Selisih Rp ${session.variance.toLocaleString('id-ID')}.`
    );
    saveDb();
    const movements = db.Cash_Drawer_Movements.filter((m) => m.drawer_id === session.id);
    res.json({ session, movements });
  });

  app.post('/api/transactions', requireAuth, requirePerm('pos'), (req: AuthedRequest, res) => {
    const db = getDb();
    const {
      customer_id,
      customer_name,
      customer_phone,
      items,
      discount_amount,
      voucher_code,
      tax_percent,
      extra_fee,
      payment_method,
      payment_breakdown,
      paid_amount,
      notes,
      booking_id,
    } = req.body || {};

    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'Keranjang transaksi masih kosong.' });
      return;
    }

    let resolvedCustomer = customer_id ? db.Customers.find((c) => c.id === customer_id) : undefined;
    if (!resolvedCustomer && customer_name && customer_phone) {
      resolvedCustomer = upsertCustomer(db, {
        name: String(customer_name),
        phone: String(customer_phone),
        source_unit: 'SALON',
      });
    }

    const builtItems: TransactionItem[] = [];
    let serviceSubtotal = 0;
    let productSubtotal = 0;

    for (const raw of items) {
      const qty = Math.max(1, Number(raw.quantity || 1));
      const disc = Math.max(0, Number(raw.discount || 0));
      if (raw.item_type === 'SERVICE') {
        const svc = db.Services.find((s) => s.id === raw.item_id);
        if (!svc) continue;
        const unitPrice = svc.promo_price > 0 ? svc.promo_price : svc.normal_price;
        const lineSub = Math.max(0, unitPrice * qty - disc);
        const emp = db.Employees.find((e) => e.id === raw.employee_id) || db.Employees[0];
        const commRate = Number(svc.commission_rate || db.Settings.default_commission_percent || 0);
        const commAmt = Math.round((lineSub * commRate) / 100);
        serviceSubtotal += lineSub;
        builtItems.push({
          item_type: 'SERVICE',
          item_id: svc.id,
          item_name: svc.name,
          employee_id: emp ? emp.id : '',
          employee_name: emp ? emp.name : '',
          quantity: qty,
          unit_price: unitPrice,
          discount: disc,
          subtotal: lineSub,
          commission_rate: commRate,
          commission_amount: commAmt,
        });
      } else {
        const prod = db.Products.find((p) => p.id === raw.item_id);
        if (!prod) continue;
        const unitPrice = prod.sell_price;
        const lineSub = Math.max(0, unitPrice * qty - disc);
        productSubtotal += lineSub;
        builtItems.push({
          item_type: 'PRODUCT',
          item_id: prod.id,
          item_name: prod.name,
          quantity: qty,
          unit_price: unitPrice,
          discount: disc,
          subtotal: lineSub,
          commission_rate: 0,
          commission_amount: 0,
        });
      }
    }

    if (builtItems.length === 0) {
      res.status(400).json({ error: 'Tidak ada item valid di keranjang.' });
      return;
    }

    const subtotal = serviceSubtotal + productSubtotal;
    let totalDiscount = Math.max(0, Number(discount_amount || 0));

    // Apply voucher if provided
    if (voucher_code) {
      const promo = db.Promotions.find(
        (p) => p.code.toUpperCase() === String(voucher_code).trim().toUpperCase() && p.status === 'Aktif'
      );
      if (promo && subtotal >= promo.min_spend) {
        if (promo.promo_type === 'Diskon Persen') {
          totalDiscount += Math.round((subtotal * promo.value) / 100);
        } else {
          totalDiscount += promo.value;
        }
      }
    }

    const afterDiscount = Math.max(0, subtotal - totalDiscount);
    const taxPct = Math.max(0, Number(tax_percent ?? db.Settings.tax_percent ?? 0));
    const taxAmount = Math.round((afterDiscount * taxPct) / 100);
    const fee = Math.max(0, Number(extra_fee || 0));
    const totalAmount = afterDiscount + taxAmount + fee;

    const paid = Number(paid_amount ?? totalAmount);
    if (paid < totalAmount) {
      res.status(400).json({ error: 'Jumlah pembayaran kurang dari total tagihan.' });
      return;
    }
    const change = Math.max(0, paid - totalAmount);

    const now = nowIso();
    const today = todayJakarta();
    const trxId = nextId(db, 'TRX');
    const invoiceNumber = `${db.Settings.invoice_prefix || 'TRX'}-${today.replace(/-/g, '')}-${trxId.slice(-3)}`;

    // Resolve cash/bank breakdowns
    const cleanBreakdown: { method: string; amount: number }[] =
      Array.isArray(payment_breakdown) && payment_breakdown.length > 0
        ? payment_breakdown.filter((b: { amount: number }) => Number(b.amount) > 0)
        : [{ method: String(payment_method || 'Tunai'), amount: totalAmount }];

    let cashDebit = 0;
    let bankDebit = 0;
    cleanBreakdown.forEach((b) => {
      if (b.method === 'Tunai') {
        const acc = db.Cash_Bank.find((a) => a.id === 'ACC-KAS');
        if (acc) {
          acc.balance += Number(b.amount);
          acc.updated_at = now;
        }
        cashDebit += Number(b.amount);
      } else if (b.method === 'QRIS') {
        const acc = db.Cash_Bank.find((a) => a.id === 'ACC-QRIS');
        if (acc) {
          acc.balance += Number(b.amount);
          acc.updated_at = now;
        }
        bankDebit += Number(b.amount);
      } else {
        const acc = db.Cash_Bank.find((a) => a.id === 'ACC-BCA');
        if (acc) {
          acc.balance += Number(b.amount);
          acc.updated_at = now;
        }
        bankDebit += Number(b.amount);
      }
    });

    // Deduct stock (direct product sale + BOM recipe for services)
    builtItems.forEach((it) => {
      if (it.item_type === 'PRODUCT') {
        const prod = db.Products.find((p) => p.id === it.item_id);
        if (prod) {
          const before = prod.stock;
          prod.stock = Math.max(0, prod.stock - it.quantity);
          prod.updated_at = now;
          db.Stock_Movements.unshift({
            id: nextId(db, 'STK'),
            product_id: prod.id,
            product_name: prod.name,
            movement_type: 'SALE',
            quantity: -it.quantity,
            before_stock: before,
            after_stock: prod.stock,
            reference_id: trxId,
            notes: `Penjualan kasir ${invoiceNumber}`,
            created_by: req.authUser!.full_name,
            created_at: now,
          });
          if (prod.stock <= prod.min_stock) {
            addNotification(db, 'Stok Menipis', `${prod.name} tersisa ${prod.stock} ${prod.unit}.`, 'STOCK');
          }
        }
      } else if (it.item_type === 'SERVICE') {
        const recipes = db.Service_Recipes.filter((r) => r.service_id === it.item_id && r.status === 'Aktif');
        recipes.forEach((rcp) => {
          const prod = db.Products.find((p) => p.id === rcp.product_id);
          if (prod) {
            const useQty = rcp.quantity * it.quantity;
            const before = prod.stock;
            prod.stock = Math.max(0, prod.stock - useQty);
            prod.updated_at = now;
            db.Stock_Movements.unshift({
              id: nextId(db, 'STK'),
              product_id: prod.id,
              product_name: prod.name,
              movement_type: 'BOM',
              quantity: -useQty,
              before_stock: before,
              after_stock: prod.stock,
              reference_id: trxId,
              notes: `Pemakaian otomatis resep ${it.item_name}`,
              created_by: req.authUser!.full_name,
              created_at: now,
            });
            if (prod.stock <= prod.min_stock) {
              addNotification(db, 'Stok Menipis', `${prod.name} tersisa ${prod.stock} ${prod.unit}.`, 'STOCK');
            }
          }
        });
        if (it.employee_id && it.commission_amount > 0) {
          db.Employee_Commissions.unshift({
            id: nextId(db, 'COM'),
            employee_id: it.employee_id,
            employee_name: it.employee_name || '',
            transaction_id: trxId,
            service_name: it.item_name,
            base_amount: it.subtotal,
            rate: it.commission_rate,
            commission_amount: it.commission_amount,
            status: 'Terhitung',
            created_at: now,
          });
        }
      }
    });

    // Update customer loyalty & spending
    if (resolvedCustomer) {
      resolvedCustomer.total_spent += totalAmount;
      resolvedCustomer.visit_count += 1;
      const pointRate = Math.max(1000, db.Settings.loyalty_point_rate || 10000);
      resolvedCustomer.loyalty_points += Math.floor(totalAmount / pointRate);
      resolvedCustomer.member_tier = computeMemberTier(resolvedCustomer.total_spent);
      resolvedCustomer.updated_at = now;
    }

    // Complete linked booking if present
    if (booking_id) {
      const b = db.Salon_Bookings.find((x) => x.id === booking_id);
      if (b) {
        b.status = 'Selesai';
        b.updated_at = now;
      }
    }

    const trx = {
      id: trxId,
      invoice_number: invoiceNumber,
      business_unit: 'SALON' as const,
      customer_id: resolvedCustomer ? resolvedCustomer.id : '',
      customer_name: resolvedCustomer ? resolvedCustomer.name : String(customer_name || 'Pelanggan Walk-In'),
      cashier_name: req.authUser!.full_name,
      items: builtItems,
      subtotal,
      discount_amount: totalDiscount,
      voucher_code: String(voucher_code || ''),
      tax_percent: taxPct,
      tax_amount: taxAmount,
      extra_fee: fee,
      total_amount: totalAmount,
      paid_amount: paid,
      change_amount: change,
      payment_method: (payment_method || 'Tunai') as 'Tunai' | 'Transfer Bank' | 'QRIS' | 'Kombinasi',
      payment_breakdown: cleanBreakdown,
      notes: String(notes || ''),
      void_reason: '',
      status: 'Lunas' as const,
      created_at: now,
      updated_at: now,
    };

    db.Transactions.unshift(trx);
    builtItems.forEach((it) => {
      db.Transaction_Details.push({ transaction_id: trxId, invoice_number: invoiceNumber, ...it });
    });
    db.Payments.push({
      id: nextId(db, 'PAY'),
      reference_id: trxId,
      amount: totalAmount,
      method: trx.payment_method,
      created_at: now,
    });

    // Balanced Double-Entry Journal (proportional split service vs product revenue)
    const totalRevDiff = totalAmount - (serviceSubtotal + productSubtotal);
    const serviceCredit = Math.max(0, serviceSubtotal + (serviceSubtotal >= productSubtotal ? totalRevDiff : 0));
    const productCredit = Math.max(0, totalAmount - serviceCredit);

    postJournalEntry(db, {
      business_unit: 'SALON',
      reference_type: 'TRANSACTION',
      reference_id: trxId,
      description: `Penjualan POS ${invoiceNumber} (${trx.customer_name})`,
      lines: [
        { account_code: '1101', debit: cashDebit, credit: 0 },
        { account_code: '1102', debit: bankDebit, credit: 0 },
        { account_code: '4101', debit: 0, credit: serviceCredit },
        { account_code: '4102', debit: 0, credit: productCredit },
      ],
      created_by: req.authUser!.full_name,
    });

    // Automatically log net cash received into active Cash Drawer session
    const activeDrawer = getActiveCashDrawer(db);
    if (activeDrawer && cashDebit > 0) {
      db.Cash_Drawer_Movements.unshift({
        id: nextId(db, 'DRM'),
        drawer_id: activeDrawer.id,
        type: 'SALE_CASH',
        amount: cashDebit,
        reference_id: trxId,
        reason: `Penjualan tunai ${invoiceNumber} (${trx.customer_name})${change > 0 ? ` · terima Rp ${paid.toLocaleString('id-ID')} / kembali Rp ${change.toLocaleString('id-ID')}` : ''}`,
        actor_name: req.authUser!.full_name,
        created_at: now,
      });
      recalcCashDrawer(db, activeDrawer);
    }

    addActivityLog(db, req.authUser!, 'CREATE_TRANSACTION', 'Kasir POS', `Transaksi ${invoiceNumber} senilai Rp ${totalAmount.toLocaleString('id-ID')}.`);
    saveDb();
    res.status(201).json(trx);
  });

  app.post('/api/transactions/:id/void', requireAuth, requirePerm('transactions'), (req: AuthedRequest, res) => {
    const db = getDb();
    if (!['SUPER_ADMIN', 'ADMIN', 'MANAGER_SALON'].includes(req.authUser!.role_id)) {
      res.status(403).json({ error: 'Pembatalan transaksi hanya dapat diotorisasi oleh Super Admin, Admin, atau Manager Salon.' });
      return;
    }
    const trx = db.Transactions.find((t) => t.id === req.params.id);
    if (!trx || trx.status === 'Dibatalkan') {
      res.status(404).json({ error: 'Transaksi tidak ditemukan atau sudah dibatalkan.' });
      return;
    }
    const reason = String(req.body.reason || 'Dibatalkan oleh admin');
    trx.status = 'Dibatalkan';
    trx.void_reason = reason;
    trx.updated_at = nowIso();

    // Reverse cash/bank balance
    let cashReversal = 0;
    let bankReversal = 0;
    trx.payment_breakdown.forEach((b) => {
      if (b.method === 'Tunai') {
        const acc = db.Cash_Bank.find((a) => a.id === 'ACC-KAS');
        if (acc) acc.balance -= b.amount;
        cashReversal += b.amount;
      } else {
        const acc = db.Cash_Bank.find((a) => a.id === (b.method === 'QRIS' ? 'ACC-QRIS' : 'ACC-BCA'));
        if (acc) acc.balance -= b.amount;
        bankReversal += b.amount;
      }
    });

    postJournalEntry(db, {
      business_unit: 'SALON',
      reference_type: 'VOID_TRANSACTION',
      reference_id: trx.id,
      description: `Pembatalan ${trx.invoice_number}: ${reason}`,
      lines: [
        { account_code: '4101', debit: trx.total_amount, credit: 0 },
        { account_code: '1101', debit: 0, credit: cashReversal },
        { account_code: '1102', debit: 0, credit: bankReversal },
      ],
      created_by: req.authUser!.full_name,
    });
    // Record cash refund in active Cash Drawer if open
    const activeDrawer = getActiveCashDrawer(db);
    if (activeDrawer && cashReversal > 0) {
      db.Cash_Drawer_Movements.unshift({
        id: nextId(db, 'DRM'),
        drawer_id: activeDrawer.id,
        type: 'VOID_REFUND',
        amount: -cashReversal,
        reference_id: trx.id,
        reason: `Refund tunai pembatalan ${trx.invoice_number}: ${reason}`,
        actor_name: req.authUser!.full_name,
        created_at: nowIso(),
      });
      recalcCashDrawer(db, activeDrawer);
    }

    addActivityLog(db, req.authUser!, 'VOID_TRANSACTION', 'Transaksi', `Membatalkan ${trx.invoice_number}: ${reason}`);
    saveDb();
    res.json(trx);
  });

  // ================= WEDDING ORGANIZER =================
  app.get('/api/wedding/overview', requireAuth, requirePerm('wedding'), (_req, res) => {
    const db = getDb();
    res.json({
      packages: db.Wedding_Packages,
      bookings: db.Wedding_Bookings,
      projects: db.Wedding_Projects,
      timeline: db.Wedding_Timeline,
      tasks: db.Wedding_Tasks,
      vendors: db.Vendors,
      vendorBookings: db.Vendor_Bookings,
      weddingExpenses: db.Wedding_Expenses,
      employees: db.Employees,
    });
  });

  app.post('/api/wedding/packages', requireAuth, requirePerm('wedding'), (req: AuthedRequest, res) => {
    const db = getDb();
    const now = nowIso();
    const pkg = {
      id: nextId(db, 'WPK'),
      name: String(req.body.name || 'Custom Package'),
      category: String(req.body.category || 'Custom Wedding Package'),
      price: Number(req.body.price || 0),
      guest_count: Number(req.body.guest_count || 200),
      description: String(req.body.description || ''),
      photo_url: String(req.body.photo_url || '/src/assets/images/wedding_decoration_hall_1798012353564.jpg'),
      decoration: String(req.body.decoration || ''),
      catering: String(req.body.catering || ''),
      documentation: String(req.body.documentation || ''),
      makeup: String(req.body.makeup || ''),
      attire: String(req.body.attire || ''),
      mc: String(req.body.mc || ''),
      entertainment: String(req.body.entertainment || ''),
      venue: String(req.body.venue || ''),
      bonus: String(req.body.bonus || ''),
      included_service_ids: Array.isArray(req.body.included_service_ids) ? req.body.included_service_ids : [],
      featured: Boolean(req.body.featured),
      status: String(req.body.status || 'Aktif'),
      created_at: now,
      updated_at: now,
    };
    db.Wedding_Packages.push(pkg);
    saveDb();
    res.status(201).json(pkg);
  });

  app.put('/api/wedding/packages/:id', requireAuth, requirePerm('wedding'), (req: AuthedRequest, res) => {
    const db = getDb();
    const pkg = db.Wedding_Packages.find((p) => p.id === req.params.id);
    if (!pkg) {
      res.status(404).json({ error: 'Paket wedding tidak ditemukan.' });
      return;
    }
    const fields = ['name', 'category', 'price', 'guest_count', 'description', 'photo_url', 'decoration', 'catering', 'documentation', 'makeup', 'attire', 'mc', 'entertainment', 'venue', 'bonus', 'featured', 'status'];
    fields.forEach((f) => {
      if (req.body[f] !== undefined) (pkg as unknown as Record<string, unknown>)[f] = req.body[f];
    });
    pkg.updated_at = nowIso();
    addActivityLog(db, req.authUser!, 'UPDATE_WEDDING_PACKAGE', 'Wedding', `Memperbarui paket ${pkg.name}.`);
    saveDb();
    res.json(pkg);
  });

  app.delete('/api/wedding/packages/:id', requireAuth, requirePerm('wedding'), (req: AuthedRequest, res) => {
    const db = getDb();
    db.Wedding_Packages = db.Wedding_Packages.filter((p) => p.id !== req.params.id);
    addActivityLog(db, req.authUser!, 'DELETE_WEDDING_PACKAGE', 'Wedding', `Menghapus paket ${req.params.id}.`);
    saveDb();
    res.json({ ok: true });
  });

  app.post('/api/wedding/bookings', requireAuth, requirePerm('wedding'), (req: AuthedRequest, res) => {
    const db = getDb();
    const b = req.body || {};
    if (!b.groom_name || !b.bride_name || !b.phone || !b.event_date || !b.package_id) {
      res.status(400).json({ error: 'Data pengantin, nomor HP, tanggal acara, dan paket wajib diisi.' });
      return;
    }
    const pkg = db.Wedding_Packages.find((p) => p.id === b.package_id);
    if (!pkg) {
      res.status(404).json({ error: 'Paket wedding tidak ditemukan.' });
      return;
    }
    const conflict = db.Wedding_Bookings.find(
      (w) =>
        w.event_date === b.event_date &&
        w.status !== 'Dibatalkan' &&
        b.event_location &&
        w.event_location.toLowerCase() === String(b.event_location).toLowerCase()
    );
    if (conflict) {
      res.status(409).json({ error: 'Double booking terdeteksi untuk tanggal dan lokasi acara yang sama.' });
      return;
    }
    const customer = upsertCustomer(db, {
      name: String(b.bride_name),
      phone: String(b.phone),
      email: String(b.email || ''),
      address: String(b.address || ''),
      source_unit: 'WEDDING',
    });
    const mua = db.Employees.find((e) => e.id === b.mua_id) || db.Employees.find((e) => e.role_id === 'MUA');
    const id = nextId(db, 'WED');
    const contractVal = Number(b.contract_value || pkg.price);
    const now = nowIso();
    const record = {
      id,
      booking_number: `${db.Settings.wedding_prefix || 'WED'}-${String(b.event_date).replace(/-/g, '')}-${id.slice(-3)}`,
      customer_id: customer.id,
      groom_name: String(b.groom_name),
      bride_name: String(b.bride_name),
      phone: String(b.phone),
      email: String(b.email || ''),
      address: String(b.address || ''),
      event_date: String(b.event_date),
      event_location: String(b.event_location || ''),
      guest_count: Number(b.guest_count || pkg.guest_count),
      package_id: pkg.id,
      package_name: pkg.name,
      contract_value: contractVal,
      dp_required: Math.round(contractVal * 0.3),
      paid_amount: 0,
      budget_estimate: Number(b.budget_estimate || Math.round(contractVal * 0.7)),
      mua_id: mua ? mua.id : '',
      mua_name: mua ? mua.name : '',
      consultation_date: String(b.consultation_date || ''),
      notes: String(b.notes || ''),
      proof_note: String(b.proof_note || ''),
      status: (b.status || 'Prospek') as DatabaseState['Wedding_Bookings'][0]['status'],
      created_at: now,
      updated_at: now,
    };
    db.Wedding_Bookings.unshift(record);
    if (['Booking dikonfirmasi', 'Persiapan', 'Pelaksanaan'].includes(record.status)) {
      ensureProjectForWedding(db, record.id, req.authUser!.full_name);
    }
    addActivityLog(db, req.authUser!, 'CREATE_WEDDING', 'Wedding', `Menambah booking wedding ${record.bride_name} & ${record.groom_name}.`);
    saveDb();
    res.status(201).json(record);
  });

  app.patch('/api/wedding/bookings/:id/status', requireAuth, requirePerm('wedding'), (req: AuthedRequest, res) => {
    const db = getDb();
    const wb = db.Wedding_Bookings.find((w) => w.id === req.params.id);
    if (!wb) {
      res.status(404).json({ error: 'Booking wedding tidak ditemukan.' });
      return;
    }
    wb.status = req.body.status;
    wb.updated_at = nowIso();
    if (['Booking dikonfirmasi', 'Persiapan', 'Pelaksanaan', 'Selesai'].includes(wb.status)) {
      ensureProjectForWedding(db, wb.id, req.authUser!.full_name);
      const prj = db.Wedding_Projects.find((p) => p.wedding_booking_id === wb.id);
      if (prj && wb.status === 'Selesai') {
        prj.status = 'Selesai';
        prj.progress = 100;
      }
    }
    saveDb();
    res.json(wb);
  });

  app.post('/api/wedding/bookings/:id/payment', requireAuth, requirePerm('wedding'), (req: AuthedRequest, res) => {
    const db = getDb();
    const wb = db.Wedding_Bookings.find((w) => w.id === req.params.id);
    if (!wb) {
      res.status(404).json({ error: 'Booking wedding tidak ditemukan.' });
      return;
    }
    const amount = Number(req.body.amount || 0);
    if (amount <= 0) {
      res.status(400).json({ error: 'Nominal pembayaran harus lebih dari 0.' });
      return;
    }
    const acc = db.Cash_Bank.find((a) => a.id === req.body.account_id) || db.Cash_Bank.find((a) => a.id === 'ACC-BCA') || db.Cash_Bank[0];
    acc.balance += amount;
    acc.updated_at = nowIso();
    wb.paid_amount += amount;
    if (wb.paid_amount >= wb.contract_value) {
      wb.status = 'Booking dikonfirmasi';
    } else if (['Prospek', 'Konsultasi', 'Penawaran', 'Menunggu DP'].includes(wb.status)) {
      wb.status = 'Booking dikonfirmasi';
    }
    wb.proof_note = String(req.body.notes || wb.proof_note);
    wb.updated_at = nowIso();

    const cust = db.Customers.find((c) => c.id === wb.customer_id);
    if (cust) {
      cust.total_spent += amount;
      cust.member_tier = computeMemberTier(cust.total_spent);
      cust.loyalty_points += Math.floor(amount / (db.Settings.loyalty_point_rate || 10000));
    }

    ensureProjectForWedding(db, wb.id, req.authUser!.full_name);

    const payId = nextId(db, 'PAY');
    db.Payments.push({
      id: payId,
      reference_id: wb.id,
      amount,
      method: acc.name,
      notes: String(req.body.notes || 'Pembayaran Wedding'),
      created_at: nowIso(),
    });

    postJournalEntry(db, {
      business_unit: 'WEDDING',
      reference_type: 'WEDDING_PAYMENT',
      reference_id: wb.id,
      description: `Pembayaran Wedding ${wb.bride_name} & ${wb.groom_name} (${req.body.notes || 'DP/Cicilan'})`,
      lines: [
        { account_code: acc.type === 'KAS' ? '1101' : '1102', debit: amount, credit: 0 },
        { account_code: '4103', debit: 0, credit: amount },
      ],
      created_by: req.authUser!.full_name,
    });
    addActivityLog(db, req.authUser!, 'WEDDING_PAYMENT', 'Wedding', `Pembayaran Rp ${amount.toLocaleString('id-ID')} untuk ${wb.booking_number}.`);
    saveDb();
    res.json(wb);
  });

  app.post('/api/wedding/tasks', requireAuth, requirePerm('wedding'), (req: AuthedRequest, res) => {
    const db = getDb();
    const { project_id, title, assignee_id, deadline, priority, notes } = req.body || {};
    if (!project_id || !title) {
      res.status(400).json({ error: 'Proyek dan judul tugas wajib diisi.' });
      return;
    }
    const emp = db.Employees.find((e) => e.id === assignee_id);
    const now = nowIso();
    const task = {
      id: nextId(db, 'WTS'),
      project_id: String(project_id),
      title: String(title).trim(),
      assignee_id: emp ? emp.id : '',
      assignee_name: emp ? emp.name : '',
      deadline: String(deadline || todayJakarta()),
      priority: (priority || 'Sedang') as 'Tinggi' | 'Sedang' | 'Rendah',
      notes: String(notes || ''),
      status: 'Belum' as const,
      created_at: now,
      updated_at: now,
    };
    db.Wedding_Tasks.push(task);
    recalcProjectProgress(db, task.project_id);
    saveDb();
    res.status(201).json(task);
  });

  app.patch('/api/wedding/tasks/:id', requireAuth, requirePerm('wedding'), (req, res) => {
    const db = getDb();
    const task = db.Wedding_Tasks.find((t) => t.id === req.params.id);
    if (!task) {
      res.status(404).json({ error: 'Tugas tidak ditemukan.' });
      return;
    }
    task.status = req.body.status;
    task.updated_at = nowIso();
    recalcProjectProgress(db, task.project_id);
    saveDb();
    res.json(task);
  });

  app.patch('/api/wedding/timeline/:id', requireAuth, requirePerm('wedding'), (req, res) => {
    const db = getDb();
    const tl = db.Wedding_Timeline.find((t) => t.id === req.params.id);
    if (!tl) {
      res.status(404).json({ error: 'Tahap timeline tidak ditemukan.' });
      return;
    }
    tl.status = req.body.status;
    if (req.body.target_date) tl.target_date = String(req.body.target_date);
    recalcProjectProgress(db, tl.project_id);
    saveDb();
    res.json(tl);
  });

  app.post('/api/wedding/vendors', requireAuth, requirePerm('wedding'), (req: AuthedRequest, res) => {
    const db = getDb();
    const now = nowIso();
    const vendor = {
      id: nextId(db, 'VND'),
      name: String(req.body.name || ''),
      category: String(req.body.category || 'Catering'),
      contact_person: String(req.body.contact_person || ''),
      phone: String(req.body.phone || ''),
      address: String(req.body.address || ''),
      base_price: Number(req.body.base_price || 0),
      bank_account: String(req.body.bank_account || ''),
      rating: Number(req.body.rating || 4.8),
      notes: String(req.body.notes || ''),
      status: 'Aktif',
      created_at: now,
      updated_at: now,
    };
    if (!vendor.name) {
      res.status(400).json({ error: 'Nama vendor wajib diisi.' });
      return;
    }
    db.Vendors.unshift(vendor);
    saveDb();
    res.status(201).json(vendor);
  });

  app.post('/api/wedding/vendor-bookings', requireAuth, requirePerm('wedding'), (req: AuthedRequest, res) => {
    const db = getDb();
    const { project_id, vendor_id, cost, paid_amount, account_id, notes } = req.body || {};
    const prj = db.Wedding_Projects.find((p) => p.id === project_id);
    const vendor = db.Vendors.find((v) => v.id === vendor_id);
    if (!prj || !vendor) {
      res.status(404).json({ error: 'Proyek atau vendor tidak ditemukan.' });
      return;
    }
    const costNum = Number(cost || vendor.base_price);
    const paidNum = Number(paid_amount || 0);
    const vb = {
      id: nextId(db, 'VNB'),
      project_id: prj.id,
      vendor_id: vendor.id,
      vendor_name: vendor.name,
      category: vendor.category,
      event_date: prj.event_date,
      cost: costNum,
      paid_amount: paidNum,
      payment_status: (paidNum >= costNum ? 'Lunas' : paidNum > 0 ? 'DP' : 'Belum Bayar') as 'Belum Bayar' | 'DP' | 'Lunas',
      notes: String(notes || ''),
      status: 'Terkonfirmasi',
      created_at: nowIso(),
    };
    db.Vendor_Bookings.push(vb);

    if (paidNum > 0) {
      const acc = db.Cash_Bank.find((a) => a.id === account_id) || db.Cash_Bank.find((a) => a.id === 'ACC-BCA') || db.Cash_Bank[0];
      acc.balance -= paidNum;
      postJournalEntry(db, {
        business_unit: 'WEDDING',
        reference_type: 'VENDOR_PAYMENT',
        reference_id: vb.id,
        description: `Pembayaran vendor ${vendor.name} (${prj.project_name})`,
        lines: [
          { account_code: '5104', debit: paidNum, credit: 0 },
          { account_code: acc.type === 'KAS' ? '1101' : '1102', debit: 0, credit: paidNum },
        ],
        created_by: req.authUser!.full_name,
      });
    }
    saveDb();
    res.status(201).json(vb);
  });

  app.post('/api/wedding/expenses', requireAuth, requirePerm('wedding'), (req: AuthedRequest, res) => {
    const db = getDb();
    const { project_id, category, description, planned_amount, actual_amount, payment_account_id } = req.body || {};
    const prj = db.Wedding_Projects.find((p) => p.id === project_id);
    if (!prj || !description) {
      res.status(400).json({ error: 'Proyek dan deskripsi biaya wajib diisi.' });
      return;
    }
    const actual = Number(actual_amount || 0);
    const acc = db.Cash_Bank.find((a) => a.id === payment_account_id) || db.Cash_Bank.find((a) => a.id === 'ACC-BCA') || db.Cash_Bank[0];
    const exp = {
      id: nextId(db, 'WEX'),
      project_id: prj.id,
      category: String(category || 'Operasional Event'),
      description: String(description),
      planned_amount: Number(planned_amount || actual),
      actual_amount: actual,
      payment_account_id: acc.id,
      expense_date: todayJakarta(),
      status: 'Tercatat',
      created_at: nowIso(),
    };
    db.Wedding_Expenses.unshift(exp);
    if (actual > 0) {
      acc.balance -= actual;
      postJournalEntry(db, {
        business_unit: 'WEDDING',
        reference_type: 'WEDDING_EXPENSE',
        reference_id: exp.id,
        description: `Biaya Wedding ${prj.project_name}: ${exp.description}`,
        lines: [
          { account_code: '5104', debit: actual, credit: 0 },
          { account_code: acc.type === 'KAS' ? '1101' : '1102', debit: 0, credit: actual },
        ],
        created_by: req.authUser!.full_name,
      });
    }
    saveDb();
    res.status(201).json(exp);
  });

  // ================= FINANCE & EXPENSES =================
  app.get('/api/finance/summary', requireAuth, (req, res) => {
    const db = getDb();
    const unit = String(req.query.unit || 'ALL');
    const start = String(req.query.start || '');
    const end = String(req.query.end || '');
    const summary = computeFinancialSummary(db, unit, start, end);
    res.json({
      ...summary,
      cashBankAccounts: db.Cash_Bank,
      accounts: db.Accounts,
      journals: db.Journal.slice(0, 120),
      expenses: db.Expenses,
    });
  });

  app.post('/api/expenses', requireAuth, requirePerm('expenses'), (req: AuthedRequest, res) => {
    const db = getDb();
    const { business_unit, category, description, amount, account_id, expense_date } = req.body || {};
    const amt = Number(amount || 0);
    if (!description || amt <= 0) {
      res.status(400).json({ error: 'Deskripsi dan nominal pengeluaran wajib diisi.' });
      return;
    }
    const acc = db.Cash_Bank.find((a) => a.id === account_id) || db.Cash_Bank[0];
    acc.balance -= amt;
    acc.updated_at = nowIso();
    const exp = {
      id: nextId(db, 'EXP'),
      business_unit: (business_unit || 'SALON') as 'SALON' | 'WEDDING' | 'UMUM',
      category: String(category || 'Operasional'),
      description: String(description).trim(),
      amount: amt,
      account_id: acc.id,
      account_name: acc.name,
      expense_date: String(expense_date || todayJakarta()),
      reference_id: '',
      created_by: req.authUser!.full_name,
      status: 'Dibayar',
      created_at: nowIso(),
    };
    db.Expenses.unshift(exp);

    const debitCode =
      exp.category === 'Gaji Karyawan'
        ? '5102'
        : exp.category === 'Komisi Terapis'
        ? '5103'
        : exp.category === 'Pembayaran Vendor'
        ? '5104'
        : exp.category === 'Sewa'
        ? '5106'
        : exp.category === 'Transportasi'
        ? '5107'
        : '5105';

    postJournalEntry(db, {
      business_unit: exp.business_unit,
      reference_type: 'EXPENSE',
      reference_id: exp.id,
      description: `${exp.category}: ${exp.description}`,
      lines: [
        { account_code: debitCode, debit: amt, credit: 0 },
        { account_code: acc.type === 'KAS' ? '1101' : '1102', debit: 0, credit: amt },
      ],
      created_by: req.authUser!.full_name,
      journal_date: exp.expense_date,
    });
    addActivityLog(db, req.authUser!, 'CREATE_EXPENSE', 'Pengeluaran', `${exp.description} Rp ${amt.toLocaleString('id-ID')}.`);
    saveDb();
    res.status(201).json(exp);
  });

  app.post('/api/finance/transfer', requireAuth, requirePerm('finance'), (req: AuthedRequest, res) => {
    const db = getDb();
    const { from_account_id, to_account_id, amount, notes } = req.body || {};
    const amt = Number(amount || 0);
    if (!from_account_id || !to_account_id || from_account_id === to_account_id || amt <= 0) {
      res.status(400).json({ error: 'Pilih dua rekening berbeda dengan nominal lebih dari 0.' });
      return;
    }
    const fromAcc = db.Cash_Bank.find((a) => a.id === from_account_id);
    const toAcc = db.Cash_Bank.find((a) => a.id === to_account_id);
    if (!fromAcc || !toAcc) {
      res.status(404).json({ error: 'Rekening tidak ditemukan.' });
      return;
    }
    fromAcc.balance -= amt;
    toAcc.balance += amt;
    postJournalEntry(db, {
      business_unit: 'UMUM',
      reference_type: 'TRANSFER',
      reference_id: `${fromAcc.id}-${toAcc.id}`,
      description: `Transfer saldo ${fromAcc.name} -> ${toAcc.name}${notes ? `: ${notes}` : ''}`,
      lines: [
        { account_code: toAcc.type === 'KAS' ? '1101' : '1102', debit: amt, credit: 0 },
        { account_code: fromAcc.type === 'KAS' ? '1101' : '1102', debit: 0, credit: amt },
      ],
      created_by: req.authUser!.full_name,
    });
    saveDb();
    res.json({ from: fromAcc, to: toAcc });
  });

  app.post('/api/finance/capital', requireAuth, requirePerm('finance'), (req: AuthedRequest, res) => {
    const db = getDb();
    const { account_id, amount, description } = req.body || {};
    const amt = Number(amount || 0);
    if (amt <= 0) {
      res.status(400).json({ error: 'Nominal setoran modal harus lebih dari 0.' });
      return;
    }
    const acc = db.Cash_Bank.find((a) => a.id === account_id) || db.Cash_Bank[0];
    acc.balance += amt;
    postJournalEntry(db, {
      business_unit: 'UMUM',
      reference_type: 'CAPITAL',
      reference_id: acc.id,
      description: String(description || `Setoran Modal ke ${acc.name}`),
      lines: [
        { account_code: acc.type === 'KAS' ? '1101' : '1102', debit: amt, credit: 0 },
        { account_code: '3101', debit: 0, credit: amt },
      ],
      created_by: req.authUser!.full_name,
    });
    saveDb();
    res.json({ account: acc });
  });

  // ================= REPORTS =================
  app.get('/api/reports', requireAuth, requirePerm('reports'), (_req, res) => {
    const db = getDb();
    const servicePopularity: Record<string, { name: string; qty: number; revenue: number }> = {};
    const productSales: Record<string, { name: string; qty: number; revenue: number }> = {};
    const therapistPerf: Record<string, { name: string; services: number; revenue: number; commission: number }> = {};

    db.Transactions.filter((t) => t.status !== 'Dibatalkan').forEach((t) => {
      t.items.forEach((it) => {
        if (it.item_type === 'SERVICE') {
          servicePopularity[it.item_id] = servicePopularity[it.item_id] || { name: it.item_name, qty: 0, revenue: 0 };
          servicePopularity[it.item_id].qty += it.quantity;
          servicePopularity[it.item_id].revenue += it.subtotal;
          if (it.employee_id) {
            therapistPerf[it.employee_id] = therapistPerf[it.employee_id] || {
              name: it.employee_name || it.employee_id,
              services: 0,
              revenue: 0,
              commission: 0,
            };
            therapistPerf[it.employee_id].services += it.quantity;
            therapistPerf[it.employee_id].revenue += it.subtotal;
            therapistPerf[it.employee_id].commission += it.commission_amount;
          }
        } else if (it.item_type === 'PRODUCT') {
          productSales[it.item_id] = productSales[it.item_id] || { name: it.item_name, qty: 0, revenue: 0 };
          productSales[it.item_id].qty += it.quantity;
          productSales[it.item_id].revenue += it.subtotal;
        }
      });
    });

    const projectProfits = db.Wedding_Projects.map((p) => {
      const wb = db.Wedding_Bookings.find((w) => w.id === p.wedding_booking_id);
      const vendorCost = db.Vendor_Bookings.filter((v) => v.project_id === p.id).reduce((s, v) => s + v.cost, 0);
      const otherCost = db.Wedding_Expenses.filter((e) => e.project_id === p.id).reduce((s, e) => s + e.actual_amount, 0);
      const revenue = p.contract_value;
      const paid = wb ? wb.paid_amount : 0;
      return {
        id: p.id,
        project_name: p.project_name,
        event_date: p.event_date,
        revenue,
        paid,
        receivable: Math.max(0, revenue - paid),
        total_cost: vendorCost + otherCost,
        profit: revenue - (vendorCost + otherCost),
      };
    });

    const payrollDivMap: Record<
      string,
      { division: string; slips: number; baseSalary: number; allowance: number; bonus: number; commission: number; deduction: number; netSalary: number }
    > = {};
    db.Salaries.forEach((s) => {
      const emp = db.Employees.find((e) => e.id === s.employee_id);
      const div = s.division || deriveEmployeeDivision(emp?.role_id, emp?.position).division;
      payrollDivMap[div] = payrollDivMap[div] || {
        division: div,
        slips: 0,
        baseSalary: 0,
        allowance: 0,
        bonus: 0,
        commission: 0,
        deduction: 0,
        netSalary: 0,
      };
      payrollDivMap[div].slips += 1;
      payrollDivMap[div].baseSalary += s.base_salary || 0;
      payrollDivMap[div].allowance += s.allowance || 0;
      payrollDivMap[div].bonus += s.bonus || 0;
      payrollDivMap[div].commission += s.commission_total || 0;
      payrollDivMap[div].deduction += s.deduction || 0;
      payrollDivMap[div].netSalary += s.net_salary || 0;
    });
    const payrollByDivision = Object.values(payrollDivMap).sort((a, b) => b.netSalary - a.netSalary);
    const payrollTotals = {
      slips: db.Salaries.length,
      baseSalary: db.Salaries.reduce((s, x) => s + (x.base_salary || 0), 0),
      allowance: db.Salaries.reduce((s, x) => s + (x.allowance || 0), 0),
      bonus: db.Salaries.reduce((s, x) => s + (x.bonus || 0), 0),
      commission: db.Salaries.reduce((s, x) => s + (x.commission_total || 0), 0),
      deduction: db.Salaries.reduce((s, x) => s + (x.deduction || 0), 0),
      netSalary: db.Salaries.reduce((s, x) => s + (x.net_salary || 0), 0),
    };

    res.json({
      topServices: Object.values(servicePopularity).sort((a, b) => b.revenue - a.revenue),
      topProducts: Object.values(productSales).sort((a, b) => b.revenue - a.revenue),
      therapistPerformance: Object.values(therapistPerf).sort((a, b) => b.revenue - a.revenue),
      projectProfits,
      payrollByDivision,
      payrollTotals,
      inventoryValuation: db.Products.reduce((s, p) => s + Math.max(0, p.stock) * p.buy_price, 0),
    });
  });

  // ================= PROMO & WEBSITE CMS =================
  app.get('/api/cms', requireAuth, requirePerm('promo_cms'), (_req, res) => {
    const db = getDb();
    res.json({
      promotions: db.Promotions,
      testimonials: db.Testimonials,
      gallery: db.Gallery,
      settings: db.Settings,
    });
  });

  app.post('/api/cms/promotions', requireAuth, requirePerm('promo_cms'), (req: AuthedRequest, res) => {
    const db = getDb();
    const prm = {
      id: nextId(db, 'PRM'),
      code: String(req.body.code || '').toUpperCase().trim(),
      title: String(req.body.title || ''),
      description: String(req.body.description || ''),
      promo_type: (req.body.promo_type || 'Diskon Persen') as DatabaseState['Promotions'][0]['promo_type'],
      business_unit: (req.body.business_unit || 'SALON') as 'SALON' | 'WEDDING' | 'BOTH',
      value: Number(req.body.value || 0),
      min_spend: Number(req.body.min_spend || 0),
      start_date: String(req.body.start_date || todayJakarta()),
      end_date: String(req.body.end_date || '2027-12-31'),
      status: String(req.body.status || 'Aktif'),
      created_at: nowIso(),
    };
    db.Promotions.unshift(prm);
    saveDb();
    res.status(201).json(prm);
  });

  app.delete('/api/cms/promotions/:id', requireAuth, requirePerm('promo_cms'), (req, res) => {
    const db = getDb();
    db.Promotions = db.Promotions.filter((p) => p.id !== req.params.id);
    saveDb();
    res.json({ ok: true });
  });

  app.post('/api/cms/testimonials', requireAuth, requirePerm('promo_cms'), (req, res) => {
    const db = getDb();
    const t = {
      id: nextId(db, 'TST'),
      customer_name: String(req.body.customer_name || ''),
      service_label: String(req.body.service_label || ''),
      photo_url: String(req.body.photo_url || ''),
      rating: Math.max(1, Math.min(5, Number(req.body.rating || 5))),
      comment: String(req.body.comment || ''),
      featured: true,
      status: 'Aktif',
      created_at: nowIso(),
    };
    db.Testimonials.unshift(t);
    saveDb();
    res.status(201).json(t);
  });

  app.put('/api/cms/testimonials/:id', requireAuth, requirePerm('promo_cms'), (req, res) => {
    const db = getDb();
    const t = db.Testimonials.find((x) => x.id === req.params.id);
    if (!t) {
      res.status(404).json({ error: 'Testimoni tidak ditemukan.' });
      return;
    }
    ['customer_name', 'service_label', 'photo_url', 'rating', 'comment', 'status'].forEach((k) => {
      if (req.body[k] !== undefined) (t as unknown as Record<string, unknown>)[k] = req.body[k];
    });
    saveDb();
    res.json(t);
  });

  app.delete('/api/cms/testimonials/:id', requireAuth, requirePerm('promo_cms'), (req, res) => {
    const db = getDb();
    db.Testimonials = db.Testimonials.filter((t) => t.id !== req.params.id);
    saveDb();
    res.json({ ok: true });
  });

  app.post('/api/cms/gallery', requireAuth, requirePerm('promo_cms'), (req, res) => {
    const db = getDb();
    const g = {
      id: nextId(db, 'GAL'),
      title: String(req.body.title || ''),
      category: (req.body.category || 'Salon') as DatabaseState['Gallery'][0]['category'],
      image_url: String(req.body.image_url || '/src/assets/images/salon_facial_treatment_1798012351982.jpg'),
      description: String(req.body.description || ''),
      status: 'Aktif',
      created_at: nowIso(),
    };
    db.Gallery.unshift(g);
    saveDb();
    res.status(201).json(g);
  });

  app.put('/api/cms/gallery/:id', requireAuth, requirePerm('promo_cms'), (req, res) => {
    const db = getDb();
    const g = db.Gallery.find((x) => x.id === req.params.id);
    if (!g) {
      res.status(404).json({ error: 'Item galeri tidak ditemukan.' });
      return;
    }
    ['title', 'category', 'image_url', 'description', 'status'].forEach((k) => {
      if (req.body[k] !== undefined) (g as unknown as Record<string, unknown>)[k] = req.body[k];
    });
    saveDb();
    res.json(g);
  });

  app.delete('/api/cms/gallery/:id', requireAuth, requirePerm('promo_cms'), (req, res) => {
    const db = getDb();
    db.Gallery = db.Gallery.filter((g) => g.id !== req.params.id);
    saveDb();
    res.json({ ok: true });
  });

  // ================= NOTIFICATIONS, SETTINGS, USERS, ROLES, LOGS =================
  app.get('/api/notifications', requireAuth, (_req, res) => {
    res.json(getDb().Notifications);
  });

  app.post('/api/notifications/read-all', requireAuth, (_req, res) => {
    const db = getDb();
    db.Notifications.forEach((n) => {
      n.is_read = true;
    });
    saveDb();
    res.json({ ok: true });
  });

  app.get('/api/settings', requireAuth, (_req, res) => {
    const db = getDb();
    res.json({
      settings: db.Settings,
      users: db.Users.map(sanitizeUser),
      roles: db.Roles,
      logs: db.Activity_Logs.slice(0, 120),
    });
  });

  app.put('/api/settings', requireAuth, requirePerm('settings'), (req: AuthedRequest, res) => {
    const db = getDb();
    const optionalUrlFields = [
      'logo_url',
      'hero_image_url',
      'instagram_url',
      'tiktok_url',
      'facebook_url',
      'youtube_url',
      'threads_url',
      'x_url',
      'google_maps_url',
    ];
    const target = db.Settings as unknown as Record<string, unknown>;
    const body = req.body || {};

    Object.keys(body).forEach((k) => {
      if (k === 'updated_at') return;
      if (!(k in db.Settings) && !optionalUrlFields.includes(k)) return;
      const val = body[k];
      if (optionalUrlFields.includes(k)) {
        const str = String(val ?? '').trim();
        if (str && /^(javascript|data|vbscript|file):/i.test(str)) {
          return;
        }
        target[k] = str;
      } else {
        target[k] = val;
      }
    });
    db.Settings.updated_at = nowIso();
    addActivityLog(db, req.authUser!, 'UPDATE_SETTINGS', 'Pengaturan', 'Memperbarui profil, media sosial & pengaturan sistem.');
    saveDb();
    res.json(db.Settings);
  });

  app.post('/api/users', requireAuth, requirePerm('settings'), (req: AuthedRequest, res) => {
    const db = getDb();
    const { username, full_name, email, phone, role_id, password } = req.body || {};
    const cleanUser = String(username || '').trim().toLowerCase();
    if (!cleanUser || !password || String(password).length < 6) {
      res.status(400).json({ error: 'Username dan password (minimal 6 karakter) wajib diisi.' });
      return;
    }
    if (db.Users.some((u) => u.username.toLowerCase() === cleanUser)) {
      res.status(409).json({ error: 'Username sudah digunakan.' });
      return;
    }
    const { hash, salt } = hashPassword(String(password));
    const now = nowIso();
    const user: StoredUserRecord = {
      id: nextId(db, 'USR'),
      username: cleanUser,
      password_hash: hash,
      password_salt: salt,
      full_name: String(full_name || cleanUser),
      email: String(email || ''),
      phone: String(phone || ''),
      role_id: (role_id || 'KASIR') as RoleId,
      employee_id: '',
      is_online: false,
      last_login: '',
      status: 'Aktif',
      created_at: now,
      updated_at: now,
    };
    db.Users.push(user);
    addActivityLog(db, req.authUser!, 'CREATE_USER', 'Pengaturan', `Menambah pengguna ${cleanUser} (${user.role_id}).`);
    saveDb();
    res.status(201).json(sanitizeUser(user));
  });

  app.put('/api/roles/:id', requireAuth, requirePerm('settings'), (req: AuthedRequest, res) => {
    const db = getDb();
    const role = db.Roles.find((r) => r.id === req.params.id);
    if (!role) {
      res.status(404).json({ error: 'Role tidak ditemukan.' });
      return;
    }
    if (Array.isArray(req.body.permissions)) {
      role.permissions = req.body.permissions;
      role.updated_at = nowIso();
      addActivityLog(db, req.authUser!, 'UPDATE_ROLE', 'Pengaturan', `Memperbarui hak akses role ${role.name}.`);
      saveDb();
    }
    res.json(role);
  });

  app.get('/api/system/backup', requireAuth, requirePerm('settings'), (_req, res) => {
    const db = getDb();
    const { Gas_Lock: _omitGasLock, ...rest } = db;
    const safeClone = { ...rest, Users: db.Users.map(sanitizeUser) };
    res.setHeader('Content-Disposition', `attachment; filename="beauty-care-me-backup-${todayJakarta()}.json"`);
    res.json(safeClone);
  });

  app.post('/api/system/restore', requireAuth, requirePerm('settings'), (req: AuthedRequest, res) => {
    if (req.authUser!.role_id !== 'SUPER_ADMIN') {
      res.status(403).json({ error: 'Hanya Super Admin yang dapat mengunggah & memulihkan database.' });
      return;
    }

    const forbiddenKeys = new Set(['__proto__', 'constructor', 'prototype']);
    const sanitizeJson = (value: unknown, depth = 0): unknown => {
      if (depth > 20) return null;
      if (value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
        return value;
      }
      if (Array.isArray(value)) {
        return value.map((item) => sanitizeJson(item, depth + 1));
      }
      if (typeof value === 'object') {
        const clean: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
          if (forbiddenKeys.has(k)) continue;
          clean[k] = sanitizeJson(v, depth + 1);
        }
        return clean;
      }
      return null;
    };

    const rawCandidate =
      req.body && typeof req.body === 'object' && 'database' in req.body
        ? (req.body as { database?: unknown }).database
        : req.body;

    if (!rawCandidate || typeof rawCandidate !== 'object' || Array.isArray(rawCandidate)) {
      res.status(400).json({ error: 'Format file JSON tidak valid. Harus berupa objek database Beauty Care Me.' });
      return;
    }

    const incoming = sanitizeJson(rawCandidate) as Record<string, unknown>;
    const arrayKeys = [
      'Roles',
      'Customers',
      'Employees',
      'Services',
      'Service_Categories',
      'Products',
      'Product_Categories',
      'Suppliers',
      'Stock_In',
      'Stock_Out',
      'Stock_Movements',
      'Service_Recipes',
      'Salon_Bookings',
      'Transactions',
      'Transaction_Details',
      'Payments',
      'Cash_Drawers',
      'Cash_Drawer_Movements',
      'Attendance',
      'Employee_Commissions',
      'Salaries',
      'Wedding_Packages',
      'Wedding_Bookings',
      'Wedding_Projects',
      'Wedding_Timeline',
      'Wedding_Tasks',
      'Vendors',
      'Vendor_Bookings',
      'Wedding_Budget',
      'Wedding_Expenses',
      'Expenses',
      'Cash_Bank',
      'Accounts',
      'Journal',
      'Journal_Details',
      'Promotions',
      'Testimonials',
      'Gallery',
      'Notifications',
      'Activity_Logs',
    ] as const;

    const recognizedArrayCount = arrayKeys.filter((k) => Array.isArray(incoming[k])).length;
    const hasValidSettings =
      Boolean(incoming.Settings) && typeof incoming.Settings === 'object' && !Array.isArray(incoming.Settings);

    if (!hasValidSettings && recognizedArrayCount < 3) {
      res.status(400).json({
        error: 'Isi file bukan backup database Beauty Care Me yang valid (Settings / tabel modul tidak ditemukan).',
      });
      return;
    }

    // Ensure every supplied known key is an array
    for (const k of arrayKeys) {
      if (incoming[k] !== undefined && !Array.isArray(incoming[k])) {
        res.status(400).json({ error: `Kolom tabel "${k}" pada file JSON harus berupa array.` });
        return;
      }
    }

    const prevDb = getDb();
    const preservedUsers = [...prevDb.Users];
    const preservedGasLock = prevDb.Gas_Lock;

    const nextCounters: Record<string, number> = {};
    if (incoming.counters && typeof incoming.counters === 'object' && !Array.isArray(incoming.counters)) {
      for (const [k, v] of Object.entries(incoming.counters as Record<string, unknown>)) {
        const num = Number(v);
        if (Number.isFinite(num) && num >= 0) {
          nextCounters[k] = Math.floor(num);
        }
      }
    } else {
      Object.assign(nextCounters, prevDb.counters);
    }

    const safeUrlFields = new Set([
      'logo_url',
      'hero_image_url',
      'instagram_url',
      'tiktok_url',
      'facebook_url',
      'youtube_url',
      'threads_url',
      'x_url',
      'google_maps_url',
    ]);
    const nextSettings = { ...prevDb.Settings } as unknown as Record<string, unknown>;
    if (hasValidSettings) {
      for (const [k, v] of Object.entries(incoming.Settings as Record<string, unknown>)) {
        if (forbiddenKeys.has(k)) continue;
        if (safeUrlFields.has(k)) {
          const str = String(v ?? '').trim();
          if (str && /^(javascript|data|vbscript|file):/i.test(str)) continue;
          nextSettings[k] = str;
        } else {
          nextSettings[k] = v;
        }
      }
    }
    nextSettings.updated_at = nowIso();

    const nextDb: Record<string, unknown> = {
      counters: nextCounters,
      Users: preservedUsers,
      Settings: nextSettings,
    };

    const fallbackPrevArrays = new Set<string>(['Roles', 'Accounts', 'Cash_Bank']);
    for (const k of arrayKeys) {
      const provided = incoming[k];
      if (Array.isArray(provided)) {
        if (fallbackPrevArrays.has(k) && provided.length === 0) {
          nextDb[k] = [...(prevDb[k] as unknown[])];
        } else {
          nextDb[k] = provided;
        }
      } else {
        nextDb[k] = fallbackPrevArrays.has(k) ? [...(prevDb[k] as unknown[])] : [];
      }
    }

    if (preservedGasLock) {
      nextDb.Gas_Lock = preservedGasLock;
    }

    try {
      createPreRestoreSnapshot();
      const typedNextDb = nextDb as unknown as DatabaseState;
      const fileLabel = String((req.body as { filename?: unknown })?.filename || 'backup.json')
        .replace(/[^\w.\-\s()]/g, '')
        .slice(0, 80);

      const summary = {
        customers: typedNextDb.Customers.length,
        services: typedNextDb.Services.length,
        products: typedNextDb.Products.length,
        transactions: typedNextDb.Transactions.length,
        salonBookings: typedNextDb.Salon_Bookings.length,
        weddingBookings: typedNextDb.Wedding_Bookings.length,
        employees: typedNextDb.Employees.length,
        expenses: typedNextDb.Expenses.length,
        salaries: typedNextDb.Salaries.length,
        cashDrawers: typedNextDb.Cash_Drawers.length,
        journal: typedNextDb.Journal.length,
      };
      const totalRecords = Object.values(summary).reduce((acc, n) => acc + n, 0);

      addActivityLog(
        typedNextDb,
        req.authUser!,
        'RESTORE_DATABASE',
        'Pengaturan',
        `Memulihkan database dari file JSON "${fileLabel}" (${totalRecords} data utama). Akun & kunci Apps Script dipertahankan.`
      );
      replaceDbState(typedNextDb);

      res.json({
        ok: true,
        message: `Database berhasil dipulihkan dari "${fileLabel}" (${totalRecords} data utama). Akun login & password Apps Script tetap aman.`,
        summary,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Gagal memulihkan database JSON.' });
    }
  });

  app.post('/api/system/seed-demo', requireAuth, requirePerm('settings'), (req: AuthedRequest, res) => {
    try {
      const db = getDb();
      const summary = runSeedDemoData(db, req.authUser!);
      saveDb();
      res.json({ ok: true, message: '25 input data demo lengkap berhasil dimuat ke seluruh modul.', summary });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal memuat data demo.' });
    }
  });

  app.post('/api/system/reset-operational', requireAuth, requirePerm('settings'), (req: AuthedRequest, res) => {
    if (req.authUser!.role_id !== 'SUPER_ADMIN') {
      res.status(403).json({ error: 'Hanya Super Admin yang dapat mereset data operasional.' });
      return;
    }
    const prevDb = getDb();
    const oldUsers = [...prevDb.Users];
    const oldGasLock = prevDb.Gas_Lock;
    resetOperationalData();
    const fresh = getDb();
    fresh.Users = oldUsers;
    if (oldGasLock) fresh.Gas_Lock = oldGasLock;
    saveDb();
    res.json({ ok: true });
  });

  // ================= GOOGLE APPS SCRIPT EXPORT (PASSWORD PROTECTED) =================
  const GAS_DIR = path.resolve(process.cwd(), 'gas');
  const ALLOWED_GAS_FILES = new Set(['Code.gs', 'index.html', 'PANDUAN_DEPLOY.md']);

  const getGasLockSource = (db: DatabaseState): 'env' | 'db' | 'none' => {
    if (GAS_EXPORT_PASSCODE_ENV) return 'env';
    if (db.Gas_Lock && db.Gas_Lock.hash && db.Gas_Lock.salt) return 'db';
    return 'none';
  };

  const verifyConstantTimeSecret = (input: string, secret: string): boolean => {
    const a = crypto.createHash('sha256').update(input).digest();
    const b = crypto.createHash('sha256').update(secret).digest();
    return crypto.timingSafeEqual(a, b);
  };

  const verifyGasPassword = (db: DatabaseState, candidate: string): boolean => {
    if (!candidate) return false;
    if (GAS_EXPORT_PASSCODE_ENV) {
      return verifyConstantTimeSecret(candidate, GAS_EXPORT_PASSCODE_ENV);
    }
    if (db.Gas_Lock && db.Gas_Lock.hash && db.Gas_Lock.salt) {
      return verifyPassword(candidate, db.Gas_Lock.salt, db.Gas_Lock.hash);
    }
    return false;
  };

  const getValidGasUnlockEntry = (req: AuthedRequest): GasUnlockEntry | null => {
    const raw = String(req.headers['x-gas-unlock-token'] || '').trim();
    if (!raw) return null;
    const entry = gasUnlockTokens.get(raw);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt || entry.userId !== req.authUser!.id) {
      if (Date.now() > entry.expiresAt) gasUnlockTokens.delete(raw);
      return null;
    }
    return entry;
  };

  const issueGasUnlockToken = (userId: string): GasUnlockEntry => {
    const token = crypto.randomBytes(32).toString('hex');
    const entry: GasUnlockEntry = {
      token,
      userId,
      expiresAt: Date.now() + GAS_UNLOCK_TTL_MS,
    };
    gasUnlockTokens.set(token, entry);
    return entry;
  };

  const requireGasUnlock = (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const db = getDb();
    const source = getGasLockSource(db);
    if (source === 'none') {
      res.status(403).json({ error: 'Atur password proteksi Google Apps Script terlebih dahulu.', code: 'GAS_NOT_CONFIGURED' });
      return;
    }
    const entry = getValidGasUnlockEntry(req);
    if (!entry) {
      res.status(403).json({ error: 'Akses Google Apps Script terkunci. Masukkan password terlebih dahulu.', code: 'GAS_LOCKED' });
      return;
    }
    next();
  };

  app.get('/api/gas/status', requireAuth, requirePerm('settings'), (req: AuthedRequest, res) => {
    const db = getDb();
    const source = getGasLockSource(db);
    const entry = getValidGasUnlockEntry(req);
    res.json({
      configured: source !== 'none',
      source,
      unlocked: Boolean(entry),
      expiresAt: entry ? entry.expiresAt : null,
      canChangePassword: source === 'db' && ['SUPER_ADMIN', 'ADMIN'].includes(req.authUser!.role_id),
    });
  });

  app.post('/api/gas/setup', requireAuth, requirePerm('settings'), (req: AuthedRequest, res) => {
    const db = getDb();
    const source = getGasLockSource(db);
    if (source === 'env') {
      res.status(403).json({ error: 'Password Google Apps Script dikelola oleh server (GAS_EXPORT_PASSCODE).' });
      return;
    }
    if (source === 'db') {
      res.status(409).json({ error: 'Password Google Apps Script sudah diatur. Gunakan menu Ganti Password.' });
      return;
    }
    const password = String(req.body?.password || '');
    const confirmPassword = String(req.body?.confirmPassword || '');
    if (password.length < 6) {
      res.status(400).json({ error: 'Password minimal 6 karakter.' });
      return;
    }
    if (password !== confirmPassword) {
      res.status(400).json({ error: 'Konfirmasi password tidak cocok.' });
      return;
    }
    const { hash, salt } = hashPassword(password);
    db.Gas_Lock = {
      hash,
      salt,
      updated_at: nowIso(),
      updated_by: req.authUser!.full_name,
    };
    const entry = issueGasUnlockToken(req.authUser!.id);
    addActivityLog(db, req.authUser!, 'SETUP_GAS_LOCK', 'Pengaturan', 'Mengatur password proteksi Google Apps Script.');
    saveDb();
    res.status(201).json({ unlockToken: entry.token, expiresAt: entry.expiresAt, source: 'db' });
  });

  app.post('/api/gas/unlock', requireAuth, requirePerm('settings'), (req: AuthedRequest, res) => {
    const db = getDb();
    const source = getGasLockSource(db);
    if (source === 'none') {
      res.status(400).json({ error: 'Password Google Apps Script belum diatur.', code: 'GAS_NOT_CONFIGURED' });
      return;
    }
    const userId = req.authUser!.id;
    const tracker = gasFailedAttempts.get(userId);
    if (tracker && tracker.lockedUntil > Date.now()) {
      const waitSec = Math.ceil((tracker.lockedUntil - Date.now()) / 1000);
      res.status(429).json({ error: `Terlalu banyak percobaan salah. Coba lagi dalam ${waitSec} detik.` });
      return;
    }

    const password = String(req.body?.password || '');
    if (!verifyGasPassword(db, password)) {
      const nextCount = (tracker && tracker.lockedUntil <= Date.now() ? 0 : tracker?.count || 0) + 1;
      if (nextCount >= GAS_MAX_FAILED_ATTEMPTS) {
        gasFailedAttempts.set(userId, { count: 0, lockedUntil: Date.now() + GAS_LOCKOUT_MS });
        addActivityLog(db, req.authUser!, 'GAS_UNLOCK_LOCKOUT', 'Pengaturan', 'Gagal membuka proteksi Google Apps Script (5x percobaan).');
        saveDb();
        res.status(429).json({ error: 'Terlalu banyak percobaan salah. Akses dikunci sementara selama 5 menit.' });
        return;
      }
      gasFailedAttempts.set(userId, { count: nextCount, lockedUntil: 0 });
      res.status(401).json({ error: `Password salah. Sisa percobaan: ${GAS_MAX_FAILED_ATTEMPTS - nextCount}.` });
      return;
    }

    gasFailedAttempts.delete(userId);
    const entry = issueGasUnlockToken(userId);
    addActivityLog(db, req.authUser!, 'UNLOCK_GAS', 'Pengaturan', 'Membuka akses terproteksi Google Apps Script.');
    saveDb();
    res.json({ unlockToken: entry.token, expiresAt: entry.expiresAt, source });
  });

  app.post('/api/gas/change-password', requireAuth, requirePerm('settings'), (req: AuthedRequest, res) => {
    const db = getDb();
    if (!['SUPER_ADMIN', 'ADMIN'].includes(req.authUser!.role_id)) {
      res.status(403).json({ error: 'Hanya Super Admin atau Admin yang dapat mengganti password ini.' });
      return;
    }
    if (getGasLockSource(db) !== 'db') {
      res.status(403).json({ error: 'Password dikelola oleh konfigurasi server (GAS_EXPORT_PASSCODE).' });
      return;
    }
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    const confirmPassword = String(req.body?.confirmPassword || '');

    if (!verifyGasPassword(db, currentPassword)) {
      res.status(401).json({ error: 'Password lama tidak sesuai.' });
      return;
    }
    if (newPassword.length < 6) {
      res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      res.status(400).json({ error: 'Konfirmasi password baru tidak cocok.' });
      return;
    }
    const { hash, salt } = hashPassword(newPassword);
    db.Gas_Lock = {
      hash,
      salt,
      updated_at: nowIso(),
      updated_by: req.authUser!.full_name,
    };
    // Revoke all previously issued unlock tokens and issue a fresh one for this user
    gasUnlockTokens.clear();
    const entry = issueGasUnlockToken(req.authUser!.id);
    addActivityLog(db, req.authUser!, 'CHANGE_GAS_PASSWORD', 'Pengaturan', 'Mengganti password proteksi Google Apps Script.');
    saveDb();
    res.json({ ok: true, unlockToken: entry.token, expiresAt: entry.expiresAt });
  });

  app.post('/api/gas/lock', requireAuth, requirePerm('settings'), (req: AuthedRequest, res) => {
    const raw = String(req.headers['x-gas-unlock-token'] || '').trim();
    if (raw) {
      const entry = gasUnlockTokens.get(raw);
      if (entry && entry.userId === req.authUser!.id) {
        gasUnlockTokens.delete(raw);
      }
    }
    res.json({ ok: true });
  });

  app.get('/api/gas/files', requireAuth, requirePerm('settings'), requireGasUnlock, (_req, res) => {
    const files: { name: string; size: number; lines: number }[] = [];
    for (const name of ALLOWED_GAS_FILES) {
      const resolved = path.resolve(GAS_DIR, name);
      if (resolved.startsWith(GAS_DIR + path.sep) && fs.existsSync(resolved)) {
        const content = fs.readFileSync(resolved, 'utf-8');
        files.push({ name, size: Buffer.byteLength(content, 'utf-8'), lines: content.split('\n').length });
      }
    }
    res.json({ files });
  });

  app.get('/api/gas/download/:name', requireAuth, requirePerm('settings'), requireGasUnlock, (req: AuthedRequest, res) => {
    const name = String(req.params.name || '');
    if (!ALLOWED_GAS_FILES.has(name)) {
      res.status(404).json({ error: 'File tidak ditemukan.' });
      return;
    }
    const resolved = path.resolve(GAS_DIR, name);
    if (!resolved.startsWith(GAS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'File Google Apps Script belum tersedia.' });
      return;
    }
    const content = fs.readFileSync(resolved, 'utf-8');
    addActivityLog(getDb(), req.authUser!, 'DOWNLOAD_GAS_FILE', 'Pengaturan', `Mengakses file Google Apps Script: ${name}.`);
    saveDb();
    res.json({ name, content });
  });

  // ================= VITE / STATIC SERVING =================
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Beauty Care Me server running on http://localhost:${PORT}`);
  });
}

startServer();
