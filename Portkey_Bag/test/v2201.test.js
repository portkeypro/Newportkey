// เทส v2.20.1 ดูก่อนเพิ่มพาธ / ▶▶ เล่นเอง / ตอบทั้งชุด: node Portkey_Bag/test/v2201.test.js [โฟลเดอร์ภาพ]
// ใช้เซิร์ฟ Portkey_Emote ตัวจริงใน vm
// เซิร์ฟจำลอง (vm) ตอบ libSearch / libAdd จริง · หน้า = sixski-bridge.js + admin-ext.js จริง
const { chromium } = require("playwright");
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");

const EM = path.join(ROOT, "..", "Portkey_Emote");
function emote() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bagem-")), res = path.join(tmp, "resources", "Portkey_Emote"), data = path.join(tmp, "data", "Portkey_Emote");
  fs.mkdirSync(data, { recursive: true }); for (const f of ["package.json", "defaults", "gamedata"]) fs.cpSync(path.join(EM, f), path.join(res, f), { recursive: true });
  const all = fs.readFileSync(path.join(EM, "gamedata", "anims.tsv"), "utf8").split("\n").filter((l) => l && l[0] !== "#").map((l) => l.split("\t")[1].trim()).filter((p) => !/_ADD|FACE|Lipsync|Layered|_Aim_|_BL_|_Tr_/i.test(p.split("/").pop()));
  const poses = {}; all.slice(0, 300).forEach((p, i) => { poses[p] = i % 50 === 9 ? { bad: "sunk", b: "sunk", r: "d", l: "d", a: ["dd", "dd"], mv: 0, s: 3 } : { b: i % 3 ? "stand" : "sit", r: i % 4 ? "d" : "fd", l: "d", a: [i % 4 ? "dd" : "fd", "dd"], f: [i % 8 ? 0 : 6, 0, null, null], mv: i % 2 ? 2 : 40, lp: i % 5 ? 30 : 1, s: 5 }; });
  fs.writeFileSync(path.join(data, "posebook.json"), JSON.stringify({ v: 1, poses }));
  let api = null; const on = {};
  const ctx = { require, process, Buffer, __dirname: path.join(res, "server"), console: { log() {}, warn() {}, error() {} }, setTimeout: () => 1, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    Events: { on: (n, f) => (on[n] ||= []).push(f), onClient() {}, emit() {} }, Exports: { register: (n, a) => { api = a; }, get: () => null }, PlayerManager: { getAll: () => [] }, Chat: { sendToPlayer() {} } };
  vm.runInNewContext(fs.readFileSync(path.join(EM, "server", "main.js"), "utf8"), ctx); for (const f of on.resourceStart || []) f("Portkey_Emote");
  return api;
}
let EAPI = emote();
function server() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bagbr-"));
  const resDir = path.join(tmp, "resources", "Portkey_Bag");
  fs.mkdirSync(path.join(resDir, "defaults"), { recursive: true });
  fs.mkdirSync(path.join(resDir, "gamedata"), { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  for (const f of ["items.json", "library.json"]) fs.copyFileSync(path.join(ROOT, "defaults", f), path.join(resDir, "defaults", f));
  for (const f of ["anims.tsv", "props.tsv"]) fs.copyFileSync(path.join(ROOT, "gamedata", f), path.join(resDir, "gamedata", f));
  const pages = [], events = [];
  const host = { registerPage: (d) => { pages.push(d); return true; }, can: () => true, log() {}, notify() {}, sidOf: (p) => p.id, findPlayer: () => null, outranks: () => true,
    pageEvent: (p, id, ev, d) => events.push([ev, d]), release() {}, hold() {}, refreshPage() {}, registerPerms() {}, menuKey: () => "home" };
  const p = { id: 7, nickname: "Admin", accountId: "a7", location: () => ({ x: 0, y: 0, z: 0, yaw: 0 }), emit() {}, clearProp() {} };
  const ctx = { require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"), console: { log() {}, warn() {}, error() {} },
    setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {}, Date, Math, JSON,
    Events: { on() {}, onClient() {}, emit() {} }, Exports: { get: (r) => { if (r === "Portkey_Emote" && EAPI) return EAPI; if (r !== "sixski-admin") throw new Error("no"); return host; }, register() {} },
    PlayerManager: { getAll: () => [p] }, Character: { create: () => ({}), destroy() {} } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8"), ctx);
  vm.runInContext(`startUp();`, ctx);
  const page = pages[0];
  return { state: () => page.state(p), act: (t, d) => { events.length = 0; const r = page.act(p, t, d); return { r, events: events.splice(0) }; }, run: (c) => vm.runInContext(c, ctx) };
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
<script src="/Portkey_Bag/ui/sixski-bridge.js"></script></body></html>`;

(async () => {
  const S = server();
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(5000);
  const errs = []; page.on("pageerror", (e) => errs.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); if (process.env.DBG) console.log("C", m.text()); });
  // ส่ง act ไปเซิร์ฟจำลองแล้วคืน event + state ใหม่ (แบบที่ sixski-admin ทำ)
  await page.exposeFunction("srv", (t, d) => { const out = S.act(t, d); return JSON.stringify({ r: out.r, events: out.events, state: S.state() }); });
  await page.route("http://sx.test/**", (route) => {
    const u = new URL(route.request().url());
    if (u.pathname === "/") return route.fulfill({ body: SHELL.replace("window.acts.push([t, d])", "(window.acts.push([t, d]), window.srv(t, d).then((j) => { const o = JSON.parse(j); for (const [ev, x] of o.events) window.PAGE.event(ev, x); if (typeof o.r === 'string') window.toasts = (window.toasts || []).concat(o.r); window.PAGE.data(o.state); }))"), contentType: "text/html" });
    const f = path.join(ROOT, u.pathname.replace(/^\/Portkey_Bag\//, ""));
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith(".css") ? "text/css" : "application/javascript" });
  });
  await page.goto("http://sx.test/");
  let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info ?? ""); } };
  const shot = async (n) => { if (process.argv[2]) await page.screenshot({ path: path.join(process.argv[2], n + ".png") }); };
  await page.addStyleTag({ content: "#content{padding:12px;max-width:1000px;background:#121215;height:780px;overflow:auto}" });
  await page.waitForFunction(() => window.PKAdmin && window.PAGE);
  await page.evaluate((st) => { window.PAGE.data(st); document.getElementById("content").innerHTML = window.PAGE.render(); }, S.state());
  const settle = () => page.waitForTimeout(200);
  const lastAct = (t) => page.evaluate((k) => (window.acts.filter((a) => a[0] === k).pop() || [])[1], t);
  const rows = () => page.$$eval("#bag-lib-list .lrow:not(.edit)", (x) => x.map((r) => ({ t: r.querySelector(".ptags") ? r.querySelector(".ptags").textContent : "", p: r.querySelector("[data-bag-try]").dataset.bagTry, gone: r.classList.contains("gone") })));
  const F = async (k) => { await page.click(`[data-bag-libf="${k}"]`); await settle(); };
  const C = async (k) => { await page.click(`[data-bag-libcheck="${k}"]`); await settle(); };
  await page.click('#content .tabs button:has-text("ค้นหาคลัง")'); await page.click('[data-bag-libmode="game"]'); await settle();
  const P = (k) => `/Game/Animation/Human/Stations/Standing/AD_STN_STND_Reading_${k}_ANM.AD_STN_STND_Reading_${k}_ANM`;
  const toast = () => page.evaluate(() => (window.toasts || []).slice(-1)[0] || ""), label = () => page.textContent("#pkb-shrink"), clip = async () => (await lastAct("preview")).clips[0];
  const nLib = () => S.run("library.anims.length"), pasteBox = "#bag-lib-path";
  // ---- ดูก่อนเพิ่ม ----
  const have = S.run("library.anims[0]"), n0 = nLib();
  await page.click('[data-bag-libmode="mine"]'); await settle();
  await page.fill(pasteBox, "สวัสดี"); ok("พาธผิด = บอก", /ไม่พบพาธ/.test(await page.textContent("#bag-lib-pinfo")));
  await page.fill(pasteBox, `${have.path}\n${P("Enter").split(".")[0]}\nPhoenix/Content/${P("Exit").slice(6)}`);
  ok("หลายพาธ + บอกว่ามีแล้วชื่ออะไร", /พบ 3 พาธ/.test(await page.textContent("#bag-lib-pinfo")) && (await page.textContent("#bag-lib-pinfo")).includes(have.name));
  await shot("1-paste"); await page.click("[data-bag-libseepath]"); await settle();
  ok("ดูก่อน: เล่นท่า ยังไม่เพิ่ม บอกชื่อที่มีอยู่", (await clip()) === have.path && nLib() === n0 && (await label()).includes(`ชื่อ "${have.name}"`) && !(await page.$("#pkb-shrink [data-bag-brq]")));
  await page.keyboard.press("ArrowRight"); await settle(); ok("ไม่มี .ชื่อ ก็เติมให้", (await clip()) === P("Enter")); await shot("2-paste-browse");
  await page.keyboard.press("Escape"); await settle(); ok("Esc = ไม่เพิ่ม ข้อความที่วางยังอยู่", nLib() === n0 && (await page.inputValue(pasteBox)).includes("Reading_Exit"));
  await page.click("[data-bag-libseepath]"); await settle(); await page.keyboard.press("ArrowRight"); await settle(); await page.fill("#pkb-shrink [data-bag-brname]", "หยิบหนังสือ"); await page.click("#pkb-shrink [data-bag-brsave]"); await settle();
  ok("⭐ เก็บ = เข้าคลัง", S.run(`library.anims.some((x) => x.path === ${JSON.stringify(P("Enter"))} && x.name === "หยิบหนังสือ")`)); await page.keyboard.press("Escape"); await settle();
  await page.fill("#bag-lib-name", "อ่าน"); await page.click("[data-bag-libaddpath]"); await settle();
  ok("เพิ่มเลย = เฉพาะที่ยังไม่มี แล้วล้างช่อง", nLib() === n0 + 2 && S.run(`library.anims.some((x) => x.name === "อ่าน")`));
  // ---- ทั้งชุด ----
  await page.click('[data-bag-libmode="game"]'); await settle();
  await C("todo"); let R = await rows(); await page.click(`[data-bag-try="${R[0].p}"]`); await settle();
  const info = (p) => EAPI.poseInfo(p), order = () => EAPI.poseSearch({ limit: 100 }).rows.map((x) => x.path), O = order();
  let i = 0; while (info(O[i]).set < 2) { await page.keyboard.press("ArrowRight"); await settle(); i++; }
  const before = O.filter((p) => info(p).ownGuess).length; await shot("3-set"); await page.keyboard.press("2"); await settle();
  ok("กด 2 = ทั้งชุดมีของ", before - O.filter((p) => info(p).ownGuess).length > 1 && info(O[i]).own && info(O[i]).ownGuess === false);
  const j = O.indexOf(await clip()); ok("ข้ามท่าในชุดที่ตอบแล้ว", j > i + 0 && info(O[j]).ownGuess === true && O.slice(i, j).every((p) => info(p).ownGuess === false), `${i}->${j}`);
  // ---- เล่นเอง ----
  await page.selectOption("#pkb-shrink [data-bag-brsec]", "1"); await page.keyboard.press("Space"); await settle(); ok("เว้นวรรค = เล่นเอง", /⏸ พัก/.test(await label())); await shot("4-auto");
  await page.waitForTimeout(3400); await page.keyboard.press("Space"); await settle(); const at = await clip(), k = O.indexOf(at);
  ok("ผ่านไปไม่กด = มือเปล่า", k > j && O.slice(j, k).every((p) => info(p).own === false || info(p).ownGuess === false) && info(O[j]).own === false && info(O[j]).v === "", `${j}->${k}`);
  ok("ท่าที่ค้างอยู่ยังไม่ถูกจด", info(at).ownGuess === true); await page.waitForTimeout(1500); ok("พัก = หยุดจริง", (await clip()) === at);
  await page.keyboard.press("Space"); await settle(); await page.keyboard.press("ArrowLeft"); await settle(); ok("← ย้อน = พักให้เอง", /▶▶ เล่นเอง/.test(await label()));
  const back = await clip(); await page.keyboard.press("2"); await settle(); ok("ย้อนไปแก้เป็นมีของได้", info(back).own === true);
  await page.click("#pkb-shrink [data-bag-brauto]"); await page.click("#pkb-shrink [data-bag-brname]"); await page.keyboard.type("a b"); ok("พิมพ์ชื่อ = พัก และเว้นวรรคพิมพ์ได้", (await page.inputValue("#pkb-shrink [data-bag-brname]")) === "a b" && /▶▶ เล่นเอง/.test(await label()));
  const lum = await page.$$eval("#pkb-shrink .cam button:not(.on), #pkb-shrink .mark button, #pkb-shrink .auto button", (x) => x.map((e) => getComputedStyle(e).color)); ok("ตัวหนังสือปุ่มสีอ่อน", lum.length > 5 && lum.every((c) => c.match(/\d+/g).slice(0, 3).every((v) => v > 180)), lum.join());
  // ข้ามหน้า + ปิดระหว่างเล่น
  await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press("Escape"); await settle();
  R = await rows(); for (const r of EAPI.poseSearch({ check: "todo", limit: 60 }).rows.slice(0, 59)) EAPI.poseNote({}, r.path, { own: false });
  const next = EAPI.poseSearch({ check: "todo", limit: 3 }).rows.map((x) => x.path); await C(""); await C("todo"); R = await rows(); ok("หน้ายังไม่ตรวจเริ่มที่ท่าถัดไป", R[0].p === next[0]);
  await page.click(`[data-bag-try="${R[59].p}"]`); await settle(); await page.keyboard.press("1"); await settle(); const q = await clip();
  ok("ตอบท่าสุดท้ายของหน้า = ไปหน้าถัดไป ไม่ข้าม", !R.some((x) => x.p === q) && info(q).ownGuess === true);
  await page.keyboard.press("Space"); await page.keyboard.press("Escape"); const m0 = await page.evaluate(() => window.acts.length); await page.waitForTimeout(1500); ok("ปิดระหว่างเล่นเอง = หยุด", (await page.evaluate(() => window.acts.length)) <= m0 + 2);
  // ---- ของในมือ: เล่นเอง ดูเฉย ๆ ----
  await page.click('[data-sub="bag-lib:props"]'); await page.click('[data-bag-libmode="game"]'); await settle(); const G = await rows(); await page.click(`[data-bag-try="${G[0].p}"]`); await settle(); await page.keyboard.press("Space"); await page.waitForTimeout(1500);
  ok("ของ: เลื่อนให้ดู ไม่จด", (await lastAct("preview")).prop !== G[0].p && S.run("Object.keys(propNotes).length") === 0); await page.keyboard.press("Escape"); await settle();
  ok("no page errors", errs.length === 0, errs.join(" | "));
  console.log(`\n${pass} passed, ${fail} failed`);
  await b.close(); process.exit(fail ? 1 : 0);
})();
