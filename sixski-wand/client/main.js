// =====================================================================
// sixski-wand (ฝั่งผู้เล่น)  v1.0.1 — 🪄 เก็บไม้กายสิทธิ์อัตโนมัติ
// - ไม่ร่ายคาถา (localSpellCast) ครบ idleSec = เก็บไม้: LocalPlayer.setCastingEnabled(false) (+ setAimEnabled(false))
//   เล่นท่าเก็บไม้ของเกม · ขึ้นป้าย "กดล้อเมาส์เพื่อหยิบไม้"
// - กดปุ่ม (ตั้งต้น mouse3 = ล้อเมาส์ปุ่มกลาง) = ควักไม้ ปลดล็อก เล่นท่าควักไม้ แล้วนับเวลาใหม่
// - ไม่เก็บไม้ตอนขี่ไม้กวาด / สัตว์ หรือตอนตัวถูกล็อกกับที่ (นั่ง / เต้น)
// - ArcaneMP ไม่มีคำสั่งซ่อนตัวไม้ในมือ: ใช้ท่าเก็บไม้ของเกม + ล็อกการร่าย
// =====================================================================
(() => {
  const RES = "sixski-wand";
  const URL = `fw://resources/${RES}/ui/hint.html`;
  const STOW_CLIP = "/Game/Animation/Human/Hu_BM_Wand_Unequip_anm.Hu_BM_Wand_Unequip_anm";
  const DRAW_CLIP = "/Game/Animation/Human/Hu_BM_Wand_Equip_anm.Hu_BM_Wand_Equip_anm";
  const warn = (...a) => { try { console.warn(`[${RES}]`, ...a); } catch { /* ไม่เป็นไร */ } };
  const safe = (label, fn) => (...a) => { try { return fn(...a); } catch (e) { warn(label + ":", e && e.message ? e.message : e); return undefined; } };
  const on = (name, fn) => { try { Events.on(name, safe(name, fn)); } catch (e) { warn(`listen ${name}:`, e && e.message ? e.message : e); } };
  const parse = (raw) => { if (raw && typeof raw === "object") return raw; try { return JSON.parse(raw); } catch { return null; } };

  let cfg = { enabled: false, idleSec: 20, key: "mouse3", lockAim: true, anim: true, hint: true };
  let stowed = false, last = Date.now(), boundKey = "", keyOk = false, otherClip = false, otherUi = false, selfUi = false;
  let clipSeq = 0, started = false, wasBusy = false;
  const api = () => ({
    cast: typeof LocalPlayer.setCastingEnabled === "function",
    aim: typeof LocalPlayer.setAimEnabled === "function",
  });
  let warnedApi = false;

  // ---------------- ป้ายบนจอ (ไม่แย่งเมาส์ / คีย์บอร์ด) ----------------
  let view = null, ready = false, pending = null;
  function hintEmit(ev, d) { if (view !== null && ready) { try { Web.emit(view, ev, d); } catch (e) { warn("hint emit", e && e.message); } } else pending = [ev, d]; }
  function ensureView() {
    if (view !== null) return true;
    try { view = Web.createView(URL, { focus: false, zIndex: 30 }); } catch (e) { warn("hint view", e && e.message); view = null; return false; }
    const id = view;
    Web.on(id, "wh:ready", safe("ready", () => { if (view !== id) return; ready = true; const p = pending; pending = null; if (p) Web.emit(id, p[0], p[1]); }));
    return true;
  }
  function keyLabel() { try { return Key.getLabel(cfg.key) || cfg.key; } catch { return cfg.key; } }
  function showHint(state) { // state: "on" | "off" | "flash"
    if (!cfg.hint && state !== "off") return;
    if (state === "off" && view === null) return;
    if (!ensureView()) return;
    hintEmit("wh:hint", { state: otherUi && state !== "off" ? "off" : state, key: cfg.key, label: keyLabel() });
  }

  // ---------------- ล็อก / ท่า ----------------
  function lock(off) {
    const a = api();
    if (!a.cast) { if (!warnedApi) warn("LocalPlayer.setCastingEnabled missing (need ArcaneMP 1.16+): wand stow cannot lock casting"); warnedApi = true; return false; }
    try { LocalPlayer.setCastingEnabled(!off); } catch (e) { warn("setCastingEnabled", e && e.message); return false; }
    if (a.aim) { try { LocalPlayer.setAimEnabled(!(off && cfg.lockAim)); } catch (e) { warn("setAimEnabled", e && e.message); } }
    return true;
  }
  function busy() {
    const m = (o) => { try { return !!(o && typeof o.isMounted === "function" && o.isMounted()); } catch { return false; } };
    if (m(typeof Broom !== "undefined" ? Broom : null)) return "broom";
    if (m(typeof FlyingMount !== "undefined" ? FlyingMount : null)) return "flying mount";
    if (m(typeof GroundMount !== "undefined" ? GroundMount : null)) return "mount";
    try { if (typeof LocalPlayer.getAnchor === "function" && LocalPlayer.getAnchor()) return "seated/dancing"; } catch { /* ไม่เป็นไร */ }
    return "";
  }
  // v1.0.1: hold: false = จบท่าแล้วไม่ค้างท่าสุดท้าย (ค่าตั้งต้นของ ArcaneMP คือค้าง ทำตัวละครยืนค้างเดินไม่ได้)
  // กันพลาด: 2 วิแล้วไม่มีท่าอื่นมาต่อ ล้างท่าของเราเอง
  function playOnce(clip) {
    if (!cfg.anim || busy() || otherClip) return;
    try { Events.emit("portkey:clipStart", JSON.stringify({ by: RES })); } catch { /* ไม่เป็นไร */ }
    let ok;
    try { ok = LocalPlayer.playClip(clip, { loop: false, hold: false }); } catch (e) { warn("playClip", e && e.message); ok = false; }
    if (ok === false) { warn("clip not played", clip); return; }
    const seq = ++clipSeq;
    setTimeout(safe("clip clear", () => {
      if (seq !== clipSeq || otherClip || busy()) return;
      try { LocalPlayer.playClip("", {}); } catch (e) { warn("clip clear", e && e.message); }
    }), 2000);
  }
  function stow(why, quiet) {
    if (stowed || !cfg.enabled) return;
    if (!lock(true)) return;
    stowed = true; if (!quiet) playOnce(STOW_CLIP); showHint("on");
    console.log(`[${RES}] wand stowed (${why})`);
  }
  function draw(why) {
    last = Date.now();
    if (!stowed) return;
    stowed = false; lock(false); otherClip = false; playOnce(DRAW_CLIP); showHint("off");
    console.log(`[${RES}] wand drawn (${why})`);
  }

  // ---------------- ปุ่ม ----------------
  const pressDraw = safe("draw key", () => { if (stowed) draw("key"); else last = Date.now(); });
  const pressCast = safe("cast key", () => { if (stowed) showHint("flash"); });
  function bindKeys() {
    if (boundKey) { try { Key.unbind(boundKey, "down", pressDraw); } catch { /* ไม่เป็นไร */ } boundKey = ""; keyOk = false; }
    if (!cfg.enabled) return;
    try { keyOk = Key.bind(cfg.key, "down", pressDraw) !== false; boundKey = cfg.key; } catch (e) { warn(`bind ${cfg.key}`, e && e.message); keyOk = false; }
  }
  for (const k of ["mouse1", "1", "2", "3", "4"]) { try { Key.bind(k, "down", pressCast); } catch { /* ไม่เป็นไร */ } }

  // ---------------- เหตุการณ์ ----------------
  on("localSpellCast", () => { last = Date.now(); otherClip = false; });
  on("portkey:clipStart", (raw) => { const d = parse(raw) || {}; if (d.by !== RES) { otherClip = true; clipSeq++; } });
  on("portkey:uiOpen", (v) => { if (selfUi) return; otherUi = v === true || v === "true"; if (stowed) showHint(otherUi ? "off" : "on"); });
  on("pkwand:cfg", (raw) => {
    const d = parse(raw) || {}; const was = cfg.enabled;
    cfg = { ...cfg, ...d, idleSec: Math.max(5, Number(d.idleSec) || 20) };
    bindKeys();
    if (!cfg.enabled && stowed) { stowed = false; lock(false); showHint("off"); }
    else if (stowed) { lock(true); showHint(cfg.hint ? "on" : "off"); }
    if (cfg.enabled && !was) last = Date.now();
    // v1.0.1: เข้าเซิร์ฟมา = ไม้เก็บไว้ก่อน (ไม่เล่นท่า) กันคลิกซ้ายลั่นช่วงแรก
    if (cfg.enabled && !started) { started = true; if (!busy()) stow("join", true); else wasBusy = true; }
  });
  on("pkwand:check", () => {
    let holders = "";
    try { const s = typeof LocalPlayer.castingState === "function" ? LocalPlayer.castingState() : null; if (s && Array.isArray(s.holders)) holders = s.holders.join(", "); } catch { /* ไม่เป็นไร */ }
    const a = api();
    Events.emitServer("pkwand:report", JSON.stringify({ stowed, idle: (Date.now() - last) / 1000, keyOk, cast: a.cast, aim: a.aim, busy: busy(), holders }));
  });
  on("resourceStop", (name) => { if (name !== RES) return; if (stowed) lock(false); if (view !== null) { try { Web.destroyView(view); } catch { /* ไม่เป็นไร */ } view = null; } });

  // ทุกวินาที: ครบเวลาแล้วไม่ได้ขี่ / นั่ง = เก็บไม้
  setInterval(safe("tick", () => {
    if (!cfg.enabled) return;
    if (busy()) { wasBusy = true; return; }
    // v1.0.1: ลงจากพาหนะ / ลุกจากที่นั่ง = เก็บไม้ทันที (ไม่เล่นท่า)
    if (wasBusy) { wasBusy = false; if (!stowed) stow("off mount / stood up", true); return; }
    if (stowed) return;
    if (Date.now() - last >= cfg.idleSec * 1000) stow(`idle ${cfg.idleSec}s`);
  }), 1000);

  try { Events.emitServer("pkwand:hello", "{}"); } catch (e) { warn("hello", e && e.message); }
  void selfUi;
})();
