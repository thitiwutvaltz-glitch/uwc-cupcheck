// node tools/test-pt-pages.js <worker file>   branchPages copy of a whole worker (made-up names only)
const fs = require('fs'); let cache = new Map(), calls = [], down = false, now = Date.now(); Date.now = () => now;
global.caches = { default: { match: async (r) => cache.has(r.url) ? new Response(cache.get(r.url)) : undefined, put: async (r, v) => { cache.set(r.url, await v.text()); }, delete: async (r) => cache.delete(r.url) } };
const K1 = 'สมมติ หนึ่ง · A', K2 = 'สมมติ สอง · A', pg = (key) => ({ key, days: 7, plan: {}, logs: [{ id: 'x' }], courses: [], groups: [] });
const me = { ok: true, status: 'approved', role: 'นักกายภาพ', branches: ['A'] }, m = { u1: me, u2: { ...me, branches: ['B'] }, u3: { ...me, role: 'CS' }, u4: { ok: true, status: 'pending' } };
global.fetch = async (u, o) => { u = String(u); if (/api\.line\.me/.test(u)) { const t = o.body.get('id_token'); return new Response(JSON.stringify({ sub: t, exp: now / 1e3 + 3000 }), { status: t === 'bad' ? 400 : 200 }); }
  if (down) throw new Error('down'); const b = JSON.parse(o.body); calls.push(b);
  return new Response(JSON.stringify(b.action === 'me' ? m[b.idToken] : b.action === 'branchPages' ? { ok: true, pages: { [K1]: pg(K1), [K2]: pg(K2) } } : { ok: true })); };
const W = new Function(fs.readFileSync(process.argv[2], 'utf8').replace(/export\s*\{\s*worker_default as default\s*\};?/, 'return worker_default;').replace(/export default \{/, 'return {'))();
const ask = async (b) => { const w = [], r = await W.fetch(new Request('https://x.test/physio/api', { method: 'POST', body: JSON.stringify(b) }), {}, { waitUntil: (p) => w.push(p) }); const j = await r.json(); await Promise.all(w); return j; };
let bad = 0; const ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad = 1; };
(async () => {
  const B = { action: 'branchPages', branch: 'A', days: 7 }, C = { ...B, cached: 1 };
  for (const u of Object.keys(m)) await ask({ action: 'me', idToken: u });
  let n = calls.length; ok((await ask({ ...C, idToken: 'u1' })).miss && calls.length === n, 'nothing kept: miss, Google not called');
  for (const u of ['u2', 'u3', 'u4']) await ask({ ...B, idToken: u }); ok((await ask({ ...C, idToken: 'u1' })).miss, 'answers to other accounts are not kept');
  const f = await ask({ ...B, idToken: 'u1' }); ok(f.pages[K1] && !f.cached, 'fresh answer passed on');
  n = calls.length; const c = await ask({ ...C, idToken: 'u1' }); ok(c.cached && c.cachedAt === now && c.pages[K2].logs.length === 1 && calls.length === n, 'copy at once, Google not called');
  for (const u of ['u2', 'u3', 'u4', 'bad', 'new']) ok((await ask({ ...C, idToken: u })).miss, u + ' (other branch, CS, pending, bad sign-in, unknown): no copy');
  ok((await ask({ ...C, days: 60, idToken: 'u1' })).miss, 'other day range: no copy');
  for (const a of ['saveLog', 'editLog']) { await ask({ ...B, idToken: 'u1' }); const q = { action: a, patient: K1, msg: 'บันทึก', send: true, idToken: 'u1' }; n = calls.length; await ask(q);
    const d = await ask({ ...C, idToken: 'u1' }); ok(calls.length === n + 1 && JSON.stringify(calls[n]) === JSON.stringify(q) && !d.pages[K1] && d.pages[K2], a + ': sent once unchanged, that patient leaves the copy'); }
  await ask({ ...B, idToken: 'u1' }); await ask({ action: 'savePlan', key: K2, idToken: 'u1' }); ok(!(await ask({ ...C, idToken: 'u1' })).pages[K2], 'savePlan: that patient leaves the copy');
  down = true; ok((await ask({ ...B, idToken: 'u1' })).ok === false && (await ask({ ...C, idToken: 'u1' })).cached, 'Google down: error for fresh, copy stays');
  process.exit(bad);
})();
