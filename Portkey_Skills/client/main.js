// =====================================================================
// Portkey_Skills (ฝั่งผู้เล่น)  v1.2.0
// - รับรายการสกิลจากเซิร์ฟ แล้วสั่งเกม: ปลดคาถาที่มี · ล็อกคาถาที่ไม่มี (รวมของในเซฟเดิม) · ให้ / ถอน Talent
// - แต้ม Talent ของเกมตั้งเป็น 0 (ได้ Talent จากแอดมิน / คัมภีร์เท่านั้น)
// - ส่งรายงานกลับเซิร์ฟ (ไว้ใช้ /skillcheck): ชื่อคาถาที่เกมรู้จัก · id Talent ที่หาเจอ
// - v1.2.0 กด T (หน้าวางคาถา) = ซ่อนแชท · Esc / T อีกครั้ง = แชทกลับมา
// ทุกอย่างอยู่ใน try: ถ้าคำสั่งไหนไม่มีในเกมเวอร์ชันนี้ ระบบนี้ปิดตัวเองเงียบ ๆ ไม่ทำให้เข้าเซิร์ฟไม่ได้
// =====================================================================
(() => {
 try {
  const RES = "Portkey_Skills";
  const parse = (p) => { if (typeof p !== "string") return p; try { return JSON.parse(p); } catch { return null; } };
  const notify = (t) => { try { Game.notify(t); } catch { /* ไม่เป็นไร */ } };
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
        if (out[t.key]) continue;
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
  // ล้างช่องที่มีคาถาที่ถูกล็อก (ขึ้นวงกลมห้าม) · ชุดที่เลือกอยู่ว่าง = ใส่คาถาที่มีให้
  function fixSlots() {
    if (typeof Spells === "undefined" || !has(Spells, "loadout") || !has(Spells, "setLoadoutSlot")) return null;
    const own = new Set((policy.ownNames || []).map(norm));
    const out = { cleared: 0, filled: 0 };
    const placed = new Set();
    for (let i = 0; i < 4; i++) {
      let lo = null; try { lo = Spells.loadout(i); } catch { lo = null; }
      if (!lo || !Array.isArray(lo.slots)) continue;
      lo.slots.forEach((sp, slot) => {
        if (sp == null) return;
        if (own.has(norm(sp))) { if (i === lo.current) placed.add(norm(sp)); return; }
        try { if (Spells.setLoadoutSlot(slot, null, i, false)) out.cleared++; } catch (e) { warn(`clear slot ${i}/${slot}`, e); }
      });
    }
    let cur = 0; try { const c = Spells.currentLoadout(); if (Number.isInteger(c)) cur = c; } catch { /* ไม่มี */ }
    const lo = Spells.loadout(cur);
    if (lo && Array.isArray(lo.slots)) {
      const left = (policy.slotNames || []).filter((n) => !placed.has(norm(n)));
      lo.slots.forEach((sp, slot) => {
        if (sp != null && own.has(norm(sp))) return;
        const n = left.shift(); if (!n) return;
        try { if (Spells.setLoadoutSlot(slot, n, cur, false)) out.filled++; } catch (e) { warn(`fill slot ${slot}`, e); }
      });
    }
    return out;
  }

  // ---------------- นำไปใช้ ----------------
  function applyNow() {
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
    try { rep.slots = fixSlots(); } catch (e) { warn("slots", e); }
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
    } else if (!retry) {
      // ต้นไม้ Talent ยังไม่พร้อม (ยังไม่เข้าโลก) ลองใหม่ทุก 3 วิ
      let n = 0;
      retry = setInterval(() => { if (++n > 40) { clearInterval(retry); retry = null; return; } let l = null; try { l = gameTalents(); } catch { l = null; } if (l) { clearInterval(retry); retry = null; applyNow(); } }, 3000);
    }
    toServer("pkskills:report", rep);
  }

  on("pkskills:apply", (raw) => { const d = parse(raw); if (!d) return; policy = d; applyNow(); });
  on("pkskills:notify", (raw) => { const d = parse(raw); if (d && d.msg) notify(d.msg); });

  // เลเวลขึ้นแล้วเกมแจกแต้ม Talent: ตั้งกลับเป็น 0 · Talent หายหลังเกิดใหม่: ใส่กลับ
  setInterval(safe("keep", () => {
    if (!policy) return;
    const list = gameTalents(); if (!list) return;
    let dirty = false;
    if (policy.zeroPoints && Talents.getPoints() > 0) dirty = true;
    for (const t of policy.talents || []) { const id = resolved[t.key]; if (id && t.own && !Talents.has(id)) { dirty = true; break; } }
    if (dirty) applyNow();
  }), 15000);

  // ---------------- v1.2.0 ปุ่ม T: หน้าวางคาถาของเกม ชนกับปุ่มเปิดแชทของ ArcaneMP ----------------
  // กด T = ปิดช่องพิมพ์แชท + ซ่อนกล่องแชท · Esc / T อีกครั้ง / ครบ 2 นาที = แชทกลับมา · พิมพ์แชทใช้ Enter
  const HIDE_MS = 120000;
  let chatHidden = false, hideTimer = null;
  const hasChat = () => typeof Chat !== "undefined" && Chat && has(Chat, "setUIVisible");
  function showChat() {
    if (!chatHidden) return;
    chatHidden = false;
    if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
    try { Chat.setUIVisible(true); } catch (e) { warn("chat show", e); }
  }
  function hideChat() {
    if (!hasChat()) return;
    try { if (has(Chat, "isOpen") && Chat.isOpen() && has(Chat, "close")) Chat.close(); } catch (e) { warn("chat close", e); }
    try { Chat.setUIVisible(false); } catch (e) { warn("chat hide", e); return; }
    chatHidden = true;
    if (hideTimer) clearTimeout(hideTimer);
    hideTimer = setTimeout(() => { hideTimer = null; showChat(); }, HIDE_MS);
    // ช่องพิมพ์แชทอาจเปิดหลังปุ่มนี้นิดหน่อย: ปิดซ้ำอีกที
    setTimeout(safe("chat close later", () => { if (chatHidden && has(Chat, "isOpen") && Chat.isOpen()) Chat.close(); }), 60);
  }
  const onT = safe("key t", () => { if (chatHidden) showChat(); else hideChat(); });
  const onEsc = safe("key esc", () => showChat());
  const bindKey = (k, fn) => { try { Key.bind(k, "down", fn); return true; } catch { try { Key.bind(k, fn); return true; } catch (e) { warn(`bind ${k}`, e); return false; } } };
  if (typeof Key !== "undefined" && Key && has(Key, "bind")) { bindKey("t", onT); if (!bindKey("escape", onEsc)) bindKey("esc", onEsc); }

  toServer("pkskills:hello");
 } catch (e) {
  try { console.warn("[Portkey_Skills] client disabled:", e && e.message ? e.message : e); } catch { /* ไม่เป็นไร */ }
 }
})();
