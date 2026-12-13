/* ===== ยอดยาร่วมกัน (14/12/2569) =====================================================
 * ยาตัวเดียวกัน (ชื่อ+ความแรงเดียวกัน) ของคนไข้คนเดียวกัน ที่มีหลายรายการ (เช่น Lasix 40 mg: เช้า 1 · เที่ยง ½ · PRN ½)
 * = ยาจริงกล่องเดียว → คิดยอดคงเหลือรวม แล้วเขียนเลขเดียวกันลงทุกรายการใน calc_Stock
 * สวิตช์: Settings "StockPool" = ว่าง (ปิด · คิดแยกรายการเหมือนเดิม) / ALL (ทุกคน) / R0001,R0216 (เฉพาะคนไข้ที่ระบุ)
 * ปิดสวิตช์ = recalcStock_ ทำงานเหมือนเดิมทุกอย่าง (ฟังก์ชันนี้ไม่ถูกเรียก)
 * กติกา: นับยืนยันล่าสุดของรายการไหนก็ได้ในกลุ่ม = ยอดตั้งต้นของทั้งกลุ่ม · รับเข้า/ออก ทุกรายการรวมกัน
 *        ยาที่ใช้ = ยาประจำตามตารางของแต่ละรายการ + PRN ที่ให้จริง (MAR) ของทุกรายการ · ยาหัวเตียงไม่รวมกลุ่ม */
function poolKey_(m) { return m.ResidentID + '|' + String(m.DrugName || '').trim().toLowerCase().replace(/\s+/g, ' ') + '|' + String(m.Strength || '').trim().toLowerCase().replace(/\s+/g, ''); }
function poolOn_(settings, rid) {
  var v = String(settings.StockPool || '').trim();
  if (!v) return false;
  if (v.toUpperCase() === 'ALL') return true;
  return v.split(',').map(function (s) { return s.trim(); }).indexOf(rid) >= 0;
}
function applyStockPool_(out, meds, c) {
  var groups = {};
  meds.forEach(function (m) {
    if (m.Storage === BEDSIDE || !poolOn_(c.settings, m.ResidentID)) return;
    (groups[poolKey_(m)] = groups[poolKey_(m)] || []).push(m);
  });
  var rowOf = {}; out.forEach(function (o) { rowOf[o.MedID] = o; });
  Object.keys(groups).forEach(function (k) {
    var lines = groups[k]; if (lines.length < 2) return;
    var g = poolStock_(lines, c);
    lines.forEach(function (m) {
      var o = rowOf[m.MedID]; if (!o) return;
      o.BaseQty = g.baseQty; o.BaseFrom = g.baseFrom; o.LastCountAt = g.lastCount ? g.baseFrom : '';
      o.InSince = g.inQ; o.OutSince = g.outQ; o.UsedSinceBase = g.used; o.Balance = g.balance;
      o.DailyDose = g.daily; o.DaysLeft = g.daysLeft; o.RunOutDate = g.runOut; o.Status = g.status;
      o.EventsSincePrep = ('🔗 ยอดรวม ' + lines.length + ' รายการ' + (o.EventsSincePrep ? '; ' + o.EventsSincePrep : ''));
    });
  });
}
function poolStock_(lines, c) {
  var txs = [], mars = [];
  lines.forEach(function (m) { txs = txs.concat(c.txByMed[m.MedID] || []); mars = mars.concat(c.marByMed[m.MedID] || []); });
  var lastCount = null;
  txs.forEach(function (t) {
    var dt = toDate_(t.DateTime);
    if (t.Type === T_COUNT && dt && (!lastCount || dt > toDate_(lastCount.DateTime))) lastCount = t;
  });
  var b0 = null;
  lines.forEach(function (m) { var s = toDate_(m.StartDate) || new Date(2000, 0, 1); if (!b0 || s < b0) b0 = s; });
  if (!lastCount) txs.forEach(function (t) { var dt = toDate_(t.DateTime); if (dt && dt < b0) b0 = dt; });
  var baseFrom = lastCount ? toDate_(lastCount.DateTime) : new Date(dayStart_(b0).getTime() - 1000);
  var baseQty = lastCount ? num_(lastCount.Qty) : 0;
  var inQ = 0, outQ = 0, firstIn = null;
  txs.forEach(function (t) {
    var dt = toDate_(t.DateTime);
    if (T_IN.indexOf(t.Type) >= 0 && dt && (!firstIn || dt < firstIn)) firstIn = dt;
    if (!dt || dt <= baseFrom) return;
    if (T_IN.indexOf(t.Type) >= 0 || T_BACK.indexOf(t.Type) >= 0) inQ += num_(t.Qty);
    if (T_OUT.indexOf(t.Type) >= 0) outQ += num_(t.Qty);
  });
  var used = 0, now = c.now, rid = lines[0].ResidentID;
  var regular = lines.filter(function (m) { return m.Type !== 'PRN' && !isPrnFreq_(m); });
  if (firstIn) {
    var from = firstIn > baseFrom ? firstIn : baseFrom;
    regular.forEach(function (m) {
      if (m.Type === 'PRN') return;
      used += scheduledUsed_(m, c.sched[m.MedID], from, now, c.settings);
      (c.away[rid] || []).forEach(function (p) {
        var a = new Date(p.from), b = p.back ? new Date(p.back) : now;
        if (a < from) a = from;
        if (b > now) b = now;
        if (b > a) used -= scheduledUsed_(m, c.sched[m.MedID], a, b, c.settings);
      });
    });
  }
  mars.forEach(function (r) {
    var at = toDate_(r.RecordedAt);
    if (!at || at <= baseFrom) return;
    if (isTrue_(r.IsPRN) && (r.Status === S_GIVEN || r.PillDisposition === D_DISCARD)) used += num_(r.Qty);
  });
  var balance = baseQty + inQ - outQ - used;
  var periods = c.away[rid] || [], lastP = periods[periods.length - 1];
  var awayNow = lastP && !lastP.back, needRecount = lastP && lastP.back && baseFrom < new Date(lastP.back);
  var central = lines.some(function (m) { return m.Source === SRC_CENTRAL; });
  var daily = 0, daysLeft = '', runOut = '', status;
  var need = function (d) { return regular.reduce(function (a, m) { return a + qtyOnDate_(m, c.sched[m.MedID], addDays_(c.today, d), c.settings); }, 0); };
  if (regular.length) {
    var wk = 0; for (var i = 0; i < 7; i++) wk += need(i);
    daily = Math.round(wk / 7 * 100) / 100;
    var left = balance, d = 0;
    while (d < 366) { var n = need(d); if (n > left + 1e-9) break; left -= n; d++; }
    if (d < 366) { daysLeft = d; runOut = addDays_(c.today, d); }
    var alertDays = Math.max.apply(null, regular.map(function (m) { return num_(m.AlertDays) || c.alertDefault; }));
    status = 'ปกติ';
    if (balance <= 0) status = central ? 'หมดแล้ว - ศูนย์ต้องเติมยา' : 'หมดแล้ว - ต้องแจ้งญาติ';
    else if (daysLeft !== '' && daysLeft <= alertDays) status = central ? 'ศูนย์ต้องเติมยา' : 'ต้องแจ้งญาติ';
  } else {
    var minQ = Math.max.apply(null, lines.map(function (m) { return num_(m.MinQty) || c.prnMinDefault; }));
    status = balance <= minQ ? (central ? 'ศูนย์ต้องเติมยา (PRN)' : 'ต้องแจ้งญาติ (PRN)') : 'PRN';
  }
  if (awayNow) status = AWAY_STATUS; else if (needRecount) status = RECOUNT_STATUS;
  return {lastCount:lastCount, baseFrom:baseFrom, baseQty:baseQty, inQ:inQ, outQ:outQ, used:used, balance:balance, daily:daily, daysLeft:daysLeft, runOut:runOut, status:status};
}
