/**
 * 💰 การเงินทุกสาขา (หน้าแรก uwellcareplus.com/app/#fin) · ไฟล์เพิ่มในโปรเจกต์ UWC Supply API · 18/12/2569
 * Note (ADMINS) + คนในแท็บ Web_ผู้ดูการเงิน ดูแจ้งหนี้ / รับชำระ / ค้างรับ / ห้องว่าง ทุกสาขา
 *
 * ข้อมูล: งานตั้งเวลาของ Claude ดึงจาก apartmentery (อ่านอย่างเดียว) ทุก 2 ชม. แล้วเขียนลงชีตเบิกของ แท็บ Web_การเงิน
 *   A1 "updatedAt" | B1 เวลา · A2 "json" | B2 สรุปทั้งก้อน (รูปแบบตาม tools/fin-snapshot.py ในรีโป uwc-cupcheck)
 * ไฟล์นี้แค่อ่าน B2 ส่งให้หน้าเว็บ ไม่เขียนอะไร
 *
 * ต่อเข้า Code.js:
 *   1) doPost หลัง `var who = verify_(b.idToken);` (ใกล้บรรทัด bd):
 *        if (b.action === 'finGet') return json_(fin_(who));
 *   2) tabsOf_ ทั้งสองทางที่คืนค่า ให้มี t.fin:
 *        ทางแคช: `if (!('fin' in tc)) tc.fin = finOk_(sub);` ก่อน `return tc;`
 *        ทางปกติ: `t.fin = finOk_(sub);` ต่อจากบรรทัด t.bill
 *   3) (18/12) doPost: if (b.action === 'finSlips') return json_(finSlips_(who));
 *
 * 🧾 สลิปเข้า 7 วัน (Note 18/12/2569): อ่านชีต "สลิปญาติ - รวม 3 สาขา" แท็บ สรุปวันนี้ J10:Q300
 *   (สูตรในชีตทำรายการ 7 วันย้อนหลังไว้แล้ว ตัวเดียวกับ CEO report) · สลิปเข้า LINE OA → แถวใหม่ทันที · แคช 60 วิ
 */
var FIN_TAB = 'Web_การเงิน';

var FIN_USERS_TAB = 'Web_ผู้ดูการเงิน';   // LineUserId | ชื่อ | สถานะ (approved = เห็นหน้าการเงิน) · เพิ่ม/ลบคนได้ในชีตโดยไม่ต้องแก้โค้ด

function finUsers_() {
  var c = cGet_('finU'); if (c) return c;
  var ids = [], sh = ss_().getSheetByName(FIN_USERS_TAB);
  if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues().forEach(function (r) {
    if (r[0] && String(r[2]).trim().toLowerCase() === 'approved') ids.push(String(r[0]).trim());
  });
  cPut_('finU', ids, 120);
  return ids;
}
function finOk_(sub) {
  if (!sub) return false;
  if (ADMINS.indexOf(sub) >= 0) return true;
  try { return finUsers_().indexOf(sub) >= 0; } catch (e) { return false; }
}

function fin_(who) {
  try {
    if (!finOk_(who.sub)) return { ok: true, allowed: false };
    var c = cGet_('fin1'); if (c) return { ok: true, allowed: true, data: c };
    var sh = ss_().getSheetByName(FIN_TAB);
    if (!sh) return { ok: true, allowed: true, data: null };
    var raw = String(sh.getRange('B2').getValue() || '');
    var data = raw ? JSON.parse(raw) : null;
    if (data) cPut_('fin1', data, 300);
    return { ok: true, allowed: true, data: data };
  } catch (e) { console.error(e && e.stack || e); return { ok: false, error: String(e && e.message || e) }; }
}

var SLIP_SS = '1nGBzMQjH0VhmLePrpWY602nKJZELmAC2YCcXy02qyjM';
function finSlips_(who) {
  try {
    if (!finOk_(who.sub)) return { ok: true, allowed: false };
    var c = cGet_('finS1'); if (c) return { ok: true, allowed: true, slips: c.s, at: c.at };
    var book = SpreadsheetApp.openById(SLIP_SS);
    var v = book.getSheetByName('สรุปวันนี้').getRange('J10:Q300').getValues();
    // 23/12: หมายเหตุของระบบตรวจ (แท็บ สลิป คอลัมน์ H) ต่อแถว ใช้เลขแถวในคอลัมน์ P ของสรุปวันนี้ · ผลที่คนกดตรวจบนเว็บ (finChecks_)
    var rows = v.map(function (r) { return Number(r[6]) || 0; }).filter(function (n) { return n > 1; });
    var notes = {}, lo = rows.length ? Math.min.apply(null, rows) : 0, hi = rows.length ? Math.max.apply(null, rows) : 0;
    if (lo) book.getSheetByName('สลิป').getRange(lo, 8, hi - lo + 1, 1).getDisplayValues().forEach(function (x, i) { notes[lo + i] = String(x[0] || ''); });
    var chk = finChecks_();
    var s = [];
    v.forEach(function (r) {
      if (!r[0] && !r[3]) return;
      var raw = r[7], ms = raw instanceof Date ? raw.getTime() : (typeof raw === 'number' ? Math.round((raw - 25569) * 864e5 - 7 * 36e5) : 0);
      var mid = String(r[5]);
      // [เวลา dd/MM HH:mm, สาขา, ผู้ป่วย, ยอด, สถานะ, messageId, ms, หมายเหตุระบบ, ตรวจบนเว็บ [ok|bad, ชื่อ, ms] หรือ null]
      s.push([String(r[0]), String(r[1]), String(r[2]), Number(String(r[3]).replace(/,/g, '')) || 0, String(r[4]), mid, ms, notes[Number(r[6])] || '', chk[mid] || null]);
    });
    var at = Date.now();
    cPut_('finS1', { s: s, at: at }, 60);
    return { ok: true, allowed: true, slips: s, at: at };
  } catch (e) { console.error(e && e.stack || e); return { ok: false, error: String(e && e.message || e) }; }
}

/* 🏥 แอดมิท รพ. (Note 18/12/2569: ยอดผู้พักต้องแยก "แอดมิท" ออกเหมือนรายงานสาขา เช่น 66 · แอดมิท 4 · อยู่จริง 62)
 * อ่านแท็บ Patient_Out ของแอปสาขา (ชื่อคนไข้ | ประเภท | ไปที่ | เวลาออก | เวลากลับ) · ต่อคน ดูแถวที่ "เวลาออก" ล่าสุด
 * ถ้าแถวนั้นเป็น "ไป รพ. / แอดมิท" และยังไม่มีเวลากลับ = ยังแอดมิทอยู่ · หน้าเว็บนับเฉพาะคนที่ Active ในทะเบียนกลาง · แคช 2 นาที
 * ต่อเข้า Code.js doPost: if (b.action === 'finOut') return json_(finOut_(who));
 */
var FIN_OUT_SS = { VC: '1uf75LLGQqU55PiAJBlMlyKM-Ymv9Yt8EohQEr8-i0v0', SR: '1MhpahLINFnmLaDqNsZpsOeze2EnTOMG1jlAxBzAU18c', R3: '1qWCr49rEWfPPj1-nbwLA6SKTPLZnQcMEBSXKyCQMVbQ' };
function finOutMs_(v) {
  if (v instanceof Date) return isNaN(v) ? 0 : v.getTime();
  var m = String(v || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);   // M/d/yyyy H:mm
  return m ? new Date(+m[3], +m[1] - 1, +m[2], +(m[4] || 0), +(m[5] || 0)).getTime() : 0;
}
function finOutKey_(s) { return String(s || '').replace(/[\s\u00a0\u200b]+/g, '').replace(/^(คุณ|นางสาว|นาง|นาย|น\.ส\.|Mrs?\.|Miss|Mr\.)/i, ''); }
function finOut_(who) {
  try {
    if (!finOk_(who.sub)) return { ok: true, allowed: false };
    var c = cGet_('finO1'); if (c) return { ok: true, allowed: true, out: c.o, at: c.at };
    var o = {};
    Object.keys(FIN_OUT_SS).forEach(function (k) {
      var last = {}, bad = false;
      try {
        var sh = SpreadsheetApp.openById(FIN_OUT_SS[k]).getSheetByName('Patient_Out');
        var v = sh.getRange(2, 2, Math.max(sh.getLastRow() - 1, 1), 5).getValues();
        v.forEach(function (r) {
          var key = finOutKey_(r[0]), t = finOutMs_(r[3]); if (!key || !t) return;
          if (!last[key] || t >= last[key].t) last[key] = { n: String(r[0]).trim(), kind: String(r[1]), where: String(r[2] || ''), t: t, back: !!r[4] };
        });
      } catch (e) { bad = true; console.error(k, e && e.message); }
      o[k] = bad ? null : Object.keys(last).map(function (x) { return last[x]; })
        .filter(function (x) { return /แอดมิท/.test(x.kind) && !x.back; })
        .map(function (x) { return [x.n, x.t, x.where]; });
    });
    var at = Date.now();
    cPut_('finO1', { o: o, at: at }, 120);
    return { ok: true, allowed: true, out: o, at: at };
  } catch (e) { console.error(e && e.stack || e); return { ok: false, error: String(e && e.message || e) }; }
}

/* 🧾 ดูรูปสลิป (Note 21/12/2569: "กดเข้าไปดูสลิปไม่ได้ จะได้ตรวจว่าถูกหรือผิด")
 * หน้าเว็บ (หน้าการเงิน แท็บสลิป) ส่ง messageId ของแถว → หาแถวในแท็บ "สลิป" คอลัมน์ J → อ่านลิงก์รูปคอลัมน์ E (ไฟล์ Drive ส่วนตัวของเจ้าของ)
 * ส่งรูปกลับเป็น base64 เฉพาะคนที่ดูหน้าการเงินได้ (finOk_) · ไม่เปิดลิงก์สาธารณะ ไม่เขียนอะไร
 * ต่อเข้า Code.js doPost: if (b.action === 'finSlipImg') return json_(finSlipImg_(b, who));
 */
function finSlipImg_(b, who) {
  try {
    if (!finOk_(who.sub)) return { ok: true, allowed: false };
    var mid = String(b.mid || '').trim();
    if (!/^\d{6,30}$/.test(mid)) return { ok: false, error: 'ไม่พบรหัสสลิป' };
    var sh = SpreadsheetApp.openById(SLIP_SS).getSheetByName('สลิป');
    var last = sh.getLastRow();
    if (last < 2) return { ok: true, allowed: true, missing: true };
    var cell = sh.getRange(2, 10, last - 1, 1).createTextFinder(mid).matchEntireCell(true).findNext();
    if (!cell) return { ok: true, allowed: true, missing: true };
    var row = cell.getRow(), v = sh.getRange(row, 1, 1, 11).getDisplayValues()[0];
    var info = { line: v[2], status: v[6], note: v[7] };
    var link = sh.getRange(row, 5).getFormula() || '';
    if (!/\/d\/|[?&]id=/.test(link)) { var rt = sh.getRange(row, 5).getRichTextValue(); link = (rt && rt.getLinkUrl()) || ''; }
    var m = link.match(/\/d\/([\w-]{20,})/) || link.match(/[?&]id=([\w-]{20,})/);
    if (!m) return { ok: true, allowed: true, missing: true, info: info };
    var f = DriveApp.getFileById(m[1]);
    if (f.getSize() > 8 * 1024 * 1024) return { ok: false, error: 'รูปใหญ่เกินไป' };
    var blob = f.getBlob(), mime = String(blob.getContentType() || '');
    if (!/^image\/(jpeg|png|webp|gif)$/.test(mime)) return { ok: true, allowed: true, missing: true, notImage: true, info: info };
    return { ok: true, allowed: true, mime: mime, b64: Utilities.base64Encode(blob.getBytes()), info: info };
  } catch (e) { console.error(e && e.stack || e); return { ok: false, error: String(e && e.message || e) }; }
}

/* ✓ ตรวจสลิปบนเว็บ (Note 23/12/2569: สลิปที่ถูกแล้วแต่ขึ้น "ต้องดู" ต้องกดเคลียร์ได้)
 * ไม่แก้แถวเดิมในชีตสลิป (สคริปต์ LINE OA กับ CEO report ใช้อยู่) · เก็บผลในแท็บ Web_ตรวจสลิป ของชีตเบิกของ (สร้างเองถ้ายังไม่มี)
 *   เวลา | messageId | ผล ok/bad/undo | ชื่อ LINE คนกด | LineUserId · แถวล่าสุดของแต่ละ messageId ชนะ (undo = ล้าง)
 * ต่อเข้า Code.js doPost: if (b.action === 'finSlipMark') return json_(finSlipMark_(b, who));
 */
var FIN_CHK_TAB = 'Web_ตรวจสลิป';
function finChecks_() {
  var c = cGet_('finC1'); if (c) return c;
  var o = {}, sh = ss_().getSheetByName(FIN_CHK_TAB);
  if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues().forEach(function (r) {
    var mid = String(r[1] || '').replace(/^'/, '').trim(); if (!mid) return;
    var t = r[0] instanceof Date ? r[0].getTime() : 0;
    if (r[2] === 'undo') delete o[mid]; else if (r[2] === 'ok' || r[2] === 'bad') o[mid] = [r[2], String(r[3] || ''), t];
  });
  cPut_('finC1', o, 300);
  return o;
}
function finSlipMark_(b, who) {
  try {
    if (!finOk_(who.sub)) return { ok: true, allowed: false };
    var mid = String(b.mid || '').trim(), res = String(b.res || '');
    if (!/^\d{6,30}$/.test(mid)) return { ok: false, error: 'ไม่พบรหัสสลิป' };
    if (['ok', 'bad', 'undo'].indexOf(res) < 0) return { ok: false, error: 'ผลไม่ถูกต้อง' };
    var lock = LockService.getScriptLock(); lock.waitLock(10000);
    try {
      var book = ss_(), sh = book.getSheetByName(FIN_CHK_TAB);
      if (!sh) { sh = book.insertSheet(FIN_CHK_TAB); sh.appendRow(['เวลา', 'messageId', 'ผล', 'คนกด', 'LineUserId']); sh.getRange('B:B').setNumberFormat('@'); }
      var now = new Date();
      sh.appendRow([now, "'" + mid, res, who.name || '', who.sub]);
      var c = CacheService.getScriptCache(); c.remove('finC1'); c.remove('finS1');
      return { ok: true, allowed: true, mark: res === 'undo' ? null : [res, who.name || '', now.getTime()] };
    } finally { lock.releaseLock(); }
  } catch (e) { console.error(e && e.stack || e); return { ok: false, error: String(e && e.message || e) }; }
}
