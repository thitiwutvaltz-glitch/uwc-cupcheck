/**
 * AppSheetGaps.gs — งานที่ยังต้องเข้าแอป AppSheet ระบบยา ย้ายมาทำบนหน้าเว็บ uwellcareplus.com/med/ (15/12/2569)
 *   1) staff    → ตาราง Staff (รายชื่อพนักงาน ที่ใช้เลือกชื่อตอนลงทะเบียน/บันทึก) เฉพาะแอดมิน: เพิ่ม / แก้ / ปิดใช้ ไม่ลบแถว
 *   2) feedSet  → Residents.FeedMode (ปุ่ม "สลับ Feed หรือ ทานเอง" ในแอป) ผู้ใช้ที่อนุมัติแล้วทุกคน เหมือนในแอป
 *   3) priv*    → ข้อมูลส่วนตัวในแฟ้ม (เลขบัตร ที่อยู่ ที่อยู่ใบแจ้งหนี้ รูปถ่าย สำเนาบัตร) + ลายเซ็น/ไฟล์สแกนในใบยินยอม เฉพาะแอดมิน
 * ติดตั้ง (ทำแล้วในโปรเจกต์ "UWC CupCheck API"):
 *   AdminSettings.gs adminTable_: เพิ่ม staff:[gsStaffList_, gsStaffSave_] ในตัวแปร F
 *   NurseForms.gs nurseForm_: เพิ่ม feedSet:gsFeedSet_, priv:gsPriv_, privSave:gsPrivSave_, privImg:gsPrivImg_ ในตัวแปร F
 *   NurseForms.gs nfRes_: ส่ง feed:gsFeed_(r) และ admin:u.StaffID==='ADMIN' เพิ่มในผลลัพธ์
 */

/* ---------- 1) Staff ---------- */
var GS_STAFF_COLS = ['StaffName','Branch','Role','Active'];
var GS_BRANCHES = ['Srinakarin','Victory','Rama3'];
var GS_ROLES = ['พยาบาล','ผู้ช่วยพยาบาล'];
function gsStaffList_(){
  var t = table_('Staff');
  var items = t.rows.filter(function(r){ return String(r.StaffID||'').trim(); }).map(function(r){
    return {key:String(r.StaffID), StaffName:String(r.StaffName||''), Branch:String(r.Branch||''), Role:String(r.Role||''), Active:asTF_(r.Active),
      test:String(r.StaffName).indexOf('TEST') >= 0};
  });
  var roles = {}; GS_ROLES.forEach(function(x){ roles[x] = 1; }); items.forEach(function(x){ if (x.Role) roles[x.Role] = 1; });
  return {ok:true, cols:GS_STAFF_COLS, items:items, roles:Object.keys(roles), branches:GS_BRANCHES};
}
function gsStaffClean_(v){
  var o = {};
  if ('StaffName' in v){ o.StaffName = String(v.StaffName||'').replace(/[\r\n]+/g, ' ').trim().slice(0, 60); if (!o.StaffName) throw new Error('กรุณาใส่ชื่อพนักงาน'); }
  if ('Branch' in v){ var b = (Array.isArray(v.Branch) ? v.Branch : String(v.Branch||'').split(/\s*,\s*/)).filter(function(x){ return GS_BRANCHES.indexOf(x) >= 0; });
    if (!b.length) throw new Error('เลือกสาขาอย่างน้อย 1 สาขา'); o.Branch = GS_BRANCHES.filter(function(x){ return b.indexOf(x) >= 0; }).join(', '); }
  if ('Role' in v){ o.Role = String(v.Role||'').trim().slice(0, 40); if (!o.Role) throw new Error('เลือกตำแหน่ง'); }
  if ('Active' in v) o.Active = asTF_(v.Active);
  return o;
}
function gsStaffSave_(u, req){
  var t = table_('Staff'), key = String(req.key || ''), v = gsStaffClean_(req.values || {});
  var nm = (v.StaffName || '').toLowerCase();
  if (nm){ var dup = t.rows.filter(function(r){ return String(r.StaffName).trim().toLowerCase() === nm && String(r.StaffID) !== key && asTF_(r.Active); })[0];
    if (dup) throw new Error('มีชื่อ ' + v.StaffName + ' อยู่แล้ว (' + dup.StaffID + ')'); }
  if (!key){
    if (!v.StaffName || !v.Branch || !v.Role) throw new Error('กรุณาใส่ชื่อ สาขา และตำแหน่ง');
    var ids = {}; t.rows.forEach(function(r){ ids[String(r.StaffID)] = 1; });
    var base = (v.Role === 'พยาบาล' ? 'N-' : 'S-') + v.StaffName.replace(/\s+/g, ''), id = base, n = 2;
    while (ids[id]) id = base + '-' + (n++);
    asAppend_(t, {StaffID:id, StaffName:v.StaffName, Branch:v.Branch, Role:v.Role, PIN:'', Active:v.Active !== false});
    gsStaffBust_();
    return {ok:true, key:id, added:true};
  }
  var row = t.rows.filter(function(r){ return String(r.StaffID) === key; })[0];
  if (!row) throw new Error('ไม่พบพนักงาน ' + key);
  var n2 = 0;
  Object.keys(v).forEach(function(c){
    var same = c === 'Active' ? asTF_(row[c]) === v[c] : String(row[c]) === String(v[c]);
    if (same) return; t.sh.getRange(row._row, col_(t, c)).setValue(v[c]); n2++;
  });
  gsStaffBust_();
  return {ok:true, key:key, changed:n2};
}
function gsStaffBust_(){ try{ var c = CacheService.getScriptCache(); c.removeAll(GS_BRANCHES.map(function(b){ return 'branchStaff_' + b; }).concat(['tc:Staff'])); }catch(e){} }

/* ---------- 2) ฟีด / ทานทางปาก ---------- */
function gsFeed_(r){
  var fm = String(r.FeedMode||'').trim(), auto = String(r.FeedAuto).toUpperCase() === 'TRUE';
  return {mode:fm, auto:auto, feed: fm === 'ฟีด' || (!fm && auto)};
}
function gsFeedSet_(u, req){
  var mode = String(req.mode || '');
  if (['ฟีด','ทานทางปาก',''].indexOf(mode) < 0) throw new Error('ค่าไม่ถูกต้อง');
  var r0 = nfResRow_(req.residentId);
  return nfLock_(function(){
    var t = table_('Residents'), row = t.rows.filter(function(x){ return x.ResidentID === r0.ResidentID; })[0];
    if (!row) throw new Error('ไม่พบผู้รับบริการ');
    t.sh.getRange(row._row, col_(t, 'FeedMode')).setValue(mode);
    SpreadsheetApp.flush();
    try{ CacheService.getScriptCache().remove('tc:Residents'); }catch(e){}
    row.FeedMode = mode;
    return {ok:true, feed:gsFeed_(row)};
  });
}

/* ---------- 3) ข้อมูลส่วนตัว (แอดมินเท่านั้น) ---------- */
var GS_PRIV_TXT = ['เลขบัตร','ที่อยู่','ที่อยู่ใบแจ้งหนี้'];
var GS_PRIV_IMG = {'รูปถ่าย':'Intake_Images', 'สำเนาบัตร':'Intake_Images'};
function gsAdmin_(u){ if (u.StaffID !== 'ADMIN') throw new Error('ข้อมูลส่วนตัวดูได้เฉพาะแอดมิน'); }
function gsPriv_(u, req){
  gsAdmin_(u);
  var r = nfResRow_(req.residentId), I = table_('Intake').rows.filter(function(x){ return x.ResidentID === r.ResidentID; })[0] || {};
  var o = {}; GS_PRIV_TXT.concat(Object.keys(GS_PRIV_IMG)).forEach(function(c){ o[c] = String(I[c] == null ? '' : I[c]); });
  var cons = table_('Consents').rows.filter(function(c){ return c.ResidentID === r.ResidentID && (c['ลายเซ็น'] || c['ไฟล์สแกน']); }).map(function(c){
    return {id:String(c.ConsentID), type:String(c['ประเภท']||''), date:nfDay_(nfMs_(c['วันที่ลงนาม'])), by:String(c['ผู้ลงนาม']||''), sig:String(c['ลายเซ็น']||''), scan:String(c['ไฟล์สแกน']||'')}; })
    .sort(function(a, b){ return b.date.localeCompare(a.date); });
  return {ok:true, id:r.ResidentID, name:r.Name, hasIntake:!!I.ResidentID, fields:o, consents:cons};
}
function gsPrivSave_(u, req){
  gsAdmin_(u);
  var r = nfResRow_(req.residentId), f = req.fields || {}, set = {};
  GS_PRIV_TXT.forEach(function(c){ if (c in f) set[c] = String(f[c] == null ? '' : f[c]).replace(/[\r\n]+/g, ' ').trim().slice(0, c === 'เลขบัตร' ? 30 : 400); });
  if (set['เลขบัตร'] && !/^[0-9A-Za-z\- ]{5,30}$/.test(set['เลขบัตร'])) throw new Error('เลขบัตรไม่ถูกต้อง');
  Object.keys(GS_PRIV_IMG).forEach(function(c){ if (req.photos && req.photos[c]) set[c] = nfSaveImg_(GS_PRIV_IMG[c], r.ResidentID, c, req.photos[c], 'jpg'); });
  if (!Object.keys(set).length) return {ok:true, changed:0};
  return nfLock_(function(){
    var t = table_('Intake'), row = t.rows.filter(function(x){ return x.ResidentID === r.ResidentID; })[0];
    set.UpdatedAt = now_();
    if (row) writeCells_(t, row._row, set);
    else { var o = {ResidentID:r.ResidentID}; Object.keys(set).forEach(function(k){ o[k] = set[k]; }); rxAppend_('Intake', [o]); }
    SpreadsheetApp.flush();
    return {ok:true, changed:Object.keys(set).length - 1};
  });
}
/* รูปจากโฟลเดอร์ <ตาราง>_Images (ที่แอปและหน้าเว็บเก็บ) · หาในโฟลเดอร์ชื่อนี้ทุกที่ที่เข้าถึงได้ */
function gsPrivImg_(u, req){
  gsAdmin_(u);
  var m = String(req.path||'').match(/^(Intake_Images|Consents_Images)\/([^\/]{1,200}\.(jpe?g|png))$/i);
  if (!m) throw new Error('ที่อยู่รูปไม่ถูกต้อง');
  var it = DriveApp.getFoldersByName(m[1]);
  while (it.hasNext()){ var fi = it.next().getFilesByName(m[2]); if (fi.hasNext()){ var b = fi.next().getBlob();
    return {ok:true, data:'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes())}; } }
  throw new Error('ไม่พบรูป');
}

function appSheetGapsTest(){ BRANCH = 'Srinakarin'; var u = {StaffID:'ADMIN'};
  var s = gsStaffList_(); console.log('staff ' + s.items.length + ' ' + JSON.stringify(s.items[2]));
  var R = tableC_('Residents').rows.filter(function(r){ return r.Branch === BRANCH && String(r.Active).toUpperCase() === 'TRUE'; })[0];
  console.log('feed ' + R.ResidentID + ' ' + JSON.stringify(gsFeed_(R)));
  var p = gsPriv_(u, {residentId:R.ResidentID}); console.log('priv keys ' + Object.keys(p.fields).join(',') + ' consents ' + p.consents.length); }
