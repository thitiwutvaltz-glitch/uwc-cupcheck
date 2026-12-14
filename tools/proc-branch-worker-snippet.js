// 14/12/2569: the whole branch's patient pages in ONE copy per role (prb/...), filled by ONE Proc API call (branchPages), given to
// approved accounts of that branch, so tapping any patient opens at once (like physio phb/). Fresh 20 min; older -> given at once and
// refreshed behind. A save for a patient of that branch drops the fresh stamp (next warm refreshes). The page always asks fresh after.
const PRB_FRESH_S = 20 * 60;
const prbKey = async (role, br) => 'prb/' + (await sha(String(role || '') + '|' + String(br || ''))).slice(0, 40);
const prbStamp = async (role, br) => 'prbt/' + (await sha(String(role || '') + '|' + String(br || ''))).slice(0, 40);
async function prbFetch(tok, role, br) {
  let t = '';
  try { const r = await fetch(PROC_API, { method: 'POST', body: JSON.stringify({ action: 'branchPages', branch: br, idToken: tok }), redirect: 'follow' }); t = await r.text(); }
  catch (e) { return null; }
  if (t.slice(0, 10) !== '{"branch":') { await cDel(await prbStamp(role, br)); return t || null; }
  try {
    await caches.default.put(cacheKey(await prbKey(role, br)), new Response(t, { headers: { 'content-type': 'application/json', 'cache-control': 'max-age=' + PR_KEEP_S } }));
    await cPut(await prbStamp(role, br), { t: Date.now() }, PRB_FRESH_S);
  } catch (e) {}
  return t;
}
async function prbWarm(b, ctx) {
  const who = await verifyLine(b.idToken);
  if (!who) return jres({ ok: false, error: 'ยืนยันตัวตน LINE ไม่ผ่าน', code: 'auth' });
  const br = String(b.branch || '');
  const c = await cGet(prMe(who.sub)), m = c && c.j;
  if (!(m && m.status === 'approved' && br && Array.isArray(m.branches) && m.branches.indexOf(br) >= 0)) return jres({ ok: false, error: 'not ready', code: 'nobranch' });
  const pass = (body) => new Response(body, { headers: { ...SAFE, 'content-type': 'application/json; charset=utf-8' } });
  const hit = await caches.default.match(cacheKey(await prbKey(m.role, br)));
  if (hit) {
    if (!(await cGet(await prbStamp(m.role, br)))) {
      await cPut(await prbStamp(m.role, br), { t: Date.now() }, PRB_FRESH_S);   // only one refresh at a time
      if (ctx) ctx.waitUntil(prbFetch(b.idToken, m.role, br));
    }
    return pass(hit.body);
  }
  const t = await prbFetch(b.idToken, m.role, br);
  return t ? pass(t) : jres({ ok: false, error: 'เชื่อมต่อระบบไม่ได้ ลองใหม่อีกครั้ง' }, 502);
}
async function prbDropAll(br) { for (const role of ['พยาบาล', 'CS', 'แอดมิน']) await cDel(await prbStamp(role, br)); }
