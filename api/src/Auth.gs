/** รหัสผ่าน เซสชัน และการจัดการผู้ใช้ */
var TOKEN_HOURS = 12;
var MAX_FAILS = 5;
var LOCK_MINUTES = 15;
var HASH_ROUNDS = 1000;
var MIN_PASSWORD = 8;

function toHex_(bytes) {
  return bytes.map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

function sha256_(text) {
  return toHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8));
}

function randomHex_() {
  return sha256_(Utilities.getUuid() + Utilities.getUuid());
}

function tempPassword_() {
  var alphabet = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  var hex = randomHex_();
  var out = '';
  for (var i = 0; i < 12; i++) out += alphabet.charAt(parseInt(hex.substr(i * 4, 4), 16) % alphabet.length);
  return out;
}

/** PBKDF2-HMAC-SHA256 หนึ่งบล็อก ผสม pepper */
function hashPassword_(password, salt) {
  var pepper = prop_('PEPPER');
  if (!pepper) throw new Error('ไม่พบ PEPPER กรุณารัน setup()');
  var key = Utilities.newBlob(password + '\n' + pepper).getBytes();
  var block = Utilities.computeHmacSha256Signature(Utilities.newBlob(salt).getBytes(), key);
  var result = block.slice();
  for (var i = 1; i < HASH_ROUNDS; i++) {
    block = Utilities.computeHmacSha256Signature(block, key);
    for (var j = 0; j < result.length; j++) result[j] ^= block[j];
  }
  return toHex_(result);
}

function passwordFields_(password, mustChange) {
  var salt = randomHex_();
  return {
    salt: salt,
    passwordHash: hashPassword_(password, salt),
    mustChangePassword: mustChange,
    failedCount: 0,
    lockedUntil: ''
  };
}

function findUser_(username) {
  var name = String(username || '').trim().toLowerCase();
  return readTable_('Users').filter(function (u) { return u.username.toLowerCase() === name; })[0] || null;
}

function publicUser_(u) {
  return {
    username: u.username,
    displayName: u.displayName,
    role: u.role,
    active: u.active,
    mustChangePassword: u.mustChangePassword
  };
}

function createSession_(username) {
  var store = PropertiesService.getScriptProperties();
  var all = store.getProperties();
  Object.keys(all).forEach(function (key) {
    if (key.indexOf('S_') === 0 && JSON.parse(all[key]).exp < Date.now()) store.deleteProperty(key);
  });
  var token = randomHex_();
  store.setProperty('S_' + sha256_(token), JSON.stringify({ u: username, exp: Date.now() + TOKEN_HOURS * 3600000 }));
  return token;
}

function revokeSessions_(username) {
  var store = PropertiesService.getScriptProperties();
  var all = store.getProperties();
  Object.keys(all).forEach(function (key) {
    if (key.indexOf('S_') === 0 && JSON.parse(all[key]).u === username) store.deleteProperty(key);
  });
}

function sessionUser_(token) {
  if (!token) return null;
  var key = 'S_' + sha256_(token);
  var raw = prop_(key);
  if (!raw) return null;
  var session = JSON.parse(raw);
  var user = session.exp > Date.now() ? findUser_(session.u) : null;
  if (!user || !user.active) {
    deleteProp_(key);
    return null;
  }
  return user;
}

/** ตรวจรหัสผ่านและนับครั้งที่ผิด ต้องเรียกภายใน withLock_ */
function checkPassword_(user, password) {
  if (user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now()) {
    throw appError_('LOCKED', 'บัญชีถูกล็อกชั่วคราว กรุณารอ ' + LOCK_MINUTES + ' นาที');
  }
  if (hashPassword_(password, user.salt) === user.passwordHash) return true;
  var fails = user.failedCount + 1;
  var locked = fails >= MAX_FAILS;
  updateRow_('Users', user._row, {
    failedCount: locked ? 0 : fails,
    lockedUntil: locked ? new Date(Date.now() + LOCK_MINUTES * 60000).toISOString() : ''
  });
  return false;
}

function authLogin_(payload) {
  var password = String(payload.password || '').slice(0, 200);
  return withLock_(function () {
    var user = findUser_(payload.username);
    var wrong = appError_('LOGIN', 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
    if (!user || !user.active) {
      hashPassword_(password, 'no-such-user');
      throw wrong;
    }
    if (!checkPassword_(user, password)) {
      audit_(user.username, 'auth.loginFailed');
      throw wrong;
    }
    updateRow_('Users', user._row, { failedCount: 0, lockedUntil: '' });
    var token = createSession_(user.username);
    audit_(user.username, 'auth.login');
    return { token: token, user: publicUser_(user) };
  });
}

function authLogout_(payload, context) {
  deleteProp_('S_' + sha256_(context.token));
  audit_(context.user.username, 'auth.logout');
  return {};
}

function authMe_(payload, context) {
  return { user: publicUser_(context.user) };
}

function authChangePassword_(payload, context) {
  var oldPassword = String(payload.oldPassword || '').slice(0, 200);
  var newPassword = String(payload.newPassword || '');
  if (newPassword.length < MIN_PASSWORD || newPassword.length > 200) {
    throw appError_('INVALID', 'รหัสผ่านใหม่ต้องยาว ' + MIN_PASSWORD + '-200 ตัวอักษร');
  }
  if (newPassword === oldPassword) throw appError_('INVALID', 'รหัสผ่านใหม่ต้องไม่ซ้ำรหัสเดิม');
  return withLock_(function () {
    var user = findUser_(context.user.username);
    if (!checkPassword_(user, oldPassword)) throw appError_('INVALID', 'รหัสผ่านเดิมไม่ถูกต้อง');
    updateRow_('Users', user._row, passwordFields_(newPassword, false));
    revokeSessions_(user.username);
    audit_(user.username, 'auth.changePassword');
    user.mustChangePassword = false;
    return { token: createSession_(user.username), user: publicUser_(user) };
  });
}

function usersList_() {
  return { items: readTable_('Users').map(publicUser_) };
}

function usersSave_(payload, context) {
  var username = String(payload.username || '').trim().toLowerCase();
  var displayName = String(payload.displayName || '').trim();
  var role = payload.role === 'admin' ? 'admin' : 'user';
  var active = payload.active !== false;
  if (!/^[a-z][a-z0-9._-]{2,29}$/.test(username)) {
    throw appError_('INVALID', 'ชื่อผู้ใช้ต้องเป็น a-z 0-9 . _ - ยาว 3-30 ตัว และขึ้นต้นด้วยตัวอักษร');
  }
  if (!displayName || displayName.length > 100) throw appError_('INVALID', 'กรุณากรอกชื่อที่แสดง (ไม่เกิน 100 ตัวอักษร)');
  return withLock_(function () {
    var user = findUser_(username);
    if (payload.isNew) {
      if (user) throw appError_('INVALID', 'มีชื่อผู้ใช้นี้แล้ว');
      var password = tempPassword_();
      var item = passwordFields_(password, true);
      item.username = username;
      item.displayName = displayName;
      item.role = role;
      item.active = active;
      insertRows_('Users', [item]);
      audit_(context.user.username, 'users.create:' + username);
      return { tempPassword: password };
    }
    if (!user) throw appError_('NOT_FOUND', 'ไม่พบผู้ใช้');
    if (user.username === context.user.username && (role !== 'admin' || !active)) {
      throw appError_('INVALID', 'ไม่สามารถลดสิทธิ์หรือปิดบัญชีของตนเองได้');
    }
    updateRow_('Users', user._row, { displayName: displayName, role: role, active: active });
    if (!active) revokeSessions_(user.username);
    audit_(context.user.username, 'users.update:' + username);
    return {};
  });
}

function usersResetPassword_(payload, context) {
  return withLock_(function () {
    var user = findUser_(payload.username);
    if (!user) throw appError_('NOT_FOUND', 'ไม่พบผู้ใช้');
    var password = tempPassword_();
    updateRow_('Users', user._row, passwordFields_(password, true));
    revokeSessions_(user.username);
    audit_(context.user.username, 'users.resetPassword:' + user.username);
    return { tempPassword: password };
  });
}
