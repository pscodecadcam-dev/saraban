/** อ่าน/เขียน Google Sheets แบบ batch โดยอ้างคอลัมน์ตามชื่อหัวตารางเท่านั้น */
var dbCache_ = null;
var lockDepth_ = 0;

function prop_(key) {
  return PropertiesService.getScriptProperties().getProperty(key);
}

function setProp_(key, value) {
  PropertiesService.getScriptProperties().setProperty(key, value);
}

function deleteProp_(key) {
  PropertiesService.getScriptProperties().deleteProperty(key);
}

function db_() {
  if (!dbCache_) {
    var id = prop_('SPREADSHEET_ID');
    if (!id) throw new Error('ยังไม่ได้ติดตั้งระบบ กรุณารัน setup()');
    dbCache_ = SpreadsheetApp.openById(id);
  }
  return dbCache_;
}

/** ล็อกสคริปต์ระหว่างเขียนข้อมูล เรียกซ้อนกันได้ */
function withLock_(fn) {
  if (lockDepth_ > 0) return fn();
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw appError_('BUSY', 'ระบบกำลังทำงานอื่นอยู่ กรุณาลองใหม่อีกครั้ง');
  lockDepth_++;
  try {
    var result = fn();
    SpreadsheetApp.flush();
    return result;
  } finally {
    lockDepth_--;
    lock.releaseLock();
  }
}

function sheet_(name) {
  var sheet = db_().getSheetByName(name);
  if (!sheet) throw new Error('ไม่พบชีต ' + name + ' กรุณารัน setup()');
  return sheet;
}

function headers_(sheet) {
  var width = sheet.getLastColumn();
  return width ? sheet.getRange(1, 1, 1, width).getValues()[0].map(String) : [];
}

function columnMap_(name) {
  var map = {};
  schema_()[name].forEach(function (c) { map[c.name] = c; });
  return map;
}

/** กันข้อความถูกตีความเป็นสูตร */
function safeText_(value) {
  var s = String(value);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

function decode_(column, value) {
  if (column.type === 'int') return Number(value) || 0;
  if (column.type === 'bool') return String(value).toUpperCase() === 'TRUE';
  if (value instanceof Date) {
    return column.type === 'datetime' ? value.toISOString() : Utilities.formatDate(value, TZ, 'yyyy-MM-dd');
  }
  var s = value === null || value === undefined ? '' : String(value);
  return /^'[=+\-@\t\r]/.test(s) ? s.slice(1) : s;
}

function encode_(column, value) {
  if (column.type === 'int') return Number(value) || 0;
  if (column.type === 'bool') return value ? 'TRUE' : 'FALSE';
  if (value === '' || value === null || value === undefined) return '';
  if (column.type === 'date') return Utilities.parseDate(String(value), TZ, 'yyyy-MM-dd');
  if (column.type === 'datetime') return new Date(value);
  return safeText_(value);
}

function format_(column) {
  if (column && column.type === 'int') return '0';
  if (column && column.type === 'date') return 'yyyy-mm-dd';
  if (column && column.type === 'datetime') return 'yyyy-mm-dd hh:mm:ss';
  return '@';
}

/** อ่านทั้งชีตครั้งเดียว คืนเป็นรายการ object พร้อมเลขแถว _row */
function readTable_(name) {
  var sheet = sheet_(name);
  var last = sheet.getLastRow();
  if (last < 2) return [];
  var values = sheet.getRange(1, 1, last, sheet.getLastColumn()).getValues();
  var headers = values[0].map(String);
  var columns = schema_()[name];
  var rows = [];
  for (var r = 1; r < values.length; r++) {
    if (values[r].join('') === '') continue;
    var item = { _row: r + 1 };
    for (var c = 0; c < columns.length; c++) {
      var i = headers.indexOf(columns[c].name);
      item[columns[c].name] = decode_(columns[c], i < 0 ? '' : values[r][i]);
    }
    rows.push(item);
  }
  return rows;
}

function insertRows_(name, items) {
  if (!items.length) return;
  var sheet = sheet_(name);
  var headers = headers_(sheet);
  var map = columnMap_(name);
  var start = sheet.getLastRow() + 1;
  var end = start + items.length - 1;
  if (end > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), end - sheet.getMaxRows());
  var formats = [];
  var values = items.map(function (item) {
    formats.push(headers.map(function (h) { return format_(map[h]); }));
    return headers.map(function (h) {
      var column = map[h];
      if (!column) return '';
      return encode_(column, item[h] === undefined ? column.def : item[h]);
    });
  });
  var range = sheet.getRange(start, 1, items.length, headers.length);
  range.setNumberFormats(formats);
  range.setValues(values);
}

/** แก้เฉพาะคอลัมน์ใน patch คอลัมน์อื่น (รวมที่ผู้ใช้เพิ่มเอง) คงเดิม */
function updateRow_(name, rowNumber, patch) {
  var sheet = sheet_(name);
  var headers = headers_(sheet);
  var map = columnMap_(name);
  var range = sheet.getRange(rowNumber, 1, 1, headers.length);
  var values = range.getValues()[0];
  var formulas = range.getFormulas()[0];
  var next = headers.map(function (h, i) {
    var column = map[h];
    if (column && patch[h] !== undefined) return encode_(column, patch[h]);
    if (formulas[i]) return formulas[i];
    return typeof values[i] === 'string' ? safeText_(values[i]) : values[i];
  });
  range.setValues([next]);
}

/** ลบทุกแถวที่คอลัมน์ column มีค่าเท่ากับ value (ลบจากล่างขึ้นบน) */
function deleteWhere_(name, column, value) {
  var sheet = sheet_(name);
  var last = sheet.getLastRow();
  var index = headers_(sheet).indexOf(column);
  if (last < 2 || index < 0) return;
  var cells = sheet.getRange(2, index + 1, last - 1, 1).getValues();
  var r = cells.length - 1;
  while (r >= 0) {
    if (String(cells[r][0]) !== value) { r--; continue; }
    var end = r;
    while (r > 0 && String(cells[r - 1][0]) === value) r--;
    var count = end - r + 1;
    // Sheets ไม่ยอมให้ลบแถวที่ไม่ตรึงจนหมด
    if (sheet.getMaxRows() - count < 2) sheet.insertRowsAfter(sheet.getMaxRows(), 1);
    sheet.deleteRows(r + 2, count);
    r--;
  }
}

function readSettings_() {
  var settings = defaultSettings_();
  readTable_('Settings').forEach(function (row) { settings[row.key] = row.value; });
  return settings;
}

function audit_(username, action, docId) {
  withLock_(function () {
    insertRows_('AuditLog', [{ time: new Date().toISOString(), username: username, action: action, docId: docId || '' }]);
  });
}
