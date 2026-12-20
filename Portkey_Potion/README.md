# Portkey_Potion v1.1.0

🧪 ปรุงยาแบบเกม Hogwarts Legacy: โต๊ะปรุงยาของเกม สูตรและวัตถุดิบเหมือนเกม วัตถุดิบและยาอยู่ในกระเป๋า Portkey_Bag ผูกกับตัวละคร

## ติดตั้ง
1. รัน `update-all.bat` แล้วพิมพ์ `ensure Portkey_Potion` (ต้องมี Portkey_Bag และ sixski-admin เปิดอยู่)
2. console ต้องขึ้น `[Portkey_Potion] v1.0.0 ready`
3. ให้สิทธิ์: ADMIN › 👑 จัดการยศ › หัวข้อ "ปรุงยา" › potionAdmin (Head ใช้ได้อยู่แล้ว)

## หน้า 🧪 ปรุงยา ในเมนู ADMIN
- 🧪 โต๊ะ: ＋ วางโต๊ะตรงหน้า · ✎ ชื่อ · 📌 ย้ายมาตรงที่ยืน · 📍 วาร์ป · 🗑 ลบ · 🪵 แบบโต๊ะ (ธรรมดา / ของเกม)
- 🍯 โต๊ะ+หม้อ (v1.3.0): เลือกแบบโต๊ะ (ธรรมดา 3 · ห้องต้องประสงค์ 12 · ของเกม) · เลือกหม้อ (ทองแดง ทองเหลือง ทอง แพลทินัม ห้องเรียน ร้าน Hogsmeade ร้านขายหม้อ A–M ค่ายโจร) · 🔍 ค้นโมเดลอื่นจากไฟล์เกม · เปิดปิดชั้นวาง/ท่อ/ผิวน้ำ · ขยับถ้าลอยหรือจม
- 🫧 เอฟเฟค (v1.2.0): น้ำเดือดในหม้อ + ตอนใส่วัตถุดิบ — ค้นเอฟเฟคของเกม ▶ ลองตรงหม้อ แล้วกด "น้ำเดือด" หรือ "ตอนใส่" · ขยับความสูง ขนาด เล่นซ้ำ
- 🧍 ท่าทาง: เข้าโต๊ะ · คนหม้อ · ใส่วัตถุดิบ · ออก · ดื่ม — ค้นท่าจากไฟล์เกม ▶ ลอง แล้วกด "ใช้"

## วางโต๊ะปรุงยา (แอดมิน)
- ยืนตรงที่อยากวาง หันหน้าไปทางที่อยากให้โต๊ะอยู่ พิมพ์ `/potionstation ชื่อโต๊ะ` → โต๊ะขึ้นตรงหน้า 1.2 เมตร
- `/potionstationdel` ลบโต๊ะที่ใกล้ที่สุด (ในระยะ 10 เมตร) · `/potionstations` ดูรายการ
- `/potionmodel table` โต๊ะธรรมดา + หม้อ (ค่าเริ่มต้น) · `/potionmodel game` โต๊ะปรุงยาของเกม (หน้าปรุงยาของเกมเด้งขึ้นด้วย)
- `/potioncauldron copper|brass|gold|none` เปลี่ยนหม้อ · `/potionpart cauldron z 5` ขยับหม้อ · `/potionpart rack on` เปิดชั้นวาง

## ผู้เล่น
- เดินไปที่โต๊ะ ขึ้นป้าย "F ปรุงยา" กด F เปิดหน้าปรุงยา
- เลือกสูตร กด "ปรุง" → หักวัตถุดิบ ตัวละครใส่วัตถุดิบลงหม้อ แล้วรอเวลา (ปรุงพร้อมกันได้ 2 หม้อ)
- ปรุงเสร็จขึ้นข้อความบอก กลับไปโต๊ะไหนก็ได้ กด F › "เก็บยา"
- ยาในกระเป๋า (F5) คลิกขวา › ดื่ม = ฮีล / มานา / พลังงาน

## สูตร (ตามเกม)
| ยา | วัตถุดิบ | เวลา | ดื่มแล้ว |
|---|---|---|---|
| Wiggenweld | Horklump Juice + Dittany Leaves | 1 นาที | เลือด +400 |
| Edurus | Ashwinder Eggs + Mongrel Fur | 1:30 | เลือด +150 พลังงาน +10 |
| Maxima | Leech Juice + Spider Fang | 2 นาที | พลังงาน +30 |
| Focus | Lacewing Flies + Fluxweed Stem + Dugbog Tongue | 2:30 | มานา +60 |
| Invisibility | Leaping Toadstool Caps + Knotgrass Sprig + Troll Bogeys | 3 นาที | พลังงาน +20 |
| Thunderbrew | Leech Juice + Shrivelfig Fruit + Stench of the Dead | 3 นาที | มานา +30 พลังงาน +20 |
| Felix Felicis | Lacewing Flies + Fluxweed Stem | 5 นาที | เลือด +200 มานา +40 พลังงาน +40 |

Horklump Juice, Lacewing Flies, Leech Juice ใช้ชิ้นเดียวกับเหยื่อตกปลา (ซื้อที่ร้านเหยื่อได้)
วัตถุดิบอื่นอยู่หมวด 🌿 วัตถุดิบปรุงยา ตั้งให้ขายในร้าน (Portkey_Shop) หรือเป็นผลผลิตฟาร์มได้

## คำสั่งแชท
- `/potioncheck` เช็กระบบ (กระเป๋า โต๊ะ ยาที่กำลังปรุง)
- แอดมิน: `/potionkit [จำนวน]` รับวัตถุดิบทุกอย่างไว้ลอง · `/potiondone` ยาที่ตัวเองปรุงอยู่เสร็จทันที
- แอดมิน: `/potionfx` ลองเอฟเฟคทีละตัวตรงหม้อ · `/potionfx find <คำ>` · `/potionfx use <เลข>` (น้ำเดือด) · `/potionfx burst <เลข>` (ตอนใส่) · `/potionfx off [burst]`

## รูป (v1.4.0)
รูปยา/วัตถุดิบ/หม้อจากชุด Hogwarts Icons อยู่ที่ `ui/img` · เปิด resource แล้วคัดลอกไป `Portkey_Bag/ui/img/items/pkpot_*` และตั้งให้ไอเท็มที่ยังไม่มีรูป · เปลี่ยนรูปได้ในเมนูกระเป๋าตามปกติ

## ข้อมูล
`data\Portkey_Potion\config.json` (โต๊ะ สูตร วัตถุดิบ เวลา ผลตอนดื่ม แก้แล้ว restart Portkey_Potion) · `players.json` (ยาที่กำลังปรุงของแต่ละตัวละคร)

## เทส
`node Portkey_Potion/test/server.test.js` · `node Portkey_Potion/test/client.test.js`
