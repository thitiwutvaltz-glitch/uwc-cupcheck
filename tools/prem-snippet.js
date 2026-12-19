  /* ธีมพรีเมียมหน้าข้างใน 19/12/2569: ใส่ class prem + สีประจำระบบตามที่อยู่หน้า (หน้าแรก /app/ ไม่ใส่) */
  try{ var _ps = location.pathname.replace(/^\/app\//, '/').split('/')[1]; if (/^(med|proc|physio|feed|supply|roster|hr)$/.test(_ps)) { document.documentElement.classList.add('prem'); document.documentElement.setAttribute('data-sys', _ps); } }catch(e){}
  /* รอบ 2 (Note): ปุ่ม ‹ หน้าแรก อยู่ในหัว (header) ทุกหน้าย่อย ใส่ใหม่ทุกครั้งที่หน้าวาดหัว · หัวที่ขึ้นต้นด้วยอีโมจิไม่ใส่ไอคอนระบบซ้ำ */
  try{ if (document.documentElement.classList.contains('prem') && location.pathname.indexOf('/app/') === 0) {
    var _hq = 0, _hp = function(){ _hq = 0; var hs = document.getElementsByTagName('header'); for (var i = 0; i < hs.length; i++){ var h = hs[i]; if (h.closest && h.closest('.sheet,.pane,.modal,dialog')) continue;
      if (!h.querySelector('.uwchrow')) { var d = document.createElement('div'); d.className = 'uwchrow'; d.innerHTML = '<a class="uwchome" href="/app/"><i>\u2039</i>หน้าแรก</a>'; h.insertBefore(d, h.firstChild); }
      if (!h.classList.contains('uwchd')) h.classList.add('uwchd');
      var t = h.querySelector('h1'), ic = !!(t && /^[\u2190-\u2bff\u2460-\u24ff\ud83c-\ud83e]/.test((t.textContent || '').trim()));
      if (h.classList.contains('noic') !== ic) h.classList.toggle('noic', ic); } };
    new MutationObserver(function(){ if (!_hq) { _hq = 1; (window.requestAnimationFrame || setTimeout)(_hp); } }).observe(document.documentElement, {childList:true, subtree:true});
  } }catch(e){}
