/**
 * Menjalankan SetupDemo() terhadap perekam (recorder) yang mencatat sel yang digabung dan
 * baris yang dibekukan, lalu memeriksa aturan yang DITOLAK Google Sheets pada saat berjalan:
 *   - sel gabungan tidak boleh terpotong oleh baris/kolom yang dibekukan
 *   - sel gabungan tidak boleh saling tumpang tindih
 *
 * Aturan ini lolos dari pengecekan tipe dan dari tiruan CRUD, tetapi membuat SetupDemo
 * gagal di Google Sheets sungguhan (kasus nyata: "tidak dapat membekukan baris yang berisi
 * hanya sebagian sel gabungan").
 */
const vm = require('vm');
const fs = require('fs');
const path = require('path');
const { SRC_V2, FILES } = require('./helpers/mockSheets');

function colToIndex(letters) {
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n;
}

function bounds(args) {
  if (typeof args[0] === 'string') {
    const m = /^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/.exec(args[0]);
    const c1 = colToIndex(m[1]); const r1 = +m[2];
    return { r1, c1, r2: m[4] ? +m[4] : r1, c2: m[3] ? colToIndex(m[3]) : c1 };
  }
  const [r, c, nr = 1, nc = 1] = args;
  return { r1: r, c1: c, r2: r + nr - 1, c2: c + nc - 1 };
}

function chain(onMerge) {
  const proxy = new Proxy({}, {
    get: (_t, prop) => (prop === 'merge' ? () => { onMerge(); return proxy; } : () => proxy)
  });
  return proxy;
}

function jalankanSetupDemo() {
  const sheets = {};
  const makeSheet = (name) => {
    const rec = { name, merges: [], frozenRows: 0, frozenCols: 0 };
    const api = {
      getRange: (...args) => { const b = bounds(args); return chain(() => rec.merges.push(b)); },
      setFrozenRows: (n) => { rec.frozenRows = n; },
      setFrozenColumns: (n) => { rec.frozenCols = n; },
      clear: () => api, getMaxRows: () => 1000, getMaxColumns: () => 26, getLastRow: () => 0,
      setColumnWidths() {}, setRowHeights() {}
    };
    sheets[name] = { rec, api };
    return api;
  };
  const ss = {
    getSheetByName: (n) => (sheets[n] ? sheets[n].api : null),
    insertSheet: (n) => makeSheet(n),
    getSheets: () => Object.values(sheets).map((s) => s.api),
    deleteSheet() {}, setActiveSheet() {}, moveActiveSheet() {},
    getSpreadsheetLocale: () => 'id_ID'
  };
  const ui = {
    alerts: [],
    Button: { YES: 'YES', NO: 'NO' }, ButtonSet: { YES_NO: 'YES_NO' },
    alert(...a) { this.alerts.push(a.length === 3 ? a[1] : a[0]); return a.length === 3 ? 'YES' : 'OK'; },
    createMenu() { const b = { addItem: () => b, addSeparator: () => b, addSubMenu: () => b, addToUi() {} }; return b; }
  };
  const sandbox = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, getUi: () => ui, newDataValidation: () => chain(() => {}) },
    Session: { getActiveUserLocale: () => 'id_ID' }, console
  };
  const ctx = vm.createContext(sandbox);
  vm.runInContext(FILES.map((f) => fs.readFileSync(path.join(SRC_V2, f), 'utf8')).join('\n'), ctx);
  ctx.SetupDemo();
  return { sheets, ui, ctx };
}

describe('SetupDemo: aturan sel gabungan dan baris beku', () => {
  const { sheets, ui } = jalankanSetupDemo();

  test('lima sheet dibuat dan SetupDemo selesai sampai akhir', () => {
    expect(Object.keys(sheets).sort()).toEqual(
      ['Data Inventaris', 'Form CRUD', 'Jumlah Tiap Barang', 'Kategori', 'Print Barcode']
    );
    expect(ui.alerts[ui.alerts.length - 1]).toMatch(/Sheet demo siap/);
  });

  test.each(['Data Inventaris', 'Form CRUD', 'Jumlah Tiap Barang', 'Kategori', 'Print Barcode'])(
    '%s: tidak ada sel gabungan yang terpotong baris beku', (nama) => {
      const { merges, frozenRows } = sheets[nama].rec;
      const terpotong = merges.filter((m) => frozenRows > 0 && m.r1 <= frozenRows && m.r2 > frozenRows);
      expect(terpotong).toEqual([]);
    }
  );

  test.each(['Data Inventaris', 'Form CRUD', 'Jumlah Tiap Barang', 'Kategori', 'Print Barcode'])(
    '%s: tidak ada sel gabungan yang saling tumpang tindih', (nama) => {
      const { merges } = sheets[nama].rec;
      const tumpang = [];
      for (let i = 0; i < merges.length; i++) {
        for (let j = i + 1; j < merges.length; j++) {
          const a = merges[i]; const b = merges[j];
          if (a.r1 <= b.r2 && b.r1 <= a.r2 && a.c1 <= b.c2 && b.c1 <= a.c2) tumpang.push([a, b]);
        }
      }
      expect(tumpang).toEqual([]);
    }
  );
});
