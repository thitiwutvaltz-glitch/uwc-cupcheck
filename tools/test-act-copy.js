// node tools/test-act-copy.js  (หน้ากิจกรรมสันทนาการ: สำเนาในเครื่อง ไม่มีข้อมูลคนไข้)
const fs = require('fs'), path = require('path');
const s = fs.readFileSync(path.join(__dirname, '../app/index.html'), 'utf8');
const src = s.slice(s.indexOf('var ACT = {'), s.indexOf('function actBack()')) + s.match(/function actNext\(.*\n/)[0];
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad = 1; };
const tick = () => new Promise(r => setTimeout(r, 0));
const page = (store, now, opt = {}) => { const calls = [], doc = { hidden: !!opt.hidden, addEventListener: (n, f) => { doc.show = () => { doc.hidden = false; f(); }; } }, LS = { removeItem: k => { delete store[k]; } };
  const D = class extends Date { constructor(...a) { a.length ? super(...a) : super(now.t); } static now() { return now.t; } };
  const ids = ['setTimeout', 'location', 'localStorage', 'ls', 'sub', 'SUP', 'post', 'BRS', 'TABS', 'NA', 'brKeys', 'tokLeft', 'document', 'draw', 'bkTd', 'Date', 'THD', 'fmtD', 'window', 'history'];
  const api = new Function(...ids, 'var BR = "A", CAREV = "act";' + src + ';return {ACT, actD, actLoad, actPre, actOld, actGo: n => { ACT.from = actAdd(ACT.from, n); }, br: k => { BR = k; }}')(
    f => f(), { hostname: 'x' }, LS, (k, v) => v === undefined ? store[k] || null : void (store[k] = v), () => 'u', 'S',
    async (u, b) => { calls.push(b.br + b.mo); if (opt.fail && opt.fail-- > 0) throw new Error('x'); return { ok: true, br: opt.only || b.br, only: opt.only || '', mo: b.mo, plan: {} }; },
    { A: { th: 'a' }, B: { th: 'b' }, C: { th: 'c' } }, { roster: true }, {}, () => ['A', 'B', 'C'], () => opt.tok || 1e9, doc, () => {}, () => '2027-01-06', D, [], String, {}, {});
  return { ...api, calls, doc }; };
const run = async f => { f(); for (let i = 0; i < 30; i++) await tick(); };
(async () => {
  const st = {}, now = { t: Date.parse('2027-01-06T03:00:00Z') };
  let p = page(st, now); p.ACT.from = '2027-01-04';
  ok(!p.actD(), 'เครื่องใหม่: ยังไม่มีสำเนา');
  await run(() => p.actLoad()); ok(p.calls.join() === 'a2027-01,b2027-01,c2027-01,a2027-02', 'เปิดครั้งแรก เตรียมสาขาอื่นและเดือนหน้าครั้งเดียว: ' + p.calls);
  p.br('B'); ok(p.actD() && p.actD().br === 'b', 'เปลี่ยนสาขาขึ้นทันที');
  now.t += 3600e3; p = page(st, now); p.ACT.from = '2027-01-04'; p.br('C');
  ok(p.actD() && p.actOld(p.actD()), 'เปิดใหม่ขึ้นทันที แต่ยังส่งญาติไม่ได้จนกว่าจะเช็กแผนล่าสุด');
  await run(() => p.actLoad()); ok(!p.actOld(p.actD()) && p.calls.join() === 'c2027-01,c2027-02', 'อัปเดตแล้วส่งได้ และเตรียมเฉพาะที่ยังไม่มี');
  now.t += 15 * 864e5; p = page(st, now); p.ACT.from = '2027-01-04'; ok(!p.actD(), 'เกิน 14 วัน ไม่ใช้สำเนา');
  p = page({}, now); await run(() => p.actPre(1)); ok(p.calls.length === 1, 'จากหน้าแรก เตรียมแค่สาขานี้เดือนนี้');
  p = page({}, now, { tok: 1000 }); await run(() => p.actPre()); ok(!p.calls.length, 'LINE ใกล้หมดเวลา ไม่เตรียม (กันเด้งไปหน้าเข้าสู่ระบบ)');
  p = page({}, now, { fail: 99 }); await run(() => p.actPre()); ok(p.calls.length === 2 && !p.ACT.pb, 'โหลดไม่ได้ ลองใหม่ครั้งเดียวแล้วหยุด');
  p = page({}, now, { fail: 1 }); await run(() => p.actPre()); ok(Object.keys(p.ACT.c).length === 4, 'พลาดครั้งเดียว ลองใหม่แล้วครบ');
  p = page({}, now, { hidden: 1 }); await run(() => p.actPre()); ok(!p.calls.length, 'จอดับ ยังไม่เตรียม'); await run(() => p.doc.show()); ok(Object.keys(p.ACT.c).length === 4, 'กลับมาที่จอ เตรียมต่อจนครบ');
  const s2 = {}; p = page(s2, now); await run(() => p.actPre(1)); p = page(s2, now); await run(() => p.actLoad()); ok(Object.keys(p.ACT.c).length === 4, 'เปิดซ้ำใน 1 นาที ยังเตรียมส่วนที่ขาด');
  p = page({}, now, { only: 'a' }); p.ACT.from = '2027-01-04'; await run(() => p.actLoad()); ok(!/b2|c2/.test(p.calls.join()), 'บัญชีสาขาเดียว ไม่ขอสาขาอื่น');
  process.exit(bad);
})();
