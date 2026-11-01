# Perubahan v1 → v2

v1 (`src/v1/Code.gs`) adalah program asli dan disimpan **tanpa perubahan** sebagai arsip.
v2 (`src/v2/`) memperbaiki kelemahan yang ditemukan saat kode ditinjau, tanpa mengubah
tata letak sheet atau cara pakainya: nama fungsi (`AddData`, `SearchData`, `UpdateData`,
`DeleteData`, `ClearForm`), kolom data, dan alamat sel form tetap sama.

## Masalah di v1 dan perbaikannya

| # | Masalah di v1 | Dampak | Perbaikan di v2 | Dibuktikan oleh tes |
|---|---|---|---|---|
| 1 | Nomor urut dihitung per **nama barang**, sedangkan prefiks per **kategori**. Semua nama di luar 16 daftar `SWITCH` memakai prefiks `LNY` | Barang yang berbeda (mis. Karpet dan Dispenser) sama-sama berkode `LNY-001`, sehingga pencarian dan QR tidak bisa mengenali barang dengan tepat | Nomor dihitung per **prefiks**: nomor terbesar yang sudah ada + 1 | `v1-vs-v2.test.js`, `crud.test.js` |
| 2 | Kode berupa **rumus** yang bergantung pada posisi baris (`COUNTIF` sampai baris itu) | Setelah baris dihapus atau data diurutkan, nomor barang lain bergeser, sehingga stiker yang sudah ditempel tidak cocok lagi | Kode disimpan sebagai **nilai tetap** saat barang ditambahkan | `v1-vs-v2.test.js`, `crud.test.js` |
| 3 | Daftar kategori tertanam di dalam rumus (ditulis dua kali, di ADD dan UPDATE) | Menambah kategori berarti mengubah kode di dua tempat | Sheet **Kategori** (nama → prefiks); admin cukup menambah baris | `core.test.js`, `crud.test.js` |
| 4 | Nama tidak dirapikan (` Ember` dan `Ember` dianggap berbeda; huruf besar/kecil tidak diseragamkan) | Barang yang sama terpecah menjadi dua kelompok | Spasi dirapikan, nama dicocokkan tanpa peduli huruf besar/kecil, dan ditulis dengan nama resmi dari sheet Kategori | `core.test.js`, `crud.test.js` |
| 5 | Tidak ada validasi: jumlah boleh teks, UPDATE bisa mengosongkan nama | Data tidak konsisten | Validasi jumlah (bilangan bulat > 0), satuan, kondisi, dan tanggal. Data tidak ditulis jika ada yang salah | `core.test.js`, `crud.test.js` |
| 6 | DELETE langsung menghapus | Salah klik menghapus barang | Dialog konfirmasi Ya/Tidak | `crud.test.js` |
| 7 | SEARCH membandingkan persis | `mgr-001` atau kode dengan spasi tidak ditemukan | Pencarian tidak peka huruf besar/kecil dan spasi | `crud.test.js` |
| 8 | `appendRow` lalu `getLastRow` tanpa pengaman | Dua pengguna yang menambah barang bersamaan bisa menimpa baris yang salah | `LockService` pada operasi yang mengubah data, dan kunci selalu dilepas walau terjadi error | `crud.test.js` |
| 9 | UPDATE membuat ulang kode, sehingga kode berubah saat nama diganti | Kode di C4 menjadi usang | Kode adalah identitas permanen dan tidak berubah | `crud.test.js` |
| 10 | (Tidak diubah) QR memuat kode, nama, jumlah, satuan, kondisi, dan tanggal masuk | Isi QR dikirim ke layanan pihak ketiga, dan stiker yang sudah dicetak tidak ikut berubah bila data berubah | Perilaku **dipertahankan seperti v1** agar program tetap sama. Tersedia opsi `QR_ISI: 'kode'` untuk QR yang hanya berisi kode | `core.test.js` |
| 11 | Tanggal disimpan sebagai teks (`getDisplayValue`) | Tidak bisa diurutkan atau difilter sebagai tanggal | Disimpan sebagai tanggal sungguhan | `crud.test.js` |
| 12 | Pemisah argumen rumus (`,` atau `;`) ditentukan oleh locale di dua fungsi yang terpisah | Duplikasi, mudah salah | Satu fungsi `argSeparator` dipakai semua rumus (kode kini nilai tetap, jadi tidak lagi memakai rumus) | `core.test.js` |

### Skala masalah #1 dan #2 pada data demo

Simulasi logika rumus v1 pada 70 barang demo yang sama menghasilkan **3 kode ganda**
(`LNY-001`, `LNY-002`, `LNY-003`) yang melibatkan **18 dari 70 barang (26%)**. Pada v2,
semua 70 kode unik. Rumus v1 tidak bisa dijalankan di luar Google Sheets, jadi angka ini
berasal dari simulasi logikanya (prefiks diambil langsung dari `src/v1/Code.gs`), bukan dari
eksekusi di Google Sheets.

## Fitur tambahan di v2

- Menu **Inventaris** (tombol lama tetap berfungsi bila sudah ada)
- **Cek kode ganda** dan **Bekukan kode** untuk memigrasikan sheet v1
- **SetupDemo()**: membuat seluruh sheet demo dengan data fiktif dalam satu kali jalan
- Rekap `Jumlah Tiap Barang` memakai `QUERY` (tanpa pivot manual) dan `Print Barcode` untuk mencetak stiker
- Pesan kesalahan ditampilkan ke pengguna, tidak gagal diam-diam

## Perilaku yang perlu diketahui

- Nomor kode dihitung dari nomor terbesar yang **masih ada** + 1. Jika barang dengan nomor
  tertinggi di sebuah kategori dihapus, nomor itu dipakai lagi untuk barang berikutnya.
  Itu wajar karena barang yang dihapus tidak lagi memakai stikernya.
- Barang yang namanya diganti ke kategori lain **tetap** memakai kode lama
  (kode adalah identitas, bukan deskripsi).

## Yang tidak bisa dibuktikan oleh tes otomatis

Tes memakai tiruan Google Sheets dan memeriksa API terhadap definisi tipe resmi
(`@types/google-apps-script`). Perilaku nyata di Google Sheets (tampilan, izin, rumus
`QUERY`/`INDEX`, gambar QR) harus dicoba langsung. Gunakan
[CHECKLIST-UJI-MANUAL.md](CHECKLIST-UJI-MANUAL.md).
