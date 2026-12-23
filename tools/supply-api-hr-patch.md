# UWC Supply API: hook the สมัครงาน file in (15/12/2569)
Add file `Hr.js` = tools/supply-api-Hr.gs. Then in Code.js:
1. doPost, right after `var b = JSON.parse(...)` and BEFORE `var who = verify_(b.idToken);`:
   `if (b.action === 'hrJoin') return json_(hrJoin_(b));`   // public form, no LINE
   `if (b.action === 'hrApply') return json_(hrApply_(b));`   // public job application, no LINE (added later 15/12)
2. doPost, right after `var who = verify_(b.idToken);`:
   `if (/^hr/.test(String(b.action))) return json_(hr_(b, who));`
3. tabsOf_: in the object `t`, add `hr: hrOk_(sub)` and add
   `function hrOk_(sub){ try { return hrAllowed_(sub); } catch (e) { return false; } }`

# ใบรับรองพนักงาน (23/12/2569)
Add file `HrCert` = tools/supply-api-HrCert.gs (bank account + สบส./RN/PT certificates). In `Hr` `hr_()` add the one `hrCert` line before `var fn` (see tools/supply-api-Hr.gs). No Code.js change: actions start with `hr`.
