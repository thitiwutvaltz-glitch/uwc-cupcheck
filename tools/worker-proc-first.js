// /proc/api: the first screen of the Procedures page on a phone with no kept copy (Note 2/1/2570)
// cached:1 on me / boot -> the copy in the Cloudflare cache at once, or miss; the page always asks Google for fresh data at the same time.
// me: each LINE account its own. boot: ONE copy per branch and role (fees differ by role), given only to an account approved for that branch.
// Another day, or something was saved for the branch after the copy was made -> only names, nurses and the procedure list, no numbers.
// A price change makes every copy unusable. Cloudflare cache only, like the patient pages (prb/, prs/). Nothing goes to D1. Billing keeps no copy.
// In procApi before "const isPt": const first = await prFirst(b, raw, ctx, fwdText); if (first) return first;   after a good write: await prFirstOld(b);
const prhKey = async (role, br) => 'prh/' + (await sha(String(role || '') + '|' + String(br || ''))).slice(0, 40);
const prhOld = async (br) => 'prht/' + (await sha(String(br || ''))).slice(0, 40);
const prhDay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
async function prFirst(b, raw, ctx, fwdText) {
  if (b.action !== 'boot' && !(b.action === 'me' && b.cached)) return null;
  const br = String(b.branch || '');
  if (b.cached) {
    const miss = () => jres({ ok: true, miss: true });
    const who = await verifyLine(b.idToken), c = who && (await cGet(prMe(who.sub))), m = c && c.j;
    if (!(m && m.status === 'approved' && Array.isArray(m.branches))) return miss();
    if (b.action === 'me') return m.name ? jres(Object.assign({ ok: true }, m, { cached: true, cachedAt: c.t })) : miss();
    if (!br || m.branches.indexOf(br) < 0) return miss();
    const [s, o, p] = await Promise.all([cGet(await prhKey(m.role, br)), cGet(await prhOld(br)), cGet(await prhOld('*'))]);
    if (!(s && s.j) || (p && p.t >= s.t)) return miss();
    const j = s.j, full = j.today === prhDay() && !(o && o.t >= s.t);
    return jres(Object.assign({}, full ? j : { ok: true, today: j.today, patients: j.patients, nurses: j.nurses, catalog: j.catalog, me: j.me, names: 1 }, { cached: true, cachedAt: s.t }));
  }
  const t0 = Date.now(), t = await fwdText(raw);
  if (t === null) return jres({ ok: false, error: 'เชื่อมต่อระบบไม่ได้ ลองใหม่อีกครั้ง' }, 502);
  let j = null; try { j = JSON.parse(t); } catch (e) { }
  if (j && j.ok && br && j.me && j.me.role && Array.isArray(j.patients)) {
    const role = j.me.role, q = prhKey(role, br).then((k) => cPut(k, { t: t0, j: Object.assign({}, j, { me: { role } }) }, PR_KEEP_S));
    if (ctx) ctx.waitUntil(q); else await q;
  }
  return new Response(t, { headers: { ...SAFE, 'content-type': 'application/json; charset=utf-8' } });
}
async function prFirstOld(b) {
  const br = b.action === 'setPrice' ? '*' : /^(saveVisit|editItem|saveRound|nrSave|nrDel)$/.test(b.action) ? String(b.branch || '') || phBranch(b.patient) : '';
  if (br) await cPut(await prhOld(br), { t: Date.now() }, PR_KEEP_S);
}
