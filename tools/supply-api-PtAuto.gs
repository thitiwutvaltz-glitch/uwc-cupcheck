/**
 * PtAuto.gs (UWC Supply API) · 29/12/2569 คุณ Note สั่ง: คนไข้ใหม่ หรือคนไข้ที่กลับจาก รพ. ให้ระบบลงคิวกายภาพให้เอง "ลงจริงเองทันที"
 * หลักการ: วันทำงาน/วันหยุดของเดือนที่ลงไว้ถูกล็อก · เติมเฉพาะช่องว่างในเวรที่มีอยู่ ไม่ย้ายคิวคนไข้เดิม · full-time ก่อน · ไม่เกิน 14 ช่องต่อคนต่อวัน · ไม่มีคิวหลัง 17.00 (ยกเว้นคนใน PTA_XT)
 *   Standard 12 ครั้งต่อรอบบิล กระจายเท่า ๆ กัน วันละไม่เกิน 1 ครั้ง (ติดกันได้ถ้าจำเป็นเพื่อให้ครบ) · เริ่มวันพรุ่งนี้ · ลงถึงสิ้นเดือนที่จัดตารางไว้แล้ว
 * หน้าเว็บ: /app/?care=pta · เรียกจาก roster_ (Roster.gs): if (/^rosterAuto/.test(String(b.action))) return pta_(b, who);
 *   rosterAuto {fresh} · rosterAutoRun {key} (หัวหน้ากายภาพ/Note) · rosterAutoUndo {id} · rosterAutoSwitch {v} (เจ้าของระบบ)
 * แท็บ "กายภาพ_ออโต้" = ประวัติชุดที่ลง · 1 เหตุการณ์ (คน + วันที่เข้า/กลับ) ลงเองครั้งเดียว ย้อนแล้วไม่ลงซ้ำเอง · แถวคิวมีป้าย "ออโต้ <id>" ในช่องต้นฉบับ
 * สวิตช์ PTA_ON = วันที่เปิด: ลงเองเฉพาะคนที่เข้า/กลับตั้งแต่วันนั้น คนก่อนหน้าขึ้นรายการให้กดเอง · ค่าเริ่มต้น = ปิด
 */
/* 1/1/2570 (Note "ถ้าจ่ายแล้วต้องลงให้เค้า"): บิล Extra ที่เพิ่งขึ้นว่าจ่ายแล้ว → ลงคิว Extra ที่เหลือให้ (แบบ 'paid') · นับบิลที่รู้ว่าจ่ายตั้งแต่ PTA_PAY และไม่เกิน PTA_PAYD วัน
   จำนวน = นาทีคงเหลือหลังหักคิวข้างหน้า ไม่เกินนาทีในบิลนั้น · วันละครั้ง กระจายราว 30 วัน · คนที่มีแพ็กเกจเฉพาะ = หัวหน้าลงเอง */
var PTA_PAY = '2027-01-01', PTA_PAYD = 14;
var PTA_TAB = 'กายภาพ_ออโต้', PTA_H = ['id', 'เมื่อ', 'สาขา', 'รหัส UWC', 'คนไข้', 'แบบ', 'วันเริ่ม', 'ลงแล้ว', 'ขาด', 'โดย', 'สถานะ', 'ชื่อในตาราง'];
var PTA_WANT = 12, PTA_NEWD = 45, PTA_BACKD = 14, PTA_CK = 'ptauto3';
var PTA_SAT = { 'พระราม 3': 1 };   // full-time ทำ จ.–ศ. เสาร์เป็น OT จึงไม่ใช้เสาร์ที่ไม่มีคิวอยู่แล้ว
var PTA_SL = ['09.00', '09.30', '10.00', '10.30', '11.00', '11.30', '13.00', '13.30', '14.00', '14.30', '15.00', '15.30', '16.00', '16.30'];
/* 29/12/2569 Note: บางคนรับเคสได้มากกว่า 14 และเลิก 18.00 · cap = ช่องต่อวัน (1 ชม. = 2 ช่อง) · sl = เวลาที่เพิ่มจาก PTA_SL ใช้หลังเวลาปกติ · คนอื่นไม่เกิน 14 และไม่มีคิวหลัง 17.00 เหมือนเดิม */
var PTA_XT = { 'อนุสาวรีย์': { 'แคร์': { cap: 17, sl: ['12.30', '17.00', '17.30'] }, 'นัชชา': { cap: 16, sl: ['17.00', '17.30'] } } };

/* 1/1/2570 Note: บางคนได้ Standard ต่อรอบบิลไม่เท่า 12 · ช่อง K ของแท็บ กายภาพ_เฉพาะคน (ว่าง = 12) */
function ptaWant_(ru) { return ru && ru.cap > 0 ? ru.cap : PTA_WANT; }
/* วันที่ทำแล้ว 1 วันนับกี่ครั้ง: บางคนทำ Standard รวมทีละ 2 ครั้ง (2 คิวติดกัน) · L = คิว Standard ของคนนั้น */
function ptaCnt_(L, d) { return Math.max(1, L.filter(function (x) { return x.d === d; }).length); }
function ptaAdd_(d, n) { var x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
/* รอบบิลที่มีวัน d อยู่ [วันแรก, วันสุดท้าย] · c = วันตัดรอบ (วันแรกของรอบ) เดือนที่ไม่มีวันนั้นใช้วันสุดท้ายของเดือน */
function ptaRound_(d, c) {
  var at = function (y, m) { return new Date(Date.UTC(y, m, Math.min(c, new Date(Date.UTC(y, m + 1, 0)).getUTCDate()))).toISOString().slice(0, 10); };
  var y = +d.slice(0, 4), m = +d.slice(5, 7) - 1, s = at(y, m), k = s <= d ? 0 : -1; return [at(y, m + k), ptaAdd_(at(y, m + k + 1), -1)];
}
/* คำนวณล้วน ไม่แตะชีต (ทดสอบใน tools/test-ptauto.js)
   R = R ของ ptmRead_ + {rows:[{id,d,br,t,p,n,k,m,s,x}], staff:{สาขา:[{p,t,rank,days,start,end,ot}]}, rules:{สาขา:[{n,p,off,t,nos}]}, rounds:{สาขา:[{f,l,c,a,z}]}, sat:{สาขา:1}, xt:{สาขา:{คน:{cap,sl}}}, done:{key:1}} */
function ptaCalc_(R, idOf) {
  var T = R.today, from = ptaAdd_(T, 1), byBr = {}, memo = {}, out = [];
  R.people.forEach(function (p) { p.nm = ptNm2_(p.n); (byBr[p.br] = byBr[p.br] || []).push(p); });
  var find = function (br, n) {
    var k = br + '|' + n; if (k in memo) return memo[k];
    var L = byBr[br] || [], id = idOf(br, n), hit = id ? L.filter(function (p) { return p.id === id; }) : [];
    if (!hit.length && !id) { var m = ptNm2_(n); if (m.f) { hit = L.filter(function (p) { return ptSame_(m, p.nm); }); var ex = hit.filter(function (p) { return m.l && p.nm.l === m.l; }); if (ex.length) hit = ex; } }
    return (memo[k] = hit);
  };
  var Q = {}, SH = {}, lv = {}, half = {}, lvM = {}, mon = {};   // คิวต่อคนไข้ · เวรต่อคนต่อวัน · วันหยุด
  var pk = function (p) { return p.br + '|' + p.id; }, sk3 = function (br, d, p) { return br + '|' + d + '|' + p; };
  var occ = function (r) {
    var o = SH[sk3(r.br, r.d, r.p)] = SH[sk3(r.br, r.d, r.p)] || { b: {}, n: 0, am: 0, pm: 0 }, a = ptMin_(r.t); if (a < 0) return;
    for (var i = 0; i < ptDur_(r.s, r.m); i += 30) { o.b[a + i] = 1; o.n++; } if (a < 720) o.am = 1; else o.pm = 1;
  };
  R.rows.forEach(function (r) {
    if (r.s === 'ลา') { if (/ครึ่งวัน/.test(r.n)) half[sk3(r.br, r.d, r.p)] = 1; else { lv[sk3(r.br, r.d, r.p)] = 1; var a = r.br + '|' + r.p + '|' + r.d.slice(0, 7); lvM[a] = (lvM[a] || 0) + 1; } return; }
    if (r.x === 'งด') return;
    if (r.s !== 'กลุ่ม') find(r.br, r.n).forEach(function (p, i, H) { (Q[pk(p)] = Q[pk(p)] || []).push({ d: r.d, t: r.t, p: r.p, n: r.n, s: r.s, m: r.m, e: r.m > 20 || /Extra/i.test(r.k), dup: H.length > 1 }); });
    if (r.s === 'คิว' || r.s === 'กลุ่ม') occ(r);
    if (r.s === 'คิว') { var k = r.br + '|' + r.d.slice(0, 7); mon[k] = (mon[k] || 0) + 1; }
  });
  /* เดือนสุดท้ายที่จัดตารางไว้แล้ว: มีคิวอย่างน้อยครึ่งหนึ่งของเดือนนี้ */
  var ym = T.slice(0, 7), nextM = function (m) { return ptaAdd_(m + '-28', 5).slice(0, 7); }, hor = {};
  Object.keys(byBr).forEach(function (br) { var m = ym, prev = ptaAdd_(ym + '-01', -1).slice(0, 7), base = Math.max(mon[br + '|' + ym] || 0, mon[br + '|' + prev] || 0); while (base && ((mon[br + '|' + nextM(m)] || 0) >= base / 2 || (R.plan || {})[br + '|' + nextM(m)])) m = nextM(m); hor[br] = ptaAdd_(nextM(m) + '-01', -1); });
  var lastDone = {}, doneD = {}, ret = {}, hos = {};
  R.log.forEach(function (r) { if (r[3] && r[0] && r[0] <= T) find(r[1], r[2]).forEach(function (p) { (doneD[pk(p)] = doneD[pk(p)] || {})[r[0]] = 1; }); });
  Object.keys(R.adm).forEach(function (br) { (R.adm[br] || []).forEach(function (a) { find(br, a[0]).forEach(function (p) { if (!a[2] || a[2] > T) hos[pk(p)] = 1; else if (a[2] > (ret[pk(p)] || '')) ret[pk(p)] = a[2]; }); }); });
  var skip = {}; R.skip.forEach(function (s) { if (s.gap || !s.until || s.until > T) skip[s.br + '|' + s.id] = s; });
  /* ช่องว่างของวัน d: [{p,t,w}] เฉพาะคนที่มาทำงานวันนั้นอยู่แล้ว */
  var works = function (br, z, d) {
    var k = sk3(br, d, z.p), o = SH[k]; if (z.ot || lv[k] || (z.end && d > z.end && !(z.days || []).some(function (x) { return x === d; })) || (z.start && d < z.start)) return null;
    if (o && o.n) return o; if (z.t !== 'f' && z.rank < 99 && !half[k] && (z.days || []).indexOf(d) >= 0) return { b: {}, n: 0, am: 1, pm: 1 };   // part-time ลงวันไว้แล้วแต่ยังไม่มีคิว
    if (z.t !== 'f' || z.rank >= 99 || half[k] || (z.days || []).length) return null;
    var wd = new Date(d + 'T00:00:00Z').getUTCDay(); if (R.sat[br] ? wd % 6 === 0 : wd === 0 && !lvM[br + '|' + z.p + '|' + d.slice(0, 7)]) return null;
    if (!R.sat[br] && !lvM[br + '|' + z.p + '|' + d.slice(0, 7)] && wd === 6) return null;   // เดือนที่หัวหน้ายังไม่ลงวันหยุด: ไม่เดาว่าเสาร์-อาทิตย์มาทำ
    return { b: {}, n: 0, am: 1, pm: 1 };
  };
  var xt = function (br, p) { return ((R.xt || {})[br] || {})[p] || { cap: 14, sl: [] }; };
  var best = function (br, d, pf) {
    var b = null; (R.staff[br] || []).forEach(function (z) {
      if (pf.only.length && pf.only.indexOf(z.p) < 0) return; var o = works(br, z, d); var X = xt(br, z.p); if (!o || o.n >= X.cap) return;
      var lim = z.t !== 'f' || half[sk3(br, d, z.p)];
      PTA_SL.concat(X.sl).forEach(function (t, i) {
        var a = ptMin_(t); if (pf.no && pf.no[d + a]) return; if (pf.two && (o.n + 2 > X.cap || o.b[a + 30] || PTA_SL.concat(X.sl).every(function (y) { return ptMin_(y) !== a + 30; }) || pf.no[d + (a + 30)])) return; if (o.b[a] || (pf.fix && t !== pf.fix) || (lim && !(a < 720 ? o.am : o.pm))) return;
        var w = (z.rank >= 99 ? 8 : z.t === 'f' ? 0 : 4) + (pf.p && z.p !== pf.p ? 1.5 : 0) + o.n / X.cap + (i >= PTA_SL.length ? .5 : 0) + (pf.t ? Math.min(2, Math.abs(a - ptMin_(pf.t)) / 120) : 0);
        if (!b || w < b.w) b = { d: d, p: z.p, t: t, w: w };
      });
    }); return b;
  };
  /* เลือก k วันจากช่องว่าง ให้ห่างสม่ำเสมอ โดยนับวันที่มีคิวอยู่แล้ว (fx) ด้วย */
  var pick = function (O, fx, k, a, z) {
    var D = [], d, prev = ptaAdd_(a, -1); for (d = a; d <= z; d = ptaAdd_(d, 1)) if (fx[d]) D.push({ d: d, f: 1, w: 0 }); else if (O[d]) D.push({ d: d, w: O[d].w });
    var free = D.filter(function (x) { return !x.f; }).length; k = Math.min(k, free); if (k <= 0) return [];
    var g = (ptmDays_(prev, z) + 1) / (k + D.length - free + 1), n = D.length, S = [], cost = function (x, y, e) { var v = ptmDays_(x, y), c = (v - g) * (v - g); return e ? c / 2 : c + (v === 1 ? 3 : 0); };
    for (var i = 0; i < n; i++) { S[i] = {}; for (var j = -1; j < i; j++) { var skipF = false; for (var q = j + 1; q < i; q++) if (D[q].f) skipF = true; if (skipF) continue;
      var add = D[i].f ? 0 : 1, c0 = D[i].w; if (j < 0) { S[i][add] = { c: c0 + cost(prev, D[i].d, 1), b: -1, u: 0 }; continue; }
      for (var u in S[j]) { var nu = +u + add; if (nu > k) continue; var c = S[j][u].c + c0 + cost(D[j].d, D[i].d); if (!S[i][nu] || c < S[i][nu].c) S[i][nu] = { c: c, b: j, u: +u }; } } }
    var end = null; for (i = 0; i < n; i++) { if (!S[i][k] || D.slice(i + 1).some(function (x) { return x.f; })) continue; var ce = S[i][k].c + cost(D[i].d, ptaAdd_(z, 1), 1); if (!end || ce < end.c) end = { c: ce, i: i, u: k }; }
    var L = []; if (!end) return L; for (i = end.i, u = end.u; i >= 0;) { if (!D[i].f) L.unshift(O[D[i].d]); var s = S[i][u]; i = s.b; u = s.u; } return L;
  };
  var C = [];
  R.people.forEach(function (p) {
    var k = pk(p), q = Q[k] || [], real = q.filter(function (x) { return x.s === 'คิว'; }); if (!p.adm || p.adm > T || hos[k] || skip[k] || (p.out && p.out <= T)) return;
    var kind = '', st = ''; if (ret[k] && ret[k] >= p.adm && ptmDays_(ret[k], T) <= PTA_BACKD) { kind = 'back'; st = ret[k]; }
    else if (!real.length && !doneD[k] && ptmDays_(p.adm, T) <= PTA_NEWD) { kind = 'new'; st = p.adm; }
    var ag = (R.again || {})[k]; if (ag && (!kind || (kind === ag.kind && st === ag.start)) && ptmDays_(ag.start, T) <= PTA_NEWD) { kind = ag.kind; st = ag.start; } else ag = null;   // เคยลงแล้วแต่ยังขาด: มีช่องว่างใหม่ = เติมต่อ
    if (kind) C.push({ p: p, kind: kind, st: st, q: q, key: k + '|' + kind + '|' + st, more: ag ? 1 : 0 });
  });
  C.sort(function (a, b) { return a.st < b.st ? -1 : a.st > b.st ? 1 : a.key < b.key ? -1 : 1; }).forEach(function (c) {
    var p = c.p, br = p.br, o = { key: c.key, br: br, id: p.id, n: p.n, room: p.room, kind: c.kind, start: c.st, w: [], need: 0, short: 0, why: '' }; if (c.more) o.more = 1; else if (R.done[c.key]) return;
    var same = byBr[br].filter(function (x) { return x !== p && ptSrt_(x.nm.f) === ptSrt_(p.nm.f); }).length, raw = String(p.n).replace(/\s+/g, ' ').trim().replace(PT_PFX_RE, '').trim();
    var std = c.q.filter(function (x) { return x.s === 'คิว' && !x.e; }), lastQ = c.q.filter(function (x) { return x.s === 'คิว'; }).sort(function (a, b) { return a.d < b.d ? 1 : -1; })[0];
    o.name = lastQ ? lastQ.n : same ? raw : raw.split(' ')[0];
    var ru = (R.rules[br] || []).filter(function (x) { return find(br, x.n).indexOf(p) >= 0; })[0] || { p: '', off: [], t: '' };
    var rb = (R.rounds[br] || []).filter(function (x) { return ptSame_(ptNm2_(x.f + ' ' + x.l), p.nm) && (!same || x.l); }), rn = rb[rb.length - 1];
    if (c.q.some(function (x) { return x.dup; })) o.why = 'ชื่อในตารางตรงกับหลายคน';
    else if (ru.nos) o.why = 'มีแพ็กเกจเฉพาะ';
    else if ((p.out && ptmDays_(p.adm, p.out) < 21) || (rn && rn.a && rn.z && rn.a >= ptaAdd_(p.adm, -3) && ptmDays_(rn.a, rn.z) < 21)) o.why = 'พักระยะสั้น';
    if (o.why) { o.hand = 1; out.push(o); return; }
    var cut = c.kind === 'back' && rn ? rn.c : +p.adm.slice(8), z = hor[br], count = function (L, f) { var m = {}; L.forEach(function (x) { var v = f(x); m[v] = (m[v] || 0) + 1; }); return Object.keys(m).sort(function (a, b) { return m[b] - m[a]; })[0] || ''; };
    if (p.out && p.out <= z) z = ptaAdd_(p.out, -1);
    var pf = { only: ru.p ? ru.p.split(/[,/]+/).map(function (x) { return x.trim(); }).filter(String) : [], fix: ru.t, p: count(std, function (x) { return x.p; }), t: ru.t || count(std, function (x) { return x.t; }) };
    var fixed = {}; c.q.forEach(function (x) { if (x.s === 'คิว') fixed[x.d] = 1; }); var res = {}; c.q.forEach(function (x) { if (x.s === 'สำรอง') res[x.d] = 1; });
    if (!pf.p || !pf.t) { // คนใหม่: ยึดนักกายภาพ full-time และเวลาที่ว่างบ่อยที่สุดในช่วงนี้ จะได้คนเดิมเวลาใกล้เดิม
      var fp = {}, ft = {}; for (var d0 = from; d0 <= z; d0 = ptaAdd_(d0, 1)) (R.staff[br] || []).forEach(function (s) { if (s.t !== 'f' || s.rank >= 99 || (pf.only.length && pf.only.indexOf(s.p) < 0)) return; var w = works(br, s, d0); var X = xt(br, s.p); if (!w || w.n >= X.cap) return; fp[s.p] = (fp[s.p] || 0) + 1; PTA_SL.concat(X.sl).forEach(function (t) { if (!w.b[ptMin_(t)]) ft[t] = (ft[t] || 0) + 1; }); });
      var top = function (m) { return Object.keys(m).sort(function (a, b) { return m[b] - m[a] || (a < b ? -1 : 1); })[0] || ''; }; pf.p = pf.p || top(fp); pf.t = pf.t || top(ft);
    }
    for (var d = from, turn = 0; d <= z && turn < 4; turn++) {
      var rd = ptaRound_(d, cut), a = rd[0] > p.adm ? rd[0] : p.adm, e = rd[1] < z ? rd[1] : z, lo = d;
      var want = Math.round(ptaWant_(ru) * (ptmDays_(a, e) + 1) / (ptmDays_(a, rd[1]) + 1)), have = std.filter(function (x) { return x.d >= T && x.d >= a && x.d <= e; }).length, did = Object.keys(doneD[pk(p)] || {}).filter(function (x) { return x >= a && x < T; }).reduce(function (n, x) { return n + ptaCnt_(std, x); }, 0) + (doneD[pk(p)] && doneD[pk(p)][T] && !fixed[T] && T >= a ? 1 : 0);
      var k = want - have - did, O = {}, left = 0;
      if (k > 0) {
        for (var y = lo; y <= e; y = ptaAdd_(y, 1)) { if (!fixed[y]) left++; if (fixed[y] || ru.off.indexOf((new Date(y + 'T00:00:00Z').getUTCDay() + 6) % 7) >= 0) continue; var bs = best(br, y, pf); if (bs) { if (res[y]) bs.w += .7; O[y] = bs; } }
        var L = pick(O, fixed, k, lo, e); L.forEach(function (x) { fixed[x.d] = 1; o.w.push({ d: x.d, t: x.t, p: x.p }); occ({ br: br, d: x.d, p: x.p, t: x.t, s: 'คิว', m: 20 }); }); o.need += k; o.short += k - L.length; if (k > L.length) (o.full = o.full || []).push([lo, e, k - L.length]); if (left < k && c.kind === 'back') o.few = left;
      }
      o.rd = o.rd || [rd[0], rd[1], want, have + did]; if (c.kind === 'back') break; d = ptaAdd_(rd[1], 1);
    }
    o.to = z; if (o.need > 0 || c.kind === 'new') { if (!o.w.length) { if (c.more) return; o.why = o.few != null ? 'เวรเต็มทุกวันในรอบบิลนี้ ซึ่งเหลือ ' + o.few + ' วัน' : 'เวรเต็มทุกวัน'; } out.push(o); }
  });
  /* จ่ายค่า Extra แล้ว: เติมครั้งที่เหลือ */
  (R.paid || []).forEach(function (x) {
    var H = find(x.br, x.n), p = H[0], o = { key: [x.br, p && H.length === 1 ? p.id : x.n, 'paid', x.start].join('|'), br: x.br, id: p && H.length === 1 ? p.id : '', n: p && H.length === 1 ? p.n : x.n, room: p ? p.room : '', kind: 'paid', start: x.start, w: [], short: 0, why: '', name: x.n, k: 'PT Extra', m: x.m };
    o.need = Math.floor(Math.min(x.min, x.left - x.sched) / x.m); if (o.need <= 0) return;
    if ((R.againP || {})[o.key]) o.more = 1; else if (R.done[o.key]) return;
    if (!H.length && !R.rows.some(function (y) { return y.br === x.br && y.d >= ptaAdd_(T, -14) && y.s === 'คิว' && ptNk_(y.n) === ptNk_(x.n); })) return;   // ออกไปแล้ว
    if (H.length !== 1) { o.hand = 1; o.short = o.need; o.why = 'จับคู่ชื่อในบิลกับทะเบียนไม่ได้'; out.push(o); return; }
    var k = pk(p); if (hos[k] || skip[k] || (p.out && p.out <= T)) return;   // กลับจาก รพ. แล้วค่อยลง
    var ru = (R.rules[x.br] || []).filter(function (z) { return find(x.br, z.n).indexOf(p) >= 0; })[0] || { p: '', off: [], t: '' };
    if (ru.nos) { o.hand = 1; o.short = o.need; o.why = 'มีแพ็กเกจเฉพาะ'; out.push(o); return; }
    var q = (Q[k] || []).filter(function (y) { return y.s === 'คิว'; }), ex = q.filter(function (y) { return y.e; }), L = ex.length ? ex : q, has = {}, std = {}, no = {};
    out.forEach(function (y) { if (y.br === x.br && y.id === p.id) y.w.forEach(function (w) { q.push({ d: w.d, t: w.t, m: 20 }); }); });
    q.forEach(function (y) { if (y.e) has[y.d] = 1; else std[y.d] = 1; var a = ptMin_(y.t); if (a >= 0) { no[y.d + a] = 1; if (y.m >= 60) no[y.d + (a + 30)] = 1; } });
    var top = function (f) { var m = {}; L.forEach(function (y) { var v = f(y); if (v) m[v] = (m[v] || 0) + 1; }); return Object.keys(m).sort(function (a, b) { return m[b] - m[a]; })[0] || ''; };
    var pf = { only: ru.p ? ru.p.split(/[,/]+/).map(function (y) { return y.trim(); }).filter(String) : [], fix: ru.t, p: top(function (y) { return y.p; }), t: ru.t || top(function (y) { return y.t; }) || '10.00', no: no, two: x.m >= 60 };
    /* ราว 30 วันแรกก่อน ไม่พอค่อยไปต่อถึงสิ้นเดือนที่จัดตารางไว้ (Extra ทดข้ามเดือนได้) */
    var end = p.out && p.out <= hor[x.br] ? ptaAdd_(p.out, -1) : hor[x.br], z = ptaAdd_(from, Math.max(30, Math.ceil(o.need * 1.25)) - 1), a0 = from; if (z > end) z = end;
    while (a0 <= z) {
      var O = {}; for (var d = a0; d <= z; d = ptaAdd_(d, 1)) { if (has[d] || (ru.cap && std[d]) || ru.off.indexOf((new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7) >= 0) continue; var bs = best(x.br, d, pf); if (bs) { if (std[d]) bs.w += .8; O[d] = bs; } }
      pick(O, has, o.need - o.w.length, a0, z).forEach(function (y) { o.w.push({ d: y.d, t: y.t, p: y.p }); has[y.d] = 1; occ({ br: x.br, d: y.d, p: y.p, t: y.t, s: 'คิว', m: x.m }); });
      if (o.w.length >= o.need) break; a0 = ptaAdd_(z, 1); z = end;
    }
    o.short = o.need - o.w.length; o.to = z; if (!o.w.length) { if (o.more) return; o.why = 'เวรเต็มทุกวัน'; } out.push(o);
  });
  return out;
}

/* ---------- อ่าน/เขียน ---------- */
function ptaTab_() {
  var ss = rosSs_(), sh = ss.getSheetByName(PTA_TAB);
  if (!sh) { sh = ss.insertSheet(PTA_TAB); sh.getRange('A:L').setNumberFormat('@'); sh.getRange(1, 1, 1, PTA_H.length).setValues([PTA_H]); sh.setFrozenRows(1); }
  return sh;
}
/* ช่องขาดของแบบ paid ขึ้นต้นด้วย E เพื่อไม่ให้ปนกับการเติม Standard */
function ptaHist_() { var sh = rosSs_().getSheetByName(PTA_TAB); return sh ? sh.getDataRange().getDisplayValues().slice(1).map(function (r, i) { return { row: i + 2, id: r[0], at: r[1], br: r[2], uid: r[3], n: r[4], kind: r[5], start: r[6], add: +r[7] || 0, short: +String(r[8]).replace('E', '') || 0, by: r[9], st: r[10], name: r[11] }; }).filter(function (x) { return x.id; }) : []; }
function ptaRead_() {
  var X = ptmRead_([[PT_RULE, 'A2:K'], [PT_ROUND, 'A2:I'], [PT_APT, 'A1:L'], [PT_COURSE, 'A1:H']]), R = X.R, g = function (r, i) { return String(r[i] == null ? '' : r[i]).trim(); };
  R.rows = X.Q.filter(function (r) { return r[0]; }).map(function (r) { return { id: g(r, 0), d: ptmYmd_(r[1]), br: g(r, 2), t: ptT_(r[3]), p: g(r, 4), n: g(r, 5).normalize('NFC'), k: g(r, 6), m: +r[7] || 20, s: g(r, 8) || 'คิว', x: g(r, 9), tag: g(r, 10) }; });
  R.plan = {}; ptfWant_().forEach(function (x) { R.plan[x.br + '|' + x.m] = 1; });   // เดือนที่จัดแล้วแต่รอวันของ part-time
  R.xt = PTA_XT; R.staff = {}; R.rules = {}; R.rounds = {}; R.sat = {};
  PTM_BR.forEach(function (b) { b = b[0]; R.staff[b] = ptStaffInfo_(b).map(function (z) { return { p: z.p, t: z.t, rank: +z.rank || 0, days: z.days || [], start: z.start || '', end: z.end || '', ot: z.ot || /^MAM/i.test(z.p) ? 1 : 0 }; }); if (PTA_SAT[b]) R.sat[b] = 1;
    R.rules[b] = X.more[0].filter(function (r) { return g(r, 0) === b && g(r, 1); }).map(function (r) { return { n: g(r, 1).normalize('NFC'), p: g(r, 2), off: g(r, 5).split(/[\s,]+/).map(function (w) { return PT_WDN.indexOf(w.replace(/\./g, '')); }).filter(function (i) { return i >= 0; }), t: ptRuleT_(r[9]), nos: /แทน/.test(g(r, 8)), cap: +g(r, 10) || 0 }; });
    R.rounds[b] = X.more[1].filter(function (r) { return g(r, 0) === b && g(r, 2) && +r[5] >= 1 && +r[5] <= 31; }).map(function (r) { return { f: g(r, 2), l: g(r, 3), c: +r[5], a: ptmYmd_(r[6]), z: ptmYmd_(r[7]) }; }); });
  return X;
}
/* นาทีต่อครั้งจากข้อความในบิล ไม่มี = แบบที่ทำบ่อยสุด ไม่มี = 30 */
function ptaLen_(txt, rows, k) { var m = String(txt).match(/ครั้งละ\s*(20|30|60)/); if (m) return +m[1]; if (/ครั้งละ\s*1\s*ชั่วโมง/.test(txt)) return 60; var c = {}; rows.forEach(function (r) { if (r.s === 'คิว' && ptNk_(r.n) === k && (r.m > 20 || /Extra/i.test(r.k))) c[r.m] = (c[r.m] || 0) + 1; }); return +Object.keys(c).sort(function (a, b) { return c[b] - c[a]; })[0] || 30; }
/* บิลของที่ทำไปแล้ว (วันสุดท้ายในข้อความ ไม่เกินวันที่ในบิล) = ไม่ต้องลงคิวเพิ่ม · มีแต่วันเริ่ม ("เริ่ม 19 ต.ค.") ไม่นับ */
function ptaRetro_(txt, bill) {
  var M = ['ม.ค', 'ก.พ', 'มี.ค', 'เม.ย', 'พ.ค', 'มิ.ย', 'ก.ค', 'ส.ค', 'ก.ย', 'ต.ค', 'พ.ย', 'ธ.ค'], re = /(\d{1,2})\s*(ม\.ค|ก\.พ|มี\.ค|เม\.ย|พ\.ค|มิ\.ย|ก\.ค|ส\.ค|ก\.ย|ต\.ค|พ\.ย|ธ\.ค)\.?\s*(25\d\d)?/g, L = [], m, t = String(txt);
  while ((m = re.exec(t))) L.push({ i: m.index, d: +m[1], m: M.indexOf(m[2]), y: +m[3] || 0 }); if (!L.length) return false;
  var z = L[L.length - 1], Y = +bill.slice(0, 4), BM = +bill.slice(5, 7) - 1; if (L.length === 1 && /เริ่ม(ทำ)?\s*(ตั้ง\S*)?\s*(วันที่)?\s*$/.test(t.slice(0, z.i))) return false;
  var y = z.y ? z.y - 543 : Y + (z.m - BM > 6 ? -1 : BM - z.m > 6 ? 1 : 0); return y + '-' + ('0' + (z.m + 1)).slice(-2) + '-' + ('0' + z.d).slice(-2) <= bill;
}
function ptaPaid_(X) {
  var R = X.R, T = R.today, out = [], A = X.more[2].slice(1).map(function (r) { r = r.slice(); r[4] = ptmYmd_(r[4]); r[11] = ptmYmd_(r[11]); return r; }).filter(function (r) { var f = r[11]; return !ptaRetro_(r[5], r[4]) && r[0] && r[8] === 'Extra' && +r[7] > 0 && r[9] === 'paid' && f >= PTA_PAY && f <= T && ptmDays_(f, T) <= PTA_PAYD; }); if (!A.length) return out;
  /* ใช้ข้อมูลที่อ่านมาแล้วพร้อมกัน ไม่เปิดชีตซ้ำ */
  var pad = function (v, w) { return (v || []).map(function (r) { r = r.slice(); while (r.length < w) r.push(''); return r; }); }, n = X.lg ? X.lg[0].length : 0, m0 = PT_MEMO;
  if (X.lg) { var fl = function (v, w) { v = pad(v, w); while (v.length < n) v.push(pad([[]], w)[0]); return v; }; PT_LGC = { A: pad(X.lg[0], 3), F: fl(X.lg[1], 1), JK: fl(X.lg[2], 2) }; }
  PT_MEMO = {}; PT_MEMO[PT_APT] = pad(X.more[2], 12); if (X.more[3]) PT_MEMO[PT_COURSE] = pad(X.more[3], 8);
  try { PTM_BR.forEach(function (b) {
    b = b[0]; var ev = {}; A.forEach(function (r) { if (r[1] === b) ev[r[0]] = r; }); if (!Object.keys(ev).length || X.bad.indexOf(b) >= 0) return;
    var mine = R.rows.filter(function (r) { return r.br === b; }), rows = mine.map(function (r) { return { r: [r.id, r.d, r.br, r.t, r.p, r.n, r.k, String(r.m), r.s, r.x] }; }), C = ptCourse_(b, rows, ptLogDone_(b, T, T, rows));
    Object.keys(C).forEach(function (k) { var c = C[k], P = c.paid.filter(function (p) { return ev[p.id]; }); if (!P.length) return;
      var F = P.map(function (p) { return ev[p.id]; }), ln = ptaLen_(F.map(function (r) { return r[5]; }).join(' '), mine, k);
      out.push({ br: b, n: c.n, start: F.map(function (r) { return r[11]; }).sort().pop(), min: F.reduce(function (a, r) { return a + +r[7]; }, 0), left: c.left, sched: c.sched || 0, m: ln }); });
  }); } finally { PT_MEMO = m0; }
  return out;
}
function ptaOn_() { return PropertiesService.getScriptProperties().getProperty('PTA_ON') || ''; }
function ptaMake_() {
  var X = ptaRead_(), H = ptaHist_(), R = X.R, T = R.today; R.done = {}; R.again = {}; R.againP = {}; H.forEach(function (h) { if (h.st !== 'ย้อนแล้ว' && h.kind === 'paid') { var kp = h.br + '|' + h.uid + '|paid|' + h.start; R.done[kp] = 1; if (h.short > 0) R.againP[kp] = 1; else delete R.againP[kp]; } else if (h.st !== 'ย้อนแล้ว') { R.done[h.br + '|' + h.uid + '|' + h.kind + '|' + h.start] = 1; if (h.short > 0) R.again[h.br + '|' + h.uid] = { kind: h.kind, start: h.start }; else delete R.again[h.br + '|' + h.uid]; } });
  /* อ่านรายชื่อคนอยู่ รพ. ของสาขาไหนไม่ได้ = ไม่จัดให้สาขานั้นรอบนี้ (อาจลงให้คนที่ยังอยู่ รพ.) */
  R.people = R.people.filter(function (p) { return X.bad.indexOf(p.br) < 0; });
  try { R.paid = ptaPaid_(X); } catch (e) { console.error('ptaPaid ' + e); R.paid = []; }
  var L = ptaCalc_(R, uwcId_), un = {}; H.forEach(function (h) { if (h.st === 'ย้อนแล้ว') un[h.br + '|' + h.uid + '|' + h.kind + '|' + h.start] = 1; }); L.forEach(function (x) { if (un[x.key]) x.undone = 1; });
  var q = {}; R.rows.forEach(function (r) { if (/^ออโต้ /.test(r.tag)) (q[r.tag.slice(6)] = q[r.tag.slice(6)] || []).push([r.d, r.t, r.p]); });
  var rec = H.filter(function (h) { return h.st !== 'ย้อนแล้ว' && ptmDays_(h.at.slice(0, 10), T) <= 14; }).reverse().slice(0, 40).map(function (h) { return { id: h.id, at: h.at, br: h.br, n: h.n, kind: h.kind, start: h.start, short: h.short, by: h.by, w: (q[h.id] || []).sort() }; });
  return { ok: true, today: T, at: Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm'), list: L, rec: rec, bad: X.bad };
}
function ptaData_(fresh) {
  var c = CacheService.getScriptCache(), h = fresh ? null : c.get(PTA_CK), o = h ? JSON.parse(h) : null;
  if (!o) { o = ptaMake_(); try { c.put(PTA_CK, JSON.stringify(o), 300); } catch (e) {} } o.on = ptaOn_(); return o;
}
/* ลงคิวของ 1 คน · ตรวจซ้ำกับตารางล่าสุดหลังล็อก ช่องที่เพิ่งถูกใช้ไปจะข้าม */
function ptaWrite_(c, who) {
  var lk = LockService.getScriptLock(); lk.waitLock(20000);
  try {
    var old = ptaHist_().filter(function (h) { return h.st !== 'ย้อนแล้ว' && h.br + '|' + h.uid + '|' + h.kind + '|' + h.start === c.key; }); if (c.more ? !old.some(function (h) { return h.short > 0; }) : old.length) return 0;
    var D = ptRows_(), id = Utilities.getUuid().slice(0, 8), now = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm'), me = who.name || who.sub, nk = ptNk_(c.name), rows = [];
    c.w.forEach(function (w) {
      var a = ptMin_(w.t), bad = D.rows.some(function (x) { var r = x.r; if (r[1] !== w.d || r[2] !== c.br || r[9] === 'งด') return false; if (r[8] === 'ลา') return r[4] === w.p && !/ครึ่งวัน/.test(r[5]); if (r[8] === 'สำรอง') return false; var b = ptMin_(r[3]), len = ptDur_('คิว', c.m || 20); if (r[8] === 'คิว' && ptNk_(r[5]) === nk && (c.kind !== 'paid' || +r[7] > 20 || /Extra/i.test(r[6]) || (b >= 0 && b < a + len && a < b + ptDur_(r[8], r[7])))) return true; return r[4] === w.p && b >= 0 && b < a + len && a < b + ptDur_(r[8], r[7]); });
      if (!bad) rows.push([Utilities.getUuid().slice(0, 8), w.d, c.br, w.t, w.p, c.name, c.k || 'PT', String(c.m || 20), 'คิว', '', 'ออโต้ ' + id, me, now]);
    });
    if (!rows.length) return 0;
    var h = ptaTab_(); old.forEach(function (x) { if (x.short > 0) h.getRange(x.row, 9).setValue('0'); });   // ยอดขาดอยู่ที่ชุดล่าสุดชุดเดียว
    var v = [id, now, c.br, c.id, c.n, c.kind, c.start, String(rows.length), (c.kind === 'paid' ? 'E' : '') + (c.need - rows.length), me, 'ลงแล้ว', c.name];
    if (h.getLastRow() + 1 > h.getMaxRows()) h.insertRowsAfter(h.getMaxRows(), 50); h.getRange(h.getLastRow() + 1, 1, 1, v.length).setNumberFormat('@').setValues([v]);
    ptRoom_(D.sh, rows.length); D.sh.getRange(D.sh.getLastRow() + 1, 1, rows.length, PT_H.length).setNumberFormat('@').setValues(rows); SpreadsheetApp.flush();
    rosLog_(who, 'จัดคิวกายภาพอัตโนมัติ', c.br + ' ' + c.name + ' เพิ่ม ' + rows.length + ' ขาด ' + (c.need - rows.length)); return rows.length;
  } finally { lk.releaseLock(); }
}
function ptaUndo_(id, who, only) {
  var lk = LockService.getScriptLock(); lk.waitLock(20000);
  try {
    var h = ptaHist_().filter(function (x) { return x.id === String(id); })[0]; if (!h || h.st === 'ย้อนแล้ว' || (only && h.br !== only)) throw new Error('ไม่พบชุดคิวนี้ หรือย้อนไปแล้ว');
    var D = ptRows_(), T = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd'), kept = 0, del = [];
    D.rows.forEach(function (x) { if (x.r[10] !== 'ออโต้ ' + h.id) return; if (x.r[9] || x.r[12] !== h.at || x.r[1] < T) kept++; else del.push(x); });
    del.sort(function (a, c) { return c.row - a.row; }).forEach(function (x) { D.sh.deleteRow(x.row); });
    ptaTab_().getRange(h.row, 11).setValue('ย้อนแล้ว'); SpreadsheetApp.flush();
    rosLog_(who, 'ย้อนคิวกายภาพอัตโนมัติ', h.br + ' ' + h.name + ' ลบ ' + del.length + ' คงไว้ ' + kept + ' · ' + del.map(function (x) { return x.r[1] + ' ' + x.r[3] + ' ' + x.r[4]; }).join(', ')); return { removed: del.length, kept: kept };
  } finally { lk.releaseLock(); }
}
function pta_(b, who) {
  var edit = ptCanEdit_(who.sub), own = ADMINS.indexOf(who.sub) >= 0; if (!edit && !ptmCan_(who.sub)) return { ok: false, error: 'หน้านี้ใช้ได้เฉพาะ CS กับนักกายภาพ', code: 'denied' };
  var only = own ? '' : ptOnly_(who.sub), note = null, c = CacheService.getScriptCache();
  if (b.action === 'rosterAutoFlag') return ptsFlag_(b, only);
  if (b.action !== 'rosterAuto') {
    if (!edit) return { ok: false, error: 'กดได้เฉพาะหัวหน้ากายภาพ', code: 'readonly' };
    if (b.action === 'rosterAutoSwitch') { if (!own) return { ok: false, error: 'เปิดปิดได้เฉพาะเจ้าของระบบ', code: 'readonly' }; ptaSwitch_(!!b.v); rosLog_(who, 'จัดคิวกายภาพอัตโนมัติ', b.v ? 'เปิด' : 'ปิด'); }
    else if (b.action === 'rosterAutoRun') {
      var x = ptaMake_().list.filter(function (y) { return y.key === String(b.key) && (!only || y.br === only); })[0]; if (!x || x.hand || !x.w.length) return { ok: false, error: 'คนนี้จัดไปแล้ว หรือไม่มีช่องว่าง ลองโหลดใหม่' };
      note = { added: ptaWrite_(x, who) };
    } else if (b.action === 'rosterAutoDays' || b.action === 'rosterAutoFill') return ptfApi_(b, who, only); else if (b.action === 'rosterAutoSubUndo') return ptsUndo_(b.id, who, only); else if (b.action === 'rosterAutoUndo') note = ptaUndo_(b.id, who, only); else return { ok: false, error: 'ไม่รู้จักคำสั่ง' };
    c.remove(PTA_CK); c.remove(PTM_CK);
  }
  var o = ptaData_(b.fresh); if (only) { ['list', 'rec'].forEach(function (k) { o[k] = o[k].filter(function (y) { return y.br === only; }); }); o.only = only; }
  o.edit = edit ? 1 : 0; o.own = own ? 1 : 0; if (note) o.note = note; return o;
}
function ptaSwitch_(on) {
  var P = PropertiesService.getScriptProperties();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'ptAutoRun') ScriptApp.deleteTrigger(t); });
  if (!on) { P.deleteProperty('PTA_ON'); return; }
  ScriptApp.newTrigger('ptAutoRun').timeBased().everyMinutes(30).create(); P.setProperty('PTA_ON', Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd'));
}
/* trigger ทุก 30 นาที 07.00–21.00 เมื่อเปิดสวิตช์ */
function ptAutoRun() {
  var on = ptaOn_(), hh = +Utilities.formatDate(new Date(), 'Asia/Bangkok', 'H'); if (!on || hh < 7 || hh > 20) return;
  var L = ptaMake_().list.filter(function (x) { return x.start >= on && !x.undone && !x.hand && x.w.length; }), n = 0;
  try { if (ptsOn_()) ptsRun_(); } catch (e) { console.error('ptsRun ' + e); }   // ตัวสำรองแทนคนแอดมิทก่อน แล้วค่อยเติมช่องว่าง (PtSub.gs)
  L.forEach(function (x) { n += ptaWrite_(x, { sub: 'auto', name: 'ระบบ' }); });
  try { if (ptfOn_()) ptfRun_(); } catch (e) { console.error('ptfRun ' + e); }   // คืนคิวที่รอวันของ part-time (PtFill.gs)
  if (L.length) { var c = CacheService.getScriptCache(); c.remove(PTA_CK); c.remove(PTM_CK); console.log('ptAutoRun ' + L.length + ' คน ' + n + ' คิว'); }
}
/* ดูผลใน log ไม่เขียนอะไร */
/* อ่านอย่างเดียว: ลองบิลที่จ่ายตั้งแต่ 20 ธ.ค. 69 ว่าระบบจะลงอะไร (ไม่เขียนชีต) · ชุดที่สอง = สมมติว่ายังไม่มีคิวข้างหน้า */
function ptAutoPaidCheck() {
  PTA_PAY = '2026-12-20'; var t = Date.now(), X = ptaRead_(), R = X.R, P = ptaPaid_(X), ms = Date.now() - t; R.done = {}; R.again = {}; R.people = R.people || [];
  var go = function (L) { R.paid = L; return ptaCalc_(R, uwcId_).filter(function (x) { return x.kind === 'paid'; }).map(function (x) { return [x.br, x.start, x.m, x.need, x.w.length, x.short, x.why, x.w.slice(0, 4).map(function (w) { return w.d.slice(5) + ' ' + w.t + ' ' + w.p; }).join(',')]; }); };
  console.log(JSON.stringify({ ms: ms, paid: P.map(function (x) { return [x.br, x.start, x.min, x.left, x.sched, x.m]; }), now: go(P), ifEmpty: go(P.map(function (x) { var y = {}; Object.keys(x).forEach(function (k) { y[k] = x[k]; }); y.left = y.min; y.sched = 0; return y; })) }));
}
function ptAutoCheck() { var t = Date.now(), o = ptaMake_(); console.log(JSON.stringify({ ms: Date.now() - t, bad: o.bad, list: o.list.map(function (x) { return [x.br, x.id, x.kind, x.start, x.need, x.w.length, x.short, x.why, x.w.map(function (w) { return w.d.slice(5) + ' ' + w.t + ' ' + w.p; }).join(',')]; }) })); }
