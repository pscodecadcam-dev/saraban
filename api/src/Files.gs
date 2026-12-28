/** ไฟล์แนบใน Google Drive (ไม่แชร์สาธารณะ ส่งผ่าน files.get เท่านั้น) */
function fileKinds_() {
  return {
    pdf: { mime: 'application/pdf', magic: [0x25, 0x50, 0x44, 0x46] },
    docx: {
      mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      magic: [0x50, 0x4b, 0x03, 0x04]
    },
    jpg: { mime: 'image/jpeg', magic: [0xff, 0xd8, 0xff] },
    jpeg: { mime: 'image/jpeg', magic: [0xff, 0xd8, 0xff] },
    png: { mime: 'image/png', magic: [0x89, 0x50, 0x4e, 0x47] }
  };
}

function decodeFile_(input) {
  var name = String(input.name || '').replace(/[\\\/\x00-\x1f]/g, '_').slice(-150);
  var extension = name.split('.').pop().toLowerCase();
  var kinds = fileKinds_();
  if (!Object.prototype.hasOwnProperty.call(kinds, extension)) {
    throw appError_('INVALID', 'รองรับเฉพาะไฟล์ PDF, DOCX, JPG, PNG');
  }
  var kind = kinds[extension];
  var data = String(input.base64 || '');
  if (data.length > Math.ceil(MAX_FILE_BYTES / 3) * 4) throw appError_('INVALID', 'ไฟล์ต้องไม่เกิน 10 MB');
  var bytes = Utilities.base64Decode(data);
  if (!bytes.length || bytes.length > MAX_FILE_BYTES) throw appError_('INVALID', 'ไฟล์ว่างหรือใหญ่เกิน 10 MB');
  var matches = kind.magic.every(function (b, i) { return (bytes[i] & 255) === b; });
  if (!matches) throw appError_('INVALID', 'เนื้อไฟล์ไม่ตรงกับนามสกุล');
  return { name: name, mime: kind.mime, bytes: bytes };
}

function childFolder_(parent, name) {
  var found = parent.getFoldersByName(name);
  while (found.hasNext()) {
    var folder = found.next();
    if (!folder.isTrashed()) return folder;
  }
  return parent.createFolder(name);
}

/** โฟลเดอร์ ปี(พ.ศ.)/รับ|ส่ง/เดือน */
function saveFile_(file, type, regDate) {
  var folder = withLock_(function () {
    var root = DriveApp.getFolderById(prop_('ROOT_FOLDER_ID'));
    var year = childFolder_(root, String(Number(regDate.slice(0, 4)) + 543));
    var kind = childFolder_(year, type === 'IN' ? 'รับ' : 'ส่ง');
    return childFolder_(kind, regDate.slice(5, 7));
  });
  var created = folder.createFile(Utilities.newBlob(file.bytes, file.mime, file.name));
  return { fileId: created.getId(), fileName: file.name, mimeType: file.mime, fileSize: file.bytes.length };
}

function trashFile_(fileId) {
  try {
    DriveApp.getFileById(fileId).setTrashed(true);
  } catch (error) {
    console.warn('ย้ายไฟล์ลงถังขยะไม่สำเร็จ: ' + error);
  }
}

function filesGet_(payload, context) {
  var doc = findDoc_(payload.id);
  if (!doc.fileId) throw appError_('NOT_FOUND', 'รายการนี้ไม่มีไฟล์แนบ');
  var blob = DriveApp.getFileById(doc.fileId).getBlob();
  audit_(context.user.username, 'files.get', doc.id);
  return { name: doc.fileName, mimeType: doc.mimeType, base64: Utilities.base64Encode(blob.getBytes()) };
}
