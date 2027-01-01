/* ทดสอบ "งาน NA ส่งเบื้องหลัง" ในหน้า /app/ ด้วยระบบจำลอง (ชื่อสมมติ ไม่แตะชีตจริง)
   node tools/test-na-outbox.js [ไฟล์หน้าเว็บ] [time]   · ใส่ time = จับเวลาอย่างเดียว (ใช้เทียบหน้าเดิม) */
const fs = require('fs'), path = require('path'), {chromium} = require('playwright');
const PAGE = process.argv[2] || path.join(__dirname, '../app/index.html'), TIME = process.argv[3] === 'time', ONLY = Number(process.argv[3]) || 0;
if (!process.argv[3]) { const {spawn} = require('child_process'); let n = 4, c = 0; for (let i = 1; i <= 4; i++) { const k = spawn(process.execPath, [__filename, PAGE, String(i)]), o = []; k.stdout.on('data', d => o.push(d)); k.stderr.on('data', d => o.push(d)); k.on('close', x => { c |= x; process.stdout.write('ชุด ' + i + '\n' + Buffer.concat(o)); if (!--n) process.exit(c); }); } return; }   // 4 ชุดไม่เกี่ยวกัน รันพร้อมกัน
const SAVE_MS = 2200, PHOTO_MS = 4000, MED = 'https://api.test/med';
const P = ['สมมติ หนึ่ง', 'สมมติ สอง', 'สมมติ สาม', 'สมมติ สี่'], POSE = ['นอนหงาย (On back / ပက်လက်)', 'ตะแคงซ้าย (Left side / ဘယ်)', 'ตะแคงขวา (Right side / ညာ)', 'ศีรษะสูง/นั่ง (Head up / ခေါင်း)', '🚫 ปฏิเสธ (Refused / ငြင်းဆို)', '🏠 ไม่อยู่ในห้อง (Not here / မရှိ)'];
const S = {rows: [], photos: 0, calls: {}, off: false, lose: 0, refuse: '', fast: false, exp: 3600, user: 'U1'};
const wait = ms => new Promise(r => setTimeout(r, ms)), bkk = d => new Date((d || Date.now()) + 7 * 3600e3).toISOString().slice(0, 16).replace('T', ' ');
const E = {meal: ['เช้า', 'กลางวัน', 'ของว่าง', 'เย็น', 'ดึก'], eat: ['หมด', 'ครึ่งหนึ่ง'], feed: ['ฟีดครบ'], medm: ['เช้า', 'กลางวัน', 'เย็น', 'ก่อนนอน'], meds: ['ก่อนอาหาร (Before meal)', 'หลังอาหาร (After meal)'], hyg: ['แปรงฟัน', 'อาบน้ำ'], shift: ['🌞 เวรเช้า', '🌙 เวรดึก'], eq: ['ไฟฉาย'], o2: ['เต็ม'], ambu: ['ครบทุกคน'], hand: ['ดึก→เช้า', 'เช้า→ดึก']};
const zone = () => ({ok: true, at: bkk(), today: bkk().slice(0, 10), shift: 'D', sStart: bkk(Date.now() - 3600e3), zones: ['A'], rounds: {}, pose: POSE, io: ['เวรเช้า (Day)', 'เวรดึก (Night)'], staff: ['สมมติ หนึ่ง'], E, people: P.map((n, i) => ({n, z: 'A', r: '10' + i, g: '', away: S.rows.some(r => r.sub === 'out' && r.name === n) ? 1 : 0, tf: 1, vs: S.rows.filter(r => r.sub === 'savevs' && r.name === n && r.sys).map(r => [bkk(), +r.sys, +r.dia || null, null, null, null, null]).pop() || null}))});
function answer(b) {
  const s = b.sub; S.calls[s] = (S.calls[s] || 0) + 1;
  if (s === 'me') return {ok: true, canWork: true, st: 'approved', name: 'สมมติ ผู้ดูแล', br: 'Victory', brs: ['Victory'], mbr: null, staff: []};
  if (s === 'zone') return zone();
  if (s === 'stat') { const o = {ok: true, meal: {}, med: {}, hyg: {}, shift: {}, hand: {}}; S.rows.forEach(r => { if (r.sub === 'savemeal') (o.meal[r.name] = o.meal[r.name] || []).push([r.meal, '10:00', 0]); if (r.sub === 'savehyg') o.hyg[r.name] = r.items; }); return o; }
  if (s === 'more') return b.part === 2 ? {ok: true, cs: [], ctl: {}, bml: {}} : {ok: true, at: bkk(), today: bkk().slice(0, 10), mon: bkk().slice(0, 10), p: Object.fromEntries(P.map(n => [n, {dtx: {}, bath: ''}])), out: S.rows.filter(r => r.sub === 'out').map(r => ({id: r.id, n: r.name, k: r.k, to: '', at: bkk(), by: ''})), hyg: [], zr: [], al: [], E: {out: ['🏥 ไป รพ.'], sym: ['ล้ม', 'พบรอยช้ำ/แผลใหม่'], spot: ['แขน'], ast: [], ztask: ['แปรงฟัน'], csw: [], csd: []}};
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
    if (/sdk\.js/.test(u)) return r.fulfill({contentType: 'text/javascript', body: `window.__x=Math.floor(Date.now()/1000)+${S.exp};window.liff={init:async()=>{},isLoggedIn:()=>true,isInClient:()=>true,getIDToken:()=>'t',getDecodedIDToken:()=>({sub:'${S.user}',name:'x',exp:window.__x}),logout(){},login(){},getOS:()=>'ios'}`});
    if (/\/core\/api/.test(u)) return r.fulfill({json: {ok: true, tabs: {}}});
    if (/config\.js/.test(u)) return r.fulfill({contentType: 'text/javascript', body: `window.APP_CONFIG={LIFF_ID:'x'};window.CUPCHECK_CONFIG={API_URL:'${MED}'};window.PROC_CONFIG={API_URL:'https://api.test/x'};window.SUPPLY_CONFIG={API_URL:'https://api.test/x'}`});
    if (/^https:\/\/uwc\.test\/app\//.test(u)) return r.fulfill({contentType: 'text/html; charset=utf-8', body: fs.readFileSync(PAGE, 'utf8')});
    return r.fulfill({status: 204, body: ''}); });
  const errs = []; let pg; const open = async v => { if (pg) await pg.close(); pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept()); await pg.goto('https://uwc.test/app/?na=' + v); await pg.waitForFunction(() => window.NA && NA.z && !NA.zp, null, {timeout: 15000}); await wait(200); };
  const ev = (f, a) => pg.evaluate(f, a), q = () => ev(() => OB.items.length), drain = () => pg.waitForFunction(() => OB.ok && !OB.items.length && !OB.run, null, {timeout: 40000});
  const shot = {name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')};
  const openP = n => ev(n => { if (NA.open !== n) naOpen(n); }, n), vs = f => ev(f => { Object.assign(NA.form, f); naDraw(); }, f), rows = (s, n) => S.rows.filter(r => r.sub === s && (!n || r.name === n));
  const clear = async () => { S.rows.length = 0; S.fast = false; S.off = false; S.refuse = ''; await ev(() => new Promise(r => { localStorage.clear(); const d = indexedDB.deleteDatabase('uwc_outbox_na'); d.onsuccess = d.onerror = d.onblocked = () => r(); setTimeout(r, 300); })); };
  /* กดบันทึกทันทีที่หน้าเว็บยอม แล้วจับเวลาจนฟอร์มคนถัดไปขึ้น */
  const time = async photo => { await open('vs'); await openP(P[0]); await vs({sys: '120', dia: '80', pr: '70'}); const t = Date.now(); if (photo) await pg.locator('.nacam input[type=file]').first().setInputFiles(shot);
    await pg.waitForFunction(() => { if (NA.upl > 0 || NA.busy) return false; if (!window.__c) { window.__c = 1; document.getElementById('nvsave').click(); } return NA.open && NA.open !== 'สมมติ หนึ่ง'; }, null, {timeout: 20000, polling: 20}); return Date.now() - t; };
  if (TIME || ONLY === 1) {
  const t1 = await time(false); await wait(TIME ? 0 : 3000); S.rows.length = 0; await ev(() => localStorage.clear()); const t2 = await time(true);
  console.log(`เวลาจากกดบันทึกถึงคนถัดไป: ไม่มีรูป ${t1} ms · มีรูป (นับจากเลือกรูป) ${t2} ms`);
  if (TIME) { await br.close(); return; }
  await drain(); ok('มีรูป: ลงครบพร้อมชื่อไฟล์รูป', /Vitals_Log_Images/.test(JSON.stringify(rows('savevs', P[0]))) && rows('savevs', P[0]).length === 1);
  }
  await open('vs');
  if (ONLY === 1) {
  await clear(); await open('vs'); S.off = true;
  for (const n of P.slice(0, 3)) { await openP(n); await vs({sys: '121', dia: '81'}); await pg.click('#nvsave'); await pg.waitForFunction(n => NA.open !== n && !NA.busy, n); }
  ok('เน็ตหลุด: กดได้ 3 คน ค้างในเครื่อง 3', await q() === 3 && !rows('savevs').length, await pg.textContent('#obb'));
  await pg.screenshot({path: '/tmp/w/badge.png'});
  S.off = false; await open('vs'); ok('ปิดหน้าแล้วเปิดใหม่: คนที่กดแล้วขึ้นว่าวัดแล้ว', await ev(() => naPeople().filter(naVsDone).length) === 3); await drain();
  ok('เน็ตกลับมา: ลงครบ 3 ไม่ซ้ำ', rows('savevs').length === 3 && new Set(rows('savevs').map(r => r.name)).size === 3); ok('ส่งเวลาที่กดจริง (ago)', rows('savevs')[0].ago > 500, rows('savevs')[0].ago);
  ok('ป้ายหายเมื่อส่งครบ', await pg.locator('#obb').count() === 0);

  }
  if (ONLY === 2) {
  await clear(); await open('vs'); S.lose = 1; await openP(P[0]); await vs({sys: '122', dia: '82'}); await pg.click('#nvsave'); await wait(300); await drain(); ok('คำตอบหาย (ระบบลงแล้ว): ส่งซ้ำแต่มีแถวเดียว', S.calls.savevs > 1 && rows('savevs', P[0]).length === 1);

  await clear(); await open('vs'); await openP(P[0]); await vs({sys: '123', dia: '83'}); await pg.locator('.nacam input[type=file]').first().setInputFiles(shot); await pg.waitForFunction(() => !(NA.upl > 0) && Object.values(NA.ph)[0]); await pg.click('#nvsave'); await wait(300); const ph0 = S.photos;
  await open('vs'); await drain(); ok('ปิดหน้าระหว่างรูปกำลังขึ้น: รูปไปครบหลังเปิดใหม่', rows('savevs').length === 1 && /_Images/.test(rows('savevs')[0].photos['รูป']), 'อัปรูป ' + (S.photos - ph0));

  await clear(); await open('vs'); await openP(P[0]); await vs({sys: '999'}); await pg.click('#nvsave'); await wait(200); ok('ค่าผิด: เตือนทันที ฟอร์มยังอยู่ ไม่เข้าคิว', await q() === 0 && await ev(() => NA.bad && NA.form.sys === '999'));
  S.refuse = 'ทดสอบปฏิเสธ'; await vs({sys: '124', dia: '84'}); await pg.click('#nvsave'); await pg.waitForSelector('#obb.er', {timeout: 9000}); await wait(900); ok('ระบบปฏิเสธ: ป้ายแดง และคนนั้นกลับไปเป็นยังไม่วัด', await ev(() => !naVsDone(naPeople()[0])), await pg.textContent('#obb'));
  await pg.click('#obb'); await pg.screenshot({path: '/tmp/w/list.png'}); S.refuse = ''; await pg.click('#obv .bt .p'); await drain(); ok('กดส่งอีกครั้ง: ลง 1 แถว', rows('savevs').length === 1);

  }
  if (ONLY === 3) {
  await clear(); await open('vs'); S.off = true; await openP(P[0]); await vs({sys: '125', dia: '85'}); await pg.click('#nvsave'); await wait(300); S.user = 'U2'; S.off = false; await open('vs'); await wait(3500); ok('คนอื่นใช้เครื่องเดียวกัน: ไม่ส่งในชื่อผิดคน', !rows('savevs').length && await pg.locator('#obb.er').count() === 1); S.user = 'U1'; await open('vs'); await drain(); ok('เจ้าของกลับมา: ส่งให้', rows('savevs').length === 1);

  await clear(); await open('vs'); await openP(P[0]); await vs({sys: '126', dia: '86'}); await ev(() => { window.__x = Math.floor(Date.now() / 1000) + 30; }); await pg.click('#nvsave'); await pg.waitForFunction(() => tokLeft() > 1e6 && window.OB && OB.ok, null, {timeout: 15000}); await drain(); ok('LINE หมดอายุ: เข้าใหม่แล้วส่งต่อเอง', rows('savevs').length === 1);

  await clear(); await open('vs'); await ev(() => ls('uwc_app_relogin', '0')); S.off = true; await openP(P[0]); await vs({sys: '127', dia: '87'}); await pg.click('#nvsave'); await wait(300); S.off = false; await ev(() => { naBrGo('Rama3'); obWake(); }); await drain(); ok('สลับสาขาระหว่างส่ง: ลงสาขาเดิม', rows('savevs').length === 1 && rows('savevs')[0].branch === 'Victory');

  }
  if (ONLY === 4) {
  await clear(); S.fast = true; await open('turn'); await ev(() => { naPose('สมมติ หนึ่ง', 4); naPose('สมมติ สอง', 5); naSaveTurn(); }); await wait(200); ok('พลิกตัว: เข้าคิวและขึ้นรอบล่าสุด', await ev(() => !!NA.z.rounds.A && !Object.keys(NA.turn).length)); await drain(); ok('พลิกตัว: ลง 1 แถว 2 คน', rows('saveturn').length === 1 && rows('saveturn')[0].items.length === 2);
  await open('meal'); await openP(P[1]); await ev(() => { NA.form.eat = 'หมด'; naSave2('meal', 'สมมติ สอง'); }); ok('อาหารไม่มีรูป: เตือนทันที', await ev(() => NA.bad) && await q() === 0);
  await pg.locator('.nacam input[type=file]').first().setInputFiles(shot); await pg.waitForFunction(() => NA.ph['รูป']); await ev(() => naSave2('meal', 'สมมติ สอง')); await wait(150); ok('อาหาร: ขึ้นมื้อทันที', await ev(() => (NA.st.meal['สมมติ สอง'] || []).length) === 1); await drain(); await wait(600); ok('อาหาร: ลง 1 แถว หน้าไม่นับซ้ำ', rows('savemeal').length === 1 && await ev(() => (NA.st.meal['สมมติ สอง'] || []).length) === 1);
  await open('hyg'); await ev(() => naSend({sub: 'savehyg', name: 'สมมติ สาม', items: ['แปรงฟัน'], note: ''}, function(){})); await wait(100); await drain(); ok('สุขลักษณะ', rows('savehyg').length === 1);
  await open('out'); await pg.waitForFunction(() => NA.mo); await ev(() => { NA.ph = {'รูปออก': 'Zone_Round_Images/x.jpg'}; NA.oph = NA.form.on = 'สมมติ สี่'; NA.form.ok = '🏥 ไป รพ.'; naOutSave(); }); await pg.waitForFunction(() => NA.mo.out.length === 1 && !NA.busy); await ev(() => naBack(NA.mo.out[0].id)); await wait(100); await drain(); ok('ออกแล้วกลับทันที: ส่งตามลำดับ', rows('out').length === 1 && rows('back').length === 1 && S.rows.indexOf(rows('out')[0]) < S.rows.indexOf(rows('back')[0]) && rows('out')[0].id === rows('back')[0].id);
  await open('alert'); await pg.waitForFunction(() => NA.mo); await ev(() => { NA.form = {an: 'สมมติ หนึ่ง', asym: ['พบรอยช้ำ/แผลใหม่']}; naAlertSave(); }); ok('แจ้งอาการ: ไม่เลือกตำแหน่งเตือนทันที', await ev(() => NA.bad)); await ev(() => { NA.form.aspot = ['แขน']; naAlertSave(); }); await wait(100); await drain(); ok('แจ้งอาการ: ลง 1 แถว', rows('alert').length === 1);
  await ev(() => naSend({sub: 'saveshift', zone: 'A', shift: '🌞 เวรเช้า', eq: [], o2: 'เต็ม', recv: [], rooms: {}, photos: {'รูปอุปกรณ์': 'Shift_Checkin_Images/a.jpg'}}, function(){})); await wait(100); await ev(() => naSend({sub: 'savehand', zone: 'A', shift: 'ดึก→เช้า', recv: 'x', bedside: true, note: '', items: {}}, function(){})); await wait(100); await drain(); ok('เริ่มเวร + ส่งเวร', rows('saveshift').length === 1 && rows('savehand').length === 1);

  S.fast = false; await open('med'); await openP(P[0]); const md = ev(() => { NA.ph = {'รูปก่อนอาหาร': 'Med_Log_Images/a.jpg'}; naSend({sub: 'savemed', name: 'สมมติ หนึ่ง', meal: 'เช้า', slots: ['ก่อนอาหาร (Before meal)'], photos: {'รูปก่อนอาหาร': 'Med_Log_Images/a.jpg'}}, function(){ window.__md = 1; }); return [NA.busy, OB.items.length]; }); const m1 = await md; await wait(800); const m2 = await ev(() => [NA.busy, window.__md || 0, OB.items.length]); await pg.waitForFunction(() => window.__md && !NA.busy); ok('ให้ยา: ยังรอคำตอบเหมือนเดิม ไม่เข้าคิว', m1[0] === true && m1[1] === 0 && m2[0] === true && m2[1] === 0 && m2[2] === 0 && rows('savemed').length === 1);

  S.fast = true; await open('vs'); await openP(P[0]); const inp = pg.locator('input[inputmode=numeric]').first(); await inp.focus(); await inp.pressSequentially('1'); await ev(() => { window.__el = document.activeElement; naStatLoad(1); }); await wait(500); ok('กำลังพิมพ์: งานเบื้องหลังไม่แย่งแป้นพิมพ์', await ev(() => document.activeElement === window.__el));
  }
  ok('ไม่มี error ในหน้า', !errs.length, errs.join(' | ')); console.log(bad ? 'ไม่ผ่าน ' + bad : 'ผ่านทั้งหมด'); await br.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
