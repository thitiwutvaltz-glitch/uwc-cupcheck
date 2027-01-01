/* ทดสอบหน้าแรกกายภาพ: อ่านแบบเดิม กับอ่านพร้อมกันผ่าน Sheets API ต้องได้ผลเท่ากัน (ชื่อสมมติทั้งหมด)
   node tools/test-physio-fast.js */
const fs = require('fs'), vm = require('vm'), path = require('path');
const code = ['physio-api.gs', 'shared-UwcId.gs'].map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
const SEP = ' · ', BR = ['Victory', 'ศรีนครินทร์', 'พระราม 3'], DAY = 864e5;
const parts = (d, tz) => { const o = {}; new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(d).forEach(p => o[p.type] = p.value); return o; };
const wall = (d, tz) => { const p = parts(d, tz); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second); };
const fmt = (d, tz, f) => { const p = parts(d, tz); if (f === 'Z') { const m = Math.round((wall(d, tz) - Math.floor(d / 1000) * 1000) / 6e4), a = Math.abs(m); return (m < 0 ? '-' : '+') + String(a / 60 | 0).padStart(2, 0) + String(a % 60).padStart(2, 0); }
  return f.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute); };
function world(tz, api) {
  const now = Date.now(), mid = n => { const t = fmt(new Date(now - n * DAY), 'Asia/Bangkok', 'yyyy-MM-dd'); return new Date(Date.parse(t + 'T00:00:00Z') - (wall(new Date(now), tz) - Math.floor(now / 1000) * 1000)); };
  const P = [], L = [], plan = [], res = [], ids = [];
  BR.forEach((b, bi) => { for (let i = 0; i < 12; i++) { const n = 'สมมติ' + bi + '-' + i, k = n + SEP + b; P.push([k, n, b, 'Z' + (i % 3), i % 4 ? mid(i * 3) : '', i % 5 ? mid(i % 3) : '']); res.push(['U' + bi + i, n, n, ['VIC', 'SRI', 'RM3'][bi], 'Z', i === 11 ? 'ออกแล้ว' : 'Active', mid(i)]); ids.push([['VIC', 'SRI', 'RM3'][bi], n, 'U' + bi + i]); if (i % 2) plan.push([k, '70', 'x', 'x', 'x', 'x', new Date(now - i * 1e7)]); } });
  for (let i = 0; i < 700; i++) { const p = P[(i * 7) % P.length]; L.push([(0x10000000 + i).toString(16), mid(Math.floor((699 - i) / 20)), p[0], i % 9 ? p[2] : '', 'PT', 'Standard', i % 50 ? 'ข้อความ\nสองบรรทัด' : '', i % 3 ? 'a.jpg' : '', '', '', '', '', '', i % 2 === 0, i % 4 ? '' : new Date(now - 5e6), new Date(now - (699 - i) * 1e6)]); }
  const S = { main: { 'ผู้ป่วย': [['รหัสผู้ป่วย', 'ชื่อผู้ป่วย', 'สาขา', 'Zone', 'วันที่เข้าพัก', 'บันทึกเวรล่าสุด'], ...P], 'แผนกายภาพ': [['ผู้ป่วย', 'อายุ', 'การวินิจฉัย', 'สถานะปัจจุบัน', 'ผลประเมินแรกรับ', 'การรักษา', 'อัปเดตล่าสุด'], ...plan],
      'คอร์สใกล้หมด': [['ID', 'สาขา', 'ผู้ป่วย', 'ต่อคอร์สแล้ว'], ['c1', BR[0], P[0][0], false], ['c2', BR[0], P[1][0], true], ['c3', BR[2], P[25][0], '']],
      'บันทึกกายภาพ': [['ID', 'วันที่', 'ผู้ป่วย', 'สาขา', 'ชนิดกายภาพ', 'รูปแบบเวลา', 'ข้อความถึงญาติ', 'รูป 1', 'รูป 2', 'รูป 3', 'วิดีโอ', 'วิดีโอ 2', 'วิดีโอ 3', 'ส่งให้ญาติ', 'ส่งแล้วเมื่อ', 'บันทึกเมื่อ'], ...L] },
    reg: { 'Residents': [['ResidentID', 'ชื่อ-สกุล', 'ชื่อในแอปสาขา', 'Branch', 'Zone', 'Status', 'วันที่เข้าพัก'], ...res], 'ชื่อกับรหัส': [['สาขา', 'ชื่อที่เคยเขียน', 'รหัส UWC'], ...ids] } };
  const st = { reads: 0, api: 0 }, cache = {}, props = {};
  const rng = (v, r, c, nr, nc) => ({ getValues: () => { st.reads++; const o = []; for (let i = 0; i < nr; i++) { const a = []; for (let j = 0; j < nc; j++) a.push((v[r - 1 + i] || [])[c - 1 + j] ?? ''); o.push(a); } return o; } });
  const book = B => ({ getSpreadsheetTimeZone: () => tz, getSheetByName: n => { const v = B[n]; return v ? { getName: () => n, getLastRow: () => v.length, getLastColumn: () => v[0].length, getDataRange: () => rng(v, 1, 1, v.length, v[0].length), getRange: (r, c, a, b) => rng(v, r, c, a, b) } : null; } });
  const ctx = { console: { log() {}, error(x) { st.err = String(x); } }, st, props, cache, S, JSON, Date, Math };
  const id = code.match(/var SHEET_ID = '([^']+)'/)[1];
  ctx.SpreadsheetApp = { openById: i => book(i === id ? S.main : S.reg) };
  const C = { get: k => cache[k] ?? null, getAll: ks => Object.fromEntries(ks.filter(k => k in cache).map(k => [k, cache[k]])), put: (k, v) => { cache[k] = v; }, putAll: m => Object.assign(cache, m), remove: k => { delete cache[k]; } };
  ctx.CacheService = { getScriptCache: () => C };
  ctx.PropertiesService = { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) };
  ctx.Utilities = { formatDate: fmt }; ctx.ScriptApp = { getOAuthToken: () => 't' };
  ctx.UrlFetchApp = { fetchAll: L => L.map(q => { st.api++; if (!api) return { getResponseCode: () => 403, getContentText: () => 'disabled' };
    const B = q.url.includes(id) ? S.main : S.reg, vr = [...new URL(q.url).searchParams.getAll('ranges')].map(a => { const m = a.match(/^'(.+)'!(?:1:1|A(\d*):([A-Z]+))$/), v = B[m[1]], one = a.endsWith('1:1'), w = m[3] === 'D' ? 4 : 99;
      return { values: (one ? v.slice(0, 1) : v.slice((+m[2] || 1) - 1)).map(r => { const o = r.slice(0, w).map(x => x instanceof Date ? wall(x, tz) / DAY + 25569 + (x.getMilliseconds() / DAY) : x); while (o.length && o[o.length - 1] === '') o.pop(); return o; }) }; });
    return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ valueRanges: vr }) }; }) };
  vm.createContext(ctx); vm.runInContext(code, ctx); return ctx;
}
const boot = (w, b) => { const o = w.boot_({ branch: b }, { branches: BR, sub: 's', role: 'x' }), f = o.fast; delete o.fast; delete o.me; return [JSON.stringify(o), f, o]; };
let bad = 0; const ok = (n, x) => { console.log((x ? 'ok   ' : 'FAIL ') + n); if (!x) bad++; };
for (const tz of ['Asia/Bangkok', 'America/Anchorage', 'America/Los_Angeles']) {
  const a = world(tz, false), b = world(tz, true), c = world(tz, true); c.props.PHYSIO_FAST = 'off';
  BR.forEach(br => { const x = boot(a, br), y = boot(b, br), z = boot(c, br); ok(tz + ' ' + br + ' เท่ากัน · ' + y[2].patients.length + ' คน ' + y[2].logs.length + ' บันทึกวันนี้', x[0] === y[0] && y[2].logs.length > 0 && y[1] === 1 && z[1] === 0 && z[0] === x[0] && (br !== BR[0] || x[1] === 0)); });
  console.log('     อ่านชีตทีละครั้ง เดิม ' + a.st.reads + ' → ใหม่ ' + b.st.reads + ' · API ' + b.st.api);
}
{ // แถวเพิ่มหลังจำจำนวนแถว และแถวถูกลบ
  const a = world('Asia/Bangkok', false), b = world('Asia/Bangkok', true); b.props.preH = JSON.stringify({ tz: 'Asia/Bangkok', rtz: 'Asia/Bangkok', n: 640 }); ok('จำนวนแถวที่จำไว้เก่า', boot(a, BR[0])[0] === boot(b, BR[0])[0]);
  const d = world('Asia/Bangkok', true); d.props.preH = JSON.stringify({ tz: 'Asia/Bangkok', rtz: 'Asia/Bangkok', n: 2000 }); ok('แถวหายไปมาก', boot(a, BR[1])[0] === boot(d, BR[1])[0]); }
process.exit(bad ? 1 : 0);
