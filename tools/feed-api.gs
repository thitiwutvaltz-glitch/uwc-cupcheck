// NutriElder · ระบบโภชนาการ U Well Care 3 สาขา (Apps Script web app เปิดผ่าน LIFF)
// ข้อมูลของแอปเก็บในชีตแยก (สร้างอัตโนมัติ) · ดึงคนไข้ใหม่จาก Customer_Profile ของแต่ละสาขา
// ส่งสูตรอาหารทางสายยางที่นักโภชนาการบันทึก กลับไปช่องฟีดใน Customer_Profile ของสาขา (เฉพาะ 5 ช่องฟีด ไม่แตะช่องอื่น)
const LIFF_ID = '2012605928-kikzyrKN';
const FEED_KEY = '6WmuuJiVbVaK'; // รหัสลับในลิงก์ เปลี่ยนเพื่อยกเลิกลิงก์เก่า
const BRANCHES = [
  { name: 'พระราม 3', id: '1qWCr49rEWfPPj1-nbwLA6SKTPLZnQcMEBSXKyCQMVbQ' },
  { name: 'ศรีนครินทร์', id: '1MhpahLINFnmLaDqNsZpsOeze2EnTOMG1jlAxBzAU18c' },
  { name: 'อนุสาวรีย์', id: '1uf75LLGQqU55PiAJBlMlyKM-Ymv9Yt8EohQEr8-i0v0' }
];
const P_COLS = ['id', 'branch', 'srcName', 'hn', 'name', 'age', 'sex', 'admitDate', 'ward', 'bed', 'disease', 'allergy',
  'contact', 'note', 'status', 'prevStatus', 'route', 'oralDiet', 'tubeType', 'plans', 'createdAt', 'updatedAt'];
const L_COLS = ['id', 'pid', 'date', 'type', 'detail', 'hospital', 'at'];
// รายงานประจำวัน (แท็บ รายงานวันนี้) ของแต่ละสาขา · ใช้นับว่าใครพักอยู่จริง (Note 2/12)
const REPORTS = { 'พระราม 3': '1YLhdh4tzdTDLyYdu1Wd1j1-3Ly1MIkFOU1SAuAdaqV8', 'อนุสาวรีย์': '1NSwo_NDfTaPgzhOzRKn-qQ-0CjcTv8ni-W1zMWN40NQ', 'ศรีนครินทร์': '1ykXYvdgYEksHsIYOI1SjoEGkOaVqcqBn6FE9Z-ojWMY' };

function keyFrom_(e) {
  const p = (e && e.parameter) || {};
  if (p.k) return String(p.k);
  const m = String(p['liff.state'] || '').match(/[?&]k=([^&]+)/);
  return m ? decodeURIComponent(m[1]) : '';
}

function doGet(e) {
  const t = HtmlService.createTemplateFromFile('index');
  t.key = keyFrom_(e) === FEED_KEY ? FEED_KEY : '';
  return t.evaluate()
    .setTitle('NutriElder · U Well Care')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// ---------- ฐานข้อมูลชีต ----------
function db_() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('DB_ID');
  let ss;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (err) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create('UWC NutriElder Data (ข้อมูลแอปนักโภชนาการ)');
    props.setProperty('DB_ID', ss.getId());
    const p = ss.getSheets()[0]; p.setName('Patients'); p.appendRow(P_COLS); p.setFrozenRows(1);
    const l = ss.insertSheet('Logs'); l.appendRow(L_COLS); l.setFrozenRows(1);
  }
  return ss;
}
function sheet_(name) { return db_().getSheetByName(name); }
function readAll_(name, cols) {
  const sh = sheet_(name);
  const v = sh.getDataRange().getValues();
  const out = [];
  for (let i = 1; i < v.length; i++) {
    if (!v[i][0]) continue;
    const o = { _row: i + 1 };
    cols.forEach(function (c, j) { o[c] = v[i][j] instanceof Date ? Utilities.formatDate(v[i][j], 'Asia/Bangkok', 'yyyy-MM-dd') : v[i][j]; });
    out.push(o);
  }
  return out;
}
function toRow_(o, cols) { return cols.map(function (c) { return o[c] === undefined || o[c] === null ? '' : o[c]; }); }
function now_() { return Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm'); }
function today_() { return Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd'); }
function uid_() { return Utilities.getUuid().slice(0, 8); }
function check_(key) { if (key !== FEED_KEY) throw new Error('ลิงก์ไม่ถูกต้อง กรุณาขอลิงก์ใหม่จากแอดมิน'); }

// แถวส่วนกลาง (Center) ในชีตสาขาไม่ใช่คนไข้
function isCenter_(n) { return /center|ส่วนกลาง/i.test(String(n || '')); }
// แปลงวันที่หลายรูปแบบ (M/D/YYYY, 20-Jan-2024, YYYY-MM-DD) เป็น YYYY-MM-DD
function isoDate_(d) {
  d = String(d || '').trim(); let m;
  if ((m = d.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  if ((m = d.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) return m[3] + '-' + ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2);
  const MO = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  if ((m = d.match(/^(\d{1,2})[- ]([A-Za-z]{3})[a-z]*[- ](\d{4})$/)) && MO[m[2].toLowerCase()]) return m[3] + '-' + ('0' + MO[m[2].toLowerCase()]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return d;
}

// ---------- ดึงคนไข้จาก Customer_Profile ----------
function readBranch_(b) {
  const sh = SpreadsheetApp.openById(b.id).getSheetByName('Customer_Profile');
  const v = sh.getDataRange().getDisplayValues();
  const h = v[0]; const c = function (n) { return h.indexOf(n); };
  const I = { name: c('ชื่อคนไข้'), date: c('วันที่เข้าพัก'), room: c('เลขห้อง'), act: c('Active/Not'), zone: c('Zone'), food: c('ประเภทอาหาร'),
    age: c('อายุ'), dis: c('โรคประจำตัว'), hn: c('โรงพยาบาลประจำ/HN'), care: c('ข้อควรระวัง'), rel: c('ญาติผู้ติดต่อ'), phone: c('Phone'),
    f: c('เมนูอาหารทางสายยาง'), bag: c('ถุงฟีดของ'), ml: c('ฟีด ml/มื้อ'), n: c('ฟีด มื้อ/วัน'), t: c('เวลาฟีด') };
  const g = function (r, k) { return I[k] >= 0 ? String(r[I[k]] || '').trim() : ''; };
  const out = [];
  for (let i = 1; i < v.length; i++) {
    const r = v[i];
    if (g(r, 'act') !== 'Active' || !g(r, 'name')) continue;
    const tube = g(r, 'food') === 'อาหารทางสายยาง';
    const meals = parseInt(g(r, 'n'), 10) || 0;
    const plans = (tube && (g(r, 'f') || meals)) ? [{ formula: g(r, 'f'), ml: parseInt(g(r, 'ml'), 10) || 0, meals: meals, times: g(r, 't'),
      bag: g(r, 'bag') === 'ญาตินำมา' ? 'relative' : 'center' }] : [];
    if (isCenter_(g(r, 'name'))) continue;
    const d = isoDate_(g(r, 'date'));
    out.push({ branch: b.name, srcName: g(r, 'name'), name: g(r, 'name'), hn: g(r, 'hn'), age: g(r, 'age') === '0' ? '' : g(r, 'age'), admitDate: d,
      ward: g(r, 'zone'), bed: g(r, 'room'), disease: g(r, 'dis'), allergy: '', contact: [g(r, 'rel'), g(r, 'phone')].filter(String).join(' '),
      note: g(r, 'care'), route: tube ? 'tube' : 'oral', oralDiet: tube ? '' : g(r, 'food'), tubeType: tube ? 'NG Tube' : '', plans: JSON.stringify(plans) });
  }
  return out;
}

// 24/12/69 คนเดียวกันที่สะกดชื่อต่างกัน (รหัส UWC เดียวกัน · UwcId.gs): ชื่อตรงมาก่อน ไม่มีชื่อตรงจึงดูรหัส
function feedIdKey_(branch, name) { const id = uwcId_(branch, name); return id ? branch + '#' + id : ''; }
// เพิ่มคนไข้ใหม่ที่ยังไม่มีในแอป (ตามสาขา+ชื่อในชีตสาขา) · ไม่แก้ข้อมูลที่มีอยู่แล้ว
function syncNew_() {
  const cache = CacheService.getScriptCache();
  if (cache.get('synced')) return 0;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return 0;
  try {
    const have = {};
    const all = readAll_('Patients', P_COLS);
    const haveId = {}, activeId = {};
    all.forEach(function (p) { have[p.branch + '|' + p.srcName] = 1; if (p.status === 'current' || p.status === 'admit') haveId[feedIdKey_(p.branch, p.srcName)] = 1; });
    delete haveId['']; // ไม่รู้รหัส ไม่ใช้
    const isActive = function (p) { return !!(active[p.branch + '|' + p.srcName] || activeId[feedIdKey_(p.branch, p.srcName)]); };
    const rows = [], active = {}, readOk = {};
    BRANCHES.forEach(function (b) {
      const list = readBranch_(b);
      if (list.length) readOk[b.name] = 1; // กันพลาด: ถ้าอ่านสาขาไม่ได้/ว่าง จะไม่ย้ายใครของสาขานั้น
      list.forEach(function (p) {
        active[p.branch + '|' + p.srcName] = 1;
        if (have[p.branch + '|' + p.srcName]) return;
        const k = feedIdKey_(p.branch, p.srcName); if (k && haveId[k]) { activeId[k] = 1; return; } // ชื่อในแอปสาขาเปลี่ยน แต่เป็นคนเดิม ไม่เพิ่มเป็นคนใหม่
        p.id = uid_(); p.status = 'current'; p.createdAt = now_(); p.updatedAt = now_();
        rows.push(toRow_(p, P_COLS));
      });
    });
    if (rows.length) { const sh = sheet_('Patients'); sh.getRange(sh.getLastRow() + 1, 1, rows.length, P_COLS.length).setValues(rows); }
    // คนไข้ปัจจุบันที่สาขาเปลี่ยนเป็น Not Active แล้ว → ย้ายไป กลับบ้าน/จำหน่าย อัตโนมัติ (Note 30/11)
    const psh = sheet_('Patients'), logs = [];
    all.forEach(function (p) {
      if (p.status !== 'current' || !readOk[p.branch] || /^\(เพิ่มในแอป\)/.test(String(p.srcName)) || isCenter_(p.srcName)) return;
      if (isActive(p)) return;
      psh.getRange(p._row, P_COLS.indexOf('status') + 1).setValue('home');
      psh.getRange(p._row, P_COLS.indexOf('updatedAt') + 1).setValue(now_());
      logs.push(toRow_({ id: uid_(), pid: p.id, date: today_(), type: 'status', detail: 'คนไข้ปัจจุบัน → กลับบ้าน/จำหน่าย · อัตโนมัติ (แอปสาขาเปลี่ยนเป็น Not Active)', hospital: '', at: now_() }, L_COLS));
    });
    // v24 13/12 (Note): ไม่มีชื่อในรายงานประจำวัน ≠ กลับบ้าน (NA ลืมลงรายงานได้) → ไม่ย้าย แค่ติดป้าย "ไม่มีรายงานวันนี้"
    // กลับบ้าน = แอปสาขาเปลี่ยนเป็น Not Active เท่านั้น (ด้านบน) · แอดมิท = Patient_Out ไป รพ. ที่ยังไม่ลงเวลากลับ หรือรายงานแจ้ง คนไข้ไม่อยู่
    // คืนเป็นปัจจุบัน: คนที่ระบบย้ายอัตโนมัติ (auto-report) และยัง Active ในสาขา และไม่ได้อยู่ รพ.
    const rep = reportMap_(), outM = outMap_(), iSt = P_COLS.indexOf('status') + 1, iPv = P_COLS.indexOf('prevStatus') + 1, iUp = P_COLS.indexOf('updatedAt') + 1;
    all.forEach(function (p) {
      if (isCenter_(p.srcName)) return;
      const added = /^\(เพิ่มในแอป\)/.test(String(p.srcName));
      if (!added && !isActive(p)) return; // Not Active ในสาขา จัดการด้านบนแล้ว
      if (!added && !readOk[p.branch]) return;
      const m = rep[p.branch] || {}, o = outM[p.branch] || {};
      const k1 = nkb_(p.branch, p.name), k2 = nkb_(p.branch, p.srcName), away = m[k1] === 'away' || m[k2] === 'away' || !!o[k1] || !!o[k2];
      let to = '', why = '';
      if (p.status === 'current' && away) { to = 'admit'; why = 'ไป รพ. (Patient_Out/รายงานประจำวัน)'; }
      else if ((p.status === 'home' || p.status === 'admit') && String(p.prevStatus) === 'auto-report' && !away && !added) { to = 'current'; why = 'ยัง Active ในแอปสาขา'; }
      if (!to) return;
      psh.getRange(p._row, iSt).setValue(to);
      psh.getRange(p._row, iPv).setValue(to === 'current' ? '' : 'auto-report');
      psh.getRange(p._row, iUp).setValue(now_());
      logs.push(toRow_({ id: uid_(), pid: p.id, date: today_(), type: 'status', detail: ST_[p.status] + ' → ' + ST_[to] + ' · อัตโนมัติ (' + why + ')', hospital: '', at: now_() }, L_COLS));
    });
    if (logs.length) { const lsh = sheet_('Logs'); lsh.getRange(lsh.getLastRow() + 1, 1, logs.length, L_COLS.length).setValues(logs); }
    cache.remove('bags'); cache.remove('norep'); cache.remove('norep2'); bagMap_(); // คำนวณถุงฟีดใหม่ตอนซิงก์ หน้าเว็บจะได้ไม่ต้องรอ (Note 12/12)
    cache.put('synced', '1', 600);
    return rows.length + logs.length;
  } finally { lock.releaseLock(); }
}

// คนไข้ใหม่ (เข้าวันนี้ถึง 2 วันก่อน) ยังไม่มีชื่อในรายงานประจำวัน → ถือว่าพักอยู่ ต้องฟีดได้ตั้งแต่วันแรก (Note 4/12)
// วันเข้าในอนาคต (จองไว้) = ยังไม่มา ไม่นับ
function ymd_(v) { return v instanceof Date ? Utilities.formatDate(v, 'Asia/Bangkok', 'yyyy-MM-dd') : String(v || '').slice(0, 10); }
function fresh_(p) {
  const t = today_(), d0 = Utilities.formatDate(new Date(Date.now() - 2 * 864e5), 'Asia/Bangkok', 'yyyy-MM-dd');
  const ad = /^\d{4}-\d{2}-\d{2}$/.test(ymd_(p.admitDate)) ? ymd_(p.admitDate) : '', c = ymd_(p.createdAt);
  if (ad && ad > t) return false;
  return (ad >= d0 && ad <= t) || (/^\d{4}-\d{2}-\d{2}$/.test(c) && c >= d0 && c <= t);
}

const ST_ = { current: 'คนไข้ปัจจุบัน', admit: 'แอดมิท รพ.', home: 'กลับบ้าน/จำหน่าย', trash: 'ถังขยะ' };
// คีย์ชื่อสำหรับเทียบ: ตัดคำนำหน้า ช่องว่าง และวรรณยุกต์/สระบนล่าง (ลำดับพิมพ์ต่างกันได้)
function nk_(n) {
  return String(n || '').replace(/[\s\u200b]+/g, '').replace(/^(คุุณ|คุณ|นางสาว|นาง|นาย|Mrs\.?|Mr\.?|Ms\.?|พ\.ต\.อ\.)/i, '')
    .replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, '').toLowerCase();
}
function nkb_(branch, n) { return uwcId_(branch, n) || nk_(n); } // คีย์รายคน: รหัส UWC ถ้ารู้ (24/12/69)
// รายชื่อในรายงานประจำวัน { สาขา: { nameKey: 'in' | 'away' } } · อ่านไม่ได้/รายชื่อน้อยกว่า 20 = ข้ามสาขานั้น
function reportMap_() {
  const out = {};
  Object.keys(REPORTS).forEach(function (b) {
    try {
      const v = SpreadsheetApp.openById(REPORTS[b]).getSheetByName('รายงานวันนี้').getDataRange().getDisplayValues();
      const iN = v[0].indexOf('ผู้ป่วย'), iS = v[0].indexOf('สถานะ');
      if (iN < 0) return;
      const m = {}; let n = 0;
      for (let i = 1; i < v.length; i++) {
        const nm = String(v[i][iN] || '').trim(); if (!nm) continue;
        n++; m[nkb_(b, nm)] = /ไม่อยู่/.test(String(iS >= 0 ? v[i][iS] : '')) ? 'away' : 'in';
      }
      if (n >= 20) out[b] = m;
    } catch (err) {}
  });
  return out;
}

// คนไข้ที่ออกไป รพ./แอดมิท และยังไม่ลงเวลากลับ จาก Patient_Out ของแต่ละสาขา { สาขา: { nameKey: 1 } } (v24 13/12)
function outMap_() {
  const out = {};
  BRANCHES.forEach(function (b) {
    try {
      const sh = SpreadsheetApp.openById(b.id).getSheetByName('Patient_Out'); if (!sh) return;
      const v = sh.getDataRange().getDisplayValues(), h = v[0];
      const iN = h.indexOf('ชื่อคนไข้'), iT = h.indexOf('ประเภท'), iB = h.indexOf('เวลากลับ'); if (iN < 0 || iT < 0 || iB < 0) return;
      const m = {};
      for (let i = 1; i < v.length; i++) {
        if (!String(v[i][iN] || '').trim() || String(v[i][iB] || '').trim()) continue;
        if (/รพ|แอดมิท/.test(String(v[i][iT]))) m[nkb_(b.name, v[i][iN])] = 1;
      }
      out[b.name] = m;
    } catch (err) {}
  });
  return out;
}
// ชื่อคนไข้ปัจจุบันที่ไม่มีในรายงานประจำวัน (ไว้ติดป้ายเตือน) · แคช 10 นาที
function noRepSet_() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('norep2'); if (hit) return JSON.parse(hit);
  const rep = reportMap_(), s = {};
  Object.keys(rep).forEach(function (b) { s[b] = rep[b]; });
  cache.put('norep2', JSON.stringify(s), 600);
  return s;
}

// เจ้าของถุงฟีดจากชีตสาขา (คอลัมน์ ถุงฟีดของ) แบบสด · ช่องในชีตสาขามีค่า = ใช้ค่านั้น (เฉพาะคนที่มีสูตรเดียว), ว่าง = ใช้ค่าในแอป (Note 2/12)
function bagMap_() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('bags'); if (hit) return JSON.parse(hit);
  const m = {};
  BRANCHES.forEach(function (b) {
    try {
      const v = SpreadsheetApp.openById(b.id).getSheetByName('Customer_Profile').getDataRange().getDisplayValues();
      const iN = v[0].indexOf('ชื่อคนไข้'), iB = v[0].indexOf('ถุงฟีดของ');
      if (iN < 0 || iB < 0) return;
      for (let i = 1; i < v.length; i++) {
        const n = String(v[i][iN] || '').trim(), bg = String(v[i][iB] || '').trim();
        if (n && bg) { m[b.name + '|' + n] = bg === 'ญาตินำมา' ? 'relative' : 'center'; const k = feedIdKey_(b.name, n); if (k && !(k in m)) m[k] = m[b.name + '|' + n]; }
      }
    } catch (err) {}
  });
  cache.put('bags', JSON.stringify(m), 1800); // เก็บ 30 นาที รอบซิงก์จะคำนวณใหม่ให้ (Note 12/12)
  return m;
}

// ---------- API ให้หน้าเว็บ ----------
function getAll(key) {
  check_(key);
  const added = 0; // ซิงก์แยกไปที่ syncNow (หน้าแอปเรียกหลังแสดงข้อมูลแล้ว) ไม่ต้องรอ (Note 2/12)
  const bags = bagMap_();
  let rep = {}; try { rep = noRepSet_(); } catch (err) {}
  const pats = readAll_('Patients', P_COLS).filter(function (p) { return !isCenter_(p.srcName); }).map(function (p) {
    delete p._row; try { p.plans = JSON.parse(p.plans || '[]'); } catch (err) { p.plans = []; }
    if (p.route === 'tube' && !p.plans.length) p.plans = [{ formula: '', ml: 0, meals: 4, times: '', bag: 'center' }];
    const sb = p.plans.length === 1 ? bags[p.branch + '|' + p.srcName] || bags[feedIdKey_(p.branch, p.srcName)] : '';
    p.plans.forEach(function (x) { if (sb) x.bag = sb; if (!x.bag) x.bag = 'center'; if (p.route === 'tube' && !(+x.meals)) x.meals = 4; }); // ไม่ระบุ = ถุงศูนย์, ทางสายยืนพื้น 4 มื้อ/วัน (Note 30/11)
    p.admitDate = isoDate_(p.admitDate); if (String(p.age) === '0') p.age = '';
    const rm = rep[p.branch]; p.noRep = !!(rm && p.status === 'current' && !rm[nkb_(p.branch, p.name)] && !rm[nkb_(p.branch, p.srcName)] && !fresh_(p)); // ไม่มีชื่อในรายงานวันนี้ (v24)
    return p;
  });
  const logs = readAll_('Logs', L_COLS).map(function (l) { delete l._row; return l; });
  return { at: now_(), today: today_(), added: added, patients: pats, logs: logs, branches: BRANCHES.map(function (b) { return b.name; }) };
}

// ซิงก์เบื้องหลัง: เพิ่มคนไข้ใหม่ + ย้ายสถานะตามสาขา/รายงานประจำวัน · คืนจำนวนที่เปลี่ยน
function syncNow(key) { check_(key); return syncNew_(); }

function savePatient(key, p) {
  check_(key);
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const sh = sheet_('Patients');
    const all = readAll_('Patients', P_COLS);
    const o = Object.assign({}, p, { plans: JSON.stringify(p.plans || []), updatedAt: now_() });
    let only = null;
    if (!o.id) {
      o.id = uid_(); o.status = o.status || 'current'; o.createdAt = now_(); o.srcName = o.srcName || ('(เพิ่มในแอป) ' + o.name);
      sh.appendRow(toRow_(o, P_COLS));
    } else {
      const cur = all.filter(function (x) { return x.id === o.id; })[0];
      if (!cur) throw new Error('ไม่พบคนไข้');
      P_COLS.forEach(function (c) { if (o[c] === undefined) o[c] = cur[c]; });
      o.srcName = cur.srcName; o.createdAt = cur.createdAt;
      // ส่งกลับเฉพาะช่องที่นักโภชนาการแก้จริงในครั้งนี้ (แก้ชื่อ/หมายเหตุอย่างเดียว ไม่ส่งอะไร)
      const tN = wbTarget_(o) || {}, tC = wbTarget_(cur) || {};
      only = ['f', 'ml', 'n', 't', 'bag'].filter(function (k) { return tN[k] !== undefined && tN[k] !== tC[k]; });
      sh.getRange(cur._row, 1, 1, P_COLS.length).setValues([toRow_(o, P_COLS)]);
    }
    if (only && only.length) { try { writeBack_(o, true, { only: only }); } catch (err) { wbLog_(o, 'ผิดพลาด', String(err)); } } // ส่งไม่ได้ก็ยังบันทึกในแอปตามเดิม
    return o.id;
  } finally { lock.releaseLock(); }
}

function addLog(key, l) {
  check_(key);
  l.id = uid_(); l.at = now_(); l.date = l.date || today_();
  sheet_('Logs').appendRow(toRow_(l, L_COLS));
  return l.id;
}

// ย้ายสถานะ current / admit / home / trash · บันทึกประวัติอัตโนมัติ
function moveStatus(key, pid, to, info) {
  check_(key);
  info = info || {};
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const sh = sheet_('Patients');
    const cur = readAll_('Patients', P_COLS).filter(function (x) { return x.id === pid; })[0];
    if (!cur) throw new Error('ไม่พบคนไข้');
    const from = cur.status;
    sh.getRange(cur._row, P_COLS.indexOf('status') + 1).setValue(to);
    sh.getRange(cur._row, P_COLS.indexOf('prevStatus') + 1).setValue(to === 'trash' ? from : '');
    sh.getRange(cur._row, P_COLS.indexOf('updatedAt') + 1).setValue(now_());
    const L = { current: 'คนไข้ปัจจุบัน', admit: 'แอดมิท รพ.', home: 'กลับบ้าน/จำหน่าย', trash: 'ถังขยะ' };
    if (to !== 'trash' && from !== 'trash') {
      sheet_('Logs').appendRow(toRow_({ id: uid_(), pid: pid, date: info.date || today_(), type: 'status',
        detail: L[from] + ' → ' + L[to] + (info.note ? ' · ' + info.note : ''), hospital: info.hospital || '', at: now_() }, L_COLS));
    }
    return true;
  } finally { lock.releaseLock(); }
}

// ลบถาวร (เฉพาะที่อยู่ในถังขยะ) · ids = [] หรือ 'ALL'
function purge(key, ids) {
  check_(key);
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const sh = sheet_('Patients');
    const all = readAll_('Patients', P_COLS).filter(function (p) { return p.status === 'trash' && (ids === 'ALL' || ids.indexOf(p.id) >= 0); });
    all.sort(function (a, b) { return b._row - a._row; }).forEach(function (p) { sh.deleteRow(p._row); });
    // ทำเครื่องหมายไม่ให้ sync กลับมาอีก
    all.forEach(function (p) {
      if (String(p.srcName).indexOf('(เพิ่มในแอป)') === 0) return;
      sh.appendRow(toRow_({ id: 'x' + uid_(), branch: p.branch, srcName: p.srcName, name: p.name, status: 'purged', updatedAt: now_() }, P_COLS));
    });
    return all.length;
  } finally { lock.releaseLock(); }
}

// ---------- เครื่องมือผู้ดูแล (รันใน editor) ----------
function setupDb() { const ss = db_(); Logger.log(ss.getUrl()); }
function resyncNow() { CacheService.getScriptCache().remove('synced'); Logger.log(syncNew_() + ' added'); }

// ---------- หน้าใหม่ (GitHub) เข้าด้วย LINE + รายชื่อที่อนุมัติ (Note 11/12/69) ----------
// หน้าเดิม (ลิงก์มีรหัส) ยังใช้ได้ จนกว่าคุณ Note จะสั่งปิด
// ผู้ใช้: แท็บ Feed_Users ในชีต NutriElder · Status = approved เท่านั้นที่ใช้งานได้ (คุณ Note เปลี่ยนเอง)
const FEED_LINE_CHANNEL_ID = '2012605928'; // LINE Login channel "UWC Cup Check" (ไม่ใช่ข้อมูลลับ)
const FEED_USER_COLS = ['LineUserId', 'LineName', 'Status', 'RequestedAt', 'ApprovedAt', 'Note', 'บทบาท'];
const FEED_API_FNS_ = { getAll: getAll, syncNow: syncNow, savePatient: savePatient, addLog: addLog, moveStatus: moveStatus, purge: purge };

function doPost(e) {
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    let who;
    try { who = feedVerify_(req.idToken); }
    catch (err) { return feedJson_({ ok: false, auth: true, error: 'ยืนยันตัวตน LINE ไม่ผ่าน กรุณาปิดแล้วเปิดใหม่' }); }
    if (req.action === 'me') { const me = feedMe_(who); if (me.status === 'approved' && req.withData) me.data = getAll(FEED_KEY); return feedJson_(me); } // ส่งรายชื่อมาพร้อมกันในรอบเดียว (Note 12/12)
    if (req.action === 'request') { const a = feedAccess_(who); return feedJson_(a.status === 'approved' ? a : feedRequest_(who)); }
    const acc = feedAccess_(who);
    if (acc.status !== 'approved') return feedJson_({ ok: false, error: 'ยังไม่ได้รับอนุมัติ' });
    if (req.action !== 'call' || !Object.prototype.hasOwnProperty.call(FEED_API_FNS_, req.fn)) return feedJson_({ ok: false, error: 'ไม่รู้จักคำสั่ง' });
    if (acc.role === 'view' && FEED_VIEW_FNS_.indexOf(req.fn) < 0) return feedJson_({ ok: false, error: 'บัญชีนี้ดูได้อย่างเดียว' });
    const args = Array.isArray(req.args) ? req.args : [];
    return feedJson_({ ok: true, result: FEED_API_FNS_[req.fn].apply(null, [FEED_KEY].concat(args)) });
  } catch (err) {
    return feedJson_({ ok: false, error: String((err && err.message) || err) });
  }
}

function feedJson_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function feedVerify_(idToken) {
  if (!idToken) throw new Error('no token');
  const c = CacheService.getScriptCache();
  const ck = 'fv:' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(idToken)));
  const hit = c.get(ck);
  if (hit) return JSON.parse(hit);
  const res = UrlFetchApp.fetch('https://api.line.me/oauth2/v2.1/verify', {
    method: 'post', payload: { id_token: idToken, client_id: FEED_LINE_CHANNEL_ID }, muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) throw new Error('verify failed');
  const j = JSON.parse(res.getContentText());
  if (!j.sub) throw new Error('verify failed');
  const who = { sub: j.sub, name: j.name || '' };
  try { c.put(ck, JSON.stringify(who), 600); } catch (err) {}
  return who;
}

function feedUsersSheet_() {
  const ss = db_();
  let sh = ss.getSheetByName('Feed_Users');
  if (!sh) { sh = ss.insertSheet('Feed_Users'); sh.appendRow(FEED_USER_COLS); sh.setFrozenRows(1); }
  // เพิ่มหัวคอลัมน์ที่ยังไม่มี (เช่น บทบาท 16/12/2569) ต่อท้ายให้เอง
  const n = sh.getLastColumn();
  if (n < FEED_USER_COLS.length) sh.getRange(1, n + 1, 1, FEED_USER_COLS.length - n).setValues([FEED_USER_COLS.slice(n)]);
  return sh;
}

function feedUser_(sub) {
  const v = feedUsersSheet_().getDataRange().getValues();
  for (let i = 1; i < v.length; i++) {
    if (String(v[i][0]) === String(sub)) {
      const o = { row: i + 1 };
      FEED_USER_COLS.forEach(function (k, j) { o[k] = String(v[i][j] == null ? '' : v[i][j]).trim(); });
      return o;
    }
  }
  return null;
}

function feedMe_(who) { return feedAccess_(who); }

// พยาบาลดูหน้าอาหารได้อย่างเดียว (Note 14/12/2569)
// · มีแถว approved ใน Feed_Users = ใช้งานเต็ม (role 'edit')
// · ไม่มีแถว (หรือแถวยัง pending) แต่เป็นพยาบาล = ดูอย่างเดียว (role 'view'):
//     ระบบยา แท็บ Cup_LineUsers สถานะ approved  หรือ  หัตถการพยาบาล แท็บ Web_Users บทบาท พยาบาล/แอดมิน สถานะ approved
// · แถวใน Feed_Users ที่ถูกปิดสิทธิ์ (สถานะอื่น) = เข้าไม่ได้ตามเดิม
const FEED_VIEW_FNS_ = ['getAll', 'syncNow'];
const FEED_MED_SHEET_ID = '1E_bruNoqvmB56y1LTp2HFQ3oCV68gooaPqZButB9XSs';  // ระบบยา (อ่านอย่างเดียว)
const FEED_PROC_SHEET_ID = '1vLD_AQ11twtwACCG5uL_eex49jGz1q65SrBGniJ9fWM'; // หัตถการพยาบาล (อ่านอย่างเดียว)
// แม่ครัว (Note 16/12/2569): แถว approved ใน Feed_Users ที่ช่อง บทบาท = แม่ครัว → ดูอย่างเดียว (เห็นใบจัดอาหาร + ทำ PDF/พิมพ์ป้ายได้ แก้ไขไม่ได้)
const FEED_COOK_ROLES_ = ['แม่ครัว', 'cook'];
function feedAccess_(who) {
  const u = feedUser_(who.sub);
  if (u && u.Status === 'approved' && FEED_COOK_ROLES_.indexOf(String(u['บทบาท'] || '').trim().toLowerCase()) >= 0) return { ok: true, status: 'approved', role: 'view', kind: 'cook', lineName: who.name };
  if (u && u.Status === 'approved') return { ok: true, status: 'approved', role: 'edit', lineName: who.name };
  if ((!u || u.Status === 'pending') && feedNurses_()[who.sub]) return { ok: true, status: 'approved', role: 'view', lineName: who.name };
  return { ok: true, status: u ? u.Status : 'new', lineName: who.name };
}
function feedNurses_() {
  const c = CacheService.getScriptCache(), hit = c.get('feedNurses');
  if (hit) { try { return JSON.parse(hit); } catch (err) {} }
  const out = {};
  function scan(id, tab, idCol, stCol, stVal, okRow) {
    try {
      const v = SpreadsheetApp.openById(id).getSheetByName(tab).getDataRange().getValues(), h = v[0].map(String);
      const iId = h.indexOf(idCol), iS = h.indexOf(stCol);
      for (let i = 1; i < v.length; i++) {
        const sub = String(v[i][iId]).trim();
        if (sub && String(v[i][iS]).trim() === stVal && okRow(v[i], h)) out[sub] = 1;
      }
    } catch (err) { console.error('feedNurses ' + tab + ' ' + err); }
  }
  scan(FEED_MED_SHEET_ID, 'Cup_LineUsers', 'LineUserId', 'Status', 'approved', function () { return true; });
  scan(FEED_PROC_SHEET_ID, 'Web_Users', 'LineUserId', 'สถานะ', 'approved', function (r, h) { return ['พยาบาล', 'แอดมิน'].indexOf(String(r[h.indexOf('บทบาท')]).trim()) >= 0; });
  try { c.put('feedNurses', JSON.stringify(out), 300); } catch (err) {}
  return out;
}

function feedRequest_(who) {
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const u = feedUser_(who.sub);
    if (u) return { ok: true, status: u.Status, lineName: who.name };
    feedUsersSheet_().appendRow([who.sub, who.name, 'pending', now_(), '', '']);
    return { ok: true, status: 'pending', lineName: who.name };
  } finally { lock.releaseLock(); }
}

// ---------- ส่งสูตรกลับแอปสาขา (Customer_Profile) ----------
// เขียนเฉพาะ 5 ช่องที่มีอยู่แล้วทั้ง 3 สาขา (หาช่องจากชื่อหัวคอลัมน์ อนุสาวรีย์ที่ช่องเลื่อนไป 1 ช่องก็ใช้ได้) · ไม่เพิ่มคอลัมน์ ไม่ต้อง Regenerate AppSheet
const WB_ = { name: 'ชื่อคนไข้', act: 'Active/Not', food: 'ประเภทอาหาร',
  f: 'เมนูอาหารทางสายยาง', bag: 'ถุงฟีดของ', ml: 'ฟีด ml/มื้อ', n: 'ฟีด มื้อ/วัน', t: 'เวลาฟีด' };

// ค่าที่ควรอยู่ในชีตสาขา ตามสูตรในแอป · คืน null ถ้าไม่ใช่อาหารทางสายยาง
function wbTarget_(p) {
  let plans = p.plans;
  if (typeof plans === 'string') { try { plans = JSON.parse(plans || '[]'); } catch (err) { plans = []; } }
  plans = (plans || []).filter(function (x) { return x.formula || +x.ml || +x.meals; });
  if (p.route !== 'tube' || !plans.length) return null;
  const bags = plans.map(function (x) { return x.bag === 'relative' ? 'relative' : 'center'; });
  const mixed = bags.some(function (b) { return b !== bags[0]; });
  const one = plans.length === 1;
  const txt = function (x, i) {
    if (one) return String(x.formula || '').trim();
    return [String(x.formula || '').trim(), +x.ml ? x.ml + ' ml' : '', +x.meals ? '×' + x.meals : '',
      x.times ? '(' + String(x.times).trim() + ')' : '', mixed ? (bags[i] === 'relative' ? '[ถุงญาติ]' : '[ถุงศูนย์]') : ''].filter(String).join(' ');
  };
  const times = plans.map(function (x) { return String(x.times || '').trim(); }).filter(String).join(', ');
  return {
    f: plans.map(txt).join(' · '), // แบบเดียวกับที่สาขาเขียนอยู่ เช่น 'BD 1.2:1 350 ml ×3 (06, 12, 18) · Ensure ...'
    ml: one && +plans[0].ml ? String(+plans[0].ml) : (one ? null : ''), // หลายสูตร ml ไม่เท่ากัน → ว่างไว้ ดูในช่องเมนู
    n: String(plans.reduce(function (s, x) { return s + (+x.meals || 0); }, 0) || ''),
    t: times || null,                                   // แอปไม่ได้กรอกเวลา → คงเวลาเดิมในสาขา
    bag: mixed ? null : (bags[0] === 'relative' ? 'ญาตินำมา' : 'ของศูนย์') // ถุงผสม → คงค่าเดิม (บอกในช่องเมนูแทน)
  };
}

// หาแถวคนไข้ในชีตสาขาและเทียบค่า · คืน { skip } หรือ { sh, row, changes:[{k,col,from,to}] }
function wbPlan_(p, cache, opt) {
  opt = opt || {};
  if (!p.srcName || String(p.srcName).indexOf('(เพิ่มในแอป)') === 0) return { skip: 'เพิ่มในแอป ไม่มีแถวในแอปสาขา' };
  const tg = wbTarget_(p); if (!tg) return { skip: 'ไม่ใช่อาหารทางสายยาง' };
  const b = BRANCHES.filter(function (x) { return x.name === p.branch; })[0]; if (!b) return { skip: 'ไม่รู้จักสาขา' };
  cache = cache || {};
  if (!cache[b.name]) {
    const sh = SpreadsheetApp.openById(b.id).getSheetByName('Customer_Profile');
    cache[b.name] = { sh: sh, v: sh.getDataRange().getDisplayValues() };
  }
  const sh = cache[b.name].sh, v = cache[b.name].v, h = v[0];
  const I = {}; for (const k in WB_) I[k] = h.indexOf(WB_[k]);
  if (['name', 'act', 'food', 'f', 'bag', 'ml', 'n', 't'].some(function (k) { return I[k] < 0; })) return { skip: 'หาหัวคอลัมน์ไม่ครบในสาขา' };
  const rows = [], act = function (ok) { for (let i = 1; i < v.length; i++) if (String(v[i][I.act]).trim() === 'Active' && ok(String(v[i][I.name]).trim())) rows.push(i); };
  act(function (n) { return n === String(p.srcName).trim(); });
  if (!rows.length) act(function (n) { return uidSame_(p.branch, n, p.srcName) === true; }); // ชื่อในสาขาเปลี่ยน แต่รหัสเดียวกัน
  if (rows.length !== 1) return { skip: rows.length ? 'ชื่อซ้ำในสาขา ' + rows.length + ' แถว' : 'ไม่พบชื่อที่ Active ในสาขา' };
  const r = v[rows[0]];
  if (String(r[I.food]).trim() !== 'อาหารทางสายยาง') return { skip: 'สาขาตั้งประเภทอาหารเป็น ' + (r[I.food] || '(ว่าง)') };
  const changes = [];
  ['f', 'ml', 'n', 't', 'bag'].forEach(function (k) {
    if (tg[k] === null || (opt.only && opt.only.indexOf(k) < 0)) return;
    const from = String(r[I[k]] || '').trim(), to = String(tg[k]);
    if (opt.backfill && k === 'bag' && from === '' && to === 'ของศูนย์') return; // ว่าง = ถุงศูนย์อยู่แล้ว ไม่ต้องเติม
    const same = (k === 'ml' || k === 'n') ? (parseFloat(from) || 0) === (parseFloat(to) || 0) && (from === '') === (to === '') : from === to;
    if (!same) changes.push({ k: k, col: I[k] + 1, from: from, to: to });
  });
  return { sh: sh, row: rows[0] + 1, changes: changes };
}

function writeBack_(p, logIt, opt) {
  const pl = wbPlan_(p, null, opt);
  if (pl.skip) { if (logIt && p.route === 'tube') wbLog_(p, 'ข้าม', pl.skip); return pl; }
  if (!pl.changes.length) return pl;
  pl.changes.forEach(function (c) {
    const cell = pl.sh.getRange(pl.row, c.col);
    if (c.k === 'f' || c.k === 't') cell.setNumberFormat('@'); // เก็บเป็นข้อความ กันชีตแปลง 06:00 / 2:1 เป็นเวลา
    cell.setValue(c.to);
  });
  CacheService.getScriptCache().remove('bags');
  if (logIt) wbLog_(p, 'ส่งแล้ว', pl.changes.map(function (c) { return WB_[c.k] + ': ' + (c.from || '(ว่าง)') + ' → ' + (c.to || '(ว่าง)'); }).join(' | '));
  return pl;
}

// บันทึกการส่งกลับไว้ในแท็บ SyncLog ของชีตแอปเอง (ไม่ปนกับประวัติอาหารในหน้าแอป)
function wbLog_(p, result, detail) {
  const ss = db_(); let sh = ss.getSheetByName('SyncLog');
  if (!sh) { sh = ss.insertSheet('SyncLog'); sh.appendRow(['at', 'branch', 'name', 'result', 'detail']); sh.setFrozenRows(1); }
  sh.appendRow([now_(), p.branch || '', p.srcName || p.name || '', result, detail || '']);
}

// ผู้ดูแลรันใน editor: ดูก่อนว่าจะเปลี่ยนอะไร (ไม่เขียนอะไรเลย)
function diffBranches() {
  const cache = {}; let n = 0;
  readAll_('Patients', P_COLS).filter(function (p) { return p.route === 'tube' && (p.status === 'current' || p.status === 'admit'); }).forEach(function (p) {
    const pl = wbPlan_(p, cache, { backfill: true });
    if (pl.skip) { Logger.log('[ข้าม] ' + p.branch + ' · ' + p.srcName + ' · ' + pl.skip); return; }
    if (!pl.changes.length) return;
    n++; Logger.log('[จะเปลี่ยน] ' + p.branch + ' · ' + p.srcName + ' แถว ' + pl.row + '\n  ' +
      pl.changes.map(function (c) { return WB_[c.k] + ': ' + (c.from || '(ว่าง)') + ' → ' + (c.to || '(ว่าง)'); }).join('\n  '));
  });
  Logger.log('รวมจะเปลี่ยน ' + n + ' คน');
}

// ผู้ดูแลรันใน editor หลังนักโภชนาการตรวจรายชื่อจาก diffBranches แล้ว · ส่งเฉพาะชื่อที่ยืนยันว่าสูตรในแอปถูก
// ตัวอย่าง: applyBackfill(['ลัดดา จ้อยสาร', 'คุณเฉลิมเกีรยติ เฉลิมลาภสกุล'])
function applyBackfill(names) {
  if (!names || !names.length) throw new Error('ใส่รายชื่อที่ตรวจแล้วก่อน');
  let n = 0;
  readAll_('Patients', P_COLS).filter(function (p) { return p.route === 'tube' && (p.status === 'current' || p.status === 'admit') && names.indexOf(p.srcName) >= 0; }).forEach(function (p) {
    try { const pl = writeBack_(p, true, { backfill: true }); if (pl.changes && pl.changes.length) n++; } catch (err) { wbLog_(p, 'ผิดพลาด', String(err)); }
  });
  Logger.log('ส่งแล้ว ' + n + ' คน');
}
