/**
 * EditLog.gs — ประวัติการแก้ไข (ใครบันทึก/แก้/ลบ อะไร เมื่อไร) · 17/12/2569 · TrackDuo ข้อ 5
 * เขียน: ทุกคำสั่งที่เปลี่ยนข้อมูลผ่านหน้าเว็บระบบยา (/med/) → แท็บ Web_EditLog ในชีตระบบยา (สร้างเอง)
 *        ไม่เก็บงานถ้วยยาประจำวัน (จัดยา/นับ/รับถ้วย) เพราะมีบันทึกชื่อผู้ทำในตัวอยู่แล้วและมีวันละหลายร้อยครั้ง
 * อ่าน:  doctor op 'elog' (แอดมินเท่านั้น) รวม Web_EditLog ของระบบยา + แท็บ Web_Log ของ หัตถการ / กายภาพ / เบิกของ / ตารางเวร (อ่านอย่างเดียว)
 * ต่อเข้า Code.gs:
 *   doPost หลัง var a = req.action;  →  ELOG_REQ = req;
 *          หลัง var wu = {...};       →  ELOG_U = wu;
 *          หลัง var u = userRow_(who.sub); → ELOG_U = u;
 *   json_ บรรทัดแรก → try{ if (typeof elogAfter_ === 'function') elogAfter_(o); }catch(e){}
 */
var EL_TAB = 'Web_EditLog';
var EL_HEAD = ['เวลา', 'ระบบ', 'สาขา', 'ผู้ทำ', 'StaffID', 'คำสั่ง', 'คนไข้', 'อ้างอิง', 'รายละเอียด'];
var ELOG_REQ = null, ELOG_U = null;
var EL_OTHERS = [
  {sys:'หัตถการ', id:'1vLD_AQ11twtwACCG5uL_eex49jGz1q65SrBGniJ9fWM'},
  {sys:'กายภาพ', id:'1B6Jp5mdbg1JWoxENrqsNjDl_GKjnwnvK9RJQzt_oYOQ'},
  {sys:'เบิกของ', id:'1XdgallcOA_lAlMei3UJ_DOza8yjYMmwI2hbs-WIIFg4'},
  {sys:'ตารางเวร', id:'19qxDa2K8VCp163fwa2BljBX2Y5RYvGFAir5vT5CJzZY'}
];
// คำสั่งที่เปลี่ยนข้อมูล → ชื่อภาษาไทย
var EL_TOP = {rxSave:'รับยาจากญาติ', rxCancel:'ยกเลิกรับยา', rxAddPhoto:'เพิ่มรูปรับยา', rxAddMed:'เพิ่มยา', rxStopMed:'หยุดยา', rxChangeMed:'เปลี่ยนยา/ขนาดยา', rxDocStop:'หยุดยาตามหมอ', rxUnstop:'ยกเลิกหยุดยา'};
var EL_SUB = {
  nurseForm: {adlSave:'ประเมิน ADL', reconSave:'บันทึกกลับจาก รพ.', reconVerify:'ตรวจกลับจาก รพ.', recount:'นับยาใหม่', recountClose:'ปิดยอดไม่ตรง', intakeSave:'แก้แฟ้มผู้รับบริการ', consentSave:'บันทึกใบยินยอม', feedSet:'ตั้งค่าอาหารทางสาย', privSave:'แก้สิทธิการรักษา'},
  adminForm: {purchaseSave:'บันทึกซื้อยา', purchaseEdit:'แก้รายการซื้อยา', centralSave:'ยาส่วนกลาง', lostSave:'ยาหาย/เสีย', stopMed:'หยุดยา (แอดมิน)', reviewDone:'ตรวจทานแล้ว'},
  doctor: {save:'บันทึกนัดพบแพทย์', del:'ลบนัดพบแพทย์', assess:'บันทึกแบบประเมิน', diet:'บันทึกข้อห้ามอาหาร', pfile:'กรอกแฟ้มคนไข้'},
  adminTable: {save:'แก้ตั้งค่า'}
};
function elLabel_(req){
  var a = String(req.action || ''), op = String(req.op || '');
  if (EL_TOP[a]) return EL_TOP[a];
  var m = EL_SUB[a]; if (!m || !m[op]) return '';
  if (a === 'doctor' && op === 'pfile' && String(req.sub) !== 'save' && String(req.sub) !== 'void') return '';
  if (a === 'doctor' && (op === 'assess' || op === 'diet') && String(req.sub) !== 'save') return '';
  if (a === 'adminTable') return m[op] + ' ' + String(req.table || '');
  return m[op];
}
function elSheet_(){
  var ss = ss_(), sh = ss.getSheetByName(EL_TAB);
  if (!sh) sh = ss.insertSheet(EL_TAB);
  if (String(sh.getRange(1, 1).getValue()) !== EL_HEAD[0]){ if (sh.getLastRow() > 0) sh.insertRowBefore(1); sh.getRange(1, 1, 1, EL_HEAD.length).setValues([EL_HEAD]); sh.setFrozenRows(1); }   // หัวตารางหาย → ใส่คืน
  return sh;
}
function elClean_(req){   // รายละเอียด: ตัดรหัสลับ รูป และข้อความยาว
  var o = {}, skip = /^(action|op|idToken|key|branch|cid)$/;
  Object.keys(req || {}).forEach(function(k){
    if (skip.test(k)) return; var v = req[k];
    if (typeof v === 'string'){ if (/^data:|^[A-Za-z0-9+\/=]{400,}$/.test(v)) { o[k] = '[รูป]'; return; } v = v.length > 200 ? v.slice(0, 200) + '…' : v; }
    else if (v && typeof v === 'object'){ var s = JSON.stringify(v); v = s.length > 400 ? s.slice(0, 400) + '…' : s; if (/data:image/.test(v)) v = '[มีรูป]'; }
    o[k] = v;
  });
  return JSON.stringify(o);
}
function elResName_(req){
  var id = req.residentId || req.ResidentID || req.resident || '';
  if (id){ try{ var r = tableC_('Residents').rows.filter(function(x){ return x.ResidentID === id; })[0]; if (r) return String(r.Name || id); }catch(e){} return String(id); }
  return String(req.name || req.patient || '');
}
function elogAfter_(o){
  var req = ELOG_REQ; if (!req || !o || o.ok === false || o.error) return;
  var lab = elLabel_(req); if (!lab) return;
  ELOG_REQ = null;   // กันเขียนซ้ำ
  var u = ELOG_U || {}, who = String(req.by || '').trim() || u.StaffName || u.StaffID || '';
  var ref = o.id || o.assessId || o.logId || req.id || req.rk || req.medId || '';
  elSheet_().appendRow([new Date(), 'ยา', BRANCH, String(who).slice(0, 80), String(u.StaffID || ''), lab, elResName_(req), String(ref).slice(0, 80), elClean_(req)]);
}

/* ---------- อ่าน (แอดมิน) ---------- */
function elRead_(sh, maxRows){
  if (!sh) return {h:[], v:[]}; var n = sh.getLastRow(), c = sh.getLastColumn(); if (n < 2) return {h:[], v:[]};
  var s = Math.max(2, n - maxRows + 1);
  return {h: sh.getRange(1, 1, 1, c).getValues()[0].map(String), v: sh.getRange(s, 1, n - s + 1, c).getValues()};
}
function elDate_(v){ if (v instanceof Date) return v; var d = new Date(v); return isNaN(d) ? null : d; }
function elog_(u, req){
  if (u.StaffID !== 'ADMIN') throw new Error('ประวัติการแก้ไขดูได้เฉพาะแอดมิน');
  var days = Math.min(Math.max(Number(req.days) || 7, 1), 365), since = Date.now() - days * 864e5;
  var res = String(req.resident || '').trim(), who = String(req.who || '').trim(), out = [], warn = [];
  var hit = function(x){ if (res && !(dvSame_(x.patient, res) || (x.detail && x.detail.indexOf(dvNorm_(res).slice(-6)) >= 0) || (x.detail && x.detail.indexOf(res) >= 0))) return false; if (who && String(x.who).indexOf(who) < 0) return false; return true; };
  // ระบบยา
  var r = elRead_(elSheet_(), 5000);
  r.v.forEach(function(row){ var d = elDate_(row[0]); if (!d || d.getTime() < since) return;
    var x = {at:Utilities.formatDate(d, TZ, 'yyyy-MM-dd HH:mm'), sys:'ยา', branch:String(row[2]), who:String(row[3]), what:String(row[5]), patient:String(row[6]), ref:String(row[7]), detail:String(row[8])};
    if (hit(x)) out.push(x); });
  // ระบบอื่น (แท็บ Web_Log: เวลา | LineUserId | ชื่อ | คำสั่ง | อ้างอิง | รายละเอียด)
  if (req.sys !== 'ยา') EL_OTHERS.forEach(function(s){
    if (req.sys && req.sys !== s.sys) return;
    try{
      var t = elRead_(SpreadsheetApp.openById(s.id).getSheetByName('Web_Log'), 3000), h = t.h;
      var ci = function(names){ for (var i = 0; i < names.length; i++){ var j = h.indexOf(names[i]); if (j >= 0) return j; } return -1; };
      var cT = ci(['เวลา']), cN = ci(['ชื่อ']), cA = ci(['คำสั่ง']), cR = ci(['อ้างอิง']), cD = ci(['รายละเอียด']);
      if (cT < 0) return;
      t.v.forEach(function(row){ var d = elDate_(row[cT]); if (!d || d.getTime() < since) return;
        var det = cD >= 0 ? String(row[cD]) : '';
        var x = {at:Utilities.formatDate(d, TZ, 'yyyy-MM-dd HH:mm'), sys:s.sys, branch:'', who:cN >= 0 ? String(row[cN]) : '', what:cA >= 0 ? String(row[cA]) : '', patient:'', ref:cR >= 0 ? String(row[cR]) : '', detail:det.slice(0, 400)};
        if (hit(x)) out.push(x); });
    }catch(e){ warn.push(s.sys + ': ' + e.message); }
  });
  out.sort(function(a, b){ return a.at < b.at ? 1 : -1; });
  return {ok:true, days:days, n:out.length, rows:out.slice(0, 800), warn:warn};
}
