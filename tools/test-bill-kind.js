// node tools/test-bill-kind.js [หน้า index.html] : ป้าย/ปุ่มกรอง รายเดือน-กายภาพ ในหน้าร่างบิล (ชื่อสมมติ)
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const s = fs.readFileSync(process.argv[2] || 'app/index.html', 'utf8');
const a = s.indexOf('var BILL = {'), b = s.indexOf('function billOpen(', a);
const root = {innerHTML: ''}, esc = x => String(x == null ? '' : x);
const c = vm.createContext({root, esc, ls: () => null, sub: () => 'u', nm: () => '', thd: x => x, money: n => Number(n).toLocaleString('en-US'), r2: x => Math.round(x * 100) / 100, HOMEP: '', THM: Array(12).fill('ม.ค.'), TABS: [], SUP: 'x', post: () => new Promise(() => {}), draw(){}, names: () => '',
  $: () => root, window: {scrollTo(){}, addEventListener(){}}, setTimeout, location: {hash: '#bill', pathname: '/', search: ''}, history: {pushState(){}, replaceState(){}}, console, billDetail(){}, billOpen(){}});
vm.runInContext(s.slice(a, b), c);
const d = (id, room, branch, status, amount, x) => Object.assign({id, room, branch, status, name: 'ทดสอบ', issueBy: '2027-01-05', lines: [{text: 'x', amount}], flags: []}, x);
c.BILL.list = [d('PT-1', 'A1', 'พระราม 3', 'pending', 100), d('M-1', 'A2', 'พระราม 3', 'pending', 2000), d('X-1', 'A3', 'Victory', 'pending', 30, {kind: 'physio'}), d('M-2', 'A4', 'Victory', 'issued', 5)];
const see = () => { c.billDraw(); return {n: (root.innerHTML.match(/class="bl"/g) || []).length, pt: (root.innerHTML.match(/class="tg pt"/g) || []).length, t: root.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')}; };
c.BILL.k = 'physio'; c.openBill();
let r = see(); assert.equal(c.BILL.k, 'all'); assert.deepEqual([r.n, r.pt], [3, 2]); assert.match(r.t, /ทุกชนิด 3 รายเดือน 1 🦵 กายภาพ 2/); assert.match(r.t, /รอตรวจ 3 ใบ · 2,130/);
c.BILL.k = 'physio'; r = see(); assert.deepEqual([r.n, r.pt], [2, 2]); assert.match(r.t, /รอตรวจ 2 ใบ · 130/); assert.match(r.t, /ออกบิลแล้ว 0/);
c.BILL.k = 'month'; r = see(); assert.deepEqual([r.n, r.pt], [1, 0]);
c.BILL.k = 'all'; c.BILL.br = 'Victory'; r = see(); assert.match(r.t, /ทุกชนิด 1 รายเดือน 0 🦵 กายภาพ 1/);
c.BILL.br = 'all'; c.BILL.f = 'issued'; r = see(); assert.deepEqual([r.n, r.pt], [1, 0]);
console.log('ok');
