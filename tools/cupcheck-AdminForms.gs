/**
 * AdminForms.gs — ฟอร์มบันทึกเมนูแอดมินบนหน้าเว็บ uwellcareplus.com/med/ (เพิ่ม 14/12/2569)
 * ซื้อยาให้คนไข้ (M06) · สต็อกยากลาง รับเข้า/จ่ายออก (M08/M09) · แจ้งยาหาย/งดยา (M05) · แพทย์สั่งหยุดยา
 * เขียนลงตารางเดียวกับแอป AppSheet ระบบยา ด้วยคอลัมน์และค่าชนิดรายการชุดเดียวกัน แอปเดิมจึงใช้ต่อได้
 * ใช้ได้เฉพาะแอดมิน (StaffID = ADMIN) เหมือน "เฉพาะแอดมิน" ในแอป
 */
// ชนิดรายการใน Transactions ที่หน้าแจ้งยาหาย/งดยาใช้ (ชื่อตรงกับแอป · ดู NF_IN / NF_OUT ใน NurseForms.gs)
var AF_LOST = ['ยาหาย/ตกหล่น', 'ทิ้ง/เสีย', 'คืนญาติ', 'งดยา/ไม่ได้ให้ (ยาเหลือ)'];
// ชนิดรายการใน CentralTxn · out:true = ตัดออกจากสต็อกกลาง · res:true = จ่ายเข้าสต็อกของคนไข้ (สร้าง Transactions คู่กัน)
// ค่าตรงกับ Enum ของคอลัมน์ CentralTxn.Type ในแอป (ตรวจในหน้าแก้ไขแอป 14/12/2569) · ไม่ใส่ "ปรับยอด" เพราะทิศทาง +/- ไม่ชัด ให้ใช้ "นับยืนยัน" แทน
var AF_CTYPES = {
  'ซื้อเข้า': {out:false},
  'จ่ายให้ผู้รับบริการ': {out:true, res:true},
  'คืนผู้ขาย': {out:true},
  'หมดอายุ/ทิ้ง': {out:true},
  'นับยืนยัน': {count:true}
};
var AF_RES_TYPE = 'จ่ายจากศูนย์ (ขาย)'; // ชนิดรายการฝั่งคนไข้ที่คู่กับ "จ่ายให้ผู้รับบริการ"

function adminForm_(u, req){
  if (u.StaffID !== 'ADMIN') return {ok:false, error:'เมนูนี้สำหรับแอดมิน'};
  var F = {ctx:afCtx_, meds:afMeds_, photo:afPhoto_, purchaseSave:afPurchaseSave_, purchaseList:afPurchaseList_, purchaseEdit:afPurchaseEdit_, centralSave:afCentralSave_, lostSave:afLostSave_, stopMed:afStopMed_, reviewDone:afReviewDone_}[String(req.op||'')];
  if (!F) return {ok:false, error:'ไม่พบคำสั่ง'};
  return F(u, req);
}

/* ---------- helpers ---------- */
function afWho_(u, req){ var b = String(req.by||'').trim().slice(0,80); return b || u.StaffName || u.StaffID; }
function afNum_(v, name, max){ var n = Number(v); if (v === '' || v == null || isNaN(n) || n <= 0 || n > (max||5000)) throw new Error('กรุณาใส่' + name + 'ให้ถูกต้อง'); return Math.round(n*100)/100; }
function afMDY_(iso){ var m = String(iso||'').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? m[2] + '/' + m[3] + '/' + m[1] : ''; }
function afRes_(id){ var r = tableC_('Residents').rows.filter(function(x){ return x.ResidentID === id; })[0];
  if (!r || r.Branch !== BRANCH || String(r.Active).toUpperCase() !== 'TRUE') throw new Error('ไม่พบผู้รับบริการในสาขานี้'); return r; }
function afMed_(medId, resId){ var m = table_('Medications').rows.filter(function(x){ return x.MedID === medId; })[0];
  if (!m || m.ResidentID !== resId) throw new Error('ไม่พบยานี้ในรายการของผู้รับบริการ'); return m; }
function afCat_(){ var m = {}; table_('DrugCatalog').rows.forEach(function(r){ if (r.DrugCode) m[r.DrugCode] = r; }); return m; }
function afCentral_(){ var m = {}; table_('calc_CentralStock').rows.forEach(function(r){ if (r.DrugCode) m[r.DrugCode] = r; }); return m; }

/* ---------- ข้อมูลสำหรับฟอร์ม ---------- */
function afCtx_(u, req){
  var R = rxResidents_().residents.map(function(r){ return {id:r.id, name:r.name, room:r.room}; });
  var C = afCentral_(), central = [];
  table_('DrugCatalog').rows.forEach(function(r){ if (!r.DrugCode || String(r.Active).toUpperCase() === 'FALSE') return;
    var st = C[r.DrugCode], on = String(r.CentralStock).toUpperCase() === 'TRUE';
    if (on || st) central.push({code:String(r.DrugCode), drug:st ? String(st.Drug||r.DrugName) : String(r.DrugName||''), unit:String(r.Unit||''), sell:Number(r.SellPrice)||0, bal:st ? Number(st.Balance)||0 : 0, central:on}); });
  central.sort(function(a,b){ return a.drug.localeCompare(b.drug); });
  return {ok:true, residents:R, central:central, ctypes:Object.keys(AF_CTYPES).map(function(k){ return {t:k, out:!!AF_CTYPES[k].out, res:!!AF_CTYPES[k].res, count:!!AF_CTYPES[k].count}; }), lost:AF_LOST, units:RX_UNITS, me:u.StaffName || ''};
}
function afMeds_(u, req){ var r = rxMeds_(req); return {ok:true, resident:r.resident, meds:r.meds.map(function(m){ return {id:m.id, name:m.name, unit:m.unit, bal:m.bal, code:m.raw.code, type:m.type}; })}; }
function afPhoto_(u, req){ return {ok:true, file:nfSaveImg_('Purchases_Images', rxId_(), 'Receipt', req.photo, 'jpg')}; }

/* ---------- 1) ซื้อยาให้คนไข้ → Purchases (คอลัมน์เดียวกับฟอร์มในแอป) ---------- */
function afPurchaseSave_(u, req){
  var qty = afNum_(req.qty, 'จำนวน'), amount = Number(req.amount);
  if (req.amount === '' || isNaN(amount) || amount < 0 || amount > 1e6) throw new Error('กรุณาใส่ราคารวม (บาท)');
  var date = afMDY_(req.date); if (!date) throw new Error('กรุณาเลือกวันที่ซื้อ');
  var receipt = String(req.receipt||''); if (receipt && !nfFileOk_(receipt, 'Purchases_Images')) throw new Error('รูปใบเสร็จไม่ถูกต้อง');
  return nfLock_(function(){
    var res = afRes_(req.residentId), m = req.medId ? afMed_(req.medId, res.ResidentID) : null, cat = req.drugCode ? afCat_()[req.drugCode] : null;
    var name = m ? (String(m.DrugName||'') + (m.Strength ? ' ' + m.Strength : '')).trim() : String(req.drugName||'').trim().slice(0,120);
    if (!name) throw new Error('กรุณาเลือกหรือพิมพ์ชื่อยา');
    var id = rxId_();
    rxAppend_('Purchases', [{PurchaseID:id, PurchaseDate:date, Branch:BRANCH, ResidentID:res.ResidentID, MedID:m ? m.MedID : '', DrugCode:m ? String(m.DrugCode||'') : cat ? cat.DrugCode : '',
      DrugName:name, Qty:qty, Unit:String(req.unit||(m && m.Unit)||'เม็ด').slice(0,20), Amount:Math.round(amount*100)/100, Receipt:receipt, BuyerName:afWho_(u, req),
      Note:String(req.note||'').trim().slice(0,200), TxnID:'', CreatedAt:now_()}]);
    return {ok:true, id:id, res:res.Name, drug:name}; }); }

/* ---------- 2) สต็อกยากลาง → CentralTxn (+ Transactions ฝั่งคนไข้เมื่อจ่ายให้ผู้รับบริการ) ---------- */
function afCentralSave_(u, req){
  var type = String(req.type||''), T = AF_CTYPES[type]; if (!T) throw new Error('กรุณาเลือกชนิดรายการ');
  var qty = afNum_(req.qty, 'จำนวน', 100000), exp = req.expiry ? afMDY_(req.expiry) : '';
  return nfLock_(function(){
    var cat = afCat_()[req.drugCode]; if (!cat) throw new Error('กรุณาเลือกยาจากสต็อกกลาง');
    var st = afCentral_()[req.drugCode], bal = st ? Number(st.Balance)||0 : 0;
    if (T.out && qty > bal && !req.force) return {ok:false, needForce:true, error:'ยอดคงเหลือในสต็อกกลางมี ' + bal + ' ' + (cat.Unit||'') + ' น้อยกว่าที่จะจ่าย (' + qty + ') ถ้ายืนยันว่าจ่ายจริง กดบันทึกอีกครั้ง'};
    var who = afWho_(u, req), now = now_(), cid = rxId_(), tid = '', res = null, m = null;
    if (T.res){ res = afRes_(req.residentId); m = afMed_(req.medId, res.ResidentID); tid = rxId_(); }
    rxAppend_('CentralTxn', [{CTxnID:cid, DateTime:now, DrugCode:cat.DrugCode, Type:type, Qty:qty, Lot:String(req.lot||'').trim().slice(0,40), ExpiryDate:exp,
      ToResidentID:res ? res.ResidentID : '', ToBranch:res ? BRANCH : '', LinkedTxnID:tid, StaffName:who, Note:String(req.note||'').trim().slice(0,200)}]);
    if (T.res){ var price = Number(cat.SellPrice)||0;
      rxAppend_('Transactions', [{TxnID:tid, DateTime:now, MedID:m.MedID, ResidentID:res.ResidentID, Branch:BRANCH, Type:AF_RES_TYPE, Qty:qty, ExpectedQty:'', Diff:'', RecountStatus:'',
        UnitPrice:price, Amount:Math.round(price*qty*100)/100, ExpiryDate:exp, Photo:'', DoseChanged:false, StaffName:who, CentralTxnID:cid, Note:String(req.note||'').trim().slice(0,200), BatchID:''}]); }
    return {ok:true, id:cid, txn:tid, drug:String(cat.DrugName||''), bal:T.count ? qty : Math.round((bal + (T.out ? -qty : qty))*100)/100, res:res ? res.Name : ''}; }); }

/* ---------- 3) แจ้งยาหาย / ทิ้ง / คืนญาติ / งดยา (ยาเหลือ) → Transactions ---------- */
function afLostSave_(u, req){
  var type = String(req.type||''); if (AF_LOST.indexOf(type) < 0) throw new Error('กรุณาเลือกชนิดรายการ');
  var qty = afNum_(req.qty, 'จำนวน'), note = String(req.note||'').trim().slice(0,200);
  if (!note && type !== 'งดยา/ไม่ได้ให้ (ยาเหลือ)') throw new Error('กรุณาใส่รายละเอียด/สาเหตุ');
  return nfLock_(function(){
    var res = afRes_(req.residentId), m = afMed_(req.medId, res.ResidentID), id = rxId_();
    rxAppend_('Transactions', [{TxnID:id, DateTime:now_(), MedID:m.MedID, ResidentID:res.ResidentID, Branch:BRANCH, Type:type, Qty:qty, ExpectedQty:0, Diff:0, RecountStatus:'',
      UnitPrice:0, Amount:0, ExpiryDate:'', Photo:'', DoseChanged:false, StaffName:afWho_(u, req), CentralTxnID:'', Note:note, BatchID:''}]);
    return {ok:true, id:id, res:res.Name, drug:(String(m.DrugName||'') + (m.Strength ? ' ' + m.Strength : '')).trim()}; }); }

/* ---------- 4) แพทย์สั่งหยุดยา (ยาเก่าได้ ไม่จำกัด 14 วันเหมือนหน้า LINE) → Medications.Active = FALSE + เอาออกจากถ้วยที่ยังไม่จัด ---------- */
function afStopMed_(u, req){
  var reason = String(req.reason||'').trim().slice(0,150); if (!reason) throw new Error('กรุณาใส่เหตุผล เช่น แพทย์สั่งหยุด');
  var out = nfLock_(function(){
    var res = afRes_(req.residentId), tm = table_('Medications'), m = tm.rows.filter(function(x){ return x.MedID === req.medId; })[0];
    if (!m || m.ResidentID !== res.ResidentID) throw new Error('ไม่พบยานี้');
    if (String(m.Active).toUpperCase() !== 'TRUE') throw new Error('ยานี้หยุดไปแล้ว');
    var stamp = afWho_(u, req) + ' ' + now_() + ': ' + reason;
    writeCells_(tm, m._row, {Active:false, StopDate:Utilities.formatDate(new Date(), TZ, 'MM/dd/yyyy'), Note:(m.Note ? m.Note + ' · ' : '') + 'หยุดยา (เว็บแอดมิน) โดย ' + stamp});
    var n = rxCupRemove_(m.MedID); SpreadsheetApp.flush();
    return {ok:true, res:res.Name, drug:(String(m.DrugName||'') + (m.Strength ? ' ' + m.Strength : '')).trim(), cupsUpdated:n}; });
  return out; }

/* ---------- 5) แก้รายการซื้อยา (ค่ายารายเดือนคำนวณจาก Purchases + จ่ายจากศูนย์ (ขาย) ทุกชั่วโมง) — แก้ได้ ไม่ลบแถว ---------- */
function afPurchaseList_(u, req){ var mon = String(req.month||''), rid = String(req.residentId||'');
  var items = table_('Purchases').rows.filter(function(r){ return r.Branch === BRANCH && r.ResidentID === rid && (!mon || wvD_(r.PurchaseDate).slice(0,7) === mon); })
    .map(function(r){ return {id:String(r.PurchaseID), date:wvD_(r.PurchaseDate), drug:r.DrugName, qty:r.Qty, unit:r.Unit, amount:r.Amount, by:r.BuyerName, note:r.Note}; });
  var M = wvMeds_(), sales = table_('Transactions').rows.filter(function(r){ return r.Branch === BRANCH && r.ResidentID === rid && r.Type === AF_RES_TYPE && (!mon || wvD_(r.DateTime).slice(0,7) === mon); })
    .map(function(r){ return {id:String(r.TxnID), date:wvD_(r.DateTime), drug:wvDrug_(M[r.MedID]) || r.MedID, qty:r.Qty, amount:r.Amount}; });
  return {ok:true, items:wvSortDesc_(items, 'date'), sales:sales}; }
function afPurchaseEdit_(u, req){
  var qty = afNum_(req.qty, 'จำนวน'), amount = Number(req.amount), date = afMDY_(req.date), why = String(req.why||'').trim().slice(0,150);
  if (req.amount === '' || isNaN(amount) || amount < 0 || amount > 1e6) throw new Error('กรุณาใส่ราคารวม (บาท)');
  if (!date) throw new Error('กรุณาเลือกวันที่ซื้อ'); if (!why) throw new Error('กรุณาใส่เหตุผลที่แก้');
  return nfLock_(function(){
    var t = table_('Purchases'), r = t.rows.filter(function(x){ return String(x.PurchaseID) === String(req.id); })[0];
    if (!r || r.Branch !== BRANCH) throw new Error('ไม่พบรายการซื้อยานี้');
    var was = 'เดิม ' + r.Qty + ' ' + (r.Unit||'') + ' ' + r.Amount + ' บาท';
    writeCells_(t, r._row, {PurchaseDate:date, Qty:qty, Amount:Math.round(amount*100)/100, Note:(r.Note ? r.Note + ' · ' : '') + 'แก้โดย ' + afWho_(u, req) + ' ' + now_() + ' (' + was + '): ' + why});
    return {ok:true}; }); }

/* ---------- 6) ทบทวนยาแล้ว → Residents.LastReviewDate (คิวทบทวนคำนวณใหม่ในรอบถัดไป) ---------- */
function afReviewDone_(u, req){
  var date = afMDY_(req.date || today_()); if (!date) throw new Error('วันที่ไม่ถูกต้อง');
  var iv = req.interval === '' || req.interval == null ? null : Number(req.interval);
  if (iv !== null && (isNaN(iv) || iv < 7 || iv > 365)) throw new Error('รอบทบทวนต้องอยู่ระหว่าง 7–365 วัน');
  return nfLock_(function(){
    var t = table_('Residents'), r = t.rows.filter(function(x){ return x.ResidentID === req.residentId; })[0];
    if (!r || r.Branch !== BRANCH) throw new Error('ไม่พบผู้รับบริการในสาขานี้');
    var set = {LastReviewDate:date}; if (iv !== null) set.ReviewIntervalDays = iv;
    writeCells_(t, r._row, set);
    var next = new Date(new Date(String(req.date || today_()) + 'T00:00:00+07:00').getTime() + (iv || Number(r.ReviewIntervalDays) || 90) * 864e5);
    return {ok:true, res:r.Name, next:Utilities.formatDate(next, TZ, 'yyyy-MM-dd')}; }); }
