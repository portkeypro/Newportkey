# sixski-dance v1.0.0 — 💃 ห้องเต้นตามจังหวะ

## ใช้งาน
- ผู้เล่นพิมพ์ `/dance` → สร้างห้อง → ชวนคนใกล้ ๆ → หัวห้องเลือกเพลง → ▶ เริ่มเต้น
- แต่ละรอบ: นับ 1 2 3 4 · 1 2 3 4 · กดลูกศรตามลำดับให้ครบ แล้วกด Space ตรง "4" ตัวที่สอง
- กด `U` ดูอันดับคะแนนสะสมทั้งเซิร์ฟ · `Esc` สองครั้งระหว่างเพลง = ออกจากห้อง
- `/checkdance` ตรวจสถานะ (ภาษาอังกฤษ)

## ติดตั้ง
- ต้องมี sixski-admin (หน้าแอดมินอยู่ที่ ADMIN › กิจกรรม › ห้องเต้น)
- `ensure sixski-dance` · console ต้องขึ้น `[sixski-dance] v1.0.0 ready · 1 songs · 10 moves · room max 8`
- ข้อมูลอยู่ที่ `data\sixski-dance\` (settings.json · scores.json) ไม่อยู่ใน git

## เพิ่มเพลง
1. ใส่ไฟล์ .mp3 ใน `sixski-dance\ui\songs\` ของ repo แล้ว commit (update-all ลบไฟล์ที่ไม่ได้อยู่ใน repo ทิ้ง)
2. update + restart sixski-dance
3. ADMIN › ห้องเต้น › 🎵 เพลง › ไฟล์ใหม่ › + เพิ่ม แล้วตั้ง BPM / บีตแรก / รอบแรกเริ่ม / ท่อนจบเริ่ม / เพลงจบ
   - หนึ่งรอบ = 8 จังหวะ (4 วิ ที่ 120 BPM) · กด Space ที่จังหวะที่ 8
   - ▶ รอบแรก / ▶ ก่อนท่อนจบ ช่วยฟังว่าตั้งเวลาตรงไหม

## เทส
`node sixski-dance/test/server.test.js` · `client.test.js` · `ui.test.js` · `admin.test.js`
