# Portkey_Status

สถานะเซิร์ฟในห้อง Discord ผ่าน Webhook (ไม่ต้องมีบอท): การ์ดออนไลน์ / กำลังรีสตาร์ท / ปิดอยู่ จำนวนผู้เล่น และปุ่มเข้าเซิร์ฟ

- ติดตั้ง: `update-all.bat` แล้ว `ensure Portkey_Status` · ออกเกมแล้วเข้าใหม่
- ตั้งค่า: เมนู Home › สถานะ Discord › ใส่ลิงก์ Webhook และไอพีเซิร์ฟ (ต้องมี sixski-admin 1.9.1+)
- เช็ก: พิมพ์ `/statuscheck` ในแชท (เฉพาะแอดมิน) · console: `pkstatus`
- ปุ่มเข้าเซิร์ฟเปิดหน้า `docs/join` ต้องเปิด GitHub Pages ของ repo นี้ (branch `main` โฟลเดอร์ `/docs`)
- รีเซิร์ฟอัตโนมัติ: เปิดเซิร์ฟด้วย `C:\Portkey\Newportkey\start-server.bat` แทนไฟล์เดิม แล้วเปิดหน้าต่างทิ้งไว้ · เปิดด้วยไฟล์อื่น = แจ้งเตือนอย่างเดียว
- เว็บควบคุมเซิร์ฟ: เปิดเซิร์ฟด้วย `start-server.bat` แล้วดับเบิลคลิก `setup-web.bat` บนเครื่องเซิร์ฟ 1 ครั้ง · แอดมินพิมพ์ `/webcode` ในแชทเพื่อขอเลขเข้าเว็บ · ให้สิทธิ์ในหน้าสิทธิ์ยศ หัวข้อ "เว็บควบคุมเซิร์ฟ"
  - คนที่มีสิทธิ์ "พิมพ์คำสั่งในเว็บ" ทำได้ทุกอย่างที่หน้าจอเซิร์ฟทำได้ รวมทั้งปิดเซิร์ฟและตั้ง Head_Admin
  - รหัสผ่านที่คิดเอง: เข้าเว็บด้วยเลขจาก `/webcode` แล้วกด ตั้งรหัสผ่าน · เก็บแบบเข้ารหัสใน `data/Portkey_Status/web-logins.txt`
  - อัปเดตสคริปต์: ทำงานเหมือน `update-all.bat` · ถ้า `start-server` หรือระบบเว็บมีรุ่นใหม่ ต้องปิดแล้วเปิด `start-server.bat` เอง
  - ปิดเว็บ: ลบ `data/Portkey_Status/web.json` แล้วเปิด `start-server.bat` ใหม่ และพิมพ์ `tailscale funnel reset` ใน Command Prompt
  - Tailscale จะให้ล็อกอินใหม่ทุกประมาณ 6 เดือน ถ้าไม่กด Disable key expiry ที่ https://login.tailscale.com/admin/machines
- ประวัติการเปิด/ปิด: `data/Portkey_Status/launcher.log`
- เซิร์ฟเด้งหรือปิดหน้าต่างทิ้ง: การ์ดเปลี่ยนเป็นแดงเองไม่ได้ ให้ดูช่อง "อัปเดตล่าสุด"
- ลิงก์ Webhook เก็บใน `data/Portkey_Status/` ห้ามส่งให้ใคร
