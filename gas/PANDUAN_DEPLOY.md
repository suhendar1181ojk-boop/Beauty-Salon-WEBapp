# Panduan Pemasangan & Deployment Google Apps Script — Beauty Care Me

## 1. Persiapan Google Sheets & Apps Script
1. Buka Google Drive dan buat **Google Spreadsheet** baru bernama `Beauty Care Me Database`.
2. Klik menu **Ekstensi → Apps Script**.
3. Hapus kode bawaan di `Code.gs`, lalu salin seluruh isi file `gas/Code.gs` ke dalamnya.
4. Klik tanda **+ → HTML**, beri nama `index`, lalu salin seluruh isi file `gas/index.html`.
5. Pastikan zona waktu proyek Apps Script (**Setelan Proyek**) disetel ke **(GMT+07:00) Waktu Indonesia Barat / Asia/Jakarta**.

## 2. Inisialisasi Otomatis 40 Sheet Database
1. Di editor Apps Script, pilih fungsi **`setupDatabase`** pada dropdown fungsi.
2. Klik **Jalankan (Run)** dan berikan izin akses Google Sheets.
3. Seluruh 40 sheet (`Users`, `Roles`, `Customers`, `Employees`, `Services`, `Service_Categories`, `Products`, `Product_Categories`, `Suppliers`, `Stock_In`, `Stock_Out`, `Stock_Movements`, `Service_Recipes`, `Salon_Bookings`, `Transactions`, `Transaction_Details`, `Payments`, `Attendance`, `Employee_Commissions`, `Salaries`, `Wedding_Packages`, `Wedding_Bookings`, `Wedding_Projects`, `Wedding_Timeline`, `Wedding_Tasks`, `Vendors`, `Vendor_Bookings`, `Wedding_Budget`, `Wedding_Expenses`, `Expenses`, `Cash_Bank`, `Accounts`, `Journal`, `Journal_Details`, `Promotions`, `Testimonials`, `Gallery`, `Notifications`, `Settings`, `Activity_Logs`) akan terbuat otomatis beserta header berwarna `#E60073` dan data master awal.

## 3. Membuat Akun Super Admin Pertama Secara Aman
Jangan pernah menulis password langsung di dalam spreadsheet. Jalankan fungsi sementara di Apps Script Editor:

```javascript
function setupAdminSekali() {
  return createFirstAdmin('admin', 'GantiDenganPasswordKuat123!', 'Pemilik : Admin', 'admin@beautycareme.id');
}
```
1. Jalankan **`setupAdminSekali`** satu kali.
2. Password otomatis di-hash dengan **SHA-256 + garam acak (random salt)** dan disimpan aman di sheet `Users`.
3. Hapus fungsi `setupAdminSekali` setelah selesai.

## 4. Opsional: Data Demo Terpisah
Data operasional selalu dimulai bersih (`Rp 0`). Jika ingin mencoba dengan data contoh katalog & layanan, jalankan fungsi **`seedDemoData`** secara manual.

## 5. Deployment sebagai Web App
1. Klik tombol **Terapkan (Deploy) → Deployment baru**.
2. Pilih jenis: **Aplikasi web (Web app)**.
3. **Jalankan sebagai**: `Saya (email Anda)`.
4. **Yang memiliki akses**: `Siapa saja` (agar pelanggan dapat membuka website publik & booking online; modul admin tetap terkunci autentikasi token server).
5. Klik **Terapkan** dan salin URL Web App untuk dibagikan.

## 6. Checklist Pengujian
- [x] `setupDatabase()` membuat 40 sheet dengan kolom konsisten & Primary ID otomatis.
- [x] Autentikasi server-side dengan hash SHA-256 + garam + token `CacheService`.
- [x] RBAC 10 jabatan diverifikasi di backend (`checkPermission`).
- [x] `LockService` mencegah benturan transaksi & double booking.
- [x] Transaksi POS & Pembayaran Wedding otomatis membuat jurnal debit-kredit seimbang.
- [x] `seedDemoData()` terpisah dari data produksi awal.
