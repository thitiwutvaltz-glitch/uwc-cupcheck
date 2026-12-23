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
  var res = tableC_('Residents').rows.filter(function(r){ return r.ResidentID === req.residentId; })[0];
  if (!res || res.Branch !== BRANCH) throw new Error('ไม่พบผู้รับบริการในสาขานี้');
  var rid = res.ResidentID, today = today_(), stopDays = Math.max(0, Math.min(365, Number(req.stopDays) || 30));
  var cut = msAddDay_(today, -stopDays);

  var meds = tableC_('Medications').rows.filter(function(m){
    if (m.ResidentID !== rid) return false;
    if (nfTF_(m.Active)) return true;
    var sp = msDay_(m.StopDate); return sp && sp >= cut;
  });

  // เวลาจริงจาก MAR: วันล่าสุดที่มีแถวของยานั้น (ไม่เกินพรุ่งนี้)
  var times = msTimes_(meds.filter(function(m){ return String(m.Type || '') !== 'PRN'; }).map(function(m){ return m.MedID; }), msAddDay_(today, 1))   /* PRN ไม่มีเวลาบนใบ ไม่ต้องหา */;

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
  return {ok: true, today: today, branch: BRANCH, branchTh: BRANCHES[BRANCH].th, stopDays: stopDays,
    resident: {id: rid, uwc: String(res.UWC_ID || ''), name: String(res.Name || ''), room: String(res.Room || ''), age: String(ik['อายุ'] || ''),
      allergy: String(ik['ยาที่แพ้'] || '').trim(), noAllergy: nfTF_(ik['ไม่มีประวัติแพ้ยา'])},
    meds: out, printedBy: u && u.StaffName || '', printedAt: Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm')};
}
/* 23/12/69 ใบ MedSheet ช้า 6-14 วิ: อ่านตาราง MAR ทั้งตาราง (5.5 หมื่นแถว) กินเวลา 5-6 วิ
   MAR ต่อท้ายทุกวันเรียงตามวันที่ → อ่านจากท้ายทีละ MS_CHUNK แถว (ก้อนละราว 0.5 วิ) หยุดเมื่อได้วันล่าสุดของยาครบทุกตัว
   ยาที่ไม่มีแถวในก้อนท้าย (หยุดแล้ว/หัวเตียง) หาแถวสุดท้ายจากดัชนี msIndex_ แล้วอ่านเฉพาะก้อนนั้น และจำผลไว้ 6 ชม. · ก้อนท้ายอ่านสดเสมอ ยาที่กลับมามีแถวใหม่จึงใช้ค่าใหม่ทันที
   คืน {MedID: {'HH:mm': จำนวน}} ของวันล่าสุดที่มีแถว (ไม่เกิน hi ไม่นับแถว PRN) */
var MS_CHUNK = 8000;
function msTimes_(ids, hi){
  var out = {}; if (!ids.length) return out;
  var c = CacheService.getScriptCache(), sh = ss_().getSheetByName('MAR'), last = sh.getLastRow(), lc = sh.getLastColumn();
  var hk = 'th:MAR:' + lc, hv = c.get(hk), h = hv ? JSON.parse(hv) : null;
  if (!h || h.length !== lc){ h = sh.getRange(1, 1, 1, lc).getValues()[0].map(String); try{ c.put(hk, JSON.stringify(h), 21600); }catch(e){} }
  var at = {}; ['DoseDate', 'SlotTime', 'MedID', 'Qty', 'IsPRN'].forEach(function(k){ at[k] = h.lastIndexOf(k); if (at[k] < 0) throw new Error('ไม่พบคอลัมน์ ' + k); });
  var pos = Object.keys(at).map(function(k){ return at[k]; }), lo = Math.min.apply(null, pos), n = Math.max.apply(null, pos) - lo + 1;
  Object.keys(at).forEach(function(k){ at[k] -= lo; });
  var open = {}, day = {}; ids.forEach(function(id){ open[id] = last; });   // open[id] = แถวล่างสุดที่ยังต้องอ่านของยานั้น
  var scan = function(end){   // อ่านหนึ่งก้อนที่จบที่แถว end แล้วปิดยาที่ได้ครบ
    var start = Math.max(2, end - MS_CHUNK + 1), v = sh.getRange(start, lo + 1, end - start + 1, n).getValues();
    for (var i = v.length - 1; i >= 0; i--){
      var r = v[i], id = r[at.MedID]; if (!open[id] || nfTF_(r[at.IsPRN])) continue;
      var d = msDay_(r[at.DoseDate]); if (!d || d > hi) continue;
      if (!day[id] || d > day[id]){ day[id] = d; out[id] = {}; }
      if (d === day[id]){ var tm = msHM_(r[at.SlotTime]); if (!(tm in out[id])) out[id][tm] = Number(r[at.Qty]) || 0; }
    }
    var top = msDay_(v[0][at.DoseDate]);
    Object.keys(open).forEach(function(id){
      if (open[id] < start) return;
      if (start <= 2 || (day[id] && top && top < day[id])) delete open[id];   // ก้อนนี้เริ่มก่อนวันล่าสุดของยาแล้ว = ได้แถวของวันนั้นครบ
      else open[id] = start - 1;
    });
    return start;
  };
  var from = last >= 2 ? scan(last) : 2, old = Object.keys(open).filter(function(id){ return !day[id]; });
  if (old.length){
    var kept = c.getAll(old.map(function(id){ return 'ms2:' + id; })) || {};
    old = old.filter(function(id){ var k = kept['ms2:' + id]; if (k == null) return true; var o = JSON.parse(k); if (o) out[id] = o; delete open[id]; return false; });
  }
  if (old.length){ var ix = msIndex_(sh, lo + 1 + at.MedID, from - 1); old.forEach(function(id){ if (ix[id]) open[id] = Math.min(open[id], ix[id]); else delete open[id]; }); }
  while (Object.keys(open).length) scan(Math.max.apply(null, Object.keys(open).map(function(id){ return open[id]; })));
  var put = {}; old.forEach(function(id){ put['ms2:' + id] = JSON.stringify(out[id] || null); });
  if (old.length) try{ c.putAll(put, 21600); }catch(e){}
  return out;
}
/* แถวสุดท้ายของยาแต่ละตัวใน MAR ตั้งแต่แถว 2 ถึงอย่างน้อย upto (อ่านคอลัมน์ MedID คอลัมน์เดียว ราว 1.5 วิ แล้วจำ 6 ชม.)
   MAR ต่อท้ายอย่างเดียว · ถ้ามีการลบแถวเก่า แถวจริงจะอยู่สูงกว่าที่จำไว้เสมอ ซึ่ง scan ไล่ขึ้นไปเจอเอง */
function msIndex_(sh, col, upto){
  if (upto < 2) return {};
  var c = CacheService.getScriptCache(), hit = c.get('msix');
  if (hit) try{ var o = JSON.parse(Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(hit), 'application/x-gzip')).getDataAsString()); if (o.to >= upto) return o.ix; }catch(e){}
  var to = sh.getLastRow(), v = sh.getRange(2, col, to - 1, 1).getValues(), ix = {}; for (var i = 0; i < v.length; i++) if (v[i][0] !== '') ix[v[i][0]] = i + 2;
  try{ c.put('msix', Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(JSON.stringify({to: to, ix: ix}), 'application/json')).getBytes()), 21600); }catch(e){}
  return ix;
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

