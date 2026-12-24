/**
 * PFile.gs — แฟ้มคนไข้ฉบับเต็ม: อ่าน + กรอกช่องที่ขาด (22/12/2569 · Note เลือก "โชว์ + กรอกช่องที่ขาด")
 * ที่เก็บ:
 *   ช่องที่มีอยู่แล้วเขียนกลับที่เดิม → Intake (แพ้ยา ประวัติ ระดับการรักษา สิทธิ/รพ./HN แผนการดูแล) และ Relatives (ชื่อญาติ)
 *   ช่องใหม่ + ประวัติการแก้ทุกครั้ง → แท็บ PFile_Log ในชีตระบบยา (สร้างเองตอนบันทึกครั้งแรก · ต่อท้ายอย่างเดียว ไม่แก้แถวเก่า)
 *   ลบวัคซีน/เหตุการณ์ที่ลงผิด = เพิ่มแถว void อ้างแถวเดิม จึงย้อนดูได้
 * ไม่ส่งเลขบัตร ที่อยู่ สำเนาบัตร ลายเซ็น ออกไปหน้าเว็บ · ยินยอมผูกยึด/Living Will เป็นแค่ช่องบอกว่ามีหรือไม่มี ไม่ใช่การเซ็น
 * สิทธิ์กรอก: พยาบาลที่ล็อกอินเอง หรือแอดมิน
 * ติดตั้ง: เพิ่มไฟล์นี้ในโปรเจกต์ "UWC CupCheck API" แล้วเพิ่มใน doctor_() (DoctorVisit.gs):
 *   if (op === 'pfile') return pfile_(u, req);   // req.sub = get | save | void
 */
var PF_TAB = 'PFile_Log', PF_HEAD = ['LogID', 'ResidentID', 'Branch', 'Name', 'Kind', 'Data', 'Before', 'Ref', 'By', 'StaffID', 'At'];
var PF_OLD = 'ใช้ข้อมูลระบบเก่า', PF_WAIT = /รอชื่อ/;
var PF_IN = {   // ชนิด → ช่องใน Intake [ชื่อช่อง, ส่วนใน NF_SEC]
  care: [['ระดับการรักษา', 'C']],
  hosp: [['สิทธิการรักษา', 'B'], ['โรงพยาบาลประจำ', 'B'], ['HN', 'B'], ['แพทย์ประจำตัว', 'B']],
  alg: [['ไม่มีประวัติแพ้ยา', 'C'], ['ยาที่แพ้', 'C']],
  hist: [['โรคประจำตัว', 'C'], ['โรคอื่นๆ', 'C'], ['ประวัติผ่าตัด', 'C'], ['การติดเชื้อ', 'C'], ['รายละเอียดการติดเชื้อ', 'C']],
  plan: [['แผนการดูแล', 'D']]
};
var PF_REL = ['คู่สมรส', 'ลูกชาย', 'ลูกสาว', 'พี่น้อง', 'หลาน', 'ญาติ', 'ผู้ดูแล', 'อื่นๆ'];
var PF_VAC = ['ไข้หวัดใหญ่', 'ปอดอักเสบ', 'โควิด-19', 'งูสวัด', 'บาดทะยัก', 'อื่นๆ'], PF_VST = ['ฉีดแล้ว', 'ยังไม่เคยฉีด', 'ไม่ทราบ'];
var PF_INC = ['ล้ม', 'ตกเตียง', 'สำลัก', 'บาดเจ็บ/แผลใหม่', 'หลงทาง', 'อื่นๆ'], PF_INJ = ['ไม่บาดเจ็บ', 'บาดเจ็บเล็กน้อย', 'ส่ง รพ.'], PF_TOLD = ['แจ้งแล้ว', 'ยังไม่ได้แจ้ง'];
var PF_DOC = ['มี', 'ไม่มี', 'ไม่ยินยอม'];

function pfile_(u, req){
  var sub = String(req.sub || 'get');
  if (sub === 'get') return pfGet_(u, req);
  if (sub === 'save') return pfSave_(u, req);
  if (sub === 'void') return pfVoid_(u, req);
  return {ok:false, error:'ไม่รู้จักคำสั่ง ' + sub};
}
function pfRes_(name){
  name = String(name || '').trim(); if (!name) throw new Error('เลือกผู้รับบริการก่อน');
  var a = tableC_('Residents').rows.filter(function(r){ return r.Branch === BRANCH && nfTF_(r.Active); });
  return uidRow_(BRANCH, a, name) || a.filter(function(r){ return String(r.Name).trim() === name; })[0] || a.filter(function(r){ return dvSame_(r.Name, name); })[0] || null;
}
function pfCan_(u){ if (u.StaffID === 'ADMIN') return true; var m = nfStaff_()[u.StaffID]; return !!(m && m.active && m.role === 'พยาบาล'); }
// กันข้อความกลายเป็นสูตร และกันเลข 0 หน้า HN/เบอร์หาย
function pfSafe_(v){ return typeof v === 'string' && (/^[=+\-@]/.test(v) || /^0\d/.test(v)) ? "'" + v : v; }
function pfTxt_(v, n){ return String(v == null ? '' : v).replace(/\s+$/,'').trim().slice(0, n || 300); }
function pfPick_(v, list, msg){ v = String(v || ''); if (list.indexOf(v) < 0) throw new Error(msg); return v; }
function pfDate_(v, msg){ v = String(v || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new Error(msg); return v; }
function pfClean_(v){ v = v instanceof Date ? nfDay_(v.getTime()) : String(v == null ? '' : v).trim(); return v === PF_OLD || v === '-' ? '' : v; }

function pfLog_(resId){
  var sh = ss_().getSheetByName(PF_TAB); if (!sh || sh.getLastRow() < 2) return [];
  var v = sh.getDataRange().getValues(), h = v[0].map(String), I = {}; PF_HEAD.forEach(function(k){ I[k] = h.indexOf(k); });
  var out = [], dead = {};
  for (var i = 1; i < v.length; i++){ var r = v[i]; if (String(r[I.ResidentID]) !== String(resId)) continue;
    if (r[I.Kind] === 'void'){ dead[String(r[I.Ref])] = 1; continue; }
    var d = {}; try{ d = JSON.parse(String(r[I.Data] || '{}')); }catch(e){}
    var at = r[I.At]; out.push({id:String(r[I.LogID]), kind:String(r[I.Kind]), d:d, by:String(r[I.By]), at:at instanceof Date ? Utilities.formatDate(at, TZ, 'yyyy-MM-dd HH:mm') : String(at)}); }
  return out.filter(function(x){ return !dead[x.id]; });
}
function pfGet_(u, req){
  var r = pfRes_(req.name), T0 = Date.now(); if (!r) return {ok:true, id:'', can:false};
  if (!TC_TTL.Intake) TC_TTL.Intake = 300; if (!TC_TTL.Relatives) TC_TTL.Relatives = 300;
  var I = tableC_('Intake').rows.filter(function(x){ return x.ResidentID === r.ResidentID; })[0] || {}, f = {};
  Object.keys(PF_IN).forEach(function(k){ PF_IN[k].forEach(function(c){ f[c[0]] = c[0] === 'ไม่มีประวัติแพ้ยา' ? nfTF_(I[c[0]]) : pfClean_(I[c[0]]); }); });
  ['เพศ', 'น้ำหนัก', 'ส่วนสูง', 'อุปกรณ์ช่วย'].forEach(function(c){ f[c] = pfClean_(I[c]); });
  var t1 = Date.now() - T0;
  var rel = tableC_('Relatives').rows.filter(function(x){ return x.ResidentID === r.ResidentID && nfTF_(x.Active); }).map(function(x){
    var n = String(x.Name || '').trim(); return {id:String(x.RelativeID), name:PF_WAIT.test(n) ? '' : n, rel:String(x.Relation || ''), phone:pfPhone_(x.Phone), phone2:pfPhone_(x.Phone2), main:String(x.Roles || '').indexOf('ผู้ติดต่อหลัก') >= 0}; });
  var log = pfLog_(r.ResidentID), last = {}, vac = [], inc = [], dec = {}; log.forEach(function(x){ last[x.kind] = x; if (x.kind === 'contact') dec[String(x.d.rid)] = x.d.decide; if (x.kind === 'vac') vac.push(x); if (x.kind === 'inc') inc.push(x); });
  rel.forEach(function(x){ x.decide = x.id in dec ? !!dec[x.id] : null; }); var t2 = Date.now() - T0;
  // แบบประเมินล่าสุด (Assess.gs) อ่านอย่างเดียว
  var as = {}; try{ asRows_().filter(function(x){ return String(x.ResidentID) === String(r.ResidentID); }).forEach(function(x){ var o = asOut_(x, null); if (!as[o.type] || o.ms >= as[o.type].ms) as[o.type] = {date:o.date, score:o.score, level:o.level, tone:o.tone, due:o.due, todo:o.todo, ms:o.ms}; }); }catch(e){}
  var dt = function(a, b){ return String(b.d.date || '').localeCompare(String(a.d.date || '')); };
  var L = function(k){ return last[k] ? {d:last[k].d, by:last[k].by, at:last[k].at} : null; };
  return {ok:true, id:r.ResidentID, can:pfCan_(u), today:today_(), f:f, rel:rel, vac:vac.sort(dt), inc:inc.sort(dt).slice(0, 30), assess:as,
    last:{care:L('care'), hosp:L('hosp'), alg:L('alg'), hist:L('hist'), plan:L('plan'), contact:L('contact'), restrain:L('restrain'), lw:L('lw')},
    opt:{right:NF_SEC.B.f['สิทธิการรักษา'][1].filter(function(x){ return x !== PF_OLD; }), care:NF_SEC.C.f['ระดับการรักษา'][1], dis:NF_SEC.C.f['โรคประจำตัว'][1], inf:NF_SEC.C.f['การติดเชื้อ'][1],
      rel:PF_REL, vac:PF_VAC, vst:PF_VST, inc:PF_INC, inj:PF_INJ, told:PF_TOLD, doc:PF_DOC}, ms:[t1, t2, Date.now() - T0]};
}
function pfPhone_(v){ v = String(v == null ? '' : v).trim(); return /^[1-9]\d{8}$/.test(v) ? '0' + v : v; }

function pfAppend_(r, kind, data, before, ref, u, id){
  var ss = ss_(), sh = ss.getSheetByName(PF_TAB);
  if (!sh){ sh = ss.insertSheet(PF_TAB); sh.getRange(1, 1, 1, PF_HEAD.length).setValues([PF_HEAD]); sh.setFrozenRows(1); }
  var o = {LogID:id, ResidentID:r.ResidentID, Branch:BRANCH, Name:String(r.Name), Kind:kind, Data:JSON.stringify(data), Before:before ? JSON.stringify(before) : '', Ref:ref || '',
    By:String(u.StaffName || u.StaffID || ''), StaffID:String(u.StaffID || ''), At:Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm')};
  var h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  sh.appendRow(h.map(function(k){ return o[k] === undefined ? '' : pfSafe_(o[k]); }));
}
function pfSave_(u, req){
  if (!pfCan_(u)) throw new Error('กรอกแฟ้มได้เฉพาะพยาบาลและแอดมิน');
  var r = pfRes_(req.name); if (!r) throw new Error('ไม่พบชื่อนี้ในระบบยาของสาขานี้ จึงยังบันทึกไม่ได้');
  var k = String(req.kind || ''), v = req.v || {}, id = 'pf' + Utilities.getUuid().slice(0, 8), out = {};
  if (PF_IN[k]) return pfSaveIntake_(u, r, k, v, id);
  if (k === 'contact') return pfSaveRel_(u, r, v, id);
  if (k === 'vac'){
    out = {name:pfPick_(v.name, PF_VAC, 'เลือกชนิดวัคซีน'), st:pfPick_(v.st, PF_VST, 'เลือกว่าฉีดแล้วหรือยัง'), note:pfTxt_(v.note)};
    if (out.name === 'อื่นๆ' && !out.note) throw new Error('พิมพ์ชื่อวัคซีนในช่องหมายเหตุ');
    out.date = out.st === 'ฉีดแล้ว' && v.date ? pfDate_(v.date, 'วันที่ฉีดไม่ถูกต้อง') : ''; if (out.date > today_()) throw new Error('วันที่ฉีดต้องไม่เกินวันนี้');
  } else if (k === 'inc'){
    out = {date:pfDate_(v.date, 'เลือกวันที่เกิดเหตุ'), time:/^\d{2}:\d{2}$/.test(v.time) ? v.time : '', type:pfPick_(v.type, PF_INC, 'เลือกว่าเกิดอะไร'), detail:pfTxt_(v.detail, 1000),
      inj:pfPick_(v.inj, PF_INJ, 'เลือกว่าบาดเจ็บไหม'), told:pfPick_(v.told, PF_TOLD, 'เลือกว่าแจ้งญาติหรือยัง'), prevent:pfTxt_(v.prevent, 500)};
    if (out.date > today_()) throw new Error('วันที่เกิดเหตุต้องไม่เกินวันนี้'); if (!out.detail) throw new Error('เล่าสั้น ๆ ว่าเกิดอะไรขึ้น');
  } else if (k === 'restrain' || k === 'lw'){
    out = {st:pfPick_(v.st, k === 'lw' ? ['มี', 'ไม่มี'] : PF_DOC, 'เลือกก่อนว่ามีหรือไม่มี'), note:pfTxt_(v.note)};
  } else throw new Error('ไม่รู้จักช่องที่จะบันทึก');
  nfLock_(function(){ pfAppend_(r, k, out, null, '', u, id); });
  return {ok:true, id:id};
}
function pfSaveIntake_(u, r, k, v, id){
  return nfLock_(function(){
    var t = table_('Intake'), row = t.rows.filter(function(x){ return x.ResidentID === r.ResidentID; })[0], old = row || {}, set = {}, before = {}, log = {};
    PF_IN[k].forEach(function(c){ var spec = NF_SEC[c[1]].f[c[0]]; if (!(c[0] in v)) return;
      set[c[0]] = nfVal_(c[0], spec, v[c[0]], spec[0] === 'e' || spec[0] === 'l' ? old[c[0]] : ''); });
    if (k === 'care' && !set['ระดับการรักษา']) throw new Error('เลือกระดับการรักษา');
    if (k === 'hosp' && !set['สิทธิการรักษา'] && !set['โรงพยาบาลประจำ'] && !set['HN']) throw new Error('กรอกอย่างน้อย 1 ช่อง');
    if (k === 'alg'){ if (!set['ไม่มีประวัติแพ้ยา'] && !set['ยาที่แพ้']) throw new Error('กรอกยาที่แพ้ หรือเลือกว่าถามแล้วไม่แพ้'); if (set['ไม่มีประวัติแพ้ยา'] && set['ยาที่แพ้']) throw new Error('เลือกได้อย่างเดียว แพ้ หรือ ไม่แพ้'); }
    if (k === 'hist' && !set['โรคประจำตัว'] && !set['โรคอื่นๆ']) throw new Error('กรอกโรคประจำตัว ถ้าไม่มีให้พิมพ์ว่า ไม่มี');
    if (k === 'hist' && set['การติดเชื้อ'] === 'ไม่มี') set['รายละเอียดการติดเชื้อ'] = '';
    if (k === 'plan' && !set['แผนการดูแล']) throw new Error('กรอกแผนการดูแล');
    Object.keys(set).forEach(function(c){ before[c] = old[c] instanceof Date ? nfDay_(old[c].getTime()) : old[c] === undefined ? '' : old[c]; log[c] = set[c]; set[c] = pfSafe_(set[c]); });
    if (k === 'plan') log.review = v.review ? pfDate_(v.review, 'วันทบทวนไม่ถูกต้อง') : '';
    set.UpdatedAt = now_();
    pfAppend_(r, k, log, before, '', u, id);   // เก็บค่าเดิมก่อนเขียนทับ
    if (row) writeCells_(t, row._row, set); else { set.ResidentID = r.ResidentID; rxAppend_('Intake', [set]); }
    return {ok:true, id:id}; });
}
/* ญาติหลัก: เติมชื่อ/ความสัมพันธ์/เบอร์ ในแถวญาติเดิม · ใครตัดสินใจแทน เก็บใน PFile_Log (อ้าง RelativeID) */
function pfSaveRel_(u, r, v, id){
  var name = pfTxt_(v.name, 120), rel = pfPick_(v.rel, PF_REL.concat(v.keepRel ? [String(v.keepRel)] : []), 'เลือกความสัมพันธ์'), phone = pfTxt_(v.phone, 40);
  if (!name) throw new Error('กรอกชื่อญาติ'); if (phone.replace(/\D/g, '').length < 9) throw new Error('เบอร์โทรไม่ครบ');
  if (typeof v.decide !== 'boolean') throw new Error('เลือกว่าคนนี้ตัดสินใจแทนคนไข้ได้ไหม');
  var key = String(v.id || '');
  if (key){
    var cur = table_('Relatives').rows.filter(function(x){ return String(x.RelativeID) === key; })[0];
    if (!cur || cur.ResidentID !== r.ResidentID) throw new Error('ไม่พบญาติรายนี้');
  }
  return nfLock_(function(){
    var before = null, t = table_('Relatives');
    if (key){ var row = t.rows.filter(function(x){ return String(x.RelativeID) === key; })[0]; before = {Name:row.Name, Relation:row.Relation, Phone:String(row.Phone)};
      pfAppend_(r, 'contact', {rid:key, name:name, rel:rel, phone:phone, decide:v.decide}, before, '', u, id);
      writeCells_(t, row._row, {Name:pfSafe_(name), Relation:rel, Phone:pfSafe_(phone)});
    } else {
      var a = asRelSave_(u, {residentId:r.ResidentID, values:{Name:pfSafe_(name), Relation:rel, Phone:pfSafe_(phone), Roles:t.rows.some(function(x){ return x.ResidentID === r.ResidentID && nfTF_(x.Active); }) ? '' : 'ผู้ติดต่อหลัก'}});
      pfAppend_(r, 'contact', {rid:a.key, name:name, rel:rel, phone:phone, decide:v.decide}, null, '', u, id); try{ tcBust_('Relatives'); }catch(e){}
    }
    return {ok:true, id:id}; });
}
function pfVoid_(u, req){
  if (!pfCan_(u)) throw new Error('แก้แฟ้มได้เฉพาะพยาบาลและแอดมิน');
  var r = pfRes_(req.name); if (!r) throw new Error('ไม่พบชื่อนี้');
  var x = pfLog_(r.ResidentID).filter(function(y){ return y.id === String(req.id) && (y.kind === 'vac' || y.kind === 'inc'); })[0]; if (!x) throw new Error('ไม่พบรายการนี้ หรือลบไปแล้ว');
  nfLock_(function(){ pfAppend_(r, 'void', {}, x.d, x.id, u, 'pf' + Utilities.getUuid().slice(0, 8)); });
  return {ok:true};
}
