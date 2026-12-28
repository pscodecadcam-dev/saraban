/** จุดรับคำขอของ API: POST {action, token, payload} ตอบ {ok, data, error} */
function appError_(code, message) {
  var error = new Error(message);
  error.code = code;
  return error;
}

function routes_() {
  return {
    'auth.login': { fn: authLogin_, open: true },
    'auth.logout': { fn: authLogout_, pending: true },
    'auth.me': { fn: authMe_, pending: true },
    'auth.changePassword': { fn: authChangePassword_, pending: true },
    'documents.search': { fn: documentsSearch_ },
    'documents.get': { fn: documentsGet_ },
    'documents.create': { fn: documentsCreate_ },
    'documents.update': { fn: documentsUpdate_ },
    'documents.delete': { fn: documentsDelete_, admin: true },
    'files.get': { fn: filesGet_ },
    'users.list': { fn: usersList_, admin: true },
    'users.save': { fn: usersSave_, admin: true },
    'users.resetPassword': { fn: usersResetPassword_, admin: true },
    'stats.visit': { fn: statsVisit_, open: true }
  };
}

function handle_(request) {
  var routes = routes_();
  var action = String(request.action || '');
  if (!Object.prototype.hasOwnProperty.call(routes, action)) throw appError_('BAD_REQUEST', 'ไม่รู้จักคำสั่งนี้');
  var route = routes[action];
  var context = { token: String(request.token || ''), user: null };
  if (!route.open) {
    context.user = sessionUser_(context.token);
    if (!context.user) throw appError_('AUTH', 'กรุณาเข้าสู่ระบบใหม่');
    if (context.user.mustChangePassword && !route.pending) {
      throw appError_('MUST_CHANGE', 'กรุณาเปลี่ยนรหัสผ่านก่อนใช้งาน');
    }
    if (route.admin && context.user.role !== 'admin') throw appError_('FORBIDDEN', 'ไม่มีสิทธิ์ใช้งานส่วนนี้');
  }
  return route.fn(request.payload || {}, context);
}

function doPost(e) {
  var response;
  try {
    var request = JSON.parse(e.postData.contents);
    response = { ok: true, data: handle_(request), error: null };
  } catch (error) {
    if (!error.code) console.error(error.stack || error);
    response = {
      ok: false,
      data: null,
      error: error.code
        ? { code: error.code, message: error.message }
        : { code: 'SERVER', message: 'เกิดข้อผิดพลาดในระบบ กรุณาให้ผู้ดูแลรัน healthCheck()' }
    };
  }
  return ContentService.createTextOutput(JSON.stringify(response)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return ContentService.createTextOutput('API ระบบงานสารบรรณทำงานอยู่');
}

/** นับผู้เข้าชม และส่งข้อมูลสาธารณะสำหรับหัว/ท้ายหน้า */
function statsVisit_(payload) {
  var read = function () {
    var settings = readSettings_();
    return {
      agencyName: settings.agencyName,
      developerName: settings.developerName,
      contact: settings.contact,
      visitCount: Number(settings.visitCount) || 0
    };
  };
  if (!payload.count) return read();
  return withLock_(function () {
    var info = read();
    info.visitCount++;
    var row = readTable_('Settings').filter(function (r) { return r.key === 'visitCount'; })[0];
    if (row) updateRow_('Settings', row._row, { value: String(info.visitCount) });
    else insertRows_('Settings', [{ key: 'visitCount', value: String(info.visitCount) }]);
    return info;
  });
}
