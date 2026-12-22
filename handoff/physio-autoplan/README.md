# Physio auto-plan handoff (22/12/2569)

Work stopped on Note's request and handed to another Claude. Not deployed anywhere.

- `roster/index.html` and `tools/supply-api-Roster.gs` in this branch already have the patch applied (same as `auto-plan-unpushed.diff`, applied cleanly on test-unified bb40ad8).
- Page: button "🪄 จัดเดือนหน้า" (editors) → `rosterPtPlan` → summary view → "👀 ดูร่างในตาราง" shows the draft in day/week/month views (read-only, ✳️ = moved). "✅ ยืนยันลงตาราง" calls `rosterPtPlanApply`, which only returns a message while `PT_PLAN_APPLY = false`.
- Backend: `ptPlan_` (12 per billing round from กายภาพ_รอบบิล, Saturday rotation, group 10.30–11.30, keep physio/time, Extra by previous month capped by course minutes), `ptCourseApt_`/`ptCourseEnd_` merge tab `กายภาพ_คอร์ส_apt` into `ptCourse_`.
- Sheet tab `กายภาพ_คอร์ส_apt` (roster sheet) holds 45 bill lines pulled read-only from apartmentery (1 Oct–22 Dec, 3 branches). Minutes: 10,000 บาท = 720, 900 บาท = 60.
- `run.js` = node test of ptPlan_ with local data paths (container-only); `t15.js` = jsdom UI test.
- Not done: apply/write, daily apartmentery routine, Supply API version/deploy, test-site push.
