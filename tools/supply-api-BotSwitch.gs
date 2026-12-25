/**
 * BotSwitch.gs (UWC Supply API) · 25/12/2569 คุณ Note สั่ง: ปุ่มเปิด/ปิดบอตตอบญาติแต่ละสาขา "เฉพาะผม"
 * หน้าเว็บ: /app/?care=bot · เรียกจาก roster_ (Roster.gs): if (/^rosterBot/.test(String(b.action))) return bot_(b, who);
 * rosterBotGet = สถานะ 3 สาขา · rosterBotSet {br, on} = เปิด/ปิดสาขาเดียว
 * สั่งผ่านทางเชื่อมเดิมไป LINE OA (PT_RELAY_URLS / PT_RELAY_SECRET อยู่ใน Apps Script เท่านั้น) · ปลายทาง = FbSwitch.gs
 */
function bot_(b, who) {
  if (who.sub !== ADMINS[0]) return { ok: false, error: 'หน้านี้ใช้ได้เฉพาะเจ้าของระบบ' };
  var brs = ['พระราม 3', 'อนุสาวรีย์', 'ศรีนครินทร์'];
  if (b.action === 'rosterBotWeb') return botWeb_(b, brs);   // 25/12/69 เมนูในหน้า AI Bot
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
/* เมนูในหน้า AI Bot (Note 25/12/69 "ให้ทำเมนูในหน้า AI Bot ตามภาพ") · ปลายทาง = fbWeb_ ใน FbPlus.gs ของแต่ละสาขา
   sum, chats = อ่าน 3 สาขาพร้อมกัน · teach, unteach = ทุกสาขา หรือสาขาเดียวถ้าส่ง br · ที่เหลือสาขาเดียว */
function botWeb_(b, brs) {
  var ONE = { mark: 1, 'try': 1, names: 1, pause: 1 }, ALL = { sum: 1, chats: 1, teach: 1, unteach: 1 }, op = String(b.op || '');
  if (!ONE[op] && !ALL[op]) return { ok: false, error: 'ไม่รู้จักคำสั่ง' };
  if (b.br ? brs.indexOf(b.br) < 0 : ONE[op]) return { ok: false, error: 'เลือกสาขาก่อน' };
  var m = { relay: 'ptsched', secret: PT_RELAY_SECRET, mode: 'fbweb', op: op };
  ['days', 'row', 't', 'v', 'name', 'text', 'k', 'off', 'q', 'a'].forEach(function (x) { if (b[x] !== undefined) m[x] = b[x]; });
  if (op === 'teach' && !m.k) m.k = Utilities.getUuid().slice(0, 8);   // รหัสเดียวกันทุกสาขา แก้หรือลบได้พร้อมกัน
  var go = b.br ? [b.br] : brs, rs = UrlFetchApp.fetchAll(go.map(function (br) {
    return { url: PT_RELAY_URLS[br], method: 'post', contentType: 'application/json', payload: JSON.stringify(m), muteHttpExceptions: true, followRedirects: true };
  })).map(function (x, i) { var j; try { j = JSON.parse(x.getContentText()); } catch (e) { j = { ok: false, error: 'อ่านจากสาขาไม่ได้' }; } j.br = go[i]; return j; });
  if (ONE[op]) return rs[0];
  if (!rs.some(function (x) { return x.ok; })) return { ok: false, error: rs[0].error || 'อ่านจากสาขาไม่ได้' };
  return { ok: true, brs: rs };
}
