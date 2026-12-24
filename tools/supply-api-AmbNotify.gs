/**
 * AmbNotify.gs — 💚 แจ้งญาติเรื่องรถพยาบาล จากหน้าเว็บ /app/?amb (23/12/2569)
 * ใช้ช่องส่ง LINE OA ที่มีอยู่แล้วของแต่ละสาขา (ptRelayCall_ ใน Roster.gs → PtRelay ในสคริปต์ OA) ไม่ต้องแก้สคริปต์/งานตั้งเวลาของสาขาไหน
 * ผู้รับ = ญาติที่ยืนยันแล้วของคนไข้คนนั้น · ข้อความแบบเดียวกับ ambMessage_ เดิม · ส่งได้ครั้งเดียวต่อเที่ยว (ดูช่อง สถานะส่ง)
 * ไม่แตะช่อง ส่งให้ญาติ ของแอป งาน 19:00 ของศรีนครินทร์จึงไม่ส่งซ้ำ
 * ติดตั้ง: เพิ่มไฟล์นี้ใน "UWC Supply API" แล้วเพิ่มบรรทัดนี้ใน doPost ก่อน var u = userOf_(who.sub);
 *   if (b.action === 'ambNotify') return json_(ambNotify_(b, who));   // b.br = VIC|SRI|RM3, b.id = Trip_ID, b.dry · b.fare = ใส่ค่ารถ (ambFare_)
 */
var AMBN = {
  VIC: {ss: '1uf75LLGQqU55PiAJBlMlyKM-Ymv9Yt8EohQEr8-i0v0', th: 'อนุสาวรีย์', tel: '083-934-3281'},
  SRI: {ss: '1MhpahLINFnmLaDqNsZpsOeze2EnTOMG1jlAxBzAU18c', th: 'ศรีนครินทร์', tel: '099-847-8871'},
  RM3: {ss: '1qWCr49rEWfPPj1-nbwLA6SKTPLZnQcMEBSXKyCQMVbQ', th: 'พระราม 3', tel: '090-280-6449'}
};
function ambnWho_(who) {
  var m = extUsers_('med', MED_ID, 'Cup_LineUsers')[who.sub]; if (ok_(m)) return m.name || who.name || 'พยาบาล';
  var u = userOf_(who.sub); if (u && u.status === 'approved') return u.name || who.name || 'CS';
  return '';
}
function ambnTel_(v) { var d = String(v == null ? '' : v).replace(/\D/g, ''); if (/^[1-9]\d{8}$/.test(d)) d = '0' + d; return d.length === 10 ? d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6) : /^0*$/.test(d) ? '' : d; }
function ambnRow_(B, id) {
  var ss = SpreadsheetApp.openById(B.ss), sh = ss.getSheetByName('Ambulance_Trip'), n = sh.getLastRow(), w = sh.getLastColumn(), h = sh.getRange(1, 1, 1, w).getValues()[0].map(function (x) { return String(x).trim(); });
  var st = Math.max(2, n - 599), v = n < 2 ? [] : sh.getRange(st, 1, n - st + 1, w).getValues(), c = h.indexOf('Trip_ID');
  for (var i = v.length - 1; i >= 0; i--) if (String(v[i][c]) === id) { var o = {}; h.forEach(function (k, j) { o[k] = v[i][j]; }); return { sh: sh, row: st + i, col: h.indexOf('สถานะส่ง') + 1, o: o, tz: ss.getSpreadsheetTimeZone() }; }
  throw new Error('ไม่พบเที่ยวรถนี้ในชีต');
}
/* ข้อความ: หัว + คู่ ป้าย/ค่า ใช้ทั้งตัวอย่างบนเว็บและการ์ดใน LINE จึงตรงกันเสมอ */
function ambnMsg_(B, R) {
  var o = R.o, g = function (k) { var s = String(o[k] == null ? '' : o[k]).trim(); return s === '-' || /^0+$/.test(s) ? '' : s; }, d = o['วันเวลาออก'];
  if (!(d instanceof Date)) d = Utilities.parseDate(String(d), R.tz, 'M/d/yyyy H:mm:ss');
  var when = Utilities.formatDate(d, R.tz, 'd/M/') + (Number(Utilities.formatDate(d, R.tz, 'yyyy')) + 543) + ' เวลา ' + Utilities.formatDate(d, R.tz, 'HH:mm') + ' น.';
  var note = String(o['หมายเหตุ'] || ''), rt = note.indexOf('รับกลับจาก รพ.') === 0, ap = note.indexOf('ไปตามนัด') === 0, org = 'U Well Care สาขา' + B.th;
  var P = [['ผู้ป่วย', g('ชื่อคนไข้')]], who = function (n, t) { return n + (ambnTel_(t) ? ' · โทร ' + ambnTel_(t) : ''); };
  if (rt) P.push(['🕒 รถออกไปรับ', when], ['🏥 รับจาก', g('โรงพยาบาล')], ['📍 กลับมาที่', org]);
  else P.push(['🕒 ออกจากศูนย์', when], ['📍 จาก', org], ['🏥 ไปที่', g('โรงพยาบาล') || '-'], [ap ? '📋 เรื่องที่ไปหาหมอ' : '📋 อาการ/เหตุที่นำส่ง', g('เหตุฉุกเฉิน/อาการ') || '-']);
  if (g('รถพยาบาล')) P.push(['🚑 รถ', who(g('รถพยาบาล'), g('เบอร์รถพยาบาล'))]);
  if (g('เจ้าหน้าที่ไปกับรถ')) P.push(['เจ้าหน้าที่ที่ไปด้วย', who(g('เจ้าหน้าที่ไปกับรถ'), g('เบอร์เจ้าหน้าที่'))]);
  if (g('เจ้าหน้าที่คนที่ 2')) P.push(['เจ้าหน้าที่คนที่ 2', who(g('เจ้าหน้าที่คนที่ 2'), g('เบอร์เจ้าหน้าที่คนที่ 2'))]);
  P.push(['📞 ติดต่อกลับศูนย์', 'พยาบาล ' + B.tel]);
  return { title: rt ? '🚑 แจ้งรับผู้ป่วยกลับศูนย์' : ap ? '🚑 แจ้งพาผู้ป่วยไปพบแพทย์ตามนัด' : '🚑 แจ้งนำส่งผู้ป่วยไปโรงพยาบาล', rows: P, foot: 'ทางศูนย์จะแจ้งความคืบหน้าอีกครั้งค่ะ 🙏', er: !rt && !ap };
}
function ambnFlex_(M) {
  return { type: 'bubble', size: 'mega',
    header: { type: 'box', layout: 'vertical', backgroundColor: M.er ? '#B3261E' : '#2F5480', paddingAll: '14px', contents: [{ type: 'text', text: M.title, color: '#FFFFFF', weight: 'bold', size: 'md', wrap: true }] },
    body: { type: 'box', layout: 'vertical', spacing: 'md', paddingAll: '14px', contents: M.rows.map(function (r) { return { type: 'box', layout: 'vertical', contents: [{ type: 'text', text: r[0], size: 'xs', color: '#64748B' }, { type: 'text', text: r[1] || '-', size: 'sm', color: '#1F2A44', weight: 'bold', wrap: true }] }; })
      .concat([{ type: 'separator' }, { type: 'text', text: M.foot, size: 'sm', color: '#334155', wrap: true }]) } };
}
/* 💰 ค่ารถ (คุณ Note 23/12: ค่ารถควรไปเรียกเก็บ): ลงช่อง ค่ารถ ของเที่ยว + เป็นรายการ "ยังไม่คิด" ใน ค่าใช้จ่ายคนไข้ (/supply/) ในครั้งเดียว
   หนึ่งเที่ยว = หนึ่งรายการเสมอ (รหัสคำนวณจาก Trip_ID) ใส่ใหม่ = แก้รายการเดิม · ล้างค่ารถ = เอารายการออก · คิดเงินแล้ว = แก้ไม่ได้ */
var AMBN_CHG = 'ค่ารถพยาบาล';
function ambnCid_(br, id) { return Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, 'amb|' + br + '|' + id).slice(0, 4).map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join(''); }
function ambnPt_(store, name) {   // ชื่อในทะเบียนกลาง ถ้าเขียนต่างกันแค่คำนำหน้า/ช่องว่าง · ออกจากศูนย์ไปแล้ว = ใช้ชื่อตามเที่ยวรถ
  var k = function (s) { return String(s || '').replace(/^\s*(คุณ|นางสาว|นาง|นาย)\s*/, '').replace(/\s+/g, ''); }, L = patients_(store), i;
  for (i = 0; i < L.length; i++) if (L[i].name === name) return name;
  var m = L.filter(function (p) { return k(p.name) === k(name); }); return m.length === 1 ? m[0].name : cn_(store, name);
}
function ambFare_(b, who, B, id) {
  var u = userOf_(who.sub); if (!u || u.status !== 'approved') return { ok: false, error: 'ใส่ค่ารถได้เฉพาะ CS และแอดมิน', code: 'denied' };
  var store = storeOf_(b.br); needStore_(u, store);
  var raw = String(b.fare).trim(), v = raw === '' ? 0 : qty_(raw, 100000), cid = ambnCid_(b.br, id);
  return withLock_(function () {
    var R = ambnRow_(B, id), o = R.o, c = R.sh.getRange(1, 1, 1, R.sh.getLastColumn()).getValues()[0].map(function (x) { return String(x).trim(); }).indexOf('ค่ารถ') + 1;
    if (c < 1) throw new Error('ชีตไม่มีช่อง ค่ารถ');
    var t = wtable_(T.chg), r = findRow_(t, 'Charge_ID', cid), name = String(o['ชื่อคนไข้']).trim();
    if (r && String(r['สถานะ']).trim() === 'คิดแล้ว') { if (num_(r['ราคาเรียกเก็บ']) === v) return { ok: true, price: v, billed: 1 }; throw new Error('ค่ารถเที่ยวนี้คิดเงินแล้ว ' + num_(r['ราคาเรียกเก็บ']) + ' บาท แก้จากหน้านี้ไม่ได้'); }
    if (v > 0) {
      var d = o['วันเวลาออก']; if (!(d instanceof Date)) d = Utilities.parseDate(String(d), R.tz, 'M/d/yyyy H:mm:ss');
      var x = { 'รายละเอียด': str_('รถ ' + String(o['รถพยาบาล'] || '-').replace(/^รถ\s*/, '') + (/ไปรอบเดียว/.test(String(o['หมายเหตุ'])) ? ' · ไปเที่ยวเดียว' : ''), 500), 'โรงพยาบาล': str_(o['โรงพยาบาล'], 100), 'ราคาทุน': v, 'ราคาเรียกเก็บ': v };
      if (r) setCells_(t, r._row, x);
      else { x.Charge_ID = cid; x['วันที่'] = dateFrom_(Utilities.formatDate(d, R.tz, 'yyyy-MM-dd')); x['สาขา'] = store; x.Patient_ID = store + '|' + ambnPt_(store, name); x['ประเภท'] = AMBN_CHG; x['สถานะ'] = 'ยังไม่คิด'; x['หมายเหตุ'] = 'จากหน้าเรียกรถพยาบาล'; x['ผู้บันทึก'] = 'เว็บ: ' + u.name; appendRows_(t, [x], { 'วันที่': FMT_D }); }
    } else if (r) { t.sh.deleteRow(r._row); dropCopies_(T.chg); }   // รายการที่หน้านี้สร้างเองและยังไม่คิดเงินเท่านั้น
    R.sh.getRange(R.row, c).setValue(v || '');
    audit_(u, 'ambFare', cid, store + ' ' + name + ' ' + (v || 'เอาออก'));
    return { ok: true, price: v || null };
  });
}
function ambNotify_(b, who) {
  var by = ambnWho_(who); if (!by) return { ok: false, error: 'แจ้งญาติได้เฉพาะพยาบาล CS และแอดมิน', code: 'denied' };
  var B = AMBN[b.br], id = String(b.id || ''); if (!B || !/^\w{4,20}$/.test(id)) return { ok: false, error: 'ข้อมูลไม่ครบ' };
  if (b.fare != null) { try { return ambFare_(b, who, B, id); } catch (e) { return { ok: false, error: String((e && e.message) || e) }; } }
  var R = ambnRow_(B, id), M = ambnMsg_(B, R), name = String(R.o['ชื่อคนไข้']).trim(), was = String(R.o['สถานะส่ง'] || '');
  if (b.dry) { var r0 = ptRelayCall_(B.th, { patient: name, dry: true }); return { ok: !!r0.ok, n: r0.n || 0, msg: M, was: was, error: r0.error }; }
  if (R.col < 1) return { ok: false, error: 'ชีตไม่มีช่อง สถานะส่ง' };
  var now = function () { return Utilities.formatDate(new Date(), TZ, 'd/M HH:mm'); };
  // จองสถานะก่อนส่ง: กดซ้ำหรือกดพร้อมกันสองเครื่อง ส่งได้คนเดียว
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { was = String(R.sh.getRange(R.row, R.col).getValue() || ''); if (/^(✅|⏳)/.test(was)) return { ok: true, already: 1, status: was }; R.sh.getRange(R.row, R.col).setValue('⏳ กำลังส่ง ' + now() + ' (จากเว็บ)'); SpreadsheetApp.flush(); } finally { lock.releaseLock(); }
  var r = null, st;
  try { r = ptRelayCall_(B.th, { patient: name, alt: M.title + ' ' + name, flex: ambnFlex_(M), by: 'รถพยาบาล · ' + by }); }
  catch (e) { return { ok: false, status: was, error: 'ไม่แน่ใจว่าส่งถึงหรือยัง ดูในแชท LINE ของศูนย์ก่อน ถ้ายังไม่มีข้อความให้โทรแจ้งญาติ' }; }   // คงสถานะ ⏳ กันส่งซ้ำ
  if (!r.ok) st = '❌ ส่งไม่สำเร็จ ' + now() + ' (จากเว็บ)';
  else if (!r.n) st = '⚪ ญาติยังไม่ได้ลงทะเบียน LINE (โทรแจ้งญาติเอง)';
  else if (!r.sent) st = '❌ ส่งไม่สำเร็จ ' + now() + ' (จากเว็บ)';
  else st = '✅ ส่งญาติแล้ว ' + r.sent + (r.sent < r.n ? '/' + r.n : '') + ' คน ' + now() + ' (จากเว็บ)';
  R.sh.getRange(R.row, R.col).setValue(st);
  return { ok: !!(r.ok && (r.sent || !r.n)), n: r.n || 0, sent: r.sent || 0, status: st, error: r.ok && (r.sent || !r.n) ? '' : 'ส่งไม่สำเร็จ ' + (r.error || '') + ' ลองใหม่หรือโทรแจ้งญาติ' };
}
