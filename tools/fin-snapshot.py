#!/usr/bin/env python3
"""💰 การเงินทุกสาขา (หน้าแรก /app/#fin) · ตัวสร้างข้อมูลสรุป · 18/12/2569

งานตั้งเวลาของ Claude ดึงข้อมูลจาก apartmentery (อ่านอย่างเดียว) แล้วเก็บผลแต่ละเครื่องมือเป็นไฟล์ JSON ในโฟลเดอร์เดียว:
  rev_inv_<branchId>.json   get_revenue_report basis=invoiced  from=<ปี>-01 to=<ปี>-12 branchId
  rev_rec_<branchId>.json   get_revenue_report basis=received  from=<ปี>-01 to=<ปี>-12 branchId
  unpaid*.json              list_invoices status=unpaid  (dueFrom=<ปีก่อน>-01-01 dueTo=<ปี>-12-31 limit=200, ทุกหน้า)
  partial*.json             list_invoices status=partially_paid (ช่วงเดียวกัน, ทุกหน้า)
  units_<branchId>.json     list_units branchId
ไฟล์เป็นผลตรงจากเครื่องมือได้เลย (รับทั้งแบบ {"items":..} และแบบ [{"type":"text","text":"..."}])

  python3 -I tools/fin-snapshot.py /tmp/fin > /tmp/fin/snapshot.json

แล้วเขียนลงชีตเบิกของ แท็บ Web_การเงิน: A1 = "updatedAt", B1 = เวลา (yyyy-MM-dd HH:mm), A2 = "json", B2 = เนื้อ snapshot.json
Supply API (Finance.gs, action finGet) อ่าน B2 ให้หน้าเว็บ เฉพาะ ADMINS (Note)
"""
import glob, json, os, sys
from datetime import datetime, timedelta, timezone

BR = [("VC", "อนุสาวรีย์", 7422), ("SR", "ศรีนครินทร์", 6441), ("R3", "พระราม 3", 4095)]


def load(p):
    d = json.load(open(p, encoding="utf-8"))
    if isinstance(d, list) and d and isinstance(d[0], dict) and "text" in d[0]:
        d = json.loads(d[0]["text"])
    return d


def months(p):
    m = [0.0] * 12
    n = [0] * 12
    if not os.path.exists(p):
        return m, n
    for r in load(p).get("months", []):
        i = int(r["month"][5:7]) - 1
        m[i] = round(float(r["total"]), 2)
        n[i] = int(r.get("count") or 0)
    return m, n


def main(d):
    now = datetime.now(timezone(timedelta(hours=7)))
    key = {b[2]: b[0] for b in BR}
    out = {"v": 1, "at": now.strftime("%Y-%m-%d %H:%M"), "year": now.year, "br": [list(b) for b in BR],
           "inv": {}, "rec": {}, "invN": {}, "recN": {}, "bills": [], "units": {}}
    for k, _, bid in BR:
        out["inv"][k], out["invN"][k] = months(os.path.join(d, "rev_inv_%d.json" % bid))
        out["rec"][k], out["recN"][k] = months(os.path.join(d, "rev_rec_%d.json" % bid))
    seen = set()
    for p in sorted(glob.glob(os.path.join(d, "unpaid*.json")) + glob.glob(os.path.join(d, "partial*.json"))):
        for x in load(p).get("items", []):
            b = x["booking"]["branch"]["id"]
            if b not in key or x["id"] in seen or float(x["outstanding"]) <= 0:
                continue
            seen.add(x["id"])
            out["bills"].append([key[b], (x["booking"].get("unit") or {}).get("name", "").strip(),
                                 (x["booking"].get("customer") or {}).get("name", "").strip(),
                                 x["dueDate"], float(x["total"]), float(x["outstanding"]),
                                 "p" if x["status"] == "partially_paid" else "u", x.get("publicUrl", "")])
    out["bills"].sort(key=lambda r: r[3])
    for k, _, bid in BR:
        p = os.path.join(d, "units_%d.json" % bid)
        if not os.path.exists(p):
            continue
        it = [u for u in load(p).get("items", []) if not u["name"].upper().startswith("TMP")]
        vac = [[u["name"].strip(), (u.get("unitType") or {}).get("name", ""), float((u.get("unitType") or {}).get("monthlyRent") or 0)]
               for u in it if u["status"] != "occupied"]
        out["units"][k] = {"n": len(it), "occ": len(it) - len(vac), "vac": vac}
    # รายรับแยกบัญชี (tools/fin-acct.py → acct.json) ถ้ามี
    ap = os.path.join(d, "acct.json")
    if os.path.exists(ap):
        out["acct"] = json.load(open(ap))
    return out


if __name__ == "__main__":
    def tidy(o):
        if isinstance(o, float) and o.is_integer():
            return int(o)
        if isinstance(o, list):
            return [tidy(x) for x in o]
        if isinstance(o, dict):
            return {k: tidy(v) for k, v in o.items()}
        return o
    s = json.dumps(tidy(main(sys.argv[1] if len(sys.argv) > 1 else ".")), ensure_ascii=False, separators=(",", ":"))
    if len(s) > 45000:
        sys.exit("snapshot too big for one cell: %d chars" % len(s))
    print(s)
