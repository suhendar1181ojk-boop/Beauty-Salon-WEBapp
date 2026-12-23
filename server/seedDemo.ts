import {
  addActivityLog,
  addNotification,
  nextId,
  nowIso,
  postJournalEntry,
  todayJakarta,
  type DatabaseState,
} from './db';

function daysAgoIso(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

function daysAheadIso(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

export interface SeedDemoSummary {
  totalInputs: number;
  counts: {
    customers: number;
    stockMovements: number;
    bookings: number;
    transactions: number;
    attendance: number;
    salaries: number;
    expenses: number;
    weddingBookings: number;
    weddingProjects: number;
    vendorBookings: number;
    weddingExpenses: number;
    cmsAdditions: number;
    journals: number;
  };
}

/**
 * Populates 25 realistic, interconnected demo inputs spanning ALL modules:
 * 01. Modal Awal & Neraca Keuangan
 * 02-04. Pelanggan CRM (6 profil terpadu Salon/Wedding/Both)
 * 05-07. Mutasi Stok (Restock + jurnal persediaan, Stok Keluar, Alert Stok Menipis)
 * 08-12. Booking Online Salon (5 jadwal lintas status + 1 terintegrasi WO)
 * 13-18. Transaksi Kasir POS (6 transaksi: QRIS, Transfer, Tunai+Voucher, Kombinasi, Multi-item, Retail Produk)
 * 19. Absensi Karyawan Hari Ini (6 karyawan: 5 Hadir, 1 Izin)
 * 20. Penggajian & Komisi Karyawan (1 slip gaji terbayar + jurnal)
 * 21-23. Pengeluaran Operasional (Listrik/Air, Sewa/Kebersihan, Transportasi)
 * 24. Wedding Organizer Lengkap (2 booking, DP, 1 proyek, 10 timeline, 4 task, 3 vendor, realisasi biaya event)
 * 25. CMS Website, Promo, Testimoni, Galeri, Notifikasi & Log Aktivitas
 */
export function runSeedDemoData(
  db: DatabaseState,
  actor: { id: string; full_name: string; role_id: string }
): SeedDemoSummary {
  const now = nowIso();
  const today = todayJakarta();

  // Prevent duplicate full demo seeding
  if (db.Customers.length >= 4 && db.Wedding_Bookings.length >= 2) {
    throw new Error('Data demo lengkap sudah terisi. Reset operasional terlebih dahulu bila ingin mengisi ulang.');
  }

  const startJournals = db.Journal.length;
  const kasAcc = db.Cash_Bank.find((a) => a.id === 'ACC-KAS');
  const bcaAcc = db.Cash_Bank.find((a) => a.id === 'ACC-BCA');
  const qrisAcc = db.Cash_Bank.find((a) => a.id === 'ACC-QRIS');

  // Helper lookups with safe fallback
  const getSvc = (id: string) => db.Services.find((s) => s.id === id) || db.Services[0];
  const getEmp = (id: string) => db.Employees.find((e) => e.id === id) || db.Employees[0];
  const getProd = (id: string) => db.Products.find((p) => p.id === id) || db.Products[0];
  const getVendor = (id: string) => db.Vendors.find((v) => v.id === id) || db.Vendors[0];
  const getPkg = (id: string) => db.Wedding_Packages.find((p) => p.id === id) || db.Wedding_Packages[0];

  // ========= [INPUT 01] MODAL AWAL =========
  if (kasAcc) kasAcc.balance += 15000000;
  if (bcaAcc) bcaAcc.balance += 85000000;
  postJournalEntry(db, {
    business_unit: 'UMUM',
    reference_type: 'MODAL_AWAL',
    reference_id: 'CAP-00001',
    description: 'Setoran Modal Awal Salon & Wedding Organizer (Demo 25 Input)',
    lines: [
      { account_code: '1101', debit: 15000000, credit: 0 },
      { account_code: '1102', debit: 85000000, credit: 0 },
      { account_code: '3101', debit: 0, credit: 100000000 },
    ],
    created_by: actor.full_name,
    journal_date: daysAgoIso(15),
  });

  // ========= [INPUT 02-04] 6 PELANGGAN CRM TERPADU =========
  const customersSeed = [
    {
      name: 'Nabila Azzahra',
      phone: '081290001101',
      email: 'nabila.azzahra@email.com',
      address: 'Jl. Kemang Timur No. 22, Jakarta Selatan',
      birth_date: '1997-04-12',
      member_tier: 'VIP' as const,
      loyalty_points: 680,
      total_spent: 30750000,
      visit_count: 6,
      preferences: 'Facial soothing, makeup natural flawless',
      notes: 'Calon pengantin paket Wedding Gold Royal',
      source_unit: 'BOTH' as const,
    },
    {
      name: 'Riska Amelia',
      phone: '081290001102',
      email: 'riska.amelia@email.com',
      address: 'Jl. Tebet Barat No. 9, Jakarta Selatan',
      birth_date: '1995-12-25',
      member_tier: 'Gold' as const,
      loyalty_points: 245,
      total_spent: 2450000,
      visit_count: 5,
      preferences: 'Vitamin C Facial, aroma mawar',
      notes: 'Pelanggan loyal perawatan bulanan',
      source_unit: 'SALON' as const,
    },
    {
      name: 'Aisyah Permatasari',
      phone: '081290001103',
      email: 'aisyah.p@email.com',
      address: 'Jl. Bintaro Jaya Sektor 7, Tangerang Selatan',
      birth_date: '1998-08-19',
      member_tier: 'Silver' as const,
      loyalty_points: 220,
      total_spent: 15000000,
      visit_count: 2,
      preferences: 'Wedding Intimate tema blush pastel',
      notes: 'Menunggu DP tahap pertama',
      source_unit: 'WEDDING' as const,
    },
    {
      name: 'Dewi Kartika',
      phone: '081290001104',
      email: 'dewi.kartika@email.com',
      address: 'Jl. Pondok Indah Raya No. 45, Jakarta Selatan',
      birth_date: '1994-06-03',
      member_tier: 'Reguler' as const,
      loyalty_points: 95,
      total_spent: 950000,
      visit_count: 3,
      preferences: 'Hair spa keratin, blow wave',
      notes: 'Sensitif terhadap pewangi terlalu tajam',
      source_unit: 'SALON' as const,
    },
    {
      name: 'Citra Lestari',
      phone: '081290001105',
      email: 'citra.lestari@email.com',
      address: 'Jl. Senopati No. 12, Jakarta Selatan',
      birth_date: '1996-11-08',
      member_tier: 'Gold' as const,
      loyalty_points: 175,
      total_spent: 1750000,
      visit_count: 4,
      preferences: 'Body spa aromatherapy, manicure pastel',
      notes: 'Rekomendasi dari Riska Amelia',
      source_unit: 'SALON' as const,
    },
    {
      name: 'Maya Puspita',
      phone: '081290001106',
      email: 'maya.puspita@email.com',
      address: 'Jl. Dharmawangsa VIII No. 3, Jakarta Selatan',
      birth_date: '1993-02-14',
      member_tier: 'VIP' as const,
      loyalty_points: 510,
      total_spent: 5100000,
      visit_count: 7,
      preferences: 'Facial glowing & eyelash natural curl',
      notes: 'Minat paket anniversary & family makeup',
      source_unit: 'BOTH' as const,
    },
  ];

  const createdCustomers = customersSeed.map((c) => {
    const rec = { id: nextId(db, 'CUS'), ...c, status: 'Aktif', created_at: now, updated_at: now };
    db.Customers.push(rec);
    return rec;
  });
  const [c1, c2, c3, c4, c5, c6] = createdCustomers;

  // ========= [INPUT 05-07] MUTASI STOK (MASUK, KELUAR, ALERT MENIPIS) =========
  const pSerum = getProd('PRD-00001');
  if (pSerum) {
    const before = pSerum.stock;
    const qty = 12;
    const after = before + qty;
    const purchaseCost = qty * pSerum.buy_price;
    pSerum.stock = after;
    const stkIn = {
      id: nextId(db, 'STK'),
      product_id: pSerum.id,
      product_name: pSerum.name,
      movement_type: 'IN' as const,
      quantity: qty,
      before_stock: before,
      after_stock: after,
      reference_id: 'PO-DEMO-001',
      notes: 'Pembelian restock supplier demo',
      created_by: actor.full_name,
      created_at: `${daysAgoIso(5)}T09:00:00.000Z`,
    };
    db.Stock_Movements.unshift(stkIn);
    db.Stock_In.unshift(stkIn);
    if (bcaAcc) bcaAcc.balance -= purchaseCost;
    postJournalEntry(db, {
      business_unit: 'SALON',
      reference_type: 'STOCK_PURCHASE',
      reference_id: stkIn.id,
      description: `Restock ${qty} ${pSerum.unit} ${pSerum.name}`,
      lines: [
        { account_code: '1104', debit: purchaseCost, credit: 0 },
        { account_code: '1102', debit: 0, credit: purchaseCost },
      ],
      created_by: actor.full_name,
      journal_date: daysAgoIso(5),
    });
  }

  const pMask = getProd('PRD-00003');
  if (pMask) {
    const before = pMask.stock;
    const after = Math.max(0, before - 2);
    pMask.stock = after;
    const stkOut = {
      id: nextId(db, 'STK'),
      product_id: pMask.id,
      product_name: pMask.name,
      movement_type: 'OUT' as const,
      quantity: after - before,
      before_stock: before,
      after_stock: after,
      reference_id: 'USE-DEMO-002',
      notes: 'Pemakaian perawatan hair spa rutin',
      created_by: actor.full_name,
      created_at: `${daysAgoIso(2)}T14:20:00.000Z`,
    };
    db.Stock_Movements.unshift(stkOut);
    db.Stock_Out.unshift(stkOut);
  }

  const lowProd = getProd('PRD-00007');
  if (lowProd) {
    const before = lowProd.stock;
    lowProd.stock = Math.min(3, Math.max(1, lowProd.min_stock - 1));
    db.Stock_Movements.unshift({
      id: nextId(db, 'STK'),
      product_id: lowProd.id,
      product_name: lowProd.name,
      movement_type: 'BOM',
      quantity: lowProd.stock - before,
      before_stock: before,
      after_stock: lowProd.stock,
      reference_id: 'BOM-DEMO-003',
      notes: 'Pemakaian bridal makeup demo (stok menipis)',
      created_by: actor.full_name,
      created_at: now,
    });
  }

  // ========= [INPUT 08-12] 5 BOOKING ONLINE SALON =========
  const bookingSeeds = [
    {
      num: 'BKG-DEMO-001',
      customer: c2,
      svc: getSvc('SAL-00001'),
      emp: getEmp('EMP-00002'),
      date: today,
      start: '10:00',
      end: '11:15',
      dur: 75,
      method: 'QRIS',
      proof: 'QRIS terverifikasi',
      notes: 'Kulit sedikit kering di area pipi',
      status: 'Dikonfirmasi' as const,
    },
    {
      num: 'BKG-DEMO-002',
      customer: c4,
      svc: getSvc('SAL-00002'),
      emp: getEmp('EMP-00003'),
      date: today,
      start: '13:00',
      end: '14:30',
      dur: 90,
      method: 'Transfer Bank',
      proof: '',
      notes: 'Steam lembut suhu sedang',
      status: 'Menunggu konfirmasi' as const,
    },
    {
      num: 'BKG-DEMO-003',
      customer: c5,
      svc: getSvc('SAL-00003'),
      emp: getEmp('EMP-00002'),
      date: today,
      start: '14:00',
      end: '15:30',
      dur: 90,
      method: 'Tunai',
      proof: 'Bayar di kasir',
      notes: 'Aroma lavender & eucalyptus',
      status: 'Sedang dilayani' as const,
    },
    {
      num: 'BKG-DEMO-004',
      customer: c1,
      svc: getSvc('SAL-00005'),
      emp: getEmp('EMP-00005'),
      date: daysAheadIso(2),
      start: '11:00',
      end: '12:00',
      dur: 60,
      method: 'QRIS',
      proof: '',
      notes: 'Warna nude pink untuk sesi foto prewedding',
      status: 'Menunggu konfirmasi' as const,
    },
  ];
  bookingSeeds.forEach((b) => {
    db.Salon_Bookings.push({
      id: nextId(db, 'BKG'),
      booking_number: b.num,
      customer_id: b.customer.id,
      customer_name: b.customer.name,
      customer_phone: b.customer.phone,
      service_id: b.svc.id,
      service_name: b.svc.name,
      employee_id: b.emp.id,
      employee_name: b.emp.name,
      booking_date: b.date,
      start_time: b.start,
      end_time: b.end,
      duration_minutes: b.dur,
      price: b.svc.promo_price > 0 ? b.svc.promo_price : b.svc.normal_price,
      payment_method: b.method,
      payment_proof_note: b.proof,
      source_wedding_id: '',
      notes: b.notes,
      status: b.status,
      created_at: now,
      updated_at: now,
    });
  });

  // ========= [INPUT 13-18] 6 TRANSAKSI KASIR POS (SEMUA METODE) =========
  const salesSeed: Array<{
    daysAgo: number;
    time: string;
    customer: (typeof createdCustomers)[0];
    method: 'Tunai' | 'Transfer Bank' | 'QRIS' | 'Kombinasi';
    discount: number;
    voucher: string;
    notes: string;
    lines: Array<{ type: 'SERVICE' | 'PRODUCT'; id: string; empId: string; qty: number; priceOverride?: number }>;
    breakdown: { method: string; amount: number }[];
  }> = [
    {
      daysAgo: 6,
      time: '10:30:00',
      customer: c2,
      method: 'QRIS',
      discount: 0,
      voucher: '',
      notes: 'Demo POS #1 (QRIS)',
      lines: [{ type: 'SERVICE', id: 'SAL-00001', empId: 'EMP-00002', qty: 1 }],
      breakdown: [{ method: 'QRIS', amount: 225000 }],
    },
    {
      daysAgo: 4,
      time: '13:15:00',
      customer: c4,
      method: 'Transfer Bank',
      discount: 0,
      voucher: '',
      notes: 'Demo POS #2 (Transfer Bank + Produk Retail)',
      lines: [
        { type: 'SERVICE', id: 'SAL-00002', empId: 'EMP-00003', qty: 1 },
        { type: 'PRODUCT', id: 'PRD-00001', empId: 'EMP-00003', qty: 1 },
      ],
      breakdown: [{ method: 'Transfer Bank', amount: 0 }],
    },
    {
      daysAgo: 2,
      time: '15:00:00',
      customer: c5,
      method: 'Tunai',
      discount: 34000,
      voucher: 'GLOW10',
      notes: 'Demo POS #3 (Tunai + Voucher Diskon)',
      lines: [{ type: 'SERVICE', id: 'SAL-00003', empId: 'EMP-00002', qty: 1 }],
      breakdown: [{ method: 'Tunai', amount: 0 }],
    },
    {
      daysAgo: 1,
      time: '11:45:00',
      customer: c1,
      method: 'Kombinasi',
      discount: 0,
      voucher: '',
      notes: 'Demo POS #4 (Kombinasi Tunai + QRIS)',
      lines: [{ type: 'SERVICE', id: 'SAL-00010', empId: 'EMP-00001', qty: 1 }],
      breakdown: [
        { method: 'Tunai', amount: 500000 },
        { method: 'QRIS', amount: 0 },
      ],
    },
    {
      daysAgo: 0,
      time: '09:40:00',
      customer: c6,
      method: 'QRIS',
      discount: 0,
      voucher: '',
      notes: 'Demo POS #5 (Multi-layanan Hari Ini)',
      lines: [
        { type: 'SERVICE', id: 'SAL-00001', empId: 'EMP-00002', qty: 1 },
        { type: 'SERVICE', id: 'SAL-00005', empId: 'EMP-00005', qty: 1 },
      ],
      breakdown: [{ method: 'QRIS', amount: 0 }],
    },
    {
      daysAgo: 0,
      time: '11:20:00',
      customer: c2,
      method: 'Tunai',
      discount: 0,
      voucher: '',
      notes: 'Demo POS #6 (Layanan + Produk Hari Ini)',
      lines: [
        { type: 'SERVICE', id: 'SAL-00006', empId: 'EMP-00005', qty: 1 },
        { type: 'PRODUCT', id: 'PRD-00002', empId: 'EMP-00005', qty: 1 },
      ],
      breakdown: [{ method: 'Tunai', amount: 0 }],
    },
  ];

  const createdCommissionIdsForPayroll: string[] = [];
  salesSeed.forEach((s) => {
    const trxId = nextId(db, 'TRX');
    const trxDate = daysAgoIso(s.daysAgo);
    const invoiceNumber = `INV-${trxDate.replace(/-/g, '')}-${trxId.slice(-3)}`;

    let serviceSubtotal = 0;
    let productSubtotal = 0;
    const builtItems = s.lines.map((line) => {
      const emp = getEmp(line.empId);
      if (line.type === 'SERVICE') {
        const svc = getSvc(line.id);
        const unitPrice = line.priceOverride ?? (svc.promo_price > 0 ? svc.promo_price : svc.normal_price);
        const sub = unitPrice * line.qty;
        const commAmt = Math.round((sub * svc.commission_rate) / 100);
        serviceSubtotal += sub;
        const comId = nextId(db, 'COM');
        db.Employee_Commissions.unshift({
          id: comId,
          employee_id: emp.id,
          employee_name: emp.name,
          transaction_id: trxId,
          service_name: svc.name,
          base_amount: sub,
          rate: svc.commission_rate,
          commission_amount: commAmt,
          status: 'Terhitung',
          created_at: `${trxDate}T${s.time}.000Z`,
        });
        if (emp.id === 'EMP-00002' && s.daysAgo >= 2) {
          createdCommissionIdsForPayroll.push(comId);
        }
        return {
          item_type: 'SERVICE' as const,
          item_id: svc.id,
          item_name: svc.name,
          employee_id: emp.id,
          employee_name: emp.name,
          quantity: line.qty,
          unit_price: unitPrice,
          discount: 0,
          subtotal: sub,
          commission_rate: svc.commission_rate,
          commission_amount: commAmt,
        };
      }
      const prod = getProd(line.id);
      const sub = prod.sell_price * line.qty;
      productSubtotal += sub;
      return {
        item_type: 'PRODUCT' as const,
        item_id: prod.id,
        item_name: prod.name,
        employee_id: emp.id,
        employee_name: emp.name,
        quantity: line.qty,
        unit_price: prod.sell_price,
        discount: 0,
        subtotal: sub,
        commission_rate: 0,
        commission_amount: 0,
      };
    });

    const subtotal = serviceSubtotal + productSubtotal;
    const totalAmount = Math.max(0, subtotal - s.discount);

    let cashDebit = 0;
    let bankDebit = 0;
    const finalBreakdown = s.breakdown.map((b, idx) => {
      if (s.breakdown.length === 1) {
        return { method: b.method, amount: totalAmount };
      }
      if (idx === s.breakdown.length - 1) {
        const prevSum = s.breakdown.slice(0, idx).reduce((acc, x) => acc + x.amount, 0);
        return { method: b.method, amount: Math.max(0, totalAmount - prevSum) };
      }
      return b;
    });
    finalBreakdown.forEach((b) => {
      if (b.method === 'Tunai') {
        cashDebit += b.amount;
        if (kasAcc) kasAcc.balance += b.amount;
      } else if (b.method === 'QRIS') {
        bankDebit += b.amount;
        if (qrisAcc) qrisAcc.balance += b.amount;
      } else {
        bankDebit += b.amount;
        if (bcaAcc) bcaAcc.balance += b.amount;
      }
    });

    db.Transactions.unshift({
      id: trxId,
      invoice_number: invoiceNumber,
      business_unit: 'SALON',
      customer_id: s.customer.id,
      customer_name: s.customer.name,
      cashier_name: actor.full_name,
      items: builtItems,
      subtotal,
      discount_amount: s.discount,
      voucher_code: s.voucher,
      tax_percent: 0,
      tax_amount: 0,
      extra_fee: 0,
      total_amount: totalAmount,
      paid_amount: totalAmount,
      change_amount: 0,
      payment_method: s.method,
      payment_breakdown: finalBreakdown,
      notes: s.notes,
      void_reason: '',
      status: 'Lunas',
      created_at: `${trxDate}T${s.time}.000Z`,
      updated_at: now,
    });

    builtItems.forEach((it) => {
      db.Transaction_Details.push({ transaction_id: trxId, invoice_number: invoiceNumber, ...it });
    });
    db.Payments.push({
      id: nextId(db, 'PAY'),
      reference_id: trxId,
      amount: totalAmount,
      method: s.method,
      created_at: `${trxDate}T${s.time}.000Z`,
    });

    const totalDiff = totalAmount - (serviceSubtotal + productSubtotal);
    const svcCredit = Math.max(0, serviceSubtotal + (serviceSubtotal >= productSubtotal ? totalDiff : 0));
    const prodCredit = Math.max(0, totalAmount - svcCredit);
    const journalLines = [];
    if (cashDebit > 0) journalLines.push({ account_code: '1101', debit: cashDebit, credit: 0 });
    if (bankDebit > 0) journalLines.push({ account_code: '1102', debit: bankDebit, credit: 0 });
    if (svcCredit > 0) journalLines.push({ account_code: '4101', debit: 0, credit: svcCredit });
    if (prodCredit > 0) journalLines.push({ account_code: '4102', debit: 0, credit: prodCredit });

    postJournalEntry(db, {
      business_unit: 'SALON',
      reference_type: 'TRANSACTION',
      reference_id: trxId,
      description: `Penjualan POS ${invoiceNumber} (${s.customer.name})`,
      lines: journalLines,
      created_by: actor.full_name,
      journal_date: trxDate,
    });
  });

  // ========= [INPUT 19] ABSENSI KARYAWAN HARI INI (6 ORANG) =========
  db.Employees.forEach((emp, idx) => {
    const isIzin = idx === 5;
    db.Attendance.unshift({
      id: nextId(db, 'ATT'),
      employee_id: emp.id,
      employee_name: emp.name,
      date: today,
      shift: 'Pagi (09:00 - 18:00)',
      check_in: isIzin ? '-' : '08:52',
      check_out: isIzin ? '-' : '',
      status: isIzin ? 'Izin' : 'Hadir',
      notes: isIzin ? 'Izin keperluan keluarga (demo)' : 'Tepat waktu',
      created_at: now,
    });
  });

  // ========= [INPUT 20] GAJI & KOMISI TERBAYAR (TERHUBUNG KE PENGELUARAN & SLIP) =========
  const empSalaryTarget = getEmp('EMP-00002');
  const paidComms = db.Employee_Commissions.filter((c) => createdCommissionIdsForPayroll.includes(c.id));
  const commTotal = paidComms.reduce((s, c) => s + c.commission_amount, 0);
  paidComms.forEach((c) => {
    c.status = 'Dibayar';
  });
  const demoAllowance = 350000;
  const demoBonus = 200000;
  const salaryExpenseAmt = empSalaryTarget.base_salary + demoAllowance + demoBonus;
  const netSalary = salaryExpenseAmt + commTotal;
  const slrId = nextId(db, 'SLR');
  const slipNumber = `SLIP-${today.slice(0, 7).replace(/-/g, '')}-${slrId.slice(-3)}`;
  const expSalId = nextId(db, 'EXP');
  const expComId = nextId(db, 'EXP');
  db.Expenses.unshift(
    {
      id: expSalId,
      business_unit: 'SALON',
      category: 'Gaji Karyawan',
      description: `Payroll ${slipNumber} - ${empSalaryTarget.name} (Terapis & Beautician) · Gaji + Tunjangan + Bonus`,
      amount: salaryExpenseAmt,
      account_id: 'ACC-BCA',
      account_name: 'Bank BCA Bisnis',
      expense_date: daysAgoIso(1),
      reference_id: slrId,
      created_by: actor.full_name,
      status: 'Dibayar',
      created_at: `${daysAgoIso(1)}T16:00:00.000Z`,
    },
    {
      id: expComId,
      business_unit: 'SALON',
      category: 'Komisi Terapis',
      description: `Komisi Payroll ${slipNumber} - ${empSalaryTarget.name} (${paidComms.length} layanan)`,
      amount: commTotal,
      account_id: 'ACC-BCA',
      account_name: 'Bank BCA Bisnis',
      expense_date: daysAgoIso(1),
      reference_id: slrId,
      created_by: actor.full_name,
      status: 'Dibayar',
      created_at: `${daysAgoIso(1)}T16:00:00.000Z`,
    }
  );
  const slr = {
    id: slrId,
    slip_number: slipNumber,
    employee_id: empSalaryTarget.id,
    employee_name: empSalaryTarget.name,
    position: empSalaryTarget.position,
    division: 'Terapis & Beautician',
    grade: 'Gol. B — Madya / Regular',
    period: today.slice(0, 7),
    base_salary: empSalaryTarget.base_salary,
    allowance: demoAllowance,
    commission_total: commTotal,
    bonus: demoBonus,
    bonus_notes: 'Bonus performa & kepuasan pelanggan',
    deduction: 0,
    deduction_notes: '',
    net_salary: netSalary,
    attendance_present: 1,
    attendance_permit: 0,
    commission_items: paidComms.map((c) => ({
      id: c.id,
      service_name: c.service_name,
      base_amount: c.base_amount,
      rate: c.rate,
      commission_amount: c.commission_amount,
      created_at: c.created_at,
    })),
    account_id: 'ACC-BCA',
    account_name: 'Bank BCA Bisnis',
    expense_id: `${expSalId}, ${expComId}`,
    notes: 'Demo payroll lengkap terhubung otomatis ke Pengeluaran & Jurnal',
    status: 'Dibayar' as const,
    paid_at: `${daysAgoIso(1)}T16:00:00.000Z`,
    created_at: `${daysAgoIso(1)}T16:00:00.000Z`,
  };
  db.Salaries.unshift(slr);
  if (bcaAcc) bcaAcc.balance -= netSalary;
  postJournalEntry(db, {
    business_unit: 'SALON',
    reference_type: 'SALARY',
    reference_id: slr.id,
    description: `Payroll ${slipNumber} - ${empSalaryTarget.name} (Terapis & Beautician)`,
    lines: [
      { account_code: '5102', debit: salaryExpenseAmt, credit: 0 },
      { account_code: '5103', debit: commTotal, credit: 0 },
      { account_code: '1102', debit: 0, credit: netSalary },
    ],
    created_by: actor.full_name,
    journal_date: daysAgoIso(1),
  });

  // ========= [INPUT 21-23] 3 PENGELUARAN OPERASIONAL =========
  const expenseSeeds = [
    {
      unit: 'SALON' as const,
      category: 'Listrik dan Air',
      description: 'Tagihan listrik & air operasional salon bulan berjalan',
      amount: 1450000,
      accId: 'ACC-BCA',
      accCode: '5105',
      daysAgo: 3,
      ref: 'UTL-DEMO-1226',
    },
    {
      unit: 'SALON' as const,
      category: 'Sewa & Pemeliharaan',
      description: 'Servis AC ruangan facial & pembersihan rutin',
      amount: 3500000,
      accId: 'ACC-BCA',
      accCode: '5106',
      daysAgo: 6,
      ref: 'MNT-DEMO-1226',
    },
    {
      unit: 'UMUM' as const,
      category: 'Transportasi',
      description: 'Transportasi survey lokasi venue & belanja perlengkapan',
      amount: 450000,
      accId: 'ACC-KAS',
      accCode: '5107',
      daysAgo: 1,
      ref: 'TRN-DEMO-1226',
    },
  ];
  expenseSeeds.forEach((ex) => {
    const acc = db.Cash_Bank.find((a) => a.id === ex.accId) || db.Cash_Bank[0];
    const expDate = daysAgoIso(ex.daysAgo);
    const exp = {
      id: nextId(db, 'EXP'),
      business_unit: ex.unit,
      category: ex.category,
      description: ex.description,
      amount: ex.amount,
      account_id: acc.id,
      account_name: acc.name,
      expense_date: expDate,
      reference_id: ex.ref,
      created_by: actor.full_name,
      status: 'Dibayar',
      created_at: `${expDate}T12:00:00.000Z`,
    };
    db.Expenses.unshift(exp);
    acc.balance -= ex.amount;
    postJournalEntry(db, {
      business_unit: ex.unit,
      reference_type: 'EXPENSE',
      reference_id: exp.id,
      description: ex.description,
      lines: [
        { account_code: ex.accCode, debit: ex.amount, credit: 0 },
        { account_code: acc.type === 'KAS' ? '1101' : '1102', debit: 0, credit: ex.amount },
      ],
      created_by: actor.full_name,
      journal_date: expDate,
    });
  });

  // ========= [INPUT 24] WEDDING ORGANIZER LENGKAP (2 BOOKING, PROYEK, TIMELINE, TASK, VENDOR, BIAYA) =========
  const pkgGold = getPkg('WPK-00003');
  const pkgIntimate = getPkg('WPK-00001');
  const muaEmp = getEmp('EMP-00001');
  const woCoord = getEmp('EMP-00004');
  const crewEmp = getEmp('EMP-00006');
  const wedId = nextId(db, 'WED');
  const wedDate = daysAheadIso(45);
  const dpAmount = 29400000;

  const wedBooking1 = {
    id: wedId,
    booking_number: 'WED-DEMO-001',
    customer_id: c1.id,
    groom_name: 'Rizky Mahendra',
    bride_name: c1.name,
    phone: c1.phone,
    email: c1.email,
    address: c1.address,
    event_date: wedDate,
    event_location: 'Balai Kartini Ballroom, Jakarta Selatan',
    guest_count: 500,
    package_id: pkgGold.id,
    package_name: pkgGold.name,
    contract_value: pkgGold.price,
    dp_required: dpAmount,
    paid_amount: dpAmount,
    budget_estimate: 68000000,
    mua_id: muaEmp.id,
    mua_name: muaEmp.name,
    consultation_date: daysAgoIso(7),
    notes: 'Tema blush pink, ivory white, dan champagne gold.',
    proof_note: 'Transfer DP 30% via Bank BCA',
    status: 'Persiapan' as const,
    created_at: now,
    updated_at: now,
  };
  db.Wedding_Bookings.unshift(wedBooking1);
  if (bcaAcc) bcaAcc.balance += dpAmount;
  db.Payments.push({
    id: nextId(db, 'PAY'),
    reference_id: wedId,
    amount: dpAmount,
    method: 'Transfer Bank',
    created_at: `${daysAgoIso(4)}T15:00:00.000Z`,
  });
  postJournalEntry(db, {
    business_unit: 'WEDDING',
    reference_type: 'WEDDING_PAYMENT',
    reference_id: wedId,
    description: `Pembayaran DP 30% Wedding ${wedBooking1.bride_name} & ${wedBooking1.groom_name}`,
    lines: [
      { account_code: '1102', debit: dpAmount, credit: 0 },
      { account_code: '4103', debit: 0, credit: dpAmount },
    ],
    created_by: actor.full_name,
    journal_date: daysAgoIso(4),
  });

  // Proyek + Timeline + Task + Vendor + Biaya Event + Bridal Makeup Salon Booking
  const prjId = nextId(db, 'PRJ');
  db.Wedding_Projects.unshift({
    id: prjId,
    wedding_booking_id: wedId,
    project_name: `${wedBooking1.bride_name} & ${wedBooking1.groom_name}`,
    event_date: wedDate,
    location: wedBooking1.event_location,
    coordinator_id: woCoord.id,
    coordinator_name: woCoord.name,
    contract_value: wedBooking1.contract_value,
    progress: 45,
    notes: 'Koordinasi dekorasi floral arch, fitting busana, dan trial bridal makeup H-14.',
    status: 'Persiapan',
    created_at: now,
    updated_at: now,
  });

  const timelineStages = [
    { stage: 'Konsultasi awal', offset: -10, status: 'Selesai' as const },
    { stage: 'Pemilihan paket', offset: -7, status: 'Selesai' as const },
    { stage: 'Survey lokasi', offset: -3, status: 'Selesai' as const },
    { stage: 'Pemilihan dekorasi', offset: 10, status: 'Proses' as const },
    { stage: 'Fitting busana', offset: 18, status: 'Belum' as const },
    { stage: 'Trial makeup', offset: 30, status: 'Belum' as const },
    { stage: 'Final meeting', offset: 38, status: 'Belum' as const },
    { stage: 'Persiapan hari H', offset: 44, status: 'Belum' as const },
    { stage: 'Pelaksanaan pernikahan', offset: 45, status: 'Belum' as const },
    { stage: 'Evaluasi akhir', offset: 50, status: 'Belum' as const },
  ];
  timelineStages.forEach((st) => {
    db.Wedding_Timeline.push({
      id: nextId(db, 'WTL'),
      project_id: prjId,
      stage: st.stage,
      target_date: st.offset < 0 ? daysAgoIso(-st.offset) : daysAheadIso(st.offset),
      notes: '',
      status: st.status,
      created_at: now,
    });
  });

  db.Wedding_Tasks.push(
    {
      id: nextId(db, 'WTS'),
      project_id: prjId,
      title: 'Finalisasi moodboard floral arch & pelaminan',
      assignee_id: woCoord.id,
      assignee_name: woCoord.name,
      deadline: daysAheadIso(10),
      priority: 'Tinggi',
      notes: 'Konfirmasi shade blush rose & champagne',
      status: 'Proses',
      created_at: now,
      updated_at: now,
    },
    {
      id: nextId(db, 'WTS'),
      project_id: prjId,
      title: 'Jadwal Trial Bridal Makeup & Hijab Styling',
      assignee_id: muaEmp.id,
      assignee_name: muaEmp.name,
      deadline: daysAheadIso(30),
      priority: 'Tinggi',
      notes: 'Terhubung otomatis ke kalender salon',
      status: 'Belum',
      created_at: now,
      updated_at: now,
    },
    {
      id: nextId(db, 'WTS'),
      project_id: prjId,
      title: 'Cek teknis sound system & rundown panggung',
      assignee_id: crewEmp.id,
      assignee_name: crewEmp.name,
      deadline: daysAheadIso(38),
      priority: 'Sedang',
      notes: '',
      status: 'Belum',
      created_at: now,
      updated_at: now,
    },
    {
      id: nextId(db, 'WTS'),
      project_id: prjId,
      title: 'Konfirmasi food tasting catering 500 pax',
      assignee_id: woCoord.id,
      assignee_name: woCoord.name,
      deadline: daysAheadIso(14),
      priority: 'Sedang',
      notes: 'Menu nasional + stall dessert',
      status: 'Selesai',
      created_at: now,
      updated_at: now,
    }
  );

  const v1 = getVendor('VND-00001');
  const v2 = getVendor('VND-00002');
  const v3 = getVendor('VND-00003');
  db.Vendor_Bookings.push(
    {
      id: nextId(db, 'VNB'),
      project_id: prjId,
      vendor_id: v1.id,
      vendor_name: v1.name,
      category: v1.category,
      event_date: wedDate,
      cost: 30000000,
      paid_amount: 10000000,
      payment_status: 'DP',
      notes: 'Buffet 500 pax + 5 stall',
      status: 'Terkonfirmasi',
      created_at: now,
    },
    {
      id: nextId(db, 'VNB'),
      project_id: prjId,
      vendor_id: v2.id,
      vendor_name: v2.name,
      category: v2.category,
      event_date: wedDate,
      cost: 18500000,
      paid_amount: 5000000,
      payment_status: 'DP',
      notes: 'Grand arch blush & chandelier',
      status: 'Terkonfirmasi',
      created_at: now,
    },
    {
      id: nextId(db, 'VNB'),
      project_id: prjId,
      vendor_id: v3.id,
      vendor_name: v3.name,
      category: v3.category,
      event_date: wedDate,
      cost: 11500000,
      paid_amount: 3000000,
      payment_status: 'DP',
      notes: 'Foto & video cinematic full day',
      status: 'Terkonfirmasi',
      created_at: now,
    }
  );

  const wedExpAmt = 2750000;
  db.Wedding_Expenses.unshift({
    id: nextId(db, 'WEX'),
    project_id: prjId,
    category: 'Operasional Event',
    description: 'Cetak buku panduan acara, signage & konsumsi meeting vendor',
    planned_amount: 3000000,
    actual_amount: wedExpAmt,
    payment_account_id: 'ACC-BCA',
    expense_date: daysAgoIso(2),
    status: 'Dibayar',
    created_at: now,
  });
  if (bcaAcc) bcaAcc.balance -= wedExpAmt;
  postJournalEntry(db, {
    business_unit: 'WEDDING',
    reference_type: 'WEDDING_EXPENSE',
    reference_id: prjId,
    description: 'Biaya operasional persiapan Wedding Nabila & Rizky',
    lines: [
      { account_code: '5104', debit: wedExpAmt, credit: 0 },
      { account_code: '1102', debit: 0, credit: wedExpAmt },
    ],
    created_by: actor.full_name,
    journal_date: daysAgoIso(2),
  });

  // Integrated Bridal Makeup Booking on Salon calendar
  db.Salon_Bookings.push({
    id: nextId(db, 'BKG'),
    booking_number: 'BKG-WED-001',
    customer_id: c1.id,
    customer_name: c1.name,
    customer_phone: c1.phone,
    service_id: 'SAL-00004',
    service_name: 'Bridal Make Up Akad & Resepsi',
    employee_id: muaEmp.id,
    employee_name: muaEmp.name,
    booking_date: wedDate,
    start_time: '05:00',
    end_time: '08:00',
    duration_minutes: 180,
    price: 0,
    payment_method: 'Termasuk Paket Wedding',
    payment_proof_note: wedId,
    source_wedding_id: wedId,
    notes: 'Jadwal otomatis dari proyek Wedding Gold Royal',
    status: 'Dikonfirmasi',
    created_at: now,
    updated_at: now,
  });

  // Second Wedding Booking (Menunggu DP)
  db.Wedding_Bookings.push({
    id: nextId(db, 'WED'),
    booking_number: 'WED-DEMO-002',
    customer_id: c3.id,
    groom_name: 'Farhan Hidayat',
    bride_name: c3.name,
    phone: c3.phone,
    email: c3.email,
    address: c3.address,
    event_date: daysAheadIso(75),
    event_location: 'Omah Ndoro Garden, Tangerang Selatan',
    guest_count: 150,
    package_id: pkgIntimate.id,
    package_name: pkgIntimate.name,
    contract_value: pkgIntimate.price,
    dp_required: Math.round(pkgIntimate.price * 0.3),
    paid_amount: 0,
    budget_estimate: 26000000,
    mua_id: muaEmp.id,
    mua_name: muaEmp.name,
    consultation_date: daysAheadIso(3),
    notes: 'Ingin nuansa garden intimate sore hari.',
    proof_note: '',
    status: 'Menunggu DP',
    created_at: now,
    updated_at: now,
  });

  // ========= [INPUT 25] CMS WEBSITE, NOTIFIKASI & LOG AKTIVITAS =========
  let cmsAdditions = 0;
  if (!db.Promotions.some((p) => p.code === 'DEMO25')) {
    db.Promotions.unshift({
      id: nextId(db, 'PRM'),
      code: 'DEMO25',
      title: 'Promo Spesial Paket Prewedding & Spa',
      description: 'Potongan 15% untuk pemesanan perawatan wajah + body spa khusus calon pengantin.',
      promo_type: 'Diskon Persen',
      business_unit: 'BOTH',
      value: 15,
      min_spend: 500000,
      start_date: daysAgoIso(1),
      end_date: daysAheadIso(30),
      status: 'Aktif',
      created_at: now,
    });
    cmsAdditions += 1;
  }
  if (!db.Testimonials.some((t) => t.customer_name === 'Maya Puspita')) {
    db.Testimonials.unshift({
      id: nextId(db, 'TST'),
      customer_name: 'Maya Puspita',
      service_label: 'Facial Glow & Nail Art',
      photo_url: '',
      rating: 5,
      comment: 'Pelayanan super ramah, tempatnya wangi & nyaman banget! Hasil nail art rapi dan awet.',
      featured: true,
      status: 'Aktif',
      created_at: now,
    });
    cmsAdditions += 1;
  }
  if (!db.Gallery.some((g) => g.title === 'Demo Bridal Setup Blush Gold')) {
    db.Gallery.unshift({
      id: nextId(db, 'GAL'),
      title: 'Demo Bridal Setup Blush Gold',
      category: 'Wedding',
      image_url: '/src/assets/images/wedding_decoration_hall_1798012353564.jpg',
      description: 'Inspirasi dekorasi resepsi ballroom nuansa blush pink & champagne gold.',
      status: 'Aktif',
      created_at: now,
    });
    cmsAdditions += 1;
  }

  addNotification(
    db,
    '25 Data Demo Berhasil Dimuat',
    'Seluruh modul aktif: 6 pelanggan, 5 booking salon, 6 transaksi POS, 6 absensi, 1 gaji, 3 pengeluaran, 2 wedding, stok, jurnal & CMS.',
    'SYSTEM'
  );
  addNotification(
    db,
    'Peringatan Stok Menipis',
    `${lowProd.name} tersisa ${lowProd.stock} ${lowProd.unit} (di bawah stok minimum ${lowProd.min_stock}).`,
    'STOCK'
  );
  addNotification(
    db,
    'Booking Salon Menunggu Konfirmasi',
    '2 booking salon baru (BKG-DEMO-002 & BKG-DEMO-004) siap dikonfirmasi.',
    'BOOKING'
  );
  addNotification(
    db,
    'Pengingat DP Wedding',
    'Booking WED-DEMO-002 (Aisyah & Farhan) menunggu pembayaran DP tahap pertama.',
    'WEDDING'
  );

  addActivityLog(
    db,
    actor,
    'SEED_DEMO_25',
    'Sistem',
    'Memuat 25 skenario input demo terintegrasi ke seluruh modul Salon, Kasir, Stok, HR, Wedding, Keuangan & CMS.'
  );

  return {
    totalInputs: 25,
    counts: {
      customers: createdCustomers.length,
      stockMovements: 3,
      bookings: bookingSeeds.length + 1,
      transactions: salesSeed.length,
      attendance: db.Employees.length,
      salaries: 1,
      expenses: expenseSeeds.length,
      weddingBookings: 2,
      weddingProjects: 1,
      vendorBookings: 3,
      weddingExpenses: 1,
      cmsAdditions,
      journals: db.Journal.length - startJournals,
    },
  };
}
