# UWC Supply API: hook the สมัครงาน file in (15/12/2569)
Add file `Hr.js` = tools/supply-api-Hr.gs. Then in Code.js:
1. doPost, right after `var b = JSON.parse(...)` and BEFORE `var who = verify_(b.idToken);`:
   `if (b.action === 'hrJoin') return json_(hrJoin_(b));`   // public form, no LINE
2. doPost, right after `var who = verify_(b.idToken);`:
   `if (/^hr/.test(String(b.action))) return json_(hr_(b, who));`
3. tabsOf_: in the object `t`, add `hr: hrOk_(sub)` and add
   `function hrOk_(sub){ try { return hrAllowed_(sub); } catch (e) { return false; } }`
