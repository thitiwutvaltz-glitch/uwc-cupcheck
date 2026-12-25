/**
 * BedsideHist.gs — ประวัติเปลี่ยนแปลง Bedside + แก้รายการทีละบรรทัดบนเว็บ · 23/12/2569 (Note เลือก "ทำครบทั้ง 4 หน้า")
 * อ่าน: แท็บ Bedside_จากไลน์ (สคริปต์ LINE ของสาขาจดข้อความเดิม/ใหม่ไว้ทุกโพสต์) + แท็บ Bedside_Web (แก้บนเว็บ ไฟล์นี้สร้างเอง)
 * เขียน: ช่อง "รายการยาหัวเตียง (Bedside)" ใน Customer_Profile ช่องเดียว และแถวประวัติใน Bedside_Web · แก้ได้เฉพาะพยาบาล/แอดมิน
 * ไม่แตะสคริปต์ LINE: โพสต์แบบเดิมยังเขียนทับได้ จึงขึ้นเตือนเมื่อโพสต์ไปย้อนสิ่งที่แก้บนเว็บ (ov)
 * ติดตั้ง: เพิ่มไฟล์นี้ในโปรเจกต์ "UWC CupCheck API" และบรรทัดแรกของ naBs_ (NaBedside.gs): var rH = bh_(sub, me, req); if (rH) return rH;
 */
var BH_LINE = 'Bedside_จากไลน์', BH_WEB = 'Bedside_Web', BH_HEAD = ['ID', 'เวลา', 'ชื่อคนไข้', 'Bedside เดิม', 'Bedside ใหม่', 'ผู้แก้'];
var BH_DAYS = 31, BH_CLEAN = Date.parse('2026-12-23T13:46:00+07:00');   // ก่อนเวลานี้ ตัวอ่านโพสต์ยังแยกชื่อบางคนไม่ได้

function bh_(sub, me, req){
  if (sub === 'bshist') return bhList_(me);
  if (sub === 'bsone') return bhOne_(me, req);
  if (sub === 'editbs') return bhEdit_(me, req);
  return null;
}
var BH_EDIT_ON = true;   // 25/12/69 Note เปิดให้พยาบาล/แอดมินแก้บนเว็บ (23/12 เคยให้ดูอย่างเดียว) · ปิดกลับ = false
function bhCanEdit_(me){ return !!(BH_EDIT_ON && me.ap && /^(พยาบาล|แอดมิน)$/.test(me.ap.kind)); }   // CS และ NA ดูได้อย่างเดียว

/* ---------- เทียบข้อความ (ไม่แตะชีต ทดสอบแยกได้) ---------- */
/* แตกข้อความเป็นข้อๆ แบบเดียวกับหน้า "ให้ยา" · ตัดส่วนที่เป็นของคนถัดไปในโพสต์ · บรรทัดต่อของข้อเดิมรวมเข้าด้วยกัน */
function bhItems_(t, name){
  var out = [], MK = /^([-•●▪*]|\d{1,2}\s*[.)]\s*\D)/, stop = false;
  var ls = String(t || '').replace(/[\u200b-\u200d\u2060\ufeff]/g, '').replace(/\u00a0/g, ' ').replace(/\r/g, '').split('\n'), marked = ls.some(function(l){ return MK.test(l.trim()); });
  ls.forEach(function(line){
    line.split(/\s+(?=[-•●▪]\s*[A-Za-zก-๙(])|(?=[•●▪])|\s+(?=\d{1,2}\s*[.)]\s*[A-Za-zก-๙])/).forEach(function(x){
      var raw = x.trim(); if (!raw || stop) return;
      if (/^\d{1,2}\s*[.)]\s*(K\s*\.|K\s|Mr\.?\s|Mrs\.?\s|Ms\.?\s|Miss\s|คุณ|นาย|นาง)/i.test(raw)) { stop = true; return; }
      if (/^@/.test(raw) || /^[-*•\s]*(update\s*)?bed\s*side\s*(zone\s*\S+)?\s*[:：]?$/i.test(raw) || /^update\s*bed\s*side/i.test(raw) || /^ชั้น\s*\d\s*$/.test(raw) || /^➕\s*เพิ่ม\s*\d/.test(raw)) return;
      if (marked && !MK.test(raw) && out.length && !/[:：]$/.test(raw) && !/[:：]$/.test(out[out.length - 1]) && !/^(\*\*.+\*\*|ยา\s*PRN|PRN|(คุณ|นาย|นาง)\s*[ก-๙]{2,20}(\s+[ก-๙]{2,25})?)$/i.test(raw)) { out[out.length - 1] += ' ' + raw; return; }
      var s = raw.replace(/^\*\*|\*\*$/g, '').replace(/^[-•●▪*\s]+/, '').replace(/^\d{1,2}\s*[.)]\s*(?=\D)/, '').trim();
      if (s) out.push(s.slice(0, 500));
    });
  });
  // เศษชื่อที่หลงมากับโพสต์: นามสกุลของเจ้าตัวในบรรทัดแรก และชื่อคนถัดไปในบรรทัดสุดท้าย
  var nm = String(name || '').split(/\s+/).filter(function(w){ return w.length > 2; });
  if (out.length && nm.length){ var w0 = out[0].split(/\s+/), k = 0; while (k < w0.length && nm.indexOf(w0[k]) >= 0) k++; if (k === w0.length) out.shift(); else if (k) out[0] = w0.slice(k).join(' '); }
  if (out.length > 1 && /^(คุณ|นาย|นาง|นางสาว)\s*[ก-๙]{2,20}(\s+[ก-๙]{2,25})?$/.test(out[out.length - 1])) out.pop();
  if (out.length) out[out.length - 1] = out[out.length - 1].replace(/\s+[FMRUW]\d\.$/, '');   // ป้ายห้องของคนถัดไปที่ค้างท้ายรายการ เช่น "W1."
  return out.filter(function(x){ return !/^\(?\d{1,2}\)?$/.test(x); });
}
/* กุญแจเทียบ: ไม่สน ✅ จำนวนเม็ดที่เหลือ วันที่เต็ม เว้นวรรค · ตัวเลขขนาด เวลา ทศนิยม และเศษส่วนต้องตรงทุกตัว */
function bhKey_(s){
  return String(s).toLowerCase().replace(/[\ufe0f✅✔☑]/g, ' ').replace(/(^|\D)\d{1,2}\/\d{1,2}\/(?:20|25)?[6-7]\d(?!\d)/g, '$1 ')
    .replace(/(^|[^ดหื])\(?\s*(?:คงเหลือ|เหลือ)\s*\d+\s*(?:เม็ด|แคปซูล|ขวด|หลอด|ซอง|แผง|กล่อง|แผ่น|ห่อ)\s*\)?/g, function(m, a, i, all){ return /ลด|ให้$/.test(all.slice(Math.max(0, i - 4), i + a.length)) ? m : a + ' '; })
    .replace(/(\d)\s*[x×*]\s*(?=\d)/g, '$1x').replace(/(\d{1,2})[.:](00|30)(?!\d)/g, '$1:$2')
    .replace(/(\d)\s*[-–,]\s*(?=\d)/g, '$1|').replace(/(\d)\s+(?=\d)/g, '$1|').replace(/(\d)\.(?=\d)/g, '$1·')
    .replace(/[\s\-–*•=,.()"'“”]+/g, '');
}
function bhTok_(s){ return String(s).toLowerCase().match(/[a-z]+|[ก-๙]+|\d+(?:[.\/]\d+)?/g) || []; }
function bhGram_(s){ s = bhKey_(s); var o = {}, n = 0; for (var i = 0; i < s.length - 1; i++){ var g = s.substr(i, 2); o[g] = (o[g] || 0) + 1; n++; } return {o:o, n:n}; }
function bhSim_(a, b){ var A = bhGram_(a), B = bhGram_(b), c = 0; for (var k in A.o) if (B.o[k]) c += Math.min(A.o[k], B.o[k]); return A.n + B.n ? 2 * c / (A.n + B.n) : 0; }
function bhLev_(a, b){ var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j; for (i = 1; i <= a.length; i++){ var q = [i]; for (j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p[b.length]; }
/* คำแรกที่เป็นภาษาอังกฤษ = ชื่อยา · ชื่อยาคนละตัวต้องขึ้นเป็น "หยุด" + "เพิ่ม" ไม่ใช่ "แก้" */
function bhDrug_(s){ var m = String(s).toLowerCase().match(/[a-z]{3,}/); return m ? m[0] : ''; }
function bhPair_(a, b){
  var x = bhDrug_(a), y = bhDrug_(b);
  if (x && y && x !== y && bhLev_(x, y) > 1) return 0;
  var s = bhSim_(a, b); if (x && x === y && x.length >= 4) s += .25; return s;
}
var BH_NOTE = /^ข้อมูลจากโพสต์กลุ่มวันที่/;   // หมายเหตุที่เติมไว้ 23/12/69 หายไปเมื่อพยาบาลโพสต์ใหม่ = ไม่ใช่การหยุดยา
/* → [{k:'n'|'a'|'c'|'x', t:ข้อความ, o:ข้อความเดิม(เฉพาะ c)}] เรียงตามรายการใหม่ แล้วตามด้วยที่หยุด */
function bhDiff_(oldT, newT, name){
  var O = bhItems_(oldT, name), N = bhItems_(newT, name), uo = {}, res = [], cnt = {};
  O.forEach(function(s, i){ var k = bhKey_(s); if (k) (cnt[k] = cnt[k] || []).push(i); });
  N.forEach(function(s, i){ var k = bhKey_(s), h = cnt[k]; if (!k) { res[i] = {k:'n', t:s}; return; } if (h && h.length){ uo[h.shift()] = 1; res[i] = {k:'n', t:s}; } });
  var left = O.map(function(s, i){ return i; }).filter(function(i){ return !uo[i] && bhKey_(O[i]); }), add = N.map(function(s, i){ return i; }).filter(function(i){ return !res[i]; }), P = [];
  left.forEach(function(i){ add.forEach(function(j){ var s = bhPair_(O[i], N[j]); if (s >= .5) P.push([s, i, j]); }); });
  P.sort(function(a, b){ return b[0] - a[0]; });
  P.forEach(function(p){ if (uo[p[1]] || res[p[2]]) return; uo[p[1]] = 1; res[p[2]] = {k:'c', t:N[p[2]], o:O[p[1]]}; });
  add.forEach(function(j){ if (!res[j]) res[j] = {k:'a', t:N[j]}; });
  // แบ่งบรรทัดใหม่แต่เนื้อความเดิม: ตัวอักษรที่ต่างรวมกันแล้วเท่ากันทุกตัว = ไม่ใช่การเปลี่ยน
  var ch = res.filter(function(r){ return r.k !== 'n'; }), ox = left;
  if (ch.length && bhKey_(ch.map(function(r){ return r.t; }).join(' ')) === bhKey_(ox.map(function(i){ return O[i]; }).join(' '))) return N.map(function(s){ return {k:'n', t:s}; });
  left.forEach(function(i){ if (!uo[i] && !BH_NOTE.test(O[i])) res.push({k:'x', t:O[i]}); });
  return res;
}
function bhOnly_(d){ return d.filter(function(r){ return r.k !== 'n'; }); }
/* แก้ข้อความดิบทีละบรรทัด: ops = [{op:'chg'|'del', i:ลำดับบรรทัด, was:ข้อความเดิม, t:ข้อความใหม่} | {op:'add', t}] */
function bhApply_(text, ops){
  var ls = String(text || '').replace(/\r/g, '').split('\n'), add = [], del = {};
  ops.forEach(function(p){
    var t = String(p.t || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 400);
    if (p.op === 'add'){ if (!t) throw new Error('รายการว่าง'); add.push(/^[-•*]/.test(t) ? t : '-' + t); return; }
    var i = Number(p.i); if (!(i >= 0 && i < ls.length) || ls[i].trim() !== String(p.was || '').trim()) throw new Error('รายการเปลี่ยนไปแล้ว เปิดใหม่อีกครั้ง');
    if (p.op === 'del') del[i] = 1; else if (p.op === 'chg'){ if (!t) throw new Error('รายการว่าง'); ls[i] = t; } else throw new Error('คำสั่งไม่ถูกต้อง');
  });
  return ls.filter(function(x, i){ return !del[i]; }).concat(add).join('\n').replace(/^\n+|\n+$/g, '');
}
/* โพสต์ไลน์ (LN) ย้อนสิ่งที่เว็บแก้ไว้ไหม: ของที่เพิ่ม/แก้บนเว็บหายไป หรือของที่หยุดกลับมา */
function bhUndo_(web, lineNew){
  var N = {}; bhItems_(lineNew).forEach(function(s){ N[bhKey_(s)] = 1; });
  return bhOnly_(bhDiff_(web.o, web.n)).some(function(r){ return r.k === 'a' ? !N[bhKey_(r.t)] : r.k === 'x' ? N[bhKey_(r.t)] : N[bhKey_(r.o)] && !N[bhKey_(r.t)]; });
}

/* ---------- อ่านชีต ---------- */
function bhLineSheet_(ss){ return (BRANCH === 'Victory' ? SpreadsheetApp.openById(FAM_SHEET.Victory) : ss).getSheetByName(BH_LINE); }   // อนุสาวรีย์: แท็บนี้อยู่ในชีต LINE ลงทะเบียนญาติ
function bhAt_(d){ return Utilities.formatDate(d, 'Asia/Bangkok', 'yyyy-MM-dd HH:mm'); }   // เวลาในแท็บเป็น new Date() จริง ไม่ใช่ข้อความตามเขตของชีต
function bhWho_(){   // LINE id → ชื่อพยาบาล (ลงทะเบียนในระบบยาแล้ว)
  var m = {}; try{ tableC_('Cup_LineUsers').rows.forEach(function(r){ if (String(r.Status) === 'approved') m[String(r.LineUserId || r.UserId || r.LineUserID)] = String(r.StaffName || r.LineName || ''); }); }catch(e){} return m;
}
/* เหตุการณ์ทั้งหมดของสาขา 31 วัน เรียงเก่า→ใหม่: {at, ms, n:ชื่อ, o, nw, by, w:1 เว็บ} · same = {วัน:{ชื่อ:1}} · miss = {วัน:[ชื่อในโพสต์ที่จับคู่ไม่ได้]} */
function bhEvents_(ss, ln, wb){
  var cut = Date.now() - BH_DAYS * 86400e3, ev = [], same = {}, miss = {}, who = bhWho_();
  if (ln && ln.getLastRow() > 1) naTail_(ln, [0, 1, 2, 3, 5, 6, 7], 0, cut, 6000).forEach(function(r){
    var d = r[0] instanceof Date ? r[0] : null; if (!d || d.getTime() < cut) return;
    var at = bhAt_(d), day = at.slice(0, 10), st = String(r[7] || ''), n = String(r[3] || '').trim(), tag = String(r[2] || '').trim();
    if (/^(ไม่พบคนไข้|ชื่อซ้ำ|สะกด|ชื่อมีเลข|โซนไม่ตรง|ในโพสต์มีชื่อ)/.test(st)){ if (tag && tag !== '(ต้นฉบับ)') (miss[day] = miss[day] || {})[tag.slice(0, 40)] = 1; return; }
    if (!n) return;
    if (/^เหมือนเดิม/.test(st)){ (same[day] = same[day] || {})[n] = 1; return; }
    if (/^อัปเดต/.test(st)) ev.push({at:at, ms:d.getTime(), n:n, o:String(r[5] || ''), nw:String(r[6] || ''), by:who[String(r[1])] || ''});
  });
  if (wb && wb.getLastRow() > 1) naTail_(wb, [0, 1, 2, 3, 4, 5], 1, cut, 3000).forEach(function(r){
    var d = r[1] instanceof Date ? r[1] : null; if (!d || d.getTime() < cut) return;
    ev.push({at:bhAt_(d), ms:d.getTime(), n:String(r[2]).trim(), o:String(r[3] || ''), nw:String(r[4] || ''), by:String(r[5] || ''), w:1});
  });
  ev.sort(function(a, b){ return a.ms - b.ms; });
  return {ev:ev, same:same, miss:miss};
}
function bhList_(me){
  var t0 = Date.now(), ss = dvSS_(), ln = bhLineSheet_(ss), wb = ss.getSheetByName(BH_WEB);
  var k = 'bshl2:' + BRANCH + ':' + (ln ? ln.getLastRow() : 0) + ':' + (wb ? wb.getLastRow() : 0) + ':' + today_(), hit = dvCGet_(k);
  if (!hit){
    var E = bhEvents_(ss, ln, wb), lastWeb = {}, out = [];
    E.ev.forEach(function(e){
      var c = bhOnly_(bhDiff_(e.o, e.nw, e.n)), ov = 0, nk = dvKey_(e.n);
      if (e.w) lastWeb[nk] = {o:lastWeb[nk] ? lastWeb[nk].o : e.o, n:e.nw}; else if (lastWeb[nk]){ if (bhUndo_(lastWeb[nk], e.nw)) ov = 1; delete lastWeb[nk]; }
      if (!c.length){ var d = e.at.slice(0, 10); (E.same[d] = E.same[d] || {})[e.n] = 1; return; }
      out.push({at:e.at, n:e.n, by:e.by, w:e.w || 0, old:!e.w && e.ms < BH_CLEAN ? 1 : 0, ov:ov, c:c.slice(0, 40)});
    });
    var sm = {}, ms = {}; Object.keys(E.same).forEach(function(d){ sm[d] = Object.keys(E.same[d]); }); Object.keys(E.miss).forEach(function(d){ ms[d] = Object.keys(E.miss[d]).slice(0, 20); });
    hit = {ev:out.reverse(), same:sm, miss:ms}; dvCPut_(k, hit);
  }
  return {ok:true, ev:hit.ev, same:hit.same, miss:hit.miss, edit:bhCanEdit_(me), at:bhAt_(new Date()), ms:Date.now() - t0};
}
/* ช่อง Bedside ของคนนี้ (เฉพาะแถว Active แถวเดียว) */
function bhCell_(ss, name){
  var sh = ss.getSheetByName('Customer_Profile'), h = dvHead_(sh), iN = dvIdx_(h, ['ชื่อคนไข้']), iA = dvIdx_(h, ['Active/Not']), iB = h.indexOf('รายการยาหัวเตียง (Bedside)');
  if (iB < 0) for (var k = 0; k < h.length; k++) if (/Bedside/i.test(h[k])) { iB = k; break; }
  if (iN < 0 || iA < 0 || iB < 0) throw new Error('หาช่อง Bedside ไม่เจอ');
  var lo = Math.min(iN, iA), v = sh.getRange(2, lo + 1, Math.max(1, sh.getLastRow() - 1), Math.max(iN, iA) - lo + 1).getValues(), nk = String(name).replace(/\s+/g, ''), rows = [];
  v.forEach(function(r, i){ if (String(r[iA - lo]).trim() === 'Active' && String(r[iN - lo]).replace(/\s+/g, '') === nk) rows.push(i + 2); });
  if (rows.length !== 1) throw new Error(rows.length ? 'ชื่อนี้มีมากกว่า 1 แถวในทะเบียนสาขา แก้บนเว็บไม่ได้' : 'ไม่พบคนไข้ที่ยังอยู่ชื่อนี้');
  var c = sh.getRange(rows[0], iB + 1); return {c:c, t:String(c.getValue() || ''), name:String(v[rows[0] - 2][iN - lo]).trim()};
}
function bhOne_(me, req){
  var name = String(req.name || '').trim(); if (!name) throw new Error('เลือกผู้รับบริการก่อน');
  var ss = dvSS_(), cell = null, err = ''; try{ cell = bhCell_(ss, name); }catch(e){ err = e.message; }
  var nk = dvKey_(name), E = bhEvents_(ss, bhLineSheet_(ss), ss.getSheetByName(BH_WEB)).ev.filter(function(e){ return dvKey_(e.n) === nk; }), out = [];
  E.forEach(function(e){ var d = bhDiff_(e.o, e.nw, name); if (bhOnly_(d).length) out.push({at:e.at, by:e.by, w:e.w || 0, old:!e.w && e.ms < BH_CLEAN ? 1 : 0, d:d}); });
  // แก้ตรงในแอป/ชีตหลังครั้งล่าสุด: ต้องเห็นด้วย ไม่งั้นรายการบนจอไม่ตรงกับของจริง
  var last = E[E.length - 1];
  if (cell && last){ var d2 = bhDiff_(last.nw, cell.t, name); if (bhOnly_(d2).length) out.push({at:'', by:'', s:1, d:d2}); }
  return {ok:true, name:name, text:cell ? cell.t : '', now:cell ? bhItems_(cell.t, name) : [], ev:out.reverse().slice(0, 15), edit:!!cell && bhCanEdit_(me), err:err};
}
function bhEdit_(me, req){
  if (!bhCanEdit_(me)) throw new Error(BH_EDIT_ON ? 'แก้รายการ Bedside ได้เฉพาะพยาบาล' : 'ยังไม่เปิดให้แก้บนเว็บ ใช้โพสต์ในไลน์ตามเดิม');
  var name = String(req.name || '').trim(), ops = (req.ops || []).slice(0, 40), id = naId_(req); if (!name || !ops.length) throw new Error('ไม่มีอะไรให้บันทึก');
  if (ops.some(function(p){ return /[\u1000-\u109F]/.test(String(p.t || '')); })) throw new Error('กรุณาพิมพ์ภาษาไทยหรืออังกฤษ');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    var ss = dvSS_(), wb = ss.getSheetByName(BH_WEB);
    if (!wb) wb = ss.insertSheet(BH_WEB, ss.getNumSheets());
    if (!wb.getLastRow()){ wb.appendRow(BH_HEAD); wb.setFrozenRows(1); }   // 25/12/69 สร้างแท็บครั้งแรกเคยล้มกลางทาง เหลือแท็บว่างไม่มีหัวตาราง
    var last = wb.getLastRow(); if (last > 1 && wb.getRange(Math.max(2, last - 60), 1, Math.min(last - 1, 61), 1).getValues().some(function(r){ return String(r[0]) === id; })) return {ok:true, dup:1};
    var cell = bhCell_(ss, name), old = cell.t;
    if (String(req.base == null ? '' : req.base).replace(/\r/g, '').trim() !== old.replace(/\r/g, '').trim()) throw new Error('มีคนแก้รายการนี้ไปก่อนแล้ว เปิดใหม่แล้วแก้อีกครั้ง');
    var nw = bhApply_(old, ops); if (nw === old) throw new Error('ไม่มีอะไรเปลี่ยน');
    // จดประวัติก่อน แล้วค่อยเขียนช่องจริง: ถ้าเขียนช่องไม่สำเร็จ ลบแถวประวัติออก
    wb.appendRow([id, new Date(), cell.name, bhSafe_(old), bhSafe_(nw), naWho_(me)]);
    try{ cell.c.setValue(bhSafe_(nw)); SpreadsheetApp.flush(); }catch(e){ wb.deleteRow(wb.getLastRow()); throw e; }
  } finally { lock.releaseLock(); }
  return {ok:true, text:nw};
}
function bhSafe_(s){ return /^[=+\-@]/.test(s) ? "'" + s : s; }   // ข้อความขึ้นต้นด้วย - = + ชีตจะตีเป็นสูตร
