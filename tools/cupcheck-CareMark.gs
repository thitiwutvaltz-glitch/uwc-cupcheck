/* ---------- สัญลักษณ์ก่อนเข้าดูแล (1/1/2570 Note: เตือน NA ก่อนเข้าห้องคนไข้ที่ดูแลยาก) ----------
   🌷 mind ดูแลใจเป็นพิเศษ · 💉 proc หัตถการซับซ้อน · 🏡 fam ครอบครัวดูแลใกล้ชิด · 🚨 high ระวังสูงสุด
   action 'na' sub: cmget (ทุกคนที่ทำงาน NA ได้) · cmset / cmoff / cmkeep / cmans (เฉพาะพยาบาล CS แอดมิน) · cmread / cmask (NA อ่านแล้ว / ขอพยาบาล / เสนอ)
   เก็บในชีตระบบยา: Care_Marks = ต่อแถวเสมอ แถวล่าสุดของแต่ละคนคือค่าปัจจุบัน (เห็นย้อนหลังว่าใครแก้เมื่อไร) · Care_Reads · Care_Asks
   ใช้ภายในเท่านั้น: ห้ามเอาไปใส่รายงานญาติ แชตบอต หรือเอกสารที่ให้ญาติ
   ติดตั้ง: เพิ่มไฟล์นี้ + 1 บรรทัดใน na_ ต่อจากตรวจสาขา:  if (/^cm/.test(sub)) return careMark_(sub, me, req, who); */
var CM_TAB = 'Care_Marks', CM_HEAD = ['ID', 'เวลา', 'สาขา', 'รหัส', 'ผู้รับบริการ', 'สัญลักษณ์', 'ให้ทำ', 'ให้เลี่ยง', 'เขียนเพิ่ม', 'เลี่ยงเพิ่ม', 'ทบทวน (วัน)', 'ครบทบทวน', 'ผู้บันทึก', 'LineUserId', 'สถานะ'];
var CM_RTAB = 'Care_Reads', CM_RHEAD = ['เวลา', 'สาขา', 'MarkID', 'ผู้รับบริการ', 'แบบ', 'ผู้อ่าน', 'LineUserId'];
var CM_ATAB = 'Care_Asks', CM_AHEAD = ['ID', 'เวลา', 'สาขา', 'รหัส', 'ผู้รับบริการ', 'เรื่อง', 'สัญลักษณ์', 'รายละเอียด', 'ผู้แจ้ง', 'LineUserId', 'สถานะ', 'ผู้รับเรื่อง', 'เวลารับ'];
var CM_K = ['mind', 'proc', 'fam', 'high'], CM_DO = ['name', 'touch', 'two', 'fam', 'rn', 'tube'], CM_NO = ['rush', 'argue', 'self', 'promise'], CM_RV = [7, 14, 30];
var CM_ST = {going: 'กำลังไป', mgr: 'ส่งต่อผู้จัดการ', done: 'เสร็จแล้ว', no: 'ไม่ติด'};

function cmSh_(tab, head){ var s = ss_(), sh = s.getSheetByName(tab); if (!sh){ sh = s.insertSheet(tab); sh.appendRow(head); sh.setFrozenRows(1); } return sh; }
function cmAdd_(tab, head, row){ var sh = cmSh_(tab, head); sh.getRange(sh.getLastRow() + 1, 1, 1, head.length).setValues([row.map(function(x){ return typeof x === 'number' ? x : "'" + String(x == null ? '' : x); })]); }   // ' นำหน้า = เก็บเป็นข้อความ (กันสูตร และกันวันที่เพี้ยน)
function cmRows_(tab, head, max){
  var sh = ss_().getSheetByName(tab), n = sh ? sh.getLastRow() : 0; if (n < 2) return [];
  var from = Math.max(2, n - (max || 5000) + 1);
  return sh.getRange(from, 1, n - from + 1, head.length).getValues().map(function(r, i){ var o = {_row: from + i}; head.forEach(function(k, j){ o[k] = naTxt_(r[j]); }); return o; }).filter(function(o){ return o['สาขา'] === BRANCH; });
}
function cmTxt_(v, n){ return String(v == null ? '' : v).replace(/[ \t]+/g, ' ').trim().slice(0, n || 300); }
function cmPick_(a, list){ return (Array.isArray(a) ? a : []).map(String).filter(function(x, i, s){ return list.indexOf(x) >= 0 && s.indexOf(x) === i; }); }
function cmCsv_(s, list){ return cmPick_(String(s || '').split(','), list); }
function cmShift_(){ var now = naNowTxt_(), t = now.slice(0, 10), H = Number(now.slice(11, 13)); return H >= 7 && H < 19 ? t + ' 07:00' : H >= 19 ? t + ' 19:00' : dvAddDay_(t, -1) + ' 19:00'; }
function cmCk_(){ return 'cm1:' + BRANCH; }
function cmBust_(){ try{ CacheService.getScriptCache().remove(cmCk_()); }catch(e){} }

/* สถานะทั้งสาขา (แคช 5 นาที ล้างทุกครั้งที่มีการบันทึก) */
function cmState_(fresh){
  var c = CacheService.getScriptCache(), s0 = cmShift_(), hit = null;
  if (!fresh) try{ hit = JSON.parse(c.get(cmCk_()) || 'null'); }catch(e){}
  if (hit && hit.s0 === s0) return hit;
  var by = {}, marks = [], reads = {}, asks = [];
  cmRows_(CM_TAB, CM_HEAD).forEach(function(r){ by[r['รหัส'] || r['ผู้รับบริการ']] = r; });
  Object.keys(by).forEach(function(k){ var r = by[k]; if (r['สถานะ'] !== 'ติด') return;
    marks.push({id: r.ID, key: k, n: r['ผู้รับบริการ'], k: cmCsv_(r['สัญลักษณ์'], CM_K), d: cmCsv_(r['ให้ทำ'], CM_DO), a: cmCsv_(r['ให้เลี่ยง'], CM_NO), dt: r['เขียนเพิ่ม'], at2: r['เลี่ยงเพิ่ม'], rv: Number(r['ทบทวน (วัน)']) || 14, due: r['ครบทบทวน'].slice(0, 10), by: r['ผู้บันทึก'], at: r['เวลา']}); });
  cmRows_(CM_RTAB, CM_RHEAD, 1200).forEach(function(r){ if (r['เวลา'] >= s0 && r['แบบ'] !== 'skip') (reads[r.LineUserId] = reads[r.LineUserId] || []).push(r.MarkID); });
  var h12 = Utilities.formatDate(new Date(Date.now() - 12 * 3600e3), TZ, 'yyyy-MM-dd HH:mm');
  cmRows_(CM_ATAB, CM_AHEAD, 1500).forEach(function(r){ var call = r['เรื่อง'] === 'call'; if (r['สถานะ'] === CM_ST.done || r['สถานะ'] === CM_ST.no || (call && r['เวลา'] < h12)) return;
    asks.push({id: r.ID, t: r['เรื่อง'], n: r['ผู้รับบริการ'], k: cmCsv_(r['สัญลักษณ์'], CM_K), x: r['รายละเอียด'], by: r['ผู้แจ้ง'], u: r.LineUserId, at: r['เวลา'], st: r['สถานะ'], who: r['ผู้รับเรื่อง'], wat: r['เวลารับ']}); });
  var out = {s0: s0, marks: marks, reads: reads, asks: asks};
  try{ c.put(cmCk_(), JSON.stringify(out), 300); }catch(e){}
  return out;
}
/* NA เห็นเฉพาะคำขอของตัวเอง · พยาบาล/CS เห็นทั้งหมด · ไม่ส่ง LINE ID ออกไป */
function cmOut_(me, who, fresh){
  var s = cmState_(fresh), ap = me.approver;
  return {ok: true, can: !!ap, branch: BRANCH, now: naNowTxt_(), s0: s.s0, read: s.reads[who.sub] || [],
    marks: s.marks.map(function(m){ var o = {}; Object.keys(m).forEach(function(k){ if (k !== 'key') o[k] = m[k]; }); return o; }),
    asks: s.asks.filter(function(a){ return ap || a.u === who.sub; }).map(function(a){ var o = {}; Object.keys(a).forEach(function(k){ if (k !== 'u') o[k] = a[k]; }); return o; })};
}
function cmFind_(s, name){ var k = dvKey_(name); return s.marks.filter(function(m){ return m.key === k; })[0] || s.marks.filter(function(m){ return dvSame_(m.n, name); })[0] || null; }
function cmRow_(id, key, name, m, me, who, st, rv){
  var now = naNowTxt_();
  return [id, now, BRANCH, key, name, m.k.join(','), m.d.join(','), m.a.join(','), m.dt, m.at2, rv, dvAddDay_(now.slice(0, 10), rv), naWho_(me), who.sub, st];
}
function cmAskSet_(row, st, me){ cmSh_(CM_ATAB, CM_AHEAD).getRange(row, CM_AHEAD.indexOf('สถานะ') + 1, 1, 3).setValues([[st, "'" + naWho_(me), "'" + naNowTxt_()]]); }

function careMark_(sub, me, req, who){
  if (sub === 'cmget') return cmOut_(me, who, !!req.fresh);
  if (!/^cm(set|off|keep|ans|read|ask)$/.test(sub)) throw new Error('ไม่รู้จักคำสั่ง ' + sub);
  if (/^cm(set|off|keep|ans)$/.test(sub) && !me.approver) throw new Error('เฉพาะพยาบาลหรือ CS');
  var name = cmTxt_(req.name, 120); if (sub !== 'cmans' && !name) throw new Error('เลือกผู้รับบริการก่อน');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    var s = cmState_(true), cur = name ? cmFind_(s, name) : null, id = srId_();
    if (sub === 'cmset'){
      var m = {k: cmPick_(req.k, CM_K), d: cmPick_(req.d, CM_DO), a: cmPick_(req.a, CM_NO), dt: cmTxt_(req.dt, 300), at2: cmTxt_(req.at2, 300)}, rv = Number(req.rv);
      if (!m.k.length) throw new Error('เลือกสัญลักษณ์อย่างน้อย 1 แบบ');
      if (!m.d.length && !m.dt) throw new Error('บอก NA อย่างน้อย 1 ข้อว่าต้องทำอย่างไร');
      if (CM_RV.indexOf(rv) < 0) rv = 14;
      cmAdd_(CM_TAB, CM_HEAD, cmRow_(id, cur ? cur.key : dvKey_(name), name, m, me, who, 'ติด', rv));
      cmRows_(CM_ATAB, CM_AHEAD, 1500).forEach(function(r){ if (r['เรื่อง'] === 'prop' && r['สถานะ'] === 'รอ' && dvSame_(r['ผู้รับบริการ'], name)) cmAskSet_(r._row, CM_ST.done, me); });
    } else if (sub === 'cmoff' || sub === 'cmkeep'){
      if (!cur) throw new Error('คนนี้ไม่มีสัญลักษณ์แล้ว');
      cmAdd_(CM_TAB, CM_HEAD, cmRow_(sub === 'cmkeep' ? cur.id : id, cur.key, cur.n, cur, me, who, sub === 'cmkeep' ? 'ติด' : 'เอาออก', cur.rv));
    } else if (sub === 'cmread'){
      var how = ['read', 'rn', 'skip'].indexOf(req.how) >= 0 ? req.how : 'read'; if (!cur) return cmOut_(me, who);
      if (how === 'skip' || (s.reads[who.sub] || []).indexOf(cur.id) < 0) cmAdd_(CM_RTAB, CM_RHEAD, [naNowTxt_(), BRANCH, cur.id, cur.n, how, naWho_(me), who.sub]);
      if (how === 'rn') cmRows_(CM_ATAB, CM_AHEAD, 300).forEach(function(r){ if (r['เรื่อง'] === 'call' && r.LineUserId === who.sub && r['สถานะ'] !== CM_ST.done && dvSame_(r['ผู้รับบริการ'], name)) cmAskSet_(r._row, CM_ST.done, me); });
    } else if (sub === 'cmask'){
      var t = req.t === 'prop' ? 'prop' : 'call', k = cmPick_(req.k, CM_K), x = cmTxt_(req.x, 300);
      if (t === 'prop' && (!k.length || !x)) throw new Error('เลือกสัญลักษณ์ และบอกเหตุผลสั้นๆ');
      var dup = s.asks.filter(function(a){ return a.t === t && a.u === who.sub && dvSame_(a.n, name); })[0];
      if (!dup || t === 'prop') cmAdd_(CM_ATAB, CM_AHEAD, [id, naNowTxt_(), BRANCH, dvKey_(name), name, t, (t === 'call' && cur ? cur.k : k).join(','), x, naWho_(me), who.sub, 'รอ', '', '']);
    } else {
      var st = CM_ST[req.st], r0 = cmRows_(CM_ATAB, CM_AHEAD, 1500).filter(function(r){ return r.ID === String(req.id || ''); })[0];
      if (!st) throw new Error('สถานะไม่ถูกต้อง'); if (!r0) throw new Error('ไม่พบเรื่องนี้'); cmAskSet_(r0._row, st, me);
    }
    SpreadsheetApp.flush(); cmBust_();
    return cmOut_(me, who, true);
  } finally { lock.releaseLock(); }
}
