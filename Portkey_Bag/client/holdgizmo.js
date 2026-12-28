// =====================================================================
// Portkey_Bag v2.16.0 (ฝั่งแอดมิน): ปรับของในมือด้วยแกนลาก
// - ลูกศร 3 แกน = เลื่อน · วงแหวน 3 วง = หมุน · จุดขาว = ขนาด · Shift ค้าง = ละเอียด
// - คลิกขวาลาก = หมุนกล้องรอบมือ · ล้อเมาส์ = ซูม
// - v2.15.1 เช็กตลอดว่ากล้องนี้ขึ้นจอจริง โดนกล้องอื่นแย่ง = ดึงกลับ · ยังไม่ขึ้นจอ = ไม่รับคลิกหาทิศ (คำนวณจากกล้องผิดตัว)
// - เกมบอกแค่ว่ามืออยู่ตรงไหน ไม่บอกว่าหันทางไหน: ครั้งแรกของแต่ละมือให้คลิกลูกบอล 4 ครั้ง (v2.16.0)
//   แล้วจำทิศเทียบกับกระดูกมือ เปลี่ยนท่าก็ยังใช้ได้ (อ่านกระดูกไม่ได้ = จำแยกตามท่า)
// - เปิดจากแผงไล่ดูของในมือ เมนู ADMIN ยังเปิดอยู่แต่ซ่อน · เซิร์ฟตรวจสิทธิ์ทุกครั้ง
// =====================================================================
(() => {
  const RES = "Portkey_Bag";
  const UI = `fw://resources/${RES}/ui/holdgizmo.html`;
  const FOV = 70, SEG = 28, RAD = Math.PI / 180, POS_MAX = 50;
  const SOCKET = { r: "SKT_RightHandSocket", l: "SKT_LeftHandSocket" };
  const parse = (p) => { if (typeof p !== "string") return p || {}; try { return JSON.parse(p) || {}; } catch { return {}; } };
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const wrap = (d) => { d = ((d % 360) + 360) % 360; return d > 180 ? d - 360 : d; };
  const round = (v, n) => Math.round(v * n) / n || 0;
  const quiet = (fn) => { try { return fn(); } catch { return undefined; } };
  const warn = (what, e) => console.warn(`[${RES}] ${what}`, e && e.message ? e.message : e);
  const RED = { r: 1, g: 0.2, b: 0.2, a: 1 }, GREEN = { r: 0.25, g: 1, b: 0.3, a: 1 }, BLUE = { r: 0.3, g: 0.5, b: 1, a: 1 }, HOT = { r: 1, g: 0.92, b: 0.15, a: 1 }, WHITE = { r: 1, g: 1, b: 1, a: 1 };
  const AX = { f: RED, r: GREEN, u: BLUE };
  const RINGS = { yaw: ["f", "r", BLUE], pitch: ["f", "u", GREEN], roll: ["u", "r", RED] };   // วง: หมุนจากแกนแรกไปแกนที่สอง

  // ---- เวกเตอร์และการหมุน (x หน้า · y ขวา · z ขึ้น แบบเดียวกับเกม) ----
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const size = (a) => Math.hypot(a[0], a[1], a[2]);
  const unit = (a) => { const l = size(a) || 1; return a.map((v) => v / l); };
  const vec = (p) => (p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z) ? [p.x, p.y, p.z] : null);
  const xyz = (a) => ({ x: a[0], y: a[1], z: a[2] });
  /** m = 3 แกนของกรอบลูก เขียนในกรอบแม่ · out = ลูก→แม่ · into = แม่→ลูก */
  const out = (m, v) => [0, 1, 2].map((i) => m[0][i] * v[0] + m[1][i] * v[1] + m[2][i] * v[2]);
  const into = (m, v) => m.map((a) => dot(a, v));
  /** หมุน v รอบแกน a (ยาว 1) ไป t เรเดียน */
  const about = (a, t, v) => { const c = Math.cos(t), k = dot(a, v) * (1 - c), x = cross(a, v); return v.map((n, i) => n * c + x[i] * Math.sin(t) + a[i] * k); };
  /** มุมที่ต่างกันของ 2 กรอบ (องศา) */
  const apart = (m, n) => Math.acos(clamp((dot(m[0], n[0]) + dot(m[1], n[1]) + dot(m[2], n[2]) - 1) / 2, -1, 1)) / RAD;
  const yawFrame = (deg) => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return [[c, s, 0], [-s, c, 0], [0, 0, 1]]; };
  /** ค่าก้ม/หัน/ตะแคงของเกม → 3 แกน และกลับ */
  function axesOf({ pitch, yaw, roll }) {
    const p = pitch * RAD, y = yaw * RAD, r = roll * RAD, cp = Math.cos(p), sp = Math.sin(p), cy = Math.cos(y), sy = Math.sin(y), cr = Math.cos(r), sr = Math.sin(r);
    return [[cp * cy, cp * sy, sp], [sr * sp * cy - cr * sy, sr * sp * sy + cr * cy, -sr * cp], [-(cr * sp * cy + sr * sy), cy * sr - cr * sp * sy, cr * cp]];
  }
  function anglesOf([x, y, z]) {
    const yaw = Math.atan2(x[1], x[0]), side = [-Math.sin(yaw), Math.cos(yaw), 0];
    return { pitch: Math.atan2(x[2], Math.hypot(x[0], x[1])) / RAD, yaw: yaw / RAD, roll: Math.atan2(dot(z, side), dot(y, side)) / RAD };
  }
  /** เกมนับก้ม/หัน/ตะแคงของของที่ติดบนตัวแบบไหน (เจอตอนทำหมวกคัดสรรว่าไม่ตรงกับสูตรปกติ): วัดจากคลิกที่ 4 */
  const signed = (p, y, r) => { const f = (h) => ({ pitch: h.pitch * p, yaw: h.yaw * y, roll: h.roll * r }); return { to: (h) => axesOf(f(h)), from: (m) => f(anglesOf(m)) }; };
  const flip = (m) => [0, 1, 2].map((i) => m.map((a) => a[i]));
  const ROTS = { a: signed(-1, -1, -1), s: signed(1, 1, 1), p: signed(-1, 1, -1), y: signed(1, -1, 1), b: { to: (h) => flip(axesOf(h)), from: (m) => anglesOf(flip(m)) } };

  let gz = null, camSaw = "none", camPulls = 0, calSaw = null, autoSaw = "none";   // camSaw: none = ยังไม่เคยเปิด · yes / no = กล้องขึ้นจอไหม (ให้ /holdcheck)

  // =====================================================================
  // หาทิศของมือจากคลิก
  // =====================================================================
  // ลูกบอลเล็กห่างจุดถือ 45 ซม. ทีละแกน: คลิกพลาด 1 ซม. ทิศเพี้ยนแค่องศากว่าๆ (v2.15 คลิกกลางของเอง ของตัวใหญ่เล็งไม่แม่น แกนเลยกลับทิศ)
  const BALL = "/Game/Gameplay/Nurturing/Creatures/Meshes/Toys/SM_Sanc_BeastToy_QuidditchQuaffle.SM_Sanc_BeastToy_QuidditchQuaffle", BALL_KEY = "pkbag_cal";
  const CAL_CM = 45, BALL_SCALE = 0.35, CAL_MS = 400, STILL_MS = 400, STILL_MAX = 6000, BALLS = 4;
  const ZERO = { pitch: 0, yaw: 0, roll: 0 };
  // ยืดลูกบอลเป็นแท่งแล้วเอียง: ปลายแท่งบอกว่าเกมนับก้ม/หัน/ตะแคงแบบไหน (ทุกแบบของ ROTS ชี้คนละทาง)
  const SPINS = [{ pitch: 40, yaw: 55, roll: 0 }, { pitch: -35, yaw: 130, roll: 60 }, { pitch: 60, yaw: -35, roll: -80 }];
  const ROD = { x: 2.2, y: 0.15, z: 0.15 };
  const calPose = (n, far = CAL_CM) => (n < BALLS ? { x: n === 1 ? far : 0, y: n === 2 ? far : 0, z: n === 3 ? far : 0, ...ZERO, scale: 1 } : { x: 0, y: 0, z: 0, ...SPINS[n - BALLS], scale: 1 });
  const CAL_VIEW = [{ yaw: 215, pitch: -10 }, { yaw: 150, pitch: -40 }, { yaw: 215, pitch: -10 }, { yaw: 150, pitch: -40 }, { yaw: 215, pitch: -10 }, { yaw: 150, pitch: -45 }, { yaw: 180, pitch: -10 }];

  /** กลางของห่างจากเส้นสายตาที่คลิกเท่าไร (ซม. 2 ทิศ) */
  function missOf(hit, m, mid, rot) {
    const at = plus(hit.o, out(m, plus([hit.pose.x, hit.pose.y, hit.pose.z], out(ROTS[rot].to(hit.pose), mid), hit.pose.scale)));
    const v = plus(at, hit.a, -1);
    return [dot(v, hit.e1), dot(v, hit.e2)];
  }
  /** แก้สมการ 6 ตัว (หมุน 3 + กลางของ 3) แบบค่อยๆ เข้าใกล้ */
  function fit(hits, m, mid, rot) {
    const cost = (M, c) => { const r = []; for (const h of hits) { const k = h.pose.scale > 1 ? 1 / h.pose.scale : 1; for (const v of missOf(h, M, c, rot)) r.push(v * k); } for (const v of c) r.push(v * 0.05); return r; };
    const step = (M, c, i, d) => (i < 3 ? [M.map((v) => about(DIRS[i], d, v)), c] : [M, c.map((v, n) => (n === i - 3 ? v + d : v))]);
    const sq = (r) => r.reduce((s, v) => s + v * v, 0);
    let r = cost(m, mid), e = sq(r), lam = 0.01;
    for (let n = 0; n < 40; n++) {
      const J = []; for (let i = 0; i < 6; i++) { const h = i < 3 ? 1e-4 : 1e-3, q = cost(...step(m, mid, i, h)); J.push(q.map((v, k) => (v - r[k]) / h)); }
      const A = J.map((a, i) => J.map((b) => a.reduce((s, v, k) => s + v * b[k], 0)).concat(-a.reduce((s, v, k) => s + v * r[k], 0)));
      for (let i = 0; i < 6; i++) A[i][i] += lam * (A[i][i] + 1e-6);
      const x = gauss(A); if (!x) break;
      const turn = x.slice(0, 3), t = size(turn), M2 = t > 1e-12 ? m.map((v) => about(turn.map((c) => c / t), Math.min(t, 0.6), v)) : m, c2 = plus(mid, x.slice(3)), r2 = cost(M2, c2), e2 = sq(r2);
      if (e2 < e) { const small = e - e2 < 1e-9 * (1 + e); m = M2; mid = c2; r = r2; e = e2; lam = Math.max(1e-7, lam / 5); if (small) break; }
      else { lam *= 6; if (lam > 1e8) break; }
    }
    return { m: tidy(m), mid, e, rot };
  }
  const DIRS = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  /** จัดให้ตั้งฉากกัน · มือกลับด้าน (จุดถือที่เกมสะท้อนมา) ก็กลับด้านไว้ตามเดิม */
  const tidy = ([x, y, z0]) => { x = unit(x); const z = unit(cross(x, y)); return [x, cross(z, x), dot(z, z0) < 0 ? z.map((v) => -v) : z]; };
  function gauss(A) {
    const n = A.length;
    for (let i = 0; i < n; i++) {
      let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k;
      if (Math.abs(A[p][i]) < 1e-14) return null;
      [A[i], A[p]] = [A[p], A[i]];
      for (let k = i + 1; k < n; k++) { const f = A[k][i] / A[i][i]; for (let j = i; j <= n; j++) A[k][j] -= f * A[i][j]; }
    }
    const x = Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) { let s = A[i][n]; for (let j = i + 1; j < n; j++) s -= A[i][j] * x[j]; x[i] = s / A[i][i]; }
    return x;
  }
  /** จาก 4 คลิกที่ลูกบอล → { m, mid, e } · null = คลิกไม่เข้าเค้า */
  function solveBalls(hits) {
    const dirs = DIRS.flatMap((v) => [v, v.map((n) => -n)]), found = [];
    for (const x of dirs) for (const y of dirs) {
      if (dot(x, y)) continue;
      for (const k of [1, -1]) { const s = fit(hits, [x, y, cross(x, y).map((v) => v * k)], [0, 0, 0], "s"); if (size(s.mid) < 15) found.push(s); }
    }
    found.sort((a, b) => a.e - b.e);
    const best = found[0]; if (!best || best.e > 25) return null;
    return found.some((s) => s.e < best.e * 1.5 + 1 && dot(s.m[0], best.m[0]) + dot(s.m[1], best.m[1]) + dot(s.m[2], best.m[2]) < 2.6) ? null : best;
  }
  /** จากคลิกที่ปลายแท่ง → แบบการหมุนของเกม · "bad" = คลิกไม่เข้าเค้า · "more" = ยังแยกไม่ออก */
  function solveRod(hits, m) {
    const all = Object.keys(ROTS).map((rot) => {
      let e = 0;
      for (const h of hits) {
        const d = out(m, ROTS[rot].to(h.pose)[0]), n = cross(d, h.d), l = size(n), w = plus(h.a, h.o, -1);
        const t = l > 0.05 ? dot(cross(w, h.d), n) / (l * l) : 0;   // จุดบนแท่งที่ใกล้เส้นสายตาสุด
        const miss = l > 0.05 ? Math.abs(dot(w, n)) / l : size(cross(w, h.d));
        e += miss * miss + Math.max(0, 15 - Math.abs(t)) ** 2 + Math.max(0, Math.abs(t) - 60) ** 2;   // คลิกปลาย ไม่ใช่กลางแท่ง
      }
      return { rot, e };
    }).sort((a, b) => a.e - b.e);
    if (all[0].e > 40 * hits.length) return "bad";
    return all[1].e < all[0].e * 2 + 60 ? "more" : all[0].rot;
  }
  /** กลางของจาก 2 คลิกคนละมุม เมื่อรู้ทิศมือแล้ว */
  function solveMid(hits, m, rot) {
    let mid = [0, 0, 0];
    // ผลลัพธ์เป็นเส้นตรงกับ mid แก้ครั้งเดียวจบ
    const base = hits.flatMap((h) => missOf(h, m, mid, rot)), J = DIRS.map((d) => hits.flatMap((h) => missOf(h, m, d, rot)).map((v, i) => v - base[i]));
    const x = gauss(J.map((a) => J.map((b) => a.reduce((s, v, k) => s + v * b[k], 0)).concat(-a.reduce((s, v, k) => s + v * base[k], 0))));
    if (!x || size(x) > 150) return null;
    mid = x; return Math.hypot(...hits.flatMap((h) => missOf(h, m, mid, rot))) > 6 * gz.hold.scale + 4 ? null : mid;
  }

  // ---- กรอบมือจากกระดูก: ทิศของจุดถือเทียบกับกรอบนี้คงที่ ไม่ว่าท่าไหน ----
  const SIDE = { r: ["r", "R", "Right"], l: ["l", "L", "Left"] };
  const boneNames = (h) => { const [a, A, W] = SIDE[h], f = (n) => { const N = n[0].toUpperCase() + n.slice(1); return [`${n}_01_${a}`, `${W}Hand${N}1`, `${W}${N}1`, `${a}_${n}_01`, `${n}1_${A}`]; };
    return [[`hand_${a}`, `${W}Hand`, `${a}_hand`, `${A}_Hand`], f("index"), f("pinky"), f("ring"), f("middle"), [SOCKET[h]]]; };
  const bone = (n) => vec(quiet(() => LocalPlayer.getBonePosition(n)));
  function frameOf(names) {
    const [a, b, c] = names.map(bone); if (!a || !b || !c) return null;
    const x = unit(plus(b, a, -1)), n = cross(x, plus(c, a, -1)); if (size(n) < 1) return null;
    const z = unit(n);
    return { f: [x, cross(z, x), z], d: [size(plus(b, a, -1)), size(plus(c, a, -1)), size(plus(c, b, -1))].map((v) => round(v, 100)) };
  }
  /** 3 จุดบนมือที่ห่างกันพอ */
  function pickBones(h) {
    const have = boneNames(h).map((list) => list.find((n) => bone(n))).filter(Boolean); let best = null, area = 5;
    for (let i = 0; i < have.length; i++) for (let j = i + 1; j < have.length; j++) for (let k = j + 1; k < have.length; k++) {
      const [a, b, c] = [have[i], have[j], have[k]].map(bone), s = size(cross(plus(b, a, -1), plus(c, a, -1)));
      if (s > area) { area = s; best = [have[i], have[j], have[k]]; }
    }
    return best;
  }
  const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 0.5 + v * 0.08);
  /** ทิศมือที่จำไว้ → { m, rot } ตอนนี้ หรือ null */
  function recall() {
    const A = gz.axes[gz.side]; if (!A) return null;
    if (A.bones && A.bones.pose === (gz.pose || "-")) { const f = frameOf(A.bones.names); if (f && near(A.bones.d, f.d)) return { m: tidy(A.bones.k.map((v) => out(f.f, v))), rot: A.bones.rot }; }
    const p = A.poses && A.poses[gz.pose || "-"];
    return p ? { m: tidy(p.k.map((v) => out(gz.D, v))), rot: p.rot } : null;
  }
  function remember(s) {
    const A = gz.axes[gz.side] || (gz.axes[gz.side] = {}), rel = (f) => s.m.map((v) => into(f, v).map((n) => round(n, 1e4)));
    const names = A.loose ? null : pickBones(gz.side), f = names && frameOf(names);
    if (f) {
      const k = rel(f.f), old = A.bones;
      // จุดถือหมุนตามท่าได้เอง (v2.16.3): เคยจำอีกท่าไว้แล้ว = จำแยกตามท่าแทน
      if (old && old.pose !== (gz.pose || "-")) { A.loose = true; delete A.bones; }
      else A.bones = { names, d: f.d, k, rot: s.rot, pose: gz.pose || "-" };
    }
    if (!A.bones) A.poses = { ...(A.poses || {}), [gz.pose || "-"]: { k: rel(gz.D), rot: s.rot } };
    Events.emitServer("pkbag:gizmoAxes", { hand: gz.side, axes: A });
  }
  function keepMid(mid) { gz.mid = mid.map((v) => round(v, 100)); Events.emitServer("pkbag:gizmoAxes", { mid: gz.mid }); }

  // ---- v2.16.3 ให้เกมบอกทิศเอง: เซิร์ฟติดของจิ๋ว 1 ชิ้นที่จุดถือ + อีก 3 ชิ้นห่างไปแกนละ 45 ซม. อ่านตำแหน่งจริงได้ทิศมือสดๆ ทุกท่า ----
  const AUTO_MS = 3500;
  function autoAxes() {
    const k = gz.kit; if (!k || k.hand !== gz.side || !Array.isArray(k.ids) || k.ids.length !== 4) { autoSaw = "nokit"; return null; }
    const p = k.ids.map((id) => { const s = quiet(() => World.worldObjectState(id)); return s && s.actorLive ? vec(s.actorPosition) : null; });
    if (p.some((v) => !v)) { autoSaw = "missing"; return null; }
    if (size(plus(p[0], gz.o, -1)) > 12) { autoSaw = "far"; return null; }   // ยังไม่ติดมือ
    const m = [1, 2, 3].map((i) => plus(p[i], p[0], -1)), l = m.map(size);
    if (l.some((v) => Math.abs(v - CAL_CM) > 5) || Math.abs(dot(unit(m[0]), unit(m[1]))) > 0.12 || Math.abs(dot(unit(m[0]), unit(m[2]))) > 0.12 || Math.abs(dot(unit(m[1]), unit(m[2]))) > 0.12) { autoSaw = "odd"; return null; }
    const t = tidy(m); if (apart(t, [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) < 2) { autoSaw = "still"; return null; }   // ติดแล้วไม่หมุนตามมือ
    autoSaw = "ok"; return t;
  }
  const ownRot = () => { const A = gz.axes[gz.side], p = A && (A.bones || Object.values(A.poses || {})[0]); return p && ROTS[p.rot] ? p.rot : ""; };

  const otherRot = () => { const A = gz.axes[gz.side === "r" ? "l" : "r"], p = A && (A.bones || Object.values(A.poses || {})[0]); return p && ROTS[p.rot] ? p.rot : ""; };
  function calStart(kind, bad, rot, tries = 0) {   // kind: axes = ลูกบอล 4 คลิก (+ แท่ง 2-3 คลิก ครั้งแรกครั้งเดียว) · mid = กลางของ 2 คลิก
    gz.cal = { kind, hits: [], at: Date.now(), from: Date.now(), bad: !!bad, rot: rot || "", of: kind === "mid" ? 2 : rot ? BALLS : BALLS + 2, held: 0, tries };
    if (kind === "axes") ballOn(); else ballOff();
    gz.drag = null; gz.hover = ""; wipe(); calView(); gz.dirty = true; tell();
  }
  /** รู้ทิศมือแล้ว ขาดแค่ว่าเกมนับการหมุนแบบไหน: คลิกปลายแท่งอย่างเดียว ครั้งเดียวจบ */
  function calRod(m) {
    calStart("axes"); const c = gz.cal; c.fit = { m, e: 0 }; c.skip = BALLS;
    c.hits = Array.from({ length: BALLS }, () => null); calView(); gz.dirty = true; tell();
  }
  function calView() {
    const n = gz.cal.hits.length, v = CAL_VIEW[n], was = n && CAL_VIEW[n - 1] && gz.cal.kind === "axes" && v.yaw === CAL_VIEW[n - 1].yaw;   // คลิกคู่เดียวกันใช้มุมเดิม
    if (!was) { Object.assign(gz.cam, { yaw: wrap(gz.yaw + v.yaw + gz.cal.tries * 50), pitch: v.pitch });   // เริ่มใหม่ = เปลี่ยนมุมกล้อง กันมุมที่แยกไม่ออกซ้ำ
      gz.camMoved = Date.now(); }
    gz.cam.dist = Math.max(gz.cam.dist, 170);   // เผื่อลูกบอลลอยมาทางกล้องแล้วหลุดขอบจอ
    gz.cal.hops = 0; gz.cal.far = CAL_CM;
  }
  /** มองไม่เห็นลูกบอล: ย้ายไปฝั่งตรงข้ามของมือก่อน (มักจมอยู่ในตัว) ยังไม่เห็นค่อยเปลี่ยนมุมกล้อง */
  function calHop() {
    const c = gz.cal, n = c.hits.length, flips = c.kind === "axes" && n > 0 && n < BALLS;
    c.hops++; if (flips) c.far = -c.far;
    if (!flips || c.hops % 2 === 0) { gz.cam.yaw = wrap(gz.cam.yaw + 100); gz.camMoved = Date.now(); }
    c.at = Date.now(); gz.dirty = true;
  }
  const calReady = () => { const now = Date.now(); return gz.shown && (gz.cal.kind === "mid" || (gz.cal.held && now - gz.cal.held >= 500)) && now - gz.cal.at >= CAL_MS && (now - gz.stillAt >= STILL_MS || now - gz.cal.from > STILL_MAX); };
  const ballPose = () => { const n = gz.cal.hits.length, p = calPose(n, gz.cal.far); return { ...p, scale: n < BALLS ? BALL_SCALE : ROD }; };
  function ballOn() { quiet(() => LocalPlayer.equipProp(BALL, { key: BALL_KEY, socket: SOCKET[gz.side], offset: ballPose() })); gz.ball = true; }
  function ballOff() { if (gz && gz.ball) { gz.ball = false; quiet(() => LocalPlayer.clearProp(BALL_KEY)); } }
  function calEnd() { ballOff(); gz.cal = null; gz.dirty = true; view("front"); gz.cam.dist = 75; tell(); }
  function calClick(m) {
    if (!Number.isFinite(m.x) || !calReady()) return;
    const c = gz.cal, r = rayOf(m); if (!r) return;
    c.hits.push({ ...r, o: gz.o, pose: c.kind === "axes" ? calPose(c.hits.length, c.far) : offset() }); c.at = Date.now(); c.bad = false;
    const n = c.hits.length;
    if (c.kind === "mid") {
      if (n === 2) { const mid = solveMid(c.hits, gz.known.m, gz.known.rot); if (!mid) { calStart("mid", true); return; } keepMid(mid); calEnd(); return; }
    } else if (n === BALLS) {
      c.fit = solveBalls(c.hits); if (!c.fit) { calStart("axes", true, c.rot, c.tries + 1); return; }
      if (c.rot) { calDone(c.rot); return; }
    } else if (n > BALLS + 1) {
      const rot = solveRod(c.hits.slice(BALLS), c.fit.m);
      if (rot === "more" && n < BALLS + SPINS.length) c.of = n + 1;
      else if (rot === "bad" || rot === "more") { c.hits.length = BALLS; c.of = BALLS + 2; c.bad = true; c.tries++; }   // ลูกบอลถูกแล้ว คลิกแท่งใหม่อย่างเดียว
      else { calDone(rot); return; }
    }
    calView(); gz.dirty = true; tell();
  }

  function calDone(rot) {
    const { m, e } = gz.cal.fit; gz.known = { m, rot };
    calSaw = { off: round(Math.sqrt(e / BALLS), 10), rot, flip: dot(cross(m[0], m[1]), m[2]) < 0 };
    remember(gz.known); calEnd();
  }

  // =====================================================================
  // จอและกล้อง
  // =====================================================================
  function screen() { const s = quiet(() => Web.getScreenSize()); return s && s.width ? { W: s.width, H: s.height } : { W: 1920, H: 1080 }; }
  function camAxes() {
    const y = gz.cam.yaw * RAD, t = gz.cam.pitch * RAD, cp = Math.cos(t), sp = Math.sin(t), cy = Math.cos(y), sy = Math.sin(y);
    return { fwd: [cp * cy, cp * sy, sp], right: [-sy, cy, 0], up: [-sp * cy, -sp * sy, cp] };
  }
  function project(p) {
    const { W, H } = screen(), f = quiet(() => Camera.worldToScreen(xyz(p)));
    if (f === null) return null;
    if (f && Number.isFinite(f.x)) return { x: f.x * W, y: f.y * H };
    const c = camAxes(), d = plus(p, gz.cam.at, -1), depth = dot(d, c.fwd); if (depth < 3) return null;
    const k = W / 2 / Math.tan((FOV * RAD) / 2) / depth;
    return { x: W / 2 + dot(d, c.right) * k, y: H / 2 - dot(d, c.up) * k };
  }
  /** จุดบนจอ → เส้นสายตาในโลก */
  function rayOf(m) {
    const c = camAxes(), far = plus(gz.cam.at, c.fwd, 100), o = project(far), q = project(plus(far, c.right, 20)); if (!o || !q) return null;
    const k = Math.hypot(q.x - o.x, q.y - o.y) / 20; if (!(k > 0)) return null;
    const d = unit(plus(plus(plus(far, c.right, (m.x - o.x) / k), c.up, -(m.y - o.y) / k), gz.cam.at, -1)), e1 = unit(cross(c.up, d));
    return { a: gz.cam.at, d, e1, e2: cross(d, e1) };
  }
  function camApply(first) {
    const c = gz.cam; if (!gz.focus || !gz.drag) gz.focus = gz.o;   // ระหว่างลาก กล้องอยู่นิ่ง
    c.at = plus(gz.focus, camAxes().fwd, -c.dist);
    const pose = { position: xyz(c.at), rotation: { pitch: c.pitch, yaw: c.yaw, roll: 0 } }, js = JSON.stringify(pose);
    if (!first && js === c.last) return;
    c.last = js;
    try { if (first) Camera.activate({ ...pose, lens: { fov: FOV } }, { duration: 0 }); else Camera.setPose(pose); } catch (e) { warn("hold camera", e); }
  }
  // กล้องนี้ขึ้นจออยู่ไหม: จุดใกล้และไกลบนเส้นกลางกล้องต้องอยู่กลางจอทั้งคู่ (เกมวัดจากภาพที่ผู้เล่นเห็นจริง)
  function onScreen() {
    if (typeof Camera.worldToScreen !== "function") return true;
    const f = camAxes().fwd, c = gz.cam;
    return [0.5, 1.5].every((k) => {
      let s; try { s = Camera.worldToScreen(xyz(plus(c.at, f, c.dist * k))); } catch { return true; }
      return !!s && Math.abs(s.x - 0.5) < 0.05 && Math.abs(s.y - 0.5) < 0.08;
    });
  }
  const LOST_MS = 300;
  function camGuard() {
    const now = Date.now(); if (now - gz.camMoved < 200) return;   // เพิ่งหมุนกล้อง ภาพยังตามไม่ทัน
    if (onScreen()) { gz.lostAt = 0; gz.pulls = 0; camSaw = "yes"; if (!gz.shown) { gz.shown = true; tell(); } return; }
    if (!gz.lostAt) { gz.lostAt = now; return; }
    if (now - gz.lostAt < LOST_MS * Math.min(4, 1 + gz.pulls)) return;
    gz.lostAt = now; gz.pulls++; camPulls++;
    if (gz.shown) { gz.shown = false; tell(); }
    if (gz.pulls > 3) { if (camSaw !== "no") { camSaw = "no"; warn("hold camera is not on screen"); tell(); } }
    if (gz.pulls % 2 === 0) quiet(() => Camera.restore({ duration: 0 }));   // เปิดซ้ำเฉยๆ ไม่ได้ผล: ปิดก่อนแล้วเปิดใหม่
    camApply(true);
  }
  function view(v) { const y = { front: 180, back: 0, left: 90, right: -90, top: 180 }[v]; if (y === undefined) return; gz.cam.yaw = wrap(gz.yaw + y); gz.cam.pitch = v === "top" ? -85 : -10; gz.camMoved = Date.now(); }

  // =====================================================================
  // ของในมือ
  // =====================================================================
  const angles = (h) => ({ pitch: h.rp, yaw: h.ry, roll: h.rr });
  const offset = () => { const h = gz.hold; return { x: h.ox, y: h.oy, z: h.oz, ...angles(h), scale: h.scale }; };
  /** กลางของเทียบกับจุดถือ (ในกรอบของจุดถือ) */
  const midAt = (h) => plus([h.ox, h.oy, h.oz], out(ROTS[gz.known.rot].to(angles(h)), gz.mid), h.scale);
  const center = () => plus(gz.o, out(gz.known.m, midAt(gz.hold)));
  /** ค่าใหม่ที่หมุน/ย่อขยายแล้ว แต่กลางของอยู่ที่ c */
  function heldAt(h, c) { const p = plus(c, out(ROTS[gz.known.rot].to(angles(h)), gz.mid), -h.scale); ["ox", "oy", "oz"].forEach((k, i) => { h[k] = round(clamp(p[i], -POS_MAX, POS_MAX), 100); }); return h; }
  function apply() {
    if (!gz.dirty && Date.now() > gz.again) return;
    const o = offset();
    if (gz.cal && gz.cal.kind === "axes") {   // ย่อของจริงซ่อนไว้ ขยับลูกบอลแทน
      quiet(() => LocalPlayer.setPropOffset(0, 0, 0, 0, 0, 0, 0.01));
      const c = gz.cal, ok = quiet(() => LocalPlayer.setPropOffset(BALL_KEY, ballPose()));
      if (ok === false || ok === undefined) { if (Date.now() - (gz.ballAt || 0) > 1000) { gz.ballAt = Date.now(); ballOn(); } }   // ลูกบอลยังไม่มา ใส่ซ้ำ
      else if (!c.held) c.held = Date.now();
      const lost = !c.held && Date.now() - c.from > 6000; if (lost !== !!c.lost) { c.lost = lost; tell(); }
      gz.dirty = !ok; return;
    }
    gz.dirty = quiet(() => LocalPlayer.setPropOffset(o.pitch, o.yaw, o.roll, o.x, o.y, o.z, o.scale)) === false;   // ของยังไม่มาถึงมือ ลองใหม่รอบหน้า
  }
  function trackHand() {
    const p = bone(SOCKET[gz.side]); if (!p) return;
    if (!gz.o || size(plus(p, gz.o, -1)) > 0.25) gz.stillAt = Date.now();
    gz.o = p;
  }

  // ---- ที่จับ ----
  const L = () => clamp(gz.cam.dist * 0.17, 6, 60);
  const wayOf = (k) => (k === "size" ? unit([0, 1, 2].map((i) => gz.D[1][i] + gz.D[2][i])) : gz.D[{ f: 0, r: 1, u: 2 }[k]]);
  const reach = (k) => L() * (k === "size" ? 1.2 : 1);
  const HANDLES = ["f", "r", "u", "size"], RING_KEYS = Object.keys(RINGS);
  const ringR = (k) => L() * (k === "yaw" ? 0.8 : k === "pitch" ? 0.68 : 0.56);
  const ringPt = (c, k, R, t) => plus(plus(c, wayOf(RINGS[k][0]), Math.cos(t) * R), wayOf(RINGS[k][1]), Math.sin(t) * R);

  // ---- วาด ----
  const live = new Map(); let lineAlt = false;
  function shape(key, o) {
    const k = `${RES}:hg:${key}`, js = JSON.stringify(o);
    if (live.get(k) === js) return;
    try {
      if (live.has(k) && typeof Shapes.update === "function") { const { type, ...rest } = o; Shapes.update(k, rest); } else Shapes.create(k, o);
      live.set(k, js);
    } catch (e) { if (o.type !== "line" || lineAlt) warn("shape", e); else lineAlt = true; }   // เกมบางรุ่นใช้ชื่อช่องของเส้นอีกแบบ
  }
  const line = (k, a, b, color, thickness) => shape(k, lineAlt ? { type: "line", from: xyz(a), to: xyz(b), color, thickness } : { type: "line", start: xyz(a), end: xyz(b), color, thickness });
  const ball = (k, c, radius, color) => shape(k, { type: "sphere", center: xyz(c), radius, color, fill: { ...color, a: 0.85 }, thickness: 1, segments: 12 });
  function wipe() { for (const k of live.keys()) quiet(() => Shapes.destroy(k)); live.clear(); }
  function draw() {
    if (gz.cal || !gz.known) return;
    const c = center(), th = clamp(L() * 0.035, 0.15, 2), hot = (k) => gz.hover === k || (gz.drag && gz.drag.k === k);
    ball("hub", c, th * 1.4, WHITE);
    for (const k of HANDLES) {
      const col = hot(k) ? HOT : AX[k] || WHITE, tip = plus(c, wayOf(k), reach(k));
      if (AX[k]) line(`ax:${k}`, c, tip, col, hot(k) ? th * 1.6 : th);
      ball(`tip:${k}`, tip, th * 2.1, col);
    }
    for (const k of RING_KEYS) {
      const col = hot(k) ? HOT : RINGS[k][2], R = ringR(k);
      for (let i = 0; i < SEG; i++) line(`ring:${k}:${i}`, ringPt(c, k, R, (i / SEG) * 2 * Math.PI), ringPt(c, k, R, ((i + 1) / SEG) * 2 * Math.PI), col, hot(k) ? th * 1.2 : th * 0.65);
    }
  }

  // ---- เมาส์ ----
  function segDist(m, a, b) {
    const vx = b.x - a.x, vy = b.y - a.y, l2 = vx * vx + vy * vy, t = clamp(l2 > 0 ? ((m.x - a.x) * vx + (m.y - a.y) * vy) / l2 : 0, 0, 1);
    return Math.hypot(m.x - a.x - vx * t, m.y - a.y - vy * t);
  }
  function pick(m) {
    const c = center(), c2 = project(c); if (!c2) return null;
    let best = null, bd = 14;
    for (const k of HANDLES) { const t2 = project(plus(c, wayOf(k), reach(k))); if (!t2) continue; const tip = Math.hypot(m.x - t2.x, m.y - t2.y) - 5, d = k === "size" ? tip : Math.min(segDist(m, c2, t2), tip); if (d < bd) { bd = d; best = { k }; } }
    for (const k of RING_KEYS) {
      let prev = null;
      for (let i = 0; i <= SEG; i++) {
        const p = project(ringPt(c, k, ringR(k), (i / SEG) * 2 * Math.PI));
        if (p && prev) { const d = segDist(m, prev, p); if (d < bd) { bd = d; best = { k, t: ((i - 0.5) / SEG) * 2 * Math.PI }; } }
        prev = p;
      }
    }
    return best;
  }
  function grab(m) {
    const hit = pick(m); if (!hit) return;
    const c = center(), d = { k: hit.k, last: m, sum: 0, start: { ...gz.hold } };
    if (!RINGS[hit.k]) {
      const len = reach(hit.k), c2 = project(c), t2 = project(plus(c, wayOf(hit.k), len)); if (!t2) return;
      const v = { x: t2.x - c2.x, y: t2.y - c2.y }, px = Math.hypot(v.x, v.y); if (px < 3) return;   // ลูกศรชี้เข้าหากล้อง ลากไม่ได้ ให้หมุนกล้องก่อน
      // ของใกล้กล้องดูใหญ่กว่า: เทียบระยะบนจอทั้งสองฝั่งของจุดกลาง ลูกศรจะได้อยู่ใต้เมาส์ตลอดที่ลาก
      const b2 = project(plus(c, wayOf(hit.k), -len)), back = Math.max(1, b2 ? -((b2.x - c2.x) * v.x + (b2.y - c2.y) * v.y) / px : px);
      const A = 2 / (len * (1 / px + 1 / back)), E = (A * (1 / px - 1 / back)) / 2;
      const cm = (p) => { const f = ((p.x - c2.x) * v.x + (p.y - c2.y) * v.y) / px; return f / Math.max(A * 0.05, A - E * f); };
      d.step = (p, q) => cm(q) - cm(p);
    } else {
      // จุดบนวงที่ใกล้เมาส์สุด (หาแถวๆ จุดเดิม ไม่กระโดดไปอีกฝั่งของวง)
      const R = ringR(hit.k); let t = hit.t;
      const follow = (at) => {
        const from = t, off = (x) => { const p = project(ringPt(c, hit.k, R, x)); return p ? Math.hypot(p.x - at.x, p.y - at.y) + Math.abs(x - from) * 2 : Infinity; };
        let best = off(t);
        for (const [step, n] of [[6, 8], [1.5, 3], [0.4, 3], [0.1, 3]]) { const mid = t; for (let i = -n; i <= n; i++) { const x = mid + i * step * RAD, v = off(x); if (v < best) { best = v; t = x; } } }
        return t;
      };
      follow(m);
      d.step = (p, q) => { const was = t; return (follow(q) - was) / RAD; };
    }
    gz.drag = d; tell();
  }
  function drag(m, fine) {
    const d = gz.drag, k = d.k, turned = RINGS[k], M = gz.known.m, rot = ROTS[gz.known.rot];
    d.sum += d.step(d.last, m) * (fine ? 0.2 : 1); d.last = m;
    const h = { ...d.start }, c = midAt(h);
    if (k === "size") h.scale = round(clamp(h.scale * (1 + d.sum / L()), 0.1, 5), 100);
    else if (turned) {
      const axis = cross(wayOf(turned[0]), wayOf(turned[1])), now = rot.to(angles(h)).map((v) => about(axis, d.sum * RAD, out(M, v)));
      const a = rot.from(now.map((v) => into(M, v))); h.rp = round(wrap(a.pitch), 10); h.ry = round(wrap(a.yaw), 10); h.rr = round(wrap(a.roll), 10);
    }
    gz.hold = heldAt(h, turned || k === "size" ? c : plus(c, into(M, wayOf(k)), d.sum));   // หมุนและย่อขยายรอบกลางของ
    gz.dirty = true; tell();
  }
  function release() { if (!gz.drag) return; const was = gz.drag.start; gz.drag = null; push(was); tell(); }

  // =====================================================================
  // แผงเล็ก
  // =====================================================================
  const NUMS = { scale: [0.1, 5, 100], ox: [-POS_MAX, POS_MAX, 100], oy: [-POS_MAX, POS_MAX, 100], oz: [-POS_MAX, POS_MAX, 100], rp: [-180, 180, 10], ry: [-180, 180, 10], rr: [-180, 180, 10] };
  const numOf = (k, v, d) => (v !== "" && v !== null && Number.isFinite(Number(v)) ? round(clamp(Number(v), NUMS[k][0], NUMS[k][1]), NUMS[k][2]) : d);
  const FRESH = { scale: 1, ox: 0, oy: 0, oz: 0, rp: 0, ry: 0, rr: 0 };
  const same = (a, b) => Object.keys(NUMS).every((k) => a[k] === b[k]);
  function push(was) { if (!same(was, gz.hold)) { gz.undo.push(was); if (gz.undo.length > 60) gz.undo.shift(); } }
  function change(next) { const was = gz.hold; gz.hold = next; push(was); gz.dirty = true; }
  function tell() {
    if (!gz || !gz.ready) return;
    Web.emit(gz.view, "h:state", { cam: gz.shown ? 1 : gz.pulls > 3 ? -1 : 0, hand: gz.hand, pose: gz.pose, hold: gz.hold, undo: gz.undo.length, hover: gz.hover, drag: gz.drag ? gz.drag.k : "", cal: gz.cal ? { kind: gz.cal.kind, n: gz.cal.hits.length + 1 - (gz.cal.skip || 0), of: gz.cal.of - (gz.cal.skip || 0), rod: gz.cal.kind === "axes" && gz.cal.hits.length >= BALLS, lost: !!gz.cal.lost, bad: gz.cal.bad, wait: !calReady() } : null });
  }
  function op(d) {
    const name = String(d.op || "");
    if (name === "cancel") {
      if (gz.cal && gz.known) { calEnd(); return; }   // เลิกคลิกหาทิศ กลับไปลากต่อ
      finish(false); return;
    }
    if (name === "save" && !gz.cal) { finish(true); return; }
    if (name === "hand" && ["r", "l", "b"].includes(d.v) && d.v !== gz.hand) {
      const side = d.v === "l" ? "l" : "r", moved = side !== gz.side; gz.hand = d.v;
      if (moved) { gz.side = side; gz.o = bone(SOCKET[side]) || gz.o; gz.undo = []; gz.again = Date.now() + 1500; Events.emitServer("pkbag:gizmoHand", { hand: side, hold: gz.hold }); relook(); }
    }
    else if (name === "pose") {
      const v = String(d.v || ""); if (v !== "" && v !== "none" && !gz.poses.some((p) => p.path === v)) return;
      if (v === gz.pose) return;
      gz.pose = v; playPose(); relook();
    }
    else if (gz.cal) { if (name === "hop") calHop(); else return; }
    else if (name === "view") view(String(d.v));
    else if (name === "undo") { const h = gz.undo.pop(); if (h) { gz.hold = h; gz.dirty = true; } }
    else if (name === "reset") change({ ...FRESH });
    else if (name === "num" && NUMS[d.k]) change({ ...gz.hold, [d.k]: numOf(d.k, d.v, gz.hold[d.k]) });
    else if (name === "axes") calStart("axes");
    else if (name === "mid") calStart("mid");
    tell();
  }
  /** เปลี่ยนมือหรือท่า: รอมือนิ่งแล้วค่อยหาทิศใหม่จากที่จำไว้ */
  function relook() { ballOff(); gz.known = null; gz.cal = null; gz.drag = null; gz.hover = ""; gz.stillAt = gz.lookAt = Date.now(); wipe(); }
  function look() {
    const now = Date.now(); if (!gz.shown || now - gz.lookAt < 700 || (now - gz.stillAt < STILL_MS && now - gz.lookAt < STILL_MAX)) return;
    const m = autoAxes(), mine = recall();
    if (!m && !mine && gz.kit !== false && now - gz.lookAt < AUTO_MS) return;   // รอของจิ๋วมาถึงมือ
    const off = m && mine ? apart(m, mine.m) : 0, rot = ownRot() || otherRot();
    if (off > 30) autoSaw = "differs";   // คลิกหาเองในท่านี้ไว้แล้วไม่ตรงกัน เชื่อที่คลิก
    if (m && off <= 30 && rot) gz.known = { m, rot, auto: true }; else gz.known = mine;
    if (gz.known) tell(); else if (m) calRod(m); else calStart("axes", false, rot);
  }
  function playPose() {
    const clip = gz.pose === "none" ? "" : gz.pose || gz.defPose;
    if (clip) Events.emit("pkbag:preview", JSON.stringify({ clips: [clip], seconds: 30, keep: true, freeze: true })); else Events.emit("pkbag:previewStop");
  }
  function finish(save) {
    const done = { save, hold: { hand: gz.hand, ...gz.hold }, pose: gz.pose };
    stop(); Events.emitServer("pkbag:gizmoDone", done);
  }

  function start(d) {
    stop();
    const at = vec(quiet(() => LocalPlayer.getPosition())), r = quiet(() => LocalPlayer.getRotation()), yaw = r && Number.isFinite(r.yaw) ? r.yaw : 0;
    const hand = ["l", "b"].includes(d.hold.hand) ? d.hold.hand : "r", side = hand === "l" ? "l" : "r", now = Date.now(), hold = {};
    for (const k of Object.keys(NUMS)) hold[k] = numOf(k, d.hold[k], FRESH[k]);
    gz = { hand, side, hold, pose: String(d.pose || ""), poses: Array.isArray(d.poses) ? d.poses : [], defPose: String(d.defPose || ""), axes: d.axes && typeof d.axes === "object" ? d.axes : {}, kit: d.kit || false,
      mid: Array.isArray(d.mid) && d.mid.length === 3 && d.mid.every(Number.isFinite) ? d.mid : [0, 0, 0], known: null, cal: null, undo: [], drag: null, hover: "", yaw, D: yawFrame(yaw), o: bone(SOCKET[side]) || (at ? plus(at, [0, 0, 10]) : [0, 0, 0]),
      focus: null, stillAt: now, lookAt: now, dirty: true, again: now + 1500, view: null, ready: false, timer: null, waiting: null, shown: false, lostAt: 0, pulls: 0, camMoved: 0, cam: { yaw: 0, pitch: -10, dist: 75, at: [0, 0, 0], last: "" } };
    view("front");
    try { gz.view = Web.createView(UI, { focus: true, zIndex: 150 }); }
    catch (e) { warn("hold view", e); gz = null; Events.emitServer("pkbag:gizmoDone", { save: false, failed: true }); return; }
    const id = gz.view, on = (n, fn) => Web.on(id, n, (raw) => { if (gz && gz.view === id) fn(parse(raw)); });
    Events.emit("pkbag:camHold", true);   // กล้องไล่ดูเดิมหลีกให้
    quiet(() => Game.lockControls(true));
    if (!d.frozen) playPose();
    const mouse = (m) => { const s = screen(); return { x: Number(m.x) * s.W, y: Number(m.y) * s.H, shift: !!m.shift }; };
    on("h:ready", () => { gz.ready = true; Web.emit(id, "h:boot", { name: String(d.name || ""), inLib: !!d.inLib, poses: gz.poses, dark }); tell(); });
    on("h:move", (raw) => {
      const m = mouse(raw); if (gz.cal || !gz.known || !Number.isFinite(m.x)) return;
      if (gz.drag) { drag(m, m.shift); return; }
      const h = pick(m), k = h ? h.k : ""; if (k !== gz.hover) { gz.hover = k; tell(); }
    });
    on("h:down", (raw) => { const m = mouse(raw); if (gz.cal) calClick(m); else if (gz.known && Number.isFinite(m.x)) grab(m); });
    on("h:up", release);
    on("h:orbit", (m) => { gz.cam.yaw = wrap(gz.cam.yaw + (Number(m.dx) || 0) * 0.3); gz.cam.pitch = clamp(gz.cam.pitch - (Number(m.dy) || 0) * 0.3, -88, 88); gz.camMoved = Date.now(); });
    on("h:zoom", (m) => { gz.cam.dist = clamp(gz.cam.dist * (Number(m.d) > 0 ? 1.12 : 1 / 1.12), 25, 300); });
    on("h:op", op);
    camApply(true);
    gz.timer = setInterval(() => {
      if (!gz || gz.view !== id) return;
      trackHand(); camApply(false); camGuard();
      if (!gz.known && !gz.cal) look();
      else if (gz.known && gz.known.auto) { const m = autoAxes(); if (m) gz.known.m = m; }   // ตามมือสดๆ
      if (gz.cal) { const w = !calReady(); if (w !== gz.waiting) { gz.waiting = w; tell(); } }
      apply(); draw();
    }, 33);
  }
  function stop() {
    if (!gz) return;
    ballOff(); const g = gz; gz = null;
    clearInterval(g.timer); wipe();
    quiet(() => Web.destroyView(g.view));
    quiet(() => Camera.restore({ duration: 0 }));
    quiet(() => Game.lockControls(false));
    Events.emit("pkbag:camHold", false);
  }

  let dark = false;
  Events.on("portkey:dark", (raw) => { dark = raw === true || raw === "true"; if (gz && gz.ready) Web.emit(gz.view, "h:dark", { on: dark }); });
  quiet(() => Events.emit("portkey:darkWho", "1"));
  Events.on("pkbag:gizmo", (raw) => { const d = parse(raw); if (d.on && d.hold) start(d); else stop(); });
  Events.on("pkbag:gizmoKit", (raw) => { const d = parse(raw); if (gz) gz.kit = d.ids ? d : false; });
  Events.on("portkey:uiOpen", (open) => { if ((open === false || open === "false") && gz) finish(false); });   // เมนู ADMIN ถูกปิดจากที่อื่น
  Events.on("resourceStop", (name) => { if (name === RES) stop(); });
  // /holdcheck: เครื่องนี้พร้อมปรับของในมือไหม
  Events.on("pkbag:holdcheck", () => {
    const has = (fn) => !!quiet(fn), bones = (h) => boneNames(h).slice(0, 5).filter((l) => l.some((n) => bone(n))).length;
    Events.emitServer("pkbag:holdcheck", { r: !!bone(SOCKET.r), l: !!bone(SOCKET.l), br: bones("r"), bl: bones("l"), move: has(() => typeof LocalPlayer.setPropOffset === "function"), cam: has(() => typeof Camera.activate === "function"), open: !!gz, saw: camSaw, pulls: camPulls, cal: calSaw, auto: autoSaw });
  });
})();
