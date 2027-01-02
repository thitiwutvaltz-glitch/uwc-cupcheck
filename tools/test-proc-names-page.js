/* หน้าหัตถการเมื่อได้รายชื่อจากฐานข้อมูล (มีแค่ชื่อ ไม่มีราคา) ก่อนข้อมูลจาก Google · ระบบจำลอง ชื่อสมมติ · node tools/test-proc-names-page.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), html = fs.readFileSync(path.join(__dirname, '../proc/index.html'), 'utf8'), T = 3000;
const day = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10), key = 'สมมติ หนึ่ง · Victory', wait = (ms) => new Promise((r) => setTimeout(r, ms)), log = [];
const names = { ok: true, cached: true, cachedAt: 1, names: 1, db: 1, today: '', patients: [{ key, name: 'สมมติ หนึ่ง', zone: '1 A', uwc: '' }], nurses: ['พยาบาล ก'], catalog: [{ name: 'ทำแผล', type: 'แผล', unit: 'ครั้ง', cycle: 0 }] };
const fresh = { ok: true, today: day, patients: [{ key, name: 'สมมติ หนึ่ง', zone: '1 A', uwc: 'x', away: false }], nurses: ['พยาบาล ก'], items: [], due: [], urgent: 3, catalog: [{ name: 'ทำแผล', type: 'แผล', unit: 'ครั้ง', cycle: 0, price: 150 }], me: { role: 'แอดมิน', name: 'สมมติ' } };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' }), ctx = await b.newContext({ viewport: { width: 360, height: 740 } }), errs = []; let bad = 0; const ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad = 1; };
  await ctx.route('**/*', async (r) => { const u = r.request().url();
    if (/\/proc\/api/.test(u)) { const q = JSON.parse(r.request().postData()); log.push(q.action + (q.cached ? '+' : '')); await wait(q.cached ? 30 : q.action === 'me' ? 300 : T);
      return r.fulfill({ json: q.action === 'me' ? (q.cached ? { ok: true, miss: true } : { ok: true, status: 'approved', name: 'สมมติ', role: 'แอดมิน', branches: ['Victory'] }) : q.action === 'boot' ? (q.cached ? names : fresh) : { ok: true, items: [], miss: true } }).catch(() => {}); }
    if (/sdk\.js/.test(u)) return r.fulfill({ contentType: 'text/javascript', body: "window.liff={init:async()=>{},isLoggedIn:()=>true,isInClient:()=>true,getIDToken:()=>'t',getDecodedIDToken:()=>({sub:'U1',name:'x',exp:9e9}),logout(){},login(){},getOS:()=>'ios'};" });
    if (/config\.js/.test(u)) return r.fulfill({ contentType: 'text/javascript', body: "window.PROC_CONFIG=window.APP_CONFIG={LIFF_ID:'x',API_URL:'https://uwc.test/proc/api',PROXY:'/proc/api'}" });
    return /\/app\/proc\/($|\?)/.test(u) ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }) : r.fulfill({ status: 204, body: '' }); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); const t0 = Date.now(); await p.goto('https://uwc.test/app/proc/');
  await p.waitForSelector('#hm', { timeout: 2500 }).catch(() => {}); let t = await p.locator('#app').innerText(); ok(Date.now() - t0 < T && /…/.test(t) && /กำลังอัปเดต/.test(t), 'หน้าแรกขึ้นก่อน Google ตอบ ตัวเลขยังเป็น … (' + (Date.now() - t0) + ' ms)');
  await p.evaluate(() => newVisit()); await p.evaluate(() => pickPatient('visit')); ok(/สมมติ หนึ่ง/.test(await p.locator('#ppl').innerText()), 'เลือกชื่อคนไข้ได้'); await p.evaluate((k) => setPatient(k, 'visit'), key);
  await p.evaluate(() => addItem('ทำแผล')); t = await p.locator('#app').innerText(); ok(/ทำแผล/.test(t) && !/บาท/.test(t), 'เลือกหัตถการได้ ยังไม่รู้ราคาจึงไม่แสดงยอด 0 บาท');
  await p.waitForFunction(() => DATA && !DATA.stale && DATA.urgent === 3, null, { timeout: 9000 }); ok(await p.evaluate(() => F.items.length === 1 && !!F.patient), 'ข้อมูลจาก Google มาแล้ว ฟอร์มที่กรอกไว้ไม่หาย'); await p.evaluate(() => drawVisit()); ok(/150/.test(await p.locator('#app').innerText()), 'ราคาขึ้นหลังข้อมูลจาก Google มา');
  ok(log.filter((x) => x === 'boot').length === 1 && !errs.length, 'ถาม Google ครั้งเดียว ไม่มี error ' + errs.join('|')); await b.close(); process.exit(bad);
})().catch((e) => { console.error(e); process.exit(1); });
