/* หน้างาน NA: ตัวเลขงานต้องขอพร้อมรายชื่อโซน ไม่รอกัน ไม่ขอซ้ำ (ระบบจำลอง ชื่อสมมติ ไม่แตะชีตจริง) · node tools/test-na-together.js [ไฟล์หน้าเว็บ] */
const fs = require('fs'), path = require('path'), {chromium} = require('playwright');
const html = fs.readFileSync(process.argv[2] || path.join(__dirname, '../app/index.html'), 'utf8'), N = ['สมมติ หนึ่ง', 'สมมติ สอง'], ZT = 2500, log = [];
const bkk = d => new Date((d || Date.now()) + 7 * 36e5).toISOString().slice(0, 16).replace('T', ' '), wait = ms => new Promise(r => setTimeout(r, ms));
const E = {meal: ['เช้า'], eat: ['หมด'], feed: ['ฟีดครบ'], medm: ['เช้า'], meds: ['ก่อนอาหาร'], hyg: ['อาบน้ำ'], shift: ['เวรเช้า'], eq: ['ปกติ'], o2: ['ปกติ'], ambu: ['มี'], hand: ['ปกติ']};
function ans(b) { const s = b.sub, day = bkk().slice(0, 10);
  if (s === 'me') return {ok: true, canWork: true, st: 'approved', name: 'สมมติ', br: 'Victory', brs: ['Victory', 'Rama3'], mbr: ['Victory', 'Rama3'], staff: []};
  if (s === 'zone') return {ok: true, at: bkk(), today: day, shift: 'D', sStart: bkk(Date.now() - 36e5), zones: ['1 A'], rounds: {}, pose: [], io: [], staff: [], E, people: N.map((n, i) => ({n, en: '', z: '1 A', r: '10' + i, tf: 1}))};
  if (s === 'stat') return {ok: true, meal: {[N[0]]: [['เช้า', '08:00', 1]]}, med: {}, hyg: {}, shift: {'1 A': ['07:12', 'สมมติ']}, hand: {}};
  if (s === 'more') return b.part === 2 ? {ok: true, cs: [], ctl: {}, bml: {}} : {ok: true, at: bkk(), today: day, mon: day, p: {}, out: [], hyg: [], zr: [], al: [], E: {dtxt: [], dtxf: [], dtxd: [], dtxe: [], out: [], sym: [], spot: [], ast: [], ztask: [], csw: [], csd: []}};
  if (s === 'rplist') return b.part === 1 ? {ok: true, day: b.day, night: b.day, rows: {}, web: {}, chk: {}, bm: {}, E: {food: [], ke: [], sleep: [], mood: []}} : {ok: true, day: b.day, pre: {}};
  return {ok: true, ev: [], rows: [], list: [], marks: [], read: [], asks: []}; }
(async () => {
  const br = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome'}), ctx = await br.newContext({viewport: {width: 360, height: 740}}), errs = []; let bad = 0;
  const ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
  await ctx.route('**/*', async r => { const u = r.request().url();
    if (u.startsWith('https://api.test/')) { let b = {}; try { b = JSON.parse(r.request().postData()); } catch (e) {} const x = {s: b.sub, k: b.sub + (b.part || '') + (b.day || ''), br: b.branch, t: Date.now()}; if (b.action === 'na') log.push(x);
      await wait(b.sub === 'zone' ? ZT : b.sub === 'me' ? 50 : 600); x.e = Date.now(); return r.fulfill({json: b.action === 'na' ? ans(b) : {ok: false, error: 'x'}, headers: {'access-control-allow-origin': '*'}}).catch(() => {}); }
    if (/sdk\.js/.test(u)) return r.fulfill({contentType: 'text/javascript', body: "window.liff={init:async()=>{},isLoggedIn:()=>true,isInClient:()=>true,getIDToken:()=>'t',getDecodedIDToken:()=>({sub:'U1',name:'x',exp:9e9}),logout(){},login(){},getOS:()=>'ios'};"});
    if (/\/core\/api/.test(u)) return r.fulfill({json: {ok: true, tabs: {}}});
    if (/config\.js/.test(u)) return r.fulfill({contentType: 'text/javascript', body: "window.APP_CONFIG={LIFF_ID:'x'};window.CUPCHECK_CONFIG={API_URL:'https://api.test/m'};window.PROC_CONFIG={API_URL:'https://api.test/x'};window.SUPPLY_CONFIG={API_URL:'https://api.test/x'}"});
    return u.startsWith('https://uwc.test/app/') ? r.fulfill({contentType: 'text/html; charset=utf-8', body: html}) : r.fulfill({status: 204, body: ''}); });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  const full = () => p.waitForFunction(() => window.NA && NA.z && NA.st && NA.mo && !NA.sp && !/…/.test(document.querySelector('#root').innerText), null, {timeout: 15000});
  const check = (from, t) => { const L = log.slice(from), z = L.find(x => x.s === 'zone'), w = L.filter(x => /^(stat|more|rplist)$/.test(x.s) && x.br === z.br), c = {};
    ok(['stat', 'more', 'rplist'].every(s => w.some(x => x.s === s && x.t < z.t + 700)), t + ': ขอตัวเลขงานพร้อมรายชื่อโซน ไม่รอโซนตอบ');
    w.forEach(x => c[x.k] = (c[x.k] || 0) + 1); ok(Object.values(c).every(n => n === 1), t + ': แต่ละอย่างขอครั้งเดียว ' + JSON.stringify(Object.values(c))); };
  await p.goto('https://uwc.test/app/?na=home'); await full(); check(0, 'เครื่องใหม่');
  const txt = await p.locator('#root').innerText(); ok(/1\/2/.test(txt), 'ตัวเลขมื้ออาหารถูก 1/2'); 
  let n = log.length; await p.evaluate(() => naBrGo(BR === 'Rama3' ? 'Victory' : 'Rama3')); await wait(ZT + 1500); await full(); check(n, 'สลับสาขา');
  n = log.length; const t0 = Date.now(); await p.goto('https://uwc.test/app/?na=home'); await full(); const ms = Date.now() - t0, z = log.slice(n).find(x => x.s === 'zone');
  ok(!z.e || ms < ZT, 'เปิดซ้ำ: ตัวเลขครบก่อนรายชื่อโซนรอบใหม่ตอบ (' + ms + ' ms)'); await wait(ZT); check(n, 'เปิดซ้ำ');
  ok(!errs.length, 'ไม่มี error ในหน้า ' + [...new Set(errs)].join(' | ')); await br.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
