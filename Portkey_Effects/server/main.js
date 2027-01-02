// =====================================================================
// Portkey_Effects (ฝั่งเซิร์ฟเวอร์)  v3.8.0
// ชุดเอฟเฟกต์: สร้าง "ชุด" ไว้ที่เดียว แล้วระบบอื่น (ไอเท็ม ฟาร์ม แล็บตกปลา) เลือกชื่อชุดไปใช้
// v3.0.0 ชุดแบบเดียว: 1 ชุดมีหลายส่วน (✋ ท่าและของในมือ · 🔊 เสียง · ✨ เอฟเฟกต์ · 📦 ของโผล่ · 🩸 สถานะ) แต่ละส่วนตั้งเวลาเริ่มเอง
//        ชุดแบบเก่า 7 แบบแปลงให้เองตอนเปิด (เลขชุดเดิม ที่ที่เลือกไว้ใช้ต่อได้) · ไฟล์เดิมเก็บไว้ที่ sets-before-v3.json
//        หน้าจัดชุดและคลังเสียง/คลังเอฟเฟกต์ อยู่ในหน้า กระเป๋า ของเมนู ADMIN (ไม่มีเมนูแยกแล้ว)
// เล่นชุด: Exports.get("Portkey_Effects", "api").play(player, { combo: id }, { at }) · ส่วนสถานะเล่นหลังงานจบ: api.status(player, id)
//          (เรียกแบบเก่า { anim, snd, fx, hand, obj } ได้เหมือนเดิม = เล่นทุกชุดที่ส่งมาพร้อมกัน)
// ต้องมี sixski-admin 1.17.1+ · Portkey_Bag 2.32.0+ (หน้าจัดชุด · ท่าทาง/ของในมือ)
// =====================================================================

const fs = require("fs");
const path = require("path");

const RES = "Portkey_Effects";
const VERSION = "3.8.0";

// ---------------------------------------------------------------------
// เชื่อมกับ resource อื่น
// ---------------------------------------------------------------------
// v2.0.0 ไม่จำ api ของ resource อื่นไว้ถาวร: ขอใหม่ทุกครั้ง (ensure ตัวไหนก่อนหลังก็ได้)
const apiOf = (res) => { try { return Exports.get(res, "api") || null; } catch { return null; } };
// v2.0.0 เมนูแอดมิน: หน้า 🎬 ชุดเอฟเฟกต์ ในเมนู ADMIN ของ sixski-admin (แบบเดียวกับหน้า 🌱 ฟาร์ม)
// admin() คืนตัวแปลงที่มีคำสั่งชุดเดียวกับ Portkey_Admin เดิม โค้ดส่วนอื่นจึงแทบไม่ต้องเปลี่ยน
const HOST = "sixski-admin";
const PAGE_ID = "effects";      // ข้อมูลของหน้าจัดชุด (วาดอยู่ในหน้า กระเป๋า)
const SHOW_PAGE = "bag";
function host() { const h = apiOf(HOST); return h && typeof h.registerPage === "function" ? h : null; }
const allOnline = () => { try { return PlayerManager.getAll(); } catch { return []; } };
const minis = new Map();      // player.id -> true กำลังยืมจอเมนู ADMIN (🎛️ ตั้งค่าชุดในเกม)
const uiQueue = new Map();    // player.id -> [[event, data]] เหตุการณ์ที่ส่งไม่ทันตอนเมนูปิดอยู่
function miniOff(p, reopen) {
  if (!minis.delete(p.id)) return false;
  try { host() && host().release(p, reopen ? SHOW_PAGE : undefined); } catch { /* ไม่เป็นไร */ }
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
      id: PAGE_ID, name: "ชุดเอฟเฟกต์", resource: RES, inMenu: false,
      script: `/${RES}/ui/sixski-bridge.js?v=${VERSION}`, style: `/${RES}/ui/admin-ext.css?v=${VERSION}`,
      show: (p) => PERMS.some(([k]) => adapter.can(p, k)),
      state(p) {
        const q = uiQueue.get(p.id) || []; uiQueue.delete(p.id);
        return { ext: def.state(p), perms: perms(p), menuKey: host().menuKey(), events: q };
      },
      act(p, type, d) { return def.act(p, String(type || "").replace(/^fxlib\./, ""), d); },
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
const isFileSnd = (f) => /^[A-Za-z0-9_\-]{1,60}\.(mp3|ogg|wav)$/i.test(String(f || ""));
// v3.3.0 เสียงของเกม (Wwise event) เก็บในชุดเป็น "wwise:<ชื่อเสียง>" · เล่นจากชื่อในเกม ไม่มีไฟล์
const GPRE = "wwise:";
const isGameSnd = (f) => /^wwise:[A-Za-z0-9_]{1,120}$/.test(String(f || ""));
const isSound = (f) => isFileSnd(f) || isGameSnd(f);

// ---------------------------------------------------------------------
// ส่วนต่างๆ ของชุด · parts: [{ t, d (เริ่มที่กี่วิ), ... }]
// ---------------------------------------------------------------------
const PARTS = { hold: "ท่าและของในมือ", snd: "เสียง", fx: "เอฟเฟกต์", obj: "ของโผล่", st: "สถานะ" };
const MAX_SETS = 600, MAX_PARTS = 60;
const HANDS = ["l", "r", "both"];
const ST_KINDS = ["msg", "hp", "blur", "shake", "anim"];
const MOVES = ["still", "bob", "spin", "tilt", "grow"];
const MOVE_AMT = { still: 0, bob: 5, spin: 90, tilt: 35, grow: 60 };
const SOCKET = { r: "SKT_RightHandSocket", l: "SKT_LeftHandSocket", both: "SKT_RightHandSocket" };
const isBp = (m) => /\/BP_[^/]*$|_C$/.test(String(m || ""));
const ang = (v, lim) => num(v, -lim, lim, 0);
const whereOf = (v) => (v === "front" || v === "spot" ? v : "me");
function cleanPart(x) {
  x = x || {};
  const d = num(x.d, 0, 600, 0);
  if (x.t === "hold") {
    // prop = ของในมือ (มือ ตำแหน่ง และท่า ใช้ตามที่บันทึกไว้กับของในหน้าไอเท็ม) · clip = ท่าที่เลือกทับ
    const p = { t: "hold", prop: isGamePath(x.prop) ? x.prop : "", clip: isGamePath(x.clip) ? x.clip : "", sec: num(x.sec, 0.2, 60, 3), loop: int(x.loop, 1, 5, 1), d };
    // ค่าการถือของชุดแบบเก่า (ก่อน v3.0.0) เก็บไว้ใช้ต่อจนกว่าจะกด "ใช้ตามหน้าไอเท็ม"
    if (p.prop && HANDS.includes(x.hand)) p.hand = x.hand;
    if (p.prop && num(x.scale, 0.1, 5, 1) !== 1) p.scale = num(x.scale, 0.1, 5, 1);
    if (p.prop && x.own) Object.assign(p, { own: true, ox: num(x.ox, -50, 50, 0), oy: num(x.oy, -50, 50, 0), rp: ang(x.rp, 180), ry: ang(x.ry, 180) });
    return p;
  }
  if (x.t === "snd") return { t: "snd", file: isSound(x.file) ? x.file : "", vol: int(x.vol, 0, 100, 70), from: num(x.from, 0, 60, 0), to: num(x.to, 0, 60, 0), hear: x.hear === "near" ? "near" : "me", range: int(x.range, 1, 100, 15), d };
  if (x.t === "fx") {
    const p = { t: "fx", path: isGamePath(x.path) ? x.path : "", scale: num(x.scale, 0.1, 5, 1), sec: num(x.sec, 0.3, 75, 2), where: whereOf(x.where), d };
    if (x.yaw || x.pitch) Object.assign(p, { yaw: ang(x.yaw, 180), pitch: ang(x.pitch, 90) });
    return p;
  }
  if (x.t === "obj") {
    const model = isGamePath(x.model) ? x.model : "", move = MOVES.includes(x.move) ? x.move : "still";
    return {
      t: "obj", model, bp: isBp(model), where: whereOf(x.where),
      f: num(x.f, -500, 1000, 0), u: num(x.u, -300, 500, 0), yaw: ang(x.yaw, 180), pitch: ang(x.pitch, 90),
      scale: num(x.scale, 0.05, 10, 1), sec: num(x.sec, 0.3, 60, 3), d, move, amt: num(x.amt, 0, 720, MOVE_AMT[move]),
      att: (Array.isArray(x.att) ? x.att : []).slice(0, 3).map(cleanAtt).filter(Boolean),
    };
  }
  if (x.t === "st") {
    const k = ST_KINDS.includes(x.k) ? x.k : "msg";
    return { t: "st", k, v: k === "msg" ? str(x.v, 80) : k === "anim" ? str(x.v, 60) : num(x.v, 0, k === "hp" ? 1000 : 15, k === "hp" ? 10 : 2), d };
  }
  return null;
}
// ของที่ติดไปกับของโผล่: ✨ เอฟเฟกต์ (ขยับตามของ) หรือ 🔊 เสียง (ดังจากตำแหน่งของ)
function cleanAtt(a) {
  if (!a) return null;
  const d = num(a.d, 0, 60, 0);
  if (a.t === "snd") return { t: "snd", file: isSound(a.file) ? a.file : "", vol: int(a.vol, 0, 100, 70), d };
  return { t: "fx", path: isGamePath(a.path) ? a.path : "", scale: num(a.scale, 0.1, 5, 1), fo: num(a.fo, -300, 300, 0), fr: num(a.fr, -300, 300, 0), fu: num(a.fu, -300, 300, 0), yaw: ang(a.yaw, 180), pitch: ang(a.pitch, 90), d };
}
function cleanSet(p, prev) {
  p = p || {};
  const has = (k) => p[k] !== undefined, old = prev || {};
  const s = {
    id: old.id || newId("c"),
    name: (has("name") ? str(p.name, 40) : "") || old.name || "ชุดใหม่",
    parts: (Array.isArray(p.parts) ? p.parts : old.parts || []).map(cleanPart).filter(Boolean).slice(0, MAX_PARTS),
    // ใช้กับส่วนสถานะทั้งชุด
    chance: int(has("chance") ? p.chance : old.chance, 0, 100, 100),
    noDie: has("noDie") ? !!p.noDie : old.noDie !== false,
    guard: str(has("guard") ? p.guard : old.guard, 40),
  };
  return s;
}
const partLen = (x) => (x.t === "hold" ? x.sec * (x.clip ? x.loop : 1) : x.t === "snd" ? (x.to > x.from ? x.to - x.from : 1.5) : x.t === "st" ? (x.k === "blur" || x.k === "shake" ? Number(x.v) || 1 : 1) : x.sec || 1);
/** ยาวทั้งชุดกี่วินาที (สถานะเล่นหลังงานจบ ไม่นับ ยกเว้นชุดที่มีแต่สถานะ) */
function setLength(s) {
  if (!s) return 0;
  const main = s.parts.filter((x) => x.t !== "st");
  return (main.length ? main : s.parts).reduce((m, x) => Math.max(m, x.d + partLen(x)), 0);
}

// ---------------------------------------------------------------------
// แปลงชุดแบบเก่า (ก่อน v3.0.0: anim snd fx hand obj st combo แยกกัน) เป็นชุดแบบเดียว · เลขชุดเดิม
// ---------------------------------------------------------------------
const OLD_KINDS = ["anim", "snd", "fx", "hand", "obj", "st", "combo"];
const LIB_PRE = "lib:", LIB_SEC = 3;   // lib:<ของในคลัง> = เลือกจากคลังตรงๆ (ชุดรวมแบบเก่า)
function libParts(kind, v) {
  if (kind === "snd") return isSound(v) ? [cleanPart({ t: "snd", file: v })] : null;
  if (!isGamePath(v)) return null;
  const x = kind === "fx" ? { t: "fx", path: v } : kind === "anim" ? { t: "hold", clip: v, sec: LIB_SEC } : kind === "hand" ? { t: "hold", prop: v, sec: LIB_SEC } : null;
  return x ? [cleanPart(x)] : null;
}
function oldParts(kind, s) {
  const items = (Array.isArray(s.items) ? s.items : []).filter(Boolean), out = [], at = (x) => num(x.d, 0, 15, 0);
  if (kind === "anim") {   // เล่นต่อกันทีละขั้น: แต่ละขั้นเริ่มหลังขั้นก่อนหน้าจบ
    let t = 0;
    for (const x of items) {
      const sec = num(x.sec, 0.2, 15, 2), loop = int(x.loop, 1, 5, 1); t += at(x);
      if (x.clip || x.prop) out.push({ t: "hold", clip: x.clip, prop: x.prop, sec: x.clip ? sec : sec * loop, loop, d: t, ...(x.hand === "l" ? { hand: "l" } : {}) });
      if (x.fx) out.push({ t: "fx", path: x.fx, scale: x.fxScale, where: x.fxWhere, sec: sec * loop, d: t });
      if (x.snd) out.push({ t: "snd", file: x.snd, vol: x.vol, d: t });
      t += sec * loop;
    }
  } else if (kind === "hand") {
    const list = items.filter((x) => x.prop);
    for (const x of list) out.push({ ...x, t: "hold", clip: "", sec: num(x.sec, 0.3, 30, 3), loop: 1, d: at(x), hand: x.hand === "r" && !x.own && list.length === 1 ? "" : x.hand });   // มือขวา = ค่าตั้งต้นเดิม ใช้ตามหน้าไอเท็ม
  } else if (kind === "snd") for (const x of items) out.push({ ...x, t: "snd", hear: s.hear, range: s.range, d: at(x) });
  else for (const x of items) out.push({ ...x, t: kind, d: at(x) });
  return out.map(cleanPart).filter(Boolean);
}
function convertOld(old) {
  const byKind = Object.fromEntries(OLD_KINDS.map((k) => [k, (Array.isArray(old[k]) ? old[k] : []).filter((s) => s && s.id)]));
  const sets = [], alias = {}, seen = new Set(), st = (s) => ({ chance: s.chance, noDie: s.noDie, guard: s.guard });
  const add = (kind, s, parts, extra) => {
    let id = String(s.id);
    if (seen.has(id)) { id = newId("c"); alias[`${kind}:${s.id}`] = id; }
    seen.add(id);
    sets.push(cleanSet({ name: s.name, parts, ...(extra || {}) }, { id }));
  };
  for (const s of byKind.combo) {
    const parts = []; let extra = {};
    for (const x of (Array.isArray(s.items) ? s.items : []).filter(Boolean)) {
      const id = String(x.id || ""), k = String(x.k || "");
      const src = id.startsWith(LIB_PRE) ? null : (byKind[k] || []).find((y) => String(y.id) === id);
      const list = id.startsWith(LIB_PRE) ? libParts(k, id.slice(LIB_PRE.length)) : src && k !== "combo" ? oldParts(k, src) : null;
      if (!list) continue;
      if (k === "st") extra = st(src);
      for (const p of list) parts.push({ ...p, d: p.d + (k === "st" ? 0 : num(x.d, 0, 15, 0)), ...(k === "hand" && HANDS.includes(x.hand) ? { hand: x.hand } : {}) });
    }
    add("combo", s, parts, extra);
  }
  for (const k of OLD_KINDS) if (k !== "combo") for (const s of byKind[k]) add(k, s, oldParts(k, s), k === "st" ? st(s) : {});
  return { version: VERSION, sets, alias, starters: !!old.starters, fxStarters: !!old.fxStarters };
}

// ---------------------------------------------------------------------
// ข้อมูล + ชุดตัวอย่าง (สร้างครั้งแรก)
// ---------------------------------------------------------------------
let migrated = null;
function loadSets() {
  const raw = readJson(SETS_FILE, null);
  if (!raw) {
    // ไฟล์มีอยู่แต่อ่านไม่ได้: เก็บไว้ก่อน ไม่เขียนทับหาย
    if (fs.existsSync(SETS_FILE)) { try { fs.copyFileSync(SETS_FILE, path.join(DATA_DIR, "sets-broken.json")); console.error(`[${RES}] sets.json อ่านไม่ได้ เก็บไว้ที่ sets-broken.json แล้วเริ่มใหม่`); } catch { /* ไม่เป็นไร */ } }
    return { version: VERSION, sets: [], alias: {}, starters: false };
  }
  if (!Array.isArray(raw.sets)) {
    writeJson(path.join(DATA_DIR, "sets-before-v3.json"), raw);
    migrated = { from: OLD_KINDS.reduce((n, k) => n + (Array.isArray(raw[k]) ? raw[k].length : 0), 0) };
    return convertOld(raw);
  }
  return { ...raw, version: VERSION, alias: raw.alias || {}, sets: raw.sets.filter((s) => s && s.id).map((s) => cleanSet(s, { id: String(s.id) })) };
}
const data = loadSets();
const STARTER_SOUNDS = [
  ["wand-perfect", "🌟 เพอร์เฟกต์ ร่ายมนต์"], ["wand-draw", "🪄 ลากไม้ร่ายมนต์"], ["harvest-diffindo", "✂️ เก็บพืช ดิฟฟินโด"],   // v3.1.0
  ["leaves", "🍃 ใบไม้เสียดสี"], ["dig", "🟫 ขุดดิน"], ["ding", "🔔 ติ๊ง (ได้ของ)"], ["pop", "🫧 ป๊อป"], ["water", "💧 น้ำไหล"],
  ["drip", "💧 น้ำหยด"], ["sparkle", "✨ ประกายวิ้ง"], ["chime", "🎐 กระดิ่งเวทมนตร์"], ["scream", "😱 กรีดร้อง (แมนเดรก)"], ["bite", "🦷 งับ"], ["fish-splash-small", "🐟 ปลากระโดดน้ำ (เล็ก)"], ["fish-splash", "🐟 ปลากระโดดน้ำ (กลาง)"], ["fish-splash-big", "🐟 ปลากระโดดน้ำ (ใหญ่)"],
];
function addStarters() {
  if (data.starters) return;
  data.starters = true;
  const S = (name, parts, extra) => data.sets.push(cleanSet({ name, parts, ...(extra || {}) })), snd = (file, vol, d, more) => ({ t: "snd", file: `${file}.mp3`, vol, d, ...(more || {}) });
  const near = { hear: "near", range: 15 };
  S("🍃 เก็บเกี่ยว (ใบไม้ + ติ๊ง)", [snd("leaves", 60, 0), snd("ding", 70, 2.6)]);
  S("😱 แมนเดรกกรีดร้อง", [snd("leaves", 50, 0, near), snd("scream", 85, 2.2, near), { t: "st", k: "msg", v: "หูอื้อ! แมนเดรกกรีดร้องใส่หู" }, { t: "st", k: "blur", v: 3 }, { t: "st", k: "shake", v: 1.5 }], { chance: 30 });
  S("💧 รดน้ำ", [snd("water", 60, 0)]);
  S("✨ ปลูกเสร็จ", [snd("pop", 70, 0), snd("sparkle", 55, 0.2)]);
  S("🦷 โดนกัดมือ", [snd("bite", 80, 0), { t: "st", k: "msg", v: "โอ๊ย! โดนกัดมือ" }, { t: "st", k: "hp", v: 15 }, { t: "st", k: "shake", v: 0.8 }], { chance: 25 });
  save();
}
/** ชุดเอฟเฟกต์ตัวอย่าง: เลือกจากเอฟเฟกต์ของเกมตามชื่อ (ทำได้เมื่อเกมบอกรายการเอฟเฟกต์แล้ว) */
function addFxStarters() {
  if (data.fxStarters) return;
  const list = fxCatalog(); if (!list.length) return;
  data.fxStarters = true;
  const pick = (re) => { const x = list.find((y) => re.test(`${y.name} ${y.path}`)); return x ? x.path : ""; };
  const S = (name, path, more) => { if (path) data.sets.push(cleanSet({ name, parts: [{ t: "fx", path, where: "spot", ...more }] })); };
  S("✨ ประกายตอนเก็บ", pick(/sparkle|glitter|twinkle/i) || pick(/magic/i), { sec: 2, d: 2.4 });
  S("🌟 เรืองแสงทอง", pick(/glow|aura/i), { sec: 3 });
  S("🟫 ฝุ่นดินตอนขุด", pick(/dust|dirt|soil/i), { scale: 0.8, sec: 1.5, d: 0.3 });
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
// ---------------------------------------------------------------------
// v3.7.0 📍 จุดเล่นเสียง: resource อื่นลงทะเบียนจุดที่เล่นเสียงของตัวเอง → แอดมินเลือกเสียงจากคลังแทนได้
// api.soundSlots(res, [{ k, name, def }]) คืนค่าที่เลือก { k: "/Portkey_Effects/ui/sounds/x.mp3" | "wwise:ev" } ("" = เสียงเดิม)
// ---------------------------------------------------------------------
const SLOT_RES = /^[A-Za-z0-9_-]{1,40}$/, SLOT_K = /^[A-Za-z0-9_-]{1,40}$/;
const slotDefs = new Map();   // res -> [{ k, name, def }] (ลงทะเบียนตอนรัน)
function slotVal(v) { v = String(v || ""); return isGameSnd(v) ? v : isFileSnd(v) ? `/${RES}/ui/sounds/${v}` : ""; }
function slotMap(res) {
  const own = (data.slots || {})[res] || {}, out = {};
  for (const x of slotDefs.get(res) || []) { const v = own[x.k]; if (v && soundList().some((y) => y.file === v)) out[x.k] = slotVal(v); }
  return out;
}
function slotRegister(res, list) {
  res = String(res || ""); if (!SLOT_RES.test(res) || !Array.isArray(list)) return {};
  const clean = list.slice(0, 40).map((x) => ({ k: String((x && x.k) || ""), name: str(x && x.name, 60), def: str(x && x.def, 80) })).filter((x) => SLOT_K.test(x.k) && x.name);
  slotDefs.set(res, clean);
  return slotMap(res);
}
function soundList() {
  const out = [];
  let files = [];
  try { files = fs.readdirSync(SOUND_DIR).filter(isFileSnd); } catch { files = []; }
  const own = data.fileNames || {}, ups = new Set(data.uploads || []);
  for (const [id, th] of STARTER_SOUNDS) if (files.includes(`${id}.mp3`)) out.push({ file: `${id}.mp3`, name: own[`${id}.mp3`] || th, starter: true });
  for (const f of files) if (!out.some((x) => x.file === f)) out.push({ file: f, name: own[f] || `📁 ${f}`, starter: false, ...(ups.has(f) ? { up: true } : {}) });
  for (const g of data.gsnd || []) out.push({ file: GPRE + g.ev, name: g.name || `🎮 ${g.ev}`, game: true, folder: (gameRow(g.ev) || {}).folder || "" });
  return out;
}

// ---------------------------------------------------------------------
// v3.4.0 📤 เพิ่มไฟล์เสียงจากเครื่อง (ส่งมาทีละชิ้นจากหน้าแอดมิน) · ตั้งชื่อไทยไฟล์ได้ · ลบได้เฉพาะไฟล์ที่เพิ่มจากหน้านี้
// ---------------------------------------------------------------------
const UP_MAX = 2 * 1024 * 1024, UP_CHUNK = 160 * 1024, UP_PARTS = Math.ceil(UP_MAX / (96 * 1024)) + 2;
const uploads = new Map();   // player.id -> { id, n, parts: [], bytes, at }
/** ดูจากหัวไฟล์ว่าเป็นเสียงจริง */
function soundKind(b) {
  if (b.length < 12) return "";
  if (b.slice(0, 3).toString("latin1") === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return "mp3";
  if (b.slice(0, 4).toString("latin1") === "OggS") return "ogg";
  if (b.slice(0, 4).toString("latin1") === "RIFF" && b.slice(8, 12).toString("latin1") === "WAVE") return "wav";
  return "";
}
/** ชื่อไฟล์ที่ปลอดภัยและไม่ซ้ำ จากชื่อที่ส่งมา */
function upName(raw, ext) {
  let base = String(raw || "").replace(/\.[A-Za-z0-9]{1,5}$/, "").replace(/[^A-Za-z0-9_\-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "sound";
  let f = `${base}.${ext}`, i = 2;
  while (fs.existsSync(path.join(SOUND_DIR, f)) && i < 999) f = `${base}-${i++}.${ext}`;
  return isFileSnd(f) ? f : "";
}
function takeUpload(actor, p) {
  const id = str(p.id, 40), i = int(p.i, 0, 999, -1), n = int(p.n, 1, UP_PARTS, 0);
  if (!id || i < 0 || !n || i >= n) return err("ส่งไฟล์ไม่ครบ ลองใหม่อีกครั้ง");
  let u = uploads.get(actor.id);
  if (!u || u.id !== id) { if (i !== 0) return err("ส่งไฟล์ไม่ครบ ลองใหม่อีกครั้ง"); u = { id, n, parts: [], bytes: 0, at: Date.now() }; uploads.set(actor.id, u); }
  if (i !== u.parts.length || n !== u.n) { uploads.delete(actor.id); return err("ส่งไฟล์สลับลำดับ ลองใหม่อีกครั้ง"); }
  let b; try { b = Buffer.from(String(p.data || ""), "base64"); } catch { b = null; }
  if (!b || !b.length || b.length > UP_CHUNK) { uploads.delete(actor.id); return err("ไฟล์เสียหาย ลองใหม่อีกครั้ง"); }
  u.parts.push(b); u.bytes += b.length;
  if (u.bytes > UP_MAX) { uploads.delete(actor.id); return err(`ไฟล์ใหญ่เกิน ${UP_MAX / 1024 / 1024} MB`); }
  if (u.parts.length < u.n) return null;
  uploads.delete(actor.id);
  const all = Buffer.concat(u.parts), kind = soundKind(all);
  if (!kind) return err("ไม่ใช่ไฟล์เสียง mp3 ogg หรือ wav");
  const f = upName(p.file, kind); if (!f) return err("ตั้งชื่อไฟล์ไม่ได้");
  try { fs.mkdirSync(SOUND_DIR, { recursive: true }); fs.writeFileSync(path.join(SOUND_DIR, f), all); } catch (x) { return err(`บันทึกไฟล์ไม่ได้: ${x.message}`); }
  data.uploads = [...new Set([...(data.uploads || []), f])];
  const th = str(p.name, 40); if (th) data.fileNames = { ...(data.fileNames || {}), [f]: th };
  save(); log("fxLib", actor, null, { soundUpload: f, kb: Math.round(all.length / 1024) });
  return `เพิ่มเสียง "${th || f}" เข้าคลังแล้ว (${f}) · ถ้ากด ▶ แล้วไม่ได้ยิน ให้ restart Portkey_Effects`;
}

// ---------------------------------------------------------------------
// v3.3.0 🎮 เสียงของเกม: รายชื่อจาก FModel (gamedata/sounds.tsv) · เอาเข้าคลังทีละเสียง
// ---------------------------------------------------------------------
const GAME_FILE = path.join(RES_DIR, "gamedata", "sounds.tsv");
const GAME_MAX = 500, GAME_ROWS = 200;
let gameCache = null, gameIdx = null;
function gameList() {
  if (gameCache) return gameCache;
  const out = [];
  try {
    for (const line of fs.readFileSync(GAME_FILE, "utf8").split(/\r?\n/)) {
      if (!line || line[0] === "#") continue;
      const [folder, ev, stop] = line.split("\t");
      if (!/^[A-Za-z0-9_]{1,120}$/.test(ev || "")) continue;
      out.push({ folder: folder || "", top: String(folder || "").split("/")[0] || "", ev, stop: /^[A-Za-z0-9_]{1,120}$/.test(stop || "") ? stop : "" });
    }
  } catch (e) { console.warn(`[${RES}] gamedata/sounds.tsv: ${e.message}`); }
  gameCache = out; gameIdx = new Map(out.map((x) => [x.ev.toLowerCase(), x]));
  return out;
}
const gameRow = (ev) => { gameList(); return gameIdx.get(String(ev || "").toLowerCase()) || null; };
const bankOf = (a, ev) => { try { return typeof a.bankFor === "function" ? String(a.bankFor(ev) || "") : ""; } catch { return ""; } };
const audioApi = () => { try { return typeof Audio !== "undefined" && Audio ? Audio : null; } catch { return null; } };
/** ชื่อเสียงของเกมที่ใช้ได้: อยู่ในรายชื่อ หรือเกมบอกว่ามีชุดเสียง (Audio.bankFor) · คืนชื่อตามรายชื่อ หรือ "" */
function gameEv(v) {
  const ev = String(v || "").trim().replace(/^wwise:/, "");
  if (!/^[A-Za-z0-9_]{1,120}$/.test(ev)) return "";
  const row = gameRow(ev); if (row) return row.ev;
  try { const a = audioApi(); if (a && typeof a.bankFor === "function" && String(a.bankFor(ev) || "")) return ev; } catch { /* ไม่รู้จัก */ }
  return "";
}
const GAME_STARTERS = [
  ["diffindo_cast", "✂️ ร่าย Diffindo"], ["diffindo_whoosh", "💨 Diffindo พุ่ง"], ["diffindo_impact", "💥 Diffindo โดน"],
  ["Nurturing_Herbology_Grow_Play", "🌱 ปลูกพืช · โต"], ["Nurturing_Herbology_Ready_Play", "🌿 ปลูกพืช · พร้อมเก็บ"],
  ["Nurturing_Herbology_Pickup_Play", "🧺 ปลูกพืช · เก็บ"], ["Nurturing_Herbology_Complete_Play", "✅ ปลูกพืช · เสร็จ"],
];
// v3.6.0 ✂️ ชุดเก็บแบบ Diffindo: ท่าตวัดไม้ + เสียงของเกม 3 จังหวะ (คนรอบๆ ได้ยิน) · ใส่ครั้งเดียวตอนฟาร์มขอ (api.diffSet) ลบ/แก้ได้
const DIFF_SET = "c_diffindo", DIFF_CLIP = "/Game/Animation/Human/Hu_Cmbt_Atk_Diffindo_Swipe_R2L_anm.Hu_Cmbt_Atk_Diffindo_Swipe_R2L_anm";
function addDiffSet() {
  if (data.diffSet) return;
  data.diffSet = true;
  if (!data.sets.some((x) => x.id === DIFF_SET)) {
    const S = (ev, d) => ({ t: "snd", file: `wwise:${ev}`, vol: 80, d, hear: "near", range: 15 });
    const set = cleanSet({ name: "✂️ เก็บแบบ Diffindo", parts: [{ t: "hold", clip: DIFF_CLIP, sec: 1.5, d: 0 }, S("diffindo_cast", 0), S("diffindo_whoosh", 0.3), S("diffindo_impact", 0.6)] });
    set.id = DIFF_SET; data.sets.push(set);
  }
  save();
}
function addGameStarters() {
  if (data.gsStarters) return;
  data.gsStarters = true;
  data.gsnd = Array.isArray(data.gsnd) ? data.gsnd : [];
  for (const [ev, name] of GAME_STARTERS) if (gameRow(ev) && !data.gsnd.some((g) => g.ev.toLowerCase() === ev.toLowerCase())) data.gsnd.push({ ev: gameRow(ev).ev, name });
  save();
}
/** ค้นรายชื่อเสียงของเกม · q = คำค้น (หลายคำ = ต้องมีครบ) · top = หมวดบนสุด */
const HEAR_MAX = 30; // v3.4.0 ลองฟังนานสุด 30 วินาที (กด ⏹ หยุดก่อนได้)
function gameFind(q, top) {
  const words = String(q || "").toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6), inLib = new Set((data.gsnd || []).map((g) => g.ev.toLowerCase()));
  const tops = new Map();
  for (const x of gameList()) tops.set(x.top, (tops.get(x.top) || 0) + 1);
  const hid = new Set((data.gsHide || []).map((e) => e.toLowerCase()));
  const hit = gameList().filter((x) => !hid.has(x.ev.toLowerCase()) && (!top || x.top === top) && words.every((w) => `${x.folder}/${x.ev}`.toLowerCase().includes(w)));
  return {
    q: String(q || ""), top: top || "", total: gameList().length, found: hit.length, hidden: hid.size,
    tops: [...tops].sort((a, b) => b[1] - a[1]),
    rows: hit.slice(0, GAME_ROWS).map((x) => ({ f: x.folder, e: x.ev, in: inLib.has(x.ev.toLowerCase()) })),
  };
}

// ---------------------------------------------------------------------
// เล่นชุด
// ---------------------------------------------------------------------
/** หาชุดจากเลขชุด · kind ใช้กับการเรียกแบบเก่า (lib:<ของในคลัง> · เลขซ้ำข้ามแบบ) */
function setById(kind, id) {
  id = String(id || ""); if (!id) return null;
  if (id.startsWith(LIB_PRE)) { const parts = libParts(kind, id.slice(LIB_PRE.length)); return parts ? cleanSet({ name: id, parts }, { id }) : null; }
  const real = data.alias[`${kind}:${id}`] || id;
  return data.sets.find((s) => s.id === real) || null;
}
/** ท่าที่บันทึกไว้กับของชิ้นนี้ (หน้าไอเท็ม / คลังของในมือ) */
function savedPose(prop) {
  const b = bag(); let p = "";
  try { if (b && typeof b.savedPose === "function") p = b.savedPose(prop); else p = (libList("props").find((y) => y.path === prop) || {}).pose; } catch { p = ""; }
  return isGamePath(p) ? p : "";
}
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
  // ไม่ระบุมือ/ตำแหน่ง = ใช้ค่าที่บันทึกไว้กับของ (holdOf) · both = สองมือ (ใน Portkey_Bag ชื่อ "b")
  const hand = it.hand === "both" ? "b" : it.hand || "";
  try {
    const b = bag();
    if (b && typeof b.equip === "function") {
      const lib = typeof b.holdOf === "function" ? b.holdOf(it.prop) || {} : {};
      const o = { scale: it.scale && it.scale !== 1 ? it.scale : lib.scale || 1 };
      if (hand) o.hand = hand;
      if (it.own) Object.assign(o, { ox: it.ox || 0, oy: it.oy || 0, rp: it.rp || 0, ry: it.ry || 0 });
      b.equip(player, it.prop, o);
    } else player.equipProp(it.prop, { socket: SOCKET[it.hand || "r"] || SOCKET.r, scale: it.scale || 1 });
    runOf(player).prop = true;
  } catch (e) { console.warn(`[${RES}] equipProp failed: ${e.message}`); }
}
function clearProp(player) { try { player.clearProp(); } catch { /* ไม่เป็นไร */ } const r = running.get(player.id); if (r) r.prop = false; }
function playSnd(player, s, spot) {
  for (const x of s.items) if (isGameSnd(x.file)) playGame(player, x, s, spot);
  const items = s.items.filter((x) => isFileSnd(x.file));
  if (!items.length) return;
  const payload = (vol) => ({ items: items.map((x) => ({ file: x.file, vol: Math.round((x.vol * vol) / 100), from: x.from, to: x.to, d: x.d })) });
  send(player, "pkfx:snd", payload(100));
  if (s.hear !== "near") return;
  const me = spot || posOf(player); if (!me) return;
  const range = (s.range || 15) * 100;
  for (const pl of onlinePlayers()) {
    if (pl === player || pl.id === player.id) continue;
    const p = posOf(pl); if (!p || p.areaId !== (me.areaId || "Overland")) continue;
    const dist = Math.hypot(p.x - me.x, p.y - me.y, p.z - me.z);
    if (dist <= range) send(pl, "pkfx:snd", payload(Math.max(10, Math.round(100 * (1 - dist / range)))));
  }
}
/** v3.3.0 เสียงของเกม: เล่นจากชื่อในเกม (ปรับดัง/ตัดหัวไม่ได้ · จบที่ = ตัดเสียงตอนนั้น) */
function playGame(player, x, s, spot) {
  const a = audioApi(); if (!a) return;
  const ev = x.file.slice(GPRE.length), row = gameRow(ev), o = {};
  if (x.to > (x.from || 0)) o.duration = x.to - (x.from || 0);
  if (row && row.stop) o.stopEvent = row.stop;
  const bank = bankOf(a, ev); if (bank) o.bank = bank;   // v3.4.0 ให้เครื่องผู้เล่นโหลดชุดเสียงก่อน (ไม่งั้นครั้งแรกเงียบ)
  later(player, x.d || 0, () => {
    let id = 0;
    try {
      if (s.hear !== "near") id = a.playSoundForPlayer(player, ev, o);
      else {
        o.range = (s.range || 15) * 100;
        if (spot && typeof a.playSoundAt === "function") { if (spot.areaId) o.map = spot.areaId; id = a.playSoundAt(ev, spot.x, spot.y, spot.z, o); } else id = a.playSoundOnPlayer(player, ev, o);
      }
    } catch (e) { console.warn(`[${RES}] play ${ev}: ${e.message}`); }
    if (id) { const r = runOf(player); r.snds = (r.snds || []).concat(id).slice(-30); }
  });
}
const EPS = 0.001;
/** ท่าและของในมือ: ท่าต่อกันตามเวลา · ของขึ้นมือ/หายตามเวลา · คืนเวลาที่จบ (วิ) */
function playHolds(player, parts) {
  const list = parts.map((x) => ({ x, at: x.d, end: x.d + partLen(x) })).sort((a, b) => a.at - b.at);
  // ท่า: ส่วนที่ไม่เลือกท่าใช้ท่าที่บันทึกไว้กับของ (ถ้ามีส่วนอื่นเลือกท่าไว้ในช่วงเดียวกัน ใช้ท่านั้น)
  const poses = [];
  for (const h of list) {
    const clip = h.x.clip || (h.x.prop && !list.some((o) => o !== h && o.x.clip && o.at < h.end - EPS && o.end > h.at + EPS) ? savedPose(h.x.prop) : "");
    if (!clip) continue;
    const last = poses[poses.length - 1];
    if (last && Math.abs(last.at - h.at) < EPS) { if (!last.own && h.x.clip) poses[poses.length - 1] = { clip, at: h.at, end: h.end, x: h.x, own: true }; continue; }
    poses.push({ clip, at: h.at, end: h.end, x: h.x, own: !!h.x.clip });
  }
  const steps = []; let prevEnd = 0;
  poses.forEach((p, i) => {
    const next = poses[i + 1], cut = next && next.at < p.end - EPS, end = cut ? next.at : p.end;
    if (end - p.at < 0.2) return;
    const whole = p.own && !cut;
    steps.push({ clip: p.clip, sec: whole ? p.x.sec : end - p.at, loop: whole ? p.x.loop : 1, hold: !p.own || !!(cut && p.x.loop > 1), d: Math.max(0, p.at - prevEnd) });
    prevEnd = end;
  });
  if (steps.length) send(player, "pkfx:anim", { steps });
  // ของในมือ
  const props = list.filter((h) => h.x.prop), key = (h) => JSON.stringify([h.x.prop, h.x.hand || "", h.x.scale || 1, h.x.own ? [h.x.ox, h.x.oy, h.x.rp, h.x.ry] : 0]);
  props.forEach((h, i) => {
    const before = props.slice(0, i);
    if (!before.some((o) => key(o) === key(h) && o.end >= h.at - EPS)) {   // ถือชิ้นเดิมต่อเนื่อง = ไม่ต้องหยิบใหม่
      const alone = !before.some((o) => o.end > h.at + EPS);
      later(player, h.at, () => { if (alone && runOf(player).prop) clearProp(player); equip(player, h.x); });
    }
    later(player, h.end, () => {
      const still = props.filter((o) => o !== h && o.at <= h.end + EPS && (o.end > h.end + EPS || (o.end > h.end - EPS && props.indexOf(o) > i)));
      if (!still.length) return clearProp(player);
      const left = still.filter((o) => o.at < h.end - EPS);
      if (left.length && !left.some((o) => key(o) === key(h)) && left.some((o) => o.end > h.end + EPS)) { clearProp(player); for (const o of left) equip(player, o.x); }
    });
  });
  return list.reduce((m, h) => Math.max(m, h.end), 0);
}
function playParts(player, parts, spot) {
  const of = (t) => parts.filter((x) => x.t === t);
  const len = playHolds(player, of("hold").filter((x) => x.clip || x.prop));
  const groups = new Map();
  for (const x of of("snd")) { const k = x.hear === "near" ? x.range : 0; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); }
  for (const [range, items] of groups) playSnd(player, { items, hear: range ? "near" : "me", range }, spot);
  for (const x of of("fx")) if (x.path) later(player, x.d, () => spawnFx(player, x, spot));
  for (const x of of("obj")) if (x.model) later(player, x.d, () => spawnObj(player, x, spot));
  return len;
}
/**
 * เล่นชุด: refs = { combo: id } หรือแบบเก่า { anim, snd, fx, hand, obj } (เล่นทุกชุดที่ส่งมาพร้อมกัน) · opts.at = จุดที่ส่วน "ตรงจุด" จะขึ้น (เช่น กระถาง)
 * ส่วนสถานะไม่เล่นที่นี่ (เล่นหลังงานจบด้วย status) · คืนความยาวของท่า/ของในมือเป็นวินาที
 */
function play(player, refs, opts) {
  refs = refs || {};
  const main = setById("combo", refs.combo);
  const sets = main ? [main] : ["anim", "hand", "snd", "fx", "obj"].map((k) => setById(k, refs[k])).filter((s, i, a) => s && a.indexOf(s) === i);
  return playParts(player, sets.flatMap((s) => s.parts), (opts && opts.at) || null);
}
/** หยุดทุกอย่างที่กำลังเล่นของผู้เล่นคนนี้ (เช่น ปล่อยปุ่มเก็บก่อนเสร็จ) */
function stopGame(r) { const a = audioApi(); for (const id of r.snds || []) { try { a && a.stopSound(id); } catch { /* จบไปแล้ว */ } } r.snds = []; }
function stop(player) {
  const r = running.get(player.id);
  if (r) { r.timers.forEach(clearTimeout); r.timers = []; [...r.objs].forEach((j) => endObj(player, j)); [...r.fx].forEach((k) => dropFx(player, k)); if (r.prop) clearProp(player); stopGame(r); }
  send(player, "pkfx:stop", {});
}
/** ส่วนสถานะของชุด (เล่นหลังงานจบ): สุ่มตามโอกาส · มีของกันในกระเป๋า = ไม่โดน · คืน true ถ้าโดน */
function status(player, id, opts) { return statusOf(player, setById("st", id), opts); }
function statusOf(player, s, opts) {
  const parts = s ? s.parts.filter((x) => x.t === "st") : []; if (!parts.length) return false;
  if (!(opts && opts.force) && Math.random() * 100 >= s.chance) return false;
  if (s.guard && bag()) { try { if (bag().count(player, s.guard) > 0) { send(player, "pkfx:screen", { items: [{ k: "msg", v: `🧤 ${bag().itemLabel(s.guard)} ช่วยกันไว้ได้`, d: 0 }] }); return false; } } catch { /* ไม่เป็นไร */ } }
  const screen = [];
  for (const it of parts) {
    if (it.k === "hp") later(player, it.d, () => { const cur = Number(player.health); if (!Number.isFinite(cur)) return; const next = Math.max(s.noDie ? 1 : 0, cur - Number(it.v || 0)); try { player.setHealth(next); } catch { /* ไม่เป็นไร */ } });
    else if (it.k === "anim") later(player, it.d, () => play(player, { combo: it.v }));
    else screen.push({ k: it.k, v: it.v, d: it.d });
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
  for (const fn of usageFns.values()) { let list = []; try { list = fn() || []; } catch { list = []; } for (const u of list) { if (!u || !u.id) continue; const s = setById(u.kind || "combo", u.id), id = s ? s.id : u.id; (out[id] = out[id] || []).push(String(u.where || "")); } }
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
  addFxStarters(); addGameStarters();
  return {
    version: VERSION, sets: data.sets, woOn: woOk(), used: usageOf(),
    anims: libList("anims"), props: libList("props").map((x) => ({ ...x, pose: savedPose(x.path) })), fx: fxCatalog(), fxOn: fxOk(), sounds: soundList(), slots: [...slotDefs].map(([res, list]) => ({ res, list: list.map((x) => ({ ...x, v: ((data.slots || {})[res] || {})[x.k] || "" })) })), gameTotal: gameList().length, audioOn: !!audioApi(),
    items: bag() ? bag().items() : [], bagOn: !!bag(), bpHide: Array.isArray(data.bpHide) ? data.bpHide : [],
  };
}
const frontSpot = (player) => { const me = posOf(player); return me ? { ...me, x: me.x + Math.cos((me.yaw * Math.PI) / 180) * 90, y: me.y + Math.sin((me.yaw * Math.PI) / 180) * 90 } : null; };
/** ลองชุดที่ยังไม่บันทึก: เล่นทุกส่วน แล้วต่อด้วยสถานะ (ไม่สุ่ม) */
function tryParts(player, s) {
  stop(player);
  playParts(player, s.parts, frontSpot(player));
  if (s.parts.some((x) => x.t === "st")) { if (s.parts.some((x) => x.t !== "st")) later(player, setLength(s) + 0.3, () => statusOf(player, s, { force: true })); else statusOf(player, s, { force: true }); }
}
const saved = (player, s) => { try { admin().sendToAdminUI(player, "fx.saved", { id: s.id }); } catch { /* ไม่เป็นไร */ } };
function putSet(player, id, set, inGame) {
  const prev = id ? data.sets.find((s) => s.id === id) : null;
  if (id && !prev) return err("ชุดนี้ถูกลบไปแล้ว");
  if (!prev && data.sets.length >= MAX_SETS) return err(`มีได้สูงสุด ${MAX_SETS} ชุด`);
  const s = cleanSet(set || {}, prev);
  if (prev) Object.assign(prev, s); else data.sets.push(s);
  save();
  log("fxLib", player, null, { [prev ? "update" : "create"]: s.name, ...(inGame ? { inGame: true } : {}) });
  saved(player, s);
  return `${prev ? "บันทึก" : "สร้าง"}ชุด "${s.name}" แล้ว`;
}
const extActions = {
  setSave(actor, p) { return need(actor) || putSet(actor, String(p.id || ""), p.set); },
  setCopy(actor, p) {
    const e = need(actor); if (e) return e;
    const src = data.sets.find((s) => s.id === String(p.id || "")); if (!src) return err("ไม่พบชุด");
    if (data.sets.length >= MAX_SETS) return err(`มีได้สูงสุด ${MAX_SETS} ชุด`);
    const cp = cleanSet({ ...clone(src), name: `${src.name.slice(0, 32)} (สำเนา)` });
    data.sets.splice(data.sets.indexOf(src) + 1, 0, cp);
    save();
    log("fxLib", actor, null, { copy: src.name });
    saved(actor, cp);
    return `ทำสำเนา "${src.name}" แล้ว`;
  },
  setDelete(actor, p) {
    const e = need(actor); if (e) return e;
    const s = data.sets.find((x) => x.id === String(p.id || "")); if (!s) return err("ไม่พบชุด");
    data.sets = data.sets.filter((x) => x !== s);
    save();
    log("fxLib", actor, null, { delete: s.name });
    return `ลบชุด "${s.name}" แล้ว · ที่ที่เคยเลือกชุดนี้จะไม่เล่นอะไร`;
  },
  // ▶ ลองกับตัวเอง (เมนูหดเป็นแผงเล็ก) · ส่งชุดที่ยังไม่บันทึกมาลองได้
  setTry(actor, p) { const e = need(actor); if (e) return e; tryParts(actor, cleanSet(p.set || {})); return null; },
  stopTry(actor) { stop(actor); return null; },
  // ปรับในเกม: ปิดเมนูชั่วคราว (ต้องใช้เมาส์ในเกม) เปิดแผงขวา · ปุ่มเปิดเมนู = ยกเลิก แล้วกลับหน้าเดิม
  editStart(actor, p) {
    const e = need(actor); if (e) return e;
    closeEdit(actor); miniOff(actor, false);
    const id = String(p.id || "");
    if (id && !data.sets.some((s) => s.id === id)) return err("ชุดนี้ถูกลบไปแล้ว");
    const s = cleanSet(p.set || {}); s.id = id;
    minis.set(actor.id, true);
    try { host().hold(actor, { onMenuKey: (pl) => { closeEdit(pl); miniOff(pl, true); } }); } catch { /* ไม่เป็นไร */ }
    editing.set(actor.id, { set: s, i: 0, part: "obj", pv: null });
    sendEdit(actor, s);
    showPreview(actor);
    return null;
  },
  editStop(actor) { closeEdit(actor); miniOff(actor, true); return null; },
  // v3.4.0 📤 ไฟล์เสียง
  sndUp(actor, p) { return need(actor) || takeUpload(actor, p); },
  sndName(actor, p) {
    const e = need(actor); if (e) return e;
    const f = String(p.file || ""); if (!isFileSnd(f) || !soundList().some((x) => x.file === f && !x.game)) return err("ไม่มีไฟล์นี้ในคลัง");
    const th = str(p.name, 40), own = { ...(data.fileNames || {}) };
    if (th) own[f] = th; else delete own[f];
    data.fileNames = own; save(); log("fxLib", actor, null, { soundName: f, name: th });
    return `ตั้งชื่อ "${th || f}" แล้ว`;
  },
  sndDel(actor, p) {
    const e = need(actor); if (e) return e;
    const f = String(p.file || ""); if (!isFileSnd(f) || !(data.uploads || []).includes(f)) return err("ลบได้เฉพาะไฟล์ที่เพิ่มจากหน้านี้");
    try { fs.unlinkSync(path.join(SOUND_DIR, f)); } catch { /* ไม่มีแล้ว */ }
    data.uploads = data.uploads.filter((x) => x !== f);
    if (data.fileNames) delete data.fileNames[f];
    save(); log("fxLib", actor, null, { soundDel: f });
    const n = data.sets.filter((s) => s.parts.some((x) => x.file === f || (x.att || []).some((y) => y.file === f))).length;
    return `ลบไฟล์ "${f}" แล้ว${n ? ` · มี ${n} ชุดที่ใช้เสียงนี้อยู่ จะไม่มีเสียงตรงนั้น` : ""}`;
  },
  // v3.3.0 🎮 เสียงของเกม
  gsndFind(actor, p) { const e = need(actor); if (e) return e; try { admin().sendToAdminUI(actor, "fx.gsnd", gameFind(str(p.q, 80), str(p.top, 60))); } catch { /* ไม่เป็นไร */ } return null; },
  gsndHear(actor, p) {
    const e = need(actor); if (e) return e;
    // v3.5.0 ทุกทางที่ไม่ได้เล่น บอกแถบเล่นเสียงด้วย (ไม่ค้างที่ "กำลังสั่งเกม…")
    const tell = (ev, ok, why, bank) => { try { admin().sendToAdminUI(actor, "fx.gplay", { ev, ok, why: why || "", max: HEAR_MAX, bank: bank || "" }); } catch { /* ไม่เป็นไร */ } };
    const typed = String(p.ev || "").trim().replace(/^wwise:/, "").slice(0, 120);
    const fail = (why) => { tell(typed, false, why); return err(why); };
    const ev = gameEv(p.ev), a = audioApi(); if (!ev) return fail("ไม่มีเสียงชื่อนี้ในรายชื่อ และเกมไม่รู้จักชื่อนี้");
    if (!a) return fail("เซิร์ฟยังไม่มีระบบเสียง (Audio)");
    const r = runOf(actor); stopGame(r);
    const row = gameRow(ev), o = { duration: HEAR_MAX }, bank = bankOf(a, ev); if (row && row.stop) o.stopEvent = row.stop; if (bank) o.bank = bank;
    let id = 0;
    try { id = a.playSoundForPlayer(actor, ev, o); if (id) r.snds = [id]; } catch (x) { return fail(`เล่นเสียงไม่ได้: ${x.message}`); }
    if (!id) { tell(ev, false, "เกมไม่ยอมเล่นเสียงนี้", bank); return err(`เกมไม่ยอมเล่น ${ev}`); }
    tell(ev, true, "", bank);
    return `▶ ${ev}${bank ? ` · ชุดเสียง ${bank}` : " · เกมไม่รู้จักชุดเสียงของชื่อนี้ อาจเงียบ"} · ถ้าเงียบ ลองกดอีกครั้ง หรือปิดเมนูแล้วพิมพ์ /soundtest ${ev}`;
  },
  // v3.7.0 📍 จุดเล่นเสียง
  slotSet(actor, p) {
    const e = need(actor); if (e) return e;
    const res = String(p.res || ""), k = String(p.k || ""), v = String(p.v || "");
    const def = (slotDefs.get(res) || []).find((x) => x.k === k); if (!def) return err("ไม่มีจุดนี้ (resource นั้นยังไม่เปิด?)");
    if (v && !soundList().some((x) => x.file === v)) return err("ไม่มีเสียงนี้ในคลัง");
    data.slots = data.slots || {}; data.slots[res] = data.slots[res] || {};
    if (v) data.slots[res][k] = v; else delete data.slots[res][k];
    save(); log("fxLib", actor, null, { slot: `${res}.${k}`, sound: v || "(เดิม)" });
    return v ? `${def.name}: ใช้เสียงใหม่แล้ว (ผู้เล่นได้ยินภายใน ~5 วินาที)` : `${def.name}: กลับเป็นเสียงเดิมแล้ว`;
  },
  // v3.4.0 ⏹ หยุดเสียงที่ลองฟัง · 🚫 ซ่อนเสียงที่ใช้ไม่ได้ออกจากรายชื่อ
  gsndStop(actor) { const e = need(actor); if (e) return e; stopGame(runOf(actor)); return null; },
  gsndHide(actor, p) {
    const e = need(actor); if (e) return e;
    data.gsHide = Array.isArray(data.gsHide) ? data.gsHide : [];
    if (p.all) { const n = data.gsHide.length; data.gsHide = []; save(); log("fxLib", actor, null, { soundUnhideAll: n }); return `คืนเสียงที่ซ่อนไว้ ${n} เสียงแล้ว`; }
    const ev = gameEv(p.ev); if (!ev) return err("ไม่มีเสียงชื่อนี้ในเกม");
    if (!data.gsHide.some((x) => x.toLowerCase() === ev.toLowerCase())) { if (data.gsHide.length >= 7000) return err("ซ่อนได้สูงสุด 7000 เสียง"); data.gsHide.push(ev); }
    save(); log("fxLib", actor, null, { soundHide: ev });
    return `ซ่อน ${ev} ออกจากรายชื่อแล้ว`;
  },
  // v3.8.0 🚫 ซ่อน Blueprint ที่ใช้ไม่ได้ออกจากตัวเลือกของโผล่
  bpHide(actor, p) {
    const e = need(actor); if (e) return e;
    data.bpHide = Array.isArray(data.bpHide) ? data.bpHide : [];
    if (p.all) { const n = data.bpHide.length; data.bpHide = []; save(); log("fxLib", actor, null, { bpUnhideAll: n }); return `คืน Blueprint ที่ซ่อนไว้ ${n} ชิ้นแล้ว`; }
    const v = String(p.p || ""); if (!/^\/Game\/[A-Za-z0-9_\/.\-]{1,300}_C$/.test(v)) return err("ที่อยู่ Blueprint ไม่ถูกต้อง");
    if (!data.bpHide.includes(v)) { if (data.bpHide.length >= 7000) return err("ซ่อนได้สูงสุด 7000 ชิ้น"); data.bpHide.push(v); }
    save(); log("fxLib", actor, null, { bpHide: v });
    return `ซ่อน ${v.split("/").pop().split(".")[0]} ออกจากรายชื่อแล้ว`;
  },
  gsndAdd(actor, p) {
    const e = need(actor); if (e) return e;
    const ev = gameEv(p.ev); if (!ev) return err("ไม่มีเสียงชื่อนี้ในเกม");
    data.gsnd = Array.isArray(data.gsnd) ? data.gsnd : [];
    const name = str(p.name, 40), had = data.gsnd.find((g) => g.ev.toLowerCase() === ev.toLowerCase());
    if (had) { had.name = name; save(); log("fxLib", actor, null, { soundName: ev, name }); return `ตั้งชื่อ "${name || ev}" แล้ว`; }
    if (data.gsnd.length >= GAME_MAX) return err(`คลังมีเสียงของเกมได้สูงสุด ${GAME_MAX} เสียง`);
    data.gsnd.push({ ev, name }); save();
    log("fxLib", actor, null, { soundAdd: ev });
    return `เอา "${name || ev}" เข้าคลังเสียงแล้ว`;
  },
  gsndDel(actor, p) {
    const e = need(actor); if (e) return e;
    const ev = String(p.ev || "").toLowerCase(), had = (data.gsnd || []).find((g) => g.ev.toLowerCase() === ev); if (!had) return err("ไม่มีเสียงนี้ในคลัง");
    data.gsnd = data.gsnd.filter((g) => g !== had); save();
    log("fxLib", actor, null, { soundDel: had.ev });
    const n = data.sets.filter((s) => s.parts.some((x) => x.file === GPRE + had.ev || (x.att || []).some((y) => y.file === GPRE + had.ev))).length;
    return `เอา "${had.name || had.ev}" ออกจากคลังแล้ว${n ? ` · มี ${n} ชุดที่ใช้เสียงนี้อยู่ ยังเล่นได้เหมือนเดิม` : ""}`;
  },
};
const editing = new Map();   // player.id -> { set, i, part, pv, anchor }
function sendEdit(player, s) {
  const names = {};
  for (const k of ["anims", "props"]) for (const x of libList(k)) names[x.path] = x.name;
  const used = new Set(s.parts.flatMap((x) => [x.path, ...(x.att || []).map((a) => a.path)]));
  for (const x of fxCatalog()) if (used.has(x.path)) names[x.path] = x.name;
  send(player, "pkfx:edit", { set: s, names, sounds: Object.fromEntries(soundList().map((x) => [x.file, x.name])) });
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
  const ed = editing.get(player.id); if (!ed) return;
  const sel = ed.set.parts[ed.i], kind = sel ? sel.t : "", it = kind === "obj" || kind === "fx" ? sel : null;   // ส่วนอื่นไม่มีตัวอย่างค้าง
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
    if (kind === "fx") { if (it.path) add(it.path, fxPose(fake, it, sp), it.scale); }
    else for (const a of it.att || []) if (a.t === "fx" && a.path) add(a.path, attPose(pv.P, a), a.scale);
  };
  let ring = null;
  if (kind === "obj") {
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
  const id = ed.set.id, take = () => { const s = cleanSet(d.set || {}); s.id = id; return s; };   // เลขชุดยึดตามที่เปิดมา
  if (d.op === "cancel") { closeEdit(player); miniOff(player, true); return; }
  if (d.op === "sel" || d.op === "pose") {   // เลือกส่วน หรือหมุนด้วยวงแหวน
    ed.set = take(); ed.i = int(d.i, 0, MAX_PARTS, 0); ed.part = /^(obj|a[0-2])$/.test(String(d.part || "")) ? String(d.part) : "obj";
    if (d.op === "sel") ed.anchor = null;
    showPreview(player, d.op === "pose");
    return;
  }
  if (d.op === "play") {
    const s = take(); ed.set = s;
    const only = Number(d.only), one = only >= 0 && s.parts[only] ? { ...s, parts: [{ ...s.parts[only], d: 0 }] } : s;
    dropPreview(ed);   // ซ่อนของตัวอย่างตอนเล่น แล้วค่อยกลับมา
    const back = setTimeout(() => { if (editing.get(player.id) === ed) showPreview(player); }, (setLength(one) + 0.8) * 1000);
    ed.pv = { obj: "", fx: [], loop: null, back };
    tryParts(player, one);
    return;
  }
  if (d.op === "save") {
    const r = putSet(player, id, take(), true);
    if (r && r.error) return send(player, "pkfx:edit", { toast: r.error });
    closeEdit(player);
    miniOff(player, true);
  }
});

// แบบเก่าที่ระบบอื่นยังเรียก: anim = มีท่า · hand = มีของในมือ · ไม่ระบุ / combo = ทุกชุด
const HAS = { anim: (x) => x.t === "hold" && !!(x.clip || (x.prop && savedPose(x.prop))), hand: (x) => x.t === "hold" && !!x.prop, snd: (x) => x.t === "snd", fx: (x) => x.t === "fx", obj: (x) => x.t === "obj", st: (x) => x.t === "st" };
const api = {
  version: VERSION,
  /** v3.0.0 ชุดแบบเดียว: ระบบอื่นใช้ช่องเดียวเลือกชื่อชุดได้เลย */
  oneKind: true,
  /** รายการชุด [{ id, name, len }] · kind (anim/snd/fx/hand/obj/st) = เฉพาะชุดที่มีส่วนนั้น */
  list(kind) { const f = HAS[kind]; return data.sets.filter((s) => !f || s.parts.some(f)).map((s) => ({ id: s.id, name: s.name, len: Math.round(setLength(s) * 10) / 10 })); },
  /** items = ชุดนี้มีส่วนไหนบ้าง [{ k, id }] */
  get(kind, id) { const s = setById(kind, id); return s ? { ...clone(s), items: Object.keys(HAS).filter((k) => s.parts.some(HAS[k])).map((k) => ({ k, id: s.id })) } : null; },
  length(kind, id) { return setLength(setById(kind, id)); },
  play, stop, status,
  /** รายชื่อไฟล์ใน 🔊 คลังเสียง [{ file, name }] */
  sounds(o) { return soundList().filter((x) => !x.game || (o && o.game)).map((x) => ({ file: x.file, name: x.name, ...(x.game ? { game: true } : {}) })); },
  /** v3.1.0 เล่นไฟล์เสียงจากคลังเสียงเลย (ไม่ต้องสร้างชุด) · near = คนรอบๆ ได้ยินด้วย (range เมตร) */
  playSound(player, file, o = {}) { file = String(file || ""); if (!player || !isSound(file) || !soundList().some((x) => x.file === file)) return false; playSnd(player, { items: [{ file, vol: Math.max(0, Math.min(100, Number(o.vol) || 100)), d: 0 }], hear: o.near ? "near" : "me", range: Number(o.range) || 15 }, o.spot || null); return true; },
  /** ชุดนี้มีส่วนสถานะไหม (เลขชุด หรือ "") */
  // v3.6.0 ให้ resource อื่น (ฟาร์ม) ใช้ชุด ✂️ เก็บแบบ Diffindo / สร้างชุดจากค่าเดิมของตัวเอง
  diffSet() { addDiffSet(); return data.sets.some((x) => x.id === DIFF_SET) ? DIFF_SET : ""; },
  saveSet(p) { const set = cleanSet(p || {}); if (!set.parts.length) return ""; data.sets.push(set); save(); return set.id; },
  soundSlots: (res, list) => slotRegister(res, list),   // v3.7.0 📍 เรียกซ้ำได้ (ทุกไม่กี่วินาที) = ได้ค่าล่าสุด
  comboStatus(id) { const s = setById("combo", id); return s && s.parts.some(HAS.st) ? s.id : ""; },
  /** ใครเห็นหน้าจัดชุดในหน้า กระเป๋า ได้ */
  canEdit: (player) => can(player, "fxLib"),
  /** ระบบอื่นบอกว่าใช้ชุดไหนอยู่ (ขึ้นใน "ใช้ที่") · fn() -> [{ kind, id, where }] */
  registerUsage(resource, fn) { if (resource && typeof fn === "function") usageFns.set(String(resource), fn); },
  unregisterUsage(resource) { usageFns.delete(String(resource)); },
};
Exports.register("api", api);

function registerWithAdmin() {
  const a = admin();
  if (!a) { console.error(`[${RES}] ${HOST} not found! ต้องเปิด ${HOST} ก่อน (หน้าจัดชุด อยู่ในหน้า กระเป๋า ของเมนู ADMIN)`); return false; }
  a.registerPerms(PERMS);
  a.registerExtension({
    id: "fxlib", resource: RES, script: `/${RES}/ui/admin-ext.js?v=${VERSION}`, styles: [`/${RES}/ui/admin-ext.css?v=${VERSION}`],
    state: extState,
    act(player, type, d) { const fn = extActions[type]; return fn ? fn(player, d || {}) : null; },
  });
  return true;
}
// ผล "🎬 เล่นชุด" ในคำสั่งคลิกขวาของไอเท็ม (Portkey_Bag) · ค่าที่เก็บ "combo:<เลขชุด>"
const refSet = (v) => { const [k, ...id] = String(v || "").split(":"); return setById(k, id.join(":")); };
function bagUses() {
  const b = bag(), out = []; let cat = {};
  try { cat = b && typeof b.catalog === "function" ? b.catalog() : {}; } catch { cat = {}; }
  for (const [id, it] of Object.entries(cat || {})) for (const c of (it && (it.cmds || it.commands)) || []) for (const e of c.effects || []) if (e.type === "fxset" && e.set) out.push({ ref: String(e.set), where: `ไอเท็ม ${it.label || id}` });
  return out;
}
// ไอเท็มที่เลือกไว้ตั้งแต่ก่อน v3.0.0 เก็บค่าแบบ "anim:<เลขชุด>": ใส่ไว้ท้ายรายการให้ช่องเลือกยังขึ้นชื่อถูก
const FX_OPTS = () => [["", "(เลือกชุด)"], ...data.sets.map((x) => [`combo:${x.id}`, x.name]), ...[...new Set(bagUses().map((u) => u.ref))].filter((r) => !r.startsWith("combo:") && refSet(r)).map((r) => [r, refSet(r).name])];
const BAG_EFFECT = {
  type: "fxset", label: "เล่นชุดเอฟเฟกต์", icon: "🎬", resource: RES,
  fields: [{ key: "set", label: "ชุด", kind: "select", options: FX_OPTS, default: "" }],
  check(player, e) { return refSet(e.set) ? null : "ชุดเอฟเฟกต์นี้ถูกลบไปแล้ว (แจ้งแอดมิน)"; },
  run(player, e) {
    const s = refSet(e.set); if (!s) return;
    stop(player);
    const len = playParts(player, s.parts, null);
    if (s.parts.some((x) => x.t === "st")) later(player, len + 0.3, () => statusOf(player, s));
  },
};
function registerBagEffect() {
  const b = bag(); if (!b || typeof b.registerEffect !== "function") return false;
  try { b.registerEffect(BAG_EFFECT); } catch (e) { console.warn(`[${RES}] bag effect: ${e.message}`); return false; }
  return true;
}
// ไอเท็มไหนใช้ชุดไหน (ขึ้นใน "ใช้ที่")
usageFns.set("Portkey_Bag", () => bagUses().map((u) => { const s = refSet(u.ref); return { id: s ? s.id : u.ref.split(":").slice(1).join(":"), where: u.where }; }));

// /fxcheck (ภาษาอังกฤษ: แชทในเกมไม่มีฟอนต์ไทย)
Events.on("chatCommand", (p, message, command) => {
  if (String(command || "").toLowerCase().replace(/^\//, "") !== "fxcheck") return;
  const say = (t) => { try { p.sendChat(`[FX] ${t}`); } catch { /* ออกไปแล้ว */ } };
  if (!can(p, "fxLib")) return say("Admins only (rank needs the effect sets permission).");
  const u = usageOf(), ids = new Set(data.sets.map((s) => s.id)), lost = Object.keys(u).filter((id) => !ids.has(id) && !id.startsWith("clip:") && !id.startsWith(LIB_PRE) && !Object.keys(data.alias).some((a) => a.endsWith(`:${id}`)));
  const old = readJson(path.join(DATA_DIR, "sets-before-v3.json"), null), n = old ? OLD_KINDS.reduce((m, k) => m + (Array.isArray(old[k]) ? old[k].length : 0), 0) : 0;
  say(`Portkey_Effects v${VERSION} - sets: ${data.sets.length}, in use: ${data.sets.filter((s) => u[s.id]).length}`);
  say(`Old sets converted: ${old ? `OK - ${n} (backup sets-before-v3.json)` : "none"}`);
  say(`Choices pointing to a missing set: ${lost.length ? lost.length : "OK - none"}`);
  say(`Page (ADMIN > Bag > Items): ${host() && bag() ? (typeof bag().savedPose === "function" ? "OK" : "Portkey_Bag too old, need 2.32.0+") : "MISSING sixski-admin or Portkey_Bag"}`);
  say(`Game sounds: list ${gameList().length}${gameList().length ? "" : " (gamedata/sounds.tsv MISSING)"}, in library ${(data.gsnd || []).length}, Audio ${audioApi() ? "OK" : "MISSING"}`);
  say(`Libraries: sounds ${soundList().length}, game effects ${fxCatalog().length}${fxOk() ? "" : " (Fx MISSING)"}, poses ${libList("anims").length}, held items ${libList("props").length}`);
});
Events.on("playerDisconnect", (player) => { const ed = editing.get(player.id); if (ed) dropPreview(ed); editing.delete(player.id); const r = running.get(player.id); if (r) { r.timers.forEach(clearTimeout); [...r.objs].forEach((j) => endObj(player, j)); r.fx.forEach((k) => { try { Fx.destroy(k); } catch { /* ไม่เป็นไร */ } }); } running.delete(player.id); });

let started = false;
function startUp() {
  if (started) return;
  started = true;
  addStarters();
  addGameStarters();
  flush();
  registerWithAdmin();
  registerBagEffect();
  console.log(`[${RES}] v${VERSION} ready · ชุด ${data.sets.length} · เสียงของเกม ${gameList().length}${migrated ? ` (แปลงจากแบบเก่า ${migrated.from} ชุด)` : ""}`);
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
  for (const [id, ed] of editing) { dropPreview(ed); const p = allOnline().find((x) => x.id === id); if (p) miniOff(p, false); }
  flush();
  try { admin() && admin().unregisterExtension("fxlib"); } catch { /* ไม่เป็นไร */ }
  try { const b = bag(); if (b && b.unregisterEffect) b.unregisterEffect("fxset"); } catch { /* ไม่เป็นไร */ }
  started = false;
});
