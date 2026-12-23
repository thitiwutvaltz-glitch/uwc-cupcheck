/* วงกลมเลือกชั้น/โซน ตอนหาคนไข้ ใช้ตัวเดียวกันทุกหน้า · 23/12/2569 (Note: เกือบทุกหน้าที่ต้องค้นหาคนไข้)
   แก้ที่ tools/zone-pick.js แล้วรัน tools/zone-pick-apply.py ให้ทุกหน้าได้ชุดเดียวกัน อย่าแก้ในหน้าโดยตรง
   uwcZ.view(scope, สาขา, รายชื่อ, opt) → {bar, list, head(i), empty, all}
     bar   = ปุ่มชั้น + วงกลม (ว่างตอนพิมพ์ค้นหา หรือสาขานั้นมีโซนเดียว)
     list  = รายชื่อที่กรองแล้ว · เลือกชั้น/โซนอยู่ = เรียงตามห้อง · head(i) = หัวห้องก่อนคนที่ i
   opt: name(p) ชื่อ · zone(p)/room(p) ใช้เมื่อทะเบียนกลางไม่มีชื่อนี้ (own:1 = ใช้ค่านี้เสมอ) · q คำค้น (มีคำค้น = หาทั้งสาขา)
        redraw ฟังก์ชันวาดใหม่ · keep:1 จำชั้นล่าสุดในเครื่อง (เฉพาะหน้าต่างเลือกคน · แบบใหญ่) · ไม่มี keep = แบบเตี้ย ไม่ดันรายการลงไป · flat:1 คงลำดับเดิม ไม่ใส่หัวห้อง · stat(list) บรรทัดสรุปข้างวงกลม
   รายการงาน (จัดยา รายชื่อหน้าแรก) ไม่ใส่ keep: เปิดใหม่เห็นทุกคนเสมอ กันคนไข้หลุดเพราะลืมว่ากรองอยู่
   ชั้น/ห้อง: ทะเบียนกลาง (UWC_CORE) · ถ้าเครื่องนี้มีชุดจากแอปสาขาไม่เกิน 24 ชม. (หน้าแฟ้มคนไข้โหลดไว้) ใช้ชุดนั้นก่อน */
(function(){
  var COL = {'1':'#2389cf','2':'#c2508c','3':'#7d5aa6','4':'#14848f','5':'#3f56a8','A':'#7d5aa6','B':'#2389cf','C':'#c2508c','VIP':'#a67c1a'};
  var MB = {VIC:'Victory', SRI:'Srinakarin', RM3:'Rama3'}, C = {}, SEL = {}, POS = {}, DAY = 864e5;
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(m){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]; }); }
  function nm(n){ return uwcNm(n).replace(/^(คุณ|นางสาว|นาง|นาย|น\.ส\.|mrs?\.|ms\.|miss)/, ''); }
  function br(b){ return (window.uwcBr && uwcBr(b)) || String(b || ''); }
  function cmp(a, b){ return String(a).localeCompare(String(b), 'th', {numeric: true}); }
  function floor(z){
    z = String(z || '').trim(); var m = /^(?:Floor|ชั้น)\s*(\d+)\s*-?\s*(.*)$/i.exec(z); if (m) return {k: m[1], t: 'ชั้น ' + m[1], s: m[2], l: m[2] || m[1]};
    m = /^(?:Zone|โซน)\s*(.+)$/i.exec(z); if (m) return {k: m[1], t: 'โซน ' + m[1], s: '', l: m[1]};
    return z && z !== '-' ? {k: z, t: z, s: '', l: z} : {k: '~', t: 'ไม่ระบุ', s: '', l: '?'};
  }
  function roomOf(r){
    var c = String(r || '').trim().split(/\s+/)[0], m; if (!c || c === '-') return {g: '', b: ''};
    if ((m = /^([A-Za-z]+\d+)-(.+)$/.exec(c))) return {g: m[1], b: m[2]};
    if ((m = /^([A-Za-z]+\d+)(\d{2})$/.exec(c))) return {g: m[1], b: c};
    return {g: c, b: ''};
  }
  function posMap(b){
    var core = window.UWC_CORE, raw = null, o = POS[b]; try{ raw = MB[b] && localStorage.getItem('uwc_pos_' + MB[b]); }catch(e){}
    if (o && o.c === core && o.r === raw) return o.m;
    var m = {}; ((core && core.patients) || []).forEach(function(p){ if (p.br !== b) return; var v = {z: p.zone, r: p.room}; [p.app, p.name].forEach(function(n){ n = nm(n); if (n) m[n] = v; }); });
    try{ var j = JSON.parse(raw || 'null'); if (j && j.t && Date.now() - j.t < DAY) j.people.forEach(function(p){ var k = nm(p.n), was = m[k] || {}; if (k) m[k] = {z: p.z || was.z, r: p.r || was.r}; }); }catch(e){}
    POS[b] = {c: core, r: raw, m: m}; return m;
  }
  function at(b, p, o){ var x = o.own ? null : posMap(b)[nm(o.name(p))]; return {z: (x && x.z) || (o.zone ? o.zone(p) : p.zone) || '', r: (x && x.r) || (o.room ? o.room(p) : p.room) || ''}; }
  function getSel(sc, b, keep){
    if (keep){ try{ return JSON.parse(localStorage.getItem('uwc_zsel_' + b) || 'null'); }catch(e){ return null; } }
    return SEL[sc + '|' + b] || null;
  }
  function set(sc, k, s){
    var c = C[sc]; if (!c) return; var v = k ? {k: k, s: s} : null;
    if (c.o.keep){ try{ v ? localStorage.setItem('uwc_zsel_' + c.b, JSON.stringify(v)) : localStorage.removeItem('uwc_zsel_' + c.b); }catch(e){} } else SEL[sc + '|' + c.b] = v;
    c.o.redraw();
  }
  function pie(S, sel){
    var T = 0, a = -Math.PI / 2, o = ''; S.forEach(function(s){ T += s.n; });
    S.forEach(function(s){
      if (!s.n) return;
      var on = sel && s.k === sel.k && (sel.s == null || s.s === sel.s), e = a + 2 * Math.PI * s.n / T, m = (a + e) / 2, one = s.n === T, k = on && !one ? 8 : 0, X = 100 + k * Math.cos(m), Y = 100 + k * Math.sin(m), R = 88;
      var tag = ' fill="' + s.c + '" fill-opacity="' + ((!sel || on ? 1 : .5) - s.d) + '" stroke="#fff" stroke-width="2.5" data-k="' + esc(s.k) + '" data-s="' + esc(s.s) + '"';
      o += one ? '<circle cx="100" cy="100" r="88"' + tag + '/>' : '<path d="M' + X.toFixed(1) + ' ' + Y.toFixed(1) + 'L' + (X + R * Math.cos(a)).toFixed(1) + ' ' + (Y + R * Math.sin(a)).toFixed(1) + 'A88 88 0 ' + (e - a > Math.PI ? 1 : 0) + ' 1 ' + (X + R * Math.cos(e)).toFixed(1) + ' ' + (Y + R * Math.sin(e)).toFixed(1) + 'Z"' + tag + '/>';
      if (e - a > .3){ var x = one ? 100 : X + R * .66 * Math.cos(m), y = one ? 100 : Y + R * .66 * Math.sin(m);
        o += '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" text-anchor="middle" fill="#fff" font-weight="700" font-size="' + (s.l.length < 3 ? 20 : 14) + '">' + esc(s.l) + '</text><text x="' + x.toFixed(1) + '" y="' + (y + 15).toFixed(1) + '" text-anchor="middle" fill="#fff" font-size="13">' + s.n + '</text>'; }
      a = e;
    });
    return '<svg viewBox="0 0 200 200" role="img" aria-label="จำนวนคนไข้แต่ละโซน">' + o + '</svg>';
  }
  function view(sc, branch, people, o){
    o = o || {}; o.name = o.name || function(p){ return p.name; };
    var b = br(branch), sel = getSel(sc, b, o.keep), q = String(o.q || '').trim(); C[sc] = {b: b, o: o};
    var A = people.map(function(p){ var w = at(b, p, o), f = floor(w.z), r = roomOf(w.r); return {p: p, f: f, g: r.g, b: r.b}; });
    var F = {}, Z = {}, seen = {}, T = 0;
    A.forEach(function(x){ var n = nm(o.name(x.p)), z = x.f.k + '|' + x.f.s, d = z + '|' + n; if (seen[d]) return; seen[d] = 1; T++;
      var g = F[x.f.k] = F[x.f.k] || {k: x.f.k, t: x.f.t, n: 0}; g.n++;
      var y = Z[z] = Z[z] || {k: x.f.k, s: x.f.s, l: x.f.l, n: 0}; y.n++; });
    var w = function(k){ return /^\d+$/.test(k) ? '0' : k === '~' ? '2' : '1'; }, W = ['', 'VIP', 'Share', 'Phase2'], wi = function(s){ var i = W.indexOf(s); return i < 0 ? 9 : i; };
    var G = Object.keys(F).sort(function(a, c){ return w(a).localeCompare(w(c)) || cmp(a, c); }).map(function(k){ return F[k]; }), S = [];
    G.forEach(function(g){ g.c = COL[g.k] || '#667085'; Object.keys(Z).map(function(z){ return Z[z]; }).filter(function(z){ return z.k === g.k; }).sort(function(a, c){ return wi(a.s) - wi(c.s) || cmp(a.s, c.s); }).forEach(function(z, i){ z.c = g.c; z.d = i * .14; S.push(z); }); });
    if (q || (S.length < 2 && !(sel && !o.keep))) return {bar: '', all: true, list: people, head: function(){ return ''; }, empty: ''};
    var hit = function(x){ return x.f.k === sel.k && (sel.s == null || x.f.s === sel.s); };
    if (sel && o.keep && !A.some(hit)) sel = null;   // โซนที่จำไว้ไม่มีคนแล้ว = แสดงทุกคน
    var L = sel ? A.filter(hit) : A;
    if (sel && !o.flat) L = L.map(function(x, i){ x.i = i; return x; }).sort(function(a, c){ return !a.g - !c.g || cmp(a.g, c.g) || !a.b - !c.b || cmp(a.b, c.b) || a.i - c.i; });
    var fl = sel ? floor(/^\d+$/.test(sel.k) ? 'Floor' + sel.k : sel.k) : null, t = !sel ? 'ทั้งหมด' : (F[sel.k] ? F[sel.k].t : fl.t) + (sel.s ? ' · ' + sel.s : ''), cur = !sel ? T : S.reduce(function(a, z){ return a + (z.k === sel.k && (sel.s == null || z.s === sel.s) ? z.n : 0); }, 0);
    var col = sel ? COL[sel.k] || '#667085' : '#4a5878';
    var bt = function(k, tt, n, c, on){ return '<button type="button" data-k="' + esc(k) + '" class="' + (on ? 'on' : '') + '" aria-pressed="' + !!on + '" style="background:' + c + '"><b>' + esc(tt) + '</b><small>' + n + ' คน</small></button>'; };
    var btns = bt('', 'ทั้งหมด', T, '#4a5878', !sel) + G.map(function(g){ return bt(g.k, g.t, g.n, g.c, sel && sel.k === g.k); }).join(''), st = o.stat ? o.stat(L.map(function(x){ return x.p; })) : '';
    var bar = '<div class="uz' + (o.keep ? '' : ' mini') + '" data-sc="' + esc(sc) + '" style="--uzc:' + col + '">' + (o.keep
      ? '<div class="uzb' + (G.length > 4 ? ' many' : '') + '">' + btns + '</div><div class="uzp">' + pie(S, sel) + '<div><small>กำลังดู</small><b>' + esc(t) + '</b><strong>' + cur + ' คน</strong>' + (st || '<small>' + (sel ? 'จากทั้งหมด ' + T + ' คน' : 'แตะวงกลมเพื่อดูเฉพาะโซน') + '</small>') + '</div></div>'
      : '<div class="uzp">' + pie(S, sel) + '<div><div class="uzb">' + btns + '</div><div class="uzt">กำลังดู <b>' + esc(t) + '</b> ' + cur + ' คน' + st + '</div></div></div>') + '</div>';
    var cnt = {}; L.forEach(function(x){ cnt[x.g] = (cnt[x.g] || 0) + 1; });
    return {bar: bar, all: !sel, list: L.map(function(x){ return x.p; }),
      head: function(i){ if (!sel || o.flat) return ''; var x = L[i]; return i && L[i - 1].g === x.g ? '' : '<div class="uzh" style="--uzc:' + col + '"><b>' + (x.g ? 'ห้อง ' + esc(x.g) : 'ยังไม่ระบุห้อง') + '</b><span>' + cnt[x.g] + ' คน</span></div>'; },
      empty: sel && !L.length ? '<div class="uzh" style="--uzc:' + col + ';padding:14px"><b>ไม่มีรายการใน' + esc(t) + '</b><span>แตะ "ทั้งหมด" เพื่อดูทุกคน</span></div>' : ''};
  }
  /* ข้อความสั้นบอกตำแหน่งคน เช่น "ชั้น 2 VIP · W2 2101" */
  function where(branch, p, o){ o = o || {}; o.name = o.name || function(x){ return x.name; }; var w = at(br(branch), p, o), f = floor(w.z), r = String(w.r || '').trim(); return [f.k === '~' ? '' : f.t + (f.s ? ' ' + f.s : ''), r === '-' ? '' : r].filter(Boolean).join(' · '); }
  /* คำค้นตรงกับเลขห้องด้วย */
  function room(branch, p, o){ o = o || {}; o.name = o.name || function(x){ return x.name; }; return String(at(br(branch), p, o).r || '').toLowerCase(); }
  document.addEventListener('click', function(e){
    var t = e.target.closest && e.target.closest('.uz [data-k]'); if (!t) return; e.preventDefault(); e.stopPropagation();
    var sc = t.closest('.uz').getAttribute('data-sc'), c = C[sc], k = t.getAttribute('data-k'), s = t.getAttribute('data-s');
    var was = c && getSel(sc, c.b, c.o.keep); if (s !== null && was && was.k === k && was.s === s) k = '';   // แตะโซนเดิมซ้ำ = กลับไปดูทั้งหมด
    set(sc, k, s);
  }, true);
  window.uwcZ = {view: view, where: where, room: room, set: set};
})();
