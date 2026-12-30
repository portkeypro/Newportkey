// =====================================================================
// Portkey_Emote (ฝั่งเซิร์ฟเวอร์)  v1.4.0
// เมนูท่าทางของผู้เล่น (F3): รายชื่อท่า / ท่าโปรด
// แอดมินเพิ่ม-แก้-ลบท่าได้ในเมนู F6 (แท็บ 💃 ท่าทาง) ผ่าน Portkey_Admin
// ท่าทางเล่นที่ฝั่งผู้เล่น (LocalPlayer.playClip คนอื่นเห็นด้วย)
// v1.4.0: เมนู F3 ชี้ชื่อท่า = ตัวโคลนเราเล่นท่าให้ดู (ฝั่งผู้เล่น) · เซิร์ฟเปลี่ยนแค่เลขเวอร์ชัน
// v1.6.3: /pointscan ไล่หาท่าชี้ (หยุดแล้วทำต่อได้) · /pointshow 1-10 ดูท่าที่เจอ (แอดมิน)
// v1.6.1: คำสั่งแชทของแอดมิน /pointspeed 0.5 · /pointprobe (เฉพาะคนมียศใน sixski-admin)
// v1.6.0: คำสั่งแชท /pointcheck (ระบบชี้มือ กด B ค้าง ทำงานในเครื่องผู้เล่น)
// v1.5.1: ตายแล้วบอกเครื่องผู้เล่นให้เลิกท่า (เล่นท่าอยู่เดินไม่ได้) · /emote ถามเครื่องว่าปิดการเดินอยู่ไหม
// v1.4.2: คำสั่งแชท /emotepvoff (ปิดตัวโคลนที่ค้าง) · /emoteprobe4 (ลองวิธีปิดตัวโคลนทีละแบบ แบบละ 4 วิ)
// v1.3.5: คำสั่งแชท /emoteprobe3 ลองตัวโคลนเรา (ย่อ 50% / เล่นท่า) และเปิด emotePreview หลายแบบ ในเครื่องผู้เล่น
// v1.3.4: คำสั่งแชท /emoteprobe2 อ่านวิธีเรียกคำสั่ง · ลอง emotePreview ในเครื่องเรา · ลองซ่อนตัวลองจากคนอื่น (setVisibleTo)
// v1.3.3: คำสั่งแชท /emoteprobe ลองเสกตัวจิ๋ว (ย่อตัว / คัดลอกหน้าตา / เล่นท่า) แล้วตอบผลในแชท
// v1.3.2: มีดค้างตอนเปลี่ยนท่า: เก็บของครบทุกชิ้น · ท่านั่งกินไส้กรอกถือแค่มีด (มือซ้ายใช้ไม่ได้ในเกม)
// v1.3.1: ไม่บังคับต้องมี Portkey_Admin (ไม่มีก็ใช้ F3 ได้ แค่ไม่มีแท็บใน F6) · คำสั่งแชท /emote เช็คสถานะ
// v1.3.0: ท่าที่มีของในมือ (hold) เซิร์ฟให้ถือของตอนเล่นท่า และเก็บของตอนหยุด · ท่าใหม่ "นั่งกินไส้กรอก"
// v1.2.0: เดินแล้วหยุดท่าเอง / โหมด G ใช้ W/A/S/D, Space/Ctrl แทนลูกศร (จอไม่หมุน)
// v1.1.0: เอาแท็บถือของออก / ทุกท่าเล่นวนซ้ำ / เปลี่ยนท่าเริ่มต้นที่ใช้ไม่ได้
// =====================================================================

const fs = require("fs");
const path = require("path");

const RES = "Portkey_Emote";
const VERSION = "1.6.3";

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
const SETTINGS_DEFAULT = { keys: { menu: "f3", stop: "x", place: "g" }, placeMaxM: 5 };
// v1.5.2 ค่าเริ่มระยะ G เปลี่ยนจาก 2 เป็น 5 เมตร: เซิร์ฟที่บันทึกค่าเก่า 2 ไว้ เปลี่ยนให้ครั้งเดียว (ตั้งเองทีหลังได้ตามเดิม)
if (!settings.placeMaxV2) { if (Number(settings.placeMaxM) === 2) settings.placeMaxM = 5; settings.placeMaxV2 = true; }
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
function meView() { return { version: VERSION, keys: { ...settings.keys }, placeMaxCm: Math.round(Number(settings.placeMaxM || 5) * 100) }; }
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
Events.on("playerDisconnect", (player) => { if (player) { holding.delete(player.id); playing.delete(player.id); } });

// ---------------------------------------------------------------------
// v1.5.3 ใครกำลังเล่นท่าไหนอยู่ · Exports.get("Portkey_Emote", "api").playing(player) = { id, cat, name } หรือ null
// ---------------------------------------------------------------------
const playing = new Map();   // player.id -> id ท่า
Events.onClient("pkemote:now", (player, p) => {
  const id = p && typeof p.id === "string" ? p.id : "";
  if (id && emotes.list.some((x) => x.id === id)) playing.set(player.id, id); else playing.delete(player.id);
});
Exports.register("api", {
  version: VERSION,
  playing(player) { const x = player && emotes.list.find((e) => e.id === playing.get(player.id)); return x ? { id: x.id, cat: x.cat, name: x.name } : null; },
});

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
    settings.placeMaxM = Math.max(0.5, Math.min(5, Number(p.placeMaxM) || 5));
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
// v1.6.1 คำสั่งลองระบบชี้ (เฉพาะแอดมิน) · ทำงานในเครื่องคนพิมพ์คนเดียว ไม่เปลี่ยนค่าของผู้เล่นอื่น
// v1.6.3 หาท่าที่เริ่มหรือจบด้วยการชี้ · เครื่องแอดมินเล่นและวัด เซิร์ฟเก็บความคืบหน้า + จัดอันดับ
const SCAN_BATCH = 40, SCAN_TOP = 10, SCAN_SAY_EVERY = 100;
const SCAN_DIRS = /^\/Game\/Animation\/Human\/(Stations\/(Standing|SocialExtras|Silver|Active)|DarkWizard\/Stations|Student|Adult)/;
const SCAN_SKIP = /_ADD|additive|FACE|Layered|SIT_|_Aim_|Broom|Mount|Swim|Death|Cloth|Robe|Lipsync|Cmbt|Combat|_BL_|_Tr_|Walk|Jog|Run|Sprint|Pace|Stairs|Lay|Sleep|Crouch|Kneel|Sneak|Fall|Jump|Climb|_Bird|Spline|_Turn|Paint|OPROP|_Prop_|HeadlessHunt|Ghost/i;
const SCAN_FIRST = /point|order|announce|direct|argu|command|accus|talk|gestur|shout|scold/i;   // ชื่อเข้าเค้า ทำก่อน
let scanCache = null;
function scanList() {
  if (scanCache) return scanCache;
  const all = game.anims.filter((x) => SCAN_DIRS.test(x.path) && !SCAN_SKIP.test(x.path));
  scanCache = [...all.filter((x) => SCAN_FIRST.test(x.name)), ...all.filter((x) => !SCAN_FIRST.test(x.name))];
  return scanCache;
}
const scans = new Map();   // accKey -> { next, on, hits: [{ i, end, side, reach, dz, fwd, down, finger, score }] }
const scanOf = (player) => scans.get(accKey(player));
function scanBatch(player, sc, more) { send(player, "pkemote:scan", { from: sc.next, more, paths: scanList().slice(sc.next, sc.next + SCAN_BATCH).map((x) => x.path) }); }
function scanLines(sc) {
  if (!sc.hits.length) return ["ยังไม่เจอท่าที่แขนเหยียดชี้"];
  return sc.hits.map((h, n) => `  ${n + 1}. ${scanList()[h.i].name} · ภาพ${h.end === "last" ? "สุดท้าย" : "แรก"} · มือ${h.side === "l" ? "ซ้าย" : "ขวา"}ยื่น ${Math.round(h.reach)} ซม.${h.finger === null ? "" : h.finger > 2 ? " · นิ้วชี้เหยียด" : " · นิ้วไม่ได้ชี้"}`);
}
function startScan(player, arg) {
  const total = scanList().length;
  if (!total) { say(player, "/pointscan: อ่านรายชื่อท่าของเกมไม่ได้"); return; }
  let sc = scanOf(player);
  if (!sc || arg === "new" || (sc.next >= total)) { sc = { next: 0, on: false, hits: [] }; scans.set(accKey(player), sc); }
  sc.on = true;
  say(player, `/pointscan (Portkey_Emote v${VERSION}): ${sc.next ? `ทำต่อจากท่าที่ ${sc.next + 1}` : "เริ่ม"} จาก ${total} ท่า · ยืนนิ่งๆ เดินหรือกด B = หยุดพัก แล้วพิมพ์ /pointscan เพื่อทำต่อ`);
  scanBatch(player, sc, false);
}
function showScan(player, arg) {
  const sc = scanOf(player), h = sc && sc.hits[Number(arg) - 1];
  if (!sc) { say(player, "/pointshow: ยังไม่มีผล พิมพ์ /pointscan ก่อนนะคะ"); return; }
  if (!h) { say(player, "/pointshow ตามด้วยเลขท่า:"); for (const l of scanLines(sc)) say(player, l); return; }
  const x = scanList()[h.i];
  say(player, `/pointshow ${Number(arg)}: ${x.name} (ภาพ${h.end === "last" ? "สุดท้าย รอสักครู่" : "แรก"}) · กด B หรือเดิน = เลิก`);
  send(player, "pkemote:pointshow", { path: x.path, end: h.end });
}
function onScan(name, fn) {
  Events.onClient(`pkemote:${name}`, (player, raw) => {
    let d = raw;
    if (typeof raw === "string") { try { d = JSON.parse(raw); } catch { d = null; } }
    const sc = scanOf(player);
    // เลขท่าต้องอยู่ในชุดที่ส่งไป
    if (!sc || !sc.on || !d || !Number.isInteger(d.i) || d.i < 0 || d.i > scanList().length || Math.abs(d.i - sc.next) > SCAN_BATCH) return;
    fn(player, sc, d);
  });
}
onScan("scanAt", (player, sc, d) => {
  sc.next = d.i + 1;
  if (d.i && d.i % SCAN_SAY_EVERY === 0) say(player, `/pointscan: ${d.i}/${scanList().length} ท่า · เข้าเค้า ${sc.hits.length} ท่า`);
});
onScan("scanHit", (player, sc, d) => {
  const n = [d.reach, d.dz, d.fwd].map(Number);
  if (!scanList()[d.i] || !n.every((v) => Number.isFinite(v) && Math.abs(v) < 500)) return;
  const [reach, dz, fwd] = n, finger = d.finger !== null && Number.isFinite(d.finger) ? Number(d.finger) : null;
  // ยื่นไปข้างหน้ามาก มือสูงราวไหล่ (ต่ำกว่าหัว ~22 ซม.) อีกแขนลง นิ้วชี้เหยียด = คะแนนมาก
  const score = fwd + reach * 0.3 - Math.abs(dz + 22) * 0.6 + (d.down === true ? 10 : 0) + (finger === null ? 0 : finger > 2 ? 40 : -10);
  const hit = { i: d.i, end: d.end === "last" ? "last" : "first", side: d.side === "l" ? "l" : "r", reach, dz, fwd, finger, score };
  const old = sc.hits.find((h) => h.i === d.i);
  if (old && old.score >= score) return;
  sc.hits = [...sc.hits.filter((h) => h !== old), hit].sort((a, b) => b.score - a.score).slice(0, SCAN_TOP);
});
onScan("scanMore", (player, sc, d) => {
  sc.next = d.i;
  scanBatch(player, sc, true);
  if (sc.next < scanList().length) return;
  sc.on = false;
  say(player, `/pointscan: ครบ ${scanList().length} ท่าแล้ว`);
  for (const l of scanLines(sc)) say(player, l);
  if (sc.hits.length) say(player, "ดูทีละท่า: /pointshow 1 , /pointshow 2 …");
});
onScan("scanStop", (player, sc, d) => {
  sc.next = d.i; sc.on = false;
  say(player, `/pointscan: พักไว้ที่ ${sc.next}/${scanList().length} ท่า · พิมพ์ /pointscan เพื่อทำต่อ · /pointshow ดูท่าที่เจอแล้ว ${sc.hits.length} ท่า`);
});
function isStaff(player) {
  if (can(player, "emotes")) return true;
  try { const h = Exports.get("sixski-admin", "api"); return !!(h && h.rankOf(player)); } catch { return false; }
}
function pointAdmin(player, cmd, message, args) {
  if (!isStaff(player)) { say(player, `/${cmd}: ใช้ได้เฉพาะแอดมินค่ะ`); return; }
  const words = Array.isArray(args) ? args : String(message || "").trim().split(/\s+/).slice(1);
  const arg = String(words[0] || "");
  if (cmd === "pointscan") startScan(player, arg.toLowerCase());
  else if (cmd === "pointshow") showScan(player, arg);
  else if (cmd === "pointspeed") {
    const v = Number(arg);
    if (!arg || !(v >= 0.01 && v <= 3)) { say(player, "/pointspeed ตามด้วยเลข 0.01 ถึง 3 เช่น /pointspeed 0.5 (1 = ความเร็วปกติ)"); return; }
    send(player, "pkemote:pointspeed", { rate: v });
    say(player, `ความเร็วท่าชี้ในเครื่องเรา = ${v} · กด B ค้างดูได้เลย (ออกเกมแล้วกลับเป็นค่าเดิม)`);
  } else {
    say(player, `/pointprobe: Portkey_Emote v${VERSION}`);
    for (const l of chunkList("ฝั่งเซิร์ฟ: คำสั่งเกี่ยวกับไม้ / หยุดท่า", methodsOf(player).filter((n) => /wand|weapon|holster|stow|sheath|clip|montage|pause|freeze/i.test(n)))) say(player, l);
    send(player, "pkemote:pointprobe", {});
  }
}
Events.on("chatCommand", (player, message, command, args) => {
  const c = String(command || "").toLowerCase();
  if (c === "emote") { for (const line of statusLines()) say(player, line); send(player, "pkemote:status", {}); return; }
  if (c === "pointcheck") { say(player, `/pointcheck: Portkey_Emote v${VERSION}`); send(player, "pkemote:pointcheck", {}); return; }
  if (c === "pointscan" || c === "pointshow" || c === "pointspeed" || c === "pointprobe") { pointAdmin(player, c, message, args); return; }
  if (c === "emoteprobe") startProbe(player);
  if (c === "emoteprobe2") startProbe2(player);
  if (c === "emoteprobe3") startProbe3(player);
  if (c === "emotepvoff") { say(player, "/emotepvoff: สั่งปิดตัวโคลนในเครื่องเราแล้ว ผลจะขึ้นในแชทค่ะ"); send(player, "pkemote:pvoff", {}); }
  if (c === "emoteprobe4") startProbe4(player);
});

// ---------------------------------------------------------------------
// v1.3.3 คำสั่งแชท /emoteprobe: ลองว่าเกมทำ "ตัวเราจิ๋วโชว์ท่า" ได้ไหม
//   เสกตัวละครชั่วคราวหน้าเรา 1.5 ม. → ลองย่อ 50% · คัดลอกหน้าตาเรา · เล่นท่า → ตอบผลในแชท → ลบทิ้งใน 10 วิ
//   คนอื่นเห็นตัวลองด้วย · ใช้ได้ทีละคน (ทั้งเซิร์ฟ)
// ---------------------------------------------------------------------
const PROBE_MODEL = "T3TownspersonMale3";        // ตัวที่ Portkey_School เสกได้จริง
const PROBE_LIFE_MS = 10000;
const PROBE_FRONT_CM = 150;
const PROBE_SCALE = 0.5;
const PROBE_TRY = {
  scale: ["setScale", "setSize", "setActorScale"],
  look: ["setLook", "applyLook", "setAppearance", "copyLook"],
  clip: ["playClip", "playAnimation", "playAnim", "playMontage", "playEmote"],
};
const PROBE_ONLY_ME = /visib|owner|showto|hidefrom|streamto|private|virtualworld/i;
let probe = null;   // { key, obj, api, timer }

function probePos(player) {
  let loc = null, p = null;
  try { loc = typeof player.location === "function" ? player.location() : null; } catch { loc = null; }
  try { p = player.position; } catch { p = null; }
  const src = p && typeof p.x === "number" ? p : loc;
  if (!src || typeof src.x !== "number") return null;
  return { x: src.x, y: src.y, z: src.z, yaw: Number((loc && loc.yaw) ?? src.yaw) || 0, areaId: (loc && loc.areaId) || "" };
}
/** ชื่อคำสั่ง (function) ทั้งหมดของวัตถุ รวมที่สืบทอดมา (ไม่นับคำสั่งพื้นฐานที่ทุกวัตถุมี) */
const BASE_NAMES = new Set([...Object.getOwnPropertyNames(Object.prototype), ...Object.getOwnPropertyNames(Function.prototype)]);
function methodsOf(o) {
  const out = new Set();
  for (let cur = o; cur && Object.getPrototypeOf(cur) !== null; cur = Object.getPrototypeOf(cur)) {
    let names = [];
    try { names = Object.getOwnPropertyNames(cur); } catch { names = []; }
    for (const n of names) {
      if (BASE_NAMES.has(n) || n.startsWith("__")) continue;
      try { if (typeof o[n] === "function") out.add(n); } catch { /* อ่านไม่ได้ */ }
    }
  }
  return [...out].sort();
}
const errText = (e) => String((e && e.message) || e || "?").slice(0, 120);
/** ลองคำสั่งชื่อแรกที่มี: { name, ok, err } · ไม่มีสักชื่อ = null */
function tryFirst(o, names, args) {
  for (const n of names) {
    let fn = null;
    try { fn = o && o[n]; } catch { fn = null; }
    if (typeof fn !== "function") continue;
    try { const r = fn.apply(o, args); return { name: n, ok: r !== false }; } catch (e) { return { name: n, ok: false, err: errText(e) }; }
  }
  return null;
}
function tryLine(label, r) {
  if (!r) return `${label}: ✖ ไม่มีคำสั่ง`;
  return `${label}: ${r.ok ? "✔ สั่งได้" : "✖ สั่งแล้ว error"} (${r.name}${r.err ? ": " + r.err : ""})`;
}
/** แบ่งรายชื่อยาวเป็นหลายบรรทัดแชท */
function chunkList(head, items, width = 220) {
  if (!items.length) return [`${head}: (ไม่มี)`];
  const lines = []; let cur = `${head}: `;
  for (const it of items) {
    if (cur.length + it.length + 2 > width && cur.length > head.length + 2) { lines.push(cur.replace(/, $/, "")); cur = "  "; }
    cur += it + ", ";
  }
  lines.push(cur.replace(/, $/, ""));
  return lines;
}
function probeClip() {
  const e = emotes.list.find((x) => x.id === "eat20") || emotes.list.find((x) => x.cat === "eat") || emotes.list[0];
  return e ? e.path : "";
}
function spawnProbe(key, at) {
  const errs = [];
  if (typeof Character !== "undefined" && Character && typeof Character.create === "function") {
    try {
      if (typeof Character.isAllowed === "function" && !Character.isAllowed(PROBE_MODEL)) throw new Error(`${PROBE_MODEL} ไม่อยู่ในรายชื่อที่เสกได้`);
      try { Character.destroy(key); } catch { /* ยังไม่มี */ }
      const o = Character.create(key, PROBE_MODEL, { x: at.x, y: at.y, z: at.z, yaw: at.yaw });
      if (o) return { obj: o, api: "Character" };
      errs.push("Character: ไม่ได้ตัวกลับมา");
    } catch (e) { errs.push("Character: " + errText(e)); }
  }
  if (typeof NPC !== "undefined" && NPC && typeof NPC.create === "function") {
    try {
      const o = NPC.create(PROBE_MODEL, { x: at.x, y: at.y, z: at.z, yaw: at.yaw, disposition: "friendly" });
      if (o) return { obj: o, api: "NPC" };
      errs.push("NPC: ไม่ได้ตัวกลับมา");
    } catch (e) { errs.push("NPC: " + errText(e)); }
  }
  return { obj: null, errs: errs.length ? errs : ["เซิร์ฟไม่มี Character.create หรือ NPC.create"] };
}
function endProbe() {
  if (!probe) return;
  const p = probe; probe = null;
  try { clearTimeout(p.timer); } catch { /* ไม่เป็นไร */ }
  let gone = false;
  if (p.api === "Character") { try { Character.destroy(p.key); gone = true; } catch { gone = false; } }
  if (!gone) for (const m of ["destroy", "despawn", "remove"]) { try { if (typeof p.obj[m] === "function") { p.obj[m](); break; } } catch { /* ลองอันถัดไป */ } }
}
function startProbe(player) {
  if (probe) { say(player, "/emoteprobe: มีคนกำลังลองอยู่ รอ 10 วินาทีแล้วลองใหม่นะคะ"); return; }
  const me = probePos(player);
  if (!me) { say(player, "/emoteprobe: อ่านตำแหน่งตัวเราไม่ได้ ลองเดินสักนิดแล้วพิมพ์ใหม่"); return; }
  const rad = me.yaw * Math.PI / 180;
  const at = { x: me.x + Math.cos(rad) * PROBE_FRONT_CM, y: me.y + Math.sin(rad) * PROBE_FRONT_CM, z: me.z, yaw: (me.yaw + 180) % 360 };
  const key = `${RES}-probe`;
  const lines = [`/emoteprobe (Portkey_Emote v${VERSION}) ลองเสกตัวจิ๋วหน้าเรา ${PROBE_FRONT_CM / 100} ม.`];
  const s = spawnProbe(key, at);
  if (!s.obj) {
    lines.push("1. เสกตัวลอง: ✖ ไม่ได้ · " + s.errs.join(" · "));
    for (const l of lines) say(player, l);
    return;
  }
  probe = { key, obj: s.obj, api: s.api, timer: null };
  probe.timer = setTimeout(endProbe, PROBE_LIFE_MS);
  try { if (me.areaId && me.areaId !== "Overland" && typeof s.obj.setVirtualWorld === "function") s.obj.setVirtualWorld(0, me.areaId); } catch { /* ไม่เป็นไร */ }
  lines.push(`1. เสกตัวลอง: ✔ ได้ (${s.api}.create, ${PROBE_MODEL})`);
  lines.push(tryLine(`2. ย่อเหลือ ${PROBE_SCALE * 100}%`, tryFirst(s.obj, PROBE_TRY.scale, [PROBE_SCALE])));
  let look = null, lookErr = "";
  try { look = typeof player.getLook === "function" ? player.getLook() : null; if (typeof player.getLook !== "function") lookErr = "ตัวเราไม่มี getLook"; } catch (e) { lookErr = errText(e); }
  if (!look) lines.push(`3. คัดลอกหน้าตาเรา: ✖ อ่านหน้าตาเราไม่ได้ (${lookErr || "getLook ไม่ส่งค่ากลับ"})`);
  else lines.push(tryLine("3. คัดลอกหน้าตาเรา", tryFirst(s.obj, PROBE_TRY.look, [look, () => {}])));
  const clip = probeClip();
  lines.push(tryLine("4. สั่งตัวลองเล่นท่ากิน", clip ? tryFirst(s.obj, PROBE_TRY.clip, [clip, { loop: true }]) : null));
  const all = methodsOf(s.obj);
  const onlyMe = all.filter((n) => PROBE_ONLY_ME.test(n));
  lines.push(onlyMe.length ? `5. ให้เห็นแค่เรา: มีคำสั่งที่น่าจะใช้ได้ ${onlyMe.join(", ")}` : "5. ให้เห็นแค่เรา: ✖ ไม่เจอคำสั่งที่น่าจะใช้ได้");
  lines.push(...chunkList(`คำสั่งทั้งหมดของตัวลอง (${all.length})`, all));
  lines.push(...chunkList("คำสั่งเกี่ยวกับหน้าตาของตัวเรา", methodsOf(player).filter((n) => /look|appear|outfit|gear|model|mesh|clone|copy|scale/i.test(n))));
  lines.push(`ตัวลองจะหายเองใน ${PROBE_LIFE_MS / 1000} วิ · ดูว่าตัวเล็กลง หน้าตาเหมือนเรา และขยับท่ากินไหม แล้วแคปแชทนี้ส่งมานะคะ`);
  for (const l of lines) say(player, l);
  send(player, "pkemote:probe", {});
}
// ผลฝั่งเครื่องผู้เล่น: ระบบในเครื่องที่เสกของได้ และคำสั่งของตัวเราในเครื่อง
Events.onClient("pkemote:probeRes", (player, raw) => {
  let d = raw;
  if (typeof raw === "string") { try { d = JSON.parse(raw); } catch { d = null; } }
  if (!d || typeof d !== "object") return;
  const clean = (a) => (Array.isArray(a) ? a : []).map((x) => String(x).replace(/[^A-Za-z0-9_.$]/g, "").slice(0, 60)).filter(Boolean).slice(0, 80);
  for (const l of chunkList("ในเครื่องเรา: ระบบที่มี create", clean(d.creators))) say(player, l);
  for (const l of chunkList("ในเครื่องเรา: คำสั่งตัวเราที่เกี่ยวกับท่า/หน้าตา", clean(d.local))) say(player, l);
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
  endProbe();
  try { admin() && admin().unregisterExtension("emote"); } catch { /* ไม่เป็นไร */ }
  started = false;
});

// ---------------------------------------------------------------------
// v1.3.4 คำสั่งแชท /emoteprobe2 (ต่อจาก /emoteprobe)
//   ฝั่งเซิร์ฟ: เสกตัวลอง เล่นท่ากิน แล้วลองสั่ง setVisibleTo ให้เห็นแค่คนพิมพ์ · บอกวิธีเรียก (จำนวนค่าที่ต้องใส่)
//   ฝั่งเครื่องผู้เล่น: บอกวิธีเรียก emotePreview / _ghostLookProbe / _scaleProbe ฯลฯ · ลอง emotePreview ท่ากิน 10 วิ แล้วสั่งหยุด
// ---------------------------------------------------------------------
/** วิธีเรียกคำสั่ง: "ชื่อ(ใส่ N ค่า)" + โค้ดต้นถ้าอ่านได้ (ของเกมจะเป็น [native code]) */
function sigOf(o, name) {
  let fn = null;
  try { fn = o && o[name]; } catch { fn = null; }
  if (typeof fn !== "function") return `${name}: ไม่มี`;
  let src = "";
  try { src = Function.prototype.toString.call(fn).replace(/\s+/g, " ").slice(0, 140); } catch { src = "?"; }
  return `${name}(ใส่ ${fn.length} ค่า) ${src}`;
}
/** ลองเรียกทีละแบบจนกว่าจะไม่ error: { how, err } */
function tryVariants(o, name, variants) {
  let fn = null;
  try { fn = o && o[name]; } catch { fn = null; }
  if (typeof fn !== "function") return { how: null, err: "ไม่มีคำสั่ง" };
  const errs = [];
  for (const [how, args] of variants) {
    try { const r = fn.apply(o, args); if (r === false) { errs.push(`${how}: ได้ false`); continue; } return { how, err: "" }; }
    catch (e) { errs.push(`${how}: ${errText(e)}`); }
  }
  return { how: null, err: errs.join(" · ") };
}
function startProbe2(player) {
  if (probe) { say(player, "/emoteprobe2: มีคนกำลังลองอยู่ รอ 10 วินาทีแล้วลองใหม่นะคะ"); return; }
  const me = probePos(player);
  if (!me) { say(player, "/emoteprobe2: อ่านตำแหน่งตัวเราไม่ได้ ลองเดินสักนิดแล้วพิมพ์ใหม่"); return; }
  const lines = [`/emoteprobe2 (Portkey_Emote v${VERSION}) รอบ 2`];
  if (typeof Character !== "undefined" && Character) {
    lines.push(sigOf(Character, "create"));
    lines.push(...chunkList("คำสั่งของ Character", methodsOf(Character)));
  }
  const rad = me.yaw * Math.PI / 180;
  const at = { x: me.x + Math.cos(rad) * PROBE_FRONT_CM, y: me.y + Math.sin(rad) * PROBE_FRONT_CM, z: me.z, yaw: (me.yaw + 180) % 360 };
  const key = `${RES}-probe`;
  const s = spawnProbe(key, at);
  const clip = probeClip();
  if (!s.obj) lines.push("A. เสกตัวลองฝั่งเซิร์ฟ: ✖ ไม่ได้ · " + s.errs.join(" · "));
  else {
    probe = { key, obj: s.obj, api: s.api, timer: null };
    probe.timer = setTimeout(endProbe, PROBE_LIFE_MS);
    try { if (me.areaId && me.areaId !== "Overland" && typeof s.obj.setVirtualWorld === "function") s.obj.setVirtualWorld(0, me.areaId); } catch { /* ไม่เป็นไร */ }
    try { if (clip && typeof s.obj.playClip === "function") s.obj.playClip(clip, { loop: true }); } catch { /* ไม่เป็นไร */ }
    lines.push(`A. เสกตัวลองฝั่งเซิร์ฟ: ✔ ได้ (${s.api}) กำลังเล่นท่ากิน`);
    lines.push("   " + sigOf(s.obj, "setVisibleTo"));
    lines.push("   " + sigOf(s.obj, "setVirtualWorld"));
    lines.push("   " + sigOf(s.obj, "playClip"));
    const v = tryVariants(s.obj, "setVisibleTo", [
      ["[ตัวเรา]", [[player]]], ["ตัวเรา", [player]], ["[id ตัวเรา]", [[player.id]]], ["id ตัวเรา", [player.id]],
    ]);
    lines.push(v.how
      ? `B. ซ่อนตัวลองจากคนอื่น: ✔ สั่งได้แบบ setVisibleTo(${v.how}) · ให้เพื่อนที่ยืนข้าง ๆ ดูว่ายังเห็นตัวลองไหม`
      : `B. ซ่อนตัวลองจากคนอื่น: ✖ ${v.err}`);
  }
  lines.push("C. กำลังลอง emotePreview ในเครื่องเรา 10 วิ ผลจะขึ้นต่อจากนี้ ดูว่ามีตัวเราจิ๋วหรือตัวโปร่งโผล่ขึ้นมาไหม แล้วแคปส่งมานะคะ");
  for (const l of lines) say(player, l);
  send(player, "pkemote:probe2", { clip, ms: PROBE_LIFE_MS });
}
Events.onClient("pkemote:probe2Res", (player, raw) => {
  let d = raw;
  if (typeof raw === "string") { try { d = JSON.parse(raw); } catch { d = null; } }
  if (!d || typeof d !== "object" || !Array.isArray(d.lines)) return;
  // ข้อความจากเครื่องผู้เล่น: ตัดอักขระควบคุม จำกัดความยาวและจำนวนบรรทัด
  for (const l of d.lines.slice(0, 40)) say(player, String(l).replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, 240));
});

// ---------------------------------------------------------------------
// v1.3.5 คำสั่งแชท /emoteprobe3: ทำในเครื่องผู้เล่นอย่างเดียว (ตัวโคลนเห็นแค่เรา) · ผลส่งกลับทาง pkemote:probe2Res
// ---------------------------------------------------------------------
const probe3At = new Map();   // player.id -> เวลาที่สั่งล่าสุด (กันกดรัว)
function startProbe3(player) {
  const now = Date.now();
  if (now - (probe3At.get(player.id) || 0) < 15000) { say(player, "/emoteprobe3: รอ 15 วินาทีแล้วลองใหม่นะคะ"); return; }
  probe3At.set(player.id, now);
  say(player, `/emoteprobe3 (Portkey_Emote v${VERSION}) รอบ 3: สร้างตัวโคลนเรา → ลองย่อ 50% → ลองเล่นท่ากิน → ลองเปิด emotePreview`);
  say(player, "ดูตัวโคลนว่าเล็กลงไหม ขยับท่ากินไหม และมีอะไรโผล่ขึ้นมาไหม แล้วแคปจอกับแชทส่งมานะคะ (ผลขึ้นใน 2 วิ และอีกครั้งใน 12 วิ)");
  send(player, "pkemote:probe3", { clip: probeClip(), ms: PROBE_LIFE_MS });
}
// v1.4.2 /emoteprobe4: ลองวิธีปิดตัวโคลนทีละแบบในเครื่องผู้เล่น · กันกดรัว 60 วิ (ลองครบใช้เวลาราว 40 วิ)
const probe4At = new Map();
function startProbe4(player) {
  const now = Date.now();
  if (now - (probe4At.get(player.id) || 0) < 60000) { say(player, "/emoteprobe4: กำลังลองอยู่ หรือเพิ่งลองไป รอ 1 นาทีแล้วลองใหม่นะคะ"); return; }
  probe4At.set(player.id, now);
  say(player, `/emoteprobe4 (Portkey_Emote v${VERSION}): ตัวโคลนจะโผล่แล้วลองปิดทีละแบบ ยืนนิ่ง ๆ ดูตัวโคลนไว้นะคะ`);
  send(player, "pkemote:probe4", { clip: probeClip() });
}
Events.on("playerDisconnect", (player) => { if (player) { probe3At.delete(player.id); probe4At.delete(player.id); } });
Events.on("playerDied", (player) => { if (player) send(player, "pkemote:died", {}); });
