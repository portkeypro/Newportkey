// เทสปรับที่นั่งด้วยแกนลาก: client/main.js + ui/gizmo.html จริง · node Portkey_Props/tests/seat-drag.ui.js (SHOT=ไฟล์.png = เก็บภาพ)
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
(async () => {
  let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i === undefined ? "" : JSON.stringify(i)); } };
  // ---- เครื่องผู้เล่นจำลอง: กล้องมองจากบน 1 ซม. = 1 พิกเซล (จอ 1000x1000) ----
  const ev = {}, web = {}, out = [], live = [], ext = [], shapes = new Map(), toUi = []; let tick = null;
  const ctx = { console, setInterval: (f) => { tick = f; return 1; }, clearInterval() {}, Date, Math,
    Events: { on: (n, f) => (ev[n] ||= []).push(f), emit: (n, d) => { if (n === "pkprops:seatlive") live.push(JSON.parse(d)); if (n === "x:out") ext.push(JSON.parse(d)); }, emitServer: (n, d) => out.push([n, JSON.parse(JSON.stringify(d))]), listenerCount: () => 0 },
    Game: { notify() {}, lockControls() {} }, Key: { bind() {}, unbind() {}, isDown: () => false }, LocalPlayer: { stopPlayerInput() {}, restorePlayerInput() {} },
    Web: { getScreenSize: () => ({ width: 1000, height: 1000 }), createView: () => 7, on: (v, n, f) => { web[n] = f; }, emit: (v, n, d) => toUi.push([n, JSON.parse(JSON.stringify(d))]), destroyView() {}, focusView() {} },
    Camera: { capture: () => ({ position: { x: 0, y: 0, z: 500 }, rotation: { yaw: 0, pitch: -89, roll: 0 } }), activate() {}, setPose() {}, restore() {}, worldToScreen: (p) => ({ x: 0.5 + p.x / 1000, y: 0.5 + p.y / 1000 - p.z / 1e5 }) },
    Shapes: { create: (k, o) => shapes.set(k, o), update: (k, o) => Object.assign(shapes.get(k) || {}, o), destroy: (k) => shapes.delete(k) }, World: {} };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(ROOT, "client", "main.js"), "utf8"), ctx);
  const fire = (n, d) => ev[n].forEach((f) => f(d)), send = (n, d) => web[n](d === undefined ? null : JSON.stringify(d));
  const start = (o = {}) => { fire("pkprops:edit", JSON.stringify({ on: true, kind: "seat", name: "กิน", model: "", like: 48, pose: { x: 0, y: 0, z: 0, pitch: 0, yaw: 90, roll: 0, scale: 1 }, moveStep: 50, rotStep: 45, fine: 10, keys: { cancel: "backspace" }, adminKey: "home", ...o })); send("g:ready"); };
  const drag = (a, b) => { send("g:move", a); send("g:down", { ...a, button: 0 }); send("g:move", b); send("g:up", {}); };
  const pose = () => toUi.filter((x) => x[0] === "g:state").at(-1)[1].pose;
  start(); const names = [...shapes.keys()].map((k) => k.replace("Portkey_Props:g:", ""));
  ok("วาด 3 ลูกศร + วงหมุนวงเดียว", ["ax:x", "ax:y", "ax:z", "ring:yaw:0"].every((k) => names.includes(k)) && !names.some((k) => /pitch|roll|pivot/.test(k)), names);
  const L = 1000 * Math.abs(shapes.get("Portkey_Props:g:tip:x").center.y) / 1000;
  ok("ลูกศรแดงชี้ตามทิศที่นั่งหัน (yaw 90 = +y)", Math.abs(shapes.get("Portkey_Props:g:tip:x").center.x) < 0.01 && L > 20, L);
  const f = (px, py) => ({ x: 0.5 + px / 1000, y: 0.5 + py / 1000 });
  drag(f(0, L * 0.6), f(0, L * 0.6 + 37)); ok("ลากลูกศร = เลื่อนทีละ 1 ซม.", pose().y === 37 && pose().x === 0 && pose().yaw === 90, pose());
  ok("ตัวละครได้ตำแหน่งสดตาม · เซิร์ฟได้ตำแหน่งสุดท้าย", live[0].on === true && live.at(-1).y === 37 && out.filter((x) => x[0] === "pkprops:pose").at(-1)[1].y === 37);
  const R = L * 0.85, k = R * Math.SQRT1_2; drag(f(k, 37 + k), f(k - 40, 37 + k + 40)); ok("ลากวงแหวน = หมุน ไม่เลื่อน", pose().yaw !== 90 && pose().y === 37 && pose().yaw % 5 === 0, pose());
  const y0 = pose().yaw; send("g:op", { op: "flip" }); ok("กลับหลัง", Math.abs(Math.abs(pose().yaw - y0) - 180) < 0.01, pose());
  send("g:op", { op: "mode" }); send("g:op", { op: "reset" }); ok("เริ่มใหม่ = กลับจุดเดิม", pose().y === 0 && pose().yaw === 90 && live.at(-1).y === 0);
  send("g:op", { op: "placeAll" }); ok("ส่งใช้กับทั้งหมด", out.at(-1)[1].op === "placeAll" && out.at(-1)[1].pose.yaw === 90);
  fire("pkprops:edit", JSON.stringify({ on: false })); ok("ปิดแล้วเก็บของบนจอหมด", shapes.size === 0 && live.at(-1).on === false);
  start({ kind: "edit", like: 0 }); const n2 = [...shapes.keys()].join(); ok("จัดพร็อพยังเหมือนเดิม: แกนโลก ไม่มีวงหมุนตอนย้าย", !/ring/.test(n2) && /pivot/.test(n2) && shapes.get("Portkey_Props:g:tip:x").center.x > 20);
  send("g:op", { op: "mode" }); const n3 = [...shapes.keys()].join(); ok("จัดพร็อพ: สลับเป็นหมุนครบ 3 วง", /ring:yaw/.test(n3) && /ring:pitch/.test(n3) && /ring:roll/.test(n3) && !/ax:/.test(n3));
  drag(f(0, 0), f(0, 0)); fire("pkprops:edit", JSON.stringify({ on: false }));

  // ---- v1.25.0 resource อื่นยืมตัวลาก: ค่าในกรอบที่หันไป 90 องศา ----
  const TABS = [["seat0", "คนที่ 1"], ["lantern", "โคมไฟ"], ["dock", "ตัวเรือ"]], P0 = (x, y, yaw = 0) => ({ x, y, z: 0, yaw, pitch: 0, roll: 0, scale: 1 }), n0 = out.length; fire("pkprops:ext", JSON.stringify({ on: true, ext: "x:out", title: "⛵ จัดเรือ", tabs: TABS, tab: "seat0", frame: { x: 100, y: 0, z: 0, yaw: 90 }, pose: P0(50, 0, 30) })); send("g:ready");
  const tip = (k) => shapes.get("Portkey_Props:g:tip:" + k).center, hub = () => shapes.get("Portkey_Props:g:hub").center; ok("ตัวลากอยู่ตรงชิ้นในโลก แกนแดงชี้ตามกรอบ ไม่ตามมุมชิ้น", Math.abs(hub().x - 100) < 0.01 && Math.abs(hub().y - 50) < 0.01 && Math.abs(tip("x").x - 100) < 0.01 && tip("x").y > 70, [hub(), tip("x")]);
  const E = tip("x").y - 50; drag(f(100, 50 + E * 0.6), f(100, 50 + E * 0.6 + 20)); ok("ลากแดง = ค่า X ในกรอบเพิ่ม ส่งกลับทางอีเวนต์ ไม่ส่งเข้าเซิร์ฟของพร็อพ", pose().x === 70 && pose().y === 0 && ext.at(-1).pose.x === 70 && ext.at(-1).tab === "seat0" && out.length === n0, [pose(), ext.at(-1)]);
  send("g:op", { op: "mode" }); const n4 = [...shapes.keys()].join(); ok("โหมดหมุน: วงเดียว", /ring:yaw/.test(n4) && !/ring:(pitch|roll)/.test(n4)); send("g:op", { op: "mode" }); send("g:op", { op: "reset" }); ok("ชิ้นนี้กลับค่าเดิม", pose().x === 50 && ext.at(-1).pose.x === 50); send("g:op", { op: "dropToGround" }); ok("ไม่มีวางลงพื้น", ext.at(-1).op === "pose");
  send("g:op", { op: "tab:dock" }); ok("ขอสลับชิ้น", ext.at(-1).op === "tab:dock" && ext.at(-2).op === "pose"); fire("pkprops:ext", JSON.stringify({ set: true, tab: "dock", frame: { x: 0, y: 0, z: 0, yaw: 0 }, pose: P0(0, 0) })); ok("สลับแล้วใช้กรอบใหม่ ไม่เปิดหน้าจอซ้ำ", hub().x === 0 && toUi.some((x) => x[0] === "g:ext" && x[1].tab === "dock"), [hub(), toUi.filter((x) => x[0] === "g:ext")]); send("g:op", { op: "place" }); ok("บันทึก", ext.at(-1).op === "place" && ext.at(-1).tab === "dock"); send("g:op", { op: "cancel" }); ok("ยกเลิก", ext.at(-1).op === "cancel"); fire("pkprops:ext", JSON.stringify({ on: false })); ok("ปิดแล้วเก็บหมด", shapes.size === 0);

  // ---- แผงเล็กในหน้าจอจริง ----
  const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1600, height: 900 } }), errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => window.sent.push([n, p ? JSON.parse(p) : null]); });
  await page.goto("file://" + path.join(ROOT, "ui", "gizmo.html"));
  const ui = (n, d) => page.evaluate(([a, x]) => window.dispatchEvent(new CustomEvent(a, { detail: x })), [n, d]), last = () => page.evaluate(() => (window.sent.at(-1)[1] || {}).op);
  const boot = (o) => ui("g:boot", { name: "กิน", kind: "seat", like: 48, dark: false, keys: { cancel: "backspace" }, adminKey: "home", ...o });
  await boot(); await ui("g:state", { kind: "seat", mode: "move", pose: { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0, scale: 1 }, orbit: true });
  ok("เห็นแผงเล็ก ไม่เห็นแผงใหญ่", (await page.isVisible("#sp")) && !(await page.isVisible("#gp")) && /ใช้กับทั้ง 48 ที่/.test(await page.innerText("#sp")));
  const box = await page.locator("#sp").boundingBox(); ok("แผงอยู่มุมขวาล่าง ไม่ล้นจอ", box.x > 1200 && box.y > 450 && box.y + box.height < 900 && box.width < 310, box);
  if (process.env.SHOT) for (const d of [false, true]) { await ui("g:dark", { on: d }); await page.locator("#sp").screenshot({ path: process.env.SHOT.replace(".png", d ? "-dark.png" : "-light.png") }); }
  for (const [t, o] of [["กลับหลัง", "flip"], ["เริ่มใหม่", "reset"], ["ใช้กับทั้ง", "placeAll"], ["ใช้เฉพาะที่นี่", "place"], ["ยกเลิก", "cancel"]]) { await page.click(`#sp button:has-text("${t}")`); ok("ปุ่ม " + t, (await last()) === o); }
  await page.keyboard.press("Escape"); ok("Esc = ยกเลิก", (await last()) === "cancel"); await page.keyboard.press("Enter"); ok("Enter = ปุ่มหลัก", (await last()) === "placeAll"); await page.keyboard.press("Home"); ok("Home = บันทึกกลับเมนู", (await last()) === "finish");
  await boot({ like: 0 }); const t = await page.innerText("#sp"); ok("ที่วางเอง: บันทึก / ยกเลิก", /บันทึก/.test(t) && !/ใช้เฉพาะ/.test(t));
  await boot({ kind: "edit" }); ok("จัดพร็อพเห็นแผงเดิม", (await page.isVisible("#gp")) && !(await page.isVisible("#sp"))); 
  await boot({ kind: "ext", title: "⛵ จัดเรือ", tabs: [...TABS, ["s2", "คนที่ 2"], ["s3", "คนที่ 3"], ["s4", "คนที่ 4"]], tab: "lantern", scale: true, moveSteps: [0.1, 1, 5, 10, 50], rotSteps: [1, 5, 15, 45, 90], fine: 10 }); await ui("g:state", { kind: "ext", mode: "move", pose: P0(325, 0), orbit: true, moveStep: 1, rotStep: 15 }); const g = await page.innerText("#gp"); ok("ยืมตัวลาก: แถวเลือกชิ้น ค่า X Y Z ไม่มีเอียง", /คนที่ 1/.test(g) && /บันทึก/.test(g) && !/Pit|Rol|วางลงพื้น/.test(g) && (await page.inputValue('[data-f="x"]')) === "325" && (await page.isVisible('[data-f="scale"]')), g);
  const gb = await page.locator("#gp").boundingBox(); ok("แผงไม่ล้นจอ 900", gb.y >= 0 && gb.y + gb.height <= 900, gb); if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT.replace(".png", "-ext.png") }); await page.keyboard.press("3"); ok("กดเลข = เลือกชิ้น", (await last()) === "tab:dock"); await page.click('#xtabs button:has-text("คนที่ 1")'); ok("คลิกเลือกชิ้น", (await last()) === "tab:seat0"); await ui("g:ext", { tab: "seat0", tabs: TABS, scale: false }); ok("คนไม่มีช่องขนาด", !(await page.isVisible('[data-f="scale"]')) && (await page.innerText("#name")) === "คนที่ 1"); await page.keyboard.press("Enter"); ok("Enter = บันทึก", (await last()) === "place");
  await boot({ kind: "edit" }); ok("กลับมาจัดพร็อพเห็นครบเหมือนเดิม", (await page.isVisible('[data-f="pitch"]')) && !(await page.isVisible("#xtabs")) && (await page.isVisible('[data-op="dropToGround"]'))); ok("ไม่มี error", !errs.length, errs);
  await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
