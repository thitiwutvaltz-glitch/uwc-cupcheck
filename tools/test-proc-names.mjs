// node --experimental-sqlite tools/test-proc-names.mjs <patched worker file>   whole worker with a made-up D1, empty cache each time, made-up names only
import { DatabaseSync } from 'node:sqlite'; import fs from 'fs';
const q = new DatabaseSync(':memory:'); let down = false, cache = new Map(), google, now = Date.UTC(2027, 0, 2, 3), calls = [], lineMs = 0;
const st = (s, a = []) => ({ bind: (...x) => st(s, x), async all() { if (down) throw new Error('d1 down'); return { results: q.prepare(s).all(...a) }; }, async run() { if (down) throw new Error('d1 down'); const p = q.prepare(s); return /^SELECT/.test(s) ? { results: p.all(...a) } : (p.run(...a), { results: [] }); } });
const db = { prepare: (s) => st(s), batch: async (L) => { const o = []; for (const x of L) o.push(await x.run()); return o; } };
const RD = Date; global.Date = class extends RD { constructor(...a) { a.length ? super(...a) : super(now); } static now() { return now; } };
global.caches = { default: { match: async (r) => cache.has(r.url) ? new Response(cache.get(r.url)) : undefined, put: async (r, v) => { cache.set(r.url, await v.text()); }, delete: async (r) => cache.delete(r.url) } };
global.fetch = async (u, o) => { u = String(u); if (/api\.line\.me/.test(u)) { if (lineMs) await new Promise((r) => setTimeout(r, lineMs)); const t = o.body.get('id_token'); return new Response(JSON.stringify({ sub: t, exp: now / 1e3 + 3000 }), { status: t === 'bad' ? 400 : 200 }); }
  const b = JSON.parse(o.body); calls.push(b); return new Response(JSON.stringify(google(b))); };
const src = fs.readFileSync(process.argv[2], 'utf8').replace(/export\s*\{\s*worker_default as default\s*\};?/, 'return worker_default;').replace(/export default \{/, 'return {'), W = new Function(src)();
const ask = async (b, env = { RDB: db }, settle = true) => { const w = [], r = await W.fetch(new Request('https://x.test/proc/api', { method: 'POST', body: JSON.stringify(b) }), env, { waitUntil: (p) => w.push(p) }), j = await r.json(); if (settle) await Promise.all(w); return j; };
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad = 1; }, all = (t) => JSON.stringify(q.prepare('SELECT * FROM ' + t).all()), gone = () => { cache = new Map(); };
const N = { ok: true, status: 'approved', name: 'พยาบาล สมมติ', role: 'พยาบาล', branches: ['A'] }, m = { n1: N, ad: { ...N, name: 'แอดมิน สมมติ', role: 'แอดมิน', branches: ['A', 'B'] }, b1: { ...N, branches: ['B'] }, pd: { ok: true, status: 'pending' } };
google = (b) => b.action === 'me' ? m[b.idToken] : b.action === 'boot' ? { ok: true, today: '2027-01-02', patients: [{ key: 'สมมติ หนึ่ง · A', name: 'สมมติ หนึ่ง', zone: 'ลับโซน', uwc: 'ลับรหัส', admit: 'ลับวันเข้า', away: false, reg: 'ลับทะเบียน' }], nurses: ['พยาบาล ก'], items: [{ note: 'ลับหมายเหตุ', fee: 99 }], due: [{ item: 'ลับรอบ' }], urgent: 2, catalog: [{ name: 'ทำแผล', type: 'แผล', unit: 'ครั้ง', cycle: 0, price: 777, priceAll: 778 }], me: { role: m[b.idToken].role, name: 'x' } } : { ok: true };
const boot = (u, c, br = 'A', env) => ask({ action: 'boot', branch: br, idToken: u, ...(c ? { cached: 1 } : {}) }, env), me = (u, env, s) => ask({ action: 'me', idToken: u }, env, s);
ok((await boot('n1', 1)).miss, 'nothing kept: miss');
await me('ad'); let j = await boot('ad'); ok(j.items[0].fee === 99 && j.catalog[0].price === 777 && !j.names, 'the fresh answer is passed on whole');
gone(); lineMs = 60; await me('n1', undefined, false); lineMs = 0; gone(); const n = calls.length; j = await boot('n1', 1);
ok(j.names === 1 && j.db === 1 && j.patients[0].name === 'สมมติ หนึ่ง' && j.nurses[0] === 'พยาบาล ก' && j.catalog[0].name === 'ทำแผล' && calls.length === n, 'cache empty: names from D1 right after "me", Google not asked');
ok(j.patients[0].zone === '' && !j.items && !j.due && j.urgent === undefined && !/777|778/.test(JSON.stringify(j)), 'no results, due list, count or price in it');
const dump = all('pn_names') + all('pn_perm'); ok(Object.keys(JSON.parse(q.prepare('SELECT body FROM pn_names').get().body)).join() === 'patients,nurses,catalog' && !/ลับ|:77[78]|"fee"|price|n1|"ad"|แอดมิน|พยาบาล สมมติ/.test(dump.replace(/"at":\d+/g, '')), 'D1 holds only names, procedure list, scrambled code and branches');
q.exec("INSERT INTO ph_names VALUES ('A', " + now + ", '[{\"key\":\"สมมติ หนึ่ง · A\",\"name\":\"x\",\"zone\":\"1 A\"}]')"); ok((await boot('n1', 1)).patients[0].zone === '1 A', 'zone comes from the physio names already kept');
for (const u of ['b1', 'pd']) { await me(u); gone(); ok((await boot(u, 1)).miss, u + ': no right to the branch, miss'); }
ok((await boot('bad', 1)).miss && (await boot('zz', 1)).miss, 'LINE refuses or never seen by Google: miss');
m.n1 = { ok: true, status: 'blocked' }; await me('n1'); gone(); ok((await boot('n1', 1)).miss, 'right taken away: miss at once'); m.n1 = N; await me('n1'); gone();
ok((await boot('n1', 1, 'A', {})).miss && (await boot('n1', 0, 'A', {})).items.length === 1, 'no D1 bound: as before'); gone();
down = true; ok((await boot('n1', 1)).miss && (await me('n1')).ok && (await boot('n1')).items.length === 1, 'D1 down: as before'); down = false; gone();
ok((await boot('n1', 1)).names, 'works again'); now += 864e5 + 1e3; ok((await boot('n1', 1)).miss, 'older than 24 h: miss'); 
process.exit(bad);
