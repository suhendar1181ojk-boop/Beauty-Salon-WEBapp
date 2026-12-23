export interface ChangelogEntry {
  version: string;
  date: string;
  title: string;
  highlights: string[];
}

export const APP_WATERMARK = 'Design System @bySuhendar2026';
export const APP_VERSION_NUMBER = 'v2.5';
export const APP_VERSION_DATE = 'Desember 2026';
export const APP_VERSION_LABEL = `${APP_VERSION_NUMBER} (Update ${APP_VERSION_DATE})`;

export const APP_CHANGELOG: ChangelogEntry[] = [
  {
    version: 'v2.5',
    date: 'Desember 2026',
    title: 'Watermark & Indikator Versi Aplikasi',
    highlights: [
      'Menambahkan watermark "Design System @bySuhendar2026" dan indikator versi terpusat pada Website Publik, Sidebar & Footer Dashboard, Login, Slip Gaji, dan X/Z-Report.',
      'Menambahkan jendela riwayat pembaruan (changelog) interaktif yang dapat dibuka langsung dari label versi.',
    ],
  },
  {
    version: 'v2.4',
    date: 'Desember 2026',
    title: 'Mode Dark / Malam Ungu Violet & Restore Database',
    highlights: [
      'Menambahkan mode Dark/Malam bernuansa ungu violet dengan tombol pengalih di navbar website, halaman login, dan header dashboard.',
      'Menambahkan tombol Upload Database JSON dengan pratinjau ringkasan data, validasi struktur, cadangan otomatis, serta perlindungan akun & password Apps Script.',
    ],
  },
  {
    version: 'v2.3',
    date: 'Desember 2026',
    title: 'Perbaikan Logo Perusahaan & Proteksi Apps Script',
    highlights: [
      'Upload dan hapus logo perusahaan kini langsung tersimpan otomatis serta tampil proporsional (tanpa terpotong) di seluruh halaman dengan pratinjau terang & gelap.',
      'Menambahkan proteksi password terenkripsi di server untuk akses dan unduh file Google Apps Script.',
    ],
  },
  {
    version: 'v2.2',
    date: 'Desember 2026',
    title: 'Laci Uang Fisik (Cash Drawer) & Payroll Terintegrasi',
    highlights: [
      'Integrasi laci uang fisik pada modul Kasir POS lengkap dengan hitung pecahan Rupiah, kas keluar operasional, setor bank, serta cetak X/Z-Report.',
      'Modul Payroll karyawan dengan pembagian komisi/bonus per golongan bidang, cetak Slip Gaji, dan pencatatan otomatis ke pengeluaran & jurnal.',
    ],
  },
  {
    version: 'v2.1',
    date: 'Desember 2026',
    title: 'Upload Media CMS, Media Sosial & 25 Data Demo',
    highlights: [
      'Dukungan upload foto langsung untuk logo, hero banner, layanan, paket wedding, galeri, dan testimoni pelanggan.',
      'Integrasi tautan media sosial resmi (Instagram, TikTok, Facebook, YouTube, Threads, X, Google Maps) serta paket 25 data demo operasional.',
    ],
  },
  {
    version: 'v2.0',
    date: 'Desember 2026',
    title: 'Rilis Inti Beauty Care Me Terintegrasi',
    highlights: [
      'Sistem terpadu Salon Kecantikan, Booking Online anti-bentrok, Kasir POS, CRM, Stok Barang, Wedding Organizer, Keuangan, dan Neraca.',
    ],
  },
];
