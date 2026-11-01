/**
 * Pembuat sheet demo.
 *
 * Jalankan SetupDemo() dari editor Apps Script pada Google Sheets KOSONG: semua sheet
 * (Data Inventaris, Form CRUD, Kategori, Jumlah Tiap Barang, Print Barcode) dibuat
 * lengkap dengan data fiktif. Semua data di file ini rekaan; tidak ada data sekolah.
 */

/** Daftar barang demo: [nama, banyak baris, satuan]. Tiap baris barang berjumlah 1. */
function buildDemoSpec() {
  return [
    ['Meja Guru', 5, 'Unit'],
    ['Kursi Guru', 5, 'Unit'],
    ['Meja Siswa', 12, 'Unit'],
    ['Kursi Siswa', 12, 'Unit'],
    ['Papan Tulis', 3, 'Unit'],
    ['Komputer/Laptop', 4, 'Unit'],
    ['Proyektor + Layar', 2, 'Set'],
    ['Lemari Arsip', 2, 'Unit'],
    ['Rak Buku', 3, 'Unit'],
    ['AC/Kipas Angin', 3, 'Unit'],
    ['Printer', 2, 'Unit'],
    ['Lampu Kelas', 4, 'Buah'],
    ['Jam Dinding', 3, 'Buah'],
    ['Tempat Sampah', 3, 'Buah'],
    // Nama di bawah ini sengaja TIDAK ada di sheet Kategori, untuk memperlihatkan
    // bahwa kode tetap unik (LNY-001, LNY-002, ...).
    ['Karpet', 2, 'Buah'],
    ['Dispenser', 1, 'Unit'],
    ['Galon', 2, 'Buah'],
    ['Tikar', 2, 'Buah']
  ];
}

/** Baris demo lengkap dengan kode dari logika yang sama seperti AddData. Deterministik. */
function buildDemoRows(kategoriMap) {
  const rows = [];
  const kodeSejauhIni = [];
  let urutan = 0;
  buildDemoSpec().forEach(function (spec) {
    const banyak = Number(spec[1]);
    for (let i = 0; i < banyak; i++) {
      const kode = nextKode(prefixFor(String(spec[0]), kategoriMap), kodeSejauhIni);
      kodeSejauhIni.push(kode);
      const kondisi = (urutan + 1) % 9 === 0 ? 'Rusak' : 'Baik';
      const tanggal = new Date(2026, 0, 5 + (urutan % 14));
      rows.push([kode, canonicalNama(String(spec[0]), kategoriMap), 1, spec[2], kondisi, tanggal]);
      urutan++;
    }
  });
  return rows;
}

function SetupDemo() {
  const ui = SpreadsheetApp.getUi();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const daftar = Object.keys(CONFIG.SHEET).map(function (key) { return CONFIG.SHEET[key]; });

  const jawab = ui.alert(
    'Buat sheet demo',
    'Sheet berikut akan dibuat atau DIISI ULANG dengan data demo:\n' + daftar.join(', ') +
      '\n\nIsi lama pada sheet dengan nama yang sama akan terhapus. Lanjutkan?',
    ui.ButtonSet.YES_NO
  );
  if (jawab !== ui.Button.YES) {
    return;
  }

  const sep = argSeparator(ss);
  let data;
  let form;
  try {
    data = _langkah(CONFIG.SHEET.DATA, function () { return _isiSheetData(ss, sep); });
    form = _langkah(CONFIG.SHEET.FORM, function () { return _isiSheetForm(ss); });
    _langkah(CONFIG.SHEET.KATEGORI, function () { return _isiSheetKategori(ss); });
    _langkah(CONFIG.SHEET.REKAP, function () { return _isiSheetRekap(ss, sep); });
    _langkah(CONFIG.SHEET.BARCODE, function () { return _isiSheetBarcode(ss, sep); });
  } catch (error) {
    Logger.log(error && error.stack ? error.stack : error);
    ui.alert('SetupDemo berhenti.\n' + error.message);
    return;
  }

  // Buang sheet bawaan yang kosong
  ['Sheet1', 'Lembar1', 'Sheet 1', 'Lembar 1'].forEach(function (nama) {
    const sheet = ss.getSheetByName(nama);
    if (sheet && ss.getSheets().length > 1 && sheet.getLastRow() === 0) {
      ss.deleteSheet(sheet);
    }
  });

  ss.setActiveSheet(data);
  ss.moveActiveSheet(1);
  ss.setActiveSheet(form);
  ss.moveActiveSheet(1);

  onOpen();
  ui.alert('Sheet demo siap. Buka sheet "' + CONFIG.SHEET.FORM + '" lalu coba menu Inventaris.');
}

/** Jalankan satu langkah pembuatan sheet; jika gagal, pesan error menyebut nama sheet-nya. */
function _langkah(nama, fn) {
  try {
    return fn();
  } catch (error) {
    throw new Error('Gagal membuat sheet "' + nama + '": ' + (error && error.message ? error.message : error));
  }
}

function _siapkanSheet(ss, nama) {
  let sheet = ss.getSheetByName(nama);
  if (!sheet) {
    return ss.insertSheet(nama);
  }
  sheet.clear();
  sheet.setFrozenRows(0);
  sheet.setFrozenColumns(0);
  const semua = sheet.getRange(1, 1, sheet.getMaxRows(), sheet.getMaxColumns());
  semua.clearDataValidations();
  semua.breakApart();
  return sheet;
}

function _gayaHeader(range) {
  range.setFontWeight('bold').setBackground('#1f4e79').setFontColor('#ffffff').setHorizontalAlignment('center');
}

function _validasiDaftar(daftar, bantuan) {
  return SpreadsheetApp.newDataValidation()
    .requireValueInList(daftar, true)
    .setAllowInvalid(false)
    .setHelpText(bantuan)
    .build();
}

function _validasiAngka(bantuan) {
  return SpreadsheetApp.newDataValidation()
    .requireNumberGreaterThan(0)
    .setAllowInvalid(false)
    .setHelpText(bantuan)
    .build();
}

function _isiSheetData(ss, sep) {
  const sheet = _siapkanSheet(ss, CONFIG.SHEET.DATA);
  const rows = buildDemoRows(buildKategoriMap(CONFIG.KATEGORI_BAWAAN));
  const batas = 1000;

  sheet.getRange(1, 1, 1, CONFIG.HEADERS.length).setValues([CONFIG.HEADERS]);
  _gayaHeader(sheet.getRange(1, 1, 1, CONFIG.HEADERS.length));
  sheet.getRange(2, 1, rows.length, 6).setValues(rows);
  sheet.getRange(2, CONFIG.COL.TANGGAL, batas, 1).setNumberFormat(CONFIG.DATE_FORMAT);
  sheet.getRange(2, CONFIG.COL.BARCODE, rows.length, 1).setFormulas(
    rows.map(function (row, i) { return [buildQrFormula(i + 2, sep)]; })
  );

  sheet.getRange(2, CONFIG.COL.JUMLAH, batas, 1).setDataValidation(_validasiAngka('Isi bilangan bulat lebih dari 0.'));
  sheet.getRange(2, CONFIG.COL.SATUAN, batas, 1).setDataValidation(_validasiDaftar(CONFIG.SATUAN, 'Pilih satuan dari daftar.'));
  sheet.getRange(2, CONFIG.COL.KONDISI, batas, 1).setDataValidation(_validasiDaftar(CONFIG.KONDISI, 'Pilih kondisi dari daftar.'));

  sheet.setFrozenRows(1);
  sheet.setColumnWidths(1, 1, 110);
  sheet.setColumnWidths(2, 1, 190);
  sheet.setColumnWidths(3, 1, 70);
  sheet.setColumnWidths(4, 2, 80);
  sheet.setColumnWidths(6, 2, 110);
  return sheet;
}

function _isiSheetForm(ss) {
  const sheet = _siapkanSheet(ss, CONFIG.SHEET.FORM);

  sheet.getRange('A1:F1').merge().setValue('FORM INVENTARIS BARANG').setFontSize(16);
  _gayaHeader(sheet.getRange('A1:F1'));

  const label = [
    'Kode Barang (untuk Cari / Perbarui / Hapus)',
    'Nama Barang',
    'Jumlah',
    'Satuan',
    'Kondisi',
    'Tanggal Masuk (dd/mm/yyyy)'
  ];
  label.forEach(function (teks, i) {
    const row = 4 + i;
    sheet.getRange(row, 1, 1, 2).merge().setValue(teks).setFontWeight('bold').setWrap(true);
    sheet.getRange(row, 3, 1, 3).merge().setBackground('#fff2cc').setBorder(true, true, true, true, false, false);
  });

  sheet.getRange(CONFIG.FORM.JUMLAH).setDataValidation(_validasiAngka('Isi bilangan bulat lebih dari 0.'));
  sheet.getRange(CONFIG.FORM.SATUAN).setDataValidation(_validasiDaftar(CONFIG.SATUAN, 'Pilih satuan dari daftar.'));
  sheet.getRange(CONFIG.FORM.KONDISI).setDataValidation(_validasiDaftar(CONFIG.KONDISI, 'Pilih kondisi dari daftar.'));
  sheet.getRange(CONFIG.FORM.TANGGAL).setNumberFormat(CONFIG.DATE_FORMAT);

  sheet.getRange('A11:F13').merge().setWrap(true).setVerticalAlignment('top').setValue(
    'Cara pakai: isi kolom kuning, lalu pilih menu Inventaris di bagian atas: Tambah barang, Cari barang, ' +
      'Perbarui barang, Hapus barang, atau Bersihkan form. Cari / Perbarui / Hapus memakai Kode Barang. ' +
      'Kode dibuat otomatis saat barang ditambahkan.'
  );

  sheet.setColumnWidths(1, 2, 150);
  sheet.setColumnWidths(3, 3, 110);
  sheet.setRowHeights(4, 6, 32);
  return sheet;
}

function _isiSheetKategori(ss) {
  const sheet = _siapkanSheet(ss, CONFIG.SHEET.KATEGORI);
  sheet.getRange(1, 1, 1, 2).setValues([['Nama Barang', 'Prefiks Kode']]);
  _gayaHeader(sheet.getRange(1, 1, 1, 2));
  sheet.getRange(2, 1, CONFIG.KATEGORI_BAWAAN.length, 2).setValues(CONFIG.KATEGORI_BAWAAN);
  // Dimulai dari baris 2: baris 1 dibekukan, dan sel gabungan tidak boleh terpotong baris beku
  sheet.getRange('D2:G7').merge().setWrap(true).setVerticalAlignment('top').setValue(
    'Tambahkan kategori baru di bawah daftar. Nama harus sama dengan Nama Barang di form ' +
      '(huruf besar/kecil dan spasi ganda tidak berpengaruh). Prefiks 2-5 huruf atau angka. ' +
      'Nama yang belum terdaftar memakai prefiks ' + CONFIG.DEFAULT_PREFIX + '.'
  );
  sheet.setFrozenRows(1);
  sheet.setColumnWidths(1, 1, 200);
  sheet.setColumnWidths(2, 1, 110);
  return sheet;
}

function _isiSheetRekap(ss, sep) {
  const sheet = _siapkanSheet(ss, CONFIG.SHEET.REKAP);
  sheet.getRange(1, 1, 1, 2).setValues([['Nama Barang', 'Total Jumlah']]);
  _gayaHeader(sheet.getRange(1, 1, 1, 2));
  sheet.getRange('A2').setFormula(
    "=QUERY('" + CONFIG.SHEET.DATA + "'!B2:C" + sep +
      ' "select B, sum(C) where B is not null group by B order by B"' + sep + ' 0)'
  );
  sheet.setFrozenRows(1);
  sheet.setColumnWidths(1, 1, 220);
  sheet.setColumnWidths(2, 1, 110);
  return sheet;
}

function _isiSheetBarcode(ss, sep) {
  const sheet = _siapkanSheet(ss, CONFIG.SHEET.BARCODE);
  const kolom = CONFIG.PRINT_COLUMNS;
  const judul = [];
  for (let p = 0; p < kolom; p++) {
    judul.push('Barcode', 'Kode Barang');
  }
  sheet.getRange(1, 1, 1, kolom * 2).setValues([judul]);
  _gayaHeader(sheet.getRange(1, 1, 1, kolom * 2));

  const sumber = "'" + CONFIG.SHEET.DATA + "'!";
  const rumus = [];
  for (let r = 0; r < CONFIG.PRINT_ROWS; r++) {
    const baris = [];
    for (let p = 0; p < kolom; p++) {
      const nomor = '(ROW()-2)*' + kolom + '+' + (p + 1);
      baris.push('=IFERROR(INDEX(' + sumber + 'G$2:G' + sep + ' ' + nomor + ')' + sep + ' "")');
      baris.push('=IFERROR(INDEX(' + sumber + 'A$2:A' + sep + ' ' + nomor + ')' + sep + ' "")');
    }
    rumus.push(baris);
  }
  sheet.getRange(2, 1, CONFIG.PRINT_ROWS, kolom * 2).setFormulas(rumus);

  sheet.setFrozenRows(1);
  sheet.setColumnWidths(1, kolom * 2, 120);
  sheet.setRowHeights(2, CONFIG.PRINT_ROWS, 120);
  return sheet;
}
