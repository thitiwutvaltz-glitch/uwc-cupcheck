#!/usr/bin/env python3
"""ดึงบิลกายภาพจาก apartmentery → แท็บ กายภาพ_คอร์ส_apt (ชีตตารางเวร 19qxDa2K…)

python3 -I pt-course-sync.py TAB.json "YYYY-MM-DD HH:MM" OUT.json INVOICES.json [INVOICES2.json …]
  TAB.json      = ผล Google Sheets get_values หรือ get_spreadsheet (includeGridData) ของ กายภาพ_คอร์ส_apt!A1:L500
  INVOICES.json = ผล connector list_invoices ตามที่ได้มา (ทุกหน้า)
python3 -I pt-course-sync.py --from TAB.json "YYYY-MM-DD HH:MM"   พิมพ์ createdFrom ที่ต้องใช้กับ list_invoices
OUT.json: {append:[แถวใหม่…], update:[{range, values}…], review:[id ที่คิดนาทีเองไม่ได้], missing:[id ในแท็บที่ไม่พบในบิลช่วงเดียวกัน]}
อ่านอย่างเดียวกับ apartmentery · ไม่ลบแถวในแท็บ
"""
import datetime, json, re, sys

BR = {4095: 'พระราม 3', 6441: 'ศรีนครินทร์', 7422: 'อนุสาวรีย์'}
COURSE = (10000, 720)   # 10,000 บาท = 12 ชม.
HOUR = 900              # 900 บาท = 1 ชม.
WINDOW = 35             # วัน: บิลใหม่กว่านี้เท่านั้นที่เพิ่มแถวได้
MAXBACK = 180           # วัน: ย้อนดูบิลที่ยังไม่จ่ายไม่เกินนี้


def classify(text, baht):
    """คืน (นาที, ชนิด)"""
    if 'สันทนาการ' in text:
        return 0, 'ไม่ใช่คอร์ส'
    if baht <= 0:
        return 0, 'ต้องตรวจ'
    if re.search(r'กายภาพ(บำบัด)?ประจำเดือน', text):
        return 0, 'แพ็กเกจรายเดือน'
    if baht % COURSE[0] == 0:
        return baht // COURSE[0] * COURSE[1], 'Extra'
    if baht % HOUR == 0:
        return baht // HOUR * 60, 'Extra'
    m = re.search(r'(\d+(?:\.\d+)?)\s*(?:ชั่วโมง|ชม\.?)(?:\s*(\d+)\s*นาที)?', text)
    if m:
        mins = round(float(m.group(1)) * 60) + int(m.group(2) or 0)
        if mins * HOUR == baht * 60:   # นาทีในบิลต้องตรงกับยอดเงิน ไม่ตรง = ให้คนดู
            return mins, 'Extra'
    return 0, 'ต้องตรวจ'


def load(path):
    j = json.load(open(path, encoding='utf-8'))
    if isinstance(j, list) and j and 'text' in j[0]:
        j = json.loads(j[0]['text'])
    if 'content' in j and 'values' not in j:
        j = j['content']
    if 'sheets' in j:   # get_spreadsheet includeGridData → [[ข้อความในช่อง]]
        for sh in j['sheets']:
            for d in sh.get('data', []):
                rows = [[c.get('formattedValue', '') for c in r.get('values', [])] for r in d.get('rowData', [])]
                if rows and rows[0] and rows[0][0] == 'รายการบิล':
                    return {'values': rows}
        raise SystemExit('ไม่พบแท็บ กายภาพ_คอร์ส_apt')
    return j


def start(tab, now):
    """วันแรกที่ต้องขอบิล = 35 วันก่อน หรือวันของบิล Extra ที่ยังไม่จ่ายใบเก่าสุด (ย้อนไม่เกิน MAXBACK)"""
    d = datetime.date.fromisoformat(now[:10])
    day = lambda n: (d - datetime.timedelta(days=n)).isoformat()
    old = [r[4] for r in load(tab)['values'][1:] if len(r) > 9 and r[9] in ('unpaid', 'partially_paid') and str(r[7]) not in ('', '0') and r[4]]
    return max(min(old + [day(WINDOW)]), day(MAXBACK))


def main():
    if sys.argv[1] == '--from':
        return print(start(sys.argv[2], sys.argv[3]))
    tab, now, out, pages = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:]
    rows = load(tab)['values']
    while rows and not any(rows[-1]):
        rows.pop()
    assert rows[0][0] == 'รายการบิล' and rows[0][11] == 'ดึงเมื่อ', 'หัวตารางไม่ตรง'
    have = {r[0]: (i + 1, r) for i, r in enumerate(rows) if i and r and r[0]}
    inv = {}
    for p in pages:
        for x in load(p)['items']:
            inv[x['id']] = x
    # บิลเก่ากว่า 35 วัน (อ่านมาเพื่อดูว่าจ่ายหรือยัง) = แก้สถานะแถวเดิมเท่านั้น ไม่เพิ่มแถว ไม่นับ missing
    cut = (datetime.date.fromisoformat(now[:10]) - datetime.timedelta(days=WINDOW)).isoformat()
    append, update, review, seen = [], [], [], set()
    for x in sorted(inv.values(), key=lambda x: (x['createdAt'], x['id'])):
        br = BR.get(x['booking']['branch']['id'])
        if not br:
            continue
        for i, c in enumerate(x.get('otherCharges') or []):
            text = re.sub(r'\s+', ' ', c['description']).strip()
            if 'กายภาพ' not in text:
                continue
            rid = 'apt-%d-%d' % (x['id'], i)
            seen.add(rid)
            baht = int(round(float(c['amount'])))
            mins, kind = classify(text, baht)
            if rid not in have:
                if x['createdAt'][:10] < cut:
                    continue
                append.append([rid, br, re.sub(r'\s+', ' ', x['booking']['customer']['name']).strip(), x['booking']['unit']['name'],
                               x['createdAt'][:10], text, str(baht), str(mins), kind, x['status'], x['invoiceNo'], now])
                if kind == 'ต้องตรวจ':
                    review.append(rid)
                continue
            n, r = have[rid]
            r = r + [''] * (12 - len(r))
            # ยอดเงินเดิม = ไม่แตะนาที/ชนิด (คนอาจแก้เองในแท็บ) · ยอดเปลี่ยน = คิดใหม่
            if r[6] != str(baht):
                update.append({'range': "'กายภาพ_คอร์ส_apt'!F%d:L%d" % (n, n), 'values': [[text, str(baht), str(mins), kind, x['status'], x['invoiceNo'], now]]})
                if kind == 'ต้องตรวจ':
                    review.append(rid)
            elif r[9] != x['status']:
                update.append({'range': "'กายภาพ_คอร์ส_apt'!J%d:L%d" % (n, n), 'values': [[x['status'], x['invoiceNo'], now]]})
    first = min((x['createdAt'][:10] for x in inv.values() if x['createdAt'][:10] >= cut), default='9999')
    missing = [k for k, (n, r) in have.items() if len(r) > 4 and r[4] > first and k not in seen]
    json.dump({'append': append, 'update': update, 'review': review, 'missing': missing}, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('last row', len(rows), 'invoices', len(inv), 'append', len(append), 'update', len(update), 'review', len(review), 'missing', len(missing))


if __name__ == '__main__':
    main()
