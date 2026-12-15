// 14/12/2569: picture thumbnails the phone loads itself (<img src="/proc/thumb?p=...">), because a JS fetch that waits freezes
// iPhone LINE but a plain <img> does not (test 7). Sign-in: the page asks action imgTicket once (answered here, no Google call);
// the worker keeps {sub, LINE token} under a random ticket (until the token expires) and sets it as a cookie for /proc/ only.
// A thumbnail is fetched from the Proc API (action img, 480 px) with that token once, then kept here 30 days (pri/...).
// No ticket / ticket unknown in this Cloudflare location -> 403, the page asks a new ticket once, else shows the 📷 button.
const PRI_KEEP_S = 30 * 24 * 3600;
const priKey = async (path) => 'pri/' + (await sha(String(path || ''))).slice(0, 40);
async function imgTicket(b) {
  const who = await verifyLine(b.idToken);
  if (!who) return jres({ ok: false, error: 'ยืนยันตัวตน LINE ไม่ผ่าน', code: 'auth' });
  const c = await cGet(prMe(who.sub)), m = c && c.j;
  if (!(m && m.status === 'approved')) return jres({ ok: false, error: 'not ready', code: 'noapproved' });
  let exp = 0; try { exp = JSON.parse(atob(String(b.idToken).split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp | 0; } catch (e) {}
  const ttl = Math.min(6 * 3600, exp - Math.floor(Date.now() / 1000) - 60);
  if (!(ttl > 60)) return jres({ ok: false, error: 'token old', code: 'auth' });
  const t = [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, '0')).join('');
  await cPut('pit/' + t, { sub: who.sub, tok: b.idToken }, ttl);
  return new Response(JSON.stringify({ ok: true, ttl }), { headers: { ...SAFE, 'content-type': 'application/json; charset=utf-8',
    'set-cookie': `uwcpt=${t}; Path=/proc/; Max-Age=${ttl}; HttpOnly; Secure; SameSite=Strict` } });
}
async function procThumb(request, url, ctx) {
  const no = (s, msg) => new Response(msg || '', { status: s, headers: { ...SAFE, 'content-type': 'text/plain; charset=utf-8' } });
  const p = String(url.searchParams.get('p') || '');
  if (!p || p.length > 400 || /\.\./.test(p)) return no(400);
  const ck = (request.headers.get('cookie') || '').match(/(?:^|;\s*)uwcpt=([0-9a-f]{48})/);
  const tk = ck && (await cGet('pit/' + ck[1]));
  if (!tk || !tk.tok) return no(403);
  const img = (body, type) => new Response(body, { headers: { ...SAFE, 'content-type': type, 'cache-control': 'private, max-age=604800' } });
  const k = cacheKey(await priKey(p));
  const hit = await caches.default.match(k);
  if (hit) return img(hit.body, hit.headers.get('content-type') || 'image/jpeg');
  let j = null;
  try { const r = await fetch(PROC_API, { method: 'POST', body: JSON.stringify({ action: 'img', path: p, idToken: tk.tok }), redirect: 'follow' }); j = JSON.parse(await r.text()); }
  catch (e) { return no(502); }
  if (!j || !j.ok) return no(j && (j.code === 'auth' || j.code === 'pending') ? 403 : 502);
  if (j.missing || !j.b64) return no(404);
  const bytes = Uint8Array.from(atob(j.b64), (c) => c.charCodeAt(0));
  const type = /^image\/(jpeg|png|webp)$/.test(j.mime) ? j.mime : 'image/jpeg';
  const put = caches.default.put(k, new Response(bytes, { headers: { 'content-type': type, 'cache-control': 'max-age=' + PRI_KEEP_S } })).catch(() => {});
  if (ctx) ctx.waitUntil(put); else await put;
  return img(bytes, type);
}
