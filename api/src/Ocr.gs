/** ดึงข้อความจากไฟล์ด้วยการแปลงเป็น Google Docs ภายในบัญชีเดียวกัน (time trigger) */
var OCR_BUDGET_MS = 4 * 60 * 1000;
var OCR_MAX_TRIES = 3;

function pendingOcr_() {
  return readTable_('Documents').filter(function (d) {
    return !d.deletedAt && d.ocrStatus === 'pending' && d.fileId;
  });
}

function processOcr() {
  var pending = pendingOcr_();
  if (!pending.length) return;
  var started = Date.now();
  var acquired = withLock_(function () {
    if (Number(prop_('OCR_RUNNING') || 0) > Date.now()) return false;
    setProp_('OCR_RUNNING', String(Date.now() + 7 * 60 * 1000));
    return true;
  });
  if (!acquired) return;
  try {
    for (var i = 0; i < pending.length && Date.now() - started < OCR_BUDGET_MS; i++) {
      var doc = pending[i];
      var key = 'OCR_TRY_' + doc.id;
      var tries = Number(prop_(key) || 0) + 1;
      if (tries > OCR_MAX_TRIES) {
        finishOcr_(doc, 'error', '');
        deleteProp_(key);
        continue;
      }
      setProp_(key, String(tries));
      try {
        finishOcr_(doc, 'done', extractText_(doc));
        deleteProp_(key);
      } catch (error) {
        console.error('OCR ' + doc.id + ': ' + error);
        if (tries >= OCR_MAX_TRIES) {
          finishOcr_(doc, 'error', '');
          deleteProp_(key);
        }
      }
    }
  } finally {
    deleteProp_('OCR_RUNNING');
  }
}

function extractText_(doc) {
  var blob = DriveApp.getFileById(doc.fileId).getBlob().setContentType(doc.mimeType);
  var temp = Drive.Files.create(
    { name: 'ocr-temp-' + doc.id, mimeType: 'application/vnd.google-apps.document', parents: [prop_('ROOT_FOLDER_ID')] },
    blob,
    { ocrLanguage: 'th', fields: 'id' }
  );
  try {
    var response = UrlFetchApp.fetch(
      'https://www.googleapis.com/drive/v3/files/' + temp.id + '/export?mimeType=text/plain',
      { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } }
    );
    return response.getContentText('UTF-8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim();
  } finally {
    Drive.Files.remove(temp.id);
  }
}

function finishOcr_(doc, status, text) {
  withLock_(function () {
    var fresh = readTable_('Documents').filter(function (d) { return d.id === doc.id; })[0];
    // ไฟล์ถูกเปลี่ยนระหว่างประมวลผล ให้รอบถัดไปทำไฟล์ใหม่
    if (!fresh || fresh.fileId !== doc.fileId) return;
    var chunks = [];
    for (var i = 0; i < text.length; i += CHUNK_SIZE) {
      chunks.push({ docId: doc.id, chunkNo: chunks.length + 1, text: text.slice(i, i + CHUNK_SIZE) });
    }
    deleteWhere_('ContentIndex', 'docId', doc.id);
    insertRows_('ContentIndex', chunks);
    updateRow_('Documents', fresh._row, { ocrStatus: status });
  });
}
