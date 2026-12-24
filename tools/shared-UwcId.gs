/* UwcId.gs — ใช้รหัสคนไข้ (UWC ID) เดียวกันทุกระบบ (24/12/2569)
   ไฟล์เดียวกันทุกโปรเจกต์: UWC CupCheck API · UWC Physio API · UWC Proc API · UWC Feed · UWC Supply API (แก้ที่ tools/shared-UwcId.gs แล้ววางให้เหมือนกัน)
   อ่านแท็บ "ชื่อกับรหัส" ในทะเบียนผู้ป่วยกลาง (สาขา · ชื่อที่เคยเขียน · รหัส UWC) ที่สคริปต์ UWC Sync ดูแลให้ · อ่านอย่างเดียว ไม่เขียนอะไร
   ชื่อเดียวกันหลายแบบ → รหัสเดียวกัน · แถวสาขา "*" = รหัสเก่าที่รวมแล้ว → รหัสที่ใช้อยู่
   ชื่อที่ไม่รู้จัก หรือชื่อเดียวชี้ 2 รหัส หรืออ่านตารางไม่ได้ = '' → ผู้เรียกใช้การเทียบชื่อแบบเดิม
   ปิดทั้งระบบ: Script Property UWC_ID_OFF = TRUE (มีผลภายใน 25 นาที หรือทันทีเมื่อรัน uidReset) */
var UID_REG = '1yZJqZWSzkHc9Fnn9eml-nsBcY-IsgGe0g8Owx3TflBU', UID_TAB = 'ชื่อกับรหัส', UID_TTL = 1500, UID_CK = 'uwcid1:';
var UID_BR = {'Victory':'VIC', 'อนุสาวรีย์':'VIC', 'VIC':'VIC', 'Srinakarin':'SRI', 'ศรีนครินทร์':'SRI', 'SRI':'SRI', 'Rama3':'RM3', 'พระราม 3':'RM3', 'พระราม3':'RM3', 'RM3':'RM3'};
var UID_M = null, UID_MEMO = {};
function uidNk_(s){ return String(s == null ? '' : s).replace(/[\s\u200b-\u200d\u2060\ufeff]+/g, '').replace(/^(คุุณ|คุณ|นางสาว|นาง|นาย|น\.ส\.)/, '').toLowerCase(); }
/* rows = ค่าในแท็บรวมหัวตาราง → {VIC:{ชื่อย่อ:รหัส}, SRI:{}, RM3:{}, old:{รหัสเก่า:รหัสที่ใช้}} */
function uidBuild_(rows){
  var M = {VIC:{}, SRI:{}, RM3:{}, old:{}}, h = rows[0].map(function(x){ return String(x).trim(); }), iB = h.indexOf('สาขา'), iN = h.indexOf('ชื่อที่เคยเขียน'), iI = h.indexOf('รหัส UWC');
  if (iB < 0 || iN < 0 || iI < 0) throw new Error('หัวตาราง ' + UID_TAB + ' ไม่ตรง');
  var t = function(r, i){ return String(r[i] == null ? '' : r[i]).trim(); };
  rows.slice(1).forEach(function(r){ if (t(r, iB) === '*' && t(r, iN) && t(r, iI)) M.old[t(r, iN)] = t(r, iI); });
  rows.slice(1).forEach(function(r){
    var m = M[t(r, iB)], k = uidNk_(t(r, iN)), id = t(r, iI); if (!m || t(r, iB) === 'old' || !k || !id) return;
    id = uidNow_(M, id); m[k] = (k in m) && m[k] !== id ? '' : id;   // ชื่อเดียวสองรหัส = ไม่เดา
  });
  return M;
}
function uidNow_(M, id){ for (var i = 0; i < 5 && M.old[id]; i++) id = M.old[id]; return id; }
function uidMap_(){
  if (UID_M) return UID_M;
  var none = {VIC:{}, SRI:{}, RM3:{}, old:{}}, ks = Object.keys(none), c = CacheService.getScriptCache();
  try{
    var got = c.getAll(ks.map(function(k){ return UID_CK + k; })), all = {};
    if (ks.every(function(k){ return got[UID_CK + k] != null; })){ ks.forEach(function(k){ all[k] = JSON.parse(got[UID_CK + k]); }); return (UID_M = all); }
  }catch(e){}
  return uidLoad_();
}
function uidLoad_(){
  var none = {VIC:{}, SRI:{}, RM3:{}, old:{}}, M = none;
  UID_MEMO = {};
  try{
    if (!/^true$/i.test(String(PropertiesService.getScriptProperties().getProperty('UWC_ID_OFF') || '')))
      M = uidBuild_(SpreadsheetApp.openById(UID_REG).getSheetByName(UID_TAB).getDataRange().getValues());
    var put = {}; Object.keys(none).forEach(function(k){ put[UID_CK + k] = JSON.stringify(M[k]); });
    CacheService.getScriptCache().putAll(put, UID_TTL);
  }catch(e){ console.error('UwcId ใช้ชื่อแทน: ' + e); M = none; }
  return (UID_M = M);
}
function uidReset(){ UID_M = null; var M = uidLoad_(); console.log('VIC ' + Object.keys(M.VIC).length + ' · SRI ' + Object.keys(M.SRI).length + ' · RM3 ' + Object.keys(M.RM3).length + ' ชื่อ'); }
/* รหัสของชื่อนี้ในสาขานี้ · '' = ไม่รู้ */
function uwcId_(br, name){
  var k = br + '|' + name; if (k in UID_MEMO) return UID_MEMO[k];
  var m = uidMap_()[UID_BR[br]]; return (UID_MEMO[k] = (m && m[uidNk_(name)]) || '');
}
/* true/false = รู้รหัสทั้งสองชื่อ · null = ไม่รู้ ให้เทียบชื่อแบบเดิม */
function uidSame_(br, a, b){ var x = uwcId_(br, a), y = x && uwcId_(br, b); return x && y ? x === y : null; }
/* แถวเดียวที่ช่อง UWC_ID ตรงกับคนนี้ · ไม่พบหรือพบหลายแถว = null */
function uidRow_(br, rows, name){
  var id = uwcId_(br, name); if (!id) return null;
  var M = uidMap_(), hit = rows.filter(function(r){ return uidNow_(M, String(r.UWC_ID || '').trim()) === id; });
  return hit.length === 1 ? hit[0] : null;
}
/* {'สาขา|รหัส': [ชื่อย่อทุกแบบที่เคยเขียน]} */
function uidAka_(){ var M = uidMap_(), o = {}; ['VIC', 'SRI', 'RM3'].forEach(function(b){ Object.keys(M[b]).forEach(function(k){ var id = M[b][k]; if (id) (o[b + '|' + id] = o[b + '|' + id] || []).push(k); }); }); return o; }
