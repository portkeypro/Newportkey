// =====================================================================
// Portkey_Mounts (ฝั่งผู้เล่น)  v1.4.2
// v1.4.2 ปุ่ม Tab ค้าง (เปิดหน้าเลือก / แชท / Alt+Tab) = ปล่อยปุ่ม 1 2 3 คืนให้เกมเอง · สลับพาหนะตอนขี่อยู่ = รอลงเสร็จก่อน
// เรียกขี่ / ลง ตามที่เซิร์ฟสั่ง · เข้าเขตห้ามขี่ = ลงเอง + ปิดวงล้อเครื่องมือ · ตอบ /checkmount
// v1.2.0 Tab+1 หรือ /brooms = หน้าเลือกไม้กวาด / สัตว์ขี่ (ui/picker.html)
// v1.1.0 กด Tab ค้าง = ช่องทรงเพชร · Tab+2 ขี่สัตว์ · Tab+3 ขี่ไม้กวาด (ระหว่างกด Tab เกมไม่เห็นปุ่ม 2 / 3 = ไม่ร่ายเวท)
// =====================================================================

const RES = "Portkey_Mounts";
function parse(p) { if (typeof p !== "string") return p || {}; try { return JSON.parse(p); } catch { return {}; } }
// แจ้งเตือนกลาง (sixski-hud 3.2.0 ขึ้นไป) · ไม่มี = ใช้แบบเดิม
const noteOn = () => { try { return Events.listenerCount("portkey:note") > 0; } catch { return false; } };
const note = (d) => { if (!noteOn()) return false; try { Events.emit("portkey:note", JSON.stringify({ res: RES, ...d })); return true; } catch { return false; } };
function notify(text, ok) { if (note({ text: String(text), ok })) return; try { Game.notify(String(text)); } catch { /* HUD ยังไม่พร้อม */ } }
const safe = (fn, d) => { try { return fn(); } catch { return d; } };
const API = () => ({ broom: typeof Broom !== "undefined" ? Broom : null, fly: typeof FlyingMount !== "undefined" ? FlyingMount : null, ground: typeof GroundMount !== "undefined" ? GroundMount : null });
const riding = (kind) => { const M = API()[kind]; return !!(M && safe(() => M.isMounted(), false)); };
const ridingAny = () => ["broom", "fly", "ground"].filter(riding);
function getOff(kind) {
  const M = API()[kind]; if (!M) return;
  // ลงแบบปกติ (ลงจอดก่อน) · ถ้าเกมไม่ยอมให้ลงตรงนั้น ลงทันที
  if (!safe(() => M.dismount(true), false)) safe(() => M.dismount(), false);
}
function seated(kind) {
  const M = API()[kind]; if (!M) return false;
  if (kind === "broom") return !!safe(() => M.state().mountSettled, false);
  return !!safe(() => M.isMounted(), false);
}

let rideTimer = null;
function stopTrying() { if (rideTimer !== null) { clearInterval(rideTimer); rideTimer = null; } }
function fail(id, reason, text) {
  stopTrying();
  notify(text);
  try { Events.emitServer("pkmount:fail", { id, reason }); } catch { /* ไม่เป็นไร */ }
}

Events.on("pkmount:ride", (raw) => {
  const d = parse(raw);
  stopTrying();
  // กำลังขี่อะไรอยู่ = กดเพื่อลง
  const now = ridingAny();
  // v1.3.0 keep = มาจากการใช้ไอเทมของระบบอื่น: ถ้าขี่ชนิดนี้อยู่แล้ว (ระบบนั้นพาขึ้นให้) ไม่ต้องลง
  if (d.keep && now.length && seated(d.kind)) return;
  if (now.length) { now.forEach(getOff); notify("ลงจากพาหนะแล้ว"); return; }
  const M = API()[d.kind];
  if (!M) return fail(d.id, `no ${d.kind} API`, "เซิร์ฟนี้ยังเรียกพาหนะแบบนี้ไม่ได้");
  if (safe(() => M.canMount(), null) === false) return fail(d.id, "canMount false", "ขี่พาหนะตรงนี้ไม่ได้ ลองไปที่โล่ง ๆ");
  safe(() => M.equip(d.id), false);
  let tries = 0;
  rideTimer = setInterval(() => {
    if (seated(d.kind)) { stopTrying(); notify(`ขี่${d.name || "พาหนะ"}แล้ว · ใช้ไอเทมอีกครั้งเพื่อลง`); return; }
    if (++tries > 16) {
      const why = safe(() => M.isEquipped(), null) === false ? "not equipped" : "mount timeout";
      return fail(d.id, why, `เรียก${d.name || "พาหนะ"}ไม่ขึ้น${d.kind === "fly" && d.id !== "HippogriffMount" ? " (ตัวนี้ต้องมี DLC ของเกม)" : ""}`);
    }
    const busy = d.kind === "broom" ? safe(() => M.isMounted(), false) : safe(() => M.summoning(), false) || safe(() => M.isMounted(), false);
    if (!busy) { safe(() => M.equip(d.id), false); safe(() => M.mount(), false); }
  }, 500);
});

// ไอเทมหมด / เข้าเขตห้ามขี่: ลงจากพาหนะชนิดนั้น
Events.on("pkmount:revoke", (raw) => {
  const d = parse(raw);
  stopTrying();
  if (riding(d.kind)) { getOff(d.kind); if (d.why === "item") notify("ไม่มีไอเทมพาหนะแล้ว ลงจากพาหนะ"); }
});

let wheelOff = false;
Events.on("pkmount:zone", (raw) => {
  const d = parse(raw);
  if (d.in) {
    stopTrying();
    const now = ridingAny(); now.forEach(getOff);
    wheelOff = true; safe(() => Game.setToolWheelEnabled(false));
    notify(`เขต "${d.name}" ห้ามขี่พาหนะ${now.length ? " · ลงจากพาหนะแล้ว" : ""}`);
  } else {
    wheelOff = false; safe(() => Game.setToolWheelEnabled(true));
    notify(`ออกจากเขต "${d.name}" แล้ว ขี่พาหนะได้`);
  }
});

Events.on("pkmount:notify", (raw) => { const d = parse(raw); if (d.msg) notify(d.msg, d.ok); });

Events.on("pkmount:check", () => {
  const A = API();
  const st = (M) => (M ? safe(() => !!M.isMounted(), null) : null);
  const cm = A.fly ? safe(() => A.fly.canMount(), null) : null;
  try { Events.emitServer("pkmount:state", { broom: st(A.broom), fly: st(A.fly), ground: st(A.ground), canMount: cm === null ? null : !!cm, wheel: !wheelOff }); } catch { /* ไม่เป็นไร */ }
});

// ---------------------------------------------------------------------
// v1.1.0 ปุ่มลัด Tab+2 / Tab+3 + ช่องทรงเพชร (หน้า ui/quick.html ไม่แย่งเมาส์)
// ---------------------------------------------------------------------
const QUICK_KEYS = { 1: "picker", 2: "animal", 3: "broom" };
const KIND_SLOT = { fly: "animal", ground: "animal", broom: "broom" };
let tabDown = false, quickView = null, quickReady = false, slots = null;
const quickBound = [];
const ridingSlot = () => { const r = {}; for (const k of ridingAny()) r[KIND_SLOT[k]] = true; return r; };
function quickPush() {
  if (quickView === null || !quickReady) return;
  safe(() => Web.emit(quickView, "mq:data", { show: tabDown, slots, riding: ridingSlot() }));
}
// กด H หรือหมดสติ (sixski-hud) = ซ่อนของบนจอของระบบนี้ด้วย
let hudHid = false;
Events.on("portkey:hudHide", (raw) => {
  const h = raw === true || raw === "true"; if (!h && !hudHid) return; hudHid = h;
  for (const v of [quickView]) if (v !== null && v !== undefined) { try { if (h) Web.hideView(v); else Web.showView(v); } catch { /* เกมรุ่นเก่า */ } }
});
function quickOpen() {
  if (quickView !== null) return quickPush();
  try {
    const id = Web.createView(`fw://resources/${RES}/ui/quick.html`, { focus: false, zIndex: 45 });
    quickView = id; quickReady = false;
    Web.on(id, "mq:ready", () => { if (quickView === id) { quickReady = true; quickPush(); } });
  } catch (e) { console.warn(`[${RES}] quick slots view`, e); }
}
function quickSwallow(on) { for (const k of Object.keys(QUICK_KEYS)) { try { Game.setKeySwallowed(k, on); } catch (e) { console.warn(`[${RES}] setKeySwallowed ${k} failed`, e); } } }
function onTab(_, state) {
  const down = state === "down";
  if (down === tabDown) return;
  tabDown = down;
  quickSwallow(down);
  if (down) { try { Events.emitServer("pkmount:slots", {}); } catch { /* ไม่เป็นไร */ } quickOpen(); }
  quickPush();
}
function onQuick(key) {
  return () => {
    let held = tabDown;
    try { held = !!Key.isDown("tab"); } catch { /* ใช้ค่าที่จำไว้ */ }
    if (!held) return;
    const slot = QUICK_KEYS[key];
    if (slot === "picker") return pickerOpen("broom");
    // กำลังขี่อะไรอยู่ = ลง (เหมือนใช้ไอเทมอีกครั้ง)
    const now = ridingAny();
    if (now.length) { stopTrying(); now.forEach(getOff); notify("ลงจากพาหนะแล้ว"); setTimeout(quickPush, 300); return; }
    try { Events.emitServer("pkmount:quick", { slot }); } catch { /* ไม่เป็นไร */ }
  };
}
// ---------------------------------------------------------------------
// v1.2.0 หน้าเลือกไม้กวาด / สัตว์ขี่ (แย่งเมาส์ · Esc ปิด)
// ---------------------------------------------------------------------
let picker = null;   // { id, ready, tab, data }
// โหมดมืดของตัวละคร (/ondark /offdark ใน sixski-hud)
let dark = false;
Events.on("portkey:dark", (raw) => { dark = raw === true || raw === "true"; if (picker && picker.ready) Web.emit(picker.id, "mq:dark", { on: dark }); });
try { Events.emit("portkey:darkWho", "1"); } catch { /* ไม่เป็นไร */ }
function pickerPush() { if (picker && picker.ready && picker.data) safe(() => Web.emit(picker.id, "mq:list", { tab: picker.tab, ...picker.data })); }
function pickerClose() { if (!picker) return; const id = picker.id; picker = null; safe(() => Web.destroyView(id)); }
function tabRelease() { if (!tabDown) return; tabDown = false; quickSwallow(false); quickPush(); }
function pickerOpen(tab) {
  tabRelease();   // v1.4.2 หน้าเลือกแย่งปุ่ม: เกมไม่ส่งตอนปล่อย Tab มาให้ = ปล่อยเองเลย
  if (picker) { picker.tab = tab; pickerPush(); }
  else {
    try {
      const id = Web.createView(`fw://resources/${RES}/ui/picker.html`, { focus: true, zIndex: 115 });
      picker = { id, ready: false, tab, data: null };
      Web.on(id, "mq:ready", () => { if (picker && picker.id === id) { picker.ready = true; safe(() => Web.emit(id, "mq:dark", { on: dark })); pickerPush(); } });
      Web.on(id, "mq:close", () => { if (picker && picker.id === id) pickerClose(); });
      Web.on(id, "mq:tab", (raw) => { const d = parse(raw); if (picker && picker.id === id && d && typeof d.tab === "string") picker.tab = d.tab; });
      Web.on(id, "mq:fav", (raw) => { const d = parse(raw); if (d && d.itemId) Events.emitServer("pkmount:fav", { itemId: String(d.itemId), on: !!d.on }); });
      Web.on(id, "mq:pick", (raw) => {
        const d = parse(raw);
        if (!d || !d.itemId) return;
        pickerClose();
        const itemId = String(d.itemId);
        // ขี่อยู่ = ลงก่อน แล้วค่อยขึ้นตัวใหม่
        const now = ridingAny();
        if (!now.length) return Events.emitServer("pkmount:pick", { itemId });
        stopTrying(); now.forEach(getOff);
        // v1.4.2 รอจนลงจากพาหนะเสร็จจริง (ลงจอดนาน) แล้วค่อยขอขึ้นตัวใหม่ · ไม่เกิน ~6 วิ
        let waited = 0;
        const ask = () => {
          if (ridingAny().length && ++waited < 20) { setTimeout(ask, 300); return; }
          if (ridingAny().length) { notify("ยังลงจากพาหนะไม่เสร็จ ลองเลือกใหม่อีกครั้ง"); return; }
          try { Events.emitServer("pkmount:pick", { itemId }); } catch { /* ไม่เป็นไร */ }
        };
        setTimeout(ask, 600);
      });
    } catch (e) { console.warn(`[${RES}] picker view`, e); notify("เปิดหน้าเลือกพาหนะไม่ได้"); return; }
  }
  try { Events.emitServer("pkmount:pickerOpen", {}); } catch { /* ไม่เป็นไร */ }
}
Events.on("pkmount:picker", (raw) => { const d = parse(raw); if (picker) { picker.data = d; pickerPush(); } });
Events.on("pkmount:pickerKey", (raw) => { const d = parse(raw); pickerOpen(d.tab === "animal" ? "animal" : "broom"); });

Events.on("pkmount:slots", (raw) => { slots = parse(raw); quickPush(); });
function quickBind() {
  const bind = (k, st, h) => { try { Key.bind(k, st, h); quickBound.push([k, st, h]); } catch (e) { console.warn(`[${RES}] bind ${k} failed`, e); } };
  bind("tab", "both", onTab);
  for (const k of Object.keys(QUICK_KEYS)) bind(k, "down", onQuick(k));
}
quickBind();
// ขี่ขึ้น / ลงแล้ว ช่องที่เปิดอยู่เรืองทองตาม
// v1.4.2 ปล่อย Tab ตอนแชท / หน้าต่างอื่นแย่งปุ่ม / Alt+Tab = ไม่ได้ยินตอนปล่อย · เช็กเองทุกครึ่งวิ ไม่ให้ปุ่ม 1 2 3 ค้างอยู่
const quickTimer = setInterval(() => {
  if (!tabDown) return;
  let held = true; try { held = !!Key.isDown("tab"); } catch { /* ไม่รู้ = ถือว่ายังกด */ }
  if (!held) return tabRelease();
  quickPush();
}, 500);

Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  stopTrying();
  clearInterval(quickTimer);
  for (const [k, st, h] of quickBound) safe(() => Key.unbind(k, st, h));
  if (tabDown) quickSwallow(false);
  if (quickView !== null) safe(() => Web.destroyView(quickView));
  pickerClose();
  if (wheelOff) safe(() => Game.setToolWheelEnabled(true));
});
