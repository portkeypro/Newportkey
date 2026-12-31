// เทส v2.10.0 ถือของค้าง (กด X เลิกถือ) · v2.10.2 ถือแล้วเดินได้ + ปุ่มสูงสุดตอนทิ้ง: node Portkey_Bag/test/v2100.test.js
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info === undefined ? "" : JSON.stringify(info)); } };
const PROP = "/Game/Gameplay/Nurturing/Herbology/Herbs/Meshes/SM_Roses_Stage4.SM_Roses_Stage4";
const CLIP = "/Game/Animation/Human/Hu_BM_Item_Potion_Idle_anm.Hu_BM_Item_Potion_Idle_anm";
function boot() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bag2100-"));
  const resDir = path.join(tmp, "resources", "Portkey_Bag");
  fs.mkdirSync(path.join(resDir, "defaults"), { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  fs.copyFileSync(path.join(ROOT, "defaults", "items.json"), path.join(resDir, "defaults", "items.json"));
  const out = [], handlers = {}, ev = {}, timers = [];
  const p = { id: 1, nickname: "P", accountId: "a1", house: "", props: [], cleared: 0,
    location: () => ({ x: 0, y: 0, z: 0, yaw: 0 }), emit: (e, d) => out.push([e, JSON.parse(d)]),
    equipProp(path) { this.props.push(path); }, clearProp() { this.cleared++; this.props = []; } };
  const ctx = { require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"), console: { log() {}, warn() {}, error() {} },
    setInterval: () => 0, clearInterval() {}, setTimeout: (f, ms) => { if (ms === undefined || ms < 1000) { f(); return 0; } timers.push(f); return timers.length; }, clearTimeout: (id) => { if (id) timers[id - 1] = null; }, Date, Math, JSON,
    Events: { on: (n, f) => { ev[n] = f; }, onClient: (n, f) => { handlers[n] = f; }, emit() {} }, Exports: { get: () => { throw new Error("no"); }, register() {} },
    PlayerManager: { getAll: () => [p] }, Character: { create: () => ({}), destroy() {} } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8"), ctx);
  const R = (c) => vm.runInContext(c, ctx);
  const a = R(`acct`)(p); a.items = { water: 3, rice: 2 };
  const setCmd = (id, fx, consume) => R(`catalog[${JSON.stringify(id)}].cmds = [{ id: "c1", name: "ถือ", consume: ${consume || 0}, cooldown: 0, closeBag: true, effects: [cleanEffect(${JSON.stringify(fx)})] }];`);
  const runTimers = () => { const l = timers.splice(0); l.forEach((f) => f && f()); };
  return { R, a, p, out, handlers, ev, setCmd, runTimers, c: (n, d) => handlers[n](p, d), last: (n) => out.filter((x) => x[0] === n).pop() };
}
{
  const S = boot();
  const fx = S.R(`cleanEffect`)({ type: "anim", clips: [CLIP], prop: PROP, seconds: 10, keep: true });
  ok("cleanEffect keeps keep:true with a prop", fx && fx.keep === true, fx);
  ok("keep dropped when no prop", !S.R(`cleanEffect`)({ type: "anim", clips: [CLIP], keep: true }).keep);
  S.setCmd("water", { type: "anim", clips: [CLIP], prop: PROP, seconds: 10, keep: true });
  S.c("pkbag:use", { itemId: "water", cmd: "i:c1" });
  ok("hold: prop equipped", S.p.props[0] === PROP, S.p.props);
  const h = S.last("pkbag:hold");
  ok("hold: client told on + label + clips", h && h[1].on === true && h[1].clips[0] === CLIP && !!h[1].label, h);
  ok("hold: used event has no timed clip (walkable)", S.last("pkbag:used")[1].clips.length === 0);
  S.runTimers();
  ok("hold: no timer clears the prop", S.p.cleared === 0 && S.p.props.length === 1);
  S.c("pkbag:holdStop", {});
  ok("X: prop cleared + client told off", S.p.cleared === 1 && S.last("pkbag:hold")[1].on === false);
  S.c("pkbag:holdStop", {});
  ok("X again: nothing more", S.p.cleared === 1);
  // ของหมดจากกระเป๋า (ใช้แล้วไม่หมด) = เลิกถือเอง
  S.c("pkbag:use", { itemId: "water", cmd: "i:c1" });
  S.c("pkbag:drop", { itemId: "water", qty: 3 });
  ok("item gone from bag: hold stops", S.p.cleared === 2 && S.last("pkbag:hold")[1].on === false);
  // ใช้ของที่ถือแบบตั้งเวลาระหว่างถือ = เลิกถือแบบค้าง
  S.a.items.water = 2;
  S.c("pkbag:use", { itemId: "water", cmd: "i:c1" });
  S.setCmd("rice", { type: "anim", clips: [CLIP], prop: PROP, seconds: 5 });
  S.c("pkbag:use", { itemId: "rice", cmd: "i:c1" });
  ok("timed prop replaces the hold", S.last("pkbag:hold")[1].on === false && S.last("pkbag:used")[1].clips[0] === CLIP);
  S.runTimers();
  ok("timed prop clears after its seconds", S.p.cleared >= 3);
  // ตั้งเวลาแล้วรีบใช้ถือค้าง: ตัวจับเวลาเก่าต้องไม่ถอดของที่ถือค้าง
  S.setCmd("rice", { type: "anim", clips: [CLIP], prop: PROP, seconds: 5 });
  S.c("pkbag:use", { itemId: "rice", cmd: "i:c1" });
  const before = S.p.cleared;
  S.c("pkbag:use", { itemId: "water", cmd: "i:c1" });
  S.runTimers();
  ok("old timer cancelled by a new hold", S.p.cleared === before && S.p.props.length > 0, { before, cleared: S.p.cleared, props: S.p.props, hold: S.last("pkbag:hold") });
  // ใช้แล้วหมด (consume 1): ถือจนกด X
  S.c("pkbag:holdStop", {});
  S.a.items.rice = 1;
  S.setCmd("rice", { type: "anim", clips: [CLIP], prop: PROP, seconds: 5, keep: true }, 1);
  S.c("pkbag:use", { itemId: "rice", cmd: "i:c1" });
  S.R(`refreshBag`)(S.p);
  ok("consumed on use: still held until X", S.last("pkbag:hold")[1].on === true && S.p.props.length === 1);
  S.ev.playerDisconnect(S.p);
  ok("disconnect forgets the hold", !S.R(`holding`).has(1));
}
// หน้าจอ: ปุ่มสูงสุดตอนทิ้ง + ป้ายถือของ
(async () => {
  const { chromium } = require("playwright");
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => window.sent.push([n, p ? JSON.parse(p) : null]); });
  await page.goto("file://" + path.join(ROOT, "ui", "hold.html"));
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("pk:data", { detail: JSON.stringify({ label: "ช่อดอกกุหลาบ", icon: "💐" }) })));
  ok("hold chip shows label + X hint", (await page.textContent("#chip")).includes("ช่อดอกกุหลาบ") && (await page.textContent("#chip")).includes("เลิกถือ") && await page.isVisible("#chip"));
  ok("hold chip told client it is ready", (await page.evaluate(() => window.sent)).some((x) => x[0] === "pk:ready"));
  await page.goto("file://" + path.join(ROOT, "ui", "bag.html"));
  const S = boot(); S.a.items = { water: 37 };
  S.R(`openBag`)(S.p);
  const data = S.out.find((e) => e[0] === "pkbag:ui")[1].data;
  await page.evaluate((d) => { window.dispatchEvent(new CustomEvent("pk:boot", { detail: JSON.stringify({}) })); window.dispatchEvent(new CustomEvent("pk:data", { detail: JSON.stringify(d) })); }, data);
  await page.waitForTimeout(300);
  await page.evaluate(() => { dlgState = { kind: "drop", itemId: "water", amt: "1", err: "" }; drawDlg(); });
  await page.click('#dlg [data-all="1"]');
  ok("drop dialog: สูงสุด fills 37", (await page.inputValue("#d-amt")) === "37");
  await page.click('[data-d="dropOk"]');
  await page.waitForTimeout(100);
  const dr = (await page.evaluate(() => window.sent)).filter((x) => x[0] === "pk:drop").pop();
  ok("drop sends 37", dr && dr[1].qty === 37, dr);
  // ---- v2.10.2 client: เล่นท่าช่วงบนไม่ได้ = แบบเดิม หยุดท่าตอนเดิน (จำลอง API เกม) ----
  {
    const handlers = {}, calls = [], down = new Set(); let tick = null, posing = null;
    const rec = (n) => (...x) => { calls.push([n, ...x]); return true; };
    const ctx = { console: { log() {}, warn() {}, error() {} }, setTimeout: (f) => { f(); return 1; }, clearTimeout() {}, setInterval: (f) => { tick = f; return 7; }, clearInterval: (id) => { if (id === 7) tick = null; }, JSON, Math, Number, Date, Object, String, Array,
      Events: { on: (e, fn) => { handlers[e] = fn; }, emit: rec("emit"), emitServer: rec("emitServer") }, Key: { bind() {}, unbind() {}, isDown: (k) => down.has(k) }, Game: { notify() {} }, Web: { createView: () => 1, destroyView() {}, emit() {}, on() {} },
      LocalPlayer: { stopPlayerInput: rec("stopInput"), restorePlayerInput: rec("restoreInput"), playClip: (c, o) => { if (o && o.upperBody) return false; posing = c; calls.push(["playClip", c]); return true; }, stopEmote: () => { posing = null; calls.push(["stopEmote"]); return true; } } };
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, "client", "main.js"), "utf8"), ctx);
    const run = (n) => { for (let i = 0; i < n; i++) tick && tick(); };
    handlers["pkbag:hold"](JSON.stringify({ on: true, label: "ดอกกุหลาบ", clips: [CLIP] }));
    ok("client hold: pose starts + watcher on", posing === CLIP && !!tick);
    down.add("w"); run(1);
    ok("press W: pose stops so the player can walk", posing === null);
    run(10);
    ok("keep walking: pose stays off", posing === null);
    down.clear(); run(3);
    ok("stand still < 0.5 s: still no pose", posing === null);
    run(3);
    ok("stand still 0.5 s: pose comes back", posing === CLIP);
    down.add("space"); run(1);
    ok("jump (space) also stops the pose", posing === null);
    down.clear(); run(6);
    handlers["pkbag:hold"](JSON.stringify({ on: false }));
    ok("hold off: watcher stopped + pose stopped", tick === null && posing === null);
  }
  ok("no page errors", errs.length === 0, errs);
  await b.close();
  console.log(`${pass}/${pass + fail} passed`); if (fail) process.exit(1);
})();
