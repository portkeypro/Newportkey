// ปุ่มลัดวาร์ปเลือกจากสถานที่ที่ปักไว้ (v1.31.0) + หน้าที่ตัดของซ้ำออก · node sixski-admin/test/shortcut-place.test.js [ภาพ.png]
const { chromium } = require("playwright");
const path = require("path"), fs = require("fs"), vm = require("vm");
let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i || ""); } };
const PINS = [{ id: "p1", name: "ห้องโถงใหญ่", icon: "🏰", cat: "ปราสาท", x: 10, y: 20, z: 30 }, { id: "p2", name: "ฮอกส์มี้ด", icon: "📍", cat: "หมู่บ้าน", x: 1, y: 2, z: 3 }];
// ---------- ฝั่งเซิร์ฟ: เอาเฉพาะส่วนปุ่มลัดมารัน ----------
function server() {
  const src = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8");
  const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found: " + a); return src.slice(i, j); };
  const w = { pins: JSON.parse(JSON.stringify(PINS)), moved: [], notes: [], old: false };
  const ctx = { w, Exports: { get: (n) => (n === "sixski-warp" ? (w.old ? {} : { pins: () => w.pins }) : null) }, clip: (v, n) => String(v == null ? "" : v).replace(/[<>]/g, "").trim().slice(0, n), newId: () => "n", num: (v, d) => (Number.isFinite(Number(v)) && v != null ? Number(v) : d),
    menu: { items: [{ kind: "short", id: "s1", name: "ลัด" }], shortcuts: {} }, menuSees: () => true, notify: (p, m, good) => w.notes.push([m, good !== false]), can: () => true, outranks: () => true, allPlayers: () => [1, 2, 3], target: () => 1, log() {}, nameOf: String,
    moveTo: (p, at) => { w.moved.push([p, at.x, at.y, at.z]); return true; }, saveMenu() {}, pushMenu() {}, sendData: (p, k, d) => { w.data = [k, d]; }, ACTIONS: {} };
  vm.createContext(ctx);
  vm.runInContext(`${cut("/** สถานที่ที่แอดมินปักไว้", "// ---------------------------------------------------------------------\n// 🧩")}\nconst M = {${cut("  scSave: [true", "  // ป้ายบนจอของฉัน")}};\nglobalThis.M = M; globalThis.withPins = withPins;`, ctx);
  return { w, ctx };
}
{
  const { w, ctx } = server(), run = (btn) => ctx.M.scRun[1](1, { page: "s1", btn });
  ctx.M.scSave[1](1, { page: "s1", buttons: [{ id: "a", k: "w", name: "ไปโถง", place: "p1", pn: "x", x: null, y: null, z: null, who: "me" }, { id: "b", k: "w", name: "เดิม", x: 7, y: 8, z: 9, who: "me" }, { id: "c", k: "w", name: "ทุกคน", place: "p2", who: "all" }, { id: "d", k: "w", name: "ไม่มีที่" }] });
  const L = ctx.menu.shortcuts.s1;
  ok("place saved without coordinates, button with nothing refused", L.length === 3 && L[0].place === "p1" && !("x" in L[0]) && !("pn" in L[0]), JSON.stringify(L));
  run("a"); ok("goes to the pinned place", w.moved.pop().join() === "1,10,20,30");
  w.pins[0].x = 500; run("a"); ok("pin moved: button follows", w.moved.pop().join() === "1,500,20,30");
  run("b"); ok("old button with its own coordinates still works", w.moved.pop().join() === "1,7,8,9");
  run("c"); ok("bring everyone to a place", w.moved.length === 3 && w.moved[1].join() === "2,101,2,3", JSON.stringify(w.moved));
  ok("menu shows the place name", ctx.withPins(L)[0].pn === "ห้องโถงใหญ่" && ctx.withPins(L)[1] === L[1]);
  w.moved = []; w.pins = w.pins.slice(1); run("a"); ok("deleted place: says so, nobody moved", !w.moved.length && /ถูกลบ/.test(w.notes.at(-1)[0]) && w.notes.at(-1)[1] === false);
  ok("deleted place: empty name for the menu", ctx.withPins(L)[0].pn === "");
  w.old = true; run("a"); ok("old sixski-warp: says which version", /1\.7\.0/.test(w.notes.at(-1)[0]));
  ctx.M.scPins[1](1); ok("old sixski-warp: list = null", w.data[0] === "warpPins" && w.data[1] === null);
}
// ---------- หน้าเมนู ----------
(async () => {
  const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; if (d) window.sent.push(d); }; });
  await page.goto("file://" + path.join(__dirname, "..", "ui", "index.html"));
  const fire = (name, d) => page.evaluate(([n, x]) => window.dispatchEvent(new CustomEvent(n, { detail: x })), [name, d]);
  const txt = () => page.$eval("#content", (e) => e.textContent), last = (a) => page.evaluate((x) => window.sent.filter((s) => s.action === x).pop(), a);
  const shortcuts = { s1: [{ id: "a", k: "w", icon: "📍", name: "โถง", place: "p1", pn: "ห้องโถงใหญ่", who: "me" }, { id: "b", k: "w", icon: "📍", name: "เดิม", x: 7, y: 8, z: 9, who: "me" }, { id: "c", k: "w", icon: "📍", name: "หาย", place: "zz", pn: "", who: "me" }] };
  const items = [{ id: "s1", kind: "short", name: "ลัด", ranks: [] }, { id: "needscfg", kind: "page", page: "needscfg", name: "สถานะตัวละคร", ranks: [] }, { id: "give", kind: "page", page: "give", name: "แจกของ", ranks: [] }];
  await fire("ui:boot", { pos: null, perms: { needsCfg: true, warp: true, bagItems: true }, head: true, lv: 0, me: { name: "A", id: "1" }, state: {}, players: [{ id: "1", nickname: "A", name: "A" }], exts: [], menu: { items, shortcuts, head: true } });
  await page.evaluate(() => go("sc:s1"));
  ok("rows: place name, old coordinates, deleted warning", /📍 ห้องโถงใหญ่/.test(await txt()) && /7, 8, 9/.test(await txt()) && /ถูกลบแล้ว/.test(await txt()), await txt());
  await page.click('[data-sc="edit"]'); ok("edit asks for the places", !!(await last("scPins")));
  await fire("ui:data", { kind: "warpPins", data: PINS });
  await page.evaluate(() => buttonForm("w", null, (x) => { window.made = x; }));
  ok("form lists places by group, no coordinate box", (await page.$$eval("#bf-place optgroup", (l) => l.map((e) => e.label).join())) === "ปราสาท,หมู่บ้าน" && !(await page.$("#bf-xyz")));
  await page.fill("#bf-name", "ไปหมู่บ้าน"); await page.$eval("#bf-place", (e) => { e.value = "p2"; e.dispatchEvent(new Event("change", { bubbles: true })); });
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  await page.click("#sheet-box [data-ok]"); const made = await page.evaluate(() => window.made);
  ok("new button keeps the place id", made && made.place === "p2" && made.x === null, JSON.stringify(made));
  await page.evaluate(() => buttonForm("w", { id: "b", k: "w", name: "เดิม", x: 7, y: 8, z: 9 }, (x) => { window.made = x; }));
  await page.click("#sheet-box [data-ok]"); ok("old button saved unchanged keeps coordinates", await page.evaluate(() => window.made.x === 7 && !window.made.place));
  await page.evaluate(() => { window.made = null; buttonForm("w", { id: "c", k: "w", name: "หาย", place: "zz" }, (x) => { window.made = x; }); });
  await page.click("#sheet-box [data-ok]"); ok("deleted place must be picked again", (await page.evaluate(() => window.made)) === null);
  await page.evaluate(() => closeSheet()); await fire("ui:data", { kind: "warpPins", data: [] });
  await page.evaluate(() => buttonForm("w", null, () => {})); ok("no places yet: offers the places page", /ยังไม่มีสถานที่/.test(await page.$eval("#sheet-box", (e) => e.textContent)));
  await page.evaluate(() => closeSheet());
  // ของซ้ำที่ตัดออก
  await page.evaluate(() => { S.scEdit = null; go("needscfg"); });
  await fire("ui:data", { kind: "needsCfg", data: { available: true, cfg: { decayPerMinute: { food: 2, water: 3, energy: 0 }, activity: { idle: 1, walk: 1, run: 1 }, warnAt: 30, critAt: 10, pauseWhileOffline: true } } });
  const starve = { on: true, everySec: 10, foodPct: 2, waterPct: 2, downMin: 5, expLoss: 50, chat: true, deathDown: true, wakeHpPct: 30, reviveFood: 30, reviveWater: 30, hospital: null };
  await fire("ui:data", { kind: "hudCfg", data: { available: true, cfg: { mana: { max: 100, regen: 1, defaultCost: 1, costs: {}, block: true, unblockAt: 10 }, hud: { pos: "bl" }, starve, knownSpells: [] } } });
  await fire("ui:data", { kind: "lvTable", data: { available: true, maxLv: 2, max: 1000, set: { hp: {}, mp: { 1: 180 } }, rows: [{ lv: 1, hp: null, mp: 180, mpSet: true }, { lv: 2, hp: null, mp: 180 }] } });
  const t = await txt();
  ok("needs page: no food list, no free eating, no flat max mana", !/ของกิน \/ ของดื่ม|กิน\/ดื่มฟรี|\/eat/.test(t) && !(await page.$('[data-hd="max"]')) && /หมดใน/.test(t), t.slice(0, 300));
  ok("mana refill time uses the table", /Lv 1 จาก 0 ถึงเต็มใน 3 นาที/.test(t), t);
  ok("level table summary: own HP when empty", /เลือด ยังไม่ตั้ง \(ใช้เลือดเดิมของตัวละคร\)/.test(t) && !/เพิ่มต่อเลเวล ·|มานาเต็มด้านบน/.test(t), t);
  await page.evaluate(() => go("give")); ok("give page: no student card tab", !/บัตรนักเรียน/.test(await txt()));
  ok("no page errors", !errs.length, errs.join("|"));
  await b.close(); console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
})();
