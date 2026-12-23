/**
 * NaFamily.gs — หน้า "ส่งรายงานญาติ" (23/12/69 Note: CS หรือพยาบาลคัดลอกรายงานไปส่งเองเมื่อระบบส่งไม่ออก)
 * อ่านแท็บ "รายงานวันนี้" + "บันทึกการส่ง" ในชีตตัวติดตาม LINE ของสาขา · เฉพาะพยาบาล/CS/แอดมิน (NA เข้าไม่ได้)
 * กด "ส่งให้ญาติแล้ว" = ใส่เวลาในช่อง "ส่งแล้วเมื่อ" ของแถวคนนั้น ตัวส่ง (sendReport_) ข้ามแถวที่มีค่าในช่องนี้ และ prepareReport เก็บค่านี้ไว้ตอนสร้างรอบใหม่ → รอบ 12:50/18:05 ไม่ส่งซ้ำ
 * ไม่ส่ง LINE เอง และไม่แตะสคริปต์ส่ง
 * เรียกจาก naRep_ (NaReport.gs): if (/^rpfam/.test(sub)) return fam_(me, req);
 */
var FAM_SHEET = {Srinakarin: '1ykXYvdgYEksHsIYOI1SjoEGkOaVqcqBn6FE9Z-ojWMY', Victory: '1NSwo_NDfTaPgzhOzRKn-qQ-0CjcTv8ni-W1zMWN40NQ', Rama3: '1YLhdh4tzdTDLyYdu1Wd1j1-3Ly1MIkFOU1SAuAdaqV8'};
var FAM_TAB = 'รายงานวันนี้', FAM_SENT = '📤 ส่งแล้ว', FAM_LOG = 'NA_FamilySend', FAM_SPLIT = '\n\n✂️ ──── ข้อความที่ 2 ────\n\n';

function fam_(me, req){
  if (!me.approver) throw new Error('หน้านี้เฉพาะพยาบาลและ CS');
  var sub = String(req.sub);
  if (sub === 'rpfam') return famList_(req);
  if (sub === 'rpfamtext') return famText_(req);
  if (sub === 'rpfammark') return famMark_(me, req);
  throw new Error('ไม่รู้จักคำสั่ง');
}
function famTh_(ymd){ var p = ymd.split('-'); return Number(p[2]) + '/' + Number(p[1]) + '/' + (Number(p[0]) + 543); }
function famDay_(){ return dvAddDay_(rpToday_(), -1); }   // รอบที่ส่งวันนี้ = รายงานของเมื่อวาน
function famSS_(){ var id = FAM_SHEET[BRANCH]; if (!id) throw new Error('สาขานี้ยังไม่มีชีตส่งรายงาน'); return SpreadsheetApp.openById(id); }
function famRows_(sh, c1, c2){ var n = sh ? sh.getLastRow() : 0; return n < 2 ? [] : sh.getRange(2, c1, n - 1, c2 - c1 + 1).getDisplayValues(); }

/* บันทึกว่าใครส่งเอง (ชีตระบบยา) แถวล่างสุดของคนนั้นในรอบนั้น = สถานะปัจจุบัน */
function famLogSheet_(mk){ var s = ss_(), sh = s.getSheetByName(FAM_LOG); if (!sh && mk) sh = s.insertSheet(FAM_LOG, s.getNumSheets());
  if (mk && sh.getLastRow() < 1) sh.getRange(1, 1, 1, 8).setValues([['เวลา', 'สาขา', 'รอบรายงาน', 'ชื่อคนไข้', 'ทำอะไร', 'โดย', 'บทบาท', 'สถานะเดิม']]);   // สร้างแท็บค้างกลางทาง (ชีตตอบช้า): เติมหัวตารางให้ก่อนจดแถวแรก
  return sh; }
function famHand_(day){
  var o = {}, sh = famLogSheet_(0), n = sh ? sh.getLastRow() : 0; if (n < 2) return o; var st = Math.max(2, n - 600);
  sh.getRange(st, 1, n - st + 1, 8).getDisplayValues().forEach(function(r){ if (r[1] !== BRANCH || r[2] !== day) return; var k = rpK_(r[3]); if (r[4] === 'ส่งเอง') o[k] = {by: r[5], role: r[6], at: r[0].slice(11, 16), was: r[7]}; else delete o[k]; });
  return o;
}
/* ผลส่งของวันนี้จากท้าย "บันทึกการส่ง": เวลาส่งสำเร็จ/ล้มเหลวล่าสุดรายคน (ไม่นับรูปอาหาร กายภาพ แจ้งเตือน) */
function famLog_(ss, names){
  var o = {}, sh = ss.getSheetByName('บันทึกการส่ง'), last = sh ? sh.getLastRow() : 0; if (last < 2) return o;
  var t = rpToday_(), size = 500, end = last, n = 0;
  while (end > 1 && n++ < 6){
    var st = Math.max(2, end - size + 1), v = sh.getRange(st, 1, end - st + 1, 5).getValues(), older = false;
    for (var i = v.length - 1; i >= 0; i--){ var d = v[i][0] instanceof Date ? v[i][0] : dvDate_(v[i][0]); if (!d || isNaN(d)) continue; var s = Utilities.formatDate(d, TZ, 'yyyy-MM-dd HH:mm'); if (s.slice(0, 10) < t){ older = true; break; }
      var k = rpK_(v[i][1]), det = String(v[i][4] || ''); if (!names[k] || /รูป|กายภาพ|แจ้งเตือน|สลิป/.test(det)) continue;
      var x = o[k] = o[k] || {}, f = /สำเร็จ/.test(String(v[i][3])) && !/ไม่สำเร็จ/.test(String(v[i][3])) ? 'ok' : 'bad'; if (!x[f]) x[f] = s.slice(11); }
    if (older) break; end = st - 1; }
  return o;
}
/* LINE ID → ชื่อแชทที่ CS เห็นใน OA (ไม่ส่ง ID ออกไปหน้าเว็บ) */
function famChats_(ss){
  var nm = {}, byId = {}, byNm = {};
  famRows_(ss.getSheetByName('คำขอลงทะเบียน'), 2, 3).concat(famRows_(ss.getSheetByName('ผู้ติดต่อ LINE'), 2, 3)).forEach(function(r){ if (r[0] && r[1]) nm[r[0]] = r[1]; });
  famRows_(ss.getSheetByName('แมปชื่อ LINE'), 1, 7).forEach(function(r){ if (!r[1]) return; if (r[6]) byId[r[6]] = r[1]; if (r[0]) byNm[r[0]] = byNm[r[0]] && byNm[r[0]] !== r[1] ? '-' : r[1]; });
  return function(id){ var n = nm[id] || '', b = byId[id] || (byNm[n] !== '-' && byNm[n]) || ''; return b ? (n && n !== b ? b + ' (LINE: ' + n + ')' : b) : n ? n : /^C/.test(id) ? 'กลุ่ม LINE' : ''; };
}
/* st: sent ส่งแล้ว · todo ยังไม่ได้ส่ง · none ยังไม่มีญาติลงทะเบียน · away คนไข้ไม่อยู่ */
function famSt_(r){ return r[6] ? 'sent' : /ไม่อยู่/.test(r[4]) ? 'away' : !r[8] ? 'none' : 'todo'; }
function famList_(req){
  var day = famDay_(), ck = 'fam1:' + BRANCH + ':' + day, max = req.max === 'home' ? 300 : 40, hit = req.fresh ? null : dvCGet_(ck);
  if (hit && Date.now() - hit.t < max * 1000) return hit;
  var t0 = Date.now(), ms = [], tk = function(){ ms.push(Date.now() - t0); }, ss = famSS_(), sh = ss.getSheetByName(FAM_TAB), th = famTh_(day), v = famRows_(sh, 1, 10); tk();
  var made = v.some(function(r){ return r[0] === th && r[7]; }), names = {}; v.forEach(function(r){ if (r[1]) names[rpK_(r[1])] = 1; });
  var hand = famHand_(day); tk(); var log = famLog_(ss, names), chat = null; tk();
  var it = []; v.forEach(function(r, i){ if (!r[1]) return; if (made && r[0] !== th) return; if (!made && r[0] === th) return;   // ยังไม่สร้างรอบวันนี้: ใช้แถวรอบก่อนดูว่าใครมีญาติรับรายงาน (แถวที่เว็บเติมไว้ไม่นับซ้ำ)
    var k = rpK_(r[1]), h = hand[k], L = log[k] || {}, x = {n: r[1], z: r[2], lv: r[3], st: made ? famSt_(r) : h ? 'sent' : r[8] ? 'todo' : /ไม่อยู่/.test(r[4]) ? 'away' : 'none', s: made ? r[4] : ''};
    if (h){ x.h = [h.by, h.at, h.role]; if (x.st === 'todo'){ x.st = 'sent'; famStamp_(sh, i + 2, th, r[1]); } }   // ระบบสร้างตารางใหม่ทับพอดี: ใส่ให้อีกครั้ง กันส่งซ้ำ
    if (x.st === 'sent' && L.ok) x.ok = L.ok; if (L.bad && x.st !== 'sent') x.bad = L.bad;
    if (x.st === 'todo'){ if (!chat) chat = famChats_(ss); x.ch = r[8].split(';').map(function(a){ return chat(a.trim()); }).filter(String); if (made) x.t = r[7].split(FAM_SPLIT); }
    it.push(x); }); tk();
  var o = {ok: true, day: day, today: rpToday_(), made: made ? 1 : 0, items: it, at: naNowTxt_(), t: Date.now(), ms: ms}; naCPut_(ck, o, 300); return o;
}
function famText_(req){
  var th = famTh_(famDay_()), k = rpK_(req.name), ss = famSS_(), r = famRows_(ss.getSheetByName(FAM_TAB), 1, 10).filter(function(x){ return x[0] === th && rpK_(x[1]) === k; })[0];
  if (!r || !r[7]) throw new Error('ยังไม่มีข้อความรายงานของคนนี้'); var chat = r[8] ? famChats_(ss) : null;
  return {ok: true, n: r[1], t: r[7].split(FAM_SPLIT), ch: r[8] ? r[8].split(';').map(function(a){ return chat(a.trim()); }).filter(String) : []};
}
/* ใส่ "ส่งแล้วเมื่อ" แล้วอ่านซ้ำ: ถ้าตารางถูกสร้างใหม่ระหว่างนั้นจนแถวเลื่อนไปเป็นคนอื่น ให้ถอนออก (ห้ามทำให้คนอื่นไม่ได้รายงาน) */
function famStamp_(sh, row, th, name){
  var a = sh.getRange(row, 1, 1, 7).getDisplayValues()[0]; if (a[0] !== th || rpK_(a[1]) !== rpK_(name)) return false; if (a[6]) return true;
  sh.getRange(row, 5).setValue(FAM_SENT); sh.getRange(row, 7).setValue(new Date()); SpreadsheetApp.flush();
  var b = sh.getRange(row, 1, 1, 2).getDisplayValues()[0]; if (b[0] === th && rpK_(b[1]) === rpK_(name)) return true;
  sh.getRange(row, 5).setValue(''); sh.getRange(row, 7).setValue(''); SpreadsheetApp.flush(); return false;
}
function famFind_(sh, th, k){ var v = famRows_(sh, 1, 9); for (var i = 0; i < v.length; i++) if (v[i][0] === th && rpK_(v[i][1]) === k) return {row: i + 2, r: v[i]}; return null; }
function famMark_(me, req){
  var day = famDay_(), th = famTh_(day), name = String(req.name || '').trim().slice(0, 90), k = rpK_(name), off = !!req.off, who = naWho_(me), role = me.ap && me.ap.kind || '', at = naNowTxt_();
  if (!name) throw new Error('ไม่พบชื่อ'); if (req.day && req.day !== day) throw new Error('ขึ้นวันใหม่แล้ว โหลดหน้านี้ใหม่ก่อน');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    var hand = famHand_(day)[k], sh = famSS_().getSheetByName(FAM_TAB), f = famFind_(sh, th, k);
    var log = function(was){ var lg = famLogSheet_(1); lg.getRange(lg.getLastRow() + 1, 1, 1, 8).setNumberFormat('@').setValues([[at, BRANCH, day, name, off ? 'ยกเลิก' : 'ส่งเอง', who, role, was || '']]); SpreadsheetApp.flush(); };
    if (off){
      if (!hand) return {ok: true, none: 1};
      if (f){ var own = !f.r[7] && !f.r[8]; if (own) sh.getRange(f.row, 1, 1, 7).clearContent(); else { sh.getRange(f.row, 7).setValue(''); sh.getRange(f.row, 5).setValue(hand.was || '✅ พร้อมส่ง'); } }
      log();
    } else {
      if (hand) return {ok: true, already: 1, by: hand.by, at: hand.at};
      if (f && f.r[6]) return {ok: true, already: 1, by: 'ระบบ', at: ''};
      if (f){ log(f.r[4]);   // จดชื่อคนกดก่อน: ถ้าใส่เวลาในตารางไม่ทัน (ตารางกำลังถูกสร้างใหม่) เปิดรายการครั้งหน้า famList_ ใส่ให้เอง
        if (!famStamp_(sh, f.row, th, name)){ Utilities.sleep(1500); f = famFind_(sh, th, k); if (f) famStamp_(sh, f.row, th, name); } }
      else {   // ระบบยังไม่ได้เตรียมรอบนี้: ฝากแถวไว้ท้ายตาราง ตอนระบบสร้างรอบนี้ทีหลังจะเห็นว่าส่งแล้ว
        if (!famRows_(sh, 2, 2).some(function(r){ return rpK_(r[0]) === k; })) throw new Error('ไม่พบชื่อนี้ในตารางส่งรายงาน');
        log(); var n = sh.getLastRow() + 1; if (n > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 20); sh.getRange(n, 1).setNumberFormat('@'); sh.getRange(n, 1, 1, 7).setValues([[th, name, '', '', FAM_SENT, '', new Date()]]); }
    }
    dvCDel_('fam1:' + BRANCH + ':' + day); return {ok: true, by: who, role: role, at: at.slice(11, 16)};
  } finally { lock.releaseLock(); }
}
/* รันในหน้าแก้สคริปต์ (อ่านอย่างเดียว): จำนวนแต่ละสถานะ ไม่พิมพ์ชื่อ */
function famProbe(){ ['Srinakarin', 'Victory', 'Rama3'].forEach(function(b){ BRANCH = b; DVTZ = TZ; var j = famList_({fresh: 1}), c = {}; j.items.forEach(function(x){ c[x.st] = (c[x.st] || 0) + 1; if (x.st === 'sent' && !x.ok) c.noTime = (c.noTime || 0) + 1; }); console.log(b + ' made ' + j.made + ' ' + JSON.stringify(c) + ' ' + JSON.stringify(j.ms)); }); }
/* รันในหน้าแก้สคริปต์: ลองกดส่งแล้ว/กดซ้ำ/ยกเลิก กับแท็บชั่วคราวในชีตระบบยา (ไม่แตะชีตจริงของสาขา) แล้วลบแท็บและแถวบันทึกที่ใช้ลอง · ห้ามใช้ DriveApp เขียนไฟล์ที่นี่ จะต้องขอสิทธิ์เพิ่ม */
function famMarkTest(){
  BRANCH = 'Srinakarin'; DVTZ = TZ; var keep = FAM_SHEET[BRANCH], tab = FAM_TAB, T = ss_(), sh = T.insertSheet('tmp_famtest_' + Date.now(), T.getNumSheets()), th = famTh_(famDay_()), old = famTh_(dvAddDay_(famDay_(), -1)), me = {ap: {kind: 'CS', name: 'ทดสอบ'}, approver: true}, A = 'ทดสอบ หนึ่ง', B = 'ทดสอบ สอง', C = 'ทดสอบ สาม', out = [];
  var lg = famLogSheet_(1), n0 = lg.getLastRow(), see = function(){ return sh.getDataRange().getDisplayValues().slice(1).map(function(r){ return [r[0] === th ? 'รอบนี้' : 'รอบก่อน', r[1].slice(-4), r[4], r[6] ? 'มีเวลา' : '-'].join(','); }).join(' | '); }, ck = function(){ dvCDel_('fam1:' + BRANCH + ':' + famDay_()); }, st = function(){ return famList_({fresh: 1}).items.map(function(x){ return x.n.slice(-4) + ':' + x.st + (x.h ? '/' + x.h[0] : ''); }).join(' '); };
  try{
    FAM_SHEET[BRANCH] = T.getId(); FAM_TAB = sh.getName(); sh.getRange('A:A').setNumberFormat('@');
    var row = function(d, n, ids){ return [d, n, 'Zone A', '🟢', '✅ พร้อมส่ง', '', '', 'ข้อความ', ids, '']; }, H = ['รอบรายงาน', 'ผู้ป่วย', 'Zone', 'ระดับ', 'สถานะ', 'อนุมัติส่ง', 'ส่งแล้วเมื่อ', 'ข้อความ', '_ids', '_media'];
    sh.getRange(1, 1, 4, 10).setValues([H, row(th, A, 'Uaaa'), row(th, B, 'Ubbb;Uccc'), row(th, C, '')]); SpreadsheetApp.flush(); out.push('เริ่ม ' + st());
    out.push('กด ' + JSON.stringify(famMark_(me, {name: B})), see(), 'กดซ้ำ ' + JSON.stringify(famMark_(me, {name: B})), st());
    sh.getRange(3, 5).setValue('✅ พร้อมส่ง'); sh.getRange(3, 7).setValue(''); SpreadsheetApp.flush(); out.push('ระบบสร้างทับ แล้วเปิดรายการ ' + st(), see());
    famMark_(me, {name: B, off: 1}); out.push('ยกเลิก ' + see());
    sh.getRange(2, 1, 3, 10).setValues([row(old, A, 'Uaaa'), row(old, B, 'Ubbb'), row(old, C, '')]); SpreadsheetApp.flush(); out.push('ยังไม่เตรียมรอบ ' + st());
    famMark_(me, {name: A}); out.push('กดก่อนเตรียมรอบ ' + see(), st()); famMark_(me, {name: A, off: 1}); out.push('ยกเลิก ' + see());
    try{ fam_({approver: false}, {sub: 'rpfam'}); out.push('NA เข้าได้ = ผิด'); }catch(e){ out.push('NA: ' + e.message); }
  } finally { FAM_SHEET[BRANCH] = keep; FAM_TAB = tab; ck(); var n = lg.getLastRow(); if (n > n0) lg.deleteRows(n0 + 1, n - n0); T.deleteSheet(sh); console.log(out.join('\n')); }
}
