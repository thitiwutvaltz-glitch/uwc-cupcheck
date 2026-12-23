/**
 * Nutri.gs — 📋 นักโภชนาการเปิดแฟ้มคนไข้ได้ แบบดูอย่างเดียว (23/12/2569 Note: "เพิ่มปุ่มให้นักโภชน์เห็นแฟ้มคนไข้แต่แก้ไม่ได้")
 * ใครได้: แถว approved ในแท็บ Feed_Users ของหน้าอาหาร ที่ไม่ใช่แม่ครัว และไม่ได้เป็นผู้ใช้ระบบยา (ผู้ใช้ระบบยาใช้สิทธิ์เดิม)
 * ทำได้: เฉพาะคำสั่งอ่านใน NU_READ นอกนั้นปฏิเสธทั้งหมด รวมทุกคำสั่งบันทึก แก้ ลบ · ไม่ส่งชื่อและเบอร์ญาติ
 * ติดตั้ง: เพิ่มไฟล์นี้ในโปรเจกต์ "UWC CupCheck API" แล้วใน doPost (Code.gs) เพิ่มก่อนบรรทัด if (!u || u.Status !== 'approved'):
 *   if (a === 'doctor' && (!u || u.Status !== 'approved')) { var nu = nuUser_(who.sub); if (nu) return json_(nuDoctor_(nu, req)); }
 */
var NU_READ = {sum:1, daily:1, diet:'get', pfile:'get', weight:'get'};   // ค่าเป็นข้อความ = ต้องตรงกับ req.sub

function nuUser_(sub){
  if (!sub) return null;
  var c = CacheService.getScriptCache(), k = 'nu1:' + sub, hit = c.get(k); if (hit) return hit === '-' ? null : JSON.parse(hit);
  var v = SpreadsheetApp.openById(DT_FEED_ID).getSheetByName('Feed_Users').getDataRange().getDisplayValues(), h = v[0].map(function(x){ return String(x).trim(); }), iS = h.indexOf('Status'), iR = h.indexOf('บทบาท'), u = null;
  if (iS < 0) return null;
  for (var i = 1; i < v.length; i++) if (String(v[i][0]).trim() === sub) {   // คอลัมน์แรก = LINE userId (เหมือน feedUser_ ใน feed-api.gs)
    if (String(v[i][iS]).trim() === 'approved' && !/^(แม่ครัว|cook)$/i.test(iR < 0 ? '' : String(v[i][iR]).trim())) u = {StaffID:'', StaffName:String(v[i][1] || '').trim(), nutri:1};
    break;
  }
  c.put(k, u ? JSON.stringify(u) : '-', u ? 120 : 30); return u;
}
function nuDoctor_(u, req){
  var op = String(req.op || ''), ok = NU_READ.hasOwnProperty(op) ? NU_READ[op] : 0;
  if (!ok || (typeof ok === 'string' && String(req.sub || 'get') !== ok)) return {ok:false, error:'บัญชีนี้ดูแฟ้มได้อย่างเดียว'};
  var r = doctor_(u, req); if (!r || !r.ok) return r;
  if ('can' in r) r.can = false;
  if (op === 'sum' && r.person) { delete r.person.relative; delete r.person.phone; r.person.first = nuMask_(r.person.first); }
  if (op === 'pfile') { r.rel = []; if (r.last) { r.last.contact = null; r.last.restrain = null; r.last.lw = null; } if (r.f && r.f['แผนการดูแล']) r.f['แผนการดูแล'] = nuMask_(r.f['แผนการดูแล']); }
  r.ro = 1; return r;
}
/* เบอร์โทรและเลขบัตรที่พิมพ์ปนในข้อความแรกรับ */
function nuMask_(s){ return String(s || '').replace(/\d(?:[\s\-]?\d){8,}/g, '•••'); }
