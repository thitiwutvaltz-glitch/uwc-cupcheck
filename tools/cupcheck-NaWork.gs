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

/* 2/1/70 งาน NA ส่งเบื้องหลัง: ago = กดบันทึกไว้กี่มิลลิวินาทีแล้ว (เน็ตหลุด/ปิดหน้า แล้วส่งทีหลัง) → ลงเวลาที่กดจริง ไม่ใช่เวลาที่ส่งถึง
   ใช้ระยะเวลาแทนเวลาของเครื่อง เพราะนาฬิกามือถืออาจไม่ตรง · ไม่เกิน 1 นาที = ใช้เวลาปัจจุบัน · เกิน 3 วันไม่รับ */
var NA_AGO = 0;
function naAt_(){ return new Date(Date.now() - NA_AGO); }
function naAtS_(){ return Utilities.formatDate(naAt_(), TZ, 'M/d/yyyy H:mm:ss'); }
function naAgo_(sub, req){ var a = Number(req.ago) || 0; if (!/^(savevs|saveturn|savemeal|savehyg|saveshift|savehand|zround|alert|out|back|caredone)$/.test(sub) || a < 60000) return 0; if (a > 3 * 86400e3) throw new Error('รายการนี้ค้างเกิน 3 วัน กรุณาบันทึกใหม่'); return a; }
function na_(who, req){
  var sub = String(req.sub || 'me'); NA_AGO = naAgo_(sub, req);
  var me = naMe_(who);
  if (sub === 'me') return naMeOut_(who, me);
  if (sub === 'aulist' || sub === 'audecide') return auSub_(who, sub, req);   // 24/12/69 อนุมัติพยาบาล/กายภาพ (Approve.gs)
  if (sub === 'request') return naRequest_(who, req);
  if (sub === 'users' || sub === 'decide'){ if (!me.approver) throw new Error('เฉพาะพยาบาลหรือ CS'); return sub === 'users' ? naUsers_(me) : naDecide_(me, req); }
  if (!me.canWork) throw new Error(me.na && me.na.st === 'inactive' ? 'สิทธิ์หมดเพราะไม่ได้ใช้เกิน ' + NA_IDLE_DAYS + ' วัน ให้พยาบาลหรือ CS อนุมัติใหม่' : 'ยังไม่ได้รับอนุมัติ');
  if (me.na && me.na.st === 'approved') naTouch_(who.sub, me.na);
  if (me.na && !naInBr_(me.na.br, BRANCH)) throw new Error('บัญชีนี้ได้รับอนุมัติเฉพาะสาขา' + naBrTh_(me.na.br));
  if (/^cm/.test(sub)) return careMark_(sub, me, req, who);   // 1/1/70 สัญลักษณ์ก่อนเข้าดูแล (CareMark.gs)
  if (sub === 'zone') return naZone_(req);
  if (sub === 'pos') return naPos_();
  if (sub === 'photo') return naPhoto_(req);
  if (sub === 'savevs') return rpAfterVs_(me, req.name, naSaveVs_(me, req));   // 31/12/69 ค่าที่วัดหลังลงรายงานเข้ารายงานเอง (NaReport.gs)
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
  var r3 = na3_(sub, me, req); if (r3) return r3;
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
/* 26/12/69 Note: NA บางคนทำหลายสาขา → ช่อง สาขา ใน NA_Users ใส่ได้หลายสาขา คั่นด้วยจุลภาค เช่น Srinakarin,Victory,Rama3 (ว่าง = ไม่จำกัด เหมือนเดิม) */
function naBrs_(s){ return String(s || '').split(',').map(function(x){ return x.trim(); }).filter(function(x, i, a){ return BRANCHES[x] && a.indexOf(x) === i; }); }
function naInBr_(s, b){ return !s || naBrs_(s).indexOf(b) >= 0; }
function naBrTh_(s){ return naBrs_(s).map(function(b){ return BRANCHES[b].th; }).join(', ') || String(s || ''); }
function naTxt_(v){ return v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd HH:mm') : String(v || ''); }
function naNowTxt_(){ return Utilities.formatDate(naAt_(), TZ, 'yyyy-MM-dd HH:mm'); }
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
  var mbr = na ? naBrs_(na.br) : [];   // หลายสาขา: ส่ง mbr ให้หน้าเว็บทำปุ่มสลับ
  var boss = auOk_(who.sub);   // 24/12/69 Approve.gs
  return {ok:true, line:who.name, brs:nbr_(who.sub), boss:boss, au: boss ? auCount_() : null, approver:me.approver, apKind: me.ap ? me.ap.kind : '', apName: me.ap ? me.ap.name : '', admin: !!(me.ap && me.ap.admin), canWork:me.canWork,
    st: na ? na.st : 'none', name: na ? na.name : (me.ap ? me.ap.name : ''), br: !na ? '' : mbr.length > 1 ? '' : mbr[0] || na.br, mbr: mbr.length > 1 ? mbr : null, staff: (na && na.st === 'approved') || (me.approver && !na) ? [] : naStaff_(), idle:NA_IDLE_DAYS,
    pending: me.approver ? naRows_().rows.filter(function(r){ return r.st === 'pending' && (me.ap.admin || naInBr_(r.br, BRANCH)); }).length : 0};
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
    if (!me.ap.admin && !naInBr_(r.br, BRANCH)) return;
    if (r.st === 'approved' && naIdle_(r)){ R.sh.getRange(r.row, R.I['สถานะ'] + 1).setValue('inactive'); r.st = 'inactive'; naBust_(r.id); }
    out.push({id:r.id, line:r.line, br:r.br, brTh:naBrTh_(r.br), name:r.name, phone:r.phone, st:r.st, at:r.at, by:r.by, ok:r.ok, last:r.last});
  });
  out.sort(function(a, b){ return (a.st === 'pending' ? 0 : 1) - (b.st === 'pending' ? 0 : 1) || (b.at < a.at ? -1 : 1); });
  return {ok:true, users:out, idle:NA_IDLE_DAYS};
}
function naDecide_(me, req){
  var id = String(req.id || ''), act = String(req.act || ''), st = {approve:'approved', deny:'denied', off:'inactive'}[act]; if (!id || !st) throw new Error('คำสั่งไม่ถูกต้อง');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    var R = naRows_(), r = R.rows.filter(function(x){ return x.id === id; })[0]; if (!r) throw new Error('ไม่พบคำขอ');
    if (!me.ap.admin && !naInBr_(r.br, BRANCH)) throw new Error('อนุมัติได้เฉพาะสาขาตัวเอง');
    var by = me.ap.kind + ' ' + me.ap.name, o = {'สถานะ':st, 'อนุมัติโดย':by};
    if (st === 'approved'){ o['อนุมัติเมื่อ'] = naNowTxt_(); o['ใช้ล่าสุด'] = naNowTxt_(); }
    naSet_(r.row, o); naBust_(id);
    try{ if (typeof elWrite_ === 'function') elWrite_({sys:'NA', act:act, who:by, target:r.name + ' (' + r.line + ')'}); }catch(e){}
    return {ok:true, st:st};
  } finally { lock.releaseLock(); }
}

/* 23/12/69 Note: คนที่จองไว้แต่ยังไม่ถึงวันเข้าพัก ต้องมีสัญลักษณ์ ไม่ปนกับคนที่พักอยู่ · คืนวันเข้า (yyyy-MM-dd) ถ้าเป็นวันหลังวันนี้ · เกณฑ์เดียวกับ UWC Sync ที่ใช้วันที่เข้าพัก */
function naBk_(v){ var d = naDay_(v); return d && d > Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd') ? d : ''; }
/* ผังชั้น/ห้องในหน้าแฟ้มคนไข้: อ่านแค่ชื่อ โซน ห้อง จาก Customer_Profile (ไม่แคช ได้ค่าปัจจุบันเสมอ) · กติกาคัดคนเหมือน naZone_ */
/* 23/12/69 Note "ในวงกลมอยากทราบด้วยว่าแอดมิทกี่คน": ใครแอดมิทอยู่ รพ. ตอนนี้ จาก Patient_Out · เกณฑ์เดียวกับหน้าการเงิน (finOut_): ดูแถวที่ออกล่าสุดของแต่ละคน ถ้าเป็น "ไป รพ. / แอดมิท" และยังไม่ลงเวลากลับ
   แถวที่เวลาออกเป็นวันข้างหน้า = พิมพ์ปีผิด ไม่ใช้ · คืน [ชื่อ, วันที่ออก yyyy-MM-dd หรือ '-'] */
function naAdm_(ss){
  var po = ss.getSheetByName('Patient_Out'), last = {}, lim = Date.now() + 86400e3; if (!po || po.getLastRow() < 2) return [];
  var h = dvHead_(po), iN = h.indexOf('ชื่อคนไข้'), iK = h.indexOf('ประเภท'), iO = h.indexOf('เวลาออก'), iB = h.indexOf('เวลากลับ'); if (iN < 0 || iK < 0 || iO < 0 || iB < 0) return [];
  po.getRange(2, 1, po.getLastRow() - 1, h.length).getValues().forEach(function(r){
    var k = dvKey_(r[iN]); if (!k) return; var d = typeof r[iO] === 'number' ? new Date((r[iO] - 25569) * 86400e3) : dvDate_(r[iO]), t = d ? d.getTime() : 0; if (t > lim) return;
    if (!last[k] || t >= last[k].t) last[k] = {n: String(r[iN]).trim(), t: t, on: /แอดมิท/.test(String(r[iK])) && (r[iB] === '' || r[iB] == null)}; });
  return Object.keys(last).filter(function(k){ return last[k].on; }).map(function(k){ return [last[k].n, last[k].t ? Utilities.formatDate(new Date(last[k].t), DVTZ, 'yyyy-MM-dd') : '-']; });
}
function naPos_(){
  var ss = dvSS_(), v = ss.getSheetByName('Customer_Profile').getDataRange().getValues(), h = v[0].map(function(x){ return String(x).trim(); });
  var iN = dvIdx_(h, ['ชื่อคนไข้']), iA = dvIdx_(h, ['Active/Not']), iZ = h.indexOf('Zone'), iR = dvIdx_(h, ['เลขห้อง']), iD = h.indexOf('วันที่เข้าพัก'), out = [];
  for (var i = 1; i < v.length; i++){
    var n = String(v[i][iN] || '').trim(), z = iZ >= 0 ? String(v[i][iZ] || '').trim() : ''; if (!n || String(v[i][iA]) !== 'Active') continue;
    if (/^(center|ส่วนกลาง)/i.test(n) || (iZ >= 0 && n === z)) continue;
    var o = {n:n, z:z, r: iR >= 0 ? String(v[i][iR] || '').trim() : ''}, bk = iD >= 0 ? naBk_(v[i][iD]) : ''; if (bk) o.bk = bk; out.push(o);
  }
  naAdm_(ss).forEach(function(a){ var p = out.filter(function(x){ return x.n === a[0]; })[0] || out.filter(function(x){ return dvSame_(x.n, a[0]); })[0]; if (p && !p.bk) p.ad = a[1]; });
  return {ok:true, people:out};
}

/* ---------- ข้อมูลโซน: คนในโซน + สัญญาณชีพ/DTX/I-O วันนี้ + ใครต้องพลิกตัว + รอบพลิกล่าสุด ---------- */
function naZone_(req){
  var ss = dvSS_(), now = new Date(), nowS = Utilities.formatDate(now, TZ, 'yyyy-MM-dd HH:mm'), today = nowS.slice(0, 10), H = Number(nowS.slice(11, 13));
  var shift = H >= 7 && H < 19 ? 'D' : 'N', sStart = shift === 'D' ? today + ' 07:00' : (H >= 19 ? today + ' 19:00' : dvAddDay_(today, -1) + ' 19:00');
  // ข้อมูลที่อ่านช้า (Customer_Profile + Turning_Log 7 วัน + Turning_Round 24 ชม.) แคช 3 นาที · ล้างเมื่อบันทึกพลิกตัวจากเว็บ
  // 22/12/69 ความเร็ว: เก็บสำเนาไว้ 6 ชม. · เกิน 10 นาทีถือว่าเก่า → ส่งสำเนาเก่าไปก่อน (เร็ว) พร้อม stale:1 แล้วหน้าเว็บขอ fresh:1 ต่อทันที
  var ck = 'naz8:' + BRANCH, cache = CacheService.getScriptCache(), base = null, hit = null, stale = 0;
  try{ hit = JSON.parse(cache.get(ck) || 'null'); }catch(e){}
  if (hit && hit.b){ var age = Date.now() - (hit.at || 0); if (req.fresh ? age > 60e3 : false) hit = null; else { base = hit.b; if (age > 600e3) stale = 1; } }
  if (!base){
    var pv = ss.getSheetByName('Customer_Profile').getDataRange().getValues(), ph = pv[0].map(function(x){ return String(x).trim(); });
    var iN = dvIdx_(ph, ['ชื่อคนไข้']), iA = dvIdx_(ph, ['Active/Not']), iZ = ph.indexOf('Zone'), iR = dvIdx_(ph, ['เลขห้อง']), iO = ph.indexOf('ไม่อยู่ศูนย์'), iG = ph.indexOf('กลุ่มห้อง'), iC = dvIdx_(ph, ['ข้อควรระวัง']), iF = ph.indexOf('ประเภทอาหาร'), iB = ph.indexOf('รูปก่อนหลังทาน'), iM = ph.indexOf('ส่งรูปให้ยาให้ญาติ'), iE = ph.indexOf('ชื่อภาษาอังกฤษ'), iD = ph.indexOf('วันที่เข้าพัก');
    var people = [];
    for (var i = 1; i < pv.length; i++){
      var n = String(pv[i][iN] || '').trim(); if (!n || String(pv[i][iA]) !== 'Active') continue;
      if (/^(center|ส่วนกลาง)/i.test(n) || (iZ >= 0 && n === String(pv[i][iZ] || '').trim())) continue;
      people.push({n:n, en: iE >= 0 ? String(pv[i][iE] || '').trim().slice(0, 40) : '', z: iZ >= 0 ? String(pv[i][iZ] || '').trim() : '', r: iR >= 0 ? String(pv[i][iR] || '').trim() : '', g: iG >= 0 ? String(pv[i][iG] || '').trim() : '',
        away: iO >= 0 && /true/i.test(String(pv[i][iO])) ? 1 : 0, tf: iC >= 0 && String(pv[i][iC] || '').indexOf('พลิกตัวทุก') >= 0 ? 1 : 0, fk: iC >= 0 && String(pv[i][iC] || '').indexOf('พลิกตัวทุก') >= 0 ? 1 : 0, nt: iC >= 0 && String(pv[i][iC] || '').indexOf('ไม่ต้องพลิกตัว') >= 0 ? 1 : 0,
        tube: iF >= 0 && String(pv[i][iF] || '').trim() === 'อาหารทางสายยาง' ? 1 : 0, ba: iB >= 0 && /true/i.test(String(pv[i][iB])) ? 1 : 0, mp: iM >= 0 && /true/i.test(String(pv[i][iM])) ? 1 : 0, skip: iC >= 0 && String(pv[i][iC] || '').indexOf('⛔ ไม่ต้องลงระบบ') >= 0 ? 1 : 0});
      var bk = iD >= 0 ? naBk_(pv[i][iD]) : ''; if (bk) people[people.length - 1].bk = bk;
    }
    people.sort(function(a, b){ return a.z.localeCompare(b.z) || a.r.localeCompare(b.r, 'th', {numeric:true}); });
    // ไม่อยู่ศูนย์ (คอลัมน์นี้ในแอปเป็นสูตร ไม่มีในชีต): มีรายการออกนอกศูนย์ (Patient_Out) ที่ยังไม่ใส่เวลากลับ
    var po = ss.getSheetByName('Patient_Out');
    if (po && po.getLastRow() > 1){ var oh = dvHead_(po), oN = oh.indexOf('ชื่อคนไข้'), oB = oh.indexOf('เวลากลับ'), oL = po.getLastRow(), oS = Math.max(2, oL - 400);
      if (oN >= 0 && oB >= 0) po.getRange(oS, 1, oL - oS + 1, oh.length).getValues().forEach(function(r){ var nm = String(r[oN] || '').trim(); if (!nm || (r[oB] !== '' && r[oB] != null)) return;
        people.forEach(function(p){ if (p.n === nm || dvSame_(p.n, nm)) p.away = 1; }); }); }
    var find = function(nm){ for (var j = 0; j < people.length; j++) if (people[j].n === nm || dvSame_(people[j].n, nm)) return people[j]; return null; };
    // พลิกตัว: รายคนจาก Turning_Log 7 วัน (≥3 ครั้ง = ต้องพลิก เหมือนสูตรแอป) + ล่าสุด
    var cut7 = now.getTime() - 7 * 86400e3, tl = ss.getSheetByName('Turning_Log'), rounds = {};
    if (tl && tl.getLastRow() > 1){ var th = dvHead_(tl), tN = dvIdx_(th, ['ชื่อคนไข้']), tT = dvIdx_(th, ['เวลาบันทึก']), tP = dvIdx_(th, ['ท่า']), cnt = {};
      naTail_(tl, [tN, tT, tP], tT, cut7, 6000).forEach(function(r){ var d = dvDate_(r[tT]); if (!d || d.getTime() < cut7) return; var p = find(String(r[tN] || '').trim()); if (!p) return; var at = Utilities.formatDate(d, DVTZ, 'yyyy-MM-dd HH:mm');
        cnt[p.n] = (cnt[p.n] || 0) + 1; if (!p.tl || at > p.tl[0]) p.tl = [at, String(r[tP] || '').split(' (')[0]]; });
      people.forEach(function(p){ p.t7 = cnt[p.n] || 0; }); }
    // 22/12/69 ใครต้องพลิกตัว = สูตรเดียวกับแอป: ติ๊ก "🔄 พลิกตัวทุก 2 ชม." หรือ [พลิกตัวในรายงาน 7 วัน] > 3
    // (นับรายงานประจำวัน 7 วันที่ช่องเวลามีคำว่า พลิก/ตะแคง) · ติ๊ก "🚫 ไม่ต้องพลิกตัว" = ไม่นับจากรายงาน
    var ldr = ss.getSheetByName('Log_Daily_Report'), lc = {}, d7 = dvAddDay_(today, -7);
    if (ldr && ldr.getLastRow() > 1){ var lh2 = dvHead_(ldr), lN2 = lh2.indexOf('ชื่อคนไข้'), lD2 = lh2.indexOf('Date'),
        sl = ['07:00-10:00 น.', '10:00-13:00 น.', '13:00-16:00 น.', '16:00-19:00 น.', '19:00-22:00 น.', '22:00-01:00 น.', '01:00-04:00 น.', '04:00-07:00 น.'].map(function(k){ return lh2.indexOf(k); }).filter(function(x){ return x >= 0; });
      if (lN2 >= 0 && lD2 >= 0 && sl.length){ var lL2 = ldr.getLastRow(), lS2 = Math.max(2, lL2 - 1200), lK2 = lL2 - lS2 + 1, col = function(ci){ return ldr.getRange(lS2, ci + 1, lK2, 1).getValues(); },
          cN = col(lN2), cD = col(lD2), cS = sl.map(col);
        for (var q2 = 0; q2 < lK2; q2++){ var dd = naDay_(cD[q2][0]); if (!dd || dd <= d7 || dd > today) continue; var nm2 = String(cN[q2][0] || '').trim(); if (!nm2) continue;
          var tx = cS.map(function(c){ return String(c[q2][0] || ''); }).join(' '); if (/พลิก|ตะแคง/.test(tx)) lc[nm2] = (lc[nm2] || 0) + 1; } } }
    people.forEach(function(p){ var c = lc[p.n]; if (c == null) for (var k2 in lc) if (dvSame_(k2, p.n)) { c = lc[k2]; break; } p.r7 = c || 0; if (!p.tf && !p.nt && p.r7 > 3) p.tf = 1; });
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
  // แท็บที่ยังไม่เคยมีรูป (เช่น Change_Alert): ใช้โฟลเดอร์ชื่อเดียวกันข้างโฟลเดอร์รูป V/S ของสาขา (สร้างถ้ายังไม่มี) ให้แอปเปิดรูปได้แบบเดียวกัน
  if (tab !== 'Vitals_Log'){ var vf = naImgFolder_('Vitals_Log'), pr = vf && vf.getParents();
    if (pr && pr.hasNext()){ var par = pr.next(), ex = par.getFoldersByName(dir), fo2 = ex.hasNext() ? ex.next() : par.createFolder(dir); props.setProperty(pk, fo2.getId()); return fo2; } }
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
    put(['ID'], id); put(['ชื่อคนไข้'], name); put(['เวลาวัด'], naAtS_());
    put(['ความดันบน'], f.sys); put(['ความดันล่าง'], f.dia); put(['ชีพจร'], f.pr); put(['หายใจ'], f.rr); put(['ออกซิเจน'], f.o2); put(['อุณหภูมิ'], f.t); put(['น้ำตาล DTX'], f.dtx);
    put(['น้ำเข้า (ml)'], f.win); put(['น้ำออก (ml)'], f.wout); put(['เวร I/O'], io); put(['ผู้วัด'], naWho_(me)); put(['หมายเหตุ'], note);
    Object.keys(ph).forEach(function(k){ var c = h.indexOf(k); if (c >= 0 && ph[k]) row[c] = ph[k]; });
    var idc = h.indexOf('ID'); if (idc >= 0 && naHasId_(sh, idc, id)) return {ok:true, id:id, dup:1};   // กดซ้ำ/ส่งซ้ำ ไม่ลงซ้ำ
    sh.getRange(sh.getLastRow() + 1, 1, 1, row.length).setValues([row]);
    dvCDel_('dvv2:' + BRANCH); dvCDel_('dcc1:' + BRANCH); naVitDel_();
    return {ok:true, id:id};
  } finally { lock.releaseLock(); }
}
function naHasId_(sh, col, id){ var n = sh.getLastRow(), k = NA_AGO ? 3000 : 300; if (n < 2) return false; var st = Math.max(2, n - k), v = sh.getRange(st, col + 1, n - st + 1, 1).getValues(); return v.some(function(r){ return String(r[0]) === id; }); }   // ส่งช้า = ค้นย้อนลึกขึ้น กันลงซ้ำ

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
    put('ID', id); put('เวลาบันทึก', naAtS_()); put('Zone', zone); put('ห้อง', String(req.room || '').slice(0, 40)); put('ผู้ทำ', naWho_(me)); put('หมายเหตุ', note);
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
  return naAppend_('Meal_Log', function(put){ put('ID', id); put('ชื่อคนไข้', name); put('เวลาบันทึก', naAtS_()); put('มื้อ', meal); put('รูป', ph['รูป']); put('รูปหลังทาน', ph['รูปหลังทาน']);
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
  var now = naAt_(), H = Number(Utilities.formatDate(now, TZ, 'H')), note = naNote_(req.note), id = naId_(req);
  return naAppend_('Hygiene_Checklist', function(put){ put('ID', id); put('วันที่', Utilities.formatDate(now, TZ, 'M/d/yyyy')); put('เวร', H >= 7 && H < 19 ? 'D' : 'N'); put('ชื่อคนไข้', name);
    NA_HYG.forEach(function(k){ put(k, items.indexOf(k) >= 0); }); put('ผู้ทำ', naWho_(me)); put('หมายเหตุ', note); put('เวลาบันทึก', naAtS_()); }, id, ['nast1:']);
}
/* ① เริ่มเวร → Shift_Checkin (ยอดคนไข้/ไม่อยู่ศูนย์/ยอดดูแล คำนวณแบบสูตรแอป · ผู้ดูแลห้องN ตามกลุ่มห้องเรียง ก-ฮ) */
function naSaveShift_(me, req){
  var zone = String(req.zone || '').trim(); if (!zone) throw new Error('เลือกโซนก่อน');
  var ph = naPhotos_('Shift_Checkin', req.photos); if (!ph['รูปอุปกรณ์']) throw new Error('ต้องมีรูปอุปกรณ์อย่างน้อย 1 รูป');
  var shift = naPick_(req.shift, NA_SHIFT), o2 = naPick_(req.o2, NA_O2), ambu = req.ambu ? naPick_(req.ambu, NA_AMBU) : '', eq = naList_(req.eq, NA_EQ);
  var recv = naNames_(req.recv); if (!recv.length) recv = [naWho_(me)];
  var z = naZone_({}), ps = z.people.filter(function(p){ return p.z === zone && !p.skip && p.r && !(p.bk > z.today); });
  var tot = ps.length, away = ps.filter(function(p){ return p.away; }).length;
  var groups = dcUniq_(z.people.filter(function(p){ return p.z === zone && p.g; }).map(function(p){ return p.g; })).sort();
  var rooms = req.rooms || {}, o2p = (req.o2p || []).map(String).filter(function(n){ return z.people.some(function(p){ return p.n === n; }); });
  var note = naNote_(req.note), id = naId_(req);
  return naAppend_('Shift_Checkin', function(put){ put('ID', id); put('เวลาบันทึก', naAtS_()); put('เวร', shift); put('Zone', zone); put('ยอดคนไข้', tot); put('ไม่อยู่ศูนย์', away); put('ยอดดูแล', tot - away);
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
  var z = naZone_({}), ps = z.people.filter(function(p){ return p.z === zone && !p.away && !(p.bk > z.today) && (!room || p.g === room); });
  var it = req.items || {};
  var rows = ps.slice(0, 30).map(function(p){ var x = it[p.n] || {}, bad = x.st === 'มีเรื่อง'; var t = bad ? naNote_(x.t) : ''; if (bad && !t) throw new Error('ใส่เรื่องของ ' + p.n); return [p.n, bad ? 'มีเรื่อง' : 'ปกติ', t]; });
  return naAppend_('Handover_Round', function(put){ put('ID', id); put('เวลาบันทึก', naAtS_()); put('Zone', zone); put('ห้อง', room); put('เวร', shift); put('ผู้ส่งเวร', naWho_(me)); put('ผู้รับเวร', recv);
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
  ['Victory', 'Srinakarin', 'Rama3'].forEach(function(b){ BRANCH = b; DVTZ = TZ; var c = CacheService.getScriptCache(); c.remove('naz8:' + b); c.remove('nast1:' + b); dvCDel_('dvv2:' + b);
    var t0 = Date.now(), ss = dvSS_(), t1 = Date.now(); ss.getSheetByName('Customer_Profile').getDataRange().getValues(); var t2 = Date.now();
    var tl = ss.getSheetByName('Turning_Log'), th = dvHead_(tl), n7 = dvTail_(tl, dvIdx_(th, ['เวลาบันทึก']), Date.now() - 7 * 86400e3, 6000).length, t3 = Date.now();
    naVitDel_(); var V = naVit2_(), t4 = Date.now(); naStaffAll_(); var t5 = Date.now(); c.remove('naz8:' + b); naVitDel_(); var z = naZone_({}), t6 = Date.now(); naStat_(); var t7 = Date.now();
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
function naZoneStale_(){ try{ var c = CacheService.getScriptCache(), k = 'naz8:' + BRANCH, h = JSON.parse(c.get(k) || 'null'); if (h && h.b){ h.at = 0; c.put(k, JSON.stringify(h), 21600); } }catch(e){} }
function naBase_(){ try{ var h = JSON.parse(CacheService.getScriptCache().get('naz8:' + BRANCH) || 'null'); return h && h.b; }catch(e){ return null; } }
function naFlag_(name, f){ var b = naBase_(); if (!b) return 0; for (var i = 0; i < b.people.length; i++) if (b.people[i].n === name) return b.people[i][f] ? 1 : 0; return 0; }
/* บันทึกพลิกตัวจากเว็บ: แก้แคชโซนตรงจุด แทนการล้างแคช (ล้างแล้วคนถัดไปต้องรอโหลดใหม่ทั้งก้อน) */
function naTurnPatch_(zone, who, items){
  try{ var c = CacheService.getScriptCache(), k = 'naz8:' + BRANCH, h = JSON.parse(c.get(k) || 'null'), b = h && h.b; if (!b) return; var at = naNowTxt_();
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

/* ---------- ชุดที่ 3 (22/12/69 Note เลือก "ทำครบทุกหน้า A–F"): ฟังก์ชันในแอปสาขาที่เว็บยังไม่มี ----------
   ทุกอย่างอ่าน/เขียนแท็บเดิมของแอปสาขา ค่า enum ตามแอป (อ่านจาก app def VICTORY 22/12/69)
   A ตั้งค่า DTX (Customer_Profile) · B งานสุขลักษณะตามตาราง (Hygiene_Schedule → บันทึกใน Zone_Round) · C ชั่งน้ำหนัก (Zone_Round งาน ⚖️ + น้ำหนัก)
   D แจ้งอาการเปลี่ยน (Change_Alert) · E คนไข้ออกนอกศูนย์ (Patient_Out) · F ไม่ถ่าย 2 วัน+ (Log_Daily_Report ถ่ายล่าสุด), งานวันนี้/ตั้งค่างานประจำ (Care_Schedule + Care_Task_Log) */
var NA_DTXT = ['06:00 ก่อนอาหารเช้า', '12:00 ก่อนอาหารกลางวัน', '18:00 ก่อนอาหารเย็น', '22:00 ก่อนนอน'], NA_DTXF = ['ทุกสัปดาห์', '2 สัปดาห์ครั้ง', 'ตามวันที่ของเดือน', 'วันคี่', 'วันคู่'];
var NA_DTXD = ['ทุกวัน', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'], NA_DTXE = ['ของคนไข้', 'ของศูนย์'];
var NA_OUT = ['🏥 ไป รพ. / แอดมิท', '🩺 ไปหาหมอตามนัด', '👨‍👩‍👧 ออกไปกับญาติ', '🏠 กลับบ้านชั่วคราว'];
var NA_SYM = ['ซึมลง/สับสนมากขึ้น', 'กิน/ดื่มน้อยลง', 'ตัวร้อน/มีไข้', 'หายใจเร็ว/หอบ', 'ไอ/สำลัก', 'ปัสสาวะน้อยลง/สีเข้ม', 'ถ่ายเหลว/ท้องผูกผิดปกติ', 'ปวดมากขึ้น', 'ล้ม', 'ผิวหนัง/แผลเปลี่ยนแปลง', 'อื่นๆ', 'พบรอยช้ำ/แผลใหม่ (Bruise / new wound)'], NA_BRUISE = 'พบรอยช้ำ/แผลใหม่ (Bruise / new wound)';
var NA_SPOT = ['ศีรษะ/ใบหน้า (Head, face)', 'แขนซ้าย (Left arm)', 'แขนขวา (Right arm)', 'มือ (Hands)', 'หน้าอก/ท้อง (Chest, belly)', 'หลัง (Back)', 'ก้นกบ/สะโพก (Hip, sacrum)', 'ขาซ้าย (Left leg)', 'ขาขวา (Right leg)', 'เท้า/ส้นเท้า (Feet, heels)', 'อื่นๆ (Other)'];
var NA_ZTASK = ['💧 ให้น้ำ (Water)', '🍼 ให้นม (Milk)', '🛁 อาบน้ำ (Bath)', '🧼 เช็ดตัว (Bed bath)', '🧴 สระผม (Hair wash)', '🪒 โกนหนวด (Shave)', '🛏️ เปลี่ยนผ้าปู (Change bed sheets)', '🧷 เปลี่ยนแพมเพิส (Diaper change)', '🚽 เทปัสสาวะ (Empty urine bag)', '🧹 ทำความสะอาด 5ส (Cleaning 5S)', '🫧 ทาครีม/ทาผิว (Skin cream)', '🌟 กิจกรรมพิเศษ: พานั่งเก้าอี้ (Sit in chair)', '🌟 กิจกรรมพิเศษ: พาเดิน/ชมสวน (Walk/garden)', '🌟 กิจกรรมพิเศษ: อื่นๆ (Other)', '✂️ ตัดผม (Haircut)', '💅 ตัดเล็บ (Nail trim)', '🏥 พบแพทย์/ผลตรวจ (Doctor visit/results)', '🛒 ของใช้ใกล้หมด (Supplies running low)', '🌟 กิจกรรมพิเศษ: วันเกิด (Birthday)', '🌟 กิจกรรมพิเศษ: กิจกรรมกลุ่ม (Group activity)', '⚖️ ชั่งน้ำหนัก (Weight)', '🦶 แช่เท้า (Foot soak)', '🧽 ล้างรถเข็นอาบน้ำ/กะละมัง/กระบอกปัสสาวะ (Clean shower chair/basin/urinal)', '🔁 เปลี่ยนสาย feed (Change feeding set)', '🧪 ล้างสาย suction (Clean suction line)', '🧊 ล้างตู้เย็น (Clean fridge)', '📦 เบิกของใช้ (Requisition)', '🩹 เปลี่ยน strap NG (Change NG strap)', '🌅 กิจกรรมเช้า (Morning activity)', '🥤 ล้างแก้ว/เหยือก (Wash cups/jugs)'];   // enum งาน ของ Zone_Round ในแอป
var NA_AST = ['รอพยาบาล', 'พยาบาลรับทราบ', 'ส่งต่อแพทย์/รพ.', 'ปิดเคส'], NA_WT = '⚖️ ชั่งน้ำหนัก (Weight)';
var NA_CSW = ['วันในสัปดาห์', 'วันที่ของเดือน', 'วันคี่', 'วันคู่', 'ทุก N วัน'], NA_CSD = ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์', 'อาทิตย์'];
NA_IMG.Zone_Round = ['รูป', 'รูป2', 'รูป3', 'รูป4', 'รูป5', 'รูป6', 'รูป7', 'รูป8', 'รูป9', 'รูป10', 'รูป11', 'รูป12', 'รูป13', 'รูป14', 'รูป15', 'รูป16', 'รูป17', 'รูป18', 'รูป19', 'รูป20'];
NA_IMG.Change_Alert = ['รูป'];
var NA_GONE_NOTE = 'ระบบปิดเอง: คนไข้ออกแล้ว (ไม่ใช่พยาบาลตรวจ)';

function na3_(sub, me, req){
  if (sub === 'more') return naMore_(req);
  if (sub === 'dtxset'){ if (!me.approver) throw new Error('เฉพาะพยาบาลหรือ CS'); return naDtxSet_(me, req); }
  if (sub === 'zround') return naZRound_(me, req);
  if (sub === 'alert') return naAlert_(me, req);
  if (sub === 'alertup'){ if (!me.approver) throw new Error('เฉพาะพยาบาลหรือ CS'); return naAlertUp_(me, req); }
  if (sub === 'out') return naOut_(me, req);
  if (sub === 'back') return naBack_(me, req);
  if (sub === 'caredone') return naCareDone_(me, req);
  if (sub === 'careset'){ if (!me.approver) throw new Error('เฉพาะพยาบาลหรือ CS'); return naCareSet_(me, req); }
  return null;
}
function naEL_(v){ return String(v == null ? '' : v).split(/\s*,\s*/).map(function(x){ return x.trim(); }).filter(String); }
function naYes_(v){ return v === true || /^true$/i.test(String(v)); }
function naDay_(v){ var d = dvDate_(v); return d ? Utilities.formatDate(d, DVTZ, 'yyyy-MM-dd') : ''; }
function naDaysBetween_(a, b){ return Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 86400e3); }
function naWd_(ymd){ return new Date(ymd + 'T12:00:00Z').getUTCDay(); }   // 0 = อาทิตย์
/* A · DTX ถึงวันนี้ = สูตร [DTX ถึงวันนี้] ของแอป */
function naDtxDue_(c, today){
  if (!c.on || !c.t.length) return false; var day = Number(today.slice(8, 10));
  if (c.f === 'ตามวันที่ของเดือน') return c.dd.indexOf(String(day)) >= 0;
  if (c.f === 'วันคี่') return day % 2 === 1; if (c.f === 'วันคู่') return day % 2 === 0;
  var wd = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'][naWd_(today)];
  if (!(c.d.indexOf('ทุกวัน') >= 0 || c.d.indexOf(wd) >= 0)) return false;
  return c.f !== '2 สัปดาห์ครั้ง' || !c.s || Math.abs(naDaysBetween_(c.s, today)) % 14 === 0;
}
/* ข้อมูลเสริมของหน้า NA (อ่านเมื่อเปิดหน้าที่ใช้ · แคช 2 นาที ล้างเมื่อบันทึกจากเว็บ):
   ตั้งค่า DTX/วิธีอาบน้ำ/น้ำหนักรายคน · คนไข้ที่อยู่นอกศูนย์ · งานสุขลักษณะสัปดาห์นี้ · แจ้งอาการ 3 วัน · ไม่ถ่าย · งานประจำวันนี้ */
function naMore_(req){
  // แคช 6 ชม. · เกิน 2 นาทีถือว่าเก่า → ส่งสำเนาไปก่อน (เร็ว) พร้อม stale:1 แล้วหน้าเว็บขอ fresh:1 ต่อเบื้องหลัง (แบบเดียวกับข้อมูลโซน)
  // 2 ส่วนเรียกขนานกันจากหน้าเว็บ: part 1 = แฟ้ม/ออกนอก/สุขลักษณะ/Zone_Round/แจ้งอาการ · part 2 = ไม่ถ่าย/งานประจำ
  var part = Number(req.part) === 2 ? 2 : 1, ck = 'nam' + (part === 2 ? '1b:' : '1a:') + BRANCH, c = CacheService.getScriptCache();
  if (!req.fresh){ try{ var hit = c.get(ck); if (hit){ var o0 = JSON.parse(hit); if (Date.now() - (o0.ms || 0) > 120e3) o0.stale = 1; return o0; } }catch(e){} }
  var T0 = Date.now(), tm = {}, tk = function(k){ tm[k] = Date.now() - T0; };
  var ss = dvSS_(), now = new Date(), nowS = Utilities.formatDate(now, TZ, 'yyyy-MM-dd HH:mm'), today = nowS.slice(0, 10);
  var mon = dvAddDay_(today, -((naWd_(today) + 6) % 7)), out = {ok:true, at:nowS, today:today, mon:mon, part:part, p:{}, out:[], hyg:[], zr:[], al:[], cs:[], ctl:{}, bml:{},
    E:{dtxt:NA_DTXT, dtxf:NA_DTXF, dtxd:NA_DTXD, dtxe:NA_DTXE, out:NA_OUT, sym:NA_SYM, spot:NA_SPOT, ast:NA_AST, ztask:NA_ZTASK, csw:NA_CSW, csd:NA_CSD}};
  tk('open');
  if (part === 1){
  // Customer_Profile: ตั้งค่า DTX, วิธีอาบน้ำ, น้ำหนัก, ส่วนสูง
  var pv = ss.getSheetByName('Customer_Profile').getDataRange().getValues(), ph = pv[0].map(function(x){ return String(x).trim(); }), I = function(k){ return ph.indexOf(k); };
  var iN = I('ชื่อคนไข้'), iA = I('Active/Not');
  var gone = [];   // ชื่อที่แฟ้มเป็น Inactive (ใช้ปิดแจ้งอาการที่ค้าง)
  for (var i = 1; i < pv.length; i++){ var r = pv[i], n = String(r[iN] || '').trim(); if (n && String(r[iA]) === 'Inactive') gone.push(n); if (!n || String(r[iA]) !== 'Active') continue;
    var g = function(k){ var j = I(k); return j >= 0 ? r[j] : ''; };
    var cfg = {on: naYes_(g('เจาะน้ำตาล')), t: naEL_(g('DTX เวลา')), f: String(g('DTX ความถี่') || ''), d: naEL_(g('DTX วัน')), s: naDay_(g('DTX รอบเริ่ม')), dd: naEL_(g('DTX วันที่')), e: String(g('DTX อุปกรณ์') || ''), fam: naYes_(g('ส่งรูป DTX ให้ญาติ'))};
    cfg.due = naDtxDue_(cfg, today) ? 1 : 0;
    out.p[n] = {dtx: cfg, bath: String(g('การอาบน้ำ') || ''), wt: dvNum_(g('น้ำหนัก(kg.)')), ht: dvNum_(g('ส่วนสูง(cm.)')), food: String(g('ประเภทอาหาร') || '').trim()}; }
  tk('cp');
  // E · ออกนอกศูนย์ที่ยังไม่กลับ
  var po = ss.getSheetByName('Patient_Out');
  if (po && po.getLastRow() > 1){ var oh = dvHead_(po), o = function(k){ return oh.indexOf(k); }, ov = po.getRange(Math.max(2, po.getLastRow() - 400), 1, Math.min(po.getLastRow() - 1, 401), oh.length).getValues();
    ov.forEach(function(r){ var n = String(r[o('ชื่อคนไข้')] || '').trim(); if (!n || r[o('เวลากลับ')] !== '' && r[o('เวลากลับ')] != null) return; var d = dvDate_(r[o('เวลาออก')]);
      out.out.push({id:String(r[o('ID')]), n:n, k:String(r[o('ประเภท')] || ''), to:String(r[o('ไปที่')] || ''), at: d ? Utilities.formatDate(d, DVTZ, 'yyyy-MM-dd HH:mm') : '', by:String(r[o('ผู้บันทึก')] || '')}); }); }
  tk('po');
  // B · ตารางงานสุขลักษณะ + งานที่ลงใน Zone_Round ตั้งแต่จันทร์
  var hs = ss.getSheetByName('Hygiene_Schedule');
  if (hs && hs.getLastRow() > 1){ var hv = hs.getDataRange().getValues(), hh = hv[0].map(String), x = function(k){ return hh.indexOf(k); };
    for (var j = 1; j < hv.length; j++){ var r2 = hv[j]; if (!r2[x('ลำดับวัน')]) continue;
      out.hyg.push({id:String(r2[x('ID')]), d:Number(r2[x('ลำดับวัน')]), sh:String(r2[x('เวร')] || ''), nm:String(r2[x('ชื่องาน')] || ''), v:String(r2[x('ค่างาน')] || ''), k:String(r2[x('คำค้น')] || ''),
        sc:String(r2[x('ขอบเขต')] || ''), sv:String(r2[x('ค่าขอบเขต')] || ''), ty:String(r2[x('ชนิดบันทึก')] || 'รูป'), o:Number(r2[x('ลำดับ')]) || 0}); }
    out.hyg.sort(function(a, b){ return a.d - b.d || a.o - b.o; }); }
  tk('hs');
  var zr = ss.getSheetByName('Zone_Round'), monMs = new Date(mon + 'T00:00:00+07:00').getTime();
  if (zr && zr.getLastRow() > 1){ var zh = dvHead_(zr), zt = zh.indexOf('เวลาบันทึก'), zc = ['Zone', 'ชื่อคนไข้', 'งาน', 'รูป', 'ผู้ทำ', 'น้ำหนัก'].map(function(k){ return zh.indexOf(k); });
    naTail_(zr, [zt].concat(zc), zt, monMs - 90 * 86400e3, 3000).forEach(function(r){ var d = dvDate_(r[zt]); if (!d) return; var at = Utilities.formatDate(d, DVTZ, 'yyyy-MM-dd HH:mm'), w = dvNum_(r[zc[5]]);
      if (d.getTime() < monMs && w == null) return;   // ก่อนสัปดาห์นี้ เก็บเฉพาะน้ำหนัก (ใช้ดูครั้งก่อน/กราฟ)
      out.zr.push([at, String(r[zc[0]] || ''), naEL_(r[zc[1]]), String(r[zc[2]] || ''), r[zc[3]] ? 1 : 0, String(r[zc[4]] || ''), w]); }); }
  tk('zr');
  // D · แจ้งอาการ 3 วัน + ที่ยังรอพยาบาล
  var ca = ss.getSheetByName('Change_Alert'), cut3 = now.getTime() - 3 * 86400e3;
  if (ca && ca.getLastRow() > 1){ var ah = dvHead_(ca), a = function(k){ return ah.indexOf(k); }, aS = Math.max(2, ca.getLastRow() - 300), av = ca.getRange(aS, 1, Math.min(ca.getLastRow() - 1, 301), ah.length).getValues();
    var actN = Object.keys(out.p), isAct = function(n){ return out.p[n] || actN.some(function(x){ return dvSame_(x, n); }); };
    av.forEach(function(r, ri){ var d = dvDate_(r[a('เวลาบันทึก')]), st = String(r[a('สถานะ')] || ''); if (!d) return;
      // คนไข้ออกแล้ว (แฟ้ม Inactive และไม่ตรงกับคน Active) → ปิดเคสเอง เก็บข้อความเดิมไว้ ไม่ถือว่าพยาบาลตรวจ
      var an = String(r[a('ชื่อคนไข้')] || '').trim();
      if (st === 'รอพยาบาล' && an && actN.length > 5 && !isAct(an) && gone.some(function(x){ return dvSame_(x, an); })){
        try{ ca.getRange(aS + ri, a('สถานะ') + 1).setValue('ปิดเคส'); if (a('พยาบาลบันทึก') >= 0 && !String(r[a('พยาบาลบันทึก')] || '')) ca.getRange(aS + ri, a('พยาบาลบันทึก') + 1).setValue(NA_GONE_NOTE); st = 'ปิดเคส'; }catch(e){} }
      if (d.getTime() < cut3 && st !== 'รอพยาบาล') return;
      out.al.push({id:String(r[a('ID')]), n:String(r[a('ชื่อคนไข้')] || '').trim(), at:Utilities.formatDate(d, DVTZ, 'yyyy-MM-dd HH:mm'), sym:String(r[a('อาการ')] || ''), spot:String(r[a('ตำแหน่ง')] || ''),
        ph:String(r[a('รูป')] || ''), t:String(r[a('รายละเอียด')] || ''), by:String(r[a('ผู้แจ้ง')] || ''), st:st, rn:String(r[a('พยาบาลบันทึก')] || '')}); });
    out.al.reverse(); }
  tk('ca');
  out.out = out.out.filter(function(o){ return out.p[o.n] || Object.keys(out.p).some(function(n){ return dvSame_(n, o.n); }); });   // เฉพาะคนที่ยัง Active
  } // part 1
  if (part === 2){
  // F · ไม่ถ่าย: วันที่ถ่ายล่าสุดจากรายงานประจำวัน (สูตร [ไม่ถ่าย(วัน)] ของแอป)
  var ld = ss.getSheetByName('Log_Daily_Report'), last = {};
  if (ld && ld.getLastRow() > 1){ var lh = dvHead_(ld), lN = lh.indexOf('ชื่อคนไข้'), lD = lh.indexOf('Date'), lB = lh.indexOf('ถ่ายล่าสุด');
    // อ่านแค่ 3 คอลัมน์ทีละคอลัมน์ ช่วง ~1,500 แถวล่าสุด (ราว 2 สัปดาห์) — อ่านทั้งช่วงกว้างของชีตนี้ช้า ~3 วินาที
    if (lN >= 0 && lB >= 0){ var lL = ld.getLastRow(), lS = Math.max(2, lL - 1500), lK = lL - lS + 1, cn = ld.getRange(lS, lN + 1, lK, 1).getValues(), cb = ld.getRange(lS, lB + 1, lK, 1).getValues();
      for (var li = 0; li < lK; li++){ var n = String(cn[li][0] || '').trim(), b = naDay_(cb[li][0]); if (!n || !b || b > today) continue; if (!last[n] || b > last[n]) last[n] = b; } } }
  out.bml = last;   // ชื่อ → วันที่ถ่ายล่าสุด (หน้าเว็บจับคู่กับรายชื่อ)
  tk('ld');
  // F · งานประจำ (Care_Schedule) ถึงกำหนดวันนี้ + ทำแล้ววันนี้ (Care_Task_Log)
  var cs = ss.getSheetByName('Care_Schedule');
  if (cs && cs.getLastRow() > 1){ var chh = dvHead_(cs), q = function(k){ return chh.indexOf(k); }, cv = cs.getRange(2, 1, cs.getLastRow() - 1, chh.length).getValues();
    cv.forEach(function(r){ var id = String(r[q('ID')] || ''), n = String(r[q('ชื่อคนไข้')] || '').trim(); if (!id || !n) return;
      var o2 = {id:id, n:n, job:String(r[q('งาน')] || ''), w:String(r[q('ทำเมื่อ')] || ''), wd:naEL_(r[q('วันในสัปดาห์')]), md:naEL_(r[q('วันที่ของเดือน')]), ev:dvNum_(r[q('ทุกกี่วัน')]), st:naDay_(r[q('เริ่มวันที่')]),
        tm:String(r[q('เวลา')] || ''), end:naDay_(r[q('สิ้นสุดวันที่')]), note:String(r[q('หมายเหตุ')] || '')};
      o2.due = naCareDue_(o2, today) ? 1 : 0; out.cs.push(o2); }); }
  tk('cs');
  var ct = ss.getSheetByName('Care_Task_Log'), dayMs = new Date(today + 'T00:00:00+07:00').getTime();
  if (ct && ct.getLastRow() > 1){ var th = dvHead_(ct), tT = th.indexOf('เวลาบันทึก'), tJ = th.indexOf('งาน'), tB = th.indexOf('ผู้ทำ');
    naTail_(ct, [tT, tJ, tB], tT, dayMs, 600).forEach(function(r){ var d = dvDate_(r[tT]); if (!d || d.getTime() < dayMs) return; out.ctl[String(r[tJ])] = [Utilities.formatDate(d, DVTZ, 'HH:mm'), String(r[tB] || '')]; }); }
  tk('ct');
  } // part 2
  out.tm = tm; out.ms = Date.now(); try{ c.put(ck, JSON.stringify(out), 21600); }catch(e){}
  return out;
}
function naCareDue_(o, today){
  if (o.end && today > o.end) return false; var day = Number(today.slice(8, 10));
  if (o.w === 'วันในสัปดาห์') return o.wd.indexOf(['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'][naWd_(today)]) >= 0;
  if (o.w === 'วันที่ของเดือน') return o.md.indexOf(String(day)) >= 0;
  if (o.w === 'วันคี่') return day % 2 === 1; if (o.w === 'วันคู่') return day % 2 === 0;
  if (o.w === 'ทุก N วัน') return !!(o.ev && o.st && today >= o.st && naDaysBetween_(o.st, today) % o.ev === 0);
  return false;
}
function naMoreDel_(){ try{ CacheService.getScriptCache().removeAll(['nam1a:' + BRANCH, 'nam1b:' + BRANCH]); }catch(e){} }
function naCPRow_(name){
  var sh = dvSS_().getSheetByName('Customer_Profile'), h = dvHead_(sh), iN = h.indexOf('ชื่อคนไข้'), v = sh.getRange(2, iN + 1, sh.getLastRow() - 1, 1).getValues();
  for (var i = 0; i < v.length; i++) if (String(v[i][0]).trim() === name) return {sh:sh, h:h, row:i + 2};
  throw new Error('ไม่พบชื่อในแฟ้มคนไข้: ' + name);
}
/* A · บันทึกตั้งค่า DTX (แก้แถวเดิมใน Customer_Profile · เก็บประวัติใน NA_EditLog) · toggle = สลับเจาะน้ำตาลอย่างเดียว */
function naDtxSet_(me, req){
  var name = String(req.name || '').trim(); if (!name) throw new Error('เลือกผู้รับบริการก่อน');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    var R = naCPRow_(name), h = R.h, cur = R.sh.getRange(R.row, 1, 1, h.length).getValues()[0], set = {}, s = '';
    if (req.toggle) set['เจาะน้ำตาล'] = !naYes_(cur[h.indexOf('เจาะน้ำตาล')]);
    else {
      var on = !!req.on, t = naList_(req.t, NA_DTXT), f = req.f ? naPick_(req.f, NA_DTXF) : '', d = naList_(req.d, NA_DTXD), dd = (req.dd || []).map(String).filter(function(x){ return /^([1-9]|[12]\d|3[01])$/.test(x); });
      if (on && !t.length) throw new Error('เลือกเวลาเจาะ');
      if (on && !f) throw new Error('เลือกความถี่');
      if (on && /สัปดาห์/.test(f) && !d.length) throw new Error('เลือกวัน');
      if (on && f === 'ตามวันที่ของเดือน' && !dd.length) throw new Error('เลือกวันที่');
      s = String(req.s || ''); if (s && !/^\d{4}-\d\d-\d\d$/.test(s)) throw new Error('วันเริ่มไม่ถูกต้อง');
      set = {'เจาะน้ำตาล': on, 'DTX เวลา': t.join(' , '), 'DTX ความถี่': f, 'DTX วัน': /สัปดาห์/.test(f) ? d.join(' , ') : '', 'DTX วันที่': f === 'ตามวันที่ของเดือน' ? dd.join(' , ') : '',
        'DTX อุปกรณ์': req.e ? naPick_(req.e, NA_DTXE) : '', 'ส่งรูป DTX ให้ญาติ': !!req.fam};
      if (f === '2 สัปดาห์ครั้ง') set['DTX รอบเริ่ม'] = adMdy_(s || adToday_()); else set['DTX รอบเริ่ม'] = '';
    }
    var ch = [];
    Object.keys(set).forEach(function(k){ var c = h.indexOf(k); if (c < 0) return; var ov = cur[c], nv = set[k], os = ov instanceof Date ? naDay_(ov) : String(ov == null ? '' : ov), ns = k === 'DTX รอบเริ่ม' && nv ? s || adToday_() : String(nv);   // วันที่เขียนเป็นข้อความ M/d/yyyy ไม่ใช่ Date: เขตเวลาของชีตแต่ละสาขาไม่ตรงกัน วันจะเลื่อนไป 1 วัน
      if (os.toLowerCase() !== ns.toLowerCase()) { R.sh.getRange(R.row, c + 1).setValue(nv); ch.push([k, c, os, ns]); } });
    if (ch.length) naEditLog_(me, 'Customer_Profile', 'DTX', name, ch);
    naMoreDel_(); return {ok:true, n:ch.length};
  } finally { lock.releaseLock(); }
}
/* B/C · Zone_Round 1 แถว (เหมือนฟอร์ม Zone_Round_Form ของแอป): งานสุขลักษณะ/งานส่วนกลาง/งานอื่น/ชั่งน้ำหนัก */
/* 25/12/69: งานในตาราง Hygiene_Schedule ของแต่ละสาขามีชื่อที่ไม่อยู่ใน NA_ZTASK → รับทุกค่างานที่อยู่ในตารางของสาขานั้น */
function naHygVals_(){
  var hs = dvSS_().getSheetByName('Hygiene_Schedule'); if (!hs || hs.getLastRow() < 2) return [];
  var v = hs.getDataRange().getValues(), c = v[0].map(String).indexOf('ค่างาน'); if (c < 0) return [];
  return v.slice(1).map(function(r){ return String(r[c] || '').trim(); }).filter(String);
}
function naZRound_(me, req){
  var tasks = (req.tasks || []).map(String).map(function(x){ return x.trim(); }).filter(String).slice(0, 5); if (!tasks.length) throw new Error('เลือกงาน');
  var okT = tasks.every(function(x){ return NA_ZTASK.indexOf(x) >= 0; }) ? NA_ZTASK : NA_ZTASK.concat(naHygVals_());
  tasks.forEach(function(x){ if (okT.indexOf(x) < 0) throw new Error('งานไม่ถูกต้อง: ' + x); });
  var names = (req.names || []).map(function(x){ return String(x).trim(); }).filter(String).slice(0, 40), zone = String(req.zone || '').trim().slice(0, 60);
  var w = req.weight === '' || req.weight == null ? '' : naNum_(req.weight, 15, 250), wtOnly = tasks.length === 1 && tasks[0] === NA_WT;
  if (wtOnly && (w === '' || names.length !== 1)) throw new Error('กรอกน้ำหนักทีละคน');
  var wOnly = tasks.every(function(x){ return /^💧/.test(x); });   // 24/12/69 Note: ให้น้ำระหว่างมื้อไม่ต้องถ่ายรูป
  var bsOnly = tasks.every(function(x){ return /bedside/i.test(x); });   // 29/12/69 Note: งานอัปเดต Bedside ไม่ต้องถ่ายรูป (ดูที่หน้า Bedside)
  var ph = naPhotos_('Zone_Round', req.photos); if (!wtOnly && !wOnly && !bsOnly && !ph['รูป']) throw new Error('ต้องมีรูปอย่างน้อย 1 รูป');
  var note = naNote_(req.note), id = naId_(req);
  var r = naAppend_('Zone_Round', function(put){ put('ID', id); put('เวลาบันทึก', naAtS_()); put('Zone', zone); put('ชื่อคนไข้', names.join(' , ')); put('งาน', tasks.join(' , '));
    Object.keys(ph).forEach(function(k){ put(k, ph[k]); }); put('ผู้ทำ', naWho_(me)); put('หมายเหตุ', note); put('น้ำหนัก', w); }, id, ['nam1a:', 'nam1b:']);
  return r;
}
/* D · แจ้งอาการเปลี่ยน → Change_Alert (สถานะ รอพยาบาล) · ข้อความไม่ส่งถึงญาติ แต่ให้พิมพ์ไทยเพื่อให้พยาบาลอ่านได้ */
function naAlert_(me, req){
  var name = String(req.name || '').trim(); if (!name) throw new Error('เลือกผู้รับบริการก่อน');
  var sym = naList_(req.sym, NA_SYM); if (!sym.length) throw new Error('เลือกอาการ');
  var bruise = sym.indexOf(NA_BRUISE) >= 0, spot = bruise ? naList_(req.spot, NA_SPOT) : [], ph = naPhotos_('Change_Alert', req.photos);
  if (bruise && !spot.length) throw new Error('เลือกตำแหน่งที่พบรอยช้ำ/แผล');
  var t = naNote_(req.t), id = naId_(req);
  return naAppend_('Change_Alert', function(put){ put('ID', id); put('ชื่อคนไข้', name); put('เวลาบันทึก', naAtS_()); put('อาการ', sym.join(' , ')); put('ตำแหน่ง', spot.join(' , ')); put('รูป', ph['รูป']);
    put('รายละเอียด', t); put('ผู้แจ้ง', naWho_(me)); put('สถานะ', 'รอพยาบาล'); }, id, ['nam1a:', 'nam1b:']);
}
function naFindId_(tab, id){
  var sh = dvSS_().getSheetByName(tab), h = dvHead_(sh), c = h.indexOf('ID'), n = sh.getLastRow(); if (n < 2) throw new Error('ไม่พบรายการ');
  var st = Math.max(2, n - 1500), v = sh.getRange(st, c + 1, n - st + 1, 1).getValues();
  for (var i = v.length - 1; i >= 0; i--) if (String(v[i][0]) === id) return {sh:sh, h:h, row:st + i};
  throw new Error('ไม่พบรายการ');
}
function naAlertUp_(me, req){
  var id = String(req.id || ''), st = naPick_(req.st, NA_AST), rn = naNote_(req.rn);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{ var R = naFindId_('Change_Alert', id), h = R.h, cur = R.sh.getRange(R.row, 1, 1, h.length).getValues()[0], ch = [];
    [['สถานะ', st], ['พยาบาลบันทึก', rn]].forEach(function(x){ var c = h.indexOf(x[0]); if (c >= 0 && String(cur[c]) !== x[1] && (x[1] || x[0] === 'สถานะ')) { R.sh.getRange(R.row, c + 1).setValue(x[1]); ch.push([x[0], c, cur[c], x[1]]); } });
    if (ch.length) naEditLog_(me, 'Change_Alert', id, String(cur[h.indexOf('ชื่อคนไข้')] || ''), ch);
    naMoreDel_(); return {ok:true};
  } finally { lock.releaseLock(); }
}
/* E · ออกนอกศูนย์ / กลับถึงศูนย์แล้ว (= ปุ่ม ✅ ของแอป ใส่เวลากลับ = ตอนนี้) */
function naOut_(me, req){
  var name = String(req.name || '').trim(); if (!name) throw new Error('เลือกผู้รับบริการก่อน');
  var k = naPick_(req.k, NA_OUT), to = naNote_(req.to).slice(0, 120), note = naNote_(req.note), id = naId_(req);
  /* 24/12/69 Note: ออกนอกศูนย์ต้องมีรูปยืนยัน · Patient_Out ของแอปไม่มีช่องรูป (ไม่แก้แท็บของแอป) จึงเก็บไฟล์ในโฟลเดอร์ Zone_Round_Images
     แล้วจดทางไฟล์ในแท็บของเว็บ Patient_Out_Photo (ID เดียวกับแถว Patient_Out) */
  var pp = String((req.photos || {})['รูป'] || ''); if (!pp || !naImgOk_('Zone_Round', pp)) throw new Error('ต้องมีรูปยืนยันการออก');
  try{ var ss0 = dvSS_(), ps0 = ss0.getSheetByName('Patient_Out_Photo'); if (!ps0){ ps0 = ss0.insertSheet('Patient_Out_Photo'); ps0.appendRow(['ID', 'ชื่อคนไข้', 'เวลาบันทึก', 'รูป', 'ผู้บันทึก']); ps0.setFrozenRows(1); }
    if (!naHasId_(ps0, 0, id)) ps0.appendRow([id, name, naAtS_(), pp, naWho_(me)]); }catch(e){ throw new Error('บันทึกรูปไม่สำเร็จ ลองใหม่'); }
  var r = naAppend_('Patient_Out', function(put){ put('ID', id); put('ชื่อคนไข้', name); put('ประเภท', k); put('ไปที่', to); put('เวลาออก', naAtS_()); put('ผู้บันทึก', naWho_(me)); put('หมายเหตุ', note); }, id, ['nam1a:', 'nam1b:']);
  naAwayPatch_(name, 1); return r;
}
function naBack_(me, req){
  var id = String(req.id || ''), lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{ var R = naFindId_('Patient_Out', id), c = R.h.indexOf('เวลากลับ'), cur = R.sh.getRange(R.row, c + 1).getValue();
    if (cur === '' || cur == null) R.sh.getRange(R.row, c + 1).setValue(naAtS_());
    var nm = String(R.sh.getRange(R.row, R.h.indexOf('ชื่อคนไข้') + 1).getValue() || '').trim();
    naMoreDel_(); naAwayPatch_(nm, 0); return {ok:true};
  } finally { lock.releaseLock(); }
}
/* F · งานประจำ: ทำแล้ว → Care_Task_Log · ตั้งค่า (เพิ่ม/แก้/หยุด) → Care_Schedule (พยาบาล/CS) */
function naCareDone_(me, req){
  var job = String(req.job || '').trim(), name = String(req.name || '').trim(); if (!job || !name) throw new Error('ไม่พบงาน');
  var note = naNote_(req.note), id = naId_(req);
  return naAppend_('Care_Task_Log', function(put){ put('ID', id); put('งาน', job); put('ชื่อคนไข้', name); put('วันที่', Utilities.formatDate(naAt_(), TZ, 'M/d/yyyy')); put('ผู้ทำ', naWho_(me)); put('หมายเหตุ', note); put('เวลาบันทึก', naAtS_()); }, id, ['nam1a:', 'nam1b:']);
}
function naCareSet_(me, req){
  var name = String(req.name || '').trim(), job = naNote_(req.job).slice(0, 200), w = naPick_(req.w, NA_CSW);
  if (!name || !job) throw new Error('ใส่ชื่อคนไข้และงาน');
  var wd = naList_(req.wd, NA_CSD), md = (req.md || []).map(String).filter(function(x){ return /^([1-9]|[12]\d|3[01])$/.test(x); }), ev = w === 'ทุก N วัน' ? naNum_(req.ev, 1, 60) : '';
  if (w === 'วันในสัปดาห์' && !wd.length) throw new Error('เลือกวัน'); if (w === 'วันที่ของเดือน' && !md.length) throw new Error('เลือกวันที่'); if (w === 'ทุก N วัน' && !ev) throw new Error('ใส่ทุกกี่วัน');
  var day = function(s){ s = String(s || ''); if (!s) return ''; if (!/^\d{4}-\d\d-\d\d$/.test(s)) throw new Error('วันที่ไม่ถูกต้อง'); return new Date(s + 'T00:00:00+07:00'); };
  var f = {'ชื่อคนไข้': name, 'งาน': job, 'ทำเมื่อ': w, 'วันในสัปดาห์': w === 'วันในสัปดาห์' ? wd.join(' , ') : '', 'วันที่ของเดือน': w === 'วันที่ของเดือน' ? md.join(' , ') : '', 'ทุกกี่วัน': ev,
    'เริ่มวันที่': w === 'ทุก N วัน' ? (day(req.st) || new Date()) : '', 'เวลา': naNote_(req.tm).slice(0, 20), 'สิ้นสุดวันที่': day(req.end), 'หมายเหตุ': naNote_(req.note)};
  if (!req.id){ var id = naId_({}); var r = naAppend_('Care_Schedule', function(put){ put('ID', id); Object.keys(f).forEach(function(k){ put(k, f[k]); }); }, id, ['nam1a:', 'nam1b:']); return r; }
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{ var R = naFindId_('Care_Schedule', String(req.id)), h = R.h, cur = R.sh.getRange(R.row, 1, 1, h.length).getValues()[0], ch = [];
    Object.keys(f).forEach(function(k){ var c = h.indexOf(k); if (c < 0) return; var os = cur[c] instanceof Date ? naDay_(cur[c]) : String(cur[c] == null ? '' : cur[c]), ns = f[k] instanceof Date ? naDay_(f[k]) : String(f[k]);
      if (os !== ns){ R.sh.getRange(R.row, c + 1).setValue(f[k]); ch.push([k, c, os, ns]); } });
    if (ch.length) naEditLog_(me, 'Care_Schedule', String(req.id), name, ch);
    naMoreDel_(); return {ok:true, n:ch.length};
  } finally { lock.releaseLock(); }
}
/* ออก/กลับศูนย์: แก้ธงไม่อยู่ศูนย์ในแคชโซนตรงจุด (ไม่ต้องโหลดใหม่ทั้งก้อน) */
function naAwayPatch_(name, v){ try{ var c = CacheService.getScriptCache(), k = 'naz8:' + BRANCH, h = JSON.parse(c.get(k) || 'null'); if (!h || !h.b) return;
  h.b.people.forEach(function(p){ if (p.n === name || dvSame_(p.n, name)) p.away = v; }); c.put(k, JSON.stringify(h), 21600); }catch(e){} }
