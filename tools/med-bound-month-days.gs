/* ระบบยา (bound script, Code.gs) 25/12/2569 — แก้ 2 จุด · dosesOnDate_ เรียกใช้ทั้งถ้วยยา, MAR และการตัดยอด
 * 1) แทน onDay_ เดิมทั้งฟังก์ชันด้วยอันล่างนี้
 * 2) ใน freqDoses_: ยาอาทิตย์ละครั้งที่เลือกวันไว้แล้ว ให้ตามวันที่เลือก (เดิมต้องตรงกับวันของ StartDate ด้วย ถ้าไม่ตรงยาจะไม่เข้าถ้วยเลย)
 *    เดิม: if (f.wk && d0 && start && Math.round(
 *    ใหม่: if (f.wk && d0 && start && !String(med.DaysOfWeek || '').trim() && Math.round(
 */
/** ช่อง DaysOfWeek (ให้เฉพาะวัน): ว่าง = ทุกวัน · เลือกได้ จันทร์..อาทิตย์ / วันที่คู่ / วันที่คี่
 *  25/12/2569 เพิ่ม "วันที่ 16" (วันที่ของเดือน) และ "ทุก 2 สัปดาห์ 2026-12-28" (วันแรก แล้วทุก 14 วัน) */
function onDay_(v, d0) {
  var picks = String(v || '').split(',').map(function (s) { return s.trim(); }).filter(String);
  if (!picks.length) return true;
  var p = bkkParts_(d0);   // เดิมใช้ Utilities.formatDate ทุกวัน ช้ามาก (13/11/2569)
  var wd = ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์', 'อาทิตย์'][p.wd - 1];
  var dom = p.dom;
  if (picks.indexOf('วันที่ ' + dom) >= 0) return true;
  for (var i = 0; i < picks.length; i++) {
    var b = /^ทุก 2 สัปดาห์ (\d{4})-(\d{2})-(\d{2})$/.exec(picks[i]);
    if (b) { var n = Math.round((dayStart_(d0).getTime() - (Date.UTC(+b[1], b[2] - 1, +b[3]) - 7 * 3600000)) / 864e5); if (n >= 0 && n % 14 === 0) return true; }
  }
  return picks.indexOf(wd) >= 0 || (dom % 2 === 0 && picks.indexOf('วันที่คู่') >= 0) || (dom % 2 === 1 && picks.indexOf('วันที่คี่') >= 0);
}
