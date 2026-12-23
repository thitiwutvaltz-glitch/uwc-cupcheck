/**
 * NurseCount.gs — 🔢 นับยาทั้งคน ในหน้า ⚖️ ยอดนับไม่ตรง ของ uwellcareplus.com/med/ (เพิ่ม 23/12/2569)
 * เรียกผ่าน nurseForm_ (NurseForms.gs): op countHome / countGet / countSave · สิทธิ์และชื่อผู้นับใช้ nfWho_ เดิม
 * บันทึกลงตาราง Transactions แถวชนิด "นับยืนยัน" แบบเดียวกับแอประบบยา: recalcStock_ ใช้แถวนับล่าสุดเป็นยอดตั้งต้น (รอบถัดไป ~15 นาที)
 * ไม่แก้ ไม่ลบแถวเดิม · ไม่แตะรายการยา · ยาหัวเตียงไม่คิดยอด จึงไม่ให้นับ
 * ยาชื่อ+ความแรงเดียวกันหลายรายการ (StockPool 🔗) = กล่องเดียว นับครั้งเดียว: แถวนับของรายการไหนก็ได้ในกลุ่มเป็นยอดตั้งต้นของทั้งกลุ่ม
 */
var NC_WHY = ['ลงความถี่ผิด','ให้เพิ่ม PRN','ตกหล่น/เสีย','รับยาไม่ได้ลง','ไม่ทราบ'];
var NC_DONE = 'นับซ้ำแล้ว', NC_OPEN = 'ไม่ทราบ';   // เหตุผล "ไม่ทราบ" ยังค้างในรายการยอดนับไม่ตรงให้ตามต่อ
function ncR_(x){ return Math.round(x*100)/100; }
function ncKey_(m){ return String(m.DrugName||'').trim().toLowerCase().replace(/\s+/g,' ') + '|' + String(m.Strength||'').trim().toLowerCase().replace(/\s+/g,''); }   // ตรงกับ poolKey_ ในสคริปต์ระบบยา
function ncName_(m){ return (String(m.DrugName||'') + (m.Strength ? ' ' + m.Strength : '')).trim(); }
function ncStock_(t){ var o = {}; t.rows.forEach(function(r){ o[r.MedID] = r; }); return o; }
/* จัดกลุ่มยาของคนไข้คนเดียว → [[แถวยา…]…] · รวมเฉพาะกลุ่มที่ระบบรวมยอดจริง (มี 🔗) */
function ncGroups_(meds, stock){
  var by = {}, order = []; meds.forEach(function(m){ var k = m.Storage === 'หัวเตียง' ? 'b|' + m.MedID : ncKey_(m); if (!by[k]){ by[k] = []; order.push(k); } by[k].push(m); });
  var out = []; order.forEach(function(k){ var g = by[k];
    var pooled = g.length > 1 && g.some(function(m){ var s = stock[m.MedID]; return s && /^🔗/.test(String(s.EventsSincePrep||'')); });
    if (pooled) out.push(g); else g.forEach(function(m){ out.push([m]); }); });
  return out; }
/* ยอดที่ควรเหลือตอนนี้ของกลุ่ม: calc_Stock + รายการที่ยังไม่เข้ารอบคำนวณ (นับ/รับ/ออก/ยกเลิกรับ) · null = ระบบยังไม่มียอด */
function ncBal_(g, stock, tx){
  var ids = {}, st = null; g.forEach(function(m){ ids[m.MedID] = 1; var s = stock[m.MedID]; if (s && (!st || /^🔗/.test(String(s.EventsSincePrep||'')))) st = s; });
  if (!st || st.Balance === '' || st.Balance === null || st.Balance === undefined) return null;
  var up = rxTs_(st.UpdatedAt) || 0, lc = rxTs_(st.LastCountAt) || 0, from = up, x = Number(st.Balance) || 0, last = lc, counted = false;
  var T = tx.filter(function(r){ return ids[r.MedID]; }).map(function(r){ return {t:rxTs_(r.DateTime) || 0, y:r.Type, q:Number(r.Qty) || 0, n:String(r.Note||'')}; });
  T.forEach(function(r){ if (r.y === 'นับยืนยัน' && r.t > last + 999){ last = from = r.t; x = r.q; counted = true; } });
  T.forEach(function(r){
    if (r.y === RX_CANCEL_TYPE){ if (counted || r.t > up) return; var c = r.n.match(/ยกเลิกโดย .*? (\d{1,2}\/\d{1,2}\/\d{4} \d{1,2}:\d{2}(?::\d{2})?)/); if (c && rxTs_(c[1]) > up) x -= r.q; return; }
    if (r.t <= from) return; if (NF_IN.indexOf(r.y) >= 0) x += r.q; else if (NF_OUT.indexOf(r.y) >= 0) x -= r.q; });
  return {bal:ncR_(x), last:last, away:/^ไม่อยู่ศูนย์/.test(String(st.Status||''))}; }

/* หน้าแรก: รายการนับไม่ตรงเดิม + คนที่มียอดติดลบ (ไม่รวมคนที่ไม่อยู่ศูนย์) ติดลบหลายตัวขึ้นก่อน */
function ncHome_(u, req){
  var out = nfMismatch_(u, req), stock = ncStock_(tableC_('calc_Stock')), tx = {}, R = {}, M = {};
  tableC_('Residents').rows.forEach(function(r){ if (r.Branch === BRANCH && nfTF_(r.Active)) R[r.ResidentID] = r; });
  tableC_('Transactions').rows.forEach(function(r){ if (R[r.ResidentID]) (tx[r.ResidentID] = tx[r.ResidentID] || []).push(r); });
  tableC_('Medications').rows.forEach(function(m){ if (R[m.ResidentID] && nfTF_(m.Active) && m.Storage !== 'หัวเตียง') (M[m.ResidentID] = M[m.ResidentID] || []).push(m); });
  out.neg = Object.keys(M).map(function(id){
    var neg = [], last = 0; ncGroups_(M[id], stock).forEach(function(g){ var b = ncBal_(g, stock, tx[id] || []); if (!b || b.away) return; if (b.last > last) last = b.last; if (b.bal < 0) neg.push(ncName_(g[0])); });
    return {id:id, name:R[id].Name, room:String(R[id].Room||''), zone:String(R[id].Zone||''), n:neg.length, drugs:neg.slice(0,3), last:last ? Utilities.formatDate(new Date(last), TZ, 'yyyy-MM-dd') : ''}; })
    .filter(function(x){ return x.n; }).sort(function(a,b){ return b.n - a.n || String(a.room).localeCompare(String(b.room)); });
  return out; }

/* ยาทุกตัวของคนไข้ + ยอดระบบ + ประวัติการนับ 30 รายการล่าสุด */
function ncGet_(u, req){
  var res = nfResRow_(req.residentId), stock = ncStock_(tableC_('calc_Stock')), S = nfStaff_(), all = {}, act = [];
  tableC_('Medications').rows.forEach(function(m){ if (m.ResidentID !== res.ResidentID) return; all[m.MedID] = m; if (nfTF_(m.Active)) act.push(m); });
  var tx = tableC_('Transactions').rows.filter(function(r){ return r.ResidentID === res.ResidentID; });
  var info = {}; rxMeds_({residentId:res.ResidentID}).meds.forEach(function(x){ info[x.id] = x; });
  var items = ncGroups_(act, stock).map(function(g){ var m = g[0], bed = m.Storage === 'หัวเตียง', b = bed ? null : ncBal_(g, stock, tx);
    var starts = g.map(function(x){ return (info[x.MedID]||{}).start || ''; }), wait = starts.every(function(s){ return s; });
    return {id:m.MedID, name:ncName_(m), unit:m.Unit || 'เม็ด', dose:g.map(function(x){ return (info[x.MedID]||{}).dose || ''; }).filter(Boolean), n:g.length, bed:bed, bal:b ? b.bal : null,
      last:b && b.last ? Utilities.formatDate(new Date(b.last), TZ, 'yyyy-MM-dd') : '', start:wait ? starts.sort()[0] : ''}; });
  items.sort(function(a,b){ return a.bed - b.bed || !!a.start - !!b.start || String(a.name).localeCompare(String(b.name)); });
  var hist = tx.filter(function(r){ return r.Type === 'นับยืนยัน'; }).map(function(r){ var ts = rxTs_(r.DateTime) || 0, n = String(r.Note||''), y = n.match(/เหตุผล: ([^·]+)/);
      return {ts:ts, at:Utilities.formatDate(new Date(ts), TZ, 'yyyy-MM-dd HH:mm'), name:all[r.MedID] ? ncName_(all[r.MedID]) : String(r.MedID), from:r.ExpectedQty === '' ? null : Number(r.ExpectedQty), to:Number(r.Qty)||0, why:y ? y[1].trim() : '', by:nfName_(S, r.StaffName)}; })
    .sort(function(a,b){ return b.ts - a.ts; }).slice(0,30);
  var me = S[u.StaffID], nurse = !!(me && me.active && me.role === 'พยาบาล');
  return {ok:true, res:{id:res.ResidentID, name:res.Name, room:String(res.Room||'')}, items:items, hist:hist, why:NC_WHY, nurses:nurse ? [] : nurses_(), me:nurse ? me.name : ''}; }

function ncSave_(u, req){
  var S = nfStaff_(), who = nfWho_(u, req, S), list = req.items || [], cid = String(req.cid||'');
  if (!/^[\w-]{8,40}$/.test(cid)) throw new Error('ข้อมูลไม่ครบ กรุณาโหลดหน้าใหม่');
  if (!list.length || list.length > 80) throw new Error('ยังไม่ได้ใส่จำนวนที่นับได้');
  list.forEach(function(i){ var q = Number(i.qty); if (i.qty === '' || i.qty === null || i.qty === undefined || isNaN(q) || q < 0 || q > 5000) throw new Error('จำนวนที่นับได้ไม่ถูกต้อง');
    if (i.why && NC_WHY.indexOf(i.why) < 0) throw new Error('เหตุผลไม่ถูกต้อง'); });
  var res = nfResRow_(req.residentId), cc = CacheService.getScriptCache(), ck = 'nc:' + BRANCH + ':' + cid;
  return nfLock_(function(){
    var done = cc.get(ck); if (done) return JSON.parse(done);   // กดซ้ำ/เน็ตส่งซ้ำ = ไม่บันทึกสองรอบ
    var stock = ncStock_(table_('calc_Stock')), t = table_('Transactions'), tx = t.rows.filter(function(r){ return r.ResidentID === res.ResidentID; });
    var act = table_('Medications').rows.filter(function(m){ return m.ResidentID === res.ResidentID && nfTF_(m.Active); }), G = ncGroups_(act, stock), used = {}, rows = [], out = [], close = {}, now = now_();
    list.forEach(function(i){
      var gi = -1; G.forEach(function(g, k){ if (g.some(function(m){ return m.MedID === i.medId; })) gi = k; });
      if (gi < 0) throw new Error('ยาบางตัวไม่อยู่ในรายการของคนไข้แล้ว กรุณาโหลดใหม่');
      var g = G[gi], m = g[0]; if (m.Storage === 'หัวเตียง') throw new Error('ยาหัวเตียงไม่ต้องนับ');
      if (used[gi]) throw new Error('ยาซ้ำในรายการนับ กรุณาโหลดใหม่'); used[gi] = 1;
      var b = ncBal_(g, stock, tx), q = ncR_(Number(i.qty)), diff = b ? ncR_(q - b.bal) : '', why = diff ? String(i.why||'') : '';
      rows.push({TxnID:rxId_(), DateTime:now, MedID:m.MedID, ResidentID:res.ResidentID, Branch:BRANCH, Type:'นับยืนยัน', Qty:q, ExpectedQty:b ? b.bal : '', Diff:diff, RecountStatus:why && why !== NC_OPEN ? NC_DONE : '',
        UnitPrice:0, Amount:0, ExpiryDate:'', Photo:'', DoseChanged:false, StaffName:who, CentralTxnID:'', BatchID:'',
        Note:'นับทั้งคนจากเว็บ' + (g.length > 1 ? ' · รวม ' + g.length + ' รายการ' : '') + (diff ? ' · เหตุผล: ' + (why || 'ยอดระบบเปลี่ยนระหว่างนับ') : '')});
      g.forEach(function(x){ close[x.MedID] = 1; });
      out.push({id:m.MedID, name:ncName_(m), before:b ? b.bal : null, after:q, why:why}); });
    rxAppend_('Transactions', rows);
    var o = {ok:true, items:out, by:nfName_(S, who)}; try{ cc.put(ck, JSON.stringify(o), 21600); }catch(e){}
    // ยอดนับไม่ตรงเก่าของยาที่เพิ่งนับใหม่ = นับซ้ำแล้ว
    tx.forEach(function(r){ if (close[r.MedID] && r.Type === 'นับยืนยัน' && r.Diff !== '' && Number(r.Diff) !== 0 && r.RecountStatus !== NC_DONE) writeCells_(t, r._row, {RecountStatus:NC_DONE}); });
    SpreadsheetApp.flush(); tcBust_('Transactions');
    return o; }); }
