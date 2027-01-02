/* ระบบยา: เปิดเมนูงานพยาบาลแล้วขอ 3 รายการที่ช้าไว้ก่อน (ระบบจำลอง ชื่อสมมติ) · node tools/test-med-ahead.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), html = fs.readFileSync(path.join(__dirname, '../med/index.html'), 'utf8'), wait = (ms) => new Promise((r) => setTimeout(r, ms)); let log = [], ver = 1, slow = 1500;
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' }), ctx = await b.newContext({ viewport: { width: 360, height: 740 } }), errs = []; let bad = 0; const ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad = 1; };
  await ctx.route('**/*', async (r) => { const u = r.request().url();
    if (/api\.test/.test(u)) { const q = JSON.parse(r.request().postData() || '{}'), k = q.action + '.' + (q.op || ''), v = ver; log.push(k + '@' + q.branch); let j = { ok: false, error: 'x' };
      if (k === 'me.') j = { ok: true, status: 'approved', name: 'พยาบาล ก', branches: ['Victory', 'Rama3'], role: 'พยาบาล' };
      if (/^nurseForm|^doctor/.test(k)) await wait(slow);
      if (k === 'nurseForm.list') j = { ok: true, residents: [{ id: 'R1', name: 'สมมติ รุ่น' + v, room: '1', adl: {}, sections: {}, status: {} }], nurses: [] };
      if (k === 'nurseForm.countHome') j = { ok: true, items: [], nurses: [], v };
      if (k === 'doctor.lowfam') j = { ok: true, ppl: [], v };
      return r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: j }).catch(() => {}); }
    if (/sdk\.js/.test(u)) return r.fulfill({ contentType: 'text/javascript', body: "window.liff={init:()=>Promise.resolve(),isLoggedIn:()=>true,isInClient:()=>true,getIDToken:()=>'t',getDecodedIDToken:()=>({sub:'U1',name:'x',exp:9e9}),logout(){},login(){},getOS:()=>'ios'};" });
    if (/config\.js/.test(u)) return r.fulfill({ contentType: 'text/javascript', body: "window.CUPCHECK_CONFIG={API_URL:'https://api.test/m',LIFF_ID:'x'};" });
    return u.startsWith('https://uwc.test/med/') ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }) : r.fulfill({ status: 204, body: '' }); });
  await ctx.addInitScript(() => localStorage.setItem('uwc_branch', 'Victory')); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto('https://uwc.test/med/'); await wait(800);
  const n = (k) => log.filter((x) => x.startsWith(k)).length, L = 'nurseForm.list', M = 'nurseForm.countHome', W = 'doctor.lowfam', ev = (f) => p.evaluate(f);
  const home = async () => { log = []; await ev(() => { busy = false; BRANCH = 'Victory'; nhWarm.Victory = 0; delete NFL.Victory; LW.d = {}; AHEAD = {}; localStorage.removeItem('uwc$MIS:Victory'); localStorage.removeItem('uwc$LW:Victory'); nurseHome(); }); await wait(500); };
  await home(); ok(n(L) === 1 && n(M) === 1 && n(W) === 1, 'เปิดเมนู ขอไว้อย่างละครั้ง ' + log.join());
  await ev(() => nfMis()); ok(n(M) === 1, 'กดยอดไม่ตรงระหว่างรอ ใช้คำขอเดิม'); await ev(() => { nhWarm.Victory = Date.now(); nurseHome(); }); await wait(500); ok(n(M) === 1, 'กลับเมนูภายใน 3 นาที ไม่ขอซ้ำ');
  await ev(() => nfMis()); ok(n(M) === 2, 'คำขอจบแล้ว กดใหม่ต้องถามสดเสมอ');
  await home(); await ev(() => nfLoad()); ok(n(L) === 1 && (await ev(() => NFL.Victory.d.residents[0].name)) === 'สมมติ รุ่น1', 'แฟ้ม/ADL ใช้คำขอเดิม');
  await home(); await ev(() => lwHome()); ok(n(W) === 1 && await ev(() => !!LW.d.Victory), 'ยาใกล้หมด ใช้คำขอเดิม'); await ev(() => lwHome(1)); ok(n(W) === 2, 'กด ↻ ถามสด');
  await home(); ver = 2; await ev(() => { delete NFL.Victory; nfDone('ทดสอบ', () => {}); }); const a = await ev(() => nfLoad().then((d) => d.residents[0].name)); await wait(1700); ok(a === 'สมมติ รุ่น2' && (await ev(() => NFL.Victory.d.residents[0].name)) === 'สมมติ รุ่น2', 'บันทึกแล้ว ไม่ใช้ข้อมูลก่อนบันทึก'); ok(await ev(() => cGet('MIS:Victory')) === null, 'คำขอเก่าที่มาทีหลัง ไม่ถูกเก็บ');
  await home(); await ev(() => { BRANCH = 'Rama3'; nfMis(); }); await wait(100); ok(log.includes(M + '@Rama3'), 'เปลี่ยนสาขา ไม่ใช้คำขอของสาขาเดิม');
  ok(!errs.length, 'ไม่มี error ' + errs.join('|')); await b.close(); process.exit(bad);
})().catch((e) => { console.error(e); process.exit(1); });
