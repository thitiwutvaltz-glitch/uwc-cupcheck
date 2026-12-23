/**
 * Bowel.gs — 🚽 ขับถ่าย: ใครถ่ายล่าสุดเมื่อไร ทั้งสาขา (23/12/2569 · Note: "ญาติชอบถาม พยาบาลจะได้เห็น")
 * อ่านอย่างเดียวจากชีตสาขา: Log_Daily_Report (ช่อง "ถ่ายล่าสุด" ที่ NA กรอกทุกคืนอยู่แล้ว) · Customer_Profile · Patient_Out · ไม่เขียนอะไร ไม่ส่ง LINE
 * กติกา: รายงานลงวันที่ D บอกวันที่ถ่ายล่าสุด b → วัน b = ถ่าย · วันหลัง b ถึง D-1 = ไม่ถ่าย · วันที่ไม่มีรายงานครอบ = ยังไม่มีบันทึก (ไม่เดาว่าไม่ถ่าย)
 *   วันล่าสุดยึดรายงานฉบับล่าสุด (เหมือนส่งเวร) · ฉบับก่อนลงวันที่ใหม่กว่า = ส่ง cf ให้หน้าเว็บเตือนถามน้อง · วันที่ถ่ายหลังวันรายงาน หรือเก่ากว่า BW_BAD วัน = พิมพ์ผิด ไม่ใช้
 * ติดตั้ง: เพิ่มไฟล์นี้ในโปรเจกต์ "UWC CupCheck API" แล้วเพิ่มใน doctor_() (DoctorVisit.gs):
 *   if (op === 'bowel') return bowel_(req);
 */
var BW_TTL = 600, BW_KEEP = 21600, BW_DAYS = 14, BW_BAD = 30;
function bowel_(req){
  var key = 'bow1:' + BRANCH, res = req.fresh ? null : dvCGet_(key), today = today_();
  if (!res || res.today !== today){ res = bwBuild_(today); res.ts = Date.now(); dvCPutT_(key, res, BW_KEEP); }
  res.old = Date.now() - res.ts > BW_TTL * 1000 ? 1 : 0;   // เก่ากว่า 10 นาที: ส่งให้ดูก่อน แล้วหน้าเว็บขอใหม่เองเบื้องหลัง
  return res;
}
/* ms → วันไทย (ไม่เรียก Utilities ทีละแถว เพราะช้า) */
function bwYmd_(ms){ return new Date(ms + 7 * 3600e3).toISOString().slice(0, 10); }
function bwGap_(a, b){ return Math.round((Date.parse(b) - Date.parse(a)) / 86400e3); }
/* ข้อความที่น้องพิมพ์ → ให้ยาระบาย / สวนถ่าย / ล้วงอุจจาระ / ปฏิเสธยาระบาย · ไม่นับ สวนปัสสาวะ สายสวน ระบายสี และที่ยังเป็นแผน */
function bwLax_(t){
  t = String(t || '').replace(/[\s\u200b]+/g, ''); if (!t) return [];
  var o = [];
  if (/ปฏิเสธ[^,\/]{0,12}ยาระบาย/.test(t)) o.push('ปฏิเสธยาระบาย');
  else if (/ยาระบาย/.test(t) && !/(ไม่ได้ให้|ไม่ให้|ยังไม่ได้|ไม่ได้|งด|หยุด|จะให้|มี|รอ|ขอ)(ทาน|กิน)?ยาระบาย|พิจารณาให้ยาระบาย/.test(t)) o.push('ให้ยาระบาย');
  if (/สวน(ถ่าย(?!รูป|ภาพ)|อุจจาระ|อึ|ทวาร)/.test(t) && !/(จะ|แพลน|ไม่ได้|รอ|งด|ปฏิเสธ|พรุ่งนี้)(การ)?สวน(ถ่าย|อุจจาระ|อึ|ทวาร)/.test(t)) o.push('สวนถ่าย');
  if (/ล้วง(อุจจาระ|อึ|ถ่าย|ก้น)/.test(t) && !/ล้วง(อุจจาระ|อึ|ก้น)(มา)?เล่น|(จะ|ไม่ได้|รอ)ล้วง/.test(t)) o.push('ล้วงอุจจาระ');
  return o;
}
/* R = รายงานของคนเดียว [{d, k:0 กลางคืน|1 กลางวัน, b:'yyyy-MM-dd'|'' , x:[ยาระบาย…], w:น้ำออก}] เรียงตามแถวในชีต → สรุปของคนนั้น */
function bwEval_(R, today){
  var o = {b:'', rd:'', m:'', lx:[]}, best = null, yes = {}, no = {}, y = dvAddDay_(today, -1), W = {};
  R.forEach(function(r, i){
    r.i = i;
    if (r.x.length) r.x.forEach(function(x){ o.lx.push({d:r.d, k:r.k, t:x}); });
    // ปัสสาวะเมื่อวาน = เวรกลางวันของเมื่อวาน + เวรดึก (ลงวันที่วันนี้) · ค่าที่เป็นไปไม่ได้ไม่ใช้
    if (r.w != null && r.w >= 30 && r.w <= 6000 && ((r.k === 1 && r.d === y) || (r.k === 0 && r.d === today))) W[r.k] = r.w;
    if (!r.b) return;
    var g = bwGap_(r.b, r.d); if (g < 0 || g > BW_BAD) { o.bad = r.b; return; }
    yes[r.b] = 1; for (var q = 1; q < g; q++) no[dvAddDay_(r.b, q)] = 1;
    if (!best || r.d > best.d || (r.d === best.d && r.k >= best.k)) best = r;
  });
  if (best){ o.b = best.b; o.rd = best.d; delete o.bad;
    var mx = Object.keys(yes).sort().pop(); if (mx > best.b) o.cf = mx; }
  for (var j = BW_DAYS - 1; j >= 0; j--){ var d = dvAddDay_(today, -j); o.m += yes[d] ? 'y' : no[d] ? 'n' : 'q'; }
  var seen = {}; o.lx = o.lx.sort(function(a, b){ return a.d !== b.d ? (a.d < b.d ? 1 : -1) : b.k - a.k; }).filter(function(x){ var k = x.d + x.k + x.t; if (seen[k]) return false; seen[k] = 1; return true; }).slice(0, 4);
  if (W[0] != null || W[1] != null) o.u = [W[1] == null ? null : W[1], W[0] == null ? null : W[0]];
  return o;
}
function bwBuild_(today){
  var T0 = Date.now(), ss = dvSS_(), toMs = dc2Ms_(), P = {}, sh = ss.getSheetByName('Log_Daily_Report'), h = dvHead_(sh);
  var C = {d:dvIdx_(h, ['Date']), n:dvIdx_(h, ['ชื่อคนไข้']), rp:dvIdx_(h, ['รายงาน(Day/Night)', 'รายงาน']), b:dvIdx_(h, ['ถ่ายล่าสุด']), en:dvIdx_(h, ['รายงานสวนถ่าย']), ev:dvIdx_(h, ['บันทึกเหตุการณ์']), out:dvIdx_(h, ['Output'])};
  var sl = DC_SLOTS.map(function(s){ return dvIdx_(h, [s + ' น.', s]); }), cut = Date.now() - (BW_DAYS + 3) * 86400e3;
  var day = function(v){ if (/^\d{4}-\d{2}-\d{2}/.test(String(v))) return String(v).slice(0, 10); var t = toMs(v); return t == null ? '' : bwYmd_(t); };
  dc2Read_(sh, [C.d, C.n, C.rp, C.b, C.en, C.ev, C.out].concat(sl), cut, toMs, function(g, at){
    var n = String(g(C.n) || '').trim(), d = bwYmd_(at); if (!n || d > today) return;
    var x = [], add = function(v){ bwLax_(v).forEach(function(t){ if (x.indexOf(t) < 0) x.push(t); }); }; add(g(C.en)); add(g(C.ev)); sl.forEach(function(c){ add(g(c)); });
    (P[n] || (P[n] = [])).push({d:d, k:/night|กลางคืน/i.test(String(g(C.rp))) ? 0 : 1, b:day(g(C.b)), x:x, w:dvNum_(g(C.out))});
  });
  var pv = ss.getSheetByName('Customer_Profile').getDataRange().getValues(), ph = pv[0].map(function(x){ return String(x).trim(); });
  var iN = dvIdx_(ph, ['ชื่อคนไข้']), iA = dvIdx_(ph, ['Active/Not']), iZ = ph.indexOf('Zone'), iR = dvIdx_(ph, ['เลขห้อง']), iO = ph.indexOf('ไม่อยู่ศูนย์'), iD = ph.indexOf('วันที่เข้าพัก');
  var ppl = [], done = {}, keys = Object.keys(P), adm = naAdm_(ss);
  for (var i = 1; i < pv.length; i++){
    var n = String(pv[i][iN] || '').trim(), z = iZ >= 0 ? String(pv[i][iZ] || '').trim() : '';
    if (!n || done[n] || String(pv[i][iA]) !== 'Active' || /^(center|ส่วนกลาง)/i.test(n) || n === z || (iD >= 0 && naBk_(pv[i][iD]))) continue;
    done[n] = 1;
    // ชื่อตรงตัวก่อน ถ้าไม่มีค่อยเทียบแบบตัดคำนำหน้า และต้องเจอชื่อเดียว (ไม่เดาเมื่อซ้ำ)
    var k = P[n] ? n : ''; if (!k){ var c = keys.filter(function(x){ return dvSame_(x, n); }); if (c.length === 1) k = c[0]; }
    var o = bwEval_(k ? P[k] : [], today); o.n = n; o.z = z; o.room = iR >= 0 ? String(pv[i][iR] || '').trim() : '';
    if (adm.some(function(a){ return a[0] === n || dvSame_(a[0], n); })) o.aw = 'แอดมิท รพ.'; else if (iO >= 0 && /true/i.test(String(pv[i][iO]))) o.aw = 'ไม่อยู่ศูนย์';
    if (iD >= 0){ var ad = naDay_(pv[i][iD]); if (ad && bwGap_(ad, today) <= 3) o.nw = ad; }
    ppl.push(o);
  }
  return {ok:true, branch:BRANCH, at:Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), today:today, people:ppl, ms:Date.now() - T0};
}
/* รันใน editor: จำนวนคนและเวลา 3 สาขา (ไม่เขียนอะไร ไม่พิมพ์ชื่อ) */
function bwTest(){ ['Victory', 'Srinakarin', 'Rama3'].forEach(function(b){ BRANCH = b; DVTZ = TZ; var t = today_(), r = bwBuild_(t);
  console.log(b + ' ' + JSON.stringify({ms:r.ms, n:r.people.length, over:r.people.filter(function(x){ return !x.aw && x.b && bwGap_(x.b, x.rd) >= 3; }).length, none:r.people.filter(function(x){ return !x.b; }).length, cf:r.people.filter(function(x){ return x.cf; }).length, lx:r.people.filter(function(x){ return x.lx.length; }).length, u:r.people.filter(function(x){ return x.u; }).length})); }); }
