import fs from 'fs';
import path from 'path';
import type {
  ActivityLogRecord,
  AttendanceRecord,
  CashBankAccount,
  CashDrawerMovementRecord,
  CashDrawerSessionRecord,
  CoaAccount,
  CommissionRecord,
  CustomerRecord,
  EmployeeRecord,
  ExpenseRecord,
  GalleryRecord,
  JournalRecord,
  NotificationRecord,
  ProductCategory,
  ProductRecord,
  PromotionRecord,
  RoleRecord,
  SalaryRecord,
  SalonBookingRecord,
  ServiceCategory,
  ServiceRecipeRecord,
  ServiceRecord,
  SettingsRecord,
  StockMovementRecord,
  SupplierRecord,
  TestimonialRecord,
  TransactionRecord,
  VendorBookingRecord,
  VendorRecord,
  WeddingBookingRecord,
  WeddingExpenseRecord,
  WeddingPackageRecord,
  WeddingProjectRecord,
  WeddingTaskRecord,
  WeddingTimelineRecord,
} from '../src/types';

export interface StoredUserRecord {
  id: string;
  username: string;
  password_hash: string;
  password_salt: string;
  full_name: string;
  email: string;
  phone: string;
  role_id: RoleRecord['id'];
  employee_id: string;
  is_online: boolean;
  last_login: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface DatabaseState {
  counters: Record<string, number>;
  Users: StoredUserRecord[];
  Roles: RoleRecord[];
  Customers: CustomerRecord[];
  Employees: EmployeeRecord[];
  Services: ServiceRecord[];
  Service_Categories: ServiceCategory[];
  Products: ProductRecord[];
  Product_Categories: ProductCategory[];
  Suppliers: SupplierRecord[];
  Stock_In: Record<string, unknown>[];
  Stock_Out: Record<string, unknown>[];
  Stock_Movements: StockMovementRecord[];
  Service_Recipes: ServiceRecipeRecord[];
  Salon_Bookings: SalonBookingRecord[];
  Transactions: TransactionRecord[];
  Transaction_Details: Record<string, unknown>[];
  Payments: Record<string, unknown>[];
  Cash_Drawers: CashDrawerSessionRecord[];
  Cash_Drawer_Movements: CashDrawerMovementRecord[];
  Attendance: AttendanceRecord[];
  Employee_Commissions: CommissionRecord[];
  Salaries: SalaryRecord[];
  Wedding_Packages: WeddingPackageRecord[];
  Wedding_Bookings: WeddingBookingRecord[];
  Wedding_Projects: WeddingProjectRecord[];
  Wedding_Timeline: WeddingTimelineRecord[];
  Wedding_Tasks: WeddingTaskRecord[];
  Vendors: VendorRecord[];
  Vendor_Bookings: VendorBookingRecord[];
  Wedding_Budget: Record<string, unknown>[];
  Wedding_Expenses: WeddingExpenseRecord[];
  Expenses: ExpenseRecord[];
  Cash_Bank: CashBankAccount[];
  Accounts: CoaAccount[];
  Journal: JournalRecord[];
  Journal_Details: Record<string, unknown>[];
  Promotions: PromotionRecord[];
  Testimonials: TestimonialRecord[];
  Gallery: GalleryRecord[];
  Notifications: NotificationRecord[];
  Settings: SettingsRecord;
  Activity_Logs: ActivityLogRecord[];
  Gas_Lock?: {
    hash: string;
    salt: string;
    updated_at: string;
    updated_by: string;
  };
}

export const ALL_PERMISSIONS = [
  'dashboard',
  'pos',
  'bookings',
  'transactions',
  'inventory',
  'services',
  'employees',
  'customers',
  'wedding',
  'finance',
  'expenses',
  'reports',
  'promo_cms',
  'settings',
];

export function nowIso(): string {
  return new Date().toISOString();
}

export function todayJakarta(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function nextId(db: DatabaseState, prefix: string): string {
  const current = (db.counters[prefix] || 0) + 1;
  db.counters[prefix] = current;
  return `${prefix}-${String(current).padStart(5, '0')}`;
}

const DB_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DB_DIR, 'beauty_care_me_db.json');

function buildInitialDb(): DatabaseState {
  const now = nowIso();
  return {
    counters: {
      USR: 0,
      CUS: 0,
      EMP: 6,
      SAL: 10,
      PRD: 8,
      SUP: 3,
      RCP: 6,
      BKG: 0,
      TRX: 0,
      PAY: 0,
      ATT: 0,
      COM: 0,
      SLR: 0,
      WPK: 4,
      WED: 0,
      PRJ: 0,
      WTL: 0,
      WTS: 0,
      VND: 6,
      VNB: 0,
      WEX: 0,
      EXP: 0,
      JRN: 0,
      PRM: 3,
      TST: 4,
      GAL: 6,
      NTF: 1,
      LOG: 0,
      STK: 0,
    },
    Users: [],
    Roles: [
      {
        id: 'SUPER_ADMIN',
        name: 'Super Admin / Owner',
        description: 'Akses penuh ke seluruh modul, keuangan, pengaturan, dan hak akses.',
        permissions: [...ALL_PERMISSIONS],
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'ADMIN',
        name: 'Admin',
        description: 'Kelola operasional salon, wedding organizer, pelanggan, dan website.',
        permissions: ['dashboard', 'pos', 'bookings', 'transactions', 'inventory', 'services', 'employees', 'customers', 'wedding', 'expenses', 'reports', 'promo_cms'],
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'KASIR',
        name: 'Kasir',
        description: 'Transaksi POS, booking salon, pelanggan, dan cetak struk.',
        permissions: ['dashboard', 'pos', 'bookings', 'transactions', 'customers'],
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'MANAGER_SALON',
        name: 'Manager Salon',
        description: 'Operasional harian salon, layanan, stok, karyawan, dan laporan.',
        permissions: ['dashboard', 'pos', 'bookings', 'transactions', 'inventory', 'services', 'employees', 'customers', 'reports'],
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'TERAPIS',
        name: 'Terapis / Beautician',
        description: 'Melihat jadwal layanan pribadi dan status booking.',
        permissions: ['dashboard', 'bookings', 'services'],
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'HAIRSTYLIST',
        name: 'Hairstylist',
        description: 'Melihat jadwal styling rambut dan riwayat layanan.',
        permissions: ['dashboard', 'bookings', 'services'],
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'MUA',
        name: 'Makeup Artist (MUA)',
        description: 'Mengelola jadwal bridal makeup salon dan proyek wedding.',
        permissions: ['dashboard', 'bookings', 'wedding', 'services'],
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'WEDDING_ORGANIZER',
        name: 'Wedding Organizer',
        description: 'Mengelola paket wedding, booking, proyek, timeline, vendor, dan anggaran.',
        permissions: ['dashboard', 'wedding', 'customers', 'bookings', 'expenses', 'reports'],
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'CREW',
        name: 'Staff / Crew',
        description: 'Melihat tugas event wedding dan absensi.',
        permissions: ['dashboard', 'wedding'],
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'PELANGGAN',
        name: 'Pelanggan',
        description: 'Akses booking online dan status layanan.',
        permissions: ['bookings'],
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
    ],
    Customers: [],
    Service_Categories: [
      { id: 'CAT-01', name: 'Facial Treatment', description: 'Perawatan wajah & glowing', status: 'Aktif' },
      { id: 'CAT-02', name: 'Skin Care', description: 'Perawatan kulit intensif', status: 'Aktif' },
      { id: 'CAT-03', name: 'Hair Treatment', description: 'Hair spa, creambath, keratin', status: 'Aktif' },
      { id: 'CAT-04', name: 'Hair Styling', description: 'Cutting, blow, styling', status: 'Aktif' },
      { id: 'CAT-05', name: 'Hair Coloring', description: 'Pewarnaan rambut premium', status: 'Aktif' },
      { id: 'CAT-06', name: 'Manicure', description: 'Perawatan kuku tangan & nail art', status: 'Aktif' },
      { id: 'CAT-07', name: 'Pedicure', description: 'Perawatan kuku kaki', status: 'Aktif' },
      { id: 'CAT-08', name: 'Body Spa', description: 'Lulur, masker tubuh, aromaterapi', status: 'Aktif' },
      { id: 'CAT-09', name: 'Massage', description: 'Pijat relaksasi tradisional', status: 'Aktif' },
      { id: 'CAT-10', name: 'Eyelash Extension', description: 'Sambung bulu mata natural/volume', status: 'Aktif' },
      { id: 'CAT-11', name: 'Eyebrow Treatment', description: 'Sulam/brow lamination & shaping', status: 'Aktif' },
      { id: 'CAT-12', name: 'Make Up', description: 'Makeup wisuda, pesta & lamaran', status: 'Aktif' },
      { id: 'CAT-13', name: 'Bridal Make Up', description: 'Rias pengantin akad & resepsi', status: 'Aktif' },
      { id: 'CAT-14', name: 'Paket Perawatan', description: 'Paket bundling hemat & prewedding', status: 'Aktif' },
    ],
    Services: [
      {
        id: 'SAL-00001',
        name: 'Signature Glow Facial',
        category: 'Facial Treatment',
        description: 'Pembersihan mendalam, ekstraksi lembut, serum vitamin C, dan masker soothing untuk kulit cerah bercahaya.',
        normal_price: 275000,
        promo_price: 225000,
        duration_minutes: 75,
        commission_rate: 12,
        photo_url: '/src/assets/images/salon_facial_treatment_1798012351982.jpg',
        featured: true,
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'SAL-00002',
        name: 'Keratin Hair Spa Deluxe',
        category: 'Hair Treatment',
        description: 'Perawatan intensif batang rambut rusak dan kering dengan steam aromaterapi dan serum keratin.',
        normal_price: 320000,
        promo_price: 270000,
        duration_minutes: 90,
        commission_rate: 12,
        photo_url: '/src/assets/images/salon_hair_spa_1798012352534.jpg',
        featured: true,
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'SAL-00003',
        name: 'Royal Rose Body Spa',
        category: 'Body Spa',
        description: 'Rangkaian pijat relaksasi, lulur kelopak mawar, dan masker tubuh untuk kulit halus serta rileks.',
        normal_price: 380000,
        promo_price: 340000,
        duration_minutes: 120,
        commission_rate: 15,
        photo_url: '/src/assets/images/gallery_manicure_spa_1798012352772.jpg',
        featured: true,
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'SAL-00004',
        name: 'Bridal Make Up Akad & Resepsi',
        category: 'Bridal Make Up',
        description: 'Rias pengantin flawless tahan lama lengkap dengan hijab styling/sanggul dan pemasangan melati segar.',
        normal_price: 4500000,
        promo_price: 3950000,
        duration_minutes: 180,
        commission_rate: 18,
        photo_url: '/src/assets/images/bridal_makeup_portrait_1798012352263.jpg',
        featured: true,
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'SAL-00005',
        name: 'Pastel Gel Manicure & Nail Art',
        category: 'Manicure',
        description: 'Perawatan kutikula, shaping kuku, aplikasi gel polish warna pastel, dan nail art minimalis elegan.',
        normal_price: 185000,
        promo_price: 155000,
        duration_minutes: 60,
        commission_rate: 10,
        photo_url: '/src/assets/images/gallery_manicure_spa_1798012352772.jpg',
        featured: true,
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'SAL-00006',
        name: 'Flawless Party & Graduation Makeup',
        category: 'Make Up',
        description: 'Rias wajah natural glam untuk acara wisuda, lamaran, maupun pesta dengan produk tahan seharian.',
        normal_price: 550000,
        promo_price: 475000,
        duration_minutes: 90,
        commission_rate: 15,
        photo_url: '/src/assets/images/bridal_makeup_portrait_1798012352263.jpg',
        featured: false,
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'SAL-00007',
        name: 'Eyelash Extension Natural Volume',
        category: 'Eyelash Extension',
        description: 'Pemasangan bulu mata sutra ringan dengan efek lentik natural dan tahan hingga 4 minggu.',
        normal_price: 295000,
        promo_price: 250000,
        duration_minutes: 90,
        commission_rate: 12,
        photo_url: '/src/assets/images/salon_facial_treatment_1798012351982.jpg',
        featured: false,
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'SAL-00008',
        name: 'Hydra Calm Skin Care Treatment',
        category: 'Skin Care',
        description: 'Hidrasi intensif untuk kulit sensitif dan dehidrasi dengan essence hyaluronic dan LED therapy.',
        normal_price: 350000,
        promo_price: 0,
        duration_minutes: 75,
        commission_rate: 12,
        photo_url: '/src/assets/images/salon_facial_treatment_1798012351982.jpg',
        featured: false,
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'SAL-00009',
        name: 'Silk Hair Coloring & Gloss',
        category: 'Hair Coloring',
        description: 'Pewarnaan rambut rendah amonia dengan hasil berkilau sehat dan tahan lama.',
        normal_price: 650000,
        promo_price: 575000,
        duration_minutes: 150,
        commission_rate: 12,
        photo_url: '/src/assets/images/salon_hair_spa_1798012352534.jpg',
        featured: false,
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'SAL-00010',
        name: 'Paket Prewedding Radiant Bride',
        category: 'Paket Perawatan',
        description: 'Kombinasi Signature Facial, Hair Spa, Body Spa, dan Trial Makeup untuk persiapan hari bahagia.',
        normal_price: 1650000,
        promo_price: 1350000,
        duration_minutes: 240,
        commission_rate: 15,
        photo_url: '/src/assets/images/bridal_makeup_portrait_1798012352263.jpg',
        featured: true,
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
    ],
    Employees: [
      {
        id: 'EMP-00001',
        name: 'Nadia Putri Rahma',
        photo_url: '/src/assets/images/bridal_makeup_portrait_1798012352263.jpg',
        position: 'Senior Makeup Artist',
        role_id: 'MUA',
        specialty: 'Bridal Flawless & Hijab Styling',
        phone: '081234567801',
        work_schedule: '09:00 - 18:00',
        day_off: 'Senin',
        commission_rate: 15,
        base_salary: 4500000,
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'EMP-00002',
        name: 'Siti Aulia Lestari',
        photo_url: '/src/assets/images/salon_facial_treatment_1798012351982.jpg',
        position: 'Lead Beautician & Therapist',
        role_id: 'TERAPIS',
        specialty: 'Facial Treatment & Body Spa',
        phone: '081234567802',
        work_schedule: '09:00 - 18:00',
        day_off: 'Selasa',
        commission_rate: 12,
        base_salary: 3500000,
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'EMP-00003',
        name: 'Rani Maharani',
        photo_url: '/src/assets/images/salon_hair_spa_1798012352534.jpg',
        position: 'Senior Hairstylist',
        role_id: 'HAIRSTYLIST',
        specialty: 'Keratin Spa, Cutting & Coloring',
        phone: '081234567803',
        work_schedule: '10:00 - 19:00',
        day_off: 'Rabu',
        commission_rate: 12,
        base_salary: 3800000,
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'EMP-00004',
        name: 'Dina Kusuma Wardani',
        photo_url: '/src/assets/images/wedding_decoration_hall_1798012353564.jpg',
        position: 'Wedding Project Manager',
        role_id: 'WEDDING_ORGANIZER',
        specialty: 'Konsep Acara & Koordinasi Vendor',
        phone: '081234567804',
        work_schedule: '09:00 - 18:00',
        day_off: 'Senin',
        commission_rate: 8,
        base_salary: 5000000,
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'EMP-00005',
        name: 'Fitri Handayani',
        photo_url: '/src/assets/images/gallery_manicure_spa_1798012352772.jpg',
        position: 'Nail & Lash Specialist',
        role_id: 'TERAPIS',
        specialty: 'Gel Manicure, Nail Art & Eyelash',
        phone: '081234567805',
        work_schedule: '10:00 - 19:00',
        day_off: 'Kamis',
        commission_rate: 10,
        base_salary: 3200000,
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'EMP-00006',
        name: 'Raka Pratama',
        photo_url: '/src/assets/images/wedding_decoration_hall_1798012353564.jpg',
        position: 'Field Coordinator',
        role_id: 'CREW',
        specialty: 'Stage, Rundown & Sound Supervision',
        phone: '081234567806',
        work_schedule: 'Fleksibel Event',
        day_off: 'Selasa',
        commission_rate: 5,
        base_salary: 3000000,
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
    ],
    Product_Categories: [
      { id: 'PCAT-01', name: 'Skincare & Serum', status: 'Aktif' },
      { id: 'PCAT-02', name: 'Hair Care', status: 'Aktif' },
      { id: 'PCAT-03', name: 'Nail & Spa', status: 'Aktif' },
      { id: 'PCAT-04', name: 'Bridal & Makeup', status: 'Aktif' },
      { id: 'PCAT-05', name: 'Retail Pelanggan', status: 'Aktif' },
    ],
    Suppliers: [
      {
        id: 'SUP-00001',
        name: 'PT Pesona Kosmetik Nusantara',
        phone: '0215551234',
        email: 'order@pesonakosmetik.co.id',
        address: 'Jakarta Selatan',
        notes: 'Supplier resmi skincare dan serum salon',
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'SUP-00002',
        name: 'CV Glamour Hair & Spa',
        phone: '0227788990',
        email: 'sales@glamourhair.co.id',
        address: 'Bandung',
        notes: 'Produk keratin, hair mask, dan essential oil',
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'SUP-00003',
        name: 'Aura Bridal Supply',
        phone: '081122334455',
        email: 'halo@aurabridal.id',
        address: 'Jakarta Pusat',
        notes: 'Kosmetik bridal profesional dan perlengkapan makeup',
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
    ],
    Products: [
      {
        id: 'PRD-00001',
        name: 'Vitamin C Glow Serum 30ml',
        sku: 'BCM-SKC-001',
        category: 'Skincare & Serum',
        supplier_id: 'SUP-00001',
        unit: 'botol',
        buy_price: 85000,
        sell_price: 165000,
        stock: 24,
        min_stock: 6,
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'PRD-00002',
        name: 'Soothing Rose Clay Mask 250g',
        sku: 'BCM-SKC-002',
        category: 'Skincare & Serum',
        supplier_id: 'SUP-00001',
        unit: 'jar',
        buy_price: 95000,
        sell_price: 175000,
        stock: 15,
        min_stock: 5,
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'PRD-00003',
        name: 'Keratin Repair Hair Mask 500ml',
        sku: 'BCM-HCR-001',
        category: 'Hair Care',
        supplier_id: 'SUP-00002',
        unit: 'jar',
        buy_price: 120000,
        sell_price: 225000,
        stock: 18,
        min_stock: 5,
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'PRD-00004',
        name: 'Argan Silk Hair Oil 60ml',
        sku: 'BCM-HCR-002',
        category: 'Retail Pelanggan',
        supplier_id: 'SUP-00002',
        unit: 'botol',
        buy_price: 68000,
        sell_price: 135000,
        stock: 20,
        min_stock: 5,
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'PRD-00005',
        name: 'Rose Essential Body Oil 200ml',
        sku: 'BCM-SPA-001',
        category: 'Nail & Spa',
        supplier_id: 'SUP-00002',
        unit: 'botol',
        buy_price: 75000,
        sell_price: 150000,
        stock: 14,
        min_stock: 4,
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'PRD-00006',
        name: 'Gel Polish Blush Collection',
        sku: 'BCM-NAL-001',
        category: 'Nail & Spa',
        supplier_id: 'SUP-00003',
        unit: 'botol',
        buy_price: 42000,
        sell_price: 89000,
        stock: 22,
        min_stock: 6,
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'PRD-00007',
        name: 'Bridal Setting Spray Pro',
        sku: 'BCM-BRD-001',
        category: 'Bridal & Makeup',
        supplier_id: 'SUP-00003',
        unit: 'botol',
        buy_price: 110000,
        sell_price: 195000,
        stock: 12,
        min_stock: 4,
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'PRD-00008',
        name: 'Hyaluronic Hydrating Mist',
        sku: 'BCM-RET-001',
        category: 'Retail Pelanggan',
        supplier_id: 'SUP-00001',
        unit: 'botol',
        buy_price: 55000,
        sell_price: 115000,
        stock: 19,
        min_stock: 5,
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
    ],
    Service_Recipes: [
      { id: 'RCP-00001', service_id: 'SAL-00001', product_id: 'PRD-00001', quantity: 1, status: 'Aktif' },
      { id: 'RCP-00002', service_id: 'SAL-00001', product_id: 'PRD-00002', quantity: 1, status: 'Aktif' },
      { id: 'RCP-00003', service_id: 'SAL-00002', product_id: 'PRD-00003', quantity: 1, status: 'Aktif' },
      { id: 'RCP-00004', service_id: 'SAL-00003', product_id: 'PRD-00005', quantity: 1, status: 'Aktif' },
      { id: 'RCP-00005', service_id: 'SAL-00004', product_id: 'PRD-00007', quantity: 1, status: 'Aktif' },
      { id: 'RCP-00006', service_id: 'SAL-00005', product_id: 'PRD-00006', quantity: 1, status: 'Aktif' },
    ],
    Stock_In: [],
    Stock_Out: [],
    Stock_Movements: [],
    Salon_Bookings: [],
    Transactions: [],
    Transaction_Details: [],
    Payments: [],
    Cash_Drawers: [],
    Cash_Drawer_Movements: [],
    Attendance: [],
    Employee_Commissions: [],
    Salaries: [],
    Wedding_Packages: [
      {
        id: 'WPK-00001',
        name: 'Wedding Intimate Blush',
        category: 'Wedding Intimate',
        price: 38000000,
        guest_count: 150,
        description: 'Paket pernikahan intim penuh kehangatan untuk akad dan syukuran bersama keluarga terdekat.',
        photo_url: '/src/assets/images/bridal_makeup_portrait_1798012352263.jpg',
        decoration: 'Pelaminan floral arch pastel & meja akad',
        catering: 'Buffet 150 pax + 2 stall favorit',
        documentation: '1 Fotografer, 1 Videografer, Album Eksklusif',
        makeup: 'Bridal Makeup Akad & Resepsi + 2 Orang Tua',
        attire: 'Busana Pengantin Sepasang + 2 Orang Tua',
        mc: 'MC Profesional Akad & Resepsi',
        entertainment: 'Acoustic Trio + Sound System',
        venue: 'Belum termasuk sewa gedung',
        bonus: 'Gratis Trial Makeup & Prewedding Facial',
        included_service_ids: ['SAL-00004', 'SAL-00001'],
        featured: true,
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'WPK-00002',
        name: 'Wedding Silver Elegance',
        category: 'Wedding Silver',
        price: 65000000,
        guest_count: 300,
        description: 'Paket lengkap elegan untuk resepsi 300 tamu dengan dekorasi modern dan tim WO penuh.',
        photo_url: '/src/assets/images/wedding_decoration_hall_1798012353564.jpg',
        decoration: 'Pelaminan modern 6m, fresh flowers, aisle & lighting',
        catering: 'Buffet 300 pax + 3 stall spesial',
        documentation: '2 Fotografer, 1 Videografer, Cinematic Highlight',
        makeup: 'Bridal Makeup Premium + 4 Orang Tua + 2 Bridesmaid',
        attire: 'Busana Pengantin 2 pasang + Orang Tua lengkap',
        mc: 'MC Profesional & Protokol Adat',
        entertainment: 'Band Akustik + Sound System 5000W',
        venue: 'Pendampingan survey venue',
        bonus: 'Paket Perawatan Prewedding Radiant Bride',
        included_service_ids: ['SAL-00004', 'SAL-00010'],
        featured: true,
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'WPK-00003',
        name: 'Wedding Gold Royal',
        category: 'Wedding Gold',
        price: 98000000,
        guest_count: 500,
        description: 'Paket favorit dengan tata dekorasi mewah bernuansa blush-ivory-gold dan koordinasi hari H menyeluruh.',
        photo_url: '/src/assets/images/wedding_decoration_hall_1798012353564.jpg',
        decoration: 'Pelaminan ballroom 8m, chandelier, tunnel bunga & photobooth',
        catering: 'Buffet 500 pax + 5 stall signature',
        documentation: '2 Fotografer, 2 Videografer, Same Day Edit & Drone',
        makeup: 'Master MUA Bridal + Retouch Resepsi + 6 Keluarga',
        attire: 'Kebaya & Jas Custom Perdana + Keluarga',
        mc: 'MC Senior Nasional/Adat',
        entertainment: 'Full Band + Saxophone + Sound System Ballroom',
        venue: 'Koordinasi penuh ballroom / hotel',
        bonus: 'Gratis Body Spa Couple + Nail Art Pengantin',
        included_service_ids: ['SAL-00004', 'SAL-00003', 'SAL-00005'],
        featured: true,
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'WPK-00004',
        name: 'Wedding Platinum Exclusive',
        category: 'Wedding Platinum',
        price: 145000000,
        guest_count: 800,
        description: 'Pengalaman pernikahan eksklusif all-in-one dengan kurasi vendor terbaik dan layanan bridal VIP.',
        photo_url: '/src/assets/images/wedding_decoration_hall_1798012353564.jpg',
        decoration: 'Grand Ballroom Bespoke Floral Arch & Full Draping',
        catering: 'Buffet 800 pax + 7 stall premium + dessert corner',
        documentation: 'Tim Lengkap Foto/Video Cinema + Photobooth Instant',
        makeup: 'Celebrity MUA + Touch-up Full Day + 10 Keluarga',
        attire: 'Luxury Bespoke Attire 3 Ganti + Keluarga VIP',
        mc: 'MC Selebriti/Senior + Stage Manager',
        entertainment: 'Mini Orchestra + Sound & Lighting Concert Grade',
        venue: 'Termasuk subsidi venue pilihan',
        bonus: 'Unlimited Treatment Salon H-30 + Honeymoon Voucher',
        included_service_ids: ['SAL-00004', 'SAL-00010', 'SAL-00003'],
        featured: true,
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
    ],
    Wedding_Bookings: [],
    Wedding_Projects: [],
    Wedding_Timeline: [],
    Wedding_Tasks: [],
    Vendors: [
      {
        id: 'VND-00001',
        name: 'Mahkota Catering Jakarta',
        category: 'Catering',
        contact_person: 'Hendra Wijaya',
        phone: '081311223344',
        address: 'Jakarta Selatan',
        base_price: 28000000,
        bank_account: 'BCA 8820123456',
        rating: 4.9,
        notes: 'Vendor catering langganan buffet & stall premium',
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'VND-00002',
        name: 'Fleurish Wedding Decor',
        category: 'Dekorasi',
        contact_person: 'Maya Puspita',
        phone: '081322334455',
        address: 'Jakarta Barat',
        base_price: 18000000,
        bank_account: 'Mandiri 1240098765',
        rating: 4.8,
        notes: 'Spesialis dekorasi blush, ivory, dan champagne gold',
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'VND-00003',
        name: 'Lumina Cinema Photo & Video',
        category: 'Fotografer',
        contact_person: 'Dimas Aditya',
        phone: '081333445566',
        address: 'Tangerang Selatan',
        base_price: 12000000,
        bank_account: 'BCA 7710987654',
        rating: 4.9,
        notes: 'Paket foto candid, same day edit, dan album mewah',
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'VND-00004',
        name: 'Harmony Sound & Acoustic',
        category: 'Sound System',
        contact_person: 'Budi Santoso',
        phone: '081344556677',
        address: 'Depok',
        base_price: 6500000,
        bank_account: 'BRI 012301009988',
        rating: 4.7,
        notes: 'Sound ballroom 5000W & band akustik',
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'VND-00005',
        name: 'Anggun Kebaya Atelier',
        category: 'Busana',
        contact_person: 'Larasati Dewi',
        phone: '081355667788',
        address: 'Jakarta Selatan',
        base_price: 9500000,
        bank_account: 'BCA 5540112233',
        rating: 4.9,
        notes: 'Sewa dan custom kebaya pengantin muslim & nasional',
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'VND-00006',
        name: 'Suara Elegan MC',
        category: 'MC',
        contact_person: 'Reza Fahlevi',
        phone: '081366778899',
        address: 'Jakarta Timur',
        base_price: 3500000,
        bank_account: 'Mandiri 1330044556',
        rating: 4.8,
        notes: 'MC bilingual dan akad adat',
        status: 'Aktif',
        created_at: now,
        updated_at: now,
      },
    ],
    Vendor_Bookings: [],
    Wedding_Budget: [],
    Wedding_Expenses: [],
    Expenses: [],
    Cash_Bank: [
      {
        id: 'ACC-KAS',
        name: 'Kas Operasional',
        type: 'KAS',
        account_number: 'KAS-UTAMA',
        holder_name: 'Beauty Care Me',
        balance: 0,
        status: 'Aktif',
        updated_at: now,
      },
      {
        id: 'ACC-BCA',
        name: 'Bank BCA Bisnis',
        type: 'BANK',
        account_number: '8820-7745-0012',
        holder_name: 'Beauty Care Me',
        balance: 0,
        status: 'Aktif',
        updated_at: now,
      },
      {
        id: 'ACC-QRIS',
        name: 'Merchant QRIS / E-Wallet',
        type: 'BANK',
        account_number: 'QRIS-BCM-01',
        holder_name: 'Beauty Care Me',
        balance: 0,
        status: 'Aktif',
        updated_at: now,
      },
    ],
    Accounts: [
      { code: '1101', name: 'Kas', type: 'ASET', normal_balance: 'DEBIT', status: 'Aktif' },
      { code: '1102', name: 'Bank & QRIS', type: 'ASET', normal_balance: 'DEBIT', status: 'Aktif' },
      { code: '1103', name: 'Piutang Usaha Wedding', type: 'ASET', normal_balance: 'DEBIT', status: 'Aktif' },
      { code: '1104', name: 'Persediaan Produk Salon', type: 'ASET', normal_balance: 'DEBIT', status: 'Aktif' },
      { code: '2101', name: 'Utang Usaha & Vendor', type: 'LIABILITAS', normal_balance: 'KREDIT', status: 'Aktif' },
      { code: '2102', name: 'Pendapatan Diterima di Muka (DP)', type: 'LIABILITAS', normal_balance: 'KREDIT', status: 'Aktif' },
      { code: '3101', name: 'Modal Pemilik', type: 'EKUITAS', normal_balance: 'KREDIT', status: 'Aktif' },
      { code: '3102', name: 'Laba Ditahan', type: 'EKUITAS', normal_balance: 'KREDIT', status: 'Aktif' },
      { code: '4101', name: 'Pendapatan Layanan Salon', type: 'PENDAPATAN', normal_balance: 'KREDIT', status: 'Aktif' },
      { code: '4102', name: 'Pendapatan Penjualan Produk', type: 'PENDAPATAN', normal_balance: 'KREDIT', status: 'Aktif' },
      { code: '4103', name: 'Pendapatan Wedding Organizer', type: 'PENDAPATAN', normal_balance: 'KREDIT', status: 'Aktif' },
      { code: '4109', name: 'Pendapatan Lainnya', type: 'PENDAPATAN', normal_balance: 'KREDIT', status: 'Aktif' },
      { code: '5101', name: 'Beban HPP Produk', type: 'BEBAN', normal_balance: 'DEBIT', status: 'Aktif' },
      { code: '5102', name: 'Beban Gaji Karyawan', type: 'BEBAN', normal_balance: 'DEBIT', status: 'Aktif' },
      { code: '5103', name: 'Beban Komisi Terapis', type: 'BEBAN', normal_balance: 'DEBIT', status: 'Aktif' },
      { code: '5104', name: 'Beban Vendor Wedding', type: 'BEBAN', normal_balance: 'DEBIT', status: 'Aktif' },
      { code: '5105', name: 'Beban Operasional & Utilitas', type: 'BEBAN', normal_balance: 'DEBIT', status: 'Aktif' },
      { code: '5106', name: 'Beban Sewa & Pemeliharaan', type: 'BEBAN', normal_balance: 'DEBIT', status: 'Aktif' },
      { code: '5107', name: 'Beban Transportasi', type: 'BEBAN', normal_balance: 'DEBIT', status: 'Aktif' },
    ],
    Journal: [],
    Journal_Details: [],
    Promotions: [
      {
        id: 'PRM-00001',
        code: 'GLOWNEW15',
        title: 'Promo Pelanggan Baru 15%',
        description: 'Potongan langsung 15% untuk kunjungan pertama perawatan wajah atau rambut di Beauty Care Me.',
        promo_type: 'Diskon Persen',
        business_unit: 'SALON',
        value: 15,
        min_spend: 200000,
        start_date: '2026-01-01',
        end_date: '2027-12-31',
        status: 'Aktif',
        created_at: now,
      },
      {
        id: 'PRM-00002',
        code: 'BRIDEGLOW',
        title: 'Bundling Salon & Wedding',
        description: 'Gratis paket Facial & Nail Art untuk setiap konfirmasi DP paket Wedding Gold atau Platinum.',
        promo_type: 'Bundling',
        business_unit: 'BOTH',
        value: 500000,
        min_spend: 50000000,
        start_date: '2026-01-01',
        end_date: '2027-12-31',
        status: 'Aktif',
        created_at: now,
      },
      {
        id: 'PRM-00003',
        code: 'CANTIK50',
        title: 'Voucher Hemat Rp 50.000',
        description: 'Potongan Rp 50.000 untuk transaksi perawatan salon minimal Rp 300.000.',
        promo_type: 'Diskon Nominal',
        business_unit: 'SALON',
        value: 50000,
        min_spend: 300000,
        start_date: '2026-01-01',
        end_date: '2027-12-31',
        status: 'Aktif',
        created_at: now,
      },
    ],
    Testimonials: [
      {
        id: 'TST-00001',
        customer_name: 'Nabila Azzahra',
        service_label: 'Bridal Make Up & Wedding Gold',
        rating: 5,
        comment: 'Dari perawatan prewedding di salon sampai hari resepsi diurus rapi satu tim. Riasan tahan dari pagi sampai malam tanpa cakey.',
        featured: true,
        status: 'Aktif',
        created_at: now,
      },
      {
        id: 'TST-00002',
        customer_name: 'Riska Amelia',
        service_label: 'Signature Glow Facial',
        rating: 5,
        comment: 'Ruangannya nyaman, wangi mawar lembut, dan terapisnya sangat telaten. Setelah satu kali treatment wajah langsung terasa lebih lembap.',
        featured: true,
        status: 'Aktif',
        created_at: now,
      },
      {
        id: 'TST-00003',
        customer_name: 'Dewi Kartika',
        service_label: 'Keratin Hair Spa Deluxe',
        rating: 5,
        comment: 'Rambut yang tadinya kering karena pewarnaan jadi halus berkilau lagi. Booking online juga cepat dan tidak perlu menunggu lama.',
        featured: true,
        status: 'Aktif',
        created_at: now,
      },
      {
        id: 'TST-00004',
        customer_name: 'Aisyah & Farhan',
        service_label: 'Wedding Intimate Blush',
        rating: 5,
        comment: 'Koordinasi timeline dan vendor sangat transparan. Anggaran kami terjaga rapi dan semua tamu memuji dekorasi serta pelayanan tim.',
        featured: true,
        status: 'Aktif',
        created_at: now,
      },
    ],
    Gallery: [
      {
        id: 'GAL-00001',
        title: 'Signature Facial Suite',
        category: 'Facial',
        image_url: '/src/assets/images/salon_facial_treatment_1798012351982.jpg',
        description: 'Ruang perawatan wajah privat dengan pencahayaan hangat dan produk aman bersertifikat.',
        status: 'Aktif',
        created_at: now,
      },
      {
        id: 'GAL-00002',
        title: 'Interior Hair Salon & Spa',
        category: 'Hair',
        image_url: '/src/assets/images/salon_hair_spa_1798012352534.jpg',
        description: 'Area styling bernuansa blush dan rose gold yang nyaman dan elegan.',
        status: 'Aktif',
        created_at: now,
      },
      {
        id: 'GAL-00003',
        title: 'Bridal Makeup Melati & Hijab',
        category: 'Bridal',
        image_url: '/src/assets/images/bridal_makeup_portrait_1798012352263.jpg',
        description: 'Rias pengantin muslim natural glam yang anggun untuk akad dan resepsi.',
        status: 'Aktif',
        created_at: now,
      },
      {
        id: 'GAL-00004',
        title: 'Dekorasi Ballroom Blush Gold',
        category: 'Wedding',
        image_url: '/src/assets/images/wedding_decoration_hall_1798012353564.jpg',
        description: 'Konsep resepsi floral arch bernuansa pastel pink, ivory, dan champagne gold.',
        status: 'Aktif',
        created_at: now,
      },
      {
        id: 'GAL-00005',
        title: 'Manicure & Aromatherapy Spa',
        category: 'Nail & Spa',
        image_url: '/src/assets/images/gallery_manicure_spa_1798012352772.jpg',
        description: 'Pilihan gel polish pastel dan essential oil mawar pilihan.',
        status: 'Aktif',
        created_at: now,
      },
      {
        id: 'GAL-00006',
        title: 'Perawatan Wajah Relaksasi',
        category: 'Salon',
        image_url: '/src/assets/images/hero_beauty_care_1798012350498.jpg',
        description: 'Pengalaman merawat diri yang tenang untuk kecantikan sehat dan percaya diri.',
        status: 'Aktif',
        created_at: now,
      },
    ],
    Notifications: [
      {
        id: 'NTF-00001',
        title: 'Selamat Datang di Beauty Care Me',
        message: 'Database 40 tabel terintegrasi siap digunakan. Silakan mulai transaksi atau jalankan Data Demo di menu Pengaturan.',
        type: 'SYSTEM',
        is_read: false,
        created_at: now,
      },
    ],
    Settings: {
      company_name: 'Beauty Care Me',
      tagline: 'Beauty Salon & Wedding Organizer',
      hero_headline: 'Cantik, Sehat & Percaya Diri',
      hero_subheadline: 'dengan Perawatan Terbaik dan Wedding Service Profesional di Beauty Care Me',
      about_text:
        'Beauty Care Me memadukan kehangatan salon kecantikan modern dan layanan Wedding Organizer profesional dalam satu atap. Setiap perawatan menggunakan produk aman bersertifikat oleh terapis serta MUA berpengalaman.',
      address: 'Jl. Melati Indah No. 18, Kemang, Jakarta Selatan',
      whatsapp: '6281234567890',
      email: 'halo@beautycareme.id',
      instagram: '@beautycareme.id',
      instagram_url: 'https://www.instagram.com/beautycareme.id',
      tiktok_url: 'https://www.tiktok.com/@beautycareme.id',
      facebook_url: 'https://www.facebook.com/beautycareme.id',
      youtube_url: '',
      threads_url: '',
      x_url: '',
      google_maps_url: '',
      opening_hours: 'Selasa – Minggu, 09:00 – 20:00 WIB',
      bank_name: 'BCA',
      bank_account: '8820-7745-0012',
      bank_holder: 'Beauty Care Me',
      tax_percent: 0,
      default_commission_percent: 12,
      invoice_prefix: 'TRX',
      booking_prefix: 'BKG',
      wedding_prefix: 'WED',
      receipt_footer: 'Terima kasih telah mempercayakan kecantikan & hari spesial Anda kepada Beauty Care Me.',
      loyalty_point_rate: 10000,
      logo_url: '',
      hero_image_url: '/src/assets/images/hero_beauty_care_1798012350498.jpg',
      updated_at: now,
    },
    Activity_Logs: [],
  };
}

let cachedDb: DatabaseState | null = null;

export function getDb(): DatabaseState {
  if (cachedDb) return cachedDb;
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as DatabaseState;
      if (parsed && Array.isArray(parsed.Roles) && parsed.Settings) {
        if (!Array.isArray(parsed.Cash_Drawers)) parsed.Cash_Drawers = [];
        if (!Array.isArray(parsed.Cash_Drawer_Movements)) parsed.Cash_Drawer_Movements = [];
        cachedDb = parsed;
        return cachedDb;
      }
    }
  } catch {
    // Fallback to clean initialized state if file is unreadable
  }
  cachedDb = buildInitialDb();
  saveDb();
  return cachedDb;
}

export function saveDb(): void {
  if (!cachedDb) return;
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  const tempPath = `${DB_FILE}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(cachedDb, null, 2), 'utf-8');
  fs.renameSync(tempPath, DB_FILE);
}

export function addActivityLog(
  db: DatabaseState,
  user: { id: string; full_name: string; role_id: string },
  action: string,
  module: string,
  details: string
): void {
  db.Activity_Logs.unshift({
    id: nextId(db, 'LOG'),
    user_id: user.id,
    user_name: user.full_name,
    role_id: user.role_id,
    action,
    module,
    details,
    created_at: nowIso(),
  });
  if (db.Activity_Logs.length > 500) {
    db.Activity_Logs = db.Activity_Logs.slice(0, 500);
  }
}

export function addNotification(
  db: DatabaseState,
  title: string,
  message: string,
  type: NotificationRecord['type']
): void {
  db.Notifications.unshift({
    id: nextId(db, 'NTF'),
    title,
    message,
    type,
    is_read: false,
    created_at: nowIso(),
  });
  if (db.Notifications.length > 100) {
    db.Notifications = db.Notifications.slice(0, 100);
  }
}

export function postJournalEntry(
  db: DatabaseState,
  params: {
    business_unit: 'SALON' | 'WEDDING' | 'UMUM';
    reference_type: string;
    reference_id: string;
    description: string;
    lines: { account_code: string; debit: number; credit: number }[];
    created_by: string;
    journal_date?: string;
  }
): JournalRecord {
  const cleanLines = params.lines
    .filter((l) => l.debit > 0 || l.credit > 0)
    .map((l) => {
      const acct = db.Accounts.find((a) => a.code === l.account_code);
      return {
        account_code: l.account_code,
        account_name: acct ? acct.name : l.account_code,
        debit: Math.round(l.debit),
        credit: Math.round(l.credit),
      };
    });

  const totalDebit = cleanLines.reduce((acc, l) => acc + l.debit, 0);
  const totalCredit = cleanLines.reduce((acc, l) => acc + l.credit, 0);
  if (Math.abs(totalDebit - totalCredit) > 1) {
    throw new Error(`Jurnal tidak seimbang: Debit ${totalDebit} != Kredit ${totalCredit}`);
  }

  const journal: JournalRecord = {
    id: nextId(db, 'JRN'),
    journal_date: params.journal_date || todayJakarta(),
    business_unit: params.business_unit,
    reference_type: params.reference_type,
    reference_id: params.reference_id,
    description: params.description,
    total_debit: totalDebit,
    total_credit: totalCredit,
    lines: cleanLines,
    created_by: params.created_by,
    status: 'Posted',
    created_at: nowIso(),
  };

  db.Journal.unshift(journal);
  cleanLines.forEach((line) => {
    db.Journal_Details.push({
      journal_id: journal.id,
      ...line,
      journal_date: journal.journal_date,
      business_unit: journal.business_unit,
    });
  });

  return journal;
}

export function resetOperationalData(): void {
  cachedDb = buildInitialDb();
  saveDb();
}

export function replaceDbState(nextDb: DatabaseState): void {
  cachedDb = nextDb;
  saveDb();
}

export function createPreRestoreSnapshot(): void {
  if (!cachedDb) return;
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  const snapPath = path.join(DB_DIR, 'beauty_care_me_db.pre-restore.json');
  fs.writeFileSync(snapPath, JSON.stringify(cachedDb, null, 2), 'utf-8');
}

