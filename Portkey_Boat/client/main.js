// =====================================================================
// Portkey_Boat (ฝั่งผู้เล่น)  v0.7.0 — ⛵ พาเด็กใหม่ไปโรงเรียน
// รายการแนะนำ 2 หน้า (ฟังปุ่มที่ต้องลองกด) ใต้ช่องแชท · หิ่งห้อยตามทางที่แอดมินบันทึก (เห็นคนเดียว) ไม่มี = แสงทองของเกม ไม่ได้ = ป้ายบอกระยะ
// ป้าย F ที่ท่าเรือ · บนเรือ: เสียงน้ำ ท้องฟ้ากลางคืน ข้อความต้อนรับ · ทำครบ: ข้อความไล่ขึ้น
// =====================================================================
(() => {
try {
  const RES = "Portkey_Boat", VERSION = "0.7.0", URL = `fw://resources/${RES}/ui/hud.html`;
  const parse = (p) => { if (typeof p !== "string") return p || {}; try { return JSON.parse(p) || {}; } catch { return {}; } };
  const warn = (what, e) => { try { console.warn(`[${RES}] ${what}: ${e && e.message ? e.message : e}`); } catch { /* ไม่เป็นไร */ } };
  const safe = (what, fn, d) => { try { return fn(); } catch (e) { warn(what, e); return d; } };
  const quiet = (fn, d) => { try { return fn(); } catch { return d; } };
  const on = (ev, fn) => Events.on(ev, (raw) => { safe(ev, () => fn(parse(raw))); });
  const toServer = (ev, d) => safe(ev, () => Events.emitServer(ev, JSON.stringify(d || {})));
  const heard = (ev) => quiet(() => Events.listenerCount(ev) > 0, false);
  const notify = (text, ok = true) => { if (heard("portkey:note")) { quiet(() => Events.emit("portkey:note", JSON.stringify({ res: RES, text, ok }))); return; } quiet(() => Game.notify(text)); };
  const myPos = () => { const p = quiet(() => LocalPlayer.getPosition(), null); return p && Number.isFinite(p.x) ? p : null; };
  const d3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  let hudHid = false, otherUi = false, otherUiAt = 0;
  const busy = () => { if (otherUi && Date.now() - otherUiAt > 60000) otherUi = false; return otherUi; };

  // ---------------- หน้าจอ ----------------
  let hud = null, ready = false, queue = [], audioOk = null;
  function open() {
    if (hud !== null) return;
    const id = safe("createView", () => Web.createView(URL, { focus: false, zIndex: 35 }), null);
    if (id === null || id === undefined || (typeof id === "number" && id < 0)) return;
    hud = id; ready = false;
    Web.on(id, "bo:ready", () => { if (hud !== id) return; ready = true; const q = queue; queue = []; for (const [ev, d] of q) ui(ev, d); if (hudHid) quiet(() => Web.hideView(id)); });
    Web.on(id, "bo:audio", (d) => { audioOk = !!parse(d).ok; });
    Web.on(id, "bo:gsnd", (d) => { try { Events.emit("portkey:gsnd", typeof d === "string" ? d : JSON.stringify(d || {})); } catch { /* ไม่มี Portkey_Effects */ } });   // v0.5.0 📍
  }
  function ui(ev, d) { open(); if (hud !== null && ready) safe(ev, () => Web.emit(hud, ev, d || {})); else if (queue.length < 30) queue.push([ev, d]); }
  on("portkey:hudHide", (h) => { hudHid = h === true || h === "true"; if (hud !== null) quiet(() => (hudHid ? Web.hideView(hud) : Web.showView(hud))); });
  Events.on("portkey:uiOpen", (v) => { otherUi = !!v && v !== "false"; otherUiAt = Date.now(); });

  // ---------------- ป้าย F ----------------
  let spots = {}, near = null, shown = false, shownKey = "";
  const hub = () => heard("portkey:fShow");
  on("pkboat:spots", (d) => { spots = d; });
  function spotTick() {
    const me = myPos(); near = null;
    if (me && !busy()) for (const k of ["boat"]) { const s = spots[k]; if (!s) continue; const d = s.r >= 99 ? 0 : d3(me, s); if (d <= s.r * 100 && (!near || d < near.d)) near = { what: k, x: s.r >= 99 ? me.x : s.x, y: s.r >= 99 ? me.y : s.y, z: s.r >= 99 ? me.z : s.z, d, text: s.text }; }
    if (hub()) {
      if (shownKey) { shownKey = ""; ui("bo:prompt", { on: false }); }
      if (near) quiet(() => Events.emit("portkey:fShow", JSON.stringify({ res: RES, id: `${RES}.${near.what}`, x: near.x, y: near.y, z: near.z, d: near.d, name: near.text, text: "{ชื่อ}", zCm: 60 })));
      else if (shown) quiet(() => Events.emit("portkey:fShow", JSON.stringify({ res: RES, off: true })));
      shown = !!near; return;
    }
    const k = near ? near.what + near.text : ""; if (k !== shownKey) { shownKey = k; ui("bo:prompt", near ? { on: true, text: near.text } : { on: false }); }
  }
  let pressAt = 0;
  function press(what) { if (!near || near.what !== what || Date.now() - pressAt < 500) return; pressAt = Date.now(); toServer("pkboat:press", { what }); }
  Events.on("portkey:fPress", (id) => { for (const k of ["boat"]) if (id === `${RES}.${k}`) press(k); });
  safe("bind f", () => Key.bind("f", "down", () => { if (!hub() && near) press(near.what); }));

  // ---------------- รายการแนะนำ ----------------
  let list = null, held = {}, bound = [], skipAt = 0, showT = null;
  const unbind = () => { for (const [k, fn] of bound) quiet(() => Key.unbind(k, "down", fn)); bound = []; };
  const bind = (k, fn) => { if (safe(`bind ${k}`, () => { Key.bind(k, "down", fn); return true; }, false)) bound.push([k, fn]); };
  const todo = (id) => !!(list && list.on && list.page === 1 && list.items.some((x) => x.id === id && !x.ok));
  function tap(x, k) {
    if (!todo(x.id)) return; const need = x.key.toLowerCase().split(" "), h = (held[x.id] = held[x.id] || {}); h[k] = true;
    if (need.every((n) => h[n])) toServer("pkboat:key", { id: x.id });
  }
  function skip() {
    if (!list || !list.on || list.page !== 1) return;
    if (Date.now() - skipAt < 4000) { skipAt = 0; toServer("pkboat:skipList"); return; }
    skipAt = Date.now(); ui("bo:skip", { sure: true }); setTimeout(() => { if (skipAt && Date.now() - skipAt >= 4000) { skipAt = 0; ui("bo:skip", {}); } }, 4100);
  }
  function wire() {
    unbind(); if (!list || !list.on || list.page !== 1) return;
    for (const x of list.items) if (!x.ok) for (const k of String(x.key || "").toLowerCase().split(" ").filter(Boolean)) bind(k, () => tap(x, k));
    bind("backspace", skip);
  }
  on("pkboat:list", (d) => {
    clearTimeout(showT); showT = null;
    if (d.preview) { ui("bo:list", { ...d, fresh: true }); showT = setTimeout(() => { showT = null; ui("bo:list", list && list.on ? { ...list, fresh: true } : { on: false }); }, 20000); return; }
    list = d; wire(); ui("bo:list", d); spread(!!d.on);
  });
  // เปิดช่องแชท = ข้อพิมพ์ข้อความ (แชทย้ายไปปุ่มอื่นได้)
  Events.on("portkey:chatOpen", (v) => { if ((v === true || v === "true") && todo("chat")) toServer("pkboat:key", { id: "chat" }); });
  // บัตรนักเรียนของตัวเองขึ้นจอ (ข้อความเดียวกับที่ Portkey_studenid ได้รับ)
  on("pksid:show", (d) => { if (d.mode === "own" && !d.preview && list && list.on) toServer("pkboat:card"); });
  // ทำครบ: รอปิดหน้าต่างอื่นก่อน (ซื้อไม้เสร็จยังอยู่ในหน้าร้าน)
  let finale = null;
  on("pkboat:finale", (d) => { if (!d.preview) { list = null; unbind(); } finale = d; });
  function finaleTick() { if (!finale || busy()) return; const d = finale; finale = null; clearTimeout(showT); ui("bo:finale", d); spread(false); }

  // ตำแหน่ง: ใต้ช่องแชท (พิกัดบนจอสูง 1080) · มีปาร์ตี้ = หลบไปขวาของรายชื่อ
  const ME = "Portkey_Boat", CHAT_H = 276, OWL = 162;
  let chat = { x: 20, y: 42 }, owl = false, party = false, wide = false;
  const put = () => ui("bo:place", { x: party ? Math.max(238, chat.x) : chat.x, y: Math.min(chat.y + (owl ? OWL : 0) + CHAT_H + 12, 560) });
  /** ป้ายแจ้งเตือนกลางก็อยู่ใต้แชท: ระหว่างมีรายการ บอกให้ขึ้นทางขวาของรายการแทน (ไม่ทับกัน) */
  function spread(v, again) { if (v === wide && !again) return; wide = v; quiet(() => Events.emit("portkey:chatPos", JSON.stringify({ x: v ? (party ? 238 : chat.x) + 480 : chat.x, y: chat.y, by: ME }))); }
  on("portkey:chatPos", (d) => { if (d.by === ME || !Number.isFinite(Number(d.x)) || !Number.isFinite(Number(d.y))) return; chat = { x: Number(d.x), y: Number(d.y) }; put(); if (wide) setTimeout(() => { if (wide) spread(true, true); }, 50); });
  Events.on("portkey:owl", (v) => { owl = v === true || v === "true"; put(); });
  on("pkparty:state", (d) => { const v = !!(d.party && !(d.cfg && d.cfg.barOn === false)); if (v === party) return; party = v; put(); if (wide) spread(true, true); });

  // ---------------- บนเรือ ----------------
  let riding = false, dark = false;
  on("pkboat:snds", (d) => ui("bo:snds", d));   // v0.5.0 📍 เสียงที่แอดมินเลือก
  on("pkboat:flash", () => ui("bo:flash"));
  on("pkboat:title", (d) => ui("bo:title", d));
  on("pkboat:ride", (d) => {
    riding = !!d.on; if (riding) endTrail(); hint(); ui("bo:water", { on: riding });
    if (riding) { if (d.night && !dark) { dark = true; safe("night", () => World.setLocalOverride({ hour: 22, minute: 0, weather: "Clear" })); } }
    else if (dark) { dark = false; safe("day", () => World.clearLocalOverride()); }
  });

  // ---------------- แสงทองนำทาง ----------------
  const GOAL = "pkboat-goal", NEAR_CM = 500, LEG_CM = 900, BACK_CM = 2000;
  let trail = null;
  const hint = () => ui("bo:hint", trail && !trail.rest && !riding ? { on: true, text: trail.mode === "sign" ? `ตามป้ายไป${trail.label}` : trail.hint } : { on: false });
  function dim() { quiet(() => Blips.stopGuide()); quiet(() => Blips.clearRoute()); quiet(() => Blips.remove(GOAL)); }
  function endTrail() { if (!trail) return; trail = null; flyFade(); dim(); hint(); }
  const mark = (q, sign) => Blips.setMarker(GOAL, q.x, q.y, q.z, undefined, trail.label, !!sign, !!sign);
  function light() { trail.askAt = Date.now(); trail.seen = false; safe("guide", () => Blips.startGuide({ duration: 30 }), false); }
  function toSign() { trail.mode = "sign"; dim(); safe("sign", () => mark(trail.pts[trail.i], true)); hint(); toServer("pkboat:trail", { mode: "sign", id: trail.id }); }
  /** เริ่มนำไปจุดที่ trail.i */
  function leg() {
    trail.rest = false; trail.fail = 0; if (flyStart()) return hint();
    if (trail.mode === "sign") { safe("sign", () => mark(trail.pts[trail.i], true)); return hint(); }
    if (safe("route", () => { mark(trail.pts[trail.i], false); return Blips.setRoute(GOAL, trail.label); }, false) !== true || typeof Blips.startGuide !== "function") return toSign();
    light(); return hint();
  }
  on("pkboat:guide", (d) => {
    endTrail(); if (d.off) return; const goal = { x: d.x, y: d.y, z: d.z };
    const t = trail = { id: d.id, goal, label: String(d.label || ""), hint: String(d.hint || ""), pts: [...(d.via || []), goal], i: 0, mode: "gold", walk: Array.isArray(d.walk) && d.walk.length > 1 ? d.walk.map(([x, y, z]) => ({ x, y, z })) : null, fx: String(d.fx || ""), until: d.ttl ? Date.now() + d.ttl : 0, askAt: 0, seen: false, fail: 0, told: false, rest: false };
    setTimeout(() => {   // รอวาร์ปขึ้นฝั่งเสร็จก่อน · เริ่มจากจุดระหว่างทางที่ใกล้ตัวที่สุด (เข้าเกมใหม่กลางทาง)
      if (trail !== t) return; const me = myPos(); if (me) t.pts.forEach((q, i) => { if (d3(me, q) < d3(me, t.pts[t.i])) t.i = i; }); leg();
    }, 2500);
  });

  // ---------------- หิ่งห้อย: ขึ้นทั้งเส้น เดินผ่านดวงไหนดวงนั้นหาย (Shapes / Fx.spawn = เห็นเฉพาะเครื่องนี้) ----------------
  const FLY_FAR = 15000, FLY_LOST = 4000, FLY_END = 250;
  const CORE = { r: 9, g: 5.2, b: 0.9 }, HALO = { r: 3, g: 1.6, b: 0.25 };
  let fly = null, old = [];
  /** จุดบนเส้นที่ใกล้ p ที่สุด · ช่วง lo..hi ซม. */
  function lineAt(pts, p, cum, lo = 0, hi = Infinity) {
    const out = { d: Infinity, s: 0, i: 0, q: pts[0] }; let s = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], L = cum ? cum[i + 1] - cum[i] : d3(a, b), s0 = s; s += L; if (s < lo || s0 > hi) continue;
      const f = L ? Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y) + (p.z - a.z) * (b.z - a.z)) / (L * L))) : 0, q = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f }, d = d3(p, q);
      if (d < out.d) Object.assign(out, { d, s: s0 + L * f, i, q });
    }
    return out;
  }
  const dotKey = (x, h) => `pkboat-fly:${x.id}${h ? ":h" : ""}`;
  const spot = (x, t) => ({ x: x.x + Math.sin(t * 0.9 + x.p) * 12, y: x.y + Math.cos(t * 0.7 + x.p * 2) * 12, z: x.z + Math.sin(t * 1.3 + x.p * 3) * 14 });
  let flyId = 0;
  function lightUp(x) {
    if (fly.fx) { const h = quiet(() => Fx.spawn(fly.fx, x.x, x.y, x.z, { scale: 1 }), 0); if (h) { x.h = h; return; } fly.fx = ""; fly.bad = true; }   // เอฟเฟกต์โหลดไม่ได้ = ดวงทองแทน
    x.h = 0; const center = spot(x, Date.now() / 1000), o = { type: "sphere", center, color: null, segments: 12 };
    x.lit = safe("fly", () => { Shapes.create(dotKey(x), { ...o, radius: 2.6, fill: { ...CORE, a: 1 } }); Shapes.create(dotKey(x, true), { ...o, radius: 8, fill: { ...HALO, a: 0.16 } }); return true; }, false);
  }
  function putOut(x) { if (x.h) quiet(() => Fx.destroy(x.h)); if (x.lit) { quiet(() => Shapes.destroy(dotKey(x))); quiet(() => Shapes.destroy(dotKey(x, true))); } x.h = 0; x.lit = false; }
  function flyStop() { if (fly) for (const x of fly.dots) putOut(x); for (const x of old) putOut(x); fly = null; old = []; }
  /** ปิดนุ่ม ๆ: ดวงที่เหลือดับไล่กันภายใน 1 วินาที */
  function flyFade() { if (!fly) return; const l = fly.dots.slice(0, fly.next), t = Date.now(), step = Math.min(60, 1000 / Math.max(1, l.length)); l.forEach((x, i) => { x.off = t + i * step; old.push(x); }); fly = null; }
  function flyStart() {
    flyStop(); const me = myPos(), t = trail; if (!t || !t.walk || !me) return false;
    if (typeof Shapes === "undefined") { t.walk = null; return false; }
    const n = lineAt(t.walk, me); if (n.d > FLY_FAR) { if (t.mode === "fly") t.mode = "gold"; return false; }
    const pts = [...(n.d > 300 ? [me] : []), n.q, ...t.walk.slice(n.i + 1)], cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + d3(pts[i - 1], pts[i]));
    const total = cum[cum.length - 1], gap = Math.max(t.fx ? 500 : 250, total / (t.fx ? 120 : 200)), dots = [];
    for (let s = Math.min(200, total), i = 0; s <= total + 1; s += gap) {
      while (i < pts.length - 2 && cum[i + 1] < s) i++; const a = pts[i], b = pts[i + 1], L = cum[i + 1] - cum[i], f = L ? Math.min(1, (s - cum[i]) / L) : 0, p = (dots.length * 2.399) % 6.283;
      dots.push({ id: ++flyId, s, p, x: a.x + (b.x - a.x) * f + Math.sin(p) * 20, y: a.y + (b.y - a.y) * f + Math.cos(p) * 20, z: a.z + (b.z - a.z) * f + 20 + Math.sin(p * 2) * 20 });
    }
    fly = { pts, cum, total, dots, next: 0, s: 0, fx: t.fx, bad: false, lost: 0 }; t.mode = "fly"; t.told = false; return true;
  }
  function flyTick() {
    const t = Date.now();
    for (const x of [...old]) { if (t < x.off) continue; const f = 1 - (t - x.off) / 700; if (f <= 0 || !x.lit) { putOut(x); old.splice(old.indexOf(x), 1); } else { quiet(() => Shapes.update(dotKey(x), { fill: { ...CORE, a: f } })); quiet(() => Shapes.update(dotKey(x, true), { fill: { ...HALO, a: 0.16 * f } })); } }
    const me = myPos(); if (!fly || !trail || trail.rest || !me) { if (fly && trail && trail.rest && fly.dots.length) drop(t); return; }
    for (let i = 0; i < 20 && fly.next < fly.dots.length; i++) lightUp(fly.dots[fly.next++]);                  // ทั้งเส้นขึ้นครบใน ครึ่งวินาที
    if (fly.next >= fly.dots.length && !trail.told) { trail.told = true; toServer("pkboat:trail", { mode: "fly", id: trail.id, bad: fly.bad }); }
    let n = lineAt(fly.pts, me, fly.cum, fly.s - 500, fly.s + 4000); if (n.d > 1200) { const far = lineAt(fly.pts, me, fly.cum, fly.s); if (far.d < 600) n = far; }   // ลัดทางไปโผล่ข้างหน้า
    if (n.d <= 1200 && n.s > fly.s) fly.s = n.s;
    if (n.d > FLY_LOST) { if (!fly.lost) fly.lost = t; if (t - fly.lost > 3000) return leg(); } else fly.lost = 0;        // หลงหรือวาร์ป = วางเส้นใหม่จากตรงที่อยู่
    if (d3(me, fly.pts[fly.pts.length - 1]) < FLY_END) { fly.s = fly.total + 1; if (trail.until) { trail.until = Math.min(trail.until, t + 1500); } else trail.rest = true; hint(); }
    drop(t); const sec = t / 1000;
    for (let i = 0, k = 0; i < fly.dots.length && k < 24; i++, k++) { const x = fly.dots[i]; if (x.lit) { const center = spot(x, sec); quiet(() => Shapes.update(dotKey(x), { center })); quiet(() => Shapes.update(dotKey(x, true), { center })); } }
  }
  /** ดวงที่เดินผ่านแล้วหายทีละดวง */
  function drop(t) { const x = fly.dots[0]; if (!x || fly.next < 1 || x.s > fly.s + 60 || t - (fly.dropAt || 0) < 90) return; fly.dropAt = t; fly.dots.shift(); fly.next--; x.off = t; old.push(x); }

  function trailTick() {
    const me = myPos(); if (!trail || !me || (!trail.askAt && trail.mode === "gold")) return;
    if (trail.walk && trail.mode !== "fly" && !trail.rest && lineAt(trail.walk, me).d < 10000) { dim(); trail.mode = "gold"; return leg(); }   // เดินเข้ามาใกล้ทางที่บันทึกไว้แล้ว
    if (trail.until && Date.now() > trail.until) return endTrail();
    if (trail.mode === "fly") { if (trail.rest && Math.min(d3(me, trail.goal), d3(me, trail.walk[trail.walk.length - 1])) > BACK_CM) leg(); return; }
    const far = d3(me, trail.goal);
    if (trail.rest) { if (far > BACK_CM) { trail.i = trail.pts.length - 1; leg(); } return; }                        // เดินออกไปไกล = นำกลับมาใหม่
    if (far < NEAR_CM) { if (trail.until) return endTrail(); trail.rest = true; dim(); return hint(); }
    if (trail.i < trail.pts.length - 1 && d3(me, trail.pts[trail.i]) < LEG_CM) { trail.i++; return leg(); }
    if (trail.mode === "sign") return;
    if (quiet(() => Blips.isGuideActive(), false)) { trail.seen = true; trail.fail = 0; if (!trail.told) { trail.told = true; toServer("pkboat:trail", { mode: "gold", id: trail.id }); } return; }
    if (trail.seen) return light();                                          // ครบ 30 วิ แสงดับ = เรียกใหม่
    if (Date.now() - trail.askAt > 12000) { if (++trail.fail >= 2) return toSign(); light(); }   // เกมหาทางไม่เจอ
  }

  // ---------------- 🎯 ลากปรับเรือ (แอดมิน): ใช้ตัวลากของ Portkey_Props ----------------
  let dragging = false;
  on("pkboat:drag", (d) => {
    if (!heard("pkprops:ext")) { if (d.on) toServer("pkboat:drag", { op: "none" }); return; }
    if (!d.set) dragging = !!d.on; quiet(() => Events.emit("pkprops:ext", JSON.stringify(d)));
  });
  Events.on("pkboat:dragOut", (raw) => { if (dragging) toServer("pkboat:drag", parse(raw)); });

  // ---------------- บันทึกเส้นทาง (แอดมิน) ----------------
  on("pkboat:rec", (d) => ui("bo:rec", d));

  // ---------------- อื่น ๆ ----------------
  on("pkboat:notify", (d) => notify(String(d.text || ""), d.ok !== false));
  on("pkboat:check", () => toServer("pkboat:checked", { v: VERSION, hud: hud !== null && ready, audio: audioOk, guide: typeof Blips !== "undefined" && typeof Blips.startGuide === "function" }));
  setInterval(() => { safe("spots", spotTick); }, 150);
  setInterval(() => { if (fly || old.length) safe("flies", flyTick); }, 50);
  setInterval(() => { safe("trail", trailTick); safe("finale", finaleTick); }, 1000);
  Events.on("resourceStop", (n) => { if (n === "Portkey_Props" && dragging) { dragging = false; toServer("pkboat:drag", { op: "cancel" }); } if (n !== RES) return; if (dragging) quiet(() => Events.emit("pkprops:ext", JSON.stringify({ on: false }))); endTrail(); flyStop(); unbind(); spread(false); if (dark) quiet(() => World.clearLocalOverride()); if (hud !== null) quiet(() => Web.destroyView(hud)); });
  safe("font", () => Fonts.register(RES, { regular: "ui/fonts/NotoSerifThai-SemiBold.ttf" }));
  open(); put(); quiet(() => Events.emit("portkey:chatPosWho", "1")); toServer("pkboat:hello");
} catch (e) { console.error(`[Portkey_Boat] client: ${e && e.stack ? e.stack : e}`); }
})();
