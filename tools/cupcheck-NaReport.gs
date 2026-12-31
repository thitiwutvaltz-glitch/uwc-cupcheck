/**
 * NaReport.gs — รายงานประจำวันถึงญาติ + ตรวจรายงานวันนี้ + แจ้งลา บนหน้างาน NA (23/12/69 Note: "ทำเลย")
 * เขียนลงแท็บเดียวกับแอปสาขา (Log_Daily_Report / Schedul_LeaveNA) คอลัมน์และค่าตามแอปทุกช่อง แอปเดิมใช้คู่กันได้
 * ไม่แตะสคริปต์ส่ง LINE: ตัวส่งอ่านแท็บนี้จากล่างขึ้นบน 1 คน 1 เวร ใช้แถวล่างสุด → เว็บจึงแก้แถวล่างสุดของคนนั้นเสมอ ไม่เพิ่มแถวซ้ำ
 * hook ใน Code.gs: if (a === 'na' && /^rp/.test(String(req.sub || ''))) return json_(naRep_(who, req));
 */
var RP_TAB = 'Log_Daily_Report';
var RP_SH = {D: 'รายงาน NA (กลางวัน Day )', N: 'รายงาน NA (กลางคืน Night )'};
var RP_COL = {wt:'น้ำหนัก(kg)', ev:'บันทึกเหตุการณ์', s1:'07:00-10:00 น.', s2:'10:00-13:00 น.', s3:'13:00-16:00 น.', s4:'16:00-19:00 น.', s5:'19:00-22:00 น.', s6:'22:00-01:00 น.', s7:'01:00-04:00 น.', s8:'04:00-07:00 น.',
  pr:'ชีพจร (P)', t:'วัดไข้ (Temperature)', rr:'อัตราการหายใจ(ครั้ง/นาที )HR', sys:'แรงดันหัวใจขณะบีบตัว (BP SYS)', dia:'แรงดันหัวใจขณะคลายตัว (BP DIA)', o2:'ออกซิเจนปลายนิ้ว (Blood O2 %)',
  win:'น้ำเข้า I/O (Intake)', wout:'น้ำออก I/O (Output)', food:'ปริมาณอาหารที่ทาน', hair:'สระผมล่าสุด', bm:'ถ่ายล่าสุด', enema:'รายงานสวนถ่าย', nail:'ตัดเล็บล่าสุด', dtx:'Blood Sugar mg/dL', nm:'ไม่ได้วัด', ke:'เหตุการณ์สำคัญ', away:'คนไข้ไม่อยู่', sleep:'การนอน', mood:'อารมณ์'};
var RP_FOOD = ['ทานได้ปกติ', 'ทานได้น้อยกว่าปกติ', 'ปฎิเสธการทานอาหาร', 'ทานได้มากกว่าปกติ', 'ฟีดได้ปกติ', 'ฟีดได้น้อยกว่าปกติ', 'นอนหลับ / ไม่มีมื้อในเวรนี้'];
var RP_KE = ['ไม่มี', 'ล้ม', 'มีไข้', 'แผลกดทับใหม่หรือแย่ลง', 'หายใจลำบาก/O2 ต่ำ', 'ซึมลงหรือสับสน', 'อาเจียน', 'ท้องเสีย', 'ปฏิเสธอาหารหรือยา', 'ส่งโรงพยาบาล', 'อื่นๆ'];
var RP_SLEEP = ['😴 หลับดี', '🌗 หลับๆ ตื่นๆ', '😣 นอนไม่หลับ'], RP_MOOD = ['😊 อารมณ์ดี', '🙂 ปกติ', '😠 หงุดหงิด', '😵 สับสน'];
var RP_AWAY = '🏥 คนไข้ไม่อยู่ (แอดมิท/กลับบ้าน)', RP_TEST = 'ทดสอบระบบ NA เว็บ (ไม่ใช่คนไข้)';
var RP_NUM = {wt:[15, 250], pr:[20, 220], t:[30, 43], rr:[4, 60], sys:[40, 260], dia:[20, 180], o2:[50, 100], win:[0, 9000], wout:[0, 9000], dtx:[10, 700]};
var RP_LOG = 'NA_ReportLog';   // ชีตระบบยา: ใครลง/แก้/ตรวจจากเว็บ (ไม่เพิ่มคอลัมน์ในชีตสาขา)

function naRep_(who, req){
  var me = naMe_(who); if (!me || !me.canWork) throw new Error('ยังไม่ได้รับอนุมัติให้ใช้งานหน้า NA');
  var sub = String(req.sub);
  if (/^rpfam/.test(sub)) return fam_(me, req);   // NaFamily.gs: ส่งรายงานญาติ (พยาบาล/CS)
  if (sub === 'rplist') return rpList_(req);
  if (sub === 'rpsave') return rpSave_(me, req);
  if (sub === 'rpcheck') return rpCheck_(me, req);
  if (sub === 'rpleave') return rpLeave_(me);
  if (sub === 'rpleaveadd') return rpLeaveAdd_(me, req);
  if (sub === 'rpleaveoff') return rpLeaveOff_(me, req);
  throw new Error('ไม่รู้จักคำสั่ง');
}
function rpIx_(h, k){ var i = h.indexOf(RP_COL[k]); return i >= 0 ? i : k === 'rr' ? dvIdx_(h, ['อัตราการหายใจ']) : -1; }   // อนุสาวรีย์สะกดหัวคอลัมน์หายใจต่างไป
function rpK_(s){ return String(s || '').replace(/\s+/g, ''); }
function rpDay_(v){ var d = v instanceof Date ? v : dvDate_(v); return d ? dvYmd_(d) : ''; }
function rpYmdOk_(s){ s = String(s || ''); if (!/^20\d\d-\d\d-\d\d$/.test(s)) throw new Error('วันที่ไม่ถูกต้อง'); return s; }
function rpDate_(ymd){ var p = ymd.split('-'); return dvDate_(Number(p[1]) + '/' + Number(p[2]) + '/' + p[0]); }
function rpToday_(){ return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
/* วันของรอบ = วันของเวรกลางวัน · เวรกลางคืนลงวันที่เช้าวันถัดไป (ตรงกับแอปและตัวส่ง) */
function rpCycle_(req){ var d = rpYmdOk_(req.day), t = rpToday_(), n = Math.round((new Date(t) - new Date(d)) / 864e5); if (n < 0 || n > 7) throw new Error('เลือกได้ย้อนหลังไม่เกิน 7 วัน'); return {D: d, N: dvAddDay_(d, 1), back: n}; }
function rpShift_(v){ v = String(v || ''); return /Day/i.test(v) ? 'D' : /Night/i.test(v) ? 'N' : ''; }

/* แถวรายงานของรอบ (อ่านท้ายแท็บ) */
function rpRows_(sh, h, cyc, tail){
  var last = sh.getLastRow(); if (last < 2) return [];
  var iN = h.indexOf('ชื่อคนไข้'), iD = h.indexOf('Date'), iS = h.indexOf('รายงาน(Day/Night)'), st = Math.max(2, last - tail + 1), v = sh.getRange(st, 1, last - st + 1, h.length).getValues(), out = [], bm = {}, iB = h.indexOf(RP_COL.bm);
  v.forEach(function(r, i){ var n = String(r[iN] || '').trim(); if (!n) return; var d = rpDay_(r[iD]), s = rpShift_(r[iS]);
    if (iB >= 0 && r[iB]){ var b = rpDay_(r[iB]), k = rpK_(n); if (b && b <= cyc.N && (!bm[k] || b > bm[k])) bm[k] = b; }
    if (s && d === cyc[s]) out.push({n: n, s: s, row: st + i, f: rpObj_(h, r)}); });
  out.bm = bm; return out;
}
function rpObj_(h, r){ var o = {}; Object.keys(RP_COL).forEach(function(k){ var c = rpIx_(h, k); if (c < 0) return; var v = r[c];
  if (k === 'hair' || k === 'bm' || k === 'nail') v = v ? rpDay_(v) || String(v) : ''; else if (k === 'nm') v = v === true || /^true$/i.test(String(v)) ? 1 : 0; else v = v == null ? '' : v instanceof Date ? dvYmd_(v) : typeof v === 'number' ? v : String(v).trim();
  if (v !== '' && v !== 0 || v === 0 && k !== 'nm' && typeof v === 'number') o[k] = v; }); return o; }
function rpFp_(f){ var s = Object.keys(f || {}).sort().map(function(k){ return k + ':' + f[k]; }).join('|'), x = 7; for (var i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) | 0; return (x >>> 0).toString(36); }

/* อ่านคอลัมน์เวลาท้ายแท็บก่อน แล้วอ่านเฉพาะแถวที่ใช้ (เร็วกว่าอ่านทีละ 1,500 แถวทุกคอลัมน์) */
function rpTail_(sh, cols, dc, cut, ck){
  var last = sh.getLastRow(); if (last < 2) return []; var n = 700, st, a, v, C = ck ? CacheService.getScriptCache() : null, kp = ck ? Number(C.get(ck) || 0) : 0;
  if (kp > 1 && kp <= last){ st = Math.max(2, kp - 40); a = 0; } else {   // จำแถวเริ่มของรอบนี้ไว้ (แถวเพิ่มต่อท้ายเสมอ) เผื่อถูกลบ 40 แถว
  do { st = Math.max(2, last - n + 1); v = sh.getRange(st, dc + 1, last - st + 1, 1).getValues(); a = -1; for (var i = 0; i < v.length; i++){ var d = dvDate_(v[i][0]); if (d && d.getTime() >= cut){ a = i; break; } } n *= 3; } while (a === 0 && st > 2 && n < 9000);
  if (a < 0) return []; if (ck) try{ C.put(ck, String(st + a), 1800); }catch(e){} }
  cols = cols.filter(function(c){ return c >= 0; }); var lo = Math.min.apply(null, cols), hi = Math.max.apply(null, cols), pad = new Array(lo);
  return sh.getRange(st + a, lo + 1, last - st - a + 1, hi - lo + 1).getValues().map(function(r){ return pad.concat(r); });
}
/* ค่าที่แอปเติมให้อัตโนมัติ (สูตร Initial value ของแอป) สร้างจากที่น้องบันทึกระหว่างเวร
   แอปนับย้อนจากเวลาที่กดเปิดฟอร์ม · เว็บยึดปลายเวร เพื่อให้ลงช้าก็ได้ค่าของเวรนั้น ไม่ปนเวรถัดไป */
function rpHeadC_(sh, tab){ var c = CacheService.getScriptCache(), k = 'rphd:' + BRANCH + ':' + tab, g = c.get(k); if (g) try{ return JSON.parse(g); }catch(e){} var h = dvHead_(sh); try{ c.put(k, JSON.stringify(h), 600); }catch(e){} return h; }
/* 31/12/69 ญาติทักว่าสัญญาณชีพ 2 เวรเหมือนกัน: เวรดึกเคยหยิบค่าที่วัดตั้งแต่ 07:30 (เวรเช้า) และเวรเช้าหยิบของคืนก่อน → แต่ละเวรใช้เฉพาะค่าที่วัดในเวรนั้น
   [เวร, เริ่ม, จบ, เริ่มของน้ำตาล] นาทีนับจากเที่ยงคืนของวันรอบ: เช้า 07:30-19:00 · ดึก 19:00-07:30 (รอบวัดจริง 15-19 น. และ 04-07 น.) */
var RP_WIN = [['D', 450, 1140, 420], ['N', 1140, 1890, 1110]], RP_VS = ['sys', 'dia', 'pr', 'rr', 'o2', 't'], RP_MUST = ['sys', 'dia', 'pr', 'rr', 'o2'];
function rpMinOf_(cyc, d){ var s = Utilities.formatDate(d, DVTZ, 'yyyy-MM-dd HH:mm'); return Math.round((new Date(s.slice(0, 10) + 'T00:00:00Z').getTime() - new Date(cyc.D + 'T00:00:00Z').getTime()) / 6e4) + Number(s.slice(11, 13)) * 60 + Number(s.slice(14, 16)); }
function rpNow_(){ var x = naNowTxt_(); return {d: x.slice(0, 10), m: Number(x.slice(11, 13)) * 60 + Number(x.slice(14, 16))}; }
function rpNoVs_(o){ return !o.nm && !o.away && RP_MUST.every(function(k){ return o[k] === '' || o[k] == null; }); }
/* เวรยังไม่จบ = ลงรายงานก่อนวัดได้ (วัดแล้วค่าเข้ารายงานเอง) · date = วันที่ในแถวรายงาน */
function rpOpen_(s, date){ var n = rpNow_(); return n.d < date || n.d === date && n.m < (s === 'N' ? 450 : 1140); }

function rpPre_(ss, cyc, pt){   // pt 2 = อาหาร+พลิกตัว · 3 = สัญญาณชีพ · 0 = รวม
  var tb = Date.now(), base = pt === 3 ? null : naBase_(); if (!base && pt !== 3){ try{ naZone_({}); base = naBase_(); }catch(e){} }
  var tube = {}; ((base && base.people) || []).forEach(function(p){ if (p.tube) tube[rpK_(p.n)] = 1; });
  var T0 = Date.now(), tk = function(x){ (cyc.ms = cyc.ms || []).push(x + (Date.now() - T0)); }; tk('base' + (Date.now() - tb) + '/');
  var P = {}, day0 = new Date(cyc.D + 'T00:00:00Z').getTime(), cut = new Date(cyc.D + 'T00:00:00+07:00').getTime() - 20 * 36e5;
  var get = function(n){ var k = rpK_(n); return P[k] || (P[k] = {sl: [[], [], [], [], [], [], [], []], v: {D: {}, N: {}}, m: {D: [], N: []}, io: {D: null, N: null}}); };
  var mm = function(d){ var s = Utilities.formatDate(d, DVTZ, 'yyyy-MM-dd HH:mm'); return Math.round((new Date(s.slice(0, 10) + 'T00:00:00Z').getTime() - day0) / 6e4) + Number(s.slice(11, 13)) * 60 + Number(s.slice(14, 16)); };
  var add = function(L, m, x){ if (!L.some(function(y){ return y[1] === x && Math.abs(y[0] - m) <= 10; })) L.push([m, x]); };   // เรื่องเดียวกันห่างไม่เกิน 10 นาที = กดซ้ำ เหลือครั้งเดียว
  var slTx = function(L){ return L.map(function(y, i){ return [y[0], i, y[1]]; }).sort(function(a, b){ return a[0] - b[0] || a[1] - b[1]; }).map(function(y){ var t = ((y[0] % 1440) + 1440) % 1440; return ('0' + Math.floor(t / 60)).slice(-2) + '.' + ('0' + t % 60).slice(-2) + ' ' + y[2]; }).join(', '); };   // เรียงตามเวลาจริง (Note 27/12/69) หน้าเว็บรวม 2 ชุดด้วย naRpSlJ
  var slot = function(m){ return m < 420 || m >= 1860 ? -1 : Math.floor((m - 420) / 180); };
  var each = function(tab, cols, dc, fn){ if (pt && (pt === 3) !== (tab === 'Vitals_Log')) return; var sh = ss.getSheetByName(tab); if (!sh) return; var h = rpHeadC_(sh, tab), ix = cols.map(function(c){ return h.indexOf(c); }), id = h.indexOf(dc); if (id < 0) return;
    var rows = []; rpTail_(sh, ix.concat([id]), id, cut, 'rpst:' + BRANCH + ':' + tab + ':' + cyc.D).forEach(function(r){ var d = dvDate_(r[id]); if (!d) return; var m = mm(d); if (m < -720 || m > 2160) return; rows.push([m, ix.map(function(i){ return i >= 0 ? r[i] : ''; })]); });
    rows.sort(function(a, b){ return a[0] - b[0]; }); rows.forEach(function(x){ var n = String(x[1][0] || '').trim(); if (n) fn(n, x[0], x[1]); }); tk(tab.slice(0, 4)); };
  each('Meal_Log', ['ชื่อคนไข้', 'มื้อ', 'ทานได้', 'ฟีดได้'], 'เวลาบันทึก', function(n, m, r){ var p = get(n), q = slot(m), e = String(r[2] || '').trim(), f = String(r[3] || '').trim(), meal = String(r[1] || '').trim();
    if (q >= 0) add(p.sl[q], m, tube[rpK_(n)] || f ? 'ฟีดอาหารมื้อ' + meal + (f ? ' (' + f + ')' : e ? ' (' + e + ')' : '') : 'ทานอาหารมื้อ' + meal + (e ? ' (' + e + ')' : ''));
    var s = m >= 420 && m < 1140 ? 'D' : m >= 1140 && m < 1890 ? 'N' : ''; if (s) p.m[s].push([e, f]); });
  each('Turning_Log', ['ชื่อคนไข้', 'ท่า'], 'เวลาบันทึก', function(n, m, r){ var q = slot(m), t = String(r[1] || '').trim(); if (q >= 0) add(get(n).sl[q], m, !t || t === 'พลิกทั้งโซน' ? 'พลิกตะแคงตัว' : 'พลิกตัว' + t.split(' (')[0]); });
  var VC = {sys:'ความดันบน', dia:'ความดันล่าง', pr:'ชีพจร', rr:'หายใจ', o2:'ออกซิเจน', t:'อุณหภูมิ', dtx:'น้ำตาล DTX', win:'น้ำเข้า (ml)', wout:'น้ำออก (ml)'}, vk = Object.keys(VC);
  each('Vitals_Log', ['ชื่อคนไข้', 'เวร I/O'].concat(vk.map(function(k){ return VC[k]; })), 'เวลาวัด', function(n, m, r){
    var p = get(n), o = {}; vk.forEach(function(k, i){ o[k] = dvNum_(r[i + 2]); }); var q = slot(m), any = o.sys != null || o.pr != null || o.o2 != null || o.t != null;
    if (q >= 0) add(p.sl[q], m, any && o.dtx != null ? 'วัดสัญญาณชีพ/เจาะน้ำตาล' : o.dtx != null ? 'เจาะน้ำตาล' : 'วัดสัญญาณชีพ');
    RP_WIN.forEach(function(w){ ['sys', 'dia', 'pr', 'rr', 'o2', 't'].forEach(function(k){ if (o[k] != null && m >= w[1] && m < w[2]){ p.v[w[0]][k] = o[k]; p.v[w[0]].at = m; } }); if (o.dtx != null && m >= w[3] && m < w[2]) p.v[w[0]].dtx = o.dtx; });
    if (o.win || o.wout){   // กติกาเดียวกับตัวส่ง (ioShiftSum_): ปุ่มเวร I/O ก่อน · ไม่มีปุ่ม 09:00–20:59 = เวรเช้า
      var tag = String(r[1] || ''), hr = ((Math.floor(m / 60) % 24) + 24) % 24, dd = Math.floor(m / 1440), isD = /เช้า|กลางวัน|Day/i.test(tag) ? true : /ดึก|กลางคืน|Night/i.test(tag) ? false : hr >= 9 && hr < 21;
      var s = isD ? (dd === 0 ? 'D' : '') : ((hr >= 12 ? dd + 1 : dd) === 1 ? 'N' : ''); if (s){ p.io[s] = p.io[s] || [0, 0]; p.io[s][0] += o.win || 0; p.io[s][1] += o.wout || 0; } } });
  var out = {}; Object.keys(P).forEach(function(k){ var p = P[k], one = function(s){ var f = {}, a = s === 'D' ? 0 : 4; for (var i = a; i < a + 4; i++) if (p.sl[i].length) f['s' + (i + 1)] = slTx(p.sl[i]);
      ['sys', 'dia', 'pr', 'rr', 'o2', 't', 'dtx'].forEach(function(x){ if (p.v[s][x] != null) f[x] = p.v[s][x]; }); if (p.v[s].at != null) f._at = p.v[s].at; if (p.io[s]){ f.win = p.io[s][0]; f.wout = p.io[s][1]; }
      var fo = rpFood_(p.m[s]); if (fo) f.food = fo; return f; }; out[k] = {D: one('D'), N: one('N')}; });
  return out;
}
function rpFood_(a){ var fd = a.map(function(x){ return x[1]; }).filter(String), e = a.map(function(x){ return x[0]; }).filter(String), has = function(L, v){ return L.some(function(x){ return x.split(' (')[0] === v; }); };
  if (fd.length) return has(fd, 'ฟีดไม่ครบ') || has(fd, 'งดฟีด') ? 'ฟีดได้น้อยกว่าปกติ' : 'ฟีดได้ปกติ';
  if (!e.length) return '';
  if (has(e, 'ไม่ทาน') && !has(e, 'หมด') && !has(e, 'เกินครึ่ง') && !has(e, 'ครึ่งหนึ่ง') && !has(e, 'น้อยกว่าครึ่ง')) return 'ปฎิเสธการทานอาหาร';
  return has(e, 'ครึ่งหนึ่ง') || has(e, 'น้อยกว่าครึ่ง') || has(e, 'ไม่ทาน') ? 'ทานได้น้อยกว่าปกติ' : 'ทานได้ปกติ'; }

/* รายการทั้งสาขาของรอบเดียว: แถวจริง (แอป/เว็บ) + ค่าที่ระบบเติมให้ + ใครตรวจแล้ว */
function rpList_(req){   // part 1 = แถวรายงานจริง · part 2/3 = ค่าที่เติมให้ (หน้าเว็บเรียก 3 ส่วนพร้อมกัน)
  var cyc = rpCycle_(req), part = Number(req.part) || 0, o = {ok: true, day: cyc.D, night: cyc.N, today: rpToday_(), ms: []}, t0 = Date.now(), ss = dvSS_(), tk = function(){ o.ms.push(Date.now() - t0); };
  if (part !== 2){
    var sh = ss.getSheetByName(RP_TAB), h = dvHead_(sh), rows = rpRows_(sh, h, cyc, 450 + cyc.back * 130), R = {};
    rows.forEach(function(x){ var k = rpK_(x.n), q = R[k] = R[k] || {}, was = q[x.s]; q[x.s] = {f: x.f, fp: rpFp_(x.f), dup: was ? (was.dup || 1) + 1 : undefined}; });   // แถวล่างสุดชนะ เหมือนตัวส่ง
    var lg = rpLogRead_(cyc); o.rows = R; o.bm = rows.bm || {}; o.web = lg.web; o.chk = lg.chk; o.at = naNowTxt_(); o.E = {food: RP_FOOD, ke: RP_KE, sleep: RP_SLEEP, mood: RP_MOOD}; tk(); }
  if (part !== 1){ var pk = 'rppre5:' + BRANCH + ':' + cyc.D + ':' + part, pre = req.fresh ? null : dvCGet_(pk); if (!pre){ pre = rpPre_(ss, cyc, part); naCPut_(pk, pre, 120); } o.pre = pre; if (cyc.ms) o.ms.push(cyc.ms.join(' ')); tk(); }
  return o;
}
function rpLogSheet_(mk){ var s = ss_(), sh = s.getSheetByName(RP_LOG); if (!sh && mk){ sh = s.insertSheet(RP_LOG); sh.getRange(1, 1, 1, 8).setValues([['เวลา', 'สาขา', 'รอบ (วันของเวรเช้า)', 'เวร', 'ชื่อคนไข้', 'ทำอะไร', 'โดย', 'รหัสข้อมูล']]); sh.getRange('A:H').setNumberFormat('@'); } return sh; }
function rpLogRead_(cyc){
  var o = {web: {}, chk: {}}, sh = rpLogSheet_(0); if (!sh || sh.getLastRow() < 2) return o;
  var n = sh.getLastRow(), st = Math.max(2, n - 1500);
  sh.getRange(st, 1, n - st + 1, 8).getDisplayValues().forEach(function(r){ if (r[1] !== BRANCH || r[2] !== cyc.D) return; var k = rpK_(r[4]);
    if (r[5] === 'ตรวจแล้ว') o.chk[k] = [r[6], r[0].slice(11, 16), r[7]]; else if (r[5] === 'ยกเลิกตรวจ') delete o.chk[k]; else { o.web[k] = o.web[k] || {}; o.web[k][r[3]] = [r[5], r[6], r[0].slice(11, 16)]; } });
  return o;
}
function rpLogAdd_(rows){ if (!rows.length) return; var sh = rpLogSheet_(1); sh.getRange(sh.getLastRow() + 1, 1, rows.length, 8).setValues(rows); }

/* ลง/แก้รายงาน 1 คน 1 เวร · มีแถวอยู่แล้ว (จากแอปหรือเว็บ) = แก้แถวนั้น ไม่เพิ่ม */
function rpClean_(f, s, date){
  var o = {}, has = function(k){ return Object.prototype.hasOwnProperty.call(f, k); }, el = function(v, L){ var a = (Array.isArray(v) ? v : String(v || '').split(' , ')).map(function(x){ return String(x).trim(); }).filter(String); a.forEach(function(x){ naPick_(x, L); }); return a.join(' , '); };
  Object.keys(RP_NUM).forEach(function(k){ if (has(k)) o[k] = naNum_(f[k], RP_NUM[k][0], RP_NUM[k][1]); });
  for (var i = 1; i <= 8; i++) if (has('s' + i)) o['s' + i] = naNote_(f['s' + i]);
  ['ev', 'enema'].forEach(function(k){ if (has(k)) o[k] = naNote_(f[k]); });
  ['hair', 'bm', 'nail'].forEach(function(k){ if (has(k)) o[k] = f[k] ? rpYmdOk_(f[k]) : ''; if (o[k] && o[k] > rpToday_()) throw new Error('วันที่ล่าสุดต้องไม่เกินวันนี้'); });
  if (has('food')) o.food = f.food ? naPick_(f.food, RP_FOOD) : ''; if (has('ke')) o.ke = el(f.ke, RP_KE); if (has('sleep')) o.sleep = f.sleep ? naPick_(f.sleep, RP_SLEEP) : ''; if (has('mood')) o.mood = f.mood ? naPick_(f.mood, RP_MOOD) : '';
  if (has('nm')) o.nm = f.nm ? 1 : 0; if (has('away')) o.away = f.away ? RP_AWAY : '';
  return o;
}
/* วันที่ต้องลงน้ำหนัก: พระราม 3 = จันทร์ที่ 1 และ 3 ของเดือน (Note 27/12/69) · สาขาอื่น = ทุกวันจันทร์ ตั้งแต่ 29/12/69 (เดิมวันอาทิตย์) */
function rpWtDay_(ymd){ var w = new Date(ymd + 'T12:00:00Z').getUTCDay(), n = Math.ceil(Number(ymd.slice(8)) / 7); return BRANCH === 'Rama3' ? w === 1 && (n === 1 || n === 3) : ymd < '2026-12-29' ? w === 0 : w === 1; }
function rpNeed_(o, s, date){   // ช่องบังคับตามฟอร์มแอป
  if (o.away) return '';
  if (!o.ke) return 'เลือกเหตุการณ์สำคัญ (ไม่มี ก็กด "ไม่มี")'; if (o.ke !== 'ไม่มี' && !o.ev) return 'เขียนบันทึกเหตุการณ์ด้วย'; if (/ไม่มี/.test(o.ke) && o.ke !== 'ไม่มี') return 'เลือก "ไม่มี" พร้อมเหตุการณ์อื่นไม่ได้';
  if (!o.food) return 'เลือกปริมาณอาหารที่ทาน';
  if (!o.nm && !(rpNoVs_(o) && rpOpen_(s, date))){ var L = {pr:'ชีพจร', rr:'หายใจ', sys:'ความดันบน', dia:'ความดันล่าง', o2:'ออกซิเจน'}; for (var k in L) if (o[k] === '' || o[k] == null) return 'ยังไม่มี' + L[k] + ' (วัดก่อน หรือติ๊ก "ไม่ได้วัด")'; }
  if (s === 'N'){ if (!o.bm) return 'ใส่วันที่ถ่ายล่าสุด'; if (!o.sleep) return 'เลือกการนอน'; if (!o.mood) return 'เลือกอารมณ์'; }
  else if (!o.wt && !o.wx && rpWtDay_(date)) return 'วันนี้ต้องลงน้ำหนัก';
  return '';
}
function rpSave_(me, req){
  var cyc = rpCycle_(req), s = req.shift === 'N' ? 'N' : 'D', date = cyc[s], name = String(req.name || '').trim(), k = rpK_(name);
  if (!name) throw new Error('เลือกผู้รับบริการก่อน'); if (date > rpToday_()) throw new Error('รายงานเวรดึกลงได้หลังเที่ยงคืน (วันที่ตอนเช้า เหมือนในแอป)');
  var zone = '', b = naBase_() || (naZone_({}), naBase_()), pp = ((b && b.people) || []).filter(function(p){ return p.n === name; })[0];
  if (pp) zone = pp.z; else if (name === RP_TEST) zone = 'ทดสอบระบบ'; else throw new Error('ไม่พบชื่อนี้ในรายชื่อผู้รับบริการ');
  var o = rpClean_(req.f || {}, s, date), who = naWho_(me), lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    var sh = dvSS_().getSheetByName(RP_TAB), h = dvHead_(sh), ex = rpRows_(sh, h, cyc, 500 + cyc.back * 130).filter(function(x){ return x.s === s && rpK_(x.n) === k; }), cur = ex[ex.length - 1], at = naNowTxt_();
    if (cur && (!req.fp || req.fp !== rpFp_(cur.f))) return {ok: true, conflict: 1, f: cur.f, fp: rpFp_(cur.f)};   // มีคนลงไว้แล้ว/แก้ไปแล้ว ให้ดูของเดิมก่อน ไม่ทับ
    if (!cur && req.fp) return {ok: true, gone: 1};
    var cell = function(key, v){ return v === '' ? '' : key === 'nm' ? !!v : key === 'hair' || key === 'bm' || key === 'nail' ? rpDate_(v) : v; };
    var full = {}; Object.keys((cur && cur.f) || {}).forEach(function(x){ full[x] = cur.f[x]; }); Object.keys(o).forEach(function(x){ full[x] = o[x]; });
    var wx = s === 'D' && !!(req.f || {}).wx && !full.wt, wxT = wx ? ' · ชั่งไม่ได้' : ''; full.wx = wx;   // ชั่งไม่ได้ (ติดเตียง) (Note 27/12/69): น้ำหนักเว้นว่าง จำไว้ในช่อง ทำอะไร ของบันทึกเว็บ
    var need = rpNeed_(full, s, date); if (need) throw new Error(need);
    var act = 'ลงใหม่' + wxT;
    if (cur){ act = 'แก้' + wxT; var ch = []; Object.keys(o).forEach(function(x){ var c = rpIx_(h, x), a = cur.f[x] == null ? '' : cur.f[x]; if (c < 0 || String(a) === String(o[x]) || (x === 'nm' && !a && !o[x])) return; ch.push([RP_COL[x], c, a, o[x], x]); });
      if (!ch.length && !wx) return {ok: true, same: 1};
      ch.forEach(function(x){ sh.getRange(cur.row, x[1] + 1).setValue(cell(x[4], x[3])); });
      if (ch.length) naEditLog_(me, RP_TAB, name + ': ' + date + ': ' + s, name, ch);
    } else {
      var row = h.map(function(){ return ''; }), put = function(c, v){ var i = h.indexOf(c); if (i >= 0) row[i] = v; }, last = sh.getLastRow();
      put('ชื่อคนไข้', name); put('Zone', zone); put('Date', rpDate_(date)); put('รายงาน(Day/Night)', RP_SH[s]); put(RP_COL.nm, false);
      Object.keys(o).forEach(function(x){ var c = rpIx_(h, x); if (c >= 0) row[c] = cell(x, o[x]); });
      if (last >= sh.getMaxRows()) sh.insertRowsAfter(last, 50);
      if (last > 1) sh.getRange(last, 1, 1, h.length).copyTo(sh.getRange(last + 1, 1, 1, h.length), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
      sh.getRange(last + 1, 1, 1, row.length).setValues([row]);
    }
    rpLogAdd_([[at, BRANCH, cyc.D, s, name, act, who, '']]); dvCDel_('dcl1:' + BRANCH);
    SpreadsheetApp.flush(); if (rpNoVs_(full)) try{ rpFill_(me, sh, h, cyc, s, name); }catch(e){}   // วัดไปแล้วระหว่างเปิดฟอร์มค้างไว้
    var nf = rpObj_(h, sh.getRange(cur ? cur.row : last + 1, 1, 1, h.length).getValues()[0]);
    return {ok: true, act: act, f: nf, fp: rpFp_(nf), by: who, at: at.slice(11, 16)};
  } finally { lock.releaseLock(); }
}
/* เติม/อัปเดตสัญญาณชีพในรายงานที่ลงไว้แล้ว ด้วยค่าที่วัดจริงของเวรนั้น (ค่าล่าสุดชนะ เหมือนตอนเติมให้ครั้งแรก)
   ช่องว่าง = เติม · ช่องที่มีค่า = เปลี่ยนเฉพาะเมื่อทั้งชุดเป็นค่าที่ระบบเคยดึงมา ถ้าน้องพิมพ์เองไม่แตะ · เคยติ๊ก "ไม่ได้วัด" แล้วมาวัด = เอาติ๊กออก */
function rpFill_(me, sh, h, cyc, s, name){
  var k = rpK_(name), ex = rpRows_(sh, h, cyc, 580).filter(function(x){ return x.s === s && rpK_(x.n) === k; }), cur = ex[ex.length - 1]; if (!cur || cur.f.away) return 0;
  var vs = dvSS_().getSheetByName('Vitals_Log'), vh = dvHead_(vs), id = vh.indexOf('เวลาวัด'), iN = vh.indexOf('ชื่อคนไข้'), C = {sys:'ความดันบน', dia:'ความดันล่าง', pr:'ชีพจร', rr:'หายใจ', o2:'ออกซิเจน', t:'อุณหภูมิ', dtx:'น้ำตาล DTX'}, ks = Object.keys(C), w = RP_WIN[s === 'D' ? 0 : 1], L = [];
  if (id < 0 || iN < 0) return 0;
  rpTail_(vs, ks.map(function(x){ return vh.indexOf(C[x]); }).concat([id, iN]), id, new Date(cyc.D + 'T00:00:00+07:00').getTime() - 20 * 36e5).forEach(function(r){ if (rpK_(r[iN]) !== k) return; var d = dvDate_(r[id]); if (!d) return; var o = {m: rpMinOf_(cyc, d)}; ks.forEach(function(x){ var i = vh.indexOf(C[x]); o[x] = i < 0 ? null : dvNum_(r[i]); }); L.push(o); });
  L.sort(function(a, b){ return a.m - b.m; });
  var want = {}; L.forEach(function(o){ ks.forEach(function(x){ if (o[x] != null && o.m >= (x === 'dtx' ? w[3] : w[1]) && o.m < w[2]) want[x] = o[x]; }); });
  var has = function(x){ return cur.f[x] != null && cur.f[x] !== ''; }, from = function(x){ return !has(x) || L.some(function(o){ return o[x] != null && Number(o[x]) === Number(cur.f[x]); }); }, auto = RP_VS.every(from), ch = [];
  ks.forEach(function(x){ var c = rpIx_(h, x); if (c < 0 || want[x] == null || has(x) && (Number(cur.f[x]) === want[x] || !(x === 'dtx' ? from(x) : auto))) return; ch.push([RP_COL[x], c, has(x) ? cur.f[x] : '', want[x]]); });
  if (cur.f.nm && RP_MUST.some(function(x){ return want[x] != null; })){ var c = rpIx_(h, 'nm'); if (c >= 0) ch.push([RP_COL.nm, c, true, false]); }
  if (!ch.length) return 0;
  ch.forEach(function(x){ sh.getRange(cur.row, x[1] + 1).setValue(x[3]); }); SpreadsheetApp.flush();
  naEditLog_(me, RP_TAB, name + ': ' + cyc[s] + ': ' + s, name, ch.map(function(x){ return [x[0] + ' (จากการวัด)', x[1], x[2], x[3]]; })); dvCDel_('dcl1:' + BRANCH);
  return ch.length;
}
/* เรียกหลังบันทึกสัญญาณชีพจากหน้า NA (NaWork.gs) · พลาดตรงนี้ต้องไม่ทำให้การบันทึกค่าที่วัดล้ม */
function rpAfterVs_(me, name, res){
  try{ if (!res || !res.ok) return res; var n = rpNow_(), s = n.m >= 450 && n.m < 1140 ? 'D' : 'N'; name = String(name || '').trim();
    var cyc = {D: s === 'N' && n.m < 450 ? dvAddDay_(n.d, -1) : n.d}; cyc.N = dvAddDay_(cyc.D, 1); [0, 3].forEach(function(p){ dvCDel_('rppre5:' + BRANCH + ':' + cyc.D + ':' + p); });
    if (!name || cyc[s] > n.d) return res;   // ก่อนเที่ยงคืนยังลงรายงานเวรดึกไม่ได้
    var lock = LockService.getScriptLock(); lock.waitLock(15000); try{ var sh = dvSS_().getSheetByName(RP_TAB); res.rp = rpFill_(me, sh, dvHead_(sh), cyc, s, name); } finally { lock.releaseLock(); }
  }catch(e){ console.warn('rpAfterVs_ ' + e); }
  return res;
}
/* ตรวจแล้ว = เครื่องหมายให้ทีมเห็นเท่านั้น ไม่กั้นการส่ง 09:10 */
function rpCheck_(me, req){
  var cyc = rpCycle_(req), off = req.off ? 1 : 0, who = naWho_(me), at = naNowTxt_(), it = (req.items || []).slice(0, 80).map(function(x){ return [at, BRANCH, cyc.D, '', String(x.n || '').trim().slice(0, 80), off ? 'ยกเลิกตรวจ' : 'ตรวจแล้ว', who, String(x.fp || '').replace(/[^\w\-]/g, '').slice(0, 30)]; }).filter(function(r){ return r[4]; });
  var lock = LockService.getScriptLock(); lock.waitLock(20000); try{ rpLogAdd_(it); } finally { lock.releaseLock(); }
  return {ok: true, n: it.length, by: who, at: at.slice(11, 16)};
}

/* แจ้งลา → แท็บเดียวกับแอป (ศรีนครินทร์ Schedul_LeaveNA · พระราม 3 Schedul_NALEAVE) */
function rpLvSheet_(){ var ss = dvSS_(), nm = ['Schedul_LeaveNA', 'Schedul_NALEAVE']; for (var i = 0; i < nm.length; i++){ var s = ss.getSheetByName(nm[i]); if (s) return s; }
  var all = ss.getSheets(); for (var j = 0; j < all.length; j++) if (/leave/i.test(all[j].getName())) return all[j]; throw new Error('สาขานี้ยังไม่มีแท็บบันทึกการลา'); }
function rpLvRow_(r, I){ return {id: String(r[I.id] || ''), n: String(r[I.n] || ''), t: String(r[I.t] || ''), a: rpDay_(r[I.a]), b: rpDay_(r[I.b]), st: String(r[I.st] || ''), why: String(r[I.why] || '')}; }
function rpLvI_(h){ return {id: h.indexOf('Log ID'), n: h.indexOf('Name'), t: h.indexOf('รายละเอียด'), a: h.indexOf('วันที่ลา'), b: h.indexOf('ลาถึงวันที่'), st: h.indexOf('Approve/Cancel'), why: h.indexOf('สาเหตุการยกเลิก')}; }
function rpLeave_(me){
  var sh = rpLvSheet_(), h = dvHead_(sh), I = rpLvI_(h), n = sh.getLastRow(), t = rpToday_(), from = dvAddDay_(t, -7), out = [];
  if (n > 1) sh.getRange(2, 1, n - 1, h.length).getValues().forEach(function(r){ if (!r[I.id]) return; var o = rpLvRow_(r, I); if ((o.b > o.a ? o.b : o.a) >= from) out.push(o); });
  out.sort(function(x, y){ return x.a < y.a ? -1 : x.a > y.a ? 1 : 0; });
  return {ok: true, me: naWho_(me), all: me.approver ? 1 : 0, today: t, list: out, staff: naStaffAll_()};
}
function rpLeaveAdd_(me, req){
  var a = rpYmdOk_(req.a), b = rpYmdOk_(req.b || req.a), t = rpToday_(), n = String(req.name || naWho_(me)).trim().slice(0, 40), why = naNote_(req.t);
  if (a < t) throw new Error('วันที่ลาต้องไม่ผ่านมาแล้ว'); if (b < a) throw new Error('"ลาถึงวันที่" ต้องไม่ก่อนวันที่ลา'); if (new Date(b) - new Date(a) > 60 * 864e5) throw new Error('ลาเกิน 60 วัน ให้คุยกับหัวหน้าก่อน'); if (!why) throw new Error('ใส่เหตุผลการลา');
  if (!me.approver && n !== naWho_(me)) throw new Error('แจ้งลาได้เฉพาะชื่อตัวเอง');
  var id = naId_(req), lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{ var sh = rpLvSheet_(), h = dvHead_(sh), I = rpLvI_(h), last = sh.getLastRow(), row = h.map(function(){ return ''; });
    if (last > 1 && sh.getRange(2, 1, last - 1, h.length).getValues().some(function(r){ return String(r[I.id]) === id || (String(r[I.n]).trim() === n && rpDay_(r[I.a]) === a && rpDay_(r[I.b]) === b && !/^(cancel|no)$/i.test(String(r[I.st]))); })) return {ok: true, dup: 1};
    row[I.id] = id; row[I.n] = n; row[I.t] = why; row[I.a] = rpDate_(a); row[I.b] = rpDate_(b); row[I.st] = 'Approve';
    if (last >= sh.getMaxRows()) sh.insertRowsAfter(last, 50);
    if (last > 1) sh.getRange(last, 1, 1, h.length).copyTo(sh.getRange(last + 1, 1, 1, h.length), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
    sh.getRange(last + 1, 1, 1, row.length).setValues([row]); return {ok: true, id: id};
  } finally { lock.releaseLock(); }
}
function rpLeaveOff_(me, req){
  var id = String(req.lid || ''), why = naNote_(req.t); if (!id) throw new Error('ไม่พบรายการ'); if (!why) throw new Error('ใส่สาเหตุการยกเลิก');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{ var sh = rpLvSheet_(), h = dvHead_(sh), I = rpLvI_(h), v = sh.getRange(2, 1, Math.max(1, sh.getLastRow() - 1), h.length).getValues();
    for (var i = v.length - 1; i >= 0; i--) if (String(v[i][I.id]) === id){ if (!me.approver && String(v[i][I.n]).trim() !== naWho_(me)) throw new Error('ยกเลิกได้เฉพาะของตัวเอง'); sh.getRange(i + 2, I.st + 1).setValue('Cancel'); if (I.why >= 0) sh.getRange(i + 2, I.why + 1).setValue(why); return {ok: true}; }
    throw new Error('ไม่พบรายการนี้แล้ว');
  } finally { lock.releaseLock(); }
}
/* รันในหน้าแก้สคริปต์ (อ่านอย่างเดียว): เทียบค่าที่เว็บเติมให้กับแถวจริงจากแอป + จับเวลา · ไม่พิมพ์ชื่อผู้รับบริการ */
function rpProbeT(){ ['Rama3', 'Victory', 'Srinakarin', 'Rama3'].forEach(function(b){ BRANCH = b; DVTZ = TZ; var j = rpList_({day: dvAddDay_(rpToday_(), -1), fresh: 1}), ss = dvSS_(); console.log(b + ' ' + JSON.stringify(j.ms) + ' ' + ['Meal_Log', 'Turning_Log', 'Vitals_Log'].map(function(t){ var s = ss.getSheetByName(t); return s.getLastRow() + 'x' + s.getLastColumn(); }).join(' ')); }); }
function rpProbe(){
  ['Srinakarin', 'Rama3', 'Victory'].forEach(function(b){ BRANCH = b; DVTZ = TZ; [1, 2].forEach(function(back){
    var t0 = Date.now(), j = rpList_({day: dvAddDay_(rpToday_(), -back), fresh: 1}), ms = Date.now() - t0, S = {}, ex = [];
    Object.keys(j.rows).forEach(function(k){ ['D', 'N'].forEach(function(s){ var r = j.rows[k][s], q = (j.pre[k] || {D: {}, N: {}})[s]; if (!r || r.f.away) return;
      ['sys', 'dia', 'pr', 'rr', 'o2', 't', 'dtx', 'food', 'win', 'wout', 's1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'].forEach(function(c){ var a = r.f[c] == null ? '' : r.f[c], w = q[c] == null ? '' : q[c]; if (a === '' && w === '') return; var g = c.charAt(0) === 's' && c.length === 2 ? 'slot' + s : c, x = S[g] = S[g] || [0, 0, 0, 0];
        var same = String(a) === String(w) || (a !== '' && w !== '' && Number(a) === Number(w)); x[same ? 0 : a === '' ? 1 : w === '' ? 2 : 3]++; if (!same && ex.length < 14 && /^(slot|food|sys|t$)/.test(g)) ex.push(s + c + ' app=' + a + ' | web=' + w); }); }); });
    console.log(b + ' -' + back + ' ' + ms + 'ms ' + JSON.stringify(j.ms) + ' rows ' + Object.keys(j.rows).length + ' [เท่ากัน, แอปว่าง, เว็บว่าง, ต่างกัน] ' + JSON.stringify(S)); console.log(ex.join('\n')); }); });
}
