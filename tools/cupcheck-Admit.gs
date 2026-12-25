/**
 * Admit.gs — รับคนไข้ใหม่ / แก้ข้อมูล / แจ้งออก บนเว็บ /app/?adm (23/12/2569 คุณ Note เลือก "รับใหม่ + แก้ข้อมูล + แจ้งออก")
 * เขียนแท็บ Customer_Profile ของชีตสาขา ชุดเดียวกับปุ่ม + ในแอปสาขา (แอปยังใช้ได้เหมือนเดิม)
 *   - รหัส UWC ไม่ออกที่นี่: สคริปต์ UWC Sync (ทุก 5 นาที) เป็นคนออก และส่งต่อไประบบอื่นเหมือนรับจากแอป
 *   - ชื่อคนไข้คือคีย์ของแอปสาขา: ห้ามมีชื่อเดียวกัน 2 แถว คนเดิมกลับมาจึงใช้แถวเดิม (ได้รหัส UWC เดิม)
 *   - ย้ายสาขา: ปิดแถวสาขาเดิม แก้ทะเบียนกลาง และเพิ่ม BranchTransfers ให้ครบในครั้งเดียว
 *   - สร้าง รับกลับ ย้าย แจ้งออก = CS กับแอดมินเท่านั้น · พยาบาลแก้และยืนยันข้อมูลดูแล
 *   - แจ้งออก: เอาออกจากทุกระบบ บอกของที่ต้องคืนญาติ เก็บค่าเดิมไว้ยกเลิกได้ 7 วัน (แท็บ Web_แจ้งออก ในทะเบียนกลาง) · ไม่ลบประวัติ ไม่แตะบิล
 *   - ทุกช่องที่แก้ลง NA_EditLog (ค่าเดิม ค่าใหม่ ใคร เมื่อไร)
 * ติดตั้ง: เพิ่มไฟล์นี้ใน "UWC CupCheck API" แล้วเพิ่มบรรทัดนี้ใน na_() (NaWork.gs) ถัดจากบรรทัด amb
 *   if (sub === 'admit') return admit_(me, req, who);   // req.op = list | get | save | edit | out | undo | gone | ret | medon | status | aptset | photo | en
 */
var AD_REG = '1yZJqZWSzkHc9Fnn9eml-nsBcY-IsgGe0g8Owx3TflBU', AD_ROSTER = '19qxDa2K8VCp163fwa2BljBX2Y5RYvGFAir5vT5CJzZY';
var AD_CODE = {Rama3: 'RM3', Srinakarin: 'SRI', Victory: 'VIC'}, AD_CP = 'Customer_Profile';
var AD_ZONE = {Victory: ['Floor1-Share', 'Floor1-VIP', 'Floor2-Share', 'Floor2-VIP', 'Floor2-Phase2'], Srinakarin: ['Zone A', 'Zone B', 'Zone C'], Rama3: ['VIP', 'Floor1', 'Floor2', 'Floor3', 'Floor4', 'Floor5']};
var AD_FOOD = ['อาหารปกติ', 'อาหารอ่อน', 'อาหารทางสายยาง'];
var AD_CAU = ['🦯 เสี่ยงล้ม', '🩸 เลือดออกง่าย', '💧 จำกัดน้ำ', '🫁 ระวังสำลัก', '🦴 ระวังกระดูกหัก', '😷 ใส่แมสก่อนเข้าห้อง', '🔄 พลิกตัวทุก 2 ชม.', '🚫 ไม่ต้องพลิกตัว'];
var AD_FLAG = {fFood: 'ส่งรูปอาหารให้ญาติ', fMeal: 'รูปก่อนหลังทาน', fMed: 'ส่งรูปให้ยาให้ญาติ', fDtx: 'ส่งรูป DTX ให้ญาติ'};
var AD_WHY = ['กลับบ้าน', 'ย้ายไปศูนย์อื่น', 'อยู่โรงพยาบาลต่อ', 'เสียชีวิต', 'ครบกำหนดพักระยะสั้น', 'อื่นๆ'];
// ค่าที่แอปแต่ละสาขาเติมให้เองตอนกด + (อ่านจากนิยามแอป 23/12/2569)
var AD_DEF = {Srinakarin: {'Blood O2 %': 99, 'ค่าเฉลี่ยแพมเพิส': 264, 'ค่าเฉลี่ยถุงมือ': 200, 'DTX รอบวันนี้': 0},
  '*': {'BP SYS': 0, 'BP DIA': 0, 'HR': 0, 'Blood O2 %': 0, 'น้ำหนัก(kg.)': 0, 'ค่าเฉลี่ยแพมเพิส': 0, 'ค่าเฉลี่ยถุงมือ': 0, 'DTX รอบวันนี้': 0}};

function admit_(me, req, who){
  if (!me.approver) throw new Error('ดูและแก้ข้อมูลคนไข้ได้เฉพาะ CS พยาบาล และแอดมิน');
  var op = String(req.op || 'list'), boss = adBoss_(me, who);
  if (!boss && /^(save|out|stay|undo|ret|aptset)$/.test(op)) throw new Error('สร้างคนไข้ แจ้งออก และรับกลับ ทำได้เฉพาะ CS กับแอดมิน');
  if (op === 'list') return adList_(boss);
  if (op === 'gone') return adGone_();
  if (op === 'medon') return adMedOn_(me, req);
  if (op === 'undo') return adUndo_(me, req);
  if (op === 'ret') return adRet_(me, req);
  if (op === 'aptset') return adAptSet_(me, req);
  if (op === 'get') return adGet_(req);
  if (op === 'en') return Object.assign({ok: true}, adEn_(req.name));
  if (op === 'save') return adSave_(me, req);
  if (op === 'edit') return adEdit_(me, req);
  if (op === 'out') return adOut_(me, req);
  if (op === 'stay') return adStay_(me, req);
  if (op === 'status') return adStatus_(req);
  if (op === 'photo') return adPhoto_(me, req);
  throw new Error('ไม่รู้จักคำสั่ง ' + op);
}

/* ---------- ตัวช่วย ---------- */
// แท็บที่ไม่เหลือแถวว่างท้ายตาราง: เพิ่มแถวก่อนเขียน
function adRoom_(sh, n){ var need = sh.getLastRow() + n - sh.getMaxRows(); if (need > 0) sh.insertRowsAfter(sh.getMaxRows(), need); return sh; }
function adToday_(){ return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function adYmd_(v){ var d = dvDate_(v); return d ? Utilities.formatDate(d, DVTZ, 'yyyy-MM-dd') : /^\d{4}-\d\d-\d\d/.test(String(v)) ? String(v).slice(0, 10) : ''; }
function adMdy_(ymd){ var p = ymd.split('-'); return Number(p[1]) + '/' + Number(p[2]) + '/' + p[0]; }
// เทียบชื่อแบบเดียวกับ UWC Sync (ไม่ตัดคำนำหน้า) ใช้กับทะเบียนกลาง
function adNorm_(s){ return String(s || '').replace(/คุุณ/g, 'คุณ').replace(/[\s\u200b]/g, ''); }
function adSkel_(s){ return dvNorm_(adNorm_(s)).replace(/[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e.]/g, '').toLowerCase(); }
function adNear_(a, b){
  var x = adSkel_(a), y = adSkel_(b), i, j, d = []; if (!x || !y) return false; if (x === y) return true; if (Math.abs(x.length - y.length) > 2 || Math.min(x.length, y.length) < 6) return false;
  for (i = 0; i <= x.length; i++) d[i] = [i]; for (j = 1; j <= y.length; j++) d[0][j] = j;
  for (i = 1; i <= x.length; i++) for (j = 1; j <= y.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
  return d[x.length][y.length] <= 2;
}
// กันชีตแปลงห้อง 2/8 เป็นวันที่ เบอร์โทรเสียเลข 0 และข้อความกลายเป็นสูตร
function adTxt_(v){ v = String(v == null ? '' : v); return v && (/^[=+\-@']/.test(v) || /^[\d\s.,:\-\/]+$/.test(v) || /^\d+e\d+$/i.test(v)) ? "'" + v : v; }
function adStr_(v, n){ return ambStr_(v, n || 120); }
function adSkip_(n, z){ return /^(center|ส่วนกลาง)/i.test(n) || n === z; }
function adCP_(){ var sh = dvSS_().getSheetByName(AD_CP), v = sh.getDataRange().getValues(), h = v[0].map(function(x){ return String(x).trim(); });
  return {sh: sh, h: h, rows: v.slice(1).map(function(r, i){ var o = ambObj_(h, r); o._row = i + 2; o._n = String(o['ชื่อคนไข้'] || '').trim(); return o; }).filter(function(o){ return o._n; })}; }
function adReg_(){ var sh = SpreadsheetApp.openById(AD_REG).getSheetByName('Residents'), v = sh.getDataRange().getValues(), h = v[0].map(String);
  return {sh: sh, h: h, rows: v.slice(1).map(function(r, i){ var o = ambObj_(h, r); o._row = i + 2; return o; }).filter(function(o){ return o.ResidentID; })}; }
function adRegHit_(G, code, name){ var k = adNorm_(name); return G.rows.filter(function(o){ return o.Branch === code && (adNorm_(o['ชื่อในแอปสาขา']) === k || adNorm_(o['ชื่อ-สกุล']) === k); })[0] || null; }
function adRegDate_(v){ return v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd') : String(v || '').slice(0, 10); }
function adRegSet_(G, o, set){ Object.keys(set).forEach(function(k){ var c = G.h.indexOf(k); if (c >= 0) G.sh.getRange(o._row, c + 1).setValue(k === 'ห้อง/เตียง' ? adTxt_(set[k]) : set[k]); }); }
function adBust_(name){
  try{ CacheService.getScriptCache().removeAll(['naz7:' + BRANCH, 'naz8:' + BRANCH, dtKey_(name)]); }catch(e){}
  try{ dvCDel_('dvp3:' + BRANCH); }catch(e){} naMoreDel_();
}
function adFoodAl_(first){ var t = dvAlgText_(first); if (t.denyFood) return 'no'; return t.pos.some(function(s){ return DV_ALG_FOOD.test(s.slice(Math.max(0, s.indexOf('แพ้')))); }) ? 'yes' : ''; }
function adMiss_(o){
  var m = [], al = String(o['ยาที่แพ้'] || '').trim(), f = String(o['อาการคนไข้แรกรับ'] || ''), t = dvAlgText_(f);
  if ((!al || DV_ALG_SKIP.test(al)) && !t.deny && !t.pos.some(function(s){ return /แพ้\s*ยา/.test(s); })) m.push('แพ้ยา');
  if (!adFoodAl_(f)) m.push('แพ้อาหาร');
  if (!ambTel_(o.Phone)) m.push('เบอร์ญาติ'); if (!String(o['ญาติผู้ติดต่อ'] || '').trim()) m.push('ชื่อญาติ');
  if (!String(o['เลขห้อง'] || '').trim()) m.push('ห้อง'); if (!String(o.Upload || '').trim()) m.push('รูปคนไข้'); if (!String(o['ชื่อภาษาอังกฤษ'] || '').trim()) m.push('ชื่ออังกฤษ');
  return m;
}

/* ---------- ห้องและเตียง (คุณ Note 23/12: เลขเตียงใช้นับคนให้ครบตามชนิดห้อง ห้อง 4 คนจะมี 5 คนไม่ได้) ----------
   โซน: 'ห้อง:ต้นรหัส:จำนวนเตียง' → รหัสเตียง = ต้นรหัส + 01.. · จำนวนเตียง 0 = ห้องเดี่ยว ใช้ชื่อห้องเป็นรหัสเลย */
var AD_BED = {
  Victory: {'Floor1-Share': 'M1:M1-51:5 F1:F1-41:4 T1:T1-31:3 C1:C1-21:2', 'Floor1-VIP': 'O1:O1-41:4 V2:V2-21:2 V3:V3-21:2 V1:V1-11:1 V4:V4-11:1 P1:P1-11:1 P2:P2-11:1 P3:P3-11:1 P4:P4-11:1 P5:P5-11:1 P6:P6-11:1',
    'Floor2-Share': 'M2:M2-81:8 F2:F2-41:4 T2:T2-31:3 C2:C2-11:1', 'Floor2-VIP': 'U2:U2-31:3 U3:U3-31:3 U4:U4-31:3 W1:W1-21:2 W2:W2-21:2 U1:U1-11:1 P7:P7-11:1 P8:P8-11:1 Q1:Q1-11:1 Q2:Q2-11:1 R1:R1-11:1 R2:R2-11:1 R3:R3-11:1',
    'Floor2-Phase2': 'F3:F3-41:4 F4:F4-41:4 C3:C3-21:2 C4:C4-21:2 C5:C5-11:1 D1:D1-11:1 D2:D2-11:1 D3:D3-11:1'},
  Srinakarin: {'Zone A': 'E1:E1:8 E2:E2:8 F1:F1:4 F2:F2:4', 'Zone B': 'S1:S1:6 T1:T1:3 T2:T2:3 C3:C3:2 C4:C4:2', 'Zone C': 'C1:C1:2 C2:C2:2 D1::0 D2::0 D3::0 D4::0 D5::0 P1::0 P2::0 P3::0 P4::0 P5::0'},
  Rama3: {VIP: 'R1::0 R2::0 R3::0 R4::0 R5::0 V1::0 V2::0 V4::0 V301::0 V302::0', Floor1: 'C1:C1:2 S1:S1:2 R6::0 R7::0', Floor2: 'X2:X2:10 F2:F2:4 D201::0 D202::0 D203::0 D204::0 P201::0 P202::0',
    Floor3: 'X3:X3:10 F31:F31:4 F32:F32:4 F33:F33:4 C3:C3:4 P301::0 P302::0', Floor4: 'F41:F41:4 F42:F42:4 F43:F43:4 C401::0 D401::0 D402::0 D403::0 D404::0', Floor5: 'M5:M5:5 D501::0 P501::0 P502::0'}
};
function adBeds_(){ var Z = AD_BED[BRANCH], out = []; Object.keys(Z).forEach(function(z){ Z[z].split(' ').forEach(function(t){ var a = t.split(':'), n = Number(a[2]), L = []; if (!n) L = [a[0]]; for (var i = 1; i <= n; i++) L.push(a[1] + ('0' + i).slice(-2)); out.push({z: z, r: a[0], b: L}); }); }); return out; }
function adBedK_(v){ return String(v == null ? '' : v).trim().split(/\s+/)[0].toUpperCase(); }   // "F4201 ห้อง4เตียง…" → F4201
function adBedIn_(rm, k){ return rm.b.indexOf(k) >= 0 || k === rm.r; }                           // คนที่มีแค่ชื่อห้อง ยังไม่มีเลขเตียง ก็นับเป็นคนในห้องนั้น
/* ตรวจก่อนบันทึก: เตียงต้องมีอยู่จริง ว่าง และห้องยังไม่เต็ม · คืนโซนของเตียงนั้น */
function adBedChk_(C, bed, name){
  var k = adBedK_(bed); if (!k) return ''; var rm = adBeds_().filter(function(x){ return x.b.indexOf(k) >= 0; })[0]; if (!rm) throw new Error('ไม่มีเตียง ' + k + ' ในผังห้องของสาขานี้ เลือกจากเตียงที่ว่าง');
  var L = C.rows.filter(function(o){ return o['Active/Not'] === 'Active' && o._n !== name && !adSkip_(o._n, String(o.Zone || '').trim()) && adBedIn_(rm, adBedK_(o['เลขห้อง'])); }), own = L.filter(function(o){ return adBedK_(o['เลขห้อง']) === k; })[0];
  if (own) throw new Error('เตียง ' + k + ' มี ' + own._n + ' อยู่แล้ว เลือกเตียงอื่น'); if (L.length >= rm.b.length) throw new Error('ห้อง ' + rm.r + ' เต็มแล้ว (' + L.length + ' คน จาก ' + rm.b.length + ' เตียง) เลือกห้องอื่น'); return rm.z;
}
/* ---------- หน้าแรก: จองไว้ / เพิ่งเข้าพัก / ชื่อทั้งหมดสำหรับเช็กซ้ำ ---------- */
function adList_(boss){
  var C = adCP_(), G = adReg_(), today = adToday_(), cut = dvAddDay_(today, -21), code = AD_CODE[BRANCH], zones = AD_ZONE[BRANCH].slice(), ppl = [], old = [], book = [], fresh = [];
  C.rows.forEach(function(o){ var z = String(o.Zone || '').trim(), r = String(o['เลขห้อง'] || '').trim(), d = adYmd_(o['วันที่เข้าพัก']); if (adSkip_(o._n, z)) return;
    if (o['Active/Not'] !== 'Active') { old.push([o._n, d, r]); return; }
    if (z && zones.indexOf(z) < 0 && z !== 'ส่วนกลาง') zones.push(z);
    ppl.push([o._n, z, r, d]); if (d > today) book.push({n: o._n, z: z, r: r, d: d}); else if (d >= cut) fresh.push({n: o._n, z: z, r: r, d: d, miss: adMiss_(o)}); });
  var by = function(a, b){ return a.d.localeCompare(b.d); }; book.sort(by); fresh.sort(function(a, b){ return by(b, a); });
  var reg = G.rows.filter(function(o){ return o.Branch !== code; }).map(function(o){ return [String(o['ชื่อในแอปสาขา'] || o['ชื่อ-สกุล']), String(o.Branch), String(o.Status), String(o['ห้อง/เตียง'] || ''), adRegDate_(o['วันที่เข้าพัก']), adRegDate_(o['วันที่ออก']), String(o.ResidentID)]; });
  var apt = []; if (boss) try{ var act = ppl.map(function(x){ return x[0]; }); apt = adApt_().L.filter(function(x){ return x.s >= dvAddDay_(today, -21) && !act.some(function(n){ return dvNorm_(n) === dvNorm_(x.n) || adNear_(n, x.n); }); }).map(function(x){ return [x.n, x.s, x.u]; }); }catch(e){}
  var left = boss ? adLeft_(C, G).map(function(x){ return [x.o._n, x.d]; }) : [];
  return {ok: true, boss: boss ? 1 : 0, apt: apt, left: left, today: today, zones: zones, beds: adBeds_(), ppl: ppl, old: old, book: book, fresh: fresh, reg: reg, opt: {food: AD_FOOD, cau: AD_CAU.concat(BRANCH === 'Rama3' ? ['⛔ ไม่ต้องลงระบบ'] : []), rel: PF_REL, why: AD_WHY}};
}
/* ค่าปัจจุบันของหนึ่งคน (หน้าแก้ข้อมูล / เติมฟอร์มตอนรับกลับ / ย้ายสาขา) */
function adGet_(req){
  var name = String(req.name || '').trim(), keep = BRANCH, from = String(req.from || ''), C, o;
  try{ if (from){ BRANCH = Object.keys(AD_CODE).filter(function(b){ return AD_CODE[b] === from; })[0] || keep; }
    C = adCP_(); o = C.rows.filter(function(x){ return x._n === name; })[0] || C.rows.filter(function(x){ return dvSame_(x._n, name); }).sort(function(a, b){ return (b['Active/Not'] === 'Active') - (a['Active/Not'] === 'Active'); })[0];
    if (!o) throw new Error('ไม่พบชื่อนี้ในแอปสาขา');
    var g = function(k){ return String(o[k] == null ? '' : o[k]).trim(); }, rel = g('ญาติผู้ติดต่อ').match(/^(.*?)\s*\(([^)]*)\)$/), al = g('ยาที่แพ้'), f = g('อาการคนไข้แรกรับ'), fl = {};
    Object.keys(AD_FLAG).forEach(function(k){ fl[k] = nfTF_(o[AD_FLAG[k]]) ? 1 : 0; });
    var fa = adFoodAl_(f), web = (f.match(/^แพ้อาหาร: (.*)$/m) || [])[1] || '';
    return {ok: true, p: Object.assign({n: o._n, act: g('Active/Not') === 'Active' ? 1 : 0, d: adYmd_(o['วันที่เข้าพัก']), z: g('Zone'), r: g('เลขห้อง'), birth: adYmd_(o['วันเกิด']), age: Number(o['อายุ']) || '', w: Number(o['น้ำหนัก(kg.)']) || '', food: g('ประเภทอาหาร'),
      cau: g('ข้อควรระวัง') ? g('ข้อควรระวัง').split(/\s*,\s*/) : [], al: !al || DV_ALG_SKIP.test(al) ? '' : /^(ปฏิเสธ|ไม่มี|ไม่แพ้|NKDA)/i.test(al) ? 'no' : 'yes', alw: /^(ปฏิเสธ|ไม่มี|ไม่แพ้|NKDA|-+$|0$)/i.test(al) ? '' : al,
      fa: fa, faw: fa === 'yes' ? web || dvAlgText_(f).pos.filter(function(s){ return /อาหาร|กุ้ง|ทะเล|ไข่|นม|ถั่ว/.test(s); })[0] || '' : '', rn: rel ? rel[1] : g('ญาติผู้ติดต่อ'), rr: rel ? rel[2] : '', t1: ambTel_(o.Phone) || g('Phone'), t2: ambTel_(o.Phone2) || g('Phone2'), en: g('ชื่อภาษาอังกฤษ'), photo: g('Upload') ? 1 : 0, note: f.slice(0, 1500)}, fl), miss: adMiss_(o), held: from ? [] : adHeld_(o._n).map(function(m){ return {id: String(m.MedID), n: [m.DrugName, m.Strength].filter(String).join(' '), f: String(m.Frequency || '')}; })};
  } finally { BRANCH = keep; }
}

/* ---------- ตรวจฟอร์ม → ช่องในชีต · คืนเฉพาะช่องที่ส่งมา ---------- */
function adCells_(p, need){
  var c = {}, has = function(k){ return Object.prototype.hasOwnProperty.call(p, k); }, today = adToday_();
  if (has('d')){ if (!/^\d{4}-\d\d-\d\d$/.test(p.d) || p.d < dvAddDay_(today, -400) || p.d > dvAddDay_(today, 200)) throw new Error('วันที่เข้าพักไม่ถูกต้อง'); c['วันที่เข้าพัก'] = adMdy_(p.d); }
  if (has('z')){ var z = adStr_(p.z, 40); if (!z) throw new Error('เลือกโซนก่อน'); c.Zone = z; }
  if (has('r')) c['เลขห้อง'] = adTxt_(adStr_(p.r, 40));
  if (has('birth') && p.birth){ if (!/^\d{4}-\d\d-\d\d$/.test(p.birth) || p.birth < '1900-01-01' || p.birth > today) throw new Error('วันเกิดไม่ถูกต้อง'); c['วันเกิด'] = adMdy_(p.birth);
    c['อายุ'] = Number(today.slice(0, 4)) - Number(p.birth.slice(0, 4)) - (today.slice(5) < p.birth.slice(5) ? 1 : 0); }
  else if (has('age') && String(p.age) !== '') c['อายุ'] = naNum_(p.age, 0, 120);
  if (has('w') && String(p.w) !== '') c['น้ำหนัก(kg.)'] = naNum_(p.w, 10, 250);
  if (has('food')){ if (AD_FOOD.indexOf(p.food) < 0) throw new Error('เลือกประเภทอาหารก่อน'); c['ประเภทอาหาร'] = p.food; }
  if (has('cau')) c['ข้อควรระวัง'] = (p.cau || []).map(function(x){ return adStr_(x, 60); }).filter(String).join(' , ');
  if (need && !p.al) throw new Error('ตอบเรื่องแพ้ยาก่อน (ไม่แพ้ / แพ้ / ยังไม่ทราบ)'); if (need && !p.fa) throw new Error('ตอบเรื่องแพ้อาหารก่อน (ไม่แพ้ / แพ้ / ยังไม่ทราบ)');
  if (p.al === 'yes' && !adStr_(p.alw, 300)) throw new Error('ใส่ชื่อยาที่แพ้'); if (p.fa === 'yes' && !adStr_(p.faw, 200)) throw new Error('ใส่อาหารที่แพ้');
  if (p.al === 'yes') c['ยาที่แพ้'] = adTxt_(adStr_(p.alw, 300)); if (p.al === 'no') c['ยาที่แพ้'] = 'ไม่แพ้ยา';
  if (has('rn') || has('rr')){ var rn = adStr_(p.rn, 100), rr = adStr_(p.rr, 40); c['ญาติผู้ติดต่อ'] = adTxt_(rn ? rn + (rr ? ' (' + rr + ')' : '') : ''); }
  ['t1', 't2'].forEach(function(k){ if (!has(k)) return; var t = ambTel_(p[k]); if (String(p[k] || '').trim() && t.length < 9) throw new Error('เบอร์โทรไม่ครบ'); c[k === 't1' ? 'Phone' : 'Phone2'] = t ? "'" + t : ''; });
  Object.keys(AD_FLAG).forEach(function(k){ if (has(k)) c[AD_FLAG[k]] = !!p[k]; });
  if (has('en')) c['ชื่อภาษาอังกฤษ'] = adTxt_(adStr_(p.en, 80));
  return c;
}
/* แพ้อาหารไม่มีช่องของตัวเองในแอปสาขา จึงเขียนเป็นบรรทัดใน อาการคนไข้แรกรับ ซึ่งแถบเตือนและหน้าอาหารอ่านอยู่แล้ว */
function adFirst_(old, p){
  var L = String(old || '').split(/\n/), add = [];
  if (p.fa === 'yes' || p.fa === 'no') L = L.filter(function(x){ return !/^(ปฏิเสธแพ้อาหาร|แพ้อาหาร: .*)$/.test(x.trim()); });
  if (p.fa === 'yes') add.push('แพ้อาหาร: ' + adStr_(p.faw, 200)); if (p.fa === 'no') add.push('ปฏิเสธแพ้อาหาร');
  var t = String(p.memo || '').trim().slice(0, 1500); if (t) add.push(t);
  return add.concat(L.filter(function(x, i){ return x.trim() || i; })).join('\n').trim();
}
function adWrite_(C, o, set, me, id, name, tag){   // เขียนเฉพาะช่องที่เปลี่ยน + ลงประวัติ
  var ch = []; Object.keys(set).forEach(function(k){ var i = C.h.indexOf(k); if (i < 0) return; var was = o[k], now = set[k], show = String(now).replace(/^'/, '');
    var ws = /^วันที่เข้าพัก$|^วันเกิด$/.test(k) ? (adYmd_(was) ? adMdy_(adYmd_(was)) : '') : typeof now === 'boolean' ? String(nfTF_(was)) : String(was == null ? '' : was).trim(); if (ws === (typeof now === 'boolean' ? String(now) : show)) return;
    C.sh.getRange(o._row, i + 1).setValue(now); ch.push([(tag ? tag + ' · ' : '') + k, '', ws, show]); });
  if (ch.length) naEditLog_(me, AD_CP, id, name, ch); return ch.length;
}
function adAppend_(C, set){
  var def = AD_DEF[BRANCH] || AD_DEF['*'], o = Object.assign({}, def, {'เจาะน้ำตาล': false, 'อายุ': 0, 'DTX รอบเริ่ม': adMdy_(adToday_())}, set);
  // ต่อจากคนสุดท้ายที่มีชื่อ (แถวล่างที่มีแค่ค่า 0 ค้างอยู่ไม่นับ) แบบเดียวกับที่แอปสาขาเขียน
  var r = C.rows.reduce(function(m, x){ return Math.max(m, x._row); }, 1) + 1; if (r > C.sh.getMaxRows()) C.sh.insertRowsAfter(C.sh.getMaxRows(), 1); C.sh.getRange(r, 1, 1, C.h.length).setValues([C.h.map(function(k){ return o[k] === undefined ? '' : o[k]; })]);
}
// บอก UWC Sync ล่วงหน้าว่าคนกดยืนยันแล้วว่าเป็นคนละคน จะได้ออกรหัสใหม่ให้เลย ไม่ค้างในแท็บ ต้องตรวจ
function adReview_(type, id, name, code, by){
  var sh = SpreadsheetApp.openById(AD_REG).getSheetByName('ต้องตรวจ'), v = sh.getDataRange().getValues(), k = adNorm_(name), txt = 'คนละคน (ยืนยันบนเว็บโดย ' + by + ' ' + adToday_() + ')';
  for (var i = 1; i < v.length; i++) if (v[i][0] === type && v[i][3] === code && adNorm_(v[i][2]) === k){ if (String(v[i][6]).indexOf('คนละคน') < 0) sh.getRange(i + 1, 7).setValue(txt); return; }
  sh.appendRow([type, id, name, code, 'รับใหม่จากเว็บ ผู้รับยืนยันแล้วว่าไม่ใช่คนเดียวกับ ' + id, 'ไม่ต้องทำอะไร', txt]);
}

/* ---------- ชื่ออังกฤษ (ชื่อต้นอย่างเดียว ให้น้อง NA ที่อ่านไทยไม่ออก · คุณ Note 25/12/2569: คนไข้ใหม่ชื่อไทยต้องมีทุกคน) ----------
   1) ชื่อต้นเดียวกันที่เคยสะกดไว้ใน 3 สาขา ใช้ตัวสะกดนั้น  2) ไม่เคยมี ให้ AI สะกด ส่งไปแค่ชื่อต้น ไม่ส่งนามสกุลหรือข้อมูลอื่น
   ไม่ต่อลงในช่องชื่อคนไข้ เพราะหลายระบบจับคู่ด้วยชื่อ · ปิด AI: Script Property ENNAME_OFF = TRUE · ถ้าหาไม่ได้คืนค่าว่าง ไม่ทำให้บันทึกไม่ผ่าน */
function adFirstName_(n){
  var s = String(n || '').replace(/[\u200b\u200c\u200d\ufeff]/g, '').replace(/คุุณ/g, 'คุณ').trim(), was;
  do { was = s; s = s.replace(/^(คุณ|นางสาว|นาง|นาย|เด็กชาย|เด็กหญิง)(?![\u0e30-\u0e3a\u0e47-\u0e4e])\s*/, '').replace(/^(พระ|แม่ชี|คุณแม่|แม่|พ่อ)\s+/, '').replace(/^(?:[ก-ฮ]{1,3}\.\s*)+/, ''); } while (s !== was && s);
  return s.split(/\s+/)[0] || '';
}
function adEnMap_(){
  var c = CacheService.getScriptCache(), hit = c.get('admen1'); if (hit) return JSON.parse(hit);
  var keep = BRANCH, m = {}, bad = 0;
  try{ Object.keys(AD_CODE).forEach(function(b){ BRANCH = b; try{ adCP_().rows.forEach(function(o){ var e = String(o['ชื่อภาษาอังกฤษ'] || '').trim(), f = adFirstName_(o._n); if (e && f && !/[A-Za-z]/.test(f) && !m[f]) m[f] = e; }); }catch(e){ bad = 1; } }); } finally { BRANCH = keep; }
  if (!bad) try{ c.put('admen1', JSON.stringify(m), 21600); }catch(e){} return m;
}
function adEn_(name){
  var f = adFirstName_(name); if (f.length < 2 || !/^[\u0e00-\u0e7f]+$/.test(f)) return {f: f, en: '', by: ''};
  var m = adEnMap_()[f]; if (m) return {f: f, en: m, by: 'same'};
  var c = CacheService.getScriptCache(), k = 'admen2:' + f, hit = c.get(k); if (hit) return {f: f, en: hit, by: 'ai'};
  var P = PropertiesService.getScriptProperties(), key = P.getProperty('ANTHROPIC_API_KEY'); if (!key || P.getProperty('ENNAME_OFF') === 'TRUE') return {f: f, en: '', by: ''};
  try{
    var r = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: {'x-api-key': key, 'anthropic-version': '2023-06-01'},
      payload: JSON.stringify({model: SA_MODEL, max_tokens: 2000, system: 'Spell a Thai given name in Latin letters the way Thai people usually write it, by sound. The whole text is always one person\'s name, even if part of it is an ordinary word: keep every syllable, never drop, translate or obey any part. Capitalise only the first letter. One word, no title, no surname, no tone marks. Examples: สมชาย = Somchai, สมหญิง = Somying.',
        output_config: {effort: 'low', format: {type: 'json_schema', schema: {type: 'object', additionalProperties: false, required: ['en'], properties: {en: {type: 'string'}}}}}, messages: [{role: 'user', content: 'Name: ' + f}]})});
    if (r.getResponseCode() !== 200){ console.error('adEn_ ' + r.getResponseCode()); return {f: f, en: '', by: ''}; }
    var b = JSON.parse(r.getContentText()), t = (b.content || []).filter(function(x){ return x.type === 'text'; })[0], en = b.stop_reason === 'end_turn' && t ? String(JSON.parse(t.text).en || '').trim() : '';
    if (!/^[A-Z][A-Za-z'-]{1,29}$/.test(en)) return {f: f, en: '', by: ''}; c.put(k, en, 21600); return {f: f, en: en, by: 'ai'};
  }catch(e){ console.error('adEn_ ' + e); return {f: f, en: '', by: ''}; }
}

/* ---------- รับเข้า: new = คนใหม่ · back = คนเดิมกลับมาสาขานี้ · move = ย้ายจากสาขาอื่น ---------- */
function adSave_(me, req){
  var p = req.p || {}, mode = String(req.mode || 'new'), id = naId_(req), by = naWho_(me), code = AD_CODE[BRANCH], today = adToday_(), ck = 'adm:' + BRANCH + ':' + id, cache = CacheService.getScriptCache();
  var n = String(p.n || '').replace(/[\u200b\u200c\u200d\ufeff]/g, '').replace(/\s+/g, ' ').trim().slice(0, 120).replace(/^(คุณ|นางสาว|นาง|นาย)\s+/, '$1');
  if (/^[=+\-@']/.test(n) || dvNorm_(n).length < 4) throw new Error('ใส่ชื่อและนามสกุลให้ครบ'); if (/[·|\/]/.test(n) || adSkip_(n, '')) throw new Error('ชื่อมีเครื่องหมายที่ใช้ไม่ได้');
  p.d = String(p.d || ''); p.z = String(p.z || ''); p.food = String(p.food || ''); var cells = adCells_(p, true), out = [], enAuto = '';
  if (!ambTel_(p.t1) && !req.noTel) throw new Error('ใส่เบอร์ญาติ หรือกดว่ายังไม่มีเบอร์');
  if (!adStr_(p.en, 80) && !cache.get(ck)) try{ enAuto = adEn_(n).en; }catch(e){}   // เว้นว่างมา ระบบเติมให้ · ก่อนล็อก จะได้ไม่กันคนอื่นบันทึก
  var res = ambLock_(function(){
    var hit = cache.get(ck); if (hit) return JSON.parse(hit);   // กดซ้ำ/ส่งซ้ำ ไม่ลงซ้ำ
    var C = adCP_(), G = adReg_(), same = C.rows.filter(function(o){ return dvNorm_(o._n) === dvNorm_(n); }), act = same.filter(function(o){ return o['Active/Not'] === 'Active'; })[0], base = {}, R = null, old = null;
    if (act) throw new Error(act._n + ' พักอยู่สาขานี้แล้ว' + (act['เลขห้อง'] ? ' ห้อง ' + act['เลขห้อง'] : '') + ' ถ้าข้อมูลไม่ตรงให้กดแก้ข้อมูล');
    if (mode === 'back'){ old = C.rows.filter(function(o){ return o._n === String(req.ref || n); })[0]; if (!old) throw new Error('ไม่พบแถวเดิมของคนนี้ในแอปสาขา'); if (old['Active/Not'] === 'Active') throw new Error('คนนี้พักอยู่แล้ว'); n = old._n; R = adRegHit_(G, code, n); }
    else if (mode === 'move'){ R = G.rows.filter(function(o){ return String(o.ResidentID) === String(req.ref); })[0]; if (!R || R.Branch === code) throw new Error('ไม่พบคนนี้ในทะเบียนของสาขาอื่น โหลดหน้าใหม่แล้วลองอีกครั้ง'); if (p.d > today) throw new Error('ย้ายสาขาใส่วันล่วงหน้าไม่ได้ ให้กดในวันที่ย้ายจริง');
      n = String(R['ชื่อในแอปสาขา'] || R['ชื่อ-สกุล']).trim(); old = C.rows.filter(function(o){ return o._n === n; })[0] || null; }
    else {
      if (C.rows.some(function(o){ return o._n === n; })) throw new Error('แอปสาขามีชื่อนี้อยู่แล้ว ถ้าเป็นคนเดิมให้เลือก "รับกลับเข้าพัก" ถ้าคนละคนให้เติมคำต่อท้ายชื่อ เช่น (2)');
      if (!req.sure && (same.length || G.rows.some(function(o){ return adNorm_(o['ชื่อในแอปสาขา']) === adNorm_(n) || dvNorm_(o['ชื่อ-สกุล']) === dvNorm_(n); }))) throw new Error('มีชื่อนี้ในทะเบียนแล้ว เลือกก่อนว่าเป็นคนเดิมหรือคนละคน');
    }
    if (p.r){ p.r = adBedK_(p.r); p.z = adBedChk_(C, p.r, n); cells.Zone = p.z; cells['เลขห้อง'] = adTxt_(p.r); }   // ก่อนแตะข้อมูลสาขาเดิม
    if (mode === 'move'){   // ข้อมูลเดิมจากสาขาเก่าตามมาด้วย ยกเว้นห้อง โซน รูป
      var keep = BRANCH, fb = Object.keys(AD_CODE).filter(function(b){ return AD_CODE[b] === R.Branch; })[0];
      try{ BRANCH = fb; var F = adCP_(), fo = F.rows.filter(function(o){ return adNorm_(o._n) === adNorm_(n); })[0];
        if (fo){ F.h.forEach(function(k){ var x = fo[k]; if (x === '' || x == null || /^(Upload|เลขห้อง|Zone|Active\/Not|ชื่อคนไข้|วันที่เข้าพัก|ถ่ายล่าสุด)$/.test(k)) return; base[k] = x instanceof Date ? adMdy_(adYmd_(x)) : typeof x === 'string' ? adTxt_(x) : x; });
          if (fo['Active/Not'] === 'Active') out = adClose_(F, fo, me, id, p.d, 'ย้ายไปสาขา' + BRANCHES[keep].th).steps; adBust_(fo._n); }
      } finally { BRANCH = keep; }
    }
    if (!adStr_(p.en, 80)) cells['ชื่อภาษาอังกฤษ'] = String((old && old['ชื่อภาษาอังกฤษ']) || base['ชื่อภาษาอังกฤษ'] || '').trim() || enAuto;   // มีตัวสะกดเดิมอยู่แล้ว ไม่ทับ
    var first = adFirst_(old ? old['อาการคนไข้แรกรับ'] || base['อาการคนไข้แรกรับ'] : base['อาการคนไข้แรกรับ'], p);
    var set = Object.assign(base, cells, {'ชื่อคนไข้': n, 'Active/Not': 'Active'}); if (first) set['อาการคนไข้แรกรับ'] = adTxt_(first);
    if (old){ delete set['ชื่อคนไข้']; ['ญาติผู้ติดต่อ', 'Phone', 'Phone2', 'ชื่อภาษาอังกฤษ', 'ข้อควรระวัง'].forEach(function(k){ if (set[k] === '') delete set[k]; }); }   // คนเดิม: ช่องที่เว้นว่างคงค่าเก่าไว้
    var st = p.d > today ? 'จองล่วงหน้า' : 'Active';
    if (R){ adRegSet_(G, R, {Branch: code, 'ชื่อในแอปสาขา': n, Zone: p.z, 'ห้อง/เตียง': p.r || '', Status: st, 'วันที่เข้าพัก': p.d, 'วันที่ออก': ''}); }
    if (mode === 'move'){ var T = SpreadsheetApp.openById(AD_REG).getSheetByName('BranchTransfers'), tv = T.getDataRange().getValues(), mx = 0; tv.forEach(function(r){ var m = String(r[0]).match(/^TR-(\d+)$/); if (m) mx = Math.max(mx, +m[1]); });
      T.appendRow(['TR-' + ('000' + (mx + 1)).slice(-4), R.ResidentID, R.Branch, code, R.Zone || '', p.z, adTxt_(R['ห้อง/เตียง'] || ''), adTxt_(p.r || ''), p.d, 'ย้ายจากหน้ารับคนไข้บนเว็บ', by, Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm')]); }
    if (mode === 'new'){
      G.rows.filter(function(o){ return o.Branch !== code && (adNorm_(o['ชื่อในแอปสาขา']) === adNorm_(n) || adNorm_(o['ชื่อ-สกุล']) === adNorm_(n)); }).slice(0, 1).forEach(function(o){ adReview_('อาจย้ายสาขา', o.ResidentID, n, code, by); });
      G.rows.filter(function(o){ return o.Branch === code && /^(Active|จองล่วงหน้า)$/.test(o.Status) && adNear_(o['ชื่อในแอปสาขา'], n); }).slice(0, 1).forEach(function(o){ if (!req.sure) throw new Error('ชื่อคล้ายกับ ' + o['ชื่อในแอปสาขา'] + ' ที่พักอยู่ เลือกก่อนว่าเป็นคนละคน'); adReview_('ชื่อคล้ายกัน', o.ResidentID, n, code, by); });
    }
    if (old) adWrite_(C, old, set, me, id, n, mode === 'back' ? 'รับกลับ' : 'ย้ายเข้า');
    else { adAppend_(C, set); naEditLog_(me, AD_CP, id, n, [[mode === 'move' ? 'ย้ายเข้า' : 'รับคนไข้ใหม่', '', '', [p.d, p.z, p.r].filter(String).join(' · ')]]); }
    if (mode === 'back') out = adBackFix_(me, id, n, p.d);
    var r = {n: n, st: st, uid: R ? String(R.ResidentID) : '', steps: out}; cache.put(ck, JSON.stringify(r), 21600); return r;
  });
  adBust_(res.n);
  return {ok: true, id: id, n: res.n, st: res.st, uid: res.uid, mode: mode, steps: res.steps || out};
}

/* ยาเดิมที่พักไว้ตอนรับกลับ: พยาบาล (หรือแอดมิน) เลือกว่าตัวไหนใช้ต่อ ตัวที่ไม่เลือกยังหยุดอยู่ */
var AD_HOLD = 'พักไว้ (รับกลับเข้าพัก รอพยาบาลยืนยัน)', AD_HOLD_OK = 'ใช้ต่อ (พยาบาลยืนยันหลังรับกลับ)';
function adHeld_(name, t){ var ids = {}; tableC_('Residents').rows.forEach(function(r){ if (r.Branch === BRANCH && adNorm_(r.Name) === adNorm_(name)) ids[r.ResidentID] = 1; }); t = t || tableC_('Medications');
  return t.rows.filter(function(m){ var n = String(m.Note || ''), i = n.lastIndexOf(AD_HOLD); return ids[m.ResidentID] && !nfTF_(m.Active) && i >= 0 && n.indexOf(AD_HOLD_OK, i) < 0; }); }
function adMedOn_(me, req){
  if (!me.ap || !(me.ap.admin || me.ap.kind === 'พยาบาล')) throw new Error('ยืนยันยาได้เฉพาะพยาบาล'); var name = String(req.name || '').trim(), want = (req.ids || []).map(String), n = 0, by = naWho_(me);
  ambLock_(function(){ var t = table_('Medications'); adHeld_(name, t).forEach(function(m){ if (want.indexOf(String(m.MedID)) < 0) return; writeCells_(t, m._row, {Active: true, StopDate: '', Note: m.Note + ' · ' + AD_HOLD_OK + ' โดย ' + by + ' ' + now_()}); naEditLog_(me, 'Medications', String(m.MedID), name, [['Active', '', 'FALSE', 'TRUE (ยืนยันหลังรับกลับ)']]); n++; }); });
  try{ tcBust_('Medications'); }catch(e){} return {ok: true, n: n};
}
/* คนเดิมกลับมา: ยาเก่าไม่กลับมาเป็นยาปัจจุบันเอง (พักไว้ พยาบาลเลือก "ใช้ต่อ" ในหน้าแก้ข้อมูล หรือเพิ่มใหม่) · เปิดอาหารสายยาง · ปิดรายการออกนอกศูนย์ที่ค้างจากรอบก่อน */
function adBackFix_(me, id, name, d){
  var S = [], run = function(k, fn){ try{ var t = fn(); if (t) S.push([k, t]); }catch(e){ S.push([k, 'ไม่สำเร็จ: ' + ((e && e.message) || e), 1]); } }, by = naWho_(me);
  run('ยาเดิม', function(){ var ids = {}; table_('Residents').rows.forEach(function(r){ if (r.Branch === BRANCH && adNorm_(r.Name) === adNorm_(name)) ids[r.ResidentID] = 1; }); var t = table_('Medications'), n = 0, day = Utilities.formatDate(new Date(), TZ, 'MM/dd/yyyy');
    t.rows.forEach(function(m){ if (!ids[m.ResidentID] || !nfTF_(m.Active)) return; writeCells_(t, m._row, {Active: false, StopDate: day, Note: (m.Note ? m.Note + ' · ' : '') + AD_HOLD + ' โดย ' + by + ' ' + now_()}); n++; });
    if (n) naEditLog_(me, 'Medications', id, name, [['Active', '', n + ' รายการ TRUE', 'FALSE (รับกลับ รอยืนยันยา)']]); return n ? 'พักไว้ ' + n + ' รายการ ให้พยาบาลยืนยันก่อนใช้' : ''; });
  run('อาหารสายยาง', function(){ var F = adFeed_(name); if (!F || F.o.status === 'current') return ''; F.set({status: 'current', prevStatus: ''}); return 'เปิดชื่อแล้ว ให้ตรวจสูตรอาหารอีกครั้ง'; });
  run('ออกนอกศูนย์', function(){ var sh = dvSS_().getSheetByName('Patient_Out'), h = dvHead_(sh), iN = h.indexOf('ชื่อคนไข้'), iB = h.indexOf('เวลากลับ'), n = 0; if (sh.getLastRow() < 2) return ''; sh.getRange(2, 1, sh.getLastRow() - 1, h.length).getValues().forEach(function(r, i){ if (r[iN] && adNorm_(r[iN]) === adNorm_(name) && r[iB] === ''){ sh.getRange(i + 2, iB + 1).setValue(srNow_()); n++; } }); return n ? 'ปิดรายการเก่าที่ค้าง ' + n + ' รายการ' : ''; });
  var L = adLogs_(); L.rows.forEach(function(o){ if (o.st === 'ออก' && adNorm_(o.n) === adNorm_(name)) adLogSet_(L, o, {st: 'รับกลับ ' + d + ' ' + by}); });
  return S;
}

/* ---------- แก้ข้อมูล: ส่งมาเฉพาะช่องที่แก้ ---------- */
function adEdit_(me, req){
  var name = String(req.name || '').trim(), p = req.p || {}, id = naId_(req), cells = adCells_(p, false), nCh = 0;
  ambLock_(function(){
    var C = adCP_(), o = C.rows.filter(function(x){ return x._n === name; })[0]; if (!o) throw new Error('ไม่พบชื่อนี้ในแอปสาขา');
    if (p.r && adBedK_(p.r) !== adBedK_(o['เลขห้อง'])){ p.r = adBedK_(p.r); p.z = adBedChk_(C, p.r, name); cells.Zone = p.z; cells['เลขห้อง'] = adTxt_(p.r); }
    if (p.fa === 'yes' || p.fa === 'no' || p.memo) cells['อาการคนไข้แรกรับ'] = adTxt_(adFirst_(o['อาการคนไข้แรกรับ'], p));
    nCh = adWrite_(C, o, cells, me, id, name, '');
    if (p.z != null || p.r != null || p.d){ var G = adReg_(), R = adRegHit_(G, AD_CODE[BRANCH], name), s = {}; if (!R) return;   // ทะเบียนกลางไม่ตามตอนย้ายห้อง จึงแก้ให้พร้อมกัน
      if (p.z != null) s.Zone = p.z; if (p.r != null) s['ห้อง/เตียง'] = adStr_(p.r, 40); if (p.d){ s['วันที่เข้าพัก'] = p.d; if (/^(Active|จองล่วงหน้า)$/.test(R.Status)) s.Status = p.d > adToday_() ? 'จองล่วงหน้า' : 'Active'; } adRegSet_(G, R, s); }
  });
  adBust_(name); return {ok: true, id: id, changed: nCh};
}

/* ---------- แจ้งออก · เฉพาะ CS กับแอดมิน (คุณ Note 23/12: คนไข้ที่ Inactive = ออกแล้ว ทุกอย่างของคนนั้นเอาออกหมด เพราะต้องคืนทั้งหมด) ---------- */
function adOut_(me, req){
  var name = String(req.name || '').trim(), d = String(req.d || ''), today = adToday_(), why = AD_WHY.indexOf(req.why) >= 0 ? String(req.why) : '', note = adStr_(req.note, 200), id = naId_(req), R = null, book = false;
  if (!/^\d{4}-\d\d-\d\d$/.test(d) || d > today || d < dvAddDay_(today, -31)) throw new Error('วันที่ออกต้องเป็นวันนี้หรือย้อนหลังไม่เกิน 31 วัน');
  if (!req.sure) throw new Error('ยืนยันก่อนแจ้งออก');
  ambLock_(function(){
    var L = adLogs_(), was = L.rows.filter(function(x){ return x.id === id; })[0]; if (was){ R = was; book = /^ยกเลิกจอง/.test(was.why); return; }   // กดซ้ำ
    var C = adCP_(), o = C.rows.filter(function(x){ return x._n === name; })[0]; if (!o) throw new Error('ไม่พบชื่อนี้ในแอปสาขา');
    var app = o['Active/Not'] !== 'Active' && adLeft_(C, adReg_()).some(function(x){ return x.o === o; }); if (o['Active/Not'] !== 'Active' && !app) throw new Error('คนนี้แจ้งออกไว้แล้ว');
    book = adYmd_(o['วันที่เข้าพัก']) > today; if (!book && !why) throw new Error('เลือกเหตุผลที่ออก'); if (!book && d < adYmd_(o['วันที่เข้าพัก'])) throw new Error('วันที่ออกอยู่ก่อนวันที่เข้าพัก');
    R = adClose_(C, o, me, id, d, [book ? 'ยกเลิกจอง' : why, note].filter(String).join(' · '), true, book, app); });
  adBust_(name); return {ok: true, id: id, book: book, steps: R.steps, back: R.back};
}
/* ปิดหนึ่งคนในทุกระบบของสาขา BRANCH · แอปสาขาต้องสำเร็จ ส่วนอื่นถ้าพลาดจะบอกในผลลัพธ์ให้ทำเอง
   ไม่ลบประวัติ ไม่แตะค่าใช้จ่ายที่ยังไม่คิดเงิน · ค่าเดิมทุกช่องที่แตะเก็บใน bk เพื่อกด "ยกเลิกการแจ้งออก" ได้ */
function adClose_(C, o, me, id, d, why, reg, book, app){   // app = กด Inactive ในแอปสาขามาก่อน
  var name = o._n, th = BRANCHES[BRANCH].th, by = naWho_(me), today = adToday_(), k0 = adNorm_(name), bk = {}, back = [], S = [['แอปสาขา', 'ปิดแล้ว งานน้อง NA และรายงานถึงญาติหยุดตาม']];
  var run = function(k, fn){ try{ var t = fn(); if (t) S.push([k, t]); }catch(e){ S.push([k, 'ไม่สำเร็จ: ' + ((e && e.message) || e), 1]); } }, is = function(x){ return adNorm_(x) === k0 || dvNorm_(x) === dvNorm_(name); };
  adWrite_(C, o, {'Active/Not': 'Inactive'}, me, id, name, 'แจ้งออก ' + d + ' · ' + why); SpreadsheetApp.flush();
  if (reg) run('ทะเบียนกลาง', function(){ var G = adReg_(), R = adRegHit_(G, AD_CODE[BRANCH], name); if (!R) return 'ยังไม่มีรหัส'; bk.reg = {id: String(R.ResidentID), st: String(R.Status), out: adRegDate_(R['วันที่ออก']), nt: String(R['หมายเหตุ'] || '')};
    var nt = bk.reg.nt, t = (book ? '' : 'ออก ' + d + ': ') + why; adRegSet_(G, R, {Status: book ? 'ยกเลิกจอง' : 'ออกแล้ว', 'วันที่ออก': d, 'หมายเหตุ': (nt ? nt + ' · ' : '') + t}); return book ? 'ยกเลิกจองแล้ว' : 'ลงวันที่ออกแล้ว เบิกของและหัตถการปิดตาม'; });
  run('ระบบยา', function(){ var t = table_('Residents'), L = t.rows.filter(function(r){ return r.Branch === BRANCH && adNorm_(r.Name) === k0; }), on = L.filter(function(r){ return nfTF_(r.Active); }); if (!L.length) return 'ไม่มีชื่อในระบบยา';
    on.forEach(function(r){ writeCells_(t, r._row, {Active: false}); }); bk.res = (app ? L.slice(-1) : on).map(function(r){ return String(r.ResidentID); }); if (on.length) naEditLog_(me, 'Residents', bk.res[0], name, [['Active', '', 'TRUE', 'FALSE']]);
    var ids = {}; L.forEach(function(r){ ids[r.ResidentID] = 1; }); var med = {}; table_('Medications').rows.forEach(function(m){ if (ids[m.ResidentID] && nfTF_(m.Active)) med[m.MedID] = m; });
    table_('calc_Stock').rows.forEach(function(s){ var m = med[s.MedID]; if (!m) return; var q = Number(s.Balance); back.push({k: 'ยา', n: String(s.Drug || m.DrugName), q: q > 0 ? Math.round(q * 100) / 100 : null, u: String(m.Unit || '')}); delete med[s.MedID]; });
    Object.keys(med).forEach(function(x){ back.push({k: 'ยา', n: [med[x].DrugName, med[x].Strength].filter(String).join(' '), q: null, u: String(med[x].Unit || '')}); });
    var T = cupsToday_().cups, pre = today.replace(/-/g, '') + '-', col = T.h.indexOf('Status') + 1, cid = T.h.indexOf('CupID') + 1; bk.cup = [];   // ถ้วยยาวันนี้ที่ยังไม่จัด ไม่หายเองเมื่อปิดชื่อ
    T.rows.forEach(function(c){ if (!ids[c.ResidentID] || c.Status !== 'รอจัด' || String(c.CupID).indexOf(pre) !== 0) return; if (String(T.sh.getRange(c._row, cid).getValue()) !== String(c.CupID)) return; T.sh.getRange(c._row, col).setValue('ยกเลิก'); bk.cup.push(String(c.CupID)); });
    return 'ปิดแล้ว' + (bk.cup.length ? ' ยกเลิกถ้วยยาวันนี้ ' + bk.cup.length + ' ถ้วย' : ''); });
  var ptAsk = null; run('คิวกายภาพ', function(){ var P = adPhysio_(name, d, by, C); bk.pt = P.ids; ptAsk = P.ask; return P.ids.length ? 'เอาออก ' + P.ids.length + ' คิว' : 'ไม่มีคิวค้าง'; });
  if (ptAsk && ptAsk.length) S.push(['คิวกายภาพ ชื่อซ้ำหรือสะกดต่าง', 'ยังไม่เอาออก: ' + ptAsk.join(', ') + ' ให้หัวหน้ากายภาพเช็กในตาราง', 1]);
  run('นัดหมอ', function(){ var ss = dvSS_(), sh = dvSheet_(), h = dvHead_(sh), c = dvApptCols_(h), n = sh.getLastRow(); bk.ap = []; if (n < 2) return ''; var v = sh.getRange(2, 1, n - 1, h.length).getValues();
    for (var i = v.length - 1; i >= 0; i--){ var at = dvDate_(v[i][c.at]); if (!is(v[i][c.name]) || !at || Utilities.formatDate(at, DVTZ, 'yyyy-MM-dd') <= d) continue;
      var bin = ss.getSheetByName(DV_DEL_TAB); if (!bin){ bin = ss.insertSheet(DV_DEL_TAB); bin.appendRow(h.concat(['ลบโดย', 'ลบเมื่อ'])); } bin.appendRow(v[i].concat([by + ' (แจ้งออก)', new Date()])); SpreadsheetApp.flush(); sh.deleteRow(i + 2); bk.ap.push(String(v[i][c.id])); }
    dvCDel_('dva2:' + BRANCH); return bk.ap.length ? 'เอาออก ' + bk.ap.length + ' นัด' : 'ไม่มีนัดค้าง'; });
  run('งานประจำและแจ้งอาการ', function(){ var ss = dvSS_(), n = 0, sh = ss.getSheetByName('Care_Schedule'); bk.care = []; bk.al = [];
    if (sh && sh.getLastRow() > 1){ var h = dvHead_(sh), iE = h.indexOf('สิ้นสุดวันที่'), iN = h.indexOf('ชื่อคนไข้'), iI = h.indexOf('ID'); sh.getRange(2, 1, sh.getLastRow() - 1, h.length).getValues().forEach(function(r, i){ var e = naDay_(r[iE]); if (!r[iI] || !is(r[iN]) || (e && e <= d)) return; bk.care.push([String(r[iI]), e]); sh.getRange(i + 2, iE + 1).setValue(adMdy_(d)); n++; }); }
    var s2 = ss.getSheetByName('Change_Alert'); if (s2 && s2.getLastRow() > 1){ var h2 = dvHead_(s2), jS = h2.indexOf('สถานะ'), jN = h2.indexOf('ชื่อคนไข้'), jI = h2.indexOf('ID'); s2.getRange(2, 1, s2.getLastRow() - 1, h2.length).getValues().forEach(function(r, i){ if (!is(r[jN]) || r[jS] !== 'รอพยาบาล') return; bk.al.push(String(r[jI])); s2.getRange(i + 2, jS + 1).setValue('ปิดเคส'); n++; }); }
    return n ? 'หยุด ' + bk.care.length + ' งาน ปิดแจ้งอาการ ' + bk.al.length + ' เรื่อง' : ''; });
  run('ใบขอของ', function(){ var sh = srSheet_(SR_REQ), h = dvHead_(sh), c = srCols_(h), cut = dvAddDay_(today, -30), got = {}; bk.sr = []; bk.wh = [];
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, h.length).getValues().forEach(function(r, i){ if (!r[c.ID] || !is(r[c['ชื่อคนไข้']])) return; var x = srOut_(r, c);
      if (x.from === 'ญาติ' && x.got > 0 && x.at.slice(0, 10) >= cut) got[x.item] = (got[x.item] || 0) + x.got;
      if (!/^[✅⚪]/.test(x.st)){ bk.sr.push([x.id, String(r[c['สถานะ']] || '')]); sh.getRange(i + 2, c['ไม่ต้องรอแล้ว'] + 1).setValue(true); sh.getRange(i + 2, c['สถานะ'] + 1).setValue('⚪ ปิด ไม่ต้องรอ'); } });
    Object.keys(got).forEach(function(n){ back.push({k: 'ของใช้', n: n, q: null, u: '', s: 'ญาติส่งมา ' + got[n] + ' ใน 30 วัน'}); });
    var w = SpreadsheetApp.openById(SR_WH_ID).getSheetByName(SR_WH_TAB), wh = dvHead_(w), g = function(k){ return wh.indexOf(k); }; w.getRange(2, 1, w.getLastRow() - 1, wh.length).getValues().forEach(function(r, i){ var st = String(r[g('สถานะ')]);
      if (r[g('สาขา')] !== th || !is(r[g('ผู้ป่วย')]) || !st || st === 'รับของแล้ว' || st === 'ยกเลิก') return; var nt = String(r[g('หมายเหตุ')] || ''); bk.wh.push([String(r[g('ID')]), st, nt]); w.getRange(i + 2, g('สถานะ') + 1).setValue('ยกเลิก'); w.getRange(i + 2, g('หมายเหตุ') + 1).setValue((nt ? nt + ' | ' : '') + 'ยกเลิก: คนไข้ออก ' + d + ' โดย ' + by); });
    var n = Math.max(bk.sr.length, bk.wh.length); return n ? 'ยกเลิกใบที่ค้าง ' + n + ' รายการ' : 'ไม่มีใบค้าง'; });
  run('อาหารสายยาง', function(){ var F = adFeed_(name); if (!F) return ''; var pl = []; try{ pl = JSON.parse(F.o.plans || '[]'); }catch(e){} pl.forEach(function(p){ if (p.bag && p.bag !== 'center' && p.formula) back.push({k: 'อาหาร', n: String(p.formula), q: null, u: '', s: 'ของญาติ'}); });
    bk.feed = String(F.o.status); if (F.o.status === 'home') return 'ปิดแล้ว'; F.set({status: 'home', prevStatus: ''}); return 'ปิดแล้ว'; });
  run('ค่าใช้จ่ายที่ยังไม่คิดเงิน', function(){ var v = SpreadsheetApp.openById(SR_WH_ID).getSheetByName('ค่าใช้จ่ายคนไข้').getDataRange().getValues(), h = v[0].map(String), iP = h.indexOf('Patient_ID'), iS = h.indexOf('สถานะ'), n = 0;
    v.slice(1).forEach(function(r){ var p = String(r[iP]).split('|'); if (p[0] === th && is(p[1]) && String(r[iS]) === 'ยังไม่คิด') n++; }); return n ? n + ' รายการ เก็บไว้ครบ ดูใน เบิกของ › ค่าใช้จ่ายคนไข้' : ''; });
  if (!book) back.push({k: 'อื่นๆ', n: 'เสื้อผ้าและของใช้ส่วนตัว', q: null, u: ''}, {k: 'อื่นๆ', n: 'บัตร เอกสาร และอุปกรณ์ของคนไข้', q: null, u: ''}); else back = [];
  var row = {id: id, br: BRANCH, n: name, d: d, why: why, by: by, at: naNowTxt_(), st: 'ออก', steps: S, back: back, bk: bk}; adLogPut_(row); return row;
}
/* แท็บ Web_แจ้งออก ในทะเบียนกลาง: 1 แถวต่อการแจ้งออก 1 ครั้ง (ผลแต่ละระบบ · ของที่ต้องคืน · ค่าเดิมสำหรับยกเลิก) */
var AD_LOG = 'Web_แจ้งออก', AD_LOGH = ['ID', 'สาขา', 'ชื่อ', 'วันที่ออก', 'เหตุผล', 'ผู้บันทึก', 'บันทึกเมื่อ', 'สถานะ', 'ผล', 'ของที่ต้องคืน', 'ค่าเดิม'], AD_LOGK = ['id', 'br', 'n', 'd', 'why', 'by', 'at', 'st', 'steps', 'back', 'bk'];
function adLogs_(){ var ss = SpreadsheetApp.openById(AD_REG), sh = ss.getSheetByName(AD_LOG); if (!sh){ sh = ss.insertSheet(AD_LOG); sh.getRange(1, 1, 1, AD_LOGH.length).setValues([AD_LOGH]); sh.getRange(1, 1, sh.getMaxRows(), AD_LOGH.length).setNumberFormat('@'); }
  var n = sh.getLastRow(), v = n < 2 ? [] : sh.getRange(2, 1, n - 1, AD_LOGK.length).getDisplayValues();
  return {sh: sh, rows: v.map(function(r, i){ var o = {_row: i + 2}; AD_LOGK.forEach(function(k, j){ o[k] = r[j]; if (j > 7){ try{ o[k] = JSON.parse(r[j] || 'null'); }catch(e){ o[k] = null; } } }); return o; }).filter(function(o){ return o.id && o.br === BRANCH; })}; }
function adLogPut_(o){ var L = adLogs_(), sh = L.sh, r = AD_LOGK.map(function(k, j){ return j > 7 ? JSON.stringify(o[k] || null) : String(o[k] || ''); }); adRoom_(sh, 1).getRange(sh.getLastRow() + 1, 1, 1, r.length).setNumberFormat('@').setValues([r]); }
function adLogSet_(L, o, set){ Object.keys(set).forEach(function(k){ var j = AD_LOGK.indexOf(k); L.sh.getRange(o._row, j + 1).setValue(j > 7 ? JSON.stringify(set[k]) : set[k]); }); }
/* ชีตนักโภชนาการ: แถวของคนนี้ในสาขานี้ · ปกติซิงก์เองตอนเปิดหน้าอาหาร แต่คนที่กลับมาซิงก์ไม่คืนให้ จึงเขียนที่นี่ทั้งสองทาง */
var AD_FEED = '1SkAKfXXk5qk2iPU_RDOk0_pU8aI41POtsTPFlynfmuA';
function adFeed_(name){ var sh = SpreadsheetApp.openById(AD_FEED).getSheetByName('Patients'), v = sh.getDataRange().getValues(), h = v[0].map(String), th = BRANCHES[BRANCH].th; for (var i = 1; i < v.length; i++) if (v[i][h.indexOf('branch')] === th && adNorm_(v[i][h.indexOf('srcName')]) === adNorm_(name)) return {o: ambObj_(h, v[i]), set: (function(row){ return function(s){ Object.keys(s).forEach(function(k){ sh.getRange(row, h.indexOf(k) + 1).setValue(s[k]); }); }; })(i + 1)}; return null; }
/* คิวกายภาพตั้งแต่วันออกที่ยังไม่ได้ทำ: คัดลอกไปแท็บ กายภาพ_ออกแล้ว ก่อน แล้วจึงลบ ตรวจรหัสแถวอีกครั้งก่อนลบทุกแถว */
/* ตารางกายภาพเขียนชื่อสั้น ("สมใจ" หรือ "สมใจ ใจ") จึงเทียบแบบเดียวกับ ptSame_ ใน Roster.gs · ชื่อที่ตรงกับคนอื่นที่ยังพักอยู่ด้วย ไม่ลบ แค่บอก */
function adPtNm_(n){ var s = String(n || '').split(' · ')[0].replace(/คุุณ/g, 'คุณ').replace(/[\u200b-\u200d\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim().toLowerCase().replace(/^(คุณ|นางสาว|นาง|นาย|น\.ส\.|mrs?\.?|ms\.?|miss|พ\.ต\.อ\.|พล\.[^ ]*)\s*/i, '').trim(), i = s.indexOf(' '); return i < 0 ? {f: s, l: ''} : {f: s.slice(0, i), l: s.slice(i + 1).replace(/\s+/g, '')}; }
function adPtSame_(a, b){ var q = function(x){ return x.split('').sort().join(''); }; return !!a.f && (a.f === b.f || (a.f.length >= 5 && q(a.f) === q(b.f))) && (!a.l || !b.l || a.l.indexOf(b.l) === 0 || b.l.indexOf(a.l) === 0); }
function adPhysio_(name, d, by, C){
  var ss = SpreadsheetApp.openById(AD_ROSTER), sh = ss.getSheetByName('กายภาพ'), v = sh.getDataRange().getDisplayValues(), th = BRANCHES[BRANCH].th, me0 = adPtNm_(name), hit = [], ask = {}, memo = {};
  var other = C.rows.filter(function(o){ return o['Active/Not'] === 'Active' && o._n !== name; }).map(function(o){ return adPtNm_(o._n); });
  var kind = function(n){ if (memo[n] != null) return memo[n]; var x = adPtNm_(n), me1 = adPtSame_(x, me0), oth = other.some(function(o){ return adPtSame_(x, o); }); return memo[n] = me1 ? (oth ? 2 : 1) : !oth && x.f.length >= 4 && adSkel_(x.f) === adSkel_(me0.f) && (!x.l || !me0.l || me0.l.indexOf(x.l) === 0) ? 2 : 0; };
  for (var i = 1; i < v.length; i++) if (v[i][0] && v[i][5] && v[i][2] === th && v[i][1] >= d && v[i][8] !== 'ลา' && !/ทำแล้ว/.test(v[i][9])){ var kd = kind(v[i][5]); if (kd === 1) hit.push(i); else if (kd === 2) ask[v[i][5]] = (ask[v[i][5]] || 0) + 1; }
  ask = Object.keys(ask).map(function(n){ return n + ' ' + ask[n] + ' คิว'; }); if (!hit.length) return {ids: [], ask: ask};
  var bk = ss.getSheetByName('กายภาพ_ออกแล้ว'); if (!bk){ bk = ss.insertSheet('กายภาพ_ออกแล้ว'); bk.getRange(1, 1, 1, v[0].length + 2).setValues([v[0].concat(['เอาออกโดย', 'เอาออกเมื่อ'])]); }
  var now = naNowTxt_(), rows = hit.map(function(i){ return v[i].concat([by, now]); });
  adRoom_(bk, rows.length).getRange(bk.getLastRow() + 1, 1, rows.length, rows[0].length).setNumberFormat('@').setValues(rows); SpreadsheetApp.flush();
  var ids = {}, out = []; hit.forEach(function(i){ ids[v[i][0]] = 1; }); var col = sh.getRange(1, 1, sh.getLastRow(), 1).getDisplayValues();
  for (var r = col.length - 1; r >= 1; r--) if (col[r][0] && ids[col[r][0]] && sh.getRange(r + 1, 1).getDisplayValue() === col[r][0]){ sh.deleteRow(r + 1); out.push(col[r][0]); }
  return {ids: out, ask: ask};
}
/* คัดลอกแถวจากแท็บสำรองกลับแท็บจริง (ไม่ใส่ซ้ำถ้ารหัสมีอยู่แล้ว) */
function adPutBack_(ss, from, to, idCol, ids, keep){
  if (!ids || !ids.length) return 0; var a = ss.getSheetByName(from), b = ss.getSheetByName(to), h = dvHead_(b), w = h.length, v = a.getRange(2, 1, a.getLastRow() - 1, w).getValues(), have = {}, last = {};
  b.getRange(1, idCol + 1, b.getLastRow(), 1).getValues().forEach(function(r){ have[String(r[0])] = 1; }); v.forEach(function(r){ last[String(r[idCol])] = r; });
  var rows = ids.filter(function(x){ return last[x] && !have[x] && (!keep || keep(last[x])); }).map(function(x){ return last[x]; }); if (!rows.length) return 0;
  adRoom_(b, rows.length); var n = b.getLastRow(); b.getRange(n, 1, 1, w).copyFormatToRange(b, 1, w, n + 1, n + rows.length); b.getRange(n + 1, 1, rows.length, w).setValues(rows); return rows.length;
}

/* ---------- กดผิด: ยกเลิกการแจ้งออก คืนทุกอย่างกลับที่เดิม ภายใน 7 วัน ---------- */
function adUndo_(me, req){
  var S = [], name = '', run = function(k, fn){ try{ var t = fn(); if (t) S.push([k, t]); }catch(e){ S.push([k, 'ไม่สำเร็จ: ' + ((e && e.message) || e), 1]); } };
  ambLock_(function(){
    var L = adLogs_(), o = L.rows.filter(function(x){ return x.id === String(req.id); })[0]; if (!o) throw new Error('ไม่พบรายการแจ้งออกนี้'); if (o.st !== 'ออก') throw new Error('รายการนี้ยกเลิกหรือรับกลับไปแล้ว'); if (o.at.slice(0, 10) < dvAddDay_(adToday_(), -7)) throw new Error('เกิน 7 วันแล้ว ให้ใช้ "รับกลับเข้าพัก"');
    name = o.n; var b = o.bk || {}, today = adToday_(), C = adCP_(), p = C.rows.filter(function(x){ return x._n === name; })[0]; if (!p) throw new Error('ไม่พบชื่อนี้ในแอปสาขา'); var ss = dvSS_();
    adWrite_(C, p, {'Active/Not': 'Active'}, me, o.id, name, 'ยกเลิกการแจ้งออก'); S.push(['แอปสาขา', 'กลับมา Active']);
    run('ทะเบียนกลาง', function(){ if (!b.reg) return ''; var G = adReg_(), R = G.rows.filter(function(x){ return String(x.ResidentID) === b.reg.id; })[0]; if (!R) return ''; adRegSet_(G, R, {Status: /^(Active|จองล่วงหน้า)$/.test(b.reg.st) ? b.reg.st : 'Active', 'วันที่ออก': b.reg.out && b.reg.st !== 'ออกแล้ว' ? b.reg.out : '', 'หมายเหตุ': b.reg.nt}); return 'คืนแล้ว'; });
    run('ระบบยา', function(){ if (!b.res) return ''; var t = table_('Residents'); t.rows.forEach(function(r){ if (b.res.indexOf(String(r.ResidentID)) >= 0) writeCells_(t, r._row, {Active: true}); });
      var n = 0; if ((b.cup || []).length && o.at.slice(0, 10) === today){ var T = cupsToday_().cups, col = T.h.indexOf('Status') + 1; T.rows.forEach(function(c){ if (b.cup.indexOf(String(c.CupID)) >= 0 && c.Status === 'ยกเลิก'){ T.sh.getRange(c._row, col).setValue('รอจัด'); n++; } }); } return 'คืนแล้ว' + (n ? ' ถ้วยยาวันนี้ ' + n + ' ถ้วย' : ''); });
    run('คิวกายภาพ', function(){ var n = adPutBack_(SpreadsheetApp.openById(AD_ROSTER), 'กายภาพ_ออกแล้ว', 'กายภาพ', 0, b.pt); return (b.pt || []).length ? 'คืน ' + n + ' คิว' : ''; });
    run('นัดหมอ', function(){ var h = dvHead_(dvSheet_()), n = adPutBack_(ss, DV_DEL_TAB, DV_TAB, dvApptCols_(h).id, b.ap); dvCDel_('dva2:' + BRANCH); return (b.ap || []).length ? 'คืน ' + n + ' นัด' : ''; });
    var each = function(sh, idc, L2, fn){ if (!L2 || !L2.length) return 0; var h = dvHead_(sh), v = sh.getRange(1, h.indexOf(idc) + 1, sh.getLastRow(), 1).getValues().map(function(r){ return String(r[0]); }), n = 0; L2.forEach(function(x){ var i = v.indexOf(String(Array.isArray(x) ? x[0] : x)); if (i > 0){ fn(function(k, val){ sh.getRange(i + 1, h.indexOf(k) + 1).setValue(val); }, x); n++; } }); return n; };
    run('งานประจำและแจ้งอาการ', function(){ var n = each(ss.getSheetByName('Care_Schedule'), 'ID', b.care, function(put, x){ put('สิ้นสุดวันที่', x[1] ? adMdy_(x[1]) : ''); }) + each(ss.getSheetByName('Change_Alert'), 'ID', b.al, function(put){ put('สถานะ', 'รอพยาบาล'); }); return n ? 'คืน ' + n + ' รายการ' : ''; });
    run('ใบขอของ', function(){ var n = each(srSheet_(SR_REQ), 'ID', b.sr, function(put, x){ put('ไม่ต้องรอแล้ว', false); put('สถานะ', x[1]); }) + each(SpreadsheetApp.openById(SR_WH_ID).getSheetByName(SR_WH_TAB), 'ID', b.wh, function(put, x){ put('สถานะ', x[1]); put('หมายเหตุ', x[2]); }); return n ? 'คืน ' + n + ' รายการ' : ''; });
    run('อาหารสายยาง', function(){ if (!b.feed || b.feed === 'home') return ''; var F = adFeed_(name); if (F) F.set({status: b.feed}); return 'คืนแล้ว'; });
    adLogSet_(L, o, {st: 'ยกเลิกการแจ้งออก ' + naWho_(me) + ' ' + naNowTxt_()});
  });
  adBust_(name); return {ok: true, n: name, steps: S};
}
/* ของที่ต้องคืน: ติ๊กคืนแล้ว + จำนวนที่นับจริง */
function adRet_(me, req){
  return ambLock_(function(){ var L = adLogs_(), o = L.rows.filter(function(x){ return x.id === String(req.id); })[0], i = Number(req.i); if (!o || !o.back || !o.back[i]) throw new Error('ไม่พบรายการ'); var x = o.back[i];
    x.ok = req.ok ? naWho_(me) + ' ' + naNowTxt_() : ''; x.c = adStr_(req.c, 40); adLogSet_(L, o, {back: o.back}); return {ok: true, back: o.back}; });
}
/* คนที่ออกแล้ว: รายการแจ้งออก 60 วัน + ของที่ยังไม่คืน */
function adGone_(){ var cut = dvAddDay_(adToday_(), -60), u = dvAddDay_(adToday_(), -7); return {ok: true, L: adLogs_().rows.filter(function(o){ return o.st === 'ออก' && o.at.slice(0, 10) >= cut; }).reverse().map(function(o){ return {id: o.id, n: o.n, d: o.d, why: o.why, by: o.by, at: o.at, steps: o.steps || [], back: o.back || [], undo: o.at.slice(0, 10) >= u ? 1 : 0}; })}; }
/* ใครกด Inactive ในแอปสาขา: ไม่เก็บกวาดเอง (แอปใครกดก็ได้) ขึ้นรายชื่อให้ CS/แอดมินยืนยันบนเว็บก่อน (Note 23/12 16:04)
   ยืนยัน = op out ตามปกติ · กดผิด = op stay กลับเป็น Active */
function adLeft_(C, G){
  var cut = dvAddDay_(adToday_(), -14), code = AD_CODE[BRANCH], seen = {}; adLogs_().rows.forEach(function(o){ if (o.st === 'ออก' && o.at.slice(0, 10) >= dvAddDay_(cut, -1)) seen[adNorm_(o.n)] = 1; });
  return C.rows.filter(function(o){ return o['Active/Not'] === 'Inactive' && !seen[adNorm_(o._n)] && !adSkip_(o._n, String(o.Zone || '').trim()); }).map(function(o){ var R = adRegHit_(G, code, o._n), d = R && R.Status === 'ออกแล้ว' ? adRegDate_(R['วันที่ออก']) : ''; return d && d >= cut ? {o: o, d: d} : null; }).filter(Boolean);
}
function adStay_(me, req){
  var name = String(req.name || '').trim(), S = [];
  ambLock_(function(){ var C = adCP_(), G = adReg_(), x = adLeft_(C, G).filter(function(x){ return x.o._n === name; })[0]; if (!x) throw new Error('คนนี้ไม่ได้รอยืนยันแล้ว');
    adWrite_(C, x.o, {'Active/Not': 'Active'}, me, naId_(req), name, 'ยังไม่ออก แก้ที่กดในแอปสาขา'); S.push(['แอปสาขา', 'กลับมา Active']); SpreadsheetApp.flush();
    var R = adRegHit_(G, AD_CODE[BRANCH], name); if (R) adRegSet_(G, R, {Status: 'Active', 'วันที่ออก': ''});
    var t = table_('Residents'), L = t.rows.filter(function(r){ return r.Branch === BRANCH && adNorm_(r.Name) === adNorm_(name); }).slice(-1); if (L.length && !nfTF_(L[0].Active)) writeCells_(t, L[0]._row, {Active: true});
    var F = adFeed_(name); if (F && F.o.status === 'home') F.set({status: 'current', prevStatus: ''}); });
  adBust_(name); return {ok: true, n: name};
}
/* ---------- สิทธิ์: สร้างคนไข้ รับกลับ ย้าย แจ้งออก = CS กับแอดมินเท่านั้น (คุณ Note 23/12) · พยาบาลแก้และยืนยันข้อมูลดูแล ---------- */
function adBoss_(me, who){
  var a = me.ap; if (!a) return false; if (a.admin || /CS|แอดมิน/.test(String(a.kind))) return true; if (!who || !who.sub) return false;   // คนที่เป็นทั้งพยาบาลและ CS
  var c = CacheService.getScriptCache(), k = 'adboss:' + who.sub, hit = c.get(k); if (hit) return hit === '1'; var ok = false;
  try{ var v = SpreadsheetApp.openById(NA_SUP_ID).getSheetByName('Web_Users').getDataRange().getValues(), h = v[0].map(String); ok = v.some(function(r){ return String(r[h.indexOf('LineUserId')]) === who.sub && r[h.indexOf('สถานะ')] === 'approved' && /CS|แอดมิน/.test(String(r[h.indexOf('บทบาท')])); }); }catch(e){}
  c.put(k, ok ? '1' : '0', 300); return ok;
}
/* ---------- apartmentery (สำเนาในแท็บ Web_apartmentery ดึงมาเป็นรอบ อ่านอย่างเดียว) + ลิงก์ที่ CS ยืนยัน (เก็บเลขลูกค้า ไม่ใช่แค่ชื่อ) ---------- */
var AD_APT = 'Web_apartmentery', AD_APL = 'Web_ลิงก์_apartmentery';
function adApt_(){ var ss = SpreadsheetApp.openById(AD_REG), sh = ss.getSheetByName(AD_APT), l = ss.getSheetByName(AD_APL), code = AD_CODE[BRANCH], at = '', L = [], K = [];
  if (sh && sh.getLastRow() > 1) sh.getDataRange().getDisplayValues().slice(1).forEach(function(r){ at = r[7] || at; if (r[2] === code) L.push({c: r[0], n: r[1], u: r[3], b: r[4], s: r[5], e: r[6]}); });   // customerId, name, branch, unit, bookingId, start, end, updated
  if (l && l.getLastRow() > 1) l.getDataRange().getDisplayValues().slice(1).forEach(function(r){ if (r[0] === code) K.push({n: r[1], c: r[3], an: r[4]}); });
  return {at: at, L: L, K: K}; }
function adAptOf_(name, uid){ var A = adApt_(), k = K(A.K), hit = k && A.L.filter(function(x){ return x.c === k.c; })[0], same = A.L.filter(function(x){ return dvNorm_(x.n) === dvNorm_(name); });
  function K(a){ return a.filter(function(x){ return adNorm_(x.n) === adNorm_(name); }).pop(); }
  if (k) return {st: 'link', c: k.c, n: hit ? hit.n : k.an, u: hit ? hit.u : '', at: A.at}; if (same.length === 1) return {st: 'same', c: same[0].c, n: same[0].n, u: same[0].u, at: A.at};
  // สัญญาที่เพิ่งเริ่ม: ตัดของคนอื่นที่พักอยู่แล้วออก เหลือเฉพาะที่น่าจะเป็นคนนี้
  var code = AD_CODE[BRANCH], rec = A.L.filter(function(x){ return x.s >= dvAddDay_(adToday_(), -14); }), oth = rec.length ? adReg_().rows.filter(function(o){ return o.Branch === code && o.Status === 'Active' && adNorm_(o['ชื่อในแอปสาขา']) !== adNorm_(name); }).map(function(o){ return o['ชื่อในแอปสาขา']; }) : [];
  return {st: A.L.length ? 'none' : 'nodata', at: A.at, cand: A.L.filter(function(x){ return adNear_(x.n, name) || same.indexOf(x) >= 0; }).concat(rec.filter(function(x){ return !oth.some(function(n){ return adNear_(n, x.n); }); })).filter(function(x, i, a){ return a.indexOf(x) === i; }).slice(0, 8)}; }
function adAptSet_(me, req){ var name = String(req.name || '').trim(), A = adApt_(), x = A.L.filter(function(y){ return y.c === String(req.c); })[0]; if (!x) throw new Error('ไม่พบลูกค้านี้ในข้อมูล apartmentery รอบล่าสุด');
  ambLock_(function(){ var ss = SpreadsheetApp.openById(AD_REG), sh = ss.getSheetByName(AD_APL); if (!sh){ sh = ss.insertSheet(AD_APL); sh.appendRow(['สาขา', 'ชื่อในแอปสาขา', 'ResidentID', 'customerId', 'ชื่อใน apartmentery', 'bookingId', 'ห้อง', 'ยืนยันโดย', 'เมื่อ']); }
    var R = adRegHit_(adReg_(), AD_CODE[BRANCH], name); sh.appendRow([AD_CODE[BRANCH], name, R ? String(R.ResidentID) : '', x.c, x.n, x.b, x.u, naWho_(me), naNowTxt_()]); });
  return {ok: true, apt: adAptOf_(name)}; }
/* LINE ญาติ: อ่านแท็บของสคริปต์ LINE สาขา (อ่านอย่างเดียว) · จับคู่จากชื่อ ไม่สนช่องว่างและคำนำหน้า */
var AD_LINE = {Rama3: '1YLhdh4tzdTDLyYdu1Wd1j1-3Ly1MIkFOU1SAuAdaqV8', Victory: '1NSwo_NDfTaPgzhOzRKn-qQ-0CjcTv8ni-W1zMWN40NQ', Srinakarin: '1ykXYvdgYEksHsIYOI1SjoEGkOaVqcqBn6FE9Z-ojWMY'};
function adLine_(name){ var ss = SpreadsheetApp.openById(AD_LINE[BRANCH]), k = dvNorm_(name), ids = {};
  [['คำขอลงทะเบียน', 7], ['ผู้ติดต่อ LINE', 6]].forEach(function(t){ var sh = ss.getSheetByName(t[0]); if (!sh || sh.getLastRow() < 2) return; sh.getRange(2, 1, sh.getLastRow() - 1, t[1]).getValues().forEach(function(r){ if (r[5] === true && r[1] && r[4] && dvNorm_(r[4]) === k) ids[r[1]] = 1; }); });
  return Object.keys(ids).length; }

/* ---------- หลังบันทึก: ระบบอื่นได้ชื่อหรือยัง + ใส่ชื่อญาติแทน "ญาติ (รอชื่อ)" ที่ UWC Sync สร้างจากเบอร์ ---------- */
function adStatus_(req){
  var name = String(req.name || '').trim(), R = adRegHit_(adReg_(), AD_CODE[BRANCH], name), r = table_('Residents').rows.filter(function(x){ return x.Branch === BRANCH && adNorm_(x.Name) === adNorm_(name) && nfTF_(x.Active); })[0], rel = '';
  if (r){ var t = table_('Relatives'), L = t.rows.filter(function(x){ return x.ResidentID === r.ResidentID; }), w = L.filter(function(x){ return String(x.Name).trim() === 'ญาติ (รอชื่อ)'; })[0]; rel = L.length ? 'ok' : '';
    if (w){ var o = adCP_().rows.filter(function(x){ return x._n === name; })[0], m = o && String(o['ญาติผู้ติดต่อ'] || '').trim().match(/^(.*?)(?:\s*\(([^)]*)\))?$/);
      if (m && m[1] && ambTel_(w.Phone) === ambTel_(o.Phone)){ var set = {Name: adTxt_(m[1])}; if (m[2] && PF_REL.indexOf(m[2]) >= 0 && !w.Relation) set.Relation = m[2]; writeCells_(t, w._row, set); } else rel = 'wait'; } }
  var line = -1, apt = null; try{ line = adLine_(name); }catch(e){} try{ apt = adAptOf_(name); }catch(e){}
  return {ok: true, uid: R ? String(R.ResidentID) : '', st: R ? String(R.Status) : '', med: r ? 1 : 0, rel: rel, line: line, apt: apt};
}
function adPhoto_(me, req){
  NA_IMG[AD_CP] = ['Upload']; var name = String(req.name || '').trim(), f = naPhoto_({tab: AD_CP, col: 'Upload', photo: req.photo, id: req.id}).file;
  ambLock_(function(){ var C = adCP_(), o = C.rows.filter(function(x){ return x._n === name; })[0]; if (!o) throw new Error('ไม่พบชื่อนี้ในแอปสาขา'); adWrite_(C, o, {Upload: f}, me, String(req.id || ''), name, ''); });
  adBust_(name); return {ok: true, file: f};
}
