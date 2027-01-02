// =====================================================================
// กติกาแจ้งเตือนกลาง (ใช้ร่วมกันทั้งฝั่งเซิร์ฟ หน้าจอผู้เล่น และหน้าแอดมิน)
// - RULES: แจ้งเตือนที่รู้จัก · st 0 = ริบบิ้นซ้าย 1 = กระดาษล่างจอ 2 = แถบกลางจอ
//   res + re = จับจากข้อความของระบบนั้น (ชื่อกลุ่มใน re = คำในวงเล็บปีกกาของ text) · ev = หน้าจอเรียกเองจากเหตุการณ์ของระบบ
// - ข้อความที่ไม่ตรงกติกาใด = ริบบิ้นซ้าย สีตามผล และเซิร์ฟจดไว้ใน "มาใหม่" ของหน้าแอดมิน
// =====================================================================
(function (root) {
  "use strict";
  const J = "\u2060";
  const CANT = `ไม่${J}สามารถ`; // กันตัดบรรทัดกลางคำ
  const SYS = {
    Portkey_Bag: "กระเป๋า", Portkey_Book: "สมุดเวทมนตร์", Portkey_BroomRace: "แข่งไม้กวาด", Portkey_Chat: "แชท", Portkey_Clothes: "ร้านชุด", Portkey_Dormitory: "คัดสรรบ้าน",
    Portkey_Emote: "ท่าทาง", Portkey_Farm: "ฟาร์ม", Portkey_FishLab: "ตกปลา", Portkey_Fishing: "ตกปลา", Portkey_Letter: "จดหมาย", Portkey_Mic: "ไมค์", Portkey_Mounts: "พาหนะ",
    Portkey_NPC: "ผู้คน", Portkey_Potion: "ปรุงยา", Portkey_Props: "ที่นั่งและพร็อพ", Portkey_School: "โรงเรียน", Portkey_Shop: "ร้านค้า", Portkey_Skills: "สกิล", Portkey_Treasure: "ล่าสมบัติ",
    Portkey_creator: "สร้างตัวละคร", Portkey_studenid: "บัตรนักเรียน", "rp-needs": "อาหารและน้ำ", "sixski-admin": "ทีมงาน", "sixski-dungeon": "ดันเจียน", "sixski-hud": "การแสดงผล", "sixski-pets": "สัตว์เลี้ยง", "sixski-warp": "ผงฟลู",
  };
  const COLS = [["good", "bad", "warn", "gold"], ["brown", "red", "blue", "green"], [""]];
  const L = (id, sys, name, col, text, o) => ({ id, sys, name, st: 0, col, ic: sys, text, sec: 5, bl: false, ...o });
  const P = (id, sys, name, col, text, o) => ({ id, sys, name, st: 1, col, ic: sys, text, sec: col === "brown" ? 4 : 8, bl: col !== "brown", ...o });
  const T = (id, sys, name, head, text, sub, o) => ({ id, sys, name, st: 2, col: "", ic: sys, head, text, sub, sec: 5, bl: false, ...o });
  const FULL = "กระเป๋า.{0,24}เต็ม|เก็บได้\\s*·\\s*กระเป๋าเต็ม|สมบัติล้นกระเป๋า";
  const RULES = [
    // กระเป๋า
    L("item", "กระเป๋า", "ได้รับของ", "good", "ได้รับ {ของ} x{จำนวน}", { ev: 1 }),
    L("money", "กระเป๋า", "ได้รับเงิน", "good", "ได้รับ {จำนวน} {สกุลเงิน}", { ev: 1, ic: "เงิน", head: "กระเป๋า" }),
    L("giftitem", "กระเป๋า", "มีคนให้ของ", "gold", "{ของ} x{จำนวน}", { ev: 1, sec: 7, head: "มีคนให้ของคุณ" }),
    L("giftmoney", "กระเป๋า", "มีคนให้เงิน", "gold", "{จำนวน} {สกุลเงิน}", { ev: 1, sec: 7, ic: "เงิน", head: "มีคนให้เงินคุณ" }),
    L("taken", "กระเป๋า", "ถูกหักเงิน", "warn", "ทีมงานหัก {จำนวน} {สกุลเงิน}", { ev: 1, ic: "เงิน", head: "กระเป๋า" }),
    L("givefull", "กระเป๋า", "ผู้รับของกระเป๋าเต็ม", "bad", `ผู้รับของกระเป๋าเต็ม ${CANT}ให้ได้`, { res: "Portkey_Bag", re: "^ให้ไม่ได้: .*เต็ม|^ผู้รับของกระเป๋าเต็ม" }),
    L("givefar", "กระเป๋า", "ผู้รับอยู่ไกล", "bad", "ผู้รับอยู่ไกลจากคุณมาก", { res: "Portkey_Bag", re: "^ผู้รับต้องยืนใกล้|^ผู้รับอยู่ไกล" }),
    L("dropfull", "กระเป๋า", "เก็บของดรอปไม่ได้", "bad", `กระเป๋าเต็ม ${CANT}เก็บไอเทมได้`, { res: "sixski-dungeon", re: "กระเป๋าเต็ม\\s*·\\s*ของดรอป", head: "กระเป๋า", ic: "กระเป๋า" }),
    L("full", "กระเป๋า", "กระเป๋าเต็ม", "bad", `กระเป๋าเต็ม ${CANT}เก็บได้`, { res: "*", re: FULL, head: "กระเป๋า", ic: "กระเป๋า" }),
    L("drink", "กระเป๋า", "ดื่มยา", "good", "ดื่มยา {ยา} แล้ว", { res: "Portkey_Potion", re: "^ดื่ม(?:ยา)?\\s*(?<ยา>[^·]+?)\\s*(?:·|$)", head: "กระเป๋า", ic: "ปรุงยา" }),
    L("scroll", "กระเป๋า", "ได้คัมภีร์", "good", "ได้รับ คัมภีร์ {คัมภีร์}", { res: "Portkey_Skills", re: "^ได้(?:รับ)?\\s*คัมภีร์\\s*(?<คัมภีร์>[^·]+?)\\s*(?:·|$)", head: "กระเป๋า", ic: "สกิล" }),
    L("idcard", "กระเป๋า", "ได้บัตรนักเรียน", "good", "ได้รับ บัตรนักเรียน", { res: "Portkey_studenid", re: "^ได้(?:รับ)?\\s*บัตรนักเรียน", head: "กระเป๋า", ic: "บัตรนักเรียน" }),
    // ใช้ได้ทุกระบบ
    P("loading", "ทั่วไป", "ตัวละครยังโหลดไม่เสร็จ", "brown", "ตัวละครยังโหลดไม่เสร็จ รอสักครู่", { res: "*", re: "ตัวละครยังโหลดไม่เสร็จ" }),
    // ฟาร์ม
    P("steal", "ฟาร์ม", "โดนขโมยของ", "red", "{ข้อความ}", { ev: 1 }),
    P("mana", "ฟาร์ม", "มานาไม่พอ", "red", `คุณมีมานาไม่พอ ${CANT}ปลูกได้`, { res: "Portkey_Farm", re: "^มานาไม่พอ" }),
    P("seed", "ฟาร์ม", "เมล็ดไม่พอ", "red", `คุณมีเมล็ดไม่พอ ${CANT}ปลูกได้`, { res: "Portkey_Farm", re: "^เมล็ดไม่พอ" }),
    P("fert", "ฟาร์ม", "ปุ๋ยไม่พอ", "red", `คุณมีปุ๋ยไม่พอ ${CANT}ปลูกได้`, { res: "Portkey_Farm", re: "^ปุ๋ยไม่พอ" }),
    P("pickwarn", "ฟาร์ม", "เตือนในหน้าปลูก", "red", "{ข้อความ}", { ev: 1, sec: 4 }),
    L("planted", "ฟาร์ม", "ปลูกสำเร็จ", "good", "ปลูก{พืช} {จำนวน} ต้น", { res: "Portkey_Farm", re: "^ปลูก(?<พืช>.+?)\\s+(?<จำนวน>[\\d,]+)\\s*ต้น\\s*·\\s*(?<ที่ใช้>ใช้เมล็ด.+)$", sub: "{ที่ใช้}" }),
    // ตกปลา
    L("sell", "ตกปลา", "ขายปลา", "good", "ขายปลา {จำนวน} ตัว ได้ {เงิน}", { res: "Portkey_Fishing", re: "^ขายปลา\\s*(?<จำนวน>[\\d,]+)\\s*ตัว\\s*ได้\\s*(?<เงิน>.+)$", ic: "เงิน" }),
    P("escape", "ตกปลา", "ปลาหลุด", "red", "{ข้อความ}", { res: "Portkey_Fishing", re: "หลุดไป|ปลาหลุด|ปลาตกใจ" }),
    P("spot", "ตกปลา", "ใกล้จุดตกปลา", "brown", "จุดตกปลา {จุด}", { ev: 1, sub: "ร่ายเวทสายน้ำเพื่อเหวี่ยงเบ็ด", sec: 8, bl: false }),
    P("place", "สถานที่", "ชื่อสถานที่ตอนเดินเข้า", "brown", "{สถานที่}", { ev: 1, sub: "{อังกฤษ}", sec: 5, bl: false }),
    P("shopfar", "ร้านค้า", "อยู่ไกลร้าน", "brown", "ขยับเข้าไปใกล้ร้านค้าอีกนิด", { res: "*", re: "ไกลร้าน|ไกล NPC|ห่าง(?:จาก)?ร้าน|เดินเข้าไปใกล้ร้าน" }),
    // ปรุงยา · สัตว์เลี้ยง · ล่าสมบัติ
    P("potfar", "ปรุงยา", "อยู่ไกลโต๊ะ", "brown", "ขยับเข้าไปใกล้โต๊ะปรุงยาอีกนิด", { res: "Portkey_Potion", re: "ไกลโต๊ะ" }),
    P("petfar", "สัตว์เลี้ยง", "สัตว์อยู่ไกล", "brown", "คุณกำลังอยู่ห่าง{สัตว์} ขยับเข้าไปใกล้อีก", { res: "sixski-pets", re: "^(?:อยู่)?ห่าง(?:จาก)?\\s*(?<สัตว์>.+?)\\s*(?:มาก)?เกินไป" }),
    P("feed", "สัตว์เลี้ยง", "ถึงรอบให้อาหาร", "blue", "{ข้อความ}", { res: "sixski-pets", re: "ถึง(?:รอบ|เวลา).*อาหาร|ให้อาหารด่วน|หิวมาก" }),
    P("nomap", "ล่าสมบัติ", "เปิดแผนที่ไม่ได้", "red", "{ข้อความ}", { res: "Portkey_Treasure", re: "^คุณ.*(?:ตามแผนที่|กางแผนที่ไม่ได้)|แผนที่ยังหลับใหล|แผนที่หายากเผยตัว|^ไม่มีแผนที่" }),
    // แถบกลางจอ
    T("clue", "ล่าสมบัติ", "คำใบ้", "{ระยะ}", "{คำใบ้}", "", { ev: 1, sec: 8 }),
    T("epic", "ล่าสมบัติ", "พบหีบ Epic", "ล่าสมบัติ", "พบสมบัติ {ระดับ}!", "นำกลับปราสาทหรือฮอกส์มี้ด", { res: "Portkey_Treasure", re: "^พบสมบัติ\\s*(?<ระดับ>[^!]+)!" }),
    T("level", "ดันเจียน", "เลเวลอัป", "เลเวลอัป!", "ยินดีด้วย คุณเลเวล {เลเวล} แล้ว", "", { ev: 1 }),
    T("boss", "ดันเจียน", "ล้มบอส", "ล้มบอสสำเร็จ!", "{บอส} ถูกล้มแล้ว", "{ดันเจียน}", { ev: 1 }),
    T("racesoon", "แข่งไม้กวาด", "มีคนกำลังจะแข่ง", "แข่งไม้กวาด", "{คน} กำลังจะแข่ง {สนาม}", "กด F ที่ป้ายเพื่อร่วมแข่ง", { ev: 1 }),
    T("record", "แข่งไม้กวาด", "มีคนทำลายสถิติ", "ทำลายสถิติสนาม!", "{คน} ทำเวลาได้ {เวลา}", "{สนาม}", { ev: 1 }),
    // คัดสรรบ้าน
    L("sort", "คัดสรรบ้าน", "ถึงคิวคัดสรร", "good", "ถึงคิวคัดสรรแล้ว กำลังพาไปที่เก้าอี้หมวกคัดสรร ขอให้โชคดี", { ev: 1 }),
    L("dark", "การแสดงผล", "สลับโหมดมืด", "gold", "{ข้อความ}", { res: "sixski-hud", re: "โหมด(?:มืด|สว่าง)" }),
    // กลุ่ม "ทำไม่ได้": กระดาษน้ำตาลล่างจอ
    // ผงฟลู
    T("floofound", "ผงฟลู", "ค้นพบเตาใหม่", "ผงฟลู", "ค้นพบ {ที่}", "เดินทางมาที่นี่ด้วยผงฟลูได้แล้ว", { res: "sixski-warp", re: "^ค้นพบ\\s+(?<ที่>.+?)\\s*·\\s*เดินทางมา" }),
    L("floogo", "ผงฟลู", "เดินทางถึงแล้ว", "good", "ถึง{ที่}แล้ว", { res: "sixski-warp", re: "^ถึง(?<ที่>.+)แล้ว$" }),
    P("floono", "ผงฟลู", "เดินทางไม่ได้", "red", "{ข้อความ}", { res: "sixski-warp", re: ".", bad: 1 }),
    P("clothfar", "ร้านชุด", "ไม่ได้อยู่ที่ร้าน", "brown", "ต้องอยู่ที่{ที่}ถึงจะทำได้", { res: "Portkey_Clothes", re: "^ต้องอยู่ที่(?<ที่>.+)ถึงจะทำได้" }),
    P("clothno", "ร้านชุด", "ทำไม่ได้", "brown", "{ข้อความ}", { res: "Portkey_Clothes", re: ".", bad: 1 }),
    P("emoteno", "ท่าทาง", "ทำท่าไม่ได้", "brown", "{ข้อความ}", { res: "Portkey_Emote", re: "ไม่ได้" }),
    P("mountno", "พาหนะ", "ขี่หรือเรียกไม่ได้", "brown", "{ข้อความ}", { res: "Portkey_Mounts", re: ".", bad: 1 }),
    P("seatno", "ที่นั่งและพร็อพ", "นั่งไม่ได้", "brown", "{ข้อความ}", { res: "Portkey_Props", re: "มีคนนั่ง|นั่งไม่ได้" }),
    P("letterno", "จดหมาย", "ทำไม่ได้", "brown", "{ข้อความ}", { res: "Portkey_Letter", re: ".", bad: 1 }),
  ];
  // แจ้งเตือนที่ออกแบบเฉพาะเรื่อง: เปลี่ยนรูปแบบไม่ได้ · must = ปิดไม่ได้
  const FX = [
    { id: "queue", name: "คิวคัดสรรบ้าน", at: "ธงใต้นาฬิกา" }, { id: "dungeon", name: "สถานะดันเจียน", at: "ธงใต้นาฬิกา" }, { id: "mic", name: "ระยะไมค์", at: "กระดาษจิ๋วเหนือไมค์" },
    { id: "poison", name: "ติดพิษ", at: "กระดาษจิ๋วบนกลางจอ" }, { id: "carry", name: "หิ้วสมบัติ", at: "แถบบนกลางจอ" }, { id: "hand", name: "ถือของในมือ", at: "กระดาษล่างจอ" },
    { id: "first", name: "ได้ปลาตัวแรก", at: "แถบกลางจอ" }, { id: "bite", name: "ปลากินเหยื่อ", at: "แถบกลางจอ", must: true }, { id: "lobby", name: "นับถอยหลังแข่งไม้กวาด", at: "แถบกลางจอ", must: true },
    { id: "result", name: "ผลแข่งไม้กวาด", at: "แผงด้านขวา" }, { id: "ring", name: "ผ่านห่วง", at: "ตัวหนังสือลอย" }, { id: "announce", name: "ประกาศจากทีมงาน", at: "ริบบิ้นบนกลางจอ", must: true },
    { id: "rsban", name: "ประกาศก่อนรีเซิร์ฟ", at: "ริบบิ้นบนกลางจอ" }, { id: "rsflag", name: "เวลานับถอยหลังก่อนรีเซิร์ฟ", at: "ธงแดงใต้นาฬิกา · 10 วินาทีสุดท้ายขึ้นเสมอ" },
    { id: "down", name: "หมดสติ", at: "หมอกขาวทั้งจอ", must: true },
  ];

  // ---------------- ขนาดบนจอ (แอดมินปรับได้เป็น %) ----------------
  // 100 = ขนาดที่ออกแบบไว้ครั้งแรก · def = ค่าเริ่มต้น
  const SIZE = { min: 50, max: 130, step: 5 };
  const SIZES = [
    { id: "ban", name: "ริบบิ้นประกาศ", at: "ประกาศแอดมิน และรีเซิร์ฟ", def: 70 }, { id: "list", name: "ป้ายด้านซ้าย", at: "แจ้งเตือนทั่วไป", def: 70 },
    { id: "low", name: "กระดาษล่างจอ", at: "คำเตือน และของในมือ", def: 70 }, { id: "flag", name: "ธงใต้นาฬิกา", at: "คิวคัดสรร ดันเจียน รีเซิร์ฟ", def: 100 },
    { id: "tape", name: "แถบบนและกลางจอ", at: "ติดพิษ หิ้วสมบัติ ตกปลา เตรียมแข่ง", def: 100 }, { id: "side", name: "แผงด้านขวา", at: "ผลแข่งไม้กวาด", def: 100 },
    { id: "clue", name: "คำใบ้สมบัติ", at: "และแจ้งเตือนแบบแถบกลางจอ", def: 100 },
  ];
  /** ค่าที่ไม่ใช่ตัวเลข = null */
  const cleanSize = (v) => (typeof v === "number" && Number.isFinite(v) ? Math.min(SIZE.max, Math.max(SIZE.min, Math.round(v / SIZE.step) * SIZE.step)) : null);
  const sizeOf = (m, id) => { const d = SIZES.find((x) => x.id === id); return (m && cleanSize(m[id])) || (d ? d.def : 100); };

  const EMO = /[\u{1F000}-\u{1FAFF}\u{2300}-\u{23FF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{21A9}\u{21AA}\u{25B6}\u{FE0F}\u{200D}\u{20E3}]/gu;
  const strip = (t) => String(t == null ? "" : t).replace(EMO, "").replace(/\s+/g, " ").replace(/^[\s·:]+|[\s·]+$/g, "").trim();
  const lines = (t) => String(t == null ? "" : t).replace(/[^\S\n]+/g, " ").trim();   // ข้อความริบบิ้น: เก็บการขึ้นบรรทัดใหม่ไว้
  const keyOf = (t) => strip(t).replace(/[\d,.]*\d/g, "#").replace(/["“”'].*?["“”']/g, "“”").slice(0, 120);
  const fill = (t, v) => String(t || "").replace(/\{([^{}]+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : ""));
  const okOf = (p) => (p.ok === false || p.ok === "bad" ? "bad" : p.ok === "warn" ? "warn" : p.ok === true || p.ok === "good" ? "good" : "");

  const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) && v !== "" && v !== null ? Math.min(hi, Math.max(lo, n)) : d; };
  // รูปจากคลังของกระเป๋า = path ใต้ Portkey_Bag/ui เช่น img/items/a.png · อย่างอื่น = "" (ใช้ไอคอน)
  const IMG = /^img\/(?:(?:items|signs|icons)\/)?[^/\\\0-\x1f]+\.(?:png|webp|jpe?g|gif)$/i;
  const cleanImg = (v) => (typeof v === "string" && v.length <= 200 && IMG.test(v) ? v : "");
  const imgSrc = (v) => (cleanImg(v) ? `fw://resources/Portkey_Bag/ui/${v.split("/").map(encodeURIComponent).join("/")}` : "");
  // ค่าที่แอดมินแก้: รับเฉพาะช่องที่รู้จัก
  function cleanOver(o, d) {
    const x = o && typeof o === "object" ? o : {}, r = {};
    r.st = [0, 1, 2].includes(Number(x.st)) && x.st !== "" && x.st != null ? Number(x.st) : d.st;
    r.col = COLS[r.st].includes(x.col) ? x.col : r.st === d.st ? d.col : COLS[r.st][0];
    r.ic = typeof x.ic === "string" && x.ic ? x.ic.slice(0, 40) : d.ic;
    r.text = typeof x.text === "string" && x.text.trim() ? x.text.replace(/[\r\n]+/g, " ").trim().slice(0, 120) : d.text;
    r.sec = Math.round(num(x.sec, 2, 20, d.sec));
    r.bl = typeof x.bl === "boolean" ? x.bl : !!d.bl;
    r.on = typeof x.on === "boolean" ? x.on : true;
    const img = cleanImg(x.img); if (img) r.img = img;   // ไม่ได้เลือกรูป = ไม่มีช่องนี้
    return r;
  }
  // store = { over: {id: ค่าที่แก้}, fx: {id: false}, seen: [{key, res, text, ok, at, over?}] }
  const seenRule = (s) => ({ id: `new:${s.res}|${s.key}`, sys: SYS[s.res] || s.res, name: s.text.slice(0, 60), st: 0, col: s.ok || "gold", ic: SYS[s.res] || "แจ้งเตือน", text: "{ข้อความ}", sec: 5, bl: false, res: s.res, key: s.key });
  function merged(store) {
    const s = store || {}, over = s.over || {};
    const list = RULES.map((r) => ({ ...r, ...cleanOver(over[r.id], r) }));
    for (const x of s.seen || []) if (x && x.over) { const r = seenRule(x); list.push({ ...r, ...cleanOver(x.over, r) }); }
    return list;
  }
  const RX = new Map();
  const rx = (s) => { if (!RX.has(s)) RX.set(s, new RegExp(s, "u")); return RX.get(s); };
  // p = {res, text, ok} → { rule, vars, text, known } (rule มี on:false = แอดมินปิด)
  function classify(list, p) {
    const text = strip(p.text), res = String(p.res || ""), ok = okOf(p), key = keyOf(text);
    for (const r of list) {
      if (r.ev) continue;
      if (r.key) { if (r.res === res && r.key === key) return { rule: r, vars: { "ข้อความ": text }, text, known: true }; continue; }
      if (r.res !== "*" && r.res !== res) continue;
      if (r.bad && ok !== "bad") continue;
      const m = rx(r.re).exec(text);
      if (m) return { rule: r, vars: { ...(m.groups || {}), "ข้อความ": text }, text, known: true };
    }
    const sys = SYS[res] || "แจ้งเตือน";
    return { rule: { id: "", sys, name: "", st: 0, col: ok || "gold", ic: sys, text: "{ข้อความ}", sec: Math.min(12, Math.max(5, Math.ceil(text.length / 14))), bl: false, on: true }, vars: { "ข้อความ": text }, text, known: false };
  }
  // ---------------- ตัวอักษรของประกาศ ----------------
  // st = [[จำนวนตัวอักษร, "l"|"b"|"", เอียง 0|1, สี, ขนาด 0|1|2]] เรียงตามข้อความ · ไม่ครบหรือผิดรูป = ปกติ
  const INK = { "": "#4a2e16", red: "#8c1010", orange: "#8a3c00", green: "#1c5226", blue: "#173f73", purple: "#57236f", black: "#17120e" };
  const INK_TH = { "": "น้ำตาล", red: "แดง", orange: "ส้ม", green: "เขียว", blue: "น้ำเงิน", purple: "ม่วง", black: "ดำ" };
  const WEIGHT = { l: 300, "": 500, b: 700 };
  const BIG = [1, 1.25, 1.5], BIG_TH = ["ปกติ", "ใหญ่", "ใหญ่มาก"];   // v3.17.0 ขนาดเทียบกับตัวปกติ
  const runCss = (r) => `font-style:${r[2] ? "italic" : "normal"};font-weight:${WEIGHT[r[1]]};color:${INK[r[3]]}${BIG[r[4]] > 1 ? `;font-size:${BIG[r[4]]}em` : ""}`;
  function cleanRuns(st, len) {
    if (!Array.isArray(st)) return null;
    const out = []; let n = 0;
    for (const r of st.slice(0, 300)) {
      if (!Array.isArray(r)) return null;
      const k = Math.min(len - n, Math.floor(Number(r[0]) || 0)); if (k <= 0) continue;
      out.push([k, r[1] === "l" || r[1] === "b" ? r[1] : "", r[2] ? 1 : 0, Object.prototype.hasOwnProperty.call(INK, r[3]) ? r[3] : "", ...(r[4] === 1 || r[4] === 2 ? [r[4]] : [])]); n += k;
      if (n >= len) break;
    }
    return out.some((r) => r[1] || r[2] || r[3] || r[4]) ? out : null;
  }
  // ---------------- ข้อความเรื่องรี / ปิดเซิร์ฟ (Portkey_Status เป็นคนสั่งให้ขึ้น) ----------------
  // rich = ริบบิ้น จัดตัวหนา เอียง สีได้ · {เวลา} {นาที} ระบบใส่ให้ · as = ขึ้นที่ไหน
  const M = "เตรียมตัวออกจากเกมได้เลย";
  const RS = [
    { id: "auto", as: "ban", name: "ประกาศ: รีเซิร์ฟตามเวลา", at: "ริบบิ้น ขึ้นตอนเหลือ 15 นาที", text: `เซิร์ฟจะรีสตาร์ทเวลา {เวลา} น. ในอีก {นาที} นาที ${M}` },
    { id: "soon", as: "ban", name: "ประกาศ: รีสตาร์ทฉุกเฉิน", at: "ริบบิ้น แชท และ Discord", text: `รีสตาร์ทฉุกเฉินในอีก {นาที} นาที ${M}` },
    { id: "nore", as: "ban", name: "ประกาศ: ยกเลิกการรีสตาร์ท", at: "ริบบิ้น แชท และ Discord", text: "ยกเลิกการรีสตาร์ทแล้ว เล่นต่อได้เลย" },
    { id: "off", as: "ban", name: "ประกาศ: ปิดเซิร์ฟ", at: "ริบบิ้น แชท และ Discord", text: `เซิร์ฟจะปิดในอีก {นาที} นาที ${M}` },
    { id: "nooff", as: "ban", name: "ประกาศ: ยกเลิกการปิดเซิร์ฟ", at: "ริบบิ้น แชท และ Discord", text: "ยกเลิกการปิดเซิร์ฟแล้ว เล่นต่อได้เลย" },
    { id: "flag", as: "flag", name: "ธงแดง: รีเซิร์ฟ", at: "เหนือเวลานับถอยหลัง", text: "เซิร์ฟจะรีใน", max: 20 },
    { id: "flagat", as: "flag", name: "ธงแดง: รีกี่โมง", at: "ใต้เวลานับถอยหลัง", text: "รีเวลา {เวลา} น.", max: 28 },
    { id: "offflag", as: "flag", name: "ธงแดง: ปิดเซิร์ฟ", at: "เหนือเวลานับถอยหลัง", text: "เซิร์ฟจะปิดใน", max: 20 },
    { id: "offflagat", as: "flag", name: "ธงแดง: ปิดกี่โมง", at: "ใต้เวลานับถอยหลัง", text: "ปิดเวลา {เวลา} น.", max: 28 },
    { id: "chat", as: "chat", name: "แชท: เตือนรีเซิร์ฟตามเวลา", at: "แชทและ Discord ตอนเหลือ 15, 10, 5, 2 นาที", text: "เซิร์ฟจะรีเวลา {เวลา} น. (ในอีก {นาที} นาที) เตรียมออกจากเกมได้เลย" },
    { id: "chatcnt", as: "chat", name: "แชท: 10 วินาทีก่อนรี", at: "แชท", text: "เซิร์ฟจะรีในอีก {วินาที} วินาที กรุณาออกจากเกม" },
    { id: "offchatcnt", as: "chat", name: "แชท: 10 วินาทีก่อนปิด", at: "แชท", text: "เซิร์ฟจะปิดในอีก {วินาที} วินาที กรุณาออกจากเกม" },
    { id: "chatgo", as: "chat", name: "แชท: กำลังรีตามเวลา", at: "แชท", text: "กำลังรีเซิร์ฟ เดี๋ยวกลับมานะ" },
  ].map((r) => ({ max: 200, rich: r.as === "ban", vars: (r.text.match(/\{[^{}]+\}/g) || []), ...r }));
  const rsDef = (id) => RS.find((r) => r.id === id) || null;
  /** ข้อความที่แอดมินแก้ → {text, st} · ว่าง = null (ใช้ข้อความเริ่มต้น) */
  function cleanRs(v, d) {
    const raw = v && typeof v.text === "string" ? v.text.replace(d.rich ? /[^\S\n]/g : /\s/g, " ") : "", lead = raw.length - raw.trimStart().length, text = raw.trim().slice(0, d.max);
    if (!text) return null;
    // ตัดช่องว่างข้างหน้าออกแล้ว ต้องเลื่อนรูปแบบตัวอักษรตามด้วย
    let st = d.rich && Array.isArray(v.st) ? v.st : null, cut = lead;
    if (st && cut) st = st.map((r) => { if (!Array.isArray(r)) return r; const k = Math.min(cut, Number(r[0]) || 0); cut -= k; return [r[0] - k, ...r.slice(1, 5)]; });
    return { text, st: st ? cleanRuns(st, text.length) : null };
  }
  /** ใส่ค่าลงใน {…} โดยรูปแบบตัวอักษรยังตรงกับคำเดิม */
  function fillRs(v, vars) {
    const o = []; if (v.st) for (const r of v.st) for (let i = 0; i < r[0]; i++) o.push(r);
    let text = "", at = 0; const st = [], put = (s, r) => { if (!s) return; text += s; const l = st[st.length - 1], q = r || [0, "", 0, ""]; if (l && l[1] === q[1] && l[2] === q[2] && l[3] === q[3] && (l[4] || 0) === (q[4] || 0)) l[0] += s.length; else st.push([s.length, ...q.slice(1, 5)]); };
    const plain = (a, b) => { for (let i = a; i < b; i++) put(v.text[i], o[i]); };
    for (const m of v.text.matchAll(/\{([^{}]+)\}/g)) { plain(at, m.index); at = m.index + m[0].length; if (vars && vars[m[1]] != null) put(String(vars[m[1]]), o[m.index]); else plain(m.index, at); }
    plain(at, v.text.length);
    return { text, st: v.st ? cleanRuns(st, text.length) : null };
  }
  const api = { RS, rsDef, cleanRs, fillRs, lines, cleanImg, imgSrc, SIZE, SIZES, cleanSize, sizeOf, J, CANT, SYS, COLS, RULES, FX, strip, keyOf, fill, okOf, cleanOver, seenRule, merged, classify, INK, INK_TH, WEIGHT, BIG, BIG_TH, runCss, cleanRuns };
  if (typeof module === "object" && module && module.exports) module.exports = api; else root.NoteCore = api;
})(typeof globalThis === "object" ? globalThis : this);
