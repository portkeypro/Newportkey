// =====================================================================
// Portkey_Props (ฝั่งเซิร์ฟ) — 🪑 เก็บโต๊ะ / คืนโต๊ะ ในห้องโถงใหญ่ (v1.15.0)
// - ค้นหา: เครื่องแอดมินอ่านของในฉากของเกมในขอบเขตห้อง (client/tables.js) เซิร์ฟเก็บเป็นชนิด ให้ติ๊กว่าจะเก็บอะไร
// - เก็บ: LevelObjects.hide ทุกชิ้นที่ติ๊ก (ทุกคนเห็นเหมือนกัน เดินผ่านได้) · คืน: เฉพาะชุดนี้ ของที่ซ่อนไว้ในหน้า 🪄 ไม่โดน
// - จุดนั่งของโต๊ะที่เก็บปิดชั่วคราว
// ไฟล์ data\Portkey_Props\hall-tables.json = { kinds, items, out, at }
// =====================================================================
const GROUPS = ["main", "top", "block", "staff"];   // โต๊ะและม้านั่ง · ของบนโต๊ะ · v1.17.0 สิ่งกีดขวางที่มองไม่เห็นรอบโต๊ะ · โต๊ะอาจารย์
const MAX_KEYS = 8000, SCAN_MS = 60000, SEAT_R = 250;
const Z_DOWN = 175, Z_UP = 400;            // ซม. จากจุดที่ปักมุม (กลางตัวละคร สูงจากพื้น ~95) · ไม่เอาห้องครัวข้างล่าง / เทียนลอยข้างบน
const SEATING = /bench|chair|stool/i, TABLE = /table/i, CLOTH = /runner|cloth/i;

module.exports = function createTables(o) {
  const { RES, world, KEY_RX, store, save, need, err, log, toast, send, refresh, clock, zone, inHall, inZone, running, otherHidden, otherNoF, seats, people, onSeats } = o;
  const data = store("hall-tables", { kinds: [], items: [], out: false, at: 0 });
  if (!Array.isArray(data.kinds)) data.kinds = [];
  if (!Array.isArray(data.items)) data.items = [];
  const saveAll = () => save("hall-tables");
  const api = () => (typeof o.level() === "object" && o.level() && typeof o.level().hide === "function" ? o.level() : null);
  const call = (fn, key) => { try { return api()[fn](key); } catch (e) { console.warn(`[${RES}] tables ${fn} ${key}: ${e.message}`); return false; } };

  // item = [key, ลำดับชนิด, x, y, z, ครึ่งกว้าง x, ครึ่งกว้าง y, มีปุ่ม F]
  const picked = () => data.items.filter((i) => data.kinds[i[1]] && data.kinds[i[1]].on);
  const byEvent = () => { const r = running(); return !!(r && r.tables); };
  const isOut = () => data.out || byEvent();

  // อาหารและจานบนโต๊ะ: main.js เป็นคนสั่ง (ตามเวลามื้อ) ที่นี่บอกแค่ว่าโต๊ะถูกเก็บอยู่
  let bare = false;
  if (data.meal !== undefined) { delete data.meal; saveAll(); }

  // ---------------- ซ่อน / คืน ----------------
  let gone = new Set(), noF = new Set();   // ที่ระบบนี้ซ่อน / ปิดปุ่ม F อยู่ตอนนี้
  function sync() {
    if (!api()) return 0;
    const list = isOut() ? picked() : [], want = new Set(list.map((i) => i[0])), wantF = new Set(list.filter((i) => i[7]).map((i) => i[0]));
    let bad = 0;
    for (const k of [...gone]) if (!want.has(k)) { gone.delete(k); if (!otherHidden(k)) call("show", k); }
    for (const k of want) if (!gone.has(k)) { if (call("hide", k) === false) bad++; else gone.add(k); }
    for (const k of [...noF]) if (!wantF.has(k)) { noF.delete(k); if (!otherNoF(k)) call("enableInteraction", k); }
    for (const k of wantF) if (!noF.has(k) && call("disableInteraction", k) !== false) noF.add(k);
    bare = list.some((i) => data.kinds[i[1]].group === "main" && gone.has(i[0])); o.onFood();
    seatDirty = true; onSeats();
    return bad;
  }
  /** เปิด resource: รับช่วงของที่ยังซ่อนค้างจากรอบก่อน แล้วปรับให้ตรงกับที่ควรเป็น */
  function start() {
    if (!api()) return;
    if (Array.isArray(data.hold)) { for (const k of data.hold) if (KEY_RX.test(String(k)) && !otherHidden(k)) call("show", k); delete data.hold; saveAll(); }   // ปิดกลาง /hallblock
    for (const [k, , , , , , , f] of data.items) {
      if (!otherHidden(k) && call("isHidden", k) === true) gone.add(k);
      if (f && !otherNoF(k) && call("isInteractionDisabled", k) === true) noF.add(k);
    }
    sync();
  }

  // ---------------- จุดนั่ง ----------------
  let seatDirty = true, seatOffs = new Set();
  const gap = (i, s) => Math.hypot(Math.max(0, Math.abs(s.x - i[2]) - i[5]), Math.max(0, Math.abs(s.y - i[3]) - i[6]));
  function nearest(list, s) { let best = null, d = SEAT_R; for (const i of list) { const g = gap(i, s); if (g <= d && Math.abs(i[4] - s.z) < 250) { d = g; best = i; } } return best; }
  /** จุดนั่งนี้เป็นของโต๊ะ / ม้านั่งที่เก็บอยู่ไหม (ดูจากม้านั่งที่ใกล้ที่สุดก่อน ไม่มีค่อยดูโต๊ะ) */
  function seatOff(id) {
    if (seatDirty) {
      seatDirty = false; seatOffs = new Set();
      if (isOut()) {
        const of = (rx) => data.items.filter((i) => { const l = data.kinds[i[1]] ? data.kinds[i[1]].label : ""; return rx.test(l) && !CLOTH.test(l); });
        const sit = of(SEATING), tab = of(TABLE);
        for (const s of seats()) { const i = nearest(sit, s) || nearest(tab, s); if (i && data.kinds[i[1]].on) seatOffs.add(s.id); }
      }
    }
    return seatOffs.has(id);
  }

  // ---------------- ค้นหา ----------------
  const scans = new Map();   // player.id -> { tok, at, rows }
  let seq = 0;
  const scanning = (id) => { const s = scans.get(id); return !!s && !s.kin && clock() - s.at < SCAN_MS; };
  function scanned(player, d) {
    const s = scans.get(player.id); if (!s || !d || d.tok !== s.tok) return;
    if (need(player, "propsEvents")) { scans.delete(player.id); return; }
    for (const r of Array.isArray(d.items) ? d.items : []) {
      if (!Array.isArray(r) || s.rows.size >= MAX_KEYS) break;
      const key = String(r[0]), label = String(r[1] || "").replace(/[^\w\-]/g, "").slice(0, 100), n = r.slice(3, 8).map(Number);
      if (!KEY_RX.test(key) || !label || !GROUPS.includes(r[2]) || n.length < 5 || !n.every(Number.isFinite) || !inZone(n[0], n[1], n[2], Z_DOWN, Z_UP)) continue;
      s.rows.set(key, { key, label, group: r[2], n, f: r[8] ? 1 : 0 });
    }
    s.at = clock();
    if (!d.last) return;
    scans.delete(player.id);
    if (d.err) console.warn(`[${RES}] tables scan: ${String(d.err).slice(0, 200)}`);
    if (s.kin) return kinDone(player, s);
    const rows = [...s.rows.values()];
    if (!rows.some((r) => r.group === "main")) { toast(player, d.err ? "ค้นหาไม่ได้ ลองใหม่อีกครั้ง" : "ไม่เจอโต๊ะในขอบเขตห้อง", false); return refresh(); }
    if (isOut()) { toast(player, "โต๊ะถูกเก็บระหว่างค้นหา คืนโต๊ะก่อนแล้วค้นหาใหม่", false); return refresh(); }
    const was = new Map(data.kinds.map((k) => [k.id, k.on])), at = new Map();
    // v1.17.0 สิ่งกีดขวางที่เก็บเพิ่มด้วย /hallblock ยังอยู่ต่อ
    const keep = data.items.filter((i) => data.kinds[i[1]] && data.kinds[i[1]].group === "block" && !s.rows.has(i[0])).map((i) => ({ key: i[0], label: data.kinds[i[1]].label, group: "block", n: i.slice(2, 7), f: i[7] }));
    rows.push(...keep.slice(0, MAX_KEYS - rows.length));
    data.kinds = [];
    data.items = rows.map((r) => {
      const id = `${r.group}:${r.label}`;
      if (!at.has(id)) { at.set(id, data.kinds.length); data.kinds.push({ id, label: r.label, group: r.group, on: was.has(id) ? was.get(id) : r.group !== "staff" }); }
      return [r.key, at.get(id), ...r.n.map(Math.round), r.f];
    });
    data.at = clock(); seatDirty = true; saveAll();
    log("props", player, null, { hallTablesFound: rows.length });
    toast(player, `เจอ ${rows.length.toLocaleString("en-US")} ชิ้น ${data.kinds.length} ชนิด`); refresh();
  }

  // ---------------- เมนูแอดมิน ----------------
  function state(player) {
    const n = new Map(); for (const i of data.items) n.set(i[1], (n.get(i[1]) || 0) + 1);
    const kinds = data.kinds.map((k, i) => ({ id: k.id, label: k.label, group: k.group, on: !!k.on, n: n.get(i) || 0 })).sort((a, b) => b.n - a.n);
    const r = byEvent() ? running() : null;
    return {
      api: !!api(), found: data.items.length, n: picked().length, out: isOut(), event: r ? r.name : "", people: people(), scanning: scanning(player.id),
      groups: GROUPS.map((g) => ({ id: g, kinds: kinds.filter((k) => k.group === g) })).filter((g) => g.kinds.length),
    };
  }
  /** เก็บไม่ได้เพราะอะไร ("" = เก็บได้) */
  function why() {
    if (!api()) return "เซิร์ฟรุ่นนี้ซ่อนของในเกมไม่ได้";
    if (!data.items.length) return "ยังไม่ได้ค้นหาโต๊ะ";
    return picked().length ? "" : "ยังไม่ได้เลือกว่าจะเก็บอะไร";
  }
  const guard = (fn) => (actor, p) => need(actor, "propsEvents") || fn(actor, p);
  const actions = {
    tableScan: guard((actor) => {
      if (!api()) return err(why());
      if (isOut()) return err("คืนโต๊ะก่อนแล้วค่อยค้นหา");
      const z = zone(); if (!z) return err("ปักขอบเขตห้องก่อน");
      if (!inHall(actor)) return err("ไปยืนในห้องโถงใหญ่ก่อน");
      if (scanning(actor.id)) return err("กำลังค้นหาอยู่");
      const tok = `t${++seq}`, xs = z.pts.map((q) => q.x), ys = z.pts.map((q) => q.y);
      scans.set(actor.id, { tok, at: clock(), rows: new Map() });
      send(actor, "pkprops:tscan", { tok, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), z0: z.minZ - Z_DOWN, z1: z.maxZ + Z_UP });
      return null;
    }),
    // ติ๊กทีละชนิด (id) หรือทั้งหมวด (group)
    tablePick: guard((actor, p) => {
      const list = data.kinds.filter((k) => (p.id !== undefined ? k.id === String(p.id) : k.group === p.group)); if (!list.length) return err("ไม่พบชนิดนี้");
      const was = list.map((k) => k.on);
      for (const k of list) k.on = !!p.on;
      if (isOut() && !picked().length) { list.forEach((k, i) => { k.on = was[i]; }); return err("เก็บโต๊ะอยู่ ต้องเหลืออย่างน้อย 1 ชนิด"); }
      saveAll(); log("props", actor, null, { hallTablePick: p.id !== undefined ? String(p.id).slice(0, 120) : p.group, on: !!p.on });
      if (isOut()) sync();
      return null;
    }),
    tableOut: guard((actor) => {
      if (isOut()) return err("เก็บอยู่แล้ว");
      const w = why(); if (w) return err(w);
      const r = running(); if (r && r.need === "table") return err(`${r.name} กำลังจัดอยู่ ผู้เล่นต้องใช้โต๊ะ`);
      data.out = true; saveAll(); const bad = sync(); log("props", actor, null, { hallTables: "out", n: gone.size });
      if (!gone.size) { data.out = false; saveAll(); sync(); return err("เก็บไม่ได้ เกมไม่ยอมซ่อนของชุดนี้"); }
      return bad ? `เก็บโต๊ะแล้ว · ซ่อนไม่ได้ ${bad} ชิ้น` : "เก็บโต๊ะแล้ว";
    }),
    tableBack: guard((actor) => {
      if (!isOut()) return err("โต๊ะอยู่ในห้องแล้ว");
      data.out = false; saveAll(); o.endEvent(); sync(); log("props", actor, null, { hallTables: "back" });
      return "คืนโต๊ะแล้ว";
    }),
  };
  // ---------------- /hallblock (server/probe.js) ----------------
  /** กี่ส่วนของก้อนนี้ที่ทับพื้นที่โต๊ะ / ม้านั่ง (0-1) */
  function cover(x, y, ex, ey) {
    const main = data.items.filter((i) => data.kinds[i[1]] && data.kinds[i[1]].group === "main"), G = 7; let n = 0;
    for (let a = 0; a < G; a++) for (let b = 0; b < G; b++) { const px = x + ex * (2 * a / (G - 1) - 1), py = y + ey * (2 * b / (G - 1) - 1); if (main.some((f) => Math.abs(px - f[2]) <= (f[5] || 60) + 70 && Math.abs(py - f[3]) <= (f[6] || 60) + 70)) n++; }
    return n / (G * G);
  }
  function addBlock(key, label, n) {
    const id = `block:${label}`; let k = data.kinds.findIndex((x) => x.id === id);
    if (k < 0) k = data.kinds.push({ id, label, group: "block", on: true }) - 1;
    data.kinds[k].on = true;
    const has = data.items.find((i) => i[0] === key);
    if (has) data.kinds[has[1]].on = true;   // เคยเจอแต่ชนิดนั้นปิดไว้
    else { if (data.items.length >= MAX_KEYS) return false; data.items.push([key, k, ...n.slice(0, 5).map(Math.round), 0]); }
    return true;
  }
  /** v1.19.0 ตัวที่พิสูจน์แล้วว่าขวาง: เก็บเข้าชุดโต๊ะ แล้วหาแบบเดียวกันที่โต๊ะตัวอื่น · คืนจำนวนที่เก็บได้ */
  function keepFound(player, list) {
    const kin = new Map(); let n = 0;
    for (const c of list) if (addBlock(c.key, c.label, c.n)) { n++; const cov = cover(c.n[0], c.n[1], c.n[3], c.n[4]); if (cov >= 0.3) kin.set(c.label, { cov: cov * 0.8, a: Math.max(c.n[3], c.n[4]), b: Math.min(c.n[3], c.n[4]) }); }
    saveAll(); sync(); n = list.filter((c) => gone.has(c.key)).length;
    log("props", player, null, { hallBlock: list.map((c) => c.label).join(",").slice(0, 200) });
    if (kin.size) {
      const z = zone(), xs = z.pts.map((q) => q.x), ys = z.pts.map((q) => q.y), tok = `t${++seq}`;
      scans.set(player.id, { tok, at: clock(), rows: new Map(), kin });
      send(player, "pkprops:tscan", { tok, kin: [...kin.keys()], x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), z0: z.minZ - Z_DOWN, z1: z.maxZ + Z_UP });
    }
    refresh(); return n;
  }
  /** แบบเดียวกัน = ชื่อเดียวกัน ขนาดใกล้กัน และทับโต๊ะพอๆ กัน */
  function kinDone(player, s) {
    let n = 0; const like = (x, y) => Math.abs(x - y) <= Math.max(50, y * 0.3);
    for (const r of s.rows.values()) {
      const k = s.kin.get(r.label); if (!k || gone.has(r.key) || !like(Math.max(r.n[3], r.n[4]), k.a) || !like(Math.min(r.n[3], r.n[4]), k.b)) continue;
      if (cover(r.n[0], r.n[1], r.n[3], r.n[4]) >= k.cov && addBlock(r.key, r.label, r.n)) n++;
    }
    if (n) { saveAll(); sync(); log("props", player, null, { hallBlockKin: n }); }
    const t = n ? `เก็บตัวขวางแบบเดียวกันที่โต๊ะอื่นเพิ่ม ${n} ชิ้น ลองเดินดูทุกโต๊ะ` : "ไม่เจอตัวขวางแบบเดียวกันที่อื่น ถ้าโต๊ะอื่นยังติด ไปยืนที่โต๊ะนั้นแล้วพิมพ์ /hallblock";
    toast(player, t); o.say(player, t); refresh();
  }
  /** รุ่น 1.18.0 เก็บเขตเอฟเฟกต์ไว้ลองดู: เอาออกจากชุด แล้วส่งให้พิสูจน์ใหม่ */
  function takeVfx() {
    const vfx = (i) => { const k = data.kinds[i[1]]; return !!k && k.group === "block" && /vfx/i.test(k.label); }, list = data.items.filter(vfx);
    if (!list.length) return [];
    const out = list.map((i) => ({ key: i[0], label: data.kinds[i[1]].label, n: [...i.slice(2, 7), 0], cov: 0 }));
    data.items = data.items.filter((i) => !vfx(i)); saveAll(); sync();
    return out.filter((c) => !otherHidden(c.key));
  }
  const probe = require("./probe.js")({
    RES, clock, posOf: o.posOf, onlineById: o.onlineById, standUp: o.standUp, say: o.say, send, api, KEY_RX, isOut, inHall, cover, takeVfx, keep: keepFound, keepFree: o.keepFree,
    inZone: (x, y, z) => inZone(x, y, z, Z_DOWN, Z_UP), floorZ: () => zone().minZ, taken: (k) => gone.has(k) || otherHidden(k),
    hold: (l) => { if (l.length) data.hold = l; else delete data.hold; saveAll(); },
  });
  /** บรรทัดของ /hallcheck */
  function check() {
    if (!data.items.length) return "โต๊ะ: ยังไม่ได้ค้นหา";
    const l = picked(), hid = api() ? l.filter((i) => call("isHidden", i[0]) === true).length : 0; seatOff("");
    return `โต๊ะ: ${isOut() ? "เก็บอยู่" : "อยู่ในห้อง"} · เลือกไว้ ${l.length} จาก ${data.items.length} ชิ้น · ซ่อนอยู่ ${hid} ชิ้น · จุดนั่งที่ปิด ${seatOffs.size} ที่`;
  }
  return { actions, state, why, sync, start, check, scanned, probe, bare: () => bare, seatOff, isOut, holds: (k) => gone.has(k), holdsF: (k) => noF.has(k), seatsChanged: () => { seatDirty = true; }, leave: (id) => { scans.delete(id); probe.leave(id); } };
};
