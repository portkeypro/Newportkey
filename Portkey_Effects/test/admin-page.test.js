// เทสหน้า ชุดเอฟเฟกต์ / คลังเสียง / คลังเอฟเฟกต์ ในหน้า กระเป๋า ของเมนู ADMIN
// (bridge ของ Portkey_Bag + Portkey_Effects จริง + dd.js ของ sixski-admin) กับเซิร์ฟจำลอง
// node Portkey_Effects/test/admin-page.test.js [โฟลเดอร์ภาพ]
const { chromium } = require("playwright");
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, ".."), REPO = path.join(ROOT, ".."), OUT = process.argv[2] || "";

function server() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pkfxui-"));
  const resDir = path.join(tmp, "resources", "Portkey_Effects");
  fs.mkdirSync(path.join(resDir, "server"), { recursive: true });
  fs.mkdirSync(path.join(resDir, "ui", "sounds"), { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  for (const f of fs.readdirSync(path.join(ROOT, "ui", "sounds"))) fs.copyFileSync(path.join(ROOT, "ui", "sounds", f), path.join(resDir, "ui", "sounds", f));
  fs.mkdirSync(path.join(resDir, "gamedata")); fs.copyFileSync(path.join(ROOT, "gamedata", "sounds.tsv"), path.join(resDir, "gamedata", "sounds.tsv"));
  const pages = [], events = [], played = [], stopped = [];
  const host = { registerPage: (d) => { pages.push(d); return true; }, can: () => true, log() {}, notify() {}, sidOf: (p) => p.id, menuKey: () => "home",
    pageEvent: (p, id, ev, d) => events.push([ev, d]), hold() { host.held = true; }, release() {}, refreshMenus() {}, refreshPage() {}, registerPerms() {}, unregisterPage() {} };
  const lib = { anims: [{ name: "ถือเค้ก", path: "/Game/A/HoldPose.HoldPose", cat: "ถือ" }, { name: "ดื่ม", path: "/Game/A/Drink.Drink", cat: "กิน" }], props: [{ name: "คัพเค้ก", path: "/Game/P/Cake.Cake", cat: "ของกิน", hold: { hand: "r", pose: "/Game/A/HoldPose.HoldPose" } }, { name: "ขวดยา", path: "/Game/P/Bottle.Bottle", cat: "ของ" }] };
  const bag = { library: () => lib, holdOf: () => ({}), equip() {}, items: () => [{ id: "glove", label: "ถุงมือ" }], catalog: () => ({ cake: { label: "คัพเค้ก", cmds: [{ name: "กิน", effects: [{ type: "fxset", set: "combo:demo" }] }] } }), savedPose: (x) => (/Cake/.test(x) ? "/Game/A/HoldPose.HoldPose" : ""), registerEffect() {}, count: () => 0 };
  const p = { id: 7, nickname: "Admin", location: () => ({ x: 0, y: 0, z: 0, yaw: 0 }), emit() {}, clearProp() {} };
  const ctx = { require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"), console: { log() {}, warn() {}, error() {} },
    setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {}, Date, Math, JSON,
    Fx: { create: () => ({}), destroy() {}, catalog: () => [{ path: "/Game/FX/Glow.Glow", name: "Glow" }, { path: "/Game/VFX/Crumbs.Crumbs", name: "Crumbs" }] }, Events: { on() {}, onClient() {}, emit() {} }, Exports: { get: (r) => { if (r === "sixski-admin") return host; if (r === "Portkey_Bag") return bag; throw new Error("no"); }, register() {} },
    PlayerManager: { getAll: () => [p] }, Buffer, Audio: { bankFor: () => "", playSoundForPlayer: (pl, ev) => { played.push(ev); return /pulse/.test(ev) ? 0 : played.length; }, stopSound() { stopped.push(1); } } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8"), ctx);
  vm.runInContext("startUp();", ctx);
  const page = pages[0];
  return { played, stopped, host, state: () => page.state(p), act: (t, d) => { events.length = 0; const r = page.act(p, t, d); return { r, events: events.splice(0) }; }, run: (c) => vm.runInContext(c, ctx) };
}
function bagState() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bagp-"));
  const resDir = path.join(tmp, "resources", "Portkey_Bag");
  fs.mkdirSync(path.join(resDir, "defaults"), { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  for (const f of ["items.json", "library.json"]) fs.copyFileSync(path.join(REPO, "Portkey_Bag", "defaults", f), path.join(resDir, "defaults", f));
  const pages = [];
  const host = { registerPage: (d) => { pages.push(d); return true; }, can: () => true, log() {}, notify() {}, sidOf: (p) => p.id, findPlayer: () => null, outranks: () => true, pageEvent() {}, release() {}, hold() {}, refreshPage() {}, registerPerms() {}, menuKey: () => "home" };
  const p = { id: 7, nickname: "Admin", accountId: "a7", location: () => ({ x: 0, y: 0, z: 0, yaw: 0 }), emit() {} };
  const ctx = { require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"), console: { log() {}, warn() {}, error() {} },
    setInterval: () => 0, clearInterval() {}, setTimeout: (f) => { f(); return 0; }, clearTimeout() {}, Date, Math, JSON,
    Events: { on() {}, onClient() {}, emit() {} }, Exports: { get: (r) => { if (r !== "sixski-admin") throw new Error("no"); return host; }, register() {} },
    PlayerManager: { getAll: () => [p] }, Character: { create: () => ({}), destroy() {} } };
  vm.runInNewContext(fs.readFileSync(path.join(REPO, "Portkey_Bag", "server", "main.js"), "utf8"), ctx);
  vm.runInContext(`startUp();`, ctx);
  return pages[0].state(p);
}

const SHELL = (look, first) => `<!doctype html><html data-look="1" ${look}><head><meta charset="utf-8"><link rel="stylesheet" href="/sixski-admin/ui/pridi.css"><link rel="stylesheet" href="/sixski-admin/ui/style.css"><link rel="stylesheet" href="/sixski-admin/ui/themes.css"><link rel="stylesheet" href="/sixski-admin/ui/dark.css"><link rel="stylesheet" href="/Portkey_Bag/ui/sixski-bridge.css"><link rel="stylesheet" href="/Portkey_Effects/ui/admin-ext.css"></head><body>
<div id="app" class="app" style="width:1240px!important;height:820px!important;max-width:none!important;max-height:none!important"><aside class="side"></aside><main class="main"><section id="content" class="content"></section></main></div>
<script>
  window.acts = []; window.EXT = {}; window.toasts = [];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const draw = () => { const f = EXT[SX.S.page]; if (f) (f.draw || (() => { document.getElementById("content").innerHTML = f.render(); }))(); };
  window.SX = { esc, S: { page: "bag" }, toast: (m) => toasts.push(m), go: (p) => { SX.S.page = p; draw(); }, get() {},
    act: (id, t, d) => (acts.push([id, t, d]), id !== "effects" ? null : window.srv(t, d).then((j) => { const o = JSON.parse(j); for (const [ev, x] of o.events) EXT.effects.event(ev, x); const m = typeof o.r === "string" ? o.r : o.r && (o.r.error || o.r.msg); if (m) toasts.push(m); EXT.effects.data(o.state); })),
    registerPage: (id, def) => { EXT[id] = def; } };
  for (const ev of ["click", "input", "change", "keydown"]) document.getElementById("content").addEventListener(ev, (e) => EXT[SX.S.page] && EXT[SX.S.page][ev] && EXT[SX.S.page][ev](e));
</script>
${(first === "fx" ? ["Effects", "Bag"] : ["Bag", "Effects"]).map((x) => `<script src="/Portkey_${x}/ui/sixski-bridge.js"></script>`).join("")}<script src="/sixski-admin/ui/dd.js"></script></body></html>`;

(async () => {
  const b = await chromium.launch(); let pass = 0, fail = 0;
  const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info === undefined ? "" : typeof info === "string" ? info : JSON.stringify(info)); } };
  const errs = [];
  async function open(look, first, bagState) {
    const S = server();
    S.run(`data.sets.push({ ...cleanSet({ name: "กินเค้ก", parts: [{ t: "hold", prop: "/Game/P/Cake.Cake", sec: 3, d: 0 }, { t: "snd", file: "pop.mp3", vol: 70, hear: "near", range: 15, d: 0.5 }, { t: "fx", path: "/Game/FX/Glow.Glow", where: "me", sec: 2, d: 1 }, { t: "st", k: "hp", v: 5, d: 0 }] }), id: "demo" })`);
    const page = await b.newPage({ viewport: { width: 1300, height: 860 }, deviceScaleFactor: OUT ? 2 : 1 });
    page.setDefaultTimeout(5000); page.on("pageerror", (e) => errs.push(e.message)); page.on("console", (m) => { if (m.type() === "error" && !/404/.test(m.text())) errs.push(m.text()); });
    await page.exposeFunction("srv", (t, d) => { const o = S.act(t, d); return JSON.stringify({ r: o.r, events: o.events, state: S.state() }); });
    await page.route("http://sx.test/**", (route) => {
      const u = new URL(route.request().url());
      if (u.pathname === "/") return route.fulfill({ body: SHELL(look, first), contentType: "text/html" });
      const f = path.join(REPO, decodeURIComponent(u.pathname));
      if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: "" });
      return route.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith(".css") ? "text/css" : f.endsWith(".mp3") ? "audio/mpeg" : "application/javascript" });
    });
    await page.goto("http://sx.test/");
    await page.waitForFunction(() => window.EXT.bag && window.EXT.effects && window.PKFx && window.PKFx.loaded && window.PKBagAdmin);
    await page.waitForTimeout(450);
    await page.evaluate(([bs, st]) => { EXT.bag.data(bs); EXT.effects.data(st); SX.go("bag"); }, [bagState, S.state()]);
    return { S, page };
  }
  const subs = (page) => page.$$eval("[data-sub]", (x) => x.map((e) => e.textContent.trim()));
  // คนที่แก้ได้เฉพาะชุด (ไม่มีสิทธิ์ไอเท็ม): เห็นแค่ชุด + คลังเสียง/เอฟเฟกต์
  const { S, page } = await open("", "fx", { ext: null, perms: {} });
  await page.waitForSelector("[data-fx-sel]");
  ok("fx-only admin: bag page opens on the set tab", (await page.$$("[data-fx-sel]")).length >= 5);
  ok("list shows where a set is used", /คัพเค้ก/.test(await page.textContent('[data-fx-sel="demo"]')), await page.textContent('[data-fx-sel="demo"]'));
  await page.click('[data-fx-sel="demo"]');
  ok("one page with every part", (await page.$$(".fxs-row:not(.fxs-h)")).length === 4);
  ok("held item: saved pose is the default, no position fields", (await page.$eval('[data-fx-f="0:clip"]', (e) => e.options[e.selectedIndex].textContent)) === "ท่า: ตามที่บันทึกไว้กับของ" && /มาจากหน้าไอเท็ม/.test(await page.textContent(".fxs-note")));
  if (OUT) await page.screenshot({ path: path.join(OUT, "light.png") });
  await page.fill('[data-fx-f="1:d"]', "1.4");
  ok("typing keeps focus and marks unsaved", await page.evaluate(() => document.activeElement.dataset.fxF === "1:d" && /ยังไม่บันทึก/.test(document.getElementById("fx-dirty").textContent)));
  await page.click('[data-fx-f="0:clip"]');
  ok("sixski-admin dropdown opens", await page.evaluate(() => window.SXdd && window.SXdd.isOpen())); await page.keyboard.press("Escape");
  await page.selectOption('[data-fx-f="0:clip"]', "/Game/A/Drink.Drink");
  await page.click('[data-fx-add="obj"]'); ok("add part", (await page.$$(".fxs-row:not(.fxs-h)")).length === 5);
  await page.click('[data-fx-pick="4"]'); await page.waitForFunction(() => document.querySelectorAll("#fx-pres [data-fx-pk]").length > 0, null, { timeout: 8000 });
  await page.fill("#fx-pq", "cauldron"); const nm = await page.textContent("#fx-pres [data-fx-pk] b"); await page.click("#fx-pres [data-fx-pk]");
  ok("object picker searches game models", /cauldron/i.test(nm) && /cauldron/i.test(await page.textContent('[data-fx-pick="4"]')), nm);
  // v3.8.0 🧩 Blueprint จาก FModel · ปุ่มหมวด · 🚫 ซ่อน
  await page.click('[data-fx-pick="4"]'); await page.click('[data-fx-psrc="bp"]'); await page.waitForFunction(() => document.querySelectorAll("#fx-pres [data-fx-pk]").length > 0, null, { timeout: 8000 });
  await page.click('[data-fx-pcat^="🧩"]'); await page.waitForTimeout(150);
  const bx = await page.$$eval("#fx-pres small", (x) => x.map((e) => e.textContent));
  ok("v3.8.0 BP list has the FModel extras as their own folder button, filter works", bx.length > 50 && bx.every((t) => /BP จาก FModel/.test(t)), bx.slice(0, 2));
  const first = await page.getAttribute("#fx-pres [data-fx-phide]", "data-fx-phide"); await page.click(`[data-fx-phide="${first}"]`); await page.waitForTimeout(250);
  ok("v3.8.0 🚫 hides a Blueprint: saved on server, gone from the list, can bring back", S.run("JSON.stringify(data.bpHide)") === JSON.stringify([first]) && !(await page.$(`[data-fx-pk="${first}"]`)) && !!(await page.$("[data-fx-punhide]")));
  if (OUT) await page.screenshot({ path: path.join(OUT, "bp-picker.png") });
  await page.click("[data-fx-pickx]");
  await page.click('[data-fx-aadd="4:fx"]'); await page.selectOption('[data-fx-a="4:0:path"]', "/Game/FX/Glow.Glow"); await page.selectOption('[data-fx-a="4:0:pos"]', "top");
  await page.click("[data-fx-save]"); await page.waitForTimeout(200);
  const sv = S.run('JSON.stringify(data.sets.find((s) => s.id === "demo"))'), J = JSON.parse(sv);
  ok("saved to server", J.parts.length === 5 && J.parts[0].clip === "/Game/A/Drink.Drink" && J.parts[1].d === 1.4 && J.parts[4].att[0].fu === 40, sv);
  ok("after save: same set, nothing pending", (await page.$eval("[data-fx-sel].on", (e) => e.dataset.fxSel)) === "demo" && !/ยังไม่บันทึก/.test(await page.textContent(".fxs-foot")));
  await page.click("[data-fx-try]"); await page.waitForTimeout(100);
  ok("try: menu shrinks", !!(await page.$("#pkb-shrink")) && (await page.evaluate(() => acts.some((a) => a[1] === "setTry"))));
  await page.click("#pkb-shrink button"); await page.waitForTimeout(100);
  await page.click("[data-fx-copy]"); await page.waitForTimeout(200);
  ok("copy opens the copy", /สำเนา/.test(await page.inputValue('[data-fx-s="name"]')));
  await page.click("[data-fx-new]"); await page.fill('[data-fx-s="name"]', "โบกมือ"); await page.click('[data-fx-add="hold"]'); await page.selectOption('[data-fx-f="0:clip"]', "/Game/A/Drink.Drink"); await page.click("[data-fx-save]"); await page.waitForTimeout(200);
  ok("new set saved and selected", S.run('data.sets.some((s) => s.name === "โบกมือ")') && (await page.inputValue('[data-fx-s="name"]')) === "โบกมือ");
  await page.fill("#fx-q", "กินเค้ก"); ok("search sets", (await page.$$("[data-fx-sel]")).length >= 1 && (await page.$$("[data-fx-sel]")).length <= 3);
  // ปุ่มจากหน้าฟาร์ม
  await page.evaluate(() => { SX.S.page = "farm"; document.getElementById("content").innerHTML = ""; const b = document.createElement("button"); b.dataset.fxsetGo = "demo"; b.id = "go"; document.body.append(b); b.click(); });
  ok("button on another page opens the set", await page.evaluate(() => SX.S.page === "bag" && document.querySelector("[data-fx-sel].on") ? document.querySelector('[data-fx-s="name"]').value === "กินเค้ก" : false), await page.evaluate(() => [SX.S.page, (document.querySelector('[data-fx-s="name"]') || {}).value, document.querySelectorAll("[data-fx-sel].on").length, document.getElementById("fx-dirty")?.textContent]));
  await page.evaluate(() => { PKBagAdmin.setSub("bag-lib", "fxsnd"); SX.go("bag"); }); await page.waitForTimeout(50);
  let tb = await page.$$eval(".tabs button", (x) => x.map((e) => e.textContent.trim()));
  await page.click('.tabs button:has-text("ค้นหาคลัง")'); ok("sound + effect libraries next to the others", JSON.stringify(await subs(page)).includes("เสียง") && JSON.stringify(await subs(page)).includes("เอฟเฟกต์"), [tb, await subs(page)]);
  ok("sound library lists files", (await page.$$("[data-fxl-hear]")).length >= 7);
  ok("v3.3.0 library shows the 7 game sounds with a Thai name box", (await page.$$("[data-fxl-gname]")).length === 7 && (await page.inputValue('[data-fxl-gname="diffindo_cast"]')) === "✂️ ร่าย Diffindo");
  await page.click('[data-fxl-hear="wwise:diffindo_cast"]'); await page.waitForTimeout(100);
  ok("▶ on a game sound plays it in game", S.played.includes("diffindo_cast"), S.played);
  await page.waitForSelector("#fx-player [data-fxp-stop]"); await page.waitForTimeout(1100);
  ok("v3.4.0 play bar: name, running time, stop button", /diffindo_cast/.test(await page.textContent("#fx-player")) && /กำลังเล่นในเกม/.test(await page.textContent("#fx-player")) && /0:0[1-9]/.test(await page.textContent(".fxp-t")), await page.textContent("#fx-player"));
  if (OUT) await page.screenshot({ path: path.join(OUT, "play-bar.png") });
  await page.click("[data-fxp-stop]"); await page.waitForTimeout(100);
  ok("⏹ stops the sound in game", S.stopped.length > 0 && !(await page.$("#fx-player [data-fxp-stop]")));
  await page.click('[data-fxl-hear="pop.mp3"]'); await page.waitForTimeout(150);
  ok("file sound uses the same bar", /pop\.mp3/.test(await page.textContent("#fx-player")));
  await page.click("[data-fxp-close]"); ok("✕ closes the bar", !(await page.isVisible("#fx-player")));
  await page.fill('[data-fxl-gname="diffindo_whoosh"]', "วืด"); await page.press('[data-fxl-gname="diffindo_whoosh"]', "Tab"); await page.waitForTimeout(150);
  ok("rename a game sound in the library", S.run('data.gsnd.find((g) => g.ev === "diffindo_whoosh").name') === "วืด");
  ok("v3.4.0 add boxes are at the top, above the list", await page.evaluate(() => { const a = document.querySelector(".fxl-add"), l = document.querySelector("#fxl-res"); return !!a && !!l && (a.compareDocumentPosition(l) & Node.DOCUMENT_POSITION_FOLLOWING) > 0; }));
  const up = Buffer.concat([Buffer.from("ID3"), Buffer.alloc(200 * 1024, 3)]);
  await page.setInputFiles("#fxl-up", { name: "Bell Ring.mp3", mimeType: "audio/mpeg", buffer: up }); await page.fill("#fxl-upname", "กระดิ่ง");
  await page.click("[data-fxl-upgo]"); await page.waitForFunction(() => document.querySelector('[data-fxl-fname="Bell-Ring.mp3"]'), null, { timeout: 8000 });
  ok("📤 upload from the page: file saved on server with its Thai name, shows with 🗑", S.run('JSON.stringify([data.uploads, data.fileNames])') === JSON.stringify([["Bell-Ring.mp3"], { "Bell-Ring.mp3": "กระดิ่ง" }]) && (await page.inputValue('[data-fxl-fname="Bell-Ring.mp3"]')) === "กระดิ่ง" && !!(await page.$('[data-fxl-fdel="Bell-Ring.mp3"]')) && !(await page.$('[data-fxl-fdel="pop.mp3"]')));
  await page.fill('[data-fxl-fname="pop.mp3"]', "ป๊อปป๊อป"); await page.press('[data-fxl-fname="pop.mp3"]', "Tab"); await page.waitForTimeout(150);
  ok("rename a file sound", S.run('data.fileNames["pop.mp3"]') === "ป๊อปป๊อป");
  await page.fill("#fxl-gev", "diffindo_projectile"); await page.fill("#fxl-gth", "ลูกคาถา"); await page.click("[data-fxl-gadd]"); await page.waitForTimeout(150);
  ok("🎮 add a game sound by typing its name at the top", S.run('JSON.stringify(data.gsnd.find((g) => g.ev === "diffindo_projectile"))') === JSON.stringify({ ev: "diffindo_projectile", name: "ลูกคาถา" }));
  await page.fill("#fxl-gev", "zz_nope"); await page.click("[data-fxl-gtry]"); await page.waitForTimeout(200);
  ok("v3.5.0 unknown typed name: bar turns red with the reason, not stuck", !!(await page.$("#fx-player.bad")) && /ไม่รู้จักชื่อนี้/.test(await page.textContent("#fx-player")), await page.textContent("#fx-player"));
  await page.click("[data-fxp-close]");
  if (OUT) await page.screenshot({ path: path.join(OUT, "lib-sounds.png") });
  await page.click('[data-fxl-mode="game"]'); await page.waitForSelector("#fxg-res [data-fxg-hear]");
  ok("🎮 tab lists game sounds with folder buttons", (await page.$$("#fxg-res [data-fxg-hear]")).length === 200 && (await page.$$("[data-fxg-top]")).length > 20);
  await page.fill("#fxg-q", "diffindo"); await page.waitForFunction(() => document.querySelectorAll("#fxg-res [data-fxg-hear]").length < 200);
  ok("search game sounds, ones in the library marked", (await page.$$("#fxg-res [data-fxg-hear]")).length > 5 && /ในคลัง/.test(await page.textContent("#fxg-res")) && (await page.evaluate(() => document.activeElement.id)) === "fxg-q");
  if (OUT) await page.screenshot({ path: path.join(OUT, "game-sounds.png") });
  await page.click('[data-fxg-hear="diffindo_pulse"]'); await page.waitForSelector("#fx-player.bad");
  ok("v3.4.0 bar says when the game won't play it", /เกมไม่ยอมเล่นเสียงนี้/.test(await page.textContent("#fx-player")) && !!(await page.$("[data-fxp-hide]")));
  if (OUT) await page.screenshot({ path: path.join(OUT, "play-bar-bad.png") });
  await page.click("[data-fxp-hide]"); await page.waitForTimeout(200);
  ok("🚫 hides it from the game list", S.run('JSON.stringify(data.gsHide)') === '["diffindo_pulse"]' && !(await page.$('[data-fxg-hear="diffindo_pulse"]')) && /ซ่อนไว้ 1/.test(await page.textContent("#fxg-res")));
  await page.fill("#fxg-q", "diffindo p"); await page.waitForTimeout(400);
  ok("hidden stays hidden on a new search", !(await page.$('[data-fxg-hear="diffindo_pulse"]')));
  S.run("data.gsHide = []"); await page.fill("#fxg-q", "diffindo"); await page.waitForTimeout(400);
  await page.fill('[data-fxg-name="diffindo_pulse"]', "พัลส์"); await page.click('[data-fxg-add="diffindo_pulse"]'); await page.waitForTimeout(200);
  ok("➕ adds with the typed Thai name", S.run('JSON.stringify(data.gsnd.find((g) => g.ev === "diffindo_pulse"))') === JSON.stringify({ ev: "diffindo_pulse", name: "พัลส์" }));
  await page.fill("#fxg-q", ""); await page.waitForTimeout(400); await page.click('[data-fxg-top="Music"]'); await page.waitForTimeout(200);
  ok("folder button narrows", (await page.$$eval("#fxg-res small", (x) => x.every((e) => /^Music/.test(e.textContent)))) && (await page.$$("#fxg-res small")).length > 0);
  // v3.7.0 📍 จุดเล่นเสียง
  S.run('slotRegister("Portkey_Treasure", [{ k: "near", name: "ใกล้สมบัติ", def: "/Portkey_Treasure/ui/sounds/sparkle.mp3" }, { k: "coins", name: "ได้เหรียญ", def: "/Portkey_Treasure/ui/sounds/chime.mp3" }])');
  await page.click('[data-fxg-top="Music"]'); await page.waitForTimeout(200);
  await page.click('[data-fxl-mode="slot"]'); await page.waitForSelector('[data-fxslot="Portkey_Treasure|near"]');
  ok("v3.7.0 📍 page lists each system's sound points with (เสียงเดิม)", /ล่าสมบัติ/.test(await page.textContent("#content")) && (await page.$$("[data-fxslot]")).length === 2 && (await page.inputValue('[data-fxslot="Portkey_Treasure|near"]')) === "");
  await page.selectOption('[data-fxslot="Portkey_Treasure|near"]', "wwise:diffindo_pulse"); await page.waitForTimeout(250);
  ok("v3.7.0 pick a library sound for a point: saved, shown picked", S.run('JSON.stringify(data.slots)') === '{"Portkey_Treasure":{"near":"wwise:diffindo_pulse"}}' && (await page.inputValue('[data-fxslot="Portkey_Treasure|near"]')) === "wwise:diffindo_pulse" && S.run('JSON.stringify(slotMap("Portkey_Treasure"))') === '{"near":"wwise:diffindo_pulse"}');
  if (OUT) await page.screenshot({ path: path.join(OUT, "slots.png") });
  await page.selectOption('[data-fxslot="Portkey_Treasure|near"]', ""); await page.waitForTimeout(250);
  ok("v3.7.0 back to (เสียงเดิม)", S.run('JSON.stringify(slotMap("Portkey_Treasure"))') === "{}");
  await page.click('[data-fxl-mode="lib"]');
  await page.click('[data-sub]:has-text("เอฟเฟกต์")'); await page.fill("#fxl-q", "glow"); ok("effect library search", (await page.$$(".fxl-row")).length === 1);
  // โหมดมืด + แอดมินเต็มสิทธิ์ (โหลดสคริปต์สลับลำดับ)
  const B = bagState(); const d2 = await open('data-dark="1"', "bag", B); await d2.page.click('.tabs button:has-text("ไอเท็ม")');
  const s2 = await subs(d2.page); ok("full admin: set tab after the item tabs", s2.length === 4 && /ชุดเอฟเฟกต์/.test(s2[3]), s2);
  await d2.page.click('[data-sub]:has-text("ชุดเอฟเฟกต์")'); await d2.page.click('[data-fx-sel="demo"]');
  if (OUT) await d2.page.screenshot({ path: path.join(OUT, "dark.png") });
  await d2.page.click('.tabs button:has-text("ค้นหาคลัง")'); const s3 = await subs(d2.page);
  ok("library order: poses, held, sounds, effects, pictures", s3.length === 6 && /เสียง/.test(s3[2]) && /เอฟเฟกต์/.test(s3[3]), s3);
  ok("no page errors", errs.length === 0, errs);
  await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

