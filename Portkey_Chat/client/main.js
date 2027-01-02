// =====================================================================
// Portkey_Chat (ฝั่งผู้เล่น)  v1.7.0
// - กด T เปิดช่องพิมพ์ · Enter ส่ง · Esc ปิด (ในหน้า ui/chat.html)
// - ซ่อนแชทของเกม แล้ววาดกล่องของเราเองซ้ายบน · ไม่แสดงข้อความคนเข้า/ออกเซิร์ฟ
// - /me /do /ooc และข้อความธรรมดา ส่งให้เซิร์ฟของ resource นี้ · คำสั่ง / อื่นถามเซิร์ฟก่อน (pkchat:cmd) ผ่านแล้วค่อยส่งเข้าเกม
// - หน้าเปิดไม่ขึ้น = คืนแชทของเกมให้ใช้ ไม่ปล่อยให้พิมพ์ไม่ได้
// คุยกับ resource อื่นในเครื่อง:
//   "portkey:chatOpen" (true/false) = ช่องพิมพ์เปิด/ปิด · ส่ง "portkey:chatWho" มาถามได้ จะตอบ chatOpen กลับไป
//   "portkey:needT" = ปุ่ม T ต้องคืนให้หน้าคาถาของเกม (สมุดคาถาเปิดไม่ได้) → แชทย้ายไปปุ่ม Enter
// =====================================================================
(() => {
const RES = "Portkey_Chat";
const VERSION = "1.8.0";
const UI_URL = `fw://resources/${RES}/ui/chat.html`;
const FONT = "PortkeyChat";
const Z = 60;
const BOX = { w: 460, h: 276 };   // บนจอสูง 1080 · ช่องพิมพ์อยู่ขอบล่างของกล่องเสมอ
const JOIN_LEAVE = /^Player .+ has (joined|left) the session!?$/i;
const COMMAND = /^\/(me|do|ooc)(?:\s+([\s\S]*))?$/i;
const MAX_WAITING = 60;

let view = null, ready = false, broken = false, tries = 0;
let open = false, ackTimer = null, hidden = false, openKey = "t", fontOk = false;
let config = { mode: "say", range: 1, ranges: [1.5, 10, 20] };
let pos = { x: 20, y: 42 };   // แอดมินตั้ง (บนจอสูง 1080)
let screen = "", typing = false;
const waiting = [];   // ข้อความที่มาก่อนหน้าโหลดเสร็จ

function parse(p) { if (typeof p !== "string") return p; try { return JSON.parse(p); } catch { return null; } }
function err(what, e) { console.error(`[${RES}] ${what}: ${e && e.message ? e.message : e}`); }
function toServer(ev, d) { try { Events.emitServer(ev, JSON.stringify(d || {})); } catch (e) { err(`emitServer ${ev}`, e); } }
function local(ev, d) { try { Events.emit(ev, d); } catch (e) { err(`emit ${ev}`, e); } }
function ui(name, data) { if (view === null || !ready) return; try { Web.emit(view, name, data || {}); } catch (e) { err(`Web.emit ${name}`, e); } }

// ---------------------------------------------------------------------
// แชทของเกม: ซ่อนไว้ตอนกล่องเราใช้ได้
// ---------------------------------------------------------------------
function nativeShown() { try { return typeof Chat.isUIVisible === "function" ? !!Chat.isUIVisible() : false; } catch { return false; } }
function setNative(on) {
  try { if (!on && typeof Chat.isOpen === "function" && Chat.isOpen()) Chat.close(); } catch { /* ไม่เป็นไร */ }
  try { Chat.setUIVisible(on); } catch (e) { err("Chat.setUIVisible", e); }
}
function swallow(key, on) { try { Game.setKeySwallowed(key, on); } catch { /* เกมเก่าไม่มี */ } }

// ---------------------------------------------------------------------
// หน้าแชท
// ---------------------------------------------------------------------
// v1.4.0 ป้ายแจ้งเตือน (sixski-hud) อยู่ใต้แชท: บอกตำแหน่งให้ · การ์ดนกฮูกขึ้น = เลื่อนแชทลง
const OWL_DOWN = 162; // px บนจอสูง 1080
let owl = false;
function tellPos() { try { Events.emit("portkey:chatPos", JSON.stringify({ x: pos.x, y: pos.y })); } catch { /* ไม่เป็นไร */ } }
Events.on("portkey:chatPosWho", tellPos);
Events.on("portkey:owl", (raw) => { owl = parse(raw) === true; place(); });
function box() {
  let s = null; try { s = Web.getScreenSize(); } catch { /* ใช้ค่ากลาง */ }
  const h = s && s.height > 0 ? s.height : 1080, k = Math.max(0.65, Math.min(3, h / 1080));
  const sw = s && s.width > 0 ? s.width : 1920, width = Math.round(BOX.w * k), height = Math.round(BOX.h * k);
  const inside = (v, max) => Math.max(0, Math.min(Math.round(v * k), max));   // ไม่หลุดขอบจอ
  return { x: inside(pos.x, sw - width), y: inside(pos.y + (owl ? OWL_DOWN : 0), h - height), width, height };
}
function place() {
  if (view === null) return;
  const b = box(), js = JSON.stringify(b);
  if (js === screen) return;
  screen = js;
  try { Web.resizeView(view, b.width, b.height); Web.setViewPosition(view, b.x, b.y); } catch (e) { err("resize", e); }
}
function fallback(why) {
  if (broken) return;
  broken = true; err("chat page off, using the game chat", why);
  closeInput();
  if (view !== null) { try { Web.destroyView(view); } catch { /* ไม่เป็นไร */ } }
  view = null; ready = false;
  swallow("t", false);
  setNative(true);
}
function createView() {
  if (view !== null || broken) return;
  const b = box(); let id = null;
  try { id = Web.createView(UI_URL, { ...b, zIndex: Z, visible: true, focus: false }); } catch (e) { err("createView", e); id = null; }
  if (id === null || id === undefined || (typeof id === "number" && id < 0)) {
    if (++tries >= 5) return fallback("createView failed");
    setTimeout(createView, 2000);
    return;
  }
  view = id; ready = false; screen = JSON.stringify(b);
  try {
    Web.on(id, "c:ready", () => {
      if (view !== id) return;
      ready = true;
      setNative(false);
      if (openKey === "t") swallow("t", true);
      ui("c:config", config); ui("c:hide", { hide: hidden });
      for (const l of waiting.splice(0)) ui("c:line", l);
    });
    Web.on(id, "c:opened", () => { clearTimeout(ackTimer); ackTimer = null; });
    Web.on(id, "c:close", () => { if (view === id) closeInput(); });
    Web.on(id, "c:typing", (raw) => { if (view === id && open) setTyping(!!(parse(raw) || {}).on); });
    Web.on(id, "c:pick", (raw) => { if (view === id) pick(parse(raw)); });
    Web.on(id, "c:send", (raw) => { if (view !== id) return; const d = parse(raw) || {}; pick(d); closeInput(); submit(String(d.text || "")); });
    Web.on(id, "c:copy", (raw) => {
      if (view !== id || !config.staff) return;
      const text = String((parse(raw) || {}).text || "").slice(0, 65000); let ok = false;
      try { ok = !!text && Game.setClipboard(text) !== false; } catch (e) { err("setClipboard", e); }
      ui("c:copied", { ok });
    });
    Web.on(id, "c:error", (raw) => err("chat page", raw));
  } catch (e) { return fallback(e && e.message); }
  setTimeout(() => { if (view === id && !ready) fallback("page did not load"); }, 10000);
}
function line(l) {
  if (!ready) { waiting.push(l); if (waiting.length > MAX_WAITING) waiting.shift(); return; }
  ui("c:line", l);
}

// ---------------------------------------------------------------------
// เปิด / ปิดช่องพิมพ์
// ---------------------------------------------------------------------
// v1.1.0 กำลังพิมพ์ (จุด 3 จุดบนหัว) · หน้าแชทบอกซ้ำทุก 2 วินาทีระหว่างที่ยังพิมพ์
function setTyping(on) {
  if (!on && !typing) return;
  typing = on;
  toServer("pkchat:typing", { on });
}
function openInput() {
  if (broken || !ready || open) return;
  open = true;
  if (hidden) { hidden = false; ui("c:hide", { hide: false }); }   // กด T ได้ = ไม่มีหน้าจออื่นรับปุ่มอยู่
  try { Web.focusView(view, true); } catch (e) { open = false; return err("focus", e); }
  ui("c:open", {});
  local("portkey:chatOpen", true);
  // หน้าไม่ตอบ = คืนปุ่มให้เกม ไม่ให้ค้าง
  clearTimeout(ackTimer);
  ackTimer = setTimeout(() => { ackTimer = null; if (open) { err("open", "page did not answer"); closeInput(); } }, 2000);
}
function closeInput() {
  clearTimeout(ackTimer); ackTimer = null;
  if (!open) return;
  open = false;
  setTyping(false);
  try { Web.focusView(view, false); } catch { /* ไม่เป็นไร */ }
  ui("c:closed", {});
  local("portkey:chatOpen", false);
}
function pick(d) {
  if (!d) return;
  const mode = ["say", "me", "do", "ooc"].includes(d.mode) ? d.mode : config.mode;
  const range = [0, 1, 2].includes(d.range) ? d.range : config.range;
  if (mode === config.mode && range === config.range) return;
  config.mode = mode; config.range = range;
  toServer("pkchat:pick", { mode, range });
}
function submit(raw) {
  const text = raw.trim();
  if (!text) return;
  const m = COMMAND.exec(text);
  if (m) toServer("pkchat:say", { mode: m[1].toLowerCase(), text: m[2] || "", range: config.range });
  else if (text[0] === "/") toServer("pkchat:cmd", { text });
  else toServer("pkchat:say", { mode: config.mode, text, range: config.range });
}

function bind(k, fn) { try { return Key.bind(k, "down", fn) !== false; } catch (e) { err(`bind ${k}`, e); return false; } }
bind("t", () => { if (openKey === "t") openInput(); });
bind("enter", () => { if (openKey === "enter") openInput(); });

// ---------------------------------------------------------------------
// ข้อความเข้า
// ---------------------------------------------------------------------
Events.on("pkchat:line", (raw) => { const d = parse(raw); if (d) line({ mode: d.mode, name: d.name, text: d.text }); });
Events.on("pkchat:run", (raw) => {
  const text = String((parse(raw) || {}).text || ""); if (text[0] !== "/") return;
  ui("c:cmd", { name: text.split(/\s/)[0] });   // บรรทัดระบบที่ตามมา = คำตอบของคำสั่งนี้
  try { Chat.send(text); } catch (e) { err("Chat.send", e); }
});
Events.on("pkchat:config", (raw) => {
  const d = parse(raw); if (!d) return;
  config = { staff: d.staff === true, mode: d.mode || "say", range: [0, 1, 2].includes(d.range) ? d.range : 1, ranges: Array.isArray(d.ranges) && d.ranges.length === 3 ? d.ranges : config.ranges };
  if (d.pos && Number.isFinite(d.pos.x) && Number.isFinite(d.pos.y)) { pos = { x: d.pos.x, y: d.pos.y }; place(); }
  tellPos();
  ui("c:config", config);
});
// ทุกบรรทัดที่เซิร์ฟส่งด้วย Chat.sendTo... / sendChat (คำตอบคำสั่ง ประกาศ)
Events.on("chatMessage", (m) => {
  if (!m) return;
  const text = String(m.text == null ? "" : m.text), author = String(m.author || "");
  if (!author && JOIN_LEAVE.test(text.trim())) return;
  line({ mode: "sys", name: author, text, color: Number(m.color) || 0 });
});
Events.on("pkchat:check", () => toServer("pkchat:report", { view: view !== null && ready, key: openKey, font: fontOk, native: nativeShown(), copy: typeof Game.setClipboard === "function" }));

// กด H หรือหมดสติ (sixski-hud) = ซ่อนของบนจอของระบบนี้ด้วย
let hudHid = false;
Events.on("portkey:hudHide", (raw) => {
  const h = raw === true || raw === "true"; if (!h && !hudHid) return; hudHid = h;
  for (const v of [open ? null : view]) if (v !== null && v !== undefined) { try { if (h) Web.hideView(v); else Web.showView(v); } catch { /* เกมรุ่นเก่า */ } }
});
// หน้าจออื่นเปิด (เมนู ร้าน สมุด) = ซ่อนกล่องแชท
Events.on("portkey:uiOpen", (v) => {
  const d = parse(v);
  hidden = d === true || !!(d && d.open === true);
  if (hidden) closeInput();
  ui("c:hide", { hide: hidden });
});
Events.on("portkey:chatWho", () => local("portkey:chatOpen", open));
Events.on("portkey:needT", () => { if (openKey === "enter") return; openKey = "enter"; swallow("t", false); });

// จอเปลี่ยนขนาด · resource อื่นเปิดแชทของเกมกลับมา = ซ่อนให้อีก
setInterval(() => {
  if (view === null || !ready) return;
  place();
  if (nativeShown()) setNative(false);
}, 2000);

Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  closeInput();
  setNative(true);
});

try { Fonts.register(FONT, { regular: "ui/fonts/NotoSerifThai-SemiBold.ttf" }); fontOk = true; } catch (e) { err("Fonts.register", e); }
createView();
local("portkey:chatOpen", false);
setTimeout(() => toServer("pkchat:hello", { v: VERSION }), 500);
})();
