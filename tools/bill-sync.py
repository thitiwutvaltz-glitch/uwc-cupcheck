#!/usr/bin/env python3
"""ซิงก์ร่างบิล: แท็บ Web_ร่างบิล (หน้า /app/#bill) <-> db drafts ของหน้าเดิม claude.ai "ตรวจร่างบิล UWC"
18/12/2569 · งานร่างบิล/ออกบิล/ส่งบิลเดิมยังอ่านเขียน db drafts เหมือนเดิม ตัวนี้แค่ทำให้สองที่ตรงกัน

ใช้:  python3 -I bill-sync.py <drafts.jsonl> <sheet.json> <out_dir> [--days 10] [--now ISO]
  drafts.jsonl = ผล db_list collection drafts (as_file) หนึ่งเอกสารต่อบรรทัด {id, data, version, ...}
  sheet.json   = ผล Google Sheets get_values ของ 'Web_ร่างบิล'!A1:K  ({"values": [[...], ...]})
ได้ <out_dir>/plan.json:
  art_writes    = [{path, ifVersion, data}]  -> db_write op merge (ทีละไม่เกิน 50) ถ้าใบไหนถูกปฏิเสธ ห้ามเขียนแถวของ id นั้น
  sheet_updates = [{id, row, expectVer, values}] -> update_values 'Web_ร่างบิล'!A{row}:K{row}
                  ก่อนเขียน อ่าน J{row} ใหม่: ถ้าไม่เท่ากับ expectVer แปลว่ามีคนแก้ในเว็บระหว่างนี้ ข้ามแถวนั้น (รอบหน้าจัดการเอง)
  sheet_appends = [values...]  -> เขียนต่อท้ายที่แถว first_free_row เป็นต้นไป
  conflicts, summary
กติกา: json ในชีตเก็บ _ah = hash ของเอกสารหน้าเดิมตอนซิงก์ล่าสุด และ _sver = ver ของแถวตอนซิงก์ล่าสุด
  แถวเปลี่ยน (ver > _sver)   = มีคนแก้ในเว็บ -> ส่งไปหน้าเดิม
  หน้าเดิมเปลี่ยน (hash != _ah) = งานอัตโนมัติ/คนแก้ในหน้าเดิม -> เขียนทับแถว ver + 1
  เปลี่ยนทั้งสองฝั่ง: หน้าเดิมออกบิลแล้ว/ข้ามแล้ว = หน้าเดิมชนะ, นอกนั้นเว็บชนะ (แจ้งใน conflicts)
ยอดรวมใช้สูตรเดียวกับหน้าเดิมและหน้าเว็บ: รวม lines, VAT = +7% (ปัดสองตำแหน่ง)
"""
import hashlib, json, os, sys, datetime

HEAD = ['id', 'สถานะ', 'สาขา', 'ห้อง', 'ชื่อ', 'ควรออกภายใน', 'ยอดรวม', 'แก้ล่าสุด', 'แก้โดย', 'ver', 'json']
BKK = datetime.timezone(datetime.timedelta(hours=7))


def r2(x):
    return round(float(x) * 100 + (1e-9 if x >= 0 else -1e-9)) / 100


def num(v):
    try:
        return float(str(v if v is not None else '').replace(',', '')) if str(v if v is not None else '').strip() else 0.0
    except ValueError:
        return 0.0


def total(d):
    return r2(sum(num(l.get('amount')) for l in d.get('lines') or []))


def grand(d):
    t = total(d)
    return r2(t + r2(t * 0.07)) if d.get('vat') else t


def h(data):
    clean = {k: v for k, v in data.items() if not k.startswith('_')}
    return hashlib.sha1(json.dumps(clean, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


def nice_num(x):
    return int(x) if float(x).is_integer() else x


def row_values(id_, d, ver, by, now):
    keep = {k: v for k, v in d.items() if k not in ('id', 'ver')}
    g = d.get('grandTotal')
    if g is None or g == '':
        g = grand(d)
    return [id_, d.get('status') or '', d.get('branch') or '', d.get('room') or '', d.get('name') or '', d.get('issueBy') or '',
            nice_num(num(g)), now.strftime('%-d/%-m/%Y %H:%M'), by, ver, json.dumps(keep, ensure_ascii=False)]


def main():
    a = sys.argv[1:]
    days = 10
    now = datetime.datetime.now(BKK)
    if '--days' in a:
        i = a.index('--days'); days = int(a[i + 1]); del a[i:i + 2]
    if '--now' in a:
        i = a.index('--now'); now = datetime.datetime.fromisoformat(a[i + 1]).astimezone(BKK); del a[i:i + 2]
    src, sheet, out = a
    os.makedirs(out, exist_ok=True)

    art = {}
    for line in open(src, encoding='utf-8'):
        line = line.strip()
        if not line:
            continue
        o = json.loads(line)
        art[o['id']] = o
    raw = json.load(open(sheet, encoding='utf-8'))
    if isinstance(raw, dict) and 'content' in raw and isinstance(raw['content'], dict):
        raw = raw['content']
    vals = raw if isinstance(raw, list) else (raw.get('values') or [])
    if vals and vals[0][:1] != ['id']:
        sys.exit('แถวแรกของชีตไม่ใช่หัวตาราง id ... หยุด')
    rows = {}
    for i, r in enumerate(vals[1:], start=2):
        r = list(r) + [''] * (11 - len(r))
        id_ = str(r[0]).strip()
        if not id_:
            continue
        try:
            d = json.loads(r[10] or '{}')
        except ValueError:
            d = None
        rows[id_] = {'row': i, 'ver': int(num(r[9]) or 1), 'd': d}
    first_free = len(vals) + 1 if vals else 2

    cut = (now - datetime.timedelta(days=days)).strftime('%Y-%m-%d')
    art_writes, upd, app, conflicts, notes = [], [], [], [], []

    def recent(d):
        if d.get('status') in ('pending', 'approved'):
            return True
        return str(d.get('issuedAt') or d.get('decidedAt') or d.get('issueBy') or '')[:10] >= cut

    for id_, o in sorted(art.items()):
        ad, av = o.get('data') or {}, o.get('version')
        ah = h(ad)
        s = rows.get(id_)
        if not s:
            if ad.get('status') in ('pending', 'approved'):   # แถวใหม่ = เฉพาะร่างที่ยังรอตรวจ/อนุมัติ (ใบเก่าไม่ต้องย้าย)
                d = dict(ad); d['_ah'] = ah; d['_sver'] = 1
                app.append(row_values(id_, d, 1, 'Claude (หน้าเดิม)', now))
                notes.append('เพิ่ม ' + id_)
            continue
        sd = s['d']
        if sd is None:
            conflicts.append(id_ + ': json ในชีตอ่านไม่ได้ ข้าม'); continue
        sheet_changed = s['ver'] > int(num(sd.get('_sver')) or 0)
        art_changed = ah != sd.get('_ah')
        if not sheet_changed and not art_changed:
            continue
        art_wins = art_changed and (not sheet_changed or ad.get('status') in ('issued', 'skipped'))
        if sheet_changed and art_changed:
            conflicts.append('%s: แก้ทั้งในเว็บและหน้าเดิม ใช้%s' % (id_, 'หน้าเดิม (ออกบิล/ข้ามแล้ว)' if art_wins else 'ฉบับในเว็บ'))
        if art_wins:
            d = dict(ad); d['_ah'] = ah; d['_sver'] = s['ver'] + 1
            upd.append({'id': id_, 'row': s['row'], 'expectVer': s['ver'], 'values': row_values(id_, d, s['ver'] + 1, 'Claude (หน้าเดิม)', now)})
            notes.append('หน้าเดิม→เว็บ ' + id_ + ' ' + str(ad.get('status')))
        else:
            push = {k: v for k, v in sd.items() if not k.startswith('_') and k not in ('id', 'ver')}
            merged = dict(ad); merged.update(push)
            art_writes.append({'path': 'drafts/' + id_, 'ifVersion': av, 'data': push})
            d = dict(sd); d['_ah'] = h(merged); d['_sver'] = s['ver']
            upd.append({'id': id_, 'row': s['row'], 'expectVer': s['ver'], 'needsArt': True,
                        'values': row_values(id_, d, s['ver'], sd.get('updatedBy') or 'เว็บ', now)})
            notes.append('เว็บ→หน้าเดิม ' + id_ + ' ' + str(sd.get('status')))

    # เทียบยอด: ร่างที่ยังเปิดอยู่ ยอดในหน้าเดิม vs สูตรของหน้าเว็บ
    cmp_ = []
    for id_, o in sorted(art.items()):
        ad = o.get('data') or {}
        if ad.get('status') not in ('pending', 'approved'):
            continue
        old = ad.get('grandTotal') if ad.get('grandTotal') not in (None, '') else ad.get('total')
        cmp_.append({'id': id_, 'branch': ad.get('branch'), 'room': ad.get('room'), 'status': ad.get('status'),
                     'old': num(old), 'web': grand(ad), 'same': abs(num(old) - grand(ad)) < 0.005})

    plan = {'at': now.isoformat(), 'art_writes': art_writes, 'sheet_updates': upd, 'sheet_appends': app,
            'first_free_row': first_free, 'conflicts': conflicts, 'notes': notes, 'compare': cmp_,
            'summary': 'เว็บ→หน้าเดิม %d · หน้าเดิม→เว็บ %d · ร่างใหม่ %d · ชนกัน %d · ยอดไม่ตรง %d' % (
                len(art_writes), len(upd) - len(art_writes), len(app), len(conflicts), sum(1 for c in cmp_ if not c['same']))}
    json.dump(plan, open(os.path.join(out, 'plan.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(plan['summary'])
    for c in conflicts:
        print('!', c)




# ---------- แคชแถวชีต: ไม่ต้องอ่านคอลัมน์ json ทั้งแท็บทุกชั่วโมง ----------
# python3 -I bill-sync.py cache-build <state.json> <colA.json> <colJ.json> <sheet.json>
#   colA/colJ = ผล get_values 'Web_ร่างบิล'!A1:A400 และ J1:J400 · state.json = แถวทั้งแท็บจากรอบก่อน
#   เขียน sheet.json จากแคชเฉพาะแถวที่ id และ ver ตรงกัน แล้วพิมพ์เลขแถวที่ต้องอ่านเต็มแถว (A{r}:K{r}) ถ้าไม่มีพิมพ์ NONE
# python3 -I bill-sync.py cache-fill <sheet.json> <row> <rowvalues.json>   ใส่แถวที่อ่านมาใหม่ลง sheet.json
# python3 -I bill-sync.py cache-save <sheet.json> <plan.json> <state.json> [--skip id,id]   บันทึกสภาพชีตหลังเขียนตาม plan
def _vals(path):
    raw = json.load(open(path, encoding='utf-8'))
    if isinstance(raw, dict) and isinstance(raw.get('content'), dict):
        raw = raw['content']
    return raw if isinstance(raw, list) else (raw.get('values') or [])


def cache_main(cmd, a):
    if cmd == 'cache-build':
        state, ca, cj, out = a
        try:
            st = _vals(state)
        except (OSError, ValueError):
            st = []
        A, J = _vals(ca), _vals(cj)
        rows, need = [HEAD], []
        for i in range(1, len(A)):
            id_ = (A[i] + [''])[0]
            ver = (J[i] + [''])[0] if i < len(J) else ''
            old = st[i] if i < len(st) else None
            if old and str(old[0]) == str(id_) and str(old[9]) == str(ver):
                rows.append(old)
            else:
                rows.append([id_] + [''] * 10); need.append(i + 1)
        json.dump({'values': rows}, open(out, 'w', encoding='utf-8'), ensure_ascii=False)
        print(' '.join(map(str, need)) or 'NONE')
    elif cmd == 'cache-fill':
        sheet, row, rv = a
        s = json.load(open(sheet, encoding='utf-8')); v = _vals(rv)
        s['values'][int(row) - 1] = v[0]
        json.dump(s, open(sheet, 'w', encoding='utf-8'), ensure_ascii=False)
    elif cmd == 'cache-save':
        skip = set()
        if '--skip' in a:
            i = a.index('--skip'); skip = set(x for x in a[i + 1].split(',') if x); del a[i:i + 2]
        sheet, plan, state = a
        v = _vals(sheet); p = json.load(open(plan, encoding='utf-8'))
        for u in p['sheet_updates']:
            if u['id'] not in skip:
                v[u['row'] - 1] = u['values']
        v += p['sheet_appends']
        json.dump({'values': v}, open(state, 'w', encoding='utf-8'), ensure_ascii=False)
        print('saved', len(v) - 1, 'rows')


if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1].startswith('cache-'):
        cache_main(sys.argv[1], sys.argv[2:])
    else:
        main()
