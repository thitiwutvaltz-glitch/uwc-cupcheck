/**
 * Diet.gs — 🍽️ อาหารและข้อห้าม ในแฟ้มคนไข้ (22/12/2569 · Note เลือก "แสดง + บันทึกได้")
 * อาหารทางสายยาง: ใช้สูตรจากหน้าโภชนาการ (ชีต NutriElder แท็บ Patients) เป็นหลัก · แอปสาขาเขียนต่างกัน → ส่งไปให้หน้าเว็บเตือน
 * แพ้อาหาร/ข้อห้าม: แท็บ Diet_Restrict ในชีตระบบยา (สร้างเองตอนบันทึกครั้งแรก) · บันทึกต่อท้ายทุกครั้ง แถวล่าสุดของคนนั้น = ค่าปัจจุบัน แถวเก่า = ประวัติ
 * กติกา: ไม่มีข้อมูล ≠ ไม่มีข้อห้าม → rec เป็น null และหน้าเว็บต้องขึ้น "ยังไม่มีข้อมูล"
 * hints = บรรทัดในแอปสาขา (บันทึกหัวเตียง/แรกรับ/ข้อควรระวัง) ที่มีคำเกี่ยวกับข้อห้าม ให้พยาบาลอ่านแล้วบันทึกยืนยันเอง ไม่ใช่ข้อมูลที่ยืนยันแล้ว
 * อ่านอย่างเดียวกับชีตสาขาและชีตโภชนาการ
 * ติดตั้ง: เพิ่มไฟล์นี้ในโปรเจกต์ "UWC CupCheck API" แล้วเพิ่มใน doctor_() (DoctorVisit.gs):
 *   if (op === 'diet') return diet_(u, req);   // req.sub = get | save
 */
var DT_TAB = 'Diet_Restrict', DT_FEED_ID = '1SkAKfXXk5qk2iPU_RDOk0_pU8aI41POtsTPFlynfmuA';
var DT_HEAD = ['DietID', 'ResidentID', 'Branch', 'Name', 'Allergy', 'AllergyWhat', 'Avoid', 'Limit', 'WaterMl', 'Texture', 'NPO', 'NPOUntil', 'Source', 'Note', 'By', 'At'];
var DT_AL = {yes:1, no:1, unknown:1};
var DT_LIMIT = ['โซเดียม / เค็ม', 'น้ำตาล', 'โพแทสเซียม', 'ไขมัน', 'โปรตีน'], DT_TEX = ['ธรรมดา', 'อ่อน', 'สับ', 'ปั่น', 'น้ำข้น'];
var DT_NPO = ['ไม่งด', 'งดชั่วคราว', 'งดตลอด'], DT_SRC = ['ญาติ / คนไข้', 'ใบแพทย์', 'นักโภชนาการ', 'บันทึกในแอปสาขา'];
var DT_DENY = /(ปฏิเสธ|ปฎิเสธ|ไม่มี)\s*(การ|ประวัติ)*\s*แพ้\s*(ยา)?[\s\/,และ]*(แพ้)?\s*อาหาร(?!\s*(ทะเล|[:：(]|คือ|เช่น|ประเภท|จำพวก|พวก|กุ้ง|ปู|หอย|ปลา|ไข่|นม|ถั่ว|แป้ง|เห็ด|เนื้อ|หมู|ไก่))/;   // 'แพ้อาหารทะเล' ไม่ใช่การปฏิเสธ
var DT_KW = /แพ้\s*(?!ยา|\s)|งด\s*(อาหาร|ทาน|เนื้อ|หมู|ไก่|วัว|ปลา|กุ้ง|สัตว์|นม|ไข่|ผัก|ผลไม้|เค็ม|หวาน|มัน|ขิง|เผ็ด|น้ำ)|ห้าม\s*(ทาน|กิน|ดื่ม)|ไม่\s*(ทาน|กิน)\s*(เนื้อ|หมู|ไก่|วัว|ปลา|กุ้ง|หน่อ|ผัก|ไข่|นม|สัตว์|เผ็ด)|low\s*-?\s*(salt|na|k|fat|sodium)(?![a-z])|ลด(เค็ม|หวาน|มัน)|จำกัด|NPO|สำลัก|fluid\s*[\d<≤]|มังสวิรัติ|ฮาลาล/i;
var DT_SKIP = /งดทานยา|ให้งดยา|ถ้า\s*SBP|ถ่ายมากกว่า/;

function diet_(u, req){
  var sub = String(req.sub || 'get');
  if (sub === 'get') return dtGet_(u, req);
  if (sub === 'save') return dtSave_(u, req);
  return {ok:false, error:'ไม่รู้จักคำสั่ง ' + sub};
}
function dtKey_(n){ return 'dtb3:' + BRANCH + ':' + dvKey_(n); }
function dtRes_(name){
  var a = tableC_('Residents').rows.filter(function(r){ return r.Branch === BRANCH && String(r.Active).toUpperCase() === 'TRUE'; });
  return uidRow_(BRANCH, a, name) || a.filter(function(r){ return String(r.Name).trim() === name; })[0] || a.filter(function(r){ return dvSame_(r.Name, name); })[0] || null;
}
/* ข้อมูลอาหารของทุกคนในสาขาจาก Customer_Profile → แคชรายคน 5 นาที */
function dtBranch_(name){
  var c = CacheService.getScriptCache(), hit = c.get(dtKey_(name)); if (hit) return JSON.parse(hit);
  var v = dvSS_().getSheetByName('Customer_Profile').getDataRange().getDisplayValues(), h = v[0].map(function(x){ return String(x).trim(); });
  var I = {n:h.indexOf('ชื่อคนไข้'), act:h.indexOf('Active/Not'), food:h.indexOf('ประเภทอาหาร'), f:h.indexOf('เมนูอาหารทางสายยาง'), bed:h.indexOf('รายการยาหัวเตียง (Bedside)'), first:h.indexOf('อาการคนไข้แรกรับ'), cau:h.indexOf('ข้อควรระวัง'), after:h.indexOf('ฟีด น้ำตาม ml')};
  var g = function(r, k){ return I[k] >= 0 ? String(r[I[k]] || '').trim() : ''; }, all = {}, found = null;
  for (var i = 1; i < v.length; i++){ var r = v[i], n = g(r, 'n'); if (!n || g(r, 'act') !== 'Active') continue;
    var hints = [], deny = '';
    [['บันทึกหัวเตียง', 'bed'], ['ประวัติแรกรับ', 'first'], ['ข้อควรระวัง', 'cau']].forEach(function(s){
      g(r, s[1]).split(s[1] === 'cau' ? /\s,\s/ : /\n/).forEach(function(l){ l = l.trim(); if (!deny && s[1] === 'first' && DT_DENY.test(l)) deny = l.slice(0, 160);   // Note 22/12/69: เชื่อข้อความแรกรับ
       
        var l2 = l.replace(DT_DENY, ''), m = l2.match(DT_KW); if (!m || DT_SKIP.test(l2) || hints.length >= 8) return;
        var p = Math.max(0, m.index - 60), t = (p ? '…' : '') + l2.slice(p, m.index + 110).trim() + (l2.length > m.index + 110 ? '…' : '');
        hints.push({t:t, s:s[0]}); }); });
    var o = {food:g(r, 'food'), formula:g(r, 'f'), after:g(r, 'after'), hints:hints, deny:deny}; all[dtKey_(n)] = JSON.stringify(o);
    if (n === name || (!found && dvSame_(n, name))) found = o; }
  try{ c.putAll(all, 300); }catch(e){}
  return found;
}
/* สูตรจากหน้าโภชนาการ (แคชทั้งสาขา 1 นาที นักโภชนาการแก้แล้วเห็นเร็ว) */
function dtFeed_(name){
  var c = CacheService.getScriptCache(), k = 'dtf1:' + BRANCH, hit = c.get(k), L;
  if (hit) L = JSON.parse(hit);
  else {
    var v = SpreadsheetApp.openById(DT_FEED_ID).getSheetByName('Patients').getDataRange().getDisplayValues(), h = v[0].map(String), x = function(r, n){ return String(r[h.indexOf(n)] || '').trim(); };
    L = []; for (var i = 1; i < v.length; i++){ var r = v[i], st = x(r, 'status'); if (x(r, 'branch') !== BRANCHES[BRANCH].th || st === 'trash') continue;
      var pl = []; try{ pl = JSON.parse(x(r, 'plans') || '[]'); }catch(e){}
      L.push({n:x(r, 'srcName'), st:st, route:x(r, 'route'), diet:x(r, 'oralDiet'), tube:x(r, 'tubeType'), al:x(r, 'allergy'), up:x(r, 'updatedAt'),
        pl:pl.map(function(p){ return {f:String(p.formula || ''), ml:Number(p.ml) || 0, n:Number(p.meals) || 0, t:String(p.times || ''), bag:p.bag === 'relative' ? 'relative' : 'center'}; })}); }
    try{ var s = JSON.stringify(L); if (s.length < 33000) c.put(k, s, 60); }catch(e){}
  }
  var m = L.filter(function(p){ return p.n === name; }); if (!m.length) m = L.filter(function(p){ return dvSame_(p.n, name); });
  return m.filter(function(p){ return p.st !== 'home'; }).pop() || m.pop() || null;
}
function dtRows_(resId){
  var sh = ss_().getSheetByName(DT_TAB); if (!sh || sh.getLastRow() < 2) return [];
  var v = sh.getDataRange().getValues(), h = v[0].map(String), out = [];
  for (var i = 1; i < v.length; i++) if (String(v[i][h.indexOf('ResidentID')]) === String(resId)){ var o = {}; h.forEach(function(k, j){ o[k] = v[i][j]; }); out.push(dtOut_(o)); }
  return out;
}
function dtSplit_(s){ return String(s || '').split(' | ').filter(String); }
function dtTxt_(v, f){ return v instanceof Date ? Utilities.formatDate(v, TZ, f) : String(v || ''); }
function dtOut_(o){ return {al:String(o.Allergy || ''), what:String(o.AllergyWhat || ''), avoid:dtSplit_(o.Avoid), limit:dtSplit_(o.Limit), water:Number(o.WaterMl) || 0, tex:String(o.Texture || ''),
  npo:String(o.NPO || ''), until:dtTxt_(o.NPOUntil, 'yyyy-MM-dd'), src:String(o.Source || ''), note:String(o.Note || ''), by:String(o.By || ''), at:dtTxt_(o.At, 'yyyy-MM-dd HH:mm')}; }
function dtGet_(u, req){
  var name = String(req.name || '').trim(); if (!name) throw new Error('เลือกผู้รับบริการก่อน');
  var T0 = Date.now(), r = dtRes_(name), br = dtBranch_(name), t1 = Date.now() - T0, fd = null, fe = '';
  try{ fd = dtFeed_(name); }catch(e){ fe = String((e && e.message) || e); }
  var t2 = Date.now() - T0, rows = r ? dtRows_(r.ResidentID) : [];
  return {ok:true, branch:BRANCH, id:r ? r.ResidentID : '', feed:fd, feedErr:fe, app:br, rec:rows[rows.length - 1] || null, hist:rows.slice(-6, -1).reverse(), today:today_(),
    opt:{limit:DT_LIMIT, tex:DT_TEX, npo:DT_NPO, src:DT_SRC}, ms:[t1, t2, Date.now() - T0]};
}
function dtList_(a, max){ return (Array.isArray(a) ? a : []).map(function(x){ return String(x).replace(/[|\n]/g, ' ').trim().slice(0, 60); }).filter(String).slice(0, max); }
function dtSafe_(s){ s = String(s == null ? '' : s).trim(); return /^[=+\-@]/.test(s) ? "'" + s : s; }   // กันข้อความกลายเป็นสูตรในชีต
function dtSave_(u, req){
  var name = String(req.name || '').trim(), r = dtRes_(name); if (!r) throw new Error('ไม่พบชื่อนี้ในระบบยาของสาขานี้ จึงยังบันทึกไม่ได้');
  var al = String(req.al || ''), what = String(req.what || '').trim().slice(0, 300);
  if (!DT_AL[al]) throw new Error('เลือกข้อ 1 แพ้อาหาร ก่อน');
  if (al === 'yes' && !what) throw new Error('กรอกว่าแพ้อะไร');
  var lim = dtList_(req.limit, 10).filter(function(x){ return DT_LIMIT.indexOf(x) >= 0; }), avoid = dtList_(req.avoid, 20);
  var w = Number(req.water) || 0; if (w && (w < 100 || w > 5000)) throw new Error('น้ำดื่มต่อวันควรอยู่ระหว่าง 100 ถึง 5,000 ml');
  var tex = DT_TEX.indexOf(req.tex) >= 0 ? req.tex : '', npo = DT_NPO.indexOf(req.npo) >= 0 ? req.npo : '', until = npo === 'งดชั่วคราว' ? String(req.until || '') : '';
  if (npo === 'งดชั่วคราว' && !/^\d{4}-\d{2}-\d{2}$/.test(until)) throw new Error('เลือกวันที่งดถึง');
  var src = DT_SRC.indexOf(req.src) >= 0 ? req.src : ''; if (!src && al !== 'unknown') throw new Error('เลือกว่าข้อมูลจากใคร');
  var id = 'dt' + Utilities.getUuid().slice(0, 8), by = String(u.StaffName || u.StaffID || '');
  var o = {DietID:id, ResidentID:r.ResidentID, Branch:BRANCH, Name:String(r.Name), Allergy:al, AllergyWhat:al === 'yes' ? what : '', Avoid:avoid.join(' | '), Limit:lim.join(' | '), WaterMl:w || '', Texture:tex, NPO:npo, NPOUntil:until,
    Source:src, Note:String(req.note || '').trim().slice(0, 500), By:by, At:Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm')};
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  try{
    var ss = ss_(), sh = ss.getSheetByName(DT_TAB);
    if (!sh){ sh = ss.insertSheet(DT_TAB); sh.getRange(1, 1, 1, DT_HEAD.length).setValues([DT_HEAD]); sh.setFrozenRows(1); }
    var h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
    sh.appendRow(h.map(function(k){ return dtSafe_(o[k]); })); SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  return {ok:true, id:id, rec:dtOut_(o)};
}
