# 📦 Inventaris Sekolah — Google Sheets + Apps Script

Sistem pencatatan sarana-prasarana sekolah di dalam **Google Sheets**: form tambah / cari / perbarui / hapus, kode barang otomatis, barcode QR siap cetak, dan rekap jumlah per barang. Ditulis dengan **Google Apps Script**, tanpa server dan tanpa biaya hosting.

Repo ini berisi dua versi:

| Versi | Isi |
|---|---|
| [`src/v1`](src/v1/Code.gs) | Program asli, disimpan **apa adanya** sebagai arsip |
| [`src/v2`](src/v2) | Versi perbaikan: kode barang permanen dan unik, validasi, konfirmasi hapus, pengunci, dan pengujian otomatis ([daftar perubahan](docs/CHANGES.md)) |

> **Tentang data:** versi asli dibuat dan dipakai untuk mendata sarana-prasarana sebuah sekolah. Repo ini **tidak memuat data maupun nama sekolah**; seluruh data di sini adalah rekaan untuk demo.


![Form CRUD](docs/screenshots/CRUD.png)
![Data Inventaris](docs/screenshots/data_inventaris.png)
![Print Barcode](docs/screenshots/print_barcode.png)
![Jumlah Tiap Barang](docs/screenshots/jumlah_tiap_barang.png)
![Kategori Barang](docs/screenshots/kategori_barang.png)
![Hasil Scan Barcode](docs/screenshots/scan_barcode.png)

---

## ✨ Fitur (v2)

- **Form CRUD** — tambah, cari, perbarui, dan hapus barang lewat menu **Inventaris** atau tombol bergambar
- **Kode barang otomatis, tetap, dan unik** — format `PREFIKS-NNN` (mis. `MGR-001`); nomor dihitung per prefiks dan **tidak berubah** saat baris dihapus atau diurutkan
- **Tabel kategori** (sheet `Kategori`) — admin menambah kategori baru tanpa menyentuh kode
- **Barcode QR** — berisi kode, nama, jumlah, satuan, kondisi, dan tanggal masuk (sama seperti v1), siap dicetak dari sheet `Print Barcode` (3 per baris). Bisa dipersempit menjadi kode saja lewat `QR_ISI` di `Config.js`
- **Rekap** — sheet `Jumlah Tiap Barang` menjumlahkan stok per nama barang
- **Validasi** — nama, jumlah (bilangan bulat > 0), satuan, kondisi, dan tanggal diperiksa sebelum disimpan
- **Aman untuk banyak pengguna** — `LockService` mencegah dua orang saling menimpa data
- **Konfirmasi sebelum hapus** dan pesan kesalahan yang jelas
- **Perawatan data** — *Cek kode ganda* dan *Bekukan kode* untuk migrasi dari v1

---

## 🗂️ Struktur Sheet

| Sheet | Fungsi |
|---|---|
| `Data Inventaris` | Basis data: Kode Barang · Nama Barang · Jumlah · Satuan · Kondisi · Tanggal Masuk · Barcode (QR) |
| `Form CRUD` | Form isian di sel `C4:C9` (kode, nama, jumlah, satuan, kondisi, tanggal) |
| `Kategori` | Tabel nama barang → prefiks kode |
| `Jumlah Tiap Barang` | Rekap total jumlah per nama barang |
| `Print Barcode` | Barcode dan kode dalam grid 3 kolom untuk dicetak |

### Kode barang

```
MGR-001   →  prefiks dari nama barang (Meja Guru → MGR) + nomor urut per prefiks
LNY-003   →  nama yang belum ada di sheet Kategori memakai prefiks LNY
```

---

## 🚀 Mencoba Demo

Anda butuh akun Google. Semua langkah dilakukan di Google Sheets milik Anda sendiri.

1. Buat **Google Sheets kosong**.
2. Buka **Ekstensi → Apps Script**.
3. Buat empat file skrip dan isi dengan konten dari folder [`src/v2`](src/v2): `Config`, `Core`, `Inventaris`, `SetupDemo` (di editor Apps Script nama file otomatis berakhiran `.gs`).
4. (Disarankan) Di **Setelan proyek**, centang *Tampilkan file manifes "appsscript.json" di editor*, lalu isi dengan [`src/v2/appsscript.json`](src/v2/appsscript.json) agar zona waktu `Asia/Jakarta` dan runtime V8 terpasang.
5. Pilih fungsi **`SetupDemo`** lalu klik **Jalankan**. Izinkan akses saat diminta (muncul peringatan "aplikasi belum diverifikasi" karena skripnya milik Anda sendiri: *Lanjutan → Buka*).
6. Kembali ke sheet. Muat ulang halaman agar menu **Inventaris** muncul, lalu buka sheet `Form CRUD`.

> `SetupDemo` mengisi ulang sheet dengan nama yang sama. Jalankan hanya pada sheet kosong atau salinan.

**Alternatif dengan [clasp](https://github.com/google/clasp):** salin `.clasp.json.example` menjadi `.clasp.json`, isi `scriptId`, lalu `clasp push`.

---

## 🖱️ Cara Pakai

1. Isi kolom kuning di `Form CRUD`.
2. Pilih menu **Inventaris**:
   - **Tambah barang** — kode dibuat otomatis (kolom Kode di form tidak perlu diisi)
   - **Cari / Perbarui / Hapus barang** — isi *Kode Barang* di `C4` lebih dulu
   - **Bersihkan form**
3. *(Opsional)* Untuk tombol di sheet: **Sisipkan → Gambar**, buat bentuk, lalu *Tetapkan skrip* dengan nama `AddData`, `SearchData`, `UpdateData`, `DeleteData`, atau `ClearForm`. Apps Script tidak bisa membuat tombol gambar secara otomatis, itulah sebabnya menu disediakan.

---

## 🔄 Migrasi dari v1

Pakai **salinan** sheet, bukan sheet yang sedang dipakai.

1. Tempel kode v2 seperti di atas (sheet `Kategori` opsional; tanpa itu dipakai daftar bawaan di `Config.js`).
2. **Inventaris → Perawatan data → Cek kode ganda** untuk melihat apakah ada barang berbagi kode.
3. **Inventaris → Perawatan data → Bekukan kode** mengubah kolom kode dari rumus menjadi nilai tetap, supaya nomor tidak bergeser lagi.

Kode ganda yang sudah ada **tidak** diubah otomatis, karena stiker lama mungkin sudah tertempel. Detail lengkap di [docs/CHANGES.md](docs/CHANGES.md).

---

## 🧪 Pengujian

```bash
npm install
npm test            # 96 tes
npm run typecheck   # periksa pemakaian API Apps Script terhadap definisi resmi (@types/google-apps-script)
```

- Logika murni (normalisasi, pembuatan kode, validasi, pencarian) dipisah di `Core.js` sehingga bisa diuji tanpa Google.
- Alur CRUD diuji dengan tiruan `SpreadsheetApp` ([tests/helpers/mockSheets.js](tests/helpers/mockSheets.js)).
- [tests/v1-vs-v2.test.js](tests/v1-vs-v2.test.js) membandingkan kedua versi pada data demo yang sama.
- GitHub Actions menjalankan pengecekan tipe dan seluruh tes pada setiap push.

**Batasan:** tes membuktikan *logika*. Perilaku nyata Google Sheets (rumus, tampilan, izin akses) tetap perlu dicoba langsung di sheet demo. Gunakan [checklist uji manual](docs/CHECKLIST-UJI-MANUAL.md).

---

## ⚠️ Keterbatasan

- **QR dibuat lewat layanan luar** (`api.qrserver.com`): isi QR (kode, nama, jumlah, satuan, kondisi, tanggal) dikirim ke layanan itu saat gambar dimuat. Untuk data yang sensitif, ubah `QR_ISI` menjadi `'kode'` agar hanya kode yang dikirim. Gambar QR juga ikut berubah bila datanya diubah, tetapi stiker yang sudah dicetak tidak ikut berubah.
- Tombol bergambar tidak bisa dibuat otomatis (lihat *Cara Pakai*).
- Nomor terbesar yang dihapus dapat dipakai ulang oleh barang baru berikutnya pada prefiks yang sama.
- Jumlah baris di `Print Barcode` dibatasi `PRINT_ROWS` di `Config.js` (bawaan 150 baris = 450 barang).
- Satuan dan kondisi dibatasi pada daftar di `Config.js`.
- `npm audit` melaporkan 5 kerentanan **tingkat rendah** pada dependensi pengembangan (`jest` → `deepmerge`). Belum ada versi `deepmerge` yang ditambal, dan paket itu hanya dipakai untuk pengujian, tidak ikut ke Google Apps Script. `package.json` memakai `overrides` untuk `glob` dan `minimatch` supaya temuan lain pada rantai Jest tertutup; `npm audit fix --force` sengaja tidak dipakai karena akan menurunkan Jest ke versi 25.

---

## 📁 Struktur Repo

```
.
├── src/
│   ├── v1/Code.gs          # program asli (arsip, tidak diubah)
│   └── v2/
│       ├── Config.js       # nama sheet, sel, aturan, kategori bawaan
│       ├── Core.js         # fungsi murni (kode, validasi, pencarian)
│       ├── Inventaris.js   # menu, CRUD, perawatan data
│       ├── SetupDemo.js    # pembuat sheet demo
│       └── appsscript.json
├── tests/                  # Jest + tiruan SpreadsheetApp
├── docs/
│   ├── CHANGES.md          # perubahan v1 → v2 beserta pengujiannya
│   ├── CHECKLIST-UJI-MANUAL.md
│   └── screenshots/
└── .github/workflows/test.yml
```

---

© 2026 Titan Faranzano. Source code ditampilkan untuk dilihat dan dipelajari; penggunaan ulang tidak diizinkan tanpa izin tertulis.
