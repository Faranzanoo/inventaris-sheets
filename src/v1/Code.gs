// HELPERS
function _getArgSep(){
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const locale = ss.getSpreadsheetLocale ? ss.getSpreadsheetLocale() : Session.getActiveUserLocale();
  return (typeof locale==='string' && locale.toLowerCase().startsWith('en')) ? "," : ";";
}

// ADD DATA
function AddData() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const form = ss.getSheetByName("Form CRUD");
  const db = ss.getSheetByName("Data Inventaris");
  const sep = _getArgSep();

  const nama = form.getRange("C5").getValue();
  const jumlah = form.getRange("C6").getValue();
  const satuan = form.getRange("C7").getValue();
  const kondisi = form.getRange("C8").getValue();
  const tanggal = form.getRange("C9").getDisplayValue().trim();

  if (!nama) {
    SpreadsheetApp.getUi().alert("Nama Barang harus diisi!");
    return;
  }

  // append row: kolom A..G => [kode, nama, jumlah, satuan, kondisi, tanggal, barcode]
  db.appendRow(["", nama, jumlah, satuan, kondisi, tanggal, ""]);
  const row = db.getLastRow();

  // COUNTIF part: hitung jumlah nama yang sama sampai baris sekarang (dipakai untuk nomor urut)
  const countIfPart = `COUNTIF(B$2:B${row}${sep}B${row})`;

  // KODE OTOMATIS dengan IFERROR fallback ke "LNY"
  const kodeFormula =
`=IFERROR(
  SWITCH(
    B${row}${sep}
    "Meja Guru"${sep}"MGR"${sep}
    "Kursi Guru"${sep}"KGR"${sep}
    "Meja Siswa"${sep}"MSW"${sep}
    "Kursi Siswa"${sep}"KSW"${sep}
    "Papan Tulis"${sep}"PBT"${sep}
    "Komputer/Laptop"${sep}"KML"${sep}
    "Proyektor + Layar"${sep}"PRY"${sep}
    "Lemari Arsip"${sep}"LMA"${sep}
    "Rak Buku"${sep}"RKB"${sep}
    "AC/Kipas Angin"${sep}"ACK"${sep}
    "Rak Piala"${sep}"RKP"${sep}
    "Loker Guru"${sep}"LKG"${sep}
    "Kulkas"${sep}"KLK"${sep}
    "Sound Speaker"${sep}"SSD"${sep}
    "Lemari Etalase"${sep}"LEU"${sep}
    "Kotak P3K"${sep}"P3K"${sep}
    "LAINNYA"${sep}"LNY"
  )${sep}"LNY"
 ) & "-" & TEXT(${countIfPart}${sep}"000")`;

  Logger.log("Set kode formula (Add) row %s : %s", row, kodeFormula);
  db.getRange(row, 1).setFormula(kodeFormula);

  // BARCODE (QR) — pastikan juga pakai sep sebelum format TEXT
  const qrFormula =
`=IMAGE(
  "https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=" &
  ENCODEURL(
    "Kode Barang: " & A${row} & CHAR(10) &
    "Nama Barang: " & B${row} & CHAR(10) &
    "Jumlah: " & C${row} & CHAR(10) &
    "Satuan: " & D${row} & CHAR(10) &
    "Kondisi: " & E${row} & CHAR(10) &
    "Tanggal Masuk: " & TEXT(F${row}${sep}"dd/mm/yyyy")
  )
)`;
  Logger.log("Set QR formula (Add) row %s : %s", row, qrFormula);
  db.getRange(row, 7).setFormula(qrFormula);

  SpreadsheetApp.getUi().alert("Data berhasil ditambahkan.");
  ClearForm();
}

// SEARCH
function SearchData() {
  const form = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Form CRUD");
  const db = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Data Inventaris");

  const kode = form.getRange("C4").getValue();
  if (!kode) { SpreadsheetApp.getUi().alert("Masukkan Kode di C4."); return; }

  const last = db.getLastRow();
  if (last < 2) { SpreadsheetApp.getUi().alert("Database kosong."); return; }

  const data = db.getRange(2,1,last-1,7).getValues();

  for (let i=0;i<data.length;i++){
    if (data[i][0] === kode){
      form.getRange("C5").setValue(data[i][1]);
      form.getRange("C6").setValue(data[i][2]);
      form.getRange("C7").setValue(data[i][3]);
      form.getRange("C8").setValue(data[i][4]);
      form.getRange("C9").setValue(data[i][5]);
      SpreadsheetApp.getUi().alert("Data ditemukan.");
      return;
    }
  }

  SpreadsheetApp.getUi().alert("Data tidak ditemukan.");
}

// UPDATE
function UpdateData() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const form = ss.getSheetByName("Form CRUD");
  const db = ss.getSheetByName("Data Inventaris");
  const sep = _getArgSep();

  const kode = form.getRange("C4").getValue();
  if (!kode) { SpreadsheetApp.getUi().alert("Isi Kode di C4."); return; }

  const last = db.getLastRow();
  if (last < 2) { SpreadsheetApp.getUi().alert("Database kosong."); return; }

  const data = db.getRange(2,1,last-1,7).getValues();

  for (let i=0;i<data.length;i++){
    if (data[i][0] === kode){
      const r = i+2;
      const tanggal = form.getRange("C9").getDisplayValue().trim();

      db.getRange(r,2,1,5).setValues([[ 
        form.getRange("C5").getValue(),
        form.getRange("C6").getValue(),
        form.getRange("C7").getValue(),
        form.getRange("C8").getValue(),
        tanggal
      ]]);

      const countIfPart = `COUNTIF(B$2:B${r}${sep}B${r})`;

      const kodeFormula =
`=IFERROR(
  SWITCH(
    B${r}${sep}
    "Meja Guru"${sep}"MGR"${sep}
    "Kursi Guru"${sep}"KGR"${sep}
    "Meja Siswa"${sep}"MSW"${sep}
    "Kursi Siswa"${sep}"KSW"${sep}
    "Papan Tulis"${sep}"PBT"${sep}
    "Komputer/Laptop"${sep}"KML"${sep}
    "Proyektor + Layar"${sep}"PRY"${sep}
    "Lemari Arsip"${sep}"LMA"${sep}
    "Rak Buku"${sep}"RKB"${sep}
    "AC/Kipas Angin"${sep}"ACK"${sep}
    "Rak Piala"${sep}"RKP"${sep}
    "Loker Guru"${sep}"LKG"${sep}
    "Kulkas"${sep}"KLK"${sep}
    "Sound Speaker"${sep}"SSD"${sep}
    "Lemari Etalase"${sep}"LEU"${sep}
    "Kotak P3K"${sep}"P3K"${sep}
    "LAINNYA"${sep}"LNY"
  )${sep}"LNY"
 ) & "-" & TEXT(${countIfPart}${sep}"000")`;

      Logger.log("Set kode formula (Update) row %s : %s", r, kodeFormula);
      db.getRange(r, 1).setFormula(kodeFormula);

      const qrFormula =
`=IMAGE(
  "https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=" &
  ENCODEURL(
    "Kode Barang: " & A${r} & CHAR(10) &
    "Nama Barang: " & B${r} & CHAR(10) &
    "Jumlah: " & C${r} & CHAR(10) &
    "Satuan: " & D${r} & CHAR(10) &
    "Kondisi: " & E${r} & CHAR(10) &
    "Tanggal Masuk: " & TEXT(F${r}${sep}"dd/mm/yyyy")
  )
)`;
      Logger.log("Set QR formula (Update) row %s : %s", r, qrFormula);
      db.getRange(r,7).setFormula(qrFormula);

      SpreadsheetApp.getUi().alert("Data berhasil diupdate.");
      return;
    }
  }

  SpreadsheetApp.getUi().alert("Data tidak ditemukan.");
}

// DELETE
function DeleteData() {
  const form = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Form CRUD");
  const db = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Data Inventaris");

  const kode = form.getRange("C4").getValue();
  if (!kode) { SpreadsheetApp.getUi().alert("Isi Kode di C4."); return; }

  const last = db.getLastRow();
  if (last < 2) { SpreadsheetApp.getUi().alert("Database kosong."); return; }

  const data = db.getRange(2,1,last-1,1).getValues();

  for (let i=0;i<data.length;i++){
    if (data[i][0] === kode){ 
      db.deleteRow(i+2); 
      SpreadsheetApp.getUi().alert("Data berhasil dihapus."); 
      ClearForm(); 
      return; 
    }
  }

  SpreadsheetApp.getUi().alert("Data tidak ditemukan.");
}

// CLEAR
function ClearForm() {
  const form = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Form CRUD");
  form.getRange("C4:C9").clearContent();
}
