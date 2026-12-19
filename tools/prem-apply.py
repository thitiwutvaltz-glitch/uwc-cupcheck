#!/usr/bin/env python3
"""ใส่ธีมพรีเมียม (tools/prem-theme.css) ลงทุกหน้าข้างใน + ปุ่ม ‹ หน้าแรก แทนแถบปุ่มระบบ. รันซ้ำได้"""
import re, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
css = open(os.path.join(ROOT, 'tools/prem-theme.css')).read()
PAGES = ['med', 'proc', 'physio', 'feed', 'supply', 'roster', 'hr']
TAG = '<style id="uwcprem">\n' + css + '</style>\n'
SET = open(os.path.join(ROOT, 'tools/prem-snippet.js')).read()
OLD_INNER = "    var inner = list.length < 2 && !UB ? '' :"
NEW_INNER = "    /* 19/12/2569 ธีมพรีเมียม (Note): ใต้ /app/ แสดงปุ่ม ‹ หน้าแรก ปุ่มเดียว เปลี่ยนระบบจากช่องฟีเจอร์หน้าแรก */\n    if (UB && document.documentElement.classList.contains('prem')) return '<div class=\"uwcsys-slot\" data-cur=\"' + esc(cur) + '\" data-cls=\"' + esc(cls||'') + '\"><a class=\"uwchome\" href=\"/app/\"><i>\\u2039</i>หน้าแรก</a></div>';\n" + OLD_INNER
for p in PAGES:
    f = os.path.join(ROOT, p, 'index.html'); s = open(f).read()
    s = re.sub(r'<style id="uwcprem">.*?</style>\n', '', s, flags=re.S)
    i = s.index('</head>'); s = s[:i] + TAG + s[i:]
    s = re.sub(r"  /\* ธีมพรีเมียมหน้าข้างใน 19/12/2569.*?(?=  var SYS = \[\['fin')", '', s, count=1, flags=re.S)
    k = s.index("  var SYS = [['fin'"); s = s[:k] + SET + s[k:]
    if 'ธีมพรีเมียม (Note): ใต้ /app/' not in s:
        assert s.count(OLD_INNER) == 1, p; s = s.replace(OLD_INNER, NEW_INNER)
    open(f, 'w').write(s); print('ok', p)
