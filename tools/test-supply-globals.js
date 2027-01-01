/* node tools/test-supply-globals.js [โฟลเดอร์ไฟล์ .gs] · Apps Script ใช้ชื่อร่วมกันทุกไฟล์ ชื่อซ้ำ = ไฟล์หลังทับไฟล์หน้าเงียบๆ
   1) ไม่มีฟังก์ชัน/ตัวแปรชื่อซ้ำข้ามไฟล์  2) โหลดรวมกันแล้วตัวแปลงเวลาและกติกาคิวชนยังถูก (ชื่อสมมติ) */
const fs=require('fs'),vm=require('vm'),p=require('path'),dir=process.argv[2]||__dirname,all=process.argv[2];
const files=fs.readdirSync(dir).filter(f=>f.endsWith('.gs')&&(all||/^supply-api/.test(f))),seen={};let bad=0;
files.forEach(f=>{new Set([...fs.readFileSync(p.join(dir,f),'utf8').matchAll(/^(?:function|var|const|let) +([A-Za-z0-9_$]+)/gm)].map(m=>m[1])).forEach(n=>(seen[n]=seen[n]||[]).push(f))});
Object.keys(seen).filter(n=>seen[n].length>1).forEach(n=>{bad++;console.log('FAIL ชื่อซ้ำ',n,seen[n].join(', '))});
const rf=files.find(f=>/Roster\.gs$/.test(f));files.sort((a,b)=>(b===rf)-(a===rf)); /* Roster โหลดก่อน = ไฟล์ที่เพิ่มทีหลังทับได้ เหมือนในโปรเจกต์จริง */
const R=fs.readFileSync(p.join(dir,rf),'utf8');
/* เรียกใช้คำสั่งบันทึกตัวจริง บนตารางสมมติ */
const row=(id,t,n,s,m,x,who)=>[id,'2027-01-02','พระราม 3',t,who||'ก',n,'PT',String(m||20),s||'คิว',x||'','','',''];
function save(rows,f){const c={console,JSON,Object,String,Date,Math};vm.createContext(c);files.forEach(n=>{try{vm.runInContext(fs.readFileSync(p.join(dir,n),'utf8'),c,{filename:n})}catch(e){if(!/SpreadsheetApp|PropertiesService|CacheService|is not defined/.test(e.message))throw e}});
  let wrote=null;const rg={setNumberFormat(){return rg},setValues(v){wrote=v[0];return rg},setValue(){return rg}},sh={getRange:()=>rg,getLastRow:()=>rows.length+1};
  c.SpreadsheetApp={flush(){}};c.Utilities={getUuid:()=>'new00000-x',formatDate:()=>'2027-01-02 08:00'};c.LockService={getScriptLock:()=>({tryLock:()=>true,waitLock(){},releaseLock(){}})};
  c.ptRows_=()=>({sh,rows:rows.map((r,i)=>({r,row:i+2}))});c.ptCanView_=c.ptCanEdit_=()=>true;c.ptOnly_=()=>'';c.ptRole_=()=>'หัวหน้า';c.rosLog_=()=>{};c.ptRoom_=()=>{};
  try{c.pt_({action:'rosterPtSave',f:Object.assign({d:'2027-01-02',br:'พระราม 3',p:'ก',n:'สมมติ',k:'PT',m:20,s:'คิว'},f)},{sub:'U1',name:'ทดสอบ',role:'หัวหน้า'});return wrote?'ok':'nowrite'}catch(e){return e.message}}
const T=(name,rows,f,want)=>{const g=save(rows,f);if(want==='ok'?g!=='ok':!/^ช่องนี้/.test(g)){bad++;console.log('FAIL',name,'→',g)}};
const D=[row('a','16.00','คนหนึ่ง'),row('b','','สมมติ','สำรอง'),row('c','09.00','คนสอง','คิว',60),row('d','14.00','คนสาม','คิว',20,'งด'),row('e','10.30','กิจกรรม','กลุ่ม')];
T('สำรอง → 16.30 ต่อจาก 16.00',D,{id:'b',t:'16.30'},'ok');T('13.00 ว่าง',D,{id:'b',t:'13.00'},'ok');T('16.00 ชน',D,{id:'b',t:'16.00'},'x');
T('1 ชม. 15.30 ชน 16.00',D,{t:'15.30',m:60},'x');T('09.30 ชนคิว 1 ชม.',D,{t:'09.30'},'x');T('10.00 หลังคิว 1 ชม.',D,{t:'10.00'},'ok');T('11.00 ชนกลุ่ม',D,{t:'11.00'},'x');T('14.00 คิวเดิมงด',D,{t:'14.00'},'ok');
T('คนละนักกายภาพ',D,{t:'16.00',p:'ข'},'ok');T('แก้คิวตัวเองเวลาเดิม',D,{id:'a',t:'16.00',n:'คนหนึ่ง'},'ok');
console.log(bad?bad+' failed':'ok ('+files.length+' ไฟล์)');process.exit(bad?1:0);
