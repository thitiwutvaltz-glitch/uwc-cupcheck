/**
 * 💰 การเงินทุกสาขา (หน้าแรก uwellcareplus.com/app/#fin) · ไฟล์เพิ่มในโปรเจกต์ UWC Supply API · 18/12/2569
 * Note คนเดียว (ADMINS) ดูแจ้งหนี้ / รับชำระ / ค้างรับ / ห้องว่าง ทุกสาขา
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

function finOk_(sub) { return ADMINS.indexOf(sub) >= 0; }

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
