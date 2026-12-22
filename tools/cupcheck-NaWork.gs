/**
 * NaWork.gs — งาน NA บนเว็บ (เพิ่มทางเลือก ไม่แทนแอปสาขา) · 22/12/2569
 * ชุดแรก: ② วัดสัญญาณชีพ ④ DTX ⑦ I/O (แท็บ Vitals_Log) และ ③ พลิกตัวทั้งโซน (แท็บ Turning_Round) ของชีตสาขา
 *   เขียนแถวแบบเดียวกับที่แอปสาขาเขียน แอปสาขาจึงเห็นทันที และงานอัตโนมัติเดิมทำต่อได้เหมือนกัน:
 *   - สคริปต์ LINE ของสาขา (tick5 ทุก 5 นาที → naExplodeTurning_) แตกรอบพลิกตัวเป็นรายคนลง Turning_Log ให้ "เฉพาะคนที่มีรูป"
 *   - ใบรายงานประจำวันในแอปสาขาดึงค่าสัญญาณชีพล่าสุดจาก Vitals_Log เอง (ค่า Initial value = ANY(...))
 *   - ไม่มีบอท AppSheet ที่ผูกกับแท็บเหล่านี้ (ตรวจแอป VICTORY 22/12/69)
 * สิทธิ์ NA: แท็บ NA_Users ในชีตระบบยา · NA ขอเข้าใช้เอง → พยาบาล (Cup_LineUsers approved) หรือ CS/แอดมิน (เบิกของ Web_Users) ของสาขาอนุมัติ
 *   ไม่ได้ใช้เว็บเกิน 15 วัน → สถานะ inactive เอง (กันลืมเอาคนลาออกออก) · อนุมัติใหม่ได้
 * ข้อความพิมพ์เอง (หมายเหตุ) ห้ามมีตัวอักษรพม่า เพราะอาจไปถึงญาติ
 * ติดตั้ง: เพิ่มไฟล์นี้ในโปรเจกต์ "UWC CupCheck API" และใน doPost (Code.gs) หลังบรรทัด var who = verify_(req.idToken);
 *   if (a === 'na') return json_(na_(who, req));   // 22/12/69 งาน NA (NaWork.gs) — ตรวจสิทธิ์เองในไฟล์นี้
 */
var NA_TAB = 'NA_Users', NA_HEAD = ['LineUserId', 'LineName', 'สาขา', 'ชื่อ', 'เบอร์', 'สถานะ', 'ขอเมื่อ', 'อนุมัติโดย', 'อนุมัติเมื่อ', 'ใช้ล่าสุด'];
var NA_IDLE_DAYS = 15, NA_SUP_ID = '1XdgallcOA_lAlMei3UJ_DOza8yjYMmwI2hbs-WIIFg4';
var NA_POSE = ['นอนหงาย (On back / ပက်လက်)', 'ตะแคงซ้าย (Left side / ဘယ်ဘက်စောင်း)', 'ตะแคงขวา (Right side / ညာဘက်စောင်း)', 'ศีรษะสูง/นั่ง (Head up, sitting / ခေါင်းမြင့်၊ ထိုင်)', '🚫 ปฏิเสธพลิกตัว (Refused / ငြင်းဆို)', '🏠 ไม่อยู่ในห้อง (Not here / မရှိ)'];
var NA_IO = ['เวรเช้า (Day)', 'เวรดึก (Night)'];
var NA_IMG = {Vitals_Log:['รูป', 'รูปชีพจร', 'รูปออกซิเจน', 'รูปอุณหภูมิ', 'รูป DTX'], Turning_Round:['รูป'], Meal_Log:['รูป', 'รูปหลังทาน'],
  Med_Log:['รูปก่อนอาหาร', 'รูปก่อนอาหาร2', 'รูปหลังอาหาร', 'รูปหลังอาหาร2', 'รูปพ่นยา/หยอดตา'], Shift_Checkin:['รูปอุปกรณ์', 'รูปอุปกรณ์ 2', 'รูปอุปกรณ์ 3']};
/* 22/12/69 ชุดที่ 2: ค่า enum ตรงกับแอปสาขา (อ่านจาก app def VICTORY) */
var NA_MEAL = ['เช้า', 'กลางวัน', 'ของว่าง', 'เย็น', 'ดึก'], NA_EAT = ['หมด', 'เกินครึ่ง', 'ครึ่งหนึ่ง', 'น้อยกว่าครึ่ง', 'ไม่ทาน'], NA_FEED = ['ฟีดครบ', 'ฟีดไม่ครบ', 'งดฟีด'];
var NA_MEDM = ['เช้า', 'กลางวัน', 'เย็น', 'ก่อนนอน'], NA_MEDS = ['ก่อนอาหาร (Before meal)', 'หลังอาหาร (After meal)', 'พ่นยา/หยอดตา (Inhaler/eye drops)', 'ไม่เกี่ยวกับอาหาร (Not meal-related)'];
var NA_HYG = ['แปรงฟัน', 'เช็ดตัว', 'อาบน้ำ', 'สระผม', 'ตัดเล็บ', 'เปลี่ยนผ้าปู', 'เปลี่ยนผ้าห่ม', 'ทาโลชั่น/ครีม'];
var NA_SHIFT = ['🌞 เวรเช้า', '🌙 เวรดึก'], NA_EQ = ['เครื่องวัดความดัน', 'ปรอทวัดไข้', 'เครื่องวัด O2 ปลายนิ้ว', 'ไฟฉาย', 'เครื่องดูดเสมหะ แรงดันปกติ', 'Ambu bag', 'รีโมทแอร์'];
var NA_O2 = ['เต็ม', 'มากกว่าครึ่ง', 'น้อยกว่าครึ่ง ⚠️', 'ต้องเปลี่ยน 🔴', 'ไม่มีในโซน'], NA_AMBU = ['ครบทุกคน', 'ไม่ครบ ⚠️'], NA_HAND = ['ดึก→เช้า', 'เช้า→ดึก'];

function na_(who, req){
  var sub = String(req.sub || 'me');
  var me = naMe_(who);
  if (sub === 'me') return naMeOut_(who, me);
  if (sub === 'request') return naRequest_(who, req);
  if (sub === 'users' || sub === 'decide'){ if (!me.approver) throw new Error('เฉพาะพยาบาลหรือ CS'); return sub === 'users' ? naUsers_(me) : naDecide_(me, req); }
  if (!me.canWork) throw new Error(me.na && me.na.st === 'inactive' ? 'สิทธิ์หมดเพราะไม่ได้ใช้เกิน ' + NA_IDLE_DAYS + ' วัน ให้พยาบาลหรือ CS อนุมัติใหม่' : 'ยังไม่ได้รับอนุมัติ');
  if (me.na && me.na.st === 'approved') naTouch_(who.sub, me.na);
  if (me.na && me.na.br && me.na.br !== BRANCH) throw new Error('บัญชีนี้ได้รับอนุมัติเฉพาะสาขา' + (BRANCHES[me.na.br] ? BRANCHES[me.na.br].th : me.na.br));
  if (sub === 'zone') return naZone_(req);
  if (sub === 'pos') return naPos_();
  if (sub === 'photo') return naPhoto_(req);
  if (sub === 'savevs') return naSaveVs_(me, req);
  if (sub === 'saveturn') return naSaveTurn_(me, req);
  if (sub === 'stat') return naStat_();
  if (sub === 'savemeal') return naSaveMeal_(me, req);
  if (sub === 'savemed') return naSaveMed_(me, req);
  if (sub === 'savehyg') return naSaveHyg_(me, req);
  if (sub === 'saveshift') return naSaveShift_(me, req);
  if (sub === 'savehand') return naSaveHand_(me, req);
  if (sub === 'last') return naLast_(me, req);
  if (sub === 'edit') return naEdit_(me, req);
  if (sub === 'turnhist') return naTurnHist_(req);
  if (sub === 'img') return naImg_(req);
  return {ok:false, error:'ไม่รู้จักคำสั่ง ' + sub};
}

/* ---------- สิทธิ์ ---------- */
function naSheet_(){ var s = ss_(), sh = s.getSheetByName(NA_TAB); if (!sh){ sh = s.insertSheet(NA_TAB); sh.appendRow(NA_HEAD); } return sh; }
function naRows_(){
  var sh = naSheet_(), v = sh.getDataRange().getValues(), h = v[0].map(String), I = {}; NA_HEAD.forEach(function(k){ I[k] = h.indexOf(k); });
  var out = []; for (var i = 1; i < v.length; i++){ var r = v[i], id = String(r[I.LineUserId] || ''); if (!id) continue;
    out.push({row:i + 1, id:id, line:String(r[I.LineName] || ''), br:String(r[I['สาขา']] || ''), name:String(r[I['ชื่อ']] || ''), phone:String(r[I['เบอร์']] || ''), st:String(r[I['สถานะ']] || ''),
      at:naTxt_(r[I['ขอเมื่อ']]), by:String(r[I['อนุมัติโดย']] || ''), ok:naTxt_(r[I['อนุมัติเมื่อ']]), last:naTxt_(r[I['ใช้ล่าสุด']])}); }
  return {sh:sh, I:I, rows:out};
}
function naTxt_(v){ return v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd HH:mm') : String(v || ''); }
function naNowTxt_(){ return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'); }
function naIdle_(r){ var t = r.last || r.ok || r.at; if (!t) return false; var d = new Date(t.replace(' ', 'T') + ':00+07:00'); return !isNaN(d) && Date.now() - d.getTime() > NA_IDLE_DAYS * 86400e3; }
/* พยาบาล = ระบบยา Cup_LineUsers approved · CS/แอดมิน = เบิกของ Web_Users approved */
function naApprover_(sub){
  var u = userRow_(sub); if (u && u.Status === 'approved') return {kind: u.StaffID === 'ADMIN' ? 'แอดมิน' : 'พยาบาล', name: String(u.StaffName || ''), admin: u.StaffID === 'ADMIN'};
  var c = CacheService.getScriptCache(), k = 'nasup:' + sub, hit = c.get(k); if (hit) { var o = JSON.parse(hit); return o.kind ? o : null; }
  var res = {};
  try{
    var sh = SpreadsheetApp.openById(NA_SUP_ID).getSheetByName('Web_Users'), v = sh.getDataRange().getValues(), h = v[0].map(String);
    var iId = h.indexOf('LineUserId'), iR = h.indexOf('บทบาท'), iS = h.indexOf('สถานะ'), iN = h.indexOf('ชื่อ');
    for (var i = 1; i < v.length; i++) if (String(v[i][iId]) === sub && String(v[i][iS]) === 'approved' && /CS|แอดมิน/.test(String(v[i][iR]))){ res = {kind:String(v[i][iR]), name:String(v[i][iN] || ''), admin:/แอดมิน/.test(String(v[i][iR]))}; break; }
  }catch(e){}
  try{ c.put(k, JSON.stringify(res), 300); }catch(e){}
  return res.kind ? res : null;
}
function naMe_(who){
  var ap = naApprover_(who.sub), na = null;
  var c = CacheService.getScriptCache(), k = 'nau:' + who.sub, hit = c.get(k);
  if (hit) na = JSON.parse(hit) || null;
  else { naRows_().rows.forEach(function(r){ if (r.id === who.sub) na = r; }); try{ c.put(k, JSON.stringify(na), 120); }catch(e){} }
  if (na && na.st === 'approved' && naIdle_(na)){ naSet_(na.row, {'สถานะ':'inactive'}); na.st = 'inactive'; naBust_(who.sub); }
  return {ap:ap, approver:!!ap, na:na, canWork: !!ap || !!(na && na.st === 'approved')};
}
function naBust_(sub){ try{ CacheService.getScriptCache().remove('nau:' + sub); }catch(e){} }
function naSet_(row, o){ var R = naRows_(); Object.keys(o).forEach(function(k){ if (R.I[k] >= 0) R.sh.getRange(row, R.I[k] + 1).setValue(o[k]); }); }
function naTouch_(sub, na){   // จำเวลาใช้ล่าสุด ไม่เกินชั่วโมงละครั้ง
  var c = CacheService.getScriptCache(), k = 'natouch:' + sub; if (c.get(k)) return;
  try{ naSet_(na.row, {'ใช้ล่าสุด':naNowTxt_()}); c.put(k, '1', 3600); naBust_(sub); }catch(e){}
}
function naStaff_(){   // ชื่อเล่น NA ที่ยังทำงานของสาขา (แท็บ Staff ของแอปสาขา)
  try{ var v = dvSS_().getSheetByName('Staff').getDataRange().getValues(), h = v[0].map(String), iN = h.indexOf('ชื่อ'), iP = h.indexOf('ตำแหน่ง'), iA = h.indexOf('ยังทำงานอยู่'), out = [];
    for (var i = 1; i < v.length; i++){ var n = String(v[i][iN] || '').trim(); if (!n || !/true/i.test(String(v[i][iA]))) continue; if (iP >= 0 && !/NA|CG|ผู้ช่วย/i.test(String(v[i][iP]))) continue; out.push(n); }
    return dcUniq_(out).sort(function(a, b){ return a.localeCompare(b, 'th'); }); }catch(e){ return []; }
}
function naMeOut_(who, me){
  var na = me.na;
  return {ok:true, line:who.name, approver:me.approver, apKind: me.ap ? me.ap.kind : '', apName: me.ap ? me.ap.name : '', admin: !!(me.ap && me.ap.admin), canWork:me.canWork,
    st: na ? na.st : 'none', name: na ? na.name : (me.ap ? me.ap.name : ''), br: na ? na.br : '', staff: (na && na.st === 'approved') || (me.approver && !na) ? [] : naStaff_(), idle:NA_IDLE_DAYS,
    pending: me.approver ? naRows_().rows.filter(function(r){ return r.st === 'pending' && (me.ap.admin || !r.br || r.br === BRANCH); }).length : 0};
}
function naRequest_(who, req){
  var br = BRANCHES[req.branch] ? req.branch : BRANCH, name = String(req.name || '').trim().slice(0, 40), phone = String(req.phone || '').replace(/[^\d\-+ ]/g, '').slice(0, 20);
  if (!name) throw new Error('เลือกชื่อของตัวเองก่อน');
  if (/[\u1000-\u109F]/.test(name)) throw new Error('กรุณาใช้ชื่อภาษาไทยตามรายชื่อพนักงาน');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    var R = naRows_(), mine = R.rows.filter(function(r){ return r.id === who.sub; })[0];
    if (mine && mine.st === 'approved') return {ok:true, st:'approved'};
    if (mine){ naSet_(mine.row, {'LineName':who.name, 'สาขา':br, 'ชื่อ':name, 'เบอร์':phone, 'สถานะ':'pending', 'ขอเมื่อ':naNowTxt_(), 'อนุมัติโดย':'', 'อนุมัติเมื่อ':''}); }
    else { var row = NA_HEAD.map(function(){ return ''; }); row[0] = who.sub; row[1] = who.name; row[2] = br; row[3] = name; row[4] = phone; row[5] = 'pending'; row[6] = naNowTxt_();
      R.sh.getRange(R.sh.getLastRow() + 1, 1, 1, row.length).setNumberFormat('@').setValues([row]); }
    naBust_(who.sub);
    return {ok:true, st:'pending'};
  } finally { lock.releaseLock(); }
}
function naUsers_(me){
  var R = naRows_(), out = [];
  R.rows.forEach(function(r){
    if (!me.ap.admin && r.br && r.br !== BRANCH) return;
    if (r.st === 'approved' && naIdle_(r)){ R.sh.getRange(r.row, R.I['สถานะ'] + 1).setValue('inactive'); r.st = 'inactive'; naBust_(r.id); }
    out.push({id:r.id, line:r.line, br:r.br, brTh: BRANCHES[r.br] ? BRANCHES[r.br].th : r.br, name:r.name, phone:r.phone, st:r.st, at:r.at, by:r.by, ok:r.ok, last:r.last});
  });
  out.sort(function(a, b){ return (a.st === 'pending' ? 0 : 1) - (b.st === 'pending' ? 0 : 1) || (b.at < a.at ? -1 : 1); });
  return {ok:true, users:out, idle:NA_IDLE_DAYS};
}
function naDecide_(me, req){
  var id = String(req.id || ''), act = String(req.act || ''), st = {approve:'approved', deny:'denied', off:'inactive'}[act]; if (!id || !st) throw new Error('คำสั่งไม่ถูกต้อง');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    var R = naRows_(), r = R.rows.filter(function(x){ return x.id === id; })[0]; if (!r) throw new Error('ไม่พบคำขอ');
    if (!me.ap.admin && r.br && r.br !== BRANCH) throw new Error('อนุมัติได้เฉพาะสาขาตัวเอง');
    var by = me.ap.kind + ' ' + me.ap.name, o = {'สถานะ':st, 'อนุมัติโดย':by};
    if (st === 'approved'){ o['อนุมัติเมื่อ'] = naNowTxt_(); o['ใช้ล่าสุด'] = naNowTxt_(); }
    naSet_(r.row, o); naBust_(id);
    try{ if (typeof elWrite_ === 'function') elWrite_({sys:'NA', act:act, who:by, target:r.name + ' (' + r.line + ')'}); }catch(e){}
    return {ok:true, st:st};
  } finally { lock.releaseLock(); }
}

/* ผังชั้น/ห้องในหน้าแฟ้มคนไข้: อ่านแค่ชื่อ โซน ห้อง จาก Customer_Profile (ไม่แคช ได้ค่าปัจจุบันเสมอ) · กติกาคัดคนเหมือน naZone_ */
function naPos_(){
  var v = dvSS_().getSheetByName('Customer_Profile').getDataRange().getValues(), h = v[0].map(function(x){ return String(x).trim(); });
  var iN = dvIdx_(h, ['ชื่อคนไข้']), iA = dvIdx_(h, ['Active/Not']), iZ = h.indexOf('Zone'), iR = dvIdx_(h, ['เลขห้อง']), out = [];
  for (var i = 1; i < v.length; i++){
    var n = String(v[i][iN] || '').trim(), z = iZ >= 0 ? String(v[i][iZ] || '').trim() : ''; if (!n || String(v[i][iA]) !== 'Active') continue;
    if (/^(center|ส่วนกลาง)/i.test(n) || (iZ >= 0 && n === z)) continue;
    out.push({n:n, z:z, r: iR >= 0 ? String(v[i][iR] || '').trim() : ''});
  }
  return {ok:true, people:out};
}

/* ---------- ข้อมูลโซน: คนในโซน + สัญญาณชีพ/DTX/I-O วันนี้ + ใครต้องพลิกตัว + รอบพลิกล่าสุด ---------- */
function naZone_(req){
  var ss = dvSS_(), now = new Date(), nowS = Utilities.formatDate(now, TZ, 'yyyy-MM-dd HH:mm'), today = nowS.slice(0, 10), H = Number(nowS.slice(11, 13));
  var shift = H >= 7 && H < 19 ? 'D' : 'N', sStart = shift === 'D' ? today + ' 07:00' : (H >= 19 ? today + ' 19:00' : dvAddDay_(today, -1) + ' 19:00');
  // ข้อมูลที่อ่านช้า (Customer_Profile + Turning_Log 7 วัน + Turning_Round 24 ชม.) แคช 3 นาที · ล้างเมื่อบันทึกพลิกตัวจากเว็บ
  // 22/12/69 ความเร็ว: เก็บสำเนาไว้ 6 ชม. · เกิน 10 นาทีถือว่าเก่า → ส่งสำเนาเก่าไปก่อน (เร็ว) พร้อม stale:1 แล้วหน้าเว็บขอ fresh:1 ต่อทันที
  var ck = 'naz3:' + BRANCH, cache = CacheService.getScriptCache(), base = null, hit = null, stale = 0;
  try{ hit = JSON.parse(cache.get(ck) || 'null'); }catch(e){}
  if (hit && hit.b){ var age = Date.now() - (hit.at || 0); if (req.fresh ? age > 60e3 : false) hit = null; else { base = hit.b; if (age > 600e3) stale = 1; } }
  if (!base){
    var pv = ss.getSheetByName('Customer_Profile').getDataRange().getValues(), ph = pv[0].map(function(x){ return String(x).trim(); });
    var iN = dvIdx_(ph, ['ชื่อคนไข้']), iA = dvIdx_(ph, ['Active/Not']), iZ = ph.indexOf('Zone'), iR = dvIdx_(ph, ['เลขห้อง']), iO = ph.indexOf('ไม่อยู่ศูนย์'), iG = ph.indexOf('กลุ่มห้อง'), iC = dvIdx_(ph, ['ข้อควรระวัง']), iF = ph.indexOf('ประเภทอาหาร'), iB = ph.indexOf('รูปก่อนหลังทาน'), iM = ph.indexOf('ส่งรูปให้ยาให้ญาติ');
    var people = [];
    for (var i = 1; i < pv.length; i++){
      var n = String(pv[i][iN] || '').trim(); if (!n || String(pv[i][iA]) !== 'Active') continue;
      if (/^(center|ส่วนกลาง)/i.test(n) || (iZ >= 0 && n === String(pv[i][iZ] || '').trim())) continue;
      people.push({n:n, z: iZ >= 0 ? String(pv[i][iZ] || '').trim() : '', r: iR >= 0 ? String(pv[i][iR] || '').trim() : '', g: iG >= 0 ? String(pv[i][iG] || '').trim() : '',
        away: iO >= 0 && /true/i.test(String(pv[i][iO])) ? 1 : 0, tf: iC >= 0 && String(pv[i][iC] || '').indexOf('พลิกตัว') >= 0 ? 1 : 0,
        tube: iF >= 0 && String(pv[i][iF] || '').trim() === 'อาหารทางสายยาง' ? 1 : 0, ba: iB >= 0 && /true/i.test(String(pv[i][iB])) ? 1 : 0, mp: iM >= 0 && /true/i.test(String(pv[i][iM])) ? 1 : 0, skip: iC >= 0 && String(pv[i][iC] || '').indexOf('⛔ ไม่ต้องลงระบบ') >= 0 ? 1 : 0});
    }
    people.sort(function(a, b){ return a.z.localeCompare(b.z) || a.r.localeCompare(b.r, 'th', {numeric:true}); });
    var find = function(nm){ for (var j = 0; j < people.length; j++) if (people[j].n === nm || dvSame_(people[j].n, nm)) return people[j]; return null; };
    // พลิกตัว: รายคนจาก Turning_Log 7 วัน (≥3 ครั้ง = ต้องพลิก เหมือนสูตรแอป) + ล่าสุด
    var cut7 = now.getTime() - 7 * 86400e3, tl = ss.getSheetByName('Turning_Log'), rounds = {};
    if (tl && tl.getLastRow() > 1){ var th = dvHead_(tl), tN = dvIdx_(th, ['ชื่อคนไข้']), tT = dvIdx_(th, ['เวลาบันทึก']), tP = dvIdx_(th, ['ท่า']), cnt = {};
      naTail_(tl, [tN, tT, tP], tT, cut7, 6000).forEach(function(r){ var d = dvDate_(r[tT]); if (!d || d.getTime() < cut7) return; var p = find(String(r[tN] || '').trim()); if (!p) return; var at = Utilities.formatDate(d, DVTZ, 'yyyy-MM-dd HH:mm');
        cnt[p.n] = (cnt[p.n] || 0) + 1; if (!p.tl || at > p.tl[0]) p.tl = [at, String(r[tP] || '').split(' (')[0]]; });
      people.forEach(function(p){ if ((cnt[p.n] || 0) >= 3) p.tf = 1; }); }
    var tr = ss.getSheetByName('Turning_Round');
    if (tr && tr.getLastRow() > 1){ var rh = dvHead_(tr), rT = dvIdx_(rh, ['เวลาบันทึก']), rZ = rh.indexOf('Zone'), rB = dvIdx_(rh, ['ผู้ทำ']), cut1 = now.getTime() - 86400e3;
      naTail_(tr, [rT, rZ, rB], rT, cut1, 400).forEach(function(r){ var d = dvDate_(r[rT]); if (!d || d.getTime() < cut1) return; var z = String(r[rZ] || '').trim(), at = Utilities.formatDate(d, DVTZ, 'yyyy-MM-dd HH:mm');
        if (!rounds[z] || at > rounds[z][0]) rounds[z] = [at, String(r[rB] || '')]; }); }

    base = {people: people, rounds: rounds, staff: naStaffAll_()};
    try{ cache.put(ck, JSON.stringify({b: base, at: Date.now()}), 21600); }catch(e){}
  }
  var people = base.people, rounds = base.rounds;
  var find = function(nm){ for (var j = 0; j < people.length; j++) if (people[j].n === nm || dvSame_(people[j].n, nm)) return people[j]; return null; };
  // สัญญาณชีพ วันนี้/เวรนี้ (Vitals_Log) — แคชเดิมของ DoctorVisit (ล้างเมื่อบันทึกจากเว็บ)
  var V = naVit2_(req.fresh), d2 = dvAddDay_(today, -1); if (V.stale) stale = 1;
  V.rows.forEach(function(a){ if (a[0] < d2) return; var p = find(a[1]); if (!p) return;
    if (a[2] != null || a[4] != null || a[6] != null || a[7] != null){ if (!p.vs || a[0] > p.vs[0]) p.vs = [a[0], a[2], a[3], a[4], a[5], a[6], a[7]]; }
    if (a[8] != null && a[0].slice(0, 10) === today) p.dtx = (p.dtx || []).concat([[a[0].slice(11), a[8]]]);
    if ((a[9] != null || a[10] != null) && a[0] >= sStart) p.io = [(p.io ? p.io[0] : 0) + (a[9] || 0), (p.io ? p.io[1] : 0) + (a[10] || 0)]; });
  var zones = dcUniq_(people.map(function(p){ return p.z; }).filter(String));
  return {ok:true, stale:stale, at:nowS, today:today, shift:shift, sStart:sStart, zones:zones, people:people, rounds:rounds, pose:NA_POSE, io:NA_IO, branchTh:BRANCHES[BRANCH].th,
    staff: base.staff || [], kardex: naKardex_(), E:{meal:NA_MEAL, eat:NA_EAT, feed:NA_FEED, medm:NA_MEDM, meds:NA_MEDS, hyg:NA_HYG, shift:NA_SHIFT, eq:NA_EQ, o2:NA_O2, ambu:NA_AMBU, hand:NA_HAND}};
}

/* ---------- รูป: เก็บในโฟลเดอร์ <แท็บ>_Images ของแอปสาขา (หาจากรูปที่แอปเคยบันทึก แล้วจำไว้) ---------- */
function naImgFolder_(tab){
  var pk = 'naImg:' + BRANCH + ':' + tab, props = PropertiesService.getScriptProperties(), fid = props.getProperty(pk), dir = tab + '_Images';
  if (fid){ try{ return DriveApp.getFolderById(fid); }catch(e){} }
  var sh = dvSS_().getSheetByName(tab), h = dvHead_(sh), n = sh.getLastRow(), cols = (NA_IMG[tab] || []).concat(tab === 'Turning_Round' ? ['รูป1', 'รูป2', 'รูป3'] : tab === 'Turning_Log' ? ['รูป'] : []);
  for (var c = 0; c < cols.length; c++){ var ci = h.indexOf(cols[c]); if (ci < 0 || n < 2) continue;
    var v = sh.getRange(Math.max(2, n - 1500), ci + 1, Math.min(n - 1, 1501), 1).getValues();
    for (var i = v.length - 1, tries = 0; i >= 0 && tries < 6; i--){ var p = String(v[i][0] || ''); if (p.indexOf(dir + '/') !== 0) continue; tries++;
      var it = DriveApp.getFilesByName(p.slice(dir.length + 1));
      while (it.hasNext()){ var f = it.next(), ps = f.getParents(); while (ps.hasNext()){ var fo = ps.next(); if (fo.getName() === dir){ props.setProperty(pk, fo.getId()); return fo; } } } } }
  return null;
}
function naPhoto_(req){
  var tab = NA_IMG[req.tab] ? String(req.tab) : 'Vitals_Log', col = String(req.col || 'รูป').replace(/\//g, '-').replace(/[^\wก-๙ \-]/g, '').slice(0, 24);
  var m = String(req.photo || '').match(/^data:image\/(jpeg|jpg|png);base64,(.+)$/); if (!m) throw new Error('รูปไม่ถูกต้อง');
  var fo = naImgFolder_(tab); if (!fo) throw new Error('ยังหาโฟลเดอร์รูปของสาขานี้ไม่เจอ');
  var id = String(req.id || '').replace(/[^\w]/g, '').slice(0, 12) || srId_(), name = id + '.' + col + '.' + Utilities.formatDate(new Date(), TZ, 'HHmmss') + '.jpg';
  fo.createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), 'image/jpeg', name));
  return {ok:true, file:tab + '_Images/' + name, id:id};
}
function naImgOk_(tab, p){ p = String(p || ''); return !p || (p.indexOf(tab + '_Images/') === 0 && /^[^\/]+\/[\w.\-ก-๙ ]+\.jpg$/.test(p)); }
function naNote_(s){ s = String(s || '').trim().slice(0, 500); if (/[\u1000-\u109F]/.test(s)) throw new Error('หมายเหตุอาจส่งถึงญาติ กรุณาพิมพ์ภาษาไทย'); return s; }
function naWho_(me){ return String((me.na && me.na.st === 'approved' && me.na.name) || (me.ap && me.ap.name) || 'เว็บ'); }
function naNum_(v, lo, hi){ if (v === '' || v == null) return ''; var n = Number(v); if (isNaN(n) || n < lo || n > hi) throw new Error('ค่าไม่ถูกต้อง: ' + v); return n; }

/* ---------- ②④⑦ บันทึกสัญญาณชีพ / DTX / I-O → Vitals_Log 1 แถว (เหมือนฟอร์มแอป) ---------- */
function naSaveVs_(me, req){
  var name = String(req.name || '').trim(); if (!name) throw new Error('เลือกผู้รับบริการก่อน');
  var f = {sys:naNum_(req.sys, 40, 260), dia:naNum_(req.dia, 20, 180), pr:naNum_(req.pr, 20, 220), rr:naNum_(req.rr, 4, 60), o2:naNum_(req.o2, 50, 100), t:naNum_(req.t, 30, 43),
    dtx:naNum_(req.dtx, 10, 700), win:naNum_(req.win, 0, 5000), wout:naNum_(req.wout, 0, 5000)};
  if ([f.sys, f.dia, f.pr, f.rr, f.o2, f.t, f.dtx, f.win, f.wout].every(function(x){ return x === ''; })) throw new Error('ยังไม่ได้กรอกค่า');
  var io = f.win !== '' || f.wout !== '' ? (NA_IO.indexOf(req.shiftIO) >= 0 ? req.shiftIO : NA_IO[0]) : '';
  var ph = req.photos || {}; Object.keys(ph).forEach(function(k){ if (NA_IMG.Vitals_Log.indexOf(k) < 0 || !naImgOk_('Vitals_Log', ph[k])) throw new Error('รูปไม่ถูกต้อง'); });
  var note = naNote_(req.note), id = naSafeId_(String(req.id || '').replace(/[^\w]/g, '').slice(0, 12) || srId_());
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    var sh = dvSS_().getSheetByName('Vitals_Log'), h = dvHead_(sh), row = h.map(function(){ return ''; });
    var put = function(names, v){ var c = dvIdx_(h, names); if (c >= 0 && v !== '' && v != null) row[c] = v; };
    put(['ID'], id); put(['ชื่อคนไข้'], name); put(['เวลาวัด'], srNow_());
    put(['ความดันบน'], f.sys); put(['ความดันล่าง'], f.dia); put(['ชีพจร'], f.pr); put(['หายใจ'], f.rr); put(['ออกซิเจน'], f.o2); put(['อุณหภูมิ'], f.t); put(['น้ำตาล DTX'], f.dtx);
    put(['น้ำเข้า (ml)'], f.win); put(['น้ำออก (ml)'], f.wout); put(['เวร I/O'], io); put(['ผู้วัด'], naWho_(me)); put(['หมายเหตุ'], note);
    Object.keys(ph).forEach(function(k){ var c = h.indexOf(k); if (c >= 0 && ph[k]) row[c] = ph[k]; });
    var idc = h.indexOf('ID'); if (idc >= 0 && naHasId_(sh, idc, id)) return {ok:true, id:id, dup:1};   // กดซ้ำ/ส่งซ้ำ ไม่ลงซ้ำ
    sh.getRange(sh.getLastRow() + 1, 1, 1, row.length).setValues([row]);
    dvCDel_('dvv2:' + BRANCH); dvCDel_('dcc1:' + BRANCH); naVitDel_();
    return {ok:true, id:id};
  } finally { lock.releaseLock(); }
}
function naHasId_(sh, col, id){ var n = sh.getLastRow(); if (n < 2) return false; var v = sh.getRange(Math.max(2, n - 60), col + 1, Math.min(n - 1, 61), 1).getValues(); return v.some(function(r){ return String(r[0]) === id; }); }

/* ---------- ③ พลิกตัวทั้งโซน → Turning_Round 1 แถว (ผู้ป่วยN · รูปN · ท่าN) ---------- */
function naSaveTurn_(me, req){
  var zone = String(req.zone || '').trim(); if (!zone) throw new Error('เลือกโซนก่อน');
  var items = (req.items || []).slice(0, 20).filter(function(x){ return x && x.name && x.pose; });
  if (!items.length) throw new Error('ยังไม่ได้เลือกท่าให้ใคร');
  items.forEach(function(x){ if (NA_POSE.indexOf(x.pose) < 0) throw new Error('ท่าไม่ถูกต้อง'); if (!naImgOk_('Turning_Round', x.photo)) throw new Error('รูปไม่ถูกต้อง'); });
  var note = naNote_(req.note), id = naSafeId_(String(req.id || '').replace(/[^\w]/g, '').slice(0, 12) || srId_());
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    var sh = dvSS_().getSheetByName('Turning_Round'), h = dvHead_(sh), row = h.map(function(){ return ''; });
    var put = function(k, v){ var c = h.indexOf(k); if (c >= 0) row[c] = v; };
    put('ID', id); put('เวลาบันทึก', srNow_()); put('Zone', zone); put('ห้อง', String(req.room || '').slice(0, 40)); put('ผู้ทำ', naWho_(me)); put('หมายเหตุ', note);
    items.forEach(function(x, i){ put('ผู้ป่วย' + (i + 1), String(x.name).trim()); put('ท่า' + (i + 1), x.pose); put('รูป' + (i + 1), x.photo || ''); });
    var idc = h.indexOf('ID'); if (idc >= 0 && naHasId_(sh, idc, id)) return {ok:true, id:id, dup:1};
    sh.getRange(sh.getLastRow() + 1, 1, 1, row.length).setValues([row]);
    dvCDel_('dcc1:' + BRANCH); naTurnPatch_(zone, naWho_(me), items); try{ CacheService.getScriptCache().remove('nath1:' + BRANCH); }catch(e){}
    return {ok:true, id:id, noPhoto: items.filter(function(x){ return !x.photo; }).length};
  } finally { lock.releaseLock(); }
}


/* ---------- ชุดที่ 2 (22/12/69 Note: อยากได้ครบ 10 ข้อเหมือน mockup) ①⑤⑥⑧⑩ ----------
   เขียนลงแท็บเดียวกับแอปสาขา คอลัมน์/ค่า enum ตามแอป · การส่งญาติ (sendMealPhotos/sendMedPhotos_) และการแยกส่งเวรเป็นรายคน (naExplodeHandover_) เป็นสคริปต์สาขาที่อ่านชีททุก 5 นาที จึงทำงานกับแถวจากเว็บเหมือนกัน */
function naStaffAll_(){   // รายชื่อพนักงานที่ยังทำงาน (Valid_If ผู้รับเวร/ผู้ส่งเวรของแอป)
  try{ var v = dvSS_().getSheetByName('Staff').getDataRange().getValues(), h = v[0].map(String), iN = h.indexOf('ชื่อ'), iA = h.indexOf('ยังทำงานอยู่'), out = [];
    for (var i = 1; i < v.length; i++){ var n = String(v[i][iN] || '').trim(); if (n && /true/i.test(String(v[i][iA]))) out.push(n); }
    return dcUniq_(out).sort(function(a, b){ return a.localeCompare(b, 'th'); }); }catch(e){ return []; }
}
function naPick_(v, list, def){ v = String(v == null ? '' : v); if (list.indexOf(v) >= 0) return v; if (def !== undefined) return def; throw new Error('ค่าไม่ถูกต้อง: ' + v); }
function naList_(arr, list){ return (arr || []).map(String).filter(function(x){ return list.indexOf(x) >= 0; }); }
function naNames_(arr, staff){ return (arr || []).map(function(x){ return String(x).trim().slice(0, 40); }).filter(function(x){ return x && !/[\u1000-\u109F,]/.test(x); }); }
function naPhotos_(tab, ph){ ph = ph || {}; Object.keys(ph).forEach(function(k){ if ((NA_IMG[tab] || []).indexOf(k) < 0 || !naImgOk_(tab, ph[k])) throw new Error('รูปไม่ถูกต้อง'); }); return ph; }
function naId_(req){ return naSafeId_(String(req.id || '').replace(/[^\w]/g, '').slice(0, 12) || srId_()); }
function naSafeId_(id){ id = String(id); return /^[0-9]*e?[0-9]*$/i.test(id) ? 'w' + id.slice(1) : id; }   // รหัสหน้าตาเป็นตัวเลข (เช่น 5936841e) ชีทจะแปลงเป็นตัวเลข
function naAppend_(tab, fill, id, clearKeys){
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    var sh = dvSS_().getSheetByName(tab); if (!sh) throw new Error('ไม่พบแท็บ ' + tab);
    var h = dvHead_(sh), row = h.map(function(){ return ''; });
    fill(function(k, v){ var c = h.indexOf(k); if (c >= 0 && v !== '' && v != null) row[c] = v; }, h);
    var idc = h.indexOf('ID'); if (idc >= 0 && naHasId_(sh, idc, id)) return {ok:true, id:id, dup:1};
    sh.getRange(sh.getLastRow() + 1, 1, 1, row.length).setValues([row]);
    (clearKeys || []).forEach(function(k){ try{ CacheService.getScriptCache().remove(k + BRANCH); }catch(e){} });
    return {ok:true, id:id};
  } finally { lock.releaseLock(); }
}
/* ⑤ อาหาร → Meal_Log (ส่งญาติแล้ว/เวลาส่งญาติ เว้นว่างให้สคริปต์ส่งรูปอาหารเติมเอง เหมือนแถวจากแอป) */
function naSaveMeal_(me, req){
  var name = String(req.name || '').trim(); if (!name) throw new Error('เลือกผู้รับบริการก่อน');
  var ph = naPhotos_('Meal_Log', req.photos); if (!ph['รูป']) throw new Error('ต้องมีรูปอาหาร');
  var meal = naPick_(req.meal, NA_MEAL), eat = req.eat ? naPick_(req.eat, NA_EAT) : '', feed = req.feed ? naPick_(req.feed, NA_FEED) : '';
  var ml = req.ml === '' || req.ml == null ? '' : naNum_(req.ml, 0, 3000), note = naNote_(req.note), id = naId_(req);
  return naAppend_('Meal_Log', function(put){ put('ID', id); put('ชื่อคนไข้', name); put('เวลาบันทึก', srNow_()); put('มื้อ', meal); put('รูป', ph['รูป']); put('รูปหลังทาน', ph['รูปหลังทาน']);
    put('ทานได้', eat); put('ฟีดได้', feed); put('ปริมาณฟีด (ml)', ml); put('ผู้บันทึก', naWho_(me)); put('หมายเหตุ', note); }, id, ['nast1:']);
}
/* ⑥ ให้ยา → Med_Log (ช่วง = EnumList คั่นด้วย " , " เหมือนแอป) */
function naSaveMed_(me, req){
  var name = String(req.name || '').trim(); if (!name) throw new Error('เลือกผู้รับบริการก่อน');
  var slots = naList_(req.slots, NA_MEDS); if (!slots.length) throw new Error('เลือกช่วงให้ยา');
  var ph = naPhotos_('Med_Log', req.photos), j = slots.join(' , ');
  if (/ก่อนอาหาร/.test(j) && !ph['รูปก่อนอาหาร']) throw new Error('ต้องมีรูปก่อนอาหาร');
  if (/หลังอาหาร|ไม่เกี่ยวกับอาหาร/.test(j) && !ph['รูปหลังอาหาร']) throw new Error('ต้องมีรูปหลังอาหาร');
  if (/พ่นยา/.test(j) && !ph['รูปพ่นยา/หยอดตา']) throw new Error('ต้องมีรูปพ่นยา/หยอดตา');
  if (naFlag_(name, 'mp')){   // 22/12/69 คนที่ติ๊ก "ส่งรูปให้ยาให้ญาติ": ช่วงละ 2 รูป (รูปยาก่อนให้ + รูปหลังทานยาแล้ว → ช่องรูป…2)
    if (/ก่อนอาหาร/.test(j) && !ph['รูปก่อนอาหาร2']) throw new Error('คนนี้ญาติรับรูป: ต้องมีรูปหลังทานยา (ก่อนอาหาร)');
    if (/หลังอาหาร|ไม่เกี่ยวกับอาหาร/.test(j) && !ph['รูปหลังอาหาร2']) throw new Error('คนนี้ญาติรับรูป: ต้องมีรูปหลังทานยา (หลังอาหาร)'); }
  var meal = naPick_(req.meal, NA_MEDM), note = naNote_(req.note), id = naId_(req);
  return naAppend_('Med_Log', function(put){ put('ID', id); put('ชื่อคนไข้', name); put('เวลาบันทึก', srNow_()); put('มื้อ', meal); put('ช่วง', j);
    Object.keys(ph).forEach(function(k){ put(k, ph[k]); }); put('ผู้ให้ยา', naWho_(me)); put('หมายเหตุ', note); }, id, ['nast1:']);
}
/* ⑧ สุขลักษณะ → Hygiene_Checklist (วันที่ M/d/yyyy · เวร D/N) */
function naSaveHyg_(me, req){
  var name = String(req.name || '').trim(); if (!name) throw new Error('เลือกผู้รับบริการก่อน');
  var items = naList_(req.items, NA_HYG); if (!items.length) throw new Error('ยังไม่ได้เลือกงาน');
  var now = new Date(), H = Number(Utilities.formatDate(now, TZ, 'H')), note = naNote_(req.note), id = naId_(req);
  return naAppend_('Hygiene_Checklist', function(put){ put('ID', id); put('วันที่', Utilities.formatDate(now, TZ, 'M/d/yyyy')); put('เวร', H >= 7 && H < 19 ? 'D' : 'N'); put('ชื่อคนไข้', name);
    NA_HYG.forEach(function(k){ put(k, items.indexOf(k) >= 0); }); put('ผู้ทำ', naWho_(me)); put('หมายเหตุ', note); put('เวลาบันทึก', srNow_()); }, id, ['nast1:']);
}
/* ① เริ่มเวร → Shift_Checkin (ยอดคนไข้/ไม่อยู่ศูนย์/ยอดดูแล คำนวณแบบสูตรแอป · ผู้ดูแลห้องN ตามกลุ่มห้องเรียง ก-ฮ) */
function naSaveShift_(me, req){
  var zone = String(req.zone || '').trim(); if (!zone) throw new Error('เลือกโซนก่อน');
  var ph = naPhotos_('Shift_Checkin', req.photos); if (!ph['รูปอุปกรณ์']) throw new Error('ต้องมีรูปอุปกรณ์อย่างน้อย 1 รูป');
  var shift = naPick_(req.shift, NA_SHIFT), o2 = naPick_(req.o2, NA_O2), ambu = req.ambu ? naPick_(req.ambu, NA_AMBU) : '', eq = naList_(req.eq, NA_EQ);
  var recv = naNames_(req.recv); if (!recv.length) recv = [naWho_(me)];
  var z = naZone_({}), ps = z.people.filter(function(p){ return p.z === zone && !p.skip && p.r; });
  var tot = ps.length, away = ps.filter(function(p){ return p.away; }).length;
  var groups = dcUniq_(z.people.filter(function(p){ return p.z === zone && p.g; }).map(function(p){ return p.g; })).sort();
  var rooms = req.rooms || {}, o2p = (req.o2p || []).map(String).filter(function(n){ return z.people.some(function(p){ return p.n === n; }); });
  var note = naNote_(req.note), id = naId_(req);
  return naAppend_('Shift_Checkin', function(put){ put('ID', id); put('เวลาบันทึก', srNow_()); put('เวร', shift); put('Zone', zone); put('ยอดคนไข้', tot); put('ไม่อยู่ศูนย์', away); put('ยอดดูแล', tot - away);
    put('อุปกรณ์ครบ', eq.join(' , ')); put('ถังออกซิเจน', o2); put('ผู้รับเวร', recv.join(' , ')); put('หมายเหตุ', note); put('คนไข้ใช้ O2', o2p.join(' , ')); put('Ambu bag ครบ', ambu);
    Object.keys(ph).forEach(function(k){ put(k, ph[k]); });
    var sum = []; groups.slice(0, 8).forEach(function(g, i){ var n = naNames_(rooms[g]), v = (n.length ? n : recv).join(' , '); put('ผู้ดูแลห้อง' + (i + 1), v); sum.push(g + ': ' + v); }); if (sum.length) put('สรุปผู้ดูแลห้อง', sum.join(' · ')); }, id, ['nast1:']);
}
/* ⑩ ส่งเวรทั้งโซน → Handover_Round (แยกแล้ว เว้นว่าง → สคริปต์สาขาแยกเป็นรายคนลง Handover_Report) */
function naSaveHand_(me, req){
  var zone = String(req.zone || '').trim(); if (!zone) throw new Error('เลือกโซนก่อน');
  if (req.bedside !== true) throw new Error('ต้องตรวจข้างเตียงร่วมกันก่อน');
  var recv = String(req.recv || '').trim().slice(0, 40); if (!recv || /[\u1000-\u109F]/.test(recv)) throw new Error('เลือกผู้รับเวร');
  var shift = naPick_(req.shift, NA_HAND), room = String(req.room || '').trim().slice(0, 40), note = naNote_(req.note), id = naId_(req);
  var z = naZone_({}), ps = z.people.filter(function(p){ return p.z === zone && !p.away && (!room || p.g === room); });
  var it = req.items || {};
  var rows = ps.slice(0, 30).map(function(p){ var x = it[p.n] || {}, bad = x.st === 'มีเรื่อง'; var t = bad ? naNote_(x.t) : ''; if (bad && !t) throw new Error('ใส่เรื่องของ ' + p.n); return [p.n, bad ? 'มีเรื่อง' : 'ปกติ', t]; });
  return naAppend_('Handover_Round', function(put){ put('ID', id); put('เวลาบันทึก', srNow_()); put('Zone', zone); put('ห้อง', room); put('เวร', shift); put('ผู้ส่งเวร', naWho_(me)); put('ผู้รับเวร', recv);
    put('ตรวจข้างเตียงร่วมกันแล้ว', true); put('หมายเหตุ', note); rows.forEach(function(r, i){ put('ผู้ป่วย' + (i + 1), r[0]); put('สถานะ' + (i + 1), r[1]); put('เรื่อง' + (i + 1), r[2]); }); }, id, ['nast1:', 'dcc1:']);
}
/* สถานะวันนี้: อาหาร/ยา/สุขลักษณะรายคน + เริ่มเวร/ส่งเวรรายโซน (แคช 60 วิ ล้างเมื่อบันทึกจากเว็บ) */
function naStat_(){
  var ck = 'nast1:' + BRANCH, c = CacheService.getScriptCache(); try{ var hit = c.get(ck); if (hit) return JSON.parse(hit); }catch(e){}
  var ss = dvSS_(), now = new Date(), today = Utilities.formatDate(now, TZ, 'yyyy-MM-dd'), H = Number(Utilities.formatDate(now, TZ, 'H'));
  var sStartMs = (function(){ var d = new Date(now.getTime()); var st = H >= 7 && H < 19 ? 7 : 19; var base = Utilities.formatDate(H < 7 ? new Date(now.getTime() - 86400e3) : now, TZ, 'yyyy-MM-dd'); return new Date(base + 'T' + (st < 10 ? '0' : '') + st + ':00:00+07:00').getTime(); })();
  var dayMs = new Date(today + 'T00:00:00+07:00').getTime(), out = {ok:true, meal:{}, med:{}, hyg:{}, shift:{}, hand:{}};
  var rd = function(tab, tcol, cut, fn, cols){ var sh = ss.getSheetByName(tab); if (!sh || sh.getLastRow() < 2) return; var h = dvHead_(sh), ti = h.indexOf(tcol);
    var ci = [ti].concat((cols || []).map(function(c){ return h.indexOf(c); })), got = naTail_(sh, ci, ti, cut, 1500);
    if (tab === 'Shift_Checkin') got = naHead_(sh, ci, 150).concat(got);   // แอปใส่แถวใหม่ไว้บนสุด (แถว 2) ส่วนเว็บต่อท้าย → อ่านทั้งหัวและท้าย
    got.forEach(function(r){ var d = dvDate_(r[ti]); if (!d || d.getTime() < cut) return; fn(r, h, Utilities.formatDate(d, DVTZ, 'HH:mm')); }); };
  rd('Meal_Log', 'เวลาบันทึก', dayMs, function(r, h, t){ var n = String(r[h.indexOf('ชื่อคนไข้')] || '').trim(); (out.meal[n] = out.meal[n] || []).push([String(r[h.indexOf('มื้อ')] || ''), t, r[h.indexOf('รูปหลังทาน')] ? 1 : 0]); }, ['ชื่อคนไข้', 'มื้อ', 'รูปหลังทาน']);
  rd('Med_Log', 'เวลาบันทึก', dayMs, function(r, h, t){ var n = String(r[h.indexOf('ชื่อคนไข้')] || '').trim(); (out.med[n] = out.med[n] || []).push([String(r[h.indexOf('มื้อ')] || ''), t]); }, ['ชื่อคนไข้', 'มื้อ']);
  rd('Hygiene_Checklist', 'เวลาบันทึก', dayMs, function(r, h, t){ var n = String(r[h.indexOf('ชื่อคนไข้')] || '').trim(), got = NA_HYG.filter(function(k){ var i = h.indexOf(k); return i >= 0 && /true/i.test(String(r[i])); }); out.hyg[n] = dcUniq_((out.hyg[n] || []).concat(got)); }, ['ชื่อคนไข้'].concat(NA_HYG));
  rd('Shift_Checkin', 'เวลาบันทึก', sStartMs, function(r, h, t){ out.shift[String(r[h.indexOf('Zone')] || '').trim()] = [t, String(r[h.indexOf('ผู้รับเวร')] || '')]; }, ['Zone', 'ผู้รับเวร']);
  rd('Handover_Round', 'เวลาบันทึก', sStartMs - 3 * 3600e3, function(r, h, t){ var z = String(r[h.indexOf('Zone')] || '').trim(), g = String(r[h.indexOf('ห้อง')] || '').trim(); (out.hand[z] = out.hand[z] || []).push([t, g, String(r[h.indexOf('ผู้ส่งเวร')] || '')]); }, ['Zone', 'ห้อง', 'ผู้ส่งเวร']);
  try{ c.put(ck, JSON.stringify(out), 60); }catch(e){}
  return out;
}


/* ---------- ✏️ แก้บันทึกล่าสุด (22/12/69 Note เลือก: NA แก้ของตัวเองได้ภายใน 12 ชม. · พยาบาล/CS/แอดมิน แก้ได้ทุกรายการ) ----------
   แก้ "แถวเดิม" ในชีตสาขา (ไม่เพิ่มแถว) รายงานญาติจึงใช้ค่าที่แก้แล้ว · เก็บประวัติทุกช่องที่แก้ในแท็บ NA_EditLog (ชีตระบบยา) */
var NA_EDIT = {
  Vitals_Log: {at:'เวลาวัด', by:'ผู้วัด', key:'ชื่อคนไข้', cols:{'ความดันบน':[40,260], 'ความดันล่าง':[20,180], 'ชีพจร':[20,220], 'หายใจ':[4,60], 'ออกซิเจน':[50,100], 'อุณหภูมิ':[30,43], 'น้ำตาล DTX':[10,700], 'น้ำเข้า (ml)':[0,5000], 'น้ำออก (ml)':[0,5000], 'เวร I/O':'io', 'หมายเหตุ':'note'}},
  Meal_Log: {at:'เวลาบันทึก', by:'ผู้บันทึก', key:'ชื่อคนไข้', cols:{'มื้อ':'meal', 'ทานได้':'eat', 'ฟีดได้':'feed', 'ปริมาณฟีด (ml)':[0,3000], 'หมายเหตุ':'note'}},
  Med_Log: {at:'เวลาบันทึก', by:'ผู้ให้ยา', key:'ชื่อคนไข้', cols:{'มื้อ':'medm', 'ช่วง':'meds', 'หมายเหตุ':'note'}},
  Turning_Round: {at:'เวลาบันทึก', by:'ผู้ทำ', key:'Zone', cols:{'หมายเหตุ':'note'}}
};
var NA_EDIT_HOURS = 12;
/* Vitals_Log มีหลายแบบในแท็บเดียว: หาแถวล่าสุดที่มีค่าของแบบนั้น */
var NA_VKIND = {vs:['ความดันบน', 'ชีพจร', 'ออกซิเจน', 'อุณหภูมิ', 'หายใจ'], dtx:['น้ำตาล DTX'], io:['น้ำเข้า (ml)', 'น้ำออก (ml)']};
function naEditTab_(tab){ var d = NA_EDIT[tab]; if (!d) throw new Error('แก้แท็บนี้ไม่ได้'); return d; }
function naFindLast_(tab, keyVal, kind){
  var d = naEditTab_(tab), sh = dvSS_().getSheetByName(tab), h = dvHead_(sh), iA = dvIdx_(h, [d.at]), iK = h.indexOf(d.key), best = null;
  var need = tab === 'Vitals_Log' && NA_VKIND[kind] ? NA_VKIND[kind].map(function(c){ return h.indexOf(c); }).filter(function(c){ return c >= 0; }) : null;
  dvTail_(sh, iA, Date.now() - 3 * 86400e3, 3000).forEach(function(r){
    if (String(r[iK] || '').trim() !== keyVal && !(iK >= 0 && tab !== 'Turning_Round' && dvSame_(String(r[iK] || '').trim(), keyVal))) return;
    if (need && !need.some(function(c){ return r[c] !== '' && r[c] != null; })) return;
    var t = dvDate_(r[iA]); if (!t) return; if (!best || t.getTime() >= best.t) best = {t: t.getTime(), r: r};
  });
  return best ? {sh: sh, h: h, d: d, row: best.r._row, v: best.r, t: best.t} : null;
}
function naWall_(t){ return t ? Utilities.formatDate(new Date(t), DVTZ, 'yyyy-MM-dd HH:mm') : ''; }   // เวลาในชีตอ่านด้วยโซนเวลาของชีต (แบบเดียวกับหน้าอื่น)
function naCanEdit_(me, by, t){
  if (me.approver) return '';
  var mine = naWho_(me); if (String(by || '').trim() !== mine) return 'แก้ได้เฉพาะรายการที่คุณบันทึกเอง (รายการนี้บันทึกโดย ' + (by || '-') + ')';
  var w = naWall_(t), age = w ? new Date(naNowTxt_().replace(' ', 'T') + ':00+07:00').getTime() - new Date(w.replace(' ', 'T') + ':00+07:00').getTime() : 1e15;
  if (age > NA_EDIT_HOURS * 3600e3) return 'เกิน ' + NA_EDIT_HOURS + ' ชม. แล้ว ให้พยาบาลหรือ CS แก้แทน';
  return '';
}
function naLast_(me, req){
  var tab = String(req.tab || ''), key = String(req.name || req.zone || '').trim(); if (!key) throw new Error('เลือกผู้รับบริการก่อน');
  var L = naFindLast_(tab, key, req.kind); if (!L) return {ok:true, none:1};
  var f = {}, ph = {}, h = L.h, v = L.v, idc = h.indexOf('ID');
  Object.keys(L.d.cols).forEach(function(c){ var i = h.indexOf(c); if (i >= 0) f[c] = v[i] instanceof Date ? '' : String(v[i] == null ? '' : v[i]); });
  (NA_IMG[tab] || []).forEach(function(c){ var i = h.indexOf(c); if (i >= 0 && v[i]) ph[c] = String(v[i]); });
  if (tab === 'Turning_Round') for (var n = 1; n <= 20; n++){ var a = h.indexOf('ผู้ป่วย' + n); if (a < 0) break; if (!v[a]) continue;
    f['ผู้ป่วย' + n] = String(v[a]); f['ท่า' + n] = String(v[h.indexOf('ท่า' + n)] || ''); var pi = h.indexOf('รูป' + n); if (pi >= 0 && v[pi]) ph['รูป' + n] = String(v[pi]); }
  var by = String(v[h.indexOf(L.d.by)] || ''), why = naCanEdit_(me, by, L.t);
  return {ok:true, tab:tab, id: idc >= 0 ? String(v[idc]) : '', row:L.row, at:naWall_(L.t), by:by, f:f, ph:ph, can:!why, why:why};
}
function naEditVal_(rule, v){
  if (rule === 'note') return naNote_(v);
  if (Array.isArray(rule)) return naNum_(v, rule[0], rule[1]);
  var L = {io:NA_IO, meal:NA_MEAL, eat:NA_EAT, feed:NA_FEED, medm:NA_MEDM}[rule];
  if (L) return v === '' ? '' : naPick_(v, L);
  if (rule === 'meds'){ var a = naList_(String(v).split(' , '), NA_MEDS); if (!a.length) throw new Error('เลือกช่วงให้ยา'); return a.join(' , '); }
  throw new Error('ค่าไม่ถูกต้อง');
}
function naEdit_(me, req){
  var tab = String(req.tab || ''), d = naEditTab_(tab), id = String(req.id || ''), set = req.set || {}, ph = req.photos || {};
  if (!id) throw new Error('ไม่พบรายการ');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    var sh = dvSS_().getSheetByName(tab), h = dvHead_(sh), idc = h.indexOf('ID'), row = Number(req.row) || 0;
    if (!(row >= 2 && String(sh.getRange(row, idc + 1).getValue()) === id)){   // แถวขยับ → หา ID จากท้ายตาราง
      var n = sh.getLastRow(), st = Math.max(2, n - 2999), ids = sh.getRange(st, idc + 1, n - st + 1, 1).getValues(); row = 0;
      for (var i = ids.length - 1; i >= 0; i--) if (String(ids[i][0]) === id){ row = st + i; break; }
      if (!row) throw new Error('ไม่พบรายการนี้แล้ว อาจถูกลบในแอป');
    }
    var v = sh.getRange(row, 1, 1, h.length).getValues()[0], t = dvDate_(v[dvIdx_(h, [d.at])]), by = String(v[h.indexOf(d.by)] || '');
    var why = naCanEdit_(me, by, t ? t.getTime() : 0); if (why) throw new Error(why);
    var ch = [];
    Object.keys(set).forEach(function(c){ var c0 = c; var rule = d.cols[c];
      if (!rule && tab === 'Turning_Round' && /^ท่า\d+$/.test(c)) rule = 'pose';
      if (!rule) throw new Error('แก้ช่องนี้ไม่ได้: ' + c0);
      var i = h.indexOf(c); if (i < 0) return;
      if (String(set[c] == null ? '' : set[c]) === String(v[i] == null ? '' : v[i])) return;   // ไม่ได้แก้ช่องนี้ (ค่าเดิมจากแอปอาจมีภาษาพม่า ไม่ต้องตรวจ)
      var nv = rule === 'pose' ? naPick_(set[c], NA_POSE) : naEditVal_(rule, set[c]);
      if (String(nv) !== String(v[i] == null ? '' : v[i])) ch.push([c, i, v[i], nv]); });
    Object.keys(ph).forEach(function(c){ var ok = (NA_IMG[tab] || []).indexOf(c) >= 0 || (tab === 'Turning_Round' && /^รูป\d+$/.test(c));
      if (!ok || !ph[c] || !naImgOk_(tab, ph[c])) throw new Error('รูปไม่ถูกต้อง'); var i = h.indexOf(c); if (i >= 0 && String(v[i]) !== ph[c]) ch.push([c, i, v[i], ph[c]]); });
    if (!ch.length) return {ok:true, same:1};
    ch.forEach(function(x){ sh.getRange(row, x[1] + 1).setValue(x[3]); });
    // พลิกตัว: แถวรายคนใน Turning_Log ที่สคริปต์แตกไว้แล้ว (ID "<รอบ>-n") แก้ตามด้วย
    if (tab === 'Turning_Round') naEditTurnLog_(id, h, v, ch);
    naEditLog_(me, tab, id, String(v[h.indexOf(d.key)] || ''), ch);
    dvCDel_('dvv2:' + BRANCH); dvCDel_('dcc1:' + BRANCH); naVitDel_();
    naZoneStale_(); try{ CacheService.getScriptCache().removeAll(['nast1:' + BRANCH, 'nath1:' + BRANCH]); }catch(e){}
    return {ok:true, n:ch.length};
  } finally { lock.releaseLock(); }
}
function naEditTurnLog_(id, h, v, ch){
  var tl = dvSS_().getSheetByName('Turning_Log'); if (!tl || tl.getLastRow() < 2) return;
  var th = dvHead_(tl), iI = th.indexOf('ID'), iN = th.indexOf('ชื่อคนไข้'), iP = th.indexOf('ท่า'), iR = th.indexOf('รูป');
  var n = tl.getLastRow(), st = Math.max(2, n - 1999), rows = tl.getRange(st, 1, n - st + 1, th.length).getValues();
  ch.forEach(function(x){ var m = x[0].match(/^(ท่า|รูป)(\d+)$/); if (!m) return; var who = String(v[h.indexOf('ผู้ป่วย' + m[2])] || '').trim(); if (!who) return;
    for (var i = rows.length - 1; i >= 0; i--) if (String(rows[i][iI]).indexOf(id + '-') === 0 && String(rows[i][iN]).trim() === who){
      var c = m[1] === 'ท่า' ? iP : iR; if (c >= 0) tl.getRange(st + i, c + 1).setValue(x[3]); break; } });
}
function naEditLog_(me, tab, id, key, ch){
  try{ var s = ss_(), sh = s.getSheetByName('NA_EditLog');
    if (!sh){ sh = s.insertSheet('NA_EditLog'); sh.appendRow(['เวลา', 'สาขา', 'แท็บ', 'ID', 'ผู้รับบริการ/โซน', 'ช่อง', 'ค่าเดิม', 'ค่าใหม่', 'แก้โดย']); }
    var now = naNowTxt_(), who = naWho_(me);
    sh.getRange(sh.getLastRow() + 1, 1, ch.length, 9).setValues(ch.map(function(x){ return [now, BRANCH, tab, id, key, x[0], x[2] instanceof Date ? naTxt_(x[2]) : String(x[2] == null ? '' : x[2]), String(x[3]), who]; }));
  }catch(e){}
}

/* ⑩ Bedside อัพเดท = ปุ่ม Open Kardex ของแอปสาขา (ลิงก์หน้า Kardex เดิม + ชื่อคนไข้)
   ลิงก์มีรหัส จึงเก็บใน Script Properties (NA_KARDEX_<สาขา> = ลิงก์จนถึง "p=") ไม่ใส่ในโค้ดที่อยู่บน GitHub */
function naKardex_(){ try{ return PropertiesService.getScriptProperties().getProperty('NA_KARDEX_' + BRANCH) || ''; }catch(e){ return ''; } }
/* วัดเวลาโหลดโซนแบบไม่มีแคช (รันในหน้าแก้สคริปต์) */
function naProfile(){
  ['Victory', 'Srinakarin', 'Rama3'].forEach(function(b){ BRANCH = b; DVTZ = TZ; var c = CacheService.getScriptCache(); c.remove('naz3:' + b); c.remove('nast1:' + b); dvCDel_('dvv2:' + b);
    var t0 = Date.now(), ss = dvSS_(), t1 = Date.now(); ss.getSheetByName('Customer_Profile').getDataRange().getValues(); var t2 = Date.now();
    var tl = ss.getSheetByName('Turning_Log'), th = dvHead_(tl), n7 = dvTail_(tl, dvIdx_(th, ['เวลาบันทึก']), Date.now() - 7 * 86400e3, 6000).length, t3 = Date.now();
    naVitDel_(); var V = naVit2_(), t4 = Date.now(); naStaffAll_(); var t5 = Date.now(); c.remove('naz3:' + b); naVitDel_(); var z = naZone_({}), t6 = Date.now(); naStat_(); var t7 = Date.now();
    console.log(b + ' open ' + (t1 - t0) + ' CP ' + (t2 - t1) + ' TL7d(' + n7 + ') ' + (t3 - t2) + ' vit2d(' + V.rows.length + ') ' + (t4 - t3) + ' staff ' + (t5 - t4) + ' | zone cold ' + (t6 - t5) + ' stat cold ' + (t7 - t6));
  });
}

/* ---------- ความเร็ว (22/12/69 Note: เกิน 8 วิ = ไม่ผ่าน · พระราม 3 เปิดครั้งแรก 9.4 วิ เพราะอ่านสัญญาณชีพ 60 วัน) ----------
   หน้า NA ใช้แค่เมื่อวาน+วันนี้ → อ่านท้าย Vitals_Log ช่วงสั้นเอง แคช 10 นาที (แถวแบบเดียวกับ dvVitalsAll_) */
function naVit2_(fresh){
  var k = 'navs2:' + BRANCH, hit = dvCGet_(k);
  if (hit && hit.rows){ var age = Date.now() - (hit.at || 0); if (!(fresh && age > 60e3)) { hit.stale = age > 600e3 ? 1 : 0; return hit; } }
  var vs = dvSS_().getSheetByName('Vitals_Log'); if (!vs) return {rows:[]};
  var vh = dvHead_(vs), V = {t:dvIdx_(vh, ['เวลาวัด']), n:dvIdx_(vh, ['ชื่อคนไข้']), sys:dvIdx_(vh, ['ความดันบน']), dia:dvIdx_(vh, ['ความดันล่าง']), pr:dvIdx_(vh, ['ชีพจร']), rr:dvIdx_(vh, ['หายใจ']),
    o2:dvIdx_(vh, ['ออกซิเจน']), tp:dvIdx_(vh, ['อุณหภูมิ']), dtx:dvIdx_(vh, ['น้ำตาล DTX', 'DTX']), win:dvIdx_(vh, ['น้ำเข้า (ml)', 'น้ำเข้า']), wout:dvIdx_(vh, ['น้ำออก (ml)', 'น้ำออก'])};
  var from = dvAddDay_(today_(), -1), cut = new Date(from + 'T00:00:00+07:00').getTime(), rows = [];
  naTail_(vs, Object.keys(V).map(function(k){ return V[k]; }), V.t, cut, 4000).forEach(function(r){ var d = dvDate_(r[V.t]); if (!d || d.getTime() < cut) return; var nm = String(r[V.n] || '').trim(); if (!nm) return;
    var g = function(key){ return V[key] >= 0 ? dvNum_(r[V[key]]) : null; }, o2 = g('o2'), t = g('tp');
    rows.push([Utilities.formatDate(d, DVTZ, 'yyyy-MM-dd HH:mm'), nm, g('sys'), g('dia'), g('pr'), g('rr'), o2 != null && o2 > 100 ? null : o2, t != null && (t < 30 || t > 43) ? null : t, g('dtx'), g('win'), g('wout')]); });
  var out = {rows:rows, at:Date.now()}; naCPut_(k, out, 21600); return out;
}
function naCPut_(k, o, ttl){ try{ var c = CacheService.getScriptCache(), str = JSON.stringify(o), size = 30000, n = Math.ceil(str.length / size), parts = {}; if (n > 150) return;
  for (var i = 0; i < n; i++) parts[k + ':' + i] = str.substr(i * size, size); c.putAll(parts, ttl); c.put(k + ':n', String(n), ttl); }catch(e){} }
/* บันทึก/แก้จากเว็บ: ทำเครื่องหมายว่าเก่า (ไม่ลบ) → คนถัดไปยังเปิดเร็ว แล้วหน้าเว็บดึงใหม่ให้เอง */
function naVitDel_(){ var k = 'navs2:' + BRANCH, h = dvCGet_(k); if (h && h.rows){ h.at = 0; naCPut_(k, h, 21600); } }
function naZoneStale_(){ try{ var c = CacheService.getScriptCache(), k = 'naz3:' + BRANCH, h = JSON.parse(c.get(k) || 'null'); if (h && h.b){ h.at = 0; c.put(k, JSON.stringify(h), 21600); } }catch(e){} }
function naBase_(){ try{ var h = JSON.parse(CacheService.getScriptCache().get('naz3:' + BRANCH) || 'null'); return h && h.b; }catch(e){ return null; } }
function naFlag_(name, f){ var b = naBase_(); if (!b) return 0; for (var i = 0; i < b.people.length; i++) if (b.people[i].n === name) return b.people[i][f] ? 1 : 0; return 0; }
/* บันทึกพลิกตัวจากเว็บ: แก้แคชโซนตรงจุด แทนการล้างแคช (ล้างแล้วคนถัดไปต้องรอโหลดใหม่ทั้งก้อน) */
function naTurnPatch_(zone, who, items){
  try{ var c = CacheService.getScriptCache(), k = 'naz3:' + BRANCH, h = JSON.parse(c.get(k) || 'null'), b = h && h.b; if (!b) return; var at = naNowTxt_();
    b.rounds[zone] = [at, who]; items.forEach(function(x){ b.people.forEach(function(p){ if (p.n === String(x.name).trim()) p.tl = [at, String(x.pose).split(' (')[0]]; }); });
    c.put(k, JSON.stringify({b: b, at: h.at}), 21600); }catch(e){}
}

/* อ่านท้ายตารางเฉพาะช่วงคอลัมน์ที่ใช้ (เร็วกว่าอ่านทุกคอลัมน์) · แถวที่ได้ใช้ index คอลัมน์เดิม · หยุดเมื่อก้อนไม่มีแถวใหม่กว่า cut */
function naTail_(sh, cols, dateCol, cutMs, maxRows){
  cols = cols.filter(function(c){ return c >= 0; }); if (dateCol < 0 || !cols.length) return [];
  var lo = Math.min.apply(null, cols), hi = Math.max.apply(null, cols), pad = new Array(lo), last = sh.getLastRow(), rows = [], end = last, step = 1500;
  while (end >= 2 && rows.length < (maxRows || 20000)){
    var start = Math.max(2, end - step + 1), v = sh.getRange(start, lo + 1, end - start + 1, hi - lo + 1).getValues(), hit = false;
    for (var i = 0; i < v.length; i++){ v[i] = pad.concat(v[i]); v[i]._row = start + i; var d = dvDate_(v[i][dateCol]); if (d && d.getTime() >= cutMs) hit = true; }
    rows = v.concat(rows); if (!hit) break; end = start - 1;
  }
  return rows;
}

function naHead_(sh, cols, n){ cols = cols.filter(function(c){ return c >= 0; }); var last = sh.getLastRow(); if (last < 2 || !cols.length) return [];
  var lo = Math.min.apply(null, cols), hi = Math.max.apply(null, cols), pad = new Array(lo), k = Math.min(n, last - 1);
  return sh.getRange(2, lo + 1, k, hi - lo + 1).getValues().map(function(r, i){ r = pad.concat(r); r._row = 2 + i; return r; }); }


/* ---------- ประวัติพลิกตัว (22/12/69 Note เลือก A+B+C) ----------
   รวม 7 วัน: Turning_Log (รายคน: จากแอปเมนู 🔄 พลิกตัว + แถวที่สคริปต์แตกจากรอบทั้งโซน) + Turning_Round (รอบทั้งโซน คนที่ไม่มีรูปจะไม่ถูกแตกลง Log)
   แถวละ [เวลา, ชื่อ, ท่า(สั้น), ผิวหนัง, รูป, ผู้ทำ, ที่มา z=ทั้งโซน p=รายคน] · แคช 3 นาที ล้างเมื่อบันทึก/แก้พลิกตัวจากเว็บ */
function naTurnHist_(req){
  var ck = 'nath1:' + BRANCH, c = CacheService.getScriptCache();
  if (!req.fresh){ try{ var h = JSON.parse(c.get(ck) || 'null'); if (h && Date.now() - h.t < 180e3) return {ok:true, ev:h.ev, at:h.at, cached:1}; }catch(e){} }
  var ss = dvSS_(), now = Date.now(), cut = now - 7 * 86400e3, ev = [], seen = {};
  var fmt = function(d){ return Utilities.formatDate(d, DVTZ, 'yyyy-MM-dd HH:mm'); }, short = function(v){ return String(v || '').split(' (')[0].trim(); };
  var tl = ss.getSheetByName('Turning_Log');
  if (tl && tl.getLastRow() > 1){ var th = dvHead_(tl), I = th.indexOf('ID'), N = dvIdx_(th, ['ชื่อคนไข้']), T = dvIdx_(th, ['เวลาบันทึก']), P = dvIdx_(th, ['ท่า']), S = th.indexOf('ผิวหนัง'), F = th.indexOf('รูป'), B = dvIdx_(th, ['ผู้ทำ']), M = th.indexOf('หมายเหตุ');
    naTail_(tl, [I, N, T, P, S, F, B, M], T, cut, 12000).forEach(function(r){ var d = dvDate_(r[T]); if (!d || d.getTime() < cut || d.getTime() > now + 2 * 86400e3) return;
      var n = String(r[N] || '').trim(); if (!n) return; var at = fmt(d), id = String(I >= 0 ? r[I] || '' : ''), m = id.match(/^(.+)-\d+$/);
      var fz = m || /ทั้งโซน/.test(String(r[M] || '')) || /^Turning_Round_Images\//.test(String(F >= 0 ? r[F] || '' : ''));
      if (m) seen[m[1] + '|' + n] = 1; if (seen[n + '|' + at]) return; seen[n + '|' + at] = 1;   // แถวซ้ำ (เช่นรหัสรอบที่ชีทแปลงเป็นตัวเลข) นับครั้งเดียว
      ev.push([at, n, short(r[P]), S >= 0 ? String(r[S] || '') : '', F >= 0 ? String(r[F] || '') : '', String(r[B] || ''), fz ? 'z' : 'p']); }); }
  var tr = ss.getSheetByName('Turning_Round');
  if (tr && tr.getLastRow() > 1){ var rh = dvHead_(tr), rI = rh.indexOf('ID'), rT = dvIdx_(rh, ['เวลาบันทึก']), rB = dvIdx_(rh, ['ผู้ทำ']), K = [], cols = [rI, rT, rB];
    for (var k = 1; k <= 20; k++){ var a = rh.indexOf('ผู้ป่วย' + k); if (a < 0) break; K.push([a, rh.indexOf('ท่า' + k), rh.indexOf('รูป' + k)]); cols.push(a, rh.indexOf('ท่า' + k), rh.indexOf('รูป' + k)); }
    naTail_(tr, cols, rT, cut, 1500).forEach(function(r){ var d = dvDate_(r[rT]); if (!d || d.getTime() < cut || d.getTime() > now + 2 * 86400e3) return; var at = fmt(d), id = String(rI >= 0 ? r[rI] || '' : '');
      K.forEach(function(x){ var n = String(r[x[0]] || '').trim(); if (!n || seen[id + '|' + n] || seen[n + '|' + at]) return;
        ev.push([at, n, short(x[1] >= 0 ? r[x[1]] : ''), '', x[2] >= 0 ? String(r[x[2]] || '') : '', String(r[rB] || ''), 'z']); }); }); }
  ev.sort(function(a, b){ return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });
  var at = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
  try{ c.put(ck, JSON.stringify({t: Date.now(), at: at, ev: ev}), 21600); }catch(e){}
  return {ok:true, ev:ev, at:at};
}
/* รูปย่อจากแท็บพลิกตัว (แตะดูในประวัติ) · path ต้องเป็น <แท็บ>_Images/<ไฟล์> ของแท็บที่อนุญาต */
function naImg_(req){
  var p = String(req.path || ''), m = p.match(/^(Turning_Log|Turning_Round)_Images\/([^\/]{1,120})$/);
  if (!m || p.indexOf('..') >= 0) throw new Error('รูปไม่ถูกต้อง');
  var ck = 'nai1:' + BRANCH + ':' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, p)), c = CacheService.getScriptCache();
  try{ var hit = c.get(ck); if (hit) return {ok:true, b64:hit, mime:'image/jpeg', cached:1}; }catch(e){}
  var fo = naImgFolder_(m[1]); if (!fo) return {ok:true, missing:1};
  var it = fo.getFilesByName(m[2]); if (!it.hasNext()) return {ok:true, missing:1};
  var f = it.next(), b = null; try{ b = f.getThumbnail(); }catch(e){}
  if (!b || b.getBytes().length < 200) b = f.getBlob();
  var b64 = Utilities.base64Encode(b.getBytes());
  if (b64.length < 95000) try{ c.put(ck, b64, 21600); }catch(e){}
  return {ok:true, b64:b64, mime: b.getContentType() || 'image/jpeg'};
}
