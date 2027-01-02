// =====================================================================
// Portkey_Skills (ฝั่งผู้เล่น)  v1.19.0
// - v1.18.0 🎓 ฝึกคาถาด้วยมินิเกมลากเส้นของเกม (การ์ดกด F, ui/lesson.html)
// - v1.17.0 แป้นพิมพ์ไทยก็กด 1-4 ร่ายคาถาได้
// - v1.14.0 สลับชุดคาถาด้วยลูกกลิ้งเมาส์อย่างเดียว (ปิดปุ่ม F1-F4 และ 5-8 ของเกม)
// - v1.12.0 เปิด/ปิดสมุดคาถาด้วยปุ่ม I (เดิม T) · T เหลือแค่แชท
// - v1.11.0 ช่องคาถาโล่งจนกว่าผู้เล่นจะวางเอง · ที่วางไว้เซิร์ฟจำให้ (เข้าเกม / เกิดใหม่ได้คืน)
// - v1.10.0 Swift ใช้มานา: แจ้งเซิร์ฟตอนหายตัวแวบ · มานาไม่พอ = ถอด Swift ไว้ก่อน ยังกลิ้งหลบได้
// - v1.9.0 id จริงของ Talent ครบ + ใส่ความสามารถซ้ำถ้าไม่ติด · แถบคาถาซ่อนเองเมื่อไม่ได้ใช้ (v1.10.0 = 1 นาที)
// - v1.8.0 📖 สมุดคาถาของเซิร์ฟ (ปิดหน้า T ของเกมไว้) · เปิดไม่ได้ = คืนหน้าของเกมให้
// - รับรายการสกิลจากเซิร์ฟ แล้วสั่งเกม: ปลดคาถาที่มี · ล็อกคาถาที่ไม่มี (รวมของในเซฟเดิม) · ให้ / ถอน Talent
// - แต้ม Talent ของเกมตั้งเป็น 0 (ได้ Talent จากแอดมิน / คัมภีร์เท่านั้น)
// - ส่งรายงานกลับเซิร์ฟ (ไว้ใช้ /skillcheck): ชื่อคาถาที่เกมรู้จัก · id Talent ที่หาเจอ
// - v1.2.0 กด T = ซ่อนแชท · ปิดสมุด = แชทกลับมา
// - v1.3.0 แถบคาถาแบบเกม + ตัวเลขคูลดาวน์ (ซ่อนแถบเดิมของเกมระหว่างเปิด)
// ทุกอย่างอยู่ใน try: ถ้าคำสั่งไหนไม่มีในเกมเวอร์ชันนี้ ระบบนี้ปิดตัวเองเงียบ ๆ ไม่ทำให้เข้าเซิร์ฟไม่ได้
// =====================================================================
(() => {
 try {
  const RES = "Portkey_Skills";
  const parse = (p) => { if (typeof p !== "string") return p; try { return JSON.parse(p); } catch { return null; } };
  // แจ้งเตือนกลาง (sixski-hud 3.2.0 ขึ้นไป) · ไม่มี = ใช้แบบเดิม
  const noteOn = () => { try { return Events.listenerCount("portkey:note") > 0; } catch { return false; } };
  const note = (d) => { if (!noteOn()) return false; try { Events.emit("portkey:note", JSON.stringify({ res: RES, ...d })); return true; } catch { return false; } };
  const notify = (t, ok) => { if (note({ text: String(t), ok })) return; try { Game.notify(t); } catch { /* ไม่เป็นไร */ } };
  const warn = (label, e) => { try { console.warn(`[${RES}] ${label}:`, e && e.message ? e.message : e); } catch { /* ไม่เป็นไร */ } };
  const safe = (label, fn) => (...a) => { try { return fn(...a); } catch (e) { warn(label, e); return undefined; } };
  const on = (name, fn) => { try { Events.on(name, safe(name, fn)); } catch (e) { warn(`listen ${name}`, e); } };
  const toServer = (ev, d) => { try { Events.emitServer(ev, JSON.stringify(d || {})); } catch (e) { warn(`emit ${ev}`, e); } };
  const norm = (s) => String(s == null ? "" : s).toLowerCase().replace(/[^a-z0-9]/g, "");
  const has = (o, k) => o && typeof o[k] === "function";

  let policy = null;           // ล่าสุดจากเซิร์ฟ
  let resolved = {};           // talentKey -> id ในเกม
  let retry = null;

  // ---------------- Talent: หา id ในเกมจากชื่อ ----------------
  const ID_FIELDS = ["id", "ID", "Id", "perkId", "PerkID", "perkID", "key", "name", "Name"];
  function entryId(e) {
    if (typeof e === "string") return e;
    if (!e || typeof e !== "object") return null;
    for (const f of ID_FIELDS) if (typeof e[f] === "string" && e[f]) return e[f];
    return null;
  }
  function entryTexts(e) {
    if (typeof e === "string") return [norm(e)];
    const out = [];
    if (e && typeof e === "object") for (const v of Object.values(e)) if (typeof v === "string" && v) out.push(norm(v));
    return out;
  }
  function gameTalents() {
    if (typeof Talents === "undefined" || !has(Talents, "list")) return null;
    if (has(Talents, "available") && !Talents.available()) return null;
    const list = Talents.list();
    return Array.isArray(list) ? list : null;
  }
  // จับคู่: id ที่เซิร์ฟบอกมา (ตรงตัว) > ชื่อเต็มตรงกัน > ชื่อเป็นส่วนหนึ่งของข้อความ
  function resolve(talents, list) {
    const ids = list.map(entryId);
    const texts = list.map(entryTexts);
    const used = new Set();
    const out = {};
    for (const t of talents) {
      if (t.id && ids.includes(t.id)) { out[t.key] = t.id; used.add(t.id); }
    }
    for (const pass of ["eq", "inc"]) {
      for (const t of talents) {
        if (out[t.key] || t.id) continue;   // v1.9.0 รู้ id จริงแล้ว ไม่เดาจากชื่อ
        const n = norm(t.en);
        for (let i = 0; i < list.length; i++) {
          const id = ids[i]; if (!id || used.has(id)) continue;
          // "inc": ข้อความยาวกว่าที่มีชื่อนี้อยู่ แต่ตัวถัดไปไม่ใช่ i (กัน Sense of Secrecy I ไปจับ ...II)
          const hit = pass === "eq" ? texts[i].some((x) => x === n) : texts[i].some((x) => { const j = x.indexOf(n); return j >= 0 && x[j + n.length] !== "i"; });
          if (hit) { out[t.key] = id; used.add(id); break; }
        }
      }
    }
    return out;
  }

  // ---------------- ช่องคาถา (4 ช่อง x 4 ชุด) ----------------
  // v1.11.0 ไม่ใส่คาถาให้เอง: ช่องเป็นไปตามที่ผู้เล่นวางในสมุดเท่านั้น (เซิร์ฟจำไว้กับตัวละคร) · ไม่เคยวาง = โล่ง
  // ช่องที่เป็นคาถาที่ยังไม่มี / ถูกล็อก = เว้นว่างไว้ก่อน (ยังจำไว้ ได้คาถาคืนแล้วกลับมาเอง)
  let want = null, wantCid = null;   // [ชุด][ช่อง] = key หรือ null
  const slotName = (key) => (key && (policy.slotNames || []).find((n) => keyOf(n) === key)) || null;
  // force: เข้าเกมครั้งแรก · respawn: เกมล้างช่องตอนเกิดใหม่
  function fixSlots(force, respawn) {
    if (typeof Spells === "undefined" || !has(Spells, "loadout") || !has(Spells, "setLoadoutSlot")) return null;
    const own = new Set((policy.ownNames || []).map(norm)), out = { cleared: 0, filled: 0 };
    const sets = [0, 1, 2, 3].map((i) => { try { const lo = Spells.loadout(i); return lo && Array.isArray(lo.slots) ? lo.slots : null; } catch { return null; } });
    // สมุดใช้ไม่ได้ = ผู้เล่นวางจากหน้าของเกม: ไม่ทับของที่วาง แค่ล้างคาถาที่ล็อก
    const follow = !!want && (force || useBook() || (respawn && sets.every((l) => !l || l.every((x) => x == null))));
    const put = (slot, name, i) => { try { if (Spells.setLoadoutSlot(slot, name, i, false)) out[name == null ? "cleared" : "filled"]++; } catch (e) { warn(`slot ${i}/${slot}`, e); } };
    // ล้างช่องที่ไม่ตรงให้หมดก่อน แล้วค่อยวาง (กันคาถาเดียวกันค้างอยู่ 2 ช่องระหว่างย้าย)
    const todo = [];
    sets.forEach((slots, i) => {
      if (slots) slots.forEach((sp, slot) => {
        const name = follow ? slotName(want[i][slot]) : sp != null && own.has(norm(sp)) ? sp : null;
        if ((sp == null ? "" : norm(sp)) === (name == null ? "" : norm(name))) return;
        if (sp != null) put(slot, null, i);
        if (name != null) todo.push([slot, name, i]);
      });
    });
    for (const t of todo) put(...t);
    return out;
  }

  // v1.9.0 เกมบันทึกว่ามี Talent แต่ความสามารถไม่ติดกับตัวละคร (ไม่มี tag) › ใส่ซ้ำ ไม่เกิน 3 ครั้งต่อ Talent ต่อการเกิดหนึ่งครั้ง
  let tagTries = {}, repaired = 0;
  const lacksTag = (t) => { const id = resolved[t.key]; return !!(id && t.own && t.tag && Talents.has(id) && !Talents.hasAbilityTag(t.tag)); };
  const repairTalents = safe("repair", () => {
    if (!policy || typeof Talents === "undefined" || !has(Talents, "hasAbilityTag") || !has(Talents, "addAbility") || !gameTalents()) return;
    for (const t of policy.talents || []) {
      if (!lacksTag(t) || (tagTries[t.key] || 0) >= 3) continue;
      tagTries[t.key] = (tagTries[t.key] || 0) + 1;
      try { if (Talents.addAbility(resolved[t.key])) repaired++; } catch (e) { warn(`addAbility ${t.key}`, e); }
    }
  });
  function swiftState() {
    const t = (policy.talents || []).find((x) => x.key === "swift"), id = t && resolved.swift;
    if (!t) return "";
    if (!id) return "id not found";
    if (policy.swiftHold) return "paused (not enough mana)";
    if (!Talents.has(id)) return "not granted";
    return has(Talents, "hasAbilityTag") ? (Talents.hasAbilityTag(t.tag) ? "OK (hold dodge)" : "granted, ability missing") : "granted";
  }

  // ---------------- นำไปใช้ ----------------
  const logicMine = new Set();   // v1.7.0 ชื่อที่ปลดผ่าน Doors.setLock (ไว้ล็อกกลับ)
  // v1.14.0 ปุ่มสลับชุดของเกมใช้ไม่ได้ (ลูกกลิ้งยังใช้ได้) · ปุ่มยังส่งถึงระบบอื่น เช่น F3 ท่าทาง · resource หยุด = เกมคืนให้เอง
  function holdSetKeys() {
    if (typeof Spells === "undefined" || !has(Spells, "setLoadoutKeysEnabled")) return "not supported";
    try { Spells.setLoadoutKeysEnabled(false); return "ok"; } catch (e) { warn("set keys", e); return `failed ${e && e.message ? e.message : e}`; }
  }
  function applyNow(force = false, respawn = false) {
    if (!policy) return;
    const rep = { policy: false, policyErr: "", resolved: {}, talentIds: [], granted: 0, removed: 0, points: null, talentsReady: false, incantations: null };
    // คาถา
    try { if (typeof Speech !== "undefined" && has(Speech, "incantations")) rep.incantations = Speech.incantations(); } catch { /* ไม่มี */ }
    try {
      if (typeof Spells === "undefined" || !has(Spells, "setPolicy")) throw new Error("Spells.setPolicy missing");
      Spells.setPolicy(policy.lockIds || [], Number(policy.bonusLoadouts) || 0, policy.relockIds || []);
      rep.policy = true;
    } catch (e) {
      rep.policyErr = String(e && e.message ? e.message : e); warn("setPolicy", e);
      // ชื่อไหนเกมไม่รู้จักแล้วทำให้พังทั้งชุด: ลองใหม่เฉพาะชื่อที่เกมรู้จัก (Speech.incantations)
      if (Array.isArray(rep.incantations) && rep.incantations.length && typeof Spells !== "undefined" && has(Spells, "setPolicy")) {
        const known = new Set(rep.incantations.map(norm));
        const ok = (id) => known.has(norm(String(id).replace(/^Spell_/, "")));
        try { Spells.setPolicy((policy.lockIds || []).filter(ok), Number(policy.bonusLoadouts) || 0, (policy.relockIds || []).filter(ok)); rep.policy = true; rep.policyErr += " (retried with known names only)"; } catch (e2) { warn("setPolicy retry", e2); }
      }
    }
    // v1.7.0 ชื่อที่เกมยืนยันว่ามี แต่ยังล็อก (เช่น Revelio) › ปลดผ่านระบบล็อกของเกมอีกทาง
    rep.logic = 0;
    if (!policy.blocked && Array.isArray(policy.logicUnlock) && typeof Doors !== "undefined" && has(Doors, "setLock") && has(Doors, "isUnlocked")) {
      for (const id of policy.logicUnlock) { try { if (Doors.isUnlocked(id) === false && Doors.setLock(id, true)) { rep.logic++; logicMine.add(id); } } catch (e) { warn(`logic ${id}`, e); } }
    }
    // ที่ระบบนี้ปลดไว้ แต่ตอนนี้ไม่มีแล้ว (แอดมินถอน / ด่านร่ายเวทปิด) › ล็อกกลับ
    if (typeof Doors !== "undefined" && has(Doors, "setLock")) {
      const keep = new Set(policy.blocked ? [] : policy.logicUnlock || []);
      for (const id of [...logicMine]) if (!keep.has(id)) { try { Doors.setLock(id, false); } catch (e) { warn(`relock ${id}`, e); } logicMine.delete(id); }
    }
    // ชุดที่เลือกอยู่ถูกล็อก (เช่น ปี 1 มีชุดเดียว) › กลับไปชุดที่ 1
    try { if (typeof Spells !== "undefined" && has(Spells, "currentLoadout") && has(Spells, "setCurrentLoadout") && Spells.currentLoadout() > (Number(policy.bonusLoadouts) || 0)) Spells.setCurrentLoadout(0); } catch (e) { warn("set 1", e); }
    try { rep.slots = fixSlots(force, respawn); } catch (e) { warn("slots", e); }
    // Talent
    let list = null;
    try { list = gameTalents(); } catch (e) { warn("Talents.list", e); }
    if (list) {
      rep.talentsReady = true;
      rep.talentIds = list.map(entryId).filter(Boolean);
      // ชื่อที่โชว์คู่กับ id (ไว้ใช้ /skillids จับคู่เอง)
      rep.talentNames = list.map((e) => { const id = entryId(e); if (!id || !e || typeof e !== "object") return id; const nm = Object.entries(e).find(([k, v]) => typeof v === "string" && v && v !== id && /name|title|display|label/i.test(k)); return nm ? `${id}=${nm[1]}` : id; }).filter(Boolean);
      resolved = resolve(policy.talents || [], list);
      rep.resolved = resolved;
      for (const t of policy.talents || []) {
        const id = resolved[t.key]; if (!id) continue;
        try {
          const owned = Talents.has(id);
          if (t.own && !owned) { if (Talents.grant(id)) rep.granted++; }
          else if (!t.own && owned) { if (Talents.remove(id)) rep.removed++; }
        } catch (e) { warn(`talent ${t.key}`, e); }
      }
      try {
        if (policy.zeroPoints) { const pts = Talents.getPoints(); if (pts > 0) Talents.addPoints(-pts); }
        rep.points = Talents.getPoints();
      } catch (e) { warn("talent points", e); }
      try { rep.swift = swiftState(); } catch (e) { warn("swift", e); }
      setTimeout(repairTalents, 2000);   // ให้เกมใส่ความสามารถเสร็จก่อนค่อยเช็ก
    } else if (!retry) {
      // ต้นไม้ Talent ยังไม่พร้อม (ยังไม่เข้าโลก) ลองใหม่ทุก 3 วิ
      let n = 0;
      retry = setInterval(() => { if (++n > 40) { clearInterval(retry); retry = null; return; } let l = null; try { l = gameTalents(); } catch { l = null; } if (l) { clearInterval(retry); retry = null; applyNow(false); } }, 3000);
    }
    rep.bar = policy.bar === false ? "off" : barStatus || "starting";
    rep.setKeys = holdSetKeys(); syncCast(); rep.castKeys = castStatus(); rep.book = bookStatus; rep.repaired = repaired; rep.slotData = hasSlotData();
    toServer("pkskills:report", rep);
  }

  // ---------------- v1.3.0 แถบคาถาแบบเกม + ตัวเลขคูลดาวน์ ----------------
  // เปิด = ซ่อนแถบคาถาเดิมของเกม (ค่าตั้ง HUD › spell เฉพาะรอบนี้ ไม่เขียนลงเซฟ) · ปิด = คืนค่าเดิม
  const BAR_URL = `fw://resources/${RES}/ui/skillbar.html`;
  let bar = null, barReady = false, barLast = "", barTimer = null, gameSpellHud = null, barStatus = "";
  function setGameSpellHud(show) {
    try {
      if (typeof Settings === "undefined" || !has(Settings, "setHud")) { barStatus = "no Settings.setHud (game bar stays)"; return; }
      if (!show) { if (gameSpellHud === null) { const h = has(Settings, "getHud") ? Settings.getHud() : null; gameSpellHud = h && typeof h.spell === "boolean" ? h.spell : true; } Settings.setHud({ spell: false }); }
      else if (gameSpellHud !== null) { Settings.setHud({ spell: gameSpellHud }); gameSpellHud = null; }
    } catch (e) { barStatus = `setHud failed: ${e && e.message ? e.message : e}`; warn("setHud", e); }
  }
  function hasSlotData() { try { const lo = Spells.loadout(); return !!(lo && Array.isArray(lo.slots)); } catch { return false; } }
  function barState() {
    if (typeof Spells === "undefined" || !has(Spells, "loadout")) return null;
    let cur = 0; try { const c = Spells.currentLoadout(); if (Number.isInteger(c)) cur = c; } catch { /* ไม่มี */ }
    const got = Spells.loadout(cur);
    const lo = got && Array.isArray(got.slots) ? got : { slots: [null, null, null, null] };   // v1.9.0 เกมไม่ส่งข้อมูลช่อง = 4 ช่องว่าง (เดิมหายทั้งแถบ)
    const map = (policy && policy.barMap) || {};
    const cds = {};
    try { for (const c of (has(Spells, "cooldowns") ? Spells.cooldowns() : []) || []) if (c && c.spell) cds[norm(c.spell)] = c; } catch { /* ไม่มี */ }
    const sets = Math.max(1, Math.min(4, 1 + (Number(policy && policy.bonusLoadouts) || 0)));
    return {
      set: cur, sets,
      slots: lo.slots.map((sp) => {
        if (sp == null) return null;
        const m = map[norm(sp)] || { key: "", en: String(sp), cat: "", img: "" };
        const c = cds[norm(sp)];
        return { en: m.en, cat: m.cat, img: m.img, cd: c && c.total > 0 ? { left: Math.max(0, Number(c.remaining) || 0), total: Number(c.total) || 0 } : null };
      }),
    };
  }
  function barPush() {
    if (bar === null || !barReady) return;
    let st = null; try { st = barState(); } catch (e) { warn("bar state", e); }
    if (!st) return;
    const j = JSON.stringify(st); if (j === barLast) return; barLast = j;
    try { Web.emit(bar, "bar:state", j); } catch (e) { warn("bar emit", e); }
  }
  // v1.9.0 แถบซ่อนเองเมื่อไม่ได้ใช้ 1 นาที (นับในหน้า) · ร่าย / เปลี่ยนชุด / ปิดสมุด = ขึ้นมาใหม่
  const barShow = () => { if (bar === null || !barReady) return; barPush(); try { Web.emit(bar, "bar:show", "{}"); } catch (e) { warn("bar show", e); } };
  function barOpen() {
    if (bar !== null || typeof Web === "undefined" || !has(Web, "createView")) return;
    const size = (() => { try { return Web.getScreenSize(); } catch { return null; } })() || { width: 1920, height: 1080 };
    let id = null;
    try { id = Web.createView(BAR_URL, { x: 0, y: 0, width: size.width, height: size.height, zIndex: 5, visible: true, focus: false }); } catch (e) { warn("bar view", e); id = null; }
    if (id === null || id === undefined || (typeof id === "number" && id < 0)) { barStatus = "view failed"; return; }
    bar = id; barReady = false; barLast = "";
    try { Web.focusView(id, false); } catch { /* ไม่มี */ }
    try { Web.on(id, "bar:ready", safe("bar ready", () => { if (bar !== id) return; barReady = true; barPush(); })); } catch (e) { warn("bar on", e); }
    setGameSpellHud(false);
    if (!barTimer) barTimer = setInterval(safe("bar tick", barPush), 150);
    if (!barStatus) barStatus = "ok";
  }
  function barClose() {
    if (barTimer) { clearInterval(barTimer); barTimer = null; }
    if (bar !== null) { try { Web.destroyView(bar); } catch { /* ไม่มี */ } bar = null; barReady = false; }
    setGameSpellHud(true);
  }
  function barSync() { if (policy && policy.bar !== false) barOpen(); else barClose(); }
  try { Events.on("resourceStop", (name) => { if (name === RES) { lesEnd(); barClose(); bookClose(); } }); } catch { /* ไม่มี */ }

  on("pkskills:apply", (raw) => {
    const d = parse(raw); if (!d) return;
    policy = d;
    // ใช้ช่องที่เซิร์ฟจำไว้เฉพาะครั้งแรกของตัวละครนี้ · หลังจากนั้นที่วางในเครื่องใหม่กว่าเสมอ
    const first = !want || wantCid !== d.cid;
    if (first) { wantCid = d.cid; want = [0, 1, 2, 3].map((i) => [0, 1, 2, 3].map((k) => (Array.isArray(d.slots) && Array.isArray(d.slots[i]) && d.slots[i][k]) || null)); }
    holdGameScreen();
    applyNow(first);
    barSync();
    if (book) toServer("pkskills:bookGet");
  });
  // v1.4.0 ตาย/เกิดใหม่ เกมล้างคาถาที่ปลดไว้: ส่งค่าเดิมกลับไปทับทันที + อีกรอบหลัง 3 วิ · และทุก 30 วิ กันกรณีอื่น (วาร์ป/โหลดฉาก)
  const reapply = (respawn) => safe("reapply", () => { if (policy) { applyNow(false, respawn); barLast = ""; } });
  const onRespawn = safe("respawn", () => { tagTries = {}; if (!policy) return toServer("pkskills:hello"); setTimeout(reapply(true), 500); setTimeout(reapply(true), 3000); });
  try { Events.on("localDownedEnded", onRespawn); } catch (e) { warn("localDownedEnded", e); }
  setInterval(reapply(false), 30000);
  // v1.7.0 /skilltest: ชื่อปลดล็อกไหนมีในเกม (Doors.isUnlocked: true/false = มี · null = ไม่มี)
  on("pkskills:probe", (raw) => {
    const d = parse(raw); if (!d || !d.cands) return;
    if (typeof Doors === "undefined" || !has(Doors, "isUnlocked")) { toServer("pkskills:probe", { ok: false, err: "no Doors.isUnlocked" }); return; }
    const res = {};
    for (const [k, ids] of Object.entries(d.cands)) {
      res[k] = (Array.isArray(ids) ? ids : []).slice(0, 20).map((id) => { let st = null; try { const v = Doors.isUnlocked(String(id)); st = v === true || v === false ? v : null; } catch { st = null; } return [String(id), st]; });
    }
    toServer("pkskills:probe", { ok: true, res });
  });
  // กด H หรือหมดสติ (sixski-hud) = ซ่อนของบนจอของระบบนี้ด้วย
  let hudHid = false;
  Events.on("portkey:hudHide", (raw) => {
    const h = raw === true || raw === "true"; if (!h && !hudHid) return; hudHid = h;
    for (const v of [bar, card]) if (v !== null && v !== undefined) { try { if (h) Web.hideView(v); else Web.showView(v); } catch { /* เกมรุ่นเก่า */ } }
  });
  on("pkskills:notify", (raw) => { const d = parse(raw); if (d && d.msg) notify(d.msg, d.ok); });

  // เลเวลขึ้นแล้วเกมแจกแต้ม Talent: ตั้งกลับเป็น 0 · Talent หายหลังเกิดใหม่: ใส่กลับ
  setInterval(safe("keep", () => {
    if (!policy) return;
    const list = gameTalents(); if (!list) return;
    let dirty = false;
    if (policy.zeroPoints && Talents.getPoints() > 0) dirty = true;
    for (const t of policy.talents || []) { const id = resolved[t.key]; if (id && t.own && !Talents.has(id)) { dirty = true; break; } }
    if (dirty) applyNow(false);
  }), 15000);

  // ---------------- v1.2.0 ปุ่ม T: หน้าวางคาถาของเกม ชนกับปุ่มเปิดแชทของ ArcaneMP ----------------
  // กด T = ปิดช่องพิมพ์แชท + ซ่อนกล่องแชท · Esc / T อีกครั้ง / ครบ 2 นาที = แชทกลับมา · พิมพ์แชทใช้ Enter
  const HIDE_MS = 120000;
  let chatHidden = false, hideTimer = null;
  const hasChat = () => typeof Chat !== "undefined" && Chat && has(Chat, "setUIVisible");
  // v1.12.1 มี Portkey_Chat = แชทของเกมซ่อนถาวร ห้ามเปิดกลับมา (กล่องใหม่ซ่อนเองตอนเปิดสมุด)
  let ownChat = false;
  on("portkey:chatOpen", () => { ownChat = true; chatHidden = false; if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; } if (bookBroken) needT(); });
  function needT() { try { Events.emit("portkey:needT"); } catch (e) { warn("needT", e); } }
  function showChat() {
    if (!chatHidden) return;
    chatHidden = false;
    if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
    try { Chat.setUIVisible(true); } catch (e) { warn("chat show", e); }
  }
  function hideChat() {
    if (ownChat || !hasChat()) return;
    try { if (has(Chat, "isOpen") && Chat.isOpen() && has(Chat, "close")) Chat.close(); } catch (e) { warn("chat close", e); }
    try { Chat.setUIVisible(false); } catch (e) { warn("chat hide", e); return; }
    chatHidden = true;
    if (hideTimer) clearTimeout(hideTimer);
    hideTimer = setTimeout(() => { hideTimer = null; if (book) hideChat(); else showChat(); }, HIDE_MS);
    // ช่องพิมพ์แชทอาจเปิดหลังปุ่มนี้นิดหน่อย: ปิดซ้ำอีกที
    setTimeout(safe("chat close later", () => { if (chatHidden && has(Chat, "isOpen") && Chat.isOpen()) Chat.close(); }), 60);
  }

  // ---------------- v1.8.0 📖 สมุดคาถา (แทนหน้า T ของเกม) ----------------
  const BOOK_URL = `fw://resources/${RES}/ui/spellbook.html`;
  let book = null;                 // { id, ready }
  let bookData = null, bookBroken = false, bookStatus = "off";
  const uiOpen = (v) => { try { Events.emit("portkey:uiOpen", v); } catch (e) { warn("uiOpen", e); } };
  const bookEmit = (ev, d) => { if (!book || !book.ready) return; try { Web.emit(book.id, ev, JSON.stringify(d)); } catch (e) { warn(ev, e); } };
  // ปิดหน้า T ของเกมไว้ · resource หยุด = เกมคืนให้เอง
  const BOOK_KEY = "i";
  // กันเกมเปิดกระเป๋าของเกมจากปุ่มเดียวกัน
  const swallowKey = (v) => { if (has(Game, "setKeySwallowed")) try { Game.setKeySwallowed(BOOK_KEY, v); } catch (e) { warn("swallow key", e); } };
  function holdGameScreen() {
    if (bookBroken) return;
    if (typeof Web === "undefined" || !has(Web, "createView")) { bookStatus = "game screen (no Web)"; return; }
    if (typeof Game === "undefined" || !has(Game, "setActionScreenEnabled")) { bookStatus = "game screen (no setActionScreenEnabled)"; bookBroken = true; return; }
    try { Game.setActionScreenEnabled(false); bookStatus = "ok"; } catch (e) { return bookFail(e && e.message ? e.message : String(e)); }
    swallowKey(true);
  }
  function bookFail(why) {
    bookBroken = true; bookStatus = `game screen (${why})`; warn("spellbook", why);
    bookClose();
    try { Game.setActionScreenEnabled(true); } catch { /* ไม่มี */ }
    swallowKey(false);
    if (ownChat) needT();   // คืนปุ่ม T ให้หน้าคาถาของเกม แชทย้ายไป Enter
    notify("เปิดสมุดคาถาไม่ได้ กด T เพื่อใช้หน้าของเกมแทน");
  }
  const keyOf = (name) => { const m = ((policy && policy.barMap) || {})[norm(name)]; return m ? m.key : ""; };
  const slotsOf = (i) => { let lo = null; try { lo = Spells.loadout(i); } catch { lo = null; } return [0, 1, 2, 3].map((k) => (lo && Array.isArray(lo.slots) && lo.slots[k] != null ? lo.slots[k] : null)); };
  function pushSlots() {
    if (typeof Spells === "undefined" || !has(Spells, "loadout")) return;
    let cur = 0; try { const c = Spells.currentLoadout(); if (Number.isInteger(c)) cur = c; } catch { /* ไม่มี */ }
    bookEmit("bk:slots", { cur, sets: [0, 1, 2, 3].map((i) => slotsOf(i).map((n) => (n == null ? null : keyOf(n) || null))) });
  }
  // วาง / สลับ / เอาออก · key ว่าง = เอาออก
  function place(d) {
    const set = Number(d.set), slot = Number(d.slot);
    if (!bookData || !(set >= 0 && set < bookData.sets) || !(slot >= 0 && slot < 4) || !Number.isInteger(set) || !Number.isInteger(slot)) return;
    const now = slotsOf(set), keys = want[set].slice();
    let name = null;
    if (d.key) {
      const sp = (bookData.spells || []).find((x) => x.key === d.key);
      if (!sp || !sp.own || !sp.slot || bookData.blocked) return;
      name = sp.game;
      const at = now.findIndex((n, i) => i !== slot && n != null && keyOf(n) === d.key);   // มีอยู่ในชุดนี้แล้ว: สลับที่กัน
      if (at >= 0) {
        Spells.setLoadoutSlot(slot, null, set, false);
        Spells.setLoadoutSlot(at, now[slot], set, false);
        keys[at] = keys[slot];
      }
    }
    let ok = false; try { ok = Spells.setLoadoutSlot(slot, name, set, false) !== false; } catch (e) { warn("place", e); }
    if (!ok) notify("เกมไม่ยอมวางคาถานี้ ลองใหม่อีกครั้ง");
    else { keys[slot] = name == null ? null : d.key; want[set] = keys; toServer("pkskills:slots", { cid: wantCid, sets: want }); }
    pushSlots(); barLast = "";
  }
  function bookOpen() {
    if (book) return;
    if (!policy) { toServer("pkskills:hello"); notify("กำลังโหลดคาถา รอสักครู่แล้วกด I ใหม่"); return; }
    let id = null;
    try { id = Web.createView(BOOK_URL, { focus: true, zIndex: 118 }); } catch (e) { return bookFail(e && e.message ? e.message : String(e)); }
    if (id === null || id === undefined || (typeof id === "number" && id < 0)) return bookFail("view failed");
    const b = book = { id, ready: false }; bookData = null;
    hideChat();
    const focus = () => { try { Web.focusView(id, true); } catch { /* ไม่เป็นไร */ } };
    focus(); uiOpen(true);
    setTimeout(safe("focus", () => { if (book === b) focus(); }), 80);   // ช่องแชทที่เพิ่งปิดอาจเอาโฟกัสไป
    const listen = (ev, fn) => Web.on(id, ev, safe(ev, (raw) => { if (book === b) fn(parse(raw) || {}); }));
    try {
      listen("bk:ready", () => { b.ready = true; toServer("pkskills:bookGet"); });
      listen("bk:close", () => bookClose());
      listen("bk:gsnd", (d) => { try { Events.emit("portkey:gsnd", JSON.stringify({ ev: d.ev, k: d.k, sec: d.sec })); } catch (e) { warn("gsnd", e); } });   // v1.25.0 📍
      listen("bk:place", place);
      listen("bk:images", () => toServer("pkskills:bookImages"));
      listen("bk:act", (d) => toServer("pkskills:bookAct", { type: d.type, data: d.data }));
    } catch (e) { return bookFail(e && e.message ? e.message : String(e)); }
    setTimeout(safe("book wait", () => { if (book === b && !b.ready) bookFail("page did not load"); }), 6000);
    return undefined;
  }
  function bookClose() {
    if (!book) return;
    const id = book.id; book = null; bookData = null;
    try { Web.focusView(id, false); } catch { /* ไม่เป็นไร */ }
    try { Web.destroyView(id); } catch { /* ปิดไปแล้ว */ }
    uiOpen(false); showChat(); barShow();
  }
  on("pkskills:book", (raw) => { const d = parse(raw); if (!d || !book) return; bookData = d; bookEmit("bk:state", d); pushSlots(); });
  on("pkskills:images", (raw) => { const d = parse(raw); if (d) bookEmit("bk:images", d); });
  on("spellLoadoutChanged", () => { pushSlots(); barShow(); });
  on("portkey:adminOpen", (open) => { if (open && open !== "false") bookClose(); });
  on("localDowned", () => bookClose());
  // v1.10.0 Swift ใช้มานา · กลิ้ง / หลบธรรมดาไม่เสียมานา
  on("localDodged", (info) => { if (info && info.kind === "blink" && !info.refused) toServer("pkskills:swift"); });
  on("pkskills:swift", (raw) => {
    const d = parse(raw), t = d && policy && (policy.talents || []).find((x) => x.key === "swift"); if (!t) return;
    policy.swiftHold = !!d.hold; t.own = !d.hold;
    const id = resolved.swift; if (!id || typeof Talents === "undefined" || !gameTalents()) return;   // ยังไม่เข้าโลก: applyNow รอบถัดไปจัดให้
    if (t.own && !Talents.has(id)) { Talents.grant(id); setTimeout(repairTalents, 500); } else if (!t.own && Talents.has(id)) Talents.remove(id);
  });
  // v1.8.0 Protego Mana: บอกเซิร์ฟว่าร่าย Protego (เซิร์ฟเช็กสิทธิ์และเวลาพักเอง)
  on("localSpellCast", (spell) => { barShow(); if (policy && policy.protegoMana && /protego/i.test(String(spell || ""))) toServer("pkskills:protego"); });

  // ---------------- v1.18.0 🎓 ฝึกคาถา: การ์ดกด F + มินิเกมลากเส้นของเกม ----------------
  // การ์ดชวน / ลองใหม่ = บอกระบบอื่นว่ามี UI เปิดอยู่ (F ไม่ไปทำอย่างอื่นซ้อน) 15 วิ แล้วย่อเป็นการ์ดเล็ก กด F ได้ตลอดคาบ
  const CARD_URL = `fw://resources/${RES}/ui/lesson.html`, CARD_MS = 15000, PASS_MS = 9000;
  let card = null, cardReady = false, les = null, cardTimer = null, holdF = false, lesOtherUi = false, lesSelf = false, chatTyping = false, lesWait = null;
  const SL = () => (typeof SpellLearning !== "undefined" && has(SpellLearning, "start") ? SpellLearning : null);
  const lesTell = (ev, d) => { if (les) toServer("pkskills:lesson", { ev, token: les.token, ...d }); };
  function lesHold(v) {
    if (holdF === v) return; holdF = v;
    if (!v && lesOtherUi) return;               // หน้าต่างอื่นเปิดอยู่ ไม่ไปปลดให้
    lesSelf = true; try { uiOpen(v); } finally { lesSelf = false; }
  }
  const lesRunning = () => !!(les && les.state === "run");
  const cardPush = () => {
    if (card === null || !cardReady) return;
    const show = les && les.state !== "run" ? { state: les.state, en: les.en, th: les.th, img: les.img, sub: les.sub, h: les.h, t: les.t, book: les.book, fkey: "F" } : null;
    try { Web.emit(card, "les:state", JSON.stringify(show || { state: "" })); } catch (e) { warn("card emit", e); }
  };
  function cardOpen() {
    if (card !== null || typeof Web === "undefined" || !has(Web, "createView")) return;
    const size = (() => { try { return Web.getScreenSize(); } catch { return null; } })() || { width: 1920, height: 1080 };
    let id = null;
    try { id = Web.createView(CARD_URL, { x: 0, y: 0, width: size.width, height: size.height, zIndex: 60, visible: true, focus: false }); } catch (e) { warn("card view", e); id = null; }
    if (id === null || id === undefined || (typeof id === "number" && id < 0)) return;
    card = id; cardReady = false;
    try { Web.on(id, "les:ready", safe("card ready", () => { if (card !== id) return; cardReady = true; cardPush(); })); } catch (e) { warn("card on", e); }
  }
  function cardClose() { if (card === null) return; const id = card; card = null; cardReady = false; try { Web.destroyView(id); } catch { /* ปิดไปแล้ว */ } }
  function lesSet(state) {
    if (!les) return;
    les.state = state;
    if (cardTimer) { clearTimeout(cardTimer); cardTimer = null; }
    const ask = state === "invite" || state === "fail";
    lesHold((ask && !chatTyping && !lesOtherUi) || (state === "run" && !lesOtherUi));   // v1.19.0 ระหว่างเล่นก็ถือไว้: มินิเกมเป็นหน้าหลัก ป้ายกด F ของระบบอื่น (เช่น ผงฟลู) ซ่อนหมด
    const me = les;
    if (ask) cardTimer = setTimeout(safe("card small", () => { if (les === me && les.state === state) lesSet("later"); }), CARD_MS);
    if (state === "pass") cardTimer = setTimeout(safe("card done", () => { if (les === me) lesEnd(); }), PASS_MS);
    if (bar !== null) { try { if (state === "run") Web.hideView(bar); else if (!hudHid) Web.showView(bar); } catch { /* เกมรุ่นเก่า */ } }
    syncCast();
    if (state === "run") cardPush(); else { cardOpen(); cardPush(); }
  }
  function lesEnd() {
    if (cardTimer) { clearTimeout(cardTimer); cardTimer = null; }
    if (lesWait) { clearTimeout(lesWait); lesWait = null; }
    const was = les; les = null; lesHold(false); cardClose(); syncCast();
    if (was && was.state === "run" && bar !== null && !hudHid) { try { Web.showView(bar); } catch { /* เกมรุ่นเก่า */ } }
    if (was && was.req != null) { const S = SL(); try { if (S && has(S, "cancel")) S.cancel(was.req); } catch (e) { warn("lesson cancel", e); } }
  }
  let lesArt = "";    // ผลของรูปเส้นล่าสุด: ok / เหตุผลที่เกมไม่รับ / ว่าง = ไม่มีรูป
  const lesDefine = (S, g) => {
    // บทที่วาดเองมีได้ 16 บท: ลบของเก่าก่อนทุกครั้ง
    try { for (const id of S.lessons() || []) if (id !== g.id) S.undefine(id); } catch { /* ไม่มี */ }
    const def = g.look ? { title: g.title, look: g.look, chaser: g.chaser } : { title: g.title, path: g.path, checkpoints: g.checkpoints, chaser: g.chaser };
    // v1.18.1 รูปเส้นทองคู่ (art) · รูปไหนเกมไม่รับก็ตัดออกทีละอย่าง มินิเกมยังเปิดได้เสมอ
    const icon = g.icon ? { icon: g.icon } : null, art = g.art ? { art: g.art } : null;
    const tries = [art && icon && { ...art, ...icon }, art, icon, {}].filter(Boolean);
    let r = null; lesArt = "";
    for (const x of tries) {
      r = S.define(g.id, { ...def, ...x });
      if (r && r.ok) { if (x.art) lesArt = "ok"; return ""; }
      if (x.art) lesArt = String((r && r.reason) || "refused");
    }
    return String((r && r.reason) || "define refused");
  };
  function lesErr(reason) {
    if (!les) return;
    lesTell("err", { reason }); les.req = null;
    notify(`เปิดมินิเกมไม่ได้ (${reason}) รอสักครู่แล้วกด F ใหม่`, false);
    lesSet("later");
  }
  function lesStart() {
    if (!les || !["invite", "later", "fail", "auto"].includes(les.state)) return;
    const S = SL(); if (!S) return lesErr("เกมรุ่นนี้ไม่มีมินิเกม");
    if (book) bookClose();
    const known = {}; try { for (const n of S.supportedSpells() || []) known[norm(n)] = n; } catch { /* ไม่มี */ }
    let name = (les.names || []).map((n) => known[norm(n)]).find(Boolean) || "";
    if (name) {
      // v1.19.0 บทของเกม: ใช้ลายเดิมแต่ตั้งเวลาไฟแดงเอง ทุกคนจะยากเท่ากัน · เกมไม่รับ = เปิดบทของเกมตรงๆ
      try { if (les.chaser && has(S, "define") && !lesDefine(S, { id: "pk_look", title: String(les.en || name).toUpperCase(), look: name, chaser: les.chaser })) name = "pk_look"; } catch (e) { warn("lesson look", e); }
    } else {
      if (!les.glyph || !has(S, "define")) return lesErr("ไม่มีลายของคาถานี้");
      const why = lesDefine(S, les.glyph); if (why) return lesErr(why);
      name = les.glyph.id;
    }
    // เกมอาจบอกผลเร็วกว่าคำตอบของ start: ตั้งสถานะก่อนสั่ง
    les.req = null; les.early = null; lesSet("run"); lesTell("start");
    let r = null; try { r = S.start(name); } catch (e) { r = { started: false, reason: e && e.message ? e.message : String(e) }; }
    if (!r || !r.started) return lesErr(String((r && r.reason) || "start refused"));
    les.req = r.requestId;
    if (les.early && les.early.requestId === les.req) lesResult(les.early);
    return undefined;
  }
  function lesResult(res) {
    if (!lesRunning()) return;
    if (les.req == null) { les.early = res; return; }
    if (res.requestId !== les.req) return;
    les.req = null;
    if (res.status === "completed") { les.state = "wait"; lesTell("done"); lesWait = setTimeout(safe("lesson wait", () => { lesWait = null; if (les && les.state === "wait") lesSet("later"); }), 8000); return; }
    if (res.status === "cancelled") { lesTell("later"); lesSet("later"); return; }
    lesTell("fail"); lesSet("fail");
  }
  on("spellLearningFinished", (raw) => { const d = parse(raw); if (d) lesResult(d); });
  on("pkskills:lesson", (raw) => {
    const d = parse(raw); if (!d) return;
    if (d.op === "check") {
      const S = SL(); let names = [], err = S ? "" : "no SpellLearning";
      try { if (S) names = S.supportedSpells() || []; } catch (e) { err = e && e.message ? e.message : String(e); }
      toServer("pkskills:lesson", { ev: "check", names, api: !!S, define: !!(S && has(S, "define")), err }); return;
    }
    if (d.op === "define") {
      const S = SL(); if (!S || !has(S, "define") || lesRunning()) return;
      let ok = 0, art = 0, artErr = ""; const bad = [];
      for (const g of d.list || []) {
        let why = ""; try { why = lesDefine(S, g); } catch (e) { why = e && e.message ? e.message : String(e); }
        if (!why && lesArt === "ok") art++; else if (!why && lesArt && !artErr) artErr = `${g.id} ${lesArt}`;
        if (why) bad.push(`${g.id} ${why}`); else { ok++; try { if (has(S, "undefine")) S.undefine(g.id); } catch { /* ไม่เป็นไร */ } }
      }
      toServer("pkskills:lesson", { ev: "check", ok, bad, art, artErr }); return;
    }
    if (d.op === "open") { lesEnd(); les = { ...d }; if (d.state === "auto") lesStart(); else lesSet(["invite", "later", "fail"].includes(d.state) ? d.state : "invite"); return; }
    if (!les || d.token !== les.token) return;
    if (lesWait) { clearTimeout(lesWait); lesWait = null; }
    if (d.op === "close") { lesEnd(); if (d.msg) notify(d.msg); return; }
    if (d.op === "fail") { lesSet("fail"); return; }
    if (d.op === "pass") { les.h = d.h; les.t = d.t; les.book = !!d.book; lesSet("pass"); }
  });
  on("portkey:uiOpen", (v) => {
    if (lesSelf) return;
    lesOtherUi = !!v && v !== "false";
    if (lesOtherUi) { holdF = false; return; }                                  // หน้าต่างนั้นกันปุ่มให้อยู่แล้ว
    const need = () => !!les && (((les.state === "invite" || les.state === "fail") && !chatTyping) || les.state === "run" || les.state === "wait");
    if (need()) setTimeout(safe("hold again", () => { if (need() && !lesOtherUi && !book) lesHold(true); }), 50);
  });
  on("portkey:chatOpen", (v) => { chatTyping = v === true || v === "true"; });
  const lesFree = () => { try { if (has(Chat, "isOpen") && Chat.isOpen()) return false; } catch { /* ไม่มี */ } return !chatTyping && !lesOtherUi && !book; };
  const onF = safe("key f", () => {
    if (!les || !["invite", "later", "fail"].includes(les.state) || !lesFree()) return;
    if (les.state !== "later") { lesStart(); return; }
    // การ์ดเล็ก: ถ้า F นี้ไปเปิดหน้าต่างอื่น ให้หน้าต่างนั้นก่อน
    const me = les; setTimeout(safe("late f", () => { if (les === me && les.state === "later" && lesFree()) lesStart(); }), 200);
  });
  const onBack = safe("key backspace", () => { if (les && (les.state === "invite" || les.state === "fail") && lesFree()) { lesTell("later"); lesSet("later"); } });

  // สมุดใช้ไม่ได้ (เกมเก่า) = ทำงานแบบเดิม: หน้า T ของเกม + ซ่อนแชท
  const useBook = () => !bookBroken && typeof Web !== "undefined" && has(Web, "createView");
  const onBook = safe("key book", () => { if (lesRunning()) return; if (les && les.state === "pass") lesEnd(); if (book) bookClose(); else if (useBook()) bookOpen(); else notify("เครื่องนี้เปิดสมุดคาถาไม่ได้ กด T เพื่อใช้หน้าของเกมแทน"); });
  const onT = safe("key t", () => { if (useBook()) return; if (chatHidden) showChat(); else hideChat(); });
  const onEsc = safe("key esc", () => { if (book) bookClose(); else showChat(); });
  const bindKey = (k, fn) => { try { Key.bind(k, "down", fn); return true; } catch { try { Key.bind(k, fn); return true; } catch (e) { warn(`bind ${k}`, e); return false; } } };
  if (typeof Key !== "undefined" && Key && has(Key, "bind")) { bindKey(BOOK_KEY, onBook); bindKey("f", onF); bindKey("backspace", onBack); bindKey("t", onT); if (!bindKey("escape", onEsc)) bindKey("esc", onEsc); }

  // v1.17.0 แป้นพิมพ์ไทย: เกมไม่รู้จักแถวเลข กด 1-4 แล้วไม่ร่าย › ระบบนี้ร่ายช่องนั้นให้แทน
  // เฉพาะตอนแป้นไม่ใช่ตัวอังกฤษ (กันเกมไม่ให้เห็นปุ่ม จะได้ไม่ร่ายซ้ำ) · แป้นอังกฤษ = ปุ่มของเกมตามเดิม
  const CAST_KEYS = ["1", "2", "3", "4"];
  const canCastKeys = typeof Spells !== "undefined" && has(Spells, "cast") && typeof Key !== "undefined" && Key && has(Key, "getLabel") && has(Key, "bind") && typeof Game !== "undefined" && has(Game, "setKeySwallowed");
  let castOn = false, castErr = "", castLast = "";
  const otherLayout = () => { try { return /[^\u0000-\u024f]/.test(String(Key.getLabel("f") || "")); } catch (e) { castErr = String(e && e.message ? e.message : e); return false; } };
  function syncCast() {
    if (!canCastKeys) return;
    const v = !lesRunning() && otherLayout(); if (v === castOn) return;   // ระหว่างมินิเกม ปุ่ม 1-4 เป็นของมินิเกม
    castOn = v;
    for (const k of CAST_KEYS) { try { Game.setKeySwallowed(k, v); } catch (e) { castErr = String(e && e.message ? e.message : e); warn(`swallow ${k}`, e); } }
  }
  function castStatus() {
    if (!canCastKeys) return "not supported";
    return `${castOn ? "other language (server casts)" : "English (game casts)"}${castErr ? ` error ${castErr}` : ""}${castLast ? ` last ${castLast}` : ""}`;
  }
  const onCastKey = (i) => safe(`key ${i + 1}`, () => {
    if (lesRunning()) return;
    const was = castOn; syncCast();
    if (!was && !castOn) return;                                   // แป้นอังกฤษ: เกมร่ายเอง
    try { if (Key.isDown("ctrl")) return; } catch { /* ไม่มี */ }   // Ctrl+1-5 = ช่องลัดกระเป๋า
    const r = Spells.cast(i); castLast = `${i + 1}: ${r && r.accepted ? "ok" : (r && r.reason) || "refused"}`;
  });
  if (canCastKeys) { CAST_KEYS.forEach((k, i) => bindKey(k, onCastKey(i))); syncCast(); setInterval(safe("cast keys", syncCast), 1000); }

  try { Events.emit("portkey:chatWho"); } catch (e) { warn("chatWho", e); }
  toServer("pkskills:hello");
  setInterval(safe("hello again", () => { if (!policy) toServer("pkskills:hello"); }), 5000);   // v1.8.0 ข้อความแรกอาจหายตอนกำลังเข้าเกม
 } catch (e) {
  try { console.warn("[Portkey_Skills] client disabled:", e && e.message ? e.message : e); } catch { /* ไม่เป็นไร */ }
 }
})();
