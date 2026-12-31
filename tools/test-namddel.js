// node tools/test-namddel.js — ลบรายการให้ยา/อาหารที่ลงผิด (ข้อมูลสมมติ)
const vm = require('vm'), fs = require('fs'), path = require('path'), assert = require('assert');
const D = s => new Date(s.replace(' ', 'T') + ':00+07:00'), A = 'ทดสอบ หนึ่ง', B = 'ทดสอบ สอง';
const NOW = Date.now(), ago = h => new Date(NOW - h * 36e5), wall = t => new Date(+t + 7 * 36e5).toISOString().slice(0, 16).replace('T', ' ');
class Sh { constructor(h, r){ this.v = [h].concat(r || []); } getLastRow(){ return this.v.length; } appendRow(r){ this.v.push(r); } setFrozenRows(){} deleteRow(r){ this.v.splice(r - 1, 1); }
  getRange(r, c, n = 1, m = 1){ const v = this.v; return { getValue:() => v[r - 1][c - 1], getValues:() => Array.from({length:n}, (_, i) => v[r - 1 + i].slice(c - 1, c - 1 + m)), setValues:a => a.forEach((q, i) => { v[r - 1 + i] = q; }), setValue:x => { v[r - 1][c - 1] = x; } }; } }
let tabs, sys, off = '';
const ctx = { console, TZ:'', DVTZ:'', BRANCH:'Victory', LockService:{getScriptLock:() => ({waitLock(){}, releaseLock(){}})}, CacheService:{getScriptCache:() => ({removeAll(){}})}, PropertiesService:{getScriptProperties:() => ({getProperty:() => off})},
  NA_EDIT:{Meal_Log:{at:'เวลาบันทึก', by:'ผู้บันทึก', key:'ชื่อคนไข้'}, Med_Log:{at:'เวลาบันทึก', by:'ผู้ให้ยา', key:'ชื่อคนไข้'}},
  dvSS_:() => ({getSheetByName:n => tabs[n]}), ss_:() => ({getSheetByName:n => sys[n], insertSheet:n => (sys[n] = new Sh([]), sys[n].v = [], sys[n])}), dvHead_:s => s.v[0].slice(), dvIdx_:(h, n) => h.indexOf(n[0]), dvDate_:v => v instanceof Date ? v : null,
  dvTail_:s => s.v.slice(1).map((r, i) => Object.assign(r.slice(), {_row:i + 2})), dvSame_:() => false, dvCDel_(){}, naZoneStale_(){}, naWho_:m => m.n, naWall_:t => wall(t), naNowTxt_:() => wall(NOW), naEditLog_(){}, naHasId_:(s, c, id) => s.v.some(r => r[c] === id) };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, 'cupcheck-NaMealDel.gs'), 'utf8'), ctx);
const reset = () => { sys = {}; tabs = {
  Med_Log:new Sh(['ID', 'ชื่อคนไข้', 'เวลาบันทึก', 'มื้อ', 'ช่วง', 'ผู้ให้ยา'], [['m1', A, ago(1), 'กลางวัน', 'หลังอาหาร (After meal)', 'น้องหนึ่ง'], ['m2', A, ago(2), 'เช้า', 'หลังอาหาร (After meal)', 'น้องสอง'], ['m3', A, ago(30), 'เช้า', '', 'น้องหนึ่ง'], ['m4', B, ago(1), 'เช้า', '', 'น้องหนึ่ง'], ['m5', A, ago(100), 'เช้า', '', 'น้องหนึ่ง']]),
  Meal_Log:new Sh(['ID', 'ชื่อคนไข้', 'เวลาบันทึก', 'มื้อ', 'ผู้บันทึก'], [['f1', A, ago(1), 'เช้า', 'น้องหนึ่ง']])}; };
ctx.Date = Date; const NAu = {n:'น้องหนึ่ง'}, RN = {n:'พี่พยาบาล', approver:1}, run = (s, m, q) => ctx.naMealDel_(s, m, q), ids = t => tabs[t].v.slice(1).map(r => r[0]).join();
reset(); let j = run('mealrows', NAu, {tab:'Med_Log', name:A});
assert.strictEqual(j.tab, 'Med_Log'); assert.strictEqual(j.rows.map(r => r.id + (r.can ? '+' : '-')).join(), 'm1+,m2-,m3-'); assert.ok(/หลังอาหาร/.test(j.rows[0].slots));
assert.strictEqual(run('mealrows', NAu, {name:A}).rows.map(r => r.id).join(), 'f1');   // ไม่ส่ง tab = อาหาร (หน้าเว็บเก่า)
assert.ok(run('delmeal', NAu, {tab:'Med_Log', id:'m1', row:2, name:A}).ok); assert.strictEqual(ids('Med_Log'), 'm2,m3,m4,m5'); assert.strictEqual(ids('Meal_Log'), 'f1'); assert.strictEqual(sys.NA_DelLog.v[1][2], 'Med_Log');
assert.throws(() => run('delmeal', NAu, {tab:'Med_Log', id:'m2', name:A}), /ที่คุณบันทึกเอง/); assert.throws(() => run('delmeal', NAu, {tab:'Med_Log', id:'m3', name:A}), /24/); assert.throws(() => run('delmeal', NAu, {tab:'Med_Log', id:'m4', name:A}), /ไม่ใช่ของ/);
assert.throws(() => run('delmeal', RN, {tab:'Med_Log', id:'m5', name:A}), /3 วัน/); assert.throws(() => run('delmeal', RN, {tab:'Vitals_Log', id:'x'}), /ไม่ได้/);
assert.ok(run('delmeal', RN, {tab:'Med_Log', id:'m2', row:99, name:A}).ok); assert.strictEqual(run('delmeal', NAu, {tab:'Med_Log', id:'m1', name:A}).gone, 1);
ctx.naDelRestore_('m1'); assert.strictEqual(ids('Med_Log'), 'm3,m4,m5,m1'); off = '1'; assert.throws(() => run('mealrows', RN, {name:A}), /ปิด/);
console.log('ok');
