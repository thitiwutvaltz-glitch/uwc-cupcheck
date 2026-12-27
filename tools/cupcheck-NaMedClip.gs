/**
 * NaMedClip.gs — คลิปให้ยาในหน้า ⑥ ให้ยา บนเว็บ · 27/12/2569 Note: "เพิ่มช่องลงคลิปยาด้วย ทั้งสามสาขา" (แอปสาขาปิดแล้ว)
 * เก็บแบบเดียวกับแอปสาขา เพื่อให้สคริปต์ส่งญาติเดิม (MealPhoto.gs medLogPending_ / medClipUrl_) ส่งลิงก์คลิปได้เหมือนเดิม:
 *   - ไฟล์อยู่ในโฟลเดอร์ "Med_Log_Files_" ของสาขา · ชื่อ <ID แถว>.<คอลัมน์>.<HHmmss>.<นามสกุล>
 *   - แท็บ Med_Log คอลัมน์ คลิปก่อนอาหาร / คลิปก่อนอาหาร2 / คลิปหลังอาหาร / คลิปหลังอาหาร2 / คลิป = "Med_Log_Files_/<ชื่อไฟล์>"
 * ส่งไฟล์: หน้าเว็บขอ clipstart → ได้ลิงก์อัปโหลดของ Drive (ไฟล์นี้ไฟล์เดียว) แล้วมือถือส่งเข้า Drive ตรง (แบบหน้ากายภาพ 24/12/69)
 *   ส่งตรงไม่ได้ → ส่งทีละก้อน 1 MB ผ่าน clipchunk · บันทึก (savemed + clips) ได้เมื่อไฟล์อยู่ในโฟลเดอร์ครบแล้วเท่านั้น
 * ปิดชั่วคราว: Script Property NA_CLIP_OFF = 1 (เริ่มส่งคลิปใหม่ไม่ได้ · บันทึกยาแบบรูปอย่างเดียวได้ตามเดิม)
 * ติดตั้ง: เพิ่มไฟล์นี้ในโปรเจกต์ CupCheck + ใน na_ (NaWork.gs) บรรทัดก่อน if (sub === 'savemed') return naSaveMed_(me, req);
 *   if (sub === 'clipstart' || sub === 'clipchunk' || (sub === 'savemed' && req.clips)) return naMedClip_(sub, who, me, req);   // 27/12/69 คลิปให้ยา (NaMedClip.gs)
 */
var NA_CLIP = ['คลิปก่อนอาหาร', 'คลิปก่อนอาหาร2', 'คลิปหลังอาหาร', 'คลิปหลังอาหาร2', 'คลิป'], NA_CLIP_DIR = 'Med_Log_Files_';
var NA_CLIP_ORIGINS = ['https://uwellcareplus.com', 'https://www.uwellcareplus.com', 'https://test.uwellcareplus.com'];
var NA_CLIP_MAX = 300 * 1024 * 1024;

function naMedClip_(sub, who, me, req){
  if (sub === 'clipstart') return naClipStart_(who, req);
  if (sub === 'clipchunk') return naClipChunk_(who, req);
  return naSaveMedClip_(me, req);
}
/* โฟลเดอร์คลิปของสาขา: หาจากคลิปที่แอปสาขาเคยบันทึก แล้วจำไว้ · ไม่เคยมีคลิป (ศรีนครินทร์) = สร้างข้างโฟลเดอร์ Med_Log_Images แบบที่แอปทำ */
function naClipFolder_(){
  var pk = 'naClip:' + BRANCH, props = PropertiesService.getScriptProperties(), fid = props.getProperty(pk);
  if (fid){ try{ var f0 = DriveApp.getFolderById(fid); if (f0.getName() === NA_CLIP_DIR && !f0.isTrashed()) return f0; }catch(e){} }
  var sh = dvSS_().getSheetByName('Med_Log'), h = dvHead_(sh), n = sh.getLastRow();
  for (var c = 0; c < NA_CLIP.length && n > 1; c++){ var ci = h.indexOf(NA_CLIP[c]); if (ci < 0) continue;
    var v = sh.getRange(Math.max(2, n - 3000), ci + 1, Math.min(n - 1, 3001), 1).getValues();
    for (var i = v.length - 1, tries = 0; i >= 0 && tries < 4; i--){ var p = String(v[i][0] || ''); if (p.indexOf(NA_CLIP_DIR + '/') !== 0) continue; tries++;
      var it = DriveApp.getFilesByName(p.slice(NA_CLIP_DIR.length + 1));
      while (it.hasNext()){ var ps = it.next().getParents(); while (ps.hasNext()){ var fo = ps.next(); if (fo.getName() === NA_CLIP_DIR){ props.setProperty(pk, fo.getId()); return fo; } } } } }
  var img = naImgFolder_('Med_Log'), pr = img && img.getParents();
  if (pr && pr.hasNext()){ var par = pr.next(), ex = par.getFoldersByName(NA_CLIP_DIR), fo2 = ex.hasNext() ? ex.next() : par.createFolder(NA_CLIP_DIR); props.setProperty(pk, fo2.getId()); return fo2; }
  throw new Error('ยังหาโฟลเดอร์คลิปของสาขานี้ไม่เจอ');
}
function naClipStart_(who, req){
  if (PropertiesService.getScriptProperties().getProperty('NA_CLIP_OFF') === '1') throw new Error('ช่องคลิปปิดชั่วคราว ลงรูปไปก่อนได้');
  var col = String(req.col || ''); if (NA_CLIP.indexOf(col) < 0) throw new Error('ช่องคลิปไม่ถูกต้อง');
  var size = Number(req.size); if (!(size > 1000 && size <= NA_CLIP_MAX)) throw new Error('คลิปต้องไม่เกิน 300 MB');
  var ext = (String(req.ext || 'mp4').toLowerCase().match(/^(mp4|mov|m4v|3gp|webm)$/) || ['mp4'])[0];
  var mime = ext === 'mov' ? 'video/quicktime' : ext === 'webm' ? 'video/webm' : ext === '3gp' ? 'video/3gpp' : 'video/mp4';
  var id = naSafeId_(String(req.id || '').replace(/[^\w]/g, '').slice(0, 12) || srId_());
  var fo = naClipFolder_(), name = id + '.' + col + '.' + Utilities.formatDate(new Date(), TZ, 'HHmmss') + '.' + ext;
  var origin = String(req.origin || ''), direct = NA_CLIP_ORIGINS.indexOf(origin) >= 0;
  var head = {Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Upload-Content-Type': mime, 'X-Upload-Content-Length': String(size)};
  if (direct) head.Origin = origin;
  var res = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable', {method: 'post', contentType: 'application/json; charset=UTF-8', headers: head,
    payload: JSON.stringify({name: name, parents: [fo.getId()], mimeType: mime}), muteHttpExceptions: true});
  if (res.getResponseCode() !== 200) throw new Error('เริ่มส่งคลิปไม่ได้ (' + res.getResponseCode() + ')');
  var loc = res.getHeaders()['Location'] || res.getHeaders()['location'], token = Utilities.getUuid(), path = NA_CLIP_DIR + '/' + name;
  CacheService.getScriptCache().put('nacl:' + token, JSON.stringify({loc: loc, size: size, mime: mime, path: path, sub: who.sub}), 21600);
  return direct ? {ok: true, token: token, path: path, url: loc} : {ok: true, token: token, path: path};
}
function naClipChunk_(who, req){
  var c = CacheService.getScriptCache(), s = c.get('nacl:' + String(req.token || ''));
  if (!s) throw new Error('การส่งคลิปหมดเวลา กรุณาเลือกคลิปใหม่');
  var st = JSON.parse(s); if (st.sub !== who.sub) throw new Error('ไม่มีสิทธิ์');
  if (req.ask){ var q = UrlFetchApp.fetch(st.loc, {method: 'put', muteHttpExceptions: true, followRedirects: false, headers: {'Content-Range': 'bytes */' + st.size}});
    if (q.getResponseCode() === 200 || q.getResponseCode() === 201) return {ok: true, done: true, path: st.path};
    var r0 = String(q.getHeaders()['Range'] || q.getHeaders()['range'] || '').match(/-(\d+)$/); return {ok: true, done: false, next: r0 ? Number(r0[1]) + 1 : 0}; }
  var bytes = Utilities.base64Decode(String(req.b64 || '')), off = Number(req.offset), end = off + bytes.length - 1;
  if (!(off >= 0) || !bytes.length || bytes.length > 8 * 1024 * 1024 || end >= st.size) throw new Error('ช่วงข้อมูลไม่ถูกต้อง');
  var res = UrlFetchApp.fetch(st.loc, {method: 'put', contentType: st.mime, payload: bytes, muteHttpExceptions: true, followRedirects: false, headers: {'Content-Range': 'bytes ' + off + '-' + end + '/' + st.size}});
  var code = res.getResponseCode();
  if (code === 200 || code === 201) return {ok: true, done: true, path: st.path};
  if (code === 308){ var m = String(res.getHeaders()['Range'] || res.getHeaders()['range'] || '').match(/-(\d+)$/); return {ok: true, done: false, next: m ? Number(m[1]) + 1 : 0}; }
  throw new Error('ส่งคลิปไม่สำเร็จ (' + code + ')');
}
/* บันทึกให้ยา + คลิป: ตรวจว่าไฟล์คลิปอยู่ในโฟลเดอร์ครบแล้ว → บันทึกแบบเดิม (naSaveMed_) → ใส่ path คลิปในแถวเดียวกัน */
function naSaveMedClip_(me, req){
  var cl = req.clips || {}, keys = Object.keys(cl).filter(function(k){ return cl[k]; }), fo = keys.length ? naClipFolder_() : null;
  keys.forEach(function(k){ var p = String(cl[k]);
    if (NA_CLIP.indexOf(k) < 0 || p.indexOf(NA_CLIP_DIR + '/') !== 0 || !/^[^\/]+\/[\w.\-ก-๙ ]+\.(mp4|mov|m4v|3gp|webm)$/i.test(p)) throw new Error('คลิปไม่ถูกต้อง');
    if (!fo.getFilesByName(p.slice(NA_CLIP_DIR.length + 1)).hasNext()) throw new Error('คลิปยังส่งไม่ครบ รอสักครู่แล้วกดบันทึกอีกครั้ง'); });
  var r = naSaveMed_(me, req);
  if (!r || r.dup || !keys.length) return r;
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    var sh = dvSS_().getSheetByName('Med_Log'), h = dvHead_(sh), idc = h.indexOf('ID'), n = sh.getLastRow(), v = sh.getRange(Math.max(2, n - 80), idc + 1, Math.min(n - 1, 81), 1).getValues();
    for (var i = v.length - 1; i >= 0; i--){ if (String(v[i][0]) !== String(r.id)) continue; var row = Math.max(2, n - 80) + i;
      keys.forEach(function(k){ var c = h.indexOf(k); if (c >= 0) sh.getRange(row, c + 1).setValue(String(cl[k])); });
      r.clips = keys.length; return r; }
  } finally { lock.releaseLock(); }
  throw new Error('บันทึกให้ยาแล้ว แต่ใส่คลิปไม่ได้ แจ้งพยาบาล');
}
