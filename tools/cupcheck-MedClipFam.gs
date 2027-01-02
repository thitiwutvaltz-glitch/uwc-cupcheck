/**
 * MedClipFam.gs — "คลิปกินยา" ให้ญาติที่ขอ · 2/1/2570 Note ดูภาพตัวอย่างแล้ว "ตามภาพเลย"
 *   - ติ๊กรายคนที่หน้าแก้ข้อมูล (/app/?adm) เก็บในแท็บ Web_MedClip ของชีตสาขา (สร้างเองตอนติ๊กครั้งแรก) ไม่เพิ่มคอลัมน์ใน Customer_Profile
 *   - naZone_ ใส่ mc:1 ให้คนที่ติ๊ก → ฟอร์มให้ยาเตือนน้องให้ถ่ายคลิป และบันทึกยาได้โดยไม่ต้องรอคลิปส่งครบ
 *   - clipadd: คลิปที่ส่งครบหลังบันทึกยาแล้ว ใส่ในแถว Med_Log เดิม (เฉพาะช่องที่ยังว่าง ไฟล์ต้องเป็นของแถวนั้นและอยู่ในโฟลเดอร์คลิปแล้ว)
 *   - ตัวส่ง LINE อยู่ในสคริปต์ OA ของสาขา (tools/line-oa-MedClip.gs) อ่านแท็บเดียวกันนี้
 * ติดตั้ง: เพิ่มไฟล์นี้ใน "UWC CupCheck API" + แก้จุดเรียกตาม tools/cupcheck-MedClipFam-hooks.json
 */
var MC_TAB = 'Web_MedClip', MC_HEAD = ['ชื่อคนไข้', 'ส่งคลิปกินยา', 'โดย', 'เวลา'];

function mcRead_(){ var sh = dvSS_().getSheetByName(MC_TAB), o = {}, n = sh ? sh.getLastRow() : 0; if (n < 2) return o;
  sh.getRange(2, 1, n - 1, 2).getValues().forEach(function(r){ var k = dvNorm_(r[0]); if (!k) return; if (r[1] === true || /^true$/i.test(String(r[1]))) o[k] = 1; else delete o[k]; }); return o; }
/* รายชื่อที่ติ๊ก (แคช 10 นาที ล้างเมื่อติ๊กจากเว็บ) · อ่านไม่ได้ = ถือว่าไม่มีใครติ๊ก ฟอร์มให้ยายังใช้ได้ตามเดิม */
function mcNames_(){ var c = CacheService.getScriptCache(), k = 'mcn1:' + BRANCH; try{ var h = c.get(k); if (h) return JSON.parse(h); }catch(e){}
  var o = {}; try{ o = mcRead_(); }catch(e){ return o; } try{ c.put(k, JSON.stringify(o), 600); }catch(e){} return o; }
function mcMark_(people){ var o = mcNames_(); people.forEach(function(p){ if (o[dvNorm_(p.n)]) p.mc = 1; else delete p.mc; }); }
/* ติ๊ก/เอาออก: แถวเดียวต่อคน + ลงประวัติการแก้ · คืน 1 เมื่อค่าเปลี่ยน */
function mcSet_(me, name, on, id){
  on = !!on; var k = dvNorm_(name); if (!k) return 0; if (!!mcRead_()[k] === on) return 0;
  var ss = dvSS_(), lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{ var sh = ss.getSheetByName(MC_TAB); if (!sh){ sh = ss.insertSheet(MC_TAB, ss.getNumSheets()); sh.getRange(1, 1, 1, MC_HEAD.length).setValues([MC_HEAD]); }
    var n = sh.getLastRow(), at = -1; if (n > 1) sh.getRange(2, 1, n - 1, 1).getValues().forEach(function(r, i){ if (dvNorm_(r[0]) === k) at = i + 2; });
    sh.getRange(at > 0 ? at : Math.max(2, n + 1), 1, 1, 4).setValues([[name, on, naWho_(me), naNowTxt_()]]); SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  try{ CacheService.getScriptCache().remove('mcn1:' + BRANCH); }catch(e){}
  naEditLog_(me, MC_TAB, String(id || ''), name, [['ส่งคลิปกินยาให้ญาติ', '', on ? 'false' : 'true', on ? 'true' : 'false']]); return 1;
}
/* ญาติที่จะได้รับ: กติกาเดียวกับ confirmedRecipients_ ของสคริปต์ OA (ติ๊กยืนยันแล้ว ไม่นับกลุ่ม RN) · คืนเฉพาะชื่อที่เห็นใน LINE ไม่คืนรหัส LINE */
function mcFam_(req){ var k = dvNorm_(req.name), ids = {}, out = [], ss = SpreadsheetApp.openById(AD_LINE[BRANCH]); if (!k) return {ok: true, fam: []};
  [['คำขอลงทะเบียน', 7], ['ผู้ติดต่อ LINE', 6]].forEach(function(t){ var sh = ss.getSheetByName(t[0]); if (!sh || sh.getLastRow() < 2) return;
    sh.getRange(2, 1, sh.getLastRow() - 1, t[1]).getValues().forEach(function(r){ var id = String(r[1] || ''), nm = String(r[2] || '').trim(); if (r[5] !== true || !id || ids[id] || dvNorm_(r[4]) !== k || /^\s*(👥\s*กลุ่ม:\s*)?RN\b/i.test(nm)) return; ids[id] = 1; out.push({n: nm.slice(0, 60), g: id.charAt(0) === 'U' ? 0 : 1}); }); });
  return {ok: true, fam: out}; }

/* คลิปที่ส่งครบหลังบันทึกยา → ใส่ในแถวเดิม · ส่งซ้ำได้ ไม่ลงซ้ำ */
function mcAdd_(me, req){
  var id = String(req.id || ''), col = String(req.col || ''), p = String(req.path || ''), f = p.slice(NA_CLIP_DIR.length + 1);
  if (!/^\w{4,12}$/.test(id) || NA_CLIP.indexOf(col) < 0) throw new Error('คลิปไม่ถูกต้อง');
  if (p.indexOf(NA_CLIP_DIR + '/') !== 0 || !/^[\w.\-ก-๙ ]+\.(mp4|mov|m4v|3gp|webm)$/i.test(f) || f.indexOf(id + '.' + col + '.') !== 0) throw new Error('คลิปไม่ใช่ของรายการนี้');
  if (!naClipFolder_().getFilesByName(f).hasNext()) throw new Error('คลิปยังส่งไม่ครบ');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    var sh = dvSS_().getSheetByName('Med_Log'), h = dvHead_(sh), ic = h.indexOf('ID'), c = h.indexOf(col), n = sh.getLastRow(); if (ic < 0 || c < 0) throw new Error('ไม่พบช่องคลิป');
    var st = Math.max(2, n - 800), v = n < 2 ? [] : sh.getRange(st, ic + 1, n - st + 1, 1).getValues();
    for (var i = v.length - 1; i >= 0; i--){ if (String(v[i][0]) !== id) continue;
      var cell = sh.getRange(st + i, c + 1), was = String(cell.getValue() || ''); if (was) return {ok: true, dup: was === p ? 1 : 0, had: was === p ? 0 : 1};
      cell.setValue(p); try{ CacheService.getScriptCache().remove('namh1:' + BRANCH); }catch(e){} return {ok: true}; }
  } finally { lock.releaseLock(); }
  throw new Error('ไม่พบรายการให้ยาของคลิปนี้');
}
