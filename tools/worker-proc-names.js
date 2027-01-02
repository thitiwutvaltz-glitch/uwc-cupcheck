// /proc/api: names for the first screen of the Procedures page, one row per branch in D1 (binding RDB) (Note 2/1/2570 21:40)
// Stored: resident key and name, nurse names, the procedure list (name, type, unit, cycle), and a scrambled LINE account code with the branches it may open.
// NOT stored: results, photos, notes, fees, prices, role, admission dates. Zone is read from the physio names row (ph_names) already in D1.
// Used only when the Cloudflare cache has no copy; fresh data from Google always follows. Given only to an account Google approved for the branch
// in the last 24 h; a refusal from Google removes that at once. No RDB or an error = works as before.
const PN_DAY = 864e5, PN_SQL = ['CREATE TABLE IF NOT EXISTS pn_names (br TEXT PRIMARY KEY, at INTEGER, body TEXT)', 'CREATE TABLE IF NOT EXISTS pn_perm (sub TEXT PRIMARY KEY, brs TEXT, at INTEGER)', 'CREATE TABLE IF NOT EXISTS ph_names (br TEXT PRIMARY KEY, at INTEGER, body TEXT)'];
const pnDb = async (db, f) => { try { return await f(); } catch (e) { if (!/no such table/.test(String(e && e.message))) throw e; for (const s of PN_SQL) await db.prepare(s).run(); return f(); } };
const pnSub = async (s) => (await sha('pn|' + s)).slice(0, 40);
// after Google answered "me": written before the page gets its answer (at most 0.6 s), because the page asks for the names right after it
async function pnPerm(env, ctx, b, j) {
  const db = env && env.RDB; if (!db || b.action !== 'me' || !j || !j.ok) return;
  const q = (async () => {
    const who = await verifyLine(b.idToken); if (!who) return;
    const sub = await pnSub(who.sub), now = Date.now();
    await pnDb(db, () => db.batch([db.prepare('DELETE FROM pn_perm WHERE at < ? OR sub = ?').bind(now - PN_DAY, sub)].concat(
      j.status === 'approved' && Array.isArray(j.branches) ? [db.prepare('INSERT OR REPLACE INTO pn_perm (sub, brs, at) VALUES (?, ?, ?)').bind(sub, JSON.stringify(j.branches), now)] : [])));
  })().catch((e) => console.error('pn perm: ' + (e && e.message)));
  if (ctx) ctx.waitUntil(q);
  await Promise.race([q, new Promise((r) => setTimeout(r, 600))]);
}
async function pnNames(env, b) {
  const db = env && env.RDB, br = String(b.branch || ''); if (!db || !br) return null;
  try {
    const who = await verifyLine(b.idToken); if (!who) return null;
    const now = Date.now(), sub = await pnSub(who.sub);
    const r = await pnDb(db, () => db.batch([db.prepare('SELECT brs FROM pn_perm WHERE sub = ? AND at > ?').bind(sub, now - PN_DAY),
      db.prepare('SELECT at, body FROM pn_names WHERE br = ? AND at > ?').bind(br, now - PN_DAY), db.prepare('SELECT body FROM ph_names WHERE br = ?').bind(br)]));
    const p = r[0].results[0], n = r[1].results[0], h = r[2].results[0];
    if (!p || !n || !JSON.parse(p.brs).includes(br)) return null;
    const z = {}; if (h) JSON.parse(h.body).forEach((x) => { z[x.key] = x.zone || ''; });
    const d = JSON.parse(n.body);
    return { ok: true, cached: true, cachedAt: n.at, names: 1, db: 1, today: '', patients: d.patients.map((x) => ({ key: x.key, name: x.name, zone: z[x.key] || '', uwc: '' })), nurses: d.nurses, catalog: d.catalog };
  } catch (e) { console.error('pn names: ' + (e && e.message)); return null; }
}
// r = what prFirst answered for "boot"
async function pnBoot(env, ctx, b, r) {
  const db = env && env.RDB; if (!db) return r;
  let j = null; try { j = await r.clone().json(); } catch (e) { return r; }
  if (b.cached) { if (!j.miss) return r; const n = await pnNames(env, b); return n ? jres(n) : r; }
  if (!j.ok || !b.branch || !Array.isArray(j.patients) || !j.patients.length) return r;
  const body = JSON.stringify({ patients: j.patients.map((x) => ({ key: x.key, name: x.name })), nurses: (j.nurses || []).map(String), catalog: (j.catalog || []).map((x) => ({ name: x.name, type: x.type, unit: x.unit, cycle: x.cycle })) });
  const q = pnDb(db, () => db.prepare('INSERT INTO pn_names (br, at, body) VALUES (?, ?, ?) ON CONFLICT (br) DO UPDATE SET at = excluded.at, body = excluded.body WHERE excluded.at > pn_names.at').bind(String(b.branch), Date.now(), body).run()).catch((e) => console.error('pn keep: ' + (e && e.message)));
  if (ctx) ctx.waitUntil(q); else await q;
  return r;
}
