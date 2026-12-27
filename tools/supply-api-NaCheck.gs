/**
 * NaCheck.gs — ✓ เวร NA ที่ขึ้นจริง ในหน้าตารางเวร (uwellcareplus.com/app/roster/) · 27/12/2569
 * Note: "วันที่ขึ้นจริงน้องจะมีการกรอกในระบบ มันจะมาร์คถูกอีกที เหมือนกายภาพ จะได้ไม่ผิดพลาดตอนคิดเงินเดือน"
 *
 * ที่มาของ ✓ = เมนู 1 เริ่มเวร (แท็บ Shift_Checkin ในชีตสาขา ทั้งแอปสาขาและหน้าเว็บ NA เขียนที่เดียวกัน)
 *   ชื่อในช่อง ผู้รับเวร และ ผู้ดูแลห้อง1..8 = คนที่ขึ้นเวรนั้น
 *   เวลาบันทึก 05:00–14:59 = เวร D วันนั้น · 15:00–23:59 = เวร N วันนั้น · 00:00–04:59 = เวร N ของเมื่อวาน
 * แท็บ Shift_Checkin ถูกล้างทุก ~2 วัน → คัดลอกมาเก็บไว้ที่แท็บ NA_เข้าเวร ในชีตตารางเวร (เขียนเพิ่มอย่างเดียว ไม่แก้แท็บ NA)
 *   คัดลอกเมื่อมีคนเปิดตารางเวร (ไม่เกิน 10 นาทีครั้ง) และตอนขึ้นจริงตั้ง trigger รายชั่วโมงที่ nackSyncTrigger
 * หัวหน้า/CS ที่แก้ตารางได้ (rosCanEdit_) ยืนยันเอง / ไม่นับ / กลับไปใช้ตามระบบ ได้ → เขียนเป็นแถวใหม่ แถวล่าสุดชนะ
 * ชื่อในแอปกับชื่อในตารางเวรสะกดไม่ตรงกัน (เช่น ชเอม/ชะเอม) → จับคู่ที่หน้าเว็บ และผูกชื่อเองได้ที่แท็บ NA_ชื่อตรงกัน
 *
 * ติดตั้ง: เพิ่มไฟล์นี้ในโปรเจกต์ UWC Supply API และใน roster_() (Roster.gs) บรรทัดแรก:
 *   if (/^rosterNaCk/.test(String(b.action))) return nack_(b, who);   // 27/12/69 ✓ เวร NA ที่ขึ้นจริง (NaCheck.gs)
 */
var NACK_T = 'NA_เข้าเวร', NACK_H = ['เดือน', 'สาขา', 'วันที่', 'เวร', 'ชื่อ', 'ที่มา', 'เวลา', 'โซน/โดย', 'บันทึกเมื่อ', 'คีย์'];
var NACK_AL = 'NA_ชื่อตรงกัน', NACK_AH = ['สาขา', 'ชื่อในระบบ', 'ชื่อในตารางเวร', 'โดย', 'บันทึกเมื่อ'];
var NACK_SRC = { 'อนุสาวรีย์': '1uf75LLGQqU55PiAJBlMlyKM-Ymv9Yt8EohQEr8-i0v0', 'ศรีนครินทร์': '1MhpahLINFnmLaDqNsZpsOeze2EnTOMG1jlAxBzAU18c', 'พระราม 3': '1qWCr49rEWfPPj1-nbwLA6SKTPLZnQcMEBSXKyCQMVbQ' };
var NACK_MAN = { ok: 'ยืนยันเอง', no: 'ไม่นับ', clear: 'ใช้ตามระบบ' };

function nackTab_(name, head) {
  var ss = rosSs_(), sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.getRange(1, 1, 1, head.length).setValues([head]); sh.setFrozenRows(1); sh.getRange('A:J').setNumberFormat('@'); }
  return sh;
}
function nackNow_() { return Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm:ss'); }
function nackP2_(n) { return ('0' + n).slice(-2); }

function nack_(b, who) {
  var a = String(b.action);
  var s = rosSee_(who.sub);
  if (!s.na) return { ok: false, error: 'บัญชีนี้ยังไม่มีสิทธิ์ดูตารางเวร NA', code: 'denied' };
  if (a === 'rosterNaCk') return nackRead_(b, who, s);
  if (!rosCanEdit_(who.sub)) return { ok: false, error: 'เฉพาะหัวหน้า/CS ที่แก้ตารางได้', code: 'readonly' };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var out = a === 'rosterNaCkSet' ? nackSet_(b, who) : a === 'rosterNaCkAlias' ? nackAlias_(b, who) : null;
    if (!out) return { ok: false, error: 'ไม่รู้จักคำสั่ง' };
    SpreadsheetApp.flush(); out.ok = true; return out;
  } finally { lock.releaseLock(); }
}

/* อ่าน ✓ ของเดือน ym (ทุกสาขาที่บัญชีนี้เห็น) */
function nackRead_(b, who, s) {
  var ym = rosYm_(b.ym), sync = '';
  try { sync = nackSync_(!!b.fresh); } catch (e) { sync = 'err: ' + e; console.error('nackSync ' + e); }
  var L = s.only ? String(s.only).split(',') : null, ok = function (br) { return !L || L.indexOf(br) >= 0; };
  var rows = nackTab_(NACK_T, NACK_H).getDataRange().getDisplayValues().slice(1)
    .filter(function (r) { return String(r[0]).trim() === ym && ok(String(r[1]).trim()); })
    .map(function (r) { return [String(r[1]).trim(), +String(r[2]).slice(8, 10), String(r[3]).trim(), String(r[4]).trim(), String(r[5]).trim(), String(r[6]).trim(), String(r[7]).trim()]; });
  var al = nackTab_(NACK_AL, NACK_AH).getDataRange().getDisplayValues().slice(1)
    .filter(function (r) { return ok(String(r[0]).trim()); })
    .map(function (r) { return [String(r[0]).trim(), String(r[1]).trim(), String(r[2]).trim()]; });
  return { ok: true, ym: ym, rows: rows, al: al, canFix: rosCanEdit_(who.sub), sync: sync };
}

/* หัวหน้า/CS: v = ok (ยืนยันเอง) | no (ไม่นับ) | clear (กลับไปใช้ตามระบบ) */
function nackSet_(b, who) {
  var ym = rosYm_(b.ym), br = rosBr_(b.br), d = Math.floor(+b.d), L = String(b.L || ''), n = rosName_(b.n), v = String(b.v || '');
  if (!NACK_SRC[br]) throw new Error('สาขาไม่ถูกต้อง');
  if (!(d >= 1 && d <= 31) || (L !== 'D' && L !== 'N') || !NACK_MAN[v]) throw new Error('ข้อมูลไม่ครบ');
  var date = ym + '-' + nackP2_(d), now = nackNow_();
  if (date > now.slice(0, 10)) throw new Error('ยืนยันล่วงหน้าไม่ได้ (ยังไม่ถึงวัน)');
  nackTab_(NACK_T, NACK_H).appendRow([ym, br, date, L, n, NACK_MAN[v], now.slice(11, 16), who.name || who.sub, now, 'man|' + who.sub + '|' + now]);
  rosLog_(who, 'rosterNaCkSet', [br, date, L, n, NACK_MAN[v]].join(' '));
  return { at: now };
}
/* ผูกชื่อในระบบ (เริ่มเวร) กับชื่อในตารางเวร · n ว่าง = ยกเลิกการผูก */
function nackAlias_(b, who) {
  var br = rosBr_(b.br), raw = String(b.raw || '').replace(/\s+/g, ' ').trim().slice(0, 60), n = String(b.n || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (!NACK_SRC[br] || !raw) throw new Error('ข้อมูลไม่ครบ');
  nackTab_(NACK_AL, NACK_AH).appendRow([br, raw, n, who.name || who.sub, nackNow_()]);
  rosLog_(who, 'rosterNaCkAlias', br + ' ' + raw + ' → ' + (n || '(ยกเลิก)'));
  return {};
}

/* คัดลอกเริ่มเวรจากชีตสาขา → NA_เข้าเวร (ไม่ซ้ำ ด้วยคีย์ ID|ชื่อ) · ไม่เกิน 10 นาทีครั้ง ยกเว้น force */
function nackSync_(force) {
  var c = CacheService.getScriptCache();
  if (!force && c.get('nacksync')) return 'cached';
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return 'busy';
  try {
    if (!force && c.get('nacksync')) return 'cached';
    var sh = nackTab_(NACK_T, NACK_H), n = sh.getLastRow(), seen = {}, add = [], now = nackNow_();
    if (n > 1) sh.getRange(2, 10, n - 1, 1).getDisplayValues().forEach(function (r) { seen[r[0]] = 1; });
    Object.keys(NACK_SRC).forEach(function (br) {
      try {
        var src = SpreadsheetApp.openById(NACK_SRC[br]).getSheetByName('Shift_Checkin'); if (!src || src.getLastRow() < 2) return;
        var v = src.getDataRange().getDisplayValues(), h = v[0].map(function (x) { return String(x).trim(); });
        var iId = h.indexOf('ID'), iAt = h.indexOf('เวลาบันทึก'), iZ = h.indexOf('Zone'), iR = h.indexOf('ผู้รับเวร');
        var iRooms = h.map(function (x, i) { return /^ผู้ดูแลห้อง\d+$/.test(x) ? i : -1; }).filter(function (i) { return i >= 0; });
        if (iAt < 0 || iR < 0) return;
        v.slice(1).forEach(function (r) {
          var sl = nackSlot_(r[iAt]); if (!sl) return;
          var id = iId >= 0 && String(r[iId]).trim() ? String(r[iId]).trim() : String(r[iAt]).trim() + '|' + (iZ >= 0 ? r[iZ] : '');
          var names = {};
          [iR].concat(iRooms).forEach(function (i) { String(r[i] || '').split(/\s*[,،、·]\s*/).forEach(function (x) { x = x.replace(/\s+/g, ' ').trim(); if (x && x !== '-' && x.length <= 60) names[x] = 1; }); });
          Object.keys(names).forEach(function (nm) {
            var k = br + '|' + id + '|' + nm; if (seen[k]) return; seen[k] = 1;
            add.push([sl.d.slice(0, 7), br, sl.d, sl.L, nm, 'เริ่มเวร', sl.t, iZ >= 0 ? String(r[iZ]).trim() : '', now, k]);
          });
        });
      } catch (e) { console.error('nackSync ' + br + ' ' + e); }
    });
    if (add.length) { var at = sh.getLastRow() + 1; sh.getRange(at, 1, add.length, NACK_H.length).setNumberFormat('@').setValues(add); }
    c.put('nacksync', '1', 600);
    return 'added ' + add.length;
  } finally { lock.releaseLock(); }
}
/* 'M/d/yyyy H:mm[:ss]' (เวลาไทยตามที่แสดงในชีต) → {d:'yyyy-MM-dd', L:'D'|'N', t:'HH:mm'} */
function nackSlot_(s) {
  var m = String(s || '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})/); if (!m) return null;
  var y = +m[3], mo = +m[1], d = +m[2], hh = +m[4], L = hh >= 5 && hh < 15 ? 'D' : 'N';
  if (hh < 5) { var t = new Date(Date.UTC(y, mo - 1, d)); t.setUTCDate(t.getUTCDate() - 1); y = t.getUTCFullYear(); mo = t.getUTCMonth() + 1; d = t.getUTCDate(); }
  return { d: y + '-' + nackP2_(mo) + '-' + nackP2_(d), L: L, t: nackP2_(hh) + ':' + m[5] };
}
/* ตั้ง trigger รายชั่วโมงตอนขึ้นจริง (เริ่มเวรถูกล้างทุก ~2 วัน ต้องคัดลอกก่อน) */
function nackSyncTrigger() { nackSync_(true); }
