// =====================================================================
// Portkey_Gnome (ฝั่งเซิร์ฟเวอร์) — สวนโนม (v0.8.0)
// - แอดมินเดินปักมุมเขต (กลับมาบรรจบที่มุม 1) แล้วปักรูโนมในเขต
// - โนมโผล่จากรู เดินเล่น เห็นคนใกล้ก็วิ่งลงรู · กด F จับ · โดนจับแล้วตัวใหม่โผล่จากรูแบบสุ่ม
// - คลิกซ้ายขว้าง: ตกนอกเขต = นับ + มีโอกาสได้ของ · ตกในเขต = วิ่งกลับลงรู · กด G = เก็บเข้ากระเป๋า
// - เซิร์ฟไม่รู้ความสูงพื้น: ตอนบันทึก เครื่องแอดมินวัดพื้นทั้งสวนเป็นตารางส่งมาเก็บ
// - โนมมีอยู่เฉพาะตอนมีคนอยู่ใกล้สวน
// ไฟล์ data\Portkey_Gnome\gardens.json
// =====================================================================
const PAGE = "gnome", PERM = "gnomeGarden", ITEM = "gnome";
const FEET = 95, TICK_MS = 200, NEAR_CM = 6000, SLEEP_MS = 15000;
const MAX_GARDENS = 20, MAX_CORNERS = 24, MAX_HOLES = 12, MAX_SPAN = 8000, MAX_ITEMS = 20;
const CLOSE_CM = 150, GAP_CM = 100;
const SEE_CM = 350, LAG_CM = 150;   // LAG_CM = เผื่อโนมขยับระหว่างที่กดกับที่เซิร์ฟได้รับ
// v0.5.0 กันกด F รัว: คว้าพลาด = จับไม่ได้ missSec วินาที · กดซ้ำระหว่างนั้น = นับใหม่ ถ้ากำลังวิ่ง = ล้ม · ระยะจับ grabM เมตร
const RULES = { grabM: [0.8, 3, 1.5], missSec: [0, 10, 1.5], spaceM: [0, 6, 2] };   // v0.8.0 spaceM = โนมสองตัวห่างกันอย่างน้อยกี่เมตร (0 = ไม่เลี่ยงกัน)
const FAR_CM = 1200;   // v0.8.0 เดินไกลสุดต่อรอบ
const MISS_CM = 500, RUN_CM = 250, FALL_MS = 2000, FRESH_MS = 1500, CAMP_CM = 300;   // กดห่างโนมเกิน MISS_CM ไม่นับ · เร็วเกิน RUN_CM ต่อวินาที = วิ่ง · โผล่ใหม่ FRESH_MS แรกจับไม่ได้ · คนยืนใกล้รู CAMP_CM = เฝ้ารู
const WALK = 45, RUN = 360;                      // ซม. ต่อวินาทีของตัวเต็มขนาด (คูณขนาดตัว)
const GRID = 24, STEP_CM = 40, CLIMB_CM = 45;    // ตารางพื้น · ก้าวละ 40 ซม. สูงต่างเกิน 45 = เดินไม่ผ่าน
const MOUND = "/Game/Gameplay/InventoryObjects/Foraging/Meshes/SM_Horklump_Mound.SM_Horklump_Mound";
// เสียงร้องตอนโดนจับ: own = ไฟล์ ui/snd/cry.mp3 (หน้าจอแต่ละคนเล่นเอง ดังตามระยะ) · ที่เหลือเสียงของเกม (ชื่อมีจริงในไฟล์เกม) · แอดมินเลือกและลองฟังได้ในหน้าโนม
const CRIES = [["own", "เสียงที่ส่งมา", "own"], ["mandrake", "ถอนแมนเดรก", "creature_mandrake_pull_Play"], ["scream", "แมนเดรกกรีดร้อง", "ZZH_01_01_HerbologyIntro_PIM_MandrakeScream"], ["niffler", "นิฟเฟลอร์ร้องแหลม", "Beast_Niffler_Vox_Squeal_Hard_Play"], ["caught", "นิฟเฟลอร์โดนจับ", "Beast_Niffler_Vox_Captured_Play"], ["squirrel", "กระรอกร้อง", "Squirrel_pain_react"], ["off", "ไม่มีเสียง", ""]];
const CRY_SEC = 3, CRY_RANGE = 2000, CRY_MS = 400;
// เสียงตอนเดิน (ui/snd/walk.mp3): ทั้งสวนดังทีละตัว เว้นช่วงสุ่ม 4-12 วินาที ตัวเดิมไม่ร้องซ้ำใน 15 วินาที
const TALK_GAP = [4000, 12000], TALK_REST = 15000, TALK_GAIN = 0.6;
const NUM = { min: [1, 30], max: [1, 30], respMin: [1, 600], respMax: [1, 600], chance: [0, 100] };

const fin = (v) => typeof v === "number" && Number.isFinite(v);
const clampInt = (v, [lo, hi], def) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const headingOf = (a, b) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** จุดอยู่ในรูปหลายเหลี่ยมไหม */
function inside(pts, x, y) {
  let r = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) r = !r;
  }
  return r;
}
function cuts(a, b, c, d) {
  const side = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}
/** เส้นใหม่จากมุมล่าสุดไป p ตัดกับขอบที่ปักไว้แล้วไหม */
const crosses = (pts, p) => pts.slice(0, -2).some((a, i) => cuts(a, pts[i + 1], pts[pts.length - 1], p));

/** ความสูงพื้นของจุดหนึ่ง · null = ไม่มีพื้น */
function heightAt(g, x, y) {
  const m = g.map;
  if (!m) {   // ไม่มีตาราง: ถ่วงน้ำหนักจากมุมและรู
    let s = 0, w = 0;
    for (const p of [...g.pts, ...g.holes]) { const d = dist(p, { x, y }); if (d < 1) return p.z; const k = 1 / (d * d); s += p.z * k; w += k; }
    return w ? s / w : null;
  }
  const u = (x - m.x) / m.cell, v = (y - m.y) / m.cell, i = Math.floor(u), j = Math.floor(v);
  if (i < 0 || j < 0 || i >= m.nx - 1 || j >= m.ny - 1) return null;
  const a = m.h[j * m.nx + i], b = m.h[j * m.nx + i + 1], c = m.h[(j + 1) * m.nx + i], d = m.h[(j + 1) * m.nx + i + 1];
  if (![a, b, c, d].every(fin)) return null;
  const p = u - i, q = v - j;
  return (a * (1 - p) + b * p) * (1 - q) + (c * (1 - p) + d * p) * q;
}
/** เดินตรงจาก a ไป b ได้ไหม: อยู่ในเขตตลอด มีพื้น ไม่ชันเกิน */
function walkable(g, a, b) {
  const n = Math.max(1, Math.ceil(dist(a, b) / STEP_CM)); let last = heightAt(g, a.x, a.y);
  for (let i = 1; i <= n; i++) {
    const x = a.x + ((b.x - a.x) * i) / n, y = a.y + ((b.y - a.y) * i) / n, h = heightAt(g, x, y);
    if (h === null || !inside(g.pts, x, y) || (last !== null && Math.abs(h - last) > CLIMB_CM)) return false;
    last = h;
  }
  return true;
}

function clean(g) {
  const pt = (p) => ({ x: Math.round(+p.x), y: Math.round(+p.y), z: Math.round(+p.z) }), ok = (p) => p && [p.x, p.y, p.z].every((v) => Number.isFinite(Number(v)));
  const n = {}; for (const [k, def] of [["min", 10], ["max", 15], ["respMin", 10], ["respMax", 30], ["chance", 20]]) n[k] = clampInt(g[k] ?? def, NUM[k], def);
  n.max = Math.max(n.min, n.max); n.respMax = Math.max(n.respMin, n.respMax);
  const m = g.map, map = m && [m.x, m.y, m.cell].every(fin) && m.cell > 0 && Array.isArray(m.h) && m.h.length === m.nx * m.ny ? m : null;
  return {
    id: String(g.id), name: String(g.name || "สวนโนม").trim().slice(0, 30) || "สวนโนม", on: g.on !== false, area: String(g.area || "Overland"),
    pts: (Array.isArray(g.pts) ? g.pts : []).filter(ok).map(pt).slice(0, MAX_CORNERS), holes: (Array.isArray(g.holes) ? g.holes : []).filter(ok).map(pt).slice(0, MAX_HOLES),
    ...n, items: [...new Set((Array.isArray(g.items) ? g.items : []).map(String))].slice(0, MAX_ITEMS), cry: CRIES.some((c) => c[0] === g.cry) ? g.cry : CRIES[0][0], bag: g.bag === true, mound: g.mound !== false, map,
  };
}

module.exports = function createGarden(o) {
  const { RES, VERSION, store, save, flush, put, drop, posOf, send, parse, can, host, bag, toast, online, carry, busy, stow, sizeOf, ANIM, lastErr, work = () => {} } = o;
  const data = store("gardens", { list: [] });
  data.list = (Array.isArray(data.list) ? data.list : []).filter((g) => g && g.id).map(clean).filter((g) => g.pts.length >= 3 && g.holes.length);
  const ruleOf = (k, v) => { const [lo, hi, def] = RULES[k], n = Number(v); return v === "" || v == null || !Number.isFinite(n) ? def : Math.round(Math.min(hi, Math.max(lo, n)) * 10) / 10; };
  data.rules = Object.fromEntries(Object.keys(RULES).map((k) => [k, ruleOf(k, (data.rules || {})[k])]));
  const grabCm = () => data.rules.grabM * 100;
  const byId = (id) => data.list.find((g) => g.id === String(id || ""));
  const refresh = () => { try { host() && host().refreshPage(PAGE); } catch { /* ไม่เป็นไร */ } };
  const saved = () => { save("gardens"); refresh(); };
  const log = (p, d) => { try { host() && host().log("props", p, null, d); } catch { /* ไม่เป็นไร */ } };

  // ---------------- โนมในสวน ----------------
  const runs = new Map();    // garden.id -> { list, next: [เวลาที่ตัวใหม่โผล่], target, seen }
  const loose = new Map();   // key -> { g, timer } ตัวที่ตกนอกสวน รอหายไป
  const mounds = new Map();  // garden.id -> [key]
  const near = new Map();    // player.id -> id โนมที่ขึ้นป้าย F อยู่
  let seq = 0;

  // ---------------- v0.4.0 โนมบุกแปลง (Portkey_Farm สั่งผ่าน api.raid) ----------------
  // ยืนกินข้างกระถาง · กด F จับ (เฉพาะคนที่ who อนุญาต) · ขว้างให้ห่างกระถาง safeCm = ไล่สำเร็จ (onChase) · ไม่ทันเวลา = onEat
  // ไม่มีของตก · เก็บเข้ากระเป๋า (G) ไม่ได้ · ถือไว้ = เวลาหยุดนับ · คนถือออกเกม/ปล่อย = กลับไปกินต่อ
  const RAID_MAX = 40;
  const raids = new Map();   // id -> { id, x, y, z, home, pot, area, heading, obj, until, left, safeCm, who, deny, onChase, onEat, held, by }
  let raidSeq = 900000;
  const safe = (fn, ...a) => { try { return typeof fn === "function" ? fn(...a) : undefined; } catch (e) { console.warn(`[${RES}] raid callback: ${e && e.message}`); return undefined; } };
  function raidShow(r) { const was = r.obj; r.obj = put(r, r.area, r.heading, { animation: ANIM.stand }); if (was) setTimeout(() => drop(was), 100); return !!r.obj; }
  function raid(o) {
    o = o || {};
    if (![o.x, o.y, o.z].every((v) => fin(Number(v)))) return { error: "ตำแหน่งไม่ถูกต้อง" };
    if (raids.size >= RAID_MAX) return { error: `มีโนมบุกแปลงพร้อมกันได้ไม่เกิน ${RAID_MAX} ตัว` };
    const x = Number(o.x), y = Number(o.y), z = Number(o.z), f = o.face && fin(Number(o.face.x)) && fin(Number(o.face.y)) ? { x: Number(o.face.x), y: Number(o.face.y) } : null;
    const r = { id: ++raidSeq, x, y, z, home: { x, y, z }, pot: f || { x, y }, area: String(o.area || "Overland"), heading: f ? headingOf({ x, y }, f) : rand(0, 360), obj: null,
      until: Date.now() + clampInt(o.sec, [5, 600], 60) * 1000, left: 0, safeCm: clampInt(o.safeCm, [100, 3000], 400),
      who: o.who, deny: String(o.deny || "ไล่โนมตัวนี้ไม่ได้").slice(0, 80), onChase: o.onChase, onEat: o.onEat, held: false, by: null };
    if (!raidShow(r)) return { error: lastErr() || "สร้างโนมไม่ได้" };
    raids.set(r.id, r); return { id: r.id };
  }
  function raidEnd(id) { const r = raids.get(Number(id)); if (!r) return false; raids.delete(r.id); if (r.obj) drop(r.obj); r.obj = null; return true; }
  const raidAllowed = (r, p) => (typeof r.who === "function" ? !!safe(r.who, p) : true);
  function raidBack(r, now) { r.held = false; r.by = null; Object.assign(r, r.home); r.until = now + Math.max(r.left, 5000); raidShow(r); }
  function raidTick(now) {
    for (const r of [...raids.values()]) {
      if (r.held) { if (!r.by || !busy(r.by) || !online().some((x) => x.id === r.by.id)) raidBack(r, now); continue; }
      if (now >= r.until) { raids.delete(r.id); if (r.obj) drop(r.obj); r.obj = null; safe(r.onEat); }
    }
  }
  function raidGrab(p, r, at) {
    if (r.held || at.areaId !== r.area || dist(at, r) > grabCm() + LAG_CM || Math.abs(at.z - FEET - r.z) > 300) return missed(p, at);
    if (!raidAllowed(r, p)) { toast(p, r.deny, false); return; }
    if (!carry(p, { raid: r.id, bag: false })) return;
    r.held = true; r.by = p; r.left = Math.max(0, r.until - Date.now()); if (r.obj) drop(r.obj); r.obj = null;
    wail(p, "own"); work(p, 30); tell(p, 0);
  }
  function raidLand(p, wild, at, metres, area, heading) {
    const r = raids.get(wild.raid), m = metres.toFixed(1); if (!r) return;
    if (area === r.area && dist(at, r.pot) < r.safeCm) {
      toast(p, `ขว้างไป ${m} เมตร ยังใกล้กระถางเกินไป โนมวิ่งกลับไปกินต่อ`, false);
      return raidBack(r, Date.now());
    }
    raids.delete(r.id);
    const obj = put({ x: at.x, y: at.y, z: at.z }, area, heading, { animation: ANIM.run, motion: { speed: RUN * sizeOf(), heading, followGround: true } });
    if (obj) loose.set(obj.key, { g: obj, timer: setTimeout(() => { loose.delete(obj.key); drop(obj); }, 3000) });
    toast(p, `ขว้างไป ${m} เมตร โนมวิ่งหนีไปแล้ว`);
    safe(r.onChase, p);
  }
  const middle = (g) => { const xs = g.pts.map((p) => p.x), ys = g.pts.map((p) => p.y), c = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }; return { ...c, r: Math.max(...g.pts.map((p) => dist(p, c))) }; };
  const respawn = (g, now) => now + rand(g.respMin, g.respMax) * 1000;

  /** เปลี่ยนตัวที่เห็น: ตัวใหม่มาก่อน ตัวเก่าหายทีหลังนิดเดียว จะได้ไม่กะพริบ */
  function show(g, n, animation, speed) {
    const was = n.obj;
    n.obj = put(n, g.area, n.heading, { animation, ...(speed ? { motion: { speed, heading: n.heading, followGround: true } } : {}) });
    if (was) setTimeout(() => drop(was), 100);
    return !!n.obj;
  }
  function settle(g, n, now) {   // ตำแหน่งตอนนี้ของตัวที่กำลังเดิน
    const L = n.leg; if (!L) return;
    const k = Math.min(1, (now - L.t0) / L.ms);
    n.x = L.a.x + (L.b.x - L.a.x) * k; n.y = L.a.y + (L.b.y - L.a.y) * k;
    const h = heightAt(g, n.x, n.y); if (h !== null) n.z = h;
  }
  function idle(g, n, now, ms) { n.st = "idle"; n.leg = null; n.until = now + ms; show(g, n, ANIM.stand); }
  function go(g, n, now, b, st, hole) {
    const speed = (st === "run" ? RUN : WALK) * sizeOf(), a = { x: n.x, y: n.y }, d = dist(a, b);
    if (d < 5) { n.leg = null; return false; }
    n.st = st; n.hole = hole || null; n.heading = headingOf(a, b); n.leg = { a, b: { x: b.x, y: b.y }, t0: now, ms: (d / speed) * 1000 };
    show(g, n, st === "run" ? ANIM.run : ANIM.walk, speed); return true;
  }
  const spaceCm = () => data.rules.spaceM * 100;
  /** v0.8.0 โนมตัวอื่นที่อยู่ใกล้จุด b ที่สุด (ใช้ที่หมายของตัวที่กำลังเดิน) */
  const others = (g, n) => ((runs.get(g.id) || { list: [] }).list).filter((x) => x !== n && !x.gone).map((x) => (x.leg ? x.leg.b : x));
  const gap = (list, b) => list.reduce((m, x) => Math.min(m, dist(x, b)), Infinity);
  /** v0.8.0 เดินเล่น: สุ่มจุดทั่วสวน (ไกลสุด FAR_CM) เลือกจุดที่ห่างโนมตัวอื่นที่สุด */
  function wander(g, n, now) {
    const list = others(g, n), want = spaceCm(), box = g.pts.reduce((m, p) => ({ x0: Math.min(m.x0, p.x), x1: Math.max(m.x1, p.x), y0: Math.min(m.y0, p.y), y1: Math.max(m.y1, p.y) }), { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity });
    let best = null, bestGap = -1;
    for (let i = 0; i < 16; i++) {
      let b;
      if (i % 2) b = { x: rand(box.x0, box.x1), y: rand(box.y0, box.y1) };   // จุดไหนก็ได้ในสวน
      else { const a = rand(0, Math.PI * 2), r = rand(150, 500); b = { x: n.x + Math.cos(a) * r, y: n.y + Math.sin(a) * r }; }
      const d = dist(n, b); if (d > FAR_CM) b = { x: n.x + ((b.x - n.x) * FAR_CM) / d, y: n.y + ((b.y - n.y) * FAR_CM) / d };
      if (dist(n, b) < 150 || !walkable(g, n, b)) continue;
      const k = want > 0 ? Math.min(gap(list, b), want) : 0;
      if (k > bestGap) { best = b; bestGap = k; if (want <= 0 || k >= want) break; }
    }
    if (best) return go(g, n, now, best, "walk");
    n.until = now + 3000; return false;   // ไม่มีทางเดิน ยืนต่อ
  }
  /** v0.8.0 จำนวนโนมที่อยู่ใกล้รู (ในระยะ spaceM หรืออย่างน้อย 2 ม.) หรือกำลังวิ่งไปรูนั้น */
  const crowd = (g, h, n) => ((runs.get(g.id) || { list: [] }).list).filter((x) => x !== n && !x.gone && (x.hole === h || dist(x, h) < Math.max(200, spaceCm()))).length;
  /** มีคนเฝ้ารูนี้ไหม: ยืนใกล้รูและถึงรูก่อนโนม (d = ระยะจากโนมถึงรู) */
  const camped = (h, d, people) => people.some((p) => { const k = dist(p.at, h); return k < CAMP_CM && k <= d; });
  /** หนีคน: ลงรูที่ใกล้และไม่ต้องวิ่งเข้าหาคน · ไม่มีรูแบบนั้น = วิ่งไปทางที่ห่างคนที่สุด */
  function flee(g, n, now, from, people) {
    const away = (b) => { const d = dist(n, b) || 1, f = dist(n, from) || 1; return ((b.x - n.x) * (n.x - from.x) + (b.y - n.y) * (n.y - from.y)) / (d * f); };
    const hole = g.holes.filter((h) => dist(n, h) < 30 || (!camped(h, dist(n, h), people) && away(h) > -0.3 && walkable(g, n, h))).sort((a, b) => dist(n, a) + 300 * crowd(g, a, n) - (dist(n, b) + 300 * crowd(g, b, n)))[0];   // v0.8.0 รูที่มีโนมแออัด = เหมือนไกลขึ้น 3 ม. ต่อตัว
    n.scared = now;
    if (hole) { if (!go(g, n, now, hole, "run", hole)) hide(g, n, now); return; }
    let best = null;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, b = { x: n.x + Math.cos(a) * 350, y: n.y + Math.sin(a) * 350 }; if ((!best || dist(b, from) > dist(best, from)) && walkable(g, n, b)) best = b; }
    if (best) go(g, n, now, best, "run");
  }
  function remove(g, n) { const r = runs.get(g.id); if (r) r.list = r.list.filter((x) => x !== n); if (n.obj) drop(n.obj); n.obj = null; }
  /** ลงรู: เดี๋ยวโผล่ใหม่จากรูไหนก็ได้ (gone = ตัวที่โดนขว้างกลับมา มีตัวแทนไปแล้ว) */
  function hide(g, n, now) { remove(g, n); const r = runs.get(g.id); if (r && !n.gone) r.next.push(now + rand(3000, 8000)); }
  function spawn(g, r, now, people) {
    const free = g.holes.filter((h) => !camped(h, Infinity, people)), few = Math.min(...free.map((x) => crowd(g, x))), h = pick(free.filter((x) => crowd(g, x) === few));   // v0.8.0 โผล่จากรูที่โนมน้อยที่สุด
    if (!h) { r.next.push(now + 1000); return; }   // v0.5.0 ทุกรูมีคนเฝ้า = รอ
    const n = { id: ++seq, x: h.x, y: h.y, z: h.z, heading: rand(0, 360), obj: null, scared: 0, talk: 0, born: now };
    idle(g, n, now, rand(500, 1500));
    if (!n.obj) { r.next.push(now + 10000); return; }
    r.list.push(n);
  }
  function talk(g, r, now, people) {
    if (now < r.quiet) return;
    const can = r.list.filter((x) => x.st === "walk" && x.leg && !x.gone && now >= x.talk); if (!can.length) return;
    const n = pick(can); n.talk = now + TALK_REST; r.quiet = now + rand(TALK_GAP[0], TALK_GAP[1]);
    for (const { p, at } of people) if (Math.hypot(at.x - n.x, at.y - n.y, at.z - n.z) < CRY_RANGE) send(p, "pkgn:cry", { who: `g${n.id}`, snd: "walk", gain: TALK_GAIN, x: n.x, y: n.y, z: n.z, range: CRY_RANGE });
  }
  function clear(id) {
    const r = runs.get(id); if (!r) return; runs.delete(id);
    for (const n of r.list) if (n.obj) drop(n.obj);
  }
  function step(g, n, now, people) {
    settle(g, n, now);
    const close = people.reduce((m, p) => { const d = Math.abs(p.at.z - FEET - n.z) < 300 ? dist(p.at, n) : Infinity; return d < m.d ? { d, at: p.at } : m; }, { d: Infinity, at: null });
    if (n.leg && now - n.leg.t0 >= n.leg.ms) { const h = n.hole; n.leg = null; if (h) return hide(g, n, now); if (close.d >= SEE_CM || n.gone) return idle(g, n, now, rand(2000, 6000)); n.scared = 0; }
    if (n.gone) {
      if (n.st === "idle" && now >= n.until) { const h = g.holes.slice().sort((a, b) => dist(n, a) - dist(n, b))[0]; if (!go(g, n, now, h, "run", h)) hide(g, n, now); }
      return;
    }
    if (close.d < SEE_CM && now - n.scared > (n.st === "run" ? 1500 : 0)) {
      if (n.st !== "run" || !n.leg || close.d < 180) return flee(g, n, now, close.at, people);
    }
    if (!n.leg && n.st === "run") return idle(g, n, now, 1000);
    if (n.st === "idle" && now >= n.until) wander(g, n, now);
  }
  const fresh = (n, now) => n.born && now - n.born < FRESH_MS;
  // zone = มีโนมอยู่แถวนี้ กด F ตอนเอื้อมไม่ถึงถือว่าคว้าพลาด
  function tell(p, id, g, zone = false) { const v = id || (zone ? -1 : 0); if ((near.get(p.id) || 0) === v) return; if (v) near.set(p.id, v); else near.delete(p.id); send(p, "pkgn:near", { id, zone: !!zone, bag: !!(g && g.bag) }); }

  // ---------------- v0.5.0 คว้าพลาด ----------------
  const misses = new Map();   // player.id -> { until, told, fall }
  const moves = new Map();    // player.id -> [{ t, x, y }] ตำแหน่งย้อนหลังไว้ดูว่ากำลังวิ่งไหม
  function track(p, at, now) { const m = moves.get(p.id) || []; m.push({ t: now, x: at.x, y: at.y, a: at.areaId }); while (m.length > 1 && now - m[0].t > 700) m.shift(); moves.set(p.id, m); }
  function running(p, at) {
    const m = moves.get(p.id), a = m && m[0], s = a ? (Date.now() - a.t) / 1000 : 0; if (!(s >= 0.3) || a.a !== at.areaId) return false;
    const v = dist(a, at) / s; return v > RUN_CM && v < 3000;   // เร็วกว่านี้ = วาร์ป
  }
  const nearAny = (at, now) => [...runs].some(([id, r]) => { const g = byId(id); return g && g.area === at.areaId && r.list.some((n) => dist(at, n) < MISS_CM && Math.abs(at.z - FEET - n.z) < 300); })
    || [...raids.values()].some((r) => !r.held && r.area === at.areaId && dist(at, r) < MISS_CM && Math.abs(at.z - FEET - r.z) < 300);
  /** กดตอนยังจับไม่ได้อยู่: นับใหม่ · กำลังวิ่ง = ล้ม · คืน true = ห้ามจับ */
  function blocked(p, at) {
    const now = Date.now(), m = misses.get(p.id); if (!m || now >= m.until) return false;
    if (m.fall) return true;
    m.until = now + data.rules.missSec * 1000;
    if (running(p, at)) fall(p, m, now);
    return true;
  }
  function missed(p, at) {
    const now = Date.now(), sec = data.rules.missSec; if (!(sec > 0) || !nearAny(at, now)) return;
    const m = misses.get(p.id) || { told: 0 }; m.until = now + sec * 1000; m.fall = false; misses.set(p.id, m);
    if (now - m.told > 30000) { m.told = now; toast(p, "คว้าพลาด รอสักครู่แล้วค่อยคว้าใหม่", false); }
  }
  function fall(p, m, now) {
    m.fall = true; m.until = now + FALL_MS + 500; toast(p, "คว้ารัวเกินไป สะดุดล้ม", false);
    try { if (typeof p.setRagdoll !== "function" || (typeof p.isRagdoll === "function" && p.isRagdoll())) return; p.setRagdoll(true); } catch (e) { return console.warn(`[${RES}] fall: ${e && e.message}`); }
    m.timer = setTimeout(() => up(p), FALL_MS);
  }
  function up(p) { const m = misses.get(p.id); if (!m || !m.timer) return; clearTimeout(m.timer); m.timer = null; try { p.setRagdoll(false); } catch { /* ออกไปแล้ว */ } }
  /** กด F ตอนเอื้อมไม่ถึงโนมตัวไหนเลย */
  function miss(p) { const at = posOf(p); if (!at || busy(p) || pins.has(p.id) || blocked(p, at)) return; missed(p, at); }
  function tick(now = Date.now()) {
    wailing(now);
    const people = data.list.some((g) => g.on) || raids.size ? online().map((p) => ({ p, at: posOf(p) })).filter((x) => x.at) : [], seen = new Map();
    for (const g of data.list) {
      if (!g.on) { clear(g.id); continue; }
      const c = middle(g), here = people.filter((x) => x.at.areaId === g.area && dist(x.at, c) < c.r + NEAR_CM);
      let r = runs.get(g.id);
      if (!here.length) { if (r && now - r.seen > SLEEP_MS) clear(g.id); continue; }
      if (!r) runs.set(g.id, (r = { list: [], next: [], target: Math.round(rand(g.min, g.max)), seen: now, quiet: now + TALK_GAP[0] }));
      r.seen = now;
      while (r.list.filter((n) => !n.gone).length + r.next.length < r.target) r.next.push(now + rand(0, 4000));
      const due = r.next.filter((t) => t <= now); r.next = r.next.filter((t) => t > now);
      for (const _ of due) spawn(g, r, now, here);
      for (const n of [...r.list]) step(g, n, now, here);
      talk(g, r, now, here);
      for (const { p, at } of here) {
        if (busy(p) || pins.has(p.id)) continue;
        for (const n of r.list) { if (fresh(n, now)) continue; const d = dist(at, n); if (d < grabCm() && Math.abs(at.z - FEET - n.z) < 200 && d < (seen.get(p.id) || { d: Infinity }).d) seen.set(p.id, { d, id: n.id, g }); }
      }
    }
    raidTick(now);   // v0.4.0 โนมบุกแปลง
    for (const { p, at } of people) {
      if (busy(p) || pins.has(p.id)) continue;
      for (const r of raids.values()) { if (r.held || at.areaId !== r.area) continue; const d = dist(at, r); if (d < grabCm() && Math.abs(at.z - FEET - r.z) < 200 && d < (seen.get(p.id) || { d: Infinity }).d) seen.set(p.id, { d, id: r.id, g: null }); }
    }
    for (const { p, at } of people) { track(p, at, now); const s = seen.get(p.id); tell(p, s ? s.id : 0, s && s.g, !!s || (!busy(p) && !pins.has(p.id) && nearAny(at, now))); }
  }

  // ---------------- จับ / ขว้าง / เก็บ ----------------
  /** เสียงร้องออกจากตัวคนจับ คนรอบ ๆ 20 เมตรได้ยินด้วย · fly = กำลังลอย { from, v, t, obj } เสียงไปกับตัวโนมแล้วค่อย ๆ เบาลง */
  function cry(p, kind, alone, fly) {
    const ev = (CRIES.find((c) => c[0] === kind) || [])[2]; if (!ev) return true;
    if (ev === "own") {
      const at = posOf(p); if (!at) return false;
      for (const x of alone ? [p] : online()) { const w = posOf(x); if (w && w.areaId === at.areaId && dist(w, at) < CRY_RANGE + (fly ? 6000 : 0)) send(x, "pkgn:cry", { who: p.id, x: at.x, y: at.y, z: at.z, range: CRY_RANGE, ...(fly ? { x: fly.from.x, y: fly.from.y, z: fly.from.z, v: fly.v, t: fly.t } : {}) }); }
      return true;
    }
    try { if (fly) return !!Audio.playSoundOnObject(fly.obj, ev, { duration: Math.min(CRY_SEC, fly.t) }); if (alone) return !!Audio.playSoundForPlayer(p, ev, { duration: CRY_SEC }); return !!Audio.playSoundOnPlayer(p, ev, { range: CRY_RANGE, duration: CRY_SEC }); }
    catch (e) { console.warn(`[${RES}] sound ${ev}: ${e && e.message}`); return false; }
  }
  function grab(p, raw) {
    const id = Number(parse(raw).id), at = posOf(p); if (!at || busy(p) || pins.has(p.id) || blocked(p, at)) return;
    if (raids.has(id)) return raidGrab(p, raids.get(id), at);   // v0.4.0
    for (const g of data.list) {
      const r = runs.get(g.id), n = r && r.list.find((x) => x.id === id); if (!n) continue;
      settle(g, n, Date.now());
      if (at.areaId !== g.area || fresh(n, Date.now()) || dist(at, n) > grabCm() + LAG_CM || Math.abs(at.z - FEET - n.z) > 300) return missed(p, at);
      if (!carry(p, { garden: g.id, bag: g.bag })) return;
      wail(p, g.cry); work(p, 60);
      remove(g, n); if (!n.gone) r.next.push(respawn(g, Date.now()));
      return tell(p, 0);
    }
    missed(p, at);   // ตัวที่กดหนีลงรูไปแล้ว
  }
  // ---- ร้องวนระหว่างอยู่ในมือ: บอกตำแหน่งคนถือให้คนรอบ ๆ เป็นระยะ เสียงจะตามไปและดังตามระยะ ----
  const wails = new Map();   // player.id -> { p, ev, near: id -> คนที่กำลังได้ยิน (เทียบด้วย id เพราะเกมให้ตัวแทนผู้เล่นชิ้นใหม่ได้ทุกครั้งที่ถาม), sound, next }
  function wail(p, kind) { hush(p); const ev = (CRIES.find((c) => c[0] === kind) || [])[2]; if (ev) { wails.set(p.id, { p, ev, near: new Map(), sound: 0, next: 0 }); wailing(Date.now()); } }
  function hush(p, flying) {
    const w = wails.get(p.id); if (!w) return; wails.delete(p.id);
    if (w.sound) { try { Audio.stopSound(w.sound); } catch { /* จบไปแล้ว */ } }
    if (!flying) for (const x of w.near.values()) send(x, "pkgn:cry", { who: p.id, off: true });
  }
  function wailing(now) {
    for (const w of wails.values()) {
      if (now < w.next) continue;
      if (w.ev !== "own") {   // เสียงของเกมเล่นทีละรอบ จบแล้วเล่นใหม่
        w.next = now + CRY_SEC * 1000;
        try { w.sound = Audio.playSoundOnPlayer(w.p, w.ev, { range: CRY_RANGE, duration: CRY_SEC }); } catch (e) { console.warn(`[${RES}] sound ${w.ev}: ${e && e.message}`); }
        continue;
      }
      w.next = now + CRY_MS; const at = posOf(w.p); if (!at) continue;
      const near = new Map(online().filter((x) => { const q = posOf(x); return q && q.areaId === at.areaId && Math.hypot(q.x - at.x, q.y - at.y, q.z - at.z) < CRY_RANGE; }).map((x) => [x.id, x]));
      for (const x of near.values()) send(x, "pkgn:cry", { who: w.p.id, x: at.x, y: at.y, z: at.z, range: CRY_RANGE, loop: true });
      for (const [id, x] of w.near) if (!near.has(id)) send(x, "pkgn:cry", { who: w.p.id, off: true });
      w.near = near;
    }
  }
  /** หลุดมือลอยออกไปแล้ว: ร้องต่อแล้วค่อย ๆ เบาลง */
  const flown = (p, wild, f, obj) => { hush(p, true); const g = wild && !wild.raid ? byId(wild.garden) : { cry: "own" }; if (g) cry(p, g.cry, false, { ...f, obj }); };
  /** โนมที่ขว้างตกพื้นแล้ว */
  function land(p, wild, at, metres, area, heading) {
    if (wild && wild.raid) return raidLand(p, wild, at, metres, area, heading);   // v0.4.0
    const g = byId(wild.garden), n = { id: ++seq, x: at.x, y: at.y, z: at.z, heading, obj: null, scared: 0, gone: true }, m = metres.toFixed(1);
    if (g && g.on && g.area === area && inside(g.pts, at.x, at.y)) {
      toast(p, `ขว้างไป ${m} เมตร ยังไม่พ้นสวน โนมวิ่งกลับลงรู`, false);
      const r = runs.get(g.id); if (!r) return;
      idle(g, n, Date.now(), 700); if (n.obj) r.list.push(n);
      return;
    }
    const obj = put(n, area, heading, { animation: ANIM.stand });
    if (obj) loose.set(obj.key, { g: obj, timer: setTimeout(() => { loose.delete(obj.key); drop(obj); }, 5000) });
    toast(p, `ขว้างไป ${m} เมตร พ้นสวนแล้ว`);
    const b = bag(), items = g && b ? g.items.filter((id) => b.item(id)) : [];
    if (!items.length || Math.random() * 100 >= g.chance) return;
    const id = pick(items), it = b.item(id); let res = null;
    try { res = b.give(p, id, 1); } catch (e) { console.warn(`[${RES}] give ${id}: ${e && e.message}`); }
    if (res && res.ok) toast(p, `โนมทำ${it.label}หล่น เก็บเข้ากระเป๋าแล้ว`);
    else toast(p, `โนมทำ${it.label}หล่น แต่กระเป๋าใส่ไม่ได้`, false);
  }
  function keep(p, wild) {
    if (!wild.bag) return;
    const b = bag(); if (!b) return toast(p, "เปิดกระเป๋าไม่ได้ตอนนี้", false);
    let r = null; try { ensureItem(b); r = b.give(p, ITEM, 1); } catch (e) { console.warn(`[${RES}] give ${ITEM}: ${e && e.message}`); }
    if (!r || !r.ok) return toast(p, (r && r.msg) || "กระเป๋าใส่ไม่ได้", false);
    stow(p); toast(p, "เก็บโนมเข้ากระเป๋าแล้ว");
  }
  function ensureItem(b) { if (typeof b.ensureItem === "function") b.ensureItem(ITEM, { label: "โนม", icon: "🥔", image: `/${RES}/ui/img/gnome.webp`, desc: "จับมาจากสวน เอาไปขายได้", maxStack: 20, weight: 1 }); }

  // ---------------- กองดินที่ปากรู ----------------
  function unmound(id) { for (const k of mounds.get(id) || []) { try { WorldObject.destroy(k); } catch { /* ไม่มีแล้ว */ } } mounds.delete(id); }
  function mound(g) {
    unmound(g.id); if (!g.on || !g.mound) return;
    const keys = []; mounds.set(g.id, keys);
    g.holes.forEach((h, i) => {
      const key = `${RES}-hole-${g.id}-${i}`;
      try { const w = WorldObject.create(key, MOUND, { x: h.x, y: h.y, z: h.z, yaw: (i * 137) % 360, collision: false, streamRange: 15000 }); if (!w) return; keys.push(key); if (g.area !== "Overland" && typeof w.setVirtualWorld === "function") w.setVirtualWorld(0, g.area); }
      catch (e) { console.warn(`[${RES}] hole ${i}: ${e && e.message}`); }
    });
  }
  const reset = (g) => { clear(g.id); mound(g); };

  // ---------------- ปักเขตในเกม ----------------
  const pins = new Map();   // player.id -> { id, name, pts, holes, closed, area, wait }
  const pinSend = (p, k) => send(p, "pkgn:pin", { on: true, name: k.name, pts: k.pts, holes: k.holes, closed: k.closed, wait: !!k.wait });
  function pinEnd(p, back) {
    const k = pins.get(p.id); if (!k) return; pins.delete(p.id); clearTimeout(k.timer);
    send(p, "pkgn:pin", { on: false }); try { host() && host().release(p, back ? PAGE : ""); } catch { /* ไม่เป็นไร */ }
  }
  function pinStart(p, id, name) {
    if (busy(p)) return { error: "ปล่อยโนมในมือก่อน" };
    if (pins.has(p.id)) return null;
    const k = { id, name, pts: [], holes: [], closed: false, area: "" }; pins.set(p.id, k); tell(p, 0);
    try { host() && host().hold(p); } catch { /* ไม่เป็นไร */ }
    pinSend(p, k); return null;
  }
  function pinOp(p, raw) {
    const k = pins.get(p.id), d = parse(raw); if (!k) return;
    if (!can(p, PERM)) return pinEnd(p, false);
    if (d.op === "cancel") { toast(p, "ยกเลิกแล้ว"); return pinEnd(p, true); }
    if (k.wait) return;
    if (d.op === "undo") { if (k.holes.length) k.holes.pop(); else if (k.closed) k.closed = false; else k.pts.pop(); return pinSend(p, k); }
    if (d.op === "save") {
      if (!k.closed) return toast(p, "เดินกลับไปที่มุม 1 แล้วกด G ให้เส้นบรรจบกันก่อน", false);
      if (!k.holes.length) return toast(p, "ปักรูโนมอย่างน้อย 1 รู", false);
      return scan(p, k);
    }
    if (d.op !== "pin") return;
    const at = posOf(p); if (!at) return toast(p, "อ่านตำแหน่งไม่ได้", false);
    if (k.pts.length && at.areaId !== k.area) return toast(p, "ตรงนี้อยู่คนละแผนที่กับมุมแรก", false);
    const feet = at.z - FEET, q = { x: Math.round(at.x), y: Math.round(at.y), z: Math.round(fin(d.z) && Math.abs(d.z - feet) <= 120 ? d.z : feet) };
    if (!k.closed) {
      if (k.pts.length >= 3 && dist(k.pts[0], q) <= CLOSE_CM) {
        if (crosses(k.pts.slice(1), k.pts[0])) return toast(p, "เส้นปิดเขตตัดกับเส้นอื่น ถอนมุมล่าสุดแล้วปักใหม่", false);
        k.closed = true; return pinSend(p, k);
      }
      if (k.pts.length >= MAX_CORNERS) return toast(p, `ปักได้ไม่เกิน ${MAX_CORNERS} มุม`, false);
      if (k.pts.some((a) => dist(a, q) < GAP_CM)) return toast(p, "ใกล้มุมที่ปักไว้แล้วเกินไป", false);
      if (k.pts.some((a) => dist(a, q) > MAX_SPAN)) return toast(p, `สวนกว้างได้ไม่เกิน ${MAX_SPAN / 100} เมตร`, false);
      if (crosses(k.pts, q)) return toast(p, "เส้นตัดกับเส้นที่ปักไว้แล้ว", false);
      k.area = at.areaId; k.pts.push(q); return pinSend(p, k);
    }
    if (!inside(k.pts, q.x, q.y)) return toast(p, "รูต้องอยู่ในเขต", false);
    if (k.holes.length >= MAX_HOLES) return toast(p, `ปักได้ไม่เกิน ${MAX_HOLES} รู`, false);
    if (k.holes.some((a) => dist(a, q) < GAP_CM)) return toast(p, "ใกล้รูที่ปักไว้แล้วเกินไป", false);
    k.holes.push(q); pinSend(p, k);
  }
  /** ให้เครื่องแอดมินวัดความสูงพื้นทั้งสวน แล้วค่อยบันทึก */
  function scan(p, k) {
    const all = [...k.pts, ...k.holes], xs = k.pts.map((q) => q.x), ys = k.pts.map((q) => q.y), zs = all.map((q) => q.z);
    const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, cell = Math.max(100, Math.ceil(Math.max(w, h) / GRID));
    k.wait = { x: x0 - cell, y: y0 - cell, cell, nx: Math.ceil(w / cell) + 3, ny: Math.ceil(h / cell) + 3, top: Math.max(...zs) + 250, low: Math.min(...zs) - 600 };
    k.timer = setTimeout(() => finish(p, k, null), 10000);
    pinSend(p, k); send(p, "pkgn:scan", k.wait);
  }
  function mapped(p, raw) {
    const k = pins.get(p.id), w = k && k.wait, h = parse(raw).h; if (!w) return;
    const ok = Array.isArray(h) && h.length === w.nx * w.ny && h.every((v) => v === null || (fin(v) && v <= w.top + 1 && v >= w.low - 1));
    finish(p, k, ok ? { x: w.x, y: w.y, cell: w.cell, nx: w.nx, ny: w.ny, h: h.map((v) => (v === null ? null : Math.round(v))) } : null);
  }
  function finish(p, k, map) {
    if (pins.get(p.id) !== k) return;
    // วัดได้ไม่ถึงครึ่ง = ใช้ไม่ได้ เดาจากมุมและรูแทน
    if (map && map.h.filter((v) => v !== null).length < map.h.length / 2) map = null;
    let g = byId(k.id); const part = { area: k.area, pts: k.pts, holes: k.holes, map };
    if (g) Object.assign(g, part); else if (data.list.length < MAX_GARDENS) data.list.push((g = clean({ id: k.id, name: k.name, ...part })));
    if (g) { reset(g); log(p, { gnomeGarden: g.name, corners: k.pts.length, holes: k.holes.length }); toast(p, `บันทึก${g.name}แล้ว · ${k.pts.length} มุม ${k.holes.length} รู${map ? "" : " · วัดพื้นไม่ได้ โนมอาจจมหรือลอยบ้าง"}`); }
    save("gardens"); pinEnd(p, true); refresh();
  }

  // ---------------- เมนูแอดมิน ----------------
  function state(p, opts) {
    const b = bag(), all = b && typeof b.items === "function" ? b.items() : [], im = new Map(all.map((x) => [x.id, x]));
    const slim = (x) => ({ id: x.id, label: x.label, icon: x.icon, image: x.image || "", cat: x.category });
    return {
      list: data.list.map((g) => ({ id: g.id, name: g.name, on: g.on, corners: g.pts.length, holes: g.holes.length, min: g.min, max: g.max, respMin: g.respMin, respMax: g.respMax, chance: g.chance, cry: g.cry, bag: g.bag, mound: g.mound, flat: !g.map,
        items: g.items.filter((id) => im.has(id)).map((id) => slim(im.get(id))) })),
      cries: CRIES.map((c) => [c[0], c[1]]), rules: { ...data.rules }, hasBag: !!b, all: opts && opts.all ? all.map(slim) : null, cats: opts && opts.all && b && typeof b.categories === "function" ? b.categories() : null,
    };
  }
  const err = (t) => ({ error: t });
  const one = (fn) => (p, d) => { const g = byId(d.id); return g ? fn(p, d, g) : err("ไม่พบสวนนี้"); };
  const ACTS = {
    add(p, d) {
      const id = String(d.id || ""), name = String(d.name || "").trim().slice(0, 30);
      if (!/^gd[a-z0-9]{4,20}$/.test(id) || byId(id)) return err("สร้างไม่ได้ ลองใหม่อีกครั้ง");
      if (!name) return err("ใส่ชื่อสวนก่อน");
      if (data.list.length >= MAX_GARDENS) return err(`สร้างได้ไม่เกิน ${MAX_GARDENS} สวน`);
      return pinStart(p, id, name);
    },
    edit: one((p, d, g) => pinStart(p, g.id, g.name)),
    set: one((p, d, g) => {
      const k = String(d.k || "");
      if (k === "name") { const v = String(d.v || "").trim().slice(0, 30); if (!v) return err("ใส่ชื่อสวนก่อน"); g.name = v; }
      else if (["on", "bag", "mound"].includes(k)) g[k] = d.v === true;
      else if (Object.prototype.hasOwnProperty.call(NUM, k)) {
        const v = Math.round(Number(d.v)), [lo, hi] = NUM[k]; if (d.v === "" || !Number.isFinite(v) || v < lo || v > hi) return err(`ใส่ได้ ${lo} ถึง ${hi}`);
        g[k] = v;   // ช่องคู่: อีกช่องขยับตามไม่ให้สลับกัน
        if (k === "min") g.max = Math.max(g.max, v); if (k === "max") g.min = Math.min(g.min, v);
        if (k === "respMin") g.respMax = Math.max(g.respMax, v); if (k === "respMax") g.respMin = Math.min(g.respMin, v);
      } else return null;
      if (["min", "max", "on"].includes(k)) clear(g.id); if (["on", "mound"].includes(k)) mound(g);
      saved(); log(p, { gnomeSet: g.name, [k]: g[k] }); return null;
    }),
    rule(p, d) {   // ใช้กับทุกสวนและโนมบุกแปลง
      const k = String(d.k || ""), v = Number(d.v); if (!Object.prototype.hasOwnProperty.call(RULES, k)) return null;
      const [lo, hi] = RULES[k]; if (d.v === "" || !Number.isFinite(v) || v < lo || v > hi) return err(`ใส่ได้ ${lo} ถึง ${hi}`);
      data.rules[k] = ruleOf(k, v); saved(); log(p, { gnomeRule: k, v: data.rules[k] }); return null;
    },
    cry: one((p, d, g) => { if (!CRIES.some((c) => c[0] === d.v)) return err("ไม่พบเสียงนี้"); g.cry = d.v; saved(); return cry(p, g.cry, true) ? null : err("เกมไม่เล่นเสียงนี้ ลองเสียงอื่น"); }),
    // จิ้มรูป = ใส่ / เอาออก
    item: one((p, d, g) => {
      const id = String(d.item || ""), b = bag();
      if (!d.on) g.items = g.items.filter((x) => x !== id);
      else if (!b || !b.item(id)) return err("ไม่พบไอเทมนี้ในกระเป๋า");
      else if (!g.items.includes(id)) { g.items = g.items.filter((x) => b.item(x)); if (g.items.length >= MAX_ITEMS) return err(`ใส่ได้ไม่เกิน ${MAX_ITEMS} อย่าง`); g.items.push(id); }
      saved(); return null;
    }),
    goto: one((p, d, g) => { const h = g.holes[0], at = posOf(p); if (!at || at.areaId !== g.area) return err("สวนนี้อยู่คนละแผนที่ ไปที่แผนที่นั้นก่อน"); try { p.teleport(h.x, h.y, h.z + FEET, { snapToGround: true }); } catch (e) { return err(`ไปไม่ได้: ${e && e.message}`); } return null; }),
    del: one((p, d, g) => { clear(g.id); unmound(g.id); data.list = data.list.filter((x) => x !== g); saved(); log(p, { gnomeDel: g.name }); return `ลบ${g.name}แล้ว`; }),
  };
  function register(h) {
    h.registerPage({ id: PAGE, name: "โนม", resource: RES, script: `/${RES}/ui/admin-page.js?v=${VERSION}`, style: `/${RES}/ui/admin-page.css?v=${VERSION}`, show: (p) => can(p, PERM), state,
      act: (p, type, d) => (!can(p, PERM) ? err("คุณไม่มีสิทธิ์") : Object.prototype.hasOwnProperty.call(ACTS, type) ? ACTS[type](p, d || {}) : null) });
  }

  /** /gnomecheck (ฟอนต์แชทไม่มีไทย) */
  function check(p) {
    const at = posOf(p), b = bag(), out = [`Portkey_Gnome v${VERSION} - gardens ${data.list.length} - bag ${b ? "OK" : "MISSING"}`];
    data.list.forEach((g, i) => {
      const r = runs.get(g.id), c = middle(g), d = at && at.areaId === g.area ? Math.max(0, Math.round((dist(at, c) - c.r) / 100)) : -1, m = g.map ? `${Math.round((100 * g.map.h.filter((v) => v !== null).length) / g.map.h.length)}%` : "none";
      out.push(`#${i + 1} ${g.on ? "ON" : "OFF"} - corners ${g.pts.length}, holes ${g.holes.length}, ground map ${m} - ${d < 0 ? "other map" : inside(g.pts, at.x, at.y) ? "you are INSIDE" : `about ${d} m away`} - gnomes ${r ? `${r.list.length} out, ${r.next.length} waiting, target ${r.target}` : "asleep (nobody near)"}`);
    });
    data.list.forEach((g, i) => { if (runs.get(g.id)) out.push(`#${i + 1} gnomes near each hole: ${g.holes.map((h, j) => `${j + 1}:${crowd(g, h)}`).join(" ")} - keep apart ${data.rules.spaceM} m`); });   // v0.8.0
    out.push(`Catch range ${data.rules.grabM} m - a miss locks catching for ${data.rules.missSec} s - spam while running = fall`);   // v0.5.0
    out.push(`Farm raids: ${raids.size} gnome(s) at pots${[...raids.values()].some((r) => r.held) ? " (one is held)" : ""}`);   // v0.4.0
    if (lastErr()) out.push(`Last error: ${lastErr()}`);
    return out;
  }
  // v0.3.0 ปรับสมดุลเศรษฐกิจ (ดู server/economy.js): ทุกสวนเหลือถุงเงินอย่างเดียว โอกาส 40% · ปิดเก็บเข้ากระเป๋า
  const ECO = { word: "ถุงเงิน", chance: 40 };
  const economy = {
    ready: () => (!bag() ? "Portkey_Bag is not running" : !data.list.length ? "no gnome garden yet" : ""),
    before: () => ({ list: data.list.map((g) => ({ id: g.id, items: [...g.items], chance: g.chance, bag: g.bag })) }),
    apply() {
      const b = bag(), notes = [], label = (id) => String((b.item(id) || {}).label || ""), hit = (id) => label(id).includes(ECO.word);
      const inUse = [...new Set(data.list.flatMap((g) => g.items))].filter(hit);
      const pouch = inUse[0] || (b.items().find((x) => String(x.label || "").includes(ECO.word)) || {}).id || "";
      if (inUse.length > 1) notes.push(`${inUse.length} money pouch items found, using ${pouch}`);
      for (const g of data.list) { g.bag = false; if (pouch) { g.items = [pouch]; g.chance = ECO.chance; } }
      notes.unshift(pouch ? `${data.list.length} garden(s): money pouch only (${pouch}), chance ${ECO.chance}%, keep-in-bag off` : "no item named money pouch, garden prizes were not changed (keep-in-bag off)");
      saved(); flush("gardens"); return { notes, data: { pouch } };
    },
    undo(b) { for (const o of b.list) { const g = byId(o.id); if (g) Object.assign(g, { items: [...o.items], chance: o.chance, bag: o.bag }); } saved(); flush("gardens"); },
  };
  function stop() {
    for (const p of online()) if (pins.has(p.id)) pinEnd(p, false);
    for (const id of [...runs.keys()]) clear(id); for (const id of [...mounds.keys()]) unmound(id);
    for (const x of loose.values()) { clearTimeout(x.timer); drop(x.g); } loose.clear();
    for (const id of [...raids.keys()]) raidEnd(id);
    for (const p of online()) up(p);   // ไม่ทิ้งใครนอนค้าง
    try { host() && host().unregisterPage(PAGE); } catch { /* ไม่เป็นไร */ }
  }
  for (const g of data.list) mound(g);
  return { TICK_MS, tick, grab, miss, flown, wail, hush, land, keep, pinOp, mapped, register, ensureItem, check, stop, economy, raid, raidEnd, raidCount: () => raids.size, leave: (id) => { const k = pins.get(id); if (k) clearTimeout(k.timer); pins.delete(id); near.delete(id); moves.delete(id); const m = misses.get(id); if (m && m.timer) clearTimeout(m.timer); misses.delete(id); } };
};
Object.assign(module.exports, { inside, crosses, heightAt, walkable, clean });
