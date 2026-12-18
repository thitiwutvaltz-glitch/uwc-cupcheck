# ซิงก์ร่างบิล เว็บ ↔ หน้าเดิม (18 ธ.ค. 2569)

หน้าเว็บ uwellcareplus.com/app/#bill (🧾 ร่างบิล) เก็บร่างในชีตเบิกของ `1XdgallcOA_lAlMei3UJ_DOza8yjYMmwI2hbs-WIIFg4` แท็บ `Web_ร่างบิล`
งานบิลเดิม (ร่าง 07:44, ออกบิล 06:00/16:30, ส่งบิล 08:45 ในโปรเจกต์ Accounting) ยังใช้ db `drafts` ของหน้าเดิม
claude.ai/artifact/RqgKDBEq2obC45iLrVY3xF (slug `c92741c3-9ee9-44f1-8581-070ae7551644`) ไม่ต้องแก้งานเหล่านั้น
งานซิงก์รายชั่วโมงทำให้สองที่ตรงกัน: คนอนุมัติ/แก้ในเว็บ → เขียนลงหน้าเดิม · งานอัตโนมัติร่างใหม่/ออกบิลแล้ว → เขียนลงเว็บ

## ขั้นตอนรอบซิงก์ (ทำตามนี้ทุกครั้ง)
1. `rm -rf /tmp/bs && mkdir /tmp/bs && cp /mnt/project-files/billdraft-sync/bill-sync.py /tmp/bs/`
2. `mcp__claude-artifacts__db_list` slug `c92741c3-9ee9-44f1-8581-070ae7551644` collection `drafts` limit 1000 as_file true → `cp <ไฟล์ที่ได้> /tmp/bs/drafts.jsonl` (ห้ามพิมพ์ข้อมูลเอง)
3. อ่านเฉพาะ `'Web_ร่างบิล'!A1:A400` และ `'Web_ร่างบิล'!J1:J400` (เล็ก) เขียนผลลงไฟล์ `/tmp/bs/a.json` `/tmp/bs/j.json` ตามตัวอักษร แล้ว
   `python3 -I /tmp/bs/bill-sync.py cache-build /mnt/project-files/billdraft-sync/state.json /tmp/bs/a.json /tmp/bs/j.json /tmp/bs/sheet.json`
   มันพิมพ์เลขแถวที่ต้องอ่านเต็ม (คนแก้ในเว็บ) ถ้า NONE ข้ามไปข้อ 4 ไม่งั้นทุกแถว r: get_values `'Web_ร่างบิล'!A{r}:K{r}` → `/tmp/bs/r.json`
   แล้ว `python3 -I /tmp/bs/bill-sync.py cache-fill /tmp/bs/sheet.json r /tmp/bs/r.json`
   (ถ้า state.json หายหรือแปลก ให้อ่าน A1:K400 ทั้งหมดเป็น sheet.json แทน)
4. `python3 -I /tmp/bs/bill-sync.py /tmp/bs/drafts.jsonl /tmp/bs/sheet.json /tmp/bs/out` → `/tmp/bs/out/plan.json`
   ถ้าสคริปต์หยุดด้วย error ห้ามเขียนอะไร แจ้ง Note
5. `art_writes`: db_write slug เดิม ops `{op:"merge", path, ifVersion, data}` ทีละไม่เกิน 20 op ถ้าถูกปฏิเสธ (version เปลี่ยน)
   ให้ส่งที่เหลือทีละ op และจด id ที่ไม่ผ่าน (ห้ามแก้ ifVersion เอง รอบหน้าจะคำนวณใหม่)
6. อ่าน `'Web_ร่างบิล'!J1:J400` ใหม่ แล้วสำหรับแต่ละ `sheet_updates`: ถ้า J{row} = expectVer และ (ไม่มี needsArt หรือ id นั้นเขียนหน้าเดิมผ่าน)
   → `update_values` `'Web_ร่างบิล'!A{row}:K{row}` = values ตามไฟล์ (ใช้ python พิมพ์ทีละแถวด้วย json.dumps แล้วคัดลอกทั้งก้อน) ไม่ตรง = ข้าม
7. `sheet_appends` (ถ้ามี): `update_values` `'Web_ร่างบิล'!A{first_free_row}:K{...}` ทั้งชุด
7b. `python3 -I /tmp/bs/bill-sync.py cache-save /tmp/bs/sheet.json /tmp/bs/out/plan.json /mnt/project-files/billdraft-sync/state.json --skip <id ที่ข้ามในข้อ 6 คั่นด้วย ,>`
8. สรุป: ถ้า conflicts ไม่ว่าง, มีใบที่ `compare` ยอดไม่ตรง (same=false), หรือเขียนไม่ผ่าน → โพสต์สั้นๆ เป็นภาษาไทยให้ Note
   นอกนั้นจบเงียบ (no_reply_needed)

ห้ามแตะ apartmentery ห้ามแก้แถวที่ไม่ได้อยู่ใน plan ห้ามลบแถว
