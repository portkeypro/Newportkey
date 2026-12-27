// =====================================================================
// Portkey_NPC: 🐸 กบแปลงร่าง (v1.5.0)
// กินช็อกโกแลตกบ = สุ่มเป็นสัตว์ตามน้ำหนักที่ตั้งไว้ ครบเวลากลับเป็นคนเอง
// - player.setAnimalForm({ species, color, gender, size }) = ทุกคนเห็น · null = คืนร่าง
// - รายชื่อ 65 แบบ ใช้ได้จริงกี่แบบดูจาก Player.animalForms() ของเซิร์ฟ
// - ค่าตั้งอยู่ที่ data/Portkey_NPC/forms.json · ร่างไม่บันทึก (ออกเกม = กลับเป็นคน)
// =====================================================================
const ITEM = "chocolate_frog", EFFECT = "frogForm", MENU = "pkfrog";
const NO_RIDE = "เป็นสัตว์อยู่ ขึ้นพาหนะไม่ได้";
const SEC = [5, 3600, 60], COOL = [0, 86400, 300], SIZE = [0.2, 3, 1];
// รูปสัตว์: สัตว์วิเศษใช้ชุดเดียวกับสมุดสัตว์เลี้ยง ที่เหลืออยู่ใน ui/img/forms · พาธไม่มี / นำหน้า (ใช้ได้ทั้ง fw://resources/ และหน้าแอดมิน)
const imgOf = (f) => (f.cat !== "beast" ? `Portkey_NPC/ui/img/forms/${f.id}.webp` : `sixski-pets/ui/img/${/Offspring$/.test(f.id) ? `pet_${f.id.replace("Offspring", "")}` : `pet_adult_${f.id}`}.webp`).replace(/[^/]+$/, (n) => n.toLowerCase());
const CATS = [["wild", "สัตว์ทั่วไป", "🦉"], ["beast", "สัตว์วิเศษ", "🐾"], ["enemy", "มอนสเตอร์", "👹"]];
// [รหัส, ชื่อไทย, อีโมจิ, น้ำหนักสุ่มเริ่มต้น]
const WILD = [["GreyCat", "แมวเทา", "🐈", 12], ["Owl", "นกฮูก", "🦉", 12], ["Hare", "กระต่ายป่า", "🐇", 10], ["Squirrel", "กระรอก", "🐿️", 10], ["Rat", "หนู", "🐀", 8], ["Toad", "คางคก", "🐸", 8],
  ["Deer", "กวาง", "🦌", 5], ["Sheep", "แกะ", "🐑", 5], ["Chicken", "ไก่", "🐔", 5], ["Cow", "วัว", "🐄", 4], ["Grouse", "ไก่ป่า", "🐓", 4], ["Kestrel", "เหยี่ยวเคสเตรล", "🐦", 3], ["GoldenEagle", "อินทรีทอง", "🦅", 2], ["Fish", "ปลา", "🐟", 1]];
const BEAST = [["Puffskein", "พัฟสกีน", "🟡"], ["Jobberknoll", "จ็อบเบอร์นอลล์", "🐦"], ["Fwooper", "ฟวูเปอร์", "🦜"], ["GiantPurpleToad", "คางคกม่วงยักษ์", "🐸"], ["Mooncalf", "มูนคาล์ฟ", "🌙"], ["Kneazle", "นีซเซิล", "🐱"],
  ["Diricawl", "ไดริคอล", "🦤"], ["Niffler", "นิฟเฟลอร์", "🦡"], ["Graphorn", "กราฟอร์น", "🦏"], ["Hippogriff", "ฮิปโปกริฟฟ์", "🦅"], ["Unicorn", "ยูนิคอร์น", "🦄"], ["Thestral", "เทสตรัล", "🐴"], ["Phoenix", "ฟีนิกซ์", "🔥"]];
const ENEMY = [["SpiderAccromantula", "อโครแมนทูลา", "🕷️"], ["SpiderVenomous", "แมงมุมพิษ", "🕷️"], ["SpiderVenomousBaby", "ลูกแมงมุมพิษ", "🕷️"], ["SpiderVenomousTank", "แมงมุมพิษตัวใหญ่", "🕷️"], ["SpiderVenomousSniper", "แมงมุมพิษยิงไกล", "🕷️"], ["SpiderVenomousSpitter", "แมงมุมพิษพ่นพิษ", "🕷️"],
  ["SpiderWoodlouse", "แมงมุมวูดเลาส์", "🕷️"], ["SpiderWoodlouseBaby", "ลูกแมงมุมวูดเลาส์", "🕷️"], ["SpiderWoodlouseTank", "แมงมุมวูดเลาส์ตัวใหญ่", "🕷️"], ["SpiderWoodlouseSniper", "แมงมุมวูดเลาส์ยิงไกล", "🕷️"], ["SpiderWoodlouseSpitter", "แมงมุมวูดเลาส์พ่นพิษ", "🕷️"],
  ["Troll_Forest", "โทรลล์ป่า", "👹"], ["Troll_River", "โทรลล์แม่น้ำ", "👹"], ["Troll_Mountain", "โทรลล์ภูเขา", "👹"], ["Troll_Armored", "โทรลล์ใส่เกราะ 1", "👹"], ["Troll_Armored_2", "โทรลล์ใส่เกราะ 2", "👹"], ["Troll_Armored_3", "โทรลล์ใส่เกราะ 3", "👹"],
  ["Wolf", "หมาป่า", "🐺"], ["WolfBlack", "หมาป่าดำ", "🐺"], ["WolfWhite", "หมาป่าขาว", "🐺"], ["AnimagusWolf", "หมาป่าแอนิเมจัส", "🐺"], ["DW_Wolf", "หมาป่า DW", "🐺"],
  ["Inferius", "อินเฟอไร", "🧟"], ["Dugbog_Marsh", "ดักบ็อกหนองน้ำ", "🐊"], ["Dugbog_Coast", "ดักบ็อกชายฝั่ง", "🐊"], ["Dugbog_Lake", "ดักบ็อกทะเลสาบ", "🐊"]];
const FORMS = [
  ...WILD.map(([id, th, em, w]) => ({ id, th, em, w, cat: "wild", on: id !== "Fish" })),   // ปลาเดินบนบกดูแปลก: ตั้งต้นปิด
  ...BEAST.flatMap(([id, th, em]) => [{ id, th, em, w: 1, cat: "beast", on: true }, ...(id === "Phoenix" ? [] : [{ id: `${id}Offspring`, th: `ลูก${th}`, em, w: 1, cat: "beast", on: true }])]),
  ...ENEMY.map(([id, th, em]) => ({ id, th, em, w: 0.1, cat: "enemy", on: true })),
];
const BY = new Map(FORMS.map((f) => [f.id, f]));
// ลายแมวปราสาท (ใส่ได้เฉพาะนีซเซิล: look "cat")
const CAT_COATS = [["Default", "เทา"], ["Variation1", "ดำ"], ["Variation2", "สามสี"], ["Variation3", "ส้ม"], ["Variation4", "วิเชียรมาศ"], ["Variation5", "โซมาลี"], ["Variation6", "ลายจุด"], ["Variation7", "ลายทาง"], ["Variation8", "กระดองเต่า"], ["Variation9", "เตอร์กิชแวน"]];

/** env: ตัวช่วยจาก main.js + PlayerClass / Fx ของ ArcaneMP (null = เซิร์ฟไม่มี) + setTimeout, now */
module.exports = function createForms(env) {
  const { RES, readJson, writeJson, file, num, all, send, chat, log, err, posOf, host, apiOf, nameOf, subOf, refresh, PlayerClass, Fx, setTimeout, now } = env;
  const round1 = (v) => Math.round(v * 10) / 10;

  // ---------------- ค่าตั้ง ----------------
  function cleanOne(f, r) {
    r = r && typeof r === "object" ? r : {};
    const sec = Number(r.sec) > 0 ? Math.round(num(r.sec, SEC[0], SEC[1], 0)) : 0;   // 0 = ใช้เวลารวม
    return { on: typeof r.on === "boolean" ? r.on : f.on, w: round1(num(r.w ?? f.w, 0, 1000, f.w)), sec, color: /^(cat:)?[A-Za-z0-9_]{1,40}$/.test(String(r.color || "")) ? String(r.color) : "",
      gender: ["male", "female"].includes(r.gender) ? r.gender : "", size: Math.round(num(r.size ?? 1, SIZE[0], SIZE[1], 1) * 100) / 100 };
  }
  function clean(r) {
    r = r && typeof r === "object" ? r : {};
    const list = r.list && typeof r.list === "object" ? r.list : {};
    return { on: r.on !== false, sec: Math.round(num(r.sec ?? SEC[2], ...SEC)), cool: round1(num(r.cool ?? COOL[2], ...COOL)), human: r.human !== false, slow: r.slow !== false, noDungeon: r.noDungeon !== false,
      list: Object.fromEntries(FORMS.map((f) => [f.id, cleanOne(f, list[f.id])])) };
  }
  let cfg = clean(readJson(file, {}));
  const save = () => { try { writeJson(file, cfg); } catch (e) { console.error(`[${RES}] save forms: ${e.message}`); } };

  // ---------------- สัตว์ที่เซิร์ฟนี้ใช้ได้ ----------------
  let info = null;   // id -> { colors: [id] } · null = เซิร์ฟไม่มีคำสั่งนี้
  function scan() {
    info = null;
    try {
      if (!PlayerClass || typeof PlayerClass.animalForms !== "function") return;
      info = new Map(PlayerClass.animalForms().map((x) => [String(x.id), { colors: (Array.isArray(x.colors) ? x.colors : []).map((c) => [String(c.id), !!c.effect]) }]));
    } catch (e) { console.warn(`[${RES}] animalForms: ${e.message}`); }
  }
  const usable = (id) => !!info && info.has(id);
  const pool = () => FORMS.filter((f) => usable(f.id) && cfg.list[f.id].on && cfg.list[f.id].w > 0);
  function roll(list) {
    const sum = list.reduce((t, f) => t + cfg.list[f.id].w, 0);
    let r = Math.random() * sum;
    for (const f of list) { r -= cfg.list[f.id].w; if (r < 0) return f; }
    return list[list.length - 1] || null;
  }

  // ---------------- แปลงร่าง / คืนร่าง ----------------
  const active = new Map();   // player.id -> { p, id, until, dmg }
  const cools = new Map();    // บัญชีตัวละคร -> เวลาที่กลับเป็นคน (เวลาพักคิดจากค่าปัจจุบัน แก้แล้วมีผลทันที)
  const riding = new Set();   // player.id ที่ขี่ไม้กวาด / พาหนะอยู่ (ฝั่งผู้เล่นบอก)
  const keyOf = (p) => {   // ผูกกับตัวละคร ไม่ใช่ player id ที่เปลี่ยนทุกครั้งที่เข้าเกม
    try { const B = apiOf("Portkey_Bag"), k = B && typeof B.accountKey === "function" && B.accountKey(p); if (k) return String(k); } catch { /* ใช้บัญชี */ }
    return String(p.accountId || p.nickname || "");
  };
  const tell = (p, m, ok = true) => { try { const h = host(); if (h) return h.notify(p, m, ok); } catch { /* ไม่เป็นไร */ } };
  const isDown = (p) => {
    try { if (typeof p.isDead === "function" && p.isDead()) return true; } catch { /* ไม่มี */ }
    try { const h = apiOf("sixski-hud"); return !!(h && typeof h.isDown === "function" && h.isDown(p)); } catch { return false; }
  };
  const isRiding = (p) => riding.has(p.id) || (() => { try { return typeof p.beastSeat === "function" && !!p.beastSeat(); } catch { return false; } })();
  // v1.5.1 เป็นสัตว์อยู่ห้ามขี่: ให้ลง (ยังเป็นสัตว์ต่อ) · ไม้กวาดกับพาหนะของเกมลงที่ฝั่งผู้เล่น
  function getOff(p) {
    try {
      const s = typeof p.beastSeat === "function" && p.beastSeat(); if (!s || !s.beast) return;
      if (s.seat === "passenger") s.beast.setPassenger(null); else s.beast.dismount();
      tell(p, NO_RIDE, false);
    } catch (e) { console.warn(`[${RES}] frog dismount: ${e.message}`); }
  }
  const inDungeon = (p) => { const at = posOf(p); return !!at && at.areaId !== "Overland"; };
  const POOF = "/Game/VFX/Niagara/Basic/Dust/VFX_NS_Dust_Poof_Omni_Generic.VFX_NS_Dust_Poof_Omni_Generic";
  let fxN = 0;
  function poof(p) {
    try {
      const at = posOf(p); if (!at || !Fx || typeof Fx.create !== "function") return;
      const key = `${RES}-frog-${++fxN}`;
      const e = Fx.create(key, POOF, { x: at.x, y: at.y, z: at.z, scale: 1, ttl: 2500, streamRange: 8000 });
      if (e && at.areaId !== "Overland" && typeof e.setVirtualWorld === "function") e.setVirtualWorld(0, at.areaId);
      setTimeout(() => { try { Fx.destroy(key); } catch { /* หมดเวลาเองแล้ว */ } }, 3000);
    } catch (e) { console.warn(`[${RES}] frog effect: ${e.message}`); }
  }
  const secOf = (id) => cfg.list[id].sec || cfg.sec;
  function pushForm(p) {
    const a = active.get(p.id); if (!a) return send(p, "pknpc:form", { on: false });
    const f = BY.get(a.id);
    send(p, "pknpc:form", { on: true, id: f.id, th: f.th, em: f.em, img: `fw://resources/${imgOf(f)}`, left: Math.max(0, a.until - now()), slow: cfg.slow });
  }
  /** แปลงเป็นสัตว์ คืน "" ถ้าสำเร็จ หรือข้อความที่บอกว่าทำไมไม่ได้ */
  function wear(p, id) {
    const c = cfg.list[id];
    const cat = c.color.startsWith("cat:") && id === "Kneazle", color = cat ? c.color.slice(4) : c.color;
    const form = { species: id, size: c.size, ...(cat ? { look: "cat" } : {}), ...(color ? { color } : {}), ...(c.gender ? { gender: c.gender } : {}) };
    try { p.setAnimalForm(form); } catch (e) {
      if (!color) return e.message;
      delete form.color; delete form.look;   // สีนี้ใช้ไม่ได้แล้ว (เกมอัปเดต) = ให้เกมสุ่มสี
      try { p.setAnimalForm(form); } catch (e2) { return e2.message; }
    }
    const old = active.get(p.id);
    let dmg = old ? old.dmg : 1;
    if (!old) { try { const d = Number(p.damageGivenMultiplier); if (Number.isFinite(d)) dmg = d; } catch { /* ใช้ 1 */ } }
    try { if (typeof p.setDamageGivenMultiplier === "function") p.setDamageGivenMultiplier(0); } catch { /* ไม่เป็นไร */ }
    active.set(p.id, { p, id, until: now() + secOf(id) * 1000, dmg });
    poof(p); pushForm(p); refresh();
    return "";
  }
  /** กลับเป็นคน · เวลาพักเริ่มนับตอนนี้ (เฉพาะคนที่กินกบ) */
  function back(p, why) {
    const a = active.get(p.id); if (!a) return false;
    active.delete(p.id);
    try { p.setAnimalForm(null); } catch (e) { console.warn(`[${RES}] back to human: ${e.message}`); }
    try { if (typeof p.setDamageGivenMultiplier === "function") p.setDamageGivenMultiplier(a.dmg); } catch { /* ไม่เป็นไร */ }
    if (a.ate) cools.set(keyOf(p), now());
    poof(p); pushForm(p); refresh();
    if (why) tell(p, why);
    return true;
  }
  // เหตุผลที่แปลงร่างตอนนี้ไม่ได้ (ใช้ทั้งกินกบและปุ่มลองของแอดมิน)
  function blocked(p) {
    if (!info || typeof p.setAnimalForm !== "function") return "เซิร์ฟนี้ยังแปลงเป็นสัตว์ไม่ได้ (ArcaneMP รุ่นเก่า)";
    if (isDown(p)) return "หมดสติอยู่ แปลงร่างไม่ได้";
    if (isRiding(p)) return "ลงจากพาหนะก่อน แล้วค่อยแปลงร่าง";
    return "";
  }
  /** กินไม่ได้เพราะอะไร ("" = กินได้) · กบไม่หาย */
  function refuse(p) {
    if (!cfg.on) return "ช่วงนี้กบยังไม่ออกฤทธิ์ (แอดมินปิดระบบไว้)";
    const b = blocked(p); if (b) return b;
    if (active.has(p.id)) return "ตอนนี้เป็นสัตว์อยู่แล้ว รอกลับเป็นคนก่อน";
    const t = cools.get(keyOf(p)), left = t === undefined ? 0 : t + cfg.cool * 1000 - now();
    if (left > 0) return `เพิ่งกลับเป็นคน กินได้อีกครั้งใน ${left < 1000 ? Math.ceil(left / 100) / 10 : Math.ceil(left / 1000)} วินาที`;
    if (cfg.noDungeon && inDungeon(p)) return "กินในดันเจียนไม่ได้";
    if (!pool().length) return "ยังไม่มีสัตว์ที่เปิดไว้ แจ้งแอดมินด้วย";
    return "";
  }
  /** กินกบ: สุ่มแล้วแปลงร่าง คืน "" = สำเร็จ */
  function eat(p) {
    const why = refuse(p); if (why) return why;
    let list = pool(), last = "";
    while (list.length) {   // ตัวที่เกมไม่ยอม = สุ่มใหม่จากตัวที่เหลือ
      const f = roll(list); last = wear(p, f.id);
      if (!last) {
        active.get(p.id).ate = true;
        tell(p, `🐸 คุณกลายเป็น${f.th}! กลับเป็นคนใน ${secOf(f.id)} วินาที${cfg.human ? " · พิมพ์ /human เพื่อกลับก่อนเวลา" : ""}`);
        log("morph", p, null, { frog: f.id });
        return "";
      }
      console.warn(`[${RES}] form ${f.id} refused: ${last}`);
      list = list.filter((x) => x !== f);
    }
    return "แปลงร่างไม่สำเร็จ ลองใหม่อีกครั้ง";
  }
  function tick() {
    for (const [pid, a] of [...active]) {
      const p = all().find((x) => x.id === pid);
      if (!p) { active.delete(pid); continue; }
      try { const d = Number(p.damageGivenMultiplier); if (d > 0) { a.dmg = d; p.setDamageGivenMultiplier(0); } } catch { /* ไม่เป็นไร */ }   // ระบบอื่นตั้งดาเมจใหม่ระหว่างเป็นสัตว์ (เช่น เลเวลอัป) = จำค่าใหม่ แล้วปิดต่อ
      let worn = true; try { if (typeof p.getAnimalForm === "function") worn = !!p.getAnimalForm(); } catch { /* ถือว่ายังอยู่ */ }
      if (a.until <= now()) back(p, "หมดฤทธิ์กบ กลับเป็นคนแล้ว");
      else if (!worn) back(p, "");
      else if (isDown(p)) back(p, "หมดสติ จึงกลับเป็นคน");
      else getOff(p);
      if (!active.has(pid)) continue;
      if (a.ate && cfg.noDungeon && inDungeon(p)) back(p, "เข้าดันเจียน จึงกลับเป็นคน");
    }
    for (const [k, t] of cools) if (t + cfg.cool * 1000 <= now()) cools.delete(k);
  }

  // ---------------- กระเป๋า: ไอเทมช็อกโกแลตกบ + ผล "🐸 สุ่มแปลงร่าง" ----------------
  const bag = () => { const b = apiOf("Portkey_Bag"); return b && typeof b.take === "function" ? b : null; };
  let bagOk = false;
  const menu = {
    list: (p, itemId) => (itemId === ITEM ? [{ key: "eat", name: "🐸 กินแล้วแปลงร่าง" }] : []),
    run(p, itemId) {
      const B = bag(); if (itemId !== ITEM || !B || !(B.count(p, ITEM) > 0)) return;
      const why = eat(p); if (why) { tell(p, why, false); return; }
      B.take(p, ITEM, 1);
      try { B.closeBag(p); } catch { /* ไม่เป็นไร */ }
    },
  };
  const effect = {
    type: EFFECT, label: "สุ่มแปลงร่างเป็นสัตว์", icon: "🐸", resource: RES, fields: [],
    check: (p) => refuse(p) || null,
    run(p, e, ctx) {
      const why = eat(p); if (!why) return;
      tell(p, why, false);
      try { if (ctx && ctx.itemId) bag().give(p, ctx.itemId, 1); } catch { /* ไม่เป็นไร */ }   // แปลงไม่สำเร็จ = คืนของ
    },
  };
  function registerBag() {
    const B = bag(); if (!B) { bagOk = false; return false; }
    try {
      B.ensureItem(ITEM, { label: "ช็อกโกแลตกบ", icon: "🐸", image: `fw://resources/${RES}/ui/img/chocolate_frog.webp`, category: "food", weight: 1, maxStack: 10, desc: "กินแล้วสุ่มกลายเป็นสัตว์ชั่วคราว · พิมพ์ /human เพื่อกลับเป็นคน" });
      B.registerItemMenu(MENU, menu);
      B.registerEffect(effect);
      bagOk = true;
    } catch (e) { bagOk = false; console.warn(`[${RES}] register frog: ${e.message}`); }
    return bagOk;
  }

  // ---------------- หน้าแอดมิน ----------------
  function state() {
    return { api: !!info, bag: bagOk, item: ITEM, on: cfg.on, sec: cfg.sec, cool: cfg.cool, human: cfg.human, slow: cfg.slow, noDungeon: cfg.noDungeon, lim: { sec: SEC, cool: COOL, size: SIZE },
      cats: CATS.map(([k, label, icon]) => ({ k, label, icon })), coats: CAT_COATS.map(([id, th]) => [`cat:${id}`, `แมวปราสาท: ${th}`]),
      list: FORMS.map((f) => ({ id: f.id, th: f.th, em: f.em, img: imgOf(f), cat: f.cat, ok: usable(f.id), colors: usable(f.id) ? info.get(f.id).colors : [], ...cfg.list[f.id] })),
      now: [...active.values()].map((a) => ({ pid: a.p.id, name: nameOf(a.p), sub: subOf(a.p), id: a.id, th: BY.get(a.id).th, em: BY.get(a.id).em, left: Math.max(0, a.until - now()) })) };
  }
  const acts = {
    formSet(a, d) {
      const f = BY.get(String(d.id || "")); if (!f) return err("ไม่รู้จักสัตว์นี้");
      const c = cfg.list[f.id], patch = {};
      for (const k of ["on", "w", "sec", "color", "gender", "size"]) if (d[k] !== undefined) patch[k] = d[k];
      if (patch.w !== undefined && (String(patch.w).trim() === "" || !Number.isFinite(Number(patch.w)))) return err("ใส่น้ำหนักสุ่มเป็นตัวเลข");
      if (patch.sec !== undefined && String(patch.sec).trim() !== "" && !(Number(patch.sec) >= 0)) return err("ใส่เวลาเป็นตัวเลข");
      if (patch.size !== undefined && !(Number(patch.size) > 0)) return err("ใส่ขนาดเป็นตัวเลข");
      cfg.list[f.id] = cleanOne(f, { ...c, ...patch });
      save(); refresh(); log("morph", a, null, { frogSet: f.id, ...patch });
      const n = cfg.list[f.id];
      return `${f.th}: ${n.on ? `เปิด · น้ำหนัก ${n.w} · ${n.sec || cfg.sec} วินาที` : "ปิด"}`;
    },
    formCat(a, d) {
      const c = CATS.find(([k]) => k === d.cat); if (!c) return err("ไม่รู้จักหมวดนี้");
      for (const f of FORMS) if (f.cat === c[0]) cfg.list[f.id].on = !!d.on;
      save(); refresh(); log("morph", a, null, { frogCat: c[0], on: !!d.on });
      return `${d.on ? "เปิด" : "ปิด"}${c[1]}ทั้งหมวดแล้ว`;
    },
    frogSet(a, d) {
      for (const k of ["sec", "cool"]) if (d[k] !== undefined && (String(d[k]).trim() === "" || !Number.isFinite(Number(d[k])))) return err("ใส่เป็นตัวเลข (วินาที)");
      const patch = {}; for (const k of ["on", "sec", "cool", "human", "slow", "noDungeon"]) if (d[k] !== undefined) patch[k] = ["sec", "cool"].includes(k) ? Number(d[k]) : !!d[k];
      cfg = clean({ ...cfg, ...patch });
      save(); refresh(); for (const x of active.values()) pushForm(x.p); log("morph", a, null, patch);
      return `บันทึกแล้ว · มีผล ${cfg.sec} วินาที · พัก ${cfg.cool} วินาที`;
    },
    formTry(a, d) {
      const f = BY.get(String(d.id || "")); if (!f) return err("ไม่รู้จักสัตว์นี้");
      const b = blocked(a); if (b) return err(b);
      if (!usable(f.id)) return err("เซิร์ฟนี้ยังไม่มีสัตว์ตัวนี้");
      const why = wear(a, f.id); if (why) return err(`แปลงไม่ได้: ${why}`);
      active.get(a.id).ate = false;
      return `ลองเป็น${f.th} ${secOf(f.id)} วินาที`;
    },
    formBack(a, d) {
      const t = all().find((x) => String(x.id) === String(d.target)); if (!t) return err("ไม่พบผู้เล่นนี้ (อาจออกไปแล้ว)");
      if (!back(t, t === a ? "" : "แอดมินคืนร่างให้คุณแล้ว")) return err("ผู้เล่นนี้เป็นคนอยู่แล้ว");
      log("morph", a, t, { frog: "(คืนร่าง)" });
      return `คืนร่างให้ ${nameOf(t)} แล้ว`;
    },
  };

  // ---------------- คำสั่งแชท ----------------
  function human(p) {
    const a = active.get(p.id);
    if (!a) return chat(p, "You are already human.");
    if (a.ate && !cfg.human) return chat(p, "Turning back early is turned off. Wait for the timer.");
    back(p, "กลับเป็นคนแล้ว"); chat(p, "You are human again.");
  }
  function lines(p) {
    const a = active.get(p.id), n = info ? FORMS.filter((f) => usable(f.id)).length : 0;
    return [`Frog: ${cfg.on ? "ON" : "OFF"} · animals usable ${n}/${FORMS.length} · in the draw ${pool().length} · animal API ${info ? "OK" : "MISSING"} · bag ${bagOk ? "OK" : "MISSING"}`,
      `Time ${cfg.sec}s · rest ${cfg.cool}s · you are ${a ? `${a.id}, ${Math.ceil((a.until - now()) / 1000)}s left` : "human"} · can eat now: ${refuse(p) ? "no" : "yes"}`];
  }

  return {
    ITEM, EFFECT, FORMS, state, acts, lines, human, tick, back, registerBag, pushForm,
    start() { scan(); registerBag(); },
    bagReady: () => bagOk,
    bagGone() { bagOk = false; },
    setRiding(p, on) { if (on) riding.add(p.id); else riding.delete(p.id); if (on && active.has(p.id)) tell(p, NO_RIDE, false); },
    left(p) { const a = active.get(p.id); if (a && a.ate) cools.set(keyOf(p), now()); active.delete(p.id); riding.delete(p.id); },
    stop() {
      for (const a of [...active.values()]) back(a.p, "");
      const B = bag(); if (B) { try { B.unregisterItemMenu(MENU); B.unregisterEffect(EFFECT); } catch { /* ไม่เป็นไร */ } }
    },
    formOf: (p) => { const a = active.get(p.id); return a ? { id: a.id, th: BY.get(a.id).th, left: Math.max(0, a.until - now()) } : null; },
  };
};
