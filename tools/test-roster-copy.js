// node --experimental-sqlite tools/test-roster-copy.js  (made-up names only)
const { DatabaseSync } = require('node:sqlite'), fs = require('fs'), path = require('path');
const raw = new DatabaseSync(':memory:');
const st = (sql, a = []) => ({ sql, a, bind: (...v) => st(sql, v),
  first: async () => raw.prepare(sql).get(...fix(sql, a)) || null, all: async () => ({ results: raw.prepare(sql).all(...fix(sql, a)) }), run: async () => raw.prepare(sql).run(...fix(sql, a)) });
const fix = (sql, a) => /\?1/.test(sql) ? [Object.fromEntries(a.map((v, i) => [String(i + 1), v]))] : a;
const db = { prepare: (s) => st(s), batch: async (q) => { for (const x of q) await x.run(); } };
const cache = {}; let now = 1e12, google, tabs = { roster: true }, calls = 0;
const D = class extends Date { static now() { return now; } };
const env0 = { SAFE: {}, SUPPLY_API: 'g', TABS_FRESH_S: 300, Date: D, sha: async (s) => require('crypto').createHash('sha256').update(s).digest('hex'),
  cGet: async (k) => cache[k], cPut: async (k, v) => { cache[k] = v; }, gas: async () => ({ ok: true, tabs }), verifyLine: async (t) => t ? { sub: t } : null,
  jres: (o, s) => new Response(JSON.stringify(o), { status: s || 200 }), fetch: async (u, o) => { calls++; const r = google(JSON.parse(o.body)); return new Response(typeof r === 'string' ? r : JSON.stringify(r)); }, console: { error() {} } };
const src = fs.readFileSync(path.join(__dirname, 'worker-roster-copy.js'), 'utf8');
const rosterApi = new Function(...Object.keys(env0), src + ';return rosterApi')(...Object.values(env0));
const ask = async (b, d = db) => { let w; const r = await rosterApi(new Request('http://x', { method: 'POST', body: JSON.stringify(b) }), { RDB: d }, { waitUntil: (p) => { w = p; } }); const j = await r.json(); await w; return j; };
const row = (br) => ({ id: '1', d: '2027-01-02', br, t: '09:00', p: 'ครูเอ', n: 'สมมติ หนึ่ง', k: 'PT', e: false, m: 20, s: 'คิว', x: 'ทำแล้ว', lg: 1, lr: 1, mw: 'secret' });
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad = 1; };
(async () => {
  const full = (b) => ({ ok: true, only: '', months: (b.yms || [b.ym]).map((ym) => ({ ok: true, only: '', br: b.br, ym, list: [row(b.br), { ...row(b.br), id: '2', x: 'งด', n: 'secret' }, { ...row(b.br), id: '3', s: 'ลา', n: 'ลาป่วย', x: '' }], adm: ['secret'], course: ['secret'] })) });
  const Q = { action: 'rosterPt', br: 'A', ym: '2027-01', yms: ['2027-01', '2027-02'] };
  google = full;
  ok((await ask({ ...Q, cached: 1, idToken: 'u1' })).miss, 'nothing kept yet, no table yet: miss');
  ok((await ask({ ...Q, idToken: 'u1' })).months[0].adm, 'fresh answer passed on whole');
  let j = await ask({ ...Q, cached: 1, idToken: 'u1' });
  ok(j.copy && j.months.length === 2 && j.months[0].list[0].n === 'สมมติ หนึ่ง', 'copy given to the same account');
  ok(!/secret/.test(JSON.stringify(raw.prepare('SELECT * FROM pt_copy').all())), 'courses, admissions, mismatch notes not stored');
  ok(j.months[0].list.length === 2 && j.months[0].list[1].n === 'วันหยุด' && !/ทำแล้ว|ลาป่วย|"l[gr]"/.test(JSON.stringify(j)), 'treatment results, cancelled queues, sick leave not stored');
  ok((await ask({ ...Q, cached: 1, idToken: 'u2' })).miss, 'account never let in by Google: no copy');
  ok((await ask({ ...Q, cached: 1 })).miss, 'no LINE login: no copy');
  google = (b) => full({ ...b, br: 'B' }); const g2 = google; google = (b) => ({ ...g2(b), only: 'B' });
  await ask({ ...Q, idToken: 'u3' });
  ok((await ask({ ...Q, cached: 1, idToken: 'u3' })).miss, 'one-branch account asks another branch: no copy');
  ok((await ask({ ...Q, br: 'B', cached: 1, idToken: 'u3' })).copy, 'one-branch account gets its own branch');
  ok((await ask({ action: 'copyDrop', br: 'A', idToken: 'u3' })).miss && (await ask({ ...Q, cached: 1, idToken: 'u1' })).copy, 'and cannot delete another branch copy');
  google = () => ({ ok: false, code: 'denied' }); await ask({ ...Q, idToken: 'u1' });
  ok((await ask({ ...Q, cached: 1, idToken: 'u1' })).miss, 'refused by Google once: no copy any more');
  google = full; await ask({ ...Q, idToken: 'u1' }); cache['t/u1'] = { tabs: {} };
  ok((await ask({ ...Q, cached: 1, idToken: 'u1' })).miss, 'roster right taken away: no copy'); cache['t/u1'] = { tabs };
  now += 5000; ok((await ask({ action: 'copyDrop', br: 'A', idToken: 'u1' })).ok && (await ask({ ...Q, cached: 1, idToken: 'u1' })).miss, 'a save deletes the copy');
  google = (b) => { now += 3000; raw.prepare('INSERT OR REPLACE INTO pt_drop VALUES (?, ?)').run('A', now - 1000); return full(b); };
  await ask({ ...Q, idToken: 'u1' }); ok((await ask({ ...Q, cached: 1, idToken: 'u1' })).miss, 'read started before a save is not kept');
  google = full; now += 1000; await ask({ ...Q, idToken: 'u1' }); ok((await ask({ ...Q, cached: 1, idToken: 'u1' })).copy, 'kept again after');
  now += 12 * 3600e3 + 1; ok((await ask({ ...Q, cached: 1, idToken: 'u1' })).miss, 'older than 12 h: no copy');
  const broken = { prepare() { throw new Error('down'); }, batch() { throw new Error('down'); } };
  ok((await ask({ ...Q, idToken: 'u1' }, broken)).months && (await ask({ ...Q, cached: 1, idToken: 'u1' }, broken)).miss, 'database down: fresh data still works');
  ok((await ask({ ...Q, idToken: 'u1' }, undefined)).months, 'no database: works as before');
  ok((await ask({ action: 'rosterPtDel', idToken: 'u1' })).error, 'other actions refused');
  google = () => '<html>'; ok(!(await ask({ ...Q, idToken: 'u1' })).ok, 'Google error page: reported as an error');
  process.exit(bad);
})();
