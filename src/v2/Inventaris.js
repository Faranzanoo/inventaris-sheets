/**
 * Inventaris Sekolah — v2.
 *
 * Fungsi publik (AddData, SearchData, UpdateData, DeleteData, ClearForm) memakai nama
 * yang sama dengan v1, jadi tombol/gambar yang sudah di-assign ke fungsi tersebut tetap
 * berfungsi. Menu "Inventaris" ditambahkan sebagai alternatif tombol.
 */

/* ------------------------------------------------------------------ */
/* Menu                                                                */
/* ------------------------------------------------------------------ */

function onOpen() {
  const ui = SpreadsheetApp.getUi();
  ui.createMenu('Inventaris')
    .addItem('Tambah barang', 'AddData')
    .addItem('Cari barang', 'SearchData')
    .addItem('Perbarui barang', 'UpdateData')
    .addItem('Hapus barang', 'DeleteData')
    .addItem('Bersihkan form', 'ClearForm')
    .addSeparator()
    .addSubMenu(
      ui.createMenu('Perawatan data')
        .addItem('Cek kode ganda', 'CekKodeGanda')
        .addItem('Bekukan kode (migrasi dari v1)', 'BekukanKode')
    )
    .addToUi();
}

/* ------------------------------------------------------------------ */
/* Pembantu (internal)                                                 */
/* ------------------------------------------------------------------ */

function _getSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const form = ss.getSheetByName(CONFIG.SHEET.FORM);
  const db = ss.getSheetByName(CONFIG.SHEET.DATA);
  if (!form || !db) {
    throw new Error('Sheet "' + CONFIG.SHEET.FORM + '" atau "' + CONFIG.SHEET.DATA + '" tidak ditemukan.');
  }
  return { ss: ss, form: form, db: db };
}

/** Jalankan aksi dan tampilkan error apa adanya ke pengguna, bukan gagal diam-diam. */
function _run(aksi) {
  const ui = SpreadsheetApp.getUi();
  try {
    aksi(ui);
  } catch (error) {
    Logger.log(error && error.stack ? error.stack : error);
    ui.alert('Terjadi kesalahan: ' + (error && error.message ? error.message : error));
  }
}

/** Cegah dua pengguna mengubah data pada saat yang sama. */
function _withLock(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(CONFIG.LOCK_TIMEOUT_MS);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

function _readForm(form) {
  return {
    kode: form.getRange(CONFIG.FORM.KODE).getValue(),
    nama: form.getRange(CONFIG.FORM.NAMA).getValue(),
    jumlah: form.getRange(CONFIG.FORM.JUMLAH).getValue(),
    satuan: form.getRange(CONFIG.FORM.SATUAN).getValue(),
    kondisi: form.getRange(CONFIG.FORM.KONDISI).getValue(),
    tanggal: form.getRange(CONFIG.FORM.TANGGAL).getValue()
  };
}

/** Nilai kolom kode untuk seluruh baris data (tanpa header). */
function _readKodeValues(db) {
  const last = db.getLastRow();
  return last < 2 ? [] : db.getRange(2, CONFIG.COL.KODE, last - 1, 1).getValues();
}

/** Peta kategori dari sheet "Kategori"; jika sheet belum ada, dipakai daftar bawaan. */
function _kategoriMap(ss) {
  const sheet = ss.getSheetByName(CONFIG.SHEET.KATEGORI);
  const last = sheet ? sheet.getLastRow() : 0;
  const rows = last >= 2 ? sheet.getRange(2, 1, last - 1, 2).getValues() : CONFIG.KATEGORI_BAWAAN;
  return buildKategoriMap(rows);
}

/* ------------------------------------------------------------------ */
/* CRUD                                                                */
/* ------------------------------------------------------------------ */

function AddData() {
  _run(function (ui) {
    const sheets = _getSheets();
    const hasil = validateBarang(_readForm(sheets.form), new Date());
    if (!hasil.ok) {
      ui.alert(hasil.errors.join('\n'));
      return;
    }
    const barang = hasil.value;

    const kode = _withLock(function () {
      const map = _kategoriMap(sheets.ss);
      const kodeBaru = nextKode(
        prefixFor(barang.nama, map),
        _readKodeValues(sheets.db).map(function (row) { return row[0]; })
      );
      const row = Math.max(sheets.db.getLastRow(), 1) + 1;

      // Kode disimpan sebagai NILAI TETAP, bukan rumus, sehingga tidak berubah
      // ketika baris dihapus atau diurutkan.
      sheets.db.getRange(row, 1, 1, 6).setValues([[
        kodeBaru,
        canonicalNama(barang.nama, map),
        barang.jumlah,
        barang.satuan,
        barang.kondisi,
        barang.tanggal
      ]]);
      sheets.db.getRange(row, CONFIG.COL.TANGGAL).setNumberFormat(CONFIG.DATE_FORMAT);
      sheets.db.getRange(row, CONFIG.COL.BARCODE).setFormula(buildQrFormula(row, argSeparator(sheets.ss)));
      return kodeBaru;
    });

    ui.alert('Data berhasil ditambahkan dengan kode ' + kode + '.');
    ClearForm();
  });
}

function SearchData() {
  _run(function (ui) {
    const sheets = _getSheets();
    const kode = normalizeKode(sheets.form.getRange(CONFIG.FORM.KODE).getValue());
    if (!kode) {
      ui.alert('Masukkan Kode Barang di ' + CONFIG.FORM.KODE + '.');
      return;
    }

    const last = sheets.db.getLastRow();
    if (last < 2) {
      ui.alert('Database kosong.');
      return;
    }

    const rows = sheets.db.getRange(2, 1, last - 1, 6).getValues();
    const index = findKodeIndex(rows, kode);
    if (index === -1) {
      ui.alert('Data tidak ditemukan.');
      return;
    }

    const barang = rows[index];
    sheets.form.getRange(CONFIG.FORM.NAMA).setValue(barang[CONFIG.COL.NAMA - 1]);
    sheets.form.getRange(CONFIG.FORM.JUMLAH).setValue(barang[CONFIG.COL.JUMLAH - 1]);
    sheets.form.getRange(CONFIG.FORM.SATUAN).setValue(barang[CONFIG.COL.SATUAN - 1]);
    sheets.form.getRange(CONFIG.FORM.KONDISI).setValue(barang[CONFIG.COL.KONDISI - 1]);
    sheets.form.getRange(CONFIG.FORM.TANGGAL).setNumberFormat(CONFIG.DATE_FORMAT);
    sheets.form.getRange(CONFIG.FORM.TANGGAL).setValue(barang[CONFIG.COL.TANGGAL - 1]);
    ui.alert('Data ditemukan.');
  });
}

function UpdateData() {
  _run(function (ui) {
    const sheets = _getSheets();
    const input = _readForm(sheets.form);
    const kode = normalizeKode(input.kode);
    if (!kode) {
      ui.alert('Isi Kode Barang di ' + CONFIG.FORM.KODE + '.');
      return;
    }
    const hasil = validateBarang(input, new Date());
    if (!hasil.ok) {
      ui.alert(hasil.errors.join('\n'));
      return;
    }
    const barang = hasil.value;

    const pesan = _withLock(function () {
      const index = findKodeIndex(_readKodeValues(sheets.db), kode);
      if (index === -1) {
        return 'Data tidak ditemukan.';
      }
      const row = index + 2;
      const map = _kategoriMap(sheets.ss);
      const nama = canonicalNama(barang.nama, map);

      sheets.db.getRange(row, CONFIG.COL.NAMA, 1, 5).setValues([[
        nama, barang.jumlah, barang.satuan, barang.kondisi, barang.tanggal
      ]]);
      sheets.db.getRange(row, CONFIG.COL.TANGGAL).setNumberFormat(CONFIG.DATE_FORMAT);

      // Kode adalah identitas permanen (mungkin sudah tertempel sebagai stiker),
      // jadi TIDAK berubah walau nama diganti.
      let hasilPesan = 'Data ' + kode + ' berhasil diperbarui.';
      if (kode.split('-')[0] !== prefixFor(nama, map)) {
        hasilPesan += '\nCatatan: kode tetap ' + kode + ' walau kategori nama berubah.';
      }
      return hasilPesan;
    });

    ui.alert(pesan);
  });
}

function DeleteData() {
  _run(function (ui) {
    const sheets = _getSheets();
    const kode = normalizeKode(sheets.form.getRange(CONFIG.FORM.KODE).getValue());
    if (!kode) {
      ui.alert('Isi Kode Barang di ' + CONFIG.FORM.KODE + '.');
      return;
    }

    const last = sheets.db.getLastRow();
    if (last < 2) {
      ui.alert('Database kosong.');
      return;
    }

    const rows = sheets.db.getRange(2, 1, last - 1, 2).getValues();
    const awal = findKodeIndex(rows, kode);
    if (awal === -1) {
      ui.alert('Data tidak ditemukan.');
      return;
    }

    const jawab = ui.alert(
      'Hapus barang',
      'Hapus ' + kode + ' - ' + rows[awal][1] + '?\nUntuk memulihkan, gunakan Riwayat versi Google Sheets.',
      ui.ButtonSet.YES_NO
    );
    if (jawab !== ui.Button.YES) {
      return;
    }

    const terhapus = _withLock(function () {
      // Cari ulang di dalam kunci: baris bisa sudah bergeser sejak dialog dibuka
      const index = findKodeIndex(_readKodeValues(sheets.db), kode);
      if (index === -1) {
        return false;
      }
      sheets.db.deleteRow(index + 2);
      return true;
    });

    ui.alert(terhapus ? 'Data berhasil dihapus.' : 'Data tidak ditemukan.');
    if (terhapus) {
      ClearForm();
    }
  });
}

function ClearForm() {
  const form = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEET.FORM);
  form.getRange(CONFIG.FORM.RANGE_BERSIH).clearContent();
}

/* ------------------------------------------------------------------ */
/* Perawatan data                                                      */
/* ------------------------------------------------------------------ */

/** Laporkan kode yang dipakai lebih dari satu barang. */
function CekKodeGanda() {
  _run(function (ui) {
    const sheets = _getSheets();
    const ganda = findDuplicateKodes(_readKodeValues(sheets.db));
    const daftar = Object.keys(ganda);
    if (daftar.length === 0) {
      ui.alert('Tidak ada kode ganda.');
      return;
    }
    const baris = daftar.slice(0, 20).map(function (kode) { return kode + ' (' + ganda[kode] + ' barang)'; });
    ui.alert(
      'Ditemukan ' + daftar.length + ' kode ganda:\n' + baris.join('\n') + (daftar.length > 20 ? '\n...' : '')
    );
  });
}

/**
 * Migrasi dari v1: ubah kolom kode dari rumus menjadi nilai tetap supaya nomor
 * tidak bergeser lagi saat baris dihapus atau diurutkan. Kode ganda yang sudah ada
 * tidak diubah (gunakan CekKodeGanda untuk melihatnya).
 */
function BekukanKode() {
  _run(function (ui) {
    const sheets = _getSheets();
    const last = sheets.db.getLastRow();
    if (last < 2) {
      ui.alert('Database kosong.');
      return;
    }

    const jawab = ui.alert(
      'Bekukan kode',
      'Kolom Kode Barang akan diubah dari rumus menjadi nilai tetap.\nBuat salinan sheet terlebih dahulu. Lanjutkan?',
      ui.ButtonSet.YES_NO
    );
    if (jawab !== ui.Button.YES) {
      return;
    }

    _withLock(function () {
      const range = sheets.db.getRange(2, CONFIG.COL.KODE, last - 1, 1);
      range.setValues(range.getValues());
    });
    ui.alert('Selesai. ' + (last - 1) + ' kode telah dibekukan.');
  });
}
