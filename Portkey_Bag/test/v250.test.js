// เทส v2.5.0 ของในมือหมุน/เลื่อนได้จริง (offset แบบตกปลา) · แถบ Z · มือเปล่า · กล้องไล่ดู · รูปจากเว็บไม่เด้งขึ้นบน: node Portkey_Bag/test/v250.test.js [ภาพ.png]
// เซิร์ฟจำลอง (vm) ตอบ libSearch / libAdd จริง · หน้า = sixski-bridge.js + admin-ext.js จริง
const { chromium } = require("playwright");
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");

function server() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bagbr-"));
  const resDir = path.join(tmp, "resources", "Portkey_Bag");
  fs.mkdirSync(path.join(resDir, "defaults"), { recursive: true });
  fs.mkdirSync(path.join(resDir, "gamedata"), { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  for (const f of ["items.json", "library.json"]) fs.copyFileSync(path.join(ROOT, "defaults", f), path.join(resDir, "defaults", f));
  for (const f of ["anims.tsv", "props.tsv"]) fs.copyFileSync(path.join(ROOT, "gamedata", f), path.join(resDir, "gamedata", f));
  fs.cpSync(path.join(ROOT, "ui", "img", "items"), path.join(resDir, "ui", "img", "items"), { recursive: true });
  const pages = [], events = [];
  const host = { registerPage: (d) => { pages.push(d); return true; }, can: () => true, log() {}, notify() {}, sidOf: (p) => p.id, findPlayer: () => null, outranks: () => true,
    pageEvent: (p, id, ev, d) => events.push([ev, d]), release() {}, hold() {}, refreshPage() {}, registerPerms() {}, menuKey: () => "home" };
  const p = { id: 7, nickname: "Admin", accountId: "a7", location: () => ({ x: 0, y: 0, z: 0, yaw: 0 }), emit() {}, clearProp() { this.props = []; }, equipProp(prop, o) { (this.props = this.props || []).push([prop, o]); (this.equips = this.equips || []).push([prop, o]); } };
  const ctx = { require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"), console: { log() {}, warn() {}, error() {} },
    setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {}, Date, Math, JSON,
    Events: { on() {}, onClient() {}, emit() {} }, Exports: { get: (r) => { if (r !== "sixski-admin") throw new Error("no"); return host; }, register() {} },
    PlayerManager: { getAll: () => [p] }, Character: { create: () => ({}), destroy() {} } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8"), ctx);
  vm.runInContext(`startUp();`, ctx);
  const page = pages[0];
  return { p, state: () => page.state(p), act: (t, d) => { events.length = 0; const r = page.act(p, t, d); return { r, events: events.splice(0) }; }, run: (c) => vm.runInContext(c, ctx) };
}

const SHELL = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/Portkey_Bag/ui/sixski-bridge.css"></head><body style="background:#345">
<div id="app" class="app"><main><div id="content"></div></main></div>
<script>
  window.acts = [];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  window.SX = { esc, S: { page: "bag" }, toast: (m) => (window.toasts = (window.toasts || []).concat(m)), act: (id, t, d) => window.acts.push([t, d]),
    registerPage: (id, def) => { if (id === "bag") window.PAGE = def; } };
  // ปุ่ม Esc / Home ของเมนู ADMIN = ปิดเมนู (แบบ sixski-admin ui/app.js)
  window.addEventListener("keydown", (e) => { if (e.key === "Escape" || e.key === "Home") window.closed = (window.closed || 0) + 1; });
  for (const ev of ["click", "input", "change", "keydown"]) document.getElementById("content").addEventListener(ev, (e) => window.PAGE && window.PAGE[ev] && window.PAGE[ev](e));
</script>
<script src="/Portkey_Bag/ui/sixski-bridge.js"></script><script src="/sixski-admin/ui/dd.js"></script><link rel="stylesheet" href="/sixski-admin/ui/style.css"></body></html>`;



(async () => {
  const S = server();
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1280, height: 800 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
  await page.exposeFunction("srv", (t, d) => { const out = S.act(t, d); return JSON.stringify({ r: out.r, events: out.events, state: S.state() }); });
  const WEBIDX = { dirs: { "icons/items": Array.from({ length: 120 }, (_, i) => `UI_T_Test${i}.png`) } };
  await page.route("https://cdn.tools.deniz.cyou/**", (route) => {
    const u = new URL(route.request().url());
    if (u.pathname === "/index.json") return route.fulfill({ body: JSON.stringify(WEBIDX), contentType: "application/json" });
    if (u.pathname.endsWith(".json")) return route.fulfill({ body: "{}", contentType: "application/json" });
    return route.fulfill({ status: 404, body: "" });
  });
  await page.route("http://sx.test/**", (route) => {
    const u = new URL(route.request().url());
    if (u.pathname === "/") return route.fulfill({ body: SHELL.replace("window.acts.push([t, d])", "(window.acts.push([t, d]), window.srv(t, d).then((j) => { const o = JSON.parse(j); for (const [ev, x] of o.events) window.PAGE.event(ev, x); if (typeof o.r === 'string') window.toasts = (window.toasts || []).concat(o.r); window.PAGE.data(o.state); }))"), contentType: "text/html" });
    const f = u.pathname.startsWith("/sixski-admin/") ? path.join(ROOT, "..", u.pathname) : path.join(ROOT, u.pathname.replace(/^\/Portkey_Bag\//, ""));
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith(".css") ? "text/css" : "application/javascript" });
  });
  await page.goto("http://sx.test/");
  let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info || ""); } };
  await page.waitForFunction(() => window.PKAdmin && window.PAGE && window.SXdd);
  await page.evaluate((st) => { window.PAGE.data(st); document.getElementById("content").innerHTML = window.PAGE.render(); }, S.state());
  const settle = (ms) => page.waitForTimeout(ms || 200);
  const actsOf = (t) => page.evaluate((t) => window.acts.filter((a) => a[0] === t).map((a) => a[1]), t);
  const last = async (t) => (await actsOf(t)).pop();
  const emits = (code) => S.run(`(() => { const out = []; const p = PlayerManager.getAll()[0]; p.emit = (e, d) => out.push([e, typeof d === "string" ? JSON.parse(d) : d]); ${code}; return JSON.stringify(out); })()`);
  const prop0 = S.run("game.props[0].path");

  // ---- server: ส่งค่าหมุน/เลื่อนแบบตกปลา (offset) ----
  ok("รูปที่มากับกระเป๋า 3 รูป อยู่ในคลังพร้อมชื่อ", ["กล่องไพ่ไฟ (ดำ)", "กล่องไพ่ไฟ (ขาว)", "ชุดหมากรุกพกพา"].every((n) => JSON.parse(S.run("JSON.stringify(scanImages())")).some((x) => x.name === n && x.cat === "items" && !x.isNew)));
  ok("version 2.34.0", S.run("VERSION") === "2.34.0" && JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).version === "2.34.0");
  S.run(`PlayerManager.getAll()[0].equips = []`);
  S.run(`extActions.preview(PlayerManager.getAll()[0], { prop: ${JSON.stringify(prop0)}, seconds: 5, hold: { hand: "r", scale: 1.5, ox: 2, oy: -3, oz: 4, rp: 10, ry: 20, rr: 30 } })`);
  const eq0 = S.run(`JSON.stringify(PlayerManager.getAll()[0].equips[0][1])`);
  const o0 = JSON.parse(eq0);
  ok("equip sends offset {x,y,z,pitch,yaw,roll,scale}", o0.offset && o0.offset.x === 2 && o0.offset.y === -3 && o0.offset.z === 4 && o0.offset.pitch === 10 && o0.offset.yaw === 20 && o0.offset.roll === 30 && o0.offset.scale === 1.5 && !o0.rotation, eq0);
  S.run(`PlayerManager.getAll()[0].equips = []`);
  S.run(`extActions.preview(PlayerManager.getAll()[0], { prop: ${JSON.stringify(prop0)}, seconds: 5, hold: { hand: "r" } })`);
  ok("no adjust = plain equip (socket only)", S.run(`JSON.stringify(PlayerManager.getAll()[0].equips[0][1])`) === JSON.stringify({ socket: S.run(`HOLD_SOCKET.r`) }));
  ok("cleanHold keeps oz / rr (clamped)", S.run(`JSON.stringify(cleanHold({ oz: 99, rr: -500 }))`) === JSON.stringify({ hand: "r", scale: 1, ox: 0, oy: 0, oz: 50, rp: 0, ry: 0, rr: -180 }));
  ok("default hold pose = Mallowsweet_Offer (no goblet)", /Mallowsweet_Offer/.test(S.run("DEFAULT_HOLD_POSE")) && S.run(`game.anims.some((x) => x.path === DEFAULT_HOLD_POSE)`));

  // ---- server: มือเปล่า ----
  let ev = JSON.parse(emits(`extActions.preview(p, { prop: ${JSON.stringify(prop0)}, seconds: 5, pose: "none" })`));
  ok("pose none: no anim, stops old anim", !ev.some(([e]) => e === "pkbag:preview") && ev.some(([e]) => e === "pkbag:previewStop"), JSON.stringify(ev));
  S.act("holdPoseSave", { pose: "none" });
  ok("🖐️ ท่าถือเริ่มต้น = มือเปล่า saved", S.run("settings.holdPose") === "none");
  ev = JSON.parse(emits(`extActions.preview(p, { prop: ${JSON.stringify(prop0)}, seconds: 5 })`));
  ok("default มือเปล่า -> no anim for unposed props", !ev.some(([e]) => e === "pkbag:preview"));
  S.act("holdPoseSave", { pose: "" });
  S.act("libAdd", { kind: "props", path: prop0, name: "ของทดสอบ", pose: "none" });
  ok("library prop saved with pose none", S.run(`library.props.find((x) => x.path === ${JSON.stringify(prop0)}).pose`) === "none");
  ok("api poseOf hides none (other resources see no pose)", S.run(`bagApi.poseOf(${JSON.stringify(prop0)})`) === "", S.run(`typeof bagApi`));

  // ---- v2.5.1 ⏸ ค้างท่า ----
  ev = JSON.parse(emits(`extActions.preview(p, { prop: ${JSON.stringify(prop0)}, seconds: 30, browse: true, freeze: true, clips: [game.anims[0].path] })`));
  ok("freeze with prop -> preview freeze:true", (ev.find(([e]) => e === "pkbag:preview") || [])[1].freeze === true);
  ev = JSON.parse(emits(`extActions.preview(p, { seconds: 30, browse: true, freeze: true, clips: [game.anims[0].path] })`));
  ok("freeze ignored for anim-only browse", !(ev.find(([e]) => e === "pkbag:preview") || [])[1].freeze);
  S.run(`extActions.previewStop(PlayerManager.getAll()[0])`);

  // ---- server: กล้อง ----
  ev = JSON.parse(emits(`extActions.preview(p, { clips: [game.anims[0].path], seconds: 30, browse: true }); extActions.preview(p, { clips: [game.anims[1].path], seconds: 30, browse: true })`));
  ok("browse: camera on sent once", ev.filter(([e, d]) => e === "pkbag:cam" && d.on === true).length === 1, JSON.stringify(ev));
  ev = JSON.parse(emits(`extActions.cam(p, { mode: "half", zoom: 9, turn: 500 })`));
  const cm = (ev.find(([e]) => e === "pkbag:cam") || [])[1] || {};
  ok("cam action: mode + clamped zoom / turn", cm.on === true && cm.mode === "half" && cm.zoom === 2 && cm.turn === 90, JSON.stringify(cm));
  ev = JSON.parse(emits(`extActions.cam(p, { mode: "weird" })`));
  ok("cam action: bad mode ignored", !("mode" in ev[0][1]));
  ev = JSON.parse(emits(`extActions.previewStop(p)`));
  ok("stop browse: camera off", ev.some(([e, d]) => e === "pkbag:cam" && d.on === false));
  ev = JSON.parse(emits(`extActions.previewStop(p)`));
  ok("stop again: no extra camera off", !ev.some(([e]) => e === "pkbag:cam"));

  // ---- client: กล้อง (จำลอง API เกม) ----
  const cli = (() => {
    const handlers = {}, calls = [];
    const rec = (n) => (...a) => { calls.push([n, ...a]); return true; };
    const ctx = { console: { log() {}, warn() {}, error() {} }, setTimeout: (f) => { f(); return 1; }, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, JSON, Math, Number, Date, Object, String, Array,
      Events: { on: (e, f) => { handlers[e] = f; }, emit: rec("emit"), emitServer: rec("emitServer") }, Key: { bind() {}, unbind() {} }, Game: { notify() {} }, Web: { createView: () => 1, destroyView() {}, emit() {}, on() {} },
      LocalPlayer: { getPosition: () => ({ x: 1, y: 2, z: 100 }), getRotation: () => ({ yaw: 10 }), stopPlayerInput: rec("stopInput"), restorePlayerInput: rec("restoreInput"), anchor: rec("anchor"), releaseAnchor: rec("releaseAnchor"), playClip: rec("playClip"), stopEmote: rec("stopEmote") },
      CreatorPreview: { setCamera: rec("setCamera"), restoreCamera: rec("restoreCamera") } };
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, "client", "main.js"), "utf8"), ctx);
    return { handlers, calls };
  })();
  cli.handlers["pkbag:cam"](JSON.stringify({ on: true }));
  ok("client cam on: front camera + stop walking", cli.calls.some((c) => c[0] === "setCamera" && c[1].dist === 470) && cli.calls.some((c) => c[0] === "stopInput"));
  cli.calls.length = 0;
  cli.handlers["pkbag:cam"](JSON.stringify({ on: true, mode: "half", zoom: 0.5 }));
  ok("client half + zoom -> closer camera", cli.calls.some((c) => c[0] === "setCamera" && c[1].dist === 115 && c[1].height === 70));
  cli.handlers["pkbag:cam"](JSON.stringify({ on: true, turn: 30 }));
  ok("client turn = anchor with new yaw", cli.calls.some((c) => c[0] === "anchor" && c[1].yaw === 40));
  cli.handlers["pkbag:preview"](JSON.stringify({ clips: ["/Game/A.A"], seconds: 3, keep: true }));
  ok("client: normal preview loops", cli.calls.some((c) => c[0] === "playClip" && c[2].loop === true));
  cli.calls.length = 0;
  cli.handlers["pkbag:preview"](JSON.stringify({ clips: ["/Game/A.A"], seconds: 3, keep: true, freeze: true }));
  ok("client: ⏸ ค้างท่า = play once + hold last frame", cli.calls.some((c) => c[0] === "playClip" && c[2].loop === false && c[2].hold === true));
  cli.calls.length = 0;
  cli.handlers["pkbag:previewStop"]();
  ok("anim stop while camera on: still can't walk", !cli.calls.some((c) => c[0] === "restoreInput"));
  cli.handlers["pkbag:cam"](JSON.stringify({ on: false }));
  ok("client cam off: restore camera + anchor + walking", ["restoreCamera", "releaseAnchor", "restoreInput"].every((n) => cli.calls.some((c) => c[0] === n)));
  cli.calls.length = 0;
  cli.handlers["pkbag:cam"](JSON.stringify({ on: true }));
  cli.handlers["portkey:uiOpen"](false);
  ok("closing ADMIN menu restores camera", cli.calls.some((c) => c[0] === "restoreCamera"));

  // ---- UI: แผงไล่ดูของในมือ ----
  await page.click('#content .tabs button:has-text("ค้นหาคลัง")');
  await page.click('#content [data-sub="props"], #content button:has-text("ของในมือ")').catch(() => {});
  await page.waitForSelector("[data-bag-libmode]");
  await page.click('[data-bag-libmode="game"]'); await settle();
  await page.waitForSelector("[data-bag-try]");
  const keys = await page.$$eval("[data-bag-try]", (xs) => xs.map((x) => x.dataset.bagTry));
  const k = keys.find((x) => x !== prop0) || keys[0];
  await page.click(`[data-bag-try="${k}"]`); await settle();
  const names = await page.$$eval("#pkb-shrink .sl span", (xs) => xs.map((x) => x.textContent));
  ok("panel: เลื่อน Z + หมุน Z sliders", names.includes("เลื่อน Z (ขึ้น-ลง)") && names.includes("หมุน Z (ตะแคง)") && (await page.$$("#pkb-shrink input[type=range][data-bag-brh]")).length === 7, names.join(","));
  await page.$eval('#pkb-shrink [data-bag-brh="rr"]', (el) => { el.value = "45"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.$eval('#pkb-shrink [data-bag-brh="oz"]', (el) => { el.value = "6"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await settle(400);
  let pv = await last("preview");
  ok("drag Z sliders -> sent", pv.hold.rr === 45 && pv.hold.oz === 6 && (await page.textContent('#pkb-shrink [data-bag-brhv="rr"]')) === "45°");
  ok("⏸ ค้างท่า on by default", (await actsOf("preview")).filter((x) => !x.reequip).pop().freeze === true && (await page.textContent("#pkb-shrink [data-bag-brfreeze]")).includes("ค้างท่า"));
  await page.click("#pkb-shrink [data-bag-brfreeze]"); await settle();
  pv = await last("preview");
  ok("click -> ▶ เล่นวน, resend without freeze, keeps values", pv.freeze === false && pv.hold.rr === 45 && !pv.reequip && (await page.textContent("#pkb-shrink [data-bag-brfreeze]")).includes("เล่นวน"));
  await page.click("#pkb-shrink [data-bag-brfreeze]"); await settle();
  ok("click again -> ⏸ ค้างท่า", (await last("preview")).freeze === true);
  ok("pose list has มือเปล่า", await page.$eval('#pkb-shrink [data-bag-brpose]', (s) => [...s.options].some((o) => o.value === "none" && /มือเปล่า/.test(o.textContent))));
  await page.selectOption("#pkb-shrink [data-bag-brpose]", "none"); await settle();
  pv = await last("preview");
  ok("pick มือเปล่า -> pose none, no clips, keeps values", pv.pose === "none" && !pv.clips && pv.hold.rr === 45, JSON.stringify(pv));
  ok("panel has camera buttons + zoom", !!(await page.$('#pkb-shrink [data-bag-brcam="half"]')) && !!(await page.$('#pkb-shrink [data-bag-brturn="30"]')) && !!(await page.$("#pkb-shrink [data-bag-brzoom]")));
  await page.click('#pkb-shrink [data-bag-brcam="half"]'); await settle();
  ok("🎥 ครึ่งตัว -> cam mode half + button lit", (await last("cam")).mode === "half" && await page.$eval('#pkb-shrink [data-bag-brcam="half"]', (x) => x.classList.contains("on")));
  await page.click('#pkb-shrink [data-bag-brturn="-30"]'); await settle();
  ok("⟲ -> cam turn -30", (await last("cam")).turn === -30);
  await page.$eval("#pkb-shrink [data-bag-brzoom]", (el) => { el.value = "1.4"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await settle(400);
  ok("zoom slider -> cam zoom", (await last("cam")).zoom === 1.4 && (await page.textContent("#pkb-shrink [data-bag-brzv]")) === "×1.4");
  await page.keyboard.press("ArrowRight"); await settle();
  ok("next item: camera mode kept", await page.$eval('#pkb-shrink [data-bag-brcam="half"]', (x) => x.classList.contains("on")));
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  await page.keyboard.press("Escape"); await settle();
  ok("Esc ends browse", !(await page.$("#pkb-shrink")));

  // ---- UI: ✏️ ปรับการถือ + ท่าถือเริ่มต้น มีมือเปล่า ----
  await page.click('[data-bag-libmode="mine"]').catch(() => {}); await settle();
  ok("🖐️ ท่าถือเริ่มต้น has มือเปล่า", await page.$eval("#bag-holdpose", (s) => [...s.options].some((o) => o.value === "none")).catch(() => false));
  const hb = await page.$("[data-bag-hold]");
  if (hb) { await hb.click(); await settle(); }
  ok("✏️ hold editor has Z sliders", !!(await page.$('[data-bag-hv="oz"]')) && !!(await page.$('[data-bag-hv="rr"]')));

  // ---- UI: รูปจากเว็บ ไม่เด้งขึ้นบน ----
  await page.click('#content button:has-text("รูปจากเว็บ")'); await settle(600);
  await page.waitForSelector(".wgal [data-bag-wpick]");
  const gal = await page.$(".wgal");
  const scrollable = await gal.evaluate((g) => g.scrollHeight > g.clientHeight + 50);
  await settle(500); await page.$eval(".wgal", (g) => { g.scrollTop = 600; }); await settle(200);
  const st0 = await page.$eval(".wgal", (g) => g.scrollTop);
  const target = await page.evaluate(() => { const g = document.querySelector(".wgal"); const r = g.getBoundingClientRect(); const bs = [...g.querySelectorAll("[data-bag-wpick]")]; const b = bs.find((x) => { const q = x.getBoundingClientRect(); return q.top > r.top + 10 && q.bottom < r.bottom - 10; }); return b && b.dataset.bagWpick; });
  await page.evaluate((t) => document.querySelector(`.wgal [data-bag-wpick="${t}"]`).click(), target); await settle(300);
  const st1 = await page.$eval(".wgal", (g) => g.scrollTop);
  ok("gallery scrolls on its own", scrollable && st0 > 0, `${scrollable} ${st0}`);
  ok("☐ เลือก keeps gallery scroll position", Math.abs(st1 - st0) < 2, `${st0} -> ${st1}`);
  ok("☐ เลือก focuses its name box", await page.evaluate((t) => document.activeElement && document.activeElement.dataset.bagWnm === t, target));
  await page.keyboard.type("x");
  await page.click(`.wgal [data-bag-wpick="${target}"]`).catch(() => {}); await settle(300);
  const realErrs = errs.filter((e) => !/status of 404/.test(e)); ok("no page errors", realErrs.length === 0, realErrs.join(" | "));
  console.log(`\n${pass} passed, ${fail} failed`);
  await b.close(); process.exit(fail ? 1 : 0);
})();
