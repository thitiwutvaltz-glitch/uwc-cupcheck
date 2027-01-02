// /physio/api branchPages: the last 7 days of every patient of a branch, kept in the Cloudflare cache like the single patient page (phs/) and /proc/ (prb/) (Note 2/1/2570)
// cached:1 -> the kept copy at once, or miss. Without it -> Google as before, and the answer is kept. The page always asks for fresh data after showing a copy.
// Kept 24 h, never in D1. Given only to an account approved for this branch and not CS. A saved record or plan takes that patient out of the copy.
// In physioApi: if (b.action === 'branchPages') return phPages(b, ctx);   after a good write: await phPagesDrop(pk);
const PHG_KEEP_S = 24 * 3600, phgKey = async (br) => 'phg/' + (await sha(String(br || ''))).slice(0, 40);
async function phPages(b, ctx) {
  const br = String(b.branch || ''), who = b.cached || b.days === 7 ? await verifyLine(b.idToken) : null;
  const me = who && await cGet(await phKey(who.sub, 'me', '', '')), m = me && me.j;
  const may = !!(b.days === 7 && m && m.status === 'approved' && m.role !== 'CS' && br && Array.isArray(m.branches) && m.branches.indexOf(br) >= 0);
  if (b.cached) { const c = may && await cGet(await phgKey(br)); return jres(c && c.j ? Object.assign({}, c.j, { cached: true, cachedAt: c.t }) : { ok: true, miss: true }); }
  let j = null; const t = Date.now();
  try { const r = await fetch(PHYSIO_API, { method: 'POST', body: JSON.stringify(b), redirect: 'follow' }); j = JSON.parse(await r.text()); } catch (e) { }
  if (!j) return jres({ ok: false, error: 'เชื่อมต่อระบบไม่ได้ ลองใหม่อีกครั้ง' }, 502);
  if (may && j.ok && j.pages) { const q = phgKey(br).then((k) => cPut(k, { t, j }, PHG_KEEP_S)); if (ctx) ctx.waitUntil(q); else await q; }
  return jres(j);
}
async function phPagesDrop(key) {
  try { const k = await phgKey(phBranch(key)), c = await cGet(k); if (c && c.j && c.j.pages && c.j.pages[key]) { delete c.j.pages[key]; await cPut(k, c, PHG_KEEP_S); } } catch (e) { }
}
