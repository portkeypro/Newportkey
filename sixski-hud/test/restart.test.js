// เทสเรื่องรี / ปิดเซิร์ฟ v3.7.0 (ข้อความ · ริบบิ้น · ธงแดง · หน้าตั้งค่า): node sixski-hud/test/restart.test.js   (SHOT=โฟลเดอร์ = เก็บภาพ)
const { chromium } = require("playwright");
const http = require("http"), fs = require("fs"), os = require("os"), path = require("path");
const REPO = path.join(__dirname, "..", ".."), MT = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
const core = require("../ui/note/core.js"), { createNotes } = require("../server/notes.js");
let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i === undefined ? "" : JSON.stringify(i)); } };

// ---------------- เซิร์ฟ ----------------
const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "hud-")), "notes.json"), boss = { id: 1 }, bob = { id: 2 }, sent = [], chat = []; let page = null;
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } }, writeJson = (f, v) => fs.writeFileSync(f, JSON.stringify(v));
const make = () => createNotes({ core, file, readJson, writeJson, send: (p, n, d) => sent.push([p.id, n, JSON.parse(JSON.stringify(d))]), all: () => [boss, bob], res: "sixski-hud", version: "3.6.0", nameOf: () => "a", say: (p, t) => chat.push([p.id, t]), api: (r, f) => ({ can: (p) => p === boss, refreshPage() {}, unregisterPage() {}, registerPage(o) { page = o; return true; } }) });
let N = make(); N.register(); console.log = ((l) => (...a) => (/^\[sixski-hud\]/.test(a[0]) ? 0 : l(...a)))(console.log);
const V = { "เวลา": "18:00", "นาที": "15" }, last = () => sent[sent.length - 1][2];
ok("ข้อความเริ่มต้น ใส่เวลาให้", N.rsText("auto", V) === "เซิร์ฟจะรีสตาร์ทเวลา 18:00 น. ในอีก 15 นาที เตรียมตัวออกจากเกมได้เลย", N.rsText("auto", V));
ok("ไม่รู้จัก = ว่าง", N.rsText("zz", V) === "");
ok("คนไม่มีสิทธิ์แก้ไม่ได้", !!page.act(bob, "rsSave", { id: "auto", v: { text: "x" } }).error && !Object.keys(N.store().rs).length);
ok("ว่างบันทึกไม่ได้", !!page.act(boss, "rsSave", { id: "auto", v: { text: "  " } }).error); ok("id แปลกไม่พัง", !!page.act(boss, "rsSave", { id: "__proto__", v: { text: "x" } }).error);
// "รี {เวลา} น." โดย {เวลา} หนาแดง
page.act(boss, "rsSave", { id: "auto", v: { text: " รี {เวลา} น.", st: [[1, "", 0, ""], [3, "", 0, ""], [6, "b", 0, "red"], [3, "", 1, ""]] } });
N.restart(bob, "ban", { id: "auto", vars: V }); ok("รูปแบบตัวอักษรเลื่อนตามค่าที่ใส่", JSON.stringify(last().d) === JSON.stringify({ text: "รี 18:00 น.", st: [[3, "", 0, ""], [5, "b", 0, "red"], [3, "", 1, ""]] }), last());
N = make(); N.register(); ok("เปิดใหม่ยังจำ", N.rsText("auto", V) === "รี 18:00 น.");
page.act(boss, "rsSave", { id: "flag", v: { text: "ก".repeat(50) } }); N.restart(bob, "flag", { sec: 300, vars: V }); ok("ธงตัดที่ 20 ตัว", last().d.head.length === 20 && last().d.sub === "รีเวลา 18:00 น." && last().d.sec === 300, last());
N.restart(bob, "flag", { sec: 300, stop: true, vars: V }); ok("ธงตอนปิดเซิร์ฟ", last().d.head === "เซิร์ฟจะปิดใน" && last().d.sub === "ปิดเวลา 18:00 น.");
N.restart(bob, "count", { sec: 10, stop: true }); ok("10 วิสุดท้าย = ธง ไม่มีเวลาก็ไม่ขึ้นบรรทัดล่าง", last().ev === "st:flag" && last().d.last === 1 && last().d.head === "เซิร์ฟจะปิดใน" && last().d.sub === "", last());
for (const r of core.RS) page.act(boss, "rsSave", { id: r.id, v: { text: r.text } }); ok("บันทึกค่าเดิม = ไม่เก็บในไฟล์", !Object.keys(N.store().rs).length);
sent.length = 0; for (const r of core.RS) { const e = page.act(boss, "rsTry", { id: r.id, v: { text: "ลอง" } }); ok(`ลองดู ${r.id}`, !(e && e.error)); }
ok("ลองดูเห็นคนเดียว", sent.length === core.RS.filter((r) => r.as !== "chat").length && sent.every((s) => s[0] === 1 && s[2].d.try === 1) && chat.length === 4 && chat.every((c) => c[0] === 1), [sent.length, chat]);
ok("ปิดริบบิ้นกับธงได้ ไม่มีป้ายนับ 10 วิแล้ว", page.act(boss, "toggle", { fx: true, id: "rsban", on: false }) === "ปิดแล้ว" && page.act(boss, "toggle", { fx: true, id: "rsflag", on: false }) === "ปิดแล้ว" && !core.FX.some((f) => f.id === "rscount") && !core.RS.some((r) => r.as === "cnt"));
page.act(boss, "toggle", { fx: true, id: "rsban", on: true }); page.act(boss, "toggle", { fx: true, id: "rsflag", on: true });
fs.writeFileSync(file, JSON.stringify({ rs: { auto: 5, flag: { text: 9 }, chat: { text: "โอเค", st: "x" }, zz: { text: "a" } } })); N = make(); N.register(); ok("ไฟล์เสียไม่พัง", JSON.stringify(N.store().rs) === JSON.stringify({ chat: { text: "โอเค", st: null } }), N.store().rs);

// ---------------- หน้าจอ ----------------
const srv = http.createServer((q, r) => { const f = path.join(REPO, decodeURIComponent(q.url.split("?")[0])); if (q.url === "/blank") { r.setHeader("content-type", "text/html"); return r.end("<!doctype html><meta charset=utf-8><body></body>"); } fs.readFile(f, (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader("content-type", MT[path.extname(f)] || "application/octet-stream"); r.end(b); }); });
srv.listen(0, async () => {
  const root = `http://localhost:${srv.address().port}`, b = await chromium.launch(), errs = [];
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } }), wait = (t) => p.waitForTimeout(t), shot = (n) => (process.env.SHOT ? p.screenshot({ path: path.join(process.env.SHOT, `rs-${n}.png`) }) : 0);
  p.on("pageerror", (e) => errs.push(e.message)); p.on("response", (x) => x.status() > 399 && !/favicon/.test(x.url()) && errs.push(x.url()));
  await p.addInitScript(() => { window.callEvent = () => {}; });
  const em = (n, d) => p.evaluate(([a, x]) => window.dispatchEvent(new CustomEvent(a, { detail: JSON.stringify(x) })), [n, d]);
  const st = (k, d) => { N.restart(boss, k, d); return em("n:note", last()); };
  const fresh = async () => { await p.goto(`${root}/sixski-hud/ui/notes.html`); await p.addStyleTag({ content: "html{background:#5b6b52!important}" }); await wait(300); };
  const see = (id) => p.evaluate((i) => { const e = document.getElementById(i), r = e.getBoundingClientRect(); return !e.hidden && e.style.display !== "none" && r.width > 0 && getComputedStyle(e).visibility !== "hidden" ? { t: e.innerText.replace(/\s+/g, " ").trim(), l: r.left, r: r.right, top: r.top } : null; }, id);
  await fresh(); const Q = { sec: 899, vars: V };
  await st("ban", { id: "auto", vars: V }); await st("flag", Q); await wait(800); ok("ริบบิ้นขึ้นก่อน ธงยังไม่ขึ้น", /18:00 น\. ในอีก 15 นาที/.test((await see("ban")).t) && !(await see("rsf"))); await shot("ban");
  await wait(6800); let f = await see("rsf"); ok("ริบบิ้นหาย ธงขึ้นแทน เวลาเดิน", !(await see("ban")) && /เซิร์ฟจะรีใน 14:5[0-3] รีเวลา 18:00 น\./.test(f.t), f); await shot("flag");
  await st("flag", { sec: 891, vars: V }); await wait(250); ok("เซิร์ฟส่งซ้ำ เวลาไม่กระโดด", /14:5/.test((await see("rsf")).t));
  ok("ไล่สีของธงแดงแยกจากธงคิว", await p.evaluate(() => { const ids = [...document.querySelectorAll("svg [id]")].map((e) => e.id), v = document.querySelector("#rsf svg"); return ids.every((i) => document.querySelectorAll(`[id="${i}"]`).length === 1) && !/url\((&quot;|")?#q/.test(v.outerHTML) && !v.querySelector('[style*="--ha"]'); }));
  for (const [n, e, id] of [["คิวหมวก", { res: "Portkey_Dormitory", ev: "h:queue", d: { pos: 3, size: 8 } }, "que"], ["ดันเจียน", { res: "sixski-dungeon", ev: "hud:status", d: { name: "ถ้ำ", total: 5, alive: 3 } }, "dgn"]]) {
    if (id === "dgn") await em("n:stop", { res: "Portkey_Dormitory" }); await em("n:note", e); await wait(700); const a = await see(id), c = await see("rsf"); ok(`ธง${n}ขึ้นพร้อมกัน ไม่ทับกัน`, a && c && c.r <= a.l, [a, c]); await shot(id);
  }
  await st("flag", { sec: 0 });
  const rot = async (ms) => p.evaluate(async (ms) => { let m = 0; const e = document.getElementById("rsf"), t = Date.now(); while (Date.now() - t < ms) { const x = new DOMMatrix(getComputedStyle(e).transform); m = Math.max(m, Math.abs(Math.atan2(x.b, x.a) * 57.3)); await new Promise((ok) => requestAnimationFrame(ok)); } return m; }, ms);
  await st("flag", { sec: 13, vars: V }); await wait(300); ok("ยังไม่ถึง 10 วิ ธงไม่สั่น", (await rot(700)) < 0.1); await st("count", { sec: 10, vars: V }); await wait(100); let k = await rot(900); ok("10 วิสุดท้าย ธงสั่น", k > 2 && k < 6 && /0:(10|09) รีเวลา 18:00/.test((await see("rsf")).t), [k, await see("rsf")]);
  await em("n:busy", { on: true }); await em("n:state", { hidden: true, down: 30 }); await wait(200); ok("เปิดเมนู กด H หรือหมดสติก็ยังเห็นธงสั่น", !!(await see("rsf"))); await em("n:busy", { on: false }); await em("n:state", { hidden: false, down: 0 });
  await st("count", { sec: 3, vars: V }); await wait(50); k = await rot(900); ok("3 วิสุดท้ายสั่นแรงขึ้น", k > 6, k); await wait(2600); await st("flag", { sec: 0 }); await wait(300); ok("ครบเวลา ธงค้าง 0:00 จนเซิร์ฟดับ", /0:00/.test(((await see("rsf")) || {}).t || "")); await st("count", { sec: 0 }); await wait(200); ok("ยกเลิก = เก็บธง", !(await see("rsf")));
  await fresh(); await st("flag", Q); await wait(300); await st("ban", { id: "nore" }); await st("flag", { sec: 0 }); await wait(700); ok("ยกเลิก: ธงหาย ขึ้นริบบิ้นบอก", !(await see("rsf")) && /ยกเลิกการรีสตาร์ทแล้ว/.test((await see("ban")).t));
  await fresh(); await em("n:note", { res: "sixski-admin", ev: "announce", d: { text: "งานเลี้ยง" } }); await st("ban", { id: "soon", vars: V }); await st("ban", { id: "nore" }); await wait(300); ok("ประกาศแอดมินที่ขึ้นอยู่ไม่โดนตัด", /งานเลี้ยง/.test((await see("ban")).t)); await wait(6200); ok("ยกเลิกแล้วไม่ขึ้นอันเก่าตามมา", /ยกเลิก/.test((await see("ban")).t)); await wait(6200); ok("จบแล้วเก็บ", !(await see("ban")));
  await fresh(); await em("n:conf", { fx: { rsban: false, rsflag: false } }); await st("ban", { id: "auto", vars: V }); await st("flag", Q); await wait(400); ok("ปิดไว้ = ไม่ขึ้น", !(await see("ban")) && !(await see("rsf"))); await st("count", { sec: 10 }); await wait(200); ok("ปิดธงไว้ 10 วิสุดท้ายก็ขึ้น", !!(await see("rsf")));
  await fresh(); await st("flag", { sec: 2, vars: V }); await wait(2500); ok("ครบเวลาแล้วไม่รีจริง = ธงหาย", !(await see("rsf"))); await st("flag", Q); await em("n:busy", { on: true }); await wait(300); ok("เปิดหน้าต่างอื่น = ซ่อนธง", !(await see("rsf"))); await em("n:busy", { on: false }); await em("n:stop", { res: "Portkey_Status" }); await wait(300); ok("Portkey_Status หยุด = เก็บธง", !(await see("rsf")));
  await em("n:note", { res: "Portkey_Status", ev: "st:count", d: { sec: 5 } }); await wait(150); ok("Portkey_Status รุ่นเก่ายังใช้ได้", /เซิร์ฟจะรีใน 0:05/.test((await see("rsf")).t));
  await fresh(); await em("n:dark", { on: true }); page.act(boss, "rsTry", { id: "flag", v: { text: "ปิดปรับปรุงเซิร์ฟ" } }); await em("n:busy", { on: true }); await em("n:note", last()); await wait(400); f = await p.evaluate(() => { const e = document.querySelector("#rsf b"); return [e.scrollWidth, e.clientWidth, getComputedStyle(e).visibility]; }); ok("ลองดูตอนเปิดเมนูก็เห็น คำยาวย่อให้พอดี", f[0] <= f[1] && f[2] === "visible", f); await shot("dark");

  // หน้าแอดมิน
  const REPO = path.join(__dirname, "..", ".."), OTHER = fs.readdirSync(REPO).filter((d) => d !== "sixski-hud" && d !== "sixski-admin" && fs.existsSync(path.join(REPO, d, "ui"))).flatMap((d) => fs.readdirSync(path.join(REPO, d, "ui")).filter((f) => /^(admin.*|sixski-.*|morph-page)\.css$/.test(f)).map((f) => fs.readFileSync(path.join(REPO, d, "ui", f), "utf8"))).join("\n");
  for (const [w, dark] of [[1100, 0], [1100, 1], [760, 0]]) {
    await p.goto(`${root}/blank`); for (const c of ["pridi", "style", "themes", "dark", "announce"]) await p.addStyleTag({ url: `/sixski-admin/ui/${c}.css` }); await p.addStyleTag({ url: "/sixski-hud/ui/admin-notes.css" });
    await p.evaluate(([w, dark]) => { document.documentElement.dataset.look = "1"; if (dark) document.documentElement.dataset.dark = "1"; document.body.innerHTML = `<div id="main" class="main" style="width:${w}px;height:640px;margin:20px;padding:14px;background:${dark ? "#15150c" : "#f6f1e6"};color:${dark ? "#ece2d2" : "#33241d"}"></div>`; document.body.style.cssText = "display:block;visibility:visible;opacity:1;background:#888"; window.acts = []; window.SX = { act: (i, t, d) => window.acts.push([t, d]), registerPage: (i, o) => { window.pg = o; } }; }, [w, dark]);
    await p.addScriptTag({ url: "/sixski-hud/ui/admin-notes.js" });
    const data = (x) => p.evaluate((d) => window.pg.data(d), x), S = page.state();
    await data(S); await p.evaluate(() => { document.getElementById("main").innerHTML = window.pg.render(); }); await wait(300); await p.click(".ntabs button:has-text('รีเซิร์ฟ')"); await wait(700);
    const n = `${w}${dark ? "d" : ""}`; await shot(`admin-${n}`);
    ok(`${n} มีครบทุกข้อความและสวิตช์ 2 อัน`, (await p.locator(".rw.click").count()) === core.RS.length && (await p.locator(".lst .sw").count()) === 2);
    ok(`${n} ตัวอย่างริบบิ้นใส่เวลาให้`, /06:00/.test(await p.innerText(".nt #ban")), await p.innerText(".nt #ban"));
    ok(`${n} ไม่ล้น`, await p.evaluate(() => { const m = document.getElementById("main").getBoundingClientRect(), v = document.querySelector(".rse .pv").getBoundingClientRect(), r = document.querySelector(".rse .rb").getBoundingClientRect(); return r.left >= v.left - 1 && r.right <= v.right + 1 && [...document.querySelectorAll(".ed .btn,.rse .gr button")].every((e) => e.getBoundingClientRect().right <= m.right); }));
    // หน้าของ resource อื่นอยู่ในเมนูเดียวกัน CSS ของเขาต้องไม่ทำให้หน้านี้เพี้ยน
    const top = () => p.evaluate(() => { const l = document.querySelector(".nt .lst"), g = l.parentNode.getBoundingClientRect(), r = l.getBoundingClientRect(); return [r.top - g.top, r.height - g.height, l.querySelector(".rw").getBoundingClientRect().top - g.top + l.scrollTop].map(Math.round); });
    const css = await p.evaluateHandle((c) => { const e = document.createElement("style"); e.textContent = c; document.head.append(e); return e; }, OTHER);
    for (const t of ["แบบเฉพาะเรื่อง", "รีเซิร์ฟ"]) { await p.click(`.ntabs button:has-text('${t}')`); await wait(150); const x = await top(); ok(`${n} แท็บ${t} แถวแรกอยู่บนสุด แม้มี CSS หน้าอื่น`, x.every((v) => Math.abs(v) <= 1), x); }
    await css.evaluate((e) => e.remove());
    if (n !== "1100") continue;
    ok("ยังไม่แก้ = บันทึกไม่ได้", await p.isDisabled(".ft .btn.p")); await p.click(".rse .gr button:has-text('ตัวหนา')"); await p.click(".ft .btn.p"); let a = await p.evaluate(() => window.acts.pop());
    ok("กดตัวหนาแล้วบันทึก", a[0] === "rsSave" && a[1].id === "auto" && a[1].v.st[0][1] === "b", a); page.act(boss, a[0], a[1]); await data(page.state()); ok("บันทึกแล้วขึ้นว่าแก้แล้ว", (await p.locator(".rw .v:has-text('แก้แล้ว')").count()) === 2 && await p.isDisabled(".ft .btn.p"));
    await p.click("#tx"); await p.keyboard.press("End"); await p.keyboard.type(" จ้า"); await data(page.state()); ok("กำลังพิมพ์อยู่ ข้อมูลใหม่มาไม่ทับ", / จ้า$/.test(await p.innerText("#tx")));
    await p.click("#tx"); await p.keyboard.press("Control+A"); await p.keyboard.type("ดับไฟ {เวลา} น."); await p.keyboard.press("Enter"); await p.keyboard.type("อีก {นาที} นาที"); ok("Enter ในข้อความรีเซิร์ฟ ตัวอย่างเป็น 2 บรรทัด", (await p.innerText(".nt #ban .rt")).trim() === "ดับไฟ 06:00 น.\nอีก 15 นาที", await p.innerText(".nt #ban .rt"));
    await p.click(".ft .btn.p"); a = await p.evaluate(() => window.acts.pop()); page.act(boss, a[0], a[1]); ok("บันทึกแล้วบรรทัดใหม่ยังอยู่ แชทเป็นบรรทัดเดียว", N.store().rs.auto.text === "ดับไฟ {เวลา} น.\nอีก {นาที} นาที" && N.rsText("auto", V).startsWith("ดับไฟ ") && !N.rsText("auto", V).includes("\n"), N.store().rs.auto);
    await data(page.state()); await p.click("#tx"); await p.keyboard.press("Control+End"); for (const t of ["สาม", "สี่"]) { await p.keyboard.press("Enter"); await p.keyboard.type(t); } ok("เกิน 3 บรรทัดมีปุ่มดูแผ่นถัดไป", /2 แผ่น/.test(await p.innerText(".rse .pg2"))); await p.click(".rse .pg2 button >> nth=1"); ok("แผ่น 2", (await p.innerText(".nt #ban .rt")).trim() === "สี่"); await shot("admin-pages");
    await p.click(".ft .btn:has-text('คืนค่าเริ่มต้น')"); await p.click(".ft .btn.p"); a = await p.evaluate(() => window.acts.pop()); page.act(boss, a[0], a[1]); ok("คืนค่าเริ่มต้น", !N.store().rs.auto, a);
    await p.click(".rw:has-text('ธงแดง: รีเซิร์ฟ')"); await p.fill(".rse input", "รีแล้วจ้า"); await p.click(".ft .btn:has-text('ลองดูในเกม')"); a = await p.evaluate(() => window.acts.pop()); ok("ลองดูใช้ข้อความที่ยังไม่บันทึก", a[0] === "rsTry" && a[1].v.text === "รีแล้วจ้า", a);
    await p.click(".lst .sw >> nth=0"); a = await p.evaluate(() => window.acts.pop()); ok("สวิตช์ริบบิ้น", a[0] === "toggle" && a[1].id === "rsban" && a[1].on === false, a);
    await p.click(".ntabs button:has-text('ทั้งหมด')"); await p.click(".ntabs button:has-text('แบบเฉพาะเรื่อง')"); ok("แท็บอื่นยังใช้ได้", (await p.locator(".lst .rw").count()) === core.FX.length);
  }
  ok("ไม่มี error ในหน้า", !errs.length, errs);
  await b.close(); srv.close(); console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
});
