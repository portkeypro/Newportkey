# Portkey_Book – สมุดเวทมนตร์

- เปิดสมุด: คลิกขวาที่ "สมุดเวทมนตร์" ในกระเป๋า › 📖 เปิด หรือพิมพ์ `/book`
- ตรวจ: `/checkbook`
- คาบดวลเวท: ADMIN › การเรียน (อาจารย์) › มอบภารกิจ "ดวลเวท" (วิชาป้องกันตัวจากศาสตร์มืด) › เปิดคาบดวล · แอดมินทดสอบ `/dueltable` `/pairtest` `/dueltest ชื่อในเกมหรือเลขบนหัว` `/linktest ชื่อ`
- คาบฝึกวาดคาถา: ADMIN › การเรียน (อาจารย์) › มอบภารกิจ "ฝึกวาดคาถา / Talent" › เริ่มฝึก (ต้องมี Portkey_Skills 1.19.0+)
- ตั้งค่า (ADMIN): 📜 ภารกิจ · 🎓 หน้าอาจารย์ · 📖 ตั้งค่าสมุด
  - ให้สิทธิ์อาจารย์: ADMIN › ยศ › ติ๊ก "Portkey_Book.teacher" แล้วผูกวิชาที่ ตั้งค่าสมุด › อาจารย์ประจำวิชา
- ข้อมูลอยู่ที่ `data/Portkey_Book/` (ไม่อยู่ใน git)

## สำหรับระบบอื่น
```js
const book = Exports.get("Portkey_Book", "api");
book.event(player, "fish", { id: "fish_trout", n: 1 });   // ส่งสัญญาณให้ภารกิจนับ
book.registerCondition("myType", { n: "ชื่อภาษาไทย", tgt: "item", unit: "ชิ้น", src: "MyRes" });
book.setSource("school", { subjects, subjectsOf, yearOf, wandOf });
book.finishedOf(player); book.progressOf(player);
```
