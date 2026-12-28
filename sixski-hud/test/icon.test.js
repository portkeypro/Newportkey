// เทสเลือกไอคอนแจ้งเตือนจากคลังรูป v3.9.1 (เซิร์ฟ · บนจอ · หน้าแอดมิน): node sixski-hud/test/icon.test.js   (SHOT=โฟลเดอร์ = เก็บภาพ)
const { chromium } = require("playwright");
const http = require("http"), fs = require("fs"), os = require("os"), path = require("path");
const REPO = path.join(__dirname, "..", ".."), MT = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
const core = require("../ui/note/core.js"), { createNotes } = require("../server/notes.js");
let pass = 0, fail = 0; const log = console.log, ok = (n, c, i) => { if (c) { pass++; log("ok  ", n); } else { fail++; log("FAIL", n, i === undefined ? "" : JSON.stringify(i)); } };
console.log = (...a) => (/^\[sixski-hud\]/.test(a[0]) ? 0 : log(...a));
const json = (x) => JSON.parse(JSON.stringify(x)), PIC = "img/items/ถุง ผง#1.png";

// ---------------- เซิร์ฟ ----------------
const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "icon-")), "notes.json"), boss = { id: 1 }, bob = { id: 2 }, sent = []; let page = null;
let bag = { images: () => [{ path: PIC, file: "ถุง ผง#1.png", name: "ผงฟลู", isNew: false }, { path: "img/icons/new.png", file: "new.png", name: "", isNew: true }, { path: "../x.png", file: "x" }, ...Array.from({ length: 60 }, (_, i) => ({ path: `img/items/p${i}.png`, file: `p${i}.png`, name: `รูปที่ ${i}` }))] };
const adm = { can: (p) => p === boss, refreshPage() {}, unregisterPage() {}, registerPage(o) { page = o; return true; } };
const make = () => { const n = createNotes({ core, file, readJson: (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } }, writeJson: (f, v) => fs.writeFileSync(f, JSON.stringify(v)), send: (p, e, d) => sent.push([p.id, e, json(d)]), all: () => [boss, bob], res: "sixski-hud", version: "x", nameOf: () => "a", say() {}, api: (r) => (r === "Portkey_Bag" ? bag : adm) }); n.register(); return n; };
let N = make(); const cur = (id) => page.state().list.find((z) => z.id === id).cur;
ok("ส่งรายการรูปในคลัง ตัด path แปลก", page.state().lib.length === 62 && json(page.state().lib[0]).join() === `${PIC},ผงฟลู,0` && page.state().lib[1].join() === "img/icons/new.png,new.png,1", page.state().lib.slice(0, 3));
ok("ยังไม่เลือก = ค่าเดิมไม่มีช่องรูป", !("img" in cur("full")));
page.act(boss, "save", { id: "full", v: { ...cur("full"), img: PIC } }); ok("บันทึกรูป", cur("full").img === PIC);
ok("ส่งให้ทุกคนทันที", sent.filter((s) => s[1] === "sxhud:notes" && s[2].over.full && s[2].over.full.img === PIC).map((s) => s[0]).join() === "1,2");
N = make(); ok("รีเซิร์ฟแล้วยังจำ", cur("full").img === PIC);
page.act(boss, "toggle", { id: "full", on: false }); ok("ปิดเปิดสวิตช์ รูปไม่หาย", cur("full").img === PIC && cur("full").on === false); page.act(boss, "toggle", { id: "full", on: true });
ok("ไม่มีสิทธิ์ = แก้ไม่ได้", !!page.act(bob, "save", { id: "full", v: {} }).error && cur("full").img === PIC);
for (const x of ["../a.png", "img/../../x.png", "img/items/../a.png", "http://a/b.png", "img/items/a.js", "img/x/y/a.png", 5, {}, `img/items/${"a".repeat(300)}.png`, "img/items/a\\b.png"]) ok(`path แปลกไม่รับ ${String(x).slice(0, 24)}`, core.cleanImg(x) === "" && !("img" in core.cleanOver({ img: x }, core.RULES[0])));
sent.length = 0; page.act(boss, "try", { id: "money", v: { ...cur("money"), img: "img/icons/new.png" }, vars: {} }); ok("ลองดูเห็นคนเดียว ไม่บันทึก", sent.length === 1 && sent[0][2].rule.img === "img/icons/new.png" && !cur("money").img);
const { img: _i, ...plain } = cur("full"); page.act(boss, "save", { id: "full", v: plain }); ok("กลับไปใช้ไอคอน = ไม่เก็บค่า", !N.store().over.full, N.store().over);
N.seen(bob, { res: "Portkey_NPC", text: "คนในเกม: ปิดทั้งเซิร์ฟ" });
const good = bag; bag = null; ok("ไม่มีกระเป๋าไม่พัง", page.state().lib === null); bag = { images() { throw new Error("x"); } }; ok("กระเป๋า error ไม่พัง", page.state().lib === null); bag = good;

// ---------------- หน้าจอ ----------------
const POW = "/mnt/project-files/style/source/floo/powder.png", PNG = fs.existsSync(POW) && process.env.SHOT ? fs.readFileSync(POW) : fs.readFileSync(path.join(REPO, "sixski-warp/ui/img/powder.png")), asked = [];
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split("?")[0]); if (u === "/blank") { r.setHeader("content-type", "text/html"); return r.end("<!doctype html><meta charset=utf-8><body></body>"); } if (u.startsWith("/Portkey_Bag/ui/img/")) { asked.push(u); if (/p7\.png/.test(u)) { r.statusCode = 404; return r.end(); } r.setHeader("content-type", "image/png"); return r.end(PNG); } fs.readFile(path.join(REPO, u), (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader("content-type", MT[path.extname(u)] || "application/octet-stream"); r.end(b); }); });
srv.listen(0, async () => {
  const root = `http://localhost:${srv.address().port}`, b = await chromium.launch(), errs = [];
  const tab = async () => { const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); p.on("pageerror", (e) => errs.push(e.message)); await p.addInitScript(() => { window.callEvent = () => {}; }); return p; };
  const hudTest = (async () => {
    const p = await tab(), em = (n, d) => p.evaluate(([a, x]) => window.dispatchEvent(new CustomEvent(a, { detail: JSON.stringify(x) })), [n, d]);
    // fw:// เปิดไม่ได้ในเบราว์เซอร์เทส: ชี้ไปเซิร์ฟเทสแทน
    await p.addInitScript((r) => { const D = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src"); Object.defineProperty(HTMLImageElement.prototype, "src", { get: D.get, set(v) { (window.srcs = window.srcs || []).push(v); D.set.call(this, String(v).replace("fw://resources", r)); } }); }, root);
    const R = (id) => core.RULES.find((x) => x.id === id), last = () => p.evaluate(() => { const e = document.querySelector("#list .n:last-child"), i = e && e.querySelector("img"), g = i && i.getBoundingClientRect(), q = e && (e.querySelector(".i,.pic")).getBoundingClientRect(); return e && { cls: e.className, img: i ? i.src : "", nat: i ? i.naturalWidth : 0, sv: !!e.querySelector("svg.sv"), fit: !i || (g.left >= q.left - 1 && g.right <= q.right + 1 && g.bottom <= q.bottom + 1), w: g ? g.width : 0 }; });
    const go = async (over, rule, vars, x) => { await p.goto(`${root}/sixski-hud/ui/notes.html`); await p.waitForTimeout(150); await em("n:conf", { over, fx: {}, seen: [], size: {} }); await em(...(x || ["n:try", { rule, vars }])); await p.waitForTimeout(500); return last(); };
    let r = await go({}, { ...R("full"), ...core.cleanOver({ img: PIC }, R("full")) }); ok("ป้ายขึ้นรูปที่เลือก (ชื่อไทย เว้นวรรค #)", r.nat > 0 && !r.sv && r.fit && r.w > 10, r); ok("ใช้ที่อยู่รูปแบบเดียวกับกระเป๋า", (await p.evaluate(() => window.srcs[0])).startsWith("fw://resources/Portkey_Bag/ui/img/items/"));
    if (process.env.SHOT) await p.screenshot({ path: path.join(process.env.SHOT, "ic-hud.png") });
    r = await go({}, { ...R("full"), ...core.cleanOver({ img: PIC, col: "gold" }, R("full")) }); ok("ป้ายทองก็ขึ้นรูป", /gift/.test(r.cls) && r.nat > 0 && r.fit, r);
    r = await go({}, { ...R("full"), ...core.cleanOver({ img: "img/items/p7.png" }, R("full")) }); ok("รูปหาย = ขึ้นไอคอนแทน", r.sv && !r.img, r);
    r = await go({}, R("full")); ok("ไม่ได้เลือกรูป = ไอคอนเดิม", r.sv && !r.img, r);
    const it = { item: core.cleanOver({ img: PIC }, R("item")) }, gain = (img) => ["n:note", { res: "Portkey_Bag", ev: "gain", d: { items: [{ label: "ปลา", qty: 2, img }] } }];
    r = await go(it, 0, 0, gain("fw://resources/Portkey_Bag/ui/img/items/p3.png")); ok("ของที่มีรูป ใช้รูปของนั้น", /p3\.png/.test(r.img), r);
    r = await go(it, 0, 0, gain("fw://resources/Portkey_Bag/ui/img/items/p7.png")); ok("รูปของหาย = ใช้รูปที่แอดมินเลือก", r.nat > 0 && !/p7/.test(r.img), r);
    r = await go(it, 0, 0, gain("")); ok("ของไม่มีรูป = ใช้รูปที่แอดมินเลือก", r.nat > 0 && /%23/.test(r.img), r);
    await p.close();
  })();
  const adTest = (async () => {
    const p = await tab(), wait = (t) => p.waitForTimeout(t);
    for (const [w, dark] of [[1180, 0], [1180, 1], [760, 0]]) {
      const n = `${w}${dark ? "d" : ""}`, data = () => p.evaluate((d) => window.pg.data(d), json(page.state())), act = () => p.evaluate(() => window.acts.pop());
      await p.goto(`${root}/blank`); for (const c of ["pridi", "style", "themes", "dark", "announce"]) await p.addStyleTag({ url: `/sixski-admin/ui/${c}.css` }); await p.addStyleTag({ url: "/sixski-hud/ui/admin-notes.css" });
      await p.evaluate(([w, dark]) => { document.documentElement.dataset.look = "1"; if (dark) document.documentElement.dataset.dark = "1"; document.body.innerHTML = `<div id="main" class="main" style="width:${w}px;height:800px;margin:20px;padding:14px;background:${dark ? "#15150c" : "#f6f1e6"};color:${dark ? "#ece2d2" : "#33241d"}"></div>`; document.body.style.cssText = "display:block;visibility:visible;opacity:1;background:#888"; window.acts = []; window.SX = { registerPage: (i, o) => { window.pg = o; }, act: (i, t, d) => window.acts.push([t, d]) }; }, [w, dark]);
      await p.addScriptTag({ url: "/sixski-hud/ui/admin-notes.js" }); await data(); await p.evaluate(() => { document.getElementById("main").innerHTML = window.pg.render(); }); await wait(400);
      const row = (t) => p.locator(".lst .rw").filter({ has: p.locator(".a", { hasText: new RegExp(`^${t}`) }) }).first().click(), on = () => p.evaluate(() => [...document.querySelectorAll(".ig button.on")].map((x) => x.title).join());
      await row("คนในเกม"); ok(`${n} ระบบที่ไม่มีไอคอนตัวเอง กรอบขึ้นที่กระดิ่ง`, (await on()) === "แจ้งเตือน", await on());
      ok(`${n} ทุกแจ้งเตือนมีกรอบ 1 อัน`, await p.evaluate(async () => { for (const r of document.querySelectorAll(".lst .rw .t")) { r.click(); const e = document.querySelector(".ed .ig"); if (e && e.querySelectorAll(".on").length !== 1) return false; } return true; }) || (await on()));
      await row("กระเป๋าเต็ม"); await p.click(".nt-im .btn:has-text('เลือกรูปจากคลัง')"); await wait(500);
      ok(`${n} เปิดคลัง เห็นครบ`, (await p.locator(".nt-pg button").count()) === 62); ok(`${n} ไม่ล้น`, await p.evaluate(() => { const E = document.querySelector(".ed"), m = E.getBoundingClientRect(); return E.scrollWidth <= E.clientWidth + 1 && [...E.querySelectorAll("button,input")].every((e) => e.getBoundingClientRect().right <= m.right + 1); }));
      if (process.env.SHOT) await p.screenshot({ path: path.join(process.env.SHOT, `ic-${n}-open.png`), clip: { x: 20, y: 20, width: w, height: 800 } });
      await p.fill(".nt-lib input", "ผงฟลู"); ok(`${n} ค้นหาชื่อ`, (await p.locator(".nt-pg button").count()) === 1); await p.fill(".nt-lib input", "zz"); ok(`${n} ค้นไม่เจอ`, /ไม่พบรูปนี้/.test(await p.innerText(".nt-pg"))); await p.fill(".nt-lib input", "ผงฟลู");
      await data(); ok(`${n} ข้อมูลใหม่มาตอนพิมพ์ คำค้นไม่หาย`, (await p.inputValue(".nt-lib input")) === "ผงฟลู");
      await p.click(".nt-pg button"); await wait(300); ok(`${n} เลือกแล้วคลังปิด กรอบไอคอนย้ายมาที่รูป`, (await p.locator(".nt-lib").count()) === 0 && (await on()) === "" && await p.evaluate(() => document.querySelector(".nt-th img").naturalWidth > 0 && document.querySelector(".eh .ic img").naturalWidth > 0));
      if (process.env.SHOT) await p.screenshot({ path: path.join(process.env.SHOT, `ic-${n}-pick.png`), clip: { x: 20, y: 20, width: w, height: 800 } });
      await p.click(".ed .ft .btn:has-text('ลองดูในเกม')"); let a = await act(); ok(`${n} ลองดูส่งรูปที่เลือก`, a[0] === "try" && a[1].v.img === PIC, a);
      await p.click(".ed .ft .btn.p"); a = await act(); page.act(boss, a[0], a[1]); await data(); await wait(200); ok(`${n} บันทึกแล้วรายการซ้ายขึ้นรูป`, a[1].v.img === PIC && cur("full").img === PIC && await p.isDisabled(".ed .ft .btn.p") && (await p.locator(".lst .rw.sel .ic img").count()) === 1);
      await p.click(".nt-im .btn:has-text('ใช้ไอคอนเดิม')"); ok(`${n} กลับไปใช้ไอคอน`, (await on()) === "กระเป๋า" && !(await p.isDisabled(".ed .ft .btn.p"))); await p.click(".ed .ft .btn.p"); a = await act(); page.act(boss, a[0], a[1]); await data(); ok(`${n} บันทึกแล้วไม่ค้างรูปเก่า`, !cur("full").img && await p.isDisabled(".ed .ft .btn.p"));
      if (n !== "1180") continue;
      await p.click(".nt-im .btn"); await p.click(".nt-pg button[title='new.png']"); ok("รูปใหม่ เตือนให้ ensure", /ensure Portkey_Bag/.test(await p.innerText(".ed"))); await p.click(".ig button[title='เงิน']"); ok("กดไอคอนทอง = เลิกใช้รูป", (await on()) === "เงิน" && (await p.locator(".nt-th").count()) === 0);
      await p.click(".nt-im .btn"); await p.click(".nt-pg button[title='รูปที่ 7']"); await wait(300); ok("ไฟล์รูปหาย บอกแอดมิน", /ไม่พบไฟล์รูปนี้/.test(await p.innerText(".nt-im"))); await p.click(".ed .ft .btn:has-text('คืนค่าเริ่มต้น')"); ok("คืนค่าเริ่มต้น", (await on()) === "กระเป๋า" && await p.isDisabled(".ed .ft .btn.p"));
      await p.click(".st button >> nth=1"); ok("แบบอื่นไม่มีช่องไอคอน", (await p.locator(".ig,.nt-im").count()) === 0);
      bag = null; await p.click(".st button >> nth=0"); await data(); await p.click(".nt-im .btn"); ok("กระเป๋าปิดอยู่ บอกเหตุผล", /Portkey_Bag ไม่ได้เปิดอยู่/.test(await p.innerText(".nt-lib"))); bag = good; await data();
    }
  })();
  const r = await Promise.allSettled([hudTest, adTest]); for (const x of r) if (x.status === "rejected") ok("เทสล้ม", false, String(x.reason && x.reason.stack).slice(0, 500));
  ok("ไม่มี error ในหน้า", !errs.length, errs);
  await b.close(); srv.close(); log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
});
