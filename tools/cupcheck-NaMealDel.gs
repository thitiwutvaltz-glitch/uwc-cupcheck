/**
 * NaMealDel.gs — 🗑 ลบรายการอาหาร (Meal_Log) ที่ NA ลงผิด จากหน้าเว็บ · 27/12/2569 (Note: "ทำปุ่มลบต่อ")
 *
 * 31/12/69 ใช้กับ Med_Log (ให้ยา) ด้วย: ส่ง tab:'Med_Log' มากับคำสั่งเดิม (ไม่ส่ง = Meal_Log) · คำตอบมี tab กลับไปให้หน้าเว็บตรวจว่าตรงกัน
 *
 * ใช้ร่วมกับ app/index.html (naMDOpen / naMDDel) · ทุกสาขาใช้ไฟล์เดียวกัน (สาขามาจาก req.branch เหมือนคำสั่ง na อื่น)
 *   sub 'mealrows' {name}            → รายการอาหาร 3 วันล่าสุดของคนนี้ พร้อม can/why ต่อแถว
 *   sub 'delmeal'  {id, row, name}   → เก็บทั้งแถวไว้ในแท็บ NA_DelLog (ชีตระบบยา) ก่อน แล้วจึงลบแถวออกจาก Meal_Log ของสาขา
 * สิทธิ์ (naDelCan_): NA ลบเฉพาะที่ตัวเองลงภายใน 24 ชม. (27/12/69 Note: "ลบได้ใน 24 ชม สำหรับ na" · แก้ล่าสุดยังคง 12 ชม.) · พยาบาล/CS/แอดมิน ลบได้ทุกรายการ
 * ลบได้เฉพาะรายการไม่เกิน 3 วัน (เก่ากว่านั้นให้แอดมินทำในชีต)
 *
 * ติดตั้ง: เพิ่มไฟล์นี้ + บรรทัดเดียวใน na_ (NaWork.gs) ต่อจากบรรทัด  if (sub === 'edit') return naEdit_(me, req);
 *     if (sub === 'mealrows' || sub === 'delmeal') return naMealDel_(sub, me, req);   // 27/12/69 NaMealDel.gs
 * ปิดปุ่มทั้งระบบโดยไม่แก้โค้ด: Script Properties  NA_MEALDEL_OFF = 1
 * กู้คืน: รัน naDelRestore_('<ID>') จากหน้าสคริปต์ (หรือเขียน naDelRestoreTest ชั่วคราวเรียก) → แถวกลับไปต่อท้าย Meal_Log ของสาขาเดิม
 */
var NA_DEL_DAYS = 3;
var NA_DEL_HOURS = 24;   // NA ลบของตัวเองได้ภายในกี่ชั่วโมง
var NA_DEL_TAB = 'NA_DelLog';
var NA_DEL_HEAD = ['เวลาลบ', 'สาขา', 'แท็บ', 'ID', 'ผู้รับบริการ', 'ลบโดย', 'หัวตาราง (JSON)', 'ค่าในแถว (JSON)', 'กู้คืนเมื่อ'];

function naMealDel_(sub, me, req){
  if (naMealDelOff_()) throw new Error('ปิดการลบรายการชั่วคราว ให้แจ้งพยาบาลหรือ CS');
  return sub === 'mealrows' ? naMealRows_(me, req) : naMealDelRow_(me, req);
}
function naMealDelOff_(){ try{ return PropertiesService.getScriptProperties().getProperty('NA_MEALDEL_OFF') === '1'; }catch(e){ return false; } }
/* เหมือน naCanEdit_ (NaWork.gs) แต่ใช้ NA_DEL_HOURS แทน NA_EDIT_HOURS */
function naDelCan_(me, by, t){
  if (me.approver) return '';
  var mine = naWho_(me); if (String(by || '').trim() !== mine) return 'ลบได้เฉพาะรายการที่คุณบันทึกเอง (รายการนี้บันทึกโดย ' + (by || '-') + ')';
  var w = naWall_(t), age = w ? new Date(naNowTxt_().replace(' ', 'T') + ':00+07:00').getTime() - new Date(w.replace(' ', 'T') + ':00+07:00').getTime() : 1e15;
  if (age > NA_DEL_HOURS * 3600e3) return 'เกิน ' + NA_DEL_HOURS + ' ชม. แล้ว ให้พยาบาลหรือ CS ลบแทน';
  return '';
}
/* แท็บที่ลบจากเว็บได้ */
function naDelTab_(req){ var t = String(req.tab || 'Meal_Log'); if (t !== 'Meal_Log' && t !== 'Med_Log') throw new Error('ลบแท็บนี้จากเว็บไม่ได้'); return t; }
function naMDSame_(a, b){ a = String(a || '').trim(); b = String(b || '').trim(); return !!a && !!b && (a === b || dvSame_(a, b)); }

function naMealRows_(me, req){
  var tab = naDelTab_(req), name = String(req.name || '').trim(); if (!name) throw new Error('เลือกผู้รับบริการก่อน');
  var sh = dvSS_().getSheetByName(tab); if (!sh) throw new Error('ไม่พบแท็บ ' + tab);
  var d = NA_EDIT[tab], h = dvHead_(sh), iA = dvIdx_(h, [d.at]), iK = h.indexOf(d.key), iB = h.indexOf(d.by), iI = h.indexOf('ID');
  if (iA < 0 || iK < 0 || iI < 0) throw new Error('หัวตาราง ' + tab + ' ไม่ครบ');
  var col = function(n){ return h.indexOf(n); }, iM = col('มื้อ'), iE = col('ทานได้'), iF = col('ฟีดได้'), iL = col('ปริมาณฟีด (ml)'), iS = col('ช่วง');
  var val = function(r, i){ return i < 0 || r[i] == null || r[i] instanceof Date ? '' : String(r[i]); };
  var cut = Date.now() - NA_DEL_DAYS * 86400e3, out = [];
  dvTail_(sh, iA, cut, 3000).forEach(function(r){
    if (!naMDSame_(r[iK], name)) return;
    var t = dvDate_(r[iA]); if (!t || t.getTime() < cut) return;
    var id = String(r[iI] || ''); if (!id) return;
    var by = String(iB >= 0 ? r[iB] || '' : ''), why = naDelCan_(me, by, t.getTime());
    out.push({id: id, row: r._row, at: naWall_(t.getTime()), t: t.getTime(), meal: val(r, iM), eat: val(r, iE), feed: val(r, iF), ml: val(r, iL), slots: tab === 'Med_Log' ? val(r, iS) : '', by: by, can: !why, why: why});
  });
  out.sort(function(a, b){ return b.t - a.t; });
  out.forEach(function(x){ delete x.t; });
  return {ok: true, tab: tab, rows: out};
}

function naMealDelRow_(me, req){
  var tab = naDelTab_(req), id = String(req.id || '').trim(); if (!id) throw new Error('ไม่พบรายการ');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    var sh = dvSS_().getSheetByName(tab); if (!sh) throw new Error('ไม่พบแท็บ ' + tab);
    var d = NA_EDIT[tab], h = dvHead_(sh), idc = h.indexOf('ID'), iK = h.indexOf(d.key), row = Number(req.row) || 0;
    if (idc < 0 || iK < 0) throw new Error('หัวตาราง ' + tab + ' ไม่ครบ');
    if (!(row >= 2 && row <= sh.getLastRow() && String(sh.getRange(row, idc + 1).getValue()) === id)){   // แถวขยับ → หา ID จากท้ายตาราง
      var n = sh.getLastRow(), st = Math.max(2, n - 2999), ids = n >= 2 ? sh.getRange(st, idc + 1, n - st + 1, 1).getValues() : []; row = 0;
      for (var i = ids.length - 1; i >= 0; i--) if (String(ids[i][0]) === id){ row = st + i; break; }
      if (!row) return {ok: true, gone: 1};   // ถูกลบไปแล้ว (เช่นลบในแอป หรือกดซ้ำ)
    }
    var v = sh.getRange(row, 1, 1, h.length).getValues()[0], key = String(v[iK] || '').trim();
    if (req.name && !naMDSame_(key, req.name)) throw new Error('รายการนี้ไม่ใช่ของ ' + String(req.name).trim() + ' ลองเปิดใหม่');
    var t = dvDate_(v[dvIdx_(h, [d.at])]), by = String(v[h.indexOf(d.by)] || '');
    var why = naDelCan_(me, by, t ? t.getTime() : 0); if (why) throw new Error(why);
    if (!t || Date.now() - t.getTime() > NA_DEL_DAYS * 86400e3) throw new Error('ลบจากเว็บได้เฉพาะรายการไม่เกิน ' + NA_DEL_DAYS + ' วัน ให้แจ้งแอดมิน');
    naDelLog_(me, tab, id, key, h, v);   // ต้องเก็บสำเร็จก่อนจึงลบ (ถ้าเก็บไม่ได้ จะ throw และไม่ลบ)
    sh.deleteRow(row);
    var meal = h.indexOf('มื้อ') >= 0 ? String(v[h.indexOf('มื้อ')] || '') : '';
    naEditLog_(me, tab, id, key, [['ลบทั้งแถว', -1, naWall_(t.getTime()) + ' ' + meal, 'ลบแล้ว (สำเนาอยู่ใน ' + NA_DEL_TAB + ')']]);
    naMealDelBust_();
    return {ok: true};
  } finally { lock.releaseLock(); }
}

/* ล้างของเก็บที่ใช้ Meal_Log เหมือนตอนแก้รายการ (naEdit_) */
function naMealDelBust_(){
  try{ dvCDel_('dvv2:' + BRANCH); dvCDel_('dcc1:' + BRANCH); }catch(e){}
  try{ naZoneStale_(); }catch(e){}
  try{ CacheService.getScriptCache().removeAll(['nast1:' + BRANCH, 'nath1:' + BRANCH, 'namf1:' + BRANCH, 'namh1:' + BRANCH]); }catch(e){}   // namf1 = ประวัติให้อาหาร (naMealHist_)
}

function naDelSheet_(){
  var s = ss_(), sh = s.getSheetByName(NA_DEL_TAB);
  if (!sh){ sh = s.insertSheet(NA_DEL_TAB); sh.appendRow(NA_DEL_HEAD); sh.setFrozenRows(1); }
  return sh;
}
function naDelEnc_(v){ return v.map(function(x){ return x instanceof Date ? {d: x.getTime()} : x; }); }
function naDelDec_(v){ return v.map(function(x){ return x && typeof x === 'object' && typeof x.d === 'number' ? new Date(x.d) : x; }); }
function naDelLog_(me, tab, id, key, h, v){
  var sh = naDelSheet_();
  sh.getRange(sh.getLastRow() + 1, 1, 1, NA_DEL_HEAD.length).setValues([[naNowTxt_(), BRANCH, tab, "'" + id, key, naWho_(me), JSON.stringify(h), JSON.stringify(naDelEnc_(v)), '']]);
}

/* กู้คืนจากหน้าสคริปต์: naDelRestore_('74af6dff') → ต่อท้าย Meal_Log ของสาขาเดิม (ถ้า ID นั้นยังไม่มีอยู่) แล้วลงเวลาในช่อง กู้คืนเมื่อ */
function naDelRestore_(id){
  id = String(id || '').trim(); if (!id) throw new Error('ใส่ ID');
  var sh = naDelSheet_(), n = sh.getLastRow(); if (n < 2) throw new Error('ยังไม่มีรายการที่ลบ');
  var rows = sh.getRange(2, 1, n - 1, NA_DEL_HEAD.length).getValues(), hit = -1;
  for (var i = rows.length - 1; i >= 0; i--) if (String(rows[i][3]).replace(/^'/, '') === id && !rows[i][8]){ hit = i; break; }
  if (hit < 0) throw new Error('ไม่พบ ID นี้ใน ' + NA_DEL_TAB + ' (หรือกู้คืนไปแล้ว)');
  var r = rows[hit], keep = BRANCH;
  try{
    BRANCH = String(r[1]); DVTZ = TZ;
    var dst = dvSS_().getSheetByName(String(r[2])), oh = JSON.parse(r[6]), ov = naDelDec_(JSON.parse(r[7])), h = dvHead_(dst);
    var idc = h.indexOf('ID'); if (idc >= 0 && naHasId_(dst, idc, id)) throw new Error('ID นี้มีอยู่ในแท็บแล้ว ไม่ต้องกู้');
    var out = h.map(function(c){ var j = oh.indexOf(c); return j >= 0 ? ov[j] : ''; });
    dst.getRange(dst.getLastRow() + 1, 1, 1, out.length).setValues([out]);
    sh.getRange(hit + 2, 9).setValue(naNowTxt_());
    naMealDelBust_();
    console.log('กู้คืน ' + id + ' → ' + BRANCH + ' ' + r[2] + ' (' + r[4] + ')');
  } finally { BRANCH = keep; }
}
