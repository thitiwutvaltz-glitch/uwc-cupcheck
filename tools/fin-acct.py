#!/usr/bin/env python3
"""รายรับแยกบัญชี (💰 หน้าการเงิน, Note 18/12/2569) — เหมือนกราฟ "สัดส่วนรายรับแยกบัญชี" ใน CEO report
ที่มา: ใบเสร็จ apartmentery (list_receipts ตามวันที่ชำระ) + บัญชีจาก "ช่องทางการชำระเงิน" ใน note ของใบแจ้งหนี้ (get_invoice)
- โอน: เจ้าของบัญชีตามชื่อใน note (วนิดา/วีณา/ฐิติวุฒิ/บริษัท) · ไม่มีชื่อ = ไม่ระบุบัญชี
- เงินสด / บัตรเครดิต / เช็คธนาคาร แยกหมวดตาม paymentMethod
- สาขา Nursing Home (6288) ไม่มีเลขบัญชี → นับเป็นวีณา (Note 4 ธ.ค. 2569)
- ประวัติถึง 4 ธ.ค. 2569 16:55 จาก CEO report (revenue_by_account.json, kind=owner)
usage: fin-acct.py HIST.json MAP.txt OUT.json RECEIPTS.json...   (MAP: "invoiceId code" ต่อบรรทัด)
"""
import json, sys
O = {'วน': 'วนิดา รัตนสุมาวงศ์', 'วณ': 'วีณา รัตนสุมาวงศ์', 'ฐ': 'ฐิติวุฒิ ศิลปพิพัฒน์', 'บ': 'บริษัท ยู เวล แคร์', '?': 'ไม่ระบุบัญชี'}
MTH = {'cash': 'เงินสด', 'card': 'บัตรเครดิต', 'check': 'เช็คธนาคาร'}
CUT = '2026-12-04T16:25'   # CEO file covers receipts created up to here
hist, mp, out = sys.argv[1], sys.argv[2], sys.argv[3]
m = {}
for r in json.load(open(hist)):
    if r['kind'] != 'owner': continue
    d = m.setdefault(r['month'], {}); d[r['owner']] = d.get(r['owner'], 0) + r['amount']
code = dict(l.split() for l in open(mp) if l.strip())
miss, seen = [], set()
def load(f):
    d = json.load(open(f))
    if isinstance(d, list) and d and 'text' in d[0]: d = json.loads(d[0]['text'])   # persisted tool output
    return d
for f in sys.argv[4:]:
    for x in load(f)['items']:
        if x['id'] in seen: continue
        seen.add(x['id'])
        if x['createdAt'] <= CUT: continue
        a = float(x['amount']); pm = x['paymentMethod']
        if pm in MTH: o = MTH[pm]
        elif x['booking']['branch']['id'] == 6288: o = O['วณ']
        else:
            c = code.get(str(x['invoice']['id']))
            if c is None: miss.append(x['invoice']['id']); continue
            o = O[c]
        d = m.setdefault(x['paidDate'][:7], {}); d[o] = d.get(o, 0) + a
order = [O['วน'], O['วณ'], O['ฐ'], O['บ'], 'เงินสด', 'บัตรเครดิต', 'เช็คธนาคาร', O['?']]
res = {'owners': order, 'm': {k: [round(m[k].get(o, 0)) for o in order] for k in sorted(m)}}
json.dump(res, open(out, 'w'), ensure_ascii=False, separators=(',', ':'))
print('months', len(res['m']), 'missing invoices', miss)
for k in sorted(res['m'])[-3:]: print(k, res['m'][k], sum(res['m'][k]))
