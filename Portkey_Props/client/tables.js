// =====================================================================
// Portkey_Props (ฝั่งผู้เล่น) — 🪑 ค้นหาโต๊ะในห้องโถงใหญ่ (v1.15.0 เฉพาะแอดมินที่กดค้นหา)
// อ่านของในฉากของเกมในขอบเขตห้อง แล้วส่งเฉพาะ โต๊ะ / ม้านั่ง / ของบนโต๊ะ ให้เซิร์ฟ · การซ่อนเซิร์ฟเป็นคนทำ
// เกมให้ดูได้ครั้งละ 500 ชิ้น: ช่องไหนเต็มก็แบ่ง 4 ช่องย่อย ทำทีละช่องไม่ให้เกมกระตุก
// =====================================================================
(() => {
 try {
  const RES = "Portkey_Props", LIMIT = 500, STEP_MS = 40, MAX_STEPS = 700, MIN_HALF = 60, CHUNK = 120;
  const FURN = /table|bench|chair|stool/i, STAFF = /faculty|headmaster|professor|throne|sorting/i, CANDLE = /candle|candel|lamp|lantern/i;
  // ชิ้นส่วนของห้อง ไม่ใช่ของบนโต๊ะ
  const ROOM = /wall|floor|ceil|column|pillar|window|door|(?:^|_)arch|stair|step|light|fog|decal|volume|trigger|collision|blocking|probe|sound|audio|spawn|camera|navm|banner|rug|carpet|sky|roof|beam|vault|sconce|hourglass|fireplace|brazier/i;
  // v1.17.0 สิ่งกีดขวางที่มองไม่เห็น: เก็บเฉพาะก้อนที่ทับอยู่บนพื้นที่ของโต๊ะ / ม้านั่ง
  const HARMLESS = /trigger|sound|audio|light|fog|decal|probe|spawn|camera|navm|sky|reverb|reflect|postprocess|floor|wall|window|door/i, PAD = 70, COVER = 0.7, GRID = 7;
  const parse = (p) => { if (typeof p !== "string") return p; try { return JSON.parse(p); } catch { return null; } };
  const fileOf = (s) => { s = String(s || ""); return s.slice(s.lastIndexOf("/") + 1).split(".")[0]; };
  const label = (i) => fileOf(i.mesh) || fileOf(i.class).replace(/_C$/, "");
  let job = 0;

  /** ของในห้อง → [key, ชื่อ, หมวด, x, y, z, ครึ่งกว้าง x, ครึ่งกว้าง y, มีปุ่ม F] */
  function sort(all, fKeys) {
    const rows = [], furn = [], whole = new Set();
    for (const i of all) {
      const b = i.bounds && i.bounds.center && i.bounds.extent ? i.bounds : null, c = b ? b.center : i.position; if (!c || !i.key) continue;
      rows.push({ i, l: label(i), one: i.instance !== undefined && i.instance !== null, x: c.x, y: c.y, z: c.z, ex: b ? b.extent.x : 0, ey: b ? b.extent.y : 0, ez: b ? b.extent.z : 0, box: !!b });
    }
    for (const r of rows) if (!r.one && FURN.test(r.l)) whole.add(`${r.i.level}:${r.i.actor}`);
    const out = [], add = (r, g) => out.push([r.i.key, r.l, g, r.x, r.y, r.z, r.ex, r.ey, fKeys.has(r.i.key) ? 1 : 0]);
    const rest = [];
    for (const r of rows) {
      if (r.one && whole.has(`${r.i.level}:${r.i.actor}`)) continue;   // ทั้งตัวถูกเก็บอยู่แล้ว ไม่ต้องเก็บทีละชิ้นซ้ำ
      if (FURN.test(r.l)) { r.g = STAFF.test(r.l) ? "staff" : "main"; furn.push(r); add(r, r.g); } else rest.push(r);
    }
    const main = furn.filter((f) => f.g === "main"), over = (x, y) => main.some((f) => Math.abs(x - f.x) <= (f.box ? f.ex : 60) + PAD && Math.abs(y - f.y) <= (f.box ? f.ey : 60) + PAD);
    const blocks = (r) => {
      const pack = Array.isArray(r.i.instanced) && r.i.instanced.length > 0;
      if (r.one || !r.box || !r.l || HARMLESS.test(r.l) || r.ez > 300 || !(pack || !r.i.mesh || /block|collision/i.test(r.l))) return false;
      let n = 0; for (let a = 0; a < GRID; a++) for (let b = 0; b < GRID; b++) if (over(r.x + r.ex * (2 * a / (GRID - 1) - 1), r.y + r.ey * (2 * b / (GRID - 1) - 1))) n++;
      return n >= COVER * GRID * GRID;
    };
    for (const r of rest) {
      if (blocks(r)) { add(r, "block"); continue; }
      // ตัวที่รวมหลายชิ้นไว้ (อาจมีผนังอยู่ด้วย) ชิ้นใหญ่ และส่วนของห้อง: ไม่ยุ่ง
      if (!r.l || (ROOM.test(r.l) && !CANDLE.test(r.l)) || (!r.one && Array.isArray(r.i.instanced) && r.i.instanced.length) || r.ex > 500 || r.ey > 500 || r.ez > 200) continue;
      let best = null, d = Infinity;
      for (const f of furn) {
        const dx = Math.max(0, Math.abs(r.x - f.x) - f.ex), dy = Math.max(0, Math.abs(r.y - f.y) - f.ey), g = Math.hypot(dx, dy), lo = f.box ? f.z - f.ez - 30 : f.z - 30, hi = f.box ? f.z + f.ez + 80 : f.z + 180;
        if (g <= (f.box ? 40 : 200) && r.z >= lo && r.z <= hi && g < d) { d = g; best = f; }
      }
      if (best) add(r, best.g === "staff" ? "staff" : "top");
    }
    return out;
  }
  /** v1.18.0 ชิ้นที่ชื่อตรงกับตัวที่ /hallblock เพิ่งเก็บ (เซิร์ฟคัดเฉพาะที่ทับโต๊ะอีกที) */
  const same = (all, kin) => all.filter((i) => i.key && kin.has(label(i)) && (i.bounds || i.position)).map((i) => { const b = i.bounds && i.bounds.center && i.bounds.extent ? i.bounds : null, c = b ? b.center : i.position; return c && [i.key, label(i), "block", c.x, c.y, c.z, b ? b.extent.x : 0, b ? b.extent.y : 0, 0]; }).filter(Boolean);
  function scan(d) {
    const me = ++job, found = new Map(), zc = (d.z0 + d.z1) / 2, hz = (d.z1 - d.z0) / 2;
    const half = Math.max(d.x1 - d.x0, d.y1 - d.y0) / 2 + 50, todo = [[(d.x0 + d.x1) / 2, (d.y0 + d.y1) / 2, half]];
    let steps = 0, bad = "";
    const inBox = (i) => { const p = i.bounds && i.bounds.center ? i.bounds.center : i.position; return !!p && p.x >= d.x0 && p.x <= d.x1 && p.y >= d.y0 && p.y <= d.y1 && p.z >= d.z0 && p.z <= d.z1; };
    const done = () => {
      let rows = [], f = new Set();
      try { for (const p of LevelObjects.interactions({ radius: Math.min(20000, half * 1.5 + hz), center: { x: todo0[0], y: todo0[1], z: zc }, limit: 500 })) if (p.key) f.add(p.key); } catch { /* เกมรุ่นเก่า */ }
      try { rows = Array.isArray(d.kin) ? same([...found.values()], new Set(d.kin)) : sort([...found.values()], f); } catch (e) { bad = String((e && e.message) || e); }
      const push = (at) => {
        if (me !== job) return;
        const last = at + CHUNK >= rows.length;
        Events.emitServer("pkprops:tscan", { tok: d.tok, items: rows.slice(at, at + CHUNK), last, err: last ? bad : "" });
        if (!last) setTimeout(() => push(at + CHUNK), STEP_MS);
      };
      push(0);
    };
    const todo0 = todo[0];
    const step = () => {
      if (me !== job) return;
      const c = todo.shift(); if (!c || steps++ >= MAX_STEPS) return done();
      const [x, y, h] = c;
      try {
        const l = LevelObjects.near({ center: { x, y, z: zc }, radius: Math.min(20000, Math.hypot(h, h, hz)), instances: true, limit: LIMIT }) || [];
        for (const i of l) if (inBox(i)) found.set(i.key, i);
        if (l.length >= LIMIT && h > MIN_HALF) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = h / 2, nx = x + a * q, ny = y + b * q; if (nx + q >= d.x0 && nx - q <= d.x1 && ny + q >= d.y0 && ny - q <= d.y1) todo.push([nx, ny, q]); }
      } catch (e) { bad = String((e && e.message) || e); return done(); }
      setTimeout(step, STEP_MS);
    };
    step();
  }
  Events.on("pkprops:tscan", (raw) => { const d = parse(raw); if (d && d.tok) scan(d); });
  Events.on("resourceStop", (name) => { if (name === RES) job++; });
 } catch (e) { try { console.error("[Portkey_Props] tables disabled:", e && e.message ? e.message : e); } catch { /* ไม่เป็นไร */ } }
})();
