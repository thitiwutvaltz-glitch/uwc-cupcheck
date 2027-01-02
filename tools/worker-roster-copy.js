// Part of workers uwellcareplus-test and uwellcareplus-site. Also there: CONFIG.roster has COPY: "/roster/api"; fetch() has
// if (p === "/roster/api") return rosterApi(request, env, ctx);  D1 bound as RDB: uwc-roster-copy-test (test), uwc-na-live (live).
// ---- /roster/api: the physio table keeps ONE copy per branch and month in D1 (binding RDB) (1/1/2570 test, 2/1/2570 live) ----
// The sheet stays the master: the page shows the copy first and always asks for fresh data as well. Only the queue rows are kept
// (no courses, admissions, staff details or send settings). A copy older than 12 h is never given, a save on the page deletes it.
// Given only to a LINE account that may open the roster now (tabs, max 5 min old) and that Google let into this branch's physio
// table in the last 24 h; a refusal from Google removes that at once. No RDB binding, or an error = works as before, without a copy.
const RC_KEEP = 12 * 3600e3, RC_PERM = 24 * 3600e3, RC_F = ['id', 'd', 'br', 't', 'p', 'n', 'k', 'e', 'm', 's'], RC_OFF = ['วันหยุด', 'ลาพักร้อน', 'ลานักขัตร'];
// 2/1/2570: no treatment result is stored (done / not done / refused): a cancelled queue is left out, sick or personal leave is kept only as a day off.
const rcSlim = (L) => JSON.stringify(L.filter((x) => x.x !== 'งด').map((x) => { const o = {}; RC_F.forEach((k) => { if (x[k] !== undefined) o[k] = x[k]; }); if (o.s === 'ลา' && !RC_OFF.includes(o.n)) o.n = 'วันหยุด'; return o; }));
const RC_SQL = ['CREATE TABLE IF NOT EXISTS pt_copy (br TEXT, ym TEXT, at INTEGER, body TEXT, PRIMARY KEY (br, ym))',
  'CREATE TABLE IF NOT EXISTS pt_perm (sub TEXT PRIMARY KEY, one TEXT, at INTEGER)',
  'CREATE TABLE IF NOT EXISTS pt_drop (br TEXT PRIMARY KEY, at INTEGER)'];
const rcSub = async (s) => (await sha('rc|' + s)).slice(0, 40);
async function rcMay(db, who, br, tok) {
  const p = await db.prepare('SELECT one, at FROM pt_perm WHERE sub = ?').bind(await rcSub(who.sub)).first();
  if (!p || Date.now() - p.at > RC_PERM || (p.one && p.one !== br)) return false;
  let t = await cGet('t/' + who.sub);
  if (!t) { const j = await gas('tabs', tok); if (!j || !j.ok || !j.tabs) return false; t = { tabs: j.tabs }; await cPut('t/' + who.sub, t, TABS_FRESH_S); }
  return !!t.tabs.roster;
}
async function rcKeep(db, who, j, t0) {
  const sub = await rcSub(who.sub), now = Date.now();
  if (!j.ok) { if (j.code === 'denied' || j.code === 'pending') await db.prepare('DELETE FROM pt_perm WHERE sub = ?').bind(sub).run(); return; }
  const q = [db.prepare('DELETE FROM pt_copy WHERE at < ?').bind(now - RC_KEEP), db.prepare('DELETE FROM pt_perm WHERE at < ?').bind(now - RC_PERM),
    db.prepare('INSERT OR REPLACE INTO pt_perm (sub, one, at) VALUES (?, ?, ?)').bind(sub, String(j.only || ''), now)];
  (j.months || [j]).forEach((m) => {
    if (!m.br || !m.ym || !Array.isArray(m.list)) return;
    const body = rcSlim(m.list);
    if (body.length < 6e5) q.push(db.prepare('INSERT INTO pt_copy (br, ym, at, body) SELECT ?1, ?2, ?3, ?4 WHERE NOT EXISTS (SELECT 1 FROM pt_drop WHERE br = ?1 AND at >= ?3) ON CONFLICT (br, ym) DO UPDATE SET at = excluded.at, body = excluded.body WHERE excluded.at > pt_copy.at').bind(m.br, m.ym, t0, body));
  });
  await db.batch(q);
}
async function rosterApi(request, env, ctx) {
  if (request.method !== 'POST') return jres({ ok: false, error: 'POST only' }, 405);
  let b = {};
  try { b = JSON.parse(await request.text()); } catch (e) { return jres({ ok: false, error: 'bad request' }, 400); }
  if (b.action !== 'rosterPt' && b.action !== 'copyDrop') return jres({ ok: false, error: 'bad action' }, 400);
  const db = env && env.RDB, br = String(b.br || ''), none = { ok: true, miss: true };
  if (b.cached || b.action === 'copyDrop') {
    try {
      const who = db && await verifyLine(b.idToken);
      if (!who || !(await rcMay(db, who, br, b.idToken))) return jres(none);
      if (b.action === 'copyDrop') {
        await db.batch([db.prepare('INSERT OR REPLACE INTO pt_drop (br, at) VALUES (?, ?)').bind(br, Date.now()), db.prepare('DELETE FROM pt_copy WHERE br = ?').bind(br)]);
        return jres({ ok: true });
      }
      const ms = (Array.isArray(b.yms) ? b.yms : [b.ym]).slice(0, 4).map(String);
      const r = await db.prepare('SELECT ym, at, body FROM pt_copy WHERE br = ? AND at > ? AND ym IN (' + ms.map(() => '?').join(',') + ')').bind(br, Date.now() - RC_KEEP, ...ms).all();
      if (!r.results.length) return jres(none);
      return new Response('{"ok":true,"copy":true,"br":' + JSON.stringify(br) + ',"months":[' + r.results.map((x) => '{"ym":' + JSON.stringify(x.ym) + ',"at":' + x.at + ',"list":' + x.body + '}').join(',') + ']}', { headers: { ...SAFE, 'content-type': 'application/json; charset=utf-8' } });
    } catch (e) { console.error('roster copy: ' + (e && e.message)); return jres(none); }
  }
  const t0 = Date.now(); let t = '';
  try { const r = await fetch(SUPPLY_API, { method: 'POST', body: JSON.stringify(b), redirect: 'follow' }); t = await r.text(); JSON.parse(t); }
  catch (e) { return jres({ ok: false, error: 'เชื่อมต่อระบบไม่ได้ ลองใหม่อีกครั้ง' }, 502); }
  if (db) {
    const keep = (async () => {
      try {
        const who = await verifyLine(b.idToken); if (!who) return;
        const j = JSON.parse(t);
        try { await rcKeep(db, who, j, t0); }
        catch (e) { if (!/no such table/.test(String(e && e.message))) throw e; for (const s of RC_SQL) await db.prepare(s).run(); await rcKeep(db, who, j, t0); }
      } catch (e) { console.error('roster keep: ' + (e && e.message)); }
    })();
    if (ctx) ctx.waitUntil(keep); else await keep;
  }
  return new Response(t, { headers: { ...SAFE, 'content-type': 'application/json; charset=utf-8' } });
}
