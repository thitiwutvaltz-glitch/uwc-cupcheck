/**
 * Weight.gs — ⚖️ น้ำหนักในแฟ้มคนไข้: ประวัติ + กราฟ + บันทึก (23/12/2569 · Note เลือก "ทำขึ้นเว็บทดสอบเลย")
 * อ่านจากชีตสาขา:
 *   Zone_Round (งาน ⚖️ ชั่งน้ำหนัก) · Log_Daily_Report · Log_Daily_Report_Archive (ช่อง น้ำหนัก(kg))
 *   ไม่ใช้น้ำหนักใน Customer_Profile เพราะส่วนใหญ่เป็น 0 และไม่มีวันที่
 * ค่า 0/ว่าง = ไม่ได้ชั่ง · ค่านอก WT_OK ส่งไปให้หน้าเว็บแสดงว่า "น่าจะพิมพ์ผิด" ไม่นำไปคิด
 * บันทึก = เพิ่ม 1 แถวใน Zone_Round เหมือนปุ่ม ⚖️ กรอกน้ำหนักของแอปและหน้า NA · เฉพาะพยาบาลและแอดมิน
 * ติดตั้ง: เพิ่มไฟล์นี้ในโปรเจกต์ "UWC CupCheck API" แล้วเพิ่มใน doctor_() (DoctorVisit.gs):
 *   if (op === 'weight') return weight_(u, req);   // req.sub = get (fresh, arc) | save
 */
var WT_OK = [25, 200], WT_TTL = 600, WT_ARC_TTL = 21600;   // วินาที

function weight_(u, req){
  var sub = String(req.sub || 'get');
  if (sub === 'get') return wtGet_(u, req);
  if (sub === 'save') return wtSave_(u, req);
  return {ok:false, error:'ไม่รู้จักคำสั่ง ' + sub};
}
/* อ่านครั้งเดียวเฉพาะช่วงคอลัมน์ที่ครอบช่องที่ใช้ (เรียกชีตหลายครั้งช้ากว่าอ่านรวม) → [แถว, ลำดับช่องในแถว] */
function wtRead_(sh, names){
  var n = sh ? sh.getLastRow() : 0; if (n < 2) return null;
  var h = dvHead_(sh), I = names.map(function(k){ return dvIdx_(h, k); }), ok = I.filter(function(c){ return c >= 0; }), a = Math.min.apply(null, ok), z = Math.max.apply(null, ok);
  return ok.length ? {v:sh.getRange(2, a + 1, n - 1, z - a + 1).getValues(), i:I.map(function(c){ return c < 0 ? -1 : c - a; })} : null;
}
function wtReport_(sh){
  var R = wtRead_(sh, [['น้ำหนัก(kg)', 'น้ำหนัก'], ['ชื่อคนไข้'], ['Date']]), out = []; if (!R || R.i.indexOf(-1) >= 0) return out;
  R.v.forEach(function(r){ var w = dvNum_(r[R.i[0]]); if (!w) return; var d = dvDate_(r[R.i[2]]), n = String(r[R.i[1]] || '').trim(); if (d && n) out.push([dvYmd_(d), n, w, 'r', '']); });
  return out;
}
/* น้ำหนักทั้งสาขา: [วันที่ (งานชั่งมีเวลาด้วย), ชื่อ, กก., 'z' งานชั่ง | 'r' รายงานประจำวัน, ผู้ทำ] · แยก 2 ก้อน เพราะรายงานเก่ามีเป็นหมื่นแถว อ่านนาน
   ก้อนล่าสุด (งานชั่ง + Log_Daily_Report): สำเนา 6 ชม. ส่งทันที · เก่ากว่า WT_TTL หน้าเว็บขอใหม่ (fresh) ตามหลังเอง
   ก้อนเก่า (Archive): ถ้ายังไม่มีสำเนา หน้าเว็บวาดก้อนล่าสุดก่อน แล้วค่อยขอ arc:1 */
function wtNew_(fresh){
  var k = 'wt2:' + BRANCH, hit = fresh ? null : dvCGet_(k); if (hit) return hit;
  var ss = dvSS_(), out = wtReport_(ss.getSheetByName('Log_Daily_Report')), Z = wtRead_(ss.getSheetByName('Zone_Round'), [['น้ำหนัก'], ['ชื่อคนไข้'], ['เวลาบันทึก'], ['ผู้ทำ']]);
  if (Z && Z.i.slice(0, 3).indexOf(-1) < 0) Z.v.forEach(function(r){
    var w = dvNum_(r[Z.i[0]]), n = String(r[Z.i[1]] || '').trim(), d = w ? dvDate_(r[Z.i[2]]) : null; if (!w || !d || !n || n.indexOf(' , ') >= 0) return;   // แถวที่ติ๊กหลายคนบอกไม่ได้ว่าน้ำหนักของใคร
    out.push([Utilities.formatDate(d, DVTZ, 'yyyy-MM-dd HH:mm'), n, w, 'z', String(Z.i[3] < 0 ? '' : r[Z.i[3]]).trim().slice(0, 40)]); });
  var o = {at:Date.now(), r:out}; dvCPutT_(k, o, WT_ARC_TTL); return o;
}
function wtOld_(read){
  var k = 'wta2:' + BRANCH, a = dvCGet_(k); if (a || !read) return a;
  a = wtReport_(dvSS_().getSheetByName('Log_Daily_Report_Archive')); dvCPutT_(k, a, WT_ARC_TTL); return a;
}
function wtOk_(w){ return w >= WT_OK[0] && w <= WT_OK[1]; }
/* 1 วัน = 1 ค่า: งานชั่งมาก่อนรายงาน · ค่าที่เป็นไปได้มาก่อนค่าที่พิมพ์ผิด · เท่ากันใช้ค่าหลังสุด */
function wtDays_(rows){
  var by = {}, sc = function(x){ return (wtOk_(x[2]) ? 2 : 0) + (x[3] === 'z' ? 1 : 0); };
  rows.forEach(function(x){ var d = x[0].slice(0, 10), o = by[d]; if (!o || sc(x) > sc(o) || (sc(x) === sc(o) && x[0] >= o[0])) by[d] = x; });
  return Object.keys(by).sort().map(function(d){ var x = by[d]; return {d:d, w:x[2], s:x[3], by:x[4], bad:wtOk_(x[2]) ? 0 : 1}; });
}
function wtGet_(u, req){
  var name = String(req.name || '').trim(); if (!name) throw new Error('เลือกผู้รับบริการก่อน');
  var t0 = Date.now(), A = wtNew_(!!req.fresh), O = wtOld_(!!req.arc), all = (O || []).concat(A.r), nn = dvNorm_(name), mine = all.filter(function(x){ return dvNorm_(x[1]) === nn; });
  if (!mine.length) mine = all.filter(function(x){ return dvSame_(x[1], name); });
  return {ok:true, name:name, today:today_(), can:pfCan_(u), rows:wtDays_(mine), old:Date.now() - A.at > WT_TTL * 1000 ? 1 : 0, arc:O ? 1 : 0, ms:Date.now() - t0};
}
function wtSave_(u, req){
  if (!pfCan_(u)) throw new Error('บันทึกได้เฉพาะพยาบาลและแอดมิน');
  var name = String(req.name || '').trim(), w = Number(req.w); if (!name) throw new Error('เลือกผู้รับบริการก่อน');
  if (!wtOk_(w)) throw new Error('น้ำหนักต้องอยู่ระหว่าง ' + WT_OK[0] + '–' + WT_OK[1] + ' กก.');
  w = Math.round(w * 100) / 100;
  var P = dvProfiles_().filter(function(p){ return dvNorm_(p.name) === dvNorm_(name); }), p = P.filter(function(x){ return /^active$/i.test(x.active); })[0] || P[0], r = p ? null : pfRes_(name);
  if (!p && !r) throw new Error('ไม่พบชื่อนี้ในสาขา');
  var app = p ? p.name : String(r.Name).trim(), zone = wtZone_(app), id = naId_(req);
  var o = naAppend_('Zone_Round', function(put){ put('ID', id); put('เวลาบันทึก', srNow_()); put('Zone', zone); put('ชื่อคนไข้', app); put('งาน', NA_WT); put('ผู้ทำ', dvWho_(u)); put('น้ำหนัก', w); }, id, ['nam1a:', 'nam1b:']);
  dvCDel_('wt2:' + BRANCH); return {ok:true, id:o.id, dup:o.dup || 0};
}
function wtZone_(app){
  var R = wtRead_(dvSS_().getSheetByName('Customer_Profile'), [['ชื่อคนไข้'], ['Zone']]); if (!R || R.i.indexOf(-1) >= 0) return '';
  for (var i = R.v.length - 1; i >= 0; i--) if (String(R.v[i][R.i[0]]).trim() === app) return String(R.v[i][R.i[1]] || '').trim();
  return '';
}
