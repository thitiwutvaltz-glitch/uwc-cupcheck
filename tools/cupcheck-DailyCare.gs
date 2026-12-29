/**
 * DailyCare.gs — บันทึกประจำวัน · งานในเวร · ส่งเวร บนเว็บ แบบดูอย่างเดียว (19/12/2569)
 * Note: แอปสาขา AppSheet ใช้ต่อเหมือนเดิม เว็บแค่ "ดูข้อมูลแต่ละงานจากสาขา" ไม่เขียนชีตไหน ไม่ส่ง LINE
 * อ่านจากชีตสาขา (Customer Daily Report / .Rama3 / Customer_Profile):
 *   Log_Daily_Report  = บันทึกประจำวันรายคน (รายงาน NA กลางวัน/กลางคืน: กิจกรรมรายช่วง อาหาร การนอน อารมณ์ ถ่ายล่าสุด เหตุการณ์)
 *   Vitals_Log        = สัญญาณชีพ (ใช้ dvVitalsAll_ ใน DoctorVisit.gs)
 *   Shift_Checkin / Turning_Log / Meal_Log / Med_Log / Hygiene_Checklist = งานในเวร 1–8 (เหมือนเมนูแอปสาขา) · ยา/อาหาร/สัญญาณชีพ/พลิกตัว ใช้ nrAll_ (NotRecorded.gs)
 *   Handover_Round    = ส่งเวรทั้งโซนที่ลงในแอปสาขา (ผู้ป่วยN · สถานะN · เรื่องN)
 *   Customer_Profile  = ใครอยู่โซนไหน (Active, ไม่อยู่ศูนย์, เลขห้อง)
 * ติดตั้ง: เพิ่มไฟล์นี้ในโปรเจกต์ "UWC CupCheck API" และเพิ่มใน doctor_() ของ DoctorVisit.gs:
 *   if (op === 'daily') return dcDaily_(req);   // แฟ้มรายคน: บันทึกประจำวัน + กราฟ
 *   if (op === 'care') return dcCare_(req);     // งานในเวร + ส่งเวรอัตโนมัติ + เหตุการณ์ผิดปกติ
 *   if (op === 'shiftok') return dcShiftOk_(req); // ความครบท้ายเวร ทั้งสาขา
 */
var DC_TTL = 600, DC_DAYS = 61, DC_FULL = 3;   // เก็บย่อ 61 วัน · ข้อความกิจกรรมรายช่วงเก็บ 3 วันล่าสุด
var DC_SLOTS = ['07:00-10:00', '10:00-13:00', '13:00-16:00', '16:00-19:00', '19:00-22:00', '22:00-01:00', '01:00-04:00', '04:00-07:00'];

/* บันทึกประจำวันทั้งสาขา (ย่อ) แคช 10 นาที
   29/12/69 (เช็กเว็บเช้า: งานในเวร 8-11 วิ) งานในเวร/ความครบท้ายเวร/AI สรุป ใช้แค่ 9 วันล่าสุด → dcLogNear_ อ่านเฉพาะท้ายแท็บ ไม่ต้องอ่าน 61 วันทุกครั้ง */
var DC_NEAR = 9;
function dcLogNear_(){
  var k = 'dcn2:' + BRANCH, hit = dvCGet_(k); if (hit) return hit;
  var out = dcLogRead_(DC_NEAR, 700); if (out.slots) dvCPutT_(k, out, DC_TTL); return out;
}
function dcLogAll_(fresh){
  var k = 'dcl1:' + BRANCH, hit = fresh ? null : dvCGet_(k); if (hit) return hit;
  var out = dcLogRead_(DC_DAYS, DV_TAIL); if (out.slots) dvCPutT_(k, out, DC_TTL); return out;
}
function dcLogRead_(days, step){
  var ss = dvSS_(), sh = ss.getSheetByName('Log_Daily_Report'); if (!sh || sh.getLastRow() < 2) return {rows:[], from:''};
  var h = dvHead_(sh), C = {n:dvIdx_(h, ['ชื่อคนไข้']), z:dvIdx_(h, ['Zone']), d:dvIdx_(h, ['Date']), w:dvIdx_(h, ['น้ำหนัก']), ev:dvIdx_(h, ['บันทึกเหตุการณ์']), pic:dvIdx_(h, ['รูปภาพแผล']),
    rp:dvIdx_(h, ['รายงาน(Day/Night)', 'รายงาน']), pr:dvIdx_(h, ['ชีพจร']), t:dvIdx_(h, ['วัดไข้']), rr:dvIdx_(h, ['อัตราการหายใจ']), sys:dvIdx_(h, ['BP SYS']), dia:dvIdx_(h, ['BP DIA']), o2:dvIdx_(h, ['Blood O2']),
    win:dvIdx_(h, ['Intake']), wout:dvIdx_(h, ['Output']), food:dvIdx_(h, ['ปริมาณอาหารที่ทาน']), hair:dvIdx_(h, ['สระผมล่าสุด']), bowel:dvIdx_(h, ['ถ่ายล่าสุด']), enema:dvIdx_(h, ['รายงานสวนถ่าย']),
    nail:dvIdx_(h, ['ตัดเล็บล่าสุด']), dtx:dvIdx_(h, ['Blood Sugar']), by:dvIdx_(h, ['Submited By', 'Submitted By']), nom:dvIdx_(h, ['ไม่ได้วัด']), imp:dvIdx_(h, ['เหตุการณ์สำคัญ']), out:dvIdx_(h, ['คนไข้ไม่อยู่']),
    sleep:dvIdx_(h, ['การนอน']), mood:dvIdx_(h, ['อารมณ์'])};
  var sl = DC_SLOTS.map(function(s){ return dvIdx_(h, [s + ' น.', s]); });
  var today = today_(), from = dvAddDay_(today, -(days - 1)), full = dvAddDay_(today, -(DC_FULL - 1)), p0 = from.split('-');
  var cut = new Date(Number(p0[0]), Number(p0[1]) - 1, Number(p0[2])).getTime() - 86400e3, rows = [];
  var s = function(r, c, n){ if (c < 0) return ''; var v = r[c]; if (v instanceof Date) return dvYmd_(v); return String(v == null ? '' : v).trim().slice(0, n || 120); };
  var num = function(r, c){ return c >= 0 ? dvNum_(r[c]) : null; };
  var wide = Math.max.apply(null, sl.concat(Object.keys(C).map(function(c){ return C[c]; }))) + 1;
  nrTail_(sh, C.d, cut, step, wide).forEach(function(r){
    var d = dvDate_(r[C.d]); if (!d) return; var ymd = dvYmd_(d); if (ymd < from || ymd > today) return;
    var nm = s(r, C.n); if (!nm) return;
    var o2 = num(r, C.o2), t = num(r, C.t), rp = s(r, C.rp);
    var o = {d:ymd, n:nm, z:s(r, C.z, 40), rp: /night|กลางคืน/i.test(rp) ? 'N' : 'D', food:s(r, C.food, 60), sleep:s(r, C.sleep, 60), mood:s(r, C.mood, 60),
      bowel:s(r, C.bowel, 20), enema:s(r, C.enema, 60), hair:s(r, C.hair, 20), nail:s(r, C.nail, 20), imp:s(r, C.imp, 200), ev:s(r, C.ev, 300), pic: C.pic >= 0 && String(r[C.pic] || '') ? 1 : 0,
      out: /true|ใช่|ไม่อยู่/i.test(s(r, C.out)) ? 1 : 0, nom: /true/i.test(s(r, C.nom)) ? 1 : 0, w:num(r, C.w), by:s(r, C.by, 40),
      sys:num(r, C.sys), dia:num(r, C.dia), pr:num(r, C.pr), rr:num(r, C.rr), o2: o2 != null && o2 > 100 ? null : o2, t: t != null && (t < 30 || t > 43) ? null : t,
      win:num(r, C.win), wout:num(r, C.wout), dtx:num(r, C.dtx)};
    if (ymd >= full) o.sl = sl.map(function(c){ return s(r, c, 300); });
    rows.push(o);
  });
  rows.sort(function(a, b){ return a.d < b.d ? -1 : a.d > b.d ? 1 : (a.rp < b.rp ? -1 : a.rp > b.rp ? 1 : 0); });
  return {rows:rows, from:from, slots:DC_SLOTS};
}

/* ---------- แฟ้มรายคน: บันทึกประจำวัน + กราฟ ---------- */
function dcDaily_(req){
  var name = String(req.name || '').trim(); if (!name) return {ok:false, error:'ไม่มีชื่อ'};
  var days = Math.max(1, Math.min(DC_DAYS, Number(req.days) || 7)), from = dvAddDay_(today_(), -(days - 1));
  var L = dcLogAll_(!!req.fresh), rows = L.rows.filter(function(o){ return o.d >= from && dvSame_(o.n, name); });
  var V = dvVitalsAll_(), vit = V.rows.filter(function(a){ return a[0].slice(0, 10) >= from && dvSame_(a[1], name); }).map(dvVRow_);
  return {ok:true, name:name, days:days, from:from, today:today_(), slots:L.slots, rows:rows, vitals:vit, branchTh:BRANCHES[BRANCH].th};
}

/* ---------- งานในเวร + ส่งเวรอัตโนมัติ + เหตุการณ์ผิดปกติ (ทั้งสาขา) ---------- */
var DC_LIM = {sys:[90, 160], dia:[50, 100], pr:[50, 110], o2:[94, 101], t:[35.5, 37.5], dtx:[70, 250]};
function dcCare_(req){
  var k = 'dcc1:' + BRANCH; if (!req.fresh){ var hit = dvCGet_(k); if (hit) return hit; }
  var T = Date.now(), nd = dvCHas_('nr2:' + BRANCH) ? [{}, 0] : nrNeed_(), t = nd[0]; Object.keys(SB_CARE).forEach(function(x){ t[x] = SB_CARE[x]; });
  if (!dvCHas_('dcn2:' + BRANCH)) t.Log_Daily_Report = 1500;
  if (!dvCHas_('dvv2:' + BRANCH) && !dvCHas_('dvn1:' + BRANCH)) t.Vitals_Log = 1000;
  var ok = sbLoad_(t, nd[1]), t1 = Date.now() - T;
  try{ var r = dcCareRun_(k, ok); r.ms.pre = t1; return r; } finally { sbOff_(); }
}
function dcCareRun_(k, fast){
  var T0 = Date.now(), ms = {fast:fast}, ss = dvSS_();
  var now = new Date(), nowS = Utilities.formatDate(now, TZ, 'yyyy-MM-dd HH:mm'), today = nowS.slice(0, 10), nowH = Number(nowS.slice(11, 13));
  var shiftNow = nowH >= 7 && nowH < 19 ? 'เช้า' : 'ดึก';
  var p0 = today.split('-'), dayStart = new Date(Number(p0[0]), Number(p0[1]) - 1, Number(p0[2])).getTime() - 86400e3;

  // ใครอยู่โซนไหน (Customer_Profile) — เหมือนสูตรผู้ป่วยN ในแอปสาขา: Active · Zone · ไม่ใช่ไม่อยู่ศูนย์ · เรียงเลขห้อง
  var pv = ss.getSheetByName('Customer_Profile').getDataRange().getValues(), ph = pv[0].map(function(x){ return String(x).trim(); });
  var iN = dvIdx_(ph, ['ชื่อคนไข้']), iA = dvIdx_(ph, ['Active/Not']), iZ = ph.indexOf('Zone'), iR = dvIdx_(ph, ['เลขห้อง']), iO = ph.indexOf('ไม่อยู่ศูนย์'), iD = ph.indexOf('วันที่เข้าพัก'), iG = ph.indexOf('กลุ่มห้อง');
  var people = [];
  for (var i = 1; i < pv.length; i++){
    var n = String(pv[i][iN] || '').trim(); if (!n || String(pv[i][iA]) !== 'Active' || (iD >= 0 && naBk_(pv[i][iD]))) continue;
    if (/^(center|ส่วนกลาง)/i.test(n) || (iZ >= 0 && n === String(pv[i][iZ] || '').trim())) continue;   // แถวโซน/ส่วนกลาง ไม่ใช่ผู้รับบริการ
    people.push({name:n, zone: iZ >= 0 ? String(pv[i][iZ] || '').trim() : '', room: iR >= 0 ? String(pv[i][iR] || '').trim() : '', grp: iG >= 0 ? String(pv[i][iG] || '').trim() : '',
      away: iO >= 0 && /true/i.test(String(pv[i][iO])) ? 1 : 0, iss:[]});
  }
  people.sort(function(a, b){ return a.zone.localeCompare(b.zone) || a.room.localeCompare(b.room, 'th', {numeric:true}); });
  var who = function(nm){ for (var j = 0; j < people.length; j++) if (people[j].name === nm || dvSame_(people[j].name, nm)) return people[j]; return null; };
  var add = function(nm, lvl, txt, src){ var p = who(nm); if (!p) return; if (!p.iss.some(function(x){ return x.t === txt; })) p.iss.push({l:lvl, t:txt, s:src}); };
  ms.prof = Date.now() - T0;

  var rowsOf = function(tab, cols, cutMs){
    var sh = ss.getSheetByName(tab); if (!sh || sh.getLastRow() < 2) return [];
    var h = dvHead_(sh), ix = {}; Object.keys(cols).forEach(function(c){ ix[c] = dvIdx_(h, cols[c]); }); if (ix.at < 0) return [];
    var out = [];
    nrTail_(sh, ix.at, cutMs, 300).forEach(function(r){ var d = dvDate_(r[ix.at]); if (!d || d.getTime() < cutMs) return; var o = {at:dvAt_(d), _r:r};
      Object.keys(ix).forEach(function(c){ if (c !== 'at') o[c] = ix[c] >= 0 ? String(r[ix[c]] == null ? '' : r[ix[c]]).trim() : ''; }); out.push(o); });
    return out;
  };

  // ---------- งานในเวร (เมนู 1–8 ของแอปสาขา) ----------
  var tasks = [], nr = null;
  try{ nr = nrAll_({}); }catch(e){ nr = {err:String(e && e.message || e)}; }
  ms.nr = Date.now() - T0;
  // 1 เริ่มเวร
  try{
    var ck = rowsOf('Shift_Checkin', {at:['เวลาบันทึก'], shift:['เวร'], zone:['Zone'], cnt:['ยอดคนไข้'], eq:['อุปกรณ์ครบ'], by:['ผู้รับเวร']}, dayStart).filter(function(o){ return o.at.slice(0, 10) === today; });
    tasks.push({k:'checkin', ic:'1️⃣', t:'เริ่มเวร ยอดและอุปกรณ์', n:ck.length, sub: ck.length ? ck.map(function(o){ return o.zone + ' ' + o.at.slice(11) + (o.by ? ' ' + o.by : '') + (/false|ไม่/i.test(o.eq) ? ' ⚠อุปกรณ์ไม่ครบ' : ''); }).slice(-6).join(' · ') : 'วันนี้ยังไม่มีการเริ่มเวร',
      st: ck.length ? 'ok' : 'warn', items: ck.map(function(o){ return [o.zone + ' · ' + o.shift, o.at.slice(11) + ' · ยอด ' + o.cnt + (o.by ? ' · ' + o.by : '')]; })});
  }catch(e){ tasks.push({k:'checkin', ic:'1️⃣', t:'เริ่มเวร ยอดและอุปกรณ์', err:String(e.message || e)}); }
  var fromNr = function(key, ic, title){ var s = nr && nr[key]; if (!s || s.err || nr.err) return {k:key, ic:ic, t:title, err:(s && s.err) || (nr && nr.err) || 'ไม่มีข้อมูล'};
    var rs = (s.rounds || []).filter(function(w){ return w.state !== 'wait'; }), late = (s.items || []).filter(function(x){ return x.state === 'late'; }).length, act = (s.items || []).filter(function(x){ return x.state !== 'out'; });
    return {k:key, ic:ic, t:title, sub: key === 'turn' ? (s.n ? 'ดูแลพลิกตัว ' + s.n + ' คน · ' + (act.length ? 'เกิน 2 ชม. ' + act.length + ' คน' : 'ครบ ✓') : 'ไม่มีบันทึกพลิกตัวใน 24 ชม.')
      : rs.length ? rs.map(function(w){ return w.round + ' ' + w.done + '/' + w.need; }).join(' · ') : 'ยังไม่ถึงรอบแรก', n:act.length, st: late ? 'bad' : act.length ? 'warn' : 'ok',
      items: act.map(function(x){ return [x.name + (x.room ? ' · ห้อง ' + x.room : ''), key === 'turn' ? 'ล่าสุด ' + x.last.slice(11) + ' (' + Math.floor(x.mins / 60) + ' ชม.)' : (x.round + ' · ' + (x.state === 'late' ? 'เลยเวลา' : 'ถึงเวลา'))]; })}; };
  tasks.push(fromNr('vit', '2️⃣', 'วัดสัญญาณชีพ'));
  tasks.push(fromNr('turn', '3️⃣', 'พลิกตัวทั้งโซน'));
  // 4 DTX · 7 I/O จาก Vitals_Log วันนี้
  var V = dvVitalsNear_(), vt = V.rows.filter(function(a){ return a[0].slice(0, 10) === today; });
  var dtx = vt.filter(function(a){ return a[8] != null; }), io = vt.filter(function(a){ return a[9] != null || a[10] != null; });
  tasks.push({k:'dtx', ic:'4️⃣', t:'DTX วันนี้', n:dtx.length, sub: dtx.length ? dtx.length + ' ครั้ง · ' + dcUniq_(dtx.map(function(a){ return a[1]; })).length + ' คน' : 'วันนี้ยังไม่มี DTX', st:'ok',
    items: dtx.map(function(a){ return [a[1], a[0].slice(11) + ' · ' + a[8] + ' mg/dL' + (a[11] ? ' · ' + a[11] : '')]; })});
  tasks.push(fromNr('meal', '5️⃣', 'อาหารวันนี้ (รูป)'));
  tasks.push(fromNr('med', '6️⃣', 'ให้ยาวันนี้'));
  tasks.push({k:'io', ic:'7️⃣', t:'น้ำเข้า-น้ำออกวันนี้', n:io.length, sub: io.length ? dcUniq_(io.map(function(a){ return a[1]; })).length + ' คน · ' + io.length + ' ครั้ง' : 'วันนี้ยังไม่มีบันทึก I/O', st:'ok',
    items: io.map(function(a){ return [a[1], a[0].slice(11) + ' · เข้า ' + (a[9] || 0) + ' / ออก ' + (a[10] || 0) + ' ml']; })});
  // 8 สุขลักษณะ
  try{
    var hy = rowsOf('Hygiene_Checklist', {at:['วันที่'], name:['ชื่อคนไข้'], shift:['เวร'], by:['ผู้ทำ']}, dayStart).filter(function(o){ return o.at.slice(0, 10) === today; });
    var hsh = ss.getSheetByName('Hygiene_Checklist'), hh = hsh ? dvHead_(hsh) : [], jobs = ['แปรงฟัน', 'เช็ดตัว', 'อาบน้ำ', 'สระผม', 'ตัดเล็บ', 'เปลี่ยนผ้าปู'], cnt = {};
    hy.forEach(function(o){ jobs.forEach(function(j){ var c = hh.indexOf(j); if (c >= 0 && /true|✓|ทำ/i.test(String(o._r[c]))) cnt[j] = (cnt[j] || 0) + 1; }); });
    tasks.push({k:'hyg', ic:'8️⃣', t:'งานสุขลักษณะ', n:hy.length, sub: hy.length ? jobs.filter(function(j){ return cnt[j]; }).map(function(j){ return j + ' ' + cnt[j]; }).join(' · ') || hy.length + ' รายการ' : 'วันนี้ยังไม่มีบันทึก', st:'ok',
      items: hy.map(function(o){ return [o.name, o.shift + ' · ' + jobs.filter(function(j){ var c = hh.indexOf(j); return c >= 0 && /true|✓|ทำ/i.test(String(o._r[c])); }).join(', ') + (o.by ? ' · ' + o.by : '')]; })});
  }catch(e){ tasks.push({k:'hyg', ic:'8️⃣', t:'งานสุขลักษณะ', err:String(e.message || e)}); }
  // บันทึกประจำวัน (Log_Daily_Report) วันนี้
  var L = dcLogNear_(), lt = L.rows.filter(function(o){ return o.d === today; }), done = {};
  lt.forEach(function(o){ done[o.n] = (done[o.n] || '') + o.rp; });
  var here = people.filter(function(p){ return !p.away; }), dD = here.filter(function(p){ return Object.keys(done).some(function(n){ return dvSame_(n, p.name) && done[n].indexOf('D') >= 0; }); }).length;
  var dN = here.filter(function(p){ return Object.keys(done).some(function(n){ return dvSame_(n, p.name) && done[n].indexOf('N') >= 0; }); }).length;
  tasks.unshift({k:'daily', ic:'📝', t:'บันทึกประจำวัน (รายงาน NA)', n: here.length - dD, sub:'กลางวัน ' + dD + '/' + here.length + ' · กลางคืน ' + dN + '/' + here.length, st: nowH >= 17 && dD < here.length ? 'warn' : 'ok',
    items: here.filter(function(p){ return !Object.keys(done).some(function(n){ return dvSame_(n, p.name) && done[n].indexOf('D') >= 0; }); }).map(function(p){ return [p.name + (p.room ? ' · ห้อง ' + p.room : ''), (p.zone || '') + ' · ยังไม่มีรายงานกลางวัน']; })});
  ms.tasks = Date.now() - T0;

  // ---------- เรื่องที่ต้องส่งเวร (ดึงอัตโนมัติ) ----------
  try{
    var vlast = {};   // สัญญาณชีพผิดปกติ 24 ชม. ล่าสุดของแต่ละคน
    var d24 = Utilities.formatDate(new Date(now.getTime() - 24 * 3600e3), TZ, 'yyyy-MM-dd HH:mm');
    V.rows.forEach(function(a){ if (a[0] >= d24) vlast[a[1]] = a; });
    Object.keys(vlast).forEach(function(nm){ var a = vlast[nm], bad = [];
      if (a[2] != null && (a[2] >= DC_LIM.sys[1] || a[2] < DC_LIM.sys[0])) bad.push('BP ' + a[2] + '/' + (a[3] || '-'));
      else if (a[3] != null && a[3] >= DC_LIM.dia[1]) bad.push('BP ' + (a[2] || '-') + '/' + a[3]);
      if (a[4] != null && (a[4] >= DC_LIM.pr[1] || a[4] < DC_LIM.pr[0])) bad.push('ชีพจร ' + a[4]);
      if (a[6] != null && a[6] < DC_LIM.o2[0]) bad.push('O₂ ' + a[6] + '%');
      if (a[7] != null && a[7] >= DC_LIM.t[1]) bad.push('ไข้ ' + a[7]);
      if (a[8] != null && (a[8] >= DC_LIM.dtx[1] || a[8] < DC_LIM.dtx[0])) bad.push('DTX ' + a[8]);
      if (bad.length) add(nm, 'warn', bad.join(' · ') + ' (' + a[0].slice(11) + ')', 'vit'); });
    // บันทึกประจำวันวันนี้/เมื่อวาน: เหตุการณ์สำคัญ กินน้อย นอนไม่หลับ อารมณ์ ไม่ถ่าย
    var y1 = dvAddDay_(today, -1), byP = {};
    L.rows.forEach(function(o){ if (o.d >= y1) byP[o.n] = o; });
    Object.keys(byP).forEach(function(nm){ var o = byP[nm];
      if (o.imp && !/^(ไม่มี|-|ปกติ)$/.test(o.imp)) add(nm, 'bad', 'เหตุการณ์: ' + o.imp, 'daily');
      if (o.ev) add(nm, 'info', 'บันทึก: ' + o.ev.slice(0, 120), 'daily');
      if (/น้อย|ไม่ทาน|ไม่กิน|ปฏิเสธ/.test(o.food)) add(nm, 'warn', 'อาหาร: ' + o.food, 'daily');
      if (/ไม่หลับ|ตื่นบ่อย|หลับๆตื่นๆ|นอนไม่/.test(o.sleep)) add(nm, 'info', 'การนอน: ' + o.sleep, 'daily');
      if (o.mood && /หงุดหงิด|ซึม|สับสน|ก้าวร้าว|เศร้า|กระวนกระวาย/.test(o.mood)) add(nm, 'info', 'อารมณ์: ' + o.mood, 'daily');
      var bd = dvDate_(o.bowel); if (bd){ var gap = Math.round((Utilities.parseDate(today, TZ, 'yyyy-MM-dd').getTime() - Utilities.parseDate(dvYmd_(bd), TZ, 'yyyy-MM-dd').getTime()) / 864e5); if (gap >= 3) add(nm, 'warn', 'ไม่ถ่าย ' + gap + ' วัน (ล่าสุด ' + dvYmd_(bd).slice(5) + ')', 'daily'); }
    });
    if (nr && !nr.err){
      (nr.med.items || []).forEach(function(x){ if (x.state === 'late') add(x.name, 'bad', 'ยามื้อ' + x.round + ' ยังไม่บันทึก', 'med'); });
      (nr.turn.items || []).forEach(function(x){ if (x.state === 'late') add(x.name, 'warn', 'พลิกตัวล่าสุด ' + x.last.slice(11) + ' (' + Math.floor(x.mins / 60) + ' ชม.)', 'turn'); });
      (nr.vit.items || []).forEach(function(x){ if (x.state === 'late') add(x.name, 'info', 'สัญญาณชีพ' + x.round + ' ยังไม่วัด', 'vit'); });
    }
    // ออกนอกศูนย์
    // เอาเฉพาะรายการล่าสุดของแต่ละคน ภายใน 3 วัน (แถวเก่าที่ไม่ได้ลงเวลากลับไม่นับ)
    var lastOut = {}, d3 = Utilities.formatDate(new Date(now.getTime() - 3 * 86400e3), TZ, 'yyyy-MM-dd HH:mm');
    rowsOf('Patient_Out', {at:['เวลาออก'], name:['ชื่อคนไข้'], back:['เวลากลับ'], where:['ไปที่'], kind:['ประเภท']}, dayStart - 4 * 86400e3).forEach(function(o){
      if (o.at > nowS || !o.name) return; if (!lastOut[o.name] || o.at > lastOut[o.name].at) lastOut[o.name] = o; });
    Object.keys(lastOut).forEach(function(nm){ var o = lastOut[nm]; if (o.at < d3) return;
      var b = o.back ? dvDate_(o.back) : null; if (b && Utilities.formatDate(b, DVTZ, 'yyyy-MM-dd HH:mm') <= nowS) return;
      var p = who(nm); if (p) { p.out = 1; p.iss = p.iss.filter(function(x){ return x.s !== 'med' && x.s !== 'turn' && x.s !== 'vit' || x.t.indexOf('ยังไม่') < 0 && x.t.indexOf('พลิกตัวล่าสุด') < 0; }); }
      add(nm, 'info', (String(o.kind || '').replace(/^\W+\s*/, '') || 'ออกนอกศูนย์') + (o.where ? ' · ' + o.where : '') + ' ตั้งแต่ ' + o.at.slice(5), 'out'); });
  }catch(e){ ms.issErr = String(e && e.message || e); }
  ms.iss = Date.now() - T0;

  // ---------- ส่งเวรที่ลงในแอปสาขา (Handover_Round 2 วันล่าสุด) ----------
  var rounds = [];
  try{
    var hs = ss.getSheetByName('Handover_Round');
    if (hs && hs.getLastRow() >= 2){
      var hh2 = dvHead_(hs), H = {at:hh2.indexOf('เวลาบันทึก'), zone:hh2.indexOf('Zone'), room:hh2.indexOf('ห้อง'), shift:hh2.indexOf('เวร'), from:hh2.indexOf('ผู้ส่งเวร'), to:hh2.indexOf('ผู้รับเวร'), bed:hh2.indexOf('ตรวจข้างเตียงร่วมกันแล้ว'), note:hh2.indexOf('หมายเหตุ')};
      dvTail_(hs, H.at, dayStart - 86400e3, 400).forEach(function(r){ var d = dvDate_(r[H.at]); if (!d || d.getTime() < dayStart - 86400e3) return;
        var pts = []; for (var c = 1; c <= 30; c++){ var pi = hh2.indexOf('ผู้ป่วย' + c); if (pi < 0) break; var pn = String(r[pi] || '').trim(); if (!pn) continue;
          pts.push({n:pn, st:String(r[hh2.indexOf('สถานะ' + c)] || ''), t:String(r[hh2.indexOf('เรื่อง' + c)] || '').slice(0, 300)}); }
        rounds.push({at:Utilities.formatDate(d, DVTZ, 'yyyy-MM-dd HH:mm'), zone:String(r[H.zone] || ''), room:String(H.room >= 0 ? r[H.room] || '' : ''), shift:String(r[H.shift] || ''), from:String(r[H.from] || ''), to:String(r[H.to] || ''),
          bed: /true/i.test(String(r[H.bed])), note:String(H.note >= 0 ? r[H.note] || '' : '').slice(0, 300), pts:pts}); });
      rounds.sort(function(a, b){ return a.at < b.at ? 1 : -1; });
    }
  }catch(e){ ms.hoErr = String(e && e.message || e); }

  // ---------- เหตุการณ์ผิดปกติ 7 วัน (เหตุการณ์สำคัญ / บันทึกเหตุการณ์ / มีรูปแผล) ----------
  var d7 = dvAddDay_(today, -6), inc = [];
  L.rows.forEach(function(o){ if (o.d < d7) return; var imp = o.imp && !/^(ไม่มี|-|ปกติ)$/.test(o.imp);
    if (imp || o.pic) inc.push({d:o.d, n:o.n, z:o.z, rp:o.rp, imp: imp ? o.imp : '', ev:o.ev, pic:o.pic}); });
  inc.sort(function(a, b){ return a.d < b.d ? 1 : -1; });

  var zones = {};
  people.forEach(function(p){ var z = p.zone || 'ไม่ระบุโซน'; (zones[z] = zones[z] || []).push(p); });
  var res = {ok:true, branch:BRANCH, branchTh:BRANCHES[BRANCH].th, at:nowS, today:today, shift:shiftNow, tasks:tasks, zones:zones, rounds:rounds.slice(0, 20), incidents:inc.slice(0, 60), ms:ms};
  ms.all = Date.now() - T0;
  dvCPutT_(k, res, DC_TTL);
  return res;
}
function dcUniq_(a){ var s = {}; return a.filter(function(x){ if (s[x]) return false; s[x] = 1; return true; }); }
function dcTest(){ ['Victory', 'Srinakarin', 'Rama3'].forEach(function(b){ BRANCH = b; DVTZ = TZ; var r = dcCare_({fresh:1}), z = Object.keys(r.zones);
  console.log(b + ' ' + JSON.stringify({ms:r.ms, zones:z.map(function(k){ return k + ':' + r.zones[k].length + '/' + r.zones[k].filter(function(p){ return p.iss.length; }).length; }), tasks:r.tasks.map(function(t){ return t.k + ' ' + (t.err || t.sub); }), rounds:r.rounds.length, inc:r.incidents.length}));
  var d = dcDaily_({name: r.zones[z[0]][0].name, days:7}); console.log(b + ' daily ' + d.name + ' rows ' + d.rows.length + ' vit ' + d.vitals.length); }); }

/* ---------- ความครบท้ายเวร (20/12/2569 Note: "เช็ครายคนมันช้า" → ดูทั้งสาขาในจอเดียว) ----------
   แถว = โซน · คอลัมน์ = เวรปัจจุบัน + 7 เวรก่อนหน้า · ช่อง = V/S ครบกี่คน · I/O ครบกี่คน (เฉพาะคนที่มี I/O ใน 7 วัน) · ขับถ่าย (รายงานเวรดึก: ไม่ถ่าย ≥3 วัน / ไม่ได้ลง) · ใครลงเวรนั้น
   I/O ใช้คอลัมน์ "เวร I/O" ของแถว (เวรดึกมักลงตอน ~07:30 เช้าวันถัดไป → นับเป็นคืนก่อน) · ดูอย่างเดียว */
function dcShiftOk_(req){
  var k = 'dco1:' + BRANCH; if (!req.fresh){ var hit = dvCGet_(k); if (hit) return hit; }
  var T0 = Date.now(), ss = dvSS_(), NS = 8;
  var pv = ss.getSheetByName('Customer_Profile').getDataRange().getValues(), ph = pv[0].map(function(x){ return String(x).trim(); });
  var iN = dvIdx_(ph, ['ชื่อคนไข้']), iA = dvIdx_(ph, ['Active/Not']), iZ = ph.indexOf('Zone'), iR = dvIdx_(ph, ['เลขห้อง']), iO = ph.indexOf('ไม่อยู่ศูนย์'), iD = ph.indexOf('วันที่เข้าพัก');
  var people = [], byName = {};
  for (var i = 1; i < pv.length; i++){
    var n = String(pv[i][iN] || '').trim(); if (!n || String(pv[i][iA]) !== 'Active' || (iD >= 0 && naBk_(pv[i][iD]))) continue;
    var z = iZ >= 0 ? String(pv[i][iZ] || '').trim() : ''; if (!z || /^(center|ส่วนกลาง)/i.test(n) || n === z) continue;
    var p = {name:n, zone:z, room: iR >= 0 ? String(pv[i][iR] || '').trim() : '', away: iO >= 0 && /true/i.test(String(pv[i][iO])) ? 1 : 0};
    people.push(p); byName[n] = p;
  }
  var who = function(nm){ nm = String(nm || '').trim(); if (!nm) return null; if (byName[nm]) return byName[nm];
    for (var j = 0; j < people.length; j++) if (dvSame_(people[j].name, nm)) return (byName[nm] = people[j]); return (byName[nm] = null); };

  var now = new Date(), nowS = Utilities.formatDate(now, TZ, 'yyyy-MM-dd HH'), today = nowS.slice(0, 10), H = Number(nowS.slice(11, 13));
  var cur = H >= 7 && H < 19 ? today + '|D' : (H < 7 ? dvAddDay_(today, -1) : today) + '|N', keys = [cur];
  while (keys.length < NS){ var a = keys[keys.length - 1].split('|'); keys.push(a[1] === 'N' ? a[0] + '|D' : dvAddDay_(a[0], -1) + '|N'); }
  var keyOf = function(d, slot){ var s = Utilities.formatDate(d, TZ, 'yyyy-MM-dd HH'), y = s.slice(0, 10), h = Number(s.slice(11, 13));
    if (slot){ if (/night|ดึก/i.test(slot)) return (h < 13 ? dvAddDay_(y, -1) : y) + '|N'; if (/day|เช้า/i.test(slot)) return y + '|D'; }
    return h >= 7 && h < 19 ? y + '|D' : (h < 7 ? dvAddDay_(y, -1) : y) + '|N'; };

  // สัญญาณชีพ + I/O (Vitals_Log ย้อน 8 วัน)
  var vs = ss.getSheetByName('Vitals_Log'), vh = dvHead_(vs);
  var V = {t:dvIdx_(vh, ['เวลาวัด']), n:dvIdx_(vh, ['ชื่อคนไข้']), sys:dvIdx_(vh, ['ความดันบน']), pr:dvIdx_(vh, ['ชีพจร']), o2:dvIdx_(vh, ['ออกซิเจน']), tp:dvIdx_(vh, ['อุณหภูมิ']),
    win:dvIdx_(vh, ['น้ำเข้า (ml)', 'น้ำเข้า']), wout:dvIdx_(vh, ['น้ำออก (ml)', 'น้ำออก']), by:dvIdx_(vh, ['ผู้วัด']), sl:dvIdx_(vh, ['เวร I/O'])};
  var from = dvAddDay_(today, -8), p0 = from.split('-'), cut = new Date(Number(p0[0]), Number(p0[1]) - 1, Number(p0[2])).getTime();
  var C = {}, iop = {}, val = function(r, c){ return c >= 0 && String(r[c] == null ? '' : r[c]).trim() !== ''; };
  dvTail_(vs, V.t, cut, 6000).forEach(function(r){
    var d = dvDate_(r[V.t]); if (!d || d.getTime() < cut) return; var p = who(r[V.n]); if (!p) return;
    var io = val(r, V.win) || val(r, V.wout), v = val(r, V.sys) || val(r, V.pr) || val(r, V.o2) || val(r, V.tp);
    if (io) iop[p.name] = 1;
    var kk = keyOf(d, io && V.sl >= 0 ? String(r[V.sl] || '') : ''), c = C[p.zone + '#' + kk] || (C[p.zone + '#' + kk] = {vs:{}, io:{}, by:{}});
    if (v) c.vs[p.name] = 1; if (io) c.io[p.name] = 1;
    var b = V.by >= 0 ? String(r[V.by] || '').trim() : ''; if (b) c.by[b] = (c.by[b] || 0) + 1;
  });
  // ขับถ่าย จากรายงาน NA กลางคืน (แถววันที่ D = คืน D-1)
  var BW = {};
  dcLogNear_().rows.forEach(function(o){   // รายงานกลางคืนลงวันละครั้ง ใช้แคช 10 นาทีร่วมกับงานในเวร (ปุ่ม ↻ ไม่ต้องอ่านใหม่ทั้งแท็บ)
    if (o.rp !== 'N' || o.d < from) return; var p = who(o.n); if (!p) return;
    var kk = dvAddDay_(o.d, -1) + '|N', b = BW[p.zone + '#' + kk] || (BW[p.zone + '#' + kk] = {got:{}, old:[], none:[]});
    if (b.got[p.name]) return; b.got[p.name] = 1;
    var bs = String(o.bowel || '').trim(), bdt = /^\d{4}-\d{2}-\d{2}/.test(bs) ? null : dvDate_(bs), by = /^\d{4}-\d{2}-\d{2}/.test(bs) ? bs.slice(0, 10) : (bdt ? dvYmd_(bdt) : '');
    if (!by) { b.none.push(p.name); return; }
    var days = Math.round((new Date(o.d + 'T12:00:00+07:00').getTime() - new Date(by + 'T12:00:00+07:00').getTime()) / 86400e3);
    if (days >= 3) b.old.push([p.name, days]);
  });

  var zones = {}; people.forEach(function(p){ (zones[p.zone] = zones[p.zone] || []).push(p); });
  var out = Object.keys(zones).sort().map(function(z){
    var ps = zones[z].filter(function(p){ return !p.away; }), names = ps.map(function(p){ return p.name; }), ion = names.filter(function(n){ return iop[n]; });
    return {z:z, n:ps.length, away:zones[z].length - ps.length, cells: keys.map(function(kk){
      var c = C[z + '#' + kk] || {vs:{}, io:{}, by:{}}, b = BW[z + '#' + kk];
      var vsm = names.filter(function(n){ return !c.vs[n]; }), iom = ion.filter(function(n){ return !c.io[n]; });
      var by = Object.keys(c.by).sort(function(x, y){ return c.by[y] - c.by[x]; }).slice(0, 4);
      return {k:kk, vs:[names.length - vsm.length, names.length], vsm:vsm, io:[ion.length - iom.length, ion.length], iom:iom, by:by,
        bw: kk.slice(-1) === 'N' && b ? {n:Object.keys(b.got).length, old:b.old, none:b.none} : null};
    })};
  });
  var res = {ok:true, branch:BRANCH, branchTh:BRANCHES[BRANCH].th, at:Utilities.formatDate(now, TZ, 'yyyy-MM-dd HH:mm'), keys:keys, cur:cur, zones:out, ms:Date.now() - T0};
  dvCPutT_(k, res, 300); return res;
}
