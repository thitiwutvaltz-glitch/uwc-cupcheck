/* ทดสอบหลังบ้าน + ตัวส่ง LINE + ทางเปิดคลิป ของ "คลิปกินยา" ด้วยของจำลอง ชื่อสมมติ ไม่ส่ง LINE จริง: node tools/test-med-clip.js */
const fs = require('fs'), vm = require('vm'), D = __dirname + '/', rd = f => fs.readFileSync(D + f, 'utf8');
let bad = 0; const ok = (n, c, x) => { console.log((c ? '✓ ' : '✗ ') + n + (x != null && !c ? ' · ' + JSON.stringify(x) : '')); if (!c) bad++; };
const fails = f => { try { f(); return ''; } catch (e) { return e.message; } };
const sheet = rows => ({rows, getLastRow: () => rows.length, getLastColumn: () => rows[0].length, getDataRange: () => sheet(rows).getRange(1, 1, rows.length, rows[0].length),
  getRange: (r, c, n = 1, m = 1) => ({getValues: () => Array.from({length: n}, (_, i) => Array.from({length: m}, (_, j) => (rows[r - 1 + i] || [])[c - 1 + j] ?? '')), getValue: () => (rows[r - 1] || [])[c - 1] ?? '', setValue: v => { rows[r - 1][c - 1] = v; }, setValues: v => v.forEach((a, i) => { rows[r - 1 + i] = rows[r - 1 + i] || []; a.forEach((x, j) => { rows[r - 1 + i][c - 1 + j] = x; }); })}), appendRow: a => rows.push(a)});
const book = t => ({t, getSheetByName: n => t[n] ? sheet(t[n]) : null, insertSheet: n => { t[n] = []; return sheet(t[n]); }, getNumSheets: () => 9});
const store = () => { const m = {}; return {m, get: k => m[k] ?? null, put: (k, v) => { m[k] = v; }, remove: k => { delete m[k]; }, getProperty: k => m[k] ?? null, setProperty: (k, v) => { m[k] = v; }}; };
const norm = s => String(s || '').replace(/\s+/g, '').replace(/^(คุณ|นางสาว|นาง|นาย)/, '');
const fmt = (d, z, f) => { const s = new Date(+d + 7 * 3600e3).toISOString(); return f === 'yyyyMMdd' ? s.slice(0, 10).replace(/-/g, '') : f === 'HH:mm' ? s.slice(11, 16) : f === 'yyyy-MM-dd' ? s.slice(0, 10) : f === 'd' ? String(+s.slice(8, 10)) : f === 'M' ? String(+s.slice(5, 7)) : f === 'yyyy' ? s.slice(0, 4) : s; };

/* ---------- 1) หลังบ้าน MedClipFam.gs ---------- */
{ const H = ['ID', 'ชื่อคนไข้', 'คลิปก่อนอาหาร', 'คลิปหลังอาหาร'], T = {Med_Log: [H, ['ab12cd34', 'คุณสมมติ หนึ่ง', '', ''], ['zz99', 'สมมติ สอง', '', 'Med_Log_Files_/zz99.คลิปหลังอาหาร.1.mp4']]}, files = ['ab12cd34.คลิปหลังอาหาร.101010.mp4', 'zz99.คลิปหลังอาหาร.2.mp4'], c = store(), log = [];
  const L = {'คำขอลงทะเบียน': [['h'], ['', 'U1', 'ลูก ตัวอย่าง', '', 'สมมติ หนึ่ง', true, ''], ['', 'U2', 'ยังไม่ยืนยัน', '', 'สมมติ หนึ่ง', false, ''], ['', 'C3', '👥 กลุ่ม: RN ทดสอบ', '', 'สมมติ หนึ่ง', true, '']], 'ผู้ติดต่อ LINE': [['h'], ['', 'U1', 'ซ้ำ', '', 'สมมติ หนึ่ง', true], ['', 'C4', 'กลุ่มบ้าน', '', 'คุณสมมติ หนึ่ง', true]]};
  const g = vm.createContext({console, BRANCH: 'Victory', AD_LINE: {Victory: 'x'}, NA_CLIP: ['คลิปก่อนอาหาร', 'คลิปหลังอาหาร'], NA_CLIP_DIR: 'Med_Log_Files_', dvNorm_: norm, dvSS_: () => book(T), dvHead_: s => s.rows[0], naWho_: () => 'ผู้ทดสอบ', naNowTxt_: () => '2027-01-02 10:00', naEditLog_: (...a) => log.push(a), CacheService: {getScriptCache: () => c}, LockService: {getScriptLock: () => ({waitLock() {}, releaseLock() {}})}, SpreadsheetApp: {flush() {}, openById: () => book(L)}, naClipFolder_: () => ({getFilesByName: n => ({hasNext: () => files.includes(n)})})});
  vm.runInContext(rd('cupcheck-MedClipFam.gs'), g);
  const P = [{n: 'สมมติ หนึ่ง'}, {n: 'สมมติ สอง'}]; g.mcMark_(P); ok('ยังไม่มีแท็บ: ไม่มีใครถูกติ๊ก', !P[0].mc);
  ok('ติ๊ก: สร้างแท็บ + ลงประวัติ', g.mcSet_({}, 'คุณสมมติ หนึ่ง', 1, 'i') === 1 && T.Web_MedClip.length === 2 && log.length === 1); g.mcMark_(P); ok('ติ๊กแล้วขึ้นเฉพาะคนนั้น', P[0].mc === 1 && !P[1].mc);
  ok('ติ๊กซ้ำไม่ลงซ้ำ', g.mcSet_({}, 'คุณสมมติ หนึ่ง', 1) === 0); g.mcSet_({}, 'สมมติ หนึ่ง', 0); g.mcMark_(P); ok('เอาออก: แถวเดิม', !P[0].mc && T.Web_MedClip.length === 2);
  ok('ญาติ: เฉพาะที่ยืนยัน ไม่ซ้ำ ไม่มีกลุ่ม RN ไม่มีรหัส LINE', JSON.stringify(g.mcFam_({name: 'คุณสมมติ หนึ่ง'}).fam) === '[{"n":"ลูก ตัวอย่าง","g":0},{"n":"กลุ่มบ้าน","g":1}]', g.mcFam_({name: 'คุณสมมติ หนึ่ง'}));
  const a = {id: 'ab12cd34', col: 'คลิปหลังอาหาร', path: 'Med_Log_Files_/' + files[0]}; ok('คลิปตามมา: เข้าแถวเดิม', g.mcAdd_({}, a).ok && T.Med_Log[1][3] === a.path); ok('ส่งซ้ำ = dup', g.mcAdd_({}, a).dup === 1);
  ok('ช่องมีคลิปแล้ว ไม่ทับ', g.mcAdd_({}, {id: 'zz99', col: 'คลิปหลังอาหาร', path: 'Med_Log_Files_/' + files[1]}).had === 1 && /\.1\.mp4$/.test(T.Med_Log[2][3]));
  ok('ไฟล์ของรายการอื่นไม่ได้', /ไม่ใช่ของ/.test(fails(() => g.mcAdd_({}, {...a, id: 'zz99'})))); ok('ไฟล์ยังไม่ครบไม่ได้', /ยังส่งไม่ครบ/.test(fails(() => g.mcAdd_({}, {...a, path: 'Med_Log_Files_/ab12cd34.คลิปหลังอาหาร.9.mp4'})))); ok('ทางอื่นนอกโฟลเดอร์ไม่ได้', /ไม่ใช่ของ/.test(fails(() => g.mcAdd_({}, {...a, path: '../x.mp4'})))); }

/* ---------- 2) ตัวส่ง LINE ของสาขา ---------- */
{ const now = Date.now(), HM = ['ID', 'ชื่อคนไข้', 'เวลาบันทึก', 'มื้อ', 'ช่วง', 'หมายเหตุ', 'รูปก่อนอาหาร', 'รูปก่อนอาหาร2', 'รูปหลังอาหาร', 'รูปหลังอาหาร2', 'รูปพ่นยา/หยอดตา', 'คลิปก่อนอาหาร', 'คลิปหลังอาหาร'];
  const row = (id, n, clip, ago = 1) => [id, n, new Date(now - ago * 60e3), 'เช้า', 'หลังอาหาร (After meal)', '', '', '', 'Med_Log_Images/' + id + '.jpg', '', '', '', clip || ''];
  const T = {Med_Log: [HM], Web_MedClip: [['ชื่อคนไข้', 'ส่งคลิปกินยา'], ['สมมติ หนึ่ง', true], ['สมมติ สาม', false]], Customer_Profile: [['ชื่อคนไข้', 'ส่งรูปให้ยาให้ญาติ'], ['สมมติ สอง', true]]}, props = store(), push = []; let plays = 206, fail = false;
  const F = n => ({getSize: () => 5e6, getId: () => 'ID_' + n.replace(/\W/g, ''), getSharingAccess: () => 1, setSharing() {}, getMimeType: () => 'image/jpeg', getParents: () => { let d = 0; return {hasNext: () => !d, next: () => { d = 1; return {getName: () => /clip|คลิป/.test(n) ? 'Med_Log_Files_' : 'Med_Log_Images'}; }}; }});
  const g = vm.createContext({console: {log() {}}, SOURCE_SPREADSHEET_ID: 's', norm_: norm, SHEET_SENDLOG: 'l', getSheet_: () => ({appendRow() {}}), mealAsDate_: d => d, SpreadsheetApp: {openById: () => book(T)}, Utilities: {formatDate: fmt}, LockService: {getScriptLock: () => ({tryLock: () => true, releaseLock() {}})}, PropertiesService: {getScriptProperties: () => props},
    DriveApp: {Access: {ANYONE_WITH_LINK: 1}, Permission: {VIEW: 1}, getFilesByName: n => { let d = 0; return {hasNext: () => !d, next: () => { d = 1; return F(n); }}; }}, UrlFetchApp: {fetch: () => ({getResponseCode: () => plays, getHeaders: () => ({'Content-Type': 'video/mp4'})})},
    confirmedRecipients_: () => ({'สมมติหนึ่ง': ['U1'], 'สมมติสอง': ['U2'], 'สมมติสาม': ['U3']}), mealPush_: (u, m) => { if (fail) return 500; push.push([u, m]); return 200; }});
  /* ส่วนที่เกี่ยวของ MealPhoto.gs (คัดจากสคริปต์สาขา ไม่มีชื่อคนไข้) ใส่จุดเรียกด้วยไฟล์เดียวกับที่ใช้ติดตั้งจริง */
  let meal = rd('fixtures/line-oa-MealPhoto-med.gs'); const H = JSON.parse(rd('line-oa-MedClip-hooks.json')); H.forEach(h => { if (meal.split(h[0]).length !== 2) throw new Error('hook ' + h[0].slice(0, 50)); meal = meal.replace(h[0], () => h[1]); });
  vm.runInContext(meal + '\n' + rd('line-oa-MedClip.gs'), g); const send = () => { push.length = 0; g.sendMedPhotos_('มื้อเช้า'); return push; }, types = p => p.map(x => x[0] + ':' + x[1].map(m => m.type).join('+')).join(' | ');
  const C = 'Med_Log_Files_/a1.คลิปหลังอาหาร.101010.mp4';
  T.Med_Log.push(row('a1', 'สมมติ หนึ่ง', C), row('b1', 'สมมติ สอง'), row('c1', 'สมมติ สาม', C)); send(); ok('รอบเดียว: ข้อความ+รูป+วิดีโอ ใน push เดียว · คนไม่ติ๊กไม่ส่ง', types(push) === 'U1:text+image+video | U2:text+image', types(push));
  const v = push[0][1][2]; ok('วิดีโอเป็นลิงก์ mp4 + ภาพปก', /^https:\/\/uwellcareplus\.com\/mc\/[\w-]+\.mp4$/.test(v.originalContentUrl) && /^https:\/\/lh3.*=w800$/.test(v.previewImageUrl), v);
  send(); ok('รอบถัดไปไม่ส่งซ้ำ', !push.length, types(push));
  T.Med_Log.push(row('a2', 'สมมติ หนึ่ง')); send(); ok('คลิปยังไม่มา: รูปไปก่อน', types(push) === 'U1:text+image', types(push)); send(); ok('ยังไม่มีคลิป: เงียบ', !push.length);
  T.Med_Log[4][12] = 'Med_Log_Files_/a2.คลิปหลังอาหาร.111111.mp4'; fail = true; send(); fail = false; send(); ok('คลิปตามไปรอบถัดไป (ส่งไม่ผ่านแล้วลองใหม่)', types(push) === 'U1:text+video' && /ส่งตามมา/.test(push[0][1][0].text), types(push)); send(); ok('คลิปตามมาไม่ส่งซ้ำ', !push.length);
  T.Med_Log.push(row('a3', 'สมมติ หนึ่ง', 'Med_Log_Files_/a3.คลิปหลังอาหาร.1.mov')); send(); ok('.mov: ส่งเป็นลิงก์', types(push) === 'U1:text+image' && /drive\.google\.com/.test(push[0][1][0].text));
  plays = 404; T.Med_Log.push(row('a4', 'สมมติ หนึ่ง', 'Med_Log_Files_/a4.คลิปหลังอาหาร.1.mp4')); send(); ok('เปิดเป็นวิดีโอไม่ได้: ส่งเป็นลิงก์', types(push) === 'U1:text+image' && /drive\.google\.com/.test(push[0][1][0].text)); plays = 206;
  props.m.MED_PHOTO_SENT = JSON.stringify({Mold: fmt(now, '', 'yyyyMMdd')}); T.Med_Log.push(row('old', 'สมมติ หนึ่ง', 'Med_Log_Files_/old.คลิปหลังอาหาร.1.mp4')); const keep = props.m.MED_CLIP_SENT; T.Med_Log = [HM, T.Med_Log.pop()]; send(); ok('รายการที่ส่งไปก่อนติดตั้ง ไม่ส่งซ้ำ', !push.length, types(push));
  ok('5 ชิ้นต่อ push', JSON.stringify(g.mcPack_([1, 2, 3, 4, 5, 6]).map(x => x.length)) === '[5,1]'); }

/* ---------- 3) ทางเปิดคลิปใน Worker ---------- */
(async () => { let res; const seen = [], g = vm.createContext({Response, SAFE: {}, decodeURIComponent, fetch: async (u, o) => { seen.push(o.headers); return res(); }}); vm.runInContext(rd('worker-med-clip.js') + ';this.medClip=medClip', g);
  const rq = (m, h) => ({method: m, headers: new Headers(h || {})}), mk = (s, ct, n, x) => () => new Response(s === 416 ? null : 'ab', {status: s, headers: {'content-type': ct, 'content-disposition': "attachment; filename*=UTF-8''" + encodeURIComponent(n), ...x}});
  res = mk(206, 'video/mp4', 'a1.คลิปหลังอาหาร.101010.mp4', {'content-range': 'bytes 0-1/9'}); let r = await g.medClip('x', rq('GET', {range: 'bytes=0-1'})); ok('Worker: เปิดเป็นช่วงได้', r.status === 206 && r.headers.get('content-range') === 'bytes 0-1/9' && seen[0].range === 'bytes=0-1' && r.headers.get('content-type') === 'video/mp4');
  res = mk(200, 'video/mp4', 'private.mp4'); ok('Worker: วิดีโออื่นไม่เปิด', (await g.medClip('x', rq('GET'))).status === 404); res = mk(200, 'text/html', 'a.คลิป.mp4'); ok('Worker: ไฟล์ไม่แชร์ไม่เปิด', (await g.medClip('x', rq('GET'))).status === 404); ok('Worker: POST ไม่ได้', (await g.medClip('x', rq('POST'))).status === 405);
  console.log(bad ? 'ไม่ผ่าน ' + bad : 'ผ่านทั้งหมด'); process.exit(bad ? 1 : 0); })();
