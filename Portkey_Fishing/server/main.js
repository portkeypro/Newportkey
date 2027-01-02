// =====================================================================
// Portkey_Fishing (ฝั่งเซิร์ฟเวอร์)  v1.18.0 — ตกปลาด้วยการร่ายเวท
// - ยืนที่จุดตกปลา (แอดมินตั้งด้วย /fishspot) แล้วร่ายเวทอะไรก็ได้ = เหวี่ยงเบ็ด
// - รอ 5-15 วินาที ปลากินเหยื่อ → ร่ายอีกครั้งภายใน 3 วินาที = เกี่ยวเบ็ดติด · ร่ายก่อนปลากิน = ปลาตกใจหนี · ช้าไป = ปลาหลุด
// - v1.1.0 มินิเกมดึงปลา: หลอดแนวนอน ลากเมาส์ให้วงแสงครอบปลา จนแถบดึงเต็ม (เซิร์ฟสุ่มปลาเอง + เช็กเวลาเล่นกันโกง)
//   ได้ปลา = ปลาเด้งขึ้นจากน้ำในโลกเกม (WorldObject ทุกคนเห็น) + บนหน้าจอ · /fishleap ให้แอดมินลองดูท่าเด้ง
// - v1.2.0 เสียงตอนได้ปลา (สร้างเสียงในหน้า hud.html: น้ำกระเซ็น + เสียงกริ๊ง ปลาหายาก/ตำนานเสียงยาวขึ้น)
// - v1.2.0 เอฟเฟกต์ปลาเด้ง (Fx ทุกคนเห็น): น้ำกระเซ็นตอนโผล่ · ประกายตามทาง · แวบตอนถึงมือ · ปลาหายาก/ตำนานเพิ่มอีกชั้น
//   /fishfx ให้แอดมินลองเอฟเฟกต์ในเกมทีละตัว แล้วตั้งให้แต่ละจุด
// - v1.3.0 รูปปลาเหมือนจริงตัวกลม (ui/img/<itemId>.webp) ใช้ในกระเป๋า การ์ดได้ปลา และปลาเด้งบนจอ ไม่มีไฟล์ = ใช้อีโมจิ
// - v1.4.0 เหยื่อ 5 แบบ (ส่วนผสมยาในเกม) เหวี่ยงเบ็ด 1 ครั้งใช้ 1 ชิ้น ไม่มีเหยื่อ = เหวี่ยงไม่ได้ · ร้านขายเหยื่อ / ร้านรับซื้อปลา (NPC + แผงร้านของเกม กด E)
// - v1.18.0 ร้านและราคาทั้งหมดอยู่ที่หน้า 🏪 ร้านค้า (Portkey_Shop 1.14.0+) · ที่นี่เหลือการตกปลา
//   หน้า 🎣 ตกปลา ในเมนูแอดมิน (sixski-admin) จัดการจุดตกปลา เหยื่อ เวลา
// - คาถาโบนัส (ใครมีก็ใช้ได้): Revelio = ปลาหายากโผล่บ่อยขึ้น 30 วิ · Levioso = ตกเร็วแต่ได้ปลาธรรมดา
// - v1.17.0 ร่ายคาถาใส่ปลาที่ตกได้แล้วไม่มีผล (ไม่มีปลาแช่แข็ง ย่าง ไหม้แล้ว) · ปลาแสงจันทร์ตกได้เฉพาะกลางคืน 18:00-06:00 เวลาในเกม
// - ปลาเข้ากระเป๋า Portkey_Bag (หมวด 🎣 ปลา)
// - สถิติตกปลาผูกกับตัวละคร (บัญชี + ชื่อตัวละคร) ไม่ใช่เลข id ที่เซิร์ฟแจก
// - คำสั่งแชทเป็นภาษาอังกฤษ (แชทเกมไม่มีฟอนต์ไทย): /fishcheck /fishbag /fishsell /fishspot /fishspotdel /fishspots
// ข้อมูล: data\Portkey_Fishing\ (config.json, players.json)
// =====================================================================
const fs = require("fs");
const path = require("path");

const RES = "Portkey_Fishing";
const VERSION = "1.20.0";
// v1.10.0 ส่งสัญญาณภารกิจให้สมุดเวทมนตร์ (Portkey_Book) · ไม่มีสมุด = ไม่ทำอะไร
/** บอก rp-needs 1.9.0 ว่ากำลังทำงาน (หิวเร็วขึ้นตามกิจกรรม) */
function workFor(p, sec) { try { const n = Exports.get("rp-needs", "api"); if (n && typeof n.work === "function") n.work(p, sec); } catch { /* ไม่มี rp-needs ก็ตกปลาได้ */ } }
function questEvent(p, type, data) { try { const b = Exports.get("Portkey_Book", "api"); if (b && typeof b.event === "function") b.event(p, type, data); } catch { /* ไม่มีสมุด */ } }

// v1.7.2 กันโกง: คำสั่งจากเครื่องผู้เล่น (pkfish:*) ผ่านด่านนี้ก่อน · จำกัดความถี่ต่อคำสั่ง
// เกิน / ส่งค่าแปลก = แจ้งระบบเฝ้าระวังของ sixski-admin (1.10.0+) · ไม่มี = เขียน console
const guardApi = () => { try { const g = Exports.get("sixski-admin", "api"); return g && typeof g.report === "function" ? g : null; } catch { return null; } };
function watch(player, what, pts, detail) {
  const g = guardApi();
  try { if (g) return g.report(player, what, { res: RES, pts, detail }); } catch (e) { console.error(`[${RES}] watch report failed: ${e && e.message}`); }
  console.error(`[${RES}] WATCH ${(() => { try { return player.nickname; } catch { return "?"; } })()}: ${what}${detail ? ` (${detail})` : ""}`);
}
const RATE = { "pkfish:cast": [10, 10000], "pkfish:click": [10, 10000], "pkfish:baits": [10, 10000], "pkfish:fightEnd": [10, 10000] };
const rateSeen = new Map();
function rateOk(player, name) {
  const [max, ms] = RATE[name] || [60, 5000];
  const g = guardApi();
  try { if (g && typeof g.rate === "function") return g.rate(player, name, max, ms, { res: RES }); } catch (e) { console.error(`[${RES}] rate failed: ${e && e.message}`); }
  const k = `${player && player.id}|${name}`, t = Date.now(), a = (rateSeen.get(k) || []).filter((x) => x > t - ms); a.push(t); rateSeen.set(k, a);
  if (a.length === max + 1) watch(player, `ส่ง "${name}" ถี่ผิดปกติ`, 1);
  return a.length <= max;
}
function onClient(name, fn) {
  Events.onClient(name, (player, ...rest) => {
    try { if (!rateOk(player, name)) return; } catch (e) { console.error(`[${RES}] guard ${name} failed: ${e && e.message}`); }
    return fn(player, ...rest);
  });
}
const TICK_MS = 250;
const BAG = "Portkey_Bag";
const HOST = "sixski-admin";
const CATEGORY = { id: "fishing", label: "ปลา", icon: "🎣" };
const BAIT_CATEGORY = { id: "fishbait", label: "เหยื่อตกปลา", icon: "🪱" };
const PAGE_ID = "fishing";

// ---------------------------------------------------------------------
// ไฟล์ข้อมูล
// ---------------------------------------------------------------------
function findResDir() {
  const tries = [];
  try { if (typeof __dirname === "string") tries.push(path.resolve(__dirname, "..")); } catch { /* ไม่มี */ }
  tries.push(path.join(process.cwd(), "resources", RES));
  for (const d of tries) if (fs.existsSync(path.join(d, "package.json"))) return d;
  return tries[tries.length - 1];
}
const RES_DIR = findResDir();
const IMG_DIR = path.join(RES_DIR, "ui", "img");
const DATA_DIR = (typeof globalThis.__PKFISH_DATA_DIR === "string" && globalThis.__PKFISH_DATA_DIR) || path.join(path.resolve(findResDir(), "..", ".."), "data", RES);
const FILES = { config: path.join(DATA_DIR, "config.json"), players: path.join(DATA_DIR, "players.json") };
function readJson(file, fallback) {
  if (!fs.existsSync(file)) return fallback;
  try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); }
  catch (e) { console.error(`[${RES}] read ${path.basename(file)} failed (file kept, using defaults): ${e.message}`); return fallback; }
}
function writeJson(file, v) { fs.mkdirSync(path.dirname(file), { recursive: true }); const t = file + ".tmp"; fs.writeFileSync(t, JSON.stringify(v, null, 2)); fs.renameSync(t, file); }

// ---------------------------------------------------------------------
// ค่าตั้งต้น (แก้ได้ใน data\Portkey_Fishing\config.json แล้ว restart Portkey_Fishing)
// ---------------------------------------------------------------------
const TIERS = ["common", "rare", "legend"];
const TIER_EN = { common: "Common", rare: "Rare", legend: "LEGENDARY" };
// v1.17.0 ไม่มีปลาแช่แข็ง ย่าง ไหม้แล้ว: ลบไอเท็มออกจากคลัง ของที่ผู้เล่นมีอยู่กลายเป็นปลาสดจำนวนเท่าเดิม
const OLD_FORMS = ["_frozen", "_grilled", "_burnt"];
// v1.6.0 โมเดลปลาในเกม 3 แบบ (ปลาจากค่ายโทรลล์) · ปลาแต่ละชนิดใช้คนละแบบ (ตั้งในหน้าแอดมิน › 🪱 เหยื่อและปลา)
const TROLL_FISH = "/Game/Environment/Troll_Camps/Static_Meshes/SM_Troll_Camp_Fish_";
const FISH_MODELS = ["A", "B", "C"];
const fishModelPath = (letter) => `${TROLL_FISH}${letter}.SM_Troll_Camp_Fish_${letter}`;
const DEFAULT_FISH = [
  { id: "carp", label: "ปลาคาร์พ", en: "Carp", tier: "common", icon: "🐟" },
  { id: "perch", label: "ปลาเพิร์ช", en: "Perch", tier: "common", icon: "🐟" },
  { id: "trout", label: "ปลาเทราต์", en: "Trout", tier: "common", icon: "🐟" },
  { id: "eel", label: "ปลาไหล", en: "Eel", tier: "common", icon: "🐍" },
  { id: "pike", label: "ปลาไพค์", en: "Pike", tier: "rare", icon: "🐠" },
  { id: "salmon", label: "ปลาแซลมอน", en: "Salmon", tier: "rare", icon: "🐠" },
  { id: "goldfish", label: "ปลาทองเวทมนตร์", en: "Magic Goldfish", tier: "rare", icon: "🐠" },
  { id: "moonfish", label: "ปลาแสงจันทร์", en: "Moonfish", tier: "legend", icon: "🐡" },
  { id: "squidling", label: "ลูกหมึกยักษ์ทะเลสาบดำ", en: "Black Lake Squidling", tier: "legend", icon: "🦑" },
];
// v1.17.0 ปลากลางคืน: ตกได้เฉพาะ 18:00-06:00 ตามเวลาในเกม · อ่านเวลาไม่ได้ = ตกได้ตามปกติ
const NIGHT_FISH = ["moonfish"], NIGHT_FROM = 18 * 60, NIGHT_TO = 6 * 60;
// เหยื่อ (ส่วนผสมยาของเกม) · wait = ตัวคูณเวลารอปลา · rare / legend = ตัวคูณโอกาส · easy = มินิเกมง่ายขึ้น
const BAITS = [
  { id: "lacewing", label: "แมลงปีกลูกไม้", en: "Lacewing Flies", icon: "🪰", note: "เหยื่อพื้นฐาน" },
  { id: "flobber", label: "เมือกหนอนฟลอบเบอร์", en: "Flobberworm Mucus", icon: "🐛", note: "ปลากินเหยื่อเร็วขึ้น", wait: 0.5 },
  { id: "horklump", label: "น้ำฮอร์คลัมป์", en: "Horklump Juice", icon: "🍄", note: "มินิเกมง่ายขึ้น ปลาว่ายช้าลง", easy: true },
  { id: "leech", label: "น้ำปลิง", en: "Leech Juice", icon: "🩸", note: "ได้ปลาหายากบ่อยขึ้น", rare: 2.5 },
  { id: "murtlap", label: "หนวดเมิร์ทแลป", en: "Murtlap Tentacles", icon: "🐙", note: "ได้ปลาตำนานบ่อยขึ้น", rare: 1.5, legend: 4 },
];
const BAIT_BEST_FIRST = ["murtlap", "leech", "horklump", "flobber", "lacewing"];
const baitById = (id) => BAITS.find((b) => b.id === id) || null;
const baitItemOf = (id) => `bait_${id}`;
// v1.11.0 ผูกเหยื่อกับไอเท็มในกระเป๋า (แบบหน้าปรุงยา) · ยังไม่ผูก = ใช้ไอเท็ม bait_* เดิม
// ผูกแล้ว: ร้านขายไอเท็มที่ผูก · เหวี่ยงเบ็ดใช้ bait_* ที่เหลืออยู่ก่อน แล้วค่อยใช้ไอเท็มที่ผูก
const NO_LINK_CATS = ["potioning"]; // วัตถุดิบปรุงยา (Portkey_Potion) ห้ามผูก กันของปรุงยาถูกหักตอนตกปลา
const linkOf = (b) => { const v = config.bait.items && config.bait.items[b.id]; return typeof v === "string" ? v : ""; };
const baitItems = (b) => { const L = linkOf(b); return L && L !== baitItemOf(b.id) ? [baitItemOf(b.id), L] : [baitItemOf(b.id)]; };
const FX_DUST = "/Game/VFX/Niagara/Basic/Dust/VFX_NS_Dust_Poof_Omni_Generic.VFX_NS_Dust_Poof_Omni_Generic";
const FX_APPARITION = "/Game/VFX/Particles/Magic/Apparition/P_Apparition_In.P_Apparition_In";
const FX_LIST = [
  FX_DUST,
  FX_APPARITION,
  "/Game/VFX/Particles/Magic/Apparition/P_Apparition_Out.P_Apparition_Out",
  "/Game/VFX/Niagara/Basic/Water/VFX_NS_Water_Splash_Generic.VFX_NS_Water_Splash_Generic",
  "/Game/VFX/Niagara/Basic/Water/VFX_NS_Water_Splash_Small.VFX_NS_Water_Splash_Small",
  "/Game/VFX/Niagara/Basic/Water/VFX_NS_Water_Ripple.VFX_NS_Water_Ripple",
  "/Game/VFX/Niagara/Basic/Dust/VFX_NS_Dust_Poof_Omni_Small.VFX_NS_Dust_Poof_Omni_Small",
  "/Game/VFX/Niagara/Basic/Sparks/VFX_NS_Sparks_Generic.VFX_NS_Sparks_Generic",
];
const FX_SLOTS = ["splash", "trail", "hand", "rare"];
const isGamePath = (x) => /^\/Game\/[A-Za-z0-9_/.\-]+$/.test(String(x || ""));
const ANIM_FS = "/Game/Animation/Human/Stations/Silver/Hamlets/";
const HAND_KEY = "pkfish_fish";
// v1.7.0 ท่าระหว่างรอปลา (ท่าของเกม · วนสลับกันทุก swapMs)
const WAIT_STYLES = {
  looking: { label: "ส่องหาปลา (ท่าตกปลาของเกม)", anims: [`${ANIM_FS}HUM_STN_STND_FS_AccioFish_Looking_v01_anm.HUM_STN_STND_FS_AccioFish_Looking_v01_anm`, `${ANIM_FS}HUM_STN_STND_FS_AccioFish_Looking_v02_anm.HUM_STN_STND_FS_AccioFish_Looking_v02_anm`] },
  twirl: { label: "ตวัดไม้กายสิทธิ์ไปมา", anims: ["/Game/Animation/Human/Stations/Standing/HU_STN_STND_Freestanding_MagicSignTwirl_v02_anm.HU_STN_STND_Freestanding_MagicSignTwirl_v02_anm"] },
  off: { label: "ปิด (ยืนเฉย ๆ)", anims: [] },
};
const DEFAULT_CONFIG = {
  spots: [],
  spotRadiusM: 8,
  // v1.7.3 ป้าย "🎣 จุด · ร่ายเวทใส่น้ำเพื่อเหวี่ยงเบ็ด" โชว์ตอนเดินเข้าจุด แล้วจางหายเมื่อครบกี่วินาที · 0 = โชว์ตลอด
  hintFadeSec: 5,
  // เหยื่อ: need = ไม่มีเหยื่อเหวี่ยงเบ็ดไม่ได้ · items = เหยื่อที่ผูกกับไอเท็มในกระเป๋า { lacewing: "itemId" } (v1.11.0)
  // v1.18.0 ร้านและราคาอยู่ที่หน้า 🏪 ร้านค้า (Portkey_Shop) ที่เดียว
  bait: { need: true, items: {} },
  // v1.5.0 ล็อกขา: เหวี่ยงเบ็ดแล้วตัวละครถูกตรึงที่เดิม หันหน้าเข้าน้ำ จนจบ (กด X = เลิก) · false = ปิด (ถ้าตรึงแล้วร่ายเวทดึงปลาไม่ได้)
  lockLegs: true,
  // v1.7.0 ท่าระหว่างรอปลา: looking | twirl | off · swapMs = สลับท่าทุกกี่มิลลิวินาที
  waitAnim: { style: "looking", swapMs: 6000 },
  timing: { waitMin: 15, waitMax: 30, quickWaitMin: 6, quickWaitMax: 12, biteWindow: 3, afterCatch: 10, revelio: 30, castGap: 0.4 },
  chances: { common: 80, rare: 18, legend: 2 },
  revelioBoost: { rare: 2, legend: 3 },
  weight: 1,
  maxStack: 20,
  catchAnim: "/Game/Animation/Human/Stations/Silver/Hamlets/HUM_STN_STND_FS_AccioFish_v01_anm.HUM_STN_STND_FS_AccioFish_v01_anm",
  // มินิเกมดึงปลา: speed = ปลาว่ายกี่หลอด/วิ · turn = เปลี่ยนทิศทุกกี่วิ · zone = ความกว้างวงแสง (0-1) · gain/loss = แถบดึงเพิ่ม/ลดต่อวิ · dart = โอกาสพุ่งกระชาก
  minigame: {
    // v1.5.0 นานขึ้น: เริ่ม 15% · ครอบปลาไว้ตลอด ธรรมดา ~7 วิ หายาก ~10 วิ ตำนาน ~13 วิ (= (1 - start) / gain) · ให้เวลาสูงสุด 30 วิ
    on: true, secs: 30, start: 0.15, quickSecs: 20, quickSpeed: 0.6, quickGain: 2,
    common: { speed: 0.35, turnMin: 0.9, turnMax: 1.8, zone: 0.26, gain: 0.12, loss: 0.08, dart: 0 },
    rare: { speed: 0.6, turnMin: 0.4, turnMax: 1.0, zone: 0.21, gain: 0.085, loss: 0.1, dart: 0 },
    legend: { speed: 0.85, turnMin: 0.3, turnMax: 0.8, zone: 0.15, gain: 0.065, loss: 0.12, dart: 0.25 },
  },
  // ปลาเด้งขึ้นจากน้ำตอนได้ปลา: world = โมเดลปลาในโลกเกม (ทุกคนเห็น) · screen = ภาพปลาเด้งบนหน้าจอผู้ได้
  leap: { world: true, screen: true, sound: true, volume: 0.6, model: "/Game/Environment/Troll_Camps/Static_Meshes/SM_Troll_Camp_Fish_A.SM_Troll_Camp_Fish_A", aheadCm: 400, heightCm: 300, scale: 1.5, ms: 2500, hang: 0.8, pitch: 0, roll: 90, yawOff: 0, fly: true, stepMs: 33 },
  // v1.6.0 fly = ปลาลอยจากน้ำมาหาตัว (false = น้ำกระเซ็นแล้วปลาโผล่ในมือเลย) · stepMs = ขยับปลาทุกกี่มิลลิวินาที (น้อย = ลื่นขึ้น)
  // v1.6.0 ปลาในมือ (ของในมือแบบหมวก · ทุกคนเห็น) + ท่าตกปลา Accio ของเกม: in = ดึงปลาเข้ามือ · hold = ถือปลา (วน) · out = เก็บปลา
  // v1.13.0 น้ำในรางมินิเกมกระเพื่อม (แบบหลอดเลือด sixski-hud): แอดมินเปิด/ปิด แรง เร็ว ให้ทุกคน · /fishsway ปิดเฉพาะตัว
  water: { on: true, amp: 100, speed: 100 },
  // v1.13.0 เสียงแต่ละช่วง (ไฟล์จากคลังกลาง Portkey_Effects/ui/sounds) · file "" = ไม่มีเสียง · vol 0-100
  sounds: {
    cast: { file: "fish-splash-small.mp3", vol: 60 }, bite: { file: "ding.mp3", vol: 60 }, start: { file: "sound-effect-3007.mp3", vol: 70 },
    loop: { file: "water.mp3", vol: 25 }, in: { file: "pop.mp3", vol: 40 }, out: { file: "drip.mp3", vol: 40 },
    leap: { file: "fish-splash.mp3", vol: 80 }, win: { file: "sparkle.mp3", vol: 70 }, lose: { file: "sound-effect-3006.mp3", vol: 60 },
  },
  hand: {
    on: true, socket: "SKT_RightHandSocket", ms: 3000, scale: 1, x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0,
    in: `${ANIM_FS}HUM_STN_STND_FS_AccioFish_Tr_Base2Fish_anm.HUM_STN_STND_FS_AccioFish_Tr_Base2Fish_anm`, inMs: 700,
    hold: `${ANIM_FS}HUM_STN_STND_FS_AccioFish_v01_anm.HUM_STN_STND_FS_AccioFish_v01_anm`,
    out: `${ANIM_FS}HUM_STN_STND_FS_AccioFish_Tr_Fish2Base_anm.HUM_STN_STND_FS_AccioFish_Tr_Fish2Base_anm`, outMs: 900,
  },
  // v1.5.0 ms = เวลาปลาลอยจากน้ำถึงมือ · hang = ค้างกลางอากาศตอนอยู่สูงสุด (0 = ไม่ค้าง, 0.9 = ค้างนาน) · pitch/roll/yawOff = หมุนโมเดลปลา (องศา) ให้ตั้งตรง
  // เอฟเฟกต์ปลาเด้ง (path เอฟเฟกต์ของเกม · "" = ปิด): splash = ตอนโผล่จากน้ำ · trail = ตามทางที่ปลาลอย · hand = ตอนถึงตัว · rare = เพิ่มตอนได้ปลาหายาก/ตำนาน (ตำนานใหญ่กว่า)
  fx: { splash: FX_DUST, trail: "", hand: FX_APPARITION, rare: FX_APPARITION, scale: 1 },
  // รายชื่อให้ /fishfx วนลอง (2 ตัวแรกมีในเกมแน่นอน ตัวอื่นฉันเดาชื่อไว้ ไม่มีก็จะไม่ขึ้น) · เพิ่มเองด้วย /fishfx add <path>
  fxList: FX_LIST,
  // ชื่อคาถาที่เกมส่งมา (เทียบแบบมีคำนี้อยู่ในชื่อ ไม่สนตัวพิมพ์เล็กใหญ่)
  spells: { revelio: ["revelio"], levioso: ["levioso"] },
  fish: DEFAULT_FISH,
};
const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const str = (v, max, d = "") => (v == null ? d : String(v).slice(0, max));
const LINK_RX = /^[A-Za-z0-9_.:-]{1,64}$/;
function cleanSpot(s, i) {
  if (!s || !Number.isFinite(Number(s.x)) || !Number.isFinite(Number(s.y)) || !Number.isFinite(Number(s.z))) return null;
  return { id: str(s.id, 20) || `s${i + 1}`, name: str(s.name, 30) || `Spot ${i + 1}`, x: +s.x, y: +s.y, z: +s.z, r: num(s.r, 1, 100, 0) || undefined, yaw: Number.isFinite(Number(s.yaw)) && s.yaw !== null && s.yaw !== "" ? num(s.yaw, -720, 720, 0) : undefined };
}
function cleanFish(list) {
  const out = [], seen = new Set();
  for (const f of Array.isArray(list) ? list : []) {
    const id = str(f && f.id, 30).toLowerCase();
    if (!/^[a-z0-9_]{2,30}$/.test(id) || seen.has(id) || !TIERS.includes(f.tier)) continue;
    seen.add(id);
    const di = DEFAULT_FISH.findIndex((x) => x.id === id), auto = FISH_MODELS[(di >= 0 ? di : out.length) % FISH_MODELS.length];
    out.push({ id, label: str(f.label, 30) || id, en: str(f.en, 30) || id, tier: f.tier, icon: str(f.icon, 8) || "🐟", model: FISH_MODELS.includes(f.model) ? f.model : auto });
  }
  return out;
}
const bool = (v, d) => (typeof v === "boolean" ? v : d);
function cleanBait(b) {
  b = b && typeof b === "object" ? b : {};
  const it = b.items && typeof b.items === "object" ? b.items : {};
  return { need: bool(b.need, true), items: Object.fromEntries(BAITS.filter((x) => LINK_RX.test(String(it[x.id] || ""))).map((x) => [x.id, String(it[x.id])])) };
}
function cleanMinigame(m) {
  m = m && typeof m === "object" ? m : {};
  const D = DEFAULT_CONFIG.minigame, out = {
    on: bool(m.on, D.on), secs: num(m.secs, 3, 120, D.secs), start: num(m.start, 0.05, 0.95, D.start),
    quickSecs: num(m.quickSecs, 3, 120, D.quickSecs), quickSpeed: num(m.quickSpeed, 0.1, 5, D.quickSpeed), quickGain: num(m.quickGain, 0.1, 10, D.quickGain),
  };
  for (const t of TIERS) {
    const x = m[t] || {}, d = D[t];
    out[t] = { speed: num(x.speed, 0, 5, d.speed), turnMin: num(x.turnMin, 0.1, 10, d.turnMin), turnMax: num(x.turnMax, 0.1, 10, d.turnMax),
      zone: num(x.zone, 0.05, 0.9, d.zone), gain: num(x.gain, 0.01, 5, d.gain), loss: num(x.loss, 0, 5, d.loss), dart: num(x.dart, 0, 1, d.dart) };
    if (out[t].turnMax < out[t].turnMin) out[t].turnMax = out[t].turnMin;
  }
  return out;
}
function cleanLeap(l) {
  l = l && typeof l === "object" ? l : {};
  const D = DEFAULT_CONFIG.leap;
  const model = l.model === "" ? "" : (/^\/Game\/.+\..+$/.test(String(l.model || "")) ? String(l.model).slice(0, 300) : D.model);
  return { world: bool(l.world, D.world), screen: bool(l.screen, D.screen), sound: bool(l.sound, D.sound), volume: num(l.volume, 0, 1, D.volume), model, aheadCm: num(l.aheadCm, 50, 3000, D.aheadCm), heightCm: num(l.heightCm, 0, 2000, D.heightCm), scale: num(l.scale, 0.1, 10, D.scale), ms: num(l.ms, 300, 8000, D.ms),
    hang: num(l.hang, 0, 0.95, D.hang), pitch: num(l.pitch, -360, 360, D.pitch), roll: num(l.roll, -360, 360, D.roll), yawOff: num(l.yawOff, -360, 360, D.yawOff),
    fly: bool(l.fly, D.fly), stepMs: Math.round(num(l.stepMs, 16, 200, D.stepMs)) };
}
const SOUND_KEYS = ["cast", "bite", "start", "loop", "in", "out", "leap", "win", "lose"];
const SOUND_RX = /^(?:[A-Za-z0-9_.-]{1,80}\.(mp3|ogg|wav)|wwise:[A-Za-z0-9_]{1,120})$/;   // v1.20.0 + เสียงของเกม (wwise:<ชื่อ>) จากคลังเสียง
function cleanSounds(x) {
  const D = DEFAULT_CONFIG.sounds, o = x && typeof x === "object" ? x : {}, out = {};
  for (const k of SOUND_KEYS) {
    const v = o[k] && typeof o[k] === "object" ? o[k] : {};
    const f = v.file === "" ? "" : SOUND_RX.test(String(v.file || "")) ? String(v.file) : D[k].file;
    out[k] = { file: f, vol: Math.round(num(v.vol, 0, 100, D[k].vol)) };
  }
  return out;
}
// รายชื่อไฟล์เสียงในคลังกลาง (Portkey_Effects api.sounds() v2.1.3+) · ไม่มี = ใช้แค่ไฟล์ที่ตั้งไว้
function soundFiles() {
  let L = [];
  try { const E = Exports.get("Portkey_Effects", "api"); if (E && typeof E.sounds === "function") L = E.sounds({ game: true }) || []; } catch { L = []; }
  const out = (Array.isArray(L) ? L : []).filter((x) => x && SOUND_RX.test(String(x.file || ""))).map((x) => ({ file: String(x.file), name: String(x.name || x.file).slice(0, 60) }));
  for (const k of SOUND_KEYS) { const f = config.sounds[k].file; if (f && !out.some((x) => x.file === f)) out.push({ file: f, name: `📁 ${f}` }); }
  return out;
}
function cleanWater(w) {
  const D = DEFAULT_CONFIG.water; w = w && typeof w === "object" ? w : {};
  return { on: bool(w.on, D.on), amp: Math.round(num(w.amp, 20, 250, D.amp)), speed: Math.round(num(w.speed, 20, 250, D.speed)) };
}
// น้ำที่ผู้เล่นคนนี้เห็น: ปิดทั้งเซิร์ฟ หรือปิดเฉพาะตัว (/fishsway) = นิ่ง
const waterFor = (p) => { const W = config.water; return { on: !!W.on && !rec(p).swayOff, amp: W.amp, speed: W.speed }; };
function cleanHand(h) {
  h = h && typeof h === "object" ? h : {};
  const D = DEFAULT_CONFIG.hand, anim = (v, d) => (v === "" ? "" : isGamePath(v) ? String(v).slice(0, 300) : d);
  return {
    on: bool(h.on, D.on), socket: /^[A-Za-z0-9_]{1,64}$/.test(String(h.socket || "")) ? String(h.socket) : D.socket,
    ms: Math.round(num(h.ms, 500, 15000, D.ms)), scale: num(h.scale, 0.1, 10, D.scale),
    x: num(h.x, -200, 200, 0), y: num(h.y, -200, 200, 0), z: num(h.z, -200, 200, 0), pitch: num(h.pitch, -360, 360, 0), yaw: num(h.yaw, -360, 360, 0), roll: num(h.roll, -360, 360, 0),
    in: anim(h.in, D.in), inMs: Math.round(num(h.inMs, 0, 5000, D.inMs)), hold: anim(h.hold, D.hold), out: anim(h.out, D.out), outMs: Math.round(num(h.outMs, 0, 5000, D.outMs)),
  };
}
function cleanFx(f) {
  f = f && typeof f === "object" ? f : {};
  const D = DEFAULT_CONFIG.fx, out = { scale: num(f.scale, 0.1, 10, D.scale) };
  for (const k of FX_SLOTS) out[k] = f[k] === "" ? "" : isGamePath(f[k]) ? String(f[k]).slice(0, 300) : D[k];
  return out;
}
function cleanFxList(l) {
  const out = [];
  for (const x of Array.isArray(l) ? l : DEFAULT_CONFIG.fxList) if (isGamePath(x) && !out.includes(x)) out.push(String(x).slice(0, 300));
  for (const x of DEFAULT_CONFIG.fxList) if (!out.includes(x)) out.push(x); // ตัวใหม่ในเวอร์ชันหลังเพิ่มต่อท้ายให้เอง
  return out.slice(0, 100);
}
// v1.5.0 ไฟล์ตั้งค่าเก่า (ก่อน 1.5.0): ค่าที่ยังเป็นค่าเริ่มต้นเดิม = เปลี่ยนเป็นค่าเริ่มต้นใหม่ (ค่าที่แอดมินแก้เองไม่แตะ)
const OLD_DEFAULTS = {
  timing: { waitMin: 5, waitMax: 15, quickWaitMin: 2, quickWaitMax: 6 },
  minigame: { secs: 15, start: 0.3, quickSecs: 8 },
  tiers: { common: { gain: 0.3, loss: 0.2 }, rare: { gain: 0.24, loss: 0.24 }, legend: { gain: 0.2, loss: 0.28 } },
  leap: { ms: 1200, heightCm: 250 },
};
function migrate(c) {
  if (!c || typeof c !== "object") return c;
  if (Number(c.v) >= 2) return c;
  const D = DEFAULT_CONFIG, O = OLD_DEFAULTS, out = { ...c };
  const fix = (cur, old, def) => { const x = cur && typeof cur === "object" ? { ...cur } : {}; for (const k of Object.keys(old)) if (x[k] === undefined || Number(x[k]) === old[k]) x[k] = def[k]; return x; };
  out.timing = fix(c.timing, O.timing, D.timing);
  out.minigame = fix(c.minigame, O.minigame, D.minigame);
  for (const t of TIERS) out.minigame[t] = fix(c.minigame && c.minigame[t], O.tiers[t], D.minigame[t]);
  out.leap = fix(c.leap, O.leap, D.leap);
  return out;
}
function cleanConfig(c) {
  c = migrate(c && typeof c === "object" ? c : {});
  const D = DEFAULT_CONFIG, t = c.timing || {}, ch = c.chances || {}, rb = c.revelioBoost || {}, sp = c.spells || {};
  const words = (v, d) => (Array.isArray(v) ? v.map((x) => String(x).toLowerCase().slice(0, 40)).filter(Boolean).slice(0, 10) : d);
  const timing = {};
  for (const [k, v] of Object.entries(D.timing)) timing[k] = num(t[k], 0, 600, v);
  if (timing.waitMax < timing.waitMin) timing.waitMax = timing.waitMin;
  if (timing.quickWaitMax < timing.quickWaitMin) timing.quickWaitMax = timing.quickWaitMin;
  timing.biteWindow = Math.max(0.5, timing.biteWindow);
  const fish = cleanFish(c.fish);
  return {
    v: 3,
    lockLegs: bool(c.lockLegs, D.lockLegs),
    waitAnim: (() => { const w = c.waitAnim && typeof c.waitAnim === "object" ? c.waitAnim : {}; return { style: WAIT_STYLES[w.style] ? w.style : D.waitAnim.style, swapMs: Math.round(num(w.swapMs, 1000, 60000, D.waitAnim.swapMs)) }; })(),
    spots: (Array.isArray(c.spots) ? c.spots : []).map(cleanSpot).filter(Boolean).slice(0, 200),
    spotRadiusM: num(c.spotRadiusM, 1, 100, D.spotRadiusM),
    hintFadeSec: Math.round(num(c.hintFadeSec, 0, 120, D.hintFadeSec)),
    bait: cleanBait(c.bait),
    ...(Array.isArray(c.toShop) && c.toShop.length ? { toShop: c.toShop } : {}), // ร้านเดิมที่รอย้ายไป Portkey_Shop
    timing,
    chances: { common: num(ch.common, 0, 1e6, D.chances.common), rare: num(ch.rare, 0, 1e6, D.chances.rare), legend: num(ch.legend, 0, 1e6, D.chances.legend) },
    revelioBoost: { rare: num(rb.rare, 0, 100, D.revelioBoost.rare), legend: num(rb.legend, 0, 100, D.revelioBoost.legend) },
    weight: num(c.weight, 0, 1000, D.weight),
    maxStack: Math.round(num(c.maxStack, 1, 9999, D.maxStack)),
    catchAnim: str(c.catchAnim, 300, D.catchAnim) || "",
    minigame: cleanMinigame(c.minigame),
    leap: cleanLeap(c.leap),
    hand: cleanHand(c.hand),
    water: cleanWater(c.water),
    sounds: cleanSounds(c.sounds),
    fx: cleanFx(c.fx),
    fxList: cleanFxList(c.fxList),
    spells: { revelio: words(sp.revelio, D.spells.revelio), levioso: words(sp.levioso, D.spells.levioso) },
    fish: fish.length ? fish : cleanFish(D.fish),
  };
}
const fileConfig = readJson(FILES.config, null);
let config = cleanConfig(fileConfig || DEFAULT_CONFIG);
const players = (() => { const d = readJson(FILES.players, {}); return d && typeof d === "object" && !Array.isArray(d) ? d : {}; })();

const timers = {};
const dataOf = (name) => (name === "config" ? config : players);
function save(name) {
  if (timers[name]) return;
  timers[name] = setTimeout(() => {
    timers[name] = null;
    try { writeJson(FILES[name], dataOf(name)); } catch (e) { console.error(`[${RES}] save ${name} failed: ${e.message}`); }
  }, 1000);
}
function saveAllNow() {
  for (const n of Object.keys(FILES)) {
    if (timers[n]) { clearTimeout(timers[n]); timers[n] = null; }
    try { writeJson(FILES[n], dataOf(n)); } catch (e) { console.error(`[${RES}] save ${n} failed: ${e.message}`); }
  }
}
if (!fileConfig) save("config"); // เขียนไฟล์ค่าตั้งต้นไว้ให้แอดมินแก้
// v1.18.0 ร้านเหยื่อ / ร้านรับซื้อปลาเดิม: ย้ายไปเป็นร้านในหน้า 🏪 ร้านค้า (ที่เดิม คนขายเดิม ชื่อเดิม ราคาเดิม) ครั้งเดียว
// สำรองไฟล์เดิมไว้ที่ config.before-1.18.0.json · Portkey_Shop ยังไม่พร้อม = เก็บใน config.toShop แล้วลองใหม่
function oldShops(c) {
  const B = c.bait && typeof c.bait === "object" ? c.bait : {}, P = B.prices || {}, I = B.items || {}, off = B.off || {};
  const price = (v) => Math.round(num(v, 0, 1e7, 1));
  const bait = BAITS.filter((b) => off[b.id] !== true).map((b) => ({ itemId: LINK_RX.test(String(I[b.id] || "")) ? String(I[b.id]) : baitItemOf(b.id), price: price(P[b.id] === undefined ? 5 : P[b.id]) }));
  const fish = (Array.isArray(c.fish) ? c.fish : []).filter((x) => x && /^[a-z0-9_]{2,30}$/.test(String(x.id || "").toLowerCase()) && Number.isFinite(Number(x.price))).map((x) => ({ itemId: `fish_${String(x.id).toLowerCase()}`, price: price(x.price) }));
  const NAME = { bait: "ร้านขายเหยื่อ", fish: "ร้านรับซื้อปลา", both: "ร้านตกปลา" };
  return c.shops.filter((s) => s && [s.x, s.y, s.z].every((v) => Number.isFinite(Number(v)))).map((s, i) => {
    const type = NAME[s.type] ? s.type : "both";
    return { id: str(s.id, 20) || `p${i + 1}`, name: str(s.name, 30) || NAME[type], npc: str(s.npc, 60) || "PercivalPippin", x: +s.x, y: +s.y, z: +s.z, yaw: Number(s.yaw) || 0, areaId: str(s.areaId, 60) || "Overland", kind: "", stock: type === "fish" ? [] : bait, buy: type === "bait" ? [] : fish };
  });
}
if (fileConfig && Array.isArray(fileConfig.shops)) {
  try {
    const bak = path.join(DATA_DIR, "config.before-1.18.0.json");
    if (!fs.existsSync(bak)) writeJson(bak, fileConfig);
    const list = oldShops(fileConfig);
    if (list.length) config.toShop = list;
    writeJson(FILES.config, config);
  } catch (e) { console.error(`[${RES}] convert old shops failed: ${e && e.message}`); }
}
const shopApi = () => { try { const s = Exports.get("Portkey_Shop", "api"); return s && typeof s.importShops === "function" ? s : null; } catch { return null; } };
function moveShops() {
  if (!config.toShop) return true;
  const S = shopApi(); if (!S || !itemsReady) return false;
  let r = null; try { r = S.importShops(RES, config.toShop); } catch (e) { warnOnce("move", `move shops failed: ${e && e.message}`); }
  if (r === null || r === undefined) return false;
  console.log(`[${RES}] ${config.toShop.length} shops moved to Portkey_Shop`);
  delete config.toShop; save("config");
  return true;
}

// ---------------------------------------------------------------------
// ตัวช่วย
// ---------------------------------------------------------------------
const warned = new Set();
function warnOnce(key, msg) { if (warned.has(key)) return; warned.add(key); console.error(`[${RES}] ${msg}`); }
function parse(d) { if (typeof d !== "string") return d && typeof d === "object" ? d : {}; try { return JSON.parse(d) || {}; } catch { return {}; } }
function send(p, ev, data) { try { p.emit(ev, JSON.stringify(data)); } catch (e) { warnOnce(`emit:${ev}`, `send ${ev} failed: ${e && e.message}`); } }
const all = () => { try { return PlayerManager.getAll() || []; } catch (e) { warnOnce("getAll", `PlayerManager.getAll failed: ${e && e.message}`); return []; } };
const nameOf = (p) => { try { return String(p.nickname || p.name || p.id || "?"); } catch { return "?"; } };
const now = () => Date.now();
const charKey = (p) => { let a = ""; try { a = String(p.accountId || ""); } catch { /* ไม่มี */ } return `${a || "noacc"}|${nameOf(p)}`; };
function rec(p) {
  const k = charKey(p);
  let r = players[k];
  if (!r || typeof r !== "object") { r = players[k] = { name: nameOf(p), caught: 0, byFish: {} }; save("players"); }
  if (!r.byFish || typeof r.byFish !== "object") r.byFish = {};
  return r;
}
function locOf(p) {
  try { const l = typeof p.location === "function" ? p.location() : null; if (l && Number.isFinite(Number(l.x))) return { x: +l.x, y: +l.y, z: +l.z, yaw: Number(l.yaw) || 0, areaId: l.areaId || "Overland" }; } catch { /* ยังไม่พร้อม */ }
  const a = posOf(p);
  return a ? { ...a, yaw: 0, areaId: "Overland" } : null;
}
function posOf(p) {
  try { const a = p.position; if (a && Number.isFinite(Number(a.x))) return { x: +a.x, y: +a.y, z: +a.z }; } catch { /* ไม่มี */ }
  try { const a = typeof p.getPosition === "function" ? p.getPosition() : null; if (a && Number.isFinite(Number(a.x))) return { x: +a.x, y: +a.y, z: +a.z }; } catch { /* ไม่มี */ }
  return null;
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z - b.z) * 0.5);
const radiusCm = (s) => (s.r || config.spotRadiusM) * 100;
function spotNear(p) {
  const at = posOf(p);
  if (!at) return null;
  let best = null, bd = Infinity;
  for (const s of config.spots) { const d = dist(at, s); if (d <= radiusCm(s) && d < bd) { bd = d; best = s; } }
  return best;
}
function say(p, text) { try { p.sendChat(`[Fishing] ${text}`); } catch (e) { warnOnce("chat", `sendChat failed: ${e && e.message}`); } }
// ข้อความภาษาไทยขึ้นกลางจอ (หน้า ui/hud.html) ไม่ใช้แชท เพราะแชทเกมไม่มีฟอนต์ไทย
const notify = (p, msg, kind = "info") => send(p, "pkfish:notify", { msg, kind });

// resource อื่น (หาไม่เจอ = null แล้วลองใหม่รอบหน้า)
let bagApi = null, hostApi = null;
function bag() { if (!bagApi) { try { bagApi = Exports.get(BAG, "api") || null; } catch { bagApi = null; } } return bagApi && typeof bagApi.give === "function" ? bagApi : null; }
function host() { if (!hostApi) { try { hostApi = Exports.get(HOST, "api") || null; } catch { hostApi = null; } } return hostApi && typeof hostApi.can === "function" ? hostApi : null; }
const can = (p, perm) => { try { return !!(host() && host().can(p, `${RES}.${perm}`)); } catch { return false; } };
const log = (type, a, t, d) => { try { host() && typeof host().log === "function" && host().log(type, a, t, d); } catch { /* ไม่เป็นไร */ } };

// ---------------------------------------------------------------------
// ไอเท็มปลาในกระเป๋า
// ---------------------------------------------------------------------
const itemIdOf = (fishId) => `fish_${fishId}`;
const itemIndex = new Map(); // itemId -> { fish, form }
function rebuildIndex() {
  itemIndex.clear();
  for (const f of config.fish) itemIndex.set(itemIdOf(f.id), { fish: f });
}
rebuildIndex();
// รูปไอเท็ม: ui/img/<itemId>.webp หรือ .png (ไม่มีไฟล์ = ใช้อีโมจิแทน)
const imageCache = new Map();
function imageOf(itemId) {
  if (imageCache.has(itemId)) return imageCache.get(itemId);
  let url = "";
  for (const ext of [".webp", ".png"]) {
    try { if (fs.existsSync(path.join(IMG_DIR, itemId + ext))) { url = `fw://resources/${RES}/ui/img/${itemId}${ext}`; break; } } catch { /* ไม่มี */ }
  }
  imageCache.set(itemId, url);
  return url;
}
// ราคารับซื้อที่ดีที่สุดจากร้านค้า (ไม่มีร้านรับซื้อ = 0)
const priceOf = (itemId) => { if (!itemIndex.has(itemId)) return 0; try { const S = shopApi(); return (S && typeof S.buyPrice === "function" && Number(S.buyPrice(itemId))) || 0; } catch { return 0; } };
let itemsReady = false, menuReady = false;
function registerItems() {
  const B = bag();
  if (!B) return false;
  try {
    if (!itemsReady && typeof B.registerItem === "function") {
      if (typeof B.ensureCategory === "function") B.ensureCategory(CATEGORY);
      for (const [itemId, x] of itemIndex) {
        B.registerItem(itemId, {
          label: x.fish.label.slice(0, 40), icon: x.fish.icon, image: imageOf(itemId), category: CATEGORY.id, weight: config.weight, maxStack: config.maxStack,
          desc: `${{ common: "ปลาธรรมดา", rare: "ปลาหายาก", legend: "ปลาตำนาน" }[x.fish.tier]} · ขายได้ที่ร้านที่รับซื้อปลา`, managedBy: RES,
        });
      }
      if (typeof B.ensureCategory === "function") B.ensureCategory(BAIT_CATEGORY);
      for (const b of BAITS) {
        const id = baitItemOf(b.id);
        B.registerItem(id, {
          label: b.label, icon: b.icon, image: imageOf(id), category: BAIT_CATEGORY.id, weight: 0.1, maxStack: 99,
          desc: `เหยื่อตกปลา · ${b.note} · เหวี่ยงเบ็ด 1 ครั้งใช้ 1 ชิ้น (คลิกขวา › ใช้เหยื่อนี้)`, managedBy: RES,
        });
      }
      if (typeof B.retireItems === "function") {
        const map = {}; for (const f of config.fish) for (const s of OLD_FORMS) map[itemIdOf(f.id) + s] = itemIdOf(f.id);
        const r = B.retireItems(map); if (r && (r.items || r.moved)) console.log(`[${RES}] old fish items removed: ${r.items}, turned into raw fish: ${r.moved}`);
      }
      itemsReady = true;
    }
    if (!menuReady && typeof B.registerItemMenu === "function") {
      B.registerItemMenu(RES, { list: menuList, run: menuRun });
      menuReady = true;
    }
  } catch (e) { warnOnce("register", `register fish items in ${BAG} failed: ${e && e.message}`); return false; }
  return itemsReady;
}
// คลิกขวาในกระเป๋า: เหยื่อ = เลือกใช้
const baitOfItem = (itemId) => BAITS.find((b) => baitItems(b).includes(itemId)) || null;
function menuList(p, itemId) {
  const b = baitOfItem(itemId);
  if (!b) return [];
  return rec(p).bait === b.id ? [{ key: "unpick", name: "เลิกเลือก (ใช้เหยื่อดีสุดที่มี)" }] : [{ key: "pick", name: "ใช้เหยื่อนี้ตกปลา" }];
}
function menuRun(p, itemId, key) {
  const b = baitOfItem(itemId);
  if (b) pickBait(p, key === "pick" ? b.id : "");
}
function pickBait(p, id) {
  const R = rec(p), b = baitById(id);
  R.bait = b ? b.id : ""; save("players");
  notify(p, b ? `🪱 จะใช้ ${b.label} เป็นเหยื่อ (${b.note})` : "🪱 ใช้เหยื่อดีที่สุดที่มีในกระเป๋า", "good");
}
// เหยื่อที่จะใช้: ตัวที่เลือกไว้ (ถ้ายังมี) ไม่งั้นตัวดีที่สุดที่มี
function chooseBait(p) {
  const B = bag();
  if (!B) return null;
  const has = (id) => baitCount(p, id) > 0;
  const pick = rec(p).bait;
  if (pick && has(pick)) return baitById(pick);
  for (const id of BAIT_BEST_FIRST) if (has(id)) return baitById(id);
  return null;
}
const countOf = (p, itemId) => { try { const B = bag(); return B ? Number(B.count(p, itemId)) || 0 : 0; } catch { return 0; } };
const baitCount = (p, id) => { const b = baitById(id); return b ? baitItems(b).reduce((n, it) => n + countOf(p, it), 0) : 0; };
// ใช้เหยื่อ 1 ชิ้น: bait_* เดิมก่อน แล้วค่อยไอเท็มที่ผูก
function takeBait(p, b) {
  for (const it of baitItems(b)) {
    if (countOf(p, it) <= 0) continue;
    try { if (bag().take(p, it, 1)) return true; } catch { /* ลองตัวถัดไป */ }
  }
  return false;
}
// ไอเท็มในกระเป๋า (ชื่อ ไอคอน รูป หมวด) · ใช้ตอนผูกเหยื่อ
function bagList() {
  const B = bag();
  try {
    if (!B || typeof B.items !== "function") return [];
    // v1.11.2 รูปของกระเป๋าเปิดผ่าน fw:// (แบบเดียวกับ imgUrl ของ Portkey_Bag และรูปปลาของเรา) · "/Portkey_Bag/ui/" เปิดไม่ได้ในหน้าเกม
    const base = `fw://resources/${BAG}/ui/`;
    return (B.items() || []).filter((x) => x && LINK_RX.test(String(x.id || ""))).map((x) => ({
      id: String(x.id), label: str(x.label, 40, String(x.id)), icon: str(x.icon, 8, "📦"), cat: String(x.category || "other"),
      image: x.image ? (/^[a-z][a-z0-9+.-]*:/i.test(x.image) ? String(x.image) : base + String(x.image).replace(/^\/+/, "")) : "",
    }));
  } catch { return []; }
}
function bagCatList() { try { const B = bag(); const L = B && typeof B.categories === "function" ? B.categories() : []; return Array.isArray(L) ? L.filter((c) => c && c.id).map((c) => [String(c.id), str(c.label, 30, String(c.id)), str(c.icon, 8, "📁")]) : []; } catch { return []; } }
// ไอเท็มที่ผูกเป็นเหยื่อได้: ไม่ใช่ปลา ไม่ใช่เหยื่อเดิม 5 ตัว (bait_*) ไม่ใช่วัตถุดิบปรุงยา · v1.11.1 หมวดเหยื่อตกปลาเลือกได้
const linkable = (x) => x.cat !== CATEGORY.id && !NO_LINK_CATS.includes(x.cat) && !/^bait_/.test(x.id) && !itemIndex.has(x.id);
// ชื่อ/รูปของเหยื่อ: ผูกแล้วใช้ของไอเท็มที่ผูก
function baitLook(b, L) {
  const id = linkOf(b);
  const x = id ? (L || bagList()).find((v) => v.id === id) : null;
  return x ? { label: x.label, icon: x.icon || b.icon, image: x.image || imageOf(baitItemOf(b.id)) } : { label: b.label, icon: b.icon, image: imageOf(baitItemOf(b.id)) };
}
// ---------------------------------------------------------------------
// การตกปลา (สถานะชั่วคราวระหว่างออนไลน์ ล้างเมื่อออกเกม)
// ---------------------------------------------------------------------
const states = new Map(); // player.id -> { phase: idle|wait|bite, quick, biteAt, biteUntil, spotId, revelioUntil, lastCastAt }
function st(p) { let s = states.get(p.id); if (!s) { s = { phase: "idle", revelioUntil: 0, lastCastAt: 0 }; states.set(p.id, s); } return s; }
const seenSpells = [];
function rememberSpell(spell) {
  if (!spell || seenSpells.includes(spell)) return;
  seenSpells.push(spell);
  if (seenSpells.length > 30) seenSpells.shift();
}
function classify(spell) {
  const s = String(spell || "").toLowerCase();
  for (const k of ["revelio", "levioso"]) if (config.spells[k].some((w) => s.includes(w))) return k;
  return "cast";
}
const rand = (a, b) => a + Math.random() * (b - a);
function rollTier(quick, revelio, bait) {
  if (quick) return "common";
  const c = { ...config.chances };
  if (revelio) { c.rare *= config.revelioBoost.rare; c.legend *= config.revelioBoost.legend; }
  if (bait) { c.rare *= bait.rare || 1; c.legend *= bait.legend || 1; }
  const tiers = TIERS.filter((t) => c[t] > 0 && config.fish.some((f) => f.tier === t));
  const total = tiers.reduce((a, t) => a + c[t], 0);
  if (!total) return config.fish[0].tier;
  let r = Math.random() * total;
  for (const t of tiers) { r -= c[t]; if (r < 0) return t; }
  return tiers[tiers.length - 1];
}
function gameMinutes() {
  try { const h = host(), m = h && typeof h.gameMinutes === "function" ? h.gameMinutes() : null; if (m !== null && m !== undefined && Number.isFinite(Number(m))) return Math.floor(Number(m)) % 1440; } catch { /* ใช้เวลาของเกมแทน */ }
  try { if (typeof World !== "undefined" && World && Number.isFinite(World.hour)) return (World.hour * 60 + (Number(World.minute) || 0)) % 1440; } catch { /* อ่านไม่ได้ */ }
  return null;
}
function isNight() { const m = gameMinutes(); return m === null || m >= NIGHT_FROM || m < NIGHT_TO; }
function rollFish(tier) {
  let list = config.fish.filter((f) => f.tier === tier);
  let pick = null;
  if (list.length) pick = list[Math.floor(Math.random() * list.length)];
  // กลางวันปลากลางคืนไม่กินเหยื่อ: ได้ปลาหายากแทน (ไม่ใช่ปลาตำนานตัวอื่น ไม่งั้นกลางวันจะได้เงินดีกว่ากลางคืน)
  if (pick && NIGHT_FISH.includes(pick.id) && !isNight()) { list = config.fish.filter((f) => f.tier === "rare" && !NIGHT_FISH.includes(f.id)); if (!list.length) list = config.fish.filter((f) => !NIGHT_FISH.includes(f.id)); pick = null; }
  if (pick) return pick;
  const pool = list.length ? list : config.fish;
  return pool[Math.floor(Math.random() * pool.length)];
}
function reset(s) { s.phase = "idle"; s.quick = false; s.biteAt = 0; s.biteUntil = 0; s.spotId = null; s.fight = null; s.bait = null; s.lockYaw = null; }
function startCast(p, s, spot, quick) {
  const T = config.timing;
  const b = chooseBait(p);
  if (!b && config.bait.need) { notify(p, bag() ? "🪱 ไม่มีเหยื่อ ไปซื้อที่ร้านขายเหยื่อก่อนนะ" : "ระบบกระเป๋าไม่ทำงาน ใช้เหยื่อไม่ได้", "bad"); return; }
  if (b) {
    let ok = false;
    ok = takeBait(p, b);
    if (!ok && config.bait.need) { notify(p, "🪱 ใช้เหยื่อไม่ได้ ลองใหม่อีกครั้ง", "bad"); return; }
    s.bait = ok ? b.id : null;
  } else s.bait = null;
  const B = baitById(s.bait);
  workFor(p, 60);
  s.phase = "wait"; s.quick = quick; s.spotId = spot.id;
  s.biteAt = now() + rand(quick ? T.quickWaitMin : T.waitMin, quick ? T.quickWaitMax : T.waitMax) * 1000 * ((B && B.wait) || 1);
  // v1.5.0 หันหน้าเข้าน้ำ: จุดที่ตั้งทิศน้ำไว้ใช้ทิศนั้น · ไม่ได้ตั้ง = ทิศที่ผู้เล่นหันอยู่
  const at = locOf(p);
  s.lockYaw = Number.isFinite(spot.yaw) ? spot.yaw : at ? at.yaw : null;
  send(p, "pkfish:phase", { phase: "wait", quick, lock: !!config.lockLegs, yaw: s.lockYaw, anims: WAIT_STYLES[config.waitAnim.style].anims, swapMs: config.waitAnim.swapMs, sounds: config.sounds });
  const left = B ? (() => { const k = baitLook(B); return ` · เหยื่อ ${k.label} เหลือ ${baitCount(p, B.id)} ชิ้น`; })() : "";
  notify(p, `${quick ? "🪶 เหวี่ยงเบ็ดเบา ๆ (Levioso) รอปลาเล็กกินเหยื่อ · อย่าเพิ่งร่ายคาถา" : "🎣 เหวี่ยงเบ็ดแล้ว รอปลากินเหยื่อ · อย่าเพิ่งร่ายคาถา"}${left}`);
}
function bite(p, s) {
  s.phase = "bite"; s.biteUntil = now() + config.timing.biteWindow * 1000;
  send(p, "pkfish:phase", { phase: "bite", secs: config.timing.biteWindow });
}
function hook(p, s) {
  const bait = baitById(s.bait);
  const fish = rollFish(rollTier(s.quick, now() < s.revelioUntil, bait));
  const tier = fish.tier;
  if (!config.minigame.on) return landFish(p, s, fish, tier);
  const M = config.minigame, T = { ...M[tier] };
  if (bait && bait.easy) { T.speed *= 0.75; T.zone = Math.min(0.9, T.zone + 0.05); T.loss *= 0.8; T.dart *= 0.5; }
  const secs = s.quick ? M.quickSecs : M.secs;
  const gain = T.gain * (s.quick ? M.quickGain : 1);
  s.phase = "fight";
  s.fight = { fish, tier, start: now(), until: now() + secs * 1000, minMs: ((1 - M.start) / gain) * 850 };
  send(p, "pkfish:phase", { phase: "fight" });
  send(p, "pkfish:fight", {
    tier, secs, start: M.start, revelio: now() < s.revelioUntil, anim: config.catchAnim,
    label: fish.label, icon: fish.icon, image: imageOf(itemIdOf(fish.id)), // v1.8.0 กล่องเป้าหมายบนหน้ามินิเกม
    speed: T.speed * (s.quick ? M.quickSpeed : 1), turnMin: T.turnMin, turnMax: T.turnMax, zone: T.zone, gain, loss: T.loss, dart: T.dart,
    water: waterFor(p), sounds: config.sounds,
  });
  return null;
}
function fightEnd(p, s, win) {
  if (s.phase !== "fight" || !s.fight) return null;
  const f = s.fight, took = now() - f.start;
  s.fight = null;
  if (win && took < f.minMs) { console.warn(`[${RES}] ${nameOf(p)} won the fish minigame too fast (${took}ms < ${Math.round(f.minMs)}ms) - not counted`); watch(p, "ชนะมินิเกมตกปลาเร็วผิดปกติ", 2, `${took}ms < ${Math.round(f.minMs)}ms`); win = false; }
  if (!win) { reset(s); send(p, "pkfish:phase", { phase: "idle" }); notify(p, "ปลาดิ้นหลุดไปแล้ว ร่ายใหม่เพื่อเหวี่ยงเบ็ดอีกครั้ง", "bad"); return null; }
  return landFish(p, s, f.fish, f.tier);
}
// v1.5.0 กด X = เลิกตกปลา (เหยื่อที่ใช้ไปแล้วไม่คืน)
function quit(p, s) {
  if (s.phase === "idle") { send(p, "pkfish:phase", { phase: "idle" }); return false; }
  reset(s); send(p, "pkfish:phase", { phase: "idle" });
  notify(p, "เลิกตกปลาแล้ว · ร่ายเวทใส่น้ำเพื่อเหวี่ยงเบ็ดใหม่");
  return true;
}
// ปลาเด้งขึ้นจากน้ำตรงหน้าผู้เล่น แล้วโค้งเข้ามาหาตัว (WorldObject: ทุกคนเห็น)
const leaping = new Map(); // player.id -> timer
let leapSeq = 0;
// เอฟเฟกต์ของเกม (Fx) ณ จุดหนึ่ง แล้วลบเองตามเวลา · คืน key หรือข้อความว่าทำไมไม่ได้
let fxSeq = 0;
function fxAt(path, at, scale = 1, ms = 3000) {
  if (!path) return null;
  if (typeof Fx === "undefined" || !Fx || typeof Fx.create !== "function") return "no Fx API";
  if (!isGamePath(path)) return "bad path";
  const key = `pkfish_fx_${++fxSeq}`;
  try { Fx.create(key, path, { x: at.x, y: at.y, z: at.z, scale, ttl: ms, streamRange: 15000 }); }
  catch (e) { return `failed: ${e && e.message}`; }
  setTimeout(() => { try { Fx.destroy(key); } catch { /* หมดเวลาเองแล้ว */ } }, ms + 500);
  return key;
}
const fxOk = (r) => typeof r === "string" && r.startsWith("pkfish_fx_");
// v1.5.0 ช้าลง (ms) + ค้างกลางอากาศ (hang) + หมุนโมเดลให้ตั้งตรง (pitch/roll/yawOff) · yaw = ทิศน้ำตอนตกปลา (ไม่ส่ง = ทิศที่หันอยู่)
const leapEase = (t, hang) => t + (hang * Math.sin(2 * Math.PI * t)) / (2 * Math.PI); // ช้าตรงกลาง (จุดสูงสุด) เร็วตอนต้น/ปลาย
// v1.6.0 + ค่อย ๆ ช้าลงตอนใกล้ถึงมือ (ผสม ease-out ครึ่งหนึ่ง)
const leapK = (t, hang) => { const k = leapEase(t, hang); return k * 0.5 + (1 - Math.pow(1 - k, 3)) * 0.5; };
// v1.6.0 ปลาในมือ: ของในมือ (equipProp ใต้ชื่อ pkfish_fish) + บอกเครื่องผู้เล่นให้เล่นท่าดึงปลาเข้ามือ → ถือ → เก็บ · ครบเวลาแล้วเอาออก
const handTimers = new Map(); // player.id -> timeout
function clearHand(p) {
  const t = handTimers.get(p.id);
  if (t) { clearTimeout(t); handTimers.delete(p.id); }
  if (!t) return false; // ไม่ได้ถือปลาอยู่
  for (const m of ["clearProp", "unequipProp", "removeProp"]) { try { if (typeof p[m] === "function") { p[m](HAND_KEY); return true; } } catch { /* ลองอันถัดไป */ } }
  return false;
}
// โมเดลของปลาตัวนั้น (ปิดโมเดล leap.model = "" → ไม่มีปลาในโลก/ในมือ) · ไม่ระบุปลา = leap.model (ไว้ลอง)
function modelFor(fish) {
  if (!config.leap.model) return "";
  return fish && fish.model ? fishModelPath(fish.model) : config.leap.model;
}
function handFish(p, model = modelFor(null)) {
  const H = config.hand;
  if (!H.on || !model) return "off";
  if (typeof p.equipProp !== "function") { warnOnce("hand", "player.equipProp not found: fish in hand skipped"); return "no equipProp"; }
  clearHand(p);
  try { p.equipProp(model, { key: HAND_KEY, socket: H.socket, offset: { x: H.x, y: H.y, z: H.z, pitch: H.pitch, yaw: H.yaw, roll: H.roll, scale: H.scale } }); }
  catch (e) { warnOnce("handEq", `equipProp fish failed: ${e && e.message}`); return `failed: ${e && e.message}`; }
  send(p, "pkfish:hand", { in: H.in, inMs: H.inMs, hold: H.hold, holdMs: Math.max(0, H.ms - H.inMs - H.outMs), out: H.out, outMs: H.outMs });
  const timer = setTimeout(() => { if (handTimers.get(p.id) === timer) clearHand(p); }, H.ms);
  handTimers.set(p.id, timer);
  return "ok";
}
function worldLeap(p, tier = "common", yaw = null, model = modelFor(null)) {
  const L = config.leap, F = config.fx;
  const at0 = locOf(p);
  if (!at0) return "no position";
  const at = Number.isFinite(yaw) ? { ...at0, yaw } : at0;
  const yr = (at.yaw * Math.PI) / 180, fx = Math.cos(yr), fy = Math.sin(yr);
  const from = { x: at.x + fx * L.aheadCm, y: at.y + fy * L.aheadCm, z: at.z - 60 };
  const to = { x: at.x + fx * 70, y: at.y + fy * 70, z: at.z + 60 };
  const big = tier === "legend" ? 2 : tier === "rare" ? 1.4 : 1;
  // เอฟเฟกต์: น้ำกระเซ็นตอนโผล่ · ถึงตัว (+ ชั้นพิเศษของปลาหายาก/ตำนาน)
  fxAt(F.splash, { x: from.x, y: from.y, z: from.z + 40 }, F.scale * big);
  const flyMs = L.fly && L.world && model ? L.ms : 300; // ไม่ลอย = โผล่ในมือหลังน้ำกระเซ็นแป๊บเดียว
  setTimeout(() => {
    fxAt(F.hand, to, F.scale);
    if (tier !== "common") fxAt(F.rare, to, F.scale * big);
    handFish(p, model);
  }, flyMs);
  if (!L.world || !model) return "off";
  if (!L.fly) return "ok";
  if (typeof WorldObject === "undefined" || !WorldObject || typeof WorldObject.create !== "function") return "no WorldObject API";
  const old = leaping.get(p.id);
  if (old) { clearInterval(old.timer); try { WorldObject.destroy(old.key); } catch { /* ไม่มีแล้ว */ } }
  const key = `pkfish_leap_${p.id}_${++leapSeq}`;
  let o = null;
  const fyaw = at.yaw + 90 + L.yawOff;
  try { o = WorldObject.create(key, model, { x: from.x, y: from.y, z: from.z, yaw: fyaw, scale: L.scale, collision: false, streamRange: 30000 }); }
  catch (e) { return `create failed: ${e && e.message}`; }
  if (!o) return "create gave nothing";
  if (L.pitch || L.roll) { try { o.rotation = vec(L.pitch, fyaw, L.roll); } catch (e) { warnOnce("leapRot", `turn leap fish failed: ${e && e.message}`); } }
  try { if (at.areaId && at.areaId !== "Overland" && typeof o.setVirtualWorld === "function") o.setVirtualWorld(0, at.areaId); } catch { /* ไม่เป็นไร */ }
  const steps = Math.max(4, Math.round(L.ms / L.stepMs));
  const linger = config.hand.on ? 0 : Math.round(600 / L.stepMs); // ปลาไปอยู่ในมือ = หายทันทีที่ถึงตัว · ไม่ถือ = ค้างไว้ครู่หนึ่ง
  let i = 0;
  const timer = setInterval(() => {
    i++;
    if (i > steps + linger) { clearInterval(timer); leaping.delete(p.id); try { WorldObject.destroy(key); } catch { /* ไม่มีแล้ว */ } return; }
    if (i > steps) return; // ค้างไว้ครู่หนึ่งตรงหน้าตัว
    const k = leapK(i / steps, L.hang);
    const x = from.x + (to.x - from.x) * k, y = from.y + (to.y - from.y) * k;
    const z = from.z + (to.z - from.z) * k + Math.sin(Math.PI * k) * L.heightCm;
    try { o.position = vec(x, y, z); } catch (e) { warnOnce("leapMove", `move leap fish failed: ${e && e.message}`); }
    if (F.trail && i % Math.max(1, Math.round(300 / L.stepMs)) === 0 && i < steps) fxAt(F.trail, { x, y, z }, F.scale * 0.6, 1200); // ประกายตามทาง
  }, L.stepMs);
  leaping.set(p.id, { timer, key });
  return "ok";
}
function vec(x, y, z) { try { if (typeof Vector3 === "function") return new Vector3(x, y, z); } catch { /* ใช้แบบ object */ } return { x, y, z }; }
function landFish(p, s, fish, tier) {
  const lockYaw = s.lockYaw;
  reset(s);
  send(p, "pkfish:phase", { phase: "idle" });
  const B = bag();
  const itemId = itemIdOf(fish.id);
  if (!B || !registerItems()) { notify(p, "ได้ปลาแต่ระบบกระเป๋าไม่ทำงาน ปลาหลุดไป", "bad"); return null; }
  let r;
  try { r = B.give(p, itemId, 1); } catch (e) { r = { ok: false, msg: e && e.message }; }
  if (!r || r.ok === false) { notify(p, `กระเป๋าเต็ม ${fish.label} หลุดไป${r && r.msg ? ` (${r.msg})` : ""}`, "bad"); return null; }
  const R = rec(p);
  R.caught = (R.caught || 0) + 1;
  R.byFish[fish.id] = (R.byFish[fish.id] || 0) + 1;
  const first = R.byFish[fish.id] === 1;
  save("players");
  questEvent(p, "fish", { id: itemId, name: fish.label, n: 1 });   // v1.10.0 ภารกิจ: ตกปลา (+ เก็บไอเทมได้เอง)
  log("fishCatch", p, null, { fish: fish.id, tier });
  const leap = worldLeap(p, tier, lockYaw, modelFor(fish));
  if (leap !== "ok" && leap !== "off") warnOnce(`leap:${leap}`, `fish leap in world: ${leap}`);
  send(p, "pkfish:caught", { label: fish.label, icon: fish.icon, image: imageOf(itemId), tier, price: priceOf(itemId), first, anim: config.catchAnim, animMs: (config.leap.fly && config.leap.world ? config.leap.ms : 300) + (config.hand.on ? 1000 : 3000), leap: config.leap.screen, sound: config.leap.sound ? config.leap.volume : 0 });
  if (tier !== "common") for (const o of all()) if (o !== p) notify(o, `${tier === "legend" ? "🌟" : "✨"} ${nameOf(p)} ตกได้ ${fish.label}!`, "good");
  return { fish, tier, itemId };
}
function onCast(p, spell) {
  spell = String(spell || "").slice(0, 160);
  rememberSpell(spell);
  const s = st(p), t = now();
  if (t - s.lastCastAt < config.timing.castGap * 1000) return; // เกมส่งร่ายเวทเดียวกันซ้ำ
  s.lastCastAt = t;
  if (s.phase === "fight") return; // กำลังเล่นมินิเกม: ร่ายเวทไม่มีผล
  const kind = classify(spell);
  const spot = spotNear(p);
  if (!spot) { if (s.phase !== "idle") { reset(s); send(p, "pkfish:phase", { phase: "idle" }); notify(p, "เดินออกจากจุดตกปลา เลิกตกแล้ว", "bad"); } return; }
  if (kind === "revelio") {
    s.revelioUntil = t + config.timing.revelio * 1000;
    send(p, "pkfish:revelio", { secs: config.timing.revelio });
    notify(p, `🔍 Revelio! เห็นปลาหายากในน้ำ ${config.timing.revelio} วินาที`, "good");
    return;
  }
  if (s.phase === "idle") return startCast(p, s, spot, kind === "levioso");
  if (s.phase === "wait") { reset(s); send(p, "pkfish:phase", { phase: "idle" }); notify(p, "ร่ายเร็วไป ปลาตกใจหนีไปแล้ว ลองใหม่นะ", "bad"); return; }
  if (s.phase === "bite") hook(p, s);
}
let ticks = 0;
function tick() {
  const t = now();
  if ((!itemsReady || !menuReady) && ticks++ % 20 === 0) registerItems(); // หากระเป๋าใหม่ทุก 5 วินาที จนกว่าจะเจอ
  for (const p of all()) {
    const s = states.get(p.id);
    if (!s || s.phase === "idle") continue;
    try {
      const spot = config.spots.find((x) => x.id === s.spotId);
      const at = posOf(p);
      if (!spot || (at && dist(at, spot) > radiusCm(spot) + 100)) { reset(s); send(p, "pkfish:phase", { phase: "idle" }); notify(p, "เดินออกจากจุดตกปลา เลิกตกแล้ว", "bad"); continue; }
      if (s.phase === "wait" && t >= s.biteAt) bite(p, s);
      else if (s.phase === "fight" && s.fight && t > s.fight.until + 3000) fightEnd(p, s, false); // เครื่องผู้เล่นไม่ตอบผล
      else if (s.phase === "bite" && t > s.biteUntil) { reset(s); send(p, "pkfish:phase", { phase: "idle" }); notify(p, "ช้าไป ปลาหลุดแล้ว ร่ายใหม่เพื่อเหวี่ยงเบ็ดอีกครั้ง", "bad"); }
    } catch (e) { warnOnce("tick", `tick failed for ${nameOf(p)}: ${e && e.message}`); }
  }
}
const tickTimer = setInterval(tick, TICK_MS);

// ---------------------------------------------------------------------
// จากฝั่งผู้เล่น
// ---------------------------------------------------------------------
const spotsView = () => ({ list: config.spots.map((s) => ({ id: s.id, name: s.name, x: s.x, y: s.y, z: s.z, r: radiusCm(s) })), hintFadeSec: config.hintFadeSec });
const pushSpots = (p) => send(p, "pkfish:spots", spotsView());
const pushSpotsAll = () => { for (const p of all()) pushSpots(p); };
onClient("pkfish:hello", (p) => { pushSpots(p); const s = states.get(p.id); send(p, "pkfish:phase", { phase: s ? s.phase : "idle" }); });
onClient("pkfish:cast", (p, raw) => {
  const d = parse(raw);
  try { onCast(p, d.spell); } catch (e) { console.error(`[${RES}] cast failed for ${nameOf(p)}: ${e && e.message}`); }
});
// v1.13.0 คลิกขวาที่จุดตกปลา = ขอรายการเหยื่อ (หน้าจอโชว์ให้หมุนล้อเมาส์เลือก)
onClient("pkfish:baits", (p) => {
  try {
    const R = rec(p), L = bagList();
    // v1.14.1 ส่งเฉพาะเหยื่อที่มีในกระเป๋า (0 ชิ้น = ไม่ขึ้น)
    const list = BAITS.map((b) => ({ id: b.id, ...baitLook(b, L), note: b.note, owned: baitCount(p, b.id) })).filter((b) => b.owned > 0);
    const next = chooseBait(p);
    const has = (id) => list.some((b) => b.id === id);
    send(p, "pkfish:baits", { list, picked: R.bait && has(R.bait) ? R.bait : next && has(next.id) ? next.id : list[0] ? list[0].id : "" });
  } catch (e) { console.error(`[${RES}] baits failed for ${nameOf(p)}: ${e && e.message}`); }
});
// v1.13.0 คลิกซ้าย = เหวี่ยงเบ็ด (ตอนว่าง) / ดึงปลา (ตอนปลากินเหยื่อ) · bait = เหยื่อที่เลือกจากล้อเมาส์
onClient("pkfish:click", (p, raw) => {
  try { clickCast(p, parse(raw)); } catch (e) { console.error(`[${RES}] click failed for ${nameOf(p)}: ${e && e.message}`); }
});
function clickCast(p, d) {
  const s = st(p), t = now();
  const b = d && typeof d.bait === "string" ? baitById(d.bait) : null;
  if (b && s.phase === "idle") {
    if (baitCount(p, b.id) <= 0) { notify(p, `🪱 ${baitLook(b).label} หมดแล้ว คลิกขวาเลือกเหยื่อตัวอื่น`, "bad"); return "none"; }
    const R = rec(p); if (R.bait !== b.id) { R.bait = b.id; save("players"); }
  }
  if (t - s.lastCastAt < config.timing.castGap * 1000) return "gap"; // คลิกพร้อมร่ายเวท (คลิกซ้ายของเกม = ร่ายเวท) นับครั้งเดียว
  if (s.phase === "fight" || s.phase === "wait") return s.phase;
  const spot = spotNear(p);
  if (!spot) return "nospot";
  s.lastCastAt = t;
  if (s.phase === "idle") { startCast(p, s, spot, false); return "cast"; }
  if (s.phase === "bite") { hook(p, s); return "hook"; }
  return s.phase;
}
onClient("pkfish:quit", (p) => {
  try { quit(p, st(p)); } catch (e) { console.error(`[${RES}] quit failed for ${nameOf(p)}: ${e && e.message}`); }
});
onClient("pkfish:fightEnd", (p, raw) => {
  const d = parse(raw);
  try { fightEnd(p, st(p), d.win === true); } catch (e) { console.error(`[${RES}] fightEnd failed for ${nameOf(p)}: ${e && e.message}`); }
});
Events.on("playerDisconnect", (p) => { if (p) { states.delete(p.id); const t = handTimers.get(p.id); if (t) { clearTimeout(t); handTimers.delete(p.id); } } });

// ---------------------------------------------------------------------
// คำสั่งแชท (ภาษาอังกฤษ: แชทเกมไม่มีฟอนต์ไทย)
// ---------------------------------------------------------------------
function fishItems(p) {
  const B = bag(), out = [];
  if (!B) return out;
  for (const [itemId, x] of itemIndex) { const n = B.count(p, itemId) || 0; if (n > 0) out.push({ itemId, n, x }); }
  return out;
}
const enName = (x) => x.fish.en;
function checkLines(p) {
  const B = bag(), s = st(p), R = rec(p), at = posOf(p), spot = spotNear(p);
  let nearest = null;
  if (at) for (const x of config.spots) { const d = dist(at, x); if (!nearest || d < nearest.d) nearest = { s: x, d }; }
  const out = [`Portkey_Fishing v${VERSION} - character: ${nameOf(p)}`];
  out.push(`Bag (Portkey_Bag): ${B ? `OK v${B.version || "?"}` : "FAIL - Portkey_Bag not running"} - fish items: ${itemsReady ? "OK" : "FAIL"}, right-click menu: ${menuReady ? "OK" : "FAIL"}`);
  out.push(`Admin (sixski-admin): ${host() ? "OK" : "FAIL - not running"} - you can set spots: ${can(p, "fishAdmin") ? "YES" : "NO"}`);
  out.push(`Position: ${at ? "OK" : "FAIL - server cannot read your position"}`);
  out.push(`Spots: ${config.spots.length}${nearest ? ` - nearest "${nearest.s.name}" ${Math.round(nearest.d / 100)}m (range ${Math.round(radiusCm(nearest.s) / 100)}m)` : ""} - here: ${spot ? `YES "${spot.name}"` : "NO"}`);
  out.push(`State: ${s.phase}${now() < s.revelioUntil ? ` - Revelio ${Math.ceil((s.revelioUntil - now()) / 1000)}s` : ""}`);
  out.push(`Sounds: ${SOUND_KEYS.map((k) => `${k} ${config.sounds[k].file || "-"}`).join(" | ")} (library: ${soundFiles().length} files)`);
  out.push(`Minigame water: ${!config.water.on ? "OFF for everyone (ADMIN > Fishing > Time)" : rec(p).swayOff ? "OFF for you (/fishsway to turn on)" : `ON - strength ${config.water.amp}%, speed ${config.water.speed}% (/fishsway to turn off for you)`}`);
  out.push(`Timing: wait ${config.timing.waitMin}-${config.timing.waitMax}s - pull common ${pullSecs("common")}s, rare ${pullSecs("rare")}s, legend ${pullSecs("legend")}s (max ${config.minigame.secs}s) - leap ${r1(config.leap.ms / 1000)}s, turn pitch ${config.leap.pitch} roll ${config.leap.roll} yaw ${config.leap.yawOff} - lock legs ${config.lockLegs ? "ON" : "off"} - wait moves ${config.waitAnim.style}`);
  { const sp = spotNear(p); if (sp) out.push(`Here: "${sp.name}" - water direction ${Number.isFinite(sp.yaw) ? `${sp.yaw} deg` : "NOT SET (uses where you face)"}`); }
  out.push(`Hand: ${config.hand.on ? (typeof p.equipProp === "function" ? `ON - ${config.hand.socket}, ${r1(config.hand.ms / 1000)}s` : "FAIL - no equipProp") : "off"} - fly ${config.leap.fly ? `ON (${config.leap.stepMs}ms steps)` : "off"}`);
  out.push(`Minigame: ${config.minigame.on ? "ON" : "off"} - fish leap: world ${config.leap.world && config.leap.model ? (typeof WorldObject !== "undefined" ? "ON" : "FAIL - no WorldObject API") : "off"}, screen ${config.leap.screen ? "ON" : "off"}`);
  out.push(`FX: ${typeof Fx !== "undefined" && Fx && typeof Fx.create === "function" ? "OK" : "FAIL - no Fx API"} - ${FX_SLOTS.map((k) => `${k} ${config.fx[k] ? fxName(config.fx[k]) : "off"}`).join(", ")}`);
  out.push(`Caught: ${R.caught || 0} fish`);
  { const b = chooseBait(p); out.push(`Bait: ${config.bait.need ? "needed" : "optional"} - next cast uses ${b ? b.en : "NONE"}${R.bait && baitById(R.bait) ? ` (picked ${baitById(R.bait).en})` : ""} - you have ${BAITS.map((x) => `${x.en} ${baitCount(p, x.id)}`).join(", ")}`);
    out.push(`Bait items: ${BAITS.map((x) => `${x.en} ${linkOf(x) ? `-> ${linkOf(x)}${bagList().some((v) => v.id === linkOf(x)) ? "" : " (NOT IN BAG LIST)"}` : "own"}`).join(", ")}`); }
  out.push(`Shops: ${config.toShop ? `FAIL - ${config.toShop.length} old shops wait for Portkey_Shop 1.14.0+: restart Portkey_Shop` : shopApi() ? "OK - set up in ADMIN > Shops" : "FAIL - Portkey_Shop 1.14.0+ not running"} - admin page: ${pageDone ? "OK" : "FAIL"}`);
  { const ids = config.fish.map((f) => itemIdOf(f.id)).concat(BAITS.map((b) => baitItemOf(b.id))); const miss = ids.filter((id) => !imageOf(id)); out.push(`Pictures: ${ids.length - miss.length}/${ids.length}${miss.length ? ` - no picture: ${miss.join(", ")}` : ""}`); }
  out.push(`Spells seen: ${seenSpells.length ? seenSpells.slice(-10).join(", ") : "none yet - cast any spell then /fishcheck again"}`);
  return out;
}
function spotAdd(p, args) {
  if (!can(p, "fishAdmin")) return say(p, "No permission (sixski-admin rank needs Portkey_Fishing > fishAdmin).");
  const at = locOf(p);
  if (!at) return say(p, "Cannot read your position.");
  const r = args && Number(args[0]) > 0 ? num(args[0], 1, 100, config.spotRadiusM) : undefined;
  let n = config.spots.length + 1;
  while (config.spots.some((s) => s.id === `s${n}`)) n++;
  const spot = { id: `s${n}`, name: `Spot ${n}`, x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z), r, yaw: Math.round(at.yaw) };
  config.spots.push(spot);
  save("config"); pushSpotsAll();
  log("fishSpotAdd", p, null, spot);
  say(p, `Added fishing spot "${spot.name}" here, range ${Math.round(radiusCm(spot) / 100)}m, water direction = where you face now. Total ${config.spots.length}.`);
}
function spotDel(p) {
  if (!can(p, "fishAdmin")) return say(p, "No permission (sixski-admin rank needs Portkey_Fishing > fishAdmin).");
  const at = posOf(p);
  if (!at) return say(p, "Cannot read your position.");
  let best = -1, bd = 2000;
  config.spots.forEach((s, i) => { const d = dist(at, s); if (d < bd) { bd = d; best = i; } });
  if (best < 0) return say(p, "No fishing spot within 20m.");
  const [gone] = config.spots.splice(best, 1);
  save("config"); pushSpotsAll();
  log("fishSpotDel", p, null, gone);
  say(p, `Removed "${gone.name}". ${config.spots.length} spots left.`);
}
// /fishfx            ลองเอฟเฟกต์ตัวถัดไปในรายชื่อ ตรงผิวน้ำหน้าตัว
// /fishfx 3          ลองตัวที่ 3
// /fishfx use 3 splash   ตั้งตัวที่ 3 ให้จุด splash | trail | hand | rare
// /fishfx off trail  ปิดจุดนั้น · /fishfx add /Game/...  เพิ่มเข้ารายชื่อแล้วลองเลย · /fishfx list  ดูว่าแต่ละจุดใช้ตัวไหน
const fxTry = new Map(); // player.id -> เลขล่าสุดที่ลอง
const fxName = (path) => { const f = String(path || "").split("/").pop().split(".")[0]; return f || "-"; };
function fishFx(p, args) {
  if (!can(p, "fishAdmin")) return say(p, "No permission (sixski-admin rank needs Portkey_Fishing > fishAdmin).");
  const a = (args || []).map(String), L = config.fxList;
  const slotsLine = () => FX_SLOTS.map((k) => `${k}: ${config.fx[k] ? `#${L.indexOf(config.fx[k]) + 1 || "?"} ${fxName(config.fx[k])}` : "off"}`).join(" | ");
  if (a[0] === "list") { say(p, `FX slots - ${slotsLine()}`); return say(p, `${L.length} effects in list. /fishfx = try next, /fishfx use <n> <slot>`); }
  if (a[0] === "use" || a[0] === "off") {
    const n = a[0] === "use" ? Math.trunc(Number(a[1])) : 0;
    const slot = String(a[0] === "use" ? a[2] || "splash" : a[1] || "").toLowerCase();
    if (!FX_SLOTS.includes(slot)) return say(p, `Slot must be one of: ${FX_SLOTS.join(", ")}`);
    if (a[0] === "use" && !(n >= 1 && n <= L.length)) return say(p, `Number must be 1-${L.length}.`);
    config.fx[slot] = a[0] === "use" ? L[n - 1] : "";
    save("config");
    log("fishFx", p, null, { slot, path: config.fx[slot] });
    return say(p, `Saved. ${slotsLine()}`);
  }
  let n;
  if (a[0] === "add") {
    const path = a[1] || "";
    if (!isGamePath(path)) return say(p, "Path must look like /Game/VFX/.../Name.Name");
    if (!L.includes(path)) { if (L.length >= 100) return say(p, "List is full (100)."); L.push(path); save("config"); }
    n = L.indexOf(path) + 1;
  } else if (a[0] && Number(a[0]) >= 1) n = Math.min(L.length, Math.trunc(Number(a[0])));
  else n = ((fxTry.get(p.id) || 0) % L.length) + 1;
  fxTry.set(p.id, n);
  const at = locOf(p);
  if (!at) return say(p, "Cannot read your position.");
  const yr = (at.yaw * Math.PI) / 180;
  const r = fxAt(L[n - 1], { x: at.x + Math.cos(yr) * config.leap.aheadCm, y: at.y + Math.sin(yr) * config.leap.aheadCm, z: at.z - 20 }, config.fx.scale);
  say(p, `#${n}/${L.length} ${fxName(L[n - 1])} - ${fxOk(r) ? "shown in front of you (if you see nothing, the game has no such effect)" : `NOT shown: ${r}`}`);
  say(p, `Like it? /fishfx use ${n} splash (or trail / hand / rare)`);
}
const COMMANDS = {
  fishcheck: (p) => { for (const l of checkLines(p)) say(p, l); },
  // v1.13.0 ปิด/เปิดน้ำกระเพื่อมในมินิเกมเฉพาะตัวเอง (จำกับตัวละคร)
  fishsway: (p) => {
    const r = rec(p); r.swayOff = !r.swayOff; save("players");
    say(p, r.swayOff ? "Minigame water motion OFF for you. Type /fishsway to turn it on." : config.water.on ? "Minigame water motion ON." : "Minigame water motion ON for you, but the admin turned it off for everyone.");
  },
  fishbag: (p) => {
    const list = fishItems(p);
    if (!list.length) return say(p, bag() ? "No fish in your bag." : "Portkey_Bag not running.");
    let total = 0;
    for (const { itemId, n, x } of list) { total += priceOf(itemId) * n; say(p, `${enName(x)} [${TIER_EN[x.fish.tier]}] x${n} = ${priceOf(itemId) * n}`); }
    say(p, total ? `Total value: ${total}. Sell at a shop that buys fish.` : "No shop buys these fish yet.");
  },
  fishsell: (p) => say(p, config.fish.some((x) => priceOf(itemIdOf(x.id)) > 0) ? "Sell fish at a shop that buys fish: walk to the NPC and open the shop." : "No shop buys fish yet. Admin: menu > Shops."),
  fishspot: spotAdd,
  fishfx: fishFx,
  fishleap: (p, args) => {
    if (!can(p, "fishAdmin")) return say(p, "No permission (sixski-admin rank needs Portkey_Fishing > fishAdmin).");
    const tier = TIERS.includes(String(args && args[0])) ? String(args[0]) : "rare";
    const r = worldLeap(p, tier);
    send(p, "pkfish:leap", { tier, sound: config.leap.sound ? config.leap.volume : 0 });
    say(p, r === "ok" ? "Fish leap: a fish should jump out in front of you and fly to you. Screen leap shown too." : `Fish leap in world did not run: ${r}. Screen leap shown only.`);
  },
  fishspotdel: spotDel,
  fishspots: (p) => {
    if (!config.spots.length) return say(p, "No fishing spots yet. Admin: stand at the water and type /fishspot");
    const at = posOf(p);
    for (const s of config.spots) say(p, `${s.name}: ${Math.round(s.x)}, ${Math.round(s.y)}, ${Math.round(s.z)} range ${Math.round(radiusCm(s) / 100)}m${at ? ` - ${Math.round(dist(at, s) / 100)}m away` : ""}`);
  },
};
Events.on("chatCommand", (player, message, command, args) => {
  const fn = COMMANDS[String(command || "").toLowerCase()];
  if (!fn) return;
  try { fn(player, Array.isArray(args) && args.length ? args.map(String) : String(message || "").trim().split(/\s+/).slice(1)); }
  catch (e) { console.error(`[${RES}] /${command} failed: ${e && e.message}`); say(player, `/${command} failed: ${e && e.message}`); }
});

// ---------------------------------------------------------------------
// หน้า 🎣 ตกปลา ในเมนูแอดมิน (sixski-admin v1.9.1+): จุดตกปลา · เหยื่อ · โมเดลปลา · เวลา
// ---------------------------------------------------------------------
const err = (m) => ({ error: m });
const mOf = (p, o) => { const at = posOf(p); return at ? Math.round(dist(at, o) / 10) / 10 : null; };
// v1.5.0 แท็บ ⏱ เวลา: วินาทีที่ใช้ดึงปลาแต่ละระดับ (ครอบปลาไว้ตลอด) = (1 - start) / gain
const r1 = (n) => Math.round(n * 10) / 10;
const pullSecs = (t) => r1((1 - config.minigame.start) / config.minigame[t].gain);
function timingView() {
  const T = config.timing, M = config.minigame, L = config.leap;
  return {
    lockLegs: config.lockLegs, waitAnim: config.waitAnim.style, waitStyles: Object.entries(WAIT_STYLES).map(([k, v]) => [k, v.label]), waitMin: T.waitMin, waitMax: T.waitMax, biteWindow: T.biteWindow,
    mgSecs: M.secs, start: Math.round(M.start * 100), pull: Object.fromEntries(TIERS.map((t) => [t, pullSecs(t)])),
    leap: { secs: r1(L.ms / 1000), heightCm: L.heightCm, hang: Math.round(L.hang * 100), pitch: L.pitch, roll: L.roll, yawOff: L.yawOff, fly: L.fly },
    water: { ...config.water },
    sounds: config.sounds, soundFiles: soundFiles(),
    hand: (() => { const H = config.hand; return { on: H.on, secs: r1(H.ms / 1000), scale: H.scale, x: H.x, y: H.y, z: H.z, pitch: H.pitch, yaw: H.yaw, roll: H.roll }; })(),
  };
}
function setTiming(p, d) {
  const T = config.timing, M = config.minigame, L = config.leap;
  const before = Object.fromEntries(TIERS.map((t) => [t, (1 - M.start) / M[t].gain]));
  if (d.lockLegs !== undefined) config.lockLegs = !!d.lockLegs;
  if (d.waitAnim !== undefined && WAIT_STYLES[d.waitAnim]) config.waitAnim.style = String(d.waitAnim);
  if (d.waitMin !== undefined) T.waitMin = num(d.waitMin, 1, 600, T.waitMin);
  if (d.waitMax !== undefined) T.waitMax = num(d.waitMax, 1, 600, T.waitMax);
  if (T.waitMax < T.waitMin) { if (d.waitMax !== undefined) T.waitMin = T.waitMax; else T.waitMax = T.waitMin; }
  if (d.biteWindow !== undefined) T.biteWindow = num(d.biteWindow, 0.5, 30, T.biteWindow);
  if (d.mgSecs !== undefined) M.secs = num(d.mgSecs, 3, 120, M.secs);
  if (d.start !== undefined) { M.start = num(Number(d.start) / 100, 0.05, 0.95, M.start); for (const t of TIERS) M[t].gain = num((1 - M.start) / before[t], 0.01, 5, M[t].gain); }
  if (d.pull && typeof d.pull === "object") for (const t of TIERS) if (d.pull[t] !== undefined) { const sec = num(d.pull[t], 1, 120, before[t]); M[t].gain = num((1 - M.start) / sec, 0.01, 5, M[t].gain); }
  const lp = d.leap && typeof d.leap === "object" ? d.leap : null;
  if (lp) {
    if (lp.secs !== undefined) L.ms = Math.round(num(Number(lp.secs) * 1000, 300, 8000, L.ms));
    if (lp.heightCm !== undefined) L.heightCm = num(lp.heightCm, 0, 2000, L.heightCm);
    if (lp.hang !== undefined) L.hang = num(Number(lp.hang) / 100, 0, 0.95, L.hang);
    const wrap = (v) => { let n = ((Math.round(v) % 360) + 360) % 360; if (n > 180) n -= 360; return n; };
    for (const k of ["pitch", "roll", "yawOff"]) {
      if (lp[k] !== undefined) L[k] = wrap(num(lp[k], -360, 360, L[k]));
      if (lp.nudge && lp.nudge[k] !== undefined) L[k] = wrap(L[k] + num(lp.nudge[k], -180, 180, 0));
    }
    if (lp.fly !== undefined) L.fly = !!lp.fly;
    if (lp.reset) { const D = DEFAULT_CONFIG.leap; Object.assign(L, { ms: D.ms, heightCm: D.heightCm, hang: D.hang, pitch: D.pitch, roll: D.roll, yawOff: D.yawOff, fly: D.fly }); }
  }
  const wt = d.water && typeof d.water === "object" ? d.water : null;
  if (wt) {
    const W = config.water;
    if (wt.on !== undefined) W.on = !!wt.on;
    if (wt.amp !== undefined) W.amp = Math.round(num(wt.amp, 20, 250, W.amp));
    if (wt.speed !== undefined) W.speed = Math.round(num(wt.speed, 20, 250, W.speed));
    if (wt.reset) Object.assign(W, DEFAULT_CONFIG.water);
  }
  const sd = d.sounds && typeof d.sounds === "object" ? d.sounds : null;
  if (sd) {
    const next = { ...config.sounds };
    for (const k of SOUND_KEYS) if (sd[k] && typeof sd[k] === "object") {
      const v = { ...sd[k] };
      if ("file" in v && v.file !== "" && !SOUND_RX.test(String(v.file))) delete v.file; // ชื่อไฟล์แปลก = คงไฟล์เดิมไว้
      next[k] = { ...next[k], ...v };
    }
    if (sd.reset) Object.assign(next, DEFAULT_CONFIG.sounds);
    config.sounds = cleanSounds(next);
  }
  // v1.6.0 ปลาในมือ: on · secs · scale · nudge { x, y, z, pitch, yaw, roll } · reset · test
  const hd = d.hand && typeof d.hand === "object" ? d.hand : null;
  if (hd) {
    const H = config.hand, D = DEFAULT_CONFIG.hand;
    const wrapA = (v) => { let n = ((Math.round(v) % 360) + 360) % 360; if (n > 180) n -= 360; return n; };
    if (hd.on !== undefined) H.on = !!hd.on;
    if (hd.secs !== undefined) H.ms = Math.round(num(Number(hd.secs) * 1000, 500, 15000, H.ms));
    if (hd.scale !== undefined) H.scale = num(hd.scale, 0.1, 10, H.scale);
    const nd = hd.nudge && typeof hd.nudge === "object" ? hd.nudge : {};
    for (const k of ["x", "y", "z"]) if (nd[k] !== undefined) H[k] = num(H[k] + num(nd[k], -100, 100, 0), -200, 200, H[k]);
    for (const k of ["pitch", "yaw", "roll"]) if (nd[k] !== undefined) H[k] = wrapA(H[k] + num(nd[k], -180, 180, 0));
    if (hd.reset) Object.assign(H, { ms: D.ms, scale: D.scale, x: D.x, y: D.y, z: D.z, pitch: D.pitch, yaw: D.yaw, roll: D.roll });
  }
  save("config");
  log("fishTiming", p, null, d);
  if (hd && (hd.test || hd.nudge || hd.scale !== undefined)) {
    const r = handFish(p);
    return r === "ok" ? `บันทึกแล้ว · ดูปลาในมือ ${r1(config.hand.ms / 1000)} วิ` : r === "off" ? "บันทึกแล้ว (ปลาในมือปิดอยู่)" : `บันทึกแล้ว แต่ใส่ปลาในมือไม่ได้: ${r}`;
  }
  if (lp && (lp.test || lp.nudge)) { const r = worldLeap(p, "rare"); send(p, "pkfish:leap", { tier: "rare", sound: L.sound ? L.volume : 0 }); return r === "ok" ? "บันทึกแล้ว · ดูปลาเด้งตรงหน้า" : `บันทึกแล้ว แต่ปลาเด้งในโลกเกมไม่ขึ้น: ${r}`; }
  return "บันทึกแล้ว";
}
// v1.14.0 แท็บ 🧪 ปลาลอย = หน้าของ Portkey_FishLab (1.5+) มาอยู่ในหน้านี้ · ไม่มีตัวทดลอง = ไม่มีแท็บ
function labPage() { try { const L = Exports.get("Portkey_FishLab", "api"); return L && L.labPage && typeof L.labPage.act === "function" ? L.labPage : null; } catch { return null; } }
const labSees = (p) => { const L = labPage(); try { return !!(L && L.show(p)); } catch { return false; } };
function pageState(p) {
  const L = labSees(p) ? labPage() : null;
  let lab = null; try { lab = L ? L.state(p) : null; } catch { lab = null; }
  return {
    lab, fishOk: can(p, "fishAdmin"),
    admin: can(p, "fishAdmin"), bag: !!bag(),
    spotRadiusM: config.spotRadiusM, hintFadeSec: config.hintFadeSec, baitNeed: config.bait.need,
    spots: config.spots.map((x) => ({ id: x.id, name: x.name, r: Math.round(radiusCm(x) / 100), custom: !!x.r, d: mOf(p, x), faced: Number.isFinite(x.yaw) })),
    timing: timingView(),
    ...(() => { const L = bagList(); return {
      baits: BAITS.map((b) => { const lk = linkOf(b), x = lk ? L.find((v) => v.id === lk) : null; return { id: b.id, label: b.label, icon: b.icon, image: imageOf(baitItemOf(b.id)), note: b.note, link: lk, linkLabel: x ? x.label : lk, linkImage: x ? x.image : "", linkIcon: x ? x.icon : "", linkGone: !!lk && !x }; }),
      bagItems: L.filter(linkable).map((x) => [x.id, x.label, x.icon, x.image, x.cat]), bagCats: bagCatList() }; })(),
    fish: config.fish.map((f) => ({ id: f.id, label: f.label, tier: f.tier, icon: f.icon, image: imageOf(itemIdOf(f.id)), model: f.model })),
  };
}
const afterConfig = (what) => {
  save("config");
  if (what === "spots") pushSpotsAll();
  if (what === "prices") { itemsReady = false; registerItems(); }
};
function teleportTo(p, o) {
  try { p.teleport(o.x, o.y, o.z, { snapToGround: true }); return "วาร์ปแล้ว"; } catch (e) { return err(`วาร์ปไม่ได้: ${e && e.message}`); }
}
const ADMIN = {
  spotAdd(p, d) {
    const at = locOf(p);
    if (!at) return err("อ่านตำแหน่งคุณไม่ได้");
    let n = config.spots.length + 1;
    while (config.spots.some((x) => x.id === `s${n}`)) n++;
    const spot = { id: `s${n}`, name: str(d.name, 30) || `จุดตกปลา ${n}`, x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z), r: Number(d.r) > 0 ? num(d.r, 1, 100, config.spotRadiusM) : undefined, yaw: Math.round(at.yaw) };
    config.spots.push(spot); afterConfig("spots");
    log("fishSpotAdd", p, null, spot);
    return `เพิ่ม "${spot.name}" ตรงที่ยืนแล้ว รัศมี ${Math.round(radiusCm(spot) / 100)} ม. · ทิศน้ำ = ทิศที่คุณหันอยู่`;
  },
  spotEdit(p, d) {
    const x = config.spots.find((v) => v.id === d.id);
    if (!x) return err("ไม่พบจุดนี้");
    if (d.name !== undefined) x.name = str(d.name, 30) || x.name;
    if (d.r !== undefined) x.r = Number(d.r) > 0 ? num(d.r, 1, 100, config.spotRadiusM) : undefined;
    if (d.moveHere) { const at = posOf(p); if (!at) return err("อ่านตำแหน่งคุณไม่ได้"); Object.assign(x, { x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z) }); }
    if (d.faceHere) { const at = locOf(p); if (!at) return err("อ่านทิศที่คุณหันไม่ได้"); x.yaw = Math.round(at.yaw); afterConfig("spots"); return `ตั้งทิศน้ำของ "${x.name}" = ทิศที่คุณหันอยู่ (${x.yaw}°)`; }
    afterConfig("spots");
    return `บันทึก "${x.name}"`;
  },
  spotDel(p, d) {
    const i = config.spots.findIndex((v) => v.id === d.id);
    if (i < 0) return err("ไม่พบจุดนี้");
    const [gone] = config.spots.splice(i, 1); afterConfig("spots");
    log("fishSpotDel", p, null, gone);
    return `ลบ "${gone.name}" แล้ว`;
  },
  spotGo(p, d) { const x = config.spots.find((v) => v.id === d.id); return x ? teleportTo(p, x) : err("ไม่พบจุดนี้"); },
  // v1.11.0 ผูกเหยื่อกับไอเท็มในกระเป๋า · item "" = ยกเลิกผูก (กลับไปใช้เหยื่อเดิม)
  baitLink(p, d) {
    const b = baitById(d.id);
    if (!b) return err("ไม่พบเหยื่อนี้");
    const item = String(d.item || "");
    if (!item) { delete config.bait.items[b.id]; afterConfig("prices"); return `${b.label} กลับไปใช้เหยื่อเดิมแล้ว`; }
    const x = bagList().find((v) => v.id === item);
    if (!x) return err("ไม่เจอไอเท็มนี้ในกระเป๋า");
    if (!linkable(x)) return err(NO_LINK_CATS.includes(x.cat) ? "วัตถุดิบปรุงยาผูกเป็นเหยื่อไม่ได้ (กันของปรุงยาถูกใช้ตอนตกปลา)" : "ไอเท็มนี้ผูกเป็นเหยื่อไม่ได้");
    const other = BAITS.find((o) => o !== b && linkOf(o) === item);
    if (other) return err(`ไอเท็มนี้ผูกกับ "${other.label}" อยู่แล้ว`);
    config.bait.items[b.id] = item;
    afterConfig("prices");
    log("fishBaitLink", p, null, { bait: b.id, item });
    return `${b.label} ผูกกับ "${x.label}" แล้ว · เหวี่ยงเบ็ดใช้ไอเท็มนี้ (วางขายที่หน้า 🏪 ร้านค้า)`;
  },
  timing(p, d) { return setTiming(p, d); },
  fishModel(p, d) {
    const f = config.fish.find((x) => x.id === d.id);
    if (!f) return err("ไม่พบปลานี้");
    f.model = FISH_MODELS.includes(d.model) ? d.model : FISH_MODELS[(FISH_MODELS.indexOf(f.model) + 1) % FISH_MODELS.length];
    save("config");
    const r = worldLeap(p, f.tier, null, modelFor(f));
    send(p, "pkfish:leap", { tier: f.tier, sound: 0 });
    return `${f.label} ใช้โมเดลแบบ ${f.model}${r === "ok" ? " · ดูปลาเด้งตรงหน้า" : ""}`;
  },
  settings(p, d) {
    if (d.baitNeed !== undefined) config.bait.need = !!d.baitNeed;
    if (d.spotRadiusM !== undefined) { config.spotRadiusM = num(d.spotRadiusM, 1, 100, config.spotRadiusM); pushSpotsAll(); }
    if (d.hintFadeSec !== undefined) { config.hintFadeSec = Math.round(num(d.hintFadeSec, 0, 120, config.hintFadeSec)); pushSpotsAll(); } // v1.7.3
    save("config");
    return "บันทึกแล้ว";
  },
};
let pageDone = false, refTimer = null;
const refreshPage = () => { if (refTimer) return; refTimer = setTimeout(() => { refTimer = null; try { const H = host(); if (H && typeof H.refreshPage === "function") H.refreshPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } }, 300); };
function registerPage() {
  if (pageDone) return;
  const H = host();
  if (!H || typeof H.registerPage !== "function") return;
  try {
    pageDone = !!H.registerPage({
      id: PAGE_ID, name: "🎣 ตกปลา", resource: RES, script: `/${RES}/ui/admin-page.js`, style: `/${RES}/ui/admin-page.css`,
      show: (p) => can(p, "fishAdmin") || labSees(p), state: pageState,
      act(p, type, data) {
        if (type === "lab") { // ส่งต่อให้ตัวทดลอง (ตัวทดลองเช็กสิทธิ์ lab เอง)
          const L = labPage(); if (!L) return err("ไม่พบตัวทดลองปลาลอย (Portkey_FishLab 1.5+)");
          const d = data && typeof data === "object" ? data : {};
          const r = L.act(p, String(d.t || ""), d.d && typeof d.d === "object" ? d.d : {});
          refreshPage();
          return r;
        }
        if (!can(p, "fishAdmin")) return err("คุณไม่มีสิทธิ์ (ยศต้องมี ตกปลา › fishAdmin)");
        const fn = Object.prototype.hasOwnProperty.call(ADMIN, type) ? ADMIN[type] : null;
        if (!fn) return null;
        const r = fn(p, data && typeof data === "object" ? data : {});
        refreshPage();
        return r;
      },
    });
  } catch (e) { warnOnce("page", `registerPage failed: ${e && e.message}`); }
}

// ---------------------------------------------------------------------
// สิทธิ์ใน sixski-admin + API ให้ resource อื่น: Exports.get("Portkey_Fishing", "api")
// ---------------------------------------------------------------------
let permsDone = false;
function registerPerms() {
  if (permsDone) return;
  const H = host();
  if (!H || typeof H.registerPerms !== "function") return;
  try { H.registerPerms(RES, [["fishAdmin", "หน้า 🎣 ตกปลา: จุดตกปลา เหยื่อ โมเดลปลา เวลา (+ /fishspot /fishfx /fishleap)"]], "ตกปลา"); permsDone = true; } catch (e) { warnOnce("perms", `registerPerms failed: ${e && e.message}`); }
}
registerPerms();
registerPage();
const permTimer = setInterval(() => { registerPerms(); registerPage(); }, 5000);

Exports.register("api", {
  version: VERSION,
  labTab: true, // v1.14.0 ตัวทดลองปลาลอยดูค่านี้แล้วไม่ลงหน้าแยก
  /** ราคาที่ร้านค้ารับซื้อปลา (0 = ไม่ใช่ปลา หรือไม่มีร้านรับซื้อ) */
  priceOf: (itemId) => priceOf(itemId),
  isFish: (itemId) => itemIndex.has(itemId),
  /** สถิติตกปลาของตัวละคร { caught, byFish } */
  statsOf: (p) => { const r = rec(p); return { caught: r.caught || 0, byFish: { ...r.byFish } }; },
  spots: () => config.spots.map((s) => ({ ...s })),
  /** จำนวนเหยื่อของผู้เล่น { lacewing: 3, ... } */
  baitsOf: (p) => Object.fromEntries(BAITS.map((b) => [b.id, baitCount(p, b.id)])),
});

// v1.11.3 Portkey_Bag / sixski-admin ถูก restart: ลืมตัวเก่า (ตัวเก่ามองไม่เห็นไอเท็ม) แล้วต่อตัวใหม่เอง ไม่ต้อง restart ตกปลาตาม
function forgetBag() { bagApi = null; itemsReady = false; menuReady = false; imageCache.clear(); }
function forgetHost() { hostApi = null; permsDone = false; pageDone = false; }
function bagBack() {
  forgetBag();
  registerItems();
}
Events.on("resourceStart", (name) => {
  if (name === BAG) { forgetBag(); setTimeout(bagBack, 500); }
  if (name === HOST) { forgetHost(); setTimeout(() => { registerPerms(); registerPage(); }, 500); }
});
Events.on("resourceStop", (name) => { if (name === BAG) forgetBag(); if (name === HOST) forgetHost(); });

Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  clearInterval(tickTimer); clearInterval(permTimer); if (moveTimer) clearInterval(moveTimer);
  for (const v of leaping.values()) { clearInterval(v.timer); try { WorldObject.destroy(v.key); } catch { /* ไม่มีแล้ว */ } }
  leaping.clear();
  for (const p of all()) if (handTimers.has(p.id)) clearHand(p);
  for (const t of handTimers.values()) clearTimeout(t);
  handTimers.clear();
  try { const H = host(); if (pageDone && H && typeof H.unregisterPage === "function") H.unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ }
  try { const B = bag(); if (B && typeof B.unregisterItemMenu === "function") B.unregisterItemMenu(RES); } catch { /* ไม่เป็นไร */ }
  saveAllNow();
});

registerItems();
const moveTimer = moveShops() ? null : setInterval(() => { if (moveShops()) clearInterval(moveTimer); }, 3000);
console.log(`[${RES}] v${VERSION} ready - ${config.spots.length} spots, ${config.fish.length} fish, bag ${bag() ? "OK" : "not found yet"}`);
