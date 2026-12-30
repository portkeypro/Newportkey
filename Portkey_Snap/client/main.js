// =====================================================================
// Portkey_Snap (ฝั่งผู้เล่น)  v1.3.0
// - ใช้สำรับไพ่: เช็กพื้นตรงที่ยืนว่าราบและกว้างพอไหม แล้วบอกเซิร์ฟ
// - กด Alt ค้างใกล้กองไพ่ = เพชรขึ้น ปล่อย = ร่วมวง (ui/overlay.html ไม่รับเมาส์)
// - หน้าต่างตั้งวง รอเพื่อน เล่น จบเกม (ui/snap.html รับเมาส์และปุ่ม F / Space)
// แสดงผลและส่งปุ่มอย่างเดียว กติกา เงิน และเวลาตัดสินที่เซิร์ฟ
// =====================================================================
(() => {
 try {
  const RES = "Portkey_Snap", FEET = 95, PICK_R = 0.42, FLOOR_CM = 200;
  const UI = (p) => `fw://resources/${RES}/ui/${p}.html`;
  const warn = (what, e) => console.warn(`[${RES}] ${what}:`, e && e.message ? e.message : e);
  const quiet = (fn) => { try { return fn(); } catch { return undefined; } };
  const safe = (label, fn) => (...a) => { try { return fn(...a); } catch (e) { warn(label, e); return undefined; } };
  const parse = (p) => { if (typeof p !== "string") return p || {}; try { return JSON.parse(p) || {}; } catch { return {}; } };
  const on = (name, fn) => { try { Events.on(name, safe(name, fn)); } catch (e) { warn(`listen ${name}`, e); } };
  const tell = (name, d) => quiet(() => Events.emitServer(`pksnap:${name}`, d || {}));
  const every = (ms, label, fn) => setInterval(safe(label, fn), ms);
  const rad = (a) => (a * Math.PI) / 180, r4 = (v) => Math.round(v * 1e4) / 1e4, r1 = (v) => Math.round(v * 10) / 10;
  const myPos = () => quiet(() => LocalPlayer.getPosition()) || null;
  const myYaw = () => rad(Number((quiet(() => LocalPlayer.getRotation()) || {}).yaw) || 0);
  function notify(text, ok) {
    if (quiet(() => Events.listenerCount("portkey:note") > 0) && quiet(() => { Events.emit("portkey:note", JSON.stringify({ res: RES, text: String(text), ok })); return true; })) return;
    quiet(() => Game.notify(String(text)));
  }

  let list = [], nearCm = 250, near = [], otherUi = false, hudHid = false, walking = false;
  let page = null;      // { id, ready, queue }
  let chair = null;     // ที่นั่ง: { x, y, z, yaw, pose, exit, at, lost }
  let game = false;     // อยู่ในวงแล้ว (ปิดหน้าต่างเองไม่ได้ ต้องกดลุก)
  let lastScan = "", fps = 0, lastKey = "";
  on("portkey:uiOpen", (v) => { if (!page) otherUi = v === true || v === "true" || !!(v && v.open === true); });
  on("portkey:adminOpen", (v) => { otherUi = v === true || v === "true"; });

  // ---------------- จอใส: เพชรบนกองไพ่ ----------------
  let ov = null, ovReady = false, ovLast = "", aspect = 16 / 9;
  function overlay() {
    try { ov = Web.createView(UI("overlay"), { focus: false, zIndex: 7 }); } catch (e) { warn("overlay", e); ov = null; return; }
    Web.on(ov, "ov:ready", (raw) => { const a = Number(parse(raw).aspect); if (a > 0) aspect = a; ovReady = true; ovLast = ""; draw(); });
  }
  function draw() {
    if (!ovReady) return;
    const st = { pts: hold ? pts : [], on: hold ? target : null }, j = JSON.stringify(st);
    if (j !== ovLast) { ovLast = j; quiet(() => Web.emit(ov, "ov:set", st)); }
  }
  let hold = false, target = null, pts = [], upSince = 0, swallowed = false, altOk = false, lookAt = 0;
  const isDown = () => !!quiet(() => Key.isDown("alt"));
  const busy = () => !!(page || chair || walking || otherUi || hudHid);
  function swallow(v) { if (swallowed === v) return; if (quiet(() => { Game.setKeySwallowed("alt", v); return true; })) swallowed = v; }
  function scan() { const at = busy() ? null : myPos(); near = at ? list.filter((t) => Math.hypot(t.x - at.x, t.y - at.y) <= nearCm && Math.abs(t.z - at.z) < FLOOR_CM) : []; }
  function aim() {
    if (hold && !isDown()) { const t = Date.now(); if (!upSince) upSince = t; else if (t - upSince > 200) hold = false; } else upSince = 0;   // สลับจอระหว่างกด = ยกเลิก
    if (busy()) { hold = false; near = []; }
    pts = []; target = null; let best = PICK_R;
    for (const t of near) {
      const p = quiet(() => Camera.worldToScreen({ x: t.x, y: t.y, z: t.z + 10 })); if (!p || !Number.isFinite(p.x)) continue;
      pts.push({ id: t.id, x: r4(p.x), y: r4(p.y) });
      const d = Math.hypot((p.x - 0.5) * aspect, p.y - 0.5); if (d < best) { best = d; target = t.id; }
    }
    if (!isDown()) swallow(!!target);
    draw();
  }
  function onAlt(down) {
    if (down) { scan(); if (!near.length) return; hold = true; upSince = 0; return aim(); }
    if (!hold) return;
    aim(); const id = target, ok = hold; hold = false; draw();
    if (ok && id && !busy() && Date.now() - lookAt > 500) { lookAt = Date.now(); tell("look", { id }); }
  }

  // ---------------- หน้าต่าง ----------------
  function toPage(ev, d) { if (!page) return; if (page.ready) quiet(() => Web.emit(page.id, ev, d)); else page.queue.push([ev, d]); }
  function openPage(ev, d) {
    if (page) return toPage(ev, d);
    let id = null; try { id = Web.createView(UI("snap"), { focus: true, zIndex: 118 }); } catch (e) { warn("page", e); }
    if (id === null || id === undefined) { notify("เปิดหน้าต่างไพ่ไม่ได้ ลองใหม่อีกครั้ง", false); if (game) tell("leave"); return; }
    page = { id, ready: false, queue: [[ev, d]] };
    quiet(() => Web.focusView(id, true)); quiet(() => Events.emit("portkey:uiOpen", true));
    const hear = (n, fn) => Web.on(id, `s:${n}`, safe(n, (raw) => { if (page && page.id === id) fn(parse(raw)); }));
    hear("ready", () => { page.ready = true; for (const [e, x] of page.queue.splice(0)) quiet(() => Web.emit(id, e, x)); });
    hear("close", () => { if (!game) { tell("cancel"); closePage(); } });
    for (const n of ["open", "accept", "start", "leave", "top", "flip", "slap", "pose"]) hear(n, (x) => tell(n, x));
    hear("key", (x) => { lastKey = `${String(x.k || "").slice(0, 20)} ${String(x.r || "").slice(0, 30)}`; });
    hear("fps", (x) => { fps = Math.round(Number(x.v) || 0); });
  }
  function closePage() {
    if (!page) return;
    const p = page; page = null;
    quiet(() => Web.focusView(p.id, false)); quiet(() => Web.destroyView(p.id)); quiet(() => Events.emit("portkey:uiOpen", false));
  }

  // ---------------- นั่ง / ลุก ----------------
  function hold1(c) { try { return LocalPlayer.anchor({ x: c.x, y: c.y, z: c.z, yaw: c.yaw, camera: false, seated: true }) !== false; } catch (e) { warn("anchor", e); return false; } }
  function pose(c) { quiet(() => Events.emit("portkey:clipStart", JSON.stringify({ by: RES }))); try { LocalPlayer.playClip(c.pose, { loop: true }); } catch (e) { warn("clip", e); } }
  function release(exit) { quiet(() => LocalPlayer.stopEmote()); try { LocalPlayer.releaseAnchor(exit); } catch { quiet(() => LocalPlayer.releaseAnchor()); } }
  let sitSeq = 0;
  function sit(d, tries, seq) {
    if (seq !== sitSeq) return;
    if (!hold1(d)) { if (tries > 0) setTimeout(safe("sit", () => sit(d, tries - 1, seq)), 400); else { walking = false; tell("sat", { ok: false }); } return; }
    walking = false; chair = { ...d, at: Date.now(), lost: 0 }; pose(chair); checkFeet(); tell("sat", { ok: true });
  }
  function stand() { sitSeq++; walking = false; if (!chair) return; const c = chair; chair = null; if (quiet(() => LocalPlayer.getAnchor()) !== null) release(c.exit); else quiet(() => LocalPlayer.stopEmote()); }
  /** โดนดึงออกจากที่นั่ง: นั่งใหม่ */
  function watch() {
    if (!chair || Date.now() - chair.at < 800) return;
    if (quiet(() => LocalPlayer.getAnchor()) !== null) { chair.lost = 0; return; }
    const at = myPos(); if (!at || Math.hypot(at.x - chair.x, at.y - chair.y) > 300) return;   // ไปไกลแล้ว เซิร์ฟตัดสิน
    if (Date.now() - chair.lost > 1000) { chair.lost = Date.now(); if (hold1(chair)) pose(chair); }
  }

  // ---------------- หาที่กางไพ่ ----------------
  const trace = (a, b) => { const h = quiet(() => World.lineTrace(a, b)), p = h && (h.location || h.position); return p && Number.isFinite(p.z) ? p : null; };
  const drop = (x, y, top, bottom) => { const p = trace({ x, y, z: top }, { x, y, z: bottom }); return p ? p.z : null; };
  const toward = (a, b) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  /** จุดนี้มีน้ำเหนือพื้นไหม */
  const wet = (p, z) => { const h = quiet(() => World.lineTrace({ x: p.x, y: p.y, z: z + 250 }, { x: p.x, y: p.y, z: z - 5 }, { objectTypes: ["shallowWater", "deepWater"] })); return !!(h && /water/i.test(String(h.objectType || ""))); };
  /** วงบนพื้นตรงหน้า: ที่ 1 คือจุดที่ยืนอยู่ กองไพ่อยู่ข้างหน้า ต้องราบและไม่มีกำแพงคั่น */
  function findFloor(at, RING) {
    const feet = at.z - FEET, yaw = myYaw(), x = at.x + Math.cos(yaw) * RING, y = at.y + Math.sin(yaw) * RING;
    const mine = drop(at.x, at.y, feet + 60, feet - 40), z = drop(x, y, feet + 90, feet - 60);
    if (mine === null) return { no: "none" };
    if (wet(at, mine) || wet({ x, y }, mine)) return { no: "water" };
    if (trace({ x: at.x, y: at.y, z: mine + 60 }, { x, y, z: mine + 60 })) return { no: "wall" };
    if (z === null || Math.abs(z - mine) > 18) return { no: "steep" };
    const seats = [[r1(at.x), r1(at.y), r1(mine), r1((yaw * 180) / Math.PI)]];
    for (let i = 1; i < 6; i++) {
      const a = yaw + Math.PI + (i * Math.PI) / 3, sx = x + Math.cos(a) * RING, sy = y + Math.sin(a) * RING, sz = drop(sx, sy, z + 90, z - 60);
      if (sz === null || Math.abs(sz - z) > 18 || trace({ x, y, z: z + 45 }, { x: x + Math.cos(a) * (RING + 35), y: y + Math.sin(a) * (RING + 35), z: z + 45 })) continue;
      seats.push([r1(sx), r1(sy), r1(sz), r1(toward({ x: sx, y: sy }, { x, y }))]);
    }
    return seats.length >= 2 ? { x, y, z, seats } : { no: "wall" };
  }
  const NO = { none: "ไม่เจอพื้น", steep: "พื้นเอียง", wall: "ติดกำแพงหรือแคบ", water: "อยู่ในน้ำ" };
  on("pksnap:scan", (raw) => {
    const d = parse(raw), at = myPos(), f = (at && quiet(() => findFloor(at, Number(d.far) || 105))) || { no: "none" };
    lastScan = f.no ? NO[f.no] : `ที่นั่ง ${f.seats.length}`;
    tell("scan", { ...f, tok: d.tok });
  });

  // ---------------- เท้าไม่ทับของตรงกลาง ----------------
  // ชื่อกระดูกเท้าของแต่ละโครงตัวไม่เหมือนกัน ลองไปทีละชื่อ · ไม่เจอเลย = ใช้ระยะที่เซิร์ฟคำนวณไว้
  const ANKLE = [["foot_l", "LeftFoot", "L_Foot", "Foot_L", "l_foot", "lFoot", "SKT_LeftFootSocket"], ["foot_r", "RightFoot", "R_Foot", "Foot_R", "r_foot", "rFoot", "SKT_RightFootSocket"]];
  const TOE = [["ball_l", "LeftToeBase", "LeftToe", "L_Toe", "Toe_L", "l_toe", "toe_l", "L_Ball"], ["ball_r", "RightToeBase", "RightToe", "R_Toe", "Toe_R", "r_toe", "toe_r", "R_Ball"]];
  const bone = (names) => { for (const n of names) { const v = quiet(() => LocalPlayer.getBonePosition(n)); if (v && Number.isFinite(v.x) && Number.isFinite(v.y)) return v; } return null; };
  let feetLog = "";
  /** ข้อเท้า โคนนิ้ว และปลายรองเท้าของทั้งสองข้าง */
  function feet(c) {
    const out = [];
    for (const i of [0, 1]) {
      const a = bone(ANKLE[i]), t = bone(TOE[i]); if (a) out.push(a); if (t) out.push(t);
      let dx = Math.cos(rad(c.yaw)), dy = Math.sin(rad(c.yaw)); if (a && t) { const l = Math.hypot(t.x - a.x, t.y - a.y); if (l > 3) { dx = (t.x - a.x) / l; dy = (t.y - a.y) / l; } }
      const from = t || a, far = t ? 9 : 22; if (from) out.push({ x: from.x + dx * far, y: from.y + dy * far });
    }
    return out;
  }
  /** วัดเท้าจริงหลังนั่ง ใกล้ของตรงกลางไป = ถอยออกเอง (ไม่ถอยลงเหวหรือเข้ากำแพง) */
  function clearFeet(seq) {
    const c = chair; if (seq !== sitSeq || !c || !c.guard) return;
    const q = c.guard, l = Math.hypot(c.x - q.x, c.y - q.y); if (!(l > 1)) return;
    const ux = (c.x - q.x) / l, uy = (c.y - q.y) / l, pts2 = feet(c).filter((p) => Math.hypot(p.x - c.x, p.y - c.y) < 200); if (!pts2.length) { feetLog = "อ่านเท้าไม่ได้ ใช้ระยะที่คำนวณไว้"; return; }
    let need = 0; for (const p of pts2) { const x = p.x - q.x, y = p.y - q.y, u = x * ux + y * uy, v = Math.abs(y * ux - x * uy); if (v < q.hv + q.gap) need = Math.max(need, q.hu + q.gap - u); }
    if (need < 1) { feetLog = `เท้าพ้นแล้ว${c.moved ? ` ถอยไป ${Math.round(c.moved)} ซม.` : ""}`; return; }
    const by = Math.min(need + 1, 45 - (c.moved || 0)), to = { x: c.x + ux * by, y: c.y + uy * by };
    if (by < 1 || trace({ x: c.x, y: c.y, z: c.z + 45 }, { x: to.x + ux * 25, y: to.y + uy * 25, z: c.z + 45 })) { feetLog = "เท้ายังใกล้ แต่ข้างหลังไม่มีที่ถอย"; return; }
    const z = drop(to.x, to.y, c.z + 60, c.z - 60); if (z === null || Math.abs(z - c.z) > 40) { feetLog = "เท้ายังใกล้ แต่พื้นข้างหลังไม่เรียบ"; return; }
    if (!hold1({ ...c, ...to })) return;
    Object.assign(c, to, { moved: (c.moved || 0) + by }); pose(c); feetLog = `ถอยออก ${Math.round(c.moved)} ซม. ให้เท้าพ้น`;
  }
  /** ท่าต้องโหลดก่อน เท้าจึงอยู่ที่จริง: วัดหลายรอบ */
  function checkFeet() { const seq = sitSeq; feetLog = ""; for (const ms of [900, 1900, 3500]) setTimeout(safe("feet", () => clearFeet(seq)), ms); }

  // ---------------- จากเซิร์ฟ ----------------
  on("pksnap:list", (raw) => { const d = parse(raw); list = (Array.isArray(d.list) ? d.list : []).filter((t) => t && [t.x, t.y, t.z].every(Number.isFinite)); nearCm = Number(d.near) || 250; });
  on("pksnap:setup", (raw) => { if (!game) openPage("s:setup", parse(raw)); });
  on("pksnap:join", (raw) => { if (!game) openPage("s:join", parse(raw)); });
  on("pksnap:msg", (raw) => { const d = parse(raw); if (!d.msg) return; if (page) toPage("s:msg", d); else notify(d.msg, d.ok); });
  on("pksnap:go", () => { sitSeq++; closePage(); game = true; walking = true; chair = null; if (quiet(() => LocalPlayer.getAnchor())) release(); });
  on("pksnap:sit", (raw) => { sit(parse(raw), 7, ++sitSeq); });
  on("pksnap:state", (raw) => { game = true; openPage("s:state", parse(raw)); });
  on("pksnap:card", (raw) => { const d = parse(raw); tell("ack", { n: d.n }); toPage("s:card", d); });
  for (const n of ["won", "wrong", "burn", "out", "turn", "top"]) on(`pksnap:${n}`, (raw) => toPage(`s:${n}`, parse(raw)));
  on("pksnap:end", () => { game = false; closePage(); stand(); });
  on("pksnap:check", () => { scan(); tell("check", { list: list.length, near: near.length, view: ovReady, alt: altOk, scan: lastScan, fps, key: lastKey, feet: feetLog }); });
  on("portkey:hudHide", (raw) => { hudHid = raw === true || raw === "true"; draw(); });

  // ---------------- เริ่ม / หยุด ----------------
  overlay();
  for (const [dir, v] of [["down", true], ["up", false]]) { try { altOk = Key.bind("alt", dir, safe("alt", () => onAlt(v))) !== false; } catch (e) { altOk = false; warn("bind alt", e); } }
  every(250, "scan", scan);
  every(16, "aim", () => { if (hold || near.length || swallowed) aim(); });
  every(120, "watch", watch);
  on("resourceStop", (name) => { if (name !== RES) return; swallow(false); game = false; closePage(); stand(); if (ov !== null) quiet(() => Web.destroyView(ov)); ov = null; });
  tell("hello");
 } catch (e) { try { console.error("[Portkey_Snap] client disabled:", e && e.message ? e.message : e); } catch { /* ไม่เป็นไร */ } }
})();
