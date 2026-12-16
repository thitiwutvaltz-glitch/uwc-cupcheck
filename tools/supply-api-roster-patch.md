# 🗓️ ตารางเวร on the web (16/12/2569)
Backend = UWC Supply API, new file `Roster.js` = tools/supply-api-Roster.gs. Reads/writes the existing sheet
"ตารางเวรพยาบาล LIFF (U Well Care)" 19qxDa2K8VCp163fwa2BljBX2Y5RYvGFAir5vT5CJzZY (same format as the old PIN app
"ตารางเวรพยาบาล LIFF", which keeps working). Creates tabs Web_Users / Web_Log in that sheet on first use.

Code.js:
1. doPost, right after `var who = verify_(b.idToken);` (next to the hr line):
   `if (/^roster/.test(String(b.action))) return json_(roster_(b, who));`
2. tabsOf_: before it returns the object `t`, add `t.roster = rosterTab_(sub, t);`

Who: view = any LINE account approved in any system (tabs) · edit = ADMINS or approved row in roster sheet tab Web_Users.

Worker (test first, then live): 
- CONFIG.roster = `window.ROSTER_CONFIG = { LIFF_ID: '${SHARED_LIFF}', API_URL: '${SUPPLY_API}' }; ${common('roster')}`
- add 'roster' to TABS and to the tab regex `(med|physio|proc|supply|feed|hr|roster)`
