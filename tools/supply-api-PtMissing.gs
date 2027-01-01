/**
 * PtMissing.gs (UWC Supply API) · 26/12/2569 คุณ Note สั่ง: รีพอร์ตคนไข้ที่ยังพักอยู่แต่ขาดกายภาพเกิน 5 วัน CS กับ Note จัดการได้ · นักกายภาพดูได้อย่างเดียว (Note 26/12/69 14:27) + ส่งรายชื่อเข้ากลุ่ม LINE CS ทุกวัน 08:30
 * หน้าเว็บ: /app/?care=ptm · เรียกจาก roster_ (Roster.gs): if (/^rosterMiss/.test(String(b.action))) return ptm_(b, who);
 * rosterMiss {fresh} = รายชื่อ 3 สาขา · rosterMissSkip {br, id, n, why, note, days} = ไม่ต้องทำ · rosterMissBack {br, id} = เอากลับมาเตือน
 * แบบที่ 1 q "ไม่มีคิวในตาราง": คิวล่าสุดและครั้งที่ทำล่าสุดผ่านมาเกิน 5 วัน และวันนี้ไม่มีคิว (คนใหม่นับจากวันเข้าพัก คนกลับจาก รพ. นับจากวันกลับ)
 * แบบที่ 2 d "มีคิว แต่ไม่ได้ทำ": มีคิวที่ผ่านไปแล้วแต่ไม่มีบันทึกว่าทำเกิน 5 วัน
 * อยู่ รพ. (Patient_Out) แยกออกเอง · แท็บ "กายภาพ_ไม่ต้องทำ" = คนที่ CS/Note กดไว้ มีวันครบกำหนดให้ทวน · "เว้นได้ (วัน)" = คนที่ทำห่างกว่าปกติ เช่น เดือนละ 2 ครั้ง
 * อ่านอย่างเดียวทุกชีต ยกเว้นแท็บ กายภาพ_ไม่ต้องทำ · อ่านชีตหลักไม่ได้ = แจ้งข้อผิดพลาด ไม่ตอบว่า "ไม่มีคนขาด"
 */
var PTM_GAP = 5, PTM_TAB = 'กายภาพ_ไม่ต้องทำ', PTM_H = ['สาขา', 'รหัส UWC', 'คนไข้', 'เหตุผล', 'ทวนวันที่', 'เว้นได้ (วัน)', 'บันทึกโดย', 'บันทึกเมื่อ'];
var PTM_BR = [['อนุสาวรีย์', 'VIC'], ['ศรีนครินทร์', 'SRI'], ['พระราม 3', 'RM3']], PTM_CK = 'ptmiss1';
var PTM_WHY = { week: 'พักรายสัปดาห์', fam: 'ญาติไม่รับกายภาพ', doc: 'แพทย์ให้งด', two: 'ทำเดือนละ 2 ครั้ง', etc: 'อื่น ๆ' };

/* 2 = CS กับ Note จัดการได้ · 1 = นักกายภาพ (อนุมัติในระบบกายภาพ) ดูอย่างเดียว เฉพาะสาขาที่ตั้งไว้ให้คนนั้น · 0 = ไม่เห็น */
function ptmCan_(sub) {
  if (ADMINS.indexOf(sub) >= 0) return 2;
  var cs = function (x) { return ok_(x) && x.role === 'CS'; };
  try { if (cs(userOf_(sub))) return 2; } catch (e) {}
  try { if (cs(extUsers_('proc', PROC_ID, 'Web_Users')[sub])) return 2; } catch (e) {}
  try { return ok_(extUsers_('physio', PHYSIO_ID, 'Web_Users')[sub]) ? 1 : 0; } catch (e) { return 0; }
}
/* ฉบับดูอย่างเดียว: ro = หน้าเว็บซ่อนปุ่ม · only = คนที่ตั้งให้เห็นสาขาเดียวได้แค่สาขานั้น */
function ptmRo_(o, only) {
  o.ro = 1; if (!only) return o; o.only = only;
  ['list', 'hos', 'skip'].forEach(function (k) { o[k] = o[k].filter(function (x) { return x.br === only; }); });
  o.bad = o.bad.filter(function (b) { return b === only; }); return o;
}
function ptmDays_(a, b) { return Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 864e5); }
function ptmYmd_(v) { // yyyy-MM-dd · M/d/yyyy · เลขวันของชีต · ปี พ.ศ.
  var s = String(v == null ? '' : v).trim(), m = s.match(/^(\d{4})-(\d{2})-(\d{2})/), z = function (n) { return ('0' + n).slice(-2); }, y = function (n) { return +n > 2400 ? +n - 543 : +n; };
  if (m) return y(m[1]) + '-' + m[2] + '-' + m[3];
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return y(m[3]) + '-' + z(m[1]) + '-' + z(m[2]);
  return /^\d{5}(\.\d+)?$/.test(s) ? new Date(Math.round((+s - 25569) * 864e5)).toISOString().slice(0, 10) : '';
}
/* คำนวณล้วน ไม่แตะชีต (ทดสอบใน tools/test-ptmissing.js)
   R {today, people:[{br,id,n,room,adm}], q:[[วัน,สาขา,ชื่อ,ชนิด,ผล]], log:[[วัน,สาขา,ชื่อ,ทำ(1/0),ปฏิเสธ(1/0)]], adm:{สาขา:[[ชื่อ,ออก,กลับ,ที่]] หรือ null}, skip:[{br,id,n,why,until,gap,by}]}, idOf(สาขา,ชื่อ) → รหัส หรือ '' */
function ptmCalc_(R, idOf) {
  var T = R.today, byBr = {}, memo = {};
  R.people.forEach(function (p) { p.nm = ptNm2_(p.n); p.qs = {}; p.done = ''; p.rf = {}; p.ret = ''; p.hos = null; p.dup = 0; (byBr[p.br] = byBr[p.br] || []).push(p); });
  /* ชื่อในตารางมักเป็นชื่อต้นอย่างเดียว: ใช้รหัสก่อน ไม่รู้รหัสจึงเทียบชื่อ · ชื่อเดียวตรงหลายคน = นับให้ทุกคนแต่ติดป้ายชื่อซ้ำ ไม่เดาว่าเป็นใคร */
  var find = function (br, n) {
    var k = br + '|' + n; if (k in memo) return memo[k];
    var L = byBr[br] || [], id = idOf(br, n), hit = id ? L.filter(function (p) { return p.id === id; }) : [];
    if (!hit.length && !id) { var m = ptNm2_(n); if (m.f) { hit = L.filter(function (p) { return ptSame_(m, p.nm); }); var ex = hit.filter(function (p) { return m.l && p.nm.l === m.l; }); if (ex.length) hit = ex; } }
    if (hit.length > 1) hit.forEach(function (p) { p.dup = 1; });
    return (memo[k] = hit);
  };
  R.q.forEach(function (r) { if ((r[3] !== 'คิว' && r[3] !== 'กลุ่ม') || r[4] === 'งด' || !r[2]) return; find(r[1], r[2]).forEach(function (p) { p.qs[r[0]] = 1; }); });
  R.log.forEach(function (r) { if (!r[0] || r[0] > T) return; find(r[1], r[2]).forEach(function (p) { if (r[3]) { if (r[0] > p.done) p.done = r[0]; } else if (r[4]) p.rf[r[0]] = 1; }); });
  Object.keys(R.adm).forEach(function (br) { (R.adm[br] || []).forEach(function (a) { find(br, a[0]).forEach(function (p) { if (!a[2] || a[2] > T) p.hos = a; else if (a[2] > p.ret) p.ret = a[2]; }); }); });
  var sk = {}; R.skip.forEach(function (s) { sk[s.br + '|' + s.id] = s; });
  var out = { list: [], hos: [], skip: [] };
  R.people.forEach(function (p) {
    if (p.adm && p.adm > T) return;   // จองไว้ ยังไม่เข้าพัก
    var days = Object.keys(p.qs).sort(), past = days.filter(function (d) { return d < T; }), last = past[past.length - 1] || '', next = days.filter(function (d) { return d >= T; })[0] || '';
    var o = { br: p.br, id: p.id, n: p.n, room: p.room, last: last, next: next, done: p.done }, s = sk[p.br + '|' + p.id];
    if (p.dup) o.dup = 1;
    if (p.hos) { o.out = p.hos[1]; o.at = p.hos[3] || ''; out.hos.push(o); return; }
    var due = s && s.until && s.until <= T;
    if (s && !s.gap && !due) { o.why = s.why; o.until = s.until; o.by = s.by; out.skip.push(o); return; }
    var start = p.ret > p.adm ? p.ret : p.adm, max = function (a) { return a.sort().pop() || ''; }, lim = s && s.gap ? s.gap : PTM_GAP;
    var bq = max([last, p.done, start]), bd = max([p.done, start]), gq = bq ? ptmDays_(bq, T) : 999, gd = bd ? ptmDays_(bd, T) : 999;
    var missed = past.filter(function (d) { return d > bd; });
    if (s && s.gap && next && ptmDays_(T, next) <= s.gap) { o.why = s.why; o.gap = s.gap; o.by = s.by; out.skip.push(o); return; }   // ทำห่างตามที่ตกลง และมีคิวรออยู่
    if (gq > lim && next !== T) { o.k = 'q'; o.d = gq; } else if (gd > lim && missed.length) { o.k = 'd'; o.d = gd; o.miss = missed.length; } else { if (s && s.gap) { o.why = s.why; o.gap = s.gap; o.by = s.by; out.skip.push(o); } return; }
    o.rf = Object.keys(p.rf).filter(function (d) { return d > bd; }).length;
    if (start && start > last && start > p.done) { o.from = start; if (p.ret && start === p.ret) o.back = 1; }
    if (due) { o.again = s.why; }
    out.list.push(o);
  });
  out.list.sort(function (a, b) { return b.d - a.d || (a.n < b.n ? -1 : 1); });
  return out;
}
/* อ่านทุกชีตพร้อมกัน 1 คำขอต่อไฟล์ */
function ptmRead_(more) { // more = อ่านแท็บเพิ่มให้ตัวจัดคิวอัตโนมัติ (PtAuto.gs)
  var q = function (id, L) { return { url: 'https://sheets.googleapis.com/v4/spreadsheets/' + id + '/values:batchGet?majorDimension=ROWS&valueRenderOption=FORMATTED_VALUE&fields=valueRanges(values)&' + L.map(function (r) { return 'ranges=' + encodeURIComponent(r); }).join('&'), headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true }; };
  var t = function (n) { return "'" + n + "'!"; }, lg = t(PT_LOG_T);
  var req = [q(ROSTER_ID, [t(PT_TAB) + 'A2:K'].concat((more || []).map(function (x) { return t(x[0]) + x[1]; }))), q(PT_USERS_ID, [lg + 'B2:D', lg + 'S2:S', lg + 'J2:K']), q(REG_ID, [t('Residents') + 'A1:AZ'])].concat(PTM_BR.map(function (b) { return q(PT_OUT_SS[b[0]], [t('Patient_Out') + 'B2:F']); }));
  var res = UrlFetchApp.fetchAll(req), get = function (i, must) {
    if (res[i].getResponseCode() !== 200) { console.error('ptm ' + i + ' ' + res[i].getResponseCode() + ' ' + res[i].getContentText().slice(0, 200)); if (must) throw new Error('อ่าน' + must + 'ไม่ได้ ลองใหม่อีกครั้ง'); return null; }
    return JSON.parse(res[i].getContentText()).valueRanges.map(function (v) { return v.values || []; });
  };
  var today = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd'), Q0 = get(0, 'ตารางกายภาพ'), Q = Q0[0], L = get(1, 'บันทึกกายภาพ'), G = get(2, 'ทะเบียนคนไข้')[0];
  if (Q.length < 100 || L[0].length < 100 || G.length < 20) throw new Error('ข้อมูลกายภาพหรือทะเบียนไม่ครบ ลองใหม่อีกครั้ง');
  var h = G[0].map(function (x) { return String(x).trim(); }), c = function (n) { var i = h.indexOf(n); if (i < 0) throw new Error('ทะเบียนไม่มีช่อง ' + n); return i; };
  var iI = c('ResidentID'), iA = c('ชื่อในแอปสาขา'), iN = c('ชื่อ-สกุล'), iB = c('Branch'), iS = c('Status'), iR = c('ห้อง/เตียง'), iD = c('วันที่เข้าพัก'), iO = c('วันที่ออก'), g = function (r, i) { return String(r[i] == null ? '' : r[i]).trim(); };
  var people = []; G.slice(1).forEach(function (r) {
    var b = PTM_BR.filter(function (x) { return x[1] === g(r, iB); })[0], n = g(r, iA) || g(r, iN);
    if (!b || g(r, iS) !== 'Active' || !n || /ส่วนกลาง|ทดสอบ/.test(n)) return;
    people.push({ br: b[0], id: g(r, iI), n: n.replace(/\s+/g, ' '), room: g(r, iR), adm: ptmYmd_(r[iD]), out: ptmYmd_(r[iO]) });
  });
  var log = L[0].map(function (r, i) { var no = g(L[1][i] || [], 0) === 'ไม่ได้ทำ', w = L[2][i] || []; return [ptmYmd_(r[0]), ptLb_(r[2]), g(r, 1).split(' · ')[0], no ? 0 : 1, no && /ปฏิเสธ/.test(g(w, 0) + ' ' + g(w, 1)) ? 1 : 0, /Extra/i.test(g(L[1][i] || [], 0)) ? 1 : 0]; });
  var adm = {}, po = {}, bad = []; PTM_BR.forEach(function (b, i) { var v = get(3 + i); if (v) { adm[b[0]] = ptAdmCalc_(v[0], today); po[b[0]] = v[0]; } else bad.push(b[0]); });
  return { R: { today: today, people: people, q: Q.map(function (r) { return [ptmYmd_(r[1]), g(r, 2), g(r, 5).normalize('NFC'), g(r, 8) || 'คิว', g(r, 9)]; }), log: log, adm: adm, skip: ptmSkips_() }, bad: bad, po: po, Q: Q, more: Q0.slice(1), lg: L };
}
function ptmSkips_() {
  var sh = rosSs_().getSheetByName(PTM_TAB); if (!sh) return [];
  return sh.getDataRange().getDisplayValues().slice(1).filter(function (r) { return r[0] && r[1]; }).map(function (r) { return { br: r[0], id: r[1], n: r[2], why: r[3], until: ptmYmd_(r[4]), gap: +r[5] || 0, by: r[6] }; });
}
function ptmData_(fresh) {
  var c = CacheService.getScriptCache(), h = fresh ? null : c.get(PTM_CK); if (h) return JSON.parse(h);
  var t0 = Date.now(), X = ptmRead_(), o = ptmCalc_(X.R, uwcId_);
  o.ok = true; o.at = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm'); o.today = X.R.today; o.n = X.R.people.length; o.bad = X.bad; o.ms = Date.now() - t0;
  try { c.put(PTM_CK, JSON.stringify(o), 300); } catch (e) {}
  return o;
}
function ptm_(b, who) {
  var can = ptmCan_(who.sub); if (!can) return { ok: false, error: 'หน้านี้ใช้ได้เฉพาะ CS กับนักกายภาพ', code: 'denied' };
  if (can < 2) return b.action === 'rosterMiss' ? ptmRo_(ptmData_(b.fresh), ptOnly_(who.sub)) : { ok: false, error: 'นักกายภาพดูได้อย่างเดียว', code: 'readonly' };
  if (b.action === 'rosterMiss') return ptmData_(b.fresh);
  var br = String(b.br || ''), id = String(b.id || '').trim(), n = String(b.n || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!PTM_BR.some(function (x) { return x[0] === br; }) || !/^UWC-\d{2}-\d{4}$/.test(id)) return { ok: false, error: 'ข้อมูลไม่ครบ' };
  if (b.action !== 'rosterMissSkip' && b.action !== 'rosterMissBack') return { ok: false, error: 'ไม่รู้จักคำสั่ง' };
  var val = null, back = b.action === 'rosterMissBack';
  if (!back) {
    var why = PTM_WHY[b.why], note = String(b.note || '').replace(/\s+/g, ' ').trim().slice(0, 100), days = +b.days === 7 ? 7 : 30; if (!why) return { ok: false, error: 'เลือกเหตุผลก่อน' };
    if (b.why === 'etc') { if (!note) return { ok: false, error: 'พิมพ์เหตุผลก่อน' }; why = note.replace(/^[=+@-]+/, ''); }
    var now = new Date();
    val = [br, id, n, why, b.why === 'two' ? '' : Utilities.formatDate(new Date(now.getTime() + days * 864e5), 'Asia/Bangkok', 'yyyy-MM-dd'), b.why === 'two' ? '20' : '', who.name || who.sub, Utilities.formatDate(now, 'Asia/Bangkok', 'yyyy-MM-dd HH:mm')];
  }
  var lk = LockService.getScriptLock(); lk.waitLock(20000);
  try {
    var ss = rosSs_(), sh = ss.getSheetByName(PTM_TAB);
    if (!sh) { if (back) return ptmData_(1); sh = ss.insertSheet(PTM_TAB); sh.getRange('A:H').setNumberFormat('@'); sh.getRange(1, 1, 1, PTM_H.length).setValues([PTM_H]); sh.setFrozenRows(1); }
    var v = sh.getDataRange().getDisplayValues(), row = 0; for (var i = 1; i < v.length; i++) if (v[i][0] === br && v[i][1] === id) row = i + 1;
    if (back) { if (row) sh.deleteRow(row); }
    else { row = row || sh.getLastRow() + 1; if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 50); sh.getRange(row, 1, 1, val.length).setNumberFormat('@').setValues([val]); }
    SpreadsheetApp.flush();
  } finally { lk.releaseLock(); }
  rosLog_(who, back ? 'กายภาพ: เอากลับมาเตือน' : 'กายภาพ: ไม่ต้องทำ', br + ' ' + id + ' ' + n + (val ? ' · ' + val[3] : ''));
  return ptmData_(1);
}

/* ---------- LINE กลุ่ม CS ทุกวัน 08:30 · ส่งผ่าน OA พระราม 3 (OA เดียวที่อยู่ในกลุ่ม CS) mode 'csflex' ใน PtRelay.gs ---------- */
var PTM_URL = 'https://liff.line.me/2012605928-e45CgseQ?care=ptm';
function ptmTh_(d, t) { var M = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']; return +d.slice(8) + ' ' + M[+d.slice(5, 7) - 1] + (t && t.slice(0, 4) !== d.slice(0, 4) ? ' ' + String(+d.slice(0, 4) + 543).slice(2) : ''); }
function ptmLine2_(x, today) {
  var a = [];
  if (x.from) a.push((x.back ? 'กลับจาก รพ. ' : 'เข้าพัก ') + ptmTh_(x.from, today)); 
  if (x.done) a.push('ทำล่าสุด ' + ptmTh_(x.done, today)); else if (!x.last) a.push('ยังไม่เคยมีคิว'); else a.push('คิวล่าสุด ' + ptmTh_(x.last, today));
  if (x.rf) a.push('ปฏิเสธ ' + x.rf + ' วัน');
  a.push(x.next ? (x.next === today ? 'มีคิววันนี้' : 'คิวถัดไป ' + ptmTh_(x.next, today)) : 'ไม่มีคิวข้างหน้า');
  return a.join(' · ');
}
function ptmFlex_(o) {
  var T = function (t, x) { var r = { type: 'text', text: t, size: 'sm', color: '#1F2A44', wrap: true }; for (var k in x || {}) r[k] = x[k]; return r; };
  var B = [T('ขาดกายภาพเกิน 5 วัน ' + o.list.length + ' คน', { size: 'lg', weight: 'bold' }), T(ptmTh_(o.today) + ' ' + (+o.today.slice(0, 4) + 543) + ' · คนที่ยังพักอยู่ศูนย์', { size: 'xs', color: '#5F6680' })];
  PTM_BR.forEach(function (b) {
    var L = o.list.filter(function (x) { return x.br === b[0]; }), cap = 12;
    B.push({ type: 'separator', margin: 'lg' }, T(b[0] + ' ' + (L.length ? L.length + ' คน' : '· ไม่มี'), { weight: 'bold', color: '#4B3F7A', margin: 'lg', size: 'md' }));
    L.slice(0, cap).forEach(function (x, i) {
      B.push({ type: 'box', layout: 'vertical', margin: 'md', contents: [T((i + 1) + '. ' + x.n + (x.room ? ' (' + x.room + ')' : ''), { weight: 'bold' }),
        T((x.k === 'q' ? 'ไม่มีคิวในตาราง' : 'มีคิว แต่ไม่ได้ทำ') + (x.d < 999 ? ' ' + x.d + ' วัน' : ''), { color: x.k === 'q' && !x.next ? '#B91C1C' : '#94500A' }), T(ptmLine2_(x, o.today), { size: 'xs', color: '#5F6680' })] });
    });
    if (L.length > cap) B.push(T('และอีก ' + (L.length - cap) + ' คน ดูบนเว็บ', { size: 'xs', color: '#5F6680', margin: 'md' }));
  });
  if (o.bad.length) B.push(T('อ่านรายชื่อคนที่อยู่ รพ. ไม่ได้: ' + o.bad.join(', '), { size: 'xs', color: '#94500A', margin: 'lg' }));
  return { type: 'bubble', size: 'mega', body: { type: 'box', layout: 'vertical', paddingAll: '18px', contents: B }, footer: { type: 'box', layout: 'vertical', contents: [{ type: 'button', style: 'primary', color: '#4B3F7A', height: 'sm', action: { type: 'uri', label: 'เปิดรายชื่อบนเว็บ', uri: PTM_URL } }] } };
}
/* trigger ทุกวัน 08:30 · วันละครั้ง (จำวันที่ส่งแล้ว) · ไม่มีคนขาด = ไม่ส่ง · เช็กไม่ได้ = ลอง 3 รอบ แล้วบอกกลุ่ม ไม่เงียบ */
function ptMissDaily() {
  var P = PropertiesService.getScriptProperties(), day = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd');
  if (P.getProperty('PTM_OFF') === 'true' || P.getProperty('PTM_SENT') === day) return;
  var o = null, err = ''; for (var i = 0; i < 3 && !o; i++) { try { o = ptmData_(1); } catch (e) { err = String(e && e.message || e); console.error('ptMissDaily ' + err); Utilities.sleep(20000); } }
  if (o && !o.list.length) { P.setProperty('PTM_SENT', day); return; }
  var body = o ? { alt: 'ขาดกายภาพเกิน 5 วัน ' + o.list.length + ' คน', flex: ptmFlex_(o) }
    : { alt: 'เช็กคนขาดกายภาพไม่ได้', flex: { type: 'bubble', body: { type: 'box', layout: 'vertical', contents: [{ type: 'text', wrap: true, text: 'วันนี้ระบบเช็กรายชื่อคนขาดกายภาพเกิน 5 วันไม่ได้ กรุณาเปิดดูบนเว็บอีกครั้ง' }] }, footer: { type: 'box', layout: 'vertical', contents: [{ type: 'button', action: { type: 'uri', label: 'เปิดบนเว็บ', uri: PTM_URL } }] } } };
  body.mode = 'csflex'; body.key = 'ptm-' + day;
  var r = ptRelayCall_('พระราม 3', body); if (!r.ok) throw new Error('ส่งกลุ่ม CS ไม่สำเร็จ: ' + (r.error || ''));
  P.setProperty('PTM_SENT', day);
}
/* กดรันครั้งเดียวเพื่อตั้งเวลา (รันซ้ำได้ ไม่ซ้อน) */
function ptMissSetup() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'ptMissDaily') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('ptMissDaily').timeBased().everyDays(1).atHour(8).nearMinute(30).inTimezone('Asia/Bangkok').create();
}
/* ดูผลใน log ไม่ส่งอะไร */
function ptMissCheck() {
  var o = ptmData_(1), fx = ptmFlex_(o), f = JSON.stringify(fx), r = ptRelayCall_('พระราม 3', { mode: 'csflex', dry: true, flex: fx });
  console.log(JSON.stringify({ ms: o.ms, people: o.n, list: o.list.length, hos: o.hos.length, skip: o.skip.length, bad: o.bad, flex: f.length, relay: r }));
}
