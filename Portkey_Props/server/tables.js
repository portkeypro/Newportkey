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
  // ---------------- v1.18.0 /hallblock ----------------
  const ROOM = /floor|wall|stair|column|pillar|ceil|door|window/i, HARM = /trigger|vfx|sound|audio|light|fog|decal|probe|camera|reverb|postprocess/i;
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
  /** เก็บสิ่งที่ขวางตรงหน้าเพิ่มเข้าชุดโต๊ะ แล้วหาชิ้นชื่อเดียวกันทั้งห้อง · คืนข้อความให้แอดมิน */
  function block(player, d) {
    const hits = (d && Array.isArray(d.hits) ? d.hits : []).filter((h) => h && typeof h === "object").slice(0, 24);
    if (!isOut()) return ["เก็บโต๊ะก่อน แล้วเดินชนจุดที่ผ่านไม่ได้ พิมพ์ /hallblock"];
    if (!inHall(player)) return ["ไปยืนในห้องโถงใหญ่ก่อน"];
    const said = [], around = [], kin = new Set(), vfx = []; let added = 0;
    for (const h of hits) {
      const key = String(h.key || ""), label = String(h.label || "").replace(/[^\w\-]/g, "").slice(0, 80) || "?", n = [h.x, h.y, h.z, h.ex, h.ey, h.ez].map((v) => Number(v) || 0);
      const line = (t) => { if (h.near) around.push(label); else said.push(`${label} (${String(h.type || "?").replace(/[^\w]/g, "").slice(0, 20)} ${Math.round(n[3] / 50)}×${Math.round(n[4] / 50)} ม.) · ${t}`); };
      const over = () => cover(n[0], n[1], n[3], n[4]) >= 0.7, hide = (t) => { if (!addBlock(key, label, n)) return line("รายการเต็ม"); sync(); if (!gone.has(key)) return line("เกมไม่ยอมซ่อน"); added++; h.near = false; line(t); log("props", player, null, { hallBlock: key }); };
      if (!key) line(h.ent ? "เป็นของที่เซิร์ฟวางไว้ ไม่ใช่โต๊ะ" : "เกมไม่ให้ซ่อนของชิ้นนี้");
      else if (!KEY_RX.test(key)) line("อ่านรหัสไม่ได้");
      else if (gone.has(key) || h.hidden) line("ซ่อนอยู่แล้วแต่ยังขวาง");
      else if (HARM.test(label)) { if (h.inside || h.near || !/vfx/i.test(label)) line(h.inside ? "เขตเอฟเฟกต์ที่คลุมตัวคุณอยู่ ไม่ใช่ตัวขวาง" : "เขตของเกม ไม่ซ่อนให้"); else vfx.push([key, line, hide]); }
      else if (ROOM.test(label) || n[5] > 300 || !inZone(n[0], n[1], n[2], Z_DOWN, Z_UP) || ((h.near || h.type === "pack" || n[3] > 1000 || n[4] > 1000) && !over())) line("เป็นส่วนของห้อง ไม่ซ่อนให้");
      else { hide("เก็บให้แล้ว ลองเดินผ่านดู"); if (gone.has(key)) kin.add(label); }
    }
    // ไม่เจอตัวอื่นเลย: เขตเอฟเฟกต์ที่อยู่ตรงหน้า (ไม่ได้คลุมตัว) อาจเป็นตัวขวาง ลองเก็บ คืนพร้อมโต๊ะ
    for (const [, line, hide] of vfx) if (added) line("เขตเอฟเฟกต์ ไม่น่าใช่ตัวขวาง"); else hide("เขตเอฟเฟกต์ เก็บให้ลองดู");
    if (kin.size) {
      const z = zone(), xs = z.pts.map((q) => q.x), ys = z.pts.map((q) => q.y), tok = `t${++seq}`;
      scans.set(player.id, { tok, at: clock(), rows: new Map(), kin });
      send(player, "pkprops:tscan", { tok, kin: [...kin], x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), z0: z.minZ - Z_DOWN, z1: z.maxZ + Z_UP });
      said.push("กำลังหาชิ้นแบบเดียวกันรอบโต๊ะตัวอื่น");
    }
    if (added) saveAll();
    if (!said.length) said.push("ไม่เจอของขวางตรงหน้า หันหน้าเข้าหาจุดที่ผ่านไม่ได้แล้วลองใหม่");
    const out = said.slice(0, 10), hid = Math.max(0, Math.round(Number(d && d.hid) || 0));
    if (around.length || hid) out.push(`แถวนี้มี: ${[...new Set(around)].slice(0, 8).join(", ") || "-"} · ซ่อนแล้ว ${hid} ชิ้น`);
    if (d && d.err) out.push(`เกมแจ้งว่า: ${String(d.err).replace(/[^\w .:\-]/g, "").slice(0, 120)}`);
    refresh(); return out;
  }
  /** ชิ้นชื่อเดียวกันที่เครื่องแอดมินหาเจอทั้งห้อง: เก็บเฉพาะที่ทับโต๊ะ */
  function kinDone(player, s) {
    let n = 0;
    for (const r of s.rows.values()) if (s.kin.has(r.label) && !gone.has(r.key) && cover(r.n[0], r.n[1], r.n[3], r.n[4]) >= 0.7 && addBlock(r.key, r.label, r.n)) n++;
    if (n) { saveAll(); sync(); log("props", player, null, { hallBlockKin: n }); }
    toast(player, n ? `เก็บสิ่งกีดขวางแบบเดียวกันเพิ่ม ${n} ชิ้น` : "ไม่มีสิ่งกีดขวางแบบเดียวกันที่อื่น"); refresh();
  }
  /** บรรทัดของ /hallcheck */
  function check() {
    if (!data.items.length) return "โต๊ะ: ยังไม่ได้ค้นหา";
    const l = picked(), hid = api() ? l.filter((i) => call("isHidden", i[0]) === true).length : 0; seatOff("");
    return `โต๊ะ: ${isOut() ? "เก็บอยู่" : "อยู่ในห้อง"} · เลือกไว้ ${l.length} จาก ${data.items.length} ชิ้น · ซ่อนอยู่ ${hid} ชิ้น · จุดนั่งที่ปิด ${seatOffs.size} ที่`;
  }
  return { actions, state, why, sync, start, check, scanned, block, bare: () => bare, seatOff, isOut, holds: (k) => gone.has(k), holdsF: (k) => noF.has(k), seatsChanged: () => { seatDirty = true; }, leave: (id) => { scans.delete(id); } };
};
