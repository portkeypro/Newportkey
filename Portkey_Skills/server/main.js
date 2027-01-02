// =====================================================================
// Portkey_Skills (ฝั่งเซิร์ฟเวอร์)  v1.19.0 — 📜 ระบบสกิล
// - คาถา 34 อัน + Talent 48 อันของ Hogwarts Legacy + Protego Mana ของเซิร์ฟเอง
// - ได้สกิล 2 ทาง: แอดมินปลดให้ (เมนู ADMIN › 📜 สกิล) หรือ คัมภีร์สกิล (ไอเท็มใน Portkey_Bag › คลิกขวา › เรียน)
// - ข้อมูลผูกกับตัวละคร (hmp-core character id) ไม่ใช้ player id
// - v1.18.0 🎓 ฝึกคาถาด้วยมินิเกมของเกม (คาบเรียนใน Portkey_Book 1.3.0) · /lessoncheck /lessontest /classtest
// - v1.10.0 💧 Talent ใช้มานา (sixski-hud v2.10.0+): Swift / คาถาที่มี Talent / ยาเพิ่มเลือด · ปรับได้ที่ ⚙️ ตั้งค่า
// - v1.8.0 📖 สมุดคาถาของเซิร์ฟ (กด I, ui/spellbook.html) แทนหน้า T ของเกม · แยกปี 1 / ปี 2-7 · แอดมินใช้ได้ทุกคาถา · เปลี่ยนรูปจากคลังของ Portkey_Bag
// - นักเรียนใหม่ยังไม่มีคาถา ต้องเรียนจากคัมภีร์ (คาถาเริ่มต้นตั้งเพิ่มได้) · คาถาในเซฟเดิมของเกมถูกล็อกกลับตอนเข้าเซิร์ฟ
// - Talent ใช้เลเวลจาก sixski-dungeon (ตัวเดียวกับที่โชว์ใน HUD) · เลเวลของแต่ละอันแก้ได้ที่ ⚙️ ตั้งค่า
// - แต้ม Talent ของเกมถูกตั้งเป็น 0 เสมอ (ได้ Talent จากแอดมิน/คัมภีร์เท่านั้น)
// - คาถาต้องห้าม (Avada Kedavra, Crucio, Imperio) ให้ได้เฉพาะแอดมิน (คัมภีร์ก็มีแต่แอดมินเป็นคนแจก)
// - /myskills ดูสกิลของตัวเอง · /skillcheck เช็กระบบ · /skillids ชื่อคาถา/Talent ในโค้ดเกม (v1.1.0)
// - v1.5.0 ด่านร่ายเวท: resource อื่นสั่งล็อกทุกคาถาของคนหนึ่งได้ (api.setCastGate) เช่น ยังไม่มีไม้กายสิทธิ์ = ร่ายไม่ได้ รวมคลิกซ้าย
// - v1.4.0 ตาย/เกิดใหม่ ส่งคาถาให้เกมใหม่
// - v1.3.0 แถบคาถาแบบเกม (ui/skillbar.html) + ตัวเลขคูลดาวน์ · /skillbar สลับกลับแถบเดิมของเกม
// ข้อมูล: data\Portkey_Skills\ (skills.json, config.json)
// ทุกคำสั่งของเกมอยู่ใน try: ถ้า ArcaneMP เวอร์ชันนี้ไม่มีคำสั่งไหน จะแจ้งและเขียน log แทนการพัง
// =====================================================================
const fs = require("fs");
const path = require("path");

const RES = "Portkey_Skills";
const VERSION = "1.25.0";
const HOST = "sixski-admin";
const BAG = "Portkey_Bag";
const LEVELS = "sixski-dungeon";
const SCHOOL = "Portkey_School";
const HUD = "sixski-hud";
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
  ["petrificus", "Petrificus Totalus", "สะกดร่าง", "essential", "Petrificus"],
  ["arresto", "Arresto Momentum", "หยุดการเคลื่อนไหว", "control", "ArrestoMomentum"],
  ["glacius", "Glacius", "แช่แข็ง", "control", "Glacius"],
  ["levioso", "Levioso", "ลอยตัว", "control", "Levioso"],
  ["transformation", "Transformation", "แปลงศัตรู", "control", "TransformationOverland"],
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
  ["aguamenti", "Aguamenti", "เสกน้ำ (รดน้ำต้นไม้)", "utility", "PortkeyAguamenti"],   // v1.20.0 คาถาที่ Portkey_Farm สร้างเอง (Spells.define) · v1.23.2 รหัสใหม่ ล็อก Spell_PortkeyAguamenti (ต้องตรงกับ AQUA_ID ในฟาร์ม)
  ["beast_brush", "Beast Petting Brush", "แปรงลูบสัตว์", "utility", "BeastPettingBrush"],
  ["beast_feed", "Beast Feed", "อาหารสัตว์วิเศษ", "utility", "BeastFeed"],
  ["nab_sack", "Nab-Sack", "ถุงจับสัตว์", "utility", "NabSack"],
  ["conjuring", "Conjuring Spell", "เสกของ", "transfig", "Conjuration"],
  ["altering", "Altering Spell", "เปลี่ยนรูปของ", "transfig", "Transformation"],
  ["evanesco", "Evanesco", "ทำให้หายไป", "transfig", "Vanishment"],
  ["avada", "Avada Kedavra", "คำสาปพิฆาต", "unforgivable", "AvadaKedavra", true],
  ["crucio", "Crucio", "คำสาปทรมาน", "unforgivable", "Crucio", true],
  ["imperio", "Imperio", "คำสาปสะกดใจ", "unforgivable", "Imperius", true],
].map(([key, en, th, cat, game, forbidden]) => ({ key, en, th, cat, game, forbidden: !!forbidden }));

// Talent: [key, ชื่อในเกม, ผล (ไทย), หมวด, เลเวล, ต้องมีคาถานี้ก่อน]
const TALENT_CATS = { core: "Core", spells: "Spells", room: "Room of Requirement", stealth: "Stealth", dark: "Dark Arts" };
const TALENTS = [
  ["basic_cast_mastery", "Basic Cast Mastery", "คูลดาวน์คาถาเร็วขึ้น", "core", 3, "stupefy"],
  ["protego_absorption", "Protego Absorption", "กันได้แล้วเติมเกจเวทโบราณ", "core", 31, "protego"],
  ["protego_mana", "Protego Mana", "ร่าย Protego แล้วได้มานาคืน", "core", 11, "protego", true],   // ของเซิร์ฟเอง เกมไม่มี
  ["am_throw_expertise", "Ancient Magic Throw Expertise", "ขว้างอาวุธที่ปลดจากศัตรูได้", "core", 25],
  ["swift", "Swift", "หลบแบบหายตัวแวบ", "core", 5],
  ["spell_knowledge_1", "Spell Knowledge I", "เพิ่มชุดช่องคาถา 1 ชุด", "core", 22],
  ["spell_knowledge_2", "Spell Knowledge II", "เพิ่มชุดช่องคาถา 1 ชุด", "core", 28],
  ["wiggenweld_1", "Wiggenweld Potency I", "ยาเพิ่มเลือดแรงขึ้น", "core", 7],
  ["spell_knowledge_3", "Spell Knowledge III", "เพิ่มชุดช่องคาถา 1 ชุด", "core", 34],
  ["wiggenweld_2", "Wiggenweld Potency II", "ยาเพิ่มเลือดแรงขึ้นอีก (แทนขั้น I)", "core", 28],
  ["stupefy_mastery", "Stupefy Mastery", "สตันนานขึ้น", "core", 15, "stupefy"],
  ["evasion_absorption", "Evasion Absorption", "หลบแล้วเติมเกจเวทโบราณ", "core", 31],
  ["revelio_mastery", "Revelio Mastery", "Revelio ไกลขึ้น", "core", 28, "revelio"],
  ["protego_expertise", "Protego Expertise", "กันจังหวะพอดีสะท้อนกระสุนกลับ", "core", 20, "protego"],
  ["airborne_absorption", "Basic Cast Airborne Absorption", "ตีศัตรูกลางอากาศเติมเกจเร็วขึ้น", "core", 17, "levioso"],
  ["protego_mastery", "Protego Mastery", "กันจังหวะพอดีแตกโล่ศัตรู", "core", 40, "protego"],
  ["stupefy_expertise", "Stupefy Expertise", "Stupefy ทำดาเมจ", "core", 40, "stupefy"],
  ["incendio_mastery", "Incendio Mastery", "วงไฟรอบตัว", "spells", 22, "incendio"],
  ["accio_mastery", "Accio Mastery", "ดึงศัตรูรอบ ๆ มาด้วย", "spells", 22, "accio"],
  ["levioso_mastery", "Levioso Mastery", "ลอยศัตรูรอบ ๆ ด้วย", "spells", 9, "levioso"],
  ["confringo_mastery", "Confringo Mastery", "ลูกไฟวิ่งหาศัตรูเพิ่ม", "spells", 25, "confringo"],
  ["diffindo_mastery", "Diffindo Mastery", "โดนหลายเป้า", "spells", 13, "diffindo"],
  ["depulso_mastery", "Depulso Mastery", "ระเบิดผลักรอบตัว", "spells", 25, "depulso"],
  ["bombarda_mastery", "Bombarda Mastery", "ระเบิดวงกว้าง", "spells", 37, "bombarda"],
  ["descendo_mastery", "Descendo Mastery", "กระแทกพื้นเป็นคลื่น", "spells", 34, "descendo"],
  ["glacius_mastery", "Glacius Mastery", "ศัตรูแข็งแล้วแตกเป็นเศษน้ำแข็ง", "spells", 34, "glacius"],
  ["transformation_mastery", "Transformation Mastery", "เปลี่ยนศัตรูเป็นของที่ระเบิดได้", "spells", 40, "transformation"],
  ["edurus_potency", "Edurus Potion Potency", "อมตะชั่วคราว + สะท้อนกระสุน", "room", 28],
  ["invisibility_potency", "Invisibility Potion Potency", "ล่องหนนานขึ้น", "room", 31],
  ["fertiliser", "Fertiliser", "ได้ Chinese Chomping Cabbage เพิ่ม", "room", 25],
  ["headache", "Headache", "Mandrake แรงขึ้น", "room", 34],
  ["maxima_potency", "Maxima Potion Potency", "ดาเมจเพิ่ม + แตกโล่", "room", 37],
  ["thunderbrew_potency", "Thunderbrew Potency", "ยาพายุแรงและกว้างขึ้น", "room", 40],
  ["focus_potency", "Focus Potion Potency", "ยา Focus นานขึ้น", "room", 37],
  ["noxious", "Noxious", "ต้น Tentacula ดาเมจเพิ่ม + แตกโล่", "room", 40],
  ["secrecy_1", "Sense of Secrecy I", "ศัตรูเห็นช้าลง", "stealth", 22],
  ["human_demiguise", "Human Demiguise", "วิ่งได้ตอนล่องหน", "stealth", 31, "disillusionment"],
  ["secrecy_2", "Sense of Secrecy II", "ศัตรูเห็นช้าลงอีก", "stealth", 37],
  ["petrificus_mastery", "Petrificus Totalus Mastery", "สะกดคนรอบเป้าด้วย", "stealth", 40, "petrificus"],
  ["knockback_curse", "Knockback Curse", "Flipendo ติดคำสาป", "dark", 44, "flipendo"],
  ["disarming_curse", "Disarming Curse", "Expelliarmus ติดคำสาป", "dark", 44, "expelliarmus"],
  ["stunning_curse", "Stunning Curse", "Stupefy ติดคำสาป", "dark", 44, "stupefy"],
  ["blood_curse", "Blood Curse", "ดาเมจกระจายไปทุกตัวที่ติดสาป", "dark", 47],
  ["imperio_mastery", "Imperio Mastery", "ศัตรูที่ถูกควบคุมสาปคนอื่นต่อ", "dark", 50, "imperio"],
  ["crucio_mastery", "Crucio Mastery", "สาปลามไปศัตรูใกล้ ๆ", "dark", 50, "crucio"],
  ["slowing_curse", "Slowing Curse", "Arresto Momentum ติดคำสาป", "dark", 44, "arresto"],
  ["enduring_curse", "Enduring Curse", "คำสาปอยู่นานขึ้น", "dark", 47],
  ["avada_mastery", "Avada Kedavra Mastery", "ฆ่าแล้วลามไปตัวที่ติดสาป", "dark", 50, "avada"],
  ["curse_sapper", "Curse Sapper", "ฆ่าตัวติดสาปแล้วได้เลือดคืน", "dark", 47],
].map(([key, en, th, cat, lv, needs, server]) => ({ key, en, th, cat, lv, needs: needs || null, server: !!server }));
// Talent ที่มีหลายขั้น: ต้องเรียนขั้นก่อนหน้าก่อน (เฉพาะตอนเรียนจากคัมภีร์)
const PREV = { spell_knowledge_2: "spell_knowledge_1", spell_knowledge_3: "spell_knowledge_2", wiggenweld_2: "wiggenweld_1", secrecy_2: "secrecy_1" };
// v1.8.0 รายการปี 1 (ย้ายเข้าออกได้ในสมุดคาถา / เมนูแอดมิน) · ที่เหลือ = ปี 2 ถึงปี 7
const YEAR1_SPELLS = ["basic_cast", "stupefy", "protego", "revelio", "lumos", "levioso", "wingardium", "diffindo"];
const YEAR1_TALENTS = ["basic_cast_mastery", "swift", "wiggenweld_1", "levioso_mastery", "protego_mana", "diffindo_mastery", "stupefy_mastery", "airborne_absorption", "protego_expertise"];
// ตัวเลขที่แอดมินปรับได้: [ค่าเริ่มต้น, ต่ำสุด, สูงสุด]
const NUMS = { y1Cap: [20, 0, 999], healPct1: [25, 0, 500], healPct2: [50, 0, 500], manaGain: [15, 0, 1000], manaCd: [10, 1, 600], talentMana: [1, 0, 1000] };

// v1.9.0 id จริงของ Talent ทุกอัน จากคู่มือ ArcaneMP (docs: guides/Players/progression)
// ระวัง: INF_Swift = Human Demiguise ไม่ใช่ Swift (หายตัวแวบ)
// แก้เองได้ที่ data\Portkey_Skills\config.json › talentIds (ชนะค่าในนี้)
const DEFAULT_TALENT_IDS = {
  basic_cast_mastery: "Talent_Core_JinxCooldown", airborne_absorption: "Talent_Core_JinxAM",
  protego_absorption: "SKILL_FocusGain", protego_expertise: "DUEL_Deflect1", protego_mastery: "Talent_Core_ProtegoBlast",
  am_throw_expertise: "Talent_Core_OppugnoQuick", revelio_mastery: "Talent_Core_RevelioUpgrade",
  swift: "Talent_Core_DodgeFast", evasion_absorption: "Talent_Core_DodgeAM",
  stupefy_mastery: "Talent_Core_StupefyStun", stupefy_expertise: "Talent_Core_StupefyAOE",
  spell_knowledge_1: "GEN_SpellLoadouts_1", spell_knowledge_2: "GEN_SpellLoadouts_2", spell_knowledge_3: "GEN_SpellLoadouts_3",
  wiggenweld_1: "LOW_WoundCleaningUpgrade1", wiggenweld_2: "LOW_WoundCleaningUpgrade2",
  accio_mastery: "Talent_Spell_Accio", confringo_mastery: "Talent_Spell_Confringo", depulso_mastery: "Talent_Spell_Depulso",
  diffindo_mastery: "Talent_Spell_Diffindo", incendio_mastery: "Talent_Spell_Incendio", levioso_mastery: "Talent_Spell_Levioso",
  bombarda_mastery: "Talent_Spell_Bombarda", descendo_mastery: "Talent_Spell_Descendo", glacius_mastery: "Talent_Spell_Glacius",
  transformation_mastery: "Talent_Spell_Transformation",
  stunning_curse: "Talent_Curse_CurseStupefy", disarming_curse: "Talent_Spell_Expelliarmus", knockback_curse: "Talent_Spell_Flippendo",
  slowing_curse: "Talent_Spell_Arresto", blood_curse: "DAC_CurseReflect1", enduring_curse: "Talent_Curse_CurseLong",
  crucio_mastery: "Talent_Curse_Crucio", imperio_mastery: "Talent_Curse_Imperio", avada_mastery: "Talent_Curse_AvadaKedavra", curse_sapper: "Talent_Curse_CurseHealth",
  human_demiguise: "INF_Swift", secrecy_1: "Talent_Infil_Evasion1", secrecy_2: "Talent_Infil_Evasion2", petrificus_mastery: "Talent_Infil_PetrificusTotalus",
  fertiliser: "Talent_Sanc_Cabbage", edurus_potency: "Talent_Sanc_EdurusPotion", invisibility_potency: "Talent_Sanc_InvisibilityPotion",
  headache: "Talent_Sanc_Mandrake", maxima_potency: "Talent_Sanc_MaximaPotion", focus_potency: "Talent_Sanc_AMPotion",
  thunderbrew_potency: "Talent_Sanc_AutoDamagePotion", noxious: "Talent_Sanc_Venomous",
};
// v1.9.0 tag ที่ขึ้นบนตัวละครเมื่อ Talent ทำงานจริง · มี Talent แต่ไม่มี tag = ฝั่งเกมใส่ความสามารถซ้ำ (เฉพาะที่รู้ tag แน่)
const TAG = "RPGAbility.";
const TALENT_TAGS = {
  swift: "Talent.Core.Talent_Core_DodgeFast", am_throw_expertise: "Talent.Core.OppugnoQuick", evasion_absorption: "Talent.Core.DodgeAM",
  protego_mastery: "SpellUpgrade.Protego.AOE", revelio_mastery: "SpellUpgrade.Revelio.Occluded", stupefy_mastery: "SpellUpgrade.Stupefy.StunDuration", stupefy_expertise: "SpellUpgrade.Parry.Upgrade",
  accio_mastery: "SpellUpgrade.Accio.Upgrade", depulso_mastery: "SpellUpgrade.Depulso.Upgrade", diffindo_mastery: "SpellUpgrade.Diffindo.Upgrade", incendio_mastery: "SpellUpgrade.Incendio.Upgrade",
  levioso_mastery: "SpellUpgrade.Levioso.Upgrade", bombarda_mastery: "SpellUpgrade.Bombarda.AOE", descendo_mastery: "SpellUpgrade.Descendo.AOE", glacius_mastery: "SpellUpgrade.Glacius.AOE",
};
// คาถาหนึ่งที่มีหลาย lock (ชื่อ lock อื่นตรงกับ Spell_<ชื่อในเกม> จากคู่มือแล้ว)
const ALT_LOCKS = { alohomora: ["Spell_Alohomora_L2", "Spell_Alohomora_L3"] };
const lockCands = (s) => ALT_LOCKS[s.key] || [];
// v1.10.0 Talent ที่ใช้มานา: "dodge" = หายตัวแวบ · "heal" = ดื่มยาเพิ่มเลือด · รายชื่อ = ร่ายคาถานั้น (ชื่อใน DA_<ชื่อ>SpellRecord ของเกม)
// ที่ไม่อยู่ในนี้ = ทำงานเองตลอด ไม่มีจังหวะให้หัก
// ระวัง: ในเกม DA_StupefySpellRecord คือคลิกซ้ายธรรมดา (Basic Cast) ส่วน Stupefy จริงคือ StupefySpecialSend / Stinging
const STUPEFY_CASTS = ["StupefySpecialSend", "Stinging"];
const TALENT_USE = {
  swift: "dodge", wiggenweld_1: "heal", wiggenweld_2: "heal",
  stupefy_mastery: STUPEFY_CASTS, stupefy_expertise: STUPEFY_CASTS, stunning_curse: STUPEFY_CASTS,
  protego_expertise: ["Protego"], protego_mastery: ["Protego"], revelio_mastery: ["Revelio"], am_throw_expertise: ["Oppugno"], petrificus_mastery: ["StealthTakedown", "Petrificus"],
  incendio_mastery: ["Incendio"], accio_mastery: ["Accio"], levioso_mastery: ["Levioso"], confringo_mastery: ["Confringo"], diffindo_mastery: ["Diffindo"],
  depulso_mastery: ["Depulso"], bombarda_mastery: ["Expulso"], descendo_mastery: ["Descendo"], glacius_mastery: ["Glacius"], transformation_mastery: ["TransformationOverland"],
  knockback_curse: ["Flipendo"], disarming_curse: ["Expelliarmus"], slowing_curse: ["ArrestoMomentum"],
  crucio_mastery: ["Crucio"], imperio_mastery: ["Imperius"], avada_mastery: ["AvadaKedavra"],
};
const SPELL = new Map(SPELLS.map((s) => [s.key, s]));
const TALENT = new Map(TALENTS.map((t) => [t.key, t]));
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
// skills.byChar["<character id>"] = { name, spells: [key], talents: [key], at }
const skills = readJson(FILES.skills, {});
if (!skills.byChar || typeof skills.byChar !== "object") skills.byChar = {};
const config = readJson(FILES.config, {});
config.starter = Array.isArray(config.starter) ? config.starter.filter((k) => SPELL.has(k)) : [];
// v1.8.0 คาถาทุกอันต้องเรียนจากคัมภีร์ › ล้างคาถาเริ่มต้นเดิมครั้งเดียว (ของเดิมเก็บไว้ใน starterOld)
let migrated = false;
if (!config.v180) { if (config.starter.length) config.starterOld = config.starter; config.starter = []; config.v180 = true; migrated = true; }
const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
{
  const y = obj(config.year1);
  config.year1 = { spells: Array.isArray(y.spells) ? y.spells.filter((k) => SPELL.has(k)) : YEAR1_SPELLS.slice(), talents: Array.isArray(y.talents) ? y.talents.filter((k) => TALENT.has(k)) : YEAR1_TALENTS.slice() };
}
config.talentLv = obj(config.talentLv);     // { talentKey: เลเวล } ที่แอดมินแก้
config.talentManaBy = obj(config.talentManaBy);   // v1.10.0 { talentKey: มานา } ที่แอดมินตั้งแยก · ไม่มี = ค่ากลาง config.talentMana
config.img = obj(config.img);               // { "spell:accio": "<รูปในคลังของ Portkey_Bag>" }
config.scrollImg = obj(config.scrollImg);   // รูปคัมภีร์ แยกจากรูปคาถา
if (typeof config.scrollAll !== "string") config.scrollAll = "";   // รูปเดียวใช้กับคัมภีร์ทุกเล่ม
for (const [k, [def, lo, hi]] of Object.entries(NUMS)) { const n = Number(config[k]); config[k] = config[k] !== undefined && config[k] !== null && Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n))) : def; }
if (!config.lockIds || typeof config.lockIds !== "object") config.lockIds = {};       // { spellKey: "Spell_xxx" } แก้ชื่อในโค้ดเกมเอง
if (!config.autoLockIds || typeof config.autoLockIds !== "object") config.autoLockIds = {}; // v1.7.0 ชื่อที่ /skilltest หาเจอในเกม (จำไว้อัตโนมัติ)
if (!config.talentIds || typeof config.talentIds !== "object") config.talentIds = {}; // { talentKey: "<id ในเกม>" } แก้เองได้ (ชนะทุกอย่าง)
if (!config.autoTalentIds || typeof config.autoTalentIds !== "object") config.autoTalentIds = {}; // ที่ฝั่งเกมเดาจากชื่อได้ (จำไว้อัตโนมัติ)
// v1.2.0: v1.0–1.1 เก็บค่าที่เดาเองไว้ใน talentIds (อาจผิด) › ย้ายไป autoTalentIds ครั้งเดียว
if (!config.v120) { Object.assign(config.autoTalentIds, config.talentIds); config.talentIds = {}; config.v120 = true; migrated = true; }
// v1.9.0 รู้ชื่อจริงครบแล้ว › ล้างชื่อที่เคยเดา/ลองไว้ + ใส่ Revelio เป็นคาถาปี 1 (ครั้งเดียว)
if (!config.v190) {
  config.autoLockIds = {}; config.autoTalentIds = {}; config.lockSeen = {};
  if (!config.year1.spells.includes("revelio")) config.year1.spells.push("revelio");
  config.v190 = true; migrated = true;
}
if (migrated) { try { writeJson(FILES.config, config); } catch { /* ไม่เป็นไร */ } }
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
// ชื่อผู้เล่นในหน้าแอดมิน: ชื่อตัวละคร + บรรทัดสอง (Discord) มาจาก sixski-admin 1.21.0+ · รุ่นเก่า = ชื่อเดิม ไม่มีบรรทัดสอง
const subOf = (x, game) => { try { const h = host(); return h && typeof h.subOf === "function" ? h.subOf(x, game) : ""; } catch { return ""; } };
const charOf = (x, name) => { try { const h = host(); return (h && typeof h.charName === "function" && h.charName(x, name)) || name; } catch { return name; } };
function bag() { if (!bagApi) { try { bagApi = Exports.get(BAG, "api"); } catch { bagApi = null; } } return bagApi && typeof bagApi.registerItem === "function" ? bagApi : null; }
const can = (p, perm) => { try { return !!(host() && host().can(p, `${RES}.${perm}`)); } catch { return false; } };
const log = (type, a, t, d) => { try { host() && host().log(type, a, t, d); } catch { /* ไม่เป็นไร */ } };
function send(p, ev, data) { try { p.emit(ev, JSON.stringify(data)); } catch { /* ออกไปแล้ว */ } }
const notify = (p, msg, ok = true) => send(p, "pkskills:notify", { msg, ok });
const chat = (p, msg) => { try { p.sendChat(msg); } catch { /* ไม่เป็นไร */ } };
const refreshAdmin = () => { try { host() && host().refreshPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } };
const all = () => { try { return PlayerManager.getAll(); } catch { return []; } };
const nameOf = (p) => charOf(p, String((p && p.nickname) || "ผู้เล่น")); // ชื่อที่กรอกตอนสร้างตัวละคร
const sidOf = (p) => { try { return host() ? host().sidOf(p) : p.id; } catch { return p.id; } };
const parseD = (d) => (typeof d === "string" ? (() => { try { return JSON.parse(d); } catch { return {}; } })() : d || {});
const err = (e) => ({ error: e });

// ตัวละคร (ตัวระบุถาวรจาก hmp-core) · ยังโหลดไม่เสร็จ = null
function characterOf(p) {
  try {
    const c = typeof Imports === "object" && Imports ? Imports.get("hmp-core") : null;
    const ch = c && c.characters && c.characters.active(p);
    return ch && Number(ch.id) ? { id: String(ch.id), name: charOf(p, String(ch.name || ch.firstName || p.nickname || "")) } : null;
  } catch { return null; }
}
const cidOf = (p) => { const c = characterOf(p); return c ? c.id : null; };
// เลเวล: sixski-dungeon (ตัวเดียวกับหลอด EXP ใน HUD) · ไม่มี = null
function levelOf(p) {
  try { const a = Exports.get(LEVELS, "api"); if (a && typeof a.expOf === "function") { const e = a.expOf(p); const lv = Number(e && e.lv); if (Number.isFinite(lv)) return lv; } } catch { /* ไม่มี */ }
  return null;
}
// หลอด EXP เดียวกับใต้เลือด (0-100) · เลเวลตัน = 100
function expPct(p) {
  try { const e = Exports.get(LEVELS, "api").expOf(p); if (e.max) return 100; const n = (Number(e.exp) / Number(e.need)) * 100; return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n * 10) / 10)) : null; } catch { return null; }
}
// ชั้นปีจาก Portkey_School (1-7, มากกว่านั้น = จบแล้ว) · ไม่มีระบบโรงเรียน = 0 (ไม่แยกชั้นปี)
function yearOf(p) {
  try { const a = Exports.get(SCHOOL, "api"); if (a && typeof a.yearOf === "function") { const y = Number(a.yearOf(p)); if (y >= 1) return y; } } catch { /* ไม่มี */ }
  return 0;
}
const isHead = (p) => { try { const h = host(); return !!(h && typeof h.isHead === "function" && h.isHead(p)); } catch { return false; } };
const asStudent = new Set();   // accountId ของแอดมินที่กำลังดูแบบนักเรียน (/skillstudent)
const staffRank = (p) => can(p, "skillsGrant") || isHead(p);
const isStaff = (p) => staffRank(p) && !asStudent.has(p.accountId);
const isY1 = (kind, key) => config.year1[kind === "talent" ? "talents" : "spells"].includes(key);
const lvOf = (t) => Number(config.talentLv[t.key]) || t.lv;
// นักเรียนปี 1: ใช้ได้ชุดเดียว เลเวลตัน เห็นเฉพาะของปี 1
const isFirstYear = (p) => yearOf(p) === 1 && !isStaff(p);
const levelCap = (p) => (config.y1Cap > 0 && isFirstYear(p) ? config.y1Cap : 0);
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
// คาถาที่มีจริง = เริ่มต้น + เกมคุมเอง + ที่ได้มา · ร่ายพื้นฐานมาคู่กับ Stupefy (เกมผูก 2 อันนี้ไว้ด้วยกัน)
function spellsOf(r) {
  const own = new Set([...ALWAYS, ...config.starter, ...((r && r.spells) || [])]);
  if (!own.has("stupefy")) own.delete("basic_cast");
  return [...own].filter((k) => SPELL.has(k));
}
function hasSpell(r, key) { return spellsOf(r).includes(key); }
function talentsOf(r) { return ((r && r.talents) || []).filter((k) => TALENT.has(k)); }
const lockIdOf = (s) => (s.game ? String(config.lockIds[s.key] || config.autoLockIds[s.key] || `Spell_${s.game}`) : null);
// v1.7.0 ชื่อสำรอง: ส่งทุกชื่อ ชื่อที่เกมไม่รู้จักจะถูกข้าม · แอดมินแก้เอง (lockIds) = ส่งชื่อนั้นชื่อเดียว
const lockIdsOf = (s) => (s.game ? (config.lockIds[s.key] ? [lockIdOf(s)] : [...new Set([lockIdOf(s), `Spell_${s.game}`, ...lockCands(s)])]) : []);
// v1.3.0 รูปไอคอนคาถา (ตัดจากหน้าวางคาถาของเกม) ui/img/spell_<key>.png, talent_<key>.png · ไม่มีไฟล์ = ""
const IMG_DIR = path.join(findResDir(), "ui", "img");
const imgCache = new Map();
function ownImg(kind, key) {
  const file = `${kind}_${key}`;
  if (imgCache.has(file)) return imgCache.get(file);
  let url = "";
  try { if (/^[a-z0-9_]+$/.test(file) && fs.existsSync(path.join(IMG_DIR, `${file}.png`))) url = `fw://resources/${RES}/ui/img/${file}.png`; } catch { /* ไม่มี */ }
  imgCache.set(file, url); return url;
}
// v1.8.0 รูปที่แอดมินเลือกจากคลังของ Portkey_Bag (path ในคลัง) · ไม่ตั้ง = รูปเดิม
const libUrl = (v) => (!v ? "" : /^(https?:|\/|data:|fw:)/.test(v) ? v : `fw://resources/${BAG}/ui/${v}`);
const rawImg = (kind, key) => config.img[`${kind}:${key}`] || ownImg(kind, key);
const rawScroll = (kind, key) => config.scrollImg[`${kind}:${key}`] || config.scrollAll || rawImg(kind, key);
const imgUrl = (kind, key) => libUrl(rawImg(kind, key));
// ชื่อในแถบคาถาของเกม (Spells.loadout) -> ข้อมูลไว้วาดแถบคาถา
const normName = (x) => String(x || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const byGame = new Set(SPELLS.filter((s) => s.game).map((s) => normName(s.game)));
function barMap() {
  const out = {};
  for (const s of SPELLS) {
    if (!s.game) continue;
    const v = { key: s.key, en: s.en, cat: s.cat, img: imgUrl("spell", s.key) };
    // ชื่อในเกมชนะเสมอ ("Transformation" ในเกม = Altering Spell ไม่ใช่คาถา Transformation)
    for (const n of [s.en, s.key]) if (!byGame.has(normName(n))) out[normName(n)] = v;
    out[normName(s.game)] = v;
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
// Talent ที่ต้องสั่งเกมเอง · Spell Knowledge เกมจัดให้ตาม bonusLoadouts (สั่งซ้ำจะตีกัน)
const inGame = (t) => !t.server && !SPELL_KNOWLEDGE.includes(t.key);
function policyOf(r, p) {
  const blocked = castBlock(p), staff = isStaff(p);
  const own = new Set(blocked ? [] : staff ? SPELLS.map((s) => s.key) : spellsOf(r));   // แอดมินใช้ได้ทุกคาถา (ไม่แก้ข้อมูลที่เรียนไว้)
  const lockIds = SPELLS.filter((s) => s.game && own.has(s.key)).flatMap(lockIdsOf);
  const relockIds = SPELLS.filter((s) => s.game && !own.has(s.key)).flatMap(lockIdsOf);
  const tal = new Set(talentsOf(r));
  const owned = SPELLS.filter((s) => s.game && own.has(s.key));
  const noSwift = swiftHeld.has(p && p.id);   // v1.10.0 มานาไม่พอ = ปิด Swift ชั่วคราว (ยังกลิ้งหลบได้)
  return {
    lockIds, relockIds, swiftHold: noSwift,
    cid: cidOf(p), slots: cleanSlots(r && r.slots),   // v1.11.0 คาถาที่ผู้เล่นวางไว้ (ไม่เคยวาง = โล่ง)
    ownNames: owned.map((s) => s.game),
    slotNames: owned.filter((s) => s.cat !== "essential").map((s) => s.game),   // คาถาพื้นฐานใช้ปุ่มของตัวเอง ไม่ต้องวางช่อง
    bonusLoadouts: staff ? 3 : yearOf(p) === 1 ? 0 : SPELL_KNOWLEDGE.filter((k) => tal.has(k)).length,
    protegoMana: tal.has("protego_mana"),
    talents: TALENTS.filter(inGame).map((t) => ({ key: t.key, en: t.en, id: talentIdOf(t.key), own: tal.has(t.key) && !(noSwift && t.key === "swift"), tag: TALENT_TAGS[t.key] ? TAG + TALENT_TAGS[t.key] : undefined })),
    zeroPoints: config.zeroTalentPoints !== false,
    bar: !(r && r.bar === false),   // v1.3.0 แถบคาถาแบบเกม (/skillbar ปิด/เปิด ต่อตัวละคร)
    barMap: barMap(),
    blocked,
    // v1.7.0 ชื่อที่ /skilltest ยืนยันว่ามีในเกม (ล็อกอยู่) › ฝั่งเกมปลดผ่านระบบล็อกของเกมอีกทาง
    logicUnlock: blocked ? [] : owned.map(lockIdOf).filter((id) => config.lockSeen && config.lockSeen[id]),
  };
}
// v1.11.0 ช่องคาถา 4 ชุด x 4 ช่อง: เก็บเป็น key ของคาถาที่วางช่องได้ · ในชุดเดียวกันไม่ซ้ำ
const slotable = (k) => { const s = typeof k === "string" ? SPELL.get(k) : null; return !!(s && s.game && s.cat !== "essential"); };
function cleanSlots(v) {
  return [0, 1, 2, 3].map((i) => { const L = Array.isArray(v) && Array.isArray(v[i]) ? v[i] : []; return [0, 1, 2, 3].map((k) => (slotable(L[k]) && L.indexOf(L[k]) === k ? L[k] : null)); });
}
Events.onClient("pkskills:slots", (p, raw) => {
  const d = parseD(raw), r = ensureRec(p);
  if (!r || String(d.cid) !== cidOf(p) || !Array.isArray(d.sets)) return;   // เปลี่ยนตัวละครไปแล้ว = ไม่เก็บ
  r.slots = cleanSlots(d.sets); save("skills");
});
function apply(p) {
  const r = ensureRec(p);
  if (!r) return false;
  send(p, "pkskills:apply", policyOf(r, p));
  lastSig.set(p.id, sigOf(p));
  return true;
}
// v1.8.0 เช็กทุก 20 วิ: เกมยังไม่เคยตอบกลับ / เลื่อนชั้น / ยศเปลี่ยน / ด่านร่ายเวทเปลี่ยน › ส่งให้ใหม่เอง ไม่ต้องพิมพ์คำสั่ง
const lastSig = new Map();   // player.id -> สถานะตอนส่งล่าสุด
const sigOf = (p) => `${cidOf(p)}|${yearOf(p)}|${isStaff(p)}|${castBlock(p)}`;
function recheck() { for (const p of all()) if (cidOf(p) && (!lastReport.has(p.id) || lastSig.get(p.id) !== sigOf(p))) apply(p); }
setInterval(recheck, 20000);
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
  const early = isFirstYear(p) && !isY1(kind, def.key) ? `${def.en} เป็นของปี 2 ขึ้นไป เลื่อนชั้นก่อนถึงเรียนได้` : null;
  if (kind === "spell") return hasSpell(r, def.key) ? `มีคาถา ${def.en} อยู่แล้ว` : early;
  if (r.talents.includes(def.key)) return `มี Talent ${def.en} อยู่แล้ว`;
  if (early) return early;
  const lv = levelOf(p);
  if (lv == null) return "อ่านเลเวลไม่ได้ (sixski-dungeon ไม่ทำงาน) ลองใหม่ภายหลัง";
  if (lv < lvOf(def)) return `ต้องเลเวล ${lvOf(def)} ขึ้นไป (ตอนนี้เลเวล ${lv})`;
  if (PREV[def.key] && !r.talents.includes(PREV[def.key])) return `ต้องมี Talent ${TALENT.get(PREV[def.key]).en} ก่อน`;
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
      B.registerItem(itemOf("spell", s.key), { label: `คัมภีร์ ${s.en}`, icon: s.forbidden ? "☠️" : "📜", image: rawScroll("spell", s.key), category: "skills", weight: 1, maxStack: 10, managedBy: RES,
        desc: `คลิกขวา › 📖 เรียน = ได้คาถา ${s.en} (${s.th}) · หมวด${SPELL_CATS[s.cat]}${s.forbidden ? " · คาถาต้องห้าม" : ""}` });
    }
    for (const t of TALENTS) {
      B.registerItem(itemOf("talent", t.key), { label: `คัมภีร์ ${t.en}`, icon: "📘", image: rawScroll("talent", t.key), category: "skills", weight: 1, maxStack: 10, managedBy: RES,
        desc: `คลิกขวา › 📖 เรียน = ได้ Talent ${t.en}: ${t.th} · ต้องเลเวล ${lvOf(t)}+${t.needs ? ` · ต้องมีคาถา ${SPELL.get(t.needs).en}` : ""}` });
    }
    if (typeof B.registerItemMenu === "function") B.registerItemMenu(MENU_ID, { list: itemMenuList, run: itemMenuRun });
    itemsReady = true;
    return true;
  } catch (e) { console.warn(`[${RES}] register bag items: ${e.message}`); return false; }
}
const itemCount = (p, kind, key) => { try { const B = bag(); return B && typeof B.count === "function" ? Number(B.count(p, itemOf(kind, key))) || 0 : 0; } catch { return 0; } };
// รูปในกระเป๋า: ล้างรูปแล้ว registerItem จะเก็บของเดิมไว้ จึงต้องสั่งแก้ตรงๆ
function syncImage(kind, key) { const B = bag(); if (!B || typeof B.setItem !== "function") return; try { B.setItem(itemOf(kind, key), { image: rawScroll(kind, key) }); } catch (e) { console.warn(`[${RES}] item image: ${e.message}`); } }
function syncAllImages() { for (const s of SPELLS) if (scrollable(s)) syncImage("spell", s.key); for (const t of TALENTS) syncImage("talent", t.key); }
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
Events.onClient("pkskills:hello", (p) => {
  applyWhenReady(p);
  const L = lessons.get(p.id); if (L && L.state !== "pass") { if (L.state === "run") { L.state = "fail"; lessonTell(L, "fail"); } lessonShow(p, L); }   // v1.18.0 หน้าเกมโหลดใหม่ระหว่างคาบ
});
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
    bar: String(d.bar || "").slice(0, 80), slotData: typeof d.slotData === "boolean" ? d.slotData : null, swift: String(d.swift || "").slice(0, 80), repaired: Number(d.repaired) || 0, book: String(d.book || "").slice(0, 80), setKeys: String(d.setKeys || "").slice(0, 80), castKeys: String(d.castKeys || "").slice(0, 120),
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
// ---------------------------------------------------------------------
// v1.10.0 💧 Talent ใช้มานา (มานาอยู่ใน sixski-hud · ไม่มี sixski-hud = ไม่หัก ทุก Talent ใช้ได้ปกติ)
// ---------------------------------------------------------------------
function hudApi() { try { const h = Exports.get(HUD, "api"); return h && typeof h.addMana === "function" && typeof h.getMana === "function" ? h : null; } catch { return null; } }
const talentMana = (key) => (!TALENT_USE[key] ? 0 : config.talentManaBy[key] != null ? Number(config.talentManaBy[key]) || 0 : config.talentMana);
const lastCast = new Map();   // player.id -> ข้อความไว้ดูใน /skillcheck
// "/Game/.../DA_AccioSpellRecord.DA_AccioSpellRecord" -> "accio"
// v1.23.0 💧 มานารายคาถา: ค่าจริงเก็บที่ sixski-hud ที่เดียว (ตั้งในหน้าสกิล) · ชื่อที่เกมส่งมาตอนร่าย ส่วนใหญ่ = ชื่อในเกมของคาถา ยกเว้นด้านล่าง
const SPELL_CASTS = { basic_cast: ["Stupefy"], stupefy: STUPEFY_CASTS, petrificus: ["Petrificus", "StealthTakedown"] };
const castsOf = (s) => (SPELL_CASTS[s.key] || (s.game ? [s.game] : [])).map(normName);
function spellCosts() { const h = hudApi(); if (!h || typeof h.spellCosts !== "function") return null; try { return h.spellCosts(); } catch (e) { console.error(`[${RES}] ${HUD} spellCosts failed: ${e && e.message}`); return null; } }
const costOfSpell = (c, s) => { const k = c && castsOf(s).find((n) => c.costs[n] != null); return k ? c.costs[k] : null; };   // null = ใช้ค่ากลาง
// ค่าที่แนะนำ · ไม่อยู่ในนี้ = ค่ากลาง
const REC_MANA = { basic_cast: 1, revelio: 1, lumos: 1, reparo: 1, alohomora: 1, wingardium: 1, aguamenti: 1, beast_brush: 1, beast_feed: 1, nab_sack: 1, conjuring: 1, altering: 1, evanesco: 1,
  protego: 3, stupefy: 3, confringo: 8, diffindo: 8, incendio: 8, transformation: 10, bombarda: 12, crucio: 20, imperio: 20, avada: 40 };
const castName = (path) => normName(String(path || "").split(/[./]/).pop().replace(/^DA_/, "").replace(/^Spell_/, "").replace(/SpellRecord(DH)?$/, ""));
// มานาที่ Talent กินเพิ่มจากการร่ายครั้งนี้ (sixski-hud เรียกตอนร่าย แล้วหักรวมกับค่าคาถา) · หลาย Talent ในคาถาเดียว = คิดเฉพาะอันที่แพงสุด
function castMana(p, spell) {
  const name = castName(spell);
  let cost = 0, by = "";
  for (const key of talentsOf(recOf(cidOf(p)))) {
    const use = TALENT_USE[key];
    if (Array.isArray(use) && use.some((n) => normName(n) === name) && talentMana(key) > cost) { cost = talentMana(key); by = key; }
  }
  lastCast.set(p.id, `${name || "?"} +${cost}${by ? ` (${by})` : ""}`);
  return cost;
}
// Swift: หายตัวแวบแล้วหักมานา · มานาไม่พอ = ให้เกมถอด Swift ไว้ก่อน พอมานาถึงแล้วใส่คืน
const swiftHeld = new Set();   // player.id
function swiftCheck(p) {
  const h = hudApi(), cost = talentMana("swift");
  let hold = false;
  if (h && cost > 0 && talentsOf(recOf(cidOf(p))).includes("swift")) { try { hold = Number(h.getMana(p)) < cost; } catch { hold = false; } }
  if (hold === swiftHeld.has(p.id)) return;
  if (hold) swiftHeld.add(p.id); else swiftHeld.delete(p.id);
  send(p, "pkskills:swift", { hold });
}
setInterval(() => { for (const p of all()) swiftCheck(p); }, 1000);
Events.onClient("pkskills:swift", (p) => {
  const h = hudApi(), cost = talentMana("swift");
  if (!h || cost <= 0 || !talentsOf(recOf(cidOf(p))).includes("swift")) return;
  try { h.addMana(p, -cost); } catch (e) { console.warn(`[${RES}] swift mana: ${e.message}`); }
  lastCast.set(p.id, `swift -${cost}`);
  swiftCheck(p);
});
// ยาเพิ่มเลือด: มานาไม่พอ = ดื่มได้ แต่ไม่ได้โบนัส · ยาขวดเดียวมีหลายผล = หักครั้งเดียว
const healPaid = new Map();   // character id -> เวลาที่หักล่าสุด
function healBonus(p) {
  const cid = cidOf(p), t = talentsOf(recOf(cid));
  const key = t.includes("wiggenweld_2") ? "wiggenweld_2" : t.includes("wiggenweld_1") ? "wiggenweld_1" : null;
  if (!key) return 0;
  const cost = talentMana(key), h = hudApi();
  if (h && cost > 0 && Date.now() - (healPaid.get(cid) || 0) > 500) {
    try { if (Number(h.getMana(p)) < cost) return 0; h.addMana(p, -cost); healPaid.set(cid, Date.now()); } catch (e) { console.warn(`[${RES}] potion mana: ${e.message}`); }
  }
  return key === "wiggenweld_2" ? config.healPct2 : config.healPct1;
}
// v1.8.0 Protego Mana: ร่าย Protego แล้วได้มานา (เซิร์ฟเช็กสิทธิ์และเวลาพักเอง)
const manaAt = new Map();   // character id -> เวลาที่ได้ล่าสุด
Events.onClient("pkskills:protego", (p) => {
  const cid = cidOf(p), r = recOf(cid);
  if (!r || !talentsOf(r).includes("protego_mana") || castBlock(p) || !(isStaff(p) || hasSpell(r, "protego"))) return;
  if (Date.now() - (manaAt.get(cid) || 0) < config.manaCd * 1000 || config.manaGain <= 0) return;
  const h = hudApi();
  if (!h) return;
  manaAt.set(cid, Date.now());
  try { h.addMana(p, config.manaGain); } catch (e) { console.warn(`[${RES}] addMana: ${e.message}`); }
});

// ---------------------------------------------------------------------
// v1.8.0 📖 สมุดคาถา (กด I)
// ---------------------------------------------------------------------
function bookState(p) {
  const r = ensureRec(p); if (!r) return null;
  const staff = isStaff(p), first = isFirstYear(p), year = yearOf(p), lv = levelOf(p), pol = policyOf(r, p);
  const learned = new Set(spellsOf(r)), tal = new Set(talentsOf(r));
  const spells = SPELLS.map((s) => {
    const own = staff || learned.has(s.key);
    return { key: s.key, en: s.en, th: s.th, cat: s.cat, game: s.game, slot: !!s.game && s.cat !== "essential", img: imgUrl("spell", s.key), y1: isY1("spell", s.key), own,
      scroll: !own && itemCount(p, "spell", s.key === "basic_cast" ? "stupefy" : s.key) > 0 };
  }).filter((s) => !first || s.y1 || (s.own && s.game));   // ปี 1 เห็นเฉพาะของปี 1 (และที่เคยได้มาแล้ว)
  const talents = TALENTS.map((t) => {
    const own = tal.has(t.key);
    return { key: t.key, en: t.en, th: talentText(t), lv: lvOf(t), mana: talentMana(t.key), img: imgUrl("talent", t.key), y1: isY1("talent", t.key), own, scroll: !own && itemCount(p, "talent", t.key) > 0, why: own ? null : scrollBlock(p, r, "talent", t) };
  }).filter((t) => !first || t.y1 || t.own);
  return {
    name: r.name, year, lv, exp: expPct(p), cap: levelCap(p), staff, first, head: staff && isHead(p), canScroll: staff && can(p, "skillsScroll") && itemsReady,
    blocked: castBlock(p), sets: 1 + pol.bonusLoadouts, spells, talents,
    look: staff ? { start: spellsOf(null), cap: config.y1Cap } : null,   // v1.24.0 ปุ่มดูแบบปี 1 / ปี 2-7 ในสมุด (ดูอย่างเดียว สกิลของแอดมินไม่เปลี่ยน)
    players: staff && can(p, "skillsScroll") ? all().map((x) => { const c = characterOf(x); return c ? { sid: String(sidOf(x)), name: c.name, year: yearOf(x) } : null; }).filter(Boolean) : [],
  };
}
// ข้อความผลของ Talent ที่ขึ้นกับตัวเลขที่แอดมินตั้ง
function talentText(t) {
  if (t.key === "protego_mana") return `ร่าย Protego แล้วได้มานา +${config.manaGain} (ทุก ${config.manaCd} วินาที)`;
  if (t.key === "wiggenweld_1") return `ยาเพิ่มเลือดแรงขึ้น ${config.healPct1}%`;
  if (t.key === "wiggenweld_2") return `ยาเพิ่มเลือดแรงขึ้น ${config.healPct2}% (แทนขั้น I)`;
  return t.th;
}
// v1.25.0 📍 จุดเล่นเสียง: แอดมินเลือกเสียงจากคลังเสียง (Portkey_Effects 3.7.0+) แทนเสียงสมุดคาถาได้ · ส่งไปกับข้อมูลสมุด
const SND_SLOTS = [{ k: "paw", name: "เปิดสมุดคาถา (หัวเข็มขัดอุ้งเท้า)", def: `/${RES}/ui/paw-belt.mp3` }, { k: "flip", name: "พลิกหน้าสมุดคาถา", def: `/${RES}/ui/page-flip.mp3` }];
let sndMap = {};
function sndSlots() { let e = null; try { e = Exports.get("Portkey_Effects", "api"); } catch { e = null; } if (!e || typeof e.soundSlots !== "function") return; try { sndMap = e.soundSlots(RES, SND_SLOTS) || {}; } catch { /* ไว้รอบหน้า */ } }
const sndTimer = setInterval(sndSlots, 5000), sndFirst = setTimeout(sndSlots, 1500);
function sendBook(p) { const s = bookState(p); if (s) send(p, "pkskills:book", { ...s, snds: sndMap }); else notify(p, "ยังโหลดตัวละครไม่เสร็จ ลองใหม่อีกครั้ง", false); }
Events.onClient("pkskills:bookGet", (p) => { sendBook(p); });
// คลังรูปของกระเป๋า (เฉพาะคนที่เปลี่ยนรูปได้) ส่งเป็นชุด กันข้อความยาวเกิน
function libImages() { const B = bag(); try { return B && typeof B.images === "function" ? (B.images() || []).filter((x) => x && typeof x.path === "string").map((x) => ({ path: x.path, name: String(x.name || "") })) : []; } catch { return []; } }
Events.onClient("pkskills:bookImages", (p) => {
  if (!isHead(p)) return;
  const L = libImages().map((x) => ({ ...x, url: libUrl(x.path) }));
  for (let i = 0; i === 0 || i < L.length; i += 120) send(p, "pkskills:images", { first: i === 0, list: L.slice(i, i + 120) });
});
// ปุ่มแอดมินในสมุด: ใช้คำสั่งเดียวกับเมนูแอดมิน (เช็กสิทธิ์ในแต่ละคำสั่ง)
const BOOK_ACTS = ["image", "scroll"];
Events.onClient("pkskills:bookAct", (p, raw) => {
  const d = parseD(raw), type = String(d.type || "");
  if (!BOOK_ACTS.includes(type)) return;
  const r = ADMIN_ACTS[type](p, obj(d.data));
  if (r && r.error) notify(p, r.error, false); else if (typeof r === "string") notify(p, r);
  refreshAdmin(); sendBook(p);
});
Events.on("playerDisconnect", (p) => { const L = lessons.get(p.id); if (L) { lessons.delete(p.id); lessonTell(L, "left"); } lessonRep.delete(p.id); lastSig.delete(p.id); probeOf.delete(p.id); lastReport.delete(p.id); waiting.delete(p.id); swiftHeld.delete(p.id); lastCast.delete(p.id); });

// ---------------------------------------------------------------------
// v1.18.0 🎓 ฝึกคาถา / Talent ด้วยมินิเกมลากเส้นของเกม (Portkey_Book เปิดคาบแล้วเรียกผ่าน api.lessonOpen)
// - บทที่เกมมีอยู่แล้ว (SpellLearning.supportedSpells) ใช้ของเกม · ที่เหลือใช้ลายใน server/glyphs.json
// - ฝั่งเกมบอกแค่ "เล่นจบ" · สิทธิ์และการปลดคาถาเซิร์ฟเช็กเองทุกครั้ง
// ---------------------------------------------------------------------
const GLYPHS = readJson(path.join(findResDir(), "server", "glyphs.json"), {});
const LESSON_MIN_MS = 3000;       // เล่นจบเร็วกว่านี้ = ไม่นับ
const CHASE = 6;                  // วินาทีก่อนประกายไฟแดงเริ่มไล่ (ปกติ) · อาจารย์เลือกได้ผ่าน lessonOpen({ chase })
/** v1.19.0 ทุกคนเจอความยากเดียวกัน ไม่ขึ้นกับความยากที่ผู้เล่นตั้งในเกม */
const chaserOf = (sec) => { const n = Number(sec), v = n > 0 ? Math.min(30, Math.max(1, n)) : CHASE; return { story: v, easy: v, normal: v, hard: v }; };
const lessons = new Map();        // player.id -> { token, kind, key, test, sub, cb, startAt, state }
const lessonRep = new Map();      // player.id -> ผล /lessoncheck
let lessonSeq = 1;
const defOf = (kind, key) => (kind === "talent" ? TALENT : SPELL).get(String(key || "")) || null;
// ชื่อบทเรียนของเกมที่ตรงกับคาถานี้ (Talent ไม่มีในเกม)
function stockNames(s) {
  return [s.game, s.en, s.key].filter((n, i) => n && (i === 0 || !byGame.has(normName(n)) || normName(n) === normName(s.game)));
}
// ข้อมูลมินิเกมที่ส่งให้ฝั่งเกม · ไม่มีลายของตัวเอง = ใช้ลาย Basic Cast แทน (กันเปิดไม่ได้)
function lessonGame(kind, def, chase) {
  const own = GLYPHS[`${kind}:${def.key}`], g = own || GLYPHS["spell:basic_cast"] || null, idOf = (k, key) => `pk_${k[0]}_${key}`.slice(0, 32);
  const art = own ? idOf(kind, def.key) : idOf("spell", "basic_cast");   // รูปเส้น: tools/lesson-art.py
  return {
    names: kind === "spell" ? stockNames(def) : [], chaser: chaserOf(chase),
    glyph: g ? { id: idOf(kind, def.key), title: own ? g.title : def.en.toUpperCase(), path: g.path, checkpoints: g.cp.map(([at, button]) => ({ at, button })), chaser: chaserOf(chase),
      art: { path: `ui/img/lesson/${art}.png`, mask: `ui/img/lesson/${art}_m.png` },
      icon: ownImg(kind, def.key) ? `ui/img/${kind}_${def.key}.png` : undefined } : null,
  };
}
const lessonSend = (p, L, op, extra) => send(p, "pkskills:lesson", { op, token: L.token, ...extra });
function lessonShow(p, L, state) {
  const def = defOf(L.kind, L.key);
  lessonSend(p, L, "open", { state: state || L.state, kind: L.kind, en: def.en, th: L.kind === "talent" ? talentText(def) : def.th, img: imgUrl(L.kind, L.key), sub: L.sub, test: L.test, ...lessonGame(L.kind, def, L.chase) });
}
/** เปิดการ์ดฝึกให้คนนี้ · o: { kind, key, sub, test, auto, state, give: false = ผ่านแล้วยังไม่ให้คาถา, chase: วินาทีก่อนไฟแดงไล่ }
 *  cb(เหตุการณ์, ข้อมูล): start / later / fail / err / left / pass · pass คืน { t } = บรรทัดล่างของการ์ดผ่าน */
function lessonOpen(p, o, cb) {
  const kind = o && o.kind === "talent" ? "talent" : "spell", def = defOf(kind, o && o.key);
  if (!def) return "ไม่รู้จักสกิลนี้";
  if (!ensureRec(p)) return "ผู้เล่นยังโหลดตัวละครไม่เสร็จ";
  lessonClose(p);
  const L = { token: `L${lessonSeq++}_${Math.random().toString(36).slice(2, 10)}`, cid: cidOf(p), kind, key: def.key, test: !!o.test, give: o.give !== false, chase: Number(o.chase) || CHASE, sub: String(o.sub || "").slice(0, 120), cb: typeof cb === "function" ? cb : null, startAt: 0, state: o.auto ? "auto" : o.state === "later" ? "later" : "invite" };
  lessons.set(p.id, L);
  lessonShow(p, L);
  return null;
}
function lessonClose(p, msg) {
  const L = lessons.get(p.id); if (!L) return false;
  lessons.delete(p.id);
  lessonSend(p, L, "close", { msg: msg || "" });
  return true;
}
function lessonTell(L, ev, d) { if (!L.cb) return null; try { return L.cb(ev, d || {}) || null; } catch (e) { console.warn(`[${RES}] lesson ${ev}: ${e && e.message}`); return null; } }
/** ฝึกได้ไหม: null = ได้ · ข้อความ = ติดอะไร (มีอยู่แล้ว = ฝึกซ้ำได้) */
function lessonBlock(p, kind, key) {
  const r = ensureRec(p), def = defOf(kind, key);
  if (!r || !def) return "ยังโหลดตัวละครไม่เสร็จ";
  if (lessonOwns(r, kind, key)) return null;
  const lv = kind === "talent" ? levelOf(p) : null;
  if (lv != null && lv < lvOf(def)) return `ขาดอีก ${lvOf(def) - lv} เลเวล`;
  return scrollBlock(p, r, kind, def);
}
// คาถาที่เกมคุมเอง (ไม่มีล็อก) ถือว่ามีอยู่แล้วเสมอ
const lessonOwns = (r, kind, key) => (kind === "talent" ? r.talents.includes(key) : !SPELL.get(key).game || hasSpell(r, key));
Events.onClient("pkskills:lesson", (p, raw) => {
  const d = parseD(raw), ev = String(d.ev || "");
  if (ev === "check") {
    if (!staffRank(p)) return;
    const rep = lessonRep.get(p.id) || { bad: [], ok: 0, art: 0, artErr: "" };
    if (Array.isArray(d.names)) { rep.names = d.names.map((x) => String(x).slice(0, 60)).slice(0, 100); rep.api = !!d.api; rep.define = !!d.define; rep.err = String(d.err || "").slice(0, 120); }
    if (Array.isArray(d.bad)) rep.bad.push(...d.bad.slice(0, 60).map((x) => String(x).slice(0, 100)));
    rep.ok += Math.max(0, Math.min(60, Number(d.ok) || 0));
    rep.art += Math.max(0, Math.min(60, Number(d.art) || 0)); rep.artErr = rep.artErr || String(d.artErr || "").slice(0, 100);
    lessonRep.set(p.id, rep); return;
  }
  const L = lessons.get(p.id);
  if (!L || d.token !== L.token || L.cid !== cidOf(p)) return;
  if (ev === "start") {
    if (L.state === "run" || L.state === "pass") return;
    L.state = "run"; L.startAt = Date.now(); lessonTell(L, "start"); return;
  }
  if (ev === "later") { if (L.state === "pass") return; L.state = "later"; lessonTell(L, "later"); return; }
  if (ev === "err") { L.state = "later"; const why = String(d.reason || "?").slice(0, 80); L.err = why; lessonTell(L, "err", { reason: why }); if (L.test) chat(p, `[lesson] เปิดมินิเกมไม่ได้: ${why}`); return; }
  if (L.state !== "run") return;
  if (ev === "fail" || (ev === "done" && Date.now() - L.startAt < LESSON_MIN_MS)) { L.state = "fail"; lessonTell(L, "fail"); if (ev === "done") lessonSend(p, L, "fail"); return; }
  if (ev !== "done") return;
  L.state = "pass";
  const def = defOf(L.kind, L.key), r = ensureRec(p), had = lessonOwns(r, L.kind, L.key);
  let gained = false;
  if (!L.test && L.give && !had && !lessonBlock(p, L.kind, L.key)) { gained = !grant(r, L.kind, L.key); if (gained) { apply(p); refreshAdmin(); log("skills", null, p, { lesson: L.key, kind: L.kind }); } }
  lessons.delete(p.id);
  const out = lessonTell(L, "pass", { gained, had }) || {};
  const slot = gained && L.kind === "spell" && slotable(L.key);
  lessonSend(p, L, "pass", { h: L.test ? `${def.en} ผ่าน` : gained ? `ได้${L.kind === "spell" ? "คาถา" : " Talent"} ${def.en}` : `${L.give ? "ผ่าน" : "วาดผ่านแล้ว"} ${def.en}`, t: L.test ? "ทดสอบเท่านั้น ไม่ได้คาถา ตรา หรือแต้ม" : String(out.t || (had && L.give ? "มีอยู่แล้ว ฝึกทบทวนผ่าน" : "")).slice(0, 160), book: slot });
});
/** หาคาถา / Talent จากชื่อที่พิมพ์ (ตรงตัวก่อน แล้วค่อยขึ้นต้นด้วย / มีคำนี้) */
function findSkill(text) {
  const n = normName(text); if (!n) return null;
  const list = [...SPELLS.map((s) => ["spell", s]), ...TALENTS.map((t) => ["talent", t])];
  const hit = (f) => list.find(([, x]) => f(normName(x.en)) || f(normName(x.key)));
  const r = hit((x) => x === n) || hit((x) => x.startsWith(n)) || hit((x) => x.includes(n));
  return r ? { kind: r[0], def: r[1] } : null;
}
const verOk = (v, a, b) => { const [x, y] = String(v || "0").split(".").map(Number); return x > a || (x === a && y >= b); };
/** v1.19.0 ผู้เล่นจากเลขบนหัว หรือชื่อในเกม (ชื่อตัวละคร) */
function playerFor(text) {
  const q = String(text || "").trim().toLowerCase().replace(/^#/, ""); if (!q) return null;
  if (/^\d+$/.test(q)) return all().find((x) => String(sidOf(x)) === q) || null;
  const list = all().map((x) => [x, String((characterOf(x) || {}).name || "").toLowerCase()]).filter(([, n]) => n);
  const hit = list.find(([, n]) => n === q) || list.find(([, n]) => n.startsWith(q)) || list.find(([, n]) => n.includes(q));
  return hit ? hit[0] : null;
}
/** "protego" = ตัวเอง · "2 protego" / "Jake Stone protego" = เปิดให้คนนั้น */
function lessonArgs(p, text) {
  const own = findSkill(text); if (own) return { to: p, f: own };
  const w = text.split(/\s+/); let skill = null;
  for (let i = 1; i < w.length; i++) { const f = findSkill(w.slice(i).join(" ")); if (!f) continue; skill = skill || w.slice(0, i).join(" "); const to = playerFor(w.slice(0, i).join(" ")); if (to) return { to, f }; }
  return { e: skill ? `ไม่พบผู้เล่น "${skill.slice(0, 40)}" · ออนไลน์อยู่: ${all().map((x) => `${sidOf(x)} ${(characterOf(x) || {}).name || "(ยังโหลดไม่เสร็จ)"}`).join(", ").slice(0, 300)}` : `ไม่พบคาถาหรือ Talent ชื่อ "${text.slice(0, 40)}"` };
}
function lessonCheck(p) {
  lessonRep.delete(p.id);
  send(p, "pkskills:lesson", { op: "check" });
  const list = [...SPELLS.map((s) => ["spell", s]), ...TALENTS.map((t) => ["talent", t])].filter(([k, x]) => GLYPHS[`${k}:${x.key}`]).map(([k, x]) => lessonGame(k, x).glyph);
  for (let i = 0; i < list.length; i += 10) send(p, "pkskills:lesson", { op: "define", list: list.slice(i, i + 10) });
}
function lessonLines(p) {
  const rep = lessonRep.get(p.id), out = [`[lesson] Portkey_Skills v${VERSION} · ลายที่วาดเอง ${Object.keys(GLYPHS).length}/58`];
  const book = (() => { try { return Exports.get("Portkey_Book", "api"); } catch { return null; } })();
  out.push(`ภารกิจฝึกวาดในหน้าอาจารย์ (Portkey_Book 1.7.0+): ${book && typeof book.classInfo === "function" && verOk(book.version, 1, 7) ? "✅" : "❌"}`);
  if (!rep || !rep.names) { out.push("❌ เกมยังไม่ตอบกลับ ลองพิมพ์ /lessoncheck อีกครั้ง"); return out; }
  out.push(`มินิเกมของเกม: ${rep.api ? "✅" : `❌ ${rep.err || "เกมรุ่นนี้ไม่มี"}`} · วาดบทเองได้: ${rep.define ? "✅" : "❌"}`);
  const known = new Set(rep.names.map(normName));
  const stock = SPELLS.filter((s) => stockNames(s).some((n) => known.has(normName(n)))), ours = SPELLS.filter((s) => !stock.includes(s));
  out.push(`ใช้ลายของเกม ${stock.length} คาถา: ${stock.map((s) => s.en).join(", ") || "-"}`);
  out.push(`ใช้ลายที่วาดเอง ${ours.length} คาถา: ${ours.map((s) => s.en + (GLYPHS[`spell:${s.key}`] ? "" : " (ลายสำรอง)")).join(", ") || "-"} · Talent ${TALENTS.length} อัน`);
  out.push(`เกมรับลายที่วาดเอง ${rep.ok}/${Object.keys(GLYPHS).length}${rep.bad.length ? ` · ไม่ผ่าน: ${rep.bad.slice(0, 8).join(", ")}` : " ✅"}`);
  out.push(`รูปเส้นทองคู่ ${rep.art}/${Object.keys(GLYPHS).length}${rep.artErr ? ` · เกมไม่รับ: ${rep.artErr}` : rep.art ? " ✅" : ""}`);
  const mapped = new Set(stock.flatMap((s) => stockNames(s).map(normName))), rest = rep.names.filter((n) => !mapped.has(normName(n)));
  if (rest.length) out.push(`บทของเกมที่ยังไม่ได้จับคู่: ${rest.join(", ")}`);
  return out;
}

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
    `${yearOf(p) ? `ปี ${yearOf(p)} · ` : ""}${isStaff(p) ? "โหมดแอดมิน: ใช้ได้ทุกคาถา" : `ชุดคาถา ${1 + policyOf(r, p).bonusLoadouts} ชุด${levelCap(p) ? ` · เลเวลตัน ${levelCap(p)}` : ""}`}`,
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
  out.push(`Year (${SCHOOL}): ${yearOf(p) || "MISSING"} · view: ${isStaff(p) ? "admin (all spells)" : staffRank(p) ? "student (/skillstudent)" : "student"} · level cap: ${levelCap(p) || "off"} · spellbook: ${rep && rep.book ? rep.book : "?"} · set keys F1-F4/5-8: ${!rep || !rep.setKeys ? "?" : rep.setKeys === "ok" ? "blocked (wheel only)" : `NOT BLOCKED (${rep.setKeys})`} · keyboard 1-4: ${rep && rep.castKeys ? rep.castKeys : "?"}`);
  const why = castBlock(p);
  out.push(`Cast gate: ${why ? `LOCKED · ${why}` : "open"}${castGates.size ? ` (${[...castGates.keys()].join(", ")})` : ""}`);
  out.push(`Spells: ${r ? spellsOf(r).length : spellsOf(null).length}/${SPELLS.length} · Talents: ${r ? talentsOf(r).length : 0}/${TALENTS.length}`);
  out.push(`Bag scrolls: ${itemsReady ? "OK" : "MISSING (Portkey_Bag)"} · Admin page: ${host() ? "OK" : "MISSING (sixski-admin)"} · Skill bar: ${r && r.bar === false ? "off (game bar)" : "on"}${rep && rep.bar ? ` · ${rep.bar}` : ""}${rep && rep.slotData != null ? ` · slot data from game: ${rep.slotData ? "OK" : "NONE (bar shows empty slots)"}` : ""}`);
  const H = hudApi();
  out.push(`Talent mana: ${H ? `OK (mana ${Math.floor(Number(H.getMana(p)) || 0)})` : "OFF (sixski-hud not running)"} · each ${config.talentMana} · set separately ${Object.keys(config.talentManaBy).length} · last use: ${lastCast.get(p.id) || "none (casts need sixski-hud 2.10.0+)"}`);
  if (!rep) { out.push("Game report: none yet (wait a few seconds after joining)"); return out; }
  out.push(`Spell policy: ${rep.policy ? "OK" : `FAILED ${rep.policyErr}`}${rep.slots ? ` · slots cleared ${rep.slots.cleared} · filled ${rep.slots.filled}` : ""}${rep.logic ? ` · logic unlock ${rep.logic}` : ""}`);
  if (rep.incantations) {
    const known = new Set(rep.incantations.map((x) => x.toLowerCase().replace(/[^a-z]/g, "")));
    const miss = SPELLS.filter((s) => s.game && !config.lockIds[s.key] && known.size && !known.has(s.game.toLowerCase())).map((s) => s.game);
    out.push(`Not in voice list (info only, spells can still unlock): ${miss.length ? miss.join(", ") : "none"}`);
  }
  const res = Object.values(rep.resolved || {}).filter(Boolean).length;
  out.push(`Talent tree: ${rep.talentsReady ? "OK" : "NOT READY"} · matched ${res}/${TALENTS.filter(inGame).length} · game ids ${rep.talentIds.length}`);
  const unmatched = TALENTS.filter((t) => inGame(t) && !(rep.resolved || {})[t.key]).map((t) => t.en);
  if (unmatched.length) out.push(`Talents not matched: ${unmatched.slice(0, 12).join(", ")}${unmatched.length > 12 ? ` +${unmatched.length - 12}` : ""}`);
  out.push(`Swift: ${r && talentsOf(r).includes("swift") ? "learned" : "NOT LEARNED (needs scroll)"} · game: ${rep.swift || "?"} · abilities re-added ${rep.repaired} · note: Swift does not work inside the castle`);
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
    return chat(player, r.bar ? "🪄 ใช้แถบคาถาแบบใหม่ (มีตัวเลขคูลดาวน์)" : "🪄 กลับไปใช้แถบคาถาเดิมของเกม");
  }
  if (cmd === "skillstudent") {
    if (!staffRank(player)) return chat(player, "คำสั่งนี้ใช้ได้เฉพาะแอดมิน");
    const on = !asStudent.has(player.accountId); if (on) asStudent.add(player.accountId); else asStudent.delete(player.accountId);
    apply(player);
    return chat(player, on ? "🎓 ดูแบบนักเรียนแล้ว พิมพ์ /skillstudent อีกครั้งเพื่อกลับ" : "👑 กลับเป็นโหมดแอดมินแล้ว");
  }
  if (cmd === "skillids") { apply(player); chat(player, "[skills] กำลังขอข้อมูลจากเกม รอ 3 วินาที…"); setTimeout(() => { if (all().includes(player)) for (const l of idsLines(player)) chat(player, l); }, 3000); return; }
  if (cmd === "skilltest") {
    probeOf.delete(player.id); sendProbe(player); chat(player, "[skills] กำลังลองชื่อปลดล็อกในเกม รอ 3 วินาที…");
    setTimeout(() => { if (all().includes(player)) for (const l of testLines(player)) chat(player, l); }, 3000);
    return;
  }
  // v1.18.0 คำสั่งทดสอบคาบฝึก (แอดมินเท่านั้น · ไม่ให้คาถา ตรา หรือแต้มจริง)
  if (["lessoncheck", "lessontest", "classtest"].includes(cmd)) {
    if (!staffRank(player)) return chat(player, "คำสั่งนี้ใช้ได้เฉพาะแอดมิน");
    if (cmd === "lessoncheck") {
      lessonCheck(player); chat(player, "[lesson] กำลังถามเกม รอ 6 วินาที…");
      setTimeout(() => { if (all().includes(player)) for (const l of lessonLines(player)) chat(player, l); }, 6000);
      return;
    }
    const text = String(message || "").trim().replace(/^\/?(lessontest|classtest)\s*/i, "");
    if (!text && cmd === "lessontest") return chat(player, "[lesson] พิมพ์ชื่อด้วย เช่น /lessontest protego หรือเปิดให้คนอื่น /lessontest 2 protego (เลขบนหัวหรือชื่อในเกม)");
    const a = lessonArgs(player, text || "protego"); if (a.e) return chat(player, `[lesson] ${a.e}`);
    const { to, f } = a, cur = lessons.get(to.id), who = to === player ? "" : ` ให้ ${characterOf(to) ? characterOf(to).name : sidOf(to)}`;
    if (cur && !cur.test) return chat(player, `[lesson] ${to === player ? "ตอนนี้คุณ" : "คนนี้"}อยู่ในคาบฝึกจริง รอจบก่อนนะคะ`);
    const e = lessonOpen(to, { kind: f.kind, key: f.def.key, test: true, auto: cmd === "lessontest", sub: "ทดสอบคาบฝึก · วิชาคาถา บทที่ 1" });
    return chat(player, e ? `[lesson] ${e}` : cmd === "lessontest" ? `[lesson] เปิดมินิเกม ${f.def.en}${who} แล้ว` : `[lesson] จำลองคาบ ${f.def.en}${who}: กด F ที่การ์ดเพื่อเข้าฝึก`);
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
const findOnline = (sid) => all().find((x) => String(sidOf(x)) === String(sid)) || null;
function pageState(p, opts) {
  if (!anyPerm(p)) return null;
  const costs = spellCosts();
  const w = opts && opts.who, sel = w && w.sid ? findOnline(w.sid) : null;   // v1.21.0 คนที่เปิดดูจากหน้าผู้เล่น (sixski-admin 1.35.0+)
  let who = w ? { gone: true } : null;
  if (sel) {
    const c = characterOf(sel), r = c ? ensureRec(sel) : null;
    who = { sid: String(sidOf(sel)), lv: levelOf(sel), year: yearOf(sel), staff: isStaff(sel), loaded: !!r,
      // คัมภีร์ที่มีในกระเป๋าแต่ยังไม่กดเรียน
      bagSpells: r ? SPELLS.filter((s) => scrollable(s) && itemCount(sel, "spell", s.key) > 0).map((s) => s.key) : [], bagTalents: r ? TALENTS.filter((t) => itemCount(sel, "talent", t.key) > 0).map((t) => t.key) : [],
      spells: r ? spellsOf(r) : [], talents: r ? talentsOf(r) : [] };
  }
  return {
    version: VERSION, bag: itemsReady, perms: Object.fromEntries(PERMS.map(([k]) => [k, can(p, k)])),
    spellCats: SPELL_CATS, talentCats: TALENT_CATS,
    spells: SPELLS.map((s) => ({ key: s.key, en: s.en, th: s.th, cat: s.cat, forbidden: s.forbidden, always: !s.game, starter: config.starter.includes(s.key), scroll: scrollable(s), y1: isY1("spell", s.key), canMana: !!costs && castsOf(s).length > 0, mana: costOfSpell(costs, s), img: rawImg("spell", s.key), scrollImg: rawScroll("spell", s.key) })),
    talents: TALENTS.map((t) => ({ key: t.key, en: t.en, th: talentText(t), cat: t.cat, lv: lvOf(t), mana: TALENT_USE[t.key] ? talentMana(t.key) : null, manaOwn: config.talentManaBy[t.key] != null, needs: t.needs, y1: isY1("talent", t.key), img: rawImg("talent", t.key), scrollImg: rawScroll("talent", t.key) })),
    who, starter: config.starter, zeroTalentPoints: config.zeroTalentPoints !== false,
    head: isHead(p),
    nums: Object.fromEntries(Object.keys(NUMS).map((k) => [k, config[k]])),
    manaCentral: costs ? costs.central : null, otherMana: costs ? Object.entries(costs.costs).filter(([k]) => !OWN_CASTS.has(k)).map(([k, v]) => ({ k, v })) : [],
    rec: can(p, "skillsSettings") ? Object.fromEntries(["set", "spell", "talent"].map((t) => { const l = recList(t, p); return [t, { rows: l.filter((r) => !r.same).map(({ k, label, from, to }) => ({ k, label, from, to })), same: l.filter((r) => r.same).length }]; })) : null,
  };
}
const OWN_CASTS = new Set(SPELLS.flatMap(castsOf));
const NUM_TH = { y1Cap: ["ปี 1 เลเวลตันที่", ""], healPct1: ["Wiggenweld Potency I", "%"], healPct2: ["Wiggenweld Potency II", "%"], manaGain: ["ร่าย Protego ได้มานา", "มานา"], manaCd: ["ได้มานาอีกครั้งหลัง", "วินาที"], talentMana: ["Talent ใช้มานา ค่ากลาง", "มานา"] };
// v1.23.0 ✨ ค่าที่แนะนำของแต่ละแท็บ: [{ k, label, from, to, same, put() }] · ชั้นปีเปลี่ยนได้เฉพาะ Head_Admin
function recList(tab, p) {
  const out = [], add = (k, label, now, rec, show, put) => out.push({ k, label, from: show(now), to: show(rec), same: now === rec, put });
  const yr = (y) => (y ? "ปี 1" : "ปี 2-7");
  const years = (kind, list, base) => { if (isHead(p)) for (const x of list) add(`y:${x.key}`, `${x.en}: ชั้นปี`, isY1(kind, x.key), base.includes(x.key), yr, () => setYear(kind, x.key, base.includes(x.key))); };
  if (tab === "set") for (const [k, d] of Object.entries(NUMS)) add(k, NUM_TH[k][0], config[k], d[0], (v) => `${v} ${NUM_TH[k][1]}`.trim(), () => { config[k] = d[0]; });
  if (tab === "spell") {
    const c = spellCosts();
    if (c) for (const s of SPELLS.filter((x) => castsOf(x).length)) { const rec = REC_MANA[s.key] != null ? REC_MANA[s.key] : null; add(`m:${s.key}`, `${s.en}: มานา`, costOfSpell(c, s), rec, (v) => (v == null ? `ค่ากลาง (${c.central})` : String(v)), (m) => { for (const n of castsOf(s)) m[n] = rec; }); }
    years("spell", SPELLS.filter((s) => s.game), YEAR1_SPELLS);
  }
  if (tab === "talent") {
    for (const t of TALENTS) add(`l:${t.key}`, `${t.en}: เลเวล`, lvOf(t), t.lv, String, () => { delete config.talentLv[t.key]; });
    for (const t of TALENTS) if (TALENT_USE[t.key]) add(`m:${t.key}`, `${t.en}: มานา`, config.talentManaBy[t.key] != null ? config.talentManaBy[t.key] : null, null, (v) => (v == null ? `ค่ากลาง (${config.talentMana})` : String(v)), () => { delete config.talentManaBy[t.key]; });
    years("talent", TALENTS, YEAR1_TALENTS);
  }
  return out;
}
function setYear(kind, key, y1) {
  const keys = kind === "spell" && ["basic_cast", "stupefy"].includes(key) ? ["basic_cast", "stupefy"] : [key], f = kind === "talent" ? "talents" : "spells";
  config.year1[f] = config.year1[f].filter((k) => !keys.includes(k)).concat(y1 ? keys : []);
}
function putCosts(m) {
  const h = hudApi(); if (!h || typeof h.setSpellCosts !== "function") return "ต้องใช้ sixski-hud v3.18.0 ขึ้นไป";
  try { const r = h.setSpellCosts(m); return r && r.ok === false ? r.error || "บันทึกไม่ได้" : ""; } catch (e) { console.error(`[${RES}] ${HUD} setSpellCosts failed: ${e && e.message}`); return "บันทึกไม่ได้"; }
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
  // v1.8.0 ให้คัมภีร์ที่ยังขาดทั้งกลุ่ม: { sid, kind, y1 } · Talent ให้เฉพาะที่เลเวลถึงแล้ว
  scrollMissing(a, d) {
    if (!can(a, "skillsScroll")) return err("คุณไม่มีสิทธิ์");
    const B = bag(); if (!B || !itemsReady) return err("ไม่พบ Portkey_Bag");
    const pl = findOnline(d.sid); if (!pl) return err("ผู้เล่นออกไปแล้ว");
    const r = ensureRec(pl); if (!r) return err("ผู้เล่นยังโหลดตัวละครไม่เสร็จ");
    const kind = d.kind === "talent" ? "talent" : "spell", lv = levelOf(pl);
    if (kind === "talent" && lv == null) return err("อ่านเลเวลไม่ได้ (sixski-dungeon ไม่ทำงาน)");
    const list = (kind === "spell" ? SPELLS.filter((s) => scrollable(s) && !s.forbidden && !hasSpell(r, s.key)) : TALENTS.filter((t) => !r.talents.includes(t.key) && lv >= lvOf(t)))
      .filter((x) => isY1(kind, x.key) === !!d.y1 && !itemCount(pl, kind, x.key));
    let n = 0, stop = "";
    for (const x of list) { const g = B.give(pl, itemOf(kind, x.key), 1); if (g && g.ok === false) { stop = g.msg || "ใส่กระเป๋าไม่ได้"; break; } n++; }
    if (n) { notify(pl, `📜 ได้รับคัมภีร์ ${n} เล่ม · เปิดกระเป๋า F5 › คลิกขวา › 📖 เรียน`); log("skills", a, pl, { scrollMissing: kind, y1: !!d.y1, n }); }
    if (stop) return err(`ให้ได้ ${n} เล่ม แล้วหยุด: ${stop}`);
    return n ? `ให้คัมภีร์ ${n} เล่มแก่ ${nameOf(pl)} แล้ว` : "ไม่มีคัมภีร์ที่ยังขาด";
  },
  // v1.8.0 เปลี่ยนรูปจากคลัง (เฉพาะ Head_Admin): { kind, key, path, scroll } · path ว่าง = ใช้รูปเดิม · { all: true, path } = รูปเดียวให้คัมภีร์ทุกเล่ม
  image(a, d) {
    if (!isHead(a)) return err("เฉพาะ Head_Admin เท่านั้น");
    const img = String(d.path || "");
    if (img && !libImages().some((x) => x.path === img)) return err("ไม่พบรูปนี้ในคลังของกระเป๋า");
    if (d.all) {
      config.scrollAll = img; if (img) config.scrollImg = {};
      save("config"); syncAllImages(); log("skills", a, null, { scrollImageAll: img || "default" });
      return img ? "🖼️ ใช้รูปนี้กับคัมภีร์ทุกเล่มแล้ว" : "🖼️ คัมภีร์กลับไปใช้รูปเดิมแล้ว";
    }
    const kind = d.kind === "talent" ? "talent" : "spell", key = String(d.key || ""), def = (kind === "talent" ? TALENT : SPELL).get(key);
    if (!def) return err("ไม่รู้จักสกิลนี้");
    const map = d.scroll ? config.scrollImg : config.img;
    if (img) map[`${kind}:${key}`] = img; else delete map[`${kind}:${key}`];
    save("config");
    if (kind === "talent" || scrollable(def)) syncImage(kind, key);
    if (kind === "spell" && !d.scroll) for (const pl of all()) apply(pl);   // แถบคาถาของทุกคนเปลี่ยนตาม
    log("skills", a, null, { image: key, kind, scroll: !!d.scroll, path: img || "default" });
    return `🖼️ ${img ? "เปลี่ยนรูป" : "กลับไปใช้รูปเดิมของ"}${d.scroll ? "คัมภีร์ " : " "}${def.en} แล้ว`;
  },
  // v1.8.0 ย้ายชั้นปี (เฉพาะ Head_Admin): { kind, key, y1 } · Basic Cast กับ Stupefy ย้ายคู่กัน
  year(a, d) {
    if (!isHead(a)) return err("เฉพาะ Head_Admin เท่านั้น");
    const kind = d.kind === "talent" ? "talent" : "spell", key = String(d.key || ""), def = (kind === "talent" ? TALENT : SPELL).get(key);
    if (!def) return err("ไม่รู้จักสกิลนี้");
    setYear(kind, key, !!d.y1);
    save("config"); log("skills", a, null, { year: d.y1 ? "1" : "2-7", kind, key });
    for (const pl of all()) apply(pl);
    return `ย้าย ${def.en} ไป${d.y1 ? "ปี 1" : "ปี 2 ถึงปี 7"} แล้ว`;
  },
  // v1.8.0 ตัวเลขในหน้าตั้งค่า: { key, value }
  num(a, d) {
    if (!can(a, "skillsSettings")) return err("คุณไม่มีสิทธิ์");
    const def = Object.prototype.hasOwnProperty.call(NUMS, d.key) ? NUMS[d.key] : null, n = Math.round(Number(d.value));
    if (!def || d.value === "" || d.value == null || !Number.isFinite(n) || n < def[1] || n > def[2]) return err(def ? `ใส่ตัวเลข ${def[1]} ถึง ${def[2]}` : "ไม่รู้จักค่านี้");
    config[d.key] = n; save("config"); log("skills", a, null, { set: d.key, value: n });
    return "บันทึกแล้ว";
  },
  talentLv(a, d) {
    if (!can(a, "skillsSettings")) return err("คุณไม่มีสิทธิ์");
    const t = TALENT.get(String(d.key || "")), n = Math.round(Number(d.value));
    if (!t || !Number.isFinite(n) || n < 1 || n > 999) return err("ใส่เลเวล 1 ถึง 999");
    if (n === t.lv) delete config.talentLv[t.key]; else config.talentLv[t.key] = n;
    save("config"); registerItems(); log("skills", a, null, { talentLv: t.key, value: n });
    return `${t.en}: เลเวล ${n} แล้ว`;
  },
  // v1.10.0 มานาที่ Talent ใช้ ตั้งแยกทีละอัน: { key, value } · value ว่าง = กลับไปใช้ค่ากลาง
  talentMana(a, d) {
    if (!can(a, "skillsSettings")) return err("คุณไม่มีสิทธิ์");
    const t = TALENT.get(String(d.key || "")), v = String(d.value == null ? "" : d.value).trim(), n = Math.round(Number(v));
    if (!t || !Object.prototype.hasOwnProperty.call(TALENT_USE, t.key)) return err("Talent นี้ไม่ใช้มานา");
    if (v !== "" && (!Number.isFinite(n) || n < 0 || n > 1000)) return err("ใส่ตัวเลข 0 ถึง 1000 (เว้นว่าง = ใช้ค่ากลาง)");
    if (v === "") delete config.talentManaBy[t.key]; else config.talentManaBy[t.key] = n;
    save("config"); log("skills", a, null, { talentMana: t.key, value: v === "" ? "default" : n });
    return `${t.en}: ${talentMana(t.key) > 0 ? `ใช้มานา ${talentMana(t.key)}` : "ไม่ใช้มานา"}${v === "" ? " (ค่ากลาง)" : ""}`;
  },
  // v1.23.0 มานาของคาถา: { key, value } · value ว่าง = ค่ากลาง · key "other:<ชื่อ>" = คาถาอื่นที่เคยตั้งไว้ใน HUD
  spellMana(a, d) {
    if (!can(a, "skillsSettings")) return err("คุณไม่มีสิทธิ์");
    const key = String(d.key || ""), other = key.startsWith("other:") ? normName(key.slice(6)) : "", s = other ? null : SPELL.get(key);
    const names = other ? [other] : s ? castsOf(s) : [], v = String(d.value == null ? "" : d.value).trim(), n = Math.round(Number(v));
    if (!names.length) return err("คาถานี้ตั้งมานาไม่ได้");
    if (v !== "" && (!Number.isFinite(n) || n < 0 || n > 1000)) return err("ใส่ตัวเลข 0 ถึง 1000 (เว้นว่าง = ค่ากลาง)");
    const e = putCosts(Object.fromEntries(names.map((k) => [k, v === "" ? null : n]))); if (e) return err(e);
    log("skills", a, null, { spellMana: key, value: v === "" ? "default" : n });
    return `${s ? s.en : other}: ${v === "" ? "ใช้ค่ากลาง" : n ? `ใช้มานา ${n}` : "ไม่ใช้มานา"}`;
  },
  // v1.23.0 ✨ ใช้ค่าที่แนะนำ: { tab, keys } เฉพาะค่าที่ติ๊กไว้
  recommend(a, d) {
    if (!can(a, "skillsSettings")) return err("คุณไม่มีสิทธิ์");
    const want = new Set((Array.isArray(d.keys) ? d.keys : []).map(String)), l = recList(String(d.tab || ""), a).filter((r) => !r.same && want.has(r.k));
    if (!l.length) return err("ไม่มีค่าที่ต้องเปลี่ยน");
    const mana = {}; for (const r of l) r.put(mana);
    if (Object.keys(mana).length) { const e = putCosts(mana); if (e) return err(e); }
    save("config");
    if (d.tab === "talent") registerItems();
    for (const pl of all()) apply(pl);
    log("skills", a, null, { recommend: d.tab, n: l.length, keys: l.map((r) => r.k).join(" ").slice(0, 300) });
    return `ใส่ค่าที่แนะนำแล้ว ${l.length} ค่า`;
  },
  // คาถาเริ่มต้น: { key, on }
  starter(a, d) {
    if (!can(a, "skillsSettings")) return err("คุณไม่มีสิทธิ์");
    const s = SPELL.get(String(d.key || "")); if (!s || !s.game) return err("เลือกคาถานี้ไม่ได้");
    config.starter = d.on ? [...new Set([...config.starter, s.key])] : config.starter.filter((k) => k !== s.key);
    save("config");
    for (const pl of all()) apply(pl);
    return null;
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
  setTimeout(recheck, 300);   // เพิ่งรู้ยศ: แอดมินที่ออนไลน์อยู่ได้คาถาครบทันที
  return true;
}

// ---------------------------------------------------------------------
// API ให้ resource อื่น (เช่น ร้านค้า / เควส ให้สกิลได้)
// ---------------------------------------------------------------------
Exports.register("api", {
  version: VERSION,
  spells: () => SPELLS.map((s) => ({ ...s })),
  talents: () => TALENTS.map((t) => ({ ...t, lv: lvOf(t) })),
  has(p, kind, key) { const r = ensureRec(p); return !!r && (kind === "talent" ? r.talents.includes(key) : hasSpell(r, key)); },
  grant(p, kind, key) { const r = ensureRec(p); if (!r) return "character not loaded"; const e = grant(r, kind === "talent" ? "talent" : "spell", key); if (!e) { apply(p); refreshAdmin(); } return e; },
  revoke(p, kind, key) { const r = ensureRec(p); if (!r) return "character not loaded"; const e = revoke(r, kind === "talent" ? "talent" : "spell", key); if (!e) { apply(p); refreshAdmin(); } return e; },
  scrollItem: (kind, key) => itemOf(kind, key),
  // v1.5.0 ด่านร่ายเวท: fn(player) คืนข้อความเหตุผล = ล็อกทุกคาถา (รวม Stupefy = คลิกซ้าย) · คืน "" = ร่ายได้ตามปกติ
  setCastGate(res, fn) { if (typeof fn !== "function") return false; castGates.set(String(res), fn); for (const pl of all()) apply(pl); return true; },
  removeCastGate(res) { if (!castGates.delete(String(res))) return false; for (const pl of all()) apply(pl); return true; },
  castBlocked: (p) => castBlock(p),
  /** v1.10.0 มานาที่ Talent กินเพิ่มจากการร่ายคาถานี้ (sixski-hud เรียกตอนร่าย) */
  castMana: (p, spell) => castMana(p, spell),
  /** v1.8.0 โบนัสยาเพิ่มเลือดจาก Wiggenweld Potency (0 / 25 / 50 %) · v1.10.0 เรียกตอนดื่มจริงเท่านั้น เพราะหักมานาด้วย */
  healBonus: (p) => healBonus(p),
  /** v1.8.0 เลเวลสูงสุดของคนนี้ตามชั้นปี (0 = ไม่จำกัด) */
  levelCap: (p) => levelCap(p),
  /** v1.18.0 คาบฝึก (Portkey_Book): รายการที่สอนได้ · เปิด/ปิดการ์ดฝึกของผู้เล่น · ติดเงื่อนไขอะไร · มีแล้วหรือยัง */
  lessonList: () => [...SPELLS.map((s) => ({ kind: "spell", key: s.key, en: s.en, th: s.th, cat: s.cat, y1: isY1("spell", s.key), dark: s.forbidden, img: imgUrl("spell", s.key) })),
    ...TALENTS.map((t) => ({ kind: "talent", key: t.key, en: t.en, th: talentText(t), cat: t.cat, lv: lvOf(t), y1: isY1("talent", t.key), dark: t.cat === "dark", img: imgUrl("talent", t.key) }))],
  lessonOpen: (p, o, cb) => lessonOpen(p, o, cb),
  lessonClose: (p, msg) => lessonClose(p, msg),
  lessonBlock: (p, kind, key) => (defOf(kind, key) ? lessonBlock(p, kind, key) : "ไม่รู้จักสกิลนี้"),
  lessonOwns(p, kind, key) { const r = ensureRec(p); return !!(r && defOf(kind, key) && lessonOwns(r, kind, key)); },
  lessonAlways: (kind, key) => kind !== "talent" && SPELL.has(key) && !SPELL.get(key).game,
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
  if (name === RES) { clearInterval(sndTimer); clearTimeout(sndFirst); }
  if (name !== RES) return;
  saveAllNow();
  try { host() && host().unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ }
  try { bag() && bag().unregisterItemMenu(MENU_ID); } catch { /* ไม่เป็นไร */ }
});
