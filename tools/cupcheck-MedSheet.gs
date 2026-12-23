/**
 * MedSheet.gs — พิมพ์ "Medication Sheet" (ใบรายการยา: รายการยาและวิธีใช้ · เวลา · start/stop) จากหน้าเว็บ /med/ (13/12/2569)
 * แทนการเขียนใบรายการยาด้วยมือซ้ำหลังลงแอป · อ่านอย่างเดียว ไม่เขียนชีตใด ๆ
 *   ยา: Medications (ยาที่ใช้อยู่ + ยาที่หยุดภายใน stopDays วัน พร้อมวันหยุด)
 *   เวลา: เวลาจริงจากแถว MAR ที่ระบบสร้างไว้ (ล่าสุด) → ถ้าไม่มี อ่านจากข้อความความถี่ เช่น "(6-12-18 น.)" → ถ้าไม่มี ใช้ชื่อมื้อ
 *   ผู้รับบริการ: Residents + Intake (อายุ, แพ้ยา)
 * ติดตั้ง: เพิ่มไฟล์นี้ในโปรเจกต์ "UWC CupCheck API" แล้วเพิ่มบรรทัดนี้ใน doPost (ส่วนที่ล็อกอิน LINE แล้ว ใกล้ ๆ บรรทัด nurseForm):
 *   if (a === 'medSheet') return json_(medSheet_(u, req));   // req = {residentId, stopDays?}
 */
function medSheet_(u, req){
  if (req.probe) return msProbe_();
  var T0 = Date.now(), T = {}, lap = function(k){ var n = Date.now(); T[k] = n - T0; T0 = n; };   // เวลาแต่ละช่วง (ms) ส่งกลับใน t
  var res = tableC_('Residents').rows.filter(function(r){ return r.ResidentID === req.residentId; })[0];
  if (!res || res.Branch !== BRANCH) throw new Error('ไม่พบผู้รับบริการในสาขานี้');
  var rid = res.ResidentID, today = today_(), stopDays = Math.max(0, Math.min(365, Number(req.stopDays) || 30));
  var cut = msAddDay_(today, -stopDays); lap('res');

  var meds = tableC_('Medications').rows.filter(function(m){
    if (m.ResidentID !== rid) return false;
    if (nfTF_(m.Active)) return true;
    var sp = msDay_(m.StopDate); return sp && sp >= cut;
  });

  // เวลาจริงจาก MAR: วันล่าสุดที่มีแถวของยานั้น (ไม่เกินพรุ่งนี้)
  lap('meds');
  var want = {}; meds.forEach(function(m){ want[m.MedID] = 1; });
  var lastDay = {}, times = {}, hi = msAddDay_(today, 1);
  msMar_(want).forEach(function(r){
    if (!want[r.MedID] || nfTF_(r.IsPRN)) return;
    var d = msDay_(r.DoseDate); if (!d || d > hi) return;
    if (!lastDay[r.MedID] || d > lastDay[r.MedID]){ lastDay[r.MedID] = d; times[r.MedID] = {}; }
    if (d === lastDay[r.MedID]) times[r.MedID][msHM_(r.SlotTime)] = Number(r.Qty) || 0;
  });

  lap('mar');
  var R = [['Morning','เช้า'],['Noon','กลางวัน'],['Evening','เย็น'],['Bedtime','ก่อนนอน']];
  var out = meds.map(function(m){
    var prn = String(m.Type || '') === 'PRN', unit = String(m.Unit || 'เม็ด'), freq = String(m.Frequency || '');
    var t = times[m.MedID] ? Object.keys(times[m.MedID]).filter(String).sort() : [];
    var legacy = R.filter(function(x){ return Number(m[x[0]]) > 0; });
    var how;
    if (legacy.length){
      var qs = legacy.map(function(x){ return Number(m[x[0]]); }), same = qs.every(function(q){ return q === qs[0]; });
      how = same ? msQ_(qs[0]) + ' ' + unit + ' ' + legacy.map(function(x){ return x[1]; }).join('-') : legacy.map(function(x){ return x[1] + ' ' + msQ_(Number(m[x[0]])); }).join(', ') + ' ' + unit;
      if (!t.length) t = legacy.map(function(x){ return x[1]; });
    } else if (freq){
      var code = freq.split('—')[0].trim(), th = (freq.split('—')[1] || '').replace(/\(.*?\)/g, '').trim();
      how = msQ_(Number(m.DoseQty) || 1) + ' ' + unit + ' ' + code + (th ? ' (' + th + ')' : '');
      if (!t.length){ var mm = freq.match(/\(([\d\s\-–,.:]+)\s*น\.?\)/); if (mm) t = mm[1].split(/[-–,]/).map(function(s){ return s.trim(); }).filter(String); }
    } else how = prn ? 'เมื่อมีอาการ' : '';
    if (m.MealTiming && how.indexOf(String(m.MealTiming)) < 0) how += ' · ' + m.MealTiming;
    how += rxSchedTxt_(m).replace(/^ · /, how ? ' · ' : '');   // 15/12/69 วันที่ให้ยา / PRN เว้นห่าง-สูงสุดต่อวัน
    if (m.Instruction) how += ' · ' + m.Instruction;
    var tShow = prn ? 'PRN' : t.map(function(x){ return /^\d{2}:00$/.test(x) ? String(Number(x.slice(0,2))) : /^\d{2}:\d{2}$/.test(x) ? Number(x.slice(0,2)) + '.' + x.slice(3) : x; }).join(', ');
    return {id: m.MedID, drug: String(m.DrugName || '').trim(), strength: String(m.Strength || '').trim(), how: how.trim(), time: tShow, prn: prn,
      storage: String(m.Storage || ''), start: msDay_(m.StartDate), stop: nfTF_(m.Active) ? '' : msDay_(m.StopDate), first: t.length ? t[0] : '99'};
  });
  out.sort(function(a, b){ return (a.prn - b.prn) || (!!a.stop - !!b.stop) || (a.first < b.first ? -1 : a.first > b.first ? 1 : 0) || a.drug.localeCompare(b.drug); });

  var ik = {}; try{ ik = table_('Intake').rows.filter(function(r){ return r.ResidentID === rid; }).pop() || {}; }catch(e){}
  lap('intake'); T.cols = MS_T;
  return {ok: true, t: T, today: today, branch: BRANCH, branchTh: BRANCHES[BRANCH].th, stopDays: stopDays,
    resident: {id: rid, uwc: String(res.UWC_ID || ''), name: String(res.Name || ''), room: String(res.Room || ''), age: String(ik['อายุ'] || ''),
      allergy: String(ik['ยาที่แพ้'] || '').trim(), noAllergy: nfTF_(ik['ไม่มีประวัติแพ้ยา'])},
    meds: out, printedBy: u && u.StaffName || '', printedAt: Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm')};
}
/* 23/12/69 ใบ MedSheet ช้า 6-14 วิ เพราะอ่านตาราง MAR ทั้งตาราง (5.5 หมื่นแถว × 26 คอลัมน์) → อ่านเฉพาะ 5 คอลัมน์ที่ใช้ และสร้างแถวเฉพาะยาของคนนี้
   ผลเหมือน table_('MAR') ที่กรอง want แล้วทุกค่า · คอลัมน์ที่อยู่ติดกันอ่านรวมเป็นครั้งเดียว */
var MS_T = [];
function msProbe_(){
  var o = [], tm = function(k, f){ var t = Date.now(), r = f(); o.push(k + ':' + (Date.now() - t)); return r; };
  var S = tm('open', function(){ return ss_(); }), m = tm('sheet', function(){ return S.getSheetByName('MAR'); }), last = tm('last', function(){ return m.getLastRow(); });
  tm('lastcol', function(){ return m.getLastColumn(); });
  tm('E', function(){ return m.getRange(2, 5, last - 1, 1).getValues(); });
  tm('B', function(){ return m.getRange(2, 2, last - 1, 1).getValues(); });
  tm('C', function(){ return m.getRange(2, 3, last - 1, 1).getValues(); });
  tm('HI', function(){ return m.getRange(2, 8, last - 1, 2).getValues(); });
  tm('A', function(){ return m.getRange(2, 1, last - 1, 1).getValues(); });
  tm('tail4000', function(){ return m.getRange(last - 3999, 2, 4000, 8).getValues(); });
  tm('tail8000', function(){ return m.getRange(last - 7999, 2, 8000, 8).getValues(); });
  tm('Residents', function(){ return table_('Residents'); }); tm('Medications', function(){ return table_('Medications'); }); tm('Intake', function(){ return table_('Intake'); });
  tm('ResC', function(){ return tableC_('Residents'); }); tm('MedC', function(){ return tableC_('Medications'); }); tm('MedC2', function(){ return tableC_('Medications'); });
  return {ok: true, o: o.join(' ')};
}
function msMar_(want){
  var t1 = Date.now();
  if (!Object.keys(want).length) return [];
  var need = ['DoseDate', 'SlotTime', 'MedID', 'Qty', 'IsPRN'], sh = ss_().getSheetByName('MAR'), last = sh.getLastRow(); if (last < 2) return [];
  var h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String), at = {};
  MS_T.push('head:' + (Date.now() - t1));
  need.forEach(function(k){ var i = h.lastIndexOf(k); if (i < 0) throw new Error('ไม่พบคอลัมน์ ' + k); at[k] = i + 1; });
  var cols = need.map(function(k){ return at[k]; }).sort(function(a, b){ return a - b; }), blocks = [];
  cols.forEach(function(c){ var b = blocks[blocks.length - 1]; if (b && c - b.to <= 2) b.to = c; else blocks.push({from: c, to: c}); });
  blocks.forEach(function(b){ var t0 = Date.now(); b.v = sh.getRange(2, b.from, last - 1, b.to - b.from + 1).getValues(); MS_T.push(b.from + '-' + b.to + ':' + (Date.now() - t0)); });
  var get = {}; need.forEach(function(k){ var b = blocks.filter(function(x){ return at[k] >= x.from && at[k] <= x.to; })[0], j = at[k] - b.from; get[k] = function(i){ return b.v[i][j]; }; });
  var out = []; for (var i = 0; i < last - 1; i++){ if (!want[get.MedID(i)]) continue; var o = {}; need.forEach(function(k){ o[k] = get[k](i); }); out.push(o); }
  return out;
}
function msQ_(n){ return {0.25:'¼', 0.5:'½', 0.75:'¾', 1.5:'1½', 2.5:'2½'}[n] || String(n); }
function msPad_(n){ return ('0' + n).slice(-2); }
function msDay_(v){
  if (v === '' || v == null) return '';
  if (v instanceof Date) return isNaN(v) ? '' : Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  var s = String(v).trim(), m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return m[3] + '-' + msPad_(m[1]) + '-' + msPad_(m[2]);
  if (/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(s)){ var z = new Date(s); if (!isNaN(z)) return Utilities.formatDate(z, TZ, 'yyyy-MM-dd'); }   // 23/12/69 ค่าจากแคช tableC_ เป็นเวลา UTC (…T17:00:00.000Z = วันถัดไปของไทย) เดิมตัด 10 ตัวหน้า วันเร็วไป 1 วัน
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[1] + '-' + m[2] + '-' + m[3] : '';
}
function msHM_(v){ if (v instanceof Date) return msPad_(v.getHours()) + ':' + msPad_(v.getMinutes()); var m = String(v || '').match(/(\d{1,2}):(\d{2})/); return m ? msPad_(m[1]) + ':' + m[2] : ''; }   // ช่องเวลาอย่างเดียว (ปี 1899) ใช้ formatDate แล้วนาทีเพี้ยน
function msAddDay_(ymd, n){ var d = new Date(Number(ymd.slice(0,4)), Number(ymd.slice(5,7)) - 1, Number(ymd.slice(8,10)) + n); return d.getFullYear() + '-' + msPad_(d.getMonth() + 1) + '-' + msPad_(d.getDate()); }

