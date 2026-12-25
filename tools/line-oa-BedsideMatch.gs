/**
 * BedsideMatch.gs — แยกโพสต์ "Update bedside" ในกลุ่ม LINE ให้ตรงคน · 23/12/2569 (Note: "แยกยาให้ตรงคน แก้ปัญหาชื่อปนกัน ... ทำเลย")
 * ใช้ไฟล์เดียวกันทั้ง 3 สาขา · เรียกจาก bsLineCapture_ ใน Code.gs แทน bsLineApply_ (บรรทัดเดียว)
 * ปิดฉุกเฉิน: Script Property BS2_OFF = TRUE → กลับไปใช้ตัวเดิม bsLineApply_ ทันที ไม่ต้อง deploy
 *
 * ของเดิมรู้จักแค่ "1.คุณ..." ชื่อที่เขียนแบบอื่น (K.xxx, Mr.xxx, W2.Kxxx, 13คุณxxx, คุณxxx ไม่มีเลข, 11.xxx)
 * จึงไม่ถูกแยก และรายการยาไหลไปรวมกับคนก่อนหน้า
 *
 * หลัก: ไม่แน่ใจว่าเป็นของใคร = ไม่เขียน (จดไว้ในแท็บ Bedside_จากไลน์ ให้พยาบาลเช็ก) แต่ยังตัดออกจากคนก่อนหน้าเสมอ
 */
var BS2_HON = '(?:คุณ|นางสาว|นาง|นาย|(?:ว่าที่\\s*)?(?:[ก-ฮ]{1,2}\\.\\s*){2,3}(?:หญิง)?|(?:mrs|mr|ms|miss|khun)(?![a-z])\\.?|k\\s*\\.|k(?=\\s*[ก-๙]))';
var BS2_TYPO = '(?:คุญ|คุน|คุม|คุฯ|คุุณ)';                          // พิมพ์ผิด: นับเฉพาะเมื่อชื่อที่ตามมาตรงกับคนไข้
var BS2_NAME = '([^\\s\\-#*:(),.0-9✅]{2,})';
var BS2_NOT = /^(หมอ|แพทย์|พยาบาล|ญาติ|ลูก|แม่|พ่อ|ภรรยา|สามี|พี่|น้อง|ผู้ป่วย|คนไข้|ดูแล)/;

/* ชื่อเล่น/ชื่อที่สะกดต่างจากทะเบียน ที่ Note ยืนยันแล้วเท่านั้น: 'ชื่อในโพสต์ไม่มีคำนำหน้า ไม่มีวรรค' → 'ชื่อเต็มใน Customer_Profile' */
// ต่อท้าย "@a" "@b" "@c" = ใช้เฉพาะโพสต์ของโซนนั้น · Note ยืนยันทั้ง 4 ชื่อ 23/12/2569
// ชื่อจริงของคนไข้ไม่เก็บใน repo (เป็นสาธารณะ) มีเฉพาะในสคริปต์ที่ติดตั้งแต่ละสาขา
var BS2_ALIAS = {};

function bs2Clean_(s) { return String(s || '').replace(/[\u200b-\u200d\u2060\ufeff]/g, '').replace(/\r/g, '').replace(/\u00a0/g, ' '); }
function bs2Strip_(s) {                                             // ตัดคำนำหน้าทุกชั้น เช่น "K.คุณxxx"
  var re = new RegExp('^\\s*' + BS2_HON + '\\s*', 'i'), p;
  s = String(s || '').replace(/^คุุณ/, 'คุณ');
  do { p = s; s = s.replace(re, ''); } while (s !== p);
  return s.trim();
}
/* ตัดความต่างของตัวสะกดที่ไม่เปลี่ยนชื่อ: การันต์ วรรณยุกต์ ตัวซ้ำ ณ/น ทธ/ธ สระอะกลางคำ */
function bs2Loose_(s) {
  return String(s || '').toLowerCase().replace(/\s+/g, '').replace(/[ก-ฮ]์/g, '').replace(/[์็่้๊๋]/g, '').replace(/ณ/g, 'น').replace(/ทธ/g, 'ธ').replace(/ะ(?=[ก-ฮ])/g, '').replace(/([ก-ฮ])\1/g, '$1');
}
function bs2Patients_() {
  var sh = SpreadsheetApp.openById(SOURCE_SPREADSHEET_ID).getSheetByName(SOURCE_PROFILE_SHEET);
  var v = sh.getDataRange().getValues(), h = v[0].map(String), ix = function (n) { return h.indexOf(n); };
  var iN = ix('ชื่อคนไข้'), iA = ix('Active/Not'), iZ = ix('Zone'), iR = ix('เลขห้อง'), iB = h.findIndex(function (x) { return x.indexOf('Bedside') >= 0; });
  if (iN < 0 || iA < 0 || iB < 0) throw new Error('หาคอลัมน์ใน Customer_Profile ไม่เจอ');
  return { sh: sh, col: iB + 1, list: bs2List_(v.slice(1), iN, iA, iZ, iR, iB) };
}
function bs2List_(rows, iN, iA, iZ, iR, iB) {
  var out = [];
  rows.forEach(function (r, i) {
    var name = bs2Clean_(r[iN]).replace(/\s+/g, ' ').trim(); if (!name) return;
    var bare = bs2Strip_(name), first = bare.split(' ')[0];
    out.push({ name: name, bare: bare, first: first, lf: bs2Loose_(first), active: String(r[iA]).trim() === 'Active', zone: String(r[iZ] || ''), room: String(r[iR] || ''), row: i + 2, old: String(r[iB] || '') });
  });
  return out;
}

/* โซนที่หัวโพสต์บอก → true ตรง / false ไม่ตรง / null หัวโพสต์ไม่ได้บอก */
function bs2ZoneOk_(header, p, coarse) {
  var h = String(header || '').toLowerCase(), z = p.zone.toLowerCase().replace(/\s+/g, ''), m;
  if ((m = h.match(/zone\s*([abc])(?![a-z])/))) return z.indexOf('zone' + m[1]) === 0;
  if (/phase\s*2|ph\s*2/.test(h)) return /phase2|ph2/.test(z);
  var fl = []; h.replace(/(?:ชั้น|floor)\s*(\d)/g, function (a, n) { fl.push(n); return a; });
  var share = /share/.test(h), vip = /vip/.test(h);
  if (share && !fl.length && (m = h.match(/share\s*(\d)(?![\d\/])/))) fl.push(m[1]);
  if (!share && !vip && !fl.length) return null;
  var onFl = fl.some(function (n) { return z.indexOf('floor' + n) >= 0; });
  if (/share|-vip|phase2/.test(z)) return (share ? /share/.test(z) : vip ? /vip/.test(z) : true) && (!fl.length || onFl);   // อนุสาวรีย์
  // พระราม 3: "VIP+ ชั้น1" · "ชั้น3/8" = ห้อง X (ห้อง 8 เตียง) · "ชั้น3 เคาน์เตอร์" = ห้องอื่นของชั้น
  if (onFl && p.room && !coarse) { var x8 = /^x/i.test(p.room); if (/ชั้น\s*\d\s*\/\s*8/.test(h)) return x8; if (/ชั้น\s*\d\s*เคา[นท]์?เตอร์/.test(h)) return !x8; }
  return (vip && z.indexOf('vip') === 0) || onFl;
}
/* คนไข้ทุกคน (รวมที่ออกแล้ว) ที่ชื่อแรกเข้ากับคำนี้ · ใช้ดูว่าเป็นชื่อคนไหม */
function bs2Named_(key, pats) {
  var k = String(key || '').toLowerCase(), l = bs2Loose_(k);
  if (k.length < 2) return [];
  var a = pats.filter(function (p) { return p.first.toLowerCase() === k; });
  if (!a.length) a = pats.filter(function (p) { return l.length >= 3 && p.lf === l; });
  return a;
}
/* หาเจ้าของ: { p } เมื่อแน่ใจ · { why, c } เมื่อไม่แน่ใจ */
function bs2Match_(b, header, pats) {
  var act = pats.filter(function (p) { return p.active; }), key = b.key, k = key.toLowerCase(), all = bs2Named_(key, pats), c = bs2Named_(key, act);
  if (!c.length && key.length >= 4) c = act.filter(function (p) { var s = p.bare.replace(/\s+/g, '').toLowerCase(); return s.indexOf(k) === 0 && k.length >= p.first.length * 0.6; });
  var ak = (key + b.num + b.rest).replace(/\s+/g, '').toLowerCase(), hz = String(header || '').toLowerCase().match(/zone\s*([abc])(?![a-z])/);
  var al = BS2_ALIAS[ak] || (hz && BS2_ALIAS[ak + '@' + hz[1]]), ap = al && act.filter(function (p) { return p.name === al; });
  if (ap && ap.length === 1) return { p: ap[0], al: 1 };
  if (!c.length) return { why: 'ไม่พบคนไข้ Active — ไม่เขียน', c: [] };
  if (c.length > 1 && b.rest) {                                     // มีนามสกุลต่อท้าย
    var sn = bs2Loose_(b.rest.split(/\s+/)[0]), s = c.filter(function (p) { var q = bs2Loose_(p.bare.split(' ')[1]); return q && (sn.length >= 2 && q.indexOf(sn) === 0 || sn.length >= 3 && sn.indexOf(q) === 0); });
    if (s.length === 1) return { p: s[0] };
  }
  if (c.length > 1 && b.room) { var rm = c.filter(function (p) { return bs2Room_(p.room) === b.room; }); if (rm.length === 1) return { p: rm[0] }; }
  if (c.length > 1) { var zc = c.filter(function (p) { return bs2ZoneOk_(header, p, true) === true; }); if (zc.length) c = zc; }
  if (c.length > 1) {                                               // ชื่อซ้ำในชั้นเดียวกัน: ห้องต้องตรง และรายการต้องต่อเนื่องกับของเดิมด้วย
    var zf = c.filter(function (p) { return bs2ZoneOk_(header, p) === true; });
    if (zf.length === 1 && bs2Same_(b.body, zf[0].old) >= 0.5) c = zf;
  }
  if (c.length > 1) return { why: 'ชื่อซ้ำ (' + c.map(function (p) { return p.name; }).join(', ') + ') — ไม่เขียน', c: c };
  var z = bs2ZoneOk_(header, c[0]);
  if (z === false && c[0].first.toLowerCase() !== k && c[0].bare.replace(/\s+/g, '').toLowerCase().indexOf(k) !== 0) return { why: 'สะกดไม่ตรงและโซนไม่ตรงกับ ' + c[0].name + ' — ไม่เขียน', c: c };
  // "xxx 2" / ชื่อที่มีหลายคนในทะเบียน: โซนในหัวโพสต์ต้องตรง ไม่งั้นอาจเป็นอีกคน
  if (b.num && z !== true && !(b.room && bs2Room_(c[0].room) === b.room)) return { why: 'ชื่อมีเลขต่อท้าย และโซนไม่ยืนยันว่าเป็น ' + c[0].name + ' — ไม่เขียน', c: c };
  if (z === false && all.length > 1) return { why: 'โซนไม่ตรงกับ ' + c[0].name + ' — ไม่เขียน', c: c };
  return { p: c[0] };
}
/* สัดส่วนบรรทัดของเดิมที่ยังอยู่ในโพสต์ใหม่ (0–1) */
function bs2Same_(body, old) {
  var n = bs2Lines_(body), o = bs2Lines_(old).filter(function (x) { return x.length > 5; });
  return o.length < 2 ? 0 : o.filter(function (x) { return n.indexOf(x) >= 0; }).length / o.length;
}
function bs2Room_(s) { var m = String(s || '').toUpperCase().match(/^([A-Z]{1,2}\d{1,2})/); return m ? m[1] : ''; }

/* แยกโพสต์เป็นรายคน → { header, blocks:[{tag,key,num,rest,room,numbered,body}] } */
function bs2Parse_(text, pats) {
  var t = bs2Clean_(text), hits = [], m;
  var add = function (i, end, key, o) { hits.push({ i: i, end: end, key: key, o: o || {} }); };
  // 1) แบบเดิม "1.คุณxxx" อยู่ตรงไหนก็ได้ (โพสต์บรรทัดเดียวก็มี)
  var re = new RegExp('(^|\\s)(\\d{1,2})\\s*[.)]{1,2}\\s*((?:' + BS2_HON + '\\s*)+)' + BS2_NAME, 'gi');
  while ((m = re.exec(t))) add(m.index + m[1].length, re.lastIndex, m[4], { numbered: 1 });
  // 2) ทีละบรรทัด
  var pos = 0, lines = t.split('\n'), roomLine = null;
  var rNum = new RegExp('^([\\s.]*)(?:(\\d{1,2})\\s*[.)]{0,2}|([A-Z]{1,2}\\d{1,2})\\s*[.)]{0,2})\\s*((?:' + BS2_HON + '\\s*)+)' + BS2_NAME, 'i');
  var rTypo = new RegExp('^(\\s*)(?:(\\d{1,2})\\s*[.)]{0,2}|([A-Z]{1,2}\\d{1,2})\\s*[.)]{0,2})?\\s*' + BS2_TYPO + '\\s*' + BS2_NAME);
  var rBare = new RegExp('^(\\s*)((?:' + BS2_HON + '\\s*)+)' + BS2_NAME, 'i');
  var rPlain = new RegExp('^(\\s*)(?:(\\d{1,2})\\s*[.)]{1,2}|([A-Z]{1,2}\\d{1,2})\\s*[.)]{0,2})\\s*' + BS2_NAME);
  var rHead = new RegExp('(bed\\s*side[^\\n]{0,12}?)((?:' + BS2_HON + '\\s*)+)' + BS2_NAME, 'i');
  lines.forEach(function (ln) {
    var x, tail;
    if ((x = ln.match(rNum))) add(pos, pos + x[0].length, x[5], { numbered: 1, room: bs2Room_(x[3]) });
    else if ((x = ln.match(rTypo)) && bs2Named_(x[4], pats).length) add(pos + x[1].length, pos + x[0].length, x[4], { numbered: x[2] || x[3] ? 1 : 0, room: bs2Room_(x[3]) });
    else if ((x = ln.match(rBare)) && !BS2_NOT.test(x[3])) {
      tail = ln.slice(x[0].length).trim();
      if (bs2Named_(x[3], pats).length ? tail.length <= 45 : tail.length <= 20) add(pos + x[1].length, pos + x[0].length, x[3], { room: roomLine });
    } else if ((x = ln.match(rPlain)) && bs2Named_(x[4], pats).length && ln.slice(x[0].length).trim().length <= 25) add(pos + x[1].length, pos + x[0].length, x[4], { numbered: 1, room: bs2Room_(x[3]) });
    else if ((x = ln.match(rHead)) && !BS2_NOT.test(x[3]) && ln.length <= 70) add(pos + ln.indexOf(x[2], x.index + x[1].length), pos + x.index + x[0].length, x[3]);
    else if (roomLine && (x = ln.match(new RegExp('^(\\s*)' + BS2_NAME + '\\s*$'))) && bs2Named_(x[2], pats).length) add(pos + x[1].length, pos + x[0].length, x[2], { numbered: 1, room: roomLine });
    else if ((x = ln.match(/^(\s*\d{1,2}\s*[.)]{1,2}\s*)([^\d\-:=,()]{3,30})(?:\([^)]*\))?\s*$/))) {          // คำนำหน้าแปลกๆ แต่ลงท้ายด้วยชื่อคนไข้
      var tl = x[2].trim(), who = pats.filter(function (p) { return p.active && p.first.length >= 4 && tl.slice(-p.first.length) === p.first; })[0];
      if (who) add(pos, pos + x[1].length + x[2].length, who.first, { numbered: 1 });
    }
    x = ln.match(/^\s*([A-Z]{1,2}\d{1,2})\s*[.)]?\s*$/); if (x) roomLine = x[1]; else if (ln.trim()) roomLine = null;
    pos += ln.length + 1;
  });
  hits.sort(function (a, b) { return a.i - b.i || b.end - a.end; });
  hits = hits.filter(function (h, k) { return !k || h.i >= hits[k - 1].end; });
  var blocks = hits.map(function (h, k) {
    var body = t.slice(h.end, k + 1 < hits.length ? hits[k + 1].i : t.length), n = body.match(/^\s?\(?(\d)\)?(?=\s*(?:\n|$|[(\-#*]))/), num = '';
    if (n) { num = n[1]; body = body.slice(n[0].length); }
    var nx = hits[k + 1], lm = nx && nx.o.room && body.match(/\n\s*([A-Z]{1,2}\d{1,2})\s*[.)]?\s*$/);
    if (lm && lm[1] === nx.o.room) body = body.slice(0, lm.index);   // เลขห้องบรรทัดเดี่ยว ("W1.") เป็นของคนถัดไป (Note 24/12/2569)
    var eol = body.split('\n')[0].trim(), rest = /^[ก-๙A-Za-z][^\d:(\-]*$/.test(eol) && eol.length <= 40 ? eol : '';
    return { tag: t.slice(h.i, h.end).replace(/^[\s.]*(?:\d{1,2}\s*[.)]{0,2}\s*)?/, '').replace(/\s+/g, '') + (num ? ' ' + num : ''), key: h.key, num: num, rest: rest, room: h.o.room || '', numbered: h.o.numbered || 0, body: body };
  });
  return { header: hits.length ? t.slice(0, hits[0].i) : t, blocks: blocks };
}
function bs2Body_(b, p, al) {
  var ls = b.body.split('\n');
  if (al && b.rest) ls[0] = '';
  if (p && b.rest) { var sn = bs2Loose_(p.bare.split(' ').slice(1).join('')).slice(0, 3), f = bs2Loose_(b.rest).slice(0, 3); if (sn.length === 3 && f.length >= 2 && sn.indexOf(f) === 0 || /^[a-z .]+$/i.test(b.rest) && /[a-z]/i.test(p.bare)) ls[0] = ''; }
  return ls.filter(function (s) { return !/^\s*@/.test(s) && !/^\s*ชั้น\s*\d\s*$/.test(s); }).join('\n').trim();
}
/* วางแผนว่าจะเขียนอะไรให้ใคร (ไม่แตะชีต) */
function bs2Plan_(text, pats, today) {
  var P = bs2Parse_(text, pats), out = [], byRow = {};
  var people = P.blocks.length, head = P.header + '\n' + bs2Clean_(text).split('\n').slice(0, 6).join('\n');
  var got = P.blocks.map(function (b) { var M = bs2Match_(b, P.header, pats); return { b: b, p: M.p, why: M.why, body: bs2Body_(b, M.p, M.al) }; });
  // โพสต์เดียวมีสองรายการที่ชี้มาคนเดียวกัน ("xxx" กับ "xxx 2") = อาจเป็นคนละคน ห้ามรวม
  got.forEach(function (g) { if (g.p) (byRow[g.p.row] = byRow[g.p.row] || []).push(g); });
  Object.keys(byRow).forEach(function (k) {
    var L = byRow[k].filter(function (g, i) { return bsLineFmt_(g.body).length >= 3 || (i === byRow[k].length - 1); }); if (L.length < 2) { byRow[k].forEach(function (g) { if (g !== L[0]) g.skip = 1; }); return; }
    var near = L.filter(function (g) { return bs2Same_(g.body, g.p.old) >= 0.5; });
    L.forEach(function (g) { if (near.length !== 1 || g !== near[0]) { g.why = 'ในโพสต์มีชื่อนี้มากกว่า 1 รายการ (' + g.p.name + ') — ไม่เขียน'; g.p = null; } });
  });
  got.forEach(function (g) {
    if (g.skip) return;
    if (!g.p) out.push({ tag: g.b.tag, neu: bsLineFmt_(g.body), status: g.why, unsure: 1 });
    else out.push({ tag: g.b.tag, name: g.p.name, row: g.p.row, old: g.p.old, body: g.body });
  });
  // โพสต์สั้นถึงคนเดียว ("เพิ่มยา bedside คุณ...") = เพิ่มต่อท้าย ห้ามทับของเดิม เว้นแต่บอกว่าแก้ไข/ยกเลิกเดิม
  var addMode = /เพิ่ม/.test(head.split('\n').filter(function (s) { return /bed\s*side/i.test(s) || /^\s*เพิ่ม/.test(s); }).join(' ')) || (people === 1 && !(P.blocks[0] || {}).numbered);
  if (/แก้ไข|ยกเลิก\s*bed\s*side\s*เดิม/i.test(head)) addMode = false;
  out.forEach(function (r) {
    if (r.unsure) return;
    r.neu = bsLineFmt_(r.body); delete r.body;
    var o = bs2Lines_(r.old), n = bs2Lines_(r.neu);
    if (/^\(?\s*(ไม่มี|admit|แอดมิท)?\s*\)?$/i.test(r.neu.trim()) || r.neu.length < 3) { r.status = 'เนื้อหาว่าง — ไม่เขียน'; return; }
    if (addMode && o.length && !o.every(function (x) { return n.indexOf(x) >= 0; })) {
      var extra = r.neu.split('\n').filter(function (x) { return o.indexOf(bs2Line_(x)) < 0; });
      if (!extra.length) { r.neu = r.old; r.status = 'เหมือนเดิม'; return; }
      r.neu = r.old.replace(/\s+$/, '') + '\n➕ เพิ่ม ' + today + '\n' + extra.join('\n'); r.add = 1;
    }
    r.status = o.join('|') === bs2Lines_(r.neu).join('|') ? 'เหมือนเดิม' : (r.add ? 'จะเพิ่มต่อท้าย' : 'จะอัปเดต');
  });
  return out;
}
function bs2Line_(x) { return bs2Clean_(x).replace(/\s+/g, ' ').trim(); }
function bs2Lines_(s) { return String(s || '').split('\n').map(bs2Line_).filter(String); }
/* บรรทัดที่ไม่ใช่รายการยา: หัวข้อที่ระบบใส่เอง / "Bedside:" / เลขห้องโดดๆ ("W1.") → ไม่ต้องขึ้นในแจ้งเตือน Bedside เปลี่ยน (Note 24/12/2569)
   เลขที่ขึ้นต้น B D K ไม่ซ่อน เพราะอาจเป็นวิตามิน (B12, D3, K1) */
function bs2Quiet_(s) {
  return bsLines_(s).filter(function (x) {
    x = String(x).trim();
    return !/^\*\*(ข้อมูล|เพิ่ม)จากโพสต์กลุ่มวันที่[^*]*\*\*$/.test(x) && !/^bed\s*side\s*:?$/i.test(x) && !/^[AC-CE-JL-Z][A-Z]?\d{1,2}[.)]$/.test(x);
  });
}

/* ตัวจริง: ผลลัพธ์หน้าตาเดียวกับ bsLineApply_ */
function bs2Apply_(text, opt) {
  opt = opt || {};
  if (PropertiesService.getScriptProperties().getProperty('BS2_OFF') === 'TRUE') return bsLineApply_(text, opt);
  var D = bs2Patients_(), out = bs2Plan_(text, D.list, Utilities.formatDate(new Date(), 'Asia/Bangkok', 'd/M'));
  out.forEach(function (r) {
    if (!/^จะ/.test(r.status || '') || opt.dry) return;
    D.sh.getRange(r.row, D.col).setValue(r.neu); r.status = r.add ? 'อัปเดตแล้ว (เพิ่มต่อท้าย)' : 'อัปเดตแล้ว';
  });
  return out;
}

/* กดรันเองได้ ไม่เขียนอะไรลงชีต: ลองอ่านโพสต์ล่าสุดที่เก็บไว้ แล้วพิมพ์ว่าจะไปลงที่ใคร */
function bs2Check() {
  var sh = [SpreadsheetApp.openById(SOURCE_SPREADSHEET_ID), SpreadsheetApp.getActiveSpreadsheet()].map(function (s) { return s && s.getSheetByName('Bedside_จากไลน์'); }).filter(Boolean)[0];
  var raw = sh.getDataRange().getValues().filter(function (r) { return r[2] === '(ต้นฉบับ)' && r[8]; }).slice(-4);
  raw.forEach(function (r) {
    console.log('── ' + r[0] + '\n' + bs2Apply_(String(r[8]), { dry: true }).map(function (x) { return x.tag + ' → ' + (x.name || '-') + ' · ' + x.status; }).join('\n'));
  });
}

/* ข้อความที่ไม่มีคำว่า bedside (พยาบาลส่งแยกทีละคน เช่น "5.คุณ..."): นับเป็นโพสต์ Bedside เฉพาะเมื่อ
   ขึ้นต้นด้วยเลขข้อ + ชื่อที่มีคนเดียวในทะเบียน และรายการเดิมยังอยู่อย่างน้อยครึ่งหนึ่ง (Note 25/12/2569) */
function bs2NoWord_(text, pats) {
  try {
  if (PropertiesService.getScriptProperties().getProperty('BS2_OFF') === 'TRUE') return false;
  var t = bs2Clean_(text).replace(/^\s*@[^\n]*\n/, '');
  if (t.length < 20 || !/^\s*\d{1,2}\s*[.)]/.test(t) || t.indexOf('\n') < 0) return false;
  pats = pats || bs2Patients_().list;
  var P = bs2Parse_(t, pats);
  return P.blocks.length > 0 && P.blocks.every(function (b) {
    var M = bs2Match_(b, P.header, pats);
    if (!b.numbered || !M.p || (!b.rest && bs2Named_(b.key, pats).length > 1)) return false;
    var n = bs2Lines_(bs2Body_(b, M.p, M.al)), o = bs2Lines_(M.p.old).filter(function (x) { return x.length > 5; });
    var same = o.filter(function (x) { return n.indexOf(x) >= 0; }).length;
    return same > 0 && same >= o.length / 2;
  });
  } catch (e) { console.log('bs2NoWord_: ' + e); return false; }
}
