/**
 * Approve.gs — อนุมัติพยาบาลและนักกายภาพบนเว็บ · 24/12/2569 (Note: เหมือนอนุมัติ NA แต่คนอนุมัติได้คือแอดมินและคุณดวงกมลเท่านั้น)
 * สิทธิ์: Cup_LineUsers สถานะ approved และ StaffID = ADMIN (คุณดวงกมลเป็น ADMIN ในแท็บนี้อยู่แล้ว) · ตรวจที่นี่ทุกคำสั่ง ไม่ใช่แค่ซ่อนปุ่ม
 * พยาบาล  = แท็บ Cup_LineUsers ในชีตระบบยา (approved / pending / blocked)
 * กายภาพ = แท็บ Web_Users ในชีตกายภาพ เฉพาะบทบาทนักกายภาพ (หัวหน้า/แอดมิน/CS จัดการในหน้ากายภาพเหมือนเดิม)
 * ต่อเข้า NaWork.gs:
 *   na_ หลัง var me = naMe_(who);  →  if (sub === 'aulist' || sub === 'audecide') return auSub_(who, sub, req);
 *   naMeOut_ คืนค่า                →  boss: auOk_(who.sub), au: auOk_(who.sub) ? auCount_() : null
 * ต่อเข้า Code.gs: register_ ลงแถวเป็น pending เสมอ แล้วเรียก auBust_()
 */
var AU_PT_ID = '1B6Jp5mdbg1JWoxENrqsNjDl_GKjnwnvK9RJQzt_oYOQ', AU_PROC_ID = '1vLD_AQ11twtwACCG5uL_eex49jGz1q65SrBGniJ9fWM';
var AU_PT_BR = ['Victory', 'ศรีนครินทร์', 'พระราม 3'], AU_PT_TYPE = ['Full-time', 'Part-time'];

function auOk_(sub){ var u = userRow_(sub); return !!(u && u.Status === 'approved' && String(u.StaffID).trim() === 'ADMIN'); }
function auSub_(who, sub, req){
  if (!auOk_(who.sub)) throw new Error('อนุมัติพยาบาลและกายภาพได้เฉพาะแอดมินและคุณดวงกมล');
  if (sub === 'aulist') return {ok:true, rn:auNurses_(), pt:auPhysios_()};
  return String(req.kind) === 'pt' ? auDecidePt_(who, req) : auDecideRn_(who, req);
}
function auTxt_(v){   // → yyyy-MM-dd HH:mm
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd HH:mm');
  var m = String(v || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/), p = function(x){ return ('0' + x).slice(-2); };
  return m ? m[3] + '-' + p(m[1]) + '-' + p(m[2]) + (m[4] ? ' ' + p(m[4]) + ':' + m[5] : '') : String(v || '');
}
function auSt_(s){ s = String(s || '').trim(); return s === 'approved' || s === 'pending' ? s : 'blocked'; }
function auSort_(a){ return a.sort(function(x, y){ return (x.st === 'pending' ? 0 : 1) - (y.st === 'pending' ? 0 : 1) || (y.at < x.at ? -1 : y.at > x.at ? 1 : 0); }); }
function auNurses_(){
  var staff = {}, seen = {}, out = [], rows = table_(USERS_SHEET).rows;
  try{ table_('Staff').rows.forEach(function(r){ staff[String(r.StaffID)] = String(r.Branch || ''); }); }catch(e){}
  rows.forEach(function(r){ var id = String(r.LineUserId || '').trim(), sid = String(r.StaffID || '').trim(); if (!id || sid === 'ADMIN' || seen[id]) return; seen[id] = 1;   // แถวแรก = แถวที่ระบบใช้ (userRow_)
    var br = Object.keys(BRANCHES).filter(function(k){ return (staff[sid] || '').indexOf(k) >= 0; }).map(function(k){ return BRANCHES[k].th; });
    out.push({id:id, line:String(r.LineName || ''), name:String(r.StaffName || ''), sid:sid, st:auSt_(r.Status), at:auTxt_(r.RequestedAt), ok:auTxt_(r.ApprovedAt), br:br.join(', ')}); });
  out.forEach(function(x){ if (x.st !== 'approved' && out.some(function(y){ return y !== x && y.sid === x.sid && y.st === 'approved'; })) x.dup = 1; });
  return auSort_(out);
}
function auPtTab_(){
  var sh = SpreadsheetApp.openById(AU_PT_ID).getSheetByName('Web_Users'), v = sh.getDataRange().getValues(), h = v[0].map(function(x){ return String(x).trim(); });
  return {sh:sh, h:h, rows:v.slice(1).map(function(r, i){ var o = {_row:i + 2}; h.forEach(function(k, j){ o[k] = r[j]; }); return o; })};
}
function auIsPt_(r){ var b = String(r['บทบาท'] || '').trim(); return b === '' || b === 'นักกายภาพ'; }
function auPhysios_(){
  return auSort_(auPtTab_().rows.filter(function(r){ return String(r.LineUserId || '').trim() && auIsPt_(r); }).map(function(r){
    return {id:String(r.LineUserId).trim(), line:String(r.LineName || ''), name:String(r['ชื่อ'] || r.LineName || ''), st:auSt_(r['สถานะ']), at:auTxt_(r['ขอเมื่อ']), ok:auTxt_(r['อนุมัติเมื่อ']), by:String(r['อนุมัติโดย'] || ''),
      brs:String(r['สาขา'] || '').split(/\s*,\s*/).filter(function(x){ return AU_PT_BR.indexOf(x) >= 0; }), type:String(r['ประเภท'] || '')}; }));
}
/* จำนวนคนรอ สำหรับเลขแดงบนหน้าแรก (จำ 2 นาที) */
function auCount_(){
  var c = CacheService.getScriptCache(), hit = c.get('auc'); if (hit) return JSON.parse(hit);
  var o = {rn:0, pt:0};
  try{ o.rn = auNurses_().filter(function(x){ return x.st === 'pending'; }).length; o.pt = auPhysios_().filter(function(x){ return x.st === 'pending'; }).length; c.put('auc', JSON.stringify(o), 120); }catch(e){}
  return o;
}
function auBust_(){ try{ CacheService.getScriptCache().remove('auc'); }catch(e){} }
function auLog_(who, kind, act, name, id){
  try{ var u = userRow_(who.sub) || {}; elSheet_().appendRow([new Date(), kind, '', String(u.StaffName || who.name).slice(0, 80), String(u.StaffID || ''), act, '', id, JSON.stringify({name:name})]); }catch(e){}
}
function auAct_(req, who){
  var id = String(req.id || '').trim(), st = {approve:'approved', deny:'blocked', off:'blocked'}[String(req.act || '')];
  if (!id || !st) throw new Error('คำสั่งไม่ถูกต้อง');
  if (id === who.sub) throw new Error('เปลี่ยนสิทธิ์ของตัวเองไม่ได้');
  return {id:id, st:st, lab:{approve:'อนุมัติผู้ใช้', deny:'ไม่อนุมัติผู้ใช้', off:'ปิดสิทธิ์ผู้ใช้'}[req.act]};
}
function auDecideRn_(who, req){
  var a = auAct_(req, who), lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    var t = table_(USERS_SHEET), mine = t.rows.filter(function(r){ return String(r.LineUserId).trim() === a.id; });
    if (!mine.length) throw new Error('ไม่พบคำขอ');
    if (mine.some(function(r){ return String(r.StaffID).trim() === 'ADMIN'; })) throw new Error('บัญชีแอดมินเปลี่ยนจากหน้านี้ไม่ได้');
    mine.forEach(function(r){ t.sh.getRange(r._row, col_(t, 'Status')).setValue(a.st); if (a.st === 'approved') t.sh.getRange(r._row, col_(t, 'ApprovedAt')).setValue(now_()); });
    if (a.st === 'approved') auProc_(a.id);
    SpreadsheetApp.flush(); userBust_(a.id); auBust_();
    auLog_(who, 'ยา', a.lab + ' (พยาบาล)', String(mine[0].StaffName || ''), a.id);
    return {ok:true, st:a.st};
  } finally { lock.releaseLock(); }
}
/* พยาบาลที่เปิดหน้าหัตถการก่อนได้รับอนุมัติ มีแถว pending ค้างในชีตหัตถการ ซึ่งบังสิทธิ์จากระบบยา → อนุมัติให้พร้อมกัน */
function auProc_(id){
  try{
    var sh = SpreadsheetApp.openById(AU_PROC_ID).getSheetByName('Web_Users'), v = sh.getDataRange().getValues(), h = v[0].map(function(x){ return String(x).trim(); });
    var iI = h.indexOf('LineUserId'), iR = h.indexOf('บทบาท'), iS = h.indexOf('สถานะ'); if (iI < 0 || iR < 0 || iS < 0) return;
    for (var i = 1; i < v.length; i++) if (String(v[i][iI]).trim() === id && String(v[i][iR]).trim() === 'พยาบาล' && String(v[i][iS]).trim() === 'pending') sh.getRange(i + 1, iS + 1).setValue('approved');
  }catch(e){ console.error('auProc ' + e); }
}
function auDecidePt_(who, req){
  var a = auAct_(req, who), o = {'สถานะ':a.st};
  if (a.st === 'approved'){
    var brs = (Array.isArray(req.brs) ? req.brs : []).filter(function(x){ return AU_PT_BR.indexOf(x) >= 0; }), type = String(req.type || '');
    if (!brs.length) throw new Error('เลือกสาขาอย่างน้อย 1 สาขา');
    if (AU_PT_TYPE.indexOf(type) < 0) throw new Error('เลือก Full-time หรือ Part-time');
    o['สาขา'] = AU_PT_BR.filter(function(x){ return brs.indexOf(x) >= 0; }).join(', '); o['ประเภท'] = type;
    var nm = String(req.name || '').trim().slice(0, 60); if (nm) o['ชื่อ'] = nm;
    o['อนุมัติเมื่อ'] = now_(); o['อนุมัติโดย'] = String((userRow_(who.sub) || {}).StaffName || who.name);
  }
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    var t = auPtTab_(), r = t.rows.filter(function(x){ return String(x.LineUserId).trim() === a.id; })[0];
    if (!r) throw new Error('ไม่พบคำขอ');
    if (!auIsPt_(r)) throw new Error('หัวหน้าหรือแอดมินกายภาพ จัดการในหน้ากายภาพ');
    Object.keys(o).forEach(function(k){ var j = t.h.indexOf(k); if (j < 0) throw new Error('ไม่พบคอลัมน์ ' + k); });
    Object.keys(o).forEach(function(k){ t.sh.getRange(r._row, t.h.indexOf(k) + 1).setValue(o[k]); });
    SpreadsheetApp.flush(); auBust_();
    auLog_(who, 'กายภาพ', a.lab + ' (กายภาพ)', String(o['ชื่อ'] || r['ชื่อ'] || ''), a.id);
    return {ok:true, st:a.st};
  } finally { lock.releaseLock(); }
}

/* ---------- ล็อกพยาบาลตามสาขา (24/12/2569 Note เลือก "ล็อกตามสาขาที่ตั้งไว้") ----------
   อ่านจากแท็บ Staff ช่อง Branch ของรหัสพยาบาลนั้น · คืน null = เปิดได้ทุกสาขา (แอดมิน, NA, CS, ไม่ได้ตั้งไว้, ตั้งครบ 3 สาขา)
   แก้ช่อง Branch แล้วมีผลใน ~2 นาที · ปิดทั้งระบบ: Script Property NURSE_LOCK_OFF = TRUE */
function nbr_(sub){
  if (!sub) return null;
  var c = CacheService.getScriptCache(), k = 'nbr:' + sub, hit = c.get(k); if (hit) return JSON.parse(hit);
  var out = null;
  try{
    var u = PropertiesService.getScriptProperties().getProperty('NURSE_LOCK_OFF') === 'TRUE' ? null : userRow_(sub);
    if (u && u.Status === 'approved' && String(u.StaffID) !== 'ADMIN'){
      var s = table_('Staff').rows.filter(function(r){ return String(r.StaffID) === String(u.StaffID); })[0], all = Object.keys(BRANCHES);
      var on = s ? all.filter(function(b){ return String(s.Branch || '').indexOf(b) >= 0; }) : [];
      if (on.length && on.length < all.length) out = on;
    }
  }catch(e){ console.error('nbr ' + e); return null; }
  try{ c.put(k, JSON.stringify(out), 120); }catch(e){}
  return out;
}
