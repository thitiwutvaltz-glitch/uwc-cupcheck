# CupCheck Code.gs: remember an APPROVED LINE user's row for 120 s (CacheService), so one page open
# doesn't read the whole Cup_LineUsers sheet 4-5 times. Only approved rows are kept: new/pending users
# are read fresh every time, so an approval in the sheet applies at once. A revoke in the sheet
# applies within 2 minutes. register_ clears the cache entry. Backward compatible: same inputs/outputs.
import sys
p = sys.argv[1]; s = open(p, encoding='utf-8').read()
old = """function userRow_(sub){
  usersSheet_(); var t = table_(USERS_SHEET);
  for (var i=0;i<t.rows.length;i++) if (t.rows[i].LineUserId === sub) return t.rows[i];
  return null;
}"""
new = """function userRow_(sub){
  var uc = CacheService.getScriptCache(), uk = 'u:' + sub, hit = sub ? uc.get(uk) : null;
  if (hit) { try{ return JSON.parse(hit); }catch(e){} }
  usersSheet_(); var t = table_(USERS_SHEET);
  for (var i=0;i<t.rows.length;i++) if (t.rows[i].LineUserId === sub){
    var r = t.rows[i];
    if (r.Status === 'approved') { try{ uc.put(uk, JSON.stringify(r), 120); }catch(e){} }
    return r;
  }
  return null;
}
function userBust_(sub){ try{ CacheService.getScriptCache().remove('u:' + sub); }catch(e){} }"""
assert s.count(old) == 1, 'userRow_ not found as expected'
s = s.replace(old, new)
old2 = "    var sh = usersSheet_(); var u = userRow_(who.sub);"
new2 = "    userBust_(who.sub); var sh = usersSheet_(); var u = userRow_(who.sub);"
assert s.count(old2) == 1, 'register_ line not found'
s = s.replace(old2, new2)
open(p, 'w', encoding='utf-8').write(s); print('patched')
