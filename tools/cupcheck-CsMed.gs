/**
 * CsMed.gs — 🖨️ CS เปิดระบบยาได้ แบบดูและพิมพ์ + จัดการนัดพบแพทย์ (29/12/2569 Note: "เพิ่ม cs ให้เปิดระบบยาได้ บางทีเค้าต้องปริ้นงาน")
 * ใครได้: CS/แอดมินที่อนุมัติแล้วของหน้าเบิกของ (Web_Users) หรือของหน้าหัตถการถ้าไม่มีแถวในเบิกของ เหมือน userOf_ ใน supply-api · เฉพาะสาขาที่ตั้งไว้
 *         ผู้ใช้ระบบยาเดิม (พยาบาล) ใช้สิทธิ์เดิม · บัญชีที่ถูกปิดในระบบยา เปิดไม่ได้
 * ทำได้: เฉพาะคำสั่งอ่านใน CS_READ นอกนั้นปฏิเสธทั้งหมด (จัดยา ตรวจนับ รับยา เพิ่ม/เปลี่ยน/หยุดยา แฟ้ม ตั้งค่า)
 * 30/12/2569 Note "ทำเลย": CS ดู เพิ่ม แก้ ยกเลิกนัดพบแพทย์ได้ เฉพาะสาขาตัวเอง (ชุดเดียวกับที่พยาบาลเห็น)
 * แอดมินระบบยาเปิดหน้าของ CS ดูได้ด้วย ?as=cs (หน้าเว็บส่ง cs:1)
 * ติดตั้ง: เพิ่มไฟล์นี้ในโปรเจกต์ "UWC CupCheck API" แล้วใน doPost (Code.gs) เพิ่มก่อนบรรทัด if (a === 'me'):
 *   var cs = csUser_(who, req); if (cs) return json_(csRun_(cs, req));
 */
var CS_READ = {me:1, rxResidents:1, rxMeds:1, rxRecent:1, medSheet:1, doctor:['sum', 'appts', 'people', 'save', 'del']};   // ค่าเป็นรายการ = req.op ต้องอยู่ในนั้น
var CS_BR = {Srinakarin:/ศรีนครินทร์|Srinakarin|SRI/i, Victory:/Victory|อนุสาวรีย์|VIC/i, Rama3:/พระราม ?3|Rama ?3|RM3/i};

function csUser_(who, req){
  var a = req.action; if (!who || !who.sub || a === 'na' || a === 'register') return null;
  if (a === 'doctor' && !req.cs) return null;   // แฟ้มคนไข้จากหน้าอื่น ใช้ทางเดิม (Nutri.gs)
  var u = userRow_(who.sub);
  if (u && u.Status === 'approved') return req.cs && u.StaffID === 'ADMIN' ? {StaffID:'', StaffName:String(u.StaffName || ''), brs:null} : null;
  if (u && u.Status !== 'pending') return null;
  var c = CacheService.getScriptCache(), k = 'csu1:' + who.sub, hit = c.get(k); if (hit) return hit === '-' ? null : JSON.parse(hit);
  var o = csFind_(NA_SUP_ID, who.sub);
  if (!o.row) o = csFind_(AU_PROC_ID, who.sub);
  var out = o.ok ? {StaffID:'', StaffName:o.name || String(who.name || 'CS'), brs:o.brs} : null;
  try{ c.put(k, out ? JSON.stringify(out) : '-', out ? 300 : 60); }catch(e){}
  return out;
}
function csFind_(id, sub){
  var v = SpreadsheetApp.openById(id).getSheetByName('Web_Users').getDataRange().getDisplayValues(), h = v[0].map(function(x){ return String(x).trim(); });
  var I = function(ns){ for (var i = 0; i < ns.length; i++){ var j = h.indexOf(ns[i]); if (j >= 0) return j; } return -1; };
  var iU = I(['LineUserId']), iR = I(['บทบาท']), iS = I(['สถานะ', 'Status']), iN = I(['ชื่อ', 'LineName']), iB = I(['สาขา']); if (iU < 0 || iR < 0 || iS < 0) return {};
  for (var i = 1; i < v.length; i++) if (String(v[i][iU]).trim() === sub){
    var role = String(v[i][iR]).trim(), ok = String(v[i][iS]).trim().toLowerCase() === 'approved' && (role === 'CS' || role === 'แอดมิน');
    return {row:1, ok:ok, name:iN < 0 ? '' : String(v[i][iN]).trim(), brs:role === 'แอดมิน' ? null : csBrs_(iB < 0 ? '' : v[i][iB])};
  }
  return {};
}
/* ช่องสาขา → รหัสสาขาของระบบยา · ว่าง / ทุกสาขา / ครบ 3 = null (ทุกสาขา) เหมือน storesOf_ ของหน้าเบิกของ */
function csBrs_(t){
  var on = Object.keys(CS_BR).filter(function(b){ return CS_BR[b].test(String(t || '')); });
  return on.length && on.length < 3 ? on : null;
}
function csRun_(u, req){
  var a = req.action, ok = CS_READ.hasOwnProperty(a) ? CS_READ[a] : 0;
  if (a === 'me') return {ok:true, status:'cs', name:u.StaffName, brs:u.brs};
  var op = String(req.op || '');
  if (!ok || (Array.isArray(ok) && ok.indexOf(op) < 0)) return {ok:false, error:'บัญชี CS ทำรายการนี้ไม่ได้'};
  if (u.brs && u.brs.indexOf(BRANCH) < 0) return {ok:false, brs:u.brs, error:'บัญชีนี้เปิดได้เฉพาะสาขา' + u.brs.map(function(b){ return BRANCHES[b].th; }).join(', ')};
  if (a === 'rxResidents') return rxResidents_();
  if (a === 'rxMeds') return rxMeds_(req);
  if (a === 'rxRecent') return rxRecent_(req);
  if (a === 'medSheet') return medSheet_(u, req);
  if (op === 'save' || op === 'del') ELOG_U = u;   // ประวัติการแก้ไขขึ้นชื่อ CS
  if (op === 'sum') return doctor_(u, {op:op, name:req.name, days:req.days});
  if (op === 'appts') return doctor_(u, {op:op, back:req.back, ahead:req.ahead, fresh:req.fresh});
  if (op === 'people') return doctor_(u, {op:op});
  if (op === 'save') return doctor_(u, {op:op, id:req.id, name:req.name, date:req.date, time:req.time, detail:req.detail});
  return doctor_(u, {op:'del', id:req.id});
}
