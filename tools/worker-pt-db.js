// /physio/api: names for the first screen of the physio page, one row per branch in D1 (binding RDB) (Note 2/1/2570)
// Stored: resident key and name, zone. Nothing else: no treatment, plan, course, admission or video data. The sheets stay the master and every save goes
// to Google as before. Used only when neither the phone nor the Cloudflare cache has this account's own copy; fresh data always follows.
// Given only to an account that Google approved for this branch (not CS) in the last 24 h; a refusal removes that at once. No RDB or an error = as before.
// In physioApi(request, ctx, env): after a fresh answer   await phKeep(env, who, b, j);   before the "miss" answer   const nm = await phNames(env, who, b); if (nm) return jres(nm);
const PD_DAY = 864e5, PD_SQL = ['CREATE TABLE IF NOT EXISTS ph_names (br TEXT PRIMARY KEY, at INTEGER, body TEXT)', 'CREATE TABLE IF NOT EXISTS ph_perm (sub TEXT PRIMARY KEY, brs TEXT, at INTEGER)'];
const pdDb = async (db, f) => { try { return await f(); } catch (e) { if (!/no such table/.test(String(e && e.message))) throw e; for (const s of PD_SQL) await db.prepare(s).run(); return f(); } };
const pdSub = async (s) => (await sha('pd|' + s)).slice(0, 40);
async function phKeep(env, who, b, j) {
  const db = env && env.RDB; if (!db || !j || (b.action !== 'me' && b.action !== 'boot')) return;
  try {
    const now = Date.now(), sub = await pdSub(who.sub);
    if (b.action === 'me' ? (j.ok && (j.status !== 'approved' || j.role === 'CS' || !Array.isArray(j.branches))) || j.code === 'pending' : j.code === 'pending') { await pdDb(db, () => db.prepare('DELETE FROM ph_perm WHERE sub = ?').bind(sub).run()); return; }
    if (!j.ok) return;
    if (b.action === 'me') { await pdDb(db, () => db.batch([db.prepare('DELETE FROM ph_perm WHERE at < ?').bind(now - PD_DAY), db.prepare('INSERT OR REPLACE INTO ph_perm (sub, brs, at) VALUES (?, ?, ?)').bind(sub, JSON.stringify(j.branches), now)])); return; }
    if (!Array.isArray(j.patients) || !j.patients.length) return;
    const body = JSON.stringify(j.patients.filter((p) => p && p.key && !p.future).map((p) => ({ key: p.key, name: p.name || '', zone: p.zone || '' })));
    await pdDb(db, () => db.prepare('INSERT INTO ph_names (br, at, body) VALUES (?, ?, ?) ON CONFLICT (br) DO UPDATE SET at = excluded.at, body = excluded.body WHERE excluded.at > ph_names.at').bind(String(b.branch || ''), now, body).run());
  } catch (e) { console.error('ptdb keep: ' + (e && e.message)); }
}
async function phNames(env, who, b) {
  const db = env && env.RDB; if (!db || b.action !== 'boot') return null;
  try {
    const now = Date.now(), br = String(b.branch || '');
    const r = await pdDb(db, async () => db.batch([db.prepare('SELECT brs FROM ph_perm WHERE sub = ? AND at > ?').bind(await pdSub(who.sub), now - PD_DAY), db.prepare('SELECT at, body FROM ph_names WHERE br = ? AND at > ?').bind(br, now - PD_DAY)]));
    const p = r[0].results[0], n = r[1].results[0];
    if (!p || !n || !JSON.parse(p.brs).includes(br)) return null;
    return { ok: true, cached: true, names: 1, cachedAt: n.at, today: '', patients: JSON.parse(n.body), logs: [], openCourses: 0 };
  } catch (e) { console.error('ptdb names: ' + (e && e.message)); return null; }
}
