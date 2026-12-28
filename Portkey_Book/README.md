# Portkey_Book – สมุดเวทมนตร์

- เปิดสมุด: คลิกขวาที่ "สมุดเวทมนตร์" ในกระเป๋า › 📖 เปิด หรือพิมพ์ `/book`
- ตรวจ: `/checkbook`
- คาบดวลเวท: หน้า "ห้องเรียน" › วิชาป้องกันตัวจากศาสตร์มืด › ดวลเวท · แอดมินทดสอบ `/dueltable` `/dueltest ชื่อ` `/linktest ชื่อ`
- คาบฝึกคาถา: อาจารย์เปิดสมุด › ที่คั่น "ห้องเรียน" (ต้องมี Portkey_Skills 1.18.0+)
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
