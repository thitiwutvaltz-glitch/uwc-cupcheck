/**
 * NotRecorded.gs — เตือน "ยังไม่ได้บันทึก" บนหน้าแรก /app/ (16/12/2569, TrackDuo ข้อ 2)
 * อ่านอย่างเดียว ไม่เขียนชีตไหน · ใช้ข้อมูลที่หน้างานบันทึกในแอป AppSheet สาขาอยู่แล้ว:
 *   ยา       = ถ้วยยาวันนี้ในระบบยา (Med_Cup: ใครมีรอบไหน) เทียบกับชีตสาขา Med_Log (ชื่อคนไข้ · เวลาบันทึก · มื้อ)
 *   ใครอยู่ศูนย์ = ระบบยา Residents (Active + สาขา) · อาหาร = คนที่ไม่ได้ให้อาหารทางสาย (FeedMode)
 *   อาหาร    = ผู้รับบริการที่ไม่ใช่สายให้อาหาร เทียบกับ Meal_Log (มื้อ เช้า/กลางวัน/เย็น + รูป)
 *   สัญญาณชีพ = วันละ 2 รอบ (รอบเช้า 00:00–11:59 · รอบบ่าย 12:00–23:59) จาก Vitals_Log (Note 16/12: เวรเช้า + เวรเย็น, บางคนวัดมากกว่า)
 *   พลิกตัว   = คนที่ถูกพลิกตัว ≥3 ครั้งใน 24 ชม. (Turning_Log) แต่ครั้งล่าสุดเกิน 2 ชม.
 *   ออกนอกศูนย์ (Patient_Out ยังไม่กลับ) → แสดงว่า "ออกนอกศูนย์" ไม่นับเป็นเลยเวลา
 * รอบเวลา (Note 16/12 โอเค): ยา เช้า 6–9 · กลางวัน 11–14 · เย็น 16–19 · ก่อนนอน 19–22 (เลยเวลา = หลังเวลาสิ้นสุด)
 * ติดตั้ง: เพิ่มไฟล์นี้ในโปรเจกต์ "UWC CupCheck API" และเพิ่มบรรทัดใน doctor_() ของ DoctorVisit.gs:
 *   if (op === 'notrec') return nrAll_(req);
 */
var NR_MED = [['เช้า', 6, 9], ['กลางวัน', 11, 14], ['เย็น', 16, 19], ['ก่อนนอน', 19, 22]];   // [มื้อ, เริ่ม, เลยเวลา] (ชั่วโมง)
var NR_MEAL = [['เช้า', 6, 10], ['กลางวัน', 11, 14], ['เย็น', 16, 19]];
var NR_VIT = [['รอบเช้า', 0, 5, 12], ['รอบบ่าย', 12, 14, 20]];   // [รอบ, นับตั้งแต่, เริ่มเตือน, เลยเวลา] นับถึงรอบถัดไป
var NR_TURN = [120, 150];   // นาที: เกิน 120 = ถึงเวลา · เกิน 150 = เลยเวลา
var NR_TTL = 900;   // 16/12/69 Note: เก็บผล 15 นาที (โหลดใหม่ = อ่านสด)

/* 29/12/69 (เช็กเว็บเช้า 14 วิ): อ่านจากท้ายแท็บทีละ step แถว หยุดเมื่อ 100 แถวแรกของก้อนเก่ากว่า cut ทั้งหมด (แถวใหม่ต่อท้ายเสมอ)
   เดิม dvTail_ อ่านอย่างน้อย 3,000 แถวทุกแท็บ แม้ใช้แค่วันนี้ · wide = จำนวนคอลัมน์ที่ใช้ (ไม่ใส่ = ทั้งแท็บ) */
function nrTail_(sh, dateCol, cutMs, step, wide){
  var lc = Math.min(wide || 1e9, sh.getLastColumn()), end = sh.getLastRow(), out = [];
  while (end >= 2 && out.length < 20000){
    var start = Math.max(2, end - step + 1), v = sh.getRange(start, 1, end - start + 1, lc).getValues();
    out = v.concat(out);
    if (!v.slice(0, 100).some(function(r){ var d = dvDate_(r[dateCol]); return d && d.getTime() >= cutMs; })) break;
    end = start - 1;
  }
  return out;
}

/* แถวถ้วยท้ายแท็บ Med_Cup: หยุดเมื่อ 100 แถวแรกของก้อนไม่ใช่ของวันนี้เลย (ถ้วยสร้างต่อท้ายทุกวัน) */
function nrCups_(isToday){
  var sh = (SB_ && SB_.b === BRANCH && SB_.cup) || ss_().getSheetByName('Med_Cup'), last = sh.getLastRow(), h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String), rows = [], end = last;
  var use = ['CupID', 'Branch', 'CupDate', 'Status', 'ResidentID', 'Round'].map(function(n){ return [n, h.indexOf(n)]; });
  if (use.some(function(u){ return u[1] < 0 && u[0] !== 'Status'; })) return cupsToday_().cups.rows;
  var wide = Math.max.apply(null, use.map(function(u){ return u[1]; })) + 1;
  while (end >= 2){
    var start = Math.max(2, end - 999), part = sh.getRange(start, 1, end - start + 1, wide).getValues().map(function(v){ var o = {}; use.forEach(function(u){ if (u[1] >= 0) o[u[0]] = v[u[1]]; }); return o; });
    rows = part.concat(rows);
    if (!part.slice(0, 100).some(isToday)) break;
    end = start - 1;
  }
  return rows;
}

/* แท็บที่ nrAll_ ต้องใช้รอบนี้ (ข้ามที่ยังมีในแคช) → [แท็บสาขา, แถว Med_Cup] */
function nrNeed_(){
  var t = {}; Object.keys(SB_NR).forEach(function(k){ t[k] = SB_NR[k]; });
  if (!dvCHas_('dvv2:' + BRANCH) && !dvCHas_('dvn1:' + BRANCH)) t.Vitals_Log = 1000;
  return [t, dvCHas_('nrx2:' + BRANCH + ':' + today_()) ? 0 : 2000];
}
function nrAll_(req){
  var k = 'nr2:' + BRANCH; if (!req.fresh){ var hit = dvCGet_(k); if (hit) return hit; }
  if (SB_ && SB_.b === BRANCH) return nrRun_(k, 1);
  var T = Date.now(), nd = nrNeed_(), ok = sbLoad_(nd[0], nd[1]), t1 = Date.now() - T;
  try{ var r = nrRun_(k, ok); r.ms.pre = t1; return r; } finally { sbOff_(); }
}
function nrRun_(k, fast){
  var T0 = Date.now(), ms = {fast:fast};
  var now = new Date(), nowS = Utilities.formatDate(now, TZ, 'yyyy-MM-dd HH:mm'), today = nowS.slice(0, 10), nowH = Number(nowS.slice(11, 13)) + Number(nowS.slice(14, 16)) / 60;
  var ss = dvSS_(), p0 = today.split('-'), dayStart = new Date(Number(p0[0]), Number(p0[1]) - 1, Number(p0[2])).getTime() - 86400e3;   // เผื่อเขตเวลาของชีต

  var names = {}, people = [], prof = {};
  tableC_('Residents').rows.forEach(function(r){   // ข้ามคนไข้ทดสอบ (ชื่อขึ้นต้น TEST)
    var n = String(r.Name || '').trim(); names[r.ResidentID] = {name:n, room:String(r.Room || '')};
    if (n && !/^TEST\b/i.test(n) && r.Branch === BRANCH && String(r.Active).toUpperCase() === 'TRUE'){ var o = {name:n, room:String(r.Room || ''), feed:rxIsFeed_(r)}; people.push(o); prof[n] = o; } });
  ms.res = Date.now() - T0;
  var find = function(list, nm){ for (var i = 0; i < list.length; i++) if (list[i] === nm || dvSame_(list[i], nm)) return list[i]; return null; };

  // แถวของวันนี้ (หรือ 48 ชม.) จากแท็บของสาขา → [{at:'yyyy-MM-dd HH:mm', name, ...}]
  // all = อ่านแบบเดิมไม่ตัดแถวเก่า (Patient_Out: คนที่ออกนานเกิน 30 วันและยังไม่กลับ ต้องยังนับว่าอยู่นอกศูนย์)
  var rowsOf = function(tab, cols, cutMs, all){
    var sh = ss.getSheetByName(tab); if (!sh || sh.getLastRow() < 2) return [];
    var h = dvHead_(sh), ix = {}; Object.keys(cols).forEach(function(c){ ix[c] = dvIdx_(h, cols[c]); });
    if (ix.at < 0 || ix.name < 0) return [];
    var out = [];
    var wide = Math.max.apply(null, Object.keys(ix).map(function(c){ return ix[c]; })) + 1;
    (all ? dvTail_(sh, ix.at, cutMs, 6000) : nrTail_(sh, ix.at, cutMs, 600, wide)).forEach(function(r){
      var d = dvDate_(r[ix.at]); if (!d || (!all && d.getTime() < cutMs)) return; var o = {at:dvAt_(d)};
      Object.keys(ix).forEach(function(c){ if (c !== 'at') o[c] = ix[c] >= 0 ? (r[ix[c]] instanceof Date ? r[ix[c]] : String(r[ix[c]] == null ? '' : r[ix[c]]).trim()) : ''; });
      if (o.name) out.push(o);
    });
    return out;
  };

  // ออกนอกศูนย์ตอนนี้ (Patient_Out: เวลาออกผ่านแล้ว และยังไม่มีเวลากลับ หรือเวลากลับยังไม่ถึง)
  var outNow = {};
  try{
    rowsOf('Patient_Out', {at:['เวลาออก'], name:['ชื่อคนไข้'], back:['เวลากลับ'], where:['ไปที่'], kind:['ประเภท']}, dayStart - 30 * 86400e3, true).forEach(function(o){
      if (o.at > nowS) return; var b = o.back ? dvDate_(o.back) : null, bs = b ? Utilities.formatDate(b, DVTZ, 'yyyy-MM-dd HH:mm') : '';
      if (bs && bs <= nowS) return; outNow[o.name] = (String(o.kind || '').replace(/^\W+\s*/, '') || 'ออกนอกศูนย์') + (o.where ? ' · ' + o.where : '') + ' (' + o.at.slice(5).replace(' ', ' ') + ')';
    });
  }catch(e){}
  var outOf = function(nm){ var ks = Object.keys(outNow), f = find(ks, nm); return f ? outNow[f] : ''; };
  ms.out = Date.now() - T0;

  // ---------- ยา ----------
  var med = {rounds:[], items:[]};
  try{
    var xk = 'nrx2:' + BRANCH + ':' + today, exp = dvCGet_(xk);   // มื้อ → {ชื่อ: ห้อง} · ถ้วยยาวันนี้เปลี่ยนไม่บ่อย เก็บไว้ 20 นาที
    if (!exp){ exp = {};
      var pre = today.replace(/-/g, '') + '-';   // เหมือน cupsToday_ แต่ไม่อ่าน Med_Cup_Item (หน้านี้ใช้แค่ถ้วย)
      nrCups_(function(c){ return String(c.CupID).indexOf(pre) === 0 || dayOf_(c.CupDate) === today; }).forEach(function(c){
        if (c.Branch !== BRANCH || dayOf_(c.CupDate) !== today) return; if (String(c.Status) === 'ยกเลิก') return;
        var n = names[c.ResidentID]; if (!n || !n.name) return; (exp[c.Round] = exp[c.Round] || {})[n.name] = n.room;
      });
      dvCPutT_(xk, exp, 1200); }
    var done = {};   // มื้อ → [ชื่อในบันทึก]
    rowsOf('Med_Log', {at:['เวลาบันทึก'], name:['ชื่อคนไข้'], round:['มื้อ']}, dayStart).forEach(function(o){ if (o.at.slice(0, 10) !== today) return; (done[o.round] = done[o.round] || []).push(o.name); });
    NR_MED.forEach(function(w){
      var e = exp[w[0]] || {}, list = Object.keys(e); if (!list.length) return;
      var dn = done[w[0]] || [], miss = list.filter(function(nm){ return !find(dn, nm); });
      var st = nowH < w[1] ? 'wait' : nowH >= w[2] ? 'late' : 'due';
      med.rounds.push({round:w[0], from:w[1], to:w[2], need:list.length, done:list.length - miss.length, miss:miss.length, state:st});
      if (st === 'wait') return;
      miss.forEach(function(nm){ var o = outOf(nm); med.items.push({name:nm, room:e[nm], round:w[0], state:o ? 'out' : st, out:o}); });
    });
  }catch(e){ med.err = String(e && e.message || e); }
  ms.med = Date.now() - T0;

  // ---------- อาหาร (รูปอาหารส่งญาติ) ----------
  var meal = {rounds:[], items:[]};
  try{
    var eat = people.filter(function(p){ return !p.feed; });
    var mdone = {};
    rowsOf('Meal_Log', {at:['เวลาบันทึก'], name:['ชื่อคนไข้'], round:['มื้อ'], photo:['รูป']}, dayStart).forEach(function(o){ if (o.at.slice(0, 10) !== today) return; (mdone[o.round] = mdone[o.round] || []).push(o.name); });
    NR_MEAL.forEach(function(w){
      var dn = mdone[w[0]] || [], miss = eat.filter(function(p){ return !find(dn, p.name); });
      var st = nowH < w[1] ? 'wait' : nowH >= w[2] ? 'late' : 'due';
      meal.rounds.push({round:w[0], from:w[1], to:w[2], need:eat.length, done:eat.length - miss.length, miss:miss.length, state:st});
      if (st === 'wait') return;
      miss.forEach(function(p){ var o = outOf(p.name); meal.items.push({name:p.name, room:p.room, round:w[0], state:o ? 'out' : st, out:o}); });
    });
    meal.skipFeed = people.length - eat.length;
  }catch(e){ meal.err = String(e && e.message || e); }
  ms.meal = Date.now() - T0;

  // ---------- สัญญาณชีพ ----------
  var vit = {rounds:[], items:[]};
  try{
    var va = dvVitalsNear_(), vd = {};   // รอบ → [ชื่อ]
    va.rows.forEach(function(a){ if (a[0].slice(0, 10) !== today) return; var h = Number(a[0].slice(11, 13));
      NR_VIT.forEach(function(w, i){ var end = i + 1 < NR_VIT.length ? NR_VIT[i + 1][1] : 24; if (h >= w[1] && h < end) (vd[w[0]] = vd[w[0]] || []).push(a[1]); }); });
    NR_VIT.forEach(function(w){
      var dn = vd[w[0]] || [], miss = people.filter(function(p){ return !find(dn, p.name); });
      var st = nowH < w[2] ? 'wait' : nowH >= w[3] ? 'late' : 'due';
      vit.rounds.push({round:w[0], from:w[2], to:w[3], need:people.length, done:people.length - miss.length, miss:miss.length, state:st});
      if (st === 'wait') return;
      miss.forEach(function(p){ var o = outOf(p.name); vit.items.push({name:p.name, room:p.room, round:w[0], state:o ? 'out' : st, out:o}); });
    });
  }catch(e){ vit.err = String(e && e.message || e); }
  ms.vit = Date.now() - T0;

  // ---------- พลิกตัว ----------
  var turn = {items:[], n:0};
  try{
    var last = {}, cnt = {}, d24 = Utilities.formatDate(new Date(now.getTime() - 24 * 3600e3), TZ, 'yyyy-MM-dd HH:mm');
    rowsOf('Turning_Log', {at:['เวลาบันทึก'], name:['ชื่อคนไข้'], pos:['ท่า'], by:['ผู้ทำ']}, now.getTime() - 26 * 3600e3).forEach(function(o){
      if (o.at > nowS || o.at < d24) return; cnt[o.name] = (cnt[o.name] || 0) + 1; if (!last[o.name] || o.at > last[o.name].at) last[o.name] = o; });
    var nowMs = Utilities.parseDate(nowS, TZ, 'yyyy-MM-dd HH:mm').getTime();
    Object.keys(last).forEach(function(nm){
      var p = find(people.map(function(x){ return x.name; }), nm); if (!p) return;   // เฉพาะคนที่ยัง Active
      var o = last[nm], mins = Math.round((nowMs - Utilities.parseDate(o.at, TZ, 'yyyy-MM-dd HH:mm').getTime()) / 60000);
      if (cnt[nm] < 3) return;   // พลิกตัวไม่ถึง 3 ครั้งใน 24 ชม. = ไม่ได้อยู่ในตารางพลิกตัว
      turn.n++;
      if (mins < NR_TURN[0]) return;
      var out = outOf(nm);
      turn.items.push({name:p, room:(prof[p] || {}).room || '', last:o.at, mins:mins, pos:String(o.pos || '').split(' (')[0], by:o.by, state:out ? 'out' : mins >= NR_TURN[1] ? 'late' : 'due', out:out});
    });
    turn.items.sort(function(a, b){ return b.mins - a.mins; });
  }catch(e){ turn.err = String(e && e.message || e); }
  ms.turn = Date.now() - T0;

  var res = {ok:true, branch:BRANCH, branchTh:BRANCHES[BRANCH].th, at:nowS, people:people.length, med:med, meal:meal, vit:vit, turn:turn, ms:ms,
    rules:{med:NR_MED, meal:NR_MEAL, vit:NR_VIT, turn:NR_TURN}};
  people.forEach(function(p){ delete p.feed; });
  dvCPutT_(k, res, NR_TTL);
  return res;
}
/* เก็บแคชแบบกำหนดอายุเอง (dvCPut_ ใช้ DV_TTL ยาว) */
function dvCPutT_(k, o, ttl){ try{ var c = CacheService.getScriptCache(), str = JSON.stringify(o), size = 30000, n = Math.ceil(str.length / size), parts = {}; if (n > 150) return;
  for (var i = 0; i < n; i++) parts[k + ':' + i] = str.substr(i * size, size); c.putAll(parts, ttl); c.put(k + ':n', String(n), ttl); }catch(e){} }
function nrTest(){ ['Victory', 'Srinakarin', 'Rama3'].forEach(function(b){ BRANCH = b; DVTZ = TZ; var r = nrAll_({fresh:1}), nm = function(s){ return (s.items || []).slice(0, 4).map(function(x){ return x.name + '/' + (x.round || x.mins) + '/' + x.state; }).join(', '); };
  console.log(b + ' ' + JSON.stringify({people:r.people, ms:r.ms, med:r.med.rounds.map(function(w){ return w.round + ' ' + w.done + '/' + w.need + ' ' + w.state; }), meal:r.meal.rounds.map(function(w){ return w.round + ' ' + w.done + '/' + w.need; }), vit:r.vit.rounds.map(function(w){ return w.round + ' ' + w.done + '/' + w.need; }), turn:r.turn.n + '/' + r.turn.items.length,
    ex:{med:nm(r.med), meal:nm(r.meal), vit:nm(r.vit), turn:nm(r.turn)}, errs:[r.med.err, r.meal.err, r.vit.err, r.turn.err]})); }); }
