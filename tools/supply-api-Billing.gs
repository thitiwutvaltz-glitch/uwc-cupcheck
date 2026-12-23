/**
 * 💰 รอเรียกเก็บ (หน้าเว็บ /supply/ › เพิ่มเติม) · ไฟล์เพิ่มในโปรเจกต์ UWC Supply API · 17/12/2569
 * รวมรายการที่ต้องเก็บเงินญาติ ต่อคน จากข้อมูลที่บันทึกอยู่แล้ว (อ่านอย่างเดียว ไม่แก้ข้อมูลต้นทาง):
 *   🚑 เที่ยวรถไป รพ.  = ชีตสาขา แท็บ Ambulance_Trip (ราคา: ช่อง ค่ารถ ของเที่ยวนั้น > แท็บ Hospital_Rate > ค่าเริ่มต้น BILL_CAR ให้ CS ตรวจ)
 *   👩‍⚕️ คนพาไป        = เที่ยวรถที่มีชื่อเจ้าหน้าที่ไปกับรถ แต่ยังไม่มี "ค่าติดตามไป รพ." ในค่าใช้จ่ายคนไข้วันนั้น (300 ในเวร ให้ CS ตรวจ)
 *   💰 ค่าใช้จ่ายคนไข้ = แท็บ ค่าใช้จ่ายคนไข้ ที่ยัง "ยังไม่คิด" (ค่าติดตาม, Lab, ของที่ซื้อให้, สำรองจ่าย)
 *   📦 ของที่เบิกให้คนไข้ = ใบเบิก (เบิกให้ = คนไข้) × ราคาขายต่อหน่วยในใบเบิก
 *   (หัตถการ หน้าเว็บดึงจาก Proc API action billing เอง)
 * ทำเครื่องหมาย "ออกบิลแล้ว": แท็บ Web_เรียกเก็บแล้ว (สร้างเอง) เก็บคีย์ของแต่ละบรรทัด รายการค่าใช้จ่ายคนไข้ตั้งสถานะ คิดแล้ว ด้วย
 *
 * ต่อเข้า Code.js (doPost) หลัง `var who = verify_(b.idToken);` (ใกล้บรรทัด roster):
 *   if (/^bill(List|Mark)$/.test(String(b.action))) return json_(bill_(b, who));
 */
var BILL_DONE = 'Web_เรียกเก็บแล้ว';
var BILL_CAR = 1000, BILL_ESCORT = 300;
var BILL_SHEETS = { 'พระราม 3': '1qWCr49rEWfPPj1-nbwLA6SKTPLZnQcMEBSXKyCQMVbQ', 'ศรีนครินทร์': '1MhpahLINFnmLaDqNsZpsOeze2EnTOMG1jlAxBzAU18c', 'Victory': '1uf75LLGQqU55PiAJBlMlyKM-Ymv9Yt8EohQEr8-i0v0' };
var BILL_NOSTAFF = /^(|-|0|ไม่มี|ญาติ|ไม่|none|no)$/i;

function bill_(b, who) {
  var u = userOf_(who.sub);
  if (!u || u.status !== 'approved') return { ok: false, error: 'ยังไม่ได้รับอนุมัติ', code: 'pending' };
  u.who = who;
  try {
    var out = b.action === 'billMark' ? billMark_(b, u) : billList_(b, u);
    out.ok = true; return out;
  } catch (e) { console.error(e && e.stack || e); return { ok: false, error: String(e && e.message || e) }; }
}

function billDoneSheet_() {
  var s = ss_(), sh = s.getSheetByName(BILL_DONE);
  if (!sh) { sh = s.insertSheet(BILL_DONE); sh.appendRow(['คีย์', 'ที่มา', 'สาขา', 'คนไข้', 'รายการ', 'ยอด', 'เลขบิล', 'ออกบิลเมื่อ', 'โดย']); sh.setFrozenRows(1); sh.getRange('A:A').setNumberFormat('@'); }
  return sh;
}
function billDoneKeys_(store) {
  var sh = billDoneSheet_(), n = sh.getLastRow(), m = {};
  if (n < 2) return m;
  sh.getRange(2, 1, n - 1, 8).getValues().forEach(function (r) { if (String(r[2]) === store) m[String(r[0])] = { no: String(r[6] || ''), at: dayOf_(r[7]) }; });
  return m;
}
function billCell_(v, tz) {   // ค่าวันที่ในชีตสาขา → yyyy-MM-dd ตามเวลาไทยที่เห็นในเซลล์
  if (v instanceof Date) return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  return dayOf_(v);
}
function billTrips_(store, from) {
  var id = BILL_SHEETS[store]; if (!id) return [];
  var ss = SpreadsheetApp.openById(id), tz = ss.getSpreadsheetTimeZone() || TZ, sh = ss.getSheetByName('Ambulance_Trip'); if (!sh) return [];
  var rate = {}, hr = ss.getSheetByName('Hospital_Rate');
  if (hr && hr.getLastRow() > 1) hr.getRange(2, 1, hr.getLastRow() - 1, 2).getValues().forEach(function (r) { var p = num_(r[1]); if (r[0] && p > 0) rate[String(r[0]).trim()] = p; });
  var v = sh.getDataRange().getValues(), h = v[0].map(function (x) { return String(x).trim(); }), c = {};
  h.forEach(function (k, i) { c[k] = i; });
  var need = ['Trip_ID', 'ชื่อคนไข้', 'วันเวลาออก', 'โรงพยาบาล']; need.forEach(function (k) { if (c[k] === undefined) throw new Error('Ambulance_Trip ไม่มีคอลัมน์ ' + k); });
  var g = function (r, k) { return c[k] === undefined ? '' : r[c[k]]; }, out = [];
  for (var i = 1; i < v.length; i++) {
    var r = v[i], tid = String(g(r, 'Trip_ID') || '').trim(), name = String(g(r, 'ชื่อคนไข้') || '').trim(); if (!tid || !name) continue;
    var day = billCell_(g(r, 'วันเวลาออก'), tz); if (!day || day < from) continue;
    var hosp = String(g(r, 'โรงพยาบาล') || '').trim(), own = num_(g(r, 'ค่ารถ')), note = String(g(r, 'หมายเหตุ') || '').trim();
    var staff = [g(r, 'เจ้าหน้าที่ไปกับรถ'), g(r, 'เจ้าหน้าที่คนที่ 2')].map(function (x) { return String(x || '').trim(); }).filter(function (x) { return !BILL_NOSTAFF.test(x); });
    out.push({ id: tid, day: day, patient: name, hosp: hosp, why: String(g(r, 'เหตุฉุกเฉิน/อาการ') || '').trim(), staff: staff, note: note,
      oneWay: /รอบเดียว|เที่ยวเดียว|ขาเดียว/.test(note), price: own || rate[hosp] || 0, priceFrom: own ? 'ใบรถ' : rate[hosp] ? 'Hospital_Rate' : '' });
  }
  return out;
}
function billList_(b, u) {
  needPrice_(u);
  var store = String(b.store || ''); needStore_(u, store);
  var from = dayOf_(b.from) || addDays_(today_(), -45);
  if (from < addDays_(today_(), -120)) from = addDays_(today_(), -120);
  var done = billDoneKeys_(store), lines = [], warn = [], drafts = billDrafts_(store, from), inDraft = 0, hidden = [];
  var add = function (o) { var d = done[o.key]; if (d) return; var dm = billInDraft_(drafts, o); if (dm) { inDraft++; hidden.push({ patient: o.patient, day: o.day, text: o.text, amount: o.amount, draft: dm }); return; } lines.push(o); };
  // 23/12/69 หน้า 🚑 เรียกรถพยาบาล ใส่ค่ารถเป็นรายการในค่าใช้จ่ายคนไข้เอง (Charge_ID = ambnCid_) → เที่ยวนั้นไม่ต้องโชว์ซ้ำจาก Ambulance_Trip
  var ambCode = { 'Victory': 'VIC', 'ศรีนครินทร์': 'SRI', 'พระราม 3': 'RM3' }[store] || '', chgIds = {};
  ctable_(T.chg).rows.forEach(function (r) { var k = String(r.Charge_ID || '').trim(); if (k) chgIds[k] = 1; });
  // ค่าใช้จ่ายคนไข้ที่ยังไม่คิด
  var chg = ctable_(T.chg).rows.map(chgOut_).filter(function (c) { return c.store === store && c.status !== 'คิดแล้ว'; });
  var esc = {}; ctable_(T.chg).rows.map(chgOut_).forEach(function (c) { if (c.store === store && c.type === 'ค่าติดตามไป รพ.') esc[c.patient + '|' + c.day] = 1; });
  chg.forEach(function (c) {
    add({ key: 'chg:' + c.id, src: 'chg', patient: c.patient, day: c.day, kind: c.type === 'ค่าติดตามไป รพ.' ? 'พาไป' : c.type === 'ค่า Lab' ? 'แล็บ' : 'ค่าใช้จ่าย',
      text: c.type + (c.hosp ? ' ' + c.hosp : '') + (c.lab ? ' ' + c.lab : '') + (c.detail ? ' · ' + c.detail : ''), amount: c.total, from: 'ค่าใช้จ่ายคนไข้ · ' + (c.by || ''), check: false, chgId: c.id });
  });
  // เที่ยวรถ + คนพาไป
  try {
    billTrips_(store, from).forEach(function (t) {
      if (ambCode && typeof ambnCid_ === 'function' && chgIds[ambnCid_(ambCode, t.id)]) return;
      add({ key: 'trip:' + t.id, src: 'trip', patient: t.patient, day: t.day, kind: 'รถ', hosp: t.hosp,
        text: 'ค่ารถ' + (t.oneWay ? 'ไป รพ. (เที่ยวเดียว) ' : 'ไป - กลับ ') + t.hosp, amount: t.price || BILL_CAR,
        from: 'Ambulance_Trip' + (t.why ? ' · ' + t.why : '') + (t.note ? ' · ' + t.note : '') + (t.priceFrom ? ' · ราคาจาก ' + t.priceFrom : ' · ยังไม่มีราคาใน Hospital_Rate ใช้ค่าเริ่มต้น'), check: !t.priceFrom });
      if (t.staff.length && !Object.keys(esc).some(function (k) { var p = k.split('|'); return p[1] === t.day && billSame_(p[0], t.patient); }))
        add({ key: 'esc:' + t.id, src: 'trip', patient: t.patient, day: t.day, kind: 'พาไป', hosp: t.hosp,
          text: 'ค่าเจ้าหน้าที่ติดตามไป ' + t.hosp, amount: BILL_ESCORT, from: 'Ambulance_Trip · ไปกับรถ: ' + t.staff.join(', ') + ' · ยังไม่ได้บันทึกค่าติดตามในค่าใช้จ่ายคนไข้', check: true });
    });
  } catch (e) { warn.push('อ่านเที่ยวรถไม่ได้: ' + e.message); }
  // ของที่เบิกให้คนไข้
  var im = itemMap_(), head = {};
  ctable_(T.wd).rows.forEach(function (r) {
    if (String(r['คลัง']).trim() !== store || String(r['เบิกให้']).trim() !== 'คนไข้') return;
    var at = stamp_(r['วันเวลาเบิก']); if (at.slice(0, 10) < from) return;
    head[String(r.Withdraw_ID).trim()] = { patient: String(r['ผู้ป่วย'] || '').trim(), day: at.slice(0, 10) };
  });
  ctable_(T.wdl).rows.forEach(function (r) {
    var w = head[String(r.Withdraw_ID).trim()]; if (!w || !w.patient) return;
    var it = im[String(r.Item_ID).trim()] || {}, q = num_(r['จำนวน']), s = num_(r['จำนวนหน่วยย่อย']), p = num_(r['ราคาต่อหน่วย']) || it.price || 0;
    var amt = Math.round((p * q + (s && it.subN ? p * s / it.subN : 0)) * 100) / 100;
    add({ key: 'wdl:' + String(r.Line_ID || '').trim(), src: 'wd', patient: w.patient, day: w.day, kind: 'ของใช้',
      item: it.name || String(r.Item_ID), qty: q, unit: it.unit || '', sub: s, subUnit: it.sub || '',
      text: (it.name || String(r.Item_ID)) + ' ' + (q ? q + ' ' + (it.unit || '') : '') + (s ? ' ' + s + ' ' + (it.sub || '') : ''), amount: amt,
      from: 'เบิกของ · ราคาขายต่อหน่วย ' + p, check: !(p > 0) });
  });
  lines.sort(function (a, c) { return a.patient === c.patient ? (a.day < c.day ? -1 : 1) : (a.patient < c.patient ? -1 : 1); });
  var procDone = {}; Object.keys(done).forEach(function (k) { if (k.indexOf('proc:') === 0) procDone[k] = 1; });
  var open = {}; drafts.forEach(function (d) { if (d.status === 'pending' || d.status === 'approved') open[d.name] = { room: d.room, status: d.status, issueBy: d.issueBy }; });
  return { store: store, from: from, lines: lines, warn: warn, procDone: procDone, inDraft: inDraft, hidden: hidden, openDrafts: open, rates: { car: BILL_CAR, escort: BILL_ESCORT } };
}
// 23/12/69 ร่างบิล (แท็บ Web_ร่างบิล ในชีตเบิกของ) ของสาขานี้ที่ยังไม่ถูกข้าม · บรรทัดที่ใส่ในร่างบิลแล้วไม่ต้องโชว์ให้ CS อีก
var BILL_BR_TH = { 'Victory': ['Victory', 'อนุสาวรีย์'], 'ศรีนครินทร์': ['ศรีนครินทร์'], 'พระราม 3': ['พระราม 3'] };
function billDrafts_(store, from) {
  var sh = ss_().getSheetByName('Web_ร่างบิล'); if (!sh || sh.getLastRow() < 2) return [];
  var names = BILL_BR_TH[store] || [store], out = [];
  sh.getRange(2, 1, sh.getLastRow() - 1, 11).getValues().forEach(function (r) {
    var st = String(r[1] || '').trim(); if (st === 'skipped' || names.indexOf(String(r[2] || '').trim()) < 0) return;
    var j = {}; try { j = JSON.parse(String(r[10] || '{}')); } catch (e) { return; }
    var day = dayOf_(j.round || r[5]); if (day && day < from) return;
    out.push({ name: String(r[4] || ''), room: String(r[3] || ''), status: st, issueBy: dayOf_(r[5]), lines: (j.lines || []).map(function (l) { return { text: String(l.text || ''), amount: num_(l.amount) }; }) });
  });
  return out;
}
function billInDraft_(drafts, o) {
  var tx = String(o.text || ''), amt = num_(o.amount);
  var kw = o.kind === 'รถ' || /^ค่ารถ/.test(tx) ? /ค่ารถ|รถพยาบาล/ : o.kind === 'พาไป' ? /ติดตาม/ : o.kind === 'แล็บ' ? /lab|แล็บ|ตรวจเลือด/i : null;
  var hit = '';
  drafts.some(function (d) {
    if (!billSame_(d.name, o.patient)) return false;
    return d.lines.some(function (l) { var ok = billLineHit_(l, o, kw, tx, amt); if (ok) hit = d.room + ' · ' + l.text.slice(0, 80); return ok; });
  });
  return hit;
}
function billLineHit_(l, o, kw, tx, amt) {
  if (kw) return kw.test(l.text) && (l.amount === amt || (!!o.hosp && l.text.indexOf(o.hosp) >= 0));
  if (o.src === 'wd') return !!o.item && l.text.indexOf(o.item) >= 0;
  var w = tx.split(/[\s·]+/)[0]; return amt !== 0 && l.amount === amt && w.length >= 3 && l.text.indexOf(w) >= 0;
}
function billSame_(a, b) {
  var n = function (s) { return String(s || '').replace(/\s+/g, '').replace(/^(คุณ|นางสาว|นาง|นาย|น\.ส\.)/, ''); };
  a = n(a); b = n(b); if (!a || !b) return false; if (a === b) return true;
  var lo = a.length < b.length ? a : b, hi = a.length < b.length ? b : a; return lo.length >= 4 && hi.slice(-lo.length) === lo;
}
function billMark_(b, u) {
  needPrice_(u);
  var store = String(b.store || ''); needStore_(u, store);
  var items = (b.items || []).slice(0, 1500).map(function (x) {
    var k = String(x.key || ''); if (!/^(chg|trip|esc|wdl|proc):[\w\-|.]{1,80}$/.test(k)) throw new Error('รายการไม่ถูกต้อง');
    return { key: k, patient: str_(x.patient, 200), text: str_(x.text, 300), amount: num_(x.amount) };
  });
  if (!items.length) throw new Error('เลือกรายการ');
  var billNo = str_(b.billNo, 60), chgIds = items.filter(function (x) { return x.key.indexOf('chg:') === 0; }).map(function (x) { return x.key.slice(4); });
  if (chgIds.length) chgBill_({ ids: chgIds }, u);
  return withLock_(function () {
    var sh = billDoneSheet_(), have = billDoneKeys_(store), now = new Date(), rows = [];
    items.forEach(function (x) { if (have[x.key]) return; rows.push([x.key, x.key.split(':')[0], store, x.patient, x.text, x.amount, billNo, now, u.name]); });
    if (rows.length) sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
    audit_(u, 'billMark', billNo, store + ' ' + rows.length + ' รายการ');
    return { n: rows.length };
  });
}
