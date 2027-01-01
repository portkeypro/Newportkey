// เทส v2.20.0 บัญชีท่า / ของในมือ (ปุ่มกรอง ✔ ✎ ✖ ปุ่ม 1 2 3): node Portkey_Bag/test/v2200.test.js [โฟลเดอร์ภาพ]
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
  let R = await rows();
  ok("ป้ายของท่าที่สแกนแล้ว · ท่าจมดินถูกซ่อน", R.length === 60 && R.some((x) => /🧍 ยืน.*(🖐️ มือเปล่า|🥤 มีของ)\?.*นิ่ง.*5 วิ/.test(x.t)) && !R.some((x) => /จมดิน/.test(x.t)), R[0].t);
  await shot("1-list");
  await F("stand"); await F("point"); R = await rows();
  ok("กรองยืน + ชี้นิ้ว: ไม่มีท่ายื่นแขนที่นิ้วไม่ชี้", R.length > 5 && R.every((x) => /🧍 ยืน/.test(x.t) && /👉 ชี้นิ้ว/.test(x.t)));
  await shot("2-filter");
  await page.click('[data-bag-libf=""]'); await settle();
  const p0 = R[0].p; await page.fill("#bag-lq", p0.split(".").pop()); await page.waitForTimeout(600);
  await page.click(`[data-bag-mk="${p0}"][data-v="ok"]`); await settle(); R = await rows();
  ok("✔ = ยืนยันป้ายที่เห็น", EAPI.poseInfo(p0).v === "ok" && !/มือเปล่า\?/.test(R.find((x) => x.p === p0).t) && EAPI.poseInfo(p0).by === "Admin");
  await page.click(`[data-bag-mk="${p0}"][data-v="ok"]`); await settle(); ok("กด ✔ ซ้ำ = ยกเลิก", EAPI.poseInfo(p0).v === "");
  await page.click(`[data-bag-mkedit="${p0}"]`); await page.fill('[data-bag-mf="name"]', "ชี้นิ้วสวย"); await page.selectOption('[data-bag-mf="b"]', "sit"); await page.selectOption('[data-bag-mf="own"]', "1");
  await page.selectOption('[data-bag-mf="prop"]', { index: 1 }); await shot("3-edit"); await page.click("[data-bag-mksave]"); await settle();
  const e = EAPI.poseInfo(p0); ok("✎ แก้ชื่อ ท่า ของติดมา จับคู่ของ", e.th === "ชี้นิ้วสวย" && e.b === "sit" && e.own === true && !!e.prop && e.v === "ok", JSON.stringify(e));
  await page.fill("#bag-lq", "ชี้นิ้วสวย"); await page.waitForTimeout(600); ok("ค้นด้วยชื่อไทยที่ตั้ง", (await rows()).length === 1);
  await page.click(`[data-bag-mk="${p0}"][data-v="bad"]`); await settle(); ok("✖ = จางลง", (await rows())[0].gone);
  await C("bad"); ok("เรียกดูที่ใช้ไม่ได้", (await rows()).some((x) => x.p === p0)); await page.click(`[data-bag-mk="${p0}"][data-v="bad"]`); await settle(); await C("");
  ok("เรียกคืนแล้วกลับมา", (await rows()).some((x) => x.p === p0));
  // ---- ไล่ดู + 1 2 3 ----
  await page.fill("#bag-lq", ""); await page.waitForTimeout(600); await C("todo");
  R = await rows(); const all = EAPI.poseSearch({ check: "todo", limit: 100 }).rows.map((x) => x.path);
  await page.click(`[data-bag-try="${R[0].p}"]`); await settle(); await shot("4-browse");
  // ส่วนนี้เทสทีละท่า · ทั้งชุดอยู่ใน v2201
  await page.evaluate(() => { const e = document.createElement("input"); e.type = "checkbox"; e.dataset.bagBrset = "1"; (document.querySelector("#pkb-shrink .mark") || document.body).appendChild(e); e.checked = false; e.dispatchEvent(new Event("change", { bubbles: true })); });
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent("keydown", { code: "Digit1", key: "ๅ" }))); await settle();
  ok("ปุ่ม 1 (แป้นไทย) = มือเปล่า แล้วไปท่าถัดไป", EAPI.poseInfo(all[0]).own === false && EAPI.poseInfo(all[0]).v === "ok" && (await lastAct("preview")).clips[0] === all[1]);
  await page.keyboard.press("2"); await settle(); await page.keyboard.press("3"); await settle();
  ok("ปุ่ม 2 = มีของ · 3 = ใช้ไม่ได้", EAPI.poseInfo(all[1]).own === true && !EAPI.poseInfo(all[1]).ownGuess && EAPI.poseInfo(all[2]).v === "bad" && (await lastAct("preview")).clips[0] === all[3]);
  await page.fill("#pkb-shrink [data-bag-brname]", "ท่า 123"); await page.click('#pkb-shrink [data-bag-brmark="ok"]'); await settle();
  ok("พิมพ์ชื่อในแผง (มีเลข) แล้ว ✔ = เก็บชื่อด้วย", EAPI.poseInfo(all[3]).th === "ท่า 123" && EAPI.poseInfo(all[3]).v === "ok");
  await page.click('#pkb-shrink [data-bag-brmark="edit"]'); await page.selectOption('#pkb-shrink [data-bag-mf="b"]', "lie"); await shot("5-browse-edit"); await page.click("#pkb-shrink [data-bag-mksave]"); await settle();
  ok("✎ ในแผง", EAPI.poseInfo(all[4]).b === "lie" && (await lastAct("preview")).clips[0] === all[5]);
  for (let i = 5; i < 62; i++) { await page.keyboard.press("1"); await page.waitForTimeout(60); }
  await settle();
  ok("ไล่ยืนยันข้ามหน้าในกลุ่มยังไม่ตรวจ: ไม่มีท่าถูกข้าม", all.slice(0, 62).every((x) => EAPI.poseInfo(x).v), all.slice(0, 62).findIndex((x) => !EAPI.poseInfo(x).v));
  ok("ดูอยู่ท่าที่ 63", (await lastAct("preview")).clips[0] === all[62]);
  await page.keyboard.press("Escape"); await settle(); await C("");
  // ---- ของในมือ ----
  await page.click('[data-sub="bag-lib:props"]'); await page.click('[data-bag-libmode="game"]'); await settle();
  const st = S.state().ext; ok("ของในมือครบ 21,621 · เปิดมาเห็นที่น่าจะถือได้ก่อน", st.gameTotals.props === 21621 && (await lastAct("libSearch")).f[0] === "hold" && (await rows()).every((x) => /น่าจะถือได้/.test(x.t)));
  await shot("6-props");
  await page.fill("#bag-lq", "ตะกร้า"); await page.waitForTimeout(600); const bs = await rows(); ok("ค้นไทย ตะกร้า", bs.length > 3 && bs.every((x) => /basket/i.test(x.p)));
  await page.fill("#bag-lq", "wall"); await page.waitForTimeout(600); const few = (await rows()).length; await F("hold-off"); const W = await rows(); ok("ทั้งหมด = ค้นกำแพงเจอ", W.length === 60 && few < 60);
  await page.click(`[data-bag-mk="${W[0].p}"][data-v="ok"]`); await settle(); await F("hold"); ok("✔ ของที่ไม่อยู่ในกลุ่ม = ย้ายเข้ากลุ่มถือได้", (await rows()).some((x) => x.p === W[0].p));
  await page.fill("#bag-lq", "goblet"); await page.waitForTimeout(600); const G = await rows(); await page.click(`[data-bag-try="${G[0].p}"]`); await settle(); await shot("7-props-browse");
  await page.keyboard.press("2"); await settle(); ok("ปุ่ม 2 = ใหญ่ไป แล้วไปชิ้นถัดไป", S.run(`propNotes[${JSON.stringify(G[0].p)}].v`) === "big" && (await lastAct("preview")).prop === G[1].p);
  await page.keyboard.press("Escape"); await settle();
  ok("เก็บเข้าคลัง = หมวดสั้น", (S.act("libAdd", { kind: "props", path: G[1].p, name: "แก้วทอง" }), S.run(`library.props.find((x) => x.name === "แก้วทอง").cat`)) === "แก้ว", S.run(`library.props.find((x) => x.name === "แก้วทอง").cat`));
  ok("ข้อมูลปลอมไม่รับ", [{ kind: "props", path: "/Game/No.No", d: { v: "ok" } }, { kind: "props", path: "x", d: {} }, { kind: "x", path: G[1].p, d: {} }, { kind: "anims", path: p0 }].every((q) => S.act("libMark", q).r.error));
  // ---- ไม่มี Portkey_Emote ----
  EAPI = null; await page.click('[data-sub="bag-lib:anims"]'); await page.fill("#bag-lq", "drink"); await page.waitForTimeout(600);
  ok("ไม่มี Portkey_Emote: ค้นด้วยชื่อได้ มีคำบอก ไม่มีปุ่มยืนยัน", (await page.$$("#bag-lib-list [data-bag-try]")).length > 10 && /Portkey_Emote v1\.7\.0/.test(await page.textContent("#bag-lib-filter")) && !(await page.$("[data-bag-mk]")));
  ok("no page errors", errs.length === 0, errs.join(" | "));
  console.log(`\n${pass} passed, ${fail} failed`);
  await b.close(); process.exit(fail ? 1 : 0);
})();
