// 15/12/2569: physio picture thumbnails the phone loads itself (<img src="/physio/thumb?p=...">), same as proc (PR #82):
// action imgTicket (no Google call, approved account) sets cookie uwcphy for /physio/ only -> ticket keeps the LINE token until it
// expires; GET /physio/thumb checks it, asks the Physio API img (thumbnail) once, keeps it 30 days (phi/...). 403 -> the page asks once more, else a button.
async function phImgTicket(b) {
  const who = await verifyLine(b.idToken);
  if (!who) return jres({ ok: false, error: 'ยืนยันตัวตน LINE ไม่ผ่าน', code: 'auth' });
  const me = await cGet(await phKey(who.sub, 'me', '', '')), m = me && me.j;
  if (!(m && m.status === 'approved')) return jres({ ok: false, error: 'not ready', code: 'noapproved' });
  let exp = 0; try { exp = JSON.parse(atob(String(b.idToken).split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp | 0; } catch (e) {}
  const ttl = Math.min(6 * 3600, exp - Math.floor(Date.now() / 1000) - 60);
  if (!(ttl > 60)) return jres({ ok: false, error: 'token old', code: 'auth' });
  const t = [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, '0')).join('');
  await cPut('phit/' + t, { sub: who.sub, tok: b.idToken }, ttl);
  return new Response(JSON.stringify({ ok: true, ttl }), { headers: { ...SAFE, 'content-type': 'application/json; charset=utf-8',
    'set-cookie': `uwcphy=${t}; Path=/physio/; Max-Age=${ttl}; HttpOnly; Secure; SameSite=Strict` } });
}
async function physioThumb(request, url, ctx) {
  const no = (s) => new Response('', { status: s, headers: { ...SAFE, 'content-type': 'text/plain; charset=utf-8' } });
  const p = String(url.searchParams.get('p') || '');
  if (!p || p.length > 400 || /\.\./.test(p)) return no(400);
  const ck = (request.headers.get('cookie') || '').match(/(?:^|;\s*)uwcphy=([0-9a-f]{48})/);
  const tk = ck && (await cGet('phit/' + ck[1]));
  if (!tk || !tk.tok) return no(403);
  const img = (body, type) => new Response(body, { headers: { ...SAFE, 'content-type': type, 'cache-control': 'private, max-age=604800' } });
  const k = cacheKey('phi/' + (await sha(p)).slice(0, 40));
  const hit = await caches.default.match(k);
  if (hit) return img(hit.body, hit.headers.get('content-type') || 'image/jpeg');
  let j = null;
  try { const r = await fetch(PHYSIO_API, { method: 'POST', body: JSON.stringify({ action: 'img', path: p, idToken: tk.tok }), redirect: 'follow' }); j = JSON.parse(await r.text()); }
  catch (e) { return no(502); }
  if (!j || !j.ok) return no(j && (j.code === 'auth' || j.code === 'pending') ? 403 : 502);
  if (j.missing || !j.b64) return no(404);
  const bytes = Uint8Array.from(atob(j.b64), (c) => c.charCodeAt(0));
  const type = /^image\/(jpeg|png|webp)$/.test(j.mime) ? j.mime : 'image/jpeg';
  const put = caches.default.put(k, new Response(bytes, { headers: { 'content-type': type, 'cache-control': 'max-age=' + 30 * 24 * 3600 } })).catch(() => {});
  if (ctx) ctx.waitUntil(put); else await put;
  return img(bytes, type);
}
