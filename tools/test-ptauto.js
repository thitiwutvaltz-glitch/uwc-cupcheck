/* node tools/test-ptauto.js · ชื่อทั้งหมดสมมติ */
const fs = require('fs'), vm = require('vm'), A = require('assert'), src = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
const c = vm.createContext({ console }), R = src('supply-api-Roster.gs');
['PT_PFX_RE', 'ptNm2_', 'ptSrt_', 'ptSame_', 'ptMin_', 'ptDur_', 'ptNk_', 'ptT_'].forEach(n => vm.runInContext(R.split('\n').find(x => x.startsWith('function ' + n + '(') || x.startsWith('var ' + n + ' =')), c));
vm.runInContext(src('supply-api-PtMissing.gs'), c); vm.runInContext(src('supply-api-PtAuto.gs'), c);
const B = 'ศรีนครินทร์', T = '2027-01-05', add = c.ptaAdd_, SL = c.PTA_SL;
const p = (id, n, adm, o) => Object.assign({ br: B, id, n, room: 'A1', adm: adm || '2026-01-01', out: '' }, o);
const staff = [{ p: 'หนึ่ง', t: 'f' }, { p: 'สอง', t: 'f' }, { p: 'พาร์ท', t: 'p' }, { p: 'บำบัด', t: 'p', ot: 1 }].map(x => Object.assign({ rank: 0, days: [], start: '', end: '', ot: 0 }, x));
let N = 0; const q = (d, t, ph, n, o) => Object.assign({ id: 'x' + ++N, d, br: B, t, p: ph, n, k: 'PT', m: 20, s: 'คิว', x: '' }, o);
/* ตารางเต็ม ธ.ค.–ม.ค.: คนละ use ช่องต่อวัน · หนึ่งหยุดวันอาทิตย์ สองหยุดวันจันทร์ */
const fill = (use, o = {}) => { const L = []; for (let d = '2026-12-01'; d <= '2027-01-31'; d = add(d, 1)) { const w = new Date(d).getUTCDay();
  [['หนึ่ง', 0], ['สอง', 1]].forEach(([ph, off]) => { if (w === off) return L.push(q(d, '', ph, 'วันหยุด', { s: 'ลา' })); if ((o.empty || []).includes(d + ph)) return; for (let i = 0; i < use; i++) L.push(q(d, SL[i], ph, 'เดิม' + ph + i)); }); } return L; };
const run = o => c.ptaCalc_(Object.assign({ today: T, log: [], adm: {}, skip: [], staff: { [B]: staff }, rules: {}, rounds: {}, sat: {}, done: {}, rows: fill(12) }, o), () => '');
const ok = (r, rows) => { const S = {}; rows.filter(x => x.s === 'คิว').forEach(x => S[x.d + x.p + x.t] = 1); const off = {}; rows.filter(x => x.s === 'ลา').forEach(x => off[x.d + x.p] = 1);
  r.forEach(x => { const D = {}; x.w.forEach(w => { A.ok(!S[w.d + w.p + w.t], 'ชน'); S[w.d + w.p + w.t] = 1; A.ok(!off[w.d + w.p], 'วันหยุด'); A.ok(!D[w.d], 'วันละครั้ง'); D[w.d] = 1; A.ok(w.d > T); A.ok(SL.includes(w.t)); }); }); };
/* คนใหม่: เข้า 4 ม.ค. ตารางถึง 31 ม.ค. = 11 จาก 12 (อีก 1 อยู่เดือนหน้า) */
let rows = fill(12), r = run({ rows, people: [p('U1', 'คุณสมใจ ตัวอย่างดี', '2027-01-04')] }); ok(r, rows);
A.equal([r.length, r[0].kind, r[0].name, r[0].w.length, r[0].short, r[0].to].join(), '1,new,สมใจ,11,0,2027-01-31');
let g = r[0].w.map(w => w.d).map((d, i, a) => i ? c.ptmDays_(a[i - 1], d) : 0).slice(1); A.ok(Math.max(...g) <= 4 && Math.min(...g) >= 2, g.join()); A.ok(r[0].w[0].d <= '2027-01-08');
A.ok(!r[0].w.some(w => w.p === 'พาร์ท' || w.p === 'บำบัด'));
/* เวรเต็ม 14 ทุกวัน = ไม่ลง บอกว่าไม่มีช่อง */
r = run({ rows: fill(14), people: [p('U1', 'คุณสมใจ ก', '2027-01-04')] }); A.equal([r[0].w.length, r[0].short, r[0].why].join(), '0,11,เวรเต็มทุกวัน');
/* เวรเปล่าของ full-time ใช้ได้ · part-time ใช้เฉพาะวันที่มีคิวอยู่แล้ว และเมื่อ full-time เต็ม */
rows = fill(14, { empty: ['2027-01-12หนึ่ง'] }).concat([q('2027-01-20', '09.00', 'พาร์ท', 'เดิมพ')]); r = run({ rows, people: [p('U1', 'คุณสมใจ ก', '2027-01-04')] }); ok(r, rows);
A.equal(r[0].w.map(w => w.d + w.p).join(), '2027-01-12หนึ่ง,2027-01-20พาร์ท'); A.ok(r[0].w[1].t < '12', 'พาร์ทมาเช้าเท่านั้น'); A.equal(r[0].short, 9);
/* คนที่รับเคสได้เกิน 14: ใช้ช่องเพิ่มเมื่อเวลาปกติเต็ม ไม่เกินเพดาน คนอื่นยัง 14 · เคส 1 ชม. = 2 ช่อง */
const XT = { [B]: { 'พาร์ท': { cap: 16, sl: ['12.30', '17.00', '17.30'] } } }, day = '2027-01-20', full = SL.map((t, i) => q(day, t, 'พาร์ท', 'เดิมพ' + i)), ppl = n => Array.from({ length: n }, (_, i) => p('W' + i, 'คุณ' + 'กขคงจ'[i] + 'ทดสอบ ท', '2027-01-04'));
const xw = o => run(Object.assign({ people: ppl(3), xt: XT }, o)).flatMap(x => x.w);
let w = xw({ rows: fill(14).concat(full) }); A.equal(w.length, 2, 'เพดาน 16'); A.ok(w.every(x => x.d === day && x.p === 'พาร์ท' && XT[B]['พาร์ท'].sl.includes(x.t)) && w[0].t !== w[1].t);
A.equal(xw({ rows: fill(14).concat(full), xt: {} }).length, 0, 'ไม่ได้ตั้ง = 14');
w = xw({ rows: fill(14).concat(full.slice(0, 13)), people: ppl(1) }); A.equal(w.map(x => x.t).join(), '16.30', 'เวลาปกติก่อน');
w = xw({ rows: fill(14).concat(full.slice(0, 12), q(day, '16.00', 'พาร์ท', 'เดิมชม', { m: 60 }), q(day, '17.00', 'พาร์ท', 'เดิมชม2', { m: 60 })) }); A.equal(w.length, 0, '1 ชม. = 2 ช่อง ครบ 16');
A.ok(c.PTA_XT); Object.values(c.PTA_XT).forEach(b => Object.values(b).forEach(x => { A.equal(x.cap, 14 + x.sl.length); A.ok(x.sl.every(t => !SL.includes(t) && t <= '17.30' && t !== '12.00')); }));
/* กลับจาก รพ.: รอบ 18 ธ.ค.–17 ม.ค. ทำแล้ว 4 มีคิวอีก 3 → เติม 5 ใช้ชื่อและเวลาเดิม ไม่ยุ่งรอบถัดไป */
const adm = { [B]: [['คุณมาลี ทดลอง', '2026-12-28', '2027-01-04', 'รพ.']] }, rounds = { [B]: [{ f: 'มาลี', l: 'ทดลอง', c: 18, a: '', z: '' }] };
const old = ['2027-01-07', '2027-01-11', '2027-01-15', '2027-01-20'].map(d => q(d, '16.00', 'หนึ่ง', 'มาลี')), log = ['2026-12-18', '2026-12-20', '2026-12-22', '2026-12-25'].map(d => [d, B, 'มาลี', 1, 0]), M = p('U2', 'คุณมาลี ทดลอง');
rows = fill(12).concat(old); r = run({ rows, people: [M], adm, rounds, log }); ok(r, rows); A.equal([r[0].kind, r[0].name, r[0].need, r[0].w.length].join(), 'back,มาลี,5,5'); A.ok(r[0].w.every(w => w.d <= '2027-01-17' && !old.some(x => x.d === w.d)));
A.equal(run({ rows, people: [M], adm: { [B]: [['คุณมาลี ทดลอง', '2026-12-28', '', '']] }, rounds, log }).length, 0, 'ยังอยู่ รพ.');
A.equal(run({ rows, people: [M], adm, rounds, log: log.concat(['01', '02', '03', '04', '05'].map(x => ['2027-01-' + x, B, 'มาลี', 1, 0])) }).length, 0, 'ครบแล้วไม่ต้องเติม');
/* ไม่ทำ: จองไว้ · เข้านานแล้ว · มีคิวแล้ว · กดไม่ต้องทำ · ทำไปแล้ว */
const one = (o, x) => run(Object.assign({ people: [p('U1', 'คุณสมใจ ก', '2027-01-04', x)] }, o)).length;
A.equal(one({}, { adm: '2027-01-09' }) + one({}, { adm: '2026-10-01' }) + one({ rows: fill(12).concat(q('2027-01-09', '16.30', 'หนึ่ง', 'สมใจ')) }) + one({ skip: [{ br: B, id: 'U1', until: '2027-02-01' }] }) + one({ done: { [B + '|U1|new|2027-01-04']: 1 } }), 0);
r = run({ people: [p('U1', 'คุณสมใจ ก', '2027-01-04', { out: '2027-01-11' })] }); A.equal(r[0].hand + r[0].why + r[0].w.length, '1พักระยะสั้น0');
/* กฎเฉพาะคน: นักกายภาพคนเดียว ไม่ทำวันพุธ เวลาประจำ */
rows = fill(8); r = run({ rows, people: [p('U1', 'คุณสมใจ ก', '2027-01-04')], rules: { [B]: [{ n: 'สมใจ', p: 'สอง', off: [2], t: '15.00' }] } }); ok(r, rows); A.ok(r[0].w.length === 11 && r[0].w.every(w => w.p === 'สอง' && w.t === '15.00' && new Date(w.d).getUTCDay() !== 3));
/* หลายคนพร้อมกันไม่ชนกันเอง · ชื่อต้นซ้ำใส่นามสกุล */
rows = fill(12); r = run({ rows, people: [p('U1', 'คุณสมใจ ก', '2027-01-04'), p('U2', 'นางสมใจ ข', '2027-01-05'), p('U3', 'นายวิชัย ค', '2027-01-05')] }); ok(r, rows); A.equal(r.map(x => x.name).join(), 'สมใจ ก,สมใจ ข,วิชัย');
/* พระราม 3 (เสาร์ = OT): เวรเปล่าเสาร์-อาทิตย์ไม่ใช้ */
rows = fill(13).filter(x => x.s !== 'ลา' && new Date(x.d).getUTCDay() % 6); r = run({ rows, sat: { [B]: 1 }, people: [p('U1', 'คุณสมใจ ก', '2027-01-04')] }); A.ok(r[0].w.length === 11 && r[0].w.every(w => new Date(w.d).getUTCDay() % 6));
A.equal([c.ptaRound_('2027-02-10', 31), c.ptaRound_('2027-01-17', 18), c.ptaRound_('2027-01-18', 18)].join('|'), '2027-01-31,2027-02-27|2026-12-18,2027-01-17|2027-01-18,2027-02-17');
let t0 = Date.now(); run({ people: Array.from({ length: 6 }, (_, i) => p('V' + i, 'คุณคนที่' + 'กขคงจฉ'[i] + ' ท', '2027-01-04')) }); A.ok(Date.now() - t0 < 1500);
/* เคยลงแล้วแต่ขาด: มีช่องใหม่ = เติมต่อ ไม่มีช่อง = เงียบ */
const ag = { [B + '|U1']: { kind: 'new', start: '2027-01-04' } }, dn = { [B + '|U1|new|2027-01-04']: 1 }, hv = [q('2027-01-12', '09.00', 'หนึ่ง', 'สมใจ')], P1 = [p('U1', 'คุณสมใจ ก', '2027-01-04')];
rows = fill(14, { empty: ['2027-01-12หนึ่ง', '2027-01-19สอง'] }).concat(hv); r = run({ rows, people: P1, again: ag, done: dn }); ok(r, rows); A.equal([r[0].more, r[0].w.length, r[0].w[0].d, r[0].short].join(), '1,1,2027-01-19,9');
A.equal(run({ rows: fill(14, { empty: ['2027-01-12หนึ่ง'] }).concat(hv), people: P1, again: ag, done: dn }).length, 0);
/* เขียน / ย้อน กับชีตจำลอง */
const mk = rows => { const S = { v: rows, getLastRow: () => S.v.length, getMaxRows: () => 9999, insertRowsAfter() {}, setFrozenRows() {}, deleteRow: i => S.v.splice(i - 1, 1), getDataRange: () => ({ getDisplayValues: () => S.v.map(r => r.slice()) }),
  getRange: (r, k, h, w) => typeof r === 'string' ? { setNumberFormat() {} } : { setNumberFormat() { return this; }, setValue(x) { S.v[r - 1][k - 1] = x; }, setValues(a) { a.forEach((l, i) => { S.v[r - 1 + i] = l.slice(); }); } } }; return S; };
const PTH = Array(13).fill('h'), TB = { 'กายภาพ': mk([PTH, ['a1', '2027-01-08', B, '09.00', 'หนึ่ง', 'เดิม', 'PT', '20', 'คิว', '', '', 'w', 'x'], ['a2', '2027-01-09', B, '', 'หนึ่ง', 'วันหยุด', '', '0', 'ลา', '', '', 'w', 'x']]) }; let ck = 0;
Object.assign(c, { rosSs_: () => ({ getSheetByName: n => TB[n] || null, insertSheet: n => (TB[n] = mk([])) }), LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) }, SpreadsheetApp: { flush() {} }, rosLog_() {}, PT_H: PTH, ptRoom_() {}, ptRows_: () => ({ sh: TB['กายภาพ'], rows: TB['กายภาพ'].v.slice(1).map((r, i) => ({ row: i + 2, r })) }),
  Utilities: { getUuid: () => ('0000000' + (++N)).slice(-8), formatDate: (d, z, f) => f === 'yyyy-MM-dd' ? T : T + ' 10:' + ('0' + ++ck).slice(-2) } });
const cd = { key: B + '|U1|new|2027-01-04', br: B, id: 'U1', n: 'คุณสมใจ ก', name: 'สมใจ', kind: 'new', start: '2027-01-04', need: 4, w: [['2027-01-08', '09.00'], ['2027-01-09', '10.00'], ['2027-01-10', '10.00'], ['2027-01-12', '10.00']].map(x => ({ d: x[0], t: x[1], p: 'หนึ่ง' })) };
A.equal(c.ptaWrite_(cd, { name: 'ระบบ' }), 2, 'ข้ามช่องที่ชนและวันหยุด'); A.equal(c.ptaWrite_(cd, { name: 'ระบบ' }), 0, 'ไม่ลงซ้ำ'); let hs = c.ptaHist_(); A.equal([hs.length, hs[0].add, hs[0].short, hs[0].st].join(), '1,2,2,ลงแล้ว');
A.equal(c.ptaWrite_(Object.assign({}, cd, { more: 1, need: 2, w: [{ d: '2027-01-14', t: '10.00', p: 'หนึ่ง' }] }), { name: 'ระบบ' }), 1); hs = c.ptaHist_(); A.equal(hs.map(h => h.short).join(), '0,1');
TB['กายภาพ'].v.find(r => r[1] === '2027-01-12')[12] = 'มีคนแก้'; r = c.ptaUndo_(hs[0].id, { name: 'ก' }, ''); A.equal([r.removed, r.kept, TB['กายภาพ'].v.length].join(), '1,1,5'); A.throws(() => c.ptaUndo_(hs[0].id, { name: 'ก' }, '')); A.throws(() => c.ptaUndo_(hs[1].id, { name: 'ก' }, 'พระราม 3'));
console.log('ผ่านทั้งหมด');
