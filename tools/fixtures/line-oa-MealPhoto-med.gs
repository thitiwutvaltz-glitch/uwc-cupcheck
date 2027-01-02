/* ส่วนส่งรูปให้ยาใน MealPhoto.gs ของสคริปต์ LINE สาขา คัดตามสคริปต์จริง 2/1/2570 (ไม่มีชื่อคนไข้) · ใช้ทดสอบเท่านั้น */
const MED_PHOTO_PATIENTS_ = [];
const MED_ROUND_IMG_FOLDER_ = 'Zone_Round_Images';
function medSlotDue_() { return null; }
function medClipUrl_(path) { const name = String(path || '').split('/').pop(); return name ? 'https://drive.google.com/file/d/' + DriveApp.getFilesByName(name).next().getId() + '/view' : ''; }
function medClipText_(meds) {
  const L = [];
  (meds || []).forEach(function (x) { (x.clips || []).forEach(function (c) { const u = medClipUrl_(c.p); if (u) L.push('🎬 คลิปให้ยา' + (c.lab ? c.lab : '') + (x.meal ? 'มื้อ' + x.meal : '') + ': ' + u); }); });
  return L.length ? '\n\n' + L.join('\n') : '';
}
function medRoundImgUrl_(path) { const name = String(path || '').split('/').pop(); if (!name || !/\.(jpe?g|png)$/i.test(name)) return ''; return 'https://lh3.googleusercontent.com/d/' + DriveApp.getFilesByName(name).next().getId(); }
function medPhotoSent_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('MED_PHOTO_SENT') || '{}'); } catch (e) { return {}; }
}
function medFlagNames_() {
  const sh = SpreadsheetApp.openById(SOURCE_SPREADSHEET_ID).getSheetByName('Customer_Profile');
  const v = sh.getDataRange().getValues(), h = v[0].map(String), cN = h.indexOf('ชื่อคนไข้'), cF = h.indexOf('ส่งรูปให้ยาให้ญาติ');
  return v.slice(1).filter(function (r) { return r[cF] === true || String(r[cF]).toUpperCase() === 'TRUE'; }).map(function (r) { return String(r[cN]); });
}
function medPhotoPending_() {
  const want = {};
  MED_PHOTO_PATIENTS_.concat(medFlagNames_()).forEach(function (n) { want[norm_(n)] = n; });
  const sent = medPhotoSent_(), cutoff = Date.now() - 20 * 3600000;
  const out = [];
  try { medLogPending_(want, sent, cutoff).forEach(function (x) { out.push(x); }); } catch (e) { console.log('medlog: ' + e); }
  out.sort(function (a, b) { return a.t - b.t; });
  return out;
}
function medThaiDate_(d) { return Utilities.formatDate(d, 'Asia/Bangkok', 'yyyy-MM-dd'); }
function medBuildMsgs_(name, items, label) {
  const L = function (arr) { return arr.map(function (x) { return '• ' + Utilities.formatDate(x.t, 'Asia/Bangkok', 'HH:mm') + ' น.' + (x.note ? ' – ' + x.note : ''); }).join('\n'); };
  const meds = items.filter(function (x) { return x.kind !== 'cream'; }), creams = items.filter(function (x) { return x.kind === 'cream'; });
  const urls = [];
  meds.forEach(function (x) { x.pics.forEach(function (p) { const u = medRoundImgUrl_(p); if (u) urls.push(u); }); });
  const parts = [];
  if (meds.length) parts.push('💊 การให้ยา\n' + L(meds));
  const text = 'เรียน ญาติของ' + name + '\n\n' + parts.join('\n\n');
  const imgs = urls.slice(0, 9).map(function (u) { return { type: 'image', originalContentUrl: u, previewImageUrl: u }; });
  const batches = [[{ type: 'text', text: text + medClipText_(meds) }].concat(imgs.slice(0, 4))];
  if (imgs.length > 4) batches.push(imgs.slice(4, 9));
  return batches;
}
function sendMedPhotos_(force) {
  const slot = force ? { key: '', label: force } : medSlotDue_();
  if (!slot) return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    const list = medPhotoPending_();
    const p = PropertiesService.getScriptProperties();
    if (list.length) {
      const rec = confirmedRecipients_();
      const log = getSheet_(SHEET_SENDLOG);
      const sent = medPhotoSent_();
      const by = {};
      list.forEach(function (x) { (by[x.name] = by[x.name] || []).push(x); });
      Object.keys(by).forEach(function (name) {
        const items = by[name], ids = rec[norm_(name)] || [];
        if (!ids.length) { items.forEach(function (x) { sent[x.id] = 'ไม่มีญาติ'; }); return; }
        const batches = medBuildMsgs_(name, items, slot.label);
        let allOk = true;
        ids.forEach(function (uid) {
          batches.forEach(function (msgs) {
            const code = mealPush_(uid, msgs);
            if (code !== 200) allOk = false;
            log.appendRow([new Date(), name, uid, code === 200 ? 'สำเร็จ' : 'ล้มเหลว', 'รูปให้ยา' + slot.label + ' · HTTP ' + code]);
          });
        });
        if (allOk) { const d = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyyMMdd'); items.forEach(function (x) { sent[x.id] = d; }); }
      });
      p.setProperty('MED_PHOTO_SENT', JSON.stringify(sent));
    }
  } finally { lock.releaseLock(); }
}
function medLogPending_(want, sent, cutoff) {
  const sh = SpreadsheetApp.openById(SOURCE_SPREADSHEET_ID).getSheetByName('Med_Log');
  if (!sh || sh.getLastRow() < 2) return [];
  const n = Math.min(800, sh.getLastRow() - 1);
  const h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  const v = sh.getRange(sh.getLastRow() - n + 1, 1, n, h.length).getValues();
  const g = function (r, k) { const i = h.indexOf(k); return i < 0 ? '' : r[i]; };
  const out = [];
  v.forEach(function (r) {
    const id0 = String(g(r, 'ID') || ''); if (!id0) return;
    const id = 'M' + id0; if (sent[id]) return;
    const name = want[norm_(g(r, 'ชื่อคนไข้'))]; if (!name) return;
    const t = mealAsDate_(g(r, 'เวลาบันทึก'));
    if (!t || t.getTime() < cutoff) return;
    out.push({ id: id, name: name, t: t, kind: 'med', meal: String(g(r, 'มื้อ') || '').trim(), note: 'ยาหลังอาหาร', pics: ['รูปก่อนอาหาร', 'รูปก่อนอาหาร2', 'รูปหลังอาหาร', 'รูปหลังอาหาร2', 'รูปพ่นยา/หยอดตา'].map(function (k) { return g(r, k); }).filter(String), clips: [['คลิปก่อนอาหาร', 'ก่อนอาหาร'], ['คลิปหลังอาหาร', 'หลังอาหาร']].map(function (k) { return { p: String(g(r, k[0]) || ''), lab: k[1] }; }).filter(function (c) { return c.p; }) });
  });
  return out;
}
