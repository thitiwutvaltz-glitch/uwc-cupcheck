/**
 * UWC Proc API — หลังบ้านของหน้าเว็บ uwellcareplus.com/proc/ (ระบบหัตถการพยาบาล)
 * เข้าด้วย LINE (ตรวจ id token กับ LINE ทุกครั้ง) + ต้องได้รับอนุมัติ
 *   - พยาบาลที่อนุมัติแล้วในระบบยา (แท็บ Cup_LineUsers) เข้าได้เลยในบทบาทพยาบาล (อ่านอย่างเดียว ไม่แก้ชีตระบบยา)
 *   - แท็บ Web_Users ในชีตหัตถการ เก็บบทบาท CS / แอดมิน ผู้ใช้ใหม่ และการปิดสิทธิ์
 * อ่าน/เขียนชีต "หัตถการพยาบาล - Uwellcare (AppSheet)" ชุดเดิม รูปแบบข้อมูลเหมือนแอป AppSheet
 * จึงใช้คู่กับแอปเดิมและสคริปต์รายงาน Excel ได้ ลบได้เฉพาะรายการหัตถการ (เก็บสำเนาไว้ในแท็บ Web_ลบแล้ว)
 * พยาบาลไม่เห็นราคาหรือยอดเงินใดๆ (หลังบ้านไม่ส่งออกไปเลย)
 * สร้าง 12/12/2569
 */
var SHEET_ID = '1vLD_AQ11twtwACCG5uL_eex49jGz1q65SrBGniJ9fWM';      // หัตถการ
var PT_SHEET_ID = '1B6Jp5mdbg1JWoxENrqsNjDl_GKjnwnvK9RJQzt_oYOQ';   // ผู้ป่วย + UWC_Map (ชุดเดียวกับแอป AppSheet)
var MED_SHEET_ID = '1E_bruNoqvmB56y1LTp2HFQ3oCV68gooaPqZButB9XSs';  // ระบบยา: Cup_LineUsers (อ่านอย่างเดียว)
var TZ = 'Asia/Bangkok';
var BRANCHES = ['ศรีนครินทร์', 'Victory', 'พระราม 3'];
var SEP = ' · ';
var LOG_IMG = '1brjeyF5pX466lehUudRBcWtsniIHgHcu';
var FOLDERS = {
  log: { id: LOG_IMG, prefix: 'บันทึกหัตถการ_Images/' },
  visit: { id: '1s34gL2rrBzovCQRlxd06NNkWNtDMC-Cx', prefix: 'เยี่ยมไข้_Images/' },
  doc: { name: 'แพทย์เยี่ยม_รายคน_Images', prefix: 'แพทย์เยี่ยม_รายคน_Images/' },
  inc: { name: 'อุบัติการณ์_Images', prefix: 'อุบัติการณ์_Images/' }
};
var USERS = 'Web_Users', AUDIT = 'Web_Log';
var LOGS = 'บันทึกหัตถการ', VISITS = 'ครั้งที่ทำ', PRICES = 'หัตถการ', NURSES = 'พยาบาล';
var ROUNDS = 'เยี่ยมไข้', DOCR = 'แพทย์เยี่ยม', DOCP = 'แพทย์เยี่ยม_รายคน', SHIFTS = 'เวรประจำวัน', INC = 'อุบัติการณ์', REPORTS = 'รายงานหัตถการ';
var ROLES = ['พยาบาล', 'CS', 'แอดมิน'];
var RELATIVE = ['ไม่ได้นำมา', 'นำมาบางส่วน', 'นำมาครบ'];
var LEVELS = ['🟡 เฝ้าระวัง', '🔴 ด่วน (แจ้งแพทย์/ญาติ)', '🏥 Admit รพ.'];
var WATCH = ['Falling precaution', 'เฝ้าระวังแผลกดทับ', 'เฝ้าระวังการสำลัก', 'ติดตามอาการไข้ ไอ เหนื่อย', 'Secretion obstruction / suction PRN',
  'เฝ้าระวังอาการชัก', 'Hypo/Hyperglycemia (เจาะ DTX)', 'Contact precaution', 'ติดตามการรับประทานอาหาร', 'ติดตามการขับถ่าย/ปัสสาวะ',
  'Obs ระดับความรู้สึกตัว', 'ติดตามการนอนหลับ/สับสน', 'เฝ้าระวังการแกะเกา/ดึงสาย', 'Bleeding precautions', 'ติดตามอาการปวด'];
var SHIFT_VALUES = ['Day', 'Night'];   // เวรเช้า / เวรดึก (ไม่มีเวรบ่าย)
var INC_TYPES = ['ล้ม', 'แผลกดทับใหม่', 'ความคลาดเคลื่อนทางยา', 'สำลัก', 'อื่นๆ'];
var INC_LEVELS = ['ไม่บาดเจ็บ', 'บาดเจ็บเล็กน้อย', 'บาดเจ็บต้องส่งโรงพยาบาล'];
var INC_STATUS = ['รายงานแล้ว', 'หัวหน้าตรวจแล้ว', 'แจ้งญาติแล้ว', 'วิเคราะห์สาเหตุแล้ว', 'ปิดเรื่อง'];
var INC_REPORT = ['ไม่ต้องรายงาน', 'ต้องรายงาน', 'รายงานแล้ว'];

function doGet() { return json_({ ok: true, service: 'UWC Proc API' }); }

function doPost(e) {
  try {
    var b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var who = verify_(b.idToken);
    if (b.action === 'me') return json_(me_(who));
    var u = userOf_(who.sub);
    if (!u || u.status !== 'approved') return json_({ ok: false, error: 'ยังไม่ได้รับอนุมัติ', code: 'pending' });
    u.who = who;
    var fn = ACTIONS[b.action];
    if (!fn) return json_({ ok: false, error: 'ไม่รู้จักคำสั่ง' });
    var out = fn(b, u) || {};
    out.ok = true;
    return json_(out);
  } catch (err) {
    console.error(err && err.stack || err);
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}

var ACTIONS = {
  boot: boot_, day: day_, patient: patient_, branchPages: branchPages_, photos: photos_,
  upPhoto: upPhoto_, img: img_,
  saveVisit: saveVisit_, editItem: editItem_,
  rounds: rounds_, saveRound: saveRound_,
  nrGet: nrGet_, nrSave: nrSave_, nrDel: nrDel_, nrDone: nrDone_,   // 24/12/69 เยี่ยมไข้แบบแตะ อยู่ในไฟล์ NurseRound.gs
  cvGet: cvGet_, cvSave: cvSave_, cvDel: cvDel_, cvCase: cvCase_, cvSum: cvSum_,   // 30/12/69 CS เยี่ยมคนไข้ อยู่ในไฟล์ CsVisit.gs
  docRounds: docRounds_, saveDocRound: saveDocRound_, saveDocPatient: saveDocPatient_,
  shifts: shifts_, saveShift: saveShift_,
  incidents: incidents_, saveIncident: saveIncident_, updIncident: updIncident_,
  billing: billing_, reports: reports_, reqReport: reqReport_,
  prices: prices_, setPrice: setPrice_,
  users: users_, setUser: setUser_
};

/* ---------------- LINE + users ---------------- */
function verify_(idToken) {
  if (!idToken) throw new Error('ไม่มี LINE token');
  var cid = PropertiesService.getScriptProperties().getProperty('LINE_CHANNEL_ID');
  if (!cid) throw new Error('ยังไม่ได้ตั้ง LINE_CHANNEL_ID');
  var vc = CacheService.getScriptCache();
  var vk = 'v:' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, idToken)).slice(0, 40);
  var vh = vc.get(vk);
  if (vh) return JSON.parse(vh);
  var res = UrlFetchApp.fetch('https://api.line.me/oauth2/v2.1/verify', { method: 'post', payload: { id_token: idToken, client_id: cid }, muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('ยืนยันตัวตน LINE ไม่ผ่าน กรุณาปิดแล้วเปิดใหม่');
  var j = JSON.parse(res.getContentText());
  var who = { sub: j.sub, name: j.name || '', picture: j.picture || '' };
  try { vc.put(vk, JSON.stringify(who), 300); } catch (e) {}
  return who;
}

function usersSheet_() {
  var s = ss_(), sh = s.getSheetByName(USERS);
  if (!sh) {
    sh = s.insertSheet(USERS);
    sh.appendRow(['LineUserId', 'LineName', 'ชื่อ', 'บทบาท', 'สาขา', 'สถานะ', 'ขอเมื่อ', 'อนุมัติเมื่อ', 'อนุมัติโดย']);
    sh.setFrozenRows(1);
  }
  return sh;
}
// approved LINE users of the med system (read only): { sub: {name, admin} }
function medUsers_() {
  var c = cGet_('medu'); if (c) return c;
  var out = {};
  try {
    var sh = SpreadsheetApp.openById(MED_SHEET_ID).getSheetByName('Cup_LineUsers');
    var v = sh.getDataRange().getValues(), h = v[0].map(String);
    var iId = h.indexOf('LineUserId'), iSt = h.indexOf('StaffID'), iNm = h.indexOf('StaffName'), iS = h.indexOf('Status');
    for (var i = 1; i < v.length; i++) {
      if (String(v[i][iS]).trim() !== 'approved') continue;
      var sub = String(v[i][iId]).trim(); if (!sub) continue;
      out[sub] = { name: String(v[i][iNm]).trim(), admin: String(v[i][iSt]).trim() === 'ADMIN' };
    }
  } catch (e) { console.error('medUsers ' + e); }
  cPut_('medu', out, 300);
  return out;
}
function nurseBranches_(name) {
  var r = ctable_(NURSES).rows.filter(function (x) { return String(x['ชื่อพยาบาล']).trim() === name; })[0];
  if (!r) return BRANCHES.slice();
  var list = String(r['สาขา'] || '').split(/\s*,\s*/).map(function (x) { return x.trim(); });
  var br = BRANCHES.filter(function (x) { return list.indexOf(x) >= 0; });
  return br.length ? br : BRANCHES.slice();
}
function userOf_(sub) {
  var c = CacheService.getScriptCache(), k = 'u:' + sub, h = c.get(k);
  if (h) return JSON.parse(h);
  usersSheet_();
  var t = table_(USERS), r = null, u = null;
  for (var i = 0; i < t.rows.length; i++) if (String(t.rows[i].LineUserId) === sub) { r = t.rows[i]; break; }
  if (r) {
    var role = ROLES.indexOf(String(r['บทบาท']).trim()) >= 0 ? String(r['บทบาท']).trim() : 'พยาบาล';
    var name = String(r['ชื่อ'] || r.LineName || '').trim();
    var br = String(r['สาขา'] || '').trim();
    var branches = role !== 'พยาบาล' ? BRANCHES.slice()
      : (br === '' || br === 'ทุกสาขา') ? nurseBranches_(name)
      : BRANCHES.filter(function (x) { return br.split(/\s*,\s*/).indexOf(x) >= 0; });
    u = { sub: sub, name: name, role: role, branches: branches, status: String(r['สถานะ']).trim(), src: 'web' };
  } else {
    var m = medUsers_()[sub];
    if (m) u = { sub: sub, name: m.name, role: m.admin ? 'แอดมิน' : 'พยาบาล', branches: m.admin ? BRANCHES.slice() : nurseBranches_(m.name), status: 'approved', src: 'med' };
  }
  if (!u) return null;
  try { c.put(k, JSON.stringify(u), 120); } catch (e) {}
  return u;
}
function me_(who) {
  var u = userOf_(who.sub);
  if (!u) {
    var lock = LockService.getScriptLock(); lock.waitLock(20000);
    try {
      if (!userOf_(who.sub)) usersSheet_().appendRow([who.sub, who.name, who.name, 'พยาบาล', '', 'pending', new Date(), '', '']);
    } finally { lock.releaseLock(); }
    return { ok: true, status: 'pending', name: who.name };
  }
  return { ok: true, status: u.status, name: u.name, role: u.role, branches: u.branches, branchAll: BRANCHES };
}
function needBranch_(u, br) {
  if (BRANCHES.indexOf(br) < 0) throw new Error('สาขาไม่ถูกต้อง');
  if (u.branches.indexOf(br) < 0) throw new Error('ไม่มีสิทธิ์สาขานี้');
}
function needMoney_(u) { if (u.role === 'พยาบาล') throw new Error('เฉพาะ CS หรือแอดมิน'); }
function needAdmin_(u) { if (u.role !== 'แอดมิน') throw new Error('เฉพาะแอดมิน'); }
function seesMoney_(u) { return u.role === 'CS' || u.role === 'แอดมิน'; }
function branchOfKey_(key) { var p = String(key || '').split(SEP); return p.length > 1 ? p[p.length - 1].trim() : ''; }

function audit_(u, action, ref, detail) {
  try {
    var s = ss_(), sh = s.getSheetByName(AUDIT);
    if (!sh) { sh = s.insertSheet(AUDIT); sh.appendRow(['เวลา', 'LineUserId', 'ชื่อ', 'คำสั่ง', 'อ้างอิง', 'รายละเอียด']); sh.setFrozenRows(1); }
    sh.appendRow([new Date(), u.sub, u.name, action, ref || '', String(detail || '').slice(0, 500)]);
  } catch (e) { console.error('audit ' + e); }
}

/* ---------------- sheet helpers ---------------- */
var SS_ = null, PT_ = null;
function ss_() { return SS_ || (SS_ = SpreadsheetApp.openById(SHEET_ID)); }
function pss_() { return PT_ || (PT_ = SpreadsheetApp.openById(PT_SHEET_ID)); }
function table_(name, book) {
  var sh = (book || ss_()).getSheetByName(name);
  if (!sh) throw new Error('ไม่พบแท็บ ' + name);
  var v = sh.getDataRange().getValues(), h = v[0].map(function (x) { return String(x).trim(); }), rows = [];
  for (var i = 1; i < v.length; i++) {
    if (v[i].every(function (x) { return x === '' || x === null; })) continue;
    var o = { _row: i + 1 }; h.forEach(function (k, j) { if (k) o[k] = v[i][j]; }); rows.push(o);
  }
  return { sh: sh, h: h, rows: rows };
}
/* 60-second shared copies of slow reads (chunked, Dates kept); any web write to a tab clears its copy */
var CCH_ = 30000;
function cPut_(key, obj, ttl) {
  try {
    var s = JSON.stringify(obj, function (k, v) { var o = this[k]; return o instanceof Date ? { $d: o.getTime() } : v; });
    var tag = String(Date.now()), m = {}, n = 0, at = 0;
    while (at < s.length || n === 0) {
      var end = Math.min(at + CCH_, s.length), cc = s.charCodeAt(end - 1);
      if (end < s.length && cc >= 0xD800 && cc <= 0xDBFF) end--;
      m[key + ':' + tag + ':' + n] = s.substring(at, end); n++; at = end;
    }
    if (n > 900) { console.log('cPut_ too big ' + key + ' ' + n); return; }
    m[key] = n + ':' + tag;
    CacheService.getScriptCache().putAll(m, ttl || 60);
  } catch (e) { console.log('cPut_ failed ' + key + ': ' + e); }
}
function cGet_(key) {
  try {
    var c = CacheService.getScriptCache(), hd = c.get(key); if (!hd) return null;
    var n = +hd.split(':')[0], tag = hd.split(':')[1], ks = [];
    for (var i = 0; i < n; i++) ks.push(key + ':' + tag + ':' + i);
    var g = c.getAll(ks), s = '';
    for (i = 0; i < n; i++) { if (g[ks[i]] == null) return null; s += g[ks[i]]; }
    return JSON.parse(s, function (k, v) { return v && typeof v === 'object' && typeof v.$d === 'number' && Object.keys(v).length === 1 ? new Date(v.$d) : v; });
  } catch (e) { return null; }
}
function cDrop_(key) { try { CacheService.getScriptCache().remove(key); } catch (e) {} }
// how long each shared copy is kept (seconds); web writes clear their own copy at once
var KEEP_SLOW = 900, KEEP = 600;            // patients/prices/nurses change rarely; other tables
var LOGS_FULL_MS = 4 * 60 * 60 * 1000;      // re-read the whole procedure log at least this often (the trigger does it every 3 hours)
var LOGS_DIRTY_MAX_MS = 15 * 60 * 1000;     // 14/12/69: an old/mismatched copy is still given to people for up to this long while the trigger re-reads
function keepOf_(name) { return [PRICES, NURSES, 'UWC_Map', 'ผู้ป่วย'].indexOf(name) >= 0 ? KEEP_SLOW : KEEP; }
function ctable_(name, pt, force) {
  var k = (pt ? 'ptbl:' : 'tbl:') + name, c = force ? null : cGet_(k); if (c && c.rows) return c;
  var t = table_(name, pt ? pss_() : null), o = { h: t.h, rows: t.rows }; cPut_(k, o, keepOf_(name)); return o;
}
// keepLogs: a plain append to บันทึกหัตถการ is picked up by logs_() without a full re-read
function dropCopies_(name, keepLogs) { cDrop_('tbl:' + name); if (name === LOGS && !keepLogs) cDrop_('logs2'); if (name === LOGS || name === VISITS || name === ROUNDS) BRANCHES.forEach(bust_); }
// time trigger (every 5 minutes): keep the shared copies warm so nobody waits for a full read.
// Each run adds only new rows of the procedure log (about 1 s). The whole log is re-read every 3 hours
// (catches rows edited or removed in AppSheet; a full read can take 30 s to several minutes) and the small tables every 12 min, so the daily
// trigger time stays well under Google's limit.
var WARM_FULL_MS = 3 * 60 * 60 * 1000, WARM_TBL_MS = 12 * 60 * 1000;
function warmCache() {
  var p = PropertiesService.getScriptProperties(), now = Date.now(), t0 = now;
  var full = now - (+p.getProperty('WARM_FULL_AT') || 0) > WARM_FULL_MS || !!CacheService.getScriptCache().get('logsDirty'); // 14/12/69: requests no longer re-read; they mark logsDirty
  logs_(full); if (full) p.setProperty('WARM_FULL_AT', String(now));
  var msg = 'logs ' + (full ? 'full ' : 'new rows ') + (Date.now() - t0) + 'ms';
  if (now - (+p.getProperty('WARM_TBL_AT') || 0) > WARM_TBL_MS) {
    t0 = Date.now();
    ctable_('UWC_Map', true, true); ctable_('ผู้ป่วย', true, true);
    [PRICES, NURSES, ROUNDS].forEach(function (n) { ctable_(n, false, true); });
    p.setProperty('WARM_TBL_AT', String(now));
    msg += ', tables ' + (Date.now() - t0) + 'ms';
  }
  BRANCHES.forEach(bust_);
  console.log(msg);
}
function bootKey_(br) { return 'boot:' + today_() + ':' + br; }
function bust_(br) { cDrop_(bootKey_(br)); }
function colIdx_(t, name) { var i = t.h.indexOf(name); if (i < 0) throw new Error('ไม่พบคอลัมน์ ' + name); return i + 1; }
function rowArray_(t, obj) { return t.h.map(function (k) { return obj.hasOwnProperty(k) ? obj[k] : ''; }); }
// append one or more objects as rows in one write; formats = {column: numberFormat}
function appendRows_(t, objs, formats) {
  if (!objs.length) return 0;
  dropCopies_(t.sh.getName(), true);
  var row = t.sh.getLastRow() + 1, need = row + objs.length - 1;
  if (need > t.sh.getMaxRows()) t.sh.insertRowsAfter(t.sh.getMaxRows(), Math.max(50, need - t.sh.getMaxRows()));
  // รหัส 8 ตัวที่บังเอิญเป็นเลขล้วนหรือแบบ 12e34567 ชีตจะแปลงเป็นตัวเลข (0 หน้าหาย) → ตั้งช่องรหัสเป็นข้อความก่อนเขียน
  t.h.forEach(function (k, i) { if (/^รหัส(ครั้ง|รอบ|รายงาน)?$/.test(k)) t.sh.getRange(row, i + 1, objs.length, 1).setNumberFormat('@'); });
  t.sh.getRange(row, 1, objs.length, t.h.length).setValues(objs.map(function (o) { return rowArray_(t, o); }));
  Object.keys(formats || {}).forEach(function (k) { var i = t.h.indexOf(k); if (i >= 0) t.sh.getRange(row, i + 1, objs.length, 1).setNumberFormat(formats[k]); });
  return row;
}
// รหัสในชีตตรงกับรหัสที่ส่งมาไหม: แถวเก่าที่ชีตแปลงรหัสเป็นตัวเลขไปแล้วก็ต้องจับได้ ไม่อย่างนั้นมือถือส่งซ้ำ = บันทึกซ้ำ
function sameId_(v, id) { return String(v) === id || (typeof v === 'number' && v === Number(id)); }
function setCells_(t, rowNum, obj) {
  dropCopies_(t.sh.getName());
  Object.keys(obj).forEach(function (k) { t.sh.getRange(rowNum, colIdx_(t, k)).setValue(obj[k]); });
}
function today_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function nowTime_() { return Utilities.formatDate(new Date(), TZ, 'HH:mm:ss'); }
function dayOf_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  var s = String(v || '').trim(), m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return m[3] + '-' + ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2);
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? m[0] : '';
}
function timeOf_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'HH:mm');
  var m = String(v || '').match(/^(\d{1,2}):(\d{2})/); return m ? ('0' + m[1]).slice(-2) + ':' + m[2] : '';
}
function dateFrom_(ymd) {
  var m = String(ymd || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) throw new Error('วันที่ไม่ถูกต้อง');
  return new Date(+m[1], +m[2] - 1, +m[3]);
}
function addDays_(ymd, n) { var d = dateFrom_(ymd); d.setDate(d.getDate() + n); return Utilities.formatDate(d, TZ, 'yyyy-MM-dd'); }
function daysBetween_(a, b) { return Math.round((dateFrom_(b) - dateFrom_(a)) / 86400000); }
function stamp_(v) { return v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd HH:mm') : String(v || ''); }
function truthy_(v) { return v === true || /^(true|y|yes)$/i.test(String(v)); }
function str_(v, max) { return String(v == null ? '' : v).replace(/\u0000/g, '').slice(0, max || 4000); }
function num_(v) { var n = Number(v); return isFinite(n) ? n : 0; }
function newId_() { return Utilities.getUuid().replace(/-/g, '').slice(0, 8); }
function checkId_(id) { if (!/^[0-9a-f]{8}$/.test(String(id || ''))) throw new Error('รหัสรายการไม่ถูกต้อง'); return String(id); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function checkDay_(day, back) {
  day = String(day || today_());
  if (day > today_() || day < addDays_(today_(), -(back || 7))) throw new Error('บันทึกย้อนหลังได้ไม่เกิน ' + (back || 7) + ' วัน');
  return day;
}
var FMT_D = 'M/d/yyyy', FMT_DT = 'M/d/yyyy H:mm:ss';

/* ---------------- reference data ---------------- */
function patientsBase_(branch) {
  var map = {};
  try { ctable_('UWC_Map', true).rows.forEach(function (r) { map[String(r['รหัสผู้ป่วย']).trim()] = String(r.UWC_ID || '').trim(); }); } catch (e) {}
  var y = addDays_(today_(), -1);
  return ctable_('ผู้ป่วย', true).rows.filter(function (r) { return String(r['สาขา']).trim() === branch && String(r['รหัสผู้ป่วย']).trim(); })
    .map(function (r) {
      var key = String(r['รหัสผู้ป่วย']).trim(), last = dayOf_(r['บันทึกเวรล่าสุด']);
      return { key: key, name: String(r['ชื่อผู้ป่วย'] || '').trim() || key.split(SEP)[0], zone: String(r['Zone'] || '').trim(),
        uwc: map[key] || '', admit: dayOf_(r['วันที่เข้าพัก']), away: !!(last && last < y) };
    }).sort(function (a, c) { return a.zone === c.zone ? (a.name < c.name ? -1 : 1) : (a.zone < c.zone ? -1 : 1); });
}
function nurses_(branch) {
  return ctable_(NURSES).rows.filter(function (r) {
    return truthy_(r['ใช้งาน']) && String(r['ชื่อพยาบาล']).trim() && (!branch || String(r['สาขา'] || '').indexOf(branch) >= 0);
  }).map(function (r) { return String(r['ชื่อพยาบาล']).trim(); });
}
function priceMap_() {
  var m = {};
  ctable_(PRICES).rows.forEach(function (r) {
    var n = String(r['รายการ'] || '').trim(); if (!n) return;
    m[n] = { name: n, type: String(r['ประเภท'] || '').trim(), unit: String(r['หน่วย'] || '').trim(),
      price: r['ราคา (บาท)'], priceAll: r['ราคาเมื่อญาตินำอุปกรณ์มา (บาท)'], pricePart: r['ราคาเมื่อญาตินำมาบางส่วน (บาท)'],
      cycle: num_(r['รอบเปลี่ยน (วัน)']), active: truthy_(r['ใช้งาน']), note: String(r['หมายเหตุ'] || ''), set: String(r['ชุดของใช้'] || ''), _row: r._row };
  });
  return m;
}
function blank_(v) { return v === '' || v === null || v === undefined; }
// same rule as the AppSheet column ค่าบริการ
function fee_(p, qty, rel, charge) {
  if (!charge) return 0;
  if (!p) return '';
  var base = num_(p.price), unit = base;
  if (rel === 'นำมาครบ') unit = blank_(p.priceAll) ? base / 2 : num_(p.priceAll);
  else if (rel === 'นำมาบางส่วน') unit = blank_(p.pricePart) ? base : num_(p.pricePart);
  return num_(qty) * unit;
}
function itemsFor_(u) {
  var m = priceMap_(), money = seesMoney_(u);
  return Object.keys(m).filter(function (k) { return m[k].active; }).map(function (k) {
    var p = m[k], o = { name: p.name, type: p.type, unit: p.unit, cycle: p.cycle };
    if (money) { o.price = p.price; o.priceAll = p.priceAll; o.pricePart = p.pricePart; }
    return o;
  });
}

/* ---------------- บันทึกหัตถการ (compact shared copy) ---------------- */
var L = { row: 0, id: 1, day: 2, time: 3, branch: 4, patient: 5, nurse: 6, item: 7, qty: 8, rel: 9, charge: 10, fee: 11, note: 12, p1: 13, p2: 14, p3: 15, saved: 16, type: 17, visit: 18 };
var LOG_COLS = ['รหัส', 'วันที่', 'เวลา', 'สาขา', 'ผู้ป่วย', 'พยาบาล', 'หัตถการ', 'จำนวน', 'ญาตินำอุปกรณ์มาเอง', 'คิดค่าบริการ', 'ค่าบริการ', 'หมายเหตุ', 'รูป', 'บันทึกเมื่อ', 'ประเภท', 'รหัสครั้ง', 'รูป2', 'รูป3'];
function logRow_(r, ix, rowNum) {
  var id = String(r[ix['รหัส']] || '').trim(); if (!id) return null;
  var pk = String(r[ix['ผู้ป่วย']] || '').trim();
  return [rowNum, id, dayOf_(r[ix['วันที่']]), timeOf_(r[ix['เวลา']]), String(r[ix['สาขา']] || '').trim() || branchOfKey_(pk), pk,
    String(r[ix['พยาบาล']] || '').trim(), String(r[ix['หัตถการ']] || '').trim(), num_(r[ix['จำนวน']]) || 1,
    String(r[ix['ญาตินำอุปกรณ์มาเอง']] || '').trim(), r[ix['คิดค่าบริการ']] === '' ? true : truthy_(r[ix['คิดค่าบริการ']]),
    typeof r[ix['ค่าบริการ']] === 'number' ? r[ix['ค่าบริการ']] : (String(r[ix['ค่าบริการ']]).trim() === '' ? '' : num_(String(r[ix['ค่าบริการ']]).replace(/[^\d.\-]/g, ''))),
    String(r[ix['หมายเหตุ']] || ''), String(r[ix['รูป']] || ''), String(r[ix['รูป2']] || ''), String(r[ix['รูป3']] || ''),
    stamp_(r[ix['บันทึกเมื่อ']]), String(r[ix['ประเภท']] || '').trim(), String(r[ix['รหัสครั้ง']] || '').trim()];
}
// whole procedure log as compact rows. Kept in cache; new rows at the bottom are read alone.
// A full re-read happens when rows were removed, the last known row changed, columns changed,
// the copy is older than LOGS_FULL_MS, or force is set (time trigger).
function logs_(force) { var v = logsRaw_(force); v.forEach(function (r) { r[L.patient] = ck_(r[L.patient]); }); return v; }   // 24/12/69 ชื่อต่างแบบของคนเดียวกัน = คีย์เดียว (ไม่แก้ชุดที่เก็บไว้)
function logsRaw_(force) {
  var sh = ss_().getSheetByName(LOGS), n = sh.getLastRow(), w = sh.getLastColumn(), cache = CacheService.getScriptCache(), c = force ? null : cGet_('logs2');
  if (c && c.v) {
    if (c.w === w && n >= c.n && Date.now() - c.at < LOGS_FULL_MS) {
      var idCol = c.ix['รหัส'] + 1;
      if (String(sh.getRange(c.n, idCol).getValue()) === c.last) {
        if (n === c.n) return c.v;
        var add = sh.getRange(c.n + 1, 1, n - c.n, w).getValues();
        for (var j = 0; j < add.length; j++) { var x = logRow_(add[j], c.ix, c.n + 1 + j); if (x) c.v.push(x); }
        c.n = n; c.last = String(add[add.length - 1][c.ix['รหัส']]);
        cPut_('logs2', c, 21600);
        return c.v;
      }
    }
    // 14/12/69: copy is old or no longer matches the sheet (rows removed/edited in AppSheet, columns changed).
    // A person's request gets the copy it has at once; the time trigger (warmCache) re-reads the whole log on its next run.
    // Only if the trigger has not fixed it within LOGS_DIRTY_MAX_MS does a request read the whole log itself.
    var dAt = +cache.get('logsDirty') || 0;
    if (!dAt) { dAt = Date.now(); try { cache.put('logsDirty', String(dAt), 21600); } catch (e) {} }
    if (Date.now() - dAt < LOGS_DIRTY_MAX_MS) return c.v;
  }
  // only one full read at a time: others wait for its copy (up to ~50 s) instead of reading the whole log too
  if (!force && cache.get('logsReading')) {
    var before = c ? c.at : 0;
    for (var t = 0; t < 25; t++) {
      Utilities.sleep(2000);
      var c2 = cGet_('logs2'); if (c2 && c2.v && c2.at > before) return c2.v;
      if (!cache.get('logsReading')) break;
    }
    var c3 = cGet_('logs2'); if (c3 && c3.v && c3.at > before) return c3.v;
  }
  console.log('logs_ full read: ' + (force ? 'forced' : c ? ('copy n=' + c.n + ' sheet n=' + n + ' age=' + Math.round((Date.now() - c.at) / 1000) + 's') : 'no copy'));
  try { cache.put('logsReading', '1', 120); } catch (e) {}
  try {
    var all = sh.getRange(1, 1, Math.max(n, 1), w).getValues(), h = all[0].map(function (x) { return String(x).trim(); });
    var ix = {}; LOG_COLS.forEach(function (k) { ix[k] = h.indexOf(k); if (ix[k] < 0) throw new Error('ไม่พบคอลัมน์ ' + k + ' ในบันทึกหัตถการ'); });
    var v = [];
    for (var i = 1; i < all.length; i++) { var y = logRow_(all[i], ix, i + 1); if (y) v.push(y); }
    cPut_('logs2', { v: v, n: all.length, w: w, ix: ix, last: String(all[all.length - 1][ix['รหัส']]), at: Date.now() }, 21600);
    cache.remove('logsDirty');
    return v;
  } finally { try { cache.remove('logsReading'); } catch (e) {} }
}
function itemOut_(r, money, pm) {
  var o = { id: r[L.id], date: r[L.day], time: r[L.time], branch: r[L.branch], patient: r[L.patient], nurse: r[L.nurse], item: r[L.item],
    qty: r[L.qty], rel: r[L.rel], charge: r[L.charge], note: r[L.note], photos: [r[L.p1], r[L.p2], r[L.p3]].filter(String),
    type: r[L.type], visit: r[L.visit], saved: r[L.saved] };
  if (money) o.fee = r[L.fee] === '' ? fee_(pm[r[L.item]], r[L.qty], r[L.rel], r[L.charge]) : r[L.fee];
  return o;
}
// items that come due again (รอบเปลี่ยน in the price list): last time + cycle is tomorrow or earlier
function due_(logs, branch, pts, pm, onlyKey) {
  var last = {}, keys = {};
  pts.forEach(function (p) { if (!p.away) keys[p.key] = p; });
  logs.forEach(function (r) {
    if (r[L.branch] !== branch) return;
    if (onlyKey ? r[L.patient] !== onlyKey : !keys[r[L.patient]]) return;
    var p = pm[r[L.item]]; if (!p || !(p.cycle > 0)) return;
    var k = r[L.patient] + '\u0001' + r[L.item];
    if (!last[k] || r[L.day] > last[k].day) last[k] = { day: r[L.day], patient: r[L.patient], item: r[L.item], cycle: p.cycle };
  });
  var today = today_(), tm = addDays_(today, 1), out = [];
  Object.keys(last).forEach(function (k) {
    var x = last[k]; if (!x.day) return;
    var due = addDays_(x.day, x.cycle);
    if (due > tm || daysBetween_(due, today) > 30) return;
    out.push({ patient: x.patient, item: x.item, last: x.day, due: due, late: Math.max(0, daysBetween_(due, today)) });
  });
  return out.sort(function (a, c) { return a.due < c.due ? -1 : a.due > c.due ? 1 : (a.patient < c.patient ? -1 : 1); });
}

/* ---------------- actions: screens ---------------- */
function boot_(b, u) {
  needBranch_(u, b.branch);
  var money = seesMoney_(u), cache = CacheService.getScriptCache(), ck = bootKey_(b.branch), base = null;
  var hit = cache.get(ck); if (hit) { try { base = JSON.parse(hit); } catch (e) {} }
  if (!base) {
    var today = today_(), pts = patients_(b.branch), pm = priceMap_(), logs = logs_();
    var todays = logs.filter(function (r) { return r[L.branch] === b.branch && r[L.day] === today; }).map(function (r) { return itemOut_(r, true, pm); });
    var d3 = addDays_(today, -2), urgent = 0;
    allRounds_().forEach(function (r) { if (r.branch.trim() === b.branch && r.date >= d3 && /ด่วน|Admit/.test(r.level)) urgent++; });
    base = { today: today, patients: pts, nurses: nurses_(b.branch), items: todays, due: due_(logs, b.branch, pts, pm), urgent: urgent };
    try { cache.put(ck, JSON.stringify(base), 60); } catch (e) {}
  }
  if (!money) base.items.forEach(function (x) { delete x.fee; });
  base.catalog = itemsFor_(u);
  base.me = { sub: u.sub, name: u.name, role: u.role };
  return base;
}
function day_(b, u) {
  needBranch_(u, b.branch);
  var date = dayOf_(b.date) || today_(), money = seesMoney_(u), pm = money ? priceMap_() : {};
  var items = logs_().filter(function (r) { return r[L.branch] === b.branch && r[L.day] === date; }).map(function (r) { return itemOut_(r, money, pm); });
  return { date: date, items: items };
}
/* 14/12/2569: every patient page of one branch in ONE call (same shape as patient_, history 31 days), so the web can have the
   whole branch ready before a name is tapped (like physio branchPages). iPhone LINE froze while a patient page waited for data. */
function branchPages_(b, u) {
  var br = str_(b.branch, 50); needBranch_(u, br);
  var t0 = Date.now(), money = seesMoney_(u), pm = priceMap_(), logs = logs_(), from = addDays_(today_(), -31), r60 = addDays_(today_(), -60);
  var pts = patients_(br), pages = {};
  pts.forEach(function (p) { pages[p.key] = { patient: p, items: [], rounds: [], docs: [], due: [] }; });
  logs.forEach(function (r) { var pg = pages[r[L.patient]]; if (pg && r[L.day] >= from) pg.items.push(itemOut_(r, money, pm)); });
  allRounds_().forEach(function (r) { var pg = pages[r.patient]; if (pg && r.date >= r60) pg.rounds.push(r); });
  allDocs_().forEach(function (r) { var pg = pages[r.patient]; if (pg) pg.docs.push(r); });
  due_(logs, br, pts, pm).forEach(function (x) { var pg = pages[x.patient]; if (pg) pg.due.push(x); });
  var bl = billed_();
  Object.keys(pages).forEach(function (k) {
    var pg = pages[k]; pg.billed = bl[k] || '';
    pg.items.sort(function (a, c) { return a.date + a.time < c.date + c.time ? 1 : -1; });
    pg.rounds.sort(function (a, c) { return a.saved < c.saved ? 1 : -1; });
    pg.docs = pg.docs.sort(function (a, c) { return a.saved < c.saved ? 1 : -1; }).slice(0, 20);
  });
  console.log('branchPages ' + br + ' ' + pts.length + ' pages ' + (Date.now() - t0) + ' ms');
  return { branch: br, at: Date.now(), money: money ? 1 : 0, pages: pages };
}

function patient_(b, u) {
  var key = ck_(str_(b.key, 300)), br = branchOfKey_(key); needBranch_(u, br);
  var money = seesMoney_(u), pm = priceMap_(), logs = logs_(), from = addDays_(today_(), -120);
  var items = logs.filter(function (r) { return r[L.patient] === key && r[L.day] >= from; }).map(function (r) { return itemOut_(r, money, pm); })
    .sort(function (a, c) { return a.date + a.time < c.date + c.time ? 1 : -1; });
  var r60 = addDays_(today_(), -60);
  var rounds = allRounds_().filter(function (r) { return r.patient === key && r.date >= r60; })
    .sort(function (a, c) { return a.saved < c.saved ? 1 : -1; });
  var docs = allDocs_().filter(function (r) { return r.patient === key; })
    .sort(function (a, c) { return a.saved < c.saved ? 1 : -1; }).slice(0, 20);
  var pt = patients_(br).filter(function (p) { return p.key === key; })[0] || { key: key, name: key.split(SEP)[0] };
  return { patient: pt, items: items, rounds: rounds, docs: docs, due: due_(logs, br, [], pm, key), billed: billed_()[key] || '' };
}


// รูปแผล: รายการที่มีรูปในสาขา ย้อนหลัง N วัน (ไม่มีราคา)
function photos_(b, u) {
  needBranch_(u, b.branch);
  var days = Math.min(Math.max(Number(b.days) || 30, 1), 120), from = addDays_(today_(), -(days - 1)), key = b.patient ? ck_(str_(b.patient, 300)) : '';
  var items = logs_().filter(function (r) { return r[L.branch] === b.branch && r[L.day] >= from && (r[L.p1] || r[L.p2] || r[L.p3]) && (!key || r[L.patient] === key); })
    .map(function (r) { return itemOut_(r, false, {}); }).sort(function (a, c) { return a.date + a.time < c.date + c.time ? 1 : -1; });
  return { from: from, items: items.slice(0, 200) };
}

/* ---------------- media ---------------- */
function folderOf_(kind) {
  var f = FOLDERS[kind]; if (!f) throw new Error('ชนิดไฟล์ไม่ถูกต้อง');
  if (f.id) return f;
  var props = PropertiesService.getScriptProperties(), pk = 'FOLDER_' + kind, id = props.getProperty(pk);
  if (!id) {
    var parent = DriveApp.getFolderById(LOG_IMG).getParents().next(), it = parent.getFoldersByName(f.name);
    id = it.hasNext() ? it.next().getId() : parent.createFolder(f.name).getId();
    props.setProperty(pk, id);
  }
  return { id: id, prefix: f.prefix };
}
var SLOTS = { log: ['รูป', 'รูป2', 'รูป3'], visit: ['รูป'], doc: ['รูป', 'รูป2'], inc: ['รูป'] };
function upPhoto_(b, u) {
  var id = checkId_(b.id), kind = String(b.kind), f = folderOf_(kind), labels = SLOTS[kind], slot = Number(b.slot);
  if (!(slot >= 1 && slot <= labels.length)) throw new Error('ช่องรูปไม่ถูกต้อง');
  var bytes = Utilities.base64Decode(String(b.b64 || ''));
  if (bytes.length < 500 || bytes.length > 8 * 1024 * 1024) throw new Error('ขนาดรูปไม่ถูกต้อง');
  var name = id + '.' + labels[slot - 1] + '.' + Utilities.formatDate(new Date(), TZ, 'HHmmss') + '.jpg';
  DriveApp.getFolderById(f.id).createFile(Utilities.newBlob(bytes, 'image/jpeg', name));
  return { path: f.prefix + name };
}
function img_(b, u) {
  var path = String(b.path || ''), kind = null;
  Object.keys(FOLDERS).forEach(function (k) { if (path.indexOf(FOLDERS[k].prefix) === 0) kind = k; });
  var name = path.split('/').pop();
  if (!kind || !name || /\.\./.test(path) || !/\.(jpe?g|png)$/i.test(name)) throw new Error('ไฟล์ไม่ถูกต้อง');
  var it = DriveApp.getFolderById(folderOf_(kind).id).getFilesByName(name);
  if (!it.hasNext()) return { missing: true };
  var file = it.next();
  try {
    var meta = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + file.getId() + '?fields=thumbnailLink',
      { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    var tl = JSON.parse(meta.getContentText()).thumbnailLink;
    if (tl) {
      var th = UrlFetchApp.fetch(tl.replace(/=s\d+$/, '=s' + (b.big ? 1200 : 480)), { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
      if (th.getResponseCode() === 200) return { b64: Utilities.base64Encode(th.getContent()), mime: th.getHeaders()['Content-Type'] || 'image/jpeg' };
    }
  } catch (e) { console.error('thumb ' + e); }
  var blob = file.getBlob();
  if (blob.getBytes().length > 6 * 1024 * 1024) return { missing: true };
  return { b64: Utilities.base64Encode(blob.getBytes()), mime: blob.getContentType() };
}
function cleanPath_(p, kind) {
  p = String(p || '').trim(); if (!p) return '';
  if (p.indexOf(FOLDERS[kind].prefix) !== 0 || /[\\]|\.\./.test(p)) throw new Error('ไฟล์แนบไม่ถูกต้อง');
  return p;
}

/* ---------------- procedures ---------------- */
function checkPatient_(u, key) {
  key = ck_(str_(key, 300)); var br = branchOfKey_(key); needBranch_(u, br);
  var pt_ = patients_(br).filter(function (p) { return p.key === key; })[0];
  if (!pt_) throw new Error('ไม่พบผู้ป่วยในรายชื่อสาขานี้');
  regEnsure_(br, [pt_]);
  return { key: key, branch: br };
}
function checkNurse_(u, br, name) {
  name = str_(name || u.name, 100).trim();
  if (name !== u.name && nurses_(br).indexOf(name) < 0) throw new Error('ไม่พบชื่อพยาบาลในรายชื่อสาขานี้');
  return name;
}
function itemFields_(x, pm) {
  var p = pm[String(x.item || '').trim()];
  if (!p) throw new Error('ไม่พบรายการหัตถการ ' + str_(x.item, 80));
  var qty = Number(x.qty); if (!(qty > 0 && qty <= 100)) throw new Error('จำนวนไม่ถูกต้อง: ' + p.name);
  var rel = RELATIVE.indexOf(x.rel) >= 0 ? x.rel : 'ไม่ได้นำมา', charge = x.charge !== false;
  var ph = (x.photos || []).slice(0, 3);
  return { p: p, o: { 'หัตถการ': p.name, 'จำนวน': qty, 'ญาตินำอุปกรณ์มาเอง': rel, 'คิดค่าบริการ': charge, 'ค่าบริการ': fee_(p, qty, rel, charge),
    'หมายเหตุ': str_(x.note, 2000), 'ประเภท': p.type, 'รูป': cleanPath_(ph[0], 'log'), 'รูป2': cleanPath_(ph[1], 'log'), 'รูป3': cleanPath_(ph[2], 'log') } };
}
function saveVisit_(b, u) {
  var vid = checkId_(b.visit), pt = checkPatient_(u, b.patient), nurse = checkNurse_(u, pt.branch, b.nurse), day = checkDay_(b.date, 7);
  var list = (b.items || []).slice(0, 30); if (!list.length) throw new Error('เลือกหัตถการอย่างน้อย 1 รายการ');
  var pm = priceMap_(), now = new Date(), time = day === today_() ? nowTime_() : '12:00:00';
  var rows = list.map(function (x) {
    var f = itemFields_(x, pm);
    if (!f.p.active) throw new Error('รายการนี้ปิดใช้งานแล้ว: ' + f.p.name);
    f.o['รหัส'] = checkId_(x.id); f.o['วันที่'] = dateFrom_(day); f.o['เวลา'] = time; f.o['สาขา'] = pt.branch; f.o['ผู้ป่วย'] = pt.key;
    f.o['พยาบาล'] = nurse; f.o['บันทึกเมื่อ'] = now; f.o['รหัสครั้ง'] = vid;
    return f.o;
  });
  var lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    var vt = table_(VISITS);
    if (vt.rows.some(function (r) { return sameId_(r['รหัสครั้ง'], vid); })) throw new Error('รายการนี้บันทึกไปแล้ว');
    appendRows_(vt, [{ 'รหัสครั้ง': vid, 'วันที่': dateFrom_(day), 'เวลา': time, 'สาขา': pt.branch, 'ผู้ป่วย': pt.key, 'พยาบาล': nurse, 'หมายเหตุ': str_(b.note, 2000), 'บันทึกเมื่อ': now }],
      { 'วันที่': FMT_D, 'บันทึกเมื่อ': FMT_DT });
    var lt = { sh: ss_().getSheetByName(LOGS) }; lt.h = lt.sh.getRange(1, 1, 1, lt.sh.getLastColumn()).getValues()[0].map(function (x) { return String(x).trim(); });
    appendRows_(lt, rows, { 'วันที่': FMT_D, 'บันทึกเมื่อ': FMT_DT });
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  audit_(u, 'saveVisit', vid, pt.key + ' ' + rows.map(function (r) { return r['รหัส'] + ':' + r['หัตถการ'] + 'x' + r['จำนวน']; }).join(', '));
  return { visit: vid, count: rows.length };
}
// after a web edit of one procedure row, put that row back into the shared copy instead of
// dropping it, so the next page load does not have to re-read the whole log
function keepLogCopy_(c, sh, rn) {
  try {
    if (!c || !c.v || rn > c.n) return;
    var y = logRow_(sh.getRange(rn, 1, 1, c.w).getValues()[0], c.ix, rn); if (!y) return;
    for (var k = c.v.length - 1; k >= 0; k--) if (c.v[k][L.row] === rn) { c.v[k] = y; cPut_('logs2', c, 21600); return; }
  } catch (e) { console.log('keepLogCopy_ ' + e); }
}
function editItem_(b, u) {
  var id = checkId_(b.id), br = '', lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    var sh = ss_().getSheetByName(LOGS), h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (x) { return String(x).trim(); });
    var n = sh.getLastRow(), ids = sh.getRange(2, 1, n - 1, 1).getValues(), rn = 0;
    for (var i = ids.length - 1; i >= 0; i--) if (sameId_(ids[i][0], id)) { rn = i + 2; break; }
    if (!rn) { if (b.del) return { id: id, gone: true }; throw new Error('ไม่พบรายการ'); }   // ลบซ้ำ (เน็ตหลุดตอนรอคำตอบ) = ลบไปแล้ว
    var cur = sh.getRange(rn, 1, 1, h.length).getValues()[0], get = function (k) { return cur[h.indexOf(k)]; };
    br = String(get('สาขา')).trim() || branchOfKey_(get('ผู้ป่วย')); needBranch_(u, br);
    if (u.role === 'พยาบาล') {
      var act = b.del ? 'ลบ' : 'แก้', sv = stamp_(get('บันทึกเมื่อ'));
      if (String(get('พยาบาล')).trim() !== u.name || !fixDay_(dayOf_(get('วันที่')), sv)) throw new Error('พยาบาล' + act + 'ได้เฉพาะรายการของตัวเอง ย้อนหลังไม่เกิน ' + FIX_DAYS + ' วัน');
      var bl = billed_()[ck_(get('ผู้ป่วย'))];
      if (bl && (sv || dayOf_(get('วันที่'))) <= bl) throw new Error('รายการนี้อยู่ในรอบบิลที่อนุมัติแล้ว แจ้งแอดมินให้' + act);
    }
    if (b.del) return delItem_(u, id, sh, h, rn, cur);
    var f = itemFields_({ item: get('หัตถการ'), qty: b.qty, rel: b.rel, charge: b.charge, note: b.note, photos: b.photos }, priceMap_());
    delete f.o['หัตถการ']; delete f.o['ประเภท'];
    var c = cGet_('logs2');
    setCells_({ sh: sh, h: h }, rn, f.o);
    SpreadsheetApp.flush();
    keepLogCopy_(c, sh, rn);
  } finally { lock.releaseLock(); }
  audit_(u, 'editItem', id, 'qty ' + b.qty + ' ' + (b.rel || ''));
  return { id: id };
}

// 24/12/69 (Note): พยาบาลแก้/ลบรายการของตัวเองย้อนหลังได้ 3 วัน นับจากวันที่ทำหรือวันที่ลงบันทึก (อันที่ใหม่กว่า) · หน้าเว็บใช้กติกาเดียวกัน (FIX_DAYS)
var FIX_DAYS = 3;
function fixDay_(day, saved) { var s = String(saved || '').slice(0, 10), d = /^\d{4}-/.test(s) && s > day ? s : day; return !!d && d >= addDays_(today_(), -FIX_DAYS); }
// บิลล่าสุดของแต่ละคนที่อนุมัติ/ออกแล้ว (แท็บ Web_ร่างบิล ในชีตเบิกของ อ่านอย่างเดียว) → { คีย์คนไข้: 'yyyy-MM-dd HH:mm' ที่อนุมัติ }
// รายการที่ลงก่อนเวลานั้นอาจอยู่ในบิลแล้ว พยาบาลแก้/ลบไม่ได้ (CS/แอดมินได้) · อ่านไม่ได้ = ไม่ล็อก
var SUP_SHEET_ID = '1XdgallcOA_lAlMei3UJ_DOza8yjYMmwI2hbs-WIIFg4';
function billed_() {
  var c = CacheService.getScriptCache(), k = c.get('billed:v1');
  if (k) { try { return JSON.parse(k); } catch (e) {} }
  var out = {};
  try {
    var v = SpreadsheetApp.openById(SUP_SHEET_ID).getSheetByName('Web_ร่างบิล').getDataRange().getValues();
    var h = v[0].map(function (x) { return String(x).trim(); }), iS = h.indexOf('สถานะ'), iB = h.indexOf('สาขา'), iN = h.indexOf('ชื่อ'), iJ = h.indexOf('json');
    for (var i = 1; i < v.length; i++) {
      if (!/^(approved|issued)$/.test(String(v[i][iS]).trim())) continue;
      var j = {}; try { j = JSON.parse(v[i][iJ] || '{}'); } catch (e) {}
      var at = new Date(j.decidedAt || j.issuedAt || ''); if (isNaN(at)) continue;
      var key = ck_(String(v[i][iN]).trim() + SEP + String(v[i][iB]).trim()), t = stamp_(at);
      if (!out[key] || out[key] < t) out[key] = t;
    }
  } catch (e) { console.log('billed_ ' + e); return {}; }
  try { c.put('billed:v1', JSON.stringify(out), 300); } catch (e) {}
  return out;
}

// 15/12/69: ลบรายการหัตถการจากหน้าเว็บ (editItem + del:true ผ่าน worker เดิม ซึ่งทำให้สำเนาคนไข้นั้นเก่าให้เอง)
// เก็บแถวเดิมไว้ในแท็บ DELETED ก่อนลบเสมอ (กู้คืนได้) ถ้าครั้งที่ทำนั้นไม่เหลือรายการแล้ว ลบแถวในครั้งที่ทำด้วย (เก็บสำเนาเหมือนกัน)
var DELETED = 'Web_ลบแล้ว';
function keepDeleted_(u, table, h, row) {
  var s = ss_(), sh = s.getSheetByName(DELETED);
  if (!sh) { sh = s.insertSheet(DELETED); sh.appendRow(['ลบเมื่อ', 'ลบโดย', 'จากแท็บ', 'รหัส', 'ข้อมูลเดิม (JSON)']); sh.setFrozenRows(1); }
  var o = {}; h.forEach(function (k, i) { if (k) o[k] = row[i] instanceof Date ? Utilities.formatDate(row[i], TZ, 'yyyy-MM-dd HH:mm:ss') : row[i]; });
  sh.appendRow([new Date(), u.name, table, String(row[0]), JSON.stringify(o)]);
}
function delItem_(u, id, sh, h, rn, cur) {
  var c = cGet_('logs2'), vid = String(cur[h.indexOf('รหัสครั้ง')] || '').trim(), pk = String(cur[h.indexOf('ผู้ป่วย')] || '').trim(), visitGone = false;
  keepDeleted_(u, LOGS, h, cur);
  dropCopies_(LOGS, true);
  sh.deleteRow(rn);
  // แก้สำเนาที่เก็บไว้ให้ตรงกับชีตเลย (แถวหลังจากนั้นเลื่อนขึ้น 1) ไม่ต้องอ่านทั้งชีตใหม่
  try {
    if (c && c.v && rn <= c.n) {
      c.v = c.v.filter(function (r) { return r[L.row] !== rn; });
      c.v.forEach(function (r) { if (r[L.row] > rn) r[L.row]--; });
      c.n--; c.last = String(sh.getRange(c.n, c.ix['รหัส'] + 1).getValue());
      cPut_('logs2', c, 21600);
    } else cDrop_('logs2');
  } catch (e) { console.log('delItem_ copy ' + e); cDrop_('logs2'); }
  if (vid) {
    var vc = h.indexOf('รหัสครั้ง') + 1, n = sh.getLastRow();
    var left = n > 1 && sh.getRange(2, vc, n - 1, 1).getValues().some(function (r) { return String(r[0]).trim() === vid; });
    if (!left) {
      var vs = ss_().getSheetByName(VISITS), vh = vs.getRange(1, 1, 1, vs.getLastColumn()).getValues()[0].map(function (x) { return String(x).trim(); });
      var vn = vs.getLastRow(), vids = vn > 1 ? vs.getRange(2, vh.indexOf('รหัสครั้ง') + 1, vn - 1, 1).getValues() : [];
      for (var i = vids.length - 1; i >= 0; i--) if (String(vids[i][0]).trim() === vid) {
        var vrow = vs.getRange(i + 2, 1, 1, vh.length).getValues()[0];
        keepDeleted_(u, VISITS, vh, vrow); dropCopies_(VISITS); vs.deleteRow(i + 2); visitGone = true; break;
      }
    }
  }
  SpreadsheetApp.flush();
  audit_(u, 'delItem', id, pk + ' ' + cur[h.indexOf('หัตถการ')] + ' x' + cur[h.indexOf('จำนวน')] + (visitGone ? ' (+ครั้งที่ทำ ' + vid + ')' : ''));
  return { id: id, deleted: true, visitGone: visitGone };
}

/* ---------------- เยี่ยมไข้ ---------------- */
function roundOut_(r) {
  return { id: String(r['รหัส']), date: dayOf_(r['วันที่']), shift: String(r['เวร'] || ''), branch: String(r['สาขา'] || ''), zone: String(r['Zone'] || ''),
    patient: ck_(r['ผู้ป่วย']), nurse: String(r['พยาบาล'] || ''), level: String(r['ระดับ'] || ''),
    watch: String(r['เฝ้าระวัง'] || '').split(/\s*,\s*/).filter(function (x) { return WATCH.indexOf(x) >= 0; }),
    detail: String(r['รายละเอียด'] || ''), photo: String(r['รูป'] || ''), saved: stamp_(r['บันทึกเมื่อ']), vitals: String(r['สัญญาณชีพ'] || ''), plan: String(r['แผนต่อ'] || '') };
}
function shiftNow_() { var h = +Utilities.formatDate(new Date(), TZ, 'H'); return h >= 7 && h < 19 ? 'Day' : 'Night'; }
function rounds_(b, u) {
  needBranch_(u, b.branch);
  var days = Math.min(Math.max(Number(b.days) || 3, 1), 30), from = addDays_(today_(), -(days - 1));
  var out = allRounds_().filter(function (r) { return r.branch.trim() === b.branch && r.date >= from; })
    .sort(function (a, c) { return a.saved < c.saved ? 1 : -1; });
  return { from: from, rounds: out, shiftNow: shiftNow_(), watchList: WATCH, levels: LEVELS };
}
function saveRound_(b, u) {
  var id = checkId_(b.id), pt = checkPatient_(u, b.patient), day = checkDay_(b.date, 3);
  var level = LEVELS.indexOf(b.level) >= 0 ? b.level : null; if (!level) throw new Error('เลือกระดับ');
  var shift = SHIFT_VALUES.indexOf(b.shift) >= 0 ? b.shift : shiftNow_();
  var watch = (b.watch || []).filter(function (x) { return WATCH.indexOf(x) >= 0; });
  var urgent = /ด่วน|Admit/.test(level);
  if (urgent && !str_(b.detail).trim()) throw new Error('ระดับด่วนหรือ Admit ต้องเขียนรายละเอียด');
  var zone = (patients_(pt.branch).filter(function (p) { return p.key === pt.key; })[0] || {}).zone || '';
  var o = { 'รหัส': id, 'วันที่': dateFrom_(day), 'เวร': shift, 'สาขา': pt.branch, 'Zone': zone, 'ผู้ป่วย': pt.key, 'พยาบาล': checkNurse_(u, pt.branch, b.nurse),
    'ระดับ': level, 'เฝ้าระวัง': watch.join(' , '), 'รายละเอียด': str_(b.detail, 4000), 'รูป': cleanPath_(b.photo, 'visit'), 'บันทึกเมื่อ': new Date(),
    'สัญญาณชีพ': urgent ? str_(b.vitals, 500) : '', 'แผนต่อ': urgent ? str_(b.plan, 2000) : '' };
  var lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    var t = table_(ROUNDS);
    if (t.rows.some(function (r) { return sameId_(r['รหัส'], id); })) throw new Error('รายการนี้บันทึกไปแล้ว');
    appendRows_(t, [o], { 'วันที่': FMT_D, 'บันทึกเมื่อ': FMT_DT }); SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  audit_(u, 'saveRound', id, pt.key + ' ' + level);
  return { id: id };
}

/* ---------------- แพทย์เยี่ยม ---------------- */
function docOut_(r) {
  return { id: String(r['รหัส']), round: String(r['รหัสรอบ'] || ''), date: dayOf_(r['วันที่']), branch: String(r['สาขา'] || ''), patient: ck_(r['ผู้ป่วย']),
    says: String(r['แพทย์แจ้ง'] || ''), ask: String(r['สอบถามญาติ'] || ''), photos: [String(r['รูป'] || ''), String(r['รูป2'] || '')].filter(String),
    send: truthy_(r['ส่งให้ญาติ']), sendStatus: String(r['สถานะส่ง'] || ''), saved: stamp_(r['บันทึกเมื่อ']), doctor: String(r['แพทย์'] || '') };
}
function docRounds_(b, u) {
  needBranch_(u, b.branch);
  var from = addDays_(today_(), -60), all = ctable_(DOCR).rows, docs = {};
  all.forEach(function (r) { var d = String(r['แพทย์'] || '').trim(); if (d) docs[d] = 1; });
  var pts = ctable_(DOCP).rows.filter(function (r) { return String(r['สาขา']).trim() === b.branch; }).map(docOut_);
  var rounds = all.filter(function (r) { return String(r['สาขา']).trim() === b.branch && dayOf_(r['วันที่']) >= from; }).map(function (r) {
    var id = String(r['รหัส']);
    return { id: id, date: dayOf_(r['วันที่']), doctor: String(r['แพทย์'] || ''), nurse: String(r['พยาบาล'] || ''), saved: stamp_(r['บันทึกเมื่อ']),
      patients: pts.filter(function (p) { return p.round === id; }) };
  }).sort(function (a, c) { return a.date + a.saved < c.date + c.saved ? 1 : -1; });
  return { rounds: rounds, doctors: Object.keys(docs).sort() };
}
function saveDocRound_(b, u) {
  var id = checkId_(b.id); needBranch_(u, b.branch);
  var day = checkDay_(b.date, 7), doctor = str_(b.doctor, 100).trim(); if (!doctor) throw new Error('ใส่ชื่อแพทย์');
  var o = { 'รหัส': id, 'วันที่': dateFrom_(day), 'สาขา': b.branch, 'แพทย์': doctor, 'พยาบาล': checkNurse_(u, b.branch, b.nurse), 'บันทึกเมื่อ': new Date() };
  var lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    var t = table_(DOCR);
    if (t.rows.some(function (r) { return sameId_(r['รหัส'], id); })) throw new Error('รายการนี้บันทึกไปแล้ว');
    appendRows_(t, [o], { 'วันที่': FMT_D, 'บันทึกเมื่อ': FMT_DT }); SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  audit_(u, 'saveDocRound', id, b.branch + ' ' + doctor);
  return { id: id };
}
function saveDocPatient_(b, u) {
  var id = checkId_(b.id), rid = checkId_(b.round), pt = checkPatient_(u, b.patient);
  var says = str_(b.says, 4000).trim(); if (!says) throw new Error('กรุณาเขียนสิ่งที่แพทย์แจ้ง');
  var round = ctable_(DOCR).rows.filter(function (r) { return sameId_(r['รหัส'], rid); })[0];
  if (!round) throw new Error('ไม่พบรอบแพทย์เยี่ยม');
  if (String(round['สาขา']).trim() !== pt.branch) throw new Error('ผู้ป่วยไม่อยู่ในสาขาของรอบนี้');
  var ph = (b.photos || []).slice(0, 2);
  var o = { 'รหัส': id, 'รหัสรอบ': rid, 'วันที่': round['วันที่'] instanceof Date ? round['วันที่'] : dateFrom_(dayOf_(round['วันที่'])), 'สาขา': pt.branch, 'ผู้ป่วย': pt.key,
    'แพทย์แจ้ง': says, 'สอบถามญาติ': str_(b.ask, 2000), 'รูป': cleanPath_(ph[0], 'doc'), 'รูป2': cleanPath_(ph[1], 'doc'),
    'ส่งให้ญาติ': b.send !== false, 'สถานะส่ง': '', 'บันทึกเมื่อ': new Date(), 'แพทย์': String(round['แพทย์'] || '') };
  var lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    var t = table_(DOCP);
    if (t.rows.some(function (r) { return sameId_(r['รหัส'], id); })) throw new Error('รายการนี้บันทึกไปแล้ว');
    appendRows_(t, [o], { 'วันที่': FMT_D, 'บันทึกเมื่อ': FMT_DT }); SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  audit_(u, 'saveDocPatient', id, pt.key + ' ส่งญาติ ' + o['ส่งให้ญาติ']);
  return { id: id };
}

/* ---------------- เวรประจำวัน ---------------- */
function shifts_(b, u) {
  needBranch_(u, b.branch);
  var from = addDays_(today_(), -14);
  var out = ctable_(SHIFTS).rows.filter(function (r) { return String(r['สาขา']).trim() === b.branch && dayOf_(r['วันที่']) >= from; }).map(function (r) {
    return { id: String(r['รหัส']), date: dayOf_(r['วันที่']), shift: String(r['เวร'] || ''), nurses: r['จำนวนพยาบาล'], aides: r['จำนวนผู้ดูแล'], by: String(r['ผู้บันทึก'] || ''), saved: stamp_(r['บันทึกเมื่อ']) };
  }).sort(function (a, c) { return a.date + a.shift < c.date + c.shift ? 1 : -1; });
  return { shifts: out, shiftNow: shiftNow_() };
}
function saveShift_(b, u) {
  var id = checkId_(b.id); needBranch_(u, b.branch);
  var day = checkDay_(b.date, 3), shift = SHIFT_VALUES.indexOf(b.shift) >= 0 ? b.shift : null; if (!shift) throw new Error('เลือกเวรเช้าหรือเวรดึก');
  var n = Number(b.nurses), a = Number(b.aides);
  if (!(n >= 0 && n < 100 && a >= 0 && a < 200)) throw new Error('จำนวนคนไม่ถูกต้อง');
  var o = { 'รหัส': id, 'วันที่': dateFrom_(day), 'สาขา': b.branch, 'เวร': shift, 'จำนวนพยาบาล': n, 'จำนวนผู้ดูแล': a, 'ผู้บันทึก': u.name, 'บันทึกเมื่อ': new Date() };
  var lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    var t = table_(SHIFTS);
    if (t.rows.some(function (r) { return sameId_(r['รหัส'], id); })) throw new Error('รายการนี้บันทึกไปแล้ว');
    appendRows_(t, [o], { 'วันที่': FMT_D, 'บันทึกเมื่อ': FMT_DT }); SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  audit_(u, 'saveShift', id, b.branch + ' ' + day + ' ' + shift);
  return { id: id };
}

/* ---------------- อุบัติการณ์ ---------------- */
function incOut_(r) {
  return { id: String(r['รหัส']), date: dayOf_(r['วันที่']), time: timeOf_(r['เวลา']), branch: String(r['สาขา'] || ''), patient: ck_(r['ผู้ป่วย']),
    nurse: String(r['พยาบาล'] || ''), type: String(r['ประเภท'] || ''), level: String(r['ความรุนแรง'] || ''), detail: String(r['รายละเอียด'] || ''),
    photo: String(r['รูป'] || ''), saved: stamp_(r['บันทึกเมื่อ']), status: String(r['สถานะ'] || ''), notified: stamp_(r['แจ้งญาติเมื่อ']),
    checked: stamp_(r['หัวหน้าตรวจเมื่อ']), cause: String(r['สาเหตุ'] || ''), fix: String(r['การแก้ไข'] || ''), closed: stamp_(r['ปิดเรื่องเมื่อ']), report: String(r['รายงานหน่วยงาน'] || '') };
}
function incidents_(b, u) {
  needBranch_(u, b.branch);
  var from = addDays_(today_(), -365);
  var out = ctable_(INC).rows.filter(function (r) { return String(r['สาขา']).trim() === b.branch && dayOf_(r['วันที่']) >= from; }).map(incOut_)
    .sort(function (a, c) { return a.saved < c.saved ? 1 : -1; });
  return { incidents: out, types: INC_TYPES, levels: INC_LEVELS, statuses: INC_STATUS, reports: INC_REPORT };
}
function saveIncident_(b, u) {
  var id = checkId_(b.id), pt = checkPatient_(u, b.patient), day = checkDay_(b.date, 7);
  if (INC_TYPES.indexOf(b.type) < 0) throw new Error('เลือกประเภท');
  if (INC_LEVELS.indexOf(b.level) < 0) throw new Error('เลือกความรุนแรง');
  var detail = str_(b.detail, 4000).trim(); if (!detail) throw new Error('กรุณาเขียนรายละเอียด');
  var tm = /^\d{1,2}:\d{2}$/.test(String(b.time || '')) ? b.time + ':00' : nowTime_();
  var o = { 'รหัส': id, 'วันที่': dateFrom_(day), 'เวลา': tm, 'สาขา': pt.branch, 'ผู้ป่วย': pt.key, 'พยาบาล': checkNurse_(u, pt.branch, b.nurse),
    'ประเภท': b.type, 'ความรุนแรง': b.level, 'รายละเอียด': detail, 'รูป': cleanPath_(b.photo, 'inc'), 'บันทึกเมื่อ': new Date(), 'สถานะ': 'รายงานแล้ว',
    'รายงานหน่วยงาน': INC_REPORT.indexOf(b.report) >= 0 ? b.report : 'ไม่ต้องรายงาน' };
  var lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    var t = table_(INC);
    if (t.rows.some(function (r) { return sameId_(r['รหัส'], id); })) throw new Error('รายการนี้บันทึกไปแล้ว');
    appendRows_(t, [o], { 'วันที่': FMT_D, 'บันทึกเมื่อ': FMT_DT }); SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  audit_(u, 'saveIncident', id, pt.key + ' ' + b.type + ' ' + b.level);
  return { id: id };
}
function updIncident_(b, u) {
  needAdmin_(u);
  var id = checkId_(b.id), lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    var t = table_(INC), r = t.rows.filter(function (x) { return sameId_(x['รหัส'], id); })[0];
    if (!r) throw new Error('ไม่พบรายการ');
    needBranch_(u, String(r['สาขา']).trim());
    var o = {}, now = new Date();
    if (b.status) {
      if (INC_STATUS.indexOf(b.status) < 0) throw new Error('สถานะไม่ถูกต้อง');
      o['สถานะ'] = b.status;
      if (b.status === 'หัวหน้าตรวจแล้ว' && !r['หัวหน้าตรวจเมื่อ']) o['หัวหน้าตรวจเมื่อ'] = now;
      if (b.status === 'แจ้งญาติแล้ว' && !r['แจ้งญาติเมื่อ']) o['แจ้งญาติเมื่อ'] = now;
      if (b.status === 'ปิดเรื่อง' && !r['ปิดเรื่องเมื่อ']) o['ปิดเรื่องเมื่อ'] = now;
    }
    if (b.hasOwnProperty('cause')) o['สาเหตุ'] = str_(b.cause, 4000);
    if (b.hasOwnProperty('fix')) o['การแก้ไข'] = str_(b.fix, 4000);
    if (b.report) { if (INC_REPORT.indexOf(b.report) < 0) throw new Error('ค่าการรายงานไม่ถูกต้อง'); o['รายงานหน่วยงาน'] = b.report; }
    setCells_(t, r._row, o);
    ['หัวหน้าตรวจเมื่อ', 'แจ้งญาติเมื่อ', 'ปิดเรื่องเมื่อ'].forEach(function (k) { if (o[k]) t.sh.getRange(r._row, colIdx_(t, k)).setNumberFormat(FMT_DT); });
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  audit_(u, 'updIncident', id, (b.status || '') + ' ' + (b.report || ''));
  return {};
}

/* ---------------- คิดเงิน (CS / แอดมิน) ---------------- */
function billing_(b, u) {
  needMoney_(u);
  var brs = b.branch === 'ทุกสาขา' ? u.branches : [b.branch]; brs.forEach(function (x) { needBranch_(u, x); });
  var to = dayOf_(b.to) || today_(), from = dayOf_(b.from) || to.slice(0, 8) + '01';
  if (from > to) throw new Error('ช่วงวันที่ไม่ถูกต้อง');
  if (from < addDays_(to, -400)) throw new Error('ช่วงวันที่ยาวเกินไป');
  var key = b.patient ? ck_(str_(b.patient, 300)) : '', pm = priceMap_();
  var rows = logs_().filter(function (r) { return r[L.day] >= from && r[L.day] <= to && brs.indexOf(r[L.branch]) >= 0 && (!key || r[L.patient] === key); })
    .map(function (r) { return itemOut_(r, true, pm); })
    .sort(function (a, c) { return a.patient === c.patient ? (a.date + a.time < c.date + c.time ? -1 : 1) : (a.patient < c.patient ? -1 : 1); });
  var per = {}, byItem = {}, total = 0, unpriced = 0;
  rows.forEach(function (x) {
    var f = x.fee === '' ? 0 : num_(x.fee); if (x.fee === '') unpriced++;
    total += f;
    var p = per[x.patient] || (per[x.patient] = { patient: x.patient, branch: x.branch, count: 0, total: 0 }); p.count++; p.total += f;
    var it = byItem[x.item] || (byItem[x.item] = { item: x.item, type: x.type, qty: 0, total: 0 }); it.qty += num_(x.qty); it.total += f;
  });
  return { from: from, to: to, total: total, unpriced: unpriced, rows: rows,
    perPatient: Object.keys(per).map(function (k) { return per[k]; }).sort(function (a, c) { return c.total - a.total; }),
    byItem: Object.keys(byItem).map(function (k) { return byItem[k]; }).sort(function (a, c) { return c.total - a.total; }) };
}
// รายงาน Excel: สคริปต์ UWellCare_ProcedureExcel ทำไฟล์ทุก 5 นาที จากแถวที่ยังไม่มีลิงก์
function reports_(b, u) {
  needMoney_(u);
  var out = table_(REPORTS).rows.filter(function (r) { return String(r['รหัสรายงาน'] || ''); }).map(function (r) {
    var link = String(r['ไฟล์ Excel'] || '');
    return { id: String(r['รหัสรายงาน']), scope: String(r['ขอบเขต'] || ''), patient: String(r['ผู้ป่วย'] || ''),
      from: dayOf_(r['วันที่เริ่ม']), to: dayOf_(r['วันที่สิ้นสุด']), created: stamp_(r['สร้างเมื่อ']),
      file: /^https:\/\/(drive|docs)\.google\.com\//.test(link) ? link : '' };
  }).reverse();
  return { reports: out.slice(0, 30) };
}
function reqReport_(b, u) {
  needMoney_(u);
  var key = str_(b.patient, 300);
  if (key) needBranch_(u, branchOfKey_(key));
  var from = dayOf_(b.from), to = dayOf_(b.to);
  if (!(from && to && from <= to)) throw new Error('เลือกช่วงวันที่');
  var o = { 'รหัสรายงาน': newId_(), 'ขอบเขต': key ? 'รายคน' : 'ทุกคน', 'ผู้ป่วย': key, 'วันที่เริ่ม': dateFrom_(from), 'วันที่สิ้นสุด': dateFrom_(to) };
  var lock = LockService.getScriptLock(); lock.waitLock(25000);
  try { appendRows_(table_(REPORTS), [o], { 'วันที่เริ่ม': FMT_D, 'วันที่สิ้นสุด': FMT_D }); SpreadsheetApp.flush(); }
  finally { lock.releaseLock(); }
  audit_(u, 'reqReport', o['รหัสรายงาน'], from + '..' + to + ' ' + key);
  return { id: o['รหัสรายงาน'] };
}

/* ---------------- ราคา ---------------- */
function prices_(b, u) {
  needMoney_(u);
  var m = priceMap_();
  return { items: Object.keys(m).map(function (k) { var p = m[k]; return { name: p.name, type: p.type, unit: p.unit, price: p.price, priceAll: p.priceAll,
    pricePart: p.pricePart, cycle: p.cycle, active: p.active, note: p.note, set: p.set }; }) };
}
function priceVal_(v) { if (v === '' || v === null || v === undefined) return ''; var n = Number(v); if (!(n >= 0 && n < 1000000)) throw new Error('ราคาไม่ถูกต้อง'); return n; }
function setPrice_(b, u) {
  needAdmin_(u);
  var name = str_(b.name, 200).trim(); if (!name) throw new Error('ใส่ชื่อรายการ');
  var o = { 'ประเภท': str_(b.type, 50), 'หน่วย': str_(b.unit, 50), 'ราคา (บาท)': priceVal_(b.price), 'ราคาเมื่อญาตินำอุปกรณ์มา (บาท)': priceVal_(b.priceAll),
    'ราคาเมื่อญาตินำมาบางส่วน (บาท)': priceVal_(b.pricePart), 'รอบเปลี่ยน (วัน)': b.cycle === '' || b.cycle == null ? '' : Math.max(0, Math.round(num_(b.cycle))),
    'ใช้งาน': b.active !== false, 'หมายเหตุ': str_(b.note, 1000) };
  if (o['ราคา (บาท)'] === '') throw new Error('ใส่ราคา');
  var lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    var t = table_(PRICES), r = t.rows.filter(function (x) { return String(x['รายการ']).trim() === name; })[0];
    if (r) { if (b.isNew) throw new Error('มีรายการชื่อนี้แล้ว'); setCells_(t, r._row, o); }
    else { if (!b.isNew) throw new Error('ไม่พบรายการ'); o['รายการ'] = name; appendRows_(t, [o]); }
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  audit_(u, 'setPrice', name, JSON.stringify(o).slice(0, 400));
  return {};
}

/* ---------------- ผู้ใช้ (แอดมิน) ---------------- */
function users_(b, u) {
  needAdmin_(u);
  usersSheet_();
  var rows = table_(USERS).rows, seen = {}, med = medUsers_();
  var out = rows.map(function (r) {
    seen[String(r.LineUserId)] = 1;
    return { sub: String(r.LineUserId), lineName: String(r.LineName || ''), name: String(r['ชื่อ'] || ''), role: String(r['บทบาท'] || ''),
      branch: String(r['สาขา'] || ''), status: String(r['สถานะ'] || ''), asked: stamp_(r['ขอเมื่อ']), src: 'web' };
  });
  Object.keys(med).forEach(function (sub) {
    if (seen[sub]) return;
    out.push({ sub: sub, lineName: '', name: med[sub].name, role: med[sub].admin ? 'แอดมิน' : 'พยาบาล', branch: '', status: 'approved', asked: '', src: 'med' });
  });
  return { users: out, nurses: nurses_('') };
}
function setUser_(b, u) {
  needAdmin_(u);
  if (['approved', 'pending', 'blocked'].indexOf(b.status) < 0) throw new Error('สถานะไม่ถูกต้อง');
  if (ROLES.indexOf(b.role) < 0) throw new Error('บทบาทไม่ถูกต้อง');
  var br = String(b.branch || '').split(/\s*,\s*/).filter(function (x) { return BRANCHES.indexOf(x) >= 0; }).join(', ');
  if (b.sub === u.sub && (b.status !== 'approved' || b.role !== 'แอดมิน')) throw new Error('เปลี่ยนสิทธิ์ของตัวเองไม่ได้');
  var lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    var sh = usersSheet_(), t = table_(USERS), r = t.rows.filter(function (x) { return String(x.LineUserId) === String(b.sub); })[0];
    if (!r) {
      var m = medUsers_()[b.sub]; if (!m) throw new Error('ไม่พบผู้ใช้');
      sh.appendRow([b.sub, '', m.name, 'พยาบาล', '', 'approved', '', new Date(), 'จากระบบยา']);
      t = table_(USERS); r = t.rows.filter(function (x) { return String(x.LineUserId) === String(b.sub); })[0];
    }
    var o = { 'ชื่อ': str_(b.name, 100).trim() || String(r['ชื่อ']), 'บทบาท': b.role, 'สาขา': br, 'สถานะ': b.status };
    if (b.status === 'approved' && String(r['สถานะ']) !== 'approved') { o['อนุมัติเมื่อ'] = new Date(); o['อนุมัติโดย'] = u.name; }
    setCells_(t, r._row, o);
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  cDrop_('u:' + b.sub);
  audit_(u, 'setUser', b.sub, b.role + ' ' + br + ' ' + b.status);
  return {};
}

/* ทดสอบในตัวแก้: เปิดชีตและโฟลเดอร์ได้ไหม (ไม่เขียนอะไร) */
function selfTest() {
  var v = logs_(); console.log('บันทึกหัตถการ ' + v.length + ' แถว ล่าสุด ' + JSON.stringify(v[v.length - 1]));
  [VISITS, PRICES, NURSES, ROUNDS, DOCR, DOCP, SHIFTS, INC, REPORTS].forEach(function (n) { console.log(n + ' ' + table_(n).rows.length + ' แถว'); });
  console.log('ผู้ป่วย ' + BRANCHES.map(function (b) { return b + ' ' + patients_(b).length; }).join(' / '));
  console.log('พยาบาลจากระบบยา ' + Object.keys(medUsers_()).length + ' คน');
  ['log', 'visit'].forEach(function (k) { console.log(k + ' ' + DriveApp.getFolderById(FOLDERS[k].id).getName()); });
  console.log('LINE_CHANNEL_ID ' + (PropertiesService.getScriptProperties().getProperty('LINE_CHANNEL_ID') || 'ยังไม่ได้ตั้ง'));
}

/* ---------------- รหัสคนไข้เดียวกัน (24/12/2569) ----------------
   คีย์ที่เก็บในชีตยังเป็น "ชื่อ · สาขา" เหมือนเดิม · ck_ แปลงคีย์ที่สะกดต่างกันของคนเดียวกัน (รหัส UWC เดียวกัน) เป็นคีย์ที่ใช้อยู่
   ชื่อเปลี่ยน/สะกดใหม่ → ประวัติใต้ชื่อเก่ายังตามมา และไม่ขึ้นเป็นคนไข้ 2 คน · ไม่รู้รหัส = คีย์เดิม */
var CK_ = {}, CKB_ = {};
function ckName_(key) { return String(key).split(SEP).slice(0, -1).join(SEP).trim(); }
function ckMap_(br) {
  if (CKB_[br]) return CKB_[br];
  var by = {}, out = {}, g = reg_();
  ctable_('ผู้ป่วย', true).rows.forEach(function (r) {
    var k = String(r['รหัสผู้ป่วย']).trim(), id = k && String(r['สาขา']).trim() === br ? uwcId_(br, ckName_(k)) : ''; if (id) (by[id] = by[id] || []).push(k);
  });
  Object.keys(by).forEach(function (id) { out[id] = by[id][0]; });
  ((g && g.act[REG_BR[br]]) || []).forEach(function (r) {
    var id = uwcId_(br, r.app), ks = by[id] || []; if (!id) return;
    var pick = function (n) { return ks.filter(function (k) { return regNm_(ckName_(k)) === regNm_(n); })[0]; };
    out[id] = pick(r.app) || pick(r.name) || r.app + SEP + br;
  });
  return (CKB_[br] = out);
}
function ck_(key) {
  key = String(key == null ? '' : key).trim(); if (key in CK_) return CK_[key];
  var br = branchOfKey_(key), id = br && REG_BR[br] ? uwcId_(br, ckName_(key)) : '';
  return (CK_[key] = (id && ckMap_(br)[id]) || key);
}

/* ---------------- รายชื่อคนไข้ชุดเดียวกันทุกระบบ (ทะเบียนผู้ป่วยกลาง) · 13/12/2569 ----------------
   ซ่อนชื่อที่ทะเบียนกลางบอกว่า "ออกแล้ว" ในสาขานั้น (ถ้าไม่ได้ Active อยู่) และเพิ่มคนไข้ Active ในทะเบียนกลางที่ยังไม่มีในแท็บ ผู้ป่วย
   ชื่อที่ทะเบียนไม่รู้จักยังแสดงเหมือนเดิม · คนที่เพิ่มจากทะเบียนจะถูกเขียนลงแท็บ ผู้ป่วย (+ UWC_Map) ตอนบันทึกครั้งแรกเท่านั้น
   อ่านทะเบียนไม่ได้ = ใช้รายชื่อเดิมทั้งหมด */
var REG_ID = '1yZJqZWSzkHc9Fnn9eml-nsBcY-IsgGe0g8Owx3TflBU';
var REG_BR = { 'Victory': 'VIC', 'ศรีนครินทร์': 'SRI', 'พระราม 3': 'RM3' };
function regNm_(n) { return String(n == null ? '' : n).replace(/[\u200b-\u200d\u2060\ufeff]/g, '').replace(/\s+/g, '').toLowerCase(); }
function reg_() {
  var c = CacheService.getScriptCache(), s = c.get('reg:v1');
  if (s) { try { return JSON.parse(s); } catch (e) {} }
  var out = { act: {}, k: {} };
  try {
    var v = SpreadsheetApp.openById(REG_ID).getSheetByName('Residents').getDataRange().getValues();
    var h = v[0].map(function (x) { return String(x).trim(); }), ix = function (n) { return h.indexOf(n); };
    var iI = ix('ResidentID'), iN = ix('ชื่อ-สกุล'), iA = ix('ชื่อในแอปสาขา'), iB = ix('Branch'), iZ = ix('Zone'), iS = ix('Status'), iD = ix('วันที่เข้าพัก');
    if (iA < 0 || iB < 0 || iS < 0) return null;
    var t = function (r, i) { return i < 0 ? '' : String(r[i] == null ? '' : r[i]).trim(); };
    for (var i = 1; i < v.length; i++) {
      var r = v[i], name = t(r, iN), app = t(r, iA) || name, br = t(r, iB), st = t(r, iS);
      if (!app || !br) continue;
      var ka = br + '|' + regNm_(app), kn = br + '|' + regNm_(name);
      if (st === 'Active') {
        out.k[ka] = 'act'; if (name) out.k[kn] = 'act';
        var d = iD < 0 ? '' : r[iD];
        (out.act[br] = out.act[br] || []).push({ id: t(r, iI), app: app, name: name || app, zone: t(r, iZ),
          admit: d instanceof Date ? Utilities.formatDate(d, TZ, 'yyyy-MM-dd') : '' });
      } else if (st === 'ออกแล้ว') {
        if (!out.k[ka]) out.k[ka] = 'left';
      }
    }
  } catch (e) { console.log('reg_ ' + e); return null; }
  try { c.put('reg:v1', JSON.stringify(out), 300); } catch (e) {}
  return out;
}
// list = [{key:'ชื่อ · สาขา', name}], make(r) builds an item for a registry-only resident (r = {id, app, name, zone, admit})
function regApply_(branch, list, make) {
  var g = reg_(), b = REG_BR[branch]; if (!g || !b) return list;
  var have = {};
  var out = list.filter(function (p) {
    if (ck_(p.key) !== p.key) return false;   // คนเดียวกันที่มีคีย์อื่นใช้อยู่ (รหัส UWC เดียวกัน)
    var a = regNm_(p.name), k = regNm_(String(p.key).split(SEP)[0]); have[a] = 1; have[k] = 1;
    var sa = g.k[b + '|' + a], sk = g.k[b + '|' + k];
    return sa === 'act' || sk === 'act' || (sa !== 'left' && sk !== 'left');
  });
  (g.act[b] || []).forEach(function (r) {
    if (have[regNm_(r.app)] || have[regNm_(r.name)]) return;
    have[regNm_(r.app)] = 1; out.push(make(r));
  });
  return out;
}

function patients_(branch) {
  return regApply_(branch, patientsBase_(branch), function (r) {
    return { key: r.app + SEP + branch, name: r.app, zone: r.zone, uwc: r.id, admit: r.admit, away: false, reg: r.id };
  }).sort(function (a, c) { return a.zone === c.zone ? (a.name < c.name ? -1 : 1) : (a.zone < c.zone ? -1 : 1); });
}
// a registry-only resident gets its row in ผู้ป่วย (and UWC_Map) of the physio sheet the first time something is saved for them
function regEnsure_(branch, pts) {
  pts = (pts || []).filter(function (p) { return p && p.reg; }); if (!pts.length) return;
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var t = table_('ผู้ป่วย', pss_()), have = {};
    t.rows.forEach(function (r) { have[String(r['รหัสผู้ป่วย']).trim()] = 1; });
    var m = null; try { m = table_('UWC_Map', pss_()); } catch (e) {}
    var mh = {}; if (m) m.rows.forEach(function (r) { mh[String(r['รหัสผู้ป่วย']).trim()] = 1; });
    var add = [], addM = [];
    pts.forEach(function (p) {
      if (have[p.key]) return; have[p.key] = 1;
      add.push({ 'รหัสผู้ป่วย': p.key, 'ชื่อผู้ป่วย': p.name, 'สาขา': branch, 'Zone': p.zone, 'วันที่เข้าพัก': p.admit ? dateFrom_(p.admit) : '' });
      if (m && !mh[p.key]) { mh[p.key] = 1; addM.push({ 'รหัสผู้ป่วย': p.key, 'UWC_ID': p.reg }); }
    });
    if (add.length) appendRows_(t, add, { 'วันที่เข้าพัก': 'M/d/yyyy' });
    if (addM.length) appendRows_(m, addM);
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  cDrop_('ptbl:ผู้ป่วย'); cDrop_('ptbl:UWC_Map'); BRANCHES.forEach(bust_);
}
