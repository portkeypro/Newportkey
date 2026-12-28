// =====================================================================
// Portkey_Gnome (ฝั่งผู้เล่น)  v0.2.2 — ตัวลอง: วัดพื้น คำนวณวิถีเหวี่ยง ส่ายโนมในมือ
// =====================================================================
(() => {
  const RES = "Portkey_Gnome";
  const THROW = "/Game/Animation/Human/Hu_BM_Inv_Throw_Fwd_Long_anm.Hu_BM_Inv_Throw_Fwd_Long_anm";
  const RAISE = "/Game/Animation/Human/Hu_BM_Inv_Throw_Hold_Loop_anm.Hu_BM_Inv_Throw_Hold_Loop_anm";
  const PASS = "/Game/Animation/Human/Hu_BM_Inv_Throw_R2L_anm.Hu_BM_Inv_Throw_R2L_anm", PASS_MS = 900;
  const RAD = Math.PI / 180, GRAVITY = 980, FEET = 95, SPEED = 2000, SIDE = 300, RAISE_MS = 1200, CLIP_MS = 2500, THROW_UP = 35;
  const LEAD = 0.45;   // โนมหลุดมือหลังเริ่มท่าเหวี่ยง 0.45 วินาที วิ่งอยู่ก็ไปข้างหน้าอีก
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
  // ท่าเต็มตัวหลุดเมื่อเดิน: ถ้ากำลังเดินหรือวิ่ง เล่นเฉพาะช่วงบน ขาวิ่งต่อได้
  let act = null, pace = { x: 0, y: 0 }, lastAt = null;
  const moving = () => Math.hypot(pace.x, pace.y) > 40;
  const clip = (path, q) => { const up = moving(); act = { path, q, up }; try { LocalPlayer.playClip(path, up ? { ...q, upperBody: true } : q); } catch (e) { warn("clip", e); } };
  /** ความเร็วของเรา (ซม. ต่อวินาที) วัดทุก 0.2 วินาที */
  function track() {
    let p = null; try { p = LocalPlayer.getPosition(); } catch { /* ยังไม่พร้อม */ } if (!p) return;
    const t = Date.now(); if (lastAt && t - lastAt.t < 200) return;
    if (lastAt) { const s = (t - lastAt.t) / 1000, v = { x: (p.x - lastAt.x) / s, y: (p.y - lastAt.y) / s }; pace = s < 1 && Math.hypot(v.x, v.y) < 1500 ? v : { x: 0, y: 0 }; }
    lastAt = { x: p.x, y: p.y, t };
    if (raising && act && !act.up && moving()) clip(act.path, act.q);   // ออกเดินตอนกำลังชู
  }
  // ถือค้างไว้: คลิกซ้าย = ขว้าง ระหว่างนั้นห้ามร่ายคาถา (คลิกเดียวกัน และการร่ายทำให้ท่าถือหลุด)
  let carrying = false, castOff = false;
  const lockCast = (on) => { if (castOff === on) return; castOff = on; try { LocalPlayer.setCastingEnabled(!on); } catch (e) { warn("casting", e); } };
  const onClick = () => { if (!carrying) return; carrying = false; try { Events.emitServer("pkgn:throw", "{}"); } catch (e) { warn("throw", e); } };
  try { Key.bind("mouse1", "down", onClick); } catch (e) { warn("bind mouse1", e); }
  const clipStop = () => { if (!clipTimer) return; clearTimeout(clipTimer); clipTimer = null; raising = false; act = null; if (!carrying) lockCast(false); try { LocalPlayer.stopEmote(); } catch (e) { warn("stop clip", e); } };
  /** ท่าเหวี่ยงของเกมใช้มือซ้าย: ถือมือขวาอยู่ = ส่งไปมือซ้ายก่อน (เซิร์ฟย้ายตัวโนมตอนกลางท่าส่ง) */
  function throwIt(pass, done) {
    carrying = false; posed = false; clipStop(); raising = true; lockCast(true);
    const raise = () => {
      clip(RAISE, { loop: true, blendIn: 0.3 });
      clipTimer = setTimeout(() => {
        raising = false; clipTimer = setTimeout(clipStop, CLIP_MS);
        clip(THROW, { loop: false, hold: false, blendIn: 0.12, blendOut: 0.4 }); done();
      }, RAISE_MS);
    };
    if (!pass) return raise();
    clip(PASS, { loop: false, hold: true, blendIn: 0.2 });   // ค้างท่าจบไว้จนต่อท่าชู แขนไม่ตกกลางทาง
    clipTimer = setTimeout(raise, PASS_MS);
  }
  Events.on("pkgn:ask", (raw) => {
    const d = parse(raw);
    try {
      const me = LocalPlayer.getPosition(), look = view();
      if (!me) return;
      if (d.mode === "throw") return throwIt(d.pass === true, () => { try { const at = LocalPlayer.getPosition(), b = LocalPlayer.getRotation(); reply({ id: d.id, ...(at && b ? arc(moving() ? { x: at.x + pace.x * LEAD, y: at.y + pace.y * LEAD, z: at.z } : at, b.yaw) : {}) }); } catch (e) { warn("throw", e); reply({ id: d.id }); } });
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
  // ---- ท่าดิ้นในมือ: บิดรอบตัว + ส่ายซ้ายขวา คิดตามแกนของโนมเอง (x ข้าง · y หน้า · z หัว) หมุนรอบจุดที่มือจับ ----
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  /** หมุน v รอบแกน a (ยาว 1) ไป t เรเดียน */
  const about = (a, t, v) => { const c = Math.cos(t), k = dot(a, v) * (1 - c), x = cross(a, v); return v.map((n, i) => n * c + x[i] * Math.sin(t) + a[i] * k); };
  /** ค่าก้ม/หัน/ตะแคง → 3 แกน และกลับ (สูตรเดียวกับแกนลากของ Portkey_Bag) */
  function axesOf({ pitch, yaw, roll }) {
    const p = pitch * RAD, y = yaw * RAD, r = roll * RAD, cp = Math.cos(p), sp = Math.sin(p), cy = Math.cos(y), sy = Math.sin(y), cr = Math.cos(r), sr = Math.sin(r);
    return [[cp * cy, cp * sy, sp], [sr * sp * cy - cr * sy, sr * sp * sy + cr * cy, -sr * cp], [-(cr * sp * cy + sr * sy), cy * sr - cr * sp * sy, cr * cp]];
  }
  function anglesOf([x, y, z]) {
    const yaw = Math.atan2(x[1], x[0]), side = [-Math.sin(yaw), Math.cos(yaw), 0];
    return { pitch: Math.atan2(x[2], Math.hypot(x[0], x[1])) / RAD, yaw: yaw / RAD, roll: Math.atan2(dot(z, side), dot(y, side)) / RAD };
  }
  const signed = (p, y, r) => { const f = (h) => ({ pitch: h.pitch * p, yaw: h.yaw * y, roll: h.roll * r }); return { to: (h) => axesOf(f(h)), from: (m) => f(anglesOf(m)) }; };
  const flip = (m) => [0, 1, 2].map((i) => m.map((a) => a[i]));
  const ROTS = { a: signed(-1, -1, -1), s: signed(1, 1, 1), p: signed(-1, 1, -1), y: signed(1, -1, 1), b: { to: (h) => flip(axesOf(h)), from: (m) => anglesOf(flip(m)) } };
  const TWIST = 28, SWAY = 32;   // องศาตอนดิ้นแรงสุด
  function wriggler(o, rot) {
    const n = (k) => Number(o[k]) || 0, m = rot.to({ pitch: n("pitch"), yaw: n("yaw"), roll: n("roll") }), at = [n("x"), n("y"), n("z")];
    return (t) => {
      const hard = 0.45 + 0.55 * Math.max(0, Math.sin(t * 1.7) * 0.7 + Math.sin(t * 2.9 + 1) * 0.5) / 1.2;   // ดิ้นสุดแรงเป็นพักๆ
      const twist = (Math.sin(t * 11) * 0.75 + Math.sin(t * 17.3 + 1) * 0.25) * TWIST * hard * RAD, sway = (Math.sin(t * 7.9 + 0.6) * 0.75 + Math.sin(t * 13.7 + 2) * 0.25) * SWAY * hard * RAD;
      const move = (v) => about(m[1], sway, about(m[2], twist, v)), p = move(at);
      return { x: p[0], y: p[1], z: p[2], ...rot.from(m.map(move)) };
    };
  }

  let wig = null;
  /** ท่าแขนตอนถือ: เฉพาะช่วงบน เดินได้ · เล่นค้างเฟรมสุดท้ายแบบตอนปรับในคลัง */
  const poseStop = () => { if (!posed) return; posed = false; try { LocalPlayer.stopEmote(); } catch (e) { warn("stop pose", e); } };
  const wigStop = () => { if (wig) clearInterval(wig); wig = null; };
  Events.on("pkgn:wiggle", (raw) => {
    const d = parse(raw); wigStop();
    if (!d.on) { carrying = false; poseStop(); if (raising) clipStop(); if (!clipTimer) lockCast(false); return; }   // เลิกกลางคันตอนกำลังชู
    const o = d.offset || {}, t0 = Date.now(), w = wriggler(o, ROTS[d.rot] || ROTS.s);
    if (d.clip) { try { posed = LocalPlayer.playClip(d.clip, { loop: false, hold: true, upperBody: true }) !== false; } catch (e) { warn("pose", e); } } else poseStop();
    if (d.carry) { if (clipTimer) { clearTimeout(clipTimer); clipTimer = null; raising = false; act = null; } carrying = true; lockCast(true); }   // ขว้างไม่ได้ กลับมาถือต่อ: ท่าถือต้องไม่ถูกเวลาเลิกท่าเหวี่ยงตัด
    wig = setInterval(() => {
      track();
      if (d.still) return;   // ตัวที่มีท่าทางของตัวเอง ไม่ต้องขยับให้
      const t = (Date.now() - t0) / 1000;
      try { LocalPlayer.setPropOffset(d.key, { ...w(t), scale: o.scale || 1 }); } catch (e) { warn("wiggle", e); wigStop(); }
    }, 40);
  });
  Events.on("resourceStop", (n) => { if (n !== RES) return; carrying = false; wigStop(); poseStop(); clipStop(); lockCast(false); clearInterval(looking); });
})();
