/* 1/1/2570 (Note): ทำไม่ตรงโปรแกรมที่วางไว้ → ช่องในตารางกายภาพขึ้นกรอบแดง + ≠ ให้คนตรวจเห็นทันที
   จับคู่คิวกับบันทึกกายภาพของคนไข้คนเดียวกัน วันเดียวกัน · อ่านอย่างเดียว ไม่เขียนชีต
   S = คิว [{t, nm, k, f}] (f ว่าง = ประเมิน รับทุกรูปแบบ) · L = บันทึก [{nm, k, f}]
   ผล: s.l = บันทึกที่คู่กัน, s.ok = ตรง · l.u = ใช้แล้ว */
/* ชื่อฟังก์ชันต้องไม่ซ้ำกับไฟล์อื่น: Apps Script ใช้ชื่อร่วมกันทั้งโปรเจกต์ · เดิมชื่อ ptMin_ ไปทับตัวแปลงเวลาของ Roster.gs ทำให้ทุกเวลาเท่ากับ 0 */
function ptExMin_(f) { var m = String(f || '').match(/Extra\s*\((\d+)/i); return m ? +m[1] : 0; }
function ptMatch_(S, L) {
  S.sort(function (a, b) { return a.t < b.t ? -1 : a.t > b.t ? 1 : 0; });
  var skip = function (l) { return l.f === 'ไม่ได้ทำ'; };
  var pass = function (ok, test) { S.forEach(function (s) { if (s.l) return; for (var i = 0; i < L.length; i++) { var l = L[i]; if (l.u || !ptSame_(s.nm, l.nm) || !test(s, l)) continue; l.u = 1; s.l = l; s.ok = ok; return; } }); };
  pass(1, function (s, l) { return !skip(l) && l.k === s.k && (!s.f || l.f === s.f); });
  /* Extra รวมนาทีเท่ากัน = ตรง: วาง 30 + 30 บันทึก 60 ครั้งเดียว หรือวาง 60 บันทึก 30 สองครั้ง */
  L.forEach(function (l) {
    var m = l.u ? 0 : ptExMin_(l.f), sum = 0, P = []; if (!m) return;
    S.forEach(function (s) { var q = ptExMin_(s.f); if (!s.l && q && s.k === l.k && sum + q <= m && ptSame_(s.nm, l.nm)) { sum += q; P.push(s); } });
    if (P.length > 1 && sum === m) { l.u = 1; P.forEach(function (s) { s.l = l; s.ok = 1; }); }
  });
  S.forEach(function (s) {
    var m = s.l ? 0 : ptExMin_(s.f), sum = 0, P = []; if (!m) return;
    L.forEach(function (l) { var q = ptExMin_(l.f); if (!l.u && q && s.k === l.k && sum + q <= m && ptSame_(s.nm, l.nm)) { sum += q; P.push(l); } });
    if (P.length > 1 && sum === m) { s.l = P[0]; s.ok = 1; P.forEach(function (l) { l.u = 1; }); }
  });
  /* ที่เหลือ = ไม่ตรง · จับคู่ที่ใกล้ที่สุดก่อน (Extra ต่างนาที, แล้วต่างชนิด) */
  pass(0, function (s, l) { return !skip(l) && l.k === s.k && !!ptExMin_(l.f) === !!ptExMin_(s.f); });
  pass(0, function (s, l) { return !skip(l) && l.f === s.f; });
  pass(0, function (s, l) { return !skip(l); });
  pass(1, function (s, l) { return skip(l); });
}
/* คิวของเดือนที่บันทึกไม่ตรง → { w: { id: [ชนิด, รูปแบบ] ที่บันทึกจริง }, g: { วัน|ชื่อ: [[id, มีบันทึกคู่กัน]] } } */
function ptMis_(br, ym, rows) {
  var sch = {}, any = false, out = { w: {}, g: {} };
  rows.forEach(function (x) {
    var r = x.r; if (r[2] !== br || r[1].slice(0, 7) !== ym || !r[5] || r[9] === 'งด') return;
    var o = ptObj_(r); if (o.s !== 'คิว' && o.s !== 'สำรอง') return;
    any = true; (sch[o.d] = sch[o.d] || []).push({ id: o.id, t: o.s === 'สำรอง' ? '99' : o.t, sb: o.s === 'สำรอง', nm: ptNm2_(o.n), k: o.k, f: ptFmt_(o, r[6]), g: o.x ? '' : o.d + '|' + o.n });
  });
  if (!any) return out;
  var G = ptLogCols_(), logs = {};
  if (!G.K) G.K = G.A.length ? SpreadsheetApp.openById(PT_USERS_ID).getSheetByName(PT_LOG_T).getRange(2, 18, G.A.length, 1).getDisplayValues() : [];
  G.A.forEach(function (a, i) {
    var m = String(a[0]).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (!m || ptLb_(a[2]) !== br) return;
    var d = m[3] + '-' + ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2); if (!sch[d]) return;
    (logs[d] = logs[d] || []).push({ nm: ptNm2_(a[1]), k: String((G.K[i] || [])[0] || '').trim() || 'PT', f: String(G.F[i][0]).trim() || 'Standard' });
  });
  Object.keys(logs).forEach(function (d) {
    /* คิวที่มีเวลาก่อน แล้วค่อยสำรอง: คนที่มีทั้งสองแบบ บันทึกที่เหลือเท่านั้นถึงจะเป็นของสำรอง */
    var Q = sch[d].filter(function (s) { return !s.sb; }), B = sch[d].filter(function (s) { return s.sb; });
    ptMatch_(Q, logs[d]); if (B.length) ptMatch_(B, logs[d]);
    Q.concat(B).forEach(function (s) { if (s.l && !s.ok) out.w[s.id] = [s.l.k, s.l.f]; if (s.g) (out.g[s.g] = out.g[s.g] || []).push([s.id, !!s.l && s.l.f !== 'ไม่ได้ทำ']); });
  });
  return out;
}
/* คนเดียวกันมีหลายคิวในวันเดียว: เดิม ✓ ให้คิวแรกเสมอ → ย้าย ✓ ไปคิวที่บันทึกนั้นคู่กันจริง (จำนวน ✓ ไม่ลดลง) · คืนสำเนา ไม่แก้ ld เดิม */
function ptDoneFix_(ld, g) {
  var o = {}; Object.keys(ld).forEach(function (k) { o[k] = ld[k]; });
  Object.keys(g).forEach(function (k) {
    var L = g[k], a = 0, b = 0; if (L.length < 2) return;
    L.forEach(function (x) { if (ld[x[0]]) a++; if (x[1]) b++; }); if (!a || b < a) return;
    L.forEach(function (x) { if (x[1]) { o[x[0]] = 1; delete o['nd:' + x[0]]; } else delete o[x[0]]; });
  });
  return o;
}
