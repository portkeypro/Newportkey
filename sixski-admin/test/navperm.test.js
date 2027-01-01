// เทส v1.12.0: ค้นหาเมนูซ้าย · หุบกลุ่ม · ค้นหาสิทธิ์ · สิทธิ์รายคน · node sixski-admin/test/navperm.test.js [ภาพ.png]
const fs = require("fs"), path = require("path"), vm = require("vm"), os = require("os");
const { chromium } = require("playwright");
let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i || ""); } };

// ---------- เซิร์ฟ ----------
function world(ranks, uipos) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "adm-"));
  const resDir = path.join(root, "resources", "sixski-admin"); fs.mkdirSync(path.join(resDir, "server"), { recursive: true });
  fs.copyFileSync(path.join(__dirname, "..", "package.json"), path.join(resDir, "package.json"));
  for (const f of ["security.js", "snapshots.js", "serverlog.js", "weather.js"]) fs.copyFileSync(path.join(__dirname, "..", "server", f), path.join(resDir, "server", f));
  const data = path.join(root, "data", "sixski-admin"); fs.mkdirSync(data, { recursive: true });
  fs.writeFileSync(path.join(data, "ranks.json"), JSON.stringify(ranks));
  if (uipos) fs.writeFileSync(path.join(data, "uipos.json"), JSON.stringify(uipos));
  const timers = [], logs = [];
  const ctx = {
    require, console: { log: (m) => logs.push(String(m)), warn() {}, error: (m) => logs.push(String(m)) }, process: { cwd: () => root },
    Events: { on() {}, onClient() {} }, Exports: { get: () => null, register(_, a) { ctx.__api = a; } },
    PlayerManager: { getAll: () => [] }, setInterval: () => 0, clearInterval() {}, setTimeout: (f) => { timers.push(f); return timers.length; }, clearTimeout() {}, JSON, Date, Math,
  };
  vm.createContext(ctx);
  const src = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8");
  vm.runInContext(src + "\n;globalThis.__X = { can, RANK_ACTIONS, MENU_ACTIONS, rk, uiPos, rankData };", ctx, { filename: "main.js" });
  return { X: ctx.__X, api: ctx.__api, PM: ctx.PlayerManager, data, flush: () => { while (timers.length) timers.shift()(); }, logs };
}
const P = (acc, name) => ({ id: 1, accountId: acc, nickname: name, got: [], emit(e, d) { this.got.push([e, d]); } });
{
  const w = world({ ranks: [{ id: "mod", name: "Mod", color: "#333333", perms: ["sixski-admin.heal", "sixski-admin.kick", "sixski-admin.dash"] }], members: { H1: { rank: "head", name: "Boss" }, A1: { rank: "mod", name: "Ann" }, B1: { rank: "mod", name: "Ben" } }, topics: [], topicOf: {} });
  const { X } = w; const head = P("H1", "Boss"), ann = P("A1", "Ann"), ben = P("B1", "Ben");
  { // v1.28.0 จุดแดงหลังชื่อเมนูของหน้าเสริม
    const no = P("Z9", "Zed"); w.PM.getAll = () => [head, ann, no]; let n = 3; const got = (p, e) => p.got.filter((x) => x[0] === e).map((x) => JSON.parse(x[1])).at(-1);
    w.api.registerPage({ id: "spots", name: "S", show: () => true, state: () => ({}), act() {}, badge: (p) => { if (p === ann) throw new Error("x"); return n; } });
    ok("badge count sent with pages", got(head, "sixski:exts").find((x) => x.id === "spots").n === 3 && got(ann, "sixski:exts").find((x) => x.id === "spots").n === 0);
    n = 0; w.api.badgeChanged("spots"); ok("badge change sent to staff only", got(head, "sixski:extn").n === 0 && !no.got.length && w.api.badgeChanged("nope") === false); w.api.unregisterPage("spots"); w.PM.getAll = () => [];
  }
  ok("rank perms as before", X.can(ann, "heal") && X.can(ann, "kick") && !X.can(ann, "ban"));
  X.RANK_ACTIONS.rkMemberPerm(head, { acc: "A1", keys: ["sixski-admin.ban"], mode: "on" });
  X.RANK_ACTIONS.rkMemberPerm(head, { acc: "A1", keys: ["sixski-admin.kick"], mode: "off" });
  ok("member on: Ann can ban", X.can(ann, "ban"));
  ok("member off: Ann can't kick", !X.can(ann, "kick"));
  ok("same rank Ben unchanged", X.can(ben, "kick") && !X.can(ben, "ban"));
  ok("can by accountId string too", X.can("A1", "ban") && !X.can("A1", "kick"));
  ok("rankData shows allow/deny", (() => { const m = X.rankData().members.find((x) => x.acc === "A1"); return m.allow.join() === "sixski-admin.ban" && m.deny.join() === "sixski-admin.kick"; })());
  X.RANK_ACTIONS.rkMemberPerm(head, { acc: "A1", keys: ["sixski-admin.kick", "sixski-admin.ban"], mode: "rank" });
  ok("back to rank: fields removed", !X.rk.members.A1.allow && !X.rk.members.A1.deny && X.can(ann, "kick") && !X.can(ann, "ban"));
  X.RANK_ACTIONS.rkMemberPerm(head, { acc: "A1", keys: ["sixski-admin.nope"], mode: "on" });
  ok("unknown key ignored", !X.rk.members.A1.allow);
  X.RANK_ACTIONS.rkMemberPerm(head, { acc: "H1", keys: ["sixski-admin.ban"], mode: "off" });
  ok("Head can't be limited", !X.rk.members.H1.deny && X.can(head, "ban"));
  X.RANK_ACTIONS.rkMemberPerm(head, { acc: "A1", keys: ["sixski-admin.ban"], mode: "on" });
  w.flush();
  const saved = JSON.parse(fs.readFileSync(path.join(w.data, "ranks.json"), "utf8"));
  ok("saved to ranks.json", saved.members.A1.allow.join() === "sixski-admin.ban");
  ok("logged in console", w.logs.some((l) => /member perm Ann: sixski-admin.ban -> on/.test(l)));
  // fold ไม่หายตอนย้ายหน้าต่าง
  X.MENU_ACTIONS.uiFold[1](ann, { fold: ["g1", "g1", "g2<x>"] });
  ok("fold saved deduped + cleaned", JSON.stringify(X.uiPos.A1) === JSON.stringify({ fold: ["g1", "g2x"] }), JSON.stringify(X.uiPos.A1));
  X.MENU_ACTIONS.uiPos[1](ann, { x: 50, y: 40, w: 900, h: 600, zoom: 100 });
  ok("window move keeps fold", X.uiPos.A1.fold && X.uiPos.A1.fold[0] === "g1" && X.uiPos.A1.x === 50);
  X.MENU_ACTIONS.uiPos[1](ann, { reset: true });
  ok("window reset keeps fold", JSON.stringify(X.uiPos.A1) === JSON.stringify({ fold: ["g1", "g2x"] }));
  X.MENU_ACTIONS.uiFold[1](ann, { fold: [] });
  ok("unfold all removes record", !X.uiPos.A1);
}

// ---------- หน้าจอ ----------
(async () => {
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1500, height: 900 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; if (d) window.sent.push(d); }; });
  await page.goto("file://" + path.join(__dirname, "..", "ui", "index.html"));
  const fire = (name, d) => page.evaluate(([n, x]) => window.dispatchEvent(new CustomEvent(n, { detail: x })), [name, d]);
  const sent = (a) => page.evaluate((x) => window.sent.filter((s) => s.action === x), a);
  await fire("ui:boot", { pos: { fold: ["mg5"] }, head: true, perms: {}, me: { name: "Boss", id: "1" }, state: {}, players: [] });
  const nav = () => page.$eval("#nav", (e) => e.textContent);
  ok("boot: group mg5 folded (pages hidden, count shown)", !/ตั้งค่าเซิร์ฟ/.test(await nav()) && /โลกในเกม/.test(await nav()) && !!(await page.$('[data-fold="mg5"] .gn')));
  await page.click('[data-fold="mg5"]');
  ok("click group: unfolds", /ตั้งค่าเซิร์ฟ/.test(await nav()));
  let s = (await sent("uiFold")).pop(); ok("unfold sends uiFold []", s && s.fold.length === 0, JSON.stringify(s));
  await page.click('[data-fold="mg1"]');
  s = (await sent("uiFold")).pop(); ok("fold mg1 sends [mg1]", s && s.fold.join() === "mg1");
  ok("folded mg1 hides ผู้เล่น", !/ผู้เล่น/.test(await page.$eval('#nav', (e) => [...e.querySelectorAll(".ni")].map((x) => x.textContent).join("|"))));
  await page.fill("#nav-q", "แบน");
  ok("search shows match even in folded group", /รายชื่อแบน/.test(await nav()) && (await page.$$("#nav .ni")).length === 1);
  await page.press("#nav-q", "Enter");
  ok("Enter opens first match", (await page.$eval("#page-title", (e) => e.textContent)) === "รายชื่อแบน");
  await page.fill("#nav-q", "zzz");
  ok("no match message", /ไม่พบเมนู/.test(await nav()));
  await page.press("#nav-q", "Escape");
  ok("Esc clears search, menu stays open", (await page.$eval("#nav-q", (e) => e.value)) === "" && !(await sent("close")).length);
  ok("current page shown though its group is folded", /รายชื่อแบน/.test(await nav()));
  // หน้าจัดการยศ
  await page.evaluate(() => go("ranks"));
  const topics = [{ id: "t1", name: "เมนูแอดมิน", perms: [{ key: "sixski-admin.heal", label: "ฮีล" }, { key: "sixski-admin.ban", label: "แบน/ปลดแบน" }, { key: "sixski-admin.kick", label: "เตะ" }] }, { id: "t2", name: "ฟาร์ม", perms: [{ key: "Portkey_Farm.plant", label: "วางจุดปลูก" }] }];
  const ranks = (allow = [], deny = []) => ({ head: { id: "head", name: "Head_Admin", color: "#b8860b" }, colors: ["#fff", "#333333"], ranks: [{ id: "mod", name: "Mod", color: "#333333", perms: ["sixski-admin.heal", "sixski-admin.kick"] }], topics, members: [{ acc: "A1", rank: "mod", name: "Ann", online: true, id: "2", allow, deny }, { acc: "B1", rank: "mod", name: "Ben", online: false, id: null, allow: [], deny: [] }], players: [] });
  await fire("ui:ranks", ranks());
  await page.evaluate(() => { S.selRank = "mod"; renderAll(); });
  const vis = () => page.$$eval("#content [data-pl]", (l) => l.filter((e) => !e.classList.contains("hidden")).map((e) => e.textContent));
  ok("perm search box present", !!(await page.$("#perm-q")));
  await page.fill("#perm-q", "แบน");
  ok("search filters rows", (await vis()).length === 1 && /แบน/.test((await vis())[0]), JSON.stringify(await vis()));
  ok("topic without match hidden", await page.$eval('[data-ptopic="t2"]', (e) => e.classList.contains("hidden")));
  await page.click('[data-tall="t1"][data-on="1"]');
  s = (await sent("rkPerm")).pop(); ok("เปิดทั้งหมด only affects matched rows", s && s.keys.join() === "sixski-admin.ban", JSON.stringify(s));
  await page.evaluate(() => renderAll());
  ok("filter survives redraw", (await vis()).length === 1 && (await page.$eval("#perm-q", (e) => e.value)) === "แบน");
  await page.focus("#perm-q"); await page.press("#perm-q", "Escape");
  ok("Esc clears perm search", (await vis()).length === 4 && !(await sent("close")).length);
  // สิทธิ์รายคน
  await page.click('[data-mperm="A1"]');
  ok("member view opens", /สิทธิ์เฉพาะ Ann/.test(await page.$eval("#content", (e) => e.textContent)) && !!(await page.$('[data-mp="sixski-admin.ban"][data-mode="on"]')));
  await page.click('[data-mp="sixski-admin.ban"][data-mode="on"]');
  s = (await sent("rkMemberPerm")).pop(); ok("on sends rkMemberPerm", s && s.acc === "A1" && s.mode === "on" && s.keys.join() === "sixski-admin.ban", JSON.stringify(s));
  await fire("ui:ranks", ranks(["sixski-admin.ban"], ["sixski-admin.kick"]));
  ok("seg shows on/off/rank", await page.$eval('[data-mp="sixski-admin.ban"][data-mode="on"]', (e) => e.classList.contains("m-on")) && await page.$eval('[data-mp="sixski-admin.kick"][data-mode="off"]', (e) => e.classList.contains("m-off")) && await page.$eval('[data-mp="sixski-admin.heal"][data-mode="rank"]', (e) => e.classList.contains("on")));
  ok("member row shows override count", /สิทธิ์รายคน \(2\)/.test(await page.$eval('[data-mperm="A1"]', (e) => e.textContent)));
  ok("rank column shows rank value", /ตามยศ ✗/.test(await page.$eval('[data-mp="sixski-admin.ban"][data-mode="rank"]', (e) => e.textContent)));
  await page.fill("#perm-q", "ฟาร์ม");
  await page.click('[data-mtall="t2"][data-mode="off"]');
  s = (await sent("rkMemberPerm")).pop(); ok("topic off for member", s && s.mode === "off" && s.keys.join() === "Portkey_Farm.plant", JSON.stringify(s));
  if (process.argv[2]) { await page.fill("#perm-q", ""); await page.evaluate(() => applyPermFilter()); await page.fill("#nav-q", ""); await page.dispatchEvent("#nav-q", "input"); await page.screenshot({ path: process.argv[2] }); }
  await page.click('[data-do="mpBack"]');
  ok("back to rank view", /สิทธิ์ของ Mod/.test(await page.$eval("#content", (e) => e.textContent)));
  ok("no page errors", errs.length === 0, errs.join(" | "));
  await b.close();
  console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
