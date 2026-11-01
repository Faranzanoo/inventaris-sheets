# Checklist uji manual di Google Sheets

Tes otomatis tidak bisa menjalankan Google Sheets. Lakukan ini sekali pada Google Sheets
**kosong** (bukan sheet yang sedang dipakai) setelah menyalin kode v2.

## Persiapan
- [ ] Buat Google Sheets kosong, lalu **Ekstensi → Apps Script**
- [ ] Buat 4 file skrip (`Config`, `Core`, `Inventaris`, `SetupDemo`) dan salin isi dari `src/v2/`
- [ ] Di **Setelan proyek**, centang *Tampilkan file manifes "appsscript.json"*, lalu salin isi `src/v2/appsscript.json`
- [ ] Jalankan `SetupDemo` dari editor, setujui izin, lalu pilih **Ya** pada dialog

## Sheet demo
- [ ] Muncul 5 sheet: Form CRUD, Data Inventaris, Kategori, Jumlah Tiap Barang, Print Barcode
- [ ] Data Inventaris berisi 70 barang; kolom G menampilkan gambar QR
- [ ] Jumlah Tiap Barang menampilkan rekap per nama barang (rumus `QUERY` berjalan)
- [ ] Print Barcode menampilkan QR dan kode, tiga pasang per baris
- [ ] Kolom Satuan dan Kondisi punya dropdown; kolom Jumlah menolak huruf

## Alur form
- [ ] Muat ulang sheet: muncul menu **Inventaris**
- [ ] **Tambah**: isi nama `Meja Guru`, jumlah `1`, satuan `Unit`, kondisi `Baik` → kode `MGR-006`
- [ ] Tambah nama `Karpet Merah` (tidak terdaftar) → kode `LNY-008`; tambah lagi `Dispenser Baru` → `LNY-009`
- [ ] **Cari**: isi kode `mgr-006` (huruf kecil) → form terisi
- [ ] **Perbarui**: ubah jumlah lalu perbarui → baris berubah, kode tetap
- [ ] **Hapus**: muncul konfirmasi; jawab Tidak → data tetap; jawab Ya → data terhapus
- [ ] Hapus barang di tengah (mis. `MGR-002`) → kode `MGR-003` dan seterusnya **tidak** bergeser
- [ ] Isi jumlah `0` atau tanggal `31/02/2026` → pesan kesalahan, tidak ada baris baru
- [ ] Tambah kategori baru di sheet **Kategori**, tambah barangnya → prefiks baru dipakai
- [ ] Urutkan Data Inventaris menurut nama → kode tidak berubah

## Perawatan
- [ ] **Perawatan data → Cek kode ganda** → "Tidak ada kode ganda"
- [ ] Salin sheet, ketik kode ganda manual, jalankan lagi → kode ganda dilaporkan

## Catatan hasil
Tuliskan tanggal uji, hasil tiap butir, dan screenshot di `docs/screenshots/`.
