# Portkey_Chat v1.3.0

💬 แชทของ Portkey ใช้แทน Portkey_THChat

## ติดตั้ง
1. Merge PR แล้วดับเบิลคลิก `C:\Portkey\Newportkey\update-all.bat`
2. console: `stop Portkey_THChat` แล้วย้ายโฟลเดอร์ `C:\Portkey\resources\Portkey_THChat` ออกไปที่อื่น (ไม่งั้นเปิดเซิร์ฟครั้งหน้าจะกลับมา)
3. console: `ensure Portkey_Chat` · `restart Portkey_Skills` · `restart Portkey_Letter` · `restart Portkey_studenid`
4. ออกเกมแล้วเข้าใหม่ · พิมพ์ `/chatcheck`

## ใช้งาน
- **T** เปิด · **Enter** ส่ง · **Esc** ปิด
- ปุ่ม พูด /me /do /ooc และระยะ 3 ปุ่ม · จำค่าล่าสุดไว้กับตัวละคร
- พูด = ขึ้นชื่อตัวละคร · OOC = ชื่อในเกม · ME / DO ไม่มีชื่อ
- กำลังพิมพ์ = จุดขาว 3 จุดบนหัว (คำสั่งอื่นไม่ขึ้น)
- คำสั่ง `/` อื่นใช้ได้ตามเดิม คนอื่นไม่เห็น

## แอดมิน (เมนู Home › แชท) ต้องมีสิทธิ์ "ตั้งค่าแชท"
ระยะ 3 ปุ่ม · เวลาที่อยู่บนหัว · ความสูงจากหัว (ติดลบ = ต่ำลง) · ขนาดตัวหนังสือบนหัว · ตำแหน่งกล่องแชท (ห่างจากขอบซ้าย / ขอบบน)

## สำหรับ resource อื่น
```js
Exports.get("Portkey_Chat", "api").speak(player, "me", "หยิบไม้กายสิทธิ์", 1);   // เซิร์ฟ · ระยะ 0 ใกล้ 1 กลาง 2 ไกล
Events.on("portkey:chatOpen", (open) => {});   // ฝั่งผู้เล่น: ช่องพิมพ์เปิด/ปิด
```

## ข้อมูล
`data\Portkey_Chat\` (config.json = ค่าที่แอดมินตั้ง, players.json = โหมด/ระยะของแต่ละตัวละคร)
