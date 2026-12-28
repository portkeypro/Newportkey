// =====================================================================
// Portkey_Gnome (ฝั่งผู้เล่น)  v0.1.8 — ตัวลอง: วัดพื้น คำนวณวิถีเหวี่ยง ส่ายโนมในมือ
// =====================================================================
(() => {
  const RES = "Portkey_Gnome";
  const THROW = "/Game/Animation/Human/Hu_BM_Inv_Throw_Fwd_Long_anm.Hu_BM_Inv_Throw_Fwd_Long_anm";
  const RAISE = "/Game/Animation/Human/Hu_BM_Inv_Throw_Hold_Loop_anm.Hu_BM_Inv_Throw_Hold_Loop_anm";
  const RAD = Math.PI / 180, GRAVITY = 980, FEET = 95, SPEED = 2000, SIDE = 300, RAISE_MS = 1200, CLIP_MS = 2500, THROW_UP = 35;
  const parse = (p) => { if (typeof p !== "string") return p || {}; try { return JSON.parse(p) || {}; } catch { return {}; } };
  const warn = (l, e) => console.warn(`[${RES}] ${l}:`, e && e.message ? e.message : e);
  const reply = (d) => { try { Events.emitServer("pkgn:answer", JSON.stringify(d)); } catch (e) { warn("answer", e); } };
  const view = () => { const c = Camera.capture(); return c && c.rotation ? c.rotation : { yaw: 0, pitch: 0 }; };
  const trace = (a, b) => { const h = World.lineTrace(a, b, { objectTypes: ["worldStatic"] }); return h && !h.startPenetrating && h.location ? h.location : null; };
  /** พื้นใต้จุดนี้ (มองจากระดับหัวลงไป) */
  const ground = (x, y, z) => { const h = trace({ x, y, z: z + 150 }, { x, y, z: z - 1200 }); return h ? { x, y, z: h.z } : null; };

  function path(me, yaw) {
    const f = { x: Math.cos(yaw * RAD), y: Math.sin(yaw * RAD) }, r = { x: -f.y, y: f.x }, out = [];
    const c = [[300, -SIDE / 2], [300, SIDE / 2], [300 + SIDE, SIDE / 2], [300 + SIDE, -SIDE / 2]].map(([a, b]) => ({ x: me.x + f.x * a + r.x * b, y: me.y + f.y * a + r.y * b }));
    let z = me.z;
    for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) {
      const a = c[i], b = c[(i + 1) % 4], g = ground(a.x + ((b.x - a.x) * k) / 6, a.y + ((b.y - a.y) * k) / 6, z);
      if (!g) return []; out.push(g); z = g.z + FEET;
    }
    return out;
  }
  /** วิถีโค้งจากมือ ไปจนชนพื้นหรือกำแพงจุดแรก */
  function arc(me, yaw) {
    const up = THROW_UP * RAD, y = yaw * RAD;   // ไปทางที่ตัวละครหัน ไม่ใช่ทางที่กล้องมอง
    const v = { x: Math.cos(up) * Math.cos(y) * SPEED, y: Math.cos(up) * Math.sin(y) * SPEED, z: Math.sin(up) * SPEED };
    const from = { x: me.x + Math.cos(y) * 60, y: me.y + Math.sin(y) * 60, z: me.z + 40 };
    const at = (t) => ({ x: from.x + v.x * t, y: from.y + v.y * t, z: from.z + v.z * t - (GRAVITY * t * t) / 2 });
    for (let t = 0; t < 8; t += 0.05) {
      const a = at(t), b = at(t + 0.05), h = trace(a, b);
      if (h) { const L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), k = L > 0 ? Math.hypot(h.x - a.x, h.y - a.y, h.z - a.z) / L : 0; return { from, v, t: Math.max(0.1, t + 0.05 * Math.min(1, k)) }; }
    }
    return { from, v, t: 0 }; // ไม่เจอพื้น เซิร์ฟจะบอกให้ลองที่อื่น
  }
  // ชูโนมขึ้นก่อน แล้วค่อยเหวี่ยง · ทุกท่ามีเวลาเลิก และ hold ต้องเป็น false เพราะค่าเดิมของเกมคือค้างท่าสุดท้าย ทำให้เดินไม่ได้
  let clipTimer = null, raising = false, posed = false;
  const clip = (path, q) => { try { LocalPlayer.playClip(path, q); } catch (e) { warn("clip", e); } };
  const clipStop = () => { if (!clipTimer) return; clearTimeout(clipTimer); clipTimer = null; raising = false; try { LocalPlayer.stopEmote(); } catch (e) { warn("stop clip", e); } };
  function throwIt(done) {
    posed = false; clipStop(); raising = true; clip(RAISE, { loop: true });
    clipTimer = setTimeout(() => {
      raising = false; clipTimer = setTimeout(clipStop, CLIP_MS);
      clip(THROW, { loop: false, hold: false }); done();
    }, RAISE_MS);
  }
  Events.on("pkgn:ask", (raw) => {
    const d = parse(raw);
    try {
      const me = LocalPlayer.getPosition(), look = view();
      if (!me) return;
      if (d.mode === "throw") return throwIt(() => { try { const at = LocalPlayer.getPosition(), b = LocalPlayer.getRotation(); reply({ id: d.id, ...(at && b ? arc(at, b.yaw) : {}) }); } catch (e) { warn("throw", e); reply({ id: d.id }); } });
      const y = look.yaw * RAD, one = () => { const g = ground(me.x + Math.cos(y) * 200, me.y + Math.sin(y) * 200, me.z); return g ? [g] : []; };
      reply({ id: d.id, pts: ["mesh", "stand", "skin"].includes(d.mode) ? one() : path(me, look.yaw) });
    } catch (e) { warn("ask", e); reply({ id: d.id }); }
  });

  // โมเดลขึ้นจริงไหม: ดูทุกครึ่งวินาที ไม่เกิน 6 วินาที
  const mats = (s) => { const v = s && s.slotMaterials; return [s && s.material, ...(v && typeof v === "object" ? Object.values(v) : [])].filter((m) => typeof m === "string").slice(0, 8); };
  let looking = null;
  Events.on("pkgn:look", (raw) => {
    const id = parse(raw).id; let n = 0;
    clearInterval(looking);
    const timer = looking = setInterval(() => {
      let s = null, r = "";
      try { s = World.worldObjectState(id); } catch { r = "unknown"; }
      if (s && s.actorLive) r = "ok"; else if (s && s.spawnFailed) r = "failed"; else if (++n >= 12 && !r) r = s ? "failed" : "missing";
      if (!r) return;
      clearInterval(timer); try { Events.emitServer("pkgn:seen", JSON.stringify({ r, id, mats: mats(s) })); } catch (e) { warn("seen", e); }
    }, 500);
  });

  // เกมไม่เล่นท่ากับของในมือ เลยขยับมุมให้ดูดิ้น (คนอื่นเห็นด้วย)
  let wig = null;
  /** ท่าแขนตอนถือ: เฉพาะช่วงบน เดินได้ · เล่นค้างเฟรมสุดท้ายแบบตอนปรับในคลัง */
  const poseStop = () => { if (!posed) return; posed = false; try { LocalPlayer.stopEmote(); } catch (e) { warn("stop pose", e); } };
  const wigStop = () => { if (wig) clearInterval(wig); wig = null; };
  Events.on("pkgn:wiggle", (raw) => {
    const d = parse(raw); wigStop();
    if (!d.on) { poseStop(); if (raising) clipStop(); return; }   // เลิกกลางคันตอนกำลังชู
    const o = d.offset || {}, t0 = Date.now(), k = d.soft ? 0.35 : 1;
    if (d.clip) { try { posed = LocalPlayer.playClip(d.clip, { loop: false, hold: true, upperBody: true }) !== false; } catch (e) { warn("pose", e); } } else poseStop();
    wig = setInterval(() => {
      const t = (Date.now() - t0) / 1000;
      try { LocalPlayer.setPropOffset(d.key, { ...o, roll: (o.roll || 0) + Math.sin(t * 13) * 14 * k, pitch: (o.pitch || 0) + Math.sin(t * 9 + 1) * 10 * k, scale: o.scale || 1 }); } catch (e) { warn("wiggle", e); wigStop(); }
    }, 50);
  });
  Events.on("resourceStop", (n) => { if (n !== RES) return; wigStop(); poseStop(); clipStop(); clearInterval(looking); });
})();
