/**
 * UWC Physio API — หลังบ้านของหน้าเว็บ uwellcareplus.com/physio/
 * เข้าด้วย LINE (ตรวจ id token กับ LINE ทุกครั้ง) + ต้องอยู่ในรายชื่อที่อนุมัติ (แท็บ Web_Users)
 * อ่าน/เขียนชีต "กายภาพบำบัด - Uwellcare (AppSheet)" ชุดเดิม รูปแบบข้อมูลเหมือนแอป AppSheet
 * จึงใช้คู่กับแอปเดิม รายงาน Excel และรอบส่งญาติ 17:00 ได้ ไม่มีการลบข้อมูล
 * สร้าง 12/12/2569
 * 14/12/2569: บิลกายภาพ + ตั้งราคา (แอดมิน/CS) · บทบาท CS ใช้ได้เฉพาะบิลและราคา
 */
var SHEET_ID = '1B6Jp5mdbg1JWoxENrqsNjDl_GKjnwnvK9RJQzt_oYOQ';
var TZ = 'Asia/Bangkok';
var BRANCHES = ['Victory', 'ศรีนครินทร์', 'พระราม 3'];
var SEP = ' · ';
var FOLDERS = {
  logImg: { id: '1UFcJA1YH309JcgGmPhk3M-3n5hh2X_s3', prefix: 'บันทึกกายภาพ_Images/' },
  logVid: { id: '1hCpMY-z3yiWa7WM1-OuU46CREUO10Jzw', prefix: 'บันทึกกายภาพ_Files_/' },
  grpImg: { id: '1yL7Dav_O3h4AmMWLXkD41cDzoSQ_ZMSZ', prefix: 'กิจกรรมกลุ่ม_Images/' },
  grpVid: { id: '1M0oPJPSCh2063jgvFJFPym4LmJtgn_K5', prefix: 'กิจกรรมกลุ่ม_Files_/' }
};
var USERS = 'Web_Users', AUDIT = 'Web_Log';
var KINDS = ['PT', 'OT'];
var FMTS = ['Standard', 'Extra (20 นาที)', 'Extra (30 นาที)', 'Extra (60 นาที)', 'ไม่ได้ทำ'];
var ROLES = ['นักกายภาพ', 'หัวหน้า', 'แอดมิน', 'CS'];
// CS (ฝ่ายบริการลูกค้า) ใช้ได้เฉพาะบิลและราคา ไม่เห็นข้อมูลผู้ป่วยหรือบันทึกกายภาพอื่น
var CS_OK = { billing: 1, prices: 1 };
var TYPES = ['Full-time', 'Part-time'];
var PLAN_FIELDS = ['อายุ', 'การวินิจฉัย', 'สถานะปัจจุบัน', 'ผลประเมินแรกรับ', 'การรักษา'];

function doGet() { return json_({ ok: true, service: 'UWC Physio API' }); }

function doPost(e) {
  try {
    var t0 = Date.now(), b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var who = verify_(b.idToken);
    if (b.action === 'me') return json_(me_(who, b));
    var u = userOf_(who.sub);
    if (!u || u.status !== 'approved') return json_({ ok: false, error: 'ยังไม่ได้รับอนุมัติ', code: 'pending' });
    u.who = who;
    if (u.role === 'CS' && !CS_OK[b.action]) return json_({ ok: false, error: 'บัญชี CS ใช้ได้เฉพาะบิลและราคากายภาพ' });
    var t1 = Date.now(), fn = ACTIONS[b.action];
    if (!fn) return json_({ ok: false, error: 'ไม่รู้จักคำสั่ง' });
    var out = fn(b, u) || {};
    out.ok = true;
    if (b.days) out.ms = [t1 - t0, Date.now() - t1];   // เวลาในสคริปต์ (ตรวจสิทธิ์, อ่านข้อมูล) ไว้จับเวลา
    return json_(out);
  } catch (err) {
    console.error(err && err.stack || err);
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}

var ACTIONS = {
  boot: boot_, patient: patient_, branchPages: branchPages_, savePlan: savePlan_,
  upPhoto: upPhoto_, vidStart: vidStart_, vidChunk: vidChunk_,
  saveLog: saveLog_, editLog: editLog_, logs: logs_,
  saveGroup: saveGroup_, groups: groups_,
  courses: courses_, saveCourse: saveCourse_, courseRenewed: courseRenewed_,
  reports: reports_, reqReport: reqReport_,
  users: users_, setUser: setUser_, staff: staff_, img: img_,
  billing: billing_, prices: prices_, setPrices: setPrices_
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
  var w = sh.getLastColumn(), h = sh.getRange(1, 1, 1, w).getValues()[0].map(function (x) { return String(x).trim(); });
  if (h.indexOf('ประเภท') < 0) sh.getRange(1, w + 1).setValue('ประเภท');
  return sh;
}
function userOf_(sub) {
  var c = CacheService.getScriptCache(), k = 'u:' + sub, h = c.get(k);
  if (h) return JSON.parse(h);
  usersSheet_();
  var t = table_(USERS), r = null;
  for (var i = 0; i < t.rows.length; i++) if (String(t.rows[i].LineUserId) === sub) { r = t.rows[i]; break; }
  if (!r) return null;
  var role = ROLES.indexOf(String(r['บทบาท']).trim()) >= 0 ? String(r['บทบาท']).trim() : 'นักกายภาพ';
  var br = String(r['สาขา'] || '').trim();
  var branches = (role === 'แอดมิน' || br === '' || br === 'ทุกสาขา') ? BRANCHES.slice()
    : BRANCHES.filter(function (x) { return br.split(/\s*,\s*/).indexOf(x) >= 0; });
  var u = { sub: sub, name: String(r['ชื่อ'] || r.LineName || ''), role: role, type: String(r['ประเภท'] || '').trim(), branches: branches, status: String(r['สถานะ']).trim() };
  try { c.put(k, JSON.stringify(u), 120); } catch (e) {}
  return u;
}
function me_(who, b) {   // b.type = Full-time/Part-time ที่คนขอเลือกเอง (29/12/69) ใช้เติมให้หน้าอนุมัติ แอดมินแก้ได้
  var u = userOf_(who.sub), ty = b && TYPES.indexOf(b.type) >= 0 ? b.type : '';
  if (!u) {
    var lock = LockService.getScriptLock(); lock.waitLock(20000);
    try {
      if (!userOf_(who.sub)) usersSheet_().appendRow([who.sub, who.name, who.name, 'นักกายภาพ', '', 'pending', new Date(), '', '', ty]);
    } finally { lock.releaseLock(); }
    return { ok: true, status: 'pending', name: who.name };
  }
  if (ty && u.status === 'pending' && u.type !== ty) {   // ขอไว้แล้วแต่ยังไม่ได้เลือกประเภท หรือเลือกใหม่ (เฉพาะแถวที่ยังรออนุมัติ)
    var sh = usersSheet_(), v = sh.getDataRange().getValues(), ci = v[0].map(function (x) { return String(x).trim(); }).indexOf('ประเภท'), si = v[0].indexOf('สถานะ');
    for (var i = 1; i < v.length; i++) if (String(v[i][0]) === who.sub && String(v[i][si]).trim() === 'pending') { sh.getRange(i + 1, ci + 1).setValue(ty); break; }
    CacheService.getScriptCache().remove('u:' + who.sub);
  }
  return { ok: true, status: u.status, name: u.name, role: u.role, branches: u.branches, branchAll: BRANCHES };
}
function needBranch_(u, br) {
  if (BRANCHES.indexOf(br) < 0) throw new Error('สาขาไม่ถูกต้อง');
  if (u.branches.indexOf(br) < 0) throw new Error('ไม่มีสิทธิ์สาขานี้');
}
function needHead_(u) { if (u.role === 'นักกายภาพ' || u.role === 'CS') throw new Error('เฉพาะหัวหน้าหรือแอดมิน'); }
function needPrice_(u) { if (u.role !== 'แอดมิน' && u.role !== 'CS') throw new Error('เฉพาะแอดมินหรือ CS'); }
function brList_(s) { return String(s || '').split(/\s*,\s*/).filter(function (x) { return BRANCHES.indexOf(x) >= 0; }); }
/* หัวหน้าดูแลได้เฉพาะสาขาของตัวเอง ช่องสาขาว่าง = ทุกสาขา */
function within_(u, list) {
  if (!list.length) return u.branches.length === BRANCHES.length;
  return list.every(function (x) { return u.branches.indexOf(x) >= 0; });
}
function headCan_(u, r) {
  if (u.role === 'แอดมิน') return true;
  var role = String(r['บทบาท'] || '').trim() || 'นักกายภาพ';
  if (role !== 'นักกายภาพ') return false;
  var list = brList_(r['สาขา']);
  return (String(r['สถานะ']).trim() === 'pending' && !list.length) || within_(u, list);
}
function branchOfKey_(key) { var p = String(key || '').split(SEP); return p.length > 1 ? p[p.length - 1].trim() : ''; }

function audit_(u, action, ref, detail) {
  try {
    var s = ss_(), sh = s.getSheetByName(AUDIT);
    if (!sh) { sh = s.insertSheet(AUDIT); sh.appendRow(['เวลา', 'LineUserId', 'ชื่อ', 'คำสั่ง', 'อ้างอิง', 'รายละเอียด']); sh.setFrozenRows(1); }
    sh.appendRow([new Date(), u.sub, u.name, action, ref || '', String(detail || '').slice(0, 500)]);
  } catch (e) { console.error('audit ' + e); }
}

/* ---------------- sheet helpers ---------------- */
var SS_ = null;
function ss_() { return SS_ || (SS_ = SpreadsheetApp.openById(SHEET_ID)); }
function table_(name) {
  var sh = ss_().getSheetByName(name);
  if (!sh) throw new Error('ไม่พบแท็บ ' + name);
  var o = rowsOf_(sh.getDataRange().getValues()); o.sh = sh; return o;
}
function rowsOf_(v) {
  var h = v[0].map(function (x) { return String(x).trim(); }), rows = [];
  for (var i = 1; i < v.length; i++) {
    if (v[i].every(function (x) { return x === '' || x === null; })) continue;
    var o = { _row: i + 1 }; h.forEach(function (k, j) { if (k) o[k] = v[i][j]; }); rows.push(o);
  }
  return { h: h, rows: rows };
}
/* fast reads of บันทึกกายภาพ: only the columns a call needs (ข้อความถึงญาติ is the heavy one) */
var LOGS = 'บันทึกกายภาพ';
function logIndex_() {
  var sh = ss_().getSheetByName(LOGS); if (!sh) throw new Error('ไม่พบแท็บ ' + LOGS);
  var n = sh.getLastRow(), w = sh.getLastColumn();
  var h = sh.getRange(1, 1, 1, w).getValues()[0].map(function (x) { return String(x).trim(); });
  if (h[0] !== 'ID' || h[1] !== 'วันที่' || h[2] !== 'ผู้ป่วย' || h[3] !== 'สาขา') throw new Error('หัวคอลัมน์บันทึกกายภาพเปลี่ยน');
  var v = n > 1 ? sh.getRange(2, 1, n - 1, 4).getValues() : [];
  return { sh: sh, h: h, n: n, w: w, v: v };
}
/* 60-second shared copies of slow reads (chunked, Dates kept); any web write to a tab clears its copy */
var CCH_ = 30000;
function cPut_(key, obj, ttl) {
  try {
    var s = JSON.stringify(obj, function (k, v) { var o = this[k]; return o instanceof Date ? { $d: o.getTime() } : v; });
    var tag = String(Date.now()), m = {}, n = 0, at = 0;
    while (at < s.length || n === 0) {   // never split an emoji (surrogate pair) between pieces
      var end = Math.min(at + CCH_, s.length), cc = s.charCodeAt(end - 1);
      if (end < s.length && cc >= 0xD800 && cc <= 0xDBFF) end--;
      m[key + ':' + tag + ':' + n] = s.substring(at, end); n++; at = end;
    }
    if (n > 900) return;
    m[key] = n + ':' + tag;
    CacheService.getScriptCache().putAll(m, ttl || 60);
  } catch (e) {}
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
// read-only copy of a tab (rows like table_); never use it to write
function ctable_(name) {
  var k = 'tbl:' + name, c = cGet_(k); if (c && c.rows) return c;
  var t = (PRE_ && PRE_.t[name]) ? rowsOf_(PRE_.t[name]) : table_(name), o = { h: t.h, rows: t.rows }; cPut_(k, o, 60); return o;
}
// log index from the shared copy when there is one (reads only; writes always use logIndex_)
function logIndexC_() {
  var c = cGet_('ix');
  if (c && c.v) {
    return { sh: ss_().getSheetByName(LOGS), h: c.h, n: c.n, w: c.w, cached: true,
      v: c.v.map(function (r) { return [r[0], r[1], c.p[r[2]], c.b[r[3]]]; }) };
  }
  var ix = (PRE_ && PRE_.ix) || logIndex_();
  try {
    var p = [], pm = Object.create(null), bl = [], bm = Object.create(null);
    var v = ix.v.map(function (r) {
      var pk = String(r[2]), bk = String(r[3]);
      if (!(pk in pm)) { pm[pk] = p.length; p.push(pk); }
      if (!(bk in bm)) { bm[bk] = bl.length; bl.push(bk); }
      return [String(r[0]), dayOf_(r[1]) || String(r[1]), pm[pk], bm[bk]];
    });
    cPut_('ix', { h: ix.h, n: ix.n, w: ix.w, v: v, p: p, b: bl }, 60);
  } catch (e) {}
  return ix;
}
// run fn with the shared index; if its rows no longer line up with the sheet, run again on a fresh read
function withIx_(fn) {
  try { return fn(logIndexC_()); }
  catch (e) { if (String(e && e.message) !== 'IXSTALE') throw e; cDrop_('ix'); return fn(logIndex_()); }
}
function ixBranch_(r) { return String(r[3]).trim() || branchOfKey_(r[2]); }
/* 22/12/2569 (Note: เกิน 8 วิ = ไม่ผ่าน): อ่านเฉพาะท้ายแท็บ (แถวใหม่ต่อท้ายเสมอ) แทนทั้งแท็บ คืนแถวตั้งแต่ r0 หรือ null = ไม่แน่ใจว่าครบ
   ถือว่าครบเมื่อ guard แถวแรกของช่วงที่อ่านเก่ากว่า from ทั้งหมด (คนลงย้อนหลัง/แก้วันที่ ก็ยังไม่หลุด) */
function tailRows_(sh, n, c1, cols, dateCol, from, size, guard) {
  var r0 = n - size + 1; if (r0 <= 2) return null;
  var v = sh.getRange(r0, c1, size, cols).getValues();
  return v.slice(0, guard).every(function (r) { return dayOf_(r[dateCol]) < from; }) ? { r0: r0, v: v } : null;
}
/* บันทึกตั้งแต่ from ของแถวที่ want(ผู้ป่วย) เป็นจริง: 7 วัน = อ่านครั้งเดียวได้ข้อความมาด้วย · นานกว่านั้น = หาแถวก่อน แล้วอ่านเฉพาะช่วงที่ต้องใช้ */
function logsSince_(want, days, from) {
  var sh = ss_().getSheetByName(LOGS), n = sh.getLastRow(), c2 = 4;
  var h = sh.getRange('1:1').getValues()[0].map(function (x) { return String(x).trim(); });
  if (h[0] !== 'ID' || h[1] !== 'วันที่' || h[2] !== 'ผู้ป่วย' || h[3] !== 'สาขา') return null;
  LOG_OUT_COLS_.forEach(function (k) { c2 = Math.max(c2, h.indexOf(k) + 1); });
  var one = days <= 7, c1 = one ? 1 : 2;   // นานกว่า 7 วัน: หาแถวจากแค่ 2 คอลัมน์ (วันที่, ผู้ป่วย)
  var t = tailRows_(sh, n, c1, one ? c2 : 2, 2 - c1, from, days * 85 + 400, 300); if (!t) return null;
  var hit = []; t.v.forEach(function (r, i) { if (want(String(r[3 - c1])) && dayOf_(r[2 - c1]) >= from) hit.push(i); });
  if (!hit.length) return [];
  var lo = one ? 0 : hit[0], b = one ? t.v : sh.getRange(t.r0 + lo, 1, hit[hit.length - 1] - lo + 1, c2).getValues();
  return hit.map(function (i) { var o = {}; for (var j = 0; j < c2; j++) if (h[j]) o[h[j]] = b[i - lo][j]; return o; });
}
/* กิจกรรมกลุ่มตั้งแต่ from: ใช้สำเนา 60 วินาทีถ้ามี ไม่มีก็อ่านเฉพาะท้ายแท็บ */
function groupsSince_(from) {
  var G = 'กิจกรรมกลุ่ม', c = cGet_('tbl:' + G); if (c && c.rows) return c.rows;
  var sh = ss_().getSheetByName(G), n = sh.getLastRow(), w = sh.getLastColumn();
  var h = sh.getRange(1, 1, 1, w).getValues()[0].map(function (x) { return String(x).trim(); }), d = h.indexOf('วันที่');
  var t = d < 0 ? null : tailRows_(sh, n, 1, w, d, from, 200, 40);
  return t ? t.v.map(function (r) { var o = {}; h.forEach(function (k, j) { if (k) o[k] = r[j]; }); return o; }) : ctable_(G).rows;
}
// objects for the given sheet rows, reading columns c1..c2 (1-based) in one block from the first to the last wanted row
function ixRows_(ix, rowNums, c1, c2) {
  if (!rowNums.length) return [];
  var lo = Math.min.apply(null, rowNums), hi = Math.max.apply(null, rowNums);
  var tl = PRE_ && PRE_.ix === ix && PRE_.tail, blk = tl && lo >= tl.r0 && hi < tl.r0 + tl.v.length
    ? tl.v.slice(lo - tl.r0, hi - tl.r0 + 1).map(function (r) { return r.slice(c1 - 1, c2); })
    : (ix.sh || ss_().getSheetByName(LOGS)).getRange(lo, c1, hi - lo + 1, c2 - c1 + 1).getValues();
  if (ix.cached && (c1 !== 1 || rowNums.some(function (rn) { return String(blk[rn - lo][0]) !== String(ix.v[rn - 2][0]); }))) throw new Error('IXSTALE');
  return rowNums.map(function (rn) {
    var a = ix.v[rn - 2], o = { _row: rn, ID: a[0], 'วันที่': a[1], 'ผู้ป่วย': a[2], 'สาขา': a[3] }, b = blk[rn - lo];
    for (var j = c1; j <= c2; j++) { var k = ix.h[j - 1]; if (k && j > 4) o[k] = b[j - c1]; }
    return o;
  });
}
function ixFind_(ix, id) { for (var i = ix.v.length - 1; i >= 0; i--) if (String(ix.v[i][0]) === id) return i + 2; return 0; }
function ixHeadT_(ix) { return { sh: ix.sh, h: ix.h }; }

/* 2/1/2570: หน้าแรกอ่านทุกแท็บที่ยังไม่มีสำเนาในคำขอเดียวพร้อมกัน (Sheets API) แทนการอ่านทีละแท็บ · อ่านอย่างเดียว ใช้เฉพาะ boot_
   ผิดพลาดหรือหัวตารางไม่ตรง = PRE_ ว่าง อ่านแบบเดิมทุกอย่าง · ปิดได้ด้วย Script Property PHYSIO_FAST = off */
var PRE_ = null, PRE_DATE = /เวลา|วันที่|ล่าสุด|เมื่อ|date/i, PRE_TAIL = 250;
// เลขวันของชีต (เวลาตามเขตเวลาของชีต) → Date เหมือนที่ getValues คืน
function preTime_(serial, tz, memo) {
  var wall = Math.round((serial - 25569) * 864e5);
  var off = function (ms) { var q = Math.floor(ms / 900e3); if (!(q in memo)) { var z = Utilities.formatDate(new Date(q * 900e3), tz, 'Z'); memo[q] = (z.charAt(0) === '-' ? -1 : 1) * (Number(z.slice(1, 3)) * 60 + Number(z.slice(3, 5))) * 60e3; } return memo[q]; };
  return new Date(wall - off(wall - off(wall)));
}
function preGrid_(head, rows, tz, memo) {   // แถวกว้างเท่ากัน ช่องว่าง = '' วันที่ = Date
  var w = head.length, d = head.map(function (x) { return PRE_DATE.test(String(x)); });
  return rows.map(function (r) {
    var o = []; for (var c = 0; c < w; c++) { var v = r[c]; o.push(v == null ? '' : typeof v === 'number' && d[c] && v > 20000 && v < 100000 ? preTime_(v, tz, memo) : v); } return o;
  });
}
function preload_() {
  PRE_ = null; var P = PropertiesService.getScriptProperties();
  try {
    if (/^off$/i.test(String(P.getProperty('PHYSIO_FAST') || ''))) return 0;
    var H = JSON.parse(P.getProperty('preH') || 'null') || {}, was = JSON.stringify(H);
    if (!H.tz) H.tz = ss_().getSpreadsheetTimeZone();
    if (!H.rtz) H.rtz = SpreadsheetApp.openById(REG_ID).getSpreadsheetTimeZone();
    if (!H.n) H.n = ss_().getSheetByName(LOGS).getLastRow();
    var T = ['ผู้ป่วย', 'แผนกายภาพ', 'คอร์สใกล้หมด'], got = CacheService.getScriptCache().getAll(T.map(function (n) { return 'tbl:' + n; }).concat(['ix', 'reg:v1']));
    var q = function (id, L) { return { url: 'https://sheets.googleapis.com/v4/spreadsheets/' + id + '/values:batchGet?majorDimension=ROWS&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER&fields=valueRanges(values)&' +
      L.map(function (r) { return 'ranges=' + encodeURIComponent(r); }).join('&'), headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true }; };
    var need = T.filter(function (n) { return got['tbl:' + n] == null; }), L = need.map(function (n) { return "'" + n + "'!A:ZZ"; }), ix = got.ix == null, reg = got['reg:v1'] == null, r0 = Math.max(2, H.n - PRE_TAIL + 1);
    if (ix) L.push("'" + LOGS + "'!1:1", "'" + LOGS + "'!A2:D", "'" + LOGS + "'!A" + r0 + ':ZZ');
    var ask = []; if (L.length) ask.push(q(SHEET_ID, L)); if (reg) ask.push(q(REG_ID, ["'Residents'!A:ZZ"]));
    if (!ask.length) return 1;
    var J = UrlFetchApp.fetchAll(ask).map(function (r) { if (r.getResponseCode() !== 200) throw new Error('Sheets API ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 160)); return JSON.parse(r.getContentText()).valueRanges; });
    var memo = {}, X = { t: {} }, full = function (v, tz, m) { if (!v || !v.length || !v[0].length) throw new Error('แท็บว่าง'); return [v[0].map(function (x) { return x == null ? '' : x; })].concat(preGrid_(v[0], v.slice(1), tz, m)); };
    need.forEach(function (n, i) { X.t[n] = full(J[0][i].values, H.tz, memo); });
    if (ix) {
      var i = need.length, h = (J[0][i].values || [[]])[0].map(function (x) { return String(x).trim(); }), v = preGrid_(h.slice(0, 4), J[0][i + 1].values || [], H.tz, memo), tv = preGrid_(h, J[0][i + 2].values || [], H.tz, memo);
      if (h[0] !== 'ID' || h[1] !== 'วันที่' || h[2] !== 'ผู้ป่วย' || h[3] !== 'สาขา') throw new Error('หัวคอลัมน์บันทึกกายภาพเปลี่ยน');
      X.ix = { h: h, n: v.length + 1, w: h.length, v: v };
      // ใช้ส่วนท้ายได้เฉพาะเมื่อรหัสแถวตรงกับดัชนีทุกแถว (เผื่อมีคนเพิ่ม/ลบแถวระหว่างอ่าน)
      if (tv.length && r0 - 2 + tv.length === v.length && tv.every(function (r, k) { return String(r[0]) === String(v[r0 - 2 + k][0]); })) X.tail = { r0: r0, v: tv };
      if (Math.abs(H.n - X.ix.n) > 50) H.n = X.ix.n;
    }
    if (reg) X.reg = full(J[J.length - 1][0].values, H.rtz, {});
    if (JSON.stringify(H) !== was) P.setProperty('preH', JSON.stringify(H));
    PRE_ = X; return 1;
  } catch (e) { PRE_ = null; console.error('preload ' + (e && e.message || e)); return 0; }
}

/* short shared cache of the home screen per branch; cleared on every write from the web */
function bootKey_(br) { return 'boot2:' + today_() + ':' + br; }
function bust_(br) { try { CacheService.getScriptCache().remove(bootKey_(br)); } catch (e) {} }

function dropCopies_(t) { var n = t.sh.getName(); cDrop_('tbl:' + n); if (n === LOGS) cDrop_('ix'); }
function colIdx_(t, name) { var i = t.h.indexOf(name); if (i < 0) throw new Error('ไม่พบคอลัมน์ ' + name); return i + 1; }
function rowArray_(t, obj) { return t.h.map(function (k) { return obj.hasOwnProperty(k) ? obj[k] : ''; }); }
function appendObj_(t, obj, formats) {
  dropCopies_(t);
  var row = t.sh.getLastRow() + 1;
  if (row > t.sh.getMaxRows()) t.sh.insertRowsAfter(t.sh.getMaxRows(), 50);
  t.sh.getRange(row, 1, 1, t.h.length).setValues([rowArray_(t, obj)]);
  Object.keys(formats || {}).forEach(function (k) { var i = t.h.indexOf(k); if (i >= 0) t.sh.getRange(row, i + 1).setNumberFormat(formats[k]); });
  return row;
}
function setCells_(t, rowNum, obj) {
  dropCopies_(t);
  Object.keys(obj).forEach(function (k) { t.sh.getRange(rowNum, colIdx_(t, k)).setValue(obj[k]); });
}
function today_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
var DAYM_ = {};
function dayOf_(v) {
  if (v instanceof Date) {   // 29/12/2569: หน้าแรกแปลงวันที่ ~11,000 ครั้งต่อคำขอ → จำผลต่อช่วง 15 นาที (ผลเท่าเดิม)
    var q = Math.floor(v.getTime() / 900e3); if (isNaN(q)) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
    return DAYM_[q] || (DAYM_[q] = Utilities.formatDate(v, TZ, 'yyyy-MM-dd'));
  }
  var s = String(v || '').trim(), m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return m[3] + '-' + ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2);
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? m[0] : '';
}
function dateFrom_(ymd) {
  var m = String(ymd || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) throw new Error('วันที่ไม่ถูกต้อง');
  return new Date(+m[1], +m[2] - 1, +m[3]);
}
function addDays_(ymd, n) { var d = dateFrom_(ymd); d.setDate(d.getDate() + n); return Utilities.formatDate(d, TZ, 'yyyy-MM-dd'); }
function stamp_(v) { return v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd HH:mm') : String(v || ''); }
function truthy_(v) { return v === true || /^(true|y|yes)$/i.test(String(v)); }
function str_(v, max) { return String(v == null ? '' : v).replace(/\u0000/g, '').slice(0, max || 4000); }
function newId_() { return Utilities.getUuid().replace(/-/g, '').slice(0, 8); }
function checkId_(id) { if (!/^[0-9a-f]{8}$/.test(String(id || ''))) throw new Error('รหัสรายการไม่ถูกต้อง'); return String(id); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* ---------------- data shaping ---------------- */
function patientsBase_(branch) {
  return ctable_('ผู้ป่วย').rows.filter(function (r) { return String(r['สาขา']).trim() === branch && String(r['รหัสผู้ป่วย']).trim(); })
    .map(function (r) {
      return { key: String(r['รหัสผู้ป่วย']).trim(), name: String(r['ชื่อผู้ป่วย'] || '').trim(), zone: String(r['Zone'] || ''),
        admit: dayOf_(r['วันที่เข้าพัก']), lastShift: dayOf_(r['บันทึกเวรล่าสุด']) };
    });
}
var LOG_OUT_COLS_ = ['ID', 'วันที่', 'ผู้ป่วย', 'สาขา', 'ชนิดกายภาพ', 'รูปแบบเวลา', 'ข้อความถึงญาติ', 'รูป 1', 'รูป 2', 'รูป 3', 'วิดีโอ', 'วิดีโอ 2', 'วิดีโอ 3', 'ส่งให้ญาติ', 'ส่งแล้วเมื่อ', 'บันทึกเมื่อ'];
function logOut_(r) {
  return {
    id: String(r.ID), date: dayOf_(r['วันที่']), patient: ck_(r['ผู้ป่วย']), branch: String(r['สาขา']),
    kind: String(r['ชนิดกายภาพ'] || ''), fmt: String(r['รูปแบบเวลา'] || ''), msg: String(r['ข้อความถึงญาติ'] || ''),
    photos: ['รูป 1', 'รูป 2', 'รูป 3'].map(function (k) { return String(r[k] || ''); }),
    videos: ['วิดีโอ', 'วิดีโอ 2', 'วิดีโอ 3'].map(function (k) { return String(r[k] || ''); }),
    send: truthy_(r['ส่งให้ญาติ']), sentAt: stamp_(r['ส่งแล้วเมื่อ']), savedAt: stamp_(r['บันทึกเมื่อ'])
  };
}
function billable_(l) {
  if (l.fmt === 'ไม่ได้ทำ') return false;
  return l.photos.concat(l.videos).some(function (x) { return x && x.indexOf('Unable to load') < 0; });
}

/* ---------------- actions ---------------- */
function boot_(b, u) {
  needBranch_(u, b.branch);
  var cache = CacheService.getScriptCache(), ck = bootKey_(b.branch), hit = cache.get(ck);
  if (hit) { var o = JSON.parse(hit); o.me = { sub: u.sub, role: u.role }; o.cached = true; return o; }
  var fast = preload_(), today = today_(), pts = patients_(b.branch), lastLog = {};
  var todays = withIx_(function (ix) {
    var todayRows = []; lastLog = {};
    ix.v.forEach(function (r, i) {
      if (String(r[3]).trim() !== b.branch && branchOfKey_(r[2]) !== b.branch) return;
      var d = dayOf_(r[1]), k = ck_(r[2]);
      if (!lastLog[k] || d > lastLog[k]) lastLog[k] = d;
      if (d === today) todayRows.push(i + 2);
    });
    return ixRows_(ix, todayRows, 1, ix.w).map(logOut_);
  });
  var plans = {};
  ctable_('แผนกายภาพ').rows.forEach(function (r) { var k = ck_(r['ผู้ป่วย']); if (branchOfKey_(k) === b.branch) plans[k] = stamp_(r['อัปเดตล่าสุด']); });
  var y = addDays_(today, -1), d3 = addDays_(today, -3), d30 = addDays_(today, -30), d7 = addDays_(today, -7);
  pts.forEach(function (p) {
    p.lastLog = lastLog[p.key] || '';
    p.hasPlan = !!plans[p.key];
    p.away = !!(p.lastShift && p.lastShift < y);
    p.future = !!(p.admit && p.admit > today);
    p.isNew = !!(p.admit && p.admit >= d7 && p.admit <= today);
    p.waiting = !!(p.admit && p.admit <= d3 && p.admit >= d30 && !p.lastLog);
  });
  var openCourses = ctable_('คอร์สใกล้หมด').rows.filter(function (r) { return String(r['สาขา']).trim() === b.branch && !truthy_(r['ต่อคอร์สแล้ว']); }).length;
  var out = { today: today, patients: pts, logs: todays, openCourses: openCourses };
  PRE_ = null;
  try { cache.put(ck, JSON.stringify(out), 60); } catch (e) {}
  out.me = { sub: u.sub, role: u.role }; out.fast = fast;
  return out;
}

/* 22/12/2569: days = จำนวนวันย้อนหลังที่หน้าเว็บขอ (7/30/60) อ่านเฉพาะช่วงนั้น · ไม่ส่งมา = 90 วันแบบเดิม */
function patient_(b, u) {
  var key = ck_(str_(b.key, 300)), br = branchOfKey_(key); needBranch_(u, br);
  var days = Math.max(1, Math.min(90, Math.floor(+b.days) || 90));
  var from = addDays_(today_(), -days);
  var pick = function (ix) {
    var rows = [], c2 = 4;
    ix.v.forEach(function (r, i) { if (ck_(r[2]) === key && dayOf_(r[1]) >= from) rows.push(i + 2); });
    LOG_OUT_COLS_.forEach(function (k) { c2 = Math.max(c2, ix.h.indexOf(k) + 1); });
    return ixRows_(ix, rows, 1, Math.min(c2, ix.w));
  };
  var logs = ((b.days && logsSince_(function (k) { return ck_(k) === key; }, days, from)) || withIx_(pick)).map(logOut_).sort(function (a, c) { return a.date < c.date ? 1 : a.date > c.date ? -1 : (a.savedAt < c.savedAt ? 1 : -1); });
  var plan = null;
  ctable_('แผนกายภาพ').rows.forEach(function (r) {
    if (ck_(r['ผู้ป่วย']) === key) { plan = {}; PLAN_FIELDS.forEach(function (k) { plan[k] = String(r[k] == null ? '' : r[k]); }); plan.updated = stamp_(r['อัปเดตล่าสุด']); }
  });
  var courses = ctable_('คอร์สใกล้หมด').rows.filter(function (r) { return ck_(r['ผู้ป่วย']) === key; }).map(courseOut_);
  var groups = (b.days ? groupsSince_(from) : ctable_('กิจกรรมกลุ่ม').rows).filter(function (r) { return ckIn_(r['ผู้เข้าร่วม'], key) && dayOf_(r['วันที่']) >= from; })
    .map(function (r) { return { id: String(r.ID), date: dayOf_(r['วันที่']), title: String(r['ชื่อกิจกรรม'] || '') }; });
  return { key: str_(b.key, 300), days: days, plan: plan, logs: logs, courses: courses, groups: groups };
}

/* 14/12/2569: every patient page of one branch in one call (same content as patient_ per key), so the web can get the whole
   branch ready at once instead of one patient at a time. "ok" first so the worker can check the reply without reading it all. */
function branchPages_(b, u) {
  var br = str_(b.branch, 50); needBranch_(u, br);
  var days = Math.max(1, Math.min(90, Math.floor(+b.days) || 90));   // 22/12/2569: days = ช่วงที่ขอ (หน้าเว็บขอ 7) · ไม่ส่งมา = 90
  var from = addDays_(today_(), -days), pages = {}, t0 = Date.now(), tm = [], nLog = 0;
  patients_(br).forEach(function (p) { if (p && p.key) pages[p.key] = { key: p.key, days: days, plan: null, logs: [], courses: [], groups: [] }; });
  tm.push('patients ' + (Date.now() - t0));
  ((b.days && logsSince_(function (k) { return !!pages[ck_(k)]; }, days, from)) || withIx_(function (ix) {
    var rows = [], c2 = 4;
    tm.push('index ' + (Date.now() - t0) + (ix.cached ? ' kept' : ' read'));
    ix.v.forEach(function (r, i) { if (pages[ck_(r[2])] && dayOf_(r[1]) >= from) rows.push(i + 2); });
    // only the columns logOut_ uses (up to the last of them), not the whole width of the tab
    LOG_OUT_COLS_.forEach(function (k) { c2 = Math.max(c2, ix.h.indexOf(k) + 1); });
    tm.push('rows ' + rows.length + (rows.length ? ' span ' + (rows[rows.length - 1] - rows[0] + 1) : '') + ' cols ' + c2 + '/' + ix.w);
    return ixRows_(ix, rows, 1, Math.min(c2, ix.w));
  })).forEach(function (r) { var pg = pages[ck_(r['ผู้ป่วย'])]; if (pg) { pg.logs.push(logOut_(r)); nLog++; } });
  tm.push('logs ' + (Date.now() - t0));
  Object.keys(pages).forEach(function (k) {
    pages[k].logs.sort(function (a, c) { return a.date < c.date ? 1 : a.date > c.date ? -1 : (a.savedAt < c.savedAt ? 1 : -1); });
  });
  ctable_('แผนกายภาพ').rows.forEach(function (r) {
    var pg = pages[ck_(r['ผู้ป่วย'])]; if (!pg) return;
    var plan = {}; PLAN_FIELDS.forEach(function (k) { plan[k] = String(r[k] == null ? '' : r[k]); }); plan.updated = stamp_(r['อัปเดตล่าสุด']); pg.plan = plan;
  });
  ctable_('คอร์สใกล้หมด').rows.forEach(function (r) { var pg = pages[ck_(r['ผู้ป่วย'])]; if (pg) pg.courses.push(courseOut_(r)); });
  var keys = Object.keys(pages);
  (b.days ? groupsSince_(from) : ctable_('กิจกรรมกลุ่ม').rows).forEach(function (r) {
    if (dayOf_(r['วันที่']) < from) return;
    var who = String(r['ผู้เข้าร่วม']), g = null;
    keys.forEach(function (k) {
      if (!ckIn_(who, k)) return;
      g = g || { id: String(r.ID), date: dayOf_(r['วันที่']), title: String(r['ชื่อกิจกรรม'] || '') };
      pages[k].groups.push(g);
    });
  });
  tm.push('done ' + (Date.now() - t0));
  console.log('branchPages ' + br + ' ' + keys.length + ' pages, ' + nLog + ' logs · ' + tm.join(' · '));
  return { ok: true, branch: br, at: Date.now(), pages: pages };
}

function savePlan_(b, u) {
  var key = ck_(str_(b.key, 300)), br = branchOfKey_(key); needBranch_(u, br);
  var f = b.fields || {}, lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var t = table_('แผนกายภาพ'), row = null;
    t.rows.forEach(function (r) { if (ck_(r['ผู้ป่วย']) === key) row = r; });
    var obj = {}; PLAN_FIELDS.forEach(function (k) { if (f.hasOwnProperty(k)) obj[k] = str_(f[k], 4000); });
    obj['อัปเดตล่าสุด'] = new Date();
    if (row) setCells_(t, row._row, obj);
    else { obj['ผู้ป่วย'] = key; appendObj_(t, obj, { 'อัปเดตล่าสุด': 'M/d/yyyy H:mm:ss' }); }
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  bust_(br);
  audit_(u, 'savePlan', key, Object.keys(f).join(','));
  return {};
}

/* ---- media ---- */
function folderFor_(kind, video) {
  if (kind === 'log') return video ? FOLDERS.logVid : FOLDERS.logImg;
  if (kind === 'group') return video ? FOLDERS.grpVid : FOLDERS.grpImg;
  throw new Error('ชนิดไฟล์ไม่ถูกต้อง');
}
function slotLabel_(video, slot) {
  slot = Number(slot);
  if (video) { if (!(slot >= 1 && slot <= 3)) throw new Error('ช่องวิดีโอไม่ถูกต้อง'); return slot === 1 ? 'วิดีโอ' : 'วิดีโอ ' + slot; }
  if (!(slot >= 1 && slot <= 10)) throw new Error('ช่องรูปไม่ถูกต้อง');
  return 'รูป ' + slot;
}
function upPhoto_(b, u) {
  var id = checkId_(b.id), f = folderFor_(b.kind, false), label = slotLabel_(false, b.slot);
  var bytes = Utilities.base64Decode(String(b.b64 || ''));
  if (bytes.length < 500 || bytes.length > 8 * 1024 * 1024) throw new Error('ขนาดรูปไม่ถูกต้อง');
  var name = id + '.' + label + '.' + Utilities.formatDate(new Date(), TZ, 'HHmmss') + '.jpg';
  DriveApp.getFolderById(f.id).createFile(Utilities.newBlob(bytes, 'image/jpeg', name));
  return { path: f.prefix + name };
}
var VID_ORIGINS = ['https://uwellcareplus.com', 'https://www.uwellcareplus.com', 'https://test.uwellcareplus.com'];
function vidStart_(b, u) {
  var id = checkId_(b.id), f = folderFor_(b.kind, true), label = slotLabel_(true, b.slot);
  var size = Number(b.size);
  if (!(size > 1000 && size <= 300 * 1024 * 1024)) throw new Error('ขนาดวิดีโอต้องไม่เกิน 300 MB');
  var ext = (String(b.ext || 'mp4').toLowerCase().match(/^(mp4|mov|m4v|3gp|webm)$/) || ['mp4'])[0];
  var mime = ext === 'mov' ? 'video/quicktime' : ext === 'webm' ? 'video/webm' : ext === '3gp' ? 'video/3gpp' : 'video/mp4';
  var name = id + '.' + label + '.' + Utilities.formatDate(new Date(), TZ, 'HHmmss') + '.' + ext;
  // หน้าเว็บส่งไฟล์เข้า Drive ตรงได้ (24/12/69): เปิดงานอัปโหลดในนามเว็บเรา แล้วส่งลิงก์ของงานนี้กลับไป (ใช้ได้กับไฟล์นี้ไฟล์เดียว)
  var direct = VID_ORIGINS.indexOf(String(b.origin || '')) >= 0;
  var head = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Upload-Content-Type': mime, 'X-Upload-Content-Length': String(size) };
  if (direct) head.Origin = b.origin;
  var res = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable', {
    method: 'post', contentType: 'application/json; charset=UTF-8',
    headers: head,
    payload: JSON.stringify({ name: name, parents: [f.id], mimeType: mime }), muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) throw new Error('เริ่มอัปโหลดวิดีโอไม่ได้ (' + res.getResponseCode() + ')');
  var loc = res.getHeaders()['Location'] || res.getHeaders()['location'];
  var token = Utilities.getUuid();
  CacheService.getScriptCache().put('vid:' + token, JSON.stringify({ loc: loc, size: size, mime: mime, path: f.prefix + name, sub: u.sub }), 21600);
  return direct ? { token: token, path: f.prefix + name, url: loc } : { token: token, path: f.prefix + name };
}
function vidChunk_(b, u) {
  var c = CacheService.getScriptCache(), s = c.get('vid:' + String(b.token || ''));
  if (!s) throw new Error('การอัปโหลดหมดเวลา กรุณาเลือกวิดีโอใหม่');
  var st = JSON.parse(s);
  if (st.sub !== u.sub) throw new Error('ไม่มีสิทธิ์');
  var bytes = Utilities.base64Decode(String(b.b64 || '')), off = Number(b.offset), end = off + bytes.length - 1;
  if (!(off >= 0) || end >= st.size) throw new Error('ช่วงข้อมูลไม่ถูกต้อง');
  var res = UrlFetchApp.fetch(st.loc, {
    method: 'put', contentType: st.mime, payload: bytes, muteHttpExceptions: true, followRedirects: false,
    headers: { 'Content-Range': 'bytes ' + off + '-' + end + '/' + st.size }
  });
  var code = res.getResponseCode();
  if (code === 200 || code === 201) { c.remove('vid:' + b.token); return { done: true, path: st.path }; }
  if (code === 308) {
    var r = res.getHeaders()['Range'] || res.getHeaders()['range'] || '';
    var m = String(r).match(/-(\d+)$/);
    return { done: false, next: m ? Number(m[1]) + 1 : 0 };
  }
  throw new Error('อัปโหลดวิดีโอไม่สำเร็จ (' + code + ')');
}
function img_(b, u) {
  var name = String(b.path || '').split('/').pop();
  var f = String(b.path || '').indexOf('กิจกรรมกลุ่ม_') === 0 ? FOLDERS.grpImg : FOLDERS.logImg;
  if (!name || !/\.(jpe?g|png)$/i.test(name)) throw new Error('ไฟล์ไม่ถูกต้อง');
  var it = DriveApp.getFolderById(f.id).getFilesByName(name);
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
function cleanPath_(p, kind, video) {
  p = String(p || '').trim();
  if (!p) return '';
  var f = folderFor_(kind, video);
  if (p.indexOf(f.prefix) !== 0 || /[\\]|\.\./.test(p)) throw new Error('ไฟล์แนบไม่ถูกต้อง');
  return p;
}

/* ---- physio logs ---- */
function logFields_(b) {
  var kind = KINDS.indexOf(b.kind) >= 0 ? b.kind : null, fmt = FMTS.indexOf(b.fmt) >= 0 ? b.fmt : null;
  if (!kind) throw new Error('เลือกชนิดกายภาพ PT หรือ OT');
  if (!fmt) throw new Error('เลือกรูปแบบเวลา');
  var photos = (b.photos || []).slice(0, 3), videos = (b.videos || []).slice(0, 3);
  var o = { 'ชนิดกายภาพ': kind, 'รูปแบบเวลา': fmt, 'ข้อความถึงญาติ': str_(b.msg, 5000), 'ส่งให้ญาติ': !!b.send };
  ['รูป 1', 'รูป 2', 'รูป 3'].forEach(function (k, i) { o[k] = cleanPath_(photos[i], 'log', false); });
  ['วิดีโอ', 'วิดีโอ 2', 'วิดีโอ 3'].forEach(function (k, i) { o[k] = cleanPath_(videos[i], 'log', true); });
  if (fmt !== 'ไม่ได้ทำ' && !o['ข้อความถึงญาติ'].trim()) throw new Error('กรุณาเขียนข้อความถึงญาติ');
  return o;
}
function saveLog_(b, u) {
  var id = checkId_(b.id), key = ck_(str_(b.patient, 300)), br = branchOfKey_(key); needBranch_(u, br);
  var day = String(b.date || today_());
  if (day > today_() || day < addDays_(today_(), -7)) throw new Error('บันทึกย้อนหลังได้ไม่เกิน 7 วัน');
  var pt = patients_(br).filter(function (p) { return p.key === key; })[0];
  if (!pt) throw new Error('ไม่พบผู้ป่วยในรายชื่อสาขานี้');
  regEnsure_(br, [pt]);
  var o = logFields_(b);
  o.ID = id; o['วันที่'] = dateFrom_(day); o['ผู้ป่วย'] = key; o['สาขา'] = br; o['นักกายภาพ'] = 'ทีมกายภาพ'; o['บันทึกเมื่อ'] = new Date();
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var ix = logIndex_();
    if (ixFind_(ix, id)) throw new Error('รายการนี้บันทึกไปแล้ว');
    appendObj_(ixHeadT_(ix), o, { 'วันที่': 'M/d/yyyy', 'บันทึกเมื่อ': 'M/d/yyyy H:mm:ss' });
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  bust_(br);
  audit_(u, 'saveLog', id, key + ' ' + o['ชนิดกายภาพ'] + ' ' + o['รูปแบบเวลา']);
  return { id: id };
}
function ownedBy_(id, sub) {
  var sh = ss_().getSheetByName(AUDIT); if (!sh) return false;
  var v = sh.getDataRange().getValues();
  for (var i = v.length - 1; i > 0; i--) if (String(v[i][4]) === id && (v[i][3] === 'saveLog' || v[i][3] === 'saveGroup')) return String(v[i][1]) === sub;
  return false;
}
function editLog_(b, u) {
  var id = checkId_(b.id), lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var ix = logIndex_(), rn = ixFind_(ix, id);
    if (!rn) throw new Error('ไม่พบรายการ');
    var t = ixHeadT_(ix), r = ixRows_(ix, [rn], 1, 4)[0];
    var br = ixBranch_(ix.v[rn - 2]); needBranch_(u, br);
    if (u.role === 'นักกายภาพ' && (dayOf_(r['วันที่']) !== today_() || !ownedBy_(id, u.sub)))
      throw new Error('นักกายภาพแก้ได้เฉพาะรายการของตัวเองในวันนี้ ให้หัวหน้าแก้แทน');
    var o = logFields_(b);
    setCells_(t, r._row, o);
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  bust_(br);
  audit_(u, 'editLog', id, '');
  return { id: id };
}
function logs_(b, u) {
  var brs = b.branch === 'ทุกสาขา' ? u.branches : [b.branch];
  brs.forEach(function (x) { needBranch_(u, x); });
  var to = String(b.to || today_()), from = String(b.from || addDays_(to, -89));
  if (from < addDays_(to, -400)) throw new Error('ช่วงวันที่ยาวเกินไป');
  var ix = logIndex_(), rows = [], c1 = ix.h.indexOf('รูป 1') + 1;
  if (c1 < 5) throw new Error('ไม่พบคอลัมน์ รูป 1');
  ix.v.forEach(function (r, i) { var d = dayOf_(r[1]); if (d >= from && d <= to && brs.indexOf(ixBranch_(r)) >= 0) rows.push(i + 2); });
  var out = ixRows_(ix, rows, c1, ix.w).map(function (r) {
    var l = logOut_(r);
    return { id: l.id, date: l.date, patient: l.patient, branch: l.branch, kind: l.kind, fmt: l.fmt, billable: billable_(l), send: l.send };
  });
  return { from: from, to: to, logs: out };
}

/* ---- group activity ---- */
function saveGroup_(b, u) {
  var id = checkId_(b.id); needBranch_(u, b.branch);
  var day = String(b.date || today_());
  if (day > today_() || day < addDays_(today_(), -7)) throw new Error('บันทึกย้อนหลังได้ไม่เกิน 7 วัน');
  var pl_ = patients_(b.branch), keys = pl_.map(function (p) { return p.key; });
  var who = (b.people || []).map(ck_).filter(function (k) { return keys.indexOf(k) >= 0; });
  regEnsure_(b.branch, pl_.filter(function (p) { return who.indexOf(p.key) >= 0; }));
  if (!who.length) throw new Error('เลือกผู้เข้าร่วมอย่างน้อย 1 คน');
  var title = str_(b.title, 200).trim(); if (!title) throw new Error('กรุณาใส่ชื่อกิจกรรม');
  var o = { ID: id, 'วันที่': dateFrom_(day), 'สาขา': b.branch, 'ชื่อกิจกรรม': title, 'ผู้เข้าร่วม': who.join(' , '),
    'รายละเอียดกิจกรรม': str_(b.detail, 5000), 'ข้อความถึงญาติ': str_(b.msg, 8000), 'ส่งให้ญาติ': !!b.send,
    'นักกายภาพ': 'ทีมกายภาพ', 'บันทึกเมื่อ': new Date() };
  var photos = (b.photos || []).slice(0, 10), videos = (b.videos || []).slice(0, 2);
  for (var i = 0; i < 10; i++) o['รูป ' + (i + 1)] = cleanPath_(photos[i], 'group', false);
  o['วิดีโอ'] = cleanPath_(videos[0], 'group', true); o['วิดีโอ 2'] = cleanPath_(videos[1], 'group', true);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var t = table_('กิจกรรมกลุ่ม');
    if (t.rows.some(function (r) { return String(r.ID) === id; })) throw new Error('รายการนี้บันทึกไปแล้ว');
    appendObj_(t, o, { 'วันที่': 'M/d/yyyy', 'บันทึกเมื่อ': 'M/d/yyyy H:mm:ss' });
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  audit_(u, 'saveGroup', id, b.branch + ' ' + title + ' (' + who.length + ' คน)');
  return { id: id };
}
function groups_(b, u) {
  needBranch_(u, b.branch);
  var from = addDays_(today_(), -30);
  var out = ctable_('กิจกรรมกลุ่ม').rows.filter(function (r) { return String(r['สาขา']).trim() === b.branch && dayOf_(r['วันที่']) >= from; })
    .map(function (r) {
      var photos = []; for (var i = 1; i <= 10; i++) if (String(r['รูป ' + i] || '')) photos.push(String(r['รูป ' + i]));
      return { id: String(r.ID), date: dayOf_(r['วันที่']), title: String(r['ชื่อกิจกรรม'] || ''), count: String(r['ผู้เข้าร่วม'] || '').split(' , ').filter(String).length,
        detail: String(r['รายละเอียดกิจกรรม'] || ''), msg: String(r['ข้อความถึงญาติ'] || ''), photos: photos,
        video: !!(String(r['วิดีโอ'] || '') || String(r['วิดีโอ 2'] || '')), send: truthy_(r['ส่งให้ญาติ']), sent: !!String(r['ส่งแล้วถึง'] || '') };
    }).sort(function (a, c) { return a.date < c.date ? 1 : -1; });
  return { groups: out };
}

/* ---- courses ---- */
function courseOut_(r) {
  return { id: String(r.ID), date: dayOf_(r['วันที่แจ้ง']), patient: ck_(r['ผู้ป่วย']), branch: String(r['สาขา']),
    left: String(r['ครั้งที่เหลือ'] || ''), end: dayOf_(r['วันที่คาดว่าหมด']), note: String(r['หมายเหตุ'] || ''), renewed: truthy_(r['ต่อคอร์สแล้ว']) };
}
function courses_(b, u) {
  needBranch_(u, b.branch);
  var out = ctable_('คอร์สใกล้หมด').rows.filter(function (r) { return String(r['สาขา']).trim() === b.branch; }).map(courseOut_)
    .sort(function (a, c) { return (a.renewed - c.renewed) || (a.date < c.date ? 1 : -1); });
  return { courses: out.slice(0, 120) };
}
function saveCourse_(b, u) {
  var key = ck_(str_(b.patient, 300)), br = branchOfKey_(key); needBranch_(u, br);
  var left = Number(b.left); if (!(left >= 0 && left < 200)) throw new Error('ใส่จำนวนครั้งที่เหลือ');
  var o = { ID: newId_(), 'วันที่แจ้ง': dateFrom_(today_()), 'ผู้ป่วย': key, 'สาขา': br, 'ครั้งที่เหลือ': left,
    'วันที่คาดว่าหมด': b.end ? dateFrom_(b.end) : '', 'หมายเหตุ': str_(b.note, 1000), 'นักกายภาพ': '', 'ต่อคอร์สแล้ว': false };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { appendObj_(table_('คอร์สใกล้หมด'), o, { 'วันที่แจ้ง': 'M/d/yyyy', 'วันที่คาดว่าหมด': 'M/d/yyyy' }); SpreadsheetApp.flush(); }
  finally { lock.releaseLock(); }
  bust_(br);
  audit_(u, 'saveCourse', o.ID, key + ' เหลือ ' + left);
  return { id: o.ID };
}
function courseRenewed_(b, u) {
  var id = checkId_(b.id), lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var t = table_('คอร์สใกล้หมด'), r = t.rows.filter(function (x) { return String(x.ID) === id; })[0];
    if (!r) throw new Error('ไม่พบรายการ');
    needBranch_(u, String(r['สาขา']).trim());
    setCells_(t, r._row, { 'ต่อคอร์สแล้ว': !!b.value });
    SpreadsheetApp.flush();
    bust_(String(r['สาขา']).trim());
  } finally { lock.releaseLock(); }
  audit_(u, 'courseRenewed', id, String(!!b.value));
  return {};
}

/* ---- doctor reports (สคริปต์ UWellCare_PhysioExcel ทำไฟล์ทุก 5 นาที) ---- */
function reports_(b, u) {
  needHead_(u);
  var out = table_('รายงานแพทย์กายภาพ').rows.filter(function (r) { return String(r['รหัสรายงาน'] || ''); }).map(function (r) {
    var link = String(r['ไฟล์ Excel'] || '');
    return { id: String(r['รหัสรายงาน']), scope: String(r['ขอบเขต'] || ''), branch: String(r['เลือกสาขา'] || ''), patient: String(r['ผู้ป่วย'] || ''),
      from: dayOf_(r['วันที่เริ่ม']), to: dayOf_(r['วันที่สิ้นสุด']), created: stamp_(r['สร้างเมื่อ']),
      file: /^https:\/\/(drive|docs)\.google\.com\//.test(link) ? link : '' };
  }).reverse();
  return { reports: out.slice(0, 30) };
}
function reqReport_(b, u) {
  needHead_(u);
  var br = b.branch === 'ทุกสาขา' ? 'ทุกสาขา' : b.branch; if (br !== 'ทุกสาขา') needBranch_(u, br);
  var key = str_(b.patient, 300);
  if (key && branchOfKey_(key) !== br) throw new Error('ผู้ป่วยไม่อยู่ในสาขาที่เลือก');
  if (!(b.from && b.to && b.from <= b.to)) throw new Error('เลือกช่วงวันที่');
  var o = { 'รหัสรายงาน': newId_(), 'ขอบเขต': key ? 'รายคน' : 'ทุกคน', 'เลือกสาขา': br, 'ผู้ป่วย': key, 'วันที่เริ่ม': dateFrom_(b.from), 'วันที่สิ้นสุด': dateFrom_(b.to) };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { appendObj_(table_('รายงานแพทย์กายภาพ'), o, { 'วันที่เริ่ม': 'M/d/yyyy', 'วันที่สิ้นสุด': 'M/d/yyyy' }); SpreadsheetApp.flush(); }
  finally { lock.releaseLock(); }
  audit_(u, 'reqReport', o['รหัสรายงาน'], br + ' ' + b.from + '..' + b.to + ' ' + key);
  return { id: o['รหัสรายงาน'] };
}

/* ---- users (แอดมิน) ---- */
function users_(b, u) {
  needHead_(u);
  usersSheet_();
  return { users: table_(USERS).rows.filter(function (r) { return headCan_(u, r); }).map(function (r) {
    return { sub: String(r.LineUserId), lineName: String(r.LineName || ''), name: String(r['ชื่อ'] || ''), role: String(r['บทบาท'] || ''),
      branch: String(r['สาขา'] || ''), type: String(r['ประเภท'] || ''), status: String(r['สถานะ'] || ''), asked: stamp_(r['ขอเมื่อ']) };
  }) };
}
function setUser_(b, u) {
  needHead_(u);
  if (['approved', 'pending', 'blocked'].indexOf(b.status) < 0) throw new Error('สถานะไม่ถูกต้อง');
  if (ROLES.indexOf(b.role) < 0) throw new Error('บทบาทไม่ถูกต้อง');
  var type = String(b.type || ''); if (type && TYPES.indexOf(type) < 0) throw new Error('ประเภทไม่ถูกต้อง');
  var br = String(b.branch || '').split(/\s*,\s*/).filter(function (x) { return BRANCHES.indexOf(x) >= 0; }).join(', ');
  if (b.sub === u.sub && (b.status !== 'approved' || b.role !== 'แอดมิน')) throw new Error('เปลี่ยนสิทธิ์ของตัวเองไม่ได้');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    usersSheet_();
    var t = table_(USERS), r = t.rows.filter(function (x) { return String(x.LineUserId) === String(b.sub); })[0];
    if (!r) throw new Error('ไม่พบผู้ใช้');
    if (u.role !== 'แอดมิน') {
      var cur = ROLES.indexOf(String(r['บทบาท']).trim()) >= 0 ? String(r['บทบาท']).trim() : 'นักกายภาพ';
      if (cur !== 'นักกายภาพ' || b.role !== 'นักกายภาพ') throw new Error('หัวหน้าจัดการได้เฉพาะบัญชีนักกายภาพ');
      if (b.status === 'approved' && String(r['สถานะ']).trim() !== 'approved') throw new Error('อนุมัติคนใหม่ได้เฉพาะแอดมินและคุณดวงกมล ที่หน้าแรก ปุ่มอนุมัติผู้ใช้ใหม่');   // 24/12/69 Note
      if (!headCan_(u, r)) throw new Error('หัวหน้าจัดการได้เฉพาะนักกายภาพในสาขาของตัวเอง');
      if (!within_(u, brList_(br))) throw new Error('เลือกได้เฉพาะสาขาที่คุณดูแล');
    }
    var o = { 'ชื่อ': str_(b.name, 100) || String(r['ชื่อ']), 'บทบาท': b.role, 'สาขา': br, 'สถานะ': b.status, 'ประเภท': type };
    if (b.status === 'approved' && String(r['สถานะ']) !== 'approved') { o['อนุมัติเมื่อ'] = new Date(); o['อนุมัติโดย'] = u.name; }
    setCells_(t, r._row, o);
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  CacheService.getScriptCache().remove('u:' + b.sub);
  audit_(u, 'setUser', b.sub, b.role + ' ' + (type || '-') + ' ' + br + ' ' + b.status);
  return {};
}

/* ---- นับงานแยกตามนักกายภาพ (หัวหน้า/แอดมิน) ใช้ประวัติการใช้งานว่าใครบันทึก ---- */
function staff_(b, u) {
  needHead_(u);
  var brs = b.branch === 'ทุกสาขา' ? u.branches : [b.branch];
  brs.forEach(function (x) { needBranch_(u, x); });
  var to = String(b.to || today_()), from = String(b.from || addDays_(to, -89));
  if (from < addDays_(to, -400)) throw new Error('ช่วงวันที่ยาวเกินไป');
  var by = {}, ash = ss_().getSheetByName(AUDIT);
  if (ash) ash.getDataRange().getValues().slice(1).forEach(function (r) {
    if (r[3] === 'saveLog' || r[3] === 'saveGroup') by[String(r[4])] = { sub: String(r[1]), name: String(r[2] || '') };
  });
  usersSheet_();
  var users = {}; table_(USERS).rows.forEach(function (r) { users[String(r.LineUserId)] = { name: String(r['ชื่อ'] || r.LineName || ''), type: String(r['ประเภท'] || '') }; });
  var st = {}, other = 0;
  function row_(w) {
    if (!st[w.sub]) { var x = users[w.sub] || {}; st[w.sub] = { sub: w.sub, name: x.name || w.name, type: x.type || '', logs: 0, billable: 0, pt: 0, ot: 0, groups: 0 }; }
    return st[w.sub];
  }
  var ix = logIndex_(), rows = [], c1 = ix.h.indexOf('รูป 1') + 1;
  if (c1 < 5) throw new Error('ไม่พบคอลัมน์ รูป 1');
  ix.v.forEach(function (r, i) { var d = dayOf_(r[1]); if (d >= from && d <= to && brs.indexOf(ixBranch_(r)) >= 0) rows.push(i + 2); });
  ixRows_(ix, rows, c1, ix.w).forEach(function (r) {
    var l = logOut_(r), w = by[l.id];
    if (!w) { other++; return; }
    var s = row_(w); s.logs++; if (billable_(l)) s.billable++; if (l.kind === 'PT') s.pt++; else if (l.kind === 'OT') s.ot++;
  });
  ctable_('กิจกรรมกลุ่ม').rows.forEach(function (r) {
    var d = dayOf_(r['วันที่']), w = by[String(r.ID)];
    if (w && d >= from && d <= to && brs.indexOf(String(r['สาขา']).trim()) >= 0) row_(w).groups++;
  });
  var list = Object.keys(st).map(function (k) { return st[k]; })
    .sort(function (a, c) { return (a.type || 'z').localeCompare(c.type || 'z') || c.logs - a.logs; });
  return { from: from, to: to, staff: list, other: other };
}

/* ---------------- ราคาและบิลกายภาพ (แอดมิน/CS) ----------------
 * อ่าน/แก้แท็บ ราคากายภาพ (จ่ายทีม + ราคาลูกค้าเดิม) และ ราคาเก็บลูกค้า (กติกาคิดลูกค้า) ชุดเดียวกับที่แอปเดิมและแท็บ สรุปคิดค่ากายภาพ ใช้
 * แก้ได้เฉพาะช่องตัวเลขที่ไม่ใช่สูตร (ช่องสูตร เช่น ราคาต่อครั้ง Extra ที่คำนวณจากแพ็กเกจ 12 ชม. คงไว้) ไม่เพิ่ม/ลบแถว */
var PRICE_T = 'ราคากายภาพ', CUST_T = 'ราคาเก็บลูกค้า';
var BILL_FMTS = ['Standard', 'Extra (20 นาที)', 'Extra (30 นาที)', 'Extra (60 นาที)'];
/* Extra (20 นาที) เพิ่ม 18/12/2569 (Note) · ถ้าแท็บราคายังไม่มีแถวนี้ ใช้ 1/3 ของ Extra (60 นาที) */
var EX20 = 'Extra (20 นาที)';
function px20_(m, pre) { var k = (pre || '') + EX20; return k in m ? m[k] : (m[(pre || '') + 'Extra (60 นาที)'] || 0) / 3; }
function priceGrid_(name, cols) {
  var sh = ss_().getSheetByName(name); if (!sh) throw new Error('ไม่พบแท็บ ' + name);
  var n = sh.getLastRow(), w = Math.max(sh.getLastColumn(), cols);
  var rg = sh.getRange(1, 1, n, w);
  return { sh: sh, v: rg.getValues(), f: rg.getFormulas() };
}
function numOr_(v, d) { var x = Number(v); return v === '' || v === null || isNaN(x) ? d : x; }
function priceData_() {
  var a = priceGrid_(PRICE_T, 6), c = priceGrid_(CUST_T, 3), h = a.v[0].map(function (x) { return String(x).trim(); });
  var pay = {}, old = {}, payRows = [];
  for (var i = 1; i < a.v.length; i++) {
    var r = a.v[i], fm = String(r[0]).trim(); if (!fm) continue;
    pay[fm] = numOr_(r[2], 0); old[fm] = numOr_(r[3], 0);
    payRows.push({ row: i + 1, fmt: fm, hours: r[1], pay: r[2], price: r[3], since: dayOf_(r[4]), note: String(r[5] || ''),
      payEdit: !a.f[i][2] && BILL_FMTS.indexOf(fm) >= 0, priceEdit: !a.f[i][3] });
  }
  var cust = {}, rules = {}, custRows = [], note = '';
  for (var j = 1; j < c.v.length; j++) {
    var k = String(c.v[j][0]).trim(), f2 = String(c.v[j][1]).trim(), val = c.v[j][2];
    if (!k && !f2) continue;
    if (!f2 && !(val !== '' && val !== null)) { note = note || k; continue; }
    var edit = !c.f[j][2] && !isNaN(Number(val));
    custRows.push({ row: j + 1, kind: k, label: f2, value: val, edit: edit });
    if (k === 'กติกา') {
      if (/ฟรี/.test(f2)) rules.free = numOr_(val, 0);
      else if (/ส่วนที่เกิน/.test(f2)) rules.over = numOr_(val, 0);
      else if (/เกณฑ์เหมา/.test(f2)) rules.packH = numOr_(val, 0);
      else if (/ราคาเหมา/.test(f2)) rules.packRate = numOr_(val, 0);
    } else cust[k + '|' + f2] = numOr_(val, 0);
  }
  return { head: h, payRows: payRows, custRows: custRows, note: note, pay: pay, old: old, cust: cust, rules: rules };
}
function prices_(b, u) {
  needPrice_(u);
  var d = priceData_();
  return { payRows: d.payRows, custRows: d.custRows, note: d.note, canEdit: u.role === 'แอดมิน' };
}
function setPrices_(b, u) {
  if (u.role !== 'แอดมิน') throw new Error('เฉพาะแอดมินแก้ราคาได้');
  var list = Array.isArray(b.cells) ? b.cells.slice(0, 40) : [];
  if (!list.length) throw new Error('ไม่มีราคาที่เปลี่ยน');
  var lock = LockService.getScriptLock(), log = []; lock.waitLock(20000);
  try {
    var d = priceData_(), ok = {};
    d.payRows.forEach(function (r) { if (r.payEdit) ok[PRICE_T + '!' + r.row + ':3'] = r.fmt + ' จ่ายทีม'; if (r.priceEdit) ok[PRICE_T + '!' + r.row + ':4'] = r.fmt + ' ราคาลูกค้า'; });
    d.custRows.forEach(function (r) { if (r.edit) ok[CUST_T + '!' + r.row + ':3'] = r.kind + ' ' + r.label; });
    list.forEach(function (x) {
      var t = x.t === 'cust' ? CUST_T : PRICE_T, key = t + '!' + Number(x.row) + ':' + Number(x.col);
      if (!ok[key]) throw new Error('ช่องนี้แก้ไม่ได้ (' + key + ')');
      var v = Number(x.value);
      if (String(x.value).trim() === '' || isNaN(v) || v < 0 || v > 1000000) throw new Error('ราคาไม่ถูกต้อง: ' + ok[key]);
      var cell = ss_().getSheetByName(t).getRange(Number(x.row), Number(x.col)), was = cell.getValue();
      if (Number(was) === v) return;
      cell.setValue(v); log.push(ok[key] + ' ' + was + '→' + v);
    });
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  if (log.length) audit_(u, 'setPrices', '', log.join(' | '));
  return { changed: log.length };
}
/* สรุปบิลต่อผู้ป่วยในช่วงวันที่ (= รอบบิล)
 * จ่ายทีม = จำนวนครั้ง × ราคาจ่ายทีม (แท็บ ราคากายภาพ) เหมือนแท็บ สรุปคิดค่ากายภาพ
 * คิดลูกค้า = กติกาแท็บ ราคาเก็บลูกค้า: Standard ฟรี N ครั้ง (PT+OT) เกินคิดครั้งละ X · Extra รวม ≥ H ชม. คิดทุกชั่วโมงราคาเหมา ไม่เช่นนั้นตามราคาต่อครั้ง */
function billing_(b, u) {
  needPrice_(u);
  var brs = b.branch === 'ทุกสาขา' ? u.branches : [b.branch];
  brs.forEach(function (x) { needBranch_(u, x); });
  var to = String(b.to || today_()), from = String(b.from || (to.slice(0, 8) + '01'));
  dateFrom_(from); dateFrom_(to);
  if (from > to) throw new Error('วันที่เริ่มต้องไม่หลังวันที่สิ้นสุด');
  if (from < addDays_(to, -400)) throw new Error('ช่วงวันที่ยาวเกินไป');
  var P = priceData_(), R = P.rules;
  var ix = logIndex_(), ck = ix.h.indexOf('ชนิดกายภาพ') + 1, cf = ix.h.indexOf('รูปแบบเวลา') + 1;
  if (ck < 5 || cf < 5) throw new Error('ไม่พบคอลัมน์ ชนิดกายภาพ / รูปแบบเวลา');
  var rows = [];
  ix.v.forEach(function (r, i) { var d = dayOf_(r[1]); if (String(r[2]).trim() && d >= from && d <= to && brs.indexOf(ixBranch_(r)) >= 0) rows.push(i + 2); });
  var by = {};
  ixRows_(ix, rows, Math.min(ck, cf), Math.max(ck, cf)).forEach(function (r) {
    var key = ck_(r['ผู้ป่วย']), kd = String(r['ชนิดกายภาพ'] || '').trim(), fm = String(r['รูปแบบเวลา'] || '').trim(), d = dayOf_(r['วันที่']);
    var p = by[key] || (by[key] = { key: key, branch: ixBranch_([0, 0, key, r['สาขา']]), total: 0, c: {}, other: 0, wk: {} });
    p.total++;
    if (KINDS.indexOf(kd) < 0 || BILL_FMTS.indexOf(fm) < 0) { p.other++; return; }
    p.c[kd + '|' + fm] = (p.c[kd + '|' + fm] || 0) + 1;
    if (fm === 'Standard') { var dt = dateFrom_(d), mon = addDays_(d, -((dt.getDay() + 6) % 7)); p.wk[mon] = (p.wk[mon] || 0) + 1; }
  });
  var list = Object.keys(by).map(function (k) {
    var p = by[k], n = function (kd, fm) { return p.c[kd + '|' + fm] || 0; };
    var x20 = n('PT', EX20) + n('OT', EX20), std = n('PT', 'Standard') + n('OT', 'Standard'), x30 = n('PT', 'Extra (30 นาที)') + n('OT', 'Extra (30 นาที)'), x60 = n('PT', 'Extra (60 นาที)') + n('OT', 'Extra (60 นาที)');
    var pay = std * (P.pay['Standard'] || 0) + x20 * px20_(P.pay) + x30 * (P.pay['Extra (30 นาที)'] || 0) + x60 * (P.pay['Extra (60 นาที)'] || 0);
    var stdOver = Math.max(0, std - (R.free || 0)), stdCharge = stdOver * (R.over || 0);
    var hours = round2_(x20 / 3 + x30 * 0.5 + x60), pack = !!R.packH && hours >= R.packH, exCharge = 0;
    if (pack) exCharge = hours * (R.packRate || 0);
    else KINDS.forEach(function (kd) { BILL_FMTS.slice(1).forEach(function (fm) { exCharge += n(kd, fm) * (fm === EX20 ? px20_(P.cust, kd + '|') : (P.cust[kd + '|' + fm] || 0)); }); });
    var old = std * (P.old['Standard'] || 0) + x20 * px20_(P.old) + x30 * (P.old['Extra (30 นาที)'] || 0) + x60 * (P.old['Extra (60 นาที)'] || 0);
    var w3 = Object.keys(p.wk).reduce(function (a, w) { return a + Math.max(0, p.wk[w] - 3); }, 0);
    return { key: p.key, branch: p.branch, total: p.total, other: p.other,
      ptS: n('PT', 'Standard'), pt20: n('PT', EX20), ot20: n('OT', EX20), pt30: n('PT', 'Extra (30 นาที)'), pt60: n('PT', 'Extra (60 นาที)'),
      otS: n('OT', 'Standard'), ot30: n('OT', 'Extra (30 นาที)'), ot60: n('OT', 'Extra (60 นาที)'),
      pay: round2_(pay), stdOver: stdOver, stdCharge: round2_(stdCharge), hours: hours, pack: pack, exCharge: round2_(exCharge),
      charge: round2_(stdCharge + exCharge), chargeOld: round2_(old), over3w: w3 };
  }).sort(function (a, c) { return a.branch.localeCompare(c.branch) || a.key.localeCompare(c.key); });
  return { from: from, to: to, list: list, rules: R, pay: P.pay, cust: P.cust };
}
function round2_(x) { return Math.round(x * 100) / 100; }

/* ทดสอบในตัวแก้: ตรวจว่าเปิดชีตและโฟลเดอร์ได้ (ไม่เขียนอะไร) */
function selfTest() {
  var t = table_('บันทึกกายภาพ');
  console.log('logs ' + t.rows.length + ' cols ' + t.h.join('|'));
  Object.keys(FOLDERS).forEach(function (k) { console.log(k + ' ' + DriveApp.getFolderById(FOLDERS[k].id).getName()); });
  BRANCHES.forEach(function (b) { console.log(b + ' patients ' + patients_(b).length); });
  console.log('token ' + (ScriptApp.getOAuthToken() ? 'ok' : 'none'));
}

/* ---------------- รหัสคนไข้เดียวกัน (24/12/2569) ----------------
   คีย์ที่เก็บในชีตยังเป็น "ชื่อ · สาขา" เหมือนเดิม · ck_ แปลงคีย์ที่สะกดต่างกันของคนเดียวกัน (รหัส UWC เดียวกัน) เป็นคีย์ที่ใช้อยู่
   ชื่อเปลี่ยน/สะกดใหม่ → ประวัติใต้ชื่อเก่ายังตามมา และไม่ขึ้นเป็นคนไข้ 2 คน · ไม่รู้รหัส = คีย์เดิม */
var CK_ = {}, CKB_ = {};
function ckName_(key) { return String(key).split(SEP).slice(0, -1).join(SEP).trim(); }
function ckMap_(br) {
  if (CKB_[br]) return CKB_[br];
  var by = {}, out = {}, g = reg_();
  ctable_('ผู้ป่วย').rows.forEach(function (r) {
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
function ckIn_(who, key) { who = String(who || ''); return who.indexOf(key) >= 0 || who.split(',').some(function (x) { return ck_(x) === key; }); }   // ผู้เข้าร่วมกิจกรรมกลุ่ม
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
    var v = (PRE_ && PRE_.reg) || SpreadsheetApp.openById(REG_ID).getSheetByName('Residents').getDataRange().getValues();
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
    return { key: r.app + SEP + branch, name: r.app, zone: r.zone, admit: r.admit, lastShift: '', reg: r.id };
  });
}
// a registry-only resident gets its row in ผู้ป่วย (and UWC_Map) the first time something is saved for them
function regEnsure_(branch, pts) {
  pts = (pts || []).filter(function (p) { return p && p.reg; }); if (!pts.length) return;
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var t = table_('ผู้ป่วย'), have = {};
    t.rows.forEach(function (r) { have[String(r['รหัสผู้ป่วย']).trim()] = 1; });
    var m = null; try { m = table_('UWC_Map'); } catch (e) {}
    var mh = {}; if (m) m.rows.forEach(function (r) { mh[String(r['รหัสผู้ป่วย']).trim()] = 1; });
    pts.forEach(function (p) {
      if (have[p.key]) return; have[p.key] = 1;
      appendObj_(t, { 'รหัสผู้ป่วย': p.key, 'ชื่อผู้ป่วย': p.name, 'สาขา': branch, 'Zone': p.zone, 'วันที่เข้าพัก': p.admit ? dateFrom_(p.admit) : '' }, { 'วันที่เข้าพัก': 'M/d/yyyy' });
      if (m && !mh[p.key]) { mh[p.key] = 1; appendObj_(m, { 'รหัสผู้ป่วย': p.key, 'UWC_ID': p.reg }); }
    });
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
}
