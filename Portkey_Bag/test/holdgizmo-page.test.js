// v2.15.0 หน้าแผงเล็กของแกนลาก + ปุ่ม 🎯 ในแผงไล่ดู: node Portkey_Bag/test/holdgizmo-page.test.js [โฟลเดอร์ภาพ]
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), SHOT = process.argv[2];
let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info ?? ""); } };
const type = (f) => (f.endsWith(".css") ? "text/css" : f.endsWith(".html") ? "text/html" : f.endsWith(".ttf") ? "font/ttf" : "application/javascript");
const PROP = "/Game/P/SM_Cup.SM_Cup", PROP2 = "/Game/P/SM_New.SM_New";
const STATE = { ext: { library: { anims: [{ id: "a1", name: "ดื่มเบียร์ (ยืน)", cat: "ดื่ม", path: "/Game/A/D.D" }], props: [{ id: "p1", name: "แก้วน้ำดีบุก", cat: "แก้ว", path: PROP, hold: { hand: "l", scale: 1, ox: 0, oy: 0, oz: 0, rp: 0, ry: 49, rr: 0 }, pose: "/Game/A/D.D" }, { id: "p2", name: "ถ้วยชา", cat: "แก้ว", path: PROP2 }] }, items: [], categories: [], images: [], gameCats: {}, settings: {}, cmds: [], warps: [] }, perms: { library: true, catalog: true, images: true }, me: { sid: 7, name: "A" }, players: [], buildKeys: {}, menuKey: "home" };
(async () => {
  const b = await chromium.launch(), errs = [];
  const open = async (vp) => { const p = await b.newPage({ viewport: vp || { width: 1280, height: 800 }, deviceScaleFactor: SHOT ? 2 : 1 }); p.on("pageerror", (e) => errs.push(e.message));
    await p.route("http://sx.test/**", (r) => { const u = new URL(r.request().url()); if (u.pathname === "/") return r.fulfill({ contentType: "text/html", body: SHELL }); const f = path.join(ROOT, "..", u.pathname); return fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({ body: fs.readFileSync(f), contentType: type(f) }) : r.fulfill({ status: 404, body: "" }); }); return p; };
  const SHELL = `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/Portkey_Bag/ui/sixski-bridge.css"><body><div id="app"><div id="content"></div></div><script>window.acts=[];window.toasts=[];window.SX={esc:(s)=>String(s??"").replace(/[&<>"']/g,(c)=>"&#"+c.charCodeAt(0)+";"),S:{page:"bag"},toast:(m)=>toasts.push(m),act:(i,t,d)=>acts.push([t,d]),registerPage:(i,d)=>{if(i==="bag")window.PAGE=d}};for(const ev of ["click","input","change","keydown"])document.getElementById("content").addEventListener(ev,(e)=>PAGE[ev]&&PAGE[ev](e));</script><script src="/Portkey_Bag/ui/sixski-bridge.js"></script>`;

  // ---- แผงเล็ก ----
  const p = await open();
  await p.addInitScript(() => { window.sent = []; window.callEvent = (n, d) => window.sent.push([n, JSON.parse(d)]); });
  await p.goto("http://sx.test/Portkey_Bag/ui/holdgizmo.html");
  const emit = (n, d) => p.evaluate(([n, d]) => dispatchEvent(new CustomEvent(n, { detail: d })), [n, d]), ops = () => p.evaluate(() => sent.filter((x) => x[0] === "h:op").map((x) => x[1])), last = async () => (await ops()).pop();
  const hold = { scale: 1, ox: 0, oy: 0, oz: 0, rp: 0, ry: 49, rr: 0 }, st = { hand: "l", pose: "/Game/A/D.D", hold, undo: 0, hover: "", drag: "", cal: null };
  ok("ส่ง h:ready", (await p.evaluate(() => sent[0][0])) === "h:ready");
  await emit("h:boot", { name: "แก้วน้ำดีบุก <b>x</b>", inLib: true, poses: [{ path: "/Game/A/D.D", name: "ดื่มเบียร์ (ยืน)" }, { path: "/Game/A/E.E", name: "ยืนถือแก้ว" }], dark: false });
  await emit("h:state", st);
  ok("ชื่อแสดงเป็นข้อความ", (await p.textContent("#name")).includes("<b>x</b>")); ok("ท่า + มือ + ย้อนปิดอยู่", (await p.textContent("#pose")).includes("ดื่มเบียร์") && (await p.getAttribute('[data-v="l"]', "aria-pressed")) === "true" && await p.isDisabled("#undo"));
  ok("ตัวเลขซ่อนอยู่ก่อน", !(await p.isVisible("#nums")));
  await emit("h:boot", { name: "แก้วน้ำดีบุก", inLib: true, poses: [{ path: "/Game/A/D.D", name: "ดื่มเบียร์ (ยืน)" }, { path: "/Game/A/E.E", name: "ยืนถือแก้ว" }], dark: false });
  if (SHOT) await p.locator("#p").screenshot({ path: path.join(SHOT, "panel.png") });
  await p.click("#numb"); ok("เปิดตัวเลข", await p.isVisible("#nums") && (await p.inputValue('[data-k="ry"]')) === "49");
  await p.fill('[data-k="ox"]', "7.5"); await p.keyboard.press("Enter"); ok("พิมพ์ค่าแล้วส่ง", JSON.stringify(await last()) === '{"op":"num","k":"ox","v":7.5}', await last());
  await p.fill('[data-k="oy"]', "abc"); await p.keyboard.press("Enter"); ok("ค่าผิดไม่ส่ง กลับค่าเดิม", (await last()).k === "ox" && (await p.inputValue('[data-k="oy"]')) === "0");
  await p.focus('[data-k="ox"]'); await emit("h:state", { ...st, hold: { ...hold, ox: 1, oz: 3 }, undo: 1 }); ok("ช่องที่กำลังพิมพ์ไม่ถูกทับ", (await p.inputValue('[data-k="ox"]')) === "7.5" && (await p.inputValue('[data-k="oz"]')) === "3");
  await emit("h:dark", { on: true }); if (SHOT) await p.locator("#p").screenshot({ path: path.join(SHOT, "panel-dark.png") });
  await p.click("#pose"); await p.fill("#q", "แก้ว"); ok("ค้นหาท่า", (await p.locator("#list button").count()) === 1); await p.click("#list button"); ok("เลือกท่า", (await last()).v === "/Game/A/E.E" && !(await p.isVisible("#poses")));
  await p.click("#pose"); await p.keyboard.press("Escape"); ok("Esc ในช่องค้นหา ปิดรายการ ไม่ยกเลิกงาน", (await last()).op === "pose" && !(await p.isVisible("#poses")));
  await p.keyboard.press("Control+z"); ok("Ctrl+Z = ย้อน", (await last()).op === "undo");
  await p.evaluate(() => { sent.length = 0; }); await p.mouse.move(300, 300); await p.mouse.down(); await p.mouse.move(400, 300); await p.mouse.up();
  const ev = await p.evaluate(() => sent.map((x) => x[0])); ok("ลากส่ง down move up", ev.includes("h:down") && ev.at(-1) === "h:up" && ev.at(-2) === "h:move", ev);
  await p.evaluate(() => { sent.length = 0; }); await p.mouse.down({ button: "right" }); await p.mouse.move(450, 340); await p.mouse.up({ button: "right" }); await p.mouse.wheel(0, 100); await p.waitForTimeout(50);
  const e2 = await p.evaluate(() => sent.map((x) => x[0])); ok("คลิกขวาลาก = กล้อง ล้อ = ซูม", e2.includes("h:orbit") && e2.includes("h:zoom") && !e2.includes("h:down") && !e2.includes("h:up"), e2);
  await emit("h:state", { ...st, cal: { kind: "axes", n: 2, of: 4, bad: false, wait: false } }); ok("หน้าคลิกหาทิศ", (await p.textContent("#calt")).includes("2/4") && !(await p.isVisible("#save")) && !(await p.isVisible("#nums")) && await p.isVisible("#cancel"));
  if (SHOT) await p.screenshot({ path: path.join(SHOT, "cal.png") });
  await p.click("#hop"); ok("ปุ่มย้ายลูกบอล", (await last()).op === "hop");
  await emit("h:state", { ...st, cal: { kind: "axes", n: 1, of: 4, bad: true, wait: true } }); ok("คลิกพลาด / รอมือนิ่ง", await p.isVisible("#bad") && (await p.textContent("#calt")).includes("รอ"));
  await emit("h:state", { ...st, cal: { kind: "axes", n: 5, of: 6, rod: true, wait: false } }); ok("คลิกปลายแท่ง", (await p.textContent("#calt")).includes("ปลายแท่ง")); await emit("h:state", { ...st, cal: { kind: "axes", n: 1, of: 6, lost: true, wait: true } }); ok("ลูกบอลไม่ขึ้น", (await p.textContent("#calt")).includes("ไม่ขึ้น"));
  await emit("h:state", { ...st, cam: 0, cal: { kind: "axes", n: 1, of: 4, bad: false, wait: true } }); ok("รอกล้อง", (await p.textContent("#calt")).includes("รอกล้อง"));
  await emit("h:state", { ...st, cam: -1 }); ok("กล้องไม่ขึ้นจอ มีข้อความ", (await p.textContent("#tip")).includes("กล้องไม่ขึ้นจอ"));
  await p.setViewportSize({ width: 1024, height: 560 }); await emit("h:state", st); const box = await p.locator("#p").boundingBox(); ok("จอเตี้ย แผงไม่ล้น", box.y >= 0 && box.y + box.height <= 560, box);
  await p.keyboard.press("Escape"); ok("Esc = ยกเลิก", (await last()).op === "cancel");

  // ---- ปุ่มในแผงไล่ดู ----
  const m = await open(); await m.goto("http://sx.test/"); await m.waitForFunction(() => window.PKAdmin && window.PKBagExt);
  await m.evaluate((s) => { PAGE.data(s); document.getElementById("content").innerHTML = PAGE.render(); }, STATE);
  await m.click('#content .tabs button:has-text("คลัง")'); const side = m.locator('#content .side button:has-text("ของในมือ")'); if (await side.count()) await side.first().click();
  await m.click(`[data-bag-try="${PROP}"]`); await m.click("[data-bag-brgizmo]");
  const act = (t) => m.evaluate((t) => (acts.filter((a) => a[0] === t).pop() || [])[1], t), n = (t) => m.evaluate((t) => acts.filter((a) => a[0] === t).length, t);
  const g = await act("gizmoStart"); ok("ปุ่ม 🎯 ส่งชิ้น ค่า และท่า", g && g.prop === PROP && g.hold.ry === 49 && g.hold.hand === "l" && g.pose === "/Game/A/D.D" && g.frozen === true, g);
  const fire = (d) => m.evaluate((d) => PAGE.event("bag.gizmo", d), d);
  await fire({ on: true }); ok("แผงไล่ดูซ่อนระหว่างลาก", !(await m.isVisible("#pkb-shrink")));
  const n0 = await n("preview"); await fire({ on: false, prop: PROP, save: true, saved: "แก้วน้ำดีบุก", hold: { hand: "r", ...hold, ox: 8 }, pose: "none" });
  ok("บันทึกแล้วแผงกลับมาพร้อมค่าใหม่", await m.isVisible("#pkb-shrink") && (await m.inputValue('[data-bag-brh="ox"]')) === "8" && (await m.inputValue("[data-bag-brhand]")) === "r" && (await n("preview")) === n0 + 1);
  const pv = await act("preview"); ok("ถือใหม่ด้วยค่าใหม่", pv.hold.ox === 8 && pv.pose === "none", pv);
  await fire({ on: true }); await fire({ on: false, prop: PROP, save: false }); ok("ยกเลิก = ค่าก่อนเปิดกลับมา", (await act("preview")).hold.ox === 8 && await m.isVisible("#pkb-shrink"));
  if (SHOT) await m.locator("#pkb-shrink").screenshot({ path: path.join(SHOT, "browse.png") });
  await fire({ on: true }); await m.keyboard.press("Escape"); ok("หยุดไล่ดู = ไม่มีอะไรซ่อนค้าง", !(await m.evaluate(() => document.documentElement.classList.contains("pkb-gizmo"))) && (await n("previewStop")) === 1);
  ok("ไม่มี error ในหน้า", errs.length === 0, errs); await b.close();
  console.log(`${pass} pass, ${fail} fail`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
