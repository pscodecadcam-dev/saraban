/** ติดตั้งและตรวจสุขภาพระบบ รันจาก Apps Script editor */
function setup() {
  withLock_(function () {
    var spreadsheet = setupSpreadsheet_();
    var schema = schema_();
    Object.keys(schema).forEach(function (name) { setupSheet_(spreadsheet, name, schema[name]); });
    removeEmptyDefaultSheet_(spreadsheet);
    SpreadsheetApp.flush();
    setupSettings_();
    setupFolder_();
    if (!prop_('PEPPER')) setProp_('PEPPER', randomHex_() + randomHex_());
    setupTriggers_();
    setupAdmin_();
    console.log('ติดตั้งเสร็จแล้ว\nฐานข้อมูล: ' + spreadsheet.getUrl() +
      '\nโฟลเดอร์ไฟล์: ' + DriveApp.getFolderById(prop_('ROOT_FOLDER_ID')).getUrl());
  });
}

function setupSpreadsheet_() {
  var id = prop_('SPREADSHEET_ID');
  var spreadsheet;
  if (id) {
    // ถ้าเปิดไม่ได้ให้หยุด ห้ามสร้างใหม่ทับโดยไม่ถาม
    spreadsheet = SpreadsheetApp.openById(id);
  } else {
    spreadsheet = SpreadsheetApp.create('ฐานข้อมูลสารบรรณ');
    spreadsheet.setSpreadsheetTimeZone(TZ);
    setProp_('SPREADSHEET_ID', spreadsheet.getId());
  }
  dbCache_ = spreadsheet;
  return spreadsheet;
}

function setupSheet_(spreadsheet, name, columns) {
  var sheet = spreadsheet.getSheetByName(name) || spreadsheet.insertSheet(name);
  var headers = headers_(sheet);
  var missing = columns.filter(function (c) { return headers.indexOf(c.name) < 0; });
  if (missing.length) {
    var width = headers.length + missing.length;
    if (width > sheet.getMaxColumns()) sheet.insertColumnsAfter(sheet.getMaxColumns(), width - sheet.getMaxColumns());
    var names = missing.map(function (c) { return c.name; });
    sheet.getRange(1, headers.length + 1, 1, names.length).setNumberFormat('@').setValues([names]).setFontWeight('bold');
    headers = headers.concat(names);
  }
  var rows = sheet.getMaxRows() - 1;
  columns.forEach(function (column) {
    var range = sheet.getRange(2, headers.indexOf(column.name) + 1, rows, 1);
    range.setNumberFormat(format_(column));
    var options = column.type === 'bool' ? ['TRUE', 'FALSE'] : column.options;
    if (options) {
      range.setDataValidation(
        SpreadsheetApp.newDataValidation().requireValueInList(options, true).setAllowInvalid(false).build()
      );
    }
  });
  sheet.setFrozenRows(1);
  var header = sheet.getRange(1, 1, 1, headers.length);
  var protection = sheet.getProtections(SpreadsheetApp.ProtectionType.RANGE).filter(function (p) {
    return p.getDescription() === 'หัวตาราง';
  })[0];
  if (protection) protection.setRange(header);
  else header.protect().setDescription('หัวตาราง').setWarningOnly(true);
}

function removeEmptyDefaultSheet_(spreadsheet) {
  var schema = schema_();
  spreadsheet.getSheets().forEach(function (sheet) {
    var isDefault = /^(Sheet1|ชีต1|แผ่น1)$/.test(sheet.getName());
    if (isDefault && !schema[sheet.getName()] && sheet.getLastRow() === 0) spreadsheet.deleteSheet(sheet);
  });
}

function setupSettings_() {
  var existing = readTable_('Settings').map(function (r) { return r.key; });
  var defaults = defaultSettings_();
  insertRows_('Settings', Object.keys(defaults)
    .filter(function (key) { return existing.indexOf(key) < 0; })
    .map(function (key) { return { key: key, value: defaults[key] }; }));
}

function setupFolder_() {
  var id = prop_('ROOT_FOLDER_ID');
  if (id) {
    DriveApp.getFolderById(id);
    return;
  }
  setProp_('ROOT_FOLDER_ID', DriveApp.createFolder('ไฟล์งานสารบรรณ').getId());
}

function triggerNames_() {
  return ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); });
}

function setupTriggers_() {
  var names = triggerNames_();
  if (names.indexOf('processOcr') < 0) ScriptApp.newTrigger('processOcr').timeBased().everyMinutes(5).create();
  if (names.indexOf('weeklyBackup') < 0) {
    ScriptApp.newTrigger('weeklyBackup').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(2).create();
  }
}

function setupAdmin_() {
  var hasAdmin = readTable_('Users').some(function (u) { return u.role === 'admin'; });
  if (hasAdmin) {
    console.log('มีผู้ดูแลระบบอยู่แล้ว ไม่เปลี่ยนรหัสผ่าน (ถ้าลืมให้รัน resetAdminPassword)');
    return;
  }
  resetAdminPassword();
}

/** ออกรหัสผ่านชั่วคราวใหม่ให้ผู้ใช้ admin */
function resetAdminPassword() {
  withLock_(function () {
    var password = tempPassword_();
    var fields = passwordFields_(password, true);
    fields.role = 'admin';
    fields.active = true;
    var user = findUser_('admin');
    if (user) {
      updateRow_('Users', user._row, fields);
    } else {
      fields.username = 'admin';
      fields.displayName = 'ผู้ดูแลระบบ';
      insertRows_('Users', [fields]);
    }
    revokeSessions_('admin');
    console.log('=== จดรหัสนี้ไว้ (แสดงครั้งเดียว) ===\nชื่อผู้ใช้: admin\nรหัสผ่านชั่วคราว: ' + password);
  });
}

function healthCheck() {
  var lines = [];
  var failed = 0;
  var check = function (label, fix, test) {
    var ok = false;
    var detail = '';
    try {
      ok = test() !== false;
    } catch (error) {
      detail = ' (' + error.message + ')';
    }
    if (!ok) failed++;
    lines.push((ok ? '✅ ผ่าน    ' : '❌ ไม่ผ่าน ') + label + (ok ? '' : detail + '\n      วิธีแก้: ' + fix));
  };
  var rerun = 'รันฟังก์ชัน setup อีกครั้ง';

  ['SPREADSHEET_ID', 'ROOT_FOLDER_ID', 'PEPPER'].forEach(function (key) {
    check('ค่าระบบ ' + key, rerun, function () { return !!prop_(key); });
  });
  check('เปิดฐานข้อมูลได้', 'กู้คืนสเปรดชีตจากถังขยะ หรือดูหัวข้อกู้คืนใน INSTALL.md', function () { return !!db_().getId(); });
  var schema = schema_();
  Object.keys(schema).forEach(function (name) {
    check('ชีต ' + name + ' และหัวคอลัมน์', rerun, function () {
      var headers = headers_(sheet_(name));
      return schema[name].every(function (c) { return headers.indexOf(c.name) >= 0; });
    });
  });
  check('เปิดโฟลเดอร์ไฟล์ได้', 'กู้คืนโฟลเดอร์ "ไฟล์งานสารบรรณ" จากถังขยะ Drive', function () {
    return !DriveApp.getFolderById(prop_('ROOT_FOLDER_ID')).isTrashed();
  });
  check('บริการ Drive API v3', 'ตรวจว่าวาง appsscript.json ครบ (หรือเพิ่ม Services > Drive API v3)', function () {
    return !!Drive.About.get({ fields: 'user' });
  });
  ['processOcr', 'weeklyBackup'].forEach(function (name) {
    check('ตัวตั้งเวลา ' + name, rerun, function () { return triggerNames_().indexOf(name) >= 0; });
  });
  check('มีผู้ดูแลระบบที่ใช้งานได้', 'รันฟังก์ชัน resetAdminPassword', function () {
    return readTable_('Users').some(function (u) { return u.role === 'admin' && u.active; });
  });
  check('ไม่มีไฟล์ที่อ่านข้อความไม่สำเร็จ', 'เปิดรายการที่ ocrStatus = error ในเว็บ แล้วอัปโหลดไฟล์ใหม่', function () {
    return !readTable_('Documents').some(function (d) { return !d.deletedAt && d.ocrStatus === 'error'; });
  });

  lines.push(failed ? 'สรุป: ไม่ผ่าน ' + failed + ' รายการ' : 'สรุป: ผ่านทั้งหมด');
  console.log(lines.join('\n'));
  return failed === 0;
}
