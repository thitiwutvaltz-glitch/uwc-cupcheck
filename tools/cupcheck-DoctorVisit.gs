/**
 * DoctorVisit.gs — นัดพบแพทย์ + ใบสรุปไปพบแพทย์ สำหรับหน้าเว็บ /med/ และหน้าแรก /app/ (16/12/2569)
 * ใช้ข้อมูลชุดเดียวกับแอป AppSheet สาขา (ไม่สร้างที่เก็บใหม่):
 *   นัดหมอ  = ชีตสาขา แท็บ Schedul_Patient (Log ID · Name · รายละเอียด · วันเวลาหมอนัด · วันเวลาที่กลับ)
 *             แถวที่มาจากบอท LINE ญาติ (ขึ้นต้น 🤖) ก็อยู่ที่นี่ · เพิ่ม/แก้จากเว็บเขียนลงแท็บเดียวกัน แอปสาขาเห็นทันที
 *   ประวัติ  = ชีตสาขา Customer_Profile (โรคประจำตัว แพ้ยา ระดับการรักษา รพ.ประจำ ญาติ)
 *   สัญญาณชีพ = ชีตสาขา Vitals_Log (ความดัน ชีพจร หายใจ ออกซิเจน อุณหภูมิ DTX น้ำเข้า-ออก)
 *   ยา / ADL = ชีตระบบยา (Residents · Medications · ADL_Assessments · Intake)
 * ลบนัด: คัดลอกแถวไปแท็บ Schedul_Patient_ลบแล้ว (สร้างเอง) ก่อนลบ จึงกู้คืนได้
 * ติดตั้ง: เพิ่มไฟล์นี้ในโปรเจกต์ "UWC CupCheck API" แล้วเพิ่มบรรทัดนี้ใน doPost (ส่วนที่ล็อกอิน LINE แล้ว ใกล้ ๆ บรรทัด medSheet):
 *   if (a === 'doctor') return json_(doctor_(u, req));   // req.op = appts | people | save | del | sum | vitals
 */
var DV_TAB = 'Schedul_Patient', DV_DEL_TAB = 'Schedul_Patient_ลบแล้ว', DV_TAIL = 1500;

function doctor_(u, req){
  var op = String(req.op || '');
  if (op === 'appts') return dvAppts_(req);
  if (op === 'people') return {ok:true, people:dvPeople_()};
  if (op === 'save') return dvSave_(u, req);
  if (op === 'del') return dvDel_(u, req);
  if (op === 'sum') return dvSum_(req);
  if (op === 'vitals') return dvVitals_(req);
  return {ok:false, error:'ไม่รู้จักคำสั่ง ' + op};
}

/* ---------- helpers ---------- */
/* ชีตสาขาตั้งเขตเวลาไม่ใช่กรุงเทพ (เวลาในเซลล์คือเวลาไทยตามที่เห็น) → อ่าน/เขียนวันเวลาตามเขตเวลาของชีตนั้นเสมอ (16/12/69) */
var DVTZ = TZ;
function dvSS_(){ var ss = SpreadsheetApp.openById(BRANCHES[BRANCH].sheet); DVTZ = ss.getSpreadsheetTimeZone() || TZ; return ss; }
function dvCell_(ymd, hm){ var p = ymd.split('-'); return Number(p[1]) + '/' + Number(p[2]) + '/' + p[0] + ' ' + (hm || '0:00') + ':00'; }   // ข้อความ M/d/yyyy H:mm:ss ชีตแปลงเป็นวันเวลาตามเขตของชีต
function dvNorm_(s){ return String(s || '').replace(/\s+/g, '').replace(/^(คุณ|นางสาว|นาง|นาย|น\.ส\.)/, ''); }
function dvSame_(a, b){ a = dvNorm_(a); b = dvNorm_(b); if (!a || !b) return false; if (a === b) return true;
  var lo = a.length < b.length ? a : b, hi = a.length < b.length ? b : a; return lo.length >= 4 && hi.slice(-lo.length) === lo; }   // ยศ/คำนำหน้าอื่น เช่น พ.ต.อ.
function dvDate_(v, tz){   // ค่าในชีต → Date (รองรับ Date และข้อความ M/d/yyyy H:mm:ss)
  if (v instanceof Date) return isNaN(v) ? null : v;
  var m = String(v || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (!m) return null; try{ return Utilities.parseDate(m[1] + '/' + m[2] + '/' + m[3] + ' ' + (m[4] || '0') + ':' + (m[5] || '00') + ':' + (m[6] || '00'), tz || DVTZ, 'M/d/yyyy H:mm:ss'); }catch(e){ return null; }
}
function dvYmd_(d){ return d ? Utilities.formatDate(d, DVTZ, 'yyyy-MM-dd') : ''; }
function dvHm_(d){ if (!d) return ''; var t = Utilities.formatDate(d, DVTZ, 'HH:mm'); return t === '00:00' ? '' : t; }
function dvAddDay_(ymd, n){ var p = ymd.split('-'); var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]) + n); return Utilities.formatDate(d, TZ, 'yyyy-MM-dd'); }
function dvNum_(v){ if (v === '' || v == null) return null; var n = Number(String(v).replace(/[^\d.\-]/g, '')); return isNaN(n) || String(v).trim() === '-' ? null : n; }
function dvHead_(sh){ return sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function(x){ return String(x).trim(); }); }
function dvIdx_(h, names){ for (var i = 0; i < names.length; i++){ var j = h.indexOf(names[i]); if (j >= 0) return j; }
  for (var k = 0; k < names.length; k++) for (var c = 0; c < h.length; c++) if (h[c].indexOf(names[k]) >= 0) return c; return -1; }
/* อ่านจากท้ายตาราง ทีละ DV_TAIL แถว จนเจอก้อนที่ไม่มีแถวใหม่กว่า cut (แถวเพิ่มต่อท้ายตามเวลา) */
function dvTail_(sh, dateCol, cutMs, maxRows){
  var last = sh.getLastRow(), lc = sh.getLastColumn(), rows = [], end = last;
  while (end >= 2 && rows.length < (maxRows || 20000)){
    var start = Math.max(2, end - DV_TAIL + 1), v = sh.getRange(start, 1, end - start + 1, lc).getValues(), hit = false;
    for (var i = 0; i < v.length; i++){ v[i]._row = start + i; var d = dvDate_(v[i][dateCol]); if (d && d.getTime() >= cutMs) hit = true; }
    rows = v.concat(rows);
    if (!hit) break;
    end = start - 1;
  }
  return rows;
}
function dvSheet_(){ var sh = dvSS_().getSheetByName(DV_TAB); if (!sh) throw new Error('ไม่พบแท็บ ' + DV_TAB + ' ในชีตสาขา'); return sh; }
function dvApptCols_(h){ return {id:dvIdx_(h, ['Log ID']), name:dvIdx_(h, ['Name']), det:dvIdx_(h, ['รายละเอียด']), at:dvIdx_(h, ['วันเวลาหมอนัด']), back:dvIdx_(h, ['วันเวลาที่กลับ'])}; }
function dvApptOut_(r, c){
  var at = dvDate_(r[c.at]), back = c.back >= 0 ? dvDate_(r[c.back]) : null, det = String(r[c.det] || '');
  return {id:String(r[c.id] || ''), name:String(r[c.name] || ''), detail:det, date:dvYmd_(at), time:dvHm_(at),
    back: back && at && back.getTime() !== at.getTime() ? Utilities.formatDate(back, DVTZ, 'yyyy-MM-dd HH:mm') : '', bot: det.indexOf('🤖') === 0};
}

/* ---------- นัดหมอ ---------- */
function dvAppts_(req){
  var back = Math.max(0, Math.min(60, req.back == null || req.back === '' ? 1 : Number(req.back) || 0)), ahead = Math.max(1, Math.min(365, Number(req.ahead) || 60));
  var today = today_(), lo = dvAddDay_(today, -back), hi = dvAddDay_(today, ahead);
  var sh = dvSheet_(), h = dvHead_(sh), c = dvApptCols_(h);
  if (c.id < 0 || c.name < 0 || c.at < 0) throw new Error('หัวคอลัมน์ ' + DV_TAB + ' ไม่ตรง');
  /* นัดใหม่อาจถูกเพิ่มทีหลังแต่วันนัดเก่ากว่า: อ่านย้อน 1500 แถวล่าสุดอย่างน้อยหนึ่งก้อนเสมอ (พอสำหรับหลายเดือน) */
  var lim = new Date(); lim.setDate(lim.getDate() - back - 120);
  var rows = dvTail_(sh, c.at, lim.getTime(), 6000), out = [];
  rows.forEach(function(r){ var a = dvApptOut_(r, c); if (a.id && a.name && a.date && a.date >= lo && a.date <= hi) out.push(a); });
  out.sort(function(x, y){ return (x.date + (x.time || '99')).localeCompare(y.date + (y.time || '99')) || x.name.localeCompare(y.name); });
  return {ok:true, today:today, items:out, branchTh:BRANCHES[BRANCH].th};
}
function dvPeople_(){
  var c = CacheService.getScriptCache(), k = 'dvp:' + BRANCH, hit = c.get(k);
  if (hit) try{ return JSON.parse(hit); }catch(e){}
  var sh = dvSS_().getSheetByName('Customer_Profile'), v = sh.getDataRange().getValues(), h = v[0].map(function(x){ return String(x).trim(); });
  var iN = dvIdx_(h, ['ชื่อคนไข้']), iA = dvIdx_(h, ['Active/Not']), iR = dvIdx_(h, ['เลขห้อง']), out = [];
  for (var i = 1; i < v.length; i++){ var n = String(v[i][iN] || '').trim(); if (n && String(v[i][iA]).trim() === 'Active') out.push({name:n, room:String(v[i][iR] || '')}); }
  out.sort(function(a, b){ return a.name.localeCompare(b.name, 'th'); });
  try{ c.put(k, JSON.stringify(out), 300); }catch(e){}
  return out;
}
function dvWho_(u){ return String(u.StaffName || u.StaffID || 'เว็บ'); }
function dvSave_(u, req){
  var name = String(req.name || '').trim(), det = String(req.detail || '').trim().slice(0, 1500), ymd = String(req.date || ''), tm = String(req.time || '');
  if (!name) throw new Error('เลือกผู้รับบริการก่อน');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) throw new Error('ใส่วันที่นัด');
  if (tm && !/^\d{1,2}:\d{2}$/.test(tm)) throw new Error('เวลาไม่ถูกต้อง');
  if (!req.id && !dvPeople_().some(function(p){ return p.name === name; })) throw new Error('ไม่พบชื่อนี้ในรายชื่อผู้รับบริการของสาขา');
  var at = dvCell_(ymd, tm);
  var bk = null; if (req.back){ var mb = String(req.back).match(/^(\d{4}-\d{2}-\d{2})[ T](\d{1,2}:\d{2})$/); if (!mb) throw new Error('เวลากลับไม่ถูกต้อง'); bk = dvCell_(mb[1], mb[2]); }
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    var sh = dvSheet_(), h = dvHead_(sh), c = dvApptCols_(h);
    if (req.id){
      var row = dvFind_(sh, c, String(req.id)); if (!row) throw new Error('ไม่พบนัดนี้ (อาจถูกลบแล้ว)');
      sh.getRange(row, c.det + 1).setValue(det);
      sh.getRange(row, c.at + 1).setValue(at);
      if (c.back >= 0) sh.getRange(row, c.back + 1).setValue(bk || at);
      return {ok:true, id:String(req.id)};
    }
    var id = Utilities.getUuid().replace(/-/g, '').slice(0, 8), arr = h.map(function(){ return ''; });
    arr[c.id] = id; arr[c.name] = name; arr[c.det] = det; arr[c.at] = at; if (c.back >= 0) arr[c.back] = bk || at;
    sh.appendRow(arr);
    console.log('doctor save ' + BRANCH + ' ' + id + ' by ' + dvWho_(u));
    return {ok:true, id:id};
  } finally { lock.releaseLock(); }
}
function dvFind_(sh, c, id){
  var last = sh.getLastRow(); if (last < 2) return 0;
  var f = sh.getRange(2, c.id + 1, last - 1, 1).createTextFinder(id).matchEntireCell(true).findNext();
  return f ? f.getRow() : 0;
}
function dvDel_(u, req){
  var id = String(req.id || ''); if (!id) throw new Error('ไม่มีรหัสนัด');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    var ss = dvSS_(), sh = dvSheet_(), h = dvHead_(sh), c = dvApptCols_(h), row = dvFind_(sh, c, id);
    if (!row) throw new Error('ไม่พบนัดนี้ (อาจถูกลบแล้ว)');
    var vals = sh.getRange(row, 1, 1, h.length).getValues()[0];
    var bin = ss.getSheetByName(DV_DEL_TAB); if (!bin){ bin = ss.insertSheet(DV_DEL_TAB); bin.appendRow(h.concat(['ลบโดย', 'ลบเมื่อ'])); }
    bin.appendRow(vals.concat([dvWho_(u) + ' (เว็บ)', new Date()]));
    sh.deleteRow(row);
    return {ok:true};
  } finally { lock.releaseLock(); }
}

/* ---------- ใบสรุปไปพบแพทย์ ---------- */
var DV_LIM = {sys:[90, 160], dia:[50, 90], pr:[60, 100], rr:[12, 24], o2:[95, 101], t:[35.5, 37.5], dtx:[70, 250]};
function dvSum_(req){
  var name = String(req.name || '').trim(); if (!name) throw new Error('เลือกผู้รับบริการก่อน');
  var days = Math.max(7, Math.min(90, Number(req.days) || 30)), today = today_(), from = dvAddDay_(today, -(days - 1));
  var ss = dvSS_();

  // ประวัติจาก Customer_Profile
  var pv = ss.getSheetByName('Customer_Profile').getDataRange().getValues(), ph = pv[0].map(function(x){ return String(x).trim(); }), prof = null;
  var iN = dvIdx_(ph, ['ชื่อคนไข้']);
  for (var i = pv.length - 1; i >= 1; i--) if (String(pv[i][iN]).trim() === name){ prof = pv[i]; break; }
  if (!prof) for (var j = pv.length - 1; j >= 1; j--) if (dvSame_(pv[j][iN], name)){ prof = pv[j]; break; }
  if (!prof) throw new Error('ไม่พบ ' + name + ' ใน Customer_Profile ของสาขานี้');
  var P = function(names){ var k = dvIdx_(ph, names); var x = k >= 0 ? prof[k] : ''; return x instanceof Date ? dvYmd_(x) : String(x == null ? '' : x).trim(); };
  var person = {name:String(prof[iN]).trim(), room:P(['เลขห้อง']), age:P(['อายุ']), birth:P(['วันเกิด']), admit:P(['วันที่เข้าพัก']), weight:P(['น้ำหนัก(kg.)', 'น้ำหนัก']), height:P(['ส่วนสูง(cm.)', 'ส่วนสูง']),
    disease:P(['โรคประจำตัว']), allergy:P(['ยาที่แพ้']), level:P(['ระดับการรักษา']), hosp:P(['โรงพยาบาลประจำ/HN']), relative:P(['ญาติผู้ติดต่อ']), phone:P(['Phone']),
    food:P(['ประเภทอาหาร']), caution:P(['ข้อควรระวัง']), first:P(['อาการคนไข้แรกรับ']), mind:P(['สถานภาพจิตใจ']), body:P(['สถานภาพร่างกาย'])};

  // ยา + ADL + แพ้ยา (ระบบยา)
  var res = tableC_('Residents').rows.filter(function(r){ return r.Branch === BRANCH && String(r.Active).toUpperCase() === 'TRUE' && dvSame_(r.Name, person.name); })[0];
  var meds = [], adl = null, intake = null;
  if (res){
    try{ meds = rxMeds_({residentId:res.ResidentID}).meds.map(function(m){ return {name:m.name, dose:m.dose, type:m.type, unit:m.unit}; }); }catch(e){}
    var a = table_('ADL_Assessments').rows.filter(function(r){ return r.ResidentID === res.ResidentID; });
    a.sort(function(x, y){ return (dvDate_(x.AssessDate, TZ) || 0) - (dvDate_(y.AssessDate, TZ) || 0); });
    if (a.length){ var l = a[a.length - 1]; adl = {date:Utilities.formatDate(dvDate_(l.AssessDate, TZ) || new Date(0), TZ, 'yyyy-MM-dd'), score:l.TotalScore, group:String(l.ADLGroup || ''), by:String(l.AssessedBy || '')}; }
    var it = table_('Intake').rows.filter(function(r){ return r.ResidentID === res.ResidentID; })[0];
    if (it) intake = {allergy:String(it['ยาที่แพ้'] || ''), noAllergy:String(it['ไม่มีประวัติแพ้ยา']).toUpperCase() === 'TRUE', food:String(it['อาหารที่แพ้'] || ''), disease:[it['โรคประจำตัว'], it['โรคอื่นๆ']].filter(String).join(', '), surgery:String(it['ประวัติผ่าตัด'] || ''), level:String(it['ระดับการรักษา'] || ''), devices:String(it['อุปกรณ์ช่วย'] || '')};
  }

  // สัญญาณชีพ (Vitals_Log)
  var vs = ss.getSheetByName('Vitals_Log'), vt = {rows:[], days:{}, stats:{}, flags:[], from:from, to:today, n:0};
  if (vs){
    var vh = dvHead_(vs), V = {t:dvIdx_(vh, ['เวลาวัด']), n:dvIdx_(vh, ['ชื่อคนไข้']), sys:dvIdx_(vh, ['ความดันบน']), dia:dvIdx_(vh, ['ความดันล่าง']), pr:dvIdx_(vh, ['ชีพจร']), rr:dvIdx_(vh, ['หายใจ']),
      o2:dvIdx_(vh, ['ออกซิเจน']), tp:dvIdx_(vh, ['อุณหภูมิ']), dtx:dvIdx_(vh, ['น้ำตาล DTX', 'DTX']), by:dvIdx_(vh, ['ผู้วัด']), note:dvIdx_(vh, ['หมายเหตุ']), win:dvIdx_(vh, ['น้ำเข้า (ml)', 'น้ำเข้า']), wout:dvIdx_(vh, ['น้ำออก (ml)', 'น้ำออก'])};
    var p0 = from.split('-'), cut = new Date(Number(p0[0]), Number(p0[1]) - 1, Number(p0[2])).getTime();
    var nm = person.name;
    dvTail_(vs, V.t, cut, 20000).forEach(function(r){
      var d = dvDate_(r[V.t]); if (!d || dvYmd_(d) < from) return;
      if (String(r[V.n]).trim() !== nm && !dvSame_(r[V.n], nm)) return;
      var g = function(k){ return V[k] >= 0 ? dvNum_(r[V[k]]) : null; };
      var x = {at:Utilities.formatDate(d, DVTZ, 'yyyy-MM-dd HH:mm'), sys:g('sys'), dia:g('dia'), pr:g('pr'), rr:g('rr'), o2:g('o2'), t:g('tp'), dtx:g('dtx'), win:g('win'), wout:g('wout'),
        by:V.by >= 0 ? String(r[V.by] || '') : '', note:V.note >= 0 ? String(r[V.note] || '').slice(0, 200) : ''};
      if (x.o2 != null && x.o2 > 100) x.o2 = null; if (x.t != null && (x.t < 30 || x.t > 43)) x.t = null;
      vt.rows.push(x);
    });
    vt.rows.sort(function(a, b){ return a.at.localeCompare(b.at); });
    vt.n = vt.rows.length;
    ['sys', 'dia', 'pr', 'rr', 'o2', 't', 'dtx'].forEach(function(k){
      var a = vt.rows.map(function(x){ return x[k]; }).filter(function(v){ return v != null && v > 0; });
      if (!a.length) return;
      var lim = DV_LIM[k], lo = a.filter(function(v){ return v < lim[0]; }), hi = a.filter(function(v){ return v >= lim[1]; });
      vt.stats[k] = {n:a.length, avg:Math.round(a.reduce(function(s, v){ return s + v; }, 0) / a.length * 10) / 10, min:Math.min.apply(null, a), max:Math.max.apply(null, a), lo:lo.length, hi:hi.length, last:a[a.length - 1]};
    });
    vt.rows.forEach(function(x){ var d = x.at.slice(0, 10); var o = vt.days[d] = vt.days[d] || {n:0, win:0, wout:0, io:0};
      o.n++; if (x.win != null || x.wout != null){ o.io++; o.win += x.win || 0; o.wout += x.wout || 0; } });
    var missing = 0; for (var dd = from; dd <= today; dd = dvAddDay_(dd, 1)) if (!vt.days[dd]) missing++;
    vt.missing = missing;
    if (vt.rows.length > 400) vt.rows = vt.rows.slice(-400);
  }

  // นัดที่จะถึง + นัดที่ผ่านมา 30 วัน ของคนนี้
  var appts = [];
  try{ var sh = dvSheet_(), c = dvApptCols_(dvHead_(sh)), lim2 = new Date(); lim2.setDate(lim2.getDate() - 150);
    dvTail_(sh, c.at, lim2.getTime(), 6000).forEach(function(r){ if (!dvSame_(r[c.name], person.name)) return; var a = dvApptOut_(r, c); if (a.date && a.date >= dvAddDay_(today, -30)) appts.push(a); });
    appts.sort(function(x, y){ return (x.date + x.time).localeCompare(y.date + y.time); }); }catch(e){}

  return {ok:true, branchTh:BRANCHES[BRANCH].th, today:today, days:days, person:person, resident:res ? {id:res.ResidentID, room:String(res.Room || '')} : null,
    meds:meds, adl:adl, intake:intake, vitals:vt, appts:appts, limits:DV_LIM, printedAt:Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm')};
}

/* ---------- สัญญาณชีพผิดปกติ (หน้าแรก "ต้องทำวันนี้") ----------
   เกณฑ์เตือนหน้าแรกเข้มกว่าเกณฑ์ในใบสรุป เพื่อไม่ให้เตือนคนที่ค่าต่ำ/สูงประจำตัวทุกวัน */
var DV_ALERT = {sys:[90, 180], dia:[0, 110], pr:[50, 120], rr:[0, 25], o2:[92, 999], t:[0, 37.5], dtx:[70, 300]};
var DV_ALERT_TH = {sys:'ความดันบน', dia:'ความดันล่าง', pr:'ชีพจร', rr:'หายใจ', o2:'ออกซิเจน', t:'ไข้', dtx:'น้ำตาล'};
function dvVitals_(req){
  var hours = Math.max(6, Math.min(72, Number(req.hours) || 24)), ss = dvSS_(), vs = ss.getSheetByName('Vitals_Log');
  if (!vs) return {ok:true, items:[], hours:hours};
  var vh = dvHead_(vs), V = {t:dvIdx_(vh, ['เวลาวัด']), n:dvIdx_(vh, ['ชื่อคนไข้']), sys:dvIdx_(vh, ['ความดันบน']), dia:dvIdx_(vh, ['ความดันล่าง']), pr:dvIdx_(vh, ['ชีพจร']), rr:dvIdx_(vh, ['หายใจ']),
    o2:dvIdx_(vh, ['ออกซิเจน']), tp:dvIdx_(vh, ['อุณหภูมิ']), dtx:dvIdx_(vh, ['น้ำตาล DTX', 'DTX']), by:dvIdx_(vh, ['ผู้วัด'])};
  var cut = Date.now() - hours * 3600e3, act = {}; dvPeople_().forEach(function(p){ act[p.name] = 1; });
  var by = {};
  dvTail_(vs, V.t, cut - 86400e3, 4000).forEach(function(r){
    var d = dvDate_(r[V.t]), nm = String(r[V.n] || '').trim(); if (!d || !nm || !act[nm]) return;
    var at = Utilities.formatDate(d, DVTZ, 'yyyy-MM-dd HH:mm'), real = Utilities.parseDate(at, TZ, 'yyyy-MM-dd HH:mm').getTime();   // เวลาในเซลล์ = เวลาไทย
    if (real < cut) return;
    var g = function(k){ return V[k] >= 0 ? dvNum_(r[V[k]]) : null; }, x = {sys:g('sys'), dia:g('dia'), pr:g('pr'), rr:g('rr'), o2:g('o2'), t:g('tp'), dtx:g('dtx')}, fl = [];
    if (x.o2 != null && x.o2 > 100) x.o2 = null; if (x.t != null && (x.t < 30 || x.t > 43)) x.t = null;
    Object.keys(DV_ALERT).forEach(function(k){ var v = x[k], L = DV_ALERT[k]; if (v == null || v <= 0) return; if (v < L[0]) fl.push(DV_ALERT_TH[k] + ' ' + v + ' ต่ำ'); else if (v >= L[1]) fl.push(DV_ALERT_TH[k] + ' ' + v + (k === 't' ? '' : ' สูง')); });
    if (!fl.length) return;
    var o = by[nm] = by[nm] || {name:nm, n:0, last:'', flags:[], bp:''};
    o.n++; if (at > o.last){ o.last = at; o.flags = fl; o.bp = x.sys && x.dia ? x.sys + '/' + x.dia : ''; o.by = V.by >= 0 ? String(r[V.by] || '') : ''; }
  });
  var items = Object.keys(by).map(function(k){ return by[k]; }).sort(function(a, b){ return b.last.localeCompare(a.last); });
  return {ok:true, items:items, hours:hours, limits:DV_ALERT};
}
