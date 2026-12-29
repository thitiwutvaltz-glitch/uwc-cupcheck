/**
 * WebViews.gs — หน้าดูข้อมูลสำหรับหน้าเว็บระบบยา uwellcareplus.com/med/ (อ่านอย่างเดียว)
 * เพิ่ม 12/12/2569 · ไม่เขียนชีตใดๆ · ใช้สิทธิ์เดียวกับหน้า LINE (Cup_LineUsers approved)
 * เมนูที่ตรงกับแอป AppSheet ระบบยา (ตาราง Menu): M01 M02/M04 M03 M05–M12 + ยาใกล้หมด + ยาหัวเตียง + รับยาสัปดาห์นี้
 * เมนูแอดมิน (StaffID = ADMIN) เหมือน "เฉพาะแอดมิน" ในแอป
 */
var WV_ADMIN = {lost:1, purchases:1, billing:1, central:1, centralTxn:1, review:1};
var WV_LIST = [
  ['low','ยาใกล้หมด / หมดแล้ว','งานยา'],
  ['mismatch','ยอดนับไม่ตรง (M11)','งานยา'],
  ['recon','กลับจาก รพ. / รอตรวจยืนยัน (M02–M04)','งานยา'],
  ['watch','ยาที่ต้องระวังพิเศษ (M12)','งานยา'],
  ['bedside','ยาหัวเตียง','งานยา'],
  ['recvWeek','รับยาเข้าสัปดาห์นี้','งานยา'],
  ['recvHist','ประวัติรับยา (ย้อนหลังสูงสุด 1 ปี)','งานยา'],
  ['adl','ADL ถึงรอบ (M01)','งานพยาบาล'],
  ['lost','แจ้งยาหาย / งดยา (M05)','แอดมิน'],
  ['purchases','ซื้อยาให้คนไข้ (M06)','แอดมิน'],
  ['billing','ค่ายารายเดือน (M07)','แอดมิน'],
  ['central','สต็อกยากลาง (M08)','แอดมิน'],
  ['centralTxn','เคลื่อนไหวสต็อกกลาง (M09)','แอดมิน'],
  ['review','คิวทบทวนยา (M10)','แอดมิน']
];
var WV_WATCH = [
  [['warfarin','apixaban','rivaroxaban','dabigatran','edoxaban','enoxaparin','heparin'],'🩸 ยาต้านการแข็งตัวของเลือด'],
  [['clopidogrel','ticagrelor','prasugrel','cilostazol'],'🩸 ยาต้านเกล็ดเลือด'],
  [['insulin','glipizide','gliclazide','glibenclamide','glimepiride'],'🍬 ยาลดน้ำตาล (เสี่ยงน้ำตาลต่ำ)'],
  [['morphine','fentanyl','tramadol','oxycodone','codeine','methadone','pethidine'],'💊 ยาแก้ปวดกลุ่มโอปิออยด์'],
  [['lorazepam','diazepam','alprazolam','clonazepam','midazolam','zolpidem'],'😴 ยานอนหลับ / คลายกังวล'],
  [['digoxin','amiodarone'],'❤️ ยาหัวใจ (ระวังขนาดยา)'],
  [['kcl','potassium chloride'],'⚡ โพแทสเซียม'],
  [['methotrexate'],'⚠️ Methotrexate']
];

function webView_(u, req){
  var admin = u.StaffID === 'ADMIN';
  var v = String(req.view || '');
  if (!v || v === 'menu') return {ok:true, admin:admin, views:WV_LIST.filter(function(x){ return admin || !WV_ADMIN[x[0]]; }).map(function(x){ return {id:x[0], name:x[1], group:x[2]}; })};
  if (WV_ADMIN[v] && !admin) return {ok:false, error:'เมนูนี้สำหรับแอดมิน'};
  var f = WV_FN[v]; if (!f) return {ok:false, error:'ไม่พบเมนูนี้'};
  return {ok:true, view:v, items:f(req)};
}

/* ---------- helpers ---------- */
function wvD_(v){ if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd'); var s = String(v||''); var m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return m[3]+'-'+('0'+m[1]).slice(-2)+'-'+('0'+m[2]).slice(-2); return s.slice(0,10); }
function wvDT_(v){ if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd HH:mm'); var s = String(v||''); var m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})\s*(\d{1,2}:\d{2})?/); if (m) return m[3]+'-'+('0'+m[1]).slice(-2)+'-'+('0'+m[2]).slice(-2)+(m[4]?' '+m[4]:''); return s.slice(0,16); }
function wvBr_(b){ return String(b||'') === BRANCH; }
function wvRes_(){ var m = {}; tableC_('Residents').rows.forEach(function(r){ m[r.ResidentID] = r; }); return m; }
function wvMeds_(){ var m = {}; tableC_('Medications').rows.forEach(function(r){ m[r.MedID] = r; }); return m; }
function wvDrug_(md){ return md ? (String(md.DrugName||'') + (md.Strength ? ' ' + md.Strength : '')).trim() : ''; }
function wvT_(r){ return {id:r.TxnID, at:wvDT_(r.DateTime), type:r.Type, qty:r.Qty, by:r.StaffName, note:r.Note}; }
function wvRank_(st){ st = String(st); return st.indexOf('หมดแล้ว')===0 ? 0 : st.indexOf('ต้องแจ้งญาติ')===0 || st.indexOf('ศูนย์ต้องเติม')===0 ? 1 : st.indexOf('ต้องทวนยอด')===0 ? 2 : 3; }
function wvSortDesc_(a, k){ return a.sort(function(x, y){ return String(y[k]).localeCompare(String(x[k])); }); }

var WV_FN = {
  low: function(){ var R = wvRes_(), until = lfUntil_();
    return tableC_('calc_Stock').rows.filter(function(r){ return wvBr_(r.Branch) && ['ปกติ','PRN','หัวเตียง',''].indexOf(String(r.Status)) < 0 && R[r.ResidentID] && String(R[r.ResidentID].Active).toUpperCase()==='TRUE'; })
      .map(function(r){ var re = R[r.ResidentID]; return {res:r.ResidentName, room:re.Room, drug:r.Drug, bal:r.Balance, days:r.DaysLeft, runout:(function(w){ return w && w.e && String(r.Status).indexOf('ต้องทวนยอด') !== 0 ? dvAddDay_(w.e, 1) : wvD_(r.RunOutDate); })(until(r)), status:r.Status, storage:r.Storage}; })
      .sort(function(a,b){ return wvRank_(a.status) - wvRank_(b.status) || a.status.localeCompare(b.status) || (Number(a.days)||0) - (Number(b.days)||0); }); },
  mismatch: function(){ var R = wvRes_(), M = wvMeds_();
    return wvSortDesc_(tableC_('Transactions').rows.filter(function(r){ return wvBr_(r.Branch) && r.Type==='นับยืนยัน' && Number(r.Diff) !== 0 && r.Diff !== '' && r.RecountStatus !== 'นับซ้ำแล้ว'; })
      .map(function(r){ var o = wvT_(r), re = R[r.ResidentID]||{}; o.res = re.Name; o.room = re.Room; o.drug = wvDrug_(M[r.MedID]); o.expected = r.ExpectedQty; o.diff = r.Diff; return o; }), 'at'); },
  recon: function(){ var R = wvRes_();
    return wvSortDesc_(table_('Reconciliations').rows.filter(function(r){ return wvBr_(r.Branch); })
      .map(function(r){ var re = R[r.ResidentID]||{}; return {id:r.RecID, res:re.Name, room:re.Room, date:wvD_(r.HospitalVisitDate), hospital:r.Hospital, changes:r.Changes, checkedBy:r.CheckedBy, verifiedBy:r.VerifiedBy, status:r.Status}; }), 'date')
      .sort(function(a,b){ return (a.status==='รอตรวจ'?0:1) - (b.status==='รอตรวจ'?0:1); }).slice(0, 80); },
  watch: function(){ var R = wvRes_(), out = [];
    tableC_('Medications').rows.forEach(function(r){ var re = R[r.ResidentID]; if (String(r.Active).toUpperCase()!=='TRUE' || !re || String(re.Active).toUpperCase()!=='TRUE' || !wvBr_(re.Branch)) return;
      var n = String(r.DrugName||'').toLowerCase(), g = '';
      for (var i=0;i<WV_WATCH.length && !g;i++) if (WV_WATCH[i][0].some(function(k){ return n.indexOf(k) >= 0; })) g = WV_WATCH[i][1];
      if (g) out.push({group:g, res:re.Name, room:re.Room, drug:wvDrug_(r), type:r.Type, instr:r.Instruction}); });
    return out.sort(function(a,b){ return a.group.localeCompare(b.group) || String(a.room).localeCompare(String(b.room)); }); },
  bedside: function(){ return table_('calc_Bedside').rows.filter(function(r){ return wvBr_(r.Branch); })
      .map(function(r){ return {zone:r.Zone, room:r.Room, res:r.ResidentName, items:r.Items, n:r.Count}; }); },
  recvWeek: function(){ var R = wvRes_(), M = wvMeds_(), d = new Date(); d.setDate(d.getDate() - ((d.getDay()+6)%7)); var from = Utilities.formatDate(d, TZ, 'yyyy-MM-dd');
    return wvSortDesc_(tableC_('Transactions').rows.filter(function(r){ return wvBr_(r.Branch) && r.Type==='รับเข้า' && Number(r.Qty) > 0 && wvD_(r.DateTime) >= from; })
      .map(function(r){ var o = wvT_(r), re = R[r.ResidentID]||{}; o.res = re.Name; o.room = re.Room; o.drug = wvDrug_(M[r.MedID]); return o; }), 'at'); },
  // ประวัติรับยา (เพิ่ม 12/12/2569): รับเข้า + รายการที่ยกเลิก ทั้งสาขา ย้อนหลัง 30/90/180/365 วัน (ขยาย 14/12/2569) พร้อมชื่อคนรับและรูปตอนรับ
  recvHist: function(req){ var days = [30,90,180,365].indexOf(Number(req && req.days)) >= 0 ? Number(req.days) : 30, R = wvRes_(), M = wvMeds_();
    var from = Utilities.formatDate(new Date(Date.now() - days*864e5), TZ, 'yyyy-MM-dd'), cx = (typeof RX_CANCEL_TYPE !== 'undefined') ? RX_CANCEL_TYPE : 'ยกเลิก (รับผิด)';
    var bph = {}; tableC_('ReceiveBatch').rows.forEach(function(b){ if (b.Photo) (bph[b.BatchID] = bph[b.BatchID] || []).push(String(b.Photo)); });
    tableC_('ReceivePhoto').rows.forEach(function(p){ if (p.Photo) (bph[p.BatchID] = bph[p.BatchID] || []).push(String(p.Photo)); });
    var out = tableC_('Transactions').rows.filter(function(r){ return wvBr_(r.Branch) && (r.Type==='รับเข้า' || r.Type===cx) && wvD_(r.DateTime) >= from; })
      .map(function(r){ var re = R[r.ResidentID]||{}, at = wvDT_(r.DateTime); return {id:r.TxnID, at:at, date:at.slice(0,10), res:re.Name||r.ResidentID, room:re.Room, drug:wvDrug_(M[r.MedID])||r.MedID, qty:r.Qty, by:r.StaffName, cancelled:r.Type===cx,
        photos:(r.Photo ? [String(r.Photo)] : []).concat(r.BatchID && bph[r.BatchID] ? bph[r.BatchID] : [])}; });
    return wvSortDesc_(out, 'at').slice(0, 6000); },
  adl: function(){ var last = {}, today = today_();
    table_('ADL_Assessments').rows.forEach(function(r){ var d = wvD_(r.AssessDate); if (!last[r.ResidentID] || d > last[r.ResidentID].d) last[r.ResidentID] = {d:d, score:r.TotalScore, group:r.ADLGroup}; });
    var soon = Utilities.formatDate(new Date(Date.now() + 14*864e5), TZ, 'yyyy-MM-dd');
    return tableC_('Residents').rows.filter(function(r){ return String(r.Active).toUpperCase()==='TRUE' && wvBr_(r.Branch); }).map(function(r){
      var l = last[r.ResidentID], due = l ? Utilities.formatDate(new Date(new Date(l.d+'T00:00:00+07:00').getTime() + 90*864e5), TZ, 'yyyy-MM-dd') : '';
      var st = !l ? 'ยังไม่เคยประเมิน' : due < today ? 'เลยกำหนด' : due <= soon ? 'ใกล้ครบรอบ' : '';
      return st ? {res:r.Name, room:r.Room, status:st, last:l ? l.d : '', due:due, score:l ? l.score : '', group:l ? l.group : ''} : null; })
      .filter(Boolean).sort(function(a,b){ var o = {'เลยกำหนด':0,'ยังไม่เคยประเมิน':1,'ใกล้ครบรอบ':2}; return o[a.status]-o[b.status] || String(a.due).localeCompare(String(b.due)); }); },
  lost: function(){ var R = wvRes_(), M = wvMeds_();
    return wvSortDesc_(tableC_('Transactions').rows.filter(function(r){ var re = R[r.ResidentID]; return re && wvBr_(re.Branch) && (r.Type==='ยาหาย/ตกหล่น' || r.Type==='ทิ้ง/เสีย' || r.Type==='คืนญาติ' || String(r.Type).indexOf('งดยา')===0); })
      .map(function(r){ var o = wvT_(r), re = R[r.ResidentID]; o.res = re.Name; o.room = re.Room; o.drug = wvDrug_(M[r.MedID]); return o; }), 'at').slice(0, 150); },
  purchases: function(){ var R = wvRes_();
    return wvSortDesc_(table_('Purchases').rows.filter(function(r){ return wvBr_(r.Branch); })
      .map(function(r){ var re = R[r.ResidentID]||{}; return {id:String(r.PurchaseID), rid:r.ResidentID, date:wvD_(r.PurchaseDate), res:re.Name, room:re.Room, drug:r.DrugName, qty:r.Qty, unit:r.Unit, amount:r.Amount, by:r.BuyerName, note:r.Note}; }), 'date').slice(0, 150); },
  billing: function(){ return table_('calc_Billing').rows.filter(function(r){ return wvBr_(r.Branch); })
      .map(function(r){ return {month:String(r.Month), rid:r.ResidentID, room:r.Room, res:r.ResidentName, items:r.Items, n:r.Count, total:r.Total}; })
      .sort(function(a,b){ return b.month.localeCompare(a.month) || String(a.room).localeCompare(String(b.room)); }); },
  central: function(){ return table_('calc_CentralStock').rows.filter(function(r){ return r.DrugCode; })
      .map(function(r){ return {code:r.DrugCode, drug:r.Drug, bal:r.Balance, reorder:r.ReorderPoint, status:r.Status, expiry:wvD_(r.NearestLotExpiry), lastCount:wvDT_(r.LastCountAt)}; })
      .sort(function(a,b){ return (a.status==='ปกติ'?1:0) - (b.status==='ปกติ'?1:0) || String(a.drug).localeCompare(String(b.drug)); }); },
  centralTxn: function(){ var R = wvRes_(), D = {}; table_('calc_CentralStock').rows.forEach(function(r){ D[r.DrugCode] = r.Drug; });
    return wvSortDesc_(table_('CentralTxn').rows.filter(function(r){ return r.CTxnID; })
      .map(function(r){ var re = R[r.ToResidentID]||{}; return {at:wvDT_(r.DateTime), drug:D[r.DrugCode]||r.DrugCode, type:r.Type, qty:r.Qty, lot:r.Lot, expiry:wvD_(r.ExpiryDate), res:re.Name||'', branch:r.ToBranch, by:r.StaffName, note:r.Note}; }), 'at').slice(0, 150); },
  review: function(){ return table_('calc_ReviewQueue').rows.filter(function(r){ return wvBr_(r.Branch); })
      .map(function(r){ return {rid:r.ResidentID, res:r.ResidentName, next:wvD_(r.NextReviewDate), priority:r.Priority, overdue:r.DaysOverdue, reasons:r.Reasons}; })
      .sort(function(a,b){ return (Number(b.overdue)||0) - (Number(a.overdue)||0); }); }
};

/* ทดสอบในตัวแก้ไข: เลือกฟังก์ชันนี้แล้วกด Run (ไม่เขียนอะไร) */
function webViewTest(){ ['Srinakarin','Victory','Rama3'].forEach(function(b){ BRANCH = b; Object.keys(WV_FN).forEach(function(k){ var t = Date.now(), n = WV_FN[k]().length; console.log(b + ' ' + k + ': ' + n + ' แถว ' + (Date.now()-t) + 'ms'); }); }); }
