/**
 * หน้าเว็บ 🗓️ ตารางเวร (uwellcareplus.com/app/roster/) · ไฟล์เพิ่มในโปรเจกต์ UWC Supply API · 16/12/2569
 * ใช้ชีตเดิมของแอป "ตารางเวรพยาบาล LIFF" (ไม่ย้ายข้อมูล แอปเดิมที่ใส่รหัสยังใช้ได้ต่อ)
 *   ชีต "ตารางเวรพยาบาล LIFF (U Well Care)"
 *   - แท็บ RN และ NA: เดือน (YYYY-MM) | สาขา | ชื่อ | มาช่วย | 1 ... 31
 *     ค่าในช่อง: "/" = หยุด หรือคำคั่นด้วยเว้นวรรค เช่น "D", "D N", "Dc1:1V N:2S"
 *     (D/N, ต่อด้วย c/c1/c2 = หัวหน้าเวร, ต่อด้วย :โซน)
 *   - แท็บ จัดยา: เดือน | สาขา | วันที่ | เวร (D/N) | โซน | ชื่อ
 *   - แท็บ Web_Users (สร้างเอง): ใครแก้ตารางได้ (สถานะ approved) · แอดมิน (ADMINS) แก้ได้เสมอ
 *   - แท็บ Web_Log (สร้างเอง): ใครแก้อะไรเมื่อไร
 * ใครดูได้: ตามตำแหน่ง ดู rosSee_ (กายภาพ/พยาบาล/NA เห็นเฉพาะของตัวเอง · CS/แอดมินเห็นหมด)
 *
 * ต่อเข้า Code.js (doPost) หลัง `var who = verify_(b.idToken);` และหลังบรรทัด hr:
 *   if (/^roster/.test(String(b.action))) return json_(roster_(b, who));
 * และใน tabsOf_ ก่อน return: t.roster = rosterTab_(sub, t);
 */
var ROSTER_ID = '19qxDa2K8VCp163fwa2BljBX2Y5RYvGFAir5vT5CJzZY';
var ROSTER_T = { rn: 'RN', na: 'NA', med: 'จัดยา', users: 'Web_Users', log: 'Web_Log' };
var ROSTER_BR = ['อนุสาวรีย์', 'ศรีนครินทร์', 'พระราม 3'];

function rosSs_() { return SpreadsheetApp.openById(ROSTER_ID); }
function rosTab_(name) {
  var ss = rosSs_(), sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    var h = name === ROSTER_T.med ? ['เดือน', 'สาขา', 'วันที่', 'เวร', 'โซน', 'ชื่อ']
      : name === ROSTER_T.users ? ['LineUserId', 'LineName', 'ชื่อ', 'สถานะ', 'วันที่ขอ', 'หมายเหตุ']
      : name === ROSTER_T.log ? ['เวลา', 'LineUserId', 'ชื่อ', 'คำสั่ง', 'รายละเอียด']
      : ['เดือน', 'สาขา', 'ชื่อ', 'มาช่วย'].concat(Array.apply(null, { length: 31 }).map(function (_, i) { return String(i + 1); }));
    sh.getRange(1, 1, 1, h.length).setValues([h]);
    sh.setFrozenRows(1);
    if (name === ROSTER_T.rn || name === ROSTER_T.na || name === ROSTER_T.med) sh.getRange('A:AI').setNumberFormat('@');
  }
  return sh;
}
function rosGrpTab_(g) { return rosTab_(g === 'na' ? ROSTER_T.na : ROSTER_T.rn); }

/* สิทธิ์แก้ตาราง: แอดมิน หรือแถว approved ในแท็บ Web_Users ของชีตตารางเวร (จำ 2 นาที) */
function rosCanEdit_(sub) {
  if (ADMINS.indexOf(sub) >= 0) return true;
  var c = CacheService.getScriptCache(), k = 'rose:' + sub, h = c.get(k);
  if (h != null) return h === '1';
  var v = rosTab_(ROSTER_T.users).getDataRange().getValues(), ok = false;
  for (var i = 1; i < v.length; i++) if (String(v[i][0]).trim() === sub && String(v[i][3]).trim() === 'approved') ok = true;
  try { c.put(k, ok ? '1' : '0', 120); } catch (e) {}
  return ok;
}
/* 26/12/69 Note: "เพิ่มสิทธิให้พยาบาลสามารถแก้ตารางเวร ของ พยาบาลเองได้"
 *   พยาบาลที่อนุมัติแล้ว แก้แท็บ RN ได้เฉพาะสาขาที่ตั้งไว้ (ระบบยา แท็บ Staff ช่อง Branch) · NA / จัดยา / กายภาพ ไม่เปลี่ยน
 *   คืนรายชื่อสาขาที่แก้ได้ ([] = ดูอย่างเดียว) · ไม่ได้ตั้งสาขาไว้หรืออ่านไม่ได้ = แก้ไม่ได้ · จำ 2 นาที
 *   ปิดทั้งหมด: Script Property ROSTER_RN_EDIT_OFF = TRUE */
function rosRnBr_(sub) {
  var c = CacheService.getScriptCache(), k = 'rosrn:' + sub, h = c.get(k), out = [];
  if (h != null) return JSON.parse(h);
  try {
    if (PropertiesService.getScriptProperties().getProperty('ROSTER_RN_EDIT_OFF') !== 'TRUE') {
      var med = extUsers_('med', MED_ID, 'Cup_LineUsers')[sub], raw = '';
      if (ok_(med) && med.role && med.role !== 'ADMIN') {
        var v = SpreadsheetApp.openById(MED_ID).getSheetByName('Staff').getDataRange().getDisplayValues();
        var hd = v[0].map(function (x) { return String(x).trim(); }), iS = hd.indexOf('StaffID'), iB = hd.indexOf('Branch'), iR = hd.indexOf('Role'), iA = hd.indexOf('Active');
        if (iS >= 0 && iB >= 0) for (var i = 1; i < v.length; i++) if (String(v[i][iS]).trim() === med.role) {
          if (String(v[i][iR]).trim() === 'พยาบาล' && String(v[i][iA]).trim().toUpperCase() !== 'FALSE') raw = String(v[i][iB]);   // ผู้ช่วยหรือคนที่ออกแล้ว = แก้ไม่ได้
          break;
        }
      }
      out = [['Victory', 'อนุสาวรีย์'], ['Srinakarin', 'ศรีนครินทร์'], ['Rama3', 'พระราม 3']]
        .filter(function (p) { return raw.indexOf(p[0]) >= 0; }).map(function (p) { return p[1]; });
    }
  } catch (e) { console.error('rosRnBr ' + e); return []; }
  try { c.put(k, JSON.stringify(out), 120); } catch (e) {}
  return out;
}
/* คำสั่งแก้ตารางของพยาบาล: ทุกช่องต้องเป็นแท็บ RN ของสาขาที่แก้ได้ ไม่งั้นไม่บันทึกเลยทั้งชุด */
function rosRnOk_(b, L) {
  var ok = function (g, br) { return g === 'rn' && L.indexOf(String(br || '').trim()) >= 0; };
  if (!L.length) return false;
  if (b.action === 'rosterAdd') return ok(b.g, b.br);
  if (b.action === 'rosterSave') return Array.isArray(b.changes) && b.changes.length > 0 && b.changes.every(function (c) { return !!c && ok(c.g, c.br); });
  return false;
}
/* 24/12/69 Note: แต่ละตำแหน่งเห็นเฉพาะตารางของตัวเอง (ข้อมูลของตำแหน่งอื่นไม่ถูกส่งไปที่เครื่องเลย)
 *   กายภาพ = กายภาพ · พยาบาล = พยาบาล + NA · NA = NA สาขาตัวเอง · CS/แอดมิน/คนแก้ตาราง = ทุกตาราง
 *   มีหลายตำแหน่ง = เห็นรวมกัน · ตำแหน่งอื่น (เช่น โภชนาการ) ไม่มีตารางของตัวเอง = ไม่เห็น */
function rosSee_(sub) {
  var med = extUsers_('med', MED_ID, 'Cup_LineUsers')[sub], proc = extUsers_('proc', PROC_ID, 'Web_Users')[sub], su = null, pr = '';
  try { su = userOf_(sub); } catch (e) {}
  try { pr = ptRole_(sub); } catch (e) {}
  var boss = function (x) { return ok_(x) && (x.role === 'CS' || x.role === 'แอดมิน' || x.role === 'ADMIN'); };
  if (rosCanEdit_(sub) || boss(med) || boss(proc) || boss(su) || pr === 'CS' || pr === 'แอดมิน') return { rn: true, na: true, pt: true, only: '' };
  var nurse = ok_(med) || ok_(proc), nb = !nurse && rosNaOk_(sub) ? rosNaBr_(sub) : '';   // NA ที่ไม่มีสาขา = ไม่เห็น (ไม่ปล่อยให้เห็นทุกสาขา)
  return { rn: nurse, na: nurse || !!nb, pt: !!pr, only: nb };
}
/* ปุ่ม 🗓️ ในแถบระบบ: เฉพาะคนที่มีตารางให้ดู */
function rosterTab_(sub, t) {
  try { var s = rosSee_(sub); return s.rn || s.na || s.pt; } catch (e) { return false; }
}
/* NA ที่อนุมัติแล้วในหน้างาน NA (ระบบยา แท็บ NA_Users สถานะ approved) = ดูตารางเวรได้อย่างเดียว */
/* 24/12/69 สาขาของ NA (แท็บ NA_Users) เป็นชื่อไทยแบบในชีตตารางเวร */
function rosNaBr_(sub) { var T = {Srinakarin: 'ศรีนครินทร์', Victory: 'อนุสาวรีย์', Rama3: 'พระราม 3'};
  return String((extUsers_('na', MED_ID, 'NA_Users')[sub] || {}).branch || '').split(',').map(function (x) { x = x.trim(); return T[x] || x; }).filter(String).join(','); }   // 26/12/69 NA หลายสาขา = คั่นด้วยจุลภาค
function rosOnly_(o, br) { var r = {}, L = String(br).split(','); for (var ym in o) { r[ym] = {}; L.forEach(function (b) { if (o[ym][b]) r[ym][b] = o[ym][b]; }); } return r; }
function rosNaOk_(sub) { try { return ok_(extUsers_('na', MED_ID, 'NA_Users')[sub]); } catch (e) { return false; } }
function rosLog_(who, action, detail) {
  try { rosTab_(ROSTER_T.log).appendRow([new Date(), who.sub, who.name || '', action, String(detail || '').slice(0, 500)]); } catch (e) {}
}

// ทำความสะอาดค่าในช่อง โดยเก็บหัวหน้าเวรและโซนไว้ (เหมือนแอปเดิม)
function rosClean_(v) {
  v = String(v || '').trim();
  if (!v) return '';
  if (v.indexOf('/') >= 0) return '/';
  var out = [];
  v.split(/[\s,]+/).forEach(function (t) {
    if (!t) return;
    if (/^dn$/i.test(t) || /^nd$/i.test(t)) { out.push('D', 'N'); return; }
    var m = t.match(/^([DdNn])([Cc][12]?)?(?::(.+))?$/);
    if (!m) return;
    out.push(m[1].toUpperCase() + (m[2] ? m[2].toLowerCase() : '') + (m[3] ? ':' + m[3] : ''));
  });
  return out.join(' ');
}
function rosReadGrid_(g) {
  var rows = rosGrpTab_(g).getDataRange().getDisplayValues(), out = {};
  rows.slice(1).forEach(function (r) {
    var ym = String(r[0]).trim(), br = String(r[1]).trim(), name = String(r[2]).trim();
    if (!ym || !br || !name) return;
    var d = {};
    for (var i = 1; i <= 31; i++) { var v = rosClean_(r[3 + i]); if (v) d[i] = v; }
    out[ym] = out[ym] || {};
    (out[ym][br] = out[ym][br] || []).push({ n: name, guest: !!String(r[3]).trim(), d: d });
  });
  return out;
}
function rosReadMed_() {
  var rows = rosTab_(ROSTER_T.med).getDataRange().getDisplayValues(), out = {};
  rows.slice(1).forEach(function (r) {
    var ym = String(r[0]).trim(), br = String(r[1]).trim(), day = String(r[2]).trim(),
      L = String(r[3]).trim().toUpperCase(), z = String(r[4]).trim(), n = String(r[5]).trim();
    if (!ym || !br || !day || !L || !z || !n) return;
    var o = (((out[ym] = out[ym] || {})[br] = out[ym][br] || {})[day] = out[ym][br][day] || {});
    (o[L] = o[L] || {})[z] = n;
  });
  return out;
}
function rosYm_(s) { s = String(s || '').trim(); if (!/^\d{4}-\d{2}$/.test(s)) throw new Error('เดือนไม่ถูกต้อง'); return s; }
function rosBr_(s) { s = String(s || '').trim(); if (!s || s.length > 40) throw new Error('สาขาไม่ถูกต้อง'); return s; }
function rosName_(s) { s = String(s || '').replace(/\s+/g, ' ').trim(); if (!s) throw new Error('ยังไม่ได้ใส่ชื่อ'); if (s.length > 40) throw new Error('ชื่อยาวเกินไป'); return s; }

// เรียกจาก doPost: action ที่ขึ้นต้นด้วย roster
function roster_(b, who) {
  if (/^rosterPt/.test(String(b.action))) return pt_(b, who);
  if (/^rosterAct/.test(String(b.action))) return act_(b, who);   // 24/12/69 ตารางกิจกรรมสันทนาการ (Activity.gs)
  if (/^rosterAuto/.test(String(b.action))) return pta_(b, who);   // 29/12/69 จัดคิวกายภาพอัตโนมัติ คนใหม่/กลับจาก รพ. (PtAuto.gs)
  if (/^rosterMiss/.test(String(b.action))) return ptm_(b, who);   // 26/12/69 คนขาดกายภาพเกิน 5 วัน CS กับ Note · นักกายภาพดูอย่างเดียว (PtMissing.gs)
  if (/^rosterBot/.test(String(b.action))) return bot_(b, who);   // 25/12/69 เปิด/ปิดบอตตอบญาติ เฉพาะเจ้าของ (BotSwitch.gs)
  if (b.action === 'rosterGuide') return guide_(who);   // 25/12/69 คู่มือตามสิทธิ์ (Guide.gs)
  var edit = rosCanEdit_(who.sub);
  if (b.action === 'roster') {
    var s = rosSee_(who.sub), role = s.pt ? ptRole_(who.sub) : '';
    if (!s.rn && !s.na && !s.pt) return { ok: false, error: 'บัญชีนี้ยังไม่มีสิทธิ์ดูตารางเวร', code: 'denied' };
    var na = s.na ? rosReadGrid_('na') : {};
    return { ok: true, canEdit: edit, rnEd: edit || !s.rn ? [] : rosRnBr_(who.sub), see: { rn: s.rn, na: s.na, pt: s.pt }, only: s.only, pt: s.pt, ptEdit: s.pt && ptCanEdit_(who.sub), ptRo: role === 'CS',
      rn: s.rn ? rosReadGrid_('rn') : {}, na: s.only ? rosOnly_(na, s.only) : na, med: s.rn ? rosReadMed_() : {} };
  }
  if (!edit && !rosRnOk_(b, rosRnBr_(who.sub))) return { ok: false, error: 'บัญชีนี้ดูได้อย่างเดียว แก้ไม่ได้', code: 'readonly' };
  var fn = { rosterSave: rosSave_, rosterAdd: rosAdd_, rosterMed: rosMed_ }[b.action];
  if (!fn) return { ok: false, error: 'ไม่รู้จักคำสั่ง' };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { var out = fn(b, who) || {}; SpreadsheetApp.flush(); out.ok = true; return out; }
  finally { lock.releaseLock(); }
}

// changes: [{g:'rn'|'na', ym, br, n, guest, day, v}]
function rosSave_(b, who) {
  var ch = (b.changes || []).slice(0, 500), cache = {}, done = 0, log = [];
  var key = function (ym, br, n) { return ym + '|' + br + '|' + n; };
  ch.forEach(function (c) {
    var day = Number(c.day);
    if (!(day >= 1 && day <= 31)) return;
    var g = c.g === 'na' ? 'na' : 'rn', ym = rosYm_(c.ym), br = rosBr_(c.br), n = rosName_(c.n);
    if (!cache[g]) {
      var sh = rosGrpTab_(g), idx = {};
      sh.getDataRange().getDisplayValues().forEach(function (r, i) { if (i) idx[key(String(r[0]).trim(), String(r[1]).trim(), String(r[2]).trim())] = i + 1; });
      cache[g] = { sh: sh, idx: idx };
    }
    var t = cache[g], k = key(ym, br, n), row = t.idx[k];
    if (!row) { t.sh.appendRow([ym, br, n, c.guest ? 'มาช่วย' : '']); row = t.sh.getLastRow(); t.sh.getRange(row, 1, 1, 35).setNumberFormat('@'); t.idx[k] = row; }
    var v = rosClean_(c.v);
    t.sh.getRange(row, 4 + day).setNumberFormat('@').setValue(v);
    done++; if (log.length < 30) log.push(g + ' ' + br + ' ' + n + ' ' + ym + '-' + day + '=' + (v || '-'));
  });
  rosLog_(who, 'บันทึกเวร ' + done + ' ช่อง', log.join(' · '));
  return { saved: done };
}
// เพิ่มชื่อใหม่ (แถวว่าง) ในเดือน/สาขา
function rosAdd_(b, who) {
  var g = b.g === 'na' ? 'na' : 'rn', ym = rosYm_(b.ym), br = rosBr_(b.br), n = rosName_(b.n);
  var sh = rosGrpTab_(g);
  var exists = sh.getDataRange().getDisplayValues().some(function (r) { return String(r[0]).trim() === ym && String(r[1]).trim() === br && String(r[2]).trim() === n; });
  if (!exists) { sh.appendRow([ym, br, n, b.guest ? 'มาช่วย' : '']); sh.getRange(sh.getLastRow(), 1, 1, 35).setNumberFormat('@'); rosLog_(who, 'เพิ่มชื่อ', g + ' ' + ym + ' ' + br + ' ' + n + (b.guest ? ' (มาช่วย)' : '')); }
  return { added: !exists };
}
// จัดยา: ตั้งชื่อคนจัดยาของโซนในเวรนั้น (ชื่อว่าง = ลบ)
function rosMed_(b, who) {
  var ym = rosYm_(b.ym), br = rosBr_(b.br), day = String(Number(b.day)), shift = String(b.shift || '').toUpperCase(), zone = String(b.zone || '').trim(), name = String(b.name || '').trim();
  if (!(+day >= 1 && +day <= 31) || (shift !== 'D' && shift !== 'N') || !zone) throw new Error('ข้อมูลจัดยาไม่ครบ');
  var sh = rosTab_(ROSTER_T.med), rows = sh.getDataRange().getDisplayValues(), row = 0;
  rows.forEach(function (r, i) {
    if (i && !row && String(r[0]).trim() === ym && String(r[1]).trim() === br && String(r[2]).trim() === day
      && String(r[3]).trim().toUpperCase() === shift && String(r[4]).trim() === zone) row = i + 1;
  });
  if (row && !name) sh.deleteRow(row);
  else if (row) sh.getRange(row, 6).setNumberFormat('@').setValue(name);
  else if (name) { sh.appendRow([ym, br, day, shift, zone, name]); sh.getRange(sh.getLastRow(), 1, 1, 6).setNumberFormat('@'); }
  rosLog_(who, 'จัดยา', ym + '-' + day + ' ' + br + ' ' + shift + ' ' + zone + ' = ' + (name || '(ลบ)'));
  return {};
}

/* ───────── 🦵 ตารางกายภาพ (17/12/2569) ─────────
 * แท็บ "กายภาพ" ในชีตตารางเวร: 1 แถว = 1 คิว
 *   id | วันที่ (YYYY-MM-DD) | สาขา | เวลา (09.00, ว่าง = สำรอง) | นักกายภาพ | คนไข้ | ชนิด (PT/OT) | นาที (20/30/60)
 *   | แบบ (คิว/สำรอง/กลุ่ม) | ผล (ว่าง/ทำแล้ว/งด) | ต้นฉบับ | แก้โดย | แก้เมื่อ
 * เดือนแรกที่เปิด ถ้ายังไม่มีข้อมูลของเดือน+สาขานั้น ระบบดึงจากชีตเดิมของสาขาเอง (PT_SRC) ครั้งเดียว
 *   ชีตเดิม (พระราม 3 "ตารางคนไข้ 2569"): แท็บรายเดือน เช่น "ธ ค 69" แบ่งเป็นสัปดาห์
 *   แถว "Time | Day (week N : …)" → แถววัน (Monday 14 …) → แถวชื่อนักกายภาพ → แถวเวลา 09.00–16.30
 *   แถวใต้ตาราง (17.00 / 18.00 / ไปพบแพทย์ / แถวว่าง) = คนไข้สำรองไว้ทำชดเชย · แถวที่ช่องแรกเป็นข้อความอื่น = หมายเหตุ (ไม่ดึง)
 * ใครดู: คนที่ approved ในระบบกายภาพ · ใครแก้: บทบาท หัวหน้า/แอดมิน ในระบบกายภาพ หรือแอดมินของ Supply API
 * แบบ ลา = วันลาของนักกายภาพ (คนไข้ = ประเภทลา: ลาป่วย/ลากิจ/ลาพักร้อน/ลานักขัตร) ใช้นับวันลา
 * ติ๊กทำแล้ว: ทุกคนที่ดูได้ */
var PT_TAB = 'กายภาพ';
/* 17/12/2569 Note: เลิกใช้ Excel ข้อมูลกายภาพอยู่บนเว็บที่เดียว · นำเข้าจากชีตเดิมได้เฉพาะเดือนไม่เกิน PT_IMPORT_UNTIL (ที่นำเข้าไปแล้ว) */
var PT_IMPORT_UNTIL = '2026-12';
var PT_SRC = { 'พระราม 3': '1O-W0ZjKjcCR9twwOCwRsx6QeZK4UypLPH-cLy0mX88o' };
/* ศรีนครินทร์ (17/12/2569): ชีต "ตารางทำเคสคนไข้ 2026" แท็บชื่อเดือนเต็ม (ธันวาคม / มกราคม 2026) · ไฟล์ละปี → ระบุปี ค.ศ. ของไฟล์ */
var PT_SRC2 = { 'ศรีนครินทร์': { id: '1brcaMox-tXyco2V3KgF2aCgQSnq1Bs-uZYwzUF58mg8', y: 2026 } };
var PT_MONF = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
var PT_H = ['id', 'วันที่', 'สาขา', 'เวลา', 'นักกายภาพ', 'คนไข้', 'ชนิด', 'นาที', 'แบบ', 'ผล', 'ต้นฉบับ', 'แก้โดย', 'แก้เมื่อ'];
var PT_MON = ['มค', 'กพ', 'มีค', 'เมย', 'พค', 'มิย', 'กค', 'สค', 'กย', 'ตค', 'พย', 'ธค'];

function ptTab_() {
  var ss = rosSs_(), sh = ss.getSheetByName(PT_TAB);
  if (!sh) { sh = ss.insertSheet(PT_TAB); sh.getRange(1, 1, 1, PT_H.length).setValues([PT_H]); sh.setFrozenRows(1); sh.getRange('A:M').setNumberFormat('@'); }
  return sh;
}
/* สิทธิ์จากแท็บ Web_Users ของระบบกายภาพ (หน้า /physio/): approved = ดูได้ · บทบาท หัวหน้า/แอดมิน = แก้ได้ (จำ 2 นาที) */
var PT_USERS_ID = '1B6Jp5mdbg1JWoxENrqsNjDl_GKjnwnvK9RJQzt_oYOQ';
var PT_UV = null; // ผู้ใช้กายภาพ อ่านครั้งเดียวต่อคำขอ
function ptUsersV_() { return PT_UV || (PT_UV = SpreadsheetApp.openById(PT_USERS_ID).getSheetByName('Web_Users').getDataRange().getValues()); }
function ptRole_(sub) {
  if (ADMINS.indexOf(sub) >= 0) return 'แอดมิน';
  var c = CacheService.getScriptCache(), k = 'ptr:' + sub, h = c.get(k);
  if (h != null) return h;
  var role = '';
  try {
    var v = ptUsersV_();
    for (var i = 1; i < v.length; i++) if (String(v[i][0]).trim() === sub && String(v[i][5]).trim() === 'approved') role = String(v[i][3]).trim() || 'นักกายภาพ';
  } catch (e) {}
  /* 24/12/69 (Note): แอดมินเห็นทุกตาราง · แอดมินของระบบยา/หัตถการ/เบิกของ ที่ไม่มีบทบาทในระบบกายภาพ = ดูอย่างเดียวเหมือน CS */
  /* 18/12/69 (Note): CS ต้องเห็นตารางกายภาพ เพราะญาติถามบ่อย · CS ที่อนุมัติในระบบเบิกของ (หรือ CS ของหัตถการ) = ดูอย่างเดียว */
  if (!role) { try { var su = userOf_(sub); if (su && su.status === 'approved' && (su.role === 'CS' || su.role === 'แอดมิน')) role = 'CS'; } catch (e) {} }
  if (!role) { try { var mu = extUsers_('med', MED_ID, 'Cup_LineUsers')[sub]; if (ok_(mu) && mu.role === 'ADMIN' || rosCanEdit_(sub)) role = 'CS'; } catch (e) {} }
  try { c.put(k, role, 120); } catch (e) {}
  return role;
}
/* 22/12/2569 (Note): จำกัดตารางกายภาพรายคนให้เห็นสาขาเดียว · ใส่ชื่อสาขาในคอลัมน์ "ตารางเฉพาะสาขา" ของแท็บ Web_Users (ชีตกายภาพ) · ว่าง = เห็นทุกสาขาเหมือนเดิม
   อ่านชีตไม่ได้ = แจ้งข้อผิดพลาด ไม่ปล่อยให้เห็นทุกสาขา */
var PT_ONLY_H = 'ตารางเฉพาะสาขา';
function ptOnly_(sub) {
  if (ADMINS.indexOf(sub) >= 0) return '';
  var c = CacheService.getScriptCache(), k = 'pto:' + sub, h = c.get(k);
  if (h != null) return h;
  var v = ptUsersV_(), only = '';
  var col = v[0].map(function (x) { return String(x).trim(); }).indexOf(PT_ONLY_H);
  if (col >= 0) for (var i = 1; i < v.length; i++) if (String(v[i][0]).trim() === sub) only = String(v[i][col] || '').trim();
  if (only === 'Victory') only = 'อนุสาวรีย์';
  try { c.put(k, only, 120); } catch (e) {}
  return only;
}
function ptCanEdit_(sub) { var r = ptRole_(sub); return r === 'หัวหน้า' || r === 'แอดมิน'; }
function ptCanView_(sub) { return !!ptRole_(sub); }

/* แท็บ "กายภาพ_คน": ชื่อเล่น | สาขา | ประเภท (f = Full-time, p = Part-time) · หัวหน้ากายภาพกดเปลี่ยนได้ในหน้า 📊 */
var PT_STAFF = 'กายภาพ_คน', PT_STAFF_SEED = [['ก้อง', 'พระราม 3', 'f'], ['มุก', 'พระราม 3', 'f'], ['มิน', 'พระราม 3', 'f'], ['ใบเตย', 'พระราม 3', 'f'], ['เฟรช', 'พระราม 3', 'p'], ['ภู', 'พระราม 3', 'p']];
function ptStaffTab_() {
  var ss = rosSs_(), sh = ss.getSheetByName(PT_STAFF);
  if (!sh) { sh = ss.insertSheet(PT_STAFF); sh.getRange('A:C').setNumberFormat('@'); sh.getRange(1, 1, 1, 3).setValues([['ชื่อ', 'สาขา', 'ประเภท']]); sh.setFrozenRows(1); sh.getRange(2, 1, PT_STAFF_SEED.length, 3).setValues(PT_STAFF_SEED); }
  return sh;
}
function ptStaff_(br) {
  var o = {}; ptVals_(PT_STAFF, ptStaffTab_).slice(1).forEach(function (r) { if (r[0] && (!br || r[1] === br)) o[String(r[0]).trim()] = String(r[2]).trim().toLowerCase() === 'p' ? 'p' : 'f'; });
  return o;
}
/* 👥 นักกายภาพ (18/12/2569, Note "ทำเลย" mockup physio-staff-v1): แท็บ กายภาพ_คน ขยายคอลัมน์
   ชื่อ|สาขา|ประเภท f/p|ชื่อจริง|ตำแหน่ง (หัวหน้า/ว่าง)|เริ่มงาน yyyy-MM-dd|หยุดประจำ (เลิกใช้)|สิ้นสุด yyyy-MM-dd|หยุดต่อสัปดาห์ (คอลัมน์ I: 1/2/ว่าง · Mukan: วันหยุดไม่ตายตัว หัวหน้าลง 🛌 วันหยุด รายวัน)
   ลงคิวในวันที่หัวหน้าลง 🛌 วันหยุด = OT (Note: "ot คือทำเสริมในวันหยุด") คิดที่หน้าเว็บ · live เดิมอ่านแค่ A-C จึงใช้ชีทเดียวกันได้ */
var PT_STAFF_H = ['ชื่อ', 'สาขา', 'ประเภท', 'ชื่อจริง', 'ตำแหน่ง', 'เริ่มงาน', 'หยุดประจำ', 'สิ้นสุด', 'หยุดต่อสัปดาห์'];
/* คอลัมน์ J "วันที่เข้าได้" (22/12/2569): คนที่มาเฉพาะบางวัน เช่น "2027-01: 9,10,23,31" (หลายเดือนคั่นด้วย ;) · ตัวจัดเดือนหน้าใช้เฉพาะวันเหล่านี้ รวมวันอาทิตย์ · คำว่า "นักขัตฤกษ์" = เข้าเฉพาะวันหยุดบริษัท (PT_HOL) · ว่าง = ตามปกติ
   คอลัมน์ K "ลำดับ": 1 = คนหลัก, 2 = รองลงมา · คนหลักรับคนไข้ที่ไม่มีคนประจำก่อน นำกิจกรรมกลุ่ม และมีคิวสำรอง แม้เป็น part-time · ทั้งสาขาว่าง = จัดแบบเดิม
   ลำดับ 99 = ชื่อจองไว้ก่อน (เช่น TMP รอหาคน): ได้เฉพาะคิวที่คนอื่นรับไม่ไหวแล้ว */
function ptWorkDays_(x) {
  var o = {}; if (/นักขัต/.test(x || '')) Object.keys(PT_HOL).forEach(function (d) { o[d] = 1; });
  String(x || '').split(';').forEach(function (g) { var m = g.match(/^\s*(\d{4}-\d{2})\s*:(.*)$/); if (m) (m[2].match(/\d+/g) || []).forEach(function (d) { o[m[1] + '-' + ('0' + d).slice(-2)] = 1; }); });
  return Object.keys(o).sort();
}
/* ชื่อจริง + วันเริ่มงาน จากทะเบียนพนักงาน (HR_ID แท็บ ฟอร์มข้อมูลพนักงาน, Note 18/12 "ชื่อจริงดึงจากตารางเงินเดือนได้")
   อ่านเฉพาะ คำนำหน้า/ชื่อ/นามสกุล/ชื่อเล่น (D:G) และ ตำแหน่ง/สาขา/วันเริ่มงาน (U:W) · ไม่แตะเงินเดือน/บัญชี/เลขบัตร */
function ptNick_(x) { return String(x || '').replace(/ร(?=์)/g, '').replace(/[\u0e47-\u0e4e\s]/g, '').toLowerCase(); }
var PT_HRM = null, PT_HR_T = 'ฟอร์มข้อมูลพนักงาน'; // PT_HRM = ค่าที่ได้แล้วในคำขอนี้
function ptHrPhys_(pre) {
  if (PT_HRM && !pre) return PT_HRM;
  var c = CacheService.getScriptCache(), h = pre ? null : c.get('pthr1'); if (h) return (PT_HRM = JSON.parse(h));
  var out = [];
  try {
    var sh = pre ? null : SpreadsheetApp.openById(HR_ID).getSheetByName(PT_HR_T), n = pre ? pre.A.length + 1 : sh.getLastRow();
    if (n >= 2) {
      var A = pre ? pre.A : sh.getRange(2, 4, n - 1, 4).getDisplayValues(), B = pre ? pre.B : sh.getRange(2, 21, n - 1, 3).getDisplayValues();
      for (var i = 0; i < A.length; i++) {
        if (!/กายภาพ/.test(B[i][0]) || !A[i][3]) continue;
        var m = String(B[i][2]).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/), y = m ? +m[3] : 0; if (y > 2400) y -= 543;
        var first = String(A[i][1]).trim(), last = String(A[i][2]).trim(); if (last && first.indexOf(last) > 0) first = first.replace(last, '').trim();
        var o = { nick: String(A[i][3]).trim(), full: (first + ' ' + last).trim(), br: String(B[i][1]).trim(), start: m ? y + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : '' };
        out = out.filter(function (z) { return !(ptNick_(z.nick) === ptNick_(o.nick) && z.br === o.br); }); out.push(o); // แถวใหม่สุดชนะ
      }
    }
  } catch (e) {}
  try { c.put('pthr1', JSON.stringify(out), 600); } catch (e) {}
  return (PT_HRM = out);
}
function ptHrMatch_(nick, br, L) {
  var k = ptNick_(nick), sb = function (x) { return String(x || '').slice(0, 4) === String(br || '').slice(0, 4); }, best = null;
  L.forEach(function (h) { if (!sb(h.br) || best) return; var hk = ptNick_(h.nick); if (hk === k) best = h; });
  if (!best) L.forEach(function (h) { if (!sb(h.br) || best) return; var hk = ptNick_(h.nick); if (k.length >= 2 && (hk.indexOf(k) === 0 || k.indexOf(hk) === 0)) best = h; });
  return best;
}
function ptHrNew_(br, info) { var L = ptHrPhys_(); return L.filter(function (h) { return String(h.br).slice(0, 4) === String(br).slice(0, 4) && !info.some(function (s) { return ptHrMatch_(s.p, br, [h]); }); }); }
function ptStaffInfo_(br) {
  var v = ptVals_(PT_STAFF, ptStaffTab_), out = [], HRL = ptHrPhys_();
  if (v[0].length < PT_STAFF_H.length || v[0][3] !== PT_STAFF_H[3] || v[0][8] !== PT_STAFF_H[8]) { var sh = ptStaffTab_(); sh.getRange(1, 1, 1, PT_STAFF_H.length).setValues([PT_STAFF_H]); sh.getRange('A:I').setNumberFormat('@'); }
  v.slice(1).forEach(function (r) {
    if (!r[0] || (br && r[1] !== br)) return;
    var hm = ptHrMatch_(r[0], r[1], HRL);
    out.push({ hrFull: hm ? hm.full : '', hrStart: hm ? hm.start : '', p: String(r[0]).trim(), br: r[1], t: String(r[2]).trim().toLowerCase() === 'p' ? 'p' : 'f', full: r[3] || '', head: /หัวหน้า/.test(r[4] || ''), ot: /กิจกรรมบำบัด/.test(r[4] || ''), start: r[5] || '', offN: /^[1-6]$/.test(String(r[8] || '').trim()) ? +String(r[8]).trim() : 0, end: r[7] || '', days: ptWorkDays_(r[9]), rank: +r[10] || 0 });
  });
  return out;
}
/* 20/12/2569: เวลาบางแถวถูกชีตแปลงเป็นตัวเลข ("10.30" → 10.3, "14.00" → 14) เพราะเขียนก่อนตั้งรูปแบบข้อความ → เวลาโผล่ซ้ำในตาราง · อ่านแล้วจัดรูปให้เป็น HH.MM เสมอ */
function ptT_(s) { s = String(s || '').trim().replace(':', '.'); var m = s.match(/^(\d{1,2})(?:\.(\d{1,2}))?$/); if (!m) return s; var mm = m[2] || '00'; if (mm.length === 1) mm += '0'; return ('0' + m[1]).slice(-2) + '.' + mm; }
function ptRoom_(sh, n) { var need = sh.getLastRow() + n - sh.getMaxRows(); if (need > 0) sh.insertRowsAfter(sh.getMaxRows(), need + 50); }
function ptMin_(t) { var m = String(t || '').match(/^(\d{2})\.(\d{2})$/); return m ? +m[1] * 60 + +m[2] : -1; }
/* ช่องเวลาที่คิวกินจริง: 1 ชม. และกิจกรรมกลุ่ม = เต็มชั่วโมง (2 ช่อง) · อื่นๆ = 1 ช่อง 30 นาที (หัวหน้ากายภาพ 20/12) */
function ptDur_(s, m) { return (s === 'กลุ่ม' || +m >= 60) ? 60 : 30; }
/* 22/12/2569 (Note: โหลดเกิน 8 วิ = ไม่ผ่าน): หน้าเดือนอ่านทุกแท็บที่ใช้พร้อมกันผ่าน Sheets API ในคำขอเดียว แทนการอ่านทีละแท็บด้วย SpreadsheetApp
   ใช้เฉพาะตอนดู (rosterPt) · การแก้/ลงตารางยังอ่านแบบเดิม · อ่านแบบเร็วไม่ได้ = PT_PRE ว่าง แล้วกลับไปอ่านแบบเดิมเอง */
/* 🏥 แอดมิท รพ. (22/12/2569 Note: ตารางรายเดือนต้องมีสัญลักษณ์ จะได้ไม่ต้องทำ) · อ่านแท็บ Patient_Out ของแอปสาขาที่กำลังดู พร้อมแท็บอื่นในรอบเดียว · จำไว้ 2 นาที · อ่านอย่างเดียว
   แถว "ไป รพ. / แอดมิท" ที่ยังไม่มีเวลากลับ = ยังแอดมิทอยู่ เว้นแต่มีแถวที่ลงทีหลังของคนเดียวกันซึ่งออกหลังจากนั้น (= กลับมาแล้วแต่ลืมลงเวลา)
   ส่งให้หน้าเว็บ [ชื่อเต็ม, วันออก, วันกลับ หรือ '', ไปที่] · อ่านไม่ได้ = null (หน้าเว็บบอกว่าโหลดไม่ได้ ไม่เงียบ) */
var PT_ADM = null, PT_OUT_SS = { 'อนุสาวรีย์': '1uf75LLGQqU55PiAJBlMlyKM-Ymv9Yt8EohQEr8-i0v0', 'ศรีนครินทร์': '1MhpahLINFnmLaDqNsZpsOeze2EnTOMG1jlAxBzAU18c', 'พระราม 3': '1qWCr49rEWfPPj1-nbwLA6SKTPLZnQcMEBSXKyCQMVbQ' };
function ptOutAt_(v) { // M/d/yyyy H:mm หรือเลขวันของชีต → 'yyyy-MM-dd HH:mm'
  var s = String(v || '').trim(), m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/), p2 = function (n) { return ('0' + n).slice(-2); };
  if (m) return m[3] + '-' + p2(m[1]) + '-' + p2(m[2]) + ' ' + p2(m[4] || 0) + ':' + (m[5] || '00');
  return /^\d{5}(\.\d+)?$/.test(s) ? new Date(Math.round((+s - 25569) * 864e5)).toISOString().slice(0, 16).replace('T', ' ') : '';
}
function ptAdmCalc_(rows, today) {
  var L = [], key = function (n) { return String(n).replace(/[\s\u200b-\u200d\u2060\ufeff]+/g, '').replace(/^(ค\u0e38+ณ|นางสาว|นาง|นาย|น\.ส\.|Mrs?\.?|Miss)/i, ''); };
  rows.forEach(function (r) { var o = ptOutAt_(r[3]); if (String(r[0] || '').trim() && o) L.push({ n: String(r[0]).replace(/\s+/g, ' ').trim(), k: key(r[0]), adm: /แอดมิท/.test(r[1]), w: String(r[2] || '').trim(), o: o, b: String(r[4] || '').trim() ? ptOutAt_(r[4]) || o : '' }); });
  var lim = new Date(new Date(today + 'T00:00:00Z').getTime() - 100 * 864e5).toISOString().slice(0, 10);
  L.forEach(function (x, i) { if (!x.b) for (var j = i + 1; j < L.length; j++) if (L[j].k === x.k && L[j].o >= x.o) { x.b = L[j].o; break; } });
  return L.filter(function (x) { return x.adm && (!x.b || (x.b.slice(0, 10) > x.o.slice(0, 10) && x.b.slice(0, 10) >= lim)); }).map(function (x) { return [x.n, x.o.slice(0, 10), x.b.slice(0, 10), x.w]; });
}
var PT_PRE = null, PT_PRE_HR = 0; // PT_PRE_HR = 1 เมื่อรอบนี้ต้องอ่านชีต HR ใหม่
function ptPreload_(plan, abr) {
  PT_PRE = null; PT_ADM = null;
  try {
    var q = function (id, L) { return { url: 'https://sheets.googleapis.com/v4/spreadsheets/' + id + '/values:batchGet?majorDimension=ROWS&valueRenderOption=FORMATTED_VALUE&fields=valueRanges(values)&' + L.map(function (r) { return 'ranges=' + encodeURIComponent(r); }).join('&'), headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true }; };
    var tabs = [[PT_COURSE, 'A:H', 8], [PT_STAFF, 'A:K', 11], [PT_ROUND, 'A:I', 9], [PT_APT, 'A:L', 12], [PT_AUTO, 'A:H', 8], [PT_RULE, 'A:K', 11]].concat(plan ? [[PT_IMP, 'A:H', 8]] : []), pc = plan ? 13 : 10, qn = function (t) { return "'" + t + "'!"; };
    /* รายชื่อจากชีต HR จำไว้ 10 นาที · หมดอายุ = อ่านพร้อมแท็บอื่นในรอบเดียว (เดิมเปิดไฟล์ HR แยก บางครั้งช้า 7–8 วินาที) · เฉพาะคอลัมน์ชื่อ D:G และ U:W */
    var hc = CacheService.getScriptCache().get('pthr1'), hrq = []; if (hc) PT_HRM = JSON.parse(hc); else hrq = [q(HR_ID, [qn(PT_HR_T) + 'D2:G', qn(PT_HR_T) + 'U2:W'])];
    PT_PRE_HR = hrq.length;
    var ack = 'ptadm1_' + (abr || ''), ac = abr ? CacheService.getScriptCache().get(ack) : null, aq = []; if (ac) PT_ADM = JSON.parse(ac); else if (PT_OUT_SS[abr]) aq = [q(PT_OUT_SS[abr], [qn('Patient_Out') + 'B2:F'])];
    var res = UrlFetchApp.fetchAll([
      q(ROSTER_ID, [qn(PT_TAB) + (plan ? 'A:M' : 'A:J')].concat(tabs.map(function (t) { return qn(t[0]) + t[1]; }))),
      q(PT_USERS_ID, [qn(PT_LOG_T) + 'B2:D', qn(PT_LOG_T) + 'S2:S', qn(PT_LOG_T) + 'J2:K', qn(PT_LOG_T) + 'R2:R'])].concat(hrq, aq)); // โควตา Sheets API 60 คำขอ/นาที → 1 คำขอต่อไฟล์
    var ex = res.splice(2), hres = hrq.length ? ex[0] : null, ares = aq.length ? ex[ex.length - 1] : null;
    if (ares) try { if (ares.getResponseCode() !== 200) throw new Error('Sheets API ' + ares.getResponseCode()); PT_ADM = ptAdmCalc_(JSON.parse(ares.getContentText()).valueRanges[0].values || [], Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd')); CacheService.getScriptCache().put(ack, JSON.stringify(PT_ADM), 120); } catch (e) { PT_ADM = null; console.error('ptAdm ' + (e && e.message || e)); }
    var J = res.map(function (r) { if (r.getResponseCode() !== 200) throw new Error('Sheets API ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 200)); return JSON.parse(r.getContentText()).valueRanges; });
    var pad = function (vr, w, n) { var v = (vr && vr.values) || []; for (var i = 0; i < v.length; i++) while (v[i].length < w) v[i].push(''); while (v.length < (n || 0)) { var e = []; for (var k = 0; k < w; k++) e.push(''); v.push(e); } return v; };
    var P = {}; P[PT_TAB] = pad(J[0][0], pc); tabs.forEach(function (t, i) { P[t[0]] = pad(J[0][i + 1], t[2]); });
    if (P[PT_TAB].length < 2) throw new Error('แท็บ กายภาพ ว่าง');
    var n = Math.max(((J[1][0] || {}).values || []).length, ((J[1][1] || {}).values || []).length);
    PT_LGC = { A: pad(J[1][0], 3, n), F: pad(J[1][1], 1, n), JK: pad(J[1][2], 2, n), K: pad(J[1][3], 1, n) };
    PT_PRE = P;
    if (hres && hres.getResponseCode() === 200) try { var hv = JSON.parse(hres.getContentText()).valueRanges, hn = Math.max(((hv[0] || {}).values || []).length, ((hv[1] || {}).values || []).length); if (hn) ptHrPhys_({ A: pad(hv[0], 4, hn), B: pad(hv[1], 3, hn) }); } catch (e) { PT_HRM = null; }
  } catch (e) { PT_PRE = null; PT_LGC = null; console.error('ptPreload ' + (e && e.message || e)); }
}
/* ค่าทั้งแท็บ: จากที่อ่านไว้แล้ว หรืออ่านจากชีต */
var PT_MEMO = null; // แบบเดิม: จำค่าแท็บไว้ใช้ซ้ำหลายเดือนในคำขอเดียว (เฉพาะตอนดู)
/* ชื่อในตารางที่ซื้อแพ็กเกจรายเดือน (Standard 24 ครั้ง/รอบบิล แทน 12) */
function ptPkgN_(br, rows) {
  try {
    var sh = PT_PRE ? null : rosSs_().getSheetByName(PT_APT); if (!PT_PRE && !sh) return [];
    var A = ptVals_(PT_APT, function () { return sh; }).slice(1).filter(function (r) { return r[1] === br && r[8] === 'แพ็กเกจรายเดือน'; }).map(function (r) { return ptNm2_(r[2]); }), o = {};
    if (A.length) rows.forEach(function (x) { var n = x.r[5]; if (x.r[2] === br && x.r[8] === 'คิว' && !(n in o)) { var m = ptNm2_(n); o[n] = A.some(function (a) { return ptSame_(m, a); }); } });
    return Object.keys(o).filter(function (n) { return o[n]; });
  } catch (e) { return []; }
}
function ptVals_(name, tab) {
  var P = PT_PRE || PT_MEMO; if (!P) return tab().getDataRange().getDisplayValues();
  if (!P[name]) P[name] = tab().getDataRange().getDisplayValues();
  return P[name].map(function (r) { return r.slice(); });
}
function ptRows_() {
  var sh = PT_PRE ? null : ptTab_(), v = PT_PRE ? PT_PRE[PT_TAB] : sh.getDataRange().getDisplayValues(), out = [];
  for (var i = 1; i < v.length; i++) { var r = v[i]; if (!r[0]) continue; r[3] = ptT_(r[3]); r[5] = String(r[5]).normalize('NFC'); /* ุ้ กับ ุ้ หน้าตาเหมือนกันแต่คนละรหัส = คนเดียวกัน */ out.push({ row: i + 1, r: r }); }
  return { sh: sh, rows: out };
}
function ptObj_(r) { var m = +r[7] || 20; return { id: r[0], d: r[1], br: r[2], t: r[3], p: r[4], n: r[5], k: /^OT/.test(r[6]) ? 'OT' : 'PT', e: m > 20 || /Extra/i.test(r[6]), m: m, s: r[8] || 'คิว', x: r[9] || '' }; }

/* คอร์ส Extra (17/12/2569, Note): จ่าย 10,000 บาท = 12 ชั่วโมง · หักนาทีเมื่อติ๊ก ✓ คิว Extra (20/30/60) · แท็บ "กายภาพ_คอร์ส"
   นับการใช้เฉพาะวันที่ ≥ วันที่ของรายการคอร์สแรกของคนนั้น (ยอดตั้งต้นที่หัวหน้ากรอก) */
var PT_WAITN = 2;
/* คอร์สที่ยังไม่จ่าย: ลง Extra ขนาด m นาทีเพิ่มได้อีกกี่ครั้ง (ชั่วโมงที่จ่ายแล้วและยังไม่มีคิว + ลงก่อนได้ PT_WAITN ครั้ง) · ไม่มีบิลค้าง = ไม่จำกัด */
function ptWaitRoom_(c, m) {
  if (!c || !c.wait) return 1e9; var pool = Math.max(0, c.left) - (c.sched || 0);
  return pool >= 0 ? Math.floor(pool / m) + Math.max(0, PT_WAITN - (c.wd || 0)) : Math.max(0, PT_WAITN - (c.wd || 0) - Math.ceil(-pool / m));
}
var PT_COURSE = 'กายภาพ_คอร์ส', PT_CH = ['id', 'สาขา', 'คนไข้', 'วันที่จ่าย', 'นาที', 'หมายเหตุ', 'บันทึกโดย', 'บันทึกเมื่อ'];
function ptCourseTab_() {
  var ss = rosSs_(), sh = ss.getSheetByName(PT_COURSE);
  if (!sh) { sh = ss.insertSheet(PT_COURSE); sh.getRange('A:H').setNumberFormat('@'); sh.getRange(1, 1, 1, PT_CH.length).setValues([PT_CH]); sh.setFrozenRows(1); }
  return sh;
}
/* รอบบิลรายคน (17/12/2569, Note: แต่ละคนเริ่มรอบไม่ตรงกัน ดูจาก apartmentery) · แท็บ "กายภาพ_รอบบิล" เติมจาก apartmentery (connector)
   สาขา | ชื่อใน apartmentery | ชื่อจริง | นามสกุล | ห้อง | วันตัดรอบ | เริ่มพัก | สิ้นสุดสัญญา | อัปเดต  → ส่ง [ชื่อจริง, นามสกุล, วันตัดรอบ, ห้อง] */
var PT_ROUND = 'กายภาพ_รอบบิล';
function ptRounds_(br) {
  var sh = PT_PRE ? null : rosSs_().getSheetByName(PT_ROUND); if (!PT_PRE && !sh) return [];
  return ptVals_(PT_ROUND, function () { return sh; }).slice(1).filter(function (r) { return r[0] === br && r[2] && +r[5] >= 1 && +r[5] <= 31; })
    .map(function (r) { return [r[2], r[3], +r[5], r[4]]; });
}
function ptNk_(n) { return String(n || '').replace(/[\u200b-\u200d\u2060\ufeff]/g, '').replace(/\s+/g, '').toLowerCase(); }
function ptCourse_(br, rows, ld) {
  var o = {};
  ptVals_(PT_COURSE, ptCourseTab_).slice(1).forEach(function (r) {
    if (!r[0] || r[1] !== br) return; var k = ptNk_(r[2]);
    var c = o[k] = o[k] || { n: r[2], paid: [], start: r[3], min: 0, used: 0 };
    c.paid.push({ id: r[0], d: r[3], min: +r[4] || 0, note: r[5] }); c.min += +r[4] || 0; if (r[3] < c.start) c.start = r[3];
  });
  ptCourseApt_(br, rows, o);
  /* 22/12/2569: หักตามบันทึกกายภาพจริง (รูปแบบเวลา Extra 20/30/60) เพราะตารางบางสาขามีไม่ครบทุกเดือน · คิว Extra ที่ติ๊ก ✓ เองโดยไม่มีบันทึกวันนั้น นับเพิ่ม */
  var XL = Object.keys(o).length ? ptExtraLog_(br) : [], seen = {};
  Object.keys(o).forEach(function (k) {
    var c = o[k], nm = ptNm2_(c.n); c.last = '';
    XL.forEach(function (l) { if (l[0] < c.start || !ptSame_(nm, ptNm2_(l[1]))) return; c.used += l[2]; seen[k + '|' + l[0]] = 1; if (l[0] > c.last) c.last = l[0]; });
  });
  rows.forEach(function (x) {
    var r = x.r; if (r[2] !== br || r[9] !== 'ทำแล้ว' || ((r[8] || 'คิว') !== 'คิว' && r[8] !== 'สำรอง')) return;
    var m = +r[7] || 20; if (!(m > 20 || /Extra/i.test(r[6]))) return;
    var k = ptNk_(r[5]), c = o[k]; if (c && r[1] >= c.start && !seen[k + '|' + r[1]]) { c.used += m; if (r[1] > c.last) c.last = r[1]; }
  });
  Object.keys(o).forEach(function (k) { o[k].left = o[k].min - o[k].used; o[k].paid.sort(function (a, b) { return a.d < b.d ? -1 : 1; }); });
  /* 1/1/2570 (Note เลือก "ลงก่อนได้ 2 ครั้ง"): บิลที่ยังไม่จ่าย · wd/wm = ครั้ง/นาทีที่ทำไปแล้วตั้งแต่วันที่ในบิล ส่วนที่เกินชั่วโมงที่จ่ายแล้ว */
  Object.keys(o).forEach(function (k) {
    var c = o[k], nm, L, pool; if (!c.wait) return; nm = ptNm2_(c.n); c.wd = c.wm = 0;
    L = XL.filter(function (l) { return l[0] >= c.ws && ptSame_(nm, ptNm2_(l[1])); }).sort(function (a, b) { return a[0] < b[0] ? -1 : 1; });
    pool = Math.max(0, c.left + L.reduce(function (a, l) { return a + l[2]; }, 0));
    L.forEach(function (l) { if (pool >= l[2]) pool -= l[2]; else { c.wd++; c.wm += l[2]; } });
  });
  ptCourseEnd_(br, rows, o, ld, XL);
  return o;
}
/* บันทึกกายภาพทั้งชีต เฉพาะคอลัมน์ที่ใช้ (วันที่ คนไข้ สาขา · รูปแบบเวลา) อ่านครั้งเดียวต่อคำขอ · เดิมอ่าน 4,000 แถว × 19 คอลัมน์ ช้าและเดือนเก่าไม่ครบ */
var PT_LGC = null;
function ptLogCols_() {
  if (PT_LGC) return PT_LGC;
  var sh = SpreadsheetApp.openById(PT_USERS_ID).getSheetByName(PT_LOG_T), n = sh.getLastRow() - 1;
  return (PT_LGC = n < 1 ? { sh: sh, A: [], F: [] } : { sh: sh, A: sh.getRange(2, 2, n, 3).getDisplayValues(), F: sh.getRange(2, 19, n, 1).getDisplayValues() });
}
/* บันทึกกายภาพแบบ Extra ของสาขา ทั้งชีต → [[วันที่, คนไข้, นาที]] (จำ 3 นาที) */
function ptExtraLog_(br) {
  var c = CacheService.getScriptCache(), ck = 'ptxl:' + br, hit = c.get(ck); if (hit) return JSON.parse(hit);
  var out = [];
  try {
    var G = ptLogCols_(), A = G.A, F = G.F;
    A.forEach(function (r, i) {
      var f = String(F[i][0]).match(/Extra\s*\((\d+)/i), m = f && String(r[0]).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (!m || ptLb_(r[2]) !== br) return;
      out.push([m[3] + '-' + ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2), String(r[1]).split(' · ')[0].trim(), +f[1]]);
    });
  } catch (e) { throw new Error('อ่านบันทึกกายภาพไม่ได้ จึงคิดนาทีคอร์สไม่ได้ ลองใหม่อีกครั้ง'); }
  try { c.put(ck, JSON.stringify(out), 180); } catch (e) {}
  return out;
}
/* คอร์สที่ต้องบอก CS: หมดแล้วแต่ยังทำ/ยังมีคิวอยู่ หรือคาดว่าหมดภายใน 7 วัน (Note 22/12) */
var PT_SOON = 7;
function ptCourseSoon_(C) {
  var td = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd'), lim = ptAddD_(td, PT_SOON), ago = ptAddD_(td, -14);
  return Object.keys(C).map(function (k) { return C[k]; }).filter(function (c) { return c.left <= 0 ? (c.sched > 0 || c.last >= ago) : (c.end && c.end <= lim); })
    .map(function (c) { return { n: c.n, left: c.left, end: c.left <= 0 ? '' : c.end }; }).sort(function (a, b) { return a.end < b.end ? -1 : 1; });
}
function ptSoonC_(br, fresh) { var c = CacheService.getScriptCache(), k = 'ptsoon:' + br, h = fresh ? null : c.get(k); if (h) return JSON.parse(h); var L = ptCourseSoon_(ptCourse_(br, ptRows_().rows, null)); try { c.put(k, JSON.stringify(L), 600); } catch (e) {} return L; }
function ptAddD_(s, k) { var t = new Date(s + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + k); return Utilities.formatDate(t, 'UTC', 'yyyy-MM-dd'); }
/* 22/12/2569 (Note "เริ่มทำบนเทสเลย"): คอร์ส Extra จากบิล apartmentery · งานตั้งเวลาวันละครั้งของ Claude อ่านบิล (อ่านอย่างเดียว) แล้วเขียนแท็บ "กายภาพ_คอร์ส_apt"
   รายการบิล | สาขา | คนไข้ (apartmentery) | ห้อง | วันที่บิล | รายการ | บาท | นาที | ชนิด (Extra/แพ็กเกจรายเดือน/ไม่ใช่คอร์ส/ไม่แน่ใจ) | สถานะบิล | เลขบิล | ดึงเมื่อ
   Note: 900 บาท = 60 นาที · 10,000 บาท = 720 นาที · หักตามที่ทำจริง 20/30/60 นาที · จับคู่ชื่อกับคนไข้ในตารางสาขาเดียวกัน (ptSame_) */
var PT_APT = 'กายภาพ_คอร์ส_apt';
function ptAptRows_(br) {
  var sh = PT_PRE ? null : rosSs_().getSheetByName(PT_APT); if (!PT_PRE && !sh) return [];
  return ptVals_(PT_APT, function () { return sh; }).slice(1).filter(function (r) { return r[0] && r[1] === br && r[8] === 'Extra' && +r[7] > 0; });
}
function ptCourseApt_(br, rows, o) {
  var A = ptAptRows_(br); if (!A.length) return;
  var names = {}; rows.forEach(function (x) { var r = x.r; if (r[2] === br && r[5] && (r[8] === 'คิว' || r[8] === 'สำรอง')) names[r[5]] = 1; });
  var cand = Object.keys(names).map(function (n) { return { n: n, nm: ptNm2_(n) }; });
  A.forEach(function (r) {
    var nm = ptNm2_(r[2]), hit = cand.filter(function (c) { return ptSame_(c.nm, nm); });
    if (hit.length !== 1) hit = hit.filter(function (c) { return c.nm.l && nm.l && (c.nm.l.indexOf(nm.l) === 0 || nm.l.indexOf(c.nm.l) === 0); });
    if (hit.length > 1) hit = hit.sort(function (a, c) { return c.nm.l.length - a.nm.l.length; }).slice(0, 1);
    var n = hit.length === 1 ? hit[0].n : String(r[2]).replace(PT_PFX_RE, '').trim(), k = ptNk_(n);
    var c = o[k] = o[k] || { n: n, paid: [], start: r[4], min: 0, used: 0 };
    if (c.paid.some(function (p) { return p.id === r[0]; })) return;
    /* 22/12/2569 (Note: มีใบเสร็จแล้วค่อยเพิ่มชั่วโมง): บิลที่ยังไม่จ่ายครบแสดงไว้ แต่ยังไม่นับนาที */
    var ok = r[9] === 'paid', mn = ok ? +r[7] : 0;
    c.paid.push({ id: r[0], d: r[4], min: mn, note: r[5] + ' (' + r[6] + ' บาท, apartmentery' + (ok ? '' : ' ยังไม่จ่าย รอใบเสร็จ ' + (+r[7] / 60) + ' ชม. ยังไม่นับ') + ')' }); c.min += mn; if (!ok) { c.wait = (c.wait || 0) + +r[7]; if (!c.ws || r[4] < c.ws) c.ws = r[4]; }
    if (r[4] < c.start) c.start = r[4];
    c.apt = 1; if (hit.length !== 1) c.nomatch = 1;
  });
}
/* วันที่คาดว่าคอร์สหมด = เดินตามคิว Extra ที่ยังไม่ทำในตาราง (วันนี้เป็นต้นไป) จนนาทีคงเหลือไม่พอ */
function ptCourseEnd_(br, rows, o, ld, XL) {
  var td = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd'), fut = {};
  rows.forEach(function (x) {
    var r = x.r; if (r[2] !== br || r[1] < td || r[9] || (ld && ld[r[0]]) || (r[8] || 'คิว') !== 'คิว') return;
    var m = +r[7] || 20; if (!(m > 20 || /Extra/i.test(r[6]))) return;
    (fut[ptNk_(r[5])] = fut[ptNk_(r[5])] || []).push({ d: r[1], m: m });
  });
  Object.keys(o).forEach(function (k) {
    var c = o[k], left = c.left, F = (fut[k] || []).sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    c.sched = F.reduce(function (a, f) { return a + f.m; }, 0);
    if (left <= 0) { c.end = td; return; }
    if (!F.length) { /* ไม่มีคิว Extra ข้างหน้า → ประมาณจากที่ทำจริง 14 วันล่าสุด */
      var ago = ptAddD_(td, -14), nm = ptNm2_(c.n), r14 = (XL || []).reduce(function (a, l) { return a + (l[0] >= ago && ptSame_(nm, ptNm2_(l[1])) ? l[2] : 0); }, 0);
      if (r14) c.end = ptAddD_(td, Math.floor(left / (r14 / 14))); return;
    }
    for (var i = 0; i < F.length; i++) { left -= F[i].m; if (left < 0) { c.end = F[i].d; return; } }
  });
}

/* ช่องที่รวมกัน: แนวนอนเติมค่าให้ทุกคอลัมน์ · แนวตั้งเก็บเฉพาะแถวบน แล้วคืนจำนวนแถว (span) ไว้คิดเวลา */
function ptUnmerge_(rng, v) {
  var span = {};
  rng.getMergedRanges().forEach(function (m) {
    var r0 = m.getRow() - 1, c0 = m.getColumn() - 1, nr = m.getNumRows(), nc = m.getNumColumns(), val = (v[r0] || [])[c0] || '';
    for (var r = r0; r < r0 + nr; r++) for (var c = c0; c < c0 + nc; c++) { if (!v[r]) continue; v[r][c] = r === r0 ? val : ''; }
    if (nr > 1) for (var c2 = c0; c2 < c0 + nc; c2++) span[r0 + ':' + c2] = nr;
  });
  return span;
}

/* ศรีนครินทร์: แต่ละวัน = 4 คอลัมน์ ["Time" | นักกายภาพ ×3] วางเรียงแนวนอน 7 วัน/สัปดาห์
   แถวหัว: Time | "Monday 7" · แถวถัดไป: PT | กอ | ใบพลู | PTปลาย · แถวเวลา "09.00-09.30 น." … "16.30-17.00 น." (12.00-13.00 = พักเที่ยง)
   ช่อง: "สุณีย์ 30 นาที", "สถาพร 1 ชั่วโมง OPD", "ประเมินวัลลภา", "กิจกรรมกลุ่ม"
   ใต้ตาราง: แถวว่าง = วันหยุด/ลา ("ใบพลูหยุด" ไม่ดึง, "ใบพลูลาป่วย"/"กอนักขัตฤกษ์" = ลา) · "ไปพบแพทย์" = สำรอง · "กลับบ้าน" ไม่ดึง
   คอลัมน์ A–B ข้างตาราง (รายชื่อซ้ำทุกสัปดาห์) ไม่ดึง */
function ptParseSri_(ym, br) {
  var src = PT_SRC2[br]; if (!src) return [];
  var y = +ym.slice(0, 4), mo = +ym.slice(5, 7), mname = PT_MONF[mo - 1], sh = null;
  SpreadsheetApp.openById(src.id).getSheets().forEach(function (s) {
    if (sh) return; var t = s.getName().replace(/\s+/g, ' ').trim(); if (t.indexOf(mname) !== 0) return;
    var yr = +((t.match(/(\d{4})/) || [])[1] || 0); if (yr > 2400) yr -= 543;
    if ((yr || src.y) === y) sh = s;
  });
  if (!sh) return [];
  var rng = sh.getDataRange(), v = rng.getDisplayValues(), span = ptUnmerge_(rng, v);
  return ptParseSriV_(v, span, y, mo, br, function () { return Utilities.getUuid().slice(0, 8); });
}
function ptParseSriV_(v, span, y, mo, br, uid) {
  var out = [], pad = function (n) { return (n < 10 ? '0' : '') + n; }, wk = 0, seenHi = false;
  for (var i = 0; i < v.length; i++) {
    var row = v[i] || [], blocks = [];
    for (var c = 0; c < row.length; c++) if (/^time$/i.test(String(row[c]).trim())) blocks.push(c);
    if (!blocks.length) continue;
    var phRow = v[i + 1] || [], days = [];
    blocks.forEach(function (tc) {
      var dm = String(row[tc + 1] || '').match(/(\d{1,2})\s*$/); if (!dm) return;
      var dn = +dm[1], yy = y, mm = mo;
      if (wk === 0 && dn > 20) { mm--; if (!mm) { mm = 12; yy--; } }
      else if (seenHi && dn < 10) { mm++; if (mm > 12) { mm = 1; yy++; } }
      if (dn >= 20 && mm === mo) seenHi = true;
      if (yy !== y || mm !== mo) return;
      var cols = [];
      for (var k = 1; k <= 3; k++) {
        var ph = String(phRow[tc + k] || '').trim(); if (!ph) continue;
        cols.push({ c: tc + k, p: ph.replace(/\b(OT|PT)\b/ig, '').replace(/\s+/g, ' ').trim() || ph, k: /\bOT\b/i.test(ph) ? 'OT' : 'PT' });
      }
      days.push({ tc: tc, d: y + '-' + pad(mo) + '-' + pad(dn), cols: cols });
    });
    wk++;
    var r = i + 2;
    for (; r < v.length; r++) {
      var rw = v[r] || [], tc0 = blocks[0], a = String(rw[tc0] || '').trim();
      if (blocks.some(function (tc) { return /^time$/i.test(String(rw[tc] || '').trim()); })) break;
      var tm = a.match(/^(\d{1,2})[.:](\d{2})/), mode = tm ? (+tm[1] === 12 ? '' : 'q') : /ไปพบแพทย์/.test(a) ? 's' : a ? '' : 'l';
      days.forEach(function (dy) {
        for (var k = 1; k <= 3; k++) {
          var raw = String(rw[dy.tc + k] || '').trim(); if (!raw) continue;
          var lv = raw.replace(/\s+/g, '').match(/^(.+?)(ลาป่วย|ลากิจ|ลาพักร้อน|นักขัตฤกษ์|นักขัตร|หยุด)$/);
          if (lv) {
            if (lv[2] === 'หยุด') continue;
            var lt = /นักขัต/.test(lv[2]) ? 'ลานักขัตร' : lv[2];
            out.push([uid(), dy.d, br, '', lv[1], lt, '', '0', 'ลา', '', raw, 'นำเข้า', '']); continue;
          }
          if (mode !== 'q' && mode !== 's') continue;
          var col = null; dy.cols.forEach(function (x) { if (x.c === dy.tc + k) col = x; });
          if (!col) continue;
          var st = mode === 's' ? 'สำรอง' : 'คิว', t = mode === 'q' ? pad(+tm[1]) + '.' + tm[2] : '', kk = col.k, m = 20, n = raw, typ;
          if (/กิจกรรมกลุ่ม|ประชุม/.test(raw)) st = 'กลุ่ม';
          else {
            if (/1\s*ชั่วโมง|1\s*ชม|60\s*นาที/.test(raw)) m = 60; else if (/30\s*นาที/.test(raw)) m = 30;
            else if ((span[r + ':' + (dy.tc + k)] || 1) >= 2 && st === 'คิว') m = 60;
            if (/\bOT\b/i.test(raw)) kk = 'OT';
            n = raw.replace(/\d+\s*(นาที|ชั่วโมง|ชม\.?)/g, '').replace(/\b(OT|PT|OPD)\b/ig, '').replace(/\*/g, '').replace(/^ประเมิน\s*/, '').replace(/\s+/g, ' ').trim();
            if (!n) continue;
            if (/^ประเมิน/.test(raw)) typ = kk + ' ประเมิน';
          }
          out.push([uid(), dy.d, br, t, col.p, n, typ || kk, String(m), st, '', raw, 'นำเข้า', '']);
        }
      });
    }
    i = r - 1;
  }
  return out;
}

/* ดึงเดือนหนึ่งจากชีตเดิมของสาขา → รายการแถวของแท็บกายภาพ */
function ptParse_(ym, br) {
  if (PT_SRC2[br]) return ptParseSri_(ym, br);
  var id = PT_SRC[br]; if (!id) return [];
  var y = +ym.slice(0, 4), mo = +ym.slice(5, 7), want = PT_MON[mo - 1] + String((y + 543) % 100);
  var src = SpreadsheetApp.openById(id), sh = null;
  src.getSheets().forEach(function (s) { if (!sh && s.getName().replace(/[\s.]/g, '') === want) sh = s; });
  if (!sh) return [];
  var rng = sh.getDataRange(), v = rng.getDisplayValues(), span = {};
  // ช่องที่รวมกัน: แนวนอนเติมค่าให้ทุกคอลัมน์ (หัววัน, กิจกรรมกลุ่ม) · แนวตั้งเก็บเฉพาะแถวบน แล้วจำจำนวนแถวไว้คิดเวลา
  rng.getMergedRanges().forEach(function (m) {
    var r0 = m.getRow() - 1, c0 = m.getColumn() - 1, nr = m.getNumRows(), nc = m.getNumColumns(), val = (v[r0] || [])[c0] || '';
    for (var r = r0; r < r0 + nr; r++) for (var c = c0; c < c0 + nc; c++) { if (!v[r]) continue; v[r][c] = r === r0 ? val : ''; }
    if (nr > 1) for (var c2 = c0; c2 < c0 + nc; c2++) span[r0 + ':' + c2] = nr;
  });
  var out = [], i = 0, pad = function (n) { return (n < 10 ? '0' : '') + n; };
  while (i < v.length) {
    if (!/^time/i.test(String(v[i][0]).trim())) { i++; continue; }
    var wk = +((String(v[i][1]).match(/week\s*(\d+)/i) || [])[1] || 0), dayRow = v[i + 1] || [], phRow = v[i + 2] || [], cols = [];
    for (var c = 1; c < dayRow.length; c++) {
      var dm = String(dayRow[c]).match(/(\d{1,2})\s*$/), ph = String(phRow[c] || '').trim();
      if (!dm || !ph) continue;
      var dn = +dm[1], yy = y, mm = mo;
      if (wk <= 1 && dn > 20) { mm--; if (!mm) { mm = 12; yy--; } }
      else if (wk >= 4 && dn < 10) { mm++; if (mm > 12) { mm = 1; yy++; } }
      if (yy !== y || mm !== mo) continue;
      var kind = /\bOT\b/i.test(ph) ? 'OT' : 'PT', name = ph.replace(/\b(OT|PT)\b/ig, '').trim() || 'OT';
      cols.push({ c: c, d: y + '-' + pad(mo) + '-' + pad(dn), p: name, k: kind });
    }
    var r = i + 3, stand = false;
    for (; r < v.length; r++) {
      var a = String(v[r][0]).trim();
      if (/^time/i.test(a)) break;
      var tm = a.match(/^(\d{1,2})[.:](\d{2})/), t = '';
      if (tm && +tm[1] < 17 && !stand) t = pad(+tm[1]) + '.' + tm[2];
      else if (tm || a === 'ไปพบแพทย์' || a === '') stand = true;
      else break; // หมายเหตุใต้ตาราง
      cols.forEach(function (col) {
        var raw = String(v[r][col.c] || '').trim();
        if (!raw || /update|progression/i.test(raw)) return;
        var lv = raw.match(/^(.+?)\s*(ลาป่วย|ลากิจ|ลาพักร้อน|ลานักขัตร|นักขัตร|ลา)\s*$/);
        if (lv) { // วันลาของนักกายภาพ (เช่น "ก้อง ลาพักร้อน", "มิน นักขัตร")
          var lt = lv[2] === 'นักขัตร' ? 'ลานักขัตร' : lv[2] === 'ลา' ? 'ลากิจ' : lv[2];
          out.push([Utilities.getUuid().slice(0, 8), col.d, br, '', lv[1].trim(), lt, '', '0', 'ลา', '', raw, 'นำเข้า', '']); return;
        }
        var s = stand ? 'สำรอง' : 'คิว', n = raw, k = col.k, m = 20;
        if (/กิจกรรมกลุ่ม|ประชุม/.test(raw)) { s = 'กลุ่ม'; }
        else {
          if (/1\s*ชม|60\s*นาที/.test(raw)) m = 60; else if (/30\s*นาที|30$/.test(raw.replace(/\s+/g, ''))) m = 30;
          if ((span[r + ':' + col.c] || 1) >= 2 && !stand) m = 60;
          if (/\bOT\b/i.test(raw)) k = 'OT'; else if (/\bPT\b/i.test(raw)) k = 'PT';
          n = raw.replace(/\d{1,2}[.:]\d{2}/g, '').replace(/\d+\s*(นาที|โมง|ชม\.?)/g, '').replace(/30\s*$/, '').replace(/\b(OT|PT)\b/ig, '').replace(/\*/g, '').replace(/\s+/g, ' ').trim();
          if (!n) return;
        }
        out.push([Utilities.getUuid().slice(0, 8), col.d, br, stand ? '' : t, col.p, n, k, String(m), s, '', raw, 'นำเข้า', '']);
      });
    }
    i = r;
  }
  return out;
}

/* 📥 นำเข้าจาก Google Sheet (20/12/2569 Note: "เริ่มทำเลย" · ทั้ง 3 สาขาใช้เทมเพลตเดียวกัน)
   ไฟล์แม่แบบ PT_TPL_ID แท็บชื่อสาขา · บล็อกรายสัปดาห์: แถว "วันที่" (ช่องรวม 4 คอลัมน์ "จันทร์ 4/1/70") → แถว "นักกายภาพ →" → แถวเวลา "09.00-09.30 น." → แถว "สำรอง/ลา"
   ช่อง: ชื่อคนไข้ = Standard · +Ex20/Ex30/Ex60 = Extra · "กลุ่ม" = กิจกรรมกลุ่ม 1 ชม. · +ประเมิน · แถวสำรอง: หยุด/ลาพักร้อน/ลาป่วย/ลากิจ/นักขัตฤกษ์ = วันลาของนักกายภาพคอลัมน์นั้น
   rosterPtImport mode: read (อ่านสัปดาห์ที่เปิด ไม่เขียน) · apply (เพิ่ม/ลบตามที่หัวหน้าเลือกในหน้าตัวอย่าง) · undo (ย้อนการนำเข้าล่าสุดของสาขา)
   ประวัติในแท็บ "กายภาพ_นำเข้า" (id|เวลา|สาขา|สัปดาห์|โดย|เพิ่ม|ลบ|ย้อนแล้ว) · คิวที่ ✓ ทำแล้ว/งด และวันลา ไม่ลบ */
var PT_TPL_ID = '1gcnvldhTy2W2OjtcKutgIMRSbT3XZuD8uu1XY2dXKf4', PT_IMP = 'กายภาพ_นำเข้า', PT_IMP_H = ['id', 'เวลา', 'สาขา', 'สัปดาห์', 'โดย', 'เพิ่ม', 'ลบ', 'ย้อนแล้ว'];
function ptImpTab_() {
  var ss = rosSs_(), sh = ss.getSheetByName(PT_IMP);
  if (!sh) { sh = ss.insertSheet(PT_IMP); sh.getRange('A:H').setNumberFormat('@'); sh.getRange(1, 1, 1, PT_IMP_H.length).setValues([PT_IMP_H]); sh.setFrozenRows(1); }
  return sh;
}
function ptTplDate_(s) { // "จันทร์ 4/1/70" → 2027-01-04 (ปี พ.ศ. 2 หรือ 4 หลัก หรือ ค.ศ.)
  var m = String(s || '').match(/(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{2,4})/); if (!m) return '';
  var y = +m[3]; if (y < 100) y += 2500; if (y > 2400) y -= 543;
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  return +m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31 ? y + '-' + pad(+m[2]) + '-' + pad(+m[1]) : '';
}
function ptTplCell_(raw) { // แปลงข้อความในช่อง → {n,k,e,m,s} หรือ null
  var x = String(raw || '').replace(/\s+/g, ' ').trim(); if (!x || /^พักเที่ยง/.test(x) || x === '-') return null;
  var lv = x.replace(/\s/g, '');
  if (/^(หยุด|วันหยุด)$/.test(lv)) return { s: 'ลา', n: 'วันหยุด' };
  if (/^(ลาพักร้อน|ลาป่วย|ลากิจ)$/.test(lv)) return { s: 'ลา', n: lv };
  if (/^(ลา)?นักขัต/.test(lv)) return { s: 'ลา', n: 'ลานักขัตร' };
  if (/^(กิจกรรม)?กลุ่ม/.test(lv)) return { s: 'กลุ่ม', n: 'กิจกรรมกลุ่ม', k: 'PT', e: false, m: 60 };
  var m = 20, e = false, ev = x.match(/\bEx(?:tra)?\s*(20|30|60)\b/i);
  if (ev) { e = true; m = +ev[1]; } else if (/\bEx(?:tra)?\b/i.test(x)) { e = true; m = 30; }
  var k = /ประเมิน/.test(x) ? 'PT ประเมิน' : 'PT';
  var n = x.replace(/\bEx(?:tra)?\s*(20|30|60)?\b/ig, '').replace(/ประเมิน/g, '').replace(/\b(Std|Standard|PT)\b/ig, '').replace(/\s+/g, ' ').trim();
  return n ? { s: 'คิว', n: n, k: k, e: e, m: m } : null;
}
function ptTplRead_(br, mon) { // อ่านเฉพาะ 7 วันจากวันจันทร์ mon
  var ss = SpreadsheetApp.openById(PT_TPL_ID), sh = null, want = String(br).replace(/\s/g, '');
  ss.getSheets().forEach(function (x) { if (!sh && x.getName().replace(/\s/g, '') === want) sh = x; });
  if (!sh) throw new Error('ไม่พบแท็บ "' + br + '" ในไฟล์แม่แบบ');
  var days = {}; for (var i = 0; i < 7; i++) days[ptIsoU_(new Date(mon.getTime() + i * 864e5))] = 1;
  var v = sh.getDataRange().getDisplayValues(), out = [], warn = [], found = 0;
  for (var r = 0; r < v.length; r++) {
    if (String(v[r][0]).trim() !== 'วันที่') continue;
    var cols = [], cur = '';
    for (var c = 1; c < v[r].length; c++) { var dd = ptTplDate_(v[r][c]); if (dd) cur = dd; else if (String(v[r][c]).trim()) cur = ''; if (cur) cols.push({ c: c, d: cur }); }
    cols = cols.filter(function (o) { return days[o.d]; }); if (!cols.length) continue;
    var ph = v[r + 1] || []; if (!/^นักกายภาพ/.test(String(ph[0]).trim())) { warn.push('แถว ' + (r + 2) + ' ไม่ใช่แถวนักกายภาพ'); continue; }
    cols.forEach(function (o) { o.p = String(ph[o.c] || '').replace(/\s+/g, ' ').trim(); });
    found++;
    for (var q = r + 2; q < v.length; q++) {
      var a = String(v[q][0]).trim(); if (!a || a === 'วันที่' || /^สัปดาห์/.test(a)) break;
      var tm = a.match(/^(\d{1,2})[.:](\d{2})/), res = /^สำรอง/.test(a);
      if (!tm && !res) continue;
      var t = tm ? ('0' + tm[1]).slice(-2) + '.' + tm[2] : '';
      cols.forEach(function (o) {
        var raw = String(v[q][o.c] || '').trim(), it = ptTplCell_(raw); if (!it) return;
        if (!o.p) { warn.push(o.d + ' ' + (t || 'สำรอง') + ' "' + raw + '" ไม่มีชื่อนักกายภาพหัวคอลัมน์'); return; }
        if (it.s === 'ลา') { out.push({ d: o.d, t: '', p: o.p, n: it.n, k: 'PT', e: false, m: 0, s: 'ลา', raw: raw, cell: sh.getName() + '!' + ptA1_(q, o.c) }); return; }
        out.push({ d: o.d, t: res ? '' : t, p: o.p, n: it.n, k: it.k, e: it.e, m: it.m, s: res && it.s === 'คิว' ? 'สำรอง' : it.s, raw: raw, cell: sh.getName() + '!' + ptA1_(q, o.c) });
      });
    }
  }
  return { items: out, warn: warn, found: found, tab: sh.getName() };
}
function ptA1_(r, c) { var s = '', n = c + 1; while (n) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s + (r + 1); }
function ptImport_(b, who, D2) {
  var br = rosBr_(b.br || 'พระราม 3'), mon = ptMonday_(b.mon), wk = ptIsoU_(mon), now = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm');
  var days = {}; for (var i = 0; i < 7; i++) days[ptIsoU_(new Date(mon.getTime() + i * 864e5))] = 1;
  var ih = ptImpTab_();
  if (b.mode === 'read') { var R = ptTplRead_(br, mon); var last = ih.getDataRange().getDisplayValues().slice(1).filter(function (r) { return r[2] === br && !r[7] && !/^แผน/.test(r[3]); }).pop(); return { ok: true, br: br, mon: wk, items: R.items, warn: R.warn, found: R.found, tab: R.tab, src: 'https://docs.google.com/spreadsheets/d/' + PT_TPL_ID + '/edit', last: last ? { id: last[0], at: last[1], wk: last[3], by: last[4] } : null }; }
  if (b.mode === 'undo') {
    var hv = ih.getDataRange().getDisplayValues(), hi = -1;
    for (var h = hv.length - 1; h >= 1; h--) if (hv[h][2] === br && !hv[h][7] && !/^แผน/.test(hv[h][3])) { hi = h; break; }
    if (hi < 0) throw new Error('ไม่มีการนำเข้าที่ย้อนได้');
    var addIds = JSON.parse(hv[hi][5] || '[]'), back = JSON.parse(hv[hi][6] || '[]'), idset = {}; addIds.forEach(function (x) { idset[x] = 1; });
    var gone = D2.rows.filter(function (x) { return idset[x.r[0]]; }).sort(function (a, c) { return c.row - a.row; });
    gone.forEach(function (x) { D2.sh.deleteRow(x.row); });
    if (back.length) { ptRoom_(D2.sh, back.length); D2.sh.getRange(D2.sh.getLastRow() + 1, 1, back.length, PT_H.length).setNumberFormat('@').setValues(back); }
    ih.getRange(hi + 1, 8).setValue('ย้อนแล้ว ' + now + ' ' + (who.name || who.sub)); SpreadsheetApp.flush();
    rosLog_(who, 'ย้อนการนำเข้าตารางกายภาพ', br + ' สัปดาห์ ' + hv[hi][3] + ' ลบ ' + gone.length + ' คืน ' + back.length);
    return { ok: true, removed: gone.length, restored: back.length, wk: hv[hi][3] };
  }
  if (b.mode !== 'apply') return { ok: false, error: 'mode ไม่ถูกต้อง' };
  var add = (b.add || []).slice(0, 600), del = (b.del || []).slice(0, 600), rows = [], ids = [], removed = [];
  add.forEach(function (f) {
    var d = String(f.d || ''), n = String(f.n || '').replace(/\s+/g, ' ').trim().slice(0, 80), p = String(f.p || '').replace(/\s+/g, ' ').trim().slice(0, 30);
    if (!days[d] || !n || !p) return;
    var s = ['สำรอง', 'กลุ่ม', 'ลา'].indexOf(f.s) >= 0 ? f.s : 'คิว';
    if (s === 'ลา' && ['ลาป่วย', 'ลากิจ', 'ลาพักร้อน', 'ลานักขัตร', 'วันหยุด'].indexOf(n) < 0) return;
    var tt = s === 'สำรอง' || s === 'ลา' ? '' : ptT_(f.t); if (tt && !/^\d{2}\.\d{2}$/.test(tt)) return;
    var k = s === 'ลา' ? '' : (/ประเมิน/.test(f.k) ? 'PT ประเมิน' : 'PT') + (f.e ? ' Extra' : ''), m = s === 'ลา' ? '0' : String([20, 30, 60].indexOf(+f.m) >= 0 ? +f.m : 20);
    var id = Utilities.getUuid().slice(0, 8); ids.push(id);
    rows.push([id, d, br, tt, p, n, k, m, s, '', 'ชีต ' + String(f.cell || '').slice(0, 40), who.name || who.sub, now]);
  });
  var dset = {}; del.forEach(function (x) { dset[String(x)] = 1; });
  var dl = D2.rows.filter(function (x) { var r = x.r; return dset[r[0]] && r[2] === br && days[r[1]] && r[8] !== 'ลา' && r[9] !== 'ทำแล้ว' && r[9] !== 'งด'; }).sort(function (a, c) { return c.row - a.row; });
  dl.forEach(function (x) { removed.push(x.r.slice(0, PT_H.length)); D2.sh.deleteRow(x.row); });
  if (rows.length) { ptRoom_(D2.sh, rows.length); D2.sh.getRange(D2.sh.getLastRow() + 1, 1, rows.length, PT_H.length).setNumberFormat('@').setValues(rows); }
  var hid = Utilities.getUuid().slice(0, 8);
  ih.appendRow([hid, now, br, wk, who.name || who.sub, JSON.stringify(ids), JSON.stringify(removed), '']); ih.getRange(ih.getLastRow(), 1, 1, PT_IMP_H.length).setNumberFormat('@');
  SpreadsheetApp.flush();
  rosLog_(who, 'นำเข้าตารางกายภาพจากชีต', br + ' สัปดาห์ ' + wk + ' เพิ่ม ' + rows.length + ' ลบ ' + removed.length);
  return { ok: true, id: hid, added: rows.length, removed: removed.length, list: rows.map(function (r) { return ptObj_(r); }), delIds: removed.map(function (r) { return r[0]; }) };
}

/* 18/12/2569 (Note): เทียบ "บันทึกกายภาพ" (/physio/) กับตารางกายภาพ ย้อน 7 วัน รวมวันนี้ · ไม่ตรงแจ้งที่หน้า home ให้หัวหน้ากายภาพ/แอดมิน เพราะมีผลตอนคิดเงิน
   ตรง = วันเดียวกัน + คนไข้คนเดียวกัน + ชนิด (PT/OT) + รูปแบบเวลา · คิวที่ งด / วันลา / กลุ่ม ไม่นับ · สำรองนับเมื่อติ๊ก ✓ · บันทึก "ไม่ได้ทำ" ถือว่าครบคิวนั้น
   วันนี้: คิวที่ยังไม่ถึงเวลา ยังไม่เตือน · เช็คเฉพาะวัน+สาขาที่มีตาราง (Victory ยังไม่มีตาราง) */
var PT_LOG_T = 'บันทึกกายภาพ';
/* 22/12/69 Note "แก้อนุฯ": บันทึกกายภาพลงสาขาว่า Victory แต่ตารางใช้ อนุสาวรีย์ → เทียบเป็นชื่อเดียวกัน */
function ptLb_(x) { x = String(x || '').trim(); return /^victory$/i.test(x) ? 'อนุสาวรีย์' : x; }
/* 22/12/2569: รับ "คุุณ" (สระอุซ้ำในทะเบียน) และยศตำรวจ/ทหาร ให้บันทึกจับคู่กับคิวได้ */
var PT_PFX_RE = /^(ค\u0e38+ณ|นางสาว|นาง|นาย|น\.ส\.|ด\.ญ\.|ด\.ช\.|mrs?\.?|ms\.?|miss|พระ|พ\.ต\.อ\.|พล\.[^ ]*)\s*/i;
function ptNm2_(n) { var s = String(n || '').split(' · ')[0].replace(/[\u200b-\u200d\u2060\ufeff]/g, '').replace(/([\u0e48-\u0e4c])([\u0e31\u0e34-\u0e3a\u0e47])/g, '$2$1').replace(/\s+/g, ' ').trim().toLowerCase().replace(PT_PFX_RE, '').trim(); var i = s.indexOf(' '); return i < 0 ? { f: s, l: '' } : { f: s.slice(0, i), l: s.slice(i + 1).replace(/\s+/g, '') }; }
/* ชื่อพิมพ์สลับตัวอักษร (เช่น เฉลิมเกียรติ/เฉลิมเกีรยติ) ถือว่าคนเดียวกันถ้ายาว ≥ 5 ตัวและใช้ตัวอักษรชุดเดียวกัน */
function ptSrt_(x) { return x.split('').sort().join(''); }
function ptSame_(a, b) { return (a.f === b.f || (a.f.length >= 5 && ptSrt_(a.f) === ptSrt_(b.f))) && (!a.l || !b.l || a.l.indexOf(b.l) === 0 || b.l.indexOf(a.l) === 0); }
function ptFmt_(o, kind) { if (/ประเมิน/.test(kind)) return ''; return o.m >= 60 ? 'Extra (60 นาที)' : o.m >= 30 ? 'Extra (30 นาที)' : /Extra/i.test(kind) ? 'Extra (20 นาที)' : 'Standard'; }
function ptCheck_(b) {
  var br = rosBr_(b.br || 'พระราม 3'), days = Math.min(Math.max(+b.days || 7, 1), 31), tz = 'Asia/Bangkok', now = new Date();
  var today = Utilities.formatDate(now, tz, 'yyyy-MM-dd'), hhmm = Utilities.formatDate(now, tz, 'HH.mm');
  var from = Utilities.formatDate(new Date(now.getTime() - (days - 1) * 864e5), tz, 'yyyy-MM-dd');
  var ck = 'ptck:' + br + ':' + days + ':' + today, c = CacheService.getScriptCache(), hit = b.fresh ? null : c.get(ck);
  if (hit) return JSON.parse(hit);
  var sch = {}, any = false;
  ptRows_().rows.forEach(function (x) {
    var r = x.r; if (r[2] !== br || r[1] < from || r[1] > today) return;
    var o = ptObj_(r); if (o.s === 'ลา' || o.s === 'กลุ่ม' || o.x === 'งด' || (o.s === 'สำรอง' && o.x !== 'ทำแล้ว') || !o.n) return;
    any = true; (sch[o.d] = sch[o.d] || []).push({ id: o.id, d: o.d, t: o.t, p: o.p, n: o.n, nm: ptNm2_(o.n), k: o.k, f: ptFmt_(o, r[6]), x: o.x });
  });
  var out = { ok: true, show: true, br: br, from: from, to: today, at: Utilities.formatDate(now, tz, 'yyyy-MM-dd HH:mm'), checked: Object.keys(sch).sort(), missing: [], extra: [], diff: [] };
  if (!any) { out.noSchedule = true; c.put(ck, JSON.stringify(out), 180); return out; }
  var sh = SpreadsheetApp.openById(PT_USERS_ID).getSheetByName(PT_LOG_T), last = sh.getLastRow(), n0 = Math.max(2, last - 3000);
  var v = last >= 2 ? sh.getRange(n0, 1, last - n0 + 1, 19).getDisplayValues() : [], logs = {};
  v.forEach(function (r) {
    var m = String(r[1]).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (!m || ptLb_(r[3]) !== br) return;
    var d = m[3] + '-' + ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2); if (!sch[d]) return;
    (logs[d] = logs[d] || []).push({ id: r[0], d: d, n: String(r[2]).split(' · ')[0].trim(), nm: ptNm2_(r[2]), k: String(r[17]).trim() || 'PT', f: String(r[18]).trim() || 'Standard', at: String(r[16]).slice(-8, -3) });
  });
  Object.keys(sch).forEach(function (d) {
    var L = logs[d] || [];
    ptMatch_(sch[d], L); // PtDiff.gs · กติกาเดียวกับเครื่องหมาย ≠ ในตาราง
    sch[d].forEach(function (s) {
      var l = s.l; if (l && s.ok) return;
      if (l) out.diff.push({ d: d, t: s.t, p: s.p, n: s.n, want: s.k + ' ' + s.f, got: l.k + ' ' + l.f });
      else if (!(d === today && s.t > hhmm)) out.missing.push({ d: d, t: s.t, p: s.p, n: s.n, want: s.k + (s.f ? ' ' + s.f : ' ประเมิน') });
    });
    L.forEach(function (l) { if (!l.u && l.f !== 'ไม่ได้ทำ') out.extra.push({ d: d, n: l.n, got: l.k + ' ' + l.f, at: l.at }); });
  });
  var srt = function (a, b) { return a.d === b.d ? String(a.t || a.at || '').localeCompare(String(b.t || b.at || '')) : (a.d < b.d ? 1 : -1); };
  out.missing.sort(srt); out.extra.sort(srt); out.diff.sort(srt);
  try { c.put(ck, JSON.stringify(out), 180); } catch (e) {}
  return out;
}
/* 18/12/2569 (Note ส่งรูปจากน้อง: สรุปรายคนไข้ช่องว่างหมด) · นักกายภาพบันทึกใน /physio/ ไม่ได้ติ๊ก ✓ ในตาราง
   → คิว/สำรองที่ยังไม่ติ๊ก และมี "บันทึกกายภาพ" คนไข้คนเดียวกัน วันเดียวกัน (ไม่ใช่ "ไม่ได้ทำ") นับเป็นทำแล้ว (lg) · ไม่เขียนลงชีท */
function ptLogDone_(br, from, to, rows) {
  var ck = 'ptld:' + br + ':' + from + ':' + to, c = CacheService.getScriptCache(), hit = c.get(ck);
  if (hit) return JSON.parse(hit);
  var sch = {}, any = false;
  (rows || ptRows_().rows).forEach(function (x) {
    var r = x.r; if (r[2] !== br || r[1] < from || r[1] > to || r[9] || !r[5]) return;
    var s = r[8] || 'คิว'; if (s !== 'คิว' && s !== 'สำรอง') return;
    any = true; (sch[r[1]] = sch[r[1]] || []).push({ id: r[0], t: s === 'สำรอง' ? '99' : r[3], nm: ptNm2_(r[5]) });
  });
  var done = {};
  if (any) {
    var G = ptLogCols_(), logs = {}, nlogs = {}, no = [], JK = null;
    G.A.forEach(function (a, i) { if (String(G.F[i][0]).trim() === 'ไม่ได้ทำ') no.push(i); });
    if (no.length) JK = G.JK ? G.JK.slice(no[0], no[no.length - 1] + 1) : G.sh.getRange(no[0] + 2, 10, no[no.length - 1] - no[0] + 1, 2).getDisplayValues(); // เหตุผล อ่านเฉพาะช่วงที่มี "ไม่ได้ทำ"
    G.A.forEach(function (a, i) {
      var r = [null, a[0], a[1], a[2]]; r[18] = G.F[i][0]; if (JK && JK[i - no[0]]) { r[9] = JK[i - no[0]][0]; r[10] = JK[i - no[0]][1]; }
      var m = String(r[1]).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (!m || ptLb_(r[3]) !== br) return;
      var d = m[3] + '-' + ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2); if (!sch[d]) return;
      if (String(r[18]).trim() === 'ไม่ได้ทำ') { (nlogs[d] = nlogs[d] || []).push({ nm: ptNm2_(r[2]), rf: /ปฏิเสธ/.test(String(r[9]) + ' ' + String(r[10])) }); return; } // 21/12/69 Note: ไม่ได้ทำ ต้องฟ้อง ✕ · 22/12 คนไข้ปฏิเสธ แยกสัญลักษณ์
      (logs[d] = logs[d] || []).push(ptNm2_(r[2]));
    });
    Object.keys(sch).forEach(function (d) {
      var L = logs[d] || [], used = {};
      sch[d].sort(function (a, b) { return a.t < b.t ? -1 : 1; }).forEach(function (s) {
        for (var i = 0; i < L.length; i++) if (!used[i] && ptSame_(s.nm, L[i])) { used[i] = 1; done[s.id] = 1; return; }
        /* ไม่มีบันทึกว่าทำ แต่มีบันทึก "ไม่ได้ทำ" คนไข้เดียวกัน วันเดียวกัน → nd:id (คีย์แยก ไม่นับเป็นทำแล้ว) */
        var N = nlogs[d] || [];
        for (var j = 0; j < N.length; j++) if (ptSame_(s.nm, N[j].nm)) { done['nd:' + s.id] = N[j].rf ? 2 : 1; return; }
      });
    });
  }
  try { c.put(ck, JSON.stringify(done), 120); } catch (e) {}
  return done;
}
/* ข้อมูลตาราง 1 เดือนของสาขา · S.D = แถวที่อ่านไว้แล้ว ใช้ร่วมกันทุกเดือนในคำขอ */
function ptMonth_(ym, br, who, edit, only, S) {
  var D = S.D, list = D.rows.filter(function (x) { return x.r[2] === br && x.r[1].slice(0, 7) === ym; });
  var imported = 0;
  if (!list.length && ym <= PT_IMPORT_UNTIL && (PT_SRC[br] || PT_SRC2[br])) {
    var lock = LockService.getScriptLock(); lock.waitLock(30000);
    try {
      PT_PRE = null; D = S.D = ptRows_(); list = D.rows.filter(function (x) { return x.r[2] === br && x.r[1].slice(0, 7) === ym; });
      if (!list.length) {
        var add = ptParse_(ym, br);
        if (add.length) { D.sh.getRange(D.sh.getLastRow() + 1, 1, add.length, PT_H.length).setNumberFormat('@').setValues(add); SpreadsheetApp.flush(); imported = add.length; rosLog_(who, 'นำเข้าตารางกายภาพ', br + ' ' + ym + ' ' + add.length + ' แถว'); }
        D = S.D = ptRows_(); list = D.rows.filter(function (x) { return x.r[2] === br && x.r[1].slice(0, 7) === ym; });
      }
    } finally { lock.releaseLock(); }
  }
  var cs = ptVals_(PT_COURSE, ptCourseTab_).slice(1).reduce(function (a, r) { return r[1] === br && r[3] && r[3] < a ? r[3] : a; }, ym + '-01');
  var lf = Utilities.formatDate(new Date(new Date(ym + '-01T00:00:00Z').getTime() - 92 * 864e5), 'UTC', 'yyyy-MM-dd'), ld = {};
  try { ld = ptLogDone_(br, cs < lf ? lf : cs, ym + '-31', D.rows); } catch (e) {}
  var mi = {}, ldm = ld; try { var mr = ptMis_(br, ym, D.rows); mi = mr.w; ldm = ptDoneFix_(ld, mr.g); } catch (e) { console.error('ptMis ' + (e && e.message || e)); } // บันทึกไม่ตรงโปรแกรม (PtDiff.gs)
  var SI = ptStaffInfo_(br);
  return { ok: true, only: only, canEdit: edit, ro: ptRole_(who.sub) === 'CS', imported: imported, br: br, ym: ym, auto: ptAutoList_(br), staff: ptStaff_(br), staffInfo: SI, hrNew: ptHrNew_(br, SI), course: ptCourse_(br, D.rows, ld), rounds: ptRounds_(br), hol: PT_HOL, holUsed: ptHolUsed_(br, ym.slice(0, 4), D.rows), adm: PT_ADM, pkg: ptPkgN_(br, D.rows), caps: ptCaps_(br), list: list.map(function (x) { var o = ptObj_(x.r); if (!o.x && ldm[o.id]) { o.x = 'ทำแล้ว'; o.lg = 1; } else if (!o.x && ldm['nd:' + o.id]) { o.ln = 1; if (ldm['nd:' + o.id] === 2) o.lr = 1; } if (o.x === 'ทำแล้ว' && mi[o.id]) o.mw = mi[o.id]; return o; }) };
}
function pt_(b, who) {
  if (!ptCanView_(who.sub)) return { ok: false, error: 'ตารางกายภาพดูได้เฉพาะนักกายภาพ', code: 'denied' };
  var edit = ptCanEdit_(who.sub), only = ptOnly_(who.sub);
  if (only) { b.br = only; if (b.f) b.f.br = only; }
  if (b.action === 'rosterPtSend' || b.action === 'rosterPtAuto') { if (!edit && ptRole_(who.sub) !== 'CS') return { ok: false, error: 'ส่งตารางให้ญาติได้เฉพาะหัวหน้า/CS/แอดมิน' }; return ptSendApi_(b, who); }
  if (ptRole_(who.sub) === 'CS' && b.action !== 'rosterPt' && b.action !== 'rosterPtCheck') return { ok: false, error: 'CS ดูตารางกายภาพได้อย่างเดียว', code: 'readonly' };
  if (b.action === 'rosterPtCheck') {
    var ck0 = edit ? JSON.parse(JSON.stringify(ptCheck_(b))) : { ok: true, show: false };
    if (edit || ptRole_(who.sub) === 'CS') { try { ck0.course = ptSoonC_(rosBr_(b.br || 'พระราม 3'), b.fresh); } catch (e) {} }
    return ck0;
  }
  if (b.action === 'rosterPtPlan') { if (edit) { var tp = Date.now(); PT_MEMO = {}; ptPreload_(1); var tr = Date.now() - tp, pf = !!PT_PRE, po = ptPlan_(b); po.tm = { fast: pf, read: tr, all: Date.now() - tp, hr: PT_PRE_HR }; return po; } return { ok: false, error: 'จัดตารางอัตโนมัติได้เฉพาะหัวหน้ากายภาพ/แอดมิน' }; }
  if (b.action === 'rosterPt') {
    /* yms = หลายเดือนในคำขอเดียว (เดือนที่ดู + ก่อนหน้า + ถัดไป) อ่านชีตรอบเดียวใช้ร่วมกัน */
    var br0 = rosBr_(b.br || 'พระราม 3'), t0 = Date.now(), yms = (Array.isArray(b.yms) && b.yms.length ? b.yms.slice(0, 4) : [b.ym]).map(rosYm_); PT_MEMO = {}; ptPreload_(0, br0);
    var tm = { fast: !!PT_PRE, read: Date.now() - t0, hr: PT_PRE_HR }, S = { D: ptRows_() }, M = yms.map(function (m) { return ptMonth_(m, br0, who, edit, only, S); }); tm.all = Date.now() - t0; M[0].tm = tm;
    return b.yms ? { ok: true, only: only, months: M, tm: tm } : M[0];
  }
  var lk = LockService.getScriptLock(); lk.waitLock(20000);
  try {
    var D2 = ptRows_(), find = function (id) { for (var i = 0; i < D2.rows.length; i++) if (D2.rows[i].r[0] === String(id)) return only && D2.rows[i].r[2] !== only ? null : D2.rows[i]; return null; };
    var stamp = function (row) { D2.sh.getRange(row, 12, 1, 2).setValues([[who.name || who.sub, Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm')]]); };
    if (b.action === 'rosterPtDone') {
      var x = find(b.id); if (!x) throw new Error('ไม่พบคิวนี้ (อาจถูกแก้ไปแล้ว)');
      var res = b.v === 'ทำแล้ว' ? 'ทำแล้ว' : (b.v === 'งด' && edit ? 'งด' : '');
      D2.sh.getRange(x.row, 10).setValue(res); stamp(x.row); SpreadsheetApp.flush();
      x.r[9] = res; return { ok: true, item: ptObj_(x.r) };
    }
    if (!edit) return { ok: false, error: 'แก้ตารางกายภาพได้เฉพาะหัวหน้ากายภาพ', code: 'readonly' };
    if (b.action === 'rosterPtPlanApply') return ptPlanApply_(b, who, D2);
    if (b.action === 'rosterPtStaff') {
      var sn = String(b.p || '').trim(), sb = rosBr_(b.br || 'พระราม 3'), sv = b.v === 'p' ? 'p' : 'f'; if (!sn) throw new Error('ไม่มีชื่อ');
      var st = ptStaffTab_(), sr = st.getDataRange().getDisplayValues(), hit = 0;
      for (var q = 1; q < sr.length; q++) if (sr[q][0] === sn && sr[q][1] === sb) hit = q + 1;
      if (hit) st.getRange(hit, 3).setValue(sv); else st.appendRow([sn, sb, sv]);
      return { ok: true, staff: ptStaff_(sb) };
    }
    if (b.action === 'rosterPtStaffSave') { // เพิ่ม/แก้ข้อมูลนักกายภาพ · เปลี่ยนชื่อ = เปลี่ยนให้ทุกคิวของสาขานี้ (คอลัมน์ E)
      var zb = rosBr_(b.br || 'พระราม 3'), old = String(b.old || '').trim(), nn = String(b.p || '').replace(/\s+/g, ' ').trim();
      var dOk = function (x) { x = String(x || ''); return /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : ''; };
      if (!nn || nn.length > 30) throw new Error('ใส่ชื่อนักกายภาพ (ไม่เกิน 30 ตัว)');
      var zt = ptStaffTab_(); ptStaffInfo_(zb);
      var zr = zt.getDataRange().getDisplayValues(), zhit = 0, clash = 0;
      for (var z = 1; z < zr.length; z++) { if (zr[z][1] !== zb) continue; if (old && zr[z][0] === old) zhit = z + 1; if (zr[z][0] === nn && nn !== old) clash = z + 1; }
      if (clash) throw new Error('มีชื่อ "' + nn + '" ในสาขานี้แล้ว');
      var off = +b.offN >= 1 && +b.offN <= 6 ? String(+b.offN) : '';
      var row = [nn, zb, b.t === 'p' ? 'p' : 'f', String(b.full || '').slice(0, 80), b.head ? 'หัวหน้า' : zhit && /กิจกรรมบำบัด/.test(zr[zhit - 1][4]) ? zr[zhit - 1][4] : '', dOk(b.start), '', dOk(b.end), off];
      if (zhit) zt.getRange(zhit, 1, 1, row.length).setNumberFormat('@').setValues([row]); else { zt.appendRow(row); zt.getRange(zt.getLastRow(), 1, 1, row.length).setNumberFormat('@'); }
      var moved = 0;
      if (old && old !== nn) D2.rows.forEach(function (x) { if (x.r[2] === zb && x.r[4] === old) { D2.sh.getRange(x.row, 5).setValue(nn); x.r[4] = nn; moved++; } });
      SpreadsheetApp.flush();
      rosLog_(who, old ? 'แก้ข้อมูลนักกายภาพ' : 'เพิ่มนักกายภาพ', zb + ' ' + (old && old !== nn ? old + ' → ' : '') + nn + (moved ? ' (เปลี่ยนชื่อ ' + moved + ' คิว)' : ''));
      var zi = ptStaffInfo_(zb); return { ok: true, moved: moved, staff: ptStaff_(zb), staffInfo: zi, hrNew: ptHrNew_(zb, zi) };
    }
    if (b.action === 'rosterPtCopy') { // คัดลอกตารางทั้งสัปดาห์ (คิว สำรอง กลุ่ม ไม่รวมวันลาและผล · 18/12 Note: คัดลอก 🛌 วันหยุด ด้วย) ไปสัปดาห์ใหม่ ข้ามวันที่มีคิวอยู่แล้ว
      var cb = rosBr_(b.br || 'พระราม 3'), fr = String(b.from || ''), to = String(b.to || '');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fr) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) throw new Error('วันที่ไม่ถูกต้อง');
      var day = function (s0, k) { var d0 = new Date(s0 + 'T00:00:00Z'); d0.setUTCDate(d0.getUTCDate() + k); return d0.toISOString().slice(0, 10); };
      var src = {}, have = {}, add2 = [], skip = [];
      for (var k2 = 0; k2 < 7; k2++) { src[day(fr, k2)] = day(to, k2); }
      D2.rows.forEach(function (x) { if (x.r[2] === cb && x.r[8] === 'คิว') have[x.r[1]] = 1; });
      var cw = {}, cu = {}, cut = {}; try { cw = ptCourse_(cb, D2.rows, null); } catch (e) { console.error('ptCopy ' + e); }
      D2.rows.forEach(function (x) {
        var nd = src[x.r[1]]; if (!nd || x.r[2] !== cb || !(['คิว', 'สำรอง', 'กลุ่ม'].indexOf(x.r[8]) >= 0 || (x.r[8] === 'ลา' && x.r[5] === 'วันหยุด'))) return;
        if (have[nd]) { if (skip.indexOf(nd) < 0) skip.push(nd); return; }
        if (x.r[8] === 'คิว' && ((+x.r[7] || 20) > 20 || /Extra/i.test(x.r[6]))) { var ck = ptNk_(x.r[5]), c1 = cw[ck]; if (c1 && c1.wait) { if (ptWaitRoom_(c1, +x.r[7] || 20) - (cu[ck] || 0) <= 0) { cut[x.r[5]] = 1; return; } cu[ck] = (cu[ck] || 0) + 1; } } /* ยังไม่จ่ายค่า Extra = ไม่คัดลอกเกิน 2 ครั้ง */
        add2.push([Utilities.getUuid().slice(0, 8), nd, cb, x.r[3], x.r[4], x.r[5], x.r[6], x.r[7], x.r[8], '', 'คัดลอกจาก ' + x.r[1], who.name || who.sub, Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm')]);
      });
      if (add2.length) ptRoom_(D2.sh, add2.length); if (add2.length) D2.sh.getRange(D2.sh.getLastRow() + 1, 1, add2.length, PT_H.length).setNumberFormat('@').setValues(add2);
      rosLog_(who, 'คัดลอกตารางกายภาพ', cb + ' ' + fr + ' → ' + to + ' ' + add2.length + ' แถว' + (skip.length ? ' ข้าม ' + skip.join(',') : ''));
      return { ok: true, added: add2.length, skipped: skip, unpaid: Object.keys(cut), list: add2.map(function (r) { return ptObj_(r); }) };
    }
    if (b.action === 'rosterPtImport') return ptImport_(b, who, D2);
    if (b.action === 'rosterPtDel') {
      var y2 = find(b.id); if (!y2) return { ok: true };
      rosLog_(who, 'ลบคิวกายภาพ', y2.r.join(' | ')); D2.sh.deleteRow(y2.row); return { ok: true };
    }
    if (b.action === 'rosterPtCourseAdd' || b.action === 'rosterPtCourseDel') {
      var cb = rosBr_(b.br || 'พระราม 3'), cs = ptCourseTab_();
      if (b.action === 'rosterPtCourseDel') {
        var cv = cs.getDataRange().getDisplayValues(); for (var ci = cv.length - 1; ci >= 1; ci--) if (cv[ci][0] === String(b.id)) { cs.deleteRow(ci + 1); rosLog_(who, 'ลบคอร์สกายภาพ', cv[ci][2] + ' ' + cv[ci][3] + ' ' + cv[ci][4] + ' นาที'); }
      } else {
        var cn = String(b.n || '').replace(/\s+/g, ' ').trim(), cd = String(b.d || ''), cm = Math.round(+b.min || 0);
        if (!cn || !/^\d{4}-\d{2}-\d{2}$/.test(cd) || !cm || Math.abs(cm) > 6000) throw new Error('ข้อมูลคอร์สไม่ครบ (คนไข้ วันที่ ชั่วโมง)');
        cs.appendRow([Utilities.getUuid().slice(0, 8), cb, cn, cd, String(cm), String(b.note || '').slice(0, 200), who.name || who.sub, Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm')]);
        cs.getRange(cs.getLastRow(), 1, 1, PT_CH.length).setNumberFormat('@');
        rosLog_(who, 'เติมคอร์สกายภาพ', cb + ' ' + cn + ' ' + cd + ' ' + cm + ' นาที');
      }
      SpreadsheetApp.flush();
      var cmin = ptCourseTab_().getDataRange().getDisplayValues().slice(1).reduce(function (a, r) { return r[1] === cb && r[3] && r[3] < a ? r[3] : a; }, '9999'), cld = {};
      try { if (cmin < '9999') cld = ptLogDone_(cb, cmin, '9999-12-31'); } catch (e) {}
      return { ok: true, course: ptCourse_(cb, D2.rows, cld) };
    }
    if (b.action === 'rosterPtSave') {
      var f = b.f || {}, d = String(f.d || ''), n = String(f.n || '').replace(/\s+/g, ' ').trim(), p = String(f.p || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !n || !p) throw new Error('ข้อมูลไม่ครบ (วัน นักกายภาพ คนไข้)');
      var tt = ptT_(f.t); if (tt && !/^\d{2}\.\d{2}$/.test(tt)) throw new Error('เวลาไม่ถูกต้อง');
      var s = ['สำรอง', 'กลุ่ม', 'ลา'].indexOf(f.s) >= 0 ? f.s : 'คิว';
      if (s === 'ลา' && ['ลาป่วย', 'ลากิจ', 'ลาพักร้อน', 'ลานักขัตร', 'วันหยุด', 'OT ครึ่งวัน'].indexOf(n) < 0) throw new Error('ประเภทลาไม่ถูกต้อง');
      var row = [d, rosBr_(f.br || 'พระราม 3'), s === 'สำรอง' ? '' : tt, p, n, (f.k === 'OT' ? 'OT' : 'PT') + (f.e ? ' Extra' : ''), String([20, 30, 60].indexOf(+f.m) >= 0 ? +f.m : 20), s, f.x === 'ทำแล้ว' || f.x === 'งด' ? f.x : ''];
      var z = f.id ? find(f.id) : null, idv;
      /* กันลงซ้ำ: นักกายภาพคนเดียวกัน วันเดียวกัน ช่องเวลาทับกัน (คิว/กลุ่ม ที่ไม่งด) → ไม่ให้บันทึก (หัวหน้ากายภาพ 20/12) */
      if ((s === 'คิว' || s === 'กลุ่ม') && tt && row[8] !== 'งด') {
        var a0 = ptMin_(tt), a1 = a0 + ptDur_(s, row[6]);
        var hit = D2.rows.filter(function (x) { var r = x.r; if (r[0] === (z && z.r[0]) || r[1] !== d || r[2] !== row[1] || r[4] !== p || (r[8] !== 'คิว' && r[8] !== 'กลุ่ม') || r[9] === 'งด') return false; var b0 = ptMin_(r[3]); if (b0 < 0) return false; return b0 < a1 && a0 < b0 + ptDur_(r[8], r[7]); })[0];
        if (hit) throw new Error('ช่องนี้ ' + p + ' มี' + (hit.r[8] === 'กลุ่ม' ? 'กิจกรรมกลุ่ม' : 'คิว ' + hit.r[5]) + ' เวลา ' + hit.r[3] + ' แล้ว (' + (ptDur_(hit.r[8], hit.r[7]) === 60 ? '1 ชม.' : '30 นาที') + ') · เลือกเวลาอื่นหรือนักกายภาพคนอื่น');
      }
      if (z) { D2.sh.getRange(z.row, 2, 1, 9).setNumberFormat('@').setValues([row]); stamp(z.row); idv = z.r[0]; }
      else { idv = Utilities.getUuid().slice(0, 8); ptRoom_(D2.sh, 1); D2.sh.getRange(D2.sh.getLastRow() + 1, 1, 1, PT_H.length).setNumberFormat('@').setValues([[idv].concat(row).concat(['', who.name || who.sub, Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm')])]); }
      SpreadsheetApp.flush();
      return { ok: true, item: ptObj_([idv].concat(row)) };
    }
    return { ok: false, error: 'ไม่รู้จักคำสั่ง' };
  } finally { lk.releaseLock(); }
}


/* 📨 ส่งตารางกายภาพรายสัปดาห์ให้ญาติผ่าน LINE OA ของสาขา (19/12/2569 Note: "ทำเลย")
   - ข้อความ = Flex ปฏิทิน 7 วัน + รายการคิว · คิวปกติขึ้น "Standard" ไม่ใส่นาที · Extra ใส่นาที (Note) · ไม่มีราคา
   - ส่งผ่าน relay 'ptsched' ใน Apps Script LINE OA ของสาขา (PtRelay.gs) ผู้รับ = ญาติที่ยืนยันแล้วชุดเดียวกับรายงานประจำวัน
   - PT_RELAY_SECRET / PT_RELAY_URLS อยู่ในไฟล์ PtSecret.js ของโปรเจกต์ Supply API เท่านั้น (ไม่อยู่ใน repo)
   - ส่งอัตโนมัติ: แท็บ "กายภาพ_ส่งญาติ" (สาขา|คนไข้|เปิด|แก้โดย|แก้เมื่อ|ส่งล่าสุด) · trigger ptWeeklySend ทุกวันอาทิตย์ 18:00 ส่งตารางสัปดาห์ถัดไป */
var PT_AUTO = 'กายภาพ_ส่งญาติ', PT_AUTO_H = ['สาขา', 'คนไข้', 'เปิด', 'แก้โดย', 'แก้เมื่อ', 'ส่งล่าสุด'];
var PT_DOW = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'], PT_THM = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
function ptAutoTab_() {
  var ss = rosSs_(), sh = ss.getSheetByName(PT_AUTO);
  if (!sh) { sh = ss.insertSheet(PT_AUTO); sh.getRange('A:F').setNumberFormat('@'); sh.getRange(1, 1, 1, PT_AUTO_H.length).setValues([PT_AUTO_H]); sh.setFrozenRows(1); }
  return sh;
}
function ptNk_(s) { return String(s || '').replace(/\s+/g, '').replace(/^(คุณ|นาย|นางสาว|นาง)/, ''); }
function ptAutoList_(br) { try { return ptVals_(PT_AUTO, ptAutoTab_).slice(1).filter(function (r) { return r[0] === br && r[2] === 'เปิด'; }).map(function (r) { return r[1]; }); } catch (e) { return []; } }
function ptMonday_(d) { var t = new Date(String(d).slice(0, 10) + 'T00:00:00Z'); if (isNaN(t)) t = new Date(Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd') + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() - (t.getUTCDay() + 6) % 7); return t; }
function ptIsoU_(t) { return Utilities.formatDate(t, 'UTC', 'yyyy-MM-dd'); }
function ptWeekItems_(br, n, mon) {
  var days = []; for (var i = 0; i < 7; i++) { var t = new Date(mon.getTime() + i * 864e5); days.push(ptIsoU_(t)); }
  var k = ptNk_(n), items = ptRows_().rows.map(function (x) { return x.r; }).filter(function (r) { return r[2] === br && ptNk_(r[5]) === k && days.indexOf(r[1]) >= 0 && (r[8] || 'คิว') === 'คิว' && r[9] !== 'งด'; })
    .map(function (r) { var m = +r[7] || 20, ex = m > 20 || /Extra/i.test(r[6]); return { d: r[1], t: String(r[3] || '').replace('.', ':'), lb: ex ? 'Extra ' + m + ' นาที' : 'Standard', ex: ex }; })
    .sort(function (a, b) { return (a.d + a.t).localeCompare(b.d + b.t); });
  return { days: days, items: items };
}
function ptFlex_(br, n, W, label) {
  var nm = /^คุณ/.test(n) ? n : 'คุณ' + n, d0 = new Date(W.days[0] + 'T00:00:00Z'), d6 = new Date(W.days[6] + 'T00:00:00Z');
  var rng = d0.getUTCDate() + (d0.getUTCMonth() !== d6.getUTCMonth() ? ' ' + PT_THM[d0.getUTCMonth()] : '') + '–' + d6.getUTCDate() + ' ' + PT_THM[d6.getUTCMonth()] + ' ' + (d6.getUTCFullYear() + 543);
  var cols = W.days.map(function (d) {
    var t = new Date(d + 'T00:00:00Z'), L = W.items.filter(function (x) { return x.d === d; }), ex = L.some(function (x) { return x.ex; });
    return { type: 'box', layout: 'vertical', flex: 1, cornerRadius: '8px', paddingTop: '4px', paddingBottom: '4px', backgroundColor: L.length ? (ex ? '#FEF3C7' : '#DCFCE7') : '#F1F5F9', borderWidth: L.length ? '2px' : '0px', borderColor: ex ? '#F59E0B' : '#16A34A',
      contents: [{ type: 'text', text: PT_DOW[t.getUTCDay()], size: 'xxs', align: 'center', color: L.length ? '#065F46' : '#94A3B8' }, { type: 'text', text: String(t.getUTCDate()), size: 'md', weight: 'bold', align: 'center', color: L.length ? '#065F46' : '#94A3B8' }] };
  });
  var rows = W.items.map(function (x) {
    var t = new Date(x.d + 'T00:00:00Z');
    return { type: 'box', layout: 'horizontal', spacing: 'sm', contents: [{ type: 'text', text: PT_DOW[t.getUTCDay()] + ' ' + t.getUTCDate(), size: 'sm', flex: 2, color: '#334155' }, { type: 'text', text: x.t || '-', size: 'sm', flex: 2, weight: 'bold', color: '#0E6B62' }, { type: 'text', text: x.lb, size: 'sm', flex: 4, wrap: true, color: x.ex ? '#B45309' : '#334155' }] };
  });
  return { type: 'bubble', size: 'mega',
    header: { type: 'box', layout: 'vertical', backgroundColor: '#0E6B62', paddingAll: '14px', contents: [{ type: 'text', text: '🦵 ตารางกายภาพ' + label, color: '#FFFFFF', weight: 'bold', size: 'md' }, { type: 'text', text: nm + ' · ' + rng, color: '#D1FAE5', size: 'xs', wrap: true }] },
    body: { type: 'box', layout: 'vertical', spacing: 'md', paddingAll: '12px', contents: [{ type: 'box', layout: 'horizontal', spacing: 'xs', contents: cols }, { type: 'separator' }].concat(rows.length ? rows : [{ type: 'text', text: 'สัปดาห์นี้ยังไม่มีคิวกายภาพ', size: 'sm', color: '#64748B' }]).concat([{ type: 'text', text: 'รวม ' + W.items.length + ' ครั้ง · เวลาอาจเปลี่ยนตามอาการและคิวของวัน · สอบถามได้ที่แชทนี้', size: 'xxs', color: '#64748B', wrap: true }]) } };
}
function ptRelayCall_(br, body) {
  if (typeof PT_RELAY_SECRET === 'undefined' || typeof PT_RELAY_URLS === 'undefined' || !PT_RELAY_URLS[br]) return { ok: false, error: 'สาขานี้ยังไม่ได้เชื่อม LINE OA สำหรับส่งตารางกายภาพ' };
  body.relay = 'ptsched'; body.secret = PT_RELAY_SECRET;
  var res = UrlFetchApp.fetch(PT_RELAY_URLS[br], { method: 'post', contentType: 'application/json', payload: JSON.stringify(body), muteHttpExceptions: true, followRedirects: true });
  try { return JSON.parse(res.getContentText()); } catch (e) { return { ok: false, error: 'LINE OA สาขาไม่ตอบ (' + res.getResponseCode() + ')' }; }
}
function ptSendOne_(br, n, mon, by, label) {
  var W = ptWeekItems_(br, n, mon);
  if (!W.items.length) return { ok: true, n: 0, sent: 0, items: 0, skipped: 'ไม่มีคิว' };
  var r = ptRelayCall_(br, { patient: n, alt: 'ตารางกายภาพ' + label + ' ' + n + ' (' + W.items.length + ' ครั้ง)', flex: ptFlex_(br, n, W, label), by: by || '' });
  r.items = W.items.length; return r;
}
/* 24/12/2569 (Note เลือก "สร้างทั้งสัปดาห์และเดือน"): การ์ดแบบใหม่ ทั้งสัปดาห์และเดือน · เรียกเมื่อหน้าเว็บส่ง fam:1 เท่านั้น
   กติกาเดียวกับ ptFamOf ใน roster/index.html: คิวข้างหน้า + ที่ทำแล้ว (รวมสำรองที่ทำชดเชย) · คิวที่ผ่านมาแล้วไม่มีบันทึกว่าทำ = ไม่แสดง
   กิจกรรมบำบัด (OT) แยกจากกายภาพ · ไม่มีราคา ไม่มีชื่อนักกายภาพ
   ptWeeklySend (ทุกวันอาทิตย์) ใช้การ์ดนี้ด้วย ตั้งแต่ขึ้นจริง 24/12/2569 · trigger รันโค้ด HEAD */
var PT_FC = { s: ['#DCF5E7', '#0C6B45'], e: ['#FDEEC4', '#8A5A00'], o: ['#E3DCFB', '#4B3392'] };
function ptFamDays_(b) {
  if (b.mo) { var ym = rosYm_(b.mo), nd = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5), 0)).getUTCDate(), o = []; for (var i = 1; i <= nd; i++) o.push(ym + '-' + ('0' + i).slice(-2)); return o; }
  var mon = ptMonday_(b.wk), w = []; for (var j = 0; j < 7; j++) w.push(ptIsoU_(new Date(mon.getTime() + j * 864e5))); return w;
}
/* ชื่อในตารางกายภาพมักมีแต่ชื่อต้น แต่ญาติลงทะเบียน LINE ด้วยชื่อเต็ม → หาชื่อเต็มจากทะเบียนกลางก่อน (รหัส UWC แล้วค่อยเทียบชื่อ)
   ต้องเจอคนเดียวเท่านั้น ชื่อซ้ำหรือไม่แน่ใจ = ไม่ส่ง กันข้อมูลไปถึงญาติผิดบ้าน */
function ptFamTo_(br, n) {
  var P = patients_(storeOf_(br)), id = uwcId_(br, n), t = ptNm2_(n);
  var L = id ? P.filter(function (p) { return p.uwc === id || uwcId_(br, p.name) === id; }) : [];
  if (!L.length) L = P.filter(function (p) { var q = ptNm2_(p.name); return q.f === t.f && (!t.l || q.l.indexOf(t.l) === 0); });
  return L.length === 1 ? { name: L[0].name } : { error: L.length ? 'ชื่อนี้มีมากกว่า 1 คนในทะเบียน จึงไม่ส่งให้ ใช้ปุ่มคัดลอกหรือบันทึกรูปแทน' : 'ไม่พบชื่อนี้ในทะเบียนผู้พักปัจจุบัน ใช้ปุ่มคัดลอกหรือบันทึกรูปแทน' };
}
function ptFamItems_(br, n, days, td) {
  var OC = {}; ptVals_(PT_STAFF, ptStaffTab_).slice(1).forEach(function (r) { if (r[1] === br && /กิจกรรมบำบัด/.test(r[4] || '')) OC[String(r[0]).trim()] = 1; }); // นักกิจกรรมบำบัด
  var k = ptNk_(n), rows = ptRows_().rows, a = days[0], z = days[days.length - 1];
  var L = rows.map(function (x) { return x.r; }).filter(function (r) { var s = r[8] || 'คิว'; return r[2] === br && r[1] >= a && r[1] <= z && ptNk_(r[5]) === k && (s === 'คิว' || s === 'สำรอง') && r[9] !== 'งด'; });
  var ld = L.some(function (r) { return !r[9] && r[1] <= td; }) ? ptLogDone_(br, a, z, rows) : {};
  var items = L.map(function (r) {
    var o = ptObj_(r), oc = o.k === 'OT' || !!OC[String(o.p).trim()], dn = o.x === 'ทำแล้ว' || (!o.x && !!ld[o.id]), ex = o.e ? ' Extra ' + o.m + ' นาที' : '';
    return { d: o.d, t: o.t, s: o.s, dn: dn, c: oc ? 'o' : o.e ? 'e' : 's', lb: oc ? 'กิจกรรมบำบัด' + ex : ex ? 'กายภาพ' + ex : 'กายภาพ Standard' };
  }).filter(function (x) { return x.dn || (x.s === 'คิว' && x.d >= td); }).sort(function (p, q) { return (p.d + p.t).localeCompare(q.d + q.t); });
  return { days: days, items: items, done: items.filter(function (x) { return x.dn; }).length };
}
function ptFamFlex_(n, W, mo, label, td) {
  var nm = /^คุณ/.test(n) ? n : 'คุณ' + n, D = function (d) { return new Date(d + 'T00:00:00Z'); }, d0 = D(W.days[0]), d6 = D(W.days[W.days.length - 1]), yr = d6.getUTCFullYear() + 543;
  var T = function (t, o) { o = o || {}; o.type = 'text'; o.text = t; return o; }, by = {};
  W.items.forEach(function (x) { (by[x.d] = by[x.d] || []).push(x); });
  var rng = mo ? PT_THM[d0.getUTCMonth()] + ' ' + yr : d0.getUTCDate() + (d0.getUTCMonth() !== d6.getUTCMonth() ? ' ' + PT_THM[d0.getUTCMonth()] : '') + '–' + d6.getUTCDate() + ' ' + PT_THM[d6.getUTCMonth()] + ' ' + yr;
  var cell = function (d) {
    var L = by[d] || [], c = L.some(function (x) { return x.c === 'e'; }) ? 'e' : L.some(function (x) { return x.c === 'o'; }) ? 'o' : L.length ? 's' : '', q = PT_FC[c] || ['#F4F2F8', '#9A92B0'];
    var o = { type: 'box', layout: 'vertical', flex: 1, cornerRadius: '6px', paddingTop: '3px', paddingBottom: '3px', backgroundColor: q[0], contents: [] };
    if (d === td) { o.borderWidth = '2px'; o.borderColor = '#4B3392'; }
    if (!mo) o.contents.push(T(PT_DOW[D(d).getUTCDay()], { size: 'xxs', align: 'center', color: q[1] }));
    o.contents.push(T(String(D(d).getUTCDate()), { size: mo ? 'xs' : 'md', weight: 'bold', align: 'center', color: q[1] }));
    if (mo) L.forEach(function (x) { o.contents.push(T(x.dn ? '✓' : x.t || '–', { size: '10px', align: 'center', color: PT_FC[x.c][1] })); });
    return o;
  };
  var row = function (c) { return { type: 'box', layout: 'horizontal', spacing: 'xs', contents: c }; }, body = [];
  if (mo) {
    var cells = [], pad = (d0.getUTCDay() + 6) % 7, wk = [];
    for (var i = 0; i < pad; i++) cells.push({ type: 'filler', flex: 1 });
    W.days.forEach(function (d) { cells.push(cell(d)); });
    while (cells.length % 7) cells.push({ type: 'filler', flex: 1 });
    wk.push(row(['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'].map(function (x) { return T(x, { size: 'xxs', align: 'center', color: '#8A80A5', flex: 1 }); })));
    for (var j = 0; j < cells.length; j += 7) wk.push(row(cells.slice(j, j + 7)));
    body.push({ type: 'box', layout: 'vertical', spacing: 'xs', contents: wk });
    var lg = [['s', 'Standard'], ['e', 'Extra'], ['o', 'กิจกรรมบำบัด']].filter(function (a) { return W.items.some(function (x) { return x.c === a[0]; }); })
      .map(function (a) { return { type: 'box', layout: 'vertical', flex: 0, cornerRadius: '4px', backgroundColor: PT_FC[a[0]][0], paddingStart: '6px', paddingEnd: '6px', contents: [T(a[1], { size: 'xxs', color: PT_FC[a[0]][1] })] }; });
    if (W.done) lg.push(T('✓ ทำแล้ว', { size: 'xxs', color: '#0C6B45', flex: 0 }));
    body.push(row(lg));
  } else {
    body.push(row(W.days.map(cell)));
    W.items.forEach(function (x) {
      var c = [T(PT_DOW[D(x.d).getUTCDay()] + ' ' + D(x.d).getUTCDate(), { size: 'sm', flex: 2, color: '#3B2A6B' }), T(x.t || '–', { size: 'sm', flex: 2, weight: 'bold', color: '#3B2A6B' }), T(x.lb, { size: 'sm', flex: 5, wrap: true, color: x.c === 's' ? '#3B2A6B' : PT_FC[x.c][1] })];
      if (x.dn) c.push(T('✓ ทำแล้ว', { size: 'xxs', flex: 0, color: '#0C6B45', gravity: 'center' }));
      body.push(row(c));
    });
  }
  var left = W.items.length - W.done;
  body.push({ type: 'separator' });
  body.push(T('รวม ' + W.items.length + ' ครั้ง' + (W.done ? ' · ทำแล้ว ' + W.done + (left ? ' · เหลือ ' + left : '') : ''), { size: 'sm', weight: 'bold', color: '#3B2A6B', wrap: true }));
  body.push(T('* ตารางกายภาพ Standard อาจมีการเปลี่ยนแปลงได้โดยไม่ได้แจ้งให้ทราบล่วงหน้า', { size: '10px', color: '#7A7094', wrap: true }));
  return { type: 'bubble', size: 'mega',
    header: { type: 'box', layout: 'vertical', backgroundColor: '#4B3392', paddingAll: '14px', contents: [T('ตารางกายภาพ' + label, { color: '#FFFFFF', weight: 'bold', size: 'md', wrap: true }), T(nm + ' · ' + rng, { color: '#DDD3F7', size: 'xs', wrap: true })] },
    body: { type: 'box', layout: 'vertical', spacing: 'md', paddingAll: '12px', contents: body } };
}
function ptFamSend_(b, who, br, n) {
  var to = ptFamTo_(br, n), r; if (to.error) return { ok: false, error: to.error };
  if (b.dry) { r = ptRelayCall_(br, { patient: to.name, dry: true }); r.to = to.name; return r; }
  if (b.test) return { ok: false, error: 'เว็บทดสอบ: ไม่ส่งเข้า LINE จริง' };
  var td = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd'), days = ptFamDays_(b), W = ptFamItems_(br, n, days, td);
  if (!W.items.length) return { ok: true, n: 0, sent: 0, items: 0, skipped: 'ไม่มีคิว' };
  var label = String(b.label || (b.mo ? 'เดือนนี้' : 'สัปดาห์นี้')).slice(0, 40);
  r = ptRelayCall_(br, { patient: to.name, alt: 'ตารางกายภาพ' + label + ' ' + n + ' (' + W.items.length + ' ครั้ง)', flex: ptFamFlex_(n, W, !!b.mo, label, td), by: who.name || '' }); r.items = W.items.length;
  rosLog_(who, 'ส่งตารางกายภาพให้ญาติ', br + ' ' + n + ' ' + (b.mo ? 'เดือน ' + b.mo : days[0]) + ' → ' + (r.sent || 0) + '/' + (r.n || 0) + (r.error ? ' ' + r.error : ''));
  return r;
}
function ptSendApi_(b, who) {
  var br = rosBr_(b.br || 'พระราม 3'), n = String(b.n || '').replace(/\s+/g, ' ').trim();
  if (!n) throw new Error('ยังไม่ได้เลือกคนไข้');
  if (b.action === 'rosterPtAuto') {
    var sh = ptAutoTab_(), v = sh.getDataRange().getDisplayValues(), k = ptNk_(n), row = 0, now = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm');
    for (var i = 1; i < v.length; i++) if (v[i][0] === br && ptNk_(v[i][1]) === k) { row = i + 1; break; }
    var val = b.on ? 'เปิด' : 'ปิด';
    if (row) sh.getRange(row, 3, 1, 3).setValues([[val, who.name || who.sub, now]]); else { sh.appendRow([br, n, val, who.name || who.sub, now, '']); sh.getRange(sh.getLastRow(), 1, 1, PT_AUTO_H.length).setNumberFormat('@'); }
    if (b.on) ptEnsureWeekly_();
    rosLog_(who, 'ส่งตารางกายภาพอัตโนมัติ', br + ' ' + n + ' ' + val);
    return { ok: true, auto: ptAutoList_(br) };
  }
  if (b.pm) return pmonSend_(b, who, br, n); // สรุปประจำเดือน (PtMon.gs)
  if (b.fam) return ptFamSend_(b, who, br, n);
  if (b.dry) { var W0 = ptWeekItems_(br, n, ptMonday_(b.wk)), r0 = ptRelayCall_(br, { patient: n, dry: true }); r0.items = W0.items.length; return r0; }
  var r = ptSendOne_(br, n, ptMonday_(b.wk), who.name || '', b.label || 'สัปดาห์นี้');
  rosLog_(who, 'ส่งตารางกายภาพให้ญาติ', br + ' ' + n + ' ' + ptIsoU_(ptMonday_(b.wk)) + ' → ' + (r.sent || 0) + '/' + (r.n || 0) + (r.error ? ' ' + r.error : ''));
  return r;
}
function ptEnsureWeekly_() {
  if (ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'ptWeeklySend'; })) return;
  ScriptApp.newTrigger('ptWeeklySend').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(18).nearMinute(0).inTimezone('Asia/Bangkok').create();
}
function ptWeeklySend() {
  var sh = ptAutoTab_(), v = sh.getDataRange().getDisplayValues(), mon = ptMonday_(Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd')); mon = new Date(mon.getTime() + 7 * 864e5);
  for (var i = 1; i < v.length; i++) {
    if (v[i][2] !== 'เปิด') continue;
    var r = {}; try { r = ptFamSend_({ wk: ptIsoU_(mon), label: 'สัปดาห์หน้า' }, { sub: 'auto', name: 'อัตโนมัติ' }, v[i][0], v[i][1]); } catch (e) { r = { ok: false, error: String(e) }; }
    sh.getRange(i + 1, 6).setValue(Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm') + ' ' + (r.skipped ? r.skipped : r.ok ? 'ส่ง ' + (r.sent || 0) + '/' + (r.n || 0) : '⚠️ ' + (r.error || '')));
  }
}

/* 🪄 จัดตารางเดือนหน้าอัตโนมัติ (22/12/2569, Note "เริ่มทำบนเทสเลย" · หัวหน้าดูร่างก่อน แล้วกดยืนยันจึงลงตาราง)
   กติกาจาก Note 22/12: full-time 14 ช่อง/วัน 09.00–17.00 · ศูนย์เปิด จ.–ส. full-time วนขึ้นเสาร์สัปดาห์ละ 1 คนแล้วหยุดแทน 1 วัน
   คนไข้ 20 นาที 12 ครั้งต่อรอบบิล (วันตัดรอบจาก กายภาพ_รอบบิล) · ปิดรอบเก่าก่อน แล้วเริ่มรอบใหม่ · แพ็กเกจรายเดือน (บิล apartmentery) = 24 ครั้ง
   Extra: ทำตามรูปแบบเดือนก่อน หยุดเมื่อคอร์สหมด (นาทีคงเหลือจาก ptCourse_) · คนไข้ Extra ประจำทุกเดือน ทำตามเดือนก่อน
   กิจกรรมกลุ่ม 10.30–11.30 ใช้ 2 คน · คงนักกายภาพและเวลาเดิม ไม่ได้ให้ full-time คนอื่นก่อน แล้วค่อย part-time · วันลา/วันหยุดที่ลงไว้แล้ว (Mukan/รัด) ใช้ตามนั้น */
/* 22/12/2569 (Note): กติกาเฉพาะคนไข้ · แท็บ "กายภาพ_เฉพาะคน" = สาขา|คนไข้|นักกายภาพ|หมายเหตุ|เพิ่มเมื่อ|ไม่ทำวัน (เช่น "ส,อา")|Extra ทุกวัน (นาที)|ถึงวันที่ yyyy-MM-dd (คนไข้จะออก: ไม่จัดให้หลังวันนั้น)
   → { ชื่อ: { p: นักกายภาพคนเดียวที่เข้าได้, off: [0=จันทร์ … 6=อาทิตย์], x: นาที Extra ต่อวัน } } (ไม่มีแท็บ = ไม่มีกติกา) */
var PT_WDN = ['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'];
var PT_RULE = 'กายภาพ_เฉพาะคน'; /* ช่อง I "Extra ต่อเดือน" เช่น 30x8 = ครั้งละ 30 นาที เดือนละ 8 ครั้ง (คนที่ซื้อทุกเดือน) จัดให้เสมอแม้ยอดคอร์สติดลบ · หลายแบบ เช่น 60x18+30x6 · เติมคำว่า "แทน Standard" = ไม่จัด Standard 12 ครั้งให้อีก · ช่อง J "เวลาประจำ" เช่น 10.00 = จัดให้เวลานี้เวลาเดียว */
var ptRuleT_ = function (v) { var m = String(v == null ? '' : v).trim().match(/^(\d{1,2})(?:[.:](\d{1,2}))?$/); return m ? ('0' + m[1]).slice(-2) + '.' + ((m[2] || '') + '00').slice(0, 2) : ''; };
/* ช่อง K "Standard ต่อรอบบิล" (1/1/2570 Note: บางคนไม่ใช่ 12) → [[ชื่อ, จำนวน]] ให้หน้าเว็บนับ x/จำนวน */
function ptCaps_(br) { try { var sh = PT_PRE ? null : rosSs_().getSheetByName(PT_RULE); if (!PT_PRE && !sh) return []; return ptVals_(PT_RULE, function () { return sh; }).slice(1).filter(function (r) { return String(r[0]).trim() === br && r[1] && +r[10] > 0; }).map(function (r) { return [String(r[1]).normalize('NFC'), +r[10]]; }); } catch (e) { return []; } }
function ptRules_(br) {
  var sh = PT_PRE ? null : rosSs_().getSheetByName(PT_RULE), o = {}; if (!PT_PRE && !sh) return o;
  ptVals_(PT_RULE, function () { return sh; }).slice(1).forEach(function (r) {
    if (String(r[0]).trim() !== br || !r[1]) return;
    var off = String(r[5] || '').split(/[\s,]+/).map(function (w) { return PT_WDN.indexOf(w.replace(/\./g, '')); }).filter(function (i) { return i >= 0; });
    o[ptNk_(r[1])] = { p: String(r[2] || '').trim(), off: off, x: +r[6] || 0, t: ptRuleT_(r[9]), xm: (String(r[8] || '').match(/(20|30|60)\s*[xX×*]\s*\d{1,2}/g) || []).map(function (w) { return w.split(/[xX×*]/).map(Number); }).sort(function (a, z) { return z[0] - a[0]; }), nos: /แทน/.test(String(r[8] || '')), cap: +r[10] || 0, end: /^\d{4}-\d{2}-\d{2}$/.test(String(r[7] || '').trim()) ? String(r[7]).trim() : '' };
  });
  return o;
}
var PT_PLAN_BR = ['พระราม 3', 'ศรีนครินทร์', 'อนุสาวรีย์']; /* สาขาที่กดยืนยันลงตารางได้ */
function ptPlanOk_(br) { return PT_PLAN_BR.indexOf(br) >= 0; }
/* ชุดที่ลงไว้แล้ว: ใช้แท็บ กายภาพ_นำเข้า ร่วมกับการนำเข้าชีต · ช่องสัปดาห์ = "แผน yyyy-MM" */
function ptPlanLast_(br, ym) {
  var v = ptVals_(PT_IMP, ptImpTab_);
  for (var i = v.length - 1; i >= 1; i--) if (v[i][2] === br && v[i][3] === 'แผน ' + ym && !v[i][7]) return { id: v[i][0], at: v[i][1], by: v[i][4], row: i + 1 };
  return null;
}
/* ลงร่างที่หัวหน้าดูแล้วจริง (เรียกใน pt_ หลังล็อก) · ไม่ลบไม่แก้คิวเดิม ข้ามรายการที่ชนกับคิวที่มีอยู่ · ย้อนได้เฉพาะแถวที่ยังไม่มีใครแก้ */
function ptPlanApply_(b, who, D2) {
  var br = rosBr_(b.br || 'พระราม 3'), ym = rosYm_(b.ym), now = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm'), me = who.name || who.sub, last = ptPlanLast_(br, ym);
  if (!ptPlanOk_(br)) throw new Error('ตอนนี้ลงตารางอัตโนมัติได้เฉพาะ ' + PT_PLAN_BR.join(', '));
  if (b.mode === 'undo') {
    if (!last) throw new Error('ไม่มีตารางอัตโนมัติที่ย้อนได้');
    var tag = 'แผน ' + last.id, kept = 0, del = [];
    D2.rows.forEach(function (x) { if (x.r[10] !== tag) return; if (x.r[9] || x.r[12] !== last.at) kept++; else del.push(x.row); });
    del.sort(function (a, c) { return c - a; });
    for (var i = 0; i < del.length;) { var j = i; while (j + 1 < del.length && del[j + 1] === del[j] - 1) j++; D2.sh.deleteRows(del[j], j - i + 1); i = j + 1; }
    ptImpTab_().getRange(last.row, 8).setValue('ย้อนแล้ว ' + now + ' ' + me); SpreadsheetApp.flush();
    rosLog_(who, 'ย้อนตารางอัตโนมัติ', br + ' ' + ym + ' ลบ ' + del.length + ' คงไว้ ' + kept);
    return { ok: true, removed: del.length, kept: kept };
  }
  if (last) throw new Error('ลงตารางอัตโนมัติของเดือนนี้ไปแล้วเมื่อ ' + last.at + ' โดย ' + last.by + ' · ถ้าจะลงใหม่ให้ย้อนก่อน');
  if (ym <= now.slice(0, 7)) throw new Error('ลงได้เฉพาะเดือนถัดไป');
  var L = (b.list || []).slice(0, 4000), st = ptStaff_(br), id = Utilities.getUuid().slice(0, 8), rows = [], skip = [], H = {}, ex = {}, OT = {}; (b.ot || []).forEach(function (o) { OT[o[0] + '|' + o[1]] = 1; }); /* วันหยุดที่มาทำ OT: ลงคิวได้ */
  var add = function (r) { (H[r[1]] = H[r[1]] || []).push({ p: r[4], n: r[8] === 'กลุ่ม' ? '' : ptNk_(r[5]), s: r[8] || 'คิว', a: ptMin_(r[3]), z: ptMin_(r[3]) + ptDur_(r[8], r[7]), e: +r[7] > 20 || /Extra/i.test(r[6]) }); };
  D2.rows.forEach(function (x) { if (x.r[2] === br && x.r[1].slice(0, 7) === ym && x.r[9] !== 'งด') add(x.r); });
  L.sort(function (a, c) { return (a.s === 'ลา' ? 0 : 1) - (c.s === 'ลา' ? 0 : 1); }).forEach(function (f) {
    var d = String(f.d || ''), p = String(f.p || ''), n = String(f.n || '').replace(/\s+/g, ' ').trim().slice(0, 80), s = f.s, t = s === 'ลา' || s === 'สำรอง' ? '' : ptT_(f.t), m = +f.m;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d.slice(0, 7) !== ym || !st[p] || !n || ['คิว', 'กลุ่ม', 'สำรอง', 'ลา'].indexOf(s) < 0 || (s === 'ลา' && n !== 'วันหยุด' && n !== 'ลานักขัตร') || (t && ptMin_(t) < 0) || (!t && (s === 'คิว' || s === 'กลุ่ม'))) throw new Error('ร่างไม่ถูกต้อง ลองร่างใหม่');
    var r = [id, d, br, t, p, n, s === 'ลา' ? '' : f.e ? 'PT Extra' : 'PT', String(s === 'ลา' ? 0 : [20, 30, 60].indexOf(m) >= 0 ? m : 20), s, '', 'แผน ' + id, me, now], a = ptMin_(t), z = a + ptDur_(s, m), k = ptNk_(n);
    var bad = (H[d] || []).some(function (h) {
      if (s === 'ลา') return h.p === p && !(OT[d + '|' + p] && n === 'วันหยุด' && h.s !== 'ลา'); if (h.s === 'ลา') return h.p === p && !(OT[d + '|' + p] && h.n === 'วันหยุด');
      if (s === 'สำรอง') return h.n === k; if (h.s === 'สำรอง') return false;
      return (h.p === p && a < h.z && h.a < z) || (s === 'คิว' && h.n === k && ((a < h.z && h.a < z) || (!f.e && !h.e)));
    });
    if (bad) { skip.push({ d: d, t: t, p: p, n: n, s: s }); return; }
    r[0] = Utilities.getUuid().slice(0, 8); while (ex[r[0]]) r[0] = Utilities.getUuid().slice(0, 8); ex[r[0]] = 1; rows.push(r); add(r);
  });
  if (!rows.length) throw new Error('ไม่มีรายการใหม่ให้ลง');
  var ih = ptImpTab_(); ih.appendRow([id, now, br, 'แผน ' + ym, me, '[]', '[]', '']); ih.getRange(ih.getLastRow(), 1, 1, PT_IMP_H.length).setNumberFormat('@').setValues([[id, now, br, 'แผน ' + ym, me, '[]', '[]', '']]);
  ptRoom_(D2.sh, rows.length); D2.sh.getRange(D2.sh.getLastRow() + 1, 1, rows.length, PT_H.length).setNumberFormat('@').setValues(rows); SpreadsheetApp.flush();
  rosLog_(who, 'ลงตารางอัตโนมัติ', br + ' ' + ym + ' เพิ่ม ' + rows.length + ' ข้าม ' + skip.length);
  return { ok: true, added: rows.length, skipped: skip };
}
/* วันหยุดนักขัตฤกษ์ของบริษัท ปีละ 13 วัน (22/12/2569 Note ส่งรายการทั้งปี 2570) · ศูนย์เปิดตามปกติ นักกายภาพสลับกันหยุด (ลานักขัตร) · ปีใหม่ให้เพิ่มรายการที่นี่ */
var PT_HOL = {
  '2027-01-01': 'วันขึ้นปีใหม่', '2027-02-22': 'ชดเชยวันมาฆบูชา', '2027-04-06': 'วันจักรี', '2027-04-13': 'วันสงกรานต์', '2027-04-14': 'วันสงกรานต์', '2027-04-15': 'วันสงกรานต์',
  '2027-05-03': 'ชดเชยวันแรงงาน', '2027-05-20': 'วันวิสาขบูชา', '2027-07-28': 'วันเฉลิมพระชนมพรรษา ร.10', '2027-08-12': 'วันแม่แห่งชาติ', '2027-10-13': 'วันนวมินทรมหาราช', '2027-12-06': 'ชดเชยวันพ่อแห่งชาติ', '2027-12-31': 'วันสิ้นปี'
};
function ptHolUsed_(br, y, rows) { var o = {}; rows.forEach(function (x) { var r = x.r; if (r[2] === br && r[8] === 'ลา' && r[5] === 'ลานักขัตร' && r[1].slice(0, 4) === y) o[r[4]] = (o[r[4]] || 0) + 1; }); return o; }
var PT_PLAN_SL = ['09.00', '09.30', '10.00', '10.30', '11.00', '11.30', '13.00', '13.30', '14.00', '14.30', '15.00', '15.30', '16.00', '16.30'];
/* กฎเฉพาะสาขา (Note 22–23/12/2569)
   satOT = full-time ทำ จ.–ศ. ทุกคน เสาร์เป็น OT (ลง 🛌 วันหยุด + คิว) คนละไม่เกิน otMax วันต่อเดือน และไม่เรียก part-time ยกเว้นนักกิจกรรมบำบัด
   off   = full-time หยุดคนละกี่วันต่อเดือน (นับวันอาทิตย์) ไม่ fix วัน
   wkend = คนสำรอง (ลำดับ 99) ลงเสาร์-อาทิตย์ก่อน เพราะหา part-time ง่ายกว่า */
var PT_STYLE = { 'พระราม 3': { satOT: 1, otMax: 2 }, 'ศรีนครินทร์': { off: 8 }, 'อนุสาวรีย์': { wkend: 1 } };
function ptPlan_(b) {
  var br = rosBr_(b.br || 'พระราม 3'), ym = rosYm_(b.ym), Y = +ym.slice(0, 4), MO = +ym.slice(5, 7), SL = PT_PLAN_SL, STY = PT_STYLE[br] || {}, noPT = b.nopt || STY.satOT;
  if (ym <= Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM')) return { ok: false, error: 'จัดอัตโนมัติได้เฉพาะเดือนถัดไป' };
  var has = function (L, n) { var k = ptNk_(n); return (L || []).some(function (x) { return ptNk_(x) === k; }); };
  var pd = new Date(Date.UTC(Y, MO - 2, 1)), pm = Utilities.formatDate(pd, 'UTC', 'yyyy-MM'), nd = new Date(Date.UTC(Y, MO, 0)).getUTCDate();
  var pad = function (n) { return (n < 10 ? '0' : '') + n; }, ds = function (d) { return ym + '-' + pad(d); }, wd = function (s) { return (new Date(s + 'T00:00:00Z').getUTCDay() + 6) % 7; };
  var D = ptRows_(), all = D.rows.filter(function (x) { return x.r[2] === br; }).map(function (x) { return x.r; });
  /* b.redo = ร่างใหม่ของเดือนที่ลงไปแล้ว: มองข้ามแถวจากชุดที่ลงอัตโนมัติ (แถวที่คนแก้หรือลงเองยังล็อกไว้) */
  var lastB = b.redo ? ptPlanLast_(br, ym) : null; var dropIds = [], wasOn = {}, keepLv = []; /* วันลา/วันหยุดในชุดเดิม = คงไว้ในร่างใหม่ ไม่เลือกวันหยุดให้ใหม่ */ if (lastB) all = all.filter(function (r) { if (r[10] !== 'แผน ' + lastB.id || r[9] || r[12] !== lastB.at) return true; dropIds.push(r[0]); if (r[8] === 'ลา' && r[1].slice(0, 7) === ym) { keepLv.push({ id: 'draftL' + keepLv.length, d: r[1], t: '', p: r[4], n: r[5], k: 'PT', e: false, m: 0, s: 'ลา', x: '', why: 'วันหยุดเดิม' }); return true; } if (r[8] === 'คิว') (wasOn[r[1]] = wasOn[r[1]] || {})[r[4]] = 1; return false; });
  var prev = all.filter(function (r) { return r[1].slice(0, 7) === pm; }), cur = all.filter(function (r) { return r[1].slice(0, 7) === ym; });
  var st = ptStaff_(br), FT = Object.keys(st).filter(function (n) { return st[n] === 'f'; }), PP = Object.keys(st).filter(function (n) { return st[n] === 'p'; });
  var used = {}; prev.forEach(function (r) { if (r[8] === 'คิว') used[r[4]] = (used[r[4]] || 0) + 1; });
  /* ลาออกแล้ว (วันสิ้นสุดในรายชื่อ) = ไม่จัดให้หลังวันนั้น · คนไข้ที่ล็อกนักกายภาพ = ให้คนนั้นเข้าคนเดียว (RU) */
  var endOf = {}, begOf = {}, onlyD = {}, rk = {}, ov = {}, useOv = false, otP = []; ptStaffInfo_(br).forEach(function (z) { if (z.ot) otP.push(z.p); if (z.rank >= 99) ov[z.p] = 1; else if (z.rank) rk[z.p] = z.rank; if ((z.days || []).length) onlyD[z.p] = z.days; if (z.end && !(z.days || []).some(function (d) { return d > z.end; })) endOf[z.p] = z.end; /* มีวันที่เข้าได้หลังวันสิ้นสุด = กลับมาทำ */ if (z.start) begOf[z.p] = z.start; }); var RU = ptRules_(br), ruleOf = function (n) { return RU[ptNk_(n)] || { p: '', off: [], x: 0, t: '', xm: [], end: '' }; };
  /* คนใหม่ที่ยังไม่เคยมีคิว: นับด้วยถ้ากรอกวันเริ่มงานไว้ตั้งแต่เดือนก่อนถึงสิ้นเดือนที่จัด */
  var inn = function (n) { return (ov[n] && !onlyD[n]) || (onlyD[n] ? onlyD[n].some(function (d) { return d.slice(0, 7) === ym; }) : used[n] || (begOf[n] >= pm + '-01' && begOf[n] <= ds(nd))) && !(endOf[n] && endOf[n] < ds(1)); };
  FT = FT.filter(inn); PP = PP.filter(inn);
  /* มาเฉพาะบางวัน = ไม่นับเป็นคนประจำของเดือนนั้น (ไม่วนเสาร์ ไม่ได้ลานักขัตร) */
  PP = PP.concat(FT.filter(function (n) { return onlyD[n] || ov[n]; })); FT = FT.filter(function (n) { return !onlyD[n] && !ov[n]; });
  var byRk = function (L) { return L.map(function (p, i) { return [p, ov[p] ? 99 : rk[p] || 98, i]; }).sort(function (a, c) { return a[1] - c[1] || a[2] - c[2]; }).map(function (a) { return a[0]; }); };
  var ranked = FT.concat(PP).some(function (p) { return rk[p]; }), core = function (p) { return FT.indexOf(p) >= 0 || !!rk[p]; };
  var warn = []; if (!FT.length && !PP.length) return { ok: false, error: 'ตาราง ' + br + ' เดือน ' + pm + ' ยังไม่มีชื่อนักกายภาพประจำ จึงใช้เป็นต้นแบบไม่ได้' };
  var days = []; for (var d = 1; d <= nd; d++) if (wd(ds(d)) < 6 || FT.concat(PP).some(function (p) { return (onlyD[p] || []).indexOf(ds(d)) >= 0; })) days.push(ds(d));
  var leave = {}, grid = {}, pg = {}, items = [], seq = 0;
  /* ร่างใหม่: วันหยุดที่มีคิวจากร่างก่อน = มาทำ OT (กฎ Note 22/12/2569) ยังให้ขึ้นวันนั้นเหมือนเดิม ไม่นับเป็นวันลา */
  var otDay = {}; cur.forEach(function (r) { if (r[8] !== 'ลา') return; if (r[5] === 'วันหยุด' && (wasOn[r[1]] || {})[r[4]]) { (otDay[r[1]] = otDay[r[1]] || {})[r[4]] = 1; return; } (leave[r[1]] = leave[r[1]] || {})[r[4]] = r[5]; });
  var mark = function (d, p, n0, i, n) { for (var k = 0; k < n && i + k < SL.length; k++) { if (p) (grid[d] = grid[d] || {})[p + '|' + SL[i + k]] = 1; if (n0) (pg[d] = pg[d] || {})[ptNk_(n0) + '|' + SL[i + k]] = 1; } };
  var put = function (d, p, t, it, n) { mark(d, p, it.s === 'กลุ่ม' ? '' : it.n, SL.indexOf(t), n); it.d = d; it.p = p; it.t = t; it.id = 'draft' + (++seq); items.push(it); };
  var free = function (d, p, t, n, who) { var i = SL.indexOf(t), w = who ? ptNk_(who) : ''; if (i < 0) return false; for (var k = 0; k < n; k++) { if (i + k >= SL.length || (k && SL[i + k] === '13.00') || (grid[d] && grid[d][p + '|' + SL[i + k]]) || (w && pg[d] && pg[d][w + '|' + SL[i + k]])) return false; } return true; };
  // คิวที่ลงไว้แล้วในเดือนเป้าหมาย = ล็อกไว้ และนับรวมในยอดของคนไข้
  var fixedN = 0, fixStd = {}, busy = {};
  cur.forEach(function (r) { if (r[8] !== 'คิว' && r[8] !== 'กลุ่ม') return; fixedN++; (busy[r[1]] = busy[r[1]] || {})[r[4]] = 1; if (r[8] === 'คิว' && r[9] !== 'งด' && !((+r[7] || 20) > 20 || /Extra/i.test(r[6]))) (fixStd[ptNk_(r[5])] = fixStd[ptNk_(r[5])] || []).push(r[1]);
    var i = SL.indexOf(r[3]); if (i >= 0) mark(r[1], r[4], r[8] === 'กลุ่ม' ? '' : r[5], i, ptDur_(r[8], r[7]) / 30); });
  // เสาร์: full-time วนขึ้นสัปดาห์ละ 1 คน แล้วหยุดแทน 1 วันในสัปดาห์นั้น (ถ้ายังไม่ได้ลงวันหยุดไว้)
  var sat = {}, satOn = {}, otN = {}, wkOf = function (s) { var t = new Date(s + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() - wd(s)); return Utilities.formatDate(t, 'UTC', 'yyyy-MM-dd'); }, wi = 0, newLeave = keepLv;
  days.filter(function (s) { return wd(s) === 5; }).forEach(function (s) {
    if (STY.off) return;
    if (STY.satOT) { /* ทีมเสาร์เดิมของร่างก่อนใช้ต่อ · ไม่มี = วนคนที่ OT น้อยสุดก่อน 1 คน แล้วเรียกเพิ่มเองถ้าคิวล้น */
      var T0 = otDay[s] ? Object.keys(otDay[s]).filter(function (p) { return FT.indexOf(p) >= 0; }) : FT.filter(function (p) { return (busy[s] || {})[p]; });
      if (!T0.length) T0 = FT.slice(wi % FT.length).concat(FT).slice(0, FT.length).filter(function (p) { return !(leave[s] || {})[p] && !(begOf[p] && s < begOf[p]) && !(endOf[p] && s > endOf[p]); }).sort(function (x, y) { return (otN[x] || 0) - (otN[y] || 0); }).slice(0, 1);
      wi++; T0.forEach(function (p) { otN[p] = (otN[p] || 0) + 1; }); satOn[s] = T0; return; }
    if (otDay[s]) { wi++; return; } /* เสาร์ที่หัวหน้าจัดคนพร้อม OT ไว้แล้ว = ใช้ทีมเดิม */
    var who = null; for (var k = 0; k < FT.length && !who; k++) { var c = FT[(wi + k) % FT.length]; if (!onlyD[c] && !(leave[s] || {})[c] && !(begOf[c] && s < begOf[c])) who = c; }
    wi++; if (!who) { if (FT.length) warn.push('เสาร์ ' + s.slice(8) + ' ไม่มี full-time ว่าง'); return; }
    sat[s] = who; var w0 = wkOf(s), wk = days.filter(function (x) { return wkOf(x) === w0 && wd(x) < 5; });
    if (wk.some(function (x) { return (leave[x] || {})[who]; })) return;
    wk = wk.filter(function (x) { return !PT_HOL[x] && !(busy[x] || {})[who] && !FT.some(function (p) { return (leave[x] || {})[p]; }); }); /* คนไข้ส่วนใหญ่ทำ จ.พ.ศ. → หยุดแทนเสาร์ในวันอังคาร/พฤหัสก่อน */ var wk2 = wk.filter(function (x) { return wd(x) === 1 || wd(x) === 3; }); if (wk2.length) wk = wk2; var off = wk[(wi - 1) % Math.max(1, wk.length)]; if (!off) { warn.push(who + ' ขึ้นเสาร์ ' + +s.slice(8) + ' ยังไม่ได้วันหยุดแทน'); return; }
    (leave[off] = leave[off] || {})[who] = 'วันหยุด'; newLeave.push({ id: 'draft' + (++seq), d: off, t: '', p: who, n: 'วันหยุด', k: 'PT', e: false, m: 0, s: 'ลา', x: '', why: 'หยุดแทนเสาร์ ' + +s.slice(8) });
  });
  // นักขัตฤกษ์: full-time ทุกคนได้หยุดเท่าจำนวนวันหยุดของเดือน สลับวันกัน ใกล้วันหยุดจริงที่สุด (ที่หัวหน้าลงไว้แล้วนับรวม) · เหลือ full-time อย่างน้อย 2 คนต่อวันสำหรับกิจกรรมกลุ่ม
  var HD = Object.keys(PT_HOL).filter(function (s) { return s.slice(0, 7) === ym; }).sort(), hol = [], capL = Math.max(1, FT.length - 2);
  var offN = function (s) { return FT.filter(function (p) { return (leave[s] || {})[p]; }).length; };
  HD.forEach(function (h, i) { FT.forEach(function (x, k) {
    var p = FT[(k + MO + i) % FT.length], had = cur.filter(function (r) { return r[8] === 'ลา' && r[4] === p && r[5] === 'ลานักขัตร'; }).map(function (r) { return r[1]; }).sort();
    if (i < had.length) { hol.push({ h: h, p: p, d: had[i], real: 1 }); return; }
    var best = '', bs = 1e9; days.forEach(function (s) {
      if (wd(s) > 4 || (leave[s] || {})[p] || (busy[s] || {})[p] || offN(s) >= capL) return;
      var w0 = wkOf(s), same = days.some(function (x) { return wkOf(x) === w0 && (leave[x] || {})[p]; });
      var sc = offN(s) * 30 + (same ? 8 : 0) + (wd(s) === 1 || wd(s) === 3 || s === h ? 0 : 6) + Math.abs(new Date(s) - new Date(h)) / 864e5; if (sc < bs) { bs = sc; best = s; }
    });
    if (!best) { warn.push(p + ' ยังไม่ได้วันหยุด' + PT_HOL[h]); hol.push({ h: h, p: p, d: '' }); return; }
    (leave[best] = leave[best] || {})[p] = 'ลานักขัตร'; hol.push({ h: h, p: p, d: best });
    newLeave.push({ id: 'draft' + (++seq), d: best, t: '', p: p, n: 'ลานักขัตร', k: 'PT', e: false, m: 0, s: 'ลา', x: '', why: PT_HOL[h] });
  }); });
  /* วันหยุดคนละ STY.off วันต่อเดือน: อาทิตย์นับรวม ที่เหลือกระจายทั้งเดือน เสาร์ก่อน และไม่หยุดพร้อมกัน */
  if (STY.off) { var sunN = 0; for (var u = 1; u <= nd; u++) if (wd(ds(u)) === 6) sunN++;
    var needOf = {}; FT.forEach(function (p) { needOf[p] = Math.max(0, STY.off - sunN - days.filter(function (s) { return (leave[s] || {})[p] === 'วันหยุด'; }).length); });
    for (var rr = 0; rr < 8; rr++) FT.forEach(function (p, k) {
      if (rr >= needOf[p]) return; var aim = (rr + (k + 0.5) / FT.length) * nd / needOf[p], bd = '', bz = 1e9;
      days.forEach(function (s) { if ((leave[s] || {})[p] || (busy[s] || {})[p] || PT_HOL[s] || (FT.length > 1 && offN(s) >= FT.length - 1)) return;
        var nr = days.some(function (x) { return (leave[x] || {})[p] && Math.abs(new Date(x) - new Date(s)) < 3 * 864e5; }), z = Math.abs(+s.slice(8) - aim) + (wd(s) === 5 ? 0 : 5) + (nr ? 12 : 0); if (z < bz) { bz = z; bd = s; } });
      if (!bd) { warn.push(p + ' ยังได้วันหยุดไม่ครบ ' + STY.off + ' วัน'); return; }
      (leave[bd] = leave[bd] || {})[p] = 'วันหยุด'; newLeave.push({ id: 'draft' + (++seq), d: bd, t: '', p: p, n: 'วันหยุด', k: 'PT', e: false, m: 0, s: 'ลา', x: '', why: 'วันหยุดเดือนละ ' + STY.off + ' วัน' }); }); }
  var inJob = function (p, s) { return !(endOf[p] && s > endOf[p]) && !(begOf[p] && s < begOf[p]); };
  var turn = function (p, s, ok) { return onlyD[p] ? onlyD[p].indexOf(s) >= 0 : ok; };
  var avail = function (s) { var L = leave[s] || {}, f = FT.filter(function (p) { return !L[p] && inJob(p, s) && turn(p, s, wd(s) < 5 || (STY.off && wd(s) < 6) || sat[s] === p || (satOn[s] || []).indexOf(p) >= 0 || (otDay[s] && (wasOn[s] || {})[p])); }), q = PP.filter(function (p) { return !L[p] && inJob(p, s) && turn(p, s, wd(s) < 5 || (ov[p] && (wd(s) < 6 || STY.wkend))); }); var R = byRk(f.concat(q)), C = R.filter(function (p) { return !ov[p]; }); return useOv || !C.length ? R : C; /* วันที่ไม่มีใครเข้าเลย = คนสำรองรับทุกงานรวม Extra */ };
  // กิจกรรมกลุ่ม 10.30–11.30 สองคน (ถ้าวันนั้นยังไม่มี)
  days.forEach(function (s, i) { if (wd(s) > 4) return; var A = avail(s).filter(core); if (!A.length) A = avail(s); /* วันที่ไม่มีคนหลัก/รอง = ให้คนที่เข้าวันนั้นนำกลุ่ม */ if (cur.some(function (r) { return r[1] === s && r[8] === 'กลุ่ม'; })) return; var g = ranked ? A.slice(0, 1) : A.slice(i % Math.max(1, A.length)).concat(A).slice(0, 2); g.forEach(function (p) { if (free(s, p, '10.30', 2)) put(s, p, '10.30', { n: 'กิจกรรมกลุ่ม', s: 'กลุ่ม', m: 60, k: 'PT', e: false, x: '' }, 2); }); });
  /* 1/1/2570 คอร์สที่ยังไม่จ่าย: ร่างลง Extra ได้ไม่เกินสิทธิ์ (ptWaitRoom_) · หัวหน้ากด "จะต่อคอร์ส จัดต่อ" (b.cont) = ตกลงกับญาติแล้ว ไม่จำกัด */
  var wUse = {}, wRoom = function (n, m) { var c = CK[ptNk_(n)]; return !c || !c.wait || has(b.cont, n) ? 1e9 : ptWaitRoom_(c, m) - (wUse[n] || 0); }, wHit = {};
  var place = function (s, pp, pt, it, n) {
    if (it.e && wRoom(it.n, it.m) <= 0) { wHit[it.n] = 1; return false; }
    var ru = ruleOf(it.n), A = avail(s), lk = ru.p; if (ru.off.indexOf(wd(s)) >= 0 || (ru.end && s > ru.end)) return false; if (lk) { pp = lk; A = A.filter(function (p) { return p === lk; }); } if (ru.t) pt = ru.t;
    var order = (A.indexOf(pp) >= 0 ? [pp] : []).concat(A.filter(function (p) { return p !== pp; }));
    var pi = SL.indexOf(pt), times = ru.t ? [ru.t] : SL.slice().sort(function (a, c) { return Math.abs(SL.indexOf(a) - pi) - Math.abs(SL.indexOf(c) - pi); });
    for (var a = 0; a < order.length; a++) for (var t = 0; t < times.length; t++) if (free(s, order[a], times[t], n, it.n)) {
      if (order[a] !== pp) it.why = (leave[s] || {})[pp] ? pp + ' ' + leave[s][pp] : A.indexOf(pp) < 0 ? pp + ' ไม่ได้ขึ้นวันนี้' : pp + ' เต็ม'; else if (times[t] !== pt) it.why = 'เวลาเดิม ' + pt;
      put(s, order[a], times[t], it, n); if (it.e) wUse[it.n] = (wUse[it.n] || 0) + 1; return true; }
    return false;
  };
  // โปรไฟล์คนไข้จากเดือนก่อน
  var P = {}; prev.forEach(function (r) { if (r[8] !== 'คิว' || !r[5]) return; var p = P[r[5]] = P[r[5]] || { ph: {}, t: {}, w: {}, n: 0, ex: {} }, m = +r[7] || 20;
    if (m > 20 || /Extra/i.test(r[6])) { p.ex[r[1]] = { m: m, t: r[3], ph: r[4] }; return; }
    p.ph[r[4]] = (p.ph[r[4]] || 0) + 1; if (r[3]) p.t[r[3]] = (p.t[r[3]] || 0) + 1; p.w[wd(r[1])] = (p.w[wd(r[1])] || 0) + 1; p.n++; });
  var top = function (o) { /* ค่าที่พบบ่อยสุด */ var b = '', v = -1; Object.keys(o).forEach(function (k) { if (o[k] > v) { v = o[k]; b = k; } }); return b; };
  var ld = null; try { ld = ptLogDone_(br, Utilities.formatDate(new Date(Date.UTC(Y, MO - 4, 1)), 'UTC', 'yyyy-MM-dd'), pm + '-31', D.rows); } catch (e) {}
  var C = ptCourse_(br, dropIds.length ? D.rows.filter(function (x) { return dropIds.indexOf(x.r[0]) < 0; }) : D.rows, ld), CK = {}; Object.keys(C).forEach(function (k) { CK[k] = C[k]; });
  var apt = []; try { var sh = PT_PRE ? null : rosSs_().getSheetByName(PT_APT); if (PT_PRE || sh) apt = ptVals_(PT_APT, function () { return sh; }).slice(1).filter(function (r) { return r[1] === br && r[8] === 'แพ็กเกจรายเดือน'; }); } catch (e) {}
  var R = ptRounds_(br), cutOf = function (n) { var nm = ptNm2_(n), h = R.filter(function (r) { return ptSame_(nm, ptNm2_(r[0] + ' ' + r[1])); }); return h.length === 1 ? h[0][2] : 0; };
  var pkg = function (n) { var nm = ptNm2_(n); return apt.some(function (r) { return ptSame_(nm, ptNm2_(r[2])); }); };
  // คนที่ไม่อยู่ในทะเบียนผู้พักแล้ว: ไม่จัดให้ เว้นแต่ยังมีคิวข้างหน้า และมีบันทึก/ติ๊กว่าทำใน 10 วันล่าสุด (เช่น OPD) · หัวหน้าเลือกใส่/ตัดเองได้ (b.keep / b.skip)
  var td = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd'), ago = ptAddD_(td, -10), act = (b.act || []).map(ptNm2_), gone = [], left0 = {};
  Object.keys(P).forEach(function (n) {
    if (has(b.keep, n)) return; var nm = ptNm2_(n), sk = has(b.skip, n);
    if (!sk && ruleOf(n).end && ruleOf(n).end < ds(1)) sk = true;
    if (!sk && act.length && !act.some(function (a) { return ptSame_(nm, a); })) sk = !prev.some(function (r) { return r[5] === n && r[1] > td && r[8] === 'คิว'; }) || !prev.some(function (r) { return r[5] === n && r[1] >= ago && r[1] <= td && (r[9] === 'ทำแล้ว' || (ld && ld[r[0]])); });
    if (sk) { gone.push(n); delete P[n]; }
  });
  var pn = Object.keys(P).concat(gone).map(ptNm2_), fresh = (b.act || []).filter(function (a) { var nm = ptNm2_(a); return !pn.some(function (x) { return ptSame_(x, nm); }); });
  // Extra: ตามรูปแบบเดือนก่อน หยุดเมื่อคอร์สหมด (b.cont = คนที่จะต่อคอร์ส จัดต่อได้เลย)
  /* กติกา "Extra ทุกวัน": จัดก่อนคนอื่น ทุกวันที่เปิด ไม่หยุดเมื่อคอร์สหมด (ป้ายเตือนคอร์สใกล้หมดบอก CS แทน) */
  var exOut = {}, xd = function (n) { return ruleOf(n).x; }, xmN = function (n) { return (ruleOf(n).xm || []).reduce(function (a, z) { return a + z[1]; }, 0); };
  Object.keys(P).filter(xd).concat(Object.keys(P).filter(function (n) { return !xd(n) && ruleOf(n).t; }), Object.keys(P).filter(function (n) { return !xd(n) && !ruleOf(n).t; })).forEach(function (n) {
    var p = P[n], rx = xd(n); if (xmN(n) || (!rx && !Object.keys(p.ex).length)) return; var c = CK[ptNk_(n)], cont = !!rx || has(b.cont, n), left = c ? c.left - (c.sched || 0) : null, cnt = 0, stop = '';
    /* วันละครั้ง · ระยะห่างตามที่ทำเดือนก่อน (ทุกวัน / วันเว้นวัน นับเฉพาะ จ.–ส.) · เวลาและคนที่ทำบ่อยสุด */
    var E = Object.keys(p.ex).sort(), cM = {}, cT = {}, cP = {}, gp = {}, wdN = function (x, y) { var c = 0; for (var z = x; z < y;) { z = ptAddD_(z, 1); if (wd(z) < 6) c++; } return Math.max(1, c); };
    E.forEach(function (s, i) { var q = p.ex[s]; cM[q.m] = (cM[q.m] || 0) + 1; if (q.t) cT[q.t] = (cT[q.t] || 0) + 1; cP[q.ph] = (cP[q.ph] || 0) + 1; if (i) { var g = wdN(E[i - 1], s); gp[g] = (gp[g] || 0) + 1; } });
    var m = rx || +top(cM), gap = rx ? 1 : Math.min(6, +top(gp) || 2), ls = E[E.length - 1], mine = {};
    cur.forEach(function (r) { if (ptNk_(r[5]) === ptNk_(n) && r[8] === 'คิว' && ((+r[7] || 20) > 20 || /Extra/i.test(r[6]))) mine[r[1]] = 1; });
    var tot = Object.keys(mine).length;
    days.forEach(function (s) {
      if (mine[s]) { ls = s; return; } if (stop || wdN(ls, s) < gap || Object.keys(mine).some(function (x) { return x > s && wdN(s, x) < gap; }) || (!rx && left === null && tot >= E.length)) return;
      if (left !== null && !cont && left < m && !(c.wait && wRoom(n, m) > 0)) { stop = s; if (c.wait) wHit[n] = 1; return; }
      if (place(s, top(cP) || top(p.ph), top(cT) || top(p.t) || '09.00', { n: n, s: 'คิว', m: m, k: 'PT Extra', e: true, x: '' }, m >= 60 ? 2 : 1)) { cnt++; tot++; ls = s; if (left !== null) left -= m; }
    });
    exOut[n] = { n: cnt, left: left, stop: stop, course: !!c, cont: cont };
  });
  /* Standard (กฎ Note 22/12/2569): สัปดาห์ละ 3 วัน จ.พ.ศ. หรือ อ.พฤ.ส. · เว้น 1–2 วันระหว่างครั้ง ไม่ติดกัน ไม่เว้นเกิน 2 วัน · ไม่เกิน 12 ครั้งต่อเดือน และไม่เกิน 12 ต่อรอบบิล
     แพ็กเกจ 24 ครั้ง = ทำได้ทุกวัน · เลือกวันของทั้งเดือนต่อคนพร้อมกัน แล้ววนปรับให้แต่ละวันไม่เกินช่องที่มี */
  var out = {}, JOB = [], names = Object.keys(P).filter(function (n) { return P[n].n > 0 && !ruleOf(n).nos; }).sort(function (a, c) { return P[c].n - P[a].n; });
  var J1 = ds(1), JN = ds(nd), dn = function (s) { return Math.round(new Date(s + 'T00:00:00Z') / 864e5); }, JZ = dn(JN) + 1;
  var hasOv = PP.some(function (p) { return ov[p]; }); useOv = hasOv;
  var AV = {}; days.forEach(function (s) { AV[s] = avail(s); });
  /* คิวที่เลยวันแล้วไม่มีบันทึกกายภาพ = ไม่ได้ทำ (กฎ Note 22/12/2569 09:32 ตั้งแต่ 1 ธ.ค. 2569) ไม่นับเข้า 12 ครั้ง · ตรงกับช่อง "Std ยกมาในรอบบิล" บนหน้าเว็บ */
  var tdy = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd'), noLog = function (r) { return !!ld && r[8] === 'คิว' && !r[9] && !ld[r[0]] && r[1] >= '2026-12-01' && r[1] < tdy; };
  var isStd = function (r) { return !noLog(r) && (r[8] === 'คิว' || (r[8] === 'สำรอง' && (r[9] === 'ทำแล้ว' || (ld && ld[r[0]])))) && r[9] !== 'งด' && !(ld && ld['nd:' + r[0]]) && (+r[7] || 20) <= 20 && !/Extra/i.test(r[6]); };
  names.forEach(function (n) {
    var p = P[n], big = pkg(n), ru = ruleOf(n), T = ru.cap || (big ? 24 : 12), c = cutOf(n), eN = ru.end && ru.end < JN ? dn(ru.end) + 1 : 0, L = prev.filter(function (r) { return r[5] === n && isStd(r); }).map(function (r) { return r[1]; }).sort();
    var fx = (fixStd[ptNk_(n)] || []).slice().sort(), cs = c > 1 ? ds(Math.min(c, nd)) : '', pcs = c > 1 ? pm + '-' + pad(Math.min(c, new Date(Date.UTC(Y, MO - 1, 0)).getUTCDate())) : '';
    if (eN) T = Math.min(T, Math.ceil((eN - dn(J1)) * (big ? 6 : 3) / 7));
    JOB.push({ n: n, JZ: eN || JZ, big: big, T: T, ph: ru.p || top(p.ph), t: ru.t || top(p.t) || '13.00', ft: ru.t, lock: ru.p, cs: cs, cap1: cs ? Math.max(0, T - L.filter(function (s) { return s >= pcs; }).length) : 99, last: L[L.length - 1] || '', fx: fx, sel: [], cut: c, prev: p.n, w: p.w,
      can: days.filter(function (s) { return fx.indexOf(s) < 0 && ru.off.indexOf(wd(s)) < 0 && !(ru.end && s > ru.end) && (!ru.p || AV[s].indexOf(ru.p) >= 0) && !(ru.t && pg[s] && pg[s][ptNk_(n) + '|' + ru.t]); }) });
  });
  /* กติกา "Extra ต่อเดือน": กระจายทั้งเดือน จองช่องก่อน Standard ไม่งั้นวันที่เคสเต็มจะลงไม่ได้ */
  Object.keys(P).filter(xmN).forEach(function (n) {
    var p = P[n], ru = ruleOf(n), K = xmN(n), c = CK[ptNk_(n)], has1 = {}, hasM = {}, stdD = {}, cT = {}, cnt = 0, needN = 0;
    Object.keys(p.ex).forEach(function (s) { var t = p.ex[s].t; if (t) cT[t] = (cT[t] || 0) + 1; });
    cur.forEach(function (r) { if (ptNk_(r[5]) === ptNk_(n) && r[8] === 'คิว' && r[9] !== 'งด' && ((+r[7] || 20) > 20 || /Extra/i.test(r[6]))) { has1[r[1]] = 1; hasM[+r[7] || 20] = (hasM[+r[7] || 20] || 0) + 1; } });
    (fixStd[ptNk_(n)] || []).forEach(function (s) { stdD[s] = 1; }); items.forEach(function (x) { if (x.n === n && x.s === 'คิว' && !x.e) stdD[x.d] = 1; });
    var can = days.filter(function (s) { return ru.off.indexOf(wd(s)) < 0 && !(ru.end && s > ru.end); });
    ru.xm.forEach(function (z) { var m = z[0], need = Math.max(0, z[1] - (hasM[m] || 0)); needN += need; for (var i = 0; i < need; i++) {
      var aim = (i + 0.5) * can.length / Math.max(1, need), sc = function (s) { return Math.abs(can.indexOf(s) + 0.5 - aim) + (stdD[s] ? 3 : 0) + (has1[ptAddD_(s, 1)] || has1[ptAddD_(s, -1)] ? 2 : 0); };
      can.filter(function (s) { return !has1[s]; }).sort(function (a, z) { return sc(a) - sc(z); }).some(function (s) { if (!place(s, top(p.ph), top(cT) || top(p.t) || '15.00', { n: n, s: 'คิว', m: m, k: 'PT Extra', e: true, x: '' }, m >= 60 ? 2 : 1)) return false; has1[s] = 1; cnt++; return true; });
    } });
    if (cnt < needN) warn.push(n + ' Extra รายเดือนลงได้ ' + cnt + ' จาก ' + needN + ' ครั้ง'); exOut[n] = { n: cnt, left: c ? c.left - (c.sched || 0) : null, stop: '', course: !!c, cont: true };
  });
  Object.keys(wHit).forEach(function (n) { if (exOut[n]) exOut[n].wait = 1; warn.push(n + ' ยังไม่จ่ายค่า Extra จึงลงไว้ ' + (wUse[n] || 0) + ' ครั้ง จ่ายแล้วระบบลงที่เหลือให้'); });
  var xmD = {}; Object.keys(P).filter(xmN).forEach(function (n) { var o = xmD[n] = {}; items.forEach(function (x) { if (x.n === n && x.e) o[x.d] = 1; }); });
  /* กฎ Note 22/12/2569 21:32-21:42 (แทนกฎเว้นวันเดิม): นักกายภาพที่ขึ้นเวรได้ 13-14 เคสต่อวันทุกคน · Standard ครบ 12 ครั้งในรอบบิล · เว้นวันเป็นเรื่องรอง
     คนเสริม (part-time ที่ไม่ได้ตั้งลำดับ / คนสำรอง) เรียกเฉพาะวันที่คนประจำไม่ครบทีมและรับไม่พอ วันที่เหลือ = เผื่อคนไข้ใหม่ราว 10% ต่อเดือน */
  var frN = function (s, p) { var c = 0; SL.forEach(function (t) { if (free(s, p, t, 1)) c++; }); return c; }, onD = {}, capD = {}, cntD = {}, DN = {}, openT;
  items.forEach(function (x) { if (x.s !== 'สำรอง') (busy[x.d] = busy[x.d] || {})[x.p] = 1; });
  days.forEach(function (s) { DN[s] = dn(s); onD[s] = AV[s].filter(function (p) { return core(p) || (busy[s] || {})[p]; }); capD[s] = onD[s].reduce(function (a, p) { return a + frN(s, p); }, 0); });
  /* กฎ Note 22/12/2569 21:59: นักกิจกรรมบำบัด (กายภาพ_คน ช่องตำแหน่ง) เป็นคนละงานกับนักกายภาพ ต้องมาอย่างน้อยสัปดาห์ละ 1 วัน · เลือกวันที่คนประจำน้อยสุดของสัปดาห์ */
  otP.forEach(function (p) { var wk = {}; days.forEach(function (s) { if (AV[s].indexOf(p) >= 0) (wk[wkOf(s)] = wk[wkOf(s)] || []).push(s); });
    Object.keys(wk).forEach(function (w) { if (wk[w].some(function (s) { return onD[s].indexOf(p) >= 0; })) return; var s = wk[w].slice().sort(function (x, y) { return onD[x].length - onD[y].length || (x < y ? -1 : 1); })[0]; onD[s] = onD[s].concat([p]); capD[s] += frN(s, p); }); });
  var extraP = function (s) {
    if (STY.satOT && wd(s) === 5) return FT.filter(function (p) { return onD[s].indexOf(p) < 0 && !(leave[s] || {})[p] && inJob(p, s) && (otN[p] || 0) < STY.otMax; }).sort(function (x, y) { return (otN[x] || 0) - (otN[y] || 0); });
    if (noPT) return []; /* หัวหน้าเลือกไม่เรียก part-time เดือนนี้ */ /* กฎ Note 22/12/2569 21:55: เน้น full-time ให้ครบ · part-time เรียกเฉพาะวันที่ full-time ไม่ครบทีม วันหนึ่งจึงไม่เกินจำนวน full-time */
    return FT.length && (onD[s].length >= FT.length || wd(s) > 4) ? [] : AV[s].filter(function (p) { return onD[s].indexOf(p) < 0; }); };
  openT = 0; days.forEach(function (s) { openT += capD[s]; var e1 = extraP(s)[0]; if (e1) openT += frN(s, e1); });
  JOB.forEach(function (j) {
    j.set = j.can.concat(j.fx).filter(function (s) { return DN[s] !== undefined; }).sort(); j.i1 = j.cs ? j.set.filter(function (s) { return s < j.cs; }).length : 0; var a2 = j.set.length - j.i1;
    j.need1 = j.cs ? j.cap1 : 0; j.K1 = Math.max(Math.min(j.need1, j.i1), j.cs ? j.fx.filter(function (s) { return s < j.cs; }).length : 0);
    j.K2 = Math.max(Math.min(j.cs ? Math.round(j.T * (nd + 1 - Math.min(j.cut, nd)) / nd) : j.T, a2), j.fx.filter(function (s) { return !j.cs || s >= j.cs; }).length);
  });
  /* ช่องไม่พอสำหรับทุกคน: ลดครั้งของรอบใหม่ทีละคนให้ใกล้เคียงกัน */
  var dem = JOB.reduce(function (a, j) { return a + j.K1 + j.K2 - j.fx.length; }, 0);
  while (dem > openT) { var big1 = null; JOB.forEach(function (j) { if (!j.lock && j.K2 > 0 && j.K1 + j.K2 > j.fx.length && (!big1 || j.K2 / (j.set.length - j.i1) > big1.K2 / (big1.set.length - big1.i1))) big1 = j; }); if (!big1) break; big1.K2--; dem--; }
  JOB.forEach(function (j) { j.K = j.K1 + j.K2; j.T1 = j.K1; j.T2 = j.K2; });
  var gapC = function (g, big) { return big ? (g < 3 ? 0 : 6 * (g - 2)) : g < 2 ? 5 : g < 4 ? 0 : g === 4 ? 2.5 : g === 5 ? 6 : 20 + 10 * (g - 6); }, GC = [[], []];
  for (var gi = 0; gi < 80; gi++) { GC[0][gi] = gapC(gi, false); GC[1][gi] = gapC(gi, true); }
  /* เลือกวันของคนหนึ่งให้เสียแต้มน้อยสุด โดยได้ครบ K1 ครั้งก่อนตัดรอบ และ K2 ครั้งหลังตัดรอบ · cost(s) = แต้มของวันนั้น */
  var pick = function (j, cost) {
    var N = j.set, n = N.length, K = j.K, W = K + 1, F = new Array(n * W), B = new Array(n * W), X = new Array(n), best = 1e14, be = -1, d0 = j.last ? Math.max(dn(j.last), dn(J1) - 8) : dn(J1) - 3, G = GC[j.big ? 1 : 0], dE = dn(JN) + 2, J4 = dn(J1) + 3; if (!K) return [];
    for (var a = 0; a < n; a++) X[a] = DN[N[a]];
    for (var i = 0; i < n; i++) {
      var w = i < j.i1, di = X[i], ci = cost(N[i]), c0 = w ? 1 : j.K1 + 1, cM = Math.min(w ? j.K1 : K, i + 1), rem = n - i - 1;
      if (!w && K - rem > c0) c0 = K - rem; /* วันที่เหลือไม่พอให้ครบ = ไม่ต้องคิด */
      for (var c = c0; c <= cM; c++) {
        var v = 1e14, b = -1; if (c === 1) v = G[Math.min(79, Math.max(1, di - d0))] + (di > J4 ? 12 * (di - J4) : 0); /* รอยต่อเดือน (Note 22/12/2569 23:35): เริ่มต้นเดือน ไม่ห่างจากครั้งสุดท้ายของเดือนก่อน */
        for (var q = i - 1; q >= c - 2 && q >= 0; q--) {
          var g = di - X[q]; if (g > 14 && b >= 0) break; var fq = F[q * W + c - 1]; if (fq === undefined) continue;
          var x = fq + G[g]; if (g === 1 && !j.big) { var b2 = B[q * W + c - 1]; if (b2 >= 0 && X[q] - X[b2] === 1) x += 30; }
          if (x < v) { v = x; b = q; }
        }
        if (v < 1e13) { F[i * W + c] = v + ci; B[i * W + c] = b; }
      }
      if (F[i * W + K] !== undefined) { var z = F[i * W + K] + 0.5 * G[Math.min(79, Math.max(1, dE - di))]; if (z < best) { best = z; be = i; } }
    }
    var S = []; for (var e = be, c2 = K; e >= 0 && c2 > 0; c2--) { S.push(N[e]); e = B[e * W + c2]; } return S.reverse();
  };
  var solve = function (R) { for (var rd = 0, ch = 1; rd < R && ch; rd++) { ch = 0; JOB.forEach(function (j) {
    var was = j.sel.join(); j.sel.forEach(function (s) { cntD[s]--; }); var H = 4 + rd * 3;
    j.sel = pick(j, function (s) { if (j.fx.indexOf(s) >= 0) return -1e4; if (xmD[j.n] && xmD[j.n][s]) return 1e3; var c = capD[s], m = onD[s].length, u = cntD[s] + 1; return !c ? 1e4 : u > c ? H + 4 * (u - c) : u > c - m ? 0 : -5 - 2 * Math.min(3, (c - m - u) / m); }).filter(function (s) { return j.fx.indexOf(s) < 0; });
    j.sel.forEach(function (s) { cntD[s]++; }); if (j.sel.join() !== was) ch = 1; }); } };
  days.forEach(function (s) { cntD[s] = 0; });
  var call = function (s, p) { onD[s] = onD[s].concat([p]); capD[s] += frN(s, p); if (STY.satOT && wd(s) === 5) otN[p] = (otN[p] || 0) + 1; };
  /* คนสำรองลงเสาร์-อาทิตย์ก่อน จนช่องพอกับจำนวนครั้งที่ต้องทำ วันธรรมดาใช้เฉพาะวันที่ยังล้น */
  if (STY.wkend) for (var wk1 = 0; wk1 < 40; wk1++) {
    var capA = days.reduce(function (a, s) { return a + capD[s]; }, 0); if (capA >= dem * 0.8) break;
    var we = days.filter(function (s) { return wd(s) > 4 && extraP(s).length; }).sort(function (x, y) { return onD[x].length - onD[y].length || (x < y ? -1 : 1); })[0]; if (!we) break; call(we, extraP(we)[0]); }
  var over = function () { return days.reduce(function (a, s) { return a + Math.max(0, cntD[s] - capD[s]); }, 0); };
  solve(8);
  /* คนประจำรับไม่พอ: เรียกคนเสริมทีละวัน เริ่มจากวันที่ล้นมากสุด */
  for (var ad = 0; ad < 60 && over() > 10; ad++) {
    var bs = '', bo = 0; days.forEach(function (s) { var o = cntD[s] - capD[s] + cntD[s] / Math.max(1, capD[s]) / 10; if (o > bo && cntD[s] > capD[s] && extraP(s).length) { bo = o; bs = s; } });
    if (!bs) { days.forEach(function (s) { if (!bs && extraP(s).length) bs = s; }); if (!bs) break; }
    call(bs, extraP(bs)[0]); solve(3);
  }
  /* วันที่ยังไม่ถึง 13 ต่อคน: ดึงครั้งของรอบบิลใหม่มาทำก่อนได้ไม่เกิน b.pull ครั้งต่อคน (ปกติ 0)
     กฎ Note 22/12/2569 22:55: รอบใหม่ต้องกระจายทั้งรอบ ถ้าทำเกือบครบตั้งแต่เดือนนี้ ต้นเดือนหน้าจะเหลือครั้งเดียวและห่างเกินไป */
  JOB.forEach(function (j) { j.K0 = j.K2; }); var pull = Math.max(0, Math.min(3, +b.pull || 0));
  for (var up = 0; pull && up < 5; up++) {
    var lack = days.reduce(function (a, s) { return a + Math.max(0, capD[s] - onD[s].length - cntD[s]); }, 0); if (!lack) break;
    var UQ = JOB.filter(function (j) { return !j.big && j.cs && !j.lock && j.K2 < j.T && j.K2 < j.K0 + pull && j.JZ === JZ && (j.K2 + 1) / Math.max(1, j.set.length - j.i1) <= 0.62; }).sort(function (x, y) { return x.K2 / (x.set.length - x.i1) - y.K2 / (y.set.length - y.i1); }).slice(0, Math.ceil(lack * 0.8)); if (!UQ.length) break;
    UQ.forEach(function (j) { j.K2++; j.K++; }); solve(4);
  }
  solve(8);
  JOB.sort(function (x, y) { return (y.lock ? 1 : 0) - (x.lock ? 1 : 0); });
  var AV0 = AV; AV = onD; avail = function (s) { return onD[s]; };
  var putStd = function (j, s) { if (!place(s, j.ph, j.t, { n: j.n, s: 'คิว', m: 20, k: 'PT', e: false, x: '' }, 1)) return false; j.on.push(s); return true; };
  JOB.forEach(function (j) { j.on = j.fx.slice(); });
  days.forEach(function (s) { JOB.filter(function (j) { return j.sel.indexOf(s) >= 0; }).sort(function (x, y) { return (y.ft ? 1 : 0) - (x.ft ? 1 : 0) || (y.lock ? 1 : 0) - (x.lock ? 1 : 0) || (AV[s].indexOf(y.ph) >= 0 ? 1 : 0) - (AV[s].indexOf(x.ph) >= 0 ? 1 : 0); }).forEach(function (j) { putStd(j, s); }); });
  /* ใครยังไม่ครบ (วันนั้นเต็มจริง): หาวันใหม่ที่ยังมีช่อง ใกล้วันเดิมก่อน ไม่ข้ามวันตัดรอบ แล้วไม่ซ้ำวันเดิม */
  JOB.forEach(function (j) { j.sel.filter(function (s) { return j.on.indexOf(s) < 0; }).forEach(function (s0) {
    var nr = function (s) { return j.on.reduce(function (m, x) { return Math.min(m, Math.abs(DN[x] - DN[s])); }, 9); };
    j.set.filter(function (s) { return j.on.indexOf(s) < 0 && (!j.cs || (s < j.cs) === (s0 < j.cs)); }).sort(function (x, y) { return (nr(x) < 2 ? 1 : 0) - (nr(y) < 2 ? 1 : 0) || Math.abs(DN[x] - DN[s0]) - Math.abs(DN[y] - DN[s0]); }).some(function (s) { return putStd(j, s); }); }); });
  /* เฉลี่ยเคสในวันเดียวกันให้ต่างกันไม่เกิน 1 · ย้ายคนไข้ที่เคยทำกับคนรับก่อน เวลาเดิมถ้าว่าง */
  days.forEach(function (s) { for (var g = 0; g < 40; g++) {
    var LD = onD[s].map(function (p) { return [p, frN(s, p)]; }).sort(function (x, y) { return x[1] - y[1]; }); if (LD.length < 2 || LD[LD.length - 1][1] - LD[0][1] < 2) break;
    var hi = LD[0][0], lo = LD[LD.length - 1][0], met = function (x) { return P[x.n] && P[x.n].ph[lo] || 0; };
    if (!items.filter(function (x) { return x.d === s && x.p === hi && x.s === 'คิว' && !x.e && !ruleOf(x.n).p; }).sort(function (x, y) { return met(y) - met(x); }).some(function (x) {
      return (ruleOf(x.n).t ? [x.t] : [x.t].concat(SL)).some(function (t) {
        if (!free(s, lo, t, 1) || (t !== x.t && pg[s][ptNk_(x.n) + '|' + t])) return false;
        delete grid[s][hi + '|' + x.t]; delete pg[s][ptNk_(x.n) + '|' + x.t]; mark(s, lo, x.n, SL.indexOf(t), 1); x.p = lo; x.t = t; x.why = 'เฉลี่ยเคสให้เท่ากัน'; return true; }); })) break; } });
  /* วันที่นักกิจกรรมบำบัดมา: สลับให้ได้คนไข้ที่เคยทำด้วยกันก่อน (เวลาเดียวกัน) */
  otP.forEach(function (p) { days.forEach(function (s) { if (onD[s].indexOf(p) < 0) return; var Q = items.filter(function (x) { return x.d === s && x.s === 'คิว' && !x.e && !ruleOf(x.n).p; }), kn = function (x) { return P[x.n] && P[x.n].ph[p] || 0; };
    Q.filter(function (x) { return x.p === p && !kn(x); }).forEach(function (x) { var y = Q.filter(function (z) { return z.p !== p && z.t === x.t && kn(z); })[0]; if (y) { x.p = y.p; y.p = p; y.why = 'เคยทำกับ ' + p; } }); }); });
  useOv = false;
  JOB.forEach(function (j) {
    var L = j.on.slice().sort(), W = [], sl = [];
    for (var i = 1; i < L.length; i++) { var g = dn(L[i]) - dn(L[i - 1]); if (!j.big && g > 4) sl.push({ a: L[i - 1], b: L[i], g: g }); }
    var g1 = L.length && j.last ? dn(L[0]) - dn(j.last) : 0, in1 = L.filter(function (s) { return j.cs && s < j.cs; }).length;
    if (j.cs) W.push({ a: J1, b: ptAddD_(j.cs, -1), tg: j.T1, got: in1, need: j.need1, lab: 'ปิดรอบ ' + j.cut + ' ' + pm.slice(5) }, { a: j.cs, b: JN, tg: j.T2, got: L.length - in1, need: j.T2, lab: 'รอบใหม่ ' + j.cut });
    else W.push({ a: J1, b: JN, tg: j.T2, got: L.length, need: j.T2, lab: j.cut === 1 ? 'รอบ 1 ' + ym : 'ทั้งเดือน' });
    out[j.n] = { ph: j.ph, t: j.t, cut: j.cut, pkg: j.big, win: W, prev: j.prev, T: j.T1 + j.T2, got: L.length, bad: sl, first: g1, last: j.last };
  });
  /* คนที่ขึ้นเสาร์ = OT ลงวันหยุดคู่กับคิว · ot = คู่วัน/คน ให้ตอนยืนยันรู้ว่าวันหยุดนี้ลงคิวได้ */
  var ot = []; Object.keys(otDay).forEach(function (s) { Object.keys(otDay[s]).forEach(function (p) { ot.push([s, p]); }); });
  if (STY.satOT) days.forEach(function (s) { if (wd(s) === 5) onD[s].forEach(function (p) { if (FT.indexOf(p) < 0 || (otDay[s] || {})[p] || !items.some(function (x) { return x.d === s && x.p === p && x.s === 'คิว'; })) return;
    ot.push([s, p]); newLeave.push({ id: 'draft' + (++seq), d: s, t: '', p: p, n: 'วันหยุด', k: 'PT', e: false, m: 0, s: 'ลา', x: '', why: 'OT เสาร์' }); }); });
  // สำรองใต้ตาราง: คนละ ~4 เคสต่อวัน จากคนไข้ของนักกายภาพคนนั้นที่วันนั้นไม่มีคิว
  days.forEach(function (s) { var today = {}; items.forEach(function (x) { if (x.d === s) today[x.n] = 1; }); names.forEach(function (n) { if ((fixStd[ptNk_(n)] || []).indexOf(s) >= 0) today[n] = 1; });
    avail(s).filter(core).forEach(function (p) { var c = names.filter(function (n) { return !today[n] && out[n].ph === p && ruleOf(n).off.indexOf(wd(s)) < 0 && !(ruleOf(n).end && s > ruleOf(n).end); }).slice(0, 4);
      c.forEach(function (n) { today[n] = 1; items.push({ id: 'draft' + (++seq), d: s, t: '', p: p, n: n, k: 'PT', e: false, m: 20, s: 'สำรอง', x: '' }); }); }); });
  items = items.concat(newLeave).map(function (x) { x.draft = 1; return x; });
  var stdIt = items.filter(function (x) { return x.s === 'คิว' && !x.e; }), keep = stdIt.filter(function (x) { return out[x.n] && x.p === out[x.n].ph; }).length;
  var short = Object.keys(out).filter(function (n) { return out[n].win.some(function (w) { return w.got < w.tg; }); });
  var ptd = {}; items.forEach(function (x) { if (x.s === 'คิว' && PP.indexOf(x.p) >= 0) { var q = ptd[x.p] = ptd[x.p] || {}; q[x.d] = (q[x.d] || 0) + 1; } });
  var late = names.filter(function (n) { return out[n].win.some(function (w) { return w.need > w.tg; }); }).map(function (n) { var w = out[n].win.filter(function (z) { return z.need > z.tg; })[0]; return { n: n, cut: out[n].cut, k: w.need - w.tg }; });
  /* เคสต่อคนต่อวัน (Extra 1 ชม. และกิจกรรมกลุ่ม = 2) และช่องเผื่อคนไข้ใหม่ 10% */
  var load = { ok: 0, n: 0, low: [] }, room = { pats: Math.ceil(names.length * 0.1), need: Math.ceil(names.length * 0.1) * 12, core: 0, more: {}, moreN: 0 };
  days.forEach(function (s) { onD[s].forEach(function (p) { var f = frN(s, p); load.n++; room.core += f; if (f <= 1) load.ok++; else load.low.push([s, p, SL.length - f]); }); AV0[s].forEach(function (p) { if (onD[s].indexOf(p) < 0) { (room.more[p] = room.more[p] || []).push(s); room.moreN += SL.length; } }); });
  return { ok: true, ot: ot, load: load, room: room, drop: dropIds, gone: gone, fresh: fresh, late: late, ptDays: ptd, br: br, ym: ym, from: pm, list: items, pats: out, extra: exOut, sat: STY.off || STY.satOT ? days.reduce(function (o, s) { if (wd(s) === 5 && onD[s].length) o[s] = onD[s].join(' '); return o; }, {}) : sat, hol: hol, holN: PT_HOL, staff: { ft: FT, pt: PP }, fixed: fixedN, warn: warn,
    stats: { pats: names.length, full: names.length - short.length, miss: short.reduce(function (a, n) { return a + out[n].win.reduce(function (b, w) { return b + Math.max(0, w.tg - w.got); }, 0); }, 0), gapBad: Object.keys(out).filter(function (n) { return out[n].bad.length; }).length,
      keep: stdIt.length ? Math.round(keep / stdIt.length * 100) : 0, q: items.filter(function (x) { return x.s === 'คิว'; }).length }, canApply: ptPlanOk_(br), done: ptPlanLast_(br, ym) };
}
