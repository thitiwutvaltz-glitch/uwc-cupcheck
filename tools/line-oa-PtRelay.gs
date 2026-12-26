/**
 * PtRelay.gs — ส่งตารางกายภาพรายสัปดาห์ (Flex ปฏิทิน) ให้ญาติที่ลงทะเบียน OA ไว้ · เรียกจากเว็บ uwellcareplus.com (Supply API Roster)
 * 19/12/2569 คุณ Note สั่ง: ปุ่ม "ส่งเข้า LINE ญาติ" + ส่งอัตโนมัติทุกอาทิตย์ 18:00 (เลือกรายคน)
 * ผู้รับ = confirmedRecipients_() ชุดเดียวกับรายงานประจำวัน (ไม่ส่งเข้ากลุ่มเจ้าหน้าที่/กลุ่มบัญชี)
 * body: {relay:'ptsched', secret, patient, alt, flex(bubble), dry}  · dry = นับผู้รับอย่างเดียว ไม่ส่ง
 * ปิดชั่วคราว: Script Property PT_RELAY_OFF = true
 * 24/12/2569 Note เลือก "เดือนละครั้ง ทั้งสาขา": mode 'actmonth' = ตารางกิจกรรมสันทนาการ → actRelay_ ท้ายไฟล์ (ส่งจริงได้เมื่อ ACT_RELAY_ON = true)
 */
function ptRelay_(b) {
  if (!b || typeof PT_RELAY_SECRET === 'undefined' || b.secret !== PT_RELAY_SECRET) return { ok: false, error: 'auth' };
  if (b.mode === 'fbswitch') return fbSwitch_(b);   // 25/12/69 ปุ่มเปิด/ปิดบอตบนเว็บ (FbSwitch.gs)
  if (PropertiesService.getScriptProperties().getProperty('PT_RELAY_OFF') === 'true') return { ok: false, error: 'off' };
  if (b.mode === 'csflex') return csFlex_(b);   // 26/12/69 รายชื่อคนขาดกายภาพเกิน 5 วัน → กลุ่ม CS
  if (b.mode === 'actmonth') return actRelay_(b);
  const patient = String(b.patient || '').trim();
  if (!patient) return { ok: false, error: 'no patient' };
  const rec = confirmedRecipients_();
  const ids = rec[norm_(patient)] || [];
  if (b.dry) return { ok: true, n: ids.length };
  const flex = b.flex;
  if (!flex || flex.type !== 'bubble') return { ok: false, error: 'bad flex' };
  const alt = String(b.alt || ('ตารางกายภาพ ' + patient)).slice(0, 380);
  const log = getSheet_(SHEET_SENDLOG);
  let sent = 0;
  ids.forEach(function (to) {
    const res = UrlFetchApp.fetch('https://api.line.me/v2/bot/message/push', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + token_(), 'X-Line-Retry-Key': Utilities.getUuid() },
      payload: JSON.stringify({ to: to, messages: [{ type: 'flex', altText: alt, contents: flex }] }),
    });
    const code = res.getResponseCode();
    if (code === 200) sent++;
    try { log.appendRow([new Date(), '🦵 ตารางกายภาพ ' + patient, to.slice(0, 8) + '…', code === 200 ? 'สำเร็จ' : 'ล้มเหลว', code === 200 ? (b.by ? 'จากเว็บ: ' + b.by : 'จากเว็บ') : res.getContentText().slice(0, 200)]); } catch (e) { }
  });
  return { ok: true, n: ids.length, sent: sent };
}
function ptRelayOut_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* ตารางกิจกรรมสันทนาการรายเดือน: ส่งครั้งเดียวต่อแชทต่อเดือน ญาติที่ดูแลหลายคนได้ข้อความเดียว
   body: {mode:'actmonth', mo:'2027-01', patients:[ชื่อผู้พักปัจจุบัน], alt, flex, by, dry}
   กดซ้ำได้: แชทที่ได้แล้วถูกข้าม (Script Property ACT_SENT_<เดือน>) และ LINE กันซ้ำอีกชั้นด้วย X-Line-Retry-Key คงที่ */
function actRelay_(b) {
  const p = PropertiesService.getScriptProperties(), mo = String(b.mo || ''), KEY = 'ACT_SENT_' + mo;
  if (!/^\d{4}-\d{2}$/.test(mo)) return { ok: false, error: 'bad month' };
  const md5 = function (x) { return Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, x).map(function (v) { return ('0' + (v & 255).toString(16)).slice(-2); }).join(''); };
  const had = function () { const o = {}; (p.getProperty(KEY) || '').split(',').forEach(function (x) { if (x) o[x] = 1; }); return o; };
  const rec = confirmedRecipients_(), seen = {}, ids = [];
  let pts = 0;
  (Array.isArray(b.patients) ? b.patients : []).slice(0, 400).forEach(function (n) {
    const L = norm_(n) ? rec[norm_(n)] || [] : [];
    if (L.length) pts++;
    L.forEach(function (id) { if (!seen[id]) { seen[id] = 1; ids.push(id); } });
  });
  const old = had(), todo = ids.filter(function (id) { return !old[md5(id).slice(0, 12)]; });
  const auth = { Authorization: 'Bearer ' + token_() }, api = 'https://api.line.me/v2/bot/';
  const get = function (u) { return { url: api + u, headers: auth, muteHttpExceptions: true }; };
  // โควตา LINE นับตามจำนวนคนในกลุ่ม · นับไม่ได้ = ไม่ส่ง
  const gs = todo.filter(function (id) { return !/^U/.test(id); });
  const rs = UrlFetchApp.fetchAll([get('message/quota'), get('message/quota/consumption')].concat(gs.map(function (id) { return get((/^R/.test(id) ? 'room/' : 'group/') + id + '/members/count'); })))
    .map(function (r) { try { return r.getResponseCode() === 200 ? JSON.parse(r.getContentText()) : null; } catch (e) { return null; } });
  const q = rs[0], used = rs[1];
  let cost = todo.length - gs.length, lost = 0;
  rs.slice(2).forEach(function (r) { if (r) cost += r.count; else lost++; });   // lost = OA ออกจากกลุ่มแล้ว ส่งไม่ถึง
  const left = !q || !used ? -1 : q.type === 'limited' ? Math.max(0, q.value - used.totalUsage) : null;   // null = ไม่จำกัด, -1 = เช็คไม่ได้
  const out = { ok: true, n: ids.length, pts: pts, todo: todo.length, cost: cost, left: left, lost: lost, on: p.getProperty('ACT_RELAY_ON') === 'true' };
  if (b.dry) return out;
  const no = function (e) { out.ok = false; out.error = e; return out; };
  if (!out.on) return no('ยังไม่เปิดส่งเข้า LINE จริง');
  if (!b.flex || b.flex.type !== 'bubble') return no('bad flex');
  if (left === -1) return no('เช็คโควตา LINE ไม่ได้ ยังไม่ได้ส่ง ลองใหม่');
  if (left !== null && cost > left) return no('โควตา LINE เดือนนี้เหลือไม่พอ ยังไม่ได้ส่ง');
  const lock = LockService.getUserLock();   // ไม่ใช้ script lock เพราะระบบรับข้อความและรูปอาหารใช้อยู่
  if (!lock.tryLock(10000)) return no('กำลังส่งอยู่ รอสักครู่แล้วลองใหม่');
  try {
    const got = had(), run = todo.filter(function (id) { return !got[md5(id).slice(0, 12)]; }), log = getSheet_(SHEET_SENDLOG), t0 = Date.now();
    const alt = String(b.alt || 'ตารางกิจกรรมสันทนาการ').slice(0, 380);
    out.sent = 0; out.fail = 0;
    for (let i = 0; i < run.length && Date.now() - t0 < 35000; i += 10) {
      const part = run.slice(i, i + 10);
      const res = UrlFetchApp.fetchAll(part.map(function (to) {
        const h = md5(KEY + '|' + to);
        return { url: api + 'message/push', method: 'post', contentType: 'application/json', muteHttpExceptions: true,
          headers: { Authorization: auth.Authorization, 'X-Line-Retry-Key': [h.slice(0, 8), h.slice(8, 12), '4' + h.slice(13, 16), 'a' + h.slice(17, 20), h.slice(20)].join('-') },
          payload: JSON.stringify({ to: to, messages: [{ type: 'flex', altText: alt, contents: b.flex }] }) };
      }));
      const rows = res.map(function (r, k) {
        const c = r.getResponseCode(), good = c === 200 || c === 409;   // 409 = LINE รับข้อความนี้ไปแล้ว
        if (good) { out.sent++; got[md5(part[k]).slice(0, 12)] = 1; } else out.fail++;
        return [new Date(), '🗓️ ตารางกิจกรรม ' + mo, part[k].slice(0, 8) + '…', good ? 'สำเร็จ' : 'ล้มเหลว', good ? 'จากเว็บ' + (b.by ? ': ' + b.by : '') : r.getContentText().slice(0, 200)];
      });
      p.setProperty(KEY, Object.keys(got).join(','));
      try { rows.forEach(function (x) { log.appendRow(x); }); } catch (e) { }
    }
    out.todo = run.length - out.sent;
    return out;
  } finally { lock.releaseLock(); }
}

/* 26/12/2569 Note สั่ง: รายชื่อคนขาดกายภาพเกิน 5 วัน ส่งเข้ากลุ่ม LINE CS ทุกวัน 08:30 (Supply API ptMissDaily)
   ปลายทางคือกลุ่ม CS กลุ่มเดียวเท่านั้น (CS_GROUP_ID มีเฉพาะสคริปต์พระราม 3) ผู้เรียกเลือกปลายทางไม่ได้
   body: {mode:'csflex', key:'ptm-2026-12-27', alt, flex(bubble), dry} · key = กันส่งซ้ำวันเดียวกัน */
function csFlex_(b) {
  if (typeof CS_GROUP_ID === 'undefined' || !/^C[0-9a-f]{32}$/.test(String(CS_GROUP_ID))) return { ok: false, error: 'no cs group' };
  if (b.dry) {   // ให้ LINE ตรวจรูปแบบการ์ดอย่างเดียว ไม่ส่ง
    const v = UrlFetchApp.fetch('https://api.line.me/v2/bot/message/validate/push', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + token_() },
      payload: JSON.stringify({ messages: [{ type: 'flex', altText: String(b.alt || 'ทดสอบ').slice(0, 380), contents: b.flex }] }),
    });
    return v.getResponseCode() === 200 ? { ok: true, dry: true } : { ok: false, error: 'LINE ' + v.getResponseCode() + ' ' + v.getContentText().slice(0, 200) };
  }
  const key = String(b.key || '').replace(/[^\w-]/g, '').slice(0, 40);
  if (!key || !b.flex || b.flex.type !== 'bubble') return { ok: false, error: 'bad flex' };
  const lk = LockService.getScriptLock(); if (!lk.tryLock(20000)) return { ok: false, error: 'busy' };
  try {
    const P = PropertiesService.getScriptProperties();
    if (P.getProperty('CSFLEX_LAST') === key) return { ok: true, dup: true };
    const res = UrlFetchApp.fetch('https://api.line.me/v2/bot/message/push', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + token_() },
      payload: JSON.stringify({ to: CS_GROUP_ID, messages: [{ type: 'flex', altText: String(b.alt || 'แจ้งกลุ่ม CS').slice(0, 380), contents: b.flex }] }),
    });
    if (res.getResponseCode() !== 200) return { ok: false, error: 'LINE ' + res.getResponseCode() + ' ' + res.getContentText().slice(0, 200) };
    P.setProperty('CSFLEX_LAST', key);
    return { ok: true, sent: 1 };
  } finally { lk.releaseLock(); }
}
