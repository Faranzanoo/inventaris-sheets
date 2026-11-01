const { createEnv } = require('./helpers/mockSheets');

const isDate = (v) => Object.prototype.toString.call(v) === '[object Date]';

describe('AddData', () => {
  test('menambah barang: kode tetap (bukan rumus), QR berisi data lengkap seperti v1, tanggal bertipe Date', () => {
    const env = createEnv();
    env.add('Meja Guru');

    expect(env.db.getRange('A2').getValue()).toBe('MGR-001');
    expect(env.db.getRange('A2').getFormula()).toBe('');            // nilai tetap, bukan rumus
    expect(env.db.getRange('B2').getValue()).toBe('Meja Guru');
    expect(env.db.getRange('C2').getValue()).toBe(1);
    expect(env.db.getRange('D2').getValue()).toBe('Unit');
    expect(env.db.getRange('E2').getValue()).toBe('Baik');

    const tanggal = env.db.getRange('F2').getValue();
    expect(isDate(tanggal)).toBe(true);
    expect([tanggal.getFullYear(), tanggal.getMonth(), tanggal.getDate()]).toEqual([2026, 0, 5]);
    expect(env.db.cell(2, 6).nf).toBe('dd/mm/yyyy');

    const qr = env.db.getRange('G2').getFormula();           // locale tiruan: id_ID -> pemisah ";"
    expect(qr).toBe(env.ctx.buildQrFormula(2, ';'));
    ['A2', 'B2', 'C2', 'D2', 'E2', 'TEXT(F2;"dd/mm/yyyy")'].forEach((bagian) => expect(qr).toContain(bagian));
    expect(env.lastAlert()).toContain('MGR-001');
    expect(env.form.getRange('C5').getValue()).toBe('');            // form dibersihkan
  });

  test('nomor berurutan per kategori', () => {
    const env = createEnv();
    ['Meja Guru', 'Meja Guru', 'Kursi Guru', 'Meja Guru'].forEach((n) => env.add(n));
    expect(env.kodes()).toEqual(['MGR-001', 'MGR-002', 'KGR-001', 'MGR-003']);
  });

  test('nama dengan spasi berlebih atau huruf berbeda dianggap barang yang sama', () => {
    const env = createEnv();
    env.add('Meja Guru');
    env.add('  meja   guru ');
    expect(env.kodes()).toEqual(['MGR-001', 'MGR-002']);
    expect(env.db.getRange('B3').getValue()).toBe('Meja Guru');       // ditulis dengan nama resmi
  });

  test('barang berbeda di luar kategori tetap mendapat kode UNIK (kelemahan v1)', () => {
    const env = createEnv();
    ['Karpet', 'Dispenser', 'Galon', 'Karpet', 'Tikar'].forEach((n) => env.add(n));
    const kodes = env.kodes();
    expect(kodes).toEqual(['LNY-001', 'LNY-002', 'LNY-003', 'LNY-004', 'LNY-005']);
    expect(new Set(kodes).size).toBe(kodes.length);
  });

  test('memakai sheet Kategori jika ada, sehingga admin bisa menambah kategori tanpa mengubah kode', () => {
    const env = createEnv();
    const { MockSheet } = require('./helpers/mockSheets');
    env.sheets['Kategori'] = new MockSheet('Kategori').seed(1, [['Nama Barang', 'Prefiks Kode'], ['Karpet', 'KRP']]);
    env.add('Karpet');
    expect(env.kodes()).toEqual(['KRP-001']);
  });

  test.each([
    ['nama kosong', { nama: '' }, 'Nama Barang'],
    ['jumlah pecahan', { jumlah: 1.5 }, 'Jumlah'],
    ['kondisi tidak dikenal', { kondisi: 'Rusak Berat' }, 'Kondisi'],
    ['satuan tidak dikenal', { satuan: 'Kodi' }, 'Satuan'],
    ['tanggal tidak valid', { tanggal: 'bukan tanggal' }, 'Tanggal Masuk']
  ])('input tidak valid ditolak tanpa menulis apa pun: %s', (_n, over, pesan) => {
    const env = createEnv();
    env.fillForm(over);
    env.run('AddData');
    expect(env.db.getLastRow()).toBe(1);                              // hanya header
    expect(env.lastAlert()).toContain(pesan);
    expect(env.lock.acquired).toBe(0);                                // validasi sebelum kunci
  });

  test('tanggal kosong diisi hari ini', () => {
    const env = createEnv();
    env.add('Meja Guru', { tanggal: '' });
    const t = env.db.getRange('F2').getValue();
    const now = new Date();
    expect([t.getFullYear(), t.getMonth(), t.getDate()]).toEqual([now.getFullYear(), now.getMonth(), now.getDate()]);
  });

  test('kunci selalu dilepas, termasuk ketika terjadi error saat menulis', () => {
    const env = createEnv();
    env.fillForm({});
    const asli = env.db.getRange.bind(env.db);
    env.db.getRange = (...a) => {
      if (a.length === 4 && a[2] === 1 && a[3] === 6) throw new Error('boom');
      return asli(...a);
    };
    env.run('AddData');
    expect(env.lastAlert()).toBe('Terjadi kesalahan: boom');
    expect(env.lock.acquired).toBe(1);
    expect(env.lock.released).toBe(1);
  });
});

describe('Kode tetap stabil (inti perbaikan dari v1)', () => {
  test('menghapus barang tidak mengubah kode barang lain', () => {
    const env = createEnv();
    ['Meja Guru', 'Meja Guru', 'Meja Guru'].forEach((n) => env.add(n));
    env.fillForm({ kode: 'MGR-002' });
    env.run('DeleteData');

    expect(env.kodes()).toEqual(['MGR-001', 'MGR-003']);              // MGR-003 tidak bergeser jadi 002
  });

  test('barang baru setelah penghapusan tidak menabrak kode yang masih dipakai', () => {
    const env = createEnv();
    ['Meja Guru', 'Meja Guru', 'Meja Guru'].forEach((n) => env.add(n));
    env.fillForm({ kode: 'MGR-002' });
    env.run('DeleteData');
    env.add('Meja Guru');
    expect(env.kodes()).toEqual(['MGR-001', 'MGR-003', 'MGR-004']);
  });

  test('mengubah nama tidak mengubah kode', () => {
    const env = createEnv();
    env.add('Meja Guru');
    env.fillForm({ kode: 'MGR-001', nama: 'Kursi Guru' });
    env.run('UpdateData');
    expect(env.db.getRange('A2').getValue()).toBe('MGR-001');
    expect(env.db.getRange('B2').getValue()).toBe('Kursi Guru');
    expect(env.lastAlert()).toContain('kode tetap MGR-001');
  });
});

describe('SearchData', () => {
  function siapkan() {
    const env = createEnv();
    env.add('Meja Guru', { jumlah: 3, kondisi: 'Rusak' });
    env.add('Kursi Guru');
    return env;
  }

  test('mengisi form; pencarian tidak peka huruf besar/kecil dan spasi', () => {
    const env = siapkan();
    env.form.getRange('C4').setValue('  mgr-001 ');
    env.run('SearchData');
    expect(env.form.getRange('C5').getValue()).toBe('Meja Guru');
    expect(env.form.getRange('C6').getValue()).toBe(3);
    expect(env.form.getRange('C8').getValue()).toBe('Rusak');
    expect(env.lastAlert()).toBe('Data ditemukan.');
  });

  test.each([
    ['kode tidak ada', 'XXX-001', 'Data tidak ditemukan.'],
    ['kode kosong', '', 'Masukkan Kode Barang di C4.']
  ])('%s', (_n, kode, pesan) => {
    const env = siapkan();
    env.form.getRange('C4').setValue(kode);
    env.run('SearchData');
    expect(env.lastAlert()).toBe(pesan);
  });

  test('database kosong', () => {
    const env = createEnv();
    env.form.getRange('C4').setValue('MGR-001');
    env.run('SearchData');
    expect(env.lastAlert()).toBe('Database kosong.');
  });
});

describe('UpdateData', () => {
  test('memperbarui kolom B sampai F pada baris yang tepat', () => {
    const env = createEnv();
    env.add('Meja Guru');
    env.add('Kursi Guru');
    env.fillForm({ kode: 'kgr-001', nama: 'Kursi Guru', jumlah: 4, satuan: 'Set', kondisi: 'Rusak', tanggal: '10/02/2026' });
    env.run('UpdateData');

    expect(env.db.getRange('C3').getValue()).toBe(4);
    expect(env.db.getRange('D3').getValue()).toBe('Set');
    expect(env.db.getRange('E3').getValue()).toBe('Rusak');
    expect(env.db.getRange('F3').getValue().getMonth()).toBe(1);
    expect(env.db.getRange('C2').getValue()).toBe(1);                 // baris lain tidak tersentuh
    expect(env.lock.acquired).toBe(env.lock.released);
  });

  test('input tidak valid tidak mengubah data (v1 bisa mengosongkan nama)', () => {
    const env = createEnv();
    env.add('Meja Guru');
    env.fillForm({ kode: 'MGR-001', nama: '' });
    env.run('UpdateData');
    expect(env.db.getRange('B2').getValue()).toBe('Meja Guru');
    expect(env.lastAlert()).toContain('Nama Barang');
  });

  test('kode tidak ada / kosong', () => {
    const env = createEnv();
    env.add('Meja Guru');
    env.fillForm({ kode: 'ZZZ-009' });
    env.run('UpdateData');
    expect(env.lastAlert()).toBe('Data tidak ditemukan.');
    env.fillForm({ kode: '' });
    env.run('UpdateData');
    expect(env.lastAlert()).toBe('Isi Kode Barang di C4.');
  });
});

describe('DeleteData', () => {
  test('meminta konfirmasi; jawaban Tidak membatalkan penghapusan', () => {
    const env = createEnv();
    env.add('Meja Guru');
    env.ui.confirmAnswer = 'NO';
    env.form.getRange('C4').setValue('MGR-001');
    env.run('DeleteData');
    expect(env.kodes()).toEqual(['MGR-001']);
    expect(env.lock.acquired).toBe(1);                                // hanya dari AddData
  });

  test('jawaban Ya menghapus baris dan membersihkan form', () => {
    const env = createEnv();
    env.add('Meja Guru');
    env.form.getRange('C4').setValue('mgr-001');
    env.run('DeleteData');
    expect(env.db.getLastRow()).toBe(1);
    expect(env.lastAlert()).toBe('Data berhasil dihapus.');
    expect(env.form.getRange('C4').getValue()).toBe('');
  });

  test('kode tidak ada / kosong / database kosong', () => {
    const env = createEnv();
    env.form.getRange('C4').setValue('MGR-001');
    env.run('DeleteData');
    expect(env.lastAlert()).toBe('Database kosong.');
    env.add('Meja Guru');
    env.form.getRange('C4').setValue('KGR-001');
    env.run('DeleteData');
    expect(env.lastAlert()).toBe('Data tidak ditemukan.');
    env.form.getRange('C4').setValue('');
    env.run('DeleteData');
    expect(env.lastAlert()).toBe('Isi Kode Barang di C4.');
  });
});

describe('ClearForm dan menu', () => {
  test('ClearForm mengosongkan C4:C9', () => {
    const env = createEnv();
    env.fillForm({ kode: 'MGR-001' });
    env.run('ClearForm');
    ['C4', 'C5', 'C6', 'C7', 'C8', 'C9'].forEach((a) => expect(env.form.getRange(a).getValue()).toBe(''));
  });

  test('onOpen membuat menu Inventaris dengan semua aksi', () => {
    const env = createEnv();
    env.run('onOpen');
    const fungsi = env.menu.items.map((i) => i[1]);
    expect(fungsi).toEqual(expect.arrayContaining(['AddData', 'SearchData', 'UpdateData', 'DeleteData', 'ClearForm', 'CekKodeGanda', 'BekukanKode']));
  });

  test('semua fungsi yang dirujuk menu benar-benar ada', () => {
    const env = createEnv();
    env.run('onOpen');
    env.menu.items.forEach(([, fn]) => expect(typeof env.ctx[fn]).toBe('function'));
  });
});

describe('Perawatan data: migrasi dari v1', () => {
  function sheetV1() {
    const env = createEnv();
    // meniru sheet v1: kode berupa RUMUS (nilai tampilnya "MGR-001", dst.)
    env.db.seed(2, [['MGR-001', 'Meja Guru'], ['LNY-001', 'Printer'], ['LNY-001', 'Karpet']]);
    [2, 3, 4].forEach((r) => { env.db.cell(r, 1).f = '=IFERROR(SWITCH(...))'; });
    return env;
  }

  test('CekKodeGanda melaporkan kode yang dipakai lebih dari satu barang', () => {
    const env = sheetV1();
    env.run('CekKodeGanda');
    expect(env.lastAlert()).toContain('LNY-001 (2 barang)');
  });

  test('CekKodeGanda: tidak ada kode ganda', () => {
    const env = createEnv();
    env.add('Meja Guru');
    env.run('CekKodeGanda');
    expect(env.lastAlert()).toBe('Tidak ada kode ganda.');
  });

  test('BekukanKode mengubah rumus kode menjadi nilai tetap', () => {
    const env = sheetV1();
    env.run('BekukanKode');
    [2, 3, 4].forEach((r) => expect(env.db.cell(r, 1).f).toBeNull());
    expect(env.kodes()).toEqual(['MGR-001', 'LNY-001', 'LNY-001']);
  });

  test('BekukanKode dibatalkan jika dijawab Tidak', () => {
    const env = sheetV1();
    env.ui.confirmAnswer = 'NO';
    env.run('BekukanKode');
    expect(env.db.cell(2, 1).f).toBe('=IFERROR(SWITCH(...))');
  });
});
