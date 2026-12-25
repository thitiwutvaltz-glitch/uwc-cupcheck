/* ของที่เบิกรายคน (22/12/2569, Note: ดูว่าคนไข้คนนั้นเบิกอะไรบ้างใน 30 วัน หรือในรอบบิล) · อ่านอย่างเดียว
   Code.gs เรียกผ่าน ACTIONS: personUse: personUse_
   from = วันแรกที่ต้องการ (ย้อนได้ไม่เกิน 400 วัน) ไม่ส่ง = 100 วัน พอสำหรับรอบบิลนี้และรอบก่อน หน้าเว็บกรองช่วงวันเอง
   wd    = ใบเบิกจากคลังที่เลือกชื่อคนไข้ · slips = ใบขอของญาติจากแอปสาขา (ไม่รวมในยอดเบิก ไม่ตัดสต็อก)
   cuts  = { ชื่อ: วันตัดรอบ } จากแท็บ กายภาพ_รอบบิล (Roster.gs ptRounds_) เฉพาะชื่อที่จับคู่ได้คนเดียว */
function personUse_(b, u) {
  var store = String(b.store || ''); needStore_(u, store);
  var today = today_(), from = b.from ? dayOf_(b.from) : addDays_(today, -100), min = addDays_(today, -400);
  if (!from) throw new Error('วันที่ไม่ถูกต้อง');
  if (from < min) from = min;
  var im = itemMap_(), head = {}, wd = [], names = {};
  ctable_(T.wd).rows.forEach(function (r) {
    if (storeOf_(r['คลัง']) !== store || String(r['เบิกให้']).trim() !== 'คนไข้') return;
    var who = cn_(store, r['ผู้ป่วย']), at = stamp_(r['วันเวลาเบิก']); if (!who || at.slice(0, 10) < from) return;
    var o = { at: at, who: who, picker: String(r['ผู้หยิบของ'] || ''), note: String(r['หมายเหตุ'] || ''), lines: [] };
    head[String(r.Withdraw_ID).trim()] = o; wd.push(o); names[who] = 1;
  });
  ctable_(T.wdl).rows.forEach(function (r) {
    var h = head[String(r.Withdraw_ID).trim()]; if (!h) return;
    var id = String(r.Item_ID).trim(), it = im[id] || {}, q = num_(r['จำนวน']), s = num_(r['จำนวนหน่วยย่อย']);
    if (!q && !s) return;   // 25/12/69 ยกเลิก/เอาออกแล้ว (WdEdit.gs)
    var l = { id: id, name: it.name || id, unit: it.unit || '', qty: q };
    if (s) { l.sub = s; l.subUnit = it.sub || ''; }
    if (u.price) l.value = Math.round((q + (it.subN > 0 ? s / it.subN : 0)) * num_(r['ราคาต่อหน่วย']) * 100) / 100;
    h.lines.push(l);
  });
  wd = wd.filter(function (o) { return o.lines.length; });
  var slips = [];
  ctable_(T.slips).rows.forEach(function (r) {
    var s = slipOut_(r); if (s.store !== store || !s.patient.trim() || /^Center\(/i.test(s.patient) || s.at.slice(0, 10) < from) return;
    slips.push({ at: s.at, who: s.patient.trim(), text: s.text, status: s.status, note: s.note }); names[s.patient.trim()] = 1;
  });
  var desc = function (a, c) { return a.at < c.at ? 1 : -1; }; wd.sort(desc); slips.sort(desc);
  patients_(store).forEach(function (p) { names[p.name] = 1; });
  return { from: from, today: today, wd: wd, slips: slips, cuts: personCuts_(store, Object.keys(names)) };
}
function personCuts_(store, names) {
  var out = {};
  try {
    var key = 'pcut:' + store, R = cGet_(key);
    if (!R) { R = ptRounds_(labelOf_(store)); cPut_(key, R, KEEP_SLOW); }
    R = R.map(function (r) { return { n: ptNm2_(r[0] + ' ' + r[1]), d: r[2] }; });
    names.forEach(function (n) {
      var nm = ptNm2_(n), h = R.filter(function (r) { return ptSame_(nm, r.n); });
      if (h.length && h.every(function (x) { return x.d === h[0].d; })) out[n] = h[0].d;
    });
  } catch (e) { console.error('personCuts ' + e); }
  return out;
}
