/* node tools/test-ptsub.js · ชื่อทั้งหมดสมมติ */
const fs = require('fs'), vm = require('vm'), A = require('assert'), src = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
const c = vm.createContext({ console }), R0 = src('supply-api-Roster.gs');
['PT_PFX_RE', 'ptNm2_', 'ptSrt_', 'ptSame_', 'ptMin_', 'ptDur_', 'ptNk_', 'ptT_'].forEach(n => vm.runInContext(R0.split('\n').find(x => x.startsWith('function ' + n + '(') || x.startsWith('var ' + n + ' =')), c));
['PtMissing', 'PtAuto', 'PtSub'].forEach(f => vm.runInContext(src('supply-api-' + f + '.gs'), c));
const B = 'ศรีนครินทร์', T = '2027-01-05', N1 = '2027-01-06', add = c.ptaAdd_; let N = 0;
const p = (id, n, o) => Object.assign({ br: B, id, n, room: 'A1', adm: '2026-01-10', out: '' }, o), q = (d, t, n, o) => Object.assign({ id: 'x' + ++N, d, br: B, t, p: 'หนึ่ง', n, k: 'PT', m: 20, s: 'คิว', x: '', tag: '' }, o);
const staff = [{ p: 'หนึ่ง', t: 'p' }, { p: 'สอง', t: 'p' }, { p: 'บำบัด', t: 'p', ot: 1 }].map(x => Object.assign({ rank: 0, days: [], start: '', end: '', ot: 0 }, x));
/* รอบบิล 10 ธ.ค.–9 ม.ค. · done(n, k, last) = ทำแล้ว k ครั้งในรอบ ครั้งล่าสุดวันที่ last */
const done = (n, k, last) => Array.from({ length: k }, (_, i) => [i ? add('2026-12-10', i) : last, B, n, 1, 0, 0]);
const out = (n, t) => ({ adm: { [B]: [[n, t.slice(0, 10), '', 'รพ.']] }, outAt: { [B + '|' + n]: t } });
const base = o => Object.assign({ today: T, now: T + ' 14:00', log: [], adm: {}, skip: [], staff: { [B]: staff }, rules: {}, rounds: {}, rows: [] }, o), run = o => c.ptsCalc_(base(o), () => '');
const X = p('U1', 'คุณมาลี ทดลอง'), a = q(N1, '10.00', 'มาลี'), OUT = out('คุณมาลี ทดลอง', '2027-01-05 09:00');
const S2 = p('U2', 'คุณสมใจ ก'), S3 = p('U3', 'คุณวิชัย ข'), r2 = q(N1, '', 'สมใจ', { s: 'สำรอง' }), r3 = q(N1, '', 'วิชัย', { s: 'สำรอง' });
const L = done('สมใจ', 11, '2027-01-03').concat(done('วิชัย', 11, '2027-01-02')), P = [X, S2, S3];
/* ขาดเท่ากัน: คนที่เว้นนานกว่าได้ก่อน ใช้แถวสำรองเดิมของเขา */
let r = run({ people: P, rows: [a, r2, r3], log: L, ...OUT }); A.equal(r.w.map(x => [x.a, x.n, x.u, x.mv].join()).join(), [a.id, 'วิชัย', r3.id, ''].join());
/* ออกไม่ถึง 3 ชม. · กลับแล้ว · ย้อนแล้ว · มะรืน · เวลาที่ผ่านไปแล้ว = ไม่แทน */
A.equal(run({ people: P, rows: [a, r2], log: L, ...out('คุณมาลี ทดลอง', '2027-01-05 11:30') }).w.length, 0);
A.equal(run({ people: P, rows: [a, r2], log: L, adm: { [B]: [['คุณมาลี ทดลอง', '2027-01-03', '2027-01-05', '']] } }).w.length, 0);
A.equal(run({ people: P, rows: [a, r2], log: L, ...OUT, off: { [a.id]: 1 } }).w.length, 0);
const late = [q('2027-01-07', '10.00', 'มาลี'), q(T, '14.30', 'มาลี'), q(T, '11.00', 'มาลี')]; A.equal(run({ people: P, rows: late.concat(r2), log: L, ...OUT }).w.length, 0);
A.equal(run({ people: P, rows: [q(T, '15.00', 'มาลี'), q('2027-01-20', '09.00', 'สมใจ')], log: L, ...OUT }).w.length, 1, 'วันนี้ที่ยังไม่ถึงเวลา');
/* ไม่ได้ทำเกิน 7 วัน มาก่อนทุกคน แม้ไม่มีแถวสำรอง */
const S4 = p('U4', 'คุณอารี ค'); r = run({ people: P.concat(S4), rows: [a, r2, r3, q('2027-01-09', '09.00', 'อารี')], log: L.concat(done('อารี', 5, '2026-12-27')), ...OUT }); A.equal(r.w[0].n + r.w[0].u, 'อารี');
/* ทุกคนครบ 12: ขยับคิววันหลังในรอบเดียวกันมา ยอดไม่เกิน · ไม่มีให้ขยับ = ไม่มีคนแทน */
const q8 = q('2027-01-08', '09.00', 'สมใจ'); r = run({ people: [X, S2], rows: [a, r2, q8], log: done('สมใจ', 11, '2027-01-03'), ...OUT }); A.equal([r.w[0].n, r.w[0].mv].join(), 'สมใจ,' + q8.id);
r = run({ people: [X, S2], rows: [a, r2], log: done('สมใจ', 12, '2027-01-03'), ...OUT }); A.equal(r.w.length + ',' + r.none.length, '0,1');
/* Extra ไม่นับใน 12 */
A.equal(run({ people: [X, S2], rows: [a, r2], log: done('สมใจ', 12, '2027-01-03').map(x => x.slice(0, 5).concat(1)), ...OUT }).w.length, 1);
/* ไม่เอา: มีคิววันนั้นแล้ว · อยู่ รพ. · ไม่ต้องทำ · กฎนักกายภาพคนอื่น · วันที่ไม่ทำ · จองไว้ · เพิ่งกลับวันนั้น · ไม่เคยอยู่ในตาราง */
const no = (o, x) => run(Object.assign({ people: [X, Object.assign({}, S2, x)], rows: [a, r2], log: done('สมใจ', 5, '2027-01-02'), ...OUT }, o)).w.length; A.equal(no({}), 1);
A.equal(no({ rows: [a, r2, q(N1, '15.00', 'สมใจ')] }) + no({ adm: { [B]: OUT.adm[B].concat([['คุณสมใจ ก', '2027-01-04', '', '']]) } }) + no({ skip: [{ br: B, id: 'U2', until: '2027-02-01' }] }) + no({ rules: { [B]: [{ n: 'สมใจ', p: 'สอง', off: [], t: '' }] } }) + no({ rules: { [B]: [{ n: 'สมใจ', p: '', off: [2], t: '' }] } }) + no({}, { adm: '2027-01-09' }) + no({ rows: [a] }), 0);
A.equal(no({ rules: { [B]: [{ n: 'สมใจ', p: 'สอง,หนึ่ง', off: [1], t: '' }] } }), 1);
/* กลับบ้านชั่วคราวยังไม่กลับ = ไม่แทน ไม่ขึ้นด่วน · มีบันทึกทำหลังวันออก = กลับมาแล้ว */
const HM = d => ({ home: { [B]: [['คุณสมใจ ก', d]] } }); A.equal(no(HM('2027-01-03')), 0); A.equal(no(HM('2027-01-01')), 1);
const ug = o => c.ptsFlags_(base(Object.assign({ people: [S2], rows: [q(N1, '09.00', 'สมใจ')], log: done('สมใจ', 3, '2026-12-20') }, o)), [], () => '').urg[B].length; A.equal([ug({}), ug(HM('2026-12-26'))].join(), '1,0');
vm.runInContext("function ptOutAt_(v){return String(v||'')}", c);
A.equal(JSON.stringify(c.ptsHome_({ [B]: [['คุณ ก', '🏠 กลับบ้านชั่วคราว', '', '2026-12-26 11:00', ''], ['คุณ ข', '👨‍👩‍👧 ออกไปกับญาติ', '', '2026-12-26 11:00', ''], ['คุณ ข', '👨‍👩‍👧 ออกไปกับญาติ', '', '2026-12-26 11:05', '2026-12-26 15:00'], ['คุณ ค', '🏥 ไป รพ. / แอดมิท', '', '2026-12-26 11:00', ''], ['คุณ ง', '🏠 กลับบ้านชั่วคราว', '', '2026-12-26 11:00', '2026-12-27 09:00']] })), JSON.stringify({ [B]: [['คุณ ก', '2026-12-26']] }));
/* ปฏิเสธบ่อย = เลือกคนอื่นก่อน · 2 ช่องวันเดียวกันใช้คนละคน · กิจกรรมบำบัดไม่แทน */
r = run({ people: P, rows: [a, r2, r3], log: L.concat([['2027-01-04', B, 'วิชัย', 0, 1, 0]]), ...OUT }); A.equal(r.w[0].n, 'สมใจ');
r = run({ people: P, rows: [a, q(N1, '14.00', 'มาลี', { m: 30 }), r2, r3], log: L, ...OUT }); A.equal(r.w.map(x => x.n).sort().join(), 'วิชัย,สมใจ');
A.equal(run({ people: P, rows: [q(N1, '10.00', 'มาลี', { p: 'บำบัด' }), r2], log: L, ...OUT }).none.length, 1);
/* ป้าย */
const F = c.ptsFlags_(base({ people: [p('U6', 'คุณใหม่ ก', { adm: '2026-12-30' }), p('U7', 'คุณเก่า ข', { adm: '2026-12-29' }), p('U8', 'คุณนาน ค'), X, p('U9', 'คุณงด ง')], log: [['2026-12-29', B, 'เก่า', 1, 0, 0], ['2026-12-27', B, 'นาน', 1, 0, 0], ['2026-12-20', B, 'งด', 1, 0, 0]], skip: [{ br: B, id: 'U9', until: '2027-02-01' }],
  rows: [q(N1, '09.00', 'ใหม่'), q(N1, '09.30', 'เก่า'), q('2027-01-08', '10.00', 'นาน'), q(N1, '11.00', 'งด'), a, q(N1, '13.00', 'สมใจ', { id: 'rp', tag: 'แทน มาลี (0000abcd)' }), q(N1, '13.30', 'วิชัย', { id: 'rq', tag: 'แทน มาลี (แอดมิท 1 ม.ค.)' })], ...OUT }), [], () => '');
A.equal(JSON.stringify(F.nm[B]), JSON.stringify({ ใหม่: { w: 1 }, นาน: { u: 9, nx: '2027-01-08' } })); A.equal(F.urg[B].length, 1); A.equal(JSON.stringify(F.rep), JSON.stringify({ rp: { n: 'มาลี', h: '0000abcd' }, rq: { n: 'มาลี', h: '' } }));
/* เขียน / ย้อน กับชีตจำลอง */
const mk = rows => { const S = { v: rows, getLastRow: () => S.v.length, getMaxRows: () => 9999, insertRowsAfter() {}, setFrozenRows() {}, deleteRow: i => S.v.splice(i - 1, 1), getDataRange: () => ({ getDisplayValues: () => S.v.map(r => r.slice()) }),
  getRange: (r, k) => typeof r === 'string' ? { setNumberFormat() {} } : { setNumberFormat() { return this; }, setValue(x) { S.v[r - 1][k - 1] = x; }, setValues(a) { a.forEach((l, i) => { S.v[r - 1 + i] = l.slice(); }); } } }; return S; };
const H = Array(13).fill('h'), row = (id, d, t, n, s, tag) => [id, d, B, t, 'หนึ่ง', n, 'PT', '20', s, '', tag || '', 'w', 'x'], TB = { 'กายภาพ': mk([H, row('a', N1, '10.00', 'มาลี', 'คิว', 'ออโต้ 11'), row('u', N1, '', 'สมใจ', 'สำรอง'), row('m', '2027-01-08', '09.00', 'สมใจ', 'คิว')]) }; let ck = 0;
Object.assign(c, { rosSs_: () => ({ getSheetByName: n => TB[n] || null, insertSheet: n => (TB[n] = mk([])) }), LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) }, SpreadsheetApp: { flush() {} }, CacheService: { getScriptCache: () => ({ remove() {} }) }, rosLog_() {}, PT_H: H, ptRoom_() {},
  ptRows_: () => ({ sh: TB['กายภาพ'], rows: TB['กายภาพ'].v.slice(1).map((r, i) => ({ row: i + 2, r })) }), Utilities: { getUuid: () => ('0000000' + (++N)).slice(-8), formatDate: () => T + ' 10:' + ('0' + ++ck).slice(-2) } });
const before = JSON.stringify(TB['กายภาพ'].v), C = { br: B, d: N1, t: '10.00', p: 'หนึ่ง', a: 'a', an: 'มาลี', n: 'สมใจ', u: 'u', mv: 'm' }, G = k => TB['กายภาพ'].v.find(r => r[0] === k);
A.equal(c.ptsWrite_(C), 1); A.equal([G('a')[8], G('a')[3], G('a')[10], G('u')[8], G('u')[3], G('m')[8]].join(), 'สำรอง,,ออโต้ 11,คิว,10.00,สำรอง'); A.ok(/^แทน มาลี \([0-9a-f]{8}\)$/.test(G('u')[10])); A.equal(c.ptsWrite_(C), 0, 'ไม่ซ้ำ');
let h = c.ptsHist_()[0]; A.throws(() => c.ptsUndo_(h.id, {}, 'พระราม 3')); c.ptsUndo_(h.id, { name: 'ก' }, ''); A.equal(JSON.stringify(TB['กายภาพ'].v), before); A.equal(c.ptsHist_()[0].st, 'ย้อนแล้ว'); A.throws(() => c.ptsUndo_(h.id, {}, ''));
G('u')[3] = ''; TB['กายภาพ'].v.splice(2, 1); A.equal(c.ptsWrite_(Object.assign({}, C, { u: '', mv: '' })), 1); A.equal(TB['กายภาพ'].v.length, 4); h = c.ptsHist_()[1]; G(h.u)[9] = 'ทำแล้ว'; A.throws(() => c.ptsUndo_(h.id, {}, '')); G(h.u)[9] = ''; c.ptsUndo_(h.id, {}, ''); A.equal(TB['กายภาพ'].v.length, 3);
console.log('ผ่านทั้งหมด');
