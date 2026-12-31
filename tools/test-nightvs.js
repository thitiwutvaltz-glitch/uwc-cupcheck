// node tools/test-nightvs.js — สัญญาณชีพของแต่ละเวรในรายงานประจำวัน (ข้อมูลสมมติ)
const vm = require('vm'), fs = require('fs'), path = require('path'), assert = require('assert');
const VH = ['ID', 'ชื่อคนไข้', 'เวลาวัด', 'เวร I/O', 'ความดันบน', 'ความดันล่าง', 'ชีพจร', 'หายใจ', 'ออกซิเจน', 'อุณหภูมิ', 'น้ำตาล DTX', 'น้ำเข้า (ml)', 'น้ำออก (ml)'];
const D = s => new Date(s.replace(' ', 'T') + ':00+07:00'), A = 'ทดสอบ หนึ่ง', edits = [];
let now = '2026-12-31 04:42', tabs;
class Sh { constructor(h, r){ this.v = [h].concat(r || []); } getLastRow(){ return this.v.length; } getLastColumn(){ return this.v[0].length; } getMaxRows(){ return 9999; }
  getRange(r, c, n = 1, m = 1){ const v = this.v; return { getValues:() => Array.from({length:n}, (_, i) => Array.from({length:m}, (_, j) => (v[r - 1 + i] || [])[c - 1 + j] ?? '')), getValue:() => v[r - 1][c - 1],
    setValue:x => { v[r - 1][c - 1] = x; }, setValues:a => a.forEach((q, i) => { v[r - 1 + i] = v[r - 1 + i] || []; q.forEach((x, j) => { v[r - 1 + i][c - 1 + j] = x; }); }), copyTo(){} }; } }
const fmt = (d, tz, f) => { const s = new Date(d.getTime() + 7 * 36e5).toISOString(); return f === 'yyyy-MM-dd' ? s.slice(0, 10) : s.slice(0, 16).replace('T', ' '); };
const ctx = { console, TZ:'Asia/Bangkok', DVTZ:'Asia/Bangkok', BRANCH:'Victory', Utilities:{formatDate:fmt}, CacheService:{getScriptCache:() => ({get:() => null, put(){}, remove(){}})},
  LockService:{getScriptLock:() => ({waitLock(){}, releaseLock(){}})}, SpreadsheetApp:{flush(){}, CopyPasteType:{}},
  dvSS_:() => ({getSheetByName:n => tabs[n] || null}), dvHead_:s => s.v[0].slice(), dvIdx_:(h, n) => { for (const x of n) if (h.indexOf(x) >= 0) return h.indexOf(x); return -1; },
  dvDate_:v => { if (v instanceof Date) return v; const m = /^(\d+)\/(\d+)\/(\d+)$/.exec(v); return m ? new Date(`${m[3]}-${m[1].padStart(2, 0)}-${m[2].padStart(2, 0)}T00:00:00+07:00`) : null; }, dvYmd_:d => fmt(d, '', 'yyyy-MM-dd'),
  dvNum_:v => v === '' || v == null ? null : Number(v), dvAddDay_:(d, n) => new Date(new Date(d + 'T00:00:00Z').getTime() + n * 864e5).toISOString().slice(0, 10),
  naNowTxt_:() => now, dvCDel_(){}, naBase_:() => ({people:[{n:A, z:'1A'}]}), naZone_(){}, naWho_:() => 'ผู้ทดสอบ', naNote_:s => String(s || ''), naPick_:x => x, naNum_:v => v === '' || v == null ? '' : Number(v), naEditLog_:(...a) => edits.push(a) };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, 'cupcheck-NaReport.gs'), 'utf8'), ctx);
ctx.rpLogAdd_ = () => {}; ctx.rpToday_ = () => now.slice(0, 10);
const RC = ctx.RP_COL, RH = ['ชื่อคนไข้', 'Zone', 'Date', 'รายงาน(Day/Night)'].concat(Object.values(RC));
const vs = (t, a) => ['x', A, D(t), ''].concat(a, ['', '', '']).slice(0, VH.length), DAY = [126, 93, 105, 20, 96, 36.5], NIGHT = [106, 75, 84, 18, 100, 36.6], PREV = [111, 70, 70, 16, 98, 36.1];
const reset = v => { tabs = {Vitals_Log:new Sh(VH, v), Log_Daily_Report:new Sh(RH)}; edits.length = 0; };
const K = ['sys', 'dia', 'pr', 'rr', 'o2', 't'], F = x => Object.fromEntries(K.map((k, i) => [k, x[i]])), Q = {ke:['ไม่มี'], food:'ทานได้ปกติ', bm:'2026-12-30', sleep:'ดี', mood:'ดี', nm:0, away:0};
const save = (f, s = 'N', fp) => ctx.rpSave_({}, {day:'2026-12-30', shift:s, name:A, f:{...Q, ...f}, fp}), pre = () => ctx.rpPre_(ctx.dvSS_(), {D:'2026-12-30', N:'2026-12-31'}, 3)['ทดสอบหนึ่ง'];
const row = () => { const r = tabs.Log_Daily_Report.v[1]; return K.map(k => r[RH.indexOf(RC[k])]); }, cell = k => tabs.Log_Daily_Report.v[1][RH.indexOf(RC[k])];
const measure = (t, a) => { now = t; tabs.Vitals_Log.v.push(vs(t, a)); return ctx.rpAfterVs_({}, A, {ok:true}); }, eq = (a, b, m) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b, m);

// 1 ค่าที่เติมให้: เวรใครเวรมัน
reset([vs('2026-12-30 05:10', PREV), vs('2026-12-30 15:56', DAY)]); assert.strictEqual(pre().D.sys, 126); assert.strictEqual(pre().N.sys, undefined, 'ดึกไม่หยิบค่าเช้า');
reset([vs('2026-12-30 05:10', PREV)]); assert.strictEqual(pre().D.sys, undefined, 'เช้าไม่หยิบค่าคืนก่อน');
reset([vs('2026-12-30 15:56', DAY), vs('2026-12-31 05:09', NIGHT)]); eq([pre().D.sys, pre().N.sys], [126, 106]);
// 2 ลงก่อนวัด → วัดแล้วเข้าเอง
reset([vs('2026-12-30 15:56', DAY)]); now = '2026-12-31 04:42'; assert.ok(save({}).ok); eq(row(), ['', '', '', '', '', '']); assert.ok(measure('2026-12-31 05:09', NIGHT).rp > 0); eq(row(), NIGHT); assert.strictEqual(tabs.Log_Daily_Report.v.length, 2); assert.strictEqual(edits.length, 1);
// วัดซ้ำในเวรเดียวกัน = ใช้ครั้งล่าสุด
measure('2026-12-31 06:20', [150, 90, 88, 18, 99, 37]); eq(row(), [150, 90, 88, 18, 99, 37]);
// หลัง 07:30 เป็นเวรเช้า ไม่ไปแก้รายงานดึก
measure('2026-12-31 08:00', DAY); eq(row(), [150, 90, 88, 18, 99, 37]);
// 3 หน้าเว็บเก่าที่ยังส่งค่าเช้ามา → วัดจริงแล้วเปลี่ยนให้
reset([vs('2026-12-30 15:56', DAY)]); now = '2026-12-31 04:42'; save(F(DAY)); measure('2026-12-31 05:09', NIGHT); eq(row(), NIGHT);
// 4 น้องพิมพ์เอง = ไม่แตะ
reset([vs('2026-12-30 15:56', DAY)]); now = '2026-12-31 04:42'; save(F([120, 80, 77, 19, 97, 36.8])); measure('2026-12-31 05:09', NIGHT); eq(row(), [120, 80, 77, 19, 97, 36.8]);
// 5 ติ๊กไม่ได้วัด แล้วมาวัด
reset([]); now = '2026-12-31 04:42'; save({nm:1}); assert.strictEqual(cell('nm'), true); measure('2026-12-31 05:09', NIGHT); eq(row(), NIGHT); assert.strictEqual(cell('nm'), false);
// 6 วัดระหว่างเปิดฟอร์มค้าง แล้วส่งช่องว่างมา
reset([vs('2026-12-31 05:09', NIGHT)]); now = '2026-12-31 05:20'; const r6 = save({}); eq(row(), NIGHT); assert.strictEqual(r6.f.sys, 106);
// 7 เวรจบแล้วยังไม่มีค่า = ต้องวัดหรือติ๊ก · ขาดบางช่องก็ยังบังคับ
reset([]); now = '2026-12-31 07:31'; assert.throws(() => save({}), /ยังไม่มีชีพจร/); now = '2026-12-31 04:42'; assert.throws(() => save({...F(NIGHT), rr:''}), /หายใจ/);
// 8 เวรเช้าแบบเดียวกัน · คนไม่อยู่ไม่แตะ · ไม่มีรายงาน/พลาด = การบันทึกค่ายังสำเร็จ
reset([vs('2026-12-30 05:10', PREV)]); now = '2026-12-30 13:00'; save({}, 'D'); measure('2026-12-30 15:56', DAY); eq(row(), DAY);
reset([]); now = '2026-12-31 04:42'; save({away:1, nm:1}); measure('2026-12-31 05:09', NIGHT); eq(row(), ['', '', '', '', '', '']);
reset([]); assert.ok(measure('2026-12-31 05:09', NIGHT).ok); assert.ok(measure('2026-12-30 22:00', NIGHT).ok); delete tabs.Log_Daily_Report; const w = console.warn; console.warn = () => {}; assert.ok(measure('2026-12-31 05:09', NIGHT).ok); console.warn = w;
console.log('สัญญาณชีพแยกเวร ผ่านทั้งหมด');
