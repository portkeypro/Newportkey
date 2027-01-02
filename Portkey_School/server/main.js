// =====================================================================
// Portkey_School (ฝั่งเซิร์ฟเวอร์)  v1.8.0
// 📚 ลงทะเบียนเรียน + 🎓 เลื่อนชั้นปี + 🪄 ร้านไม้กายสิทธิ์
// - จุดลงทะเบียน (โต๊ะกด F หรือ NPC) แอดมินวางได้หลายจุด ผู้เล่นเดินไปกด F แล้วลงทีละวิชา
// - หลักสูตร: แอดมินติ๊กว่าปีไหนลงวิชาอะไรได้ · ลงแล้วถอนไม่ได้ · ไม่เสียเงิน
// - ช่วงเปิดลง: แอดมินกดเปิด/ปิดเอง หรือตั้งรอบล่วงหน้า (วันเวลาเปิด-ปิด)
// - เลื่อนชั้นที่จุดลงทะเบียน: เรียนจบทุกวิชาที่ลงในปีนั้น (ดูจาก Portkey_Book) · ตั้งให้รอแอดมินอนุมัติได้
//   ชั้นปีเก็บที่บัตรนักเรียน (Portkey_studenid 1.4.0+)
// - ร้านไม้กายสิทธิ์: มีไม้ได้ 1 อันต่อตัวละคร เป็นของเฉพาะตัวในกระเป๋า (ให้/ทิ้งไม่ได้)
//   ลำดับ: ยังไม่คัดบ้าน (มักเกิ้ล) เข้าร้านไม่ได้ › คัดบ้าน › ซื้อไม้ › ร่ายเวทได้ (ล็อกคาถาผ่าน Portkey_Skills 1.5.0+)
// - v1.3.0 ไม้เลือกเจ้าของ (ui/wand-quiz.html): intro 3 หน้า › แบบทดสอบสุ่มจากคลังคำถาม › ไม้เลือกคุณ › รับไม้ = จ่าย + ได้ไม้ทันที
//   ผลคำนวณที่เซิร์ฟ (ผู้เล่นเห็นแค่คำถาม) · ได้ผลแล้วทำใหม่ไม่ได้ · ราคาเป็นเงินหรือไอเท็มก็ได้ · แอดมินล้างผลรายตัวละครได้
//   รหัสทรง/ด้ามนับจาก 0 ตามเกม (T000-T007, H000-H013, สี M00-M02) · ไม้ที่ได้หน้าตาเริ่มต้น Classic สีดำ (T001_M01) · เดิมสีเทาอมน้ำตาล (T001_M02)
// - v1.8.0 หน้าร้านไม้ (ui/wand-shop.html): ซื้อทรงและด้ามแยกชิ้น ได้ไอเทมเข้ากระเป๋า คลิกขวาใส่/ถอด ใช้แล้วไม่หาย
//   ใส่ทรง 1 + ด้าม 1 พร้อมกันได้ (students: skinT / skinH) · สกินแบบรวมที่ขายก่อน v1.8.0 (skin) ยังใช้ได้
//   เปลี่ยนไม้ในมือด้วย player.setLook (look.wandStyle = แถวในตาราง DT_CustomWandStyle ของเกม)
// - ข้อมูลผูกกับตัวละคร (เลขตัวละคร) ไม่ใช่ player id
// - หน้าแอดมิน: เมนู Home (sixski-admin) › 📚 ลงทะเบียนเรียน / 🪄 ร้านไม้กายสิทธิ์
// - ส่งข้อมูลให้สมุดเวทมนตร์: Portkey_Book api.setSource("school", { subjects, subjectsOf, yearOf, wandOf })
// - คำสั่งแชท /checkschool · /checkwand (ไม้กับสกิน) · /trywand <รหัส> (แอดมินลองถือไม้) · /wandprobe (แอดมิน หาไม้จากม็อด)
// =====================================================================

const fs = require("fs");
const path = require("path");

const RES = "Portkey_School";
const VERSION = "1.13.0";

// ---------------------------------------------------------------------
// ป้ายกดปุ่มตัวกลาง (sixski-hud 3.14.0+ หน้า "ป้าย F"): ปุ่ม ชื่อป้าย ความสูง ระยะ มาจากตัวกลาง
// ครั้งแรกที่ลงทะเบียน ตัวกลางจำค่าเดิมของระบบนี้ไว้ · ไม่มี sixski-hud = ใช้ค่าเดิมและป้ายเดิม
// ระยะ: ตั้งที่หน้าป้าย F ที่เดียว ใช้กับทุกจุดลงทะเบียน (v1.10.0) · radiusM ในจุดเดิมใช้เป็นค่าเริ่มตอนต่อครั้งแรกเท่านั้น
// ---------------------------------------------------------------------
const FP_DEF = {
  "Portkey_School.enroll": () => ({ name: "ลงทะเบียนเรียน", key: "f", text: "ลงทะเบียนเรียน", zCm: 100, rangeM: cfg.fpRangeM || (cfg.points[0] && cfg.points[0].radiusM) || 2 }),
};
const fpLive = {};   // id -> ค่าจากตัวกลาง
const fpOf = (id) => fpLive[id] || FP_DEF[id]();
const deskR = () => clampNum(fpOf("Portkey_School.enroll").rangeM, 0.5, 30, 2);   // ระยะกดปุ่มของทุกจุดลงทะเบียน (เมตร)
function fpChanged(id) {
  if (fpLive[id]) {
    const m = clampNum(fpLive[id].rangeM, 0.5, 30, 2), old = cfg.fpRangeM;
    if (old !== m) { cfg.fpRangeM = m; save("config"); refreshPages(); }
  }
  broadcastSpots();
}
function fpJoin() {
  let f = null; try { const h = Exports.get("sixski-hud", "api"); f = h && h.fprompt; } catch { f = null; }
  if (!f || typeof f.register !== "function") return;
  for (const id of Object.keys(FP_DEF)) {
    try { const c = f.register(id, { ...FP_DEF[id](), res: RES, onChange: (v) => { fpLive[id] = v; fpChanged(id); } }); if (c) { fpLive[id] = c; fpChanged(id); } }
    catch (e) { console.error(`[${RES}] register F prompt ${id} failed: ${e && e.message}`); }
  }
}
setTimeout(fpJoin, 3000);
Events.on("resourceStart", (name) => { if (name === "sixski-hud") setTimeout(fpJoin, 1000); });
Events.on("resourceStop", (name) => { if (name === "sixski-hud") for (const id of Object.keys(fpLive)) { delete fpLive[id]; fpChanged(id); } });
const HOST = "sixski-admin";
const PAGE_REG = "school", PAGE_WAND = "wand";
const VID = "school", WAND_KEY = "wand";
const MAX_YEAR = 7, GRADUATED = 8;
const HOUSES = ["Gryffindor", "Ravenclaw", "Hufflepuff", "Slytherin"];
const CORES = ["ขนหางยูนิคอร์น", "ขนนกฟีนิกซ์", "เอ็นหัวใจมังกร"];
const SLACK_CM = 150;   // เผื่อระยะตอนเซิร์ฟตรวจซ้ำ (ตำแหน่งเครื่องผู้เล่นกับเซิร์ฟต่างกันนิดหน่อย)
const NPC_CANDIDATES = [
  ["GerboldOllivander", "Gerbold Ollivander (ร้านไม้กายสิทธิ์)"], ["AlbieWeekes", "Albie Weekes"], ["PercivalPippin", "Percival Pippin"],
  ["NearlyHeadlessNick", "Nearly Headless Nick (ผี)"], ["SortingHat", "หมวกคัดสรร"],
  ...Array.from({ length: 14 }, (_, i) => [`T3TownspersonMale${i + 1}`, `ชาวบ้านชาย ${i + 1}`]),
  ...Array.from({ length: 13 }, (_, i) => [`T3TownspersonFemale${i + 1}`, `ชาวบ้านหญิง ${i + 1}`]),
];

// ---------------------------------------------------------------------
// เชื่อมกับ resource อื่น
// ---------------------------------------------------------------------
const getApi = (res, name = "api") => { try { return Exports.get(res, name) || null; } catch { return null; } };
function admin() { const a = getApi(HOST); return a && typeof a.registerPage === "function" ? a : null; }
// ชื่อผู้เล่นในหน้าแอดมิน: ชื่อตัวละคร + บรรทัดสอง (Discord) มาจาก sixski-admin 1.21.0+ · รุ่นเก่า = ชื่อเดิม ไม่มีบรรทัดสอง
const subOf = (x, game) => { try { const h = admin(); return h && typeof h.subOf === "function" ? h.subOf(x, game) : ""; } catch { return ""; } };
const charOf = (x, name) => { try { const h = admin(); return (h && typeof h.charName === "function" && h.charName(x, name)) || name; } catch { return name; } };
function bag() { const b = getApi("Portkey_Bag"); return b && typeof b.item === "function" ? b : null; }
function dorm() { const d = getApi("Portkey_Dormitory"); return d && typeof d.houseOf === "function" ? d : null; }
function sid() { const s = getApi("Portkey_studenid"); return s && typeof s.yearOfKey === "function" ? s : null; }
function book() { const b = getApi("Portkey_Book"); return b && typeof b === "object" ? b : null; }
const can = (player, perm) => { try { const a = admin(); return !!(a && a.can(player, `${RES}.${perm}`)); } catch { return false; } };
const log = (type, actor, target, detail) => { try { admin() && admin().log(type, actor, target, detail); } catch { /* ไม่เป็นไร */ } };
const refreshPages = () => { try { const a = admin(); if (a) { a.refreshPage(PAGE_REG); a.refreshPage(PAGE_WAND); } } catch { /* ไม่เป็นไร */ } };
const sidOf = (p) => { try { const a = admin(); if (a && typeof a.sidOf === "function") return a.sidOf(p); } catch { /* ไม่มี */ } return p ? p.id : 0; };
function send(player, event, payload) { try { player.emit(event, JSON.stringify(payload)); } catch { /* ออกไปแล้ว */ } }
function toast(player, msg, ok = true) { send(player, "pkschool:msg", { msg, ok }); }
function say(p, text) {
  try { Chat.sendToPlayer(p, text, { author: "📚 โรงเรียน", color: 0xd9b46aff }); }
  catch { try { p.sendChat(text); } catch { /* ออกไปแล้ว */ } }
}
function sayAll(text) {
  try { if (typeof Chat.broadcast === "function") { Chat.broadcast(text, { author: "📚 โรงเรียน", color: 0xd9b46aff }); return; } } catch { /* ใช้ทีละคน */ }
  for (const p of onlinePlayers()) say(p, text);
}
function onlinePlayers() {
  try { const all = PlayerManager.getAll(); return all ? [...all].filter(Boolean) : []; } catch { return []; }
}

// กันส่งถี่ (ใช้ระบบเฝ้าระวังของ sixski-admin ถ้ามี)
const RATE = { "pkschool:quizStart": [10, 10000], "pkschool:quizDone": [10, 10000], "pkschool:claim": [10, 10000], "pkschool:skins": [10, 10000], "pkschool:use": [20, 10000], "pkschool:enroll": [30, 10000], "pkschool:promote": [10, 10000], "pkschool:buy": [10, 10000], "pkschool:close": [30, 10000], "pkschool:try": [20, 10000], "pkschool:wandids": [5, 10000], "pkschool:probe": [5, 10000] };
const rateSeen = new Map();
function rateOk(player, name) {
  const [max, ms] = RATE[name] || [30, 10000];
  const a = admin();
  try { if (a && typeof a.rate === "function") return a.rate(player, name, max, ms, { res: RES }); } catch { /* ใช้ของตัวเอง */ }
  const k = `${player && player.id}|${name}`, t = Date.now(), list = (rateSeen.get(k) || []).filter((x) => x > t - ms);
  list.push(t); rateSeen.set(k, list);
  return list.length <= max;
}
function onClient(name, fn) {
  Events.onClient(name, (player, raw) => {
    if (!player || !rateOk(player, name)) return;
    let d = raw;
    if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = {}; } }
    try { fn(player, d && typeof d === "object" ? d : {}); } catch (e) { console.error(`[${RES}] ${name} failed: ${e && e.message}`); }
  });
}

// ---------------------------------------------------------------------
// ที่เก็บไฟล์ (data/Portkey_School/)
// ---------------------------------------------------------------------
function findResDir() {
  const tries = [];
  try { if (typeof __dirname === "string") tries.push(path.resolve(__dirname, "..")); } catch { /* ไม่มี __dirname */ }
  tries.push(path.join(process.cwd(), "resources", RES));
  for (const dir of tries) if (fs.existsSync(path.join(dir, "package.json"))) return dir;
  return tries[tries.length - 1];
}
const RES_DIR = findResDir();
const DATA_DIR = process.env.PKSCHOOL_DATA_DIR || path.join(path.resolve(RES_DIR, "..", ".."), "data", RES);
function readJson(file, fallback) { try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); } catch { return fallback; } }
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file);
}
const stores = {};
function store(name, fallback) {
  const file = path.join(DATA_DIR, name + ".json");
  if (!fs.existsSync(file)) writeJson(file, fallback);
  stores[name] = { file, data: readJson(file, fallback), timer: null };
  return stores[name].data;
}
function save(name) {
  const s = stores[name];
  if (!s || s.timer) return;
  s.timer = setTimeout(() => { s.timer = null; try { writeJson(s.file, s.data); } catch (e) { console.warn(`[${RES}] save ${name} failed: ${e.message}`); } }, 1000);
}
function flushAll() {
  for (const s of Object.values(stores)) {
    if (s.timer) { clearTimeout(s.timer); s.timer = null; }
    try { writeJson(s.file, s.data); } catch { /* ไม่เป็นไร */ }
  }
}

const DEFAULT_SUBJECTS = ["คาถา", "ปรุงยา", "สมุนไพรศาสตร์", "การป้องกันตัวจากศาสตร์มืด", "แปลงร่าง", "ดาราศาสตร์", "บินด้วยไม้กวาด", "ดูแลสัตว์วิเศษ"];
const DEFAULT_CUR = { 1: [0, 1, 2, 3, 4, 5, 6], 2: [0, 1, 2, 3, 4, 5], 3: [0, 1, 2, 3, 4, 5, 7], 4: [0, 1, 2, 3, 4, 7], 5: [0, 1, 2, 3, 4], 6: [0, 1, 3, 4], 7: [0, 1, 3, 4] };
// ---- รายการไม้ของเกม (ทรง 8 แบบ แบบละ 3 สี · ด้าม 14 ตระกูล ตระกูลละ 3 สี) ----
// รหัสรวมของไม้ = รหัสทรง + "_" + รหัสด้าม เช่น T003_M01 + H007_M02 = T003_M01_H007_M02
// v1.3.0 เกมนับจาก 0 (ด้าม H000-H013 สี M00-M02 ตามที่ /wandprobe ถามเกมได้) · เลขเรียงตามลำดับในเมนูเกม (เดา) แอดมินแก้ได้ในหน้า "ทรงไม้" / "ด้าม"
const pad = (n, w) => String(n).padStart(w, "0");
const mkParts = (letter, list, price) => list.map(([key, name, colors], i) => ({ key, name, price, on: true,
  colors: colors.map(([cn, hex], j) => ({ code: `${letter}${pad(i, 3)}_M${pad(j, 2)}`, name: cn, hex })) }));   // v1.3.0 นับจาก 0 ตามเกม
const DEFAULT_STYLES = mkParts("T", [
  ["notched", "Notched", [["Warm Brown", "#7a4a2c"], ["Light Brown", "#b98a55"], ["Dusky Pink", "#a08088"]]],
  ["classic", "Classic", [["Gray", "#8d8d8b"], ["Black", "#2b2828"], ["Gray-Brown", "#7b6d5f"]]],
  ["softspiral", "Soft Spiral", [["Light Brown", "#b98a55"], ["Warm Brown", "#7a4a2c"], ["Black", "#2b2828"]]],
  ["spiral", "Spiral", [["Ash Brown", "#80695a"], ["Green-Gray", "#74796a"], ["Dark Brown", "#4a2f20"]]],
  ["stalk", "Stalk", [["Honey Brown", "#b5762f"], ["Dark Brown", "#4a2f20"], ["Warm Brown", "#7a4a2c"]]],
  ["ringed", "Ringed", [["Dark Brown", "#4a2f20"], ["Pale Brown", "#a98f72"], ["Buff", "#c9b083"]]],
  ["crookedspiral", "Crooked Spiral", [["Dark Gray", "#4c4b4d"], ["Warm Brown", "#7a4a2c"], ["Pale Brown", "#a98f72"]]],
  ["natural", "Natural", [["Gray", "#8d8d8b"], ["Honey Brown", "#b5762f"], ["Warm Brown", "#7a4a2c"]]],
], 7);
const DEFAULT_HANDLES = mkParts("H", [
  ["shell", "Shell", [["Grey", "#85868a"], ["Honey Brown", "#b5762f"], ["Metallic", "#a9b0b8"]]],
  ["sabre", "Sabre", [["Grey", "#85868a"], ["Ash Brown", "#80695a"], ["Brown", "#6b4428"]]],
  ["arrow", "Arrow", [["Pink Swirl", "#b9778a"], ["Brown", "#6b4428"], ["Black", "#2b2828"]]],
  ["basketweave", "Basketweave", [["Black", "#2b2828"], ["Red", "#7d2a25"], ["Blue", "#2f4a78"]]],
  ["checkerboard", "Checkerboard", [["Teal", "#2f7472"], ["Blue", "#2f4a78"], ["Brown", "#6b4428"]]],
  ["corkscrew", "Corkscrew", [["Light and Dark Brown", "#94683f"], ["Teal Blue", "#2c6a80"], ["Brown", "#6b4428"]]],
  ["regal", "Regal", [["Pink", "#b46f86"], ["Blue", "#2f4a78"], ["Black", "#2b2828"]]],
  ["column", "Column", [["Teal and Brown", "#3d6d66"], ["Dark Brown", "#4a2f20"], ["Beige", "#c6b591"]]],
  ["orbicular", "Orbicular", [["Brown", "#6b4428"], ["Gold", "#c19a45"], ["Violet", "#6a4a85"]]],
  ["swirl", "Swirl", [["Lilac", "#9c86b5"], ["Brown", "#6b4428"], ["Dark Grey", "#4c4b4d"]]],
  ["imperial", "Imperial", [["Brown and Gold", "#8b6430"], ["Grey and Silver", "#90959b"], ["Grey and Bronze", "#80694f"]]],
  ["celestial", "Celestial", [["Dark Grey", "#4c4b4d"], ["Blue", "#2f4a78"], ["Light Grey", "#adaeb0"]]],
  ["botanical", "Botanical", [["Gold", "#c19a45"], ["Bronze", "#8f6a3c"], ["Silver Leaf", "#aeb6b5"]]],
  ["avian", "Avian", [["Brown", "#6b4428"], ["Beige", "#c6b591"], ["Grey", "#85868a"]]],
], 0);
// v1.8.0 ราคาที่แนะนำ (ซิกเกิ้ล) คิดจากรายได้ราว 1,000 ต่อชั่วโมง · ใช้เมื่อแอดมินกดปุ่มเท่านั้น
const STYLE_PRICE = { classic: 500, natural: 500, notched: 500, softspiral: 1000, stalk: 1000, ringed: 1000, spiral: 1500, crookedspiral: 1500 };
const HANDLE_PRICE = { shell: 500, sabre: 500, arrow: 500, column: 500, basketweave: 1000, checkerboard: 1000, corkscrew: 1000, orbicular: 1000, swirl: 1000,
  regal: 2500, imperial: 2500, celestial: 2500, botanical: 2500, avian: 2500 };
const WOODS = [["Acacia", "อะคาเซีย"], ["Alder", "อัลเดอร์"], ["Apple", "แอปเปิล"], ["Ash", "แอช"], ["Aspen", "แอสเพน"], ["Beech", "บีช"], ["Blackthorn", "แบล็กธอร์น"], ["Black Walnut", "แบล็กวอลนัต"],
  ["Cedar", "ซีดาร์"], ["Cherry", "เชอร์รี"], ["Chestnut", "เชสต์นัต"], ["Cypress", "ไซเปรส"], ["Dogwood", "ด็อกวูด"], ["Ebony", "เอโบนี"], ["Elder", "เอลเดอร์"], ["Elm", "เอล์ม"],
  ["English Oak", "อิงลิชโอ๊ก"], ["Fir", "เฟอร์"], ["Hawthorn", "ฮอว์ธอร์น"], ["Hazel", "เฮเซล"], ["Holly", "ฮอลลี"], ["Hornbeam", "ฮอร์นบีม"], ["Larch", "ลาร์ช"], ["Laurel", "ลอเรล"],
  ["Maple", "เมเปิล"], ["Pear", "แพร์"], ["Pine", "สน"], ["Poplar", "ป็อปลาร์"], ["Red Oak", "เรดโอ๊ก"], ["Redwood", "เรดวูด"], ["Rowan", "โรแวน"], ["Silver Lime", "ซิลเวอร์ไลม์"],
  ["Spruce", "สปรูซ"], ["Sycamore", "ซิกามอร์"], ["Vine", "ไวน์"], ["Walnut", "วอลนัต"], ["Willow", "วิลโลว์"], ["Yew", "ยู"]];
const LEN_MIN = 9.5, LEN_MAX = 14.5, LEN_STEP = 0.25;
// ---- v1.3.0 ไม้เลือกเจ้าของ: 6 นิสัย · ไม้ 1-2 นิสัย (เรียงตาม WOODS) · แกน · ความยืดหยุ่นจากความดื้อ ----
const TRAITS = { B: "กล้าหาญ", L: "ซื่อสัตย์", W: "ฉลาด", A: "ทะเยอทะยาน", K: "อ่อนโยน", S: "ดื้อรั้น" };
const WOOD_TRAITS = "WK,KL,AK,SL,BS,WK,BS,WL,LW,AB,WK,BA,KB,SA,AW,AL,LB,SB,SA,KL,BK,LS,BW,AB,AW,KL,WS,LS,BW,BA,LK,WA,BS,WB,WA,WS,KW,AS".split(",");
const CORE_TRAITS = ["LK", "BW", "AS"];   // ขนหางยูนิคอร์น · ขนนกฟีนิกซ์ · เอ็นหัวใจมังกร
const QUIZ_FLEX = ["ยืดหยุ่นมาก", "ยืดหยุ่น", "สะบัดดี", "นุ่มนวลพอดี", "แข็ง", "แข็งตึง", "ไม่ยอมงอเลย"];
const START_LOOK = "T001_M01";   // v1.4.2 ไม้ที่ได้ตอนรับ: ทรง Classic สีดำ (ลองในเกมแล้ว) · เดิม T001_M02 หน้าตาเหมือนไม้พื้นฐาน (ด้ามและทรงอื่นซื้อเป็นสกินที่ร้าน)
// คลังคำถามตั้งต้น [คำถาม, [[ตัวเลือก, นิสัย], ...]] · แอดมินแก้ได้ที่เมนู Home › ร้านไม้กายสิทธิ์ › ❓ คำถาม
const DEFAULT_QUESTIONS = [
  ["เพื่อนโดนกลั่นแกล้งต่อหน้าคุณ คุณจะ…", [["เข้าไปขวางทันที", "B"], ["ไปตามอาจารย์มาช่วย", "L"], ["หาทางให้คนแกล้งเลิกเองโดยไม่ต้องทะเลาะ", "W"], ["จำหน้าไว้ แล้วค่อยเอาคืนทีหลัง", "A"]]],
  ["คุณเจอประตูลับในปราสาทที่ห้ามเข้า คุณจะ…", [["เปิดเข้าไปเลย", "B"], ["บอกอาจารย์ว่าเจออะไร", "L"], ["ศึกษาอักษรบนประตูก่อน", "W"], ["เก็บไว้เป็นความลับของตัวเอง", "A"]]],
  ["วิชาที่คุณอยากเรียนที่สุด", [["การป้องกันตัวจากศาสตร์มืด", "B"], ["สมุนไพรศาสตร์", "K"], ["คาถา", "W"], ["ปรุงยา", "A"]]],
  ["คุณได้เงินมา 100 เกลเลียนโดยไม่คาดคิด", [["แบ่งให้เพื่อนที่ลำบาก", "K"], ["เก็บไว้ ไม่ให้ใครแตะ", "S"], ["ซื้อหนังสือหายาก", "W"], ["ลงทุนให้งอกเงย", "A"]]],
  ["คุณโดนตำหนิทั้งที่ไม่ได้ทำผิด", [["เถียงจนกว่าจะชนะ", "S"], ["อธิบายด้วยเหตุผลทีละข้อ", "W"], ["ยอมรับไปก่อน แล้วค่อยหาทางแก้", "K"], ["ขอให้เพื่อนที่เห็นมาเป็นพยาน", "L"]]],
  ["สัตว์วิเศษที่อยากเลี้ยง", [["ฮิปโปกริฟฟ์", "B"], ["นิฟเฟลอร์", "A"], ["มูนคาล์ฟ", "K"], ["นกฮูกแสนรู้", "W"]]],
  ["เวลาทำงานกลุ่ม คุณมักจะเป็น…", [["คนนำทีม", "A"], ["คนวางแผน", "W"], ["คนคอยช่วยทุกคน", "K"], ["คนทำส่วนของตัวเองให้เสร็จตามสัญญา", "L"]]],
  ["คืนหนึ่งในป่าต้องห้าม คุณเจอทางแยก", [["ทางมืดที่มีเสียงแปลกๆ", "B"], ["ทางที่มีรอยเท้าคนเดินไปก่อน", "L"], ["หยุดดูดาวเพื่อหาทิศ", "W"], ["ทางที่ไม่เคยมีใครไป", "S"]]],
  ["คำชมที่คุณอยากได้ยินที่สุด", [["คุณกล้ามาก", "B"], ["คุณไว้ใจได้เสมอ", "L"], ["คุณฉลาดจริงๆ", "W"], ["คุณเก่งที่สุด", "A"]]],
  ["เพื่อนสนิทโกงข้อสอบ", [["บอกเพื่อนตรงๆ ว่าไม่ถูก", "L"], ["เงียบไว้ ปกป้องเพื่อน", "K"], ["ติวให้ รอบหน้าจะได้ไม่ต้องโกง", "W"], ["เก็บเรื่องนี้ไว้ต่อรองวันหลัง", "A"]]],
  ["เรียนคาถาใหม่แล้วทำไม่ได้สักที", [["ฝึกทั้งคืนจนกว่าจะได้", "S"], ["กลับไปอ่านทฤษฎีใหม่", "W"], ["ขอให้เพื่อนช่วยดู", "K"], ["ลองใช้จริงในการดวลเลย", "B"]]],
  ["ของที่คุณจะพกติดตัวเสมอ", [["มีดเงินเล่มเล็ก", "B"], ["ขวดยารักษาแผล", "K"], ["แผนที่", "W"], ["จดหมายจากที่บ้าน", "L"]]],
  ["คนแปลกหน้าขอให้ช่วยกลางทาง", [["ช่วยทันที", "K"], ["ถามก่อนว่าเป็นใคร มาจากไหน", "W"], ["ช่วย แต่เรียกเพื่อนมาด้วย", "L"], ["ช่วย ถ้าได้อะไรตอบแทน", "A"]]],
  ["สิ่งที่คุณกลัวที่สุด", [["ถูกลืม ไม่มีใครจำได้", "A"], ["ทำให้คนที่รักผิดหวัง", "L"], ["ความไม่รู้", "W"], ["เป็นคนขี้ขลาด", "B"]]],
  ["ฤดูที่คุณชอบ", [["ฤดูร้อน", "B"], ["ใบไม้ผลิ", "K"], ["ใบไม้ร่วง", "W"], ["ฤดูหนาว", "S"]]],
  ["ถ้าใช้ได้คาถาเดียวไปตลอดชีวิต", [["คาถาป้องกัน", "B"], ["คาถารักษา", "K"], ["คาถาเรียกของ", "W"], ["คาถาซ่อนตัว", "A"]]],
  ["ได้รับคำสั่งที่คุณไม่เห็นด้วย", [["ทำตาม เพราะรับปากไว้แล้ว", "L"], ["ทำแบบของตัวเอง", "S"], ["หาทางที่ดีกว่าแล้วไปเสนอ", "W"], ["ทำตามไปก่อน แต่จำไว้", "A"]]],
  ["วันหยุดว่างๆ คุณจะ…", [["ออกไปผจญภัยนอกปราสาท", "B"], ["นั่งอ่านหนังสือในห้องสมุด", "W"], ["ดูแลต้นไม้และสัตว์", "K"], ["ฝึกให้เก่งกว่าคนอื่น", "A"]]],
  ["คุณแพ้การแข่งขัน", [["ขอแข่งใหม่ทันที", "S"], ["แสดงความยินดีกับผู้ชนะ", "K"], ["ดูว่าแพ้เพราะอะไร", "W"], ["สัญญากับตัวเองว่าครั้งหน้าต้องชนะ", "A"]]],
  ["ของขวัญที่อยากให้คนที่รัก", [["ของที่ทำเองกับมือ", "K"], ["สิ่งที่สัญญาไว้นานแล้ว", "L"], ["หนังสือหายาก", "W"], ["ของที่ดีที่สุดที่หาได้", "A"]]],
];
const okCode = (c) => /^[A-Za-z0-9_]{1,15}$/.test(String(c || ""));
const okRow = (r) => /^[A-Za-z0-9_]{1,31}$/.test(String(r || ""));   // 31 = ความยาวรหัสไอเทมกระเป๋า 40 ลบ "wandskin_"
function cleanParts(list, defs) {
  if (!Array.isArray(list)) return defs.map((d) => ({ ...d, colors: d.colors.map((c) => ({ ...c })) }));
  return list.filter((x) => x && typeof x === "object").map((x, i) => ({
    key: /^[a-z0-9_]{1,24}$/.test(String(x.key || "")) ? String(x.key) : `x${i}`, name: cleanName(x.name) || `แบบ ${i + 1}`, price: clampInt(x.price, 0, 100000, 0), on: x.on !== false,
    colors: (Array.isArray(x.colors) ? x.colors : []).filter((c) => c && okCode(c.code)).slice(0, 12)
      .map((c) => ({ code: String(c.code), name: cleanName(c.name) || String(c.code), hex: /^#[0-9a-f]{6}$/i.test(String(c.hex || "")) ? String(c.hex) : "#6b4428" })),
  })).filter((x) => x.colors.length);
}
const cfg = store("config", {});
function fixConfig() {
  if (!Array.isArray(cfg.subjects)) cfg.subjects = DEFAULT_SUBJECTS.slice();
  cfg.subjects = [...new Set(cfg.subjects.map(cleanName).filter(Boolean))];
  if (!cfg.curriculum || typeof cfg.curriculum !== "object") {
    cfg.curriculum = {};
    for (let y = 1; y <= MAX_YEAR; y++) cfg.curriculum[y] = (DEFAULT_CUR[y] || []).map((i) => DEFAULT_SUBJECTS[i]).filter((n) => cfg.subjects.includes(n));
  }
  for (let y = 1; y <= MAX_YEAR; y++) cfg.curriculum[y] = (Array.isArray(cfg.curriculum[y]) ? cfg.curriculum[y] : []).filter((n) => cfg.subjects.includes(n));
  if (!Array.isArray(cfg.points)) cfg.points = [];
  if (typeof cfg.open !== "boolean") cfg.open = false;
  if (!Array.isArray(cfg.rounds)) cfg.rounds = [];
  const pr = cfg.promote && typeof cfg.promote === "object" ? cfg.promote : {};
  cfg.promote = { needAll: pr.needAll !== false, minSubjects: clampInt(pr.minSubjects, 0, 20, 1), needApprove: !!pr.needApprove, onlyOpen: !!pr.onlyOpen };
  const sh = cfg.shop && typeof cfg.shop === "object" ? cfg.shop : {};
  cfg.shop = { name: cleanName(sh.name) || "Ollivanders", kind: sh.kind === "desk" ? "desk" : "npc", npc: String(sh.npc || "GerboldOllivander").slice(0, 60),
    x: num(sh.x), y: num(sh.y), z: num(sh.z), yaw: num(sh.yaw), areaId: String(sh.areaId || ""), set: !!sh.set, radiusM: clampNum(sh.radiusM, 1, 10, 2), on: sh.on !== false };
  cfg.wandStyles = cleanParts(cfg.wandStyles, DEFAULT_STYLES);
  cfg.wandHandles = cleanParts(cfg.wandHandles, DEFAULT_HANDLES);
  cfg.wandRule = cleanRule(cfg.wandRule);
  cfg.wandQuiz = cleanQuiz(cfg.wandQuiz);
}
/** กติกาไม้ · mode: random = ไม้เลือกเจ้าของ (แบบทดสอบ) เสมอ (v1.8.0 เอาแบบเลือกเองออก)
 *  ราคาไม้เลือกเจ้าของ: payBy money (cur g/s × price) หรือ item (item × itemQty) */
function cleanRule(r) {
  r = r && typeof r === "object" ? r : {};
  return { mode: "random", cur: r.cur === "s" ? "s" : "g", needForEnroll: !!r.needForEnroll,
    payBy: r.payBy === "item" ? "item" : "money", price: clampInt(r.price, 0, 1000000, 7),
    item: /^[a-z0-9_]{1,40}$/.test(String(r.item || "")) ? String(r.item) : "", itemQty: clampInt(r.itemQty, 1, 999, 1),
    lockCast: r.lockCast !== false };
}
/** คลังคำถาม: { draw, questions: [{ id, q, opts: [{ t, k }] }] } · k = นิสัย B L W A K S */
function cleanQuiz(z) {
  z = z && typeof z === "object" ? z : {};
  const src = Array.isArray(z.questions) ? z.questions : DEFAULT_QUESTIONS.map(([q, o], i) => ({ id: `q${i + 1}`, q, opts: o.map(([t, k]) => ({ t, k })) }));
  const seen = new Set();
  const questions = src.filter((x) => x && typeof x === "object").map((x, i) => {
    let id = /^[a-z0-9_]{1,24}$/.test(String(x.id || "")) ? String(x.id) : `q${i + 1}`;
    while (seen.has(id)) id += "x";
    seen.add(id);
    const opts = (Array.isArray(x.opts) ? x.opts : []).filter((o) => o && cleanText(o.t) && TRAITS[o.k]).slice(0, 6).map((o) => ({ t: cleanText(o.t), k: String(o.k) }));
    return { id, q: cleanText(x.q), opts };
  }).filter((x) => x.q && x.opts.length >= 2).slice(0, 200);
  return { draw: clampInt(z.draw, 1, 20, 5), questions };
}
function cleanText(v) { return String(v == null ? "" : v).replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 160); }
/** v1.3.0: รหัสไม้เก่านับจาก 1 (T001-T008, H001-H014, M01-M03) › เลื่อนลง 1 ให้ตรงกับเกม (ทำครั้งเดียว) */
const shiftRow = (row) => String(row || "").replace(/([TH])(\d{3})_M(\d{2})/gi, (m, l, a, b) => `${l}${pad(Math.max(0, Number(a) - 1), 3)}_M${pad(Math.max(0, Number(b) - 1), 2)}`);
function fixCodeBase() {
  if (cfg.codeBase === 0) return false;
  const codes = [...cfg.wandStyles, ...cfg.wandHandles].flatMap((x) => x.colors.map((c) => c.code));
  const old = codes.some((c) => /^[TH]\d{3}_M\d{2}$/i.test(c)) && !codes.some((c) => /^[TH]000_|_M00$/i.test(c));
  if (old) {
    for (const x of [...cfg.wandStyles, ...cfg.wandHandles]) for (const c of x.colors) if (/^[TH]\d{3}_M\d{2}$/i.test(c.code)) c.code = shiftRow(c.code);
    for (const st of Object.values(students)) {
      if (st && st.wand && typeof st.wand.style === "string" && st.wand.style) st.wand.style = shiftRow(st.wand.style);
      if (st && st.skin) st.skin = shiftRow(st.skin);
    }
    save("students");
    console.log(`[${RES}] v1.3.0: wand codes moved to start from 0 (T000/H000/M00) like the game`);
  }
  cfg.codeBase = 0; save("config");
  return old;
}
const students = store("students", {});   // "c<เลขตัวละคร>" -> { name, year, enrolled: { "1": [วิชา] }, wand: { ..., style: รหัสหน้าตาเดิมของไม้ }, skin: สกินแบบรวม (ก่อน v1.8.0) ที่ใส่อยู่, skinT: ทรงที่ใส่, skinH: ด้ามที่ใส่ }
const pending = store("pending", {});     // "c<เลขตัวละคร>" -> { name, from, to, at, why }
function num(v) { const n = Number(v); return Number.isFinite(n) ? n : 0; }
function clampInt(v, lo, hi, d) { const n = Math.trunc(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; }
function clampNum(v, lo, hi, d) { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; }
function cleanName(s) { return String(s == null ? "" : s).replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 60); }
fixConfig();
fixCodeBase();
// v1.4.2 ไม้เริ่มต้นเปลี่ยนจาก T001_M02 เป็น T001_M01 (สีดำ): คนที่ได้ไปแล้วและไม่ได้ใส่สกิน เปลี่ยนให้ครั้งเดียว
function fixStartLook() {
  if (cfg.startLook === START_LOOK) return 0;
  let n = 0;
  for (const st of Object.values(students)) if (st && st.wand && st.wand.style === "T001_M02" && !st.skin) { st.wand.style = START_LOOK; n++; }
  if (n) { save("students"); console.log(`[${RES}] v1.4.2: ${n} wand(s) moved to the new starting look ${START_LOOK}`); }
  cfg.startLook = START_LOOK; save("config");
  return n;
}
fixStartLook();

// ---------------------------------------------------------------------
// ตัวละคร (ผูกข้อมูลกับเลขตัวละคร ไม่ใช่ player id)
// ---------------------------------------------------------------------
const charId = new Map(), charName = new Map();
function characterIdOf(player) {
  if (!player) return null;
  const c = charId.get(player.id);
  if (c) return c;
  try {
    const core = Imports.get("hmp-core");
    const ch = core && core.characters && core.characters.active(player);
    if (ch && ch.id !== undefined && ch.id !== null && String(ch.id) !== "") return String(ch.id);
  } catch { /* ยังไม่มี */ }
  return null;
}
function keyOf(player) { const c = characterIdOf(player); return c ? `c${c}` : null; }
function nameOf(player) {
  const c = player && charName.get(player.id);
  if (c) return c;
  try { return String(player.nickname || player.name || ""); } catch { return ""; }
}
function houseOf(player) { const d = dorm(); let v = ""; try { v = d ? String(d.houseOf(player) || "") : ""; } catch { v = ""; } return HOUSES.includes(v) ? v : ""; }
function stu(player, create) {
  const k = keyOf(player);
  if (!k) return null;
  let s = students[k];
  if (!s && create) { s = students[k] = { name: nameOf(player), year: 1, enrolled: {}, wand: null }; save("students"); }
  if (s) {
    if (!s.enrolled || typeof s.enrolled !== "object") s.enrolled = {};
    const n = nameOf(player);
    if (n && s.name !== n) { s.name = n; save("students"); }
  }
  return s || null;
}
function playerByKey(k) { return onlinePlayers().find((p) => keyOf(p) === k) || null; }

// ชั้นปี: อ่าน/เขียนที่บัตรนักเรียน (ไม่มี Portkey_studenid = เก็บในไฟล์ของตัวเอง)
function yearOfKey(k) {
  const s = sid();
  if (s) { try { const y = Number(s.yearOfKey(k)); if (y >= 1) return Math.min(GRADUATED, y); } catch { /* ใช้ของตัวเอง */ } }
  const st = students[k];
  return st ? Math.max(1, Math.min(GRADUATED, Number(st.year) || 1)) : 1;
}
function yearOf(player) { const k = keyOf(player); return k ? yearOfKey(k) : 1; }
function setYearKey(k, y, by) {
  const st = students[k];
  if (st) { st.year = y; save("students"); }
  const s = sid();
  if (s && typeof s.setYearKey === "function") { try { return !!s.setYearKey(k, y, by); } catch { return !!st; } }
  return !!st;
}
const yearText = (y) => (Number(y) >= GRADUATED ? "จบแล้ว" : `Year ${y}`);

// ---------------------------------------------------------------------
// ช่วงเปิดลงทะเบียน
// ---------------------------------------------------------------------
function parseTime(s) { const t = new Date(String(s || "").replace(" ", "T")).getTime(); return Number.isFinite(t) ? t : NaN; }
function roundYears(r) { return Array.isArray(r.years) ? r.years.map(Number).filter((y) => y >= 1 && y <= MAX_YEAR) : []; }
function activeRounds(now = Date.now(), year) {
  return cfg.rounds.filter((r) => {
    const a = parseTime(r.start), b = parseTime(r.end);
    if (!(a <= now && now <= b)) return false;
    const ys = roundYears(r);
    return year === undefined || !ys.length || ys.includes(year);
  });
}
function isOpen(year, now = Date.now()) { return cfg.open || activeRounds(now, year).length > 0; }
function nextRound(year, now = Date.now()) {
  const list = cfg.rounds.filter((r) => parseTime(r.start) > now && (!roundYears(r).length || roundYears(r).includes(year)))
    .sort((a, b) => parseTime(a.start) - parseTime(b.start));
  return list[0] || null;
}
function fmtTime(s) {
  const t = parseTime(s);
  if (!Number.isFinite(t)) return String(s || "");
  const d = new Date(t), p = (n) => String(n).padStart(2, "0");
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
let lastActive = new Set(activeRounds().map((r) => r.id));
function tickRounds() {
  const now = new Set(activeRounds().map((r) => r.id));
  for (const id of now) {
    if (lastActive.has(id)) continue;
    const r = cfg.rounds.find((x) => x.id === id);
    if (r) { sayAll(`📚 เปิดลงทะเบียนเรียน "${r.name}" แล้ว ถึง ${fmtTime(r.end)} · ไปลงทะเบียนที่จุดลงทะเบียนได้เลย`); log("school", null, null, { round: `open ${r.name}` }); }
  }
  lastActive = now;
}

// ---------------------------------------------------------------------
// ไม้กายสิทธิ์
// ---------------------------------------------------------------------
const wandText = (w) => (w ? `ไม้${w.wood} แกน${w.core} ${w.len} นิ้ว${w.flex ? ` ${w.flex}` : ""}` : "");
function wandOf(player) { const s = stu(player, false); return s && s.wand ? s.wand : null; }
const curName = (c) => { const b = bag(); try { return c === "s" ? String(b.currency()) : String(b.galleonName()); } catch { return c === "s" ? "ซิกเกิ้ล" : "เกลเลียน"; } };
function pay(player, price, cur) {
  if (!price) return { ok: true };
  const b = bag();
  if (!b) return { ok: false, msg: "ร้านปิดอยู่ (ไม่พบ Portkey_Bag)" };
  if (cur === "s") return b.takeMoney(player, price) ? { ok: true } : { ok: false, msg: `${curName("s")}ไม่พอ (ต้องใช้ ${price})` };
  if (typeof b.addGalleon !== "function") return { ok: false, msg: "กระเป๋ายังไม่มีเกลเลียน" };
  return b.addGalleon(player, -price) ? { ok: true } : { ok: false, msg: `${curName("g")}ไม่พอ (ต้องใช้ ${price})` };
}
const MUGGLE_MSG = "คุณยังไม่ได้คัดสรรบ้าน กรุณาไปคัดสรรบ้านที่ห้องโถงใหญ่ก่อน แล้วค่อยกลับมาหาไม้ของคุณ";
/** ยังไม่คัดบ้าน = มักเกิ้ล (ไม่มี Portkey_Dormitory = ไม่บังคับ) */
function isMuggle(player) { return !!dorm() && !houseOf(player); }

// ---- ราคาไม้เลือกเจ้าของ (เงิน หรือ ไอเท็ม) ----
function itemLabel(id) { const b = bag(); try { const it = b && b.item(id); return it && it.label ? String(it.label) : id; } catch { return id; } }
function quizPriceText() {
  const r = cfg.wandRule;
  if (r.payBy === "item") return r.item ? `${itemLabel(r.item)} × ${r.itemQty}` : "ฟรี";
  return r.price ? `${r.price} ${curName(r.cur)}` : "ฟรี";
}
function canPayQuiz(player) {
  const r = cfg.wandRule, b = bag();
  if (r.payBy === "item") {
    if (!r.item) return true;
    try { return !!b && b.count(player, r.item) >= r.itemQty; } catch { return false; }
  }
  if (!r.price) return true;
  try { return !!b && (r.cur === "s" ? b.money(player) : (typeof b.galleon === "function" ? b.galleon(player) : 0)) >= r.price; } catch { return false; }
}
function payQuiz(player) {
  const r = cfg.wandRule;
  if (r.payBy === "item") {
    if (!r.item) return { ok: true };
    const b = bag();
    if (!b || typeof b.take !== "function") return { ok: false, msg: "ร้านปิดอยู่ (ไม่พบ Portkey_Bag)" };
    if (!canPayQuiz(player)) return { ok: false, msg: "เตรียมเงินให้พอก่อน แล้วค่อยกลับมาให้ไม้เลือกคุณ" };
    return b.take(player, r.item, r.itemQty) ? { ok: true } : { ok: false, msg: "เตรียมเงินให้พอก่อน แล้วค่อยกลับมาให้ไม้เลือกคุณ" };
  }
  const paid = pay(player, r.price, r.cur);
  return paid.ok ? paid : { ok: false, msg: "เตรียมเงินให้พอก่อน แล้วค่อยกลับมาให้ไม้เลือกคุณ" };
}

// ---- แบบทดสอบ: เซิร์ฟสุ่มคำถาม เก็บคำตอบที่ถูกต้องไว้เอง ผู้เล่นเห็นแค่ข้อความ ----
const quizSess = new Map();   // player.id -> { key, qs: [{ id, ks: [นิสัยของแต่ละตัวเลือกตามลำดับที่ส่งไป] }], at }
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function bestOf(list, traitsOf, sc) {
  let top = -1, c = [];
  list.forEach((x, i) => { const v = [...traitsOf(i)].reduce((n, t) => n + (sc[t] || 0), 0); if (v > top) { top = v; c = [x]; } else if (v === top) c.push(x); });
  return c[Math.floor(Math.random() * c.length)];
}
/** ผลจากคะแนนนิสัย { B, L, W, A, K, S } */
function quizResult(sc) {
  const wood = bestOf(WOODS, (i) => WOOD_TRAITS[i] || "", sc), core = bestOf(CORES, (i) => CORE_TRAITS[i] || "", sc);
  const len = Math.max(LEN_MIN, Math.min(LEN_MAX, Math.round((11.5 + ((sc.A || 0) + (sc.B || 0) - (sc.K || 0)) * 0.5 + (Math.random() - 0.5)) * 4) / 4));
  const fi = Math.max(0, Math.min(QUIZ_FLEX.length - 1, Math.round(1 + (sc.S || 0) * 1.2 + (Math.random() - 0.5))));
  const top = Object.keys(TRAITS).sort((a, b) => (sc[b] || 0) - (sc[a] || 0)).slice(0, 2).map((k) => TRAITS[k]);
  return { wood: wood[1], core, len, flex: QUIZ_FLEX[fi], top };
}
function quizStart(player) {
  const s = stu(player, true);
  if (!s) return { ok: false, msg: "ตัวละครยังโหลดไม่เสร็จ" };
  if (!atShop(player)) return { ok: false, msg: "ต้องอยู่ที่ร้านไม้กายสิทธิ์" };
  if (isMuggle(player)) return { ok: false, msg: MUGGLE_MSG };
  if (s.wand) return { ok: false, msg: "ไม้ของเธอเลือกเธอไปแล้ว" };
  if (s.wandResult) return { ok: false, msg: "ไม้เลือกคุณไปแล้ว กดรับไม้ได้เลย" };
  if (!canPayQuiz(player)) return { ok: false, msg: "เตรียมเงินให้พอก่อน แล้วค่อยกลับมาให้ไม้เลือกคุณ" };
  const pool = cfg.wandQuiz.questions;
  if (!pool.length) return { ok: false, msg: "ร้านยังไม่มีคำถาม (แจ้งแอดมิน)" };
  const picked = shuffle(pool).slice(0, cfg.wandQuiz.draw).map((q) => ({ q, opts: shuffle(q.opts) }));
  quizSess.set(player.id, { key: keyOf(player), qs: picked.map((x) => ({ id: x.q.id, ks: x.opts.map((o) => o.k) })), at: Date.now() });
  return { ok: true, questions: picked.map((x) => ({ q: x.q.q, opts: x.opts.map((o) => o.t) })) };
}
function quizDone(player, answers) {
  const ss = quizSess.get(player.id);
  quizSess.delete(player.id);
  if (!ss || ss.key !== keyOf(player)) return { ok: false, msg: "แบบทดสอบหมดเวลา เริ่มใหม่อีกครั้ง" };
  if (!atShop(player)) return { ok: false, msg: "ต้องอยู่ที่ร้านไม้กายสิทธิ์" };
  const s = stu(player, true);
  if (!s || s.wand || s.wandResult) return { ok: false, msg: "ไม้ของเธอเลือกเธอไปแล้ว" };
  const list = Array.isArray(answers) ? answers.map(Number) : [];
  if (list.length !== ss.qs.length || list.some((a, i) => !Number.isInteger(a) || a < 0 || a >= ss.qs[i].ks.length)) return { ok: false, msg: "ตอบไม่ครบ เริ่มใหม่อีกครั้ง" };
  const sc = { B: 0, L: 0, W: 0, A: 0, K: 0, S: 0 };
  list.forEach((a, i) => { sc[ss.qs[i].ks[a]] += 1; });
  const r = quizResult(sc);
  s.wandResult = { ...r, at: Date.now() }; save("students");
  log("school", player, player, { wandResult: wandText(r) });
  refreshPages();
  return { ok: true };
}
/** กดรับไม้: จ่าย › ได้ไม้ (หน้าตาเริ่มต้น START_LOOK) › ปลดคาถา */
function claimWand(player) {
  const s = stu(player, true);
  if (!s) return { ok: false, msg: "ตัวละครยังโหลดไม่เสร็จ" };
  if (!atShop(player)) return { ok: false, msg: "ต้องอยู่ที่ร้านไม้กายสิทธิ์" };
  if (s.wand) return { ok: false, msg: "ไม้ของเธอเลือกเธอไปแล้ว" };
  const r = s.wandResult;
  if (!r) return { ok: false, msg: "ยังไม่ได้ทำแบบทดสอบ" };
  const paid = payQuiz(player);
  if (!paid.ok) return paid;
  s.wand = { id: "", wood: r.wood, core: r.core, len: r.len, flex: r.flex, image: "", style: START_LOOK, at: Date.now(), top: r.top || [] };
  delete s.wandResult; clearSkins(s); save("students");
  endTrial(player);
  retrySync(player);
  try { const b = bag(); if (b) b.refreshBag(player); } catch { /* ไม่เป็นไร */ }
  refreshCast(player);
  log("school", player, player, { wand: wandText(s.wand), price: quizPriceText() });
  refreshPages();
  return { ok: true, msg: `🪄 ได้รับไม้${r.wood} · แกน${r.core} · ${r.len} นิ้ว เข้ากระเป๋าแล้ว (จ่าย ${quizPriceText()})` };
}

// ---- ร้านไม้อยู่ในเมนูร้านค้า (Portkey_Shop 1.3.0+ ระบบร้าน "ร้านไม้กายสิทธิ์") ----
const SHOP_RES = "Portkey_Shop";
function shopRes() { const a = getApi(SHOP_RES); return a && typeof a.shops === "function" && typeof a.inRange === "function" ? a : null; }
function wandShops() { const a = shopRes(); try { return a ? a.shops().filter((x) => x && x.kind === "wand") : []; } catch { return []; } }
const shopReady = () => wandShops().length > 0;
const shopName = () => { const l = wandShops(); return l.length ? String(l[0].name || "") : "ร้านไม้กายสิทธิ์"; };
const shopAt = new Map();   // player.id -> id ร้านใน Portkey_Shop ที่เปิดหน้าไม้อยู่
/** ผู้เล่นกด E ที่ NPC ร้านไม้ (Portkey_Shop เรียก) · คืน "" = เปิดแล้ว หรือข้อความที่ต้องบอกผู้เล่น */
function openWandShop(player, shopId) {
  if (stopped) return "ร้านไม้ปิดอยู่";
  const a = shopRes();
  if (!a || !wandShops().some((x) => x.id === shopId)) return "ร้านนี้ไม่ใช่ร้านไม้กายสิทธิ์";
  let ok = false; try { ok = !!a.inRange(player, shopId); } catch { ok = false; }
  if (!ok) return "อยู่ไกลร้านเกินไป";
  if (!keyOf(player)) return "ตัวละครยังโหลดไม่เสร็จ";
  if (openAt.get(player.id) !== "shop") skinsView.delete(player.id);
  openAt.set(player.id, "shop"); shopAt.set(player.id, shopId);
  sendShop(player);
  return "";
}
let lastReady = null;
function watchShops() { const r = shopReady(); if (r !== lastReady) { lastReady = r; refreshCastAll(); } }

// ---- ไม่มีไม้ = ร่ายเวทไม่ได้ (Portkey_Skills 1.5.0+ api.setCastGate) ----
function skillsApi() { const k = getApi("Portkey_Skills"); return k && typeof k.setCastGate === "function" ? k : null; }
/** เหตุผลที่ร่ายไม่ได้ หรือ "" · ร้านยังไม่ตั้ง/ปิด = ไม่ล็อก (ไม่งั้นไม่มีใครได้ไม้) */
function castGate(player) {
  if (!cfg.wandRule.lockCast || !shopReady() || !keyOf(player) || wandOf(player)) return "";
  return isMuggle(player) ? "ยังไม่ได้คัดสรรบ้าน (มักเกิ้ล)" : `ยังไม่มีไม้กายสิทธิ์ (ไปรับที่${shopName()})`;
}
let skillsOk = false;
function hookSkills() {
  const k = skillsApi();
  skillsOk = false;
  if (!k) return false;
  try { skillsOk = !!k.setCastGate(RES, castGate); } catch { skillsOk = false; }
  return skillsOk;
}
function refreshCast(player) { const k = skillsApi(); try { if (k && typeof k.refresh === "function") k.refresh(player); } catch { /* ไม่เป็นไร */ } }
function refreshCastAll() { for (const p of onlinePlayers()) refreshCast(p); }

// ---------------------------------------------------------------------
// หน้าตาไม้: รหัส ชื่อ และไอเทมสกินในกระเป๋า
// ---------------------------------------------------------------------
const SKIN_PREFIX = "wandskin_", SKIN_CAT = "wandskin", SKIN_MENU = "pkschool_wandskin";
const sameRow = (a, b) => String(a || "").toUpperCase() === String(b || "").toUpperCase();
const skinItem = (row) => SKIN_PREFIX + String(row).toLowerCase();
const rowOfItem = (id) => (String(id || "").startsWith(SKIN_PREFIX) ? String(id).slice(SKIN_PREFIX.length).toUpperCase() : "");
const findPart = (list, code) => { for (const x of list) { const c = x.colors.find((k) => sameRow(k.code, code)); if (c) return { part: x, color: c }; } return null; };
/** ชื่อของรหัสไม้ เช่น "Notched Warm Brown · ด้าม Celestial Blue" (ไม่รู้จัก = รหัสเปล่าๆ) */
function rowName(row) {
  const only = findPart(cfg.wandStyles, String(row || ""));   // ไม้พื้นฐาน: มีแต่ทรง ไม่มีด้าม (ไม้เลือกเจ้าของ)
  if (only) return `${only.part.name} ${only.color.name}`;
  const grip = findPart(cfg.wandHandles, String(row || ""));   // v1.8.0 ด้ามอย่างเดียว
  if (grip) return `ด้าม ${grip.part.name} ${grip.color.name}`;
  for (const h of cfg.wandHandles) for (const hc of h.colors) {
    const tail = `_${hc.code}`.toUpperCase(), up = String(row || "").toUpperCase();
    if (!up.endsWith(tail)) continue;
    const s = findPart(cfg.wandStyles, up.slice(0, -tail.length));
    if (s) return `${s.part.name} ${s.color.name} · ด้าม ${h.name} ${hc.name}`;
  }
  return String(row || "");
}
// ---- v1.8.0 สกินแยกชิ้น: ทรง (T) และด้าม (H) ใส่พร้อมกันได้อย่างละ 1 ----
const STD_ROW = /^(T\d{3}_M\d{2})(?:_(H\d{3}_M\d{2}))?$/i;
/** แยกรหัสไม้เป็น { t: ทรง, h: ด้าม } · รหัสที่ไม่รู้จัก (เช่น ไม้จากม็อด) = null */
function splitRow(row) {
  const up = String(row || "").toUpperCase(), m = STD_ROW.exec(up);
  if (m) return { t: m[1], h: m[2] || "" };
  if (findPart(cfg.wandStyles, up)) return { t: up, h: "" };
  for (const x of cfg.wandHandles) for (const c of x.colors) {
    const tail = `_${c.code}`.toUpperCase();
    if (up.endsWith(tail) && findPart(cfg.wandStyles, up.slice(0, -tail.length))) return { t: up.slice(0, -tail.length), h: c.code.toUpperCase() };
  }
  return null;
}
/** "t" = ทรงอย่างเดียว · "h" = ด้ามอย่างเดียว · "" = สกินแบบรวม (ขายก่อน v1.8.0) */
function partKind(row) {
  if (/^T\d{3}_M\d{2}$/i.test(row) || findPart(cfg.wandStyles, row)) return "t";
  return /^H\d{3}_M\d{2}$/i.test(row) || findPart(cfg.wandHandles, row) ? "h" : "";
}
/** ประกอบไม้: ไม้พื้นฐาน (หรือสกินแบบรวม) แล้วทับด้วยทรงและด้ามที่ใส่ · more = ชิ้นที่กำลังลอง { t, h } */
function composeRow(s, more) {
  const base = String((s && (s.skin || (s.wand && s.wand.style))) || "");
  const t = (more && more.t) || (s && s.skinT) || "", h = (more && more.h) || (s && s.skinH) || "";
  if (!t && !h) return base;
  const b = splitRow(base) || { t: START_LOOK, h: "" }, hh = h || b.h;
  return `${t || b.t}${hh ? `_${hh}` : ""}`.toUpperCase();
}
const SLOT = { t: "skinT", h: "skinH", "": "skin" };
const slotOf = (row) => SLOT[partKind(row)];
const wornRows = (s) => (s ? [s.skin, s.skinT, s.skinH].filter(Boolean) : []);
const isWorn = (s, row) => wornRows(s).some((r) => sameRow(r, row));
function clearSkins(s) { s.skin = ""; s.skinT = ""; s.skinH = ""; }
function skinDef(row) {
  const n = rowName(row), k = partKind(row);
  if (k) return { label: `${k === "t" ? "ทรงไม้" : "ด้ามไม้"} ${n.replace(/^ด้าม /, "")}`.slice(0, 40), icon: "🪄", category: SKIN_CAT, weight: 0, maxStack: 1,
    desc: `${n} · คลิกขวาเพื่อใส่หรือถอด ใส่คู่กับ${k === "t" ? "ด้าม" : "ทรง"}ได้ ใช้แล้วไม่หาย ให้คนอื่นได้`, managedBy: RES };
  return { label: `สกินไม้ ${n}`.slice(0, 40), icon: "🪄", category: SKIN_CAT, weight: 0, maxStack: 1, desc: `${n} · คลิกขวาเพื่อใส่หรือถอด ใช้แล้วไม่หาย ให้คนอื่นได้`, managedBy: RES };
}
function ensureSkinItem(row) {
  const b = bag();
  if (!b || typeof b.registerItem !== "function" || !okRow(row)) return false;
  try { if (typeof b.ensureCategory === "function") b.ensureCategory({ id: SKIN_CAT, label: "สกินไม้", icon: "🪄" }); return !!b.registerItem(skinItem(row), skinDef(row)); } catch { return false; }
}
// v1.4.3 ไอเท็ม "ไม้กายสิทธิ์" ในเมนูกระเป๋า › 📦 ไอเท็ม = ที่ตั้งรูป/ไอคอนของช่องไม้ในกระเป๋าทุกคน
// เป็นแค่ที่ตั้งรูป: ใครได้ไอเท็มนี้ (แอดมินแจก/ซื้อ) ระบบลบออกเอง และไม่นับว่ามีไม้
const LOOK_ITEM = "pkschool_wand";
function ensureLookItem() {
  const b = bag();
  if (!b || typeof b.registerItem !== "function" || typeof b.items !== "function") return false;
  try {
    if (b.items().some((x) => x.id === LOOK_ITEM)) return true; // มีแล้ว ไม่ทับรูป/ไอคอนที่แอดมินแก้
    if (typeof b.ensureCategory === "function") b.ensureCategory({ id: SKIN_CAT, label: "สกินไม้", icon: "🪄" });
    return !!b.registerItem(LOOK_ITEM, { label: "ไม้กายสิทธิ์", icon: "🪄", category: SKIN_CAT, weight: 0, maxStack: 1,
      desc: "ตั้งรูป/ไอคอนของช่องไม้กายสิทธิ์ในกระเป๋าทุกคน · แจกให้ใครไม่ได้ ระบบลบออกเอง", noGive: true, noDrop: true, managedBy: RES });
  } catch { return false; }
}
/** รูป/ไอคอนช่องไม้ จากไอเท็ม pkschool_wand (ไม่มี = 🪄) */
function slotLook() {
  const b = bag();
  try { const it = b && typeof b.items === "function" ? b.items().find((x) => x.id === LOOK_ITEM) : null; if (it) return { icon: it.icon || "🪄", image: it.image || "" }; } catch { /* ไม่เป็นไร */ }
  return { icon: "🪄", image: "" };
}
/** มีไอเท็มตั้งรูปไม้ในกระเป๋า = ลบออก */
function dropLookItem(player) {
  const b = bag();
  if (!b || typeof b.count !== "function" || typeof b.take !== "function") return false;
  try {
    const n = b.count(player, LOOK_ITEM);
    if (n > 0 && b.take(player, LOOK_ITEM, n)) { toast(player, "ไอเท็ม \"ไม้กายสิทธิ์\" ใช้ตั้งรูปเท่านั้น ระบบเอาออกจากกระเป๋าแล้ว", false); return true; }
  } catch { /* ไม่เป็นไร */ }
  return false;
}
/** แก้ชื่อทรง/ด้ามแล้ว ให้ชื่อสกินที่เคยขายไปเปลี่ยนตาม */
function relabelSkins() {
  const b = bag();
  if (!b || typeof b.items !== "function") return;
  try { for (const it of b.items()) { const row = rowOfItem(it.id); if (row) ensureSkinItem(row); } } catch { /* ไม่เป็นไร */ }
}
/** มีสกินนี้ในกระเป๋าไหม: true / false / null = ยังไม่รู้ (กระเป๋าไม่พร้อม) */
function hasSkin(player, row) {
  const b = bag();
  if (!b || typeof b.count !== "function") return null;
  try { return b.count(player, skinItem(row)) > 0; } catch { return null; }
}

// ---------------------------------------------------------------------
// เปลี่ยนไม้ในมือจริง (player.getLook / setLook)
// setLook เปลี่ยนทั้งหน้าตา จึงอ่านของปัจจุบันมาแก้เฉพาะ wandStyle เสมอ
// ---------------------------------------------------------------------
const wear = new Map();   // player.id -> { busy, timer, fails, giveUp, trial, trialTimer, applied: [เวลา], error }
const goodRows = new Set();   // รหัสที่เกมรับแล้วจริง (ขายสกินได้เลยไม่ต้องลองก่อน)
let stopped = false;
function wearOf(player) { let w = wear.get(player.id); if (!w) { w = { busy: false, timer: null, fails: 0, giveUp: "", trial: "", trialTimer: null, applied: [], error: "" }; wear.set(player.id, w); } return w; }
function lookOf(player) {
  try { const l = typeof player.getLook === "function" ? player.getLook() : null; return l && l.presets && Object.keys(l.presets).length ? l : null; } catch { return null; }
}
function disguised(player) { try { return typeof player.getTransmog === "function" && !!player.getTransmog(); } catch { return false; } }
/** รหัสไม้ที่ควรถือตอนนี้: null = ไม่บังคับ · "" = ไม้พื้นฐานของเกม */
function wantedRow(player) {
  const w = wear.get(player.id);
  if (w && w.trial) return w.trial;
  const s = stu(player, false);
  if (!s || !s.wand) return null;
  if (wornRows(s).length) return composeRow(s);
  return typeof s.wand.style === "string" ? s.wand.style : null;
}
/** คนที่มีไม้อยู่ก่อนระบบสกิน: จำหน้าตาเดิมไว้ ถอดสกินแล้วจะได้กลับมาแบบเดิม */
function rememberBase(player) {
  const s = stu(player, false), look = lookOf(player), t = wear.get(player.id);
  if (!s || !s.wand || wornRows(s).length || (t && t.trial) || typeof s.wand.style === "string" || !look || disguised(player)) return;
  s.wand.style = String(look.wandStyle || ""); save("students");
}
/** ทำให้ไม้ในมือตรงกับที่ควรเป็น · done({ ok, msg }) · byUser = ผู้เล่นกดเอง (ไม่นับเพดานต่อนาที) */
function syncWand(player, done, byUser) {
  const end = (ok, msg, later) => { if (done) done({ ok, msg: msg || "", later: !!later }); };   // later = จะเปลี่ยนให้เองทีหลัง
  if (stopped || !player || player.connected === false) return end(false, "ออกจากเกมแล้ว");
  const want = wantedRow(player);
  if (want === null) return end(true);
  if (typeof player.setLook !== "function") return end(false, "ArcaneMP รุ่นนี้เปลี่ยนไม้ไม่ได้");
  const w = wearOf(player);
  if (disguised(player)) return end(false, "แปลงร่างอยู่ ไม้จะเปลี่ยนหลังกลับร่างเดิม");
  const look = lookOf(player);
  if (!look) return end(false, "ตัวละครยังโหลดไม่เสร็จ");
  if (sameRow(look.wandStyle, want)) { w.fails = 0; w.giveUp = ""; w.error = ""; return end(true); }
  if (w.busy) { queueSync(player, 3000); return end(false, "กำลังเปลี่ยนไม้อยู่ รอสักครู่", true); }
  if (w.giveUp && sameRow(w.giveUp, want)) return end(false, w.error);
  // กันวนไม่จบ ถ้ามี resource อื่นสั่งเปลี่ยนหน้าตาสลับกับเรา
  const now = Date.now();
  w.applied = w.applied.filter((t) => t > now - 60000);
  if (!byUser && w.applied.length >= 8) { w.error = "เปลี่ยนไม้ถี่เกินไป รอ 1 นาที"; queueSync(player, 60000); return end(false, w.error); }
  if (!byUser) w.applied.push(now);
  const next = JSON.parse(JSON.stringify(look));
  if (want) next.wandStyle = want; else delete next.wandStyle;
  const mark = w.mark = {};
  w.busy = true;
  const finish = (error) => {
    if (w.mark !== mark || !w.busy) return;
    w.busy = false;
    if (stopped || player.connected === false || wear.get(player.id) !== w) return end(false, "ออกจากเกมแล้ว");
    const got = lookOf(player), ok = !error && got && sameRow(got.wandStyle, want);
    if (ok) { if (want) goodRows.add(want.toUpperCase()); w.fails = 0; w.giveUp = ""; w.error = ""; end(true); }
    else {
      w.error = error ? `เกมตอบว่า ${error.code || error.message || error}` : `เกมไม่รู้จักรหัส ${want || "(ไม้พื้นฐาน)"}`;
      if (++w.fails >= 3 || w.trial) { w.fails = 0; w.giveUp = want; } else queueSync(player, 5000);
      end(false, w.error);
    }
    if (wantedRow(player) !== want) queueSync(player, 500);   // ระหว่างรอ มีการเปลี่ยนใจ
  };
  try { player.setLook(next, (error) => finish(error || null)); } catch (e) { finish(e); return; }
  setTimeout(() => finish(new Error("เกมไม่ตอบใน 25 วินาที")), 25000);
}
function queueSync(player, ms) {
  const w = wearOf(player);
  if (w.timer) clearTimeout(w.timer);
  w.timer = setTimeout(() => { w.timer = null; syncWand(player); }, ms);
}
function retrySync(player, done) { const w = wearOf(player); w.giveUp = ""; w.fails = 0; syncWand(player, done, true); }
/** ลองถือชั่วคราว (หน้าร้าน / แอดมิน) ไม่บันทึกอะไร */
function startTrial(player, row, ms, done) {
  rememberBase(player);
  const w = wearOf(player), look = lookOf(player);
  if (!w.trial) w.before = look ? String(look.wandStyle || "") : null;
  w.trial = row;
  if (w.trialTimer) clearTimeout(w.trialTimer);
  w.trialTimer = setTimeout(() => stopTrial(player), ms);
  retrySync(player, done);
}
function stopTrial(player) {
  const w = wear.get(player.id);
  if (!w || !w.trial) return;
  if (w.trialTimer) { clearTimeout(w.trialTimer); w.trialTimer = null; }
  const before = w.before;
  w.trial = "";
  if (wantedRow(player) !== null) return retrySync(player);
  // ยังไม่มีไม้ของร้าน: คืนไม้ที่ถืออยู่ก่อนลอง
  if (typeof before !== "string" || typeof player.setLook !== "function" || player.connected === false) return;
  const back = () => {
    if (stopped || player.connected === false || w.trial || wantedRow(player) !== null) return;
    const look = lookOf(player);
    if (!look || disguised(player) || sameRow(look.wandStyle, before)) return;
    const next = JSON.parse(JSON.stringify(look));
    if (before) next.wandStyle = before; else delete next.wandStyle;
    try { player.setLook(next, () => {}); } catch { /* ไม่เป็นไร */ }
  };
  if (w.busy) setTimeout(back, 5000); else back();
}
function useSkin(player, row) {
  const s = stu(player, true);
  if (!s) return toast(player, "ตัวละครยังโหลดไม่เสร็จ", false);
  if (!s.wand) return toast(player, `ต้องมีไม้กายสิทธิ์ก่อนถึงใส่สกินได้ (${shopName()})`, false);
  if (isWorn(s, row)) return dropSkin(player, `ถอด ${rowName(row)} แล้ว`, [row]);
  if (disguised(player)) return toast(player, "กลับร่างเดิมก่อนถึงเปลี่ยนสกินไม้ได้", false);
  if (!lookOf(player)) return toast(player, "ตัวละครยังโหลดไม่เสร็จ", false);
  rememberBase(player);
  const slot = slotOf(row);
  if (slot === "skin") clearSkins(s);   // สกินแบบรวม = ทั้งอัน ชิ้นที่ใส่อยู่ถอดออก
  s[slot] = row; save("students");
  log("school", player, player, { wandSkin: rowName(row) });
  retrySync(player, (r) => toast(player, r.ok ? `🪄 ใส่ ${rowName(row)} แล้ว` : r.later ? r.msg : `เปลี่ยนไม้ไม่สำเร็จ: ${r.msg}`, r.ok || r.later));
}
/** ถอดสกิน · rows = เฉพาะชิ้น (ไม่ใส่ = ถอดทั้งหมด) */
function dropSkin(player, text, rows) {
  const s = stu(player, false), list = (rows || wornRows(s)).filter((r) => isWorn(s, r));
  if (!list.length) return;
  for (const k of Object.values(SLOT)) if (s[k] && list.some((r) => sameRow(r, s[k]))) s[k] = "";
  save("students");
  retrySync(player);
  toast(player, text);
}
/** เงินหรือของเปลี่ยนตอนเปิดหน้าร้านไม้อยู่: ส่งยอดเงินใหม่ให้ทันที */
const shopBalance = new Map();   // player.id -> ยอดเงิน/จ่ายได้ไหม ที่หน้าร้านแสดงอยู่
const skinsView = new Set();      // player.id ที่กด "ดูสกินไม้" (มีไม้แล้ว)
/** หน้าร้านที่ควรเห็น: quiz = หน้ากระดาษไม้เลือกเจ้าของ · wand = ร้านทรงไม้และด้าม */
function shopView(player) {
  const s = stu(player, false);
  if (s && s.wand) return skinsView.has(player.id) ? wandView(player) : quizView(player, "has");
  if (isMuggle(player)) return quizView(player, "muggle");
  return quizView(player, s && s.wandResult ? "reveal" : "intro");
}
function quizView(player, page) {
  const s = stu(player, false), r = s && s.wandResult;
  return { mode: "quiz", page, shop: shopName(), price: quizPriceText(), canPay: canPayQuiz(player), draw: Math.min(cfg.wandQuiz.draw, cfg.wandQuiz.questions.length),
    msg: page === "muggle" ? MUGGLE_MSG : "", result: r ? { wood: r.wood, core: r.core, len: r.len, flex: r.flex, top: r.top || [] } : null, snds: sndMap };
}
// v1.13.0 📍 จุดเล่นเสียง: แอดมินเลือกเสียงจากคลังเสียง (Portkey_Effects 3.7.0+) แทนเสียงตัวหนังสือปรากฏได้ · ส่งไปกับหน้าไม้เลือกเจ้าของ
const SND_SLOTS = [{ k: "appear", name: "ตัวหนังสือปรากฏ (หน้าไม้เลือกเจ้าของ)", def: `/${RES}/ui/snd/appear.mp3` }];
let sndMap = {};
function sndSlots() { let e = null; try { e = Exports.get("Portkey_Effects", "api"); } catch { e = null; } if (!e || typeof e.soundSlots !== "function") return; try { sndMap = e.soundSlots(RES, SND_SLOTS) || {}; } catch { /* ไว้รอบหน้า */ } }
const sndTimer = setInterval(sndSlots, 5000), sndFirst = setTimeout(sndSlots, 1500);
const balSig = (v) => (v.mode === "quiz" ? `q${v.page}${v.canPay}` : `w${v.balance} ${v.worn.t} ${v.worn.h} ${v.owned.join()}`);
function sendShop(player) { const v = shopView(player); shopBalance.set(player.id, balSig(v)); send(player, "pkschool:open", v); }
function bagChanged(player) {
  if (!stopped && player) dropLookItem(player);
  checkSkin(player);
  if (!stopped && player && openAt.get(player.id) === "shop" && balSig(shopView(player)) !== shopBalance.get(player.id)) sendShop(player);
}
/** ของในกระเป๋าเปลี่ยน: สกินที่ใส่อยู่ไม่อยู่แล้ว (ให้คนอื่น/ทิ้ง) = ไม้กลับเป็นแบบเดิม */
function checkSkin(player) {
  if (stopped || !player || !keyOf(player)) return;
  const s = stu(player, false);
  const lost = wornRows(s).filter((r) => hasSkin(player, r) === false);
  if (lost.length) dropSkin(player, `${lost.map(rowName).join(" และ ")} ไม่อยู่ในกระเป๋าแล้ว ไม้กลับเป็นแบบเดิม`, lost);
}
const skinMenu = {
  list(player, itemId) {
    const row = rowOfItem(itemId);
    if (!row) return [];
    const what = { t: "ทรงไม้", h: "ด้ามไม้", "": "สกินไม้" }[partKind(row)];
    return [{ key: "wear", name: `🪄 ${isWorn(stu(player, false), row) ? "ถอด" : "ใส่"}${what}` }];
  },
  run(player, itemId) { const row = rowOfItem(itemId); if (row) useSkin(player, row); },
};

// ---------------------------------------------------------------------
// จุดในโลก: จุดลงทะเบียน + ร้านไม้
// ---------------------------------------------------------------------
function posOf(player) {
  let loc = null, p = null;
  try { loc = player.location(); } catch { /* ยังไม่พร้อม */ }
  try { p = player.position; } catch { /* ยังไม่พร้อม */ }
  const src = p || loc;
  if (!src || typeof src.x !== "number") return null;
  return { x: src.x, y: src.y, z: src.z, yaw: (loc && loc.yaw) || 0, areaId: (loc && loc.areaId) || "" };
}
function near(player, spot) {
  if (!spot || !spot.set) return false;
  const me = posOf(player);
  if (!me) return false;
  if (me.areaId && spot.areaId && me.areaId !== spot.areaId) return false;
  return Math.hypot(me.x - spot.x, me.y - spot.y, me.z - spot.z) <= deskR() * 100 + SLACK_CM;
}
const npcKey = (id) => `${RES}-${id}`;
function despawn(id) { try { Character.destroy(npcKey(id)); } catch { /* ยังไม่มี */ } }
function spawn(id, spot) {
  despawn(id);
  if (!spot || !spot.set || spot.on === false || spot.kind !== "npc") return false;
  for (const m of [spot.npc, "T3TownspersonMale3"].filter(Boolean)) {
    try {
      if (typeof Character.isAllowed === "function" && !Character.isAllowed(m)) continue;
      const c = Character.create(npcKey(id), m, { x: spot.x, y: spot.y, z: spot.z, yaw: spot.yaw || 0 });
      try { c.setVirtualWorld(0, spot.areaId || "Overland"); } catch { /* ไม่เป็นไร */ }
      return true;
    } catch (e) { console.warn(`[${RES}] NPC "${m}" failed: ${e.message}`); }
  }
  return false;
}
function spawnAll() { for (const pt of cfg.points) spawn(pt.id, pt); despawn("shop"); }   // v1.4.0 NPC ร้านไม้อยู่ใน Portkey_Shop แล้ว
function spots() {
  const list = cfg.points.filter((p) => p.set && p.on !== false).map((p) => ({ id: p.id, x: p.x, y: p.y, z: p.z, r: deskR() * 100, label: p.promote ? "ลงทะเบียนเรียน / เลื่อนชั้น" : "ลงทะเบียนเรียน" }));
  return list;
}
function pushSpots(player) { send(player, "pkschool:spots", { spots: spots(), key: "F" }); }
function broadcastSpots() { for (const p of onlinePlayers()) pushSpots(p); }

// ---------------------------------------------------------------------
// หน้าผู้เล่น
// ---------------------------------------------------------------------
const openAt = new Map();   // player.id -> id จุดที่เปิดหน้าอยู่
function finishedOf(player) {
  const b = book();
  if (!b || typeof b.finishedOf !== "function") return null;
  try { const r = b.finishedOf(player); return Array.isArray(r) ? r.map(String) : []; } catch { return null; }
}
function pointSubjects(pt, year) {
  const list = cfg.curriculum[year] || [];
  return pt.subjects === "all" || !Array.isArray(pt.subjects) ? list : list.filter((n) => pt.subjects.includes(n));
}
function enrolledIn(s, year) { return s && Array.isArray(s.enrolled[year]) ? s.enrolled[year] : []; }
function allEnrolled(s) { const out = []; if (s) for (const y of Object.keys(s.enrolled).sort()) for (const n of s.enrolled[y] || []) if (!out.includes(n)) out.push(n); return out; }

/** เลื่อนชั้นได้ไหม: { ok, msg, approve, to } */
function promoteCheck(player) {
  const k = keyOf(player);
  if (!k) return { ok: false, msg: "ตัวละครยังโหลดไม่เสร็จ" };
  const y = yearOfKey(k);
  if (y >= GRADUATED) return { ok: false, msg: "คุณเรียนจบแล้ว" };
  if (pending[k]) return { ok: false, msg: `ส่งคำขอเลื่อนชั้นแล้ว รอแอดมินอนุมัติ (${yearText(pending[k].from)} → ${yearText(pending[k].to)})`, waiting: true };
  const s = stu(player, false), mine = enrolledIn(s, y);
  const P = cfg.promote;
  if (P.onlyOpen && !isOpen(y)) return { ok: false, msg: "เลื่อนชั้นได้เฉพาะช่วงเปิดลงทะเบียน" };
  if (mine.length < P.minSubjects) return { ok: false, msg: `ต้องลงทะเบียนอย่างน้อย ${P.minSubjects} วิชาใน ${yearText(y)} ก่อน (ลงแล้ว ${mine.length})` };
  let approve = P.needApprove;
  if (P.needAll && mine.length) {
    const fin = finishedOf(player);
    if (fin === null) approve = true;   // ไม่มีสมุด = ไม่รู้ว่าจบวิชาไหน ให้แอดมินดู
    else {
      const left = mine.filter((n) => !fin.includes(n));
      if (left.length) return { ok: false, msg: `ยังเรียนไม่จบ: ${left.join(", ")}` };
    }
  }
  return { ok: true, approve, to: y + 1 >= GRADUATED ? GRADUATED : y + 1, from: y };
}
function regView(player, pt) {
  const s = stu(player, true), k = keyOf(player), y = yearOfKey(k);
  const open = isOpen(y), nx = open ? null : nextRound(y);
  const fin = finishedOf(player) || [];
  const mine = enrolledIn(s, y);
  const here = y >= GRADUATED ? [] : pointSubjects(pt, y);
  const needWand = cfg.wandRule.needForEnroll && !(s && s.wand);
  const pc = pt.promote ? promoteCheck(player) : null;
  return {
    mode: "reg", point: pt.name, name: nameOf(player), year: y, yearText: yearText(y), open,
    next: nx ? `${nx.name} เปิด ${fmtTime(nx.start)}` : "",
    closes: open && !cfg.open ? (activeRounds(Date.now(), y)[0] ? fmtTime(activeRounds(Date.now(), y)[0].end) : "") : "",
    needWand: needWand ? `ต้องมีไม้กายสิทธิ์ก่อนลงทะเบียน (${shopName()})` : "",
    subjects: here.map((n) => ({ name: n, enrolled: mine.includes(n), finished: fin.includes(n) })),
    others: mine.filter((n) => !here.includes(n)).map((n) => ({ name: n, finished: fin.includes(n) })),
    promote: pc ? { ok: pc.ok, msg: pc.msg || "", approve: !!pc.approve, waiting: !!pc.waiting, to: pc.to ? yearText(pc.to) : "" } : null,
  };
}
function wandView(player) {
  const s = stu(player, false), b = bag(), sick = cfg.wandRule.cur === "s";
  let balance = 0;
  try { balance = !b ? 0 : sick ? b.money(player) : typeof b.galleon === "function" ? b.galleon(player) : 0; } catch { /* ไม่เป็นไร */ }
  const parts = (list) => list.filter((x) => x.on).map((x) => ({ key: x.key, name: x.name, price: x.price, colors: x.colors }));
  const styles = parts(cfg.wandStyles), handles = parts(cfg.wandHandles), now = splitRow(composeRow(s)) || { t: START_LOOK, h: "" };
  const look = (list, code) => { const f = code && findPart(list, code); return f ? { key: f.part.key, name: `${f.part.name} – ${f.color.name}`, hex: f.color.hex } : null; };
  return { mode: "wand", shop: shopName(), styles, handles, cur: curName(cfg.wandRule.cur), balance,
    owned: [...styles, ...handles].flatMap((x) => x.colors.map((c) => c.code)).filter((c) => hasSkin(player, c)),
    worn: now, wornStyle: look(cfg.wandStyles, now.t), wornHandle: look(cfg.wandHandles, now.h) };
}
function openPanel(player, id) {
  if (id === "shop") return toast(player, "กด E ที่ NPC ร้านไม้กายสิทธิ์", false);   // v1.4.0 เปิดผ่าน Portkey_Shop
  const pt = cfg.points.find((p) => p.id === id);
  if (!pt || pt.on === false || !near(player, pt)) return toast(player, "ต้องอยู่ที่จุดลงทะเบียนเรียน", false);
  if (!keyOf(player)) return toast(player, "ตัวละครยังโหลดไม่เสร็จ", false);
  openAt.set(player.id, pt.id);
  send(player, "pkschool:open", regView(player, pt));
}
function refreshPanel(player) {
  const id = openAt.get(player.id);
  if (!id) return;
  if (id === "shop") return sendShop(player);
  const pt = cfg.points.find((p) => p.id === id);
  if (pt) send(player, "pkschool:open", regView(player, pt));
}
function currentPoint(player) {
  const id = openAt.get(player.id);
  const pt = id && id !== "shop" ? cfg.points.find((p) => p.id === id) : null;
  return pt && pt.on !== false && near(player, pt) ? pt : null;
}

/** ลงทะเบียนวิชา คืน { ok, msg } */
function enroll(player, subject) {
  const pt = currentPoint(player);
  if (!pt) return { ok: false, msg: "ต้องอยู่ที่จุดลงทะเบียนเรียน" };
  const k = keyOf(player);
  if (!k) return { ok: false, msg: "ตัวละครยังโหลดไม่เสร็จ" };
  const y = yearOfKey(k);
  if (y >= GRADUATED) return { ok: false, msg: "คุณเรียนจบแล้ว" };
  if (!isOpen(y)) return { ok: false, msg: "ยังไม่เปิดลงทะเบียน" };
  const name = cleanName(subject);
  if (!pointSubjects(pt, y).includes(name)) return { ok: false, msg: `วิชา ${name} ลงที่จุดนี้ไม่ได้ หรือไม่อยู่ในหลักสูตร ${yearText(y)}` };
  const s = stu(player, true);
  if (cfg.wandRule.needForEnroll && !s.wand) return { ok: false, msg: `ต้องมีไม้กายสิทธิ์ก่อน (${shopName()})` };
  const list = s.enrolled[y] = enrolledIn(s, y).slice();
  if (list.includes(name)) return { ok: false, msg: `ลงวิชา ${name} ไปแล้ว` };
  list.push(name); s.enrolled[y] = list; save("students");
  log("school", player, player, { enroll: name, year: yearText(y) });
  refreshPages();
  return { ok: true, msg: `📚 ลงทะเบียนวิชา ${name} แล้ว` };
}
function promote(player) {
  const pt = currentPoint(player);
  if (!pt || !pt.promote) return { ok: false, msg: "จุดนี้เลื่อนชั้นไม่ได้" };
  const r = promoteCheck(player);
  if (!r.ok) return { ok: false, msg: r.msg };
  const k = keyOf(player);
  if (r.approve) {
    pending[k] = { name: nameOf(player), from: r.from, to: r.to, at: Date.now(), house: houseOf(player) };
    save("pending");
    log("school", player, player, { promoteRequest: `${yearText(r.from)} → ${yearText(r.to)}` });
    refreshPages();
    return { ok: true, msg: "📨 ส่งคำขอเลื่อนชั้นแล้ว รอแอดมินอนุมัติ" };
  }
  setYearKey(k, r.to, null);
  log("school", player, player, { promote: `${yearText(r.from)} → ${yearText(r.to)}` });
  refreshPages();
  return { ok: true, msg: r.to >= GRADUATED ? "🎓 ยินดีด้วย คุณเรียนจบแล้ว" : `🎓 เลื่อนเป็น ${yearText(r.to)} แล้ว (บัตรนักเรียนเปลี่ยนตาม)` };
}
/** ชิ้นที่ผู้เล่นเลือก (เฉพาะที่เปิดขาย) · kind = style / handle */
function pickPart(kind, key, code) {
  const list = kind === "style" ? cfg.wandStyles : kind === "handle" ? cfg.wandHandles : [];
  const x = list.find((k) => k.on && k.key === String(key || "")), c = x && x.colors.find((k) => k.code === String(code || ""));
  return c ? { slot: kind === "style" ? "t" : "h", row: c.code.toUpperCase(), price: x.price } : null;
}
const atShop = (player) => {
  if (openAt.get(player.id) !== "shop") return false;
  const a = shopRes(), id = shopAt.get(player.id);
  if (!a || !id || !wandShops().some((x) => x.id === id)) return false;
  try { return !!a.inRange(player, id); } catch { return false; }
};
/** ซื้อทรงหรือด้าม 1 ชิ้น · d = { kind, key, code, price } · dry = เช็กอย่างเดียว ยังไม่ซื้อ */
function buyPart(player, d, dry) {
  if (!atShop(player)) return { ok: false, msg: "ต้องอยู่ที่ร้านไม้กายสิทธิ์" };
  const s = stu(player, true);
  if (!s) return { ok: false, msg: "ตัวละครยังโหลดไม่เสร็จ" };
  if (!s.wand) return { ok: false, msg: isMuggle(player) ? MUGGLE_MSG : "ต้องมีไม้กายสิทธิ์ก่อน ทำแบบทดสอบที่ร้านก่อน" };
  const p = pickPart(d.kind, d.key, d.code), cur = cfg.wandRule.cur;
  if (!p) return { ok: false, msg: "แบบนี้ไม่มีขายแล้ว เลือกใหม่อีกครั้ง" };
  if (Number(d.price) !== p.price) return { ok: false, msg: `ราคาเพิ่งเปลี่ยนเป็น ${p.price} ${curName(cur)} ลองกดซื้ออีกครั้ง` };
  if (hasSkin(player, p.row)) return { ok: false, msg: "มีชิ้นนี้ในกระเป๋าอยู่แล้ว" };
  if (dry) return { ok: true, row: composeRow(s, { [p.slot]: p.row }) };
  const g = giveSkin(player, p.row, () => pay(player, p.price, cur));
  if (!g.ok) return g;
  log("school", player, player, { buySkin: rowName(p.row), price: `${p.price} ${curName(cur)}` });
  return { ok: true, msg: `🪄 ได้ ${rowName(p.row)} แล้ว เปิดกระเป๋าแล้วคลิกขวาเพื่อใส่` };
}
/** กดซื้อ: แบบที่ยังไม่เคยรู้ว่าเกมรับไหม ลองใส่ให้ก่อน เกมไม่รู้จัก = ไม่ตัดเงิน */
function orderPart(player, d) {
  const chk = buyPart(player, d, true);
  if (!chk.ok || goodRows.has(chk.row)) return reply(player, chk.ok ? buyPart(player, d) : chk);
  if (wearOf(player).busy) return reply(player, { ok: false, msg: "กำลังเปลี่ยนไม้อยู่ รอสักครู่" });
  startTrial(player, chk.row, 60000, (r) => {
    stopTrial(player);
    reply(player, r.ok ? buyPart(player, d) : { ok: false, msg: `ยังไม่ได้ตัดเงิน: ${r.msg}${/ไม่รู้จัก/.test(r.msg) ? " (แจ้งแอดมิน)" : ""}` });
  });
}
/** ใส่ไอเทมสกินเข้ากระเป๋า (charge = จ่ายเงินหลังเช็กว่ากระเป๋ารับได้) */
function giveSkin(player, row, charge) {
  const b = bag();
  if (!b || typeof b.give !== "function" || typeof b.canAdd !== "function") return { ok: false, msg: "ร้านปิดอยู่ (ไม่พบ Portkey_Bag)" };
  if (!ensureSkinItem(row)) return { ok: false, msg: "สร้างไอเทมสกินไม่ได้" };
  if (hasSkin(player, row)) return { ok: false, msg: `มี ${rowName(row)} ในกระเป๋าอยู่แล้ว` };
  const can1 = b.canAdd(player, skinItem(row), 1);
  if (!can1.ok) return { ok: false, msg: can1.msg || "กระเป๋าเต็ม" };
  if (charge) { const paid = charge(); if (!paid.ok) return paid; }
  const r = b.give(player, skinItem(row), 1);
  return r && r.ok ? { ok: true } : { ok: false, msg: (r && r.msg) || "ใส่กระเป๋าไม่ได้" };
}
/** เลิกลองถือโดยไม่ต้องคืนไม้เก่า (กำลังจะเปลี่ยนเป็นไม้ที่ได้รับอยู่แล้ว) */
function endTrial(player) { const w = wear.get(player.id); if (!w) return; if (w.trialTimer) clearTimeout(w.trialTimer); w.trialTimer = null; w.trial = ""; }
/** ปุ่ม "ลองถือ" ที่ร้าน (คืนไม้เดิมตอนกลับหน้าร้านหรือปิดร้าน) */
function tryWand(player, d) {
  const no = (msg) => send(player, "pkschool:tried", { ok: false, msg });
  if (!atShop(player)) return no("ต้องอยู่ที่ร้านไม้กายสิทธิ์");
  const s = stu(player, false);
  if (!s || !s.wand) return no("ต้องมีไม้กายสิทธิ์ก่อน");
  // เลือกแค่ทรงหรือแค่ด้าม = อีกฝั่งใช้ชิ้นที่ใส่อยู่
  const t = d.style ? pickPart("style", d.style, d.styleColor) : null, h = d.handle ? pickPart("handle", d.handle, d.handleColor) : null;
  if ((!t && !h) || (d.style && !t) || (d.handle && !h)) return no("แบบนี้ไม่มีขายแล้ว");
  if (wearOf(player).busy) return no("กำลังเปลี่ยนไม้อยู่ รอสักครู่");
  startTrial(player, composeRow(s, { t: t && t.row, h: h && h.row }), 600000, (r) => { if (openAt.get(player.id) === "shop") send(player, "pkschool:tried", { ok: r.ok, msg: r.msg }); });
}
function leavePanel(player) { openAt.delete(player.id); shopAt.delete(player.id); skinsView.delete(player.id); quizSess.delete(player.id); stopTrial(player); }
function reply(player, r) { toast(player, r.msg, r.ok); refreshPanel(player); }
onClient("pkschool:use", (p, d) => openPanel(p, String(d.id || "")));
onClient("pkschool:enroll", (p, d) => reply(p, enroll(p, d.subject)));
onClient("pkschool:promote", (p) => reply(p, promote(p)));
onClient("pkschool:buy", orderPart);
onClient("pkschool:try", tryWand);
onClient("pkschool:untry", (p) => stopTrial(p));
onClient("pkschool:close", (p) => leavePanel(p));
// v1.3.0 ไม้เลือกเจ้าของ
onClient("pkschool:quizStart", (p) => { const r = quizStart(p); if (r.ok) send(p, "pkschool:quiz", { questions: r.questions }); else reply(p, r); });
onClient("pkschool:quizDone", (p, d) => { const r = quizDone(p, d.answers); if (!r.ok) toast(p, r.msg, false); refreshPanel(p); });
onClient("pkschool:quizQuit", (p) => { quizSess.delete(p.id); });
onClient("pkschool:claim", (p) => {
  const r = claimWand(p);
  if (!r.ok) return reply(p, r);
  openAt.delete(p.id); skinsView.delete(p.id);
  send(p, "pkschool:done", { msg: r.msg });
});
onClient("pkschool:skins", (p) => { if (openAt.get(p.id) !== "shop" || !wandOf(p)) return; skinsView.add(p.id); sendShop(p); });
// รหัสไม้ที่เกมของผู้เล่นรู้จัก (ไว้ให้แอดมินเทียบชื่อ)
let gameIds = [];
onClient("pkschool:wandids", (p, d) => {
  if (!can(p, "wand")) return;
  gameIds = [...new Set((Array.isArray(d.ids) ? d.ids : []).map(String).filter((x) => /^[\w.-]{1,80}$/.test(x)))].slice(0, 1500).sort();
  say(p, gameIds.length ? `🔎 เกมส่งรหัสไม้มา ${gameIds.length} ตัว เช่น ${gameIds.slice(0, 8).join(", ")} · ดูทั้งหมดที่เมนู Home › ร้านไม้กายสิทธิ์ › รหัสในเกม` : `🔎 เกมไม่ได้ส่งรหัสไม้มา (${cleanName(d.why) || "รายการว่าง"})`);
  refreshPages();
});
// /wandprobe: รหัสไม้ของเกมเดิม = H000_M00 (ด้าม) หรือ T000_M00 (ทรง) หรือ T000_M00_H000_M00 · แบบอื่น = น่าจะมาจากม็อด
const BASE_WAND = /^(?:[HT]\d{3}_M\d{2})(?:_[HT]\d{3}_M\d{2})?$/;
let probeCats = [];
function probeLines(d) {
  const cats = (Array.isArray(d.cats) ? d.cats : []).filter((c) => c && typeof c === "object").slice(0, 80).map((c) => ({
    name: cleanName(c.name).slice(0, 40) || "?",
    ids: [...new Set((Array.isArray(c.ids) ? c.ids : []).map(String).filter((x) => /^[\w.-]{1,80}$/.test(x)))].slice(0, 1500),
  })).filter((c) => c.ids.length);
  probeCats = cats;
  const wandCats = cats.filter((c) => /wand/i.test(c.name));
  const fresh = [...new Set(wandCats.flatMap((c) => c.ids).filter((x) => !BASE_WAND.test(x)))].sort();
  const methods = (Array.isArray(d.methods) ? d.methods : []).map(String).filter((x) => /^\w{1,40}$/.test(x)).slice(0, 40);
  const lines = [`🔬 สมุดภาคสนามของเกม: เจอ ${cats.length} หมวด${d.why ? ` (${cleanName(d.why)})` : ""}${methods.length ? ` · คำสั่งที่มี: ${methods.join(", ")}` : ""}`];
  if (cats.length) lines.push(cats.map((c) => `${c.name} ${c.ids.length}`).join(" · "));
  lines.push(fresh.length
    ? `🆕 เจอรหัสไม้ที่ไม่ใช่ของเกมเดิม ${fresh.length} ตัว เช่น ${fresh.slice(0, 6).join(", ")} · ดูทั้งหมดที่เมนู Home › ร้านไม้กายสิทธิ์ › รหัสในเกม · ลองถือด้วย /trywand รหัส`
    : "ไม่เจอรหัสไม้ใหม่จากม็อด (มีแต่รหัสของเกมเดิม)");
  return { lines, fresh };
}
onClient("pkschool:probe", (p, d) => {
  if (!can(p, "wand")) return;
  const r = probeLines(d);
  for (const l of r.lines) say(p, l);
  const all = probeCats.filter((c) => /wand/i.test(c.name)).flatMap((c) => c.ids);
  if (all.length) gameIds = [...new Set([...gameIds, ...all])].slice(0, 3000).sort();
  refreshPages();
});

// ---------------------------------------------------------------------
// กระเป๋า: ไม้กายสิทธิ์เป็นของเฉพาะตัว (ให้/ทิ้งไม่ได้)
// ---------------------------------------------------------------------
const virtualProvider = {
  list(player) {
    const w = wandOf(player);
    if (!w) return [];
    const look = slotLook();
    return [{ key: WAND_KEY, label: "ไม้กายสิทธิ์", icon: look.icon, image: w.image || look.image, desc: `${wandText(w)} · ของเฉพาะตัว ให้คนอื่นหรือทิ้งไม่ได้`.slice(0, 200), category: "",
      cmds: [{ key: "info", name: "🔍 ดูไม้" }, ...(wornRows(stu(player, false)).length ? [{ key: "bare", name: "🪄 ถอดสกินทั้งหมด" }] : [])] }];
  },
  run(player, key, cmd) {
    if (key !== WAND_KEY) return false;
    if (cmd === "bare") { dropSkin(player, "ถอดสกินทั้งหมดแล้ว ไม้กลับเป็นแบบเดิม"); return true; }
    const w = wandOf(player), skin = w ? wornRows(stu(player, false)).map(rowName).join(" + ") : "";
    if (w) say(player, `🪄 ไม้ของคุณ: ${wandText(w)}${skin ? ` · สกิน ${skin}` : ""}`);
    return true;
  },
};
let bagOk = false, bagHooked = null;
function registerWithBag() {
  const b = bag();
  bagOk = false;
  if (!b || typeof b.registerVirtualItems !== "function") return false;
  try { if (typeof b.unregisterVirtualItems === "function") b.unregisterVirtualItems(VID); } catch { /* ไม่เป็นไร */ }
  try { bagOk = !!b.registerVirtualItems(VID, virtualProvider); } catch { bagOk = false; }
  try {
    if (typeof b.registerItemMenu === "function") b.registerItemMenu(SKIN_MENU, skinMenu);
    if (bagHooked !== b && typeof b.onChange === "function") { b.onChange(bagChanged); bagHooked = b; }
    relabelSkins();
    ensureLookItem();
  } catch (e) { console.warn(`[${RES}] wand skin items: ${e.message}`); }
  return bagOk;
}

// ---------------------------------------------------------------------
// หอพัก: v1.3.0 คัดบ้านก่อนแล้วค่อยซื้อไม้ (เลิกบังคับ "ต้องมีไม้ก่อนคัดสรร")
// ---------------------------------------------------------------------
let dormOk = false;
function hookDorm() {
  const d = dorm();
  dormOk = !!d;
  try { if (d && typeof d.removeGate === "function") d.removeGate(RES); } catch { /* ไม่เป็นไร */ }
  return dormOk;
}

// ---------------------------------------------------------------------
// สมุดเวทมนตร์ + api ให้ resource อื่น
// ---------------------------------------------------------------------
const api = {
  version: VERSION,
  /** รายชื่อวิชาทั้งหมดในหลักสูตร */
  subjects() { return cfg.subjects.slice(); },
  /** วิชาที่ตัวละครนี้ลงทะเบียนแล้ว (ทุกชั้นปี) */
  subjectsOf(player) { return allEnrolled(stu(player, false)); },
  /** วิชาที่ลงในชั้นปีนั้น */
  enrolledOf(player, year) { return enrolledIn(stu(player, false), Number(year) || yearOf(player)).slice(); },
  /** ชั้นปี 1-7 (8 = จบแล้ว) */
  yearOf(player) { return yearOf(player); },
  /** v1.5.0 แอดมินแก้ชั้นปีเองในบัตรนักเรียน: ยกเลิกคำขอเลื่อนชั้นที่ค้างของคนเหล่านี้ · คืนจำนวนที่ยกเลิก */
  cancelPending(keys) {
    let n = 0;
    for (const k of Array.isArray(keys) ? keys : []) if (Object.prototype.hasOwnProperty.call(pending, String(k))) { delete pending[String(k)]; n++; }
    if (n) { save("pending"); refreshPages(); }
    return n;
  },
  /** ข้อความไม้กายสิทธิ์ หรือ "" */
  wandOf(player) { return wandText(wandOf(player)); },
  hasWand(player) { return !!wandOf(player); },
  /** ร่ายเวทได้ไหม: "" = ได้ · ข้อความ = เหตุผลที่ไม่ได้ */
  castBlocked(player) { return castGate(player); },
  /** v1.4.0 Portkey_Shop เรียกตอนกด E ที่ร้านระบบ "ร้านไม้กายสิทธิ์" · "" = เปิดแล้ว */
  openWandShop(player, shopId) { return openWandShop(player, String(shopId || "")); },
  isOpen(player) { return isOpen(yearOf(player)); },
};
try { Exports.register("api", api); } catch (e) { console.warn(`[${RES}] register api failed: ${e && e.message}`); }
let bookOk = false;
function hookBook() {
  const b = book();
  bookOk = false;
  if (!b || typeof b.setSource !== "function") return false;
  try { b.setSource("school", { subjects: api.subjects, subjectsOf: api.subjectsOf, yearOf: api.yearOf, wandOf: api.wandOf }); bookOk = true; } catch { bookOk = false; }
  return bookOk;
}

// ---------------------------------------------------------------------
// เมนู Home (sixski-admin)
// ---------------------------------------------------------------------
const PERMS = [["school", "ลงทะเบียนเรียน: จุดลงทะเบียน / หลักสูตร / ช่วงเปิดลง / อนุมัติเลื่อนชั้น"], ["wand", "ร้านไม้กายสิทธิ์: จุดร้าน / ทรงไม้ ด้าม ราคา / แจกสกิน / กติกา / คำถาม / ล้างผล"]];
const err = (e) => ({ error: e });
const newId = (p) => p + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
function npcList() {
  try { if (typeof Character.isAllowed === "function") return NPC_CANDIDATES.filter(([id]) => { try { return Character.isAllowed(id); } catch { return false; } }); } catch { /* ใช้ทั้งหมด */ }
  return NPC_CANDIDATES;
}
// v1.11.0 คนที่เปิดดูจากหน้าผู้เล่น (sixski-admin 1.35.0+) · w = { sid, acc, key }
function whoOf(opts) {
  const w = opts && opts.who; if (!w) return null;
  if (w.gone) return { gone: true };
  const k = String(w.key || ""), pl = k ? playerByKey(k) : null; if (pl) stu(pl, true);
  return { key: students[k] ? k : "", s: students[k] || {}, pl };
}
function regWho(opts) {
  const o = whoOf(opts); if (!o || o.gone) return o;
  return o.key ? { key: o.key, year: yearOfKey(o.key), enrolled: o.s.enrolled || {} } : { key: "" };
}
function wandWho(opts) {
  const o = whoOf(opts); if (!o || o.gone) return o;
  const s = o.s, r = s.wand || s.wandResult;
  return { key: o.key, online: !!o.pl, wand: r ? wandText(r) : "", got: !!s.wand, look: s.wand ? rowName(composeRow(s)) : "", skin: !!s.wand && wornRows(s).length > 0 };
}
function regState(player, opts) {
  if (!can(player, "school")) return null;
  return { version: VERSION, maxYear: MAX_YEAR, points: cfg.points, subjects: cfg.subjects, curriculum: cfg.curriculum, open: cfg.open,
    rounds: cfg.rounds.map((r) => ({ ...r, active: activeRounds().some((x) => x.id === r.id) })), openNow: activeRounds().length > 0 || cfg.open,
    promote: cfg.promote, pending: Object.entries(pending).map(([k, v]) => ({ key: k, ...v, sub: subOf(k) })), who: regWho(opts), npcs: npcList(),
    links: { book: !!book() && typeof (book() || {}).finishedOf === "function", studenid: !!sid() } };
}
function wandState(player, opts) {
  if (!can(player, "wand")) return null;
  const b = bag();
  let items = [];
  try { items = b && typeof b.items === "function" ? b.items().filter((x) => x && !String(x.id).startsWith(SKIN_PREFIX)).map((x) => ({ id: x.id, label: x.label || x.id })).slice(0, 600) : []; } catch { items = []; }
  return { version: VERSION, shops: wandShops().map((x) => x.name), shopOk: !!shopRes(), styles: cfg.wandStyles, handles: cfg.wandHandles, rule: cfg.wandRule, quiz: cfg.wandQuiz, traits: TRAITS, items, price: quizPriceText(),
    npcs: npcList(), ids: gameIds, links: { bag: bagOk, dorm: dormOk, skills: skillsOk },
    who: wandWho(opts),
    sName: curName("s"), gName: curName("g") };
}
function cleanYears(a) { return [...new Set((Array.isArray(a) ? a : []).map(Number).filter((y) => y >= 1 && y <= MAX_YEAR))].sort(); }
function placeAt(spot, actor) {
  const at = posOf(actor);
  if (!at) return false;
  Object.assign(spot, { x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z), yaw: Math.round(at.yaw || 0), areaId: at.areaId || "", set: true });
  return true;
}
function changed() { save("config"); broadcastSpots(); refreshPages(); }

const REG_ACT = {
  addPoint(actor, p) {
    const pt = { id: newId("p"), name: cleanName(p.name) || `จุดลงทะเบียน ${cfg.points.length + 1}`, kind: "desk", npc: "AlbieWeekes", subjects: "all", promote: true, on: true, set: false, x: 0, y: 0, z: 0, yaw: 0, areaId: "" };
    placeAt(pt, actor);
    cfg.points.push(pt); spawn(pt.id, pt); changed();
    log("school", actor, null, { addPoint: pt.name });
    return pt.set ? `📍 เพิ่ม "${pt.name}" ตรงที่คุณยืนแล้ว` : `📍 เพิ่ม "${pt.name}" แล้ว (ยังไม่มีตำแหน่ง กด "ใช้จุดที่ฉันยืน")`;
  },
  pointHere(actor, p) {
    const pt = cfg.points.find((x) => x.id === p.id);
    if (!pt) return err("ไม่พบจุดนี้");
    if (!placeAt(pt, actor)) return err("หาตำแหน่งของคุณไม่เจอ");
    spawn(pt.id, pt); changed();
    log("school", actor, null, { pointHere: pt.name });
    return `📍 ย้าย "${pt.name}" มาตรงที่คุณยืนแล้ว`;
  },
  savePoint(actor, p) {
    const pt = cfg.points.find((x) => x.id === p.id);
    if (!pt) return err("ไม่พบจุดนี้");
    if (p.name !== undefined) pt.name = cleanName(p.name) || pt.name;
    if (p.kind !== undefined) pt.kind = p.kind === "npc" ? "npc" : "desk";
    if (p.npc !== undefined) pt.npc = String(p.npc || "").slice(0, 60);
    if (p.subjects !== undefined) pt.subjects = p.subjects === "all" ? "all" : (Array.isArray(p.subjects) ? p.subjects.map(cleanName).filter((n) => cfg.subjects.includes(n)) : "all");
    if (p.promote !== undefined) pt.promote = !!p.promote;
    if (p.on !== undefined) pt.on = !!p.on;
    spawn(pt.id, pt); changed();
    log("school", actor, null, { savePoint: pt.name });
    return `💾 บันทึก "${pt.name}" แล้ว`;
  },
  delPoint(actor, p) {
    const i = cfg.points.findIndex((x) => x.id === p.id);
    if (i < 0) return err("ไม่พบจุดนี้");
    const [pt] = cfg.points.splice(i, 1);
    despawn(pt.id); changed();
    log("school", actor, null, { delPoint: pt.name });
    return `🗑 ลบ "${pt.name}" แล้ว`;
  },
  addSubject(actor, p) {
    const n = cleanName(p.name);
    if (!n) return err("ใส่ชื่อวิชาก่อน");
    if (cfg.subjects.includes(n)) return err("มีวิชานี้แล้ว");
    cfg.subjects.push(n); changed();
    log("school", actor, null, { addSubject: n });
    return `📚 เพิ่มวิชา ${n} แล้ว (ติ๊กในหลักสูตรว่าปีไหนลงได้)`;
  },
  renameSubject(actor, p) {
    const from = cleanName(p.from), to = cleanName(p.to);
    const i = cfg.subjects.indexOf(from);
    if (i < 0) return err("ไม่พบวิชานี้");
    if (!to || cfg.subjects.includes(to)) return err("ชื่อใหม่ว่างหรือซ้ำ");
    cfg.subjects[i] = to;
    for (const y of Object.keys(cfg.curriculum)) cfg.curriculum[y] = cfg.curriculum[y].map((n) => (n === from ? to : n));
    for (const pt of cfg.points) if (Array.isArray(pt.subjects)) pt.subjects = pt.subjects.map((n) => (n === from ? to : n));
    for (const s of Object.values(students)) for (const y of Object.keys(s.enrolled || {})) s.enrolled[y] = s.enrolled[y].map((n) => (n === from ? to : n));
    save("students"); changed();
    log("school", actor, null, { renameSubject: `${from} → ${to}` });
    return `✏️ เปลี่ยนชื่อ ${from} เป็น ${to} แล้ว (คนที่ลงไว้เปลี่ยนตาม)`;
  },
  delSubject(actor, p) {
    const n = cleanName(p.name);
    if (!cfg.subjects.includes(n)) return err("ไม่พบวิชานี้");
    cfg.subjects = cfg.subjects.filter((x) => x !== n);
    for (const y of Object.keys(cfg.curriculum)) cfg.curriculum[y] = cfg.curriculum[y].filter((x) => x !== n);
    for (const pt of cfg.points) if (Array.isArray(pt.subjects)) pt.subjects = pt.subjects.filter((x) => x !== n);
    changed();
    log("school", actor, null, { delSubject: n });
    return `🗑 เอาวิชา ${n} ออกจากหลักสูตรแล้ว (คนที่ลงไว้แล้วยังเห็นในสมุด)`;
  },
  setCurriculum(actor, p) {
    const y = clampInt(p.year, 1, MAX_YEAR, 0);
    if (!y) return err("ชั้นปีไม่ถูกต้อง");
    cfg.curriculum[y] = cfg.subjects.filter((n) => (Array.isArray(p.subjects) ? p.subjects : []).includes(n));
    changed();
    log("school", actor, null, { curriculum: `${yearText(y)}: ${cfg.curriculum[y].join(", ")}` });
    return `💾 บันทึกหลักสูตร ${yearText(y)} แล้ว (${cfg.curriculum[y].length} วิชา)`;
  },
  setOpen(actor, p) {
    const was = isOpen(undefined);
    cfg.open = !!p.on; changed();
    if (cfg.open && !was) sayAll("📚 เปิดลงทะเบียนเรียนแล้ว ไปลงทะเบียนที่จุดลงทะเบียนได้เลย");
    log("school", actor, null, { open: cfg.open });
    return cfg.open ? "เปิดลงทะเบียนแล้ว" : "ปิดลงทะเบียนแล้ว (ยกเว้นรอบที่ตั้งเวลาไว้)";
  },
  addRound(actor, p) {
    const a = parseTime(p.start), b = parseTime(p.end);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return err("ใส่วันเวลาเปิดและปิดให้ครบ");
    if (b <= a) return err("เวลาปิดต้องหลังเวลาเปิด");
    const r = { id: newId("r"), name: cleanName(p.name) || `รอบ ${cfg.rounds.length + 1}`, start: String(p.start).slice(0, 16), end: String(p.end).slice(0, 16), years: cleanYears(p.years) };
    cfg.rounds.push(r); changed();
    log("school", actor, null, { addRound: `${r.name} ${r.start} - ${r.end}` });
    return `🗓 เพิ่มรอบ "${r.name}" แล้ว`;
  },
  delRound(actor, p) {
    const i = cfg.rounds.findIndex((x) => x.id === p.id);
    if (i < 0) return err("ไม่พบรอบนี้");
    const [r] = cfg.rounds.splice(i, 1); changed();
    log("school", actor, null, { delRound: r.name });
    return `🗑 ลบรอบ "${r.name}" แล้ว`;
  },
  savePromote(actor, p) {
    cfg.promote = { needAll: !!p.needAll, minSubjects: clampInt(p.minSubjects, 0, 20, 1), needApprove: !!p.needApprove, onlyOpen: !!p.onlyOpen };
    changed();
    log("school", actor, null, { promoteRule: JSON.stringify(cfg.promote) });
    return "💾 บันทึกเงื่อนไขเลื่อนชั้นแล้ว";
  },
  approve(actor, p) {
    const k = String(p.key || ""), r = pending[k];
    if (!r) return err("ไม่พบคำขอนี้");
    delete pending[k]; save("pending");
    const ok = !!p.ok;
    // v1.5.0 ปีถูกแก้ไปแล้วหลังส่งคำขอ = คำขอเก่าใช้ไม่ได้
    if (ok && yearOfKey(k) !== Number(r.from)) { refreshPages(); return err(`${r.name} ไม่ได้อยู่ ${yearText(r.from)} แล้ว (ตอนนี้ ${yearText(yearOfKey(k))}) คำขอนี้ถูกยกเลิก`); }
    if (ok) setYearKey(k, r.to, actor);
    const pl = playerByKey(k);
    if (pl) toast(pl, ok ? `🎓 แอดมินอนุมัติแล้ว คุณเป็น ${yearText(r.to)}` : "คำขอเลื่อนชั้นไม่ผ่าน ติดต่อแอดมินหรืออาจารย์", ok);
    log("school", actor, pl, { promote: `${r.name} ${yearText(r.from)} → ${yearText(r.to)} ${ok ? "อนุมัติ" : "ไม่อนุมัติ"}` });
    refreshPages();
    return ok ? `🎓 ${r.name} เป็น ${yearText(r.to)} แล้ว` : `ไม่อนุมัติ ${r.name}`;
  },
  // แอดมินแก้กรณีลงผิด (ผู้เล่นถอนเองไม่ได้)
  unenroll(actor, p) {
    const s = students[String(p.key || "")];
    const y = clampInt(p.year, 1, MAX_YEAR, 0), n = cleanName(p.subject);
    if (!s || !y || !enrolledIn(s, y).includes(n)) return err("ไม่พบวิชานี้ของนักเรียนคนนี้");
    s.enrolled[y] = s.enrolled[y].filter((x) => x !== n); save("students");
    log("school", actor, null, { unenroll: `${s.name}: ${n} (${yearText(y)})` });
    refreshPages();
    return `เอาวิชา ${n} ออกจาก ${s.name} แล้ว`;
  },
};
const WAND_ACT = {
  /** บันทึกทรงไม้หรือด้าม 1 แบบ (kind = styles / handles) */
  savePart(actor, p) {
    const list = p.kind === "handles" ? cfg.wandHandles : cfg.wandStyles;
    const colors = Array.isArray(p.colors) ? p.colors : [];
    if (!colors.length) return err("ต้องมีอย่างน้อย 1 สี");
    const bad = colors.find((c) => !c || !okCode(c.code));
    if (bad) return err(`รหัส "${cleanName(bad && bad.code)}" ใช้ไม่ได้ (ตัวอังกฤษ เลข และ _ ไม่เกิน 15 ตัว)`);
    const old = list.find((x) => x.key === p.key);
    const [x] = cleanParts([{ key: old ? old.key : newId("x").toLowerCase(), name: p.name, price: p.price, on: p.on, colors }], []);
    if (old) Object.assign(old, x); else list.push(x);
    changed(); relabelSkins();
    log("school", actor, null, { savePart: `${x.name} ${x.price} ${curName(cfg.wandRule.cur)}` });
    return `💾 บันทึก ${x.name} แล้ว`;
  },
  delPart(actor, p) {
    const list = p.kind === "handles" ? cfg.wandHandles : cfg.wandStyles;
    const i = list.findIndex((x) => x.key === p.key);
    if (i < 0) return err("ไม่พบแบบนี้");
    if (list.length === 1) return err("ต้องเหลืออย่างน้อย 1 แบบ");
    const [x] = list.splice(i, 1); changed();
    log("school", actor, null, { delPart: x.name });
    return `🗑 เอา ${x.name} ออกจากร้านแล้ว (คนที่ซื้อไปแล้วยังใช้ได้)`;
  },
  tryRow(actor, p) {
    const raw = String(p.row || "").trim(), row = gameIds.includes(raw) ? raw : raw.toUpperCase();   // รหัสจากม็อดอาจมีตัวเล็ก ใช้ตามที่เกมส่งมา
    if (!okRow(row)) return err("รหัสไม้ไม่ถูกต้อง");
    startTrial(actor, row, 60000, (r) => { say(actor, r.ok ? `🪄 ลองถือ ${rowName(row)} (${row}) 60 วินาที` : `🪄 ลองถือ ${row} ไม่ได้: ${r.msg}`); });
    return `🪄 กำลังลองถือ ${row} (ผลขึ้นในแชท)`;
  },
  askIds(actor) { send(actor, "pkschool:askids", {}); return "🔎 กำลังถามรหัสไม้จากเกมของคุณ (ผลขึ้นในแชท)"; },
  giveSkin(actor, p) {
    // sid = เลข ID ในเมนูแอดมิน (หน้า แจกของ) · key = ตัวละคร
    const a = p.sid != null && p.sid !== "" ? admin() : null;
    const pl = a && typeof a.findPlayer === "function" ? a.findPlayer(p.sid) : playerByKey(String(p.key || ""));
    if (!pl) return err("ผู้เล่นไม่ได้อยู่ในเกม");
    // v1.8.0 ให้เป็นทรง 1 ชิ้น + ด้าม 1 ชิ้น (ส่งมาอย่างเดียวก็ได้) · ชิ้นที่มีแล้วข้าม
    const parts = [findPart(cfg.wandStyles, p.style), findPart(cfg.wandHandles, p.handle)].filter(Boolean);
    if (!parts.length) return err("เลือกทรงหรือด้ามก่อน");
    const got = [], no = [];
    for (const x of parts) { const row = x.color.code.toUpperCase(), r = giveSkin(pl, row); if (r.ok) got.push(rowName(row)); else no.push(r.msg); }
    if (!got.length) return err(no.join(" · "));
    const text = got.join(" + ");
    toast(pl, `🎁 ได้รับ ${text} (คลิกขวาในกระเป๋าเพื่อใส่)`);
    log("school", actor, pl, { giveSkin: text });
    return `🎁 ให้ ${text} กับ ${nameOf(pl)} แล้ว${no.length ? ` · ${no.join(" · ")}` : ""}`;
  },
  /** v1.8.0 ตั้งราคาที่แนะนำให้ทรงและด้ามตั้งต้นครบในครั้งเดียว (แบบที่แอดมินเพิ่มเองไม่แตะ) */
  suggestPrices(actor) {
    if (cfg.wandRule.cur !== "s") return err(`ราคาที่แนะนำคิดเป็น${curName("s")} ไปที่แท็บ ⚙️ กติกา เปลี่ยนสกุลเงินเป็น${curName("s")}ก่อน`);
    let n = 0;
    for (const [list, map] of [[cfg.wandStyles, STYLE_PRICE], [cfg.wandHandles, HANDLE_PRICE]]) for (const x of list) if (Object.hasOwn(map, x.key)) { x.price = map[x.key]; n++; }
    changed();
    log("school", actor, null, { savePart: `ใช้ราคาที่แนะนำ ${n} แบบ` });
    return `💾 ใช้ราคาที่แนะนำ ${n} แบบแล้ว`;
  },
  saveRule(actor, p) {
    if (p.payBy === "item" && p.item && !/^[a-z0-9_]{1,40}$/.test(String(p.item))) return err("เลือกไอเท็มใหม่อีกครั้ง");
    cfg.wandRule = cleanRule({ ...cfg.wandRule, ...p });
    if (p.draw !== undefined) cfg.wandQuiz.draw = clampInt(p.draw, 1, 20, cfg.wandQuiz.draw);
    changed(); refreshCastAll();
    log("school", actor, null, { wandRule: JSON.stringify(cfg.wandRule), draw: cfg.wandQuiz.draw });
    return `💾 บันทึกกติกาแล้ว (ไม้ราคา ${quizPriceText()})`;
  },
  /** คลังคำถาม: บันทึก 1 ข้อ (id ว่าง = ข้อใหม่) */
  saveQuestion(actor, p) {
    const opts = (Array.isArray(p.opts) ? p.opts : []).filter((o) => o && cleanText(o.t));
    if (!cleanText(p.q)) return err("ใส่คำถามก่อน");
    if (opts.length < 2) return err("ต้องมีตัวเลือกอย่างน้อย 2 ข้อ");
    const bad = opts.find((o) => !TRAITS[o.k]);
    if (bad) return err(`เลือกนิสัยให้ตัวเลือก "${cleanText(bad.t)}"`);
    const list = cfg.wandQuiz.questions, old = list.find((x) => x.id === p.id);
    const q = { id: old ? old.id : newId("q").toLowerCase(), q: cleanText(p.q), opts: opts.slice(0, 6).map((o) => ({ t: cleanText(o.t), k: String(o.k) })) };
    if (old) Object.assign(old, q); else list.push(q);
    cfg.wandQuiz = cleanQuiz(cfg.wandQuiz); changed();
    log("school", actor, null, { wandQuestion: q.q });
    return `💾 บันทึกคำถามแล้ว (คลังมี ${cfg.wandQuiz.questions.length} ข้อ)`;
  },
  delQuestion(actor, p) {
    const list = cfg.wandQuiz.questions, i = list.findIndex((x) => x.id === p.id);
    if (i < 0) return err("ไม่พบคำถามนี้");
    if (list.length <= 1) return err("ต้องเหลืออย่างน้อย 1 ข้อ");
    const [q] = list.splice(i, 1); changed();
    log("school", actor, null, { delWandQuestion: q.q });
    return `🗑 ลบคำถามแล้ว (เหลือ ${list.length} ข้อ)`;
  },
  resetQuestions(actor) {
    cfg.wandQuiz = cleanQuiz({ draw: cfg.wandQuiz.draw }); changed();
    log("school", actor, null, { resetWandQuestions: cfg.wandQuiz.questions.length });
    return `↩️ ใช้คลังคำถามตั้งต้น ${cfg.wandQuiz.questions.length} ข้อแล้ว`;
  },
  /** ล้างผล: ผลแบบทดสอบ + เอาไม้คืน (สกินในกระเป๋ายังอยู่ ไม่คืนเงินอัตโนมัติ) */
  takeWand(actor, p) {
    const s = students[String(p.key || "")];
    if (!s || (!s.wand && !s.wandResult)) return err("คนนี้ไม่มีไม้หรือผลแบบทดสอบ");
    const t = wandText(s.wand || s.wandResult), had = !!s.wand;
    s.wand = null; clearSkins(s); delete s.wandResult; save("students");
    const pl = playerByKey(String(p.key));
    if (pl) { quizSess.delete(pl.id); try { const b = bag(); if (b) b.refreshBag(pl); } catch { /* ไม่เป็นไร */ } refreshCast(pl); toast(pl, "แอดมินล้างผลไม้กายสิทธิ์ของคุณแล้ว ไปให้ไม้เลือกใหม่ที่ร้านได้", false); }
    log("school", actor, pl, { resetWand: `${s.name}: ${t}${had ? "" : " (ยังไม่รับไม้)"}` });
    refreshPages();
    return `ล้างผลของ ${s.name} แล้ว${had ? " (เอาไม้คืนแล้ว สกินในกระเป๋ายังอยู่)" : ""}`;
  },
};

let adminOk = false;
function registerWithAdmin() {
  const a = admin();
  adminOk = false;
  if (!a) return false;
  try {
    a.registerPerms(RES, PERMS, "โรงเรียน");
    const mk = (id, name, perm, state, acts, script) => a.registerPage({
      id, name, resource: RES, script: `/${RES}/ui/${script}?v=${VERSION}`, style: `/${RES}/ui/admin-page.css?v=${VERSION}`,
      show: (p) => can(p, perm), state,
      act(p, type, data) {
        const fn = Object.prototype.hasOwnProperty.call(acts, type) ? acts[type] : null;
        if (!fn) return null;
        if (!can(p, perm)) return err("คุณไม่มีสิทธิ์ทำสิ่งนี้");
        return fn(p, data || {});
      },
    });
    adminOk = !!mk(PAGE_REG, "ลงทะเบียนเรียน", "school", regState, REG_ACT, "admin-school.js") && !!mk(PAGE_WAND, "ร้านไม้กายสิทธิ์", "wand", wandState, WAND_ACT, "admin-wand.js");
  } catch (e) { adminOk = false; console.warn(`[${RES}] register admin page failed: ${e && e.message}`); }
  return adminOk;
}

// ---------------------------------------------------------------------
// คำสั่งแชท /checkschool
// ---------------------------------------------------------------------
const yn = (v) => (v ? "✅" : "❌");
function checkLines(p) {
  const k = keyOf(p), s = k ? students[k] : null, y = k ? yearOfKey(k) : 1;
  const fin = finishedOf(p);
  const mine = enrolledIn(s, y);
  const nx = nextRound(y);
  const lines = [
    `Portkey_School v${VERSION} · เมนู Home ${yn(adminOk)} · กระเป๋า ${yn(bagOk)} · บัตรนักเรียน ${yn(!!sid())} · สมุด ${yn(bookOk)} · หอพัก ${yn(dormOk)} · สกิล ${yn(skillsOk)}`,
    `ตัวละคร: ${k ? `เลข ${k.slice(1)}` : "ยังโหลดไม่เสร็จ"} · ${yearText(y)} · ลงทะเบียน${isOpen(y) ? "เปิดอยู่ ✅" : `ปิดอยู่${nx ? ` (รอบถัดไป ${fmtTime(nx.start)})` : ""}`}`,
    `วิชาที่ลงใน ${yearText(y)}: ${mine.length ? mine.map((n) => (fin && fin.includes(n) ? `${n} ✓` : n)).join(", ") : "ยังไม่ได้ลง"}`,
    `ไม้กายสิทธิ์: ${wandText(s && s.wand) || "ยังไม่มี"} (หน้าตาไม้พิมพ์ /checkwand)`,
  ];
  if (k && pending[k]) lines.push(`คำขอเลื่อนชั้น: รอแอดมินอนุมัติ (${yearText(pending[k].from)} → ${yearText(pending[k].to)})`);
  if (can(p, "school") || can(p, "wand")) {
    lines.push(`[แอดมิน] จุดลงทะเบียน ${cfg.points.length} จุด (ตั้งตำแหน่งแล้ว ${cfg.points.filter((x) => x.set).length}) · ร้านไม้ (เมนูร้านค้า) ${wandShops().length} ร้าน · รอบเปิดลง ${cfg.rounds.length} รอบ · รออนุมัติเลื่อนชั้น ${Object.keys(pending).length} คน`);
  }
  return lines;
}
function wandCheckLines(p) {
  const s = stu(p, false), look = lookOf(p), w = wear.get(p.id), want = wantedRow(p), b = bag();
  const now = look ? String(look.wandStyle || "") : "";
  const lines = [
    `Portkey_School v${VERSION} · เปลี่ยนไม้ได้ ${yn(typeof p.setLook === "function")} · กระเป๋าสกิน ${yn(b && typeof b.registerItemMenu === "function")} · ร้านไม้ในเมนูร้านค้า ${shopRes() ? (shopReady() ? `${wandShops().length} ร้าน ✅` : "ยังไม่มี ❌ (ADMIN › 🏪 ร้านค้า › ระบบร้าน = ร้านไม้กายสิทธิ์)") : "ไม่พบ Portkey_Shop 1.3.0 ❌"}`,
    `ไม้ของคุณ: ${wandText(s && s.wand) || (s && s.wandResult ? `ยังไม่รับ (ไม้เลือกแล้ว: ${wandText(s.wandResult)})` : "ยังไม่มี")}${wornRows(s).length ? ` · ใส่ ${wornRows(s).map(rowName).join(" + ")}` : ""}`,
    `บ้าน: ${houseOf(p) || (dorm() ? "ยังไม่คัดสรร (มักเกิ้ล)" : "ไม่พบ Portkey_Dormitory")} · ร่ายเวท: ${castGate(p) ? `🔒 ล็อก (${castGate(p)})` : "✅ ได้"}${skillsOk ? "" : " · ⚠️ ไม่พบ Portkey_Skills 1.5.0+ (ล็อกคาถาไม่ได้)"}`,
    `ไม้ที่เกมแสดงตอนนี้: ${!look ? "ตัวละครยังโหลดไม่เสร็จ" : now ? `${rowName(now)} (${now})` : "ไม้พื้นฐาน (ไม่มีรหัส)"}`,
  ];
  // v1.4.1 NPC ที่ยืนอยู่จริงในร้านไม้ (Portkey_Shop 1.4.0+)
  for (const x of wandShops()) if (x.npcNow !== undefined) lines.push(`NPC ร้าน ${x.name}: ${!x.npcNow ? "ยังไม่ได้สร้าง ❌" : x.npcNow === x.npc ? `${x.npcNow} ✅` : `${x.npcNow} ⚠️ (สร้าง ${x.npc} ไม่ได้ ใช้ตัวนี้แทน)`}`);
  if (want !== null) lines.push(`ควรเป็น: ${want || "ไม้พื้นฐาน"} ${look && sameRow(now, want) ? "✅ ตรงกัน" : `❌ ยังไม่ตรง${w && w.error ? ` · ${w.error}` : ""}`}`);
  return lines;
}
Events.on("chatCommand", (player, message, command) => {
  const cmd = String(command || "").toLowerCase();
  if (cmd === "checkschool") for (const l of checkLines(player)) say(player, l);
  if (cmd === "checkwand") {
    for (const l of wandCheckLines(player)) say(player, l);
    if (can(player, "wand")) send(player, "pkschool:askids", {});
  }
  if (cmd === "wandprobe") {
    if (!can(player, "wand")) return say(player, "คำสั่งนี้สำหรับแอดมินร้านไม้");
    say(player, "🔬 กำลังถามเกมว่ามีไม้อะไรบ้าง…");
    send(player, "pkschool:probe", {});
  }
  if (cmd === "trywand") {
    if (!can(player, "wand")) return say(player, "คำสั่งนี้สำหรับแอดมินร้านไม้");
    const row = String(message || "").trim().split(/\s+/).filter((x) => x.replace(/^\//, "").toLowerCase() !== "trywand")[0] || "";
    if (!row) { stopTrial(player); return say(player, "🪄 เลิกลองแล้ว · วิธีใช้: /trywand T003_M01_H007_M02"); }
    const r = WAND_ACT.tryRow(player, { row });
    if (r.error) say(player, r.error);
  }
});

// ---------------------------------------------------------------------
// เข้าเกม / ออก
// ---------------------------------------------------------------------
function playerOf(x) { return x && typeof x === "object" ? (x.player || (x.session && x.session.player) || null) : null; }
function nameFromCharacter(ch) {
  if (!ch || typeof ch !== "object") return "";
  const full = [ch.firstName || ch.firstname || ch.first_name, ch.middleName || ch.middlename || ch.middle_name, ch.lastName || ch.lastname || ch.last_name].filter(Boolean).join(" ");
  return String(full || ch.name || ch.fullName || ch.displayName || "").trim().slice(0, 60);
}
Events.on("hmp:character:loaded", (payload) => {
  const player = playerOf(payload);
  if (!player) return;
  const ch = payload && payload.character;
  if (ch && ch.id !== undefined && ch.id !== null && String(ch.id) !== "") charId.set(player.id, String(ch.id));
  const n = nameFromCharacter(ch);
  if (n) charName.set(player.id, n);
  setTimeout(() => { stu(player, true); pushSpots(player); }, 3000);
  // ใส่ไม้ที่ควรถือกลับให้ หลัง hmp-characters คืนหน้าตาที่บันทึกไว้แล้ว
  const t = wear.get(player.id);
  if (t) { if (t.timer) clearTimeout(t.timer); if (t.trialTimer) clearTimeout(t.trialTimer); wear.delete(player.id); }
  const mine = keyOf(player), same = () => player.connected !== false && keyOf(player) === mine;
  for (const ms of [8000, 25000]) setTimeout(() => { if (same()) { checkSkin(player); syncWand(player); } }, ms);
  setTimeout(() => { if (same()) rememberBase(player); }, 60000);
});
// หน้าตาหรือไม้เปลี่ยน (เช่น ไปเปลี่ยนด้ามในเมนูของเกม) = คืนเป็นไม้ของร้าน
for (const ev of ["playerAppearanceChanged", "playerWandChanged"]) Events.on(ev, (player) => { if (player && wantedRow(player) !== null) queueSync(player, 2500); });
Events.on("playerConnect", (player) => { setTimeout(() => { if (player && player.connected !== false) pushSpots(player); }, 8000); });
Events.on("playerDisconnect", (player) => { if (!player) return; quizSess.delete(player.id); skinsView.delete(player.id); shopAt.delete(player.id); const w = wear.get(player.id); if (w) { if (w.timer) clearTimeout(w.timer); if (w.trialTimer) clearTimeout(w.trialTimer); wear.delete(player.id); } openAt.delete(player.id); shopBalance.delete(player.id); charId.delete(player.id); charName.delete(player.id); });

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
let started = false, retryTimer = null, roundTimer = null;
const linkText = () => `admin ${adminOk ? "ok" : "MISSING"}, bag ${bagOk ? "ok" : "MISSING"}, studenid ${sid() ? "ok" : "MISSING"}, dormitory ${dormOk ? "ok" : "MISSING"}, skills ${skillsOk ? "ok" : "MISSING"}, book ${bookOk ? "ok" : "waiting"}`;
function linkMissing() {
  if (!adminOk) registerWithAdmin();
  if (!bagOk) registerWithBag();
  if (!dormOk) hookDorm();
  if (!bookOk) hookBook();
  if (!skillsOk) hookSkills();
  return adminOk && bagOk && dormOk && skillsOk;
}
// v1.8.1 ตั้งสกุลเงินและราคาร้านไม้ให้ครั้งเดียว สำรองของเดิมก่อน (ดู server/economy.js) · /economycheck · /economyundo wand
const FIRST_WAND = 1500;
const createEconomy = (() => {
  try { return require("./economy.js"); } catch { /* ลองทางเต็ม */ }
  try { return require(path.join(RES_DIR, "server", "economy.js")); }
  catch (e) { console.error(`[${RES}] server/economy.js not found (${e && e.message}): wand prices are not applied`); return () => ({ start() {}, stop() {} }); }
})();
const priceSets = () => [[cfg.wandStyles, STYLE_PRICE, "styles", 7], [cfg.wandHandles, HANDLE_PRICE, "handles", 0]];
function saveCfgNow() { const s = stores.config; if (s.timer) { clearTimeout(s.timer); s.timer = null; } writeJson(s.file, s.data); broadcastSpots(); refreshPages(); }
const econ = createEconomy({ res: RES, name: "wand", dir: DATA_DIR, on: (n, f) => Events.on(n, f), host: admin,
  ready: () => { try { JSON.parse(fs.readFileSync(stores.config.file, "utf8").replace(/^\uFEFF/, "")); return ""; } catch { return "config.json cannot be read"; } },
  before: () => ({ cur: cfg.wandRule.cur, price: cfg.wandRule.price, ...Object.fromEntries(priceSets().map(([list, , k]) => [k, Object.fromEntries(list.map((x) => [x.key, x.price]))])) }),
  apply(b) {
    // เป็นซิกเกิ้ลอยู่แล้ว = แอดมินตั้งเองไปแล้ว ใส่ให้เฉพาะช่องที่ยังเป็นราคาตั้งต้นเก่า
    const mine = b.cur === "s"; let n = 0, kept = 0;
    cfg.wandRule.cur = "s";
    if (!mine || b.price === 7) cfg.wandRule.price = FIRST_WAND;
    for (const [list, map, k, old] of priceSets()) for (const x of list) {
      if (!Object.hasOwn(map, x.key) || (mine && b[k][x.key] !== old && b[k][x.key] !== map[x.key])) { kept++; continue; }
      x.price = map[x.key]; n++;
    }
    saveCfgNow();
    return { notes: ["currency: sickles", cfg.wandRule.payBy === "item" ? "first wand is paid with an item, not changed" : `first wand ${cfg.wandRule.price}`, `${n} style and handle prices set (500-2500), ${kept} kept`] };
  },
  undo(b) {
    cfg.wandRule.cur = b.cur; cfg.wandRule.price = b.price;
    for (const [list, , k] of priceSets()) for (const x of list) if (Object.hasOwn(b[k], x.key)) x.price = b[k][x.key];
    saveCfgNow();
  } });

function startUp() {
  if (started) return;
  started = true; stopped = false;
  econ.start();
  linkMissing();
  spawnAll();
  broadcastSpots();
  console.log(`[${RES}] v${VERSION} ready: ${cfg.points.length} points, ${cfg.subjects.length} subjects, ${Object.keys(students).length} students · ${linkText()} (data: ${DATA_DIR})`);
  let tries = 0;
  if (!linkMissing()) retryTimer = setInterval(() => { if (linkMissing() || ++tries >= 60) { clearInterval(retryTimer); retryTimer = null; console.log(`[${RES}] links: ${linkText()}`); } }, 2000);
  roundTimer = setInterval(() => { tickRounds(); watchShops(); }, 30000);
  watchShops();
}
Events.on("resourceStart", (name) => {
  if (name === RES) startUp();
  if (!started) return;
  if (name === HOST) setTimeout(registerWithAdmin, 500);
  if (name === "Portkey_Bag") setTimeout(registerWithBag, 500);
  if (name === "Portkey_Dormitory") setTimeout(hookDorm, 500);
  if (name === "Portkey_Book") setTimeout(hookBook, 500);
  if (name === "Portkey_Skills") setTimeout(hookSkills, 500);
  if (name === SHOP_RES) setTimeout(watchShops, 500);
});
setTimeout(startUp, 1500);
Events.on("resourceStop", (name) => {
  if (name === HOST) adminOk = false;
  if (name === RES) { clearInterval(sndTimer); clearTimeout(sndFirst); }
  if (name === "Portkey_Bag") bagOk = false;
  if (name === "Portkey_Dormitory") dormOk = false;
  if (name === "Portkey_Book") bookOk = false;
  if (name === "Portkey_Skills") skillsOk = false;
  if (name === SHOP_RES) setTimeout(watchShops, 500);
  if (name !== RES) return;
  stopped = true;
  for (const w of wear.values()) { if (w.timer) clearTimeout(w.timer); if (w.trialTimer) clearTimeout(w.trialTimer); }
  econ.stop();
  if (retryTimer) clearInterval(retryTimer);
  if (roundTimer) clearInterval(roundTimer);
  flushAll();
  for (const pt of cfg.points) despawn(pt.id);
  despawn("shop");
  try { const a = admin(); if (a) { a.unregisterPage(PAGE_REG); a.unregisterPage(PAGE_WAND); } } catch { /* ไม่เป็นไร */ }
  try { const b = bag(); if (b && typeof b.unregisterVirtualItems === "function") b.unregisterVirtualItems(VID); if (b && typeof b.unregisterItemMenu === "function") b.unregisterItemMenu(SKIN_MENU); } catch { /* ไม่เป็นไร */ }
  try { const d = dorm(); if (d && typeof d.removeGate === "function") d.removeGate(RES); } catch { /* ไม่เป็นไร */ }
  try { const k = skillsApi(); if (k && typeof k.removeCastGate === "function") k.removeCastGate(RES); } catch { /* ไม่เป็นไร */ }
  skillsOk = false;
  started = false;
});

// ให้ชุดทดสอบเรียกใช้ตรรกะได้ (ในเกมไม่มีผล)
if (typeof module === "object" && module && module.exports) {
  module.exports = { VERSION, cfg, students, pending, api, keyOf, yearOf, isOpen, activeRounds, tickRounds, enroll, promote, promoteCheck, buyPart, composeRow, splitRow, rateSeen, openPanel, regView, wandView,
    quizStart, quizDone, claimWand, fixStartLook, openWandShop, watchShops, quizResult, castGate, shopView, fixCodeBase, DEFAULT_QUESTIONS, START_LOOK, virtualProvider, REG_ACT, WAND_ACT, regState, wandState, checkLines, wandCheckLines, rowName, skinItem, skinMenu, wear, spots, linkMissing, startUp, flushAll,
    links: () => ({ adminOk, bagOk, dormOk, bookOk, skillsOk }) };
}
