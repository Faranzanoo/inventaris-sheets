/**
 * Konfigurasi aplikasi inventaris (v2).
 *
 * Semua nama sheet, alamat sel, dan aturan bisnis dikumpulkan di sini supaya
 * tidak tersebar sebagai "magic string" di seluruh kode.
 */
const CONFIG = {
  // Nama sheet
  SHEET: {
    DATA: 'Data Inventaris',
    FORM: 'Form CRUD',
    KATEGORI: 'Kategori',
    REKAP: 'Jumlah Tiap Barang',
    BARCODE: 'Print Barcode'
  },

  // Sel input pada sheet "Form CRUD"
  FORM: {
    KODE: 'C4',
    NAMA: 'C5',
    JUMLAH: 'C6',
    SATUAN: 'C7',
    KONDISI: 'C8',
    TANGGAL: 'C9',
    RANGE_BERSIH: 'C4:C9'
  },

  // Nomor kolom (mulai dari 1) pada sheet "Data Inventaris"
  COL: { KODE: 1, NAMA: 2, JUMLAH: 3, SATUAN: 4, KONDISI: 5, TANGGAL: 6, BARCODE: 7 },
  HEADERS: ['Kode Barang', 'Nama Barang', 'Jumlah', 'Satuan', 'Kondisi', 'Tanggal Masuk', 'Barcode (QR)'],

  // Nilai yang diizinkan
  KONDISI: ['Baik', 'Rusak'],
  SATUAN: ['Unit', 'Set', 'Buah'],

  // Prefiks kode untuk nama barang yang belum terdaftar di sheet "Kategori"
  DEFAULT_PREFIX: 'LNY',

  DATE_FORMAT: 'dd/mm/yyyy',

  // Isi QR:
  //   'lengkap' = kode, nama, jumlah, satuan, kondisi, dan tanggal masuk (sama seperti v1)
  //   'kode'    = hanya kode barang (QR lebih pendek, dan tidak usang saat data berubah)
  QR_ISI: 'lengkap',
  QR_URL: 'https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=',

  // Sheet "Print Barcode": jumlah baris rumus dan banyak barcode per baris
  PRINT_ROWS: 150,
  PRINT_COLUMNS: 3,

  LOCK_TIMEOUT_MS: 10000,

  // Isi awal sheet "Kategori": [nama barang, prefiks kode]
  KATEGORI_BAWAAN: [
    ['Meja Guru', 'MGR'],
    ['Kursi Guru', 'KGR'],
    ['Meja Siswa', 'MSW'],
    ['Kursi Siswa', 'KSW'],
    ['Papan Tulis', 'PBT'],
    ['Komputer/Laptop', 'KML'],
    ['Proyektor + Layar', 'PRY'],
    ['Lemari Arsip', 'LMA'],
    ['Rak Buku', 'RKB'],
    ['AC/Kipas Angin', 'ACK'],
    ['Rak Piala', 'RKP'],
    ['Loker Guru', 'LKG'],
    ['Kulkas', 'KLK'],
    ['Sound Speaker', 'SSD'],
    ['Lemari Etalase', 'LEU'],
    ['Kotak P3K', 'P3K'],
    ['Printer', 'PRN'],
    ['Lampu Kelas', 'LMP'],
    ['Jam Dinding', 'JDG'],
    ['Tempat Sampah', 'TSP']
  ]
};
