/**
 * ✏️ แก้ไข / ยกเลิก / นำกลับ ใบเบิก (หน้าเว็บ /supply/ › ใบเบิกล่าสุด) · ไฟล์เพิ่มในโปรเจกต์ UWC Supply API · 25/12/2569
 * กติกา (Note เลือก 25/12/69): CS แก้ได้ทุกใบในสาขาตัวเอง ย้อนหลัง 31 วัน · เก่ากว่านั้น หรือร่างบิลอนุมัติ/ออกบิลแล้ว = เฉพาะแอดมิน
 *   ร่างบิลรอตรวจ = แก้ได้ แล้วขึ้นคำเตือน (flags) ในร่างบิล ไม่แก้ยอดบรรทัดในร่างให้ · ออกบิลแล้วไม่แตะบิล
 * ไม่ลบแถว: ยกเลิก = ตั้งจำนวนเป็น 0 (ยอดสต็อก ร่างบิล รายงาน คิดจากแถวนี้ทั้งหมด จึงถูกเองทุกที่) ค่าก่อน/หลังเก็บในแท็บ Web_แก้ใบเบิก
 * นับสต็อกไปแล้วหลังเบิก (บันทึกนับ สถานะ ปรับยอดแล้ว): เหตุผล "ลงผิด" ใส่แถว ปรับจากการนับ หักกลับ เพื่อคงยอดที่นับไว้ · "คืนของ" ไม่หัก เพราะของกลับเข้าคลังจริง
 *
 * ต่อเข้า Code.gs: ACTIONS wdInfo: wdInfo_, wdEdit: wdEdit_ · withdrawals_ เรียก wdMark_(out, im, u) ก่อนคืนค่า · report_/personUse_ ข้ามบรรทัดจำนวน 0
 */
var WE_TAB = 'Web_แก้ใบเบิก', WE_DAYS = 31, WE_BD_START = '2026-12-18';   // ร่างบิลเริ่มเก็บในชีต 18/12/69
var WE_HEAD = ['ID', 'เวลา', 'Withdraw_ID', 'คลัง', 'คำสั่ง', 'เหตุผล', 'หมายเหตุ', 'โดย', 'LineUserId', 'ก่อน', 'หลัง', 'หักยอดนับ'];
var WE_REASONS = ['ลงผิด', 'คืนของ'];
var WE_MARK = /\s*\[ยกเลิกแล้ว[^\]]*\]$/;

function weTab_() {
  var s = ss_(), sh = s.getSheetByName(WE_TAB);
  if (!sh) { sh = s.insertSheet(WE_TAB); sh.appendRow(WE_HEAD); sh.setFrozenRows(1); sh.getRange('A:A').setNumberFormat('@'); sh.getRange('C:C').setNumberFormat('@'); sh.getRange('J:L').setNumberFormat('@'); }
  return table_(WE_TAB);
}
function weJson_(s, d) { try { return JSON.parse(String(s || '')) || d; } catch (e) { return d; } }
function weRec_(r) {
  return { cid: String(r.ID), at: stamp_(r['เวลา']), id: String(r.Withdraw_ID).trim(), op: String(r['คำสั่ง']), reason: String(r['เหตุผล'] || ''), note: String(r['หมายเหตุ'] || ''),
    by: String(r['โดย'] || ''), before: weJson_(r['ก่อน'], { lines: [] }), after: weJson_(r['หลัง'], { lines: [] }), comp: weJson_(r['หักยอดนับ'], []) };
}
// ประวัติทั้งหมด เรียงเก่า → ใหม่ (แท็บยังไม่มี = ว่าง)
function weHist_() { if (!ss_().getSheetByName(WE_TAB)) return []; return ctable_(WE_TAB).rows.map(weRec_); }

function weBase_(it, q, s) { return q + (it && it.subN > 0 ? s / it.subN : 0); }
function weR_(n) { return Math.round(n * 1000) / 1000; }
function weState_(h, ls) {
  return { patient: String(h['ผู้ป่วย'] || '').trim(), note: String(h['หมายเหตุ'] || ''),
    lines: ls.map(function (r) { return { id: String(r.Line_ID).trim(), item: String(r.Item_ID).trim(), qty: num_(r['จำนวน']), sub: num_(r['จำนวนหน่วยย่อย']), price: num_(r['ราคาต่อหน่วย']) }; }) };
}
// ลายนิ้วมือของใบ: กันสองคนแก้ทับกัน
function weFp_(s) { return s.patient + '|' + s.lines.map(function (l) { return l.id + ':' + l.item + ':' + l.qty + ':' + l.sub; }).sort().join(','); }
function weLoad_(id, fresh) {
  var wt = fresh ? wtable_(T.wd) : ctable_(T.wd), lt = fresh ? wtable_(T.wdl) : ctable_(T.wdl);
  var h = findRow_(wt, 'Withdraw_ID', id); if (!h) throw new Error('ไม่พบใบเบิกนี้');
  return { wt: wt, lt: lt, h: h, ls: lt.rows.filter(function (r) { return String(r.Withdraw_ID).trim() === id; }) };
}
function weLast_(hist) { return hist.length ? hist[hist.length - 1] : null; }

/* ---------- บิล ---------- */
function weDrafts_(store, patient) {
  var names = BILL_BR_TH[store] || [store];
  return bdRead_().rows.filter(function (d) {
    if (d.status === 'skipped' || names.indexOf(String(d.branch || '').trim()) < 0) return false;
    var s = uidSame_(store, d.name, patient); return s === null ? billSame_(d.name, patient) : s;
  });
}
function weIso_(v) { var d = new Date(String(v || '')); return v && !isNaN(d.getTime()) ? Utilities.formatDate(d, TZ, 'yyyy-MM-dd HH:mm') : ''; }
// state: none | old (ก่อนมีร่างบิลในระบบ ไม่รู้) | pending | approved | issued
function weBill_(drafts, id, at) {
  var has = function (d) { return (d.lines || []).some(function (l) { return String(l.src || '').indexOf(id) >= 0; }) || (d.flags || []).some(function (f) { return String(f).indexOf(id) >= 0; }); };
  var pick = function (list) { for (var i = 0; i < 3; i++) { var st = ['issued', 'approved', 'pending'][i], m = list.filter(function (d) { return d.status === st; }); if (m.length) return m[0]; } return null; };
  var d = pick(drafts.filter(has))
    || pick(drafts.filter(function (x) { return (x.status === 'approved' || x.status === 'issued') && (weIso_(x.decidedAt) || weIso_(x.issuedAt)) >= at; }))
    || pick(drafts.filter(function (x) { return x.status === 'pending' && (!x.alertedAt || String(x.alertedAt).slice(0, 10) >= at.slice(0, 10)); }));
  if (d) return { state: d.status, room: String(d.room || ''), no: String(d.issuedNo || ''), draft: d };
  return { state: at.slice(0, 10) < WE_BD_START ? 'old' : 'none', room: '', no: '' };
}
function weBillOf_(store, patient, id, at) { return patient ? weBill_(weDrafts_(store, patient), id, at) : { state: 'none', room: '', no: '' }; }
function weWhy_(u, at, bill) {
  if (u.role === 'แอดมิน') return '';
  if (at.slice(0, 10) < addDays_(today_(), -WE_DAYS)) return 'ใบเก่ากว่า ' + WE_DAYS + ' วัน ให้แอดมินแก้';
  if (bill.state === 'approved') return 'ร่างบิลอนุมัติแล้ว ให้แอดมินแก้';
  if (bill.state === 'issued') return 'ออกบิลแล้ว ให้แอดมินแก้';
  return '';
}

/* ---------- นับสต็อก ---------- */
// ของที่นับและปรับยอดแล้วในคลังนี้ตั้งแต่วันนั้น: { Item_ID: 'after' | 'same' } · same = นับวันเดียวกัน ไม่รู้ก่อนหรือหลัง
function weCounts_(store, day, fresh) {
  var out = {};
  (fresh ? wtable_(T.cnt) : ctable_(T.cnt)).rows.forEach(function (r) {
    if (storeOf_(r['คลัง']) !== store || String(r['สถานะ'] || '').trim() !== 'ปรับยอดแล้ว') return;
    var d = dayOf_(r['วันที่']), k = String(r.Item_ID).trim(); if (!d || d < day) return;
    if (d > day) out[k] = 'after'; else if (!out[k]) out[k] = 'same';
  });
  return out;
}
// วันที่ใช้เทียบกับการนับ: นำใบที่ยกเลิกเพราะ "คืนของ" กลับ = เทียบจากวันที่ยกเลิก นอกนั้นเทียบจากวันที่เบิก
function weRefDay_(at, last) { return last && last.op === 'cancel' && last.reason === 'คืนของ' ? last.at.slice(0, 10) : at.slice(0, 10); }

/* ---------- อ่าน ---------- */
function weLines_(lines, im, u) {
  return lines.map(function (l) {
    var it = im[l.item] || {}, o = { id: l.id, item: l.item, name: it.name || l.item, unit: it.unit || '', qty: l.qty, sub: l.sub, subUnit: it.sub || '', subN: it.subN || 0 };
    if (u.price) o.price = l.price; return o;
  });
}
function wdInfo_(b, u) {
  var id = str_(b.id, 60), x = weLoad_(id), store = storeOf_(x.h['คลัง']); needStore_(u, store);
  var at = stamp_(x.h['วันเวลาเบิก']), st = weState_(x.h, x.ls), im = itemMap_();
  var hist = weHist_().filter(function (r) { return r.id === id; }), last = weLast_(hist), off = !!last && last.op === 'cancel';
  var bill = weBillOf_(store, st.patient, id, at), show = off ? last.before : st;
  return { id: id, fp: weFp_(st), cancelled: off, cancelReason: off ? last.reason : '', why: weWhy_(u, at, bill), bill: { state: bill.state, room: bill.room, no: bill.no },
    patient: show.patient, lines: weLines_(show.lines.filter(function (l) { return l.qty || l.sub; }), im, u), counts: weCounts_(store, weRefDay_(at, last)),
    hist: hist.map(function (r) { return { at: r.at, op: r.op, reason: r.reason, note: r.note, by: r.by, what: weDiff_(r.before, r.after, im) }; }).reverse() };
}
function weAmt_(it, l) { return (l.qty || !l.sub ? l.qty + ' ' + (it.unit || '') : '') + (l.sub ? (l.qty ? ' + ' : '') + l.sub + ' ' + (it.sub || '') : ''); }
function weDiff_(a, c, im) {
  var out = [], A = {}; if (a.patient !== c.patient) out.push('คนไข้ ' + a.patient + ' เป็น ' + c.patient);
  a.lines.forEach(function (l) { A[l.id] = l; });
  c.lines.forEach(function (l) {
    var o = A[l.id] || { qty: 0, sub: 0 }, it = im[l.item] || { name: l.item }; if (o.qty === l.qty && o.sub === l.sub) return;
    out.push(it.name + ' ' + (o.qty || o.sub ? 'จาก ' + weAmt_(it, o).trim() + (l.qty || l.sub ? ' เป็น ' + weAmt_(it, l).trim() : ' เอาออก') : 'เพิ่ม ' + weAmt_(it, l).trim()));
  });
  return out;
}
// ใส่ป้าย แก้แล้ว/ยกเลิกแล้ว ในรายการใบเบิก · ใบที่ยกเลิกแสดงจำนวนก่อนยกเลิก
function wdMark_(list, im, u) {
  var by = {}; weHist_().forEach(function (r) { by[r.id] = r; });
  list.forEach(function (o) {
    var r = by[o.id]; o.note = o.note.replace(WE_MARK, '');
    if (r && r.op === 'cancel') { o.st = 'cancel'; o.lines = weLines_(r.before.lines, im, u); } else if (r) o.st = 'edit';
    o.lines = o.lines.filter(function (l) { return l.qty || l.sub; });
  });
  return list;
}

/* ---------- เขียน ---------- */
function wdEdit_(b, u) {
  var id = str_(b.id, 60), op = pick_(b.op, ['edit', 'cancel', 'restore'], 'คำสั่ง');
  return once_(b.cid, function (cid) {
    return withLock_(function () {
      var t = weTab_(), done = findRow_(t, 'ID', cid), x = weLoad_(id, true), store = storeOf_(x.h['คลัง']); needStore_(u, store);
      if (done) { var dr = weRec_(done); if (dr.id !== id) throw new Error('รหัสรายการไม่ถูกต้อง'); weApply_(x, store, dr); var da = stamp_(x.h['วันเวลาเบิก']); return { id: id, again: true, warn: weFlagBills_(dr, store, da, weBillOf_(store, dr.before.patient, id, da), itemMap_()) }; }   // เน็ตหลุดแล้วส่งซ้ำ: เขียนให้ครบตามที่จดไว้
      var at = stamp_(x.h['วันเวลาเบิก']), now = weState_(x.h, x.ls), im = itemMap_();
      if (String(b.fp || '') !== weFp_(now)) throw new Error('มีคนแก้ใบนี้ไปแล้ว กรุณาเปิดใบนี้ใหม่');
      if (now.lines.some(function (l, i) { return !l.id || now.lines.some(function (m, j) { return j !== i && m.id === l.id; }); })) throw new Error('ใบนี้มีรหัสบรรทัดไม่ครบ แจ้ง Note');
      var last = weLast_(t.rows.map(weRec_).filter(function (r) { return r.id === id; })), off = !!last && last.op === 'cancel';
      if (op === 'restore' ? !off : off) throw new Error(off ? 'ใบนี้ยกเลิกไปแล้ว' : 'ใบนี้ไม่ได้ถูกยกเลิก');
      var bill = weBillOf_(store, now.patient, id, at), why = weWhy_(u, at, bill); if (why) throw new Error(why);
      var reason = op === 'restore' ? last.reason : pick_(b.reason, WE_REASONS, 'เหตุผล');
      var next = weNext_(b, op, now, last, x.h, store, im, u);
      if (weFp_(next) === weFp_(now)) throw new Error('ยังไม่ได้แก้อะไร');
      // ผลต่อสต็อก: บวก = คืนเข้าคลัง
      var delta = {}, add = function (l, k) { delta[l.item] = weR_((delta[l.item] || 0) + k * weBase_(im[l.item], l.qty, l.sub)); };
      now.lines.forEach(function (l) { add(l, 1); }); next.lines.forEach(function (l) { add(l, -1); });
      var items = Object.keys(delta).filter(function (k) { return delta[k]; });
      if (reason === 'คืนของ' && op === 'edit' && (next.patient !== now.patient || items.some(function (k) { return delta[k] < 0; }))) throw new Error('คืนของเข้าคลัง ใช้ลดจำนวนเท่านั้น ถ้าลงชื่อหรือของผิด เลือก "ลงผิด"');
      var comp = [];
      if (reason === 'ลงผิด' || op === 'restore') {
        var cn = weCounts_(store, weRefDay_(at, op === 'restore' ? last : null), true);
        items.forEach(function (k) {
          if (!cn[k]) return;
          if (cn[k] === 'same' && ['after', 'before'].indexOf(b.same) < 0) throw new Error('มีการนับสต็อกของนี้ในวันเดียวกัน กรุณาเลือกว่านับก่อนหรือหลัง');
          if (cn[k] === 'after' || b.same === 'after') comp.push({ item: k, qty: -delta[k] });
        });
      }
      var rec = { cid: cid, id: id, op: op, reason: reason, note: str_(b.note, 300), by: u.name, before: now, after: next, comp: comp };
      appendRows_(t, [{ ID: cid, 'เวลา': new Date(), Withdraw_ID: id, 'คลัง': store, 'คำสั่ง': op, 'เหตุผล': reason, 'หมายเหตุ': rec.note, 'โดย': u.name, LineUserId: u.sub,
        'ก่อน': JSON.stringify(now), 'หลัง': JSON.stringify(next), 'หักยอดนับ': JSON.stringify(comp) }], { 'เวลา': FMT_DT });
      weApply_(x, store, rec);
      var warn = weFlagBills_(rec, store, at, bill, im);
      audit_(u, 'wd' + op, id, store + ' ' + reason + ' · ' + weDiff_(now, next, im).join(' · '));
      return { id: id, warn: warn };
    });
  });
}
function weNext_(b, op, now, last, h, store, im, u) {
  var clean = now.note.replace(WE_MARK, ''), zero = function (l) { return { id: l.id, item: l.item, qty: 0, sub: 0, price: l.price }; };
  if (op === 'cancel') return { patient: now.patient, note: (clean + ' [ยกเลิกแล้ว เว็บ: ' + u.name + ' ' + Utilities.formatDate(new Date(), TZ, 'd/M HH:mm') + ']').trim(), lines: now.lines.map(zero) };
  if (op === 'restore') return { patient: now.patient, note: clean, lines: last.before.lines };
  var want = {}, extra = [], used = {};
  (b.lines || []).slice(0, 60).forEach(function (x) {
    var old = now.lines.filter(function (l) { return x.id && l.id === String(x.id); })[0], it = im[old ? old.item : String(x.item || '')];
    if (!it || (!old && !it.active)) throw new Error('ไม่พบรายการของ');
    var q = qty_(x.qty || 0), s = qty_(x.sub || 0); if (s > 0 && !(it.subN > 0)) throw new Error(it.name + ' ไม่มีหน่วยย่อย');
    if (old) want[old.id] = { q: q, s: s }; else if (q || s) { if (used[it.id]) throw new Error(it.name + ' ซ้ำกัน 2 บรรทัด'); used[it.id] = 1; extra.push({ id: weLineId_(), item: it.id, qty: q, sub: s, price: it.price || 0, cat: it.cat }); }
  });
  var lines = now.lines.map(function (l) { var w = want[l.id]; return w ? { id: l.id, item: l.item, qty: w.q, sub: w.s, price: l.price } : { id: l.id, item: l.item, qty: l.qty, sub: l.sub, price: l.price }; }).concat(extra);
  if (!lines.some(function (l) { return l.qty || l.sub; })) throw new Error('ไม่เหลือของในใบนี้ ให้กด "ยกเลิกทั้งใบ"');
  var patient = now.patient;
  if (b.patient && String(h['เบิกให้']).trim() === 'คนไข้' && cn_(store, b.patient) !== cn_(store, now.patient)) patient = checkPatient_(store, b.patient);
  return { patient: patient, note: clean, lines: lines };
}
function weLineId_() { for (;;) { var i = newId_(); if (/[a-df]/.test(i)) return i; } }   // มีตัวอักษรเสมอ ชีตไม่แปลงเป็นตัวเลข
// เขียนใบให้ตรงกับ rec.after · ทำซ้ำได้ ผลเท่าเดิม
function weApply_(x, store, rec) {
  var a = rec.after, h = {}, fresh = [];
  if (String(x.h['ผู้ป่วย'] || '').trim() !== a.patient) h['ผู้ป่วย'] = a.patient;
  if (String(x.h['หมายเหตุ'] || '') !== a.note) h['หมายเหตุ'] = a.note;
  if (Object.keys(h).length) setCells_(x.wt, x.h._row, h);
  a.lines.forEach(function (l) {
    var r = x.ls.filter(function (y) { return String(y.Line_ID).trim() === l.id; })[0];
    if (!r) { var o = { Line_ID: l.id, Withdraw_ID: rec.id, 'หมวดของ': l.cat || '', Item_ID: l.item, 'จำนวน': l.qty, 'ราคาต่อหน่วย': l.price || '' }; if (l.sub) o['จำนวนหน่วยย่อย'] = l.sub; fresh.push(o); return; }
    var c = {}; if (num_(r['จำนวน']) !== l.qty) c['จำนวน'] = l.qty; if (num_(r['จำนวนหน่วยย่อย']) !== l.sub) c['จำนวนหน่วยย่อย'] = l.sub || '';
    if (Object.keys(c).length) setCells_(x.lt, r._row, c);
  });
  if (fresh.length) appendRows_(x.lt, fresh);
  if (rec.comp.length) {
    var at = wtable_(T.adj), rows = [];
    rec.comp.forEach(function (c, i) {
      var k = 'WE' + rec.cid + '-' + i; if (findRow_(at, 'Adj_ID', k)) return;
      rows.push({ Adj_ID: k, 'วันที่': dateFrom_(today_()), 'คลัง': store, Item_ID: c.item, 'ประเภท': 'ปรับจากการนับ', 'จำนวน': c.qty, 'คลังปลายทาง': '', 'หมายเหตุ': 'คงยอดที่นับไว้ หลังแก้ใบเบิก ' + rec.id, 'ผู้บันทึก': 'เว็บ: ' + rec.by });
    });
    if (rows.length) appendRows_(at, rows, { 'วันที่': FMT_D });
  }
}
// ร่างบิลรอตรวจ: เพิ่มคำเตือน · บิลปิดแล้ว: ส่งข้อความเตือนกลับหน้าเว็บ
function weFlagBills_(rec, store, at, bill, im) {
  var warn = [], what = weDiff_(rec.before, rec.after, im).join(' · '), n = { edit: 'แก้', cancel: 'ยกเลิก', restore: 'นำกลับ' }[rec.op], p = at.slice(0, 10).split('-');
  var val = function (s) { return Math.round(s.lines.reduce(function (a, l) { return a + weBase_(im[l.item], l.qty, l.sub) * l.price; }, 0) * 100) / 100; };
  var text = 'ใบเบิก ' + rec.id + ' (' + (+p[2]) + '/' + (+p[1]) + ') ' + n + 'แล้วโดย ' + rec.by + ': ' + what + ' · มูลค่า ' + val(rec.before) + ' เป็น ' + val(rec.after) + ' ช่วยแก้ยอดในร่างนี้';
  try {
    var hit = function (bl, msg, who) {
      if (bl.state === 'pending') weFlag_(bl.draft, msg, rec.by);
      else if (bl.state === 'approved' || bl.state === 'issued') warn.push((bl.state === 'issued' ? 'ออกบิล' : 'อนุมัติร่างบิล') + 'ของ ' + who + ' ไปแล้ว ระบบไม่ได้แก้บิลให้ กรุณาปรับบิลเอง');
    };
    hit(bill, text, rec.before.patient);
    if (rec.after.patient !== rec.before.patient) hit(weBillOf_(store, rec.after.patient, rec.id, at), 'ใบเบิก ' + rec.id + ' (' + (+p[2]) + '/' + (+p[1]) + ') ย้ายจากคนไข้อื่นมาให้คนนี้โดย ' + rec.by + ' · มูลค่า ' + val(rec.after) + ' ช่วยเช็กยอดในร่างนี้', rec.after.patient);
  } catch (e) { console.error('weFlagBills ' + (e && e.stack || e)); warn.push('แก้ใบเบิกแล้ว แต่เตือนในร่างบิลไม่สำเร็จ กรุณาแจ้งคนตรวจบิล'); }
  return warn;
}
function weFlag_(d0, text, by) {
  var t = bdRead_(), d = t.rows.filter(function (r) { return r.id === d0.id; })[0]; if (!d || d.status !== 'pending') throw new Error('ร่างบิลเปลี่ยนสถานะ');
  if ((d.flags || []).indexOf(text) >= 0) return;
  var row = d._row; delete d._row;
  d.flags = (d.flags || []).concat([text]); d.updatedAt = new Date().toISOString(); d.updatedBy = by; d.ver = d.ver + 1;
  var keep = {}; Object.keys(d).forEach(function (k) { if (k !== 'id' && k !== 'ver') keep[k] = d[k]; });
  t.sh.getRange(row, 8, 1, 4).setValues([[Utilities.formatDate(new Date(), TZ, 'd/M/yyyy HH:mm'), by, d.ver, JSON.stringify(keep)]]);
}
