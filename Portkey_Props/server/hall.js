// =====================================================================
// Portkey_Props (ฝั่งเซิร์ฟ) — 🎉 อีเวนต์ในห้องโถงใหญ่ + ขอบเขตห้อง (v1.12.0)
// - อีเวนต์: ผู้เล่นทำตามเงื่อนไข (นั่งโต๊ะอาหาร / อยู่ในห้อง / เต้นในห้อง) ครบเวลา → ได้รางวัลที่ตั้งไว้ (ครบทุกอย่าง หรือสุ่มตามจำนวน) คนละ 1 ครั้งต่องาน
// - จัดได้ทีละงาน · เริ่มเอง หรือตามวันเวลา (เวลาไทย)
// - การเข้าร่วมผูกกับตัวละคร (accountKey) ออกแล้วเข้าใหม่ / restart กลางงาน นับต่อ
// - ขอบเขตห้อง: แอดมินเดินไปปักมุมห้องทีละมุม · resource อื่นถามได้ด้วย api.inHall(player)
// ไฟล์ data\Portkey_Props\events.json = { list, zone, run }
// =====================================================================
const NEEDS = { table: "นั่งโต๊ะอาหาร", room: "อยู่ในห้องโถงใหญ่", dance: "เต้นในห้องโถงใหญ่" };
const BANNERS = ["", "Gryffindor", "Hufflepuff", "Ravenclaw", "Slytherin", "none"];
const NPC = ["", "hall", "map"];        // v1.16.0 ซ่อน NPC ของเกมระหว่างงาน: ไม่ซ่อน / คนที่อยู่ในห้องโถง / ทั้งแมป
const NPC_PRE_MS = 10 * 60000;         // งานที่ตั้งเวลา: เริ่มซ่อนก่อนงาน เผื่อคนที่นั่งอยู่หายช้า (v1.17.0 จาก 2 นาที)
const CHATTER = "amb_2d_hogwarts_lerp_location_loop_start";   // v1.20.0 เสียงบรรยากาศของปราสาท รวมเสียงคนคุยในห้องโถงช่วงมื้ออาหาร
const NPC_IN = 4000, NPC_OUT = 5000, NPC_Z = 1500, COMING_MS = 60000;   // ซม. นอกขอบห้อง: เริ่มซ่อนก่อนถึงประตู / เลิกซ่อนเมื่อออกไปไกลกว่านี้ (ไม่สลับไปมาหน้าประตู)
const TZ_MS = 7 * 3600e3;              // เวลาไทย ไม่ขึ้นกับเวลาของเครื่องเซิร์ฟ
const START_WINDOW_MIN = 5;            // เซิร์ฟเพิ่งเปิด / งานก่อนหน้าเพิ่งจบ: เริ่มช้าได้ไม่เกินเท่านี้
const MAX_EVENTS = 50, MAX_ITEMS = 20, MAX_CORNERS = 16;
const ZONE_DOWN = 200, ZONE_UP = 800;  // ซม. ต่ำกว่า / สูงกว่าจุดที่ปัก ยังนับว่าอยู่ในห้อง

const clampInt = (v, lo, hi, def) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def; };
function cleanEvent(e) {
  const w = e.when && typeof e.when === "object" ? e.when : {};
  const days = [...new Set((Array.isArray(w.days) ? w.days : []).map(Number))].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort();
  return {
    id: String(e.id), name: String(e.name || "อีเวนต์").trim().slice(0, 40) || "อีเวนต์", icon: String(e.icon || "🎉").slice(0, 8),
    need: NEEDS[e.need] ? e.need : "table",
    items: [...new Set((Array.isArray(e.items) ? e.items : []).map(String))].slice(0, MAX_ITEMS),
    pick: e.pick === "random" ? "random" : "all", count: clampInt(e.count, 1, MAX_ITEMS, 1),   // v1.24.0 ได้ครบทุกอย่าง / สุ่ม count ชิ้น
    min: clampInt(e.min, 1, 240, 5), long: clampInt(e.long, 1, 480, 20),
    // days ว่าง = ทุกวัน
    when: { on: !!w.on, days: days.length === 7 ? [] : days, time: /^([01]\d|2[0-3]):[0-5]\d$/.test(w.time) ? w.time : "20:00" },
    ribbon: e.ribbon !== false, banner: BANNERS.includes(e.banner) ? e.banner : "", tables: !!e.tables && (e.need === "room" || e.need === "dance"), npc: NPC.includes(e.npc) ? e.npc : "", sweep: e.sweep !== false, hush: e.hush !== false, last: String(e.last || ""),
  };
}
/** จุดอยู่ในรูปหลายเหลี่ยมไหม */
function inside(pts, x, y) {
  let r = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) r = !r;
  }
  return r;
}
/** ระยะจากจุดถึงขอบรูปที่ใกล้ที่สุด */
function edgeGap(pts, x, y) {
  let d = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[j], b = pts[i], dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy, t = len ? Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / len)) : 0;
    d = Math.min(d, Math.hypot(x - a.x - t * dx, y - a.y - t * dy));
  }
  return d;
}
/** ขอบไขว้กันเอง (ปักมุมไม่เรียงรอบห้อง) */
function crossed(pts) {
  const n = pts.length, side = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    const a = pts[i], b = pts[i + 1], c = pts[j], d = pts[(j + 1) % n];
    if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true;
  }
  return false;
}

module.exports = function createHall(o) {
  const { RES, store, save, need, err, log, toast, send, posOf, onlineById, online, keyOf, sitting, isMealSeat, seatById, apiOf, hold, release, refresh, world, busy, clock, level, loaded, standUp } = o;
  const data = store("events", { list: [], zone: null, run: null });
  data.list = (Array.isArray(data.list) ? data.list : []).filter((e) => e && e.id).map(cleanEvent);
  const byId = (id) => data.list.find((e) => e.id === String(id || ""));
  const saveAll = () => save("events");

  // ---------------- ขอบเขตห้อง ----------------
  const pins = new Map();   // player.id -> { pts, areaId } กำลังปักมุม
  const inZone = (x, y, z, down = ZONE_DOWN, up = ZONE_UP) => !!data.zone && z >= data.zone.minZ - down && z <= data.zone.maxZ + up && inside(data.zone.pts, x, y);
  function inHall(player) {
    const z = data.zone, at = z && posOf(player);
    return !!at && at.areaId === z.areaId && inZone(at.x, at.y, at.z);
  }
  // ---------------- v1.15.0 🪑 เก็บโต๊ะ / คืนโต๊ะ (server/tables.js) ----------------
  const tables = require("./tables.js")({
    RES, onFood: o.onFood, keepFree: o.keepFree, posOf, onlineById, standUp, say: (p, t) => { try { p.sendChat(t); } catch { /* ออกไปแล้ว */ } }, store, save, need, err, log, toast, send, refresh, clock, inHall, inZone, level: level.api, KEY_RX: level.rx, otherHidden: level.hidden, otherNoF: level.noF,
    zone: () => data.zone, seats: () => (data.zone ? level.seats().filter((s) => s.areaId === data.zone.areaId) : []), onSeats: level.onSeats,
    people: () => (data.zone ? online().filter(inHall).length : 0),
    running: () => { const e = data.run && byId(data.run.id); return e ? { name: e.name, need: e.need, tables: !!data.run.tables } : null; },
    endEvent: () => { if (data.run && data.run.tables) { data.run.tables = false; saveAll(); } },
  });
  // ---------------- v1.17.0 🔥 ล้างนักเรียนที่นั่งค้าง (server/clear.js) ----------------
  if (!data.away || typeof data.away !== "object") data.away = {};
  const clear = require("./clear.js")({ RES, clock, posOf, online, onlineById, keyOf, toast, send, away: data.away, save: saveAll, ready: loaded, skip: (p) => busy(p) || pins.has(p.id) || tables.probe.busy(p.id), standUp, inHall });
  const pinSend = (player, p) => send(player, "pkprops:zone", { on: true, pts: p.pts });
  function pinEnd(player, back) { if (!pins.delete(player.id)) return; send(player, "pkprops:zone", { on: false }); release(player, back); }
  function pinOp(player, op) {
    const p = pins.get(player.id); if (!p) return;
    if (need(player, "propsEvents")) return pinEnd(player, false);
    if (op === "cancel") { pinEnd(player, true); toast(player, "ยกเลิกแล้ว ขอบเขตห้องยังเป็นแบบเดิม"); return; }
    if (op === "undo") { p.pts.pop(); return pinSend(player, p); }
    if (op === "pin") {
      const at = posOf(player); if (!at) return toast(player, "อ่านตำแหน่งไม่ได้", false);
      if (p.pts.length && at.areaId !== p.areaId) return toast(player, "มุมนี้อยู่คนละแผนที่กับมุมแรก", false);
      if (p.pts.length >= MAX_CORNERS) return toast(player, `ปักได้ไม่เกิน ${MAX_CORNERS} มุม`, false);
      if (p.pts.some((q) => Math.hypot(q.x - at.x, q.y - at.y) < 50)) return toast(player, "ใกล้มุมที่ปักไว้แล้วเกินไป", false);
      p.areaId = at.areaId; p.pts.push({ x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z) });
      return pinSend(player, p);
    }
    if (op !== "save") return;
    if (p.pts.length < 3) return toast(player, "ต้องปักอย่างน้อย 3 มุม", false);
    if (crossed(p.pts)) return toast(player, "เส้นขอบไขว้กัน ปักมุมเรียงไปรอบห้องทางเดียวกัน", false);
    const zs = p.pts.map((q) => q.z);
    data.zone = { pts: p.pts.map(({ x, y }) => ({ x, y })), minZ: Math.min(...zs), maxZ: Math.max(...zs), areaId: p.areaId };
    saveAll(); log("props", player, null, { hallZone: p.pts.length });
    pinEnd(player, true); toast(player, `บันทึกขอบเขตห้อง ${p.pts.length} มุมแล้ว`); refresh();
  }

  // ---------------- เงื่อนไข / รางวัล ----------------
  const bag = () => { const b = apiOf("Portkey_Bag"); return b && typeof b.item === "function" ? b : null; };
  const emote = () => { const a = apiOf("Portkey_Emote"); return a && typeof a.playing === "function" ? a : null; };
  function doing(player, kind) {
    if (kind === "table") { const v = sitting.get(player.id); return !!v && !v.lock && isMealSeat(seatById(v.seatId)); }
    if (!inHall(player)) return false;
    if (kind === "room") return true;
    try { const e = emote(), x = e && e.playing(player); return !!x && x.cat === "dance"; } catch { return false; }
  }
  const itemsOf = (e) => { const b = bag(); return b ? e.items.filter((id) => b.item(id)) : []; };
  /** v1.24.0 รางวัลของคนนี้: สุ่มครั้งเดียวแล้วจำไว้ (กระเป๋าเต็ม / ออกแล้วเข้าใหม่ ได้ชิ้นเดิม) โอกาสเท่ากัน ไม่ซ้ำ */
  function prizeOf(e, r, items) {
    if (e.pick !== "random") return items;
    if (!Array.isArray(r.pick)) { const l = [...items]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } r.pick = l.slice(0, e.count); }
    return r.pick.filter((id) => items.includes(id));
  }
  const goal = (e) => `${NEEDS[e.need]}ครบ ${e.min} นาที${itemsOf(e).length ? (e.pick === "random" ? " รับรางวัลสุ่ม" : " รับรางวัล") : ""}`;
  /** เริ่มไม่ได้เพราะอะไร ("" = เริ่มได้) */
  function why(e) {
    if ((e.need !== "table" || e.npc === "hall") && !data.zone) return "ยังไม่ได้ปักขอบเขตห้อง";
    if (e.need === "dance" && !emote()) return "ต้องใช้ Portkey_Emote v1.5.3 ขึ้นไป";
    if (e.items.length && !bag()) return "ไม่พบ Portkey_Bag";
    if (e.need === "table" && tables.isOut() && !(data.run && data.run.tables)) return "โต๊ะถูกเก็บอยู่ คืนโต๊ะก่อน";
    if (e.tables && tables.why()) return `เก็บโต๊ะไม่ได้: ${tables.why()}`;
    return "";
  }

  // ---------------- เริ่ม / จบงาน ----------------
  const banner = () => { try { return world() ? String(world().greatHallBanners || "game") : ""; } catch { return ""; } };
  function setBanner(v) { try { const w = world(); if (!w || typeof w.setGreatHallBanners !== "function") return false; w.setGreatHallBanners(v); return true; } catch (e) { console.warn(`[${RES}] hall banners: ${e.message}`); return false; } }
  function hang(run) { if (!run.banner) return; const now = banner(); if (now !== run.banner) { if (run.prev === undefined) run.prev = now || "game"; setBanner(run.banner); } }
  // คืนธงเดิม เว้นแต่มีระบบอื่นเปลี่ยนไปแล้วระหว่างงาน
  function unhang(run) { if (run.banner && run.prev !== undefined && banner() === run.banner) setBanner(run.prev); }
  // v1.20.0 ปิดเสียงคนคุย: คำสั่งของเกมแทนทั้งรายการ จึงเติม / ถอนเฉพาะของเรา ไม่ทับเสียงที่ระบบอื่นปิดไว้
  const mutedNow = (a) => (Array.isArray(a.mutedEvents) ? [...a.mutedEvents] : []);
  function hush(run) {
    if (!run.hush) return;
    try { const a = o.audio(); if (!a || typeof a.setMutedEvents !== "function") return; const l = mutedNow(a); if (!l.includes(CHATTER)) { a.setMutedEvents([...l, CHATTER]); run.hushed = true; } } catch (e) { console.warn(`[${RES}] hall sound: ${e.message}`); }
  }
  function unhush(run) {
    if (!run.hushed) return; delete run.hushed;
    try { const a = o.audio(); if (a) a.setMutedEvents(mutedNow(a).filter((x) => x !== CHATTER)); } catch (e) { console.warn(`[${RES}] hall sound: ${e.message}`); }
  }
  function ribbon(e) {
    const text = `${e.name} เริ่มแล้ว ${goal(e)}`, h = apiOf("sixski-hud");
    for (const p of online()) {
      let ok = false;
      try { ok = !!(h && typeof h.note === "function" && h.note(p, { res: "sixski-admin", ev: "announce", d: { text, st: null } })); } catch { ok = false; }
      if (!ok) toast(p, text);
    }
  }
  function begin(e, now) {
    data.run = { id: e.id, start: now, end: now + e.long * 60000, seen: now, banner: e.banner, tables: e.tables, npc: e.npc, sweep: e.sweep, hush: e.hush, by: {} };
    hang(data.run); hush(data.run); saveAll(); if (e.tables) tables.sync();
    quietTick(now);
    if (e.ribbon) ribbon(e);
  }
  function finish() {
    const run = data.run; if (!run) return;
    const e = byId(run.id); data.run = null; unhang(run); unhush(run); saveAll(); if (run.tables) tables.sync(); quietTick();
    if (e) for (const p of online()) { const r = run.by[keyOf(p)]; if (r) toast(p, r.done || !itemsOf(e).length ? `${e.name} จบแล้ว ขอบคุณที่มาร่วมงาน` : `${e.name} จบแล้ว`); }
    refresh();
  }

  // ---------------- v1.16.0 ซ่อน NPC ของเกมระหว่างงาน (Portkey_NPC 1.7.0+ เป็นคนซ่อนในเครื่องผู้เล่นแต่ละคน) ----------------
  const npcApi = () => { const a = apiOf("Portkey_NPC"); return a && typeof a.quiet === "function" ? a : null; };
  const quiet = new Set();   // player.id ที่สั่งซ่อนอยู่
  const stale = new Set();   // player.id ที่ยืนในห้องตอนเริ่มซ่อน เครื่องเขาอาจมีคนนั่งค้างอยู่
  const coming = new Map();  // player.id -> ถึงเมื่อไหร่ · กำลังใช้ผงฟลูมาห้องโถง ซ่อนรอไว้ก่อนโหลดห้อง
  let sess = null;           // การซ่อนรอบนี้ { id, done: คนที่ล้างให้แล้ว }
  /** ซ่อนแบบไหนอยู่ตอนนี้ (งานที่จัดอยู่ หรืองานที่จะเริ่มตามเวลาในอีกไม่เกิน 10 นาที) */
  const npcMode = (now) => (hiding(now) || { npc: "" }).npc;
  function hiding(now) {
    if (data.run) return data.run.npc ? { id: data.run.id, npc: data.run.npc, sweep: data.run.sweep !== false } : null;
    for (const e of data.list) {
      if (!e.npc || !e.when.on || why(e)) continue;
      const t = thai(now + NPC_PRE_MS), [h, m] = e.when.time.split(":").map(Number), late = t.min - (h * 60 + m);
      if (late >= 0 && late < NPC_PRE_MS / 60000 + START_WINDOW_MIN && e.last !== t.date && (!e.when.days.length || e.when.days.includes(t.day))) return { id: e.id, npc: e.npc, sweep: e.sweep };
    }
    return null;
  }
  function nearHall(player) {
    const z = data.zone, at = z && posOf(player); if (!at || at.areaId !== z.areaId || at.z < z.minZ - NPC_Z || at.z > z.maxZ + NPC_Z) return false;
    return inside(z.pts, at.x, at.y) || edgeGap(z.pts, at.x, at.y) <= (quiet.has(player.id) ? NPC_OUT : NPC_IN);
  }
  function quietTick(now = clock()) {
    tables.probe.tick(now);
    clear.tick(now);
    const h = hiding(now), mode = h ? h.npc : "";
    if (!h) { sess = null; clear.cancel(); } else if (!sess || sess.id !== h.id) { sess = { id: h.id, done: new Set() }; clear.resetCount(); }
    // v1.20.0 นอกเวลามื้อ ห้องโถงไม่มี NPC (เปิดไว้ในแท็บอาหาร)
    const off = !!data.zone && o.offMeal(); if (!h && !off) coming.clear();
    if (!mode && !off && !quiet.size) return;
    const a = npcApi(); if (!a) { quiet.clear(); stale.clear(); clear.cancel(); return; }
    // สั่งซ้ำทุกวินาที: Portkey_NPC เลิกซ่อนเองถ้าเราหายไป และจำใหม่ได้ถ้ามัน restart
    for (const p of online()) {
      if (coming.get(p.id) < now) coming.delete(p.id);
      if (mode === "map" || ((mode === "hall" || off) && (nearHall(p) || clear.has(p.id) || coming.has(p.id)))) {
        a.quiet(p, true);
        // เพิ่งเริ่มซ่อนตอนที่ยืนในห้องอยู่แล้ว = เครื่องเขามีคนนั่งค้าง · คนที่เดินเข้ามาทีหลังไม่ต้องล้าง
        if (!quiet.has(p.id)) { quiet.add(p.id); if (inHall(p)) stale.add(p.id); }
        // ล้างเฉพาะตอนมีงาน (หมดมื้อเฉยๆ ไม่ขึ้นจอ) · ค้างมาตั้งแต่ก่อนงานก็ล้างให้
        if (mode && stale.has(p.id) && inHall(p)) { const k = keyOf(p); if (h.sweep && !sess.done.has(k)) { sess.done.add(k); clear.want(p); } stale.delete(p.id); }
      } else if (quiet.delete(p.id)) { stale.delete(p.id); a.quiet(p, false); }
    }
  }

  // ---------------- นับเวลา ----------------
  const thai = (now) => { const d = new Date(now + TZ_MS); return { day: d.getUTCDay(), min: d.getUTCHours() * 60 + d.getUTCMinutes(), date: d.toISOString().slice(0, 10) }; };
  function schedule(now) {
    const t = thai(now);
    for (const e of data.list) {
      if (!e.when.on || e.last === t.date || (e.when.days.length && !e.when.days.includes(t.day))) continue;
      const [h, m] = e.when.time.split(":").map(Number), late = t.min - (h * 60 + m);
      if (late < 0 || late >= START_WINDOW_MIN || why(e)) continue;
      e.last = t.date; begin(e, now); refresh(); return;
    }
  }
  const told = new Map();   // player.id -> { start (งานไหน), full (เตือนกระเป๋าเต็มล่าสุด) }
  let last = 0;
  function tick(now = clock()) {
    const dt = last ? Math.min(15, Math.max(0, (now - last) / 1000)) : 0; last = now;
    let run = data.run, e = run && byId(run.id);
    if (run && (!e || now >= run.end)) { finish(); run = null; }
    if (!run) return schedule(now);
    for (const player of online()) {
      if (!doing(player, e.need)) continue;
      const key = keyOf(player), r = run.by[key] || (run.by[key] = { sec: 0 }), items = itemsOf(e);
      let t = told.get(player.id);
      if (!t || t.start !== run.start) { told.set(player.id, (t = { start: run.start, full: 0 })); if (!r.done) toast(player, `${e.name} · ${goal(e)}`); }
      if (r.done) continue;
      r.sec += dt;
      if (r.sec < e.min * 60) continue;
      // กระเป๋าใส่ไม่พอ: ชิ้นที่ให้แล้วไม่ให้ซ้ำ ที่เหลือลองใหม่จนจบงาน
      const b = bag(), got = r.got || (r.got = []), fresh = [], prize = prizeOf(e, r, items);
      for (const id of prize) if (!got.includes(id)) { let g = null; try { g = b.give(player, id, 1); } catch (x) { console.warn(`[${RES}] event give ${id}: ${x.message}`); } if (g && g.ok) { got.push(id); fresh.push(b.itemLabel(id)); } }
      if (fresh.length) toast(player, `ได้รับ ${fresh.join(", ")} จาก${e.name}`);
      if (prize.every((id) => got.includes(id))) { r.done = true; if (!items.length) toast(player, `ร่วม${e.name}ครบแล้ว`); }
      else if (now - t.full > 60000) { t.full = now; toast(player, "กระเป๋าใส่ไม่ได้ ทำที่ว่างก่อนงานจบเพื่อรับรางวัลที่เหลือ", false); }
    }
    if (now - run.seen >= 15000) { run.seen = now; saveAll(); refresh(); }
  }

  // ---------------- เมนูแอดมิน ----------------
  function state(player, opts) {
    const b = bag(), all = b && typeof b.items === "function" ? b.items() : [], im = new Map(all.map((x) => [x.id, x]));
    const slim = (x) => ({ id: x.id, label: x.label, icon: x.icon, image: x.image || "", cat: x.category });
    const run = data.run, now = clock();
    return {
      list: data.list.map((e) => ({ ...e, why: why(e), items: itemsOf(e).map((id) => slim(im.get(id) || { id, label: id, icon: "📦" })) })),
      run: run ? { id: run.id, left: Math.max(0, Math.ceil((run.end - now) / 60000)), joined: Object.keys(run.by).length, done: Object.values(run.by).filter((r) => r.done).length } : null,
      zone: data.zone ? { n: data.zone.pts.length, here: inHall(player) } : null, bag: !!b, tables: tables.state(player), npc: !!npcApi(),
      all: opts && opts.hallAll ? all.map(slim) : null, cats: opts && opts.hallAll && b && typeof b.categories === "function" ? b.categories() : null,
    };
  }
  const guard = (fn) => (actor, p) => need(actor, "propsEvents") || fn(actor, p);
  const running = (e) => !!data.run && data.run.id === e.id;
  const actions = {
    ...tables.actions,
    hallNew: guard((actor, p) => {
      const id = String(p.id || "");
      if (!/^ev[a-z0-9]{4,20}$/.test(id) || byId(id)) return err("สร้างไม่ได้ ลองใหม่อีกครั้ง");
      if (data.list.length >= MAX_EVENTS) return err(`สร้างได้ไม่เกิน ${MAX_EVENTS} อีเวนต์`);
      if (!String(p.name || "").trim()) return err("ใส่ชื่ออีเวนต์ก่อน");
      data.list.push(cleanEvent({ id, name: p.name })); saveAll(); log("props", actor, null, { hallNew: String(p.name).slice(0, 40) });
      return null;
    }),
    hallSet: guard((actor, p) => {
      const e = byId(p.id); if (!e) return err("ไม่พบอีเวนต์");
      const x = {}; for (const k of ["name", "icon", "need", "min", "long", "ribbon", "banner", "tables", "npc", "sweep", "hush", "pick", "count"]) if (p[k] !== undefined) x[k] = p[k];
      if (running(e) && (x.need !== undefined || x.min !== undefined || x.long !== undefined || x.banner !== undefined || x.tables !== undefined || x.npc !== undefined || x.sweep !== undefined || x.hush !== undefined || x.pick !== undefined || x.count !== undefined)) return err("งานกำลังจัดอยู่ จบงานก่อนแล้วค่อยแก้");
      if (p.when && typeof p.when === "object") { x.when = { ...e.when, ...p.when }; x.last = ""; }   // แก้เวลาใหม่ = วันนี้เริ่มได้อีก
      Object.assign(e, cleanEvent({ ...e, ...x })); saveAll(); log("props", actor, null, { hallSet: e.name, ...x });
      return null;
    }),
    // จิ้มรูป = ใส่ / เอาออก
    hallItem: guard((actor, p) => {
      const e = byId(p.id), item = String(p.item || ""); if (!e) return err("ไม่พบอีเวนต์");
      if (!p.on) e.items = e.items.filter((x) => x !== item);
      else {
        const b = bag(); if (!b || !b.item(item)) return err("ไม่พบไอเทมนี้ในกระเป๋า");
        e.items = e.items.filter((x) => b.item(x));
        if (!e.items.includes(item)) { if (e.items.length >= MAX_ITEMS) return err(`ใส่ได้ไม่เกิน ${MAX_ITEMS} อย่าง`); e.items.push(item); }
      }
      saveAll(); log("props", actor, null, { hallItem: item, event: e.name, on: !!p.on });
      return null;
    }),
    hallDel: guard((actor, p) => {
      const e = byId(p.id); if (!e) return err("ไม่พบอีเวนต์");
      if (running(e)) finish();
      data.list = data.list.filter((x) => x !== e); saveAll(); log("props", actor, null, { hallDel: e.name });
      return `ลบ ${e.name} แล้ว`;
    }),
    hallStart: guard((actor, p) => {
      const e = byId(p.id); if (!e) return err("ไม่พบอีเวนต์");
      if (data.run) { const r = byId(data.run.id); return err(running(e) ? "งานนี้กำลังจัดอยู่" : `จบงาน ${r ? r.name : "ที่จัดอยู่"} ก่อน`); }
      const w = why(e); if (w) return err(w);
      begin(e, clock()); log("props", actor, null, { hallStart: e.name });
      return `เริ่ม ${e.name} แล้ว`;
    }),
    hallEnd: guard((actor) => {
      const e = data.run && byId(data.run.id); if (!data.run) return err("ไม่มีงานที่จัดอยู่");
      finish(); log("props", actor, null, { hallEnd: e ? e.name : "" });
      return e ? `จบงาน ${e.name} แล้ว` : "จบงานแล้ว";
    }),
    hallZone: guard((actor) => {
      if (busy(actor)) return err("เสร็จจากการจัดวางก่อน");
      if (pins.has(actor.id)) return null;
      const p = { pts: [], areaId: "" }; pins.set(actor.id, p); hold(actor); pinSend(actor, p);
      return null;
    }),
  };

  /** /hallcheck */
  function check(player) {
    const run = data.run, e = run && byId(run.id), r = run && run.by[keyOf(player)], pl = (() => { try { const a = emote(), x = a && a.playing(player); return !a ? "ไม่พบ Portkey_Emote 1.5.3" : x ? (x.cat === "dance" ? "กำลังเต้น" : "เล่นท่าอื่นอยู่") : "ไม่ได้เล่นท่า"; } catch { return "อ่านไม่ได้"; } })();
    const t = thai(clock());
    return [
      `อีเวนต์ ${data.list.length} งาน · เวลาไทย ${String(Math.floor(t.min / 60)).padStart(2, "0")}:${String(t.min % 60).padStart(2, "0")} · ขอบเขตห้อง ${data.zone ? `${data.zone.pts.length} มุม · คุณ${inHall(player) ? "อยู่ในห้อง" : "อยู่นอกห้อง"}` : "ยังไม่ได้ปัก"} · ${pl}`,
      e ? `กำลังจัด ${e.name} · ${goal(e)} · ตอนนี้${doing(player, e.need) ? "นับเวลาอยู่" : "ยังไม่นับ"} · ร่วมแล้ว ${r ? `${Math.floor(r.sec / 60)} นาที ${Math.floor(r.sec % 60)} วินาที${r.done ? " · ครบแล้ว" : ""}` : "0 นาที"}` : "ตอนนี้ไม่มีงาน",
      tables.check(),
      `NPC ของเกม: ${!npcApi() ? "ไม่พบ Portkey_NPC 1.7.0" : { hall: "ซ่อนในห้องโถงอยู่", map: "ซ่อนทั้งแมปอยู่" }[npcMode(clock())] || (data.zone && o.offMeal() ? "ซ่อนในห้องโถง (นอกเวลามื้อ)" : "ไม่ได้ซ่อน")}${quiet.has(player.id) ? " · คุณไม่เห็น NPC" : ""}${sess ? ((c) => ` · ล้างคนนั่งให้แล้ว ${c.cleared} คน${c.going + c.waiting ? ` กำลังทำ ${c.going + c.waiting} คน` : ""}`)(clear.count()) : ""} · เสียงคนคุย${run && run.hushed ? "ปิดอยู่" : "ปกติ"}`,
    ];
  }
  function start() { tables.start(); if (data.run && byId(data.run.id) && clock() < data.run.end) { hang(data.run); hush(data.run); } }
  // ปิด resource: คืนธง (เปิดใหม่ระหว่างงานจะแขวนให้อีก) · ปล่อยคนที่ปักมุมค้าง
  function stop() {
    for (const pid of [...pins.keys()]) { const p = onlineById(pid); if (p) pinEnd(p, false); else pins.delete(pid); }
    if (data.run) { unhang(data.run); delete data.run.prev; unhush(data.run); }
    tables.probe.stop(); clear.stop(); sess = null; coming.clear();
    const a = npcApi(); if (a) for (const p of online()) if (quiet.has(p.id)) a.quiet(p, false);
    quiet.clear(); stale.clear();
  }
  return { npcNeeds: () => (!data.zone ? "zone" : !npcApi() ? "npc" : ""), actions, state, tick, quietTick, coming: (p) => { if (!hiding(clock()) && !(data.zone && o.offMeal())) return; coming.set(p.id, clock() + COMING_MS); quietTick(); }, pinOp, inHall, tables, check, findBlock: (p, free) => (clear.has(p.id) ? "กำลังเตรียมห้องโถงอยู่ รอสักครู่" : busy(p) || pins.has(p.id) ? "จัดวางของอยู่ ทำให้เสร็จก่อน" : tables.probe.start(p, free)), start, stop, leave: (id) => { tables.leave(id); clear.leave(id); coming.delete(id); quiet.delete(id); stale.delete(id); pins.delete(id); told.delete(id); } };
};
