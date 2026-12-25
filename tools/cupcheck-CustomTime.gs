/**
 * CustomTime.gs — 🕐 กำหนดเวลาเอง (เพิ่ม/เปลี่ยนยา ใน uwellcareplus.com/med/) + ยอดยาตอนเพิ่มยาตัวเดิม (เพิ่ม 25/12/2569)
 * ใช้ของที่ระบบยามีอยู่แล้ว: Medications.ScheduleType = กำหนดเอง, Frequency ว่าง, เวลาอยู่ในตาราง DoseSchedule → ถ้วย, MAR, ตัดยอด อ่านเองทั้งหมด
 * รอบถ้วยคิดจากเวลา: ก่อน 10 น. เช้า · ก่อน 14 น. กลางวัน · ก่อน 19 น. เย็น · หลังจากนั้น ก่อนนอน
 * ถ้วยหนึ่งใบรับยารหัสเดียวกันได้แถวเดียว → หลายเวลาในรอบเดียวกัน แยกเป็นหลายแถวยา ผูกกันด้วย "ชุดเวลา:<รหัสแถวแรก>" ใน Note
 */
var CT_TYPE = 'กำหนดเอง', CT_MEAL = ['หลังอาหาร','ก่อนอาหาร','ไม่เกี่ยวกับอาหาร'];
function ctIs_(m){ return String(m.ScheduleType||'') === CT_TYPE && !m.Frequency; }
function ctRound_(t){ var h = Number(String(t).slice(0,2)); return h < 10 ? 'เช้า' : h < 14 ? 'กลางวัน' : h < 19 ? 'เย็น' : 'ก่อนนอน'; }
/* req.times [{t:'HH:mm', q}] → ตรวจแล้วเรียงตามเวลา · null = ไม่ได้กำหนดเวลาเอง */
function ctReq_(req, type){
  if (!req.times || !req.times.length) return null;
  if (type === 'PRN') throw new Error('ยา PRN กำหนดเวลาไม่ได้');
  if (req.times.length > 12) throw new Error('ใส่ได้ไม่เกิน 12 เวลาต่อวัน');
  var seen = {}, out = req.times.map(function(x){ var t = String(x.t||''), q = Number(x.q);
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(t)) throw new Error('เวลาไม่ถูกต้อง');
    if (seen[t]) throw new Error('เวลา ' + t + ' ซ้ำกัน'); seen[t] = 1;
    if (!(q > 0 && q <= 100) || Math.round(q*4)/4 !== q) throw new Error('จำนวนของเวลา ' + t + ' ไม่ถูกต้อง');
    return {t:t, q:q}; });
  return out.sort(function(a,b){ return a.t < b.t ? -1 : 1; }); }
function ctMeal_(req){ return CT_MEAL.indexOf(req.mealTiming) >= 0 ? req.mealTiming : 'หลังอาหาร'; }
/* แบ่งเวลาเป็นชุด: ชุดละไม่เกิน 1 เวลาต่อรอบ · ยาหัวเตียงไม่เข้าถ้วยและไม่รวมยอด จึงไม่แบ่ง */
function ctSplit_(times, storage){
  if (storage === 'หัวเตียง') return [times];
  var n = {}, out = []; times.forEach(function(x){ var r = ctRound_(x.t), i = n[r] || 0; n[r] = i + 1; (out[i] = out[i] || []).push(x); });
  return out; }
function ctAll_(){ var o = {}; tableC_('DoseSchedule').rows.forEach(function(r){ var t = msHM_(r.Time); if (r.MedID && t) (o[r.MedID] = o[r.MedID] || []).push({t:t, q:Number(r.Qty)||0}); });
  Object.keys(o).forEach(function(k){ o[k].sort(function(a,b){ return a.t < b.t ? -1 : 1; }); }); return o; }
function ctMap_(meds){ return meds.some(ctIs_) ? ctAll_() : {}; }
function ctTxt_(times, unit, meal){ return times.length ? '🕐 ' + times.map(function(x){ return x.t + ' น. ' + msQ_(x.q); }).join(' · ') + ' ' + unit + (meal ? ' · ' + meal : '') : ''; }
function ctSet_(m){ return (String(m.Note||'').match(/ชุดเวลา:([A-Za-z0-9]+)/)||[])[1] || ''; }
/* ทุกแถวของยาชุดเดียวกัน (รวมตัวเอง) ที่ Active ตรงกัน */
function ctGroup_(rows, m){ var s = ctSet_(m), a = String(m.Active).toUpperCase(); if (!s) return [m];
  return rows.filter(function(x){ return x.MedID === m.MedID || (x.ResidentID === m.ResidentID && ctSet_(x) === s && String(x.Active).toUpperCase() === a); }); }
function ctGroupTimes_(rows, m, map){ var out = []; ctGroup_(rows, m).forEach(function(x){ out = out.concat(map[x.MedID] || []); }); return out.sort(function(a,b){ return a.t < b.t ? -1 : 1; }); }
/* แถวยา base → แถวจริงตามชุดเวลา + แถว DoseSchedule · แถวแรกใช้ MedID ของ base */
function ctRows_(base, times, meal){
  var parts = ctSplit_(times, base.Storage), meds = [], sch = [];
  parts.forEach(function(p, i){ var m = {}; Object.keys(base).forEach(function(k){ m[k] = base[k]; });
    m.MedID = i ? 'M' + rxId_().slice(0,7) : base.MedID; m.ScheduleType = CT_TYPE; m.Frequency = ''; m.FreqTime = ''; m.DoseQty = ''; m.MealTiming = meal;
    if (i){ m.InitQty = ''; m.InitExpiry = ''; m.InitPhoto = ''; }
    if (parts.length > 1) m.Note = m.Note + ' · ชุดเวลา:' + base.MedID;
    meds.push(m);
    p.forEach(function(x){ sch.push({SchedID:'S' + rxId_().slice(0,7), MedID:m.MedID, Days:'ทุกวัน', EveryNDays:'', Time:"'" + x.t, Qty:x.q, StartDate:'', EndDate:''}); }); });
  return {meds:meds, sch:sch}; }
/* ป้ายเวลาในถ้วย: 🕐 15:00 ต่อท้ายชื่อยา ให้รู้ว่าไม่ได้ให้พร้อมมื้อ */
function ctCupLabel_(){ var map = null, on = {}; try{ tableC_('Medications').rows.forEach(function(m){ if (ctIs_(m)) on[m.MedID] = 1; }); }catch(e){}
  return function(medId, round){ if (!on[medId]) return ''; try{ map = map || ctAll_(); }catch(e){ return ''; }
    var t = (map[medId]||[]).filter(function(x){ return ctRound_(x.t) === round; }).map(function(x){ return x.t; }); return t.length ? ' 🕐 ' + t.join(', ') + ' น.' : ''; }; }
/* ยาตัวเดียวกัน (ชื่อ+ความแรง) ที่ใช้อยู่และรวมยอดกัน */
function ctPool_(rows, m){ var k = ncKey_(m); return rows.filter(function(x){ return x.ResidentID === m.ResidentID && String(x.Active).toUpperCase() === 'TRUE' && x.Storage !== 'หัวเตียง' && ncKey_(x) === k; }); }
/* ยอดรวมของกลุ่มตอนนี้ · ยาที่เพิ่งเพิ่มยังไม่เข้ารอบคำนวณ (~15 นาที) → คิดจากรายการนับ/รับ/ออกเอง · null = ไม่เคยมียอดเลย */
function ctBal_(g, rid){
  if (!g.length) return null;
  var tx = table_('Transactions').rows.filter(function(r){ return r.ResidentID === rid; }), b = ncBal_(g, ncStock_(table_('calc_Stock')), tx); if (b) return b.bal;
  var ids = {}, last = 0, x = 0, any = false; g.forEach(function(m){ ids[m.MedID] = 1; });
  var T = tx.filter(function(r){ return ids[r.MedID]; }).map(function(r){ return {t:rxTs_(r.DateTime) || 0, y:r.Type, q:Number(r.Qty) || 0}; });
  T.forEach(function(r){ if (r.y === 'นับยืนยัน' && r.t >= last){ last = r.t; x = r.q; any = true; } });
  T.forEach(function(r){ if (r.t <= last) return; if (NF_IN.indexOf(r.y) >= 0){ x += r.q; any = true; } else if (NF_OUT.indexOf(r.y) >= 0){ x -= r.q; any = true; } });
  return any ? ncR_(x) : null; }
/* นับยืนยัน = ยอดตั้งต้นใหม่ของทั้งกลุ่ม · แถวปรับยอด 0 นำหน้า เพราะระบบยาเริ่มตัดยอดเมื่อเคยมีรายการรับเข้า/ปรับยอดแล้วเท่านั้น */
function ctCount_(medId, rid, who, now, q, was, note){
  var r = function(type, qty, exp, diff){ return {TxnID:rxId_(), DateTime:now, MedID:medId, ResidentID:rid, Branch:BRANCH, Type:type, Qty:qty, ExpectedQty:exp, Diff:diff, RecountStatus:diff ? NC_DONE : '',
    UnitPrice:0, Amount:0, ExpiryDate:'', Photo:'', DoseChanged:false, StaffName:who, CentralTxnID:'', Note:note, BatchID:''}; };
  return [r('ปรับยอด', 0, 0, 0), r('นับยืนยัน', q, was === null ? '' : was, was === null ? '' : ncR_(q - was))]; }
