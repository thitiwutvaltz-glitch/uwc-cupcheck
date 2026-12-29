/**
 * MedFam.gs — 👪 ใบยอดยาคงเหลือ ส่งเข้า LINE ญาติ จาก /med/ › ยาจากญาติ › ใบยอดยาให้ญาติ (29/12/2569 Note เลือก "ทั้ง PDF และส่งไลน์")
 * ใช้ช่องส่ง LINE OA เดิมของแต่ละสาขา (ptRelayCall_ + ptFamTo_ ใน Roster.gs) แบบเดียวกับ AmbNotify ไม่ต้องแก้สคริปต์ OA
 * พยาบาลตรวจตัวเลขบนหน้าเว็บก่อนส่ง · ใช้ในการ์ดเท่านั้น ไม่เปลี่ยนยอดในระบบยา · เว็บทดสอบ (b.test) ไม่ส่งจริง
 * ติดตั้ง: เพิ่มไฟล์นี้ใน "UWC Supply API" แล้วเพิ่มบรรทัดนี้ใน doPost ใต้บรรทัด ambNotify:
 *   if (b.action === 'medFam') return json_(medFam_(b, who));
 * b = {br:'Victory'|'Srinakarin'|'Rama3', n:ชื่อคนไข้, dry:1} หรือ {…, rid, items:[{n,h,v,e,lo}]}
 */
var MF_BR = { Srinakarin: 'ศรีนครินทร์', Victory: 'อนุสาวรีย์', Rama3: 'พระราม 3' };
/* พยาบาลที่อนุมัติแล้วในระบบยา (ไม่รวม NA) เฉพาะสาขาที่ตั้งไว้ในแท็บ Staff · หรือ CS/แอดมินของเบิกของ */
function mfWho_(who, br) {
  var u = userOf_(who.sub);
  if (u && u.status === 'approved' && u.stores.indexOf(storeOf_(MF_BR[br])) >= 0) return u.name || who.name || 'CS';
  var m = extUsers_('med', MED_ID, 'Cup_LineUsers')[who.sub];
  if (!ok_(m) || /^NA(\b|\d|-|_)/i.test(m.role)) return '';
  if (m.role !== 'ADMIN') {
    var S = cGet_('mfstaff');
    if (!S) {
      S = {}; var v = SpreadsheetApp.openById(MED_ID).getSheetByName('Staff').getDataRange().getDisplayValues(), h = v[0], a = h.indexOf('StaffID'), b = h.indexOf('Branch');
      if (a < 0 || b < 0) throw new Error('หัวคอลัมน์แท็บ Staff ไม่ตรง');
      v.slice(1).forEach(function (r) { if (r[a]) S[r[a]] = r[b]; });
      cPut_('mfstaff', S, 120);
    }
    var on = Object.keys(MF_BR).filter(function (k) { return String(S[m.role] || '').indexOf(k) >= 0; });
    if (on.length && on.indexOf(br) < 0) return '';
  }
  return m.name || who.name || 'พยาบาล';
}
function mfFlex_(name, L, when) {
  var T = function (t, o) { o = o || {}; o.type = 'text'; o.text = t; return o; }, body = [];
  L.forEach(function (x, i) {
    if (i) body.push({ type: 'separator', color: '#EEE9F7' });
    var l = [T(x.n, { size: 'sm', weight: 'bold', color: '#2B2450', wrap: true })], r = [T(x.v, { size: 'sm', weight: 'bold', align: 'end', color: '#2B2450', wrap: true })];
    if (x.h) l.push(T(x.h, { size: 'xxs', color: '#665F85', wrap: true }));
    if (x.e) r.push(T(x.e, { size: 'xxs', align: 'end', wrap: true, color: x.lo ? '#9A5B00' : '#665F85', weight: x.lo ? 'bold' : 'regular' }));
    body.push({ type: 'box', layout: 'horizontal', spacing: 'md', contents: [{ type: 'box', layout: 'vertical', flex: 5, contents: l }, { type: 'box', layout: 'vertical', flex: 3, contents: r }] });
  });
  body.push({ type: 'separator' }, T('ยอด ณ เวลาที่แจ้ง อาจเปลี่ยนเมื่อแพทย์ปรับยา สอบถามได้ที่แชทนี้', { size: 'xxs', color: '#7A7094', wrap: true }));
  return { type: 'bubble', size: 'mega',
    header: { type: 'box', layout: 'vertical', backgroundColor: '#4B3392', paddingAll: '14px', contents: [T('ยอดยาคงเหลือ', { color: '#FFFFFF', weight: 'bold', size: 'md' }), T((/^คุณ/.test(name) ? '' : 'คุณ') + name + ' · ' + when, { color: '#DDD3F7', size: 'xs', wrap: true })] },
    body: { type: 'box', layout: 'vertical', spacing: 'md', paddingAll: '14px', contents: body } };
}
function mfItems_(a) {
  var s = function (v, n) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n); };
  var L = (Array.isArray(a) ? a : []).map(function (x) { return { n: s(x.n, 100), h: s(x.h, 200), v: s(x.v, 40), e: s(x.e, 40), lo: x.lo ? 1 : 0 }; });
  if (!L.length || L.length > 60) throw new Error('ยังไม่มีรายการยาที่จะส่ง');
  if (L.some(function (x) { return !x.n || !/^[\d½¼¾]/.test(x.v); })) throw new Error('มียาที่ยังไม่ได้ใส่จำนวน');
  return L;
}
function medFam_(b, who) {
  var br = String(b.br || ''), th = MF_BR[br]; if (!th) return { ok: false, error: 'สาขาไม่ถูกต้อง' };
  var by = mfWho_(who, br); if (!by) return { ok: false, error: 'ส่งให้ญาติได้เฉพาะพยาบาลของสาขานี้ CS และแอดมิน', code: 'denied' };
  var n = String(b.n || '').replace(/\s+/g, ' ').trim(); if (!n) return { ok: false, error: 'ยังไม่ได้เลือกคนไข้' };
  var to = ptFamTo_(th, n); if (to.error) return { ok: false, error: to.error.replace(/ ใช้ปุ่มคัดลอกหรือบันทึกรูปแทน/, ' ใช้ใบ PDF แทน') };
  var c = CacheService.getScriptCache(), lk = 'mfl:' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, br + '|' + to.name, Utilities.Charset.UTF_8));
  if (b.dry) { var r0 = ptRelayCall_(th, { patient: to.name, dry: true }); return { ok: !!r0.ok, n: r0.n || 0, to: to.name, last: c.get(lk) || '', error: r0.ok ? '' : 'ตรวจ LINE ญาติไม่ได้ ' + (r0.error || '') }; }
  var rid = String(b.rid || ''); if (!/^[0-9a-f]{16}$/.test(rid)) return { ok: false, error: 'ข้อมูลไม่ครบ' };
  var L = mfItems_(b.items), flex = mfFlex_(to.name, L, Utilities.formatDate(new Date(), TZ, 'd/M/') + (Number(Utilities.formatDate(new Date(), TZ, 'yyyy')) + 543) + ' ' + Utilities.formatDate(new Date(), TZ, 'HH:mm') + ' น.');
  if (Utilities.newBlob(JSON.stringify(flex)).getBytes().length > 28000) return { ok: false, error: 'รายการยายาวเกินหนึ่งข้อความ LINE ใช้ใบ PDF แทน' };
  if (b.test) return { ok: false, test: 1, error: 'เว็บทดสอบ: ไม่ส่งเข้า LINE จริง' };
  // จองรหัสก่อนส่ง: กดซ้ำหรือเน็ตหลุดแล้วกดใหม่ ไม่ส่งสองครั้ง
  var k = 'mfr:' + rid, lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { var was = c.get(k); if (was) return was === '1' ? { ok: false, unsure: 1, error: 'ส่งไปแล้วแต่ยังไม่ได้รับคำตอบ ดูในแชท LINE ของศูนย์ก่อนส่งใหม่' } : JSON.parse(was); c.put(k, '1', 21600); } finally { lock.releaseLock(); }
  var r;
  try { r = ptRelayCall_(th, { patient: to.name, alt: 'ยอดยาคงเหลือ ' + to.name + ' (' + L.length + ' รายการ)', flex: flex, by: 'ใบยอดยา · ' + by }); }
  catch (e) { return { ok: false, unsure: 1, error: 'ไม่แน่ใจว่าส่งถึงหรือยัง ดูในแชท LINE ของศูนย์ก่อนส่งใหม่' }; }
  audit_({ sub: who.sub, name: by }, 'medFam', br, to.name + ' ' + L.length + ' รายการ → ' + (r.sent || 0) + '/' + (r.n || 0) + (r.error ? ' ' + r.error : ''));
  if (!r.ok || !r.sent) { c.remove(k); return { ok: false, n: r.n || 0, error: r.ok && !r.n ? 'ญาติยังไม่ได้ลงทะเบียน LINE ใช้ใบ PDF แทน' : 'ส่งไม่สำเร็จ ' + (r.error || '') }; }
  var out = { ok: true, n: r.n, sent: r.sent, at: Utilities.formatDate(new Date(), TZ, 'HH:mm') };
  c.put(k, JSON.stringify(out), 21600); c.put(lk, Utilities.formatDate(new Date(), TZ, 'd/M HH:mm'), 21600);
  return out;
}
