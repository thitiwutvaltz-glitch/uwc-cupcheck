// ---- /feed/file: 15/12/2569 LINE บน iPhone บันทึกไฟล์ที่หน้าเว็บสร้างเอง (blob) ไม่ได้ ----
// The Food page sends the PDF/CSV it just made (only a LINE account whose approved Food copy is kept here, see feedApi).
// It is kept 30 min under a random id; the page opens https://<host>/feed/file/<id>/<name>?dl=1 in Safari (liff.openWindow
// external), where it can be saved to Files or printed. Nothing is kept after 30 min; the id is the only way in.
const FF_KEEP_S = 30 * 60, FF_MAX = 6 * 1024 * 1024;
async function feedFilePut(request) {
  if (request.method !== 'POST') return jres({ ok: false, error: 'POST only' }, 405);
  const who = await verifyLine(request.headers.get('x-uwc-token'));
  if (!who) return jres({ ok: false, auth: true, error: 'ยืนยันตัวตน LINE ไม่ผ่าน กรุณาปิดแล้วเปิดใหม่' }, 401);
  const c = await cGet('feed/' + who.sub);
  if (!(c && c.m && c.m.ok && c.m.status === 'approved')) return jres({ ok: false, error: 'ยังไม่พบสิทธิ์ กรุณาปิดหน้าแล้วเปิดใหม่ แล้วลองอีกครั้ง' }, 403);
  const ct = String(request.headers.get('content-type') || '').toLowerCase();
  const type = ct.startsWith('application/pdf') ? 'application/pdf' : ct.startsWith('text/csv') ? 'text/csv; charset=utf-8' : '';
  if (!type) return jres({ ok: false, error: 'ชนิดไฟล์ไม่รองรับ' }, 400);
  const buf = await request.arrayBuffer();
  if (!buf.byteLength || buf.byteLength > FF_MAX) return jres({ ok: false, error: 'ไฟล์ใหญ่เกิน 6 MB' }, 413);
  if (type === 'application/pdf' && new TextDecoder().decode(new Uint8Array(buf, 0, 5)) !== '%PDF-') return jres({ ok: false, error: 'ไฟล์ไม่ใช่ PDF' }, 400);
  let name = ''; try { name = decodeURIComponent(request.headers.get('x-uwc-name') || ''); } catch (e) {}
  name = name.replace(/[\u0000-\u001f\/\\"<>:|?*]+/g, ' ').trim().slice(0, 100) || ('file.' + (type === 'application/pdf' ? 'pdf' : 'csv'));
  const id = [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, '0')).join('');
  await caches.default.put(cacheKey('ff/' + id), new Response(buf, { headers: { 'content-type': type, 'cache-control': 'max-age=' + FF_KEEP_S, 'x-uwc-name': encodeURIComponent(name) } }));
  return jres({ ok: true, url: '/feed/file/' + id + '/' + encodeURIComponent(name) });
}
async function feedFileGet(id, url) {
  const hit = await caches.default.match(cacheKey('ff/' + id));
  if (!hit) return new Response('<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:system-ui,sans-serif;padding:24px;line-height:1.6"><h3>ลิงก์ไฟล์หมดอายุแล้ว</h3><p>ลิงก์ใช้ได้ 30 นาที กลับไปที่หน้าอาหารใน LINE แล้วกดดาวน์โหลดใหม่</p></body>', { status: 404, headers: { ...SAFE, 'content-type': 'text/html; charset=utf-8' } });
  let name = 'file'; try { name = decodeURIComponent(hit.headers.get('x-uwc-name') || 'file'); } catch (e) {}
  const ascii = name.replace(/[^\x20-\x7e]/g, '_');
  const disp = (url.searchParams.get('dl') ? 'attachment' : 'inline') + `; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
  return new Response(hit.body, { headers: { ...SAFE, 'content-type': hit.headers.get('content-type') || 'application/octet-stream', 'content-disposition': disp } });
}
// in fetch(), right after the /feed/api line:
//    if (p === '/feed/file' || p === '/app/feed/file') return feedFilePut(request);
//    { const f = p.match(/^\/(?:app\/)?feed\/file\/([0-9a-f]{48})(?:\/[^/]*)?$/); if (f && request.method === 'GET') return feedFileGet(f[1], url); }
