// =====================================================================
// Portkey_Boat (ฝั่งผู้เล่น)  v0.2.0 — ⛵ พาเด็กใหม่ไปโรงเรียน
// ป้าย F ที่พี่พรีเฟ็คและท่าเรือ · เสียงพูด + คำบรรยาย (ดังเบาตามระยะจากพี่) · เลือกบ้าน 1-4 · ข้ามทางเดิน (K สองครั้ง)
// บนเรือ: เสียงน้ำ ท้องฟ้ากลางคืน ข้อความต้อนรับ · ขึ้นฝั่ง: แสงทองของเกม (Blips.startGuide) ไม่ได้ = ป้ายบอกระยะ
// =====================================================================
(() => {
try {
  const RES = "Portkey_Boat", VERSION = "0.2.0", URL = `fw://resources/${RES}/ui/hud.html`;
  const HOUSES = ["gryffindor", "hufflepuff", "ravenclaw", "slytherin"];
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
    if (me && !busy()) for (const k of ["guide", "boat"]) { const s = spots[k]; if (!s) continue; const d = s.r >= 99 ? 0 : d3(me, s); if (d <= s.r * 100 && (!near || d < near.d)) near = { what: k, x: s.r >= 99 ? me.x : s.x, y: s.r >= 99 ? me.y : s.y, z: s.r >= 99 ? me.z : s.z, d, text: s.text }; }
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
  Events.on("portkey:fPress", (id) => { for (const k of ["guide", "boat"]) if (id === `${RES}.${k}`) press(k); });
  safe("bind f", () => Key.bind("f", "down", () => { if (!hub() && near) press(near.what); }));

  // ---------------- ระหว่างเดิน ----------------
  let walking = false, npc = null, gain = 1, skipAt = 0, bound = [];
  const bind = (k, fn) => { if (safe(`bind ${k}`, () => { Key.bind(k, "down", fn); return true; }, false)) bound.push([k, fn]); };
  const unbind = (keys) => { bound = bound.filter(([k, fn]) => { if (!keys.includes(k)) return true; quiet(() => Key.unbind(k, "down", fn)); return false; }); };
  const setGain = (d) => { if (Number.isFinite(d.gain)) gain = Math.max(0, Math.min(1, d.gain)); };   // ความดังที่แอดมินตั้ง
  const volume = () => { const me = myPos(); if (!npc || !me) return gain; const m = d3(me, npc) / 100; return Math.round(Math.max(0.12, Math.min(1, 1 - (m - 4) / 26)) * gain * 100) / 100; };   // ใกล้ 4 ม. = เต็ม · 30 ม. ขึ้นไป = เบาสุด
  function skip() { if (busy() || !walking) return; if (Date.now() - skipAt < 4000) { skipAt = 0; toServer("pkboat:skip"); return; } skipAt = Date.now(); ui("bo:skip", { on: true, sure: true }); setTimeout(() => { if (walking && skipAt && Date.now() - skipAt >= 4000) { skipAt = 0; ui("bo:skip", { on: true }); } }, 4100); }
  on("pkboat:walk", (d) => {
    if (d.on && !walking) { walking = true; bind("k", skip); ui("bo:skip", { on: true }); }
    if (!d.on) { walking = false; skipAt = 0; unbind(["k"]); ui("bo:skip", { on: false }); if (!d.keep) { npc = null; endAsk(); ui("bo:quiet"); } }
  });
  let volSent = -1;
  on("pkboat:npc", (d) => { npc = d; setGain(d); const v = volume(); if (v !== volSent) { volSent = v; ui("bo:vol", { v }); } });
  on("pkboat:say", (d) => { if (d.at) npc = d.at; setGain(d); volSent = -1; ui("bo:say", { file: d.file, text: d.text, ms: d.ms, name: d.name, v: volume() }); });

  // ---------------- เลือกบ้าน (1-4 · ระหว่างนี้ปุ่มเลขไม่ร่ายคาถา) ----------------
  let asking = false, askTimer = null;
  const cast = (ok) => quiet(() => LocalPlayer.setCastingEnabled(ok));
  function endAsk() { if (!asking) return; asking = false; clearTimeout(askTimer); unbind(["1", "2", "3", "4"]); setTimeout(() => { if (!asking) cast(true); }, 300); ui("bo:ask", { on: false }); }
  on("pkboat:ask", (d) => {
    if (asking) return; asking = true; cast(false); ui("bo:ask", { on: true, ms: d.ms });
    HOUSES.forEach((house, i) => bind(String(i + 1), () => { if (!asking || busy()) return; toServer("pkboat:house", { house }); ui("bo:picked", { house }); endAsk(); }));
    askTimer = setTimeout(endAsk, Number(d.ms) || 15000);
  });

  // ---------------- บนเรือ ----------------
  let riding = false, dark = false;
  on("pkboat:flash", () => ui("bo:flash"));
  on("pkboat:title", (d) => ui("bo:title", d));
  on("pkboat:ride", (d) => {
    riding = !!d.on; ui("bo:water", { on: riding });
    if (riding) { npc = null; if (d.night && !dark) { dark = true; safe("night", () => World.setLocalOverride({ hour: 22, minute: 0, weather: "Clear" })); } }
    else if (dark) { dark = false; safe("day", () => World.clearLocalOverride()); }
  });

  // ---------------- แสงทองนำทาง ----------------
  const GOAL = "pkboat-goal", NEAR_CM = 500, LIMIT_MS = 600000;
  let trail = null;
  function endTrail() { if (!trail) return; trail = null; quiet(() => Blips.stopGuide()); quiet(() => Blips.clearRoute()); quiet(() => Blips.remove(GOAL)); ui("bo:hint", { on: false }); }
  const mark = (q, sign) => Blips.setMarker(GOAL, q.x, q.y, q.z, undefined, "ลงทะเบียนคัดสรรบ้าน", !!sign, !!sign);
  function light() { trail.askAt = Date.now(); trail.seen = false; if (safe("guide", () => Blips.startGuide({ duration: 30 }), false) !== true) trail.fail++; }
  function toSign() {
    trail.mode = "sign"; trail.i = 0; quiet(() => Blips.stopGuide()); quiet(() => Blips.clearRoute());
    safe("sign", () => mark(trail.pts[0], true)); ui("bo:hint", { on: true, text: "ตามป้ายไปลงทะเบียนคัดสรรบ้าน" }); toServer("pkboat:trail", { mode: "sign" });
  }
  on("pkboat:guide", (d) => {
    endTrail(); const goal = { x: d.x, y: d.y, z: d.z };
    trail = { goal, pts: [...(d.via || []), goal], i: 0, mode: "gold", at: Date.now(), askAt: 0, seen: false, fail: 0, told: false };
    setTimeout(() => {   // รอวาร์ปขึ้นฝั่งเสร็จก่อน
      if (!trail || trail.goal !== goal) return;
      if (safe("route", () => { mark(goal, false); return Blips.setRoute(GOAL, "ลงทะเบียนคัดสรรบ้าน"); }, false) !== true || typeof Blips.startGuide !== "function") return toSign();
      light(); ui("bo:hint", { on: true, text: "ตามแสงสีทองไปลงทะเบียนคัดสรรบ้าน" });
    }, 2500);
  });
  function trailTick() {
    const me = myPos(); if (!trail || !me) return;
    if (d3(me, trail.goal) < NEAR_CM || Date.now() - trail.at > LIMIT_MS) return endTrail();
    if (trail.mode === "sign") { if (trail.i < trail.pts.length - 1 && d3(me, trail.pts[trail.i]) < NEAR_CM) { trail.i++; safe("sign", () => mark(trail.pts[trail.i], true)); } return; }
    if (!trail.askAt) return;
    if (quiet(() => Blips.isGuideActive(), false)) { trail.seen = true; trail.fail = 0; if (!trail.told) { trail.told = true; toServer("pkboat:trail", { mode: "gold" }); } return; }
    if (trail.seen) return light();                                          // ครบ 30 วิ แสงดับ = เรียกใหม่
    if (Date.now() - trail.askAt > 12000) { trail.fail++; if (trail.fail >= 2) return toSign(); light(); }   // เกมหาทางไม่เจอ
  }

  // ---------------- บันทึกเส้นทาง (แอดมิน) ----------------
  on("pkboat:rec", (d) => ui("bo:rec", d));

  // ---------------- อื่น ๆ ----------------
  on("pkboat:notify", (d) => notify(String(d.text || ""), d.ok !== false));
  on("pkboat:check", () => toServer("pkboat:checked", { v: VERSION, hud: hud !== null && ready, audio: audioOk, guide: typeof Blips !== "undefined" && typeof Blips.startGuide === "function" }));
  setInterval(() => { safe("spots", spotTick); }, 150);
  setInterval(() => { safe("trail", trailTick); }, 1000);
  Events.on("resourceStop", (n) => { if (n !== RES) return; endAsk(); cast(true); endTrail(); unbind(["k"]); if (dark) quiet(() => World.clearLocalOverride()); if (hud !== null) quiet(() => Web.destroyView(hud)); });
  safe("font", () => Fonts.register(RES, { regular: "ui/fonts/Sarabun-SemiBold.ttf" }));
  open(); toServer("pkboat:hello");
} catch (e) { console.error(`[Portkey_Boat] client: ${e && e.stack ? e.stack : e}`); }
})();
