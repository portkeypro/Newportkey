// =====================================================================
// Portkey_Book v3.0.0: ชุดภารกิจสำเร็จรูป 75 ข้อ (/questsetup) + จุด 9 จุด (/questplace)
// - ใส่ครั้งเดียว แล้วแก้ต่อใน ADMIN › ภารกิจ ได้ทุกข้อ · พิมพ์คำสั่งซ้ำ: ข้อที่แก้ไว้ไม่ถูกทับ ข้อที่ลบไปไม่กลับมา
// - ข้อที่ยังไม่มีจุดหรือหาไอเท็มในกระเป๋าไม่เจอ = ใส่ไว้แบบปิด (q.wait) พร้อมเมื่อไรเปิดให้เอง
// - v3.0.0 ข้อที่ต้องไปตามจุดพักไว้ก่อน (q.hold) ยกเว้นหลงทางในปราสาท · แอดมินเปิดเองได้ใน ADMIN
// =====================================================================
"use strict";

// ไอเท็ม: id = รหัสตั้งต้น · th = ชื่อในกระเป๋า (ใช้หาเมื่อเซิร์ฟใช้รหัสอื่น) · byName = หาจากชื่อก่อน
const ITEMS = {
  eel: { id: "fish_eel", th: ["ปลาไหล"] },
  trout: { id: "fish_trout", th: ["ปลาเทราต์"] },
  perch: { id: "fish_perch", th: ["ปลาเพิร์ช"] },
  carp: { id: "fish_carp", th: ["ปลาคาร์พ"] },
  salmon: { id: "fish_salmon", th: ["ปลาแซลมอน"] },
  moonfish: { id: "fish_moonfish", th: ["ปลาแสงจันทร์"] },
  squid: { id: "fish_squidling", th: ["ลูกหมึกยักษ์ทะเลสาบดำ", "ลูกหมึกยักษ์"] },
  cabbage: { id: "herb_chompingcabbage", th: ["กะหล่ำปลีกัดได้"] },
  rose: { id: "herb_roses", th: ["ดอกกุหลาบ"] },
  antidote: { id: "potion_010", th: ["ยาแก้พิษ", "น้ำยาแก้พิษ"] },
  focusS: { id: "potion_003", th: ["น้ำยาเพิ่มพลังเวท(เล็ก)", "ยาพลังเวท(เล็ก)"] },
  focusL: { id: "potion_006", th: ["น้ำยาเพิ่มพลังเวท(ใหญ่)", "ยาพลังเวท(ใหญ่)"] },
  healS: { id: "potion_007", th: ["น้ำยาเพิ่มเลือด(เล็ก)", "ยาเพิ่มเลือด(เล็ก)"] },
  healM: { id: "potion_008", th: ["น้ำยาเพิ่มเลือด(กลาง)", "ยาเพิ่มเลือด(กลาง)"] },
  healL: { id: "potion_009", th: ["น้ำยาเพิ่มเลือด(ใหญ่)", "ยาเพิ่มเลือด(ใหญ่)"] },
  map: { id: "tmap_normal", th: ["แผนที่สมบัติ"] },
  frog: { id: "chocolate_frog", th: ["ช็อกโกแลตกบ"] },
  letter: { id: "letter_paper", th: ["จดหมาย"], byName: true },
  leech: { id: "bait_leech", th: ["น้ำปลิง"] },
  seed: { id: "seed_chompingcabbage", th: ["เมล็ดกะหล่ำปลีกัดได้"] },
  petfood: { id: "pet_food", th: ["อาหารสัตว์"] },
};
// หมวดไอเท็ม (ส่งชิ้นไหนในหมวดก็ได้)
const CATS = { fooddrink: [{ id: "food", th: ["อาหาร"] }, { id: "drink", th: ["เครื่องดื่ม", "น้ำ"] }] };

// จุด 9 จุด: r = รัศมีเริ่มต้น (เมตร)
const PLACES = {
  library: { th: "ห้องสมุด", r: 25 },
  hogsmeade: { th: "ฮอกส์มี้ด", r: 150 },
  lake: { th: "ริมทะเลสาบดำ", r: 40 },
  astronomy: { th: "หอดูดาว", r: 25 },
  greenhouse: { th: "เรือนกระจก", r: 35 },
  clocktower: { th: "ลานนาฬิกา", r: 35 },
  willow: { th: "ต้นวิลโลว์จอมหวด", r: 40 },
  hut: { th: "กระท่อมริมป่า", r: 30 },
  station: { th: "สถานีฮอกส์มี้ด", r: 50 },
};

// กลุ่ม: เวลา / ทำซ้ำ / กองสุ่ม
const GROUPS = {
  new: { kind: "solo", time: "always", repeat: false, pool: false },
  day: { kind: "solo", time: "daily", repeat: true, pool: true },
  w1: { kind: "solo", time: "weekly", repeat: true, pool: false, wk: 1 },
  w2: { kind: "solo", time: "weekly", repeat: true, pool: false, wk: 2 },
  rare: { kind: "solo", time: "always", repeat: false, pool: false },
  house: { kind: "team", time: "weekly", repeat: false, pool: true },
  party: { kind: "party", time: "weekly", repeat: true, pool: true },
};

// [รหัส, กลุ่ม, ชื่อ, เงื่อนไข, เป้า ("@x" = ไอเท็ม · "#x" = หมวด · "!x" = จุด · อื่นๆ = ค่าตรงๆ), จำนวน, ซิกเกิ้ล, แต้มบ้าน, แต้มขยัน, [ไอเท็ม, จำนวน]]
const QUESTS = [
  ["new_dine", "new", "มื้อแรกในห้องโถง", "dine", "", 3, 0, 5, 5, ["frog", 1]],
  ["new_library", "new", "หลงทางในปราสาท", "place", "+library,clocktower,greenhouse", 3, 0, 5, 5, ["letter", 2]],
  ["new_letter", "new", "นกฮูกตัวแรก", "letter", "", 1, 0, 5, 5],
  ["new_fish", "new", "หย่อนเบ็ดครั้งแรก", "fish", "", 3, 50, 5, 5, ["seed", 3]],
  ["new_plant", "new", "มือเปื้อนดิน", "plant", "", 1, 100, 5, 5],
  ["new_brew", "new", "หม้อใบแรก", "brew", "", 1, 100, 5, 5],
  ["new_map", "new", "แผนที่ลึกลับ", "buy", "@map", 1, 50, 5, 5],
  ["new_pet", "new", "เพื่อนตัวใหม่", "pet", "hatch", 1, 0, 5, 5, ["petfood", 5]],

  ["day_breakfast", "day", "เช้าวันใหม่", "dine", "breakfast", 5, 0, 8, 10],
  ["day_dinner", "day", "ใต้แสงเทียน", "dine", "dinner", 5, 0, 8, 10],
  ["day_library", "day", "เงียบหน่อย นี่ห้องสมุด", "online", "!library", 10, 0, 8, 10],
  ["day_hogsmeade", "day", "เดินเล่นฮอกส์มี้ด", "online", "!hogsmeade", 10, 0, 8, 10],
  ["day_letter", "day", "คิดถึงนะ", "letter", "", 2, 0, 8, 10, ["letter", 2]],
  ["day_lake", "day", "ลมริมทะเลสาบ", "place", "!lake", 1, 0, 8, 10],
  ["day_astronomy", "day", "ดาวบนหอคอย", "place", "!astronomy", 1, 0, 8, 10],
  ["day_greenhouse", "day", "ไออุ่นในเรือนกระจก", "online", "!greenhouse", 10, 0, 8, 10],
  ["day_clocktower", "day", "นัดกันที่ลานนาฬิกา", "online", "!clocktower", 10, 0, 8, 10],
  ["day_willow", "day", "ต้นไม้ที่ไม่ควรกวน", "place", "!willow", 1, 0, 8, 10],
  ["day_hut", "day", "ควันจากปล่องไฟ", "place", "!hut", 1, 0, 8, 10],
  ["day_station", "day", "ชานชาลาที่คิดถึง", "place", "!station", 1, 0, 8, 10],
  ["day_petfeed", "day", "มื้อของเจ้าตัวเล็ก", "pet", "feed", 3, 0, 8, 10],
  ["day_petplay", "day", "เพื่อนสี่ขา", "pet", "play", 2, 0, 8, 10],
  ["day_petbrush", "day", "ขนนุ่มฟู", "pet", "brush", 2, 0, 8, 10],

  ["day_fish", "day", "วันนี้ปลากินเบ็ด", "fish", "", 10, 80, 3, 10, ["leech", 2]],
  ["day_trout", "day", "วัตถุดิบของครัว", "give", "@trout", 3, 80, 3, 10],
  ["day_plant", "day", "เวรดูแลเรือนกระจก", "plant", "", 5, 80, 3, 10, ["seed", 4]],
  ["day_brew", "day", "การบ้านวิชาปรุงยา", "brew", "", 2, 80, 3, 10],
  ["day_food", "day", "แบ่งข้าวให้เพื่อน", "give", "#fooddrink", 2, 60, 3, 10],
  ["day_eel", "day", "ลื่นหลุดมือ", "fish", "@eel", 2, 80, 3, 10],
  ["day_perch", "day", "ครัวขอปลาเพิร์ช", "give", "@perch", 4, 80, 3, 10],
  ["day_cabbage", "day", "กะหล่ำปลีดุ", "farm", "@cabbage", 5, 80, 3, 10],
  ["day_antidote", "day", "กันไว้ดีกว่าแก้", "brew", "@antidote", 1, 80, 3, 10],
  ["day_focus", "day", "เติมพลังก่อนเรียน", "brew", "@focusS", 2, 80, 3, 10],
  ["day_petcollect", "day", "ของฝากจากเพื่อนขนปุย", "pet", "collect", 3, 60, 3, 10],
  ["day_sell", "day", "ตลาดเช้า", "sell", "", 5, 60, 3, 10],

  ["w1_fish", "w1", "นักตกปลาแห่งทะเลสาบดำ", "fish", "", 40, 100, 20, 30],
  ["w1_plant", "w1", "มือเขียวประจำสัปดาห์", "plant", "", 30, 100, 20, 30],
  ["w1_brew", "w1", "ศิษย์โปรดห้องปรุงยา", "brew", "", 10, 100, 20, 30, ["healS", 1]],
  ["w1_dine", "w1", "ขาประจำห้องโถง", "dine", "", 30, 0, 30, 30, ["frog", 1]],
  ["w1_pet", "w1", "ผู้พิทักษ์สัตว์วิเศษ", "pet", "", 15, 0, 30, 30],
  ["w2_salmon", "w2", "ตามรอยแซลมอน", "fish", "@salmon", 3, 100, 20, 30],
  ["w2_carp", "w2", "เสบียงของโรงครัว", "give", "@carp", 15, 100, 20, 30],
  ["w2_heal", "w2", "นักปรุงมือนิ่ง", "brew", "@healM", 4, 100, 20, 30],
  ["w2_letter", "w2", "จดหมายถึงทุกคน", "letter", "", 10, 0, 30, 30],
  ["w2_hatch", "w2", "ฤดูฟักไข่", "pet", "hatch", 1, 0, 30, 30],

  ["rare_moonfish", "rare", "แสงจันทร์ในน้ำ", "fish", "@moonfish", 1, 0, 20, 20, ["leech", 5]],
  ["rare_squid", "rare", "ตัวน้อยแห่งทะเลสาบดำ", "fish", "@squid", 1, 0, 20, 20, ["frog", 3]],
  ["rare_rose", "rare", "ดอกไม้ที่รอคอย", "farm", "@rose", 1, 0, 20, 20],
  ["rare_heal", "rare", "ปรมาจารย์หม้อยา", "brew", "@healL", 5, 0, 20, 20],
  ["rare_focus", "rare", "เจ้าแห่งพลังเวท", "brew", "@focusL", 5, 0, 20, 20],
  ["rare_hatch", "rare", "ครอบครัวสัตว์วิเศษ", "pet", "hatch", 5, 0, 20, 20, ["petfood", 10]],
  ["rare_letter", "rare", "นักเขียนจดหมาย", "letter", "", 50, 0, 20, 20, ["letter", 5]],
  ["rare_map", "rare", "นักล่าแผนที่", "buy", "@map", 10, 0, 20, 20],

  ["house_dine", "house", "งานเลี้ยงของบ้าน", "dine", "", 300, 0, 200, 0],
  ["house_brew", "house", "ตู้ยาไม่เคยว่าง", "brew", "", 60, 0, 200, 0],
  ["house_plant", "house", "สวนของพวกเรา", "plant", "", 150, 0, 200, 0],
  ["house_fish", "house", "ศึกจ้าวทะเลสาบ", "fish", "", 200, 0, 200, 0],
  ["house_letter", "house", "ฝูงนกฮูกประจำบ้าน", "letter", "", 60, 0, 200, 0],
  ["house_lake", "house", "รวมพลริมทะเลสาบ", "place", "!lake", 8, 0, 200, 0],
  ["house_trout", "house", "ปลาขึ้นโต๊ะบ้านเรา", "give", "@trout", 40, 0, 200, 0],
  ["house_pet", "house", "สวนสัตว์ของบ้าน", "pet", "", 150, 0, 200, 0],
  ["house_cabbage", "house", "ทุ่งกะหล่ำปลีดุ", "farm", "@cabbage", 200, 0, 200, 0],
  ["house_library", "house", "ห้องสมุดไม่เคยเงียบ", "online", "!library", 300, 0, 200, 0],

  ["party_dine", "party", "โต๊ะนี้จองแล้ว", "dine", "", 10, 0, 15, 20, ["frog", 1]],
  ["party_fish", "party", "ตกปลาวงใหญ่", "fish", "", 30, 50, 10, 20],
  ["party_plant", "party", "แปลงผักของแก๊ง", "plant", "", 20, 50, 10, 20],
  ["party_brew", "party", "หม้อใหญ่ช่วยกันคน", "brew", "", 8, 50, 10, 20],
  ["party_kill", "party", "ลุยดันเจี้ยนด้วยกัน", "kill", "", 100, 50, 10, 20, ["healS", 1]],
  ["party_letter", "party", "นกฮูกเต็มฟ้า", "letter", "", 10, 0, 15, 20],
  ["party_pet", "party", "พี่เลี้ยงจำเป็น", "pet", "", 12, 50, 10, 20],
  ["party_cabbage", "party", "ลงแขกเก็บผัก", "farm", "@cabbage", 30, 50, 10, 20],
  ["party_library", "party", "ติวก่อนสอบ", "online", "!library", 15, 0, 15, 20],
  ["party_astronomy", "party", "นัดกันใต้แสงดาว", "online", "!astronomy", 1, 0, 15, 20],
  ["party_lake", "party", "ปิกนิกริมน้ำ", "online", "!lake", 15, 0, 15, 20],
  ["party_hogsmeade", "party", "ทริปฮอกส์มี้ด", "online", "!hogsmeade", 15, 0, 15, 20],
].map(([key, grp, name, type, to, n, sickle, hp, dp, item]) => ({ key, grp, name, type, to, n, sickle, hp, dp, item: item || null }));

// v3.1.0 จุดเริ่มต้นจากเตาผงฟลูของเกม · area = จุดเดียวกันในหน้า "สถานที่" (sixski-warp)
const TOUR = {
  library: { x: 348700, y: -468560, z: -85504, label: "ห้องสมุด" },
  clocktower: { x: 354304, y: -447352, z: -82693, label: "ลานหอนาฬิกา" },
  greenhouse: { x: 355649, y: -472258, z: -86361, label: "เรือนกระจก" },
};
const HOLD = (d) => d.to[0] === "!";   // v3.0.0 ภารกิจตามจุด: พักไว้จนกว่าจะมีกิจกรรมให้ทำ
/** ตัวใส่ภารกิจ: x = { QDB, bag, cleanQuest, clampInt } */
function makePack(x) {
  const { QDB } = x;
  const P = () => {
    if (!QDB.pack || typeof QDB.pack !== "object") QDB.pack = {};
    for (const k of ["seen", "places"]) if (!QDB.pack[k] || typeof QDB.pack[k] !== "object" || Array.isArray(QDB.pack[k])) QDB.pack[k] = {};
    return QDB.pack;
  };
  const norm = (s) => String(s || "").replace(/\s+/g, "").toLowerCase();
  const list = (fn) => { const b = x.bag(); try { return (b && typeof b[fn] === "function" && b[fn]()) || []; } catch { return []; } };
  /** หาของในกระเป๋าจริงบนเซิร์ฟ คืนรหัส หรือ "" */
  function find(all, d) {
    const byId = all.find((i) => i.id === d.id), byName = all.find((i) => d.th.some((t) => norm(t) === norm(i.label)));
    const hit = d.byName ? byName || byId : byId || byName;
    return hit ? hit.id : "";
  }
  const catsOf = (k) => { const all = list("categories"), ids = CATS[k].map((d) => find(all, d)); return ids.every(Boolean) ? `cat:${ids.join(",")}` : ""; };
  /** ภารกิจไปหลายที่: จุดที่แอดมินเคยตั้งด้วย /questplace มาก่อน · ไม่เคยตั้ง = จุดจากหน้า "สถานที่" */
  const tour = (to) => to.slice(1).split(",").map((k) => (P().places[k] ? { ...P().places[k] } : { ...TOUR[k], r: PLACES[k].r, world: 0, area: k }));
  /** เป้าของภารกิจ: { v, place, wait, miss } */
  function target(d, items) {
    const c = d.to[0], k = d.to.slice(1);
    if (c === "@") { const v = find(items, ITEMS[k]); return { v, wait: v ? "" : "item", miss: v ? "" : ITEMS[k].id }; }
    if (c === "#") { const v = catsOf(k); return { v, wait: v ? "" : "item", miss: v ? "" : "category food/drink" }; }
    if (c === "!") { const pl = P().places[k]; return { v: "", place: pl ? { ...pl } : null, wait: pl ? "" : "place", miss: "" }; }
    if (c === "+") return { v: "", places: tour(d.to), wait: "", miss: "" };
    return { v: d.to, wait: "", miss: "" };
  }
  function reward(d, items) {
    const rw = []; let miss = "";
    if (d.sickle) rw.push({ t: "sickle", n: d.sickle });
    if (d.hp) rw.push({ t: "hp", n: d.hp });
    if (d.dp) rw.push({ t: "dp", n: d.dp });
    if (d.item) { const id = find(items, ITEMS[d.item[0]]); if (id) rw.push({ t: "item", id, n: d.item[1] }); else miss = ITEMS[d.item[0]].id; }
    return { rw, miss };
  }
  /** ใส่ภารกิจที่ยังไม่เคยใส่ + ลองหาไอเท็มที่ขาดอีกครั้ง */
  function setup() {
    const items = list("items");
    if (!items.length) return { error: "Portkey_Bag is not ready (no items). Try again in a moment." };
    const S = P().seen, out = { added: 0, same: 0, fixed: 0, held: 0, total: QUESTS.length };
    for (const d of QUESTS) {
      const old = S[d.key] ? QDB.list[S[d.key]] : null;
      if (S[d.key]) {
        if (old && old.wait === "item") { const t = target(d, items); if (!t.wait) { old.cond.v = t.v; old.on = true; delete old.wait; out.fixed++; } }
        if (old && old.missRw) { const r = reward(d, items); if (!r.miss) { old.rw.push(r.rw[r.rw.length - 1]); delete old.missRw; out.fixed++; } }
        continue;
      }
      const G = GROUPS[d.grp], twin = Object.values(QDB.list).find((q) => q.kind === G.kind && !q.lesson && norm(q.name) === norm(d.name));
      if (twin) { S[d.key] = twin.id; out.same++; continue; }   // แอดมินสร้างชื่อนี้ไว้เองแล้ว
      const t = target(d, items), r = reward(d, items);
      const q = x.cleanQuest({ ...G, name: d.name, cond: { type: d.type, v: t.v, n: d.n, place: t.place, places: t.places }, rw: r.rw, on: !t.wait && !HOLD(d) });
      Object.assign(q, { id: `q${QDB.seq++}`, by: "", at: Date.now(), pk: d.key, grp: d.grp });
      if (t.wait) q.wait = t.wait;
      if (HOLD(d)) q.hold = true;
      if (r.miss) q.missRw = r.miss;
      QDB.list[q.id] = q; S[d.key] = q.id; out.added++;
    }
    if (P().v !== 4) {   // v3.1.0 ครั้งเดียว: "หลงทางในปราสาท" เป็น 3 ที่ (แอดมินเปลี่ยนเงื่อนไขเองแล้ว = ไม่แตะ)
      for (const { d, q } of presets()) if (d.to[0] === "+" && q.cond.type === "place" && !q.cond.places) {
        const on = q.on !== false || q.wait === "place"; q.cond = x.cleanQuest({ kind: "solo", cond: { type: "place", places: tour(d.to) } }).cond; delete q.wait; q.on = on; out.tour = true;
      }
    }
    if (!(P().v >= 3)) {   // ครั้งเดียว: พักข้อตามจุดที่ใส่ไว้ตั้งแต่ v2.0.0 (แอดมินเปิดกลับเองแล้วจะไม่ถูกปิดซ้ำ)
      for (const { d, q } of presets()) if (HOLD(d) && !q.hold && ["place", "online"].includes(q.cond.type)) { q.on = false; q.hold = true; out.held++; }
    }
    P().v = 4;
    return out;
  }
  const needUpdate = () => P().v !== 4 && Object.keys(P().seen).length > 0;
  const presets = () => QUESTS.map((d) => ({ d, q: QDB.list[P().seen[d.key]] })).filter((e) => e.q && e.q.pk === e.d.key);
  /** บันทึกจุด แล้วใส่ให้ทุกภารกิจของจุดนั้น */
  function setPlace(k, pos, r) {
    const D = PLACES[k];
    const pl = { x: pos.x, y: pos.y, z: pos.z, world: Number(pos.world) || 0, r: x.clampInt(r, 1, 500, D.r), label: D.th };
    P().places[k] = pl;
    let n = 0, opened = 0;
    for (const { d, q } of presets()) {
      if (d.to[0] === "+" && q.cond.places && d.to.slice(1).split(",").includes(k)) {   // แทนจุดเดิมของที่นี้
        const i = q.cond.places.findIndex((y) => y.area === k || (!y.area && y.label === D.th)); if (i >= 0) { q.cond.places[i] = { ...pl }; q.cond.place = q.cond.places[0]; n++; }
        continue;
      }
      if (d.to !== `!${k}` || q.cond.type !== d.type) continue;
      q.cond.place = { ...pl }; n++;
      if (q.wait === "place") { delete q.wait; if (!q.hold) { q.on = true; opened++; } }
    }
    return { n, opened, r: pl.r };
  }
  function status() {
    const all = presets();
    return { inBook: all.length, total: QUESTS.length, on: all.filter((e) => e.q.on !== false).length,
      held: all.filter((e) => e.q.hold && e.q.on === false).length,
      places: Object.keys(PLACES).filter((k) => !P().places[k] && (!all.length || all.some((e) => e.d.to === `!${k}` && !(e.q.hold && e.q.on === false)))), items: all.filter((e) => e.q.wait === "item").map((e) => (e.d.to[0] === "@" ? ITEMS[e.d.to.slice(1)].id : "food/drink category")), rewards: all.filter((e) => e.q.missRw).map((e) => e.q.missRw) };
  }
  /** แอดมินบันทึกภารกิจที่รออยู่: ครบแล้วเปิดให้เอง */
  function settle(q) {
    if (!q.wait) return false;
    const need = q.wait === "place" ? ["place", "online"].includes(q.cond.type) && !q.cond.place : ["fish", "farm", "brew", "buy", "give"].includes(q.cond.type) && !q.cond.v;
    if (need) return false;
    delete q.wait;
    if (q.hold && q.on === false) return false;   // พักไว้: ใส่จุดแล้วยังไม่เปิดเอง
    q.on = true;
    return true;
  }
  return { setup, needUpdate, setPlace, status, settle, find, places: PLACES, quests: QUESTS };
}
module.exports = { makePack };
