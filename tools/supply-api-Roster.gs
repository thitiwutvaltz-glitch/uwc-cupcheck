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
 * ใครดูได้: บัญชี LINE ที่ได้รับอนุมัติในระบบใดระบบหนึ่ง (ยา/กายภาพ/หัตถการ/เบิกของ/อาหาร/สมัครงาน) หรือแก้ตารางได้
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
/* ปุ่ม 🗓️ ในแถบระบบ: มีสิทธิ์ระบบใดระบบหนึ่ง หรือแก้ตารางได้ */
function rosterTab_(sub, t) {
  try {
    for (var k in t) if (k !== 'roster' && t[k]) return true;
    return rosCanEdit_(sub);
  } catch (e) { return false; }
}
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
  var edit = rosCanEdit_(who.sub);
  if (!edit) {
    var t = {}; try { t = tabsOf_(who.sub) || {}; } catch (e) {}
    var any = false; for (var k in t) if (k !== 'roster' && t[k]) any = true;
    if (!any) return { ok: false, error: 'บัญชีนี้ยังไม่มีสิทธิ์ดูตารางเวร', code: 'denied' };
  }
  if (b.action === 'roster') return { ok: true, canEdit: edit, rn: rosReadGrid_('rn'), na: rosReadGrid_('na'), med: rosReadMed_() };
  if (!edit) return { ok: false, error: 'บัญชีนี้ดูได้อย่างเดียว แก้ไม่ได้', code: 'readonly' };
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
