/**
 * Weight.gs — ⚖️ น้ำหนักในแฟ้มคนไข้: ประวัติ + กราฟ + บันทึก (23/12/2569 · Note เลือก "ทำขึ้นเว็บทดสอบเลย")
 * อ่านจากชีตสาขา:
 *   Zone_Round (งาน ⚖️ ชั่งน้ำหนัก) · Log_Daily_Report · Log_Daily_Report_Archive (ช่อง น้ำหนัก(kg))
 *   ไม่ใช้น้ำหนักใน Customer_Profile เพราะส่วนใหญ่เป็น 0 และไม่มีวันที่
 * ค่า 0/ว่าง = ไม่ได้ชั่ง · ค่านอก WT_OK ส่งไปให้หน้าเว็บแสดงว่า "น่าจะพิมพ์ผิด" ไม่นำไปคิด
 * บันทึก = เพิ่ม 1 แถวใน Zone_Round เหมือนปุ่ม ⚖️ กรอกน้ำหนักของแอปและหน้า NA · เฉพาะพยาบาลและแอดมิน
 * ติดตั้ง: เพิ่มไฟล์นี้ในโปรเจกต์ "UWC CupCheck API" แล้วเพิ่มใน doctor_() (DoctorVisit.gs):
 *   if (op === 'weight') return weight_(u, req);   // req.sub = get | save
 */
var WT_OK = [25, 200], WT_TTL = 600, WT_ARC_TTL = 21600;

function weight_(u, req){
  var sub = String(req.sub || 'get');
  if (sub === 'get') return wtGet_(u, req);
  if (sub === 'save') return wtSave_(u, req);
  return {ok:false, error:'ไม่รู้จักคำสั่ง ' + sub};
}
/* อ่านเฉพาะคอลัมน์ที่ใช้ → [[วันที่, ชื่อ, น้ำหนัก]] เฉพาะแถวที่มีน้ำหนัก */
function wtCols_(sh, names){
  var n = sh.getLastRow(), h = dvHead_(sh); if (n < 2) return null;
  return names.map(function(k){ var c = dvIdx_(h, k); return c < 0 ? null : sh.getRange(2, c + 1, n - 1, 1).getValues(); });
}
function wtReport_(sh){
  var C = sh && wtCols_(sh, [['น้ำหนัก(kg)', 'น้ำหนัก'], ['ชื่อคนไข้'], ['Date']]), out = []; if (!C || !C[0] || !C[1] || !C[2]) return out;
  C[0].forEach(function(r, i){ var w = dvNum_(r[0]); if (!w) return; var d = dvDate_(C[2][i][0]), n = String(C[1][i][0] || '').trim(); if (d && n) out.push([dvYmd_(d), n, w, 'r', '']); });
  return out;
}
/* น้ำหนักทั้งสาขา: [วันที่ (งานชั่งมีเวลาด้วย), ชื่อ, กก., 'z' งานชั่ง | 'r' รายงานประจำวัน, ผู้ทำ] */
function wtAll_(fresh){
  var k = 'wt1:' + BRANCH, hit = fresh ? null : dvCGet_(k); if (hit) return hit;
  var ss = dvSS_(), out = [], ar = ss.getSheetByName('Log_Daily_Report_Archive');
  if (ar && ar.getLastRow() > 1) { var ak = 'wta1:' + BRANCH + ':' + ar.getLastRow(), a = dvCGet_(ak); if (!a) { a = wtReport_(ar); dvCPutT_(ak, a, WT_ARC_TTL); } out = a; }
  out = out.concat(wtReport_(ss.getSheetByName('Log_Daily_Report')));
  var zs = ss.getSheetByName('Zone_Round'), Z = zs && wtCols_(zs, [['น้ำหนัก'], ['ชื่อคนไข้'], ['เวลาบันทึก'], ['ผู้ทำ']]);
  if (Z && Z[0] && Z[1] && Z[2]) Z[0].forEach(function(r, i){
    var w = dvNum_(r[0]), n = String(Z[1][i][0] || '').trim(), d = dvDate_(Z[2][i][0]); if (!w || !d || !n || n.indexOf(' , ') >= 0) return;   // แถวที่ติ๊กหลายคนบอกไม่ได้ว่าน้ำหนักของใคร
    out.push([Utilities.formatDate(d, DVTZ, 'yyyy-MM-dd HH:mm'), n, w, 'z', String(Z[3] ? Z[3][i][0] : '').trim().slice(0, 40)]); });
  dvCPutT_(k, out, WT_TTL); return out;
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
  var t0 = Date.now(), all = wtAll_(!!req.fresh), nn = dvNorm_(name), mine = all.filter(function(x){ return dvNorm_(x[1]) === nn; });
  if (!mine.length) mine = all.filter(function(x){ return dvSame_(x[1], name); });
  return {ok:true, name:name, today:today_(), can:pfCan_(u), rows:wtDays_(mine), ms:Date.now() - t0};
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
  dvCDel_('wt1:' + BRANCH); return {ok:true, id:o.id, dup:o.dup || 0};
}
function wtZone_(app){
  var C = wtCols_(dvSS_().getSheetByName('Customer_Profile'), [['ชื่อคนไข้'], ['Zone']]); if (!C || !C[0] || !C[1]) return '';
  for (var i = C[0].length - 1; i >= 0; i--) if (String(C[0][i][0]).trim() === app) return String(C[1][i][0] || '').trim();
  return '';
}
