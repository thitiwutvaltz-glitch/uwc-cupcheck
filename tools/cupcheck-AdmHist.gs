/**
 * AdmHist.gs — 📋 การ์ดประวัติแรกรับในแฟ้มคนไข้ (29/12/2569 · Note: "ทำเลยครับดูง่าย" ตามภาพ admission-history v1)
 * อ่าน/เขียนแท็บ Customer_Profile ของแอปสาขาโดยตรง ช่องเดียวกับแอป อ้างชื่อหัวคอลัมน์เสมอ · อ่านสดทุกครั้ง ไม่มีสำเนาค้าง
 * สิทธิ์: อ่าน = คนที่เปิดระบบยาได้ · กรอก = พยาบาล/แอดมิน (pfCan_) · ค่าเดิมเก็บใน NA_EditLog (adWrite_)
 * ค่าตั้งต้นของแอปไม่ใช่ค่าที่วัดจริง จึงไม่ส่งออกไป: 0, 1, 0% · ชุด 114/60/80/90 และ 120/64/87/90 ที่ซ้ำกันหลายสิบคน · ออกซิเจน 99/90 ที่มาโดยไม่มีความดัน
 * ติดตั้ง: เพิ่มไฟล์นี้ในโปรเจกต์ "UWC CupCheck API" แล้วเพิ่มใน doctor_() (DoctorVisit.gs):
 *   if (op === 'admhist') return admHist_(u, req);   // req.sub = get | img | imgbig | save
 */
var AH_BODY = ['ปกติ', 'ติดสังคม', 'ติดเตียง'], AH_MIND = ['ปกติ', 'สมองเสื่อมเริ่มต้น', 'ฟื้นฟูหลังผ่าตัด', 'จิตเวช', 'palative'];   // ค่าเดียวกับที่ใช้ในแอปสาขา (palative สะกดตามแอป)
var AH_TPL = ['114/60/80/90', '120/64/87/90'], AH_MAX = 5000;
var AH_RNG = {sys:[50, 260], dia:[25, 160], hr:[25, 220], o2:[50, 100], w:[10, 250]};
var AH_COL = {sys:'BP SYS', dia:'BP DIA', hr:'HR', o2:'Blood O2 %', w:'น้ำหนัก(kg.)', body:'สถานภาพร่างกาย', mind:'สถานภาพจิตใจ', text:'อาการคนไข้แรกรับ'};

function admHist_(u, req){
  var sub = String(req.sub || 'get');
  if (sub === 'get') return ahGet_(u, req);
  if (sub === 'img') return ahImg_(req);
  if (sub === 'imgbig') return ahBig_(req);
  if (sub === 'save') return ahSave_(u, req);
  return {ok:false, error:'ไม่รู้จักคำสั่ง ' + sub};
}
/* แถวของคนนี้: ชื่อตรงก่อน แล้วค่อยเทียบรหัส/ชื่อใกล้เคียง · ชื่อซ้ำหลายแถว = แถว Active ล่าสุด */
function ahRow_(name){
  name = String(name || '').trim(); if (!name) throw new Error('เลือกผู้รับบริการก่อน');
  var sh = dvSS_().getSheetByName(AD_CP), h = dvHead_(sh), iN = h.indexOf('ชื่อคนไข้'), n = sh.getLastRow(); if (iN < 0 || n < 2) return null;
  var N = sh.getRange(2, iN + 1, n - 1, 1).getValues().map(function(r){ return String(r[0]).trim(); }), hit = [];
  N.forEach(function(x, i){ if (x === name) hit.push(i + 2); });
  if (!hit.length) N.forEach(function(x, i){ if (x && dvSame_(x, name)) hit.push(i + 2); });
  if (!hit.length) return null;
  var rows = hit.map(function(k){ var o = ambObj_(h, sh.getRange(k, 1, 1, h.length).getValues()[0]); o._row = k; o._n = String(o['ชื่อคนไข้']).trim(); return o; });
  var act = rows.filter(function(o){ return String(o['Active/Not']).trim() === 'Active'; });
  return {sh:sh, h:h, o:(act.length ? act : rows).pop()};
}
function ahNum_(k, v){
  if (v === '' || v == null) return null; var n = Number(String(v).replace(/[%\s,]/g, '')); if (isNaN(n)) return null;
  if (k === 'o2' && typeof v === 'number' && n <= 1) n = Math.round(n * 1000) / 10;   // ช่องแบบเปอร์เซ็นต์เก็บ 0.98
  return n >= AH_RNG[k][0] && n <= AH_RNG[k][1] ? n : null;
}
function ahText_(o){ return String(o[AH_COL.text] == null ? '' : o[AH_COL.text]).replace(/\r/g, '').trim(); }
function ahFp_(s){ return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, s, Utilities.Charset.UTF_8)).slice(0, 12); }
function ahVal_(o){
  var x = {}; Object.keys(AH_RNG).forEach(function(k){ x[k] = ahNum_(k, o[AH_COL[k]]); });
  var S = function(k){ var v = String(o[AH_COL[k]] == null ? '' : o[AH_COL[k]]).trim(); return v === '-' ? '' : v; }; x.body = S('body'); x.mind = S('mind');
  if (AH_TPL.indexOf([x.sys, x.dia, x.hr, x.o2].join('/')) >= 0){ x.sys = x.dia = x.hr = x.o2 = null; if (x.body === 'ปกติ' && x.mind === 'ปกติ') x.body = x.mind = ''; }
  if (x.sys == null || x.dia == null){ x.sys = x.dia = null; if (x.o2 === 99 || x.o2 === 90) x.o2 = null; }
  x.text = ahText_(o); return x;
}
function ahPic_(o){ var m = String(o.Upload || '').trim().match(/^Customer_Profile_Images\/([^\/]{1,160})$/); return m && m[1].indexOf('..') < 0 ? m[1] : ''; }
function ahGet_(u, req){
  var R = ahRow_(req.name); if (!R) return {ok:true, none:1, can:false};
  var x = ahVal_(R.o); x.ok = true; x.admit = adYmd_(R.o['วันที่เข้าพัก']); x.pic = ahPic_(R.o) ? 1 : 0; x.fp = ahFp_(x.text); x.can = pfCan_(u); x.opt = {body:AH_BODY, mind:AH_MIND}; return x;
}
/* รูปคนไข้: หน้าเว็บส่งแค่ชื่อ เซิร์ฟเวอร์หาไฟล์จากแถวของคนนั้นเอง */
function ahImg_(req){
  var R = ahRow_(req.name), f = R && ahPic_(R.o); if (!f) return {ok:true, missing:1};
  var c = CacheService.getScriptCache(), ck = 'ahi1:' + BRANCH + ':' + ahFp_(f); try{ var hit = c.get(ck); if (hit) return {ok:true, b64:hit, mime:'image/jpeg'}; }catch(e){}
  NA_IMG[AD_CP] = ['Upload']; var fo = naImgFolder_(AD_CP), it = fo && fo.getFilesByName(f); if (!it || !it.hasNext()) return {ok:true, missing:1};
  var file = it.next(), b = null; try{ b = file.getThumbnail(); }catch(e){}
  if (!b || b.getBytes().length < 200){ if (file.getSize() > 3e6) return {ok:true, missing:1}; b = file.getBlob(); }
  var mime = b.getContentType() || 'image/jpeg'; if (!/^image\/(jpeg|png|webp|gif)$/.test(mime)) return {ok:true, missing:1};
  var s = Utilities.base64Encode(b.getBytes()); if (s.length < 95000 && mime === 'image/jpeg') try{ c.put(ck, s, 21600); }catch(e){}
  return {ok:true, b64:s, mime:mime};
}
/* 30/12/69 Note: "ต้องการดูรูปเป็นรูปใหญ่" → รูปเต็มจากไฟล์จริง ขอเมื่อแตะรูปเท่านั้น · สิทธิ์เดียวกับการ์ด · ไม่เก็บสำเนาไว้ที่ไหน */
function ahBig_(req){
  var R = ahRow_(req.name), f = R && ahPic_(R.o); if (!f) return {ok:true, missing:1};
  NA_IMG[AD_CP] = ['Upload']; var fo = naImgFolder_(AD_CP), it = fo && fo.getFilesByName(f); if (!it || !it.hasNext()) return {ok:true, missing:1};
  var file = it.next(), b = null, ok = function(x){ return x && /^image\/(jpeg|png|webp|gif)$/.test(x.getContentType() || ''); };
  if (file.getSize() <= 3e6) b = file.getBlob();
  if (!ok(b)) try{   // ไฟล์ใหญ่มากหรือ HEIC: ให้ Drive ย่อเป็นกว้าง 1600
    var q = UrlFetchApp.fetch('https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w1600', {headers:{Authorization:'Bearer ' + ScriptApp.getOAuthToken()}, muteHttpExceptions:true});
    b = q.getResponseCode() === 200 ? q.getBlob() : null;
  }catch(e){ b = null; }
  return ok(b) ? {ok:true, b64:Utilities.base64Encode(b.getBytes()), mime:b.getContentType()} : {ok:true, missing:1};
}
/* ส่งมาเฉพาะช่องที่แก้ · ช่องว่าง = ไม่แตะ · ข้อความแพ้ยา/แพ้อาหารเดิมหายไม่ได้ (หน้าอื่นอ่านจากข้อความนี้) */
function ahSave_(u, req){
  if (!pfCan_(u)) throw new Error('กรอกประวัติแรกรับได้เฉพาะพยาบาลและแอดมิน');
  var v = req.v || {}, set = {}, num = {};
  Object.keys(AH_RNG).forEach(function(k){ if (v[k] === undefined || v[k] === null || String(v[k]).trim() === '') return; var n = Number(v[k]);
    if (isNaN(n) || n < AH_RNG[k][0] || n > AH_RNG[k][1]) throw new Error('ค่า' + {sys:'ความดันตัวบน', dia:'ความดันตัวล่าง', hr:'ชีพจร', o2:'ออกซิเจน', w:'น้ำหนัก'}[k] + 'ไม่ถูกต้อง'); num[k] = n; });
  if (v.body) set[AH_COL.body] = pfPick_(v.body, AH_BODY, 'เลือกสภาพร่างกายจากรายการ'); if (v.mind) set[AH_COL.mind] = pfPick_(v.mind, AH_MIND, 'เลือกสภาพจิตใจจากรายการ');
  var txt = v.text === undefined ? null : String(v.text || '').replace(/\r/g, '').trim(); if (txt !== null && txt.length > AH_MAX) throw new Error('ข้อความยาวเกิน ' + AH_MAX + ' ตัวอักษร');
  var out = ambLock_(function(){
    var R = ahRow_(req.name); if (!R) throw new Error('ไม่พบชื่อนี้ในแอปสาขา'); var now = ahVal_(R.o);
    var bp = {sys:num.sys || now.sys, dia:num.dia || now.dia}; if ((num.sys || num.dia || num.o2) && !(bp.sys && bp.dia)) throw new Error('กรอกความดันให้ครบทั้งตัวบนและตัวล่าง');
    if (bp.sys && bp.dia && bp.sys <= bp.dia) throw new Error('ความดันตัวบนต้องมากกว่าตัวล่าง');
    Object.keys(num).forEach(function(k){ if (num[k] !== now[k]) set[AH_COL[k]] = k === 'o2' && BRANCH !== 'Srinakarin' ? num[k] + '%' : num[k]; });
    if (txt !== null && txt !== now.text){
      if (String(v.fp || '') !== ahFp_(now.text)) throw new Error('มีคนแก้ข้อความนี้ไปก่อนแล้ว กดยกเลิกแล้วเปิดใหม่');
      if (!txt) throw new Error('ลบข้อความเดิมทั้งหมดไม่ได้');
      var a = dvAlgText_(now.text), b = dvAlgText_(txt), sq = function(s){ s = String(s); return s.slice(Math.max(0, s.search(/แพ้|allerg/i))).replace(/\s+/g, '').slice(0, 40); }, all = b.pos.map(function(s){ return s.replace(/\s+/g, ''); }).join('\n');
      if ((a.deny && !b.deny) || (a.denyFood && !b.denyFood) || a.pos.some(function(s){ return all.indexOf(sq(s)) < 0; })) throw new Error('ข้อความเรื่องแพ้ยา แพ้อาหารเดิมหายไป ใส่กลับก่อนบันทึก');
      set[AH_COL.text] = adTxt_(txt);
    }
    Object.keys(set).forEach(function(k){ if (R.h.indexOf(k) < 0) throw new Error('ไม่พบช่อง ' + k + ' ในแอปสาขา'); });
    return {n:adWrite_(R, R.o, set, {ap:{name:String(u.StaffName || u.StaffID || '')}}, 'ah' + Utilities.getUuid().slice(0, 8), R.o._n, 'ประวัติแรกรับ'), name:R.o._n};
  });
  if (out.n) adBust_(out.name); return {ok:true, n:out.n};
}
