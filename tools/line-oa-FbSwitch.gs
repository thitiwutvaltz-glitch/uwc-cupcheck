/**
 * FbSwitch.gs (สคริปต์ LINE OA ทุกสาขา) · 25/12/2569 คุณ Note สั่ง: ปุ่มเปิด/ปิดบอตตอบญาติแต่ละสาขาบนเว็บ
 * เรียกจาก ptRelay_ (PtRelay.gs) หลังตรวจ secret: if (b.mode === 'fbswitch') return fbSwitch_(b);
 * body: {mode:'fbswitch', set:'on'|'off'} · ไม่ส่ง set = อ่านสถานะอย่างเดียว
 * สวิตช์ตัวเดียวกับ fbOn / fbOff (Script Property FB_MODE) · คืนแค่สถานะกับจำนวน ไม่มีข้อความหรือชื่อ
 */
function fbSwitch_(b) {
  const P = PropertiesService.getScriptProperties();
  if (b.set === 'off') {
    if (P.getProperty('FB_MODE') === 'on') P.setProperty('FB_OFF_AT', String(Date.now()));
    P.deleteProperty('FB_MODE');
    console.log('แชตบอต: ปิดจากเว็บ');
  } else if (b.set === 'on') {
    P.setProperty('FB_MODE', 'on'); P.deleteProperty('FB_OFF_AT');
    console.log('แชตบอต: เปิดจากเว็บ');
    try { fbArm_(); } catch (e) { console.error('fbSwitch arm ' + e); }   // ตั้งเวลาเตือนคำถามที่ค้างอยู่ใหม่
  } else if (b.set) return { ok: false, error: 'bad set' };
  const on = P.getProperty('FB_MODE') === 'on', out = { ok: true, on: on, off: on ? 0 : Number(P.getProperty('FB_OFF_AT') || 0), bot: 0, nurse: 0, wait: 0 };
  try {
    const o = JSON.parse(P.getProperty('FB_OPEN') || '{}');
    out.wait = Object.keys(o).filter(function (k) { return !o[k].ok && Date.now() - o[k].t < 86400000; }).length;
    const sh = SpreadsheetApp.openById(FA_REG_SHEET_ID).getSheetByName(FB_LOG_TAB), last = sh ? sh.getLastRow() : 0;
    if (last > 1) {
      const from = Math.max(2, last - 299), day = function (d) { return Utilities.formatDate(d, 'Asia/Bangkok', 'yyyy-MM-dd'); }, now = day(new Date());
      sh.getRange(from, 1, last - from + 1, 6).getValues().forEach(function (r) {
        if (!(r[0] instanceof Date) || day(r[0]) !== now) return;
        if (/แจ้งพยาบาล$/.test(r[5])) out.nurse++; else if (r[5] === 'ตอบแล้ว') out.bot++;
      });
    }
  } catch (e) { console.error('fbSwitch count ' + e); out.nocount = true; }
  return out;
}
