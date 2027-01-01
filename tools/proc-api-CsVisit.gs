/**
 * CsVisit.gs — 💬 CS ตรวจเยี่ยม วัดความสุขลูกค้า (30/12/2569 · Note อนุมัติแบบ cs-visit-mockup/cs-visit-v1 "ทำเลย")
 * หน้าเว็บ: /app/?care=cv · ไฟล์นี้อยู่ในโปรเจกต์ "UWC Proc API" คู่กับ Code.gs และ NurseRound.gs (ใช้ nrDay_ nrTxt_ nrList_ ร่วมกัน)
 * ทุกคน วันละ 1 รอบ จันทร์ถึงศุกร์ (เสาร์อาทิตย์ลงได้แต่ไม่บังคับ · วัน = 07:00 ถึง 07:00) · CS ของสาขารับเรื่อง ตาม และปิดเรื่องเอง
 * 2 แท็บใหม่ในชีตหัตถการ: Web_CSเยี่ยม (1 คน 1 แถวต่อวัน) · Web_CSเรื่อง (1 เรื่อง 1 แถว)
 * สิทธิ์: CS กับแอดมินเห็นทั้งหมด · พยาบาลเห็นเฉพาะเรื่องที่ต้องไปดูคนไข้ (ล้ม บาดเจ็บ ยา การรักษา) · NA ไม่มีสิทธิ์ระบบนี้เลย
 * ไม่ส่ง LINE เอง ไม่ส่งให้ญาติ · Web_Log ไม่เก็บเนื้อหาที่คนไข้เล่า
 */
var CVT = 'Web_CSเยี่ยม', CVH = ['รหัส', 'วันที่', 'สาขา', 'Zone', 'ห้อง', 'ผู้ป่วย', 'ผู้เยี่ยม', 'บันทึกเมื่อ', 'คุยกับ', 'ความสุข (1-5)', 'คะแนนแต่ละเรื่อง', 'อยากให้ปรับหรือชม', 'พูดเองไม่ได้', 'รูป', 'รูป2', 'รูป3'];   // พูดเองไม่ได้ = ใช่ ติดไปกับแถวที่ถามญาติ คนนี้จะได้อยู่กลุ่มถามญาติต่อ
var CCT = 'Web_CSเรื่อง', CCH = ['รหัส', 'วันที่', 'สาขา', 'Zone', 'ห้อง', 'ผู้ป่วย', 'หัวข้อ', 'รายละเอียด', 'ช่วงเวลา', 'คำพูดคนไข้', 'อยากให้ทำ', 'ไม่บอกชื่อ', 'ด่วน', 'สถานะ', 'ผู้รับเรื่อง', 'แจ้งเมื่อ', 'พยาบาลดูแล้ว', 'ปิดเมื่อ', 'ประวัติ'];
var CV_WHO = ['คนไข้', 'ญาติ', 'สื่อสารไม่ได้', 'ไม่อยู่ศูนย์', 'CG คนดูแล'];   // CG เล่าแทนคนไข้ (1/1/70): เก็บคะแนนไว้ แต่ไม่รวมในคะแนนความสุขของลูกค้า
var CV_TOP = ['เรียกแล้วไม่มา', 'อาบน้ำ ผ้าอ้อม', 'ล้ม บาดเจ็บ', 'การพูดจาของน้อง', 'อาหาร', 'การนอน', 'ห้อง ของใช้', 'ของหาย', 'กายภาพ กิจกรรม', 'ยา การรักษา', 'จิตใจ ครอบครัว', 'อื่นๆ'];
var CV_ST = ['รับเรื่องแล้ว', 'ถามทีมแล้ว', 'แก้แล้ว รอถามผล', 'ปิดเรื่อง'];
var CV_RN = ['ล้ม บาดเจ็บ', 'ยา การรักษา'], CV_SAD = 'พูดว่าไม่อยากมีชีวิตอยู่';

/* หัวข้อที่ถามความพอใจ (ตรงกับ CVQS ในหน้าเว็บ) · ดี 5 พอใช้ 3 ควรปรับ 1 */
var CV_CAT = ['อาหาร', 'การพูดจาของน้อง', 'การเรียกน้อง', 'อาบน้ำ ความสะอาดตัว', 'การนอน', 'ความปลอดภัย', 'ห้องและของใช้', 'สุขภาพ', 'กายภาพและกิจกรรม', 'จิตใจ', 'ครอบครัว'];
function cvSc_(v) { v = Number(v); return v >= 1 && v <= 5 && v % 1 === 0 ? v : 0; }
function cvQ_(q) { var o = {}; if (typeof q === 'string') { try { q = JSON.parse(q || '{}'); } catch (e) { q = {}; } } CV_CAT.forEach(function (k) { var v = Number((q || {})[k]); if (v === 1 || v === 3 || v === 5) o[k] = v; }); return o; }
function cvIsRn_(t, urgent) { return CV_RN.indexOf(t) >= 0 || !!urgent; }
function cvUrgent_(t, w) { return t === 'ล้ม บาดเจ็บ' || (w || []).indexOf(CV_SAD) >= 0; }
function cvCs_(u) { if (u.role !== 'CS' && u.role !== 'แอดมิน') throw new Error('เฉพาะ CS หรือแอดมิน'); }
function cvTab_(name, head) {
  var s = ss_(), sh = s.getSheetByName(name);
  if (!sh) { sh = s.insertSheet(name); sh.getRange(1, 1, 1, head.length).setValues([head]); sh.setFrozenRows(1); sh.getRange(2, 1, sh.getMaxRows() - 1, head.length).setNumberFormat('@'); }
  else if (sh.getLastColumn() < head.length) sh.getRange(1, 1, 1, head.length).setValues([head]);   // เพิ่มคอลัมน์ท้ายตารางเดิม
  return sh;
}
function cvReady_() { if (!cGet_('cvok')) { cvTab_(CVT, CVH); cvTab_(CCT, CCH); cPut_('cvok', 1, 21600); } }
function cvRows_(name) { cvReady_(); return ctable_(name).rows; }
function cvNow_(ms) { return Utilities.formatDate(new Date(ms || Date.now()), TZ, 'yyyy-MM-dd HH:mm'); }
/* ข้อความที่ขึ้นต้นด้วย = + - @ ไม่ให้ชีตอ่านเป็นสูตร (ช่องเป็นข้อความอยู่แล้ว กันไว้อีกชั้น) */
function cvTxt_(v, n) { var s = nrTxt_(v, n); return /^[=+@]/.test(s) ? ' ' + s : s; }
function cvPt_(b) { return patients_(b).filter(function (p) { return !/ส่วนกลาง|\bcenter\b/i.test(p.name); }); }   // ไม่รวม "ส่วนกลาง (Center)" ซึ่งไม่ใช่คนไข้
function cvMu_(o) { return o.who === CV_WHO[0] ? 0 : o.who === CV_WHO[2] || o.mu ? 1 : -1; }   // 1 พูดเองไม่ได้ · 0 คุยได้ · -1 ไม่ได้ระบุ
function cvPh_(r) { return [r['รูป'], r['รูป2'], r['รูป3']].map(function (p) { return String(p || ''); }).filter(String); }   // รูปอยู่โฟลเดอร์เดียวกับเยี่ยมไข้ (upPhoto kind visit)
function cvVOut_(r) { return { ph: cvPh_(r), id: String(r['รหัส']), day: String(r['วันที่']).slice(0, 10), k: ck_(r['ผู้ป่วย']), by: String(r['ผู้เยี่ยม'] || ''), at: String(r['บันทึกเมื่อ'] || ''), who: String(r['คุยกับ'] || ''), sc: cvSc_(r['ความสุข (1-5)']), q: cvQ_(String(r['คะแนนแต่ละเรื่อง'] || '')), mu: r['พูดเองไม่ได้'] === 'ใช่' ? 1 : 0, x: String(r['อยากให้ปรับหรือชม'] || '').trim() }; }
function cvCOut_(r) {
  var h = []; try { h = JSON.parse(String(r['ประวัติ'] || '[]')) || []; } catch (e) {}
  return { id: String(r['รหัส']), day: String(r['วันที่']).slice(0, 10), br: String(r['สาขา']), z: String(r['Zone'] || ''), room: String(r['ห้อง'] || ''), k: ck_(r['ผู้ป่วย']), t: String(r['หัวข้อ'] || ''),
    w: String(r['รายละเอียด'] || '').split(' · ').filter(String), tm: String(r['ช่วงเวลา'] || ''), say: String(r['คำพูดคนไข้'] || '').trim(), want: String(r['อยากให้ทำ'] || ''), anon: r['ไม่บอกชื่อ'] === 'ไม่บอกชื่อ' ? 1 : 0, u: r['ด่วน'] === 'ด่วน' ? 1 : 0,
    st: String(r['สถานะ'] || CV_ST[0]), by: String(r['ผู้รับเรื่อง'] || ''), at: String(r['แจ้งเมื่อ'] || ''), rn: String(r['พยาบาลดูแล้ว'] || ''), cl: String(r['ปิดเมื่อ'] || ''), h: h };
}
/* พยาบาล: ได้เฉพาะเรื่องที่ต้องไปดู ไม่รวมประวัติการตามเรื่องของ CS */
function cvForRn_(o) { return { id: o.id, day: o.day, br: o.br, z: o.z, room: o.room, k: o.k, t: o.t, w: o.w, tm: o.tm, say: o.say, u: o.u, by: o.by, at: o.at, rn: o.rn, st: o.st, ph: o.ph || [] }; }
function cvGet_(b, u) {
  needBranch_(u, b.branch);
  var day = nrDay_(), n30 = addDays_(day, -30), n60 = addDays_(day, -60), cs = u.role !== 'พยาบาล', out = { branch: b.branch, day: day, me: u.name, role: u.role };
  var cases = cvRows_(CCT).filter(function (r) { return String(r['สาขา']) === b.branch; }).map(cvCOut_);
  /* รูปของการเยี่ยมครั้งที่แจ้งเรื่องนั้น (คนเดียวกัน วันเดียวกัน) */
  var ph = {}; cvRows_(CVT).forEach(function (r) { if (String(r['สาขา']) === b.branch && cvPh_(r).length) ph[String(r['วันที่']).slice(0, 10) + ck_(r['ผู้ป่วย'])] = cvPh_(r); }); cases.forEach(function (o) { o.ph = ph[o.day + o.k] || []; });
  if (!cs) { out.cases = cases.filter(function (o) { return cvIsRn_(o.t, o.u) && !o.rn && o.st !== CV_ST[3]; }).map(cvForRn_); return out; }
  var cur = {}, last = {}, mute = {}, rel = {}, md = {};   // mute = สื่อสารไม่ได้ (ครั้งล่าสุดที่ CS ระบุ ไม่จำกัดวัน) · rel = ถามญาติครั้งล่าสุด
  cvRows_(CVT).forEach(function (r) {
    if (String(r['สาขา']) !== b.branch) return; var o = cvVOut_(r); if (o.day > day) return;
    if (cvMu_(o) >= 0 && !(md[o.k] > o.day)) { md[o.k] = o.day; if (cvMu_(o)) mute[o.k] = 1; else delete mute[o.k]; }
    if (o.who === CV_WHO[1] && !(rel[o.k] && rel[o.k].day > o.day)) rel[o.k] = o;
    if (o.day < n30) return;
    var m = o.day === day ? cur : last; if (!m[o.k] || m[o.k].day <= o.day) m[o.k] = o;
  });
  out.cur = cur; out.last = last; out.mute = mute; out.rel = rel; out.cases = cases.filter(function (o) { return o.st !== CV_ST[3] || o.day >= n60; });
  out.people = cvPt_(b.branch).map(function (p) { return { k: p.key, n: p.name, z: p.zone, u: p.uwc, ad: p.admit || '' }; });
  return out;
}
function cvCaseIn_(c) {
  var id = checkId_(c.id), t = CV_TOP.indexOf(c.t) >= 0 ? c.t : ''; if (!t) throw new Error('หัวข้อไม่ถูกต้อง');
  var w = nrList_(c.w, 12), say = cvTxt_(c.say, 1500); if (!w.length && !say.trim()) throw new Error('แตะหรือพิมพ์ว่าเกิดอะไรขึ้นก่อน (' + t + ')');
  var ur = cvUrgent_(t, w);
  return { id: id, t: t, w: w, tm: nrTxt_(c.tm, 60), say: say, want: nrTxt_(c.want, 100), anon: c.anon && !cvIsRn_(t, ur) ? 1 : 0, u: ur ? 1 : 0 };
}
/* บันทึกการเยี่ยม 1 คน + เรื่องที่แจ้ง ในครั้งเดียว · ส่งซ้ำไม่เกิดแถวใหม่ · แตะเดียว (quick: สื่อสารไม่ได้ ไม่อยู่ศูนย์) ไม่ทับบันทึกที่มีแล้ว */
function cvSave_(b, u) {
  cvCs_(u);
  var id = checkId_(b.id), pt = checkPatient_(u, b.patient), now = Date.now(), ts = Number(b.ts) || now; if (ts > now + 6e5 || ts < now - 3 * 864e5) ts = now;
  var who = CV_WHO.indexOf(b.who) >= 0 ? b.who : CV_WHO[0], day = nrDay_(ts), at = cvNow_(ts), cs = (Array.isArray(b.cases) ? b.cases : []).slice(0, 12).map(cvCaseIn_), kept = false, rec, add = [];
  var pic = Array.isArray(b.ph) ? b.ph.slice(0, 3).map(function (p) { return cleanPath_(p, 'visit'); }).filter(String) : null;   // หน้าเก่าไม่ส่ง ph มา = คงรูปเดิม
  var sc = cvSc_(b.sc), talk = who !== CV_WHO[2] && who !== CV_WHO[3]; if (talk && !sc) throw new Error('แตะคะแนนความสุขก่อน');
  var lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    cvTab_(CVT, CVH); cvTab_(CCT, CCH);
    if (cs.length) {   // เรื่องก่อน: ถ้าขาดกลางทาง ส่งซ้ำแล้วไม่หายและไม่ซ้ำ
      var C = table_(CCT), have = {}; C.rows.forEach(function (r) { have[String(r['รหัส'])] = 1; });
      add = cs.filter(function (c) { return !have[c.id]; }).map(function (c) {
        return { 'รหัส': c.id, 'วันที่': day, 'สาขา': pt.branch, 'Zone': nrTxt_(b.zone, 60), 'ห้อง': nrTxt_(b.room, 30), 'ผู้ป่วย': pt.key, 'หัวข้อ': c.t, 'รายละเอียด': c.w.join(' · '), 'ช่วงเวลา': c.tm, 'คำพูดคนไข้': c.say, 'อยากให้ทำ': c.want,
          'ไม่บอกชื่อ': c.anon ? 'ไม่บอกชื่อ' : '', 'ด่วน': c.u ? 'ด่วน' : '', 'สถานะ': CV_ST[0], 'ผู้รับเรื่อง': u.name, 'แจ้งเมื่อ': at, 'ประวัติ': JSON.stringify([{ s: CV_ST[0], at: at, by: u.name, x: '' }]) }; });
      if (add.length) cvWrite_(C, C.sh.getLastRow() + 1, add);
    }
    var T = table_(CVT), cur = nrFind_(T, function (r) { return String(r['วันที่']).slice(0, 10) === day && String(r['สาขา']) === pt.branch && ck_(r['ผู้ป่วย']) === pt.key; });
    if (cur && (b.quick || String(cur['บันทึกเมื่อ']) > at) && !sameId_(cur['รหัส'], id)) { kept = true; rec = cvVOut_(cur); }
    else {
      if (!pic) pic = cur ? cvPh_(cur) : [];
      var o = { 'รูป': pic[0] || '', 'รูป2': pic[1] || '', 'รูป3': pic[2] || '', 'รหัส': cur ? String(cur['รหัส']) : id, 'วันที่': day, 'สาขา': pt.branch, 'Zone': nrTxt_(b.zone, 60), 'ห้อง': nrTxt_(b.room, 30), 'ผู้ป่วย': pt.key, 'ผู้เยี่ยม': u.name, 'บันทึกเมื่อ': at, 'คุยกับ': who, 'ความสุข (1-5)': talk && sc ? String(sc) : '', 'คะแนนแต่ละเรื่อง': talk ? JSON.stringify(cvQ_(b.q)) : '', 'อยากให้ปรับหรือชม': cvTxt_(b.x, 1500), 'พูดเองไม่ได้': who === CV_WHO[2] || ((who === CV_WHO[1] || who === CV_WHO[4]) && b.mu) ? 'ใช่' : '' };
      cvWrite_(T, cur ? cur._row : T.sh.getLastRow() + 1, [o]); rec = cvVOut_(o);
    }
    SpreadsheetApp.flush();
    dropCopies_(CVT); if (add.length) dropCopies_(CCT);
  } finally { lock.releaseLock(); }
  audit_(u, 'cvSave', rec.id, pt.key + (cs.length ? ' เรื่อง ' + cs.length : ''));
  return { rec: rec, kept: kept, cases: add.map(cvCOut_) };
}
function cvWrite_(T, row, objs) {
  if (row + objs.length - 1 > T.sh.getMaxRows()) T.sh.insertRowsAfter(T.sh.getMaxRows(), 500);
  var g = T.sh.getRange(row, 1, objs.length, T.h.length); g.setNumberFormat('@'); g.setValues(objs.map(function (o) { return rowArray_(T, o); }));
}
/* ย้อนกลับการเยี่ยมของวันนี้ (ของตัวเอง · แอดมินได้ทุกคน) เก็บสำเนาใน Web_ลบแล้ว · เรื่องที่แจ้งไว้ไม่ถูกลบตาม */
function cvDel_(b, u) {
  cvCs_(u); var id = checkId_(b.id), lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    cvReady_(); var T = table_(CVT), cur = nrFind_(T, function (r) { return sameId_(r['รหัส'], id); }); if (!cur) return { gone: true };
    needBranch_(u, String(cur['สาขา'])); var o = cvVOut_(cur);
    if (u.role !== 'แอดมิน' && (o.by !== u.name || o.day !== nrDay_())) throw new Error('ย้อนได้เฉพาะที่ตัวเองลงวันนี้');
    keepDeleted_(u, CVT, T.h, T.h.map(function (k) { return cur[k]; })); T.sh.deleteRow(cur._row); SpreadsheetApp.flush(); dropCopies_(CVT);
  } finally { lock.releaseLock(); }
  audit_(u, 'cvDel', id, ''); return { gone: true };
}
/* ตามเรื่อง: ask ถามทีมแล้ว · fix แก้แล้ว · close คนไข้บอกว่าดีขึ้น · back ยังไม่ดีขึ้น · note จดเพิ่ม · rn พยาบาลดูคนไข้แล้ว · void ลงผิด */
function cvCase_(b, u) {
  var id = checkId_(b.id), op = String(b.op || ''), x = cvTxt_(b.x, 1000), at = cvNow_(), out, lock = LockService.getScriptLock();
  if (op !== 'rn') cvCs_(u);
  if ((op === 'ask' || op === 'fix' || op === 'note' || op === 'rn') && !x.trim()) throw new Error('พิมพ์สั้นๆ ก่อนบันทึก');
  lock.waitLock(25000);
  try {
    cvReady_(); var T = table_(CCT), cur = nrFind_(T, function (r) { return sameId_(r['รหัส'], id); }); if (!cur) throw new Error('ไม่พบเรื่องนี้ โหลดใหม่ก่อน');
    needBranch_(u, String(cur['สาขา'])); var o = cvCOut_(cur);
    if (b.was && b.was !== o.st) throw new Error('เรื่องนี้มีคนเปลี่ยนเป็น "' + o.st + '" แล้ว โหลดใหม่ก่อน');
    if (op === 'void') {
      if (u.role !== 'แอดมิน' && (o.by !== u.name || o.day !== nrDay_())) throw new Error('ลบได้เฉพาะเรื่องที่ตัวเองลงวันนี้');
      keepDeleted_(u, CCT, T.h, T.h.map(function (k) { return cur[k]; })); T.sh.deleteRow(cur._row);
    } else {
      if (op === 'rn') { if (!cvIsRn_(o.t, o.u)) throw new Error('เรื่องนี้ไม่ได้ส่งให้พยาบาล'); cur['พยาบาลดูแล้ว'] = u.name + ' ' + at; }
      else if (op === 'ask') cur['สถานะ'] = CV_ST[1]; else if (op === 'fix') cur['สถานะ'] = CV_ST[2];
      else if (op === 'back') cur['สถานะ'] = CV_ST[1];
      else if (op === 'close') { if (cvIsRn_(o.t, o.u) && !o.rn) throw new Error('รอพยาบาลไปดูคนไข้ก่อน จึงปิดเรื่องได้'); if (o.st !== CV_ST[2]) throw new Error('บันทึกว่าแก้อย่างไรก่อน จึงปิดเรื่องได้'); cur['สถานะ'] = CV_ST[3]; cur['ปิดเมื่อ'] = at; }
      else if (op !== 'note') throw new Error('คำสั่งไม่ถูกต้อง');
      o.h.push({ s: op === 'rn' ? 'พยาบาลไปดูแล้ว' : op === 'note' ? 'จดเพิ่ม' : op === 'back' ? 'ถามคนไข้แล้ว ยังไม่ดีขึ้น' : cur['สถานะ'], at: at, by: u.name, x: x.trim() });
      cur['ประวัติ'] = JSON.stringify(o.h.slice(-60)); cvWrite_(T, cur._row, [cur]); out = cvCOut_(cur);
    }
    SpreadsheetApp.flush(); dropCopies_(CCT);
  } finally { lock.releaseLock(); }
  audit_(u, 'cvCase', id, op); return { rec: out ? (u.role === 'พยาบาล' ? cvForRn_(out) : out) : null, gone: !out };
}
/* คะแนนความสุขรายเดือนให้ผู้บริหาร (แอดมินเท่านั้น) ทุกสาขา · [ผลรวมคะแนน, จำนวนครั้ง] ให้หน้าเว็บเฉลี่ยเอง
   f วันแรกที่สาขาเริ่มใช้ · sc รวม · pv เดือนก่อน · wk รายสัปดาห์ (วันที่ 1-7 = 1) · q แต่ละเรื่อง · low คนที่ครั้งล่าสุดในเดือนให้ 1-2 */
function cvSum_(b, u) {
  needAdmin_(u); var m = /^\d{4}-\d\d$/.test(String(b.month)) ? b.month : nrDay_().slice(0, 7), pm = addDays_(m + '-01', -1).slice(0, 7), br = {}, lt = {};
  var add = function (o, k, v) { var a = o[k] = o[k] || [0, 0]; a[0] += v; a[1]++; };
  BRANCHES.forEach(function (x) { br[x] = { n: cvPt_(x).length, v: 0, days: {}, c: 0, sc: [0, 0], ra: [0, 0], cg: [0, 0], pv: [0, 0], mute: {}, md: {}, rl: {}, wk: {}, q: {} }; });
  cvRows_(CVT).forEach(function (r) {
    var o = cvVOut_(r), x = String(r['สาขา']), q = br[x], mo = o.day.slice(0, 7); if (!q) return; if (!q.f || o.day < q.f) q.f = o.day; if (mo > m) return;
    if (cvMu_(o) >= 0 && !(q.md[o.k] > o.day)) { q.md[o.k] = o.day; if (cvMu_(o)) q.mute[o.k] = 1; else delete q.mute[o.k]; }
    var g = o.who === CV_WHO[4]; if (mo === pm && o.sc && !g) add(q, 'pv', o.sc); if (mo !== m) return;
    if (o.who === CV_WHO[0] || (g && !o.mu)) q.v++; q.days[o.day] = 1; if (o.who === CV_WHO[1]) q.rl[o.k] = 1; if (!o.sc) return; if (g) add(q, 'cg', o.sc); else { if (o.who === CV_WHO[1]) add(q, 'ra', o.sc); add(q, 'sc', o.sc); add(q.wk, Math.ceil(Number(o.day.slice(8)) / 7), o.sc); Object.keys(o.q).forEach(function (k) { add(q.q, k, o.q[k]); }); }
    if (!lt[o.k] || lt[o.k].day <= o.day) lt[o.k] = { k: o.k, br: x, day: o.day, sc: o.sc, x: o.x };
  });
  var cs = cvRows_(CCT).map(cvCOut_).filter(function (o) { return o.day.slice(0, 7) === m && br[o.br]; }); cs.forEach(function (o) { br[o.br].c++; });
  return { month: m, br: BRANCHES.map(function (x) { var q = br[x], on = {}; cvPt_(x).forEach(function (p) { on[p.key] = 1; }); var mu = Object.keys(q.mute).filter(function (k) { return on[k]; }); return { br: x, f: q.f || '', mu: mu.length, mr: mu.filter(function (k) { return q.rl[k]; }).length, ra: q.ra, cg: q.cg, n: q.n, v: q.v, d: Object.keys(q.days).length, c: q.c, sc: q.sc, pv: q.pv, wk: q.wk, q: q.q }; }), cases: cs,
    low: Object.keys(lt).map(function (k) { return lt[k]; }).filter(function (o) { return o.sc <= 2; }).sort(function (a, c) { return a.sc - c.sc || (a.day < c.day ? 1 : -1); }).slice(0, 40) };
}
/* ตรวจแบบอ่านอย่างเดียวจากหน้าแก้สคริปต์ */
function cvTest() { ['CS', 'พยาบาล'].forEach(function (ro) { BRANCHES.forEach(function (x) { var t = Date.now(), r = cvGet_({ branch: x }, { name: 'ทดสอบ', role: ro, branches: BRANCHES }); console.log(ro + ' ' + x + ' คน ' + (r.people || []).length + ' วันนี้ ' + Object.keys(r.cur || {}).length + ' เรื่อง ' + r.cases.length + ' · ' + (Date.now() - t) + ' ms'); }); }); }
