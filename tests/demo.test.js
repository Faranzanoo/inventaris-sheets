const { createEnv } = require('./helpers/mockSheets');

describe('Data demo (SetupDemo)', () => {
  const env = createEnv();
  const rows = env.eval('buildDemoRows(buildKategoriMap(CONFIG.KATEGORI_BAWAAN))');
  const kodes = rows.map((r) => r[0]);

  test('70 barang dengan kode yang semuanya unik', () => {
    expect(rows).toHaveLength(70);
    expect(new Set(kodes).size).toBe(70);
  });

  test('deterministik: dua kali dibuat hasilnya sama', () => {
    const lagi = env.eval('buildDemoRows(buildKategoriMap(CONFIG.KATEGORI_BAWAAN))');
    expect(JSON.stringify(lagi)).toBe(JSON.stringify(rows));
  });

  test('setiap baris lolos validasi yang sama dengan form (data demo konsisten dengan aturan)', () => {
    rows.forEach(([, nama, jumlah, satuan, kondisi, tanggal]) => {
      const hasil = env.ctx.validateBarang({ nama, jumlah, satuan, kondisi, tanggal }, new Date());
      expect(hasil.errors).toEqual([]);
    });
  });

  test('nomor berurutan per prefiks tanpa celah', () => {
    const perPrefiks = {};
    kodes.forEach((k) => {
      const [p, n] = k.split('-');
      (perPrefiks[p] = perPrefiks[p] || []).push(Number(n));
    });
    Object.values(perPrefiks).forEach((nomor) => {
      expect(nomor).toEqual(nomor.map((_, i) => i + 1));
    });
  });

  test('memuat barang rusak, barang di luar kategori (LNY), dan satuan Set', () => {
    expect(rows.some((r) => r[4] === 'Rusak')).toBe(true);
    expect(kodes.filter((k) => k.startsWith('LNY')).length).toBeGreaterThanOrEqual(5);
    expect(rows.some((r) => r[3] === 'Set')).toBe(true);
  });

  test('tanggal demo valid dan hanya di awal 2026', () => {
    rows.forEach((r) => {
      expect(r[5].getFullYear()).toBe(2026);
      expect(r[5].getMonth()).toBe(0);
    });
  });

  test('tabel kategori bawaan lengkap: prefiks valid dan tidak ada nama/prefiks ganda', () => {
    const kat = env.json(env.eval('CONFIG.KATEGORI_BAWAAN'));
    expect(kat.every(([nama, prefiks]) => nama && /^[A-Z0-9]{2,5}$/.test(prefiks))).toBe(true);
    expect(new Set(kat.map((k) => k[0].toLowerCase())).size).toBe(kat.length);
    expect(new Set(kat.map((k) => k[1])).size).toBe(kat.length);
  });
});
