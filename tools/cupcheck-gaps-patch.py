#!/usr/bin/env python3
"""Apply the AppSheet-gaps hooks to a clasp clone of "UWC CupCheck API" (15/12/2569).
Usage: python3 -I cupcheck-gaps-patch.py <clone dir>   (copy cupcheck-AppSheetGaps.gs in as AppSheetGaps.js first)
Each replacement must match exactly once; nothing is written if any check fails."""
import sys, os
d = sys.argv[1]
def ext(name):
    for e in ('.js', '.gs'):
        p = os.path.join(d, name + e)
        if os.path.exists(p): return p
    raise SystemExit('missing ' + name)
P = [
  ('AdminSettings', "settings:[asSetList_, asSetSave_]}",
   "settings:[asSetList_, asSetSave_], staff:[gsStaffList_, gsStaffSave_]}"),
  ('AdminSettings', "  var t = String(req.table || ''), op = String(req.op || 'list');",
   "  if (req.rk !== undefined) req.key = String(req.rk || ''); // หน้าเว็บส่งรหัสแถวเป็น rk (key = รหัสลิงก์แอป)\n  var t = String(req.table || ''), op = String(req.op || 'list');"),
  ('NurseForms', "intakeSave:nfIntakeSave_, consentSave:nfConsentSave_}",
   "intakeSave:nfIntakeSave_, consentSave:nfConsentSave_, feedSet:gsFeedSet_, priv:gsPriv_, privSave:gsPrivSave_, privImg:gsPrivImg_}"),
  ('NurseForms', "return {ok:true, id:r.ResidentID, name:r.Name, room:String(r.Room||''), status:st,",
   "return {ok:true, id:r.ResidentID, name:r.Name, room:String(r.Room||''), feed:gsFeed_(r), admin:u.StaffID === 'ADMIN', status:st,"),
]
out = {}
for name, a, b in P:
    p = ext(name); s = out.get(p) or open(p, encoding='utf-8').read()
    if b in s: print('already', name); out[p] = s; continue
    n = s.count(a)
    if n != 1: raise SystemExit('%s: expected 1 match, got %d: %s' % (name, n, a))
    out[p] = s.replace(a, b)
if not os.path.exists(os.path.join(d, 'AppSheetGaps.js')) and not os.path.exists(os.path.join(d, 'AppSheetGaps.gs')):
    raise SystemExit('copy AppSheetGaps first')
for p, s in out.items(): open(p, 'w', encoding='utf-8').write(s)
print('patched', len(out), 'files')
