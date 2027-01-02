// ---- /mc/<Drive file id>.mp4: คลิปกินยาที่ญาติกดดูในแชต LINE (2/1/2570 Note "ตามภาพเลย") ----
// LINE needs a direct https mp4 address that answers Range requests; a Drive share link is a web page, so this route passes the file through.
// Only files that Drive already shares by link AND that are medicine clips (video + the clip column in the file name). Everything else = 404. Nothing is stored here.
// In fetch(): { const f = p.match(/^\/mc\/([\w-]{20,60})\.mp4$/); if (f) return medClip(f[1], request); }
async function medClip(id, request) {
  const no = (s = 404) => new Response('not found', { status: s, headers: { ...SAFE, 'content-type': 'text/plain', 'x-robots-tag': 'noindex' } });
  if (request.method !== 'GET' && request.method !== 'HEAD') return no(405);
  const range = request.headers.get('range') || '', h = {}; if (/^bytes=\d*-\d*$/.test(range)) h.range = range;
  let r; try { r = await fetch('https://drive.usercontent.google.com/download?export=download&confirm=t&id=' + id, { headers: h, redirect: 'follow' }); } catch (e) { return no(502); }
  const drop = () => { try { r.body && r.body.cancel(); } catch (e) {} };
  if (r.status === 416) { drop(); return no(416); }
  if (r.status !== 200 && r.status !== 206) { drop(); return no(); }
  const ct = (r.headers.get('content-type') || '').toLowerCase(), cd = r.headers.get('content-disposition') || '';
  let name = ''; const m = cd.match(/filename\*=UTF-8''([^;]+)/i) || cd.match(/filename="([^"]*)"/i); try { name = m ? decodeURIComponent(m[1]) : ''; } catch (e) {}
  if (!/^video\//.test(ct) || !/\.คลิป[^.]*\.[^/]*mp4$/i.test(name)) { drop(); return no(); }
  const out = { ...SAFE, 'content-type': 'video/mp4', 'accept-ranges': 'bytes', 'content-disposition': 'inline', 'cache-control': 'private, max-age=86400', 'x-robots-tag': 'noindex' };
  for (const k of ['content-length', 'content-range']) { const v = r.headers.get(k); if (v) out[k] = v; }
  if (request.method === 'HEAD') { drop(); return new Response(null, { status: r.status, headers: out }); }
  return new Response(r.body, { status: r.status, headers: out });
}
