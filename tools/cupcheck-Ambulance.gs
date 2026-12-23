/**
 * Ambulance.gs — 🚑 เรียกรถพยาบาล บนเว็บ /app/?amb (23/12/2569 คุณ Note: แอปชีตใช้ยาก ทำแยกในเว็บ แอปเดิมยังใช้คู่กันได้)
 * เขียนชีตสาขาชุดเดียวกับแอป: Ambulance_Trip (เที่ยวรถ) + Patient_Out (คนไข้ออกนอกศูนย์) ในครั้งเดียว · ไม่มีการลบแถว
 *   - แถว Patient_Out ที่สร้างจากเที่ยวรถใช้ ID เดียวกับ Trip_ID จึงจับคู่กันได้ · แถวจากแอปจับคู่ด้วยชื่อ + เวลาออกห่างไม่เกิน 12 ชม.
 *   - ไฟล์ Ambulance_<id>.pdf แบบย่อ สร้างให้แทนบอทแอป สคริปต์ DoctorSummary (ambulanceTick) จะเขียนทับเป็นฉบับเต็มเอง
 *   - ไม่ส่ง LINE จากไฟล์นี้ (ปุ่มแจ้งญาติอยู่ใน Supply API: AmbNotify.gs)
 * ติดตั้ง: เพิ่มไฟล์นี้ใน "UWC CupCheck API" แล้วเพิ่มบรรทัดนี้ใน na_() (NaWork.gs) ก่อน var r3 = na3_(…)
 *   if (sub === 'amb') return amb_(me, req);   // req.op = list | save | edit | go | back | admit | price | car | pdf | sum
 */
var AMB_TRIP = 'Ambulance_Trip', AMB_KIND = {er: 'ฉุกเฉิน', ap: 'ไปตามนัด', rt: 'รับกลับจาก รพ.'};

function amb_(me, req){
  if (!me.approver) throw new Error('เรียกรถพยาบาลได้เฉพาะพยาบาล CS และแอดมิน');
  var op = String(req.op || 'list');
  if (op === 'list') return ambList_(req);
  if (op === 'save') return ambSave_(me, req);
  if (op === 'edit') return ambEdit_(me, req);
  if (op === 'go') return ambGo_(me, req);
  if (op === 'back') return ambBack_(me, req);
  if (op === 'admit') return ambAdmit_(me, req);
  if (op === 'price') return ambPrice_(me, req);
  if (op === 'car') return ambCar_(req);
  if (op === 'pdf') return ambPdf_(req);
  if (op === 'sum') return dvSum_({name: req.name, days: 30});   // ใบสรุปไปพบแพทย์: ชุดเดียวกับ /med/ แต่ CS เปิดได้ด้วย
  throw new Error('ไม่รู้จักคำสั่ง ' + op);
}

/* ---------- ตัวช่วย ---------- */
function ambNow_(){ return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'); }
function ambAt_(v){ var d = dvDate_(v); return d ? Utilities.formatDate(d, DVTZ, 'yyyy-MM-dd HH:mm') : ''; }   // เวลาในเซลล์ = เวลาไทยอยู่แล้ว
function ambMs_(at){ return at ? new Date(at.replace(' ', 'T') + ':00+07:00').getTime() : 0; }
function ambTel_(v){ var d = String(v == null ? '' : v).replace(/\D/g, ''); if (/^[1-9]\d{7,8}$/.test(d)) d = '0' + d; return /^0+$/.test(d) ? '' : d.slice(0, 15); }
function ambStr_(v, n){ v = naNote_(v).replace(/\s+/g, ' ').slice(0, n || 120); return v; }
// กันชีตแปลงเบอร์เป็นตัวเลข และกันข้อความขึ้นต้น = + - @ กลายเป็นสูตร
function ambCell_(v){ v = String(v == null ? '' : v); return /^[=+\-@']/.test(v) || /^[\d\s.\-]+$/.test(v) && v ? "'" + v : v; }
function ambTail_(sh, n){ var last = sh.getLastRow(), h = dvHead_(sh); if (last < 2) return {h: h, st: 2, v: []}; var st = Math.max(2, last - n + 1); return {h: h, st: st, v: sh.getRange(st, 1, last - st + 1, h.length).getValues()}; }
function ambObj_(h, r){ var o = {}; h.forEach(function(k, i){ o[k] = r[i]; }); return o; }
function ambSh_(tab){ var sh = dvSS_().getSheetByName(tab); if (!sh) throw new Error('ไม่พบแท็บ ' + tab + ' ในชีตสาขา'); return sh; }
function ambKindOf_(note, out){ note = String(note || ''); for (var k in AMB_KIND) if (note.indexOf(AMB_KIND[k]) === 0) return k; return out && /ตามนัด/.test(out.k) ? 'ap' : 'er'; }
function ambBust_(name, away){ naMoreDel_(); if (away != null) naAwayPatch_(name, away); }
function ambRow_(id){
  var sh = ambSh_(AMB_TRIP), T = ambTail_(sh, 600), c = T.h.indexOf('Trip_ID');
  for (var i = T.v.length - 1; i >= 0; i--) if (String(T.v[i][c]) === id) return {sh: sh, h: T.h, row: T.st + i, o: ambObj_(T.h, T.v[i])};
  throw new Error('ไม่พบเที่ยวรถนี้ในชีต');
}
function ambOuts_(){
  var sh = ambSh_('Patient_Out'), T = ambTail_(sh, 500);
  return {sh: sh, h: T.h, rows: T.v.map(function(r, i){ var o = ambObj_(T.h, r); return {row: T.st + i, id: String(o['ID'] || ''), n: String(o['ชื่อคนไข้'] || '').trim(), k: String(o['ประเภท'] || ''), to: String(o['ไปที่'] || ''), at: ambAt_(o['เวลาออก']), back: ambAt_(o['เวลากลับ']), note: String(o['หมายเหตุ'] || '')}; })};
}
function ambLink_(outs, id, name, at){
  var i, r = outs.rows, best = null, ms = ambMs_(at);
  for (i = r.length - 1; i >= 0; i--) if (r[i].id === id) return r[i];
  for (i = r.length - 1; i >= 0; i--){ var x = r[i]; if (!/รพ\.|หมอ/.test(x.k) || !dvSame_(x.n, name)) continue; var d = Math.abs(ambMs_(x.at) - ms); if (d <= 12 * 36e5 && (!best || d < best.d)) best = {d: d, x: x}; }
  return best && best.x;
}
function ambPut_(R, k, v){ var c = R.h.indexOf(k); if (c >= 0) R.sh.getRange(R.row, c + 1).setValue(v === '' ? '' : ambCell_(v)); }
function ambOutPut_(O, row, k, v){ var c = O.h.indexOf(k); if (c >= 0) O.sh.getRange(row, c + 1).setValue(v); }
function ambLock_(fn){ var l = LockService.getScriptLock(); l.waitLock(25000); try{ var r = fn(); SpreadsheetApp.flush(); return r; } finally { l.releaseLock(); } }

function ambTrip_(o, outs, now){
  var id = String(o['Trip_ID'] || '').trim(), n = String(o['ชื่อคนไข้'] || '').trim(), at = ambAt_(o['วันเวลาออก']), note = String(o['หมายเหตุ'] || ''), L = ambLink_(outs, id, n, at), k = ambKindOf_(note, L);
  // plan = ยังไม่ถึงเวลาออก · open = ออกอยู่ · admit = นอน รพ. · back = กลับแล้ว · old = เที่ยวจากแอปที่ไม่ได้ลงออก/กลับไว้
  var st = L && L.back ? 'back' : L ? (/แอดมิทแล้ว/.test(L.note) ? 'admit' : 'open') : at > now ? 'plan' : ambMs_(now) - ambMs_(at) < 24 * 36e5 ? 'open' : 'old';
  if (k === 'rt') st = /รับถึงศูนย์แล้ว/.test(note) ? 'back' : at > now ? 'plan' : ambMs_(now) - ambMs_(at) < 24 * 36e5 ? 'open' : 'old';
  return {id: id, n: n, at: at, k: k, from: String(o['ต้นทาง'] || ''), hosp: String(o['โรงพยาบาล'] || ''), why: String(o['เหตุฉุกเฉิน/อาการ'] || ''), car: String(o['รถพยาบาล'] || ''), carTel: ambTel_(o['เบอร์รถพยาบาล']),
    s1: String(o['เจ้าหน้าที่ไปกับรถ'] || ''), t1: ambTel_(o['เบอร์เจ้าหน้าที่']), s2: String(o['เจ้าหน้าที่คนที่ 2'] || ''), t2: ambTel_(o['เบอร์เจ้าหน้าที่คนที่ 2']), price: dvNum_(o['ค่ารถ']),
    fam: String(o['สถานะส่ง'] || ''), by: String(o['บันทึกโดย'] || ''), note: note, st: st, back: k === 'rt' ? (note.match(/รับถึงศูนย์แล้ว (\S+ \S+)/) || [])[1] || '' : L ? L.back : '', out: L ? L.id : ''};
}

/* ---------- รายการหน้าแรก + ตัวเลือกในฟอร์ม ---------- */
function ambList_(req){
  var ss = dvSS_(), now = ambNow_(), outs = ambOuts_(), T = ambTail_(ambSh_(AMB_TRIP), 300), trips = [], tel = {}, hist = {}, cut = ambMs_(now) - 2 * 864e5;
  T.v.forEach(function(r){ var o = ambObj_(T.h, r); if (!String(o['Trip_ID'] || '') || !String(o['ชื่อคนไข้'] || '').trim()) return; var t = ambTrip_(o, outs, now);
    [[t.s1, t.t1], [t.s2, t.t2]].forEach(function(x){ var n = x[0].trim(); if (n && !/^(-|0+|ไม่มี|ญาติ.*)$/.test(n)) tel[n] = /^0\d{8,9}$/.test(x[1]) ? x[1] : tel[n] || ''; });
    var hk = dvNorm_(t.n); if (t.hosp) hist[hk] = t.hosp;
    if (t.st === 'plan' || ambMs_(t.at) >= cut || ((t.st === 'open' || t.st === 'admit') && ambMs_(t.at) >= cut - 60 * 864e5)) trips.push(t); });
  trips.sort(function(a, b){ return b.at.localeCompare(a.at); });
  // รถ + โรงพยาบาล (เปลี่ยนนานๆ ครั้ง) เก็บไว้ 1 ชม.
  var c = CacheService.getScriptCache(), ck = 'amb1:' + BRANCH, S = null; try{ S = JSON.parse(c.get(ck) || 'null'); }catch(e){}
  if (!S || req.fresh){ S = {cars: [], hosp: []};
    var cs = ss.getSheetByName('Ambulance_Car'), hs = ss.getSheetByName('Hospital_Rate');
    if (cs) cs.getDataRange().getValues().slice(1).forEach(function(r){ if (String(r[0]).trim()) S.cars.push([String(r[0]).trim(), ambTel_(r[1]) || String(r[1] || ''), String(r[2] || '')]); });
    if (hs) hs.getDataRange().getValues().slice(1).forEach(function(r){ if (String(r[0]).trim()) S.hosp.push([String(r[0]).trim(), dvNum_(r[1])]); });
    try{ c.put(ck, JSON.stringify(S), 3600); }catch(e){} }
  // นัดหมอวันนี้ + พรุ่งนี้ ที่ยังไม่มีเที่ยวรถ
  var today = now.slice(0, 10), tmr = dvAddDay_(today, 1), act = dvProfiles_().filter(function(p){ return p.active === 'Active'; }), appts = [];
  try{ appts = dvApptsAll_(!!req.fresh).filter(function(a){ return (a.date === today || a.date === tmr) && !a.back && act.some(function(p){ return dvSame_(p.name, a.name); }) && !trips.some(function(t){ return t.k !== 'rt' && t.at.slice(0, 10) === a.date && dvSame_(t.n, a.name); }) && !(a.date === today && outs.rows.some(function(x){ return x.at.slice(0, 10) === today && dvSame_(x.n, a.name); })); })
    .map(function(a){ return {id: a.id, n: a.name, d: a.date, t: a.time, x: a.detail.replace(/^🤖\s*/, '').replace(/\s+/g, ' ').slice(0, 200)}; }); }catch(e){}
  var pf = {}; act.forEach(function(p){ pf[p.name] = [p.allergy || '', p.hosp || '', p.relative || '', ambTel_(p.phone), hist[dvNorm_(p.name)] || '', p.phone && String(p.phone).replace(/[^\d,\/ \-]/g, '').slice(0, 60) || '']; });
  return {ok: true, now: now, trips: trips.slice(0, 80), cars: S.cars, hosp: S.hosp, staff: Object.keys(tel).map(function(n){ return [n, tel[n]]; }).reverse().slice(0, 40), appts: appts, pf: pf, branchTh: BRANCHES[BRANCH].th};
}

/* ---------- บันทึก ---------- */
function ambForm_(req){
  var f = {n: String(req.name || '').replace(/\s+/g, ' ').trim().slice(0, 120), k: AMB_KIND[req.k] ? String(req.k) : '', why: ambStr_(req.why, 300), hosp: ambStr_(req.hosp), car: ambStr_(req.car, 80), carTel: ambTel_(req.carTel), one: !!req.one,
    s1: ambStr_(req.s1, 60), t1: ambTel_(req.t1), s2: ambStr_(req.s2, 60), t2: ambTel_(req.t2), note: ambStr_(req.note, 200), at: String(req.at || '')};
  if (!f.n) throw new Error('เลือกคนไข้ก่อน'); if (!f.k) throw new Error('เลือกว่าไปเรื่องอะไร'); if (!f.hosp) throw new Error('เลือกโรงพยาบาลก่อน');
  if (f.k !== 'rt' && !f.why) throw new Error('ใส่อาการหรือเรื่องที่ไปหาหมอก่อน'); if (!f.car) throw new Error('เลือกรถก่อน');
  if (!/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(f.at)) f.at = ambNow_();
  var d = ambMs_(f.at) - Date.now(); if (d > 60 * 864e5 || d < -7 * 864e5) throw new Error('เวลาออกไม่ถูกต้อง');
  // หน้ารอเรียกเก็บอ่าน "ไปรอบเดียว" จากหมายเหตุ · คำขึ้นต้นบอกชนิดเที่ยว
  f.memo = [AMB_KIND[f.k], f.one ? 'ไปรอบเดียว' : '', f.s1 === '-' && req.rel ? 'ญาติไปเอง' : '', f.note].filter(String).join(' · ');
  return f;
}
function ambSheetTime_(at){ return dvCell_(at.slice(0, 10), Number(at.slice(11, 13)) + ':' + at.slice(14)); }
function ambOutAdd_(O, id, f, me, back){
  var row = O.h.map(function(){ return ''; }), put = function(k, v){ var c = O.h.indexOf(k); if (c >= 0) row[c] = v; };
  put('ID', id); put('ชื่อคนไข้', f.n); put('ประเภท', f.k === 'ap' ? NA_OUT[1] : NA_OUT[0]); put('ไปที่', ambCell_(f.hosp)); put('เวลาออก', ambSheetTime_(f.at)); if (back) put('เวลากลับ', srNow_()); put('ผู้บันทึก', naWho_(me)); put('หมายเหตุ', 'จากหน้าเรียกรถพยาบาล');
  O.sh.getRange(O.sh.getLastRow() + 1, 1, 1, row.length).setValues([row]);
}
function ambSave_(me, req){
  var f = ambForm_(req), id = naId_(req), now = ambNow_(), went = f.at <= now, away = null;
  var r = ambLock_(function(){
    var sh = ambSh_(AMB_TRIP), T = ambTail_(sh, 80), c = T.h.indexOf('Trip_ID');
    if (T.v.some(function(x){ return String(x[c]) === id; })) return {dup: 1};   // กดซ้ำ/ส่งซ้ำ ไม่ลงซ้ำ
    var row = T.h.map(function(){ return ''; }), put = function(k, v){ var i = T.h.indexOf(k); if (i < 0) throw new Error('แท็บ ' + AMB_TRIP + ' ไม่มีคอลัมน์ ' + k); row[i] = v; };
    put('Trip_ID', id); put('ชื่อคนไข้', f.n); put('วันเวลาออก', ambSheetTime_(f.at)); put('ต้นทาง', f.k === 'rt' ? ambCell_(f.hosp) : 'U Well Care สาขา' + BRANCHES[BRANCH].th); put('โรงพยาบาล', ambCell_(f.hosp)); put('เหตุฉุกเฉิน/อาการ', ambCell_(f.why || AMB_KIND.rt));
    put('รถพยาบาล', ambCell_(f.car)); put('เบอร์รถพยาบาล', ambCell_(f.carTel)); put('เจ้าหน้าที่ไปกับรถ', ambCell_(f.s1)); put('เบอร์เจ้าหน้าที่', ambCell_(f.t1)); put('เจ้าหน้าที่คนที่ 2', ambCell_(f.s2)); put('เบอร์เจ้าหน้าที่คนที่ 2', ambCell_(f.t2));
    put('ใบฉุกเฉิน', 'AmbulanceSheets/Ambulance_' + id + '.pdf'); put('ส่งให้ญาติ', false); put('บันทึกโดย', naWho_(me)); put('บันทึกเมื่อ', srNow_()); put('หมายเหตุ', ambCell_(f.memo));
    sh.getRange(sh.getLastRow() + 1, 1, 1, row.length).setValues([row]);
    if (f.k !== 'rt' && went){ var O = ambOuts_(), L = ambLink_(O, id, f.n, f.at);
      if (!L || L.back) ambOutAdd_(O, id, f, me); away = 1; }   // น้องลงออกนอกศูนย์ไว้แล้ว = ใช้แถวเดิม ไม่ลงซ้ำ
    return {};
  });
  ambBust_(f.n, away);
  return {ok: true, id: id, dup: r.dup || 0, trip: ambOne_(id)};
}
function ambOne_(id){ return ambTrip_(ambRow_(id).o, ambOuts_(), ambNow_()); }
function ambEdit_(me, req){
  var f = ambForm_(req), id = String(req.id || '');
  ambLock_(function(){
    var R = ambRow_(id), was = ambTrip_(R.o, ambOuts_(), ambNow_()); if (!dvSame_(was.n, f.n)) throw new Error('เปลี่ยนคนไข้ของเที่ยวเดิมไม่ได้ ให้บันทึกเที่ยวใหม่');
    var done = (was.note.match(/รับถึงศูนย์แล้ว \S+ \S+/) || [])[0]; if (done) f.memo += ' · ' + done;
    if (was.at !== f.at) R.sh.getRange(R.row, R.h.indexOf('วันเวลาออก') + 1).setValue(ambSheetTime_(f.at));
    [['ต้นทาง', f.k === 'rt' ? f.hosp : 'U Well Care สาขา' + BRANCHES[BRANCH].th], ['โรงพยาบาล', f.hosp], ['เหตุฉุกเฉิน/อาการ', f.why || AMB_KIND.rt], ['รถพยาบาล', f.car], ['เบอร์รถพยาบาล', f.carTel], ['เจ้าหน้าที่ไปกับรถ', f.s1], ['เบอร์เจ้าหน้าที่', f.t1],
      ['เจ้าหน้าที่คนที่ 2', f.s2], ['เบอร์เจ้าหน้าที่คนที่ 2', f.t2], ['หมายเหตุ', f.memo]].forEach(function(x){ ambPut_(R, x[0], x[1]); });
    if (was.out === id && f.k !== 'rt'){ var O = ambOuts_(), L = ambLink_(O, id, f.n, f.at); ambOutPut_(O, L.row, 'ไปที่', ambCell_(f.hosp)); ambOutPut_(O, L.row, 'ประเภท', f.k === 'ap' ? NA_OUT[1] : NA_OUT[0]); if (was.at !== f.at) ambOutPut_(O, L.row, 'เวลาออก', ambSheetTime_(f.at)); }
  });
  ambBust_(f.n); return {ok: true, id: id, trip: ambOne_(id)};
}
/* เที่ยวที่จองล่วงหน้า: กดเมื่อรถออกจริง → เวลาออก = ตอนนี้ + ลงว่าคนไข้ออกนอกศูนย์ */
function ambGo_(me, req){
  var id = String(req.id || ''), n = '', rt = false;
  ambLock_(function(){ var R = ambRow_(id), O = ambOuts_(), t = ambTrip_(R.o, O, ambNow_()); n = t.n; rt = t.k === 'rt'; if (t.out) return;
    if (t.at > ambNow_()){ t.at = ambNow_(); R.sh.getRange(R.row, R.h.indexOf('วันเวลาออก') + 1).setValue(ambSheetTime_(t.at)); }
    if (!rt) ambOutAdd_(O, id, t, me); });
  ambBust_(n, rt ? null : 1); return {ok: true, id: id, trip: ambOne_(id)};
}
function ambBack_(me, req){
  var id = String(req.id || ''), n = '';
  ambLock_(function(){ var R = ambRow_(id), O = ambOuts_(), t = ambTrip_(R.o, O, ambNow_()); n = t.n; if (t.st === 'back') return;
    if (t.k === 'rt'){ ambPut_(R, 'หมายเหตุ', t.note + ' · รับถึงศูนย์แล้ว ' + ambNow_());   // รับกลับ: ปิดแถวออกนอกศูนย์ที่ค้างของคนนี้ (ไป รพ./หาหมอ)
      O.rows.forEach(function(x){ if (!x.back && /รพ\.|หมอ/.test(x.k) && dvSame_(x.n, t.n)) ambOutPut_(O, x.row, 'เวลากลับ', srNow_()); }); return; }
    var L = ambLink_(O, id, t.n, t.at); if (L) ambOutPut_(O, L.row, 'เวลากลับ', srNow_()); else ambOutAdd_(O, id, t, me, true); });
  ambBust_(n, 0); return {ok: true, id: id, trip: ambOne_(id)};
}
function ambAdmit_(me, req){
  var id = String(req.id || ''), n = '';
  ambLock_(function(){ var R = ambRow_(id), O = ambOuts_(), t = ambTrip_(R.o, O, ambNow_()); n = t.n; if (t.st === 'admit') return; if (t.st === 'back') throw new Error('เที่ยวนี้ลงว่ากลับแล้ว');
    var L = ambLink_(O, id, t.n, t.at); if (!L){ ambOutAdd_(O, id, t, me); SpreadsheetApp.flush(); O = ambOuts_(); L = ambLink_(O, id, t.n, t.at); }
    ambOutPut_(O, L.row, 'ประเภท', NA_OUT[0]); ambOutPut_(O, L.row, 'หมายเหตุ', [L.note, 'แอดมิทแล้ว ' + ambNow_()].filter(String).join(' · ')); });
  ambBust_(n, 1); return {ok: true, id: id, trip: ambOne_(id)};
}
/* รถไม่ว่าง: เปลี่ยนคันจากหน้าเที่ยวรถ โดยไม่ต้องแก้ทั้งใบ */
function ambCar_(req){
  var id = String(req.id || ''), car = ambStr_(req.car, 80), tel = ambTel_(req.carTel); if (!car) throw new Error('เลือกรถก่อน');
  ambLock_(function(){ var R = ambRow_(id); ambPut_(R, 'รถพยาบาล', car); ambPut_(R, 'เบอร์รถพยาบาล', tel); });
  return {ok: true, id: id, trip: ambOne_(id)};
}
function ambPrice_(me, req){
  if (!/CS|แอดมิน/.test(me.ap.kind)) throw new Error('ใส่ค่ารถได้เฉพาะ CS และแอดมิน');
  var id = String(req.id || ''), v = naNum_(req.price, 0, 100000);
  ambLock_(function(){ var R = ambRow_(id); R.sh.getRange(R.row, R.h.indexOf('ค่ารถ') + 1).setValue(v); });
  return {ok: true, id: id, trip: ambOne_(id)};
}

/* ---------- ไฟล์ใบฉุกเฉินให้แอปสาขา ----------
   แอปเปิดไฟล์จากช่อง ใบฉุกเฉิน · สคริปต์ DoctorSummary รอให้มีไฟล์นี้ก่อนจึงเขียนฉบับเต็มทับ (เดิมบอทของแอปเป็นคนสร้าง แต่บอทไม่ทำงานกับแถวจากเว็บ) */
function ambFolder_(){
  var P = PropertiesService.getScriptProperties(), pk = 'ambfo:' + BRANCH, k = P.getProperty(pk); if (k) return DriveApp.getFolderById(k);
  var T = ambTail_(ambSh_(AMB_TRIP), 300), c = T.h.indexOf('Trip_ID');
  for (var i = T.v.length - 1; i >= 0; i--){ var it = DriveApp.getFilesByName('Ambulance_' + T.v[i][c] + '.pdf'); while (it.hasNext()){ var ps = it.next().getParents(); if (ps.hasNext()){ var fo = ps.next(); if (fo.getName() === 'AmbulanceSheets'){ P.setProperty(pk, fo.getId()); return fo; } } } }
  return null;
}
function ambPdf_(req){
  var id = String(req.id || ''), t = ambOne_(id), name = 'Ambulance_' + id + '.pdf', fo = ambFolder_(); if (!fo) return {ok: true, made: 0, error: 'ไม่พบโฟลเดอร์ AmbulanceSheets'};
  if (fo.getFilesByName(name).hasNext()) return {ok: true, made: 0};
  var e = function(s){ return String(s || '-').replace(/[&<>]/g, function(m){ return {'&': '&amp;', '<': '&lt;', '>': '&gt;'}[m]; }); }, row = function(k, v){ return '<p><b>' + k + ':</b> ' + e(v) + '</p>'; };
  var html = '<html><head><meta charset="utf-8"></head><body style="font-family:Sarabun,Arial;font-size:14pt"><h2>ใบนำส่งผู้ป่วย (รถพยาบาล)</h2>' + row('ผู้ป่วย', t.n) + row('ออกเดินทาง', t.at) + row('จาก', t.from) + row('โรงพยาบาล', t.hosp) + row('อาการ/เหตุที่ส่ง', t.why) + row('รถ', t.car + ' ' + t.carTel) + row('เจ้าหน้าที่', t.s1 + ' ' + t.t1)
    + '<p>ฉบับเต็มพร้อมกราฟกำลังสร้าง ใช้เวลาไม่เกินประมาณ 15 นาที · ใบสรุปไปพบแพทย์เปิดได้ทันทีที่ uwellcareplus.com</p></body></html>';
  fo.createFile(Utilities.newBlob(html, 'text/html', name).getAs('application/pdf').setName(name));
  return {ok: true, made: 1};
}
