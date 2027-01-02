// node --experimental-sqlite tools/test-pt-db.js <worker file>   physioApi of a whole worker with D1 (made-up names only)
const { DatabaseSync } = require('node:sqlite'), fs = require('fs');
const raw = new DatabaseSync(':memory:');
const st = (sql, a = []) => ({ bind: (...v) => st(sql, v), all: async () => ({ results: raw.prepare(sql).all(...a) }), run: async () => ({ results: /^SELECT/.test(sql) ? raw.prepare(sql).all(...a) : (raw.prepare(sql).run(...a), []) }) });
const db = { prepare: (s) => st(s), batch: async (q) => { const o = []; for (const x of q) o.push(await x.run()); return o; } };
let cache = new Map(), google, now = Date.now(), calls = []; const real = Date.now; Date.now = () => now;
global.caches = { default: { match: async (r) => cache.has(r.url) ? new Response(cache.get(r.url)) : undefined, put: async (r, v) => { cache.set(r.url, await v.text()); }, delete: async (r) => cache.delete(r.url) } };
global.fetch = async (u, o) => { u = String(u); if (/api\.line\.me/.test(u)) { const t = o.body.get('id_token'); return new Response(JSON.stringify({ sub: t, exp: now / 1e3 + 3000 }), { status: t === 'bad' ? 400 : 200 }); }
  const b = JSON.parse(o.body); calls.push(b); return new Response(JSON.stringify(google(b))); };
const src = fs.readFileSync(process.argv[2], 'utf8').replace(/export\s*\{\s*worker_default as default\s*\};?/, 'return worker_default;').replace(/export default \{/, 'return {');
const W = new Function(src)();
const ask = async (b, d = db) => { const w = []; const r = await W.fetch(new Request('https://x.test/physio/api', { method: 'POST', body: JSON.stringify(b) }), { RDB: d }, { waitUntil: (p) => w.push(p) }); const j = await r.json(); await Promise.all(w); return j; };
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad = 1; };
(async () => {
  const P = [{ key: 'สมมติ หนึ่ง · A', name: 'สมมติ หนึ่ง', zone: 'Z1', admit: 'secret', lastLog: 'secret', hasPlan: true }, { key: 'จอง · A', name: 'จอง', future: true }];
  const me = { ok: true, status: 'approved', role: 'นักกายภาพ', branches: ['A'] }; let m = { u1: me, u2: { ...me, branches: ['B'] }, u3: { ...me, role: 'CS' }, u4: { ok: true, status: 'pending' }, u5: me };
  google = (b) => b.action === 'me' ? m[b.idToken] : b.action === 'boot' ? { ok: true, today: 'd', patients: P, logs: [{ msg: 'secret' }], openCourses: 1 } : { ok: true, got: b };
  const B = { action: 'boot', branch: 'A' }, drop = () => cache.clear();
  ok((await ask({ ...B, cached: 1, idToken: 'u1' })).miss, 'nothing kept: miss');
  await ask({ action: 'me', idToken: 'u1' }); ok((await ask({ ...B, idToken: 'u1' })).logs.length === 1, 'fresh answer passed on whole');
  ok(!(await ask({ ...B, cached: 1, idToken: 'u1' })).names, "account's own copy still comes first"); drop();
  let j = await ask({ ...B, cached: 1, idToken: 'u1' });
  ok(j.cached && j.names === 1 && j.patients.length === 1 && j.patients[0].name === 'สมมติ หนึ่ง' && !j.logs.length, 'names given when the cache is empty');
  const all = JSON.stringify(raw.prepare('SELECT * FROM ph_names').all()) + JSON.stringify(raw.prepare('SELECT * FROM ph_perm').all());
  ok(!/secret|u1|hasPlan/.test(all), 'only names and zone stored, no LINE id');
  ok((await ask({ ...B, cached: 1, idToken: 'u5' })).miss, 'account not seen by Google yet: no names');
  await ask({ action: 'me', idToken: 'u5' }); ok((await ask({ ...B, cached: 1, idToken: 'u5' })).names, 'new device or account, right after me: names');
  for (const u of ['u2', 'u3', 'u4']) { await ask({ action: 'me', idToken: u }); ok((await ask({ ...B, cached: 1, idToken: u })).miss, { u2: 'other branch', u3: 'CS', u4: 'not approved' }[u] + ': no names'); }
  m.u5 = { ok: true, status: 'blocked' }; await ask({ action: 'me', idToken: 'u5' }); ok((await ask({ ...B, cached: 1, idToken: 'u5' })).miss, 'right taken away: no names');
  const q = { action: 'saveLog', patient: 'สมมติ หนึ่ง · A', msg: 'บันทึก', photos: ['p'], send: true, idToken: 'u1' }, n = calls.length, r = await ask(q);
  ok(calls.length === n + 1 && JSON.stringify(calls[n]) === JSON.stringify(q) && r.ok, 'a save goes to Google once, unchanged');
  const broken = { prepare() { throw new Error('down'); }, batch() { throw new Error('down'); } }; console.error = () => {}; drop();
  ok((await ask({ ...B, cached: 1, idToken: 'u1' }, broken)).miss && (await ask({ ...B, idToken: 'u1' }, broken)).ok && (await ask({ action: 'me', idToken: 'u1' }, broken)).ok, 'database down: works as before');
  drop(); { const w = [], r0 = await W.fetch(new Request('https://x.test/physio/api', { method: 'POST', body: JSON.stringify({ ...B, cached: 1, idToken: 'u1' }) }), {}, { waitUntil: (p) => w.push(p) }); ok((await r0.json()).miss, 'no database: as before'); }
  now += 864e5 + 1; drop(); ok((await ask({ ...B, cached: 1, idToken: 'u1' })).miss, 'older than 24 h: no names');
  process.exit(bad);
})();
