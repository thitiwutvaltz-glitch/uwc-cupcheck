/**
 * PtRelay.gs — ส่งตารางกายภาพรายสัปดาห์ (Flex ปฏิทิน) ให้ญาติที่ลงทะเบียน OA ไว้ · เรียกจากเว็บ uwellcareplus.com (Supply API Roster)
 * 19/12/2569 คุณ Note สั่ง: ปุ่ม "ส่งเข้า LINE ญาติ" + ส่งอัตโนมัติทุกอาทิตย์ 18:00 (เลือกรายคน)
 * ผู้รับ = confirmedRecipients_() ชุดเดียวกับรายงานประจำวัน (ไม่ส่งเข้ากลุ่มเจ้าหน้าที่/กลุ่มบัญชี)
 * body: {relay:'ptsched', secret, patient, alt, flex(bubble), dry}  · dry = นับผู้รับอย่างเดียว ไม่ส่ง
 * ปิดชั่วคราว: Script Property PT_RELAY_OFF = true
 */
function ptRelay_(b) {
  if (!b || typeof PT_RELAY_SECRET === 'undefined' || b.secret !== PT_RELAY_SECRET) return { ok: false, error: 'auth' };
  if (PropertiesService.getScriptProperties().getProperty('PT_RELAY_OFF') === 'true') return { ok: false, error: 'off' };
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
