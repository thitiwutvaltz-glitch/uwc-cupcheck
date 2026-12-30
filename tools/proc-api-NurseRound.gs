/**
 * NurseRound.gs — 🩺 เยี่ยมไข้ (พยาบาลทุกวัน วันละ 2 เวร เช้าและดึก · 30/12/2569 เดิมวันละ 1 รอบ) + 👨‍⚕️ แพทย์เยี่ยม แบบแตะเลือก (24/12/2569 · Note อนุมัติแบบแล้ว)
 * หน้าเว็บ: /app/?care=nv · ไฟล์นี้อยู่ในโปรเจกต์ "UWC Proc API" คู่กับ Code.gs (tools/proc-api.gs)
 * เก็บในแท็บใหม่ Web_เยี่ยมไข้ ของชีตหัตถการ (พยาบาล 1 คน 1 แถวต่อเวร · แพทย์ 1 คน 1 แถวต่อวัน) ไม่เพิ่มคอลัมน์ในแท็บเดิมที่แอป AppSheet ใช้อยู่
 * วันของรอบ = 07:00 ถึง 07:00 ของวันถัดไป · เวรเช้า 07:00-19:00 เวรดึก 19:00-07:00 (เก็บใน ข้อมูล.sh แถวเก่าที่ไม่มีดูจากเวลาบันทึก) · ไม่ส่ง LINE เอง ไม่ส่งให้ญาติ ไม่แก้ระบบยา
 * หน้าเดิม (แฟ้มคนไข้ · รายการเยี่ยมไข้ · หน้าแรก) เห็นบันทึกชุดนี้ด้วย ผ่าน nrAsRounds_ / nrAsDocs_
 */
var NRT = 'Web_เยี่ยมไข้', NRH = ['รหัส', 'วันรอบ', 'ประเภท', 'สาขา', 'Zone', 'ห้อง', 'ผู้ป่วย', 'ผู้บันทึก', 'บันทึกเมื่อ', 'ผล', 'สรุป', 'ข้อมูล', 'รูป', 'บันทึกครั้งแรกโดย'];
var NR_RES = ['ปกติ', 'เหมือนเดิม', 'ติดตาม', 'ด่วน', 'ไม่มีแผนเพิ่ม', 'มีแผน'];

function nrDay_(ms) { return Utilities.formatDate(new Date((ms || Date.now()) - 7 * 3600e3), TZ, 'yyyy-MM-dd'); }
/* ลำดับเวร: 07:00 กับ 19:00 เวลาไทย = 00:00 กับ 12:00 UTC พอดี */
function nrPi_(ms) { return Math.floor(ms / 432e5); }
function nrPiOf_(day, sh) { return Date.parse(day + 'T00:00:00Z') / 432e5 + (sh === 'Night' ? 1 : 0); }
function nrShOf_(at, d) { if (d && SHIFT_VALUES.indexOf(d.sh) >= 0) return d.sh; var h = +String(at).slice(11, 13); return h >= 7 && h < 19 ? 'Day' : 'Night'; }
function nrSheet_() {
  var s = ss_(), sh = s.getSheetByName(NRT);
  if (!sh) { sh = s.insertSheet(NRT); sh.getRange(1, 1, 1, NRH.length).setValues([NRH]); sh.setFrozenRows(1); sh.getRange(2, 1, sh.getMaxRows() - 1, NRH.length).setNumberFormat('@'); }
  return sh;
}
function nrRows_() { if (!cGet_('nrok')) { nrSheet_(); cPut_('nrok', 1, 21600); } return ctable_(NRT).rows; }
function nrOut_(r) {
  var d = {}; try { d = JSON.parse(String(r['ข้อมูล'] || '{}')) || {}; } catch (e) {}
  return { id: String(r['รหัส']), day: String(r['วันรอบ']).slice(0, 10), t: String(r['ประเภท']), k: ck_(r['ผู้ป่วย']), z: String(r['Zone'] || ''), by: String(r['ผู้บันทึก'] || ''), at: String(r['บันทึกเมื่อ'] || ''),
    sh: nrShOf_(r['บันทึกเมื่อ'], d), r: String(r['ผล'] || ''), s: String(r['สรุป'] || ''), ph: String(r['รูป'] || ''), d: d };
}
/* รายชื่อ + บันทึกเวรนี้ (cur) เวรก่อน (last) และครั้งก่อนหน้านั้นของแต่ละคน (old, 30 วัน) + แพทย์เยี่ยม 14 วัน · today/prev = หน้าเก่าที่ยังเปิดค้าง */
function nrGet_(b, u) {
  needBranch_(u, b.branch);
  var day = nrDay_(), n30 = addDays_(day, -30), d14 = addDays_(day, -14), today = {}, prev = {}, doc = [], pi = nrPi_(Date.now()), cur = {}, last = {}, old = {};
  nrRows_().forEach(function (r) {
    if (String(r['สาขา']) !== b.branch) return; var dd = String(r['วันรอบ']).slice(0, 10); if (dd < n30 || dd > day) return;
    var o = nrOut_(r);
    if (o.t === 'D') { if (dd >= d14) doc.push(o); return; }
    var i = o.pi = nrPiOf_(dd, o.sh), m = i === pi ? cur : i === pi - 1 ? last : old; if (i > pi) return;
    if (!m[o.k] || m[o.k].pi <= i) m[o.k] = o;
    m = dd === day ? today : prev; if (!m[o.k] || m[o.k].pi <= i) m[o.k] = o;
  });
  var docs = {}; try { ctable_(DOCR).rows.forEach(function (r) { var n = String(r['แพทย์'] || '').trim(); if (n && String(r['สาขา']).trim() === b.branch) docs[n] = 1; }); } catch (e) {}
  doc.forEach(function (o) { if (o.d.dr) docs[o.d.dr] = 1; });
  return { branch: b.branch, day: day, at: Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), me: u.name, role: u.role,
    people: patients_(b.branch).map(function (p) { return { k: p.key, n: p.name, z: p.zone, u: p.uwc }; }), pi: pi, cur: cur, last: last, old: old, today: b.v === 2 ? undefined : today, prev: b.v === 2 ? undefined : prev, doc: doc, doctors: Object.keys(docs).sort() };
}
function nrTxt_(v, n) { return str_(v, n || 200).trim(); }
function nrList_(a, n) { return (Array.isArray(a) ? a : []).slice(0, n || 20).map(function (x) { return nrTxt_(x, 100); }).filter(String); }
/* รับเฉพาะช่องที่รู้จัก ตัดความยาว */
function nrData_(t, d) {
  d = d || {};
  if (t === 'D') return { dr: nrTxt_(d.dr, 100), o: (Array.isArray(d.o) ? d.o : []).slice(0, 12).map(function (x) { return { k: nrTxt_(x.k, 40), t: nrTxt_(x.t, 400), st: nrTxt_(x.st, 40), ok: x.ok ? 1 : 0, okBy: nrTxt_(x.okBy, 80) }; }), sy: nrList_(d.sy), tl: nrList_(d.tl), x: nrTxt_(d.x, 1500) };
  return { sh: SHIFT_VALUES.indexOf(d.sh) >= 0 ? d.sh : '', s: nrTxt_(d.s, 40), p: (Array.isArray(d.p) ? d.p : []).slice(0, 20).map(function (x) { return { t: nrTxt_(x.t, 100), f: /^\d{4}-\d\d-\d\d$/.test(String(x.f)) ? x.f : nrDay_(), st: ['ยังมี', 'ดีขึ้น', 'หาย'].indexOf(x.st) >= 0 ? x.st : 'ยังมี' }; }).filter(function (x) { return x.t; }),
    n: nrList_(d.n), c: nrList_(d.c), pr: nrList_(d.pr), ap: nrTxt_(d.ap, 300), re: nrTxt_(d.re, 30), u: d.u ? 1 : 0, v: nrTxt_(d.v, 300), x: nrTxt_(d.x, 1500) };
}
function nrFind_(t, pred) { return t.rows.filter(pred)[0]; }
function nrWriter_(u) { if (u.role === 'CS') throw new Error('CS ดูได้อย่างเดียว'); }
/* บันทึก 1 คน: พยาบาลเวรเดียวกันมีแถวเดียว แพทย์วันเดียวกันมีแถวเดียว ส่งซ้ำไม่เกิดแถวใหม่ · ลงย้อนหลังได้แค่เวรที่เพิ่งจบ
   แตะ "เหมือนเดิม/ปกติ" จากรายชื่อ (quick) จะไม่ทับบันทึกละเอียดที่คนอื่นลงไว้แล้ว */
function nrSave_(b, u) {
  nrWriter_(u);
  var id = checkId_(b.id), t = b.t === 'D' ? 'D' : 'N', pt = checkPatient_(u, b.patient), now = Date.now(), ts = Number(b.ts) || now;
  if (ts > now + 6e5 || ts < now - 3 * 864e5) ts = now;
  var day = nrDay_(ts), d = nrData_(t, b.d), res = NR_RES.indexOf(b.r) >= 0 ? b.r : ''; if (!res) throw new Error('ผลเยี่ยมไม่ถูกต้อง');
  if (t === 'N') { var pi = nrPi_(ts), pb = /^\d{4}-\d\d-\d\d$/.test(String(b.day)) && d.sh ? nrPiOf_(b.day, d.sh) : pi; if (pb === pi - 1) pi = pb; day = new Date(pi * 432e5).toISOString().slice(0, 10); d.sh = pi % 2 ? 'Night' : 'Day'; }
  if (t === 'D' && !d.dr) throw new Error('เลือกแพทย์ก่อน');
  if (t === 'D' && res === 'มีแผน' && !d.o.length && !d.x && !d.sy.length) throw new Error('แตะสิ่งที่แพทย์สั่งก่อน');
  if (res === 'ด่วน' && !d.x && !d.p.some(function (x) { return x.st !== 'หาย'; })) throw new Error('ระดับด่วน ต้องเลือกหรือพิมพ์อาการ');
  var at = Utilities.formatDate(new Date(ts), TZ, 'yyyy-MM-dd HH:mm'), ph = cleanPath_(b.photo, 'visit');
  var lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    nrSheet_(); var T = table_(NRT);
    var cur = nrFind_(T, function (r) { return String(r['วันรอบ']).slice(0, 10) === day && String(r['ประเภท']) === t && String(r['สาขา']) === pt.branch && ck_(r['ผู้ป่วย']) === pt.key && (t === 'D' || nrOut_(r).sh === d.sh); });
    if (cur && b.quick && !sameId_(cur['รหัส'], id)) return { rec: nrOut_(cur), kept: true };
    if (cur && String(cur['บันทึกเมื่อ']) > at && !sameId_(cur['รหัส'], id)) return { rec: nrOut_(cur), kept: true };   // เครื่องที่เน็ตหลุดส่งของเก่ามาทีหลัง
    var o = { 'รหัส': cur ? String(cur['รหัส']) : id, 'วันรอบ': day, 'ประเภท': t, 'สาขา': pt.branch, 'Zone': nrTxt_(b.zone, 60), 'ห้อง': nrTxt_(b.room, 30), 'ผู้ป่วย': pt.key, 'ผู้บันทึก': u.name, 'บันทึกเมื่อ': at,
      'ผล': res, 'สรุป': nrTxt_(b.s, 2000), 'ข้อมูล': JSON.stringify(d), 'รูป': ph, 'บันทึกครั้งแรกโดย': cur ? String(cur['บันทึกครั้งแรกโดย'] || '') : u.name };
    var row = cur ? cur._row : T.sh.getLastRow() + 1;
    if (row > T.sh.getMaxRows()) T.sh.insertRowsAfter(T.sh.getMaxRows(), 500);
    var rg = T.sh.getRange(row, 1, 1, T.h.length); rg.setNumberFormat('@'); rg.setValues([rowArray_(T, o)]); SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  nrDrop_(pt.branch); audit_(u, cur ? 'nrEdit' : 'nrSave', o['รหัส'], t + ' ' + pt.key + ' ' + res);
  return { rec: nrOut_(o) };
}
function nrDrop_(br) { dropCopies_(NRT); bust_(br); }
/* ย้อนกลับ: ลบแถวของเวรนี้หรือเวรที่เพิ่งจบ (แพทย์ = วันนี้) ที่ตัวเองลง (แอดมินลบได้ทุกคน) เก็บสำเนาใน Web_ลบแล้ว */
function nrDel_(b, u) {
  nrWriter_(u); var id = checkId_(b.id), lock = LockService.getScriptLock(), br = ''; lock.waitLock(25000);
  try {
    var T = table_(NRT), cur = nrFind_(T, function (r) { return sameId_(r['รหัส'], id); }); if (!cur) return { gone: true };
    br = String(cur['สาขา']); needBranch_(u, br);
    var o = nrOut_(cur), now = o.t === 'N' ? nrPiOf_(o.day, o.sh) >= nrPi_(Date.now()) - 1 : o.day === nrDay_();
    if (u.role !== 'แอดมิน' && (o.by !== u.name || !now)) throw new Error('ย้อนได้เฉพาะที่ตัวเองลงในเวรนี้');
    keepDeleted_(u, NRT, T.h, T.h.map(function (k) { return cur[k]; })); T.sh.deleteRow(cur._row); SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  nrDrop_(br); audit_(u, 'nrDel', id, ''); return { gone: true };
}
/* งานตามหลังแพทย์เยี่ยม: กดว่าเสร็จแล้ว (CS กดได้ด้วย) */
function nrDone_(b, u) {
  var id = checkId_(b.id), i = Number(b.i), lock = LockService.getScriptLock(), br = '', rec; lock.waitLock(25000);
  try {
    var T = table_(NRT), cur = nrFind_(T, function (r) { return sameId_(r['รหัส'], id) && String(r['ประเภท']) === 'D'; }); if (!cur) throw new Error('ไม่พบรายการนี้');
    br = String(cur['สาขา']); needBranch_(u, br);
    var d = JSON.parse(String(cur['ข้อมูล'])), x = d.o && d.o[i]; if (!x || x.k !== b.k) throw new Error('รายการเปลี่ยนไปแล้ว โหลดใหม่ก่อน');
    x.ok = b.ok ? 1 : 0; x.okBy = b.ok ? u.name : ''; cur['ข้อมูล'] = JSON.stringify(d);
    T.sh.getRange(cur._row, colIdx_(T, 'ข้อมูล')).setValue(cur['ข้อมูล']); SpreadsheetApp.flush(); rec = nrOut_(cur);
  } finally { lock.releaseLock(); }
  nrDrop_(br); audit_(u, 'nrDone', id, b.k + ' ' + (b.ok ? 1 : 0)); return { rec: rec };
}
/* ให้หน้าเดิมเห็นด้วย: รูปแบบเดียวกับ roundOut_ / docOut_ */
function nrAsRounds_() {
  try {
    return nrRows_().filter(function (r) { return String(r['ประเภท']) === 'N'; }).map(function (r) {
      var o = nrOut_(r), open = (o.d.p || []).some(function (x) { return x.st !== 'หาย'; });
      return { id: o.id, date: o.day, shift: o.sh, branch: String(r['สาขา']), zone: o.z, patient: o.k, nurse: o.by, level: o.r === 'ด่วน' ? LEVELS[1] : open ? LEVELS[0] : '🟢 ปกติ',
        watch: [], detail: o.s, photo: o.ph, saved: o.at, vitals: o.d.v || '', plan: '' };
    });
  } catch (e) { console.error('nrAsRounds ' + e); return []; }
}
function nrAsDocs_() {
  try {
    return nrRows_().filter(function (r) { return String(r['ประเภท']) === 'D'; }).map(function (r) {
      var o = nrOut_(r); return { id: o.id, round: '', date: o.day, branch: String(r['สาขา']), patient: o.k, says: o.s, ask: '', photos: o.ph ? [o.ph] : [], send: false, sendStatus: '', saved: o.at, doctor: o.d.dr || '' };
    });
  } catch (e) { console.error('nrAsDocs ' + e); return []; }
}
function allRounds_() { return ctable_(ROUNDS).rows.map(roundOut_).concat(nrAsRounds_()); }
function allDocs_() { return ctable_(DOCP).rows.map(docOut_).concat(nrAsDocs_()); }
/* ตรวจแบบอ่านอย่างเดียวจากหน้าแก้สคริปต์: จำนวนคนและเวลาที่ใช้ */
function nrTest() { BRANCHES.forEach(function (br) { var t = Date.now(), r = nrGet_({ branch: br }, { name: 'ทดสอบ', role: 'แอดมิน', branches: BRANCHES }); console.log(br + ' ' + r.day + ' คน ' + r.people.length + ' เวรนี้ ' + Object.keys(r.cur).length + ' เวรก่อน ' + Object.keys(r.last).length + ' ก่อนหน้า ' + Object.keys(r.old).length + ' (หน้าเก่า ' + Object.keys(r.today).length + '/' + Object.keys(r.prev).length + ')' + ' แพทย์ ' + r.doc.length + ' · ' + (Date.now() - t) + ' ms'); }); }
