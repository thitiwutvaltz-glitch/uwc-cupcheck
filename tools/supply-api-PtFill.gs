/**
 * PtFill.gs (UWC Supply API) · 1/1/2570 คุณ Note: ใส่วันที่ part-time มาได้ในหน้ารายชื่อ แล้วระบบคืนคิวของคนที่รออยู่ให้เอง
 * กติกา (Note 1/1/2570): ลงคิวเฉพาะวันที่นักกายภาพตัวจริงลงไว้ว่ามา (กายภาพ_คน คอลัมน์ J)
 *   แท็บ "กายภาพ_รอลง" = เป้าจำนวนคิวต่อคนต่อเดือน · ทุกรอบเติมจนถึงเป้า ไม่เกิน 12 Standard ต่อรอบบิล วันละครั้ง คนที่ห่างนานที่สุดก่อน · เหลือว่างวันละ 1 ช่องไว้รับคนไข้ใหม่
 *   Extra ลงเฉพาะที่จ่ายแล้วและยังมีชั่วโมงเหลือ (ยังไม่จ่าย = ไม่เกิน 2 ครั้ง) · จ.–ศ. ที่สาขาอนุสาวรีย์ยังไม่มีกิจกรรมกลุ่ม: ลงกลุ่มให้คนที่นำกิจกรรมได้
 *   เอาวันออก: คิวที่ระบบลงให้ (ป้าย "รอลง") ถูกเอาออกแล้วหาวันใหม่ให้ · มีคิวที่คนลงเอง = ไม่ให้เอาออก
 * เรียกจาก pta_ (rosterAutoDays / rosterAutoFill) และ ptAutoRun ทุก 30 นาที เมื่อเปิด PTF_ON (และ PTA_ON) · ใช้ ptsSum_ จาก PtSub.gs
 */
var PTF_TAB = 'กายภาพ_รอลง', PTF_TAG = 'รอลง', PTF_FREE = 1, PTF_GRP = { 'อนุสาวรีย์': ['แคร์', 'ตอง', 'เมฆ'] };

/* คำนวณล้วน (ทดสอบใน tools/test-ptfill.js) · R = R ของ ptaRead_ + {want:[{br,n,m,std,ext}], room:{สาขา|ชื่อ: ครั้ง Extra ที่ยังลงได้}}
   คืน {w:[{br,d,t,p,n,k,m,s}], left:[{br,n,m,std,ext}]} */
function ptfCalc_(R, idOf) {
  var T = R.today, Z = ptsSum_(R, idOf), out = [], left = [], SH = {}, lv = {}, grp = {}, W = [];
  var use = function (r) { var k = r.br + '|' + r.d + '|' + r.p, o = SH[k] = SH[k] || { b: {}, n: 0 }, a = ptMin_(r.t); if (a >= 0) for (var i = 0; i < ptDur_(r.s, r.m); i += 30) { o.b[a + i] = 1; o.n++; } if (r.s === 'กลุ่ม') grp[r.br + '|' + r.d] = 1; };
  R.rows.forEach(function (r) { if (r.s === 'ลา') lv[r.br + '|' + r.d + '|' + r.p] = 1; else if (r.x !== 'งด' && (r.s === 'คิว' || r.s === 'กลุ่ม')) use(r); });
  var isE = function (x) { return x.m > 20 || /Extra/i.test(x.k); };
  R.want.forEach(function (x) {
    var p = Z.one(x.br, x.n), s = p && Z.get(p); if (!s || !s.in || s.skip) return;
    var q = s.q.filter(function (y) { return y.s === 'คิว' && y.x !== 'งด'; }), inM = q.filter(function (y) { return y.d.slice(0, 7) === x.m; }), e = inM.filter(isE).length;
    var o = { x: x, p: p, std: Math.max(0, x.std - (inM.length - e)), ext: Math.max(0, Math.min(x.ext - e, (R.room || {})[x.br + '|' + x.n] || 0)), day: {}, cnt: {} };
    if (!o.std && !o.ext) return;
    q.forEach(function (y) { o.day[y.d] = 1; }); Object.keys(s.done).forEach(function (d) { o.day[d] = 1; });
    var ru = (R.rules[x.br] || []).filter(function (y) { return Z.one(x.br, y.n) === p; })[0] || { p: '', off: [], t: '' }, rb = (R.rounds[x.br] || []).filter(function (y) { return ptSame_(ptNm2_(y.f + ' ' + y.l), p.nm); }), rn = rb[rb.length - 1];
    o.ru = ru; o.only = ru.p ? ru.p.split(/[,/]+/).map(function (y) { return y.trim(); }).filter(String) : []; o.cut = rn ? rn.c : +String(p.adm || '').slice(8) || 1;
    q.filter(function (y) { return !isE(y) && y.d >= T && !(y.d === T && s.std[T]); }).map(function (y) { return [y.d, 1]; }).concat(Object.keys(s.std).map(function (d) { return [d, ptaCnt_(q.filter(function (y) { return !isE(y); }), d)]; })).forEach(function (v) { var k = ptaRound_(v[0], o.cut)[0]; o.cnt[k] = (o.cnt[k] || 0) + v[1]; });
    var c = {}; q.forEach(function (y) { c[y.t] = (c[y.t] || 0) + 1; }); o.t = ru.t || Object.keys(c).sort(function (a, b) { return c[b] - c[a]; })[0] || '10.00';
    o.nm = q.length ? q[q.length - 1].n : x.n; o.tot = o.std + o.ext; W.push(o);
  });
  /* วันที่ลงไว้ว่ามา */
  var days = {}; Object.keys(R.staff).forEach(function (br) { R.staff[br].forEach(function (z) { if (z.ot || z.t !== 'p' || z.rank >= 99) return; (z.days || []).forEach(function (d) { if (d > T && !lv[br + '|' + d + '|' + z.p] && !(z.start && d < z.start)) (days[d] = days[d] || []).push({ br: br, p: z.p }); }); }); });
  Object.keys(days).sort().forEach(function (d) {
    var M = d.slice(0, 7), wd = (new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7;
    Object.keys(PTF_GRP).forEach(function (br) { if (wd > 4 || grp[br + '|' + d] || !R.want.some(function (x) { return x.br === br && x.m === M; })) return;
      var z = days[d].filter(function (y) { return y.br === br && PTF_GRP[br].indexOf(y.p) >= 0; }).filter(function (y) { var o = SH[br + '|' + d + '|' + y.p]; return !o || (!o.b[630] && !o.b[660]); })[0]; if (!z) return;
      var g = { br: br, d: d, t: '10.30', p: z.p, n: 'กิจกรรมกลุ่ม', k: 'PT', m: 60, s: 'กลุ่ม' }; use(g); out.push(g); });
    var S = []; days[d].forEach(function (z) { var X = ((R.xt || {})[z.br] || {})[z.p] || { cap: 14, sl: [] }, o = SH[z.br + '|' + d + '|' + z.p] || { b: {}, n: 0 }; S.push({ br: z.br, p: z.p, free: X.cap - PTF_FREE - o.n, sl: PTA_SL.concat(X.sl).filter(function (t) { return !o.b[ptMin_(t)]; }) }); });
    var gap = function (o) { for (var i = 1; i < 15; i++) if (o.day[ptaAdd_(d, -i)] || o.day[ptaAdd_(d, i)]) break; return i; };
    W.filter(function (o) { return o.x.m === M && (o.std || o.ext) && !o.day[d] && !(o.p.out && o.p.out <= d) && o.ru.off.indexOf(wd) < 0; }).map(function (o) { return { o: o, v: gap(o) + 4 * (o.std + o.ext) / o.tot }; }).sort(function (a, b) { return b.v - a.v || (a.o.p.id < b.o.p.id ? -1 : 1); }).forEach(function (c) {
      var o = c.o, rk = ptaRound_(d, o.cut)[0], std = o.std > 0 && (o.cnt[rk] || 0) < ptaWant_(o.ru); if (!std && !o.ext) return;
      var b = null; S.forEach(function (z) { if (z.br !== o.x.br || z.free <= 0 || (o.only.length && o.only.indexOf(z.p) < 0)) return; z.sl.forEach(function (t) { if (o.ru.t && t !== o.ru.t) return; var v = Math.abs(ptMin_(t) - ptMin_(o.t)) - z.free; if (!b || v < b.v) b = { v: v, z: z, t: t }; }); }); if (!b) return;
      b.z.free--; b.z.sl.splice(b.z.sl.indexOf(b.t), 1); o.day[d] = 1; if (std) { o.std--; o.cnt[rk] = (o.cnt[rk] || 0) + 1; } else o.ext--;
      out.push({ br: o.x.br, d: d, t: b.t, p: b.z.p, n: o.nm, k: std ? 'PT' : 'PT Extra', m: std ? 20 : 30, s: 'คิว' });
    });
  });
  W.forEach(function (o) { if (o.std || o.ext) left.push({ br: o.x.br, n: o.nm, m: o.x.m, std: o.std, ext: o.ext }); });
  return { w: out, left: left };
}
function ptfWant_() { var sh = rosSs_().getSheetByName(PTF_TAB), m = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM'); return sh ? sh.getDataRange().getDisplayValues().slice(1).filter(function (r) { return r[0] && r[1] && /^\d{4}-\d{2}$/.test(r[2]) && r[2] >= m && r[5] !== 'หยุด'; }).map(function (r) { return { br: r[0], n: r[1].normalize('NFC'), m: r[2], std: +r[3] || 0, ext: +r[4] || 0 }; }) : []; }
function ptfOn_() { return PropertiesService.getScriptProperties().getProperty('PTF_ON') || ''; }
function ptfMake_(want) {
  var X = ptaRead_(), R = X.R; R.people = R.people.filter(function (p) { return X.bad.indexOf(p.br) < 0; }); R.want = want; R.room = {};
  PTM_BR.forEach(function (b) { b = b[0]; var E = want.filter(function (x) { return x.br === b && x.ext; }); if (!E.length) return; var rows = R.rows.filter(function (r) { return r.br === b; }).map(function (r) { return { r: [r.id, r.d, r.br, r.t, r.p, r.n, r.k, String(r.m), r.s, r.x] }; });
    try { var C = ptCourse_(b, rows, ptLogDone_(b, R.today, R.today, rows)); E.forEach(function (x) { var c = C[ptNk_(x.n)]; R.room[b + '|' + x.n] = !c ? 0 : Math.max(0, c.wait ? ptWaitRoom_(c, 30) : Math.floor((c.left - (c.sched || 0)) / 30)); }); } catch (e) { console.error('ptfRoom ' + e); } });
  return { R: R, o: ptfCalc_(R, uwcId_) };
}
function ptfWrite_(L) {
  if (!L.length) return 0; var lk = LockService.getScriptLock(); lk.waitLock(20000);
  try {
    var D = ptRows_(), now = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm'), id = Utilities.getUuid().slice(0, 8), busy = {}, off = {}, has = {}, dy = {};
    var mark = function (br, d, p, t, s, m) { var a = ptMin_(t); if (a >= 0) for (var i = 0; i < ptDur_(s, m); i += 30) busy[[br, d, p, a + i].join('|')] = 1; };
    D.rows.forEach(function (x) { var r = x.r; if (r[9] === 'งด') return; if (r[8] === 'ลา') off[[r[2], r[1], r[4]].join('|')] = 1; else if (r[8] === 'คิว' || r[8] === 'กลุ่ม') { mark(r[2], r[1], r[4], r[3], r[8], r[7]); if (r[8] === 'คิว') has[[r[2], r[1], ptNk_(r[5])].join('|')] = 1; } });
    PT_MEMO = {}; PTM_BR.forEach(function (b) { ptStaffInfo_(b[0]).forEach(function (z) { (z.days || []).forEach(function (d) { dy[[b[0], d, z.p].join('|')] = 1; }); }); });   // วันที่เพิ่งถูกเอาออก = ไม่ลง
    var rows = []; L.forEach(function (w) {
      var k = [w.br, w.d, w.p].join('|'), nk = [w.br, w.d, ptNk_(w.n)].join('|'), a = ptMin_(w.t), bad = off[k] || !dy[k] || (w.s === 'คิว' && has[nk]); for (var i = 0; i < ptDur_(w.s, w.m); i += 30) if (busy[k + '|' + (a + i)]) bad = 1; if (bad) return;
      mark(w.br, w.d, w.p, w.t, w.s, w.m); has[nk] = 1; rows.push([Utilities.getUuid().slice(0, 8), w.d, w.br, w.t, w.p, w.n, w.k, String(w.m), w.s, '', PTF_TAG + ' ' + id, 'ระบบ', now]);
    });
    if (!rows.length) return 0; ptRoom_(D.sh, rows.length); D.sh.getRange(D.sh.getLastRow() + 1, 1, rows.length, PT_H.length).setNumberFormat('@').setValues(rows); SpreadsheetApp.flush();
    rosLog_({ sub: 'auto', name: 'ระบบ' }, 'คืนคิวกายภาพที่รอลง', id + ' เพิ่ม ' + rows.length + ' แถว'); return rows.length;
  } finally { lk.releaseLock(); }
}
function ptfRun_() {
  var W = ptfWant_(); if (!W.length) return; var T = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd');
  if (!PTM_BR.some(function (b) { return ptStaffInfo_(b[0]).some(function (z) { return z.t === 'p' && (z.days || []).some(function (d) { return d > T && W.some(function (x) { return x.br === b[0] && x.m === d.slice(0, 7); }); }); }); })) return;
  PT_MEMO = {}; var n = ptfWrite_(ptfMake_(W).o.w); if (n) { var c = CacheService.getScriptCache(); [PTS_CK, PTA_CK, PTM_CK].forEach(function (k) { c.remove(k); }); } console.log('ptfRun ' + n);
}
/* แทนวันของเดือน m ในข้อความคอลัมน์ J คงเดือนอื่นและคำอื่นไว้ */
function ptfDays_(txt, m, days) { var L = String(txt || '').split(';').map(function (x) { return x.trim(); }).filter(function (x) { return x && x.indexOf(m) !== 0; }); if (days.length) L.push(m + ': ' + days.map(function (d) { return +d.slice(8); }).sort(function (a, b) { return a - b; }).join(',')); return L.sort().join('; '); }
/* rosterAutoDays {br,p,m} = อ่านวัน + จำนวนคิวต่อวัน · มี days:[yyyy-MM-dd] = บันทึก · rosterAutoFill {br,m} = ลองคำนวณว่าจะคืนได้กี่คิว ไม่เขียน */
function ptfApi_(b, who, only) {
  var br = only || rosBr_(b.br || ''), m = String(b.m || ''), p = String(b.p || '').trim(), T = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd'); if (!/^\d{4}-\d{2}$/.test(m)) throw new Error('เดือนไม่ถูกต้อง');
  if (b.action === 'rosterAutoFill') { var W = ptfWant_().filter(function (x) { return x.br === br && x.m === m; }); if (!W.length) return { ok: true, n: 0, left: 0, on: ptfOn_() }; var o = ptfMake_(W).o, q = o.w.filter(function (x) { return x.s === 'คิว'; }); return { ok: true, n: q.length, left: o.left.reduce(function (a, x) { return a + x.std + x.ext; }, 0), on: ptfOn_() }; }
  var lk = LockService.getScriptLock(); lk.waitLock(20000);
  try {
    var sh = ptStaffTab_(), v = sh.getDataRange().getDisplayValues(), hit = 0; for (var i = 1; i < v.length; i++) if (v[i][0].trim() === p && v[i][1] === br) hit = i + 1; if (!hit) throw new Error('ไม่พบชื่อนี้ในสาขา');
    var txt = v[hit - 1][9] || '', cur = ptWorkDays_(txt).filter(function (d) { return d.slice(0, 7) === m; }), D = ptRows_(), q = {}, au = {};
    D.rows.forEach(function (x) { var r = x.r; if (r[2] !== br || r[4] !== p || r[1].slice(0, 7) !== m || (r[8] !== 'คิว' && r[8] !== 'กลุ่ม') || r[9] === 'งด') return; if (r[10].indexOf(PTF_TAG + ' ') === 0 && !r[9] && r[11] === 'ระบบ') (au[r[1]] = au[r[1]] || []).push(x); else q[r[1]] = (q[r[1]] || 0) + 1; });
    if (!b.days) { var c = {}; Object.keys(q).concat(Object.keys(au)).forEach(function (d) { c[d] = (q[d] || 0) + (au[d] || []).length; }); return { ok: true, days: cur, q: c }; }
    var nw = b.days.map(String).filter(function (d, j, a) { return /^\d{4}-\d{2}-\d{2}$/.test(d) && d.slice(0, 7) === m && a.indexOf(d) === j; }), rm = cur.filter(function (d) { return d > T && nw.indexOf(d) < 0; }), bad = rm.filter(function (d) { return q[d]; });
    cur.forEach(function (d) { if (d <= T && nw.indexOf(d) < 0) nw.push(d); });   // วันที่ผ่านแล้วคงไว้
    if (bad.length) throw new Error('วันที่ ' + bad.map(function (d) { return +d.slice(8); }).join(', ') + ' มีคิวอยู่แล้ว ย้ายคิวออกก่อน');
    var del = []; rm.forEach(function (d) { del = del.concat(au[d] || []); });
    sh.getRange(hit, 10).setNumberFormat('@').setValue(ptfDays_(txt, m, nw)); del.sort(function (a, c) { return c.row - a.row; }).forEach(function (x) { D.sh.deleteRow(x.row); }); SpreadsheetApp.flush(); PT_MEMO = {};
    rosLog_(who, 'วันที่นักกายภาพมา', br + ' ' + p + ' ' + m + ': ' + nw.map(function (d) { return +d.slice(8); }).join(',') + (del.length ? ' เอาคิวที่ระบบลงออก ' + del.length : '')); return { ok: true, days: nw.sort(), removed: del.length, staffInfo: ptStaffInfo_(br) };
  } finally { lk.releaseLock(); }
}
/* กดในหน้าแก้สคริปต์เท่านั้น · ดูผลไม่เขียน = ptFillCheck (สมมติว่าวันศุกร์ของเดือนหน้ามีคนมา) */
function ptFillOn() { PropertiesService.getScriptProperties().setProperty('PTF_ON', ptsNow_()); }
function ptFillOff() { PropertiesService.getScriptProperties().deleteProperty('PTF_ON'); }
