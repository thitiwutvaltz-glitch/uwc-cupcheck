/**
 * BotSwitch.gs (UWC Supply API) · 25/12/2569 คุณ Note สั่ง: ปุ่มเปิด/ปิดบอตตอบญาติแต่ละสาขา "เฉพาะผม"
 * หน้าเว็บ: /app/?care=bot · เรียกจาก roster_ (Roster.gs): if (/^rosterBot/.test(String(b.action))) return bot_(b, who);
 * rosterBotGet = สถานะ 3 สาขา · rosterBotSet {br, on} = เปิด/ปิดสาขาเดียว
 * สั่งผ่านทางเชื่อมเดิมไป LINE OA (PT_RELAY_URLS / PT_RELAY_SECRET อยู่ใน Apps Script เท่านั้น) · ปลายทาง = FbSwitch.gs
 */
function bot_(b, who) {
  if (who.sub !== ADMINS[0]) return { ok: false, error: 'หน้านี้ใช้ได้เฉพาะเจ้าของระบบ' };
  var brs = ['พระราม 3', 'อนุสาวรีย์', 'ศรีนครินทร์'];
  if (b.action === 'rosterBotSet') {
    if (brs.indexOf(b.br) < 0 || typeof b.on !== 'boolean') return { ok: false, error: 'คำสั่งไม่ครบ' };
    var r = ptRelayCall_(b.br, { mode: 'fbswitch', set: b.on ? 'on' : 'off' });
    if (!r.ok || r.on !== b.on) return { ok: false, error: 'สั่งบอตไม่สำเร็จ ' + (r.error || '') };
    return { ok: true, st: botSt_(b.br, r) };
  }
  if (b.action !== 'rosterBotGet') return { ok: false, error: 'ไม่รู้จักคำสั่ง' };
  var rs = UrlFetchApp.fetchAll(brs.map(function (br) {
    return { url: PT_RELAY_URLS[br], method: 'post', contentType: 'application/json', payload: JSON.stringify({ relay: 'ptsched', secret: PT_RELAY_SECRET, mode: 'fbswitch' }), muteHttpExceptions: true, followRedirects: true };
  }));
  return { ok: true, brs: rs.map(function (x, i) { var j; try { j = JSON.parse(x.getContentText()); } catch (e) { j = { ok: false }; } return botSt_(brs[i], j); }) };
}
function botSt_(br, j) {
  return j.ok ? { br: br, on: !!j.on, off: j.off || 0, bot: j.bot, nurse: j.nurse, wait: j.wait, nc: !!j.nocount } : { br: br, err: 1 };
}
