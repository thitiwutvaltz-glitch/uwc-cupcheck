/**
 * AdminSettings.gs — แก้ตารางตั้งค่าระบบยาจากหน้าเว็บ uwellcareplus.com/med/ (14/12/2569)
 * เฉพาะแอดมิน (Cup_LineUsers.StaffID = ADMIN) เหมือนเมนู "เฉพาะแอดมิน" ในแอป AppSheet
 *   drugs     → DrugCatalog  (รายชื่อยา: เพิ่ม / แก้ / ปิดใช้ ไม่ลบแถว)
 *   relatives → Relatives    (ข้อมูลญาติ ของผู้รับบริการสาขานี้: เพิ่ม / แก้ / ปิดใช้ ไม่ลบแถว)
 *   settings  → Settings     (เฉพาะค่าที่คนตั้ง ค่าที่สคริปต์เขียนเอง เช่น CalcUpdatedAt / AwayPeriods / BillingFileID ไม่แสดงและแก้ไม่ได้)
 * เขียนทีละช่องตามชื่อหัวคอลัมน์ (ไม่ขึ้นกับลำดับคอลัมน์) ใช้ชนิดข้อมูลเดียวกับที่ AppSheet เขียน (TRUE/FALSE เป็น boolean, ตัวเลขเป็น number)
 * ติดตั้ง: เพิ่มไฟล์นี้ในโปรเจกต์ "UWC CupCheck API" แล้วเพิ่มบรรทัดนี้ใน doPost (ส่วนที่ล็อกอิน LINE แล้ว ใกล้ ๆ บรรทัด medSheet):
 *   if (a === 'adminTable') return json_(adminTable_(u, req)); // req = {table, op:'list'|'save', key?, values}
 */
var AS_DRUG_COLS = ['DrugName','Strength','Unit','ThaiName','OtherNames','Category','CostPrice','SellPrice','ReorderPoint','Supplier','CentralStock','Active'];
var AS_REL_COLS  = ['Name','Relation','Phone','Phone2','Email','Roles','Consent','ConsentDate','Active'];
var AS_NUM  = {CostPrice:1, SellPrice:1, ReorderPoint:1};
var AS_BOOL = {Active:1, CentralStock:1, Consent:1};
var AS_MAX  = {DrugName:120, Strength:120, Unit:20, ThaiName:120, OtherNames:300, Category:60, Supplier:120,
               Name:120, Relation:60, Phone:200, Phone2:200, Email:120, Roles:120, ConsentDate:10};
/* ค่าใน Settings ที่ให้แก้จากเว็บ (นอกนั้นสคริปต์เป็นคนเขียน) */
var AS_SET_OK = /^(AlertDaysDefault|PRNMinQtyDefault|RoundTime_.+|MARKeepDays|ReviewIntervalDefault|PRNOveruse7d|ADLIntervalDays|PDPAVersion|CareConsentVersion)$/;  // ค่ากายภาพ_* ตั้งที่หน้ากายภาพ (แท็บราคา) ไม่แสดงที่นี่ (Note 14/12/2569)

function adminTable_(u, req){
  if (u.StaffID !== 'ADMIN') throw new Error('เมนูนี้สำหรับแอดมิน');
  var t = String(req.table || ''), op = String(req.op || 'list');
  var F = {drugs:[asDrugList_, asDrugSave_], relatives:[asRelList_, asRelSave_], settings:[asSetList_, asSetSave_]}[t];
  if (!F) throw new Error('ไม่พบตารางนี้');
  if (op === 'list') return F[0](req);
  if (op !== 'save') throw new Error('unknown op');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{ var r = F[1](u, req); SpreadsheetApp.flush(); return r; } finally { lock.releaseLock(); }
}

/* ---------- helpers ---------- */
function asStr_(v){ return v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd') : String(v == null ? '' : v); }
function asTF_(v){ return v === true || String(v).toUpperCase() === 'TRUE'; }
function asClean_(c, v){
  if (AS_BOOL[c]) return asTF_(v);
  var s = String(v == null ? '' : v).replace(/[\r\n]+/g, ' ').trim();
  if (AS_NUM[c]){ if (s === '') return ''; var n = Number(s.replace(/,/g, '')); if (!isFinite(n) || n < 0) throw new Error(c + ' ต้องเป็นตัวเลข'); return n; }
  if (c === 'ConsentDate' && s && !/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error('วันที่ยินยอมไม่ถูกต้อง');
  if (c === 'Email' && s && !/^[^\s@]+@[^\s@]+$/.test(s)) throw new Error('อีเมลไม่ถูกต้อง');
  return s.slice(0, AS_MAX[c] || 200);
}
/* เขียนเฉพาะช่องที่ค่าเปลี่ยน · คืนจำนวนช่องที่เขียน */
function asWrite_(t, row, cols, vals){
  var n = 0;
  cols.forEach(function(c){
    if (!(c in vals)) return;
    var nv = asClean_(c, vals[c]), ov = row[c];
    var same = AS_BOOL[c] ? asTF_(ov) === nv : asStr_(ov) === String(nv);
    if (same) return;
    t.sh.getRange(row._row, col_(t, c)).setValue(nv); n++;
  });
  return n;
}
function asAppend_(t, obj){ t.sh.appendRow(t.h.map(function(k){ return k in obj ? obj[k] : ''; })); }

/* ---------- DrugCatalog ---------- */
function asDrugList_(){
  var t = table_('DrugCatalog');
  var items = t.rows.filter(function(r){ return r.DrugCode || r.DrugName; }).map(function(r){
    var o = {key:asStr_(r.DrugCode)}; AS_DRUG_COLS.forEach(function(c){ o[c] = AS_BOOL[c] ? asTF_(r[c]) : asStr_(r[c]); });
    if (r.Active === '' || r.Active == null) o.Active = true; // ช่องว่าง = ใช้อยู่ (หน้า LINE ถือแบบนี้)
    return o;
  });
  var cats = {}, units = {}; items.forEach(function(x){ if (x.Category) cats[x.Category] = 1; if (x.Unit) units[x.Unit] = 1; });
  return {ok:true, cols:AS_DRUG_COLS, items:items, categories:Object.keys(cats).sort(), units:Object.keys(units).sort()};
}
function asDrugSave_(u, req){
  var t = table_('DrugCatalog'), v = req.values || {}, key = String(req.key || '');
  var name = String(v.DrugName == null ? '' : v.DrugName).trim().toLowerCase();
  if ('DrugName' in v && !name) throw new Error('กรุณาใส่ชื่อยา');
  var cur = key && t.rows.filter(function(r){ return asStr_(r.DrugCode) === key; })[0];
  var renamed = !cur || String(cur.DrugName).trim().toLowerCase() !== name || asStr_(cur.Strength).trim() !== String(v.Strength || '').trim();
  var dup = name && renamed && t.rows.filter(function(r){ return String(r.DrugName).trim().toLowerCase() === name && asStr_(r.DrugCode) !== key && asStr_(r.Strength).trim() === String(v.Strength || '').trim(); })[0];
  if (dup) throw new Error('มียานี้ในรายการแล้ว (' + dup.DrugCode + ')');
  if (!key){
    if (!name) throw new Error('กรุณาใส่ชื่อยา');
    var mx = 0; t.rows.forEach(function(r){ var m = String(r.DrugCode).match(/^D(\d+)$/); if (m) mx = Math.max(mx, Number(m[1])); });
    var code = 'D' + ('000' + (mx + 1)).slice(-4), obj = {DrugCode:code, Active:true, CentralStock:false};
    AS_DRUG_COLS.forEach(function(c){ if (c in v) obj[c] = asClean_(c, v[c]); });
    asAppend_(t, obj);
    asCatBust_();
    return {ok:true, key:code, added:true};
  }
  var row = t.rows.filter(function(r){ return asStr_(r.DrugCode) === key; })[0];
  if (!row) throw new Error('ไม่พบรหัสยา ' + key);
  var n = asWrite_(t, row, AS_DRUG_COLS, v);
  asCatBust_();
  return {ok:true, key:key, changed:n};
}
function asCatBust_(){ try{ CacheService.getScriptCache().remove('rxCatalog'); }catch(e){} }

/* ---------- Relatives (เฉพาะผู้รับบริการของสาขาที่เลือก) ---------- */
function asRelList_(){
  var R = {}; tableC_('Residents').rows.forEach(function(r){ if (r.Branch === BRANCH) R[r.ResidentID] = r; });
  var items = table_('Relatives').rows.filter(function(r){ return R[r.ResidentID]; }).map(function(r){
    var re = R[r.ResidentID], o = {key:asStr_(r.RelativeID), ResidentID:r.ResidentID, res:String(re.Name||''), room:String(re.Room||''), resActive:asTF_(re.Active),
      line:!!String(r.LineUserID||'').trim(), linkCode:asStr_(r.LinkCode)};
    AS_REL_COLS.forEach(function(c){ o[c] = AS_BOOL[c] ? asTF_(r[c]) : asStr_(r[c]); });
    return o;
  });
  var residents = Object.keys(R).filter(function(id){ return asTF_(R[id].Active); }).map(function(id){ return {id:id, name:String(R[id].Name||''), room:String(R[id].Room||'')}; })
    .sort(function(a, b){ return a.name.localeCompare(b.name); });
  var rel = {}, roles = {}; items.forEach(function(x){ if (x.Relation) rel[x.Relation] = 1; String(x.Roles).split(/\s*,\s*/).forEach(function(s){ if (s) roles[s] = 1; }); });
  return {ok:true, cols:AS_REL_COLS, items:items, residents:residents, relations:Object.keys(rel).sort(), roles:Object.keys(roles).sort()};
}
function asRelSave_(u, req){
  var t = table_('Relatives'), v = req.values || {}, key = String(req.key || '');
  var R = {}; tableC_('Residents').rows.forEach(function(r){ if (r.Branch === BRANCH) R[r.ResidentID] = r; });
  if ('Name' in v && !String(v.Name || '').trim()) throw new Error('กรุณาใส่ชื่อญาติ');
  if (!key){
    var rid = String(req.residentId || '');
    if (!R[rid]) throw new Error('ไม่พบผู้รับบริการในสาขานี้');
    if (!String(v.Name || '').trim()) throw new Error('กรุณาใส่ชื่อญาติ');
    var mx = 0, codes = {}; t.rows.forEach(function(r){ var m = String(r.RelativeID).match(/^F(\d+)$/); if (m) mx = Math.max(mx, Number(m[1])); codes[r.LinkCode] = 1; });
    var id = 'F' + ('000' + (mx + 1)).slice(-4), lc;
    do { lc = rid + '-' + ('000' + Math.floor(Math.random() * 10000)).slice(-4); } while (codes[lc]);  // รหัสผูก LINE แบบเดียวกับที่แอปสร้าง
    var obj = {RelativeID:id, ResidentID:rid, LinkCode:lc, Consent:false, Active:true};
    AS_REL_COLS.forEach(function(c){ if (c in v) obj[c] = asClean_(c, v[c]); });
    asAppend_(t, obj);
    return {ok:true, key:id, added:true, linkCode:lc};
  }
  var row = t.rows.filter(function(r){ return asStr_(r.RelativeID) === key; })[0];
  if (!row || !R[row.ResidentID]) throw new Error('ไม่พบญาติรายนี้ในสาขานี้');
  return {ok:true, key:key, changed:asWrite_(t, row, AS_REL_COLS, v)};
}

/* ---------- Settings ---------- */
function asSetNum_(v){ // ช่องที่ตั้งรูปแบบเป็นวันที่ไว้ (เช่น 12/30/1899) → ตัวเลขจริง
  if (!(v instanceof Date)) return String(v);
  var p = Utilities.formatDate(v, TZ, 'yyyy-MM-dd-HH-mm-ss').split('-').map(Number);
  var days = (Date.UTC(p[0], p[1]-1, p[2]) - Date.UTC(1899, 11, 30)) / 864e5;
  return String(Math.round((days + (p[3]*3600 + p[4]*60 + p[5]) / 86400) * 1e6) / 1e6);
}
function asSetList_(){
  var t = table_('Settings');
  var disp = t.sh.getRange(1, col_(t, 'Value'), t.rows.length + 1, 1).getDisplayValues();
  var items = t.rows.filter(function(r){ return AS_SET_OK.test(String(r.Key)); }).map(function(r){
    var time = /^RoundTime_/.test(r.Key);
    return {key:String(r.Key), value: time ? disp[r._row - 1][0] : asSetNum_(r.Value), desc:String(r['คำอธิบาย'] || ''), kind: time ? 'time' : 'num'};
  });
  return {ok:true, items:items};
}
function asSetSave_(u, req){
  var t = table_('Settings'), key = String(req.key || ''), v = String((req.values || {}).Value == null ? '' : req.values.Value).trim();
  if (!AS_SET_OK.test(key)) throw new Error('ค่านี้แก้จากเว็บไม่ได้');
  var row = t.rows.filter(function(r){ return String(r.Key) === key; })[0];
  if (!row) throw new Error('ไม่พบค่า ' + key);
  var cell = t.sh.getRange(row._row, col_(t, 'Value'));
  if (/^RoundTime_/.test(key)){
    var m = v.match(/^(\d{1,2})[:.](\d{2})$/); if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) throw new Error('เวลาต้องเป็นแบบ 8:00');
    cell.setValue(Number(m[1]) + ':' + m[2]);  // พิมพ์เหมือนแก้ในชีต
  } else {
    var n = Number(v.replace(/,/g, '')); if (v === '' || !isFinite(n) || n < 0) throw new Error('ต้องเป็นตัวเลข');
    if (row.Value instanceof Date) cell.setNumberFormat('0.##');
    cell.setValue(n);
  }
  return {ok:true, key:key};
}

function adminTableTest(){ BRANCH = 'Srinakarin'; var u = {StaffID:'ADMIN'};
  ['drugs','relatives','settings'].forEach(function(k){ var r = adminTable_(u, {table:k}); console.log(k + ' ' + r.items.length + ' ' + JSON.stringify(r.items[0]).slice(0, 300)); }); }
