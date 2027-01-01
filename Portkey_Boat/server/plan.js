// =====================================================================
// Portkey_Boat: คำนวณล้วน ๆ (ไม่แตะเกม) — แผนบทพูดตามระยะทาง · เส้นทางเรือแบบโค้ง · มุมหมุน
// =====================================================================
const MUST = new Set(["follow", "prefect", "friends", "ask", "ready", "boat"]);
const DROP = ["train", "ghosts", "castle", "lake"];          // ทางสั้น = ตัดตามลำดับนี้ก่อน
const WALK = ["follow", "prefect", "train", "friends", "ask", "ghosts", "castle", "lake", "ready"];
const GAP_MIN = 6, TALK_SEC = 25, ANSWER_SEC = 20;            // วิ: ช่วงห่างน้อยสุด · เวลาให้คุยกันหลังข้อ 4 · เวลาเลือกบ้าน + คำตอบ

const dist3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
/** ระยะสะสมของเส้นทาง: cum[i] = ระยะถึงจุด i */
function measure(pts) { const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist3(pts[i - 1], pts[i])); return cum; }

/**
 * วางประโยคตามระยะทาง · lines = [{ id, sec, pin }] (pin = ระยะ ซม. ที่แอดมินกำหนด หรือ null) · total = ความยาวทาง ซม. · speed = ซม./วิ
 * คืน { list: [{ id, s }], gap: ช่วงเงียบยาวสุดระหว่างประโยค (วิ), dropped: [], more: ควรอัดเพิ่มกี่ประโยค }
 */
function planLines(lines, total, speed) {
  const secs = total / speed, by = new Map(lines.map((l) => [l.id, l]));
  let ids = WALK.filter((id) => by.has(id)); const dropped = [];
  const extra = (id) => (id === "friends" ? TALK_SEC - GAP_MIN : id === "ask" ? ANSWER_SEC - GAP_MIN : 0);
  const need = (withExtra) => ids.reduce((n, id) => n + by.get(id).sec + GAP_MIN + (withExtra ? extra(id) : 0), 0);
  for (const id of DROP) { if (need(true) <= secs) break; if (ids.includes(id) && by.get(id).pin == null) { ids = ids.filter((x) => x !== id); dropped.push(id); } }
  const wide = need(true) <= secs, pad = (id) => (wide ? extra(id) : 0);
  const free = Math.max(0, secs - ids.reduce((n, id) => n + by.get(id).sec + pad(id), 0)), gap = ids.length ? free / ids.length : 0;
  let t = 0; const list = [];
  for (const id of ids) { list.push({ id, s: Math.min(total, t * speed) }); t += by.get(id).sec + pad(id) + gap; }
  // "เตรียมตัวให้ดี" อยู่ท้ายทางเสมอ: พูดจบก่อนถึงท่าเรือราว 5 วิ
  const r = list.find((x) => x.id === "ready"); if (r) r.s = Math.max(0, total - (by.get("ready").sec + 5) * speed);
  for (const x of list) { const pin = by.get(x.id).pin; if (pin != null) x.s = Math.min(total, Math.max(0, pin)); }
  list.sort((a, b) => a.s - b.s || WALK.indexOf(a.id) - WALK.indexOf(b.id));
  let worst = 0;
  for (let i = 0; i < list.length; i++) { const to = i + 1 < list.length ? list[i + 1].s : total; worst = Math.max(worst, (to - list[i].s) / speed - by.get(list[i].id).sec - pad(list[i].id)); }
  return { list, gap: Math.round(worst), dropped, more: worst > 30 ? Math.max(1, Math.ceil((free - ids.length * 20) / 25)) : 0 };
}

/** เส้นโค้งผ่านทุกจุด (Catmull-Rom) แล้วซอยเป็นจุดถี่ ๆ พร้อมระยะสะสม · ใช้ความสูงเดียวตลอดทาง */
function smooth(points, z) {
  const P = points.map((p) => ({ x: p.x, y: p.y })), out = [];
  if (P.length < 2) return { pts: P.map((p) => ({ ...p, z })), cum: [0], total: 0 };
  const at = (i) => P[Math.max(0, Math.min(P.length - 1, i))];
  for (let i = 0; i < P.length - 1; i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), n = Math.max(2, Math.ceil(Math.hypot(c.x - b.x, c.y - b.y) / 100));
    // centripetal: จุดห่างไม่เท่ากันก็ไม่วนเป็นห่วง
    const k = (p, q) => Math.max(1, Math.sqrt(Math.hypot(q.x - p.x, q.y - p.y))), t1 = k(a, b), t2 = t1 + k(b, c), t3 = t2 + k(c, d);
    for (let j = 0; j < n; j++) {
      const t = t1 + ((t2 - t1) * j) / n, v = {};
      for (const ax of ["x", "y"]) {
        const A1 = ((t1 - t) * a[ax] + t * b[ax]) / t1, A2 = ((t2 - t) * b[ax] + (t - t1) * c[ax]) / (t2 - t1), A3 = ((t3 - t) * c[ax] + (t - t2) * d[ax]) / (t3 - t2);
        const B1 = ((t2 - t) * A1 + t * A2) / t2, B2 = ((t3 - t) * A2 + (t - t1) * A3) / (t3 - t1);
        v[ax] = ((t2 - t) * B1 + (t - t1) * B2) / (t2 - t1);
      }
      out.push({ ...v, z });
    }
  }
  out.push({ ...P[P.length - 1], z });
  const cum = measure(out); return { pts: out, cum, total: cum[cum.length - 1] };
}
/** ตำแหน่งและทิศ (องศา) ที่ระยะ s */
function along(path, s) {
  const { pts, cum, total } = path; if (pts.length < 2) return { ...(pts[0] || { x: 0, y: 0, z: 0 }), yaw: 0 };
  const v = Math.max(0, Math.min(total, s)); let lo = 0, hi = cum.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= v) lo = m; else hi = m; }
  const a = pts[lo], b = pts[hi], f = (v - cum[lo]) / Math.max(1e-6, cum[hi] - cum[lo]);
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f, yaw: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI };
}
/** ระยะบนเส้นทางที่ใกล้จุด p ที่สุด (แนวราบ) */
function nearestS(path, p) { let best = 0, bd = Infinity; path.pts.forEach((q, i) => { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; best = path.cum[i]; } }); return { s: best, d: bd }; }
const wrap = (a) => ((((a + 180) % 360) + 360) % 360) - 180;
/** หมุนเข้าหาทิศเป้าหมายไม่เกิน max องศา */
const turnTo = (from, to, max) => { const d = wrap(to - from); return wrap(from + Math.max(-max, Math.min(max, d))); };
/** มุมแบบเกม (pitch, yaw, roll องศา) เป็น Quaternion { w, x, y, z } */
function quat(yaw, pitch = 0, roll = 0) {
  const R = Math.PI / 360, sp = Math.sin(pitch * R), cp = Math.cos(pitch * R), sy = Math.sin(yaw * R), cy = Math.cos(yaw * R), sr = Math.sin(roll * R), cr = Math.cos(roll * R);
  return { w: cr * cp * cy + sr * sp * sy, x: cr * sp * sy - sr * cp * cy, y: -cr * sp * cy - sr * cp * sy, z: cr * cp * sy - sr * sp * cy };
}
/** จุดในกรอบหัวเรือ (x = ไปทางหัวเรือ, y = ขวา) เป็นกรอบของโมเดลที่หัวหันไป fwd องศา */
function toMesh(v, fwd) { const r = (-fwd * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r); return { x: v.x * c - v.y * s, y: v.x * s + v.y * c, z: v.z }; }

/** ระยะจากจุด p ถึงส่วนของเส้น a-b (flat = ไม่สนความสูง) */
function offLine(p, a, b, flat) {
  const z = flat ? 0 : 1, d = { x: b.x - a.x, y: b.y - a.y, z: (b.z - a.z) * z }, v = { x: p.x - a.x, y: p.y - a.y, z: (p.z - a.z) * z }, L = d.x * d.x + d.y * d.y + d.z * d.z;
  const f = L ? Math.max(0, Math.min(1, (v.x * d.x + v.y * d.y + v.z * d.z) / L)) : 0; return Math.hypot(v.x - d.x * f, v.y - d.y * f, v.z - d.z * f);
}
/** รอยเดินที่บันทึกไว้ → เหลือเฉพาะจุดที่จำเป็น (โค้ง บันได) ไม่เกิน max จุด · tol = ยอมให้ห่างจากรอยจริงกี่ ซม. */
function simplify(pts, tol, max, flat) {
  if (pts.length < 3) return pts.slice();
  for (let t = tol; ; t *= 1.3) {
    const keep = new Uint8Array(pts.length), todo = [[0, pts.length - 1]]; keep[0] = keep[pts.length - 1] = 1;
    while (todo.length) { const [a, b] = todo.pop(); let w = t, at = -1; for (let i = a + 1; i < b; i++) { const d = offLine(pts[i], pts[a], pts[b], flat); if (d > w) { w = d; at = i; } } if (at > 0) { keep[at] = 1; todo.push([a, at], [at, b]); } }
    const out = pts.filter((_, i) => keep[i]); if (out.length <= max) return out;
  }
}

/** ตัดรอยช่วงต้นที่ยืนอยู่ข้าง ๆ หรือข้างหลังจุดเริ่ม: นับจากครั้งที่เข้าใกล้จุดเริ่มที่สุด แล้วออกห่างเกิน r ซม. · pts[0] = จุดเริ่ม */
function trimStart(pts, r) {
  const o = pts[0], d = pts.map((p) => Math.hypot(p.x - o.x, p.y - o.y)); let near = 1;
  for (let i = 1; i < pts.length && d[i] < 7000; i++) if (d[i] <= d[near]) near = i;
  let k = near; while (k < pts.length - 1 && d[k] < r) k++;
  return [o, ...pts.slice(k)];
}

// ---------------------------------------------------------------------
// รอยเดินที่มีเวลา: [{ x, y, z, yaw, t }] · t = วินาที
// ---------------------------------------------------------------------
const mix = (a, b, f) => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f, yaw: wrap(a.yaw + wrap(b.yaw - a.yaw) * f) });
const head = (a, b) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
/** รอยดิบ (ทุก 0.1 วิ) → ตัดช่วงยืนเฉยหัวท้าย เหลือเฉพาะจุดที่จังหวะ ทิศ หรือทางเปลี่ยน · เริ่มนับเวลาใหม่จาก 0 */
function packSteps(raw, stand) {
  const d = raw.map((p) => Math.hypot(p.x - stand.x, p.y - stand.y)); let a = 0, z = raw.length - 1;
  for (let i = 1; i < raw.length && d[i] < 1500; i++) if (d[i] <= d[a]) a = i;                  // ครั้งที่เข้าใกล้พี่ที่สุด
  while (a < z && (d[a] < 150 || dist3(raw[a], raw[a + 1]) < 1)) a++;                            // ยืนเฉยก่อนออกเดิน
  const e = raw[z]; while (z > a + 1 && dist3(raw[z - 1], e) < 15 && Math.abs(wrap(raw[z - 1].yaw - e.yaw)) < 10) z--;   // ยืนเปิดเมนูตอนจบ
  const pts = raw.slice(a, z + 1); if (pts.length < 2) return [];
  const keep = new Uint8Array(pts.length), todo = [[0, pts.length - 1]]; keep[0] = keep[pts.length - 1] = 1;
  while (todo.length) {
    const [i, j] = todo.pop(); let w = 1, at = -1;
    for (let k = i + 1; k < j; k++) { const q = mix(pts[i], pts[j], (pts[k].t - pts[i].t) / Math.max(1e-6, pts[j].t - pts[i].t)), er = Math.max(dist3(q, pts[k]) / 10, Math.abs(wrap(q.yaw - pts[k].yaw)) / 8); if (er > w) { w = er; at = k; } }
    if (at > 0) { keep[at] = 1; todo.push([i, at], [at, j]); }
  }
  const t0 = pts[0].t; return pts.filter((_, i) => keep[i]).map((p) => ({ ...p, t: Math.round((p.t - t0) * 100) / 100 }));
}
/** ทางที่ไม่มีเวลา (รุ่นเก่า) → ใส่ความเร็วคงที่ หันตามทาง */
function steady(pts, speed) {
  const cum = measure(pts), path = { pts, cum, total: cum[cum.length - 1] }, out = []; let yaw = Number(pts[0].yaw) || 0;
  for (let s = 0; ; s += 50) { const v = Math.min(path.total, s), a = along(path, v), b = along(path, Math.min(path.total, v + 60)); if (path.total - v > 5) yaw = turnTo(yaw, head(a, b), 80); out.push({ x: a.x, y: a.y, z: a.z, yaw, t: v / speed }); if (v >= path.total) break; }
  const r = packSteps(out, { x: 1e9, y: 1e9 }); return r.length > 1 ? r : out;
}
/** ต่อจากจุดยืนรอเข้ารอยที่บันทึก พร้อมเวลารวม ระยะรวม จำนวนครั้งที่หยุด และความเร็วสูงสุด */
function timed(stand, walk) {
  const a = { x: stand.x, y: stand.y, z: stand.z, yaw: Number(stand.yaw) || 0, t: 0 }, f = walk[0], gap = dist3(a, f), lead = Math.max(0.5, gap / 120), pts = [a];
  if (gap > 150) pts.push({ ...mix(a, f, 0.8 / lead), yaw: head(a, f), t: 0.8 });
  for (const p of walk) pts.push({ x: p.x, y: p.y, z: p.z, yaw: Number(p.yaw) || 0, t: p.t + lead });
  const cum = measure(pts), T = pts[pts.length - 1].t, path = { pts, cum, T, dist: cum[cum.length - 1], stops: 0, fast: 0 };
  let still = 0; for (let t = lead; t <= T; t += 0.25) { const v = speedAt(path, t); path.fast = Math.max(path.fast, v); if (v < 12) { still += 0.25; if (still === 1.5) path.stops++; } else still = 0; }
  return path;
}
function spanAt(pts, t) { let lo = 0, hi = pts.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m].t <= t) lo = m; else hi = m; } return [lo, hi, Math.max(0, Math.min(1, (t - pts[lo].t) / Math.max(1e-6, pts[hi].t - pts[lo].t)))]; }
function atTime(path, t) { const [i, j, f] = spanAt(path.pts, t); return mix(path.pts[i], path.pts[j], f); }
function distAt(path, t) { const [i, j, f] = spanAt(path.pts, t); return path.cum[i] + (path.cum[j] - path.cum[i]) * f; }
/** ความเร็ว (ซม./วิ) เฉลี่ยรอบเวลานั้น */
function speedAt(path, t) { const a = Math.max(0, t - 0.2), b = Math.min(path.T, t + 0.3); return (distAt(path, b) - distAt(path, a)) / Math.max(0.05, b - a); }
function timeAtDist(path, d) { const i = path.cum.findIndex((c) => c >= d); if (i < 0) return path.T; if (!i) return 0; const a = path.cum[i - 1]; return path.pts[i - 1].t + ((d - a) / Math.max(1e-6, path.cum[i] - a)) * (path.pts[i].t - path.pts[i - 1].t); }
/** เวลาบนรอยที่ใกล้ตำแหน่งนี้ที่สุด มองไปข้างหน้าไม่เกิน 30 วิ */
function timeNear(path, p, from) { let best = from, bd = Infinity; for (let t = from; t <= Math.min(path.T, from + 30); t += 0.5) { const d = dist3(atTime(path, t), p); if (d < bd) { bd = d; best = t; } } return best; }

module.exports = { packSteps, steady, timed, atTime, distAt, speedAt, timeAtDist, timeNear, simplify, trimStart, MUST, WALK, DROP, dist3, measure, planLines, smooth, along, nearestS, wrap, turnTo, quat, toMesh };
