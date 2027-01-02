// =====================================================================
// sixski-party (ฝั่งเซิร์ฟเวอร์)  v1.1.0 — 👥 ปาร์ตี้
// v1.1.0: ปุ่ม L · หัวหน้าตั้งแบ่งของ / แบ่ง EXP ต่อปาร์ตี้ (ค่าเริ่มในแอดมิน) · API shareOf
// - ชวน (ตอบภายใน 30 วิ) · หัวหน้า 👑 เตะ / ส่งต่อ / ยุบ · สมาชิกออกเองได้ · หัวหน้าออกเกม = ส่งต่ออัตโนมัติ
// - แถบสมาชิก + หลอดเลือด · ชื่อลอยบนหัว เห็นเฉพาะคนในปาร์ตี้เดียวกัน
// - กันตีเพื่อนในปาร์ตี้ (Pvp.setPair hostile:false เฉพาะคู่สมาชิก)
// - แอดมินตั้งจำนวนคนสูงสุด 2–20 · ดู / ยุบ / เตะ ปาร์ตี้ทั้งหมด
// - API ให้ sixski-dungeon v1.2.0+ แบ่ง EXP + ของดรอป: Exports.get("sixski-party","api")
// ปาร์ตี้อยู่ได้จนรีสตาร์ทเซิร์ฟ (ไม่บันทึกลงไฟล์) · ตั้งค่า + ตำแหน่งหน้าต่างบันทึกที่ data\sixski-party\
// =====================================================================
const fs = require("fs");
const path = require("path");

const RES = "sixski-party";
const VERSION = "1.2.0";
const HOST = "sixski-admin";
const PAGE_ID = "party";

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
const FILES = { settings: path.join(DATA_DIR, "settings.json"), ui: path.join(DATA_DIR, "ui.json") };
const DEFAULT_SETTINGS = {
  maxSize: 4,          // จำนวนคนสูงสุดต่อปาร์ตี้ (2–20)
  shareM: 60,          // สมาชิกอยู่ห่างไม่เกินนี้ = ได้ส่วนแบ่ง EXP / ของดรอป (sixski-dungeon)
  nearM: 50,           // รายชื่อ "คนใกล้ ๆ" ในหน้าต่างชวน
  inviteSec: 30,       // ตอบคำชวนภายในกี่วินาที
  noFriendlyFire: true,// กันตีเพื่อนในปาร์ตี้ (ถ้าเซิร์ฟเปิด PvP)
  overhead: true,      // ชื่อลอยบนหัวสมาชิก (เห็นเฉพาะในปาร์ตี้)
  overheadM: 150,      // ระยะเห็นชื่อลอย
  barOn: true,         // แถบสมาชิกมุมซ้าย
  key: "l",            // ปุ่มเปิดหน้าต่าง (v1.1.0 P → L)
  shareLoot: true,     // ค่าเริ่มของปาร์ตี้ใหม่: เปิด = ใครเก็บของได้ สุ่มเข้ากระเป๋าคนในปาร์ตี้ที่อยู่ใกล้
  shareExp: true,      // ค่าเริ่มของปาร์ตี้ใหม่: เปิด = EXP หารเท่าทุกคนที่อยู่ใกล้ · ปิด = ได้ตามดาเมจที่ตีเอง
};
const settings = { ...DEFAULT_SETTINGS, ...readJson(FILES.settings, {}) };
// v1.1.0 ย้ายปุ่มเดิม P เป็น L ครั้งเดียว (ถ้าแอดมินตั้งปุ่มอื่นไว้ ไม่แตะ)
if (!settings.keyV11) { if (String(settings.key || "").toLowerCase() === "p") { settings.key = "l"; console.log("[sixski-party] key P moved to L (v1.1.0)"); } settings.keyV11 = true; }
const uiPos = readJson(FILES.ui, {}); // acc -> { x, y }
const timers = {};
function save(name) {
  if (timers[name]) return;
  timers[name] = setTimeout(() => { timers[name] = null; try { writeJson(FILES[name], name === "settings" ? settings : uiPos); } catch (e) { console.error(`[${RES}] save ${name}: ${e.message}`); } }, 1000);
}

// ---------------------------------------------------------------------
// ตัวช่วย
// ---------------------------------------------------------------------
let hostApi = null;
function host() { if (!hostApi) { try { hostApi = Exports.get(HOST, "api"); } catch { hostApi = null; } } return hostApi && typeof hostApi.registerPage === "function" ? hostApi : null; }
const can = (p, perm) => { try { return !!(host() && host().can(p, `${RES}.${perm}`)); } catch { return false; } };
const log = (type, a, t, d) => { try { host() && host().log(type, a, t, d); } catch { /* ไม่เป็นไร */ } };
function send(p, ev, data) { try { p.emit(ev, JSON.stringify(data)); } catch { /* ออกไปแล้ว */ } }
const notify = (p, msg, ok = true) => send(p, "pkparty:notify", { msg, ok });
const all = () => { try { return PlayerManager.getAll(); } catch { return []; } };
const byId = (id) => all().find((p) => String(p.id) === String(id)) || null;
const accOf = (p) => String((p && (p.accountId || p.nickname)) || "");
const nameOf = (p) => String((p && p.nickname) || "ผู้เล่น");
const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const parseD = (d) => (typeof d === "string" ? (() => { try { return JSON.parse(d); } catch { return {}; } })() : d || {});
const dbg = (...a) => { try { console.log(`[${RES}]`, ...a); } catch { /* ไม่เป็นไร */ } };
function posOf(p) {
  try { const l = typeof p.location === "function" ? p.location() : null; const at = l && (l.position && Number.isFinite(Number(l.position.x)) ? { ...l.position, areaId: l.areaId } : l); if (at && Number.isFinite(Number(at.x))) return { x: +at.x, y: +at.y, z: +at.z, areaId: String(at.areaId || "Overland") }; } catch { /* ไม่มี */ }
  try { const a = p.position; if (a && Number.isFinite(Number(a.x))) return { x: +a.x, y: +a.y, z: +a.z, areaId: "Overland" }; } catch { /* ไม่มี */ }
  return null;
}
const sameArea = (a, b) => !a || !b || !a.areaId || !b.areaId || a.areaId === b.areaId;
const distM = (a, b) => (a && b && sameArea(a, b) ? Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) / 100 : Infinity);
function hpOf(p) {
  try { if (typeof Pvp !== "undefined" && Pvp && typeof Pvp.getVitals === "function") { const v = Pvp.getVitals(p.id); if (v && v.max > 0) return Math.max(0, Math.min(100, Math.round((v.hp / v.max) * 100))); } } catch { /* ไม่มี */ }
  try { const h = Number(p.health), mx = Number(p.maxHealth); if (Number.isFinite(h) && mx > 0) return Math.max(0, Math.min(100, Math.round((h / mx) * 100))); } catch { /* ไม่มี */ }
  return null;
}
const maxSize = () => Math.round(num(settings.maxSize, 2, 20, 4));

// ---------------------------------------------------------------------
// ปาร์ตี้
// ---------------------------------------------------------------------
const parties = new Map(); // partyId -> { id, leader: playerId, members: [playerId], at }
const memberOf = new Map(); // playerId -> partyId
const invites = new Map();  // targetId -> { from: playerId, until }
let seq = 0;
const partyOf = (p) => { const id = memberOf.get(p && p.id); return id != null ? parties.get(id) || null : null; };

function pair(a, b, on) {
  try {
    if (typeof Pvp === "undefined" || !Pvp || typeof Pvp.setPair !== "function") return;
    Pvp.setPair(a, b, on && settings.noFriendlyFire !== false ? { hostile: false } : null);
  } catch (e) { dbg("setPair:", e.message); }
}
function pairAll(party, on) {
  const ps = party.members.map(byId).filter(Boolean);
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) pair(ps[i], ps[j], on);
}
function create(leader) {
  const party = { id: ++seq, leader: leader.id, members: [leader.id], at: Date.now(), share: { loot: settings.shareLoot !== false, exp: settings.shareExp !== false } };
  parties.set(party.id, party); memberOf.set(leader.id, party.id);
  return party;
}
function join(party, p) {
  for (const mid of party.members) { const m = byId(mid); if (m) pair(m, p, true); }
  party.members.push(p.id); memberOf.set(p.id, party.id);
}
function removeMember(party, pid, why) {
  const p = byId(pid);
  party.members = party.members.filter((x) => x !== pid); memberOf.delete(pid);
  if (p) { for (const mid of party.members) { const m = byId(mid); if (m) pair(m, p, false); } send(p, "pkparty:state", stateFor(p)); }
  if (party.members.length <= 1) return disband(party, party.members.length ? "เหลือคนเดียว ปาร์ตี้ถูกยุบ" : null);
  if (party.leader === pid) { party.leader = party.members[0]; const nl = byId(party.leader); if (nl) for (const m of members(party)) notify(m, `👑 ${nameOf(nl)} เป็นหัวหน้าปาร์ตี้แล้ว`); }
  if (why) for (const m of members(party)) notify(m, why);
  pushParty(party);
}
function disband(party, why) {
  if (!parties.has(party.id)) return;
  pairAll(party, false);
  parties.delete(party.id);
  for (const mid of party.members) { memberOf.delete(mid); const m = byId(mid); if (m) { if (why) notify(m, why); send(m, "pkparty:state", stateFor(m)); } }
}
const members = (party) => party.members.map(byId).filter(Boolean);

// ---------------------------------------------------------------------
// ส่งข้อมูลให้ผู้เล่น
// ---------------------------------------------------------------------
function cfg() { return { key: String(settings.key || "l").toLowerCase(), overhead: settings.overhead !== false, overheadM: num(settings.overheadM, 10, 1000, 150), barOn: settings.barOn !== false, max: maxSize() }; }
function stateFor(p) {
  const party = partyOf(p), at = posOf(p), inv = invites.get(p.id);
  const invite = inv && inv.until > Date.now() ? { from: nameOf(byId(inv.from)), fromId: inv.from, sec: Math.ceil((inv.until - Date.now()) / 1000) } : null;
  if (!party) return { party: null, invite, cfg: cfg() };
  const list = party.members.map((id) => {
    const m = byId(id), mp = m ? posOf(m) : null, d = m && id !== p.id ? distM(at, mp) : 0;
    return { id, name: m ? nameOf(m) : "?", leader: id === party.leader, me: id === p.id, hp: m ? hpOf(m) : null, far: d > num(settings.shareM, 1, 2000, 60), d: Number.isFinite(d) ? Math.round(d) : null, on: !!m };
  });
  return { party: { id: party.id, leader: party.leader, members: list, size: list.length, max: maxSize(), share: { ...party.share } }, invite, cfg: cfg() };
}
function pushParty(party) { for (const m of members(party)) send(m, "pkparty:state", stateFor(m)); }
// ตำแหน่งสมาชิกสำหรับชื่อลอย (เฉพาะคนในปาร์ตี้)
function posTick() {
  if (settings.overhead === false) return;
  for (const party of parties.values()) {
    const ms = members(party);
    const list = ms.map((m) => { const at = posOf(m); return at ? { id: m.id, name: nameOf(m), x: at.x, y: at.y, z: at.z, leader: m.id === party.leader, hp: hpOf(m) } : null; }).filter(Boolean);
    for (const m of ms) send(m, "pkparty:pos", list.filter((x) => x.id !== m.id));
  }
}
function stateTick() {
  const now = Date.now();
  for (const [tid, inv] of [...invites]) if (inv.until <= now) { invites.delete(tid); const t = byId(tid); if (t) send(t, "pkparty:state", stateFor(t)); const f = byId(inv.from); if (f && t) notify(f, `${nameOf(t)} ไม่ได้ตอบคำชวน`, false); }
  for (const party of parties.values()) pushParty(party);
}
function nearbyFor(p, q) {
  const at = posOf(p), R = num(settings.nearM, 5, 2000, 50), qq = String(q || "").trim().toLowerCase();
  return all().filter((x) => x.id !== p.id).map((x) => ({ id: x.id, name: nameOf(x), d: distM(at, posOf(x)), party: memberOf.has(x.id) }))
    .filter((x) => (qq ? x.name.toLowerCase().includes(qq) : x.d <= R)).sort((a, b) => a.d - b.d).slice(0, 30).map((x) => ({ ...x, d: Number.isFinite(x.d) ? Math.round(x.d) : null }));
}

// ---------------------------------------------------------------------
// คำสั่งจากผู้เล่น
// ---------------------------------------------------------------------
const ACT = {
  invite(p, d) {
    const t = byId(d.id); if (!t || t.id === p.id) return "ไม่พบผู้เล่นคนนี้";
    if (memberOf.has(t.id)) return `${nameOf(t)} อยู่ในปาร์ตี้อื่นแล้ว`;
    let party = partyOf(p);
    if (party && party.leader !== p.id) return "เฉพาะหัวหน้าปาร์ตี้ที่ชวนได้";
    if (party && party.members.length >= maxSize()) return `ปาร์ตี้เต็ม (${party.members.length}/${maxSize()})`;
    const ex = invites.get(t.id); if (ex && ex.until > Date.now()) return ex.from === p.id ? `ชวน ${nameOf(t)} ไปแล้ว รอเขาตอบ` : `${nameOf(t)} มีคำชวนค้างอยู่`;
    invites.set(t.id, { from: p.id, until: Date.now() + num(settings.inviteSec, 5, 300, 30) * 1000 });
    send(t, "pkparty:invited", { from: nameOf(p), sec: num(settings.inviteSec, 5, 300, 30) });
    send(t, "pkparty:state", stateFor(t));
    notify(p, `✉️ ชวน ${nameOf(t)} แล้ว`);
    return null;
  },
  accept(p) {
    const inv = invites.get(p.id); invites.delete(p.id);
    if (!inv || inv.until <= Date.now()) return "คำชวนหมดเวลาแล้ว";
    if (memberOf.has(p.id)) return "คุณอยู่ในปาร์ตี้อยู่แล้ว ออกก่อนถึงรับได้";
    const f = byId(inv.from); if (!f) return "คนชวนออกจากเกมไปแล้ว";
    let party = partyOf(f);
    if (party && party.leader !== f.id) return "คนชวนไม่ได้เป็นหัวหน้าแล้ว";
    if (!party) party = create(f);
    if (party.members.length >= maxSize()) return `ปาร์ตี้เต็ม (${party.members.length}/${maxSize()})`;
    join(party, p);
    for (const m of members(party)) notify(m, `👥 ${nameOf(p)} เข้าปาร์ตี้แล้ว (${party.members.length}/${maxSize()})`);
    pushParty(party);
    return null;
  },
  decline(p) {
    const inv = invites.get(p.id); invites.delete(p.id);
    if (inv) { const f = byId(inv.from); if (f) notify(f, `${nameOf(p)} ปฏิเสธคำชวน`, false); }
    send(p, "pkparty:state", stateFor(p));
    return null;
  },
  leave(p) { const party = partyOf(p); if (!party) return "คุณไม่ได้อยู่ในปาร์ตี้"; removeMember(party, p.id, `${nameOf(p)} ออกจากปาร์ตี้`); notify(p, "ออกจากปาร์ตี้แล้ว"); return null; },
  kick(p, d) {
    const party = partyOf(p); if (!party || party.leader !== p.id) return "เฉพาะหัวหน้าปาร์ตี้";
    const id = Number(d.id); if (!party.members.includes(id) || id === p.id) return "ไม่พบสมาชิก";
    const t = byId(id); if (t) notify(t, "คุณถูกเชิญออกจากปาร์ตี้", false);
    removeMember(party, id, `${t ? nameOf(t) : "สมาชิก"} ถูกเชิญออก`);
    return null;
  },
  lead(p, d) {
    const party = partyOf(p); if (!party || party.leader !== p.id) return "เฉพาะหัวหน้าปาร์ตี้";
    const id = Number(d.id); if (!party.members.includes(id) || id === p.id) return "ไม่พบสมาชิก";
    const nl = byId(id); if (!nl) return "สมาชิกคนนี้ออฟไลน์อยู่";
    party.leader = id;
    dbg(`lead ${nameOf(p)} -> ${nameOf(nl)} (party ${party.id})`);
    for (const m of members(party)) notify(m, `👑 ${nl ? nameOf(nl) : "?"} เป็นหัวหน้าปาร์ตี้แล้ว`);
    pushParty(party); return null;
  },
  share(p, d) {
    const party = partyOf(p); if (!party || party.leader !== p.id) return "เฉพาะหัวหน้าปาร์ตี้ที่ตั้งการแบ่งได้";
    const k = d.key === "loot" || d.key === "exp" ? d.key : null; if (!k) return "ตั้งค่าไม่ถูกต้อง";
    party.share[k] = !!d.on;
    const txt = k === "loot" ? (party.share.loot ? "🎁 แบ่งของดรอป: เปิด · ใครเก็บได้ สุ่มเข้ากระเป๋าคนในปาร์ตี้" : "🎁 แบ่งของดรอป: ปิด · คนเก็บได้ไปเลย")
      : (party.share.exp ? "✨ แบ่ง EXP: เปิด · หารเท่าทุกคนที่อยู่ใกล้" : "✨ แบ่ง EXP: ปิด · ได้ตามดาเมจที่ตีเอง");
    for (const m of members(party)) notify(m, txt);
    dbg(`share ${k}=${party.share[k]} by ${nameOf(p)} (party ${party.id})`);
    pushParty(party); return null;
  },
  disband(p) { const party = partyOf(p); if (!party || party.leader !== p.id) return "เฉพาะหัวหน้าปาร์ตี้"; disband(party, "หัวหน้ายุบปาร์ตี้แล้ว"); return null; },
};
Events.onClient("pkparty:hello", (p) => { send(p, "pkparty:state", stateFor(p)); });
Events.onClient("pkparty:open", (p) => { send(p, "pkparty:win", { ...stateFor(p), nearby: nearbyFor(p), pos: uiPos[accOf(p)] || null }); });
Events.onClient("pkparty:act", (p, data) => {
  const d = parseD(data), fn = ACT[d.type];
  if (d.type === "pos") { const a = accOf(p); if (!a) return; if (d.x == null) delete uiPos[a]; else uiPos[a] = { x: Math.round(num(d.x, 0, 100, 50) * 10) / 10, y: Math.round(num(d.y, 0, 100, 50) * 10) / 10 }; save("ui"); return; }
  if (d.type === "near") return send(p, "pkparty:win", { ...stateFor(p), nearby: nearbyFor(p, d.q), q: String(d.q || ""), pos: uiPos[accOf(p)] || null, keepPos: true });
  if (!fn) return;
  let r = null; try { r = fn(p, d); } catch (e) { r = e.message; }
  if (r) notify(p, r, false);
  send(p, "pkparty:win", { ...stateFor(p), nearby: nearbyFor(p), pos: uiPos[accOf(p)] || null, keepPos: true });
  refreshSoon();
});
Events.on("playerDisconnect", (p) => {
  invites.delete(p.id);
  for (const [tid, inv] of [...invites]) if (inv.from === p.id) invites.delete(tid);
  const party = partyOf(p); if (party) removeMember(party, p.id, `${nameOf(p)} ออกจากเกม`);
  refreshSoon();
});

// ---------------------------------------------------------------------
// หน้าแอดมิน 👥 ปาร์ตี้
// ---------------------------------------------------------------------
const PERMS = [["partyManage", "ดู / ยุบ / เตะ ปาร์ตี้ของผู้เล่น"], ["partySettings", "ตั้งค่าปาร์ตี้ (จำนวนคนสูงสุด ฯลฯ)"]];
const anyPerm = (p) => PERMS.some(([k]) => can(p, k));
const err = (m) => ({ error: m });
function pageState(p) {
  if (!anyPerm(p)) return null;
  return {
    version: VERSION, perms: Object.fromEntries(PERMS.map(([k]) => [k, can(p, k)])), settings, max: maxSize(),
    pvp: typeof Pvp !== "undefined" && !!Pvp && typeof Pvp.setPair === "function",
    parties: [...parties.values()].map((x) => ({ id: x.id, leader: x.leader, share: { ...x.share }, age: Math.round((Date.now() - x.at) / 60000), members: x.members.map((id) => { const m = byId(id); return { id, name: m ? nameOf(m) : "?", hp: m ? hpOf(m) : null, leader: id === x.leader }; }) })),
    online: all().length, inParty: memberOf.size,
  };
}
const ADMIN = {
  disband(a, d) { if (!can(a, "partyManage")) return err("คุณไม่มีสิทธิ์"); const x = parties.get(Number(d.id)); if (!x) return err("ไม่พบปาร์ตี้"); disband(x, "แอดมินยุบปาร์ตี้"); log("party", a, null, { disband: x.id }); return "ยุบแล้ว"; },
  kick(a, d) { if (!can(a, "partyManage")) return err("คุณไม่มีสิทธิ์"); const x = parties.get(Number(d.id)); const id = Number(d.member); if (!x || !x.members.includes(id)) return err("ไม่พบสมาชิก"); const t = byId(id); if (t) notify(t, "แอดมินนำคุณออกจากปาร์ตี้", false); removeMember(x, id, `${t ? nameOf(t) : "สมาชิก"} ถูกแอดมินนำออก`); return null; },
  settings(a, d) {
    if (!can(a, "partySettings")) return err("คุณไม่มีสิทธิ์");
    for (const [k, lo, hi] of [["maxSize", 2, 20], ["shareM", 1, 2000], ["nearM", 5, 2000], ["inviteSec", 5, 300], ["overheadM", 10, 1000]]) if (d[k] !== undefined) settings[k] = Math.round(num(d[k], lo, hi, settings[k]));
    for (const k of ["overhead", "barOn", "shareLoot", "shareExp"]) if (d[k] !== undefined) settings[k] = !!d[k];
    if (d.noFriendlyFire !== undefined) { settings.noFriendlyFire = !!d.noFriendlyFire; for (const x of parties.values()) pairAll(x, true); if (!settings.noFriendlyFire) for (const x of parties.values()) pairAll(x, false); }
    if (d.key !== undefined) { const k = String(d.key || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 3); if (!k) return err("ปุ่มไม่ถูกต้อง"); settings.key = k; }
    save("settings");
    for (const p of all()) send(p, "pkparty:state", stateFor(p));
    if (d.shareLoot !== undefined || d.shareExp !== undefined) return "บันทึกแล้ว · มีผลกับปาร์ตี้ที่ตั้งใหม่ (ปาร์ตี้เดิมหัวหน้าเปลี่ยนเองในการ์ด)";
    return d.maxSize !== undefined ? `ปาร์ตี้สูงสุด ${maxSize()} คน · ปาร์ตี้ที่เกินอยู่แล้วไม่ถูกเตะ แต่ชวนเพิ่มไม่ได้` : d.key !== undefined ? `ปุ่มเปิดหน้าต่าง = ${settings.key.toUpperCase()} (มีผลทันที)` : "บันทึกแล้ว";
  },
};
let refTimer = null;
const refreshSoon = () => { if (!refTimer) refTimer = setTimeout(() => { refTimer = null; try { host() && host().refreshPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } }, 300); };
let warned = false;
function registerWithHost() {
  const api = host();
  if (!api) { if (!warned) console.warn(`[${RES}] ${HOST} v1.9.1+ not found: admin page off`); warned = true; return false; }
  warned = false;
  api.registerPerms(RES, PERMS, "ปาร์ตี้");
  api.registerPage({ id: PAGE_ID, name: "ปาร์ตี้", resource: RES, script: `/${RES}/ui/admin-page.js`, style: `/${RES}/ui/admin-page.css`, show: anyPerm, state: pageState,
    act(p, type, data) { const fn = ADMIN[type]; const r = fn ? fn(p, data || {}) : null; refreshSoon(); return r; } });
  return true;
}

// ---------------------------------------------------------------------
// API ให้ resource อื่น: Exports.get("sixski-party", "api")
// ---------------------------------------------------------------------
Exports.register("api", {
  version: VERSION,
  /** ปาร์ตี้ของผู้เล่น { id, leader, members: [playerId] } หรือ null */
  partyOf: (p) => { const x = partyOf(p); return x ? { id: x.id, leader: x.leader, members: x.members.slice() } : null; },
  /** id ปาร์ตี้ของผู้เล่น (ไม่มี = null) */
  partyIdOf: (p) => (memberOf.has(p && p.id) ? memberOf.get(p.id) : null),
  /** สมาชิกที่ออนไลน์ (Player[]) รวมตัวเอง */
  membersOf: (p) => { const x = partyOf(p); return x ? members(x) : [p]; },
  /** ชื่อหัวหน้าของปาร์ตี้ id นี้ */
  leaderName: (id) => { const x = parties.get(id); const l = x ? byId(x.leader) : null; return l ? nameOf(l) : null; },
  sameParty: (a, b) => !!(a && b && memberOf.has(a.id) && memberOf.get(a.id) === memberOf.get(b.id)),
  /** v1.1.0 การแบ่งที่หัวหน้าตั้ง { loot, exp } (ไม่มีปาร์ตี้ = null) */
  shareOf: (p) => { const x = partyOf(p); return x ? { loot: x.share.loot !== false, exp: x.share.exp !== false } : null; },
  /** ระยะที่ได้ส่วนแบ่ง (เมตร) */
  shareM: () => num(settings.shareM, 1, 2000, 60),
});

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
let started = false, t1 = null, t2 = null;
function startUp() {
  if (started) return;
  started = true;
  if (!registerWithHost()) { let k = 0; const t = setInterval(() => { if (registerWithHost() || ++k > 30) clearInterval(t); }, 2000); }
  t1 = setInterval(() => { try { posTick(); } catch (e) { dbg("pos:", e.message); } }, 200);
  t2 = setInterval(() => { try { stateTick(); } catch (e) { dbg("state:", e.message); } }, 1000);
  for (const p of all()) send(p, "pkparty:state", stateFor(p));
  console.log(`[${RES}] v${VERSION} ready · max ${maxSize()} per party · PvP pairs ${typeof Pvp !== "undefined" && Pvp && typeof Pvp.setPair === "function" ? "OK" : "missing"}`);
}
Events.on("resourceStart", (name) => {
  if (name === RES) startUp();
  if (started && name === HOST) { hostApi = null; setTimeout(registerWithHost, 500); }
});
setTimeout(startUp, 2000);
Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  for (const x of [...parties.values()]) disband(x, null);
  try { writeJson(FILES.settings, settings); writeJson(FILES.ui, uiPos); } catch { /* ไม่เป็นไร */ }
  try { host() && host().unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ }
  if (t1) clearInterval(t1); if (t2) clearInterval(t2);
  started = false;
});
