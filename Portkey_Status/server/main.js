// =====================================================================
// Portkey_Status (ฝั่งเซิร์ฟเวอร์)  v1.11.0
// v1.11.0 เว็บ: แชทและคำสั่งที่พิมพ์อยู่ในหน้า Log (Portkey_Chat 1.6.0) · /statuscheck บอกสถานะ
// v1.10.0 หน้าต่างข้อมูลผู้เล่นในเว็บ (สิทธิ์ webInfo) · ข้อมูลส่วนตัวอยู่ใน web-people.txt แยกจาก web-live.json ที่ทุกคนในเว็บเห็น
// v1.9.0 หน้า Log ในเว็บ (สิทธิ์ webLog) · /statuscheck บอกสถานะ Log
// v1.8.0 รี / ปิดเซิร์ฟต้องใส่เหตุผล · รีจากในเกมขึ้นในประวัติของเว็บพร้อมชื่อ · สิทธิ์ดูประวัติแชทในเว็บ (Portkey_Chat 1.5.0 · start-server 1.7.0)
// v1.7.0 เว็บ: พิมพ์ประกาศ (sixski-admin 1.22.0) · Update Database = อัปตัวเซิร์ฟ ArcaneMP ทันทีหรือตั้งเวลา (start-server 1.6.0)
// v1.6.2 แก้: กดรี / ปิดจากเว็บแล้วเงียบ (อ่านชื่อกับนาทีสลับกัน)
// v1.6.1 10 วินาทีสุดท้าย: ธงแดงสั่น แทนป้ายกลางจอ (sixski-hud 3.6.1)
// v1.6.0 ก่อนรี: ริบบิ้นประกาศ + ธงแดงนับถอยหลัง (sixski-hud 3.6.0) · รีสตาร์ทฉุกเฉินเลือกเวลาได้ ยกเลิกได้ · ใช้ร่วมกับเว็บ (start-server 1.5.0)
// v1.5.1 เว็บ: เช็กอัปเดตก่อน แล้วเลือกอัปทีละตัวหรือทั้งหมด (โค้ดอยู่ใน web-control · start-server 1.4.0)
// v1.5.0 รี/ปิดเซิร์ฟ: นับถอยหลัง 10 วินาทีกลางบนจอ (sixski-hud 3.3.0) ทุกทาง รวมรอบอัตโนมัติ
// v1.4.1 เว็บ: อัปเดตสคริปต์กดครั้งเดียว โหลดเข้าเซิร์ฟเอง (โค้ดอยู่ใน web-control · ไฟล์นี้ไม่มีอะไรเปลี่ยน)
// v1.4.0 เว็บ: รหัสผ่านที่คิดเอง · สิทธิ์อัปเดตสคริปต์
// v1.3.0 เว็บควบคุมเซิร์ฟ: /webcode · สิทธิ์เว็บ 3 อย่างในหน้าสิทธิ์ยศ · ตัวเว็บอยู่ที่ web-control/ เปิดโดย start-server.ps1
// v1.2.0 เตือน 15/10/5/2 นาที · รีเซิร์ฟอัตโนมัติ: เขียน restart.request ให้ start-server.ps1 ปิดแล้วเปิดเซิร์ฟใหม่
// v1.1.0 นักเรียนแต่ละบ้าน (Portkey_Dormitory) · เวลารีเซิร์ฟ + เตือนก่อนรี
// 🟢 สถานะเซิร์ฟในห้อง Discord ผ่าน Webhook (ไม่ต้องมีบอท)
// - การ์ด 1 ใบ แก้ใบเดิมทุก 1 นาที: ออนไลน์ / กำลังรีสตาร์ท / ปิดอยู่ · ผู้เล่น · เปิดเมื่อ · อัปเดตล่าสุด
// - ปุ่ม "เข้าเซิร์ฟ": Discord รับแค่ลิงก์เว็บ จึงเปิดหน้า docs/join (GitHub Pages) แล้วหน้านั้นเปิด arcanemp://
// - เซิร์ฟเปิดใหม่ = ส่งข้อความ "เซิร์ฟเปิดแล้ว" (ลบอันเก่า) · restart แค่ resource นี้ไม่ส่ง
// - ตั้งค่าในเมนู Home › สถานะ Discord (sixski-admin) · /statuscheck · console: pkstatus
// ข้อมูลอยู่ที่ data/Portkey_Status/ · URL ของ Webhook เป็นความลับ ไม่ขึ้น git ไม่ส่งให้เครื่องผู้เล่น
// เซิร์ฟเด้ง = resource ดับไปด้วย การ์ดจะค้าง ให้ดู "อัปเดตล่าสุด"
// =====================================================================
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const RES = "Portkey_Status";
const VERSION = "1.11.0";
const HOST = "sixski-admin";
const PAGE_ID = "dcstatus";
const PERM = "manage";
const TICK_MS = 60e3;
const RESTART_MAX_MS = 15 * 60e3;   // กดแจ้งรีสตาร์ทแล้วไม่ได้ปิดจริง = กลับเป็นออนไลน์เอง
const ANNOUNCE_MAX_MS = 10 * 60e3;  // ส่ง "เซิร์ฟเปิดแล้ว" ไม่สำเร็จเกินนี้ = เลิกลอง
const SAME_BOOT_SEC = 60;
const WARN_MINS = [15, 10, 5, 2];   // เตือนก่อนรีเซิร์ฟ (นาที)
const FRESH_MS = 10 * 60e3;         // เปิดมาไม่ถึงนี้ = มีคนรีไปก่อนเวลาแล้ว (ใช้ตอนไม่มีตัวรีอัตโนมัติ)
const COUNT_MS = 10e3;              // นับถอยหลังบนจอก่อนรี / ปิดเซิร์ฟ
const HUD_NEED = [3, 3];            // sixski-hud รุ่นที่มีป้ายนับถอยหลัง
const PLAN_MINS = [0, 1, 3, 5, 10, 15];   // รี / ปิดเซิร์ฟที่คนสั่ง: เลือกได้กี่นาที (0 = นับ 10 วินาทีแล้วทำเลย)
const BASE_MAX_MS = 16 * 60e3;       // Update Database: เว็บส่งแผนมาตอนเหลือ 15 นาที บอกเวลาที่แน่นอนมาด้วย
const SKIP_MS = 15 * 60e3;          // คนสั่งรีก่อนรอบอัตโนมัติไม่เกินนี้ = ข้ามรอบนั้น จะได้ไม่รีซ้ำ
const LAUNCHER_ALIVE_MS = 60e3;     // start-server.ps1 เขียน launcher.json ทุก 10 วินาที
const WEB_PERMS = [["web", "v", "เข้าเว็บดูได้"], ["webPower", "p", "รีเซิร์ฟ / เปิด / ปิดเซิร์ฟ ในเว็บ"], ["webCmd", "c", "พิมพ์คำสั่งในเว็บ (ได้ทุกคำสั่ง ให้เฉพาะคนที่ไว้ใจ)"], ["webUpdate", "u", "อัปเดตสคริปต์จาก GitHub ในเว็บ"], ["webBase", "b", "Update Database (อัปตัวเซิร์ฟ ArcaneMP) ในเว็บ"], ["webChat", "h", "ดูประวัติแชทของผู้เล่นในเว็บ (ย้อนหลัง 7 วัน)"], ["webLog", "l", "ดู Log ในเซิร์ฟในเว็บ (ย้อนหลัง 30 วัน เห็นว่าใครส่งของให้ใคร)"], ["webInfo", "i", "ดูข้อมูลผู้เล่นในเว็บ (Discord Steam Epic IP เงิน เป็นข้อมูลส่วนตัว ให้เฉพาะคนที่ไว้ใจ)"]];
const WEB_CODE_MS = 5 * 60e3, WEB_KEEP_MS = 31 * 86400e3;   // อายุเลข 6 หลัก · จำคนที่เคยขอเลขไว้นานกว่าที่เว็บจำเบราว์เซอร์ (30 วัน)
const LATE_MS = 2 * 60e3;           // เลยเวลาไม่เกินนี้ยังนับว่าถึงรอบ
const DAY_MS = 86400e3, TH_MS = 7 * 3600e3;   // เวลาไทย (ไม่มีเวลาออมแสง)
const HOUSES = [["Gryffindor", "🦁 กริฟฟินดอร์"], ["Slytherin", "🐍 สลิธีริน"], ["Ravenclaw", "🦅 เรเวนคลอ"], ["Hufflepuff", "🦡 ฮัฟเฟิลพัฟ"]];
const JOIN_PAGE = "https://portkeypro.github.io/Newportkey/join/";
const ICON_URL = "https://raw.githubusercontent.com/portkeypro/Newportkey/main/docs/join/icon.png";
const URL_RE = /^https:\/\/(?:(?:canary|ptb)\.)?discord(?:app)?\.com\/api\/webhooks\/\d{5,30}\/[\w-]{20,200}$/;
const OPEN_TEXT = "🟢 เซิร์ฟเปิดแล้ว เข้าเล่นได้เลย";

// ---------------------------------------------------------------------
// เชื่อมกับ resource อื่น
// ---------------------------------------------------------------------
function admin() { try { const a = Exports.get(HOST, "api"); return a && typeof a.registerPage === "function" ? a : null; } catch { return null; } }
const can = (p) => { try { const a = admin(); return !!(a && a.can(p, `${RES}.${PERM}`)); } catch { return false; } };
const log = (actor, detail) => { try { admin() && admin().log("dcstatus", actor, null, detail); } catch { /* ไม่เป็นไร */ } };
const refreshPage = () => { try { admin() && admin().refreshPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } };
function say(p, text) {
  try { Chat.sendToPlayer(p, text, { author: "🟢 สถานะเซิร์ฟ", color: 0x9be37aff }); }
  catch { try { p.sendChat(text); } catch { /* ออกไปแล้ว */ } }
}
function onlinePlayers() { try { return [...(PlayerManager.getAll() || [])].filter(Boolean); } catch { return []; } }
const playerCount = () => onlinePlayers().length;
/** นักเรียนแต่ละบ้านเป็นข้อความ · ไม่มี Portkey_Dormitory = "" · รุ่นเก่ากว่า 0.4.3 = มีแต่จำนวนออนไลน์ */
function houseText() {
  let d = null;
  try { d = Exports.get("Portkey_Dormitory", "api"); } catch { /* ไม่ได้เปิด */ }
  if (!d || typeof d.houseOf !== "function") return "";
  const on = {}; let none = 0, all = null;
  for (const p of onlinePlayers()) { let h = ""; try { h = d.houseOf(p); } catch { /* นับเป็นไม่มีบ้าน */ } if (h) on[h] = (on[h] || 0) + 1; else none++; }
  try { if (typeof d.houseCounts === "function") all = d.houseCounts(); } catch { /* ใช้แค่ออนไลน์ */ }
  const lines = HOUSES.map(([h, th]) => `${th} **${on[h] || 0}**${all ? ` / ${Number(all[h]) || 0}` : ""}`);
  if (none) lines.push(`🎩 ยังไม่มีบ้าน **${none}**`);
  return lines.join("\n");
}

// ---------------------------------------------------------------------
// ไฟล์
// ---------------------------------------------------------------------
function findResDir() {
  const tries = [];
  try { if (typeof __dirname === "string") tries.push(path.resolve(__dirname, "..")); } catch { /* ไม่มี __dirname */ }
  tries.push(path.join(process.cwd(), "resources", RES));
  for (const dir of tries) if (fs.existsSync(path.join(dir, "package.json"))) return dir;
  return tries[tries.length - 1];
}
const ROOT = process.env.PKSTATUS_ROOT || path.resolve(findResDir(), "..", "..");
const DATA_DIR = path.join(ROOT, "data", RES);
function readJson(file) { try { const v = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); return v && typeof v === "object" ? v : {}; } catch { return {}; } }
function writeJson(name, value) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const file = path.join(DATA_DIR, name), tmp = file + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(value, null, 2)); fs.renameSync(tmp, file);
    return true;
  } catch (e) { console.error(`[${RES}] save ${name} failed: ${e.message}`); return false; }
}
const serverJson = readJson(path.join(ROOT, "server.json"));
const MAX = Number(serverJson.maxplayers) > 0 ? Math.floor(Number(serverJson.maxplayers)) : 32;

/** "ไอพีหรือโดเมน[:พอร์ต]" → แบบสะอาด · ผิด = null */
function cleanAddress(v) {
  const s = String(v || "").trim().replace(/^arcanemp:\/\//i, "").replace(/\/$/, "").toLowerCase();
  const m = /^([a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?)(?::(\d{1,5}))?$/.exec(s);
  if (!m || m[1].includes("..")) return null;
  if (/^[\d.]+$/.test(m[1]) && !(/^\d{1,3}(\.\d{1,3}){3}$/.test(m[1]) && m[1].split(".").every((n) => Number(n) <= 255))) return null;
  if (m[2] !== undefined && !(Number(m[2]) >= 1 && Number(m[2]) <= 65535)) return null;
  return m[1] + (m[2] ? `:${Number(m[2])}` : "");
}
/** ชื่อที่โชว์ใน Discord · Discord ไม่รับชื่อที่มีคำว่า discord / clyde */
function cleanName(v) {
  const s = String(v || "").replace(/[\u0000-\u001f`*_~|<>@\\]/g, "").trim().slice(0, 60);
  return s && !/discord|clyde/i.test(s) ? s : null;
}
/** "6:00, 18.00" → ["06:00", "18:00"] เรียงแล้ว · ว่าง = [] · ผิด = null */
function cleanTimes(v) {
  const out = new Set();
  for (const s of (Array.isArray(v) ? v : String(v == null ? "" : v).split(/[\s,]+/)).map(String).filter(Boolean)) {
    const m = /^(\d{1,2})[:.](\d{2})$/.exec(s);
    if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
    out.add(`${m[1].padStart(2, "0")}:${m[2]}`);
  }
  return out.size > 8 ? null : [...out].sort();
}
/** รอบรีเซิร์ฟแรกที่เวลา >= from (ms) หรือ 0 = ไม่มี */
function slotAfter(from) {
  const day = Math.floor((from + TH_MS) / DAY_MS) * DAY_MS - TH_MS;
  const at = config.times.map((t) => day + (Number(t.slice(0, 2)) * 60 + Number(t.slice(3))) * 60e3);
  return at.length ? at.find((t) => t >= from) || at[0] + DAY_MS : 0;
}
/** รอบถัดไปที่จะรีจริง (ไม่นับรอบที่ข้ามเพราะเพิ่งมีคนสั่งรี) */
function nextSlot(now = Date.now()) { const s = slotAfter(now + 1); return s && s === state.passed ? slotAfter(s + 1) : s; }
const clockTH = (ms) => new Date(ms + TH_MS).toISOString().slice(11, 16);
const rawCfg = readJson(path.join(DATA_DIR, "config.json"));
const config = {
  url: URL_RE.test(String(rawCfg.url || "")) ? rawCfg.url : "",
  address: cleanAddress(rawCfg.address) || "",
  name: cleanName(rawCfg.name) || "Portkey",
  card: rawCfg.card !== false, players: rawCfg.players !== false, announce: rawCfg.announce !== false,
  houses: rawCfg.houses !== false, warn: rawCfg.warn !== false, auto: rawCfg.auto !== false,
  times: (rawCfg.times === undefined ? null : cleanTimes(rawCfg.times)) || ["06:00", "18:00"],
};
const rawState = readJson(path.join(DATA_DIR, "state.json"));
const idOf = (v) => (/^\d{5,30}$/.test(String(v || "")) ? String(v) : "");
const state = {
  cardId: idOf(rawState.cardId), openId: idOf(rawState.openId),
  boot: Number(rawState.boot) || 0, restartAt: Number(rawState.restartAt) || 0,
  announceUntil: Number(rawState.announceUntil) || 0,
  warnId: idOf(rawState.warnId), warnDue: Number(rawState.warnDue) || 0,         // รอบที่ยังต้องส่งเตือนใน Discord
  warnedMin: Number(rawState.warnedMin) || 0, warned: Number(rawState.warned) || 0, passed: Number(rawState.passed) || 0,    // รอบที่เตือนแล้ว / ถึงเวลาแล้ว
  plan: cleanPlan(rawState.plan),                       // รี / ปิดที่คนสั่งไว้ { kind, at, mins, why }
  sayText: String(rawState.sayText || "").slice(0, 400), sayUntil: Number(rawState.sayUntil) || 0,   // ข้อความเรื่องแผนนี้ที่ยังต้องส่งใน Discord
};
function cleanPlan(p) {
  const base = !!p && p.base === true && p.kind === "restart" && Number.isInteger(p.mins) && p.mins >= 0 && p.mins <= 15;
  return p && (p.kind === "restart" || p.kind === "stop") && Number(p.at) > 0 && (base || PLAN_MINS.includes(p.mins)) ? { kind: p.kind, at: Number(p.at), mins: p.mins, why: p.why === "web" ? "web" : "admin", ...(base ? { base } : {}) } : null;
}
const saveConfig = () => writeJson("config.json", config);
const saveState = () => writeJson("state.json", state);
const maskUrl = (u) => { const m = /\/webhooks\/(\d+)\/([\w-]+)$/.exec(u || ""); return m ? `…/webhooks/${m[1].slice(0, 4)}…/${m[2].slice(0, 4)}…` : ""; };
const bootSec = () => Math.round(Date.now() / 1000 - process.uptime());

// ---------------------------------------------------------------------
// ส่งไป Discord
// ---------------------------------------------------------------------
const stat = { lastOk: 0, lastErr: "", lastErrAt: 0 };
let waitUntil = 0;      // โดนจำกัดความถี่ (429) = พักถึงเวลานี้
let plainLink = false;  // Discord ไม่รับปุ่มจาก Webhook นี้ = ใช้ลิงก์ในการ์ดแทน
const ERR_TH = { webhook: "ลิงก์ Webhook ใช้ไม่ได้แล้ว (ถูกลบ?) สร้างใหม่แล้วใส่อีกครั้ง", rate: "Discord ให้รอสักครู่", net: "ต่อ Discord ไม่ได้" };

async function call(method, url, body, ms = 10000) {
  if (Date.now() < waitUntil) throw Object.assign(new Error("rate limited, waiting"), { th: ERR_TH.rate });
  let r;
  try {
    r = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(ms) });
  } catch (e) { throw Object.assign(new Error(`network: ${e && e.message}`), { th: ERR_TH.net }); }
  let j = null;
  try { j = await r.json(); } catch { /* 204 ไม่มีเนื้อหา */ }
  if (r.ok) return j || {};
  const err = Object.assign(new Error(`HTTP ${r.status}${j && j.message ? ` ${String(j.message).slice(0, 120)}` : ""}`), { status: r.status, code: j && j.code });
  err.th = `Discord ตอบ ${r.status}`;
  if (r.status === 429) { waitUntil = Date.now() + Math.max(1, Number(j && j.retry_after) || 5) * 1000; err.th = ERR_TH.rate; }
  else if (r.status === 401 || (r.status === 404 && err.code !== 10008)) err.th = ERR_TH.webhook;
  throw err;
}
const goneMessage = (e) => e.status === 404 && e.code === 10008;
const joinLink = () => (config.address ? `${JOIN_PAGE}#${config.address}` : "");
const FACE = {
  on: ["🟢 ออนไลน์", 0x23a55a, () => `${config.name} เปิดให้เล่นอยู่`],
  restart: ["🟡 กำลังรีสตาร์ท", 0xf0b232, () => "รอสักครู่ เดี๋ยวกลับมานะ"],
  off: ["🔴 ปิดอยู่", 0xf23f43, () => "เซิร์ฟปิดอยู่ตอนนี้"],
};
function buildCard(mode) {
  const [title, color, text] = FACE[mode], on = mode === "on", link = on ? joinLink() : "";
  const fields = [];
  if (config.players) fields.push({ name: "ผู้เล่น", value: on ? `${playerCount()} / ${MAX}` : "-", inline: true });
  if (on) fields.push({ name: "เปิดเมื่อ", value: `<t:${bootSec()}:R>`, inline: true });
  fields.push({ name: "อัปเดตล่าสุด", value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true });
  const houses = on && config.houses ? houseText() : "";
  if (houses) fields.push({ name: "นักเรียนแต่ละบ้าน (ออนไลน์ / ทั้งหมด)", value: houses });
  if (on && config.times.length) fields.push({ name: `🔁 รีเซิร์ฟทุกวัน ${config.times.map((t) => `${t} น.`).join(" และ ")}`, value: `รอบถัดไป <t:${nextSlot() / 1000}:R>` });
  return {
    content: "",
    embeds: [{ title, color, description: text() + (link && plainLink ? `\n\n**[🎮 เข้าเซิร์ฟ](${link})**` : ""), thumbnail: { url: ICON_URL }, fields }],
    components: link && !plainLink ? [{ type: 1, components: [{ type: 2, style: 5, label: "เข้าเซิร์ฟ", emoji: { name: "🎮" }, url: link }] }] : [],
    allowed_mentions: { parse: [] },
  };
}
const who = () => ({ username: config.name, avatar_url: ICON_URL });
async function putCard(url, mode, ms) {
  const send = async () => {
    const body = buildCard(mode);
    if (state.cardId) {
      try { await call("PATCH", `${url}/messages/${state.cardId}?with_components=true`, body, ms); return; }
      catch (e) { if (!goneMessage(e)) throw e; state.cardId = ""; saveState(); }   // มีคนลบการ์ด = ส่งใบใหม่
    }
    const r = await call("POST", `${url}?wait=true&with_components=true`, { ...who(), ...body }, ms);
    state.cardId = idOf(r.id); saveState();
  };
  try { await send(); }
  catch (e) {
    if (e.status !== 400 || plainLink || mode !== "on" || !joinLink()) throw e;
    plainLink = true;
    console.warn(`[${RES}] Discord refused the button (${e.message}), using a text link instead`);
    await send();
  }
}
async function dropMessage(url, id) {
  if (!url || !id) return;
  try { await call("DELETE", `${url}/messages/${id}`); } catch (e) { if (!goneMessage(e)) console.warn(`[${RES}] delete old message failed: ${e.message}`); }
}

// ทำทีละอย่างตามลำดับ (การ์ดสีแดงตอนปิดต้องไม่ถูกการ์ดเขียวที่ส่งค้างอยู่ทับ)
let chain = Promise.resolve();
function queue(fn) {
  const p = chain.then(async () => {
    try { const r = await fn(); if (r !== false) { stat.lastOk = Date.now(); stat.lastErr = ""; } return true; }
    catch (e) { stat.lastErr = e.th || "ส่งไม่ได้"; stat.lastErrAt = Date.now(); console.error(`[${RES}] discord failed: ${e.message}`); return false; }
  });
  chain = p;
  return p.then((ok) => { refreshPage(); return ok; });
}
let started = false, stopping = false;
function modeNow() {
  if (state.restartAt && Date.now() - state.restartAt > RESTART_MAX_MS) { state.restartAt = 0; saveState(); }
  return state.restartAt ? "restart" : stopping ? "off" : "on";
}
function sync(ms) {
  return queue(async () => {
    if (!config.url) return false;
    let did = false, fail = null;
    if (config.card) { try { await putCard(config.url, modeNow(), ms); did = true; } catch (e) { fail = e; } }
    if (!stopping && state.announceUntil) {
      if (!config.announce || Date.now() > state.announceUntil) { state.announceUntil = 0; saveState(); }
      else if (!fail) {
        const old = state.openId;
        const r = await call("POST", `${config.url}?wait=true`, { ...who(), content: OPEN_TEXT, allowed_mentions: { parse: [] } });
        state.openId = idOf(r.id); state.announceUntil = 0; saveState(); did = true;
        await dropMessage(config.url, old);
      }
    }
    if (!stopping && state.warnDue) {
      const slot = state.warnDue;
      if (!config.warn || Date.now() >= slot) { state.warnDue = 0; saveState(); }
      else if (!fail) {
        const old = state.warnId;
        const r = await call("POST", `${config.url}?wait=true`, { ...who(), content: warnText(slot), allowed_mentions: { parse: [] } });
        state.warnId = idOf(r.id); state.warnDue = 0; saveState(); did = true;
        await dropMessage(config.url, old);
      }
    }
    if (!stopping && state.sayText) {
      const text = state.sayText;
      if (Date.now() >= state.sayUntil) { state.sayText = ""; saveState(); }
      else if (!fail) {
        const old = state.warnId, r = await call("POST", `${config.url}?wait=true`, { ...who(), content: text, allowed_mentions: { parse: [] } });
        state.warnId = idOf(r.id); if (state.sayText === text) state.sayText = ""; saveState(); did = true;
        await dropMessage(config.url, old);
      }
    }
    if (fail) throw fail;
    return did;
  });
}

// ข้อความที่ใช้เมื่อถามจาก sixski-hud ไม่ได้ (ปกติแอดมินแก้ได้ในเมนู แจ้งเตือน › รีเซิร์ฟ)
const TEXT = {
  soon: "รีสตาร์ทฉุกเฉินในอีก {นาที} นาที เตรียมตัวออกจากเกมได้เลย", nore: "ยกเลิกการรีสตาร์ทแล้ว เล่นต่อได้เลย",
  off: "เซิร์ฟจะปิดในอีก {นาที} นาที เตรียมตัวออกจากเกมได้เลย", nooff: "ยกเลิกการปิดเซิร์ฟแล้ว เล่นต่อได้เลย",
  chat: "เซิร์ฟจะรีเวลา {เวลา} น. (ในอีก {นาที} นาที) เตรียมออกจากเกมได้เลย", chatgo: "กำลังรีเซิร์ฟ เดี๋ยวกลับมานะ",
  chatcnt: "เซิร์ฟจะรีในอีก {วินาที} วินาที กรุณาออกจากเกม", offchatcnt: "เซิร์ฟจะปิดในอีก {วินาที} วินาที กรุณาออกจากเกม",
};
const varsFor = (at) => ({ "เวลา": clockTH(at), "นาที": String(Math.max(1, Math.ceil((at - Date.now()) / 60e3))) });
function textOf(id, vars) {
  try { const h = hud(), t = h && typeof h.restartText === "function" ? h.restartText(id, vars) : ""; if (typeof t === "string" && t) return t; } catch { /* ใช้ข้อความในไฟล์นี้ */ }
  return TEXT[id].replace(/\{([^{}]+)\}/g, (m, k) => (vars && vars[k] !== undefined ? vars[k] : m));
}
const warnText = (slot) => `🔁 ${textOf("chat", varsFor(slot))}`;
const sayAll = (text) => { for (const p of onlinePlayers()) say(p, text); };
/** sixski-hud ที่มีป้ายนับถอยหลัง หรือ null */
function hud() {
  try {
    const a = Exports.get("sixski-hud", "api");
    if (!a || typeof a.note !== "function") return null;
    const [x, y] = String(JSON.parse(fs.readFileSync(path.join(ROOT, "resources", "sixski-hud", "package.json"), "utf8")).version).split(".").map(Number);
    return x > HUD_NEED[0] || (x === HUD_NEED[0] && y >= HUD_NEED[1]) ? a : null;
  } catch { return null; }
}
/** ขึ้นบนจอทุกคน: "ban" ริบบิ้น · "flag" ธงแดง · "count" นับ 10 วินาที · hud รุ่นเก่ามีแค่นับ · พลาดได้ ห้ามทำให้การรีหยุด */
function onScreen(kind, d) {
  const h = hud(); if (!h) return;
  const all = typeof h.restart === "function"; if (!all && kind !== "count") return;
  for (const p of onlinePlayers()) { try { if (all) h.restart(p, kind, d); else h.note(p, { res: RES, ev: "st:count", d }); } catch { /* ออกไปแล้ว */ } }
}
/** 10 วินาทีสุดท้าย: ธงแดงสั่นบนจอทุกคน + บอกในแชทอีกทาง */
function countdown(ms, stop) {
  const sec = Math.max(1, Math.round(ms / 1000));
  onScreen("count", { sec, stop, vars: { "เวลา": clockTH(Date.now() + ms) } });
  sayAll(`${stop ? "🔴" : "🔁"} ${textOf(stop ? "offchatcnt" : "chatcnt", { "วินาที": String(sec) })}`);
}
/** เซิร์ฟถูกเปิดด้วย start-server.bat และหน้าต่างนั้นยังทำงานอยู่ */
const launcherAlive = () => Math.abs(Date.now() - (Number(readJson(path.join(DATA_DIR, "launcher.json")).at) || 0)) < LAUNCHER_ALIVE_MS;
function requestRestart(why, kind = "restart") {
  if (!started) return;
  console.log(`[${RES}] asking start-server to ${kind} (${why})`);
  writeJson("restart.request", { at: Date.now(), why, kind });
}

// ---------------------------------------------------------------------
// เว็บควบคุมเซิร์ฟ: คุยกับ start-server.ps1 (web-control/PkWeb.cs) ผ่านไฟล์ใน data/Portkey_Status
// เว็บต้องอยู่ได้แม้เซิร์ฟดับ จึงเขียนสิทธิ์ลงไฟล์ให้เว็บอ่านเอง · ผูกกับ accountId ไม่ใช่เลขผู้เล่น
// ---------------------------------------------------------------------
const oneLine = (v) => String(v || "").replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, 60);
const accOf = (p) => { try { return oneLine(p.accountId); } catch { return ""; } };
const nickOf = (p) => { try { return oneLine(p.nickname || p.name) || "ผู้เล่น"; } catch { return "ผู้เล่น"; } };
const webCodes = new Map();   // accountId -> { code, exp }
const webUsers = readJson(path.join(DATA_DIR, "web-users.json"));   // accountId -> { name, at }
let webAccess = null;
function writeText(name, text) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const file = path.join(DATA_DIR, name);
    fs.writeFileSync(file + ".tmp", text); fs.renameSync(file + ".tmp", file);
    return true;
  } catch (e) { console.error(`[${RES}] save ${name} failed: ${e.message}`); return false; }
}
const webUrl = () => { const u = String(readJson(path.join(DATA_DIR, "web.json")).url || ""); return /^https:\/\/[a-z0-9.-]+\/$/.test(u) ? u : ""; };
const webOn = () => launcherAlive() && readJson(path.join(DATA_DIR, "launcher.json")).web === true;
/** สิทธิ์เว็บตอนนี้ เช่น "vpca" · กดหรือพิมพ์ได้ = ต้องดูได้ด้วย · null = sixski-admin ยังไม่พร้อม */
function webRights(acc) {
  const a = admin();
  if (!a) return null;
  try {
    const r = WEB_PERMS.filter(([k]) => a.can(acc, `${RES}.${k}`)).map(([, f]) => f).join("");
    if (!r) return "";
    // ประกาศ: ใช้สิทธิ์ "ประกาศ" ในเมนูแอดมินที่มีอยู่แล้ว ไม่ต้องตั้งเพิ่ม
    return `${r.includes("v") ? "" : "v"}${r}${typeof a.announce === "function" && a.can(acc, "announce") ? "a" : ""}`;
  } catch { return null; }
}
function saveAccess() {
  const lines = [];
  let own = null;   // คนที่ตั้งรหัสผ่านแล้วเข้าเว็บได้โดยไม่ต้องขอเลขใหม่ จึงห้ามลืม
  try { own = new Set(fs.readFileSync(path.join(DATA_DIR, "web-logins.txt"), "utf8").split("\n").map((l) => l.split("\t")[0])); } catch (e) { if (e.code !== "ENOENT") return webAccess !== null; }
  for (const [acc, u] of Object.entries(webUsers)) {
    if (!u || (Date.now() - Number(u.at) > WEB_KEEP_MS && !(own && own.has(acc)))) { delete webUsers[acc]; continue; }
    const r = webRights(acc);
    if (r === null) return webAccess !== null;   // sixski-admin กำลัง restart: ใช้ไฟล์เดิมไปก่อน
    if (r) lines.push(`${acc}\t${oneLine(u.name)}\t${r}\n`);
  }
  const text = lines.join("");
  if (text === webAccess) return true;
  if (!writeText("web-access.txt", text)) return false;
  webAccess = text;
  return true;
}
function saveCodes() {
  for (const [acc, c] of webCodes) if (c.exp < Date.now()) webCodes.delete(acc);
  return writeText("web-codes.txt", [...webCodes].map(([acc, c]) => `${c.code}\t${acc}\t${c.exp}\n`).join(""));
}
function webCode(player) {
  const acc = accOf(player), r = acc ? webRights(acc) : "";
  if (!r) return say(player, "ยศของคุณยังไม่มีสิทธิ์เข้าเว็บ ให้ Head_Admin เปิดให้ในหน้าสิทธิ์ยศ หัวข้อ เว็บควบคุมเซิร์ฟ");
  const url = webUrl();
  if (!url) return say(player, "ยังไม่ได้ติดตั้งเว็บ เปิด setup-web.bat บนเครื่องเซิร์ฟก่อน");
  if (!webOn()) return say(player, "เว็บยังไม่ทำงาน ต้องเปิดเซิร์ฟด้วย start-server.bat");
  let code;
  do code = String(crypto.randomInt(0, 1e6)).padStart(6, "0"); while ([...webCodes.values()].some((c) => c.code === code));
  webUsers[acc] = { name: nickOf(player), at: Date.now() };
  webCodes.set(acc, { code, exp: Date.now() + WEB_CODE_MS });
  if (!writeJson("web-users.json", webUsers) || !saveAccess() || !saveCodes()) return say(player, "บันทึกไฟล์ไม่ได้ ลองใหม่อีกครั้ง");
  say(player, `เลขเข้าเว็บ: ${code} (ใช้ได้ 5 นาที ครั้งเดียว ห้ามบอกใคร)`);
  say(player, `เปิด ${url}`);
}
// ---------------------------------------------------------------------
// รี / ปิดเซิร์ฟที่คนสั่ง (เมนูในเกมหรือเว็บ): ประกาศ → ธงแดง → นับ 10 วินาที → ทำ · ยกเลิกได้จนกว่าจะครบเวลา
// ---------------------------------------------------------------------
/** แผนที่คนสั่งครอบรอบอัตโนมัตินี้แล้ว = รอบนี้ไม่ต้องเตือนและไม่ต้องรี */
function covered(slot) {
  const p = state.plan; if (!p || !slot) return false;
  return slot <= p.at + SKIP_MS && (p.kind === "stop" || slot >= p.at - COUNT_MS - 5e3);
}
const planSay = (text, until) => { state.sayText = config.url ? text : ""; state.sayUntil = until; state.warnDue = 0; };
/** due = แผนของ Update Database: เวลาที่แน่นอน (0 = ทันที) · เปลี่ยนเวลาได้ แต่ไม่ทับแผนที่คนอื่นสั่ง */
function startPlan(kind, mins, why, due) {
  const base = due !== undefined, old = state.plan;
  if (!started || (old && !(base && old.base))) return false;
  const stop = kind === "stop", wait = mins ? mins * 60e3 : playerCount() ? COUNT_MS : 0, at = base && mins ? due : Date.now() + wait;
  state.plan = { kind, at, mins, why, ...(base ? { base: true } : {}) };
  if (old) { state.restartAt = 0; onScreen("count", { sec: 0 }); }
  if (mins) {
    const v = varsFor(at), text = base ? warnText(at) : `${stop ? "🔴" : "🔁"} ${textOf(stop ? "off" : "soon", v)}`;
    planSay(text, at); onScreen("ban", { id: stop ? "off" : base ? "auto" : "soon", vars: v }); sayAll(text);
  }
  saveState(); armPlan(); showFlag();
  if (mins) sync(); refreshPage();
  return true;
}
function armPlan() {
  const p = state.plan, left = p.at - Date.now();
  if (left > COUNT_MS) setTimeout(() => planCount(p), left - COUNT_MS); else planCount(p);
  setTimeout(() => planGo(p), Math.max(0, left));
  // Update Database เตือนซ้ำเหมือนรอบอัตโนมัติ (ครั้งแรกบอกไปแล้วตอนตั้ง)
  if (p.base && p.mins) for (const m of WARN_MINS) if (left - m * 60e3 > 30e3) setTimeout(() => planWarn(p), left - m * 60e3);
}
function planWarn(p) {
  if (!started || state.plan !== p) return;
  const text = warnText(p.at);
  planSay(text, p.at); saveState(); sayAll(text); sync();
}
function planCount(p) {
  if (!started || state.plan !== p) return;
  const left = p.at - Date.now();
  state.restartAt = p.kind === "stop" ? 0 : Date.now(); saveState(); sync();
  if (left > 0 && playerCount()) countdown(left, p.kind === "stop");
}
function planGo(p) {
  if (!started || state.plan !== p) return;
  const next = slotAfter(Date.now() - LATE_MS);
  if (!launcherAlive()) { console.warn(`[${RES}] start-server is gone, ${p.kind} dropped`); state.restartAt = 0; endPlan(); sync(); return; }
  if (covered(next)) { state.passed = state.warned = next; state.warnedMin = 0; }   // เปิดกลับมาแล้วรอบนี้ไม่รีซ้ำ ไม่เตือนซ้ำ
  state.plan = null; state.sayText = ""; saveState();
  requestRestart(p.why, p.kind); refreshPage();
}
function endPlan() { state.plan = null; state.sayText = ""; saveState(); onScreen("count", { sec: 0 }); showFlag(); refreshPage(); }
/** ยกเลิกเฉพาะที่คนสั่ง รอบอัตโนมัติยังอยู่เหมือนเดิม */
function cancelPlan() {
  const p = state.plan; if (!p) return null;
  const id = p.kind === "stop" ? "nooff" : "nore", text = `🟢 ${textOf(id, {})}`;
  state.restartAt = 0; endPlan();
  onScreen("ban", { id }); sayAll(text); planSay(text, Date.now() + ANNOUNCE_MAX_MS); saveState(); sync();
  return p;
}
/** สั่งจากในเกม: ส่งชื่อกับเหตุผลเข้าประวัติของเว็บ (PkWeb.cs เก็บไปทุกวินาที) */
function webNote(actor, what) {
  if (!webOn()) return;
  const file = path.join(DATA_DIR, "web-game.log");
  try {
    let size = 0; try { size = fs.statSync(file).size; } catch { /* ยังไม่มี */ }
    if (size < 20000) fs.appendFileSync(file, `${Date.now()}\t${oneLine(nickOf(actor))} (ในเกม)\t${what}\n`);   // ไม่มีใครเก็บ (start-server รุ่นเก่า) = ไม่ให้โตเรื่อยๆ
  } catch (e) { console.warn(`[${RES}] web history failed: ${e.message}`); }
}
let flagOn = false;
/** ธงแดง: เวลาที่จะถึงก่อน ระหว่างที่คนสั่งกับรอบอัตโนมัติ · ส่งซ้ำทุก 10 วินาที คนเข้าใหม่จะได้เห็นด้วย */
function showFlag() {
  const now = Date.now(), p = state.plan, next = config.times.length ? nextSlot(now) : 0;
  if (p && !p.mins) return;   // สั่งแบบทันที: ธงสั่นขึ้นอยู่แล้ว
  let at = 0, stop = false;
  if (config.warn && next && next - now <= WARN_MINS[0] * 60e3 && !covered(next)) at = next;
  if (p && p.mins && (!at || p.at < at || !(config.auto && launcherAlive()))) { at = p.at; stop = p.kind === "stop"; }
  const sec = Math.round((at - now) / 1000);
  if (at && sec > 0) { flagOn = true; onScreen("flag", { sec, stop, vars: { "เวลา": clockTH(at) } }); }
  else if (flagOn) { flagOn = false; onScreen("flag", { sec: 0 }); }
}
/** คำสั่งจากเว็บ: "restart⇥ชื่อ⇥นาที⇥เหตุผล" · "cancel⇥ชื่อ" · Update Database มีช่องที่ 5 = เวลา ms หรือ 0 (ลำดับเดียวกับ PkWeb.cs) · รุ่นเก่าส่งแค่ "restart" */
function webPower(line) {
  const [kind, name, m, why, due] = line.split("\t"), by = oneLine(name) || "เว็บ";
  if (kind === "cancel") { const p = cancelPlan(); if (p) log(null, { msg: `ยกเลิกการ${p.kind === "stop" ? "ปิด" : "รี"}เซิร์ฟ (จากเว็บ: ${by})` }); return; }
  const mins = Number(m || 0);
  if (due !== undefined && kind === "restart") {
    const at = Number(due), left = at - Date.now();
    if (!Number.isInteger(mins) || mins < 0 || mins > 15 || (mins ? !(left > 0 && left <= BASE_MAX_MS) : at !== 0)) return;
    if (startPlan("restart", mins, "web", at)) log(null, { msg: `Update Database: รีเซิร์ฟ${mins ? `เวลา ${clockTH(at)} น.` : "ทันที"} (จากเว็บ: ${by})` });
    return;
  }
  if ((kind !== "restart" && kind !== "stop") || !PLAN_MINS.includes(mins)) return;
  if (startPlan(kind, mins, "web")) log(null, { msg: planLog(kind, mins, why, `จากเว็บ: ${by}`) });
}
// เหตุผลอยู่ในประวัติแอดมินเท่านั้น ห้ามส่งให้ผู้เล่น แชท หรือ Discord
const planLog = (kind, mins, why, from) => `สั่ง${kind === "stop" ? "ปิดเซิร์ฟ" : "รีสตาร์ทฉุกเฉิน"} ${mins ? `ในอีก ${mins} นาที` : "ทันที"}${from ? ` (${from})` : ""}${cleanWhy(why) ? ` · เหตุผล: ${cleanWhy(why)}` : ""}`;
const cleanWhy = (v) => String(v || "").replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, 120);
const planView = () => (state.plan ? { kind: state.plan.kind, left: Math.max(0, Math.ceil((state.plan.at - Date.now()) / 1000)), mins: state.plan.mins, ...(state.plan.base ? { base: true } : {}) } : undefined);
/** ประกาศจากเว็บ: PkWeb.cs เขียนไฟล์ { at, acc, name, text, st } · เช็กสิทธิ์อีกครั้งตรงนี้ */
function webAnnounce() {
  const file = path.join(DATA_DIR, "web-announce.request");
  if (!fs.existsSync(file)) return;
  const d = readJson(file);
  try { fs.unlinkSync(file); } catch (e) { return void console.error(`[${RES}] web announce failed: ${e.message}`); }   // ลบไม่ได้ = ไม่ส่ง กันส่งซ้ำทุก 3 วินาที
  if (!(Math.abs(Date.now() - Number(d.at)) <= 30e3)) return;
  try { const a = admin(); if (!a || typeof a.announce !== "function" || !a.announce({ acc: String(d.acc || ""), name: oneLine(d.name) }, { text: d.text, st: d.st })) console.warn(`[${RES}] web announce refused`); }
  catch (e) { console.error(`[${RES}] web announce failed: ${e.message}`); }
}
/** ข้อมูลส่วนตัวของคนออนไลน์: คีย์ \t เลข Steam \t JSON · คืน ผู้เล่น -> คีย์ · คีย์มาจากบัญชี ไม่ใช่ player id */
function webPeople(list) {
  const a = admin(), keys = new Map(), rows = [];
  if (!a || typeof a.playerInfo !== "function") { dropPeople(); return keys; }
  let bag = null; try { bag = Exports.get("Portkey_Bag", "api"); } catch { /* ไม่ได้เปิด */ }
  for (const p of list) {
    try {
      const i = a.playerInfo(p); if (!i || !i.acc) continue;
      const key = crypto.createHash("sha256").update(`web:${i.acc}`).digest("hex").slice(0, 12), steam = /^7656\d{13}$/.test(i.steam) ? i.steam : "";
      let cash = null;
      if (i.char && bag) try { cash = [[bag.galleon(p), bag.galleonName()], [bag.money(p), bag.currency()]].map(([n, unit]) => [Number(n) || 0, oneLine(unit)]); } catch { /* กระเป๋ารุ่นเก่า */ }
      rows.push(`${key}\t${steam}\t${JSON.stringify({ ...i, steam, cash })}\n`); keys.set(p, key);
    } catch (e) { console.error(`[${RES}] player info failed: ${e.message}`); }
  }
  if (!writeText("web-people.txt", rows.join(""))) keys.clear();
  return keys;
}
function dropPeople() { try { fs.unlinkSync(path.join(DATA_DIR, "web-people.txt")); } catch { /* ไม่มีอยู่แล้ว */ } }
/** เรียกทุก 3 วินาที */
function webTick() {
  if (!started || !webOn()) return void dropPeople();
  const file = path.join(DATA_DIR, "web-power.request");
  try { const line = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "").trim(); fs.unlinkSync(file); webPower(line); } catch (e) { if (e.code !== "ENOENT") console.error(`[${RES}] web request failed: ${e.message}`); }
  webAnnounce();
  let d = null;
  try { d = Exports.get("Portkey_Dormitory", "api"); } catch { /* ไม่ได้เปิด */ }
  const list = onlinePlayers(), keys = webPeople(list);
  const players = list.map((p) => { let h = ""; try { h = (d && d.houseOf(p)) || ""; } catch { /* ไม่มีบ้าน */ } return { n: nickOf(p), h, ...(keys.has(p) ? { k: keys.get(p) } : {}) }; }).sort((a, b) => a.n.localeCompare(b.n, "th"));
  writeText("web-live.json", JSON.stringify({ max: MAX, next: config.times.length ? clockTH(nextSlot()) : "", players, plan: planView() }));
  saveAccess();
  if (webCodes.size && [...webCodes.values()].some((c) => c.exp < Date.now())) saveCodes();
}
let counted = 0;   // รอบที่ตั้งนับถอยหลังไว้แล้ว
/** รอบอัตโนมัติ: นับ 10 วินาทีสุดท้าย แล้วรีตรงเวลา ไม่รอรอบตรวจถัดไป */
function countToSlot(next, now) {
  if (covered(next) || counted === next || next - now > COUNT_MS + 12e3 || !config.auto || !launcherAlive()) return;
  counted = next;
  const still = () => started && !covered(next) && config.auto && slotAfter(next - 1) === next && launcherAlive();
  setTimeout(() => { const ms = next - Date.now(); if (ms > 0 && still()) countdown(ms, false); }, Math.max(0, next - now - COUNT_MS));
  setTimeout(() => { if (still()) checkSchedule(); }, next - now + 50);
}
/** เรียกทุก 10 วินาที: เตือนก่อนรีเซิร์ฟ และเปลี่ยนการ์ดเป็น 🟡 ตอนถึงเวลา */
function checkSchedule() {
  if (!started) return;
  try { slotTick(); } finally { showFlag(); }
}
function slotTick() {
  if (!config.times.length) return;
  const now = Date.now(), next = nextSlot(now), last = slotAfter(now - LATE_MS);
  countToSlot(next, now);
  let changed = false;
  const min = WARN_MINS.filter((m) => next - now <= m * 60e3).pop();   // ครั้งที่ใกล้เวลาที่สุด (เปิดกลางช่วง = ไม่ส่งย้อนหลัง)
  if (config.warn && min && !covered(next) && (state.warned !== next || min < state.warnedMin)) {
    if (state.warned !== next) onScreen("ban", { id: "auto", vars: varsFor(next) });   // ริบบิ้นขึ้นครั้งเดียวต่อรอบ
    state.warned = next; state.warnedMin = min; state.warnDue = config.url ? next : 0; changed = true;
    sayAll(warnText(next));
  }
  let auto = false;
  if (last <= now && state.passed !== last) {
    const skip = covered(last); state.passed = last; changed = true;
    // เปิดหลังเวลารอบนี้ = เพิ่งรีเสร็จ ห้ามรีซ้ำ
    auto = !skip && config.auto && bootSec() * 1000 < last && launcherAlive();
    if (auto || (!skip && process.uptime() * 1000 > FRESH_MS)) state.restartAt = now;
  }
  if (!changed) return;
  saveState();
  const done = sync();
  if (!auto) return;
  sayAll(`🔁 ${textOf("chatgo", {})}`);
  // รอการ์ดเป็น 🟡 ก่อน แต่ Discord ช้าหรือล่มก็ต้องรีตามเวลา
  let sent = false;
  const go = () => { if (!sent) { sent = true; requestRestart("schedule"); } };
  done.then(go); setTimeout(go, 10e3);
}

// ---------------------------------------------------------------------
// หน้า "สถานะ Discord" ในเมนู Home
// ---------------------------------------------------------------------
const err = (msg) => ({ error: msg });
function pageState() {
  return { set: !!config.url, url: maskUrl(config.url), address: config.address, name: config.name,
    card: config.card, players: config.players, announce: config.announce, openText: OPEN_TEXT,
    houses: config.houses, dorm: !!houseText(), warn: config.warn, auto: config.auto, launcher: launcherAlive(), times: config.times.join(", "),
    restarting: modeNow() === "restart", plan: planView() || null, onScreen: !!(hud() && hud().restart), plainLink, online: playerCount(), max: MAX, stat: { ...stat } };
}
function apply(actor, detail) { if (!saveConfig()) return err("บันทึกไฟล์ไม่ได้ ดูใน console"); log(actor, detail); sync(); return null; }
const TOGGLES = { card: "การ์ดสถานะ", players: "จำนวนผู้เล่น", announce: "ข้อความตอนเซิร์ฟเปิด", houses: "นักเรียนแต่ละบ้าน", warn: "เตือนก่อนรีเซิร์ฟ", auto: "รีเซิร์ฟอัตโนมัติ" };
const ADMIN = {
  url(actor, d) {
    const v = String(d.url || "").trim();
    if (v && !URL_RE.test(v)) return err("ลิงก์ไม่ถูกต้อง ต้องขึ้นต้นด้วย https://discord.com/api/webhooks/…");
    if (v === config.url) return v ? "ใช้ลิงก์นี้อยู่แล้ว" : null;
    // สลับลิงก์ในคิว: งานที่ค้างอยู่ต้องจบกับห้องเดิมก่อน แล้วลบของเก่าในห้องเดิม
    queue(async () => {
      await dropMessage(config.url, state.cardId); await dropMessage(config.url, state.openId); await dropMessage(config.url, state.warnId);
      state.cardId = ""; state.openId = ""; state.warnId = ""; saveState();
      config.url = v; saveConfig();
      plainLink = false; waitUntil = 0; stat.lastErr = ""; stat.lastOk = 0;
      return false;
    });
    return apply(actor, { msg: v ? "ตั้งลิงก์ Webhook สถานะเซิร์ฟ" : "ลบลิงก์ Webhook สถานะเซิร์ฟ" }) || (v ? "บันทึกแล้ว กำลังส่งการ์ดไปที่ห้อง" : "เลิกส่งสถานะไป Discord แล้ว");
  },
  address(actor, d) {
    const raw = String(d.address || "").trim(), v = cleanAddress(raw);
    if (raw && !v) return err("ไอพีไม่ถูกต้อง ใส่แบบ 203.0.113.10 หรือ 203.0.113.10:27015");
    config.address = v || "";
    return apply(actor, { msg: `ไอพีปุ่มเข้าเซิร์ฟ: ${v || "ไม่มี"}` }) || (v ? `ปุ่มเข้าเซิร์ฟจะพาไป ${v}` : "ซ่อนปุ่มเข้าเซิร์ฟแล้ว");
  },
  name(actor, d) {
    const v = cleanName(d.name);
    if (!v) return err("ชื่อว่างไม่ได้ และห้ามมีคำว่า discord หรือ clyde");
    config.name = v;
    // ชื่อคนส่งของข้อความเดิมแก้ไม่ได้ ต้องลบแล้วส่งใบใหม่
    queue(async () => { const id = state.cardId; state.cardId = ""; saveState(); await dropMessage(config.url, id); return false; });
    return apply(actor, { msg: `ชื่อใน Discord: ${v}` }) || `ใช้ชื่อ ${v} แล้ว`;
  },
  times(actor, d) {
    const v = cleanTimes(d.times);
    if (!v) return err("เวลาไม่ถูกต้อง ใส่แบบ 06:00, 18:00 (ไม่เกิน 8 เวลา)");
    config.times = v; state.warnDue = 0; saveState(); showFlag();
    return apply(actor, { msg: `เวลารีเซิร์ฟ: ${v.join(", ") || "ไม่มี"}` }) || (v.length ? `ตั้งเวลารีเซิร์ฟเป็น ${v.join(", ")} แล้ว` : "เอาเวลารีเซิร์ฟออกแล้ว");
  },
  toggle(actor, d) {
    if (!Object.hasOwn(TOGGLES, d.key)) return null;
    config[d.key] = !!d.on; if (d.key === "warn" || d.key === "auto") showFlag();
    if (d.key === "card" && !d.on) queue(async () => { const id = state.cardId; state.cardId = ""; saveState(); await dropMessage(config.url, id); return false; });
    return apply(actor, { msg: `${TOGGLES[d.key]}: ${d.on ? "เปิด" : "ปิด"}` });
  },
  test(actor) {
    if (!config.url) return err("ยังไม่ได้ใส่ลิงก์ Webhook");
    queue(() => call("POST", `${config.url}?wait=true`, { ...who(), content: "✅ ทดสอบจากเซิร์ฟ ส่งมาที่ห้องนี้ได้แล้ว", allowed_mentions: { parse: [] } }).then(() => {}))
      .then((ok) => { try { admin().notify(actor, ok ? "ส่งแล้ว ดูในห้อง Discord ได้เลย" : `ส่งไม่ได้: ${stat.lastErr}`, ok); } catch { /* ไม่เป็นไร */ } });
    return null;
  },
  /** รีสตาร์ทฉุกเฉิน { mins, why } */
  now(actor, d) {
    const mins = Number(d.mins || 0), why = cleanWhy(d.why);
    if (!PLAN_MINS.includes(mins)) return err("เวลานี้เลือกไม่ได้");
    if (!why) return err("ใส่เหตุผลก่อน ถึงจะสั่งรีได้");
    if (!launcherAlive()) return err("ต้องเปิดเซิร์ฟด้วย start-server.bat ก่อน ถึงจะสั่งรีจากในเกมได้");
    if (!startPlan("restart", mins, "admin")) return err("กำลังจะรีหรือปิดเซิร์ฟอยู่แล้ว");
    log(actor, { msg: planLog("restart", mins, why) });
    webNote(actor, `restart${mins ? ` ${mins}` : ""}: ${why}`);
    return `เซิร์ฟจะรีในอีก ${mins ? `${mins} นาที` : "10 วินาที"}`;
  },
  cancel(actor) {
    const p = cancelPlan();
    if (!p) return err("ไม่มีอะไรให้ยกเลิก หรือเซิร์ฟเริ่มรีไปแล้ว");
    log(actor, { msg: `ยกเลิกการ${p.kind === "stop" ? "ปิด" : "รี"}เซิร์ฟ` }); webNote(actor, "cancel");
    return "ยกเลิกแล้ว บอกผู้เล่นให้แล้ว";
  },
  restart(actor, d) {
    if (d.on && (!config.url || !config.card)) return err("ต้องใส่ลิงก์ Webhook และเปิดการ์ดสถานะก่อน");
    state.restartAt = d.on ? Date.now() : 0; saveState();
    log(actor, { msg: d.on ? "แจ้งว่ากำลังรีสตาร์ท" : "ยกเลิกแจ้งรีสตาร์ท" });
    sync().then((ok) => { try { admin().notify(actor, !ok ? `ส่งไม่ได้: ${stat.lastErr}` : d.on ? "การ์ดเป็น 🟡 แล้ว ปิดเซิร์ฟได้เลย" : "การ์ดกลับเป็น 🟢 แล้ว", ok); } catch { /* ไม่เป็นไร */ } });
    return null;
  },
};
let adminOk = false;
function registerWithAdmin() {
  const a = admin();
  if (!a) { adminOk = false; return false; }
  try {
    a.registerPerms(RES, [[PERM, "ตั้งค่าสถานะเซิร์ฟใน Discord"]], "สถานะ Discord");
    a.registerPerms(RES, WEB_PERMS.map(([k, , label]) => [k, label]), "เว็บควบคุมเซิร์ฟ");
    adminOk = !!a.registerPage({
      id: PAGE_ID, name: "สถานะ Discord", resource: RES, script: `/${RES}/ui/admin-page.js?v=${VERSION}`,
      show: can, state: pageState,
      act(p, type, data) {
        if (!Object.hasOwn(ADMIN, type)) return null;
        if (!can(p)) return err("คุณไม่มีสิทธิ์ตั้งค่าสถานะ Discord");
        return ADMIN[type](p, data || {});
      },
    });
  } catch (e) { adminOk = false; console.warn(`[${RES}] register admin page failed: ${e && e.message}`); }
  return adminOk;
}

// ---------------------------------------------------------------------
// /statuscheck · console: pkstatus
// ---------------------------------------------------------------------
const newerThan = (v, need) => { const a = String(v || "").split(".").map(Number), b = need.split(".").map(Number); for (let i = 0; i < 3; i++) if ((a[i] || 0) !== b[i]) return (a[i] || 0) > b[i]; return true; };
function chatCheck() {
  let v = ""; try { v = Exports.get("Portkey_Chat", "api").version; } catch { /* ไม่ได้เปิด */ }
  if (!v || !newerThan(v, "1.5.0")) return "❌ ต้องมี Portkey_Chat 1.5.0 ขึ้นไป";
  return newerThan(readJson(path.join(DATA_DIR, "launcher.json")).version, "1.7.0") ? "✅" : "❌ ปิดหน้าต่างเซิร์ฟแล้วเปิด start-server.bat ใหม่ก่อน";
}
function infoCheck() {
  const a = admin();
  if (!a || typeof a.playerInfo !== "function") return "❌ ต้องมี sixski-admin 1.25.0 ขึ้นไป";
  return newerThan(readJson(path.join(DATA_DIR, "launcher.json")).version, "1.10.0") ? "✅" : "❌ ปิดหน้าต่างเซิร์ฟแล้วเปิด start-server.bat ใหม่ก่อน";
}
function chatLogCheck() {
  let v = ""; try { v = Exports.get("Portkey_Chat", "api").version; } catch { /* ไม่ได้เปิด */ }
  if (!v || !newerThan(v, "1.6.0")) return "❌ ต้องมี Portkey_Chat 1.6.0 ขึ้นไป";
  return newerThan(readJson(path.join(DATA_DIR, "launcher.json")).version, "1.12.0") ? "✅" : "❌ ปิดหน้าต่างเซิร์ฟแล้วเปิด start-server.bat ใหม่ก่อน";
}
function logCheck() {
  const a = admin(), s = a && typeof a.serverLog === "function" ? a.serverLog() : null;
  if (!s) return "❌ ต้องมี sixski-admin 1.23.0 ขึ้นไป";
  if (!s.ok) return `❌ เขียนไฟล์ไม่ได้: ${s.error}`;
  return newerThan(readJson(path.join(DATA_DIR, "launcher.json")).version, "1.8.0") ? `✅ ${s.days} วัน` : "❌ ปิดหน้าต่างเซิร์ฟแล้วเปิด start-server.bat ใหม่ก่อน";
}
const ago = (t) => { const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 60 ? `${s} วินาทีที่แล้ว` : `${Math.round(s / 60)} นาทีที่แล้ว`; };
Events.on("chatCommand", (player, message, command) => {
  const cmd = String(command || "").toLowerCase();
  if (cmd === "webcode") return webCode(player);
  if (cmd !== "statuscheck") return;
  if (!can(player)) return say(player, "คำสั่งนี้สำหรับแอดมินที่ตั้งค่าสถานะ Discord ได้");
  say(player, `Portkey_Status v${VERSION} · ลิงก์ Webhook ${config.url ? "✅" : "❌ ยังไม่ได้ใส่"} · การ์ด ${config.card ? "✅ เปิด" : "ปิด"} · ผู้เล่น ${playerCount()} / ${MAX}`);
  say(player, `ปุ่มเข้าเซิร์ฟ: ${config.address ? `✅ ${config.address}${plainLink ? " (Discord ไม่รับปุ่ม ใช้ลิงก์ในการ์ดแทน)" : ""}` : "❌ ยังไม่ได้ใส่ไอพี"}`);
  say(player, `นักเรียนแต่ละบ้าน: ${!config.houses ? "ปิด" : houseText() ? "✅" : "❌ ไม่พบ Portkey_Dormitory"} · รีเซิร์ฟ: ${config.times.length ? `${config.times.join(", ")} น. รอบถัดไป ${clockTH(nextSlot())} น. · เตือน ${config.warn ? "✅" : "ปิด"} · รีอัตโนมัติ ${!config.auto ? "ปิด" : launcherAlive() ? "✅" : "❌ เซิร์ฟไม่ได้เปิดด้วย start-server.bat"}` : "ไม่ได้ตั้งเวลา"}`);
  say(player, `นับถอยหลังบนจอ: ${hud() ? "✅" : `❌ ต้องมี sixski-hud ${HUD_NEED.join(".")}.0 ขึ้นไป ตอนนี้เตือนในแชทอย่างเดียว`} · ริบบิ้นและธงแดง: ${hud() && hud().restart ? "✅" : "❌ ต้องมี sixski-hud 3.6.0 ขึ้นไป"}`);
  if (state.plan) say(player, `มีคนสั่ง${state.plan.kind === "stop" ? "ปิด" : "รี"}เซิร์ฟไว้ เวลา ${clockTH(state.plan.at)} น. ยกเลิกได้ในเมนู Home › สถานะ Discord หรือในเว็บ`);
  say(player, `เว็บควบคุมเซิร์ฟ: ${!webUrl() ? "ยังไม่ได้ติดตั้ง (setup-web.bat)" : webOn() ? `✅ ${webUrl()}` : "❌ ต้องเปิดเซิร์ฟด้วย start-server.bat"} · ประกาศจากเว็บ: ${admin() && typeof admin().announce === "function" ? "✅" : "❌ ต้องมี sixski-admin 1.22.0 ขึ้นไป"} · Update Database: ${newerThan(readJson(path.join(DATA_DIR, "launcher.json")).version, "1.6.0") ? "✅" : "❌ ปิดหน้าต่างเซิร์ฟแล้วเปิด start-server.bat ใหม่ก่อน"} · ประวัติแชท: ${chatCheck()} · Log ในเซิร์ฟ: ${logCheck()} · แชทใน Log: ${chatLogCheck()} · ข้อมูลผู้เล่น: ${infoCheck()}`);
  say(player, stat.lastErr ? `❌ ส่งไม่ได้: ${stat.lastErr} (${ago(stat.lastErrAt)})` : stat.lastOk ? `✅ ส่งล่าสุด ${ago(stat.lastOk)}` : "ยังไม่เคยส่ง");
});
Events.on("consoleCommand", (cmd) => {
  if (String(cmd).toLowerCase() !== "pkstatus") return;
  console.log(`[${RES}] v${VERSION} · webhook ${config.url ? "set" : "MISSING"} · address ${config.address || "MISSING"} · mode ${modeNow()} · admin page ${adminOk ? "ok" : "MISSING"} · start-server ${launcherAlive() ? "ok" : "MISSING"} · web ${!webUrl() ? "not set up" : webOn() ? "ok" : "OFF"} · ${stat.lastErr ? "last send FAILED" : stat.lastOk ? "last send ok" : "nothing sent yet"}`);
});

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
let tick = null, clockTick = null, webTimer = null, retry = null;
function stopRetry() { if (retry) { clearInterval(retry); retry = null; } }
function startRetry() {
  stopRetry();
  let n = 0;
  retry = setInterval(() => { if (registerWithAdmin() || ++n >= 60) stopRetry(); }, 2000);
}
function startUp() {
  if (started) return;
  started = true; stopping = false;
  const boot = bootSec();
  if (Math.abs(boot - state.boot) > SAME_BOOT_SEC) {   // เซิร์ฟเปิดใหม่จริง ไม่ใช่แค่ restart resource
    if (state.boot) state.announceUntil = Date.now() + ANNOUNCE_MAX_MS;   // ติดตั้งครั้งแรกไม่ต้องประกาศ
    state.boot = boot; state.restartAt = 0; state.warnDue = 0; state.plan = null; state.sayText = ""; saveState();
    queue(async () => { const id = state.warnId; if (!id) return false; state.warnId = ""; saveState(); await dropMessage(config.url, id); return false; });
  }
  if (state.plan && Date.now() - state.plan.at > 60e3) { state.plan = null; state.restartAt = 0; saveState(); }
  if (state.plan) armPlan();   // restart แค่ resource นี้ระหว่างนับถอยหลัง = นับต่อ
  if (!registerWithAdmin()) startRetry();
  tick = setInterval(() => sync(), TICK_MS);
  clockTick = setInterval(checkSchedule, 10e3);
  webTimer = setInterval(webTick, 3000);
  sync();
  console.log(`[${RES}] v${VERSION} ready · webhook ${config.url ? "set" : "not set (Home menu)"} · admin page ${adminOk ? "ok" : "waiting"}`);
}
Events.on("resourceStart", (name) => {
  if (name === RES) startUp();
  else if (started && name === HOST) setTimeout(() => { if (started) registerWithAdmin(); }, 500);
});
setTimeout(startUp, 1500);
Events.on("resourceStop", (name) => {
  if (name === HOST) { adminOk = false; if (started) startRetry(); return undefined; }
  if (name !== RES || !started) return undefined;
  started = false; stopping = true;
  stopRetry(); clearInterval(tick); clearInterval(clockTick); clearInterval(webTimer); dropPeople();
  try { admin() && admin().unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ }
  return sync(4000);   // คืน promise ให้เซิร์ฟรอส่งการ์ดสีแดงเสร็จ (ถ้าเซิร์ฟรอ)
});

try { Exports.register("api", { version: VERSION, mode: modeNow }); } catch (e) { console.warn(`[${RES}] register api failed: ${e && e.message}`); }

// ให้ชุดทดสอบเรียกใช้ (ในเกมไม่มีผล)
if (typeof module === "object" && module && module.exports) module.exports = { cleanAddress, cleanName, cleanTimes, config, state, stat, startUp, sync, idle: () => chain };
