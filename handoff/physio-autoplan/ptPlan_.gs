
/* 🪄 จัดตารางเดือนหน้าอัตโนมัติ (22/12/2569, Note "เริ่มทำบนเทสเลย" · ร่างดูได้ ยังไม่ลงตารางจนกว่า Note ตกลง → PT_PLAN_APPLY)
   กติกาจาก Note 22/12: full-time 14 ช่อง/วัน 09.00–17.00 · ศูนย์เปิด จ.–ส. full-time วนขึ้นเสาร์สัปดาห์ละ 1 คนแล้วหยุดแทน 1 วัน
   คนไข้ 20 นาที 12 ครั้งต่อรอบบิล (วันตัดรอบจาก กายภาพ_รอบบิล) · ปิดรอบเก่าก่อน แล้วเริ่มรอบใหม่ · แพ็กเกจรายเดือน (บิล apartmentery) = 24 ครั้ง
   Extra: ทำตามรูปแบบเดือนก่อน หยุดเมื่อคอร์สหมด (นาทีคงเหลือจาก ptCourse_) · คนไข้ Extra ประจำทุกเดือน ทำตามเดือนก่อน
   กิจกรรมกลุ่ม 10.30–11.30 ใช้ 2 คน · คงนักกายภาพและเวลาเดิม ไม่ได้ให้ full-time คนอื่นก่อน แล้วค่อย part-time · วันลา/วันหยุดที่ลงไว้แล้ว (Mukan/รัด) ใช้ตามนั้น */
var PT_PLAN_APPLY = false;
var PT_PLAN_SL = ['09.00', '09.30', '10.00', '10.30', '11.00', '11.30', '13.00', '13.30', '14.00', '14.30', '15.00', '15.30', '16.00', '16.30'];
function ptPlan_(b) {
  var br = rosBr_(b.br || 'พระราม 3'), ym = rosYm_(b.ym), Y = +ym.slice(0, 4), MO = +ym.slice(5, 7), SL = PT_PLAN_SL;
  var pd = new Date(Date.UTC(Y, MO - 2, 1)), pm = Utilities.formatDate(pd, 'UTC', 'yyyy-MM'), nd = new Date(Date.UTC(Y, MO, 0)).getUTCDate();
  var pad = function (n) { return (n < 10 ? '0' : '') + n; }, ds = function (d) { return ym + '-' + pad(d); }, wd = function (s) { return (new Date(s + 'T00:00:00Z').getUTCDay() + 6) % 7; };
  var D = ptRows_(), all = D.rows.filter(function (x) { return x.r[2] === br; }).map(function (x) { return x.r; });
  var prev = all.filter(function (r) { return r[1].slice(0, 7) === pm; }), cur = all.filter(function (r) { return r[1].slice(0, 7) === ym; });
  var st = ptStaff_(br), FT = Object.keys(st).filter(function (n) { return st[n] === 'f'; }), PP = Object.keys(st).filter(function (n) { return st[n] === 'p'; });
  var used = {}; prev.forEach(function (r) { if (r[8] === 'คิว') used[r[4]] = (used[r[4]] || 0) + 1; });
  FT = FT.filter(function (n) { return used[n]; }); PP = PP.filter(function (n) { return used[n]; });
  var warn = []; if (!FT.length) return { ok: false, error: 'ยังไม่มีตารางเดือน ' + pm + ' ของ ' + br + ' ให้ใช้เป็นต้นแบบ' };
  var days = []; for (var d = 1; d <= nd; d++) if (wd(ds(d)) < 6) days.push(ds(d));
  var leave = {}, grid = {}, items = [], seq = 0;
  cur.forEach(function (r) { if (r[8] === 'ลา') (leave[r[1]] = leave[r[1]] || {})[r[4]] = r[5]; });
  var put = function (d, p, t, it, n) { var i = SL.indexOf(t); for (var k = 0; k < n; k++) (grid[d] = grid[d] || {})[p + '|' + SL[i + k]] = 1; it.d = d; it.p = p; it.t = t; it.id = 'draft' + (++seq); items.push(it); };
  var free = function (d, p, t, n) { var i = SL.indexOf(t); if (i < 0) return false; for (var k = 0; k < n; k++) { if (i + k >= SL.length || (k && SL[i + k] === '13.00') || (grid[d] && grid[d][p + '|' + SL[i + k]])) return false; } return true; };
  // คิวที่ลงไว้แล้วในเดือนเป้าหมาย = ล็อกไว้
  var fixedN = 0; cur.forEach(function (r) { if ((r[8] === 'คิว' || r[8] === 'กลุ่ม') && SL.indexOf(r[3]) >= 0) { var m = +r[7] || 20, n = m >= 60 || r[8] === 'กลุ่ม' ? 2 : 1, i = SL.indexOf(r[3]); for (var k = 0; k < n && i + k < SL.length; k++) (grid[r[1]] = grid[r[1]] || {})[r[4] + '|' + SL[i + k]] = 1; fixedN++; } });
  // เสาร์: full-time วนขึ้นสัปดาห์ละ 1 คน แล้วหยุดแทน 1 วันในสัปดาห์นั้น (ถ้ายังไม่ได้ลงวันหยุดไว้)
  var sat = {}, wkOf = function (s) { var t = new Date(s + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() - wd(s)); return Utilities.formatDate(t, 'UTC', 'yyyy-MM-dd'); }, wi = 0, newLeave = [];
  days.filter(function (s) { return wd(s) === 5; }).forEach(function (s) {
    var who = null; for (var k = 0; k < FT.length && !who; k++) { var c = FT[(wi + k) % FT.length]; if (!(leave[s] || {})[c]) who = c; }
    wi++; if (!who) { warn.push('เสาร์ ' + s.slice(8) + ' ไม่มี full-time ว่าง'); return; }
    sat[s] = who; var w0 = wkOf(s), wk = days.filter(function (x) { return wkOf(x) === w0 && wd(x) < 5; });
    if (wk.some(function (x) { return (leave[x] || {})[who]; })) return;
    var off = wk[(wi - 1) % Math.max(1, wk.length)]; if (!off) return;
    (leave[off] = leave[off] || {})[who] = 'วันหยุด'; newLeave.push({ id: 'draft' + (++seq), d: off, t: '', p: who, n: 'วันหยุด', k: 'PT', e: false, m: 0, s: 'ลา', x: '', why: 'หยุดแทนเสาร์ ' + +s.slice(8) });
  });
  var avail = function (s) { var L = leave[s] || {}, f = FT.filter(function (p) { return !L[p] && (wd(s) < 5 || sat[s] === p); }), q = PP.filter(function (p) { return !L[p] && wd(s) < 5; }); return f.concat(q); };
  // กิจกรรมกลุ่ม 10.30–11.30 สองคน (ถ้าวันนั้นยังไม่มี)
  days.forEach(function (s, i) { var A = avail(s).filter(function (p) { return FT.indexOf(p) >= 0; }); if (cur.some(function (r) { return r[1] === s && r[8] === 'กลุ่ม'; })) return; var g = A.slice(i % Math.max(1, A.length)).concat(A).slice(0, 2); g.forEach(function (p) { if (free(s, p, '10.30', 2)) put(s, p, '10.30', { n: 'กิจกรรมกลุ่ม', s: 'กลุ่ม', m: 60, k: 'PT', e: false, x: '' }, 2); }); });
  var place = function (s, pp, pt, it, n) {
    var A = avail(s), order = (A.indexOf(pp) >= 0 ? [pp] : []).concat(A.filter(function (p) { return p !== pp; }));
    var pi = SL.indexOf(pt), times = SL.slice().sort(function (a, c) { return Math.abs(SL.indexOf(a) - pi) - Math.abs(SL.indexOf(c) - pi); });
    for (var a = 0; a < order.length; a++) for (var t = 0; t < times.length; t++) if (free(s, order[a], times[t], n)) {
      if (order[a] !== pp) it.why = (leave[s] || {})[pp] ? pp + ' ' + leave[s][pp] : A.indexOf(pp) < 0 ? pp + ' ไม่ได้ขึ้นวันนี้' : pp + ' เต็ม'; else if (times[t] !== pt) it.why = 'เวลาเดิม ' + pt;
      put(s, order[a], times[t], it, n); return true; }
    return false;
  };
  // โปรไฟล์คนไข้จากเดือนก่อน
  var P = {}; prev.forEach(function (r) { if (r[8] !== 'คิว' || !r[5]) return; var p = P[r[5]] = P[r[5]] || { ph: {}, t: {}, w: {}, n: 0, ex: {} }, m = +r[7] || 20;
    if (m > 20 || /Extra/i.test(r[6])) { var k = m + '|' + r[3] + '|' + r[4] + '|' + wd(r[1]); p.ex[k] = (p.ex[k] || 0) + 1; return; }
    p.ph[r[4]] = (p.ph[r[4]] || 0) + 1; if (r[3]) p.t[r[3]] = (p.t[r[3]] || 0) + 1; p.w[wd(r[1])] = (p.w[wd(r[1])] || 0) + 1; p.n++; });
  var top = function (o) { var b = '', v = -1; Object.keys(o).forEach(function (k) { if (o[k] > v) { v = o[k]; b = k; } }); return b; };
  var C = ptCourse_(br, D.rows, null), CK = {}; Object.keys(C).forEach(function (k) { CK[k] = C[k]; });
  var apt = []; try { var sh = rosSs_().getSheetByName(PT_APT); if (sh) apt = sh.getDataRange().getDisplayValues().slice(1).filter(function (r) { return r[1] === br && r[8] === 'แพ็กเกจรายเดือน'; }); } catch (e) {}
  var R = ptRounds_(br), cutOf = function (n) { var nm = ptNm2_(n), h = R.filter(function (r) { return ptSame_(nm, ptNm2_(r[0] + ' ' + r[1])); }); return h.length === 1 ? h[0][2] : 0; };
  var pkg = function (n) { var nm = ptNm2_(n); return apt.some(function (r) { return ptSame_(nm, ptNm2_(r[2])); }); };
  // Extra: ตามรูปแบบเดือนก่อน หยุดเมื่อคอร์สหมด
  var exOut = {};
  Object.keys(P).forEach(function (n) {
    var p = P[n]; if (!Object.keys(p.ex).length) return; var c = CK[ptNk_(n)], left = c ? c.left - (c.sched || 0) : null, cnt = 0, stop = '';
    Object.keys(p.ex).forEach(function (k) { var a = k.split('|'), m = +a[0], t = a[1], ph = a[2], w = +a[3];
      days.forEach(function (s) { if (wd(s) !== w || stop) return; if (left !== null && left < m) { stop = s; return; }
        if (cur.some(function (r) { return r[1] === s && r[5] === n && (+r[7] > 20 || /Extra/i.test(r[6])); })) return;
        if (place(s, ph, t || '09.00', { n: n, s: 'คิว', m: m, k: 'PT Extra', e: true, x: '' }, m >= 60 ? 2 : 1)) { cnt++; if (left !== null) left -= m; } }); });
    exOut[n] = { n: cnt, left: left, stop: stop, course: !!c };
  });
  // Standard: 12 ต่อรอบบิล
  var load = [0, 0, 0, 0, 0, 0], CAP = [50, 50, 50, 50, 50, 13], PATS = [[0, 2, 4], [1, 3, 5], [1, 3, 4], [0, 2, 5], [0, 3, 5], [1, 3, 0], [0, 2, 3], [1, 4, 5]];
  var out = {}, names = Object.keys(P).filter(function (n) { return P[n].n > 0; }).sort(function (a, c) { return P[c].n - P[a].n; });
  var J1 = ds(1), JN = ds(nd);
  names.forEach(function (n) {
    var p = P[n], tg0 = pkg(n) ? 24 : 12, ph = top(p.ph), t = top(p.t) || '13.00', pat;
    if (tg0 >= 24) pat = [0, 1, 2, 3, 4, 5];
    else { var best = null, bs = 1e9; PATS.forEach(function (pt) { var sc = 0; pt.forEach(function (w) { sc += (load[w] + 1) / CAP[w] - 0.15 * (p.w[w] || 0) / Math.max(1, p.n); }); if (sc < bs) { bs = sc; best = pt; } }); pat = best; pat.forEach(function (w) { load[w]++; }); }
    var c = cutOf(n), W = [];
    if (!c || c === 1 || tg0 >= 24) W.push({ a: J1, b: JN, tg: tg0, lab: c === 1 ? 'รอบ 1 ' + ym : 'ทั้งเดือน' });
    else {
      var cs = ds(Math.min(c, nd)), pcs = pm + '-' + pad(Math.min(c, new Date(Date.UTC(Y, MO - 1, 0)).getUTCDate()));
      var done = prev.filter(function (r) { return r[5] === n && r[8] === 'คิว' && r[9] !== 'งด' && +r[7] <= 20 && !/Extra/i.test(r[6]) && r[1] >= pcs; }).length;
      var bEnd = new Date(Date.UTC(Y, MO, Math.min(c, 28))), len = Math.round((bEnd - new Date(cs + 'T00:00:00Z')) / 864e5);
      W.push({ a: J1, b: ds(Math.min(c, nd) - 1), tg: Math.max(0, tg0 - done), lab: 'ปิดรอบ ' + c + ' ' + pm.slice(5) });
      W.push({ a: cs, b: JN, tg: Math.round(tg0 * (nd - Math.min(c, nd) + 1) / len), lab: 'รอบใหม่ ' + c });
    }
    W.forEach(function (w) { var got = 0, cand = days.filter(function (s) { return s >= w.a && s <= w.b && pat.indexOf(wd(s)) >= 0; });
      if (w.tg <= 0) cand = []; else if (cand.length > w.tg) { var stp = cand.length / w.tg, pick = []; for (var i = 0; i < w.tg; i++) pick.push(cand[Math.floor(i * stp)]); cand = pick; }
      cand.forEach(function (s) { if (got < w.tg && place(s, ph, t, { n: n, s: 'คิว', m: 20, k: 'PT', e: false, x: '' }, 1)) got++; });
      if (got < w.tg) days.forEach(function (s) { if (got >= w.tg || s < w.a || s > w.b || pat.indexOf(wd(s)) >= 0) return; if (items.some(function (x) { return x.n === n && x.d === s; })) return; if (place(s, ph, t, { n: n, s: 'คิว', m: 20, k: 'PT', e: false, x: '', why: 'ชดเชยให้ครบรอบ' }, 1)) got++; });
      w.got = got; });
    out[n] = { ph: ph, t: t, cut: c, pkg: tg0 >= 24, win: W, prev: p.n };
  });
  // สำรองใต้ตาราง: คนละ ~4 เคสต่อวัน จากคนไข้ของนักกายภาพคนนั้นที่วันนั้นไม่มีคิว
  days.forEach(function (s) { var today = {}; items.forEach(function (x) { if (x.d === s) today[x.n] = 1; });
    avail(s).filter(function (p) { return FT.indexOf(p) >= 0; }).forEach(function (p) { var c = names.filter(function (n) { return !today[n] && out[n].ph === p; }).slice(0, 4);
      c.forEach(function (n) { today[n] = 1; items.push({ id: 'draft' + (++seq), d: s, t: '', p: p, n: n, k: 'PT', e: false, m: 20, s: 'สำรอง', x: '' }); }); }); });
  items = items.concat(newLeave).map(function (x) { x.draft = 1; return x; });
  var stdIt = items.filter(function (x) { return x.s === 'คิว' && !x.e; }), keep = stdIt.filter(function (x) { return out[x.n] && x.p === out[x.n].ph; }).length;
  var short = Object.keys(out).filter(function (n) { return out[n].win.some(function (w) { return w.got < w.tg; }); });
  return { ok: true, br: br, ym: ym, from: pm, list: items, pats: out, extra: exOut, sat: sat, staff: { ft: FT, pt: PP }, fixed: fixedN, warn: warn,
    stats: { pats: names.length, full: names.length - short.length, miss: short.reduce(function (a, n) { return a + out[n].win.reduce(function (b, w) { return b + Math.max(0, w.tg - w.got); }, 0); }, 0),
      keep: stdIt.length ? Math.round(keep / stdIt.length * 100) : 0, q: items.filter(function (x) { return x.s === 'คิว'; }).length }, canApply: PT_PLAN_APPLY };
}
