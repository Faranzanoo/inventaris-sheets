/**
 * Perbandingan v1 (arsip, tidak diubah) dengan v2.
 *
 * v1 menghitung kode di dalam rumus Google Sheets, jadi tidak bisa dijalankan di Node.
 * Tes ini mensimulasikan logika rumus v1 (SWITCH untuk prefiks + COUNTIF per NAMA sampai
 * baris itu) dan membaca daftar prefiks langsung dari src/v1/Code.gs, supaya perbandingan
 * memakai kode v1 yang sebenarnya. Ini simulasi atas pemahaman rumusnya, bukan hasil
 * eksekusi di Google Sheets.
 */
const fs = require('fs');
const path = require('path');
const { createEnv } = require('./helpers/mockSheets');

const v1Source = fs.readFileSync(path.join(__dirname, '..', 'src', 'v1', 'Code.gs'), 'utf8');

// Ambil pasangan "Nama"${sep}"PRF" dari SWITCH di v1
function prefiksV1() {
  const map = {};
  const pattern = /"([^"]+)"\$\{sep\}"([A-Z0-9]{3})"/g;
  let m;
  while ((m = pattern.exec(v1Source.split('function UpdateData')[0])) !== null) {
    map[m[1].toLowerCase()] = m[2];
  }
  return map;
}

// Rumus v1: prefiks dari SWITCH (bawaan "LNY") + nomor = COUNTIF(nama yang sama sampai baris ini)
function simulasiKodeV1(daftarNama) {
  const map = prefiksV1();
  const hitung = {};
  return daftarNama.map((nama) => {
    const kunci = nama.toLowerCase();                 // SWITCH & COUNTIF tidak peka huruf besar/kecil
    hitung[kunci] = (hitung[kunci] || 0) + 1;
    return `${map[kunci] || 'LNY'}-${String(hitung[kunci]).padStart(3, '0')}`;
  });
}

const ganda = (kodes) => {
  const c = {};
  kodes.forEach((k) => { c[k] = (c[k] || 0) + 1; });
  return Object.keys(c).filter((k) => c[k] > 1);
};

describe('Memastikan simulasi memakai kode v1 yang asli', () => {
  test('daftar prefiks v1 terbaca lengkap (16 kategori + LAINNYA)', () => {
    const map = prefiksV1();
    expect(Object.keys(map)).toHaveLength(17);
    expect(map['meja guru']).toBe('MGR');
    expect(map['lainnya']).toBe('LNY');
  });

  test('v1 memang menghitung nomor per NAMA lewat COUNTIF dan prefiks bawaan LNY', () => {
    expect(v1Source).toContain('COUNTIF(B$2:B${row}${sep}B${row})');
    expect(v1Source).toMatch(/\)\$\{sep\}"LNY"\s*\)/);
  });
});

describe('Pada data demo yang sama', () => {
  const env = createEnv();
  const spec = env.eval('buildDemoSpec()');
  const namaBerurutan = [];
  spec.forEach(([nama, banyak]) => { for (let i = 0; i < banyak; i++) namaBerurutan.push(nama); });

  test('v1: barang berbeda di luar daftar berbagi kode yang sama', () => {
    const kodes = simulasiKodeV1(namaBerurutan);
    const kodeGanda = ganda(kodes);
    const terdampak = kodes.filter((k) => kodeGanda.includes(k)).length;
    console.log(`[simulasi v1] ${kodeGanda.length} kode ganda (${kodeGanda.join(', ')}); ${terdampak} dari ${kodes.length} barang berbagi kode dengan barang lain`);

    expect(kodeGanda.length).toBeGreaterThan(0);
    expect(kodeGanda).toContain('LNY-001');
    expect(terdampak).toBeGreaterThan(0);
  });

  test('v2: urutan penambahan yang sama menghasilkan kode yang semuanya unik', () => {
    namaBerurutan.forEach((n) => env.add(n));
    const kodes = env.kodes();
    expect(kodes).toHaveLength(namaBerurutan.length);
    expect(ganda(kodes)).toEqual([]);
  });

  test('v1: menghapus satu barang menggeser nomor barang sesudahnya (kode berbasis posisi baris)', () => {
    const nama = ['Meja Guru', 'Meja Guru', 'Meja Guru'];
    const sebelum = simulasiKodeV1(nama);
    const sesudah = simulasiKodeV1(nama.filter((_, i) => i !== 1));        // hapus MGR-002, rumus dihitung ulang
    expect(sebelum).toEqual(['MGR-001', 'MGR-002', 'MGR-003']);
    expect(sesudah).toEqual(['MGR-001', 'MGR-002']);                       // yang tadinya MGR-003 kini bernama MGR-002
  });

  test('v2: pada skenario yang sama, kode barang yang tersisa tidak berubah', () => {
    const e = createEnv();
    ['Meja Guru', 'Meja Guru', 'Meja Guru'].forEach((n) => e.add(n));
    e.fillForm({ kode: 'MGR-002' });
    e.run('DeleteData');
    expect(e.kodes()).toEqual(['MGR-001', 'MGR-003']);
  });
});
