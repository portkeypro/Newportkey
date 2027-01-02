// v1.24.0 สมุดคาถา: ปุ่มดูแบบปี 1 / ปี 2-7 ของแอดมิน (ข้อมูลจากเซิร์ฟจำลอง) · รัน: NODE_PATH=$(npm root -g) node Portkey_Skills/test/book-ui.test.js
const { chromium } = require("playwright"), path = require("path"), fs = require("fs"), os = require("os"), { execFileSync } = require("child_process");
(async () => {
  let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i === undefined ? "" : JSON.stringify(i)); } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "skb-")); execFileSync(process.execPath, [path.join(__dirname, "server.test.js"), path.join(dir, "s.json"), path.join(dir, "b.json")]);
  const D = JSON.parse(fs.readFileSync(path.join(dir, "b.json"), "utf8")), ui = path.join(__dirname, "..", "ui");
  for (const s of D.spells) s.img = `file://${ui}/img/spell_${s.key}.png`; for (const t of D.talents) t.img = `file://${ui}/img/talent_${t.key}.png`;
  D.canScroll = D.head = true;
  const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1600, height: 900 } }), errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => window.sent.push([n, JSON.parse(p)]); });
  await page.goto("file://" + path.join(ui, "spellbook.html"));
  const fire = (n, d) => page.evaluate(([a, x]) => window.dispatchEvent(new CustomEvent(a, { detail: x })), [n, d]), text = () => page.$eval("#book", (e) => e.innerText), count = (s) => page.$$eval(s, (l) => l.length), places = () => page.evaluate(() => window.sent.filter((x) => x[0] === "bk:place").length);
  await fire("bk:state", D); await fire("bk:slots", { cur: 0, sets: [["lumos", null, null, null], [null, null, null, null], [null, null, null, null], [null, null, null, null]] });
  await page.click("[data-open]"); await page.waitForTimeout(1900);
  const all = await count("[data-spell]"); ok("3 ปุ่ม · เริ่มที่แอดมิน ได้ทุกคาถา", (await count("[data-look]")) === 3 && (await page.$eval("[data-look].on", (e) => e.textContent)) === "แอดมิน" && (await count("[data-spell].no")) === 0 && all === D.spells.length);
  const shot = (n) => page.screenshot({ path: `/tmp/skb-${n}.png` }); await shot("admin");
  await page.click('[data-look="y1"]'); await shot("y1"); let t = await text();
  const y1 = D.spells.filter((s) => s.y1 || (s.game && D.look.start.includes(s.key))).length;
  ok("ปี 1: เห็นเฉพาะคาถาปี 1 · คาถาเริ่มต้นใช้ได้ ที่เหลือรอคัมภีร์ · ชุดเดียว", (await count("[data-spell]")) === y1 && (await count("[data-spell]:not(.no)")) === 1 && /ดูแบบปี 1/.test(t) && /เปิดได้ตั้งแต่ปี 2/.test(t), [y1, t]);
  await page.click('[data-spell="lumos"]'); await page.click('[data-slot="1"][data-set="0"]'); await page.click('[data-slot="0"][data-set="0"]', { button: "right" });
  ok("ดูอย่างเดียว: วางหรือเอาคาถาออกไม่ได้ ไม่มีปุ่มแอดมิน", (await places()) === 0 && (await count('[data-a="give"],[data-a="img"]')) === 0);
  await page.click('[data-tab="talent"]'); await page.waitForTimeout(1000); await shot("y1t"); ok("Talent ปี 1", (await count("[data-talent]")) === D.talents.filter((x) => x.y1).length && /เรียนได้ตอนเลเวล/.test(await text()));
  await fire("bk:state", D); ok("เซิร์ฟส่งข้อมูลใหม่ ยังอยู่โหมดเดิม", /ดูแบบปี 1/.test(await text()));
  await page.click('[data-look="y2"]'); ok("ปี 2-7: เห็นครบ", (await count("[data-talent]")) === D.talents.length); await page.click('[data-tab="spell"]'); await page.waitForTimeout(1000); await shot("y2"); ok("ปี 2-7: คาถาครบ", (await count("[data-spell]")) === D.spells.length && /ปี 2 ถึงปี 7/.test(await text()));
  await page.click('[data-look=""]'); await page.click('[data-spell="lumos"]'); await page.click('[data-slot="1"][data-set="0"]'); ok("กลับเป็นแอดมิน วางคาถาได้ตามเดิม", (await places()) === 1 && (await count("[data-spell].no")) === 0);
  await fire("bk:state", { ...D, staff: false, look: null }); ok("นักเรียนไม่เห็นปุ่ม", (await count("[data-look]")) === 0);
  ok("ไม่มี error", !errs.length, errs); await b.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
