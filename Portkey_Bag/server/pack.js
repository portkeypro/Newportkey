// =====================================================================
// Portkey_Bag v2.25.0: เป้สะพายหลัง
// - เป้ = ตัวในโลกเกาะกระดูกหลัง (แบบช่อกุหลาบเกาะมือ) คนอื่นเห็นสี · เกาะไม่ได้ = ติดแบบของในมือ (คนอื่นอาจเห็นเป็นสีเทา)
// - เกมไม่บอกว่ากระดูกหันทางไหน: ติดของจิ๋ว 4 ชิ้นให้เครื่องผู้เล่นวัดเอง (client/pack.js) แล้วค่อยวางเป้ตามทิศของตัวคน
//   ค่าที่วัดใช้กับคนนั้นคนเดียวจนออกเกม ไม่จดรวม (กันค่าปลอมจากเครื่องผู้เล่น)
// - ใครสะพายอะไรอยู่ จดในบัญชีกระเป๋า (acct.pack) เข้าใหม่ใส่ให้เอง · ค่าปรับของแอดมินแยกหญิง/ชาย (settings.packAdjust)
// v2.29.0 กระเป๋าสะพายข้าง = 2 ชิ้น (สาย + ตัวกระเป๋า) · สะพายได้ทีละใบ · ค่าปรับแยกจากเป้
// v2.29.1 สายกับตัวกระเป๋าเกาะจุดเดียวกันเสมอ (เดิมหลัง/สะโพก เดินแล้วบิดคนละทาง สายหลุดจากห่วง) · จุดเลือกได้ settings.packOn: เอว / หลัง / สะโพก · ไม่พบจุด = หลัง
// =====================================================================
const PACKS = [{ id: "travel_pack", n: "Backpack", label: "เป้นักเดินทาง", icon: "🎒", desc: "เป้หนังสีน้ำตาลเข้ม หัวเข็มขัดทองเหลือง มีม้วนแผนที่มัดอยู่ด้านบน พร้อมออกผจญภัย", off: "ถอดเป้" },
  { id: "book_satchel", n: "SatchelStrap", bag: "BookSatchel", label: "กระเป๋าตำราเวท", icon: "👜", desc: "กระเป๋าหนังสะพายข้าง ใส่ตำราเวทกับม้วนกระดาษหนังได้พอดี คู่ใจนักเรียนทุกบ้าน", off: "ถอดกระเป๋า" }];
const NEED_MODELS = "1.0.11", KIT_CM = 45, STRAP_TOP = 20.2;   // ยอดสายบ่าสูงจากกลางเป้กี่ ซม. (ขนาด 100%)
const SASH = { top: 26.2, front: 2, bag: [-16.8, 0, -42.4] };   // สายพาด: ยอดสายสูงจากกลางสาย · เลื่อนไปข้างหน้า · ตัวกระเป๋าห่างจากกลางสาย (ขวา หลัง บน)
const ZERO = { up: 0, out: 0, side: 0, tilt: 0, turn: 0, lean: 0, size: 85, bup: 0, bout: 0, bback: 0 };
const LIMIT = { up: 60, out: 60, side: 60, tilt: 180, turn: 180, lean: 180, bup: 30, bout: 30, bback: 30 };
/** คำสั่ง /pack <คำ> <จำนวน> -> [ช่อง, เครื่องหมาย] */
const WORDS = { up: ["up", 1], down: ["up", -1], out: ["out", 1], in: ["out", -1], right: ["side", 1], left: ["side", -1], tilt: ["tilt", 1], turn: ["turn", 1], lean: ["lean", 1] };
/** /pack bag <คำ> <จำนวน>: เลื่อนเฉพาะตัวกระเป๋าข้าง สายอยู่ที่เดิม */
const BAG_WORDS = { up: ["bup", 1], down: ["bup", -1], out: ["bout", 1], in: ["bout", -1], back: ["bback", 1], front: ["bback", -1] };
/** จุดเกาะของกระเป๋าข้าง (/pack on) */
const SPOTS = { waist: "เอว", back: "หลัง", hip: "สะโพก" };
const RAD = Math.PI / 180;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** ก้ม/หัน/ตะแคงของเกม → 3 แกน และกลับ (สูตรเดียวกับ client/holdgizmo.js) */
function axesOf(pitch, yaw, roll) {
  const cp = Math.cos(pitch * RAD), sp = Math.sin(pitch * RAD), cy = Math.cos(yaw * RAD), sy = Math.sin(yaw * RAD), cr = Math.cos(roll * RAD), sr = Math.sin(roll * RAD);
  return [[cp * cy, cp * sy, sp], [sr * sp * cy - cr * sy, sr * sp * sy + cr * cy, -sr * cp], [-(cr * sp * cy + sr * sy), cy * sr - cr * sp * sy, cr * cp]];
}
function anglesOf([x, y, z]) {
  const yaw = Math.atan2(x[1], x[0]), side = [-Math.sin(yaw), Math.cos(yaw), 0];
  return { pitch: Math.atan2(x[2], Math.hypot(x[0], x[1])) / RAD, yaw: yaw / RAD, roll: Math.atan2(dot(z, side), dot(y, side)) / RAD };
}
/** a แล้วตามด้วย b (แถว = แกนของของ) */
const turn = (a, b) => a.map((r) => [0, 1, 2].map((i) => b[0][i] * r[0] + b[1][i] * r[1] + b[2][i] * r[2]));
/** แปลงตำแหน่งและทิศจากกรอบตัวคน [หน้า, ขวา, บน] เป็นกรอบกระดูก · k = [หน้า, ขวา, บน] ของตัวคนเขียนในกรอบกระดูก */
const toBone = (k, at, m, size) => { const p = turn([at], k)[0]; return { pos: { x: p[0], y: p[1], z: p[2] }, m: turn(m, k), size }; };
// โมเดล: +X = ขวาของคน · +Y = ออกจากหลัง · +Z = บน
const WORN = [[0, 1, 0], [-1, 0, 0], [0, 0, 1]];
/** เป้ / สายพาด: ตำแหน่งในกรอบตัวคน วัดจากกระดูกหลัง */
function bodyAt(x, neck, adj) {
  const size = adj.size / 100, top = x.bag ? SASH.top : STRAP_TOP;
  return { at: [(x.bag ? SASH.front : -11) - adj.out, adj.side, neck + 2 - top * size + adj.up], m: turn(axesOf(adj.tilt, adj.turn, adj.lean), WORN), size };
}
/** ตัวกระเป๋าข้าง: ห้อยจากปลายสายพอดี หันหน้าออกทางซ้ายของคน */
function bagAt(b, adj) {
  const off = turn([SASH.bag.map((v) => v * b.size)], b.m)[0];
  return { at: [b.at[0] + off[0] - adj.bback, b.at[1] + off[1] - adj.bout, b.at[2] + off[2] + adj.bup], m: turn(WORN, b.m), size: b.size };
}
/** ของที่ติดตัวแบบ equipProp นับองศาคนละแบบกับของในโลก (rot จากการหาทิศมือของแอดมิน) */
function propAngles(m, rot) {
  if (rot === "b") return anglesOf([0, 1, 2].map((i) => m.map((a) => a[i])));
  const s = { a: [-1, -1, -1], p: [-1, 1, -1], y: [1, -1, 1] }[rot] || [1, 1, 1], h = anglesOf(m);
  return { pitch: h.pitch * s[0], yaw: h.yaw * s[1], roll: h.roll * s[2] };
}
const okAt = (v) => Array.isArray(v) && v.length === 3 && v.every((n) => Number.isFinite(n) && Math.abs(n) <= 80);
const okFrame = (k) => Array.isArray(k) && k.length === 3 && k.every((r) => Array.isArray(r) && r.length === 3 && r.every((v) => Number.isFinite(v) && Math.abs(v) <= 1.01) && Math.abs(Math.hypot(...r) - 1) < 0.03)
  && Math.abs(dot(k[0], k[1])) < 0.05 && Math.abs(dot(k[0], k[2])) < 0.05 && Math.abs(dot(k[1], k[2])) < 0.05;
// วัดไม่ได้: กระดูกหลังของ Unreal ปกติ X = ขึ้นตามหลัง · Y = ด้านหน้า
const GUESS = [[0, 1, 0], [0, 0, 1], [1, 0, 0]];

module.exports = function createPack(d) {
  const { RES, WorldObject, KIT_MESH, HAT_MAT, paint } = d;
  const on = new Map();   // player.id -> { p, pack, area, keys, bone, neck, k, low, k2, lowAt, how, why } (ชั่วคราว · ที่จดถาวรคือ acct.pack)
  let seq = 0;
  const packOf = (id) => PACKS.find((x) => x.id === id) || null;
  const model = (n) => { const f = (k) => `/Game/Portkey/${n}/${k}.${k}`; return { path: f(`SK_${n}`), mat: f(`MI_${n}`), skin: { "Diffuse Map": f(`T_${n}_D`), "Normal Map": f(`T_${n}_N`) } }; };
  const sexOf = (p) => { try { return p.gender === "male" ? "male" : "female"; } catch { return "female"; } };
  /** ค่าปรับของเป้จดที่ชื่อเพศ (แบบเดิม) · ใบอื่นจดแยก "รหัส:เพศ" */
  const adjKey = (x, sex) => (x.bag ? `${x.id}:${sex}` : sex);
  const adjustOf = (x, sex) => ({ ...ZERO, ...(x.bag ? { size: 100 } : {}), ...((d.settings.packAdjust || {})[adjKey(x, sex)] || {}) });
  /** กระเป๋าข้างเกาะจุดไหน (เป้ = หลังเสมอ) */
  const spotOf = (x) => { const v = x.bag && (d.settings.packOn || {})[x.id]; return !x.bag ? "back" : ownWord(SPOTS, v) ? v : "waist"; };
  const drop = (s) => { for (const k of s.keys.splice(0)) { try { WorldObject.destroy(k); } catch { /* หายไปแล้ว */ } } };
  const unprop = (p) => { for (const k of ["pkbag_pack", "pkbag_pack2"]) { try { p.clearProp(k); } catch { /* ออกไปแล้ว */ } } };
  /** เอาออกจากหลัง (ไม่ลบที่จดไว้) */
  function hide(id) { const s = on.get(id); if (!s) return; on.delete(id); drop(s); if (s.how === "prop") unprop(s.p); d.send(s.p, "pkbag:pack", { on: false }); }
  function make(s, name, mesh, more) {
    const key = `${RES}-pack-${++seq}-${name}`, at = d.areaOf(s.p); s.keys.push(key);
    const o = WorldObject.create(key, mesh, { x: at.x, y: at.y, z: at.z, yaw: 0, collision: false, streamRange: 15000, ...more });
    if (!o) throw new Error("create gave nothing");
    if (at.area !== "Overland" && typeof o.setVirtualWorld === "function") o.setVirtualWorld(0, at.area);
    return o;
  }
  /** จุดยึดล่องหนเกาะกระดูก */
  function root(s, bone, name) {
    const r = make(s, name, KIT_MESH, { scale: 0.01, physics: true, massKg: 0.1 });
    if (r.attachTo(s.p, bone) === false) throw new Error(`attach to ${name} refused`);
    return r;
  }
  /** ของจิ๋ว 4 ชิ้น (จุดยึด + 3 แกน) ให้เครื่องผู้เล่นวัดทิศกระดูก */
  function kit(s, bone, name) {
    const r = root(s, bone, name), ids = [Number(r.id)];
    for (const [i, off] of [{ x: KIT_CM, y: 0, z: 0 }, { x: 0, y: KIT_CM, z: 0 }, { x: 0, y: 0, z: KIT_CM }].entries()) {
      const o = make(s, `${name}${i}`, KIT_MESH, { scale: 0.01 }); if (o.attachTo(r, off, { pitch: 0, yaw: 0, roll: 0 }) === false) throw new Error("attach to root refused"); ids.push(Number(o.id));
    }
    return ids;
  }
  /** ชิ้นที่ต้องวาง: [โมเดล, ตำแหน่งในกรอบกระดูก] · ทุกชิ้นเกาะกระดูกเดียวกัน (low = เอว/สะโพก) จึงไม่แยกจากกันตอนเดิน */
  function parts(s, low) {
    const x = s.pack, adj = adjustOf(x, sexOf(s.p)), b = bodyAt(x, s.neck, adj), k = low ? s.k2 : s.k || GUESS, from = low ? s.lowAt : [0, 0, 0];
    const put = (n, g) => [model(n), toBone(k, g.at.map((v, i) => v - from[i]), g.m, g.size)];
    return x.bag ? [put(x.n, b), put(x.bag, bagAt(b, adj))] : [put(x.n, b)];
  }
  /** วางจริง: วัดทิศได้แล้ว = ตัวในโลก · ไม่ได้ = ติดแบบของในมือ */
  function dress(s) {
    if (s.how === "prop") { unprop(s.p); s.how = ""; }
    drop(s); s.area = d.areaOf(s.p).area;
    if (s.k) {
      try {
        const base = root(s, s.k2 ? s.low : s.bone, "base");
        for (const [md, t] of parts(s, !!s.k2)) {
          const o = make(s, "item", md.path, { scale: t.size, material: HAT_MAT });
          paint(o, md.skin);
          if (o.attachTo(base, t.pos, anglesOf(t.m)) === false) throw new Error("attach to root refused");
        }
        s.how = "world"; return;
      } catch (e) { s.why = String(e && e.message); console.warn(`[${RES}] pack: ${s.why}`); }
    }
    drop(s);
    try { for (const [i, [md, t]] of parts(s, false).entries()) s.p.equipProp(md.path, { key: i ? "pkbag_pack2" : "pkbag_pack", socket: s.bone, materials: { 0: md.mat }, offset: { ...t.pos, ...propAngles(t.m, d.rot()), scale: t.size } }); s.how = "prop"; }
    catch (e) { unprop(s.p); s.how = ""; s.why = String(e && e.message); console.warn(`[${RES}] pack prop: ${s.why}`); }
  }
  /** เริ่มสะพาย: ถามเครื่องผู้เล่นก่อนว่ามีกระดูกหลังชื่ออะไร */
  function show(p, pack) {
    const at = spotOf(pack);
    hide(p.id); on.set(p.id, { p, pack, area: "", keys: [], bone: "", neck: 20, k: null, low: "", k2: null, lowAt: null, how: "", why: "waiting" });
    d.send(p, "pkbag:pack", { on: true, ...(at !== "back" ? { at } : {}) });
  }
  /** ให้ตรงกับที่จดไว้ (เข้าเกม / ของหมด) */
  function sync(p) {
    const a = d.acct(p); if (!a.pack) return hide(p.id);
    const pack = packOf(a.pack);
    if (!pack || !(a.items[a.pack] > 0)) { delete a.pack; d.save("players"); return hide(p.id); }
    const s = on.get(p.id); if (!s || s.pack !== pack) show(p, pack);
  }
  function toggle(p, id) {
    const a = d.acct(p), pack = packOf(id); if (!pack || !(a.items[id] > 0)) return false;
    if (a.pack === id) delete a.pack; else a.pack = id;
    d.save("players"); sync(p); return true;
  }
  d.onClient("pkbag:packBone", (p, m) => {
    const s = on.get(p.id); if (!s || !m || s.bone) return;
    if (typeof m.bone !== "string" || !/^[A-Za-z][\w ]{1,39}$/.test(m.bone)) { s.why = "nobone"; return; }
    s.bone = m.bone; const n = Number(m.neck); s.neck = Number.isFinite(n) ? Math.min(60, Math.max(-10, n)) : 20;
    s.low = spotOf(s.pack) !== "back" && typeof m.low === "string" && /^[A-Za-z][\w ]{1,39}$/.test(m.low) ? m.low : "";
    try {
      drop(s); s.area = d.areaOf(p).area;
      const ids = kit(s, s.bone, "back"); let low = null;
      if (s.low) { try { low = kit(s, s.low, "low"); } catch (e) { s.low = ""; console.warn(`[${RES}] ${spotOf(s.pack)} kit: ${e && e.message}`); } }
      s.why = "measuring"; d.send(p, "pkbag:packKit", { ids, ...(low ? { low } : {}) });
    } catch (e) { s.why = String(e && e.message); console.warn(`[${RES}] pack kit: ${s.why}`); dress(s); }
  });
  d.onClient("pkbag:packFrame", (p, m) => {
    const s = on.get(p.id); if (!s || !m || !s.bone || s.k || s.how) return;
    if (okFrame(m.k)) { s.k = m.k; s.why = ""; } else s.why = /^[a-z]{2,12}$/.test(String(m.why)) ? m.why : "odd";
    if (s.k && s.low && okFrame(m.k2) && okAt(m.lowAt)) { s.k2 = m.k2; s.lowAt = m.lowAt; }
    dress(s);
  });
  const WHY = { waiting: "รอเครื่องผู้เล่นตอบ", nobone: "ไม่พบกระดูกหลังในเกม", measuring: "กำลังวัดทิศ (ยืนนิ่งสักครู่)", missing: "ของจิ๋วไม่มาถึงเครื่อง", far: "เกาะหลังไม่ได้ ของจิ๋วไปอยู่ที่อื่น", odd: "วัดทิศแล้วค่าเพี้ยน", still: "ของจิ๋วไม่หมุนตามตัว" };
  const adjText = (x, sex) => { const a = adjustOf(x, sex); return `${x.label} (${sex === "male" ? "ชาย" : "หญิง"}): ขนาด ${a.size}% ขึ้น ${a.up} ออก ${a.out} ขวา ${a.side} · tilt ${a.tilt} turn ${a.turn} lean ${a.lean}${x.bag ? ` · ตัวกระเป๋า ขึ้น ${a.bup} ออก ${a.bout} หลัง ${a.bback}` : ""}`; };
  /** ใบที่คำสั่ง /pack จะปรับ = ใบที่แอดมินสะพายอยู่ (ไม่ได้สะพาย = เป้) */
  const mine = (p) => { const s = on.get(p.id); return s ? s.pack : PACKS[0]; };
  return {
    PACKS, sync, hide,
    /** สร้างไอเท็มครั้งเดียว (แอดมินลบแล้ว = ไม่สร้างซ้ำ) */
    setup() {
      const done = d.settings.packs = d.settings.packs && typeof d.settings.packs === "object" ? d.settings.packs : {};
      for (const x of PACKS) {
        if (done[x.id]) continue;
        if (d.catalog[x.id]) console.warn(`[${RES}] item ${x.id} already exists: left as it is`);
        else if (!d.ensureItem(x.id, { label: x.label, icon: x.icon, image: `shipped/${x.id}.webp`, desc: x.desc, maxStack: 1 })) continue;
        done[x.id] = 1; d.save("settings");
      }
    },
    menu: { list: (p, id) => (packOf(id) ? [{ key: "wear", name: d.acct(p).pack === id ? packOf(id).off : "สะพาย" }] : []), run: (p, id) => toggle(p, id) },
    /** ย้ายแผนที่: สร้างใหม่ที่แผนที่นั้น */
    follow() { for (const s of [...on.values()]) { try { if (s.how === "world" && d.areaOf(s.p).area !== s.area) dress(s); } catch { /* กำลังโหลด รอบหน้าลองใหม่ */ } } },
    stop() { for (const id of [...on.keys()]) hide(id); },
    check(p) {
      let mv = ""; try { mv = d.modelsVersion(); } catch { /* ยังไม่เปิด */ }
      const v = (t) => t.split(".").map(Number).reduce((n, x) => n * 1000 + (x || 0), 0), fresh = !!mv && v(mv) >= v(NEED_MODELS), s = on.get(p.id), gone = PACKS.filter((x) => !d.catalog[x.id]), spot = s && spotOf(s.pack), where = !s ? "" : spot === "back" ? `หลัง (${s.bone})` : s.k2 ? `${SPOTS[spot]} (${s.low})` : `หลัง (${s.bone}) แทน เพราะไม่พบจุด${SPOTS[spot]}`;
      const state = !s ? "ยังไม่ได้สะพาย (คลิกขวาที่เป้หรือกระเป๋าตำราเวท > สะพาย)" : s.how === "world" ? `สะพาย${s.pack.label}อยู่ · เกาะ${where} · แบบคนอื่นเห็นสี` : s.how === "prop" ? `สะพาย${s.pack.label}อยู่ · จุด ${s.bone} · แบบสำรอง คนอื่นอาจเห็นเป็นสีเทา · ${WHY[s.why] || s.why}` : `ยังไม่ขึ้น: ${WHY[s.why] || s.why}`;
      return [
        [`Portkey_Bag v${d.VERSION} · portkey_models ${mv ? `v${mv}` : "ไม่พบ"}${fresh ? " พร้อม" : ` ต้องเป็น ${NEED_MODELS} พิมพ์ restart portkey_models`}`, fresh],
        [gone.length ? `ไม่มีไอเท็ม ${gone.map((x) => x.label).join(", ")} (ถูกลบ)` : `ไอเท็มครบ: ${PACKS.map((x) => d.catalog[x.id].label).join(", ")}`, !gone.length],
        [state, !!s && s.how === "world"], [`ค่าปรับ ${adjText(mine(p), sexOf(p))}`, true],
      ];
    },
    /** /pack <คำ> <จำนวน>: ปรับใบที่สะพายอยู่ ของเพศเดียวกับตัวละครแอดมิน เห็นผลทันทีทุกคน · /pack bag <คำ> <จำนวน> = เฉพาะตัวกระเป๋าข้าง */
    adjust(p, args) {
      const x = mine(p), only = String(args[0] || "").toLowerCase() === "bag", l = only ? args.slice(1) : args, words = only ? (x.bag ? BAG_WORDS : {}) : WORDS;
      const w = String(l[0] || "").toLowerCase(), n = Number(l[1]), sex = sexOf(p), key = adjKey(x, sex), all = d.settings.packAdjust = d.settings.packAdjust && typeof d.settings.packAdjust === "object" ? d.settings.packAdjust : {}, a = adjustOf(x, sex);
      if (w === "on" && !only && x.bag) {
        const to = String(l[1] || "").toLowerCase();
        if (!ownWord(SPOTS, to)) return [[`${x.label}เกาะ${SPOTS[spotOf(x)]}อยู่ · เปลี่ยน: /pack on waist (เอว) · /pack on back (หลัง) · /pack on hip (สะโพก)`, true]];
        d.settings.packOn = { ...(d.settings.packOn && typeof d.settings.packOn === "object" ? d.settings.packOn : {}), [x.id]: to }; d.save("settings");
        for (const s of [...on.values()]) if (s.pack === x) show(s.p, x);   // จุดใหม่ต้องวัดทิศใหม่
        return [[`บันทึกแล้ว ${x.label}เกาะ${SPOTS[to]} ใช้กับทุกคน · ยืนนิ่ง 2-3 วินาทีให้ขึ้นใหม่ แล้วลองเดินดู`, true]];
      }
      if (w === "reset" && !only) delete all[key];
      else if (w === "size" && !only && Number.isFinite(n) && n >= 30 && n <= 200) all[key] = { ...a, size: n };
      else if (ownWord(words, w) && Number.isFinite(n)) { const [f, sg] = words[w], lim = LIMIT[f]; let v = a[f] + sg * n; if (lim === 180) v = ((v + 180) % 360 + 360) % 360 - 180; all[key] = { ...a, [f]: Math.round(Math.max(-lim, Math.min(lim, v)) * 10) / 10 }; }
      else return [[`ปรับ${x.label}: /pack up 2 · down · in (เข้าหาหลัง) · out · left · right (ซม.) · turn 90 · tilt 10 · lean 5 (องศา) · size ${a.size} (%) · reset`, true], ...(x.bag ? [["เลื่อนเฉพาะตัวกระเป๋า: /pack bag up 2 · down · in (ชิดตัว) · out · back · front", true], [`เปลี่ยนจุดเกาะ (ตอนนี้${SPOTS[spotOf(x)]}): /pack on waist · back · hip`, true]] : []), [adjText(x, sex), true]];
      d.save("settings");
      for (const s of on.values()) if (s.how && s.pack === x && sexOf(s.p) === sex) dress(s);
      return [[`บันทึกแล้ว ${adjText(x, sex)}`, true]];
    },
  };
};
const ownWord = (words, w) => Object.prototype.hasOwnProperty.call(words, w);
module.exports.okFrame = okFrame;
module.exports.propAngles = propAngles;
