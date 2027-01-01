/* node tools/test-ptdiff.js · จับคู่คิวกับบันทึก (ชื่อสมมติ) */
const fs=require('fs'),vm=require('vm'),R=fs.readFileSync(__dirname+'/supply-api-Roster.gs','utf8'),c={};vm.createContext(c);
const g=re=>R.match(re)[0];
vm.runInContext([g(/^var PT_PFX_RE.*$/m),g(/^function ptNm2_.*$/m),g(/^function ptSrt_.*$/m),g(/^function ptSame_.*$/m),g(/^function ptFmt_.*$/m),g(/^function ptObj_.*$/m),g(/^function ptLb_.*$/m),fs.readFileSync(__dirname+'/supply-api-PtDiff.gs','utf8')].join('\n'),c);
const S='Standard',X=m=>'Extra ('+m+' นาที)';let bad=0;
const row=(id,t,n,k,m,s,x)=>({r:[id,'2027-01-05','พระราม 3',t,'ก',n,k,String(m),s||'คิว',x||'']});
const t=(name,rows,logs,want)=>{c.ptLogCols_=()=>({A:logs.map(l=>['1/5/2027',l[0],'พระราม 3']),F:logs.map(l=>[l[2]]),K:logs.map(l=>[l[1]])});
  const got=JSON.stringify(c.ptMis_('พระราม 3','2027-01',rows).w),w=JSON.stringify(want);if(got!==w){bad++;console.log('FAIL',name,got,w)}};
const A='สมมติ ใจดี',B='ตัวอย่าง มีสุข';
t('ตรง',[row('1','09.00',A,'PT',20)],[[A,'PT',S]],{});
t('วาง Extra ทำ Std',[row('1','09.00',A,'PT',30)],[[A,'PT',S]],{1:['PT',S]});
t('วาง PT ทำ OT',[row('1','09.00',A,'PT',20)],[[A,'OT',S]],{1:['OT',S]});
t('30+30 = 60',[row('1','09.00',A,'PT',30),row('2','10.00',A,'PT',30)],[[A,'PT',X(60)]],{});
t('60 = 30+30',[row('1','09.00',A,'PT',60)],[[A,'PT',X(30)],[A,'PT',X(30)]],{});
t('สลับลำดับ',[row('1','09.00',A,'PT',20),row('2','10.00',A,'PT',30)],[[A,'PT',X(30)],[A,'PT',S]],{});
t('ทำแค่ Extra',[row('1','09.00',A,'PT',20),row('2','10.00',A,'PT',30)],[[A,'PT',X(30)]],{});
t('ไม่ได้ทำ + Std',[row('1','09.00',A,'PT',20),row('2','10.00',A,'PT',30)],[[A,'PT','ไม่ได้ทำ'],[A,'PT',S]],{});
t('ไม่ได้ทำ',[row('1','09.00',A,'PT',30)],[[A,'PT','ไม่ได้ทำ']],{});
t('คนละคน',[row('1','09.00',A,'PT',30)],[[B,'PT',S]],{});
t('ประเมิน',[row('1','09.00',A,'PT ประเมิน',20)],[[A,'PT',S]],{});
t('งด',[row('1','09.00',A,'PT',30,'คิว','งด')],[[A,'PT',S]],{});
t('สำรองไม่แย่งคิว',[row('1','',A,'PT',20,'สำรอง'),row('2','10.00',A,'PT',30)],[[A,'PT',S]],{2:['PT',S]});
{const rows=[row('1','11.00',A,'PT',20),row('2','13.00',A,'PT',60)];c.ptLogCols_=()=>({A:[['1/5/2027',A,'พระราม 3']],F:[[X(30)]],K:[['PT']]});
  const r=c.ptMis_('พระราม 3','2027-01',rows),f=JSON.stringify(c.ptDoneFix_({1:1},r.g));if(f!=='{"2":1}'||!r.w[2]){bad++;console.log('FAIL ย้าย ✓',f)}
  const h=JSON.stringify(c.ptDoneFix_({1:1,'nd:2':1},{k:[['1',true],['2',true]]}));if(h!=='{"1":1,"2":1}'){bad++;console.log('FAIL 30+30',h)}}
console.log(bad?bad+' failed':'ok');process.exit(bad?1:0);
