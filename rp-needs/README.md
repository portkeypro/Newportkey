# rp-needs v1.0.0 — ระบบ อาหาร · น้ำ · พลังงาน สำหรับ ArcaneMP

ระบบความสมจริง (RP) ที่มี HUD เป็นไอคอน 3 อัน ไอคอนจะค่อย ๆ หมดสีตามค่าที่ลดลง

## โครงสร้าง

```
rp-needs/
├── package.json          manifest ของ resource (ชื่อโฟลเดอร์ต้องตรงกับ "name")
├── config.json           ตั้งค่าทั้งหมด: อัตราลด, เกณฑ์เตือน, ของกิน, แอดมิน
├── server/
│   ├── main.js           จุดเริ่ม
│   ├── needs-server.js   ระบบหลัก: วนลดค่า, เตือน, หมดสติ, คำสั่ง, บันทึก
│   ├── needs-core.js     สูตรคำนวณล้วน ๆ
│   ├── storage.js        บันทึกลงไฟล์ JSON
│   └── bridge.js         ★ จุดเดียวที่เรียก API เซิร์ฟเวอร์ของ ArcaneMP
├── client/main.js        ★ สร้าง HUD, รับค่าจากเซิร์ฟเวอร์, ปุ่ม H
├── ui/hud.html           หน้าตา HUD (เปิดดูในเบราว์เซอร์ด้วย hud.html?demo)
├── test/needs.test.js    ทดสอบ: node --test test/needs.test.js
├── CHANGELOG.md
└── README.md
```

## ติดตั้ง

1. คัดลอกโฟลเดอร์ `rp-needs` ไปไว้ใน `resources/` ของเซิร์ฟเวอร์ (ระดับเดียวกับ resource อื่น)
2. ใส่ชื่อหรือ accountId ของแอดมินใน `config.json` → `"admins"`
3. รีสตาร์ตเซิร์ฟเวอร์ แล้วดูใน log ว่ามีบรรทัด `[rp-needs] v1.0.0 พร้อมทำงาน`

## ⚠️ ต้องตรวจก่อนใช้จริง

ส่วนที่ยืนยันจากเอกสารแล้ว: รูปแบบ manifest (`mafiahub`), อีเวนต์ `playerConnect` และ `player.sendChat`
ส่วนที่ยังยืนยันไม่ได้ (ตอนเขียนโค้ดเปิดเอกสาร API เต็มไม่ได้) มีป้าย **[ต้องตรวจ]** กำกับไว้
และรวมอยู่ใน 2 ไฟล์เท่านั้น:

- `server/bridge.js` → อีเวนต์ตอนออก, คำสั่งแชท, ส่งอีเวนต์ไป client, accountId, ปรับความเร็วเดิน, ย้ายตำแหน่ง
- `client/main.js` (ก้อน CLIENT BRIDGE) → สร้าง WebView, ส่งข้อมูลเข้าหน้า HUD, รับอีเวนต์จากเซิร์ฟเวอร์, ปุ่มกด

ให้เปิดไฟล์ `hogwartsmp-server.d.ts` / `hogwartsmp-client.d.ts` ของเวอร์ชันเซิร์ฟเวอร์คุณ
แล้วแก้ชื่อฟังก์ชันให้ตรง ระบบส่วนที่เหลือไม่ต้องแตะ ถ้า API ไหนไม่มี โค้ดจะเตือนใน log แทนการแครช

## คำสั่ง

| คำสั่ง | ใช้ทำอะไร |
|---|---|
| `/needs` | ดูค่าปัจจุบัน |
| `/eat <ของ>` `/drink <ของ>` | กินหรือดื่ม เช่น `/drink butterbeer` |
| `/rest` | นั่งพัก / ลุก (พลังงานฟื้น 8 ต่อนาที) |
| `/setneeds <ชื่อ> <อาหาร> <น้ำ> <พลังงาน>` | แอดมินตั้งค่าให้ผู้เล่น |
| ปุ่ม `H` | ซ่อนหรือแสดง HUD |

ของในค่าเริ่มต้น: `pumpkin_pie`, `chocolate_frog`, `bertie_beans`, `water`, `pumpkin_juice`, `butterbeer`, `pepperup_potion`

## ค่าที่ปรับได้ใน config.json

- `decayPerMinute` — อัตราลดต่อนาที (ค่าเริ่มต้น: อาหาร 1, น้ำ 1.4, พลังงาน 0.6 → น้ำหมดใน ~70 นาที)
- `warnAt` / `critAt` — เกณฑ์สีเหลือง / แดง (30 / 10)
- `faint.infirmary` — พิกัดห้องพยาบาล เช่น `{ "x": 0, "y": 0, "z": 0 }` (ถ้าเป็น `null` จะไม่ย้ายตำแหน่ง)
- `pauseWhileOffline` — `true` = หยุดลดค่าระหว่างออฟไลน์
- `freeConsume` — `true` = กินฟรีด้วยคำสั่ง (ปิดเมื่อมีระบบร้านค้าแล้ว)

## ให้ resource อื่นเรียกใช้

```js
rpNeeds.get(player)                    // { food, water, energy }
rpNeeds.add(player, 'food', 20)        // เช่น ห้องโถงใหญ่แจกอาหาร
rpNeeds.consume(player, 'butterbeer')  // เช่น หลังซื้อจากร้าน
rpNeeds.setResting(player, true)       // เช่น ตอนนอนในหอพัก
```

ตั้งแต่ v1.2.0 เรียกผ่าน `Exports.get("rp-needs", "api")` ได้ด้วย (มี `refill`, และ v1.3.0 มี `getConfig` / `setConfig`)
ตั้งค่าในเกมได้จากเมนู ADMIN หน้า "สถานะตัวละคร" — ค่าที่แก้บันทึกที่ `data/rp-needs/settings.json` (v1.7.0) ไม่โดนอัปเดตทับ และใช้ทับค่าใน `config.json` ตอนเริ่ม resource

## การจัดเวอร์ชัน

เลขเวอร์ชันอยู่ใน `package.json`, `config.json` และหัวทุกไฟล์ ทุกครั้งที่แก้จะเพิ่มเลข
(v1.0.0 → v1.1.0 …) และจดสิ่งที่เปลี่ยนไว้ใน `CHANGELOG.md`
