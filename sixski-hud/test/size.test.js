// เทสปรับขนาดแจ้งเตือน v3.8.0 (เซิร์ฟ · บนจอ · แท็บ "ขนาด"): node sixski-hud/test/size.test.js   (SHOT=โฟลเดอร์ = เก็บภาพ)
const { chromium } = require("playwright");
const http = require("http"), fs = require("fs"), os = require("os"), path = require("path");
const REPO = path.join(__dirname, "..", ".."), MT = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
const core = require("../ui/note/core.js"), { createNotes } = require("../server/notes.js");
let pass = 0, fail = 0; const log = console.log, ok = (n, c, i) => { if (c) { pass++; log("ok  ", n); } else { fail++; log("FAIL", n, i === undefined ? "" : JSON.stringify(i)); } };
console.log = (...a) => (/^\[sixski-hud\]/.test(a[0]) ? 0 : log(...a));

// ---------------- เซิร์ฟ ----------------
const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "size-")), "notes.json"), boss = { id: 1 }, bob = { id: 2 }, sent = []; let page = null;
const make = () => { const n = createNotes({ core, file, readJson: (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } }, writeJson: (f, v) => fs.writeFileSync(f, JSON.stringify(v)), send: (p, e, d) => sent.push([p.id, e, JSON.parse(JSON.stringify(d))]), all: () => [boss, bob], res: "sixski-hud", version: "x", nameOf: () => "a", say() {}, api: () => ({ can: (p) => p === boss, refreshPage() {}, unregisterPage() {}, registerPage(o) { page = o; return true; } }) }); n.register(); return n; };
let N = make(); const cur = (id) => page.state().sizes.find((z) => z.id === id).cur;
ok("ค่าเริ่มต้น", JSON.stringify(page.state().sizes.map((z) => z.cur)) === "[70,70,70,100,100,100,100]");
ok("ไม่มีสิทธิ์ = แก้ไม่ได้", !!page.act(bob, "sizeSave", { v: { ban: 100 } }).error && cur("ban") === 70);
page.act(boss, "sizeSave", { v: { ban: 83, flag: 999, zz: 60, tape: "x", side: null, clue: NaN } });
ok("ปัดทีละ 5 ไม่เกินช่วง ค่าแปลกข้าม", cur("ban") === 85 && cur("flag") === 130 && JSON.stringify(N.store().size) === '{"ban":85,"flag":130}', N.store().size);
ok("ส่งให้ทุกคนทันที", sent.filter((s) => s[1] === "sxhud:notes" && s[2].size.ban === 85).map((s) => s[0]).join() === "1,2");
ok("ค่าแปลกล้วน = แจ้ง", !!page.act(boss, "sizeSave", { v: { __proto__: 5, constructor: 60 } }).error && !!page.act(boss, "sizeSave", {}).error);
N = make(); ok("รีเซิร์ฟแล้วยังจำ", cur("ban") === 85); page.act(boss, "sizeSave", { v: { ban: 70, flag: 100 } }); ok("กลับค่าเริ่มต้น = ไม่เก็บ", !Object.keys(N.store().size).length);
sent.length = 0; page.act(boss, "sizeTry", { id: "ban", pct: 60 }); ok("ลองดูเห็นคนเดียว ไม่บันทึก", sent.length === 1 && sent[0][0] === 1 && sent[0][2].size.pct === 60 && cur("ban") === 70); ok("ลองดู id แปลก", !!page.act(boss, "sizeTry", { id: "constructor", pct: 60 }).error);
fs.writeFileSync(file, JSON.stringify({ size: { ban: "a", low: 55, x: 1 } })); N = make(); ok("ไฟล์เสียไม่พัง", JSON.stringify(N.store().size) === '{"low":55}'); fs.writeFileSync(file, "{}"); N = make();

// ---------------- หน้าจอ ----------------
const srv = http.createServer((q, r) => { const f = path.join(REPO, decodeURIComponent(q.url.split("?")[0])); if (q.url === "/blank") { r.setHeader("content-type", "text/html"); return r.end("<!doctype html><meta charset=utf-8><body></body>"); } fs.readFile(f, (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader("content-type", MT[path.extname(f)] || "application/octet-stream"); r.end(b); }); });
srv.listen(0, async () => {
  const root = `http://localhost:${srv.address().port}`, b = await chromium.launch(), errs = [];
  async function tab() { const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); p.on("pageerror", (e) => errs.push(e.message)); p.on("response", (x) => x.status() > 399 && !/favicon/.test(x.url()) && errs.push(x.url())); await p.addInitScript(() => { window.callEvent = () => {}; }); return p; }
  async function hud() {
    const p = await tab(), em = (n, d) => p.evaluate(([a, x]) => window.dispatchEvent(new CustomEvent(a, { detail: JSON.stringify(x) })), [n, d]), wait = (t) => p.waitForTimeout(t);
    const box = (s) => p.evaluate((q) => { const e = document.querySelector(q); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return r.width ? { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height, v: getComputedStyle(e).visibility } : null; }, s);
    const fresh = async () => { await p.goto(`${root}/sixski-hud/ui/notes.html`); await p.addStyleTag({ content: "html{background:#5b6b52!important}*{animation:none!important}" }); await wait(250); };
    await fresh(); return { p, em, wait, box, fresh, all: (v) => em("n:conf", { size: Object.fromEntries(core.SIZES.map((z) => [z.id, v])) }) };
  }
  const NOTE = { ban: { res: "sixski-admin", ev: "announce", d: { text: "โรงเรียนจะทำการซ่อมไฟฟ้าฉุกเฉินในอีก 10 นาที โปรดเก็บสัมภาระให้เรียบร้อย" } }, list: { res: "Portkey_Bag", ev: "gain", d: { items: ["ก", "ข", "ค", "ง", "จ"].map((x) => ({ label: `ของ${x}`, qty: 2 })) } }, low: { res: "Portkey_Farm", ev: "pickWarn", d: { msg: "เลือกเมล็ดที่จะปลูกก่อน" } }, flag: { res: "Portkey_Status", ev: "st:flag", d: { sec: 800, head: "เซิร์ฟจะรีใน", sub: "รีเวลา 06:00 น." } }, tape: { res: "Portkey_Fishing", ev: "fish:caught", d: { first: true, label: "ปลา", tier: "rare" } }, side: { res: "Portkey_BroomRace", ev: "br:result", d: { finished: true, track: "ทะเลสาบ", rings: 3, time: "1:20", lines: [["ก", 1], ["ข", 2]], payLabel: "3", top: Array.from({ length: 10 }, (_, i) => ({ n: i + 1, name: "Draco", time: "1:20" })) } } };
  const EL = { ban: "#ban .rb", list: "#list .n:last-child", low: "#low .p", flag: "#rsf", tape: "#fir", side: "#rac" };

  const sizeTest = (async () => {
    const h = await hud(), at = {};
    for (const v of [50, 100, 130]) { at[v] = {}; for (const id of Object.keys(NOTE)) { await h.fresh(); await h.all(v); await h.em("n:note", NOTE[id]); await h.wait(id === "list" ? 1100 : 250); at[v][id] = await h.box(EL[id]); if (id === "list") at[v].n = await h.p.evaluate(() => [...document.querySelectorAll("#list .n:not(.out)")].map((e) => e.getBoundingClientRect()).map((r) => [r.top, r.bottom, r.right])); } }
    for (const id of Object.keys(NOTE)) { const r = [50, 130].map((v) => at[v][id].w / at[100][id].w); ok(`${id} กว้างตาม % ที่ตั้ง`, Math.abs(r[0] - 0.5) < 0.02 && (Math.abs(r[1] - 1.3) < 0.03 || (id === "side" && r[1] > 1.1 && at[130].side.b > 870)), r); }   // แผงขวายาวเกินจอ = ย่อให้พอดีจอ
    ok("ธงห่างขอบขวาและใต้นาฬิกาเท่าเดิมทุกขนาด", [50, 100, 130].every((v) => Math.abs(1600 - at[v].flag.r - 20) < 1 && Math.abs(at[v].flag.t - 80) < 1), at);
    ok("แผงขวาไม่ล้นจอ", [50, 100, 130].every((v) => at[v].side.b <= 890 && at[v].side.r <= 1600), [50, 100, 130].map((v) => at[v].side));
    ok("ริบบิ้นไม่ล้นจอ", at[130].ban.l > 0 && at[130].ban.r < 1600, at[130].ban);
    ok("ป้ายซ้ายไม่ขึ้นไปทับแชทและไม่ทับหลอดเลือด", [50, 100, 130].every((v) => at[v].n.length && at[v].n.every((r) => r[0] >= 275 && r[1] <= 775)), [50, 100, 130].map((v) => at[v].n));
    await h.p.close();
  })();
  const layTest = (async () => {
    const h = await hud(), { em, box, wait } = h;
    await em("n:note", NOTE.ban); await wait(300); let x = await box("#ban .rb"); ok("ยังไม่ตั้ง = ริบบิ้น 70% ไม่ทับกล่องแชท", x.l > 400 && x.b < 105, x);
    for (const v of [50, 100, 130]) {
      await h.fresh(); await h.all(v); await em("n:note", NOTE.flag); await em("n:note", { res: "Portkey_Dormitory", ev: "h:queue", d: { pos: 2, size: 5 } }); await wait(300); let a = await box("#que"), c = await box("#rsf"); ok(`${v}% ธงคู่ไม่ทับกัน`, a && c && c.r <= a.l + 1, [a, c]);
      await em("n:note", { res: "Portkey_Dormitory", ev: "h:queue", d: { off: true } }); await em("n:note", { res: "sixski-dungeon", ev: "hud:status", d: { name: "ถ้ำ", total: 5, alive: 3 } }); await wait(300); a = await box("#dgn"); c = await box("#rsf"); ok(`${v}% ธงคู่กับดันเจียนไม่ทับกัน`, a && c && c.r <= a.l + 1, [a, c]);
      await em("n:note", { res: "Portkey_Treasure", ev: "tr:state", d: { carry: { label: "เล็ก" } } }); await em("n:note", { res: "Portkey_Treasure", ev: "tr:poison", d: { sec: 60 } }); await wait(200); a = await box("#car"); c = await box("#poi"); ok(`${v}% หิ้วสมบัติกับติดพิษไม่ทับกัน`, a.b <= c.t && Math.abs(a.t - 22) < 1, [a, c]);
      await em("n:note", { res: "sixski-admin", ev: "announce", d: { text: "หนึ่ง\nสอง\nสาม" } }); await wait(300); const n = await box("#ban .rb"); a = await box("#car"); c = await box("#poi"); ok(`${v}% ขึ้นใต้ริบบิ้น ไม่ทับกัน`, n.b <= a.t && a.b <= c.t, [n, a, c]);
      await em("n:note", NOTE.tape); await wait(150); c = await box("#fir"); ok(`${v}% แถบกลางจอไม่ทับริบบิ้น`, n.b <= c.t, [n, c]); await h.p.screenshot({ path: path.join(process.env.SHOT || os.tmpdir(), `sz-lay-${v}.png`) });
    }
    await h.fresh(); await em("n:note", NOTE.low); await wait(150); const w = (await box("#low .p")).w; await em("n:conf", { size: { low: 100 } }); await wait(100); ok("บันทึกแล้วป้ายที่ขึ้นอยู่เปลี่ยนทันที", Math.abs((await box("#low .p")).w / w - 100 / 70) < 0.03);
    // ลองดูในเกม
    await h.fresh(); await em("n:busy", { on: true });
    for (const z of core.SIZES) { await em("n:try", { size: { id: z.id, pct: 120 } }); await wait(700); const s = { ...EL, clue: "#clu" }[z.id], r = await box(s); ok(`ลองดู ${z.id} ขึ้นแม้เมนูเปิดอยู่`, r && r.v === "visible", r); }
    await wait(6500); ok("ลองดูจบแล้วกลับขนาดเดิม", (await box("#clu")) === null && await h.p.evaluate(() => Math.abs(getComputedStyle(document.getElementById("ban")).zoom - 0.875) < 0.01 && !document.getElementById("stage").classList.contains("szt")));
    await h.p.close();
  })();

  // ---------------- หน้าแอดมิน ----------------
  const adTest = (async () => {
    const p = await tab(), wait = (t) => p.waitForTimeout(t);
    for (const [w, dark] of [[1100, 0], [1100, 1], [760, 0]]) {
      await p.goto(`${root}/blank`); for (const c of ["pridi", "style", "themes", "dark", "announce"]) await p.addStyleTag({ url: `/sixski-admin/ui/${c}.css` }); await p.addStyleTag({ url: "/sixski-hud/ui/admin-notes.css" });
      await p.evaluate(([w, dark]) => { document.documentElement.dataset.look = "1"; if (dark) document.documentElement.dataset.dark = "1"; document.body.innerHTML = `<div id="main" class="main" style="width:${w}px;height:640px;margin:20px;padding:14px;background:${dark ? "#15150c" : "#f6f1e6"};color:${dark ? "#ece2d2" : "#33241d"}"></div>`; document.body.style.cssText = "display:block;visibility:visible;opacity:1;background:#888"; window.acts = []; window.SX = { registerPage: (i, o) => { window.pg = o; }, act: (i, t, d) => window.acts.push([t, d]) }; }, [w, dark]);
      await p.addScriptTag({ url: "/sixski-hud/ui/admin-notes.js" });
      const data = () => p.evaluate((d) => window.pg.data(d), JSON.parse(JSON.stringify(page.state()))), n = `${w}${dark ? "d" : ""}`, act = () => p.evaluate(() => window.acts.pop());
      await data(); await p.evaluate(() => { document.getElementById("main").innerHTML = window.pg.render(); }); await wait(200); await p.click(".ntabs button:has-text('ขนาด')"); await wait(900);
      const fr = p.frames().find((f) => /notes\.html/.test(f.url())), look = (s) => p.evaluate((q) => { const f = document.querySelector(".nt-szp iframe"), e = f.contentDocument.querySelector(q), P = f.parentNode.getBoundingClientRect(), F = f.getBoundingClientRect(), k = F.width / 1600; if (!e) return null; const r = e.getBoundingClientRect(); return { w: r.width, in: F.left + r.left * k >= P.left - 1 && F.left + r.right * k <= P.right + 1 && F.top + r.top * k >= P.top - 1, see: r.width > 0 && F.top + r.top * k < P.bottom }; }, s);
      ok(`${n} มี 7 กลุ่ม`, (await p.locator(".lst .rw").count()) === 7 && !!fr); ok(`${n} ไม่ล้น`, await p.evaluate(() => { const m = document.getElementById("main").getBoundingClientRect(), l = document.querySelector(".lst"); return l.scrollWidth <= l.clientWidth + 1 && [...document.querySelectorAll(".nt button,.nt-szp,.nt-szr")].every((e) => e.getBoundingClientRect().right <= m.right); }));
      for (const [id, s] of Object.entries({ ban: "#ban .rb", list: "#list .n:last-child", low: "#low .p", flag: "#rsf", tape: "#fir", side: "#rac", clue: "#clu" })) { await p.click(`.lst .rw:has-text('${core.SIZES.find((z) => z.id === id).name}') .t`); await wait(500); const r = await look(s); ok(`${n} ตัวอย่าง ${id} อยู่ในกรอบ`, r && r.see && r.in, r); if (process.env.SHOT) await p.screenshot({ path: path.join(process.env.SHOT, `sz-${n}-${id}.png`) }); }
      // กรอบตัวอย่างต้องโปร่งใสทั้งสองโหมด (color-scheme ไม่ตรงกัน = เบราว์เซอร์ทาพื้นขาว)
      const bx = await p.locator(".nt-szp").boundingBox(), px = await p.screenshot({ clip: { x: bx.x + 20, y: bx.y + bx.height - 30, width: 4, height: 4 } }), rgb = await p.evaluate(async (d) => { const i = new Image(); i.src = d; await i.decode(); const c = document.createElement("canvas"); c.width = c.height = 4; const x = c.getContext("2d"); x.drawImage(i, 0, 0); return [...x.getImageData(1, 1, 1, 1).data].slice(0, 3); }, `data:image/png;base64,${px.toString("base64")}`);
      ok(`${n} พื้นตัวอย่างไม่ขาว`, rgb.every((v) => v < 140), rgb);
      if (n !== "1100") continue;
      await p.click(".lst .rw:has-text('ริบบิ้นประกาศ') .t"); await wait(400); const w0 = (await look("#ban .rb")).w; ok("ยังไม่ปรับ = บันทึกไม่ได้", await p.isDisabled(".nt-sz .btn.p"));
      for (let i = 0; i < 2; i++) await p.click("[aria-label='เพิ่มขนาดริบบิ้นประกาศ']"); await wait(200); ok("กด + แล้วตัวอย่างใหญ่ขึ้นทันที", /80%/.test(await p.innerText(".lst .rw >> nth=0")) && Math.abs((await look("#ban .rb")).w / w0 - 80 / 70) < 0.02);
      await p.click("[aria-label='ลดขนาดธงใต้นาฬิกา']"); await p.locator(".nt-szr input").fill("60"); ok("เลื่อนแถบได้", /60%/.test(await p.innerText(".lst .rw >> nth=3")));
      await p.click(".nt-sz .btn:has-text('ลองดูในเกม')"); let a = await act(); ok("ลองดูส่งค่าที่ยังไม่บันทึก", a[0] === "sizeTry" && a[1].id === "flag" && a[1].pct === 60, a);
      await data(); ok("ข้อมูลใหม่มา ค่าที่ปรับค้างไม่หาย", /60%/.test(await p.innerText(".lst .rw >> nth=3")));
      await p.click(".nt-sz .btn.p"); a = await act(); ok("บันทึกทุกอันที่ปรับพร้อมกัน", a[0] === "sizeSave" && JSON.stringify(a[1]) === '{"v":{"ban":80,"flag":60}}', a); page.act(boss, a[0], a[1]); await data(); ok("บันทึกแล้วปุ่มปิด", await p.isDisabled(".nt-sz .btn.p"));
      await p.click(".nt-sz .btn:has-text('คืนค่าเริ่มต้น')"); await p.click(".nt-sz .btn.p"); a = await act(); page.act(boss, a[0], a[1]); ok("คืนค่าเริ่มต้น", a[1].v.flag === 100 && N.store().size.flag === undefined && N.store().size.ban === 80, a); page.act(boss, "sizeSave", { v: { ban: 70 } }); await data();
      const lo = p.locator("[aria-label='ลดขนาดคำใบ้สมบัติ']"); for (let i = 0; i < 10; i++) await lo.click(); ok("ลดได้ถึง 50%", await lo.isDisabled() && /50%/.test(await p.innerText(".lst .rw >> nth=6")));
      await p.click(".ntabs button:has-text('รีเซิร์ฟ')"); await wait(600); ok("แท็บรีเซิร์ฟยังใช้ได้", (await p.locator("#tx").count()) === 1); await p.click(".ntabs button:has-text('ขนาด')"); await wait(700); const r = await look("#clu"); ok("กลับมาแท็บขนาด ตัวอย่างยังขึ้น", r && r.see, r);
      await p.click(".ntabs button:has-text('ทั้งหมด')"); await p.click(".lst .rw >> nth=1"); ok("แท็บทั้งหมดยังใช้ได้", (await p.locator(".ed .st").count()) === 1);
    }
  })();
  const r = await Promise.allSettled([sizeTest, layTest, adTest]); for (const x of r) if (x.status === "rejected") ok("เทสล้ม", false, String(x.reason && x.reason.stack).slice(0, 500));
  ok("ไม่มี error ในหน้า", !errs.length, errs);
  await b.close(); srv.close(); log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
});
