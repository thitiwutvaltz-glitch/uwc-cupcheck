/**
 * บัญชีธนาคาร + ใบวิชาชีพของพนักงาน (แท็บที่ 3 ในหน้า 👥 สมัครงาน) · ไฟล์เพิ่มในโปรเจกต์ UWC Supply API · 23/12/2569
 * Note: ใช้แค่ เลขบัญชี/ธนาคาร + ใบ สบส. (NA/CG) + ใบพยาบาล (RN) + ใบกายภาพ (PT)
 * ใช้ชีต "ทะเบียนพนักงาน - Uwellcare" ชุดเดียวกับแอป AppSheet: แท็บ ใบรับรอง, ประเภทใบรับรอง, พนักงาน + ฟอร์มข้อมูลพนักงาน (คนที่ยังไม่อยู่ในแท็บ พนักงาน เช่น นักกายภาพ)
 * เรียกจาก hr_ (action ขึ้นต้นด้วย hrCert) เฉพาะสิทธิ์เต็มของหน้าสมัครงาน · ไม่มีการลบ
 * เลขบัญชี: อ่านอย่างเดียว รายชื่อส่งแค่ 4 ตัวท้าย เลขเต็มส่งทีละคนเมื่อแตะดู (hrCertBank) และบันทึกว่าใครดู · ไม่ส่งเลขบัตร/ค่าจ้าง
 * คนที่ไม่มี ID ในแท็บ พนักงาน ใช้รหัส "R" + แฮชของชื่อ (คงที่ทุกครั้ง) เขียนในช่อง พนักงาน และใส่ชื่อไว้ในหมายเหตุ
 */
var HRC_T = { cert: 'ใบรับรอง', type: 'ประเภทใบรับรอง', emp: 'พนักงาน' };
var HRC_DIR = '1P_46eHyeyeo22j11pl5OqIgKD6zQ53TA';   // โฟลเดอร์ ใบรับรอง_Images ของแอป

function hrCert_(b, who) {
  var fn = { hrCertList: hrcList_, hrCertSave: hrcSave_, hrCertPhoto: hrcPhoto_, hrCertBank: hrcBank_ }[b.action];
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
// 3 ใบที่ใช้ → ชื่อชนิดตามชีต
function hrcTypes_() {
  return hrcObjs_(HRC_T.type).map(function (t) {
    var n = t['ประเภทใบรับรอง'], g = /สพส\.?\s?14/.test(n) ? 'NA' : /การพยาบาลและการผดุงครรภ์/.test(n) ? 'RN' : /วิชาชีพกายภาพ/.test(n) ? 'PT' : '';
    return { n: n, g: g, warn: +t['แจ้งเตือนล่วงหน้าวัน'] || 90 };
  }).filter(function (t) { return t.g; });
}
// รายชื่อคนทำงานอยู่: แท็บ พนักงาน + ฟอร์มลงทะเบียนที่ยังไม่มีในแท็บ พนักงาน (ชื่อหรือเบอร์เดียวกัน = คนเดียวกัน)
// _bk = บัญชีที่เจอ [{src,bank,no,name}] เลขซ้ำกันเก็บครั้งเดียว · ใช้ภายในเท่านั้น ห้ามส่งออกทั้งก้อน
function hrcPeople_() {
  var seen = {}, out = [];
  var mark = function (nm, tel, p) { if (nm.length > 2 && !seen['n' + nm]) seen['n' + nm] = p; if (tel && !seen['t' + tel]) seen['t' + tel] = p; };
  var bank = function (p, src, r) {
    var no = r['เลขบัญชี'].replace(/[\s\-']/g, ''), key = no.replace(/^0+/, ''); if (key.replace(/\D/g, '').length < 6) return;
    var same = p._bk.filter(function (x) { return x.no.replace(/^0+/, '') === key; })[0];
    if (same) { if (no.length > same.no.length) same.no = no; same.bank = same.bank || r['ธนาคาร']; same.name = same.name || r['ชื่อบัญชี'] || ''; return; }
    p._bk.push({ src: src, bank: r['ธนาคาร'], no: no, name: r['ชื่อบัญชี'] || '' });
  };
  hrcObjs_(HRC_T.emp).forEach(function (e) {
    var full = [e['ชื่อ'], e['นามสกุล']].filter(Boolean).join(' '), nm = hrcNm_(full);
    if (!e.ID || !nm) return;
    var p = { k: e.ID, k2: hrcKey_(nm), nm: full, nick: e['ชื่อเล่น'], pos: hrcPos_(e['ตำแหน่ง']), br: hrcBr_(e['สาขา']), _bk: [] };
    mark(nm, hrcTel_(e['เบอร์โทร']), p);
    if (/ลาออก|พ้นสภาพ|เลิกจ้าง|ไม่ผ่าน/.test(e['สถานะพนักงาน']) || e['วันที่ออก']) return;
    bank(p, 'ทะเบียนพนักงาน', e); out.push(p);
  });
  hrcObjs_(HR_T.reg).reverse().forEach(function (r) {   // แถวใหม่สุดก่อน
    var full = [r['ชื่อ'], r['นามสกุล']].filter(Boolean).join(' '), nm = hrcNm_(full), tel = hrcTel_(r['เบอร์โทรศัพท์']);
    if (!nm) return;
    var p = seen['n' + nm] || (tel && seen['t' + tel]);
    if (!p) { p = { k: hrcKey_(nm), nm: full, nick: r['ชื่อเล่น'], pos: hrcPos_(r['ตำแหน่ง']), br: hrcBr_(r['สาขา']), _bk: [] }; mark(nm, tel, p); out.push(p); }
    bank(p, 'ฟอร์มลงทะเบียน ' + r['ประทับเวลา'].split(/[ ,]/)[0], r);
  });
  return out;
}
function hrcOut_(c) {
  return { id: c.ID, t: c['ประเภทใบรับรอง'], no: c['เลขที่ใบ'], by: c['หน่วยงานที่ออก'], iss: hrcDay_(c['วันที่ออก']), exp: hrcDay_(c['วันหมดอายุ']), ph: c['รูปใบรับรอง'] ? 1 : 0 };
}
function hrcList_() {
  var P = hrcPeople_(), by = {}, T = hrcTypes_(), ok = {};
  T.forEach(function (t) { ok[t.n] = 1; });
  P.forEach(function (p) {
    p.certs = []; by[p.k] = p; if (p.k2) by[p.k2] = p;
    p.bank = p._bk.length ? p._bk[0].bank : ''; p.no = p._bk.length ? hrMask_(p._bk[0].no) : ''; p.nb = p._bk.length;
  });
  hrcObjs_(HRC_T.cert).forEach(function (c) { var p = by[c['พนักงาน']]; if (c.ID && p && ok[c['ประเภทใบรับรอง']]) p.certs.push(hrcOut_(c)); });
  P.forEach(function (p) { delete p._bk; delete p.k2; });
  return { types: T, people: P, today: Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd') };
}
// เลขบัญชีเต็มของ 1 คน · มากกว่า 1 แถว = เลขในทะเบียนกับฟอร์มไม่ตรงกัน
function hrcBank_(b, who) {
  var p = hrcPeople_().filter(function (x) { return x.k === b.k; })[0]; if (!p) throw new Error('ไม่พบพนักงานคนนี้ กรุณาโหลดใหม่');
  hrLog_(who, 'hrCertBank', p.k, p.nm);
  return { list: p._bk };
}
// เพิ่มใบ (id ใหม่จากหน้าเว็บ) หรือแก้ใบเดิม (id เดิม) · ส่งซ้ำด้วย id เดิม = แถวเดียว
function hrcSave_(b, who) {
  var id = String(b.id || ''), t = String(b.t || ''), exp = hrcDay_(b.exp), iss = hrcDay_(b.iss);
  if (!/^[0-9a-f]{8}$/.test(id)) throw new Error('รหัสใบไม่ถูกต้อง');
  if (!hrcTypes_().some(function (x) { return x.n === t; })) throw new Error('กรุณาเลือกชนิดใบ');
  if (b.exp && !exp) throw new Error('วันหมดอายุไม่ถูกต้อง');
  if (exp && (exp < '2015-01-01' || exp > '2060-01-01')) throw new Error('วันหมดอายุไม่ถูกต้อง');
  if (iss && exp && iss >= exp) throw new Error('วันที่ออกต้องก่อนวันหมดอายุ');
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
    var note = old ? old[col('หมายเหตุ')] : (p.k.charAt(0) === 'R' && p.k.length === 9 ? 'ชื่อ: ' + p.nm + ' · ' : '') + 'เพิ่มจากเว็บ โดย ' + who.name;
    var set = { 'ประเภทใบรับรอง': t, 'เลขที่ใบ': safe(b.no), 'วันที่ออก': dt(iss), 'วันหมดอายุ': dt(exp), 'หมายเหตุ': note };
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
  hrLog_(who, 'hrCertSave', id, (old ? 'แก้' : 'เพิ่ม') + ' ' + p.nm + ' | ' + t + ' | หมด ' + (exp || '-') + (old ? ' | เดิม ' + old[col('ประเภทใบรับรอง')] + ' ' + old[col('วันหมดอายุ')] : '') + (ph ? ' | รูปใหม่' : ''));
  return { cert: { id: id, t: t, no: String(b.no || '').trim().slice(0, 120), by: old ? old[col('หน่วยงานที่ออก')] : '', iss: iss, exp: exp, ph: ph || (old && old[col('รูปใบรับรอง')]) ? 1 : 0 } };
}
function hrcPhoto_(b, who) {
  var c = hrcObjs_(HRC_T.cert).filter(function (x) { return x.ID === String(b.id || ''); })[0];
  var f = c && c['รูปใบรับรอง'].split('/').pop(); if (!f) throw new Error('ใบนี้ไม่มีรูป');
  var it = DriveApp.getFolderById(HRC_DIR).getFilesByName(f); if (!it.hasNext()) throw new Error('ไม่พบไฟล์รูป');
  var file = it.next(); if (file.getSize() > 4500000) throw new Error('รูปใหญ่เกินไป');
  var bl = file.getBlob(); hrLog_(who, 'hrCertPhoto', c.ID, '');
  return { mime: bl.getContentType(), data: Utilities.base64Encode(bl.getBytes()) };
}
