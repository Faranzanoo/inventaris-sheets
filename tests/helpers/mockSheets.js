/**
 * Tiruan sederhana SpreadsheetApp / LockService untuk menguji logika Apps Script di Node.
 *
 * Catatan: ini hanya menguji LOGIKA kode. Perilaku nyata Google Sheets (rumus, tampilan,
 * izin) tetap harus dicoba langsung di Google Sheets.
 */
const vm = require('vm');
const fs = require('fs');
const path = require('path');

const SRC_V2 = path.join(__dirname, '..', '..', 'src', 'v2');
const FILES = ['Config.js', 'Core.js', 'Inventaris.js', 'SetupDemo.js'];

function colToIndex(letters) {
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n;
}

class MockRange {
  constructor(sheet, row, col, numRows = 1, numCols = 1) {
    Object.assign(this, { sheet, row, col, numRows, numCols });
  }
  _each(fn) {
    for (let r = 0; r < this.numRows; r++) for (let c = 0; c < this.numCols; c++) fn(this.sheet.cell(this.row + r, this.col + c), r, c);
  }
  getValue() { return this.sheet.cell(this.row, this.col).v; }
  getValues() {
    const out = [];
    for (let r = 0; r < this.numRows; r++) {
      const line = [];
      for (let c = 0; c < this.numCols; c++) line.push(this.sheet.cell(this.row + r, this.col + c).v);
      out.push(line);
    }
    return out;
  }
  getDisplayValue() { const v = this.getValue(); return v === null || v === undefined ? '' : String(v); }
  getFormula() { return this.sheet.cell(this.row, this.col).f || ''; }
  setValue(v) { const c = this.sheet.cell(this.row, this.col); c.v = v; c.f = null; return this; }
  setValues(values) { this._each((cell, r, c) => { cell.v = values[r][c]; cell.f = null; }); return this; }
  setFormula(f) { const c = this.sheet.cell(this.row, this.col); c.f = f; c.v = ''; return this; }
  setNumberFormat(fmt) { this._each((cell) => { cell.nf = fmt; }); return this; }
  clearContent() { this._each((cell) => { cell.v = ''; cell.f = null; }); return this; }
}

class MockSheet {
  constructor(name) { this.name = name; this.rows = []; }
  cell(r, c) {
    while (this.rows.length < r) this.rows.push([]);
    const row = this.rows[r - 1];
    while (row.length < c) row.push({ v: '', f: null, nf: null });
    return row[c - 1];
  }
  getRange(a, b, c, d) {
    if (typeof a === 'string') {
      const m = /^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/.exec(a);
      const c1 = colToIndex(m[1]); const r1 = +m[2];
      const c2 = m[3] ? colToIndex(m[3]) : c1; const r2 = m[4] ? +m[4] : r1;
      return new MockRange(this, r1, c1, r2 - r1 + 1, c2 - c1 + 1);
    }
    return new MockRange(this, a, b, c || 1, d || 1);
  }
  getLastRow() {
    for (let r = this.rows.length; r >= 1; r--) {
      if (this.rows[r - 1].some((cell) => (cell.v !== '' && cell.v !== null && cell.v !== undefined) || cell.f)) return r;
    }
    return 0;
  }
  deleteRow(n) { this.rows.splice(n - 1, 1); }
  /** Isi beberapa baris sekaligus mulai dari baris tertentu (pembantu untuk tes). */
  seed(startRow, rows2d) { rows2d.forEach((vals, i) => vals.forEach((v, j) => { this.cell(startRow + i, j + 1).v = v; })); return this; }
}

function createEnv() {
  const sheets = {};
  const ss = {
    getSheetByName: (n) => sheets[n] || null,
    getSpreadsheetLocale: () => 'id_ID'
  };
  const db = (sheets['Data Inventaris'] = new MockSheet('Data Inventaris'));
  const form = (sheets['Form CRUD'] = new MockSheet('Form CRUD'));
  db.seed(1, [['Kode Barang', 'Nama Barang', 'Jumlah', 'Satuan', 'Kondisi', 'Tanggal Masuk', 'Barcode (QR)']]);

  const menu = { items: [], submenus: [] };
  const builder = {
    addItem(label, fn) { menu.items.push([label, fn]); return builder; },
    addSeparator() { return builder; },
    addSubMenu(sub) { menu.submenus.push(sub); return builder; },
    addToUi() { menu.added = true; }
  };
  const ui = {
    alerts: [],
    confirmAnswer: 'YES',
    Button: { YES: 'YES', NO: 'NO', OK: 'OK' },
    ButtonSet: { YES_NO: 'YES_NO' },
    alert(...args) {
      const isConfirm = args.length === 3;
      this.alerts.push(isConfirm ? args[1] : args[0]);
      return isConfirm ? this.confirmAnswer : 'OK';
    },
    createMenu(name) {
      const sub = { name, items: [] };
      const b = Object.assign({}, builder, { addItem(label, fn) { sub.items.push([label, fn]); menu.items.push([label, fn]); return b; } });
      menu.name = menu.name || name;
      return b;
    }
  };
  const lock = { acquired: 0, released: 0, waitLock() { this.acquired++; }, releaseLock() { this.released++; } };

  const sandbox = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, getUi: () => ui },
    LockService: { getScriptLock: () => lock },
    Logger: { log: () => {} },
    Session: { getActiveUserLocale: () => 'id_ID' },
    console
  };
  const ctx = vm.createContext(sandbox);
  vm.runInContext(FILES.map((f) => fs.readFileSync(path.join(SRC_V2, f), 'utf8')).join('\n'), ctx);

  const env = { ctx, ss, sheets, db, form, ui, lock, menu };
  env.run = (name) => ctx[name]();
  env.eval = (code) => vm.runInContext(code, ctx);
  env.json = (value) => JSON.parse(JSON.stringify(value));
  /** Isi form dengan data valid, lalu timpa sesuai kebutuhan. */
  env.fillForm = (over = {}) => {
    const v = Object.assign({ kode: '', nama: 'Meja Guru', jumlah: 1, satuan: 'Unit', kondisi: 'Baik', tanggal: '05/01/2026' }, over);
    ['kode', 'nama', 'jumlah', 'satuan', 'kondisi', 'tanggal'].forEach((k, i) => form.getRange(`C${4 + i}`).setValue(v[k]));
  };
  env.add = (nama, over = {}) => { env.fillForm(Object.assign({ nama }, over)); env.run('AddData'); };
  env.kodes = () => db.getRange(2, 1, Math.max(db.getLastRow() - 1, 1), 1).getValues().map((r) => r[0]).filter((k) => k !== '');
  env.lastAlert = () => ui.alerts[ui.alerts.length - 1];
  return env;
}

module.exports = { createEnv, MockSheet, SRC_V2, FILES };
