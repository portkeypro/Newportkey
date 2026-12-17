// =====================================================================
// Portkey_Dormitory (ฝั่งผู้เล่น)  v0.2.0
// - แผงกลางจอ (รับเมาส์): โต๊ะลงทะเบียน · แบบทดสอบ · ถึงคิวของคุณ
// - ป้ายลอย (ไม่รับเมาส์ เดินได้ตามปกติ): ลำดับคิว · คำพูดของหมวก · ประกาศบ้าน
// เครื่องผู้เล่นแค่แสดงผลและส่งปุ่มที่กด คะแนนและคำถามอยู่ที่เซิร์ฟ
// =====================================================================
const RES = "Portkey_Dormitory";
const PANEL_UI = `fw://resources/${RES}/ui/panel.html`;
const HUD_UI = `fw://resources/${RES}/ui/hud.html`;

const parse = (p) => { if (typeof p !== "string") return p || {}; try { return JSON.parse(p) || {}; } catch { return {}; } };

// ---------------- แผงกลางจอ ----------------
let panelId = null, panelReady = false, panelPending = null;
function panelShow(screen, data) {
  const msg = { screen, data: data || {} };
  if (panelId === null) {
    panelReady = false;
    try { panelId = Web.createView(PANEL_UI, { focus: true, zIndex: 135 }); }
    catch (e) { console.warn(`[${RES}] panel failed`, e); panelId = null; return; }
    Web.on(panelId, "d:ready", () => { panelReady = true; if (panelPending) { Web.emit(panelId, "d:show", panelPending); panelPending = null; } });
    Web.on(panelId, "d:start", () => Events.emitServer("dorm:start", {}));
    Web.on(panelId, "d:answer", (raw) => Events.emitServer("dorm:answer", parse(raw)));
    Web.on(panelId, "d:go", () => { panelClose(); Events.emitServer("dorm:ready", {}); });
    Web.on(panelId, "d:close", () => { panelClose(); Events.emitServer("dorm:cancel", {}); });
  }
  if (panelReady) Web.emit(panelId, "d:show", msg); else panelPending = msg;
}
function panelClose() {
  if (panelId === null) return;
  try { Web.destroyView(panelId); } catch { /* ปิดไปแล้ว */ }
  panelId = null; panelReady = false; panelPending = null;
}

// ---------------- ป้ายลอย ----------------
let hudId = null, hudReady = false;
const hudQueue = [];
function hud(event, data) {
  if (hudId === null) {
    try { hudId = Web.createView(HUD_UI, { focus: false, zIndex: 125 }); }
    catch (e) { console.warn(`[${RES}] hud failed`, e); hudId = null; return; }
    Web.on(hudId, "h:ready", () => { hudReady = true; for (const [ev, d] of hudQueue.splice(0)) Web.emit(hudId, ev, d); });
  }
  if (hudReady) Web.emit(hudId, event, data || {}); else hudQueue.push([event, data || {}]);
}

// ---------------- รับจากเซิร์ฟ ----------------
Events.on("dorm:register", (raw) => { const d = parse(raw); panelShow(d.open ? "register" : "closed", d); });
Events.on("dorm:question", (raw) => panelShow("quiz", parse(raw)));
Events.on("dorm:queue", (raw) => { panelClose(); hud("h:queue", parse(raw)); });
Events.on("dorm:turn", (raw) => { hud("h:queue", { pos: 0 }); panelShow("turn", parse(raw)); });
Events.on("dorm:walk", (raw) => { panelClose(); hud("h:queue", { pos: 0 }); hud("h:walk", parse(raw)); });
Events.on("dorm:hat", (raw) => { const d = parse(raw); if (d.mine) { panelClose(); hud("h:queue", { pos: 0 }); } hud("h:hat", d); });
Events.on("dorm:announce", (raw) => hud("h:announce", parse(raw)));
