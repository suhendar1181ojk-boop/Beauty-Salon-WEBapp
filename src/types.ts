export type RoleId =
  | 'SUPER_ADMIN'
  | 'ADMIN'
  | 'KASIR'
  | 'MANAGER_SALON'
  | 'TERAPIS'
  | 'HAIRSTYLIST'
  | 'MUA'
  | 'WEDDING_ORGANIZER'
  | 'CREW'
  | 'PELANGGAN';

export interface RoleRecord {
  id: RoleId;
  name: string;
  description: string;
  permissions: string[];
  status: string;
  created_at: string;
  updated_at: string;
}

export interface UserRecord {
  id: string;
  username: string;
  full_name: string;
  email: string;
  phone: string;
  role_id: RoleId;
  employee_id: string;
  is_online: boolean;
  last_login: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface CustomerRecord {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  birth_date: string;
  member_tier: 'Reguler' | 'Silver' | 'Gold' | 'VIP';
  loyalty_points: number;
  total_spent: number;
  visit_count: number;
  preferences: string;
  notes: string;
  source_unit: 'SALON' | 'WEDDING' | 'BOTH';
  status: string;
  created_at: string;
  updated_at: string;
}

export interface EmployeeRecord {
  id: string;
  name: string;
  photo_url: string;
  position: string;
  role_id: RoleId;
  specialty: string;
  phone: string;
  work_schedule: string;
  day_off: string;
  commission_rate: number;
  base_salary: number;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface ServiceCategory {
  id: string;
  name: string;
  description: string;
  status: string;
}

export interface ServiceRecord {
  id: string;
  name: string;
  category: string;
  description: string;
  normal_price: number;
  promo_price: number;
  duration_minutes: number;
  commission_rate: number;
  photo_url: string;
  featured: boolean;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface ProductCategory {
  id: string;
  name: string;
  status: string;
}

export interface SupplierRecord {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface ProductRecord {
  id: string;
  name: string;
  sku: string;
  category: string;
  supplier_id: string;
  unit: string;
  buy_price: number;
  sell_price: number;
  stock: number;
  min_stock: number;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface ServiceRecipeRecord {
  id: string;
  service_id: string;
  product_id: string;
  quantity: number;
  status: string;
}

export interface StockMovementRecord {
  id: string;
  product_id: string;
  product_name: string;
  movement_type: 'IN' | 'OUT' | 'ADJUST' | 'BOM' | 'SALE';
  quantity: number;
  before_stock: number;
  after_stock: number;
  reference_id: string;
  notes: string;
  created_by: string;
  created_at: string;
}

export interface SalonBookingRecord {
  id: string;
  booking_number: string;
  customer_id: string;
  customer_name: string;
  customer_phone: string;
  service_id: string;
  service_name: string;
  employee_id: string;
  employee_name: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  price: number;
  payment_method: string;
  payment_proof_note: string;
  source_wedding_id: string;
  notes: string;
  status:
    | 'Menunggu konfirmasi'
    | 'Dikonfirmasi'
    | 'Menunggu pembayaran'
    | 'Sudah dibayar'
    | 'Sedang dilayani'
    | 'Selesai'
    | 'Dibatalkan';
  created_at: string;
  updated_at: string;
}

export interface TransactionItem {
  item_type: 'SERVICE' | 'PRODUCT' | 'WEDDING';
  item_id: string;
  item_name: string;
  employee_id?: string;
  employee_name?: string;
  quantity: number;
  unit_price: number;
  discount: number;
  subtotal: number;
  commission_rate: number;
  commission_amount: number;
}

export interface TransactionRecord {
  id: string;
  invoice_number: string;
  business_unit: 'SALON' | 'WEDDING' | 'BOTH';
  customer_id: string;
  customer_name: string;
  cashier_name: string;
  items: TransactionItem[];
  subtotal: number;
  discount_amount: number;
  voucher_code: string;
  tax_percent: number;
  tax_amount: number;
  extra_fee: number;
  total_amount: number;
  paid_amount: number;
  change_amount: number;
  payment_method: 'Tunai' | 'Transfer Bank' | 'QRIS' | 'Kombinasi';
  payment_breakdown: { method: string; amount: number }[];
  notes: string;
  void_reason: string;
  status: 'Lunas' | 'DP' | 'Dibatalkan';
  created_at: string;
  updated_at: string;
}

export interface CashDrawerDenomination {
  value: number;
  count: number;
}

export interface CashDrawerMovementRecord {
  id: string;
  drawer_id: string;
  type: 'OPENING' | 'SALE_CASH' | 'CASH_IN' | 'CASH_OUT' | 'VOID_REFUND' | 'OPEN_MANUAL' | 'CLOSING';
  amount: number;
  reference_id: string;
  expense_id?: string;
  reason: string;
  actor_name: string;
  created_at: string;
}

export interface CashDrawerSessionRecord {
  id: string;
  session_code: string;
  opened_by_id: string;
  opened_by_name: string;
  closed_by_id?: string;
  closed_by_name?: string;
  opening_cash: number;
  opening_denominations?: CashDrawerDenomination[];
  cash_sales: number;
  cash_in: number;
  cash_out: number;
  cash_refund: number;
  expected_cash: number;
  actual_cash?: number;
  closing_denominations?: CashDrawerDenomination[];
  variance?: number;
  deposit_amount?: number;
  deposit_notes?: string;
  opening_notes?: string;
  closing_notes?: string;
  manual_open_count: number;
  status: 'Buka' | 'Tutup';
  opened_at: string;
  closed_at?: string;
}

export interface AttendanceRecord {
  id: string;
  employee_id: string;
  employee_name: string;
  date: string;
  shift: string;
  check_in: string;
  check_out: string;
  status: 'Hadir' | 'Izin' | 'Sakit' | 'Libur' | 'Terlambat';
  notes: string;
  created_at: string;
}

export interface CommissionRecord {
  id: string;
  employee_id: string;
  employee_name: string;
  transaction_id: string;
  service_name: string;
  base_amount: number;
  rate: number;
  commission_amount: number;
  status: 'Terhitung' | 'Dibayar';
  created_at: string;
}

export interface SalaryCommissionItem {
  id: string;
  service_name: string;
  base_amount: number;
  rate: number;
  commission_amount: number;
  created_at: string;
}

export interface SalaryRecord {
  id: string;
  slip_number?: string;
  employee_id: string;
  employee_name: string;
  position?: string;
  division?: string;
  grade?: string;
  period: string;
  base_salary: number;
  allowance?: number;
  commission_total: number;
  bonus: number;
  bonus_notes?: string;
  deduction: number;
  deduction_notes?: string;
  net_salary: number;
  attendance_present?: number;
  attendance_permit?: number;
  commission_items?: SalaryCommissionItem[];
  account_id?: string;
  account_name?: string;
  expense_id?: string;
  notes?: string;
  status: 'Draft' | 'Dibayar';
  paid_at: string;
  created_at: string;
}

export interface WeddingPackageRecord {
  id: string;
  name: string;
  category: string;
  price: number;
  guest_count: number;
  description: string;
  photo_url: string;
  decoration: string;
  catering: string;
  documentation: string;
  makeup: string;
  attire: string;
  mc: string;
  entertainment: string;
  venue: string;
  bonus: string;
  included_service_ids: string[];
  featured: boolean;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface WeddingBookingRecord {
  id: string;
  booking_number: string;
  customer_id: string;
  groom_name: string;
  bride_name: string;
  phone: string;
  email: string;
  address: string;
  event_date: string;
  event_location: string;
  guest_count: number;
  package_id: string;
  package_name: string;
  contract_value: number;
  dp_required: number;
  paid_amount: number;
  budget_estimate: number;
  mua_id: string;
  mua_name: string;
  consultation_date: string;
  notes: string;
  proof_note: string;
  status:
    | 'Prospek'
    | 'Konsultasi'
    | 'Penawaran'
    | 'Menunggu DP'
    | 'Booking dikonfirmasi'
    | 'Persiapan'
    | 'Pelaksanaan'
    | 'Selesai'
    | 'Dibatalkan';
  created_at: string;
  updated_at: string;
}

export interface WeddingProjectRecord {
  id: string;
  wedding_booking_id: string;
  project_name: string;
  event_date: string;
  location: string;
  coordinator_id: string;
  coordinator_name: string;
  contract_value: number;
  progress: number;
  notes: string;
  status: 'Aktif' | 'Persiapan' | 'Pelaksanaan' | 'Selesai' | 'Dibatalkan';
  created_at: string;
  updated_at: string;
}

export interface WeddingTimelineRecord {
  id: string;
  project_id: string;
  stage: string;
  target_date: string;
  notes: string;
  status: 'Belum' | 'Proses' | 'Selesai';
  created_at: string;
}

export interface WeddingTaskRecord {
  id: string;
  project_id: string;
  title: string;
  assignee_id: string;
  assignee_name: string;
  deadline: string;
  priority: 'Tinggi' | 'Sedang' | 'Rendah';
  notes: string;
  status: 'Belum' | 'Proses' | 'Selesai';
  created_at: string;
  updated_at: string;
}

export interface VendorRecord {
  id: string;
  name: string;
  category: string;
  contact_person: string;
  phone: string;
  address: string;
  base_price: number;
  bank_account: string;
  rating: number;
  notes: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface VendorBookingRecord {
  id: string;
  project_id: string;
  vendor_id: string;
  vendor_name: string;
  category: string;
  event_date: string;
  cost: number;
  paid_amount: number;
  payment_status: 'Belum Bayar' | 'DP' | 'Lunas';
  notes: string;
  status: string;
  created_at: string;
}

export interface WeddingExpenseRecord {
  id: string;
  project_id: string;
  category: string;
  description: string;
  planned_amount: number;
  actual_amount: number;
  payment_account_id: string;
  expense_date: string;
  status: string;
  created_at: string;
}

export interface ExpenseRecord {
  id: string;
  business_unit: 'SALON' | 'WEDDING' | 'UMUM';
  category: string;
  description: string;
  amount: number;
  account_id: string;
  account_name: string;
  expense_date: string;
  reference_id: string;
  created_by: string;
  status: string;
  created_at: string;
}

export interface CashBankAccount {
  id: string;
  name: string;
  type: 'KAS' | 'BANK';
  account_number: string;
  holder_name: string;
  balance: number;
  status: string;
  updated_at: string;
}

export interface CoaAccount {
  code: string;
  name: string;
  type: 'ASET' | 'LIABILITAS' | 'EKUITAS' | 'PENDAPATAN' | 'BEBAN';
  normal_balance: 'DEBIT' | 'KREDIT';
  status: string;
}

export interface JournalRecord {
  id: string;
  journal_date: string;
  business_unit: 'SALON' | 'WEDDING' | 'UMUM';
  reference_type: string;
  reference_id: string;
  description: string;
  total_debit: number;
  total_credit: number;
  lines: { account_code: string; account_name: string; debit: number; credit: number }[];
  created_by: string;
  status: string;
  created_at: string;
}

export interface PromotionRecord {
  id: string;
  code: string;
  title: string;
  description: string;
  promo_type: 'Diskon Persen' | 'Diskon Nominal' | 'Bundling' | 'Member' | 'Referral';
  business_unit: 'SALON' | 'WEDDING' | 'BOTH';
  value: number;
  min_spend: number;
  start_date: string;
  end_date: string;
  status: string;
  created_at: string;
}

export interface TestimonialRecord {
  id: string;
  customer_name: string;
  service_label: string;
  photo_url?: string;
  rating: number;
  comment: string;
  featured: boolean;
  status: string;
  created_at: string;
}

export interface GalleryRecord {
  id: string;
  title: string;
  category: 'Salon' | 'Facial' | 'Hair' | 'Nail & Spa' | 'Bridal' | 'Wedding';
  image_url: string;
  description: string;
  status: string;
  created_at: string;
}

export interface NotificationRecord {
  id: string;
  title: string;
  message: string;
  type: 'BOOKING' | 'STOCK' | 'WEDDING' | 'FINANCE' | 'SYSTEM';
  is_read: boolean;
  created_at: string;
}

export interface ActivityLogRecord {
  id: string;
  user_id: string;
  user_name: string;
  role_id: string;
  action: string;
  module: string;
  details: string;
  created_at: string;
}

export interface SettingsRecord {
  company_name: string;
  tagline: string;
  hero_headline: string;
  hero_subheadline: string;
  about_text: string;
  address: string;
  whatsapp: string;
  email: string;
  instagram: string;
  instagram_url?: string;
  tiktok_url?: string;
  facebook_url?: string;
  youtube_url?: string;
  threads_url?: string;
  x_url?: string;
  google_maps_url?: string;
  opening_hours: string;
  bank_name: string;
  bank_account: string;
  bank_holder: string;
  tax_percent: number;
  default_commission_percent: number;
  invoice_prefix: string;
  booking_prefix: string;
  wedding_prefix: string;
  receipt_footer: string;
  loyalty_point_rate: number;
  logo_url?: string;
  hero_image_url: string;
  updated_at: string;
}

export interface PublicWebsiteData {
  settings: SettingsRecord;
  services: ServiceRecord[];
  serviceCategories: ServiceCategory[];
  weddingPackages: WeddingPackageRecord[];
  gallery: GalleryRecord[];
  testimonials: TestimonialRecord[];
  team: EmployeeRecord[];
  promotions: PromotionRecord[];
}
