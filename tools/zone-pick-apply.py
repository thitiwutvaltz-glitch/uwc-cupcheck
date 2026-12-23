#!/usr/bin/env python3
"""ใส่วงกลมเลือกชั้น/โซน (tools/zone-pick.js + .css) ลงทุกหน้าที่ค้นหาคนไข้. รันซ้ำได้"""
import re, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rd = lambda p: open(os.path.join(ROOT, p), encoding='utf-8').read()
TAG = '<style id="uwczcss">\n' + rd('tools/zone-pick.css') + '</style>\n<script id="uwczone">\n' + rd('tools/zone-pick.js') + '</script>\n'
for p in ['med', 'proc', 'physio', 'feed', 'supply', 'roster']:
    f = p + '/index.html'; s = rd(f)
    s = re.sub(r'<style id="uwczcss">.*?</style>\n<script id="uwczone">.*?</script>\n', '', s, flags=re.S)
    i = s.index('</head>'); s = s[:i] + TAG + s[i:]
    open(os.path.join(ROOT, f), 'w', encoding='utf-8').write(s); print('ok', p)
