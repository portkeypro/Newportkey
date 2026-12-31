// =====================================================================
// Portkey_Bag v2.25.0: เป้สะพายหลัง
// - เป้ = ตัวในโลกเกาะกระดูกหลัง (แบบช่อกุหลาบเกาะมือ) คนอื่นเห็นสี · เกาะไม่ได้ = ติดแบบของในมือ (คนอื่นอาจเห็นเป็นสีเทา)
// - เกมไม่บอกว่ากระดูกหันทางไหน: ติดของจิ๋ว 4 ชิ้นให้เครื่องผู้เล่นวัดเอง (client/pack.js) แล้วค่อยวางเป้ตามทิศของตัวคน
//   ค่าที่วัดใช้กับคนนั้นคนเดียวจนออกเกม ไม่จดรวม (กันค่าปลอมจากเครื่องผู้เล่น)
// - ใครสะพายอะไรอยู่ จดในบัญชีกระเป๋า (acct.pack) เข้าใหม่ใส่ให้เอง · ค่าปรับของแอดมินแยกหญิง/ชาย (settings.packAdjust)
// =====================================================================
const PACKS = [{ id: "travel_pack", n: "Backpack", label: "เป้นักเดินทาง", icon: "🎒", desc: "เป้หนังสีน้ำตาลเข้ม หัวเข็มขัดทองเหลือง มีม้วนแผนที่มัดอยู่ด้านบน พร้อมออกผจญภัย" }];
const NEED_MODELS = "1.0.9", KIT_CM = 45, STRAP_TOP = 20.2;   // ยอดสายบ่าสูงจากกลางเป้กี่ ซม. (ขนาด 100%)
const ZERO = { up: 0, out: 0, side: 0, tilt: 0, turn: 0, lean: 0, size: 85 };
const LIMIT = { up: 60, out: 60, side: 60, tilt: 180, turn: 180, lean: 180 };
/** คำสั่ง /pack <คำ> <จำนวน> -> [ช่อง, เครื่องหมาย] */
const WORDS = { up: ["up", 1], down: ["up", -1], out: ["out", 1], in: ["out", -1], right: ["side", 1], left: ["side", -1], tilt: ["tilt", 1], turn: ["turn", 1], lean: ["lean", 1] };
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
/** k = [หน้า, ขวา, บน] ของตัวคน เขียนในกรอบกระดูก · คืนตำแหน่งและทิศของเป้ในกรอบกระดูก
 *  โมเดล: +X = ขวาของคน · +Y = ออกจากหลัง · +Z = บน · 0,0,0 = แผ่นที่แนบหลัง */
function place(k, neck, adj) {
  const [fwd, right, up] = k, size = adj.size / 100, at = { out: 11 + adj.out, side: adj.side, up: neck + 2 - STRAP_TOP * size + adj.up };
  const pos = [0, 1, 2].map((i) => -fwd[i] * at.out + right[i] * at.side + up[i] * at.up), base = [right, fwd.map((v) => -v), up];
  const m = axesOf(adj.tilt, adj.turn, adj.lean).map((r) => [0, 1, 2].map((i) => base[0][i] * r[0] + base[1][i] * r[1] + base[2][i] * r[2]));
  return { pos: { x: pos[0], y: pos[1], z: pos[2] }, m, size };
}
/** ของที่ติดตัวแบบ equipProp นับองศาคนละแบบกับของในโลก (rot จากการหาทิศมือของแอดมิน) */
function propAngles(m, rot) {
  if (rot === "b") return anglesOf([0, 1, 2].map((i) => m.map((a) => a[i])));
  const s = { a: [-1, -1, -1], p: [-1, 1, -1], y: [1, -1, 1] }[rot] || [1, 1, 1], h = anglesOf(m);
  return { pitch: h.pitch * s[0], yaw: h.yaw * s[1], roll: h.roll * s[2] };
}
const okFrame = (k) => Array.isArray(k) && k.length === 3 && k.every((r) => Array.isArray(r) && r.length === 3 && r.every((v) => Number.isFinite(v) && Math.abs(v) <= 1.01) && Math.abs(Math.hypot(...r) - 1) < 0.03)
  && Math.abs(dot(k[0], k[1])) < 0.05 && Math.abs(dot(k[0], k[2])) < 0.05 && Math.abs(dot(k[1], k[2])) < 0.05;
// วัดไม่ได้: กระดูกหลังของ Unreal ปกติ X = ขึ้นตามหลัง · Y = ด้านหน้า
const GUESS = [[0, 1, 0], [0, 0, 1], [1, 0, 0]];

module.exports = function createPack(d) {
  const { RES, WorldObject, KIT_MESH, HAT_MAT } = d;
  const on = new Map();   // player.id -> { p, pack, area, keys, bone, neck, k, how, why } (ชั่วคราว · ที่จดถาวรคือ acct.pack)
  let seq = 0;
  const packOf = (id) => PACKS.find((x) => x.id === id) || null;
  const model = (x) => { const f = (k) => `/Game/Portkey/${x.n}/${k}.${k}`; return { path: f(`SK_${x.n}`), mat: f(`MI_${x.n}`), skin: { "Diffuse Map": f(`T_${x.n}_D`), "Normal Map": f(`T_${x.n}_N`) } }; };
  const sexOf = (p) => { try { return p.gender === "male" ? "male" : "female"; } catch { return "female"; } };
  const adjustOf = (sex) => ({ ...ZERO, ...((d.settings.packAdjust || {})[sex] || {}) });
  const drop = (s) => { for (const k of s.keys.splice(0)) { try { WorldObject.destroy(k); } catch { /* หายไปแล้ว */ } } };
  const unprop = (p) => { try { p.clearProp("pkbag_pack"); } catch { /* ออกไปแล้ว */ } };
  /** เอาออกจากหลัง (ไม่ลบที่จดไว้) */
  function hide(id) { const s = on.get(id); if (!s) return; on.delete(id); drop(s); if (s.how === "prop") unprop(s.p); d.send(s.p, "pkbag:pack", { on: false }); }
  function make(s, name, mesh, more) {
    const key = `${RES}-pack-${++seq}-${name}`, at = d.areaOf(s.p); s.keys.push(key);
    const o = WorldObject.create(key, mesh, { x: at.x, y: at.y, z: at.z, yaw: 0, collision: false, streamRange: 15000, ...more });
    if (!o) throw new Error("create gave nothing");
    if (at.area !== "Overland" && typeof o.setVirtualWorld === "function") o.setVirtualWorld(0, at.area);
    return o;
  }
  function root(s) {
    drop(s); s.area = d.areaOf(s.p).area;
    const r = make(s, "root", KIT_MESH, { scale: 0.01, physics: true, massKg: 0.1 });
    if (r.attachTo(s.p, s.bone) === false) throw new Error("attach to the back refused");
    return r;
  }
  /** วางเป้จริง: วัดทิศได้แล้ว = ตัวในโลก · ไม่ได้ = ติดแบบของในมือ */
  function dress(s) {
    const md = model(s.pack), adj = adjustOf(sexOf(s.p)), t = place(s.k || GUESS, s.neck, adj);
    if (s.how === "prop") { unprop(s.p); s.how = ""; }
    if (s.k) {
      try {
        const r = root(s), o = make(s, "item", md.path, { scale: t.size, material: HAT_MAT });
        for (const [n, tex] of Object.entries(md.skin)) if (o.setMaterialParam(0, n, tex) === false) throw new Error(`${n} refused`);
        if (o.attachTo(r, t.pos, anglesOf(t.m)) === false) throw new Error("attach to root refused");
        s.how = "world"; return;
      } catch (e) { s.why = String(e && e.message); console.warn(`[${RES}] pack: ${s.why}`); }
    }
    drop(s);
    try { s.p.equipProp(md.path, { key: "pkbag_pack", socket: s.bone, materials: { 0: md.mat }, offset: { ...t.pos, ...propAngles(t.m, d.rot()), scale: t.size } }); s.how = "prop"; }
    catch (e) { s.how = ""; s.why = String(e && e.message); console.warn(`[${RES}] pack prop: ${s.why}`); }
  }
  /** เริ่มสะพาย: ถามเครื่องผู้เล่นก่อนว่ามีกระดูกหลังชื่ออะไร */
  function show(p, pack) {
    hide(p.id); on.set(p.id, { p, pack, area: "", keys: [], bone: "", neck: 20, k: null, how: "", why: "waiting" });
    d.send(p, "pkbag:pack", { on: true });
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
    try {
      const r = root(s), ids = [Number(r.id)];
      for (const [i, off] of [{ x: KIT_CM, y: 0, z: 0 }, { x: 0, y: KIT_CM, z: 0 }, { x: 0, y: 0, z: KIT_CM }].entries()) {
        const o = make(s, `axis${i}`, KIT_MESH, { scale: 0.01 }); if (o.attachTo(r, off, { pitch: 0, yaw: 0, roll: 0 }) === false) throw new Error("attach to root refused"); ids.push(Number(o.id));
      }
      s.why = "measuring"; d.send(p, "pkbag:packKit", { ids });
    } catch (e) { s.why = String(e && e.message); console.warn(`[${RES}] pack kit: ${s.why}`); dress(s); }
  });
  d.onClient("pkbag:packFrame", (p, m) => {
    const s = on.get(p.id); if (!s || !m || !s.bone || s.k || s.how) return;
    if (okFrame(m.k)) { s.k = m.k; s.why = ""; } else s.why = /^[a-z]{2,12}$/.test(String(m.why)) ? m.why : "odd";
    dress(s);
  });
  const WHY = { waiting: "รอเครื่องผู้เล่นตอบ", nobone: "ไม่พบกระดูกหลังในเกม", measuring: "กำลังวัดทิศ (ยืนนิ่งสักครู่)", missing: "ของจิ๋วไม่มาถึงเครื่อง", far: "เกาะหลังไม่ได้ ของจิ๋วไปอยู่ที่อื่น", odd: "วัดทิศแล้วค่าเพี้ยน", still: "ของจิ๋วไม่หมุนตามตัว" };
  const adjText = (sex) => { const a = adjustOf(sex); return `${sex === "male" ? "ชาย" : "หญิง"}: ขนาด ${a.size}% ขึ้น ${a.up} ออก ${a.out} ขวา ${a.side} · tilt ${a.tilt} turn ${a.turn} lean ${a.lean}`; };
  return {
    PACKS, model, sync, hide, place, anglesOf,
    /** สร้างไอเท็มครั้งเดียว (แอดมินลบแล้ว = ไม่สร้างซ้ำ) */
    setup() {
      const done = d.settings.packs = d.settings.packs && typeof d.settings.packs === "object" ? d.settings.packs : {};
      for (const x of PACKS) {
        if (done[x.id]) continue;
        if (d.catalog[x.id]) console.warn(`[${RES}] item ${x.id} already exists: left as it is`);
        else if (!d.ensureItem(x.id, { label: x.label, icon: x.icon, image: `img/items/${x.id}.webp`, desc: x.desc, maxStack: 1 })) continue;
        done[x.id] = 1; d.save("settings");
      }
    },
    menu: { list: (p, id) => (packOf(id) ? [{ key: "wear", name: d.acct(p).pack === id ? "ถอดเป้" : "สะพาย" }] : []), run: (p, id) => toggle(p, id) },
    /** ย้ายแผนที่: สร้างใหม่ที่แผนที่นั้น */
    follow() { for (const s of [...on.values()]) { try { if (s.how === "world" && d.areaOf(s.p).area !== s.area) dress(s); } catch { /* กำลังโหลด รอบหน้าลองใหม่ */ } } },
    stop() { for (const id of [...on.keys()]) hide(id); },
    check(p) {
      let mv = ""; try { mv = d.modelsVersion(); } catch { /* ยังไม่เปิด */ }
      const v = (t) => t.split(".").map(Number).reduce((n, x) => n * 1000 + (x || 0), 0), fresh = !!mv && v(mv) >= v(NEED_MODELS), s = on.get(p.id), x = PACKS[0], has = !!d.catalog[x.id];
      const state = !s ? "ยังไม่ได้สะพาย (คลิกขวาที่เป้ในกระเป๋า > สะพาย)" : s.how === "world" ? `สะพายอยู่ · จุด ${s.bone} · แบบคนอื่นเห็นสี` : s.how === "prop" ? `สะพายอยู่ · จุด ${s.bone} · แบบสำรอง คนอื่นอาจเห็นเป็นสีเทา · ${WHY[s.why] || s.why}` : `ยังไม่ขึ้น: ${WHY[s.why] || s.why}`;
      return [
        [`Portkey_Bag v${d.VERSION} · portkey_models ${mv ? `v${mv}` : "ไม่พบ"}${fresh ? " พร้อม" : ` ต้องเป็น ${NEED_MODELS} พิมพ์ restart portkey_models`}`, fresh],
        [has ? `ไอเท็ม ${d.catalog[x.id].label}: มีแล้ว (รหัส ${x.id})` : `ไม่มีไอเท็ม ${x.label} (ถูกลบ)`, has],
        [state, !!s && s.how === "world"], [`ค่าปรับ ${adjText(sexOf(p))}`, true],
      ];
    },
    /** /pack <คำ> <จำนวน>: ปรับเป้ของเพศเดียวกับตัวละครแอดมิน เห็นผลทันทีทุกคน */
    adjust(p, args) {
      const w = String(args[0] || "").toLowerCase(), n = Number(args[1]), sex = sexOf(p), all = d.settings.packAdjust = d.settings.packAdjust && typeof d.settings.packAdjust === "object" ? d.settings.packAdjust : {}, a = adjustOf(sex);
      if (w === "reset") delete all[sex];
      else if (w === "size" && Number.isFinite(n) && n >= 30 && n <= 200) all[sex] = { ...a, size: n };
      else if (ownWord(w) && Number.isFinite(n)) { const [f, sg] = WORDS[w], lim = LIMIT[f]; let v = a[f] + sg * n; if (lim === 180) v = ((v + 180) % 360 + 360) % 360 - 180; all[sex] = { ...a, [f]: Math.round(Math.max(-lim, Math.min(lim, v)) * 10) / 10 }; }
      else return [["ปรับเป้: /pack up 2 · down · in (เข้าหาหลัง) · out · left · right (ซม.) · turn 90 · tilt 10 · lean 5 (องศา) · size 85 (%) · reset", true], [adjText(sex), true]];
      d.save("settings");
      for (const s of on.values()) if (s.how && sexOf(s.p) === sex) dress(s);
      return [[`บันทึกแล้ว ${adjText(sex)}`, true]];
    },
  };
};
const ownWord = (w) => Object.prototype.hasOwnProperty.call(WORDS, w);
