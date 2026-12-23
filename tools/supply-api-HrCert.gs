/**
 * ใบรับรองพนักงาน + เตือนใกล้หมดอายุ (แท็บที่ 3 ในหน้า 👥 สมัครงาน) · ไฟล์เพิ่มในโปรเจกต์ UWC Supply API · 23/12/2569
 * ใช้ชีต "ทะเบียนพนักงาน - Uwellcare" ชุดเดียวกับแอป AppSheet: แท็บ ใบรับรอง, ประเภทใบรับรอง, พนักงาน + ฟอร์มข้อมูลพนักงาน (คนที่ยังไม่อยู่ในแท็บ พนักงาน เช่น นักกายภาพ)
 * เรียกจาก hr_ (action ขึ้นต้นด้วย hrCert) เฉพาะสิทธิ์เต็มของหน้าสมัครงาน · ไม่ส่งเลขบัตร/บัญชี/ค่าจ้าง · ไม่มีการลบ
 * คนที่ไม่มี ID ในแท็บ พนักงาน ใช้รหัส "R" + แฮชของชื่อ (คงที่ทุกครั้ง) เขียนในช่อง พนักงาน และใส่ชื่อไว้ในหมายเหตุ
 */
var HRC_T = { cert: 'ใบรับรอง', type: 'ประเภทใบรับรอง', emp: 'พนักงาน' };
var HRC_DIR = '1P_46eHyeyeo22j11pl5OqIgKD6zQ53TA';   // โฟลเดอร์ ใบรับรอง_Images ของแอป
var HRC_NOEXP = '[ไม่มีวันหมดอายุ]';

function hrCert_(b, who) {
  var fn = { hrCertList: hrcList_, hrCertSum: hrcSum_, hrCertSave: hrcSave_, hrCertPhoto: hrcPhoto_ }[b.action];
  if (!fn) return { ok: false, error: 'ไม่รู้จักคำสั่ง' };
  var out = fn(b, who) || {}; out.ok = true; return out;
}
function hrcObjs_(name) {
  var t = hrRows_(name);
  return t.rows.map(function (r, i) { var o = { _row: i + 2 }; t.head.forEach(function (h, j) { if (h) o[h] = String(r[j] == null ? '' : r[j]).trim(); }); return o; });
}
// "2025-07-19" หรือ "19/7/2025" (พ.ศ. ก็ได้) → "2025-07-19" · อ่านไม่ได้ = ''
function hrcDay_(s) {
  s = String(s || '').trim();
  var m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/), y, mo, d;
  if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/))) { d = +m[1]; mo = +m[2]; y = +m[3]; }
  else return '';
  if (y > 2400) y -= 543;
  var t = new Date(Date.UTC(y, mo - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return '';
  return t.toISOString().slice(0, 10);
}
function hrcNm_(s) { return String(s || '').replace(/[\u200b\s]+/g, ' ').trim().replace(/^(นางสาว|นาง|นาย|น\.?\s?ส\.?|ว่าที่ร\.ต\.(หญิง|ญ\.)?|ms\.?|mr\.?|mrs\.?)\s*/i, '').replace(/[\s.\-]/g, '').toLowerCase(); }
function hrcTel_(s) { s = String(s || '').replace(/\D/g, ''); return s.length >= 9 ? s.slice(-9) : ''; }
function hrcPos_(p) {
  p = String(p || '');
  return /กายภาพ/.test(p) ? 'PT' : /^RN\b|พยาบาลวิชาชีพ/.test(p) ? 'RN' : /^PN\b/.test(p) ? 'PN' : /^NA\b/.test(p) ? 'NA' : /^CG\b/.test(p) ? 'CG' : p.replace(/\s*[–(].*$/, '').trim();
}
function hrcBr_(s) { s = String(s || ''); return /VIC|อนุสาวรีย์/i.test(s) ? 'อนุสาวรีย์' : /SRI|ศรี/i.test(s) ? 'ศรีนครินทร์' : /RAMA|พระราม/i.test(s) ? 'พระราม 3' : s; }
function hrcKey_(nm) {
  return 'R' + Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, nm, Utilities.Charset.UTF_8).slice(0, 4).map(function (x) { return ('0' + ((x + 256) % 256).toString(16)).slice(-2); }).join('');
}
function hrcTypes_() {
  return hrcObjs_(HRC_T.type).filter(function (t) { return t['ประเภทใบรับรอง']; }).map(function (t) {
    var e = t['มีวันหมดอายุ'], n = t['ประเภทใบรับรอง'];
    var pos = t['ใช้กับตำแหน่ง'].split(',').map(function (x) { return hrcPos_(x.trim()); }).filter(Boolean);
    return { n: n, pos: pos, exp: e === 'มี' ? 1 : e === 'ไม่มี' ? 0 : 2, warn: +t['แจ้งเตือนล่วงหน้าวัน'] || 60,
      // need = ต้องมีใบ + ต้องรู้วันหมด · ตรวจสุขภาพประจำปียังไม่นับรอบแรก (ต้องเก็บจากทุกคน)
      need: t['บังคับ'] === 'Y' && e === 'มี' && !/ตรวจสุขภาพ/.test(n) ? 1 : 0 };
  });
}
// รายชื่อคนทำงานอยู่: แท็บ พนักงาน + ฟอร์มลงทะเบียนที่ยังไม่มีในแท็บ พนักงาน (ชื่อหรือเบอร์เดียวกัน = คนเดียวกัน)
function hrcPeople_() {
  var seen = {}, out = [];
  var mark = function (nm, tel) { if (nm.length > 2) seen['n' + nm] = 1; if (tel) seen['t' + tel] = 1; };
  hrcObjs_(HRC_T.emp).forEach(function (e) {
    var full = [e['ชื่อ'], e['นามสกุล']].filter(Boolean).join(' '), nm = hrcNm_(full);
    if (!e.ID || !nm) return;
    mark(nm, hrcTel_(e['เบอร์โทร']));
    if (/ลาออก|พ้นสภาพ|เลิกจ้าง|ไม่ผ่าน/.test(e['สถานะพนักงาน']) || e['วันที่ออก']) return;
    out.push({ k: e.ID, k2: hrcKey_(nm), nm: full, nick: e['ชื่อเล่น'], pos: hrcPos_(e['ตำแหน่ง']), br: hrcBr_(e['สาขา']) });
  });
  hrcObjs_(HR_T.reg).reverse().forEach(function (r) {   // แถวใหม่สุดชนะ
    var full = [r['ชื่อ'], r['นามสกุล']].filter(Boolean).join(' '), nm = hrcNm_(full), tel = hrcTel_(r['เบอร์โทรศัพท์']);
    if (!nm || seen['n' + nm] || (tel && seen['t' + tel])) return;
    mark(nm, tel);
    out.push({ k: hrcKey_(nm), nm: full, nick: r['ชื่อเล่น'], pos: hrcPos_(r['ตำแหน่ง']), br: hrcBr_(r['สาขา']) });
  });
  return out;
}
function hrcOut_(c) {
  return { id: c.ID, t: c['ประเภทใบรับรอง'], no: c['เลขที่ใบ'], by: c['หน่วยงานที่ออก'], iss: hrcDay_(c['วันที่ออก']), exp: hrcDay_(c['วันหมดอายุ']),
    ph: c['รูปใบรับรอง'] ? 1 : 0, nx: c['หมายเหตุ'].indexOf(HRC_NOEXP) >= 0 ? 1 : 0 };
}
function hrcList_() {
  var P = hrcPeople_(), by = {};
  P.forEach(function (p) { p.certs = []; by[p.k] = p; if (p.k2) { by[p.k2] = p; delete p.k2; } });
  hrcObjs_(HRC_T.cert).forEach(function (c) { var p = by[c['พนักงาน']]; if (c.ID && p) p.certs.push(hrcOut_(c)); });
  return { types: hrcTypes_(), people: P, today: Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd') };
}
// ตัวเลขสำหรับหน้าแรก: ต่อคนต่อชนิดดูใบที่หมดช้าสุด (ต่ออายุแล้วใบเก่าไม่เตือน)
function hrcSum_() {
  var c = CacheService.getScriptCache(), h = c.get('hrcsum'); if (h) return JSON.parse(h);
  var L = hrcList_(), warn = {}, now = Date.parse(L.today), items = [];
  L.types.forEach(function (t) { warn[t.n] = t.warn; });
  L.people.forEach(function (p) {
    var best = {};
    p.certs.forEach(function (x) { if (x.nx) best[x.t] = 'x'; else if (x.exp && best[x.t] !== 'x' && (!best[x.t] || x.exp > best[x.t])) best[x.t] = x.exp; });
    Object.keys(best).forEach(function (t) {
      if (best[t] === 'x') return;
      var d = Math.round((Date.parse(best[t]) - now) / 864e5);
      if (d <= (warn[t] || 60)) items.push({ nm: p.nick || p.nm, br: p.br, t: t, exp: best[t], d: d });
    });
  });
  items.sort(function (a, b) { return a.d - b.d; });
  var out = { items: items, today: L.today };
  try { c.put('hrcsum', JSON.stringify(out), 600); } catch (e) {}
  return out;
}
// เพิ่มใบ (id ใหม่จากหน้าเว็บ) หรือแก้ใบเดิม (id เดิม) · ส่งซ้ำด้วย id เดิม = แถวเดียว
function hrcSave_(b, who) {
  var id = String(b.id || ''), t = String(b.t || ''), exp = hrcDay_(b.exp), iss = hrcDay_(b.iss), nx = b.nx ? 1 : 0;
  if (!/^[0-9a-f]{8}$/.test(id)) throw new Error('รหัสใบไม่ถูกต้อง');
  if (!hrcTypes_().some(function (x) { return x.n === t; })) throw new Error('กรุณาเลือกชนิดใบ');
  if (!nx && !exp) throw new Error('กรุณาใส่วันหมดอายุ หรือกด "ใบนี้ไม่มีวันหมดอายุ"');
  if (!nx && (exp < '2015-01-01' || exp > '2060-01-01')) throw new Error('วันหมดอายุไม่ถูกต้อง');
  if (iss && exp && !nx && iss >= exp) throw new Error('วันที่ออกต้องก่อนวันหมดอายุ');
  var p = hrcPeople_().filter(function (x) { return x.k === b.k; })[0]; if (!p) throw new Error('ไม่พบพนักงานคนนี้ กรุณาโหลดใหม่');
  var ph = '', m = String(b.photo || '').match(/^data:image\/jpeg;base64,([A-Za-z0-9+\/=]+)$/);
  if (b.photo && !m) throw new Error('รูปไม่ถูกต้อง');
  if (m && m[1].length > 2800000) throw new Error('รูปใหญ่เกินไป');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = hrSheet_(HRC_T.cert), v = sh.getDataRange().getDisplayValues(), head = v[0].map(function (h) { return String(h).trim(); });
    var col = function (h) { var i = head.indexOf(h); if (i < 0) throw new Error('หัวคอลัมน์ในชีตเปลี่ยน: ' + h); return i; };
    var cId = col('ID'), row = 0;
    for (var i = 1; i < v.length; i++) if (v[i][cId] === id) row = i + 1;
    var old = row ? v[row - 1] : null;
    if (old && [p.k, p.k2].indexOf(old[col('พนักงาน')]) < 0) throw new Error('ใบนี้เป็นของพนักงานคนอื่น กรุณาโหลดใหม่');
    if (m) {
      var name = id + '.รูปใบรับรอง.' + Utilities.formatDate(new Date(), TZ, 'HHmmss') + '.jpg';
      DriveApp.getFolderById(HRC_DIR).createFile(Utilities.newBlob(Utilities.base64Decode(m[1]), 'image/jpeg', name));
      ph = 'ใบรับรอง_Images/' + name;
    }
    var safe = function (s) { s = String(s || '').trim().slice(0, 120); return /^[=+\-@]/.test(s) ? "'" + s : s; };
    var dt = function (s) { var a = s.split('-'); return s ? new Date(+a[0], +a[1] - 1, +a[2]) : ''; };
    var note = old ? old[col('หมายเหตุ')].replace(HRC_NOEXP, '').trim() : (p.k.charAt(0) === 'R' && p.k.length === 9 ? 'ชื่อ: ' + p.nm + ' · ' : '') + 'เพิ่มจากเว็บ โดย ' + who.name;
    var set = { 'ประเภทใบรับรอง': t, 'เลขที่ใบ': safe(b.no), 'วันที่ออก': dt(iss), 'วันหมดอายุ': nx ? '' : dt(exp), 'หมายเหตุ': (nx ? HRC_NOEXP + ' ' : '') + note };
    if (ph) set['รูปใบรับรอง'] = ph;
    if (!old) {
      set.ID = id; set['พนักงาน'] = p.k; set['วันที่บันทึก'] = dt(Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'));
      row = sh.getLastRow() + 1;
      if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 50);
      sh.getRange(row, cId + 1).setNumberFormat('@');   // รหัสอย่าง 12345678 / 1234e567 ห้ามกลายเป็นตัวเลข
    }
    Object.keys(set).forEach(function (h) {
      var r = sh.getRange(row, col(h) + 1);
      if (/^วัน/.test(h)) r.setNumberFormat('yyyy-mm-dd'); else if (h === 'เลขที่ใบ' || h === 'พนักงาน') r.setNumberFormat('@');
      r.setValue(set[h]);
    });
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  try { CacheService.getScriptCache().remove('hrcsum'); } catch (e) {}
  hrLog_(who, 'hrCertSave', id, (old ? 'แก้' : 'เพิ่ม') + ' ' + p.nm + ' | ' + t + ' | หมด ' + (nx ? 'ไม่มี' : exp) + (old ? ' | เดิม ' + old[col('ประเภทใบรับรอง')] + ' ' + old[col('วันหมดอายุ')] : '') + (ph ? ' | รูปใหม่' : ''));
  return { cert: { id: id, t: t, no: String(b.no || '').trim().slice(0, 120), by: old ? old[col('หน่วยงานที่ออก')] : '', iss: iss, exp: nx ? '' : exp, ph: ph || (old && old[col('รูปใบรับรอง')]) ? 1 : 0, nx: nx } };
}
function hrcPhoto_(b, who) {
  var c = hrcObjs_(HRC_T.cert).filter(function (x) { return x.ID === String(b.id || ''); })[0];
  var f = c && c['รูปใบรับรอง'].split('/').pop(); if (!f) throw new Error('ใบนี้ไม่มีรูป');
  var it = DriveApp.getFolderById(HRC_DIR).getFilesByName(f); if (!it.hasNext()) throw new Error('ไม่พบไฟล์รูป');
  var file = it.next(); if (file.getSize() > 4500000) throw new Error('รูปใหญ่เกินไป');
  var bl = file.getBlob(); hrLog_(who, 'hrCertPhoto', c.ID, '');
  return { mime: bl.getContentType(), data: Utilities.base64Encode(bl.getBytes()) };
}
