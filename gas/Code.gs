/**
 * =========================================================================
 * BEAUTY CARE ME — INTEGRATED BEAUTY SALON & WEDDING ORGANIZER SYSTEM
 * Backend: Google Apps Script (Code.gs) + Google Sheets (40 Tabel)
 * Zona Waktu: Asia/Jakarta | Mata Uang: IDR
 * =========================================================================
 */

const BCM_CONFIG = {
  TIMEZONE: 'Asia/Jakarta',
  SESSION_TTL_SECONDS: 60 * 60 * 12,
  PROP_SPREADSHEET_ID: 'BCM_SPREADSHEET_ID',
  PROP_COUNTERS: 'BCM_ID_COUNTERS',
};

const BCM_SCHEMAS = {
  Users: ['id', 'username', 'password_hash', 'password_salt', 'full_name', 'email', 'phone', 'role_id', 'employee_id', 'is_online', 'last_login', 'status', 'created_at', 'updated_at'],
  Roles: ['id', 'name', 'description', 'permissions_json', 'status', 'created_at', 'updated_at'],
  Customers: ['id', 'name', 'phone', 'email', 'address', 'birth_date', 'member_tier', 'loyalty_points', 'total_spent', 'visit_count', 'preferences', 'notes', 'source_unit', 'status', 'created_at', 'updated_at'],
  Employees: ['id', 'name', 'photo_url', 'position', 'role_id', 'specialty', 'phone', 'work_schedule', 'day_off', 'commission_rate', 'base_salary', 'status', 'created_at', 'updated_at'],
  Services: ['id', 'name', 'category', 'description', 'normal_price', 'promo_price', 'duration_minutes', 'commission_rate', 'photo_url', 'featured', 'status', 'created_at', 'updated_at'],
  Service_Categories: ['id', 'name', 'description', 'status', 'created_at', 'updated_at'],
  Products: ['id', 'name', 'sku', 'category', 'supplier_id', 'unit', 'buy_price', 'sell_price', 'stock', 'min_stock', 'status', 'created_at', 'updated_at'],
  Product_Categories: ['id', 'name', 'status', 'created_at', 'updated_at'],
  Suppliers: ['id', 'name', 'phone', 'email', 'address', 'notes', 'status', 'created_at', 'updated_at'],
  Stock_In: ['id', 'product_id', 'product_name', 'quantity', 'unit_cost', 'total_cost', 'supplier_id', 'notes', 'created_by', 'status', 'created_at', 'updated_at'],
  Stock_Out: ['id', 'product_id', 'product_name', 'quantity', 'reference_id', 'notes', 'created_by', 'status', 'created_at', 'updated_at'],
  Stock_Movements: ['id', 'product_id', 'product_name', 'movement_type', 'quantity', 'before_stock', 'after_stock', 'reference_id', 'notes', 'created_by', 'status', 'created_at', 'updated_at'],
  Service_Recipes: ['id', 'service_id', 'product_id', 'quantity', 'status', 'created_at', 'updated_at'],
  Salon_Bookings: ['id', 'booking_number', 'customer_id', 'customer_name', 'customer_phone', 'service_id', 'service_name', 'employee_id', 'employee_name', 'booking_date', 'start_time', 'end_time', 'duration_minutes', 'price', 'payment_method', 'payment_proof_note', 'source_wedding_id', 'notes', 'status', 'created_at', 'updated_at'],
  Transactions: ['id', 'invoice_number', 'business_unit', 'customer_id', 'customer_name', 'cashier_name', 'subtotal', 'discount_amount', 'voucher_code', 'tax_percent', 'tax_amount', 'extra_fee', 'total_amount', 'paid_amount', 'change_amount', 'payment_method', 'payment_breakdown_json', 'notes', 'void_reason', 'status', 'created_at', 'updated_at'],
  Transaction_Details: ['id', 'transaction_id', 'item_type', 'item_id', 'item_name', 'employee_id', 'employee_name', 'quantity', 'unit_price', 'discount', 'subtotal', 'commission_rate', 'commission_amount', 'status', 'created_at', 'updated_at'],
  Payments: ['id', 'reference_type', 'reference_id', 'amount', 'method', 'account_id', 'notes', 'created_by', 'status', 'created_at', 'updated_at'],
  Attendance: ['id', 'employee_id', 'employee_name', 'date', 'shift', 'check_in', 'check_out', 'notes', 'status', 'created_at', 'updated_at'],
  Employee_Commissions: ['id', 'employee_id', 'employee_name', 'transaction_id', 'service_name', 'base_amount', 'rate', 'commission_amount', 'status', 'created_at', 'updated_at'],
  Salaries: ['id', 'employee_id', 'employee_name', 'period', 'base_salary', 'commission_total', 'bonus', 'deduction', 'net_salary', 'paid_at', 'status', 'created_at', 'updated_at'],
  Wedding_Packages: ['id', 'name', 'category', 'price', 'guest_count', 'description', 'photo_url', 'decoration', 'catering', 'documentation', 'makeup', 'attire', 'mc', 'entertainment', 'venue', 'bonus', 'included_service_ids_json', 'featured', 'status', 'created_at', 'updated_at'],
  Wedding_Bookings: ['id', 'booking_number', 'customer_id', 'groom_name', 'bride_name', 'phone', 'email', 'address', 'event_date', 'event_location', 'guest_count', 'package_id', 'package_name', 'contract_value', 'dp_required', 'paid_amount', 'budget_estimate', 'mua_id', 'mua_name', 'consultation_date', 'notes', 'proof_note', 'status', 'created_at', 'updated_at'],
  Wedding_Projects: ['id', 'wedding_booking_id', 'project_name', 'event_date', 'location', 'coordinator_id', 'coordinator_name', 'contract_value', 'progress', 'notes', 'status', 'created_at', 'updated_at'],
  Wedding_Timeline: ['id', 'project_id', 'stage', 'target_date', 'notes', 'status', 'created_at', 'updated_at'],
  Wedding_Tasks: ['id', 'project_id', 'title', 'assignee_id', 'assignee_name', 'deadline', 'priority', 'notes', 'status', 'created_at', 'updated_at'],
  Vendors: ['id', 'name', 'category', 'contact_person', 'phone', 'address', 'base_price', 'bank_account', 'rating', 'notes', 'status', 'created_at', 'updated_at'],
  Vendor_Bookings: ['id', 'project_id', 'vendor_id', 'vendor_name', 'category', 'event_date', 'cost', 'paid_amount', 'payment_status', 'notes', 'status', 'created_at', 'updated_at'],
  Wedding_Budget: ['id', 'project_id', 'category', 'planned_amount', 'actual_amount', 'variance', 'status', 'created_at', 'updated_at'],
  Wedding_Expenses: ['id', 'project_id', 'category', 'description', 'planned_amount', 'actual_amount', 'payment_account_id', 'expense_date', 'status', 'created_at', 'updated_at'],
  Expenses: ['id', 'business_unit', 'category', 'description', 'amount', 'account_id', 'account_name', 'expense_date', 'reference_id', 'created_by', 'status', 'created_at', 'updated_at'],
  Cash_Bank: ['id', 'name', 'type', 'account_number', 'holder_name', 'balance', 'status', 'created_at', 'updated_at'],
  Accounts: ['id', 'code', 'name', 'type', 'normal_balance', 'status', 'created_at', 'updated_at'],
  Journal: ['id', 'journal_date', 'business_unit', 'reference_type', 'reference_id', 'description', 'total_debit', 'total_credit', 'created_by', 'status', 'created_at', 'updated_at'],
  Journal_Details: ['id', 'journal_id', 'journal_date', 'business_unit', 'account_code', 'account_name', 'debit', 'credit', 'status', 'created_at', 'updated_at'],
  Promotions: ['id', 'code', 'title', 'description', 'promo_type', 'business_unit', 'value', 'min_spend', 'start_date', 'end_date', 'status', 'created_at', 'updated_at'],
  Testimonials: ['id', 'customer_name', 'service_label', 'rating', 'comment', 'featured', 'status', 'created_at', 'updated_at'],
  Gallery: ['id', 'title', 'category', 'image_url', 'description', 'status', 'created_at', 'updated_at'],
  Notifications: ['id', 'title', 'message', 'type', 'is_read', 'status', 'created_at', 'updated_at'],
  Settings: ['id', 'key', 'value', 'status', 'created_at', 'updated_at'],
  Activity_Logs: ['id', 'user_id', 'user_name', 'role_id', 'action', 'module', 'details', 'status', 'created_at', 'updated_at'],
};

/* =================== WEB APP ENTRY =================== */
function doGet() {
  initializeApp();
  return HtmlService.createTemplateFromFile('index')
    .evaluate()
    .setTitle('Beauty Care Me — Beauty Salon & Wedding Organizer')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/* =================== DATABASE HELPERS =================== */
function getSpreadsheet_() {
  const props = PropertiesService.getScriptProperties();
  const savedId = props.getProperty(BCM_CONFIG.PROP_SPREADSHEET_ID);
  if (savedId) {
    return SpreadsheetApp.openById(savedId);
  }
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) {
    props.setProperty(BCM_CONFIG.PROP_SPREADSHEET_ID, active.getId());
    return active;
  }
  const created = SpreadsheetApp.create('Beauty Care Me Database');
  props.setProperty(BCM_CONFIG.PROP_SPREADSHEET_ID, created.getId());
  return created;
}

function nowIso_() {
  return Utilities.formatDate(new Date(), BCM_CONFIG.TIMEZONE, "yyyy-MM-dd'T'HH:mm:ss+07:00");
}

function todayDate_() {
  return Utilities.formatDate(new Date(), BCM_CONFIG.TIMEZONE, 'yyyy-MM-dd');
}

function nextId_(prefix) {
  const props = PropertiesService.getScriptProperties();
  const raw = props.getProperty(BCM_CONFIG.PROP_COUNTERS);
  const counters = raw ? JSON.parse(raw) : {};
  const next = Number(counters[prefix] || 0) + 1;
  counters[prefix] = next;
  props.setProperty(BCM_CONFIG.PROP_COUNTERS, JSON.stringify(counters));
  return prefix + '-' + String(next).padStart(5, '0');
}

function readTable_(sheetName) {
  const ss = getSpreadsheet_();
  const sh = ss.getSheetByName(sheetName);
  if (!sh) return [];
  const lastRow = sh.getLastRow();
  const headers = BCM_SCHEMAS[sheetName];
  if (lastRow <= 1) return [];
  const values = sh.getRange(2, 1, lastRow - 1, headers.length).getValues();
  return values
    .filter(function (row) { return String(row[0] || '') !== ''; })
    .map(function (row) {
      const obj = {};
      headers.forEach(function (h, i) { obj[h] = row[i]; });
      return obj;
    });
}

function appendRow_(sheetName, record) {
  const ss = getSpreadsheet_();
  const sh = ss.getSheetByName(sheetName);
  const headers = BCM_SCHEMAS[sheetName];
  const ts = nowIso_();
  if (!record.created_at) record.created_at = ts;
  if (!record.updated_at) record.updated_at = ts;
  if (!record.status) record.status = 'Aktif';
  const row = headers.map(function (h) {
    return record[h] !== undefined && record[h] !== null ? record[h] : '';
  });
  sh.appendRow(row);
  return record;
}

function updateRowById_(sheetName, id, patch) {
  const ss = getSpreadsheet_();
  const sh = ss.getSheetByName(sheetName);
  const headers = BCM_SCHEMAS[sheetName];
  const lastRow = sh.getLastRow();
  if (lastRow <= 1) return null;
  const ids = sh.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) {
      const rowNum = i + 2;
      const current = sh.getRange(rowNum, 1, 1, headers.length).getValues()[0];
      const obj = {};
      headers.forEach(function (h, idx) {
        obj[h] = patch[h] !== undefined ? patch[h] : current[idx];
      });
      obj.updated_at = nowIso_();
      sh.getRange(rowNum, 1, 1, headers.length).setValues([
        headers.map(function (h) { return obj[h]; }),
      ]);
      return obj;
    }
  }
  return null;
}

function deleteRowById_(sheetName, id) {
  const ss = getSpreadsheet_();
  const sh = ss.getSheetByName(sheetName);
  const lastRow = sh.getLastRow();
  if (lastRow <= 1) return false;
  const ids = sh.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) {
      sh.deleteRow(i + 2);
      return true;
    }
  }
  return false;
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

/* =================== SETUP & INITIALIZE =================== */
function setupDatabase() {
  return withLock_(function () {
    const ss = getSpreadsheet_();
    Object.keys(BCM_SCHEMAS).forEach(function (name) {
      let sh = ss.getSheetByName(name);
      const headers = BCM_SCHEMAS[name];
      if (!sh) {
        sh = ss.insertSheet(name);
      }
      if (sh.getLastRow() === 0) {
        sh.getRange(1, 1, 1, headers.length).setValues([headers]);
        sh.getRange(1, 1, 1, headers.length)
          .setBackground('#E60073')
          .setFontColor('#FFFFFF')
          .setFontWeight('bold');
        sh.setFrozenRows(1);
      }
    });

    if (readTable_('Roles').length === 0) {
      const roles = [
        ['SUPER_ADMIN', 'Super Admin / Owner', 'Akses penuh sistem', ['dashboard','pos','bookings','transactions','inventory','services','employees','customers','wedding','finance','expenses','reports','promo_cms','settings']],
        ['ADMIN', 'Admin', 'Operasional salon, WO, CMS', ['dashboard','pos','bookings','transactions','inventory','services','employees','customers','wedding','expenses','reports','promo_cms']],
        ['KASIR', 'Kasir', 'POS, booking & pelanggan', ['dashboard','pos','bookings','transactions','customers']],
        ['MANAGER_SALON', 'Manager Salon', 'Operasional salon & laporan', ['dashboard','pos','bookings','transactions','inventory','services','employees','customers','reports']],
        ['TERAPIS', 'Terapis / Beautician', 'Jadwal layanan pribadi', ['dashboard','bookings','services']],
        ['HAIRSTYLIST', 'Hairstylist', 'Jadwal styling rambut', ['dashboard','bookings','services']],
        ['MUA', 'Makeup Artist (MUA)', 'Bridal makeup & wedding', ['dashboard','bookings','wedding','services']],
        ['WEDDING_ORGANIZER', 'Wedding Organizer', 'Manajemen proyek WO', ['dashboard','wedding','customers','bookings','expenses','reports']],
        ['CREW', 'Staff / Crew', 'Tugas event wedding', ['dashboard','wedding']],
        ['PELANGGAN', 'Pelanggan', 'Booking online', ['bookings']],
      ];
      roles.forEach(function (r) {
        appendRow_('Roles', {
          id: r[0],
          name: r[1],
          description: r[2],
          permissions_json: JSON.stringify(r[3]),
          status: 'Aktif',
        });
      });
    }

    if (readTable_('Accounts').length === 0) {
      const coa = [
        ['1101', 'Kas', 'ASET', 'DEBIT'],
        ['1102', 'Bank & QRIS', 'ASET', 'DEBIT'],
        ['1103', 'Piutang Usaha Wedding', 'ASET', 'DEBIT'],
        ['1104', 'Persediaan Produk Salon', 'ASET', 'DEBIT'],
        ['2101', 'Utang Usaha & Vendor', 'LIABILITAS', 'KREDIT'],
        ['2102', 'Pendapatan Diterima di Muka', 'LIABILITAS', 'KREDIT'],
        ['3101', 'Modal Pemilik', 'EKUITAS', 'KREDIT'],
        ['3102', 'Laba Ditahan', 'EKUITAS', 'KREDIT'],
        ['4101', 'Pendapatan Layanan Salon', 'PENDAPATAN', 'KREDIT'],
        ['4102', 'Pendapatan Penjualan Produk', 'PENDAPATAN', 'KREDIT'],
        ['4103', 'Pendapatan Wedding Organizer', 'PENDAPATAN', 'KREDIT'],
        ['4109', 'Pendapatan Lainnya', 'PENDAPATAN', 'KREDIT'],
        ['5101', 'Beban HPP Produk', 'BEBAN', 'DEBIT'],
        ['5102', 'Beban Gaji Karyawan', 'BEBAN', 'DEBIT'],
        ['5103', 'Beban Komisi Terapis', 'BEBAN', 'DEBIT'],
        ['5104', 'Beban Vendor Wedding', 'BEBAN', 'DEBIT'],
        ['5105', 'Beban Operasional & Utilitas', 'BEBAN', 'DEBIT'],
        ['5106', 'Beban Sewa', 'BEBAN', 'DEBIT'],
        ['5107', 'Beban Transportasi', 'BEBAN', 'DEBIT'],
      ];
      coa.forEach(function (a) {
        appendRow_('Accounts', { id: a[0], code: a[0], name: a[1], type: a[2], normal_balance: a[3], status: 'Aktif' });
      });
    }

    if (readTable_('Cash_Bank').length === 0) {
      appendRow_('Cash_Bank', { id: 'ACC-KAS', name: 'Kas Operasional', type: 'KAS', account_number: 'KAS-UTAMA', holder_name: 'Beauty Care Me', balance: 0, status: 'Aktif' });
      appendRow_('Cash_Bank', { id: 'ACC-BCA', name: 'Bank BCA Bisnis', type: 'BANK', account_number: '8820-7745-0012', holder_name: 'Beauty Care Me', balance: 0, status: 'Aktif' });
      appendRow_('Cash_Bank', { id: 'ACC-QRIS', name: 'Merchant QRIS', type: 'BANK', account_number: 'QRIS-BCM-01', holder_name: 'Beauty Care Me', balance: 0, status: 'Aktif' });
    }

    if (readTable_('Settings').length === 0) {
      const defaults = {
        company_name: 'Beauty Care Me',
        tagline: 'Beauty Salon & Wedding Organizer',
        hero_headline: 'Cantik, Sehat & Percaya Diri',
        hero_subheadline: 'Perawatan Terbaik dan Wedding Service Profesional',
        about_text: 'Beauty Care Me menggabungkan layanan salon kecantikan dan wedding organizer profesional dalam satu platform terintegrasi.',
        address: 'Jl. Melati Indah No. 18, Kemang, Jakarta Selatan',
        whatsapp: '6281234567890',
        email: 'halo@beautycareme.id',
        instagram: '@beautycareme.id',
        opening_hours: 'Selasa - Minggu, 09:00 - 20:00 WIB',
        bank_name: 'BCA',
        bank_account: '8820-7745-0012',
        bank_holder: 'Beauty Care Me',
        tax_percent: '0',
        default_commission_percent: '12',
        invoice_prefix: 'TRX',
        booking_prefix: 'BKG',
        wedding_prefix: 'WED',
        receipt_footer: 'Terima kasih telah berkunjung ke Beauty Care Me.',
        loyalty_point_rate: '10000',
      };
      Object.keys(defaults).forEach(function (k) {
        appendRow_('Settings', { id: 'SET-' + k.toUpperCase(), key: k, value: defaults[k], status: 'Aktif' });
      });
    }

    if (readTable_('Service_Categories').length === 0) {
      ['Facial Treatment','Skin Care','Hair Treatment','Hair Styling','Hair Coloring','Manicure','Pedicure','Body Spa','Massage','Eyelash Extension','Eyebrow Treatment','Make Up','Bridal Make Up','Paket Perawatan']
        .forEach(function (cat, idx) {
          appendRow_('Service_Categories', { id: 'CAT-' + (idx + 1), name: cat, description: cat, status: 'Aktif' });
        });
    }

    if (readTable_('Product_Categories').length === 0) {
      ['Skincare & Serum','Hair Care','Nail & Spa','Bridal & Makeup','Retail Pelanggan']
        .forEach(function (cat, idx) {
          appendRow_('Product_Categories', { id: 'PCAT-' + (idx + 1), name: cat, status: 'Aktif' });
        });
    }

    return { ok: true, spreadsheetUrl: ss.getUrl(), tables: Object.keys(BCM_SCHEMAS).length };
  });
}

function initializeApp() {
  const ss = getSpreadsheet_();
  if (!ss.getSheetByName('Settings') || readTable_('Roles').length === 0) {
    setupDatabase();
  }
  return { ok: true, hasAdmin: readTable_('Users').some(function (u) { return u.role_id === 'SUPER_ADMIN'; }) };
}

/* =================== SECURITY & AUTH =================== */
function hashPassword_(password, salt) {
  const s = salt || Utilities.getUuid().replace(/-/g, '');
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s + ':' + password);
  const hash = bytes.map(function (b) {
    const v = b < 0 ? b + 256 : b;
    return (v < 16 ? '0' : '') + v.toString(16);
  }).join('');
  return { hash: hash, salt: s };
}

function createFirstAdmin(username, password, fullName, email) {
  return withLock_(function () {
    const users = readTable_('Users');
    if (users.some(function (u) { return u.role_id === 'SUPER_ADMIN'; })) {
      throw new Error('Akun Super Admin sudah ada.');
    }
    if (!username || String(password || '').length < 6) {
      throw new Error('Username dan password minimal 6 karakter wajib diisi.');
    }
    const creds = hashPassword_(String(password));
    const user = appendRow_('Users', {
      id: nextId_('USR'),
      username: String(username).trim().toLowerCase(),
      password_hash: creds.hash,
      password_salt: creds.salt,
      full_name: fullName || 'Pemilik Beauty Care Me',
      email: email || '',
      phone: '',
      role_id: 'SUPER_ADMIN',
      employee_id: '',
      is_online: true,
      last_login: nowIso_(),
      status: 'Aktif',
    });
    logActivity_(user, 'CREATE_ADMIN', 'Auth', 'Membuat akun Super Admin pertama.');
    return { ok: true, id: user.id, username: user.username };
  });
}

function loginUser(username, password) {
  const cleanUser = String(username || '').trim().toLowerCase();
  const users = readTable_('Users');
  const user = users.find(function (u) { return String(u.username).toLowerCase() === cleanUser && u.status === 'Aktif'; });
  if (!user) throw new Error('Username atau password salah.');
  const check = hashPassword_(String(password || ''), String(user.password_salt));
  if (check.hash !== String(user.password_hash)) {
    throw new Error('Username atau password salah.');
  }
  const token = Utilities.getUuid() + '-' + Utilities.getUuid();
  CacheService.getScriptCache().put('SES_' + token, user.id, BCM_CONFIG.SESSION_TTL_SECONDS);
  updateRowById_('Users', user.id, { is_online: true, last_login: nowIso_() });
  logActivity_(user, 'LOGIN', 'Auth', 'Login berhasil.');
  const role = readTable_('Roles').find(function (r) { return r.id === user.role_id; });
  return {
    token: token,
    user: {
      id: user.id,
      username: user.username,
      full_name: user.full_name,
      email: user.email,
      role_id: user.role_id,
    },
    role: role ? { id: role.id, name: role.name, permissions: JSON.parse(role.permissions_json || '[]') } : null,
  };
}

function logoutUser(token) {
  const user = getCurrentUser(token);
  if (token) CacheService.getScriptCache().remove('SES_' + token);
  if (user) {
    updateRowById_('Users', user.id, { is_online: false });
    logActivity_(user, 'LOGOUT', 'Auth', 'Logout pengguna.');
  }
  return { ok: true };
}

function getCurrentUser(token) {
  if (!token) return null;
  const userId = CacheService.getScriptCache().get('SES_' + token);
  if (!userId) return null;
  const user = readTable_('Users').find(function (u) { return u.id === userId && u.status === 'Aktif'; });
  if (!user) return null;
  return { id: user.id, username: user.username, full_name: user.full_name, role_id: user.role_id, email: user.email };
}

function checkPermission(token, permission) {
  const user = getCurrentUser(token);
  if (!user) throw new Error('Sesi berakhir. Silakan login kembali.');
  if (user.role_id === 'SUPER_ADMIN') return user;
  const role = readTable_('Roles').find(function (r) { return r.id === user.role_id; });
  const perms = role ? JSON.parse(role.permissions_json || '[]') : [];
  if (perms.indexOf(permission) === -1) {
    throw new Error('Akses ditolak untuk izin: ' + permission);
  }
  return user;
}

function logActivity_(user, action, moduleName, details) {
  appendRow_('Activity_Logs', {
    id: nextId_('LOG'),
    user_id: user ? user.id : 'PUBLIC',
    user_name: user ? user.full_name : 'Pengunjung',
    role_id: user ? user.role_id : 'GUEST',
    action: action,
    module: moduleName,
    details: details,
    status: 'Tercatat',
  });
}

function pushNotification_(title, message, type) {
  appendRow_('Notifications', {
    id: nextId_('NTF'),
    title: title,
    message: message,
    type: type || 'SYSTEM',
    is_read: false,
    status: 'Aktif',
  });
}

/* =================== DOUBLE-ENTRY JOURNAL =================== */
function postJournal_(unit, refType, refId, description, lines, actorName, dateStr) {
  const accounts = readTable_('Accounts');
  let totalDebit = 0;
  let totalCredit = 0;
  const clean = lines.filter(function (l) { return Number(l.debit) > 0 || Number(l.credit) > 0; }).map(function (l) {
    const acct = accounts.find(function (a) { return String(a.code) === String(l.account_code); });
    const d = Math.round(Number(l.debit || 0));
    const c = Math.round(Number(l.credit || 0));
    totalDebit += d;
    totalCredit += c;
    return { account_code: l.account_code, account_name: acct ? acct.name : l.account_code, debit: d, credit: c };
  });
  if (Math.abs(totalDebit - totalCredit) > 1) {
    throw new Error('Jurnal tidak seimbang: Debit ' + totalDebit + ' != Kredit ' + totalCredit);
  }
  const jId = nextId_('JRN');
  const jDate = dateStr || todayDate_();
  appendRow_('Journal', {
    id: jId,
    journal_date: jDate,
    business_unit: unit,
    reference_type: refType,
    reference_id: refId,
    description: description,
    total_debit: totalDebit,
    total_credit: totalCredit,
    created_by: actorName || 'System',
    status: 'Posted',
  });
  clean.forEach(function (l) {
    appendRow_('Journal_Details', {
      id: nextId_('JRD'),
      journal_id: jId,
      journal_date: jDate,
      business_unit: unit,
      account_code: l.account_code,
      account_name: l.account_name,
      debit: l.debit,
      credit: l.credit,
      status: 'Posted',
    });
  });
  return jId;
}

/* =================== PUBLIC WEBSITE DATA =================== */
function getSettingsMap_() {
  const map = {};
  readTable_('Settings').forEach(function (r) { map[r.key] = r.value; });
  return map;
}

function getWebsiteData() {
  return {
    settings: getSettingsMap_(),
    services: readTable_('Services').filter(function (s) { return s.status === 'Aktif'; }),
    weddingPackages: readTable_('Wedding_Packages').filter(function (w) { return w.status === 'Aktif'; }),
    gallery: readTable_('Gallery').filter(function (g) { return g.status === 'Aktif'; }),
    testimonials: readTable_('Testimonials').filter(function (t) { return t.status === 'Aktif'; }),
    team: readTable_('Employees').filter(function (e) { return e.status === 'Aktif'; }),
    promotions: readTable_('Promotions').filter(function (p) { return p.status === 'Aktif'; }),
  };
}

function saveWebsiteContent(token, sheetName, payload) {
  const user = checkPermission(token, 'promo_cms');
  return withLock_(function () {
    const allowed = ['Promotions', 'Testimonials', 'Gallery'];
    if (allowed.indexOf(sheetName) === -1) throw new Error('Tabel konten tidak diizinkan.');
    const prefix = sheetName === 'Promotions' ? 'PRM' : sheetName === 'Testimonials' ? 'TST' : 'GAL';
    const rec = Object.assign({ id: nextId_(prefix), status: 'Aktif' }, payload);
    appendRow_(sheetName, rec);
    logActivity_(user, 'SAVE_CMS', 'Website', 'Menambah konten ' + sheetName);
    return rec;
  });
}

/* =================== DASHBOARD =================== */
function getDashboardData(token) {
  checkPermission(token, 'dashboard');
  const today = todayDate_();
  const trx = readTable_('Transactions').filter(function (t) { return t.status !== 'Dibatalkan'; });
  const todayTrx = trx.filter(function (t) { return String(t.created_at).slice(0, 10) === today; });
  const bookings = readTable_('Salon_Bookings');
  const products = readTable_('Products');
  const cashBank = readTable_('Cash_Bank');
  const pl = getProfitLoss(token, 'ALL', today.slice(0, 7) + '-01', today.slice(0, 7) + '-31');
  const weddings = readTable_('Wedding_Bookings').filter(function (w) { return w.status !== 'Dibatalkan'; });
  const kasBalance = cashBank.filter(function (c) { return c.type === 'KAS'; }).reduce(function (s, c) { return s + Number(c.balance || 0); }, 0);
  const bankBalance = cashBank.filter(function (c) { return c.type === 'BANK'; }).reduce(function (s, c) { return s + Number(c.balance || 0); }, 0);

  return {
    todaySales: todayTrx.reduce(function (s, t) { return s + Number(t.total_amount || 0); }, 0),
    todayTransactionsCount: todayTrx.length,
    pendingBookingsCount: bookings.filter(function (b) { return b.status === 'Menunggu konfirmasi'; }).length,
    todayBookings: bookings.filter(function (b) { return b.booking_date === today && b.status !== 'Dibatalkan'; }),
    lowStockProducts: products.filter(function (p) { return Number(p.stock) <= Number(p.min_stock); }),
    recentTransactions: trx.slice(-6).reverse(),
    totalCustomers: readTable_('Customers').length,
    monthlyRevenue: pl.totalRevenue,
    monthlyExpense: pl.totalExpenses,
    monthlyNetProfit: pl.netProfit,
    kasBalance: kasBalance,
    bankBalance: bankBalance,
    weddingTotalContracts: weddings.reduce(function (s, w) { return s + Number(w.contract_value || 0); }, 0),
    weddingPaid: weddings.reduce(function (s, w) { return s + Number(w.paid_amount || 0); }, 0),
    weddingReceivables: weddings.reduce(function (s, w) { return s + Math.max(0, Number(w.contract_value || 0) - Number(w.paid_amount || 0)); }, 0),
  };
}

/* =================== CUSTOMERS (CRM) =================== */
function getCustomers(token) {
  checkPermission(token, 'customers');
  return readTable_('Customers');
}

function saveCustomer(token, payload) {
  const user = checkPermission(token, 'customers');
  return withLock_(function () {
    const cleanPhone = String(payload.phone || '').replace(/[^\d]/g, '');
    const existing = readTable_('Customers').find(function (c) {
      return String(c.phone).replace(/[^\d]/g, '') === cleanPhone && cleanPhone.length >= 6;
    });
    if (existing) throw new Error('Nomor HP sudah terdaftar: ' + existing.id);
    const rec = appendRow_('Customers', Object.assign({
      id: nextId_('CUS'),
      member_tier: 'Reguler',
      loyalty_points: 0,
      total_spent: 0,
      visit_count: 0,
      source_unit: 'SALON',
      status: 'Aktif',
    }, payload));
    logActivity_(user, 'CREATE_CUSTOMER', 'CRM', 'Menambah pelanggan ' + rec.name);
    return rec;
  });
}

function updateCustomer(token, id, patch) {
  const user = checkPermission(token, 'customers');
  return withLock_(function () {
    const updated = updateRowById_('Customers', id, patch);
    if (!updated) throw new Error('Pelanggan tidak ditemukan.');
    logActivity_(user, 'UPDATE_CUSTOMER', 'CRM', 'Memperbarui pelanggan ' + id);
    return updated;
  });
}

function deleteCustomer(token, id) {
  const user = checkPermission(token, 'customers');
  return withLock_(function () {
    const ok = deleteRowById_('Customers', id);
    if (!ok) throw new Error('Pelanggan tidak ditemukan.');
    logActivity_(user, 'DELETE_CUSTOMER', 'CRM', 'Menghapus pelanggan ' + id);
    return { ok: true };
  });
}

/* =================== SERVICES & PRODUCTS =================== */
function getServices(token) {
  checkPermission(token, 'services');
  return readTable_('Services');
}

function saveService(token, payload) {
  const user = checkPermission(token, 'services');
  return withLock_(function () {
    if (payload.id) return updateRowById_('Services', payload.id, payload);
    const rec = appendRow_('Services', Object.assign({ id: nextId_('SAL'), status: 'Aktif' }, payload));
    logActivity_(user, 'SAVE_SERVICE', 'Layanan', 'Menyimpan layanan ' + rec.name);
    return rec;
  });
}

function getProducts(token) {
  checkPermission(token, 'inventory');
  return readTable_('Products');
}

function saveProduct(token, payload) {
  const user = checkPermission(token, 'inventory');
  return withLock_(function () {
    if (payload.id) return updateRowById_('Products', payload.id, payload);
    const id = nextId_('PRD');
    const rec = appendRow_('Products', Object.assign({ id: id, sku: payload.sku || id, stock: 0, min_stock: 5, status: 'Aktif' }, payload));
    logActivity_(user, 'SAVE_PRODUCT', 'Stok', 'Menyimpan produk ' + rec.name);
    return rec;
  });
}

function updateStock(token, productId, movementType, quantity, notes) {
  const user = checkPermission(token, 'inventory');
  return withLock_(function () {
    const prod = readTable_('Products').find(function (p) { return p.id === productId; });
    if (!prod) throw new Error('Produk tidak ditemukan.');
    const before = Number(prod.stock || 0);
    const qty = Number(quantity || 0);
    const after = movementType === 'ADJUST' ? Math.max(0, qty) : movementType === 'OUT' ? Math.max(0, before - Math.abs(qty)) : before + Math.abs(qty);
    updateRowById_('Products', productId, { stock: after });
    const mv = appendRow_('Stock_Movements', {
      id: nextId_('STK'),
      product_id: productId,
      product_name: prod.name,
      movement_type: movementType,
      quantity: after - before,
      before_stock: before,
      after_stock: after,
      reference_id: 'MANUAL',
      notes: notes || '',
      created_by: user.full_name,
      status: 'Tercatat',
    });
    if (after <= Number(prod.min_stock || 0)) {
      pushNotification_('Stok Menipis', prod.name + ' tersisa ' + after, 'STOCK');
    }
    return mv;
  });
}

/* =================== BOOKINGS =================== */
function createBooking(payload) {
  return withLock_(function () {
    const svc = readTable_('Services').find(function (s) { return s.id === payload.service_id; });
    if (!svc) throw new Error('Layanan tidak ditemukan.');
    const emp = readTable_('Employees').find(function (e) { return e.id === payload.employee_id; });
    const bookings = readTable_('Salon_Bookings');
    const conflict = bookings.find(function (b) {
      return b.booking_date === payload.booking_date && b.employee_id === payload.employee_id && b.start_time === payload.start_time && b.status !== 'Dibatalkan';
    });
    if (conflict) throw new Error('Jadwal terapis bentrok pada jam tersebut.');
    const id = nextId_('BKG');
    const rec = appendRow_('Salon_Bookings', {
      id: id,
      booking_number: 'BKG-' + String(payload.booking_date).replace(/-/g, '') + '-' + id.slice(-3),
      customer_id: payload.customer_id || '',
      customer_name: payload.customer_name,
      customer_phone: payload.customer_phone,
      service_id: svc.id,
      service_name: svc.name,
      employee_id: emp ? emp.id : '',
      employee_name: emp ? emp.name : '',
      booking_date: payload.booking_date,
      start_time: payload.start_time,
      end_time: payload.end_time || payload.start_time,
      duration_minutes: svc.duration_minutes,
      price: Number(svc.promo_price) > 0 ? Number(svc.promo_price) : Number(svc.normal_price),
      payment_method: payload.payment_method || 'Bayar di Salon',
      payment_proof_note: payload.payment_proof_note || '',
      source_wedding_id: payload.source_wedding_id || '',
      notes: payload.notes || '',
      status: 'Menunggu konfirmasi',
    });
    pushNotification_('Booking Baru', rec.customer_name + ' — ' + rec.service_name, 'BOOKING');
    return rec;
  });
}

function updateBookingStatus(token, bookingId, status) {
  const user = checkPermission(token, 'bookings');
  return withLock_(function () {
    const res = updateRowById_('Salon_Bookings', bookingId, { status: status });
    logActivity_(user, 'UPDATE_BOOKING', 'Booking', bookingId + ' -> ' + status);
    return res;
  });
}

/* =================== POS TRANSACTIONS =================== */
function createTransaction(token, payload) {
  const user = checkPermission(token, 'pos');
  return withLock_(function () {
    const items = payload.items || [];
    if (!items.length) throw new Error('Keranjang kosong.');
    const id = nextId_('TRX');
    const invoice = 'TRX-' + todayDate_().replace(/-/g, '') + '-' + id.slice(-3);
    let subtotal = 0;
    items.forEach(function (it) {
      subtotal += Number(it.unit_price) * Number(it.quantity) - Number(it.discount || 0);
    });
    const discount = Number(payload.discount_amount || 0);
    const taxAmt = Math.round(((subtotal - discount) * Number(payload.tax_percent || 0)) / 100);
    const total = Math.max(0, subtotal - discount + taxAmt + Number(payload.extra_fee || 0));
    const paid = Number(payload.paid_amount || total);
    const rec = appendRow_('Transactions', {
      id: id,
      invoice_number: invoice,
      business_unit: 'SALON',
      customer_id: payload.customer_id || '',
      customer_name: payload.customer_name || 'Walk-In',
      cashier_name: user.full_name,
      subtotal: subtotal,
      discount_amount: discount,
      voucher_code: payload.voucher_code || '',
      tax_percent: Number(payload.tax_percent || 0),
      tax_amount: taxAmt,
      extra_fee: Number(payload.extra_fee || 0),
      total_amount: total,
      paid_amount: paid,
      change_amount: Math.max(0, paid - total),
      payment_method: payload.payment_method || 'Tunai',
      payment_breakdown_json: JSON.stringify(payload.payment_breakdown || []),
      notes: payload.notes || '',
      void_reason: '',
      status: 'Lunas',
    });

    items.forEach(function (it) {
      appendRow_('Transaction_Details', {
        id: nextId_('TRD'),
        transaction_id: id,
        item_type: it.item_type,
        item_id: it.item_id,
        item_name: it.item_name,
        employee_id: it.employee_id || '',
        employee_name: it.employee_name || '',
        quantity: it.quantity,
        unit_price: it.unit_price,
        discount: it.discount || 0,
        subtotal: Number(it.unit_price) * Number(it.quantity) - Number(it.discount || 0),
        commission_rate: Number(it.commission_rate || 0),
        commission_amount: Number(it.commission_amount || 0),
        status: 'Aktif',
      });
      if (it.item_type === 'PRODUCT') {
        updateStock(token, it.item_id, 'OUT', it.quantity, 'Penjualan ' + invoice);
      }
    });

    const accId = payload.payment_method === 'Tunai' ? 'ACC-KAS' : payload.payment_method === 'QRIS' ? 'ACC-QRIS' : 'ACC-BCA';
    const acc = readTable_('Cash_Bank').find(function (a) { return a.id === accId; });
    if (acc) updateRowById_('Cash_Bank', acc.id, { balance: Number(acc.balance || 0) + total });

    postJournal_('SALON', 'TRANSACTION', id, 'Penjualan POS ' + invoice, [
      { account_code: payload.payment_method === 'Tunai' ? '1101' : '1102', debit: total, credit: 0 },
      { account_code: '4101', debit: 0, credit: total },
    ], user.full_name);
    logActivity_(user, 'CREATE_TRX', 'POS', 'Transaksi ' + invoice + ' Rp ' + total);
    return rec;
  });
}

function processPayment(token, referenceType, referenceId, amount, accountId, notes) {
  const user = checkPermission(token, 'pos');
  return withLock_(function () {
    const acc = readTable_('Cash_Bank').find(function (a) { return a.id === accountId; });
    if (!acc) throw new Error('Rekening tidak ditemukan.');
    updateRowById_('Cash_Bank', acc.id, { balance: Number(acc.balance || 0) + Number(amount) });
    const pay = appendRow_('Payments', {
      id: nextId_('PAY'),
      reference_type: referenceType,
      reference_id: referenceId,
      amount: Number(amount),
      method: acc.name,
      account_id: acc.id,
      notes: notes || '',
      created_by: user.full_name,
      status: 'Lunas',
    });
    return pay;
  });
}

function generateInvoice(token, transactionId) {
  checkPermission(token, 'transactions');
  const trx = readTable_('Transactions').find(function (t) { return t.id === transactionId; });
  if (!trx) throw new Error('Transaksi tidak ditemukan.');
  const details = readTable_('Transaction_Details').filter(function (d) { return d.transaction_id === transactionId; });
  return { transaction: trx, items: details, settings: getSettingsMap_() };
}

function getTransactionHistory(token) {
  checkPermission(token, 'transactions');
  return readTable_('Transactions').reverse();
}

/* =================== EMPLOYEES =================== */
function getEmployeeSchedule(token) {
  checkPermission(token, 'employees');
  return {
    employees: readTable_('Employees'),
    bookings: readTable_('Salon_Bookings').filter(function (b) { return b.status !== 'Dibatalkan'; }),
  };
}

function saveEmployee(token, payload) {
  const user = checkPermission(token, 'employees');
  return withLock_(function () {
    if (payload.id) return updateRowById_('Employees', payload.id, payload);
    const rec = appendRow_('Employees', Object.assign({ id: nextId_('EMP'), status: 'Aktif' }, payload));
    logActivity_(user, 'SAVE_EMPLOYEE', 'HR', 'Menyimpan karyawan ' + rec.name);
    return rec;
  });
}

/* =================== WEDDING ORGANIZER =================== */
function createWeddingBooking(payload) {
  return withLock_(function () {
    const pkg = readTable_('Wedding_Packages').find(function (p) { return p.id === payload.package_id; });
    if (!pkg) throw new Error('Paket wedding tidak ditemukan.');
    const id = nextId_('WED');
    const contract = Number(payload.contract_value || pkg.price);
    const rec = appendRow_('Wedding_Bookings', Object.assign({
      id: id,
      booking_number: 'WED-' + String(payload.event_date).replace(/-/g, '') + '-' + id.slice(-3),
      package_name: pkg.name,
      contract_value: contract,
      dp_required: Math.round(contract * 0.3),
      paid_amount: 0,
      budget_estimate: Math.round(contract * 0.7),
      status: 'Konsultasi',
    }, payload));
    pushNotification_('Booking Wedding Baru', rec.bride_name + ' & ' + rec.groom_name, 'WEDDING');
    return rec;
  });
}

function createWeddingProject(token, weddingBookingId) {
  const user = checkPermission(token, 'wedding');
  return withLock_(function () {
    const wb = readTable_('Wedding_Bookings').find(function (w) { return w.id === weddingBookingId; });
    if (!wb) throw new Error('Booking wedding tidak ditemukan.');
    const existing = readTable_('Wedding_Projects').find(function (p) { return p.wedding_booking_id === weddingBookingId; });
    if (existing) return existing;
    const prj = appendRow_('Wedding_Projects', {
      id: nextId_('PRJ'),
      wedding_booking_id: wb.id,
      project_name: wb.bride_name + ' & ' + wb.groom_name,
      event_date: wb.event_date,
      location: wb.event_location,
      coordinator_id: user.id,
      coordinator_name: user.full_name,
      contract_value: wb.contract_value,
      progress: 10,
      notes: wb.notes || '',
      status: 'Persiapan',
    });
    ['Konsultasi awal','Pemilihan paket','Survey lokasi','Pemilihan dekorasi','Fitting busana','Trial makeup','Final meeting','Persiapan hari H','Pelaksanaan pernikahan','Evaluasi akhir']
      .forEach(function (stage) {
        appendRow_('Wedding_Timeline', { id: nextId_('WTL'), project_id: prj.id, stage: stage, target_date: wb.event_date, notes: '', status: 'Belum' });
      });
    return prj;
  });
}

function saveWeddingTask(token, payload) {
  checkPermission(token, 'wedding');
  return withLock_(function () {
    if (payload.id) return updateRowById_('Wedding_Tasks', payload.id, payload);
    return appendRow_('Wedding_Tasks', Object.assign({ id: nextId_('WTS'), status: 'Belum', priority: 'Sedang' }, payload));
  });
}

function saveVendor(token, payload) {
  checkPermission(token, 'wedding');
  return withLock_(function () {
    if (payload.id) return updateRowById_('Vendors', payload.id, payload);
    return appendRow_('Vendors', Object.assign({ id: nextId_('VND'), status: 'Aktif' }, payload));
  });
}

function recordWeddingPayment(token, weddingBookingId, amount, accountId, notes) {
  const user = checkPermission(token, 'wedding');
  return withLock_(function () {
    const wb = readTable_('Wedding_Bookings').find(function (w) { return w.id === weddingBookingId; });
    if (!wb) throw new Error('Booking wedding tidak ditemukan.');
    const amt = Number(amount || 0);
    updateRowById_('Wedding_Bookings', wb.id, { paid_amount: Number(wb.paid_amount || 0) + amt, status: 'Booking dikonfirmasi' });
    processPayment(token, 'WEDDING', wb.id, amt, accountId || 'ACC-BCA', notes || 'Pembayaran Wedding');
    postJournal_('WEDDING', 'WEDDING_PAYMENT', wb.id, 'Pembayaran Wedding ' + wb.booking_number, [
      { account_code: '1102', debit: amt, credit: 0 },
      { account_code: '4103', debit: 0, credit: amt },
    ], user.full_name);
    createWeddingProject(token, wb.id);
    return { ok: true };
  });
}

function calculateWeddingProfit(token, projectId) {
  checkPermission(token, 'wedding');
  const prj = readTable_('Wedding_Projects').find(function (p) { return p.id === projectId; });
  if (!prj) throw new Error('Proyek tidak ditemukan.');
  const vendorCost = readTable_('Vendor_Bookings').filter(function (v) { return v.project_id === projectId; }).reduce(function (s, v) { return s + Number(v.cost || 0); }, 0);
  const expCost = readTable_('Wedding_Expenses').filter(function (e) { return e.project_id === projectId; }).reduce(function (s, e) { return s + Number(e.actual_amount || 0); }, 0);
  return { contractValue: Number(prj.contract_value), totalCost: vendorCost + expCost, estimatedProfit: Number(prj.contract_value) - (vendorCost + expCost) };
}

/* =================== FINANCE & REPORTS =================== */
function recordExpense(token, payload) {
  const user = checkPermission(token, 'expenses');
  return withLock_(function () {
    const amt = Number(payload.amount || 0);
    const acc = readTable_('Cash_Bank').find(function (a) { return a.id === payload.account_id; });
    if (!acc) throw new Error('Rekening tidak ditemukan.');
    updateRowById_('Cash_Bank', acc.id, { balance: Number(acc.balance || 0) - amt });
    const rec = appendRow_('Expenses', {
      id: nextId_('EXP'),
      business_unit: payload.business_unit || 'SALON',
      category: payload.category || 'Operasional',
      description: payload.description,
      amount: amt,
      account_id: acc.id,
      account_name: acc.name,
      expense_date: payload.expense_date || todayDate_(),
      reference_id: '',
      created_by: user.full_name,
      status: 'Dibayar',
    });
    postJournal_(rec.business_unit, 'EXPENSE', rec.id, rec.description, [
      { account_code: '5105', debit: amt, credit: 0 },
      { account_code: acc.type === 'KAS' ? '1101' : '1102', debit: 0, credit: amt },
    ], user.full_name, rec.expense_date);
    return rec;
  });
}

function getProfitLoss(token, unitFilter, startDate, endDate) {
  checkPermission(token, 'finance');
  const details = readTable_('Journal_Details').filter(function (d) {
    if (unitFilter && unitFilter !== 'ALL' && d.business_unit !== unitFilter) return false;
    if (startDate && String(d.journal_date) < startDate) return false;
    if (endDate && String(d.journal_date) > endDate) return false;
    return true;
  });
  let totalRevenue = 0;
  let totalExpenses = 0;
  details.forEach(function (d) {
    const code = String(d.account_code);
    if (code.startsWith('4')) totalRevenue += Number(d.credit || 0) - Number(d.debit || 0);
    if (code.startsWith('5')) totalExpenses += Number(d.debit || 0) - Number(d.credit || 0);
  });
  return { totalRevenue: totalRevenue, totalExpenses: totalExpenses, netProfit: totalRevenue - totalExpenses };
}

function getBalanceSheet(token) {
  checkPermission(token, 'finance');
  const accounts = readTable_('Cash_Bank');
  const kas = accounts.filter(function (a) { return a.type === 'KAS'; }).reduce(function (s, a) { return s + Number(a.balance || 0); }, 0);
  const bank = accounts.filter(function (a) { return a.type === 'BANK'; }).reduce(function (s, a) { return s + Number(a.balance || 0); }, 0);
  const persediaan = readTable_('Products').reduce(function (s, p) { return s + Number(p.stock || 0) * Number(p.buy_price || 0); }, 0);
  const piutangWedding = readTable_('Wedding_Bookings').filter(function (w) { return w.status !== 'Dibatalkan'; }).reduce(function (s, w) { return s + Math.max(0, Number(w.contract_value || 0) - Number(w.paid_amount || 0)); }, 0);
  const utangVendor = readTable_('Vendor_Bookings').reduce(function (s, v) { return s + Math.max(0, Number(v.cost || 0) - Number(v.paid_amount || 0)); }, 0);
  const totalAssets = kas + bank + persediaan + piutangWedding;
  return { kas: kas, bank: bank, persediaan: persediaan, piutangWedding: piutangWedding, totalAssets: totalAssets, utangVendor: utangVendor, totalEquity: totalAssets - utangVendor };
}

function getCashFlow(token) {
  checkPermission(token, 'finance');
  const pl = getProfitLoss(token, 'ALL');
  return { cashIn: pl.totalRevenue, cashOut: pl.totalExpenses, netCashFlow: pl.netProfit };
}

function getFinancialReport(token, unitFilter, startDate, endDate) {
  return {
    profitLoss: getProfitLoss(token, unitFilter, startDate, endDate),
    balanceSheet: getBalanceSheet(token),
    cashFlow: getCashFlow(token),
    journals: readTable_('Journal').reverse().slice(0, 100),
  };
}

function getStockReport(token) {
  checkPermission(token, 'reports');
  const products = readTable_('Products');
  return {
    products: products,
    lowStock: products.filter(function (p) { return Number(p.stock) <= Number(p.min_stock); }),
    totalValue: products.reduce(function (s, p) { return s + Number(p.stock || 0) * Number(p.buy_price || 0); }, 0),
  };
}

function getSalesReport(token) {
  checkPermission(token, 'reports');
  const trx = readTable_('Transactions').filter(function (t) { return t.status !== 'Dibatalkan'; });
  return {
    count: trx.length,
    totalSales: trx.reduce(function (s, t) { return s + Number(t.total_amount || 0); }, 0),
    transactions: trx.reverse().slice(0, 100),
  };
}

function getNotifications(token) {
  checkPermission(token, 'dashboard');
  return readTable_('Notifications').reverse().slice(0, 50);
}

function getSettings(token) {
  checkPermission(token, 'settings');
  return getSettingsMap_();
}

function saveSettings(token, map) {
  const user = checkPermission(token, 'settings');
  return withLock_(function () {
    Object.keys(map).forEach(function (k) {
      const existing = readTable_('Settings').find(function (s) { return s.key === k; });
      if (existing) updateRowById_('Settings', existing.id, { value: String(map[k]) });
      else appendRow_('Settings', { id: 'SET-' + k.toUpperCase(), key: k, value: String(map[k]), status: 'Aktif' });
    });
    logActivity_(user, 'SAVE_SETTINGS', 'Pengaturan', 'Memperbarui pengaturan sistem.');
    return { ok: true };
  });
}

/* =================== ISOLATED DEMO DATA SEED =================== */
function seedDemoData() {
  return withLock_(function () {
    initializeApp();
    if (readTable_('Services').length === 0) {
      appendRow_('Services', { id: nextId_('SAL'), name: 'Signature Glow Facial', category: 'Facial Treatment', description: 'Facial pencerahan & hidrasi.', normal_price: 275000, promo_price: 225000, duration_minutes: 75, commission_rate: 12, featured: true, status: 'Aktif' });
      appendRow_('Services', { id: nextId_('SAL'), name: 'Keratin Hair Spa Deluxe', category: 'Hair Treatment', description: 'Perawatan rambut lembut berkilau.', normal_price: 320000, promo_price: 270000, duration_minutes: 90, commission_rate: 12, featured: true, status: 'Aktif' });
      appendRow_('Services', { id: nextId_('SAL'), name: 'Bridal Make Up Akad & Resepsi', category: 'Bridal Make Up', description: 'Rias pengantin flawless.', normal_price: 4500000, promo_price: 3950000, duration_minutes: 180, commission_rate: 18, featured: true, status: 'Aktif' });
    }
    if (readTable_('Wedding_Packages').length === 0) {
      appendRow_('Wedding_Packages', { id: nextId_('WPK'), name: 'Wedding Gold Royal', category: 'Wedding Gold', price: 98000000, guest_count: 500, description: 'Paket lengkap dekorasi blush gold, catering, dokumentasi & bridal makeup.', featured: true, status: 'Aktif' });
    }
    if (readTable_('Employees').length === 0) {
      appendRow_('Employees', { id: nextId_('EMP'), name: 'Nadia Putri Rahma', position: 'Senior Makeup Artist', role_id: 'MUA', specialty: 'Bridal & Hijab Styling', phone: '081234567801', work_schedule: '09:00 - 18:00', day_off: 'Senin', commission_rate: 15, base_salary: 4500000, status: 'Aktif' });
    }
    return { ok: true, message: 'Data demo katalog berhasil ditambahkan.' };
  });
}
