// เทส v1.18.0 หน้า "ประกาศ" + หน้า "แจ้งเตือน" (sixski-hud) ในเมนู ADMIN จริง
// node sixski-admin/test/announce.test.js   (SHOT=โฟลเดอร์ = เก็บภาพ)
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), os = require("os");
const REPO = path.join(__dirname, "..", ".."), HUD = path.join(REPO, "sixski-hud");
const core = require(path.join(HUD, "ui", "note", "core.js"));
const { createNotes } = require(path.join(HUD, "server", "notes.js"));
const MT = { ".css": "text/css", ".html": "text/html", ".js": "application/javascript", ".png": "image/png", ".webp": "image/webp" };
(async () => {
  let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i === undefined ? "" : JSON.stringify(i)); } };
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "nt-")), "notes.json"), sent = [], admin = { id: 7 };
  const host = { can: () => true, registerPage: () => true, refreshPage() {}, unregisterPage() {} };
  const notes = createNotes({ core, file, res: "sixski-hud", version: "3.2.0", nameOf: () => "Boss", all: () => [admin], api: () => host, send: (p, e, d) => sent.push([e, d]),
    readJson: (f, x) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return x; } }, writeJson: (f, v) => fs.writeFileSync(f, JSON.stringify(v)) });
  notes.seen(admin, { res: "Portkey_Shop", text: "ร้านนี้ปิดปรับปรุงถึงเที่ยงคืน", ok: "bad" });

  const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message)); page.on("response", (r) => r.status() >= 400 && !/favicon/.test(r.url()) && errs.push(r.url()));
  await page.route("http://sx.test/**", (route) => {
    const u = new URL(route.request().url()), m = /^\/sixski-hud\/(.*)$/.exec(u.pathname), f = m ? path.join(HUD, m[1]) : path.join(REPO, "sixski-admin", u.pathname);
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ body: fs.readFileSync(f), contentType: MT[path.extname(f)] || "application/octet-stream" });
  });
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => { window.sent.push([n, p ? JSON.parse(p) : null]); }; });
  await page.goto("http://sx.test/ui/index.html");
  const fire = (n, d) => page.evaluate(([a, x]) => window.dispatchEvent(new CustomEvent(a, { detail: x })), [n, d]);
  const shot = async (n) => { if (process.env.SHOT) await page.screenshot({ path: path.join(process.env.SHOT, `${n}.png`) }); };
  const acts = (a) => page.evaluate((x) => window.sent.filter((s) => s[0] === "sixski:action" && s[1].action === x).map((s) => s[1]), a);
  const exts = [{ id: "notes", script: "/sixski-hud/ui/admin-notes.js", style: "/sixski-hud/ui/admin-notes.css" }];
  const menu = { items: [{ id: "announce", kind: "page", page: "announce", name: "ประกาศ", ranks: [] }, { id: "notes", kind: "page", page: "notes", name: "แจ้งเตือน", ranks: [] }] };
  await fire("ui:boot", { head: true, perms: {}, me: { name: "Boss", id: "1" }, state: {}, players: [], exts, menu });
  await page.waitForTimeout(400);

  // ---------- ประกาศ ----------
  await page.evaluate(() => go("announce")); await page.waitForSelector("#tx", { timeout: 5000 });
  await page.click("#tx"); await page.keyboard.type("คืนนี้มีงานเต้นรำ");
  ok("พิมพ์แล้วตัวอย่างริบบิ้นขึ้น", (await page.textContent("#ban .rt")).trim() === "คืนนี้มีงานเต้นรำ");
  ok("หัวข้ออยู่เหนือขอบริบบิ้น", await page.evaluate(() => document.querySelector("#ban .cap").getBoundingClientRect().bottom <= document.querySelector("#ban .rt").getBoundingClientRect().top + 1));
  await page.evaluate(() => { const n = document.querySelector("#tx").firstChild.firstChild || document.querySelector("#tx").firstChild, r = document.createRange(); r.setStart(n, 0); r.setEnd(n, 6); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
  await page.waitForTimeout(80);
  await page.click('.ann button:has-text("ตัวหนา")'); await page.click('.ann button[aria-label="แดง"]'); await page.waitForTimeout(80); await shot("ann");
  await page.click('.ann button:has-text("ลองดูในเกม")');
  let a = (await acts("annTry"))[0];
  ok("ลองดูในเกมส่งรูปแบบเฉพาะคำที่คลุม", a && a.text === "คืนนี้มีงานเต้นรำ" && JSON.stringify(a.st) === JSON.stringify([[6, "b", 0, "red"], [11, "", 0, ""]]), a);
  ok("รูปแบบผ่านตัวตรวจของเซิร์ฟ", JSON.stringify(core.cleanRuns(a.st, a.text.length)) === JSON.stringify(a.st));
  // v1.38.0 ขนาดเฉพาะคำที่คลุม ริบบิ้นสูงเท่าเดิม
  const hBan = () => page.evaluate(() => document.querySelector("#ban .rb").offsetHeight), h0 = await hBan();
  await page.click('.ann button:text-is("ใหญ่มาก")'); await page.waitForTimeout(80); await page.click('.ann button:has-text("ลองดูในเกม")'); a = (await acts("annTry")).pop();
  ok("ขนาดเปลี่ยนเฉพาะคำที่คลุม", JSON.stringify(a.st) === JSON.stringify([[6, "b", 0, "red", 2], [11, "", 0, ""]]) && JSON.stringify(core.cleanRuns(a.st, a.text.length)) === JSON.stringify(a.st), a);
  ok("ริบบิ้นสูงเท่าเดิม บรรทัดเดียว ไม่ล้น", await page.evaluate(() => { const r = document.querySelector("#ban .rt"), s = r.querySelector("span"); return r.className === "rt" && s.offsetHeight <= 43 && parseFloat(getComputedStyle(s.children[0]).fontSize) > 1.4 * parseFloat(getComputedStyle(s.children[1]).fontSize); }) && (await hBan()) === h0, [h0, await hBan(), await page.evaluate(() => [document.querySelector("#ban .rt").className, document.querySelector("#ban .rt span").offsetHeight])]);
  await shot("big"); await page.click('.ann button:text-is("ปกติ")'); ok("ขนาดผิดรูปถูกตัดทิ้ง", core.cleanRuns([[3, "", 0, "", 9]], 3) === null);
  await fire("ui:state", {}); await page.waitForTimeout(80);
  ok("เมนูวาดใหม่แล้วข้อความที่พิมพ์ค้างไม่หาย", (await page.textContent("#tx")) === "คืนนี้มีงานเต้นรำ");
  await page.click('.ann button:has-text("ส่งประกาศ")');
  ok("ส่งประกาศแล้วช่องว่าง", (await acts("announce")).length === 1 && (await page.textContent("#tx")) === "" && await page.isDisabled('.ann button:has-text("ส่งประกาศ")'));

  // ---------- กด Enter ----------
  const span = () => page.evaluate(() => { const s = document.querySelector("#ban .rt span"); return [s.innerText, Math.round(s.getClientRects().length && s.offsetHeight / parseFloat(getComputedStyle(s).lineHeight)), document.querySelector("#ban .rt").className]; });
  await page.click("#tx"); await page.keyboard.type("บรรทัดหนึ่ง"); await page.keyboard.press("Enter"); await page.keyboard.type("บรรทัดสอง");
  let x = await span(); ok("กด Enter แล้วริบบิ้นเป็น 2 บรรทัด", x[0] === "บรรทัดหนึ่ง\nบรรทัดสอง" && x[1] === 2, x);
  await page.keyboard.press("Enter"); await page.keyboard.press("Enter"); await page.keyboard.press("Backspace"); await page.keyboard.type("สาม"); x = await span(); ok("Enter ซ้ำแล้วลบได้ 3 บรรทัดพอดีแผ่นเดียว", x[0].split("\n").length === 3 && x[1] === 3 && !(await page.textContent(".pg2")), x); await shot("ann3");
  await page.click('.ann button:has-text("ลองดูในเกม")'); a = (await acts("annTry")).pop(); ok("ส่งไปพร้อมบรรทัดใหม่", a.text === "บรรทัดหนึ่ง\nบรรทัดสอง\nสาม", a);
  await page.keyboard.press("Enter"); await page.click("#tx"); await page.keyboard.press("Control+End"); await page.keyboard.press("Enter"); await page.keyboard.type("สี่"); x = await span(); ok("บรรทัดที่ 4 ไปแผ่นถัดไป", x[0].trim() === "บรรทัดหนึ่ง\nบรรทัดสอง\nสาม" && /2 แผ่น/.test(await page.textContent(".pg2")), x);
  await page.click('.pg2 button[aria-label="แผ่นถัดไป"]'); x = await span(); ok("แผ่นที่ 2 มีบรรทัดที่เหลือ", x[0] === "สี่", x);
  await page.click("#tx"); for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowUp"); await page.keyboard.press("End"); await page.keyboard.press("Enter"); await page.keyboard.type("แทรก"); ok("Enter กลางข้อความ เคอร์เซอร์อยู่ถูกที่", (await page.evaluate(() => [...document.querySelectorAll("#tx > i")].map((e) => e.textContent).join(""))).startsWith("บรรทัดหนึ่ง\nแทรก\nบรรทัดสอง"));
  await page.keyboard.press("Control+A"); await page.evaluate(() => { const d = new DataTransfer(); d.setData("text/plain", "ก\r\nข"); document.querySelector("#tx").dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true })); }); x = await span(); ok("วางข้อความหลายบรรทัด", x[0] === "ก\nข", x);

  // ---------- แจ้งเตือน ----------
  const push = async () => { await fire("ui:data", { kind: "ext", data: { id: "notes", data: JSON.parse(JSON.stringify(notes.state())) } }); await page.waitForTimeout(150); };
  await page.evaluate(() => go("notes")); await page.waitForTimeout(300); await push(); await page.waitForTimeout(200);
  ok("แสดงแจ้งเตือนครบทุกอัน", (await page.$$(".nt .rw")).length === core.RULES.length + 1, (await page.$$(".nt .rw")).length);
  ok("มีป้ายมาใหม่", (await page.textContent(".nt .ntabs")).includes("มาใหม่ (1)")); await shot("set");
  await fire("ui:dark", { on: true }); await page.waitForTimeout(80); await shot("setd");
  await page.click('.nt .ntabs button:has-text("มาใหม่")'); ok("มาใหม่มีข้อความที่ระบบเพิ่งส่ง", (await page.textContent(".nt .ed")).includes("ร้านนี้ปิดปรับปรุง"));
  await page.click('.nt .st button:has-text("กระดาษล่างจอ")'); await page.click('.nt .ft button:has-text("บันทึก")');
  const extActs = await page.evaluate(() => window.sent.filter((s) => s[0] === "sixski:action" && JSON.stringify(s[1]).includes('"save"')).map((s) => s[1]));
  const sv = extActs[0] && (extActs[0].data || extActs[0]); ok("กดบันทึกแล้วส่งค่าไปเซิร์ฟ", sv && sv.v && sv.v.st === 1, extActs);
  const res = notes.act(admin, "save", sv); ok("เซิร์ฟบันทึกได้", typeof res === "string", res); await push();
  ok("ตั้งแล้วไม่อยู่ในมาใหม่", !(await page.textContent(".nt .ntabs")).includes("(1)"));
  const c = core.classify(core.merged(JSON.parse(fs.readFileSync(file, "utf8"))), { res: "Portkey_Shop", text: "ร้านนี้ปิดปรับปรุงถึงเที่ยงคืน", ok: "bad" });
  ok("ข้อความเดิมใช้แบบที่ตั้งไว้", c.known && c.rule.st === 1, c.rule);
  await page.click('.nt .ntabs button:has-text("แบบเฉพาะเรื่อง")'); ok("แบบเฉพาะเรื่องครบ", (await page.$$(".nt .rw")).length === core.FX.length);
  ok("ไม่มี error ในหน้า", !errs.length, errs);
  await b.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL", e); process.exit(1); });
