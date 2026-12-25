// =====================================================================
// Portkey_Effects (ฝั่งเซิร์ฟเวอร์)  v2.0.0 (ย้ายมา Newportkey)
// 🎬 จัดชุดเอฟเฟกต์: สร้าง "ชุด" ไว้ที่เดียว แล้วระบบอื่น (ฟาร์ม ฯลฯ) เลือกไปใช้
//   ชุด 7 แบบ: 🎞️ ท่าทาง · 🔊 เสียง · ✨ เอฟเฟกต์ · ✋ ของในมือ · 📦 ของโผล่ · 🩸 สถานะ · 🧩 ชุดรวม
// เล่นชุด: Exports.get("Portkey_Effects", "api").play(player, { anim, snd, fx, hand, obj } หรือ { combo }, { at })
//          ชุดสถานะเล่นหลังงานจบ: api.status(player, setId)
// v2.0.0 หน้าแอดมินย้ายจาก F6 (Portkey_Admin) ไปเป็นหน้า 🎬 ชุดเอฟเฟกต์ ในเมนู ADMIN ของ sixski-admin (ปุ่ม Home)
//        ชุดท่าทาง: แต่ละขั้นใส่ 🎞️ ท่า + ✋ ของในมือ + ✨ เอฟเฟกต์ + 🔊 เสียง ได้พร้อมกัน
//        ไอเท็มในกระเป๋าเล่นชุดได้ (ผล "🎬 เล่นชุด" ในคำสั่งคลิกขวาของ Portkey_Bag)
// ต้องมี sixski-admin 1.9.1+ · ท่าทาง/ของในมือ ดึงจาก 📚 คลัง ของ Portkey_Bag 2.0+
// =====================================================================

const fs = require("fs");
const path = require("path");

const RES = "Portkey_Effects";
const VERSION = "2.1.5";

// ---------------------------------------------------------------------
// เชื่อมกับ resource อื่น
// ---------------------------------------------------------------------
// v2.0.0 ไม่จำ api ของ resource อื่นไว้ถาวร: ขอใหม่ทุกครั้ง (ensure ตัวไหนก่อนหลังก็ได้)
const apiOf = (res) => { try { return Exports.get(res, "api") || null; } catch { return null; } };
// v2.0.0 เมนูแอดมิน: หน้า 🎬 ชุดเอฟเฟกต์ ในเมนู ADMIN ของ sixski-admin (แบบเดียวกับหน้า 🌱 ฟาร์ม)
// admin() คืนตัวแปลงที่มีคำสั่งชุดเดียวกับ Portkey_Admin เดิม โค้ดส่วนอื่นจึงแทบไม่ต้องเปลี่ยน
const HOST = "sixski-admin";
const PAGE_ID = "effects";
function host() { const h = apiOf(HOST); return h && typeof h.registerPage === "function" ? h : null; }
const allOnline = () => { try { return PlayerManager.getAll(); } catch { return []; } };
const minis = new Map();      // player.id -> true กำลังยืมจอเมนู ADMIN (🎛️ ตั้งค่าชุดในเกม)
const uiQueue = new Map();    // player.id -> [[event, data]] เหตุการณ์ที่ส่งไม่ทันตอนเมนูปิดอยู่
function miniOff(p, reopen) {
  if (!minis.delete(p.id)) return false;
  try { host() && host().release(p, reopen ? PAGE_ID : undefined); } catch { /* ไม่เป็นไร */ }
  return true;
}
const adapter = {
  can: (p, perm) => { try { return !!(host() && host().can(p, `${RES}.${perm}`)); } catch { return false; } },
  log: (type, actor, target, detail) => { try { host() && host().log(type, actor, target, detail); } catch { /* ไม่เป็นไร */ } },
  online: () => allOnline().map((player) => ({ player })),
  sendToAdminUI(p, event, d) {
    if (minis.has(p.id)) { const q = uiQueue.get(p.id) || []; q.push([event, d]); uiQueue.set(p.id, q.slice(-20)); return; }
    try { host() && host().pageEvent(p, PAGE_ID, event, d); } catch { /* ไม่เป็นไร */ }
  },
  miniDone: (p) => { miniOff(p, true); },
  refreshMenus: () => { try { host() && host().refreshPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } },
  registerPerms(list) { try { host().registerPerms(RES, (list || []).map(([k, l]) => [k, l]), "ชุดเอฟเฟกต์"); } catch (e) { console.warn(`[${RES}] perms: ${e.message}`); } },
  registerExtension(def) {
    const perms = (p) => Object.fromEntries(PERMS.map(([k]) => [k, adapter.can(p, k)]));
    return host().registerPage({
      id: PAGE_ID, name: "ชุดเอฟเฟกต์", resource: RES,
      script: `/${RES}/ui/sixski-bridge.js?v=${VERSION}`, style: `/${RES}/ui/sixski-bridge.css?v=${VERSION}`,
      show: (p) => PERMS.some(([k]) => adapter.can(p, k)),
      state(p) {
        const q = uiQueue.get(p.id) || []; uiQueue.delete(p.id);
        return { ext: def.state(p), perms: perms(p), menuKey: host().menuKey(), events: q };
      },
      act(p, type, d) {
        // 🎛️ ตั้งค่าชุดในเกม: ปิดเมนูชั่วคราว (ต้องใช้เมาส์ในเกม) · ปุ่มเปิดเมนู = ยกเลิก แล้วเปิดหน้านี้กลับมา
        if (type === "__mini") {
          miniOff(p, false);
          minis.set(p.id, true);
          host().hold(p, { onMenuKey: (pl) => { try { def.act(pl, "editStop", {}); } catch { /* ไม่เป็นไร */ } miniOff(pl, true); } });
          return null;
        }
        return def.act(p, String(type || "").replace(/^fxlib\./, ""), d);
      },
    });
  },
  unregisterExtension: () => { try { host() && host().unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } },
};
function admin() { return host() ? adapter : null; }
function bag() { return apiOf("Portkey_Bag"); }
const can = (player, perm) => !!(admin() && admin().can(player, perm));
const log = (type, actor, target, detail) => { try { admin() && admin().log(type, actor, target, detail); } catch { /* ไม่เป็นไร */ } };
function send(player, event, payload) { try { player.emit(event, JSON.stringify(payload)); } catch { /* ออกไปแล้ว */ } }
function onlinePlayers() { try { return admin() ? admin().online().map((x) => x.player) : PlayerManager.getAll(); } catch { return []; } }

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
const SOUND_DIR = path.join(RES_DIR, "ui", "sounds");
function readJson(file, fallback) { try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^﻿/, "")); } catch { return fallback; } }
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file);
}
const SETS_FILE = path.join(DATA_DIR, "sets.json");
let saveTimer = null;
function save() { if (saveTimer) return; saveTimer = setTimeout(() => { saveTimer = null; writeJson(SETS_FILE, data); }, 1000); }
function flush() { if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; } writeJson(SETS_FILE, data); }

// ---------------------------------------------------------------------
// ตัวช่วย
// ---------------------------------------------------------------------
const clone = (o) => JSON.parse(JSON.stringify(o));
const isGamePath = (p) => /^\/Game\/[A-Za-z0-9_\/.\-]+$/.test(String(p || "")) && !String(p).includes("..");
const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const int = (v, lo, hi, d) => Math.round(num(v, lo, hi, d));
const str = (v, n) => String(v ?? "").trim().slice(0, n);
const shortPath = (p) => String(p || "").split("/").pop().split(".")[0];
let idSeq = 0;
const newId = (k) => `${k}${Date.now().toString(36)}${(idSeq++ % 1296).toString(36)}`;
const isSound = (f) => /^[A-Za-z0-9_\-]{1,60}\.(mp3|ogg|wav)$/i.test(String(f || ""));

// ---------------------------------------------------------------------
// ชนิดของชุด
// ---------------------------------------------------------------------
const KINDS = {
  anim: { th: "ท่าทาง", max: 6 },
  snd: { th: "เสียง", max: 8 },
  fx: { th: "เอฟเฟกต์", max: 8 },
  hand: { th: "ของในมือ", max: 2 },
  st: { th: "สถานะ", max: 8 },
  obj: { th: "ของโผล่", max: 4 },     // v1.3.0 โมเดล SM_ / Blueprint BP_ โผล่ในโลกแป๊บหนึ่งแล้วหาย
  combo: { th: "ชุดรวม", max: 6 },    // v1.3.0 รวมชุดหลายแบบเป็นชุดเดียว
};
const MOVES = ["still", "bob", "spin", "tilt", "grow"];   // นิ่ง · ลอยขึ้นลง · หมุน · เอียงหัวลง (แบบบัว) · โผล่ขึ้นจากพื้น
const MOVE_AMT = { still: 0, bob: 5, spin: 90, tilt: 35, grow: 60 };   // ซม. · องศา/วิ · องศา · ซม.
const COMBO_KINDS = ["anim", "snd", "fx", "hand", "obj", "st"];
const LIB_PRE = "lib:", LIB_SEC = 3;   // v2.1.0
const LIB_KINDS = ["anim", "snd", "fx", "hand"];
function libOk(kind, v) {
  if (!LIB_KINDS.includes(kind) || !v) return false;
  if (kind === "snd") return isSound(v);
  return typeof v === "string" && v.length <= 300 && isGamePath(v);
}
const isBp = (p) => /\/BP_[^/]*$/.test(String(p || "")) || /_C$/.test(String(p || ""));
const ang = (v, lim) => num(v, -lim, lim, 0);
const ST_KINDS = ["anim", "hp", "blur", "shake", "msg"];   // 🎞️ เล่นท่า · 💔 ลดเลือด · 🌀 จอมัว · 📳 จอสั่น · 💬 ข้อความ
const HANDS = ["r", "l", "both"];
const SOCKET = { r: "SKT_RightHandSocket", l: "SKT_LeftHandSocket", both: "SKT_RightHandSocket" };

function cleanItem(kind, x) {
  x = x || {};
  const d = num(x.d, 0, 15, 0);
  if (kind === "anim") {
    // v2.0.0 แต่ละขั้นซ้อน ✋ ของในมือ · ✨ เอฟเฟกต์ · 🔊 เสียง ได้ (ไม่ใส่ก็ได้)
    const it = { clip: isGamePath(x.clip) ? x.clip : "", sec: num(x.sec, 0.2, 15, 2), loop: int(x.loop, 1, 5, 1), d };
    if (isGamePath(x.prop)) Object.assign(it, { prop: x.prop, hand: x.hand === "l" ? "l" : "r" });
    if (isGamePath(x.fx)) Object.assign(it, { fx: x.fx, fxScale: num(x.fxScale, 0.1, 5, 1), fxWhere: x.fxWhere === "front" ? "front" : "me" });
    if (isSound(x.snd)) Object.assign(it, { snd: x.snd, vol: int(x.vol, 0, 100, 70) });
    return it;
  }
  if (kind === "snd") { const from = num(x.from, 0, 60, 0); return { file: isSound(x.file) ? x.file : "", vol: int(x.vol, 0, 100, 70), from, to: Math.max(0, num(x.to, 0, 60, 0)), d }; }
  if (kind === "fx") {
    const it = { path: isGamePath(x.path) ? x.path : "", scale: num(x.scale, 0.1, 5, 1), sec: num(x.sec, 0.3, 15, 2), where: x.where === "front" ? "front" : x.where === "spot" ? "spot" : "me", d };
    if (x.yaw || x.pitch) Object.assign(it, { yaw: ang(x.yaw, 180), pitch: ang(x.pitch, 90) });   // v1.3.0 หมุนเอฟเฟกต์ (วงแหวน 2 แกน)
    return it;
  }
  if (kind === "obj") {
    const model = isGamePath(x.model) ? x.model : "", move = MOVES.includes(x.move) ? x.move : "still";
    return {
      model, bp: isBp(model), where: x.where === "front" ? "front" : x.where === "spot" ? "spot" : "me",
      f: num(x.f, -500, 1000, 0), u: num(x.u, -300, 500, 0), yaw: ang(x.yaw, 180), pitch: ang(x.pitch, 90),
      scale: num(x.scale, 0.05, 10, 1), sec: num(x.sec, 0.3, 60, 3), d, move, amt: num(x.amt, 0, 720, MOVE_AMT[move]),
      att: (Array.isArray(x.att) ? x.att : []).slice(0, 3).map(cleanAtt).filter(Boolean),
    };
  }
  if (kind === "combo") {   // v2.1.0 id "lib:<ของในคลัง>" = เลือกจาก 📚 คลังตรงๆ ไม่ต้องสร้างชุดก่อน
    const k = COMBO_KINDS.includes(x.k) ? x.k : "snd", id = String(x.id || "");
    const out = { k, id: id.startsWith(LIB_PRE) ? (libOk(k, id.slice(LIB_PRE.length)) ? id : "") : str(id, 40), d };
    // v2.1.1 ✋ ของในมือจากคลัง: เลือกมือได้ · "" = ตามคลัง (มือ/ตำแหน่ง/ท่าถือที่เก็บไว้ใน 📚 คลังของ Portkey_Bag)
    if (k === "hand" && out.id.startsWith(LIB_PRE)) out.hand = HANDS.includes(x.hand) ? x.hand : "";
    return out;
  }
  if (kind === "hand") {
    const it = { prop: isGamePath(x.prop) ? x.prop : "", hand: HANDS.includes(x.hand) ? x.hand : "r", scale: num(x.scale, 0.1, 5, 1), sec: num(x.sec, 0.3, 30, 3), d };
    // v1.2.0 ปรับการถือเฉพาะชุดนี้ (ไม่ตั้ง = ใช้ค่าจาก 📚 คลังหลักของ Portkey_Bag)
    if (x.own) Object.assign(it, { own: true, ox: num(x.ox, -50, 50, 0), oy: num(x.oy, -50, 50, 0), rp: num(x.rp, -180, 180, 0), ry: num(x.ry, -180, 180, 0) });
    return it;
  }
  // st
  const k = ST_KINDS.includes(x.k) ? x.k : "msg";
  const v = k === "msg" ? str(x.v, 80) : k === "anim" ? str(x.v, 40) : num(x.v, 0, k === "hp" ? 1000 : 15, k === "hp" ? 10 : 2);
  return { k, v, d };
}
// v1.3.0 ของที่ติดไปกับของโผล่: ✨ เอฟเฟกต์ (ขยับตามของ) หรือ 🔊 เสียง (ดังจากตำแหน่งของ)
function cleanAtt(a) {
  if (!a) return null;
  const d = num(a.d, 0, 60, 0);
  if (a.t === "snd") return { t: "snd", file: isSound(a.file) ? a.file : "", vol: int(a.vol, 0, 100, 70), d };
  return { t: "fx", path: isGamePath(a.path) ? a.path : "", scale: num(a.scale, 0.1, 5, 1), fo: num(a.fo, -300, 300, 0), fr: num(a.fr, -300, 300, 0), fu: num(a.fu, -300, 300, 0), yaw: ang(a.yaw, 180), pitch: ang(a.pitch, 90), d };
}
function cleanSet(kind, p, prev) {
  const s = prev ? clone(prev) : { id: newId(kind[0]) };
  p = p || {};
  if (p.name !== undefined) s.name = str(p.name, 40) || s.name || `ชุด${KINDS[kind].th}ใหม่`;
  if (p.auto !== undefined) s.auto = !!p.auto;
  if (Array.isArray(p.items)) s.items = p.items.slice(0, KINDS[kind].max).map((x) => cleanItem(kind, x));
  if (kind === "snd") {
    if (p.hear !== undefined) s.hear = p.hear === "near" ? "near" : "me";
    if (p.range !== undefined) s.range = int(p.range, 1, 100, 15);
  }
  if (kind === "st") {
    if (p.chance !== undefined) s.chance = int(p.chance, 0, 100, 100);
    if (p.noDie !== undefined) s.noDie = !!p.noDie;
    if (p.guard !== undefined) s.guard = str(p.guard, 40);
  }
  const defs = { name: `ชุด${KINDS[kind].th}ใหม่`, items: [] };
  if (kind === "anim") defs.auto = true;
  if (kind === "snd") Object.assign(defs, { hear: "me", range: 15 });
  if (kind === "st") Object.assign(defs, { chance: 100, noDie: true, guard: "" });
  for (const [k, v] of Object.entries(defs)) if (s[k] === undefined) s[k] = clone(v);
  if (kind === "hand") {   // ถือได้สูงสุด 2 ชิ้น (ซ้าย + ขวา) หรือ 1 ชิ้นแบบถือ 2 มือ
    if (s.items.some((x) => x.hand === "both")) s.items = s.items.filter((x) => x.hand === "both").slice(0, 1);
    else { const seen = new Set(); s.items = s.items.filter((x) => (seen.has(x.hand) ? false : seen.add(x.hand))); }
  }
  if (kind === "combo") { const seen = new Set(); s.items = s.items.filter((x) => (seen.has(x.k) ? false : seen.add(x.k))); }
  if (kind === "anim" && s.auto) s.name = autoName(s) || s.name;
  return s;
}
function autoName(s) {
  const lib = libList("anims");
  const props = libList("props");
  const nm = (l, p) => { const e = l.find((y) => y.path === p); return e ? e.name : shortPath(p); };
  return (s.items || []).filter((x) => x.clip || x.prop).map((x) => [x.clip ? nm(lib, x.clip) : "", x.prop ? nm(props, x.prop) : ""].filter(Boolean).join(" + ")).join(" › ").slice(0, 40);
}
/** ยาวทั้งชุดกี่วินาที (เวลาเริ่ม + เล่นนาน) */
function setLength(kind, s) {
  if (!s) return 0;
  let end = 0;
  if (kind === "anim") { let t = 0; for (const x of s.items) { t += x.d + x.sec * x.loop; } return t; }
  if (kind === "combo") { for (const x of s.items) if (x.k !== "st") end = Math.max(end, x.d + setLength(x.k, setById(x.k, x.id))); return end; }
  for (const x of s.items) {
    const dur = kind === "snd" ? (x.to > x.from ? x.to - x.from : 1.5) : kind === "st" ? (x.k === "blur" || x.k === "shake" ? Number(x.v) || 1 : 1) : x.sec || 1;
    end = Math.max(end, x.d + dur);
  }
  return end;
}

// ---------------------------------------------------------------------
// ข้อมูล + ชุดตัวอย่าง (สร้างครั้งแรก)
// ---------------------------------------------------------------------
const data = readJson(SETS_FILE, null) || { version: VERSION, anim: [], snd: [], fx: [], hand: [], st: [], obj: [], combo: [], starters: false };
for (const k of Object.keys(KINDS)) data[k] = (Array.isArray(data[k]) ? data[k] : []).map((s) => { const c = cleanSet(k, s, s); c.id = s.id || c.id; return c; });
const STARTER_SOUNDS = [
  ["leaves", "🍃 ใบไม้เสียดสี"], ["dig", "🟫 ขุดดิน"], ["ding", "🔔 ติ๊ง (ได้ของ)"], ["pop", "🫧 ป๊อป"], ["water", "💧 น้ำไหล"],
  ["drip", "💧 น้ำหยด"], ["sparkle", "✨ ประกายวิ้ง"], ["chime", "🎐 กระดิ่งเวทมนตร์"], ["scream", "😱 กรีดร้อง (แมนเดรก)"], ["bite", "🦷 งับ"], ["fish-splash-small", "🐟 ปลากระโดดน้ำ (เล็ก)"], ["fish-splash", "🐟 ปลากระโดดน้ำ (กลาง)"], ["fish-splash-big", "🐟 ปลากระโดดน้ำ (ใหญ่)"],
];
function addStarters() {
  if (data.starters) return;
  data.starters = true;
  const S = (kind, p) => data[kind].push(cleanSet(kind, p));
  S("snd", { name: "🍃 เก็บเกี่ยว (ใบไม้ + ติ๊ง)", items: [{ file: "leaves.mp3", vol: 60, d: 0 }, { file: "ding.mp3", vol: 70, d: 2.6 }] });
  S("snd", { name: "😱 แมนเดรกกรีดร้อง", hear: "near", range: 15, items: [{ file: "leaves.mp3", vol: 50, d: 0 }, { file: "scream.mp3", vol: 85, d: 2.2 }] });
  S("snd", { name: "💧 รดน้ำ", items: [{ file: "water.mp3", vol: 60, d: 0 }] });
  S("snd", { name: "✨ ปลูกเสร็จ", items: [{ file: "pop.mp3", vol: 70, d: 0 }, { file: "sparkle.mp3", vol: 55, d: 0.2 }] });
  S("snd", { name: "🦷 โดนกัด", items: [{ file: "bite.mp3", vol: 80, d: 0 }] });
  S("st", { name: "😱 แมนเดรกกรีดใส่หู", chance: 30, noDie: true, guard: "", items: [{ k: "msg", v: "หูอื้อ! แมนเดรกกรีดร้องใส่หู", d: 0 }, { k: "blur", v: 3, d: 0 }, { k: "shake", v: 1.5, d: 0 }] });
  S("st", { name: "🦷 โดนกัดมือ", chance: 25, noDie: true, guard: "", items: [{ k: "msg", v: "โอ๊ย! โดนกัดมือ", d: 0 }, { k: "hp", v: 15, d: 0 }, { k: "shake", v: 0.8, d: 0 }] });
  save();
}
/** ชุดเอฟเฟกต์ตัวอย่าง: เลือกจากเอฟเฟกต์ของเกมตามชื่อ (ทำได้เมื่อเกมบอกรายการเอฟเฟกต์แล้ว) */
function addFxStarters() {
  if (data.fxStarters) return;
  const list = fxCatalog(); if (!list.length) return;
  data.fxStarters = true;
  const pick = (re) => { const x = list.find((y) => re.test(`${y.name} ${y.path}`)); return x ? x.path : ""; };
  const sp = pick(/sparkle|glitter|twinkle/i) || pick(/magic/i), glow = pick(/glow|aura/i), dust = pick(/dust|dirt|soil/i);
  const S = (name, items) => { if (items.every((x) => x.path)) data.fx.push(cleanSet("fx", { name, items })); };
  S("✨ ประกายตอนเก็บ", [{ path: sp, scale: 1, sec: 2, where: "spot", d: 2.4 }]);
  if (glow) S("🌟 เรืองแสงทอง", [{ path: glow, scale: 1, sec: 3, where: "spot", d: 0 }]);
  if (dust) S("🟫 ฝุ่นดินตอนขุด", [{ path: dust, scale: 0.8, sec: 1.5, where: "spot", d: 0.3 }]);
  save();
}

// ---------------------------------------------------------------------
// รายการให้เลือก (ท่า/ของในมือ จากคลังของเซิร์ฟ · เอฟเฟกต์ของเกม · ไฟล์เสียง)
// ---------------------------------------------------------------------
function libList(kind) { try { const l = bag() ? bag().library() : null; return ((l && l[kind]) || []).filter((x) => isGamePath(x.path)).map((x) => ({ name: String(x.name || shortPath(x.path)), path: x.path, cat: x.cat || "", pose: isGamePath(x.pose) ? x.pose : "" })); } catch { return []; } }
const fxOk = () => typeof Fx !== "undefined" && Fx && typeof Fx.create === "function";
let fxCache = null;
function fxCatalog() {
  if (fxCache && fxCache.length) return fxCache;
  const out = [];
  try {
    const raw = fxOk() && typeof Fx.catalog === "function" ? Fx.catalog() : null;
    const push = (cat, x) => { if (!x) return; const p = typeof x === "string" ? x : x.path || x.asset || ""; if (!isGamePath(p)) return; out.push({ cat: String(cat || x.category || x.cat || "other").toLowerCase(), name: String((typeof x === "object" && (x.name || x.label)) || shortPath(p)), path: p }); };
    const walk = (cat, v) => { if (Array.isArray(v)) v.forEach((x) => (x && (x.items || x.effects) ? walk(x.category || x.name || cat, x.items || x.effects) : push(cat, x))); else if (v && typeof v === "object") { if (v.path) push(cat, v); else for (const [k, x] of Object.entries(v)) walk(k, x); } };
    walk("", raw);
  } catch (e) { console.warn(`[${RES}] Fx.catalog failed: ${e.message}`); }
  fxCache = out;
  return out;
}
function soundList() {
  const out = [];
  let files = [];
  try { files = fs.readdirSync(SOUND_DIR).filter(isSound); } catch { files = []; }
  for (const [id, th] of STARTER_SOUNDS) if (files.includes(`${id}.mp3`)) out.push({ file: `${id}.mp3`, name: th, starter: true });
  for (const f of files) if (!out.some((x) => x.file === f)) out.push({ file: f, name: `📁 ${f}`, starter: false });
  return out;
}

// ---------------------------------------------------------------------
// เล่นชุด
// ---------------------------------------------------------------------
// v2.1.0 ชุดรวมเลือกของจาก 📚 คลังได้เลย = ชุดชั่วคราว 1 ชิ้น ค่าตั้งต้น
function libSet(kind, v) {
  if (!libOk(kind, v)) return null;
  const items = kind === "snd" ? [{ file: v, vol: 70, from: 0, to: 0, d: 0 }]
    : kind === "fx" ? [{ path: v, scale: 1, sec: 2, where: "me", d: 0 }]
    : kind === "anim" ? [{ clip: v, sec: LIB_SEC, loop: 1, d: 0 }]
    : [{ prop: v, hand: "", lib: true, scale: 1, sec: LIB_SEC, d: 0 }];   // v2.1.1 hand "" = ตามคลัง
  return { id: LIB_PRE + v, name: v, items, ...(kind === "snd" ? { hear: "me", range: 15 } : {}) };
}
const setById = (kind, id) => {
  if (!KINDS[kind] || !id) return null;
  if (String(id).startsWith(LIB_PRE)) return libSet(kind, String(id).slice(LIB_PRE.length));
  return data[kind].find((s) => s.id === id) || null;
};
function posOf(player) {
  let loc = null, p = null;
  try { loc = player.location(); } catch { /* ยังไม่พร้อม */ }
  try { p = player.position; } catch { /* ยังไม่พร้อม */ }
  const src = p || loc;
  if (!src || typeof src.x !== "number") return null;
  return { x: src.x, y: src.y, z: src.z, yaw: (loc && loc.yaw) || 0, areaId: (loc && loc.areaId) || "Overland" };
}
const running = new Map();   // player.id -> { timers: [], fx: [], prop: bool, objs: [{ key, tick }] }
function runOf(player) { let r = running.get(player.id); if (!r) { r = { timers: [], fx: [], prop: false, objs: [] }; running.set(player.id, r); } return r; }
function later(player, sec, fn) { const r = runOf(player); const t = setTimeout(() => { r.timers = r.timers.filter((x) => x !== t); try { fn(); } catch { /* ออกไปแล้ว */ } }, Math.max(0, sec) * 1000); r.timers.push(t); }
let fxSeq = 0;
const vec3 = (x, y, z) => { try { if (typeof Vector3 === "function") return new Vector3(x, y, z); } catch { /* ใช้แบบ object */ } return { x, y, z }; };
/** จุดที่ของ/เอฟเฟกต์จะขึ้น: me = ที่ตัวเรา · front = ตรงหน้า 90 ซม. · spot = ตรงจุด (เช่น กระถาง) */
function baseAt(player, where, spot) {
  const me = posOf(player); if (!me && !spot) return null;
  let at = spot && where === "spot" ? { ...spot, yaw: me ? me.yaw : spot.yaw || 0 } : me || spot;
  if (where === "front" && me) { const yaw = (me.yaw * Math.PI) / 180; at = { ...me, x: me.x + Math.cos(yaw) * 90, y: me.y + Math.sin(yaw) * 90 }; }
  return { x: at.x, y: at.y, z: at.z, yaw: at.yaw || 0, areaId: at.areaId || "Overland" };
}
function fxPose(player, it, spot) {
  const at = baseAt(player, it.where, spot); if (!at) return null;
  return { ...at, yaw: at.yaw + (it.yaw || 0), pitch: it.pitch || 0 };
}
function makeFx(key, path, P, scale, ttl) {
  if (!fxOk() || !path || !P) return false;
  try {
    const e = Fx.create(key, path, { x: P.x, y: P.y, z: P.z, yaw: P.yaw || 0, ...(P.pitch ? { pitch: P.pitch, roll: 0 } : {}), scale: scale || 1, ttl, streamRange: 15000 });
    if (P.pitch && e) { try { e.rotation = vec3(P.pitch, P.yaw || 0, 0); } catch { /* บางรุ่นเอียงเอฟเฟกต์ไม่ได้ */ } }
    try { if (e && P.areaId && P.areaId !== "Overland" && typeof e.setVirtualWorld === "function") e.setVirtualWorld(0, P.areaId); } catch { /* ไม่เป็นไร */ }
    return true;
  } catch (e) { console.warn(`[${RES}] Fx.create failed: ${e.message}`); return false; }
}
function spawnFx(player, it, spot) {
  if (!fxOk() || !it.path) return;
  const key = `${RES}:fx:${player.id}:${fxSeq++}`;
  if (makeFx(key, it.path, fxPose(player, it, spot), it.scale, it.sec)) runOf(player).fx.push(key);
  later(player, it.sec + 0.2, () => dropFx(player, key));
}
function dropFx(player, key) { try { if (fxOk() && typeof Fx.destroy === "function") Fx.destroy(key); } catch { /* หมดเวลาไปแล้ว */ } const r = running.get(player.id); if (r) r.fx = r.fx.filter((x) => x !== key); }

// ---------------------------------------------------------------------
// v1.3.0 📦 ของโผล่: โมเดล (SM_) หรือ Blueprint (BP_) โผล่ในโลกแป๊บหนึ่ง แล้วหายไปเอง
// ขยับด้วยการส่งตำแหน่ง/องศาใหม่ทุก 0.1 วิ (แบบบัวลอยของฟาร์ม) อาจกระตุกบ้าง
// ---------------------------------------------------------------------
const woOk = () => typeof WorldObject !== "undefined" && WorldObject && typeof WorldObject.create === "function";
let warnedWO = false;
/** ท่าตั้งต้นของของโผล่ { x, y, z, yaw, pitch, areaId } */
function objPose(player, it, spot) {
  const at = baseAt(player, it.where, spot); if (!at) return null;
  const yr = (at.yaw * Math.PI) / 180;
  return { x: at.x + Math.cos(yr) * (it.f || 0), y: at.y + Math.sin(yr) * (it.f || 0), z: at.z + (it.u || 0), yaw: at.yaw + (it.yaw || 0), pitch: it.pitch || 0, areaId: at.areaId };
}
/** ตำแหน่งของเอฟเฟกต์ที่ติดกับของ: fo = หน้า/หลัง · fr = ขวา/ซ้าย · fu = บน/ล่าง (ซม. เทียบกับของ ตามองศาของของ) */
function attPose(P, a) {
  const y = ((P.yaw || 0) * Math.PI) / 180, p = ((P.pitch || 0) * Math.PI) / 180, s = P.scale || 1;
  const fo = (a.fo || 0) * s, fr = (a.fr || 0) * s, fu = (a.fu || 0) * s;
  const xf = fo * Math.cos(p) - fu * Math.sin(p), zf = fo * Math.sin(p) + fu * Math.cos(p);
  return { x: P.x + xf * Math.cos(y) - fr * Math.sin(y), y: P.y + xf * Math.sin(y) + fr * Math.cos(y), z: P.z + zf, yaw: (P.yaw || 0) + (a.yaw || 0), pitch: (P.pitch || 0) + (a.pitch || 0), areaId: P.areaId };
}
function makeObj(key, model, P, scale, ttl) {
  if (!woOk()) { if (!warnedWO) { warnedWO = true; console.error(`[${RES}] WorldObject API not found: ของโผล่ใช้ไม่ได้`); } return null; }
  if (!isGamePath(model) || !P) return null;
  let o = null;
  try { o = WorldObject.create(key, model, { x: P.x, y: P.y, z: P.z, yaw: P.yaw || 0, scale: scale || 1, collision: false, streamRange: 15000, ...(ttl ? { ttl } : {}) }); } catch (e) { console.warn(`[${RES}] cannot place ${model}: ${e.message}`); return null; }
  try { if (o && P.areaId && P.areaId !== "Overland") o.setVirtualWorld(0, P.areaId); } catch { /* ไม่เป็นไร */ }
  if (o && P.pitch) { try { o.rotation = vec3(P.pitch, P.yaw || 0, 0); } catch { /* ไม่เป็นไร */ } }
  return o;
}
const dropObj = (key) => { try { WorldObject.destroy(key); } catch { /* ไม่มีอยู่แล้ว */ } };
let objSeq = 0;
/** ท่าขยับ ณ เวลา e (ms) จากท่าตั้งต้น B */
function movePose(it, B, e, ms) {
  const P = { ...B };
  const amt = Number(it.amt) || 0;
  if (it.move === "bob") P.z = B.z + Math.sin(e / 300) * amt;
  else if (it.move === "spin") P.yaw = B.yaw + (amt * e) / 1000;
  else if (it.move === "tilt") { const k = Math.max(0, Math.min(1, e / 700, (ms - e) / 500)); P.pitch = B.pitch - amt * k; }
  else if (it.move === "grow") { const k = Math.max(0, Math.min(1, e / 800, (ms - e) / 400)); P.z = B.z - (1 - k) * amt; P.k = k; }
  return P;
}
function spawnObj(player, it, spot) {
  if (!it.model) return;
  const B = objPose(player, it, spot); if (!B) return;
  B.scale = it.scale;
  const r = runOf(player), key = `${RES}-obj-${player.id}-${(objSeq++).toString(36)}`, ms = it.sec * 1000;
  const o = makeObj(key, it.model, it.move === "grow" ? { ...B, z: B.z - (it.amt || 0) } : B, it.scale, it.sec + 3);
  if (!o) return;
  const job = { key, fx: new Map(), tick: null, P: B };
  r.objs.push(job);
  // ของที่ติดไปด้วย
  (it.att || []).forEach((a, i) => {
    if (a.t === "snd") { if (a.file) later(player, a.d, () => playSnd(player, { items: [{ file: a.file, vol: a.vol, from: 0, to: 0, d: 0 }], hear: "near", range: 15 }, job.P)); return; }
    if (!a.path) return;
    later(player, a.d, () => { job.fx.set(i, ""); placeAtt(player, job, it, i); });
  });
  if (it.move !== "still") {
    const t0 = Date.now();
    let n = 0, noScale = false;
    job.tick = setInterval(() => {
      const e = Date.now() - t0; if (e > ms) return;
      const P = movePose(it, B, e, ms);
      try {
        o.position = vec3(P.x, P.y, P.z);
        if (it.move === "spin" || it.move === "tilt" || P.pitch) o.rotation = vec3(P.pitch || 0, P.yaw, 0);
        if (it.move === "grow" && !noScale) { try { o.scale = vec3(it.scale * Math.max(0.05, P.k), it.scale * Math.max(0.05, P.k), it.scale * Math.max(0.05, P.k)); } catch { noScale = true; } }
      } catch { clearInterval(job.tick); job.tick = null; return; }
      const moved = Math.abs(P.yaw - job.P.yaw) > 4 || Math.abs((P.pitch || 0) - (job.P.pitch || 0)) > 4 || Math.hypot(P.x - job.P.x, P.y - job.P.y, P.z - job.P.z) > 6;
      job.cur = { ...P, scale: it.scale };
      if (moved && ++n % 4 === 0) { job.P = job.cur; for (const i of job.fx.keys()) placeAtt(player, job, it, i); }
    }, 100);
  }
  later(player, it.sec, () => endObj(player, job));
}
// วาง (หรือวางใหม่) เอฟเฟกต์ที่ติดกับของ ให้ตรงท่าล่าสุดของของ
function placeAtt(player, job, it, i) {
  const a = it.att[i]; if (!a || !a.path || !job.fx.has(i)) return;
  const old = job.fx.get(i), key = `${job.key}-a${i}-${(fxSeq++).toString(36)}`;
  if (makeFx(key, a.path, attPose(job.P, a), a.scale, Math.max(0.3, it.sec))) { job.fx.set(i, key); runOf(player).fx.push(key); }
  if (old) dropFx(player, old);
}
function endObj(player, job) {
  if (job.tick) { clearInterval(job.tick); job.tick = null; }
  for (const k of job.fx.values()) if (k) dropFx(player, k);
  job.fx.clear();
  dropObj(job.key);
  const r = running.get(player.id); if (r) r.objs = r.objs.filter((x) => x !== job);
}

function equip(player, it) {
  // v2.1.1 both = 🙌 สองมือ (ใน Portkey_Bag ชื่อ "b") · "" = ไม่บังคับมือ ใช้มือที่เก็บไว้ในคลัง
  const hand = it.hand === "l" ? "l" : it.hand === "both" ? "b" : it.hand === "" ? "" : "r";
  try {
    const b = bag();
    if (b && typeof b.equip === "function") {   // v1.2.0 ใช้ค่าการถือจาก 📚 คลังหลัก · ชุดที่ปรับเองทับค่านั้น
      const lib = typeof b.holdOf === "function" ? b.holdOf(it.prop) : {};
      const o = { scale: (it.scale && it.scale !== 1) ? it.scale : lib.scale || 1 };
      if (hand) o.hand = hand;
      if (it.own) Object.assign(o, { ox: it.ox || 0, oy: it.oy || 0, rp: it.rp || 0, ry: it.ry || 0 });
      b.equip(player, it.prop, o);
    } else player.equipProp(it.prop, { socket: SOCKET[it.hand || "r"] || SOCKET.r, scale: it.scale || 1 });
    runOf(player).prop = true;
  } catch (e) { console.warn(`[${RES}] equipProp failed: ${e.message}`); }
}
function clearProp(player) { try { player.clearProp(); } catch { /* ไม่เป็นไร */ } const r = running.get(player.id); if (r) r.prop = false; }
function playSnd(player, s, spot) {
  const items = s.items.filter((x) => x.file);
  if (!items.length) return;
  const payload = (vol) => ({ items: items.map((x) => ({ file: x.file, vol: Math.round((x.vol * vol) / 100), from: x.from, to: x.to, d: x.d })) });
  send(player, "pkfx:snd", payload(100));
  if (s.hear !== "near") return;
  const me = spot || posOf(player); if (!me) return;
  const range = (s.range || 15) * 100;
  for (const pl of onlinePlayers()) {
    if (pl === player || pl.id === player.id) continue;
    const p = posOf(pl); if (!p || p.areaId !== me.areaId) continue;
    const dist = Math.hypot(p.x - me.x, p.y - me.y, p.z - me.z);
    if (dist <= range) send(pl, "pkfx:snd", payload(Math.max(10, Math.round(100 * (1 - dist / range)))));
  }
}
/**
 * เล่นชุด: refs = { anim, snd, fx, hand } (id ของชุด) · opts.at = จุดที่เอฟเฟกต์ "ตรงจุด" จะขึ้น (เช่น กระถาง)
 * คืนความยาวรวมเป็นวินาที (ท่า/ของในมือ)
 */
function play(player, refs, opts) {
  refs = refs || {}; opts = opts || {};
  const spot = opts.at || null;
  let len = 0;
  // v1.3.0 🧩 ชุดรวม: เล่นทุกส่วนตามเวลาเริ่มของแต่ละส่วน (ช่องแยกหมวดไม่ถูกใช้)
  const c = setById("combo", refs.combo);
  if (c) {
    for (const x of c.items) {
      if (x.k === "st" || !setById(x.k, x.id)) continue;
      const run = () => play(player, { [x.k]: x.id }, x.hand !== undefined ? { ...opts, libHand: x.hand } : opts);
      if (x.d > 0) later(player, x.d, run); else run();
      len = Math.max(len, x.d + (x.k === "anim" || x.k === "hand" ? setLength(x.k, setById(x.k, x.id)) : 0));
    }
    return len;
  }
  const a = setById("anim", refs.anim);
  if (a && a.items.some((x) => x.clip || x.prop || x.fx || x.snd)) { playAnimSet(player, a, spot); len = Math.max(len, setLength("anim", a)); }
  const h = setById("hand", refs.hand);
  if (h) {
    for (const it of h.items.filter((x) => x.prop)) { later(player, it.d, () => equip(player, it.lib && opts.libHand ? { ...it, hand: opts.libHand } : it)); later(player, it.d + it.sec, () => clearProp(player)); len = Math.max(len, it.d + it.sec); }
    // ไม่มีชุดท่า: ใช้ 🖐️ ท่าตอนถือของชิ้นนั้น (ตั้งใน 📚 คลัง › ✋ ของในมือ) มือจะยกขึ้นมา ของไม่จมตัว
    if (!(a && a.items.some((x) => x.clip))) {
      const props = libList("props"), steps = [];
      for (const it of h.items.filter((x) => x.prop)) { const e = props.find((y) => y.path === it.prop); if (e && e.pose) { steps.push({ clip: e.pose, sec: it.sec, loop: 1, hold: true, d: it.d }); break; } }
      if (steps.length) send(player, "pkfx:anim", { steps });
    }
  }
  const s = setById("snd", refs.snd);
  if (s) playSnd(player, s, spot);
  const f = setById("fx", refs.fx);
  if (f) for (const it of f.items.filter((x) => x.path)) later(player, it.d, () => spawnFx(player, it, spot));
  const o = setById("obj", refs.obj);
  if (o) for (const it of o.items.filter((x) => x.model)) later(player, it.d, () => spawnObj(player, it, spot));
  return len;
}
// v2.0.0 ชุดท่าทาง: ขั้นต่อขั้น · ท่าเล่นที่เครื่องผู้เล่น (pkfx:anim) · ของในมือ/เอฟเฟกต์/เสียงของแต่ละขั้น ตั้งเวลาที่เซิร์ฟ
// ขั้นที่ไม่ใส่ท่าแต่ถือของ = ใช้ 🖐️ ท่าตอนถือของชิ้นนั้นจากคลัง (มือยกขึ้น ของไม่จมตัว)
// ขั้นถัดไปไม่ใส่ของ = ของหายตอนขั้นนั้นเริ่ม · จบชุด = ของหาย
function playAnimSet(player, a, spot) {
  const props = libList("props"), steps = [];
  let t = 0, holding = "";
  for (const x of a.items) {
    t += x.d;
    const dur = x.sec * x.loop, start = t;
    const pose = !x.clip && x.prop ? ((props.find((y) => y.path === x.prop) || {}).pose || "") : "";
    if (x.clip || pose) steps.push({ clip: x.clip || pose, sec: x.sec, loop: x.clip ? x.loop : 1, hold: !x.clip, d: x.d + (steps.length ? 0 : 0), at: start });
    const want = x.prop ? `${x.prop}|${x.hand || "r"}` : "";
    if (want !== holding) {
      const it = x.prop ? { prop: x.prop, hand: x.hand || "r", scale: 1 } : null;
      later(player, start, () => { if (it) { clearProp(player); equip(player, it); } else clearProp(player); });
      holding = want;
    }
    if (x.fx) later(player, start, () => spawnFx(player, { path: x.fx, scale: x.fxScale || 1, sec: Math.max(0.3, dur), where: x.fxWhere === "front" ? "front" : "me" }, spot));
    if (x.snd) later(player, start, () => playSnd(player, { items: [{ file: x.snd, vol: x.vol ?? 70, from: 0, to: 0, d: 0 }], hear: "me" }, spot));
    t += dur;
  }
  if (holding) later(player, t, () => clearProp(player));
  // ท่า: ส่งเป็นลำดับเวลาจริง (d = รอจากจบท่าก่อนหน้า) ให้เครื่องผู้เล่นเล่นต่อกัน
  let prevEnd = 0;
  const out = steps.map((s) => { const d = Math.max(0, s.at - prevEnd); prevEnd = s.at + s.sec * (s.hold ? 1 : s.loop); return { clip: s.clip, sec: s.sec, loop: s.loop, hold: s.hold, d }; });
  if (out.length) send(player, "pkfx:anim", { steps: out });
}
/** หยุดทุกอย่างที่กำลังเล่นของผู้เล่นคนนี้ (เช่น ปล่อยปุ่มเก็บก่อนเสร็จ) */
function stop(player) {
  const r = running.get(player.id);
  if (r) { r.timers.forEach(clearTimeout); r.timers = []; [...r.objs].forEach((j) => endObj(player, j)); [...r.fx].forEach((k) => dropFx(player, k)); if (r.prop) clearProp(player); }
  send(player, "pkfx:stop", {});
}
/** ชุดสถานะ (เล่นหลังงานจบ): สุ่มตามโอกาส · มีของกันในกระเป๋า = ไม่โดน · คืน true ถ้าโดน */
function status(player, id, opts) {
  const cb = setById("combo", id);   // v1.3.0 ส่ง id ของ 🧩 ชุดรวม มาได้ = ใช้ชุดสถานะในชุดรวมนั้น
  if (cb) { const x = cb.items.find((y) => y.k === "st"); return x ? status(player, x.id, opts) : false; }
  const s = setById("st", id); if (!s || !s.items.length) return false;
  if (!(opts && opts.force) && Math.random() * 100 >= s.chance) return false;
  if (s.guard && bag()) { try { if (bag().count(player, s.guard) > 0) { send(player, "pkfx:screen", { items: [{ k: "msg", v: `🧤 ${bag().itemLabel(s.guard)} ช่วยกันไว้ได้`, d: 0 }] }); return false; } } catch { /* ไม่เป็นไร */ } }
  const screen = [];
  for (const it of s.items) {
    if (it.k === "hp") later(player, it.d, () => { const cur = Number(player.health); if (!Number.isFinite(cur)) return; const next = Math.max(s.noDie ? 1 : 0, cur - Number(it.v || 0)); try { player.setHealth(next); } catch { /* ไม่เป็นไร */ } });
    else if (it.k === "anim") later(player, it.d, () => play(player, { anim: it.v }));
    else screen.push(it);
  }
  if (screen.length) send(player, "pkfx:screen", { items: screen });
  return true;
}

// ---------------------------------------------------------------------
// ใครใช้ชุดไหนอยู่ (ระบบอื่นบอกผ่าน registerUsage)
// ---------------------------------------------------------------------
const usageFns = new Map();   // resource -> () => [{ kind, id, where }]
function usageOf() {
  const out = {};
  for (const fn of usageFns.values()) { let list = []; try { list = fn() || []; } catch { list = []; } for (const u of list) { if (!u || !u.id) continue; (out[u.id] = out[u.id] || []).push(String(u.where || "")); } }
  return out;
}

// ---------------------------------------------------------------------
// F6: แท็บ 🎬 คลังเอฟเฟกต์
// ---------------------------------------------------------------------
const PERMS = [["fxLib", "สร้าง / แก้ / ลบชุดเอฟเฟกต์", ["perm:farmManage"]]];
const err = (e) => ({ error: e });
const need = (player) => (can(player, "fxLib") ? null : err("คุณไม่มีสิทธิ์"));
function extState(player) {
  if (!can(player, "fxLib")) return null;
  addFxStarters();
  return {
    version: VERSION, sets: Object.fromEntries(Object.keys(KINDS).map((k) => [k, data[k]])), woOn: woOk(),
    used: usageOf(), lens: Object.fromEntries(Object.keys(KINDS).map((k) => [k, Object.fromEntries(data[k].map((s) => [s.id, Math.round(setLength(k, s) * 10) / 10]))])),
    anims: libList("anims"), props: libList("props"), fx: fxCatalog(), fxOn: fxOk(), sounds: soundList(),
    items: bag() ? bag().items() : [], bagOn: !!bag(),
  };
}
const extActions = {
  setSave(actor, p) {
    const e = need(actor); if (e) return e;
    const kind = String(p.kind || ""); if (!KINDS[kind]) return err("ไม่รู้จักชนิดชุด");
    const prev = p.id ? setById(kind, String(p.id)) : null;
    if (!prev && data[kind].length >= 300) return err("ชุดแบบนี้ได้สูงสุด 300 ชุด");
    const s = cleanSet(kind, p.set || {}, prev);
    if (prev) Object.assign(prev, s); else data[kind].push(s);
    save();
    log("fxLib", actor, null, { [prev ? "update" : "create"]: s.name, kind });
    try { admin().sendToAdminUI(actor, "fx.saved", { kind, id: s.id }); } catch { /* ไม่เป็นไร */ }
    return `${prev ? "บันทึก" : "สร้าง"}ชุด "${s.name}" แล้ว`;
  },
  setCopy(actor, p) {
    const e = need(actor); if (e) return e;
    const kind = String(p.kind || ""), src = setById(kind, String(p.id || "")); if (!src) return err("ไม่พบชุด");
    const cp = cleanSet(kind, { ...clone(src), name: `${src.name} (สำเนา)`.slice(0, 40), auto: false });
    cp.id = newId(kind[0]);
    data[kind].splice(data[kind].indexOf(src) + 1, 0, cp);
    save();
    log("fxLib", actor, null, { copy: src.name, kind });
    try { admin().sendToAdminUI(actor, "fx.saved", { kind, id: cp.id }); } catch { /* ไม่เป็นไร */ }
    return `ทำสำเนา "${src.name}" แล้ว`;
  },
  setDelete(actor, p) {
    const e = need(actor); if (e) return e;
    const kind = String(p.kind || ""), s = setById(kind, String(p.id || "")); if (!s) return err("ไม่พบชุด");
    data[kind] = data[kind].filter((x) => x !== s);
    save();
    log("fxLib", actor, null, { delete: s.name, kind });
    return `ลบชุด "${s.name}" แล้ว · ที่ที่เคยเลือกชุดนี้จะกลับไปเป็น "(ไม่ใช้)"`;
  },
  // ▶ ลองกับตัวเอง (หน้าต่าง F6 ย่อไปชิดขวา) · ส่งชุดที่ยังไม่บันทึกมาลองได้
  setTry(actor, p) {
    const e = need(actor); if (e) return e;
    const kind = String(p.kind || ""); if (!KINDS[kind]) return err("ไม่รู้จักชนิดชุด");
    const s = cleanSet(kind, p.set || {}); s.id = "__try";
    stop(actor);
    const keep = data[kind]; data[kind] = [...keep, s];
    try {
      const me = posOf(actor);
      const spot = me ? { ...me, x: me.x + Math.cos((me.yaw * Math.PI) / 180) * 90, y: me.y + Math.sin((me.yaw * Math.PI) / 180) * 90 } : null;
      if (kind === "st") status(actor, s.id, { force: true });
      else play(actor, { [kind]: s.id }, { at: spot });
      if (kind === "combo") { const x = s.items.find((y) => y.k === "st"); if (x) later(actor, setLength("combo", s) + 0.3, () => status(actor, x.id, { force: true })); }
    } finally { data[kind] = keep; }
    return null;
  },
  stopTry(actor) { stop(actor); return null; },
  // v1.2.0 🎛️ ตั้งค่าชุดในเกม: เปิดแผงขวาในเกม (F6 ย่อ) ปรับทีละชิ้นแล้วลองบนตัวเอง
  editStart(actor, p) {
    const e = need(actor); if (e) return e;
    const kind = String(p.kind || ""); if (!KINDS[kind]) return err("ไม่รู้จักชนิดชุด");
    const s = cleanSet(kind, p.set || {}, p.id ? setById(kind, String(p.id)) : null);
    if (p.id) s.id = String(p.id); else s.id = "";
    editing.set(actor.id, { kind, set: s, i: 0, part: "obj", pv: null });
    sendEdit(actor, kind, s);
    showPreview(actor);
    return null;
  },
  editStop(actor) { closeEdit(actor); return null; },
};
const editing = new Map();   // player.id -> { kind }
function sendEdit(player, kind, s) {
  const names = {}, bagHold = {};
  for (const k of ["anims", "props"]) for (const x of libList(k)) names[x.path] = x.name;
  for (const x of fxCatalog()) names[x.path] = x.name;
  if (kind === "combo") for (const k of COMBO_KINDS) for (const x of data[k]) names[`${k}:${x.id}`] = x.name;
  const b = bag();
  if (kind === "hand" && b && typeof b.holdOf === "function") for (const it of s.items) if (it.prop) { try { bagHold[it.prop] = b.holdOf(it.prop); } catch { /* ไม่เป็นไร */ } }
  const sounds = Object.fromEntries(soundList().map((x) => [x.file, x.name]));
  send(player, "pkfx:edit", { kind, kindTh: KINDS[kind].th, set: s, names, bagHold, sounds });
}
function closeEdit(player) { const ed = editing.get(player.id); if (!ed) return; dropPreview(ed); editing.delete(player.id); stop(player); send(player, "pkfx:edit", { close: true }); }

// v1.3.0 ของตัวอย่างค้างไว้ตอนตั้งค่าในเกม (📦 ของโผล่ · ✨ เอฟเฟกต์) + วงแหวนหมุน 2 แกน
// pv = { obj: key, P, fx: [keys], loop: timer }
function dropPreview(ed) {
  const pv = ed.pv; if (!pv) return;
  if (pv.loop) clearInterval(pv.loop);
  if (pv.back) clearTimeout(pv.back);
  if (pv.obj) dropObj(pv.obj);
  for (const k of pv.fx) { try { Fx.destroy(k); } catch { /* ไม่เป็นไร */ } }
  ed.pv = null;
}
let pvSeq = 0;
function showPreview(player, keepObj) {
  const ed = editing.get(player.id); if (!ed || (ed.kind !== "obj" && ed.kind !== "fx")) return;
  const it = (ed.set.items || [])[ed.i];
  const me = posOf(player);
  const spot = me ? { ...me, x: me.x + Math.cos((me.yaw * Math.PI) / 180) * 90, y: me.y + Math.sin((me.yaw * Math.PI) / 180) * 90 } : null;
  if (!ed.anchor) ed.anchor = { me, spot };   // จำจุดตอนเปิด ของไม่วิ่งตามตัวเวลาเดิน
  const old = ed.pv;
  const same = !!(old && keepObj && it && old.model === it.model && old.scale === it.scale);
  const pv = { obj: same ? old.obj : "", o: same ? old.o : null, model: it ? it.model : "", scale: it ? it.scale : 1, P: null, fx: [], loop: null };
  if (old) { if (old.loop) clearInterval(old.loop); if (old.back) clearTimeout(old.back); if (old.obj && !same) dropObj(old.obj); for (const k of old.fx) { try { Fx.destroy(k); } catch { /* ไม่เป็นไร */ } } }
  ed.pv = pv;
  if (!it) return send(player, "pkfx:edit", { ring: null });
  const fake = { location: () => ({ ...ed.anchor.me }), position: ed.anchor.me };
  const sp = ed.anchor.spot;
  const fxNow = () => {
    for (const k of pv.fx) { try { Fx.destroy(k); } catch { /* ไม่เป็นไร */ } }
    pv.fx = [];
    const add = (path, P, scale) => { const k = `${RES}-pv-${player.id}-${(pvSeq++).toString(36)}`; if (makeFx(k, path, P, scale, 4)) pv.fx.push(k); };
    if (ed.kind === "fx") { if (it.path) add(it.path, fxPose(fake, it, sp), it.scale); }
    else for (const a of it.att || []) if (a.t === "fx" && a.path) add(a.path, attPose(pv.P, a), a.scale);
  };
  let ring = null;
  if (ed.kind === "obj") {
    if (!it.model) return send(player, "pkfx:edit", { ring: null });
    pv.P = { ...objPose(fake, it, sp), scale: it.scale };
    if (pv.obj) {
      try { pv.o.position = vec3(pv.P.x, pv.P.y, pv.P.z); pv.o.rotation = vec3(pv.P.pitch || 0, pv.P.yaw, 0); }
      catch { dropObj(pv.obj); pv.obj = ""; pv.o = null; }
    }
    if (!pv.obj) { const k = `${RES}-pv-${player.id}-${(pvSeq++).toString(36)}`; pv.o = makeObj(k, it.model, pv.P, it.scale, 0); if (pv.o) pv.obj = k; }
    const ai = ed.part && ed.part[0] === "a" ? Number(ed.part.slice(1)) : -1, a = (it.att || [])[ai];
    ring = a && a.t === "fx" ? { ...attPose(pv.P, a), R: 35, part: ed.part } : { ...pv.P, R: Math.max(30, Math.min(300, 60 * it.scale)), part: "obj" };
  } else {
    const P = fxPose(fake, it, sp); if (!P) return;
    ring = { ...P, R: Math.max(30, Math.min(250, 50 * it.scale)), part: "fx" };
  }
  fxNow();
  pv.loop = setInterval(fxNow, 3500);   // เอฟเฟกต์บางอันเล่นครั้งเดียว · วนให้เห็นตลอดตอนตั้งค่า
  send(player, "pkfx:edit", { ring: { x: ring.x, y: ring.y, z: ring.z, yaw: ring.yaw || 0, pitch: ring.pitch || 0, R: ring.R, part: ring.part } });
}
Events.onClient("pkfx:editOp", (player, raw) => {
  let d = raw; if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = null; } }
  const ed = editing.get(player.id); if (!ed || !d || !can(player, "fxLib")) return;
  const kind = ed.kind;
  if (d.op === "cancel") { closeEdit(player); try { admin().miniDone && admin().miniDone(player); } catch { /* ไม่เป็นไร */ } return; }
  if (d.op === "hold") {   // ขยับของในมือให้ดูทันที
    if (kind !== "hand" || !d.item) return;
    const it = cleanItem("hand", d.item); if (!it.prop) return;
    try { player.clearProp(); } catch { /* ไม่เป็นไร */ }
    equip(player, it);
    return;
  }
  if (d.op === "sel" || d.op === "pose") {   // v1.3.0 เลือกชิ้น/ส่วน หรือหมุนด้วยวงแหวน
    ed.set = cleanSet(kind, d.set || {}); ed.i = Math.max(0, int(d.i, 0, 10, 0)); ed.part = /^(obj|a[0-2])$/.test(String(d.part || "")) ? String(d.part) : "obj";
    if (d.op === "sel") ed.anchor = null;
    showPreview(player, d.op === "pose");
    return;
  }
  if (d.op === "play") {
    const s = cleanSet(kind, d.set || {}); s.id = "__edit";
    if (ed.pv) {   // ซ่อนของตัวอย่างตอนเล่น แล้วค่อยกลับมา
      ed.set = cleanSet(kind, d.set || {});
      dropPreview(ed);
      const back = setTimeout(() => { if (editing.get(player.id) === ed) showPreview(player); }, (setLength(kind, s) + 0.8) * 1000);
      ed.pv = { obj: "", fx: [], loop: null, back };
    }
    const only = Number(d.only);
    if (only >= 0 && s.items[only]) s.items = [{ ...s.items[only], d: 0 }];
    stop(player);
    const keep = data[kind]; data[kind] = [...keep, s];
    try {
      const me = posOf(player);
      const spot = me ? { ...me, x: me.x + Math.cos((me.yaw * Math.PI) / 180) * 90, y: me.y + Math.sin((me.yaw * Math.PI) / 180) * 90 } : null;
      if (kind === "st") status(player, s.id, { force: true }); else play(player, { [kind]: s.id }, { at: spot });
    } finally { data[kind] = keep; }
    return;
  }
  if (d.op === "save") {
    const id = d.set && d.set.id ? String(d.set.id) : "";
    const prev = id ? setById(kind, id) : null;
    if (!prev && data[kind].length >= 300) return send(player, "pkfx:edit", { toast: "ชุดแบบนี้ได้สูงสุด 300 ชุด" });
    const s = cleanSet(kind, d.set || {}, prev);
    if (prev) Object.assign(prev, s); else data[kind].push(s);
    save();
    log("fxLib", player, null, { [prev ? "update" : "create"]: s.name, kind, inGame: true });
    try { admin().sendToAdminUI(player, "fx.saved", { kind, id: s.id }); } catch { /* ไม่เป็นไร */ }
    closeEdit(player);
    try { admin().miniDone && admin().miniDone(player); } catch { /* ไม่เป็นไร */ }
  }
});

const api = {
  version: VERSION,
  /** รายการชุด [{ id, name }] ของชนิดนี้ (anim / snd / fx / hand / st / obj / combo) */
  list(kind) { return KINDS[kind] ? data[kind].map((s) => ({ id: s.id, name: s.name, len: Math.round(setLength(kind, s) * 10) / 10 })) : []; },
  get(kind, id) { const s = setById(kind, id); return s ? clone(s) : null; },
  length(kind, id) { return setLength(kind, setById(kind, id)); },
  play, stop, status,
  /** v2.1.3 รายชื่อไฟล์ใน 🔊 คลังเสียง [{ file, name }] (ให้ระบบอื่นเลือกเสียงจากคลังกลาง เช่น Portkey_FishLab) */
  sounds() { return soundList().map((x) => ({ file: x.file, name: x.name })); },
  /** v1.3.0 ชุดรวมนี้มีชุดสถานะไหม (id ของชุดสถานะ หรือ "") */
  comboStatus(id) { const c = setById("combo", id); const x = c ? c.items.find((y) => y.k === "st") : null; return x ? x.id : ""; },
  /** ระบบอื่นบอกว่าใช้ชุดไหนอยู่ (ขึ้นใน "ใช้อยู่ที่") · fn() -> [{ kind, id, where }] */
  registerUsage(resource, fn) { if (resource && typeof fn === "function") usageFns.set(String(resource), fn); },
  unregisterUsage(resource) { usageFns.delete(String(resource)); },
};
Exports.register("api", api);

function registerWithAdmin() {
  const a = admin();
  if (!a) { console.error(`[${RES}] ${HOST} not found! ต้องเปิด ${HOST} ก่อน (หน้า 🎬 ชุดเอฟเฟกต์ ในเมนู ADMIN)`); return false; }
  a.registerPerms(PERMS);
  a.registerExtension({
    id: "fxlib", resource: RES, script: `/${RES}/ui/admin-ext.js?v=${VERSION}`, styles: [`/${RES}/ui/admin-ext.css?v=${VERSION}`],
    state: extState,
    act(player, type, d) { const fn = extActions[type]; return fn ? fn(player, d || {}) : null; },
  });
  return true;
}
// v2.0.0 ผล "🎬 เล่นชุด" ในคำสั่งคลิกขวาของไอเท็ม (Portkey_Bag): เลือกชุดท่าทาง หรือ 🧩 ชุดรวม
const FX_OPTS = () => [["", "(เลือกชุด)"], ...data.anim.map((x) => [`anim:${x.id}`, `🎞️ ${x.name}`]), ...data.combo.map((x) => [`combo:${x.id}`, `🧩 ${x.name}`])];
const BAG_EFFECT = {
  type: "fxset", label: "เล่นชุด (ท่า + ของ + เอฟเฟกต์ + เสียง)", icon: "🎬", resource: RES,
  fields: [{ key: "set", label: "ชุด", kind: "select", options: FX_OPTS, default: "" }],
  check(player, e) { const [k, id] = String(e.set || "").split(":"); return setById(k, id) ? null : "ชุดเอฟเฟกต์นี้ถูกลบไปแล้ว (แจ้งแอดมิน)"; },
  run(player, e) {
    const [k, id] = String(e.set || "").split(":");
    if (!setById(k, id)) return;
    stop(player);
    const len = play(player, { [k]: id }, {});
    if (k === "combo") { const st = api.comboStatus(id); if (st) later(player, len + 0.3, () => status(player, st)); }
  },
};
function registerBagEffect() {
  const b = bag(); if (!b || typeof b.registerEffect !== "function") return false;
  try { b.registerEffect(BAG_EFFECT); } catch (e) { console.warn(`[${RES}] bag effect: ${e.message}`); return false; }
  return true;
}
// ไอเท็มไหนใช้ชุดไหน (ขึ้นใน "ใช้อยู่ที่")
usageFns.set("Portkey_Bag", () => {
  const b = bag(), out = [];
  let cat = {}; try { cat = b && typeof b.catalog === "function" ? b.catalog() : {}; } catch { cat = {}; }
  for (const [id, it] of Object.entries(cat || {})) for (const c of (it && it.commands) || []) for (const e of c.effects || []) {
    if (e.type !== "fxset") continue;
    const [k, sid] = String(e.set || "").split(":");
    out.push({ kind: k, id: sid, where: `กระเป๋า › ${it.label || id} › ${c.name || "ใช้"}` });
  }
  return out;
});

Events.on("playerDisconnect", (player) => { const ed = editing.get(player.id); if (ed) dropPreview(ed); editing.delete(player.id); const r = running.get(player.id); if (r) { r.timers.forEach(clearTimeout); [...r.objs].forEach((j) => endObj(player, j)); r.fx.forEach((k) => { try { Fx.destroy(k); } catch { /* ไม่เป็นไร */ } }); } running.delete(player.id); });

let started = false;
function startUp() {
  if (started) return;
  started = true;
  addStarters();
  flush();
  registerWithAdmin();
  registerBagEffect();
  console.log(`[${RES}] v${VERSION} ready · ชุด ${Object.keys(KINDS).map((k) => `${KINDS[k].th} ${data[k].length}`).join(" · ")}`);
}
Events.on("resourceStart", (name) => {
  if (name === RES) startUp();
  if (started && name === HOST) setTimeout(registerWithAdmin, 500);
  if (started && name === "Portkey_Bag") setTimeout(registerBagEffect, 500);
});
setTimeout(startUp, 1500);
Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  for (const [, r] of running) { r.timers.forEach(clearTimeout); for (const j of r.objs) { if (j.tick) clearInterval(j.tick); dropObj(j.key); j.fx.forEach((k) => { try { if (k) Fx.destroy(k); } catch { /* ไม่เป็นไร */ } }); } r.fx.forEach((k) => { try { Fx.destroy(k); } catch { /* ไม่เป็นไร */ } }); }
  running.clear();
  for (const [, ed] of editing) dropPreview(ed);
  flush();
  try { admin() && admin().unregisterExtension("fxlib"); } catch { /* ไม่เป็นไร */ }
  try { const b = bag(); if (b && b.unregisterEffect) b.unregisterEffect("fxset"); } catch { /* ไม่เป็นไร */ }
  started = false;
});
