/**
 * Fungsi murni (tanpa akses ke Google Sheets): normalisasi, pembuatan kode,
 * validasi, dan pencarian. Dipisahkan dari kode yang menyentuh Sheets supaya
 * bisa diuji otomatis di luar Google.
 */

/** Rapikan teks: ubah null jadi "", rapatkan spasi ganda, dan pangkas ujungnya. */
function normalizeNama(value) {
  const text = value === null || value === undefined ? '' : String(value);
  return text.replace(/\s+/g, ' ').trim();
}

/** Kode dibandingkan tanpa peduli spasi dan huruf besar/kecil. */
function normalizeKode(value) {
  return normalizeNama(value).toUpperCase();
}

/**
 * Ubah isi sheet "Kategori" ([[nama, prefiks], ...]) menjadi peta pencarian.
 * Kunci peta adalah nama dalam huruf kecil, sehingga pencarian tidak peka huruf.
 */
function buildKategoriMap(rows) {
  const map = {};
  (rows || []).forEach(function (row) {
    const nama = normalizeNama(row[0]);
    const prefix = normalizeNama(row[1]).toUpperCase();
    if (nama && /^[A-Z0-9]{2,5}$/.test(prefix)) {
      map[nama.toLowerCase()] = { nama: nama, prefix: prefix };
    }
  });
  return map;
}

/** Prefiks kode untuk sebuah nama barang; nama yang belum terdaftar memakai prefiks bawaan. */
function prefixFor(nama, kategoriMap) {
  const entry = kategoriMap[normalizeNama(nama).toLowerCase()];
  return entry ? entry.prefix : CONFIG.DEFAULT_PREFIX;
}

/** Penulisan nama yang resmi (sesuai sheet "Kategori") jika terdaftar. */
function canonicalNama(nama, kategoriMap) {
  const entry = kategoriMap[normalizeNama(nama).toLowerCase()];
  return entry ? entry.nama : normalizeNama(nama);
}

/**
 * Kode berikutnya untuk sebuah prefiks: nomor terbesar yang sudah ada + 1.
 * Nomor dihitung per PREFIKS (bukan per nama), jadi tidak mungkin ada dua
 * barang berbeda dengan kode sama.
 */
function nextKode(prefix, existingKodes) {
  const pattern = new RegExp('^' + prefix + '-(\\d+)$');
  let max = 0;
  existingKodes.forEach(function (kode) {
    const match = pattern.exec(normalizeKode(kode));
    if (match) {
      max = Math.max(max, parseInt(match[1], 10));
    }
  });
  const nomor = max + 1;
  return prefix + '-' + (nomor < 1000 ? ('000' + nomor).slice(-3) : String(nomor));
}

/**
 * Terima Date atau teks "dd/mm/yyyy". Kembalikan Date, atau null jika tidak valid
 * (termasuk tanggal yang tidak ada seperti 31/02/2026).
 */
function parseTanggal(value) {
  if (Object.prototype.toString.call(value) === '[object Date]') {
    return isNaN(value.getTime()) ? null : value;
  }
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(normalizeNama(value));
  if (!match) {
    return null;
  }
  const hari = parseInt(match[1], 10);
  const bulan = parseInt(match[2], 10);
  const tahun = parseInt(match[3], 10);
  const date = new Date(tahun, bulan - 1, hari);
  const sama = date.getFullYear() === tahun && date.getMonth() === bulan - 1 && date.getDate() === hari;
  return sama ? date : null;
}

function _cariDiDaftar(daftar, nilai) {
  const target = normalizeNama(nilai).toLowerCase();
  return daftar.find(function (item) { return item.toLowerCase() === target; });
}

/**
 * Validasi isian form. Mengembalikan {ok, errors, value}; value berisi data yang
 * sudah dirapikan dan siap disimpan. Tanggal kosong berarti "hari ini".
 */
function validateBarang(input, today) {
  const errors = [];

  const nama = normalizeNama(input.nama);
  if (!nama) {
    errors.push('Nama Barang harus diisi.');
  } else if (nama.length > 100) {
    errors.push('Nama Barang maksimal 100 karakter.');
  }

  const jumlah = Number(input.jumlah);
  const jumlahKosong = input.jumlah === '' || input.jumlah === null || input.jumlah === undefined;
  if (jumlahKosong || !isFinite(jumlah) || jumlah <= 0 || Math.floor(jumlah) !== jumlah) {
    errors.push('Jumlah harus berupa bilangan bulat lebih dari 0.');
  }

  const satuan = _cariDiDaftar(CONFIG.SATUAN, input.satuan);
  if (!satuan) {
    errors.push('Satuan harus salah satu dari: ' + CONFIG.SATUAN.join(', ') + '.');
  }

  const kondisi = _cariDiDaftar(CONFIG.KONDISI, input.kondisi);
  if (!kondisi) {
    errors.push('Kondisi harus salah satu dari: ' + CONFIG.KONDISI.join(', ') + '.');
  }

  let tanggal = today;
  const tanggalKosong = input.tanggal === '' || input.tanggal === null || input.tanggal === undefined;
  if (!tanggalKosong) {
    tanggal = parseTanggal(input.tanggal);
    if (!tanggal) {
      errors.push('Tanggal Masuk tidak valid. Gunakan format dd/mm/yyyy.');
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors: errors, value: null };
  }
  return {
    ok: true,
    errors: [],
    value: { nama: nama, jumlah: jumlah, satuan: satuan, kondisi: kondisi, tanggal: tanggal }
  };
}

/** Indeks baris (dari 0) yang kodenya cocok, atau -1. values = hasil getValues() kolom kode. */
function findKodeIndex(values, kode) {
  const target = normalizeKode(kode);
  if (!target) {
    return -1;
  }
  for (let i = 0; i < values.length; i++) {
    if (normalizeKode(values[i][0]) === target) {
      return i;
    }
  }
  return -1;
}

/** Daftar kode yang dipakai lebih dari satu baris: {kode: jumlahBaris}. */
function findDuplicateKodes(values) {
  const hitung = {};
  values.forEach(function (row) {
    const kode = normalizeKode(row[0]);
    if (kode) {
      hitung[kode] = (hitung[kode] || 0) + 1;
    }
  });
  const ganda = {};
  Object.keys(hitung).forEach(function (kode) {
    if (hitung[kode] > 1) {
      ganda[kode] = hitung[kode];
    }
  });
  return ganda;
}

/**
 * Rumus QR untuk sebuah baris. Dengan QR_ISI = 'lengkap' isinya sama seperti v1:
 * kode, nama, jumlah, satuan, kondisi, dan tanggal masuk. Rumusnya merujuk ke sel pada
 * baris itu, jadi gambar QR ikut berubah ketika datanya diubah. `sep` adalah pemisah
 * argumen rumus sesuai locale (lihat argSeparator).
 */
function buildQrFormula(row, sep) {
  const awal = '=IMAGE("' + CONFIG.QR_URL + '" & ENCODEURL(';
  if (CONFIG.QR_ISI === 'kode') {
    return awal + 'A' + row + '))';
  }
  const pemisah = sep || ',';
  return awal +
    '"Kode Barang: " & A' + row + ' & CHAR(10) & ' +
    '"Nama Barang: " & B' + row + ' & CHAR(10) & ' +
    '"Jumlah: " & C' + row + ' & CHAR(10) & ' +
    '"Satuan: " & D' + row + ' & CHAR(10) & ' +
    '"Kondisi: " & E' + row + ' & CHAR(10) & ' +
    '"Tanggal Masuk: " & TEXT(F' + row + pemisah + '"dd/mm/yyyy")' +
    '))';
}

/** Pemisah argumen rumus mengikuti locale spreadsheet (sama seperti v1, terbukti bekerja). */
function argSeparator(spreadsheet) {
  const locale = spreadsheet.getSpreadsheetLocale ? spreadsheet.getSpreadsheetLocale() : Session.getActiveUserLocale();
  return typeof locale === 'string' && locale.toLowerCase().indexOf('en') === 0 ? ',' : ';';
}
