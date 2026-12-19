#!/usr/bin/env python3
"""ใส่ธีมพรีเมียม (tools/prem-theme.css) ลงทุกหน้าข้างใน + ปุ่ม ‹ หน้าแรก แทนแถบปุ่มระบบ. รันซ้ำได้"""
import re, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
css = open(os.path.join(ROOT, 'tools/prem-theme.css')).read()
PAGES = ['med', 'proc', 'physio', 'feed', 'supply', 'roster', 'hr']
TAG = '<style id="uwcprem">\n' + css + '</style>\n'
SET = "  /* ธีมพรีเมียมหน้าข้างใน 19/12/2569: ใส่ class prem + สีประจำระบบตามที่อยู่หน้า (หน้าแรก /app/ ไม่ใส่) */\n  try{ var _ps = location.pathname.replace(/^\\/app\\//, '/').split('/')[1]; if (/^(med|proc|physio|feed|supply|roster|hr)$/.test(_ps)) { document.documentElement.classList.add('prem'); document.documentElement.setAttribute('data-sys', _ps); } }catch(e){}\n"
OLD_INNER = "    var inner = list.length < 2 && !UB ? '' :"
NEW_INNER = "    /* 19/12/2569 ธีมพรีเมียม (Note): ใต้ /app/ แสดงปุ่ม ‹ หน้าแรก ปุ่มเดียว เปลี่ยนระบบจากช่องฟีเจอร์หน้าแรก */\n    if (UB && document.documentElement.classList.contains('prem')) return '<div class=\"uwcsys-slot\" data-cur=\"' + esc(cur) + '\" data-cls=\"' + esc(cls||'') + '\"><a class=\"uwchome\" href=\"/app/\"><i>\\u2039</i>หน้าแรก</a></div>';\n" + OLD_INNER
for p in PAGES:
    f = os.path.join(ROOT, p, 'index.html'); s = open(f).read()
    s = re.sub(r'<style id="uwcprem">.*?</style>\n', '', s, flags=re.S)
    i = s.index('</head>'); s = s[:i] + TAG + s[i:]
    if 'ธีมพรีเมียมหน้าข้างใน 19/12/2569' not in s:
        k = s.index("  var SYS = [['fin'"); s = s[:k] + SET + s[k:]
    if 'ธีมพรีเมียม (Note): ใต้ /app/' not in s:
        assert s.count(OLD_INNER) == 1, p; s = s.replace(OLD_INNER, NEW_INNER)
    open(f, 'w').write(s); print('ok', p)
