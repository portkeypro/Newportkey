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

module.exports = { simplify, trimStart, MUST, WALK, DROP, dist3, measure, planLines, smooth, along, nearestS, wrap, turnTo, quat, toMesh };
