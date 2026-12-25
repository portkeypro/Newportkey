# Portkey_Status

สถานะเซิร์ฟในห้อง Discord ผ่าน Webhook (ไม่ต้องมีบอท): การ์ดออนไลน์ / กำลังรีสตาร์ท / ปิดอยู่ จำนวนผู้เล่น และปุ่มเข้าเซิร์ฟ

- ติดตั้ง: `update-all.bat` แล้ว `ensure Portkey_Status` · ออกเกมแล้วเข้าใหม่
- ตั้งค่า: เมนู Home › สถานะ Discord › ใส่ลิงก์ Webhook และไอพีเซิร์ฟ (ต้องมี sixski-admin 1.9.1+)
- เช็ก: พิมพ์ `/statuscheck` ในแชท (เฉพาะแอดมิน) · console: `pkstatus`
- ปุ่มเข้าเซิร์ฟเปิดหน้า `docs/join` ต้องเปิด GitHub Pages ของ repo นี้ (branch `main` โฟลเดอร์ `/docs`)
- รีเซิร์ฟอัตโนมัติ: เปิดเซิร์ฟด้วย `C:\Portkey\Newportkey\start-server.bat` แทนไฟล์เดิม แล้วเปิดหน้าต่างทิ้งไว้ · เปิดด้วยไฟล์อื่น = แจ้งเตือนอย่างเดียว
- ประวัติการเปิด/ปิด: `data/Portkey_Status/launcher.log`
- เซิร์ฟเด้งหรือปิดหน้าต่างทิ้ง: การ์ดเปลี่ยนเป็นแดงเองไม่ได้ ให้ดูช่อง "อัปเดตล่าสุด"
- ลิงก์ Webhook เก็บใน `data/Portkey_Status/` ห้ามส่งให้ใคร
