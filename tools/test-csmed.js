// node tools/test-csmed.js — สิทธิ์ CS ในระบบยา (ข้อมูลสมมติ)
const vm = require('vm'), fs = require('fs'), path = require('path'), assert = require('assert');
const med = { nurse:{Status:'approved', StaffID:'N1', StaffName:'พ'}, adm:{Status:'approved', StaffID:'ADMIN', StaffName:'อ'}, blk:{Status:'blocked'}, pend:{Status:'pending'} };
const H = ['LineUserId','LineName','ชื่อ','บทบาท','สาขา','สถานะ'];
const SH = { sup:[H,['cs1','x','ซีเอสหนึ่ง','CS','Victory','approved'],['cs3','x','ซีเอสสาม','CS','','approved'],['csw','x','รอ','CS','','pending'],['blk','x','ปิด','CS','','approved'],['pend','x','ควบ','CS','ศรีนครินทร์, พระราม 3','approved'],['ds','x','ปลด','CS','','disabled'],['nurse','x','พ','CS','','approved']],
  proc:[H,['p1','x','จากหัตถการ','CS','ศรีนครินทร์','approved'],['pn','x','พยาบาล','พยาบาล','','approved'],['csw','x','รอ','CS','','approved']] };
const calls = [], f = n => (...a) => { calls.push([n, a]); return {ok:true, fn:n}; }, store = {};
const ctx = { ELOG_U:null, NA_SUP_ID:'sup', AU_PROC_ID:'proc', BRANCH:'Victory', BRANCHES:{Srinakarin:{th:'ศรีนครินทร์'}, Victory:{th:'อนุสาวรีย์'}, Rama3:{th:'พระราม 3'}}, console,
  userRow_: s => med[s] || null, rxResidents_:f('res'), rxMeds_:f('meds'), rxRecent_:f('recent'), medSheet_:f('sheet'), doctor_:f('doctor'),
  CacheService:{getScriptCache:() => ({get:k => store[k] || null, put:(k, v) => { store[k] = v; }})},
  SpreadsheetApp:{openById:id => ({getSheetByName:() => ({getDataRange:() => ({getDisplayValues:() => SH[id]})})})} };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, 'cupcheck-CsMed.gs'), 'utf8'), ctx);
const go = (sub, req) => { const u = ctx.csUser_({sub, name:'L'}, req); return u ? ctx.csRun_(u, req) : null; };
const J = x => JSON.parse(JSON.stringify(x));
assert.deepStrictEqual(J(go('cs1', {action:'me'})), {ok:true, status:'cs', name:'ซีเอสหนึ่ง', brs:['Victory']});
assert.strictEqual(go('cs3', {action:'me'}).brs, null);
assert.deepStrictEqual(J(go('pend', {action:'me'}).brs), ['Srinakarin','Rama3']);
assert.deepStrictEqual(J(go('p1', {action:'me'}).brs), ['Srinakarin']);
for (const s of ['csw','blk','ds','pn','none','nurse','adm']) assert.strictEqual(go(s, {action:'me'}), null, s);
for (const a of ['rxResidents','rxMeds','rxRecent','medSheet']) assert.ok(go('cs1', {action:a, cs:1}).ok, a);
assert.ok(go('cs1', {action:'doctor', op:'sum', cs:1, name:'ก'}).ok); assert.strictEqual(go('cs1', {action:'doctor', op:'sum'}), null);
calls.length = 0;
for (const a of ['list','receive','photo','submit','prepDone','rxPhoto','rxSave','cupSync','rxCancel','rxAddPhoto','rxCatalog','rxAddMed','rxStopMed','rxChangeMed','rxDocStop','rxUnstop','webView','nurseForm','adminForm','adminTable','toString','constructor']) for (const s of ['cs1','adm']) assert.strictEqual(go(s, {action:a, cs:1}).ok, false, a);
for (const op of ['pfile','vitals','care','notrec','diet','weight','assess','elog','supreq','lowfam','', undefined]) assert.strictEqual(go('cs1', {action:'doctor', op, cs:1}).ok, false);
assert.strictEqual(calls.length, 0);
// นัดพบแพทย์ (30/12/2569): ทำได้ในสาขาตัวเอง ส่งต่อเฉพาะช่องที่ใช้ และประวัติการแก้ไขขึ้นชื่อ CS
for (const op of ['appts','people','save','del']){ assert.ok(go('cs1', {action:'doctor', op, cs:1, id:'x', name:'ก', date:'2027-01-04', back:'2027-01-04 10:00'}).ok, op); assert.strictEqual(go('cs1', {action:'doctor', op}), null); }
assert.deepStrictEqual(J(calls[2][1][1]), {op:'save', id:'x', name:'ก', date:'2027-01-04'}); assert.strictEqual(calls[2][1][0].StaffName, 'ซีเอสหนึ่ง'); assert.strictEqual(ctx.ELOG_U.StaffName, 'ซีเอสหนึ่ง');
for (const s of ['csw','blk','ds','pn','none','nurse']) for (const op of ['appts','save','del']) assert.strictEqual(go(s, {action:'doctor', op, cs:1}), null, s);
calls.length = 0; ctx.BRANCH = 'Srinakarin'; for (const op of ['appts','people','save','del']) assert.strictEqual(go('cs1', {action:'doctor', op, cs:1}).ok, false); assert.strictEqual(calls.length, 0);
ctx.BRANCH = 'Rama3'; assert.strictEqual(go('cs1', {action:'medSheet', cs:1}).ok, false); assert.ok(go('cs3', {action:'medSheet', cs:1}).ok);
assert.strictEqual(go('nurse', {action:'medSheet', cs:1}), null); assert.strictEqual(go('cs1', {action:'na'}), null);
console.log('CsMed ผ่านทั้งหมด');
