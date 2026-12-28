/** นิยามฐานข้อมูลและค่าคงที่ของระบบ (แก้ที่ไฟล์นี้ที่เดียว) */
var TZ = 'Asia/Bangkok';
var CHUNK_SIZE = 45000;
var PAGE_SIZE = 10;
var MAX_FILE_BYTES = 10 * 1024 * 1024;

/** ชนิดคอลัมน์: text, int, bool, date (yyyy-MM-dd), datetime (ISO) */
function col_(name, type, def, options) {
  return { name: name, type: type || 'text', def: def === undefined ? '' : def, options: options || null };
}

function schema_() {
  return {
    Documents: [
      col_('id'), col_('type', 'text', 'IN', ['IN', 'OUT']), col_('regNo', 'int', 0), col_('year', 'int', 0),
      col_('regDate', 'date'), col_('docNo'), col_('docDate', 'date'), col_('subject'), col_('ownerAgency'),
      col_('fromTo'), col_('urgency', 'text', 'ปกติ', ['ปกติ', 'ด่วน', 'ด่วนมาก', 'ด่วนที่สุด']), col_('summary'),
      col_('fileId'), col_('fileName'), col_('mimeType'), col_('fileSize', 'int', 0),
      col_('ocrStatus', 'text', 'none', ['none', 'pending', 'done', 'error']),
      col_('createdBy'), col_('createdAt', 'datetime'), col_('updatedAt', 'datetime'), col_('deletedAt', 'datetime')
    ],
    ContentIndex: [col_('docId'), col_('chunkNo', 'int', 0), col_('text')],
    Users: [
      col_('username'), col_('displayName'), col_('passwordHash'), col_('salt'),
      col_('role', 'text', 'user', ['admin', 'user']), col_('active', 'bool', true),
      col_('mustChangePassword', 'bool', true), col_('failedCount', 'int', 0), col_('lockedUntil', 'datetime')
    ],
    AuditLog: [col_('time', 'datetime'), col_('username'), col_('action'), col_('docId')],
    Settings: [col_('key'), col_('value')],
    Counters: [col_('year', 'int', 0), col_('type', 'text', 'IN', ['IN', 'OUT']), col_('lastNo', 'int', 0)]
  };
}

function defaultSettings_() {
  return {
    agencyName: 'ชื่อหน่วยงานของท่าน',
    developerName: 'ชื่อผู้พัฒนา',
    contact: 'ติดต่อผู้ดูแลระบบของหน่วยงาน',
    visitCount: '0'
  };
}
