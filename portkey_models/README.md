# portkey_models — ไฟล์โมเดลของเซิร์ฟ

วางไฟล์โมเดลใน `paks` (.pak .ucas .utoc ชื่อเดียวกัน ครบ 3 ไฟล์) ผู้เล่นได้รับเองตอนเข้าเซิร์ฟ
- ชื่อ resource ต้องเป็นตัวพิมพ์เล็กทั้งหมด (a-z 0-9 _ -) ไม่งั้นเซิร์ฟข้ามโมเดล
- อย่าแพ็กวัสดุ (Material `M_`) ที่สร้างเอง เกมเด้ง · ใช้วัสดุของเกมแล้วเปลี่ยนรูปจากโค้ด หรือวัสดุลูก (`MI_`) ที่ชี้ไปหาวัสดุของเกมและไม่มี shader ของตัวเอง (ต้องเติม 0 อีก 20 ไบต์ท้ายข้อมูล เกมนี้อ่านเพิ่ม)
- โมเดลที่มีกระดูก (SkeletalMesh) ที่แพ็กจาก Unreal ปกติ ต้องเติมค่า 4 ไบต์หลัง bCastShadow ของทุก section ก่อน ไม่งั้นเกมเด้ง
- ท่าทาง (AnimSequence) ห้ามใช้ `/Engine/Animation/DefaultAnim*CompressionSettings` เกมไม่มี ต้องใส่ไฟล์ตั้งค่าของเราเองในชุด
- ไฟล์ละไม่เกิน 100 MB (GitHub)

มีอยู่: `portkeygnome` โนม `/Game/Portkey/Gnome/` (ใช้ใน Portkey_Gnome) · `portkeyrosebouquet` ช่อกุหลาบ `/Game/Portkey/RoseBouquet/` (ใช้ใน Portkey_Bag) · `portkeydaisybouquet` `portkeylaceparasol` `portkeyblackumbrella` `portkeylacefan` `portkeymoonlantern` ของถือ · `portkeydoctorbag` `portkeyvelvetbag` กระเป๋าถือ · `portkeybackpack` เป้สะพายหลัง · `portkeybooksatchel` `portkeysatchelstrap` กระเป๋าสะพายข้างกับสาย (ใช้ใน Portkey_Bag) · `portkeyshared` รูปเงาเรียบ `/Game/Portkey/Shared/T_Flat_MROA` (ใส่ในช่อง "MROA Map" ทุกครั้งที่ใช้วัสดุของหมวกคัดสรร) · `portkeyvest_p` (หญิง + แผ่นลาย) และ `portkeyvestboy_p` (ชาย) ชุดกั๊กลายทางฤดูร้อนแขนสั้น วางทับไฟล์เดิมของชุด Outfit_076 (เช็กด้วย `/dresscheck1` · ต้องใช้คู่กัน เพราะแผ่นลายใช้ร่วมกัน · ลบทั้ง 6 ไฟล์ = ชุดเดิมกลับมา · ไฟล์วางทับอ้างได้เฉพาะไฟล์ที่ตัวเดิมอ้างอยู่แล้ว · เสื้อ กระโปรง/กางเกง และรองเท้ารวมเป็นโมเดลเดียว · สีบ้านเลือกด้วยค่า `UV scale` ต่อบ้าน · แขนสั้นต้องมีช่อง `SleeveLength` = SHORT ใน DA ของเสื้อ ไม่งั้นผิวต้นแขนหาย) · เทส: `node portkey_models/test/models.test.js`

`portkeylongvest_p` ชุดกั๊กแขนยาว + ถุงน่อง (ทับ Outfit_054 หญิง · ชายเป็นเสื้อไหมพรมเดิม แต่ต้องอยู่ในไฟล์นี้ด้วยเพราะใช้แผ่นลายร่วมกัน · เช็กด้วย `/dresscheck3` · ชุดอื่นของเกมที่ใช้ WinterSweater ทรงเดียวกันจะเพี้ยน อย่าวางขาย)

`portkeypinafore_p` ชุดเอี๊ยม (ทับ Outfit_106 หญิง) · `portkeyboyset_p` เสื้อเชิ้ต เนคไท กางเกงลายสก็อต (ทับ Outfit_106 ชาย) · `portkeycapelet_p` ผ้าคลุมไหล่ (ทับ Back_006 หญิง + ชาย) · `portkeyberet_p` เบเรต์ (ทับ Head_046 หญิง + ชาย · ตั้งแบบหมวกเป็น `HAT_TYPE_C` ผมจึงไม่สลับเป็นทรงใส่หมวก: กฎในไฟล์ผมของเกมมีแค่ A B D) · เช็กด้วย `/dresscheck2` · โมเดลที่ทับใช้ร่วมกับชุดอื่นของเกมได้ (PeriodDress01 = Outfit_117 หญิง, PortraitJacket01 = ชุดที่ใช้แจ็กเก็ตทรงเดียวกัน, Beret01 = Head_069) ชุดเหล่านั้นจะเพี้ยน อย่าวางขาย

`portkeymanrobeg` `h` `r` `s` หุ่นโชว์ชุดผู้ชายสีตาม 4 บ้าน `/Game/Portkey/ManRobe?/` (ใส่ไม่ได้ เป็นแบบร่างแรก ชุดใส่จริงอยู่ใน `portkeyboyset_p` ปรับแบบแล้ว) · แอดมินเรียกดูด้วย `/maleshow` เก็บด้วย `/maleshow off`
