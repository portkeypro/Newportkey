// portkey_models v1.0.26 — ที่เก็บไฟล์โมเดล (paks) + คำสั่งเช็กไฟล์ชุด /dresscheck1 /dresscheck2 /dresscheck3 (ชื่อเดิม /vestcheck /setcheck ใช้ได้) · หุ่นชุดผู้ชาย /maleshow
const VERSION = "1.0.26";
/** ให้ระบบอื่นเช็กว่าไฟล์โมเดลเป็นรุ่นไหน (เช่น /rosecheck ของ Portkey_Bag) */
Exports.register("api", { version: VERSION });

// /dresscheck3 (v1.0.24): ชุดกั๊กแขนยาว + ถุงน่อง (วางทับชุด Outfit_054 หญิง · ชาย = เสื้อไหมพรมเดิมของเกม)
// /dresscheck1 /vestcheck: ชุดกั๊กลายทาง ชุดฤดูร้อนแขนสั้น (วางทับชุด Outfit_076 · v1.0.23 มีทั้งตัวละครหญิงและชาย)
// แชทในเกมไม่มีฟอนต์ไทย ข้อความเป็นภาษาอังกฤษ
const HOUSES = ["Gryffindor", "Hufflepuff", "Ravenclaw", "Slytherin"], WAIT = 15000;
const asked = new Map(); // player.id → { at: เวลาที่ถาม, m: ตัวละครชาย, n: ชุดที่ } ใช้แค่ตอนรอคำตอบไม่กี่วินาที ไม่เก็บ
const say = (p, text, ok = true) => { try { Chat.sendToPlayer(p, text, { author: "Vest check", color: ok ? 0xe0b04fff : 0xe06b6bff }); } catch (e) { console.warn(`[portkey_models] chat: ${e && e.message}`); } };
const ONE = { 1: ["076", /^Outfit_076(_|$)/i], 3: ["054", /^Outfit_054(_|$)/i] }, ONE_CMD = { vestcheck: 1, dresscheck1: 1, dresscheck3: 3 };
/** ใส่ชุดตัวแทนที่โชว์หน้าตานี้อยู่ (Portkey_Clothes) → รหัสหน้าตา */
function lookOf(p, rx) {
  try { const r = (p.inventory.list() || []).find((x) => x && x.equipped && rx.test(String(x.appearanceOverride || ""))); return r ? String(r.appearanceOverride) : ""; } catch { return ""; }
}
/** รหัสชุดที่ใส่อยู่ ("" = ไม่ได้ใส่, null = อ่านไม่ได้) */
function outfitOf(p) {
  try { const m = p.gear.equipped() || {}, k = Object.keys(m).find((x) => x.toLowerCase() === "outfit"); return k && m[k] && m[k].itemId ? String(m[k].itemId) : ""; } catch { return null; }
}
Events.on("chatCommand", (player, message, command) => {
  const n = ONE_CMD[String(command || "").toLowerCase()]; if (!n) return;
  const [num, rx] = ONE[n], worn = outfitOf(player), id = rx.test(worn || "") ? worn : lookOf(player, rx) || worn, on = rx.test(id || ""), house = String(player.house || ""), boy = player.gender === "male";
  say(player, `portkey_models v${VERSION}`);
  say(player, id === null ? "Outfit: could not read it" : on ? `Outfit: ${id} OK` : `Outfit: ${id || "none"} -> wear Outfit ${num} to see the vest`, on);
  say(player, HOUSES.includes(house) ? `House: ${house} (the vest should be in this colour)` : "House: none -> the vest shows in Gryffindor red", HOUSES.includes(house));
  asked.set(player.id, { at: Date.now(), m: boy, n });
  player.emit("pkmodels:vest", JSON.stringify({ m: boy, n }));
});
Events.onClient("pkmodels:vest", (player, raw) => {
  const t = asked.get(player.id); if (!t || Date.now() - t.at > WAIT) return;
  asked.delete(player.id);
  let d = raw; if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = null; } }
  const loaded = !!(d && d.ok === true);
  if (d && d.err === true) return say(player, "Files: could not test on your PC, send a picture", false);
  if (loaded && t.n === 3 && t.m) say(player, "Files: the game's own winter sweater for boys stands in front of you for 20 seconds (dress 3 is a girls' dress). A knitted sweater with a normal pattern = new files OK. A broken or stretched pattern = send a picture");
  else if (loaded && t.n === 3) say(player, "Files: a model stands in front of you for 20 seconds (its colours are not the real ones). Vest dress with LONG sleeves, a knee-length skirt and strap shoes = new files OK. A winter sweater = old files, restart the game");
  else if (loaded && t.m) say(player, "Files: a boys' model stands in front of you for 20 seconds. Red striped vest with a crest, short sleeves, PLAIN shorts above the knee, black lace-up shoes = new files OK. Striped shorts or a blue swirl vest = old files, restart the game");
  else if (loaded) say(player, "Files: a model stands in front of you for 20 seconds. Red vest dress with SHORT sleeves, 5 buttons on each side, a knee-length skirt, short socks in the house colour and black strap shoes = new files OK. Long sleeves or no socks = old files, restart the game");
  else say(player, "Files: NOT loaded -> leave the game and join again", false);
});
// v1.0.18 /setcheck (= /dresscheck2): ชุดเอี๊ยม + ผ้าคลุมไหล่ + เบเรต์ (วางทับ Outfit_106 / Back_006 / Head_046 · v1.0.22 มีทั้งตัวละครหญิงและชาย)
const SET = [["Outfit", /^Outfit_106(_|$)/i, "Dress", "Outfit 106"], ["Back", /^Back_006(_|$)/i, "Cape", "Back 006"], ["Head", /^Head_046(_|$)/i, "Beret", "Head 046"]];
const HAIR_TIP = "Hair: with the beret on, your hairstyle should stay the same. Hair that turns flat, or a brown band behind the hat = old files, restart the game"; // v1.0.26
const askedSet = new Map(); // player.id → เวลาที่ถาม ใช้แค่ตอนรอคำตอบ
/** ชิ้นที่ใส่อยู่ช่องนั้น นับชุดตัวแทนที่โชว์หน้าตานี้ด้วย · null = อ่านไม่ได้ */
function wornOf(p, slot, rx) {
  try {
    const m = p.gear.equipped() || {}, k = Object.keys(m).find((x) => x.toLowerCase() === slot.toLowerCase()), id = k && m[k] && m[k].itemId ? String(m[k].itemId) : "";
    if (rx.test(id)) return id;
    let r = null; try { r = (p.inventory.list() || []).find((x) => x && x.equipped && rx.test(String(x.appearanceOverride || ""))); } catch { /* รุ่นเก่า */ }
    return r ? String(r.appearanceOverride) : id;
  } catch { return null; }
}
Events.on("chatCommand", (player, message, command) => {
  if (!["setcheck", "dresscheck2"].includes(String(command || "").toLowerCase())) return;
  const house = String(player.house || "");
  say(player, `portkey_models v${VERSION}`);
  for (const [slot, rx, en, want] of SET) { const id = wornOf(player, slot, rx), on = rx.test(id || ""); say(player, `${en}: ${id === null ? "could not read it" : on ? `${id} OK` : `${id || "none"} -> wear ${want}`}`, on); }
  say(player, HOUSES.includes(house) ? `House: ${house} (the set should be in this colour)` : "House: none -> the set shows in Gryffindor red", HOUSES.includes(house));
  askedSet.set(player.id, { at: Date.now(), m: player.gender === "male" });
  player.emit("pkmodels:set", JSON.stringify({ m: player.gender === "male" }));
});
Events.onClient("pkmodels:set", (player, raw) => {
  const t = askedSet.get(player.id); if (!t || Date.now() - t.at > WAIT) return;
  askedSet.delete(player.id);
  let d = raw; if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = null; } }
  if (!d || d.err === true || !Array.isArray(d.ok)) return say(player, "Files: could not test on your PC, send a picture", false);
  const bad = SET.filter((_, i) => d.ok[i] !== true).map((x) => x[2]);
  if (bad.length) return say(player, `Files: NOT loaded: ${bad.join(", ")} -> leave the game and join again`, false);
  say(player, HAIR_TIP);
  if (t.m) return say(player, "Files: 3 boys' models stand in front of you for 20 seconds (their colours are not the real ones). Plain vest with a crest over a shirt and tie, tartan ankle-length trousers + short all-black open cape with one raised line along the edge, a thin chain with a small hanging crest, and a full-width house crest right below it + plain round beret = new files OK. A narrow squeezed crest near the arm, a tartan edge on the cape, a coat or a long cape = old files, restart the game");
  say(player, "Files: 3 models stand in front of you for 20 seconds (their colours are not the real ones). Knee-length tartan skirt dress, hem level all around, with a crest on the shirt + short cape with a big bow and the crest at chest height (beside the bow) + plain round beret = new files OK. A skirt longer at the back, a long old dress or a long cape = old files, restart the game");
});
// v1.0.19 /maleshow: หุ่นใส่ชุดผู้ชาย 4 บ้าน ยืนเรียงตรงหน้า 5 นาที ให้เดินดูรอบตัวได้ (ทุกคนแถวนั้นเห็น) · /maleshow off เก็บ
const SHOW = [["G", 0], ["H", 1], ["R", 2], ["S", 3]], SHOW_SEC = 300, FLAT = "/Game/Portkey/Shared/T_Flat_MROA.T_Flat_MROA";
const HAT_MAT = "/Game/RiggedObjects/Props/SortingHat/Materials/MI_SortingHat.MI_SortingHat"; // วัสดุของเกมที่เปลี่ยนรูปได้ (แบบเดียวกับของถือใน Portkey_Bag)
const shows = new Map(); let showSeq = 0; // player.id → รหัสหุ่นที่เรียกไว้ ใช้แค่ตอนโชว์ ไม่เก็บ
const canShow = (p) => { try { const a = Exports.get("sixski-admin", "api"); return !!(a && a.can(p, "Portkey_Clothes.manage")); } catch { return false; } };
/** เก็บหุ่นของคนนี้ · คืนว่ามีให้เก็บไหม */
function hideShow(id) { const keys = shows.get(id) || []; shows.delete(id); for (const k of keys) { try { WorldObject.destroy(k); } catch { /* หมดเวลาไปแล้ว */ } } return keys.length > 0; }
Events.on("chatCommand", (player, message, command, args) => {
  if (String(command || "").toLowerCase() !== "maleshow") return;
  const tell = (t, ok) => say(player, `maleshow: ${t}`, ok);
  if (!canShow(player)) return tell("for admins only", false);
  const arg = String((Array.isArray(args) ? args[0] : String(message || "").replace(/^\s*\/?maleshow\b/i, "").trim()) || "").toLowerCase(), had = hideShow(player.id);
  if (arg === "off") return tell(had ? "removed" : "nothing to remove");
  let at = null; try { at = player.location(); } catch { /* ยังไม่พร้อม */ }
  if (!at || ![at.x, at.y, at.z].every(Number.isFinite)) return tell("could not read where you stand, try again", false);
  const yaw = Number(at.yaw) || 0, a = yaw * Math.PI / 180, area = String(at.areaId || "Overland"), world = Number(player.virtualWorld) || 0, keys = [], bad = [];
  for (const [h, i] of SHOW) {
    const n = `ManRobe${h}`, f = (k) => `/Game/Portkey/${n}/${k}.${k}`, side = (i - 1.5) * 120, key = `portkey_models-show-${++showSeq}`;
    try {
      // จุดของตัวละครสูงจากพื้นราว 90 ซม. หุ่นวัดจากพื้น · หน้าหุ่นอยู่ทาง -Y จึงลบ 90 ให้หันหาคนเรียก
      const o = WorldObject.create(key, f(`SK_${n}`), { x: at.x + Math.cos(a) * 280 - Math.sin(a) * side, y: at.y + Math.sin(a) * 280 + Math.cos(a) * side, z: at.z - 90, yaw: yaw - 90, collision: false, streamRange: 5000, ttl: SHOW_SEC, material: HAT_MAT });
      if (!o) throw new Error("create gave nothing");
      keys.push(key);
      if (area !== "Overland" || world) o.setVirtualWorld(world, area);
      for (const [k, tex] of [["Diffuse Map", f(`T_${n}_D`)], ["Normal Map", f(`T_${n}_N`)], ["MROA Map", FLAT]]) if (o.setMaterialParam(0, k, tex) === false) throw new Error(`${k} refused`);
    } catch (e) { bad.push(HOUSES[i]); console.warn(`[portkey_models] maleshow ${n}: ${e && e.message}`); }
  }
  if (keys.length) shows.set(player.id, keys);
  if (bad.length) tell(`FAILED: ${bad.join(", ")}`, false);
  if (keys.length) tell(`v${VERSION}, ${keys.length} mannequins stand in front of you for 5 minutes, walk around them. /maleshow off removes them. Nothing there or grey = leave the game and join again`);
});
Events.on("playerDisconnected", (player) => { asked.delete(player.id); askedSet.delete(player.id); hideShow(player.id); });
console.log(`[portkey_models] v${VERSION} ready`);
