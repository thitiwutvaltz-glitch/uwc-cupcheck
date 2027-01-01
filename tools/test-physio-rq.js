// node tools/test-physio-rq.js · ฟอร์มบันทึกกายภาพเลือกชนิด/เวลาตามตาราง (ชื่อสมมติทั้งหมด)
const fs = require('fs'), assert = require('assert'), path = require('path');
const h = fs.readFileSync(path.join(__dirname, '../physio/index.html'), 'utf8');
const src = h.slice(h.indexOf('const RQ = {}'), h.indexOf('function renderRecord(){'));
const D = '2027-01-03', q = (n, t, k, m, e, s, lg) => ({d: D, t, p: 'A', n, k, m, e: e ? 1 : 0, s: s || 'คิว', lg: lg ? 1 : 0});
const env = new Function('L', 'logs', 'ob', `
  let F = null, BRANCH = 'B', DATA = {today:'${D}', logs, patients:[{key:'คุณสมมติ หนึ่ง · 1'},{key:'คุณสมมติ สอง · 2'},{key:'คุณทดลอง ดี · 3'}]}, PCACHE = {}, GA_CF = null;
  const KIND_TH = ${h.match(/KIND_TH = (\{[^}]*\})/)[1]}, BR_TH = {B:'สาขา'}, OB = {items: ob}, box = {}, $ = () => box, esc = x => String(x), nameOf = k => k.split(' · ').slice(0, -1).join(' · '), document = {querySelectorAll: () => []}, ymdLocal = () => '${D}';
  ${src}
  RQ['สาขา|2027-01'] = {at: Date.now(), L};
  return (o) => { F = Object.assign({id:'n', mode:'new', date:'${D}', kind:'PT', fmt:'Standard'}, o); rqApply(); return F.kind + '|' + F.fmt + '|' + box.innerHTML; };`);
const K1 = 'คุณสมมติ หนึ่ง · 1', K3 = 'คุณทดลอง ดี · 3';
const run = (L, o, logs, ob) => env(L, logs || [], ob || [])(Object.assign({patient: K1}, o));
const is = (r, want) => assert(r.startsWith(want), r);
is(run([q('สมมติ หนึ่ง', '09.00', 'OT', 30, 1)]), 'OT|Extra (30 นาที)');
is(run([q('คุณสมมติ หนึ่ง', '09.00', 'OT', 20, 0)]), 'OT|Standard');
is(run([q('คุณสมมติ หนึ่ง', '09.00', 'PT', 20, 1)]), 'PT|Extra (20 นาที)');
is(run([q('คุณสมมติ หนึ่ง', '09.00', 'PT', 60, 1)]), 'PT|Extra (60 นาที)');
is(run([q('คุณสมมติ สอง', '09.00', 'PT', 60, 1)]), 'PT|Standard|ไม่มีคิว');             // คนละนามสกุล
is(run([q('สมมติ', '09.00', 'PT', 60, 1)]), 'PT|Standard|ไม่มีคิว');                    // ชื่อซ้ำสองคน ไม่เดา
is(run([q('ทดลอง', '09.00', 'PT', 60, 1)], {patient: K3}), 'PT|Extra (60');              // ไม่มีนามสกุล คนเดียว
const two = [q('คุณสมมติ หนึ่ง', '15.00', 'PT', 30, 1), q('คุณสมมติ หนึ่ง', '09.00', 'OT', 20, 0)];
is(run(two), 'OT|Standard');
is(run(two, {}, [{id: 'a', patient: K1, kind: 'OT', fmt: 'Standard'}]), 'PT|Extra (30');
is(run(two, {}, [{id: 'a', patient: K1, kind: 'PT', fmt: 'Extra (30 นาที)'}]), 'OT|Standard'); // ทำคิวหลังก่อน
is(run(two, {}, [], [{action: 'saveLog', data: {id: 'b', patient: K1, date: D, kind: 'OT', fmt: 'Standard'}}]), 'PT|Extra (30');
is(run(two, {kind: 'PT', tk: 1}), 'PT|Extra (30');                                       // เลือกชนิดเอง เวลาตามคิวชนิดนั้น
assert(/ไม่ตรงกับตาราง/.test(run(two, {fmt: 'Extra (60 นาที)', tf: 1})));
assert(/ไม่ตรงกับตาราง/.test(run([two[1]], {kind: 'PT', tk: 1})));
assert(!/ไม่ตรง/.test(run(two, {kind: 'PT', tk: 1}) + run(two, {fmt: 'ไม่ได้ทำ', tf: 1}) + run(two)));                       // เลือกเอง ไม่ทับ แค่เตือน
is(run(two, {fmt: 'ไม่ได้ทำ', tf: 1}), 'OT|ไม่ได้ทำ');
is(run([q('คุณสมมติ หนึ่ง', '', 'PT', 20, 0, 'สำรอง'), q('คุณสมมติ หนึ่ง', '10.00', 'PT', 30, 1)]), 'PT|Extra (30');
is(run([q('คุณสมมติ หนึ่ง', '10.00', 'PT', 30, 1, 'คิว', 1)]), 'PT|Standard|คิวใน');
is(run(two, {mode: 'edit', kind: 'PT', fmt: 'Standard'}), 'PT|Standard');
console.log('ok');
