/**
 * Assess.gs — แบบประเมินมาตรฐาน (TrackDuo ข้อ 3 · 17/12/2569)
 * Braden (แผลกดทับ) · Morse (ล้ม) · MNA-SF (โภชนาการ) · TMSE (สมอง/ความจำ) · ADL ใช้ของเดิม (ADL_Assessments)
 * เก็บผลในชีตระบบยา แท็บ "Assessments" (สร้างเองครั้งแรก) · ใช้เหมือนกันทั้ง 3 สาขา
 * ติดตั้ง: เพิ่มไฟล์นี้ในโปรเจกต์ "UWC CupCheck API" แล้วเพิ่มใน doctor_() (DoctorVisit.gs):
 *   if (op === 'assess') return assess_(u, req);   // req.sub = res | save | due
 * รอบประเมิน (ค่าเริ่มต้น · Note ยังไม่ได้กำหนด): Braden/Morse ทุก 30 วัน (เสี่ยงสูง ทุก 7 วัน) ·
 *   MNA-SF ทุก 90 วัน (เสี่ยง/ขาดอาหาร ทุก 30 วัน) · TMSE ทุก 180 วัน
 */
var AS_TAB = 'Assessments';
var AS_HEAD = ['AssessID','ResidentID','Branch','Type','AssessDate','Score','Level','Answers','AssessedBy','Note','CreatedAt'];

/* แต่ละแบบ: ข้อ [รหัส, ชื่อข้อ, [[คะแนน, คำตอบ], ...]] · ระดับ (คะแนนต่ำสุดของช่วง → ระดับ, tone) · รอบ (วัน) */
var AS_DEF = {
  braden: {name:'เสี่ยงแผลกดทับ (Braden)', max:23, low:'bad', items:[
    ['sen','การรับรู้ความรู้สึก',[[1,'ไม่ตอบสนองเลย'],[2,'ตอบสนองต่อความเจ็บปวดเท่านั้น'],[3,'บกพร่องเล็กน้อย'],[4,'ปกติ']]],
    ['moi','ความเปียกชื้นของผิวหนัง',[[1,'เปียกชื้นตลอดเวลา'],[2,'เปียกชื้นบ่อย'],[3,'เปียกชื้นบางครั้ง'],[4,'ไม่ค่อยเปียกชื้น']]],
    ['act','การทำกิจกรรม',[[1,'อยู่บนเตียงตลอด'],[2,'นั่งเก้าอี้/รถเข็นได้'],[3,'เดินได้บางครั้ง'],[4,'เดินได้บ่อย']]],
    ['mob','การเคลื่อนไหว',[[1,'เคลื่อนไหวเองไม่ได้เลย'],[2,'เคลื่อนไหวได้น้อยมาก'],[3,'เคลื่อนไหวได้บ้าง'],[4,'เคลื่อนไหวได้ปกติ']]],
    ['nut','ภาวะโภชนาการ',[[1,'แย่มาก (กินได้น้อยกว่า 1/3)'],[2,'ไม่เพียงพอ (กินได้ครึ่งหนึ่ง)'],[3,'เพียงพอ (กินได้เกินครึ่ง/ฟีดครบ)'],[4,'ดีมาก (กินหมดทุกมื้อ)']]],
    ['fri','แรงเสียดสีและแรงเฉือน',[[1,'มีปัญหา (ต้องช่วยยกตัว ไถลบ่อย)'],[2,'อาจมีปัญหา'],[3,'ไม่มีปัญหา']]]],
    levels:[[0,'เสี่ยงสูงมาก','bad'],[10,'เสี่ยงสูง','bad'],[13,'เสี่ยงปานกลาง','warn'],[15,'เสี่ยงเล็กน้อย','warn'],[19,'ไม่เสี่ยง','ok']],
    every:function(s){ return s <= 12 ? 7 : 30; },
    todo:function(s){ return s <= 12 ? 'พลิกตัวทุก 2 ชม. + ที่นอนลม + ดูแลผิวไม่ให้อับชื้น' : s <= 18 ? 'พลิกตัวสม่ำเสมอ ดูแลผิวแห้ง สะอาด' : ''; }},
  morse: {name:'เสี่ยงล้ม (Morse)', max:125, low:'ok', items:[
    ['his','เคยล้มใน 3 เดือนที่ผ่านมา',[[0,'ไม่เคย'],[25,'เคย']]],
    ['dx','มีโรคร่วมมากกว่า 1 โรค',[[0,'ไม่มี'],[15,'มี']]],
    ['aid','อุปกรณ์ช่วยเดิน',[[0,'ไม่ใช้/นอนติดเตียง/มีคนพยุง'],[15,'ไม้เท้า/วอล์กเกอร์'],[30,'เกาะเฟอร์นิเจอร์เดิน']]],
    ['iv','ให้สารน้ำทางหลอดเลือด/คาเข็ม',[[0,'ไม่มี'],[20,'มี']]],
    ['gait','การเดิน',[[0,'ปกติ/นอนติดเตียง/ใช้รถเข็น'],[10,'อ่อนแรง'],[20,'บกพร่อง (เดินลำบาก)']]],
    ['men','การรับรู้ความสามารถตนเอง',[[0,'รู้ข้อจำกัดของตนเอง'],[15,'ลืม/ประเมินตนเองสูงเกิน']]]],
    levels:[[0,'เสี่ยงต่ำ','ok'],[25,'เสี่ยงปานกลาง','warn'],[45,'เสี่ยงสูง','bad']],
    every:function(s){ return s >= 45 ? 7 : 30; },
    todo:function(s){ return s >= 45 ? 'ติดป้ายเสี่ยงล้ม เตียงต่ำ ยกราวกั้น มีคนพยุงเวลาเดิน' : s >= 25 ? 'จัดทางเดินโล่ง รองเท้ากันลื่น เตือนให้เรียกคนช่วย' : ''; }},
  mna: {name:'ภาวะโภชนาการ (MNA-SF)', max:14, low:'bad', items:[
    ['a','3 เดือนที่ผ่านมา กินได้น้อยลงไหม',[[0,'น้อยลงมาก'],[1,'น้อยลงปานกลาง'],[2,'ไม่น้อยลง']]],
    ['b','น้ำหนักลดใน 3 เดือน',[[0,'ลดมากกว่า 3 กก.'],[1,'ไม่ทราบ'],[2,'ลด 1–3 กก.'],[3,'ไม่ลด']]],
    ['c','การเคลื่อนไหว',[[0,'ติดเตียงหรือรถเข็น'],[1,'ลุกจากเตียงได้ แต่ไม่ออกนอกห้อง'],[2,'เดินออกนอกห้องได้']]],
    ['d','3 เดือนที่ผ่านมา มีความเครียดหรือเจ็บป่วยเฉียบพลัน',[[0,'มี'],[2,'ไม่มี']]],
    ['e','ปัญหาทางจิตประสาท',[[0,'สมองเสื่อมหรือซึมเศร้ารุนแรง'],[1,'สมองเสื่อมเล็กน้อย'],[2,'ไม่มีปัญหา']]],
    ['f','BMI (ถ้าไม่ทราบ ใช้รอบน่อง: ต่ำกว่า 31 ซม. = 0, ตั้งแต่ 31 ซม. = 3)',[[0,'BMI ต่ำกว่า 19'],[1,'BMI 19 ถึงต่ำกว่า 21'],[2,'BMI 21 ถึงต่ำกว่า 23'],[3,'BMI 23 ขึ้นไป']]]],
    levels:[[0,'ขาดสารอาหาร','bad'],[8,'เสี่ยงขาดอาหาร','warn'],[12,'ปกติ','ok']],
    every:function(s){ return s <= 11 ? 30 : 90; },
    todo:function(s){ return s <= 7 ? 'ปรึกษาแพทย์/นักโภชนาการ ชั่งน้ำหนักทุกสัปดาห์ บันทึกปริมาณอาหาร' : s <= 11 ? 'เพิ่มอาหารว่าง/โปรตีน ชั่งน้ำหนักทุกเดือน' : ''; }},
  tmse: {name:'สมอง/ความจำ (TMSE)', max:30, low:'bad', items:[
    ['ori','การรับรู้วัน เวลา สถานที่ (6)',[[0,'0'],[1,'1'],[2,'2'],[3,'3'],[4,'4'],[5,'5'],[6,'6']]],
    ['reg','การจำคำ 3 คำ ทันที (3)',[[0,'0'],[1,'1'],[2,'2'],[3,'3']]],
    ['att','สมาธิ (5)',[[0,'0'],[1,'1'],[2,'2'],[3,'3'],[4,'4'],[5,'5']]],
    ['cal','การคิดคำนวณ (3)',[[0,'0'],[1,'1'],[2,'2'],[3,'3']]],
    ['lan','ภาษา (10)',[[0,'0'],[1,'1'],[2,'2'],[3,'3'],[4,'4'],[5,'5'],[6,'6'],[7,'7'],[8,'8'],[9,'9'],[10,'10']]],
    ['rec','การระลึกคำ 3 คำ (3)',[[0,'0'],[1,'1'],[2,'2'],[3,'3']]]],
    levels:[[0,'สงสัยภาวะสมองเสื่อม','bad'],[24,'ปกติ','ok']],
    every:function(s){ return 180; },
    todo:function(s){ return s <= 23 ? 'แจ้งแพทย์เพื่อตรวจเพิ่ม ดูแลความปลอดภัย ป้องกันหลงทาง' : ''; }}
};
var AS_TYPES = ['braden','morse','mna','tmse'];

function assess_(u, req){
  var sub = String(req.sub || '');
  if (sub === 'res') return asRes_(req);
  if (sub === 'save') return asSave_(u, req);
  if (sub === 'due') return asDue_(req);
  if (sub === 'defs') return {ok:true, defs:asDefsOut_()};
  return {ok:false, error:'ไม่รู้จักคำสั่ง ' + sub};
}

function asDefsOut_(){ var o = {}; AS_TYPES.forEach(function(k){ var d = AS_DEF[k]; o[k] = {name:d.name, max:d.max, items:d.items, levels:d.levels}; }); return o; }
function asLevel_(k, s){ var L = AS_DEF[k].levels, r = L[0]; L.forEach(function(x){ if (s >= x[0]) r = x; }); return {level:r[1], tone:r[2]}; }
function asSheet_(){
  var ss = ss_(), sh = ss.getSheetByName(AS_TAB);
  if (!sh){ sh = ss.insertSheet(AS_TAB); sh.getRange(1, 1, 1, AS_HEAD.length).setValues([AS_HEAD]); sh.setFrozenRows(1); }
  return sh; }
function asRows_(){
  var sh = asSheet_(), n = sh.getLastRow(); if (n < 2) return [];
  var v = sh.getRange(1, 1, n, sh.getLastColumn()).getValues(), h = v[0].map(String), out = [];
  for (var i = 1; i < v.length; i++){ var o = {}; h.forEach(function(k, j){ o[k] = v[i][j]; }); if (o.AssessID) out.push(o); }
  return out; }
function asOut_(r, S){ var k = String(r.Type), s = Number(r.Score) || 0, ms = nfMs_(r.AssessDate), L = asLevel_(k, s), d = AS_DEF[k];
  var every = d ? d.every(s) : 30, due = nfDay_(ms + every * 864e5);
  var ans = {}; try{ ans = JSON.parse(String(r.Answers || '{}')); }catch(e){}
  return {id:String(r.AssessID), type:k, date:nfDay_(ms), ms:ms, score:s, level:L.level, tone:L.tone, due:due, every:every,
    by:S ? nfName_(S, r.AssessedBy) : String(r.AssessedBy || ''), note:String(r.Note || ''), ans:ans, todo:d ? d.todo(s) : ''}; }
// ใกล้ครบรอบ = เหลือ ≤ 1/3 ของรอบ (สูงสุด 7 วัน) เช่น รอบ 7 วัน → เตือนก่อน 2 วัน, รอบ 30 วันขึ้นไป → 7 วัน
function asState_(last, today){ if (!last) return 'ยังไม่เคยประเมิน'; if (last.due < today) return 'เลยรอบ';
  var w = Math.min(7, Math.max(1, Math.floor((Number(last.every) || 30) / 3)));
  return last.due <= Utilities.formatDate(new Date(Date.now() + w*864e5), TZ, 'yyyy-MM-dd') ? 'ใกล้ครบรอบ' : 'ปกติ'; }

/* หน้าคนไข้: ล่าสุดของแต่ละแบบ + ประวัติ (สำหรับกราฟ) */
function asRes_(req){
  var r = nfResRow_(req.residentId), S = nfStaff_(), today = today_(), soon = Utilities.formatDate(new Date(Date.now() + 7*864e5), TZ, 'yyyy-MM-dd');
  var mine = asRows_().filter(function(x){ return String(x.ResidentID) === String(r.ResidentID); }).map(function(x){ return asOut_(x, S); })
    .sort(function(a, b){ return a.ms - b.ms; });
  var out = {}; AS_TYPES.forEach(function(k){ var h = mine.filter(function(x){ return x.type === k; }), last = h[h.length - 1] || null;
    out[k] = {last:last, state:asState_(last, today), hist:h.slice(-12).map(function(x){ return {date:x.date, score:x.score, level:x.level, tone:x.tone, by:x.by}; })}; });
  return {ok:true, id:r.ResidentID, name:r.Name, room:String(r.Room || ''), types:out, defs:asDefsOut_()}; }

/* บันทึก (พยาบาลที่ล็อกอิน หรือแอดมินเลือกชื่อพยาบาล) */
function asSave_(u, req){
  var k = String(req.type || ''), d = AS_DEF[k]; if (!d) throw new Error('ไม่รู้จักแบบประเมิน');
  var r = nfResRow_(req.residentId), S = nfStaff_(), who = nfWho_(u, req, S);
  var date = req.date || today_(); if (date > today_()) throw new Error('วันที่ประเมินต้องไม่เกินวันนี้');
  var a = req.answers || {}, ans = {}, total = 0;
  d.items.forEach(function(it){ var v = Number(a[it[0]]), ok = it[2].some(function(o){ return o[0] === v; });
    if (a[it[0]] === undefined || a[it[0]] === '' || !ok) throw new Error('ยังตอบไม่ครบ: ' + it[1]); ans[it[0]] = v; total += v; });
  var L = asLevel_(k, total), id = rxId_();
  nfLock_(function(){ var sh = asSheet_(), h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
    var o = {AssessID:id, ResidentID:r.ResidentID, Branch:BRANCH, Type:k, AssessDate:nfMDY_(date), Score:total, Level:L.level, Answers:JSON.stringify(ans), AssessedBy:who, Note:String(req.note || '').slice(0, 500), CreatedAt:now_()};
    sh.appendRow(h.map(function(c){ return o[c] === undefined ? '' : o[c]; })); });
  try{ CacheService.getScriptCache().remove('as:due:' + BRANCH); }catch(e){}
  return {ok:true, id:id, type:k, score:total, level:L.level, tone:L.tone, due:nfDay_(nfMs_(nfMDY_(date)) + d.every(total) * 864e5), todo:d.todo(total)}; }

/* หน้าแรก: ใครถึงรอบ / เลยรอบ / ยังไม่เคยประเมิน (ของสาขานี้) */
function asDue_(req){
  var ck = 'as:due:' + BRANCH, c = null; try{ c = CacheService.getScriptCache().get(ck); }catch(e){}
  if (c && !req.fresh){ var o = JSON.parse(c); o.cached = true; return o; }
  var today = today_(), soon = Utilities.formatDate(new Date(Date.now() + 7*864e5), TZ, 'yyyy-MM-dd');
  var res = tableC_('Residents').rows.filter(function(r){ return r.Branch === BRANCH && nfTF_(r.Active) && String(r.Name).indexOf('TEST') < 0; });
  var last = {}; asRows_().forEach(function(x){ var o = asOut_(x, null), key = String(x.ResidentID) + '|' + o.type; if (!last[key] || o.ms >= last[key].ms) last[key] = o; });
  var types = {}; AS_TYPES.forEach(function(k){ types[k] = {late:[], soon:[], never:[]}; });
  res.forEach(function(r){ AS_TYPES.forEach(function(k){ var l = last[String(r.ResidentID) + '|' + k], st = asState_(l, today), p = {id:r.ResidentID, name:r.Name, room:String(r.Room || ''), due:l ? l.due : '', score:l ? l.score : '', level:l ? l.level : ''};
    if (st === 'เลยรอบ') types[k].late.push(p); else if (st === 'ใกล้ครบรอบ') types[k].soon.push(p); else if (st === 'ยังไม่เคยประเมิน') types[k].never.push(p); }); });
  var out = {ok:true, branch:BRANCH, at:Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), n:res.length, types:types, names:AS_TYPES.reduce(function(o, k){ o[k] = AS_DEF[k].name; return o; }, {})};
  try{ var s = JSON.stringify(out); if (s.length < 90000) CacheService.getScriptCache().put(ck, s, 600); }catch(e){}
  return out; }
