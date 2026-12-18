// เทสหน้า HUD (ui/hud.html) ด้วย Chromium: วาดได้ · ค่าในหลอดถูก · กลับฝั่ง · จัดวาง/ลาก · ส่ง layout
// รัน: node sixski-hud/test/ui.test.js [ภาพผลลัพธ์.png]
const path = require("path");
const assert = require("assert");
const { chromium } = require("playwright");

const FILE = "file://" + path.join(__dirname, "..", "ui", "hud.html");
const shot = process.argv[2];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.addInitScript(() => { window.__sent = []; window.callEvent = (n, p) => window.__sent.push([n, p == null ? null : JSON.parse(p)]); });
  await page.goto(FILE);
  const emit = (n, d) => page.evaluate(([n, d]) => window.dispatchEvent(new CustomEvent(n, { detail: JSON.stringify(d) })), [n, d]);
  const sent = () => page.evaluate(() => window.__sent);
  let fail = 0;
  const check = async (name, fn) => { try { await fn(); console.log(`ok   - ${name}`); } catch (e) { fail++; console.log(`FAIL - ${name}\n       ${e.message}`); } };

  await check("page says ready", async () => { assert.ok((await sent()).some((s) => s[0] === "v:ready")); });
  await check("hidden until first state", async () => { assert.ok(await page.$eval("#root", (r) => r.classList.contains("hide"))); });

  await emit("v:conf", { version: "2.0.0", hud: { pos: "bc", scale: 100, showId: true } });
  await emit("v:state", { name: "Harry", id: 7, house: "Gryffindor", hp: { cur: 72, max: 100 }, mp: { cur: 45, max: 100 }, needs: { food: 88, water: 30 }, exp: { lv: 4, cur: 391, max: 1000 }, blocked: false, hidden: false });
  await page.waitForTimeout(600);

  await check("all bars and numbers shown", async () => {
    const nums = await page.$$eval(".num", (n) => n.map((x) => x.textContent));
    assert.deepStrictEqual(nums, ["72 / 100", "45 / 100", "88 / 100", "30 / 100", "Lv 4 · 391 / 1000"]);
  });
  await check("house logo used", async () => { assert.ok((await page.$eval(".el img", (i) => i.getAttribute("src"))).includes("house_gryffindor")); });
  await check("id tag", async () => { assert.strictEqual(await page.$eval("#idtag", (t) => t.textContent), "ID 7 · Harry"); });
  await check("images load", async () => {
    const bad = await page.$$eval("img", (imgs) => imgs.filter((i) => i.getAttribute("src") && !(i.complete && i.naturalWidth > 0)).map((i) => i.src));
    assert.deepStrictEqual(bad, []);
  });
  await check("HP fill width follows value", async () => {
    const w = await page.evaluate(() => { const f = document.querySelectorAll(".el")[1].querySelectorAll(".art > div")[1]; return parseFloat(f.style.width); });
    const kb = 0.24 * 1.35 * 2.3, M = 190 * 0.89, t0 = 64 * kb, t1 = (20 + 80 + M) * kb;
    assert.ok(Math.abs(w - (t0 + (t1 - t0) * 0.72)) < 0.5, `got ${w}`);
  });
  await check("default layout flips HP/FOOD and puts EXP under logo", async () => {
    const r = await page.evaluate(() => [...document.querySelectorAll(".el")].map((e) => e.getBoundingClientRect()).map((b) => ({ x: b.x, y: b.y, w: b.width, h: b.height })));
    const [logo, hp, mp, , , exp] = r;
    assert.ok(hp.x + hp.w <= logo.x + logo.w / 2 && mp.x >= logo.x + logo.w / 3, "HP left, MP right of logo");
    assert.ok(exp.y > logo.y + logo.h * 0.6, "EXP under logo");
    const t = await page.evaluate(() => document.querySelectorAll(".el")[1].querySelector(".art").style.transform);
    assert.strictEqual(t, "scaleX(-1)");
  });
  if (shot) await page.screenshot({ path: shot });

  await check("H hidden hides everything", async () => {
    await emit("v:state", { name: "Harry", hidden: true, hp: { cur: 1, max: 1 } });
    assert.ok(await page.$eval("#root", (r) => r.classList.contains("hide")));
    await emit("v:state", { name: "Harry", id: 7, house: "", hp: { cur: 72, max: 100 }, mp: { cur: 45, max: 100 }, needs: { food: 88, water: 30 }, exp: { lv: 4, cur: 391, max: 1000 }, hidden: false });
  });

  await check("edit mode: drag moves part and sends layout", async () => {
    await emit("v:edit", { on: true });
    const box = await page.evaluate(() => { const b = document.querySelectorAll(".el")[2].getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
    await page.mouse.move(box.x, box.y); await page.mouse.down();
    await page.mouse.move(box.x - 300, box.y - 400, { steps: 5 }); await page.mouse.up();
    const last = (await sent()).filter((s) => s[0] === "v:layout").pop();
    assert.ok(last, "layout sent");
    const p = last[1].layout.pos.mp;
    assert.ok(Math.abs(p.x - (847 - 300) / 1600) < 0.01 && Math.abs(p.y - (823 - 400) / 900) < 0.01, JSON.stringify(p));
    assert.strictEqual(last[1].layout.v, 2);
    assert.ok(await page.$eval("#selbox", (s) => s.style.display === "flex"), "selected box shown");
  });
  await check("edit mode: flip and size", async () => {
    await page.click("#flip");
    let last = (await sent()).filter((s) => s[0] === "v:layout").pop()[1].layout;
    assert.strictEqual(last.flip.mp, true);
    await page.$eval("#sz", (s) => { s.value = 150; s.dispatchEvent(new Event("input")); s.dispatchEvent(new Event("change")); });
    last = (await sent()).filter((s) => s[0] === "v:layout").pop()[1].layout;
    assert.strictEqual(last.sz.mp, 150);
  });
  await check("edit mode: length slider makes bar longer", async () => {
    const w0 = await page.evaluate(() => document.querySelectorAll(".el")[2].getBoundingClientRect().width);
    await page.$eval("#len", (s) => { s.value = 200; s.dispatchEvent(new Event("input")); s.dispatchEvent(new Event("change")); });
    const last = (await sent()).filter((s) => s[0] === "v:layout").pop()[1].layout;
    assert.strictEqual(last.len.mp, 200);
    const w1 = await page.evaluate(() => document.querySelectorAll(".el")[2].getBoundingClientRect().width);
    assert.ok(w1 > w0 * 1.3, `${w0} -> ${w1}`);
  });
  if (shot) await page.screenshot({ path: shot.replace(/\.png$/, "-edit.png") });
  await check("reset and done", async () => {
    await page.click("#reset");
    assert.deepStrictEqual((await sent()).filter((s) => s[0] === "v:layout").pop()[1], { reset: true });
    await page.click("#done");
    assert.ok((await sent()).some((s) => s[0] === "v:editDone"));
  });
  await check("admin position bl moves default cluster", async () => {
    await emit("v:edit", { on: false });
    await emit("v:layout", null);
    await emit("v:conf", { version: "2.0.0", hud: { pos: "bl", scale: 100, showId: true } });
    const x = await page.evaluate(() => document.querySelectorAll(".el")[5].getBoundingClientRect().x);
    assert.ok(x < 40, `exp (leftmost) x ${x}`);
  });
  await check("old layout (no v) is ignored", async () => {
    await emit("v:conf", { version: "2.1.0", hud: { pos: "bc", scale: 100, showId: true } });
    await emit("v:layout", { pos: { mp: { x: 0.01, y: 0.01 } }, sz: { mp: 300 } });
    const x = await page.evaluate(() => document.querySelectorAll(".el")[2].getBoundingClientRect().x);
    assert.ok(Math.abs(x - 847) < 2, `mp x ${x}`);
  });
  await check("no page errors", async () => { assert.deepStrictEqual(errors, []); });

  await browser.close();
  console.log(fail ? `\n${fail} failed` : "\nall passed");
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
