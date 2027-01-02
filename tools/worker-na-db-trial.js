/* ทดลองฐานข้อมูลงาน NA (เว็บทดสอบเท่านั้น · ชื่อสมมติทั้งหมด · ไม่แตะชีตจริง)
   หน้า: /app/dbtrial/ · API: /app/dbtrial/api · D1 ผูกชื่อ RDB
   ตาราง nt_people = รายชื่อ, nt_shift = เริ่มเวร (id กันบันทึกซ้ำ, sent = 0 รอส่งต่อชีต)
   ค่าที่รับมาต้องอยู่ในรายการที่กำหนด และเก็บแค่ 200 แถวล่าสุด จึงเปิดโดยไม่ต้องล็อกอินได้ */
const NT = { z: ['โซน A', 'โซน B', 'โซน C'], s: ['เวรเช้า', 'เวรดึก'], o: ['เต็ม', 'มากกว่าครึ่ง', 'น้อยกว่าครึ่ง', 'ต้องเปลี่ยน'], w: ['น้องเอ', 'น้องบี', 'น้องซี'] };
const ntJson = (o, st) => new Response(JSON.stringify(o), { status: st || 200, headers: { ...SAFE, 'content-type': 'application/json; charset=utf-8' } });
const ntInit = async (db) => {
  await db.batch([db.prepare('CREATE TABLE IF NOT EXISTS nt_people (id INTEGER PRIMARY KEY, n TEXT, z TEXT, r TEXT)'), db.prepare('CREATE TABLE IF NOT EXISTS nt_shift (id TEXT PRIMARY KEY, at INTEGER, z TEXT, s TEXT, o TEXT, w TEXT, tot INTEGER, sent INTEGER DEFAULT 0)')]);
  const a = ['สมใจ', 'มานี', 'ปิติ', 'ชูใจ', 'วีระ', 'แก้วตา'], b = ['ตัวอย่าง', 'สมมติ', 'ทดลอง'];
  await db.batch([...Array(72).keys()].map((i) => db.prepare('INSERT OR IGNORE INTO nt_people VALUES (?,?,?,?)').bind(i + 1, 'คุณ' + a[i % 6] + ' ' + b[i % 3] + ' ' + (i + 1), NT.z[i / 24 | 0], 'T' + (101 + i))));
};
const ntRun = async (db, b) => {
  if (b.sub === 'save') {
    if (!/^[a-z0-9]{8,40}$/.test(b.id || '') || !NT.z.includes(b.z) || !NT.s.includes(b.s) || !NT.o.includes(b.o) || !NT.w.includes(b.w)) return ntJson({ ok: false, error: 'ข้อมูลไม่ครบ' }, 400);
    const r = await db.batch([db.prepare('INSERT OR IGNORE INTO nt_shift (id,at,z,s,o,w,tot) SELECT ?,?,?,?,?,?,COUNT(*) FROM nt_people WHERE z=?').bind(b.id, Date.now(), b.z, b.s, b.o, b.w, b.z), db.prepare('DELETE FROM nt_shift WHERE id NOT IN (SELECT id FROM nt_shift ORDER BY at DESC LIMIT 200)')]);
    return ntJson({ ok: true, dup: !r[0].meta.changes });
  }
  const r = await db.batch([db.prepare('SELECT n,z,r FROM nt_people ORDER BY id'), db.prepare('SELECT id,at,z,s,o,w,tot,sent FROM nt_shift ORDER BY at DESC LIMIT 5')]);
  return ntJson({ ok: true, people: r[0].results, shifts: r[1].results });
};
const ntApi = async (req, env) => {
  if (req.method !== 'POST') return ntJson({ ok: false }, 405);
  const t = await req.text(); let b = null; try { b = t.length < 2000 && JSON.parse(t); } catch (e) {}
  if (!b) return ntJson({ ok: false }, 400);
  try { return await ntRun(env.RDB, b); } catch (e) { if (!/no such table/.test(String(e))) return ntJson({ ok: false, error: 'ลองใหม่' }, 500); await ntInit(env.RDB); return ntRun(env.RDB, b); }
};
const ntPage = () => new Response('<!DOCTYPE html><html lang="th"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>ทดลองฐานข้อมูล</title><style>body{font:17px/1.5 system-ui;margin:0 auto;max-width:480px;padding:16px;background:#faf8ff;color:#26233a}h1{font-size:22px;margin:0}section{background:#fff;border-radius:16px;padding:14px;margin:12px 0}button,select{font:inherit;width:100%;min-height:48px;border-radius:12px;border:1px solid #ddd6ee;background:#fff;margin:4px 0;padding:0 10px}button{background:#4b2e83;color:#fff;border:0}small{color:#6d6a80}b{color:#4b2e83}</style><h1>ทดลองฐานข้อมูล</h1><small>ชื่อสมมติทั้งหมด ไม่ลงชีตจริง</small><section><b id="t">กำลังโหลด</b><div id="l"></div></section><section><b>เริ่มเวร</b><select id="z"></select><select id="s"></select><select id="o"></select><select id="w"></select><button id="g">บันทึก</button><b id="m"></b></section><section><b>5 รายการล่าสุด</b><div id="h"></div></section><script>const C=' + JSON.stringify(NT) + ',$=i=>document.getElementById(i),T=(e,x)=>{e.textContent=x};for(const k in C)C[k].forEach(x=>{const o=document.createElement("option");T(o,x);$(k).append(o)});const A=b=>fetch("/app/dbtrial/api",{method:"POST",body:JSON.stringify(b)}).then(r=>r.json()).then(j=>{if(!j.ok)throw Error(j.error||"ลองใหม่");return j});const S=(e,a)=>{T(e,"");a.forEach(x=>{const d=document.createElement("div");T(d,x);e.append(d)})};let D=null;const P=()=>S($("l"),D.people.filter(p=>p.z===$("z").value).map(p=>p.r+" "+p.n));const L=()=>{const t=performance.now();return A({sub:"list"}).then(j=>{D=j;T($("t"),"รายชื่อ "+j.people.length+" คน ใช้ "+((performance.now()-t)/1000).toFixed(2)+" วินาที");P();S($("h"),j.shifts.map(x=>new Date(x.at).toLocaleTimeString("th-TH")+" "+x.z+" "+x.s+" "+x.w+" ดูแล "+x.tot+" คน"))}).catch(e=>T($("t"),e.message))};let K="";$("z").onchange=()=>D&&P();$("g").onclick=()=>{const t=performance.now();$("g").disabled=true;K=K||Date.now().toString(36)+Math.random().toString(36).slice(2,10);A({sub:"save",id:K,z:$("z").value,s:$("s").value,o:$("o").value,w:$("w").value}).then(()=>{K="";T($("m"),"บันทึกแล้ว ใช้ "+((performance.now()-t)/1000).toFixed(2)+" วินาที");return L()}).catch(e=>T($("m"),"ยังไม่บันทึก กดอีกครั้ง: "+e.message)).then(()=>{$("g").disabled=false})};L()</' + 'script></html>', { headers: { ...SAFE, 'content-type': 'text/html; charset=utf-8' } });
