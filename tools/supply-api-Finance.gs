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
