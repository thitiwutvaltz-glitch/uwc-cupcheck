/**
 * Decline.gs — 📈 เริ่มต่างจากปกติ: เตือนคนไข้ที่ค่าเปลี่ยนไปจาก "ปกติของตัวเอง" ก่อนที่จะเกินเกณฑ์กลาง (23/12/2569 · Note)
 * อ่านอย่างเดียวจากชีตสาขา: Vitals_Log · Meal_Log · Customer_Profile · ไม่ส่ง LINE ไม่ส่งข้อมูลให้ AI (คำนวณธรรมดา)
 * ปกติของตัวเอง = ค่ากลางของวันที่ 3–14 ย้อนหลัง (ต้องมีอย่างน้อย DC2_MINB ค่า) · ค่าตอนนี้ = เฉลี่ย 2 ครั้งล่าสุดใน 26 ชม. (อาหาร/น้ำออก = เฉลี่ย 48 ชม.)
 * คะแนน: เปลี่ยนชัด 1 · เปลี่ยนมาก 2 · รวม ≥2 = ควรดูก่อน · เกณฑ์เป็นร่าง รอหัวหน้าพยาบาลตรวจ (แก้ที่ DC2_RULE)
 * "ไปดูคนไข้แล้ว" เก็บต่อท้ายในแท็บ Decline_Seen ของชีตระบบยา (สร้างเองครั้งแรก) ไม่เขียนชีตสาขา
 * ติดตั้ง: เพิ่มไฟล์นี้ในโปรเจกต์ "UWC CupCheck API" แล้วเพิ่มใน doctor_() (DoctorVisit.gs):
 *   if (op === 'decline') return decline_(u, req);   // req.sub = get | seen | unseen
 */
var DC2_TTL = 600, DC2_KEEP = 21600, DC2_MINB = 8, DC2_TAB = 'Decline_Seen', DC2_HEAD = ['เวลา', 'สาขา', 'ผู้รับบริการ', 'สถานะ', 'คะแนน', 'เรื่องที่เปลี่ยน', 'ผู้ดู'];
var DC2_K = ['sbp', 'hr', 'o2', 't', 'rr'];
var DC2_RG = {sbp:[60, 250], hr:[30, 180], rr:[8, 50], o2:[70, 100], t:[34, 42]};   // นอกช่วงนี้ถือว่าพิมพ์ผิด ไม่นำมาคิด
var DC2_MEAL = {'หมด':100, 'เกินครึ่ง':75, 'ครึ่งหนึ่ง':50, 'น้อยกว่าครึ่ง':25, 'ไม่ทาน':0};
/* b = ปกติ, m = ตอนนี้ → คะแนน 0/1/2 */
var DC2_RULE = {
  hr: function(b, m){ var z = m - b; return z >= 25 ? 2 : z >= 15 || z <= -20 ? 1 : 0; },
  sbp: function(b, m){ var z = m - b; return z <= -30 ? 2 : z <= -20 || z >= 25 ? 1 : 0; },
  o2: function(b, m){ return b - m < 2 || m > 95 ? 0 : m <= 93 ? 2 : 1; },
  t: function(b, m){ var z = Math.round((m - b) * 100) / 100; return z >= 1 ? 2 : z >= 0.5 ? 1 : 0; },
  rr: function(b, m){ var z = m - b; return z >= 5 ? 2 : z >= 3 ? 1 : 0; },
  meal: function(b, m){ var z = b - m; return z >= 50 ? 2 : z >= 25 ? 1 : 0; },
  out: function(b, m){ return b > 200 && m < 0.6 * b ? 1 : 0; }
};
function decline_(u, req){
  var sub = String(req.sub || 'get');
  if (sub === 'get') return dc2Get_(req);
  if (sub === 'seen' || sub === 'unseen') return dc2Mark_(u, req, sub === 'seen');
  return {ok:false, error:'ไม่รู้จักคำสั่ง ' + sub};
}
function dc2Med_(a){ var s = a.slice().sort(function(x, y){ return x - y; }), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; }
function dc2Avg_(a){ return a.reduce(function(x, y){ return x + y; }, 0) / a.length; }
function dc2Q_(a, q){ var s = a.slice().sort(function(x, y){ return x - y; }); return s[Math.round((s.length - 1) * q)]; }
/* ser = {sbp:[[ms, ค่า]…], …} เรียงตามเวลา → {ok, s, sig, band} */
function dc2Eval_(ser, now){
  var H = 3600e3, o = {ok:false, s:0, sig:[], band:{}};
  DC2_K.concat(['meal', 'out']).forEach(function(k){
    var a = (ser[k] || []).filter(function(x){ return x[0] <= now; }), slow = k === 'meal' || k === 'out';
    var base = a.filter(function(x){ var d = now - x[0]; return d >= 48 * H && d < 336 * H; }).map(function(x){ return x[1]; });
    var w = a.filter(function(x){ return now - x[0] < (slow ? 48 : 26) * H; }).map(function(x){ return x[1]; });
    if (base.length < DC2_MINB) return;
    o.band[k] = [dc2Q_(base, 0.1), dc2Q_(base, 0.9)];
    if (!w.length || (slow && w.length < 3)) return;
    if (k === 'sbp') o.ok = true;
    var b = slow ? dc2Avg_(base) : dc2Med_(base), m = dc2Avg_(slow ? w : w.slice(-2)), p = DC2_RULE[k](b, m);
    if (p){ o.s += p; var f = k === 't' ? 10 : 1; o.sig.push({k:k, b:Math.round(b * f) / f, m:Math.round(m * f) / f, p:p}); }
  });
  o.sig.sort(function(x, y){ return y.p - x.p; });
  return o;
}
function dc2Get_(req){
  var key = 'dc2:' + BRANCH, res = req.fresh ? null : dvCGet_(key);
  if (!res){ res = dc2Build_(); res.ts = Date.now(); dvCPutT_(key, res, DC2_KEEP); }
  res.old = Date.now() - res.ts > DC2_TTL * 1000 ? 1 : 0;   // เก่ากว่า 10 นาที: ส่งให้ดูก่อน แล้วหน้าเว็บขอใหม่เองเบื้องหลัง (มีเวลา "ข้อมูล HH:mm" บอก)
  var seen = dc2Seen_();   // อ่านสดเสมอ คนอื่นกด "ไปดูแล้ว" ต้องเห็นตรงกัน
  res.items.forEach(function(x){ var s = seen[x.n]; x.seen = s && s.s >= x.s ? {by:s.by, at:s.at} : null; });
  return res;
}
/* เวลาในชีต → ms ตามเวลาไทยที่เห็น (ไม่เรียก Utilities ทีละแถว เพราะช้า) */
function dc2Ms_(){
  var off = {};
  return function(v){
    if (v instanceof Date){ var t = v.getTime(); if (isNaN(t)) return null; var d = Math.floor(t / 86400e3);
      if (off[d] === undefined) off[d] = Utilities.parseDate(Utilities.formatDate(v, DVTZ, 'yyyy-MM-dd HH:mm:ss'), TZ, 'yyyy-MM-dd HH:mm:ss').getTime() - Math.floor(t / 1000) * 1000;
      return t + off[d]; }
    var m = String(v || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
    return m ? Date.UTC(+m[3], m[1] - 1, +m[2], +(m[4] || 0) - 7, +(m[5] || 0)) : null;
  };
}
/* อ่านเฉพาะแถวตั้งแต่ cut และเฉพาะช่วงคอลัมน์ที่ใช้: ดูช่องเวลาก่อน แล้วอ่านครั้งเดียว → fn(ค่าในคอลัมน์ i, ms) */
function dc2Read_(sh, cols, cut, toMs, fn){
  var last = sh.getLastRow(); if (last < 2) return;
  var from = Math.max(2, last - 8999), T = sh.getRange(from, cols[0] + 1, last - from + 1, 1).getValues().map(function(r){ return toMs(r[0]); }), i = 0;
  while (i < T.length && !(T[i] >= cut)) i++; if (i >= T.length) return;
  var use = cols.filter(function(c){ return c >= 0; }), lo = Math.min.apply(null, use), hi = Math.max.apply(null, use);
  sh.getRange(from + i, lo + 1, T.length - i, hi - lo + 1).getValues().forEach(function(r, j){ var t = T[i + j]; if (t >= cut) fn(function(c){ return c < 0 ? '' : r[c - lo]; }, t); });
}
function dc2Build_(){
  var T0 = Date.now(), ms = {}, ss = dvSS_(), nowD = new Date(), nowS = Utilities.formatDate(nowD, TZ, 'yyyy-MM-dd HH:mm'), toMs = dc2Ms_();
  var now = nowD.getTime(), cut = now - 16 * 86400e3, S = {};
  var ser = function(n, k){ var p = S[n] || (S[n] = {}); return p[k] || (p[k] = []); };
  ms.open = Date.now() - T0;
  var vs = ss.getSheetByName('Vitals_Log'), vh = dvHead_(vs);
  var V = {at:dvIdx_(vh, ['เวลาวัด']), n:dvIdx_(vh, ['ชื่อคนไข้']), sbp:dvIdx_(vh, ['ความดันบน']), hr:dvIdx_(vh, ['ชีพจร']), rr:dvIdx_(vh, ['หายใจ']), o2:dvIdx_(vh, ['ออกซิเจน']), t:dvIdx_(vh, ['อุณหภูมิ']), out:dvIdx_(vh, ['น้ำออก (ml)', 'น้ำออก'])};
  dc2Read_(vs, [V.at, V.n, V.sbp, V.hr, V.rr, V.o2, V.t, V.out], cut, toMs, function(g, at){
    var n = String(g(V.n) || '').trim(); if (!n || at > now + 3600e3) return;
    DC2_K.forEach(function(k){ var x = dvNum_(g(V[k])); if (x != null && x >= DC2_RG[k][0] && x <= DC2_RG[k][1]) ser(n, k).push([at, x]); });
    var w = dvNum_(g(V.out)); if (w != null) ser(n, 'out').push([at, w]);
  });
  ms.vit = Date.now() - T0;
  var me = ss.getSheetByName('Meal_Log');
  if (me && me.getLastRow() >= 2){
    var mh = dvHead_(me), M = {at:dvIdx_(mh, ['เวลาบันทึก']), n:dvIdx_(mh, ['ชื่อคนไข้']), v:mh.indexOf('ทานได้')};
    if (M.at >= 0 && M.v >= 0) dc2Read_(me, [M.at, M.n, M.v], cut, toMs, function(g, at){
      var v = DC2_MEAL[String(g(M.v) || '').trim()], n = String(g(M.n) || '').trim(); if (v !== undefined && n && at <= now + 3600e3) ser(n, 'meal').push([at, v]); });
  }
  ms.meal = Date.now() - T0;
  var pv = ss.getSheetByName('Customer_Profile').getDataRange().getValues(), ph = pv[0].map(function(x){ return String(x).trim(); });
  var iN = dvIdx_(ph, ['ชื่อคนไข้']), iA = dvIdx_(ph, ['Active/Not']), iZ = ph.indexOf('Zone'), iR = dvIdx_(ph, ['เลขห้อง']), iO = ph.indexOf('ไม่อยู่ศูนย์');
  var items = [], short = [], total = 0, keys = Object.keys(S), done = {};
  for (var i = 1; i < pv.length; i++){
    var n = String(pv[i][iN] || '').trim(), z = iZ >= 0 ? String(pv[i][iZ] || '').trim() : '';
    if (!n || done[n] || String(pv[i][iA]) !== 'Active' || /^(center|ส่วนกลาง)/i.test(n) || n === z || (iO >= 0 && /true/i.test(String(pv[i][iO])))) continue;
    done[n] = 1; total++;
    // ชื่อตรงตัวก่อน ถ้าไม่มีค่อยเทียบแบบตัดคำนำหน้า และต้องเจอชื่อเดียว (ไม่เดาเมื่อซ้ำ)
    var k = S[n] ? n : ''; if (!k){ var c = keys.filter(function(x){ return dvSame_(x, n); }); if (c.length === 1) k = c[0]; }
    var p = k ? S[k] : {}; Object.keys(p).forEach(function(x){ p[x].sort(function(a, b){ return a[0] - b[0]; }); });
    var e = dc2Eval_(p, now), room = iR >= 0 ? String(pv[i][iR] || '').trim() : '';
    if (!e.s){ if (!e.ok) short.push({n:n, room:room, z:z}); continue; }
    var g = {}, d7 = now - 7 * 86400e3;
    DC2_K.concat(['meal', 'out']).forEach(function(x){ if (p[x]) g[x] = p[x].filter(function(a){ return a[0] >= d7; }).map(function(a){ return [Utilities.formatDate(new Date(a[0]), TZ, 'yyyy-MM-dd HH:mm'), a[1]]; }); });
    items.push({n:n, room:room, z:z, s:e.s, sig:e.sig, band:e.band, ser:g});
  }
  items.sort(function(a, b){ return b.s - a.s || b.sig.length - a.sig.length || a.room.localeCompare(b.room, 'th', {numeric:true}); });
  ms.all = Date.now() - T0;
  return {ok:true, branch:BRANCH, at:nowS, total:total, items:items, short:short, ms:ms};
}
/* ใครกด "ไปดูคนไข้แล้ว" ใน 12 ชม. (แถวล่าสุดของแต่ละคน) · คะแนนเพิ่มกว่าตอนที่ไปดู = เตือนใหม่ */
function dc2Seen_(){
  var sh = ss_().getSheetByName(DC2_TAB), out = {}; if (!sh || sh.getLastRow() < 2) return out;
  var last = sh.getLastRow(), from = Math.max(2, last - 299), lim = Utilities.formatDate(new Date(Date.now() - 12 * 3600e3), TZ, 'yyyy-MM-dd HH:mm');
  sh.getRange(from, 1, last - from + 1, DC2_HEAD.length).getDisplayValues().forEach(function(r){
    if (r[1] !== BRANCH || r[0] < lim) return; if (r[3] === 'ดูแล้ว') out[r[2]] = {at:r[0], s:Number(r[4]) || 0, by:r[6]}; else delete out[r[2]]; });
  return out;
}
function dc2Mark_(u, req, on){
  if (!pfCan_(u)) throw new Error('กดได้เฉพาะพยาบาลและแอดมิน');
  var n = String(req.name || '').trim(); if (!n || n.length > 120) return {ok:false, error:'ไม่มีชื่อ'};
  var by = String(u.StaffName || u.StaffID || ''), at = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
  nfLock_(function(){
    var ss = ss_(), sh = ss.getSheetByName(DC2_TAB);
    if (!sh){ sh = ss.insertSheet(DC2_TAB); sh.getRange(1, 1, sh.getMaxRows(), DC2_HEAD.length).setNumberFormat('@'); sh.getRange(1, 1, 1, DC2_HEAD.length).setValues([DC2_HEAD]); sh.setFrozenRows(1); }
    var row = [at, BRANCH, n, on ? 'ดูแล้ว' : 'ยกเลิก', String(Math.max(0, Math.min(20, Number(req.s) || 0))), String(req.why || '').slice(0, 200), by].map(pfSafe_), r = sh.getLastRow() + 1;
    if (r > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 200);
    sh.getRange(r, 1, 1, row.length).setNumberFormat('@').setValues([row]);
  });
  return {ok:true, seen: on ? {by:by, at:at} : null};
}
/* รันใน editor: ดูจำนวนคนและเวลา 3 สาขา (ไม่เขียนอะไร) */
function dc2Test(){ ['Victory', 'Srinakarin', 'Rama3'].forEach(function(b){ BRANCH = b; DVTZ = TZ; var r = dc2Build_(); console.log(b + ' ' + JSON.stringify({ms:r.ms, total:r.total, n:r.items.length, top:r.items.filter(function(x){ return x.s >= 2; }).length, short:r.short.length})); }); }
