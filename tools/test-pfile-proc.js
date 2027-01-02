/* แฟ้มคนไข้: การ์ดหัตถการขึ้นจากสำเนาก่อน แล้วแทนด้วยข้อมูลสด · เปิดรายชื่อแล้วเตรียมข้อมูลไว้ครั้งเดียว (ระบบจำลอง ชื่อสมมติ) · node tools/test-pfile-proc.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), html = fs.readFileSync(path.join(__dirname, '../app/index.html'), 'utf8'), wait = (ms) => new Promise((r) => setTimeout(r, ms)), log = []; let mode = 'ok';
const pg = (it) => ({ ok: true, items: [{ item: it, nurse: 'พยาบาล ก', date: '2027-01-01' }], due: [], rounds: [] });
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' }), ctx = await b.newContext({ viewport: { width: 360, height: 740 } }), errs = []; let bad = 0; const ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad = 1; };
  await ctx.route('**/*', async (r) => { const u = r.request().url();
    if (/\/proc\/api|api\.test/.test(u)) { const q = JSON.parse(r.request().postData() || '{}'), h = { 'access-control-allow-origin': '*' }; log.push((q.op || q.action) + (q.cached ? '+' : '') + (/proc\/api/.test(u) ? '@px' : ''));
      if (q.action === 'patient') { await wait(q.cached ? 30 : 1500); return r.fulfill({ headers: h, json: q.cached ? (mode === 'miss' ? { ok: true, miss: true } : pg('สำเนาเก่า')) : mode === 'err' ? { ok: false, error: 'ระบบล่ม' } : pg('ข้อมูลสด') }).catch(() => {}); }
      await wait(200); return r.fulfill({ headers: h, json: { ok: false, error: 'x' } }).catch(() => {}); }
    if (/sdk\.js/.test(u)) return r.fulfill({ contentType: 'text/javascript', body: "window.liff={init:()=>new Promise(()=>{}),isLoggedIn:()=>true,isInClient:()=>true,getIDToken:()=>'t',getDecodedIDToken:()=>({sub:'U1',name:'x',exp:9e9}),logout(){},login(){},getOS:()=>'ios'};" });
    if (/config\.js/.test(u)) return r.fulfill({ contentType: 'text/javascript', body: "window.APP_CONFIG={LIFF_ID:'x'};window.CUPCHECK_CONFIG={API_URL:'https://api.test/m'};window.PROC_CONFIG={API_URL:'https://api.test/x',PROXY:'/proc/api'};window.SUPPLY_CONFIG={API_URL:'https://api.test/x'}" });
    return u.startsWith('https://uwc.test/app/') ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }) : r.fulfill({ status: 204, body: '' }); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto('https://uwc.test/app/'); await p.waitForFunction(() => window.openP && window.liff);
  const open = (n, m) => { mode = m; log.length = 0; return p.evaluate((n) => { TABS = { med: 1, proc: 1 }; BR = 'Victory'; window.brPats = () => [{ app: 'สมมติ หนึ่ง', name: 'สมมติ หนึ่ง' }, { app: 'สมมติ สอง', name: 'สมมติ สอง' }]; openP(n); PTAB = 'h'; drawP(); }, n); }, card = () => p.locator('#pproc').innerText();
  await open('สมมติ หนึ่ง', 'ok'); await wait(400); let t = await card(); ok(/สำเนาเก่า/.test(t) && /กำลังอัปเดต/.test(t), 'สำเนาขึ้นก่อน พร้อมบอกว่ากำลังอัปเดต'); await wait(1600); t = await card(); ok(/ข้อมูลสด/.test(t) && !/สำเนาเก่า|กำลังอัปเดต/.test(t), 'ข้อมูลสดมาแทน');
  ok(log.filter((x) => x === 'patient@px').length === 1 && log.filter((x) => x === 'patient+@px').length === 1, 'ถามสดครั้งเดียว');
  await open('สมมติ สอง', 'miss'); await wait(400); ok(!/สำเนาเก่า/.test(await card()), 'ไม่มีสำเนา รอข้อมูลสดเหมือนเดิม'); await wait(1600); ok(/ข้อมูลสด/.test(await card()), 'ข้อมูลสดขึ้น');
  await p.evaluate(() => { PD = {}; }); await open('สมมติ หนึ่ง', 'err'); await wait(2100); t = await card(); ok(/สำเนาเก่า/.test(t) && /ยังโหลดข้อมูลล่าสุดไม่ได้/.test(t), 'ข้อมูลสดล้มเหลว บอกชัดว่าเป็นของเก่า');
  log.length = 0; await p.evaluate(() => { PCUR = null; DIET = {}; PFD = {}; PALL = true; drawAll(); drawAll(); }); await wait(1100); ok(log.filter((x) => x === 'diet').length === 1 && log.filter((x) => x === 'pfile').length === 1, 'เปิดรายชื่อ เตรียมข้อมูลครั้งเดียว ' + log.join());
  ok(!errs.length, 'ไม่มี error ' + errs.join('|')); await b.close(); process.exit(bad);
})().catch((e) => { console.error(e); process.exit(1); });
