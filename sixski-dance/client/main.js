// =====================================================================
// sixski-dance (ฝั่งผู้เล่น)  v1.3.0 — 💃 ห้องเต้นตามจังหวะ
// - /dance เปิดหน้าต่างห้อง · ปุ่ม U เปิดอันดับทั้งเซิร์ฟ (แอดมินเปลี่ยนปุ่มได้)
// - ตอนเต้น: ยืนล็อกกับที่ หันทางเดียวกับหัวห้อง · หน้าต่างรับลูกศร / Space เอง
// - กดโดน = เล่นท่าเต้นของรอบนั้น (คนอื่นเห็น) · พลาด = ยืนนิ่ง · จบเพลง = ท่าจบพร้อมกัน แล้วปล่อยตัว
// ทุกอย่างอยู่ใน try: ถ้าคำสั่งไหนไม่มีในเกมเวอร์ชันนี้ ระบบนี้ปิดตัวเองเงียบ ๆ
// =====================================================================
(() => {
 try {
  const RES = "sixski-dance";
  const URL = `fw://resources/${RES}/ui/dance.html`;
  const parse = (p) => { if (typeof p !== "string") return p; try { return JSON.parse(p); } catch { return null; } };
  const notify = (t) => { try { Game.notify(t); } catch { /* ไม่เป็นไร */ } };
  const warn = (...a) => { try { console.warn(`[${RES}]`, ...a); } catch { /* ไม่เป็นไร */ } };
  const safe = (label, fn) => (...a) => { try { return fn(...a); } catch (e) { warn(label + ":", e && e.message ? e.message : e); return undefined; } };
  const on = (name, fn) => { try { Events.on(name, safe(name, fn)); } catch (e) { warn(`listen ${name}:`, e && e.message ? e.message : e); } };

  // ---------------- หน้าต่าง (ห้อง / เต้น / อันดับ ใช้หน้าเดียวกัน) ----------------
  let view = null, ready = false, queue = [], cfg = { rankKey: "u", roomKey: "" };
  let otherUi = false, selfUi = false; // เมนูของระบบอื่นเปิดอยู่ไหม (ไม่เด้งหน้าต่างทับ)
  let dark = false;   // โหมดมืดของตัวละคร (/ondark /offdark ใน sixski-hud)
  let playing = null; // { clips, endClip } ระหว่างเต้น
  function emit(ev, d) { if (view !== null && ready) { try { Web.emit(view, ev, d); } catch (e) { warn("emit", e && e.message); } } else queue.push([ev, d]); }
  function openView() {
    if (view !== null) return true;
    try { view = Web.createView(URL, { focus: true, zIndex: 140 }); } catch (e) { notify(`เปิดหน้าต่างห้องเต้นไม่ได้: ${e && e.message ? e.message : e}`); view = null; return false; }
    const id = view;
    selfUi = true; try { Events.emit("portkey:uiOpen", true); } catch { /* ไม่เป็นไร */ } selfUi = false;
    Web.on(id, "dn:ready", safe("ready", () => { if (view !== id) return; ready = true; Web.emit(id, "dn:dark", { on: dark }); const q = queue; queue = []; for (const [ev, d] of q) Web.emit(id, ev, d); }));
    Web.on(id, "dn:act", safe("act", (raw) => {
      const a = parse(raw) || {};
      if (a.type === "close") return closeView();
      if (a.type === "rank") return Events.emitServer("pkdance:rank", {});
      Events.emitServer("pkdance:act", a);
    }));
    Web.on(id, "dn:res", safe("res", (raw) => {
      const d = parse(raw) || {};
      Events.emitServer("pkdance:res", { r: d.r, res: d.res });
      if (!playing) return;
      const hit = d.res && d.res !== "ms", P = playing, n = P.cycle.length;
      if (!n) return;
      // v1.2.0 กดติด = เต้นท่าเดิมต่อเนื่อง (ไม่เริ่มใหม่) · พลาด = หยุดเต้น แล้วกดติดครั้งถัดไปเริ่มท่าถัดไปในลำดับ
      if (hit) {
        if (P.dancing) return;
        const m = P.cycle[P.idx % n]; lastClip = null; clipPlay(m.clip, true, m.rate); P.dancing = true;
        emit("dn:move", { name: m.name, on: true });
      } else if (P.dancing) {
        P.dancing = false; P.idx = (P.idx + 1) % n; clipPlay("", false);
        emit("dn:move", { name: P.cycle[P.idx].name, on: false });
      }
    }));
    Web.on(id, "dn:outro", safe("outro", () => { /* ท่อนจบ: ค้างท่าเดิมไว้ */ }));
    return true;
  }
  function closeView() {
    if (playing) return; // ระหว่างเต้นปิดไม่ได้ (หน้าต่างจะถามก่อนออกจากห้อง)
    if (view === null) return;
    try { Web.destroyView(view); } catch { /* ไม่เป็นไร */ }
    view = null; ready = false; queue = [];
    selfUi = true; try { Events.emit("portkey:uiOpen", false); } catch { /* ไม่เป็นไร */ } selfUi = false;
  }

  // ---------------- ท่าเต้น + ล็อกตัว ----------------
  let lastClip = null;
  function clipPlay(clip, loop, rate) {
    clip = clip || "";
    if (clip === lastClip) return;
    lastClip = clip;
    if (!clip) { try { LocalPlayer.stopEmote(); } catch { try { LocalPlayer.playClip(""); } catch { /* ไม่เป็นไร */ } } return; }
    const r = Number(rate), o = { loop: !!loop };
    if (Number.isFinite(r) && r > 0 && r !== 1) o.rate = r;
    let ok;
    try { ok = LocalPlayer.playClip(clip, o); } catch (e) { warn("playClip", clip, e && e.message); ok = false; }
    if (ok === false && o.rate) { try { ok = LocalPlayer.playClip(clip, { loop: !!loop }); } catch { ok = false; } }
    if (ok === false) warn("clip not played", clip);
  }
  let anchored = false, inputStopped = false;
  // v1.2.0 ล็อกตัวโดยไม่หมุนตัวละคร (หันทางเดิม กล้องไม่เด้ง) เหมือนระบบท่าทาง
  function lock() {
    let pos = null;
    try { pos = LocalPlayer.getPosition(); } catch { pos = null; }
    if (pos) { try { anchored = LocalPlayer.anchor({ x: pos.x, y: pos.y, z: pos.z - 95, camera: false }) !== false; } catch { anchored = false; } }
    if (!anchored) { try { inputStopped = LocalPlayer.stopPlayerInput() !== false; } catch { inputStopped = false; } warn(`anchor not available, input ${inputStopped ? "stopped" : "NOT locked"}`); }
  }
  function unlock() {
    if (anchored) { try { LocalPlayer.releaseAnchor(); } catch { /* ไม่เป็นไร */ } anchored = false; }
    if (inputStopped) { try { LocalPlayer.restorePlayerInput(); } catch { /* ไม่เป็นไร */ } inputStopped = false; }
  }
  let endTimer = 0;
  function finish(withEndClip) {
    const p = playing; playing = null;
    if (withEndClip && p && p.endClip) {
      lastClip = null; try { LocalPlayer.playClip(p.endClip, { loop: false, hold: true }); } catch (e) { warn("end clip", e && e.message); }
      clearTimeout(endTimer); endTimer = setTimeout(safe("release", () => { clipPlay("", false); unlock(); }), 4500);
    } else { clipPlay("", false); unlock(); }
  }

  // ---------------- ปุ่ม ----------------
  const bound = {};
  function bind(slot, k, fn) {
    k = String(k || "").toLowerCase();
    const b = bound[slot];
    if (b && b.k === k) return;
    if (b) { try { Key.unbind(b.k, "down", b.f); } catch { /* ไม่เป็นไร */ } delete bound[slot]; }
    if (!k) return;
    const f = safe("key " + k, fn);
    let ok = false;
    try { ok = Key.bind(k, "down", f) !== false; } catch { try { ok = Key.bind(k, f) !== false; } catch { ok = false; } }
    if (ok) { bound[slot] = { k, f }; console.log(`[${RES}] ${slot} key = ${k.toUpperCase()}`); } else warn(`bind ${k} failed`);
  }
  let waitUntil = 0;
  const throttle = () => { if (Date.now() < waitUntil) return false; waitUntil = Date.now() + 600; return true; };
  // หน้าต่างเปิดอยู่ = หน้าต่างรับปุ่ม U เอง (เปิด/ปิดการ์ดอันดับ) จึงไม่ทำซ้ำตรงนี้
  const pressRank = () => { if (view === null && throttle()) Events.emitServer("pkdance:rank", {}); };
  const pressRoom = () => { if (view !== null && !playing) return closeView(); if (view === null && throttle()) Events.emitServer("pkdance:open", {}); };

  function start() {
    on("pkdance:state", (raw) => {
      const d = parse(raw) || {};
      if (d.cfg) { cfg = { ...cfg, ...d.cfg }; bind("rank", cfg.rankKey || "u", pressRank); bind("room", cfg.roomKey, pressRoom); }
      emit("dn:state", d);
    });
    on("pkdance:win", (raw) => { const d = parse(raw) || {}; if (!d.keep || view !== null) { if (openView()) emit("dn:win", d); } });
    on("pkdance:rank", (raw) => { if (openView()) emit("dn:rank", parse(raw) || {}); });
    on("pkdance:begin", (raw) => {
      const d = parse(raw) || {};
      if (!openView()) return;
      clearTimeout(endTimer);
      const cycle = (Array.isArray(d.cycle) ? d.cycle : []).filter((m) => m && m.clip).map((m) => ({ name: String(m.name || ""), clip: String(m.clip), rate: Number(m.rate) || 1 }));
      playing = { cycle, idx: 0, dancing: false, endClip: String(d.endClip || "") };
      lastClip = null; lock();
      emit("dn:begin", d);
    });
    on("pkdance:board", (raw) => emit("dn:board", parse(raw) || []));
    on("pkdance:end", (raw) => { finish(true); emit("dn:end", parse(raw) || {}); });
    on("pkdance:stop", (raw) => { const d = parse(raw) || {}; if (playing) finish(false); emit("dn:stop", d); });
    // v1.2.1 ถูกชวน: หน้าต่างเปิดอยู่ = ขึ้นการ์ดในหน้าต่าง · ปิดอยู่และไม่มีเมนูอื่น = เปิดหน้าต่างพร้อมการ์ด · มีเมนูอื่น = ข้อความในแชต (เซิร์ฟส่งให้แล้ว)
    on("pkdance:invited", (raw) => {
      const d = parse(raw) || {};
      if (view !== null) { if (d.state) emit("dn:state", d.state); emit("dn:invited", d); return; }
      if (otherUi) { warn(`invite from ${d.from}: another menu is open, chat message only`); return; }
      if (openView()) emit("dn:win", { ...(d.state || {}), invited: true });
    });
    on("portkey:dark", (v) => { dark = v === true || v === "true"; if (view !== null && ready) emit("dn:dark", { on: dark }); });
    try { Events.emit("portkey:darkWho", "1"); } catch { /* ไม่เป็นไร */ }
    on("portkey:uiOpen", (v) => { if (!selfUi) otherUi = v === true || v === "true"; });
    on("pkdance:notify", (raw) => { const d = parse(raw) || {}; if (!d.msg) return; if (view !== null && ready) Web.emit(view, "dn:msg", d); else notify(d.msg); });
    on("pkdance:try", (raw) => {
      const d = parse(raw) || {}; if (playing || !d.clip) return;
      lastClip = null; clipPlay(String(d.clip), true, d.rate);
      setTimeout(safe("try end", () => { if (!playing) clipPlay("", false); }), Math.max(1, Math.min(15, Number(d.sec) || 4)) * 1000);
    });
    on("resourceStop", (name) => {
      if (name !== RES) return;
      if (playing) finish(false);
      playing = null; closeView();
    });
    try { Events.emitServer("pkdance:hello", {}); } catch { /* ไม่เป็นไร */ }
    setTimeout(safe("bind default", () => bind("rank", cfg.rankKey || "u", pressRank)), 5000);
  }
  setTimeout(safe("start", start), 3500);
 } catch (e) { try { console.error("[sixski-dance] client disabled:", e && e.message ? e.message : e); } catch { /* ไม่เป็นไร */ } }
})();
