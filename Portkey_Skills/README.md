# Portkey_Skills

ระบบสกิล (คาถา + Talent) ของเซิร์ฟ ArcaneMP

- ต้องมี: sixski-admin v1.9.0+, Portkey_Bag v1.3.1+, sixski-dungeon (เลเวล), hmp-core (ตัวละคร)
- ข้อมูล: `data\Portkey_Skills\skills.json` (สกิลต่อตัวละคร), `config.json` (คาถาเริ่มต้น, ชื่อในโค้ดเกม)
- คำสั่งแชท: `/myskills`, `/skillcheck`, `/skillids`, `/skillbar` (สลับแถบคาถาใหม่ / แถบเดิมของเกม), `/skilltest` (หาชื่อปลดล็อกจริงในเกม v1.7.0)
- แถบคาถาใหม่: ui/skillbar.html · รูปไอคอน ui/img/spell_<key>.png (ไม่มีรูป = ตัวอักษรย่อบนพื้นสีหมวด)
- คำสั่ง console: `skills-check <player ID>`, `skills-talentids`
- เทส: `node Portkey_Skills/test/server.test.js`, `node Portkey_Skills/test/client.test.js`, `node Portkey_Skills/test/ui.test.js`

API ให้ resource อื่น: `Exports.get("Portkey_Skills", "api")` → `has(p, kind, key)`, `grant(p, kind, key)`, `revoke(p, kind, key)`, `spells()`, `talents()`, `scrollItem(kind, key)` (kind = "spell" หรือ "talent")

- 💾 บันทึกค่า / ↩️ คืนค่า (v1.4.0): เมนูแอดมิน › 📜 สกิล › 💾 บันทึกค่า · เฉพาะ Head_Admin · ไฟล์ data\Portkey_Skills\snapshot.json
