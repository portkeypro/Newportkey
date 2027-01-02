// เทสหน้าต่างปาร์ตี้ + ป้ายบนหัว (v1.1.0) ด้วย Chromium: node sixski-party/test/ui.test.js [shot-dir]
const { chromium } = require("playwright");
const path = require("path");
const SHOT = process.argv[2] || "";
let pass = 0, fail = 0;
const t = async (name, fn) => { try { await fn(); pass++; console.log("ok  ", name); } catch (e) { fail++; console.log("FAIL", name, "-", e.message); } };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || ""} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`); };
const FACE = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const data = (lead) => ({
  party: { id: 1, leader: lead ? 1 : 2, size: 3, max: 4, share: { loot: true, exp: false }, members: [
    { id: 1, name: "sixski666", leader: lead, me: true, hp: 100, on: true, d: 0 },
    { id: 2, name: "pepm8etter", leader: !lead, me: false, hp: 64, on: true, d: 12 },
    { id: 3, name: "Hermy", leader: false, me: false, hp: 28, on: true, d: 140, far: true } ] },
  invite: null, cfg: { key: "l", max: 4 }, nearby: [{ id: 9, name: "Neville", d: 8, party: false }],
});
(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 900, height: 1000 } });
  const errs = []; pg.on("pageerror", (e) => errs.push(e.message)); pg.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
  await pg.addInitScript(() => { window.__sent = []; window.callEvent = (n, d) => window.__sent.push([n, d ? JSON.parse(d) : null]); });
  const emit = (n, d) => pg.evaluate(([n, d]) => window.dispatchEvent(new CustomEvent(n, { detail: JSON.stringify(d) })), [n, d]);
  const sent = () => pg.evaluate(() => window.__sent.filter((x) => x[0] === "pt:act").map((x) => x[1]));
  await pg.goto("file://" + path.join(__dirname, "..", "ui", "party.html"));
  await t("ready sent", async () => { const s = await pg.evaluate(() => window.__sent.map((x) => x[0])); if (!s.includes("pt:ready")) throw new Error(JSON.stringify(s)); });
  await emit("pt:data", data(true));
  await t("renders 3 members, count, footer L", async () => {
    eq(await pg.locator(".row[data-m]").count(), 3); eq(await pg.textContent("#cnt"), "3/4");
    if (!/L\s*หรือ\s*Esc/.test(await pg.textContent("#foot"))) throw new Error(await pg.textContent("#foot"));
  });
  await t("share switches show state, leader can click", async () => {
    eq(await pg.getAttribute('[data-k="loot"]', "class"), "sw on"); eq(await pg.getAttribute('[data-k="exp"]', "class"), "sw");
    await pg.click('[data-k="exp"]');
    eq((await sent()).pop(), { type: "share", key: "exp", on: true });
  });
  await t("portrait replaces icon", async () => {
    await emit("pt:face", { id: 2, src: FACE });
    eq(await pg.locator('.row[data-m="2"] .ic img').count(), 1);
    await emit("pt:face", { id: 3, src: "javascript:alert(1)" });
    eq(await pg.locator('.row[data-m="3"] .ic img').count(), 0, "non-image src ignored");
  });
  if (SHOT) await pg.screenshot({ path: path.join(SHOT, "party-win.png") });
  await t("right-click on own row: no menu", async () => {
    await pg.click('.row[data-m="1"]', { button: "right" }); eq(await pg.isVisible("#menu"), false);
  });
  await t("right-click member → menu; first click asks, second sends lead", async () => {
    await pg.click('.row[data-m="2"]', { button: "right" });
    eq(await pg.isVisible("#menu"), true);
    if (!/pepm8etter/.test(await pg.textContent("#menu"))) throw new Error(await pg.textContent("#menu"));
    if (SHOT) await pg.screenshot({ path: path.join(SHOT, "party-menu.png") });
    await pg.click('[data-mm="lead"]');
    if (!/ยืนยันมอบหัวหน้า/.test(await pg.textContent("#menu"))) throw new Error("no confirm");
    const before = (await sent()).length;
    await pg.click('[data-mm="lead"]');
    const s = await sent(); eq(s.length, before + 1); eq(s.pop(), { type: "lead", id: 2 });
    eq(await pg.isVisible("#menu"), false);
  });
  await t("kick via menu needs confirm", async () => {
    await pg.click('.row[data-m="3"]', { button: "right" });
    await pg.click('[data-mm="kick"]'); await pg.click('[data-mm="kick"]');
    eq((await sent()).pop(), { type: "kick", id: 3 });
  });
  await t("Esc closes menu first, then window", async () => {
    await pg.click('.row[data-m="2"]', { button: "right" });
    const n = (await sent()).length;
    await pg.keyboard.press("Escape"); eq(await pg.isVisible("#menu"), false); eq((await sent()).length, n);
    await pg.keyboard.press("Escape"); eq((await sent()).pop(), { type: "close" });
  });
  await t("L closes, but not while typing in search", async () => {
    await pg.click("#q"); const n = (await sent()).filter((x) => x.type === "close").length;
    await pg.keyboard.type("l");
    eq((await sent()).filter((x) => x.type === "close").length, n, "closed while typing");
    await pg.click(".opt .t b"); await pg.keyboard.press("l"); eq((await sent()).pop(), { type: "close" });
  });
  await emit("pt:data", data(false));
  await t("member: switches locked, no right-click menu, no member hint", async () => {
    eq(await pg.isDisabled('[data-k="loot"]'), true);
    await pg.click('.row[data-m="2"]', { button: "right" }); eq(await pg.isVisible("#menu"), false);
    eq(await pg.locator(".hint").count(), 0);
  });
  // ป้ายบนหัว
  const hp = await b.newPage({ viewport: { width: 900, height: 400 } });
  hp.on("pageerror", (e) => errs.push(e.message));
  await hp.addInitScript(() => { window.callEvent = () => {}; });
  await hp.goto("file://" + path.join(__dirname, "..", "ui", "hud.html"));
  await hp.evaluate(() => document.body.style.background = "#345");
  await hp.evaluate(() => window.dispatchEvent(new CustomEvent("hud:tags", { detail: JSON.stringify([{ id: 2, name: "pepm8etter", leader: true, hp: 64, x: .3, y: .5, s: 1, a: 1 }, { id: 3, name: "Hermy", hp: 28, x: .7, y: .5, s: .8, a: .4 }]) })));
  await t("head tags drawn with gold-bordered bar + fade", async () => {
    eq(await hp.locator(".tag").count(), 2);
    const op = await hp.evaluate(() => [...document.querySelectorAll(".tag")].map((e) => e.style.opacity)); eq(op, ["1", "0.4"]);
    const ff = await hp.evaluate(() => getComputedStyle(document.querySelector(".tag .t")).fontFamily); if (!/^Portkey/.test(ff)) throw new Error(ff);
  });
  if (SHOT) await hp.screenshot({ path: path.join(SHOT, "party-tags.png") });
  await t("no page errors", async () => eq(errs, []));
  await b.close();
  console.log(`${pass}/${pass + fail} passed`); if (fail) process.exit(1);
})();
