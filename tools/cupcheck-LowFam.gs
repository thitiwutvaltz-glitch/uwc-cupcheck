/**
 * LowFam.gs — 💊 แจ้งยาใกล้หมดให้ญาติ (/med/ งานพยาบาล) · 23/12/2569 (Note: "อันนี้ควรทำ ครับ ทำเลย")
 * เขียนแท็บเดียวกับแอปสาขา: Medical_Request_Report · สคริปต์รายงานญาติของสาขา (readMeds_) อ่านแท็บนี้อยู่แล้ว จึงไม่แตะสคริปต์และเวลาส่ง
 *   readMeds_ รวมทุกแถวของคนนั้นที่ "วันที่ Request" = เมื่อวานถึงวันส่ง → หนึ่งคนต้องมีหนึ่งแถวต่อรอบ:
 *   ถ้ามีแถวของรอบนี้แล้ว (จากแอปหรือเว็บ) แก้แถวเดิม · ถ้ามีหลายแถว รวมไว้แถวล่างสุด แล้วล้างข้อความแถวอื่น (ไม่ลบแถวของแอป)
 * รายการยา = calc_Stock ของระบบยา (อ่านอย่างเดียว) · ยอดติดลบ/ต้องทวนยอด = u:1 "นับก่อน" ไม่ติ๊กให้
 * ทุกการบันทึกจดข้อความก่อน/หลังไว้ในแท็บ Med_Notice_Log ของชีตระบบยา
 * req.tst = เปิดจากเว็บทดสอบ: ชีตเป็นของจริง จึงบันทึกได้เฉพาะชื่อที่มีคำว่า "ทดสอบ"
 * ติดตั้ง: เพิ่มไฟล์นี้ในโปรเจกต์ "UWC CupCheck API" แล้วเพิ่มใน doctor_() (DoctorVisit.gs):
 *   if (op === 'lowfam') return lf_(u, req);
 */
var LF_TAB = 'Medical_Request_Report', LF_LOG = 'Med_Notice_Log', LF_WEB = ' (เว็บ)', LF_MAX = 1100, LF_BACK = 14, LF_RECENT = 7;

function lf_(u, req){
  var sub = String(req.sub || '');
  if (sub === 'list') return lfList_(req);
  if (sub === 'save') return lfSave_(u, req);
  if (sub === 'cancel') return lfCancel_(u, req);
  return {ok:false, error:'ไม่รู้จักคำสั่ง ' + sub};
}
/* รอบที่แถวใหม่จะไป (hm = 'HH:mm' เวลาไทย, st = สถานะแถวของคนนั้นในตารางรายงานวันนี้)
   คืน 'prev' = ลงวันที่เมื่อวาน ไปกับรายงานของวันนี้ครั้งเดียว · 'today' = ลงวันที่วันนี้ ไปกับรายงานพรุ่งนี้
   ถ้าลงวันที่วันนี้ก่อนรอบ 09:10 ข้อความจะไปทั้งวันนี้และพรุ่งนี้ (ซ้ำ) · 09:05–09:30 รายงานกำลังทยอยส่ง ใช้วันนี้ไว้ก่อน กันตกหล่น */
function lfSlot_(hm, st){
  if (hm < '09:05') return 'prev';
  if (hm >= '09:30' && hm < '12:40' && st === 'todo') return 'prev';   // รายที่ถูกพักไว้ ระบบสร้างข้อความใหม่แล้วส่ง 12:50
  return 'today';
}
/* คำแรกของชื่อยาไว้เทียบกับข้อความที่เคยแจ้ง · คำกว้าง ๆ เช่น vitamin/calcium ใช้สองคำ */
function lfKey_(drug){
  var w = String(drug || '').toLowerCase().match(/[a-z][a-z0-9]*|[ก-๙]+/g) || []; if (!w.length) return '';
  var wide = /^(vitamin|vit|calcium|cal|sodium|potassium|folic|ferrous|insulin|magnesium|zinc)$/;
  return (w[0].length < 4 || wide.test(w[0])) && w[1] ? w[0] + w[1] : w[0];
}
function lfHit_(key, text){ return key.length >= 4 && String(text || '').toLowerCase().replace(/[^a-z0-9ก-๙]/g, '').indexOf(key) >= 0; }
function lfHash_(rows){ var s = rows.map(function(r){ return r.id + '|' + r.t; }).join('\n'), h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 2147483647; return rows.length ? rows.length + '.' + h : ''; }
/* ชื่อแบบเดียวกับ norm_ ในสคริปต์รายงานญาติ (ตัดเว้นวรรค คำนำหน้า และจัดลำดับสระ/วรรณยุกต์) เพื่อให้นับเป็นคนเดียวกันเหมือนตัวส่ง */
function lfK_(s){ return String(s || '').replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\s+/g, '').replace(/([\u0E48-\u0E4C]+)([\u0E31\u0E34-\u0E3A\u0E47]+)/g, '$2$1').replace(/^(คุุณ|คุณ|นางสาว|นาง|นาย|น\.ส\.)/, ''); }
function lfDay_(v){ var d = v instanceof Date ? v : /^\d{4}-\d{2}-\d{2}T/.test(String(v)) ? new Date(v) : null; return d && !isNaN(d) ? Utilities.formatDate(d, TZ, 'yyyy-MM-dd') : ''; }

/* แถวแจ้งยา LF_BACK วันล่าสุด (เรียงตามแถวในชีต) */
function lfRows_(){
  var sh = dvSS_().getSheetByName(LF_TAB); if (!sh) throw new Error('ไม่พบแท็บ ' + LF_TAB + ' ในชีตสาขา');
  var h = dvHead_(sh), c = {id:h.indexOf('ID'), n:h.indexOf('ชื่อคนไข้'), z:h.indexOf('Zone'), d:h.indexOf('วันที่ Request'), t:h.indexOf('รายการยาใกล้หมด'), p:h.indexOf('วันที่ยารับเข้าก่อนหน้า'), by:h.indexOf('Submited By')};
  if (c.id < 0 || c.n < 0 || c.d < 0 || c.t < 0 || c.by < 0) throw new Error('หัวคอลัมน์ ' + LF_TAB + ' ไม่ตรง');
  var from = dvAddDay_(today_(), -LF_BACK), rows = [], last = sh.getLastRow();
  if (last >= 2){
    var st = Math.max(2, last - 599);
    sh.getRange(st, 1, last - st + 1, h.length).getValues().forEach(function(r, i){
      var d = dvYmd_(dvDate_(r[c.d])), n = String(r[c.n] || '').trim(), t = String(r[c.t] || '').trim(), by = String(r[c.by] || '');
      if (n && d && d >= from) rows.push({row:st + i, id:String(r[c.id]), n:n, k:lfK_(n), d:d, t:t, by:by, web:by.slice(-LF_WEB.length) === LF_WEB ? 1 : 0});
    });
  }
  return {sh:sh, h:h, c:c, rows:rows};
}
/* สถานะรายงานวันนี้ของแต่ละคนจากตารางตัวส่ง: sent/todo/none/away ('' = ไม่พบ) */
function lfFam_(fresh){
  var ck = 'lff1:' + BRANCH, hit = fresh ? null : dvCGet_(ck); if (hit && hit.day === today_() && Date.now() - hit.at < 300e3) return hit.m;
  var m = {}, th = famTh_(famDay_());
  famRows_(famSS_().getSheetByName(FAM_TAB), 1, 9).forEach(function(r){ if (!r[1]) return; var s = famSt_(r); m[lfK_(r[1])] = r[0] === th ? s : s === 'none' ? 'none' : ''; });
  dvCPut_(ck, {day:today_(), at:Date.now(), m:m}); return m;
}
/* 29/12/69 พอทานถึงวันไหน โดยไม่นับมื้อของวันนี้ที่ผ่านไปแล้ว
   calc_Stock หักมื้อที่ผ่านแล้วออกจากยอดแล้ว แต่ RunOutDate ยังคิดว่าวันนี้ต้องใช้เต็มวัน วันที่จึงเร็วไป 1 วันหลังพ้นมื้อแรก
   คืนฟังก์ชัน (แถว calc_Stock) → {e: ทานได้ถึง หรือ '' = ใช้ของเดิม, r: เม็ดที่ยังต้องใช้วันนี้นับจากตอนนี้} · null = ยาที่ไม่ได้ให้ทุกวัน/อ่านเวลาไม่ได้ ใช้วันที่เดิม */
function lfHours_(m, ct){
  if (String(m.DaysOfWeek || '').trim() || /อาทิตย์ละ|สัปดาห์|วันเว้น/.test(String(m.Frequency || ''))) return null;
  if (ctIs_(m)) return (ct()[m.MedID] || []).map(function(x){ return {h:Number(x.t.slice(0, 2)) + Number(x.t.slice(3, 5)) / 60, q:x.q}; });
  var f = String(m.Frequency || ''), q = Number(m.DoseQty) || 1, g = f.match(/\((\d{1,2}(?:-\d{1,2})*) น\.\)/), one = String(m.FreqTime || '').match(/(\d{1,2}):(\d{2})/);
  if (!g) return null;
  var h = g[1].split('-').map(Number); if (one && h.length === 1) h = [Number(one[1]) + Number(one[2]) / 60];
  return h.map(function(x){ return {h:x, q:q}; });
}
function lfUntil_(){
  var by = {}, one = {}, today = today_(), memo = null, ct = function(){ return memo = memo || ctAll_(); };
  tableC_('Medications').rows.forEach(function(m){
    if (String(m.Active).toUpperCase() !== 'TRUE' || m.Type === 'PRN' || m.Storage === 'หัวเตียง') return;
    one[m.MedID] = m; var k = m.ResidentID + '|' + ncKey_(m); (by[k] = by[k] || []).push(m);
  });
  var hr = function(d){ var p = Utilities.formatDate(d, TZ, 'HH:mm').split(':'); return Number(p[0]) + Number(p[1]) / 60; }, now = hr(new Date());
  return function(r){
    var m = one[r.MedID], at = r.UpdatedAt instanceof Date ? r.UpdatedAt : new Date(r.UpdatedAt), b = Number(r.Balance); if (!m || isNaN(at) || rxYmd_(at) !== today) return null;
    var L = String(r.EventsSincePrep || '').indexOf('🔗') === 0 ? by[m.ResidentID + '|' + ncKey_(m)] : [m], full = 0, left = 0, rest = 0, t = hr(at);
    for (var i = 0; i < L.length; i++){
      var H = lfHours_(L[i], ct), sd = rxYmd_(L[i].StartDate); if (!H || !H.length || sd > today || rxYmd_(L[i].StopDate)) return null;
      H.forEach(function(x){ full += x.q; if (x.h > t) left += x.q; if (x.h > now) rest += x.q; });
    }
    return {e:b > 0 && b >= left - 1e-9 ? dvAddDay_(today, Math.floor((b - left) / full + 1e-9)) : '', r:rest};
  };
}
/* ยาที่ต้องขอญาติ จาก calc_Stock → {ชื่อคนไข้ในระบบยา: [{d ชื่อยา, b เหลือ, q ใช้ต่อวัน, e ทานได้ถึง, s หมด/ถึง/prn/bed, u ยอดไม่แน่ใจ}]} */
function lfLow_(){
  var act = {}, out = {}, until = lfUntil_();
  tableC_('Residents').rows.forEach(function(r){ if (r.Branch === BRANCH && String(r.Active).toUpperCase() === 'TRUE') act[r.ResidentID] = String(r.Name || ''); });
  tableC_('calc_Stock').rows.forEach(function(r){
    if (r.Branch !== BRANCH || !act[r.ResidentID]) return;
    var st = String(r.Status || ''), b = Number(r.Balance), left = r.DaysLeft === '' || r.DaysLeft == null ? null : Number(r.DaysLeft), rec = st.indexOf('ต้องทวนยอด') === 0;
    if (rec ? (/ศูนย์|กลาง/.test(String(r.Source || '')) || !(b <= 0 || (left !== null && left <= 7))) : !/ต้องแจ้งญาติ/.test(st)) return;
    var bed = String(r.Storage) === 'หัวเตียง', prn = !bed && /PRN/.test(st), w = bed || prn || rec ? null : until(r), out1 = !bed && !prn && (b <= 0 || (left === 0 && !(w && w.e))), run = lfDay_(r.RunOutDate);
    var x = {d:String(r.Drug || '').replace(/\s+null$/, '').replace(/\s+/g, ' ').trim(), b:bed ? null : b, q:Number(r.DailyDose) || 0, e:bed || prn || out1 ? '' : w && w.e ? w.e : run ? dvAddDay_(run, -1) : '', s:bed ? 'bed' : prn ? 'prn' : out1 ? 'out' : 'date', u:!bed && (b < 0 || rec) ? 1 : 0};
    if (!x.d) return; if (!bed && !prn){ var w2 = w || until(r); if (w2) x.r = w2.r; if (String(r.EventsSincePrep || '').indexOf('🔗') === 0) x.g = 1; }   // g = ยอดและที่ใช้ต่อวันเป็นของทั้งกลุ่มแล้ว
    var L = out[act[r.ResidentID]] = out[act[r.ResidentID]] || [], same = L.filter(function(y){ return y.d === x.d; })[0];
    if (!same) { L.push(x); return; }   // ยาตัวเดียวกันหลายเวลา: บรรทัดเดียว ใช้วันที่หมดก่อน
    if (x.u) same.u = 1; if (x.s === 'out' && same.s === 'date'){ same.s = 'out'; same.e = ''; same.b = x.b; } else if (same.s === 'date' && x.e && x.e < same.e){ same.e = x.e; same.b = x.b; same.q = x.q; }
  });
  return out;
}
/* รายชื่อผู้รับบริการของสาขา · เว็บทดสอบมีชื่อสมมติเพิ่มหนึ่งชื่อไว้ลองบันทึก (ไม่ตรงกับคนไข้คนใด จึงไม่มีรายงานไปหาญาติ) */
var LF_TEST = 'ทดสอบระบบ แจ้งยา (ไม่ใช่คนไข้)';
function lfPeople_(req){ var P = srDefs_().people; return req.tst ? P.concat([{name:LF_TEST, zone:'', room:'ทดสอบ'}]) : P; }
function lfHm_(){ return Utilities.formatDate(new Date(), TZ, 'HH:mm'); }
function lfFrom_(slot){ return slot === 'prev' ? dvAddDay_(today_(), -1) : today_(); }

function lfList_(req){
  var D = lfRows_(), fam = {}, low = lfLow_(), hm = lfHm_(), today = today_(), miss = 0;
  try{ fam = lfFam_(!!req.fresh); }catch(e){ console.error('lowfam fam: ' + e); fam = null; }
  var byK = {}; D.rows.forEach(function(r){ (byK[r.k] = byK[r.k] || []).push(r); });
  var ppl = lfPeople_(req).map(function(p){ return {n:p.name, z:p.zone, r:p.room, k:lfK_(p.name), it:[]}; }), idx = {}; ppl.forEach(function(p){ idx[p.k] = p; });
  Object.keys(low).forEach(function(n){ var p = idx[lfK_(n)] || ppl.filter(function(x){ return dvSame_(x.n, n); })[0]; if (p) p.it = p.it.concat(low[n]); else if (!/ทดสอบ|test/i.test(n)) miss++; });
  if (req.tst) idx[lfK_(LF_TEST)].it = [{d:'Alphatest 5 mg', b:3, q:1, e:dvAddDay_(today, 3), s:'date', u:0}, {d:'Betatest 10 mg', b:0, q:2, e:'', s:'out', u:0}, {d:'Gammatest', b:-12, q:1, e:'', s:'out', u:1}];
  ppl.forEach(function(p){
    var st = fam ? fam[p.k] || '' : '', slot = lfSlot_(hm, st), from = lfFrom_(slot), R = (byK[p.k] || []).filter(function(r){ return r.t; }), cur = R.filter(function(r){ return r.d >= from; }), old = R.filter(function(r){ return r.d < from; });
    p.slot = slot; if (st === 'none') p.nl = 1; if (st === 'away') p.aw = 1;
    if (cur.length) p.cur = {t:cur.map(function(r){ return r.t; }).join('\n'), n:cur.length, web:cur.every(function(r){ return r.web; }) ? 1 : 0, by:cur[cur.length - 1].by, d:cur[cur.length - 1].d, h:lfHash_(cur)};
    if (old.length) p.last = {d:old[old.length - 1].d, t:old[old.length - 1].t.slice(0, 600)};
    p.it.forEach(function(x){ var key = lfKey_(x.d); if (p.cur && lfHit_(key, p.cur.t)) x.c = 1;
      for (var i = old.length - 1; i >= 0 && !x.nt; i--) if (lfHit_(key, old[i].t)) x.nt = old[i].d; });
    p.it.sort(function(a, b){ return (a.u - b.u) || String(a.s === 'out' ? '0' : a.e || '9').localeCompare(String(b.s === 'out' ? '0' : b.e || '9')); });
    delete p.k;
  });
  return {ok:true, today:today, prev:dvAddDay_(today, -1), recent:dvAddDay_(today, -LF_RECENT), hm:hm, ppl:ppl, miss:miss, famErr:fam ? 0 : 1};
}

function lfGuard_(req){
  var name = String(req.name || '').trim(); if (!name) throw new Error('เลือกผู้รับบริการก่อน');
  if (req.tst && name.indexOf('ทดสอบ') < 0) throw new Error('เว็บทดสอบใช้ข้อมูลจริงร่วมกัน จึงบันทึกได้เฉพาะชื่อทดสอบ');
  return name;
}
function lfAudit_(name, what, before, after, by){
  try{
    var s = ss_(), sh = s.getSheetByName(LF_LOG); if (!sh) sh = s.insertSheet(LF_LOG, s.getNumSheets());
    if (sh.getLastRow() < 1) sh.getRange(1, 1, 1, 7).setValues([['เวลา', 'สาขา', 'ชื่อคนไข้', 'ทำอะไร', 'ข้อความเดิม', 'ข้อความใหม่', 'โดย']]);
    sh.getRange(sh.getLastRow() + 1, 1, 1, 7).setNumberFormat('@').setValues([[Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'), BRANCH, name, what, before, after, by]]);
  }catch(e){ throw new Error('จดประวัติไม่สำเร็จ ยังไม่ได้บันทึก ลองอีกครั้ง'); }   // จดก่อนเขียนเสมอ
}
function lfCur_(name){
  var D = lfRows_(), k = lfK_(name), st = ''; try{ st = lfFam_(true)[k] || ''; }catch(e){}
  var slot = lfSlot_(lfHm_(), st), from = lfFrom_(slot);
  D.slot = slot; D.from = from; D.cur = D.rows.filter(function(r){ return r.k === k && r.t && r.d >= from; }); return D;
}
/* text = ข้อความทั้งก้อนที่พยาบาลเห็นในหน้าตัวอย่าง · base = ลายนิ้วมือแถวเดิมตอนเปิดหน้า · rid = รหัสแถวใหม่จากหน้าเว็บ (กันบันทึกซ้ำ) */
function lfSave_(u, req){
  var name = lfGuard_(req), text = String(req.text || '').replace(/\r/g, '').replace(/^[\s=+@]+/, '').trim(), rid = String(req.rid || ''), who = dvWho_(u) + LF_WEB;
  if (!text) throw new Error('ยังไม่มีรายการยา');
  if (text.length > LF_MAX) throw new Error('ข้อความยาวเกิน ' + LF_MAX + ' ตัวอักษร');
  if (/ญาติ/.test(text)) throw new Error('บรรทัดที่มีคำว่า "ญาติ" จะไม่ถูกส่ง ให้แก้คำนี้ก่อน');
  if (!/^[0-9a-f]{8}$/.test(rid)) throw new Error('รหัสรายการไม่ถูกต้อง');
  var p = lfPeople_(req).filter(function(x){ return x.name === name; })[0]; if (!p) throw new Error('ไม่พบชื่อนี้ในรายชื่อผู้รับบริการของสาขา');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    var D = lfCur_(name), cur = D.cur, c = D.c, done = function(x){ return Object.assign({ok:true, slot:D.slot}, x); };
    if (cur.length === 1 && cur[0].t === text) return done({dup:1});
    if (D.rows.some(function(r){ return r.id === rid; })) throw new Error('CHANGED');
    if (lfHash_(cur) !== String(req.base || '')) throw new Error('CHANGED');
    lfAudit_(name, cur.length > 1 ? 'รวมรายการ' : cur.length ? 'แก้รายการเดิม' : 'แจ้งใหม่', cur.map(function(r){ return r.t; }).join('\n---\n'), text, who);
    if (cur.length){
      var main = cur[cur.length - 1];
      cur.forEach(function(r){ if (String(D.sh.getRange(r.row, c.id + 1).getValue()) !== r.id) throw new Error('CHANGED'); });   // แถวเลื่อนระหว่างทาง
      D.sh.getRange(main.row, c.t + 1).setValue(text);
      cur.slice(0, -1).forEach(function(r){ D.sh.getRange(r.row, c.t + 1).setValue(''); });
    } else {
      var q = D.from.split('-'), day = Number(q[1]) + '/' + Number(q[2]) + '/' + q[0], arr = D.h.map(function(){ return ''; });   // วันที่ล้วน ไม่มีเวลา เหมือนที่แอปเขียน
      arr[c.id] = "'" + rid; arr[c.n] = name; if (c.z >= 0) arr[c.z] = p.zone; arr[c.d] = day; arr[c.t] = text; if (c.p >= 0) arr[c.p] = day; arr[c.by] = who;
      D.sh.getRange(D.sh.getLastRow() + 1, 1, 1, arr.length).setValues([arr]);
    }
    SpreadsheetApp.flush();
    return done({edited:cur.length ? 1 : 0});
  } finally { lock.releaseLock(); }
}
/* ยกเลิกได้เฉพาะแถวที่เว็บสร้าง · แถวของแอปแก้ข้อความได้ แต่ไม่ลบ */
function lfCancel_(u, req){
  var name = lfGuard_(req), lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    var D = lfCur_(name), cur = D.cur; if (!cur.length) return {ok:true, none:1};
    if (lfHash_(cur) !== String(req.base || '')) throw new Error('CHANGED');
    if (cur.length > 1 || !cur[0].web) throw new Error('รายการนี้มาจากแอปสาขา ให้แก้ข้อความแทน');
    lfAudit_(name, 'ยกเลิก', cur[0].t, '', dvWho_(u) + LF_WEB);
    if (String(D.sh.getRange(cur[0].row, D.c.id + 1).getValue()) !== cur[0].id) throw new Error('CHANGED');
    D.sh.deleteRow(cur[0].row); SpreadsheetApp.flush(); return {ok:true};
  } finally { lock.releaseLock(); }
}
/* รันในหน้าแก้สคริปต์ (อ่านอย่างเดียว ไม่พิมพ์ชื่อ) */
function lfProbe(){ Object.keys(FAM_SHEET).forEach(function(b){ BRANCH = b; DVTZ = TZ; var t = Date.now(), j = lfList_({fresh:1}), has = j.ppl.filter(function(p){ return p.it.length; });
  console.log(b + ' ' + (Date.now() - t) + 'ms คน ' + j.ppl.length + ' มียาใกล้หมด ' + has.length + ' มีตัวที่ยอดแน่ใจ ' + has.filter(function(p){ return p.it.some(function(x){ return !x.u; }); }).length + ' แจ้งแล้วรอบนี้ ' + j.ppl.filter(function(p){ return p.cur; }).length + ' ไม่มี LINE ' + j.ppl.filter(function(p){ return p.nl; }).length + ' ชื่อไม่ตรง ' + j.miss + ' ' + j.hm + ' famErr ' + j.famErr); }); }
