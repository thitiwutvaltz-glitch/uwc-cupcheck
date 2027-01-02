/* ทดสอบ "คลิปกินยาให้ญาติที่ขอ" ในหน้า /app/ ด้วยระบบจำลอง (ชื่อสมมติ ไม่แตะชีตจริง)
   node tools/test-na-clip.js [ไฟล์หน้าเว็บ]   · SHOTS=โฟลเดอร์ = เก็บภาพหน้าจอ */
const fs = require('fs'), path = require('path'), {chromium} = require('playwright');
const PAGE = process.argv[2] || path.join(__dirname, '../app/index.html');
const SAVE_MS = 300, PHOTO_MS = 200, MED = 'https://api.test/med';
const P = ['สมมติ หนึ่ง', 'สมมติ สอง', 'สมมติ สาม', 'สมมติ สี่'], POSE = ['นอนหงาย (On back / ပက်လက်)', 'ตะแคงซ้าย (Left side / ဘယ်)', 'ตะแคงขวา (Right side / ညာ)', 'ศีรษะสูง/นั่ง (Head up / ခေါင်း)', '🚫 ปฏิเสธ (Refused / ငြင်းဆို)', '🏠 ไม่อยู่ในห้อง (Not here / မရှိ)'];
const S = {rows: [], photos: 0, calls: {}, off: false, lose: 0, adds: [], edits: [], p: {fFood: 1, fMeal: 0, fMed: 0, fDtx: 0, fClip: 0}, fam: [{n: 'ลูกสาว ตัวอย่าง', g: 0}], up: 0, upMs: 0, upOff: false, refuse: '', fast: false, exp: 3600, user: 'U1'};
const wait = ms => new Promise(r => setTimeout(r, ms)), bkk = d => new Date((d || Date.now()) + 7 * 3600e3).toISOString().slice(0, 16).replace('T', ' ');
const E = {meal: ['เช้า', 'กลางวัน', 'ของว่าง', 'เย็น', 'ดึก'], eat: ['หมด', 'ครึ่งหนึ่ง'], feed: ['ฟีดครบ'], medm: ['เช้า', 'กลางวัน', 'เย็น', 'ก่อนนอน'], meds: ['ก่อนอาหาร (Before meal)', 'หลังอาหาร (After meal)'], hyg: ['แปรงฟัน', 'อาบน้ำ'], shift: ['🌞 เวรเช้า', '🌙 เวรดึก'], eq: ['ไฟฉาย'], o2: ['เต็ม'], ambu: ['ครบทุกคน'], hand: ['ดึก→เช้า', 'เช้า→ดึก']};
const zone = () => ({ok: true, at: bkk(), today: bkk().slice(0, 10), shift: 'D', sStart: bkk(Date.now() - 3600e3), zones: ['A'], rounds: {}, pose: POSE, io: ['เวรเช้า (Day)', 'เวรดึก (Night)'], staff: ['สมมติ หนึ่ง'], E, people: P.map((n, i) => ({n, z: 'A', r: '10' + i, g: '', away: S.rows.some(r => r.sub === 'out' && r.name === n) ? 1 : 0, tf: 1, mc: i < 2 ? 1 : 0, vs: S.rows.filter(r => r.sub === 'savevs' && r.name === n && r.sys).map(r => [bkk(), +r.sys, +r.dia || null, null, null, null, null]).pop() || null}))});
function answer(b) {
  const s = b.sub; S.calls[s] = (S.calls[s] || 0) + 1;
  if (s === 'me') return {ok: true, canWork: true, st: 'approved', name: 'สมมติ ผู้ดูแล', br: 'Victory', brs: ['Victory'], mbr: null, staff: []};
  if (s === 'zone') return zone();
  if (s === 'stat') { const o = {ok: true, meal: {}, med: {}, hyg: {}, shift: {}, hand: {}}; S.rows.forEach(r => { if (r.sub === 'savemeal') (o.meal[r.name] = o.meal[r.name] || []).push([r.meal, '10:00', 0]); if (r.sub === 'savehyg') o.hyg[r.name] = r.items; }); return o; }
  if (s === 'more') return b.part === 2 ? {ok: true, cs: [], ctl: {}, bml: {}} : {ok: true, at: bkk(), today: bkk().slice(0, 10), mon: bkk().slice(0, 10), p: Object.fromEntries(P.map(n => [n, {dtx: {}, bath: ''}])), out: S.rows.filter(r => r.sub === 'out').map(r => ({id: r.id, n: r.name, k: r.k, to: '', at: bkk(), by: ''})), hyg: [], zr: [], al: [], E: {out: ['🏥 ไป รพ.'], sym: ['ล้ม', 'พบรอยช้ำ/แผลใหม่'], spot: ['แขน'], ast: [], ztask: ['แปรงฟัน'], csw: [], csd: []}};
  if (s === 'clipstart') { S.n = (S.n || 0) + 1; const path = 'Med_Log_Files_/' + b.id + '.' + b.col + '.10000' + S.n + '.' + b.ext; return {ok: true, token: 't' + S.n, path, url: 'https://uwc.test/drive/up/' + S.n}; }
  if (s === 'clipadd') { S.adds.push(b); const r = S.rows.find(r => r.sub === 'savemed' && r.id === b.id); return r ? {ok: true} : {ok: false, error: 'ไม่พบรายการให้ยาของคลิปนี้'}; }
  if (s === 'admit') { if (b.op === 'clipfam') return {ok: true, fam: S.fam}; if (b.op === 'edit') { S.edits.push(b.p); Object.assign(S.p, b.p); return {ok: true, changed: 1}; } if (b.op === 'get') return {ok: true, miss: [], held: [], p: Object.assign({n: P[0], act: 1, d: '2026-12-01', z: 'A', r: '101', birth: '', age: 80, w: 50, food: 'อาหารปกติ', cau: [], al: 'no', alw: '', fa: 'no', faw: '', rn: 'สมมติ ญาติ', rr: 'ลูกสาว', t1: '0800000000', t2: '', en: 'Test', photo: 0, note: ''}, S.p)}; return {ok: true, boss: 1, apt: [], left: [], today: bkk().slice(0, 10), zones: ['A'], beds: [], ppl: P.map((n, i) => [n, 'A', '10' + i, '2026-12-01']), old: [], book: [], fresh: [], reg: [], opt: {food: ['อาหารปกติ'], cau: [], rel: ['ลูกสาว'], why: ['กลับบ้าน']}}; }
  if (s === 'photo') { S.photos++; return {ok: true, file: b.tab + '_Images/' + b.id + '.' + S.photos + '.jpg'}; }
  if (/^(save|zround|alert|out|back|caredone)/.test(s)) { if (S.refuse) return {ok: false, error: S.refuse}; if (S.rows.some(r => r.sub === s && r.id === b.id)) return {ok: true, dup: 1}; if (/@@ph/.test(JSON.stringify(b))) return {ok: false, error: 'รูปไม่ถูกต้อง'}; S.rows.push(b); return {ok: true, id: b.id}; }
  return {ok: true, ev: [], rows: [], marks: [], read: [], asks: [], res: [], it: []};
}
let bad = 0; const ok = (n, c, x) => { console.log((c ? '✓ ' : '✗ ') + n + (x != null ? ' · ' + x : '')); if (!c) bad++; };
(async () => {
  const br = await chromium.launch(), ctx = await br.newContext({viewport: {width: 390, height: 844}});
  await ctx.addInitScript(() => { window.__nav = Date.now(); });
  await ctx.route('**/*', async r => { const u = r.request().url();
    if (u.startsWith(MED)) { if (S.off) return r.abort(); let b = {}; try { b = JSON.parse(r.request().postData()); } catch (e) {}
      const w = /^(save|zround|alert|out|back)/.test(b.sub || ''); if (!S.fast) await wait(b.sub === 'photo' ? PHOTO_MS : w ? SAVE_MS : 300); if (S.off) return r.abort().catch(() => {});
      const j = b.action === 'na' ? answer(b) : {ok: false, error: 'ไม่ใช้ในการทดสอบ'}; if (w && S.lose > 0) { S.lose--; return r.abort().catch(() => {}); }
      return r.fulfill({json: j, headers: {'access-control-allow-origin': '*'}}).catch(() => {}); }
    if (u.startsWith('https://uwc.test/drive/')) { if (r.request().method() === 'OPTIONS') return r.fulfill({status: 204, headers: {'access-control-allow-origin': '*', 'access-control-allow-methods': 'PUT', 'access-control-allow-headers': '*'}}); if (S.upOff) return r.abort(); await wait(S.upMs); if (S.upOff) return r.abort().catch(() => {}); S.up++; return r.fulfill({status: 200, body: '{}', headers: {'access-control-allow-origin': '*'}}).catch(() => {}); }
    if (/sdk\.js/.test(u)) return r.fulfill({contentType: 'text/javascript', body: `window.__x=Math.floor(Date.now()/1000)+${S.exp};window.liff={init:async()=>{},isLoggedIn:()=>true,isInClient:()=>true,getIDToken:()=>'t',getDecodedIDToken:()=>({sub:'${S.user}',name:'x',exp:window.__x}),logout(){},login(){},getOS:()=>'ios'}`});
    if (/\/core\/api/.test(u)) return r.fulfill({json: {ok: true, tabs: {}}});
    if (/config\.js/.test(u)) return r.fulfill({contentType: 'text/javascript', body: `window.APP_CONFIG={LIFF_ID:'x'};window.CUPCHECK_CONFIG={API_URL:'${MED}'};window.PROC_CONFIG={API_URL:'https://api.test/x'};window.SUPPLY_CONFIG={API_URL:'https://api.test/x'}`});
    if (/^https:\/\/uwc\.test\/app\//.test(u)) return r.fulfill({contentType: 'text/html; charset=utf-8', body: fs.readFileSync(PAGE, 'utf8')});
    return r.fulfill({status: 204, body: ''}); });
  const errs = {a: [], push(s) { if (!/naRpInfo|โหลดไม่สำเร็จ/.test(s)) this.a.push(s); }, join() { return this.a.join(' | '); }, get length() { return this.a.length; }}; /* naRpInfo = หน้าแรกที่ระบบจำลองไม่มีข้อมูลรายงาน */ let pg; const open = async v => { if (pg) await pg.close(); pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(e.stack)); pg.on('dialog', d => d.accept()); await pg.goto('https://uwc.test/app/?na=' + v); await pg.waitForFunction(() => window.NA && NA.z && !NA.zp, null, {timeout: 15000}); await wait(200); };
  const ev = (f, a) => pg.evaluate(f, a), q = () => ev(() => OB.items.length), drain = () => pg.waitForFunction(() => OB.ok && !OB.items.length && !OB.run, null, {timeout: 40000});
  const shot = {name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')};
  const openP = n => ev(n => { if (NA.open !== n) naOpen(n); }, n), vs = f => ev(f => { Object.assign(NA.form, f); naDraw(); }, f), rows = (s, n) => S.rows.filter(r => r.sub === s && (!n || r.name === n));
  const clear = async () => { S.rows.length = 0; S.fast = false; S.off = false; S.refuse = ''; await ev(() => new Promise(r => { localStorage.clear(); const d = indexedDB.deleteDatabase('uwc_outbox_na'); d.onsuccess = d.onerror = d.onblocked = () => r(); setTimeout(r, 300); })); };

  const mp4 = {name: 'a.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(200000, 7)}, OUT = process.env.SHOTS || '';
  const pic = async n => { if (OUT) await pg.screenshot({path: OUT + '/' + n + '.png'}); };
  const med = async n => { await openP(n); await ev(() => { NA.form.mm = 'เช้า'; NA.form.slots = [(NA.z || {}).E.meds[1]]; naDraw(); }); };
  const photo = async () => { await pg.locator('.nacam:not(.nacv) input[type=file]').first().setInputFiles(shot); await pg.waitForFunction(() => !(NA.upl > 0) && NA.ph['รูปหลังอาหาร'] && !/^@@/.test(NA.ph['รูปหลังอาหาร']), null, {timeout: 15000}); };
  const save = n => ev(n => naSave2('med', n), n), txt = () => ev(() => document.body.innerText), clips = () => ev(() => NACB.l.length);
  const done = () => pg.waitForFunction(() => !NACB.l.length, null, {timeout: 30000});
  // 1) คนที่ญาติขอ: เห็นป้ายเตือน + ช่องคลิป
  await open('med'); await med(P[0]); let t = await txt(); ok('เห็นป้ายว่าญาติขอคลิป', /ญาติคนนี้ขอคลิปกินยา/.test(t)); ok('มีช่องคลิปกินยา', await pg.locator('.mcs').count() === 1);
  // 2) ลืมถ่าย: เตือนครั้งเดียว แล้วบันทึกได้
  await photo(); await save(P[0]); await wait(200); ok('ลืมถ่าย: เตือนก่อน ยังไม่บันทึก', rows('savemed').length === 0 && /ยังไม่มีคลิปกินยา/.test(await txt())); await pic('warn');
  await save(P[0]); await wait(1200); ok('กดอีกครั้ง: บันทึกได้ ไม่มีคลิป', rows('savemed').length === 1 && !rows('savemed')[0].clips); ok('ไม่มีป้ายคลิปค้าง', await pg.locator('#mcb').count() === 0);
  // 3) ลิงก์ "รอบนี้ไม่ได้ถ่ายคลิป"
  await med(P[1]); await photo(); await pg.locator('.mcsk').click(); await wait(1200); ok('ลิงก์ไม่ได้ถ่ายคลิป: บันทึกทันที', rows('savemed', P[1]).length === 1);
  // 4) คลิปยังส่งไม่ครบ: บันทึกได้เลย คลิปตามไปใส่แถวเดิม ไปคนถัดไปแล้วคลิปไม่ถูกยกเลิก
  S.rows.length = 0; S.upMs = 4500; await open('med'); await med(P[0]); await photo(); await pg.locator('.mcs input').setInputFiles(mp4); await pg.waitForFunction(() => /กดบันทึกได้เลย/.test(document.body.innerText)); await pg.locator('.mcs').evaluate(e => e.scrollIntoView({block: 'center'})); await pic('sending'); await save(P[0]); await wait(900);
  ok('บันทึกได้ระหว่างคลิปยังส่ง', rows('savemed').length === 1 && !rows('savemed')[0].clips && S.adds.length === 0); ok('ไปคนถัดไปแล้ว', await ev(() => NA.open) === P[1]); ok('มีป้ายกำลังส่งคลิป', /กำลังส่งคลิป 1/.test(await txt())); await pic('pill');
  await med(P[1]); await photo(); await pg.locator('.mcs input').setInputFiles(mp4); await wait(100); ok('คลิปคนถัดไปไม่ทับของคนแรก', await clips() === 1 && await ev(() => NACB.l[0].bg.n) === P[0]);
  await done(); ok('คลิปเข้าแถวเดิมของคนแรก', S.adds.length === 1 && S.adds[0].id === rows('savemed', P[0])[0].id && S.adds[0].path.includes(S.adds[0].id + '.คลิปหลังอาหาร.'));
  // 5) คลิปส่งครบก่อนกดบันทึก: ไปกับคำขอเดียว
  await pg.waitForFunction(() => NA.ph['คลิปหลังอาหาร'], null, {timeout: 15000}); S.adds.length = 0; await save(P[1]); await wait(1200); ok('คลิปครบก่อนบันทึก: ไปพร้อมรายการยา', rows('savemed', P[1])[0].clips['คลิปหลังอาหาร'] && S.adds.length === 0 && await clips() === 0);
  // 6) ปิดหน้าก่อนส่งครบ เปิดใหม่แล้วส่งต่อ
  S.rows.length = 0; S.upMs = 60000; await open('med'); await med(P[0]); await photo(); await pg.locator('.mcs input').setInputFiles(mp4); await wait(400); await save(P[0]); await wait(1000); ok('ค้างส่ง 1', await clips() === 1); S.upMs = 100; S.adds.length = 0; await open('med'); await pg.waitForFunction(() => window.NACB, null); for (let i = 0; i < 60 && !S.adds.length; i++) await wait(250);
  ok('เปิดใหม่แล้วส่งต่อจนครบ', S.adds.length === 1 && S.adds[0].id === rows('savemed')[0].id); await done(); ok('ล้างไฟล์ในเครื่องหลังส่งครบ', await ev(() => ncTx('readonly', s => s.getAll()).then(a => a.length)) === 0);
  // 7) เน็ตหลุด แล้วกลับมา
  S.rows.length = 0; S.adds.length = 0; S.upMs = 800; await open('med'); await med(P[0]); await photo(); await pg.locator('.mcs input').setInputFiles(mp4); await wait(200); S.upOff = true; await save(P[0]); await wait(1000); ok('ยาลงแล้วแม้คลิปส่งไม่ได้', rows('savemed').length === 1); S.off = true; await pg.waitForFunction(() => NACB.l.length && NACB.l[0].wt, null, {timeout: 60000}); ok('ป้ายบอกว่าคลิปรอส่ง', /คลิปรอส่ง 1/.test(await txt())); S.off = S.upOff = false; await pg.locator('#mcb').click(); await done(); ok('เน็ตกลับมา แตะแล้วส่งครบ', S.adds.length === 1);
  // 8) คนอื่นเหมือนเดิม
  S.upMs = 3000; S.rows.length = 0; await open('med'); await med(P[2]); ok('คนอื่นไม่มีป้ายและช่องใหม่', await pg.locator('.mcs,.mcn,.mcsk').count() === 0 && await pg.locator('.nacv').count() === 1); await photo(); await pg.locator('.nacv input').setInputFiles(mp4); await wait(300); await save(P[2]); await wait(600); ok('คนอื่นยังรอคลิปครบก่อนบันทึกตามเดิม', rows('savemed').length === 0);
  // 9) ภาษา + ไม่ล้นจอ
  await med(P[0]); for (const l of ['my', 'en']) { await ev(l => { NAL = l; naDraw(); }, l); await wait(100); await pic('lang-' + l); ok('ไม่ล้นจอ ' + l, await ev(() => document.documentElement.scrollWidth) <= 390); } await ev(() => { NAL = 'th'; naDraw(); });
  // 10) หน้าแก้ข้อมูล
  await pg.goto('https://uwc.test/app/'); await pg.waitForFunction(() => window.AD && window.openAdm && sub() && AD.d, null, {timeout: 15000}); await wait(1500); await ev(n => { AD.n = n; openAdm('edit', n); }, P[0]); await pg.waitForFunction(() => AD.f && AD.f.n, null, {timeout: 15000}); await wait(500);
  t = await txt(); ok('หัวข้อใหม่ + ปุ่มคลิปกินยา', /ญาติขอรับรูปและคลิป/.test(t) && /คลิปกินยา/.test(t)); ok('ยังไม่ติ๊ก ไม่มีการ์ดญาติ', await pg.locator('.mcf').count() === 0);
  await ev(() => adSet('fClip', 1)); await pg.waitForFunction(() => /ลูกสาว ตัวอย่าง/.test(document.body.innerText)); ok('บอกว่าใครจะได้รับ', /ยืนยันใน LINE แล้ว/.test(await txt())); await pg.locator('.mcf').scrollIntoViewIfNeeded(); await pic('edit');
  S.fam = []; await ev(() => { AD.cf = null; adDraw(); }); await pg.waitForFunction(() => /ยังไม่มีญาติที่ยืนยัน/.test(document.body.innerText)); ok('ไม่มีญาติยืนยัน: บอกทันที', true); await pic('edit-none');
  await ev(() => { const b = [...document.querySelectorAll('button')].filter(x => /^บันทึก/.test(x.textContent.trim())).pop(); b.click(); }); await wait(900); ok('บันทึกเฉพาะช่องที่แก้', S.edits.length === 1 && JSON.stringify(S.edits[0]) === '{"fClip":1}', JSON.stringify(S.edits));
  ok('ไม่มี error ในหน้า', !errs.length, errs.join(' | ')); await br.close(); console.log(bad ? 'ไม่ผ่าน ' + bad : 'ผ่านทั้งหมด'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
