// v1.6.0 เทสหน้าโต๊ะปรุงยา (ui/hud.html) ด้วย Chromium: กรอบ · การ์ด 7 ช่อง · แท็บหมวด · หน้าถัดไป · รายละเอียด · ปุ่มปรุง/เก็บ/ยกเลิก · F / Esc · ลากย้าย · รูปเสีย = อีโมจิ
// รัน: node Portkey_Potion/test/ui.test.js [ภาพผลลัพธ์.png]
const path = require("path");
const assert = require("assert");
const { chromium } = require("playwright");
const FILE = "file://" + path.join(__dirname, "..", "ui", "hud.html");
const IMG = "img/";
const R = (id, label, cat, can, ings, extra) => ({ id, label, en: `${id} Potion`, icon: "🧪", img: `${IMG}pot_${id}.webp`, desc: `desc ${id}`, cat, secs: 90, yield: 1, fx: "เลือด +40", can, ings, ...(extra || {}) });
const ing = (id, label, have) => ({ id, label, icon: "🌿", img: `${IMG}ing_${id}.webp`, have, need: 1 });
const DATA = { station: { id: "st1", name: "Lab" }, max: 2, pos: null,
  recipes: [R("wiggenweld", "ยาวิกเกนเวลด์", "heal", false, [ing("horklump", "น้ำฮอร์คลัมป์", 0), ing("dittany", "ใบดิตตานี", 0)]),
    R("edurus", "ยาอีดูรัส", "fight", true, [ing("ashwinder", "ไข่", 3)]), R("maxima", "ยาแม็กซิมา", "fight", true, []), R("focus", "ยาโฟกัส", "heal", true, [ing("lacewing", "แมลงปีกลูกไม้", 1), ing("fluxweed", "หญ้าฟลักซ์วีด", 1), ing("dugbog", "เกล็ดดั๊กบ็อก", 1), ing("apple", "แอปเปิลยาวมากๆ ชื่อยาว", 1)]),
    R("invisibility", "ยาล่องหน", "sp", true, []), R("thunderbrew", "ยาธันเดอร์บรูว์", "fight", true, []), R("felix", "ยาเฟลิกซ์", "sp", true, []),
    { ...R("custom", "ยาพิเศษ", "sp", true, [{ id: "q", label: "Q", icon: "❓", img: "", have: 0, need: 1 }]), img: "/broken/x.webp", icon: "🧫" }],
  brews: [{ i: 0, recipe: "focus", label: "ยาโฟกัส", icon: "🔮", img: `${IMG}pot_focus.webp`, qty: 1, left: 30, total: 150 }] };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => { window.__sent = []; window.callEvent = (n, p) => window.__sent.push([n, p == null ? null : JSON.parse(p)]); });
  await page.goto(FILE);
  const emit = (n, d) => page.evaluate(([n, d]) => window.dispatchEvent(new CustomEvent(n, { detail: JSON.stringify(d) })), [n, d]);
  const sent = () => page.evaluate(() => window.__sent);
  const last = async (n) => (await sent()).filter((s) => s[0] === n).pop();
  const txt = (sel) => page.$eval(sel, (e) => e.textContent);
  let fail = 0;
  const check = async (name, fn) => { try { await fn(); console.log(`ok   - ${name}`); } catch (e) { fail++; console.log(`FAIL - ${name}\n       ${e.message}`); } };

  await emit("pot:ui", DATA);
  await page.waitForTimeout(500);
  await check("frame shown, scaled to fit, centred", async () => {
    const b = await page.$eval("#panel", (e) => e.getBoundingClientRect().toJSON());
    assert.ok(b.width > 1500 && b.width <= 1920 && Math.abs(b.x + b.width / 2 - 960) < 2, JSON.stringify(b));
    assert.ok(await page.evaluate(() => getComputedStyle(document.getElementById("panel")).backgroundImage.includes("station_frame.webp")));
  });
  await check("v1.13.0 card with 4 ingredients: all rows inside the card", async () => {
    const r = await page.evaluate(() => { const c = document.querySelector('.card[data-r="focus"]'); const cb = c.getBoundingClientRect(); const ig = [...c.querySelectorAll(".ig")]; return { n: ig.length, bottom: Math.max(...ig.map((e) => e.getBoundingClientRect().bottom)), cb: cb.bottom }; });
    assert.ok(r.n === 4 && r.bottom <= r.cb + 0.5, JSON.stringify(r));
  });
  await check("7 cards in the frame, page arrows for the 8th, first brewable selected", async () => {
    assert.strictEqual(await page.$$eval(".card", (e) => e.length), 7);
    assert.strictEqual(await page.$eval("#next", (e) => e.hidden), false);
    assert.strictEqual(await page.$eval(".card.sel", (e) => e.dataset.r), "edurus");
    assert.ok((await txt("#det")).includes("ยาอีดูรัส"));
    await page.click("#next");
    assert.deepStrictEqual(await page.$$eval(".card", (e) => e.map((x) => x.dataset.r)), ["custom"]);
    await page.click("#prev");
  });
  await check("ingredient counts coloured, game pictures load", async () => {
    await page.click('.card[data-r="wiggenweld"]');
    assert.strictEqual(await page.$$eval('#det .ig.miss', (e) => e.length), 2);
    assert.ok((await txt("#det .why")).includes("วัตถุดิบไม่พอ"));
    assert.ok(await page.$eval("#go", (e) => e.classList.contains("off")), "brew disabled");
    const bad = () => page.$$eval("img", (a) => a.filter((i) => i.src.includes("/img/") && !(i.complete && i.naturalWidth > 0)).map((i) => i.src));
    for (let i = 0; i < 30 && (await bad()).length; i++) await page.waitForTimeout(100); // รูปโหลดหลังวาดการ์ดใหม่ เครื่องช้าต้องรอ
    assert.deepStrictEqual(await bad(), [], "all game images loaded");
  });
  await check("tabs filter by category", async () => {
    await page.click('.tab[data-tab="fight"]');
    assert.deepStrictEqual(await page.$$eval(".card", (e) => e.map((x) => x.dataset.r)), ["edurus", "maxima", "thunderbrew"]);
    assert.strictEqual(await txt("#tabl"), "ต่อสู้");
    await page.click('.tab[data-tab="all"]');
  });
  await check("brew button + F key send pot:brew for the selected recipe", async () => {
    await page.click('.cbtn[data-r="maxima"]');
    await page.click("#go");
    assert.deepStrictEqual((await last("pot:brew"))[1], { recipe: "maxima" });
    await emit("pot:ui", DATA); // เซิร์ฟตอบกลับ
    await page.waitForTimeout(1600);
    await page.keyboard.press("f");
    assert.strictEqual((await sent()).filter((s) => s[0] === "pot:brew").length, 2);
  });
  await check("pots: progress + cancel (refund) when brewing, collect when ready", async () => {
    assert.strictEqual(await txt("#slots"), "(1/2)");
    assert.ok((await txt("#brews")).includes("ยาโฟกัส") && (await txt("#brews")).includes("เหลือ 0:"));
    assert.ok((await txt("#potbtn")).includes("ยกเลิก"));
    await page.click("#potbtn");
    assert.deepStrictEqual((await last("pot:cancel"))[1], { i: 0 });
    await emit("pot:ui", { ...DATA, brews: [{ ...DATA.brews[0], left: 0 }, { i: 1, recipe: "felix", label: "ยาเฟลิกซ์", icon: "🍀", img: "", qty: 2, left: 99, total: 300 }] });
    assert.ok((await txt("#potbtn")).includes("เก็บยา (1)"));
    await page.click("#potbtn");
    assert.ok(await last("pot:collect"));
    assert.ok((await txt("#brews")).includes("เสร็จแล้ว") && (await txt("#brews")).includes("x2"));
  });
  await check("broken picture falls back to emoji", async () => {
    await page.click("#next");
    await page.waitForTimeout(300);
    assert.strictEqual(await page.$eval('.card[data-r="custom"] .bt', (e) => e.tagName + e.textContent), "SPAN🧫");
    assert.ok((await txt('.card[data-r="custom"]')).includes("❓"));
    await page.click("#prev");
  });
  await check("drag header moves the window and saves position; reset centres", async () => {
    const b0 = await page.$eval("#panel", (e) => e.getBoundingClientRect().toJSON());
    const d = await page.$eval("#drag", (e) => e.getBoundingClientRect().toJSON());
    await page.mouse.move(d.x + 50, d.y + 30); await page.mouse.down(); await page.mouse.move(d.x - 50, d.y + 80, { steps: 4 }); await page.mouse.up();
    const b1 = await page.$eval("#panel", (e) => e.getBoundingClientRect().toJSON());
    assert.ok(Math.abs(b1.x - b0.x + 100) < 2 && Math.abs(b1.y - b0.y - 50) < 2, `${b0.x},${b0.y} -> ${b1.x},${b1.y}`);
    const p = (await last("pot:pos"))[1];
    assert.ok(Math.abs(p.x - (0.5 - 100 / 1920)) < 0.002 && Math.abs(p.y - (0.5 + 50 / 1080)) < 0.002, JSON.stringify(p));
    await page.click("#rst");
    assert.deepStrictEqual((await last("pot:pos"))[1], { reset: true });
    const b2 = await page.$eval("#panel", (e) => e.getBoundingClientRect().toJSON());
    assert.ok(Math.abs(b2.x - b0.x) < 2);
  });
  await check("v1.6.1 resize: corner handle, + / - buttons, wheel on header · saved with z · reset = default size", async () => {
    const box = () => page.$eval("#panel", (e) => e.getBoundingClientRect().toJSON());
    const b0 = await box();
    const h = await page.$eval("#rsz", (e) => e.getBoundingClientRect().toJSON());
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2); await page.mouse.down();
    await page.mouse.move(b0.x + (h.x + h.width / 2 - b0.x) * 0.6, b0.y + (h.y + h.height / 2 - b0.y) * 0.6, { steps: 5 }); await page.mouse.up();
    const b1 = await box();
    assert.ok(Math.abs(b1.width / b0.width - 0.6) < 0.03, `ratio ${b1.width / b0.width}`);
    assert.ok(Math.abs(b1.x - b0.x) < 2 && Math.abs(b1.y - b0.y) < 2, "top-left kept");
    assert.ok(Math.abs(b1.width / b1.height - 1672 / 941) < 0.01, "aspect kept");
    const p1 = (await last("pot:pos"))[1];
    assert.ok(Math.abs(p1.z - 0.94 * 0.6) < 0.02, JSON.stringify(p1));
    await page.click("#zin");
    const b2 = await box();
    assert.ok(b2.width > b1.width, "zoom in");
    assert.ok(Math.abs((await last("pot:pos"))[1].z - (p1.z + 0.1)) < 0.01);
    await page.click("#zout"); await page.click("#zout"); await page.click("#zout"); await page.click("#zout"); await page.click("#zout");
    assert.ok(Math.abs((await box()).width - 1672 * 0.4 * (1080 / 941)) < 2, "min 40%");
    for (let i = 0; i < 40; i++) { const d = await page.$eval("#drag", (e) => e.getBoundingClientRect().toJSON()); await page.mouse.move(d.x + d.width / 2, d.y + d.height / 2); await page.mouse.wheel(0, -100); }
    await page.waitForTimeout(500);
    assert.ok(Math.abs((await box()).width - 1672 * (1080 / 941)) < 2, "max = full screen");
    assert.ok(Math.abs((await last("pot:pos"))[1].z - 1) < 0.001, "wheel saved");
    await page.click("#rst");
    assert.ok(Math.abs((await box()).width - b0.width) < 2, "reset size");
  });
  await check("saved size from server is used when opening", async () => {
    await emit("pot:hide", {});
    await emit("pot:ui", { ...DATA, pos: { x: 0.5, y: 0.5, z: 0.5 } });
    const b = await page.$eval("#panel", (e) => e.getBoundingClientRect().toJSON());
    assert.ok(Math.abs(b.width - 1672 * 0.5 * (1080 / 941)) < 2, String(b.width));
  });
  await check("saved position from server is used when opening", async () => {
    await emit("pot:hide", {});
    await emit("pot:ui", { ...DATA, pos: { x: 0.4, y: 0.5 } });
    const b = await page.$eval("#panel", (e) => e.getBoundingClientRect().toJSON());
    assert.ok(Math.abs(b.x + b.width / 2 - 768) < 2, String(b.x + b.width / 2));
  });
  if (process.argv[2]) { await emit("pot:hide", {}); await emit("pot:ui", { ...DATA, brews: [DATA.brews[0]] }); await page.waitForTimeout(500); await page.screenshot({ path: process.argv[2] }); }
  await check("Esc closes and tells the client", async () => {
    await page.keyboard.press("Escape");
    assert.strictEqual(await page.$eval("#panel", (e) => e.classList.contains("show")), false);
    assert.ok(await last("pot:close"));
  });
  await check("v1.7.0 sounds: open/tick/brew/collect/close play · bubble loop only while open · off = silent", async () => {
    const p2 = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    const e2 = []; p2.on("pageerror", (e) => e2.push(e.message));
    await p2.addInitScript(() => {
      window.__snd = { osc: 0, files: [] }; window.callEvent = () => {};
      const C = window.AudioContext; const oc = C.prototype.createOscillator;
      C.prototype.createOscillator = function () { window.__snd.osc++; return oc.call(this); };
      const A = window.Audio; window.Audio = function (src) { window.__snd.files.push(String(src).split("/").pop()); const a = new A(src); a.play = () => Promise.resolve(); return a; };
    });
    await p2.goto(FILE);
    const em = (n, d) => p2.evaluate(([n, d]) => window.dispatchEvent(new CustomEvent(n, { detail: JSON.stringify(d) })), [n, d]);
    const snd = () => p2.evaluate(() => JSON.parse(JSON.stringify(window.__snd)));
    await em("pot:ui", { ...DATA, sfx: { on: true, vol: 70 } });
    await p2.waitForTimeout(900);
    const o1 = (await snd()).osc; assert.ok(o1 >= 3, `open + bubbles ${o1}`);
    await p2.click('.card[data-r="maxima"]');
    await p2.keyboard.press("f");
    await p2.waitForTimeout(700);
    assert.ok((await snd()).files.includes("drip.mp3"), "brew splash");
    await em("pot:ui", { ...DATA, sfx: { on: true, vol: 70 }, brews: [{ ...DATA.brews[0], left: 0 }] });
    await p2.waitForTimeout(100);
    await p2.click("#potbtn");
    assert.ok((await snd()).files.includes("chime.mp3"), "collect chime");
    await p2.keyboard.press("Escape");
    await p2.waitForTimeout(300);
    const o2 = (await snd()).osc; await p2.waitForTimeout(800);
    assert.strictEqual((await snd()).osc, o2, "loop stopped after close");
    await em("pot:ui", { ...DATA, sfx: { on: false, vol: 70 } });
    await p2.waitForTimeout(800);
    await p2.keyboard.press("f");
    await p2.waitForTimeout(300);
    const s3 = await snd(); assert.strictEqual(s3.osc, o2, "off = no synth"); assert.strictEqual(s3.files.filter((f) => f === "drip.mp3").length, 1, "off = no file");
    assert.deepStrictEqual(e2, []);
    await p2.close();
  });
  await check("v1.8.0 brewing tags over the cauldron: see-through, picture, name, who, timer, bar · ready text · moved without rebuilding · removed", async () => {
    const it = { label: "ยาวิกเกนเวลด์", icon: "🧪", img: `${IMG}pot_wiggenweld.webp`, who: "Mira", left: 65, total: 90 };
    await emit("pot:tags", { list: [{ st: "st1", x: 0.5, y: 0.4, k: 1, items: [it, { ...it, label: "ยาโฟกัส", left: 0 }], more: 1 }] });
    const tag = await page.$('.ptag[data-st="st1"]');
    assert.ok(tag);
    const t = await tag.textContent();
    assert.ok(t.includes("กำลังปรุง · ยาวิกเกนเวลด์") && t.includes("Mira") && t.includes("1:05"), t);
    assert.ok(t.includes("เสร็จแล้ว · ยาโฟกัส") && t.includes("รอ Mira มาเก็บ") && t.includes("อีก 1 หม้อ"), t);
    const bg = await page.$eval(".ptag .it", (e) => getComputedStyle(e).backgroundColor);
    const a = Number((bg.match(/rgba\([^)]*,\s*([\d.]+)\)/) || [])[1]);
    assert.ok(a > 0 && a < 0.7, `see-through ${bg}`);
    const b = await tag.boundingBox();
    assert.ok(Math.abs(b.x + b.width / 2 - 960) < 3 && Math.abs(b.y + b.height - 432) < 3, JSON.stringify(b));
    await page.evaluate(() => { document.querySelector(".ptag img").dataset.keep = "1"; });
    await emit("pot:tags", { list: [{ st: "st1", x: 0.3, y: 0.4, k: 1, items: [it, { ...it, label: "ยาโฟกัส", left: 0 }], more: 1 }] });
    assert.strictEqual(await page.$eval(".ptag img", (e) => e.dataset.keep), "1", "same picture element (no flicker)");
    assert.ok(Math.abs((await tag.boundingBox()).x + b.width / 2 - 576) < 3);
    if (process.argv[3]) await page.screenshot({ path: process.argv[3] });
    await emit("pot:tags", { list: [] });
    assert.strictEqual(await page.$$eval(".ptag", (e) => e.length), 0);
  });
  await check("v1.18.1 Thai keyboard: F key brews", async () => {
    await emit("pot:ui", { ...DATA, brews: [] }); await page.waitForTimeout(300);
    await page.click('.card[data-r="focus"]');
    const n = (await sent()).filter((s) => s[0] === "pot:brew").length;
    await page.evaluate(() => document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "ด", code: "KeyF", bubbles: true, cancelable: true })));
    assert.strictEqual((await sent()).filter((s) => s[0] === "pot:brew").length, n + 1);
  });
  await check("no page errors", async () => { assert.deepStrictEqual(errors, []); });
  await browser.close();
  console.log(fail ? `\n${fail} failed` : "\nall passed");
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
