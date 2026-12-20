// เทสหน้า HUD (ui/hud.html) ด้วย Chromium: วาดได้ · ระดับของเหลวถูก · ป้าย ID · จัดวาง/ลาก/ย่อทั้งชุด · ส่ง layout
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

  const rects = () => page.evaluate(() => [...document.querySelectorAll(".el")].map((e) => e.getBoundingClientRect()).map((b) => ({ x: b.x, y: b.y, w: b.width, h: b.height })));
  const lastLayout = async () => (await sent()).filter((s) => s[0] === "v:layout").pop()[1];

  await check("all vials and numbers shown (value only)", async () => {
    const nums = await page.$$eval(".num", (n) => n.map((x) => x.textContent));
    assert.deepStrictEqual(nums, ["72", "45", "30", "88"]);
    const info = await page.$$eval(".info", (n) => n.map((x) => x.textContent));
    assert.deepStrictEqual(info, ["ID 7 · Harry", "Lv 4 · 39.1%"]);
  });
  await check("house logo used", async () => { assert.ok((await page.$eval(".el img", (i) => i.getAttribute("src"))).includes("house_gryffindor")); });
  await check("images load (vials + empty vials)", async () => {
    const imgs = await page.$$eval("img", (i) => i.map((x) => ({ src: x.getAttribute("src"), ok: x.complete && x.naturalWidth > 0 })));
    assert.deepStrictEqual(imgs.filter((i) => !i.ok && i.src), []); // v2.5.0 รูปช่องลัดว่างไม่มี src
    for (const id of ["hp", "mp", "water", "food"]) { assert.ok(imgs.some((i) => i.src === `img/vial_${id}.png`)); assert.ok(imgs.some((i) => i.src === `img/vial_${id}_empty.png`)); }
  });
  await check("HP liquid level follows value", async () => {
    const top = await page.evaluate(() => parseFloat(document.querySelectorAll(".el")[1].children[1].style.top));
    const k = 0.26 * 1.25 * 0.8, cut = (353 - 235 * 0.72) * k;
    assert.ok(Math.abs(top - (cut - 3)) < 0.5, `got ${top}`);
    await emit("v:state", { name: "Harry", id: 7, house: "Gryffindor", hp: { cur: 10, max: 100 }, mp: { cur: 45, max: 100 }, needs: { food: 88, water: 30 }, exp: { lv: 4, cur: 391, max: 1000 } });
    const top2 = await page.evaluate(() => parseFloat(document.querySelectorAll(".el")[1].children[1].style.top));
    assert.ok(top2 > top + 10, `lower liquid moves down: ${top} -> ${top2}`);
    await emit("v:state", { name: "Harry", id: 7, house: "Gryffindor", hp: { cur: 72, max: 100 }, mp: { cur: 45, max: 100 }, needs: { food: 88, water: 30 }, exp: { lv: 4, cur: 391, max: 1000 } });
  });
  await check("liquid surface is animated (wave + light)", async () => {
    const a = await page.evaluate(() => { const v = document.querySelectorAll(".el")[1]; return [getComputedStyle(v.children[1]).animationName, getComputedStyle(v.children[1].children[1].children[0]).animationName]; });
    assert.deepStrictEqual(a, ["vsurf", "vcaus"]);
  });
  await check("default layout: food | hp | logo | mp | water, EXP under", async () => {
    const [logo, hp, mp, water, food, exp] = await rects();
    assert.ok(food.x < hp.x && hp.x < logo.x && logo.x < mp.x && mp.x < water.x, "left-to-right order");
    assert.ok(Math.abs(hp.y + hp.h - (mp.y + mp.h)) < 1 && Math.abs(water.y + water.h - (hp.y + hp.h)) < 2, "bottoms aligned");
    assert.ok(water.h < hp.h * 0.8 && food.h < hp.h * 0.8, "water/food smaller");
    assert.ok(exp.y >= hp.y + hp.h - 1, "EXP under vials");
    assert.ok(Math.abs(hp.x - 69) < 1 && Math.abs(mp.x - 264) < 1, `hp ${hp.x} mp ${mp.x}`);
  });
  await check("EXP is thin, Lv sits in the middle of EXP, ID is at the top-left of the screen", async () => {
    const [, hp, , , , exp] = await rects();
    assert.ok(exp.h <= 5, `EXP height ${exp.h}`);
    const row = await page.$$eval(".info", (n) => n.map((x) => { const b = x.getBoundingClientRect(); return { x: b.x, r: b.right, y: b.y, bottom: b.bottom }; }));
    const lvCx = (row[1].x + row[1].r) / 2, lvCy = (row[1].y + row[1].bottom) / 2;
    assert.ok(Math.abs(lvCx - (exp.x + exp.w / 2)) < 2 && Math.abs(lvCy - (exp.y + exp.h / 2)) < 2, `Lv centered on EXP: ${JSON.stringify(row[1])} exp ${JSON.stringify(exp)}`);
    assert.ok(Math.abs(row[0].x - 16) < 1 && Math.abs(row[0].y - 10.8) < 1, `ID top-left: ${JSON.stringify(row[0])}`);
    assert.ok(exp.y + exp.h <= 900, "on screen");
    assert.strictEqual(await page.$("#idtag"), null, "no tag above HP");
  });
  await check("showId off hides only the ID text", async () => {
    await emit("v:conf", { version: "2.2.1", hud: { pos: "bc", scale: 100, showId: false } });
    assert.deepStrictEqual(await page.$$eval(".info", (n) => n.map((x) => x.textContent)), ["", "Lv 4 · 39.1%"]);
    await emit("v:conf", { version: "2.2.1", hud: { pos: "bc", scale: 100, showId: true } });
  });
  await check("max level shows MAX", async () => {
    await emit("v:state", { name: "Harry", id: 7, house: "Gryffindor", hp: { cur: 72, max: 100 }, mp: { cur: 45, max: 100 }, needs: { food: 88, water: 30 }, exp: { lv: 50, cur: 9000, max: 9000, top: true } });
    assert.strictEqual((await page.$$eval(".info", (n) => n.map((x) => x.textContent)))[1], "Lv 50 · MAX");
    await emit("v:state", { name: "Harry", id: 7, house: "Gryffindor", hp: { cur: 72, max: 100 }, mp: { cur: 45, max: 100 }, needs: { food: 88, water: 30 }, exp: { lv: 4, cur: 391, max: 1000 } });
  });
  await check("hunger banner and collapse countdown (v2.3.0)", async () => {
    const base = { name: "Harry", id: 7, house: "Gryffindor", hp: { cur: 72, max: 100 }, mp: { cur: 45, max: 100 }, needs: { food: 0, water: 30 }, exp: { lv: 4, cur: 391, max: 1000 } };
    const txt = () => page.$eval("#sxstatus", (e) => (getComputedStyle(e).display === "none" ? "" : e.textContent));
    assert.strictEqual(await txt(), "", "hidden when fine");
    await emit("v:state", { ...base, starve: "food" });
    assert.ok((await txt()).includes("หิว"), await txt());
    await emit("v:state", { ...base, hidden: true, down: 125 });
    assert.ok((await txt()).includes("ฟื้นในอีก 2:05"), await txt());
    if (shot) await page.screenshot({ path: shot.replace(/\.png$/, "-down.png") });
    await emit("v:state", { ...base, needs: { food: 88, water: 30 } });
    assert.strictEqual(await txt(), "");
  });
  await check("default position (no admin setting) is bottom-left", async () => {
    await emit("v:conf", { version: "2.2.5", hud: { scale: 100, showId: true, pos: "bl" } });
    const [logo, hp, , , food, exp] = await rects();
    assert.ok(food.x < 1600 * 0.02 && exp.y + exp.h > 900 * 0.97, `food x ${food.x} exp bottom ${exp.y + exp.h}`);
    const id = await page.$eval(".info", (x) => { const b = x.getBoundingClientRect(); return { x: b.x, y: b.y }; });
    assert.ok(Math.abs(id.x - 16) < 1 && Math.abs(id.y - 10.8) < 1, `ID stays top-left whatever the HUD position: ${JSON.stringify(id)}`);
    await emit("v:conf", { version: "2.0.0", hud: { pos: "bc", scale: 100, showId: true } });
  });
  if (shot) await page.screenshot({ path: shot });

  await check("H hidden hides everything", async () => {
    await emit("v:state", { name: "Harry", hidden: true, hp: { cur: 1, max: 1 } });
    assert.ok(await page.$eval("#root", (r) => r.classList.contains("hide")));
    await emit("v:state", { name: "Harry", id: 7, house: "", hp: { cur: 72, max: 100 }, mp: { cur: 45, max: 100 }, needs: { food: 88, water: 30 }, exp: { lv: 4, cur: 391, max: 1000 }, hidden: false });
  });

  await check("edit mode: drag moves vial and sends layout v3", async () => {
    await emit("v:edit", { on: true });
    const r = (await rects())[2];
    const box = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
    await page.mouse.move(box.x, box.y); await page.mouse.down();
    await page.mouse.move(box.x - 100, box.y - 300, { steps: 5 }); await page.mouse.up();
    const l = (await lastLayout()).layout;
    const p = l.pos.mp;
    assert.ok(Math.abs(p.x - 164 / 1600) < 0.005 && Math.abs(p.y - 447 / 900) < 0.005, JSON.stringify(p));
    assert.strictEqual(l.v, 3);
    assert.strictEqual(l.flip, undefined);
    assert.ok(await page.$eval("#selbox", (s) => s.style.display === "flex"), "selected box shown");
    assert.ok(await page.$eval("#lenRow", (s) => s.style.display === "none"), "no length slider for vials");
    assert.strictEqual(await page.$("#flip"), null, "no flip button");
  });
  await check("edit mode: size slider", async () => {
    const w0 = (await rects())[2].w;
    await page.$eval("#sz", (s) => { s.value = 150; s.dispatchEvent(new Event("input")); s.dispatchEvent(new Event("change")); });
    assert.strictEqual((await lastLayout()).layout.sz.mp, 150);
    const w1 = (await rects())[2].w;
    assert.ok(Math.abs(w1 / w0 - 150 / 80) < 0.02, `${w0} -> ${w1}`);
  });
  await check("edit mode: EXP length slider", async () => {
    const r = (await rects())[5];
    await page.mouse.move(r.x + 6, r.y + r.h / 2); await page.mouse.down(); await page.mouse.up(); // กลางหลอดมีป้าย Lv ทับอยู่ กดที่ปลายหลอดแทน
    assert.ok(await page.$eval("#lenRow", (s) => s.style.display === ""), "length slider for EXP");
    await page.$eval("#len", (s) => { s.value = 162; s.dispatchEvent(new Event("input")); s.dispatchEvent(new Event("change")); });
    assert.strictEqual((await lastLayout()).layout.len.exp, 162);
    const w1 = (await rects())[5].w;
    assert.ok(Math.abs(w1 / r.w - 2) < 0.02, `${r.w} -> ${w1}`);
  });
  await check("edit mode: ID and Lv tags drag and resize on their own", async () => {
    const tags = () => page.$$eval(".info", (n) => n.map((x) => { const b = x.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; }));
    const [, lv] = await tags(), exp0 = (await rects())[5];
    await page.mouse.move(lv.x + lv.w / 2, lv.y + lv.h / 2); await page.mouse.down();
    await page.mouse.move(lv.x + lv.w / 2 + 40, lv.y + lv.h / 2 - 60, { steps: 4 }); await page.mouse.up();
    const l = (await lastLayout()).layout;
    assert.ok(l.pos.lvtag && l.pos.idtag, "both tags saved");
    const [, lv2] = await tags();
    assert.ok(Math.abs(lv2.x - lv.x - 40) < 1.5 && Math.abs(lv2.y - lv.y + 60) < 1.5, JSON.stringify([lv, lv2]));
    assert.deepStrictEqual((await rects())[5], exp0, "EXP did not move");
    assert.strictEqual(await page.$eval("#selName", (e) => e.textContent), "ชิ้นที่เลือก: ตัวเลข Lv / EXP");
    assert.ok(await page.$eval("#lenRow", (s) => s.style.display === "none"), "no length slider for tags");
    await page.$eval("#sz", (s) => { s.value = 200; s.dispatchEvent(new Event("input")); s.dispatchEvent(new Event("change")); });
    assert.strictEqual((await lastLayout()).layout.sz.lvtag, 200);
    const [, lv3] = await tags();
    assert.ok(lv3.h > lv2.h * 1.6, `${lv2.h} -> ${lv3.h}`);
  });
  if (shot) await page.screenshot({ path: shot.replace(/\.png$/, "-edit.png") });
  await check("reset and done", async () => {
    await page.click("#reset");
    assert.deepStrictEqual(await lastLayout(), { reset: true });
    await page.click("#done");
    assert.ok((await sent()).some((s) => s[0] === "v:editDone"));
    await emit("v:edit", { on: false });
    await emit("v:layout", null);
  });
  await check("player scale shrinks the whole set toward the anchor (no gaps)", async () => {
    const [logo0, hp0, , , , exp0] = await rects();
    await emit("v:layout", { v: 3, pos: {}, sz: {}, len: {}, scale: 13 });
    const [logo1, hp1, , , , exp1] = await rects();
    assert.ok(Math.abs(logo1.w / logo0.w - 0.5) < 0.01, "half size");
    assert.ok(Math.abs((logo1.x - hp1.x) / (logo0.x - hp0.x) - 0.5) < 0.02, "gap halves too");
    assert.ok(Math.abs((logo1.x + logo1.w / 2) - (303.5 + (logo0.x + logo0.w / 2 - 303.5) * 0.5)) < 1, "moves toward cluster center");
    assert.ok(exp1.y > exp0.y, "stays at the bottom");
    await emit("v:layout", null);
  });
  await check("admin scale also shrinks toward the anchor", async () => {
    const [logo0, hp0] = await rects();
    await emit("v:conf", { version: "2.2.0", hud: { pos: "bc", scale: 50, showId: true } });
    const [logo1, hp1] = await rects();
    assert.ok(Math.abs(logo1.w / logo0.w - 0.5) < 0.01);
    assert.ok(Math.abs((logo1.x - hp1.x) / (logo0.x - hp0.x) - 0.5) < 0.02);
  });
  await check("drag still follows the mouse when scaled", async () => {
    await emit("v:edit", { on: true });
    const r = (await rects())[1];
    await page.mouse.move(r.x + r.w / 2, r.y + r.h / 2); await page.mouse.down();
    await page.mouse.move(r.x + r.w / 2 + 200, r.y + r.h / 2 - 100, { steps: 4 }); await page.mouse.up();
    const r2 = (await rects())[1];
    assert.ok(Math.abs(r2.x - r.x - 200) < 1.5 && Math.abs(r2.y - r.y + 100) < 1.5, `${r.x},${r.y} -> ${r2.x},${r2.y}`);
    await page.click("#reset"); await emit("v:edit", { on: false }); await emit("v:layout", null);
  });
  await check("ID tag drags 1:1 with the mouse even when the HUD is scaled", async () => {
    await emit("v:edit", { on: true });
    const b = await page.$eval(".info", (x) => { const r = x.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
    await page.mouse.move(b.x + b.w / 2, b.y + b.h / 2); await page.mouse.down();
    await page.mouse.move(b.x + b.w / 2 + 120, b.y + b.h / 2 + 50, { steps: 4 }); await page.mouse.up();
    const b2 = await page.$eval(".info", (x) => { const r = x.getBoundingClientRect(); return { x: r.x, y: r.y }; });
    assert.ok(Math.abs(b2.x - b.x - 120) < 1.5 && Math.abs(b2.y - b.y - 50) < 1.5, `${JSON.stringify(b)} -> ${JSON.stringify(b2)}`);
    assert.ok(Math.abs((await lastLayout()).layout.pos.idtag.x - (b2.x / 1600)) < 0.002, "saved as screen position");
    await page.click("#reset"); await emit("v:edit", { on: false }); await emit("v:layout", null);
  });
  await check("admin position bl moves default cluster", async () => {
    await emit("v:conf", { version: "2.2.0", hud: { pos: "bl", scale: 100, showId: true } });
    const x = Math.min(...(await rects()).filter((r) => r.w > 0).map((r) => r.x));
    assert.ok(x < 40 && x > 0, `leftmost x ${x}`);
  });
  await check("old layout (v2 horizontal bars) is ignored", async () => {
    await emit("v:conf", { version: "2.2.0", hud: { pos: "bc", scale: 100, showId: true } });
    await emit("v:layout", { v: 2, pos: { mp: { x: 0.01, y: 0.01 } }, sz: { mp: 300 } });
    const x = (await rects())[2].x;
    assert.ok(Math.abs(x - 264) < 1, `mp x ${x}`);
  });
  await check("missing values show '-' and empty vial", async () => {
    await emit("v:state", { name: "Harry", id: 7, house: "", hp: null, mp: { cur: 45, max: 100 }, needs: null, exp: null });
    const nums = await page.$$eval(".num", (n) => n.map((x) => x.textContent));
    assert.deepStrictEqual(nums.slice(0, 4), ["-", "45", "-", "-"]);
    assert.ok(await page.evaluate(() => getComputedStyle(document.querySelectorAll(".el")[1]).display !== "none"), "HP vial stays on screen");
  });
  await check("v2.4.0 Thai names on the vial plates, size follows labelPct", async () => {
    await emit("v:conf", { version: "2.4.0", hud: { pos: "bc", scale: 100, showId: true } });
    const names = await page.$$eval(".vlb", (n) => n.map((x) => x.textContent));
    assert.deepStrictEqual(names, ["เลือด", "มานา", "น้ำ", "อาหาร"]);
    const fs = () => page.$$eval(".vlb", (n) => n.map((x) => parseFloat(x.style.fontSize)));
    const a = await fs();
    await emit("v:conf", { version: "2.4.0", hud: { pos: "bc", scale: 100, showId: true, labelPct: 100 } });
    const b = await fs();
    assert.ok(Math.abs(a[0] / b[0] - 2) < 0.05, `200% vs 100%: ${a[0]} / ${b[0]}`);
    // ชื่ออยู่ในแนวป้ายใต้หลอด (ล่างของหลอด ~82%)
    const r = await page.evaluate(() => { const v = document.querySelectorAll(".el")[1].getBoundingClientRect(), l = document.querySelector(".vlb").getBoundingClientRect(); return (l.y + l.height / 2 - v.y) / v.height; });
    assert.ok(r > 0.79 && r < 0.86, `label centre at ${r}`);
    assert.ok(await page.evaluate(() => document.fonts.check('700 20px SxThai', 'เลือด')), "Thai font loaded");
  });
  await check("v2.4.2 names fit inside the plate and sit on its middle", async () => {
    await emit("v:conf", { version: "2.4.2", hud: { pos: "bc", scale: 70, showId: true, labelPct: 300 } });
    await page.evaluate(() => document.fonts.ready);
    const res = await page.evaluate(() => [...document.querySelectorAll(".vlb")].map((l) => {
      const v = l.parentElement.getBoundingClientRect(), r = document.createRange(); r.selectNodeContents(l); const t = r.getBoundingClientRect();
      const c = document.createElement("canvas").getContext("2d"); c.font = `700 ${l.style.fontSize} ${getComputedStyle(l).fontFamily}`; const m = c.measureText(l.textContent);
      const base = t.y + (t.height - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent;
      const ink = base - (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
      return { name: l.textContent, w: m.width, plate: v.width * 118 / 168, dy: ink - (v.y + v.height * 422 / 494) };
    }));
    for (const r of res) { assert.ok(r.w <= r.plate + 0.5, `${r.name} wider than plate: ${r.w} > ${r.plate}`); assert.ok(Math.abs(r.dy) < 1.5, `${r.name} off centre by ${r.dy}px`); }
  });
  await check("v2.5.0 hotbar: hidden without bag data, 5 round slots with key, count, icon fallback, cooldown", async () => {
    await emit("v:conf", { version: "2.5.0", hud: { pos: "bl", scale: 100, showId: true } });
    const disp = () => page.$eval(".hotbar", (b) => getComputedStyle(b).display);
    assert.strictEqual(await disp(), "none", "no bag = no bar");
    await emit("v:state", { name: "Harry", id: 7, house: "", hp: { cur: 50, max: 100 }, mp: { cur: 45, max: 100 }, needs: { food: 50, water: 50 }, exp: null,
      hot: [{ key: "numpad1", label: "ยาเลือด", icon: "🧪", image: "img/logo.png", count: 5, cdLeft: 2500, cdTotal: 3000 }, { key: "numpad2", label: "ยามานา", icon: "💧", image: "", count: 0 }, { key: "numpad3" }, { key: "ctrl+4" }, { key: "" }] });
    await page.waitForTimeout(150);
    assert.notStrictEqual(await disp(), "none");
    const v = await page.$$eval(".hs", (h) => h.map((x) => ({ key: x.querySelector(".hkey").textContent, cnt: x.querySelector(".hcnt").textContent, ico: x.querySelector(".hico").textContent, cls: x.className, cd: x.querySelector(".hcd").style.background, img: x.querySelector("img").getAttribute("src"), r: x.getBoundingClientRect() })));
    assert.deepStrictEqual(v.map((x) => x.key), ["N1", "N2", "N3", "Ctrl+4", ""]);
    assert.deepStrictEqual(v.map((x) => x.cnt), ["5", "0", "", "", ""]);
    assert.strictEqual(v[0].img, "img/logo.png");
    assert.strictEqual(v[1].ico, "💧", "no picture = emoji");
    assert.ok(v[0].cls.includes("cool") && v[0].cd.includes("conic-gradient"), "cooldown ring on slot 1");
    assert.ok(v[1].cls.includes("none"), "count 0 = greyed");
    assert.ok(v[2].cls.includes("empty"));
    assert.ok(v.every((x) => Math.abs(x.r.width - x.r.height) < 0.5), "round");
    for (let i = 1; i < 5; i++) assert.ok(v[i].r.x > v[i - 1].r.x + v[i - 1].r.width, "left to right, no overlap");
    const water = (await rects())[3];
    assert.ok(v[0].r.x > water.x + water.w, "right of the water vial");
  });
  await check("v2.5.0 hotbar is draggable in /hudedit and saved in the layout", async () => {
    await emit("v:edit", { on: true });
    const b = await page.$eval(".hotbar", (x) => { const r = x.getBoundingClientRect(); return { x: r.x + 10, y: r.y + 10 }; });
    await page.mouse.move(b.x, b.y); await page.mouse.down(); await page.mouse.move(b.x + 100, b.y - 50, { steps: 4 }); await page.mouse.up();
    const lay = (await lastLayout()).layout;
    assert.ok(lay.pos.hot && lay.sz.hot === 100, JSON.stringify(lay.pos.hot));
    await emit("v:edit", { on: false }); await emit("v:layout", null);
  });
  await check("v2.5.0 broken item picture falls back to the emoji", async () => {
    await emit("v:state", { name: "Harry", id: 7, house: "", hp: { cur: 50, max: 100 }, mp: { cur: 45, max: 100 }, needs: { food: 50, water: 50 }, exp: null, hot: [{ key: "numpad1", label: "x", icon: "🧪", image: "img/nope.png", count: 1 }, {}, {}, {}, {}] });
    await page.waitForTimeout(300);
    const r = await page.$eval(".hs", (x) => ({ img: getComputedStyle(x.querySelector("img")).display, ico: getComputedStyle(x.querySelector(".hico")).display }));
    assert.deepStrictEqual(r, { img: "none", ico: "flex" });
    errors.splice(0, errors.length, ...errors.filter((e) => !e.includes("ERR_FILE_NOT_FOUND")));
  });
  await check("v2.5.2 hotbar fades after hotFadeSec, comes back on use, stays in edit mode, 0 = always", async () => {
    const st = (n, cd) => ({ name: "Harry", id: 7, house: "", hp: { cur: 50, max: 100 }, mp: { cur: 45, max: 100 }, needs: { food: 50, water: 50 }, exp: null, hot: [{ key: "ctrl+1", label: "Potion", icon: "🧪", count: n, cdLeft: cd, cdTotal: cd }, {}, {}, {}, {}] });
    const faded = () => page.$eval(".hotbar", (b) => b.classList.contains("faded"));
    await emit("v:conf", { version: "2.5.2", hud: { pos: "bl", scale: 100, showId: true, hotFadeSec: 1 } });
    await emit("v:state", st(5, 0));
    assert.strictEqual(await faded(), false, "shown right after the bar appears");
    await page.waitForTimeout(1300);
    assert.strictEqual(await faded(), true, "faded after 1 s");
    assert.strictEqual(await page.$eval(".hotbar", (b) => getComputedStyle(b).display), "block", "still laid out (just transparent)");
    await emit("v:state", st(5, 0));
    assert.strictEqual(await faded(), true, "same state does not wake it");
    await emit("v:state", st(4, 3000));
    assert.strictEqual(await faded(), false, "using an item shows it again");
    await page.waitForTimeout(1300);
    assert.strictEqual(await faded(), true);
    await emit("v:edit", { on: true });
    assert.strictEqual(await faded(), false, "edit mode always shows it");
    await emit("v:edit", { on: false });
    await emit("v:conf", { version: "2.5.2", hud: { pos: "bl", scale: 100, showId: true, hotFadeSec: 0 } });
    await emit("v:state", st(4, 0));
    await page.waitForTimeout(1300);
    assert.strictEqual(await faded(), false, "0 = always shown");
    await emit("v:layout", null);
  });
  await check("no page errors", async () => { assert.deepStrictEqual(errors, []); });

  await browser.close();
  console.log(fail ? `\n${fail} failed` : "\nall passed");
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
