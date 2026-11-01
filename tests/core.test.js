const { createEnv } = require('./helpers/mockSheets');

describe('Core: normalisasi', () => {
  const env = createEnv();
  const { ctx } = env;

  test('normalizeNama merapikan spasi dan menangani null', () => {
    expect(ctx.normalizeNama('  Meja   Guru ')).toBe('Meja Guru');
    expect(ctx.normalizeNama(null)).toBe('');
    expect(ctx.normalizeNama(undefined)).toBe('');
    expect(ctx.normalizeNama(123)).toBe('123');
  });

  test('normalizeKode tidak peka huruf besar/kecil dan spasi', () => {
    expect(ctx.normalizeKode('  mgr-001 ')).toBe('MGR-001');
  });
});

describe('Core: kategori dan prefiks', () => {
  const env = createEnv();
  const map = env.eval('buildKategoriMap(CONFIG.KATEGORI_BAWAAN)');

  test('nama terdaftar mendapat prefiksnya, tanpa peduli huruf besar/kecil dan spasi ganda', () => {
    expect(env.ctx.prefixFor('Meja Guru', map)).toBe('MGR');
    expect(env.ctx.prefixFor('  meja   GURU ', map)).toBe('MGR');
  });

  test('nama yang belum terdaftar memakai prefiks bawaan LNY', () => {
    expect(env.ctx.prefixFor('Karpet', map)).toBe('LNY');
    expect(env.ctx.prefixFor('', map)).toBe('LNY');
  });

  test('canonicalNama memakai penulisan resmi dari tabel kategori', () => {
    expect(env.ctx.canonicalNama(' meja  guru', map)).toBe('Meja Guru');
    expect(env.ctx.canonicalNama('  Karpet   Merah ', map)).toBe('Karpet Merah');
  });

  test('baris kategori dengan prefiks tidak valid diabaikan', () => {
    const m = env.ctx.buildKategoriMap([['A', 'X'], ['B', 'TOOLONG'], ['', 'ABC'], ['Valid', 'vld']]);
    expect(Object.keys(m)).toEqual(['valid']);
    expect(m.valid.prefix).toBe('VLD');
  });
});

describe('Core: nextKode', () => {
  const { ctx } = createEnv();

  test('kode pertama untuk prefiks kosong adalah 001', () => {
    expect(ctx.nextKode('MGR', [])).toBe('MGR-001');
  });

  test('memakai nomor terbesar + 1 dan mengabaikan prefiks lain', () => {
    expect(ctx.nextKode('MGR', ['MGR-001', 'MGR-003', 'KGR-009', ''])).toBe('MGR-004');
  });

  test('tidak terganggu spasi atau huruf kecil pada kode yang sudah ada', () => {
    expect(ctx.nextKode('MGR', [' mgr-002 '])).toBe('MGR-003');
  });

  test('nomor melewati 999 tidak terpotong', () => {
    expect(ctx.nextKode('MGR', ['MGR-999'])).toBe('MGR-1000');
  });
});

describe('Core: parseTanggal', () => {
  const { ctx } = createEnv();

  test('menerima dd/mm/yyyy', () => {
    const d = ctx.parseTanggal('05/01/2026');
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 0, 5]);
  });

  test('menerima objek Date', () => {
    const d = new Date(2026, 5, 15);
    expect(ctx.parseTanggal(d)).toBe(d);
  });

  test.each(['31/02/2026', '29/02/2025', '5-1-2026', 'bukan tanggal', '', '32/01/2026', '01/13/2026'])('menolak %p', (v) => {
    expect(ctx.parseTanggal(v)).toBeNull();
  });

  test('menerima 29 Februari pada tahun kabisat', () => {
    expect(ctx.parseTanggal('29/02/2028')).not.toBeNull();
  });

  test('menolak Date yang tidak valid', () => {
    expect(ctx.parseTanggal(new Date('x'))).toBeNull();
  });
});

describe('Core: validateBarang', () => {
  const { ctx, json } = createEnv();
  const hariIni = new Date(2026, 9, 28);
  const valid = { nama: 'Meja Guru', jumlah: 1, satuan: 'Unit', kondisi: 'Baik', tanggal: '05/01/2026' };

  test('data valid lolos dan dirapikan', () => {
    const r = ctx.validateBarang({ ...valid, nama: '  Meja   Guru ', satuan: 'unit', kondisi: 'baik' }, hariIni);
    expect(r.ok).toBe(true);
    expect(json(r.value)).toMatchObject({ nama: 'Meja Guru', jumlah: 1, satuan: 'Unit', kondisi: 'Baik' });
  });

  test('tanggal kosong berarti hari ini', () => {
    const r = ctx.validateBarang({ ...valid, tanggal: '' }, hariIni);
    expect(r.ok).toBe(true);
    expect(r.value.tanggal).toBe(hariIni);
  });

  test.each([
    ['nama kosong', { nama: '   ' }, 'Nama Barang'],
    ['nama terlalu panjang', { nama: 'x'.repeat(101) }, 'maksimal 100'],
    ['jumlah kosong', { jumlah: '' }, 'Jumlah'],
    ['jumlah nol', { jumlah: 0 }, 'Jumlah'],
    ['jumlah negatif', { jumlah: -2 }, 'Jumlah'],
    ['jumlah pecahan', { jumlah: 2.5 }, 'Jumlah'],
    ['jumlah teks', { jumlah: 'banyak' }, 'Jumlah'],
    ['satuan tidak dikenal', { satuan: 'Kodi' }, 'Satuan'],
    ['kondisi tidak dikenal', { kondisi: 'Rusak Berat' }, 'Kondisi'],
    ['tanggal tidak valid', { tanggal: '31/02/2026' }, 'Tanggal Masuk']
  ])('menolak: %s', (_nama, over, pesan) => {
    const r = ctx.validateBarang({ ...valid, ...over }, hariIni);
    expect(r.ok).toBe(false);
    expect(r.value).toBeNull();
    expect(r.errors.join(' ')).toContain(pesan);
  });

  test('melaporkan semua kesalahan sekaligus', () => {
    const r = ctx.validateBarang({ nama: '', jumlah: 0, satuan: 'x', kondisi: 'y', tanggal: 'z' }, hariIni);
    expect(r.errors).toHaveLength(5);
  });
});

describe('Core: pencarian dan kode ganda', () => {
  const { ctx, json } = createEnv();
  const values = [['MGR-001'], ['MGR-002'], ['  mgr-003 '], ['']];

  test('findKodeIndex mencocokkan tanpa peduli huruf besar/kecil dan spasi', () => {
    expect(ctx.findKodeIndex(values, 'mgr-002')).toBe(1);
    expect(ctx.findKodeIndex(values, ' MGR-003')).toBe(2);
    expect(ctx.findKodeIndex(values, 'MGR-999')).toBe(-1);
    expect(ctx.findKodeIndex(values, '')).toBe(-1);
  });

  test('findDuplicateKodes melaporkan kode yang dipakai lebih dari satu baris', () => {
    expect(json(ctx.findDuplicateKodes([['LNY-001'], ['lny-001'], ['MGR-001'], ['LNY-001'], ['']]))).toEqual({ 'LNY-001': 3 });
    expect(json(ctx.findDuplicateKodes(values))).toEqual({});
  });
});

describe('Core: rumus QR dan pemisah argumen', () => {
  test("QR 'lengkap' (bawaan) memuat kode, nama, jumlah, satuan, kondisi, dan tanggal seperti v1", () => {
    const { ctx } = createEnv();
    const f = ctx.buildQrFormula(7, ';');
    expect(f.startsWith('=IMAGE("https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=" & ENCODEURL(')).toBe(true);
    ['Kode Barang: " & A7', 'Nama Barang: " & B7', 'Jumlah: " & C7', 'Satuan: " & D7', 'Kondisi: " & E7'].forEach((bagian) => {
      expect(f).toContain(bagian);
    });
    expect(f).toContain('TEXT(F7;"dd/mm/yyyy")');
  });

  test('pemisah argumen mengikuti locale pada fungsi TEXT', () => {
    const { ctx } = createEnv();
    expect(ctx.buildQrFormula(3, ',')).toContain('TEXT(F3,"dd/mm/yyyy")');
    expect(ctx.buildQrFormula(3, ';')).toContain('TEXT(F3;"dd/mm/yyyy")');
    expect(ctx.buildQrFormula(3)).toContain('TEXT(F3,"dd/mm/yyyy")');
  });

  test("QR_ISI 'kode' hanya memuat kode barang", () => {
    const env = createEnv();
    env.eval("CONFIG.QR_ISI = 'kode'");
    expect(env.ctx.buildQrFormula(7, ';')).toBe(
      '=IMAGE("https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=" & ENCODEURL(A7))'
    );
  });

  test('argSeparator: titik koma untuk locale non-Inggris, koma untuk Inggris', () => {
    const { ctx } = createEnv();
    expect(ctx.argSeparator({ getSpreadsheetLocale: () => 'id_ID' })).toBe(';');
    expect(ctx.argSeparator({ getSpreadsheetLocale: () => 'en_US' })).toBe(',');
    expect(ctx.argSeparator({ getSpreadsheetLocale: () => 'EN_GB' })).toBe(',');
  });
});
