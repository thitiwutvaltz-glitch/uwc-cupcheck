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
r = run({ rows, people: [p('U1', 'คุณสมใจ ก', '2027-01-04')], rules: { [B]: [{ n: 'สมใจ', p: '', off: [], t: '', cap: 8 }] } }); A.equal(r[0].w.length, 7);   // Standard ต่อรอบเฉพาะคน (ช่อง K) 8 ต่อรอบ → ถึงสิ้นเดือน 7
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
/* จ่ายค่า Extra แล้ว: ลงเท่านาทีที่เหลือ วันละครั้ง ใช้คนเดิม ไม่ชนคิวตัวเอง · 60 นาทีใช้ 2 ช่อง */
const pay = (o, x) => run(Object.assign({ people: [p('U5', 'คุณแก้ว ทดลอง')], paid: [Object.assign({ br: B, n: 'แก้ว ทดลอง', start: '2027-01-05', min: 300, left: 300, sched: 60, m: 30 }, x)] }, o));
const mine = [q('2027-01-07', '10.00', 'สอง', 'แก้ว ทดลอง', { m: 30, k: 'PT Extra' }), q('2027-01-08', '10.00', 'สอง', 'แก้ว ทดลอง', { m: 30, k: 'PT Extra' }), q('2027-01-09', '15.00', 'หนึ่ง', 'แก้ว ทดลอง')];
rows = fill(9).concat(mine); r = pay({ rows }); ok(r, rows); A.equal([r.length, r[0].kind, r[0].need, r[0].w.length, r[0].k, r[0].m, r[0].name].join(), '1,paid,8,8,PT Extra,30,แก้ว ทดลอง');
A.ok(!r[0].w.some(w => w.d <= T || w.d === '2027-01-07' || w.d === '2027-01-08')); A.ok(r[0].w.filter(w => w.p === 'สอง').length >= 5, 'คนเดิมก่อน');
A.equal(pay({ rows }, { left: 60 }).length + pay({ rows, done: { [B + '|U5|paid|2027-01-05']: 1 } }).length + pay({ rows, adm: { [B]: [['คุณแก้ว ทดลอง', '2027-01-03', '', '']] } }).length, 0, 'คิวครบ / ทำแล้ว / ยังอยู่ รพ.');
A.equal(pay({ rows }, { min: 60 })[0].w.length, 2, 'ไม่เกินนาทีในบิล'); A.equal(pay({ rows, people: [] })[0].hand, 1); A.equal(pay({ rows: fill(9), people: [] }).length, 0, 'ออกไปแล้ว');
rows = fill(14, { empty: ['2027-01-12หนึ่ง'] }).concat(fill(12).map(x => Object.assign({}, x, { id: x.id + 'f', d: add(x.d, 62) })).filter(x => x.d > '2027-01-31' && x.d <= '2027-02-28')); r = pay({ rows }, { sched: 0, left: 180 }); ok(r, rows); A.equal([r[0].w.length, r[0].w.filter(w => w.d > '2027-02-05').length > 0].join(), '6,true', 'เดือนแรกเต็ม = ไปต่อเดือนถัดไป');
rows = fill(6); r = pay({ rows }, { m: 60, sched: 0 }); ok(r, rows); A.equal(r[0].w.length, 5); r[0].w.forEach(w => { const a = c.ptMin_(w.t); A.ok(!rows.some(x => x.d === w.d && x.p === w.p && x.s === 'คิว' && c.ptMin_(x.t) === a + 30), 'ช่องที่สองว่าง'); A.ok(!['11.30', '16.30'].includes(w.t)); });
const pd = { key: B + '|U5|paid|2027-01-05', br: B, id: 'U5', n: 'คุณแก้ว ทดลอง', name: 'แก้ว', kind: 'paid', start: '2027-01-05', need: 3, k: 'PT Extra', m: 30, w: [['2027-01-20', '09.00'], ['2027-01-21', '09.00'], ['2027-01-22', '09.00']].map(x => ({ d: x[0], t: x[1], p: 'หนึ่ง' })) };
const pr = (d, t, k, m) => ['z' + ++N, d, B, t, 'สอง', 'แก้ว', k, m, 'คิว', '', '', 'w', 'x']; TB['กายภาพ'].v.push(pr('2027-01-20', '14.00', 'PT', '20'), pr('2027-01-21', '14.00', 'PT Extra', '30'), pr('2027-01-22', '09.00', 'PT', '20'));
A.equal(c.ptaWrite_(pd, { name: 'ระบบ' }), 1, 'มี Standard วันนั้นได้ มี Extra แล้วหรือเวลาชนไม่ได้'); A.equal(TB['กายภาพ'].v.slice(-1)[0].slice(1, 9).join(), '2027-01-20,' + B + ',09.00,หนึ่ง,แก้ว,PT Extra,30,คิว');
r = c.ptaHist_().pop(); A.equal([r.kind, r.add, r.short, +TB['กายภาพ_ออโต้'].v.slice(-1)[0][8] || 0].join(), 'paid,1,2,0');
A.equal([c.ptaLen_('Extra 12 ชม. ครั้งละ 60 นาที', [], 'ก'), c.ptaLen_('x', [{ s: 'คิว', n: 'ก', m: 60, k: 'PT' }], 'ก'), c.ptaLen_('x', [], 'ก')].join(), '60,60,30');
/* คอร์สที่ยังไม่จ่าย ลงก่อนได้ 2 ครั้ง · ไม่มีบิลค้าง = ไม่จำกัด */
['PT_WAITN'].forEach(n => vm.runInContext(R.split('\n').find(x => x.startsWith('var ' + n)), c)); ['ptWaitRoom_', 'ptCourse_', 'ptCourseApt_', 'ptCourseEnd_', 'ptAddD_'].forEach(n => { const i = R.indexOf('function ' + n + '('), l = R.slice(i, R.indexOf('\n', i)); vm.runInContext(l.trim().endsWith('}') ? l : R.slice(i, R.indexOf('\n}', i) + 2), c); });
const wr = (o, m) => c.ptWaitRoom_(Object.assign({ wait: 720, left: 0, sched: 0, wd: 0 }, o), m || 30);
A.equal([wr({}), wr({ wd: 1 }), wr({ wd: 3 }), wr({ sched: 60 }), wr({ left: 90 }), wr({ left: 90, sched: 120 }), wr({ left: -60, sched: 30 }), wr({}, 60)].join(), '2,1,0,0,5,1,1,2'); A.ok(wr({ wait: 0 }) > 1e6 && c.ptWaitRoom_(null, 30) > 1e6);
let AP = [], LG = []; Object.assign(c, { PT_COURSE: 'x', ptCourseTab_() {}, ptVals_: () => [[]], ptAptRows_: () => AP, ptExtraLog_: () => LG });
AP = [['i1', B, 'คุณแก้ว ทดลอง', '', '2026-12-01', 't', '900', '60', 'Extra', 'paid'], ['i2', B, 'คุณแก้ว ทดลอง', '', '2026-12-31', 't', '9000', '720', 'Extra', 'unpaid']];
LG = [['2026-12-05', 'แก้ว', 30], ['2027-01-01', 'แก้ว', 30], ['2027-01-02', 'แก้ว', 30]]; const CR = [{ r: ['1', '2027-01-07', B, '10.00', 'สอง', 'แก้ว', 'PT Extra', '30', 'คิว', ''] }];
let co = c.ptCourse_(B, CR, null)['แก้ว']; A.equal([co.left, co.wait, co.wd, co.wm, co.sched, c.ptWaitRoom_(co, 30)].join(), '-30,720,1,30,30,0'); AP[1][9] = 'paid'; co = c.ptCourse_(B, CR, null)['แก้ว']; A.equal([co.left, !!co.wait].join(), '690,false');
Object.assign(c, { PT_MEMO: null, PT_LGC: null, PT_APT: 'a', PTM_BR: [[B]], ptLogDone_: () => ({}) }); const ap = [[]].concat(AP.map((x, i) => x.concat('IV', i ? '2027-01-05 06:41' : '2026-12-20 06:41'))), pv = c.ptaPaid_({ R: { today: T, rows: [q('2027-01-07', '10.00', 'สอง', 'แก้ว', { m: 30 })] }, more: [[], [], ap], bad: [] });
A.equal(pv.map(x => [x.n, x.start, x.min, x.left, x.sched, x.m].join()).join('|'), 'แก้ว,2027-01-05,720,690,30,30');
A.equal([['ตั้งเเต่วันที่ 13 - 26 ธ.ค.2569 รวม 3 ชั่วโมง', '2026-12-28'], ['เริ่มวันที่ 30 พ.ย. - 12 ธ.ค.2569', '2026-12-17'], ['ค่ากายภาพวันที่ 15,16,20ต.ค.2569(900)', '2026-10-20'], ['เริ่ม 19 ธ.ค.2569 - 6 ม.ค', '2026-12-19'], ['ครั้งละ 30 นาที เริ่ม 19 ต.ค.2569', '2026-11-10'], ['รอบวันที่ 5 ม.ค. 2570 - 4 ก.พ. 2570(900)', '2026-12-31'], ['ค่ากายภาพบำบัด 12 ชั่วโมง', '2026-12-31'], ['24 ครั้ง เริ่มทำ 21 ธ.ค.2569', '2026-12-27']].map(x => +c.ptaRetro_(x[0], x[1])).join(''), '11100000');
console.log('ผ่านทั้งหมด');
