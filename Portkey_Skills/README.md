# Portkey_Skills

ระบบสกิล (คาถา + Talent) ของเซิร์ฟ ArcaneMP

- ต้องมี: sixski-admin v1.9.0+, Portkey_Bag v1.3.1+, sixski-dungeon (เลเวล), hmp-core (ตัวละคร)
- ข้อมูล: `data\Portkey_Skills\skills.json` (สกิลต่อตัวละคร), `config.json` (คาถาเริ่มต้น, ชื่อในโค้ดเกม)
- คำสั่งแชท: `/myskills`, `/skillcheck`, `/skillids`, `/skillbar` (สลับแถบคาถาใหม่ / แถบเดิมของเกม), `/skilltest` (หาชื่อปลดล็อกจริงในเกม v1.7.0) · แอดมิน: `/lessoncheck` `/lessontest ชื่อคาถา` (เปิดให้คนอื่น: `/lessontest 2 protego` หรือชื่อในเกม) `/classtest` (ทดสอบคาบฝึก v1.18.0)
- แถบคาถาใหม่: ui/skillbar.html · รูปไอคอน ui/img/spell_<key>.png (ไม่มีรูป = ตัวอักษรย่อบนพื้นสีหมวด)
- คำสั่ง console: `skills-check <player ID>`, `skills-talentids`
- เทส: `node Portkey_Skills/test/server.test.js`, `node Portkey_Skills/test/client.test.js`, `node Portkey_Skills/test/ui.test.js`

API ให้ resource อื่น: `Exports.get("Portkey_Skills", "api")` → `has(p, kind, key)`, `grant(p, kind, key)`, `revoke(p, kind, key)`, `spells()`, `talents()`, `scrollItem(kind, key)` (kind = "spell" หรือ "talent")

- สมุดคาถา (v1.8.0): กด I · ui/spellbook.html · แอดมินพิมพ์ `/skillstudent` เพื่อดูแบบนักเรียน
- `healBonus(p)` โบนัสยาเพิ่มเลือด (%), `levelCap(p)` เลเวลตันตามชั้นปี (0 = ไม่จำกัด)

## ที่มาของรูปและเสียง
- ลายไอคอน `UI_T_*`: จากเกม Hogwarts Legacy (สิทธิ์เป็นของเจ้าของเกม)
- ปกสมุด `cover.webp` / `leather.jpg` และบางส่วนของ `spell_beast_brush`, `talent_fertiliser`, `talent_noxious`, `talent_enduring_curse`: จาก [denizwp/hogwarts-icons](https://github.com/denizwp/hogwarts-icons) · รูปแฟนเมดใช้ฟรีเฉพาะงานที่ไม่หารายได้และต้องใส่เครดิต (รูปปกไม่ได้ระบุสิทธิ์ไว้ชัด)
- เสียง `page-flip.mp3`, `paw-belt.mp3`: ชุดเดียวกับ sixski-pets
