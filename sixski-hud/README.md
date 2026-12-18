# sixski-hud v2.2.0

HUD ของ HOGWHAT บนจอผู้เล่น + ระบบมานา

| ชิ้น | ค่ามาจาก |
|---|---|
| โลโก้ (มุมซ้ายล่าง กลางแผง) | บ้านจาก Portkey_Dormitory (ยังไม่มีบ้าน = โลโก้รวม) |
| HP (หลอดแก้วแดง) | เลือดของเกม |
| MP (หลอดแก้วน้ำเงิน) | มานาของ sixski-hud |
| FOOD / WATER (หลอดแก้วเล็ก) | rp-needs |
| EXP (หลอดยาวสีเทาใส) | sixski-dungeon |
| ป้าย ID + ชื่อ (เหนือหลอดเลือด) | sixski-admin |

## ติดตั้ง / อัปเดต
1. Merge PR แล้วบนเซิร์ฟ: `git checkout main` และ `git pull` แล้วดับเบิลคลิก `update-all.bat`
2. console: `restart sixski-hud` (ครั้งแรกที่ยังไม่เคยเปิด ใช้ `ensure sixski-hud`)
3. console ต้องขึ้น `[sixski-hud] v2.1.0 ready`
4. ในเกมพิมพ์ `/checkhud` ทุกบรรทัดควรขึ้น OK

## คำสั่งในแชท
- `/checkhud` เช็กว่าดึงค่าแต่ละอย่างได้ไหม (ตอบเป็นภาษาอังกฤษ เพราะแชทเกมไม่มีฟอนต์ไทย)
- `/hudedit` โหมดจัดวาง: ลากชิ้นไหนก็ได้ · แผงขวาปรับขนาดทั้งหมด (ย่อทั้งชุดเข้าหากัน ไม่เกิดช่องว่าง) / ย่อขยายชิ้นที่เลือก / ความยาวหลอด EXP · กด "เสร็จ" เพื่อบันทึก
- `/hudreset` คืนตำแหน่งเริ่มต้น
- ปุ่ม H ซ่อน/แสดง HUD

## แอดมิน (เมนู sixski-admin > มานา / HUD)
มานาเต็ม · ฟื้นต่อวินาที · ร่ายเวทใช้มานา (ค่ากลาง + ตั้งแยกรายเวท) · มานาหมดแล้วร่ายไม่ได้ + ร่ายได้อีกเมื่อฟื้นถึง · ตำแหน่ง HUD เริ่มต้น · ขนาด · แสดง ID · ซ่อน UI เกม

## สำหรับ resource อื่น
```js
const hud = Exports.get("sixski-hud", "api");
hud.getMana(player); hud.addMana(player, 20); hud.take(player, 10); hud.refill(player);
hud.getConfig(); hud.setConfig({ mana: { max: 150 } });
```

## ข้อมูล
`data\sixski-hud\` (config.json = ตั้งค่า, players.json = มานา + ตำแหน่ง HUD ของแต่ละตัวละคร)

หลอด EXP ของ sixski-dungeon เดิมยังขึ้นอยู่ ถ้าไม่อยากให้ซ้ำ ปิดได้ที่ตั้งค่าดันเจียน (หลอด EXP)
