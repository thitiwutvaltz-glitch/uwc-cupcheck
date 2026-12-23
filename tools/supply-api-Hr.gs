/**
 * หน้าเว็บ 👥 สมัครงาน (uwellcareplus.com/app/hr/) · ไฟล์เพิ่มในโปรเจกต์ UWC Supply API · 15/12/2569
 * อ่านชีต "ทะเบียนพนักงาน - Uwellcare" (ชุดเดียวกับแอป AppSheet ทะเบียนพนักงาน)
 *   - แท็บ ผู้สมัคร: ใบสมัครงาน (จาก Google Form) แก้ได้แค่ สถานะ + หมายเหตุ HR (ค่าเหมือน AppSheet)
 *   - แท็บ ฟอร์มข้อมูลพนักงาน: ฟอร์มข้อมูลพนักงาน อ่านอย่างเดียว เลขบัตร/บัญชี ส่งเมื่อแตะดูทีละคน (บันทึกว่าใครดู)
 *   - แท็บ Web_HR_Check (สร้างเอง): ใครกด "ตรวจแล้ว" ฟอร์มไหน (ไม่แตะแท็บที่ฟอร์มเขียน)
 * ใครเข้าได้: คุณ Note (ADMINS) + แถวที่ สถานะ = approved ในแท็บ Web_Users ของชีตนี้ (แอดมินเพิ่มเอง)
 * ไม่มีการลบ ไม่มีการเพิ่มแถวในแท็บของฟอร์ม
 */
var HR_ID = '1WlueiUbRghaayynmMB_kp2xm2ZtrH5d_1_gUf3kMjSk';
var HR_T = { app: 'ผู้สมัคร', reg: 'ฟอร์มข้อมูลพนักงาน', users: 'Web_Users', chk: 'Web_HR_Check', log: 'Web_Log' };
var HR_ST = ['ใหม่', 'นัดสัมภาษณ์แล้ว', 'รับเข้าทำงาน', 'ไม่ผ่าน/ไม่มา'];
var HR_SECRET = ['เลขบัตรประชาชน / บัตรชมพู / พาสปอร์ต (ถ้ามี)', 'เลขบัญชี'];

function hrSs_() { return SpreadsheetApp.openById(HR_ID); }
function hrSheet_(name, head) {
  var s = hrSs_(), sh = s.getSheetByName(name);
  if (!sh && head) { sh = s.insertSheet(name); sh.appendRow(head); sh.setFrozenRows(1); }
  return sh;
}
function hrRows_(name) {
  var sh = hrSheet_(name); if (!sh) return { head: [], rows: [] };
  var v = sh.getDataRange().getDisplayValues(), head = v.shift() || [];
  return { head: head.map(function (h) { return String(h).trim(); }), rows: v };
}
/* สิทธิ์ (Note 15/12): สถานะ approved = เห็นทุกอย่าง · "สมัครเท่านั้น" = เห็นแค่ผู้สมัครงาน (ไม่เห็นฟอร์มข้อมูลพนักงาน/เลขบัตร/บัญชี) เช่น พยาบาลผู้สัมภาษณ์ */
var HR_APPS_ONLY = 'สมัครเท่านั้น';
function hrLevel_(sub) {   // 'full' | 'apps' | ''
  if (ADMINS.indexOf(sub) >= 0) return 'full';
  var c = CacheService.getScriptCache(), k = 'hrl:' + sub, h = c.get(k);
  if (h != null) return h === '-' ? '' : h;
  var sh = hrSheet_(HR_T.users, ['LineUserId', 'LineName', 'ชื่อ', 'สถานะ', 'วันที่ขอ', 'หมายเหตุ']);
  var v = sh.getDataRange().getValues(), lv = '';
  for (var i = 1; i < v.length; i++) if (String(v[i][0]).trim() === sub) {
    var st = String(v[i][3]).trim();
    if (st === 'approved') lv = 'full'; else if (st === HR_APPS_ONLY && lv !== 'full') lv = 'apps';
  }
  try { c.put(k, lv || '-', 120); } catch (e) {}
  return lv;
}
function hrAllowed_(sub) { return !!hrLevel_(sub); }
function hrLog_(who, action, ref, detail) {
  try {
    var sh = hrSheet_(HR_T.log, ['เวลา', 'LineUserId', 'ชื่อ', 'คำสั่ง', 'อ้างอิง', 'รายละเอียด']);
    sh.appendRow([new Date(), who.sub, who.name, action, ref || '', String(detail || '').slice(0, 300)]);
  } catch (e) {}
}
function hrMask_(s) { s = String(s || '').replace(/\s/g, ''); return s ? '••••' + s.slice(-4) : ''; }

// เรียกจาก doPost ก่อนตรวจสิทธิ์เบิกของ: action ที่ขึ้นต้นด้วย hr
function hr_(b, who) {
  var lv = hrLevel_(who.sub);
  if (!lv) return { ok: false, error: 'หน้านี้เฉพาะแอดมิน', code: 'denied' };
  if (lv === 'apps' && (b.action === 'hrCheckReg' || b.action === 'hrReveal')) return { ok: false, error: 'บัญชีนี้ดูได้เฉพาะผู้สมัครงาน', code: 'denied' };
  if (/^hrCert/.test(String(b.action))) return lv === 'full' ? hrCert_(b, who) : { ok: false, error: 'บัญชีนี้ดูได้เฉพาะผู้สมัครงาน', code: 'denied' };   // ใบรับรองพนักงาน (HrCert.gs)
  var fn = { hrList: hrList_, hrSetApp: hrSetApp_, hrCheckReg: hrCheckReg_, hrReveal: hrReveal_ }[b.action];
  if (!fn) return { ok: false, error: 'ไม่รู้จักคำสั่ง' };
  var out = fn(b, who) || {};
  if (lv === 'apps' && b.action === 'hrList') { out.regs = []; out.appsOnly = true; }
  out.ok = true; return out;
}
function hrList_(b, who) {
  var a = hrRows_(HR_T.app), r = hrRows_(HR_T.reg), ck = hrRows_(HR_T.chk), seen = {};
  ck.rows.forEach(function (x) { seen[String(x[0])] = { by: x[2], at: x[1] }; });
  var apps = a.rows.map(function (row, i) {
    var o = { row: i + 2 }; a.head.forEach(function (h, j) { if (h) o[h] = row[j]; }); return o;
  }).filter(function (o) { return o['ประทับเวลา'] || o['ชื่อ-นามสกุล']; });
  var sec = r.head.map(function (h) { return HR_SECRET.indexOf(h) >= 0; });
  var regs = r.rows.map(function (row, i) {
    var o = { row: i + 2 };
    r.head.forEach(function (h, j) { if (h) o[h] = sec[j] ? hrMask_(row[j]) : row[j]; });
    o._chk = seen[String(row[0])] || null; return o;
  }).filter(function (o) { return o['ประทับเวลา']; });
  return { apps: apps, regs: regs, st: HR_ST, at: new Date().toISOString() };
}
// แก้สถานะ/หมายเหตุของผู้สมัคร 1 แถว · ts = ประทับเวลาของแถว (กันแถวเลื่อน)
function hrSetApp_(b, who) {
  var row = +b.row, sh = hrSheet_(HR_T.app);
  if (!(row >= 2) || row > sh.getLastRow()) throw new Error('ไม่พบแถว');
  var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(function (h) { return String(h).trim(); });
  var cTs = head.indexOf('ประทับเวลา') + 1, cSt = head.indexOf('สถานะ') + 1, cNote = head.indexOf('หมายเหตุ HR') + 1;
  if (!cTs || !cSt || !cNote) throw new Error('หัวคอลัมน์ในชีตเปลี่ยน');
  if (String(sh.getRange(row, cTs).getDisplayValue()) !== String(b.ts)) throw new Error('ข้อมูลในชีตเปลี่ยน กรุณาโหลดใหม่');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (b.status != null) { if (HR_ST.indexOf(b.status) < 0) throw new Error('สถานะไม่ถูกต้อง'); sh.getRange(row, cSt).setValue(b.status); }
    if (b.note != null) sh.getRange(row, cNote).setValue(String(b.note).slice(0, 1000));
  } finally { lock.releaseLock(); }
  hrLog_(who, 'hrSetApp', 'ผู้สมัคร!' + row, (b.status || '') + ' | ' + (b.note || ''));
  return { row: row, status: b.status, note: b.note };
}
function hrCheckReg_(b, who) {
  var sh = hrSheet_(HR_T.chk, ['ประทับเวลาฟอร์ม', 'ตรวจเมื่อ', 'ผู้ตรวจ', 'LineUserId']);
  var ts = String(b.ts || ''); if (!ts) throw new Error('ไม่พบฟอร์ม');
  var v = sh.getDataRange().getDisplayValues();
  for (var i = 1; i < v.length; i++) if (v[i][0] === ts) return { by: v[i][2], at: v[i][1] };
  var at = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
  sh.appendRow(["'" + ts, at, who.name, who.sub]);
  hrLog_(who, 'hrCheckReg', ts, '');
  return { by: who.name, at: at };
}
// เลขบัตร/บัญชี ของฟอร์ม 1 แถว (ตรวจว่าแถวยังเป็นคนเดิม) บันทึกทุกครั้งว่าใครดู
function hrReveal_(b, who) {
  var r = hrRows_(HR_T.reg), i = +b.row - 2, row = r.rows[i];
  if (!row || String(row[0]) !== String(b.ts)) throw new Error('ข้อมูลในชีตเปลี่ยน กรุณาโหลดใหม่');
  var out = {}; r.head.forEach(function (h, j) { if (HR_SECRET.indexOf(h) >= 0) out[h] = row[j]; });
  hrLog_(who, 'hrReveal', 'ฟอร์มข้อมูลพนักงาน!' + b.row, '');
  return { secret: out };
}

/* ---------- ฟอร์มข้อมูลพนักงานบนเว็บ (uwellcareplus.com/join/) แทน Google Form · ไม่ต้องเข้า LINE ----------
   เขียนแถวใหม่ลงแท็บ ฟอร์มข้อมูลพนักงาน ตามชื่อหัวคอลัมน์เดิม (หน้า 👥 สมัครงาน และแอป AppSheet อ่านได้เหมือนเดิม)
   กันสแปม: ช่องล่อบอท (hp) ต้องว่าง, จำกัดทั้งระบบ 40 ฟอร์ม/ชั่วโมง, ตัดความยาวทุกช่อง */
var JOIN_FIELDS = ['สถานะ','รหัสพนักงาน (ถ้าทราบ)','คำนำหน้า','ชื่อ','นามสกุล','ชื่อเล่น','เลขบัตรประชาชน / บัตรชมพู / พาสปอร์ต (ถ้ามี)','วันเกิด','เพศ','สัญชาติ',
  'เบอร์โทรศัพท์','LINE ID','อีเมล (ถ้ามี)','ที่อยู่ปัจจุบัน','ที่อยู่ตามบัตรประชาชน','วุฒิการศึกษาสูงสุด','ชื่อ-นามสกุล ผู้ติดต่อฉุกเฉิน','ความสัมพันธ์','เบอร์ผู้ติดต่อฉุกเฉิน',
  'ตำแหน่ง','สาขา','วันที่เริ่มงาน (ถ้าทราบ)','เงินเดือนที่คาดหวัง (บาท/เดือน)','ธนาคาร','เลขบัญชี','ชื่อบัญชี','เคยมีประกันสังคมหรือไม่','โรงพยาบาลตามสิทธิประกันสังคม (ถ้ามี)','การยินยอมข้อมูลส่วนบุคคล'];
var JOIN_NEED = ['สถานะ','คำนำหน้า','ชื่อ','นามสกุล','ชื่อเล่น','วันเกิด','เพศ','สัญชาติ','เบอร์โทรศัพท์','ที่อยู่ปัจจุบัน','ที่อยู่ตามบัตรประชาชน','วุฒิการศึกษาสูงสุด',
  'ชื่อ-นามสกุล ผู้ติดต่อฉุกเฉิน','ความสัมพันธ์','เบอร์ผู้ติดต่อฉุกเฉิน','ตำแหน่ง','สาขา','เคยมีประกันสังคมหรือไม่','การยินยอมข้อมูลส่วนบุคคล'];
var JOIN_DATES = ['วันเกิด','วันที่เริ่มงาน (ถ้าทราบ)'];
function hrJoin_(b) {
  var f = b.f || {};
  if (b.hp) return { ok: true };   // บอท: ตอบเหมือนสำเร็จ แต่ไม่บันทึก
  JOIN_NEED.forEach(function (k) { if (!String(f[k] || '').trim()) throw new Error('กรุณากรอก: ' + k); });
  if (String(f['เบอร์โทรศัพท์']).replace(/\D/g, '').length < 9) throw new Error('เบอร์โทรศัพท์ไม่ถูกต้อง');
  var c = CacheService.getScriptCache(), hk = 'join:' + Utilities.formatDate(new Date(), TZ, 'yyyyMMddHH'), n = +(c.get(hk) || 0);
  if (n >= 40) throw new Error('มีคนส่งฟอร์มมากเกินไป กรุณาลองใหม่ภายหลัง');
  c.put(hk, String(n + 1), 3700);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = hrSheet_(HR_T.reg), head = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(function (h) { return String(h).trim(); });
    var row = head.map(function (h) {
      if (h === 'ประทับเวลา') return new Date();
      if (JOIN_FIELDS.indexOf(h) < 0) return '';
      var v = String(f[h] == null ? '' : f[h]).trim().slice(0, 500);
      if (JOIN_DATES.indexOf(h) >= 0 && /^\d{4}-\d{2}-\d{2}$/.test(v)) { var p = v.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
      if (/^[=+\-@]/.test(v)) v = "'" + v;   // กันสูตรในชีต
      if (h === 'เลขบัตรประชาชน / บัตรชมพู / พาสปอร์ต (ถ้ามี)' || h === 'เลขบัญชี' || h === 'เบอร์โทรศัพท์' || h === 'เบอร์ผู้ติดต่อฉุกเฉิน') v = v && v.charAt(0) !== "'" ? "'" + v : v;   // เก็บเลขศูนย์นำหน้า
      return v;
    });
    sh.appendRow(row);
  } finally { lock.releaseLock(); }
  return { ok: true };
}

/* ---------- ใบสมัครงานบนเว็บ (uwellcareplus.com/apply/) แทน Google Form "ใบสมัครงาน ยู เวล แคร์" · ไม่ต้องเข้า LINE ----------
   เขียนแถวใหม่ลงแท็บ ผู้สมัคร ตามชื่อหัวคอลัมน์ · คอลัมน์ "เงินเดือนที่คาดหวัง" ถ้ายังไม่มี สร้างต่อท้าย · สถานะเริ่ม = ใหม่ */
var APPLY_FIELDS = ['ชื่อ-นามสกุล','ชื่อเล่น','เบอร์โทรศัพท์','LINE ID','วันเกิด','ที่อยู่ปัจจุบัน (เขต/อำเภอ, จังหวัด)','ตำแหน่งที่สมัคร','สาขาที่สะดวกทำงาน',
  'ผ่านหลักสูตรผู้ดูแลผู้สูงอายุ 420 ชั่วโมงหรือยัง','มีใบรับรองผู้ให้บริการ สบส. (ขึ้นทะเบียนกับกรม สบส.) หรือยัง','ประสบการณ์ดูแลผู้สูงอายุ/ผู้ป่วย','เวรที่ทำได้ (เวรละ 12 ชั่วโมง)',
  'วันที่เริ่มงานได้','เงินเดือนที่คาดหวัง','รู้จักเราจากช่องทางไหน','ข้อมูลเพิ่มเติม (ถ้ามี)','การยินยอมข้อมูลส่วนบุคคล'];
var APPLY_NEED = ['ชื่อ-นามสกุล','เบอร์โทรศัพท์','วันเกิด','ที่อยู่ปัจจุบัน (เขต/อำเภอ, จังหวัด)','ตำแหน่งที่สมัคร','สาขาที่สะดวกทำงาน',
  'ผ่านหลักสูตรผู้ดูแลผู้สูงอายุ 420 ชั่วโมงหรือยัง','มีใบรับรองผู้ให้บริการ สบส. (ขึ้นทะเบียนกับกรม สบส.) หรือยัง','ประสบการณ์ดูแลผู้สูงอายุ/ผู้ป่วย','เวรที่ทำได้ (เวรละ 12 ชั่วโมง)','การยินยอมข้อมูลส่วนบุคคล'];
var APPLY_DATES = ['วันเกิด','วันที่เริ่มงานได้'];
function hrApply_(b) {
  var f = b.f || {};
  if (b.hp) return { ok: true };
  APPLY_NEED.forEach(function (k) { if (!String(f[k] || '').trim()) throw new Error('กรุณากรอก: ' + k); });
  if (String(f['เบอร์โทรศัพท์']).replace(/\D/g, '').length < 9) throw new Error('เบอร์โทรศัพท์ไม่ถูกต้อง');
  var c = CacheService.getScriptCache(), hk = 'apply:' + Utilities.formatDate(new Date(), TZ, 'yyyyMMddHH'), n = +(c.get(hk) || 0);
  if (n >= 40) throw new Error('มีคนส่งใบสมัครมากเกินไป กรุณาลองใหม่ภายหลัง');
  c.put(hk, String(n + 1), 3700);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = hrSheet_(HR_T.app), lc = sh.getLastColumn();
    var head = sh.getRange(1, 1, 1, lc).getDisplayValues()[0].map(function (h) { return String(h).trim(); });
    if (head.indexOf('เงินเดือนที่คาดหวัง') < 0) { sh.getRange(1, lc + 1).setValue('เงินเดือนที่คาดหวัง'); head.push('เงินเดือนที่คาดหวัง'); }
    var row = head.map(function (h) {
      if (h === 'ประทับเวลา') return new Date();
      if (h === 'สถานะ') return 'ใหม่';
      if (APPLY_FIELDS.indexOf(h) < 0) return '';
      var v = String(f[h] == null ? '' : f[h]).trim().slice(0, 500);
      if (APPLY_DATES.indexOf(h) >= 0 && /^\d{4}-\d{2}-\d{2}$/.test(v)) { var p = v.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
      if (/^[=+\-@]/.test(v) || (h === 'เบอร์โทรศัพท์' && v)) v = "'" + v;
      return v;
    });
    sh.appendRow(row);
  } finally { lock.releaseLock(); }
  return { ok: true };
}
