/**
 * SupplyReq.gs — 📦 ขอเบิกของ (สาขา) สำหรับพยาบาลบนหน้าเว็บ /med/ · 18/12/2569
 * ลอกจากเมนู "9️⃣ ขอเบิกของ" ในแอป AppSheet สาขา (เหมือนกันทั้ง 3 สาขา) ใช้ข้อมูลชุดเดิม ไม่สร้างที่เก็บใหม่:
 *   ใบขอ      = ชีตสาขา แท็บ Supply_Order (1 แถวต่อใบ · คอลัมน์ตัวเลขต่อของ 1 ช่อง เหมือนที่แอปบันทึก)
 *   รายการขอ  = ชีตสาขา แท็บ Supply_Request (แตกทีละรายการ เหมือนปุ่มบันทึกในแอป) · CS จัด/คนขอรับ ทำที่แถวนี้
 *   รูปรับของ = โฟลเดอร์ Supply_Request_Images ของแอปสาขา (หาจากรูปที่แอปเคยบันทึก แล้วจำไว้)
 * รายการของต่อ "ขอจาก" = Valid_If ของคอลัมน์ เลือกของ ในแอป (ญาติ 81 · NA 27 · RN 30 · แม่บ้าน/ครัว 24) · [ชื่อของ, คอลัมน์ใน Supply_Order]
 * ติดตั้ง: เพิ่มไฟล์นี้ในโปรเจกต์ "UWC CupCheck API" แล้วเพิ่มใน doctor_() (DoctorVisit.gs):
 *   if (op === 'supreq') return supreq_(u, req);   // sub = defs | list | save | photo | recv | close
 */
var SR_CAT = {
  "ห้องพยาบาล (RN)": [
    ["🧤 ถุงมือ (Gloves)", "ถุงมือ"],
    ["🧴 ลูกสวน Unison (Enema)", "ลูกสวน"],
    ["💉 Syringe 10 cc", "Syringe10"],
    ["💉 ไซริงค์ให้อาหาร (Feeding syringe)", "ไซริงค์ให้อาหาร"],
    ["🪢 สายสวนปัสสาวะ (Foley catheter)", "สายสวนปัสสาวะ"],
    ["🚽 ถุงปัสสาวะ (Urine bag)", "ถุงปัสสาวะ"],
    ["🧰 ชุดสวนปัสสาวะ (Flushing set)", "FlushingSet"],
    ["🩸 แผ่นตรวจน้ำตาล (Glucose test strip)", "แผ่นตรวจน้ำตาล"],
    ["🩸 เข็มเจาะน้ำตาล (Lancet)", "เข็มเจาะน้ำตาล"],
    ["🧪 ATK (Rapid test)", "ATK"],
    ["🪢 สาย NG (NG tube)", "สายNG"],
    ["🫁 Cannula ออกซิเจน (Nasal cannula)", "Cannula"],
    ["📍 เข็ม (Needle)", "เข็ม"],
    ["🌀 สาย Suction (Suction catheter)", "สายSuction"],
    ["😮‍💨 หน้ากากออกซิเจน (Oxygen mask)", "หน้ากากออกซิเจน"],
    ["😷 Set พ่นยา (Nebulizer set)", "Setพ่นยา"],
    ["💨 ยาพ่น: Berodual Nebulizer", "Berodual"],
    ["🩺 ก๊อซ (Gauze)", "Gauze"],
    ["🩹 Fixomull", "Fixomull"],
    ["🩹 พลาสเตอร์ (Plaster/Tape)", "พลาสเตอร์"],
    ["🦯 ไม้พันสำลี (Cotton swabs)", "ไม้พันสำลี"],
    ["☁️ สำลี (Cotton balls)", "สำลี"],
    ["🟤 เบตาดีน (Betadine)", "เบตาดีน"],
    ["🧴 แอลกอฮอล์ 70% (Alcohol 70%)", "แอลกอฮอล์"],
    ["💧 Sterile water (น้ำกลั่นปลอดเชื้อ)", "SterileWater"],
    ["🧪 ไฮโดรเจน (Hydrogen peroxide)", "ไฮโดรเจน"],
    ["🧴 ยาทา: KY เจลหล่อลื่น", "KY"],
    ["💉 Syringe 50 ml (Irrigate)", "Syringe50Irr"],
    ["💉 Syringe 50 ml (Injection)", "Syringe50Inj"],
    ["🩹 Set dressing (ชุดทำแผล)", "SetDressing"]
  ],
  "ของใช้ประจำโซน (NA)": [
    ["🗑️ ถุงดำ (Garbage bag)", "ถุงดำ"],
    ["🧤 ถุงมือ (Gloves)", "ถุงมือ"],
    ["🌬️ สเปรย์ปรับอากาศ (Air freshener)", "สเปรย์"],
    ["📒 สมุด (Notebook)", "สมุดปากกา"],
    ["🖊️ ปากกา (Pen)", "ปากกา"],
    ["🖍️ ปากกาไวท์บอร์ด (Whiteboard marker)", "ปากกาไวท์บอร์ด"],
    ["🔋 ถ่าน (Batteries)", "ถ่าน"],
    ["🥤 หลอด (Straw)", "แก้วหลอด"],
    ["🥛 แก้วน้ำ (Cup)", "แก้วน้ำ"],
    ["🍶 ชุดให้อาหาร (Feeding set)", "ชุดให้อาหาร"],
    ["🍶 สายต่อ Feed (Feeding tube)", "สายFeed"],
    ["🍶 ถุง Feed (Feeding bag)", "ถุงFeed"],
    ["🧪 ไฮโดรเจน (Hydrogen peroxide)", "ไฮโดรเจน"],
    ["💊 แก้วยา (Medicine cup)", "แก้วยา"],
    ["🧽 ฟองน้ำล้างจาน (Sponge)", "ฟองน้ำ"],
    ["😷 แมส (Face mask)", "แมส"],
    ["🧴 เจลแอลกอฮอล์ล้างมือ (Hand gel)", "เจลล้างมือ"],
    ["🫗 เหยือกน้ำ (Water jug)", "เหยือกน้ำ"],
    ["🗂️ กล่องยา (Pill box)", "กล่องยา"],
    ["💊 ตลับยา (Pill case)", "ตลับยา"],
    ["🏷️ สติ๊กเกอร์แปะยา (Medication label)", "สติ๊กเกอร์ยา"],
    ["🌡️ ปรอทวัดไข้ดิจิทัล (Thermometer)", "ปรอทวัดไข้"],
    ["🩸 ที่วัดออกซิเจนปลายนิ้ว (Pulse oximeter)", "ที่วัดออกซิเจน"],
    ["🪥 แปรงล้างไซริงค์ (Syringe brush)", "แปรงล้าง"],
    ["🪥 แปรงล้างสาย Suction (Suction brush)", "แปรงSuction"],
    ["👘 ชุดกิโมโนคนไข้ (Patient gown)", "ชุดกิโมโน"],
    ["📁 แฟ้มเอกสาร A4 (Document folder)", "แฟ้มเอกสาร"]
  ],
  "ญาติ": [
    ["🧷 แพมเพิสแบบเทป (Tape diaper)", "แพมเพิส"],
    ["🩲 แพมเพิสแบบกางเกง (Pull-up)", "กางเกงผ้าอ้อม"],
    ["➕ แผ่นเสริมซึมซับ (Insert pad)", "แผ่นเสริมซึมซับ"],
    ["🛏️ แผ่นรองซับ (Underpad)", "แผ่นรองซับ"],
    ["💦 ทิชชูเปียก (Wet wipes)", "ทิชชูเปียก"],
    ["🧻 ทิชชูแห้ง (Tissue)", "ทิชชูแห้ง"],
    ["🧤 ถุงมือ (Gloves)", "ถุงมือ"],
    ["🗑️ ถุงดำ (Garbage bag)", "ถุงดำ"],
    ["🧼 สบู่ (Soap)", "สบู่"],
    ["🧴 แชมพู (Shampoo)", "แชมพู"],
    ["🌸 แป้ง (Powder)", "แป้ง"],
    ["🫧 โลชั่น (Lotion)", "โลชั่นครีม"],
    ["🧴 ครีมทาผิว (Skin cream)", "ครีม"],
    ["🩹 ครีมกันแผลกดทับ (Barrier cream)", "ครีมกันแผลกดทับ"],
    ["🦷 ยาสีฟัน (Toothpaste)", "ยาสีฟันแปรงสีฟัน"],
    ["🪥 แปรงสีฟัน (Toothbrush)", "แปรงสีฟัน"],
    ["🫗 น้ำยาบ้วนปาก (Mouthwash)", "น้ำยาบ้วนปาก"],
    ["🦷 กาวติดฟันปลอม (Denture adhesive)", "กาวติดฟันปลอม"],
    ["☁️ สำลี (Cotton balls)", "สำลี"],
    ["🦯 ไม้พันสำลี (Cotton swabs)", "ไม้พันสำลี"],
    ["🧖 ผ้าขนหนู (Towel)", "ผ้าขนหนู"],
    ["👕 เสื้อผ้า (Clothes)", "เสื้อผ้า"],
    ["🛌 ผ้าห่ม (Blanket)", "ผ้าห่มผ้าปู"],
    ["🛏️ ผ้าปูที่นอน (Bed sheet)", "ผ้าปู"],
    ["🥤 หลอด (Straw)", "แก้วหลอด"],
    ["🥛 แก้วน้ำ (Cup)", "แก้วน้ำ"],
    ["🍼 นม (Milk)", "นมอาหารเสริม"],
    ["🥫 อาหารเสริม (Supplement)", "อาหารเสริม"],
    ["🥄 ผงเพิ่มความข้น (Thickener)", "ผงเพิ่มความข้น"],
    ["🍶 ถุง Feed (Feeding bag)", "ถุงFeed"],
    ["💉 ไซริงค์ให้อาหาร (Feeding syringe)", "ไซริงค์ให้อาหาร"],
    ["🌀 สาย Suction (Suction catheter)", "สายSuction"],
    ["💧 Sterile water (น้ำกลั่นปลอดเชื้อ)", "SterileWater"],
    ["🚽 ถุงปัสสาวะ (Urine bag)", "ถุงปัสสาวะ"],
    ["🪢 สายสวนปัสสาวะ (Foley catheter)", "สายสวนปัสสาวะ"],
    ["🩺 ก๊อซ (Gauze)", "Gauze"],
    ["🩹 พลาสเตอร์ (Plaster/Tape)", "พลาสเตอร์"],
    ["🩸 แผ่นตรวจน้ำตาล (Glucose test strip)", "แผ่นตรวจน้ำตาล"],
    ["🩸 เข็มเจาะน้ำตาล (Lancet)", "เข็มเจาะน้ำตาล"],
    ["🧴 แอลกอฮอล์ 70% (Alcohol 70%)", "แอลกอฮอล์"],
    ["🩹 Fixomull", "Fixomull"],
    ["💧 น้ำเกลือ NSS (Normal saline)", "NSS"],
    ["🫗 น้ำยาบ้วนปากฆ่าเชื้อ Chlorhexidine", "Chlorhexidine"],
    ["🥛 นมกล่อง (Boxed milk)", "นมกล่อง"],
    ["🧴 ลูกสวน Unison (Enema)", "ลูกสวน"],
    ["💩 ยาระบาย: Duphalac 100 ml", "Duphalac"],
    ["💩 ยาระบาย: Duphalac 200 ml", "Duphalac200"],
    ["💩 ยาระบาย: Duphalac 667 ml", "Duphalac667"],
    ["💩 ยาระบาย: MOM", "MOM"],
    ["💩 ยาระบาย: Mucilin", "Mucilin"],
    ["🧴 ยาทา: Reparil gel", "Reparil"],
    ["🧴 ยาทา: Fucidin cream", "Fucidin"],
    ["🧴 ยาทา: TA cream 0.02%", "TAcream"],
    ["🧴 ยาทา: TA cream 0.1%", "TAcream01"],
    ["🧴 ยาทา: TA lotion 0.02%", "TAlotion"],
    ["🧴 ยาทา: TA lotion 0.1%", "TAlotion01"],
    ["🧴 ยาทา: Clotrimazole cream (My dra B)", "Clotrimazole"],
    ["🧴 ยาทา: Bepanthen cream", "Bepanthen"],
    ["🧴 ยาทา: Acyclovir cream", "Acyclovir"],
    ["🧴 ยาทา: Nappy hippo", "NappyHippo"],
    ["🧴 ยาทา: Cavilon cream", "CavilonCream"],
    ["🧴 ยาทา: Cavilon spray", "CavilonSpray"],
    ["🧴 ยาทา: วาสลีนทาก้น", "วาสลีนทาก้น"],
    ["👄 วาสลีนทาปาก", "วาสลีนทาปาก"],
    ["👄 ลิปมันทาปาก", "ลิปมัน"],
    ["🧴 ยาทา: Diabederm 10%", "Diabederm"],
    ["🧴 ยาทา: Diabederm 20%", "Diabederm20"],
    ["🧴 ยาทา: Urea cream", "UreaCream"],
    ["🧴 ยาทา: KY เจลหล่อลื่น", "KY"],
    ["💉 Syringe 50 ml (Irrigate)", "Syringe50Irr"],
    ["💉 Syringe 50 ml (Injection)", "Syringe50Inj"],
    ["🩹 Set dressing (ชุดทำแผล)", "SetDressing"],
    ["💉 Syringe 10 cc", "Syringe10"],
    ["💊 ยาละลายน้ำ: Flumucil A 600", "Flumucil"],
    ["💊 ยาละลายน้ำ: Naclong 600", "Naclong"],
    ["💊 ยาละลายน้ำ: Mysoven 100", "Mysoven"],
    ["💊 ยาละลายน้ำ: Mysoven 200", "Mysoven200"],
    ["💊 ยาละลายน้ำ: Mysoven 600", "Mysoven600"],
    ["💊 ยาละลายน้ำ: Calcium CDR", "CalciumCDR"],
    ["🟤 เบตาดีน (Betadine)", "เบตาดีน"],
    ["🪒 ที่โกนหนวด (Razor)", "ที่โกนหนวด"]
  ],
  "แม่บ้าน/ครัว": [
    ["🧹 น้ำยาถูพื้น (Floor cleaner)", "น้ำยาถูพื้น"],
    ["🚿 น้ำยาล้างห้องน้ำ (Toilet cleaner)", "น้ำยาล้างห้องน้ำ"],
    ["🧺 ผงซักฟอก (Detergent)", "ผงซักฟอก"],
    ["⚪ น้ำยาฟอกขาว (Bleach)", "น้ำยาฟอกขาว"],
    ["🌸 น้ำยาปรับผ้านุ่ม (Fabric softener)", "น้ำยาปรับผ้านุ่ม"],
    ["🍽️ น้ำยาล้างจาน (Dish soap)", "น้ำยาล้างจาน"],
    ["🧽 ฟองน้ำล้างจาน (Sponge)", "ฟองน้ำ"],
    ["🧼 สบู่ล้างมือ (Hand soap)", "สบู่ล้างมือ"],
    ["🧴 น้ำยาล้างมือ (Hand wash)", "น้ำยาล้างมือ"],
    ["🧪 คลอรีน (Chlorine)", "คลอรีน"],
    ["🗑️ ถุงดำ (Garbage bag)", "ถุงดำ"],
    ["🛍️ ถุงหูหิ้ว (Plastic bag)", "ถุงหูหิ้ว"],
    ["🦟 สเปรย์ไล่ยุง (Mosquito spray)", "สเปรย์ไล่ยุง"],
    ["🥛 นมกล่อง (Boxed milk)", "นมกล่อง"],
    ["🍪 ขนม (Snacks)", "ขนม"],
    ["🧻 ทิชชู่ห่อช้อน (Napkin)", "ทิชชู่ห่อช้อน"],
    ["🥄 มอลโตเดกซ์ตริน (Maltodextrin)", "มอลโตเดกซ์ตริน"],
    ["🍯 ฟรุกโตส (Fructose)", "ฟรุกโตส"],
    ["🌾 แป้งทำอาหาร (Cooking flour)", "แป้งทำอาหาร"],
    ["🍮 ผงวุ้น (Agar powder)", "ผงวุ้น"],
    ["🛍️ ถุงใสใส่อาหาร (Food bag)", "ถุงใสใส่อาหาร"],
    ["🎞️ แรปอาหาร (Cling wrap)", "แรปอาหาร"],
    ["🥣 ชาม (Bowl)", "ชามถ้วย"],
    ["🍵 ถ้วย (Small cup)", "ถ้วย"]
  ]
};
var SR_ORD = 'Supply_Order', SR_REQ = 'Supply_Request', SR_IMG = 'Supply_Request_Images';
var SR_PAMP = '🧷 แพมเพิสแบบเทป (Tape diaper)', SR_BATT = '🔋 ถ่าน (Batteries)';

function supreq_(u, req){
  var sub = String(req.sub || '');
  if (sub === 'defs') return srDefs_();
  if (sub === 'list') return srList_(req);
  if (sub === 'save') return srSave_(u, req);
  if (sub === 'photo') return srPhoto_(req);
  if (sub === 'recv') return srRecv_(u, req);
  if (sub === 'close') return srClose_(u, req);
  return {ok:false, error:'ไม่รู้จักคำสั่ง ' + sub};
}

/* ---------- helpers ---------- */
function srSheet_(name){ var sh = dvSS_().getSheetByName(name); if (!sh) throw new Error('ไม่พบแท็บ ' + name + ' ในชีตสาขา'); return sh; }
function srNow_(){ return Utilities.formatDate(new Date(), TZ, 'M/d/yyyy H:mm:ss'); }   // ข้อความเวลาไทย แบบเดียวกับที่แอปเขียน (ดู dvCell_)
function srId_(){ return Utilities.getUuid().replace(/-/g, '').slice(0, 8); }
function srAt_(v){ var d = dvDate_(v); return d ? Utilities.formatDate(d, DVTZ, 'yyyy-MM-dd HH:mm') : ''; }
function srTrue_(v){ return v === true || /^(true|y|yes)$/i.test(String(v || '').trim()); }
function srSt_(o){   // = สูตรคอลัมน์ สถานะ ในแอปสาขา
  if (o.closed) return '⚪ ปิด ไม่ต้องรอ';
  if (o.got !== null && o.got >= o.qty) return '✅ ครบแล้ว';
  if (o.got > 0) return '🟠 ได้บางส่วน';
  if (o.from === 'ญาติ') return '🟡 รอญาติส่ง';
  if (!o.packAt) return '🟡 รอ CS ส่ง';
  return '📤 CS จัดแล้ว รอรับ';
}
function srCols_(h){ var c = {}; ['ID','วันที่ขอ','ผู้ขอ','ขอจาก','ชื่อคนไข้','Zone','ของ','จำนวนขอ','หน่วย','สถานะ','เวลาจัด','ผู้จัด','จำนวนรับ','เวลารับ','ผู้รับ','รูปรับของ','ไม่ต้องรอแล้ว','หมายเหตุ','ใบขอ'].forEach(function(n){ c[n] = h.indexOf(n); });
  if (c.ID < 0 || c['ของ'] < 0 || c['จำนวนขอ'] < 0) throw new Error('หัวคอลัมน์ ' + SR_REQ + ' ไม่ตรง'); return c; }
function srOut_(r, c){
  var g = function(n){ return c[n] >= 0 ? r[c[n]] : ''; };
  var o = {id:String(g('ID') || ''), at:srAt_(g('วันที่ขอ')), by:String(g('ผู้ขอ') || ''), from:String(g('ขอจาก') || ''), name:String(g('ชื่อคนไข้') || ''), zone:String(g('Zone') || ''),
    item:String(g('ของ') || ''), qty:dvNum_(g('จำนวนขอ')) || 0, unit:String(g('หน่วย') || ''), packAt:srAt_(g('เวลาจัด')), packer:String(g('ผู้จัด') || ''),
    got:dvNum_(g('จำนวนรับ')), gotAt:srAt_(g('เวลารับ')), gotBy:String(g('ผู้รับ') || ''), photo:String(g('รูปรับของ') || ''), closed:srTrue_(g('ไม่ต้องรอแล้ว')),
    note:String(g('หมายเหตุ') || ''), order:String(g('ใบขอ') || '')};
  o.st = srSt_(o);
  /* ค่าที่แอปเก็บไว้ในคอลัมน์ สถานะ: CS ปิดบางแถวเป็น ⚪/✅ โดยไม่ติ๊ก ไม่ต้องรอแล้ว / ไม่ใส่จำนวนรับ → เชื่อค่าที่เก็บไว้ */
  var stored = String(g('สถานะ') || '');
  if (/^⚪/.test(stored)){ o.closed = true; o.st = stored; } else if (/^✅/.test(stored) && !/^⚪/.test(o.st)) o.st = stored;
  return o;
}
function srFindRow_(sh, c, id){
  if (!id) return 0; var f = sh.getRange(2, c.ID + 1, Math.max(1, sh.getLastRow() - 1), 1).createTextFinder(id).matchEntireCell(true).findNext();
  return f ? f.getRow() : 0;
}

/* ---------- ตัวเลือก: หมวด/รายการของ · ชื่อพนักงานสาขา · ผู้รับบริการ ---------- */
function srDefs_(){
  var k = 'srd1:' + BRANCH, hit = dvCGet_(k); if (hit) return hit;
  var ss = dvSS_(), staff = [], people = [];
  var st = ss.getSheetByName('Staff');
  if (st){ var sv = st.getDataRange().getValues(), sh = sv[0].map(function(x){ return String(x).trim(); }), iN = sh.indexOf('ชื่อ'), iP = sh.indexOf('ตำแหน่ง'), iA = sh.indexOf('ยังทำงานอยู่');
    for (var i = 1; i < sv.length; i++){ var n = String(sv[i][iN] || '').trim(); if (!n) continue; if (iA >= 0 && String(sv[i][iA]) !== '' && !srTrue_(sv[i][iA])) continue; staff.push({name:n, pos:iP >= 0 ? String(sv[i][iP] || '') : ''}); } }
  var pv = ss.getSheetByName('Customer_Profile').getDataRange().getValues(), ph = pv[0].map(function(x){ return String(x).trim(); }),
      pN = dvIdx_(ph, ['ชื่อคนไข้']), pZ = ph.indexOf('Zone'), pA = dvIdx_(ph, ['Active/Not']), pR = dvIdx_(ph, ['เลขห้อง']);
  for (var j = 1; j < pv.length; j++){ var nm = String(pv[j][pN] || '').trim(), zn = pZ >= 0 ? String(pv[j][pZ] || '').trim() : '';
    if (!nm || String(pv[j][pA]).trim() !== 'Active' || /center|ส่วนกลาง/i.test(nm + ' ' + zn)) continue;
    people.push({name:nm, zone:zn, room:pR >= 0 ? String(pv[j][pR] || '') : ''}); }
  people.sort(function(a, b){ return a.name.localeCompare(b.name, 'th'); });
  var cats = Object.keys(SR_CAT).map(function(c){ return {k:c, items:SR_CAT[c].map(function(x){ return x[0]; })}; });
  var out = {ok:true, branchTh:BRANCHES[BRANCH].th, cats:cats, staff:staff, people:people, sizes:['L/XL', 'M'], batt:['AA', 'AAA']};
  dvCPut_(k, out); return out;
}

/* ---------- รายการขอ (ย้อนหลัง N วัน, ใหม่ก่อน) ---------- */
function srList_(req){
  var days = Math.min(120, Math.max(1, Number(req.days) || 30));
  var sh = srSheet_(SR_REQ), h = dvHead_(sh), c = srCols_(h), cut = Date.now() - days * 864e5, out = [];
  if (sh.getLastRow() >= 2) dvTail_(sh, c['วันที่ขอ'], cut, 6000).forEach(function(r){ var d = dvDate_(r[c['วันที่ขอ']]); if (!r[c.ID] || !d || d.getTime() < cut) return; out.push(srOut_(r, c)); });
  out.sort(function(a, b){ return a.at < b.at ? 1 : a.at > b.at ? -1 : 0; });
  return {ok:true, branchTh:BRANCHES[BRANCH].th, days:days, items:out};
}

/* ---------- ส่งใบขอ: Supply_Order 1 แถว + Supply_Request ทีละรายการ ---------- */
function srSave_(u, req){
  var from = String(req.from || ''), cat = SR_CAT[from]; if (!cat) throw new Error('เลือก "ขอให้" ก่อน');
  var by = String(req.by || '').trim() || dvWho_(u), name = String(req.patient || '').trim(), note = String(req.note || '').trim().slice(0, 500);
  var size = String(req.size || ''), batt = String(req.batt || ''), other = String(req.other || '').trim().slice(0, 120), otherQty = Math.round(Number(req.otherQty) || 0);
  var map = {}; cat.forEach(function(x){ map[x[0]] = x[1]; });
  var items = (req.items || []).map(function(x){ return {label:String(x.label || ''), qty:Math.round(Number(x.qty) || 0)}; }).filter(function(x){ return x.qty > 0; });
  items.forEach(function(x){ if (!map[x.label]) throw new Error('ไม่มี "' + x.label + '" ในรายการของ ' + from); if (x.qty > 999) throw new Error('จำนวนมากเกินไป: ' + x.label); });
  if (other && otherQty <= 0) otherQty = 1;
  if (!items.length && !other) throw new Error('เลือกของอย่างน้อย 1 รายการ');
  var has = function(l){ return items.some(function(x){ return x.label === l; }); };
  if (has(SR_PAMP) && ['L/XL', 'M'].indexOf(size) < 0) throw new Error('เลือกไซซ์แพมเพิส (L/XL หรือ M)');
  if (has(SR_BATT) && ['AA', 'AAA'].indexOf(batt) < 0) throw new Error('เลือกชนิดถ่าน (AA หรือ AAA)');
  var zone = '';
  if (from === 'ญาติ'){ if (!name) throw new Error('เลือกชื่อผู้รับบริการ (ของจากญาติ)');
    var p = srDefs_().people.filter(function(x){ return x.name === name; })[0]; if (!p) throw new Error('ไม่พบชื่อนี้ในรายชื่อผู้รับบริการของสาขา'); zone = p.zone; }
  else name = '';
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    var oid = srId_(), at = srNow_();
    /* ใบขอ */
    var os = srSheet_(SR_ORD), oh = dvHead_(os), row = oh.map(function(){ return ''; }), set = function(n, v){ var i = oh.indexOf(n); if (i >= 0) row[i] = v; };
    set('ID', oid); set('วันที่ขอ', at); set('ผู้ขอ', by); set('ขอจาก', from); set('ชื่อคนไข้', name); set('Zone', zone); set('หมายเหตุ', note);
    set('เลือกของ', items.map(function(x){ return x.label; }).concat(other ? ['📝 อื่นๆ พิมพ์เอง (Other)'] : []).join(' , '));
    items.forEach(function(x){ set(map[x.label], x.qty); });
    if (has(SR_PAMP)) set('ไซซ์แพมเพิส', size); if (has(SR_BATT)) set('ชนิดถ่าน', batt);
    if (other){ set('ของอื่นๆ', other); set('จำนวนอื่นๆ', otherQty); }
    os.getRange(os.getLastRow() + 1, 1, 1, row.length).setValues([row]);
    /* รายการขอ (ชื่อของแบบเดียวกับปุ่มบันทึกในแอป) */
    var rs = srSheet_(SR_REQ), rh = dvHead_(rs), c = srCols_(rh), st = from === 'ญาติ' ? '🟡 รอญาติส่ง' : '🟡 รอ CS ส่ง', rows = [], ids = [];
    var add = function(label, qty){ var r = rh.map(function(){ return ''; }), s = function(n, v){ if (c[n] >= 0) r[c[n]] = v; }, id = srId_();
      s('ID', id); s('วันที่ขอ', at); s('ผู้ขอ', by); s('ขอจาก', from); s('ชื่อคนไข้', name); s('Zone', zone); s('ของ', label); s('จำนวนขอ', qty); s('สถานะ', st); s('ใบขอ', oid);
      rows.push(r); ids.push(id); };
    items.forEach(function(x){ add(x.label === SR_PAMP ? '🧷 แพมเพิสเทป ' + size : x.label === SR_BATT ? '🔋 ถ่าน ' + batt : x.label, x.qty); });
    if (other) add('📝 ' + other, otherQty);
    rs.getRange(rs.getLastRow() + 1, 1, rows.length, rh.length).setValues(rows);
    SpreadsheetApp.flush();
    /* ส่งเข้าคลังกลาง (ชีตเบิกของ แท็บ ใบขอสาขา) แบบเดียวกับที่แอปสาขาส่ง → CS เห็นในแอปเบิกของ กดเตรียม/ยืนยันจ่าย แล้วสคริปต์ตัดสต็อกตาม "จับคู่ของสาขา" */
    var labels = rows.map(function(r){ return r[c['ของ']] + ' x' + r[c['จำนวนขอ']]; });
    var wh = srWhSlip_({id:oid, branch:BRANCHES[BRANCH].th, patient:from === 'ญาติ' ? name : 'Center(' + from + ')', zone:from === 'ญาติ' ? zone : 'ส่วนกลาง',
      text:['ผู้ขอ: ' + by + ' (' + from + ')'].concat(labels).concat(note ? ['หมายเหตุ: ' + note] : []).join(' • '), at:at});
    console.log('supreq save ' + BRANCH + ' ' + oid + ' ' + from + ' x' + rows.length + ' by ' + by + ' wh ' + wh);
    return {ok:true, id:oid, n:rows.length, ids:ids, wh:wh};
  } finally { lock.releaseLock(); }
}

/* ---------- ใบขอสาขา (คลังกลาง) · แอปสาขาเขียนผ่าน AppSheet ตอนกดบันทึก แต่ถ้าบันทึกจากเว็บ AppSheet ไม่รู้ → เว็บเขียนเอง ---------- */
var SR_WH_ID = '1XdgallcOA_lAlMei3UJ_DOza8yjYMmwI2hbs-WIIFg4', SR_WH_TAB = 'ใบขอสาขา';
function srWhSlip_(o){
  try{
    var sh = SpreadsheetApp.openById(SR_WH_ID).getSheetByName(SR_WH_TAB); if (!sh) return 'no-tab';
    var h = dvHead_(sh), r = h.map(function(){ return ''; }), s = function(n, v){ var i = h.indexOf(n); if (i >= 0) r[i] = v; };
    s('ID', o.id); s('สาขา', o.branch); s('ผู้ป่วย', o.patient); s('Zone', o.zone); s('รายการขอ', o.text); s('เวลาขอ', o.at); s('สถานะ', 'รอเตรียม');
    sh.getRange(sh.getLastRow() + 1, 1, 1, r.length).setValues([r]);
    return 'ok';
  } catch(e){ console.error('supreq wh slip ' + o.id + ': ' + e); return 'err'; }
}

/* รับครบทั้งใบบนเว็บ → ปิดใบในคลังกลาง · เฉพาะอนุสาวรีย์: ในแอปมีบอท (Supply_Request แก้ไข → ใบขอสาขา "รับของแล้ว") แต่บอทไม่เห็นการแก้จากเว็บ
   ศรีนครินทร์/พระราม 3 สคริปต์ supplySync ปิดให้ทุก 5 นาทีอยู่แล้ว จึงไม่ทำซ้ำที่นี่
   เงื่อนไข = บอทของแอป: ไม่ใช่ของญาติ และไม่เหลือรายการที่ยังไม่รับและยังไม่ปิด · ใบที่รับแล้ว/ยกเลิกแล้วไม่แตะ */
function srWhDone_(sh, c, orders){
  if (BRANCH !== 'Victory') return '';
  var ids = orders.filter(function(x, i){ return x && orders.indexOf(x) === i; }); if (!ids.length) return '';
  try{
    SpreadsheetApp.flush();
    var rows = sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getValues(), g = function(r, n){ return c[n] >= 0 ? r[c[n]] : ''; };
    var wh = null, h, idc;
    return ids.map(function(oid){
      var rs = rows.filter(function(r){ return String(g(r, 'ใบขอ')) === oid; });
      if (!rs.length || rs.some(function(r){ return String(g(r, 'ขอจาก')) === 'ญาติ'; })) return 'skip';
      if (rs.some(function(r){ return g(r, 'จำนวนรับ') === '' && !srTrue_(g(r, 'ไม่ต้องรอแล้ว')); })) return 'open';
      if (!wh){ wh = SpreadsheetApp.openById(SR_WH_ID).getSheetByName(SR_WH_TAB); h = dvHead_(wh); idc = h.indexOf('ID'); }
      var f = wh.getRange(2, idc + 1, Math.max(1, wh.getLastRow() - 1), 1).createTextFinder(oid).matchEntireCell(true).findNext(); if (!f) return 'no-slip';
      var row = f.getRow(), v = wh.getRange(row, 1, 1, h.length).getValues()[0], st = String(v[h.indexOf('สถานะ')] || '');
      if (st === 'รับของแล้ว' || st === 'ยกเลิก') return 'already';
      var set = function(n, x){ var i = h.indexOf(n); if (i >= 0) wh.getRange(row, i + 1).setValue(x); }, note = String(v[h.indexOf('หมายเหตุ')] || '').trim();
      set('เวลารับของ', srNow_());
      set('รายการที่รับ', rs.filter(function(r){ return g(r, 'จำนวนรับ') !== ''; }).map(function(r){ return g(r, 'ของ') + ' x' + g(r, 'จำนวนรับ'); }).join(' / '));
      set('หมายเหตุ', (note ? note + ' • ' : '') + 'รับผ่านเว็บ (อัตโนมัติ)');   // เก็บหมายเหตุเดิมไว้: สคริปต์ตัดสต็อกอ่านคำว่า "CS ปิดใบเอง"
      set('สถานะ', 'รับของแล้ว');
      return 'closed';
    }).join(',');
  } catch(e){ console.error('supreq wh done ' + ids.join(',') + ': ' + e); return 'err'; }   // รับของสำเร็จแล้ว ปิดใบไม่ได้ไม่ให้ล้มทั้งคำสั่ง
}

/* 25/12/69 Note: NA เป็นคนรับของจากญาติ ทั้ง 3 สาขา · ไม่เหลือของค้าง → ปิดใบในคลังกลางทันที · ได้บางส่วน → ใบยังเปิด เขียน "รายการที่รับ" ให้ CS เห็นว่าขาดอะไร
   ปิดครบทุกชิ้นโดยไม่ได้รับเลย = ยกเลิก · ใบที่ปิด/ยกเลิกไปแล้วไม่แตะ ยกเว้นกดยกเลิกการรับ (undo) ของใบที่ปิดเพราะรับครบ
   สคริปต์ supplySync (ศรีนครินทร์) ทำเหมือนกันทุก 5 นาที สำหรับการรับในแอปสาขา */
var SR_FAM_NOTE = 'ใบญาติ: NA รับครบ (อัตโนมัติ)';
function srFamSlip_(sh, c, orders, undo){
  var ids = orders.filter(function(x, i){ return x && orders.indexOf(x) === i; }); if (!ids.length) return '';
  try{
    SpreadsheetApp.flush();
    var rows = sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getValues(), g = function(r, n){ return c[n] >= 0 ? r[c[n]] : ''; };
    var full = function(r){ var q = dvNum_(g(r, 'จำนวนรับ')); return q > 0 && q >= (dvNum_(g(r, 'จำนวนขอ')) || 0); }, some = function(r){ return dvNum_(g(r, 'จำนวนรับ')) > 0; }, off = function(r){ return srTrue_(g(r, 'ไม่ต้องรอแล้ว')); };
    var wh = null, h;
    return ids.map(function(oid){
      var rs = rows.filter(function(r){ return String(g(r, 'ใบขอ')) === oid; });
      if (!rs.length || rs.some(function(r){ return String(g(r, 'ขอจาก')) !== 'ญาติ'; })) return '';
      if (!wh){ wh = SpreadsheetApp.openById(SR_WH_ID).getSheetByName(SR_WH_TAB); h = dvHead_(wh); }
      var f = wh.getRange(2, h.indexOf('ID') + 1, Math.max(1, wh.getLastRow() - 1), 1).createTextFinder(oid).matchEntireCell(true).findNext(); if (!f) return 'fam-no-slip';
      var row = f.getRow(), v = wh.getRange(row, 1, 1, h.length).getValues()[0], at = function(n){ return String(v[h.indexOf(n)] || '').trim(); }, st = at('สถานะ'), note = at('หมายเหตุ');
      var set = function(n, x){ var i = h.indexOf(n); if (i >= 0) wh.getRange(row, i + 1).setValue(x); };
      if (undo && st === 'รับของแล้ว' && note.indexOf(SR_FAM_NOTE) >= 0){ st = at('เวลาเตรียมเสร็จ') ? 'เตรียมแล้ว' : 'รอเตรียม'; set('สถานะ', st); set('เวลารับของ', ''); set('หมายเหตุ', note.replace(SR_FAM_NOTE, '').replace(/\s*\|\s*$/, '')); note = ''; }
      if (st === 'รับของแล้ว' || st === 'ยกเลิก') return 'fam-already';
      set('รายการที่รับ', rs.filter(function(r){ return some(r) || off(r); }).map(function(r){ return g(r, 'ของ') + (some(r) ? ' x' + g(r, 'จำนวนรับ') : '') + (off(r) && !full(r) ? (some(r) ? ' / ' + g(r, 'ของ') : '') + ' (ไม่ต้องรอแล้ว)' : ''); }).join(' / '));
      if (!rs.every(function(r){ return full(r) || off(r); })) return 'fam-open';
      var got = rs.some(some);
      if (got) set('เวลารับของ', srNow_());
      set('หมายเหตุ', (note ? note + ' | ' : '') + (got ? SR_FAM_NOTE : 'ใบญาติ: ไม่ต้องรอแล้วทุกรายการ (อัตโนมัติ)'));
      set('สถานะ', got ? 'รับของแล้ว' : 'ยกเลิก');
      return 'fam-closed';
    }).join(',');
  } catch(e){ console.error('supreq fam slip ' + ids.join(',') + ': ' + e); return 'fam-err'; }
}

/* ---------- รูปรับของ: เก็บในโฟลเดอร์ Supply_Request_Images ของแอปสาขา ---------- */
function srImgFolder_(){
  var pk = 'srImg:' + BRANCH, props = PropertiesService.getScriptProperties(), fid = props.getProperty(pk);
  if (fid){ try{ return DriveApp.getFolderById(fid); }catch(e){} }
  var sh = srSheet_(SR_REQ), h = dvHead_(sh), c = srCols_(h), n = sh.getLastRow();
  if (c['รูปรับของ'] >= 0 && n >= 2){
    var v = sh.getRange(Math.max(2, n - 3000), c['รูปรับของ'] + 1, Math.min(n - 1, 3001), 1).getValues();
    for (var i = v.length - 1, tries = 0; i >= 0 && tries < 8; i--){ var p = String(v[i][0] || ''); if (p.indexOf(SR_IMG + '/') !== 0) continue; tries++;
      var it = DriveApp.getFilesByName(p.slice(SR_IMG.length + 1));
      while (it.hasNext()){ var f = it.next(), ps = f.getParents(); while (ps.hasNext()){ var fo = ps.next(); if (fo.getName() === SR_IMG){ props.setProperty(pk, fo.getId()); return fo; } } } }
  }
  return null;
}
function srPhoto_(req){
  var m = String(req.photo || '').match(/^data:image\/(jpeg|jpg|png);base64,(.+)$/); if (!m) throw new Error('รูปไม่ถูกต้อง');
  var fo = srImgFolder_(); if (!fo) throw new Error('ยังหาโฟลเดอร์รูปรับของของสาขานี้ไม่เจอ (บันทึกรับของโดยไม่มีรูปได้)');
  var id = String(req.id || srId_()).replace(/[^\w-]/g, '').slice(0, 20), name = id + '.รูปรับของ.' + Utilities.formatDate(new Date(), TZ, 'HHmmss') + '.jpg';
  fo.createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), 'image/jpeg', name));
  return {ok:true, file:SR_IMG + '/' + name};
}

/* ---------- รับของ / ไม่ต้องรอแล้ว ---------- */
function srRecv_(u, req){
  var ids = [].concat(req.ids || (req.id ? [req.id] : [])).map(String).filter(String); if (!ids.length) throw new Error('ไม่ได้เลือกรายการ');
  var by = String(req.by || '').trim() || dvWho_(u), photo = String(req.photo || '');
  if (photo && !(photo.indexOf(SR_IMG + '/') === 0 && /^[^\/]+\/[\w.\-ก-๙]+\.jpg$/.test(photo))) throw new Error('รูปไม่ถูกต้อง');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    var sh = srSheet_(SR_REQ), h = dvHead_(sh), c = srCols_(h), now = srNow_(), out = [], ords = [];
    ids.forEach(function(id){
      var row = srFindRow_(sh, c, id); if (!row) throw new Error('ไม่พบรายการ ' + id + ' (อาจถูกลบ)');
      var r = sh.getRange(row, 1, 1, h.length).getValues()[0], o = srOut_(r, c);
      var q = req.qtys && req.qtys[id] != null ? Math.round(Number(req.qtys[id])) : req.qty != null && ids.length === 1 ? Math.round(Number(req.qty)) : o.qty; if (!(q >= 0) || q > 9999) throw new Error('จำนวนรับไม่ถูกต้อง');
      var put = function(n, v){ if (c[n] >= 0) r[c[n]] = v; };
      put('จำนวนรับ', q); put('เวลารับ', now); put('ผู้รับ', by); if (photo) put('รูปรับของ', photo);
      o.got = q; o.closed = srTrue_(r[c['ไม่ต้องรอแล้ว']]);
      if (req.undo && !q){ put('จำนวนรับ', ''); put('เวลารับ', ''); put('ผู้รับ', ''); o.got = null; }   // ยกเลิกการรับ (กดผิด)
      put('สถานะ', srSt_(o));
      sh.getRange(row, 1, 1, h.length).setValues([r]); out.push(id); ords.push(o.order);
    });
    var wh = srWhDone_(sh, c, ords) + srFamSlip_(sh, c, ords, !!req.undo);
    console.log('supreq recv ' + BRANCH + ' ' + out.join(',') + ' by ' + by + ' wh ' + wh);
    return {ok:true, ids:out, wh:wh};
  } finally { lock.releaseLock(); }
}
function srClose_(u, req){
  var id = String(req.id || ''); var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    var sh = srSheet_(SR_REQ), h = dvHead_(sh), c = srCols_(h), row = srFindRow_(sh, c, id); if (!row) throw new Error('ไม่พบรายการนี้ (อาจถูกลบ)');
    if (c['ไม่ต้องรอแล้ว'] < 0) throw new Error('ไม่พบคอลัมน์ ไม่ต้องรอแล้ว');
    sh.getRange(row, c['ไม่ต้องรอแล้ว'] + 1).setValue(true);
    if (c['สถานะ'] >= 0) sh.getRange(row, c['สถานะ'] + 1).setValue('⚪ ปิด ไม่ต้องรอ');
    if (req.note && c['หมายเหตุ'] >= 0) sh.getRange(row, c['หมายเหตุ'] + 1).setValue(String(req.note).slice(0, 200));
    var od = [String(sh.getRange(row, c['ใบขอ'] + 1).getValue() || '')], wh = srWhDone_(sh, c, od) + srFamSlip_(sh, c, od, false);
    return {ok:true, id:id, wh:wh};
  } finally { lock.releaseLock(); }
}
function srTest(){ BRANCH = 'Victory'; DVTZ = TZ; var d = srDefs_(); console.log(d.cats.map(function(c){ return c.k + ' ' + c.items.length; }).join(' | ') + ' · staff ' + d.staff.length + ' · people ' + d.people.length);
  var l = srList_({days:14}); console.log('list ' + l.items.length + ' · ' + l.items.slice(0, 3).map(function(x){ return x.at + ' ' + x.item + ' ' + x.st; }).join(' | ')); console.log('img ' + (srImgFolder_() ? 'ok' : 'none')); }
