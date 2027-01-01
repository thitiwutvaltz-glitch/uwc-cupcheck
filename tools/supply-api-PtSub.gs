/**
 * PtSub.gs (UWC Supply API) · 1/1/2570 คุณ Note สั่ง: คนไข้แอดมิทแล้วให้ใส่ตัวสำรองแทนในตารางกายภาพเอง ไม่ต้องกดยืนยัน
 *   + ป้าย "เข้าใหม่" 7 วันแรก · ป้าย "ด่วน" เมื่อไม่ได้ทำเกิน 7 วัน
 * กติกา: ออกไป รพ. เกิน 3 ชม. แล้วยังไม่กลับ → แทนคิวของวันนี้ที่ยังไม่ถึงเวลา และของพรุ่งนี้ (ทำต่อทุกรอบจนกว่าจะกลับ) คิววันหลังจากนั้นยังเป็นของคนเดิม
 *   เลือก: ไม่ได้ทำเกิน 7 วัน → ยังไม่ครบ 12 ในรอบบิล → ครบแล้วให้ขยับคิววันหลังมา (ยอดยัง 12) · อยู่ที่ศูนย์ ไม่มีคิวอื่นวันนั้น ทำตามกฎเฉพาะคน
 * ใช้ ptaRead_/ptaRound_ จาก PtAuto.gs · เรียกจาก ptAutoRun ทุก 30 นาที เมื่อเปิด PTS_ON (และสวิตช์ PTA_ON)
 * แท็บ "กายภาพ_ตัวแทน" = ประวัติ + ค่าเดิมของทุกแถวที่แก้ ใช้ย้อน · ย้อนแล้วไม่แทนช่องนั้นซ้ำ
 */
var PTS_TAB = 'กายภาพ_ตัวแทน', PTS_H = ['id', 'เมื่อ', 'สาขา', 'คนแอดมิท', 'คนแทน', 'วันที่', 'เวลา', 'นักกายภาพ', 'แถวเดิม', 'แถวแทน', 'แถวที่ขยับมา', 'ค่าเดิม', 'สถานะ'];
var PTS_WAIT = 180, PTS_LEAD = 45, PTS_URG = 7, PTS_NEW = 7, PTS_CK = 'ptsub1';

function ptsFind_(R, idOf) {
  var byBr = {}, memo = {}; R.people.forEach(function (p) { p.nm = ptNm2_(p.n); (byBr[p.br] = byBr[p.br] || []).push(p); });
  return function (br, n) {
    var k = br + '|' + n; if (k in memo) return memo[k];
    var L = byBr[br] || [], id = idOf(br, n), hit = id ? L.filter(function (p) { return p.id === id; }) : [];
    if (!hit.length && !id) { var m = ptNm2_(n); if (m.f) { hit = L.filter(function (p) { return ptSame_(m, p.nm); }); var ex = hit.filter(function (p) { return m.l && p.nm.l === m.l; }); if (ex.length) hit = ex; } }
    return (memo[k] = hit);
  };
}
function ptsMins_(a, b) { return (new Date(b.replace(' ', 'T') + ':00Z') - new Date(a.replace(' ', 'T') + ':00Z')) / 6e4; }
/* สรุปต่อคนไข้: คิว · วันที่ทำจริง · อยู่ รพ. · เว้นกี่วัน */
function ptsSum_(R, idOf) {
  var T = R.today, find = ptsFind_(R, idOf), S = {}, one = function (br, n) { var H = find(br, n); return H.length === 1 ? H[0] : null; };
  var get = function (p) { var k = p.br + '|' + p.id; return S[k] = S[k] || { p: p, q: [], done: {}, std: {}, ref: {}, hos: null, ret: '' }; };
  R.people.forEach(get);
  R.rows.forEach(function (r) { if (r.s === 'ลา' || r.s === 'กลุ่ม' || !r.n) return; var p = one(r.br, r.n); if (p) get(p).q.push(r); });
  R.log.forEach(function (r) { if (!r[0] || r[0] > T) return; var p = one(r[1], r[2]); if (!p) return; var s = get(p); if (r[3]) { s.done[r[0]] = 1; if (!r[5]) s.std[r[0]] = 1; } else if (r[4]) s.ref[r[0]] = 1; });
  Object.keys(R.adm).forEach(function (br) { (R.adm[br] || []).forEach(function (a) { var p = one(br, a[0]); if (!p) return; var s = get(p); if (!a[2] || a[2] > T) s.hos = a; else if (a[2] > s.ret) s.ret = a[2]; }); });
  Object.keys(R.home || {}).forEach(function (br) { R.home[br].forEach(function (a) { var p = one(br, a[0]); if (p) { var s = get(p); if (!Object.keys(s.done).some(function (d) { return d > a[1]; })) s.home = a[1]; } }); });   // กลับบ้านชั่วคราว: ไม่อยู่ที่ศูนย์ (มีบันทึกทำหลังวันออก = กลับมาแล้วแต่ลืมกดกลับ)
  var sk = {}; R.skip.forEach(function (x) { if (x.gap || !x.until || x.until > T) sk[x.br + '|' + x.id] = x; });
  Object.keys(S).forEach(function (k) { var s = S[k], p = s.p, D = Object.keys(s.done).sort(), base = [D[D.length - 1] || '', p.adm || '', s.ret].sort().pop(); s.skip = sk[k] || null; s.last = D[D.length - 1] || ''; s.gap = base ? ptmDays_(base, T) : 0;
    s.in = !s.hos && (!p.adm || p.adm <= T) && (!p.out || p.out > T); s.urg = s.in && !s.home && s.gap > (s.skip ? s.skip.gap || 9999 : PTS_URG) ? s.gap : 0; });
  return { S: S, one: one, get: get };
}
/* คำนวณล้วน ไม่แตะชีต (ทดสอบใน tools/test-ptsub.js) · R = R ของ ptaRead_ + {now:'yyyy-MM-dd HH:mm', outAt:{สาขา|ชื่อ: เวลาออก}, off:{รหัสแถว:1 = ย้อนแล้ว}}
   คืน {w:[{br,d,t,p,a:แถวเดิม,an,n:คนแทน,u:แถวสำรองของเขา,mv:แถวคิวที่ขยับมา}], none:[...]} */
function ptsCalc_(R, idOf) {
  var T = R.today, Z = ptsSum_(R, idOf), S = Z.S, tm = ptaAdd_(T, 1), nowM = +R.now.slice(11, 13) * 60 + +R.now.slice(14, 16), w = [], none = [], take = {}, gone = {}, more = {};
  var A = R.rows.filter(function (r) { if (r.s !== 'คิว' || r.x || (r.d !== T && r.d !== tm) || (R.off || {})[r.id] || ptMin_(r.t) < 0 || (r.d === T && ptMin_(r.t) < nowM + PTS_LEAD)) return false;
    var p = Z.one(r.br, r.n), s = p && Z.get(p); if (!s || !s.hos || s.hos[2]) return false; var o = (R.outAt || {})[r.br + '|' + s.hos[0]]; return o && ptsMins_(o, R.now) >= PTS_WAIT; });
  A.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : ptMin_(a.t) - ptMin_(b.t); });
  A.forEach(function (r) {
    var z = (R.staff[r.br] || []).filter(function (x) { return x.p === r.p; })[0], best = null, o = { br: r.br, d: r.d, t: r.t, p: r.p, a: r.id, an: r.n };
    if (!z || !z.ot) Object.keys(S).forEach(function (k) {
      var s = S[k], p = s.p; if (p.br !== r.br || !s.in || s.home || s.skip || (p.out && p.out <= r.d) || s.ret === r.d || !p.adm || take[k + r.d]) return;
      var q = s.q.filter(function (x) { return x.x !== 'งด' && !gone[x.id]; }), real = q.filter(function (x) { return x.s === 'คิว'; }), near = q.filter(function (x) { return Math.abs(ptmDays_(x.d, r.d)) <= 31; });
      if (!near.length || real.some(function (x) { return x.d === r.d; }) || (r.d === T && s.done[T])) return;
      var ru = (R.rules[r.br] || []).filter(function (x) { return Z.one(r.br, x.n) === p; })[0]; if (ru && (ru.nos || ru.t || ru.off.indexOf((new Date(r.d + 'T00:00:00Z').getUTCDay() + 6) % 7) >= 0 || (ru.p && ru.p.split(/[,/]+/).map(function (x) { return x.trim(); }).indexOf(r.p) < 0))) return;
      var same = (R.people || []).filter(function (x) { return x !== p && x.br === p.br && ptSrt_(x.nm.f) === ptSrt_(p.nm.f); }).length, rb = (R.rounds[r.br] || []).filter(function (x) { return ptSame_(ptNm2_(x.f + ' ' + x.l), p.nm) && (!same || x.l); }), rn = rb[rb.length - 1];
      if ((p.out && ptmDays_(p.adm, p.out) < 21) || (rn && rn.a && rn.z && rn.a >= ptaAdd_(p.adm, -3) && ptmDays_(rn.a, rn.z) < 21)) return;
      var rd = ptaRound_(r.d, rn ? rn.c : +p.adm.slice(8)), a = rd[0] > p.adm ? rd[0] : p.adm, std = real.filter(function (x) { return x.m <= 20 && !/Extra/i.test(x.k); });
      var fut = std.filter(function (x) { return x.d >= T && x.d >= a && x.d <= rd[1] && !(x.d === T && s.std[T]); }), cnt = Object.keys(s.std).filter(function (d) { return d >= a && d <= rd[1]; }).reduce(function (n, d) { return n + ptaCnt_(std, d); }, 0) + fut.length + (more[k + a] || 0);
      var want = Math.round(ptaWant_(ru) * (ptmDays_(a, rd[1]) + 1) / (ptmDays_(rd[0], rd[1]) + 1)), mv = null;
      if (cnt >= want) { mv = fut.filter(function (x) { return x.d > ptaAdd_(r.d, 1) && !x.x && !/^(OT)/.test(x.k); }).sort(function (x, y) { return x.d < y.d ? 1 : -1; })[0]; if (!mv) return; }
      var days = {}; real.forEach(function (x) { days[x.d] = 1; }); Object.keys(s.done).forEach(function (d) { days[d] = 1; });
      var refs = Object.keys(s.ref).filter(function (d) { return d > s.last && ptmDays_(d, T) <= 14; }).length, res = q.filter(function (x) { return x.s === 'สำรอง' && x.d === r.d && !x.x; }).sort(function (x, y) { return (y.p === r.p) - (x.p === r.p); })[0];
      var v = (s.urg ? 100 : 0) + (mv ? 0 : 50 + Math.min(want - cnt, 6)) + Math.min(s.gap, 30) + (res ? 3 : 0) - refs * 60 - (days[ptaAdd_(r.d, -1)] ? 6 : 0) - (days[ptaAdd_(r.d, 1)] ? 6 : 0);
      if (!best || v > best.v || (v === best.v && k < best.k)) { var lq = q.slice().sort(function (x, y) { return x.d < y.d ? 1 : -1; })[0]; best = { v: v, k: k, a: a, n: lq.n, u: res ? res.id : '', mv: mv ? mv.id : '' }; }
    });
    if (!best) { none.push(o); return; }
    take[best.k + r.d] = 1; if (best.mv) gone[best.mv] = 1; more[best.k + best.a] = (more[best.k + best.a] || 0) + 1; o.n = best.n; o.u = best.u; o.mv = best.mv; w.push(o);
  });
  return { w: w, none: none };
}
function ptsOutAt_(X) { // เวลาออกล่าสุดของแถวแอดมิทที่ยังไม่กลับ
  var o = {}; Object.keys(X.po).forEach(function (br) { (X.R.adm[br] || []).forEach(function (a) { if (a[2]) return; X.po[br].forEach(function (r) { var t = String(r[0] || '').replace(/\s+/g, ' ').trim() === a[0] && /แอดมิท/.test(r[1]) && !String(r[4] || '').trim() ? ptOutAt_(r[3]) : ''; if (t && t.slice(0, 10) === a[1]) o[br + '|' + a[0]] = t; }); }); }); return o;
}
/* ออกไปกับญาติ/กลับบ้านชั่วคราว และยังไม่กลับ → {สาขา:[[ชื่อ, วันที่ออก]]} · มีแถวหลังจากนั้นของคนเดียวกันที่กลับแล้ว = กลับแล้ว */
function ptsHome_(po) {
  var o = {}; Object.keys(po).forEach(function (br) { var L = po[br].map(function (r) { return { n: String(r[0] || '').replace(/\s+/g, ' ').trim(), k: String(r[1] || ''), a: ptOutAt_(r[3]), b: String(r[4] || '').trim() ? ptOutAt_(r[4]) : '' }; });
    o[br] = L.filter(function (x) { return x.n && x.a && !x.b && /กลับบ้าน|ญาติ/.test(x.k) && !/แอดมิท/.test(x.k) && !L.some(function (y) { return y.n === x.n && y.b && y.b > x.a; }); }).map(function (x) { return [x.n, x.a.slice(0, 10)]; }); }); return o;
}
function ptsTab_() { var ss = rosSs_(), sh = ss.getSheetByName(PTS_TAB); if (!sh) { sh = ss.insertSheet(PTS_TAB); sh.getRange('A:M').setNumberFormat('@'); sh.getRange(1, 1, 1, PTS_H.length).setValues([PTS_H]); sh.setFrozenRows(1); } return sh; }
function ptsHist_() { var sh = rosSs_().getSheetByName(PTS_TAB); return sh ? sh.getDataRange().getDisplayValues().slice(1).map(function (r, i) { return { row: i + 2, id: r[0], at: r[1], br: r[2], an: r[3], n: r[4], d: r[5], t: r[6], p: r[7], a: r[8], u: r[9], mv: r[10], old: r[11], st: r[12] }; }).filter(function (x) { return x.id; }) : []; }
function ptsOn_() { return PropertiesService.getScriptProperties().getProperty('PTS_ON') || ''; }
function ptsNow_() { return Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm'); }
function ptsMake_() {
  var X = ptaRead_(), R = X.R, H = ptsHist_(); R.now = ptsNow_(); R.outAt = ptsOutAt_(X); R.home = ptsHome_(X.po); R.off = {}; H.forEach(function (h) { if (h.st === 'ย้อนแล้ว') R.off[h.a] = 1; });
  R.people = R.people.filter(function (p) { return X.bad.indexOf(p.br) < 0; }); return { X: X, R: R, H: H };
}
/* เขียน 1 ช่อง · ตรวจกับตารางล่าสุดหลังล็อก มีอะไรเปลี่ยน = ข้าม รอบหน้าคิดใหม่ */
function ptsWrite_(c) {
  var lk = LockService.getScriptLock(); lk.waitLock(20000);
  try {
    var D = ptRows_(), by = {}, now = ptsNow_(), id = Utilities.getUuid().slice(0, 8), nk = ptNk_(c.n); D.rows.forEach(function (x) { by[x.r[0]] = x; });
    var a = by[c.a], u = c.u && by[c.u], m = c.mv && by[c.mv]; if (!a || a.r[8] !== 'คิว' || a.r[9] || a.r[1] !== c.d || a.r[3] !== c.t || a.r[4] !== c.p || ptNk_(a.r[5]) !== ptNk_(c.an)) return 0;
    if ((c.u && (!u || u.r[8] !== 'สำรอง' || u.r[9] || u.r[1] !== c.d)) || (c.mv && (!m || m.r[8] !== 'คิว' || m.r[9]))) return 0;
    if (D.rows.some(function (x) { return x.r[1] === c.d && x.r[2] === c.br && x.r[8] === 'คิว' && x.r[9] !== 'งด' && ptNk_(x.r[5]) === nk; })) return 0;
    var old = [a, u, m].filter(Boolean).map(function (x) { return x.r.slice(0, PT_H.length); }), uid = u ? u.r[0] : Utilities.getUuid().slice(0, 8), keep = function (r, t) { return /^(ออโต้|แผน) /.test(r[10]) ? r[10] : t; };
    /* จดประวัติก่อนแก้ตาราง: ถ้าค้างกลางทางยังย้อนได้ */
    var h = ptsTab_(), v = [id, now, c.br, c.an, c.n, c.d, c.t, c.p, c.a, uid, c.mv || '', JSON.stringify(old), 'แทนแล้ว']; if (h.getLastRow() + 1 > h.getMaxRows()) h.insertRowsAfter(h.getMaxRows(), 50); h.getRange(h.getLastRow() + 1, 1, 1, v.length).setNumberFormat('@').setValues([v]);
    var put = function (row, r) { D.sh.getRange(row, 1, 1, PT_H.length).setNumberFormat('@').setValues([r]); }, spare = function (x, t) { var r = x.r.slice(0, PT_H.length); r[3] = ''; r[8] = 'สำรอง'; r[10] = keep(r, t); r[11] = 'ระบบ'; r[12] = now; put(x.row, r); };
    spare(a, 'แอดมิท ให้ ' + c.n + ' แทน ' + c.t); if (m) spare(m, 'ขยับไปแทน ' + c.an + ' ' + c.d);
    var nr = [uid, c.d, c.br, c.t, c.p, c.n, 'PT', '20', 'คิว', '', 'แทน ' + c.an + ' (' + id + ')', 'ระบบ', now]; if (u) put(u.row, nr); else { ptRoom_(D.sh, 1); put(D.sh.getLastRow() + 1, nr); }
    SpreadsheetApp.flush(); rosLog_({ sub: 'auto', name: 'ระบบ' }, 'ตัวสำรองแทนคนแอดมิท', c.br + ' ' + c.d + ' ' + c.t + ' ' + c.p + ' · ' + c.an + ' → ' + c.n); return 1;
  } finally { lk.releaseLock(); }
}
function ptsRun_() { var M = ptsMake_(), L = ptsCalc_(M.R, uwcId_).w, n = 0; L.forEach(function (c) { n += ptsWrite_(c); }); if (n) { var c = CacheService.getScriptCache(); [PTS_CK, PTA_CK, PTM_CK].forEach(function (k) { c.remove(k); }); } console.log('ptsRun ' + n + '/' + L.length); }
function ptsUndo_(id, who, only) {
  var lk = LockService.getScriptLock(); lk.waitLock(20000);
  try {
    var h = ptsHist_().filter(function (x) { return x.id === String(id); })[0]; if (!h || h.st === 'ย้อนแล้ว' || (only && h.br !== only)) throw new Error('ไม่พบรายการนี้ หรือคืนช่องไปแล้ว');
    var D = ptRows_(), by = {}, O = {}; D.rows.forEach(function (x) { by[x.r[0]] = x; }); JSON.parse(h.old).forEach(function (r) { O[r[0]] = r; }); var s = by[h.u];
    if (!s || s.r[9] || s.r[12] !== h.at || !by[h.a] || by[h.a].r[12] !== h.at) throw new Error('คิวนี้ทำไปแล้ว หรือมีคนแก้ต่อแล้ว แก้ในตารางเองได้');
    var m = h.mv && by[h.mv]; if (m && m.r[12] === h.at && D.rows.some(function (x) { return x !== m && x.r[1] === O[h.mv][1] && x.r[2] === h.br && x.r[4] === O[h.mv][4] && x.r[3] === O[h.mv][3] && x.r[8] === 'คิว' && x.r[9] !== 'งด'; })) m = null;   // ช่องเดิมของเขามีคนใช้แล้ว
    var put = function (x, r) { D.sh.getRange(x.row, 1, 1, PT_H.length).setNumberFormat('@').setValues([r]); };
    put(by[h.a], O[h.a]); if (m && m.r[12] === h.at) put(m, O[h.mv]); if (O[h.u]) put(s, O[h.u]); else D.sh.deleteRow(s.row);
    ptsTab_().getRange(h.row, 13).setValue('ย้อนแล้ว'); SpreadsheetApp.flush(); CacheService.getScriptCache().remove(PTS_CK); rosLog_(who, 'คืนช่องให้คนไข้เดิม', h.br + ' ' + h.d + ' ' + h.t + ' ' + h.an + ' แทน ' + h.n); return { ok: true };
  } finally { lk.releaseLock(); }
}
/* ป้ายของทุกชื่อในตาราง · nm: {สาขา:{ชื่อ:{w:1 เข้าใหม่, u:จำนวนวันที่ไม่ได้ทำ, nx:คิวถัดไป}}} */
function ptsFlags_(R, H, idOf) {
  var T = R.today, Z = ptsSum_(R, idOf), o = { nm: {}, urg: {}, rep: {}, none: [] }, seen = {};
  PTM_BR.forEach(function (b) { o.nm[b[0]] = {}; o.urg[b[0]] = []; });
  Object.keys(Z.S).forEach(function (k) {
    var s = Z.S[k], p = s.p, f = {}; if (p.adm && p.adm <= T && ptmDays_(p.adm, T) < PTS_NEW) f.w = 1; if (!s.in) return;
    var nx = s.q.filter(function (x) { return x.s === 'คิว' && x.x !== 'งด' && x.d >= T; }).map(function (x) { return x.d + ' ' + x.t; }).sort()[0] || '';
    if (s.urg) { f.u = s.urg; f.nx = nx.slice(0, 10); o.urg[p.br].push({ n: p.n, d: s.urg, nx: nx }); }
    if (f.w || f.u) s.q.forEach(function (x) { if (x.d >= ptaAdd_(T, -31)) o.nm[p.br][x.n] = f; });
  });
  Object.keys(o.urg).forEach(function (b) { o.urg[b].sort(function (x, y) { return y.d - x.d; }); });
  R.rows.forEach(function (r) { var m = String(r.tag).match(/^แทน (.+?)(?: \(([0-9a-f]{8})\)| \(แอดมิท.*\))?$/); if (m && r.s === 'คิว') o.rep[r.id] = { n: m[1], h: m[2] || '' }; });
  return o;
}
function ptsFlag_(b, only) {
  var c = CacheService.getScriptCache(), hit = b.fresh ? null : c.get(PTS_CK), o = hit ? JSON.parse(hit) : null;
  if (!o) { var M = ptsMake_(); o = ptsFlags_(M.R, M.H, uwcId_); o.none = ptsCalc_(M.R, uwcId_).none; o.ok = true; o.today = M.R.today; o.bad = M.X.bad; try { c.put(PTS_CK, JSON.stringify(o), 900); } catch (e) {} }
  var br = only || rosBr_(b.br || ''); return { ok: true, today: o.today, br: br, nm: o.nm[br] || {}, urg: o.urg[br] || [], rep: o.rep, none: o.none.filter(function (x) { return x.br === br; }), on: ptsOn_() };
}
/* กดในหน้าแก้สคริปต์เท่านั้น · ดูผลไม่เขียน = ptSubCheck */
function ptSubOn() { PropertiesService.getScriptProperties().setProperty('PTS_ON', ptsNow_()); }
function ptSubOff() { PropertiesService.getScriptProperties().deleteProperty('PTS_ON'); }
function ptSubCheck() { var t = Date.now(), M = ptsMake_(), x = ptsCalc_(M.R, uwcId_), f = ptsFlags_(M.R, M.H, uwcId_); console.log(JSON.stringify({ ms: Date.now() - t, on: ptsOn_(), w: x.w, none: x.none, urg: Object.keys(f.urg).map(function (b) { return [b, f.urg[b].length, f.urg[b].filter(function (y) { return !y.nx; }).length]; }), neu: Object.keys(f.nm).map(function (b) { return [b, Object.keys(f.nm[b]).filter(function (n) { return f.nm[b][n].w; }).length]; }) })); }
