/**
 * MedClip.gs — คลิปกินยาให้ญาติ กดดูในแชต LINE ได้เลย · 2/1/2570 Note "ตามภาพเลย"
 * ใช้กับสคริปต์ "LINE Webhook ลงทะเบียนญาติ" ทั้ง 3 สาขา คู่กับ MealPhoto.gs (จุดเรียก: tools/line-oa-MedClip-hooks.json)
 *   - รายชื่อ: แท็บ Web_MedClip ในชีตสาขา (ติ๊กจากหน้าแก้ข้อมูลบนเว็บ) รวมกับคนที่ติ๊กรูปให้ยาเดิม
 *   - คลิป .mp4 ไปเป็นวิดีโอในแชต พร้อมข้อความและรูปใน push เดียวกัน (ไม่เกิน 5 ชิ้นต่อ push) · .mov หรือเล่นไม่ได้ = ส่งลิงก์แบบเดิม
 *   - รูปไปก่อนแล้วคลิปมาทีหลัง: คลิปตามไปรอบถัดไป ภายใน 20 ชม. ไม่ส่งซ้ำ (จำใน Script Property MED_CLIP_SENT)
 * ผู้รับ เวลาส่ง และบันทึกการส่ง ใช้ของเดิมใน sendMedPhotos_ ทั้งหมด · mcDry ดูสิ่งที่จะส่งโดยไม่ส่งจริง
 */
const MC_HOST_ = 'https://uwellcareplus.com/mc/', MC_MAX_ = 200 * 1024 * 1024;
const MC_COLS_ = [['คลิปก่อนอาหาร', 'ก่อนอาหาร'], ['คลิปก่อนอาหาร2', 'ก่อนอาหาร'], ['คลิปหลังอาหาร', 'หลังอาหาร'], ['คลิปหลังอาหาร2', 'หลังอาหาร'], ['คลิป', '']];

function mcNames_() {
  try {
    const sh = SpreadsheetApp.openById(SOURCE_SPREADSHEET_ID).getSheetByName('Web_MedClip'), o = {};
    if (!sh || sh.getLastRow() < 2) return [];
    sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(function (r) { const k = norm_(r[0]); if (!k) return; if (r[1] === true || /^true$/i.test(String(r[1]))) o[k] = String(r[0]); else delete o[k]; });
    return Object.keys(o).map(function (k) { return o[k]; });
  } catch (e) { console.log('mcNames: ' + e); return []; }
}
function mcFile_(path) {
  const a = String(path || '').split('/'), name = a[a.length - 1]; if (a.length < 2 || !name) return null;
  const it = DriveApp.getFilesByName(name);
  while (it.hasNext()) { const f = it.next(), ps = f.getParents(); while (ps.hasNext()) if (ps.next().getName() === a[0]) return f; }
  return null;
}
/* คลิปของแต่ละรายการ → {msgs: วิดีโอ, text: ลิงก์ของคลิปที่เล่นในแชตไม่ได้} */
function mcBuild_(meds) {
  const msgs = [], L = [];
  (meds || []).forEach(function (x) {
    let pv = null;
    (x.clips || []).forEach(function (c) {
      try {
        const f = /\.mp4$/i.test(c.p) ? mcFile_(c.p) : null;
        if (f && f.getSize() > 1000 && f.getSize() <= MC_MAX_) {
          if (pv === null) { pv = ''; (x.pics || []).concat(x.pv || []).some(function (p) { return (pv = medRoundImgUrl_(p) || ''); }); }
          if (pv) {
            if (f.getSharingAccess() !== DriveApp.Access.ANYONE_WITH_LINK) f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
            const u = MC_HOST_ + f.getId() + '.mp4';
            if (mcPlays_(u)) { msgs.push({ type: 'video', originalContentUrl: u, previewImageUrl: pv + '=w800' }); return; }
          }
        }
      } catch (e) { console.log('mcBuild: ' + e); }
      const u2 = medClipUrl_(c.p); if (u2) L.push('🎬 คลิปให้ยา' + (c.lab ? c.lab : '') + (x.meal ? 'มื้อ' + x.meal : '') + ': ' + u2);
    });
  });
  return { msgs: msgs, text: L.length ? '\n\n' + L.join('\n') : '' };
}
/* ลองเปิดคลิปก่อนส่ง: เปิดไม่ได้ให้ใช้ลิงก์แทน ญาติจะไม่ได้วิดีโอที่กดแล้วไม่ขึ้น */
function mcPlays_(u) {
  try { const r = UrlFetchApp.fetch(u, { headers: { Range: 'bytes=0-1' }, muteHttpExceptions: true }), h = r.getHeaders(); return r.getResponseCode() === 206 && /^video\/mp4/.test(String(h['Content-Type'] || h['content-type'] || '')); } catch (e) { console.log('mcPlays: ' + e); return false; }
}
function mcPack_(all) { const out = []; for (let i = 0; i < all.length; i += 5) out.push(all.slice(i, i + 5)); return out; }

/* ---------- คลิปที่มาหลังรูป ---------- */
function mcSent_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('MED_CLIP_SENT') || '{}'); } catch (e) { return {}; } }
function mcKey_(p) { return String(p || '').replace(/[^\x20-\x7e]/g, '').slice(-14); }
/* เรียกหลังส่งครบทุกแชต: จำว่ารายการนี้ส่งคลิปไหนไปแล้วบ้าง */
function mcMark_(items) {
  const S = mcSent_(), d = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyyMMdd'), keep = Utilities.formatDate(new Date(Date.now() - 2 * 86400000), 'Asia/Bangkok', 'yyyyMMdd');
  items.forEach(function (x) { if (x.kind === 'cream' || !/^M/.test(x.id)) return; const o = S[x.id] || [d]; (x.clips || []).forEach(function (c) { const k = mcKey_(c.p); if (o.indexOf(k) < 0) o.push(k); }); S[x.id] = o; });
  Object.keys(S).forEach(function (k) { if (S[k][0] < keep) delete S[k]; });
  PropertiesService.getScriptProperties().setProperty('MED_CLIP_SENT', JSON.stringify(S));
}
/* รายการที่ส่งรูปไปแล้ว (โดยตัวส่งนี้) แต่มีคลิปใหม่ที่ยังไม่ได้ส่ง */
function mcLate_(want) {
  const S = mcSent_(), out = []; if (!Object.keys(S).length) return out;
  const sh = SpreadsheetApp.openById(SOURCE_SPREADSHEET_ID).getSheetByName('Med_Log'); if (!sh || sh.getLastRow() < 2) return out;
  const n = Math.min(800, sh.getLastRow() - 1), h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0], v = sh.getRange(sh.getLastRow() - n + 1, 1, n, h.length).getValues();
  const g = function (r, k) { const i = h.indexOf(k); return i < 0 ? '' : r[i]; }, cut = Date.now() - 20 * 3600000;
  v.forEach(function (r) {
    const id = 'M' + g(r, 'ID'), o = S[id], name = want[norm_(g(r, 'ชื่อคนไข้'))]; if (!o || !name) return;
    const clips = MC_COLS_.map(function (k) { return { p: String(g(r, k[0]) || ''), lab: k[1] }; }).filter(function (c) { return c.p && o.indexOf(mcKey_(c.p)) < 0; }); if (!clips.length) return;
    const t = (typeof naDateBkk_ === 'function' ? naDateBkk_(g(r, 'เวลาบันทึก')) : null) || mealAsDate_(g(r, 'เวลาบันทึก')); if (!t || t.getTime() < cut) return;
    const pv = ['รูปหลังอาหาร', 'รูปก่อนอาหาร', 'รูปพ่นยา/หยอดตา', 'รูปหลังอาหาร2', 'รูปก่อนอาหาร2'].map(function (k) { return String(g(r, k) || ''); }).filter(String);
    out.push({ id: id, name: name, t: t, kind: 'med', meal: String(g(r, 'มื้อ') || '').trim(), note: 'คลิปของรอบนี้ (ส่งตามมา)', pics: [], pv: pv, clips: clips });
  });
  return out;
}
/* ดูว่ารอบหน้าจะส่งอะไร (ไม่ส่ง LINE) */
function mcDry() {
  const rec = confirmedRecipients_(), by = {}; medPhotoPending_().forEach(function (x) { (by[x.name] = by[x.name] || []).push(x); });
  console.log('ติ๊กคลิป ' + mcNames_().length + ' คน');
  Object.keys(by).forEach(function (name) { console.log('ญาติ ' + (rec[norm_(name)] || []).length + ' แชต · ' + medBuildMsgs_(name, by[name], '').map(function (b) { return b.map(function (m) { return m.type; }).join('+'); }).join(' | ')); });
}
