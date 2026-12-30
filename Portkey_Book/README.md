# Portkey_Book – สมุดเวทมนตร์

- เปิดสมุด: คลิกขวาที่ "สมุดเวทมนตร์" ในกระเป๋า › 📖 เปิด หรือพิมพ์ `/book`
- ตรวจ: `/checkbook`
- ชุดภารกิจสำเร็จรูป (แอดมิน): `/questsetup` ใส่ 75 ข้อ · ยืนที่จุดจริงแล้วพิมพ์ `/questplace library` (ครบ 9 จุด) · `/questcheck` ดูว่ายังขาดอะไร
- คาบดวลเวท: ADMIN › การเรียน (อาจารย์) › มอบภารกิจ "ดวลเวท" (วิชาป้องกันตัวจากศาสตร์มืด) › เปิดคาบดวล · แอดมินทดสอบ `/dueltable` `/pairtest` `/dueltest ชื่อในเกมหรือเลขบนหัว` `/linktest ชื่อ`
- คาบฝึกวาดคาถา: ADMIN › การเรียน (อาจารย์) › มอบภารกิจ "ฝึกวาดคาถา / Talent" › เริ่มฝึก (ต้องมี Portkey_Skills 1.19.0+)
- ตั้งค่า (ADMIN): 📜 ภารกิจ · 🎓 หน้าอาจารย์ · 📖 ตั้งค่าสมุด
  - ให้สิทธิ์อาจารย์: ADMIN › ยศ › ติ๊ก "Portkey_Book.teacher" แล้วผูกวิชาที่ ตั้งค่าสมุด › อาจารย์ประจำวิชา
- ข้อมูลอยู่ที่ `data/Portkey_Book/` (ไม่อยู่ใน git)

## ภารกิจบนจอและภารกิจกลุ่ม (v3.0.0)
- ปักได้ 5 ข้อต่อตัวละคร · J หุบ/กาง · ย้ายที่จากปุ่ม "จัดตำแหน่งบนจอ" ในสมุด
- ภารกิจกลุ่มใช้ปาร์ตี้ของ sixski-party (1.1.0+) · ประกาศนักเรียนดีเด่นใช้ Portkey_Board (1.2.0+) ไม่มีสองตัวนี้ สมุดส่วนอื่นยังใช้ได้

## สำหรับระบบอื่น
```js
const book = Exports.get("Portkey_Book", "api");
book.event(player, "fish", { id: "fish_trout", n: 1 });   // ส่งสัญญาณให้ภารกิจนับ
book.registerCondition("myType", { n: "ชื่อภาษาไทย", tgt: "item", unit: "ชิ้น", src: "MyRes" });
book.setSource("school", { subjects, subjectsOf, yearOf, wandOf });
book.finishedOf(player); book.progressOf(player);
```
