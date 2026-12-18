// =====================================================================
// Portkey_Emote (ฝั่งเซิร์ฟเวอร์)  v1.3.2
// เมนูท่าทางของผู้เล่น (F3): รายชื่อท่า / ท่าโปรด
// แอดมินเพิ่ม-แก้-ลบท่าได้ในเมนู F6 (แท็บ 💃 ท่าทาง) ผ่าน Portkey_Admin
// ท่าทางเล่นที่ฝั่งผู้เล่น (LocalPlayer.playClip คนอื่นเห็นด้วย)
// v1.3.2: มีดค้างตอนเปลี่ยนท่า: เก็บของครบทุกชิ้น · ท่านั่งกินไส้กรอกถือแค่มีด (มือซ้ายใช้ไม่ได้ในเกม)
// v1.3.1: ไม่บังคับต้องมี Portkey_Admin (ไม่มีก็ใช้ F3 ได้ แค่ไม่มีแท็บใน F6) · คำสั่งแชท /emote เช็คสถานะ
// v1.3.0: ท่าที่มีของในมือ (hold) เซิร์ฟให้ถือของตอนเล่นท่า และเก็บของตอนหยุด · ท่าใหม่ "นั่งกินไส้กรอก"
// v1.2.0: เดินแล้วหยุดท่าเอง / โหมด G ใช้ W/A/S/D, Space/Ctrl แทนลูกศร (จอไม่หมุน)
// v1.1.0: เอาแท็บถือของออก / ทุกท่าเล่นวนซ้ำ / เปลี่ยนท่าเริ่มต้นที่ใช้ไม่ได้
// =====================================================================

const fs = require("fs");
const path = require("path");

const RES = "Portkey_Emote";
const VERSION = "1.3.2";

// ---------------------------------------------------------------------
// เชื่อมกับ Portkey_Admin
// ---------------------------------------------------------------------
let adminApi = null;
function admin() {
  if (!adminApi) { try { adminApi = Exports.get("Portkey_Admin", "api"); } catch { adminApi = null; } }
  return adminApi;
}
const can = (player, perm) => !!(admin() && admin().can(player, perm));
const log = (type, actor, target, detail) => { try { admin() && admin().log(type, actor, target, detail); } catch { /* ไม่เป็นไร */ } };

// ---------------------------------------------------------------------
// ที่เก็บไฟล์ (data/Portkey_Emote/)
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

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^﻿/, "")); } catch { return fallback; }
}
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file);
}
const stores = {};
function store(name, fallback) {
  const file = path.join(DATA_DIR, name + ".json");
  if (!fs.existsSync(file)) {
    const def = readJson(path.join(RES_DIR, "defaults", name + ".json"), null);
    writeJson(file, def !== null ? def : fallback);
  }
  stores[name] = { file, data: readJson(file, fallback), timer: null };
  return stores[name].data;
}
function save(name) {
  const s = stores[name];
  if (!s || s.timer) return;
  s.timer = setTimeout(() => { s.timer = null; writeJson(s.file, s.data); }, 1500);
}
function flushAll() {
  for (const s of Object.values(stores)) {
    if (s.timer) { clearTimeout(s.timer); s.timer = null; }
    writeJson(s.file, s.data);
  }
}

// ---------------------------------------------------------------------
// ข้อมูล
// ---------------------------------------------------------------------
// หมวดในเมนู (ลำดับตามแท็บ) "fav" เป็นแท็บพิเศษ
const CATS = [
  ["fav", "⭐", "โปรด"], ["emote", "😊", "อารมณ์"], ["stand", "🧍", "ยืน"], ["sit", "🪑", "นั่ง"],
  ["dance", "💃", "เต้น"], ["eat", "🍎", "กิน"], ["drink", "🥤", "ดื่ม"],
  ["work", "🛠️", "ทำงาน"], ["sleep", "🛏️", "นอน"], ["other", "✨", "อื่นๆ"],
];
const ANIM_CATS = CATS.map((c) => c[0]).filter((c) => c !== "fav");

const emotes = store("emotes", { list: [] });   // { version, list: [{ id, name, cat, path }] }
if (!Array.isArray(emotes.list)) emotes.list = [];
// อัปท่าเริ่มต้นของเซิร์ฟที่ติดตั้งเวอร์ชันเก่าไว้แล้ว (ไม่แตะท่าที่แอดมินเพิ่มเอง)
// v1.1.0 (ท่าเริ่มต้นชุดที่ 2): ลบท่าที่ใช้ไม่ได้ เพิ่มท่าใหม่แทน เอาของถือในมือ และโหมดเล่นครั้งเดียวออก
(function upgradeDefaults() {
  const def = readJson(path.join(RES_DIR, "defaults", "emotes.json"), null);
  if (!def || !Array.isArray(def.list) || (Number(emotes.version) || 1) >= (Number(def.version) || 1)) return;
  const removed = new Set(def.removed || []);
  const before = emotes.list.length;
  emotes.list = emotes.list.filter((x) => !removed.has(x.id));
  for (const x of emotes.list) delete x.once;
  let added = 0;
  for (const e of def.list) {
    // ท่าที่มีของในมือใช้ท่าซ้ำกับท่าเดิมได้ (เช่น นั่งกินที่โต๊ะ + มีดกับไส้กรอก) เทียบแค่รหัส
    if (emotes.list.some((x) => x.id === e.id || (!e.hold && x.path === e.path))) continue;
    let at = -1;
    emotes.list.forEach((x, i) => { if (x.cat === e.cat) at = i; });
    emotes.list.splice(at < 0 ? emotes.list.length : at + 1, 0, { ...e });
    added++;
  }
  // v1.3.2 ท่าเริ่มต้นที่แก้ของในมือ (เช่น eat20 เหลือแค่มีด) ทับค่าเดิมบนเซิร์ฟ
  for (const id of def.updateHold || []) {
    const d = def.list.find((x) => x.id === id), cur = emotes.list.find((x) => x.id === id);
    if (d && cur) cur.hold = d.hold ? JSON.parse(JSON.stringify(d.hold)) : undefined;
  }
  delete emotes.props;
  emotes.version = def.version;
  save("emotes");
  console.log(`[${RES}] updated default emotes: removed ${before - (emotes.list.length - added)}, added ${added}`);
})();
const favs = store("favs", {});                            // { accountId: [id, ...] }
const settings = store("settings", {});
const SETTINGS_DEFAULT = { keys: { menu: "f3", stop: "x", place: "g" }, placeMaxM: 2 };
for (const [k, v] of Object.entries(SETTINGS_DEFAULT)) if (settings[k] === undefined) settings[k] = JSON.parse(JSON.stringify(v));
for (const [k, v] of Object.entries(SETTINGS_DEFAULT.keys)) if (!settings.keys[k]) settings.keys[k] = v;
save("settings");

const MAX_FAVS = 60;
const isGamePath = (p) => /^\/Game\/[A-Za-z0-9_\/.\-]+$/.test(String(p || ""));
const clampInt = (v, lo, hi, d) => { const n = Math.trunc(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const newId = (prefix) => prefix + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
const KEY_RX = /^(f([1-9]|1[0-2])|[a-z0-9]|num(pad)?[0-9]|backspace|delete|insert|home|end|pageup|pagedown|up|down|left|right|tab|capslock)$/;

function send(player, event, payload) { try { player.emit(event, JSON.stringify(payload)); } catch { /* ออกไปแล้ว */ } }
function accKey(player) { return String(player.accountId || player.nickname || player.id); }
function onlinePlayers() { try { return admin() ? admin().online().map((x) => x.player) : PlayerManager.getAll(); } catch { return []; } }

// ---------------------------------------------------------------------
// ผู้เล่น
// ---------------------------------------------------------------------
function meView() { return { version: VERSION, keys: { ...settings.keys }, placeMaxCm: Math.round(Number(settings.placeMaxM || 2) * 100) }; }
function menuView(player) {
  const mine = (favs[accKey(player)] || []).filter((id) => emotes.list.some((x) => x.id === id));
  return {
    cats: CATS.map(([id, icon, label]) => ({ id, icon, label })),
    list: emotes.list.map((x) => ({ id: x.id, name: x.name, cat: x.cat, path: x.path, hold: holdOf(x).length > 0 })),
    favs: mine,
  };
}

Events.onClient("pkemote:hello", (player) => { send(player, "pkemote:me", meView()); });
Events.onClient("pkemote:open", (player) => { send(player, "pkemote:ui", menuView(player)); });
Events.onClient("pkemote:fav", (player, p) => {
  const id = p && typeof p.id === "string" ? p.id : "";
  if (!emotes.list.some((x) => x.id === id)) return;
  const k = accKey(player);
  const cur = favs[k] || [];
  favs[k] = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id].slice(-MAX_FAVS);
  if (!favs[k].length) delete favs[k];
  save("favs");
  send(player, "pkemote:favs", favs[k] || []);
});
// ---------------------------------------------------------------------
// v1.3.0 ของในมือระหว่างเล่นท่า (เช่น มีดมือขวา + ส้อมเสียบไส้กรอกมือซ้าย)
// ผู้เล่นเล่นท่าแล้วส่ง pkemote:hold มา เซิร์ฟให้ถือของ (คนอื่นเห็นด้วย) · หยุดท่าส่ง pkemote:unhold
// holding เก็บเฉพาะตอนออนไลน์ (ไม่บันทึกลงไฟล์) จึงใช้ player.id ได้
// ---------------------------------------------------------------------
const HOLD_SOCKET = { r: "SKT_RightHandSocket", l: "SKT_LeftHandSocket" };
const holding = new Map();   // player.id -> จำนวนชิ้นที่ถือจากเมนูนี้
function holdOf(e) {
  if (!e || !Array.isArray(e.hold)) return [];
  return e.hold
    .filter((h) => h && isGamePath(h.prop))
    .slice(0, 2)
    .map((h) => ({ prop: h.prop, hand: h.hand === "l" ? "l" : "r", scale: Math.max(0.1, Math.min(5, Number(h.scale) || 1)) }));
}
// v1.3.2 เกมเก็บของทีละชิ้น จึงสั่งเก็บเท่าจำนวนที่ถือ
function clearHold(player) {
  const n = holding.get(player.id);
  if (!n) return;
  holding.delete(player.id);
  for (let i = 0; i < n; i++) { try { player.clearProp(); } catch { /* ออกไปแล้ว / ไม่มีของในมือ */ } }
}
// ถือตามลำดับในรายการ ถ้าเกมถือได้ทีละชิ้น ชิ้นหลังจะแทนชิ้นแรก จึงใส่ชิ้นสำคัญ (มีด) ไว้หลังสุด
function equipHold(player, list) {
  let ok = 0;
  for (const h of list) {
    const base = { socket: HOLD_SOCKET[h.hand] };
    if (h.scale !== 1) base.scale = h.scale;
    try { player.equipProp(h.prop, base); ok++; } catch (e) { console.warn(`[${RES}] equipProp ${h.hand} failed: ${e && e.message}`); }
  }
  return ok;
}
Events.onClient("pkemote:hold", (player, p) => {
  const id = p && typeof p.id === "string" ? p.id : "";
  const list = holdOf(emotes.list.find((x) => x.id === id));
  clearHold(player);
  if (!list.length) return;
  const n = equipHold(player, list);
  if (n > 0) holding.set(player.id, n);
});
Events.onClient("pkemote:unhold", (player) => { clearHold(player); });
Events.on("playerDisconnect", (player) => { if (player) holding.delete(player.id); });

// ---------------------------------------------------------------------
// รายชื่อท่าทางทั้งหมดจากไฟล์เกม (gamedata/anims.tsv อ่านครั้งเดียว ใช้ค้นในเมนู F6)
// ---------------------------------------------------------------------
const game = { anims: [] };
function loadGameList(kind) {
  const out = [];
  try {
    const file = path.join(RES_DIR, "gamedata", `${kind}.tsv`);
    for (const line of fs.readFileSync(file, "utf8").replace(/^﻿/, "").split(/\r?\n/)) {
      if (!line || line.startsWith("#")) continue;
      const tab = line.indexOf("\t");
      if (tab < 0) continue;
      const p = line.slice(tab + 1).trim();
      const name = p.slice(p.lastIndexOf("/") + 1).split(".")[0];
      out.push({ cat: line.slice(0, tab), path: p, name, low: name.toLowerCase() });
    }
  } catch (e) { console.warn(`[${RES}] cannot read gamedata/${kind}.tsv: ${e.message}`); }
  game[kind] = out;
}

// ---------------------------------------------------------------------
// ส่วนขยายเมนู F6 (แท็บ 💃 ท่าทาง + ⚙️ ตั้งค่า > 💃 ท่าทาง)
// ---------------------------------------------------------------------
const EMOTE_PERMS = [["emotes", "จัดการเมนูท่าทาง (เพิ่ม / แก้ / ลบท่า และตั้งค่า)", []]];
const err = (e) => ({ error: e });

function extState(player) {
  if (!can(player, "emotes")) return null;
  return {
    cats: CATS.filter(([id]) => id !== "fav").map(([id, icon, label]) => ({ id, icon, label })),
    list: emotes.list,
    settings: { keys: { ...settings.keys }, placeMaxM: settings.placeMaxM },
    gameTotals: { anims: game.anims.length },
  };
}
function cleanName(v) { return String(v || "").replace(/\s+/g, " ").trim().slice(0, 40); }
function changed(actor, what) {
  save("emotes");
  log("emote", actor, null, what);
}

const extActions = {
  search(actor, p) {
    const words = String(p.q || "").toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6);
    const mine = new Set(emotes.list.map((x) => x.path));
    const all = game.anims.filter((x) => words.every((w) => x.low.includes(w)));
    const offset = clampInt(p.offset, 0, 1e6, 0);
    const rows = all.slice(offset, offset + 60).map((x) => ({ name: x.name, path: x.path, cat: x.cat, added: mine.has(x.path) }));
    admin().sendToAdminUI(actor, "emote.search", { q: String(p.q || ""), offset, total: all.length, rows });
    return null;
  },
  add(actor, p) {
    const pth = String(p.path || "").trim().replace(/^Phoenix\/Content\//, "/Game/");
    if (!isGamePath(pth)) return err("พาธต้องขึ้นต้นด้วย /Game/");
    if (emotes.list.some((x) => x.path === pth)) return err("มีท่านี้อยู่ในเมนูแล้ว");
    const name = cleanName(p.name);
    if (!name) return err("ต้องตั้งชื่อก่อน");
    const cat = ANIM_CATS.includes(p.cat) ? p.cat : "other";
    emotes.list.push({ id: newId("a"), name, cat, path: pth });
    changed(actor, { add: name, path: pth });
    return `เพิ่ม "${name}" เข้าเมนูท่าทางแล้ว`;
  },
  edit(actor, p) {
    const e = emotes.list.find((x) => x.id === p.id);
    if (!e) return err("ไม่พบท่านี้");
    const name = cleanName(p.name);
    if (name) e.name = name;
    if (ANIM_CATS.includes(p.cat)) e.cat = p.cat;
    changed(actor, { edit: e.id, name: e.name });
    return `บันทึก "${e.name}"`;
  },
  remove(actor, p) {
    const i = emotes.list.findIndex((x) => x.id === p.id);
    if (i < 0) return err("ไม่พบท่านี้");
    const [e] = emotes.list.splice(i, 1);
    changed(actor, { remove: e.name, path: e.path });
    return `ลบ "${e.name}" ออกจากเมนูแล้ว`;
  },
  // เลื่อนขึ้น/ลง (สลับกับท่าก่อนหน้า/ถัดไปในหมวดเดียวกัน)
  move(actor, p) {
    const list = emotes.list;
    const i = list.findIndex((x) => x.id === p.id);
    if (i < 0) return err("ไม่พบท่านี้");
    let j = i;
    do { j += p.dir === "up" ? -1 : 1; } while (j >= 0 && j < list.length && list[j].cat !== list[i].cat);
    if (j < 0 || j >= list.length) return null;
    [list[i], list[j]] = [list[j], list[i]];
    save("emotes");
    return null;
  },
  // ลองท่าบนตัวแอดมินเอง
  preview(actor, p) {
    const seconds = Math.max(1, Math.min(30, Number(p.seconds) || 6));
    if (!isGamePath(p.clip)) return err("ไม่มีท่าให้ลอง");
    send(actor, "pkemote:preview", { clip: p.clip, seconds });
    return null;
  },
  previewStop(actor) {
    send(actor, "pkemote:previewStop", {});
    return null;
  },
  settingsSave(actor, p) {
    const k = p.keys || {};
    const keys = {};
    for (const name of ["menu", "stop", "place"]) {
      const v = String(k[name] || "").trim().toLowerCase();
      if (!KEY_RX.test(v)) return err(`ชื่อปุ่ม "${v || "(ว่าง)"}" ใช้ไม่ได้`);
      keys[name] = v;
    }
    if (new Set(Object.values(keys)).size < 3) return err("ปุ่มเปิดเมนู / หยุดท่า / ปรับตำแหน่ง ต้องไม่ซ้ำกัน");
    settings.keys = keys;
    settings.placeMaxM = Math.max(0.5, Math.min(5, Number(p.placeMaxM) || 2));
    save("settings");
    log("settings", actor, null, { emote: { keys, placeMaxM: settings.placeMaxM } });
    for (const pl of onlinePlayers()) send(pl, "pkemote:me", meView());
    return "บันทึกตั้งค่าท่าทางแล้ว";
  },
};

function registerWithAdmin() {
  const api = admin();
  if (!api) { console.log(`[${RES}] Portkey_Admin not found: F3 menu works, F6 emote tab is off`); return false; }
  api.registerPerms(EMOTE_PERMS);
  api.registerExtension({
    id: "emote", resource: RES,
    script: `/${RES}/ui/admin-ext.js`,
    styles: [`/${RES}/ui/admin-ext.css`],
    state: extState,
    act(player, type, data) {
      const fn = extActions[type];
      if (!fn) return null;
      if (!can(player, "emotes")) return err("คุณไม่มีสิทธิ์จัดการเมนูท่าทาง");
      return fn(player, data || {});
    },
  });
  return true;
}

// ---------------------------------------------------------------------
// v1.3.1 คำสั่งแชท /emote: บอกเวอร์ชันและสถานะในแชทเกม (ไม่ต้องดู console)
// ---------------------------------------------------------------------
function say(player, text) {
  try { Chat.sendToPlayer(player, text, { author: "💃 Emote", color: 0x7dd3fcff }); }
  catch { try { player.sendChat(text); } catch { /* ออกไปแล้ว */ } }
}
function statusLines() {
  const holdCount = emotes.list.filter((x) => holdOf(x).length > 0).length;
  const keys = settings.keys || {};
  return [
    `Portkey_Emote v${VERSION} พร้อม · ${emotes.list.length} ท่า (ท่ามีของในมือ ${holdCount} ท่า)`,
    `ปุ่ม: ${String(keys.menu || "f3").toUpperCase()} เมนู · ${String(keys.stop || "x").toUpperCase()} หยุด · ${String(keys.place || "g").toUpperCase()} ปรับตำแหน่ง`,
    admin() ? "แท็บจัดการท่าใน F6: เปิด" : "แท็บจัดการท่าใน F6: ปิด (ไม่มี Portkey_Admin)",
  ];
}
Events.on("chatCommand", (player, message, command) => {
  if (String(command || "").toLowerCase() !== "emote") return;
  for (const line of statusLines()) say(player, line);
});

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
let started = false;
function startUp() {
  if (started) return;
  started = true;
  loadGameList("anims");
  registerWithAdmin();
  for (const p of onlinePlayers()) send(p, "pkemote:me", meView());
  console.log(`[${RES}] v${VERSION} ready: ${emotes.list.length} emotes (game list ${game.anims.length}) (data: ${DATA_DIR})`);
}
Events.on("resourceStart", (name) => {
  if (name === RES) startUp();
  // ถ้า Portkey_Admin ถูกรีสตาร์ท ให้ลงทะเบียนแท็บท่าทางเข้าเมนู F6 ใหม่
  if (name === "Portkey_Admin" && started) { adminApi = null; setTimeout(registerWithAdmin, 500); }
});
setTimeout(startUp, 1500);

Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  flushAll();
  for (const pl of onlinePlayers()) clearHold(pl);
  try { admin() && admin().unregisterExtension("emote"); } catch { /* ไม่เป็นไร */ }
  started = false;
});
