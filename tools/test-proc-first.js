// node tools/test-proc-first.js <worker file>   procApi of a whole worker, made-up names only
const fs = require('fs'); let cache = new Map(), google, now = Date.UTC(2027, 0, 2, 3), calls = []; Date.now = () => now;
const RD = Date; global.Date = class extends RD { constructor(...a) { a.length ? super(...a) : super(now); } static now() { return now; } };
global.caches = { default: { match: async (r) => cache.has(r.url) ? new Response(cache.get(r.url)) : undefined, put: async (r, v) => { cache.set(r.url, await v.text()); }, delete: async (r) => cache.delete(r.url) } };
global.fetch = async (u, o) => { u = String(u); if (/api\.line\.me/.test(u)) { const t = o.body.get('id_token'); return new Response(JSON.stringify({ sub: t, exp: now / 1e3 + 3000 }), { status: t === 'bad' ? 400 : 200 }); }
  const b = JSON.parse(o.body); calls.push(b); const g = google(b); if (g === null) throw new Error('down'); return new Response(JSON.stringify(g)); };
const src = fs.readFileSync(process.argv[2], 'utf8').replace(/export\s*\{\s*worker_default as default\s*\};?/, 'return worker_default;').replace(/export default \{/, 'return {');
const W = new Function(src)();
const ask = async (b) => { const w = []; const r = await W.fetch(new Request('https://x.test/proc/api', { method: 'POST', body: JSON.stringify(b) }), {}, { waitUntil: (p) => w.push(p) }); const j = await r.json(); await Promise.all(w); return j; };
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad = 1; };
(async () => {
  const N = { ok: true, status: 'approved', name: 'พยาบาล สมมติ', role: 'พยาบาล', branches: ['A'] }, m = { n1: N, n2: { ...N, name: 'สอง' }, b1: { ...N, branches: ['B'] }, ad: { ...N, role: 'แอดมิน', branches: ['A', 'B'] }, pd: { ok: true, status: 'pending' } };
  let today = '2027-01-02';
  google = (b) => b.action === 'me' ? m[b.idToken] : b.action === 'boot' ? { ok: true, today, patients: [{ key: 'สมมติ · A', name: 'สมมติ' }], nurses: ['ก'], items: [m[b.idToken].role === 'แอดมิน' ? { id: 1, fee: 99 } : { id: 1 }], due: [{}], urgent: 2, catalog: [{ name: 'x' }], me: { sub: b.idToken, name: m[b.idToken].name, role: m[b.idToken].role } } : { ok: true, got: b.action };
  const boot = (u, c, br = 'A') => ask({ action: 'boot', branch: br, idToken: u, ...(c ? { cached: 1 } : {}) }), me = (u, c) => ask({ action: 'me', idToken: u, ...(c ? { cached: 1 } : {}) });
  ok((await me('n1', 1)).miss && (await boot('n1', 1)).miss && !calls.length, 'nothing kept: miss, Google not called');
  await me('n1'); let j = await me('n1', 1); ok(j.cached && j.name === N.name && j.branches[0] === 'A', "account's own rights kept");
  ok((await me('n2', 1)).miss, 'another account gets no rights from it');
  j = await boot('n1'); ok(j.me.sub === 'n1' && !j.cached, 'fresh answer passed on whole'); now += 1000;
  ok((await boot('n2', 1)).miss, 'account not seen by Google: miss'); await me('n2');
  j = await boot('n2', 1); ok(j.cached && j.items.length === 1 && j.urgent === 2 && !JSON.stringify(j).includes('n1') && !JSON.stringify(j).includes(N.name), 'same role + branch: whole copy, no name or id of who opened it');
  await me('ad'); ok((await boot('ad', 1)).miss, 'other role: miss'); await boot('ad'); now += 1000; ok((await boot('ad', 1)).items[0].fee === 99 && !(await boot('n1', 1)).items[0].fee, 'fees only for the role that sees them');
  for (const u of ['b1', 'pd']) { await me(u); ok((await boot(u, 1)).miss, u + ': no right to the branch, miss'); }
  ok((await boot('bad', 1)).miss, 'LINE refuses: miss');
  const q = { action: 'saveVisit', branch: 'A', patient: 'สมมติ · A', idToken: 'n1' }, n = calls.length; await ask(q); ok(calls.length === n + 1 && JSON.stringify(calls[n]) === JSON.stringify(q), 'a save goes to Google once, unchanged');
  j = await boot('n1', 1); ok(j.names === 1 && !j.items && !j.due && j.urgent === undefined && j.patients.length === 1 && j.catalog.length === 1, 'after a save: names and procedure list only');
  now += 1000; await boot('n1'); now += 1000; ok((await boot('n1', 1)).items, 'fresh again: whole copy');
  await ask({ action: 'editItem', patient: 'สมมติ · A', idToken: 'n1' }); ok((await boot('n1', 1)).names, 'an edit (branch from the patient) counts too');
  now += 1000; await boot('n1'); now += 1000; await ask({ action: 'setPrice', idToken: 'ad' }); ok((await boot('n1', 1)).miss, 'price change: no copy used');
  now += 1000; await boot('n1'); now += 864e5; j = await boot('n1', 1); ok(j.names && !j.items, 'next day: names only');
  m.n1 = { ok: true, status: 'blocked' }; await me('n1'); ok((await boot('n1', 1)).miss && (await me('n1', 1)).miss, 'right taken away: miss');
  google = () => null; ok((await boot('n2')).ok === false && (await boot('n2', 1)).cached, 'Google down: error for fresh, copy still shown');
  process.exit(bad);
})();
