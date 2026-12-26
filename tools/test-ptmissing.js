/* node tools/test-ptmissing.js · ชื่อทั้งหมดสมมติ */
const fs = require('fs'), vm = require('vm'), A = require('assert'), src = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
const c = vm.createContext({ console }), R = src('supply-api-Roster.gs');
['PT_PFX_RE', 'ptNm2_', 'ptSrt_', 'ptSame_'].forEach(n => { const l = R.split('\n').find(x => x.startsWith('function ' + n + '(') || x.startsWith('var ' + n + ' =')); vm.runInContext(l, c); });
vm.runInContext(src('supply-api-PtMissing.gs'), c);
const T = '2026-12-26', B = 'พระราม 3', p = (id, n, adm) => ({ br: B, id, n, room: 'A1', adm: adm || '2026-01-01' });
const run = o => c.ptmCalc_(Object.assign({ today: T, q: [], log: [], adm: {}, skip: [] }, o), (b, n) => (o.ids || {})[n] || '');
const q = (d, n, s, x) => [d, B, n, s || 'คิว', x || ''], g = (d, n) => [d, B, n, 1, 0], one = o => { const r = run(o); return r.list[0]; };
const P = [p('U1', 'คุณสมใจ ตัวอย่างดี')];
let r = one({ people: [...P], q: [q('2026-11-22', 'สมใจ')], log: [g('2026-11-20', 'คุณสมใจ ตัวอย่างดี')] }); A.equal(r.k + r.d + r.next, 'q34');
A.equal(one({ people: [p('U1', 'คุณสมใจ ก')], q: [q('2026-12-21', 'สมใจ')], log: [g('2026-12-21', 'สมใจ')] }), undefined, '5 วันพอดี ยังไม่เตือน');
A.equal(one({ people: [p('U1', 'คุณสมใจ ก')], q: [q('2026-12-20', 'สมใจ')], log: [g('2026-12-20', 'สมใจ')] }).d, 6);
A.equal(one({ people: [p('U1', 'คุณสมใจ ก')], q: [q('2026-12-20', 'สมใจ'), q(T, 'สมใจ')], log: [g('2026-12-20', 'สมใจ')] }), undefined, 'มีคิววันนี้ และไม่ได้พลาดคิว');
r = one({ people: [p('U1', 'คุณสมใจ ก')], q: ['2026-12-19', '2026-12-22', '2026-12-24', '2026-12-28'].map(d => q(d, 'สมใจ')), log: [g('2026-12-19', 'สมใจ'), ['2026-12-22', B, 'สมใจ', 0, 1], ['2026-12-24', B, 'สมใจ', 0, 1]] });
A.equal([r.k, r.d, r.rf, r.miss, r.next].join(), 'd,7,2,2,2026-12-28');
r = one({ people: [p('U1', 'คุณมาลี ก', '2026-12-18')] }); A.equal([r.k, r.d, r.from, r.last].join(), 'q,8,2026-12-18,');
A.equal(one({ people: [p('U1', 'คุณมาลี ก', '2026-12-23')] }), undefined, 'เพิ่งเข้าพัก');
A.equal(one({ people: [p('U1', 'คุณมาลี ก', '2027-01-05')] }), undefined, 'จอง');
A.equal(one({ people: [p('U1', 'คุณสมใจ ก')], q: [q('2026-12-24', 'สมใจ', 'สำรอง'), q('2026-12-25', 'สมใจ', 'คิว', 'งด'), q('2026-12-01', 'สมใจ')] }).d, 25, 'สำรอง/งด ไม่นับ');
r = run({ people: [p('U1', 'คุณสมใจ ก')], adm: { [B]: [['คุณสมใจ ก', '2026-12-10', '', 'รพ. ก']] } }); A.equal(r.list.length + '/' + r.hos.length, '0/1');
A.equal(one({ people: [p('U1', 'คุณสมใจ ก')], adm: { [B]: [['คุณสมใจ ก', '2026-12-10', '2026-12-23', '']] } }), undefined, 'เพิ่งกลับจาก รพ.');
const S = (o) => [Object.assign({ br: B, id: 'U1', n: '', why: 'x', until: '', gap: 0, by: '' }, o)];
r = run({ people: [p('U1', 'คุณสมใจ ก')], skip: S({ until: '2027-01-20' }) }); A.equal(r.list.length + '/' + r.skip.length, '0/1');
r = run({ people: [p('U1', 'คุณสมใจ ก')], skip: S({ until: T }) }); A.equal(r.list[0].again, 'x', 'ครบกำหนดทวน');
r = run({ people: [p('U1', 'คุณสมใจ ก')], q: [q('2026-11-29', 'สมใจ'), q('2027-01-10', 'สมใจ')], skip: S({ gap: 20 }) }); A.equal(r.list.length + '/' + r.skip.length, '0/1', 'เดือนละ 2 ครั้ง มีคิวรอ');
r = run({ people: [p('U1', 'คุณสมใจ ก')], q: [q('2026-11-29', 'สมใจ')], skip: S({ gap: 20 }) }); A.equal(r.list.length, 1, 'เดือนละ 2 ครั้ง แต่ไม่มีคิวแล้ว');
r = run({ people: [p('U1', 'คุณสมใจ กขค'), p('U2', 'คุณสมใจ งจฉ')], q: [q(T, 'สมใจ กข')] }); A.equal(r.list.map(x => x.id).join(), 'U2', 'ชื่อต้นซ้ำ แยกด้วยนามสกุลย่อ');
r = run({ people: [p('U1', 'คุณสมใจ กขค'), p('U2', 'คุณสมใจ งจฉ')], q: [q(T, 'สมใจ')], ids: { 'สมใจ': 'U1' } }); A.equal(r.list.map(x => x.id).join(), 'U2', 'ใช้รหัสก่อน');
r = run({ people: [p('U1', 'Mr. JOHN DOE')], q: [q(T, 'john')] }); A.equal(r.list.length, 0, 'ตัวพิมพ์เล็กใหญ่');
A.equal(c.ptmYmd_('12/5/2026') + c.ptmYmd_('2569-12-05') + c.ptmYmd_('46361'), '2026-12-052026-12-052026-12-05');
r = run({ people: Array.from({ length: 60 }, (_, i) => p('U' + i, 'คุณตัวอย่างชื่อยาว' + 'กขคงจ'[i % 5] + i + ' นามสกุลยาวมากมาย')) }); r.today = T; r.bad = []; A.ok(Buffer.byteLength(JSON.stringify(c.ptmFlex_(r))) < 30000);
/* สิทธิ์: CS/Note จัดการได้ · นักกายภาพดูอย่างเดียว เฉพาะสาขาที่ตั้งไว้ · คนอื่นไม่เห็น */
Object.assign(c, { ADMINS: ['own'], PROC_ID: 1, PHYSIO_ID: 2, ok_: x => !!x && x.status === 'approved', userOf_: s => s === 'cs' ? { status: 'approved', role: 'CS' } : null,
  extUsers_: k => k === 'physio' ? { pt: { status: 'approved', role: '' }, hd: { status: 'approved', role: 'หัวหน้า' }, one: { status: 'approved', role: '' }, wait: { status: 'pending', role: '' } } : { rn: { status: 'approved', role: 'พยาบาล' }, cs2: { status: 'approved', role: 'CS' } },
  ptOnly_: s => s === 'one' ? 'พระราม 3' : '' });
c.ptmData_ = () => ({ ok: true, list: [{ br: 'พระราม 3' }, { br: 'อนุสาวรีย์' }], hos: [{ br: 'อนุสาวรีย์' }], skip: [], bad: ['ศรีนครินทร์'] });
A.equal(['own', 'cs', 'cs2', 'pt', 'hd', 'one', 'wait', 'rn', 'x'].map(s => c.ptmCan_(s)).join(''), '222111000');
const ask = (s, a) => c.ptm_({ action: a, br: B, id: 'UWC-26-9999', why: 'week' }, { sub: s });
r = ask('pt', 'rosterMiss'); A.equal([r.ro, r.list.length].join(), '1,2'); r = ask('one', 'rosterMiss'); A.equal([r.ro, r.only, r.list.length, r.hos.length, r.bad.length].join(), '1,พระราม 3,1,0,0');
A.equal(ask('cs', 'rosterMiss').ro, undefined); A.equal(ask('rn', 'rosterMiss').code, 'denied');
['pt', 'hd', 'one'].forEach(s => ['rosterMissSkip', 'rosterMissBack', 'rosterMissX'].forEach(a => A.equal(ask(s, a).code, 'readonly')));
console.log('ผ่านทั้งหมด');
