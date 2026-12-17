/**
 * 🧾 ร่างบิล (หน้าแรก uwellcareplus.com/app/ › ร่างบิล) · ไฟล์เพิ่มในโปรเจกต์ UWC Supply API · 17/12/2569
 * หมิวกับ Note ตรวจ แก้ และอนุมัติร่างบิลที่ Claude ร่างไว้ (แทนหน้า claude.ai "ตรวจร่างบิล UWC" ซึ่งเก็บไว้เป็นสำรอง)
 *
 * ที่เก็บร่าง: ชีตเบิกของ แท็บ Web_ร่างบิล (สร้างเอง) หนึ่งแถวต่อหนึ่งร่าง
 *   คอลัมน์ id | สถานะ | สาขา | ห้อง | ชื่อ | ควรออกภายใน | ยอดรวม | แก้ล่าสุด | แก้โดย | ver | json
 *   json = ร่างทั้งใบ รูปแบบเดียวกับ db drafts เดิม (room, name, branch, bid, path, prevNo, round, start, issueBy,
 *   lines[{text,amount,src,check}], flags[], status, payee, payAcct, payAcctOther, vat, buyer{}, wht, note, total, grandTotal,
 *   decidedAt, issuedNo, issuedUrl, issuedAt, issuedTotal, issuedBy, issueError ...)
 *   ver = เลขรุ่น เพิ่มทุกครั้งที่แก้ ทั้งจากหน้าเว็บและจากงานอัตโนมัติของ Claude (ต้องเพิ่ม ver ทุกครั้งที่เขียน json)
 *   คอลัมน์อื่นนอกจาก json/ver เป็นสำเนาให้คนอ่านชีตง่าย เขียนใหม่ทุกครั้งที่บันทึก
 * งานอัตโนมัติของ Claude: ร่างใหม่ = เพิ่มแถว (ver 1) · ออกบิลแล้ว = แก้ json (status issued + issuedNo ...) และ ver + 1
 *
 * ใครใช้ได้: ADMINS (Note) + แถว approved ในแท็บ Web_ผู้อนุมัติบิล (เปิดหน้าครั้งแรกจะเพิ่มแถว pending ให้เอง)
 *
 * ต่อเข้า Code.js:
 *   1) doPost หลัง `var who = verify_(b.idToken);` (ใกล้บรรทัด bill):
 *        if (/^bd[A-Z]/.test(String(b.action))) return json_(bd_(b, who));
 *   2) tabsOf_ ทั้งสองทางที่คืนค่า ให้มี t.bill:
 *        ทางแคช: `if (!('bill' in tc)) tc.bill = bdOk_(sub);` ก่อน `return tc;`
 *        ทางปกติ: `t.bill = bdOk_(sub);` หลังบรรทัด `t.roster = rosterTab_(sub, t);`
 */
var BD_TAB = 'Web_ร่างบิล', BD_USERS = 'Web_ผู้อนุมัติบิล';
var BD_HEAD = ['id', 'สถานะ', 'สาขา', 'ห้อง', 'ชื่อ', 'ควรออกภายใน', 'ยอดรวม', 'แก้ล่าสุด', 'แก้โดย', 'ver', 'json'];
var BD_ST = ['pending', 'approved', 'skipped'];
var BD_KEYS = ['status', 'lines', 'payee', 'payAcct', 'payAcctOther', 'vat', 'buyer', 'wht', 'note', 'urgent'];
var BD_KEEP_ISSUED_DAYS = 21;

function bd_(b, who) {
  try {
    var me = bdUser_(who);
    if (me.status !== 'approved') return { ok: true, status: me.status || 'pending', name: who.name };
    var out = b.action === 'bdSave' ? bdSave_(b, me) : bdList_(me);
    out.ok = true; out.status = 'approved'; out.name = me.name;
    return out;
  } catch (e) { console.error(e && e.stack || e); return { ok: false, error: String(e && e.message || e) }; }
}

/* ---------- สิทธิ์ ---------- */
function bdUsersSheet_() {
  var s = ss_(), sh = s.getSheetByName(BD_USERS);
  if (!sh) { sh = s.insertSheet(BD_USERS); sh.appendRow(['LineUserId', 'LineName', 'ชื่อ', 'สถานะ', 'ขอเมื่อ', 'อนุมัติเมื่อ']); sh.setFrozenRows(1); }
  return sh;
}
function bdRows_() {
  var c = cGet_('bdu'); if (c) return c;
  var v = bdUsersSheet_().getDataRange().getValues(), m = {};
  for (var i = 1; i < v.length; i++) { var id = String(v[i][0] || '').trim(); if (id) m[id] = { name: String(v[i][2] || v[i][1] || '').trim(), status: String(v[i][3] || '').trim().toLowerCase() }; }
  cPut_('bdu', m, 120);
  return m;
}
function bdOk_(sub) {
  try { if (ADMINS.indexOf(sub) >= 0) return true; var r = bdRows_()[sub]; return !!r && r.status === 'approved'; } catch (e) { return false; }
}
function bdUser_(who) {
  if (ADMINS.indexOf(who.sub) >= 0) return { sub: who.sub, name: (bdRows_()[who.sub] || {}).name || 'Note', status: 'approved' };
  var r = bdRows_()[who.sub];
  if (r) return { sub: who.sub, name: r.name || who.name, status: r.status };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    cDrop_('bdu');
    if (!bdRows_()[who.sub]) { bdUsersSheet_().appendRow([who.sub, who.name, who.name, 'pending', new Date(), '']); cDrop_('bdu'); }
  } finally { lock.releaseLock(); }
  return { sub: who.sub, name: who.name, status: 'pending' };
}

/* ---------- ที่เก็บร่าง ---------- */
function bdSheet_() {
  var s = ss_(), sh = s.getSheetByName(BD_TAB);
  if (!sh) {
    sh = s.insertSheet(BD_TAB); sh.appendRow(BD_HEAD); sh.setFrozenRows(1);
    sh.getRange('A:A').setNumberFormat('@'); sh.getRange('F:F').setNumberFormat('@');
  }
  return sh;
}
function bdRead_() {
  var sh = bdSheet_(), n = sh.getLastRow(), out = [];
  if (n < 2) return { sh: sh, rows: out };
  sh.getRange(2, 1, n - 1, BD_HEAD.length).getValues().forEach(function (r, i) {
    var id = String(r[0] || '').trim(); if (!id) return;
    var d = null; try { d = JSON.parse(String(r[10] || '{}')); } catch (e) { d = null; }
    if (!d) return;
    d.id = id; d.ver = Number(r[9]) || 1; d._row = i + 2;
    out.push(d);
  });
  return { sh: sh, rows: out };
}
function bdNum_(v) { var n = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(n) ? n : 0; }
function bdR2_(x) { return Math.round(x * 100) / 100; }
function bdTotal_(d) { return bdR2_((d.lines || []).reduce(function (a, l) { return a + bdNum_(l.amount); }, 0)); }
function bdGrand_(d) { var t = bdTotal_(d); return d.vat ? bdR2_(t + bdR2_(t * 0.07)) : t; }

function bdList_(me) {
  var cut = new Date(Date.now() - BD_KEEP_ISSUED_DAYS * 864e5).toISOString();
  var rows = bdRead_().rows.filter(function (d) { return (d.status !== 'issued' && d.status !== 'skipped') || String(d.issuedAt || d.decidedAt || d.updatedAt || d.issueBy || '') >= cut; });
  rows.forEach(function (d) { delete d._row; });
  rows.sort(function (a, b) { return String(a.issueBy || '').localeCompare(String(b.issueBy || '')) || String(a.room || '').localeCompare(String(b.room || '')); });
  return { drafts: rows, at: new Date().toISOString() };
}

function bdClean_(k, v) {
  if (k === 'status') { if (BD_ST.indexOf(v) < 0) throw new Error('สถานะไม่ถูกต้อง'); return v; }
  if (k === 'lines') {
    if (!Array.isArray(v) || v.length > 30) throw new Error('รายการไม่ถูกต้อง');
    return v.map(function (l) {
      var o = { text: String(l && l.text || '').slice(0, 500), amount: bdR2_(bdNum_(l && l.amount)) };
      if (l && l.src) o.src = String(l.src).slice(0, 200);
      if (l && l.check) o.check = true;
      return o;
    });
  }
  if (k === 'vat' || k === 'payAcctOther' || k === 'urgent') return !!v;
  if (k === 'buyer') { var b = v || {}, o = {}; ['name', 'taxId', 'branch', 'addr'].forEach(function (x) { o[x] = String(b[x] || '').trim().slice(0, 300); }); return o; }
  if (k === 'wht') return ['0', '1', '3'].indexOf(String(v)) >= 0 ? String(v) : '0';
  return String(v == null ? '' : v).slice(0, 1000);
}

function bdSave_(b, me) {
  var id = String(b.id || ''), patch = b.patch || {};
  if (!id) throw new Error('ไม่พบร่าง');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var t = bdRead_(), d = null;
    for (var i = 0; i < t.rows.length; i++) if (t.rows[i].id === id) { d = t.rows[i]; break; }
    if (!d) throw new Error('ไม่พบร่างนี้ อาจถูกลบไปแล้ว กรุณาโหลดใหม่');
    var row = d._row; delete d._row;
    if (b.ver != null && Number(b.ver) !== d.ver) return { stale: true, draft: d, error: 'ร่างนี้เพิ่งถูกแก้จากที่อื่น โหลดฉบับล่าสุดให้แล้ว ลองอีกครั้ง' };
    var reopen = !!b.reopen;
    if (d.status === 'issued' && !reopen) throw new Error('ใบนี้ออกบิลแล้ว แก้ไม่ได้');
    var was = d.status;
    if (reopen) {
      var no = d.issuedNo || '';
      d.note = ((d.note || '') + (d.note ? ' · ' : '') + 'ใบที่ออกไว้' + (no ? ' ' + no : '') + ' ถูกลบ/ออกผิด กลับไปรอตรวจ ' + Utilities.formatDate(new Date(), TZ, 'd/M/yyyy')).trim();
      d.status = 'pending'; d.issuedNo = ''; d.issuedUrl = ''; d.decidedAt = '';
    } else {
      Object.keys(patch).forEach(function (k) { if (BD_KEYS.indexOf(k) >= 0) d[k] = bdClean_(k, patch[k]); });
      // เปลี่ยนบัญชี/VAT ของใบที่อนุมัติแล้ว = ต้องอนุมัติใหม่ (เหมือนหน้าเดิม)
      if (was === 'approved' && !('status' in patch) && ['payee', 'payAcct', 'vat', 'buyer', 'wht', 'lines'].some(function (k) { return k in patch; })) d.status = 'pending';
      if (d.status === 'approved') {
        if (d.payee && !String(d.payAcct || '').trim()) throw new Error('ใส่ธนาคารและเลขบัญชีก่อนอนุมัติ');
        if (d.vat && (!String((d.buyer || {}).name || '').trim() || !String((d.buyer || {}).taxId || '').trim())) throw new Error('ใส่ชื่อบริษัทและเลขผู้เสียภาษีก่อนอนุมัติ');
        if (was !== 'approved' || !d.decidedAt) d.decidedAt = new Date().toISOString();
        d.decidedBy = me.name;
      } else if ('status' in patch) { d.decidedAt = d.status === 'pending' ? '' : new Date().toISOString(); d.decidedBy = d.status === 'pending' ? '' : me.name; }
    }
    if (!d.payee) d.payAcct = '';
    d.total = bdTotal_(d); d.grandTotal = bdGrand_(d);
    d.updatedAt = new Date().toISOString(); d.updatedBy = me.name; d.ver = d.ver + 1;
    var keep = {}; Object.keys(d).forEach(function (k) { if (k !== 'id' && k !== 'ver') keep[k] = d[k]; });
    t.sh.getRange(row, 1, 1, BD_HEAD.length).setValues([[id, d.status, d.branch || '', d.room || '', d.name || '', d.issueBy || '', d.grandTotal,
      Utilities.formatDate(new Date(), TZ, 'd/M/yyyy HH:mm'), me.name, d.ver, JSON.stringify(keep)]]);
    audit_({ sub: me.sub, name: me.name }, reopen ? 'bdReopen' : 'bdSave', id, (was !== d.status ? was + '→' + d.status + ' ' : '') + Object.keys(patch).join(','));
    return { draft: d };
  } finally { lock.releaseLock(); }
}

/* ทดสอบในตัวแก้: สร้างแท็บ และนับร่าง (ไม่แก้ข้อมูล) */
function bdTest() {
  bdUsersSheet_();
  var t = bdRead_();
  console.log('ร่างทั้งหมด ' + t.rows.length + ' · รอตรวจ ' + t.rows.filter(function (d) { return d.status === 'pending'; }).length);
  console.log('Note อนุมัติได้ ' + bdOk_(ADMINS[0]));
}
