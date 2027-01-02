// node tools/test-recon-solo.js <NurseForms.gs> : ตรวจยากลับจาก รพ. คนเดียว (ข้อมูลสมมติ) · NurseForms.gs อยู่ใน Apps Script ไม่อยู่ใน repo
const vm = require('vm'), fs = require('fs'), assert = require('assert');
let rows; const ctx = {TZ:'Asia/Bangkok', BRANCH:'Rama3', console, Utilities:{formatDate:() => '02/01/2027 19:40'}, LockService:{getScriptLock:() => ({waitLock(){}, releaseLock(){}})},
  now_:() => '01/02/2027 19:40:00', table_:n => ({rows: n === 'Staff' ? ['N1','N2'].map(i => ({StaffID:i, StaffName:i, Role:'พยาบาล', Active:true})) : rows}), nurses_:() => [{id:'N1'},{id:'N2'}],
  writeCells_:(t, r, set) => Object.assign(t.rows[r], set)};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(process.argv[2], 'utf8'), ctx);
const P = 'Reconciliations_Images/abc12345.SourceDocPhoto.123456.jpg', reset = o => { rows = [Object.assign({_row:0, RecID:'r', Branch:'Rama3', CheckedBy:'N1', Status:'รอตรวจ', SourceDocPhoto:P, Note:''}, o)]; };
const go = (id, q) => ctx.nfReconVerify_({StaffID:id}, Object.assign({recId:'r'}, q)), S = {solo:1, cmp:1, fix:1};
reset(); assert.throws(() => go('N1'), /ไม่ใช่คนที่บันทึก/); assert.throws(() => go('N1', {solo:1, cmp:1}), /ติ๊ก/); assert.throws(() => go('N2', S), /เฉพาะคนที่บันทึก/); assert.strictEqual(rows[0].Status, 'รอตรวจ');
reset({SourceDocPhoto:''}); assert.throws(() => go('N1', S), /ต้องมีรูป/); assert.throws(() => go('N1', Object.assign({photo:'x/../y'}, S)), /รูปไม่ถูกต้อง/); go('N1', Object.assign({photo:P}, S)); assert.strictEqual(rows[0].SourceDocPhoto, P);
reset(); go('N1', S); assert.strictEqual(rows[0].Status, 'ตรวจคนเดียว'); assert.strictEqual(rows[0].VerifiedBy, 'N1'); assert.throws(() => go('N1', S), /ไปแล้ว/); assert.throws(() => go('N1'), /ไปแล้ว/);
go('N2'); assert.strictEqual(rows[0].Status, 'ยืนยันแล้ว'); assert.strictEqual(rows[0].VerifiedBy, 'N2'); assert.match(rows[0].Note, /เคยตรวจคนเดียว/); assert.throws(() => go('N1', S), /ยืนยันแล้ว/);
reset(); go('N2'); assert.strictEqual(rows[0].Status, 'ยืนยันแล้ว'); assert.strictEqual(rows[0].Note, '');
reset(); go('ADMIN', Object.assign({staffId:'N1'}, S)); assert.strictEqual(rows[0].Status, 'ตรวจคนเดียว'); reset({Branch:'Victory'}); assert.throws(() => go('N1', S), /ไม่พบ/);
console.log('recon solo ผ่านทั้งหมด');
