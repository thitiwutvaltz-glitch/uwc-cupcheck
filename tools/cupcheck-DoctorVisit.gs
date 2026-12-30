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
  if (op === 'notrec') return nrAll_(req);   // 16/12/69 เตือน "ยังไม่ได้บันทึก" อยู่ในไฟล์ NotRecorded.gs
  if (op === 'assess') return assess_(u, req);   // 17/12/69 แบบประเมินมาตรฐาน อยู่ในไฟล์ Assess.gs
  if (op === 'elog') return elog_(u, req);   // 17/12/69 ประวัติการแก้ไข (แอดมิน) อยู่ในไฟล์ EditLog.gs
  if (op === 'diet') return diet_(u, req);   // 22/12/69 🍽️ อาหารและข้อห้าม อยู่ในไฟล์ Diet.gs
  if (op === 'pfile') return pfile_(u, req);   // 22/12/69 📋 แฟ้มฉบับเต็ม อยู่ในไฟล์ PFile.gs
  if (op === 'admhist') return admHist_(u, req);   // 29/12/69 📋 ประวัติแรกรับ อยู่ในไฟล์ AdmHist.gs
  if (op === 'supreq') return supreq_(u, req);   // 18/12/69 📦 ขอเบิกของสาขา (พยาบาล) อยู่ในไฟล์ SupplyReq.gs
  if (op === 'daily') return dcDaily_(req);   // 19/12/69 แฟ้มรายคน บันทึกประจำวัน + กราฟ (ดูอย่างเดียว) อยู่ในไฟล์ DailyCare.gs
  if (op === 'care') return dcCare_(req);
  if (op === 'shiftok') return dcShiftOk_(req);   // 19/12/69 งานในเวร + ส่งเวรอัตโนมัติ + เหตุการณ์ผิดปกติ (ดูอย่างเดียว) อยู่ในไฟล์ DailyCare.gs
  if (op === 'weight') return weight_(u, req);   // 23/12/69 ⚖️ น้ำหนัก อยู่ในไฟล์ Weight.gs
  if (op === 'decline') return decline_(u, req);   // 23/12/69 📈 เริ่มต่างจากปกติ อยู่ในไฟล์ Decline.gs
  if (op === 'shiftai') return shiftAi_(u, req);   // 24/12/69 🔁 สรุปส่งเวรโดย AI (ดูอย่างเดียว) อยู่ในไฟล์ ShiftAi.gs
  if (op === 'bowel') return bowel_(req);   // 23/12/69 🚽 ขับถ่าย (ดูอย่างเดียว) อยู่ในไฟล์ Bowel.gs
  if (op === 'lowfam') return lf_(u, req);   // 23/12/69 💊 แจ้งยาใกล้หมดให้ญาติ อยู่ในไฟล์ LowFam.gs
  return {ok:false, error:'ไม่รู้จักคำสั่ง ' + op};
}

/* ---------- helpers ---------- */
/* ชีตสาขาตั้งเขตเวลาไม่ใช่กรุงเทพ (เวลาในเซลล์คือเวลาไทยตามที่เห็น) → อ่าน/เขียนวันเวลาตามเขตเวลาของชีตนั้นเสมอ (16/12/69) */
var DVTZ = TZ;
function dvSS_(){ if (SB_ && SB_.b === BRANCH){ DVTZ = SB_.tz; return SB_.ss; } var ss = SpreadsheetApp.openById(BRANCHES[BRANCH].sheet); DVTZ = ss.getSpreadsheetTimeZone() || TZ; return ss; }
function dvCell_(ymd, hm){ var p = ymd.split('-'); return Number(p[1]) + '/' + Number(p[2]) + '/' + p[0] + ' ' + (hm || '0:00') + ':00'; }   // ข้อความ M/d/yyyy H:mm:ss ชีตแปลงเป็นวันเวลาตามเขตของชีต
function dvNorm_(s){ return String(s || '').replace(/\s+/g, '').replace(/^(คุณ|นางสาว|นาง|นาย|น\.ส\.)/, ''); }
function dvKey_(s){ return uwcId_(BRANCH, s) || dvNorm_(s); }   // 24/12/69 คีย์รายคน: รหัส UWC ถ้ารู้ ไม่รู้ใช้ชื่อแบบเดิม (UwcId.gs)
function dvSame_(a, b){ var same = uidSame_(BRANCH, a, b); if (same !== null) return same;   // 24/12/69 เทียบด้วยรหัสก่อน
  a = dvNorm_(a); b = dvNorm_(b); if (!a || !b) return false; if (a === b) return true;
  var lo = a.length < b.length ? a : b, hi = a.length < b.length ? b : a; return lo.length >= 4 && hi.slice(-lo.length) === lo; }   // ยศ/คำนำหน้าอื่น เช่น พ.ต.อ.
function dvDate_(v, tz){   // ค่าในชีต → Date (รองรับ Date และข้อความ M/d/yyyy H:mm:ss)
  if (v instanceof Date) return isNaN(v) ? null : v;
  var m = String(v || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (!m) return null; try{ return Utilities.parseDate(m[1] + '/' + m[2] + '/' + m[3] + ' ' + (m[4] || '0') + ':' + (m[5] || '00') + ':' + (m[6] || '00'), tz || DVTZ, 'M/d/yyyy H:mm:ss'); }catch(e){ return null; }
}
/* 29/12/69 เช็กเว็บเช้าช้า: Utilities.formatDate ถูกเรียกหลายหมื่นครั้งต่อคำขอ → จำผลต่อช่วง 15 นาที (เขตเวลาทุกที่ห่างกันเป็นเท่าของ 15 นาที ผลจึงเท่าเดิม) */
var DV_FM = {};
function dvAt_(d){ var ms = d.getTime(), q = Math.floor(ms / 900e3), k = DVTZ + '|' + q, b = DV_FM[k] || (DV_FM[k] = Utilities.formatDate(new Date(q * 900e3), DVTZ, 'yyyy-MM-dd HH:mm'));
  var m = Number(b.slice(14, 16)) + Math.floor((ms - q * 900e3) / 60e3); return b.slice(0, 14) + (m < 10 ? '0' : '') + m; }
function dvYmd_(d){ return d ? dvAt_(d).slice(0, 10) : ''; }
function dvHm_(d){ if (!d) return ''; var t = Utilities.formatDate(d, DVTZ, 'HH:mm'); return t === '00:00' ? '' : t; }
function dvAddDay_(ymd, n){ var p = ymd.split('-'); var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]) + n); return Utilities.formatDate(d, TZ, 'yyyy-MM-dd'); }
function dvNum_(v){ if (v === '' || v == null) return null; var n = Number(String(v).replace(/[^\d.\-]/g, '')); return isNaN(n) || String(v).trim() === '-' ? null : n; }
/* ---------- อ่านหลายแท็บพร้อมกันผ่าน Sheets API (29/12/69 Note: "เปิด แล้วแก้ต่อ" · งานในเวรเปิดครั้งแรก 14 วิ เพราะอ่านทีละแท็บ) ----------
   sbLoad_ อ่านท้ายแท็บที่ต้องใช้ทั้งหมดในคำขอเดียวต่อไฟล์ แล้ว dvSS_() คืน "ชีตจำลอง" ที่ตอบ getRange/getLastRow จากที่อ่านไว้
   ช่วงที่ไม่ได้อ่านไว้ หรือ API ผิดพลาด = อ่านจากชีตจริงแบบเดิม · ใช้กับหน้าที่อ่านอย่างเดียวเท่านั้น ต้องล้าง SB_ เมื่อจบ */
var SB_ = null, SB_DATE = /เวลา|วันที่|ล่าสุด|date/i;
var SB_NR = {Patient_Out:3000, Med_Log:700, Meal_Log:700, Turning_Log:700}, SB_CARE = {Customer_Profile:1e6, Shift_Checkin:300, Hygiene_Checklist:300, Handover_Round:3000, Patient_Out:3000};
function sbOff_(){ SB_ = null; }
function sbTime_(serial, tz, memo){   // เลขวันของชีต (เวลาตามเขตเวลาของชีต) → Date
  var wall = Math.round((serial - 25569) * 864e5);
  var z15 = function(ms){ var q = Math.floor(ms / 900e3), k = 'q' + q; if (!(k in memo)){ var z = Utilities.formatDate(new Date(q * 900e3), tz, 'Z'); memo[k] = (z.charAt(0) === '-' ? -1 : 1) * (Number(z.slice(1, 3)) * 60 + Number(z.slice(3, 5))) * 60e3; } return memo[k]; };
  var off = function(ms){ var w = Math.floor(ms / 6048e5); if (!(w in memo)){ var x = z15(w * 6048e5), y = z15((w + 1) * 6048e5); memo[w] = x === y ? x : null; } return memo[w] === null ? z15(ms) : memo[w]; };   // ทั้งสัปดาห์เวลาต่างเท่ากัน = ใช้ค่าเดียว
  return new Date(wall - off(wall - off(wall)));
}
function sbSheet_(real, head, rows, start, tz, memo){
  var w = rows.reduce(function(m, r){ return Math.max(m, r.length); }, head.length), last = start + rows.length - 1, isD = head.map(function(x){ return SB_DATE.test(String(x)); });
  var fix = function(r){ var o = []; for (var c = 0; c < w; c++){ var v = r[c]; o.push(v == null ? '' : typeof v === 'number' && isD[c] && v > 20000 && v < 100000 ? sbTime_(v, tz, memo) : v); } return o; };
  head = head.concat(); while (head.length < w) head.push('');
  var cut = function(v, c, n){ return v.map(function(r){ var o = r.slice(c - 1, c - 1 + n); while (o.length < n) o.push(''); return o; }); }, done = {};
  var row = function(i){ return (done[i] || (done[i] = fix(rows[i - start]))); };
  return {getLastRow:function(){ return last; }, getLastColumn:function(){ return w; },
    getRange:function(r, c, nr, nc){
      if (r === 1 && nr === 1) return {getValues:function(){ return cut([head], c, nc); }};
      if (r < start || r + nr - 1 > last) return real().getRange(r, c, nr, nc);
      return {getValues:function(){ var v = []; for (var i = r; i < r + nr; i++) v.push(row(i)); return cut(v, c, nc); }};
    },
    getDataRange:function(){ if (start > 2) return real().getDataRange(); return {getValues:function(){ var v = [head.concat()]; for (var i = 2; i <= last; i++) v.push(row(i).concat()); return v; }}; }};
}
/* tabs = {แท็บ: จำนวนแถวท้ายที่ต้องใช้} ของชีตสาขา · cups = จำนวนแถวท้ายของ Med_Cup (0 = ไม่อ่าน) */
function sbLoad_(tabs, cups){
  SB_ = null; var P = PropertiesService.getScriptProperties(), pk = 'sbn:' + BRANCH, H = null;
  try{
    H = JSON.parse(P.getProperty(pk) || 'null') || {n:{}}; var before = JSON.stringify(H), id = BRANCHES[BRANCH].sheet, book = null, med = null;
    var open = function(){ return book || (book = SpreadsheetApp.openById(id)); }, openMed = function(){ return med || (med = ss_()); };
    if (!H.tz) H.tz = open().getSpreadsheetTimeZone() || TZ;
    if (cups && !H.med){ H.med = openMed().getId(); H.mtz = openMed().getSpreadsheetTimeZone() || TZ; }
    var names = Object.keys(tabs).filter(function(t){ if (!(t in H.n)){ var s = open().getSheetByName(t); H.n[t] = s ? s.getLastRow() : -1; } return H.n[t] >= 1; });
    if (cups && !('Med_Cup' in H.n)) H.n.Med_Cup = openMed().getSheetByName('Med_Cup').getLastRow();
    var from = function(t, need){ return Math.max(2, H.n[t] - need + 1); }, q = function(t, a){ return "'" + t + "'!" + a; };
    var url = function(sid, list){ return {url:'https://sheets.googleapis.com/v4/spreadsheets/' + sid + '/values:batchGet?majorDimension=ROWS&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER&fields=valueRanges(values)&' +
      list.map(function(r){ return 'ranges=' + encodeURIComponent(r); }).join('&'), headers:{Authorization:'Bearer ' + ScriptApp.getOAuthToken()}, muteHttpExceptions:true}; };
    var ask = [], list = []; names.forEach(function(t){ list.push(q(t, '1:1'), q(t, 'A' + from(t, tabs[t]) + ':ZZ')); });
    ask.push(url(id, list)); if (cups) ask.push(url(H.med, [q('Med_Cup', '1:1'), q('Med_Cup', 'A' + from('Med_Cup', cups) + ':ZZ')]));
    var J = UrlFetchApp.fetchAll(ask).map(function(r){ if (r.getResponseCode() !== 200) throw new Error('Sheets API ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 160)); return JSON.parse(r.getContentText()).valueRanges; });
    var memo = {}, mm = {}, S = {}, mk = function(vr, i, t, need, tz, m, bk){ var h = ((vr[i] || {}).values || [[]])[0].map(function(x){ return x == null ? '' : x; }), rows = (vr[i + 1] || {}).values || [], st = from(t, need);
      if (!h.length || (!rows.length && st > 2)) { delete H.n[t]; return null; }   // แถวถูกลบไปมาก → รอบนี้อ่านแบบเดิม
      var last = st + rows.length - 1; if (Math.abs(last - H.n[t]) > 200) H.n[t] = last;
      return sbSheet_(function(){ return bk().getSheetByName(t); }, h, rows, st, tz, m); };
    names.forEach(function(t, i){ S[t] = mk(J[0], i * 2, t, tabs[t], H.tz, memo, open); });
    var cup = cups ? mk(J[1], 0, 'Med_Cup', cups, H.mtz, mm, openMed) : null;
    SB_ = {b:BRANCH, tz:H.tz, cup:cup, ss:{getSpreadsheetTimeZone:function(){ return H.tz; }, getSheetByName:function(t){ return S[t] || open().getSheetByName(t); }}};
    if (JSON.stringify(H) !== before) P.setProperty(pk, JSON.stringify(H));
    return 1;
  }catch(e){ SB_ = null; console.error('sbLoad ' + (e && e.message || e)); try{ P.deleteProperty(pk); }catch(x){} return 0; }
}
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
/* ---------- แคชต่อสาขา (16/12/69 Note: ใบสรุปเปิดช้า ~10 วิ) ----------
   เก็บข้อมูลย่อของทั้งสาขาไว้ใน CacheService 10 นาที แบ่งเป็นก้อนละ 30,000 ตัวอักษร: สัญญาณชีพ 61 วัน · ประวัติ (Customer_Profile) · นัดหมอ
   หน้าแรกเรียกเตือนสัญญาณชีพทุกครั้งที่เปิด → แคชสัญญาณชีพอุ่นไว้ให้ใบสรุปเปิดเร็ว */
var DV_TTL = 1500;   // 16/12/69 ตัวจับเวลา dvWarm เตรียมใหม่ทุก 10 นาที (ข้อมูลเก่าสุด ~10 นาที) · เก็บ 25 นาทีเผื่อรอบช้า
function dvCGet_(k){ try{ var c = CacheService.getScriptCache(), n = Number(c.get(k + ':n') || 0); if (!n) return null; var keys = []; for (var i = 0; i < n; i++) keys.push(k + ':' + i);
  var got = c.getAll(keys); if (!keys.every(function(x){ return got[x] != null; })) return null; return JSON.parse(keys.map(function(x){ return got[x]; }).join('')); }catch(e){ return null; } }
function dvCHas_(k){ try{ return !!CacheService.getScriptCache().get(k + ':n'); }catch(e){ return false; } }
function dvCPut_(k, o){ try{ var c = CacheService.getScriptCache(), str = JSON.stringify(o), size = 30000, n = Math.ceil(str.length / size), parts = {}; if (n > 150) return;   // ก้อนละ 30,000 ตัวอักษร (ไทย 3 ไบต์ ยังไม่เกิน 100KB)
  for (var i = 0; i < n; i++) parts[k + ':' + i] = str.substr(i * size, size); c.putAll(parts, DV_TTL); c.put(k + ':n', String(n), DV_TTL); }catch(e){} }
// ล้างชุดเต็ม = ล้างชุดสั้นของข้อมูลเดียวกันด้วย (29/12/69: dvn1 = สัญญาณชีพ 3 วัน · dcn2 = บันทึกประจำวัน 9 วัน)
function dvCDel_(k){ try{ var c = CacheService.getScriptCache(); c.remove(k + ':n');
  var m = k.match(/^(dvv2|dcl1):(.*)$/); if (m) c.remove((m[1] === 'dvv2' ? 'dvn1:' : 'dcn2:') + m[2] + ':n'); }catch(e){} }
/* สัญญาณชีพย่อทั้งสาขา 61 วัน: [เวลา 'yyyy-MM-dd HH:mm', ชื่อ, sys, dia, pr, rr, o2, t, dtx, น้ำเข้า, น้ำออก, ผู้วัด, หมายเหตุ] เรียงตามเวลา */
var DV_VK = ['at', 'name', 'sys', 'dia', 'pr', 'rr', 'o2', 't', 'dtx', 'win', 'wout', 'by', 'note'];
function dvVitalsAll_(){
  var k = 'dvv2:' + BRANCH, hit = dvCGet_(k); if (hit) return hit;
  var out = dvVitalsRead_(61); if (out.from) dvCPut_(k, out); return out;
}
/* 29/12/69 งานในเวร/ยังไม่ได้บันทึก ใช้แค่ 24 ชม. ล่าสุด: ไม่มีชุด 61 วันในแคช = อ่านแค่ 3 วัน */
function dvVitalsNear_(){
  var hit = dvCGet_('dvv2:' + BRANCH), k = 'dvn1:' + BRANCH; if (hit) return hit; hit = dvCGet_(k); if (hit) return hit;
  var out = dvVitalsRead_(3); if (out.from) dvCPutT_(k, out, 600); return out;
}
function dvVitalsRead_(days){
  var ss = dvSS_(), vs = ss.getSheetByName('Vitals_Log'); if (!vs) return {rows:[], from:''};
  var vh = dvHead_(vs), V = {t:dvIdx_(vh, ['เวลาวัด']), n:dvIdx_(vh, ['ชื่อคนไข้']), sys:dvIdx_(vh, ['ความดันบน']), dia:dvIdx_(vh, ['ความดันล่าง']), pr:dvIdx_(vh, ['ชีพจร']), rr:dvIdx_(vh, ['หายใจ']),
    o2:dvIdx_(vh, ['ออกซิเจน']), tp:dvIdx_(vh, ['อุณหภูมิ']), dtx:dvIdx_(vh, ['น้ำตาล DTX', 'DTX']), by:dvIdx_(vh, ['ผู้วัด']), note:dvIdx_(vh, ['หมายเหตุ']), win:dvIdx_(vh, ['น้ำเข้า (ml)', 'น้ำเข้า']), wout:dvIdx_(vh, ['น้ำออก (ml)', 'น้ำออก'])};
  var from = dvAddDay_(today_(), -(days - 1)), p0 = from.split('-'), cut = new Date(Number(p0[0]), Number(p0[1]) - 1, Number(p0[2])).getTime() - 86400e3, rows = [];
  (days > 10 ? dvTail_(vs, V.t, cut, 30000) : nrTail_(vs, V.t, cut, 500)).forEach(function(r){
    var d = dvDate_(r[V.t]); if (!d) return; var at = dvAt_(d); if (at.slice(0, 10) < from) return;
    var nm = String(r[V.n] || '').trim(); if (!nm) return;
    var g = function(key){ return V[key] >= 0 ? dvNum_(r[V[key]]) : null; }, o2 = g('o2'), t = g('tp');
    rows.push([at, nm, g('sys'), g('dia'), g('pr'), g('rr'), o2 != null && o2 > 100 ? null : o2, t != null && (t < 30 || t > 43) ? null : t, g('dtx'), g('win'), g('wout'),
      V.by >= 0 ? String(r[V.by] || '') : '', V.note >= 0 ? String(r[V.note] || '').slice(0, 160) : '']);
  });
  rows.sort(function(a, b){ return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });
  return {rows:rows, from:from};
}
function dvVRow_(a){ var o = {}; DV_VK.forEach(function(key, i){ o[key] = a[i]; }); return o; }
/* ---------- แพ้ยา / แพ้อาหาร (22/12/69) ----------
   รวมจากทุกที่ที่เคยบันทึก: ช่อง "ยาที่แพ้" ในแอปสาขา · ใบแรกรับในระบบยา · ข้อความแรกรับ
   ข้อความอิสระไม่ตีความเป็นชื่อยาเอง ส่งข้อความเดิมไปแสดงให้พยาบาลยืนยัน · ไม่มีข้อมูลเลย = none (ห้ามแสดงว่าไม่แพ้) */
var DV_ALG_SKIP = /^(-+|0|ใช้ข้อมูลระบบเก่า|N\/?A)$/i;
var DV_ALG_FOOD = /^(แพ้\s*)?(อาหาร|ปู|กุ้ง|หอย|ปลา|ไข่|นม|ถั่ว|แป้ง|เนื้อ|หมู|ไก่|เห็ด|ผลไม้|หน่อไม้)/;
/* แยกข้อความเป็น {pos:[ข้อความที่บอกว่าแพ้], deny:ปฏิเสธแพ้ยา, denyFood:ปฏิเสธแพ้อาหาร} */
function dvAlgText_(txt){
  var o = {pos:[], deny:false, denyFood:false};
  String(txt || '').split(/\n/).forEach(function(line){
    if (/NKDA|no known (drug )?allerg/i.test(line)){ o.deny = true; line = line.replace(/NKDA|no known (drug )?allerg\w*/ig, ''); }
    var rest = line.replace(/ไม่(ทราบ|แน่ใจ)\s*(ว่า|ประวัติ|การ)*\s*แพ้\s*(ยา|อาหาร)?/g, ' ')
      .replace(/(ปฏิเสธ|ไม่มี|ไม่เคย|ไม่)\s*(ประวัติ|การ|มี)*\s*แพ้\s*(ยา(\s*(\/|,|และ|หรือ)?\s*(แพ้)?\s*อาหาร(?!ทะเล))?|อาหาร(?!ทะเล)(\s*(\/|,|และ|หรือ)?\s*(แพ้)?\s*ยา)?)/g, function(m){
        if (m.indexOf('ยา') >= 0) o.deny = true; if (m.indexOf('อาหาร') >= 0) o.denyFood = true; return ' '; });
    var at = rest.search(/แพ้(?!ท้อง)|allerg/i); if (at < 0) return;
    var s = rest.slice(Math.max(0, at - 60)).replace(/\s+/g, ' ').replace(/^[\s\-*•]+|[\s\/,]+$/g, '').slice(0, 180);
    if (s && o.pos.indexOf(s) < 0) o.pos.push(s);
  });
  return o;
}
/* cols = [[ค่าช่องยาที่แพ้, ที่มา]] · texts = [[ผลจาก dvAlgText_, ที่มา]] */
function dvAlg_(cols, foods, texts, noAllergy){
  var out = {drug:[], food:[], notes:[], deny:'', denyFood:false, conflict:false};
  var add = function(arr, v, src){ if (!arr.some(function(x){ return x.v === v; })) arr.push({v:v, src:src}); };
  cols.forEach(function(c){ var v = String(c[0] || '').trim().replace(/\s*\n\s*/g, ' · '); if (!v || DV_ALG_SKIP.test(v)) return;
    if (/^(ปฏิเสธ|ไม่มี|ไม่แพ้|NKDA)/i.test(v) && !dvAlgText_(v).pos.length){ out.deny = out.deny || c[1]; return; }
    add(DV_ALG_FOOD.test(v) ? out.food : out.drug, v, c[1]); });
  foods.forEach(function(c){ var v = String(c[0] || '').trim().replace(/\s*\n\s*/g, ' · '); if (!v || DV_ALG_SKIP.test(v)) return;
    if (/^(ปฏิเสธ|ไม่มี|ไม่แพ้)/.test(v)){ out.denyFood = true; return; }
    if (/^(rash|ผื่น|คัน|บวม)/i.test(v) && out.drug.length){ out.drug[out.drug.length - 1].v += ' · ' + v; return; }   // อาการแพ้ยาที่ลงผิดช่อง
    add(out.food, v, c[1]); });
  var known = out.drug.concat(out.food).map(function(x){ return x.v.toLowerCase(); }).join(' ');
  texts.forEach(function(t){ if (!t[0]) return;
    if (t[0].deny) out.deny = out.deny || t[1]; if (t[0].denyFood) out.denyFood = true;
    t[0].pos.forEach(function(s){
      if (!/แพ้\s*ยา/.test(s) && DV_ALG_FOOD.test(s.slice(Math.max(0, s.indexOf('แพ้'))))){ if (!out.food.length) add(out.food, s, t[1]); return; }
      var w = s.toLowerCase().match(/[a-z][a-z0-9\-]{2,}/g) || [];
      if (w.length && w.every(function(x){ return known.indexOf(x) >= 0; })) return;   // มีในช่องแพ้ยาแล้ว
      add(out.notes, s, t[1]); }); });
  if (noAllergy) out.deny = out.deny || 'ใบแรกรับ';
  out.conflict = !!(out.deny && (out.drug.length || out.notes.length));
  out.none = !out.drug.length && !out.notes.length && !out.deny;
  return out;
}
/* ประวัติย่อของทั้งสาขา (เฉพาะคอลัมน์ที่ใบสรุปใช้) */
var DV_PK = {room:['เลขห้อง'], age:['อายุ'], birth:['วันเกิด'], admit:['วันที่เข้าพัก'], weight:['น้ำหนัก(kg.)', 'น้ำหนัก'], height:['ส่วนสูง(cm.)', 'ส่วนสูง'], disease:['โรคประจำตัว'], allergy:['ยาที่แพ้'],
  level:['ระดับการรักษา'], hosp:['โรงพยาบาลประจำ/HN'], relative:['ญาติผู้ติดต่อ'], phone:['Phone'], food:['ประเภทอาหาร'], caution:['ข้อควรระวัง'], first:['อาการคนไข้แรกรับ'], mind:['สถานภาพจิตใจ'], body:['สถานภาพร่างกาย'], active:['Active/Not']};
function dvProfiles_(){
  var k = 'dvp3:' + BRANCH, hit = dvCGet_(k); if (hit) return hit;
  var pv = dvSS_().getSheetByName('Customer_Profile').getDataRange().getValues(), ph = pv[0].map(function(x){ return String(x).trim(); }), iN = dvIdx_(ph, ['ชื่อคนไข้']), idx = {}, out = [];
  Object.keys(DV_PK).forEach(function(f){ idx[f] = dvIdx_(ph, DV_PK[f]); });
  var iBed = dvIdx_(ph, ['รายการยาหัวเตียง']);
  for (var i = 1; i < pv.length; i++){ var n = String(pv[i][iN] || '').trim(); if (!n) continue; var o = {name:n};
    Object.keys(idx).forEach(function(f){ var x = idx[f] >= 0 ? pv[i][idx[f]] : ''; o[f] = x instanceof Date ? dvYmd_(x) : String(x == null ? '' : x).trim().slice(0, 600); });
    var at = dvAlgText_([idx.first, iBed].map(function(c){ return c >= 0 ? pv[i][c] : ''; }).join('\n')); if (at.pos.length || at.deny || at.denyFood) o.algt = at;   // อ่านจากข้อความเต็มก่อนตัด 600 ตัวอักษร
    out.push(o); }
  dvCPut_(k, out); return out;
}
function dvSheet_(){ var sh = dvSS_().getSheetByName(DV_TAB); if (!sh) throw new Error('ไม่พบแท็บ ' + DV_TAB + ' ในชีตสาขา'); return sh; }
function dvApptCols_(h){ return {id:dvIdx_(h, ['Log ID']), name:dvIdx_(h, ['Name']), det:dvIdx_(h, ['รายละเอียด']), at:dvIdx_(h, ['วันเวลาหมอนัด']), back:dvIdx_(h, ['วันเวลาที่กลับ'])}; }
function dvApptOut_(r, c){
  var at = dvDate_(r[c.at]), back = c.back >= 0 ? dvDate_(r[c.back]) : null, det = String(r[c.det] || '');
  return {id:String(r[c.id] || ''), name:String(r[c.name] || ''), detail:det, date:dvYmd_(at), time:dvHm_(at),
    back: back && at && back.getTime() !== at.getTime() ? Utilities.formatDate(back, DVTZ, 'yyyy-MM-dd HH:mm') : '', bot: det.indexOf('🤖') === 0};
}

/* ---------- นัดหมอ ---------- */
/* นัดทั้งสาขา (วันนัด 150 วันก่อน ถึง 1 ปีข้างหน้า) แคช 10 นาที · เพิ่ม/แก้/ลบจากเว็บล้างแคช (แก้ในแอปสาขาเห็นภายใน 10 นาที หรือกดโหลดใหม่) */
function dvApptsAll_(fresh){
  var k = 'dva2:' + BRANCH, hit = fresh ? null : dvCGet_(k); if (hit) return hit;
  var sh = dvSheet_(), h = dvHead_(sh), c = dvApptCols_(h);
  if (c.id < 0 || c.name < 0 || c.at < 0) throw new Error('หัวคอลัมน์ ' + DV_TAB + ' ไม่ตรง');
  var today = today_(), lo = dvAddDay_(today, -150), hi = dvAddDay_(today, 365), lim = new Date(); lim.setDate(lim.getDate() - 150);
  var out = [];
  dvTail_(sh, c.at, lim.getTime(), 8000).forEach(function(r){ var a = dvApptOut_(r, c); if (a.id && a.name && a.date && a.date >= lo && a.date <= hi) out.push(a); });
  out.sort(function(x, y){ return (x.date + (x.time || '99')).localeCompare(y.date + (y.time || '99')) || x.name.localeCompare(y.name); });
  dvCPut_(k, out); return out;
}
function dvAppts_(req){
  var back = Math.max(0, Math.min(60, req.back == null || req.back === '' ? 1 : Number(req.back) || 0)), ahead = Math.max(1, Math.min(365, Number(req.ahead) || 60));
  var today = today_(), lo = dvAddDay_(today, -back), hi = dvAddDay_(today, ahead);
  var out = dvApptsAll_(!!req.fresh).filter(function(a){ return a.date >= lo && a.date <= hi; });
  return {ok:true, today:today, items:out, branchTh:BRANCHES[BRANCH].th};
}
function dvPeople_(){
  return dvProfiles_().filter(function(p){ return p.active === 'Active'; }).map(function(p){ return {name:p.name, room:p.room}; })
    .sort(function(a, b){ return a.name.localeCompare(b.name, 'th'); });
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
      dvCDel_('dva2:' + BRANCH); return {ok:true, id:String(req.id)};
    }
    var id = Utilities.getUuid().replace(/-/g, '').slice(0, 8), arr = h.map(function(){ return ''; });
    arr[c.id] = id; arr[c.name] = name; arr[c.det] = det; arr[c.at] = at; if (c.back >= 0) arr[c.back] = bk || at;
    sh.appendRow(arr); dvCDel_('dva2:' + BRANCH);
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
    sh.deleteRow(row); dvCDel_('dva2:' + BRANCH);
    return {ok:true};
  } finally { lock.releaseLock(); }
}

/* ---------- ใบสรุปไปพบแพทย์ ---------- */
var DV_LIM = {sys:[90, 160], dia:[50, 90], pr:[60, 100], rr:[12, 24], o2:[95, 101], t:[35.5, 37.5], dtx:[70, 250]};
function dvSum_(req){
  var name = String(req.name || '').trim(); if (!name) throw new Error('เลือกผู้รับบริการก่อน');
  var days = Math.max(7, Math.min(90, Number(req.days) || 30)), today = today_(), from = dvAddDay_(today, -(days - 1));

  // ประวัติจาก Customer_Profile (แคชทั้งสาขา) · แถวล่างสุดที่ชื่อตรง = ล่าสุด
  var T0 = Date.now(), TM = {};
  var profs = dvProfiles_(), prof = null;
  for (var i = profs.length - 1; i >= 0; i--) if (profs[i].name === name){ prof = profs[i]; break; }
  if (!prof) for (var j = profs.length - 1; j >= 0; j--) if (dvSame_(profs[j].name, name)){ prof = profs[j]; break; }
  if (!prof) throw new Error('ไม่พบ ' + name + ' ใน Customer_Profile ของสาขานี้');
  var person = {}; Object.keys(prof).forEach(function(f){ person[f] = prof[f]; }); delete person.active; delete person.algt;
  TM.profile = Date.now() - T0;

  // ยา + ADL + แพ้ยา (ระบบยา)
  var act = tableC_('Residents').rows.filter(function(r){ return r.Branch === BRANCH && String(r.Active).toUpperCase() === 'TRUE'; });
  var res = uidRow_(BRANCH, act, person.name) || act.filter(function(r){ return dvSame_(r.Name, person.name); })[0];
  var meds = [], adl = null, intake = null, itxt = null;
  if (res){
    try{ meds = rxMeds_({residentId:res.ResidentID}).meds.map(function(m){ return {name:m.name, dose:m.dose, type:m.type, unit:m.unit}; }); }catch(e){}
    if (!TC_TTL.ADL_Assessments){ TC_TTL.ADL_Assessments = 300; TC_TTL.Intake = 300; }
    var a = tableC_('ADL_Assessments').rows.filter(function(r){ return r.ResidentID === res.ResidentID; });
    a.sort(function(x, y){ return (dvDate_(x.AssessDate, TZ) || 0) - (dvDate_(y.AssessDate, TZ) || 0); });
    if (a.length){ var l = a[a.length - 1]; adl = {date:Utilities.formatDate(dvDate_(l.AssessDate, TZ) || new Date(0), TZ, 'yyyy-MM-dd'), score:l.TotalScore, group:String(l.ADLGroup || ''), by:String(l.AssessedBy || '')}; }
    var it = tableC_('Intake').rows.filter(function(r){ return r.ResidentID === res.ResidentID; })[0];
    if (it) itxt = dvAlgText_([it['อาการแรกรับ'], it['แผนการดูแล']].join('\n'));
    if (it) intake = {allergy:String(it['ยาที่แพ้'] || ''), noAllergy:String(it['ไม่มีประวัติแพ้ยา']).toUpperCase() === 'TRUE', food:String(it['อาหารที่แพ้'] || ''), disease:[it['โรคประจำตัว'], it['โรคอื่นๆ']].filter(String).join(', '), surgery:String(it['ประวัติผ่าตัด'] || ''), level:String(it['ระดับการรักษา'] || ''), devices:String(it['อุปกรณ์ช่วย'] || '')};
  }

  // แพ้ยา: รวมทุกแถวของชื่อเดียวกันในแอปสาขา (คนที่กลับมาพักซ้ำมีหลายแถว) + ใบแรกรับ
  var same = profs.filter(function(p){ return dvKey_(p.name) === dvKey_(person.name); });
  var alg = dvAlg_(same.map(function(p){ return [p.allergy, 'แอปสาขา']; }).concat(intake ? [[intake.allergy, 'ใบแรกรับ']] : []), intake ? [[intake.food, 'ใบแรกรับ']] : [],
    same.map(function(p){ return [p.algt, 'ข้อความแรกรับ']; }).concat([[itxt, 'ข้อความแรกรับ']]), !!(intake && intake.noAllergy));
  TM.yaa = Date.now() - T0;
  // สัญญาณชีพ (Vitals_Log → แคชทั้งสาขา 61 วัน)
  var vt = {rows:[], days:{}, stats:{}, flags:[], from:from, to:today, n:0};
  {
    var nm = person.name, va = dvVitalsAll_();
    va.rows.forEach(function(a){ if (a[0].slice(0, 10) < from) return; if (a[1] !== nm && !dvSame_(a[1], nm)) return; vt.rows.push(dvVRow_(a)); });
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
  TM.vitals = Date.now() - T0;

  // นัดที่จะถึง + นัดที่ผ่านมา 30 วัน ของคนนี้ (แคชนัดทั้งสาขา)
  var appts = [];
  try{ var lo30 = dvAddDay_(today, -30); dvApptsAll_().forEach(function(a){ if (a.date >= lo30 && dvSame_(a.name, person.name)) appts.push(a); }); }catch(e){}
  TM.appts = Date.now() - T0;

  return {ok:true, branchTh:BRANCHES[BRANCH].th, today:today, days:days, person:person, resident:res ? {id:res.ResidentID, room:String(res.Room || '')} : null,
    meds:meds, adl:adl, intake:intake, alg:alg, vitals:vt, appts:appts, limits:DV_LIM, ms:TM, printedAt:Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm')};
}

/* ---------- สัญญาณชีพผิดปกติ (หน้าแรก "ต้องทำวันนี้") ----------
   เกณฑ์เตือนหน้าแรกเข้มกว่าเกณฑ์ในใบสรุป เพื่อไม่ให้เตือนคนที่ค่าต่ำ/สูงประจำตัวทุกวัน */
var DV_ALERT = {sys:[90, 180], dia:[0, 110], pr:[50, 120], rr:[0, 25], o2:[92, 999], t:[0, 37.5], dtx:[70, 300]};
var DV_ALERT_TH = {sys:'ความดันบน', dia:'ความดันล่าง', pr:'ชีพจร', rr:'หายใจ', o2:'ออกซิเจน', t:'ไข้', dtx:'น้ำตาล'};
function dvVitals_(req){
  var hours = Math.max(6, Math.min(72, Number(req.hours) || 24)), va = dvVitalsAll_();
  var cut = Utilities.formatDate(new Date(Date.now() - hours * 3600e3), TZ, 'yyyy-MM-dd HH:mm'), act = {}; dvPeople_().forEach(function(p){ act[p.name] = 1; });   // เวลาในเซลล์ = เวลาไทย
  var by = {};
  va.rows.forEach(function(a){
    if (a[0] < cut || !act[a[1]]) return; var x = dvVRow_(a), fl = [];
    Object.keys(DV_ALERT).forEach(function(k){ var v = x[k], L = DV_ALERT[k]; if (v == null || v <= 0) return; if (v < L[0]) fl.push(DV_ALERT_TH[k] + ' ' + v + ' ต่ำ'); else if (v >= L[1]) fl.push(DV_ALERT_TH[k] + ' ' + v + (k === 't' ? '' : ' สูง')); });
    if (!fl.length) return;
    var o = by[x.name] = by[x.name] || {name:x.name, n:0, last:'', flags:[], bp:''};
    o.n++; if (x.at > o.last){ o.last = x.at; o.flags = fl; o.bp = x.sys && x.dia ? x.sys + '/' + x.dia : ''; o.by = x.by; }
  });
  var items = Object.keys(by).map(function(k){ return by[k]; }).sort(function(a, b){ return b.last.localeCompare(a.last); });
  return {ok:true, items:items, hours:hours, limits:DV_ALERT};
}

/* ---------- ตัวจับเวลา: เตรียมข้อมูลทั้ง 3 สาขาไว้ทุก 10 นาที ให้ใบสรุป/นัดหมอเปิดเร็วทุกครั้ง (16/12/69) ----------
 * ติดตั้งครั้งเดียว: รัน dvWarmInstall() ในหน้าแก้สคริปต์ (หรือ clasp run) · เลิกใช้: dvWarmRemove()
 * อ่านเฉพาะชีตสาขา (Vitals_Log · Customer_Profile · Schedul_Patient) ไม่แตะชีตระบบยา */
function dvWarm(){
  var keep = typeof BRANCH === 'undefined' ? null : BRANCH, log = []; uidLoad_();   // ตารางชื่อกับรหัส ใหม่ทุก 10 นาที
  ['Srinakarin', 'Victory', 'Rama3'].filter(function(b){ return BRANCHES[b]; }).forEach(function(b){
    var t = Date.now();
    try{
      BRANCH = b; DVTZ = TZ;
      ['dvv2:', 'dvp3:', 'dva2:'].forEach(function(p){ dvCDel_(p + b); });
      dvVitalsAll_(); dvProfiles_(); dvApptsAll_(true);
      log.push(b + ' ' + (Date.now() - t) + 'ms');
    }catch(e){ log.push(b + ' ERR ' + e); }
  });
  BRANCH = keep; console.log('dvWarm ' + log.join(' · '));
  return log;
}
function dvWarmInstall(){
  dvWarmRemove();
  ScriptApp.newTrigger('dvWarm').timeBased().everyMinutes(10).create();
  return dvWarm();
}
function dvWarmRemove(){
  ScriptApp.getProjectTriggers().forEach(function(t){ if (t.getHandlerFunction() === 'dvWarm') ScriptApp.deleteTrigger(t); });
}
