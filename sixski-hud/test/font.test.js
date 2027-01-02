// เทสหน้า "ฟอนต์" (เซิร์ฟจำลอง + เมนูแอดมินจริงในเบราว์เซอร์): node sixski-hud/test/font.test.js
"use strict";
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), os = require("os"), assert = require("assert");
const REPO = path.join(__dirname, "..", ".."), HUD = path.join(REPO, "sixski-hud");
const { createFontPage } = require("../server/fontpage.js");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sxf-")), ui = path.join(tmp, "ui"), file = path.join(tmp, "data", "font.json"), pickDir = path.join(ui, "font", "font-pick");
fs.cpSync(path.join(HUD, "ui", "font"), path.join(ui, "font"), { recursive: true });
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v)); };
let page0 = null, refreshed = 0; const host = { registerPage: (d) => { page0 = d; return true; }, unregisterPage() { page0 = null; }, refreshPage() { refreshed++; }, isHead: (p) => p.head === true };
const start = () => { const f = createFontPage({ file, uiDir: ui, readJson, writeJson, res: "sixski-hud", version: "x", api: (r, fn) => (typeof host[fn] === "function" ? host : null), nameOf: (p) => p.n }); f.register(); return f; };
const rd = (n) => fs.readFileSync(path.join(pickDir, n), "utf8"), boss = { n: "Boss", head: true }, staff = { n: "Mod", head: false };
let pass = 0, fail = 0; const ok = async (n, fn) => { try { await fn(); pass++; console.log(`ok   ${n}`); } catch (e) { fail++; console.log(`FAIL ${n}\n  ${String(e.stack).split("\n").slice(0, 5).join("\n  ")}`); } };
const TYPES = { ".css": "text/css", ".html": "text/html", ".js": "application/javascript" };
(async () => {
  let f = start();
  await ok("เริ่มครั้งแรก: ไฟล์เลือกว่าง = ค่าเริ่มต้น ไม่ต้อง restart", () => { assert.ok(!/@font-face/.test(rd("font.css") + rd("font-read.css"))); assert.strictEqual(f.state().wait, false); assert.match(f.check(), /in use/); });
  await ok("เห็นและแก้ได้เฉพาะ Head_Admin", () => { assert.ok(page0.show(boss) && !page0.show(staff)); assert.match(page0.act(staff, "save", { id: "pridi" }).error, /Head_Admin/); assert.strictEqual(f.state().cur.id, "noto-serif"); });
  await ok("บันทึก: เขียนไฟล์ รอ restart · เปิดใหม่ = ใช้แล้ว", () => {
    const r = page0.act(boss, "save", { id: "pridi", head: 600, text: 400 }); assert.match(r, /restart/); assert.ok(f.state().wait && refreshed);
    assert.strictEqual((rd("font.css").match(/font-family: "Portkey"/g) || []).length, 6); assert.strictEqual((rd("font-read.css").match(/"Portkey Read"/g) || []).length, 9); assert.ok(!/pkf-/.test(rd("font.css")));
    f = start(); assert.strictEqual(f.state().wait, false); assert.deepStrictEqual(f.state().cur, { id: "pridi", head: 600, text: 400 });
  });
  await ok("ค่าผิดจากหน้าจอ = ค่าเริ่มต้น", () => { page0.act(boss, "save", { id: "../../x", head: 9, text: "z" }); assert.deepStrictEqual(f.state().cur, { id: "noto-serif", head: 700, text: 600 }); page0.act(boss, "save", { id: "pridi", head: 600, text: 400 }); });
  await ok("ไฟล์หายหลังอัปเดต: เขียนคืนเอง แล้วบอกว่ารอ restart", () => { fs.rmSync(pickDir, { recursive: true }); f = start(); assert.ok(f.state().wait && /@font-face/.test(rd("font.css"))); f = start(); assert.ok(!f.state().wait); });
  await ok("เขียนไม่ได้: ขึ้นข้อความ ค่าเดิมอยู่", () => { const w = fs.writeFileSync; fs.writeFileSync = () => { throw new Error("EPERM"); }; const ce = console.error; console.error = () => {}; let r; try { r = page0.act(boss, "save", { id: "prompt" }); } finally { fs.writeFileSync = w; console.error = ce; } assert.match(r.error, /EPERM/); assert.strictEqual(f.state().cur.id, "pridi"); });

  const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1200, height: 810 }, deviceScaleFactor: process.env.SHOT ? 2 : 1 }), errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.route("http://sx.test/**", (route) => {
    let p = decodeURIComponent(new URL(route.request().url()).pathname); const m = /^\/sixski-hud\/ui\/(font\/.*)$/.exec(p), q = m ? path.join(ui, m[1]) : path.join(REPO, p);
    return fs.existsSync(q) && fs.statSync(q).isFile() ? route.fulfill({ body: fs.readFileSync(q), contentType: TYPES[path.extname(q)] || "application/octet-stream" }) : route.fulfill({ status: 404, body: "" });
  });
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => { window.sent.push([n, p ? JSON.parse(p) : null]); }; });
  const width = (fam, w) => page.evaluate(async ([a, x]) => { await document.fonts.load(`${x} 40px ${a}`, "ร้านไม้ Hogwarts"); const c = document.createElement("canvas").getContext("2d"); c.font = `${x} 40px ${a}, monospace`; return Math.round(c.measureText("ร้านไม้กายสิทธิ์ Hogwarts 1,250").width * 10); }, [fam, w]);
  page.setDefaultTimeout(5000); await page.goto("http://sx.test/sixski-admin/ui/index.html");
  const fire = (n, d) => page.evaluate(([a, x]) => window.dispatchEvent(new CustomEvent(a, { detail: x })), [n, d]);
  const menu = { items: [{ id: "self", kind: "page", page: "self", name: "คำสั่งตัวเอง", ranks: [] }, { id: "font", kind: "page", page: "font", name: "ฟอนต์", ranks: [] }] };
  await fire("ui:boot", { head: true, perms: {}, me: { name: "Boss", id: "1" }, state: {}, players: [], exts: [{ id: "font", script: "/sixski-hud/ui/admin-font.js?v=1", style: "/sixski-hud/ui/admin-font.css?v=1" }], menu });
  await page.waitForTimeout(500); await page.click("[data-nav='font'], [data-page='font'], #nav >> text=ฟอนต์"); await fire("ui:data", { kind: "ext", data: { id: "font", data: f.state() } });
  await page.waitForSelector(".sxf-c", { timeout: 4000 }).catch(() => {});
  await ok("หน้าขึ้น 6 ฟอนต์ ตัวที่ใช้อยู่ถูกเลือก บันทึกยังกดไม่ได้", async () => { assert.strictEqual(await page.locator(".sxf-c").count(), 6); assert.match(await page.innerText(".sxf-c.on"), /Pridi · ใช้อยู่/); assert.ok(await page.isDisabled("[data-sxf-save]")); });
  await ok("ฟอนต์ที่เลือกไว้ใช้จริงทุกหน้าที่ลิงก์ไฟล์กลาง", async () => { assert.strictEqual(await width("Portkey", 700), await width("pkf-pridi", 600)); assert.strictEqual(await width("Portkey", 400), await width("pkf-pridi", 400)); assert.strictEqual(await width('"Portkey Read"', 400), await width("pkf-pridi", 400)); });
  await ok("ลองดูในเมนูนี้: เปลี่ยนทันที ไม่บันทึก · เลิกลอง = กลับ", async () => {
    await page.click("[data-sxf-id='prompt']"); await page.click("[data-sxf-w='head:700']"); await page.click("[data-sxf-try]"); assert.strictEqual(await width("Portkey", 700), await width("pkf-prompt", 700));
    await page.click("[data-sxf-id='sarabun']"); assert.strictEqual(await width("Portkey", 400), await width("pkf-sarabun", 400)); assert.ok(!(await page.evaluate(() => JSON.stringify(window.sent))).includes('"save"'));
    await page.click("[data-sxf-try]"); assert.strictEqual(await width("Portkey", 400), await width("pkf-pridi", 400));
  });
  await ok("กดบันทึก: ส่งค่าที่เลือก แล้วขึ้นว่ารอ restart", async () => {
    await page.click("[data-sxf-save]"); const s = await page.evaluate(() => JSON.stringify(window.sent)); assert.match(s, /"sarabun"/); assert.match(s, /"save"/);
    page0.act(boss, "save", { id: "sarabun", head: 700, text: 400 }); await fire("ui:data", { kind: "ext", data: { id: "font", data: f.state() } }); assert.match(await page.innerText(".sxf-n"), /รอ restart/); assert.ok(await page.isDisabled("[data-sxf-save]"));
  });
  if (process.env.SHOT) { await page.evaluate(() => document.fonts.ready); await page.screenshot({ path: `${process.env.SHOT}/light.png` }); await page.evaluate(() => { document.documentElement.dataset.dark = "1"; }); await page.screenshot({ path: `${process.env.SHOT}/dark.png` }); }
  await ok("ไม่มี error ในหน้า", () => assert.deepStrictEqual(errs, []));
  await b.close(); fs.rmSync(tmp, { recursive: true, force: true }); console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
})();
