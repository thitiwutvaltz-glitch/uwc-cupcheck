/**
 * PtMon.gs — ส่งสรุปกายภาพประจำเดือนเข้า LINE ญาติ (2/1/2570 · ร่างและอนุมัติที่หน้า /physio/ · PtMonth.gs ใน CupCheck API)
 * ส่งได้เฉพาะแถวที่หัวหน้าอนุมัติแล้วในแท็บ "กายภาพ_สรุปเดือน" ของชีตกายภาพ และส่งครั้งเดียวต่อคนต่อเดือน · เว็บทดสอบไม่ส่ง
 * ผู้รับและทางส่งชุดเดียวกับตารางกายภาพ (ptFamTo_ → ptRelayCall_)
 * การ์ดไม่บอกจำนวนครั้ง (Note 2/1/2570) · หน้าตาต้องเหมือน pmCard ใน physio/index.html
 * ติดตั้ง: เพิ่มใน ptSendApi_ (Roster.gs) ก่อนบรรทัด if (b.fam): if (b.pm) return pmonSend_(b, who, br, n);
 */
var PMON_SS = '1B6Jp5mdbg1JWoxENrqsNjDl_GKjnwnvK9RJQzt_oYOQ', PMON_TAB = 'กายภาพ_สรุปเดือน';
var PMON_BR = { 'อนุสาวรีย์': 'Victory', 'ศรีนครินทร์': 'ศรีนครินทร์', 'พระราม 3': 'พระราม 3' };
var PMON_LV = ['นักกายภาพขยับให้', 'ออกกำลังบนเตียงได้เอง', 'นั่งข้างเตียง มีคนช่วย', 'นั่งข้างเตียงเองได้', 'ฝึกลุกยืน', 'เดินโดยมีคนช่วย', 'เดินเองได้'];
var PMON_MF = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
function pmonSend_(b, who, br, n) {
  if (b.test) return { ok: false, error: 'เว็บทดสอบ: ไม่ส่งเข้า LINE จริง' };
  var key = String(b.ym) + '|' + String(b.k || ''), lk = LockService.getScriptLock(); lk.waitLock(30000);
  try {
    var sh = SpreadsheetApp.openById(PMON_SS).getSheetByName(PMON_TAB); if (!sh) return { ok: false, error: 'ยังไม่มีสรุปของเดือนนี้' };
    var v = sh.getDataRange().getDisplayValues(), i = v.findIndex(function (r) { return r[0] === key; }), r = v[i];
    if (i < 1 || r[2] !== PMON_BR[br] || ptNk_(String(r[3]).split(' · ')[0]) !== ptNk_(n)) return { ok: false, error: 'ไม่พบสรุปของคนนี้' };
    if (r[7] !== 'อนุมัติ') return { ok: false, error: 'หัวหน้ายังไม่ได้อนุมัติ' };
    if (r[10]) return { ok: false, error: 'ส่งไปแล้ว ' + r[10] };
    var d = JSON.parse(r[11]).card, to = ptFamTo_(br, n); if (!d) return { ok: false, error: 'อนุมัติใหม่อีกครั้ง' }; if (to.error) return { ok: false, error: to.error };
    var res = ptRelayCall_(br, { patient: to.name, alt: 'สรุปกายภาพประจำเดือน' + PMON_MF[+d.ym.slice(5) - 1] + ' ' + n, flex: pmonFlex_(n, d), by: who.name || '' });
    res.at = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm');
    if (res.sent) sh.getRange(i + 1, 11).setNumberFormat('@').setValue(res.at);
    rosLog_(who, 'ส่งสรุปกายภาพประจำเดือนให้ญาติ', br + ' ' + n + ' ' + d.ym + ' → ' + (res.sent || 0) + '/' + (res.n || 0) + (res.error ? ' ' + res.error : ''));
    return res;
  } finally { lk.releaseLock(); }
}
function pmonFlex_(n, d) {
  var y = +d.ym.slice(0, 4), m = +d.ym.slice(5), a = PT_THM[m - 1], b = PT_THM[(m + 10) % 12], nm = /^คุณ/.test(n) ? n : 'คุณ' + n;
  var T = function (t, o) { o = o || {}; o.type = 'text'; o.text = t; return o; }, V = function (c, o) { o = o || {}; o.type = 'box'; o.layout = 'vertical'; o.contents = c; return o; }, R = function (c, o) { o = o || {}; o.type = 'box'; o.layout = 'horizontal'; o.contents = c; return o; };
  var H = function (t) { return T(t, { size: 'sm', weight: 'bold', color: '#3B2A6B', margin: 'lg' }); }, body = [T(d.s, { size: 'md', weight: 'bold', color: '#3B2A6B', wrap: true })];
  if (!d.care) {
    body.push(H('ตอนนี้ทำได้ถึงขั้นไหน'));
    for (var i = PMON_LV.length - 1; i >= 0; i--) {
      var now = i === d.lv, was = i === d.plv, up = i <= d.lv, tag = now && was ? b + ' และ ' + a : now ? a + ' ตอนนี้' : was ? b : i === d.lv + 1 ? 'ขั้นต่อไป' : '';
      var row = [V([T(PMON_LV[i], { size: 'xs', color: now ? '#FFFFFF' : up || was ? '#3B2A6B' : '#8A80A5', weight: now ? 'bold' : 'regular', wrap: true })], { flex: 0, width: (46 + 5 * i) + '%', cornerRadius: '8px', paddingAll: '6px', backgroundColor: now ? '#4B3392' : was ? '#B9A6E8' : up ? '#E3DCFB' : '#F4F2F8' })];
      if (tag) row.push(T(tag, { size: 'xxs', weight: 'bold', flex: 1, gravity: 'center', margin: 'sm', wrap: true, color: now ? '#4B3392' : was ? '#6E55B5' : '#8A5A00' }));
      body.push(R(row, { margin: 'xs' }));
    }
  }
  if (d.bars.length) {
    body.push(H(d.care ? 'การดูแลเดือนนี้' : 'ทำได้บ่อยขึ้นไหม'));
    var bar = function (mo, v, c) { var w = Math.round(v * 100); return R([T(mo, { size: 'xxs', color: '#7A7094', flex: 2, gravity: 'center' }), V([V([{ type: 'filler' }], { width: Math.max(w, 1) + '%', height: '10px', cornerRadius: '5px', backgroundColor: w ? c : '#F0EDF7' })], { flex: 11, height: '10px', cornerRadius: '5px', backgroundColor: '#F0EDF7' })], { margin: 'xs', alignItems: 'center' }); };
    d.bars.forEach(function (x) {
      var h = [T(x.l, { size: 'sm', color: '#3B2A6B', flex: 1, wrap: true })]; if (x.b) h.push(T(x.b, { size: 'xs', weight: 'bold', flex: 0, color: /ดีขึ้น|ครบ/.test(x.b) ? '#0C6B45' : '#6E6590' }));
      body.push(V([R(h)].concat(x.pn ? [bar(b, x.p / x.pn, '#CDBFF0')] : [], [bar(a, x.c / x.cn, '#4B3392')]), { margin: 'sm' }));
    });
  }
  if (d.tk && d.tk.length) { body.push(H('รายการฟื้นฟูที่ได้รับ')); d.tk.forEach(function (x) { body.push(T('✓ ' + x, { size: 'sm', color: '#3B2A6B', wrap: true, margin: 'xs' })); }); }
  if (d.pc) body.push(V([T('ข้อควรระวัง', { size: 'sm', weight: 'bold', color: '#7A4B00' }), T(d.pc, { size: 'sm', color: '#7A4B00', wrap: true })], { backgroundColor: '#FDF3DC', cornerRadius: '10px', paddingAll: '10px', margin: 'lg' }));
  if (d.nx) body.push(H('เดือนหน้าจะฝึก'), T(d.nx, { size: 'sm', color: '#3B2A6B', wrap: true, margin: 'xs' }));
  body.push({ type: 'separator', margin: 'lg' }, T('สรุปจากบันทึกกายภาพทั้งเดือน ตรวจโดยนักกายภาพและหัวหน้า สอบถามได้ที่แชทนี้', { size: 'xxs', color: '#7A7094', wrap: true, margin: 'md' }));
  return { type: 'bubble', size: 'mega', header: V([T('สรุปกายภาพประจำเดือน', { color: '#FFFFFF', weight: 'bold', size: 'md' }), T(nm + ' · ' + PMON_MF[m - 1] + ' ' + (y + 543), { color: '#DDD3F7', size: 'xs', wrap: true })], { backgroundColor: '#4B3392', paddingAll: '14px' }), body: V(body, { paddingAll: '14px' }) };
}
