// node tools/test-ptmonth.js · ชื่อสมมติทั้งหมด · ทดสอบการนับ การตัดชื่อ และการเก็บร่าง โดยไม่เรียก AI จริง
const fs = require('fs'), vm = require('vm'), assert = require('assert'), rd = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
const LOG = [['ID','วันที่','ผู้ป่วย','สาขา','นักกายภาพ','ข้อความถึงญาติ','ชนิดกายภาพ','รูปแบบเวลา']], K = 'สมมติ ทดสอบ · พระราม 3';
const D = (m, d) => new Date(Date.UTC(2026, m - 1, d, 5));
for (let i = 1; i <= 5; i++) LOG.push(['n' + i, D(11, i * 3), K, 'พระราม 3', 'ครูสมมุติ', 'คุณสมมติ นั่งข้างเตียง มีคนช่วย 0812345678', 'PT', 'Standard']);
for (let i = 1; i <= 6; i++) LOG.push(['d' + i, D(12, i * 3), K, 'พระราม 3', 'ครูสมมุติ', 'สมมติ ทดสอบ เดิน ครูสมมุติช่วย <b>', 'PT', i === 6 ? 'ไม่ได้ทำ' : 'Standard']);
LOG.push(['x1', D(12, 9), 'คนละสาขา · Victory', 'Victory', '', 'a', 'PT', 'Standard'], ['o1', D(12, 9), K, 'พระราม 3', '', 'a', 'OT', 'Standard']);
const sheet = v => ({v, getLastRow: () => v.length, getLastColumn: () => v[0].length, getMaxRows: () => 1000, setFrozenRows(){}, getDataRange(){ return this.getRange(1, 1, v.length, v[0].length); },
  getRange(r, c, h = 1, w = 1){ const g = {getValues: () => Array.from({length: h}, (_, i) => Array.from({length: w}, (_, j) => (v[r - 1 + i] || [])[c - 1 + j] ?? '')), getDisplayValues: () => g.getValues().map(x => x.map(String)), setNumberFormat: () => g, setValue(x){ return g.setValues([[x]]); }, setValues(a){ a.forEach((x, i) => { v[r - 1 + i] = v[r - 1 + i] || []; x.forEach((y, j) => v[r - 1 + i][c - 1 + j] = y); }); return g; }}; return g; }});
const tabs = {'บันทึกกายภาพ': sheet(LOG), 'แผนกายภาพ': sheet([['ผู้ป่วย', 'อายุ', 'การวินิจฉัย', 'ผลประเมินแรกรับ'], [K, '80', 'ขาอ่อนแรง', 'ยืนไม่ได้']]), 'ผู้ป่วย': sheet([['รหัสผู้ป่วย', 'ชื่อผู้ป่วย', 'สาขา'], [K, 'สมมติ ทดสอบ', 'พระราม 3']]),
  Web_Users: sheet([['LineUserId','LineName','ชื่อ','บทบาท','สาขา','สถานะ'], ['U1','a','หัวหน้าหนึ่ง','หัวหน้า','พระราม 3','approved'], ['U2','b','น้อง','นักกายภาพ','','approved'], ['U4','d','ซีเอส','CS','','approved'], ['U3','c','รอ','หัวหน้า','','pending']])};
let sent = [], answer;
const S = {console, JSON, Date, PropertiesService: {getScriptProperties: () => ({getProperty: k => k === 'ANTHROPIC_API_KEY' ? 'k' : null})}, CacheService: {getScriptCache: () => ({get: () => null, put(){}})}, LockService: {getScriptLock: () => ({waitLock(){}, releaseLock(){}})},
  Utilities: {formatDate: (d, z, f) => { const s = new Date(+d + 7 * 3600e3).toISOString(); return f.length > 10 ? s.slice(0, 16).replace('T', ' ') : s.slice(0, f.length); }},
  SpreadsheetApp: {flush(){}, openById: () => ({getSheetByName: n => tabs[n] || null, insertSheet: n => tabs[n] = Object.assign(sheet([[]]), {getRange: (a => function(r, ...x){ return typeof r === 'string' ? {setNumberFormat(){}} : a.call(this, r, ...x); })(sheet([[]]).getRange)})})},
  UrlFetchApp: {fetchAll: q => q.map(x => { sent.push(x.payload); return {getResponseCode: () => 200, getContentText: () => JSON.stringify({stop_reason: 'end_turn', usage: {input_tokens: 1, output_tokens: 1}, content: [{type: 'text', text: JSON.stringify(answer)}]})}; })}, userRow_: () => null};
// แท็บใหม่: getRange ต้องเขียนลงชุดข้อมูลเดียวกัน
S.SpreadsheetApp.openById = () => ({getSheetByName: n => tabs[n] || null, insertSheet(n){ const t = sheet([[]]), g = t.getRange; t.getRange = function(r, ...x){ return typeof r === 'string' ? {setNumberFormat(){}} : g.call(t, r, ...x); }; return tabs[n] = t; }});
vm.createContext(S); vm.runInContext(rd('cupcheck-ShiftAi.gs') + '\n' + rd('cupcheck-PtMonth.gs'), S);
const R = (o, u = 'U1') => S.pm_({sub: u}, Object.assign({br: 'พระราม 3', ym: '2026-12'}, o));
assert(!R({}, 'U3').ok); assert(!S.pm_(null, {}).ok); assert(!R({br: 'Victory'}).ok); assert(!R({ym: '2026-13'}).ok);
let l = R({sub: 'list'}); assert.equal(l.list.length, 1); assert.equal(l.list[0].n, 5); assert.equal(l.list[0].off, 1); assert(!l.list[0].st);
const mk = f => Array.from({length: 10}, (_, i) => f(i));
answer = {logs: mk(i => i < 5 ? {i, lv: 2, aw: 1, did: ['sit']} : {i, lv: i === 9 ? 6 : 5, aw: 1, did: ['walk']}), month: 5, text: 'เดือนนี้เดินได้โดยมีคนช่วย เดือนก่อนยังนั่งข้างเตียง', next: 'ฝึกเดินให้มั่นคงขึ้น'};
let a = R({sub: 'ai', keys: [K]}); assert.deepEqual([...a.done], [K]); const x = JSON.parse(sent[0]).messages[0].content;
assert(!/สมมติ|ทดสอบ|ครูสมมุติ|0812345678|<b>/.test(x), 'ชื่อหรือเบอร์หลุดไปถึง AI'); assert.equal((x.match(/<บันทึก /g) || []).length, 10);
let g = R({sub: 'get', k: K}); assert.equal(g.tk.join(), 'walk'); assert.equal(g.lv, 5); assert.equal(g.calc.plv, 2); assert.equal(g.calc.ev.length, 5); assert.equal(g.flag.length, 0); assert.equal(g.logs.length, 5);
const b = Object.fromEntries(g.calc.act.map(z => [z.k, z])); assert.deepEqual([b.walk.c, b.walk.p, b.walk.b, b.std.c, b.aw.b], [5, 0, 'ดีขึ้น', 5, 'ใกล้เดิม']);
assert.equal(R({sub: 'list'}).list[0].st, 'ร่าง'); assert.equal(R({sub: 'save', k: K, at: '2000', st: 'อนุมัติ', s: 'a'}).code, 'stale'); assert(!R({sub: 'save', k: K, st: 'อนุมัติ', s: ' '}).ok);
const ck = () => assert(R({sub: 'save', k: K, lv: 4, s: 'ก', st: 'ตรวจแล้ว'}, 'U2').ok);
assert(!R({}, 'U4').ok); assert(!R({sub: 'save', k: K, s: 'ก', st: 'อนุมัติ'}).ok, 'ยังไม่ตรวจ อนุมัติไม่ได้'); assert(!R({sub: 'save', k: K, s: 'ก', st: 'อนุมัติ'}, 'U2').ok);
ck(); assert.equal(R({sub: 'ai', keys: [K], redo: 1}).done.length, 0, 'ตรวจแล้วห้าม AI ทับ'); assert(!R({sub: 'save', k: K, s: 'ก', st: 'ข้าม'}, 'U2').ok);
assert(R({sub: 'save', k: K, lv: 4, s: 'ก', st: 'ส่งกลับ', note: 'ดูขั้นอีกที'}).ok); g = R({sub: 'get', k: K}, 'U2'); assert.equal(g.note, 'ดูขั้นอีกที'); assert.equal(g.ck, ''); ck(); assert.equal(R({sub: 'get', k: K}).ck, 'น้อง');
assert(R({sub: 'save', k: K, lv: 4, s: 'เดือนนี้ลุกยืนได้', nx: '', st: 'อนุมัติ', tk: ['walk', 'zz', 'str'], pc: 'ระวังล้ม'}).ok); g = R({sub: 'get', k: K}); assert.equal(g.lv, 4); assert.equal(g.tk.join(), 'str,walk'); assert.equal(g.by, 'หัวหน้าหนึ่ง'); assert.equal(g.st, 'อนุมัติ'); assert.equal(g.ck, 'น้อง'); assert(!R({sub: 'save', k: K, s: 'ก', st: 'ร่าง'}, 'U2').ok);
const card = JSON.parse(tabs['กายภาพ_สรุปเดือน'].v[1][11]).card; assert.equal(card.care, false); assert.equal(card.lv, 4); assert.equal(card.pc, 'ระวังล้ม'); assert.equal(card.tk.join(), 'ยืดเหยียดกล้ามเนื้อ,ฝึกเดิน');
assert.equal(R({sub: 'ai', keys: [K], redo: 1}).done.length, 0, 'อนุมัติแล้วห้าม AI ทับ'); assert.equal(tabs['กายภาพ_สรุปเดือน'].v.length, 2);
// ประโยคที่มีตัวเลข/คำแนะนำ → ใช้ประโยคสำเร็จรูป · อ่านไม่ครบ = ไม่เก็บ
R({sub: 'save', k: K, lv: 4, s: 'a', st: 'ร่าง'}); answer.text = 'เดือนนี้เดินได้ 5 เมตร'; R({sub: 'ai', keys: [K], redo: 1}); g = R({sub: 'get', k: K}); assert.equal(g.s, 'เดือนนี้ฝึกเดิน มีคนดูแล ดีขึ้นจากเดือนก่อน'); assert(g.flag.includes('ประโยคเป็นแบบสำเร็จรูป'));
answer.logs.pop(); assert.equal(R({sub: 'ai', keys: [K], redo: 1}).bad.length, 1);
// เดือนถัดไปใช้ป้ายเดิมของเดือนก่อน ไม่ส่งบันทึกเก่าให้ AI ซ้ำ
LOG.push(['j1', new Date(Date.UTC(2027, 0, 2, 5)), K, 'พระราม 3', '', 'เดิน', 'PT', 'Standard']); answer = {logs: [{i: 0, lv: 5, aw: -1, did: ['walk']}], month: 5, text: 'เดือนนี้เดินได้', next: 'ฝึกเดิน'}; sent = [];
assert.equal(R({sub: 'ai', ym: '2027-01', keys: [K]}).done.length, 1); assert.equal((sent[0].match(/<บันทึก i/g) || []).length, 1); g = R({sub: 'get', ym: '2027-01', k: K}); assert.equal(g.calc.pn, 5); assert(g.flag.includes('ทำแค่ 1 ครั้ง'));
assert.equal(S.pmTrim_('ประวัติ '.repeat(150) + 'วันนี้ ฝึกนั่ง').slice(0, 6), 'วันนี้');
assert(S.pmIsCare_(0, 1) && S.pmIsCare_(1, null) && !S.pmIsCare_(1, 3) && !S.pmIsCare_(4, 0));
// Progress note: เขียนได้ไม่ต้องมีร่างสรุป ส่งซ้ำไม่เกิดแถวซ้ำ แก้ได้เฉพาะคนเขียนกับหัวหน้า ข้ามสาขา/CS ไม่ได้
tabs.Web_Users.v.push(['U5','e','น้องสอง','นักกายภาพ','พระราม 3','approved']); const N1 = {sub: 'note', k: K, id: 'abcd12345', fm: {s: ' ปวด  ลดลง', wk: '30 ม.', g1: 'เดินเอง', zz: 'x'}};
let nt = R(N1, 'U2'); assert(nt.ok); assert.equal(JSON.stringify(nt.notes[0].fm), '{"s":"ปวด ลดลง","wk":"30 ม.","g1":"เดินเอง"}'); assert.equal(nt.notes[0].by, 'น้อง'); assert.equal(R(N1, 'U2').notes.length, 1);
assert(!R(N1, 'U5').ok); assert(R({sub: 'note', k: K, id: 'abcd12345', fm: {s: 'หัวหน้าแก้'}}).ok); nt = R({sub: 'notes', k: K, plan: 1}, 'U5'); assert.equal(nt.notes[0].fm.s, 'หัวหน้าแก้'); assert.equal(nt.notes[0].by, 'น้อง'); assert.equal(nt.notes[0].ed, false);
assert.equal(JSON.stringify(nt.plan), '[["การวินิจฉัย","ขาอ่อนแรง"],["ผลประเมินแรกรับ","ยืนไม่ได้"]]'); R({sub: 'note', k: K, id: 'zzzz99999', fm: {p: 'ฝึกต่อ'}}, 'U5'); assert.equal(R({sub: 'notes', k: K}).notes.map(x => x.id).join(), 'zzzz99999,abcd12345'); assert.equal(R({sub: 'get', k: K}).notes[0].id, 'zzzz99999');
assert(!R(N1, 'U4').ok); assert(!R({sub: 'note', k: K, id: 'qqqq11111', fm: {g1: 'ก'}}).ok); assert(!R({sub: 'note', k: 'ก · Victory', id: 'qqqq11111', fm: {s: 'ก'}}).ok); assert(!R({sub: 'note', k: K, id: 'qqqq11111', fm: {s: 'ก'.repeat(1001)}}).ok);
console.log('ผ่านทั้งหมด');
// การ์ด LINE: ครบทุกส่วน ไม่มีข้อความว่าง (LINE ปฏิเสธ) ไม่บอกจำนวนครั้ง · เว็บทดสอบและคนที่ยังไม่อนุมัติ/ส่งแล้ว ส่งไม่ได้
const P = {console, JSON, LockService: S.LockService, Utilities: S.Utilities, PT_THM: ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'], ptNk_: s => String(s).replace(/\s+/g, ''), rosLog_(){}, ptFamTo_: () => ({name: 'สมมติ ทดสอบ'}), calls: [], ptRelayCall_(br, b){ P.calls.push(b); return {ok: true, n: 2, sent: 2}; }, SpreadsheetApp: S.SpreadsheetApp};
vm.createContext(P); vm.runInContext(rd('supply-api-PtMon.gs'), P);
const send = o => P.pmonSend_(Object.assign({ym: '2026-12', k: K}, o), {name: 'ห'}, 'พระราม 3', 'สมมติ ทดสอบ');
assert(!send({test: 1}).ok); assert(!send({}).ok, 'ยังไม่อนุมัติ');
assert(R({sub: 'save', k: K, lv: 5, s: 'ก', st: 'ตรวจแล้ว'}, 'U2').ok); assert(R({sub: 'save', k: K, lv: 5, s: 'เดือนนี้เดินได้', nx: 'ฝึกเดิน', tk: ['walk'], pc: 'ระวังล้ม', st: 'อนุมัติ'}).ok); assert.equal(send({}).sent, 2); assert(!send({}).ok, 'ห้ามส่งซ้ำ'); assert.equal(P.calls.length, 1);
assert.equal(R({sub: 'save', k: K, s: 'x', st: 'ร่าง'}).ok, false, 'ส่งแล้วแก้ไม่ได้');
const fx = P.calls[0].flex, tx = []; (function w(o){ if (o && typeof o === 'object'){ if (o.type === 'text') tx.push(o.text); Object.values(o).forEach(w); } })(fx);
assert(tx.every(t => typeof t === 'string' && t.trim())); ['ฝึกเดิน มีคนดูแล', 'ขั้นต่อไป', '✓ ฝึกเดิน', 'ระวังล้ม', 'ธ.ค. ตอนนี้', 'พ.ย.'].forEach(t => assert(tx.includes(t), t)); assert(!tx.some(t => /ครั้ง/.test(t))); assert(JSON.stringify(fx).length < 30000);
const jan = P.pmonFlex_('ก', {ym: '2027-01', s: 'ก', nx: '', lv: 0, plv: null, care: true, bars: [{l: 'x', c: 0, cn: 5, p: 0, pn: 0, b: ''}], tk: [], pc: ''}); assert(!JSON.stringify(jan).includes('ตอนนี้ทำได้'));
console.log('การ์ด LINE ผ่าน');
// อ่านเร็ว (Sheets API: วันที่เป็นเลข แถวท้ายไม่เต็ม) ต้องได้ผลเท่าการอ่านแบบเดิม
const slow = JSON.stringify(R({sub: 'list'}).list), ser = v => v instanceof Date ? (+v + 7 * 3600e3) / 864e5 + 25569 : v; let used = 0;
S.Sheets = {Spreadsheets: {Values: {batchGet: () => { used++; return {valueRanges: [{values: LOG.map(r => r.slice(0, 4).map(ser))}, {values: LOG.map(r => r.slice(6, 8))}, {values: tabs['กายภาพ_สรุปเดือน'].v.slice(1)}]}; }}}};
assert.equal(JSON.stringify(R({sub: 'list'}).list), slow); assert.equal(used, 1); console.log('อ่านเร็วผ่าน');
// ตั้งเวลา: ทำเฉพาะวันที่ 1 ตี 1-9 โมง · ร่างเดือนก่อน เฉพาะคนที่ยังไม่มีร่างและยังทำอยู่ท้ายเดือน
{ let now, ask = []; S.Utilities = {formatDate: () => now}; S.pmList_ = (br, ym) => ({list: [{k: br + ym, last: '2026-12-28'}, {k: 'มีร่างแล้ว', st: 'ร่าง', last: '2026-12-28'}, {k: 'หยุดไปแล้ว', last: '2026-12-10'}]}); S.pmAi_ = (br, ym, q) => ask.push(...q.keys);
  for (now of ['2027-01-02-05', '2027-01-01-00', '2027-01-01-10', '2027-01-31-05']) S.pmMonthly(); assert.equal(ask.length, 0);
  now = '2027-01-01-05'; S.pmMonthly(); assert.deepEqual(ask, ['Victory2026-12', 'ศรีนครินทร์2026-12', 'พระราม 32026-12']); console.log('ตั้งเวลาผ่าน'); }
