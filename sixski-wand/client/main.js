// =====================================================================
// sixski-wand (ฝั่งผู้เล่น)  v1.1.0 — 🪄 เก็บไม้กายสิทธิ์อัตโนมัติ
// - ไม่ร่ายคาถา (localSpellCast) ครบ idleSec = เก็บไม้: ล็อกการร่าย (mode lock = setCastingEnabled(false)
//   · mode block = Spells.blockCasts) + setAimEnabled(false) · ขึ้นป้าย "กด คลิกขวา เพื่อหยิบไม้"
// - กดปุ่ม (ตั้งต้น mouse2 = คลิกขวา) = ควักไม้ ปลดล็อก แล้วนับเวลาใหม่ · ไม่มีท่าทาง (v1.1.0)
// - เข้าเซิร์ฟ = ไม้เก็บอยู่ · ลงจากพาหนะ / ลุกจากที่นั่ง = เก็บทันที
// - ไม่เก็บไม้ตอนขี่ไม้กวาด / สัตว์ หรือตอนตัวถูกล็อกกับที่ (นั่ง / เต้น)
// - ArcaneMP ไม่มีคำสั่งซ่อนตัวไม้ในมือ: ล็อกการร่ายอย่างเดียว ไม้อาจยังเห็นในมือ
// =====================================================================
(() => {
  const RES = "sixski-wand";
  const URL = `fw://resources/${RES}/ui/hint.html`;
  // v1.1.0: ไม่เล่นท่าเก็บ / ควักไม้แล้ว (ท่าของเกมทำตัวละครยืนค้างเดินไม่ได้)
  const warn = (...a) => { try { console.warn(`[${RES}]`, ...a); } catch { /* ไม่เป็นไร */ } };
  const safe = (label, fn) => (...a) => { try { return fn(...a); } catch (e) { warn(label + ":", e && e.message ? e.message : e); return undefined; } };
  const on = (name, fn) => { try { Events.on(name, safe(name, fn)); } catch (e) { warn(`listen ${name}:`, e && e.message ? e.message : e); } };
  const parse = (raw) => { if (raw && typeof raw === "object") return raw; try { return JSON.parse(raw); } catch { return null; } };

  let cfg = { enabled: false, idleSec: 20, key: "mouse2", lockAim: true, mode: "lock", hint: true };
  let stowed = false, last = Date.now(), boundKey = "", keyOk = false, otherClip = false, otherUi = false, selfUi = false;
  let started = false, wasBusy = false, held = ""; // held = วิธีล็อกที่ใช้อยู่ตอนนี้ ("lock" / "block" / "")
  const api = () => ({
    cast: typeof LocalPlayer.setCastingEnabled === "function",
    aim: typeof LocalPlayer.setAimEnabled === "function",
    block: typeof Spells !== "undefined" && typeof Spells.blockCasts === "function" && typeof Spells.unblockCasts === "function",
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
  // off = true: ล็อก ตามวิธีที่ตั้ง (lock = ล็อกการร่ายของเกม · block = ปฏิเสธคาถาตอนเริ่มร่าย) · off = false: ปลดทุกวิธีที่ถืออยู่
  function release() {
    if (held === "lock") { try { LocalPlayer.setCastingEnabled(true); } catch (e) { warn("setCastingEnabled", e && e.message); } }
    if (held === "block") { try { Spells.unblockCasts(); } catch (e) { warn("unblockCasts", e && e.message); } }
    held = "";
    if (api().aim) { try { LocalPlayer.setAimEnabled(true); } catch (e) { warn("setAimEnabled", e && e.message); } }
  }
  function lock(off) {
    if (!off) { release(); return true; }
    const a = api(); let mode = cfg.mode === "block" ? "block" : "lock";
    if (mode === "block" && !a.block) { if (!warnedApi) warn("Spells.blockCasts missing: using the game's casting lock"); warnedApi = true; mode = "lock"; }
    if (mode === "lock" && !a.cast) {
      if (a.block) mode = "block";
      else { if (!warnedApi) warn("LocalPlayer.setCastingEnabled missing (need ArcaneMP 1.16+): wand stow cannot lock casting"); warnedApi = true; return false; }
    }
    if (held && held !== mode) release();
    try {
      if (mode === "lock") LocalPlayer.setCastingEnabled(false);
      else Spells.blockCasts(null, { fizzle: true });
    } catch (e) { warn(mode === "lock" ? "setCastingEnabled" : "blockCasts", e && e.message); return false; }
    held = mode;
    if (a.aim) { try { LocalPlayer.setAimEnabled(!cfg.lockAim); } catch (e) { warn("setAimEnabled", e && e.message); } }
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
  // v1.1.0: ตัวละครที่ค้างท่าเก็บไม้จากรุ่นก่อน ล้างให้ตอนเข้าเซิร์ฟ (ไม่ทับท่าของระบบอื่น)
  function clearOldClip() {
    if (otherClip || busy()) return;
    try { LocalPlayer.playClip("", {}); } catch (e) { warn("clear clip", e && e.message); }
  }
  function stow(why) {
    if (stowed || !cfg.enabled) return;
    if (!lock(true)) return;
    stowed = true; showHint("on");
    console.log(`[${RES}] wand stowed (${why})`);
  }
  function draw(why) {
    last = Date.now();
    if (!stowed) return;
    stowed = false; lock(false); showHint("off");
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
  on("portkey:clipStart", (raw) => { const d = parse(raw) || {}; if (d.by !== RES) otherClip = true; });
  on("localSpellCastBlocked", () => { if (stowed) showHint("flash"); });
  on("portkey:uiOpen", (v) => { if (selfUi) return; otherUi = v === true || v === "true"; if (stowed) showHint(otherUi ? "off" : "on"); });
  on("pkwand:cfg", (raw) => {
    const d = parse(raw) || {}; const was = cfg.enabled;
    cfg = { ...cfg, ...d, idleSec: Math.max(5, Number(d.idleSec) || 20) };
    bindKeys();
    if (!cfg.enabled && stowed) { stowed = false; lock(false); showHint("off"); }
    else if (stowed) { lock(true); showHint(cfg.hint ? "on" : "off"); }
    if (cfg.enabled && !was) last = Date.now();
    // v1.0.1: เข้าเซิร์ฟมา = ไม้เก็บไว้ก่อน (ไม่เล่นท่า) กันคลิกซ้ายลั่นช่วงแรก
    if (cfg.enabled && !started) { started = true; clearOldClip(); if (!busy()) stow("join"); else wasBusy = true; }
  });
  on("pkwand:check", () => {
    let holders = "";
    try { const s = typeof LocalPlayer.castingState === "function" ? LocalPlayer.castingState() : null; if (s && Array.isArray(s.holders)) holders = s.holders.join(", "); } catch { /* ไม่เป็นไร */ }
    const a = api();
    Events.emitServer("pkwand:report", JSON.stringify({ stowed, mode: held || cfg.mode, idle: (Date.now() - last) / 1000, keyOk, cast: a.cast, aim: a.aim, block: a.block, busy: busy(), holders }));
  });
  on("resourceStop", (name) => { if (name !== RES) return; if (stowed) lock(false); if (view !== null) { try { Web.destroyView(view); } catch { /* ไม่เป็นไร */ } view = null; } });

  // ทุกวินาที: ครบเวลาแล้วไม่ได้ขี่ / นั่ง = เก็บไม้
  setInterval(safe("tick", () => {
    if (!cfg.enabled) return;
    if (busy()) { wasBusy = true; return; }
    // v1.0.1: ลงจากพาหนะ / ลุกจากที่นั่ง = เก็บไม้ทันที (ไม่เล่นท่า)
    if (wasBusy) { wasBusy = false; if (!stowed) stow("off mount / stood up"); return; }
    if (stowed) return;
    if (Date.now() - last >= cfg.idleSec * 1000) stow(`idle ${cfg.idleSec}s`);
  }), 1000);

  try { Events.emitServer("pkwand:hello", "{}"); } catch (e) { warn("hello", e && e.message); }
  void selfUi;
})();
