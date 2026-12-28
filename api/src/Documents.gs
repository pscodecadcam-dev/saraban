/** ทะเบียนหนังสือรับ/ส่ง */
function validDate_(value) {
  var s = String(value || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  var year = Number(s.slice(0, 4));
  return year >= 1950 && year <= 2200 && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
}

function validateDoc_(input) {
  var doc = input || {};
  var text = function (key, label, max, required) {
    var value = String(doc[key] || '').trim();
    if (required && !value) throw appError_('INVALID', 'กรุณากรอก' + label);
    if (value.length > max) throw appError_('INVALID', label + 'ยาวเกิน ' + max + ' ตัวอักษร');
    return value;
  };
  if (doc.type !== 'IN' && doc.type !== 'OUT') throw appError_('INVALID', 'กรุณาเลือกประเภทหนังสือ');
  if (!validDate_(doc.regDate)) throw appError_('INVALID', 'วันลงรับ/ส่งไม่ถูกต้อง');
  if (!validDate_(doc.docDate)) throw appError_('INVALID', 'วันที่หนังสือไม่ถูกต้อง');
  var urgency = doc.urgency || 'ปกติ';
  var allowed = columnMap_('Documents').urgency.options;
  if (allowed.indexOf(urgency) < 0) throw appError_('INVALID', 'ชั้นความเร็วไม่ถูกต้อง');
  return {
    type: doc.type,
    regDate: doc.regDate,
    docNo: text('docNo', 'เลขหนังสือ', 100, true),
    docDate: doc.docDate,
    subject: text('subject', 'ชื่อเรื่อง', 500, true),
    ownerAgency: text('ownerAgency', 'หน่วยงานเจ้าของเรื่อง', 200, false),
    fromTo: text('fromTo', doc.type === 'IN' ? 'รับจาก' : 'ส่งถึง', 200, true),
    urgency: urgency,
    summary: text('summary', 'สรุปย่อ', 5000, false)
  };
}

/** ออกเลขทะเบียน แยกรับ/ส่ง เริ่ม 1 ใหม่ทุกปีปฏิทิน ต้องเรียกภายใน withLock_ */
function nextNumber_(year, type) {
  var row = readTable_('Counters').filter(function (r) { return r.year === year && r.type === type; })[0];
  if (!row) {
    insertRows_('Counters', [{ year: year, type: type, lastNo: 1 }]);
    return 1;
  }
  updateRow_('Counters', row._row, { lastNo: row.lastNo + 1 });
  return row.lastNo + 1;
}

function findDoc_(id) {
  var doc = readTable_('Documents').filter(function (d) { return d.id === String(id) && !d.deletedAt; })[0];
  if (!doc) throw appError_('NOT_FOUND', 'ไม่พบหนังสือ หรือถูกลบแล้ว');
  return doc;
}

function publicDoc_(d) {
  return {
    id: d.id, type: d.type, regNo: d.regNo, year: d.year, regDate: d.regDate, docNo: d.docNo,
    docDate: d.docDate, subject: d.subject, ownerAgency: d.ownerAgency, fromTo: d.fromTo,
    urgency: d.urgency, summary: d.summary, hasFile: !!d.fileId, fileName: d.fileName,
    mimeType: d.mimeType, fileSize: d.fileSize, ocrStatus: d.ocrStatus,
    createdBy: d.createdBy, createdAt: d.createdAt, updatedAt: d.updatedAt
  };
}

function documentsCreate_(payload, context) {
  var doc = validateDoc_(payload.doc);
  var file = payload.file ? decodeFile_(payload.file) : null;
  var saved = file ? saveFile_(file, doc.type, doc.regDate) : null;
  try {
    return withLock_(function () {
      var now = new Date().toISOString();
      doc.id = Utilities.getUuid();
      doc.year = Number(doc.regDate.slice(0, 4));
      doc.regNo = nextNumber_(doc.year, doc.type);
      doc.ocrStatus = saved ? 'pending' : 'none';
      if (saved) Object.assign(doc, saved);
      doc.createdBy = context.user.username;
      doc.createdAt = now;
      doc.updatedAt = now;
      insertRows_('Documents', [doc]);
      audit_(context.user.username, 'documents.create', doc.id);
      return { id: doc.id, regNo: doc.regNo };
    });
  } catch (error) {
    if (saved) trashFile_(saved.fileId);
    throw error;
  }
}

function documentsUpdate_(payload, context) {
  var doc = validateDoc_(payload.doc);
  var current = findDoc_(payload.id);
  if (doc.type !== current.type) throw appError_('INVALID', 'เปลี่ยนประเภทหนังสือไม่ได้ เพราะออกเลขแล้ว');
  if (Number(doc.regDate.slice(0, 4)) !== current.year) {
    throw appError_('INVALID', 'วันลงรับ/ส่งต้องอยู่ในปีเดียวกับเลขทะเบียนเดิม');
  }
  var file = payload.file ? decodeFile_(payload.file) : null;
  var saved = file ? saveFile_(file, doc.type, doc.regDate) : null;
  var oldFileId = '';
  try {
    withLock_(function () {
      var fresh = findDoc_(payload.id);
      if (fresh.updatedAt !== payload.updatedAt) {
        throw appError_('CONFLICT', 'มีผู้แก้ไขรายการนี้ก่อนแล้ว กรุณาเปิดใหม่');
      }
      if (saved) {
        oldFileId = fresh.fileId;
        Object.assign(doc, saved);
        doc.ocrStatus = 'pending';
        deleteWhere_('ContentIndex', 'docId', fresh.id);
        deleteProp_('OCR_TRY_' + fresh.id);
      }
      doc.updatedAt = new Date().toISOString();
      updateRow_('Documents', fresh._row, doc);
      audit_(context.user.username, 'documents.update', fresh.id);
    });
  } catch (error) {
    if (saved) trashFile_(saved.fileId);
    throw error;
  }
  if (oldFileId) trashFile_(oldFileId);
  return { id: current.id, regNo: current.regNo };
}

/** ลบแบบซ่อน ข้อมูลและไฟล์ยังอยู่ กู้คืนได้โดยล้างช่อง deletedAt */
function documentsDelete_(payload, context) {
  return withLock_(function () {
    var doc = findDoc_(payload.id);
    updateRow_('Documents', doc._row, { deletedAt: new Date().toISOString() });
    audit_(context.user.username, 'documents.delete', doc.id);
    return {};
  });
}

function contentByDoc_(onlyId) {
  var chunks = {};
  readTable_('ContentIndex').forEach(function (row) {
    if (onlyId && row.docId !== onlyId) return;
    (chunks[row.docId] = chunks[row.docId] || []).push(row);
  });
  var result = {};
  Object.keys(chunks).forEach(function (id) {
    result[id] = chunks[id]
      .sort(function (a, b) { return a.chunkNo - b.chunkNo; })
      .map(function (c) { return c.text; })
      .join('');
  });
  return result;
}

/** ตัวพิมพ์เล็ก และแปลงเลขไทยเป็นอารบิกเพื่อให้ค้นเจอทั้งสองแบบ */
function normalize_(value) {
  return String(value || '').toLowerCase().replace(/[๐-๙]/g, function (d) {
    return String(d.charCodeAt(0) - 0x0e50);
  }).trim();
}

function documentsSearch_(payload) {
  var q = payload || {};
  var has = function (value, term) { return normalize_(value).indexOf(normalize_(term)) >= 0; };
  var compact = function (value) { return normalize_(value).replace(/\s+/g, ''); };
  var rows = readTable_('Documents').filter(function (d) {
    if (d.deletedAt) return false;
    if (q.type && d.type !== q.type) return false;
    if (q.regFrom && d.regDate < q.regFrom) return false;
    if (q.regTo && d.regDate > q.regTo) return false;
    if (q.docFrom && d.docDate < q.docFrom) return false;
    if (q.docTo && d.docDate > q.docTo) return false;
    if (q.docNo && !has(d.docNo, q.docNo)) return false;
    if (q.subject && !has(d.subject, q.subject)) return false;
    if (q.agency && !has(d.ownerAgency, q.agency) && !has(d.fromTo, q.agency)) return false;
    return true;
  });
  if (q.content && compact(q.content)) {
    var term = compact(q.content);
    var content = contentByDoc_();
    rows = rows.filter(function (d) {
      return compact(d.summary).indexOf(term) >= 0 || compact(content[d.id]).indexOf(term) >= 0;
    });
  }
  rows.sort(function (a, b) {
    return b.regDate.localeCompare(a.regDate) || b.createdAt.localeCompare(a.createdAt);
  });
  var pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  var page = Math.min(pages, Math.max(1, Math.floor(Number(q.page)) || 1));
  return {
    items: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map(publicDoc_),
    total: rows.length,
    page: page,
    pages: pages
  };
}

function documentsGet_(payload) {
  var doc = findDoc_(payload.id);
  return { doc: publicDoc_(doc), content: contentByDoc_(doc.id)[doc.id] || '' };
}
