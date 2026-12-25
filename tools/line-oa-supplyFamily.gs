/* สคริปต์ "LINE Webhook ลงทะเบียนญาติ" (ศรีนครินทร์) ไฟล์ RosterLine.gs · ใช้กับทั้ง 3 สาขา · 25/12/2569
   1) ใน supplyBranch_ ท้ายฟังก์ชัน แทนส่วน "20/11/2569 Note: ใบญาติไม่ต้องให้น้องกดรับของ" ถึงจบ ด้วย:  supplyFamily_(b, sr, wh, R2, W, col);
   2) แถวใหม่ของญาติเขียนสถานะ '🟡 รอญาติส่ง' (เดิม '⚪ ปิด ไม่ต้องรอ') 2 จุด
   3) เพิ่มโค้ดข้างล่างต่อท้ายไฟล์ */
/* 25/12/2569 Note: NA เป็นคนรับของจากญาติ (แทนกฎ 20/11 และ 23/12)
   - ขอตั้งแต่ SUP_FAM_RECV: ค้างจนกว่าจะรับครบหรือกด ไม่ต้องรอแล้ว · CS กด "เตรียมแล้ว" = แจ้งญาติแล้ว ไม่ปิดใบ
   - ขอก่อนวันนั้น: เหมือนเดิม (ปิดเมื่อ CS กดเตรียมแล้ว หรือรับครบ)
   - CS ปิด/ยกเลิกใบ → รายการที่ค้างฝั่งพยาบาลปิดตาม · ไม่แตะช่อง ไม่ต้องรอแล้ว เพราะรายงานญาติใช้ช่องนั้น */
var SUP_FAM_RECV = new Date(2026, 11, 18);
function supplyFamily_(b, sr, wh, R2, W, col) {
  var OPEN = ['รอเตรียม', 'รอส่วนกลาง', 'เตรียมแล้ว'], c = {}; R2.h.forEach(function (k, j) { c[k] = j + 1; });
  var got = function (r) { return Number(r['จำนวนรับ']) || 0; }, full = function (r) { return got(r) > 0 && got(r) >= Number(r['จำนวนขอ']); };
  var off = function (r) { return String(r['ไม่ต้องรอแล้ว']).toUpperCase() === 'TRUE'; }, isNew = function (r) { return r['วันที่ขอ'] instanceof Date && r['วันที่ขอ'] >= SUP_FAM_RECV; };
  var by = {}, put = function (r, k, v) { if (c[k]) sr.getRange(r._row, c[k]).setValue(v); };
  R2.rows.forEach(function (r) { if (r['ใบขอ'] && String(r['ขอจาก']) === 'ญาติ') (by[r['ใบขอ']] = by[r['ใบขอ']] || []).push(r); });
  W.rows.forEach(function (w) {
    if (w['สาขา'] !== b.name || !/\(ญาติ\)/.test(String(w['รายการขอ']))) return;
    var fr = by[w.ID] || [], st = String(w['สถานะ']), recent = fr.length > 0 && isNew(fr[0]);
    var set = function (k, v) { wh.getRange(w._row, col[k]).setValue(v); }, note = function (t) { set('หมายเหตุ', (w['หมายเหตุ'] ? w['หมายเหตุ'] + ' | ' : '') + t); };
    if (OPEN.indexOf(st) >= 0) {
      var txt = fr.filter(function (r) { return got(r) > 0 || off(r); }).map(function (r) {
        return r['ของ'] + (got(r) > 0 ? ' x' + got(r) : '') + (off(r) && !full(r) ? (got(r) > 0 ? ' / ' + r['ของ'] : '') + ' (ไม่ต้องรอแล้ว)' : ''); }).join(' / ');
      if (fr.length && fr.every(function (r) { return full(r) || (recent && off(r)); })) {
        var any = fr.some(function (r) { return got(r) > 0; });
        set('รายการที่รับ', txt); if (any) set('เวลารับของ', supplyFmt_(new Date()));
        note(any ? 'ใบญาติ: NA รับครบ (อัตโนมัติ)' : 'ใบญาติ: ไม่ต้องรอแล้วทุกรายการ (อัตโนมัติ)');
        st = any ? 'รับของแล้ว' : 'ยกเลิก'; set('สถานะ', st);
      } else if (st === 'เตรียมแล้ว' && !recent) {
        st = 'รับของแล้ว'; set('สถานะ', st); set('เวลารับของ', supplyFmt_(new Date())); set('หมายเหตุ', 'ใบญาติ: CS แจ้งญาติแล้ว ไม่ต้องรับของ');
      } else if (recent && txt && String(w['รายการที่รับ']) !== txt) set('รายการที่รับ', txt);
    }
    var open = OPEN.indexOf(st) >= 0;
    fr.forEach(function (r) {
      var s0 = String(r['สถานะ']);
      if (!isNew(r)) { if (s0 === '🟡 รอญาติส่ง') put(r, 'สถานะ', '⚪ ปิด ไม่ต้องรอ'); return; }
      if (/^✅/.test(s0)) return;
      var s1 = full(r) ? '✅ ครบแล้ว' : off(r) || !open ? '⚪ ปิด ไม่ต้องรอ' : got(r) > 0 ? '🟠 ได้บางส่วน' : '🟡 รอญาติส่ง';
      if (s1 !== s0) put(r, 'สถานะ', s1);
      if (open && st === 'เตรียมแล้ว' && r['เวลาจัด'] === '') { put(r, 'เวลาจัด', supplyFmt_(new Date())); put(r, 'ผู้จัด', w['ผู้เตรียม'] || 'CS'); }
    });
  });
}
