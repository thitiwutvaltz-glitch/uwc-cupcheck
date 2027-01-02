/* หน้า NA กับฐานข้อมูล D1 (เว็บทดสอบเท่านั้น · Note ตกลง 2/1/70 18:09) · CONFIG.app มี NADB: '/na/api' · D1 ผูกชื่อ RDB
   เก็บแค่ ชื่อ (ไทย/อังกฤษ) ห้อง โซน ของคนที่พักอยู่ และการเริ่มเวร (โซน เวร เวลา ชื่อผู้รับเวร) · ไม่เก็บรูป หมายเหตุ รหัส LINE หรือข้อมูลสุขภาพ
   2/1/70 21:40 (Note ตกลง) สิทธิ์ 24 ชม. เก็บใน D1 (na_perm: รหัสบัญชีที่แปลงแล้ว + สาขา) แทนแคช เพราะแคชแยกตามศูนย์ข้อมูลและหายเป็นช่วง
   sub quick = ตอบจาก D1 ทันที ให้เฉพาะคนที่ Google ยอมให้เปิดสาขานี้ใน 24 ชม. · sub zone, saveshift = ส่งต่อ Google แล้วเก็บ
   ชีตยังได้ทุกรายการ: saveshift ตอบว่าสำเร็จต่อเมื่อ Google รับแล้วเท่านั้น ระหว่างรอ sent = 0 · id เดียวกันลงแถวเดียว
   D1 หรือทางนี้มีปัญหา ตอบ nadb-down แล้วหน้าเว็บส่งตรงถึง Google เอง
   ต่อใน worker: if (p === '/na/api') return naDbApi(request, env, ctx); และ CONFIG.app = CONFIG.app.replace("' };", "', NADB: '/na/api' };"); · ทดสอบ node tools/test-na-db.mjs */
const ND_BR = ['Victory', 'Srinakarin', 'Rama3'], ND_DAY = 864e5, ND_NO = /ยังไม่ได้รับอนุมัติ|สิทธิ์หมด|อนุมัติเฉพาะสาขา/;
const ND_SQL = ['CREATE TABLE IF NOT EXISTS na_people (br TEXT PRIMARY KEY, at INTEGER, body TEXT)', 'CREATE TABLE IF NOT EXISTS na_shift (id TEXT PRIMARY KEY, br TEXT, z TEXT, s TEXT, at INTEGER, w TEXT, sent INTEGER DEFAULT 0)', 'CREATE TABLE IF NOT EXISTS na_perm (k TEXT PRIMARY KEY, br TEXT, at INTEGER)'];
const ndDb = async (db, f) => { try { return await f(); } catch (e) { if (!/no such table/.test(String(e && e.message))) throw e; for (const s of ND_SQL) await db.prepare(s).run(); return f(); } };
const ndKey = async (sub, br) => br + '/' + (await sha('nd|' + sub)).slice(0, 40);
const ndSlim = (j) => JSON.stringify({ zones: j.zones, E: { shift: j.E.shift, eq: j.E.eq, o2: j.E.o2, ambu: j.E.ambu }, people: j.people.filter((p) => !p.bk).map((p) => ({ n: p.n, en: p.en || '', z: p.z, r: p.r, g: p.g || '' })) });
async function naDbApi(request, env, ctx) {
  if (request.method !== 'POST') return jres({ ok: false, error: 'POST only' }, 405);
  let b; try { b = JSON.parse(await request.text()); } catch (e) { return jres({ ok: false, error: 'bad request' }, 400); }
  const down = () => jres({ ok: false, error: 'nadb-down' }), db = env && env.RDB, br = b && b.branch, now = Date.now();
  if (!db || b.action !== 'na' || !ND_BR.includes(br) || !['quick', 'zone', 'saveshift'].includes(b.sub)) return down();
  const who = await verifyLine(b.idToken).catch(() => null); if (!who) return down();
  const key = await ndKey(who.sub, br), may = b.sub === 'zone' ? null : await ndDb(db, () => db.prepare('SELECT at FROM na_perm WHERE k = ? AND at > ?').bind(key, now - ND_DAY).all()).then((r) => r.results[0], () => null);
  if (b.sub === 'quick') {
    if (!may) return jres({ ok: true, miss: 1 });
    try {
      const r = await ndDb(db, () => db.batch([db.prepare('SELECT at, body FROM na_people WHERE br = ? AND at > ?').bind(br, now - ND_DAY), db.prepare('SELECT z, s, at, w, sent FROM na_shift WHERE br = ? AND at > ? ORDER BY at').bind(br, now - ND_DAY / 2)]));
      const p = r[0].results[0]; return jres(p ? { ok: true, at: p.at, ...JSON.parse(p.body), shifts: r[1].results } : { ok: true, miss: 1 });
    } catch (e) { console.error('nadb quick: ' + (e && e.message)); return jres({ ok: true, miss: 1 }); }
  }
  const bg = (p) => { const q = p.catch((e) => console.error('nadb: ' + (e && e.message))); if (ctx) ctx.waitUntil(q); return q; };
  const row = b.sub === 'saveshift' && may && /^[\w-]{6,60}$/.test(String(b.id || '')) && b.zone; let put = null;
  if (row) put = bg(ndDb(db, () => db.batch([
    db.prepare('INSERT OR IGNORE INTO na_shift (id, br, z, s, at, w) VALUES (?, ?, ?, ?, ?, ?)').bind(String(b.id), br, String(b.zone).slice(0, 40), String(b.shift || '').slice(0, 40), now - Math.min(3 * ND_DAY, Math.max(0, +b.ago || 0)), (Array.isArray(b.recv) ? b.recv : []).slice(0, 6).map((x) => String(x).slice(0, 40)).join(' , ')),
    db.prepare('DELETE FROM na_shift WHERE at < ?').bind(now - 30 * ND_DAY)])));
  let t, j;
  try { const r = await fetch(MED_API, { method: 'POST', body: JSON.stringify(b), redirect: 'follow' }); t = await r.text(); j = JSON.parse(t); } catch (e) { return down(); }
  const ok = j && j.ok !== false;
  if (!ok && ND_NO.test(String(j && j.error))) await bg(ndDb(db, () => db.prepare('DELETE FROM na_perm WHERE k = ?').bind(key).run()));
  if (row) bg(put.then(() => ok || /บันทึกไปแล้ว/.test(String(j.error)) ? db.prepare('UPDATE na_shift SET sent = 1 WHERE id = ?').bind(String(b.id)).run()
    : /ระบบไม่ตอบ|ล็อก|lock|timed? ?out|timeout|service|ขัดข้อง|ลองใหม่|too many|exceeded|simultaneous|server error|internal|try again|ยืนยันตัวตน/i.test(String(j.error)) ? null : db.prepare('DELETE FROM na_shift WHERE id = ? AND sent = 0').bind(String(b.id)).run()));
  if (ok && b.sub === 'zone' && Array.isArray(j.people) && j.E) {
    bg(ndDb(db, () => db.batch([db.prepare('DELETE FROM na_perm WHERE at < ?').bind(now - ND_DAY), db.prepare('INSERT OR REPLACE INTO na_perm (k, br, at) VALUES (?, ?, ?)').bind(key, br, now)])));
    if (!j.stale && j.people.length) bg(ndDb(db, () => db.prepare('INSERT INTO na_people (br, at, body) VALUES (?, ?, ?) ON CONFLICT (br) DO UPDATE SET at = excluded.at, body = excluded.body WHERE excluded.at > na_people.at').bind(br, now, ndSlim(j)).run()));
  }
  return new Response(t, { headers: { ...SAFE, 'content-type': 'application/json; charset=utf-8' } });
}
