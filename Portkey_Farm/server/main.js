// =====================================================================
// Portkey_Farm (ฝั่งเซิร์ฟเวอร์)  v3.0.0 (ย้ายมา Newportkey)
// ปลูกพืชที่ "จุดปลูก" (ผูกกับพร็อพกระถาง) · วิธีปลูกเหลือแบบเดียว:
//   กด F ที่กระถางว่าง → เลือกเมล็ด → เลือกปุ๋ย → ปลูกทุกช่องพร้อมกัน (ใช้มานา + เมล็ด + ปุ๋ย ต่อต้น)
//   บัวรดน้ำลอยมารดน้ำ · กระถางล็อกจนกว่าจะเก็บเกี่ยว · กด F ค้างเก็บทั้งกระถาง (ใครก็เก็บได้)
// v3.0.0 ต้องมี sixski-admin v1.9.1+ (หน้า 🌱 ฟาร์ม ในเมนู ADMIN) และ Portkey_Bag 2.1.0+ · Portkey_Props 1.6+ (กระถาง/แม่แบบ) · sixski-hud (มานา ถ้ามี)
// ข้อมูลผู้เล่น (เจ้าของต้นไม้ แจ้งถูกขโมย เมล็ดคืน) ผูกกับตัวละคร = บัญชี + ชื่อตัวละคร
// เวลาโตนับตามเวลาจริง แม้ผู้เล่นออฟไลน์หรือเซิร์ฟปิด
// =====================================================================

const fs = require("fs");
const path = require("path");

const RES = "Portkey_Farm";
const VERSION = "3.29.1";   // v3.29.1 ชุด ✂️ Diffindo ขึ้นในคลังเสมอ ·   // v3.24.0 🎁 การ์ดได้รับขึ้นทุกครั้ง (ตัดกล่องแจ้งเตือนตอนเก็บ) · v3.23.0 ชุดเอฟเฟกต์เลือกช่องเดียว · v3.22.0 👆 เก็บกดทีเดียว · v3.21.0 🏪 ขายเมล็ด/รับซื้อผลผลิตตั้งที่หน้าร้านค้าที่เดียว · v3.20.0 🪣 ลากวางถัง · v3.19.0 🅵 ป้าย F ตัวกลาง · v3.18.0 🗂️ จัดหน้าตั้งค่า · v3.17.0 📍 ถังหมักแบบจุด (ไม่มีโมเดล) · v3.16.0 🔇 /soundfind · /soundtest · /soundmute
// v3.15.0 ✍️ ลากเส้นรูนก่อนปลูก · 🐾 โนมมากินพืชกลางคืน · 💧 ใครรดน้ำได้ · v3.14.0 🌧️ ตั้งฝนในเกม · v3.13.0 🧪 แบบรดน้ำ ฝนของเกม + เอฟเฟกต์ใส่ปุ๋ยของเกม
// v3.5.0 ผลผลิต % โอกาสออก (ดรอปยาก) · แก้แม่แบบจากกระถางที่ใกล้ที่สุด · บันทึกแม่แบบแล้วอัปเดตกระถางอื่น (ติ๊กไว้ก่อน + บันทึกลงไฟล์) · หน้าต่างปลูกใช้รูปต้นในตาราง · ตัวอย่างป้ายเหมือนในเกม
// v3.4.2 หน้าแอดมิน: หน้าต่างเลือกรูป (และกล่องเลื่อนอื่นๆ) ไม่เด้งกลับขึ้นบนตอนข้อมูลอัปเดต · คำค้นหารูปไม่หาย
// v3.4.0 หน้าต่างปลูกแบบใหม่ (กรอบไม้ หน้าเดียว) · มานาไม่พอ/ไม่มีปุ๋ย = เตือนกลางจอ · ต้นโปร่งในกระถาง · แอดมินตั้งขนาด/ฝั่งหน้าต่าง · รูปในหน้าต่างปลูกต่อพืช
// v3.3.0 🔁 วางหลายจุด: เลือกแม่แบบ (Z/C) แล้ววางต่อกันไปเรื่อยๆ ไม่ต้องเปิดเมนู · X ข้ามขั้นลากปรับ
// v3.2.1 หน้าแอดมิน: คลิกการ์ด/แถว (ไม่ใช่ปุ่ม) ติดแล้ว · ช่องติ๊กทั้งหมดบนหัวรายการ · โหลดหน้าแอดมินด้วยเลขเวอร์ชันจริง
// v3.2.0 กด G แล้วเข้าขั้นลากปรับ (ลูกศร + วงหมุน) ทุกแบบ · วงหมุนตอนเล็ง · ป้าย F แบบจุดลงทะเบียนเรียน (ปุ่ม F สีเขียว)
// v3.1.0 ส่งสัญญาณภารกิจให้สมุดเวทมนตร์ (Portkey_Book) · ไม่มีสมุด = ไม่ทำอะไร
/** บอก rp-needs 1.9.0 ว่ากำลังทำงาน (หิวเร็วขึ้นตามกิจกรรม) */
function workFor(p, sec) { try { const n = Exports.get("rp-needs", "api"); if (n && typeof n.work === "function") n.work(p, sec); } catch { /* ไม่มี rp-needs ก็เล่นได้ */ } }
function questEvent(p, type, data) { try { const b = Exports.get("Portkey_Book", "api"); if (b && typeof b.event === "function") b.event(p, type, data); } catch { /* ไม่มีสมุด */ } }

// v3.0.2 กันโกง: คำสั่งจากเครื่องผู้เล่น (pkfarm:*) ผ่านด่านนี้ก่อน · จำกัดความถี่ต่อคำสั่ง
// เกิน / ส่งค่าแปลก = แจ้งระบบเฝ้าระวังของ sixski-admin (1.10.0+) · ไม่มี = เขียน console
const guardApi = () => { try { const g = Exports.get("sixski-admin", "api"); return g && typeof g.report === "function" ? g : null; } catch { return null; } };
function watch(player, what, pts, detail) {
  const g = guardApi();
  try { if (g) return g.report(player, what, { res: RES, pts, detail }); } catch (e) { console.error(`[${RES}] watch report failed: ${e && e.message}`); }
  console.error(`[${RES}] WATCH ${(() => { try { return player.nickname; } catch { return "?"; } })()}: ${what}${detail ? ` (${detail})` : ""}`);
}
const RATE = { "pkfarm:gizSet": [400, 5000], "pkfarm:placeAim": [400, 5000], "pkfarm:gizOp": [200, 5000], "pkfarm:placeOp": [200, 5000], "pkfarm:setupOp": [200, 5000], "pkfarm:hvaOp": [200, 5000], "pkfarm:plant": [30, 10000], "pkfarm:harvest": [20, 10000], "pkfarm:harvestBegin": [30, 10000] };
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

// ---------------------------------------------------------------------
// เชื่อมกับ resource อื่น
// ---------------------------------------------------------------------
// v2.7.6 ไม่จำ api ของ resource อื่นไว้ถาวร: ขอใหม่ทุกครั้ง (ensure ตัวไหนก่อนหลังก็ได้ ไม่ค้างตัวที่ปิดไปแล้ว)
const apiOf = (res) => { try { return Exports.get(res, "api") || null; } catch { return null; } };
// v3.0.0 เมนูแอดมินย้ายจาก Portkey_Admin (F6) ไปเป็นหน้า 🌱 ฟาร์ม ในเมนู ADMIN ของ sixski-admin (ปุ่ม Home)
// admin() คืนตัวแปลงที่มีคำสั่งชุดเดียวกับ Portkey_Admin เดิม โค้ดส่วนอื่นจึงแทบไม่ต้องเปลี่ยน
const HOST = "sixski-admin";
const PAGE_ID = "farm";
function host() { const h = apiOf(HOST); return h && typeof h.registerPage === "function" ? h : null; }
// ชื่อผู้เล่นในหน้าแอดมิน: ชื่อตัวละคร + บรรทัดสอง (Discord) มาจาก sixski-admin 1.21.0+ · รุ่นเก่า = ชื่อเดิม ไม่มีบรรทัดสอง
const subOf = (x, game) => { try { const h = host(); return h && typeof h.subOf === "function" ? h.subOf(x, game) : ""; } catch { return ""; } };
const charOf = (x, name) => { try { const h = host(); return (h && typeof h.charName === "function" && h.charName(x, name)) || name; } catch { return name; } };
const allOnline = () => { try { return PlayerManager.getAll(); } catch { return []; } };
const nameOf = (p) => { try { return String(p.nickname || p.name || p.id || "?"); } catch { return "?"; } };
// v3.0.0 ข้อมูลผูกกับตัวละคร (บัญชี + ชื่อตัวละคร) แบบเดียวกับ sixski-hud / Portkey_Fishing ไม่ใช้เลข id ที่เซิร์ฟแจก
const charKey = (p) => { let a = ""; try { a = String(p.accountId || ""); } catch { /* ไม่มี */ } return `${a || "noacc"}|${nameOf(p)}`; };
const minis = new Map();      // player.id -> { timer } กำลังยืมจอเมนู ADMIN (โหมดวาง/ลองในเกม)
const uiQueue = new Map();    // player.id -> [[event, data]] เหตุการณ์ที่ส่งไม่ทันตอนเมนูปิดอยู่ ส่งตอนเปิดเมนูอีกครั้ง
function miniOff(p, reopen) {
  const m = minis.get(p.id); if (!m) return false;
  clearTimeout(m.timer); minis.delete(p.id);
  send(p, "pkfarm:mini", { on: false });
  try { host() && host().release(p, reopen ? PAGE_ID : undefined); } catch { /* ไม่เป็นไร */ }
  return true;
}
const adapter = {
  session: (p) => (p ? { name: nameOf(p), accountId: String(p.accountId || ""), sid: (() => { try { return host() ? Number(host().sidOf(p)) : p.id; } catch { return p.id; } })() } : null),
  can: (p, perm) => { try { return !!(host() && host().can(p, `${RES}.${perm}`)); } catch { return false; } },
  log: (type, actor, target, detail) => { try { host() && host().log(type, actor, target, detail); } catch { /* ไม่เป็นไร */ } },
  say: (p, text, ok = true) => { try { if (host()) host().notify(p, text, ok, RES); else p.sendChatMessage && p.sendChatMessage(String(text)); } catch { /* ไม่เป็นไร */ } },
  online: () => allOnline().map((player) => ({ player })),
  sendToAdminUI(p, event, data) {
    if (event === "farm.build") send(p, "pkfarm:mini", { on: true, info: data && data.info });
    if (minis.has(p.id)) { const q = uiQueue.get(p.id) || []; q.push([event, data]); uiQueue.set(p.id, q.slice(-20)); return; }
    try { host() && host().pageEvent(p, PAGE_ID, event, data); } catch { /* ไม่เป็นไร */ }
  },
  miniDone: (p) => { miniOff(p, true); },
  refreshMenus: () => { try { host() && host().refreshPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } },
  registerPerms(list) { try { host().registerPerms(RES, (list || []).map(([k, l]) => [k, l]), "ฟาร์ม"); } catch (e) { console.warn(`[${RES}] perms: ${e.message}`); } },
  registerExtension(def) {
    const perms = (p) => Object.fromEntries(FARM_PERMS.map(([k]) => [k, adapter.can(p, k)]));
    const run = (p, a) => { if (!a || !a.type) return; try { def.act(p, String(a.type).replace(/^farm\./, ""), a.data || {}); } catch (e) { console.warn(`[${RES}] mini stop: ${e.message}`); } };
    return host().registerPage({
      id: PAGE_ID, name: "ฟาร์ม", resource: RES,
      script: `/${RES}/ui/sixski-bridge.js?v=${VERSION}`, style: `/${RES}/ui/sixski-bridge.css?v=${VERSION}`,
      show: (p) => FARM_PERMS.some(([k]) => adapter.can(p, k)),
      state(p) {
        const q = uiQueue.get(p.id) || []; uiQueue.delete(p.id);
        let cats = []; try { const b = bag(); cats = b && typeof b.categories === "function" ? b.categories() : []; } catch { cats = []; }
        return { ext: def.state(p), perms: perms(p), bagCats: cats, menuKey: host().menuKey(), events: q };
      },
      act(p, type, data) {
        // โหมดวาง/ลองในเกม: ปิดเมนูชั่วคราว ปุ่มเปิดเมนู = เสร็จ/หยุด แล้วเปิดหน้าฟาร์มกลับมา
        if (type === "__mini") {
          const d = data || {};
          miniOff(p, false);
          const m = { timer: null };
          minis.set(p.id, m);
          host().hold(p, { onMenuKey: (pl) => { run(pl, d.stop); miniOff(pl, true); } });
          const sec = Number(d.seconds) || 0;
          if (sec > 0) m.timer = setTimeout(() => { if (minis.get(p.id) !== m) return; run(p, d.end); miniOff(p, true); }, Math.min(300, sec) * 1000);
          send(p, "pkfarm:mini", { on: true, title: String(d.title || ""), label: String(d.label || ""), info: String(d.info || ""), lines: Array.isArray(d.lines) ? d.lines.slice(0, 8) : [], seconds: sec, key: host().menuKey() });
          return null;
        }
        return def.act(p, type, data);
      },
    });
  },
  unregisterExtension: () => { try { host() && host().unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } },
};
function admin() { return host() ? adapter : null; }
function bag() { return apiOf("Portkey_Bag"); }
function props() { return apiOf("Portkey_Props"); }
function effects() { return apiOf("Portkey_Effects"); }
const effOk = () => { const e = effects(); return !!(e && typeof e.play === "function"); };
// v3.0.0 มานาจากหลอดมานาของ sixski-hud (ไม่มี = ปลูกได้โดยไม่ใช้มานา)
function status() {
  const h = apiOf("sixski-hud");
  if (!h || typeof h.getMana !== "function" || typeof h.take !== "function") return null;
  return { get: (p, stat) => (stat === "mana" ? h.getMana(p) : null), take: (p, stat, n) => (stat === "mana" ? h.take(p, n) : true) };
}
// ---------------------------------------------------------------------
// v3.19.0 ป้าย F ตัวกลาง (sixski-hud 3.12.0+ หน้า "ป้าย F"): ปุ่ม ชื่อป้าย ความสูง ระยะ และหน้าตา มาจากตัวกลาง
// ครั้งแรกที่ลงทะเบียน ตัวกลางจำค่าเดิมของฟาร์มไว้ หน้าตาในเกมจึงไม่เปลี่ยน · ไม่มี sixski-hud = ใช้ค่าในตั้งค่าฟาร์มเหมือนเดิม
// ---------------------------------------------------------------------
const FP_IDS = { plant: "Portkey_Farm.plant", harvest: "Portkey_Farm.harvest", water: "Portkey_Farm.water", bin: "Portkey_Farm.bin" };
const FP_NAMES = { plant: "ฟาร์ม · ปลูก", harvest: "ฟาร์ม · เก็บเกี่ยว", water: "ฟาร์ม · รดน้ำ", bin: "ฟาร์ม · ถังหมักปุ๋ย" };
const HOLD_HEX = { gold: "#f3d58e", green: "#4ade80", blue: "#5fd4e8", white: "#ffffff" };
let fpCfg = null;   // { plant, harvest, water, bin } = ค่าจากตัวกลาง · null = ไม่มีตัวกลาง
function hudFp() { const h = apiOf("sixski-hud"); return h && h.fprompt && typeof h.fprompt.register === "function" && typeof h.fprompt.cfg === "function" ? h.fprompt : null; }
const hvText = () => { const t = String((settings.harvest || {}).text || "").trim(); return !t || t === "F ค้าง 🌾 เก็บเกี่ยว" ? "เก็บ {ชื่อ}" : t; };
/** หน้าตาป้าย F ที่ฟาร์มใช้อยู่ (ส่งให้ตัวกลางเป็นค่าเริ่มต้นครั้งแรก) */
function farmLook() {
  const h = settings.harvest || {}, pr = settings.prompt || {};
  return { style: h.style === "bar" ? "bar" : "ring", hex: /^#[0-9a-f]{6}$/i.test(String(h.hex || "")) ? h.hex : HOLD_HEX[h.color] || HOLD_HEX.gold, ringSz: h.ringSz, ringW: h.ringW, bg: h.bg, bgImage: h.bgImage, scale: pr.harvestScale ?? pr.scale };
}
function farmFpBase(k) {
  const pr = settings.prompt || {}, keys = settings.keys || {}, reach = settings.reachM;
  if (k === "plant") return { key: keys.plant, text: pr.plantText || "ปลูก", zCm: pr.plantZ ?? 45, rangeM: reach };
  if (k === "harvest") return { key: keys.harvest, text: hvText(), zCm: pr.harvestZ ?? 45, rangeM: reach };
  if (k === "water") return { key: keys.plant, text: "💧 รดน้ำ", zCm: pr.harvestZ ?? 45, rangeM: reach };
  return { key: keys.plant, text: ((settings.compost || {}).text) || "หมักปุ๋ย", zCm: binLbl().promptZ, rangeM: reach };
}
function fpRefresh() {
  const f = hudFp(); if (!f) { fpCfg = null; return; }
  try { fpCfg = Object.fromEntries(Object.entries(FP_IDS).map(([k, id]) => [k, f.cfg(id)])); } catch { fpCfg = null; }
}
function registerFPrompt() {
  const f = hudFp(); if (!f) { fpCfg = null; return false; }
  const onChange = () => { fpRefresh(); pushAll(); };
  try {
    for (const [k, id] of Object.entries(FP_IDS)) f.register(id, { name: FP_NAMES[k], res: RES, ...farmFpBase(k), look: farmLook(), onChange });
  } catch (e) { console.error(`[${RES}] register F prompt failed: ${e && e.message}`); fpCfg = null; return false; }
  fpRefresh();
  return !!fpCfg;
}
/** ค่าป้าย F ที่ใช้จริงของแต่ละชนิด (ตัวกลาง หรือค่าในฟาร์ม) */
const fpOf = (k) => (fpCfg && fpCfg[k]) || { ...farmFpBase(k), look: farmLook() };
const reachMaxCm = () => Math.max(...Object.keys(FP_IDS).map((k) => Number(fpOf(k).rangeM) || settings.reachM)) * 100;
const can = (player, perm) => adapter.can(player, perm);
const sessionOf = (player) => adapter.session(player);
const log = (type, actor, target, detail) => adapter.log(type, actor, target, detail);
function send(player, event, payload) { try { player.emit(event, JSON.stringify(payload)); } catch { /* ออกไปแล้ว */ } }
function toast(player, text, ok = true) { send(player, "pkfarm:toast", { msg: text, ok }); }
function onlinePlayers() { return allOnline(); }
function acctKey(player) { return charKey(player); }
const bagOk = () => { const b = bag(); return !!(b && typeof b.ensureItem === "function"); };

// ---------------------------------------------------------------------
// ที่เก็บไฟล์
// ---------------------------------------------------------------------
function findResDir() {
  const tries = [];
  try { if (typeof __dirname === "string") tries.push(path.resolve(__dirname, "..")); } catch { /* ไม่มี __dirname */ }
  tries.push(path.join(process.cwd(), "resources", RES));
  for (const dir of tries) if (fs.existsSync(path.join(dir, "package.json"))) return dir;
  return tries[tries.length - 1];
}
const RES_DIR = findResDir();
const SERVER_DIR = path.resolve(RES_DIR, "..", "..");
const DATA_DIR = path.join(SERVER_DIR, "data", RES);
function readJson(file, fallback) { try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^﻿/, "")); } catch { return fallback; } }
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file);
}
const stores = {};
// v3.4.1 ไฟล์ที่มีอยู่แต่อ่านไม่ได้ (JSON เสีย / ล็อก) เดิมใช้ค่าว่างแบบเงียบ แล้วเขียนค่าว่างทับตอนปิด = ของหายถาวร
// ตอนนี้: เก็บสำเนา <ชื่อ>.json.bad-<เวลา> + เขียน console · ไฟล์นั้นไม่ถูกเขียนทับจนกว่าแอดมินจะแก้แล้ว restart (ระหว่างนี้แก้ในเมนูไม่ถูกบันทึก)
const brokenStores = [];
function store(name, fallback) {
  const file = path.join(DATA_DIR, name + ".json");
  if (!fs.existsSync(file)) writeJson(file, fallback);
  let data = fallback, broken = false;
  try { data = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); }
  catch (e) {
    broken = true; brokenStores.push(name);
    let copy = "";
    try { copy = `${file}.bad-${Date.now()}`; fs.copyFileSync(file, copy); } catch (e2) { copy = `(copy failed: ${e2.message})`; }
    console.error(`[${RES}] ${name}.json can't be read: ${e.message} - using EMPTY ${name} for now and NOT writing over the file. Copy: ${copy}. Fix the file, then restart ${RES}`);
  }
  stores[name] = { file, data, timer: null, broken };
  return stores[name].data;
}
function save(name) {
  const s = stores[name];
  if (!s || s.timer) return;
  if (s.broken) { console.error(`[${RES}] ${name}.json is not saved: the file could not be read at start (see the error above)`); return; }
  s.timer = setTimeout(() => { s.timer = null; writeJson(s.file, s.data); }, 1500);
}
function flushAll() { for (const s of Object.values(stores)) { if (s.timer) { clearTimeout(s.timer); s.timer = null; } if (!s.broken) writeJson(s.file, s.data); } }

// ---------------------------------------------------------------------
// ตัวช่วย
// ---------------------------------------------------------------------
const isGamePath = (p) => /^\/Game\/[A-Za-z0-9_\/.\-]+$/.test(String(p || ""));
const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
// v2.6.3 ตำแหน่งการ์ด "ได้รับ" / แถบถูกขโมย บนจอ (สัดส่วน 0–1 ของจอ) · ตั้งได้ในหน้าต่างในเกมเท่านั้น
const gotPos = (g) => ({ x: num(g && g.x, 0, 1, 0.015), y: num(g && g.y, 0, 1, 0.5), s: num(g && g.s, 0.5, 2.5, 1), img: num(g && g.img, 0.5, 3, 1) });
const stealPos = (g) => ({ x: num(g && g.x, 0, 1, 0.5), y: num(g && g.y, 0, 1, 0.06), s: num(g && g.s, 0.5, 2.5, 1) });
const STEAL_TEXT = '{พืช}ของคุณที่ "{จุด}" ถูก{คน}เก็บไปแล้ว';   // v2.6.3 ข้อความแจ้งถูกขโมย (แก้ได้ใน F6)
const stealText = (tpl, plants, point, who) => String(tpl || STEAL_TEXT).replace(/\{พืช\}/g, plants).replace(/\{จุด\}/g, point).replace(/\{คน\}/g, who);
const POS_KEYS = { got: ["x", "y", "s", "img"], steal: ["x", "y", "s"] };
const int = (v, lo, hi, d) => Math.trunc(num(v, lo, hi, d));
const clone = (o) => JSON.parse(JSON.stringify(o));
const newId = (p) => p + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
const ID_RX = /^[a-z0-9_]{2,30}$/;
const SIZES = ["s", "m", "l"];
const SIZE_TH = { s: "ต้นเล็ก", m: "ต้นกลาง", l: "ต้นใหญ่" };
const cleanImg = (v) => (typeof v === "string" && /^img\/[A-Za-z0-9_\-./]+\.(png|webp|jpe?g|gif)$/i.test(v) && !v.includes("..") ? v : "");
const gamedata = readJson(path.join(RES_DIR, "gamedata", "plants.json"), { families: [], pots: [], meshes: [] });
const POT_MODELS = new Set(gamedata.pots || []);

// พืชที่ปลูกได้ในเกมหลัก (ที่มีโมเดลในไฟล์ของเรา) · ขนาด + รูปผลผลิตเริ่มต้น (ถ้ามีในคลังรูปของกระเป๋า)
const GAME_PLANTS = [
  { key: "Mandrake", size: "m", yieldImage: "img/items/herbs_mandrake_mature.webp", yieldName: "ใบแมนเดรก" },
  { key: "DittanyPlant", size: "s", yieldImage: "img/items/herbs_dittany_mature.webp", yieldName: "ใบดิตตานี" },
  { key: "Fluxweed", size: "s", yieldImage: "", yieldName: "ลำต้นฟลักซ์วีด" },
  { key: "Knotgrass", size: "s", yieldImage: "", yieldName: "น็อตกราส" },
  { key: "Mallowsweet", size: "s", yieldImage: "img/items/herbs_mallowsweet_mature.webp", yieldName: "ใบมัลโลว์สวีท" },
  { key: "Shrivelfig", size: "m", yieldImage: "img/items/herbs_shrivelfig_mature.webp", yieldName: "ผลชริเวลฟิก" },
  { key: "ChompingCabbage", size: "m", yieldImage: "", yieldName: "กะหล่ำปลีกัดได้" },
  { key: "VenomousTentacula", size: "l", yieldImage: "", yieldName: "ใบเทนทาคูล่าพิษ" },
  // v2.0.0: พืชที่เกมหลักมีแค่โมเดล (2–4 ขั้น)
  { key: "Asphodel", size: "m", yieldImage: "", yieldName: "รากแอสโฟเดล" },
  { key: "Babotuber", size: "m", yieldImage: "", yieldName: "หนองบาโบทูเบอร์" },
  { key: "Belladonna", size: "m", yieldImage: "", yieldName: "ผลเบลลาดอนน่า" },
  { key: "Daisies", size: "s", yieldImage: "img/items/herbs_daisy_mature.webp", yieldName: "ดอกเดซี่" },
  { key: "Flitterbloom", size: "s", yieldImage: "", yieldName: "ดอกฟลิตเตอร์บลูม" },
  { key: "LadysMantle", size: "s", yieldImage: "", yieldName: "ใบเลดี้แมนเทิล" },
  { key: "NifflersFancy", size: "s", yieldImage: "", yieldName: "ใบนิฟเฟลอร์แฟนซี" },
  { key: "PungousOnion", size: "s", yieldImage: "", yieldName: "หัวหอมกลิ่นฉุน" },
  { key: "Roses", size: "s", yieldImage: "img/items/herbs_rose_mature.webp", yieldName: "ดอกกุหลาบ" },
  { key: "Starthistle", size: "m", yieldImage: "", yieldName: "ดอกสตาร์ทิสเซิล" },
  { key: "WitchesGanglion", size: "m", yieldImage: "", yieldName: "ปมวิชเชสแกงเลียน" },
  { key: "Wolfsbane", size: "m", yieldImage: "", yieldName: "ดอกวูล์ฟสเบน" },
];
const famByKey = (k) => (gamedata.families || []).find((f) => f.key === k) || null;
// v2.8.0 ขนาดของพืชจากเกม (แก้ใน F6 ไม่ได้) · พืชที่สร้างเองคืน ""
function gameSize(t) { const g = GAME_PLANTS.find((x) => (t.gameKey && x.key === t.gameKey) || gameKeyId(x.key) === t.id); return g ? g.size : ""; }
const gameKeyId = (key) => key.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 24);

// ---------------------------------------------------------------------
// ตั้งค่าฟาร์ม v2.0.0
// ---------------------------------------------------------------------
const isFxPath = (v) => typeof v === "string" && /^\/Game\/[A-Za-z0-9_\-./]+$/.test(v) && !v.includes("..");
const FRAMES = ["magic", "game", "gold", "image"];   // v3.10.0 magic = แบบถังหมักของเกม (ค่าเริ่มต้น)
const CAN_MODEL = "/Game/Gameplay/Sanctuary/Meshes/Props/SM_Sanc_WateringCan_01A.SM_Sanc_WateringCan_01A";
// v2.3.3 บัวในไฟล์เกมให้เลือกใน dropdown
const CAN_MODELS = [
  { path: CAN_MODEL, name: "บัวห้องต้องประสงค์ (ค่าเริ่มต้น)" },
  { path: "/Game/Environment/WorldEvents/SelfWateringPlants/Meshes/SM_WE_WateringCan_01.SM_WE_WateringCan_01", name: "บัวลอยหมู่บ้าน 1" },
  { path: "/Game/Environment/WorldEvents/SelfWateringPlants/Meshes/SM_WE_WateringCan_02.SM_WE_WateringCan_02", name: "บัวลอยหมู่บ้าน 2" },
  { path: "/Game/Gameplay/Stations/ChildProps/Hamlet/SM_WE_WateringCan_01.SM_WE_WateringCan_01", name: "บัวสถานี" },
];
// v2.3.3 ตำแหน่งสายน้ำเทียบกับบัว (ตอนเอียงรดน้ำ): f = ไปทางหัวบัว, r = ขวา, u = สูง, rot = หมุน, tilt = เอียงก้มลง (องศา)
function waterDefault(off, fxU, fxF) {
  const o = { f: 45, r: 0, u: 60, rot: 0, ...(off || {}) }, D = Math.hypot(o.f, o.r);
  return { f: Math.round(D * 0.6 + (Number(fxF) || 0)), r: 0, u: Math.round(Math.max(10, o.u - 15) + (Number(fxU) || 0) - o.u), rot: 0, tilt: 0 };
}
const cleanW = (w, d) => ({ f: int(w.f, -300, 300, d.f), r: int(w.r, -300, 300, d.r), u: int(w.u, -300, 300, d.u), rot: int(w.rot, -180, 180, d.rot), tilt: int(w.tilt, -90, 90, d.tilt) });
const SFX_BASE = "fw://resources/Portkey_Effects/ui/sounds/";   // v3.26.0 เสียงจากคลังเสียงของ Portkey_Effects
const CAST_CLIP = "/Game/Animation/Human/AnimForge/Body/PoseGroups/_Female/HndsDown/Silver/HU_AF_YF_STND_HoldWand_Cast_anm.HU_AF_YF_STND_HoldWand_Cast_anm";
const FERT_DEFAULT = [{ itemId: "fert_basic", label: "ปุ๋ยธรรมดา", image: "", ab: {}, mult: 1 }, { itemId: "fert_magic", label: "ปุ๋ยวิเศษ", image: "", ab: { yield: 1.5 }, mult: 1.5 }];
// v2.3.4 ความสามารถปุ๋ย (ใส่ได้หลายอย่างต่อปุ๋ย 1 ชนิด) · [ต่ำสุด, สูงสุด, ค่าที่ไม่มีผล]
const FERT_AB = { yield: [0.1, 10, 1], speed: [0, 90, 0], seed: [0, 100, 0], keep: [0, 10080, 0] };
const FERT_MAX = 30;
// v3.8.0 ถังหมักปุ๋ย
const BIN_OLD = "/Game/Environment/Hogsmeade/BLDG_Honeydukes/Meshes/SM_HM_Barrel_White.SM_HM_Barrel_White";   // ถังเดิมของ v3.8.0
const BIN_MODEL = "/Game/Gameplay/Sanctuary/Blueprints/Props/BP_Sanc_DungComposter_01_Hbgst.BP_Sanc_DungComposter_01_Hbgst_C";   // v3.10.0 ถังหมักของห้องสมุนไพร
const BIN_NONE = "none";   // v3.17.0 ถังแบบจุด: ไม่สร้างโมเดล (แต่งจุดเองด้วย Props) · ป้าย/ปุ่ม F ยังอยู่
const binModelOk = (m) => m === BIN_NONE || (isGamePath(m) && m !== BIN_OLD);
// v3.10.0 ป้ายถัง: ความสูงป้าย/ปุ่ม (ซม. จากฐานถัง) · ขนาดตอนยืนใกล้/ไกล · ระยะที่ป้ายขึ้น · ตั้งให้ทับป้ายของเกมพอดี
const BIN_LABEL = { zCm: 120, promptZ: 100, near: 0.85, far: 1, rangeM: 10 };
const RECIPE_MAX = 20, ING_MAX = 4;
const AQUA_BASES = ["Confringo", "Incendio", "Diffindo", "Glacius", "Levioso", "Depulso", "Flipendo", "Expelliarmus", "Stupefy"];
const AQUA_DEFAULT = { on: true, giveAll: true, fx: "", rangeM: 15, cd: 2, who: "owner", base: "Confringo", plain: false };   // v3.15.0 who = ใครรดน้ำได้ (owner = คนปลูก · all = ทุกคน)   // v3.11.0 คาถา Aguamenti
const COMPOST_DEFAULT = { text: "หมักปุ๋ย", model: BIN_MODEL, perPlayer: 1, recipes: [], label: BIN_LABEL };
const itemIdOk = (v) => /^[A-Za-z0-9_\-:.]{1,60}$/.test(String(v || ""));
function cleanRecipe(r) {
  r = r && typeof r === "object" ? r : {};
  const ings = (Array.isArray(r.ings) ? r.ings : []).slice(0, ING_MAX).map((g) => ({ itemId: itemIdOk(g && g.itemId) ? String(g.itemId) : "", n: int(g && g.n, 1, 99, 1) }));
  return { id: /^[a-z0-9_]{2,30}$/.test(String(r.id || "")) ? String(r.id) : newId("r"), label: String(r.label ?? "").trim().slice(0, 30),
    ings, min: num(r.min, 0.1, 10080, 30), out: itemIdOk(r.out) ? String(r.out) : "", n: int(r.n, 1, 99, 1) };
}
const recipeReady = (r) => !!(r && r.out && r.ings.some((g) => g.itemId));
// v2.6.6 ความสามารถแบบเอฟเฟกต์: path = เอฟเฟกต์ของเกม (/Game/…) · set = ชุดจาก 🎬 คลังเอฟเฟกต์
const FERT_FX = { water: "path", done: "set", stage: "path", glow: "path" };
function cleanAb(a) {
  const out = {};
  for (const [k, kind] of Object.entries(FERT_FX)) {
    const v = String((a && a[k]) || "").trim();
    if (kind === "path" ? /^\/Game\//.test(v) && v.length < 300 : v && setRef(v, false)) out[k] = kind === "path" ? v : setRef(v, false);
  }
  for (const [k, [lo, hi, none]] of Object.entries(FERT_AB)) {
    if (!a || a[k] === undefined || a[k] === null || a[k] === "") continue;
    const v = Math.round(num(a[k], lo, hi, none) * 100) / 100;
    if (v !== none) out[k] = v;
  }
  return out;
}
// สรุปความสามารถเป็นข้อความสั้น เช่น "🌾 ×1.5 · ⏩ 20%"
function abText(ab) {
  ab = ab || {};
  const t = [];
  if (ab.yield) t.push(`🌾 ผลผลิต ×${ab.yield}`);
  if (ab.speed) t.push(`⏩ โตเร็วขึ้น ${ab.speed}%`);
  if (ab.seed) t.push(`🌱 คืนเมล็ด +${ab.seed}%`);
  if (ab.keep) t.push(`⏳ อยู่นานขึ้น ${ab.keep} นาที`);
  if (ab.water) t.push("💧 สายน้ำพิเศษ");
  if (ab.done) t.push("✨ เอฟเฟกต์ตอนปลูก");
  if (ab.stage) t.push("🌟 ประกายตอนโต");
  if (ab.glow) t.push("💡 เรืองแสง");
  return t.join(" · ");
}
const HV_WHO = ["all", "owner", "grace"], HV_MODES = ["hold", "tap"];
const HOLD_STYLES = ["bar", "ring"], HOLD_COLORS = ["gold", "green", "blue", "white"], HOLD_BGS = ["game", "gold", "image"];
// v3.13.0 🧪 ฝนของเกม: ขนาดกระถางเกม (เกมมี 3 ขนาด ย่อเป็นตัวเลขไม่ได้) · f/r/u = ขยับ หน้า(ไปทางคนปลูก)/ขวา/สูง (ซม.)
//   sec = ให้ฝนขึ้นกี่วินาทีแล้วเอากระถางเกมออก · plant = พืชของเกมที่ใช้ปลุกฝน · clip/clipSec = ท่าตัวละครของแบบนี้
const RAIN_SIZES = ["Small_Plant", "Medium_Plant", "Large_Plant"];
const RAIN_DEFAULT = { size: "Small_Plant", f: 0, r: 0, u: 0, sec: 4, plant: "Mandrake", clip: CAST_CLIP, clipSec: 3 };
const GFERT_DEFAULT = { on: false, id: "MooncalfDungFertilizer", sec: 7 };
// v3.15.0 ✍️ ลากเส้นรูน · v3.26.0 เปลี่ยนเป็น 🪄 มินิเกมร่ายมนต์ (กด Space ตามจังหวะ · ครบทุกจุด = โบนัสโตเร็วขึ้น)
// v3.26.0 🪄 มินิเกมร่ายมนต์ก่อนปลูก: 3 รูปสุ่ม · กด Space ที่ดาว แล้วกดตามจังหวะ 3 จุดต่อรูป · ครบ 9 จุด = โตเร็วขึ้น
const RUNE_PATS = ["zig", "wave", "spiral", "heart", "star", "eight", "tri"];
const RUNE_STEPS = ["ขุดดิน", "กลบดิน", "เรียกฝน"];
const RUNE_WIN = 0.07;   // กดห่างจุดได้ไม่เกินนี้ (สัดส่วนของเส้น)
const RUNE_DEFAULT = { on: true, pats: RUNE_PATS, sec: 5, bonus: 5, clip: "", perf: "wand-perfect.mp3", draw: "wand-draw.mp3", vol: 80 };
const sndFile = (f, d) => (f === "" ? "" : /^[A-Za-z0-9_\-]{1,60}\.(mp3|ogg|wav)$/i.test(String(f || "")) || /^wwise:[A-Za-z0-9_]{1,120}$/.test(String(f || "")) ? String(f) : d);
// v3.28.0 เสียงของเกม (wwise:<ชื่อ>) เล่นผ่านเกมที่เครื่องผู้เล่น · ไฟล์ = ที่อยู่ไฟล์ให้หน้ามินิเกมเล่นเอง
const sndSrc = (f) => (!f ? "" : f.startsWith("wwise:") ? f : `${SFX_BASE}${f}`);
// v3.15.0 🐾 โนมมากินพืชกลางคืน (ต้องมี Portkey_Gnome 0.4.0+) · ตอนกลางคืน ทุก everyMin นาที กระถางที่มีพืชกลางคืนมีโอกาส chance% ·
//   ไล่ภายใน sec วินาที (กด F จับ คลิกซ้ายขว้างให้ห่างกระถาง safeM เมตร) · ไม่ทัน = ผลผลิตหาย eatPct% (ต้นละครั้ง) · who = ใครไล่ได้
const GNOME_DEFAULT = { on: true, who: "owner", everyMin: 3, chance: 25, sec: 60, safeM: 4, eatPct: 50 };
function cleanRain(r) {
  const q = { ...RAIN_DEFAULT, ...(r && typeof r === "object" ? r : {}) };
  const nb = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n))) : d; };
  const nf = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
  return { size: RAIN_SIZES.includes(q.size) ? q.size : RAIN_DEFAULT.size, f: nb(q.f, -500, 500, 0), r: nb(q.r, -500, 500, 0), u: nb(q.u, -500, 500, 0),
    sec: nf(q.sec, 1, 20, RAIN_DEFAULT.sec), plant: String(q.plant || "").replace(/[^A-Za-z0-9_]/g, "").slice(0, 60) || RAIN_DEFAULT.plant,
    clip: q.clip === "" || q.clip == null ? "" : /^\/Game\//.test(String(q.clip)) ? String(q.clip).slice(0, 300) : "", clipSec: nf(q.clipSec, 0.5, 15, 3) };
}
const SETTINGS_DEFAULT = {
  keys: { act: "f", plant: "f", harvest: "f" }, reachM: 2, labelRangeM: 8, previewCm: 120, pickScale: 100, pickSide: "right", maxTotal: 300, maxPerOwner: 20, ripeGoneMin: 60, frame: "magic", mgV: 1,
  manaBySize: { s: 5, m: 10, l: 20 },
  ferts: FERT_DEFAULT,
  can: { model: CAN_MODEL, scale: 1, fx: "", fxScale: 1, zCm: 60, tilt: 35, sec: 4, clip: CAST_CLIP, clipSec: 3, off: { f: 45, r: 0, u: 60, rot: 0 }, noWater: false, per: 0, sets: { anim: "", snd: "", done: "" } },
  label: { zCm: 40, scale: 1, soil: true },     // v2.2.0 ป้ายสถานะ 1 อันต่อกระถาง · v2.3.4 วัดความสูงจากผิวดิน
  prompt: { scale: 1, harvestScale: 1, harvestZ: 45, plantZ: 45, plantText: "ปลูก" },   // v2.2.0 ขนาดป้ายปุ่ม F · v2.3.1 ปุ่มเก็บเกี่ยวแยก (ขนาด / สูงเหนือต้น ซม.)
  harvest: { holdSec: 3, tapSec: 2, style: "ring", color: "gold", bg: "game", bgImage: "", text: "เก็บ {ชื่อ}", fx: "",
    mode: "hold", who: "all", whoMin: 30, steal: { on: true, name: "show", offline: true, text: STEAL_TEXT, x: 0.5, y: 0.06, s: 1 }, got: { on: true, sec: 4, x: 0.015, y: 0.5, s: 1, img: 1 }, diff: { on: true, clip: "", snd: "harvest-diffindo.mp3", fx: "" } },   // v2.3.4 · v3.26.0 ✂️ diff = เก็บแบบร่าย Diffindo · v2.6.3 ตำแหน่ง/ขนาดบนจอ
};
function cleanFert(f, d) {
  f = f || {}; d = d || {};
  // v2.3.4 ปุ๋ยเก่ามีแค่ "ผลผลิต ×" (mult) → ย้ายเป็นความสามารถ yield
  let ab = f.ab && typeof f.ab === "object" ? f.ab : null;
  if (!ab) { const m = Number(f.mult ?? d.mult); ab = Number.isFinite(m) && m !== 1 ? { yield: m } : d.ab || {}; }
  ab = cleanAb(ab);
  return { itemId: String(f.itemId ?? d.itemId ?? "").slice(0, 40), label: String(f.label ?? d.label ?? "").slice(0, 30), image: f.image !== undefined ? cleanImg(f.image) : d.image || "", ab, mult: ab.yield || 1 };
}
const CAN_SET_KINDS = ["anim", "snd", "done", "hand", "obj", "combo"];   // done = ชุดเอฟเฟกต์ (fx) ตอนปลูกเสร็จ · v2.7.0 + ของในมือ · 📦 ของโผล่ · 🧩 ชุดรวม
const canTotal = (c, n) => Math.min(15, Number(c.sec || 4) + Number(c.per || 0) * Math.max(0, (n || 1) - 1));
// v2.7.0 + 📦 ของโผล่ (obj) · 🧩 ชุดรวม (combo: เลือกแล้วช่องแยกแต่ละแบบไม่ถูกใช้)
const FX_HV_KINDS = ["anim", "snd", "fx", "hand", "obj", "combo"], FX_TYPE_KINDS = ["anim", "snd", "fx", "hand", "obj", "st", "combo"];
// id ชุด · ต่อพืช "" = ตามค่ากลาง, "-" = ไม่ใช้
// v2.9.7 ท่าเดี่ยวจาก 📚 คลัง: "clip:<path>" (ใช้ได้ในช่องท่า)
const CLIP_REF = /^clip:\/[\w/.\- ]{1,300}$/;
const setRef = (v, allowDash) => { if (CLIP_REF.test(String(v ?? "").trim())) return String(v).trim(); const x = String(v ?? "").trim().slice(0, 40); return allowDash && x === "-" ? "-" : /^[\w-]*$/.test(x) ? x : ""; };
function cleanSettings(p, prev) {
  const s = clone(prev || SETTINGS_DEFAULT);
  p = p || {};
  {   // v2.3.4 ปุ่มปลูก / ปุ่มเก็บ แยกกัน (เดิมมีปุ่มเดียว act ใช้เป็นค่าเริ่มต้นของทั้งคู่)
    const k0 = s.keys || {}, kp = p.keys || {};
    const key = (v, d) => String(v ?? d ?? "f").trim().toLowerCase().slice(0, 20) || "f";
    const act = key(kp.act, k0.act);
    s.keys = { act, plant: key(kp.plant ?? (kp.act !== undefined ? kp.act : undefined), k0.plant ?? act), harvest: key(kp.harvest ?? (kp.act !== undefined ? kp.act : undefined), k0.harvest ?? act) };
    s.keys.act = s.keys.plant;
  }
  s.reachM = num(p.reachM ?? s.reachM, 0.5, 10, 2);
  s.labelRangeM = num(p.labelRangeM ?? s.labelRangeM, 1, 50, 8);
  s.previewCm = int(p.previewCm ?? s.previewCm, 50, 1000, 120);   // v2.1.0 ระยะตัวอย่างพืชตรงหน้า
  s.pickScale = int(p.pickScale ?? s.pickScale, 60, 120, 100);   // v3.4.0 ขนาดหน้าต่างปลูก (%) แอดมินตั้ง
  s.pickSide = (p.pickSide ?? s.pickSide) === "left" ? "left" : "right";
  s.maxTotal = int(p.maxTotal ?? s.maxTotal, 0, 10000, 300);   // 0 = ไม่จำกัด
  s.maxPerOwner = int(p.maxPerOwner ?? s.maxPerOwner, 0, 10000, 20);   // v3.9.0 ปลูกรวมทุกชนิดต่อคน · 0 = ไม่จำกัด
  s.ripeGoneMin = num(p.ripeGoneMin ?? s.ripeGoneMin, 1, 525600, 60);
  s.frame = FRAMES.includes(p.frame ?? s.frame) ? (p.frame ?? s.frame) : "game";
  const mb = { ...SETTINGS_DEFAULT.manaBySize, ...(s.manaBySize || {}), ...(p.manaBySize || {}) };
  s.manaBySize = { s: int(mb.s, 0, 100000, 5), m: int(mb.m, 0, 100000, 10), l: int(mb.l, 0, 100000, 20) };
  // v2.3.4 ปุ๋ยไม่จำกัดชนิด (สูงสุด 30) · แถวที่ไม่มีทั้งไอเท็มและชื่อตัดทิ้ง
  const fs0 = Array.isArray(p.ferts) ? p.ferts : Array.isArray(s.ferts) ? s.ferts : FERT_DEFAULT;
  const fsPrev = Array.isArray(s.ferts) ? s.ferts : [];
  s.ferts = fs0.slice(0, FERT_MAX).map((f, i) => cleanFert(f, (Array.isArray(p.ferts) ? fsPrev.find((x) => f && x.itemId && x.itemId === f.itemId) : fsPrev[i]) || FERT_DEFAULT[i] || {}))
    .filter((f) => f.itemId || f.label);
  const c = { ...SETTINGS_DEFAULT.can, ...(s.can || {}), ...(p.can || {}) };
  s.can = { model: c.model === "" ? "" : isGamePath(c.model) ? c.model : CAN_MODEL, scale: num(c.scale, 0.05, 10, 1), fx: c.fx === "" ? "" : isFxPath(c.fx) ? c.fx : "", fxScale: num(c.fxScale, 0.05, 20, 1),
    zCm: int(c.zCm, 0, 1000, 60), tilt: int(c.tilt, -90, 90, 35), roll: int(c.roll, -90, 90, 0), sec: num(c.sec, 1, 30, 4), clip: c.clip === "" ? "" : isGamePath(c.clip) ? c.clip : CAST_CLIP, clipSec: num(c.clipSec, 0.5, 15, 3),
    fxU: int(c.fxU, -200, 200, 0), fxF: int(c.fxF, -200, 200, 0),
    // v2.6.3 ไม่ใช้สายน้ำ · วินาทีเพิ่มต่อต้น (รวมไม่เกิน 15 วิ) · ชุดจากคลังเอฟเฟกต์ (ท่า · เสียง · เอฟเฟกต์ตอนปลูกเสร็จ)
    noWater: !!c.noWater, per: num(c.per, 0, 5, 0), sets: Object.fromEntries(CAN_SET_KINDS.map((k) => [k, setRef((c.sets || {})[k], false)])),
    // v3.13.0 🧪 แบบรดน้ำ: can = บัวรดน้ำ (เดิม) · rain = ฝนของเกม (แอบวางกระถางเกมซ้อนแล้วสั่งปลูก ฝนตก แล้วเอาออก)
    style: c.style === "rain" ? "rain" : "can", rain: cleanRain(c.rain) };
  // v2.3.1 fxU/fxF = เลื่อนสายน้ำ สูง/ต่ำ · หน้า/หลัง (ซม.)
  // v2.2.0 ตำแหน่งบัวเทียบกับกระถาง: f = ไปทางคนปลูก, r = ขวา, u = สูง, rot = หมุนเพิ่ม (องศา)
  const oldOff = (prev && prev.can && prev.can.off) || null, newOff = (p.can && p.can.off) || {};
  const co = { ...SETTINGS_DEFAULT.can.off, u: oldOff ? oldOff.u : s.can.zCm, ...(oldOff || {}), ...(p.can && p.can.zCm !== undefined ? { u: s.can.zCm } : {}), ...newOff };
  s.can.off = { f: int(co.f, -500, 500, 45), r: int(co.r, -500, 500, 0), u: int(co.u, -200, 1000, 60), rot: int(co.rot, -180, 180, 0) };
  s.can.zCm = s.can.off.u;
  {   // v2.3.3 สายน้ำ: ค่าเก่า (fxU/fxF) ย้ายมาเป็นค่าเริ่มต้น
    const wd = waterDefault(s.can.off, s.can.fxU, s.can.fxF), w0 = c.w && typeof c.w === "object" ? c.w : null;
    s.can.w = w0 ? cleanW(w0, wd) : wd;
  }
  const lb = { ...SETTINGS_DEFAULT.label, ...(s.label || {}), ...(p.label || {}) };
  // v2.3.4 ป้ายสถานะวัดจากผิวดิน (ทุกกระถางระดับเดียวกัน) · ค่าเก่าวัดจากยอดต้น → เปลี่ยนเป็น 40 ซม. จากผิวดินให้ครั้งเดียว
  const soilNow = !!((s.label || {}).soil);
  s.label = { zCm: soilNow || (p.label && p.label.soil) ? int(lb.zCm, 0, 1000, 40) : 40, scale: num(lb.scale, 0.3, 3, 1), soil: true };
  const pr = { ...SETTINGS_DEFAULT.prompt, ...(s.prompt || {}), ...(p.prompt || {}) };
  s.prompt = { scale: num(pr.scale, 0.5, 3, 1), harvestScale: num(pr.harvestScale === undefined ? pr.scale : pr.harvestScale, 0.5, 3, 1), harvestZ: int(pr.harvestZ, -100, 300, 45), plantZ: int(pr.plantZ, -100, 300, 45),   // v2.6.5 ปุ่ม F ปลูก สูงจากผิวดิน (ซม.)
    plantText: String(pr.plantText ?? "").trim().slice(0, 30) || "ปลูก" };
  const h = { ...SETTINGS_DEFAULT.harvest, ...(s.harvest || {}), ...(p.harvest || {}) };
  if (p.harvestHoldSec !== undefined) h.holdSec = p.harvestHoldSec;
  if (String(h.text || "").trim() === "F ค้าง 🌾 เก็บเกี่ยว") h.text = "เก็บ {ชื่อ}";   // v2.2.0 แบบ Herb
  s.harvest = { holdSec: num(h.holdSec, 0, 30, 3), tapSec: Math.round(num(h.tapSec, 0.5, 15, 2) * 10) / 10, /* v3.22.0 กดทีเดียว: ท่าเก็บยาวกี่วินาที */ style: HOLD_STYLES.includes(h.style) ? h.style : "ring", color: HOLD_COLORS.includes(h.color) ? h.color : "gold",
    bg: HOLD_BGS.includes(h.bg) ? h.bg : "game", bgImage: cleanImg(h.bgImage),
    // v2.6.5 ขนาดวง · ความหนาวง (1 บาง 2 กลาง 3 หนา) · สีเอง #RRGGBB ("" = ใช้สีที่เลือก)
    ringSz: num(h.ringSz, 0.6, 2, 1), ringW: int(h.ringW, 1, 3, 2), hex: /^#[0-9a-f]{6}$/i.test(String(h.hex || "")) ? String(h.hex).toLowerCase() : "", text: String(h.text ?? "").trim().slice(0, 40) || SETTINGS_DEFAULT.harvest.text, fx: h.fx === "" ? "" : isFxPath(h.fx) ? h.fx : "" };
  {   // v3.26.0 ✂️ กด F เก็บ = ท่าร่าย Diffindo + เสียง (+ เอฟเฟกต์ของเกมที่ต้น ถ้าตั้ง) · แม่แบบ/พืชที่ตั้งท่าเก็บเอง = ใช้ของพืช
    const x = { ...SETTINGS_DEFAULT.harvest.diff, ...(h.diff || {}) };
    s.harvest.diff = { on: x.on !== false, clip: isGamePath(x.clip) ? String(x.clip) : "", snd: sndFile(x.snd, SETTINGS_DEFAULT.harvest.diff.snd), fx: isFxPath(x.fx) ? String(x.fx).slice(0, 200) : "" };
    s.harvest.diffMoved = !!((prev && prev.harvest && prev.harvest.diffMoved) || h.diffMoved);   // v3.29.0 ย้ายเข้าชุด ✂️ เก็บแบบ Diffindo ของคลังเอฟเฟกต์แล้ว (ค่าข้างบนเก็บไว้แค่ย้าย)
  }
  {   // v2.3.4 วิธีกด · ใครเก็บได้ · แจ้งเตือนถูกขโมย · การ์ด "ได้รับ"
    const d = SETTINGS_DEFAULT.harvest, st = { ...d.steal, ...(h.steal || {}) }, g = { ...d.got, ...(h.got || {}) };
    Object.assign(s.harvest, { mode: HV_MODES.includes(h.mode) ? h.mode : "hold", who: HV_WHO.includes(h.who) ? h.who : "all", whoMin: int(h.whoMin, 1, 1440, 30),
      steal: { on: st.on !== false, name: st.name === "hide" ? "hide" : "show", offline: st.offline !== false, text: String(st.text ?? "").trim().slice(0, 120) || STEAL_TEXT, ...stealPos(st) }, got: { on: g.on !== false, sec: num(g.sec, 1, 30, 4), ...gotPos(g) } });
    // v2.4.1 ชุดจาก 🎬 คลังเอฟเฟกต์ (ค่ากลางตอนเก็บ) · "" = ไม่ใช้
    const hs = h.sets || {};
    s.harvest.sets = Object.fromEntries(FX_HV_KINDS.map((k) => [k, setRef(hs[k], false)]));
  }
  {   // v3.8.0 ถังหมักปุ๋ย: สูตร (ใส่อะไร · รอกี่นาที · ได้ปุ๋ยอะไร) · ข้อความปุ่ม · โมเดลถัง · หมักพร้อมกันได้กี่ถังต่อคน
    const cp = { ...COMPOST_DEFAULT, ...(s.compost || {}), ...(p.compost || {}) };
    const bl = { ...BIN_LABEL, ...((s.compost || {}).label || {}), ...((p.compost || {}).label || {}) };
    s.compost = { text: String(cp.text ?? "").trim().slice(0, 30) || COMPOST_DEFAULT.text, model: binModelOk(cp.model) ? cp.model : BIN_MODEL,
      perPlayer: int(cp.perPlayer, 1, 20, 1), recipes: (Array.isArray(cp.recipes) ? cp.recipes : []).slice(0, RECIPE_MAX).map(cleanRecipe),
      label: { zCm: int(bl.zCm, -200, 1000, BIN_LABEL.zCm), promptZ: int(bl.promptZ, -200, 1000, BIN_LABEL.promptZ), near: num(bl.near, 0.2, 4, BIN_LABEL.near), far: num(bl.far, 0.2, 4, BIN_LABEL.far), rangeM: num(bl.rangeM, 1, 50, BIN_LABEL.rangeM) } };
  }
  {   // v3.11.0 คาถา Aguamenti (รดน้ำ): on = สร้างคาถา · giveAll = ให้ทุกคน (ผ่าน Portkey_Skills) · fx = น้ำที่ยิงออกไป ("" = หาเอง) · rangeM = ยิงได้ไกล
    const q = { ...AQUA_DEFAULT, ...(s.aqua || {}), ...(p.aqua || {}) };
    s.aqua = { on: q.on !== false, giveAll: q.giveAll !== false, fx: isFxPath(q.fx) ? String(q.fx).slice(0, 200) : "", rangeM: int(q.rangeM, 3, 40, AQUA_DEFAULT.rangeM), cd: num(q.cd, 0, 60, AQUA_DEFAULT.cd), who: q.who === "all" ? "all" : "owner",
      base: AQUA_BASES.includes(q.base) ? q.base : "Confringo", plain: !!q.plain };   // v3.25.0 /aquacheck: คาถาต้นแบบ · plain = สร้างแบบเรียบ (ไม่ใส่ท่อน/ค่าอื่น)
  }
  {   // v3.13.0 🧪 เอฟเฟกต์ใส่ปุ๋ยของเกม ตอนปลูกพร้อมปุ๋ย (ใช้ขนาด/ตำแหน่งของ "ฝนของเกม" ในบัวของกระถางนั้น)
    const g = { ...GFERT_DEFAULT, ...(s.gfert || {}), ...(p.gfert || {}) };
    s.gfert = { on: !!g.on, id: String(g.id || "").replace(/[^A-Za-z0-9_]/g, "").slice(0, 80) || GFERT_DEFAULT.id, sec: num(g.sec, 2, 20, GFERT_DEFAULT.sec) };
  }
  {   // v3.15.0 ✍️ ลากเส้นรูน · 🐾 โนมมากินพืชกลางคืน
    const r = { ...RUNE_DEFAULT, ...(s.rune || {}), ...(p.rune || {}) };
    const pats = [...new Set((Array.isArray(r.pats) ? r.pats : []).filter((x) => RUNE_PATS.includes(x)))];
    s.rune = { on: r.on !== false, pats: pats.length ? pats : RUNE_PATS.slice(), sec: num(r.sec, 3, 9, RUNE_DEFAULT.sec), bonus: num(r.bonus, 0, 60, RUNE_DEFAULT.bonus),
      clip: isGamePath(r.clip) ? String(r.clip) : "", perf: sndFile(r.perf, RUNE_DEFAULT.perf), draw: sndFile(r.draw, RUNE_DEFAULT.draw), vol: int(r.vol, 0, 100, RUNE_DEFAULT.vol) };
    const g = { ...GNOME_DEFAULT, ...(s.gnome || {}), ...(p.gnome || {}) };
    s.gnome = { on: g.on !== false, who: g.who === "all" ? "all" : "owner", everyMin: num(g.everyMin, 0.5, 120, GNOME_DEFAULT.everyMin), chance: int(g.chance, 0, 100, GNOME_DEFAULT.chance),
      sec: int(g.sec, 10, 600, GNOME_DEFAULT.sec), safeM: num(g.safeM, 1, 30, GNOME_DEFAULT.safeM), eatPct: int(g.eatPct, 0, 100, GNOME_DEFAULT.eatPct) };
  }
  s.soundMute = [...new Set((Array.isArray(s.soundMute) ? s.soundMute : []).map((x) => String(x || "").trim().toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 120)).filter(Boolean))].slice(0, 64);   // v3.16.0 🔇 ตั้งด้วยคำสั่งแชทเท่านั้น
  for (const k of ["mode", "item", "spell", "plantClip", "deadGoneMin", "harvestHoldSec"]) delete s[k];   // ของระบบดูแลเดิม (v1.4.x)
  return s;
}
const settings = store("settings", {});
const typesData = store("types", { list: [] });
const pointsData = store("points", { list: [] });
const tplData = store("templates", { list: [] });   // v2.0.0 แม่แบบกระถาง (ตั้งชื่อเอง) · byModel / adjByModel ของ v1.4.x ย้ายเข้ามาตอนเปิด
const plantsData = store("plants", { list: [] });
const stealBox = store("steal", { byOwner: {} });
const binData = store("compost", { list: [] });   // v3.8.0 ถังหมักปุ๋ย [{ id, name, x, y, z, yaw, areaId, model, scale, job }]
const potData = store("pottables", { list: [] });   // v2.8.0 โต๊ะปลูกของเกมที่แอดมินตั้งด้วย /pottable (ทดสอบ)
if (!stealBox.refund) stealBox.refund = {};   // v2.4.0 เมล็ดที่คืนให้เจ้าของที่ไม่ได้ออนไลน์ (ตอนแอดมินลบต้น) · ให้ตอนเข้าเกมครั้งถัดไป   // v2.3.4 แจ้งเตือนถูกขโมยที่รอส่งให้เจ้าของตอนเข้าเกมครั้งถัดไป
const fertOf = (itemId) => (settings.ferts || []).find((f) => f.itemId && f.itemId === itemId) || null;
const manaCost = (size) => (settings.manaBySize || {})[size] || 0;

// ---------------------------------------------------------------------
// ชนิดพืช
// stages = [{ model, scale, sec }] (อันสุดท้าย = โตเต็มที่ ไม่มีเวลา)
// ---------------------------------------------------------------------
function cleanLabel(l) { l = l || {}; return { frame: FRAMES.includes(l.frame) ? l.frame : "", image: cleanImg(l.image) }; }
function cleanType(p, prev) {
  const t = prev ? clone(prev) : {};
  p = p || {};
  if (p.name !== undefined) t.name = String(p.name).trim().slice(0, 30) || t.name || "พืช";
  if (p.enabled !== undefined) t.enabled = !!p.enabled;
  if (p.size !== undefined) t.size = SIZES.includes(p.size) ? p.size : "m";
  if (p.seed !== undefined) t.seed = String(p.seed || "").slice(0, 40);
  if (p.seedImage !== undefined) t.seedImage = cleanImg(p.seedImage);
  if (p.pickImage !== undefined) t.pickImage = cleanImg(p.pickImage);   // v3.4.0 รูปต้นในหน้าต่างปลูก (เลือกจากคลังรูป)
  if (p.yieldImage !== undefined) t.yieldImage = cleanImg(p.yieldImage);
  if (Array.isArray(p.stages)) {
    const st = p.stages.slice(0, 8).map((s) => ({ model: isGamePath((s || {}).model) ? s.model : "", scale: num((s || {}).scale, 0.05, 10, 1), sec: int((s || {}).sec, 0, 31536000, 300) }));
    while (st.length < 2) st.push({ model: "", scale: 1, sec: 300 });
    st[st.length - 1].sec = 0;
    t.stages = st;
  }
  if (Array.isArray(p.yields)) t.yields = p.yields.filter((y) => y && y.itemId).slice(0, 8).map((y) => { const lo = int(y.min, 0, 999, 1); return { itemId: String(y.itemId).slice(0, 40), min: lo, max: Math.max(lo, int(y.max, 0, 999, lo)), pct: int(y.pct, 0, 100, 100) }; });   // v3.5.0 pct = โอกาสออก %
  if (p.seedReturnPct !== undefined) t.seedReturnPct = num(p.seedReturnPct, 0, 100, 30);
  if (p.maxPerPlayer !== undefined) t.maxPerPlayer = int(p.maxPerPlayer, 0, 10000, 10);
  if (p.harvestClip !== undefined) t.harvestClip = isGamePath(p.harvestClip) ? p.harvestClip : "";
  if (p.fxSets !== undefined) { const f = p.fxSets || {}; t.fxSets = Object.fromEntries(FX_TYPE_KINDS.map((k) => [k, setRef(f[k], k !== "st")])); }
  if (p.plantSets !== undefined) { const f = p.plantSets || {}; t.plantSets = Object.fromEntries(CAN_SET_KINDS.map((k) => [k, setRef(f[k], true)])); }   // v2.7.0 ชุดตอนปลูกเฉพาะพืช ("" ตามค่ากลาง, "-" ไม่ใช้)
  if (p.label !== undefined) t.label = cleanLabel(p.label);
  if (p.hvMsg !== undefined) t.hvMsg = String(p.hvMsg || "").trim().slice(0, 80);   // v2.3.4 ข้อความพิเศษตอนเก็บ
  if (p.evOff !== undefined) t.evOff = !!p.evOff;                                   // v2.8.0 ไม่มีเหตุการณ์พิเศษ (จำข้อความ/ท่าไว้)
  if (p.fxDef !== undefined) t.fxDef = !!p.fxDef;                                   // v2.8.0 ใช้ค่ากลาง (เก็บค่าเฉพาะไว้)
  if (p.hvAnim !== undefined) t.hvAnim = setRef(p.hvAnim, false);                 // v2.8.0 ท่าตอนเกิดเหตุการณ์พิเศษ (ชุดท่าทางจากคลังเอฟเฟกต์)
  if (p.night !== undefined) t.night = !!p.night;                                   // v3.9.0 ปลูกได้เฉพาะกลางคืน 18:00-06:00 (เวลาในเกม)
  if (p.water !== undefined) t.water = cleanWater(p.water);                          // v3.11.0 ต้องรดน้ำเป็นระยะ ไม่รดทัน = ต้นตาย
  if (!t.water || typeof t.water !== "object") t.water = { on: !!t.night, every: 5, win: 3 };   // พืชกลางคืน = เปิดให้เอง
  if (p.noRune !== undefined) t.noRune = !!p.noRune;                               // v3.15.0 ✍️ พืชนี้ไม่ต้องลากเส้นรูน
  if (p.noSteal !== undefined) t.noSteal = !!p.noSteal;                            // v2.3.4 ไม่แจ้งถูกขโมยสำหรับพืชนี้
  for (const [k, v] of Object.entries({ evOff: false, fxDef: false, hvMsg: "", hvAnim: "", noSteal: false, noRune: false, night: false, enabled: true, size: "m", seed: "", seedImage: "", pickImage: "", yieldImage: "", stages: [{ model: "", scale: 1, sec: 300 }, { model: "", scale: 1, sec: 0 }], yields: [], seedReturnPct: 30, maxPerPlayer: 10, harvestClip: "", fxSets: { anim: "", snd: "", fx: "", hand: "", obj: "", st: "", combo: "" }, plantSets: { anim: "", snd: "", done: "", hand: "", obj: "", combo: "" }, label: { frame: "", image: "" }, gameKey: "" })) if (t[k] === undefined) t[k] = clone(v);
  return t;
}
const typeById = (id) => typesData.list.find((t) => t.id === id) || null;

// ---------------------------------------------------------------------
// v3.11.0 รดน้ำพืช (พืชกลางคืนเปิดให้เอง): ถึงรอบ = ป้ายขึ้น 💧 · เจ้าของรดได้ 2 ทาง: กด F ที่กระถาง หรือร่ายคาถา Aguamenti ใส่ต้น
// ไม่รดภายในเวลา = ต้นตาย (ไม่ได้ผลผลิต ไม่คืนเมล็ด) · กันคนออกเกมหนีพรีเฟกต์แล้วกลับมาเก็บทีหลัง
// ---------------------------------------------------------------------
function thirstDeath(p) {
  const t = typeById(p.type), nm = t ? t.name : "ต้นไม้", pt = p.point ? pointById(p.point.id) : null;
  removePlant(p, "thirst");
  const msg = `💧 ${nm}${pt ? ` ที่ ${pt.name}` : ""} ตายแล้ว เพราะไม่ได้รดน้ำตามเวลา`;
  const pl = p.owner ? onlinePlayers().find((x) => acctKey(x) === p.owner) : null;
  if (pl) send(pl, "pkfarm:steal", { msg, pos: stealPos(settings.harvest.steal) });
  else if (p.owner) { const box = (stealBox.byOwner[p.owner] = stealBox.byOwner[p.owner] || []); box.push({ msg, at: Date.now() }); if (box.length > 20) box.splice(0, box.length - 20); save("steal"); }
}
// ---------------------------------------------------------------------
// v3.15.0 🐾 โนมมากินพืชกลางคืน (ใช้โนมของ Portkey_Gnome 0.4.0+ · api.raid)
// โนมโผล่ข้างกระถาง → ไล่ภายในเวลา (กด F จับ คลิกซ้ายขว้างให้ห่างกระถาง) · ไม่ทัน = ผลผลิตหาย eatPct% (ต้นละครั้ง)
// ไม่มีของตก · เก็บโนมเข้ากระเป๋า (G) ไม่ได้ · เจ้าของออกเกม = ไม่มีใครไล่ (ถ้าตั้งไล่ได้เฉพาะเจ้าของ)
// ---------------------------------------------------------------------
const gnomeApi = () => { try { const g = Exports.get("Portkey_Gnome", "api"); return g && typeof g.raid === "function" ? g : null; } catch { return null; } };
const raidsByPot = new Map();   // point.id -> { id, until, owner, name }
const raidNext = new Map();     // point.id -> เวลาที่ลุ้นรอบถัดไป
const RAID_SPOT_CM = 70, RAID_LOST_MS = 5 * 60000;
const raidable = (pt) => plantsAt(pt).filter((p) => { const t = typeById(p.type); return t && t.night && !p.gnomeAte && !p.dead; });
const gnomeWho = (owner) => (pl) => settings.gnome.who === "all" || (!!owner && acctKey(pl) === owner) || anyPerm(pl, "farmRemove");
function tellOwner(owner, msg) {
  const pl = owner ? onlinePlayers().find((x) => acctKey(x) === owner) : null;
  if (pl) send(pl, "pkfarm:steal", { msg, pos: stealPos(settings.harvest.steal) });
  return pl;
}
/** ให้โนมโผล่ที่กระถางนี้ · คืน "" = สำเร็จ หรือเหตุผล */
function raidStart(pt) {
  const g = gnomeApi(); if (!g) return "ไม่มี Portkey_Gnome 0.4.0+";
  if (raidsByPot.has(pt.id)) return "กระถางนี้มีโนมอยู่แล้ว";
  const list = raidable(pt); if (!list.length) return "กระถางนี้ไม่มีพืชกลางคืนให้โนมกิน";
  const b = basePose(pt); if (!b) return "หาตำแหน่งกระถางไม่เจอ";
  const owner = list[0].owner || "", t = typeById(list[0].type), nm = t ? t.name : "ต้นไม้", gs = settings.gnome, a = Math.random() * Math.PI * 2;
  let res = null;
  try {
    res = g.raid({ x: b.x + Math.cos(a) * RAID_SPOT_CM, y: b.y + Math.sin(a) * RAID_SPOT_CM, z: b.z, area: b.areaId || "Overland", face: { x: b.x, y: b.y },
      sec: gs.sec, safeCm: Math.round(gs.safeM * 100), who: gnomeWho(owner), deny: "ไล่โนมได้เฉพาะเจ้าของต้น",
      onChase: (pl) => raidEnd(pt.id, "chase", pl), onEat: () => raidEnd(pt.id, "eat") });
  } catch (e) { return String((e && e.message) || e); }
  if (!res || res.error || !res.id) return (res && res.error) || "โนมโผล่ไม่ได้";
  raidsByPot.set(pt.id, { id: res.id, until: Date.now() + gs.sec * 1000, owner, name: nm });
  tellOwner(owner, `🐾 มีโนมมากิน${nm}ที่ ${pt.name} รีบไปไล่ภายใน ${gs.sec} วินาที (กด F จับ แล้วคลิกซ้ายขว้างให้ไกลกระถาง)`);
  log("farmGnome", null, null, { point: pt.name, plant: nm, act: "start" });
  return "";
}
function raidEnd(ptId, why, pl) {
  const r = raidsByPot.get(ptId); if (!r) return;
  raidsByPot.delete(ptId);
  raidNext.set(ptId, Date.now() + settings.gnome.everyMin * 60000);
  const pt = pointById(ptId);
  if (why === "chase") {
    if (pl) { toast(pl, `🐾 ไล่โนมไปแล้ว ${r.name}ปลอดภัย`, true); workFor(pl, 30); }
    if (pl && acctKey(pl) !== r.owner) tellOwner(r.owner, `🐾 ${nameOf(pl)} ช่วยไล่โนมที่ ${pt ? pt.name : "กระถาง"} ให้แล้ว`);
    log("farmGnome", pl || null, null, { point: pt ? pt.name : ptId, plant: r.name, act: "chase" });
  }
  if (why === "eat" && pt) {
    const pct = settings.gnome.eatPct, list = raidable(pt);
    for (const p of list) { p.gnomeAte = true; p.gnomeMul = Math.max(0, 1 - pct / 100); }
    if (list.length) { save("plants"); pushAll(); tellOwner(r.owner, `🐾 โนมกิน${r.name}ที่ ${pt.name} ไป ${pct}% ตอนเก็บจะได้ผลผลิตน้อยลง`); }
    log("farmGnome", null, null, { point: pt.name, plant: r.name, act: "eat", pct });
  }
  if (why === "gone") { try { const g = gnomeApi(); if (g && typeof g.raidEnd === "function") g.raidEnd(r.id); } catch { /* ไม่เป็นไร */ } }
}
function gnomeTick(now) {
  for (const [ptId, r] of [...raidsByPot]) {   // ต้นถูกเก็บ / ตายไปแล้ว หรือไม่ได้ข่าวจากโนมนานเกิน = เลิก
    const pt = pointById(ptId);
    if (!pt || !raidable(pt).length || now > r.until + RAID_LOST_MS) raidEnd(ptId, "gone");
  }
  const gs = settings.gnome;
  if (!gs.on || !gs.chance || !isNight() || !gnomeApi()) return;
  for (const pt of pointsData.list) {
    if (raidsByPot.has(pt.id) || !raidable(pt).length) continue;
    const due = raidNext.get(pt.id);
    if (!due) { raidNext.set(pt.id, now + gs.everyMin * 60000); continue; }
    if (now < due) continue;
    raidNext.set(pt.id, now + gs.everyMin * 60000);
    if (Math.random() * 100 < gs.chance) raidStart(pt);
  }
}
/** แอดมิน /gnomeraid: ให้โนมโผล่ที่กระถางใกล้ตัวทันที (ไม่ต้องรอกลางคืน ไม่ต้องลุ้นโอกาส) */
function gnomeRaidCmd(player) {
  if (!can(player, "farmPoints")) return farmSay(player, "🐾 ใช้ได้เฉพาะแอดมินฟาร์ม", false);
  const at = posOf(player); if (!at) return farmSay(player, "🐾 อ่านตำแหน่งไม่ได้", false);
  let best = null, bd = 1000;
  for (const pt of pointsData.list) { const b = basePose(pt); if (!b || (b.areaId || "Overland") !== (at.areaId || "Overland")) continue; const d = Math.hypot(b.x - at.x, b.y - at.y); if (d < bd) { bd = d; best = pt; } }
  if (!best) return farmSay(player, "🐾 ไม่มีกระถางในระยะ 10 เมตร", false);
  const e = raidStart(best);
  farmSay(player, e ? `🐾 ${best.name}: ${e}` : `🐾 โนมโผล่ที่ ${best.name} แล้ว · ไล่ภายใน ${settings.gnome.sec} วินาที`, !e);
}
// ---------------------------------------------------------------------
// v3.16.0 🔇 หาและปิดเสียงของเกม (เช่น เสียงมูนคาล์ฟที่ติดมากับรางอาหาร)
// ArcaneMP ปิดเสียงได้ทีละชื่อ (Audio.setMutedEvents) แต่ไม่มีคำสั่งบอกชื่อเสียงที่ดังอยู่
// เลยเดาชื่อจากคำที่พิมพ์ แล้วเช็กด้วย Audio.bankFor (ชื่อที่ไม่มีในเกมได้ "")
// รายการปิดเสียงใช้ร่วมกับ resource อื่น (เช่น Props ปิดเสียงห้องโถง): อ่านของเดิมแล้วเพิ่ม/ลบเฉพาะของฟาร์ม
// ---------------------------------------------------------------------
const SOUND_MAX = 64;
const SOUND_PRE = ["", "cre_", "creature_", "beast_", "amb3d_", "amb_", "sanc_", "vivarium_", "viv_"];
const SOUND_MID = ["", "vox", "vo", "vocal", "vocals", "voice", "idle", "idles", "call", "calls", "moo", "moos", "bleat", "happy", "sad", "content", "eat", "eating", "feed", "feeding", "fed", "chew",
  "amb", "ambience", "ambient", "loop", "breath", "breathe", "breathing", "walk", "footstep", "footsteps", "sleep", "sleeping", "pet", "petting", "grunt", "grunts", "chatter", "react", "alert",
  "spawn", "dance", "play", "release", "hide", "unhide", "drop", "pour", "food", "seed", "grain"];
const SOUND_VOX = ["vox", "vo", "vocal", "vocals", "voice", "sfx", "foley"];
const SOUND_MID2 = ["idle", "happy", "sad", "content", "eat", "eating", "call", "calls", "moo", "bleat", "loop", "breath", "breathe", "walk", "sleep", "pet", "react", "alert", "grunt", "amb"];
const SOUND_SUF = ["", "_play", "_start", "_loop", "_loop_start"];
const soundFound = new Map();   // player.id -> รายชื่อที่ /soundfind เจอล่าสุด (ใช้เลขแทนชื่อได้)
const audioApi = () => { try { return typeof Audio !== "undefined" && Audio ? Audio : null; } catch { return null; } };
const soundName = (v) => String(v || "").trim().toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 120);
function soundExists(a, ev) { try { return typeof a.bankFor === "function" ? String(a.bankFor(ev) || "") : ""; } catch { return ""; } }
/** ชื่อเสียงที่เดาจากคำ (เช่น mooncalf → mooncalf_vox_idle_play …) */
function soundGuesses(words) {
  const out = new Set();
  for (const w0 of words) {
    const w = soundName(w0); if (!w) continue;
    out.add(w);
    for (const pre of SOUND_PRE) for (const mid of SOUND_MID) for (const suf of SOUND_SUF) {
      out.add(`${pre}${w}${mid ? "_" + mid : ""}${suf}`);
      if (mid) out.add(`${pre}${mid}_${w}${suf}`);
    }
    for (const pre of SOUND_PRE) for (const v of SOUND_VOX) for (const m2 of SOUND_MID2) for (const suf of SOUND_SUF) out.add(`${pre}${w}_${v}_${m2}${suf}`);   // เช่น mooncalf_vox_idle_play
  }
  return [...out];
}
/** ใส่รายการปิดเสียงของฟาร์มลงเกม โดยไม่ลบของ resource อื่น · old = ชื่อที่ฟาร์มเคยปิดแล้วเพิ่งเอาออก */
function soundApply(old = []) {
  const a = audioApi(); if (!a || typeof a.setMutedEvents !== "function") return "ตัวเซิร์ฟยังไม่มีคำสั่งปิดเสียง (Audio.setMutedEvents)";
  const mine = settings.soundMute || [];
  const now = (Array.isArray(a.mutedEvents) ? a.mutedEvents : []).map(soundName).filter((x) => x && !old.includes(x));
  const list = [...new Set([...now, ...mine])];
  if (list.length > SOUND_MAX) return `ปิดเสียงได้รวมไม่เกิน ${SOUND_MAX} ชื่อ (ตอนนี้ ${list.length})`;
  try { a.setMutedEvents(list); } catch (e) { return `ปิดเสียงไม่สำเร็จ: ${e.message}`; }
  return "";
}
function soundPick(player, arg) {
  const n = Number(arg), list = soundFound.get(player.id) || [];
  if (/^\d+$/.test(String(arg || "")) && n >= 1 && n <= list.length) return list[n - 1];
  return soundName(arg);
}
function soundCmd(player, c, args) {
  if (!can(player, "farmPoints")) return farmSay(player, "🔇 ใช้ได้เฉพาะแอดมินฟาร์ม", false);
  const a = audioApi();
  if (!a) return farmSay(player, "🔇 ตัวเซิร์ฟไม่มีระบบเสียง (Audio)", false);
  if (c === "soundfind") {
    const words = (args.length ? args : ["mooncalf", "groundfeeder"]).slice(0, 3);
    const guesses = soundGuesses(words);
    const t0 = Date.now(), hit = []; let tried = 0;   // กันเซิร์ฟค้าง: เช็กไม่เกิน 3 วินาที
    for (const ev of guesses) { if (hit.length >= 60 || Date.now() - t0 > 3000) break; tried++; if (soundExists(a, ev)) hit.push(ev); }
    const cut = tried < guesses.length ? ` (เช็กทัน ${tried}/${guesses.length} ชื่อ)` : "";
    soundFound.set(player.id, hit);
    if (!hit.length) return farmSay(player, `🔇 ลองเดา ${guesses.length} ชื่อจากคำ "${words.join(" ")}" ไม่เจอชื่อเสียงที่มีในเกมเลย${cut} · ลองคำอื่น เช่น /soundfind calf`, false);
    const show = hit.slice(0, 25).map((ev, i) => `${i + 1}. ${ev} (${soundExists(a, ev)})`).join(" · ");
    return farmSay(player, `🔇 เจอ ${hit.length} ชื่อ${cut}: ${show}${hit.length > 25 ? ` · …อีก ${hit.length - 25}` : ""} · ฟังด้วย /soundtest เลข · ปิดด้วย /soundmute เลข`, true);
  }
  if (c === "soundtest") {
    const ev = soundPick(player, args[0]);
    if (!ev) return farmSay(player, "🔇 พิมพ์ /soundtest ชื่อเสียง หรือเลขจาก /soundfind", false);
    if (!soundExists(a, ev)) return farmSay(player, `🔇 ไม่มีเสียงชื่อ ${ev} ในเกม`, false);
    try { a.playSoundForPlayer(player, ev, { duration: 5 }); } catch (e) { return farmSay(player, `🔇 เล่นเสียงไม่ได้: ${e.message}`, false); }
    return farmSay(player, `🔇 กำลังเล่น ${ev} (5 วินาที)${(settings.soundMute || []).includes(ev) ? " · ชื่อนี้ถูกปิดอยู่ จะไม่ได้ยิน" : ""}`, true);
  }
  // soundmute
  const sub = String(args[0] || "").toLowerCase();
  const mine = settings.soundMute = Array.isArray(settings.soundMute) ? settings.soundMute : [];
  if (!sub || sub === "list") return farmSay(player, mine.length ? `🔇 ฟาร์มปิดเสียงอยู่ ${mine.length} ชื่อ: ${mine.map((x, i) => `${i + 1}. ${x}`).join(" · ")} · เปิดคืนด้วย /soundmute off ชื่อ` : "🔇 ฟาร์มยังไม่ได้ปิดเสียงไหน · หาชื่อด้วย /soundfind", true);
  if (sub === "clear") {
    const old = mine.splice(0); save("settings");
    const e = soundApply(old);
    return farmSay(player, e ? `🔇 ${e}` : `🔇 เปิดเสียงคืนทั้งหมด ${old.length} ชื่อแล้ว`, !e);
  }
  if (sub === "off") {
    const raw = args[1], n = Number(raw);
    const ev = /^\d+$/.test(String(raw || "")) && n >= 1 && n <= mine.length ? mine[n - 1] : soundName(raw);   // เลข = ลำดับใน /soundmute list
    const i = mine.indexOf(ev); if (i < 0) return farmSay(player, `🔇 ${ev || "(ไม่ได้พิมพ์ชื่อ)"} ไม่ได้ถูกปิดโดยฟาร์ม · ดูรายการด้วย /soundmute list`, false);
    mine.splice(i, 1); save("settings");
    const e = soundApply([ev]);
    return farmSay(player, e ? `🔇 ${e}` : `🔇 เปิดเสียง ${ev} คืนแล้ว`, !e);
  }
  const ev = soundPick(player, args[0]);
  if (!ev) return farmSay(player, "🔇 พิมพ์ /soundmute ชื่อเสียง หรือเลขจาก /soundfind", false);
  if (!soundExists(a, ev)) return farmSay(player, `🔇 ไม่มีเสียงชื่อ ${ev} ในเกม · หาชื่อด้วย /soundfind`, false);
  if (mine.includes(ev)) return farmSay(player, `🔇 ${ev} ปิดอยู่แล้ว`, true);
  if (mine.length >= SOUND_MAX) return farmSay(player, `🔇 ปิดได้ไม่เกิน ${SOUND_MAX} ชื่อ`, false);
  mine.push(ev);
  const e = soundApply();
  if (e) { mine.pop(); return farmSay(player, `🔇 ${e}`, false); }
  save("settings");
  return farmSay(player, `🔇 ปิดเสียง ${ev} แล้ว (ทั้งเซิร์ฟ · จำไว้หลังรีสตาร์ท) · ยังได้ยินอยู่ = ไม่ใช่ชื่อนี้ ลองชื่อถัดไป · เปิดคืน /soundmute off ${ev}`, true);
}
/** รดน้ำต้นที่ถึงรอบของคนนี้ในกระถาง · คืนจำนวนต้นที่รด หรือข้อความเหตุผล */
function waterPot(player, potId, now) {
  const me = acctKey(player), inside = plantsData.list.filter((p) => p.point && p.point.id === potId && waterOf(typeById(p.type)));
  if (!inside.length) return "ต้นในกระถางนี้ไม่ต้องรดน้ำ";
  const mine = settings.aqua.who === "all" ? inside : inside.filter((p) => p.owner === me);   // v3.15.0 ใครรดน้ำได้
  if (!mine.length) return "รดน้ำได้เฉพาะคนที่ปลูก";
  const due = mine.filter((p) => thirsty(p, now));
  if (!due.length) { const next = Math.min(...mine.map((p) => p.wDue || Infinity)); return `ยังไม่ต้องรดน้ำ · อีก ${Math.max(1, Math.ceil((next - now) / 60000))} นาที`; }
  for (const p of due) p.wDue = now + waterOf(typeById(p.type)).every * 60000;
  save("plants"); pushAll();
  return due.length;
}
// v3.28.1 รหัสเฉพาะของเรา (ผู้เล่นเห็นชื่อ Aguamenti) · ต้องตรงกับ SPELLS ใน Portkey_Skills 1.23.2+ · รหัสเดิม "Aguamenti" เกมไม่ยอมร่าย
const AQUA_ID = "PortkeyAguamenti", AQUA_OLD_ID = "Aguamenti";
let aquaFxDone = null;
// v3.25.0 /aquacheck: จำผลสร้างคาถาครั้งล่าสุด (เดิมบอกแค่ใน console)
const aquaDef = { at: 0, ok: null, errs: [], used: "" };
const aquaFx = () => settings.aqua.fx || autoWaterFx();
const fxAsset = (path) => String(path || "").replace(/\.[^/.]*$/, "");   // คาถาใช้พาธแบบ /Game/Dir/Asset (ไม่มี .Asset ท้าย)
/** สร้าง/อัปเดตคาถา Aguamenti ในแถบคาถาของทุกคน (ใช้ Confringo เป็นฐาน แต่ไม่มีดาเมจ ไม่มีไฟ) */
function defineAqua(force) {
  if (!settings.aqua.on || typeof Spells === "undefined" || typeof Spells.define !== "function") return false;
  const fx = aquaFx(), key = `${fx}|${settings.aqua.base}|${settings.aqua.plain}`;
  if (!force && aquaFxDone === key) return true;
  aquaFxDone = key;
  const base = settings.aqua.base || "Confringo";
  const def = (water, icon) => Spells.define(settings.aqua.plain ? { id: AQUA_ID, base, name: "Aguamenti" } : { id: AQUA_ID, base, name: "Aguamenti", category: "utility", incantation: "none", ...(icon ? { icon: `${RES}/ui/img/spell_aguamenti.png` } : {}),
    description: "เสกน้ำพุ่งจากปลายไม้กายสิทธิ์ · ร่ายใส่ต้นไม้ที่ขึ้น 💧 เพื่อรดน้ำ",
    stats: { damage: 0, objectDamage: 0, impulse: 0, cooldown: settings.aqua.cd, range: settings.aqua.rangeM * 100 },
    parts: { onHit: "none", projectile: water ? fxAsset(water).slice(0, 160) : "none", muzzle: water ? fxAsset(water).slice(0, 160) : "none" } });
  aquaDef.at = Date.now(); aquaDef.errs = []; aquaDef.ok = false; aquaDef.used = "";
  // เกมไม่รับเอฟเฟกต์ / ไอคอน = ลองแบบไม่มี (คาถายังใช้รดน้ำได้ · สายน้ำขึ้นที่ต้นตอนโดน) · สุดท้ายลองแบบเรียบ
  const tries = settings.aqua.plain ? [["", false]] : fx ? [[fx, true], ["", true], ["", false]] : [["", true], ["", false]];
  for (const [water, icon] of tries) {
    try {
      def(water, icon);
      try { if (typeof Pvp !== "undefined" && Pvp.setSpellDamage) Pvp.setSpellDamage(AQUA_ID, 0); } catch { /* ไม่เป็นไร */ }
      aquaDef.ok = true; aquaDef.used = settings.aqua.plain ? `${base} แบบเรียบ` : `${base} · น้ำ ${water ? "มี" : "ไม่มี"} · ไอคอน ${icon ? "มี" : "ไม่มี"}`;
      setTimeout(aquaRefresh, 2000);
      return true;
    } catch (e) {
      const m = String((e && e.message) || e).slice(0, 200);
      aquaDef.errs.push(`${water ? "มีน้ำ" : "ไม่มีน้ำ"}/${icon ? "มีไอคอน" : "ไม่มีไอคอน"}: ${m}`);
      console.error(`[${RES}] Aguamenti define failed (fx ${water ? "on" : "off"}, icon ${icon ? "on" : "off"}): ${m}`);
    }
  }
  return false;
}
/** v3.28.1 คาถาที่เพิ่งสร้างเริ่มแบบล็อก: ให้ Portkey_Skills ส่งสิทธิ์คาถาให้คนที่ออนไลน์อยู่ใหม่ */
function aquaRefresh() {
  const sk = skillsApi(); if (!sk || typeof sk.refresh !== "function") return;
  for (const p of onlinePlayers()) { try { sk.refresh(p); } catch { /* ไม่เป็นไร */ } }
}
function skillsApi() { try { const s = Exports.get("Portkey_Skills", "api"); return s && typeof s.grant === "function" ? s : null; } catch { return null; } }
/** ให้คาถาผู้เล่น (ตั้งค่า ให้ทุกคน) · ผ่าน Portkey_Skills ที่คุมว่าใครมีคาถาอะไร */
function giveAqua(player) {
  if (!settings.aqua.on || !settings.aqua.giveAll) return "";
  const sk = skillsApi(); if (!sk) return "ไม่มี Portkey_Skills";
  try { if (sk.has(player, "spell", "aguamenti")) return ""; const e = sk.grant(player, "spell", "aguamenti"); return e || ""; } catch (e) { return String((e && e.message) || e); }
}
/** v3.28.1 ให้คาถาคนที่ยังไม่มี ทุก 20 วินาที (ตอนเพิ่งเข้าเกมยังไม่ได้เลือกตัวละคร จึงให้ครั้งเดียวไม่พอ) */
let aquaGiveAt = 0;
function giveAquaAll(now) {
  if (now - aquaGiveAt < 20000) return; aquaGiveAt = now;
  for (const p of onlinePlayers()) giveAqua(p);
}
/** ร่ายคาถาใส่ต้น: ใช้จุดที่เกมบอกว่าเล็งโดน ถ้าไม่มี ใช้แนวที่เล็ง (ตั้งแต่ปลายไม้ ไปตามทิศกล้อง) */
// v3.25.0 ร่ายแล้วไม่โดนต้นไหน = บอกเหตุผล (เดิมเงียบ) · เว้น 4 วินาทีต่อคน ไม่ให้ขึ้นรัว
const aquaMissAt = new Map();
function aquaMiss(player, now) {
  const k = acctKey(player) || String(player && player.id); if ((aquaMissAt.get(k) || 0) > now - 4000) return; aquaMissAt.set(k, now);
  const me = acctKey(player), all = settings.aqua.who === "all";
  const dry = plantsData.list.filter((p) => p.point && thirsty(p, now));
  const mine = dry.filter((p) => all || p.owner === me);
  toast(player, !dry.length ? "💧 ยังไม่มีต้นที่ต้องรดน้ำตอนนี้" : !mine.length ? "💧 ต้นที่ต้องรดน้ำตอนนี้เป็นของคนอื่น รดได้เฉพาะต้นของตัวเอง" : `💧 ไม่โดนต้นที่ต้องรดน้ำ เล็งที่ต้นที่ขึ้น 💧 ในระยะ ${settings.aqua.rangeM} ม.`, false);
}
function aquaTarget(player, cast, now) {
  const me = acctKey(player), range = settings.aqua.rangeM * 100;
  const all = settings.aqua.who === "all", cand = plantsData.list.filter((p) => (all || p.owner === me) && p.point && thirsty(p, now));
  if (!cand.length) return null;
  const w = (cast && cast.wand) || posOf(player) || { x: 0, y: 0, z: 0 };
  const pt = cast && cast.target && cast.target.point;
  let best = null, bd = Infinity;
  if (pt && Number.isFinite(pt.x)) for (const p of cand) { const d = Math.hypot(p.x - pt.x, p.y - pt.y, (p.z - pt.z) * 0.5); if (d <= 250 && d < bd) { bd = d; best = p; } }
  if (!best && cast && Number.isFinite(Number(cast.aimYaw))) {
    const yr = (Number(cast.aimYaw) * Math.PI) / 180, fx = Math.cos(yr), fy = Math.sin(yr);
    for (const p of cand) {
      const dx = p.x - w.x, dy = p.y - w.y, along = dx * fx + dy * fy, side = Math.abs(dx * fy - dy * fx);
      if (along < -50 || along > range || side > 120 + along * 0.08 || Math.abs(p.z - w.z) > 400) continue;
      if (along < bd) { bd = along; best = p; }
    }
  }
  return best;
}
if (typeof Events !== "undefined" && Events.on) Events.on("playerSpellCast", (player, spell, cast) => {
  if (String(spell || "").toLowerCase() !== AQUA_ID.toLowerCase()) return;
  try {
    const now = Date.now(), p = aquaTarget(player, cast, now);
    if (!p) return aquaMiss(player, now);
    const r = waterPot(player, p.point.id, now);
    const pt0 = p.point ? pointById(p.point.id) : null, cs0 = pt0 ? canOf(pt0) : null, b0 = pt0 ? basePose(pt0) : null;
    const rained = typeof r === "number" && cs0 && cs0.style === "rain" && b0 && playRain({ x: b0.x, y: b0.y, z: b0.z, yaw: b0.yaw || 0, areaId: b0.areaId, potFrame: true }, cs0.rain, null, {});   // v3.13.0 🧪
    const fx = aquaFx(); if (fx && !rained) fxOnce(fx, { x: p.x, y: p.y, z: p.z + 60, areaId: p.areaId, pitch: -60 }, 1, 3);
    if (typeof r === "number") toast(player, `💧 รดน้ำแล้ว ${r} ต้น`, true);
    log("farmWater", player, null, { by: "spell", n: typeof r === "number" ? r : 0 });
  } catch (e) { console.error(`[${RES}] Aguamenti cast failed: ${e && e.message}`); }
});
// v3.11.0 รดน้ำ: every = นาทีระหว่างรอบ · win = นาทีที่ให้รดหลังถึงรอบ (เลยแล้วต้นตาย ทั้งต้นที่โตอยู่และสุกแล้ว)
function cleanWater(w) { w = w || {}; return { on: !!w.on, every: num(w.every, 1, 600, 5), win: num(w.win, 1, 600, 3) }; }
const waterOf = (t) => (t && t.water && t.water.on ? t.water : null);
const thirsty = (p, now) => { const w = waterOf(typeById(p.type)); return !!(w && p.wDue && (now || Date.now()) >= p.wDue); };
const growStages = (t) => Math.max(1, t.stages.length - 1);     // จำนวนขั้นที่ต้องโต (ไม่นับโตเต็มที่)
const stageMs = (t, s) => (s < growStages(t) ? Math.max(0, Number((t.stages[s] || {}).sec) || 0) * 1000 : 0);
// v2.3.4 ความสามารถปุ๋ยที่ติดอยู่กับต้น (จำไว้ตอนปลูก แก้ปุ๋ยทีหลังไม่กระทบต้นเดิม)
const plantAb = (p) => (p && p.fert && p.fert.ab) || (p && p.fert && Number(p.fert.mult) !== 1 && p.fert.mult ? { yield: Number(p.fert.mult) } : {});
const plantStageMs = (p, t, s) => Math.round(stageMs(t, s) * (1 - Math.min(90, Math.max(0, Number(plantAb(p).speed) || 0)) / 100));
const keepMs = (p) => (settings.ripeGoneMin + (Number(plantAb(p).keep) || 0)) * 60000;
function stageModel(t, s) { for (let i = Math.min(s, t.stages.length - 1); i >= 0; i--) if ((t.stages[i] || {}).model) return t.stages[i].model; for (const st of t.stages) if (st.model) return st.model; return ""; }
const stageScale = (t, s) => num((t.stages[Math.min(s, t.stages.length - 1)] || {}).scale, 0.05, 10, 1);

// สร้างชนิดพืชจากพืชในเกม (ครั้งแรกที่ย้ายไปฝั่ง "อนุญาต") + ไอเท็มเมล็ด/ผลผลิตในกระเป๋า
function typeFromGame(gp) {
  const fam = famByKey(gp.key);
  const id = gameKeyId(gp.key);
  const models = fam ? fam.stages.filter(Boolean) : [];
  const n = Math.max(2, models.length);
  const growN = n - 1, each = Math.round((30 * 60) / growN);
  const stages = Array.from({ length: n }, (_, i) => ({ model: models[i] || models[models.length - 1] || "", scale: 1, sec: i < growN ? each : 0 }));
  const name = fam ? fam.th : gp.key;
  const seed = `seed_${id}`, crop = `herb_${id}`;
  const b = bag();
  b.ensureItem(seed, { label: `เมล็ด${name}`, icon: "🌱", category: "farm", desc: `ปลูกที่จุดปลูก (เดินไปที่กระถางแล้วกด F)` });
  b.ensureItem(crop, { label: gp.yieldName || name, icon: "🌿", image: gp.yieldImage || "", category: "farm" });
  return cleanType({ name, enabled: true, size: gp.size, seed, seedImage: "", yieldImage: gp.yieldImage || "", stages, yields: [{ itemId: crop, min: 1, max: 3 }],
    seedReturnPct: 30, maxPerPlayer: 10, harvestClip: "", label: { frame: "", image: "" } }, { id, gameKey: gp.key });
}

// ---------------------------------------------------------------------
// จุดปลูก: ผูกกับพร็อพ (propId) หรือมีโมเดลของตัวเอง (กระถางเก่าจาก v1.2.0)
// ช่องปลูกแยกตามขนาด slots = { s: [...], m: [...], l: [...] } แต่ละช่อง { u, r, f, rot, types: null | [typeId] }
// ---------------------------------------------------------------------
const pointById = (id) => pointsData.list.find((x) => x.id === id) || null;
function cleanSlot(s) { s = s || {}; return { u: int(s.u, -500, 1000, 30), r: int(s.r, -1000, 1000, 0), f: int(s.f, -1000, 1000, 0), rot: int(s.rot, -360, 360, 0), types: Array.isArray(s.types) ? s.types.filter((x) => typeof x === "string").slice(0, 50) : null }; }
function defaultSlots() {
  return {
    s: [{ r: -18, f: 18 }, { r: 18, f: 18 }, { r: -18, f: -18 }, { r: 18, f: -18 }].map(cleanSlot),
    m: [{ r: -20, f: 0 }, { r: 20, f: 0 }].map(cleanSlot),
    l: [{ r: 0, f: 0 }].map(cleanSlot),
  };
}
function cleanSlots(sl) { const out = {}; for (const z of SIZES) out[z] = (Array.isArray((sl || {})[z]) ? sl[z] : []).slice(0, 16).map(cleanSlot); return out; }
// ตำแหน่งฐานของจุด (ตามพร็อพ ณ ตอนนี้)
// v3.5.0 กระถางที่ใช้แม่แบบนี้ ใกล้ผู้เล่นที่สุด (ในพื้นที่เดียวกัน ไม่เกิน 10 ม.)
function nearTplPoint(player, tp) {
  const at = posOf(player); if (!at) return null;
  let best = null, bd = 1000;
  for (const pt of pointsData.list) {
    if (pt.temp || pt.tpl !== tp.id) continue;
    const b = basePose(pt) || pt; if ((b.areaId || pt.areaId || "Overland") !== at.areaId) continue;
    const d = Math.hypot(b.x - at.x, b.y - at.y, b.z - (at.z - FEET));
    if (d <= bd) { bd = d; best = pt; }
  }
  return best;
}
function basePose(pt) {
  if (pt.propId && props()) {
    let pr = null; try { pr = props().get(pt.propId); } catch { pr = null; }
    if (!pr) return null;
    return { x: pr.x, y: pr.y, z: pr.z, yaw: pr.yaw || 0, areaId: pr.areaId || "Overland", model: pr.model, name: pr.name };
  }
  if (pt.propId) return { x: pt.x, y: pt.y, z: pt.z, yaw: pt.yaw || 0, areaId: pt.areaId || "Overland" };   // Props ยังไม่เปิด: ใช้ตำแหน่งล่าสุด
  return { x: pt.x, y: pt.y, z: pt.z, yaw: pt.yaw || 0, areaId: pt.areaId || "Overland" };
}
// จุดกลางของทุกช่องปลูก (f หน้า/หลัง · r ซ้าย/ขวา) เทียบกับจุดหมุนของกระถาง
function slotsMid(slots) {
  let n = 0, f = 0, r = 0;
  for (const z of SIZES) for (const sl of (slots && slots[z]) || []) { f += Number(sl.f) || 0; r += Number(sl.r) || 0; n++; }
  return n ? { f: f / n, r: r / n } : { f: 0, r: 0 };
}
function slotPos(base, slot) {
  const yaw = ((base.yaw || 0) * Math.PI) / 180, c = Math.cos(yaw), s = Math.sin(yaw);
  return { x: base.x + slot.f * c - slot.r * s, y: base.y + slot.f * s + slot.r * c, z: base.z + slot.u, yaw: (base.yaw || 0) + (slot.rot || 0), areaId: base.areaId };
}
// v2.3.1 ขอบเขตต้นไม้ (สี่เหลี่ยมแบนบนพื้น) เทียบกับจุดกลางกระถาง: f หน้า/หลัง · r ซ้าย/ขวา
const FOOT_R = { s: 15, m: 25, l: 40 };
function areaOf(slots) {
  let f0 = Infinity, f1 = -Infinity, r0 = Infinity, r1 = -Infinity, u = Infinity;
  for (const z of SIZES) for (const sl of (slots && slots[z]) || []) {
    const R = FOOT_R[z];
    f0 = Math.min(f0, sl.f - R); f1 = Math.max(f1, sl.f + R); r0 = Math.min(r0, sl.r - R); r1 = Math.max(r1, sl.r + R); u = Math.min(u, sl.u || 0);
  }
  if (!Number.isFinite(f0)) return { f0: -40, f1: 40, r0: -40, r1: 40, u: 0 };
  return { f0: Math.round(f0), f1: Math.round(f1), r0: Math.round(r0), r1: Math.round(r1), u: Math.round(u) };
}
const isGround = (pt) => !!pt && !pt.propId && !isGamePath(pt.model);
// v1.4.4 ปรับตามชนิดพืช: เลื่อน/หมุน/ย่อขยาย เพิ่มจากตำแหน่งช่อง (ทุกช่องของจุดขยับเท่ากัน)
function cleanAdj(a) { a = a || {}; return { u: int(a.u, -500, 500, 0), r: int(a.r, -500, 500, 0), f: int(a.f, -500, 500, 0), rot: int(a.rot, -360, 360, 0), scale: Math.round(num(a.scale, 0.1, 5, 1) * 100) / 100 }; }
const adjEmpty = (a) => !a.u && !a.r && !a.f && !a.rot && a.scale === 1;
function cleanAdjMap(m) {
  const out = {};
  if (m && typeof m === "object") for (const [k, v] of Object.entries(m).slice(0, 200)) { if (k.length > 64) continue; const c = cleanAdj(v); if (!adjEmpty(c)) out[k] = c; }
  return out;
}
const adjOf = (pt, typeId) => (pt && pt.adj && pt.adj[typeId]) || null;
const withAdj = (slot, a) => (a ? { u: slot.u + a.u, r: slot.r + a.r, f: slot.f + a.f, rot: (slot.rot || 0) + a.rot } : slot);
const plantsAt = (pt) => plantsData.list.filter((p) => p.point && p.point.id === pt.id);
// v2.0.0 กระถางล็อก: ปลูก 1 ชนิด 1 ครั้ง จนกว่าจะเก็บเกี่ยวหมด
function sizeInUse(pt) { const p = plantsAt(pt)[0]; return p ? p.point.size : ""; }
function slotAllows(slot, t) { return t.size && (!slot.types || !slot.types.length || slot.types.includes(t.id)); }
function freeSlots(pt, t) {
  if (pt.paused || plantsAt(pt).length) return [];   // v2.4.0 ⏸ ปิดจุดชั่วคราว: ปลูกใหม่ไม่ได้ ต้นเดิมโตและเก็บได้
  return (pt.slots[t.size] || []).map((s, i) => ({ s, i })).filter(({ s }) => slotAllows(s, t));
}
const hasFree = (pt) => !pt.paused && !plantsAt(pt).length && SIZES.some((z) => (pt.slots[z] || []).length);

// ---------------------------------------------------------------------
// การเติบโต v2.0.0: นับเวลาอย่างเดียว (ไม่มีขั้นตอนดูแล ต้นไม่ตาย)
// ต้นหนึ่ง: stage, stageAt (เวลาที่เริ่มขั้นนี้), ripe, ripeAt
// ---------------------------------------------------------------------
function advance(p, now) {
  const t = typeById(p.type);
  const out = { gone: false, changed: false };
  if (!t) { out.gone = true; return out; }
  for (let guard = 0; guard < 60; guard++) {
    if (p.ripe) { if (now >= p.ripeAt + keepMs(p)) out.gone = true; return out; }
    const end = p.stageAt + plantStageMs(p, t, p.stage);
    if (end > now) return out;
    p.stage++; p.stageAt = end; out.changed = true;
    if (p.stage >= growStages(t)) { p.stage = growStages(t); p.ripe = true; p.ripeAt = end; }
  }
  return out;
}
// ข้อมูลสำหรับป้าย: total = เวลาโตทั้งหมด, done = ขั้นที่ผ่านมาแล้ว, from = เริ่มขั้นนี้ตอนไหน, cur = เวลาของขั้นนี้
function growInfo(p) {
  const t = typeById(p.type);
  if (!t) return { total: 0, done: 0, cur: 0, from: null, ripe: false, stage: 0, stages: 1 };
  let total = 0, done = 0;
  for (let s = 0; s < growStages(t); s++) { const ms = plantStageMs(p, t, s); total += ms; if (s < p.stage) done += ms; }
  return { total, done, cur: p.ripe ? 0 : plantStageMs(p, t, p.stage), from: p.ripe ? null : p.stageAt, ripe: !!p.ripe, stage: Math.min(p.stage + 1, growStages(t)), stages: growStages(t) };
}

// ---------------------------------------------------------------------
// วัตถุในโลก
// ---------------------------------------------------------------------
let warnedWO = false;
function worldObject(key, model, opts, areaId) {
  if (typeof WorldObject === "undefined") { if (!warnedWO) { warnedWO = true; console.error(`[${RES}] WorldObject API not found: plants cannot be shown`); } return null; }
  if (!isGamePath(model)) return null;
  try {
    const o = WorldObject.create(key, model, opts);
    try { if (o && areaId && areaId !== "Overland") o.setVirtualWorld(0, areaId); } catch { /* ไม่เป็นไร */ }
    return o;
  } catch (e) { console.warn(`[${RES}] cannot place ${model}: ${e.message}`); return null; }
}
const dropObject = (key) => { try { WorldObject.destroy(key); } catch { /* ไม่มีอยู่แล้ว */ } };
const plantKey = (p) => `${RES}-plant-${p.id}`;
const ownPotKey = (pt) => `${RES}-pot-${pt.id}`;
function showPlant(p) {
  const t = typeById(p.type); if (!t) return;
  const a = p.point ? adjOf(pointById(p.point.id), p.type) : null;
  worldObject(plantKey(p), stageModel(t, p.stage), { x: p.x, y: p.y, z: p.z, yaw: p.yaw || 0, scale: stageScale(t, p.stage) * (p.dead ? 0.85 : 1) * (a ? a.scale : 1), collision: false, streamRange: 15000 }, p.areaId);
}
function showOwnPot(pt) { if (!pt.propId && isGamePath(pt.model)) worldObject(ownPotKey(pt), pt.model, { x: pt.x, y: pt.y, z: pt.z, yaw: pt.yaw || 0, scale: num(pt.scale, 0.05, 10, 1), collision: true, streamRange: 20000 }, pt.areaId); }
// วางต้นให้ตรงช่องของจุด (เรียกตอนพร็อพย้าย / แก้ช่อง)
function placeOnPoint(p) {
  if (!p.point) return false;
  const pt = pointById(p.point.id); if (!pt) return false;
  const base = basePose(pt); if (!base) return false;
  const slot = (pt.slots[p.point.size] || [])[p.point.slot]; if (!slot) return false;
  const at = slotPos(base, withAdj(slot, adjOf(pt, p.type)));
  const moved = Math.abs(at.x - p.x) > 1 || Math.abs(at.y - p.y) > 1 || Math.abs(at.z - p.z) > 1 || Math.abs((at.yaw || 0) - (p.yaw || 0)) > 0.5 || at.areaId !== p.areaId;
  Object.assign(p, { x: at.x, y: at.y, z: at.z, yaw: at.yaw, areaId: at.areaId });
  return moved;
}

// ---------------------------------------------------------------------
// เอฟเฟกต์ของเกม (Fx / Niagara) + บัวรดน้ำลอย (v2.0.0)
// ---------------------------------------------------------------------
let fxSeq = 0, warnedFx = false, fxCache = null;
const fxOk = () => typeof Fx !== "undefined" && Fx && typeof Fx.create === "function";
const vec3 = (x, y, z) => { try { if (typeof Vector3 === "function") return new Vector3(x, y, z); } catch { /* ใช้แบบ object */ } return { x, y, z }; };
// v2.7.1 ค่าหมุนตามโหมดที่ตั้งใน Portkey_Props (เดิมส่ง pitch,yaw,roll ตรงๆ ถ้าเกมอ่านลำดับอื่น วงทองจะหมุนบัวแนวตั้งแทนแนวนอน)
const rot3 = (pitch, yaw, roll) => { try { const p = props(); if (p && typeof p.rot === "function") return p.rot(pitch, yaw, roll); } catch { /* ใช้แบบเดิม */ } return vec3(pitch, yaw, roll); };
/** รายการเอฟเฟกต์ของเกม [{ cat, name, path }] */
function fxCatalog() {
  if (fxCache && fxCache.length) return fxCache;
  const out = [];
  try {
    const raw = fxOk() && typeof Fx.catalog === "function" ? Fx.catalog() : null;
    const push = (cat, x) => { if (!x) return; const path = typeof x === "string" ? x : x.path || x.asset || ""; if (!isFxPath(path)) return; out.push({ cat: String(cat || x.category || x.cat || "other").toLowerCase(), name: String((typeof x === "object" && (x.name || x.label)) || shortPath(path)), path }); };
    const walk = (cat, v) => { if (Array.isArray(v)) v.forEach((x) => (x && (x.items || x.effects) ? walk(x.category || x.name || cat, x.items || x.effects) : push(cat, x))); else if (v && typeof v === "object") { if (v.path) push(cat, v); else for (const [k, x] of Object.entries(v)) walk(k, x); } };
    walk("", raw);
  } catch (e) { console.warn(`[${RES}] Fx.catalog failed: ${e.message}`); }
  fxCache = out;
  return out;
}
const shortPath = (p) => String(p || "").split("/").pop().split(".")[0];
// แยกเป็นคำ (NS_WaterSplash → ns, water, splash) กันคำที่อยู่ข้างในคำอื่น
const fxWords = (x) => (x.name + " " + x.path).replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().split(/[^a-z]+/);
/** สายน้ำอัตโนมัติ: ชื่อที่เกี่ยวกับน้ำ (aguamenti / pour / splash / water) */
function autoWaterFx() {
  const list = fxCatalog();
  const score = (x) => { const w = fxWords(x); return w.includes("aguamenti") ? 4 : w.some((v) => /^(pour|pouring|stream|sprinkle|watering)$/.test(v)) ? 3 : w.includes("water") && w.some((v) => /^(splash|drip|drops|spray|fall)$/.test(v)) ? 2 : w.includes("water") ? 1 : 0; };
  let best = null, bs = 0;
  for (const x of list) { const s = score(x); if (s > bs) { bs = s; best = x; } }
  return best ? best.path : "";
}
function spawnFx(key, path, at, opts) {
  if (!fxOk()) { if (!warnedFx) { warnedFx = true; console.error(`[${RES}] Fx API not found: effects need a newer ArcaneMP`); } return null; }
  if (!isFxPath(path)) return null;
  try {
    const e = Fx.create(key, path, { x: at.x, y: at.y, z: at.z, yaw: at.yaw || 0, ...(at.pitch ? { pitch: at.pitch, roll: 0 } : {}), scale: opts.scale || 1, ttl: opts.ttl, streamRange: 15000 });
    if (at.pitch && e) { try { e.rotation = rot3(at.pitch, at.yaw || 0, 0); } catch { /* ArcaneMP บางรุ่นเอียงเอฟเฟกต์ไม่ได้ */ } }
    try { if (e && at.areaId && at.areaId !== "Overland" && typeof e.setVirtualWorld === "function") e.setVirtualWorld(0, at.areaId); } catch { /* ไม่เป็นไร */ }
    return e;
  } catch (err) { console.warn(`[${RES}] cannot play effect ${path}: ${err.message}`); return null; }
}
const dropFx = (key) => { try { if (fxOk() && typeof Fx.destroy === "function") Fx.destroy(key); } catch { /* หมดเวลาไปแล้ว */ } };
const fxOnce = (path, at, scale, ttl) => spawnFx(`${RES}-fx-${(fxSeq++).toString(36)}${Date.now().toString(36)}`, path, at, { scale: scale || 1, ttl: ttl || 6 });

// บัวรดน้ำลอย: เสกโมเดลบัวเหนือกระถาง ค่อย ๆ เอียงหัวลง โยกขึ้นลงเบา ๆ มีสายน้ำ แล้วหายไป
// (ขยับด้วยการส่งตำแหน่งใหม่ทุก 0.1 วินาที อาจกระตุกบ้าง)
const cans = new Map();
// v2.2.0 ตำแหน่งบัวเทียบกับกระถาง: แกน f ชี้จากกลางกระถางไปหาคนปลูก (ไม่ขึ้นกับการหมุนของพร็อพ)
// บัวลอยฝั่งคนปลูกเสมอ และหันหัวบัวเข้ากลางกระถาง
function canPose(pot, from, off) {
  const o = { ...SETTINGS_DEFAULT.can.off, ...(off || {}) };
  // v2.7.8 ปลูกจริง (pot.potFrame) = ผูกกับทิศของกระถาง ไม่ขึ้นกับว่าคนปลูกยืนทางไหน
  // (หน้าต่างตั้งค่า: กระถางตัวอย่างหันหน้าเข้าหาคนตั้ง ทิศกระถางกับทิศคนจึงเป็นทิศเดียวกัน ค่าที่ตั้งไว้ใช้ได้เลย)
  let fx = from && !pot.potFrame ? from.x - pot.x : 0, fy = from && !pot.potFrame ? from.y - pot.y : 0, L = Math.hypot(fx, fy);
  if (L < 1) { const y = ((pot.yaw || 0) * Math.PI) / 180; fx = Math.cos(y); fy = Math.sin(y); L = 1; }
  fx /= L; fy /= L;
  const rx = -fy, ry = fx;
  const x = pot.x + fx * o.f + rx * o.r, y = pot.y + fy * o.f + ry * o.r;
  const face = (Math.atan2(pot.y - y, pot.x - x) * 180) / Math.PI;   // หันเข้ากลางกระถาง
  return { x, y, z: pot.z + o.u, yaw: face + o.rot, fx, fy };
}
function waterAt(P, c) {
  const w = c.w || waterDefault(c.off, c.fxU, c.fxF), yr = ((P.yaw || 0) * Math.PI) / 180, cs = Math.cos(yr), sn = Math.sin(yr);
  return { x: P.x + cs * w.f - sn * w.r, y: P.y + sn * w.f + cs * w.r, z: P.z + w.u, yaw: (P.yaw || 0) + (w.rot || 0), pitch: -(w.tilt || 0) };
}
// v3.13.0 🧪 ฝนของเกม: วางกระถางเกม (Herbology ของ ArcaneMP) ซ้อนที่กระถาง → สั่งปลูก (ฝนตก) → fert = ใส่ปุ๋ยต่อ → เอาออกเองตามวินาที
//   ทุกคนใกล้ๆ เห็น (เป็นของเซิร์ฟ) · ไม่มี Herbology = คืน false ให้ไปใช้บัวแทน
const rainLive = new Map();   // uid → timer
function herbOk() { return typeof Herbology !== "undefined" && Herbology && typeof Herbology.place === "function"; }
function rainPose(pos, rain, from) {
  const o = rain || RAIN_DEFAULT;
  let fx = from && !pos.potFrame ? from.x - pos.x : 0, fy = from && !pos.potFrame ? from.y - pos.y : 0, L = Math.hypot(fx, fy);
  if (L < 1) { const y = ((pos.yaw || 0) * Math.PI) / 180; fx = Math.cos(y); fy = Math.sin(y); L = 1; }
  fx /= L; fy /= L;
  return { x: pos.x + fx * o.f - fy * o.r, y: pos.y + fy * o.f + fx * o.r, z: pos.z + o.u };
}
function playRain(pos, rain, from, opts) {
  if (!herbOk()) return false;
  opts = opts || {};
  const r = cleanRain(rain), P = rainPose(pos, r, from), opt = {};
  if (pos.areaId && pos.areaId !== "Overland") opt.map = pos.areaId;
  let uid = 0;
  try { uid = Herbology.place(r.size, P.x, P.y, P.z, { ...opt, hideReadyIcon: true }) || 0; } catch (e) { console.warn(`[${RES}] rain place failed: ${e.message}`); uid = 0; }
  if (!uid) return false;
  clearTimeout(rainLive.get(uid));
  try { Herbology.plant(uid, r.plant, 0); } catch (e) { console.warn(`[${RES}] rain plant failed: ${e.message}`); }
  const fert = opts.fert ? String(opts.fert) : "";
  if (fert) setTimeout(() => { try { Herbology.fertilize(uid, fert); } catch { /* ไม่เป็นไร */ } }, 1200);
  const sec = Math.max(r.sec, opts.sec || 0);
  rainLive.set(uid, setTimeout(() => { rainLive.delete(uid); try { Herbology.remove(uid); } catch { /* ไม่เป็นไร */ } }, sec * 1000));
  return uid;
}
/** กระถางฟาร์มที่ใกล้ที่สุด (จุดหมุนของกระถาง) ภายใน maxCm · ไม่มี = null */
function nearPotBase(at, maxCm, withPt) {
  let best = null, bd = maxCm, bp = null;
  for (const q of pointsData.list) {
    const bq = basePose(q); if (!bq) continue;
    if ((bq.areaId || "Overland") !== (at.areaId || "Overland")) continue;
    const d = Math.hypot(bq.x - at.x, bq.y - at.y); if (d < bd) { bd = d; best = bq; bp = q; }
  }
  const out = best ? { x: best.x, y: best.y, z: best.z, yaw: best.yaw || 0, areaId: best.areaId, potFrame: true } : null;
  return withPt ? { base: out, pt: bp } : out;   // v3.18.0 withPt = คืนจุดปลูกด้วย (ใช้แบบรดน้ำของแม่แบบนั้น)
}
/** ท่าตัวละครตามแบบรดน้ำของบัวนี้ */
const styleClip = (cs) => (cs && cs.style === "rain" ? { clip: (cs.rain && cs.rain.clip) || "", sec: (cs.rain && cs.rain.clipSec) || 3 } : { clip: (cs && cs.clip) || "", sec: (cs && cs.clipSec) || 3 });
function playCan(pos, cfg, from, opts) {
  const c = { ...SETTINGS_DEFAULT.can, ...(cfg || settings.can || {}) };
  opts = opts || {};
  const id = opts.id || `${RES}-can-${(fxSeq++).toString(36)}${Date.now().toString(36)}`;
  const area = pos.areaId || "Overland";
  const job = { obj: null, fx: "", timer: null, end: null, fxTimer: null, pose: null, c, pos, from, area, water: "" };
  cans.set(id, job);
  const place = () => { job.pose = canPose(job.pos, job.from, job.c.off); return job.pose; };
  place();
  if (c.model) job.obj = worldObject(id, c.model, { x: job.pose.x, y: job.pose.y, z: job.pose.z, yaw: job.pose.yaw, scale: c.scale, collision: false, streamRange: 15000, ...(opts.loop ? {} : { ttl: c.sec + 3 }) }, area);
  job.water = opts.water !== undefined ? opts.water : c.fx || autoWaterFx();
  // v2.3.3 สายน้ำผูกกับบัว: ตำแหน่ง/หมุน/เอียง เทียบกับบัวตอนเอียงรดน้ำ
  const spray = () => {
    if (!job.water || !cans.has(id)) return;
    const W = waterAt(job.pose, job.c);
    const k = `${id}-w${(fxSeq++).toString(36)}`;
    if (spawnFx(k, job.water, { ...W, areaId: area }, { scale: job.c.fxScale, ttl: opts.loop ? 4 : Math.max(0.5, c.sec - 0.4) })) {
      if (job.fx) dropFx(job.fx);
      job.fx = k;
    }
  };
  if (opts.loop || !job.obj) spray(); else setTimeout(spray, 650);   // รอบัวเอียงลงก่อนแล้วน้ำค่อยไหล
  if (opts.loop) job.fxTimer = setInterval(spray, 3500);
  job.respray = spray;
  job.replace = place;
  const t0 = Date.now(), ms = c.sec * 1000;
  if (job.obj) job.timer = setInterval(() => {
    const e = Date.now() - t0;
    const k = opts.loop ? 1 : Math.min(1, e / 700, Math.max(0, (ms - e) / 500));   // เอียงลงตอนเริ่ม · เอียงกลับก่อนหาย
    const P = job.pose;
    try { job.obj.position = vec3(P.x, P.y, P.z + Math.sin(e / 300) * 4); job.obj.rotation = rot3(-job.c.tilt * k, P.yaw, (Number(job.c.roll) || 0) * k); } catch { clearInterval(job.timer); job.timer = null; }
  }, 100);
  if (!opts.loop) job.end = setTimeout(() => stopCan(id), ms + 200);
  return { id, water: job.water, job };
}
const SAMPLE_POT = "/Game/Gameplay/Sanctuary/Meshes/Props/SM_Sanc_PlantingPotMedium_01A.SM_Sanc_PlantingPotMedium_01A";
// รายการเอฟเฟกต์น้ำสำหรับปุ่ม ◀ ▶ (ตัวที่ตั้งไว้ก่อน แล้วตามคะแนนชื่อ)
function waterFxList(cur) {
  const words = (x) => fxWords(x);
  const score = (x) => { const w = words(x); return w.includes("aguamenti") ? 4 : w.some((v) => /^(pour|pouring|stream|sprinkle|watering)$/.test(v)) ? 3 : w.includes("water") ? 2 : w.some((v) => /^(splash|drip|drops|spray|rain)$/.test(v)) ? 1 : 0; };
  const list = fxCatalog().map((x) => ({ p: x.path, s: score(x) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).map((x) => x.p);
  const out = [];
  if (cur) out.push(cur);
  for (const p of list) if (!out.includes(p)) out.push(p);
  if (!out.length) { const a = autoWaterFx(); if (a) out.push(a); }
  return out.slice(0, 200);
}
function stopCan(id) { const j = cans.get(id); if (!j) return; clearInterval(j.timer); clearInterval(j.fxTimer); clearTimeout(j.end); dropObject(id); if (j.fx) dropFx(j.fx); cans.delete(id); }

// 👁 ดูเอฟเฟกต์ (แอดมิน): เล่นวนจนกว่าจะกดหยุด · ตรงหน้า หรือ เหนือหัว · ขยาย ×1 ×2 ×5
const fxPreviews = new Map();   // player.id -> { timer, keys }
function stopFxPreview(player) { const j = fxPreviews.get(player.id); if (!j) return; clearInterval(j.timer); for (const k of j.keys) dropFx(k); fxPreviews.delete(player.id); send(player, "pkfarm:mark", null); }

// ---------------------------------------------------------------------
// ตำแหน่ง
// ---------------------------------------------------------------------
function posOf(player) {
  let loc = null, p = null;
  try { loc = player.location(); } catch { /* ยังไม่พร้อม */ }
  try { p = player.position; } catch { /* ยังไม่พร้อม */ }
  const src = p || loc;
  if (!src || typeof src.x !== "number") return null;
  return { x: src.x, y: src.y, z: src.z, yaw: (loc && loc.yaw) || 0, areaId: (loc && loc.areaId) || "Overland" };
}
const FEET = 95;
const dist2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const nearPos = (player, pos, extraCm = 0) => { const at = posOf(player); return !!at && (pos.areaId || "Overland") === at.areaId && Math.hypot(pos.x - at.x, pos.y - at.y, pos.z - (at.z - FEET)) <= reachMaxCm() + 150 + extraCm; };   // v3.19.0 ระยะจากป้าย F ตัวกลาง (ค่ามากสุดของฟาร์ม)
// จุดตรงหน้าผู้เล่น (ใช้ดูตัวอย่าง)
function frontOf(at, cm) { const y = (at.yaw * Math.PI) / 180; return { x: at.x + Math.cos(y) * cm, y: at.y + Math.sin(y) * cm, z: at.z - FEET, yaw: at.yaw + 180, areaId: at.areaId }; }

// ---------------------------------------------------------------------
// ส่งข้อมูลให้ผู้เล่น
// ---------------------------------------------------------------------
function labelFor(t) { const l = (t && t.label) || {}; return { frame: l.frame || settings.frame || "game", image: l.image || "" }; }
/** v3.19.0 ค่าป้าย F ที่ส่งให้เครื่องผู้เล่น: ปุ่ม / ข้อความ / ความสูง / ระยะ แยกตามชนิด + หน้าตา */
function fpState() {
  const P = fpOf("plant"), H = fpOf("harvest"), Wt = fpOf("water"), B = fpOf("bin"), L = H.look || farmLook();
  const shared = !!fpCfg;
  return {
    fpShared: shared,
    keys: { act: P.key, plant: P.key, harvest: H.key, water: Wt.key, bin: B.key },
    plantText: P.text, waterText: Wt.text,
    reachCm: Number(P.rangeM) * 100, reachBy: { plant: Number(P.rangeM) * 100, harvest: Number(H.rangeM) * 100, water: Number(Wt.rangeM) * 100, bin: Number(B.rangeM) * 100 },
    hv: shared ? { ...settings.harvest, text: H.text, style: L.style, hex: L.hex, color: "", ringSz: L.ringSz, ringW: L.ringW, bg: L.bg, bgImage: L.bgImage } : settings.harvest,
    promptScale: shared ? L.scale : settings.prompt.scale, harvestScale: shared ? L.scale : settings.prompt.harvestScale,
    harvestZ: Number(H.zCm), plantZ: Number(P.zCm), waterZ: Number(Wt.zCm),
  };
}
function clientState() {
  const styles = {};
  // v2.8.0 รูปบนป้าย = รูปที่เลือกจากคลัง (คอลัมน์รูปในตารางพืช) · ถ้าไม่เลือก ใช้รูปของไอเท็มผลผลิตแถวแรก
  let bagItems = []; try { bagItems = bag() ? bag().items() : []; } catch { bagItems = []; }
  const itemPic = (id) => ((bagItems.find((i) => i.id === id) || {}).image) || "";
  for (const t of typesData.list) styles[t.id] = { ...labelFor(t), yieldImage: t.yieldImage || itemPic(((t.yields || [])[0] || {}).itemId) || "" };   // v2.9.5 รูปต้นที่เลือกมาก่อน ไม่ได้เลือกใช้รูปไอเท็มผลผลิต
  // กระถาง: free = ว่าง กด F ปลูกได้ · grow = กำลังโต · ripe = โตเต็มที่ทุกต้น กด F ค้างเก็บ
  const pots = [];
  const sizesOn = new Set(typesData.list.filter((t) => t.enabled && t.seed).map((t) => t.size));
  for (const pt of pointsData.list) {
    if (pt.temp) continue;
    const b = basePose(pt); if (!b) continue;
    const inside = plantsAt(pt);
    if (inside.length) { pots.push({ id: pt.id, name: pt.name, x: b.x, y: b.y, z: b.z, areaId: b.areaId, state: inside.every((p) => p.ripe) ? "ripe" : "grow", slots: [] }); continue; }
    if (pt.paused) continue;   // v2.4.0 ⏸ จุดที่ปิดชั่วคราว: ไม่ขึ้นปุ่มปลูก
    const slots = [];
    for (const z of SIZES) { if (!sizesOn.has(z)) continue; for (const sl of pt.slots[z] || []) { const w = slotPos(b, sl); slots.push({ x: Math.round(w.x), y: Math.round(w.y), z: Math.round(w.z) }); } }
    if (slots.length) pots.push({ id: pt.id, name: pt.name, x: b.x, y: b.y, z: b.z, areaId: b.areaId, state: "free", slots });
  }
  const fl = {}; for (const f of settings.ferts || []) if (f.itemId) fl[f.itemId] = f.label || (bag() ? bag().itemLabel(f.itemId) : f.itemId);
  // v3.8.0 ถังหมักปุ๋ย: ว่าง = ปุ่มหมักปุ๋ย · กำลังหมัก = ป้ายเวลา · เสร็จแล้ว = กดค้างเก็บ (ใช้ป้าย/ปุ่มเดียวกับกระถาง)
  const binJobs = [], nowB = Date.now(), fpB = fpOf("bin"), cpText = fpB.text || (settings.compost || COMPOST_DEFAULT).text;
  for (const b of binData.list || []) {
    const fz = b.z + (Number(fpB.zCm) || 0) * num(b.scale, 0.05, 10, 1);   // v3.19.0 ความสูงปุ่ม F ของถังจากตัวกลาง
    pots.push({ id: b.id, name: b.name, x: b.x, y: b.y, z: fz, areaId: b.areaId || "Overland", state: !b.job ? "free" : binReady(b, nowB) ? "ripe" : "grow", slots: [], text: cpText, bin: true });
    if (!b.job) continue;
    const j = b.job, ty = `__bin_${j.out}`, total = Math.max(1, j.readyAt - j.start);
    if (!styles[ty]) styles[ty] = { frame: "magic", image: "", yieldImage: itemPic(j.out) };
    binJobs.push({ id: `${b.id}_job`, type: ty, name: `${fl[j.out] || (bag() ? bag().itemLabel(j.out) : j.out)} (${j.ownerName || "?"})`, pot: b.id, fert: "", x: b.x, y: b.y, z: fz, lz: binLz(b), areaId: b.areaId || "Overland", h: 0,
      total, done: 0, cur: total, from: j.start, ripe: binReady(b, nowB), stage: 1, stages: 1, bin: true });
  }
  return {
    now: Date.now(), potKeys: potKeys(), potPts: potPts(), imageBase: bag() ? bag().imageBase : "/Portkey_Bag/ui/", ...fpState(), styles, pots,
    labelRangeCm: settings.labelRangeM * 100, harvestHoldMs: settings.harvest.holdSec * 1000,
    binLabel: (() => { const l = binLbl(); return { near: l.near, far: l.far, rangeCm: l.rangeM * 100 }; })(),
    labelZ: settings.label.zCm, labelSoil: true, labelScale: settings.label.scale,
    plants: plantsData.list.map((p) => {
      const t = typeById(p.type);
      const w = waterOf(t);   // v3.11.0 ป้ายบอกรดน้ำ: wDue = ถึงรอบ · wEnd = หมดเวลา (ต้นตาย)
      return { id: p.id, type: p.type, name: t ? t.name : "?", pot: p.point ? p.point.id : "", fert: p.fert ? fl[p.fert.itemId] || "" : "", x: p.x, y: p.y, z: p.z, areaId: p.areaId, h: 40 + 60 * (t ? stageScale(t, p.stage) : 1), ...growInfo(p),
        ...(w && p.wDue ? { wDue: p.wDue, wEnd: p.wDue + w.win * 60000 } : {}) };
    }).concat(binJobs),
  };
}
let pushTimer = null;
function pushAll() {
  if (pushTimer) return;
  pushTimer = setTimeout(() => { pushTimer = null; const st = clientState(); for (const pl of onlinePlayers()) send(pl, "pkfarm:state", st); }, 300);
}

// ---------------------------------------------------------------------
// ปลูก v2.0.0: กด F ที่กระถางว่าง → เลือกเมล็ด → เลือกปุ๋ย → สรุป → ปลูก
// ตรวจตามลำดับ มานา > เมล็ด > ปุ๋ย · กดยกเลิกไม่เสียอะไร · กดปลูกจึงหักเมล็ด ปุ๋ย มานา
// ---------------------------------------------------------------------
function createPlant(player, t, pt, slotIdx, fert, now) {
  const s = sessionOf(player);
  const p = { id: newId("p"), type: t.id, owner: acctKey(player), ownerName: s ? s.name : String(player.nickname || ""), x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland",
    point: { id: pt.id, size: t.size, slot: slotIdx }, stage: 0, stageAt: now, ripe: false, plantedAt: now, fert: fert ? { itemId: fert.itemId, mult: fert.mult, ab: clone(fert.ab || {}) } : null };
  { const w = waterOf(t); if (w) p.wDue = now + w.every * 60000; }   // v3.11.0 รอบรดน้ำแรก
  placeOnPoint(p);
  plantsData.list.push(p);
  advance(p, now);
  showPlant(p);
  return p;
}
function removePlant(p, reason) {
  plantsData.list = plantsData.list.filter((x) => x !== p);
  dropObject(plantKey(p));
  save("plants");
  pushAll();
  if (reason) log("farmGone", null, null, { plant: typeById(p.type)?.name || p.type, id: p.id, reason, owner: p.ownerName });
}
function itemViews() {
  const base = bag().imageBase, map = new Map();
  for (const it of bag().items()) map.set(it.id, it);
  return (id, count) => {
    const it = map.get(id) || {};
    const img = it.image ? (/^(https?:|\/|fw:)/.test(it.image) ? it.image : base + it.image) : "";
    return { itemId: id, label: it.label || id, icon: it.icon || "📦", image: img, count };
  };
}
function checkPoint(player, id) {
  const pt = pointById(id); if (!pt) return { msg: "ไม่พบจุดปลูกนี้" };
  const b = basePose(pt); if (!b) return { msg: "ไม่พบกระถางนี้แล้ว" };
  if (!nearPos(player, b, 100)) return { msg: "อยู่ไกลเกินไป เดินเข้าไปใกล้อีกนิด" };
  return { pt, b };
}
// มานาจาก sixski-hud (null = ไม่มีระบบมานา → ปลูกได้โดยไม่ใช้มานา)
function manaOf(player) {
  const st = status();
  if (!st || typeof st.get !== "function") return null;
  let v = null; try { v = Number(st.get(player, "mana")); } catch { v = null; }
  return Number.isFinite(v) ? v : null;
}
function takeMana(player, n) {
  if (n <= 0) return true;
  const st = status();
  if (!st || typeof st.take !== "function") return true;
  try { return st.take(player, "mana", n) !== false; } catch { return false; }
}
const ownedOf = (player, t) => { const acc = acctKey(player); return plantsData.list.filter((p) => p.owner === acc && p.type === t.id).length; };
const ownedAll = (player) => { const acc = acctKey(player); return plantsData.list.filter((p) => p.owner === acc).length; };
// v3.9.0 กลางคืนตามเวลาในเกม (นาฬิกาเดียวกับเคอร์ฟิว) · อ่านเวลาไม่ได้ = ปลูกได้ตามปกติ
const NIGHT_FROM = 18 * 60, NIGHT_TO = 6 * 60;
function gameMinutes() {
  try { const h = host(), m = h && typeof h.gameMinutes === "function" ? h.gameMinutes() : null; if (m !== null && m !== undefined && Number.isFinite(Number(m))) return Math.floor(Number(m)) % 1440; } catch { /* ใช้เวลาของเกมแทน */ }
  try { if (typeof World !== "undefined" && World && Number.isFinite(World.hour)) return (World.hour * 60 + (Number(World.minute) || 0)) % 1440; } catch { /* อ่านไม่ได้ */ }
  return null;
}
function isNight() { const m = gameMinutes(); return m === null || m >= NIGHT_FROM || m < NIGHT_TO; }
// จำนวนที่ปลูกได้จริง + เหตุผลถ้าปลูกไม่ได้
function plantPlan(player, pt, t, fert, mana) {
  const free = freeSlots(pt, t).length;
  const seeds = bag().count(player, t.seed);
  const cost = manaCost(t.size);
  const byMana = mana === null || cost <= 0 ? Infinity : Math.floor(mana / cost);
  const byOwn = t.maxPerPlayer > 0 ? Math.max(0, t.maxPerPlayer - ownedOf(player, t)) : Infinity;
  const byAll = settings.maxPerOwner > 0 ? Math.max(0, settings.maxPerOwner - ownedAll(player)) : Infinity;   // v3.9.0
  const dark = !t.night || isNight();
  const byTotal = settings.maxTotal > 0 ? Math.max(0, settings.maxTotal - plantsData.list.length) : Infinity;
  const ferts = fert ? bag().count(player, fert.itemId) : Infinity;
  const n = dark ? Math.min(free, seeds, byMana, byOwn, byAll, byTotal, ferts) : 0;
  let why = "";
  if (!free) why = "ไม่\u2060สามารถปลูก\nในกระถางนี้";
  else if (!dark) why = "ปลูกได้เฉพาะ\nกลางคืน 18:00-06:00";
  else if (byMana < 1) why = "มานาไม่พอ";
  else if (seeds < 1) why = "ไม่มีเมล็ด";
  else if (byOwn < 1) why = `ปลูกได้สูงสุด\n${t.maxPerPlayer} ต้นต่อคน`;
  else if (byAll < 1) why = `ปลูกรวมได้สูงสุด\n${settings.maxPerOwner} ต้นต่อคน`;
  else if (byTotal < 1) why = "ต้นไม้ใน\nเซิร์ฟเต็มแล้ว";
  else if (fert && ferts < 1) why = "ไม่มีปุ๋ยนี้";
  // v3.5.1 ลงได้ไม่ครบทุกช่อง: บอกสาเหตุจริง (ตัวที่น้อยที่สุด)
  let lim = "";
  if (n >= 1 && n < free) {
    if (seeds === n) lim = `มีเมล็ด ${seeds} เมล็ด`;
    else if (byOwn === n) lim = `ปลูกได้สูงสุด ${t.maxPerPlayer} ต้นต่อคน ปลูกอยู่ ${ownedOf(player, t)}`;
    else if (byAll === n) lim = `ปลูกรวมทุกชนิดได้ ${settings.maxPerOwner} ต้นต่อคน ปลูกอยู่ ${ownedAll(player)}`;
    else if (byMana === n) lim = `มานาพอปลูก ${byMana} ต้น`;
    else if (byTotal === n) lim = `ต้นไม้ในเซิร์ฟใกล้เต็ม (สูงสุด ${settings.maxTotal} ต้น)`;
    else if (ferts === n) lim = `มีปุ๋ย ${ferts} ถุง`;
  }
  return { n: Math.max(0, n), free, seeds, cost, why, lim };
}
function fertViews(player) {
  const view = itemViews();
  return (settings.ferts || []).filter((f) => f.itemId).map((f) => {
    const v = view(f.itemId, bag().count(player, f.itemId));
    if (f.image) v.image = /^(https?:|\/|fw:)/.test(f.image) ? f.image : bag().imageBase + f.image;
    return { ...v, label: f.label || v.label, mult: f.mult, ab: f.ab || {}, abText: abText(f.ab) };
  });
}
onClient("pkfarm:open", (player, d) => {
  if (!bag() || !d) return;
  if (isBinId(d.id)) return binOpen(player, String(d.id));   // v3.8.0 ถังหมักปุ๋ย
  const r = checkPoint(player, String(d.id || ""));
  if (!r.pt) return toast(player, r.msg, false);
  const inside = plantsAt(r.pt);
  if (inside.length) return toast(player, inside.every((p) => p.ripe) ? `กด ${String(settings.keys.harvest).toUpperCase()}${settings.harvest.mode === "tap" ? "" : " ค้าง"}เพื่อเก็บเกี่ยว` : `${r.pt.name} กำลังปลูกอยู่ เก็บเกี่ยวก่อนจึงปลูกใหม่ได้`, false);
  // v3.4.0 เปิดหน้าต่างเสมอ (มานาไม่พอ = เตือนล่างจอตอนกดปลูก)
  const mana = manaOf(player);
  const sizes = SIZES.filter((z) => (r.pt.slots[z] || []).length && typesData.list.some((t) => t.enabled && t.seed && t.size === z));
  if (!sizes.length) return toast(player, `${r.pt.name} ยังไม่มีพืชที่ปลูกได้`, false);
  send(player, "pkfarm:picker", pickerData(player, r.pt, mana));
});
// v3.4.0 ข้อมูลหน้าต่างปลูก: เมล็ดในกระเป๋า (ปลูกไม่ได้ = เทา + เหตุผล) · ปุ๋ย · รายละเอียดของแต่ละพืช
function pickerData(player, pt, mana) {
  const view = itemViews(), base = bag().imageBase;
  const pic = (rel) => (rel ? (/^(https?:|\/|fw:)/.test(rel) ? rel : base + rel) : "");
  const seeds = [];
  for (const t of typesData.list) {
    if (!t.enabled || !t.seed) continue;
    const n = bag().count(player, t.seed);
    if (n < 1) continue;
    const pl = plantPlan(player, pt, t, null, null);   // ไม่นับมานา: มานาไม่พอไม่ทำให้ช่องเทา
    const v = view(t.seed, n);
    const yields = [...new Set((t.yields || []).map((y) => y.itemId).filter(Boolean))].map((id) => { const y = view(id, 0), pct = Math.max(...t.yields.filter((x) => x.itemId === id).map(yieldPct)); return { itemId: id, label: y.label, icon: y.icon, image: y.image, pct }; });
    seeds.push({ key: t.id, name: t.name, size: t.size, sizeTh: SIZE_TH[t.size], ...v, image: v.image || pic(t.seedImage),
      pickImage: pic(t.yieldImage) || ((t.yields || [])[0] ? view(t.yields[0].itemId, 0).image || "" : ""),   // v3.5.0 ใช้รูปต้นในตาราง (รูปเดียวกับการ์ดเติบโต)
      yields, free: pl.free, max: pl.n, cost: pl.cost, why: pl.why, lim: pl.lim, stages: growStages(t), sec: Math.round(t.stages.reduce((a, st) => a + (st.sec || 0), 0)) });
  }
  seeds.sort((a, b) => (a.why ? 1 : 0) - (b.why ? 1 : 0));
  const fv = fertViews(player).filter((f) => f.count > 0);   // ไม่มีในกระเป๋า = ไม่ขึ้นช่อง
  const fertOn = (settings.ferts || []).some((f) => f.itemId);
  return { id: pt.id, name: pt.name, mana, manaOn: mana !== null, ferts: fv, fertOn, seeds, ui: { scale: settings.pickScale || 100, side: settings.pickSide || "right" } };
}
onClient("pkfarm:plant", (player, d) => doPlant(player, d, false));
function doPlant(player, d, runeOk, rr) {
  if (!bag() || !d) return;
  const r = checkPoint(player, String(d.id || ""));
  if (!r.pt) return toast(player, r.msg, false);
  if (plantsAt(r.pt).length) return toast(player, `${r.pt.name} ปลูกอยู่แล้ว`, false);
  const t = typeById(String(d.type || ""));
  if (!t || !t.enabled || !t.seed) return toast(player, "เลือกเมล็ดก่อน", false);
  // v2.3.4 ถ้าไม่ได้ตั้งปุ๋ยไว้เลย ปลูกได้โดยไม่ใช้ปุ๋ย
  const fertOn = (settings.ferts || []).some((f) => f.itemId);
  const fert = fertOf(String(d.fert || ""));
  if (fertOn && !fert) return send(player, "pkfarm:pickWarn", { text: "คุณไม่มีปุ๋ย\nไม่สามารถปลูกได้" });
  const mana = manaOf(player);
  const plan = plantPlan(player, r.pt, t, fert, null);   // v3.4.0 มานาคิดตามจำนวนต้นที่จะลงจริง ไม่ลดจำนวนต้น
  if (plan.n < 1) return toast(player, plan.why || "ปลูกไม่ได้", false);
  const n = plan.n, manaUse = n * plan.cost;
  if (mana !== null && mana < manaUse) return send(player, "pkfarm:pickWarn", { text: "คุณมีมานาไม่พอ\nไม่สามารถปลูกได้" });
  if (!runeOk && runeNeed(t)) return runeStart(player, r.pt, t, fert);   // v3.15.0 ✍️ ลากเส้นรูนก่อน (ยังไม่หักเมล็ด/ปุ๋ย/มานา)
  if (!bag().take(player, t.seed, n)) return toast(player, "เมล็ดไม่พอแล้ว", false);
  if (fert && !bag().take(player, fert.itemId, n)) { bag().give(player, t.seed, n); return toast(player, "ปุ๋ยไม่พอแล้ว", false); }
  if (mana !== null && !takeMana(player, manaUse)) { bag().give(player, t.seed, n); if (fert) bag().give(player, fert.itemId, n); return toast(player, "มานาไม่พอแล้ว", false); }
  clearPickGhosts(player);
  send(player, "pkfarm:pickDone", {});
  const now = Date.now();
  const free = freeSlots(r.pt, t).sort((a, b) => a.i - b.i).slice(0, n);
  for (const f of free) createPlant(player, t, r.pt, f.i, fert, now);
  const bonusMs = rr && rr.perfect ? runeBonus(plantsAt(r.pt), now) : 0;   // v3.26.0 🪄 เพอร์เฟกต์ทุกจุด = โตเร็วขึ้น
  save("plants");
  questEvent(player, "plant", { id: t.seed, name: t.name, n });   // v3.1.0 ภารกิจ: ปลูกพืช
  // บัวลอยรดน้ำเหนือกระถาง + ผู้เล่นโบกไม้กายสิทธิ์
  const sum = free.reduce((a, f) => { const w = slotPos(r.b, f.s); a.x += w.x; a.y += w.y; a.z = Math.max(a.z, w.z); return a; }, { x: 0, y: 0, z: -Infinity });
  const me = posOf(player);
  // v2.7.8 บัวผูกกับกระถาง: ตำแหน่ง ความสูง และทิศ เทียบกับจุดหมุนของกระถาง เหมือนกระถางตัวอย่างในหน้าต่างตั้งค่า
  // (กระถางต่างแบบ เช่นโต๊ะปลูก ให้ตั้ง 🫖 บัวเฉพาะแม่แบบ)
  const cs = canOf(r.pt), spot = { x: r.b.x, y: r.b.y, z: r.b.z, yaw: r.b.yaw || 0, areaId: r.b.areaId, potFrame: true };
  const useCan = !!cs.model, useWater = !cs.noWater, total = canTotal(cs, n), fab = (fert && fert.ab) || {};
  const sets = plantSetsOf(t, cs);   // v2.7.0 ชุดตอนปลูกเฉพาะพืช ทับค่าของบัว
  // v2.6.3 ไม่ใช้บัวและไม่ใช้สายน้ำ = ปลูกทันที ไม่มีอะไรลอย
  const rainy = (cs.style === "rain" || !!(rr && rr.wand)) && herbOk(), gf = fert && settings.gfert && settings.gfert.on && herbOk() ? settings.gfert : null;
  if (rainy || gf) setTimeout(() => { if (!playRain(spot, cs.rain, me, gf ? { fert: gf.id, sec: gf.sec } : {}) && rainy) playCan(spot, { ...cs, sec: total }, me, {}); }, 400);   // v3.13.0 🧪 ฝน/ปุ๋ยของเกม
  if ((useCan || useWater) && !rainy) setTimeout(() => playCan(spot, { ...cs, sec: total }, me, useWater ? (fab.water ? { water: fab.water } : {}) : { water: "" }), 400);   // 💧 สายน้ำพิเศษของปุ๋ย
  const fx = plantFx(player, sets, spot, useCan || useWater ? 400 + total * 1000 : 200, fab.done);   // v2.6.6 ปุ๋ยมี ✨ เอฟเฟกต์ตอนปลูกเสร็จ = ใช้แทน
  { const sc = styleClip(cs); if (sc.clip && (useCan || useWater || rainy) && !fx.anim) send(player, "pkfarm:clip", { clip: sc.clip, seconds: Math.max(sc.sec, Math.min(total, 15)) }); }
  const fl = fert ? fert.label || bag().itemLabel(fert.itemId) : "";
  toast(player, `ปลูก${t.name} ${n} ต้น${bonusMs ? ` · 🌟 โตเร็วขึ้น ${minText(bonusMs)}` : ""} · ใช้เมล็ด ${n}${fert ? ` · ${fl} ${n}` : ""}${mana !== null && manaUse ? ` · มานา ${manaUse}` : ""}${n < plan.free ? ` · ปลูกได้ ${n} จาก ${plan.free} ช่อง` : ""}`);
  workFor(player, 60);
  log("farmPlant", player, null, { plant: t.name, type: t.id, point: r.pt.name, n, fert: fert ? fert.itemId : "", mana: mana !== null ? manaUse : 0 });
  pushAll();
}
// v3.26.0 🪄 โบนัสเพอร์เฟกต์: เลื่อนเวลาเริ่มโตถอยหลัง (ไม่เกินครึ่งหนึ่งของเวลาโตทั้งหมด) แล้วให้ต้นโตตามทันที
function runeBonus(list, now) {
  const want = Math.round((Number(settings.rune.bonus) || 0) * 60000); if (!want) return 0;
  let used = 0;
  for (const p of list) {
    const t = typeById(p.type); if (!t || p.ripe) continue;
    let total = 0; for (let i = 0; i < growStages(t); i++) total += plantStageMs(p, t, i);
    const ms = Math.min(want, Math.floor(total / 2)); if (ms <= 0) continue;
    p.stageAt -= ms;
    const a = advance(p, now); if (a.changed) showPlant(p);
    used = Math.max(used, ms);
  }
  return used;
}
// v3.15.0 ✍️ ลากเส้นรูนก่อนปลูก: กดเริ่มปลูก = เปิดหน้าลากเส้น (ยังไม่หักอะไร) · ลากผ่าน = ปลูกจริง (เช็กของซ้ำอีกรอบ) · Esc = ยกเลิก ของไม่หาย
const runes = new Map();   // player.id -> { tok, id, type, fert, at }
const RUNE_TTL_MS = 5 * 60000;
const runeNeed = (t) => !!(settings.rune && settings.rune.on && t && !t.noRune);
function runeMarks() { for (let g = 0; g < 200; g++) { const m = [0, 0, 0].map(() => Math.round((0.2 + Math.random() * 0.78) * 1000) / 1000).sort((x, y) => x - y); if (m[1] - m[0] > 0.17 && m[2] - m[1] > 0.17) return m; } return [0.3, 0.6, 0.9]; }
function runePlan() {
  const pats = (settings.rune.pats || []).length ? settings.rune.pats : RUNE_PATS, R = settings.rune;
  let last = "";
  return RUNE_STEPS.map((name) => {
    let shape = pats[Math.floor(Math.random() * pats.length)];
    if (pats.length > 1) for (let g = 0; g < 20 && shape === last; g++) shape = pats[Math.floor(Math.random() * pats.length)];
    last = shape;
    return { name, shape, mirror: Math.random() < 0.5, rev: Math.random() < 0.5, marks: runeMarks(), sec: Math.round(R.sec * (0.85 + Math.random() * 0.3) * 100) / 100 };
  });
}
function runeStart(player, pt, t, fert) {
  const tok = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`, steps = runePlan(), R = settings.rune;
  runes.set(player.id, { tok, id: pt.id, type: t.id, fert: fert ? fert.itemId : "", at: Date.now(), steps });
  send(player, "pkfarm:rune", { tok, steps, win: RUNE_WIN, name: t.name, pot: pt.name, bonus: R.bonus, clip: R.clip || CAST_CLIP, vol: R.vol,
    perf: sndSrc(R.perf), draw: sndSrc(R.draw) });
}
// ผลกดตามจังหวะ: เซิร์ฟนับเองจากจุดที่สุ่มไว้ · กดรัวเกิน 6 ครั้งต่อรูป = รูปนั้นไม่นับ · จบเร็วกว่าเวลาจริง = ไม่ได้โบนัส
function runeScore(r, presses) {
  const list = Array.isArray(presses) ? presses.slice(0, 60) : [];
  let hits = 0;
  r.steps.forEach((st, i) => {
    const mine = list.filter((x) => Array.isArray(x) && Number(x[0]) === i && Number.isFinite(Number(x[1]))).map((x) => Number(x[1]));
    if (mine.length > 6) return;
    const used = new Set();
    for (const f of mine) { let best = -1, bd = RUNE_WIN + 1e-9; st.marks.forEach((m, j) => { const d = Math.abs(m - f); if (!used.has(j) && d <= bd) { bd = d; best = j; } }); if (best >= 0) used.add(best); }
    hits += used.size;
  });
  const need = r.steps.reduce((a, x) => a + x.sec, 0) * 1000 * 0.85, fast = Date.now() - r.at < need;
  return { hits, all: r.steps.length * 3, perfect: !fast && hits >= r.steps.length * 3, fast };
}
onClient("pkfarm:runeOk", (player, d) => {
  d = typeof d === "string" ? (() => { try { return JSON.parse(d); } catch { return {}; } })() : d || {};
  const r = runes.get(player.id);
  if (!r || r.tok !== String(d.tok || "")) return;
  runes.delete(player.id);
  if (Date.now() - r.at > RUNE_TTL_MS) return toast(player, "ร่ายมนต์นานเกินไป กดปลูกใหม่อีกครั้ง", false);
  const sc = runeScore(r, d.presses);
  send(player, "pkfarm:runeRes", { hits: sc.hits, all: sc.all, perfect: sc.perfect && settings.rune.bonus > 0, bonus: settings.rune.bonus });
  doPlant(player, { id: r.id, type: r.type, fert: r.fert }, true, { perfect: sc.perfect, wand: true });
  log("farmRune", player, null, { hits: sc.hits, perfect: sc.perfect, fast: sc.fast });
});
onClient("pkfarm:runeCancel", (player) => { runes.delete(player.id); clearPickGhosts(player); });

// ---------------------------------------------------------------------
// เก็บเกี่ยว: กด F ค้างที่กระถาง เก็บทุกต้นพร้อมกัน (ใครก็เก็บได้)
// ผลผลิต × ตัวคูณของปุ๋ย · กระเป๋าต้องรับได้ทั้งหมด ไม่งั้นไม่ได้อะไรและต้นยังอยู่
// ---------------------------------------------------------------------
function randInt(lo, hi) { lo = Math.trunc(lo); hi = Math.trunc(hi); if (hi < lo) [lo, hi] = [hi, lo]; return lo + Math.floor(Math.random() * (hi - lo + 1)); }
const yieldPct = (y) => (y && y.pct !== undefined && y.pct !== null && Number.isFinite(Number(y.pct)) ? Math.max(0, Math.min(100, Number(y.pct))) : 100);   // v3.5.0
const harvesting = new Map();   // player.id -> { id, t }
function ripePot(player, id) {
  const r = checkPoint(player, id);
  if (!r.pt) return r;
  const now = Date.now();
  for (const p of plantsAt(r.pt)) { const a = advance(p, now); if (a.gone) removePlant(p, "timeout"); else if (a.changed) showPlant(p); }
  const inside = plantsAt(r.pt);
  if (!inside.length) return { msg: "กระถางนี้ว่างอยู่" };
  if (!inside.every((p) => p.ripe)) return { msg: "ยังไม่โตเต็มที่" };
  const deny = whoDeny(player, inside, now);
  if (deny) return { msg: deny };
  return { ...r, inside };
}
// v2.3.4 ใครเก็บได้: all = ทุกคน · owner = เฉพาะคนปลูก · grace = คนปลูกก่อน สุกเกิน X นาทีแล้วคนอื่นเก็บได้ · แอดมิน (ลบต้นได้) เก็บได้เสมอ
function whoDeny(player, inside, now) {
  const hv = settings.harvest, who = hv.who || "all";
  if (who === "all" || anyPerm(player, "farmRemove")) return "";
  const me = acctKey(player), other = inside.find((p) => p.owner && p.owner !== me);
  if (!other) return "";
  const nm = other.ownerName || "คนอื่น";
  if (who === "owner") return `ต้นนี้เป็นของ ${nm}`;
  const open = Math.max(...inside.map((p) => (p.ripeAt || now) + hv.whoMin * 60000));
  if (now >= open) return "";
  return `ต้นนี้เป็นของ ${nm} · คนอื่นเก็บได้อีก ${Math.max(1, Math.ceil((open - now) / 60000))} นาที`;
}
// v2.3.4 แจ้งเจ้าของเมื่อต้นถูกคนอื่นเก็บ (ออฟไลน์อยู่ = เก็บไว้บอกตอนเข้าเกมครั้งถัดไป)
function tellStolen(player, inside, pt) {
  const st = settings.harvest.steal || {};
  if (!st.on || settings.harvest.who === "owner") return;
  const me = acctKey(player), byOwner = new Map();
  for (const p of inside) {
    if (!p.owner || p.owner === me) continue;
    const t = fxT(typeById(p.type)); if (t && t.noSteal) continue;
    const o = byOwner.get(p.owner) || { name: p.ownerName, plants: new Map() };
    const nm = t ? t.name : "ต้นไม้";
    o.plants.set(nm, (o.plants.get(nm) || 0) + 1);
    byOwner.set(p.owner, o);
  }
  if (!byOwner.size) return;
  const s = sessionOf(player), who = st.name === "hide" ? "คนอื่น" : ` ${(s && s.name) || String(player.nickname || "ใครบางคน")} `;
  for (const [owner, o] of byOwner) {
    const what = [...o.plants].map(([nm, n]) => `${nm} ${n} ต้น`).join(", ");
    const msg = stealText(st.text, what, pt.name, who);
    const pl = onlinePlayers().find((x) => acctKey(x) === owner);
    if (pl) send(pl, "pkfarm:steal", { msg, pos: stealPos(settings.harvest.steal) });
    else if (st.offline) { const box = (stealBox.byOwner[owner] = stealBox.byOwner[owner] || []); box.push({ msg, at: Date.now() }); if (box.length > 20) box.splice(0, box.length - 20); save("steal"); }
  }
}
function refundSeed(owner, itemId, n) {
  if (!bag() || !itemId || n < 1) return false;
  const pl = onlinePlayers().find((x) => acctKey(x) === owner);
  if (pl) { const r = bag().give(pl, itemId, n); if (r && r.ok) { toast(pl, `ได้เมล็ดคืน ${n} เมล็ด (แอดมินลบต้นของคุณ)`, true); return true; } }
  const box = (stealBox.refund[owner] = stealBox.refund[owner] || {});
  box[itemId] = (box[itemId] || 0) + n; save("steal");
  return true;
}
// v3.0.0 คีย์เจ้าของแบบเก่า (เลขบัญชี / "nick:ชื่อ") → คีย์ตัวละคร "บัญชี|ชื่อตัวละคร"
function ownerToChar(owner, name) {
  const o = String(owner || "");
  if (!o || o.includes("|")) return o;
  if (o.startsWith("nick:")) return `noacc|${o.slice(5)}`;
  return name ? `${o}|${name}` : o;
}
// ของที่ค้างส่งจากเวอร์ชันเก่า (เก็บตามเลขบัญชี ไม่รู้ชื่อตัวละคร): ให้ตัวละครแรกของบัญชีนั้นที่เข้าเกม
function claimOldBox(player) {
  const k = acctKey(player), acc = k.split("|")[0];
  let moved = false;
  for (const box of [stealBox.refund, stealBox.byOwner]) {
    for (const old of [acc, `nick:${nameOf(player)}`]) {
      if (!old || old === "noacc" || !box[old]) continue;
      if (Array.isArray(box[old])) box[k] = (box[k] || []).concat(box[old]);
      else { const t = box[k] || {}; for (const [id, n] of Object.entries(box[old])) t[id] = (t[id] || 0) + n; box[k] = t; }
      delete box[old]; moved = true;
    }
  }
  if (moved) save("steal");
}
function deliverStolen(player) {
  claimOldBox(player);
  const k = acctKey(player), rf = stealBox.refund[k];
  if (rf && bag()) {
    const left = {};
    for (const [id, n] of Object.entries(rf)) { const r = bag().give(player, id, n); if (!r || !r.ok) left[id] = n; }
    if (Object.keys(left).length) stealBox.refund[k] = left; else delete stealBox.refund[k];
    save("steal");
    if (Object.keys(left).length < Object.keys(rf).length) setTimeout(() => toast(player, "ได้เมล็ดคืนจากต้นที่แอดมินลบตอนคุณไม่อยู่", true), 1500);
  }
  const box = stealBox.byOwner[k];
  if (!box || !box.length) return;
  delete stealBox.byOwner[k]; save("steal");
  box.slice(-5).forEach((x, i) => setTimeout(() => send(player, "pkfarm:steal", { msg: `ตอนคุณไม่อยู่: ${x.msg}`, pos: stealPos(settings.harvest.steal) }), 2500 + i * 3500));
}

// ---------------------------------------------------------------------
// v3.8.0 ถังหมักปุ๋ย: แอดมินวางถังในแมพ · ผู้เล่นกดปุ่มปลูกที่ถัง เลือกสูตร ใส่ของ รอเวลา แล้วกดค้างเก็บปุ๋ย
// 1 ถังใช้ได้ทีละคน · คนอื่นเก็บ (ขโมย) ได้ตามกติกาเดียวกับต้นไม้ (เก็บเกี่ยว › ใครเก็บได้) · ของในถังผูกกับตัวละคร
// ---------------------------------------------------------------------
const BIN_PREFIX = "bin_";
const isBinId = (id) => String(id || "").startsWith(BIN_PREFIX);
const binById = (id) => (binData.list || []).find((b) => b.id === id) || null;
const binKey = (b) => `${RES}-bin-${b.id}`;
const binModel = (b) => (binModelOk(b.model) ? b.model : (settings.compost || COMPOST_DEFAULT).model || BIN_MODEL);
const binIsPoint = (b) => binModel(b) === BIN_NONE;   // v3.17.0 ไม่มีโมเดล
const binLbl = () => ({ ...BIN_LABEL, ...((settings.compost || {}).label || {}) });
const binTop = (b) => b.z + binLbl().promptZ * num(b.scale, 0.05, 10, 1);   // ปุ่ม F ของถัง
const binLz = (b) => b.z + binLbl().zCm * num(b.scale, 0.05, 10, 1);        // ป้ายสถานะของถัง
function showBin(b) { if (binIsPoint(b)) return; worldObject(binKey(b), binModel(b), { x: b.x, y: b.y, z: b.z, yaw: b.yaw || 0, scale: num(b.scale, 0.05, 10, 1), collision: true, streamRange: 20000 }, b.areaId); }
const recipeOf = (id) => ((settings.compost || COMPOST_DEFAULT).recipes || []).find((r) => r.id === id) || null;
const binReady = (b, now = Date.now()) => !!(b.job && now >= b.job.readyAt);
const jobsOf = (key) => (binData.list || []).filter((b) => b.job && b.job.owner === key);
function checkBin(player, id) {
  const b = binById(id); if (!b) return { msg: "ไม่พบถังหมักนี้" };
  if (!nearPos(player, b, 100)) return { msg: "อยู่ไกลเกินไป เดินเข้าไปใกล้อีกนิด" };
  return { bin: b };
}
const minText = (ms) => { const m = Math.max(1, Math.ceil(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)} ชั่วโมง${m % 60 ? ` ${m % 60} นาที` : ""}` : `${m} นาที`; };
// ใครเก็บได้: ใช้กติกาเดียวกับต้นไม้ (all = ทุกคน · owner = เจ้าของเท่านั้น · grace = เจ้าของก่อน เสร็จเกิน X นาทีแล้วคนอื่นเก็บได้)
function binDeny(player, b, now) {
  const hv = settings.harvest, who = hv.who || "all", j = b.job;
  if (!j || j.owner === acctKey(player) || who === "all" || anyPerm(player, "farmRemove")) return "";
  const nm = j.ownerName || "คนอื่น";
  if (who === "owner") return `ปุ๋ยในถังนี้เป็นของ ${nm}`;
  const open = j.readyAt + hv.whoMin * 60000;
  return now >= open ? "" : `ปุ๋ยในถังนี้เป็นของ ${nm} · คนอื่นเก็บได้อีก ${Math.max(1, Math.ceil((open - now) / 60000))} นาที`;
}
function tellOwner(owner, msg) {
  const st = settings.harvest.steal || {};
  const pl = onlinePlayers().find((x) => acctKey(x) === owner);
  if (pl) send(pl, "pkfarm:steal", { msg, pos: stealPos(st) });
  else if (st.offline) { const box = (stealBox.byOwner[owner] = stealBox.byOwner[owner] || []); box.push({ msg, at: Date.now() }); if (box.length > 20) box.splice(0, box.length - 20); save("steal"); }
}
function binLabel(itemId) { try { return bag() ? bag().itemLabel(itemId) : itemId; } catch { return itemId; } }
function compostData(player, b) {
  const view = itemViews();
  const recipes = ((settings.compost || COMPOST_DEFAULT).recipes || []).filter(recipeReady).map((r) => {
    const ings = r.ings.filter((g) => g.itemId).map((g) => ({ ...view(g.itemId, bag().count(player, g.itemId)), need: g.n }));
    const out = view(r.out, 0);
    return { id: r.id, label: r.label || out.label, min: r.min, out: { ...out, n: r.n }, ings, ok: ings.every((g) => g.count >= g.need) };
  });
  const mine = jobsOf(acctKey(player)).length, max = (settings.compost || COMPOST_DEFAULT).perPlayer || 1;
  return { mode: "compost", id: b.id, name: b.name, recipes, busy: mine >= max ? `คุณหมักปุ๋ยอยู่แล้ว ${mine} ถัง (สูงสุด ${max} ถังต่อคน) · เก็บปุ๋ยถังเดิมก่อนนะ` : "", ui: { scale: settings.pickScale || 100, side: settings.pickSide || "right" } };
}
function binOpen(player, id) {
  if (!bag()) return;
  const r = checkBin(player, id);
  if (!r.bin) return toast(player, r.msg, false);
  const b = r.bin, now = Date.now();
  if (b.job) {
    const mine = b.job.owner === acctKey(player);
    if (binReady(b, now)) return toast(player, `กด ${String(settings.keys.harvest).toUpperCase()}${settings.harvest.mode === "tap" ? "" : " ค้าง"}เพื่อเก็บปุ๋ย`);
    return toast(player, mine ? `กำลังหมัก ${binLabel(b.job.out)} · อีก ${minText(b.job.readyAt - now)}` : `ถังนี้ไม่ว่าง · ${b.job.ownerName || "คนอื่น"} หมักอยู่ อีก ${minText(b.job.readyAt - now)}`, false);
  }
  if (!((settings.compost || COMPOST_DEFAULT).recipes || []).some(recipeReady)) return toast(player, "ยังไม่มีสูตรทำปุ๋ย (แอดมินตั้งในหน้า ตั้งค่า › ถังหมักปุ๋ย)", false);
  send(player, "pkfarm:compost", compostData(player, b));
}
onClient("pkfarm:compostStart", (player, d) => {
  if (!bag() || !d) return;
  const r = checkBin(player, String(d.id || ""));
  if (!r.bin) return send(player, "pkfarm:compostWarn", { text: r.msg });
  const b = r.bin, me = acctKey(player), cp = settings.compost || COMPOST_DEFAULT;
  if (b.job) return send(player, "pkfarm:compostWarn", { text: `ถังนี้ไม่ว่างแล้ว · ${b.job.ownerName || "คนอื่น"} หมักอยู่` });
  if (jobsOf(me).length >= (cp.perPlayer || 1)) return send(player, "pkfarm:compostWarn", { text: `คุณหมักปุ๋ยได้สูงสุด ${cp.perPlayer || 1} ถังพร้อมกัน · เก็บปุ๋ยถังเดิมก่อนนะ` });
  const rc = recipeOf(String(d.recipe || ""));
  if (!recipeReady(rc)) return send(player, "pkfarm:compostWarn", { text: "ไม่พบสูตรนี้" });
  const need = new Map();
  for (const g of rc.ings) if (g.itemId) need.set(g.itemId, (need.get(g.itemId) || 0) + g.n);
  const lack = [...need].filter(([id, n]) => bag().count(player, id) < n).map(([id, n]) => `${binLabel(id)} ${n - bag().count(player, id)} ชิ้น`);
  if (lack.length) return send(player, "pkfarm:compostWarn", { text: `ของไม่พอ ขาด ${lack.join(", ")}` });
  const taken = [];
  for (const [id, n] of need) { if (!bag().take(player, id, n)) { for (const [tid, tn] of taken) bag().give(player, tid, tn); return send(player, "pkfarm:compostWarn", { text: "ของไม่พอแล้ว" }); } taken.push([id, n]); }
  const s = sessionOf(player), now = Date.now();
  b.job = { owner: me, ownerName: s ? s.name : nameOf(player), recipe: rc.id, out: rc.out, n: rc.n, start: now, readyAt: now + Math.round(rc.min * 60000) };
  save("compost"); pushAll();
  send(player, "pkfarm:compostDone", {});
  toast(player, `เริ่มหมัก ${binLabel(rc.out)} แล้ว · เสร็จในอีก ${minText(b.job.readyAt - now)}`);
  log("farmCompost", player, null, { bin: b.name, recipe: rc.label || binLabel(rc.out), used: [...need].map(([itemId, qty]) => ({ itemId, qty })), min: rc.min });
});
function binHarvestBegin(player, id) {
  const r = checkBin(player, id);
  if (!r.bin) { harvesting.delete(player.id); return toast(player, r.msg, false); }
  const b = r.bin, now = Date.now();
  if (!b.job) { harvesting.delete(player.id); return toast(player, "ถังนี้ว่างอยู่", false); }
  if (!binReady(b, now)) { harvesting.delete(player.id); return toast(player, `ยังหมักไม่เสร็จ · อีก ${minText(b.job.readyAt - now)}`, false); }
  const deny = binDeny(player, b, now);
  if (deny) { harvesting.delete(player.id); return toast(player, deny, false); }
  const hb = { id: b.id, t: now }; harvesting.set(player.id, hb);
  if (isTap()) tapStart(player, hb);
}
function binHarvest(player, h) {
  if (!h.tap && Date.now() - h.t < settings.harvest.holdSec * 1000 - 400) return toast(player, "กดค้างให้ครบเวลาก่อน", false);
  const r = checkBin(player, h.id);
  if (!r.bin) return toast(player, r.msg, false);
  const b = r.bin, now = Date.now(), j = b.job;
  if (!j || !binReady(b, now)) return toast(player, "ยังหมักไม่เสร็จ", false);
  const deny = binDeny(player, b, now); if (deny) return toast(player, deny, false);
  const g = bag().giveMany(player, [{ itemId: j.out, qty: j.n }]);
  if (!g.ok) { send(player, "pkfarm:got", { items: [], bad: `กระเป๋าเต็ม เก็บไม่ได้${g.msg ? ` (${g.msg})` : ""}`, pos: gotPos(settings.harvest.got) }); return; }
  b.job = null; save("compost"); pushAll();
  const me = acctKey(player), label = binLabel(j.out);
  if (j.owner !== me && settings.harvest.steal && settings.harvest.steal.on) {
    const s = sessionOf(player), who = settings.harvest.steal.name === "hide" ? "คนอื่น" : ` ${(s && s.name) || nameOf(player)} `;
    tellOwner(j.owner, stealText(settings.harvest.steal.text, `${label} ${j.n} ถุง`, b.name, who));
  }
  let img = ""; try { const it = (bag().items() || []).find((x) => x.id === j.out); img = (it && it.image) || ""; } catch { img = ""; }
  const gc = settings.harvest.got || {};
  send(player, "pkfarm:got", { items: [{ label, qty: j.n, img, note: "" }], bad: "", sec: gc.sec || 4, pos: gotPos(gc) });
  questEvent(player, "farm", { id: j.out, name: label, n: j.n });
  log("farmCompostTake", player, null, { bin: b.name, got: [{ itemId: j.out, qty: j.n }], owner: j.ownerName, stolen: j.owner !== me });
}
// v3.22.0 👆 กดทีเดียว: เล่นท่า + ขยับไม่ได้ tapSec วินาที แล้วค่อยได้ของ (ออกเกม / กระถางหาย / ยกเลิก = ไม่ได้)
const isTap = () => settings.harvest.mode === "tap";
const tapSec = () => num(settings.harvest.tapSec, 0.5, 15, 2);
function tapStart(player, h) {
  h.tap = true;
  send(player, "pkfarm:tapLock", { sec: tapSec() });
  h.tapT = setTimeout(() => {
    if (harvesting.get(player.id) !== h) return;   // ออกเกม / เริ่มอันใหม่ไปแล้ว
    harvesting.delete(player.id);
    send(player, "pkfarm:tapLock", { sec: 0 });
    if (!bag()) return;
    if (isBinId(h.id)) binHarvest(player, h); else doHarvest(player, h);
  }, Math.round(tapSec() * 1000));
}
onClient("pkfarm:harvestBegin", (player, d) => {
  if (!d) return;
  const prev = harvesting.get(player.id); if (prev && prev.tap) return;   // v3.22.0 กำลังเล่นท่าเก็บอยู่
  if (isBinId(d.id)) return binHarvestBegin(player, String(d.id));   // v3.8.0 ถังหมักปุ๋ย
  const r = ripePot(player, String(d.id || ""));
  if (!r.pt) { harvesting.delete(player.id); return toast(player, r.msg, false); }
  const hh = { id: r.pt.id, t: Date.now() }; harvesting.set(player.id, hh);
  if (isTap()) tapStart(player, hh);
  const t = typeById(r.inside[0].type);
  // v2.4.1 เล่นชุดจากคลังเอฟเฟกต์ (ท่า · เสียง · เอฟเฟกต์ · ของในมือ) · ไม่มี Portkey_Effects → ท่าตอนเก็บแบบเดิม
  const refs = hvSets(t), dur = (isTap() ? tapSec() : settings.harvest.holdSec) + 0.5;
  if ((effOk() || String(refs.anim || "").startsWith("clip:")) && Object.values(refs).some(Boolean)) {
    try { fxPlay(player, refs, { at: { x: r.b.x, y: r.b.y, z: r.b.z, areaId: r.b.areaId } }, dur); hh.fx = true; } catch (e) { console.error(`[${RES}] effects play:`, e && e.message); }
    if (refsHasAnim(refs)) return;
  }
  if (t && !t.fxDef && t.harvestClip) return send(player, "pkfarm:clip", { clip: t.harvestClip, seconds: dur });
});
// v3.29.0 ✂️ เก็บแบบ Diffindo ย้ายไปเป็นชุดในคลังเอฟเฟกต์ (Portkey_Effects 3.6.0+) · ครั้งเดียว
// ยังไม่ได้ตั้งชุดตอนเก็บ = ใช้ชุด ✂️ เก็บแบบ Diffindo · เคยตั้งท่า/เสียง/เอฟเฟกต์ในกล่องเดิม = สร้างชุดจากค่านั้น · ปิดไว้ = ไม่ตั้ง
// v3.29.1 ขอให้คลังเอฟเฟกต์สร้างชุด ✂️ ทุกครั้งที่เปิด (เดิมขอเฉพาะตอนยังไม่ได้ตั้งชุดตอนเก็บ ชุดเลยไม่ขึ้นในรายการ)
// คลังสร้างให้ครั้งเดียว ลบทิ้งแล้วไม่กลับมา · ไม่เปลี่ยนชุดที่เลือกไว้
let diffAsked = false;
function askDiff() {
  if (diffAsked) return;
  const e = effects(); if (!e || typeof e.diffSet !== "function") return;
  try { e.diffSet(); diffAsked = true; } catch (x) { console.warn(`[${RES}] diffindo set: ${x && x.message}`); diffAsked = true; }
}
function migrateDiff() {
  if (settings.harvest.diffMoved) return false;
  const e = effects(); if (!e || typeof e.diffSet !== "function" || typeof e.saveSet !== "function") return false;
  const D = settings.harvest.diff || {}, hs = settings.harvest.sets || {};
  let id = "";
  if (D.on !== false && !FX_HV_KINDS.some((k) => hs[k])) {
    const custom = !!(D.clip || D.fx || (D.snd && D.snd !== SETTINGS_DEFAULT.harvest.diff.snd));
    try {
      id = custom ? e.saveSet({ name: "✂️ เก็บแบบ Diffindo (ค่าเดิมฟาร์ม)", parts: [{ t: "hold", clip: D.clip || CAST_CLIP, sec: 1.5, d: 0 }, ...(D.snd ? [{ t: "snd", file: D.snd, vol: 80, d: 0, hear: "near", range: 15 }] : []), ...(D.fx ? [{ t: "fx", path: D.fx, where: "spot", sec: 3, d: 0 }] : [])] }) : e.diffSet();
    } catch (x) { console.warn(`[${RES}] diffindo set: ${x && x.message}`); return false; }
    if (id) settings.harvest.sets = { ...Object.fromEntries(FX_HV_KINDS.map((k) => [k, ""])), combo: id };
  }
  settings.harvest.diffMoved = true; save("settings");
  console.log(`[${RES}] ✂️ Diffindo harvest -> effects set ${id || "(not set)"}`);
  return true;
}
// ชุดที่ใช้ตอนเก็บ: ต่อพืช ("" = ตามค่ากลาง, "-" = ไม่ใช้) แล้วค่อยค่ากลาง
// v2.8.0 "ใช้ค่ากลาง" ของพืช: ไม่ลบค่าที่ตั้งไว้ แค่ไม่ใช้ (กดตั้งเฉพาะพืชนี้อีกครั้ง ค่าเดิมกลับมา)
const fxT = (t) => (t && t.fxDef ? { ...t, fxSets: {}, plantSets: {}, hvMsg: "", hvAnim: "", noSteal: false, harvestClip: "" } : t && t.evOff ? { ...t, hvMsg: "", hvAnim: "" } : t);
function hvSets(t) {
  t = fxT(t);
  const d = settings.harvest.sets || {}, own = (t && t.fxSets) || {};
  const real = (k) => !!own[k] && own[k] !== "-";
  // v3.23.0 พืชเลือกชุดเอง = ใช้ชุดของพืชอย่างเดียว (เดิมชุดรวมของค่ากลางเล่นทับชุดของพืช)
  if (real("combo")) return Object.fromEntries(FX_HV_KINDS.map((k) => [k, k === "combo" ? own.combo : ""]));
  const base = d.combo && FX_HV_KINDS.some(real) ? { ...d, combo: "" } : d;
  return Object.fromEntries(FX_HV_KINDS.map((k) => { const v = own[k] || ""; return [k, v === "-" ? "" : v || base[k] || ""]; }));
}
/**
 * v3.23.0 ชุดเอฟเฟกต์เหลือแบบเดียว (Portkey_Effects 3.0.0): ค่าเดิมที่เลือกไว้ชุดเดียว -> ช่องเดียว (combo) · ทำครั้งเดียว
 * เลือกไว้หลายชุดพร้อมกัน / ท่าเดี่ยวจากคลัง (clip:) = เก็บไว้แบบเดิม เล่นเหมือนเดิมจนกว่าจะเลือกใหม่
 */
function oneSetMigrate() {
  const e = effects(); if (settings.fxOne || !e || !e.oneKind || typeof e.get !== "function") return;
  const only = (st, kinds) => { const on = kinds.filter((k) => st && st[k] && st[k] !== "-"); return on.length === 1 && on[0] !== "combo" && !String(st[on[0]]).startsWith("clip:") ? on[0] : ""; };
  const idOf = (k, id) => { const s = e.get(k, id); return s ? s.id : ""; };
  const blank = (kinds, id) => ({ ...Object.fromEntries(kinds.map((k) => [k, ""])), combo: id });
  const hv = settings.harvest.sets || {}, hvOn = FX_HV_KINDS.filter((k) => hv[k]);
  for (const t of typesData.list) {   // ค่ากลางมีชนิดอื่นที่เล่นพร้อมกันอยู่ = ไม่แตะ (เสียงจะหาย)
    const k = only(t.fxSets, FX_HV_KINDS), id = k && hvOn.every((x) => x === k || x === "combo" || t.fxSets[x] === "-") ? idOf(k, t.fxSets[k]) : "";
    if (id) t.fxSets = { ...blank(FX_TYPE_KINDS, id), st: t.fxSets.st || "" };
  }
  const k = only(hv, FX_HV_KINDS);
  if (k && typesData.list.every((t) => !t.fxSets || t.fxSets.combo || FX_HV_KINDS.every((x) => x === k || !t.fxSets[x] || t.fxSets[x] === "-"))) { const id = idOf(k, hv[k]); if (id) settings.harvest.sets = blank(FX_HV_KINDS, id); }
  for (const c of [settings.can, ...tplData.list.map((x) => x.can)]) {
    if (!c || !c.sets) continue;
    if (c.sets.combo) { c.sets.done = ""; continue; }   // เดิมมีชุดรวมแล้วไม่เล่นช่องนี้
    const ck = only(c.sets, CAN_SET_KINDS.filter((x) => x !== "done")), id = ck ? idOf(ck, c.sets[ck]) : "";
    if (id) c.sets = { ...blank(CAN_SET_KINDS, id), done: c.sets.done || "" };
  }
  settings.fxOne = true;
  save("settings"); save("types"); save("templates");
}
// v2.7.0 🧩 ชุดรวมมีท่าทางไหม (มี = ไม่ต้องเล่นท่าแบบเดิม) · ชุดสถานะในชุดรวม
function comboHas(id, kind) { if (!id || !effOk()) return false; try { const c = effects().get("combo", id); return !!(c && c.items.some((x) => x.k === kind && x.id)); } catch { return false; } }
// v2.9.7 เล่นชุด: ท่าเดี่ยวจากคลัง (clip:) เล่นเองที่เครื่องผู้เล่น · ที่เหลือส่งให้ Portkey_Effects
function libClips() { let L = []; try { L = ((bag() && bag().library()) || {}).anims || []; } catch { L = []; } return L.filter((x) => x && x.path && CLIP_REF.test(`clip:${x.path}`)).slice(0, 300).map((x) => ({ id: `clip:${x.path}`, name: `🎞️ ${x.name || String(x.path).split("/").pop()}`, len: 0 })); }
function fxPlay(player, refs, opts, sec) {
  const r = { ...(refs || {}) }; let len = 0;
  for (const k of Object.keys(r)) {
    if (typeof r[k] !== "string" || !r[k].startsWith("clip:")) continue;
    if (k === "anim") { len = Math.max(0.5, Math.min(15, Number(sec) || 3)); send(player, "pkfarm:clip", { clip: r[k].slice(5), seconds: len }); }
    delete r[k];
  }
  if (effOk() && Object.values(r).some(Boolean)) len = Math.max(len, Number(effects().play(player, r, opts)) || 0);
  return len;
}
const refsHasAnim = (refs) => (refs.combo ? comboHas(refs.combo, "anim") : !!refs.anim);
function comboSt(id) { if (!id || !effOk()) return ""; try { return typeof effects().comboStatus === "function" ? effects().comboStatus(id) || "" : ""; } catch { return ""; } }
// v2.7.0 ชุดตอนปลูก: เฉพาะพืช ("" ตามบัว/ค่ากลาง · "-" ไม่ใช้) แล้วค่อยของบัว
// v3.18.0 ท่าตอนปลูกตั้งที่บัว/ฝนของแม่แบบที่เดียว: ไม่ใช้ชุดตอนปลูกเฉพาะพืชแล้ว (ค่าเดิมเก็บไว้ ไม่ลบ)
// แบบฝน = ใช้ท่าของฝนอย่างเดียว ตัดท่าในชุดของบัวออก (ชุดรวมที่มีท่าก็ไม่ใช้)
function plantSetsOf(t, cs) {
  const d = (cs && cs.sets) || {}, rain = !!(cs && cs.style === "rain");
  const out = Object.fromEntries(CAN_SET_KINDS.map((k) => [k, d[k] && d[k] !== "-" ? d[k] : ""]));
  if (rain) { out.anim = ""; if (out.combo && comboHas(out.combo, "anim")) out.combo = ""; }
  return out;
}
/**
 * v2.7.0 เล่นชุดตอนปลูก: ท่า · เสียง · ของในมือ · ของโผล่ เริ่มเลย · ✨ ตอนปลูกเสร็จ เมื่อครบ endMs
 * 🧩 ชุดรวม = ใช้แทนช่องแยกทั้งหมด (สถานะในชุดรวมเล่นตอนปลูกเสร็จ) · fertDone = ✨ ของปุ๋ย ใช้แทนตอนปลูกเสร็จ
 * คืน { anim } = มีท่าจากชุดแล้ว ไม่ต้องเล่นท่าแบบเดิม
 */
function plantFx(player, sets, spot, endMs, fertDone) {
  if (!effOk()) {   // v2.9.7 ไม่มี Portkey_Effects ยังเล่นท่าเดี่ยวจากคลังได้
    if (String(sets.anim || "").startsWith("clip:")) { fxPlay(player, { anim: sets.anim }, {}, endMs / 1000); return { anim: true }; }
    return { anim: false };
  }
  const at = { x: spot.x, y: spot.y, z: spot.z, areaId: spot.areaId };
  const done = fertDone || sets.done;
  if (done) setTimeout(() => { try { effects().play(player, { fx: done }, { at: { ...at, z: at.z + 20 } }); } catch { /* ไม่เป็นไร */ } }, endMs);
  if (sets.combo) {
    try { effects().play(player, { combo: sets.combo }, { at }); } catch (e) { console.error(`[${RES}] effects play:`, e && e.message); }
    const st = comboSt(sets.combo); if (st) setTimeout(() => { try { effects().status(player, st); } catch { /* ไม่เป็นไร */ } }, endMs + 200);
    return { anim: comboHas(sets.combo, "anim") };
  }
  const start = { anim: sets.anim, snd: sets.snd, hand: sets.hand, obj: sets.obj };
  if (Object.values(start).some(Boolean)) { try { fxPlay(player, start, { at }, endMs / 1000); } catch (e) { console.error(`[${RES}] effects play:`, e && e.message); } }
  return { anim: !!sets.anim };
}
function stopFx(player, h) { if (h && h.fx && effOk()) { try { effects().stop(player); } catch { /* ไม่เป็นไร */ } } }
onClient("pkfarm:harvestCancel", (player) => { const h = harvesting.get(player.id); if (h && h.tap) return; if (harvesting.delete(player.id)) { send(player, "pkfarm:clipStop", {}); stopFx(player, h); } });
onClient("pkfarm:harvest", (player, d) => {
  const h = harvesting.get(player.id);
  if (h && h.tap) return;   // v3.22.0 กดทีเดียว: ได้ของตอนจบท่าเอง (ตัวเกมเก่าส่งมาทันทีก็ไม่นับ)
  harvesting.delete(player.id);
  if (!d || !h || h.id !== d.id || !bag()) return;
  if (isBinId(h.id)) return binHarvest(player, h);   // v3.8.0 ถังหมักปุ๋ย
  if (isTap()) return;   // เพิ่งสลับโหมด
  doHarvest(player, h);
});
function doHarvest(player, h) {
  if (!isTap() && Date.now() - h.t < settings.harvest.holdSec * 1000 - 400) {
    if (Date.now() - h.t < settings.harvest.holdSec * 500) watch(player, "เก็บผลผลิตเร็วกว่าเวลากดค้างมาก", 1, `${Date.now() - h.t}ms`); // v3.0.2
    return toast(player, "กดค้างให้ครบเวลาก่อน", false);
  }
  const r = ripePot(player, h.id);
  if (!r.pt) return toast(player, r.msg, false);
  const sum = new Map(), seedIds = new Set();
  const names = new Set();
  for (const p of r.inside) {
    const t = typeById(p.type); if (!t) continue;
    names.add(t.name);
    const ab = plantAb(p), mult = num(ab.yield || 1, 0.1, 10, 1), seedPct = Math.min(100, (Number(t.seedReturnPct) || 0) + (Number(ab.seed) || 0));
    for (const y of t.yields || []) {
      if (yieldPct(y) < 100 && Math.random() * 100 >= yieldPct(y)) continue;   // v3.5.0 ดรอปยาก: ไม่ออกรอบนี้
      let n = Math.round(randInt(y.min, y.max) * mult);
      if (p.gnomeAte) n = Math.floor(n * (Number.isFinite(p.gnomeMul) ? p.gnomeMul : 0.5));   // v3.15.0 🐾 โนมกินไปแล้ว
      if (n > 0) sum.set(y.itemId, (sum.get(y.itemId) || 0) + n);
    }
    if (t.seed && seedPct > 0 && Math.random() * 100 < seedPct) { sum.set(t.seed, (sum.get(t.seed) || 0) + 1); seedIds.add(t.seed); }
  }
  const gets = [...sum].map(([itemId, qty]) => ({ itemId, qty }));
  if (gets.length) {
    const g = bag().giveMany(player, gets);
    if (!g.ok) { send(player, "pkfarm:got", { items: [], bad: `กระเป๋าเต็ม เก็บไม่ได้${g.msg ? ` (${g.msg})` : ""}`, pos: gotPos(settings.harvest.got) }); return; }
  }
  for (const g of gets) if (!seedIds.has(g.itemId)) questEvent(player, "farm", { id: g.itemId, name: bag().itemLabel(g.itemId), n: g.qty });   // v3.1.0 ภารกิจ: เก็บผลผลิต (+ เก็บไอเทมได้เอง)
  tellStolen(player, r.inside, r.pt);
  for (const p of r.inside) removePlant(p, null);
  // v2.3.4 ข้อความพิเศษตอนเก็บ (ตั้งแยกต่อพืช)
  const msgs = [...new Set(r.inside.map((p) => (fxT(typeById(p.type)) || {}).hvMsg).filter(Boolean))];
  msgs.forEach((m, i) => setTimeout(() => toast(player, m), 300 + i * 900));
  // v2.8.0 ท่าตอนเกิดเหตุการณ์พิเศษ: เล่นหลังเก็บเสร็จ (ชุดแรกที่ตั้งไว้)
  const hvA = r.inside.map((p) => (fxT(typeById(p.type)) || {}).hvAnim).find(Boolean);
  if (hvA && (effOk() || String(hvA).startsWith("clip:"))) setTimeout(() => { try { fxPlay(player, { anim: hvA }, { at: { x: r.b.x, y: r.b.y, z: r.b.z, areaId: r.b.areaId } }, 3); } catch (e) { console.error(`[${RES}] effects play:`, e && e.message); } }, 300);
  if (settings.harvest.fx) fxOnce(settings.harvest.fx, { x: r.b.x, y: r.b.y, z: r.b.z + 40, areaId: r.b.areaId }, 1, 4);
  // v2.2.0 การ์ด "ได้รับ" ชิดซ้ายกลางจอ (ผลผลิตก่อน เมล็ดคืนแยกการ์ด)
  let cat = {}; try { for (const it of bag().items() || []) cat[it.id] = it; } catch { cat = {}; }
  const imgOf = (id) => { const it = cat[id]; if (it && it.image) return it.image; const ty = typesData.list.find((t) => (t.yields || []).some((y) => y.itemId === id)); if (ty && ty.yieldImage) return ty.yieldImage; const ts = typesData.list.find((t) => t.seed === id); return ts && ts.seedImage ? ts.seedImage : ""; };
  const cards = gets.slice().sort((a, b) => (seedIds.has(a.itemId) ? 1 : 0) - (seedIds.has(b.itemId) ? 1 : 0))
    .map((g) => ({ label: bag().itemLabel(g.itemId), qty: g.qty, img: imgOf(g.itemId), note: seedIds.has(g.itemId) ? "เมล็ดคืน" : "" }));
  const gc = settings.harvest.got || {};
  send(player, "pkfarm:got", { items: cards, bad: cards.length ? "" : "รอบนี้ไม่ได้ผลผลิต", sec: gc.sec || 4, pos: gotPos(gc) });
  workFor(player, 60);
  log("farmHarvest", player, null, { plant: [...names].join(", "), n: r.inside.length, got: gets, point: r.pt.name });
  // v2.4.1 🩸 ชุดสถานะ (ตั้งแยกต่อพืช) เริ่มหลังเก็บเสร็จเท่านั้น
  if (effOk()) {
    const sts = [...new Set(r.inside.flatMap((p) => { const t = fxT(typeById(p.type)) || {}; return [(t.fxSets || {}).st, comboSt(hvSets(t).combo)]; }).filter(Boolean))];   // v2.7.0 + สถานะในชุดรวม
    sts.forEach((id, i) => setTimeout(() => { try { effects().status(player, id); } catch { /* ไม่เป็นไร */ } }, 200 + i * 600));
  }
}
// v3.10.0 /binprobe: ลองหาค่าข้างในโมเดลถังหมัก (หรือโมเดลอื่น) ที่ปิดป้ายของเกมได้ · วางถังทดลองบนเครื่องคนพิมพ์คนเดียว
//   /binprobe [พาธ]          วางถังทดลองตรงหน้า แล้วไล่อ่านชื่อค่าที่น่าจะคุมป้าย บอกในแชตว่าชื่อไหนมีอยู่จริง
//   /binprobe get ชื่อ        อ่านค่าเดียว      /binprobe set ชื่อ ค่า   เปลี่ยนค่า (ทั้งตอนนี้ และวางใหม่โดยตั้งค่าก่อนถังเริ่มทำงาน)
//   /binprobe call ชื่อ       สั่งคำสั่งของถัง  /binprobe off           เอาถังทดลองออก
Events.on("chatCommand", (player, message, command, args) => {
  if (String(command || "").replace(/^\//, "").toLowerCase() !== "binprobe") return;
  const say = (t, ok) => { try { farmSay(player, `🧪 ${t}`, ok); } catch { /* ไม่เป็นไร */ } };
  if (!anyPerm(player, "farmPoints", "farmSettings")) return say("คำสั่งนี้สำหรับแอดมินฟาร์ม", false);
  const a = Array.isArray(args) && args.length ? args.map(String) : String(message || "").trim().split(/\s+/).slice(1);
  let op = String(a[0] || "").toLowerCase(), rest = a.slice(1);
  if (!["get", "set", "call", "off", "scan"].includes(op)) { rest = a; op = "scan"; }
  const at = posOf(player); if (!at && op === "scan") return say("อ่านตำแหน่งไม่ได้", false);
  let path = op === "scan" ? rest.find((x) => isGamePath(x)) || "" : "";
  if (op === "scan" && !path) {   // ไม่ใส่พาธ = ใช้โมเดลของถังที่ใกล้ที่สุด (ไม่มีถังใกล้ = โมเดลกลาง)
    let best = null, bd = 1500;
    for (const b of binData.list || []) { const d = Math.hypot(b.x - at.x, b.y - at.y); if (d < bd) { bd = d; best = b; } }
    path = best ? binModel(best) : (settings.compost || COMPOST_DEFAULT).model || BIN_MODEL;
    if (path === BIN_NONE) path = BIN_MODEL;   // v3.17.0 ถังแบบจุด = ลองกับถังหมักของเกม
  }
  const f = at ? frontOf(at, 250) : { x: 0, y: 0, z: 0, yaw: 0 };
  send(player, "pkfarm:probe", { op, path, name: String(rest[0] || ""), value: rest.slice(1).join(" "), x: f.x, y: f.y, z: f.z, yaw: f.yaw });
  if (op === "scan") say(`วางถังทดลองตรงหน้า (เห็นคนเดียว) แล้วไล่อ่านค่า: ${path}`, true);
});
onClient("pkfarm:probeRes", (player, raw) => {
  let d = raw; if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = null; } }
  if (!d || !Array.isArray(d.lines) || !anyPerm(player, "farmPoints", "farmSettings")) return;
  for (const ln of d.lines.slice(0, 14)) { try { farmSay(player, `🧪 ${String(ln).slice(0, 240)}`, d.ok !== false); } catch { /* ไม่เป็นไร */ } }
  console.log(`[${RES}] binprobe ${player.nickname || player.id}: ${d.lines.join(" | ")}`);
});
// v3.12.0 /herbprobe: ลองกระถางและหม้อของเกมเอง (ระบบ Herbology / Brewing ของ ArcaneMP) · ไม่ยุ่งกับฟาร์มจริง
//   ของทดลองเป็นของเซิร์ฟ = ทุกคนเห็น · เก็บไว้ในหน่วยความจำ restart แล้วหาย · /herbprobe off เอาออกหมด
const HP = { plots: [], pots: [], next: 0 };
const HP_SIZES = { small: "Small_Plant", s: "Small_Plant", medium: "Medium_Plant", m: "Medium_Plant", large: "Large_Plant", l: "Large_Plant" };
const HP_HELP = [
  "กระถาง: /herbprobe plot [small|medium|large] [hide] · plant ชื่อพืช · grow 50 · ripe · fert ชื่อปุ๋ย · harvest · state · clear",
  "หม้อ: /herbprobe cauldron รหัสหม้อ [ชื่อของ] [นาที] · cset ชื่อของ [นาที] · cdone · cstate",
  "ฝนที่กระถางฟาร์มใกล้สุด: /herbprobe rain [small|medium|large] [จมลงกี่ ซม.] · fertfx = ปุ๋ย + ฝน",
  "ดูชื่อที่เกมใช้: /herbprobe ids (เข้าห้องต้องประสงค์ก่อน จะเห็นรหัสหม้อ) · /herbprobe list · เอาออก: /herbprobe off",
];
function hpStateText(p) {
  if (!p) return "ไม่เจอกระถาง";
  const nm = ["ว่าง", "กำลังโต", "โตเต็ม", "-", "โตซ้ำ"][p.state] || String(p.state);
  return `กระถาง ${p.uid}: ${p.plotSize || ""} · พืช ${p.plantId || "-"} · ปุ๋ย ${p.fertilizerId || "-"} · ${nm} · ${Math.round(Number(p.progress || 0) * 100)}%`;
}
function hpCauldronText(c) {
  if (!c) return "ไม่เจอหม้อ";
  const nm = ["ว่าง", "กำลังทำ", "เสร็จแล้ว"][c.state] || String(c.state);
  return `หม้อ ${c.uid}: ${c.registryId || "-"} · ของ ${c.potionId || "-"} · ${nm} · เหลือ ${Math.ceil(Number(c.remainingMs || 0) / 1000)} วิ · ได้ ${c.yield || 0}`;
}
Events.on("chatCommand", (player, message, command, args) => {
  if (String(command || "").replace(/^\//, "").toLowerCase() !== "herbprobe") return;
  const say = (t, ok = true) => { try { farmSay(player, `🌿 ${String(t).slice(0, 240)}`, ok); } catch { /* ไม่เป็นไร */ } };
  if (!anyPerm(player, "farmPoints", "farmSettings")) return say("คำสั่งนี้สำหรับแอดมินฟาร์ม", false);
  const a = Array.isArray(args) && args.length ? args.map(String) : String(message || "").trim().split(/\s+/).slice(1);
  const op = String(a[0] || "").toLowerCase(), rest = a.slice(1);
  const H = typeof Herbology !== "undefined" ? Herbology : null, Br = typeof Brewing !== "undefined" ? Brewing : null;
  const lastPlot = HP.plots[HP.plots.length - 1], lastPot = HP.pots[HP.pots.length - 1];
  const try_ = (fn) => { try { return fn(); } catch (e) { say(`ผิดพลาด: ${(e && e.message) || e}`, false); return undefined; } };
  const res = (ok, good, bad) => say(ok ? good : `${bad} (เกมไม่รับ)`, !!ok);
  if (!op || op === "help") return HP_HELP.forEach((l) => say(l));
  if (op === "list") {
    const keys = (gamedata.families || []).map((f) => f.key).filter(Boolean);
    say(`ชื่อพืชในเกมที่ฉันรู้ ${keys.length} ชื่อ (เดาว่าใช้กับ plant ได้):`);
    for (let i = 0; i < keys.length; i += 10) say(keys.slice(i, i + 10).join(" · "));
    return;
  }
  if (op === "ids") { send(player, "pkfarm:herbIds", {}); return say("ขอรายชื่อจากเครื่องคุณ รอสักครู่..."); }
  if (op === "rain" || op === "fertfx") {   // v3.13.0 ลองฝน (+ ปุ๋ย) ของเกมที่กระถางฟาร์มใกล้ตัว · /herbprobe rain [small|medium|large] [จมลงกี่ ซม.]
    if (!H) return say("เซิร์ฟนี้ไม่มีระบบ Herbology (ArcaneMP รุ่นเก่า)", false);
    const at = posOf(player); if (!at) return say("อ่านตำแหน่งไม่ได้", false);
    const near = nearPotBase(at, 1500); if (!near) return say("ไม่มีกระถางฟาร์มในระยะ 15 ม.", false);
    const base = cleanRain((settings.can || {}).rain), sz = HP_SIZES[String(rest[0] || "").toLowerCase()], dep = Number(rest[1]);
    const rain = { ...base, ...(sz ? { size: sz } : {}), ...(Number.isFinite(dep) ? { u: -Math.abs(dep) } : {}) };
    const gf = (settings.gfert || GFERT_DEFAULT);
    const uid = playRain(near, rain, at, op === "fertfx" ? { fert: gf.id, sec: Math.max(gf.sec, 7) } : {});
    return say(uid ? `${op === "rain" ? "ฝน" : "ปุ๋ย + ฝน"}ที่กระถางใกล้สุด · ${rain.size} · สูง-ต่ำ ${rain.u} ซม. · หายเองใน ${op === "fertfx" ? Math.max(gf.sec, 7) : rain.sec} วิ` : "เกมไม่ยอมวางกระถางเกม", !!uid);
  }
  if (op === "off") {
    let n = 0;
    for (const u of HP.plots) if (H && try_(() => H.remove(u))) n++;
    for (const u of HP.pots) if (Br && try_(() => Br.remove(u))) n++;
    HP.plots = []; HP.pots = [];
    return say(`เอาของทดลองออกแล้ว ${n} ชิ้น`);
  }
  const PLOT_OPS = ["plot", "plant", "grow", "ripe", "fert", "harvest", "state", "clear"];
  const POT_OPS = ["cauldron", "cset", "cdone", "cstate"];
  if (!PLOT_OPS.includes(op) && !POT_OPS.includes(op)) { say(`ไม่รู้จัก "${op}"`, false); return HP_HELP.forEach((l) => say(l)); }
  if (PLOT_OPS.includes(op) && !H) return say("เซิร์ฟนี้ไม่มีระบบ Herbology (ArcaneMP รุ่นเก่า)", false);
  if (POT_OPS.includes(op) && !Br) return say("เซิร์ฟนี้ไม่มีระบบ Brewing (ArcaneMP รุ่นเก่า)", false);
  if (op === "plot" || op === "cauldron") {
    const at = posOf(player); if (!at) return say("อ่านตำแหน่งไม่ได้", false);
    const f = frontOf(at, 200);
    const opt = {}; if (at.areaId && at.areaId !== "Overland") opt.map = at.areaId;
    try { const vw = player.virtualWorld; if (Number.isFinite(vw) && vw) opt.virtualWorld = vw; } catch { /* ไม่เป็นไร */ }
    if (op === "plot") {
      const size = HP_SIZES[String(rest[0] || "medium").toLowerCase()] || "Medium_Plant";
      if (rest.some((x) => /^hide$/i.test(x))) opt.hideReadyIcon = true;
      const uid = try_(() => H.place(size, f.x, f.y, f.z, opt));
      if (!uid) return say(`วางกระถาง ${size} ไม่ได้ (เกมไม่รับ)`, false);
      HP.plots.push(uid);
      return say(`วางกระถาง ${size} แล้ว (รหัส ${uid}${opt.hideReadyIcon ? " · ซ่อนป้ายตอนโตเต็ม" : ""}) · ต่อไป: /herbprobe plant ชื่อพืช`);
    }
    const reg = String(rest[0] || "");
    if (!reg) return say("ต้องใส่รหัสหม้อ เช่น /herbprobe cauldron รหัส · ดูรหัสด้วย /herbprobe ids ในห้องต้องประสงค์", false);
    const uid = 7700001 + (HP.next++);
    const ok = try_(() => Br.place(uid, reg, f.x, f.y, f.z, f.yaw || 0, opt));
    if (!ok) return say(`วางหม้อ ${reg} ไม่ได้ (เกมไม่รับรหัสนี้)`, false);
    HP.pots.push(uid);
    say(`วางหม้อ ${reg} แล้ว (รหัส ${uid})`);
    if (rest[1]) { const min = Math.max(0.1, Number(rest[2]) || 1); res(try_(() => Br.set(uid, { state: 1, potionId: String(rest[1]), yield: 1, remainingMs: Math.round(min * 60000), brewerId: player.id })), `ตั้งให้กำลังทำ ${rest[1]} อีก ${min} นาที · ดูว่าป้ายเกมขึ้นรูปอะไร`, `ตั้งของ ${rest[1]} ไม่ได้`); }
    return;
  }
  if (PLOT_OPS.includes(op)) {
    if (!lastPlot) return say("ยังไม่มีกระถางทดลอง พิมพ์ /herbprobe plot ก่อน", false);
    if (op === "plant") { const id = String(rest[0] || ""); if (!id) return say("ต้องใส่ชื่อพืช เช่น /herbprobe plant Mandrake · ดูชื่อด้วย /herbprobe list", false); return res(try_(() => H.plant(lastPlot, id, player.id)), `ปลูก ${id} แล้ว · ${hpStateText(try_(() => H.get(lastPlot)))}`, `ปลูก ${id} ไม่ได้`); }
    if (op === "grow") { const pct = Math.max(0, Math.min(100, Number(rest[0]) || 50)); return res(try_(() => H.setGrowth(lastPlot, 1, pct / 100)), `ตั้งความโต ${pct}% แล้ว · ดูว่าป้ายเกมขึ้นเวลาเท่าไหร่`, "ตั้งความโตไม่ได้"); }
    if (op === "ripe") return res(try_(() => H.setGrowth(lastPlot, 2, 1)), "ตั้งเป็นโตเต็มแล้ว · ลองกด F เก็บดู", "ตั้งเป็นโตเต็มไม่ได้");
    if (op === "fert") { const id = String(rest[0] || ""); if (!id) return say("ต้องใส่ชื่อปุ๋ย", false); return res(try_(() => H.fertilize(lastPlot, id)), `ใส่ปุ๋ย ${id} แล้ว`, `ใส่ปุ๋ย ${id} ไม่ได้`); }
    if (op === "harvest") return res(try_(() => H.harvest(lastPlot)), "เก็บแล้ว", "เก็บไม่ได้ (ต้องโตเต็มก่อน)");
    if (op === "clear") return res(try_(() => H.clear(lastPlot)), "ล้างกระถางแล้ว", "ล้างไม่ได้");
    return say(hpStateText(try_(() => H.get(lastPlot))));
  }
  if (!lastPot) return say("ยังไม่มีหม้อทดลอง พิมพ์ /herbprobe cauldron รหัส ก่อน", false);
  if (op === "cset") { const id = String(rest[0] || ""); if (!id) return say("ต้องใส่ชื่อของ", false); const min = Math.max(0.1, Number(rest[1]) || 1); return res(try_(() => Br.set(lastPot, { state: 1, potionId: id, yield: 1, remainingMs: Math.round(min * 60000), brewerId: player.id })), `ตั้งให้กำลังทำ ${id} อีก ${min} นาที`, `ตั้งของ ${id} ไม่ได้`); }
  if (op === "cdone") return res(try_(() => Br.set(lastPot, { state: 2, remainingMs: 0 })), "ตั้งเป็นเสร็จแล้ว · ลองกด F เก็บดู", "ตั้งเป็นเสร็จไม่ได้");
  return say(hpCauldronText(try_(() => Br.get(lastPot))));
});
onClient("pkfarm:herbIdsRes", (player, raw) => {
  let d = raw; if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = null; } }
  if (!d || !Array.isArray(d.lines) || !anyPerm(player, "farmPoints", "farmSettings")) return;
  for (const ln of d.lines.slice(0, 16)) { try { farmSay(player, `🌿 ${String(ln).slice(0, 240)}`, true); } catch { /* ไม่เป็นไร */ } }
  console.log(`[${RES}] herbprobe ids ${player.nickname || player.id}: ${d.lines.join(" | ")}`);
});
// v2.6.10 /farmcheck: เช็กว่าทำไมป้าย/ปุ่ม F ไม่ขึ้น (พิมพ์ในแชต ผลขึ้นในแชตและ console)
Events.on("chatCommand", (player, message, command) => {
  if (String(command || "").toLowerCase() !== "farmcheck") return;
  // v2.9.6 บอกค่าบัวของจุดปลูกที่ใกล้ที่สุด เพื่อหาว่าทำไมตอนปลูกจริงบัวไม่ตรงกับตอนปรับ
  try {
    const at = posOf(player);
    let best = null, bd = 800;
    for (const q of pointsData.list) { const bq = basePose(q); if (!at || !bq) continue; const d = Math.hypot(bq.x - at.x, bq.y - at.y, bq.z - at.z); if (d < bd) { bd = d; best = { q, bq }; } }
    if (best) {
      const tp = best.q.tpl ? tplById(best.q.tpl) : null, c = canOf(best.q), o = c.off || {};
      const su = []; for (const z of SIZES) for (const sl of ((best.q.slots || (tp && tp.slots) || {})[z] || [])) su.push(Number(sl.u) || 0);
      const line = `บัว: จุด "${best.q.name || best.q.id}" ห่าง ${Math.round(bd)} ซม. · แม่แบบ ${tp ? `"${tp.name}"` : "-"} · ใช้${tp && tp.can ? "บัวเฉพาะแม่แบบ" : "ค่ารวม"} · สูง ${o.u} หน้า ${o.f} ข้าง ${o.r} · จุดหมุนสูงกว่าเท้า ${Math.round(best.bq.z - (at.z - FEET))} ซม. · ช่องปลูกสูง ${su.length ? `${Math.min(...su)}–${Math.max(...su)}` : "-"} ซม.`;
      farmSay(player, `🫖 ${line}`, true);
      console.log(`[${RES}] farmcheck can ${player.nickname || player.id}: ${line} | ${JSON.stringify({ pt: { x: best.bq.x, y: best.bq.y, z: best.bq.z, yaw: best.bq.yaw }, at, can: c.off, tplCan: !!(tp && tp.can) })}`);
    }
  } catch (e) { console.warn(`[${RES}] farmcheck can: ${e.message}`); }
  try {   // v3.8.0 ถังหมักปุ๋ยที่ใกล้ที่สุด + ของที่ตัวเองหมักอยู่
    const at = posOf(player), now = Date.now(), cp = settings.compost || COMPOST_DEFAULT;
    let nb = null, nd = Infinity;
    for (const b of binData.list || []) { if (!at) break; const d = Math.hypot(b.x - at.x, b.y - at.y, b.z - (at.z - FEET)); if (d < nd) { nd = d; nb = b; } }
    const mine = jobsOf(acctKey(player)).map((b) => `${b.name}: ${binLabel(b.job.out)} ${binReady(b, now) ? "เสร็จแล้ว" : `อีก ${minText(b.job.readyAt - now)}`}`);
    const near = !nb ? "ยังไม่มีถังในแมพ" : `ใกล้สุด "${nb.name}" ห่าง ${Math.round(nd / 100)} ม. · ${!nb.job ? "ว่าง" : binReady(nb, now) ? `เสร็จแล้ว (${nb.job.ownerName})` : `${nb.job.ownerName} หมักอยู่ อีก ${minText(nb.job.readyAt - now)}`}`;
    {   // v3.11.0 รดน้ำ + คาถา Aguamenti
      const wt = typesData.list.filter((t) => waterOf(t)).map((t) => `${t.name} ทุก ${t.water.every} นาที`), now = Date.now(), dry = plantsData.list.filter((p) => thirsty(p, now));
      let sp = "ไม่มีระบบคาถา (ArcaneMP รุ่นเก่า)"; try { if (typeof Spells !== "undefined" && Spells.get) sp = Spells.get(AQUA_ID) ? "สร้างแล้ว" : "ยังไม่ได้สร้าง"; } catch { /* ไม่เป็นไร */ }
      let has = "?"; try { const sk = skillsApi(); has = sk ? (sk.has(player, "spell", "aguamenti") ? "มีแล้ว" : "ยังไม่มี") : "ไม่มี Portkey_Skills"; } catch { /* ไม่เป็นไร */ }
      farmSay(player, `💧 ต้องรดน้ำ: ${wt.join(" · ") || "-"} · ต้นที่ถึงรอบตอนนี้ ${dry.length} · คาถา Aguamenti ${settings.aqua.on ? sp : "ปิดอยู่"} · ของคุณ: ${has} · น้ำ: ${aquaFx() ? shortPath(aquaFx()) : "ไม่เจอ (ยิงแบบล่องหน)"} · ร่ายไม่ออก พิมพ์ /aquacheck`, true);
    }
    farmSay(player, `🪣 ถังหมักปุ๋ย ${(binData.list || []).length} ถัง · สูตร ${(cp.recipes || []).filter(recipeReady).length} · ${near} · ของคุณ: ${mine.join(" · ") || "-"}`, true);
  } catch (e) { console.warn(`[${RES}] farmcheck bin: ${e.message}`); }
  try {   // v3.15.0 🐾 โนม · ✍️ ลากเส้นรูน · 💧 ใครรดน้ำ
    const gs = settings.gnome;
    farmSay(player, `🐾 โนมกินพืชกลางคืน: ${gs.on ? "เปิด" : "ปิด"} · Portkey_Gnome ${gnomeApi() ? "พร้อม" : "ไม่มี หรือรุ่นเก่ากว่า 0.4.0"} · ตอนนี้${isNight() ? "กลางคืน" : "กลางวัน"} · มีโนมอยู่ ${raidsByPot.size} กระถาง · ใครไล่ได้: ${gs.who === "all" ? "ทุกคน" : "เจ้าของ"} · 🪄 ร่ายมนต์ก่อนปลูก: ${settings.rune.on ? `เปิด (รูปละ ${settings.rune.sec} วิ · เพอร์เฟกต์ลด ${settings.rune.bonus} นาที)` : "ปิด"} · ✂️ เก็บแบบ Diffindo: ${settings.harvest.diff.on ? "เปิด" : "ปิด"} · 💧 ใครรดน้ำได้: ${settings.aqua.who === "all" ? "ทุกคน" : "คนปลูก"} · 🔇 ปิดเสียง: ${(settings.soundMute || []).length} ชื่อ`, true);
  } catch (e) { console.warn(`[${RES}] farmcheck gnome: ${e.message}`); }
  send(player, "pkfarm:state", clientState());
  setTimeout(() => send(player, "pkfarm:diag", {}), 500);
});
// v3.25.0 /aquacheck: หาว่าทำไมร่าย Aguamenti ไม่ออก (ผลขึ้นในแชท)
// /aquacheck · /aquacheck give (ให้คาถาตัวเองใหม่) · /aquacheck cast (ลองร่ายจากช่องคาถา) · /aquacheck base <ชื่อ> · /aquacheck plain on|off
function aquaCheck(player, args) {
  const a = (args || []).map((x) => String(x || "").trim()).filter(Boolean), op = (a[0] || "").toLowerCase();
  const admin0 = can(player, "farmPoints");
  if (op && op !== "cast" && !admin0) return farmSay(player, "💧 คำสั่งนี้ใช้ได้เฉพาะแอดมินฟาร์ม (ดูผลเฉยๆ พิมพ์ /aquacheck)", false);
  if (op === "base") {
    const b = AQUA_BASES.find((x) => x.toLowerCase() === String(a[1] || "").toLowerCase());
    if (!b) return farmSay(player, `💧 ต้นแบบที่ใช้ได้: ${AQUA_BASES.join(", ")} (ตอนนี้ ${settings.aqua.base})`, false);
    settings.aqua.base = b; save("settings");
    const ok = defineAqua(true);
    farmSay(player, ok ? `💧 สร้างคาถาใหม่จาก ${b} แล้ว · ออกเกมเข้าใหม่ แล้วลองร่ายอีกครั้ง` : `💧 สร้างจาก ${b} ไม่ผ่าน: ${aquaDef.errs.slice(-1)[0] || "-"}`, ok);
    return;
  }
  if (op === "plain") {
    settings.aqua.plain = /^(on|1|yes|เปิด)$/i.test(a[1] || ""); save("settings");
    const ok = defineAqua(true);
    farmSay(player, `💧 สร้างแบบเรียบ ${settings.aqua.plain ? "เปิด" : "ปิด"} · ${ok ? "สร้างผ่าน ออกเกมเข้าใหม่แล้วลองร่าย" : `ไม่ผ่าน: ${aquaDef.errs.slice(-1)[0] || "-"}`}`, ok);
    return;
  }
  if (op === "give") {
    const sk = skillsApi(); if (!sk) return farmSay(player, "💧 ไม่มี Portkey_Skills ให้คาถาไม่ได้", false);
    let e = ""; try { if (sk.revoke) sk.revoke(player, "spell", "aguamenti"); e = sk.grant(player, "spell", "aguamenti") || ""; } catch (x) { e = String((x && x.message) || x); }
    return farmSay(player, e ? `💧 ให้คาถาไม่ได้: ${e}` : "💧 ให้คาถา Aguamenti ตัวเองใหม่แล้ว (ถอนแล้วให้ใหม่) · ลองร่ายอีกครั้ง", !e);
  }
  // ผลฝั่งเซิร์ฟ
  let info = null, sp = "ไม่มีระบบคาถา (ArcaneMP รุ่นเก่า)";
  try { if (typeof Spells !== "undefined" && Spells.get) { info = Spells.get(AQUA_ID); sp = info ? "สร้างแล้ว" : "ยังไม่ได้สร้าง"; } } catch (e) { sp = `อ่านไม่ได้: ${e && e.message}`; }
  farmSay(player, `💧 [1] ระบบคาถา Aguamenti: ${settings.aqua.on ? "เปิด" : "ปิด (เปิดในหน้าตั้งค่า)"} · ในเกม: ${sp}${info && info.lock ? ` · ชื่อล็อก ${info.lock}` : ""}${info && info.base ? ` · ต้นแบบ ${info.base}` : ""}`, !!info);
  farmSay(player, `💧 [2] สร้างครั้งล่าสุด: ${aquaDef.ok === null ? "ยังไม่เคยสร้าง" : aquaDef.ok ? `ผ่าน (${aquaDef.used})` : "ไม่ผ่านทุกแบบ"}${aquaDef.errs.length ? ` · เกมตอบ: ${aquaDef.errs.join(" | ")}` : ""}`, aquaDef.ok !== false);
  let has = "?", blocked = "";
  try { const sk = skillsApi(); has = sk ? (sk.has(player, "spell", "aguamenti") ? "มีแล้ว" : "ยังไม่มี") : "ไม่มี Portkey_Skills"; if (sk && sk.castBlocked) blocked = sk.castBlocked(player) || ""; } catch { /* ไม่เป็นไร */ }
  farmSay(player, `💧 [3] ตัวละครนี้: ${has}${blocked ? ` · ตอนนี้ถูกห้ามร่ายเวท: ${blocked}` : ""} · ให้คาถาทุกคนอัตโนมัติ: ${settings.aqua.giveAll ? "เปิด" : "ปิด"}`, has === "มีแล้ว" && !blocked);
  farmSay(player, "💧 [4] กำลังถามฝั่งเกม...", true);
  send(player, "pkfarm:aquaProbe", { id: AQUA_ID, lock: (info && info.lock) || `Spell_${AQUA_ID}`, cast: op === "cast" });
}
onClient("pkfarm:aquaProbeRes", (player, raw) => {
  let d = raw; if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = {}; } }
  d = d || {};
  const t = (v, n = 160) => String(v === undefined || v === null ? "-" : v).slice(0, n);
  farmSay(player, `💧 [4] ฝั่งเกม · ช่องคาถาชุดนี้: ${t(d.slots)} · Aguamenti อยู่ช่อง ${d.slot >= 0 ? d.slot + 1 : "ไม่เจอ"} · ล็อกในเกม: ${d.unlocked === true ? "ปลดแล้ว" : d.unlocked === false ? "ยังล็อกอยู่" : "อ่านไม่ได้"}`, d.unlocked !== false && d.slot >= 0);
  if (d.cast) farmSay(player, `💧 [5] ลองร่าย: ช่อง ${t(d.castRes)} · ตามชื่อ ${t(d.recRes)} · ร่ายออกจริง: ${t(d.fired)} · ถูกห้าม: ${t(d.blocked)}${d.again ? ` · ล็อกแล้วปลดใหม่ ลองอีกครั้ง: ${t(d.again)}` : ""}`, !!d.fired && d.fired !== "-");
  else farmSay(player, "💧 ลองร่ายให้ดูผล: /aquacheck cast · แอดมินลองแก้: /aquacheck give · /aquacheck base Incendio · /aquacheck plain on", true);
});
onClient("pkfarm:diagRes", (player, raw) => {
  let c = raw; if (typeof c === "string") { try { c = JSON.parse(c); } catch { c = {}; } }
  c = c || {};
  let propsN = -1; try { propsN = props() ? (props().list() || []).length : -1; } catch { propsN = -2; }
  const noBase = pointsData.list.filter((pt) => !pt.temp && !basePose(pt)).length;
  const srv = `ฟาร์ม v${VERSION} · ชนิดพืช ${typesData.list.length} · แม่แบบ ${tplData.list.length} · จุดปลูก ${pointsData.list.length} (หาพร็อพไม่เจอ ${noBase}) · ต้น ${plantsData.list.length} · พร็อพในระบบ ${propsN < 0 ? "ไม่พร้อม" : propsN}${brokenStores.length ? ` · ⚠️ ไฟล์อ่านไม่ได้ (ไม่บันทึก): ${brokenStores.join(", ")}` : ""}`;
  const why = !c.st ? "ยังไม่ได้รับข้อมูลฟาร์ม" : !c.view || !c.viewReady ? "หน้าป้ายยังไม่โหลด" : c.otherUi ? "มีหน้าต่างอื่นค้างว่าเปิดอยู่" : c.adminUi ? "เมนูแอดมินค้างว่าเปิดอยู่" : c.picker ? "หน้าต่างปลูกค้าง" : !c.pots ? "ไม่มีกระถางในข้อมูล" : c.nearPot > c.reach + 100 ? `อยู่ห่างกระถาง ${c.nearPot} ซม. (ต้องใกล้กว่า ${c.reach + 100})` : "ปกติ";
  const cli = `เครื่องคุณ: ข้อมูล ${c.st ? "✓" : "✗"} · หน้าป้าย ${c.viewReady ? "✓" : "✗"} · หน้าต่างอื่น ${c.otherUi ? "ค้าง" : "-"} · แอดมิน ${c.adminUi ? "ค้าง" : "-"} · กระถาง ${c.pots} · ต้น ${c.plants} · ใกล้สุด ${c.nearPot} ซม. · F ${c.goal || "-"}`;
  try { farmSay(player, `🌱 farmcheck · ${srv}`, true); farmSay(player, `🌱 ${cli}`, true); farmSay(player, `🌱 สรุป: ${why}`, why === "ปกติ"); } catch { /* ไม่เป็นไร */ }
  console.log(`[${RES}] farmcheck ${player.nickname || player.id}: ${srv} | ${JSON.stringify(c)}`);
});
onClient("pkfarm:hello", (player) => { send(player, "pkfarm:state", clientState()); deliverStolen(player); setTimeout(() => { const e = giveAqua(player); if (e && e !== "ไม่มี Portkey_Skills" && e !== "character not loaded") console.warn(`[${RES}] give Aguamenti: ${e}`); }, 4000); });
// v3.11.0 กด F ที่กระถางที่ขึ้น 💧 = รดน้ำ (ท่าร่ายไม้ + สายน้ำ)
onClient("pkfarm:water", (player, d) => {
  d = typeof d === "string" ? (() => { try { return JSON.parse(d); } catch { return {}; } })() : d || {};
  const r = checkPoint(player, String(d.id || "")); if (r.msg) return toast(player, r.msg, false);
  const now = Date.now(), n = waterPot(player, r.pt.id, now);
  if (typeof n !== "number") return toast(player, n, false);
  const cs = canOf(r.pt), me = posOf(player), spot = { x: r.b.x, y: r.b.y, z: r.b.z, yaw: r.b.yaw || 0, areaId: r.b.areaId, potFrame: true };
  const rained = cs.style === "rain" && playRain(spot, cs.rain, me, {});   // v3.13.0 🧪 ฝนของเกม
  if (!rained && !cs.noWater) playCan(spot, { ...cs, model: "", sec: 3 }, me, {});
  const sc = styleClip(cs); send(player, "pkfarm:clip", { clip: (rained ? sc.clip : cs.clip) || CAST_CLIP, seconds: rained ? sc.sec : 3 });
  toast(player, `💧 รดน้ำแล้ว ${n} ต้น`, true);
  log("farmWater", player, null, { by: "key", n, point: r.pt.name });
});
// v2.8.0 ทดสอบ: /seedtest เสกเมล็ดกับปุ๋ยเข้ากระเป๋าตัวเอง · /pottable ตั้งโต๊ะปลูกของเกมจากที่เล็งอยู่ (แอดมินฟาร์ม)
// แผงเมล็ด/ปุ๋ยในกระเป๋าขึ้นใต้หน้าต่างของเกมเมื่อกด F ตรงโต๊ะเหล่านี้ (ฝั่งผู้เล่นอยู่ที่ client/main.js)
const SEED_TEST_N = 3, FERT_TEST_N = 5;
function normKey(k) { return String(k || "").replace(/\.[^.:]+#\d+$/, "").slice(0, 200); }   // ตัดเลข #N ท้ายชื่อออก ให้ตรงกับฝั่ง client
function potKeys() { return (potData.list || []).map((x) => x.key); }
// v2.8.3 ตำแหน่งโต๊ะที่ตั้งจากสิ่งของเกม (ใช้เช็กตอนกด F ว่าเล็งใกล้โต๊ะไหม)
function potPts() { return (potData.list || []).filter((x) => Number.isFinite(x.x)).map((x) => ({ x: x.x, y: x.y, z: x.z })); }
function potDist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); }
const PT_NEAR_CM = 100;   // ใกล้กว่านี้ (ซม.) ถือว่าเป็นโต๊ะเดิม
// v3.25.0 ผลของคำสั่งเช็ก/คำสั่งแอดมินฟาร์ม ขึ้นในช่องแชท (อ่านย้อนได้ ไม่หายไปกับแจ้งเตือน) · ไม่มีแชท = แจ้งเตือนกลางแทน
function farmSay(player, text, ok = true) {
  try { if (typeof Chat !== "undefined" && Chat && typeof Chat.sendToPlayer === "function") { Chat.sendToPlayer(player, String(text), { author: "🌱 ฟาร์ม", color: ok === false ? 0xe08a7aff : 0xd9b46aff }); return; } } catch { /* ใช้แจ้งเตือนแทน */ }
  try { admin() && admin().say(player, text, ok); } catch { /* ไม่เป็นไร */ }
}
function seedTest(player) {
  if (!can(player, "farmPoints")) return farmSay(player, "🌱 เสกเมล็ดทดสอบได้เฉพาะแอดมินฟาร์ม", false);
  if (!bagOk()) return farmSay(player, "🌱 กระเป๋ายังไม่พร้อม", false);
  let seeds = 0, ferts = 0;
  for (const t of typesData.list) {
    if (!t.enabled || !t.seed) continue;
    const r = bag().give(player, t.seed, SEED_TEST_N);
    if (r && r.ok !== false) seeds++;
  }
  for (const f of settings.ferts || []) {
    if (!f.itemId) continue;
    const r = bag().give(player, f.itemId, FERT_TEST_N);
    if (r && r.ok !== false) ferts++;
  }
  farmSay(player, `🌱 เสกทดสอบแล้ว: เมล็ด ${seeds} ชนิด (ชนิดละ ${SEED_TEST_N}) · ปุ๋ย ${ferts} ชนิด (ชนิดละ ${FERT_TEST_N})`, true);
}
function potSet(player, arg) {
  if (!can(player, "farmPoints")) return farmSay(player, "🪴 ตั้งโต๊ะปลูกได้เฉพาะแอดมินฟาร์ม", false);
  if (arg === "clear") { potData.list = []; save("pottables"); pushAll(); return farmSay(player, "🪴 ล้างโต๊ะปลูกทั้งหมดแล้ว", true); }
  send(player, "pkfarm:aimReq", {});   // เครื่องแอดมินบอกว่ากำลังเล็งโต๊ะไหน แล้วค่อยบันทึกที่ pkfarm:aimRes
}
function panelData(player) {
  const view = itemViews(), seeds = [];
  for (const t of typesData.list) {
    if (!t.enabled || !t.seed) continue;
    const n = bag().count(player, t.seed);
    if (n < 1) continue;
    const v = view(t.seed, n);
    seeds.push({ label: v.label, icon: v.icon, image: v.image || (t.seedImage ? bag().imageBase + t.seedImage : ""), count: n });
  }
  const ferts = fertViews(player).filter((f) => f.count >= 1).map((f) => ({ label: f.label, icon: f.icon, image: f.image, count: f.count }));
  return { seeds, ferts };
}
Events.on("chatCommand", (player, message, command) => {
  const c = String(command || "").toLowerCase();
  if (c === "seedtest") return seedTest(player);
  if (c === "gnomeraid") return gnomeRaidCmd(player);   // v3.15.0 🐾
  if (c === "soundfind" || c === "soundtest" || c === "soundmute") return soundCmd(player, c, String(message || "").trim().split(/\s+/).slice(1));   // v3.16.0 🔇
  if (c === "pottable") return potSet(player, String(message || "").trim().split(/\s+/).pop());
  if (c === "aquacheck") return aquaCheck(player, String(message || "").trim().split(/\s+/).slice(1));   // v3.25.0 💧
});
// v2.8.2 รับเฉพาะโต๊ะปลูก: ชื่อหรือโมเดลต้องเป็นโต๊ะปลูก (มีคำว่า Potting หรือเป็นโมเดลในรายการปลูก)
function isPotLike(key, name) {
  const s = `${key} ${name}`;
  if (/pott/i.test(s)) return true;
  for (const m of POT_MODELS) if (m && s.includes(String(m))) return true;
  return false;
}
onClient("pkfarm:aimRes", (player, raw) => {
  if (!can(player, "farmPoints")) return;   // ผู้เล่นทั่วไปส่งคีย์โต๊ะมาเองไม่ได้
  let d = raw; if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = {}; } }
  d = d || {};
  const seen = String(d.info || "").slice(0, 160) || "ไม่มีอะไรโดนเลย";   // v2.8.2 บอกว่าจุดกลางจอโดนอะไร
  const L = d.loc, P = L && [L.x, L.y, L.z].every((v) => Number.isFinite(Number(v))) ? { x: Math.round(Number(L.x)), y: Math.round(Number(L.y)), z: Math.round(Number(L.z)) } : null;
  // v2.8.3 สิ่งของเกมที่ไม่ใช่วัตถุของแมพ: จดตำแหน่งจุดที่เล็งโดนแทนชื่อ
  if (!d.key && d.ent) {
    if (!P) return farmSay(player, `🪴 เล็งโดนสิ่งของเกมแต่อ่านตำแหน่งไม่ได้ (จุดกลางจอโดน: ${seen}) จึงยังไม่ได้บันทึก`, false);
    if (potData.list.some((x) => Number.isFinite(x.x) && potDist(x, P) <= PT_NEAR_CM)) return farmSay(player, "🪴 โต๊ะนี้ตั้งไว้แล้ว (ตำแหน่งใกล้กับที่เคยตั้ง)", true);
    if (potData.list.length >= 50) return farmSay(player, "🪴 ตั้งโต๊ะได้สูงสุด 50 โต๊ะ ล้างก่อนด้วย /pottable clear", false);
    const nm = seen.slice(0, 60);
    potData.list.push({ key: `pt:${P.x},${P.y},${P.z}`, name: nm, at: Date.now(), x: P.x, y: P.y, z: P.z });
    save("pottables"); pushAll();
    return farmSay(player, `🪴 ตั้งโต๊ะปลูกแล้ว: ${nm} ที่ตำแหน่ง ${P.x}, ${P.y}, ${P.z} (รวม ${potData.list.length} โต๊ะ)`, true);
  }
  const key = normKey(d.key), name = String(d.name || "").slice(0, 60) || key;
  if (!key) return farmSay(player, `🪴 ไม่เจอโต๊ะที่เล็งอยู่ (จุดกลางจอโดน: ${seen}) เล็งให้ตรงตัวโต๊ะแล้วพิมพ์ /pottable ใหม่`, false);
  if (!isPotLike(key, name)) return farmSay(player, `🪴 นี่ไม่ใช่โต๊ะปลูก: ${name} (จุดกลางจอโดน: ${seen}) จึงไม่ได้บันทึก`, false);
  if (potData.list.some((x) => x.key === key)) return farmSay(player, `🪴 โต๊ะนี้ตั้งไว้แล้ว: ${name}`, true);
  if (potData.list.length >= 50) return farmSay(player, "🪴 ตั้งโต๊ะได้สูงสุด 50 โต๊ะ ล้างก่อนด้วย /pottable clear", false);
  potData.list.push({ key, name, at: Date.now() });
  save("pottables"); pushAll();
  farmSay(player, `🪴 ตั้งโต๊ะปลูกแล้ว: ${name} (รวม ${potData.list.length} โต๊ะ)`, true);
});
onClient("pkfarm:panelReq", (player) => { if (bagOk()) send(player, "pkfarm:panel", panelData(player)); });
Events.on("playerDisconnect", (player) => { harvesting.delete(player.id); runes.delete(player.id); });
// v2.4.1 บอกคลังเอฟเฟกต์ว่าฟาร์มใช้ชุดไหนอยู่ที่ไหน (ขึ้นในบรรทัด "ใช้อยู่ที่")
function registerFxUsage() {
  const e = effects(); if (!e || typeof e.registerUsage !== "function") return false;
  try { oneSetMigrate(); } catch (ex) { console.error(`[${RES}] effect sets:`, ex && ex.message); }
  e.registerUsage(RES, () => {
    const out = [], hv = settings.harvest.sets || {};
    for (const k of FX_HV_KINDS) if (hv[k]) out.push({ kind: k, id: hv[k], where: "ฟาร์ม › เก็บเกี่ยว (ค่ากลาง)" });
    for (const t of typesData.list) for (const [k, v] of Object.entries(t.fxSets || {})) if (v && v !== "-") out.push({ kind: k, id: v, where: `ฟาร์ม › ${t.name}` });
    // v2.7.0 ชุดตอนปลูก (บัวรดน้ำ · แม่แบบ · เฉพาะพืช)
    const pk = (k) => (k === "done" ? "fx" : k);
    for (const [k, v] of Object.entries((settings.can || {}).sets || {})) if (v) out.push({ kind: pk(k), id: v, where: "ฟาร์ม › ปลูก (บัวรดน้ำ)" });
    for (const tp of tplData.list) for (const [k, v] of Object.entries((tp.can || {}).sets || {})) if (v) out.push({ kind: pk(k), id: v, where: `ฟาร์ม › ปลูก (แม่แบบ ${tp.name})` });
    for (const t of typesData.list) for (const [k, v] of Object.entries(t.plantSets || {})) if (v && v !== "-") out.push({ kind: pk(k), id: v, where: `ฟาร์ม › ปลูก › ${t.name}` });
    return out;
  });
  return true;
}

// ---------------------------------------------------------------------
// กระเป๋า: ไอเท็มปุ๋ย 2 ชนิด (สร้างให้ถ้ายังไม่มี) · เอาเมนู ถือ/เก็บ ของระบบเดิมออก
// ---------------------------------------------------------------------
const FARM_CATEGORY = { id: "farm", label: "ฟาร์ม", icon: "🌱" };
function registerWithBag() {
  const b = bag();
  if (!b || typeof b.ensureItem !== "function") { console.error(`[${RES}] Portkey_Bag not found! Install Portkey_Bag first.`); return false; }
  try { if (typeof b.unregisterItemMenu === "function") b.unregisterItemMenu("farm"); } catch { /* ไม่เป็นไร */ }
  try { if (typeof b.ensureCategory === "function") b.ensureCategory(FARM_CATEGORY); } catch { /* ไม่เป็นไร */ }   // v3.0.0 หมวด 🌱 ฟาร์ม ในกระเป๋า
  for (const f of settings.ferts || []) {
    if (!f.itemId) continue;
    const d = FERT_DEFAULT.find((x) => x.itemId === f.itemId);
    const at = abText(f.ab);
    b.ensureItem(f.itemId, { label: f.label || (d ? d.label : f.itemId), icon: "🧪", category: "farm", desc: `ใส่ตอนปลูกที่กระถาง${at ? ` · ${at}` : ""}` });
  }
  return true;
}

// ---------------------------------------------------------------------
// เมนู F6: แท็บ 🌱 ฟาร์ม
// ---------------------------------------------------------------------
const FARM_PERMS = [
  ["farmTypes", "ฟาร์ม: ตั้งค่าพืช", ["perm:farmManage"]],
  ["farmPoints", "ฟาร์ม: กำหนดจุดปลูก", ["perm:farmManage", "perm:farmPots"]],
  ["farmView", "ฟาร์ม: ดูต้นที่ปลูกอยู่และวาร์ปไปดู", ["admin", "perm:farmManage", "perm:farmPlants"]],
  ["farmRemove", "ฟาร์ม: ลบต้นไม้ของผู้เล่น", ["perm:farmManage", "perm:farmPlants"]],
  ["farmSettings", "ฟาร์ม: ตั้งค่าฟาร์ม", ["perm:farmManage"]],
];
const anyPerm = (player, ...k) => k.some((x) => can(player, x));
const err = (e) => ({ error: e });
const need = (player, perm) => (can(player, perm) ? null : err("คุณไม่มีสิทธิ์"));
// v2.4.1 รายการชุดจาก 🎬 คลังเอฟเฟกต์ ให้หน้า F6 เลือก (null = ยังไม่ได้ติดตั้ง Portkey_Effects)
function fxLists() {
  const e = effects();
  if (!e || typeof e.list !== "function") return null;
  // v2.7.6 หมวดไหนเรียกไม่ได้ ให้เป็นรายการว่าง (ไม่ทำให้ทุกช่องขึ้น "ติดตั้ง Portkey_Effects ก่อน")
  return Object.fromEntries(FX_TYPE_KINDS.map((k) => { try { return [k, e.list(k) || []]; } catch (ex) { console.warn(`[${RES}] effects.list(${k}): ${ex && ex.message}`); return [k, []]; } }));
}
function goneAt(p) { return p.ripe ? p.ripeAt + keepMs(p) : 0; }
function extState(player) {
  let propList = [];
  if (props() && anyPerm(player, "farmPoints")) { try { propList = props().list().map((x) => ({ id: x.id, name: x.name, model: x.model, x: x.x, y: x.y, z: x.z, areaId: x.areaId || "Overland", pot: POT_MODELS.has(x.model) })); } catch { propList = []; } }
  return {
    fxSets: fxLists(), version: VERSION, gamePlants: GAME_PLANTS.map((g) => { const f = famByKey(g.key); return { key: g.key, id: gameKeyId(g.key), name: f ? f.th : g.key, stages: f ? f.stages.filter(Boolean).length : 0, size: g.size, image: g.yieldImage }; }),
    types: typesData.list, points: pointsData.list.map((pt) => { const b = basePose(pt); return { ...pt, base: b, used: plantsAt(pt).length, sizeInUse: sizeInUse(pt), model: (b && b.model) || pt.model || "" }; }),
    templates: tplData.list,
    bins: (binData.list || []).map((b) => ({ ...b, model: binModel(b), ownModel: binModelOk(b.model) ? b.model : "", point: binIsPoint(b), ready: binReady(b) })), binDefault: BIN_MODEL,   // v3.8.0
    plants: can(player, "farmView") ? plantsData.list.map((p) => { const t = typeById(p.type); const pt = p.point ? pointById(p.point.id) : null; const f = p.fert ? fertOf(p.fert.itemId) : null; return { id: p.id, type: p.type, name: t ? t.name : p.type, owner: charOf(p.owner, p.ownerName), sub: subOf(p.owner, p.ownerName), ownerKey: p.owner, point: pt ? pt.name : "", pointId: pt ? pt.id : "", area: pt ? pt.area || "" : "", fert: f ? f.label : p.fert ? p.fert.itemId : "", plantedAt: p.plantedAt, x: p.x, y: p.y, z: p.z, ...growInfo(p), goneAt: goneAt(p) }; }) : [],
    settings, props: propList, propsOn: !!props(), bagOk: bagOk(), statusOn: !!(status() && typeof status().get === "function"), fpShared: !!fpCfg,
    items: bag() ? bag().items() : [], images: bag() ? bag().images().filter((x) => x.cat === "items" || x.cat === "signs" || x.cat === "icons") : [], imageBase: bag() ? bag().imageBase : "/Portkey_Bag/ui/",
    library: bag() ? bag().library() : { anims: [], props: [] }, now: Date.now(), me: posOf(player),
    sounds: (() => { try { const e = effects(); return e && typeof e.sounds === "function" ? e.sounds({ game: true }) : []; } catch { return []; } })(),   // v3.26.0 🔊 คลังเสียง (มินิเกม · เก็บด้วย Diffindo)
    fx: fxCatalog(), fxOn: fxOk(), waterAuto: autoWaterFx(), canDefault: CAN_MODEL, canModels: CAN_MODELS, castDefault: CAST_CLIP, potModels: [...new Set([SAMPLE_POT, ...POT_MODELS])],
    shops: bag() && typeof bag().shops === "function" ? bag().shops() : null, currency: bag() && bag().currency ? bag().currency() : "",
  };
}
const previewKeys = new Map();   // player.id -> { keys: [], timer }
function clearPreview(player) { const p = previewKeys.get(player.id); if (!p) return; clearTimeout(p.timer); if (p.tick) clearInterval(p.tick); for (const k of p.keys) dropObject(k); previewKeys.delete(player.id); }
function syncPlantsOf(pt) { for (const p of plantsAt(pt)) { if (placeOnPoint(p)) showPlant(p); } save("plants"); pushAll(); }
function deletePoint(pt, reason) {
  const inside = plantsAt(pt);
  for (const x of inside) removePlant(x, null);
  pointsData.list = pointsData.list.filter((x) => x !== pt);
  dropObject(ownPotKey(pt));
  save("points"); pushAll();
  if (reason) log("farmPoint", null, null, { delete: pt.name, reason, removedPlants: inside.length });
  return inside.length;
}
function propModel(pt) { if (!pt.propId || !props()) return ""; let pr = null; try { pr = props().get(pt.propId); } catch { pr = null; } return (pr && pr.model) || ""; }
function propScale(pt) { if (!pt.propId || !props()) return 1; let pr = null; try { pr = props().get(pt.propId); } catch { pr = null; } return (pr && Number(pr.scale)) || 1; }
function groundSlots() { const d = defaultSlots(); for (const z of SIZES) for (const sl of d[z]) sl.u = 0; return d; }
function pointFromProp(actor, pr, tpl) {
  if (pointsData.list.some((x) => x.propId === pr.id)) return null;
  // v2.0.0 แม่แบบที่ตรงกับทรงพร็อพนี้ (ล่าสุด) ใช้ให้เลย
  const tp = tpl || [...tplData.list].reverse().find((x) => x.model && x.model === pr.model) || null;
  const pt = { id: newId("k"), name: String(pr.name || "จุดปลูก").slice(0, 30), propId: pr.id, model: "", x: pr.x, y: pr.y, z: pr.z, yaw: pr.yaw || 0, areaId: pr.areaId || "Overland",
    slots: tp ? cleanSlots(tp.slots) : defaultSlots(), adj: tp ? cleanAdjMap(tp.adj) : {}, tpl: tp ? tp.id : "" };
  pointsData.list.push(pt);
  save("points");
  log("farmPoint", actor, null, { create: pt.name, prop: pr.id, template: tp ? tp.name : "" });
  return pt;
}
function cleanTpl(p, prev) {
  const t = prev ? clone(prev) : { id: newId("t") };
  if (p.name !== undefined) t.name = String(p.name).trim().slice(0, 40) || t.name || "แม่แบบ";
  if (p.model !== undefined) t.model = isGamePath(p.model) ? p.model : "";
  if (p.scale !== undefined) t.scale = num(p.scale, 0.05, 10, 1);
  if (p.slots !== undefined) t.slots = cleanSlots(p.slots);
  if (p.adj !== undefined) t.adj = cleanAdjMap(p.adj);
  if (p.can === null) delete t.can;   // v2.6.9 บัวเฉพาะแม่แบบ (ไม่มี = ใช้ค่ารวม)
  else if (p.can && typeof p.can === "object") t.can = cleanSettings({ can: p.can }, settings).can;
  for (const [k, v] of Object.entries({ name: "แม่แบบ", model: "", scale: 1, slots: defaultSlots(), adj: {} })) if (t[k] === undefined) t[k] = clone(v);
  if (!t.can && p.can !== null && settings.canTplV) t.can = clone(settings.can);   // v3.18.0 แม่แบบใหม่ได้แบบรดน้ำเริ่มต้นเป็นของตัวเอง
  return t;
}
const tplById = (id) => tplData.list.find((x) => x.id === id) || null;
function canOf(pt) { const tp = pt && pt.tpl ? tplById(pt.tpl) : null; return (tp && tp.can) || settings.can; }
function applyTpl(pt, tp) {
  const slots = cleanSlots(tp.slots);
  // ช่องที่มีต้นปลูกอยู่ต้องยังมีอยู่ในแม่แบบ (ต้นจะย้ายตามช่องใหม่ ไม่หาย)
  if (plantsAt(pt).some((pl) => !slots[pl.point.size][pl.point.slot])) return false;
  pt.slots = slots; pt.adj = cleanAdjMap(tp.adj); pt.tpl = tp.id;
  syncPlantsOf(pt); for (const pl of plantsAt(pt)) showPlant(pl);
  return true;
}

const extActions = {
  // ---- ตั้งค่าพืช ----
  typeAllow(actor, p) {
    const e = need(actor, "farmTypes"); if (e) return e;
    const on = !!p.on;
    let t = typeById(String(p.id || ""));
    if (!t && on) {
      const gp = GAME_PLANTS.find((g) => gameKeyId(g.key) === p.id);
      if (!gp) return err("ไม่พบพืชนี้");
      if (!bagOk()) return err("ต้องอัปเดต Portkey_Bag เป็น v1.4.1 ก่อน (ใช้สร้างเมล็ดและผลผลิต)");
      t = typeFromGame(gp);
      typesData.list.push(t);
      save("types");
      log("farmType", actor, null, { create: t.id });
      pushAll();
      return `เปิดให้ปลูก${t.name} · สร้างไอเท็ม "${bag().itemLabel(t.seed)}" และผลผลิตในกระเป๋าแล้ว`;
    }
    if (!t) return null;
    t.enabled = on;
    save("types"); pushAll();
    log("farmType", actor, null, { [on ? "enable" : "disable"]: t.id });
    return on ? `เปิดให้ปลูก${t.name}` : `ปิด${t.name} (ต้นที่ปลูกอยู่โตต่อได้)`;
  },
  typeSave(actor, p) {
    const e = need(actor, "farmTypes"); if (e) return e;
    const i = typesData.list.findIndex((t) => t.id === p.id);
    if (i < 0) return err("ไม่พบชนิดพืช");
    const before = typesData.list[i];
    const t = cleanType({ ...p, id: undefined, gameKey: undefined }, before);
    t.id = before.id; t.gameKey = before.gameKey || "";
    { const gs = gameSize(t); if (gs) t.size = gs; }   // v2.8.0 พืชจากเกมใช้ขนาดตามเกมเสมอ
    typesData.list[i] = t;
    // v2.9.5 ไม่เอารูปต้นไปทับรูปไอเท็มในกระเป๋าแล้ว (รูปเมล็ด/ผลผลิตใช้รูปของไอเท็มที่เลือก รูปต้นแยกต่างหาก)
    if (bagOk()) {
      // ชื่อที่โชว์ในกระเป๋า (เว้นว่าง = ไม่เปลี่ยน)
      const lb = (x) => (typeof x === "string" ? x.trim().slice(0, 40) : "");
      if (t.seed && lb(p.seedLabel)) bag().setItem(t.seed, { label: lb(p.seedLabel) });
      const crop = ((t.yields || [])[0] || {}).itemId || "";   // v3.5.0 เดิมไม่ได้ประกาศตัวแปรนี้ = บันทึกพืชแล้วสะดุดก่อนเขียนไฟล์
      if (crop && lb(p.yieldLabel)) bag().setItem(crop, { label: lb(p.yieldLabel) });
    }
    save("types");
    for (const pl of plantsData.list) if (pl.type === t.id) { if (pl.point && pl.point.size !== t.size) continue; showPlant(pl); }
    log("farmType", actor, null, { edit: t.id, before, after: t });
    pushAll();
    return `บันทึก ${t.name}`;
  },
  typeDelete(actor, p) {
    const e = need(actor, "farmTypes"); if (e) return e;
    const t = typeById(p.id); if (!t) return err("ไม่พบชนิดพืช");
    const gone = plantsData.list.filter((x) => x.type === t.id);
    for (const x of gone) removePlant(x, null);
    typesData.list = typesData.list.filter((x) => x !== t);
    save("types");
    log("farmType", actor, null, { delete: t.id, removedPlants: gone.length });
    return `ลบค่าที่ตั้งของ${t.name}${gone.length ? ` (ต้นที่ปลูกอยู่ ${gone.length} ต้นหายไปด้วย)` : ""} · ไอเท็มในกระเป๋ายังอยู่`;
  },
  // 👁 วางโมเดลตรงหน้า 20 วินาที · only = ดูเฉพาะขั้นนั้น (ค่าเริ่มต้น = ตอนโตเต็มที่)
  previewStages(actor, p) {
    if (!anyPerm(actor, "farmTypes")) return err("คุณไม่มีสิทธิ์");
    const all = (Array.isArray(p.stages) ? p.stages : []).slice(0, 8);
    const at = posOf(actor); if (!at) return err("อ่านตำแหน่งไม่ได้");
    clearPreview(actor);
    let idx = p.only === undefined || p.only === null || p.only === "" ? all.length - 1 : int(p.only, 0, all.length - 1, all.length - 1);
    let model = ""; for (let i = idx; i >= 0 && !model; i--) if (isGamePath((all[i] || {}).model)) model = all[i].model;
    if (!model) return err("ยังไม่ได้เลือกโมเดล");
    const s = frontOf(at, settings.previewCm || 120), key = `${RES}-preview-${actor.id}-${(fxSeq++).toString(36)}`;
    if (!worldObject(key, model, { x: s.x, y: s.y, z: s.z, yaw: s.yaw, scale: num((all[idx] || {}).scale, 0.05, 10, 1), collision: false, ttl: 25 }, s.areaId)) return err("วางโมเดลไม่ได้");
    previewKeys.set(actor.id, { keys: [key], timer: setTimeout(() => clearPreview(actor), 20500) });
    return null;
  },
  // v2.8.0 ▶ ดูการเติบโต: วางโมเดลทีละขั้นตรงหน้า ขั้นละ 2 วินาที วนจนหยุด (ไม่เกิน 30 วินาที)
  previewGrow(actor, p) {
    if (!anyPerm(actor, "farmTypes")) return err("คุณไม่มีสิทธิ์");
    const st = (Array.isArray(p.stages) ? p.stages : []).slice(0, 8).map((x, i, a) => { let m = ""; for (let j = i; j >= 0 && !m; j--) if (isGamePath((a[j] || {}).model)) m = a[j].model; return { model: m, scale: num((x || {}).scale, 0.05, 10, 1) }; }).filter((x) => x.model);
    if (!st.length) return err("ยังไม่ได้เลือกโมเดล");
    const at = posOf(actor); if (!at) return err("อ่านตำแหน่งไม่ได้");
    clearPreview(actor);
    const s = frontOf(at, settings.previewCm || 120), stepMs = int(p.stepSec, 1, 10, 2) * 1000;
    // v2.9.3 วางโมเดลทุกขั้นไว้ใต้ดินตั้งแต่แรก ให้เกมโหลดรอไว้ แล้วยกขึ้นมาทีละขั้นด้วย setPosition
    // (เดิมสร้างใหม่ทุก 2 วิ โมเดลยังโหลดไม่ทันก็ถูกลบ เลยไม่เห็นต้น)
    const HIDE = 5000, rec = { keys: [], timer: null, tick: null }, objs = [];
    st.forEach((x, k) => {
      const key = `${RES}-preview-${actor.id}-${(fxSeq++).toString(36)}`;
      const o = worldObject(key, x.model, { x: s.x, y: s.y, z: s.z - HIDE, yaw: s.yaw, scale: x.scale, collision: false, ttl: 35 }, s.areaId);
      if (o) rec.keys.push(key);
      objs.push({ o, key, x });
    });
    if (!rec.keys.length) return err("วางโมเดลไม่ได้");
    const canMove = objs.every((e) => !e.o || typeof e.o.setPosition === "function");
    let i = 0, cur = null;
    const show = () => {
      const e = objs[i % objs.length];
      if (canMove) {
        if (cur && cur !== e && cur.o) { try { cur.o.setPosition(s.x, s.y, s.z - HIDE); } catch { /* ไม่เป็นไร */ } }
        if (e.o) { try { e.o.setPosition(s.x, s.y, s.z); } catch { /* ไม่เป็นไร */ } }
      } else {   // ไม่มี setPosition: สร้างใหม่ที่ตำแหน่งจริง (โมเดลโหลดรอไว้แล้วจากใต้ดิน)
        if (cur && cur.vis) { dropObject(cur.vis); rec.keys = rec.keys.filter((k) => k !== cur.vis); cur.vis = ""; }
        const key = `${RES}-preview-${actor.id}-${(fxSeq++).toString(36)}`;
        if (worldObject(key, e.x.model, { x: s.x, y: s.y, z: s.z, yaw: s.yaw, scale: e.x.scale, collision: false, ttl: 35 }, s.areaId)) { rec.keys.push(key); e.vis = key; }
      }
      cur = e;
      try { toast(actor, i % st.length === st.length - 1 ? `🌳 โตเต็มที่ (${st.length}/${st.length})` : `🌱 ขั้น ${(i % st.length) + 1}/${st.length}`); } catch { /* ไม่เป็นไร */ }
      i++;
    };
    show();
    rec.tick = setInterval(show, stepMs);
    rec.timer = setTimeout(() => clearPreview(actor), 30500);
    previewKeys.set(actor.id, rec);
    return null;
  },
  // v2.6.4 ▶ ลองเก็บตรงหน้า: เล่นชุดตอนเก็บ (ค่ากลางจาก F6 ที่ยังไม่บันทึก) ที่พื้นตรงหน้า
  hvTry(actor, p) {
    if (!anyPerm(actor, "farmSettings")) return err("คุณไม่มีสิทธิ์");
    if (!effOk()) return err("ต้องเปิด Portkey_Effects ก่อน");
    const at = posOf(actor); if (!at) return err("อ่านตำแหน่งไม่ได้");
    const refs = Object.fromEntries(FX_HV_KINDS.map((k) => [k, setRef(((p && p.sets) || settings.harvest.sets || {})[k], false)]));
    if (!Object.values(refs).some(Boolean)) return err("ยังไม่ได้เลือกชุดเลย");
    const spot = frontOf(at, 150);
    try { effects().stop(actor); fxPlay(actor, refs, { at: spot }, 3); } catch (e) { return err("เล่นชุดไม่ได้"); }
    return null;
  },
  previewStop(actor) { clearPreview(actor); try { effOk() && effects().stop(actor); } catch { /* ไม่เป็นไร */ } stopFxPreview(actor); try { actor.clearProp(); } catch { /* ไม่เป็นไร */ } send(actor, "pkfarm:clipStop", {}); return null; },
  // 👁 ลองท่าบนตัวเอง
  previewClip(actor, p) {
    if (!anyPerm(actor, "farmSettings", "farmTypes")) return err("คุณไม่มีสิทธิ์");
    if (!isGamePath(p.clip)) return err("ยังไม่ได้เลือกท่า");
    send(actor, "pkfarm:clip", { clip: p.clip, seconds: num(p.seconds, 1, 15, 4), hold: !!p.hold });
    return null;
  },
  // 👁 ดูเอฟเฟกต์: เล่นวนจนกว่าจะกดหยุด · where "front" ตรงหน้า / "head" เหนือหัว · scale ×1 ×2 ×5 · มีวงทองบอกจุด
  previewFx(actor, p) {
    if (!anyPerm(actor, "farmSettings")) return err("คุณไม่มีสิทธิ์");
    if (!fxOk()) return err("ArcaneMP เวอร์ชันนี้ยังไม่มีระบบเอฟเฟกต์ (Fx)");
    const path = String(p.fx || "");
    if (!isFxPath(path)) return err("ยังไม่ได้เลือกเอฟเฟกต์");
    const at = posOf(actor); if (!at) return err("อ่านตำแหน่งไม่ได้");
    stopFxPreview(actor);
    const spot = p.where === "head" ? { x: at.x, y: at.y, z: at.z + 120, areaId: at.areaId } : { ...frontOf(at, 300), z: at.z - FEET + 30 };
    const scale = [1, 2, 5].includes(Number(p.scale)) ? Number(p.scale) : 1;
    const job = { keys: [], timer: null };
    const play = () => { const k = `${RES}-pv-${actor.id}-${(fxSeq++).toString(36)}`; if (spawnFx(k, path, spot, { scale, ttl: 4 })) { job.keys.push(k); if (job.keys.length > 3) dropFx(job.keys.shift()); } };
    play(); job.timer = setInterval(play, 3500);
    fxPreviews.set(actor.id, job);
    send(actor, "pkfarm:mark", { ...spot, r: 40 * scale, h: 10 });
    return null;
  },
  // 👁 ลองบัวลอยรดน้ำตรงหน้า (ค่าที่กำลังแก้ ยังไม่ต้องบันทึก)
  previewCan(actor, p) {
    if (!anyPerm(actor, "farmSettings")) return err("คุณไม่มีสิทธิ์");
    const at = posOf(actor); if (!at) return err("อ่านตำแหน่งไม่ได้");
    // v3.18.0 p.nearTpl = ใช้แบบรดน้ำของแม่แบบกระถางที่ใกล้ที่สุด (ปุ่มลองเอฟเฟกต์ปุ๋ยในแท็บ 🧪 ปุ๋ย)
    const np = p.nearTpl ? nearPotBase(at, 1500, true) : null;
    const c = np && np.pt ? { ...canOf(np.pt), style: "rain" } : cleanSettings({ can: p.can || {} }, settings).can;
    const spot = frontOf(at, 200), sets = c.sets || {}, total = canTotal(c, 1);
    if (!c.model && c.noWater && !CAN_SET_KINDS.some((k) => sets[k])) return err("ไม่ใช้ทั้งบัวและสายน้ำ = ปลูกทันที ไม่มีอะไรให้ดู");
    if (c.style === "rain") {   // v3.13.0 🧪 ลองฝนของเกมที่กระถางฟาร์มใกล้ตัว (ไม่มีก็ตรงหน้า)
      if (!herbOk()) return err("เซิร์ฟนี้ไม่มีระบบกระถางของเกม (Herbology)");
      const near = nearPotBase(at, 1500);
      const gq = cleanSettings({ gfert: p.gfert || {} }, settings).gfert;
      if (!playRain(near || { ...spot, potFrame: true }, c.rain, at, gq.on && p.fert ? { fert: gq.id, sec: gq.sec } : {})) return err("เกมไม่ยอมวางกระถางเกม");
      const sc = styleClip(c); if (sc.clip) send(actor, "pkfarm:clip", { clip: sc.clip, seconds: sc.sec });
      return null;
    }
    if (c.model || !c.noWater) playCan(spot, { ...c, sec: total }, at, c.noWater ? { water: "" } : {});
    const fx = plantFx(actor, sets, spot, total * 1000 + 200);   // v2.6.3 ชุดจากคลังเอฟเฟกต์ · v2.7.0 + ของในมือ ของโผล่ ชุดรวม
    if (c.clip && !fx.anim) send(actor, "pkfarm:clip", { clip: c.clip, seconds: Math.max(c.clipSec, total) });
    return null;
  },
  // ---- จุดปลูก ----
  pointFromProps(actor, p) {
    const e = need(actor, "farmPoints"); if (e) return e;
    if (!props()) return err("ต้องเปิด Portkey_Props ก่อน");
    let n = 0;
    for (const id of (Array.isArray(p.ids) ? p.ids : []).slice(0, 100)) { let pr = null; try { pr = props().get(String(id)); } catch { pr = null; } if (pr && pointFromProp(actor, pr)) n++; }
    pushAll();
    return n ? `สร้างจุดปลูก ${n} จุด` : err("ไม่มีพร็อพที่สร้างได้ (เป็นจุดปลูกอยู่แล้ว)");
  },
  pointSave(actor, p) {
    const e = need(actor, "farmPoints"); if (e) return e;
    const pt = pointById(p.id); if (!pt) return err("ไม่พบจุดปลูก");
    if (p.name !== undefined) pt.name = String(p.name).trim().slice(0, 30) || pt.name;
    if (p.slots) {
      const next = cleanSlots(p.slots);
      // ช่องที่ถูกลบ: ต้นในช่องนั้นหายไป
      for (const pl of plantsAt(pt)) if (!next[pl.point.size][pl.point.slot]) removePlant(pl, "slot removed");
      pt.slots = next;
    }
    if (p.adj) pt.adj = cleanAdjMap(p.adj);
    save("points"); syncPlantsOf(pt); for (const pl of plantsAt(pt)) showPlant(pl);
    return `บันทึก ${pt.name}`;
  },
  pointHere(actor) {
    const e = need(actor, "farmPoints"); if (e) return e;
    const at = posOf(actor); if (!at) return err("อ่านตำแหน่งไม่ได้");
    const n = pointsData.list.filter((x) => x.ground).length + 1;
    const pt = { id: newId("k"), name: `จุดปลูกพื้นดิน ${n}`, propId: "", model: "", ground: true, x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z - FEET), yaw: Math.round(at.yaw || 0), areaId: at.areaId || "Overland", slots: groundSlots(), adj: {} };
    pointsData.list.push(pt);
    save("points"); pushAll();
    log("farmPoint", actor, null, { create: pt.name, ground: true });
    try { admin().sendToAdminUI(actor, "farm.open", { kind: "point", id: pt.id }); } catch { /* ไม่เป็นไร */ }
    return `สร้าง ${pt.name} ตรงที่ยืนแล้ว`;
  },
  // v3.8.0 🪣 ถังหมักปุ๋ย: วางหน้าตัวเอง · ตั้งชื่อ/ขนาด · ย้ายมาหน้าตัว · ลบ · ล้างของในถัง
  binPlace(actor, p) {
    const e = need(actor, "farmPoints"); if (e) return e;
    const at = posOf(actor); if (!at) return err("อ่านตำแหน่งไม่ได้");
    if ((binData.list || []).length >= 200) return err("วางถังได้สูงสุด 200 ถัง");
    const f = frontOf(at, 100), n = (binData.list || []).length + 1;
    const b = { id: newId(BIN_PREFIX), name: String((p && p.name) || "").trim().slice(0, 40) || `ถังหมัก ${n}`, x: Math.round(f.x), y: Math.round(f.y), z: Math.round(f.z), yaw: Math.round(f.yaw || 0), areaId: f.areaId || "Overland", model: "", scale: 1, job: null };
    binData.list = [...(binData.list || []), b]; save("compost"); showBin(b); pushAll();
    log("farmBin", actor, null, { place: b.name });
    return `วาง${b.name}แล้ว`;
  },
  binSave(actor, p) {
    const e = need(actor, "farmPoints"); if (e) return e;
    const b = binById(String((p && p.id) || "")); if (!b) return err("ไม่พบถังนี้");
    if (p.name !== undefined) b.name = String(p.name).trim().slice(0, 40) || b.name;
    if (p.model !== undefined) { const m = String(p.model || "").trim(); b.model = m.toLowerCase() === BIN_NONE ? BIN_NONE : isGamePath(m) ? m : ""; }   // v3.17.0 "none" = ไม่มีโมเดล
    if (p.scale !== undefined) b.scale = num(p.scale, 0.05, 10, 1);
    if (p.z !== undefined && p.z !== "" && Number.isFinite(Number(p.z))) b.z = Math.round(num(p.z, -1e6, 1e6, b.z));   // v3.20.0 ช่องความสูง
    if (p.here) { const at = posOf(actor); if (!at) return err("อ่านตำแหน่งไม่ได้"); const f = frontOf(at, 100); Object.assign(b, { x: Math.round(f.x), y: Math.round(f.y), z: Math.round(f.z), yaw: Math.round(f.yaw || 0), areaId: f.areaId || "Overland" }); }
    save("compost"); dropObject(binKey(b)); showBin(b); pushAll();
    return `บันทึก${b.name}แล้ว`;
  },
  // v3.20.0 📏 ถังในรัศมี 5 ม. (พื้นที่เดียวกัน) สูงเท่าถังนี้
  binLevel(actor, p) {
    const e = need(actor, "farmPoints"); if (e) return e;
    const b = binById(String((p && p.id) || "")); if (!b) return err("ไม่พบถังนี้");
    let n = 0;
    for (const o of binData.list || []) {
      if (o === b || (o.areaId || "Overland") !== (b.areaId || "Overland") || Math.hypot(o.x - b.x, o.y - b.y) > BIN_ROW_CM || o.z === b.z) continue;
      o.z = b.z; dropObject(binKey(o)); showBin(o); n++;
    }
    if (!n) return err("ไม่มีถังอื่นในรัศมี 5 ม. ที่ความสูงต่างกัน");
    save("compost"); pushAll(); log("farmBin", actor, null, { level: b.name, n });
    return `ปรับ ${n} ถังให้สูงเท่า${b.name}แล้ว`;
  },
  // v3.17.0 📍 ชี้จุดถัง: วางถังหมักของเกมขนาดเล็กไว้ที่จุด 15 วินาที (ไม่ชน) ไว้ดูว่าจุดอยู่ตรงไหน
  binPing(actor, p) {
    const e = need(actor, "farmPoints"); if (e) return e;
    const b = binById(String((p && p.id) || "")); if (!b) return err("ไม่พบถังนี้");
    const key = `${binKey(b)}-ping`; dropObject(key);
    const m = binIsPoint(b) ? BIN_MODEL : binModel(b);
    const o = worldObject(key, m, { x: b.x, y: b.y, z: b.z, yaw: b.yaw || 0, scale: 0.35, collision: false, streamRange: 20000, ttl: 15 }, b.areaId);
    setTimeout(() => dropObject(key), 15500);
    return o ? `📍 ${b.name}: ขึ้นถังเล็กที่จุดนี้ 15 วินาที` : err("วางเครื่องหมายไม่ได้");
  },
  binDelete(actor, p) {
    const e = need(actor, "farmPoints"); if (e) return e;
    const b = binById(String((p && p.id) || "")); if (!b) return err("ไม่พบถังนี้");
    binData.list = binData.list.filter((x) => x !== b); save("compost"); dropObject(binKey(b)); pushAll();
    log("farmBin", actor, null, { delete: b.name, job: b.job ? { owner: b.job.ownerName, out: b.job.out } : null });
    return `ลบ${b.name}แล้ว`;
  },
  binClear(actor, p) {
    const e = need(actor, "farmRemove"); if (e) return e;
    const b = binById(String((p && p.id) || "")); if (!b) return err("ไม่พบถังนี้");
    if (!b.job) return err("ถังนี้ว่างอยู่แล้ว");
    log("farmBin", actor, null, { clear: b.name, owner: b.job.ownerName, out: b.job.out });
    b.job = null; save("compost"); pushAll();
    return `ล้างของใน${b.name}แล้ว`;
  },
  pointDelete(actor, p) {
    const e = need(actor, "farmPoints"); if (e) return e;
    const ids = Array.isArray(p.ids) ? p.ids.slice(0, 500) : [p.id];
    let pts = 0, n = 0, last = "";
    for (const id of ids) { const pt = pointById(String(id || "")); if (!pt) continue; const k = deletePoint(pt, null); n += k; pts++; last = pt.name; log("farmPoint", actor, null, { delete: pt.name, removedPlants: k }); }
    if (!pts) return err("ไม่พบจุดปลูก");
    return `ลบ${pts > 1 ? ` ${pts} จุด` : `จุดปลูก ${last}`}${n ? ` (ต้นที่ปลูกอยู่ ${n} ต้นหายไปด้วย)` : ""} · พร็อพยังอยู่`;
  },
  // v2.4.0 ⏸ ปิด/▶ เปิดจุดชั่วคราว และ 📍 ตั้งชื่อพื้นที่ (เลือกหลายจุดได้)
  pointsSet(actor, p) {
    const e = need(actor, "farmPoints"); if (e) return e;
    const ids = Array.isArray(p.ids) ? p.ids.slice(0, 500) : [p.id];
    let n = 0;
    for (const id of ids) {
      const pt = pointById(String(id || "")); if (!pt || pt.temp) continue;
      if (p.paused !== undefined) pt.paused = !!p.paused;
      if (p.area !== undefined) pt.area = String(p.area || "").trim().slice(0, 30);
      n++;
    }
    if (!n) return err("ไม่พบจุดปลูก");
    save("points"); pushAll();
    log("farmPoint", actor, null, { set: n, paused: p.paused, area: p.area });
    return p.paused !== undefined ? `${p.paused ? "⏸ ปิด" : "▶ เปิด"}จุดปลูก ${n} จุดแล้ว${p.paused ? " · ต้นเดิมยังโตและเก็บได้" : ""}` : `ตั้งพื้นที่ "${String(p.area || "").trim() || "(ไม่มี)"}" ให้ ${n} จุดแล้ว`;
  },
  // v2.4.0 🔧 ซ่อมจุดที่ไม่พบพร็อพ: วางกระถางของฟาร์มเองแทนที่ตำแหน่งเดิม (ต้นที่ปลูกอยู่ยังอยู่)
  pointRepair(actor, p) {
    const e = need(actor, "farmPoints"); if (e) return e;
    const pt = pointById(String(p.id || "")); if (!pt) return err("ไม่พบจุดปลูก");
    if (basePose(pt)) return err("จุดนี้ไม่มีปัญหา");
    const tp = pt.tpl ? tplById(pt.tpl) : null;
    const mode = ["aim", "ground"].includes(p.mode) ? p.mode : "own";
    if (mode === "aim") {
      if (!props()) return err("ต้องเปิด Portkey_Props ก่อน");
      const at = posOf(actor); if (!at) return err("อ่านตำแหน่งไม่ได้");
      const taken = new Set(pointsData.list.filter((x) => x !== pt && x.propId).map((x) => x.propId));
      let best = null, bd = 500;
      for (const pr of (props().list() || [])) {
        if (taken.has(pr.id) || (pr.areaId || "Overland") !== (at.areaId || "Overland")) continue;
        const d = Math.hypot(pr.x - at.x, pr.y - at.y, (pr.z - at.z) * 0.5);
        if (d < bd) { bd = d; best = pr; }
      }
      if (!best) return err("ไม่เจอพร็อพที่ยังไม่ได้ใช้ในระยะ 5 เมตร · ไปยืนข้างพร็อพก่อน");
      pt.propId = best.id; pt.model = ""; pt.ground = false;
      pt.x = best.x; pt.y = best.y; pt.z = best.z; pt.yaw = best.yaw || 0; pt.areaId = best.areaId || "Overland";
      missProp.delete(pt.id);
      syncPlantsOf(pt); save("points"); pushAll();
      log("farmPoint", actor, null, { repair: pt.name, prop: best.id });
      return `ผูก ${pt.name} กับพร็อพ "${best.name || best.id}" แล้ว`;
    }
    const model = mode === "ground" ? "" : (tp && tp.model) || (isGamePath(pt.model) ? pt.model : "");
    pt.propId = ""; pt.model = model; pt.ground = !model;
    if (tp && tp.scale) pt.scale = tp.scale;
    showOwnPot(pt);
    syncPlantsOf(pt);
    save("points");
    log("farmPoint", actor, null, { repair: pt.name });
    return model ? `ซ่อม ${pt.name} แล้ว · วางกระถางใหม่ที่ตำแหน่งเดิม` : `ซ่อม ${pt.name} แล้ว · ใช้เป็นช่องปลูกบนพื้น (ไม่รู้โมเดลกระถางเดิม)`;
  },
  // ---- แม่แบบกระถาง (พร็อพ + ช่องปลูก + ค่าปรับของทุกพืช) ----
  templateSave(actor, p) {
    const e = need(actor, "farmPoints"); if (e) return e;
    const pt = pointById(p.id); if (!pt) return err("ไม่พบจุดปลูก");
    const model = propModel(pt) || (isGamePath(pt.model) ? pt.model : "");
    const prev = p.tplId ? tplById(String(p.tplId)) : null;
    const tp = cleanTpl({ name: p.name || pt.name, model, scale: pt.propId ? propScale(pt) : num(pt.scale, 0.05, 10, 1), slots: pt.slots, adj: pt.adj || {} }, prev);
    if (prev) Object.assign(prev, tp); else { if (tplData.list.length >= 200) return err("แม่แบบได้สูงสุด 200 อัน"); tplData.list.push(tp); }
    pt.tpl = tp.id;
    save("templates"); save("points");
    log("farmTemplate", actor, null, { [prev ? "update" : "create"]: tp.name, from: pt.name });
    return `${prev ? "อัปเดต" : "บันทึก"}แม่แบบ "${tp.name}" แล้ว`;
  },
  templateCanReset(actor, p) {
    const e = need(actor, "farmPoints"); if (e) return e;
    const tp = tplById(String(p.id || "")); if (!tp) return err("ไม่พบแม่แบบ");
    delete tp.can; save("templates"); pushAll();
    return `แม่แบบ "${tp.name}" กลับไปใช้บัวค่ารวมแล้ว`;
  },
  // v3.13.1 🌧️ แบบรดน้ำของแม่แบบ: บัว / ฝนของเกม · แม่แบบที่ยังไม่มีบัวเฉพาะ ลอกบัวค่ารวมมาก่อน
  templateRain(actor, p) {
    const e = need(actor, "farmPoints"); if (e) return e;
    const tp = tplById(String(p.id || "")); if (!tp) return err("ไม่พบแม่แบบ");
    const base = tp.can || settings.can;
    tp.can = cleanSettings({ can: { ...base, off: { ...(base.off || {}) }, style: p.style === "rain" ? "rain" : "can", rain: { ...(base.rain || {}), ...(p.rain && typeof p.rain === "object" ? p.rain : {}) } } }, settings).can;
    save("templates"); pushAll();
    return `แม่แบบ "${tp.name}" ใช้${tp.can.style === "rain" ? "ฝนของเกม" : "บัวรดน้ำ"}แล้ว`;
  },
  templateRename(actor, p) {
    const e = need(actor, "farmPoints"); if (e) return e;
    const tp = tplById(String(p.id || "")); if (!tp) return err("ไม่พบแม่แบบ");
    tp.name = String(p.name || "").trim().slice(0, 40) || tp.name;
    save("templates");
    return `เปลี่ยนชื่อเป็น "${tp.name}"`;
  },
  // v2.4.0 📄 ทำสำเนาแม่แบบ
  templateCopy(actor, p) {
    const e = need(actor, "farmPoints"); if (e) return e;
    const tp = tplById(String(p.id || "")); if (!tp) return err("ไม่พบแม่แบบ");
    if (tplData.list.length >= 200) return err("แม่แบบได้สูงสุด 200 อัน");
    const cp = cleanTpl({ name: `${tp.name} (สำเนา)`.slice(0, 40), model: tp.model, scale: tp.scale, slots: clone(tp.slots), adj: clone(tp.adj || {}) });
    tplData.list.splice(tplData.list.indexOf(tp) + 1, 0, cp);
    save("templates");
    log("farmTemplate", actor, null, { copy: tp.name });
    try { admin().sendToAdminUI(actor, "farm.open", { kind: "tpl", id: cp.id }); } catch { /* ไม่เป็นไร */ }
    return `ทำสำเนา "${tp.name}" แล้ว`;
  },
  templateDelete(actor, p) {
    const e = need(actor, "farmPoints"); if (e) return e;
    const tp = tplById(String(p.id || "")); if (!tp) return err("ไม่พบแม่แบบ");
    tplData.list = tplData.list.filter((x) => x !== tp);
    save("templates");
    log("farmTemplate", actor, null, { delete: tp.name });
    return `ลบแม่แบบ "${tp.name}" · กระถางที่วางไปแล้วยังอยู่`;
  },
  // ใช้แม่แบบกับกระถางที่เลือก (ids = จุดปลูกหลายจุดก็ได้)
  templateApply(actor, p) {
    const e = need(actor, "farmPoints"); if (e) return e;
    const tp = tplById(String(p.tplId || "")); if (!tp) return err("ไม่พบแม่แบบ");
    const ids = Array.isArray(p.ids) ? p.ids : [p.id];
    let done = 0, skipped = 0;
    for (const id of ids.slice(0, 200)) { const pt = pointById(String(id || "")); if (!pt) continue; if (applyTpl(pt, tp)) done++; else skipped++; }
    save("points"); pushAll();
    log("farmTemplate", actor, null, { apply: tp.name, done, skipped });
    return done ? `ใช้แม่แบบ "${tp.name}" กับ ${done} จุด${skipped ? ` · ข้าม ${skipped} จุดที่มีต้นปลูกอยู่ในช่องที่แม่แบบไม่มี` : ""}` : err("ใช้ไม่ได้: มีต้นปลูกอยู่ในช่องที่แม่แบบไม่มี");
  },
  // v2.3.0 วางกระถางจากแม่แบบแบบวางพร็อพ (กระถางตามจุดที่มอง · Q/E หมุน · G วาง · Backspace ยกเลิก) แล้วลากปรับละเอียด
  // v3.3.0 🔁 วางหลายจุด: วาง › (ลากปรับ) › Enter แล้วกลับมาเล็งจุดต่อไป · Z/C เปลี่ยนแม่แบบ · X ข้ามขั้นลากปรับ
  templateMulti(actor, p) {
    const e = need(actor, "farmPoints"); if (e) return e;
    const ids = tplData.list.map((t) => t.id); if (!ids.length) return err("ยังไม่มีแม่แบบ");
    const idx = Math.max(0, ids.indexOf(String(p.tplId || "")));
    return startMulti(actor, { ids, idx, n: 0, skip: !!p.skip }, true);
  },
  templatePlace(actor, p) {
    const e = need(actor, "farmPoints"); if (e) return e;
    const tp = tplById(String(p.tplId || "")); if (!tp) return err("ไม่พบแม่แบบ");
    return startPlace(actor, { model: tp.model || "", scale: tp.scale || 1, tplId: tp.id, then: "giz", title: tp.model ? `📍 วางกระถาง · ${tp.name}` : `📍 วางช่องปลูก · ${tp.name}` });
  },
  // ✏️ แก้แม่แบบในเกม: วางกระถางจากแม่แบบ แล้วเข้าขั้น 2/3 · เสร็จแล้วกระถางนี้อยู่ในรายการจุดปลูก (ยกเลิก = ลบทิ้ง)
  templateEdit(actor, p) {
    const e = need(actor, "farmPoints"); if (e) return e;
    const tp = tplById(String(p.tplId || "")); if (!tp) return err("ไม่พบแม่แบบ");
    // v3.5.0 มีกระถางที่ใช้แม่แบบนี้อยู่ใกล้ตัว (10 ม.) = แก้ที่กระถางนั้นเลย ไม่ต้องวางกระถางชั่วคราว
    const near = nearTplPoint(actor, tp);
    if (near) {
      const size = SIZES.find((z) => (near.slots[z] || []).length) || "s";
      startBuild(actor, { kind: "setup", step: 2, pointId: near.id, size, sel: -1, one: false, typeId: "", undo: { slots: clone(near.slots), adj: clone(near.adj || {}) }, tplEdit: tp.id, tplNew: false, newName: "", temp: null, onPoint: true });
      toast(actor, `แก้แม่แบบ "${tp.name}" ที่ ${near.name} (ใกล้ที่สุด) · ตั้งช่องปลูก / ลากพืช แล้วกด Home บันทึก`);
      return `แก้ที่ ${near.name}`;
    }
    return startPlace(actor, { model: tp.model || "", scale: tp.scale || 1, tplId: tp.id, then: "edit", title: `✏️ วางกระถางเพื่อแก้แม่แบบ · ${tp.name}` });
  },
  // ➕ สร้างแม่แบบใหม่จากโมเดลกระถาง: วาง › ตั้งช่องปลูก › ลากพืช › บันทึกเป็นแม่แบบ
  templateNew(actor, p) {
    const e = need(actor, "farmPoints"); if (e) return e;
    const noProp = !!p.noProp, model = noProp ? "" : String(p.model || "").trim();
    if (!noProp && !isGamePath(model)) return err("เลือกโมเดลกระถางก่อน (path ขึ้นต้นด้วย /Game/)");
    return startPlace(actor, { model, scale: num(p.scale, 0.05, 10, 1), tplId: "", then: "new", name: String(p.name || "").trim().slice(0, 40), title: noProp ? "➕ วางช่องปลูกสำหรับแม่แบบใหม่ (ไม่มีพร็อพ)" : "➕ วางกระถางสำหรับแม่แบบใหม่" });
  },
  // 👁 ดูแม่แบบ: กระถาง + ต้นตัวอย่างโตเต็มที่ทุกช่องตรงหน้า
  templatePreview(actor, p) {
    const e = need(actor, "farmPoints"); if (e) return e;
    const tp = tplById(String(p.tplId || "")); if (!tp) return err("ไม่พบแม่แบบ");
    const at = posOf(actor); if (!at) return err("อ่านตำแหน่งไม่ได้");
    clearPreview(actor);
    const base = { ...frontOf(at, 260), yaw: at.yaw + 180 };
    const keys = [];
    const put = (model, o) => { const key = `${RES}-tpv-${actor.id}-${(ghostSeq++).toString(36)}`; if (worldObject(key, model, { ...o, collision: false, streamRange: 8000 }, base.areaId)) keys.push(key); };
    if (tp.model) put(tp.model, { x: base.x, y: base.y, z: base.z, yaw: base.yaw, scale: tp.scale || 1 });
    let n = 0;
    for (const z of SIZES) {
      const t = typesData.list.find((x) => x.size === z && x.enabled && stageModel(x, x.stages.length - 1)) || typesData.list.find((x) => x.size === z && stageModel(x, x.stages.length - 1));
      if (!t) continue;
      const a = (tp.adj || {})[t.id] ? cleanAdj(tp.adj[t.id]) : null;
      for (const sl of tp.slots[z] || []) { const w = slotPos(base, withAdj(sl, a)); put(stageModel(t, t.stages.length - 1), { x: w.x, y: w.y, z: w.z, yaw: w.yaw, scale: stageScale(t, t.stages.length - 1) * (a ? a.scale : 1) }); n++; }
    }
    previewKeys.set(actor.id, { keys, timer: setTimeout(() => clearPreview(actor), 120500) });
    return keys.length ? null : err("ดูไม่ได้ (ไม่มีโมเดลกระถาง/พืช)");
  },
  // 📦 ย้ายกระถางมาตรงที่ยืน
  pointMoveHere(actor, p) {
    const e = need(actor, "farmPoints"); if (e) return e;
    const pt = pointById(String(p.id || "")); if (!pt) return err("ไม่พบจุดปลูก");
    const at = posOf(actor); if (!at) return err("อ่านตำแหน่งไม่ได้");
    const pos = { x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z - FEET), yaw: Math.round(at.yaw || 0) };
    if (pt.propId) {
      if (!props()) return err("ต้องเปิด Portkey_Props ก่อน");
      let pr = null; try { pr = props().get(pt.propId); } catch { pr = null; }
      if (!pr) return err("ไม่พบพร็อพของจุดนี้");
      if ((pr.areaId || "Overland") !== at.areaId) return err("อยู่คนละพื้นที่กับกระถาง (ย้ายข้ามพื้นที่ไม่ได้)");
      movePot(pt, pos);
    } else {
      Object.assign(pt, pos, { areaId: at.areaId });
      dropObject(ownPotKey(pt)); showOwnPot(pt); syncPlantsOf(pt);
    }
    save("points"); pushAll();
    log("farmPoint", actor, null, { moveHere: pt.name });
    return `ย้าย ${pt.name} มาตรงที่ยืนแล้ว · เดินออกมาก่อนจะเห็นชัด`;
  },
  // ---- โหมดย่อหน้าต่างแล้วทำในโลก ----
  buildStart(actor, p) {
    const e = need(actor, "farmPoints"); if (e) return e;
    if (p.kind === "setup") {
      const pt = p.id ? pointById(String(p.id)) : null;
      if (p.id && !pt) return err("ไม่พบจุดปลูก");
      if (pt && !basePose(pt)) return err("ไม่พบพร็อพของจุดนี้");
      if (!pt && !props()) return err("ต้องเปิด Portkey_Props ก่อน");
      const step = pt ? int(p.step, 2, 3, 2) : 1;
      const b = { kind: "setup", step, pointId: pt ? pt.id : "", size: pt ? (SIZES.find((z) => (pt.slots[z] || []).length) || "s") : "s", sel: -1, one: false, typeId: "", undo: pt ? { slots: clone(pt.slots), adj: clone(pt.adj || {}) } : null };
      if (pt && SIZES.includes(p.size)) b.size = p.size;
      if (pt && step === 3) { const ts = setupTypes(pt); b.typeId = (p.typeId && ts.some((t) => t.id === p.typeId)) ? p.typeId : ts[0] ? ts[0].id : ""; }
      if (pt && p.edit) {   // v2.3.1 ✏️ แก้จุดปลูก: วาร์ปไปที่จุด · บันทึกแค่จุดนี้ (ไม่แตะแม่แบบ)
        b.pointOnly = true;
        const bp = basePose(pt);
        try { actor.teleport(bp.x - 150, bp.y, bp.z + 120); } catch { try { actor.setPosition(bp.x - 150, bp.y, bp.z + 120); } catch { /* ไม่เป็นไร */ } }
      }
      startBuild(actor, b);
      return null;
    }
    if (p.kind === "bin") {   // v3.20.0 🪣 ลากวาง/ปรับถังหมัก
      let bin = null, placed = false, orig = null;
      if (p.add) {
        const at = posOf(actor); if (!at) return err("อ่านตำแหน่งไม่ได้");
        if ((binData.list || []).length >= 200) return err("วางถังได้สูงสุด 200 ถัง");
        const f = frontOf(at, 150), n = (binData.list || []).length + 1;
        bin = { id: newId(BIN_PREFIX), name: `ถังหมัก ${n}`, x: Math.round(f.x), y: Math.round(f.y), z: Math.round(f.z), yaw: Math.round(f.yaw || 0), areaId: f.areaId || "Overland", model: "", scale: 1, job: null };
        const o = binNearest(bin, BIN_ROW_CM); if (o) bin.z = o.z;   // มีถังข้างๆ = เริ่มที่ความสูงเดียวกัน
        binData.list = [...(binData.list || []), bin]; save("compost"); placed = true;
      } else {
        bin = binById(String(p.id || "")); if (!bin) return err("ไม่พบถังนี้");
        orig = { x: bin.x, y: bin.y, z: bin.z, yaw: bin.yaw || 0, scale: num(bin.scale, 0.05, 10, 1), areaId: bin.areaId };
        if (p.here) { const at = posOf(actor); if (!at) return err("อ่านตำแหน่งไม่ได้"); const f = frontOf(at, 150); Object.assign(bin, { x: Math.round(f.x), y: Math.round(f.y), z: Math.round(f.z), yaw: Math.round(f.yaw || 0), areaId: f.areaId || bin.areaId }); }
      }
      startBuild(actor, { kind: "bin", binId: bin.id, placed, orig, start: { x: bin.x, y: bin.y, z: bin.z, yaw: bin.yaw || 0, scale: num(bin.scale, 0.05, 10, 1) } });
      pushAll();
      return null;
    }
    if (p.kind === "pot") {
      const pt = pointById(p.id); if (!pt) return err("ไม่พบจุดปลูก");
      const b = basePose(pt); if (!b) return err("ไม่พบพร็อพของจุดนี้");
      startBuild(actor, { kind: "giz", mode: "pot", pointId: pt.id, start: { x: b.x, y: b.y, z: b.z, yaw: b.yaw || 0 } });
      return null;
    }
    if (p.kind === "hp") {   // v2.3.1 👁 ปรับปุ่มเก็บเกี่ยวในเกม: กระถาง + ต้นโตเต็มที่ตัวอย่าง + ปุ่ม/ป้ายจริง
      if (!anyPerm(actor, "farmSettings")) return err("คุณไม่มีสิทธิ์");
      const at = posOf(actor); if (!at) return err("อ่านตำแหน่งไม่ได้");
      const t = typesData.list.find((x) => x.enabled && stageModel(x, x.stages.length - 1)) || typesData.list.find((x) => stageModel(x, x.stages.length - 1));
      if (!t) return err("ยังไม่มีพืชที่มีโมเดล (เปิดพืชในหน้าตั้งค่าพืชก่อน)");
      const spot = frontOf(at, 220), key = `${RES}-hp-${actor.id}`;
      if (SAMPLE_POT) worldObject(key + "-pot", SAMPLE_POT, { x: spot.x, y: spot.y, z: spot.z, yaw: spot.yaw, scale: 1, collision: false, streamRange: 15000 }, spot.areaId);
      const sc = stageScale(t, t.stages.length - 1), pz = spot.z + soilU({ slots: defaultSlots() });
      worldObject(key + "-plant", stageModel(t, t.stages.length - 1), { x: spot.x, y: spot.y, z: pz, yaw: spot.yaw, scale: sc, collision: false, streamRange: 15000 }, spot.areaId);
      const cfg = { harvestZ: settings.prompt.harvestZ, harvestScale: settings.prompt.harvestScale, labelZ: settings.label.zCm, labelScale: settings.label.scale, plantZ: settings.prompt.plantZ, plantScale: settings.prompt.scale, view: "harvest", ...(p.cfg || {}) };
      startBuild(actor, { kind: "hp", key, cfg, start: { ...cfg }, plant: { x: spot.x, y: spot.y, z: pz, h: 40 + 60 * sc, type: t.id, name: t.name } });
      return null;
    }
    if (p.kind === "hva") {   // v2.6.4 🎬 ตั้งค่าแอนิเมชั่นตอนเก็บในเกม: กระถาง + ต้นโตเต็มที่ตรงหน้า
      if (!anyPerm(actor, "farmSettings")) return err("คุณไม่มีสิทธิ์");
      if (!effOk()) return err("ต้องเปิด Portkey_Effects ก่อน");
      const at = posOf(actor); if (!at) return err("อ่านตำแหน่งไม่ได้");
      const spot = frontOf(at, 220), key = `${RES}-hva-${actor.id}`;
      const b = { kind: "hva", key, spot, target: "", draft: {}, types: typesData.list.filter((t) => stageModel(t, t.stages.length - 1)) };
      const tid = String(p.typeId || "");
      if (tid && typeById(tid)) b.target = tid;
      if (p.sets && !b.target) {   // ค่าที่แก้ใน F6 แต่ยังไม่บันทึก
        const ds = Object.fromEntries(FX_HV_KINDS.map((k) => [k, setRef(p.sets[k], false)]));
        if (FX_HV_KINDS.some((k) => ds[k] !== ((settings.harvest.sets || {})[k] || ""))) b.draft[""] = ds;
      }
      if (SAMPLE_POT) worldObject(key + "-pot", SAMPLE_POT, { x: spot.x, y: spot.y, z: spot.z, yaw: spot.yaw, scale: 1, collision: false, streamRange: 15000 }, spot.areaId);
      startBuild(actor, b);
      return null;
    }
    if (p.kind === "got") {   // v2.6.3 📐 ตั้งตำแหน่งการ์ดแจ้งเตือนบนจอ (ลากในเกม)
      if (!anyPerm(actor, "farmSettings")) return err("คุณไม่มีสิทธิ์");
      const c = p.cfg || {}, h = settings.harvest;
      startBuild(actor, { kind: "got", got: gotPos({ ...h.got, ...(c.got || {}) }), steal: stealPos({ ...h.steal, ...(c.steal || {}) }), stealTpl: String((c.steal && c.steal.text) || h.steal.text || STEAL_TEXT) });
      return null;
    }
    if (p.kind === "rain") {   // v3.14.0 🌧️ ตั้งฝนของเกมในเกม: ลากลูกศรที่กระถางใกล้ตัว · ปล่อยเมาส์ = ฝนตกใหม่
      if (!herbOk()) return err("เซิร์ฟนี้ไม่มีระบบกระถางของเกม (Herbology)");
      const at = posOf(actor); if (!at) return err("อ่านตำแหน่งไม่ได้");
      const tp = p.tplId ? tplById(String(p.tplId)) : null;
      if (p.tplId && !tp) return err("ไม่พบแม่แบบ");
      let pot = null;
      if (tp) {   // แม่แบบ: ใช้กระถางจริงที่ใช้แม่แบบนี้ที่ใกล้สุด
        let bd = 1500;
        for (const q of pointsData.list) {
          if (q.tpl !== tp.id) continue;
          const bq = basePose(q); if (!bq || (bq.areaId || "Overland") !== (at.areaId || "Overland")) continue;
          const d = Math.hypot(bq.x - at.x, bq.y - at.y); if (d < bd) { bd = d; pot = { x: bq.x, y: bq.y, z: bq.z, yaw: bq.yaw || 0, areaId: bq.areaId, potFrame: true }; }
        }
        if (!pot) return err(`ยืนใกล้กระถางที่ใช้แม่แบบ "${tp.name}" ก่อน (ไม่เกิน 15 ม.)`);
      } else pot = nearPotBase(at, 1500);
      if (!pot) return err("ยืนใกล้กระถางฟาร์มก่อน (ไม่เกิน 15 ม.)");
      const base = tp ? (tp.can || settings.can) : settings.can;
      const rain = cleanRain({ ...(base.rain || {}), ...(p.rain && typeof p.rain === "object" ? p.rain : {}) });
      startBuild(actor, { kind: "rain", pot, rain, start: { ...rain }, tplId: tp ? tp.id : "", tplName: tp ? tp.name : "", uid: 0 });
      return null;
    }
    if (p.kind === "can") {
      if (!anyPerm(actor, "farmSettings")) return err("คุณไม่มีสิทธิ์");
      const at = posOf(actor); if (!at) return err("อ่านตำแหน่งไม่ได้");
      // v2.7.9 ปรับบัวที่กระถางจริง (pointId): ใช้ตำแหน่งและทิศของกระถางนั้น บันทึกเป็นบัวของแม่แบบที่จุดนี้ใช้
      const ptAt = p.pointId ? pointById(String(p.pointId)) : null;
      if (p.pointId && !ptAt) return err("ไม่พบจุดปลูก");
      const ptBase = ptAt ? basePose(ptAt) : null;
      if (ptAt && !ptBase) return err("หากระถางของจุดนี้ไม่เจอ");
      if (ptAt && !ptAt.tpl) return err("จุดนี้ไม่ได้มาจากแม่แบบ · ใช้แม่แบบกับจุดนี้ก่อน (📋 แม่แบบ › 🔁 ใช้กับจุดปลูกอื่น) แล้วค่อยปรับบัว");
      if (ptAt && !tplById(ptAt.tpl)) return err("ไม่พบแม่แบบของจุดนี้");
      if (ptAt) p.tplId = ptAt.tpl;
      let tp = p.tplId ? tplById(String(p.tplId)) : null;
      if (p.tplId && !tp) return err("ไม่พบแม่แบบ");
      // v2.9.2 เปิดจากแม่แบบหรือค่ารวม: ถ้ายืนใกล้จุดปลูกจริงที่ใช้บัวชุดนี้ (ไม่เกิน 8 ม.) ปรับที่กระถางจริงเลย
      // เดิมใช้กระถางตัวอย่างที่พื้น แม่แบบที่วางบนโต๊ะ/รางเอง (ไม่มีพร็อพ) จึงตั้งความสูงเทียบพื้น ตอนปลูกจริงบัวลอยสูงเกิน
      let auto = null;
      if (!ptAt) {
        let bd = 800;
        for (const q of pointsData.list) {
          const qt = q.tpl ? tplById(q.tpl) : null;
          if (tp ? q.tpl !== tp.id : (qt && qt.can)) continue;
          const b = basePose(q); if (!b || (b.areaId || "Overland") !== (at.areaId || "Overland")) continue;
          const d = Math.hypot(b.x - at.x, b.y - at.y, b.z - at.z);
          if (d < bd) { bd = d; auto = { pt: q, b }; }
        }
      }
      const refBase = ptBase || (auto && auto.b) || null;
      const spot = refBase ? { ...refBase, potFrame: true } : frontOf(at, 220);
      if (auto) toast(actor, `🫖 ปรับบัวที่กระถางจริง: ${auto.pt.name || "จุดปลูกใกล้ ๆ"}`);
      else if (!ptAt && (!tp || !tp.model)) toast(actor, "⚠️ ไม่มีกระถางจริงใกล้ ๆ · ความสูงจะเทียบกับพื้น ถ้ากระถางอยู่บนโต๊ะ/ราง ให้ยืนใกล้จุดปลูกนั้น (ไม่เกิน 8 ม.) แล้วเปิดใหม่", false);
      const c = cleanSettings({ can: tp ? (tp.can || settings.can) : (p.can || {}) }, settings).can;
      const fxs = waterFxList(c.fx);
      const pot = { x: spot.x, y: spot.y, z: spot.z, yaw: spot.yaw, areaId: spot.areaId, ...(refBase ? { potFrame: true } : {}) };
      const potKey = `${RES}-cansample-${actor.id}`;
      const potModel = tp ? tp.model : SAMPLE_POT || [...POT_MODELS][0] || "";
      if (potModel && !refBase) worldObject(potKey, potModel, { x: pot.x, y: pot.y, z: pot.z, yaw: pot.yaw, scale: tp ? num(tp.scale, 0.05, 10, 1) : 1, collision: false, streamRange: 15000 }, pot.areaId);
      const from = { x: at.x, y: at.y };
      const cfg = { ...c, off: { ...c.off } };
      const r = playCan(pot, cfg, from, { loop: true, id: `${RES}-canset-${actor.id}`, water: fxs[0] || "" });
      startBuild(actor, { kind: "can", pot, from, cfg, fxList: fxs, fxIdx: 0, canId: r.id, potKey, tplId: tp ? tp.id : "" });
      return null;
    }
    return err("ไม่รู้จักโหมดนี้");
  },
  buildStop(actor) { stopBuild(actor); return null; },
  // ---- ต้นที่ปลูกอยู่ ----
  plantRemove(actor, p) {
    const e = need(actor, "farmRemove"); if (e) return e;
    const ids = Array.isArray(p.ids) ? p.ids.slice(0, 1000) : [p.id];
    let n = 0, back = 0;
    for (const id of ids) {
      const pl = plantsData.list.find((x) => x.id === id); if (!pl) continue;
      const t = typeById(pl.type);
      removePlant(pl, null); n++;
      if (p.refund && t && t.seed && refundSeed(pl.owner, t.seed, 1)) back++;   // v2.4.0 เลือกคืนเมล็ดได้
      log("farmRemove", actor, null, { plant: t ? t.name : pl.type, owner: pl.ownerName, refund: !!p.refund });
    }
    if (!n) return err("ไม่พบต้นนี้");
    return `ลบต้นไม้ ${n} ต้นแล้ว${p.refund ? ` · คืนเมล็ด ${back} เมล็ด (คนที่ไม่ได้ออนไลน์จะได้ตอนเข้าเกม)` : " (ไม่คืนเมล็ด)"}`;
  },
  goTo(actor, p) {
    if (!anyPerm(actor, "farmView", "farmPoints")) return err("คุณไม่มีสิทธิ์");
    const x = Number(p.x), y = Number(p.y), z = Number(p.z);
    if (![x, y, z].every(Number.isFinite)) return err("ตำแหน่งไม่ถูกต้อง");
    try { actor.teleport(x + 120, y, z + 120); } catch { try { actor.setPosition(x + 120, y, z + 120); } catch { return err("วาร์ปไม่ได้"); } }
    return null;
  },
  // ---- ตั้งค่าฟาร์ม ----
  gotPosReset(actor) {   // v2.6.3 ↺ ตำแหน่งการ์ดแจ้งเตือนกลับค่าตั้งต้น
    const e = need(actor, "farmSettings"); if (e) return e;
    Object.assign(settings.harvest.got, gotPos({})); Object.assign(settings.harvest.steal, stealPos({}));
    save("settings"); pushAll();
    log("farmSettings", actor, null, { got: settings.harvest.got, steal: settings.harvest.steal });
    try { admin().sendToAdminUI(actor, "farm.gotSaved", { got: settings.harvest.got, steal: settings.harvest.steal }); } catch { /* ไม่เป็นไร */ }
    toast(actor, "ใช้ตำแหน่งตั้งต้นแล้ว");
    return null;
  },
  settingsSave(actor, p) {
    const e = need(actor, "farmSettings"); if (e) return e;
    const before = clone(settings);
    const next = cleanSettings(p, settings);
    // v2.6.3 ตำแหน่งการ์ดบนจอตั้งในเกมเท่านั้น · บันทึกจาก F6 ไม่ทับค่าที่ตั้งไว้
    for (const [k, keys] of Object.entries(POS_KEYS)) for (const x of keys) next.harvest[k][x] = settings.harvest[k][x];
    for (const k of Object.keys(settings)) delete settings[k];
    Object.assign(settings, next, { version: VERSION });
    save("settings");
    if (JSON.stringify(before.aqua || {}) !== JSON.stringify(settings.aqua)) { defineAqua(true); if (settings.aqua.giveAll) for (const pl of onlinePlayers()) giveAqua(pl); }   // v3.11.0
    // รูปปุ๋ยใส่ให้ไอเท็มในกระเป๋าด้วย · ปุ๋ยใหม่ที่ยังไม่มีในกระเป๋าสร้างให้
    if (bagOk()) {
      registerWithBag();
      settings.ferts.forEach((f, i) => { const old = (before.ferts || [])[i] || {}; if (f.itemId && f.image && (f.image !== old.image || f.itemId !== old.itemId)) bag().setItem(f.itemId, { image: f.image }); });
    }
    log("farmSettings", actor, null, { before, after: settings });
    pushAll();
    // v2.3.4 เตือนถ้าปุ่มชนกับปุ่มของสคริปต์อื่น (ดูตารางปุ่มใน Portkey_SIXSKI/README.md)
    const clash = [...new Set([settings.keys.plant, settings.keys.harvest].filter((k) => ["t", "pageup", "page_up", "prior"].includes(k)))];
    return clash.length ? `บันทึกแล้ว · ⚠ ปุ่ม ${clash.map((k) => k.toUpperCase()).join(", ")} ชนกับปุ่มของสคริปต์อื่น` : "บันทึกตั้งค่าฟาร์มแล้ว";
  },
};

// ---------------------------------------------------------------------
// v2.1.0 โหมดทำในโลก (หน้าต่างแอดมินย่อไปชิดขวาทุกครั้ง)
//  setup = กำหนดจุดปลูกในเกม 3 ขั้น: 1 เลือกกระถาง (วงเรือง + F / คลิก) › 2 ช่องปลูก (วงบนดิน) › 3 ลากพืช
//          Tab สลับ 🚶 เดิน / 🖱️ คลิก-ลาก (ฝั่งผู้เล่น)
//  giz / pot = ลากย้ายกระถาง (ลูกศร)
// ---------------------------------------------------------------------
const builds = new Map();
const MAXN = { s: 6, m: 3, l: 2 };
const RING_R = { s: 12, m: 18, l: 26 };
const ARRANGE_R = { s: 20, m: 22, l: 26 };
// ---- v2.3.0 วางกระถางแบบวางพร็อพ (kind "place") ----
// v3.3.0 🔁 วางหลายจุด: ข้อมูลแผงในเกม + เริ่มเล็งแม่แบบที่เลือก (แม่แบบที่ถูกลบไปแล้วข้าม)
function multiInfo(m) {
  return { list: m.ids.map((id) => { const t = tplById(id); return t ? { id, name: t.name, prop: !!t.model } : null; }).filter(Boolean), idx: m.idx, n: m.n, skip: !!m.skip };
}
function startMulti(player, m, first = false) {
  m.ids = m.ids.filter((id) => tplById(id));
  if (!m.ids.length) { toast(player, "ไม่มีแม่แบบให้วางแล้ว", false); finish(player); return err("ไม่มีแม่แบบ"); }
  m.idx = ((m.idx % m.ids.length) + m.ids.length) % m.ids.length;
  const tp = tplById(m.ids[m.idx]);
  const r = startPlace(player, { model: tp.model || "", scale: tp.scale || 1, tplId: tp.id, then: "giz", multi: m, title: `🔁 วางหลายจุด · ${tp.name}` });
  if (r && r.error) { toast(player, r.error, false); if (!first) finish(player); return r; }
  return null;
}
// จบวางหลายจุด: บอกจำนวนแล้วเปิดเมนูกลับ
function multiEnd(player, m) { toast(player, m.n ? `วางไปทั้งหมด ${m.n} จุด · ขึ้นใน 🪴 จุดปลูกแล้ว` : "จบการวางหลายจุด"); finish(player); }
function startPlace(actor, o) {
  if (o.model && (!props() || typeof props().spawn !== "function")) return err("ต้องเปิด Portkey_Props v1.3.0 ก่อน");
  const at = posOf(actor); if (!at) return err("อ่านตำแหน่งไม่ได้");
  const f = frontOf(at, 250), yaw = at.yaw || 0;
  // v2.4.1 จุดกลางของช่องปลูกในแม่แบบอยู่ตรงหน้าพอดี (จุดหมุนของพร็อพบางอันไม่ได้อยู่กลางโต๊ะ)
  const tp0 = o.tplId ? tplById(o.tplId) : null, mid = slotsMid(tp0 && tp0.slots);
  const off = slotPos({ x: 0, y: 0, z: 0, yaw }, { f: mid.f, r: mid.r, u: 0 });
  const b = { kind: "place", model: o.model, scale: o.scale || 1, tplId: o.tplId || "", then: o.then, name: o.name || "", title: o.title, multi: o.multi || null,
    pos: { x: f.x - off.x, y: f.y - off.y, z: f.z, yaw, areaId: at.areaId }, key: `${RES}-place-${actor.id}` };
  if (!b.model) { const tp = b.tplId ? tplById(b.tplId) : null; b.slots = tp ? cleanSlots(tp.slots) : groundSlots(); }
  startBuild(actor, b);
  return null;
}
// v2.3.0 แม่แบบไม่มีพร็อพ: โชว์ต้นตัวอย่างโตเต็มที่ตามช่องปลูกแทนกระถาง
function placeSlotGhosts(b) {
  const P = b.pos; b.pg = b.pg || [];
  let i = 0;
  for (const z of SIZES) {
    const t = typesData.list.find((x) => x.size === z && x.enabled && stageModel(x, x.stages.length - 1)) || typesData.list.find((x) => x.size === z && stageModel(x, x.stages.length - 1));
    for (const sl of b.slots[z] || []) {
      const w = slotPos(P, sl), key = `${b.key}-g${i}`;
      const g = b.pg[i];
      if (g && g.obj) { try { g.obj.position = vec3(w.x, w.y, w.z); g.obj.rotation = rot3(0, w.yaw, 0); i++; continue; } catch { dropObject(key); } }
      const model = t ? stageModel(t, t.stages.length - 1) : SAMPLE_POT;
      b.pg[i] = { key, obj: worldObject(key, model, { x: w.x, y: w.y, z: w.z, yaw: w.yaw, scale: t ? stageScale(t, t.stages.length - 1) : 0.2, collision: false, streamRange: 8000 }, P.areaId) };
      i++;
    }
  }
}
function placeDropGhosts(b) { for (const g of b.pg || []) dropObject(g.key); b.pg = []; dropObject(b.key); b.obj = null; }
// V ค้าง = ดูต้นตัวอย่างจริงตามช่อง (ปล่อย = ซ่อน) · ใช้ตอนวางและตอนลากปรับจุดพื้นดิน
function samplePlants(player, b, on, base, slots) {
  for (const g of b.vg || []) dropObject(g); b.vg = [];
  if (!on || !base) return;
  let i = 0;
  for (const z of SIZES) {
    const t = typesData.list.find((x) => x.size === z && x.enabled && stageModel(x, x.stages.length - 1)) || typesData.list.find((x) => x.size === z && stageModel(x, x.stages.length - 1));
    if (!t) continue;
    for (const sl of (slots && slots[z]) || []) {
      const w = slotPos(base, sl), key = `${RES}-vg-${player.id}-${i++}`;
      if (worldObject(key, stageModel(t, t.stages.length - 1), { x: w.x, y: w.y, z: w.z, yaw: w.yaw, scale: stageScale(t, t.stages.length - 1), collision: false, streamRange: 8000 }, base.areaId)) b.vg.push(key);
    }
  }
}
function placeShow(b) {
  if (!b.model) { if (b.showPlants) placeSlotGhosts(b); return; }
  const P = b.pos;
  if (b.obj) { try { b.obj.position = vec3(P.x, P.y, P.z); b.obj.rotation = rot3(0, P.yaw, 0); return; } catch { dropObject(b.key); b.obj = null; } }
  b.obj = worldObject(b.key, b.model, { x: P.x, y: P.y, z: P.z, yaw: P.yaw, scale: b.scale, collision: false, streamRange: 8000 }, P.areaId);
}
function placeDrop(player, b) {
  const P = b.pos, tp = b.tplId ? tplById(b.tplId) : null;
  if (!b.model) return placeDropGround(player, b, tp);
  let id = null;
  try { id = props().spawn({ model: b.model, x: Math.round(P.x), y: Math.round(P.y), z: Math.round(P.z), yaw: Math.round(P.yaw), scale: b.scale, areaId: P.areaId, name: tp ? tp.name : b.name || "กระถาง", tag: "farm" }); } catch (x) { return toast(player, `วางกระถางไม่ได้: ${x.message}`, false); }
  let pr = null; try { pr = id && props().get(id); } catch { pr = null; }
  if (!pr) return toast(player, "วางกระถางไม่ได้", false);
  const pt = pointFromProp(player, pr, tp);
  if (!pt) { try { props().remove(id); } catch { /* ไม่เป็นไร */ } return toast(player, "สร้างจุดปลูกไม่ได้", false); }
  if (b.then === "new") { pt.slots = defaultSlots(); pt.adj = {}; pt.tpl = ""; if (b.name) pt.name = b.name.slice(0, 30); }
  if (b.then !== "giz") pt.temp = true;   // ยังไม่บันทึก: ผู้เล่นยังไม่เห็น · บันทึกแล้วเป็นจุดปลูกจริง
  // จุดที่ตั้งชื่อซ้ำ: ต่อเลขท้าย
  const same = pointsData.list.filter((x) => x !== pt && x.name === pt.name).length;
  if (same) pt.name = `${pt.name} ${same + 1}`.slice(0, 30);
  save("points"); pushAll();
  const fresh = { propId: id, pointId: pt.id };
  if (b.then === "giz" && b.multi && b.multi.skip) { b.multi.n++; toast(player, `วาง ${pt.name} แล้ว (${b.multi.n} จุด) · เล็งจุดต่อไปได้เลย`); startMulti(player, b.multi); return; }   // v3.3.0 ข้ามขั้นลากปรับ
  if (b.then === "giz") { startBuild(player, { kind: "giz", mode: "pot", pointId: pt.id, start: { x: pr.x, y: pr.y, z: pr.z, yaw: pr.yaw || 0 }, placed: pr.id, multi: b.multi }); toast(player, `วาง ${pt.name} แล้ว · ลากลูกศรปรับละเอียด แล้วกด Enter`); return; }
  const size = SIZES.find((z) => (pt.slots[z] || []).length) || "s";
  // v3.2.0 กด G แล้วเข้าขั้นลากปรับก่อน (ลูกศร 3 แกน + วงหมุนสีทอง) · Enter = ไปขั้นตั้งช่องปลูกต่อ
  const setup = { kind: "setup", step: 2, pointId: pt.id, size, sel: -1, one: false, typeId: "", undo: { slots: clone(pt.slots), adj: clone(pt.adj || {}) },
    tplEdit: b.then === "edit" ? b.tplId : "", tplNew: b.then === "new", newName: b.name || "", temp: fresh };
  startBuild(player, { kind: "giz", mode: "pot", pointId: pt.id, start: { x: pr.x, y: pr.y, z: pr.z, yaw: pr.yaw || 0 }, back: setup });
  toast(player, `วาง ${pt.name} แล้ว · ลากลูกศร/วงทองปรับ แล้วกด Enter ไปตั้งช่องปลูก`);
}
// วางแม่แบบไม่มีพร็อพ: จุดปลูกพื้นดินตรงที่มอง (ไม่มีกระถาง)
function placeDropGround(player, b, tp) {
  const P = b.pos;
  const pt = { id: newId("k"), name: String((tp ? tp.name : b.name) || "จุดปลูก").slice(0, 30), propId: "", model: "", ground: true,
    x: Math.round(P.x), y: Math.round(P.y), z: Math.round(P.z), yaw: Math.round(P.yaw), areaId: P.areaId || "Overland",
    slots: tp ? cleanSlots(tp.slots) : groundSlots(), adj: tp ? cleanAdjMap(tp.adj) : {}, tpl: tp && b.then !== "new" ? tp.id : "" };
  const same = pointsData.list.filter((x) => x.name === pt.name).length;
  if (same) pt.name = `${pt.name} ${same + 1}`.slice(0, 30);
  if (b.then !== "giz") pt.temp = true;
  pointsData.list.push(pt);
  save("points"); pushAll();
  log("farmPoint", player, null, { create: pt.name, ground: true, template: tp ? tp.name : "" });
  if (b.then === "giz" && b.multi && b.multi.skip) { b.multi.n++; toast(player, `วาง ${pt.name} แล้ว (${b.multi.n} จุด) · เล็งจุดต่อไปได้เลย`); startMulti(player, b.multi); return; }   // v3.3.0 ข้ามขั้นลากปรับ
  if (b.then === "giz") { startBuild(player, { kind: "giz", mode: "pot", pointId: pt.id, start: { x: pt.x, y: pt.y, z: pt.z, yaw: pt.yaw || 0 }, placedGround: true, multi: b.multi }); toast(player, `วาง ${pt.name} แล้ว · ลากลูกศรปรับละเอียด แล้วกด Enter`); return; }
  const size = SIZES.find((z) => (pt.slots[z] || []).length) || "s";
  // v3.2.0 กด G แล้วเข้าขั้นลากปรับก่อน (ลูกศร 3 แกน + วงหมุนสีทอง) · Enter = ไปขั้นตั้งช่องปลูกต่อ
  const setup = { kind: "setup", step: 2, pointId: pt.id, size, sel: -1, one: false, typeId: "", undo: { slots: clone(pt.slots), adj: clone(pt.adj || {}) },
    tplEdit: b.then === "edit" ? b.tplId : "", tplNew: b.then === "new", newName: b.name || "", temp: { propId: "", pointId: pt.id } };
  startBuild(player, { kind: "giz", mode: "pot", pointId: pt.id, start: { x: pt.x, y: pt.y, z: pt.z, yaw: pt.yaw || 0 }, back: setup });
  toast(player, `วาง ${pt.name} แล้ว · ลากลูกศร/วงทองปรับ แล้วกด Enter ไปตั้งช่องปลูก`);
}
onClient("pkfarm:placeAim", (player, d) => {
  const b = builds.get(player.id); if (!b || b.kind !== "place" || !d) return;
  const x = Number(d.x), y = Number(d.y), z = Number(d.z), yaw = Number(d.yaw);
  if (![x, y, z].every(Number.isFinite)) return;
  const at = posOf(player);
  if (at && Math.hypot(x - at.x, y - at.y) > 3000) return;
  b.pos = { ...b.pos, x, y, z, yaw: Number.isFinite(yaw) ? yaw : b.pos.yaw, areaId: at ? at.areaId : b.pos.areaId };
  placeShow(b);
});
onClient("pkfarm:placeOp", (player, d) => {
  const b = builds.get(player.id); if (!b || b.kind !== "place" || !d) return;
  if (!can(player, "farmPoints")) return stopBuild(player);
  const op = String(d.op || "");
  if (op === "cancel") { if (b.multi) return multiEnd(player, b.multi); toast(player, "ยกเลิก ไม่วางกระถาง"); return finish(player); }
  if (op === "tpl" && b.multi) { b.multi.idx += Number(d.v) < 0 ? -1 : 1; placeDropGhosts(b); return startMulti(player, b.multi); }   // v3.3.0 Z/C เปลี่ยนแม่แบบ
  if (op === "skip" && b.multi) { b.multi.skip = !b.multi.skip; send(player, "pkfarm:placeMulti", multiInfo(b.multi)); toast(player, b.multi.skip ? "ข้ามขั้นลากปรับ: เปิด (กด G = บันทึกเลย)" : "ข้ามขั้นลากปรับ: ปิด"); return; }
  if (op === "drop") { placeDropGhosts(b); return placeDrop(player, b); }
  if (op === "plants" && !b.model) { b.showPlants = !!d.v; if (b.showPlants) placeSlotGhosts(b); else { for (const g of b.pg || []) dropObject(g.key); b.pg = []; } }
});
function buildInfo(player, b) {
  if (b.kind === "giz") { const pt = pointById(b.pointId); return pt ? `ลากย้ายกระถาง ${pt.name}` : "จุดปลูกถูกลบแล้ว"; }
  if (b.kind === "bin") { const bin = binById(b.binId); return bin ? `${b.placed ? "วาง" : "ปรับ"}${bin.name} · ลากลูกศร · ล้อเมาส์ย่อขยาย · Enter บันทึก` : "ถังถูกลบแล้ว"; }
  if (b.kind === "place") return `${b.title} · มองที่พื้น · Q/E หมุน · G วาง · Backspace ยกเลิก`;
  if (b.kind === "hva") return "ตั้งค่าแอนิเมชั่นตอนเก็บ · เลือกชุดในหน้าต่างขวามือ · ▶ ลองเก็บจริง";
  if (b.kind === "got") return "ลากการ์ดแจ้งเตือนบนจอ · ล้อเมาส์ = ขนาด · Enter บันทึก · Esc ยกเลิก";
  if (b.kind === "hp") return "ปรับป้ายและปุ่ม F · ลากขึ้นลงบนจอ = ความสูง · ล้อเมาส์ = ขนาด · Enter บันทึก";
  if (b.kind === "rain") return `ตั้งฝนของเกม · ${({ Small_Plant: "เล็ก", Medium_Plant: "กลาง", Large_Plant: "ใหญ่" })[b.rain.size] || ""}${b.tplName ? ` · แม่แบบ ${b.tplName}` : ""}`;
  if (b.kind === "can") return `ตั้งบัวรดน้ำ · ${b.fxList[b.fxIdx] ? shortPath(b.fxList[b.fxIdx]) : "ไม่มีเอฟเฟกต์"}`;
  const pt = b.pointId ? pointById(b.pointId) : null;
  if (b.step === 1) return `ขั้น 1 · เลือกกระถาง${pt ? ` (เลือกอยู่: ${pt.name})` : ""}`;
  if (!pt) return "จุดปลูกถูกลบแล้ว";
  if (b.step === 2) return `ขั้น 2 · ช่อง${SIZE_TH[b.size]} ${(pt.slots[b.size] || []).length}/${MAXN[b.size]} · ${pt.name}`;
  const t = typeById(b.typeId); return `ขั้น 3 · ลาก${t ? t.name : "พืช"} · ${pt.name}`;
}
const tellAdmin = (player, b) => { try { admin().sendToAdminUI(player, "farm.build", { info: buildInfo(player, b) }); } catch { /* ไม่เป็นไร */ } };
function sampleModel(pt, size) {
  const t = typesData.list.find((x) => x.size === size && x.enabled) || typesData.list.find((x) => x.size === size) || typesData.list[0];
  return t ? { model: stageModel(t, t.stages.length - 1), scale: stageScale(t, t.stages.length - 1) } : null;
}

// ---- ต้นตัวอย่าง: สร้างครั้งเดียวแล้วเลื่อน (v2.0.0 ลบแล้วสร้างทับชื่อเดิมเร็วเกินไป ต้นเลยไม่ขึ้น) ----
let ghostSeq = 0;
function syncGhosts(player, b, want) {
  const old = b.ghosts instanceof Map ? b.ghosts : new Map();
  const next = new Map();
  want.forEach((g, i) => {
    const prev = old.get(i);
    const sig = `${g.model}|${g.scale}|${Math.round(g.yaw)}|${g.areaId}`;
    if (prev && prev.sig === sig && prev.obj) {
      try { prev.obj.position = vec3(g.x, g.y, g.z); next.set(i, prev); old.delete(i); return; } catch { /* สร้างใหม่ */ }
    }
    const key = `${RES}-gh-${player.id}-${(ghostSeq++).toString(36)}`;
    const obj = worldObject(key, g.model, { x: g.x, y: g.y, z: g.z, yaw: g.yaw, scale: g.scale, collision: false, streamRange: 5000 }, g.areaId);
    if (obj) next.set(i, { key, sig, obj });
  });
  for (const v of old.values()) dropObject(v.key);   // ลบของเก่าหลังสร้างของใหม่แล้ว
  b.ghosts = next;
  return next.size;
}
function dropGhosts(b) { if (b.ghosts instanceof Map) for (const v of b.ghosts.values()) dropObject(v.key); b.ghosts = new Map(); }
function ghostsFor(b, pt) {
  const base = basePose(pt); if (!base) return [];
  const used = new Set(plantsAt(pt).map((pl) => `${pl.point.size}:${pl.point.slot}`));
  if (b.step === 2) {
    const sm = sampleModel(pt, b.size); if (!sm || !sm.model) return [];
    return (pt.slots[b.size] || []).map((s, i) => (used.has(`${b.size}:${i}`) ? null : { ...slotPos(base, s), model: sm.model, scale: sm.scale })).filter(Boolean);
  }
  if (b.step === 3) {
    if (b.noGhost) return [];   // v2.4.2 H = ซ่อนต้นตัวอย่างชั่วคราว (ไม่ให้บังลูกศร)
    const t = typeById(b.typeId); if (!t) return [];
    const model = stageModel(t, t.stages.length - 1); if (!model) return [];
    const a = adjOf(pt, t.id), scale = stageScale(t, t.stages.length - 1) * (a ? a.scale : 1);
    return (pt.slots[t.size] || []).map((s, i) => (used.has(`${t.size}:${i}`) ? null : { ...slotPos(base, withAdj(s, a)), model, scale })).filter(Boolean);
  }
  return [];
}
// v3.4.0 ต้นโปร่งในกระถางตอนเลือกเมล็ดในหน้าต่างปลูก (เห็นคนเดียว · ปิดหน้าต่าง/ปลูก = หาย)
const pickGhosts = new Map();   // player.id -> { ghosts: Map }
function pickGhostList(pt, t) {
  const base = basePose(pt); if (!base || !t) return [];
  const model = stageModel(t, t.stages.length - 1); if (!model) return [];
  const used = new Set(plantsAt(pt).map((pl) => `${pl.point.size}:${pl.point.slot}`));
  const a = adjOf(pt, t.id), scale = stageScale(t, t.stages.length - 1) * (a ? a.scale : 1);
  return (pt.slots[t.size] || []).map((s, i) => (used.has(`${t.size}:${i}`) ? null : { ...slotPos(base, withAdj(s, a)), model, scale })).filter(Boolean);
}
function clearPickGhosts(player) { const h = pickGhosts.get(player.id); if (h) { dropGhosts(h); pickGhosts.delete(player.id); } }
onClient("pkfarm:pickPrev", (player, d) => {
  const t = d && d.type ? typeById(String(d.type)) : null;
  const pt = d && d.id ? pointById(String(d.id)) : null;
  if (!t || !pt || plantsAt(pt).length) return clearPickGhosts(player);
  const h = pickGhosts.get(player.id) || { ghosts: new Map() };
  pickGhosts.set(player.id, h);
  syncGhosts(player, h, pickGhostList(pt, t).slice(0, Math.max(1, Number(d.n) || 99)));
});
Events.on("playerDisconnect", (player) => { clearPickGhosts(player); });
const setupTypes = (pt) => typesData.list.filter((t) => t.enabled && (pt.slots[t.size] || []).length);
function setupState(player, b) {
  const pt = b.pointId ? pointById(b.pointId) : null;
  const base = pt ? basePose(pt) : null;
  const d = { on: true, setup: true, step: b.step, typeId: b.typeId || "", size: b.size, sel: b.sel, one: !!b.one, noGhost: !!b.noGhost, max: MAXN[b.size], info: buildInfo(player, b), pot: pt ? pt.name : "", locked: !!(pt && plantsAt(pt).length) };
  const tp = b.tplEdit ? tplById(b.tplEdit) : pt && pt.tpl ? tplById(pt.tpl) : null;
  d.tplEdit = b.tplNew ? "(แม่แบบใหม่)" : b.tplEdit && tp ? tp.name : "";
  d.tplNew = !!b.tplNew; d.newName = b.newName || (pt ? pt.name : "");
  d.pointOnly = !!b.pointOnly; d.canMove = !!pt;
  d.tplName = !b.tplEdit && tp ? tp.name : "";
  d.tplUses = tp ? pointsData.list.filter((x) => !x.temp && x.tpl === tp.id).length : 0;
  d.title = b.step === 1 ? "🪴 เลือกกระถาง" : b.step === 2 ? `🪴 ช่องปลูก · ${SIZE_TH[b.size]}` : `🌿 ลากพืช · ${(typeById(b.typeId) || {}).name || "เลือกพืช"}`;
  if (pt) d.counts = { s: (pt.slots.s || []).length, m: (pt.slots.m || []).length, l: (pt.slots.l || []).length };
  if (pt && base && b.step === 2) d.rings = (pt.slots[b.size] || []).map((s) => { const w = slotPos(base, s); return { x: w.x, y: w.y, z: w.z, r: RING_R[b.size] }; });
  if (pt && b.step === 3) {
    d.types = setupTypes(pt).map((t) => ({ id: t.id, name: t.name, size: SIZE_TH[t.size], set: !!adjOf(pt, t.id) }));
    const t = typeById(b.typeId);
    const first = t ? (pt.slots[t.size] || [])[0] : null;
    if (t && first && base) { d.base = { x: base.x, y: base.y, z: base.z, yaw: base.yaw || 0 }; d.anchor = { u: first.u, r: first.r, f: first.f }; d.pose = cleanAdj(adjOf(pt, t.id) || {}); }
  }
  return d;
}
function sendSetup(player, b) {
  const pt = b.pointId ? pointById(b.pointId) : null;
  if (pt && b.step > 1) { const n = syncGhosts(player, b, ghostsFor(b, pt)); if (b.step === 3 && b.typeId && !n && !b.noGhost) toast(player, "พืชนี้ยังไม่ได้เลือกโมเดล (ตั้งในหน้าต่างตั้งค่าพืช)", false); }
  else dropGhosts(b);
  send(player, "pkfarm:setup", setupState(player, b));
  if (b.step !== 1) send(player, "pkfarm:mark", null);
  tellAdmin(player, b);
}
// กลุ่มพร็อพ (Portkey_Props ที่มีระบบกลุ่ม): คลิกชิ้นไหนของกลุ่มก็ได้ ผูกกับชิ้นหลัก
function groupMain(pr) {
  try { const api = props(); const g = api && typeof api.groupOf === "function" ? api.groupOf(pr.id) : null; if (g && g.main && g.main !== pr.id) return api.get(g.main) || pr; } catch { /* ยังไม่มีระบบกลุ่ม */ }
  return pr;
}
function propNear(hit, areaId, maxCm) {
  let list = []; try { list = props().list(); } catch { list = []; }
  let best = null;
  for (const pr of list) {
    if ((pr.areaId || "Overland") !== (areaId || "Overland")) continue;
    const d = Math.hypot(pr.x - hit.x, pr.y - hit.y, (pr.z - hit.z) * 0.5) - (POT_MODELS.has(pr.model) ? 30 : 0);
    if (d > maxCm) continue;
    if (!best || d < best.d) best = { d, pr };
  }
  return best ? best.pr : null;
}
// ขั้น 1 เลือกพร็อพ -> จุดปลูก (มีอยู่แล้วก็ใช้อันเดิม) แล้วไปขั้น 2
function setupPick(player, b, pr) {
  pr = groupMain(pr);
  let pt = pointsData.list.find((x) => x.propId === pr.id) || null;
  if (!pt) { pt = pointFromProp(player, pr); if (!pt) return toast(player, "สร้างจุดปลูกไม่ได้", false); b.created = b.created || []; b.created.push(pt.id); toast(player, `ผูกจุดปลูกกับ ${pt.name} แล้ว`); }
  else toast(player, `เลือก ${pt.name} (เป็นจุดปลูกอยู่แล้ว)`);
  b.pointId = pt.id; b.step = 2; b.sel = -1; b.one = false;
  b.size = SIZES.find((z) => (pt.slots[z] || []).length) || "s";
  b.undo = { slots: clone(pt.slots), adj: clone(pt.adj || {}) };
  clearInterval(b.nearTimer); b.nearTimer = null; b.near = "";
  pushAll(); sendSetup(player, b);
}
// วงเรืองที่พร็อพใกล้ตัว (ขั้น 1)
function nearTick(player, b) {
  if (b.step !== 1 || !props()) return;
  const at = posOf(player); if (!at) return;
  const pr = propNear({ x: at.x, y: at.y, z: at.z - FEET }, at.areaId, 400);
  const id = pr ? pr.id : "";
  if (id === b.near) return;
  b.near = id;
  send(player, "pkfarm:mark", pr ? { x: pr.x, y: pr.y, z: pr.z, r: 70, h: 160 } : null);
}
function arrange(n, size, u) {
  const R = ARRANGE_R[size];
  if (n <= 1) return [cleanSlot({ u, r: 0, f: 0 })];
  return Array.from({ length: n }, (_, i) => { const a = (i * 2 * Math.PI) / n; return cleanSlot({ u, r: Math.round(Math.sin(a) * R), f: Math.round(Math.cos(a) * R) }); });
}
const soilU = (pt) => { for (const z of SIZES) { const s = (pt.slots[z] || [])[0]; if (s) return s.u; } return pt.ground ? 0 : 30; };
function slotsLocked(player, pt) { if (!plantsAt(pt).length) return false; toast(player, "กระถางนี้ปลูกอยู่ แก้ช่องไม่ได้จนกว่าจะเก็บเกี่ยว", false); return true; }
function slotsChanged(pt) { save("points"); }

function startBuild(player, b) {
  stopBuild(player, true);
  b.ghosts = new Map();
  builds.set(player.id, b);
  if (b.kind === "giz") sendGiz(player, b);
  else if (b.kind === "bin") { const bin = binById(b.binId); if (bin) binShowGiz(bin); sendBinGiz(player, b); }
  else if (b.kind === "can") sendCan(player, b);
  else if (b.kind === "rain") { rainLoop(b); sendRain(player, b); }
  else if (b.kind === "hp") sendHp(player, b);
  else if (b.kind === "got") sendGotPos(player, b);
  else if (b.kind === "hva") { hvaPlant(b); sendHva(player, b); }
  else if (b.kind === "place") { placeShow(b); send(player, "pkfarm:place", { on: true, title: b.title, yaw: b.pos.yaw, area: b.model ? null : areaOf(b.slots), ground: !b.model, multi: b.multi ? multiInfo(b.multi) : null }); }
  else {
    if (b.step === 1) { b.near = ""; b.nearTimer = setInterval(() => nearTick(player, b), 400); nearTick(player, b); }
    sendSetup(player, b);
  }
  tellAdmin(player, b);
}
// swap = เปลี่ยนโหมดต่อเลย (ไม่ปิดหน้าต่างย่อ)
function stopBuild(player, swap = false) {
  const b = builds.get(player.id); if (!b) return;
  clearInterval(b.timer); clearInterval(b.nearTimer);
  dropGhosts(b); for (const g of b.vg || []) dropObject(g); b.vg = [];
  builds.delete(player.id);
  if (b.temp) dropTemp(b);
  if (b.back && b.back.temp) dropTemp(b.back);
  if (b.kind === "can") { stopCan(b.canId); dropObject(b.potKey); }
  if (b.kind === "rain") { clearTimeout(b.moveT); rainDrop(b); }
  if (b.kind === "bin") binGizEnd(b);
  if (b.kind === "hp") { dropObject(b.key + "-pot"); dropObject(b.key + "-plant"); send(player, "pkfarm:hpPreview", { on: false }); }
  if (b.kind === "place") { placeDropGhosts(b); send(player, "pkfarm:place", { on: false }); }
  if (b.kind === "hva") { dropObject(b.key + "-pot"); dropObject(b.key + "-plant"); try { effects().stop(player); } catch { /* ไม่เป็นไร */ } send(player, "pkfarm:clipStop", {}); send(player, "pkfarm:hva", { on: false }); }
  else if (b.kind === "got") send(player, "pkfarm:gotpos", { on: false });
  else if (b.kind === "giz" || b.kind === "can" || b.kind === "hp" || b.kind === "rain" || b.kind === "bin") send(player, "pkfarm:giz", { on: false });
  else send(player, "pkfarm:setup", { on: false });
  const pt = b.pointId && pointById(b.pointId);
  if (pt) { save("points"); syncPlantsOf(pt); for (const pl of plantsAt(pt)) showPlant(pl); }
  send(player, "pkfarm:mark", null);
  if (!swap) { try { admin().refreshMenus(); } catch { /* ไม่เป็นไร */ } }
}
// v2.2.0 แก้แม่แบบในเกม: กระถางชั่วคราว (ลบทิ้งเมื่อเสร็จ/ยกเลิก)
function dropTemp(b) {
  const t = b.temp; b.temp = null; if (!t) return;
  const pt = pointById(t.pointId); if (pt) deletePoint(pt, null);
  try { if (t.propId && props()) props().remove(t.propId); } catch { /* ไม่เป็นไร */ }
}
function finishTplEdit(player, b, apply, name) {
  const pt = pointById(b.pointId);
  if (!pt) { toast(player, "ไม่พบจุดปลูก", false); return finish(player); }
  let tp = b.tplEdit ? tplById(b.tplEdit) : null;
  if (!tp && !b.tplNew) { toast(player, "ไม่พบแม่แบบ", false); return finish(player); }
  if (b.tplNew) {
    if (tplData.list.length >= 200) { toast(player, "แม่แบบได้สูงสุด 200 อัน", false); return; }
    tp = cleanTpl({ name: name || b.newName || pt.name, model: propModel(pt) || pt.model || "", scale: pt.propId ? propScale(pt) : 1, slots: pt.slots, adj: pt.adj || {} });
    tplData.list.push(tp);
  } else { tp.slots = cleanSlots(pt.slots); tp.adj = cleanAdjMap(pt.adj || {}); }
  save("templates");
  pt.tpl = tp.id; pt.temp = false;
  if (pt.name.startsWith("✏️ ")) pt.name = tp.name.slice(0, 30);
  b.temp = null;   // กระถางนี้อยู่ต่อในรายการจุดปลูก
  save("points");
  let done = 0, skipped = 0; const skipNames = [];
  if (apply && !b.tplNew) for (const x of pointsData.list) { if (x === pt || x.temp || x.tpl !== tp.id) continue; if (applyTpl(x, tp)) done++; else { skipped++; skipNames.push(x.name); } }
  pushAll();
  log("farmTemplate", player, null, { [b.tplNew ? "create" : "edit"]: tp.name, applied: done, skipped });
  toast(player, `${b.tplNew ? "สร้าง" : "บันทึก"}แม่แบบ "${tp.name}" แล้ว${b.onPoint ? "" : " · กระถางนี้อยู่ในรายการจุดปลูก"}${apply && !b.tplNew ? ` · อัปเดต ${done} จุด${skipped ? ` (ข้าม ${skipped} จุดที่มีต้นปลูกอยู่ในช่องที่หายไป: ${skipNames.slice(0, 3).join(", ")}${skipNames.length > 3 ? " …" : ""})` : ""}` : ""}`);
  return finish(player);
}
const finish = (player) => { stopBuild(player); try { admin().miniDone(player); } catch { /* ไม่เป็นไร */ } };

// ---- ลากย้ายกระถาง (giz / pot) ----
function gizPose(pt, b) {
  const c = basePose(pt) || b.start, s = b.start, y = (s.yaw * Math.PI) / 180, dx = c.x - s.x, dy = c.y - s.y;
  return { f: Math.round(dx * Math.cos(y) + dy * Math.sin(y)), r: Math.round(-dx * Math.sin(y) + dy * Math.cos(y)), u: Math.round(c.z - s.z), rot: Math.round((c.yaw || 0) - s.yaw) };
}
function sendGiz(player, b) {
  const pt = pointById(b.pointId); if (!pt) return;
  send(player, "pkfarm:giz", { on: true, mode: "pot", base: { x: b.start.x, y: b.start.y, z: b.start.z, yaw: b.start.yaw || 0 }, anchor: { u: 0, r: 0, f: 0 }, pose: gizPose(pt, b),
    title: isGround(pt) ? `🟢 ย้ายแปลงปลูก · ${pt.name}` : `🪴 ย้ายกระถาง · ${pt.name}`, area: isGround(pt) ? areaOf(pt.slots) : null, ground: isGround(pt), back: !!b.back });
}
function movePot(pt, pose) {
  if (!pt.propId) { Object.assign(pt, { x: Math.round(pose.x), y: Math.round(pose.y), z: Math.round(pose.z), yaw: Math.round(pose.yaw) }); dropObject(ownPotKey(pt)); showOwnPot(pt); syncPlantsOf(pt); return; }
  if (!props()) return;
  try { props().move(pt.propId, { x: Math.round(pose.x), y: Math.round(pose.y), z: Math.round(pose.z), yaw: Math.round(pose.yaw) }); } catch { return; }
  Object.assign(pt, { x: Math.round(pose.x), y: Math.round(pose.y), z: Math.round(pose.z), yaw: Math.round(pose.yaw) });
  syncPlantsOf(pt);
}
let gizSaveTimer = null;
// ---- v3.20.0 🪣 ลากวาง/ปรับถังหมักด้วยลูกศร (เมนูย่อ เดินได้ มองเห็น) ----
// ลูกศร = เลื่อน · วงทอง = หมุน · ล้อเมาส์ / − + = ย่อขยาย · ▲▼ = สูงต่ำทีละ 5 ซม. · 📏 = สูงเท่าถังข้างๆ
// ถังแบบจุด (ไม่มีโมเดล) = ขึ้นถังตัวอย่างโปร่งให้ลากแทน (ไม่ชน) · Enter บันทึก · Backspace ยกเลิก
const BIN_NEAR_CM = 2000;   // หาถังข้างๆ ในรัศมี 20 ม.
const BIN_ROW_CM = 500;     // ปุ่ม "ทั้งแถวสูงเท่านี้" = ถังในรัศมี 5 ม.
const binGhostKey = (b) => `${binKey(b)}-giz`;
function binShowGiz(b) {   // ถังมีโมเดล = ขยับตัวจริง · ถังแบบจุด = ถังตัวอย่างไม่ชน
  if (!binIsPoint(b)) { dropObject(binKey(b)); showBin(b); return; }
  dropObject(binGhostKey(b));
  worldObject(binGhostKey(b), BIN_MODEL, { x: b.x, y: b.y, z: b.z, yaw: b.yaw || 0, scale: num(b.scale, 0.05, 10, 1), collision: false, streamRange: 20000 }, b.areaId);
}
function binPose(bin, g) {
  const s = g.start, y = (s.yaw * Math.PI) / 180, dx = bin.x - s.x, dy = bin.y - s.y;
  return { f: Math.round(dx * Math.cos(y) + dy * Math.sin(y)), r: Math.round(-dx * Math.sin(y) + dy * Math.cos(y)), u: Math.round(bin.z - s.z), rot: Math.round((bin.yaw || 0) - s.yaw), scale: num(bin.scale, 0.05, 10, 1) };
}
function binNearest(bin, maxCm = BIN_NEAR_CM) {
  let best = null, bd = maxCm;
  for (const o of binData.list || []) {
    if (o === bin || (o.areaId || "Overland") !== (bin.areaId || "Overland")) continue;
    const d = Math.hypot(o.x - bin.x, o.y - bin.y);
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}
function sendBinGiz(player, g) {
  const bin = binById(g.binId); if (!bin) return;
  const near = binNearest(bin);
  send(player, "pkfarm:giz", { on: true, mode: "pot", bin: true, scaleOk: true, base: { x: g.start.x, y: g.start.y, z: g.start.z, yaw: g.start.yaw || 0 }, anchor: { u: 0, r: 0, f: 0 }, pose: binPose(bin, g),
    title: `${g.placed ? "📍 วางถัง" : "🎯 ปรับถัง"} · ${bin.name}`, near: near ? near.name : "", z: Math.round(bin.z), scale: num(bin.scale, 0.05, 10, 1) });
}
function binMoveTo(bin, g, pose) {
  const w = slotPos({ ...g.start, areaId: bin.areaId }, { u: num(pose.u, -5000, 5000, 0), r: num(pose.r, -5000, 5000, 0), f: num(pose.f, -5000, 5000, 0), rot: num(pose.rot, -360, 360, 0) });
  Object.assign(bin, { x: Math.round(w.x), y: Math.round(w.y), z: Math.round(w.z), yaw: Math.round(w.yaw) });
  if (pose.scale !== undefined) bin.scale = Math.round(num(pose.scale, 0.05, 10, 1) * 100) / 100;
  binShowGiz(bin); pushAll();
}
function binGizSet(player, g, ps) {
  if (!can(player, "farmPoints")) return stopBuild(player);
  const bin = binById(g.binId); if (!bin) return stopBuild(player);
  const cur = binPose(bin, g), pick = (k) => (ps[k] === undefined ? cur[k] : ps[k]);
  binMoveTo(bin, g, { u: pick("u"), r: pick("r"), f: pick("f"), rot: pick("rot"), scale: pick("scale") });
}
function binGizOp(player, g, op, v) {
  if (!can(player, "farmPoints")) return stopBuild(player);
  const bin = binById(g.binId); if (!bin) { toast(player, "ไม่พบถังนี้", false); return finish(player); }
  const restore = () => { const o = g.orig || g.start; Object.assign(bin, { x: o.x, y: o.y, z: o.z, yaw: o.yaw, scale: o.scale }, o.areaId ? { areaId: o.areaId } : {}); };
  if (op === "reset") { restore(); binShowGiz(bin); pushAll(); return sendBinGiz(player, g); }
  if (op === "binStep") { const cur = binPose(bin, g); binMoveTo(bin, g, { ...cur, u: cur.u + (Number(v) < 0 ? -5 : 5) }); return sendBinGiz(player, g); }
  if (op === "binScale") { const cur = binPose(bin, g); binMoveTo(bin, g, { ...cur, scale: cur.scale + (Number(v) < 0 ? -0.05 : 0.05) }); return sendBinGiz(player, g); }
  if (op === "binMatch") {
    const o = binNearest(bin); if (!o) { toast(player, "ไม่มีถังอื่นในรัศมี 20 ม.", false); return; }
    const cur = binPose(bin, g); binMoveTo(bin, g, { ...cur, u: Math.round(o.z - g.start.z) });
    toast(player, `สูงเท่า ${o.name} แล้ว`); return sendBinGiz(player, g);
  }
  if (op === "cancel") {
    toast(player, g.placed ? "ยกเลิก ไม่วางถังนี้" : "ยกเลิก ถังกลับไปที่เดิมแล้ว");   // binGizEnd คืนที่เดิม / เอาถังใหม่ออก
  } else if (op === "done") {
    g.saved = true; save("compost"); pushAll();
    log("farmBin", player, null, { [g.placed ? "place" : "move"]: bin.name });
    toast(player, g.placed ? `วาง${bin.name}แล้ว` : `บันทึกตำแหน่ง${bin.name}แล้ว`);
  } else return;
  finish(player);
}
function binGizEnd(b) {   // ปิดโหมด (Enter / Backspace / ปิดแถบเล็ก): ไม่ได้กดบันทึก = เหมือนยกเลิก
  const bin = binById(b.binId); if (!bin) return;
  dropObject(binGhostKey(bin));
  if (!b.saved) {
    if (b.placed) { binData.list = (binData.list || []).filter((x) => x !== bin); dropObject(binKey(bin)); save("compost"); pushAll(); return; }
    const o = b.orig || b.start; Object.assign(bin, { x: o.x, y: o.y, z: o.z, yaw: o.yaw, scale: o.scale }, o.areaId ? { areaId: o.areaId } : {});
  }
  dropObject(binKey(bin)); showBin(bin); save("compost"); pushAll();
}
// ---- v3.14.0 🌧️ ตั้งฝนของเกมในเกม (ลูกศร f/r/u ไม่มีวงหมุน · ฝนตกวนซ้ำ · ปล่อยเมาส์ = ฝนตกใหม่) ----
const RAIN_SIZE_LIST = ["Small_Plant", "Medium_Plant", "Large_Plant"];
function rainDrop(b) {
  if (!b.uid) return;
  clearTimeout(rainLive.get(b.uid)); rainLive.delete(b.uid);
  try { Herbology.remove(b.uid); } catch { /* ไม่เป็นไร */ }
  b.uid = 0;
}
function rainLoop(b) {
  clearInterval(b.timer); rainDrop(b);
  b.uid = playRain(b.pot, b.rain, null, {}) || 0;
  b.timer = setInterval(() => { rainDrop(b); b.uid = playRain(b.pot, b.rain, null, {}) || 0; }, Math.round((b.rain.sec + 1.5) * 1000));
}
function sendRain(player, b) {
  let anims = []; try { anims = ((bag() && bag().library()) || {}).anims || []; } catch { anims = []; }
  const r = b.rain;
  send(player, "pkfarm:giz", { on: true, mode: "rain", noRot: true, base: { x: b.pot.x, y: b.pot.y, z: b.pot.z, yaw: b.pot.yaw || 0 }, anchor: { u: 0, r: 0, f: 0 },
    pose: { f: r.f, r: r.r, u: r.u, rot: 0, scale: 1 }, title: "🌧️ ตั้งฝนของเกม", rain: { ...r }, saveTo: b.tplId ? `แม่แบบ "${b.tplName}"` : "ค่ารวม (ตั้งค่าฟาร์ม)",
    anims: anims.slice(0, 300).map((x) => ({ path: x.path, name: x.name })) });
  tellAdmin(player, b);
}
function rainSet(player, b, ps) {
  const pk = (k) => (ps[k] === undefined ? b.rain[k] : int(ps[k], -500, 500, b.rain[k]));
  b.rain = cleanRain({ ...b.rain, f: pk("f"), r: pk("r"), u: pk("u") });
  clearTimeout(b.moveT); b.moveT = setTimeout(() => { if (builds.get(player.id) === b) rainLoop(b); }, 350);   // ลากอยู่ = ยังไม่ตก · หยุดลาก = ตกใหม่
}
function rainOp(player, b, op, v) {
  if (op === "rsize" || op === "rstep") {
    const i = RAIN_SIZE_LIST.indexOf(b.rain.size);
    const size = op === "rsize" ? String(v || "") : RAIN_SIZE_LIST[(i + (Number(v) < 0 ? -1 : 1) + 3) % 3];
    if (!RAIN_SIZE_LIST.includes(size)) return;
    b.rain = cleanRain({ ...b.rain, size }); rainLoop(b); return sendRain(player, b);
  }
  if (op === "rset" && v && typeof v === "object") {
    const k = String(v.k || "");
    if (!["u", "sec", "plant", "clip", "clipSec"].includes(k)) return;
    if (k === "clip" && v.val && !isGamePath(String(v.val))) return toast(player, "path ท่าต้องขึ้นต้นด้วย /Game/", false);
    b.rain = cleanRain({ ...b.rain, [k]: k === "plant" || k === "clip" ? String(v.val || "") : Number(v.val) });
    if (k === "u" || k === "sec" || k === "plant") rainLoop(b);
    return sendRain(player, b);
  }
  if (op === "tryClip") { if (!b.rain.clip) return toast(player, "ยังไม่ได้เลือกท่า", false); send(player, "pkfarm:clip", { clip: b.rain.clip, seconds: b.rain.clipSec }); return; }
  if (op === "rnow") { rainLoop(b); return; }
  if (op === "reset") { b.rain = { ...b.start }; rainLoop(b); return sendRain(player, b); }
  if (op === "cancel") { toast(player, "ยกเลิก ค่าฝนไม่เปลี่ยน"); return finish(player); }
  if (op === "done") {
    if (b.tplId) {
      if (!can(player, "farmPoints")) return finish(player);
      const tp = tplById(b.tplId); if (!tp) { toast(player, "ไม่พบแม่แบบแล้ว", false); return finish(player); }
      const base = tp.can || settings.can;
      tp.can = cleanSettings({ can: { ...base, off: { ...(base.off || {}) }, style: "rain", rain: { ...b.rain } } }, settings).can;
      save("templates"); pushAll();
      log("farmTemplate", player, null, { rain: tp.name });
      toast(player, `บันทึกฝนของแม่แบบ "${tp.name}" แล้ว`);
      try { admin().sendToAdminUI(player, "farm.rainSaved", { tplId: tp.id, can: tp.can }); } catch { /* ไม่เป็นไร */ }
      return finish(player);
    }
    if (!anyPerm(player, "farmSettings")) return finish(player);
    const next = cleanSettings({ can: { ...settings.can, off: { ...settings.can.off }, style: "rain", rain: { ...b.rain } } }, settings);
    for (const k of Object.keys(settings)) delete settings[k];
    Object.assign(settings, next, { version: VERSION });
    save("settings"); pushAll();
    log("farmSettings", player, null, { rain: settings.can.rain });
    toast(player, "บันทึกฝนของเกม (ค่ารวม) แล้ว");
    try { admin().sendToAdminUI(player, "farm.rainSaved", { tplId: "", can: settings.can }); } catch { /* ไม่เป็นไร */ }
    return finish(player);
  }
}
function canSetLists() {   // v2.6.3 ชุดจาก 🎬 คลังเอฟเฟกต์ให้เลือกในหน้าต่างบัว
  if (!effOk()) return null;
  try { const all = effects().list("combo"); return { combo: [...all, ...libClips()], done: all }; } catch { return null; }
}
function sendCan(player, b) {
  const o = b.cfg.off, c = b.cfg, yaw = b.pot.potFrame ? b.pot.yaw || 0 : (Math.atan2(b.from.y - b.pot.y, b.from.x - b.pot.x) * 180) / Math.PI;
  let anims = []; try { anims = ((bag() && bag().library()) || {}).anims || []; } catch { anims = []; }
  if (!b.sentLists) b.sentLists = true;
  const water = b.target === "water", j = cans.get(b.canId), P = (j && j.pose) || canPose(b.pot, b.from, o), w = c.w || waterDefault(o);
  send(player, "pkfarm:giz", { on: true, mode: "can", target: water ? "water" : "can",
    base: water ? { x: P.x, y: P.y, z: P.z, yaw: P.yaw } : { x: b.pot.x, y: b.pot.y, z: b.pot.z, yaw }, anchor: { u: 0, r: 0, f: 0 },
    pose: water ? { f: w.f, r: w.r, u: w.u, rot: w.rot, scale: c.fxScale } : { f: o.f, r: o.r, u: o.u, rot: o.rot, scale: c.scale },
    title: water ? "💧 ตั้งสายน้ำ" : "🫖 ตั้งบัวรดน้ำ", fxName: b.fxList[b.fxIdx] ? shortPath(b.fxList[b.fxIdx]) : "", fxIdx: b.fxIdx,
    can: { model: c.model, tilt: c.tilt, roll: c.roll || 0, sec: c.sec, fxScale: c.fxScale, clip: c.clip, clipSec: c.clipSec, wTilt: w.tilt || 0, isDefault: c.model === CAN_MODEL, noWater: !!c.noWater, per: c.per || 0, sets: c.sets || {} }, models: CAN_MODELS,
    fxSets: canSetLists(),
    fxList: b.fxList.map((pth) => ({ path: pth, name: shortPath(pth) })), anims: anims.slice(0, 300).map((x) => ({ path: x.path, name: x.name })) });
  tellAdmin(player, b);
}
function canSet(player, b, ps) {
  if (b.target === "water") {   // v2.3.3 ลากลูกศรย้ายสายน้ำ
    const w0 = b.cfg.w || waterDefault(b.cfg.off), pk = (k, lo, hi) => (ps[k] === undefined ? w0[k] : int(ps[k], lo, hi, w0[k]));
    b.cfg.w = { f: pk("f", -300, 300), r: pk("r", -300, 300), u: pk("u", -300, 300), rot: pk("rot", -180, 180), tilt: w0.tilt || 0 };
    if (ps.scale !== undefined) b.cfg.fxScale = Math.round(num(ps.scale, 0.05, 20, b.cfg.fxScale) * 100) / 100;
    const jw = cans.get(b.canId); if (!jw) return;
    jw.c = { ...jw.c, w: b.cfg.w, fxScale: b.cfg.fxScale };
    clearTimeout(b.sprayT); b.sprayT = setTimeout(() => { const jj = cans.get(b.canId); if (jj) jj.respray(); }, 250);
    return;
  }
  const o = b.cfg.off, pick = (k, lo, hi) => (ps[k] === undefined ? o[k] : int(ps[k], lo, hi, o[k]));
  b.cfg.off = { f: pick("f", -500, 500), r: pick("r", -500, 500), u: pick("u", -200, 1000), rot: pick("rot", -180, 180) };
  if (ps.scale !== undefined) b.cfg.scale = num(ps.scale, 0.05, 10, b.cfg.scale);
  const j = cans.get(b.canId); if (!j) return;
  const oldScale = j.c.scale;
  j.c = { ...j.c, off: b.cfg.off, scale: b.cfg.scale };
  const P = j.replace();
  try { if (j.obj) { j.obj.position = vec3(P.x, P.y, P.z); j.obj.rotation = rot3(-j.c.tilt, P.yaw, Number(j.c.roll) || 0); } } catch { /* ไม่เป็นไร */ }
  if (oldScale !== b.cfg.scale && j.obj) {   // ขนาดเปลี่ยน: เสกบัวใหม่
    dropObject(b.canId);
    j.obj = worldObject(b.canId, j.c.model, { x: j.pose.x, y: j.pose.y, z: j.pose.z, yaw: j.pose.yaw, scale: j.c.scale, collision: false, streamRange: 15000 }, j.area);
  }
  clearTimeout(b.sprayT); b.sprayT = setTimeout(() => { const jj = cans.get(b.canId); if (jj) jj.respray(); }, 250);
}
function canOp(player, b, op, v) {
  const j = cans.get(b.canId);
  if (op === "target") { b.target = v === "water" ? "water" : "can"; return sendCan(player, b); }
  if (op === "fxPick") {
    const i = int(v, 0, Math.max(0, b.fxList.length - 1), 0);
    if (!b.fxList[i]) return;
    b.fxIdx = i; if (j) { j.water = b.fxList[i]; j.respray(); }
    return sendCan(player, b);
  }
  if (op === "fxPath") {   // วาง path เอง
    const pth = String(v || "").trim();
    if (!isFxPath(pth)) return toast(player, "path เอฟเฟกต์ต้องขึ้นต้นด้วย /Game/", false);
    if (!b.fxList.includes(pth)) b.fxList.unshift(pth);
    b.fxIdx = b.fxList.indexOf(pth); if (j) { j.water = pth; j.respray(); }
    return sendCan(player, b);
  }
  if (op === "set" && v && typeof v === "object") {
    const k = String(v.k || ""), c = b.cfg;
    if (k === "model" && String(v.val) === "-") { c.model = ""; if (j) { j.c = { ...j.c, model: "" }; dropObject(b.canId); j.obj = null; } }   // v2.6.3 ไม่ใช้บัว
    else if (k === "noWater") { c.noWater = !!v.val; if (j) { if (c.noWater) { if (j.fx) dropFx(j.fx); j.fx = ""; j.water = ""; } else { j.water = b.fxList[b.fxIdx] || autoWaterFx(); j.respray(); } } }
    else if (k === "per") c.per = num(v.val, 0, 5, c.per || 0);
    else if (k.startsWith("set:") && CAN_SET_KINDS.includes(k.slice(4))) c.sets = { ...(c.sets || {}), [k.slice(4)]: setRef(v.val, false) };
    else if (k === "oneSet") { const x = setRef(v.val, false), clip = x.startsWith("clip:"); c.sets = { ...Object.fromEntries(CAN_SET_KINDS.map((y) => [y, ""])), done: (c.sets || {}).done || "", anim: clip ? x : "", combo: clip ? "" : x }; }   // v3.23.0 ช่องเดียว
    else if (k === "model") { const m = String(v.val || "").trim() || CAN_MODEL; if (!isGamePath(m)) return toast(player, "path โมเดลต้องขึ้นต้นด้วย /Game/", false); c.model = m;
      if (j) { j.c = { ...j.c, model: m }; dropObject(b.canId); j.obj = worldObject(b.canId, m, { x: j.pose.x, y: j.pose.y, z: j.pose.z, yaw: j.pose.yaw, scale: c.scale, collision: false, streamRange: 15000 }, j.area); } }
    else if (k === "tilt") { c.tilt = int(v.val, -90, 90, c.tilt); if (j) j.c = { ...j.c, tilt: c.tilt }; }
    else if (k === "roll") { c.roll = int(v.val, -90, 90, c.roll || 0); if (j) j.c = { ...j.c, roll: c.roll }; }   // v2.7.8 เอียงข้าง
    else if (k === "sec") c.sec = num(v.val, 1, 30, c.sec);
    else if (k === "fxScale") { c.fxScale = Math.round(num(v.val, 0.05, 20, c.fxScale) * 100) / 100; if (j) { j.c = { ...j.c, fxScale: c.fxScale }; j.respray(); } }
    else if (k === "clip") c.clip = String(v.val || "") === "" ? "" : isGamePath(String(v.val)) ? String(v.val) : c.clip;
    else if (k === "clipSec") c.clipSec = num(v.val, 0.5, 15, c.clipSec);
    else if (k === "wTilt") { c.w = { ...(c.w || waterDefault(c.off)), tilt: int(v.val, -90, 90, 0) }; if (j) { j.c = { ...j.c, w: c.w }; j.respray(); } }
    else return;
    return sendCan(player, b);
  }
  if (op === "tryClip") { if (!b.cfg.clip) return toast(player, "ยังไม่ได้เลือกท่า", false); send(player, "pkfarm:clip", { clip: b.cfg.clip, seconds: b.cfg.clipSec }); return; }
  if (op === "tryRun") {   // ลองรดจริง (บัวเอียงลงแล้วกลับ ตามเวลาที่ตั้ง)
    const c = b.cfg, sets = c.sets || {}, n = Math.max(1, int(v, 1, 30, 1)), total = canTotal(c, n);
    if (c.model || !c.noWater) playCan(b.pot, { ...c, off: { ...c.off }, sec: total }, b.from, { water: c.noWater ? "" : b.fxList[b.fxIdx] || "" });
    const fx = plantFx(player, sets, b.pot, total * 1000 + 200);
    if (c.clip && !fx.anim) send(player, "pkfarm:clip", { clip: c.clip, seconds: Math.max(c.clipSec, total) });
    return;
  }
  if (op === "fxNext" || op === "fxPrev") {
    if (!b.fxList.length) return toast(player, "ไม่พบเอฟเฟกต์น้ำในเกม", false);
    b.fxIdx = (b.fxIdx + (op === "fxNext" ? 1 : -1) + b.fxList.length) % b.fxList.length;
    if (j) { j.water = b.fxList[b.fxIdx]; j.respray(); }
    return sendCan(player, b);
  }
  if (op === "reset") {
    if (b.target === "water") { b.cfg.w = waterDefault(b.cfg.off); b.cfg.fxScale = 1; if (j) { j.c = { ...j.c, w: b.cfg.w, fxScale: 1 }; j.respray(); } return sendCan(player, b); }
    b.cfg.off = { ...SETTINGS_DEFAULT.can.off }; canSet(player, b, { scale: 1 }); return sendCan(player, b);
  }
  if (op === "cancel") { toast(player, "ยกเลิก ตำแหน่งบัวไม่เปลี่ยน"); return finish(player); }
  if (op === "done") {
    if (!anyPerm(player, "farmSettings")) return finish(player);
    const c = b.cfg;
    const next = cleanSettings({ can: { off: c.off, scale: c.scale, fx: b.fxList[b.fxIdx] || "", model: c.model, tilt: c.tilt, roll: c.roll || 0, sec: c.sec, fxScale: c.fxScale, clip: c.clip, clipSec: c.clipSec, w: c.w, noWater: !!c.noWater, per: c.per || 0, sets: c.sets || {}, style: c.style, rain: c.rain } }, settings);
    if (b.tplId) {   // v2.6.9 บันทึกเป็นบัวเฉพาะแม่แบบ ค่ารวมไม่เปลี่ยน
      const tp = tplById(b.tplId); if (!tp) { toast(player, "ไม่พบแม่แบบแล้ว", false); return finish(player); }
      tp.can = next.can; save("templates"); pushAll();
      log("farmTemplate", player, null, { can: tp.name });
      toast(player, `บันทึกบัวเฉพาะแม่แบบ "${tp.name}" แล้ว`);
      return finish(player);
    }
    for (const k of Object.keys(settings)) delete settings[k];
    Object.assign(settings, next, { version: VERSION });
    save("settings");
    log("farmSettings", player, null, { can: settings.can });
    toast(player, "บันทึกค่าบัวรดน้ำแล้ว");
    try { admin().sendToAdminUI(player, "farm.canSaved", { can: settings.can }); } catch { /* ไม่เป็นไร */ }
    return finish(player);
  }
}
onClient("pkfarm:gizSet", (player, d) => {
  const b = builds.get(player.id); if (!b || !d) return;
  if (b.kind === "can") return canSet(player, b, d.pose || {});
  if (b.kind === "rain") return rainSet(player, b, d.pose || {});
  if (b.kind === "bin") return binGizSet(player, b, d.pose || {});   // v3.20.0
  if (!can(player, "farmPoints")) return stopBuild(player);
  const pt = pointById(b.pointId); if (!pt) return stopBuild(player);
  const ps = d.pose || {};
  if (b.kind === "giz") {
    const cur = gizPose(pt, b), pick = (k) => (ps[k] === undefined ? cur[k] : ps[k]);
    movePot(pt, slotPos({ ...b.start, areaId: pt.areaId }, { u: num(pick("u"), -5000, 5000, 0), r: num(pick("r"), -5000, 5000, 0), f: num(pick("f"), -5000, 5000, 0), rot: num(pick("rot"), -360, 360, 0) }));
  } else if (b.kind === "setup" && b.step === 3 && b.typeId) {
    const cur = cleanAdj(adjOf(pt, b.typeId) || {}), pick = (k) => (ps[k] === undefined ? cur[k] : ps[k]);
    const a = cleanAdj({ u: pick("u"), r: pick("r"), f: pick("f"), rot: pick("rot"), scale: pick("scale") });
    pt.adj = pt.adj || {};
    if (adjEmpty(a)) delete pt.adj[b.typeId]; else pt.adj[b.typeId] = a;
    const t = typeById(b.typeId);
    for (const pl of plantsAt(pt)) if (t && pl.point.size === t.size && pl.type === t.id) { placeOnPoint(pl); showPlant(pl); }
    syncGhosts(player, b, ghostsFor(b, pt));
  } else return;
  clearTimeout(gizSaveTimer); gizSaveTimer = setTimeout(() => { save("points"); save("plants"); }, 800);
});
// ---- v2.6.4 🎬 ตั้งค่าแอนิเมชั่นตอนเก็บในเกม ----
// target "" = ค่ากลาง (ทุกพืช) · id พืช = เฉพาะพืชนั้น ("" ในช่อง = ตามค่ากลาง, "-" = ไม่ใช้)
function hvaSets(b, tid) {
  if (b.draft[tid]) return b.draft[tid];
  if (!tid) return { ...(settings.harvest.sets || {}) };
  const t = typeById(tid); return { ...((t && t.fxSets) || {}) };
}
function hvaPlant(b) {   // ต้นตัวอย่างโตเต็มที่ = พืชที่เลือก (ค่ากลาง = พืชแรกที่มีโมเดล)
  dropObject(b.key + "-plant");
  const t = (b.target && typeById(b.target)) || b.types[0]; if (!t) return;
  const sp = b.spot, sc = stageScale(t, t.stages.length - 1), pz = sp.z + soilU({ slots: defaultSlots() });
  worldObject(b.key + "-plant", stageModel(t, t.stages.length - 1), { x: sp.x, y: sp.y, z: pz, yaw: sp.yaw, scale: sc, collision: false, streamRange: 15000 }, sp.areaId);
}
function sendHva(player, b) {
  const all = [...((fxLists() || {}).combo || []), ...libClips()], cur = hvaSets(b, b.target);   // v3.23.0 รายการเดียว: ชุดทั้งหมด + ท่าเดี่ยวจากคลัง
  const find = (k, id) => { const x = all.find((y) => y.id === id); if (x) return x; try { const s = effects().get(k, id); return s ? all.find((y) => y.id === s.id) : null; } catch { return null; } };
  const eff = b.target ? hvSets({ fxSets: cur }) : cur;   // เฉพาะพืช: ช่องที่ "ตามค่ากลาง" ใช้ค่ากลาง
  send(player, "pkfarm:hva", { on: true, target: b.target, types: b.types.map((t) => ({ id: t.id, name: t.name })), sets: cur, eff,
    list: all, hold: settings.harvest.mode === "tap" ? 0 : settings.harvest.holdSec, dirty: Object.keys(b.draft),
    tl: FX_HV_KINDS.filter((k) => eff[k]).map((k) => { const x = find(k, eff[k]); return { k, id: eff[k], name: x ? x.name : "", sec: x ? x.len || 0 : 0 }; }) });
  tellAdmin(player, b);
}
onClient("pkfarm:hvaOp", (player, d) => {
  const b = builds.get(player.id); if (!b || b.kind !== "hva" || !d) return;
  const op = String(d.op || "");
  if (op === "target") { const t = String(d.v || ""); b.target = t && typeById(t) ? t : ""; hvaPlant(b); return sendHva(player, b); }
  if (op === "set") {
    const v = setRef(d.v, !!b.target), clip = v.startsWith("clip:"), kinds = b.target ? FX_TYPE_KINDS : FX_HV_KINDS;   // v3.23.0 ช่องเดียว: เลือกใหม่ = แทนของเดิมทั้งหมด
    b.draft[b.target] = Object.fromEntries(kinds.map((k) => [k, v === "-" ? (k === "st" ? "" : "-") : k === (clip ? "anim" : "combo") ? v : ""]));
    return sendHva(player, b);
  }
  if (op === "try") {   // เล่นครบเหมือนตอนเก็บจริง (ของไม่เข้ากระเป๋า ต้นไม่หาย)
    const cur = hvaSets(b, b.target), refs = b.target ? hvSets({ fxSets: cur }) : cur, at = { x: b.spot.x, y: b.spot.y, z: b.spot.z, areaId: b.spot.areaId };
    try { effects().stop(player); } catch { /* ไม่เป็นไร */ }
    let len = 0; try { len = fxPlay(player, refs, { at }, (settings.harvest.holdSec || 3) + 0.5) || 0; } catch (e) { console.error(`[${RES}] effects play:`, e && e.message); }
    const t = (b.target && typeById(b.target)) || null;
    if (!refsHasAnim(refs) && t && t.harvestClip) send(player, "pkfarm:clip", { clip: t.harvestClip, seconds: (settings.harvest.holdSec || 3) + 0.5 });
    const sts = [b.target ? cur.st : "", comboSt(refs.combo)].filter(Boolean);
    if (sts.length) setTimeout(() => { for (const id of sts) { try { effects().status(player, id); } catch { /* ไม่เป็นไร */ } } }, Math.max(len, settings.harvest.holdSec || 3) * 1000 + 300);
    return;
  }
  if (op === "cancel") { toast(player, "ยกเลิก ชุดตอนเก็บไม่เปลี่ยน"); return finish(player); }
  if (op === "save") {
    if (!anyPerm(player, "farmSettings")) return finish(player);
    let n = 0;
    for (const [tid, sets] of Object.entries(b.draft)) {
      if (!tid) { settings.harvest.sets = Object.fromEntries(FX_HV_KINDS.map((k) => [k, setRef(sets[k], false)])); save("settings"); n++; continue; }
      const t = typeById(tid); if (!t) continue;
      t.fxSets = Object.fromEntries(FX_TYPE_KINDS.map((k) => [k, setRef(sets[k], k !== "st")])); n++;
    }
    if (Object.keys(b.draft).some(Boolean)) save("types");
    pushAll();
    log("farmSettings", player, null, { harvestSets: b.draft });
    toast(player, n ? "บันทึกชุดตอนเก็บแล้ว" : "ไม่มีอะไรเปลี่ยน");
    try { admin().sendToAdminUI(player, "farm.hvaSaved", { sets: settings.harvest.sets }); } catch { /* ไม่เป็นไร */ }
    return finish(player);
  }
});
// ---- v2.6.3 📐 ตำแหน่งการ์ดแจ้งเตือนบนจอ ----
function sendGotPos(player, b) {
  let cat = {}; try { for (const it of bag().items() || []) cat[it.id] = it; } catch { cat = {}; }
  const t = typesData.list.find((x) => x.enabled && (x.yields || []).length) || typesData.list.find((x) => (x.yields || []).length);
  const sample = [];
  if (t) {
    const y = t.yields[0], lb = (id) => { try { return bag().itemLabel(id); } catch { return id; } };
    sample.push({ label: lb(y.itemId), qty: Math.max(1, Number(y.max || y.qty || y.min) || 3), img: (cat[y.itemId] && cat[y.itemId].image) || t.yieldImage || "" });
    if (t.seed) sample.push({ label: lb(t.seed), qty: 1, img: (cat[t.seed] && cat[t.seed].image) || t.seedImage || "", note: "เมล็ดคืน" });
  }
  const nm = t ? t.name : "แมนเดรก";
  send(player, "pkfarm:gotpos", { on: true, got: b.got, steal: b.steal, sample, stealMsg: stealText(b.stealTpl, `${nm} 2 ต้น`, "เรือนกระจก 3", " Ron ") });
  tellAdmin(player, b);
}
onClient("pkfarm:gotposSave", (player, d) => {
  const b = builds.get(player.id); if (!b || b.kind !== "got") return;
  if (!anyPerm(player, "farmSettings")) return finish(player);
  const g = gotPos((d && d.got) || b.got), st = stealPos((d && d.steal) || b.steal);
  Object.assign(settings.harvest.got, g); Object.assign(settings.harvest.steal, st);
  save("settings"); pushAll();
  log("farmSettings", player, null, { got: settings.harvest.got, steal: settings.harvest.steal });
  toast(player, "บันทึกตำแหน่งการ์ดแจ้งเตือนแล้ว");
  try { admin().sendToAdminUI(player, "farm.gotSaved", { got: settings.harvest.got, steal: settings.harvest.steal }); } catch { /* ไม่เป็นไร */ }
  finish(player);
});
onClient("pkfarm:gotposCancel", (player) => {
  const b = builds.get(player.id); if (!b || b.kind !== "got") return;
  toast(player, "ยกเลิก ตำแหน่งไม่เปลี่ยน"); finish(player);
});
// ---- v2.3.1 ปรับปุ่มเก็บเกี่ยว / ป้ายสถานะในเกม ----
const HP_LIM = { harvestZ: [-100, 300, 5], harvestScale: [0.5, 3, 0.1], labelZ: [0, 300, 5], labelScale: [0.5, 3, 0.1], plantZ: [-100, 300, 5], plantScale: [0.5, 3, 0.1] };
function sendHp(player, b) {
  const P = b.plant;
  send(player, "pkfarm:hpPreview", { on: true, x: P.x, y: P.y, z: P.z, h: P.h, type: P.type, name: P.name, cfg: b.cfg });
  send(player, "pkfarm:giz", { on: true, mode: "hp", base: { x: P.x, y: P.y, z: P.z, yaw: 0 }, anchor: { u: 0, r: 0, f: 0 }, pose: {}, title: "🏷️ ปรับป้ายและปุ่ม F", hp: b.cfg });
  tellAdmin(player, b);
}
function hpOp(player, b, op, v) {
  if (op === "step" && v && HP_LIM[v.k]) {
    const [lo, hi, st] = HP_LIM[v.k], n = Number(v.d) || 0;
    b.cfg[v.k] = Math.round(Math.min(hi, Math.max(lo, (Number(b.cfg[v.k]) || 0) + Math.sign(n) * st)) * 100) / 100;
    return sendHp(player, b);
  }
  if (op === "set" && v && HP_LIM[v.k]) {   // v2.6.5 ลากขึ้นลงบนจอ = ตั้งค่าตรงๆ
    const [lo, hi] = HP_LIM[v.k];
    b.cfg[v.k] = Math.round(Math.min(hi, Math.max(lo, Number(v.val) || 0)) * 100) / 100;
    return sendHp(player, b);
  }
  if (op === "view") { b.cfg.view = v === "plant" ? "plant" : "harvest"; return sendHp(player, b); }
  if (op === "reset") { b.cfg = { ...b.start, view: b.cfg.view }; return sendHp(player, b); }
  if (op === "cancel") { toast(player, "ยกเลิก ค่าไม่เปลี่ยน"); return finish(player); }
  if (op === "done") {
    if (!anyPerm(player, "farmSettings")) return finish(player);
    const c = b.cfg;
    const next = cleanSettings({ prompt: { ...settings.prompt, harvestZ: c.harvestZ, harvestScale: c.harvestScale, plantZ: c.plantZ, scale: c.plantScale }, label: { ...settings.label, zCm: c.labelZ, scale: c.labelScale } }, settings);
    for (const k of Object.keys(settings)) delete settings[k];
    Object.assign(settings, next, { version: VERSION });
    save("settings"); pushAll();
    log("farmSettings", player, null, { prompt: settings.prompt, label: settings.label });
    toast(player, "บันทึกปุ่มเก็บเกี่ยวและป้ายสถานะแล้ว");
    try { admin().sendToAdminUI(player, "farm.hpSaved", { prompt: settings.prompt, label: settings.label }); } catch { /* ไม่เป็นไร */ }
    return finish(player);
  }
}
onClient("pkfarm:gizOp", (player, d) => {
  const b = builds.get(player.id); if (!b || !d) return;
  if (b.kind === "can") return canOp(player, b, String(d.op || ""), d.v);
  if (b.kind === "rain") return rainOp(player, b, String(d.op || ""), d.v);
  if (b.kind === "bin") return binGizOp(player, b, String(d.op || ""), d.v);   // v3.20.0
  if (b.kind === "hp") return hpOp(player, b, String(d.op || ""), d.v);
  if (b.kind === "setup") return setupOp(player, b, String(d.op || ""), d.v);
  const pt = pointById(b.pointId); if (!pt) return stopBuild(player);
  const op = String(d.op || "");
  if (op === "reset") { movePot(pt, b.start); sendGiz(player, b); return; }
  if (op === "plants") { b.showPlants = !!d.v; samplePlants(player, b, b.showPlants, basePose(pt), pt.slots); return; }
  if (b.back && (op === "cancel" || op === "done")) {   // ✏️ แก้จุดปลูก: กลับไปหน้าช่องปลูก
    if (op === "cancel") movePot(pt, b.start);
    save("points"); toast(player, op === "cancel" ? "ยกเลิกการย้าย" : "ย้ายแล้ว · กลับไปตั้งช่องปลูกต่อ");
    const back = b.back; back.ghosts = new Map();
    b.back = null;   // v3.2.0 ปลดก่อน ไม่งั้นตอนปิดขั้นลากปรับจะลบกระถางชั่วคราวของขั้นถัดไปทิ้ง
    startBuild(player, back); return;
  }
  if (op === "cancel") {
    if (b.placedGround) { deletePoint(pt, null); save("points"); pushAll(); toast(player, "ยกเลิก ไม่วางแปลงนี้"); return b.multi ? startMulti(player, b.multi) : finish(player); }
    if (b.placed) { try { props().remove(b.placed); } catch { /* ไม่เป็นไร */ } deletePoint(pt, null); toast(player, "ยกเลิก ไม่วางกระถางนี้"); return b.multi ? startMulti(player, b.multi) : finish(player); }
    movePot(pt, b.start); toast(player, "ยกเลิก กลับไปที่เดิมแล้ว");
  } else if (op === "done") {
    save("points"); pushAll();
    if (b.multi) { b.multi.n++; toast(player, `วาง ${pt.name} แล้ว (${b.multi.n} จุด) · เล็งจุดต่อไปได้เลย`); return startMulti(player, b.multi); }   // v3.3.0 กลับไปเล็งต่อ
    toast(player, b.placed || b.placedGround ? `วาง ${pt.name} แล้ว · ขึ้นใน 🪴 จุดปลูกแล้ว` : `บันทึก ${pt.name} แล้ว`);
  }
  else return;
  finish(player);
});

// ---- ปุ่ม/คีย์ในโหมดกำหนดจุดปลูก ----
function setupOp(player, b, op, v) {
  if (!can(player, "farmPoints")) return stopBuild(player);
  const pt = b.pointId ? pointById(b.pointId) : null;
  if (op === "done") {
    const o = v && typeof v === "object" ? v : {};
    if (b.tplEdit || b.tplNew) return finishTplEdit(player, b, !!o.apply, String(o.name || "").trim().slice(0, 40));
    if (pt) {
      save("points");
      let msg = `บันทึก ${pt.name} แล้ว`;
      const old = pt.tpl ? tplById(pt.tpl) : null;
      if (o.tpl === "new" || (o.tpl === "update" && old)) {
        const r = extActions.templateSave(player, { id: pt.id, name: o.tpl === "new" ? String(o.name || pt.name) : old.name, tplId: o.tpl === "update" ? old.id : "" });
        if (typeof r === "string") msg += ` · ${r}`; else if (r && r.error) toast(player, r.error, false);
      }
      toast(player, msg);
    }
    return finish(player);
  }
  if (op === "cancel") {
    if (pt && b.undo) {
      pt.slots = cleanSlots(b.undo.slots); pt.adj = cleanAdjMap(b.undo.adj);
      for (const pl of plantsAt(pt)) if (!pt.slots[pl.point.size][pl.point.slot]) removePlant(pl, "slot removed");
    }
    for (const id of b.created || []) { const c = pointById(id); if (c && !plantsAt(c).length) deletePoint(c, null); }
    save("points"); pushAll();
    toast(player, b.onPoint ? "ยกเลิก แม่แบบและกระถางกลับค่าเดิมแล้ว" : b.tplEdit || b.tplNew ? "ยกเลิก แม่แบบไม่เปลี่ยน · เอากระถางที่วางออกแล้ว" : "ยกเลิก กลับค่าเดิมแล้ว");
    return finish(player);
  }
  if (op === "pickNear") {
    if (b.step !== 1) return;
    if (!props()) return toast(player, "ต้องเปิด Portkey_Props ก่อน", false);
    const pr = b.near ? props().get(b.near) : null;
    if (!pr) return toast(player, "ไม่มีกระถางใกล้ตัว เดินเข้าไปใกล้อีกนิด", false);
    return setupPick(player, b, pr);
  }
  if (op === "step") {
    const n = int(v, 1, 3, 1);
    if (n === 1 && (b.tplEdit || b.tplNew)) return toast(player, "กำลังแก้แม่แบบ เปลี่ยนกระถางไม่ได้", false);
    if (n > 1 && !pt) return toast(player, "เลือกกระถางก่อน", false);
    if (n === 1) { b.step = 1; b.near = ""; clearInterval(b.nearTimer); b.nearTimer = setInterval(() => nearTick(player, b), 400); nearTick(player, b); }
    else { clearInterval(b.nearTimer); b.nearTimer = null; b.step = n; }
    if (n === 3) { const ts = setupTypes(pt); if (!ts.some((t) => t.id === b.typeId)) b.typeId = ts[0] ? ts[0].id : ""; if (!ts.length) toast(player, "ยังไม่มีพืชที่เปิดให้ปลูกที่มีช่องในกระถางนี้", false); }
    b.sel = -1;
    return sendSetup(player, b);
  }
  if (!pt) return;
  if (op === "ghost" && b.step === 3) { b.noGhost = !b.noGhost; toast(player, b.noGhost ? "ซ่อนต้นตัวอย่างแล้ว · กด H อีกครั้งเพื่อดู" : "แสดงต้นตัวอย่าง"); return sendSetup(player, b); }
  if (op === "type" && b.step === 3) { const t = typeById(String(v || "")); if (t) b.typeId = t.id; return sendSetup(player, b); }
  if (op === "scaleReset" && b.step === 3 && b.typeId) {
    const a = cleanAdj(adjOf(pt, b.typeId) || {}); a.scale = 1;
    pt.adj = pt.adj || {};
    if (adjEmpty(a)) delete pt.adj[b.typeId]; else pt.adj[b.typeId] = a;
    for (const pl of plantsAt(pt)) if (pl.type === b.typeId) { placeOnPoint(pl); showPlant(pl); }
    save("points"); toast(player, "กลับเป็นขนาดเดิม (×1)"); return sendSetup(player, b);
  }
  if (op === "reset" && b.step === 3) {
    if (pt.adj && b.typeId) delete pt.adj[b.typeId];
    for (const pl of plantsAt(pt)) if (pl.type === b.typeId) { placeOnPoint(pl); showPlant(pl); }
    save("points"); return sendSetup(player, b);
  }
  if (op === "move") {   // 🚚 ย้าย/หมุนกระถางหรือแปลง แล้วกลับมาที่ขั้นเดิม
    const bp = basePose(pt); if (!bp) return toast(player, "ไม่พบพร็อพของจุดนี้", false);
    clearInterval(b.nearTimer); b.nearTimer = null;
    const back = { ...b }; delete back.ghosts; dropGhosts(b); b.temp = null;
    const keep = builds.get(player.id); if (keep === b) builds.delete(player.id);
    send(player, "pkfarm:setup", { on: false });
    startBuild(player, { kind: "giz", mode: "pot", pointId: pt.id, start: { x: bp.x, y: bp.y, z: bp.z, yaw: bp.yaw || 0 }, back });
    return;
  }
  if (b.step !== 2) return;
  const list = pt.slots[b.size] = pt.slots[b.size] || [];
  if (op === "sizeOn") {   // v2.3.1 เปิด/ปิดขนาดต้นในกระถางนี้ (ปิด = ไม่มีช่อง = ผู้เล่นปลูกขนาดนี้ไม่ได้)
    if (!SIZES.includes(v)) return;
    if (slotsLocked(player, pt)) return;
    const on = !(pt.slots[v] || []).length;
    pt.slots[v] = on ? arrange(Math.min(MAXN[v], (defaultSlots()[v] || []).length || 1), v, soilU(pt)) : [];
    if (on) b.size = v; b.sel = -1; b.one = false;
    slotsChanged(pt); toast(player, on ? `เปิด${SIZE_TH[v]}แล้ว` : `ปิด${SIZE_TH[v]}แล้ว · ผู้เล่นปลูก${SIZE_TH[v]}ในกระถางนี้ไม่ได้`);
    return sendSetup(player, b);
  }
  if (op === "size") { if (SIZES.includes(v)) { b.size = v; b.sel = -1; b.one = false; } return sendSetup(player, b); }
  if (op === "count") {
    if (slotsLocked(player, pt)) return;
    const n = int(v, 1, MAXN[b.size], 1);
    pt.slots[b.size] = arrange(n, b.size, soilU(pt)); b.sel = -1; b.one = false;
    slotsChanged(pt); toast(player, `จัด${SIZE_TH[b.size]} ${n} ช่องให้แล้ว · ลากย้ายได้ด้วยการคลิกวง`);
    return sendSetup(player, b);
  }
  if (op === "spread") {
    if (b.one || !list.length) return;
    if (slotsLocked(player, pt)) return;
    const k = Number(v) < 0 ? 1 / 1.12 : 1.12;
    const c = list.reduce((a, q) => ({ r: a.r + q.r / list.length, f: a.f + q.f / list.length }), { r: 0, f: 0 });
    const far = Math.max(...list.map((q) => Math.hypot(q.r - c.r, q.f - c.f)));
    if (k < 1 && far < 4) return toast(player, "หุบจนชิดกันแล้ว", false);
    if (k > 1 && far > 400) return toast(player, "กางได้ไม่เกิน 4 ม.", false);
    pt.slots[b.size] = list.map((q) => ({ ...q, r: Math.round(c.r + (q.r - c.r) * k), f: Math.round(c.f + (q.f - c.f) * k) }));
    slotsChanged(pt);
    return sendSetup(player, b);
  }
  if (op === "one") {
    if (slotsLocked(player, pt)) return;
    b.one = !b.one; b.sel = -1;
    if (b.one) { pt.slots[b.size] = []; slotsChanged(pt); toast(player, `วางทีละต้น: คลิกบนดินทีละจุด (สูงสุด ${MAXN[b.size]})`); }
    return sendSetup(player, b);
  }
  if (op === "del") {
    if (b.sel < 0 || !list[b.sel]) return toast(player, "คลิกวงเพื่อเลือกช่องก่อน", false);
    if (slotsLocked(player, pt)) return;
    list.splice(b.sel, 1); b.sel = -1;
    slotsChanged(pt); toast(player, `ลบช่องแล้ว เหลือ ${list.length} ช่อง`);
    return sendSetup(player, b);
  }
}
onClient("pkfarm:setupOp", (player, d) => { const b = builds.get(player.id); if (b && b.kind === "setup" && d) setupOp(player, b, String(d.op || ""), d.v); });

// ---- คลิกในฉาก (ยิงเส้นจากกล้อง) ----
onClient("pkfarm:aimHit", (player, d) => {
  const b = builds.get(player.id); if (!b || b.kind !== "setup" || !d) return;
  if (!can(player, "farmPoints")) return stopBuild(player);
  const hit = { x: Number(d.x), y: Number(d.y), z: Number(d.z) };
  if (![hit.x, hit.y, hit.z].every(Number.isFinite)) return toast(player, "คลิกไม่โดนอะไร ลองคลิกที่พื้นหรือกระถาง", false);
  const at = posOf(player);
  if (b.step === 1) {
    if (!props()) return toast(player, "ต้องเปิด Portkey_Props ก่อน", false);
    const pr = propNear(hit, at && at.areaId, 250);
    if (!pr) return toast(player, "ไม่เจอพร็อพตรงที่คลิก", false);
    return setupPick(player, b, pr);
  }
  if (b.step !== 2) return;
  const pt = pointById(b.pointId); if (!pt) return stopBuild(player);
  const base = basePose(pt); if (!base) return stopBuild(player);
  if (Math.hypot(hit.x - base.x, hit.y - base.y) > 1200) return toast(player, "ไกลจากกระถางเกินไป (เกิน 12 ม.)", false);
  const y = ((base.yaw || 0) * Math.PI) / 180, dx = hit.x - base.x, dy = hit.y - base.y;
  const local = { f: Math.round(dx * Math.cos(y) + dy * Math.sin(y)), r: Math.round(-dx * Math.sin(y) + dy * Math.cos(y)), u: Math.round(hit.z - base.z) };
  const list = pt.slots[b.size] = pt.slots[b.size] || [];
  // คลิกโดนวง = เลือก / ยกเลิกเลือก
  const near = list.map((s, i) => ({ i, d: Math.hypot(s.r - local.r, s.f - local.f) })).filter((x) => x.d <= RING_R[b.size] + 4).sort((a, c) => a.d - c.d)[0];
  if (near) { b.sel = b.sel === near.i ? -1 : near.i; if (b.sel >= 0) toast(player, `เลือกช่อง ${near.i + 1} · คลิกดินที่ใหม่เพื่อย้าย · Delete = ลบ`); return sendSetup(player, b); }
  if (slotsLocked(player, pt)) return;
  if (b.sel >= 0 && list[b.sel]) {
    Object.assign(list[b.sel], cleanSlot({ ...list[b.sel], ...local }));
    toast(player, `ย้ายช่อง ${b.sel + 1} แล้ว`); b.sel = -1;
  } else {
    if (list.length >= MAXN[b.size]) return toast(player, `${SIZE_TH[b.size]}ครบ ${MAXN[b.size]} ช่องแล้ว · คลิกวงเพื่อเลือกแล้วย้าย`, false);
    list.push(cleanSlot({ ...local, rot: 0 }));
    toast(player, `เพิ่มช่อง${SIZE_TH[b.size]}ที่ ${list.length}`);
  }
  slotsChanged(pt);
  sendSetup(player, b);
});

Events.on("playerDisconnect", (player) => {
  { const m = minis.get(player.id); if (m) clearTimeout(m.timer); minis.delete(player.id); uiQueue.delete(player.id); }
  const b = builds.get(player.id); if (b) { clearInterval(b.timer); clearInterval(b.nearTimer); dropGhosts(b); builds.delete(player.id); }
  clearPreview(player); stopFxPreview(player);
});

function registerWithAdmin() {
  const api = admin();
  if (!api) { console.error(`[${RES}] ${HOST} v1.9.1+ not found: admin page off (planting / harvest still work)`); return false; }
  api.registerPerms(FARM_PERMS);
  api.registerExtension({
    id: "farm", resource: RES, script: `/${RES}/ui/admin-ext.js?v=${VERSION}`, styles: [`/${RES}/ui/admin-ext.css?v=${VERSION}`],   // v2.3.5 ?v= กันเกมใช้ไฟล์หน้าจอเก่าที่จำไว้
    state: extState,
    act(player, type, data) { const fn = extActions[type]; return fn ? fn(player, data || {}) : null; },
  });
  return true;
}

// ---------------------------------------------------------------------
// ย้ายข้อมูลจากเวอร์ชันเก่า (ทำครั้งเดียวตอนเปิด)
// ---------------------------------------------------------------------
function migrate() {
  let n = 0;
  // ตั้งค่า: v1.4.x มีระบบดูแล 2 แบบ → เหลือแบบเดียว (ท่าร่ายคาถาเดิมใช้เป็นท่าปลูก · เวลากดค้างเก็บเดิมใช้ต่อ)
  const old = clone(settings);
  const from = { };
  if (old.spell && isGamePath(old.spell.clip)) from.can = { clip: old.spell.clip };
  else if (isGamePath(old.plantClip)) from.can = { clip: old.plantClip };
  if (old.harvestHoldSec !== undefined && !old.harvest) from.harvestHoldSec = old.harvestHoldSec;
  const next = cleanSettings(from, Object.keys(old).length ? old : null);
  if (Object.keys(old).length && old.version !== VERSION) n++;
  if (!old.mgV) { next.frame = "magic"; next.mgV = 1; }   // v3.10.0 ป้ายทุกต้นเปลี่ยนเป็นแบบถังหมักครั้งเดียว (ยังเลือกกลับได้ในตั้งค่า)
  for (const k of Object.keys(settings)) delete settings[k];
  Object.assign(settings, next, { version: VERSION });
  save("settings");
  // ชนิดพืชแบบเก่า (5 ขั้น เวลาเป็นนาที)
  typesData.list = typesData.list.map((t) => {
    if (t.stages && t.stages.some((s) => s && s.minutes !== undefined)) {
      n++;
      const stages = t.stages.map((s, i) => ({ model: s.model || "", scale: s.scale || 1, sec: i < t.stages.length - 1 ? Math.round((Number(s.minutes) || 0) * 60) : 0 }));
      let label = { frame: "", image: "" };
      if (t.label && t.label.style) label = { frame: t.label.style === "image" ? "image" : "gold", image: t.label.image || "" };
      return cleanType({ name: t.name, enabled: true, size: t.size || "m", seed: t.seed, stages, yields: t.yields || [], seedReturnPct: t.seedReturnPct, maxPerPlayer: t.maxPerPlayer, harvestClip: t.harvestClip, label }, { id: t.id, gameKey: "" });
    }
    const c = cleanType(t, t); c.id = t.id; c.gameKey = t.gameKey || ""; { const gs = gameSize(c); if (gs) c.size = gs; } return c;
  });
  // กระถางเก่า (ก่อน v1.3.0) → จุดปลูก (มีโมเดลของตัวเอง)
  const oldPots = readJson(path.join(DATA_DIR, "pots.json"), null);
  if (oldPots && Array.isArray(oldPots.list) && oldPots.list.length && !pointsData.migratedPots) {
    for (const pot of oldPots.list) {
      if (pointById(pot.id)) continue;
      const nSlots = Math.max(1, pot.slots || 1), cols = Math.ceil(Math.sqrt(nSlots)), rows = Math.ceil(nSlots / cols), gap = pot.gapCm || 40;
      const grid = [];
      for (let i = 0; i < nSlots; i++) grid.push({ r: ((i % cols) - (cols - 1) / 2) * gap, f: (Math.floor(i / cols) - (rows - 1) / 2) * gap, u: pot.soilCm ?? 20 });
      pointsData.list.push({ id: pot.id, name: String(pot.name || "กระถาง").slice(0, 30), propId: "", model: pot.point ? "" : pot.model || "", scale: pot.scale || 1, x: pot.x, y: pot.y, z: pot.z, yaw: pot.yaw || 0, areaId: pot.areaId || "Overland",
        slots: { s: grid.map(cleanSlot), m: grid.map(cleanSlot), l: grid.map(cleanSlot) } });
      n++;
    }
    pointsData.migratedPots = true;
  }
  for (const pt of pointsData.list) pt.adj = cleanAdjMap(pt.adj);
  save("points");
  // v1.4.x "จำค่าตามทรงพร็อพ" → แม่แบบที่ตั้งชื่อได้
  if (!Array.isArray(tplData.list)) tplData.list = [];
  if (tplData.byModel && typeof tplData.byModel === "object") {
    for (const [m, slots] of Object.entries(tplData.byModel)) {
      if (!isGamePath(m) || tplData.list.some((x) => x.model === m)) continue;
      tplData.list.push(cleanTpl({ name: shortPath(m).replace(/^SM_/, ""), model: m, scale: 1, slots, adj: (tplData.adjByModel || {})[m] || {} }));
      n++;
    }
    delete tplData.byModel; delete tplData.adjByModel;
  }
  tplData.list = tplData.list.map((x) => cleanTpl(x, x));
  save("templates");
  // ต้นไม้: ระบบดูแลเดิม → นับเวลาอย่างเดียว (เวลาที่โตไปแล้วยังอยู่ · ต้นที่ตาย/หยุดโต กลับมาโตต่อ)
  const now = Date.now();
  for (const p of plantsData.list) {
    if (p.done === undefined && p.runFrom === undefined && p.grown === undefined && p.dead === undefined) continue;
    const t = typeById(p.type);
    if (p.pot && !p.point) { const pt = pointById(p.pot.id); if (pt) p.point = { id: pt.id, size: t ? t.size : "m", slot: p.pot.slot }; }
    if (!p.ripe) {
      const grown = (Number(p.grown) || 0) + (p.runFrom != null && !p.dead ? Math.max(0, now - p.runFrom) : 0);
      p.stageAt = now - grown;
    }
    if (t && p.stage >= growStages(t) && !p.ripe) { p.stage = growStages(t); p.ripe = true; p.ripeAt = now; }
    if (p.fert === undefined || typeof p.fert !== "object") p.fert = null;
    for (const k of ["runFrom", "grown", "done", "late", "prog", "dead", "deadAt", "careOkAt", "water", "pot", "easy"]) delete p[k];
    n++;
  }
  // v3.0.0 เจ้าของต้นไม้: บัญชี → ตัวละคร (บัญชี|ชื่อตัวละคร) ใช้ชื่อตัวละครที่จำไว้ตอนปลูก
  for (const p of plantsData.list) { const k = ownerToChar(p.owner, p.ownerName); if (k !== p.owner) { p.owner = k; n++; } }
  // แหล่งน้ำไม่ใช้แล้ว (ไฟล์ areas.json ยังอยู่ ไม่ลบ)
  save("types"); save("plants");
  // v3.18.0 แบบรดน้ำเหลือที่เดียวในหน้าแม่แบบ: แม่แบบที่ยังใช้ค่ารวม ได้สำเนาค่ารวมไปเป็นของตัวเองครั้งเดียว (ค่าเดิมไม่หาย)
  if (!settings.canTplV) {
    let c = 0;
    for (const t of tplData.list) if (!t.can) { t.can = clone(settings.can); c++; }
    settings.canTplV = 1; save("settings");
    if (c) { save("templates"); n++; }
  }
  return n;
}

// ---------------------------------------------------------------------
// นาฬิกา: ทุก 5 วินาที เดินเวลา + เช็กว่าพร็อพย้าย/ถูกลบไหม
// ---------------------------------------------------------------------
let lastPropsReady = false;
let refreshN = 0;
const missProp = new Map();   // pointId -> จำนวนรอบที่หาพร็อพไม่เจอ
function tick() {
  const now = Date.now();
  try { migrateDiff(); askDiff(); } catch { /* ไม่เป็นไร */ }   // v3.29.0 รอ Portkey_Effects พร้อม
  let dirty = false;
  // v2.6.7 ระบบพร็อพยังไม่พร้อม (เพิ่งเปิดเซิร์ฟ / รายการว่าง) = ข้ามรอบนี้ ไม่ลบจุดปลูก
  let propsReady = false; try { propsReady = !!props() && (props().list() || []).length > 0; } catch { propsReady = false; }
  // v2.6.10 ระบบพร็อพเพิ่งพร้อมหลังฟาร์ม (เปิดเซิร์ฟใหม่): ส่งข้อมูลกระถางให้ทุกคนใหม่ ปุ่ม F จะขึ้นเอง
  if (propsReady !== lastPropsReady) { lastPropsReady = propsReady; if (propsReady) { for (const p of plantsData.list) if (p.point && placeOnPoint(p)) showPlant(p); pushAll(); } }
  for (const pt of [...pointsData.list]) {
    if (!pt.propId || !propsReady) continue;
    let pr = null; try { pr = props().get(pt.propId); } catch { pr = null; }
    // ต้องหายติดกัน 3 รอบ (~15 วิ) ถึงจะถือว่าพร็อพถูกลบจริง
    if (!pr) { missProp.set(pt.id, (missProp.get(pt.id) || 0) + 1); if (missProp.get(pt.id) >= 3) { missProp.delete(pt.id); deletePoint(pt, "prop deleted"); dirty = true; } continue; }
    missProp.delete(pt.id);
    if (pr.x !== pt.x || pr.y !== pt.y || pr.z !== pt.z || (pr.yaw || 0) !== pt.yaw || (pr.areaId || "Overland") !== pt.areaId) {
      Object.assign(pt, { x: pr.x, y: pr.y, z: pr.z, yaw: pr.yaw || 0, areaId: pr.areaId || "Overland" });
      save("points"); syncPlantsOf(pt); dirty = true;
    }
  }
  for (const p of [...plantsData.list]) {
    const r = advance(p, now);
    const fab = (p.fert && p.fert.ab) || {}, at = { x: p.x, y: p.y, z: p.z + 20, areaId: p.areaId };
    if (r.gone) { removePlant(p, "timeout"); dirty = true; continue; }
    { const w = waterOf(typeById(p.type));   // v3.11.0 ไม่รดน้ำทัน = ต้นตาย (เจ้าของออกเกม = รดไม่ได้)
      if (w && !p.wDue) { p.wDue = now + w.every * 60000; dirty = true; }
      if (w && p.wDue && now > p.wDue + w.win * 60000) { thirstDeath(p); dirty = true; continue; } }
    if (r.changed) { showPlant(p); dirty = true; if (fab.stage && !p.dead) fxOnce(fab.stage, at, 1, 3); }   // v2.6.6 🌟 ประกายตอนโตขึ้นขั้น
    if (fab.glow && !p.dead) fxOnce(fab.glow, at, 1, 6);   // 💡 เรืองแสงค้าง (ขึ้นใหม่ทุก 5 วิ จนเก็บ)
  }
  try { gnomeTick(now); } catch (e) { console.warn(`[${RES}] gnome: ${e && e.message}`); }   // v3.15.0 🐾
  giveAquaAll(now);
  defineAqua(false);   // v3.11.0 เพิ่งหาเอฟเฟกต์น้ำเจอ (คลังเอฟเฟกต์โหลดทีหลัง) = อัปเดตคาถา
  // v3.8.0 ถังหมักเสร็จ = ส่งข้อมูลใหม่ (ปุ่มเก็บขึ้น)
  for (const b of binData.list || []) { const r = binReady(b, now); if (b.job && b._ready !== r) { b._ready = r; dirty = true; } }
  if (dirty) { save("plants"); pushAll(); }
  // v2.7.2 ส่งข้อมูลกระถางให้ทุกคนใหม่ทุก ~15 วิ แม้ไม่มีอะไรเปลี่ยน
  // (เดิมถ้าต้นโตเต็มที่หมดแล้ว จะไม่ส่งอีกเลย ผู้เล่นที่ได้ข้อมูลไม่ครบตอนเข้าเซิร์ฟจะไม่เห็นป้าย/ปุ่ม F จนกว่าต้นจะตาย)
  if (++refreshN >= 3) { refreshN = 0; if (!dirty) pushAll(); }
}

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
let started = false, tickTimer = null;
function startUp() {
  if (started) return;
  started = true;
  const migrated = migrate();
  for (const pt of pointsData.list.filter((x) => x.temp)) { const pid = pt.propId; deletePoint(pt, null); try { if (pid && props()) props().remove(pid); } catch { /* ไม่เป็นไร */ } }
  registerWithAdmin();
  registerWithBag();
  registerFxUsage();
  try { if (typeof Spells !== "undefined" && typeof Spells.remove === "function") Spells.remove(AQUA_OLD_ID); } catch { /* ไม่มีคาถารหัสเดิม */ }   // v3.28.1
  defineAqua(true);   // v3.11.0 คาถา Aguamenti
  try { migrateDiff(); askDiff(); } catch { /* ไม่เป็นไร */ }   // v3.29.0 ✂️
  registerFPrompt();   // v3.19.0 ป้าย F ตัวกลาง
  if ((settings.soundMute || []).length) { const e = soundApply(); if (e) console.warn(`[${RES}] sound mute: ${e}`); }   // v3.16.0 🔇
  const now = Date.now();
  let gone = 0;
  for (const p of [...plantsData.list]) {
    if (p.point) placeOnPoint(p);
    if (advance(p, now).gone) { plantsData.list = plantsData.list.filter((x) => x !== p); gone++; }
  }
  save("plants");
  pointsData.list.forEach(showOwnPot);
  plantsData.list.forEach(showPlant);
  (binData.list || []).forEach(showBin);   // v3.8.0 ถังหมักปุ๋ย
  tickTimer = setInterval(tick, 5000);
  for (const pl of onlinePlayers()) send(pl, "pkfarm:state", clientState());
  console.log(`[${RES}] v${VERSION} ready: ${typesData.list.length} plant types, ${pointsData.list.length} planting points, ${tplData.list.length} templates, ${plantsData.list.length} plants (${gone} gone while offline)${migrated ? `, updated ${migrated} old records` : ""}${status() ? "" : ", no sixski-hud mana (planting uses no mana)"} (data: ${DATA_DIR})`);
  econ.start();
}
// ---------------------------------------------------------------------
// v3.9.0 ปรับสมดุลเศรษฐกิจ: ใส่ค่าให้ครั้งเดียว สำรองของเดิมก่อน (ดู server/economy.js) · แก้ในเกมทีหลังได้
// ---------------------------------------------------------------------
const createEconomy = (() => {
  try { return require("./economy.js"); } catch { /* ลองทางเต็ม */ }
  try { return require(path.join(RES_DIR, "server", "economy.js")); }
  catch (e) { console.error(`[${RES}] server/economy.js not found (${e && e.message}): economy values are not applied`); return () => ({ start() {}, stop() {}, run() {}, view: () => ({ status: "failed", data: null }), status: () => "failed", notes: () => [] }); }
})();
const LEAF_ID = "herb_withered_leaf", LEAF_WORD = "ใบเหี่ยว";
// min = นาทีต่อขั้น (4 ขั้น) · y = [คำในชื่อไอเท็ม, ต่ำสุด, สูงสุด, โอกาส %, ราคารับซื้อ (0 = ร้านไม่รับ)] แถวแรก = ผลผลิตหลัก
const ECO_PLANTS = [
  { key: "ChompingCabbage", en: "Cabbage", names: ["กะหล่ำ"], min: 8, y: [["ผล", 1, 3, 100, 16]] },
  { key: "Mandrake", en: "Mandrake", names: ["แมนเดรก"], min: 8, y: [["ผล", 1, 2, 100, 21]] },
  { key: "Roses", en: "Rose", names: ["กุหลาบ"], min: 10, leaf: false, y: [["ราก", 1, 1, 100, 24], ["ดอก", 1, 1, 5, 120]] },
  { key: "Mallowsweet", en: "Mallowsweet", names: ["มัลโลว์"], min: 10, night: true, y: [["พุ่ม", 1, 3, 100, 40], ["ใบ", 1, 1, 100, 10]] },   // v3.11.0 พืชกลางคืนคุ้มเสี่ยง 24 → 40
  { key: "DittanyPlant", en: "Dittany", names: ["ดิตตานี"], min: 12, y: [["ช่อ", 1, 2, 100, 30]] },
  { key: "Fluxweed", en: "Fluxweed", names: ["น้ำประสาน", "ฟลักซ์วีด"], min: 15, y: [["ต้น|น้ำประสาน", 1, 2, 100, 37]] },
  { key: "Knotgrass", en: "Knotgrass", names: ["หญ้าเงื่อน", "น็อตกราส"], min: 15, y: [["ช่อ", 1, 3, 100, 13], ["กิ่ง", 1, 2, 40, 0]] },
  { key: "Shrivelfig", en: "Shrivelfig", names: ["ชริเวลฟิก"], min: 22, night: true, y: [["ราก", 1, 2, 100, 60], ["ผล", 1, 1, 35, 150]] },   // v3.11.0 ราก 25 → 60 · ผล (ของหายาก) รับซื้อ 150
];
const ECO_KEYS = ["maxPerOwner", "ripeGoneMin", "compost"];
const ecoType = (x) => typesData.list.find((t) => t.gameKey === x.key || t.id === gameKeyId(x.key)) || null;
function ecoBefore() {
  return { types: typesData.list.map((t) => clone({ id: t.id, stages: t.stages, yields: t.yields, night: !!t.night })), settings: clone(Object.fromEntries(ECO_KEYS.map((k) => [k, settings[k]]))), who: settings.harvest.who, whoMin: settings.harvest.whoMin };
}
// หาไอเท็มของแต่ละผลผลิตจากชื่อ: ในพืชนี้ก่อน → ในคลังกระเป๋า (ชื่อมีทั้งคำและชื่อพืช) → ผลผลิตหลักใช้แถวแรกที่เหลือ
function ecoYields(x, t, leafId, notes) {
  const all = bag().items(), lb = (id) => String((all.find((i) => i.id === id) || {}).label || "");
  const old = (t.yields || []).filter((y) => y.itemId && y.itemId !== leafId), used = new Set(), rows = [];
  const hit = (label, words) => !label.includes(LEAF_WORD) && words.split("|").some((w) => label.includes(w));
  const got = x.y.map(([words]) => { const y = old.find((o) => !used.has(o.itemId) && hit(lb(o.itemId), words)); if (y) used.add(y.itemId); return y ? y.itemId : ""; });
  x.y.forEach(([words, min, max, pct, price], i) => {
    let id = got[i];
    if (!id) { const it = all.find((k) => !used.has(k.id) && !/^seed_/.test(k.id) && !k.label.startsWith("เมล็ด") && !/ยา|potion/i.test(k.label) && hit(k.label, words) && x.names.some((n) => k.label.includes(n))); if (it) id = it.id; }
    if (!id && i === 0) { const y = old.find((o) => !used.has(o.itemId)); if (y) id = y.itemId; }
    if (!id) { notes.push(`${x.en}: item for yield #${i + 1} not found, skipped`); return; }
    used.add(id); rows.push({ itemId: id, min, max, pct, price });
  });
  const extra = [...new Set(old.map((o) => o.itemId))].filter((id) => !used.has(id));
  if (extra.length) notes.push(`${x.en}: kept ${extra.length} other yield(s) as they were`);
  return { rows, rest: old.filter((o) => extra.includes(o.itemId)) };
}
function ecoApply() {
  const notes = [], b = bag(), crops = [], seeds = [];
  const items = b.items(), had = items.find((i) => String(i.label).includes(LEAF_WORD));
  const leaf = had ? had.id : LEAF_ID;
  if (!had) b.ensureItem(LEAF_ID, { label: LEAF_WORD, icon: "🍂", image: "shipped/withered_leaf_01.webp", category: "farm", maxStack: 99, desc: "ได้ตอนเก็บพืช · ใช้หมักปุ๋ยวิเศษที่ถังหมักปุ๋ย" });
  let plants = 0;
  for (const x of ECO_PLANTS) {
    const t = ecoType(x);
    if (!t) { notes.push(`${x.en}: not on this server, skipped`); continue; }
    const g = growStages(t), sec = Math.round((x.min * 4 * 60) / g);
    const { rows, rest } = ecoYields(x, t, leaf, notes);
    const next = cleanType({ stages: t.stages.map((s, i) => ({ ...s, sec: i < g ? sec : 0 })), night: !!x.night,
      yields: [...rows.map(({ itemId, min, max, pct }) => ({ itemId, min, max, pct })), ...(x.leaf === false ? [] : [{ itemId: leaf, min: 1, max: 2, pct: 60 }]), ...rest] }, t);
    t.stages = next.stages; t.yields = next.yields; t.night = next.night;
    if (t.seed) seeds.push(t.seed);
    for (const r of rows) if (r.price) crops.push({ key: x.key, itemId: r.itemId, price: r.price });
    plants++;
  }
  Object.assign(settings.harvest, { who: "grace", whoMin: 20 });
  settings.maxPerOwner = 20; settings.ripeGoneMin = 180;
  const F = settings.ferts || [], fl = (f) => f.label || b.itemLabel(f.itemId) || "";
  const magic = F.find((f) => f.itemId && fl(f).includes("วิเศษ")) || F.find((f) => f.itemId && f.ab && f.ab.yield > 1), basic = F.find((f) => f.itemId && f !== magic && fl(f).includes("ธรรมดา")) || F.find((f) => f.itemId && f !== magic);
  const rose = ecoType(ECO_PLANTS[2]), root = crops.find((c) => rose && c.key === "Roses" && c.price === 24);
  if (!magic) notes.push("magic fertiliser not found, recipe skipped");
  else if (!root) notes.push("rose root not found, magic fertiliser recipe skipped");
  else {
    if (!(magic.ab && magic.ab.yield > 1)) notes.push("magic fertiliser has no yield bonus, please check it on the farm page");
    const list = settings.compost.recipes, i = list.findIndex((r) => r.out === magic.itemId);
    const r = cleanRecipe({ id: i >= 0 ? list[i].id : undefined, label: (i >= 0 && list[i].label) || "ปุ๋ยวิเศษ", ings: [{ itemId: leaf, n: 10 }, { itemId: root.itemId, n: 2 }], min: 60, out: magic.itemId, n: 5 });
    if (i >= 0) list[i] = r; else if (list.length < RECIPE_MAX) list.push(r); else notes.push("compost recipe list is full, magic fertiliser recipe skipped");
  }
  notes.unshift(`${plants} of ${ECO_PLANTS.length} plants set, limit 20 plants per player`);
  save("types"); save("settings"); flushAll(); pushAll();
  return { notes, data: { seeds, crops, leaf, fertBasic: basic ? basic.itemId : "", fertMagic: magic ? magic.itemId : "" } };
}
function ecoUndo(b) {
  for (const o of b.types) { const t = typeById(o.id); if (t) { t.stages = clone(o.stages); t.yields = clone(o.yields); t.night = !!o.night; } }
  for (const k of ECO_KEYS) if (b.settings[k] !== undefined) settings[k] = clone(b.settings[k]);
  Object.assign(settings.harvest, { who: b.who, whoMin: b.whoMin });
  save("types"); save("settings"); flushAll(); pushAll();
}
const econ = createEconomy({ res: RES, name: "farm", dir: DATA_DIR, on: (n, f) => Events.on(n, f), host,
  ready: () => (!started ? "farm is starting" : !bagOk() ? "Portkey_Bag is not running" : stores.types.broken || stores.settings.broken ? "a farm data file cannot be read" : !typesData.list.length ? "no plants on the farm page yet" : ""),
  before: ecoBefore, apply: ecoApply, undo: ecoUndo });

// ---------------------------------------------------------------------
// v2.1.1 API ให้ resource อื่นใช้ (Portkey_Delete): Exports.get("Portkey_Farm", "api")
// ---------------------------------------------------------------------
const farmApi = {
  version: VERSION,
  /** v3.9.0 ค่าเศรษฐกิจที่ใส่ให้แล้ว (Portkey_Shop / Portkey_Potion ใช้หาไอเท็ม) -> { status, data } */
  economy: () => econ.view(),
  /** v2.7.6 ไอเท็มนี้เป็นเมล็ด/ผลผลิตของพืชไหน (Portkey_Bag ใช้เตือนก่อนลบไอเท็ม) -> ["เมล็ดของ ดอกเดซี่", ...] */
  itemUses(itemId) {
    const out = [];
    for (const t of typesData.list) {
      if (t.seed === itemId) out.push(`เมล็ดของ ${t.name}`);
      if ((t.yields || []).some((y) => y && y.itemId === itemId)) out.push(`ผลผลิตของ ${t.name}`);
    }
    return out;
  },
  /** v2.7.6 รูปนี้เป็นรูปเมล็ด/ผลผลิต/ป้ายของพืชไหน */
  imageUses(path) {
    const out = [];
    for (const t of typesData.list) {
      if (t.seedImage === path) out.push(`รูปเมล็ด ${t.name}`);
      if (t.pickImage === path) out.push(`รูปในหน้าต่างปลูก ${t.name}`);
      if (t.yieldImage === path) out.push(`รูปผลผลิต ${t.name}`);
      if (t.label && t.label.image === path) out.push(`ป้าย ${t.name}`);
    }
    return out;
  },
  /** ต้นไม้ทั้งหมด (ข้อมูลย่อ) */
  plants() {
    return plantsData.list.map((p) => { const t = typeById(p.type); return { id: p.id, type: p.type, name: t ? t.name : p.type, owner: p.ownerName || "", x: p.x, y: p.y, z: p.z, areaId: p.areaId }; });
  },
  /** ลบต้นไม้ (ไม่คืนเมล็ด ไม่ลง Log) คืนสำเนาข้อมูลต้นไม้ไว้ใช้ restore หรือ null */
  remove(id) {
    const p = plantsData.list.find((x) => x.id === id); if (!p) return null;
    const copy = JSON.parse(JSON.stringify(p));
    removePlant(p, null);
    return copy;
  },
  /** คืนต้นไม้ที่ลบด้วย remove() · ช่องปลูกถูกใช้ไปแล้ว / กระถางหายไปแล้ว = false */
  restore(rec) {
    if (!rec || !rec.id || plantsData.list.some((x) => x.id === rec.id) || !typeById(rec.type)) return false;
    if (rec.point) {
      if (!pointById(rec.point.id)) return false;
      if (plantsData.list.some((x) => x.point && x.point.id === rec.point.id && x.point.size === rec.point.size && x.point.slot === rec.point.slot)) return false;
    }
    const p = JSON.parse(JSON.stringify(rec));
    if (p.point) placeOnPoint(p);
    if (advance(p, Date.now()).gone) return false;
    plantsData.list.push(p);
    showPlant(p);
    save("plants");
    pushAll();
    return true;
  },
};
Exports.register("api", farmApi);

Events.on("resourceStart", (name) => {
  if (name === RES) startUp();
  if (started && name === HOST) setTimeout(registerWithAdmin, 500);
  if (started && name === "Portkey_Bag") setTimeout(registerWithBag, 500);
  if (started && name === "sixski-hud") setTimeout(() => { if (registerFPrompt()) pushAll(); }, 800);   // v3.19.0
  if (name === "Portkey_Effects" && started) setTimeout(() => { registerFxUsage(); try { admin() && admin().refreshMenus(); } catch { /* ไม่เป็นไร */ } }, 500);
});
setTimeout(startUp, 2000);
Events.on("resourceStop", (name) => {
  if (name === "sixski-hud" && fpCfg) { fpCfg = null; pushAll(); }   // v3.19.0 ตัวกลางปิด = กลับไปใช้ค่าในฟาร์ม
  if (name !== RES) return;
  econ.stop();
  try { effects() && effects().unregisterUsage(RES); } catch { /* ไม่เป็นไร */ }
  clearInterval(tickTimer);
  for (const id of [...cans.keys()]) stopCan(id);
  for (const [pid, b] of builds) { clearInterval(b.timer); clearInterval(b.nearTimer); dropGhosts(b); if (b.kind === "place") placeDropGhosts(b); if (b.potKey) dropObject(b.potKey); if (b.temp) dropTemp(b); builds.delete(pid); }
  for (const pl of onlinePlayers()) { clearPreview(pl); stopFxPreview(pl); }
  flushAll();
  for (const pl of onlinePlayers()) miniOff(pl, false);
  try { admin() && admin().unregisterExtension("farm"); } catch { /* ไม่เป็นไร */ }
  started = false;
});
