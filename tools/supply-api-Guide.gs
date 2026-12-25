/**
 * Guide.gs (UWC Supply API) · 25/12/2569 คู่มือใช้งานเว็บ ตามสิทธิ์
 * หน้าเว็บ: /app/?care=gd · เรียกจาก roster_ (Roster.gs): if (b.action === 'rosterGuide') return guide_(who);
 * เนื้อหาอยู่ branch guide-content แบบเข้ารหัส ที่นี่ส่งแค่กุญแจของเล่มที่คนนี้มีสิทธิ์ · ไม่อ่านไม่เขียนข้อมูลคนไข้
 * GUIDE_KEYS ของจริงอยู่ใน Apps Script เท่านั้น ห้ามใส่ในที่เก็บโค้ดนี้ (repo เปิดสาธารณะ)
 */
var GUIDE_KEYS = { na: '', rn: '', pt: '', pth: '', cs: '', food: '', admin: '' };
/* เล่มที่เห็น: แอดมินเห็นทุกเล่ม · ตำแหน่งอื่นเห็นของตัวเอง หลายตำแหน่งเห็นหลายเล่ม · หัวหน้ากายภาพเห็นเล่มนักกายภาพด้วย */
function guideIds_(sub) {
  var all = ['na', 'rn', 'pt', 'pth', 'cs', 'food', 'admin'], su = null;
  try { su = userOf_(sub); } catch (e) {}
  var med = extUsers_('med', MED_ID, 'Cup_LineUsers')[sub], proc = extUsers_('proc', PROC_ID, 'Web_Users')[sub];
  var phy = extUsers_('physio', PHYSIO_ID, 'Web_Users')[sub], feed = extUsers_('feed', FEED_ID, 'Feed_Users')[sub];
  var is = function (x, r) { return ok_(x) && x.role === r; };
  if (ADMINS.indexOf(sub) >= 0 || is(su, 'แอดมิน') || is(proc, 'แอดมิน')) return all;
  var has = {
    na: rosNaOk_(sub), rn: ok_(med) || is(proc, 'พยาบาล'), cs: is(su, 'CS') || is(proc, 'CS') || is(phy, 'CS'), food: ok_(feed),
    pth: is(phy, 'หัวหน้า'), pt: ok_(phy) && phy.role !== 'CS' && phy.role !== 'แอดมิน'
  };
  return all.filter(function (k) { return has[k]; });
}
function guide_(who) {
  return { ok: true, books: guideIds_(who.sub).map(function (k) { return { id: k, k: GUIDE_KEYS[k] }; }) };
}
