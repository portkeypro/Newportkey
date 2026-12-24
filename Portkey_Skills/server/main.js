// =====================================================================
// Portkey_Skills (ฝั่งเซิร์ฟเวอร์)  v1.7.0 — 📜 ระบบสกิล
// - คาถา 34 อัน + Talent 48 อันของ Hogwarts Legacy
// - ได้สกิล 2 ทาง: แอดมินปลดให้ (เมนู ADMIN › 📜 สกิล) หรือ คัมภีร์สกิล (ไอเท็มใน Portkey_Bag › คลิกขวา › เรียน)
// - ข้อมูลผูกกับตัวละคร (hmp-core character id) ไม่ใช้ player id
// - เริ่มต้นมีแค่คาถาเริ่มต้น (ตั้งได้) · คาถาอื่นในเซฟเดิมของเกมถูกล็อกกลับตอนเข้าเซิร์ฟ
// - Talent ใช้เลเวลจาก sixski-dungeon (ตัวเดียวกับที่โชว์ใน HUD) · ขั้นเลเวล 5 / 16 / 22
// - แต้ม Talent ของเกมถูกตั้งเป็น 0 เสมอ (ได้ Talent จากแอดมิน/คัมภีร์เท่านั้น)
// - คาถาต้องห้าม (Avada Kedavra, Crucio, Imperio) ให้ได้เฉพาะแอดมิน (คัมภีร์ก็มีแต่แอดมินเป็นคนแจก)
// - /myskills ดูสกิลของตัวเอง · /skillcheck เช็กระบบ · /skillids ชื่อคาถา/Talent ในโค้ดเกม (v1.1.0)
// - v1.5.0 ด่านร่ายเวท: resource อื่นสั่งล็อกทุกคาถาของคนหนึ่งได้ (api.setCastGate) เช่น ยังไม่มีไม้กายสิทธิ์ = ร่ายไม่ได้ รวมคลิกซ้าย
// - v1.4.0 💾 บันทึกค่า / ↩️ คืนค่า (เฉพาะ Head_Admin) · ตาย/เกิดใหม่ ส่งคาถาให้เกมใหม่
// - v1.3.0 แถบคาถาแบบเกม (ui/skillbar.html) + ตัวเลขคูลดาวน์ · /skillbar สลับกลับแถบเดิมของเกม
// ข้อมูล: data\Portkey_Skills\ (skills.json, config.json)
// ทุกคำสั่งของเกมอยู่ใน try: ถ้า ArcaneMP เวอร์ชันนี้ไม่มีคำสั่งไหน จะแจ้งและเขียน log แทนการพัง
// =====================================================================
const fs = require("fs");
const path = require("path");

const RES = "Portkey_Skills";
const VERSION = "1.7.0";
const HOST = "sixski-admin";
const BAG = "Portkey_Bag";
const LEVELS = "sixski-dungeon";
const PAGE_ID = "skills";
const MENU_ID = "pkskills";

// ---------------------------------------------------------------------
// รายการสกิล
// คาถา: [key, ชื่อในเกม, ชื่อไทยสั้น, หมวด, ชื่อในโค้ดเกม (lock = "Spell_" + ชื่อนี้) หรือ null = เกมคุมเอง (มีตลอด), ต้องห้าม]
// ชื่อในโค้ดเกมเดาจากชื่อที่เกมใช้ (Bombarda = Expulso, Imperio = Imperius, Wingardium Leviosa = Wingardium)
// ถ้าชื่อไหนผิด แก้ได้ใน data\Portkey_Skills\config.json › lockIds โดยไม่ต้องแก้โค้ด (/skillcheck บอกว่าตัวไหนไม่เจอในเกม)
// ---------------------------------------------------------------------
const SPELL_CATS = { essential: "พื้นฐาน", control: "ควบคุม", force: "ผลัก/ดึง", damage: "โจมตี", utility: "ใช้งานทั่วไป", transfig: "แปลงร่าง", unforgivable: "ต้องห้าม" };
const SPELLS = [
  ["basic_cast", "Basic Cast", "ร่ายพื้นฐาน", "essential", null],
  ["revelio", "Revelio", "เปิดเผย", "essential", "Revelio"],
  ["protego", "Protego", "โล่ป้องกัน", "essential", "Protego"],
  ["stupefy", "Stupefy", "สตัน", "essential", "Stupefy"],
  ["ancient_magic", "Ancient Magic", "เวทโบราณ", "essential", null],
  ["am_throw", "Ancient Magic Throw", "ขว้างด้วยเวทโบราณ", "essential", null],
  ["alohomora", "Alohomora", "ไขกุญแจ", "essential", "Alohomora"],
  ["petrificus", "Petrificus Totalus", "สะกดร่าง", "essential", "PetrificusTotalus"],
  ["arresto", "Arresto Momentum", "หยุดการเคลื่อนไหว", "control", "ArrestoMomentum"],
  ["glacius", "Glacius", "แช่แข็ง", "control", "Glacius"],
  ["levioso", "Levioso", "ลอยตัว", "control", "Levioso"],
  ["transformation", "Transformation", "แปลงศัตรู", "control", "Transformation"],
  ["accio", "Accio", "ดึงเข้าหา", "force", "Accio"],
  ["depulso", "Depulso", "ผลักออก", "force", "Depulso"],
  ["descendo", "Descendo", "กระแทกลง", "force", "Descendo"],
  ["flipendo", "Flipendo", "พลิกคว่ำ", "force", "Flipendo"],
  ["confringo", "Confringo", "ลูกไฟระเบิด", "damage", "Confringo"],
  ["diffindo", "Diffindo", "ฟันตัด", "damage", "Diffindo"],
  ["expelliarmus", "Expelliarmus", "ปลดอาวุธ", "damage", "Expelliarmus"],
  ["bombarda", "Bombarda", "ระเบิด", "damage", "Expulso"],
  ["incendio", "Incendio", "พ่นไฟ", "damage", "Incendio"],
  ["disillusionment", "Disillusionment", "ล่องหน", "utility", "Disillusionment"],
  ["lumos", "Lumos", "แสงสว่าง", "utility", "Lumos"],
  ["reparo", "Reparo", "ซ่อมของ", "utility", "Reparo"],
  ["wingardium", "Wingardium Leviosa", "ยกของลอย", "utility", "Wingardium"],
  ["beast_brush", "Beast Petting Brush", "แปรงลูบสัตว์", "utility", "BeastPettingBrush"],
  ["beast_feed", "Beast Feed", "อาหารสัตว์วิเศษ", "utility", "BeastFeed"],
  ["nab_sack", "Nab-Sack", "ถุงจับสัตว์", "utility", "NabSack"],
  ["conjuring", "Conjuring Spell", "เสกของ", "transfig", "Conjuration"],
  ["altering", "Altering Spell", "เปลี่ยนรูปของ", "transfig", "Alteration"],
  ["evanesco", "Evanesco", "ทำให้หายไป", "transfig", "Vanishment"],
  ["avada", "Avada Kedavra", "คำสาปพิฆาต", "unforgivable", "AvadaKedavra", true],
  ["crucio", "Crucio", "คำสาปทรมาน", "unforgivable", "Crucio", true],
  ["imperio", "Imperio", "คำสาปสะกดใจ", "unforgivable", "Imperius", true],
].map(([key, en, th, cat, game, forbidden]) => ({ key, en, th, cat, game, forbidden: !!forbidden }));

// Talent: [key, ชื่อในเกม, ผล (ไทย), หมวด, เลเวล, ต้องมีคาถานี้ก่อน]
const TALENT_CATS = { core: "Core", spells: "Spells", room: "Room of Requirement", stealth: "Stealth", dark: "Dark Arts" };
const TALENTS = [
  ["basic_cast_mastery", "Basic Cast Mastery", "คูลดาวน์คาถาเร็วขึ้น", "core", 5],
  ["protego_absorption", "Protego Absorption", "กันได้แล้วเติมเกจเวทโบราณ", "core", 5],
  ["am_throw_expertise", "Ancient Magic Throw Expertise", "ขว้างอาวุธที่ปลดจากศัตรูได้", "core", 5],
  ["swift", "Swift", "หลบแบบหายตัวแวบ", "core", 5],
  ["spell_knowledge_1", "Spell Knowledge I", "เพิ่มชุดช่องคาถา 1 ชุด", "core", 5],
  ["spell_knowledge_2", "Spell Knowledge II", "เพิ่มชุดช่องคาถา 1 ชุด", "core", 5],
  ["wiggenweld_1", "Wiggenweld Potency I", "ยาฮีลแรงขึ้น", "core", 5],
  ["spell_knowledge_3", "Spell Knowledge III", "เพิ่มชุดช่องคาถา 1 ชุด", "core", 16],
  ["wiggenweld_2", "Wiggenweld Potency II", "ยาฮีลแรงขึ้นอีก", "core", 16],
  ["stupefy_mastery", "Stupefy Mastery", "สตันนานขึ้น", "core", 16],
  ["evasion_absorption", "Evasion Absorption", "หลบแล้วเติมเกจเวทโบราณ", "core", 16],
  ["revelio_mastery", "Revelio Mastery", "Revelio ไกลขึ้น", "core", 16],
  ["protego_expertise", "Protego Expertise", "กันจังหวะพอดีสะท้อนกระสุนกลับ", "core", 16],
  ["airborne_absorption", "Basic Cast Airborne Absorption", "ตีศัตรูกลางอากาศเติมเกจเร็วขึ้น", "core", 16],
  ["protego_mastery", "Protego Mastery", "กันจังหวะพอดีแตกโล่ศัตรู", "core", 22],
  ["stupefy_expertise", "Stupefy Expertise", "Stupefy ทำดาเมจ", "core", 22],
  ["incendio_mastery", "Incendio Mastery", "วงไฟรอบตัว", "spells", 5, "incendio"],
  ["accio_mastery", "Accio Mastery", "ดึงศัตรูรอบ ๆ มาด้วย", "spells", 5, "accio"],
  ["levioso_mastery", "Levioso Mastery", "ลอยศัตรูรอบ ๆ ด้วย", "spells", 5, "levioso"],
  ["confringo_mastery", "Confringo Mastery", "ลูกไฟวิ่งหาศัตรูเพิ่ม", "spells", 5, "confringo"],
  ["diffindo_mastery", "Diffindo Mastery", "โดนหลายเป้า", "spells", 5, "diffindo"],
  ["depulso_mastery", "Depulso Mastery", "ระเบิดผลักรอบตัว", "spells", 5, "depulso"],
  ["bombarda_mastery", "Bombarda Mastery", "ระเบิดวงกว้าง", "spells", 16, "bombarda"],
  ["descendo_mastery", "Descendo Mastery", "กระแทกพื้นเป็นคลื่น", "spells", 16, "descendo"],
  ["glacius_mastery", "Glacius Mastery", "ศัตรูแข็งแล้วแตกเป็นเศษน้ำแข็ง", "spells", 16, "glacius"],
  ["transformation_mastery", "Transformation Mastery", "เปลี่ยนศัตรูเป็นของที่ระเบิดได้", "spells", 22, "transformation"],
  ["edurus_potency", "Edurus Potion Potency", "อมตะชั่วคราว + สะท้อนกระสุน", "room", 5],
  ["invisibility_potency", "Invisibility Potion Potency", "ล่องหนนานขึ้น", "room", 5],
  ["fertiliser", "Fertiliser", "ได้ Chinese Chomping Cabbage เพิ่ม", "room", 5],
  ["headache", "Headache", "Mandrake แรงขึ้น", "room", 16],
  ["maxima_potency", "Maxima Potion Potency", "ดาเมจเพิ่ม + แตกโล่", "room", 16],
  ["thunderbrew_potency", "Thunderbrew Potency", "ยาพายุแรงและกว้างขึ้น", "room", 22],
  ["focus_potency", "Focus Potion Potency", "ยา Focus นานขึ้น", "room", 22],
  ["noxious", "Noxious", "ต้น Tentacula ดาเมจเพิ่ม + แตกโล่", "room", 22],
  ["secrecy_1", "Sense of Secrecy I", "ศัตรูเห็นช้าลง", "stealth", 5],
  ["human_demiguise", "Human Demiguise", "วิ่งได้ตอนล่องหน", "stealth", 5, "disillusionment"],
  ["secrecy_2", "Sense of Secrecy II", "ศัตรูเห็นช้าลงอีก", "stealth", 16],
  ["petrificus_mastery", "Petrificus Totalus Mastery", "สะกดคนรอบเป้าด้วย", "stealth", 22, "petrificus"],
  ["knockback_curse", "Knockback Curse", "Flipendo ติดคำสาป", "dark", 5, "flipendo"],
  ["disarming_curse", "Disarming Curse", "Expelliarmus ติดคำสาป", "dark", 5, "expelliarmus"],
  ["stunning_curse", "Stunning Curse", "Stupefy ติดคำสาป", "dark", 5],
  ["blood_curse", "Blood Curse", "ดาเมจกระจายไปทุกตัวที่ติดสาป", "dark", 5],
  ["imperio_mastery", "Imperio Mastery", "ศัตรูที่ถูกควบคุมสาปคนอื่นต่อ", "dark", 16, "imperio"],
  ["crucio_mastery", "Crucio Mastery", "สาปลามไปศัตรูใกล้ ๆ", "dark", 16, "crucio"],
  ["slowing_curse", "Slowing Curse", "Arresto Momentum ติดคำสาป", "dark", 16, "arresto"],
  ["enduring_curse", "Enduring Curse", "คำสาปอยู่นานขึ้น", "dark", 16],
  ["avada_mastery", "Avada Kedavra Mastery", "ฆ่าแล้วลามไปตัวที่ติดสาป", "dark", 22, "avada"],
  ["curse_sapper", "Curse Sapper", "ฆ่าตัวติดสาปแล้วได้เลือดคืน", "dark", 22],
].map(([key, en, th, cat, lv, needs]) => ({ key, en, th, cat, lv, needs: needs || null }));

// v1.2.0 id ของ Talent ในโค้ดเกม (จากรูป /skillids บนเซิร์ฟจริง) · ที่ยังไม่รู้ ระบบเดาจากชื่อเหมือนเดิม
// แก้ / เพิ่มเองได้ที่ data\Portkey_Skills\config.json › talentIds (ชนะค่าในนี้)
const DEFAULT_TALENT_IDS = {
  swift: "INF_Swift",
  secrecy_1: "Talent_Infil_Evasion1",
  secrecy_2: "Talent_Infil_Evasion2",
  petrificus_mastery: "Talent_Infil_PetrificusTotalus",
  edurus_potency: "Talent_Sanc_EdurusPotion",
  invisibility_potency: "Talent_Sanc_InvisibilityPotion",
  fertiliser: "Talent_Sanc_Cabbage",
  maxima_potency: "Talent_Sanc_MaximaPotion",
  headache: "Talent_Sanc_Mandrake",
  thunderbrew_potency: "Talent_Sanc_AutoDamagePotion",
  noxious: "Talent_Sanc_Venomous",
};
// v1.3.0 ชื่อ lock สำรอง (ชื่อแรกผิด: ส่งทุกชื่อ ชื่อที่เกมไม่รู้จักจะถูกข้ามเอง)
// v1.7.0 คาถาพื้นฐาน / Lumos ปลดไม่ได้ด้วย Spell_<ชื่อ> › ลองชื่อแบบอื่นด้วย
const ALT_LOCKS_EXTRA = {
  revelio: ["Revelio", "Spell_RevelioSpell", "Spell_Revelio_Unlock", "Unlock_Revelio", "Spell_Reveal"],
  lumos: ["Lumos", "Spell_LumosSpell", "Spell_Lumos_Unlock", "Unlock_Lumos", "Spell_LumosMaxima"],
  petrificus: ["PetrificusTotalus", "Spell_Petrificus", "Spell_PetrificusTotalusSpell", "Unlock_PetrificusTotalus"],
  alohomora: ["Alohomora", "Spell_Alohomora1", "Spell_AlohomoraLevel1", "Alohomora_Level1", "Unlock_Alohomora"],
};
const ALT_LOCKS = { transformation: ["Spell_Transfiguration", "Spell_Transform", "Spell_TransformationSpell", "Spell_TransformationOverland"] };
for (const [k, v] of Object.entries(ALT_LOCKS_EXTRA)) ALT_LOCKS[k] = [...(ALT_LOCKS[k] || []), ...v];
const lockCands = (s) => ALT_LOCKS[s.key] || [];
const SPELL = new Map(SPELLS.map((s) => [s.key, s]));
const TALENT = new Map(TALENTS.map((t) => [t.key, t]));
const DEFAULT_STARTER = ["basic_cast", "protego", "stupefy", "revelio", "lumos"];
const ALWAYS = SPELLS.filter((s) => !s.game).map((s) => s.key);   // เกมคุมเอง: มีตลอด ไม่มีคัมภีร์
const SPELL_KNOWLEDGE = ["spell_knowledge_1", "spell_knowledge_2", "spell_knowledge_3"];
const itemOf = (kind, key) => `skl_${kind === "talent" ? "t" : "s"}_${key}`;
function fromItem(id) {
  const m = /^skl_([st])_([a-z0-9_]+)$/.exec(String(id || "")); if (!m) return null;
  const kind = m[1] === "t" ? "talent" : "spell";
  const def = kind === "talent" ? TALENT.get(m[2]) : SPELL.get(m[2]);
  return def ? { kind, def } : null;
}
const scrollable = (s) => !!s.game;   // คาถาที่เกมคุมเองไม่มีคัมภีร์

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
const DATA_DIR = path.join(path.resolve(findResDir(), "..", ".."), "data", RES);
function readJson(file, fallback) { try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); } catch { return fallback; } }
function writeJson(file, v) { fs.mkdirSync(path.dirname(file), { recursive: true }); const t = file + ".tmp"; fs.writeFileSync(t, JSON.stringify(v, null, 2)); fs.renameSync(t, file); }
const FILES = { skills: path.join(DATA_DIR, "skills.json"), config: path.join(DATA_DIR, "config.json") };
const SNAP_FILE = path.join(DATA_DIR, "snapshot.json");   // v1.4.0 ค่าที่ Head_Admin กดบันทึก
// skills.byChar["<character id>"] = { name, spells: [key], talents: [key], at }
const skills = readJson(FILES.skills, {});
if (!skills.byChar || typeof skills.byChar !== "object") skills.byChar = {};
const config = readJson(FILES.config, {});
config.starter = Array.isArray(config.starter) ? config.starter.filter((k) => SPELL.has(k)) : DEFAULT_STARTER.slice();
if (!config.starter.includes("stupefy")) config.starter.push("stupefy");   // ล็อก Stupefy = ร่ายพื้นฐาน (คลิกซ้าย) หายไปด้วย
if (!config.lockIds || typeof config.lockIds !== "object") config.lockIds = {};       // { spellKey: "Spell_xxx" } แก้ชื่อในโค้ดเกมเอง
if (!config.autoLockIds || typeof config.autoLockIds !== "object") config.autoLockIds = {}; // v1.7.0 ชื่อที่ /skilltest หาเจอในเกม (จำไว้อัตโนมัติ)
if (!config.talentIds || typeof config.talentIds !== "object") config.talentIds = {}; // { talentKey: "<id ในเกม>" } แก้เองได้ (ชนะทุกอย่าง)
if (!config.autoTalentIds || typeof config.autoTalentIds !== "object") config.autoTalentIds = {}; // ที่ฝั่งเกมเดาจากชื่อได้ (จำไว้อัตโนมัติ)
// v1.2.0: v1.0–1.1 เก็บค่าที่เดาเองไว้ใน talentIds (อาจผิด) › ย้ายไป autoTalentIds ครั้งเดียว
if (!config.v120) { Object.assign(config.autoTalentIds, config.talentIds); config.talentIds = {}; config.v120 = true; try { writeJson(FILES.config, config); } catch { /* ไม่เป็นไร */ } }
const talentIdOf = (key) => config.talentIds[key] || DEFAULT_TALENT_IDS[key] || config.autoTalentIds[key] || null;
if (config.zeroTalentPoints === undefined) config.zeroTalentPoints = true;
const timers = {};
function save(name) {
  if (timers[name]) return;
  timers[name] = setTimeout(() => { timers[name] = null; try { writeJson(FILES[name], name === "skills" ? skills : config); } catch (e) { console.error(`[${RES}] save ${name}: ${e.message}`); } }, 800);
}
function saveAllNow() { for (const n of Object.keys(FILES)) { if (timers[n]) { clearTimeout(timers[n]); timers[n] = null; } try { writeJson(FILES[n], n === "skills" ? skills : config); } catch { /* ไม่เป็นไร */ } } }
if (!fs.existsSync(FILES.config)) { try { writeJson(FILES.config, config); } catch { /* ไม่เป็นไร */ } }

// ---------------------------------------------------------------------
// ตัวช่วย
// ---------------------------------------------------------------------
let hostApi = null, bagApi = null;
function host() { if (!hostApi) { try { hostApi = Exports.get(HOST, "api"); } catch { hostApi = null; } } return hostApi && typeof hostApi.registerPage === "function" ? hostApi : null; }
function bag() { if (!bagApi) { try { bagApi = Exports.get(BAG, "api"); } catch { bagApi = null; } } return bagApi && typeof bagApi.registerItem === "function" ? bagApi : null; }
const can = (p, perm) => { try { return !!(host() && host().can(p, `${RES}.${perm}`)); } catch { return false; } };
const log = (type, a, t, d) => { try { host() && host().log(type, a, t, d); } catch { /* ไม่เป็นไร */ } };
function send(p, ev, data) { try { p.emit(ev, JSON.stringify(data)); } catch { /* ออกไปแล้ว */ } }
const notify = (p, msg, ok = true) => send(p, "pkskills:notify", { msg, ok });
const chat = (p, msg) => { try { p.sendChat(msg); } catch { /* ไม่เป็นไร */ } };
const refreshAdmin = () => { try { host() && host().refreshPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } };
const all = () => { try { return PlayerManager.getAll(); } catch { return []; } };
const nameOf = (p) => String((p && p.nickname) || "ผู้เล่น");
const sidOf = (p) => { try { return host() ? host().sidOf(p) : p.id; } catch { return p.id; } };
const parseD = (d) => (typeof d === "string" ? (() => { try { return JSON.parse(d); } catch { return {}; } })() : d || {});
const err = (e) => ({ error: e });

// ตัวละคร (ตัวระบุถาวรจาก hmp-core) · ยังโหลดไม่เสร็จ = null
function characterOf(p) {
  try {
    const c = typeof Imports === "object" && Imports ? Imports.get("hmp-core") : null;
    const ch = c && c.characters && c.characters.active(p);
    return ch && Number(ch.id) ? { id: String(ch.id), name: String(ch.name || ch.firstName || nameOf(p)) } : null;
  } catch { return null; }
}
const cidOf = (p) => { const c = characterOf(p); return c ? c.id : null; };
// เลเวล: sixski-dungeon (ตัวเดียวกับหลอด EXP ใน HUD) · ไม่มี = null
function levelOf(p) {
  try { const a = Exports.get(LEVELS, "api"); if (a && typeof a.expOf === "function") { const e = a.expOf(p); const lv = Number(e && e.lv); if (Number.isFinite(lv)) return lv; } } catch { /* ไม่มี */ }
  return null;
}
function recOf(cid) { return cid ? skills.byChar[cid] || null : null; }
function ensureRec(p) {
  const c = characterOf(p); if (!c) return null;
  let r = skills.byChar[c.id];
  if (!r) { r = skills.byChar[c.id] = { name: c.name, spells: [], talents: [], at: Date.now() }; save("skills"); }
  if (r.name !== c.name) { r.name = c.name; save("skills"); }
  if (!Array.isArray(r.spells)) r.spells = [];
  if (!Array.isArray(r.talents)) r.talents = [];
  return r;
}
// คาถาที่มีจริง = เริ่มต้น + เกมคุมเอง + ที่ได้มา
function spellsOf(r) { return [...new Set([...ALWAYS, ...config.starter, ...((r && r.spells) || [])])].filter((k) => SPELL.has(k)); }
function hasSpell(r, key) { return spellsOf(r).includes(key); }
function talentsOf(r) { return ((r && r.talents) || []).filter((k) => TALENT.has(k)); }
const lockIdOf = (s) => (s.game ? String(config.lockIds[s.key] || config.autoLockIds[s.key] || `Spell_${s.game}`) : null);
// v1.7.0 ชื่อสำรอง: ส่งทุกชื่อ ชื่อที่เกมไม่รู้จักจะถูกข้าม · แอดมินแก้เอง (lockIds) = ส่งชื่อนั้นชื่อเดียว
const lockIdsOf = (s) => (s.game ? (config.lockIds[s.key] ? [lockIdOf(s)] : [...new Set([lockIdOf(s), `Spell_${s.game}`, ...lockCands(s)])]) : []);
// v1.3.0 รูปไอคอนคาถา (ตัดจากหน้าวางคาถาของเกม) ui/img/spell_<key>.png · ไม่มีไฟล์ = ""
const IMG_DIR = path.join(findResDir(), "ui", "img");
const imgCache = new Map();
function spellImg(key) {
  if (imgCache.has(key)) return imgCache.get(key);
  let url = "";
  try { if (/^[a-z_]+$/.test(key) && fs.existsSync(path.join(IMG_DIR, `spell_${key}.png`))) url = `fw://resources/${RES}/ui/img/spell_${key}.png`; } catch { /* ไม่มี */ }
  imgCache.set(key, url); return url;
}
// ชื่อในแถบคาถาของเกม (Spells.loadout) -> ข้อมูลไว้วาดแถบคาถา
const normName = (x) => String(x || "").toLowerCase().replace(/[^a-z0-9]/g, "");
function barMap() {
  const out = {};
  for (const s of SPELLS) {
    if (!s.game) continue;
    const v = { key: s.key, en: s.en, cat: s.cat, img: spellImg(s.key) };
    out[normName(s.game)] = v; out[normName(s.en)] = v; out[normName(s.key)] = v;
    for (const a of ALT_LOCKS[s.key] || []) out[normName(a.replace(/^Spell_/, ""))] = v;
  }
  return out;
}

// ---------------------------------------------------------------------
// ส่งให้ฝั่งเกม: คาถาที่ปลด / คาถาที่ล็อกกลับ / Talent
// ---------------------------------------------------------------------
const lastReport = new Map();   // player.id -> รายงานล่าสุดจากฝั่งเกม (ไว้ใช้ /skillcheck)
const talentIdsSeen = { list: [], at: 0 };   // id Talent ที่เกมรายงานมา (ล่าสุด)
// v1.5.0 ด่านร่ายเวท: res -> fn(player) คืนเหตุผล (ข้อความ) = ห้ามร่าย · "" / false = ผ่าน
const castGates = new Map();
function castBlock(p) {
  if (!p) return "";
  for (const [res, fn] of castGates) {
    try { const why = fn(p); if (why) return typeof why === "string" ? why : `ล็อกโดย ${res}`; } catch { /* ด่านพัง = ไม่ล็อก */ }
  }
  return "";
}
function policyOf(r, p) {
  const blocked = castBlock(p);
  const own = new Set(blocked ? [] : spellsOf(r));
  const lockIds = SPELLS.filter((s) => s.game && own.has(s.key)).flatMap(lockIdsOf);
  const relockIds = SPELLS.filter((s) => s.game && !own.has(s.key)).flatMap(lockIdsOf);
  const tal = new Set(talentsOf(r));
  const owned = SPELLS.filter((s) => s.game && own.has(s.key));
  return {
    lockIds, relockIds,
    ownNames: owned.map((s) => s.game),
    slotNames: owned.filter((s) => s.cat !== "essential").map((s) => s.game),   // คาถาพื้นฐานใช้ปุ่มของตัวเอง ไม่ต้องวางช่อง
    bonusLoadouts: SPELL_KNOWLEDGE.filter((k) => tal.has(k)).length,
    talents: TALENTS.map((t) => ({ key: t.key, en: t.en, id: talentIdOf(t.key), own: tal.has(t.key) })),
    zeroPoints: config.zeroTalentPoints !== false,
    bar: !(r && r.bar === false),   // v1.3.0 แถบคาถาแบบเกม (/skillbar ปิด/เปิด ต่อตัวละคร)
    barMap: barMap(),
    blocked,
    // v1.7.0 ชื่อที่ /skilltest ยืนยันว่ามีในเกม (ล็อกอยู่) › ฝั่งเกมปลดผ่านระบบล็อกของเกมอีกทาง
    logicUnlock: blocked ? [] : owned.map(lockIdOf).filter((id) => config.lockSeen && config.lockSeen[id]),
  };
}
function apply(p) {
  const r = ensureRec(p);
  if (!r) return false;
  send(p, "pkskills:apply", policyOf(r, p));
  return true;
}
// รอให้ hmp-core โหลดตัวละครเสร็จก่อน (v1.3.0: รอจนกว่าจะเลือกตัวละครเสร็จ ไม่จำกัดเวลา ตราบที่ยังออนไลน์)
// ส่งแล้วส่งซ้ำอีกรอบหลัง 5 วิ เผื่อเกมยังโหลดโลกไม่เสร็จ
const waiting = new Set();
function applyWhenReady(p, tries = 0) {
  if (!all().includes(p)) { waiting.delete(p.id); return; }
  if (apply(p)) { waiting.delete(p.id); setTimeout(() => { if (all().includes(p)) { apply(p); sendProbe(p); } }, 5000); return; }
  if (tries === 0) { if (waiting.has(p.id)) return; waiting.add(p.id); }
  if (tries === 100) console.warn(`[${RES}] ${nameOf(p)}: still no character from hmp-core (waiting)`);
  setTimeout(() => applyWhenReady(p, tries + 1), 3000);
}
const onlineOfCid = (cid) => all().filter((x) => cidOf(x) === cid);

// ---------------------------------------------------------------------
// ให้ / ถอน สกิล
// ---------------------------------------------------------------------
// คืนข้อความผิดพลาด หรือ null = สำเร็จ
function grant(r, kind, key) {
  if (kind === "spell") {
    const s = SPELL.get(key); if (!s) return "ไม่รู้จักคาถานี้";
    if (hasSpell(r, key)) return `มีคาถา ${s.en} อยู่แล้ว`;
    r.spells.push(key);
  } else {
    const t = TALENT.get(key); if (!t) return "ไม่รู้จัก Talent นี้";
    if (r.talents.includes(key)) return `มี Talent ${t.en} อยู่แล้ว`;
    r.talents.push(key);
  }
  r.at = Date.now(); save("skills");
  return null;
}
function revoke(r, kind, key) {
  if (kind === "spell") {
    const s = SPELL.get(key); if (!s) return "ไม่รู้จักคาถานี้";
    if (!s.game) return `${s.en} เกมคุมเอง ถอนไม่ได้`;
    if (config.starter.includes(key)) return `${s.en} เป็นคาถาเริ่มต้น (แก้ได้ในแท็บ ⚙️ ตั้งค่า)`;
    if (!r.spells.includes(key)) return `ไม่มีคาถา ${s.en}`;
    r.spells = r.spells.filter((k) => k !== key);
  } else {
    if (!r.talents.includes(key)) return "ไม่มี Talent นี้";
    r.talents = r.talents.filter((k) => k !== key);
  }
  r.at = Date.now(); save("skills");
  return null;
}
// ใช้ตอนเรียนจากคัมภีร์: เช็กเลเวล / คาถาที่ต้องมีก่อน
function scrollBlock(p, r, kind, def) {
  if (kind === "spell") return hasSpell(r, def.key) ? `มีคาถา ${def.en} อยู่แล้ว` : null;
  if (r.talents.includes(def.key)) return `มี Talent ${def.en} อยู่แล้ว`;
  const lv = levelOf(p);
  if (lv == null) return "อ่านเลเวลไม่ได้ (sixski-dungeon ไม่ทำงาน) ลองใหม่ภายหลัง";
  if (lv < def.lv) return `ต้องเลเวล ${def.lv} ขึ้นไป (ตอนนี้เลเวล ${lv})`;
  if (def.needs && !hasSpell(r, def.needs)) return `ต้องมีคาถา ${SPELL.get(def.needs).en} ก่อน`;
  return null;
}

// ---------------------------------------------------------------------
// คัมภีร์สกิลใน Portkey_Bag (สร้าง / อัปเดตอัตโนมัติ)
// ---------------------------------------------------------------------
let itemsReady = false;
function registerItems() {
  const B = bag(); if (!B) return false;
  try {
    B.ensureCategory({ id: "skills", label: "คัมภีร์สกิล", icon: "📜" });
    for (const s of SPELLS) if (scrollable(s)) {
      B.registerItem(itemOf("spell", s.key), { label: `คัมภีร์ ${s.en}`, icon: s.forbidden ? "☠️" : "📜", image: spellImg(s.key), category: "skills", weight: 1, maxStack: 10, managedBy: RES,
        desc: `คลิกขวา › 📖 เรียน = ได้คาถา ${s.en} (${s.th}) · หมวด${SPELL_CATS[s.cat]}${s.forbidden ? " · คาถาต้องห้าม" : ""}` });
    }
    for (const t of TALENTS) {
      B.registerItem(itemOf("talent", t.key), { label: `คัมภีร์ ${t.en}`, icon: "📘", category: "skills", weight: 1, maxStack: 10, managedBy: RES,
        desc: `คลิกขวา › 📖 เรียน = ได้ Talent ${t.en}: ${t.th} · ต้องเลเวล ${t.lv}+${t.needs ? ` · ต้องมีคาถา ${SPELL.get(t.needs).en}` : ""}` });
    }
    if (typeof B.registerItemMenu === "function") B.registerItemMenu(MENU_ID, { list: itemMenuList, run: itemMenuRun });
    itemsReady = true;
    return true;
  } catch (e) { console.warn(`[${RES}] register bag items: ${e.message}`); return false; }
}
function itemMenuList(p, itemId) { return fromItem(itemId) ? [{ key: "learn", name: "📖 เรียน" }] : []; }
function itemMenuRun(p, itemId, key) {
  const B = bag(); if (!B || key !== "learn") return;
  const it = fromItem(itemId); if (!it) return;
  const say = (t, ok = true) => { try { B.msg(p, t, ok); } catch { /* ไม่เป็นไร */ } notify(p, t, ok); };
  const r = ensureRec(p); if (!r) return say("ยังโหลดตัวละครไม่เสร็จ ลองใหม่อีกครั้ง", false);
  const block = scrollBlock(p, r, it.kind, it.def);
  if (block) return say(block, false);   // ใช้ไม่ได้ = คัมภีร์ไม่หาย
  if (!B.take(p, itemId, 1)) return say("ไม่มีคัมภีร์นี้ในกระเป๋า", false);
  const e = grant(r, it.kind, it.def.key);
  if (e) { try { B.give(p, itemId, 1); } catch { /* ไม่เป็นไร */ } return say(e, false); }
  apply(p);
  say(it.kind === "spell" ? `📖 เรียนคาถา ${it.def.en} แล้ว!` : `📘 ได้ Talent ${it.def.en} แล้ว!`);
  log("skills", p, null, { learn: it.def.key, kind: it.kind, from: "scroll" });
  refreshAdmin();
}

// ---------------------------------------------------------------------
// ฝั่งเกมส่งมา
// ---------------------------------------------------------------------
Events.onClient("pkskills:hello", (p) => { applyWhenReady(p); });
// v1.7.0 /skilltest: ถามเกมว่าชื่อปลดล็อกไหนมีอยู่จริง (Doors.isUnlocked: true/false = มี · null = ไม่มี)
const probeOf = new Map();   // player.id -> { at, res: { key: [[id, state]] }, ok }
function probeCands() { const out = {}; for (const s of SPELLS) if (s.game) out[s.key] = [...new Set([`Spell_${s.game}`, ...lockCands(s)])]; return out; }
function sendProbe(p) { send(p, "pkskills:probe", { cands: probeCands() }); }
Events.onClient("pkskills:probe", (p, raw) => {
  const d = parseD(raw);
  const res = d.res && typeof d.res === "object" ? d.res : {};
  const clean = {};
  let changed = false;
  if (!config.lockSeen || typeof config.lockSeen !== "object") config.lockSeen = {};
  for (const s of SPELLS) {
    if (!s.game || !Array.isArray(res[s.key])) continue;
    const list = res[s.key].slice(0, 20).map((x) => [String((x && x[0]) || "").slice(0, 80), x && (x[1] === true || x[1] === false) ? x[1] : null]).filter((x) => x[0]);
    clean[s.key] = list;
    const found = list.filter((x) => x[1] !== null).map((x) => x[0]);
    for (const id of found) if (!config.lockSeen[id]) { config.lockSeen[id] = true; changed = true; }
    // ชื่อหลักไม่มีในเกม แต่ชื่อสำรองมี › จำชื่อสำรองไว้ใช้ (แอดมินแก้เองใน lockIds ชนะเสมอ)
    const def = `Spell_${s.game}`;
    if (found.length && !found.includes(def) && config.autoLockIds[s.key] !== found[0]) { config.autoLockIds[s.key] = found[0]; changed = true; }
  }
  probeOf.set(p.id, { at: Date.now(), res: clean, ok: d.ok === true, err: String(d.err || "").slice(0, 120) });
  if (changed) { save("config"); apply(p); }
});
// รายงานผลจากฝั่งเกม: ชื่อคาถาที่เกมรู้จัก · id Talent ที่หาเจอ / หาไม่เจอ
Events.onClient("pkskills:report", (p, raw) => {
  const d = parseD(raw);
  const rep = {
    at: Date.now(),
    policy: d.policy === true, policyErr: String(d.policyErr || "").slice(0, 160),
    incantations: Array.isArray(d.incantations) ? d.incantations.map((x) => String(x).slice(0, 40)).slice(0, 200) : null,
    resolved: d.resolved && typeof d.resolved === "object" ? d.resolved : {},
    talentIds: Array.isArray(d.talentIds) ? d.talentIds.map((x) => String(x).slice(0, 80)).slice(0, 300) : [],
    talentNames: Array.isArray(d.talentNames) ? d.talentNames.map((x) => String(x).slice(0, 140)).slice(0, 300) : [],
    bar: String(d.bar || "").slice(0, 80),
    logic: Number(d.logic) || 0,
    slots: d.slots && typeof d.slots === "object" ? { cleared: Number(d.slots.cleared) || 0, filled: Number(d.slots.filled) || 0 } : null,
    granted: Number(d.granted) || 0, removed: Number(d.removed) || 0, points: Number.isFinite(Number(d.points)) ? Number(d.points) : null,
    talentsReady: d.talentsReady === true,
  };
  lastReport.set(p.id, rep);
  if (rep.talentIds.length) { talentIdsSeen.list = rep.talentIds; talentIdsSeen.at = rep.at; }
  // จำ id Talent ที่ฝั่งเกมหาเจอ (ครั้งหน้าส่งตรง ๆ ไม่ต้องเดาจากชื่อ)
  let changed = false;
  for (const [k, id] of Object.entries(rep.resolved)) {
    if (TALENT.has(k) && typeof id === "string" && id && !config.talentIds[k] && !DEFAULT_TALENT_IDS[k] && config.autoTalentIds[k] !== id) { config.autoTalentIds[k] = id.slice(0, 80); changed = true; }
  }
  if (changed) save("config");
});
Events.on("playerDisconnect", (p) => { probeOf.delete(p.id); lastReport.delete(p.id); waiting.delete(p.id); });

// ---------------------------------------------------------------------
// คำสั่งแชท
// ---------------------------------------------------------------------
function mySkillsLines(p) {
  const r = ensureRec(p);
  if (!r) return ["[skills] ยังโหลดตัวละครไม่เสร็จ ลองใหม่อีกครั้ง"];
  const sp = spellsOf(r).map((k) => SPELL.get(k).en);
  const tl = talentsOf(r).map((k) => TALENT.get(k).en);
  const lv = levelOf(p);
  return [
    `[skills] ${r.name}${lv != null ? ` · Lv ${lv}` : ""}`,
    `คาถา ${sp.length}/${SPELLS.length}: ${sp.join(", ")}`,
    `Talent ${tl.length}/${TALENTS.length}: ${tl.length ? tl.join(", ") : "-"}`,
    ...(castBlock(p) ? [`🔒 ตอนนี้ร่ายเวทไม่ได้: ${castBlock(p)}`] : []),
  ];
}
function checkLines(p) {
  const c = characterOf(p), r = c ? recOf(c.id) : null, rep = lastReport.get(p.id);
  const out = [`Portkey_Skills v${VERSION}`];
  out.push(`Character: ${c ? `${c.name} (id ${c.id})` : "NOT LOADED (hmp-core)"}`);
  const lv = levelOf(p);
  out.push(`Level (${LEVELS}): ${lv != null ? lv : "MISSING"}`);
  const why = castBlock(p);
  out.push(`Cast gate: ${why ? `LOCKED · ${why}` : "open"}${castGates.size ? ` (${[...castGates.keys()].join(", ")})` : ""}`);
  out.push(`Spells: ${r ? spellsOf(r).length : spellsOf(null).length}/${SPELLS.length} · Talents: ${r ? talentsOf(r).length : 0}/${TALENTS.length}`);
  out.push(`Bag scrolls: ${itemsReady ? "OK" : "MISSING (Portkey_Bag)"} · Admin page: ${host() ? "OK" : "MISSING (sixski-admin)"} · Skill bar: ${r && r.bar === false ? "off (game bar)" : "on"}${rep && rep.bar ? ` · ${rep.bar}` : ""}`);
  if (!rep) { out.push("Game report: none yet (wait a few seconds after joining)"); return out; }
  out.push(`Spell policy: ${rep.policy ? "OK" : `FAILED ${rep.policyErr}`}${rep.slots ? ` · slots cleared ${rep.slots.cleared} · filled ${rep.slots.filled}` : ""}${rep.logic ? ` · logic unlock ${rep.logic}` : ""}`);
  if (rep.incantations) {
    const known = new Set(rep.incantations.map((x) => x.toLowerCase().replace(/[^a-z]/g, "")));
    const miss = SPELLS.filter((s) => s.game && !config.lockIds[s.key] && known.size && !known.has(s.game.toLowerCase())).map((s) => s.game);
    out.push(`Not in voice list (info only, spells can still unlock): ${miss.length ? miss.join(", ") : "none"}`);
  }
  const res = Object.values(rep.resolved || {}).filter(Boolean).length;
  out.push(`Talent tree: ${rep.talentsReady ? "OK" : "NOT READY"} · matched ${res}/${TALENTS.length} · game ids ${rep.talentIds.length}`);
  const unmatched = TALENTS.filter((t) => !(rep.resolved || {})[t.key]).map((t) => t.en);
  if (unmatched.length) out.push(`Talents not matched: ${unmatched.slice(0, 12).join(", ")}${unmatched.length > 12 ? ` +${unmatched.length - 12}` : ""}`);
  out.push(`Talent points: ${rep.points == null ? "?" : rep.points} (should be 0) · granted ${rep.granted} · removed ${rep.removed}`);
  return out;
}
// /skillids: ชื่อในโค้ดเกม (ส่งรูปให้ทีมจับคู่ Talent / แก้ชื่อคาถา)
function chunk(list, n) { const out = []; for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n)); return out; }
function testLines(p) {
  const pr = probeOf.get(p.id);
  if (!pr) return ["[skills] เกมยังไม่ตอบกลับ ลอง /skilltest อีกครั้ง"];
  if (!pr.ok) return [`[skills] ลองชื่อไม่ได้: ${pr.err || "no Doors.isUnlocked"}`];
  const out = [];
  const known = SPELLS.filter((s) => s.game && pr.res[s.key]);
  const okSp = known.filter((s) => pr.res[s.key].some((x) => x[1] !== null));
  out.push(`[skills] ชื่อปลดล็อกที่เกมรู้จัก: ${okSp.length}/${known.length} คาถา`);
  for (const s of known) {
    const f = pr.res[s.key].filter((x) => x[1] !== null);
    if (f.length && s.cat !== "essential" && s.key !== "lumos") continue;   // แสดงเต็มเฉพาะคาถาพื้นฐาน / Lumos / ที่หาไม่เจอ
    out.push(`${s.en}: ${f.length ? f.map((x) => `${x[0]}=${x[1] ? "unlocked" : "locked"}`).join(", ") : "not found"} · ใช้: ${lockIdOf(s)}`);
  }
  return out;
}
function idsLines(p) {
  const rep = lastReport.get(p.id);
  if (!rep) return ["[skills] ยังไม่มีข้อมูลจากเกม รอสักครู่แล้วพิมพ์ใหม่"];
  const out = [`[skills] spells the game knows (${(rep.incantations || []).length}):`];
  for (const c of chunk(rep.incantations || [], 12)) out.push(c.join(", "));
  const tl = rep.talentNames.length ? rep.talentNames : rep.talentIds;
  out.push(`[skills] game talents (${tl.length}):`);
  for (const c of chunk(tl, 6)) out.push(c.join(" | "));
  return out;
}
Events.on("chatCommand", (player, message, command) => {
  const cmd = String(command || "").toLowerCase();
  if (cmd === "myskills") { for (const l of mySkillsLines(player)) chat(player, l); return; }
  if (cmd === "skillbar") {
    const r = ensureRec(player); if (!r) return chat(player, "[skills] ยังโหลดตัวละครไม่เสร็จ ลองใหม่อีกครั้ง");
    r.bar = r.bar === false; save("skills"); apply(player);
    return notify(player, r.bar ? "🪄 ใช้แถบคาถาแบบใหม่ (มีตัวเลขคูลดาวน์)" : "🪄 กลับไปใช้แถบคาถาเดิมของเกม");
  }
  if (cmd === "skillids") { apply(player); chat(player, "[skills] กำลังขอข้อมูลจากเกม รอ 3 วินาที…"); setTimeout(() => { if (all().includes(player)) for (const l of idsLines(player)) chat(player, l); }, 3000); return; }
  if (cmd === "skilltest") {
    probeOf.delete(player.id); sendProbe(player); chat(player, "[skills] กำลังลองชื่อปลดล็อกในเกม รอ 3 วินาที…");
    setTimeout(() => { if (all().includes(player)) for (const l of testLines(player)) chat(player, l); }, 3000);
    return;
  }
  if (cmd === "skillcheck") { apply(player); for (const l of checkLines(player)) chat(player, l); return; }
});
Events.on("consoleCommand", (command, args) => {
  const cmd = String(command || "").toLowerCase(); args = (args || []).map(String);
  if (cmd === "skills-check") { const pl = all().find((x) => String(sidOf(x)) === args[0]); if (!pl) return console.log(`[${RES}] usage: skills-check <player ID>`); for (const l of checkLines(pl)) console.log(`[${RES}] ${l}`); }
  if (cmd === "skills-talentids") console.log(`[${RES}] game talent ids (${talentIdsSeen.list.length}): ${talentIdsSeen.list.join(", ")}`);
});

// ---------------------------------------------------------------------
// หน้า 📜 สกิล ในเมนู ADMIN
// ---------------------------------------------------------------------
const PERMS = [["skillsGrant", "ให้ / ถอน สกิลผู้เล่น"], ["skillsScroll", "แจกคัมภีร์สกิล"], ["skillsSettings", "ตั้งค่าระบบสกิล (คาถาเริ่มต้น)"]];
const anyPerm = (p) => PERMS.some(([k]) => can(p, k));
// v1.4.0 💾 บันทึกค่า / ↩️ คืนค่า (เฉพาะ Head_Admin)
const isHead = (p) => { try { const h = host(); return !!(h && typeof h.isHead === "function" && h.isHead(p)); } catch { return false; } };
const SNAP_CONFIG = ["starter", "zeroTalentPoints", "lockIds", "talentIds"];
let snapshot = readJson(SNAP_FILE, null);
if (!snapshot || typeof snapshot !== "object" || !snapshot.byChar) snapshot = null;
const snapInfo = () => (snapshot ? { at: snapshot.at, by: snapshot.by, chars: Object.keys(snapshot.byChar).length } : null);
function takeSnapshot(by) {
  const cfg = {}; for (const k of SNAP_CONFIG) cfg[k] = JSON.parse(JSON.stringify(config[k]));
  snapshot = { at: Date.now(), by, version: VERSION, byChar: JSON.parse(JSON.stringify(skills.byChar)), config: cfg };
  writeJson(SNAP_FILE, snapshot);
  return snapshot;
}
function restoreSnapshot() {
  if (!snapshot) return 0;
  skills.byChar = JSON.parse(JSON.stringify(snapshot.byChar));
  const c = snapshot.config || {};
  if (Array.isArray(c.starter)) { config.starter = c.starter.filter((k) => SPELL.has(k)); if (!config.starter.includes("stupefy")) config.starter.push("stupefy"); }
  if (typeof c.zeroTalentPoints === "boolean") config.zeroTalentPoints = c.zeroTalentPoints;
  if (c.lockIds && typeof c.lockIds === "object") config.lockIds = c.lockIds;
  if (c.talentIds && typeof c.talentIds === "object") config.talentIds = c.talentIds;
  saveAllNow();
  for (const pl of all()) apply(pl);
  return Object.keys(skills.byChar).length;
}
const findOnline = (sid) => all().find((x) => String(sidOf(x)) === String(sid)) || null;
function pageState(p, opts) {
  if (!anyPerm(p)) return null;
  const sel = opts && opts.sid != null ? findOnline(opts.sid) : null;
  const players = all().map((pl) => { const c = characterOf(pl), r = c ? recOf(c.id) : null;
    return { sid: String(sidOf(pl)), name: nameOf(pl), char: c ? c.name : null, lv: levelOf(pl), spells: r ? spellsOf(r).length : null, talents: r ? talentsOf(r).length : null }; });
  let target = null;
  if (sel) {
    const c = characterOf(sel), r = c ? ensureRec(sel) : null;
    target = { sid: String(sidOf(sel)), name: nameOf(sel), char: c ? c.name : null, lv: levelOf(sel), loaded: !!r,
      spells: r ? spellsOf(r) : [], talents: r ? talentsOf(r) : [] };
  }
  return {
    version: VERSION, bag: itemsReady, perms: Object.fromEntries(PERMS.map(([k]) => [k, can(p, k)])),
    spellCats: SPELL_CATS, talentCats: TALENT_CATS,
    spells: SPELLS.map((s) => ({ key: s.key, en: s.en, th: s.th, cat: s.cat, forbidden: s.forbidden, always: !s.game, starter: config.starter.includes(s.key), scroll: scrollable(s) })),
    talents: TALENTS.map((t) => ({ key: t.key, en: t.en, th: t.th, cat: t.cat, lv: t.lv, needs: t.needs })),
    players, target, starter: config.starter, zeroTalentPoints: config.zeroTalentPoints !== false,
    head: isHead(p), snapshot: snapInfo(),
  };
}
const ADMIN_ACTS = {
  // ให้ / ถอน ทีละอัน: { sid, kind: spell|talent, key, on }
  set(a, d) {
    if (!can(a, "skillsGrant")) return err("คุณไม่มีสิทธิ์");
    const pl = findOnline(d.sid); if (!pl) return err("ผู้เล่นออกไปแล้ว");
    const r = ensureRec(pl); if (!r) return err("ผู้เล่นยังโหลดตัวละครไม่เสร็จ");
    const kind = d.kind === "talent" ? "talent" : "spell", key = String(d.key || "");
    const e = d.on ? grant(r, kind, key) : revoke(r, kind, key);
    if (e) return err(e);
    apply(pl);
    const def = kind === "spell" ? SPELL.get(key) : TALENT.get(key);
    notify(pl, d.on ? `✨ แอดมินปลด${kind === "spell" ? "คาถา" : " Talent"} ${def.en} ให้แล้ว` : `${kind === "spell" ? "คาถา" : "Talent"} ${def.en} ถูกถอนแล้ว`, !!d.on);
    log("skills", a, pl, { [d.on ? "grant" : "revoke"]: key, kind });
    return null;
  },
  // ให้ / ถอน ทั้งหมดในหมวด: { sid, kind, cat?, on }
  bulk(a, d) {
    if (!can(a, "skillsGrant")) return err("คุณไม่มีสิทธิ์");
    const pl = findOnline(d.sid); if (!pl) return err("ผู้เล่นออกไปแล้ว");
    const r = ensureRec(pl); if (!r) return err("ผู้เล่นยังโหลดตัวละครไม่เสร็จ");
    const kind = d.kind === "talent" ? "talent" : "spell";
    const list = (kind === "spell" ? SPELLS : TALENTS).filter((x) => !d.cat || x.cat === d.cat).filter((x) => kind !== "spell" || (x.game && !config.starter.includes(x.key)));
    let n = 0;
    for (const x of list) { if (!(d.on ? grant(r, kind, x.key) : revoke(r, kind, x.key))) n++; }
    if (n) { apply(pl); notify(pl, d.on ? `✨ แอดมินปลดสกิลให้ ${n} อัน` : `สกิล ${n} อันถูกถอน`, !!d.on); log("skills", a, pl, { bulk: d.on ? "grant" : "revoke", kind, cat: d.cat || "all", n }); }
    return `${d.on ? "ให้" : "ถอน"}แล้ว ${n} อัน`;
  },
  // แจกคัมภีร์: { sid, kind, key, count }
  scroll(a, d) {
    if (!can(a, "skillsScroll")) return err("คุณไม่มีสิทธิ์");
    const B = bag(); if (!B || !itemsReady) return err("ไม่พบ Portkey_Bag");
    const pl = findOnline(d.sid); if (!pl) return err("ผู้เล่นออกไปแล้ว");
    const kind = d.kind === "talent" ? "talent" : "spell", key = String(d.key || "");
    const def = kind === "spell" ? SPELL.get(key) : TALENT.get(key); if (!def) return err("ไม่รู้จักสกิลนี้");
    if (kind === "spell" && !scrollable(def)) return err(`${def.en} เกมคุมเอง ไม่มีคัมภีร์`);
    const n = Math.max(1, Math.min(10, Math.trunc(Number(d.count) || 1)));
    const g = B.give(pl, itemOf(kind, key), n);
    if (g && g.ok === false) return err(g.msg || "ใส่กระเป๋าไม่ได้");
    notify(pl, `📜 ได้รับคัมภีร์ ${def.en} x${n} · เปิดกระเป๋า F5 › คลิกขวา › 📖 เรียน`);
    log("skills", a, pl, { scroll: key, kind, n });
    return `ให้คัมภีร์ ${def.en} x${n} แก่ ${nameOf(pl)} แล้ว`;
  },
  // คาถาเริ่มต้น: { key, on }
  starter(a, d) {
    if (!can(a, "skillsSettings")) return err("คุณไม่มีสิทธิ์");
    const s = SPELL.get(String(d.key || "")); if (!s || !s.game) return err("เลือกคาถานี้ไม่ได้");
    if (s.key === "stupefy" && !d.on) return err("Stupefy ต้องเป็นคาถาเริ่มต้น (ถ้าล็อก ร่ายพื้นฐานจะใช้ไม่ได้ด้วย)");
    config.starter = d.on ? [...new Set([...config.starter, s.key])] : config.starter.filter((k) => k !== s.key);
    save("config");
    for (const pl of all()) apply(pl);
    return null;
  },
  // 💾 บันทึกค่าทั้งหมด (เฉพาะ Head_Admin)
  snapSave(a) {
    if (!isHead(a)) return err("เฉพาะ Head_Admin เท่านั้น");
    saveAllNow();
    let sn; try { sn = takeSnapshot(nameOf(a)); } catch (e) { return err(`บันทึกไม่ได้: ${e.message}`); }
    log("skills", a, null, { snapshot: "save", chars: Object.keys(sn.byChar).length });
    return `💾 บันทึกค่าแล้ว (${Object.keys(sn.byChar).length} ตัวละคร)`;
  },
  // ↩️ คืนค่าตามที่บันทึกไว้ (เฉพาะ Head_Admin)
  snapRestore(a) {
    if (!isHead(a)) return err("เฉพาะ Head_Admin เท่านั้น");
    if (!snapshot) return err("ยังไม่มีค่าที่บันทึกไว้");
    const n = restoreSnapshot();
    log("skills", a, null, { snapshot: "restore", chars: n });
    return `↩️ คืนค่าตามที่บันทึกไว้แล้ว (${n} ตัวละคร)`;
  },
  zeroPoints(a, d) {
    if (!can(a, "skillsSettings")) return err("คุณไม่มีสิทธิ์");
    config.zeroTalentPoints = !!d.on; save("config");
    for (const pl of all()) apply(pl);
    return null;
  },
};
let warned = false;
function registerWithHost() {
  const api = host();
  if (!api) { if (!warned) console.warn(`[${RES}] ${HOST} v1.9.0+ not found: admin page off`); warned = true; return false; }
  warned = false;
  api.registerPerms(RES, PERMS, "สกิล");
  api.registerPage({ id: PAGE_ID, name: "สกิล", resource: RES, script: `/${RES}/ui/admin-page.js`, style: `/${RES}/ui/admin-page.css`, show: anyPerm, state: pageState,
    act(p, type, data) { const fn = ADMIN_ACTS[type]; return fn ? fn(p, data || {}) : null; } });
  return true;
}

// ---------------------------------------------------------------------
// API ให้ resource อื่น (เช่น ร้านค้า / เควส ให้สกิลได้)
// ---------------------------------------------------------------------
Exports.register("api", {
  version: VERSION,
  spells: () => SPELLS.map((s) => ({ ...s })),
  talents: () => TALENTS.map((t) => ({ ...t })),
  has(p, kind, key) { const r = ensureRec(p); return !!r && (kind === "talent" ? r.talents.includes(key) : hasSpell(r, key)); },
  grant(p, kind, key) { const r = ensureRec(p); if (!r) return "character not loaded"; const e = grant(r, kind === "talent" ? "talent" : "spell", key); if (!e) { apply(p); refreshAdmin(); } return e; },
  revoke(p, kind, key) { const r = ensureRec(p); if (!r) return "character not loaded"; const e = revoke(r, kind === "talent" ? "talent" : "spell", key); if (!e) { apply(p); refreshAdmin(); } return e; },
  scrollItem: (kind, key) => itemOf(kind, key),
  // v1.5.0 ด่านร่ายเวท: fn(player) คืนข้อความเหตุผล = ล็อกทุกคาถา (รวม Stupefy = คลิกซ้าย) · คืน "" = ร่ายได้ตามปกติ
  setCastGate(res, fn) { if (typeof fn !== "function") return false; castGates.set(String(res), fn); for (const pl of all()) apply(pl); return true; },
  removeCastGate(res) { if (!castGates.delete(String(res))) return false; for (const pl of all()) apply(pl); return true; },
  castBlocked: (p) => castBlock(p),
  /** ส่งคาถาให้เกมใหม่ (เช่น เพิ่งได้ไม้ / โดนเอาไม้คืน) */
  refresh(p) { return p ? apply(p) : false; },
});

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
let started = false;
function startUp() {
  if (started) return; started = true;
  if (!registerWithHost()) { let k = 0; const t = setInterval(() => { if (registerWithHost() || ++k > 30) clearInterval(t); }, 2000); }
  if (!registerItems()) { console.warn(`[${RES}] ${BAG} v1.3.1+ not found: scrolls off until it starts`); let k = 0; const t = setInterval(() => { if (registerItems() || ++k > 30) clearInterval(t); }, 2000); }
  for (const p of all()) applyWhenReady(p);
  console.log(`[${RES}] v${VERSION} ready · ${SPELLS.length} spells · ${TALENTS.length} talents · ${Object.keys(skills.byChar).length} characters · Bag ${bag() ? "OK" : "MISSING"} · data: ${DATA_DIR}`);
}
Events.on("resourceStart", (name) => {
  if (name === RES) startUp();
  if (!started) return;
  if (name === HOST) { hostApi = null; setTimeout(registerWithHost, 500); }
  if (name === BAG) { bagApi = null; setTimeout(registerItems, 500); }
});
setTimeout(startUp, 2000);
Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  saveAllNow();
  try { host() && host().unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ }
  try { bag() && bag().unregisterItemMenu(MENU_ID); } catch { /* ไม่เป็นไร */ }
});
