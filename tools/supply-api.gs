/**
 * UWC Supply API — หลังบ้านของหน้าเว็บ uwellcareplus.com/supply/ (ระบบเบิกของ สำหรับ CS)
 * เข้าด้วย LINE (ตรวจ id token กับ LINE) + ต้องได้รับอนุมัติ
 *   - แท็บ Web_Users ในชีตเบิกของ: บทบาท CS / แอดมิน, สาขา, ดูราคา
 *   - CS หรือแอดมินที่อนุมัติแล้วในหน้าเว็บหัตถการ เข้าได้เลย (อ่านอย่างเดียว ไม่แก้ชีตหัตถการ)
 * อ่าน/เขียนชีต "เบิกของ - Uwellcare (AppSheet)" ชุดเดิม รูปแบบข้อมูลเหมือนแอป AppSheet
 * จึงใช้คู่กับแอปเดิมและสคริปต์ซิงค์ (supplySync, srTick, stockTick, mwRun) ได้ ไม่มีการลบข้อมูล
 * รายชื่อคนไข้มาจากทะเบียนผู้ป่วยกลาง (ชื่อในแอปสาขา) ถ้าอ่านไม่ได้ใช้แท็บ ผู้ป่วย ในชีตเบิกของแทน
 * action "tabs" ให้ทุกหน้าเว็บ (ยา/กายภาพ/หัตถการ/เบิกของ/อาหารทางสายยาง) รู้ว่าผู้ใช้เห็นแท็บไหน
 * สร้าง 12/12/2569
 */
var SHEET_ID = '1XdgallcOA_lAlMei3UJ_DOza8yjYMmwI2hbs-WIIFg4';    // เบิกของ
var REG_ID = '1yZJqZWSzkHc9Fnn9eml-nsBcY-IsgGe0g8Owx3TflBU';      // ทะเบียนผู้ป่วยกลาง (อ่านอย่างเดียว)
var MED_ID = '1E_bruNoqvmB56y1LTp2HFQ3oCV68gooaPqZButB9XSs';      // ระบบยา Cup_LineUsers (อ่านอย่างเดียว)
var PROC_ID = '1vLD_AQ11twtwACCG5uL_eex49jGz1q65SrBGniJ9fWM';     // หัตถการ Web_Users (อ่านอย่างเดียว)
var PHYSIO_ID = '1B6Jp5mdbg1JWoxENrqsNjDl_GKjnwnvK9RJQzt_oYOQ';   // กายภาพ Web_Users (อ่านอย่างเดียว)
var FEED_ID = '1SkAKfXXk5qk2iPU_RDOk0_pU8aI41POtsTPFlynfmuA';     // อาหารทางสายยาง Feed_Users (อ่านอย่างเดียว)
var ADMINS = ['U18e2dcc24dac81e51c53d839726dd4d9'];                // คุณ Note
var TZ = 'Asia/Bangkok';
var CENTRAL = 'พระราม 3';
// store = ชื่อคลัง/สาขาในแท็บส่วนใหญ่; label = ชื่อสาขาในใบขอสาขา/แจ้งซ่อม/ล้างแอร์; reg = รหัสในทะเบียนกลาง
var BR = [
  { store: 'พระราม 3', label: 'พระราม 3', reg: 'RM3' },
  { store: 'Victory', label: 'อนุสาวรีย์', reg: 'VIC' },
  { store: 'ศรีนครินทร์', label: 'ศรีนครินทร์', reg: 'SRI' }
];
var STORES = BR.map(function (b) { return b.store; });
var ROLES = ['CS', 'แอดมิน'];
var USERS = 'Web_Users', AUDIT = 'Web_Log';
var T = {
  items: 'รายการของ', cats: 'หมวดสินค้า', slips: 'ใบขอสาขา', wd: 'ใบเบิก', wdl: 'รายการเบิก', rcv: 'รับเข้า',
  tr: 'ใบขอของ', trl: 'รายการขอ', adj: 'ปรับยอด', cnt: 'บันทึกนับ', multi: 'เบิกหลายคน', pts: 'ผู้ป่วย',
  chg: 'ค่าใช้จ่ายคนไข้', hosp: 'โรงพยาบาล', rep: 'แจ้งซ่อม', air: 'ล้างแอร์', cur: 'ซักผ้าม่าน', rooms: 'ห้องแอร์',
  labs: 'ราคาแล็บ', blood: 'เจาะเลือด_หัตถการ'
};
var SLIP_OPEN = ['รอเตรียม', 'รอส่วนกลาง', 'เตรียมแล้ว'];
var WD_FOR = ['คนไข้', 'พนักงาน', 'หน่วยงาน'];
var DEPTS = ['ห้องพยาบาล', 'แม่บ้าน', 'ครัว', 'สำนักงาน', 'กายภาพ', 'NA'];
var ADJ_TYPES = ['พบของเพิ่ม', 'ของเสีย/หมดอายุ', 'ของหาย', 'โอน/คืนไปคลังอื่น'];   // พบของเพิ่ม/ปรับจากการนับ = บวก อย่างอื่น = ลบ
var CHG_TYPES = ['ค่าติดตามไป รพ.', 'ค่า Lab', 'ของใช้ที่ซื้อให้คนไข้', 'ส่วนต่าง รพ./สำรองจ่าย'];
var UNITS = ['ชิ้น','ห่อ','แพ็ค','กล่อง','ขวด','กระปุก','ม้วน','คู่','ซอง','เม็ด','หลอด','ตลับ','อัน','ชุด','ผืน','ใบ','ตัว','เครื่อง','เส้น','ถุง','กระป๋อง','ด้าม','เล่ม','แผ่น','ก้อน','ลูก','คัน','ถัง','แกลลอน','รีม','ลัง','ปี๊บ'];
var OFTEN = ['ลูกค้าเบิกบ่อย', 'NA เบิกบ่อย', 'RN เบิกบ่อย'];
var FREQS = ['ทุกเดือน', 'ทุกสัปดาห์'];
var LAB_FEE = 300;
var REP_CATS = ['หลอดไฟ/ไฟฟ้า', 'เตียง/อุปกรณ์การแพทย์', 'ประตู/หน้าต่าง/กุญแจ', 'เครื่องใช้ไฟฟ้า', 'เฟอร์นิเจอร์ (เก้าอี้/โต๊ะ/ตู้)', 'อื่นๆ'];
var REP_URG = ['ปกติ', 'ด่วน', 'ด่วนมาก'];
var REP_ST = ['รอซ่อม', 'ซ่อมเสร็จ', 'ยกเลิก'];
var FMT_D = 'M/d/yyyy', FMT_DT = 'M/d/yyyy H:mm:ss';

function doGet() { return json_({ ok: true, service: 'UWC Supply API' }); }

function doPost(e) {
  try {
    var b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (b.action === 'hrJoin') return json_(hrJoin_(b));   // public form, no LINE
    if (b.action === 'hrApply') return json_(hrApply_(b));   // public job application, no LINE
    var who = verify_(b.idToken);
    if (/^hr/.test(String(b.action))) return json_(hr_(b, who));
    if (/^roster/.test(String(b.action))) return json_(roster_(b, who));
    if (/^bill(List|Mark)$/.test(String(b.action))) return json_(bill_(b, who));   // 17/12/69 รอเรียกเก็บ อยู่ในไฟล์ Billing.gs
    if (/^bd[A-Z]/.test(String(b.action))) return json_(bd_(b, who));   // 17/12/69 ร่างบิล อยู่ในไฟล์ BillDraft.gs
    if (b.action === 'finGet') return json_(fin_(who));   // 18/12/69 การเงินทุกสาขา อยู่ในไฟล์ Finance.gs
    if (b.action === 'finSlips') return json_(finSlips_(who));
    if (b.action === 'finOut') return json_(finOut_(who));
    if (b.action === 'finSlipImg') return json_(finSlipImg_(b, who));   // 21/12/69 ดูรูปสลิป (Finance.gs)
    if (b.action === 'finSlipMark') return json_(finSlipMark_(b, who));
    if (b.action === 'tabs') return json_({ ok: true, tabs: tabsOf_(who.sub) });
    if (b.action === 'core') return json_(core_(who));
    if (b.action === 'me') return json_(me_(who));
    if (b.action === 'ambNotify') return json_(ambNotify_(b, who));   // 23/12/69 AmbNotify.gs
    if (b.action === 'medFam') return json_(medFam_(b, who));   // 29/12/69 MedFam.gs ใบยอดยาให้ญาติ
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
  boot: boot_, slips: slips_, slipSet: slipSet_, slipBulk: slipBulk_,
  withdraw: withdraw_, withdrawals: withdrawals_, multi: multi_, wdInfo: function (b, u) { return wdInfo_(b, u); }, wdEdit: function (b, u) { return wdEdit_(b, u); },
  receive: receive_, receipts: receipts_,
  stock: stock_, stockAll: stockAll_, count: count_, adjust: adjust_, hist: hist_,
  transfers: transfers_, trNew: trNew_, trCancel: trCancel_, trPay: trPay_, trPhoto: trPhoto_, trRecv: trRecv_,
  charges: charges_, chgAdd: chgAdd_, chgBill: chgBill_,
  repairs: repairs_, repAdd: repAdd_, repSet: repSet_,
  airLogs: airLogs_, airAdd: airAdd_,
  report: report_, personUse: personUse_, users: users_, setUser: setUser_,
  labCheck: labCheck_, itemsAll: itemsAll_, itemSave: itemSave_, short: short_, photo: photo_
};

/* ---------------- LINE ---------------- */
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

/* ---------------- users + tab rights ---------------- */
function usersSheet_() {
  var s = ss_(), sh = s.getSheetByName(USERS);
  if (!sh) {
    sh = s.insertSheet(USERS);
    sh.appendRow(['LineUserId', 'LineName', 'ชื่อ', 'บทบาท', 'สาขา', 'สถานะ', 'ขอเมื่อ', 'อนุมัติเมื่อ', 'อนุมัติโดย', 'ดูราคา']);
    sh.setFrozenRows(1);
  }
  return sh;
}
// rows of another system's user tab: { sub: {status, role, name, branch} } (read only, cached 5 min)
function extUsers_(key, id, tab) {
  var c = cGet_('ext:' + key); if (c) return c;
  var out = {};
  try {
    var v = SpreadsheetApp.openById(id).getSheetByName(tab).getDataRange().getValues(), h = v[0].map(function (x) { return String(x).trim(); });
    var col = function (names) { for (var i = 0; i < names.length; i++) { var k = h.indexOf(names[i]); if (k >= 0) return k; } return -1; };
    var iId = col(['LineUserId']), iS = col(['สถานะ', 'Status']), iR = col(['บทบาท', 'StaffID']), iN = col(['ชื่อ', 'StaffName', 'LineName']), iB = col(['สาขา']);
    for (var i = 1; i < v.length; i++) {
      var sub = String(v[i][iId] || '').trim(); if (!sub) continue;
      out[sub] = { status: String(v[i][iS] || '').trim().toLowerCase(), role: iR >= 0 ? String(v[i][iR] || '').trim() : '',
        name: iN >= 0 ? String(v[i][iN] || '').trim() : '', branch: iB >= 0 ? String(v[i][iB] || '').trim() : '' };
    }
  } catch (e) { console.error('extUsers ' + key + ' ' + e); }
  cPut_('ext:' + key, out, 300);
  return out;
}
function ok_(x) { return !!x && x.status === 'approved'; }
function webRow_(sub) {
  usersSheet_();
  var rows = ctable_(USERS).rows;
  for (var i = 0; i < rows.length; i++) if (String(rows[i].LineUserId) === sub) return rows[i];
  return null;
}
function userOf_(sub) {
  var c = CacheService.getScriptCache(), k = 'u:' + sub, h = c.get(k);
  if (h) return JSON.parse(h);
  var r = webRow_(sub), u = null;
  if (ADMINS.indexOf(sub) >= 0) {
    u = { sub: sub, name: r ? String(r['ชื่อ'] || r.LineName || '').trim() || 'Note' : 'Note', role: 'แอดมิน', stores: STORES.slice(), status: 'approved', price: true, src: 'owner' };
  } else if (r) {
    var role = ROLES.indexOf(String(r['บทบาท']).trim()) >= 0 ? String(r['บทบาท']).trim() : 'CS';
    u = { sub: sub, name: String(r['ชื่อ'] || r.LineName || '').trim(), role: role, stores: storesOf_(r['สาขา'], role),
      status: String(r['สถานะ']).trim(), price: role === 'แอดมิน' || truthy_(r['ดูราคา']), src: 'web' };
  } else {
    var p = extUsers_('proc', PROC_ID, 'Web_Users')[sub];
    if (ok_(p) && (p.role === 'CS' || p.role === 'แอดมิน'))
      u = { sub: sub, name: p.name, role: p.role, stores: storesOf_(p.branch, p.role), status: 'approved', price: p.role === 'แอดมิน', src: 'proc' };
  }
  if (!u) return null;
  try { c.put(k, JSON.stringify(u), 120); } catch (e) {}
  return u;
}
function storesOf_(v, role) {
  var s = String(v || '').trim();
  if (role === 'แอดมิน' || s === '' || s === 'ทุกสาขา') return STORES.slice();
  var list = s.split(/\s*,\s*/).map(function (x) { return storeOf_(x); });
  var out = STORES.filter(function (x) { return list.indexOf(x) >= 0; });
  return out.length ? out : STORES.slice();
}
function storeOf_(x) { x = String(x || '').trim(); for (var i = 0; i < BR.length; i++) if (BR[i].store === x || BR[i].label === x || BR[i].reg === x) return BR[i].store; return ''; }
function labelOf_(store) { for (var i = 0; i < BR.length; i++) if (BR[i].store === store) return BR[i].label; return store; }

// which of the 5 web systems this LINE user may open (cached 10 min)
function tabsOf_(sub) {
  var c = CacheService.getScriptCache(), k = 't:' + sub, h = c.get(k);
  if (h) { var tc = JSON.parse(h); if (!('roster' in tc)) tc.roster = rosterTab_(sub, tc); if (!('bill' in tc)) tc.bill = bdOk_(sub); if (!('fin' in tc)) tc.fin = finOk_(sub); return tc; }
  var med = extUsers_('med', MED_ID, 'Cup_LineUsers')[sub], proc = extUsers_('proc', PROC_ID, 'Web_Users')[sub];
  var phy = extUsers_('physio', PHYSIO_ID, 'Web_Users')[sub], feed = extUsers_('feed', FEED_ID, 'Feed_Users')[sub];
  var sup = userOf_(sub);
  var t = { med: ok_(med), physio: ok_(phy), proc: ok_(med) || ok_(proc), supply: !!sup && sup.status === 'approved', feed: ok_(feed), hr: hrOk_(sub) };
  if (ADMINS.indexOf(sub) >= 0) Object.keys(t).forEach(function (x) { t[x] = true; });
  t.roster = rosterTab_(sub, t);
  t.bill = bdOk_(sub);   // 17/12/69 ร่างบิล (BillDraft.gs)
  t.fin = finOk_(sub);   // 18/12/69 การเงินทุกสาขา (Finance.gs)
  try { c.put(k, JSON.stringify(t), 600); } catch (e) {}
  return t;
}
function hrOk_(sub){ try { return hrAllowed_(sub); } catch (e) { return false; } }
function me_(who) {
  var u = userOf_(who.sub);
  if (!u) {
    var lock = LockService.getScriptLock(); lock.waitLock(20000);
    try {
      cDrop_('tbl:' + USERS);
      if (!webRow_(who.sub)) { usersSheet_().appendRow([who.sub, who.name, who.name, 'CS', '', 'pending', new Date(), '', '', '']); cDrop_('tbl:' + USERS); }
    } finally { lock.releaseLock(); }
    return { ok: true, status: 'pending', name: who.name, tabs: tabsOf_(who.sub) };
  }
  return { ok: true, status: u.status, name: u.name, role: u.role, stores: u.stores, price: u.price, tabs: tabsOf_(who.sub), storeAll: STORES, central: CENTRAL };
}
function needStore_(u, st) {
  if (STORES.indexOf(st) < 0) throw new Error('สาขาไม่ถูกต้อง');
  if (u.stores.indexOf(st) < 0) throw new Error('ไม่มีสิทธิ์สาขานี้');
}
function needAdmin_(u) { if (u.role !== 'แอดมิน') throw new Error('เฉพาะแอดมิน'); }
function needPrice_(u) { if (!u.price) throw new Error('เฉพาะผู้ดูราคา'); }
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
// how long a shared copy is kept (seconds). Web writes clear their own copy at once; the warm trigger refreshes every 5 min.
var KEEP_SLOW = 900, KEEP = 300;
function keepOf_(name) { return [T.items, T.cats, T.hosp, T.rooms, T.pts, USERS].indexOf(name) >= 0 ? KEEP_SLOW : KEEP; }
function ctable_(name, force) {
  var k = 'tbl:' + name, c = force ? null : cGet_(k); if (c && c.rows) return c;
  var t = table_(name), o = { h: t.h, rows: t.rows }; cPut_(k, o, keepOf_(name)); return o;
}
var STOCK_TABS = [T.rcv, T.tr, T.trl, T.wd, T.wdl, T.adj, T.cnt];
function dropCopies_(name) { cDrop_('tbl:' + name); if (STOCK_TABS.indexOf(name) >= 0) cDrop_('bal'); }
function colIdx_(t, name) { var i = t.h.indexOf(name); if (i < 0) throw new Error('ไม่พบคอลัมน์ ' + name + ' ในแท็บ ' + t.sh.getName()); return i + 1; }
function rowArray_(t, obj) { return t.h.map(function (k) { return obj.hasOwnProperty(k) ? obj[k] : ''; }); }
function needCols_(t, obj) { Object.keys(obj).forEach(function (k) { colIdx_(t, k); }); }
// append objects as rows in one write; formats = {column: numberFormat}
function appendRows_(t, objs, formats) {
  if (!objs.length) return 0;
  objs.forEach(function (o) { needCols_(t, o); });
  var row = t.sh.getLastRow() + 1, need = row + objs.length - 1;
  if (need > t.sh.getMaxRows()) t.sh.insertRowsAfter(t.sh.getMaxRows(), Math.max(50, need - t.sh.getMaxRows()));
  t.sh.getRange(row, 1, objs.length, t.h.length).setValues(objs.map(function (o) { return rowArray_(t, o); }));
  Object.keys(formats || {}).forEach(function (k) { var i = t.h.indexOf(k); if (i >= 0) t.sh.getRange(row, i + 1, objs.length, 1).setNumberFormat(formats[k]); });
  dropCopies_(t.sh.getName());
  return row;
}
function setCells_(t, rowNum, obj, formats) {
  Object.keys(obj).forEach(function (k) {
    var r = t.sh.getRange(rowNum, colIdx_(t, k));
    if (formats && formats[k]) r.setNumberFormat(formats[k]);
    r.setValue(obj[k]);
  });
  dropCopies_(t.sh.getName());
}
// fresh read of a tab for writing (with the row numbers of now)
function wtable_(name) { return table_(name); }
function findRow_(t, col, val) { for (var i = 0; i < t.rows.length; i++) if (String(t.rows[i][col]).trim() === String(val)) return t.rows[i]; return null; }
function withLock_(fn) { var l = LockService.getScriptLock(); l.waitLock(25000); try { var r = fn(); SpreadsheetApp.flush(); return r; } finally { l.releaseLock(); } }
// a write whose client id was seen before returns the saved answer (retries after a lost reply)
function once_(cid, fn) {
  cid = checkId_(cid);
  var c = CacheService.getScriptCache(), k = 'done:' + cid, h = c.get(k);
  if (h) return JSON.parse(h);
  var r = fn(cid) || {};
  try { c.put(k, JSON.stringify(r), 21600); } catch (e) {}
  return r;
}

function today_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function dayOf_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  var s = String(v || '').trim(), m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return m[3] + '-' + ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2);
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? m[0] : '';
}
function stamp_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd HH:mm');
  var d = dayOf_(v), m = String(v || '').match(/\s(\d{1,2}):(\d{2})/);
  return d ? d + (m ? ' ' + ('0' + m[1]).slice(-2) + ':' + m[2] : '') : String(v || '');
}
function dateFrom_(ymd) {
  var m = String(ymd || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) throw new Error('วันที่ไม่ถูกต้อง');
  return new Date(+m[1], +m[2] - 1, +m[3]);
}
function addDays_(ymd, n) { var d = dateFrom_(ymd); d.setDate(d.getDate() + n); return Utilities.formatDate(d, TZ, 'yyyy-MM-dd'); }
function daysBetween_(a, b) { return Math.round((dateFrom_(b) - dateFrom_(a)) / 86400000); }
function truthy_(v) { return v === true || /^(true|y|yes)$/i.test(String(v)); }
function str_(v, max) { return String(v == null ? '' : v).replace(/\u0000/g, '').trim().slice(0, max || 1000); }
function num_(v) { var n = Number(v); return isFinite(n) ? n : 0; }
function qty_(v, max) { var n = Number(v); if (!(n >= 0 && n <= (max || 100000))) throw new Error('จำนวนไม่ถูกต้อง'); return Math.round(n * 1000) / 1000; }
function newId_() { return Utilities.getUuid().replace(/-/g, '').slice(0, 8); }
function checkId_(id) { if (!/^[0-9a-f]{8}$/.test(String(id || ''))) throw new Error('รหัสรายการไม่ถูกต้อง'); return String(id); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function pick_(v, list, what) { v = String(v || '').trim(); if (list.indexOf(v) < 0) throw new Error((what || 'ค่า') + 'ไม่ถูกต้อง'); return v; }
function dayIn_(day, back, ahead) {
  day = String(day || today_());
  if (day > addDays_(today_(), ahead || 0) || day < addDays_(today_(), -(back || 7))) throw new Error('วันที่อยู่นอกช่วงที่บันทึกได้');
  return day;
}

/* ---------------- reference data ---------------- */
function itemMap_() {
  var m = {};
  ctable_(T.items).rows.forEach(function (r) {
    var id = String(r.Item_ID || '').trim(); if (!id) return;
    m[id] = { id: id, name: String(r['ชื่อของ'] || '').trim(), cat: String(r['หมวด'] || '').trim(), unit: String(r['หน่วย'] || '').trim(),
      price: num_(r['ราคาขาย']), cost: num_(r['ต้นทุน']), min: num_(r['ขั้นต่ำ']), active: truthy_(r['ใช้งาน']), often: (function (v) { return truthy_(v) || (!!v && !/^(false|no|n|0|ไม่)$/i.test(v)); })(String(r['เบิกบ่อย'] || '').trim()),
      big: String(r['หน่วยใหญ่'] || '').trim(), bigN: num_(r['จำนวนต่อหน่วยใหญ่']), sub: String(r['หน่วยย่อย'] || '').trim(), subN: num_(r['จำนวนหน่วยย่อยต่อหน่วย']),
      fill: { 'Victory': num_(r['ระดับเติม Victory']), 'ศรีนครินทร์': num_(r['ระดับเติม ศรีนครินทร์']) }, freq: String(r['ความถี่นับ'] || '').trim() };
  });
  return m;
}
function itemsOut_(u) {
  var m = itemMap_();
  return Object.keys(m).filter(function (k) { return m[k].active; }).map(function (k) {
    var x = m[k], o = { id: x.id, name: x.name, cat: x.cat, unit: x.unit, min: x.min, often: x.often, big: x.big, bigN: x.bigN, sub: x.sub, subN: x.subN };
    if (u.price) { o.price = x.price; o.cost = x.cost; }
    return o;
  }).sort(function (a, b) { return a.name < b.name ? -1 : 1; });
}
// shared patient list: central registry (ชื่อในแอปสาขา) + finer Zone/room from the supply ผู้ป่วย tab
function patients_(store) {
  var key = 'pts:' + store, c = cGet_(key); if (c) return c;
  var br = BR.filter(function (b) { return b.store === store; })[0], local = {}, out = [];
  try {
    ctable_(T.pts).rows.forEach(function (r) {
      if (String(r['สาขา']).trim() !== store) return;
      local[String(r['ชื่อคนไข้'] || '').trim()] = { zone: String(r['Zone'] || '').trim(), room: String(r['เลขห้อง'] || '').trim(), active: r['Active'] === '' ? true : truthy_(r['Active']) };
    });
  } catch (e) { console.error('ผู้ป่วย ' + e); }
  try {
    var reg = table_('Residents', SpreadsheetApp.openById(REG_ID)).rows;
    reg.forEach(function (r) {
      if (String(r.Branch).trim() !== br.reg || String(r.Status).trim() !== 'Active') return;
      var name = String(r['ชื่อในแอปสาขา'] || '').trim() || String(r['ชื่อ-สกุล'] || '').trim(); if (!name) return;
      var l = local[name] || {};
      out.push({ name: name, uwc: String(r.ResidentID || '').trim(), zone: l.zone || String(r.Zone || '').trim(), room: l.room || String(r['ห้อง/เตียง'] || '').trim() });
    });
  } catch (e) { console.error('ทะเบียนกลาง ' + e); }
  if (!out.length) Object.keys(local).forEach(function (n) { if (n && local[n].active) out.push({ name: n, uwc: '', zone: local[n].zone, room: local[n].room }); });
  out.sort(function (a, b) { return a.zone === b.zone ? (a.name < b.name ? -1 : 1) : (a.zone < b.zone ? -1 : 1); });
  cPut_(key, out, KEEP_SLOW);
  return out;
}
/* 24/12/69 ชื่อที่ใช้อยู่ของคนไข้คนนี้ (รหัส UWC เดียวกัน) · ชื่อเก่า/สะกดต่างในใบเก่ารวมเป็นคนเดียว · ไม่รู้รหัส = ชื่อเดิม · ชีตยังเก็บชื่อที่เขียนไว้เหมือนเดิม */
var CN_ = {};
function cn_(store, name) {
  name = String(name == null ? '' : name).trim(); var id = name && uwcId_(store, name); if (!id) return name;
  var m = CN_[store]; if (!m) { m = CN_[store] = {}; patients_(store).forEach(function (p) { var i = uwcId_(store, p.name) || p.uwc; if (i) m[i] = p.name; }); }
  return m[id] || name;
}
function checkPatient_(store, name) {
  name = cn_(store, str_(name, 200));
  var ok = patients_(store).some(function (p) { return p.name === name; });
  if (!ok) throw new Error('ไม่พบชื่อคนไข้ในสาขานี้');
  return name;
}

/* ---------------- boot ---------------- */
function boot_(b, u) {
  var cats = [];
  try { var ct = ctable_(T.cats); cats = ct.rows.map(function (r) { return String(r[ct.h[0]] || '').trim(); }).filter(String); } catch (e) {}
  var hosp = [];
  try { var ht = ctable_(T.hosp); hosp = ht.rows.map(function (r) { return String(r[ht.h[0]] || '').trim(); }).filter(String); } catch (e) {}
  var pts = {}; u.stores.forEach(function (s) { pts[s] = patients_(s); });
  return { today: today_(), items: itemsOut_(u), cats: cats, hospitals: hosp, patients: pts, depts: DEPTS, wdFor: WD_FOR, adjTypes: ADJ_TYPES,
    chgTypes: CHG_TYPES, repCats: REP_CATS, repUrg: REP_URG, labels: BR, labs: u.price ? labsOut_() : [], units: UNITS, oftens: OFTEN, freqs: FREQS };
}

/* ---------------- ใบขอจากแอปสาขา ---------------- */
function slipOut_(r) {
  return { id: String(r.ID || '').trim(), store: storeOf_(r['สาขา']), patient: cn_(storeOf_(r['สาขา']), r['ผู้ป่วย']), zone: String(r['Zone'] || ''), text: String(r['รายการขอ'] || ''),
    at: stamp_(r['เวลาขอ']), status: String(r['สถานะ'] || '').trim(), waitAt: stamp_(r['เวลารอส่วนกลาง']), prepAt: stamp_(r['เวลาเตรียมเสร็จ']),
    prep: String(r['ผู้เตรียม'] || ''), recvAt: stamp_(r['เวลารับของ']), recv: String(r['รายการที่รับ'] || ''), note: String(r['หมายเหตุ'] || '') };
}
function slips_(b, u) {
  var from = addDays_(today_(), -(Math.min(num_(b.days) || 3, 31)));
  var rows = ctable_(T.slips).rows.map(slipOut_).filter(function (s) {
    if (u.stores.indexOf(s.store) < 0) return false;
    return SLIP_OPEN.indexOf(s.status) >= 0 || s.at.slice(0, 10) >= from;
  });
  rows.sort(function (a, c) { return a.at < c.at ? 1 : -1; });
  return { slips: rows };
}
// prep = เตรียมแล้ว, wait = รอส่วนกลาง, close = CS ปิดใบเอง (รับของแล้ว), cancel = ยกเลิก
// เหมือนกด AppSheet: srTick ตัดสต็อกเมื่อมีผู้เตรียมหรือหมายเหตุ "CS ปิดใบเอง"; supplySync ปิดใบของญาติเมื่อเตรียมแล้ว
function slipSet_(b, u) {
  var id = checkId_(b.id), act = pick_(b.act, ['prep', 'wait', 'close', 'cancel', 'reopen'], 'คำสั่ง');
  return withLock_(function () {
    var t = wtable_(T.slips), r = findRow_(t, 'ID', id); if (!r) throw new Error('ไม่พบใบขอ');
    var s = slipOut_(r); needStore_(u, s.store);
    if (act === 'reopen') { if (s.status !== 'ยกเลิก') throw new Error('เปิดใหม่ได้เฉพาะใบที่ยกเลิก'); }
    else if (s.status === 'รับของแล้ว' || s.status === 'ยกเลิก') throw new Error('ใบนี้ปิดแล้ว');
    var now = new Date(), o = {}, f = {};
    if (act === 'prep') { o['สถานะ'] = 'เตรียมแล้ว'; o['เวลาเตรียมเสร็จ'] = now; o['ผู้เตรียม'] = u.name; f['เวลาเตรียมเสร็จ'] = FMT_DT; }
    if (act === 'wait') { o['สถานะ'] = 'รอส่วนกลาง'; o['เวลารอส่วนกลาง'] = now; f['เวลารอส่วนกลาง'] = FMT_DT; }
    if (act === 'close') {
      o['สถานะ'] = 'รับของแล้ว'; o['เวลารับของ'] = now; f['เวลารับของ'] = FMT_DT;
      if (!s.prep) o['ผู้เตรียม'] = u.name;
      o['หมายเหตุ'] = (s.note ? s.note + ' | ' : '') + 'CS ปิดใบเอง (เว็บ) ' + u.name;
    }
    if (act === 'cancel') { o['สถานะ'] = 'ยกเลิก'; o['หมายเหตุ'] = (s.note ? s.note + ' | ' : '') + 'ยกเลิกโดย ' + u.name + (b.reason ? ': ' + str_(b.reason, 200) : ''); }
    if (act === 'reopen') { o['สถานะ'] = 'รอเตรียม'; }
    setCells_(t, r._row, o, f);
    audit_(u, 'slip:' + act, id, s.store + ' ' + s.patient);
    var t2 = table_(T.slips); return { slip: slipOut_(findRow_(t2, 'ID', id)) };
  });
}

// ปิด/ยกเลิกหลายใบทีเดียว (ใบค้างเกิน 7 วัน, Note 18 ธ.ค.) — ผลเหมือน slipSet close/cancel ทีละใบ
// close: srTick ตัดสต็อกเพราะมีผู้เตรียม + หมายเหตุ "CS ปิดใบเอง"; ใบญาติไม่ตัดสต็อกเหมือนเดิม
function slipBulk_(b, u) {
  var act = pick_(b.act, ['close', 'cancel'], 'คำสั่ง');
  var ids = (b.ids || []).map(function (x) { return checkId_(x); });
  if (!ids.length || ids.length > 300) throw new Error('เลือก 1 ถึง 300 ใบ');
  var why = b.reason ? ': ' + str_(b.reason, 200) : '';
  return withLock_(function () {
    var t = wtable_(T.slips), by = {}, now = new Date(), n = 0, skip = 0, out = [], stores = {};
    t.rows.forEach(function (r) { by[String(r.ID || '').trim()] = r; });
    var cSt = colIdx_(t, 'สถานะ'), cNote = colIdx_(t, 'หมายเหตุ'), cPrep = colIdx_(t, 'ผู้เตรียม'), cRecv = colIdx_(t, 'เวลารับของ');
    ids.forEach(function (id) {
      var r = by[id]; if (!r) { skip++; return; }
      var s = slipOut_(r); needStore_(u, s.store);
      if (SLIP_OPEN.indexOf(s.status) < 0) { skip++; return; }
      var sh = t.sh, row = r._row;
      if (act === 'close') {
        sh.getRange(row, cSt).setValue('รับของแล้ว');
        sh.getRange(row, cRecv).setNumberFormat(FMT_DT).setValue(now);
        if (!s.prep) sh.getRange(row, cPrep).setValue(u.name);
        sh.getRange(row, cNote).setValue((s.note ? s.note + ' | ' : '') + 'CS ปิดใบเอง (เว็บ ปิดหลายใบ) ' + u.name);
      } else {
        sh.getRange(row, cSt).setValue('ยกเลิก');
        sh.getRange(row, cNote).setValue((s.note ? s.note + ' | ' : '') + 'ยกเลิกโดย ' + u.name + why);
      }
      n++; stores[s.store] = 1; out.push(id);
    });
    dropCopies_(t.sh.getName());
    audit_(u, 'slip:bulk-' + act, String(n) + ' ใบ', Object.keys(stores).join(',') + ' ' + out.join(','));
    SpreadsheetApp.flush();
    var t2 = table_(T.slips), set = {}; out.forEach(function (id) { set[id] = 1; });
    return { n: n, skip: skip, slips: t2.rows.filter(function (r) { return set[String(r.ID || '').trim()]; }).map(slipOut_) };
  });
}

/* ---------------- เบิกของ ---------------- */
function withdraw_(b, u) {
  var store = String(b.store || ''); needStore_(u, store);
  var to = pick_(b.to, WD_FOR, 'เบิกให้');
  var patient = to === 'คนไข้' ? checkPatient_(store, b.patient) : '';
  var staff = to === 'พนักงาน' ? str_(b.staff, 100) : '';
  var dept = to === 'หน่วยงาน' ? pick_(b.dept, DEPTS, 'หน่วยงาน') : '';
  if (to === 'พนักงาน' && !staff) throw new Error('ใส่ชื่อพนักงาน');
  var im = itemMap_(), lines = (b.lines || []).map(function (x) {
    var it = im[String(x.item || '')]; if (!it || !it.active) throw new Error('ไม่พบรายการของ');
    var q = qty_(x.qty), s = qty_(x.sub || 0);
    if (!(q > 0 || s > 0)) throw new Error('ใส่จำนวนของ ' + it.name);
    if (s > 0 && !(it.subN > 0)) throw new Error(it.name + ' ไม่มีหน่วยย่อย');
    return { it: it, q: q, s: s };
  });
  if (!lines.length || lines.length > 40) throw new Error('ใส่รายการของ 1 ถึง 40 รายการ');
  return once_(b.cid, function (cid) {
    return withLock_(function () {
      var wt = wtable_(T.wd);
      if (findRow_(wt, 'Withdraw_ID', cid)) return { id: cid, again: true };
      appendRows_(wt, [{ Withdraw_ID: cid, 'วันเวลาเบิก': new Date(), 'คลัง': store, 'เบิกให้': to, 'ผู้ป่วย': patient, 'พนักงานผู้ใช้': staff, 'หน่วยงาน': dept,
        'ผู้หยิบของ': str_(b.picker, 100) || u.name, 'หมายเหตุ': str_(b.note, 500), 'ผู้รับของ': str_(b.receiver, 100), 'บันทึกโดย': 'เว็บ: ' + u.name }], { 'วันเวลาเบิก': FMT_DT });
      var lt = wtable_(T.wdl);
      appendRows_(lt, lines.map(function (x) {
        var o = { Line_ID: newId_(), Withdraw_ID: cid, 'หมวดของ': x.it.cat, Item_ID: x.it.id, 'จำนวน': x.q, 'ราคาต่อหน่วย': x.it.price || '' };
        if (x.s > 0) o['จำนวนหน่วยย่อย'] = x.s;
        return o;
      }));
      audit_(u, 'withdraw', cid, store + ' ' + to + ' ' + (patient || staff || dept) + ' ' + lines.length + ' รายการ');
      return { id: cid };
    });
  });
}
function withdrawals_(b, u) {
  var store = String(b.store || ''); needStore_(u, store);
  var from = addDays_(today_(), -(Math.min(num_(b.days) || 2, 120))), im = itemMap_(), head = {}, out = [];
  ctable_(T.wd).rows.forEach(function (r) {
    if (String(r['คลัง']).trim() !== store) return;
    var at = stamp_(r['วันเวลาเบิก']); if (at.slice(0, 10) < from) return;
    var o = { id: String(r.Withdraw_ID).trim(), at: at, to: String(r['เบิกให้'] || ''), patient: String(r['ผู้ป่วย'] || ''), staff: String(r['พนักงานผู้ใช้'] || ''),
      dept: String(r['หน่วยงาน'] || ''), picker: String(r['ผู้หยิบของ'] || ''), receiver: String(r['ผู้รับของ'] || ''), note: String(r['หมายเหตุ'] || ''), by: String(r['บันทึกโดย'] || ''), lines: [] };
    head[o.id] = o; out.push(o);
  });
  ctable_(T.wdl).rows.forEach(function (r) {
    var h = head[String(r.Withdraw_ID).trim()]; if (!h) return;
    var it = im[String(r.Item_ID).trim()] || {}, l = { item: String(r.Item_ID), name: it.name || String(r.Item_ID), unit: it.unit || '', qty: num_(r['จำนวน']), sub: num_(r['จำนวนหน่วยย่อย']), subUnit: it.sub || '', subN: it.subN || 0 };
    if (u.price) l.price = num_(r['ราคาต่อหน่วย']);
    h.lines.push(l);
  });
  out.sort(function (a, c) { return a.at < c.at ? 1 : -1; });
  return { list: wdMark_(out, im, u) };   // 25/12/69 ป้าย แก้แล้ว/ยกเลิกแล้ว (WdEdit.gs)
}
// เบิกของชิ้นเดียวให้หลายคน: เขียนแถวเดียวในแท็บ เบิกหลายคน แล้วสคริปต์ mwRun สร้างใบเบิกให้
function multi_(b, u) {
  var store = String(b.store || ''); needStore_(u, store);
  var it = itemMap_()[String(b.item || '')]; if (!it || !it.active) throw new Error('ไม่พบรายการของ');
  var q = qty_(b.qty); if (!(q > 0)) throw new Error('ใส่จำนวนต่อคน');
  var names = (b.patients || []).map(function (n) { return checkPatient_(store, n); });
  if (!names.length || names.length > 80) throw new Error('เลือกคนไข้อย่างน้อย 1 คน');
  return once_(b.cid, function (cid) {
    return withLock_(function () {
      var t = wtable_(T.multi);
      if (findRow_(t, 'ID', cid)) return { id: cid, again: true };
      appendRows_(t, [{ ID: cid, 'วันเวลา': new Date(), 'คลัง': store, Zone: str_(b.zone, 50), Item_ID: it.id, 'จำนวนต่อคน': q, 'ผู้ป่วย': names.join(' , '),
        'ผู้หยิบของ': str_(b.picker, 100) || u.name, 'ผู้รับของ': str_(b.receiver, 100), 'หมายเหตุ': str_(b.note, 500), 'บันทึกโดย': 'เว็บ: ' + u.name }], { 'วันเวลา': FMT_DT });
      audit_(u, 'multi', cid, store + ' ' + it.name + ' x' + q + ' ' + names.length + ' คน');
      return { id: cid };
    });
  });
}

/* ---------------- รับของเข้าคลัง ---------------- */
function receive_(b, u) {
  var store = String(b.store || ''); needStore_(u, store);
  var it = itemMap_()[String(b.item || '')]; if (!it) throw new Error('ไม่พบรายการของ');
  var q = qty_(b.qty), big = qty_(b.big || 0);
  if (!(q > 0 || big > 0)) throw new Error('ใส่จำนวนที่รับ');
  if (big > 0 && !(it.bigN > 0)) throw new Error(it.name + ' ไม่มีหน่วยใหญ่');
  var day = dayIn_(b.day, 31), exp = '';
  if (b.exp) { exp = dateFrom_(String(b.exp)); }
  var cost = b.cost === '' || b.cost == null ? '' : qty_(b.cost, 1000000);
  return once_(b.cid, function (cid) {
    return withLock_(function () {
      var t = wtable_(T.rcv);
      if (findRow_(t, 'Receive_ID', cid)) return { id: cid, again: true };
      var o = { Receive_ID: cid, 'วันที่รับ': dateFrom_(day), 'คลัง': store, Item_ID: it.id, 'จำนวน': q || '', 'ต้นทุนต่อหน่วย': cost,
        'ผู้รับของ': str_(b.receiver, 100) || u.name, 'หมายเหตุ': str_((b.note || '') + ' (เว็บ ' + u.name + ')', 500), 'จำนวนหน่วยใหญ่': big || '', 'เลขล็อต': str_(b.lot, 50) };
      var f = { 'วันที่รับ': FMT_D };
      if (exp) { o['วันหมดอายุ'] = exp; f['วันหมดอายุ'] = FMT_D; }
      appendRows_(t, [o], f);
      audit_(u, 'receive', cid, store + ' ' + it.name + ' ' + q + (big ? ' +' + big + it.big : ''));
      return { id: cid };
    });
  });
}
function receipts_(b, u) {
  var store = String(b.store || ''); needStore_(u, store);
  var from = addDays_(today_(), -(Math.min(num_(b.days) || 15, 90))), im = itemMap_();
  var out = ctable_(T.rcv).rows.filter(function (r) { return String(r['คลัง']).trim() === store && dayOf_(r['วันที่รับ']) >= from; }).map(function (r) {
    var it = im[String(r.Item_ID).trim()] || {}, o = { id: String(r.Receive_ID), day: dayOf_(r['วันที่รับ']), item: String(r.Item_ID), name: it.name || String(r.Item_ID), unit: it.unit || '',
      qty: num_(r['จำนวน']), big: num_(r['จำนวนหน่วยใหญ่']), bigUnit: it.big || '', exp: dayOf_(r['วันหมดอายุ']), lot: String(r['เลขล็อต'] || ''), by: String(r['ผู้รับของ'] || ''), note: String(r['หมายเหตุ'] || '') };
    if (u.price) o.cost = num_(r['ต้นทุนต่อหน่วย']);
    return o;
  });
  out.sort(function (a, c) { return a.day < c.day ? 1 : -1; });
  return { list: out };
}

/* ---------------- ยอดคงเหลือ (สูตรเดียวกับ DoctorSummary stkBalances_) ---------------- */
function balances_(force) {
  var c = force ? null : cGet_('bal'); if (c) return c;
  var im = itemMap_(), bal = {}; STORES.forEach(function (s) { bal[s] = {}; });
  var add = function (st, id, q) { st = storeOf_(st); id = String(id || '').trim(); if (!st || !id || !q) return; bal[st][id] = (bal[st][id] || 0) + q; };
  ctable_(T.rcv).rows.forEach(function (r) {
    var it = im[String(r.Item_ID).trim()] || {};
    add(r['คลัง'], r.Item_ID, num_(r['จำนวน']) + num_(r['จำนวนหน่วยใหญ่']) * (it.bigN || 0));
  });
  var tr = {}; ctable_(T.tr).rows.forEach(function (r) { tr[String(r.Transfer_ID).trim()] = r; });
  ctable_(T.trl).rows.forEach(function (r) {
    var h = tr[String(r.Transfer_ID).trim()]; if (!h) return;
    var paid = String(h['สถานะ']).trim() === 'จ่ายแล้ว' ? (r['จำนวนจ่าย'] === '' ? num_(r['จำนวนขอ']) : num_(r['จำนวนจ่าย'])) : 0;
    var recv = String(h['สถานะรับ']).trim() === 'ได้ไม่ครบ' && r['จำนวนที่ได้รับ'] !== '' ? num_(r['จำนวนที่ได้รับ']) : paid;
    var dst = storeOf_(h['สาขาที่ขอ']);
    if (!recv || !dst || dst === CENTRAL) return;
    add(CENTRAL, r.Item_ID, -recv); add(dst, r.Item_ID, recv);
  });
  var wd = {}; ctable_(T.wd).rows.forEach(function (r) { wd[String(r.Withdraw_ID).trim()] = r['คลัง']; });
  ctable_(T.wdl).rows.forEach(function (r) {
    var st = wd[String(r.Withdraw_ID).trim()]; if (!st) return;
    var it = im[String(r.Item_ID).trim()] || {};
    add(st, r.Item_ID, -(num_(r['จำนวน']) + (it.subN > 0 ? num_(r['จำนวนหน่วยย่อย']) / it.subN : 0)));
  });
  ctable_(T.adj).rows.forEach(function (r) {
    var ty = String(r['ประเภท']).trim(), q = num_(r['จำนวน']);
    add(r['คลัง'], r.Item_ID, (ty === 'พบของเพิ่ม' || ty === 'ปรับจากการนับ') ? q : -q);
    if (ty === 'โอน/คืนไปคลังอื่น') add(r['คลังปลายทาง'], r.Item_ID, q);
  });
  STORES.forEach(function (s) { Object.keys(bal[s]).forEach(function (k) { bal[s][k] = Math.round(bal[s][k] * 100) / 100; }); });
  cPut_('bal', bal, 300);
  return bal;
}
function freqDays_(f) {
  f = String(f || '');
  if (/2\s*สัปดาห์/.test(f)) return 14; if (/สัปดาห์/.test(f)) return 7;
  if (/3\s*เดือน/.test(f)) return 90; if (/6\s*เดือน/.test(f)) return 180; if (/เดือน/.test(f)) return 30; if (/วัน/.test(f)) return 1;
  return 30;
}
function stock_(b, u) {
  var store = String(b.store || ''); needStore_(u, store);
  var im = itemMap_(), bal = balances_()[store] || {}, today = today_(), soon = addDays_(today, 60);
  var lastCount = {};
  ctable_(T.cnt).rows.forEach(function (r) {
    if (storeOf_(r['คลัง']) !== store) return;
    var id = String(r.Item_ID).trim(), d = dayOf_(r['วันที่']); if (d && (!lastCount[id] || d > lastCount[id])) lastCount[id] = d;
  });
  var exp = [];
  ctable_(T.rcv).rows.forEach(function (r) {
    if (storeOf_(r['คลัง']) !== store || truthy_(r['ล็อตหมดแล้ว'])) return;
    var e = dayOf_(r['วันหมดอายุ']); if (!e || e > soon) return;
    var it = im[String(r.Item_ID).trim()]; if (!it || !it.active || !((bal[it.id] || 0) > 0)) return;
    exp.push({ item: it.id, name: it.name, exp: e, lot: String(r['เลขล็อต'] || ''), days: daysBetween_(today, e) });
  });
  exp.sort(function (a, c) { return a.exp < c.exp ? -1 : 1; });
  var rows = Object.keys(im).filter(function (k) { return im[k].active || bal[k]; }).map(function (k) {
    var it = im[k], q = bal[k] || 0, last = lastCount[k] || '';
    var o = { id: k, name: it.name, cat: it.cat, unit: it.unit, qty: q, min: it.min, low: it.min > 0 && q <= it.min, last: last,
      due: !last || daysBetween_(last, today) >= freqDays_(it.freq), big: it.big, bigN: it.bigN, sub: it.sub, subN: it.subN };
    if (store !== CENTRAL) o.fill = it.fill[store] || 0;
    if (u.price) o.value = Math.round(q * (it.cost || it.price) * 100) / 100;
    return o;
  }).sort(function (a, c) { return a.cat === c.cat ? (a.name < c.name ? -1 : 1) : (a.cat < c.cat ? -1 : 1); });
  return { store: store, rows: rows, expiring: exp };
}
// คงเหลือทุกคลัง (เหมือนวิว "สต็อกคงเหลือ (ตาราง)" ในแอปเดิม): ทุกคนที่อนุมัติแล้วดูได้ ไม่มีราคา
function stockAll_(b, u) {
  var im = itemMap_(), bal = balances_();
  var rows = Object.keys(im).filter(function (k) { return im[k].active || STORES.some(function (s) { return bal[s][k]; }); }).map(function (k) {
    var it = im[k], q = {};
    STORES.forEach(function (s) { q[s] = bal[s][k] || 0; });
    return { id: k, name: it.name, cat: it.cat, unit: it.unit, min: it.min, q: q };
  }).sort(function (a, c) { return a.cat === c.cat ? (a.name < c.name ? -1 : 1) : (a.cat < c.cat ? -1 : 1); });
  return { stores: STORES, central: CENTRAL, rows: rows };
}
// เหตุผลที่ยอดนับไม่ตรง (หน้า ⚖️ ปรับยอดของ 26/12/2569) เก็บแยกแท็บ ไม่แตะคอลัมน์ในแท็บ บันทึกนับ ที่แอปเดิมใช้อยู่
var CNT_WHY = 'Web_เหตุผลนับ', CNT_REASONS = ['เบิกแล้วไม่ได้ลง', 'รับเข้าไม่ได้ลง', 'เสีย / หมดอายุ', 'หาย', 'ไม่ทราบ'];
function cntWhyTab_() {
  var s = ss_(), sh = s.getSheetByName(CNT_WHY);
  if (!sh) { sh = s.insertSheet(CNT_WHY); sh.appendRow(['Count_ID', 'เวลา', 'คลัง', 'Item_ID', 'เหตุผล', 'ผู้นับ']); sh.setFrozenRows(1); sh.getRange('A:A').setNumberFormat('@'); }
  return table_(CNT_WHY);
}
function cntWhy_() { var m = {}; if (ss_().getSheetByName(CNT_WHY)) ctable_(CNT_WHY).rows.forEach(function (r) { m[String(r.Count_ID).trim()] = String(r['เหตุผล'] || ''); }); return m; }
// นับสต็อก: เขียนแถวในบันทึกนับ (สถานะว่าง) แล้ว stockTick ใน DoctorSummary ปรับยอดให้ภายในนาที
function count_(b, u) {
  var store = String(b.store || ''); needStore_(u, store);
  var im = itemMap_(), day = dayIn_(b.day, 3);
  var lines = (b.lines || []).map(function (x) {
    var it = im[String(x.item || '')]; if (!it) throw new Error('ไม่พบรายการของ');
    var q = x.qty === '' || x.qty == null ? '' : qty_(x.qty), big = x.big === '' || x.big == null ? '' : qty_(x.big), sub = x.sub === '' || x.sub == null ? '' : qty_(x.sub);
    if (q === '' && big === '' && sub === '') throw new Error('ใส่จำนวนที่นับของ ' + it.name);
    if (big !== '' && !(it.bigN > 0)) throw new Error(it.name + ' ไม่มีหน่วยใหญ่');
    if (sub !== '' && !(it.subN > 0)) throw new Error(it.name + ' ไม่มีหน่วยย่อย');
    return { it: it, q: q, big: big, sub: sub, why: x.reason ? pick_(x.reason, CNT_REASONS, 'เหตุผล') : '' };
  });
  if (!lines.length || lines.length > 300) throw new Error('ใส่รายการนับ');
  return once_(b.cid, function (cid) {
    return withLock_(function () {
      var t = wtable_(T.cnt), d = dateFrom_(day), why = [];
      if (findRow_(t, 'Count_ID', cid)) return { id: cid, n: lines.length, again: true };
      lines.forEach(function (x, i) { x.id = i === 0 ? cid : newId_(); if (x.why) why.push({ Count_ID: x.id, 'เวลา': new Date(), 'คลัง': store, Item_ID: x.it.id, 'เหตุผล': x.why, 'ผู้นับ': u.name }); });
      if (why.length) appendRows_(cntWhyTab_(), why, { 'เวลา': 'yyyy-mm-dd hh:mm' });
      appendRows_(t, lines.map(function (x) {
        var o = { Count_ID: x.id, 'วันที่': d, 'คลัง': store, Item_ID: x.it.id, 'นับได้': x.q, 'นับหน่วยใหญ่': x.big, 'ผู้นับ': u.name };
        if (t.h.indexOf('นับหน่วยย่อย') >= 0) o['นับหน่วยย่อย'] = x.sub;
        return o;
      }), { 'วันที่': FMT_D });
      audit_(u, 'count', cid, store + ' ' + lines.length + ' รายการ');
      return { id: cid, n: lines.length };
    });
  });
}
function adjust_(b, u) {
  var store = String(b.store || ''); needStore_(u, store);
  var it = itemMap_()[String(b.item || '')]; if (!it) throw new Error('ไม่พบรายการของ');
  var ty = pick_(b.type, ADJ_TYPES, 'ประเภท'), q = qty_(b.qty); if (!(q > 0)) throw new Error('ใส่จำนวน');
  var dst = '';
  if (ty === 'โอน/คืนไปคลังอื่น') { dst = String(b.dest || ''); if (STORES.indexOf(dst) < 0 || dst === store) throw new Error('เลือกคลังปลายทาง'); }
  var note = str_(b.note, 300); if (!note) throw new Error('ใส่เหตุผล');
  return once_(b.cid, function (cid) {
    return withLock_(function () {
      var t = wtable_(T.adj);
      if (findRow_(t, 'Adj_ID', cid)) return { id: cid, again: true };
      appendRows_(t, [{ Adj_ID: cid, 'วันที่': dateFrom_(today_()), 'คลัง': store, Item_ID: it.id, 'ประเภท': ty, 'จำนวน': q, 'คลังปลายทาง': dst, 'หมายเหตุ': note, 'ผู้บันทึก': 'เว็บ: ' + u.name }], { 'วันที่': FMT_D });
      audit_(u, 'adjust', cid, store + ' ' + it.name + ' ' + ty + ' ' + q);
      return { id: cid };
    });
  });
}

/* ประวัติการนับสต็อก (บันทึกนับ) และ ปรับยอด/โอน/คืน (ปรับยอด) ของคลังนี้ เหมือนเมนู "บันทึกนับสต็อก" และ "ปรับยอด / โอน / คืนของ" ในแอป (15/12/2569)
   kind = 'count' | 'adj' · days 30 / 90 / 365 · โอนจากคลังอื่นเข้ามาคลังนี้แสดงด้วย (in: true) */
function hist_(b, u) {
  var store = String(b.store || ''); needStore_(u, store);
  var kind = b.kind === 'adj' ? 'adj' : 'count', days = [30, 90, 365].indexOf(num_(b.days)) >= 0 ? num_(b.days) : 30;
  var from = addDays_(today_(), -days), im = itemMap_(), out = [];
  if (kind === 'count') {
    var why = cntWhy_();
    ctable_(T.cnt).rows.forEach(function (r) {
      if (storeOf_(r['คลัง']) !== store) return;
      var d = dayOf_(r['วันที่']); if (!d || d < from) return;
      var it = im[String(r.Item_ID).trim()] || {};
      out.push({ id: String(r.Count_ID), day: d, item: String(r.Item_ID), name: it.name || String(r.Item_ID), unit: it.unit || '',
        qty: r['นับได้'] === '' ? '' : num_(r['นับได้']), big: r['นับหน่วยใหญ่'] === '' ? '' : num_(r['นับหน่วยใหญ่']), bigUnit: it.big || '',
        sub: r['นับหน่วยย่อย'] === '' || r['นับหน่วยย่อย'] == null ? '' : num_(r['นับหน่วยย่อย']), subUnit: it.sub || '',
        sys: r['ยอดในระบบ'] === '' ? '' : num_(r['ยอดในระบบ']), diff: r['ส่วนต่าง'] === '' ? '' : num_(r['ส่วนต่าง']),
        status: String(r['สถานะ'] || '').trim(), by: String(r['ผู้นับ'] || ''), reason: why[String(r.Count_ID).trim()] || '' });
    });
  } else {
    ctable_(T.adj).rows.forEach(function (r) {
      var st = storeOf_(r['คลัง']), dst = storeOf_(r['คลังปลายทาง']);
      if (st !== store && dst !== store) return;
      var d = dayOf_(r['วันที่']); if (!d || d < from) return;
      var it = im[String(r.Item_ID).trim()] || {}, ty = String(r['ประเภท'] || '').trim(), q = num_(r['จำนวน']);
      var inc = st === store ? ((ty === 'พบของเพิ่ม' || ty === 'ปรับจากการนับ') ? q : -q) : q;
      out.push({ id: String(r.Adj_ID), day: d, item: String(r.Item_ID), name: it.name || String(r.Item_ID), unit: it.unit || '',
        type: ty, qty: q, change: Math.round(inc * 100) / 100, store: st, dest: dst, in: st !== store,
        note: String(r['หมายเหตุ'] || ''), by: String(r['ผู้บันทึก'] || '') });
    });
  }
  out.sort(function (a, c) { return a.day === c.day ? (a.id < c.id ? 1 : -1) : (a.day < c.day ? 1 : -1); });
  return { kind: kind, days: days, store: store, list: out.slice(0, 3000), more: out.length > 3000 };
}

/* ---------------- ใบขอของจากส่วนกลาง (พระราม 3 -> สาขา) ---------------- */
function trOut_(h, lines, im, u) {
  return { id: String(h.Transfer_ID), day: dayOf_(h['วันที่ขอ']), store: storeOf_(h['สาขาที่ขอ']), by: String(h['ผู้ขอ'] || ''), status: String(h['สถานะ'] || '').trim(),
    payBy: String(h['ผู้จ่าย'] || ''), payDay: dayOf_(h['วันที่จ่าย']), note: String(h['หมายเหตุ'] || ''), recv: String(h['สถานะรับ'] || '').trim(),
    recvBy: String(h['ผู้รับของ'] || ''), recvDay: dayOf_(h['วันที่รับ']), recvNote: String(h['หมายเหตุการรับ'] || ''), auto: truthy_(h['เติมอัตโนมัติ']), photo: String(h['รูปของที่จ่าย'] || ''),
    lines: (lines || []).map(function (r) {
      var it = im[String(r.Item_ID).trim()] || {};
      return { line: String(r.Line_ID), item: String(r.Item_ID), name: it.name || String(r.Item_ID), unit: it.unit || '', ask: num_(r['จำนวนขอ']),
        paid: r['จำนวนจ่าย'] === '' ? '' : num_(r['จำนวนจ่าย']), got: r['จำนวนที่ได้รับ'] === '' ? '' : num_(r['จำนวนที่ได้รับ']) };
    }) };
}
function transfers_(b, u) {
  var from = addDays_(today_(), -(Math.min(num_(b.days) || 14, 90))), im = itemMap_(), heads = [], lines = {};
  ctable_(T.trl).rows.forEach(function (r) { var k = String(r.Transfer_ID).trim(); (lines[k] = lines[k] || []).push(r); });
  ctable_(T.tr).rows.forEach(function (h) {
    var o = trOut_(h, lines[String(h.Transfer_ID).trim()], im, u);
    var mine = u.stores.indexOf(o.store) >= 0 || u.stores.indexOf(CENTRAL) >= 0;
    var open = o.status !== 'ยกเลิก' && (o.status !== 'จ่ายแล้ว' || !o.recv);   // ใบยกเลิกหายจากรายการเมื่อพ้นช่วงวัน
    if (mine && (open || o.day >= from)) heads.push(o);
  });
  heads.sort(function (a, c) { return a.day < c.day ? 1 : -1; });
  return { list: heads };
}
function trNew_(b, u) {
  var store = String(b.store || ''); needStore_(u, store);
  if (store === CENTRAL) throw new Error('พระราม 3 เป็นคลังส่วนกลาง');
  var im = itemMap_(), lines = (b.lines || []).map(function (x) {
    var it = im[String(x.item || '')]; if (!it || !it.active) throw new Error('ไม่พบรายการของ');
    var q = qty_(x.qty); if (!(q > 0)) throw new Error('ใส่จำนวนของ ' + it.name);
    return { it: it, q: q };
  });
  if (!lines.length || lines.length > 80) throw new Error('ใส่รายการของ');
  return once_(b.cid, function (cid) {
    return withLock_(function () {
      var t = wtable_(T.tr);
      if (findRow_(t, 'Transfer_ID', cid)) return { id: cid, again: true };
      appendRows_(t, [{ Transfer_ID: cid, 'วันที่ขอ': dateFrom_(today_()), 'สาขาที่ขอ': store, 'ผู้ขอ': 'เว็บ: ' + u.name, 'สถานะ': 'รอจ่าย', 'หมายเหตุ': str_(b.note, 300) }], { 'วันที่ขอ': FMT_D });
      appendRows_(wtable_(T.trl), lines.map(function (x) { return { Line_ID: newId_(), Transfer_ID: cid, 'หมวดของ': x.it.cat, Item_ID: x.it.id, 'จำนวนขอ': x.q }; }));
      audit_(u, 'trNew', cid, store + ' ' + lines.length + ' รายการ');
      return { id: cid };
    });
  });
}
// ยกเลิก / เปิดใหม่ ใบที่ส่วนกลางยังไม่จ่าย (Note 29 ธ.ค.) — ไม่ลบแถว ไม่แตะสต็อก (สต็อกขยับเฉพาะใบ "จ่ายแล้ว")
function trCancel_(b, u) {
  var id = checkId_(b.id), act = pick_(b.act, ['cancel', 'reopen', 'lines'], 'คำสั่ง'), why = str_(b.reason, 200);
  if (act === 'cancel' && !why) throw new Error('ใส่เหตุผลที่ยกเลิก');
  return withLock_(function () {
    var t = wtable_(T.tr), h = findRow_(t, 'Transfer_ID', id); if (!h) throw new Error('ไม่พบใบขอของ');
    var st = storeOf_(h['สาขาที่ขอ']), s = String(h['สถานะ']).trim(), note = String(h['หมายเหตุ'] || '');
    if (u.stores.indexOf(CENTRAL) < 0 && u.stores.indexOf(st) < 0) throw new Error('ไม่มีสิทธิ์ใบนี้');
    if (s === 'จ่ายแล้ว') throw new Error('พระราม 3 จ่ายของใบนี้ไปแล้ว ยกเลิกไม่ได้');
    if (act !== 'reopen' && s === 'ยกเลิก') throw new Error('ใบนี้ยกเลิกไปแล้ว');
    if (act === 'reopen' && s !== 'ยกเลิก') throw new Error('เปิดใหม่ได้เฉพาะใบที่ยกเลิก');
    var lt = null, chg = [], paid = {};
    if (act === 'lines') {
      // ยกเลิก/ลดบางรายการ: จำนวนที่ยังต้องการลงช่อง จำนวนจ่าย (จำนวนขอคงเดิม) · ว่าง = เอาครบตามที่ขอ
      var keep = b.keep || {}, less = false, left = false; lt = wtable_(T.trl);
      lt.rows.filter(function (r) { return String(r.Transfer_ID).trim() === id; }).forEach(function (r) {
        var ask = num_(r['จำนวนขอ']), old = r['จำนวนจ่าย'] === '' ? ask : num_(r['จำนวนจ่าย']), v = keep[String(r.Line_ID)], q = old;
        if (v !== undefined && v !== '' && v !== null) {
          q = qty_(v); if (q > ask) throw new Error('ใส่ได้ไม่เกินจำนวนที่ขอ');
          if (q !== old) { chg.push({ r: r, q: q === ask ? '' : q, t: old + '→' + q }); if (q < old) less = true; }
        }
        paid[String(r.Line_ID)] = q === ask ? '' : q; if (q > 0) left = true;
      });
      if (!chg.length) throw new Error('ยังไม่ได้เปลี่ยนรายการไหน');
      if (less && !why) throw new Error('ใส่เหตุผลที่ยกเลิก');
      if (!left) { act = 'cancel'; paid = null; }   // ไม่เหลือสักรายการ = ยกเลิกทั้งใบ
    }
    if (act === 'lines') {
      var im = itemMap_();
      chg.forEach(function (c) { setCells_(lt, c.r._row, { 'จำนวนจ่าย': c.q }); });
      var what = chg.map(function (c) { return (im[String(c.r.Item_ID).trim()] || {}).name + ' ' + c.t; }).join(', ');
      note = (note ? note + ' | ' : '') + 'แก้จำนวนโดย ' + u.name + ': ' + (why ? why + ' ' : '') + '(' + what + ')';
      setCells_(t, h._row, { 'หมายเหตุ': note });
      audit_(u, 'tr:lines', id, st + ' ' + what + (why ? ' ' + why : ''));
      return { status: s, note: note, paid: paid };
    }
    note = (note ? note + ' | ' : '') + (act === 'cancel' ? 'ยกเลิกโดย ' + u.name + ': ' + why : 'เปิดใหม่โดย ' + u.name);
    var o = { 'สถานะ': act === 'cancel' ? 'ยกเลิก' : 'รอจ่าย', 'หมายเหตุ': note };
    setCells_(t, h._row, o);
    audit_(u, 'tr:' + act, id, st + (why ? ' ' + why : ''));
    return { status: o['สถานะ'], note: note };
  });
}
// ส่วนกลางจ่ายของ: จำนวนจ่ายต่อบรรทัด (ว่าง = จ่ายตามที่ขอ)
function trPay_(b, u) {
  needStore_(u, CENTRAL);
  var id = checkId_(b.id), paid = b.paid || {};
  return withLock_(function () {
    var t = wtable_(T.tr), h = findRow_(t, 'Transfer_ID', id); if (!h) throw new Error('ไม่พบใบขอของ');
    if (String(h['สถานะ']).trim() === 'จ่ายแล้ว') throw new Error('ใบนี้จ่ายแล้ว');
    if (String(h['สถานะ']).trim() === 'ยกเลิก') throw new Error('ใบนี้ถูกยกเลิก ไม่ต้องจ่ายของ');
    var photo = b.photo ? savePhoto_(T.tr + '_Images', id, 'รูปของที่จ่าย', b.photo) : '';
    var lt = wtable_(T.trl);
    lt.rows.filter(function (r) { return String(r.Transfer_ID).trim() === id; }).forEach(function (r) {
      var v = paid[String(r.Line_ID)];
      if (v !== undefined && v !== '' && v !== null) setCells_(lt, r._row, { 'จำนวนจ่าย': qty_(v) });
    });
    var o = { 'สถานะ': 'จ่ายแล้ว', 'ผู้จ่าย': 'เว็บ: ' + u.name, 'วันที่จ่าย': dateFrom_(today_()) };
    if (photo) o['รูปของที่จ่าย'] = photo;
    setCells_(t, h._row, o, { 'วันที่จ่าย': FMT_D });
    audit_(u, 'trPay', id, photo ? 'มีรูป' : '');
    return { photo: photo };
  });
}
// แนบ/เปลี่ยนรูปของที่จ่ายภายหลัง (ส่วนกลาง หรือสาขาที่ขอ เช่น ไปหยิบของที่พระราม 3 เอง)
function trPhoto_(b, u) {
  var id = checkId_(b.id);
  if (!b.photo) throw new Error('ถ่ายรูปก่อน');
  return withLock_(function () {
    var t = wtable_(T.tr), h = findRow_(t, 'Transfer_ID', id); if (!h) throw new Error('ไม่พบใบขอของ');
    var st = storeOf_(h['สาขาที่ขอ']);
    if (u.stores.indexOf(CENTRAL) < 0 && u.stores.indexOf(st) < 0) throw new Error('ไม่มีสิทธิ์ใบนี้');
    var photo = savePhoto_(T.tr + '_Images', id, 'รูปของที่จ่าย', b.photo);
    setCells_(t, h._row, { 'รูปของที่จ่าย': photo });
    audit_(u, 'trPhoto', id, photo);
    return { photo: photo };
  });
}
// สาขารับของ: got = {Line_ID: จำนวนที่ได้รับ} (ส่งเฉพาะบรรทัดที่ได้ไม่ครบ)
function trRecv_(b, u) {
  var id = checkId_(b.id), got = b.got || {};
  return withLock_(function () {
    var t = wtable_(T.tr), h = findRow_(t, 'Transfer_ID', id); if (!h) throw new Error('ไม่พบใบขอของ');
    needStore_(u, storeOf_(h['สาขาที่ขอ']));
    if (String(h['สถานะ']).trim() !== 'จ่ายแล้ว') throw new Error('ส่วนกลางยังไม่ได้จ่ายของ');
    if (String(h['สถานะรับ']).trim()) throw new Error('บันทึกรับของไปแล้ว');
    var lt = wtable_(T.trl), short = false;
    lt.rows.filter(function (r) { return String(r.Transfer_ID).trim() === id; }).forEach(function (r) {
      var v = got[String(r.Line_ID)];
      if (v === undefined || v === '' || v === null) return;
      var paid = r['จำนวนจ่าย'] === '' ? num_(r['จำนวนขอ']) : num_(r['จำนวนจ่าย']), g = qty_(v);
      if (g !== paid) short = true;
      setCells_(lt, r._row, { 'จำนวนที่ได้รับ': g });
    });
    setCells_(t, h._row, { 'สถานะรับ': short ? 'ได้ไม่ครบ' : 'รับครบ', 'ผู้รับของ': 'เว็บ: ' + u.name, 'วันที่รับ': dateFrom_(today_()), 'หมายเหตุการรับ': str_(b.note, 300) }, { 'วันที่รับ': FMT_D });
    audit_(u, 'trRecv', id, short ? 'ได้ไม่ครบ' : 'รับครบ');
    return { short: short };
  });
}

/* ---------------- ค่าใช้จ่ายคนไข้ (เฉพาะผู้ดูราคา) ---------------- */
function chgOut_(r) {
  var pid = String(r.Patient_ID || ''), p = pid.split('|');
  return { id: String(r.Charge_ID), day: dayOf_(r['วันที่']), store: storeOf_(r['สาขา']), patient: cn_(storeOf_(r['สาขา']), p.length > 1 ? p.slice(1).join('|') : pid), type: String(r['ประเภท'] || ''),
    detail: String(r['รายละเอียด'] || ''), hosp: String(r['โรงพยาบาล'] || ''), staff: String(r['เจ้าหน้าที่'] || ''), shift: String(r['ช่วงเวลา'] || ''),
    cost: num_(r['ราคาทุน']), fee: num_(r['ค่าบริการ']), total: num_(r['ราคาเรียกเก็บ']), status: String(r['สถานะ'] || '').trim(), billDay: dayOf_(r['วันที่ออกบิล']),
    note: String(r['หมายเหตุ'] || ''), by: String(r['ผู้บันทึก'] || ''), lab: String(r['แล็บ'] || ''), tests: String(r['รายการตรวจ'] || ''),
    labPrice: num_(r['ราคา Lab']), once: truthy_(r['ยืนยันคนละครั้ง']), photo: String(r['รูปใบเสร็จ'] || '') };
}
function charges_(b, u) {
  needPrice_(u);
  var store = String(b.store || ''); needStore_(u, store);
  var from = addDays_(today_(), -(Math.min(num_(b.days) || 31, 120)));
  var out = ctable_(T.chg).rows.map(chgOut_).filter(function (c) { return c.store === store && (c.status !== 'คิดแล้ว' || c.day >= from); });
  out.sort(function (a, c) { return a.day < c.day ? 1 : -1; });
  return { list: out };
}
function chgAdd_(b, u) {
  needPrice_(u);
  var store = String(b.store || ''); needStore_(u, store);
  var patient = checkPatient_(store, b.patient), ty = pick_(b.type, CHG_TYPES, 'ประเภท'), day = dayIn_(b.day, 31);
  var cost = qty_(b.cost || 0, 1000000), fee = 0, shift = '', lab = '', tests = [], labPrice = 0, once = '';
  if (ty === 'ค่าติดตามไป รพ.') { shift = pick_(b.shift, ['ในเวร', 'นอกเวร'], 'ช่วงเวลา'); fee = shift === 'ในเวร' ? 300 : 500; cost = 0; }
  if ((ty === 'ของใช้ที่ซื้อให้คนไข้' || ty === 'ส่วนต่าง รพ./สำรองจ่าย') && !(cost > 0)) throw new Error('ใส่ราคาทุน');
  if (ty === 'ค่า Lab') {
    var labs = labsOut_(); lab = str_(b.lab, 100);
    if (!labs.some(function (x) { return x.lab === lab; })) throw new Error('เลือกแล็บ');
    var byId = {}; labs.forEach(function (x) { if (x.lab === lab) byId[x.id] = x; });
    tests = (b.tests || []).map(function (id) { var x = byId[String(id)]; if (!x) throw new Error('รายการตรวจไม่อยู่ในแล็บ ' + lab); return x; });
    if (!tests.length) throw new Error('เลือกรายการตรวจ');
    labPrice = tests.reduce(function (a, x) { return a + x.price; }, 0); fee = LAB_FEE;
    if (bloodDraws_(store, patient, day).length) {
      if (!b.once) throw new Error('คนไข้มีการเจาะเลือดในหัตถการช่วงนี้ ติ๊กยืนยันว่าไม่ใช่ครั้งเดียวกันก่อน');
      once = true;
    } else once = b.once ? true : false;
  }
  var total = ty === 'ของใช้ที่ซื้อให้คนไข้' ? cost * 1.3 : ty === 'ค่า Lab' ? (labPrice + cost) * 1.3 + fee : ty === 'ค่าติดตามไป รพ.' ? fee : cost;
  total = Math.round(total * 100) / 100;
  return once_(b.cid, function (cid) {
    var photo = b.photo ? savePhoto_(T.chg + '_Images', cid, 'รูปใบเสร็จ', b.photo) : '';
    return withLock_(function () {
      var t = wtable_(T.chg);
      if (findRow_(t, 'Charge_ID', cid)) return { id: cid, again: true };
      var o = { Charge_ID: cid, 'วันที่': dateFrom_(day), 'สาขา': store, Patient_ID: store + '|' + patient, 'ประเภท': ty, 'รายละเอียด': str_(b.detail, 500),
        'โรงพยาบาล': str_(b.hosp, 100), 'เจ้าหน้าที่': str_(b.staff, 100), 'ช่วงเวลา': shift, 'ราคาทุน': cost || '', 'ค่าบริการ': fee || '', 'ราคาเรียกเก็บ': total,
        'สถานะ': 'ยังไม่คิด', 'หมายเหตุ': str_(b.note, 300), 'ผู้บันทึก': 'เว็บ: ' + u.name };
      if (photo) o['รูปใบเสร็จ'] = photo;
      if (ty === 'ค่า Lab') { o['แล็บ'] = lab; o['รายการตรวจ'] = tests.map(function (x) { return x.id; }).join(' , '); o['ราคา Lab'] = labPrice; o['ยืนยันคนละครั้ง'] = once; }
      appendRows_(t, [o], { 'วันที่': FMT_D });
      audit_(u, 'chgAdd', cid, store + ' ' + patient + ' ' + ty + ' ' + total);
      return { id: cid, total: total };
    });
  });
}
// ราคาแล็บ (แท็บเดียวกับ AppSheet)
function labsOut_() {
  try {
    return ctable_(T.labs).rows.map(function (r) {
      return { id: String(r.Lab_ID || '').trim(), lab: String(r['แล็บ'] || '').trim(), test: String(r['รายการตรวจ'] || '').trim(), abbr: String(r['ชื่อย่อ'] || '').trim(), price: num_(r['ราคา']) };
    }).filter(function (x) { return x.id && x.lab; });
  } catch (e) { return []; }
}
// เจาะเลือดในหัตถการ ของคนไข้คนนี้ ภายใน 72 ชม. (3 วัน) จากวันที่ (เหมือน AppSheet [เจาะเลือดในหัตถการ])
function bloodDraws_(store, patient, day) {
  var out = [];
  try {
    table_(T.blood).rows.forEach(function (r) {
      var pid = String(r.Patient_ID || '').trim(); if (pid.indexOf(store + '|') !== 0 || cn_(store, pid.slice(store.length + 1)) !== cn_(store, patient)) return;
      var d = dayOf_(r['วันที่']); if (!d || Math.abs(daysBetween_(d, day)) > 3) return;
      out.push({ day: d, what: String(r['หัตถการ'] || ''), note: String(r['หมายเหตุ'] || '').slice(0, 200), by: String(r['พยาบาล'] || '') });
    });
  } catch (e) { console.error('เจาะเลือด ' + e); }
  return out;
}
function labCheck_(b, u) {
  needPrice_(u);
  var store = String(b.store || ''); needStore_(u, store);
  var patient = checkPatient_(store, b.patient), day = dayIn_(b.day, 31);
  return { draws: bloodDraws_(store, patient, day) };
}
function chgBill_(b, u) {
  needPrice_(u);
  var ids = (b.ids || []).map(checkId_); if (!ids.length || ids.length > 200) throw new Error('เลือกรายการ');
  return withLock_(function () {
    var t = wtable_(T.chg), d = dateFrom_(today_()), n = 0;
    ids.forEach(function (id) {
      var r = findRow_(t, 'Charge_ID', id); if (!r) return;
      needStore_(u, storeOf_(r['สาขา']));
      if (String(r['สถานะ']).trim() === 'คิดแล้ว') return;
      setCells_(t, r._row, { 'สถานะ': 'คิดแล้ว', 'วันที่ออกบิล': d }, { 'วันที่ออกบิล': FMT_D }); n++;
    });
    audit_(u, 'chgBill', ids.join(','), n + ' รายการ');
    return { n: n };
  });
}

/* ---------------- แจ้งซ่อม ---------------- */
function repOut_(r) {
  return { id: String(r.RepairID), at: stamp_(r['แจ้งเมื่อ']), store: storeOf_(r['สาขา']), place: String(r['ห้อง/จุด'] || ''), cat: String(r['หมวด'] || ''), what: String(r['อาการ'] || ''),
    urg: String(r['ความเร่งด่วน'] || ''), by: String(r['ผู้แจ้ง'] || ''), cs: String(r['CSรับเรื่อง'] || ''), status: String(r['สถานะ'] || '').trim(), fixer: String(r['ผู้ซ่อม'] || ''),
    doneAt: stamp_(r['ซ่อมเสร็จเมื่อ']), cost: r['ค่าใช้จ่าย'] === '' ? '' : num_(r['ค่าใช้จ่าย']), how: String(r['วิธีแก้'] || ''), note: String(r['หมายเหตุ'] || ''),
    before: String(r['รูปก่อนซ่อม'] || ''), after: String(r['รูปหลังซ่อม'] || '') };
}
function repairs_(b, u) {
  var from = addDays_(today_(), -(Math.min(num_(b.days) || 14, 120)));
  var out = ctable_(T.rep).rows.map(repOut_).filter(function (r) { return u.stores.indexOf(r.store) >= 0 && (r.status === 'รอซ่อม' || r.at.slice(0, 10) >= from); });
  out.sort(function (a, c) { return a.at < c.at ? 1 : -1; });
  return { list: out };
}
function repAdd_(b, u) {
  var store = String(b.store || ''); needStore_(u, store);
  var place = str_(b.place, 100), what = str_(b.what, 500); if (!place || !what) throw new Error('ใส่ห้อง/จุด และอาการ');
  return once_(b.cid, function (cid) {
    var photo = b.photo ? savePhoto_(T.rep + '_Images', cid, 'รูปก่อนซ่อม', b.photo) : '';
    return withLock_(function () {
      var t = wtable_(T.rep);
      if (findRow_(t, 'RepairID', cid)) return { id: cid, again: true };
      var now = new Date();
      appendRows_(t, [{ RepairID: cid, 'รูปก่อนซ่อม': photo, 'แจ้งเมื่อ': now, 'สาขา': labelOf_(store), 'ห้อง/จุด': place, 'หมวด': pick_(b.cat, REP_CATS, 'หมวด'), 'อาการ': what,
        'ความเร่งด่วน': pick_(b.urg || 'ปกติ', REP_URG, 'ความเร่งด่วน'), 'ผู้แจ้ง': str_(b.by, 100) || u.name, 'CSรับเรื่อง': u.name, 'สถานะ': 'รอซ่อม', 'อัปเดตเมื่อ': now,
        'หมายเหตุ': str_(b.note, 300) }], { 'แจ้งเมื่อ': FMT_DT, 'อัปเดตเมื่อ': FMT_DT });
      audit_(u, 'repAdd', cid, store + ' ' + place + ' ' + what);
      return { id: cid };
    });
  });
}
function repSet_(b, u) {
  var id = checkId_(b.id), st = pick_(b.status, REP_ST, 'สถานะ');
  return withLock_(function () {
    var t = wtable_(T.rep), r = findRow_(t, 'RepairID', id); if (!r) throw new Error('ไม่พบรายการแจ้งซ่อม');
    needStore_(u, storeOf_(r['สาขา']));
    var now = new Date(), o = { 'สถานะ': st, 'อัปเดตเมื่อ': now }, f = { 'อัปเดตเมื่อ': FMT_DT };
    if (b.fixer != null) o['ผู้ซ่อม'] = str_(b.fixer, 100);
    if (b.how != null) o['วิธีแก้'] = str_(b.how, 500);
    if (b.cost != null && b.cost !== '') o['ค่าใช้จ่าย'] = qty_(b.cost, 1000000);
    if (b.note != null) o['หมายเหตุ'] = str_(b.note, 300);
    if (b.photo) o['รูปหลังซ่อม'] = savePhoto_(T.rep + '_Images', id, 'รูปหลังซ่อม', b.photo);
    if (b.photoBefore && !String(r['รูปก่อนซ่อม'] || '')) o['รูปก่อนซ่อม'] = savePhoto_(T.rep + '_Images', id, 'รูปก่อนซ่อม', b.photoBefore);
    if (st === 'ซ่อมเสร็จ' && String(r['สถานะ']).trim() !== 'ซ่อมเสร็จ') { o['ซ่อมเสร็จเมื่อ'] = now; o['ปิดงานเมื่อ'] = now; o['ผู้ปิดงาน'] = u.name; f['ซ่อมเสร็จเมื่อ'] = FMT_DT; f['ปิดงานเมื่อ'] = FMT_DT; }
    if (st === 'ยกเลิก') { o['ปิดงานเมื่อ'] = now; o['ผู้ปิดงาน'] = u.name; f['ปิดงานเมื่อ'] = FMT_DT; }
    setCells_(t, r._row, o, f);
    audit_(u, 'repSet', id, st);
    return { item: repOut_(findRow_(table_(T.rep), 'RepairID', id)) };
  });
}

/* ---------------- ล้างแอร์ / ซักผ้าม่าน ---------------- */
function airLogs_(b, u) {
  var store = String(b.store || ''); needStore_(u, store);
  var label = labelOf_(store), rooms = [];
  try {
    rooms = ctable_(T.rooms).rows.filter(function (r) { return String(r['สาขา']).trim() === label && (r['ใช้งาน'] === '' || truthy_(r['ใช้งาน'])); })
      .map(function (r) { return { room: String(r['ห้อง'] || '').trim(), floor: String(r['ชั้น'] || ''), zone: String(r['โซน'] || '') }; }).filter(function (x) { return x.room; });
  } catch (e) {}
  var map = function (name, dcol, rcol, pcol) {
    return ctable_(name).rows.filter(function (r) { return String(r['สาขา']).trim() === label; }).map(function (r) {
      return { id: String(r.LogID), day: dayOf_(r[dcol]), rooms: String(r[rcol] || ''), by: String(r[pcol] || ''), problem: String(r['ปัญหาที่พบ'] || ''), note: String(r['หมายเหตุ'] || '') };
    }).sort(function (a, c) { return a.day < c.day ? 1 : -1; }).slice(0, 60);
  };
  return { rooms: rooms, air: map(T.air, 'วันที่ล้าง', 'ห้องที่ล้าง', 'ช่าง'), curtain: map(T.cur, 'วันที่ซัก', 'ห้องที่ซัก', 'ผู้ซัก') };
}
function airAdd_(b, u) {
  var store = String(b.store || ''); needStore_(u, store);
  var kind = pick_(b.kind, ['air', 'curtain'], 'ประเภท'), day = dayIn_(b.day, 31);
  var rooms = (b.rooms || []).map(function (x) { return str_(x, 30); }).filter(String);
  if (!rooms.length) throw new Error('เลือกห้อง');
  var who = str_(b.by, 100); if (!who) throw new Error(kind === 'air' ? 'ใส่ชื่อช่าง' : 'ใส่ชื่อผู้ซัก');
  return once_(b.cid, function (cid) {
    return withLock_(function () {
      var name = kind === 'air' ? T.air : T.cur, t = wtable_(name), o = { LogID: cid, 'สาขา': labelOf_(store), 'ปัญหาที่พบ': str_(b.problem, 500), 'ผู้บันทึก': u.name, 'บันทึกเมื่อ': new Date(), 'หมายเหตุ': str_(b.note, 300) };
      if (findRow_(t, 'LogID', cid)) return { id: cid, again: true };
      if (kind === 'air') { o['วันที่ล้าง'] = dateFrom_(day); o['ห้องที่ล้าง'] = rooms.join(' , '); o['ช่าง'] = who; }
      else { o['วันที่ซัก'] = dateFrom_(day); o['ห้องที่ซัก'] = rooms.join(' , '); o['ผู้ซัก'] = who; }
      var f = { 'บันทึกเมื่อ': FMT_DT }; f[kind === 'air' ? 'วันที่ล้าง' : 'วันที่ซัก'] = FMT_D;
      appendRows_(t, [o], f);
      audit_(u, 'airAdd', cid, store + ' ' + kind + ' ' + rooms.length + ' ห้อง');
      return { id: cid };
    });
  });
}

/* ---------------- รายงานการใช้ของ ---------------- */
function report_(b, u) {
  var store = String(b.store || ''); needStore_(u, store);
  var m = String(b.month || today_().slice(0, 7)); if (!/^\d{4}-\d{2}$/.test(m)) throw new Error('เดือนไม่ถูกต้อง');
  var im = itemMap_(), heads = {};
  ctable_(T.wd).rows.forEach(function (r) {
    if (storeOf_(r['คลัง']) !== store) return;
    var d = dayOf_(r['วันเวลาเบิก']); if (d.slice(0, 7) !== m) return;
    heads[String(r.Withdraw_ID).trim()] = { to: String(r['เบิกให้'] || ''), who: r['ผู้ป่วย'] ? cn_(store, r['ผู้ป่วย']) : String(r['พนักงานผู้ใช้'] || r['หน่วยงาน'] || '').trim() };
  });
  var items = {}, people = {}, pts = {};
  ctable_(T.wdl).rows.forEach(function (r) {
    var h = heads[String(r.Withdraw_ID).trim()]; if (!h || !(num_(r['จำนวน']) || num_(r['จำนวนหน่วยย่อย']))) return;   // 0 = ยกเลิก/เอาออก
    var it = im[String(r.Item_ID).trim()] || { name: String(r.Item_ID), unit: '', subN: 0 };
    var q = num_(r['จำนวน']) + (it.subN > 0 ? num_(r['จำนวนหน่วยย่อย']) / it.subN : 0), v = q * num_(r['ราคาต่อหน่วย']);
    var x = items[r.Item_ID] = items[r.Item_ID] || { name: it.name, unit: it.unit, qty: 0, value: 0 }; x.qty += q; x.value += v;
    var pk = h.to + '|' + h.who, p = people[pk] = people[pk] || { to: h.to, who: h.who, n: 0, value: 0 }; p.n += 1; p.value += v;
    if (h.to === 'คนไข้' && h.who) {
      var pt = pts[h.who] = pts[h.who] || { name: h.who, value: 0, lines: 0, items: {} }; pt.value += v; pt.lines += 1;
      var pi = pt.items[r.Item_ID] = pt.items[r.Item_ID] || { name: it.name, unit: it.unit, qty: 0, value: 0 }; pi.qty += q; pi.value += v;
    }
  });
  var r1 = Object.keys(items).map(function (k) { var x = items[k]; x.qty = Math.round(x.qty * 100) / 100; x.value = Math.round(x.value); if (!u.price) delete x.value; return x; })
    .sort(function (a, c) { return c.qty - a.qty; });
  var out = { month: m, items: r1 };
  out.patients = Object.keys(pts).map(function (k) {
    var p = pts[k], o = { name: p.name, lines: p.lines, items: Object.keys(p.items).map(function (i) {
      var x = p.items[i], y = { name: x.name, unit: x.unit, qty: Math.round(x.qty * 100) / 100 }; if (u.price) y.value = Math.round(x.value * 100) / 100; return y;
    }).sort(function (a, c) { return c.qty - a.qty; }) };
    if (u.price) o.value = Math.round(p.value * 100) / 100;
    return o;
  }).sort(function (a, c) { return u.price ? c.value - a.value : (a.name < c.name ? -1 : 1); });
  if (u.price) out.people = Object.keys(people).map(function (k) { var p = people[k]; p.value = Math.round(p.value); return p; }).sort(function (a, c) { return c.value - a.value; });
  return out;
}

/* ---------------- รายการของ: เพิ่ม/แก้ (เหมือนฟอร์ม AppSheet) ---------------- */
function itemsAll_(b, u) {
  var cats = [];
  try { var ct = ctable_(T.cats); cats = ct.rows.map(function (r) { return String(r[ct.h[0]] || '').trim(); }).filter(String); } catch (e) {}
  var rows = ctable_(T.items).rows.filter(function (r) { return String(r.Item_ID || '').trim(); }).map(function (r) {
    var o = { id: String(r.Item_ID).trim(), name: String(r['ชื่อของ'] || '').trim(), cat: String(r['หมวด'] || '').trim(), unit: String(r['หน่วย'] || '').trim(),
      min: r['ขั้นต่ำ'] === '' ? '' : num_(r['ขั้นต่ำ']), active: truthy_(r['ใช้งาน']), photo: String(r['รูป'] || '').trim(),
      often: String(r['เบิกบ่อย'] || '').split(/\s*,\s*/).map(function (x) { return x.trim(); }).filter(String),
      big: String(r['หน่วยใหญ่'] || '').trim(), bigN: r['จำนวนต่อหน่วยใหญ่'] === '' ? '' : num_(r['จำนวนต่อหน่วยใหญ่']),
      sub: String(r['หน่วยย่อย'] || '').trim(), subN: r['จำนวนหน่วยย่อยต่อหน่วย'] === '' ? '' : num_(r['จำนวนหน่วยย่อยต่อหน่วย']),
      fillV: r['ระดับเติม Victory'] === '' ? '' : num_(r['ระดับเติม Victory']), fillS: r['ระดับเติม ศรีนครินทร์'] === '' ? '' : num_(r['ระดับเติม ศรีนครินทร์']),
      freq: String(r['ความถี่นับ'] || '').trim() };
    if (u.price) { o.price = r['ราคาขาย'] === '' ? '' : num_(r['ราคาขาย']); o.cost = r['ต้นทุน'] === '' ? '' : num_(r['ต้นทุน']); }
    o.missing = o.active && (!o.unit || !o.photo || r['ราคาขาย'] === '');
    return o;
  }).sort(function (a, c) { return a.id < c.id ? -1 : 1; });
  return { items: rows, cats: cats, units: UNITS, oftens: OFTEN, freqs: FREQS };
}
function optNum_(v, what) { if (v === '' || v == null) return ''; var n = Number(v); if (!(n >= 0 && n <= 10000000)) throw new Error(what + 'ไม่ถูกต้อง'); return n; }
function itemSave_(b, u) {
  var isNew = !b.id, id = isNew ? '' : str_(b.id, 20);
  if (!isNew && !/^M\d{3,}$/.test(id) && !/^[A-Za-z0-9_-]{1,20}$/.test(id)) throw new Error('รหัสของไม่ถูกต้อง');
  var name = str_(b.name, 200); if (!name) throw new Error('ใส่ชื่อของ');
  var cats = itemsAll_(b, { price: false }).cats, cat = str_(b.cat, 100);
  if (cats.length && cats.indexOf(cat) < 0) throw new Error('เลือกหมวด');
  var unit = str_(b.unit, 30); if (unit && UNITS.indexOf(unit) < 0) throw new Error('หน่วยไม่ถูกต้อง');
  var often = (b.often || []).map(function (x) { return pick_(x, OFTEN, 'เบิกบ่อย'); });
  var big = str_(b.big, 30), bigN = optNum_(b.bigN, 'จำนวนต่อหน่วยใหญ่'), sub = str_(b.sub, 30), subN = optNum_(b.subN, 'จำนวนหน่วยย่อย');
  if (big && !(bigN > 0)) throw new Error('ใส่จำนวนต่อหน่วยใหญ่');
  if (sub && !(subN > 0)) throw new Error('ใส่จำนวนหน่วยย่อยต่อหน่วย');
  var freq = str_(b.freq, 30); if (freq && FREQS.indexOf(freq) < 0) throw new Error('ความถี่นับไม่ถูกต้อง');
  var active = isNew ? true : !!b.active;
  var o = { 'ชื่อของ': name, 'หมวด': cat, 'หน่วย': unit, 'ขั้นต่ำ': optNum_(b.min, 'ขั้นต่ำ'), 'ใช้งาน': active, 'เบิกบ่อย': often.join(' , '),
    'หน่วยใหญ่': big, 'จำนวนต่อหน่วยใหญ่': big ? bigN : '', 'หน่วยย่อย': sub, 'จำนวนหน่วยย่อยต่อหน่วย': sub ? subN : '',
    'ระดับเติม Victory': optNum_(b.fillV, 'ระดับเติม'), 'ระดับเติม ศรีนครินทร์': optNum_(b.fillS, 'ระดับเติม'), 'ความถี่นับ': freq };
  if (u.price) { o['ราคาขาย'] = optNum_(b.price, 'ราคาขาย'); o['ต้นทุน'] = optNum_(b.cost, 'ต้นทุน'); }
  var key = function (x) { return String(x || '').trim().toLowerCase(); };
  var run = function (cid) {
    var newId = '';
    var res = withLock_(function () {
      var t = wtable_(T.items);
      if (active && t.rows.some(function (r) { return truthy_(r['ใช้งาน']) && key(r['ชื่อของ']) === key(name) && String(r.Item_ID).trim() !== id; })) throw new Error('มีชื่อของนี้อยู่แล้ว');
      if (isNew) {
        var mx = 0; t.rows.forEach(function (r) { var m = String(r.Item_ID || '').match(/^M(\d+)$/); if (m) mx = Math.max(mx, +m[1]); });
        newId = 'M' + ('0000' + (mx + 1)).slice(-4); o.Item_ID = newId;
        appendRows_(t, [o]);
        audit_(u, 'itemAdd', newId, name);
        return { id: newId };
      }
      var r = findRow_(t, 'Item_ID', id); if (!r) throw new Error('ไม่พบรายการของ');
      setCells_(t, r._row, o);
      audit_(u, 'itemSet', id, name + (active ? '' : ' (ปิดใช้งาน)'));
      return { id: id };
    });
    if (b.photo) {
      var path = savePhoto_(T.items + '_Images', res.id, 'รูป', b.photo);
      withLock_(function () { var t = wtable_(T.items), r = findRow_(t, 'Item_ID', res.id); if (r) setCells_(t, r._row, { 'รูป': path }); });
      res.photo = path;
    }
    cDrop_('bal');
    return res;
  };
  return isNew ? once_(b.cid, run) : run();
}

/* ---------------- ส่งไม่ครบ (slice ส่งไม่ครบ ใน AppSheet) ---------------- */
function short_(b, u) {
  var im = itemMap_(), heads = {}, out = [];
  ctable_(T.tr).rows.forEach(function (h) {
    if (String(h['สถานะ']).trim() !== 'จ่ายแล้ว' || String(h['สถานะรับ']).trim() !== 'ได้ไม่ครบ') return;
    var st = storeOf_(h['สาขาที่ขอ']);
    if (u.stores.indexOf(st) < 0 && u.stores.indexOf(CENTRAL) < 0) return;
    heads[String(h.Transfer_ID).trim()] = h;
  });
  ctable_(T.trl).rows.forEach(function (r) {
    var h = heads[String(r.Transfer_ID).trim()]; if (!h) return;
    var paid = r['จำนวนจ่าย'] === '' ? num_(r['จำนวนขอ']) : num_(r['จำนวนจ่าย']);
    var got = r['จำนวนที่ได้รับ'] === '' ? paid : num_(r['จำนวนที่ได้รับ']);
    if (!(paid - got > 0)) return;
    var it = im[String(r.Item_ID).trim()] || {};
    out.push({ tr: String(h.Transfer_ID), line: String(r.Line_ID), store: storeOf_(h['สาขาที่ขอ']), day: dayOf_(h['วันที่ขอ']), payDay: dayOf_(h['วันที่จ่าย']),
      recvDay: dayOf_(h['วันที่รับ']), recvBy: String(h['ผู้รับของ'] || ''), note: String(h['หมายเหตุการรับ'] || ''), item: String(r.Item_ID), name: it.name || String(r.Item_ID),
      unit: it.unit || '', paid: paid, got: got, diff: Math.round((paid - got) * 1000) / 1000 });
  });
  out.sort(function (a, c) { return a.recvDay < c.recvDay ? 1 : -1; });
  return { list: out };
}

/* ---------------- รูปภาพ (โฟลเดอร์เดียวกับ AppSheet ใน Drive) ---------------- */
var PHOTO_DIRS = [T.tr + '_Images/', T.rep + '_Images/', T.chg + '_Images/', T.items + '_Images/', 'appsheet/data/UWELLCARE_SRINAKARIN-885490349/Items_Images/'];
function folderPath_(parts, create) {
  var f = DriveApp.getRootFolder();
  for (var i = 0; i < parts.length; i++) {
    var it = f.getFoldersByName(parts[i]);
    if (it.hasNext()) f = it.next(); else if (create) f = f.createFolder(parts[i]); else return null;
  }
  return f;
}
function savePhoto_(dir, id, col, b64) {
  var m = String(b64 || '').match(/^data:image\/(jpeg|jpg|png);base64,([A-Za-z0-9+\/=]+)$/);
  if (!m) throw new Error('รูปไม่ถูกต้อง');
  if (m[2].length > 2800000) throw new Error('รูปใหญ่เกินไป');
  var name = id + '.' + col + '.' + Utilities.formatDate(new Date(), TZ, 'HHmmss') + '.jpg';
  var blob = Utilities.newBlob(Utilities.base64Decode(m[2]), 'image/' + (m[1] === 'png' ? 'png' : 'jpeg'), name);
  folderPath_([dir], true).createFile(blob);
  return dir + '/' + name;
}
function photo_(b, u) {
  var path = str_(b.path, 400);
  if (!path || path.indexOf('..') >= 0 || !PHOTO_DIRS.some(function (d) { return path.indexOf(d) === 0; })) throw new Error('ที่อยู่รูปไม่ถูกต้อง');
  if (path.indexOf(T.chg + '_Images/') === 0) needPrice_(u);
  var size = Math.min(Math.max(num_(b.size) || 900, 200), 1600), key = 'ph:' + size + ':' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, path));
  var c = cGet_(key); if (c) return c;
  var parts = path.split('/'), fname = parts.pop(), dir = folderPath_(parts, false);
  if (!dir) throw new Error('ไม่พบรูป');
  var fit = dir.getFilesByName(fname); if (!fit.hasNext()) throw new Error('ไม่พบรูป');
  var file = fit.next(), out = null;
  try {
    var meta = JSON.parse(UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + file.getId() + '?fields=thumbnailLink',
      { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } }).getContentText());
    if (meta.thumbnailLink) {
      var r = UrlFetchApp.fetch(meta.thumbnailLink.replace(/=s\d+$/, '=s' + size), { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
      if (r.getResponseCode() === 200) out = { mime: r.getHeaders()['Content-Type'] || 'image/jpeg', data: Utilities.base64Encode(r.getContent()) };
    }
  } catch (e) { console.error('thumb ' + e); }
  if (!out) {
    if (file.getSize() > 4500000) throw new Error('รูปใหญ่เกินไป เปิดใน AppSheet แทน');
    var bl = file.getBlob(); out = { mime: bl.getContentType(), data: Utilities.base64Encode(bl.getBytes()) };
  }
  cPut_(key, out, 21600);
  return out;
}

/* ---------------- ผู้ใช้ (แอดมิน) ---------------- */
function users_(b, u) {
  needAdmin_(u);
  usersSheet_();
  var rows = table_(USERS).rows, seen = {}, proc = extUsers_('proc', PROC_ID, 'Web_Users');
  var out = rows.map(function (r) {
    seen[String(r.LineUserId)] = 1;
    return { sub: String(r.LineUserId), lineName: String(r.LineName || ''), name: String(r['ชื่อ'] || ''), role: String(r['บทบาท'] || ''), branch: String(r['สาขา'] || ''),
      status: String(r['สถานะ'] || ''), asked: stamp_(r['ขอเมื่อ']), price: truthy_(r['ดูราคา']), src: 'web' };
  });
  Object.keys(proc).forEach(function (sub) {
    var p = proc[sub]; if (seen[sub] || !ok_(p) || (p.role !== 'CS' && p.role !== 'แอดมิน')) return;
    out.push({ sub: sub, lineName: '', name: p.name, role: p.role, branch: p.branch, status: 'approved', asked: '', price: p.role === 'แอดมิน', src: 'proc' });
  });
  return { users: out };
}
function setUser_(b, u) {
  needAdmin_(u);
  if (['approved', 'pending', 'blocked'].indexOf(b.status) < 0) throw new Error('สถานะไม่ถูกต้อง');
  if (ROLES.indexOf(b.role) < 0) throw new Error('บทบาทไม่ถูกต้อง');
  var br = String(b.branch || '').split(/\s*,\s*/).filter(function (x) { return STORES.indexOf(x) >= 0; }).join(', ');
  if (ADMINS.indexOf(b.sub) >= 0) throw new Error('เปลี่ยนสิทธิ์เจ้าของไม่ได้');
  withLock_(function () {
    var sh = usersSheet_(), t = table_(USERS), r = findRow_(t, 'LineUserId', b.sub);
    if (!r) {
      var p = extUsers_('proc', PROC_ID, 'Web_Users')[b.sub]; if (!p) throw new Error('ไม่พบผู้ใช้');
      sh.appendRow([b.sub, '', p.name, p.role || 'CS', p.branch, 'approved', '', new Date(), 'จากหน้าเว็บหัตถการ', '']);
      t = table_(USERS); r = findRow_(t, 'LineUserId', b.sub);
    }
    var o = { 'ชื่อ': str_(b.name, 100) || String(r['ชื่อ']), 'บทบาท': b.role, 'สาขา': br, 'สถานะ': b.status, 'ดูราคา': b.price ? true : '' };
    if (b.status === 'approved' && String(r['สถานะ']) !== 'approved') { o['อนุมัติเมื่อ'] = new Date(); o['อนุมัติโดย'] = u.name; }
    setCells_(t, r._row, o);
  });
  cDrop_('u:' + b.sub); cDrop_('t:' + b.sub);
  audit_(u, 'setUser', b.sub, b.role + ' ' + br + ' ' + b.status + (b.price ? ' ดูราคา' : ''));
  return {};
}

/* ---------------- warm trigger (ทุก 5 นาที) ---------------- */
function warmCache() {
  var t0 = Date.now();
  [T.slips, T.rcv, T.tr, T.trl, T.wd, T.wdl, T.adj, T.cnt, T.chg, T.rep].forEach(function (n) { ctable_(n, true); });
  balances_(true);
  if (!cGet_('tbl:' + T.items)) ctable_(T.items, true);
  STORES.forEach(function (s) { cDrop_('pts:' + s); patients_(s); });
  console.log('warm ' + (Date.now() - t0) + 'ms');
}
function installWarm() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'warmCache') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('warmCache').timeBased().everyMinutes(5).create();
}

/* ทดสอบในตัวแก้: เปิดชีตได้ไหม คำนวณยอดได้ไหม (ไม่เขียนอะไรนอกจากสร้างแท็บ Web_Users ถ้ายังไม่มี) */
function selfTest() {
  [T.items, T.slips, T.wd, T.wdl, T.rcv, T.tr, T.trl, T.adj, T.cnt, T.multi, T.chg, T.rep, T.air, T.cur].forEach(function (n) { console.log(n + ' ' + table_(n).rows.length + ' แถว'); });
  console.log('รายการของใช้งาน ' + itemsOut_({ price: false }).length);
  STORES.forEach(function (s) { var p = patients_(s); console.log('คนไข้ ' + s + ' ' + p.length + ' ตัวอย่าง ' + JSON.stringify(p[0] || {})); });
  var bal = balances_(true);
  STORES.forEach(function (s) { console.log('ยอดคงเหลือ ' + s + ' ' + Object.keys(bal[s]).length + ' รายการ'); });
  var tabs = tabsOf_(ADMINS[0]); console.log('แท็บของเจ้าของ ' + JSON.stringify(tabs));
  console.log('ผู้ใช้ระบบยา ' + Object.keys(extUsers_('med', MED_ID, 'Cup_LineUsers')).length + ' / หัตถการ ' + Object.keys(extUsers_('proc', PROC_ID, 'Web_Users')).length +
    ' / กายภาพ ' + Object.keys(extUsers_('physio', PHYSIO_ID, 'Web_Users')).length + ' / อาหาร ' + Object.keys(extUsers_('feed', FEED_ID, 'Feed_Users')).length);
  usersSheet_();
  console.log('LINE_CHANNEL_ID ' + (PropertiesService.getScriptProperties().getProperty('LINE_CHANNEL_ID') || 'ยังไม่ได้ตั้ง'));
}

/* ---------------- core: one patient list + rights for every web tab (13/12/2569) ----------------
 * uwellcareplus.com/core/api (Cloudflare) asks this at most every 5 min and keeps a copy at the edge,
 * served only to LINE-verified users who may open at least one tab. Read only: nothing is written.
 * patients = Active residents of the central registry, all 3 branches; left = names marked ออกแล้ว
 * (so pages can hide a resident another app still lists after discharge). No clinical columns. */
function core_(who) {
  var tabs = tabsOf_(who.sub), any = Object.keys(tabs).some(function (k) { return tabs[k]; });
  if (!any) return { ok: true, tabs: tabs, patients: [], left: [] };
  var p = corePts_();
  return { ok: true, tabs: tabs, patients: p.patients, left: p.left, at: p.at };
}
function corePts_() {
  var c = cGet_('core:pts3'); if (c) return c;
  var act = [], left = [], aka = uidAka_(), s = function (v) { return String(v == null ? '' : v).trim(); };
  table_('Residents', SpreadsheetApp.openById(REG_ID)).rows.forEach(function (r) {
    var br = s(r.Branch), st = s(r.Status), app = s(r['ชื่อในแอปสาขา']) || s(r['ชื่อ-สกุล']);
    if (!app || !br) return;
    if (st === 'Active') {
      var o = { id: s(r.ResidentID), name: s(r['ชื่อ-สกุล']) || app, app: app, br: br, zone: s(r.Zone), room: s(r['ห้อง/เตียง']) };
      var ak = (aka[br + '|' + o.id] || []).filter(function (n) { return n !== uidNk_(o.name) && n !== uidNk_(app); }); if (ak.length) o.aka = ak;   // ชื่อแบบอื่นที่เคยเขียน (ย่อ ไม่มีคำนำหน้า) ให้หน้าเว็บรู้ว่าเป็นคนเดียวกัน
      act.push(o);
    }
    else if (st === 'ออกแล้ว') left.push({ id: s(r.ResidentID), app: app, br: br });
  });
  act.sort(function (a, b) { return a.br !== b.br ? (a.br < b.br ? -1 : 1) : a.zone !== b.zone ? (a.zone < b.zone ? -1 : 1) : (a.app < b.app ? -1 : 1); });
  var out = { patients: act, left: left, at: Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm') };
  cPut_('core:pts3', out, 240);
  return out;
}
