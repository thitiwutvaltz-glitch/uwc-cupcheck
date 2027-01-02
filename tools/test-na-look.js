/* ทดสอบหน้า NA แบบใหม่/แบบเดิมใน /app/ ด้วยระบบจำลอง (ชื่อสมมติ ไม่แตะชีตจริง) · node tools/test-na-look.js */
const fs = require('fs'), path = require('path'), {chromium} = require('playwright');
const html = fs.readFileSync(path.join(__dirname, '../app/index.html'), 'utf8'), N = ['สมมติ หนึ่ง', 'สมมติ สอง', 'สมมติ สาม'], H = 36e5, T0 = Date.now();
const bkk = d => new Date((d || Date.now()) + 7 * H).toISOString().slice(0, 16).replace('T', ' '), saved = [], marks = [{id: 'm1', n: N[1], k: ['heart'], d: ['slow'], a: [], dt: 'พูดช้า ๆ', at2: '', by: 'สมมติ', at: bkk(), rv: 14, due: ''}];
const E = {meal: ['เช้า'], eat: ['หมด'], feed: ['ฟีดครบ'], medm: ['เช้า'], meds: ['ก่อนอาหาร'], hyg: ['อาบน้ำ'], shift: ['เวรเช้า'], eq: ['ปกติ'], o2: ['ปกติ'], ambu: ['มี'], hand: ['ปกติ']};
const S = {shift: true, turn: 1};
function ans(b) { const s = b.sub, z = ['1 A', '2 B'];
  if (s === 'me') return {ok: true, canWork: true, st: 'approved', name: 'สมมติ', br: 'Victory', brs: ['Victory'], staff: []};
  if (s === 'zone') return {ok: true, at: bkk(), today: bkk().slice(0, 10), shift: 'D', sStart: bkk(T0 - 3 * H), zones: z, rounds: {'1 A': [bkk(T0 - S.turn * H), 'สมมติ']}, pose: ['นอนหงาย (On back)'], io: ['เวรเช้า (Day)', 'เวรดึก (Night)'], staff: ['สมมติ'], E, people: N.map((n, i) => ({n, en: '', z: '1 A', r: '10' + i, tf: 1, vs: [bkk(T0 - 20 * H), 124, 78, 80, 20, 97, 36.5]})).concat([{n: 'สมมติ สี่', z: '2 B', r: '201', tf: 0}])};
  if (s === 'stat') return {ok: true, meal: {}, med: {}, hyg: {}, shift: S.shift ? {'1 A': ['07:12', 'สมมติ']} : {}, hand: {}};
  if (s === 'more') return b.part === 2 ? {ok: true, cs: [], ctl: {}, bml: {}} : {ok: true, at: bkk(), today: bkk().slice(0, 10), mon: bkk().slice(0, 10), p: {}, out: [], hyg: [], zr: [], al: [], E: {dtxt: [], dtxf: [], dtxd: [], dtxe: [], out: [], sym: [], spot: [], ast: [], ztask: [], csw: [], csd: []}};
  if (s === 'cmget') return {ok: true, s0: new Date(Date.now() + 7 * H).toISOString().slice(0, 10), marks, read: [], asks: [], can: false};
  if (s === 'rplist') return {ok: false, error: 'x'};
  if (s === 'savevs') { saved.push(b); return {ok: true}; }
  return {ok: true, ev: [], rows: [], list: [], marks, read: [], asks: []}; }
(async () => {
  const br = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome'}), ctx = await br.newContext({viewport: {width: 360, height: 740}}), errs = []; let bad = 0;
  const ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
  await ctx.route('**/*', async r => { const u = r.request().url();
    if (u.startsWith('https://api.test/')) { let b = {}; try { b = JSON.parse(r.request().postData()); } catch (e) {} return r.fulfill({json: b.action === 'na' ? ans(b) : {ok: false, error: 'x'}, headers: {'access-control-allow-origin': '*'}}); }
    if (/sdk\.js/.test(u)) return r.fulfill({contentType: 'text/javascript', body: "window.liff={init:async()=>{},isLoggedIn:()=>true,isInClient:()=>true,getIDToken:()=>'t',getDecodedIDToken:()=>({sub:'U1',name:'x',exp:9e9}),logout(){},login(){},getOS:()=>'ios'};"});
    if (/\/core\/api/.test(u)) return r.fulfill({json: {ok: true, tabs: {}}});
    if (/config\.js/.test(u)) return r.fulfill({contentType: 'text/javascript', body: "window.APP_CONFIG={LIFF_ID:'x'};window.CUPCHECK_CONFIG={API_URL:'https://api.test/m'};window.PROC_CONFIG={API_URL:'https://api.test/x'};window.SUPPLY_CONFIG={API_URL:'https://api.test/x'}"});
    return u.startsWith('https://uwc.test/app/') ? r.fulfill({contentType: 'text/html; charset=utf-8', body: html}) : r.fulfill({status: 204, body: ''}); });
  const p = await ctx.newPage(); p.on('pageerror', e => { if (!/โหลดไม่สำเร็จ/.test(e.message)) errs.push(e.message); });
  const open = async () => { await p.goto('https://uwc.test/app/?na=home'); await p.waitForFunction(() => window.NA && NA.z && NA.st && NA.mo && cmD(), null, {timeout: 15000}); await p.waitForTimeout(200); }, tx = s => p.locator(s).innerText(), fit = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  await open();
  ok(await p.locator('#n2b').count() === 1 && await p.locator('.n2h').count() === 1, 'เปิดมาเป็นแบบใหม่ มีแถบล่างและงานถัดไป');
  ok(/งานประจำเวร/.test(await tx('#root')) && await p.locator('#root .nar .nn').count() >= 7, 'งาน 1 ถึง 7 ครบ'); ok(/สัญญาณชีพ/.test(await tx('.n2h')), 'พลิกตัวยังไม่ถึงรอบ งานถัดไปเป็นสัญญาณชีพ');
  await p.evaluate(H => { NA.z.rounds['1 A'][0] = new Date(Date.now() + 7 * H - 2.5 * H).toISOString().slice(0, 16).replace('T', ' '); naDraw(); }, H); ok(/พลิกตัว/.test(await tx('.n2h')), 'ครบ 2 ชม. งานถัดไปเป็นพลิกตัว');
  await p.locator('.n2z').click(); ok(await p.locator('.naz svg').count() === 1, 'แตะโซนแล้ววงกลมใหญ่ขึ้น'); await p.locator('.nazc button').nth(1).click(); ok(/1 คน/.test(await tx('.n2z')), 'เปลี่ยนโซนได้'); await p.evaluate(() => naPick('1 A'));
  await p.locator('#n2b .pw').click(); ok(await p.locator('.n2g button').count() === 9 && await p.locator('.n2r').count() === 4, 'ปุ่มจด 9 งาน กับอีก 4 แถว');
  for (const [i, v] of ['vs', 'vs', 'vs', 'turn', 'meal', 'med', 'hyg', 'wt', 'out'].entries()) { if (!await p.locator('#n2s').count()) await p.locator('#n2b .pw').click(); await p.locator('.n2g button').nth(i).click(); await p.waitForTimeout(60); ok(await p.evaluate(() => NA.v) === v && await p.locator('#n2b').count() === 1 && await fit(), 'เปิด ' + v + ' ได้ ไม่ล้นจอ'); }
  for (const v of ['alert', 'rep', 'chk', 'leave', 'more', 'shift', 'hand', 'bh', 'vgrid', 'tgrid']) { await p.evaluate(v => n2Go(v), v); await p.waitForTimeout(60); ok(await p.locator('#n2b').count() === 1 && await fit(), 'หน้า ' + v); }
  await p.evaluate(() => n2Go('vs')); await p.locator('.nvit').first().click(); await p.waitForTimeout(100); ok(await p.locator('.n2f').count() === 1 && await p.locator('#n2b').count() === 0 && await fit(), 'ฟอร์มวัดเต็มจอ');
  const fill = async (k, v) => p.locator('.naf input[data-k="' + k + '"]').fill(v); await fill('sys', '170'); ok(/ความดันบน 170/.test(await tx('#navw')), 'ค่าเกินเกณฑ์เตือนทันที');
  await p.locator('.n2bk button').click(); ok(await p.locator('.n2f').count() === 1 && /ยังไม่ได้บันทึก/.test(await tx('.namsg')), 'กรอกค้างแล้วจะออก เตือนก่อน');
  await fill('dia', '80'); await fill('pr', '70'); await fill('rr', '20'); await fill('o2', '97'); await fill('t', '36.6'); await p.locator('#nvsave').click(); await p.waitForTimeout(500);
  ok(saved.length === 1 && saved[0].name === N[0] && saved[0].sys === '170' && saved[0].t === '36.6', 'บันทึกส่งค่าครบ 1 ครั้ง'); ok(await p.evaluate(() => NA.open) === N[1] && await p.evaluate(() => NA.form.sys == null), 'ไปคนถัดไป ฟอร์มว่าง'); ok(await p.locator('#cmg').count() === 1, 'คนถัดไปมีสัญลักษณ์ การ์ดขึ้นก่อน');
  await p.evaluate(() => cmGateX()); await p.locator('.n2bk button').click(); await p.evaluate(() => n2Home()); await p.waitForTimeout(200);
  await p.evaluate(() => naLang('my')); ok(await fit(), 'พม่าไม่ล้นจอ'); await p.evaluate(() => naLang('th'));
  await p.locator('#root .n2sg button').first().click(); ok(await p.locator('#n2b').count() === 0 && await p.locator('.nach').count() === 1 && !await p.evaluate(() => document.body.classList.contains('n2')), 'สลับเป็นแบบเดิมได้');
  await open(); ok(await p.locator('.nach').count() === 1 && await p.locator('#n2b').count() === 0, 'เปิดใหม่ยังเป็นแบบเดิม'); await p.evaluate(() => openNa('vs')); await p.locator('.nvit').first().click(); ok(await p.locator('.nvit.open + .naf').count() === 1, 'ฟอร์มแบบเดิมยังอยู่ใต้ชื่อ');
  await p.evaluate(() => { NA.open = ''; NA.v = 'home'; naDraw(); }); await p.locator('#root .n2sg button').nth(1).click(); ok(await p.locator('#n2b').count() === 1, 'สลับกลับเป็นแบบใหม่ได้');
  ok(!errs.length, 'ไม่มี error ในหน้า ' + [...new Set(errs)].join(' | ')); await br.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
