/**
 * NaBedside.gs — ยาหัวเตียงในหน้า "ให้ยา" ของ NA · 23/12/2569 (Note: "ทำเลย")
 * รายการ = ข้อความ "รายการยาหัวเตียง (Bedside)" ใน Customer_Profile ของสาขา
 *   (สคริปต์ LINE ของสาขาเขียนให้เองจากโพสต์ "Update bedside" ในกลุ่ม ทุกสาขา) · ไฟล์นี้อ่านอย่างเดียว ไม่แก้ข้อความนั้น
 * การติ๊กของ NA เก็บแยกในแท็บ Bedside_Tick ของชีตสาขา (สร้างเองครั้งแรก) ไม่เขียน Med_Log
 *   จึงไม่ไปปลุกงานส่งรูปยาให้ญาติ และแอปสาขาไม่เห็นแท็บนี้
 * ติดตั้ง: เพิ่มไฟล์นี้ในโปรเจกต์ "UWC CupCheck API" และใน na_ (NaWork.gs) ก่อนบรรทัด var r3 = na3_(...):
 *   var rB = naBs_(sub, me, req); if (rB) return rB;   // 23/12/69 ยาหัวเตียง (NaBedside.gs)
 */
var NA_BS_TAB = 'Bedside_Tick', NA_BS_HEAD = ['ID', 'เวลาบันทึก', 'ชื่อคนไข้', 'เวร', 'รายการ', 'ผล', 'เหตุผล', 'ผู้บันทึก'];
var NA_BS_RES = ['ให้แล้ว', 'ไม่ได้ให้'], NA_BS_WHY = ['ยาหมด', 'คนไข้ปฏิเสธ', 'หลับอยู่', 'ไปโรงพยาบาล', 'อื่นๆ'];

function naBs_(sub, me, req){
  var rH = typeof bh_ === 'function' ? bh_(sub, me, req) : null; if (rH) return rH;   // 23/12/69 ประวัติ/แก้รายการ (BedsideHist.gs)
  if (sub === 'bedside') return naBedside_(req);
  if (sub === 'savebs') return naSaveBs_(me, req);
  return null;
}
/* เวรตามเวลาไทย: D 07–19 · N 19–07 (หลังเที่ยงคืนนับเป็นเวรดึกของวันก่อน) */
function naBsShift_(){
  var s = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), d = s.slice(0, 10), H = Number(s.slice(11, 13));
  return H >= 7 && H < 19 ? d + ' D' : (H >= 19 ? d + ' N' : dvAddDay_(d, -1) + ' N');
}
function naBsSheet_(){
  var ss = dvSS_(), sh = ss.getSheetByName(NA_BS_TAB);
  if (!sh){ sh = ss.insertSheet(NA_BS_TAB); sh.appendRow(NA_BS_HEAD); sh.setFrozenRows(1); }
  return sh;
}
function naBedside_(req){
  var ss = dvSS_(), sh = ss.getSheetByName('Customer_Profile'), h = dvHead_(sh);
  var iN = dvIdx_(h, ['ชื่อคนไข้']), iA = dvIdx_(h, ['Active/Not']), iB = h.indexOf('รายการยาหัวเตียง (Bedside)');
  var act = [];   // แพ้ยา: รวม 3 ที่เหมือนแฟ้มคนไข้ (naBsAlgAll_)
  if (iB < 0) for (var k = 0; k < h.length; k++) if (/Bedside/i.test(h[k])) { iB = k; break; }
  var ppl = {};
  if (iB >= 0 && sh.getLastRow() > 1){
    var hi = Math.max(iN, iA, iB) + 1, v = sh.getRange(2, 1, sh.getLastRow() - 1, hi).getValues();
    v.forEach(function(r){ var n = String(r[iN] || '').trim(), t = String(r[iB] || '').trim();
      if (n && String(r[iA]) === 'Active') act.push(n);
      if (n && t && String(r[iA]) === 'Active') ppl[n] = t.slice(0, 4000); });
  }
  var alg = {}; try{ alg = naBsAlgAll_(act); }catch(e){ alg = {}; }
  // ติ๊กของเวรนี้ + เวรก่อน (ดูย้อน 30 ชม.)
  var sk = naBsShift_(), tk = {}, prev = {}, bs = ss.getSheetByName(NA_BS_TAB);
  if (bs && bs.getLastRow() > 1){
    var bh = dvHead_(bs), cT = bh.indexOf('เวลาบันทึก'), cN = bh.indexOf('ชื่อคนไข้'), cS = bh.indexOf('เวร'), cI = bh.indexOf('รายการ'), cR = bh.indexOf('ผล'), cW = bh.indexOf('เหตุผล'), cB = bh.indexOf('ผู้บันทึก');
    var cut = Date.now() - 30 * 3600e3;
    naTail_(bs, [cT, cN, cS, cI, cR, cW, cB], cT, cut, 3000).forEach(function(r){
      var d = dvDate_(r[cT]); if (!d || d.getTime() < cut) return;
      var n = String(r[cN] || '').trim(), it = String(r[cI] || ''), s = String(r[cS] || ''), o = s === sk ? tk : prev;
      (o[n] = o[n] || {})[it] = [String(r[cR] || ''), String(r[cW] || ''), String(r[cB] || ''), Utilities.formatDate(d, DVTZ, 'HH:mm')];
    });
  }
  return {ok:true, shift:sk, ppl:ppl, alg:alg, tk:tk, prev:prev, why:NA_BS_WHY};
}
/* บันทึกทีละหลายบรรทัด: items = [{it:'ข้อความบรรทัด', r:'ให้แล้ว'|'ไม่ได้ให้', w:'เหตุผล'}] */
function naSaveBs_(me, req){
  var name = String(req.name || '').trim(); if (!name) throw new Error('เลือกผู้รับบริการก่อน');
  var items = (req.items || []).slice(0, 40); if (!items.length) throw new Error('ไม่มีรายการ');
  var sk = naBsShift_(), now = srNow_(), who = naWho_(me), base = naId_(req);
  var rows = items.map(function(x, i){
    var it = String(x.it || '').trim().slice(0, 300); if (!it) throw new Error('รายการว่าง');
    var r = naPick_(x.r, NA_BS_RES), w = r === 'ไม่ได้ให้' ? naPick_(x.w, NA_BS_WHY) : '';
    return ["'" + base + '-' + i, now, name, sk, it, r, w, who];
  });
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    var sh = naBsSheet_(), last = sh.getLastRow();
    if (last > 1 && sh.getRange(Math.max(2, last - 60), 1, Math.min(last - 1, 61), 1).getValues().some(function(r){ return String(r[0]) === base + '-0'; })) return {ok:true, dup:1};
    sh.getRange(last + 1, 1, rows.length, NA_BS_HEAD.length).setValues(rows);
  } finally { lock.releaseLock(); }
  return {ok:true, n:rows.length, shift:sk};
}

/* แพ้ยาของทุกคนที่ Active ในสาขา · ที่มาเดียวกับแฟ้มคนไข้ (dvSum_ ใน DoctorVisit.gs):
   ช่องยาที่แพ้ทุกแถวของชื่อนั้นในแอปสาขา + ใบแรกรับในระบบยา (Intake) + ข้อความแรกรับ
   ผล {ชื่อ: {r:'ข้อความแพ้ (แดง)', c:1 ถ้าขัดกัน} | {d:'ที่มา'} ปฏิเสธแพ้ยา} · ไม่มีข้อมูล = ไม่มีคีย์ */
function naBsAlgAll_(names){
  var k = 'nabsa3:' + BRANCH, hit = dvCGet_(k); if (hit) return hit;
  var profs = dvProfiles_(), byN = {};
  profs.forEach(function(p){ var nk = dvKey_(p.name); (byN[nk] = byN[nk] || []).push(p); });
  var resv = [], ins = {};
  try{
    if (!TC_TTL.Intake) TC_TTL.Intake = 300;
    resv = tableC_('Residents').rows.filter(function(r){ return r.Branch === BRANCH && String(r.Active).toUpperCase() === 'TRUE'; });
    tableC_('Intake').rows.forEach(function(r){ if (!ins[r.ResidentID]) ins[r.ResidentID] = r; });
  }catch(e){}
  var dr = {};   // แพ้อาหารที่พยาบาลบันทึกในแฟ้มคนไข้ (Diet_Restrict ในระบบยา · แถวล่างสุด = ล่าสุด)
  try{ var ds = ss_().getSheetByName('Diet_Restrict');
    if (ds && ds.getLastRow() > 1){ var dv = ds.getDataRange().getValues(), dh = dv[0].map(String), cI = dh.indexOf('ResidentID'), cA = dh.indexOf('Allergy'), cW = dh.indexOf('AllergyWhat');
      for (var q = 1; q < dv.length; q++) dr[String(dv[q][cI])] = {al:String(dv[q][cA] || ''), what:String(dv[q][cW] || '')}; } }catch(e){}
  var out = {};
  names.forEach(function(name){
    var nk = dvKey_(name), same = byN[nk] || [], res = uidRow_(BRANCH, resv, name);
    for (var i = 0; i < resv.length && !res; i++) if (dvKey_(resv[i].Name) === nk) res = resv[i];
    for (var j = 0; j < resv.length && !res; j++) if (dvSame_(resv[j].Name, name)) res = resv[j];
    var it = res ? ins[res.ResidentID] : null, intake = null, itxt = null;
    if (it){ itxt = dvAlgText_([it['อาการแรกรับ'], it['แผนการดูแล']].join('\n'));
      intake = {allergy:String(it['ยาที่แพ้'] || ''), noAllergy:String(it['ไม่มีประวัติแพ้ยา']).toUpperCase() === 'TRUE', food:String(it['อาหารที่แพ้'] || '')}; }
    var a = dvAlg_(same.map(function(p){ return [p.allergy, 'แอปสาขา']; }).concat(intake ? [[intake.allergy, 'ใบแรกรับ']] : []), intake ? [[intake.food, 'ใบแรกรับ']] : [],
      same.map(function(p){ return [p.algt, 'ข้อความแรกรับ']; }).concat([[itxt, 'ข้อความแรกรับ']]), !!(intake && intake.noAllergy));
    var red = a.drug.concat(a.notes).map(function(x){ return x.v; }), o = {};
    if (red.length){ o.r = red.join(' · ').slice(0, 400); o.c = a.conflict ? 1 : 0; } else if (a.deny) o.d = String(a.deny);
    var rec = res ? dr[String(res.ResidentID)] : null, food = a.food.map(function(x){ return x.v; });
    if (rec && rec.al === 'yes' && rec.what) food = [rec.what].concat(food.filter(function(x){ return x !== rec.what; }));
    if (food.length) o.f = food.join(' · ').slice(0, 300); else if ((rec && rec.al === 'no') || a.denyFood) o.fn = 1;
    if (o.r || o.d || o.f || o.fn) out[name] = o;
  });
  dvCPut_(k, out); return out;
}
