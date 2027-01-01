/* node tools/test-ptfill.js · ชื่อทั้งหมดสมมติ */
const fs = require('fs'), vm = require('vm'), A = require('assert'), src = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
const c = vm.createContext({ console }), R0 = src('supply-api-Roster.gs');
['PT_PFX_RE', 'ptNm2_', 'ptSrt_', 'ptSame_', 'ptMin_', 'ptDur_', 'ptNk_', 'ptT_'].forEach(n => vm.runInContext(R0.split('\n').find(x => x.startsWith('function ' + n + '(') || x.startsWith('var ' + n + ' =')), c));
c.PT_HOL = {}; vm.runInContext(R0.match(/function ptWorkDays_[\s\S]*?\n}/)[0], c);
['PtMissing', 'PtAuto', 'PtSub', 'PtFill'].forEach(f => vm.runInContext(src('supply-api-' + f + '.gs'), c));
const B = 'สาขาทดสอบ', T = '2027-01-20', M = '2027-02', add = c.ptaAdd_; let N = 0;
const p = (id, n, o) => Object.assign({ br: B, id, n, room: '', adm: '2026-01-10', out: '' }, o), q = (d, t, n, o) => Object.assign({ id: 'x' + ++N, d, br: B, t, p: 'หลัก', n, k: 'PT', m: 20, s: 'คิว', x: '', tag: '' }, o);
const st = (n, days, o) => Object.assign({ p: n, t: 'p', rank: 0, days, start: '', end: '', ot: 0 }, o), D = (...a) => a.map(x => M + '-' + ('0' + x).slice(-2));
const names = 'กขคงจฉชซญดตถทธนบปผพฟมยรลวสหอ'.split('').map(x => x + 'าสมมติ'), P = names.map((n, i) => p('U' + (10 + i), 'คุณ' + n + ' ท'));
const want = (std, ext) => names.map(n => ({ br: B, n, m: M, std, ext: ext || 0 }));
const run = o => c.ptfCalc_(Object.assign({ today: T, log: [], adm: {}, skip: [], people: P, staff: { [B]: [] }, rules: {}, rounds: {}, rows: [], want: want(4), room: {}, xt: {} }, o), () => '');
const ok = r => { const S = {}, H = {}; r.w.forEach(w => { const k = w.d + w.p + w.t; A.ok(!S[k], 'ช่องชน'); S[k] = 1; A.ok(!H[w.d + w.n], 'วันละครั้ง'); H[w.d + w.n] = 1; A.ok(w.d > T); }); };
/* ไม่มีใครลงวัน = ไม่ลง แม้มีชื่ออยู่ */
let r = run({ staff: { [B]: [st('พาร์ท', []), st('ประจำ', [], { t: 'f' })] } }); A.equal(r.w.length, 0); A.equal(r.left.length, names.length);
/* ลงเฉพาะวันที่ใส่ไว้ วันละ 13 (เว้น 1 ช่องไว้คนใหม่) คนที่ยังไม่ได้มาก่อน */
r = run({ staff: { [B]: [st('พาร์ท', D(5, 12))] } }); ok(r); A.equal(r.w.length, 26); A.equal(new Set(r.w.map(w => w.n)).size, 26, 'วนให้ทั่ว'); A.ok(r.w.every(w => w.p === 'พาร์ท' && D(5, 12).includes(w.d)));
/* ไม่เกินเป้า · ได้เท่าที่ขาด · รันซ้ำไม่เพิ่ม */
const all = [st('พาร์ท', D(1, 3, 5, 8, 10, 12, 15, 17, 19, 22, 24, 26))], one = { people: P.slice(0, 1), want: want(4).slice(0, 1), staff: { [B]: all } };
r = run(one); ok(r); A.equal(r.w.length, 4); A.equal(run(Object.assign({}, one, { rows: r.w.map((w, i) => Object.assign({ id: 'w' + i, x: '' }, w)) })).w.length, 0);
/* ครบ 12 ในรอบบิลแล้วไม่ลงเพิ่ม: รอบ 10 ก.พ.–9 มี.ค. มีแล้ว 12 → เหลือลงได้แค่ก่อน 10 ก.พ. */
const have = Array.from({ length: 12 }, (_, i) => q(add('2027-03-01', i % 9), i < 9 ? '09.00' : '10.00', names[0])).slice(0, 9).concat(q('2027-02-27', '09.00', names[0]), q('2027-02-28', '09.00', names[0]), q('2027-02-25', '09.00', names[0]));
r = run(Object.assign({}, one, { rows: have, want: [{ br: B, n: names[0], m: M, std: 9, ext: 0 }] })); ok(r); A.ok(r.w.length > 0 && r.w.every(w => w.d < '2027-02-10'));
/* บางคนได้ Standard ต่อรอบไม่เท่า 12 (ช่อง K) · วันที่ทำรวม 2 ครั้งนับเป็น 2 */
const cp = n => ({ rules: { [B]: [{ n: names[0], p: '', off: [], t: '', cap: n }] }, rounds: { [B]: [{ f: names[0], l: 'ท', c: 1 }] }, want: [{ br: B, n: names[0], m: M, std: 11, ext: 0 }] });
A.equal(run(Object.assign({}, one, cp(8))).w.length, 8); A.equal(run(Object.assign({}, one, cp(0))).w.length, 11);
A.equal(run(Object.assign({}, one, cp(8), { today: '2027-02-04', log: [['2027-02-02', B, names[0], 1, 0, 0]], rows: [q('2027-02-02', '09.00', names[0]), q('2027-02-02', '09.30', names[0])] })).w.length, 6);
/* แอดมิท ออกไปแล้ว ไม่ต้องทำ = ไม่ลง */
A.equal(run(Object.assign({}, one, { adm: { [B]: [[P[0].n, '2027-01-19', '', '']] } })).w.length, 0);
A.ok(run(Object.assign({}, one, { people: [p('U10', P[0].n, { out: '2027-02-06' })] })).w.every(w => w.d < '2027-02-06'));
A.equal(run(Object.assign({}, one, { skip: [{ br: B, id: 'U10', until: '2027-03-01' }] })).w.length, 0);
/* Extra ลงเท่าที่ยังมีชั่วโมง */
const ex = o => run(Object.assign({}, one, { want: [{ br: B, n: names[0], m: M, std: 0, ext: 5 }] }, o)); A.equal(ex({}).w.length, 0); r = ex({ room: { [B + '|' + names[0]]: 3 } }); A.equal(r.w.map(w => w.k + w.m).join(), 'PT Extra30,PT Extra30,PT Extra30');
/* กฎเฉพาะคน · วันลา · MAM */
r = run(Object.assign({}, one, { rules: { [B]: [{ n: names[0], p: '', off: [0, 2], t: '15.00' }] } })); A.ok(r.w.length && r.w.every(w => w.t === '15.00' && ![1, 3].includes(new Date(w.d).getUTCDay())));
A.equal(run(Object.assign({}, one, { staff: { [B]: [st('พาร์ท', D(5))] }, rows: [q(D(5)[0], '', 'วันหยุด', { p: 'พาร์ท', s: 'ลา' })] })).w.length, 0);
A.equal(run(Object.assign({}, one, { staff: { [B]: [st('บำบัด', D(5), { ot: 1 })] } })).w.length, 0);
/* กิจกรรมกลุ่ม: วันธรรมดาที่ยังไม่มี และคนนำได้ · เสาร์ไม่มี */
const G = 'อนุสาวรีย์', gp = Object.keys(c.PTF_GRP).includes(G) && c.PTF_GRP[G][1], gr = d => c.ptfCalc_({ today: T, log: [], adm: {}, skip: [], people: [p('U1', 'คุณมานีสมมติ ท', { br: G })], staff: { [G]: [st(gp, d)] }, rules: {}, rounds: {}, rows: [], want: [{ br: G, n: 'มานีสมมติ', m: M, std: 1, ext: 0 }], room: {}, xt: {} }, () => '').w;
let g = gr(D(5)); A.equal(g.map(w => w.s + w.t + w.m).sort().join(), 'กลุ่ม10.3060,คิว10.0020'); A.equal(gr(D(6)).filter(w => w.s === 'กลุ่ม').length, 0);
A.equal(run(Object.assign({}, one, { staff: { [B]: [st('ประจำ', D(5), { t: 'f' })] } })).w.length, 0, 'full-time ไม่ใช้ทางนี้');
/* ข้อความวันในคอลัมน์ J */
A.equal(c.ptfDays_('2027-01: 2,3', M, D(12, 5)), '2027-01: 2,3; 2027-02: 5,12'); A.equal(c.ptfDays_('2027-01: 2,3; 2027-02: 5', M, []), '2027-01: 2,3'); A.equal(c.ptWorkDays_(c.ptfDays_('', M, D(5, 12))).join(), D(5, 12).join());
/* คนไข้ใหม่ใช้วันที่ part-time ลงไว้แม้ยังไม่มีคิว */
const a = c.ptaCalc_({ today: T, log: [], adm: {}, skip: [], people: [p('N1', 'คุณใหม่สมมติ ท', { adm: '2027-01-19' })], staff: { [B]: [st('พาร์ท', ['2027-01-25', '2027-01-28'])] }, rules: {}, rounds: {}, sat: {}, done: {}, xt: {}, rows: Array.from({ length: 20 }, (_, i) => q(add('2027-01-01', i), '09.00', 'เดิม')) }, () => ''); A.equal(a[0].w.map(w => w.d).join(), '2027-01-25,2027-01-28');
console.log('ผ่านทั้งหมด');
