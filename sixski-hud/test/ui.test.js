// เทสหน้า HUD (ui/hud.html) ด้วย Chromium: วาดได้ครบ 5 บ้าน 2 แบบ · ระดับหลอดถูก · ความพลิ้วเปิด/ปิด · ป้าย ID · จัดวาง/ลาก/ย่อทั้งชุด · ส่ง layout
// รัน: node sixski-hud/test/ui.test.js [ภาพผลลัพธ์.png]
const path = require("path");
const assert = require("assert");
const { chromium } = require("playwright");

const FILE = "file://" + path.join(__dirname, "..", "ui", "hud.html");
const shot = process.argv[2];
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

(async () => {
  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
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
  // จุดกลางหลอดที่สัดส่วน f ของช่อง: สว่าง = มีค่า · มืด = ว่าง
  const lit = (id, f) => page.evaluate(([n, f]) => { const c = document.querySelectorAll(".el")[n].querySelector("canvas"), W = c.width, d = c.getContext("2d").getImageData(Math.round(W * (0.045 + f * 0.91)), Math.round(c.height * 0.35), 6, Math.round(c.height * 0.3)).data; let t = 0; for (let i = 0; i < d.length; i += 4) t += d[i] + d[i + 1] + d[i + 2]; return t / (d.length / 4); }, [{ hp: 1, mp: 2 }[id], f]);
  const pic = (n) => page.evaluate((n) => document.querySelectorAll(".el")[n].querySelector("canvas").toDataURL(), n);
  const lastLayout = async () => (await sent()).filter((s) => s[0] === "v:layout").pop()[1];

  await check("all bars and numbers shown", async () => {
    const nums = await page.$$eval(".num", (n) => n.map((x) => x.textContent));
    assert.deepStrictEqual(nums, ["72 / 100", "45 / 100", "30", "88"]);
    const info = await page.$$eval(".info", (n) => n.map((x) => x.textContent));
    assert.deepStrictEqual(info, ["ID 7 · Harry", "Lv 4 · 39.1%"]);
  });
  await check("only the character's house pictures are loaded", async () => {
    assert.deepStrictEqual(await page.evaluate(() => ["g", "r", "s", "h", "n"].filter((h) => SXBARS.loaded(h))), ["g"]);
  });
  await check("HP bar level follows value", async () => {
    const full = await lit("hp", 0.6), empty = await lit("hp", 0.9);
    assert.ok(full > empty * 1.6, `72%: lit ${full} empty ${empty}`);
    const s = (cur) => ({ name: "Harry", id: 7, house: "Gryffindor", hp: { cur, max: 100 }, mp: { cur: 45, max: 100 }, needs: { food: 88, water: 30 }, exp: { lv: 4, cur: 391, max: 1000 } });
    await emit("v:state", s(10)); await page.waitForTimeout(1200);
    const low = await lit("hp", 0.6);
    assert.ok(low < full * 0.6, `10%: ${full} -> ${low}`);
    await emit("v:state", s(72)); await page.waitForTimeout(1200);
  });
  await check("v3.0.1 full = colour reaches the end, half = half of the bar", async () => {
    const s = (cur) => ({ name: "Harry", id: 7, house: "Gryffindor", hp: { cur, max: 585 }, mp: { cur, max: 585 }, needs: { food: 88, water: 30 }, exp: { lv: 4, cur: 391, max: 1000 } });
    await emit("v:state", s(0)); await page.waitForTimeout(1200);
    const dark = { hp: await lit("hp", 0.93), mp: await lit("mp", 0.93) }, mid = await lit("hp", 0.56);
    await emit("v:state", s(585)); await page.waitForTimeout(1200);
    for (const id of ["hp", "mp"]) assert.ok(await lit(id, 0.93) > dark[id] * 1.5, `${id} full reaches the end: ${dark[id]} -> ${await lit(id, 0.93)}`);
    await emit("v:state", s(292)); await page.waitForTimeout(1200);
    assert.ok(await lit("hp", 0.44) > mid * 1.5 && await lit("hp", 0.56) < mid * 1.3, "half");
    await emit("v:state", { ...s(0), hp: { cur: 72, max: 100 }, mp: { cur: 45, max: 100 } }); await page.waitForTimeout(1200);
  });
  await check("bars and logo sway; motion off = still picture and no drawing", async () => {
    const all = async () => [await pic(0), await pic(1), await pic(2), await pic(4)];
    const hud = { pos: "bc", scale: 100, showId: true };
    let a = await all(); await page.waitForTimeout(250); let b = await all();
    a.forEach((x, i) => assert.notStrictEqual(x, b[i], `piece ${i} moves`));
    await emit("v:conf", { version: "3.0.0", hud: { ...hud, sway: false } }); await page.waitForTimeout(300);
    await page.evaluate(() => { const o = SXBARS.draw; window.__n = 0; SXBARS.draw = (...x) => { window.__n++; return o(...x); }; });
    a = await all(); await page.waitForTimeout(400); b = await all();
    assert.deepStrictEqual(a, b, "still"); assert.strictEqual(await page.evaluate(() => window.__n), 0, "no work while still");
    await emit("v:conf", { version: "3.0.0", hud }); await page.waitForTimeout(200);
    assert.ok(await page.evaluate(() => window.__n) > 0, "moves again");
    await emit("v:state", { name: "Harry", hidden: true }); await page.waitForTimeout(100);
    await page.evaluate(() => { window.__n = 0; }); await page.waitForTimeout(300);
    assert.strictEqual(await page.evaluate(() => window.__n), 0, "hidden HUD draws nothing");
    await emit("v:state", { name: "Harry", id: 7, house: "Gryffindor", hp: { cur: 72, max: 100 }, mp: { cur: 45, max: 100 }, needs: { food: 88, water: 30 }, exp: { lv: 4, cur: 391, max: 1000 } });
  });
  await check("default layout: logo, bars right of it, food and water above HP, EXP under", async () => {
    await emit("v:conf", { version: "3.0.0", hud: { pos: "bl", scale: 100, showId: true } });
    const [logo, hp, mp, water, food, exp] = await rects(), k = 1600 / 1920;
    assert.ok(logo.x === 0 && Math.abs(logo.y - 870 * k) < 1, JSON.stringify(logo));
    assert.ok(Math.abs(hp.x - 240 * k) < 1 && Math.abs(hp.y - 943 * k) < 1 && Math.abs(hp.w - 498 * .9 * .92 * k) < 1, JSON.stringify(hp));
    assert.ok(mp.x === hp.x && Math.abs(mp.w - hp.w) < 0.1 && mp.y > hp.y + hp.h, "MP under HP, same length");
    assert.ok(food.y + food.h < hp.y + 2 && food.x + food.w < water.x && Math.abs(food.y - water.y) < 0.1, "food and water in a row above HP");
    assert.ok(exp.y >= mp.y + mp.h, "EXP under MP");
    await emit("v:conf", { version: "3.0.0", hud: { pos: "bl", look: "flame", scale: 100, showId: true } });
    assert.ok(Math.abs((await rects())[1].x - 210 * k) < 1, "flame look: bars start closer to the crest");
    await emit("v:conf", { version: "3.0.0", hud: { pos: "bl", scale: 100, showId: true } });
  });
  await check("nothing overlaps on other screen shapes (21:9, 16:10, 4:3)", async () => {
    for (const [width, height] of [[2560, 1080], [1280, 800], [1024, 768]]) {
      await page.setViewportSize({ width, height }); await page.waitForTimeout(60);
      const [, hp, mp, water, food, exp] = await rects(), hot = await page.$eval(".hotbar", (x) => x.getBoundingClientRect().right);
      assert.ok(mp.y > hp.y + hp.h && food.x + food.w < water.x && exp.y + exp.h <= height && hot <= width, `${width}x${height}`);
    }
    await page.setViewportSize({ width: 1600, height: 900 });
  });
  await check("every house x both looks draws; look 1 and 2 have different crests", async () => {
    for (const house of ["Gryffindor", "Ravenclaw", "Slytherin", "Hufflepuff", ""]) {
      const got = [];
      for (const look of ["cloth", "flame"]) {
        await emit("v:conf", { version: "3.0.0", hud: { pos: "bl", look, scale: 100, showId: true, sway: false } });
        await emit("v:state", { name: "Harry", id: 7, house, hp: { cur: 72, max: 100 }, mp: { cur: 45, max: 100 }, needs: { food: 88, water: 30 }, exp: { lv: 4, cur: 391, max: 1000 } });
        await page.waitForFunction((h) => SXBARS.loaded(h), { Gryffindor: "g", Ravenclaw: "r", Slytherin: "s", Hufflepuff: "h", "": "n" }[house]);
        await page.waitForTimeout(120); got.push(await pic(0));
      }
      assert.ok(got.every((x) => x.length > 5000), `${house} logo drawn`);
      if (house) assert.notStrictEqual(got[0], got[1], `${house}: looks differ`); else assert.strictEqual(got[0], got[1], "no house: same crest in both looks");
    }
    await emit("v:conf", { version: "3.0.0", hud: { pos: "bc", scale: 100, showId: true } });
    await emit("v:state", { name: "Harry", id: 7, house: "Gryffindor", hp: { cur: 72, max: 100 }, mp: { cur: 45, max: 100 }, needs: { food: 88, water: 30 }, exp: { lv: 4, cur: 391, max: 1000 } });
  });
  await check("EXP is thin, Lv sits in the middle of EXP, ID is at the top-left of the screen", async () => {
    const [, , , , , exp] = await rects();
    assert.ok(exp.h <= 8, `EXP height ${exp.h}`);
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
    assert.strictEqual(await txt(), "", "v3.1.0 hidden by default, the sound replaces it");
    await emit("v:conf", { version: "3.2.0", hud: { pos: "bc", scale: 100, showId: true }, hurt: { banner: true, on: false } });
    await emit("v:state", { ...base, starve: "food" });
    assert.ok((await txt()).includes("หิว"), await txt());
    await emit("v:state", { ...base, hidden: true, down: 125 });
    assert.ok((await txt()).includes("ฟื้นในอีก 2:05"), await txt());
    if (shot) await page.screenshot({ path: shot.replace(/\.png$/, "-down.png") });
    await emit("v:state", { ...base, needs: { food: 88, water: 30 } });
    assert.strictEqual(await txt(), "");
  });
  await check("v3.1.0 hurt sound: repeats while food or water is 0, by gender, stops after eating or when down", async () => {
    const base = { name: "Harry", id: 7, house: "Gryffindor", hp: { cur: 72, max: 100 }, mp: { cur: 45, max: 100 }, exp: { lv: 4, cur: 391, max: 1000 }, hidden: true };
    const hurt = (x) => ({ version: "3.2.0", hud: { pos: "bc", scale: 100, showId: true }, hurt: { banner: false, on: true, set: "auto", sec: 2, vol: 60, red: true, ...x } });
    const played = async () => (await sent()).filter((s) => s[0] === "v:sound").map((s) => s[1]);
    await emit("v:conf", hurt());
    await emit("v:state", { ...base, needs: { food: 88, water: 30 }, g: "F" });
    await page.waitForTimeout(300); assert.strictEqual((await played()).length, 0, "quiet when fine");
    await emit("v:state", { ...base, needs: { food: 0, water: 30 }, starve: "food", g: "F" });
    await page.waitForTimeout(4600);
    let p = await played();
    assert.strictEqual(p.length, 3, JSON.stringify(p));
    assert.ok(p.every((x) => x.ok && /^female-[123]$/.test(x.file)) && p[0].file !== p[1].file && p[1].file !== p[2].file, JSON.stringify(p));
    await emit("v:state", { ...base, needs: { food: 40, water: 30 }, starve: "food", g: "F" });
    await page.waitForTimeout(2300); assert.strictEqual((await played()).length, 3, "quiet right after eating");
    await emit("v:state", { ...base, needs: { food: 0, water: 30 }, starve: "food", down: 60, g: "F" });
    await page.waitForTimeout(300); assert.strictEqual((await played()).length, 3, "quiet when unconscious");
    await emit("v:conf", hurt({ on: false }));
    await emit("v:state", { ...base, needs: { food: 0, water: 30 }, starve: "food", g: "M" });
    await page.waitForTimeout(300); assert.strictEqual((await played()).length, 3, "quiet when switched off");
  });
  await check("v3.1.0 preview plays every set (all files exist)", async () => {
    await page.evaluate(() => { window.__sent.length = 0; });
    await emit("v:state", { name: "Harry", id: 7, house: "Gryffindor", hp: { cur: 72, max: 100 }, needs: { food: 88, water: 30 }, g: "M" });
    for (const set of ["auto", "male", "male", "male", "male", "female", "female", "male-soft", "female-soft", "male-long", "heart"]) { await emit("v:sound", { set }); await page.waitForTimeout(150); }
    const p = (await sent()).filter((s) => s[0] === "v:sound").map((s) => s[1]);
    assert.ok(p.length === 11 && p.every((x) => x.ok) && /^male-\d$/.test(p[0].file), JSON.stringify(p));
    for (const f of ["male-1", "male-2", "male-3", "male-4", "male-5", "female-1", "female-2", "female-3"]) assert.ok(require("fs").statSync(path.join(__dirname, "..", "ui", "sounds", f + ".mp3")).size > 1000);
    // v3.19.0 📍 เสียงที่แอดมินเลือก
    await page.evaluate(() => { window.__sent.length = 0; });
    await emit("v:conf", { version: "3.19.0", hud: { pos: "bc", scale: 100, showId: true }, hurt: { on: false, vol: 60 }, snds: { hurt: "wwise:emote_react_pain_grunt_short", heart: "sounds/male-2.mp3" } });
    await emit("v:sound", { set: "male" }); await emit("v:sound", { set: "heart" }); await page.waitForTimeout(300);
    const q = (await sent()).filter((s) => s[0] === "v:gsnd" || s[0] === "v:sound").map((s) => s[1]);
    assert.ok(q.length === 3 && q[0].ev === "wwise:emote_react_pain_grunt_short" && q[1].ok && q[2].ok, JSON.stringify(q));
    await emit("v:conf", { version: "2.2.5", hud: { pos: "bc", scale: 100, showId: true } });
    await emit("v:state", { name: "Harry", id: 7, house: "Gryffindor", hp: { cur: 72, max: 100 }, mp: { cur: 45, max: 100 }, needs: { food: 88, water: 30 }, exp: { lv: 4, cur: 391, max: 1000 } });
  });
  await check("default position (no admin setting) is bottom-left", async () => {
    await emit("v:conf", { version: "2.2.5", hud: { scale: 100, showId: true, pos: "bl" } });
    const [logo, , , , , exp] = await rects();
    assert.ok(logo.x < 1600 * 0.02 && exp.y + exp.h > 900 * 0.97, `logo x ${logo.x} exp bottom ${exp.y + exp.h}`);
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

  await check("edit mode: drag moves the bar and sends the layout of this look", async () => {
    await emit("v:edit", { on: true });
    const r = (await rects())[2];
    const box = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
    await page.mouse.move(box.x, box.y); await page.mouse.down();
    await page.mouse.move(box.x - 100, box.y - 300, { steps: 5 }); await page.mouse.up();
    const m = await lastLayout(), r2 = (await rects())[2];
    assert.strictEqual(m.look, "cloth");
    assert.ok(Math.abs(r2.x - r.x + 100) < 1 && Math.abs(r2.y - r.y + 300) < 1, JSON.stringify(r2));
    assert.ok(m.layout.pos.mp && !m.layout.pos.hot, "hotbar keeps following its corner until moved");
    assert.ok(await page.$eval("#selbox", (s) => s.style.display === "flex"), "selected box shown");
    assert.ok(await page.$eval("#lenRow", (s) => s.style.display === ""), "length slider for bars");
  });
  await check("edit mode: size slider", async () => {
    const w0 = (await rects())[2].w;
    await page.$eval("#sz", (s) => { s.value = 150; s.dispatchEvent(new Event("input")); s.dispatchEvent(new Event("change")); });
    assert.strictEqual((await lastLayout()).layout.sz.mp, 150);
    const w1 = (await rects())[2].w;
    assert.ok(Math.abs(w1 / w0 - 150 / 90) < 0.02, `${w0} -> ${w1}`);
  });
  await check("edit mode: MP length slider, ends keep their shape", async () => {
    const r = (await rects())[2];
    await page.$eval("#len", (s) => { s.value = 184; s.dispatchEvent(new Event("input")); s.dispatchEvent(new Event("change")); });
    assert.strictEqual((await lastLayout()).layout.len.mp, 184);
    const r2 = (await rects())[2];
    assert.ok(Math.abs(r2.w / r.w - 2) < 0.02 && Math.abs(r2.h - r.h) < 0.1, `${r.w}x${r.h} -> ${r2.w}x${r2.h}`);
  });
  await check("edit mode: EXP length slider", async () => {
    const r = (await rects())[5];
    await page.mouse.move(r.x + r.w - 6, r.y + r.h / 2); await page.mouse.down(); await page.mouse.up(); // กลางหลอดมีป้าย Lv ทับอยู่ กดที่ปลายหลอดแทน
    assert.ok(await page.$eval("#lenRow", (s) => s.style.display === ""), "length slider for EXP");
    await page.$eval("#len", (s) => { s.value = 200; s.dispatchEvent(new Event("input")); s.dispatchEvent(new Event("change")); });
    assert.strictEqual((await lastLayout()).layout.len.exp, 200);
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
    assert.deepStrictEqual(await lastLayout(), { look: "cloth", reset: true });
    await page.click("#done");
    assert.ok((await sent()).some((s) => s[0] === "v:editDone"));
    await emit("v:edit", { on: false });
    await emit("v:layout", null);
  });
  await check("player scale shrinks the whole set toward the anchor (no gaps)", async () => {
    const [logo0, hp0, , , , exp0] = await rects();
    await emit("v:layout", { v: 4, looks: { cloth: { pos: {}, sz: {}, len: {}, scale: 50 } } });
    const [logo1, hp1, , , , exp1] = await rects();
    assert.ok(Math.abs(logo1.w / logo0.w - 0.5) < 0.01, "half size");
    assert.ok(Math.abs((logo1.x - hp1.x) / (logo0.x - hp0.x) - 0.5) < 0.02, "gap halves too");
    assert.ok(Math.abs((logo1.x + logo1.w / 2) - (800 + (logo0.x + logo0.w / 2 - 800) * 0.5)) < 1, "moves toward cluster center");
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
    assert.ok(x < 40 && x >= 0, `leftmost x ${x}`);
  });
  await check("glass-vial layout (v3) is ignored; each look keeps its own layout", async () => {
    await emit("v:conf", { version: "3.0.0", hud: { pos: "bl", scale: 100, showId: true } });
    await emit("v:layout", { v: 3, pos: { mp: { x: 0.01, y: 0.01 } }, sz: { mp: 300 } });
    assert.ok(Math.abs((await rects())[2].x - 200) < 1, "v3 ignored");
    await emit("v:layout", { v: 4, looks: { flame: { pos: { mp: { x: 0.5, y: 0.5 } }, sz: { mp: 90 }, len: {}, scale: 100 } } });
    assert.ok(Math.abs((await rects())[2].x - 200) < 1, "look 1 not touched by the layout of look 2");
    await emit("v:conf", { version: "3.0.0", hud: { look: "flame", pos: "bl", scale: 100, showId: true } });
    const m = (await rects())[2]; assert.ok(Math.abs(m.x - 800) < 1 && Math.abs(m.y - 450) < 1, JSON.stringify(m));
    await emit("v:conf", { version: "3.0.0", hud: { pos: "bl", scale: 100, showId: true } }); await emit("v:layout", null);
  });
  await check("missing values show '-' and an empty bar", async () => {
    await emit("v:state", { name: "Harry", id: 7, house: "", hp: null, mp: { cur: 45, max: 100 }, needs: null, exp: null });
    const nums = await page.$$eval(".num", (n) => n.map((x) => x.textContent));
    assert.deepStrictEqual(nums.slice(0, 4), ["-", "45 / 100", "-", "-"]);
    assert.ok(await page.evaluate(() => getComputedStyle(document.querySelectorAll(".el")[1]).display !== "none"), "HP bar stays on screen");
  });
  await check("Thai names above the bars, size follows labelPct, can be turned off", async () => {
    const hud = { pos: "bl", scale: 100, showId: true };
    await emit("v:conf", { version: "3.0.0", hud });
    assert.deepStrictEqual(await page.$$eval(".vlb", (n) => n.map((x) => x.textContent)), ["พลังชีวิต", "พลังเวท / มานา", "น้ำ", "อาหาร"]);
    const fs = () => page.$$eval(".vlb", (n) => n.map((x) => parseFloat(x.style.fontSize))), a = await fs();
    const gap = await page.$$eval(".vlb", (n) => n.slice(0, 2).map((x) => x.parentElement.getBoundingClientRect().y - x.getBoundingClientRect().bottom));
    assert.ok(gap.every((g) => Math.abs(g) < 3), `names sit on the bars: ${gap}`);
    await emit("v:conf", { version: "3.0.0", hud: { ...hud, labelPct: 200 } });
    assert.ok(Math.abs((await fs())[0] / a[0] - 2) < 0.05);
    await emit("v:conf", { version: "3.0.0", hud: { ...hud, showLabel: false } });
    assert.ok(await page.$$eval(".vlb", (n) => n.every((x) => getComputedStyle(x).display === "none")));
    assert.ok(await page.evaluate(() => document.fonts.check('600 20px Portkey', 'พลัง')), "Thai font loaded");
    await emit("v:conf", { version: "3.0.0", hud });
  });
  await check("v2.5.0 hotbar: hidden without bag data, 5 round slots with key, count, icon fallback, cooldown", async () => {
    await emit("v:conf", { version: "2.5.0", hud: { pos: "bl", scale: 100, showId: true } });
    const disp = () => page.$eval(".hotbar", (b) => getComputedStyle(b).display);
    assert.strictEqual(await disp(), "none", "no bag = no bar");
    await emit("v:state", { name: "Harry", id: 7, house: "", hp: { cur: 50, max: 100 }, mp: { cur: 45, max: 100 }, needs: { food: 50, water: 50 }, exp: null,
      hot: [{ key: "numpad1", label: "ยาเลือด", icon: "🧪", image: PNG, count: 5, cdLeft: 2500, cdTotal: 3000 }, { key: "numpad2", label: "ยามานา", icon: "💧", image: "", count: 0 }, { key: "numpad3" }, { key: "ctrl+4" }, { key: "" }] });
    await page.waitForTimeout(150);
    assert.notStrictEqual(await disp(), "none");
    const v = await page.$$eval(".hs", (h) => h.map((x) => ({ key: x.querySelector(".hkey").textContent, cnt: x.querySelector(".hcnt").textContent, ico: x.querySelector(".hico").textContent, cls: x.className, cd: x.querySelector(".hcd").style.background, img: x.querySelector("img").getAttribute("src"), r: x.getBoundingClientRect() })));
    assert.deepStrictEqual(v.map((x) => x.key), ["N1", "N2", "N3", "Ctrl+4", ""]);
    assert.deepStrictEqual(v.map((x) => x.cnt), ["5", "0", "", "", ""]);
    assert.strictEqual(v[0].img, PNG);
    assert.strictEqual(v[1].ico, "💧", "no picture = emoji");
    assert.ok(v[0].cls.includes("cool") && v[0].cd.includes("conic-gradient"), "cooldown ring on slot 1");
    assert.ok(v[1].cls.includes("none"), "count 0 = greyed");
    assert.ok(v[2].cls.includes("empty"));
    assert.ok(v.every((x) => Math.abs(x.r.width - x.r.height) < 0.5), "round");
    for (let i = 1; i < 5; i++) assert.ok(v[i].r.x > v[i - 1].r.x + v[i - 1].r.width, "left to right, no overlap");
    const b = await page.$eval(".hotbar", (x) => { const r = x.getBoundingClientRect(); return { x: r.x, y: r.y, r: r.right }; });
    assert.ok(b.y < 30 && Math.abs(b.r - 1780 / 1.2) < 1, `top right, left of the clock: ${JSON.stringify(b)}`);
  });
  await check("v2.5.0 hotbar is draggable in /hudedit and saved in the layout", async () => {
    await emit("v:edit", { on: true });
    const b = await page.$eval(".hotbar", (x) => { const r = x.getBoundingClientRect(); return { x: r.x + 10, y: r.y + 10 }; });
    await page.mouse.move(b.x, b.y); await page.mouse.down(); await page.mouse.move(b.x + 100, b.y - 50, { steps: 4 }); await page.mouse.up();
    const lay = (await lastLayout()).layout;
    assert.ok(lay.pos.hot && lay.sz.hot === 105, JSON.stringify(lay.pos.hot));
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
  await check("missing picture file: plain bars, one report, no crash", async () => {
    const p2 = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    await p2.route("**/art/*.js*", (r) => r.abort());
    await p2.addInitScript(() => { window.__sent = []; window.callEvent = (n, p) => window.__sent.push([n, p]); });
    await p2.goto(FILE);
    await p2.evaluate(() => window.dispatchEvent(new CustomEvent("v:state", { detail: JSON.stringify({ name: "Harry", hp: { cur: 50, max: 100 }, mp: null, needs: null }) })));
    await p2.waitForTimeout(500);
    const r = await p2.evaluate(() => ({ e: window.__sent.filter((s) => s[0] === "v:error").length, a: document.querySelectorAll(".el canvas")[1].getContext("2d").getImageData(60, 18, 1, 1).data[0] }));
    assert.strictEqual(r.e, 1); assert.ok(r.a > 150, `red HP fill ${r.a}`);
    await p2.close();
  });
  await check("no page errors", async () => { assert.deepStrictEqual(errors, []); });

  await browser.close();
  console.log(fail ? `\n${fail} failed` : "\nall passed");
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
