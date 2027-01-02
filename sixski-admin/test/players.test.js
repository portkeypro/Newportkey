// เทส v1.34.0 แดชบอร์ด · หน้าผู้เล่น · Helper 6 คำสั่ง · ดูกระเป๋า / ให้ไอเท็ม / กล่องแอดมิน · node sixski-admin/test/players.test.js [โฟลเดอร์ภาพ]
const fs = require("fs"), path = require("path"), vm = require("vm"), os = require("os");
const { chromium } = require("playwright");
const REPO = path.join(__dirname, "..", ".."), OUT = process.argv[2];
let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i === undefined ? "" : typeof i === "string" ? i.slice(0, 600) : JSON.stringify(i).slice(0, 600)); } };
const A = "sixski-admin.";

// ---------------- ฝั่งเซิร์ฟ ----------------
function world() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "adm-")), resDir = path.join(root, "resources", "sixski-admin"), data = path.join(root, "data", "sixski-admin");
  fs.mkdirSync(path.join(resDir, "server"), { recursive: true }); fs.mkdirSync(data, { recursive: true });
  fs.copyFileSync(path.join(__dirname, "..", "package.json"), path.join(resDir, "package.json"));
  for (const f of ["security.js", "snapshots.js", "serverlog.js", "weather.js"]) fs.copyFileSync(path.join(__dirname, "..", "server", f), path.join(resDir, "server", f));
  // ยศเก่าก่อน 1.34.0: Helper ติ๊กสิทธิ์ไว้เยอะ ต้องเหลือใช้ได้แค่ 6 อย่าง
  const all = ["heal", "revive", "needs", "goto", "bring", "kick", "ban", "warn", "godmode", "invisible", "fly", "warp"].map((k) => A + k).concat("Portkey_Bag.items", "Portkey_Bag.money", "Portkey_Bag.viewBag", "Portkey_Mic.manage");
  fs.writeFileSync(path.join(data, "ranks.json"), JSON.stringify({ v: 16, ranks: [{ id: "admin", name: "Admin", color: "#7a2e1c", perms: all }, { id: "helper", name: "Helper", color: "#333333", perms: all }], members: { acc1: { rank: "head", name: "Boss" }, acc2: { rank: "admin", name: "Ann" }, acc3: { rank: "helper", name: "Hal" } }, topics: [], topicOf: {} }));
  const players = [], on = {}, cl = {}, calls = [], errors = [], muted = new Set();
  const bag = { items: () => [], categories: () => [], money: () => 1250, galleon: () => 3, boxView: (a, sid) => ({ sid, name: "Luna", weight: 1, maxWeight: 100, canTake: true, canGive: true, box: [], items: [] }), boxMove: (a, d) => { calls.push(["boxMove", d]); return { n: d.qty, label: "ขนมปัง", text: "ย้ายแล้ว" }; } };
  const X = { "Portkey_Bag": bag, "Portkey_Mic": { isMuted: (p) => muted.has(p.id), setMuted: (p, v) => { v ? muted.add(p.id) : muted.delete(p.id); return true; } }, "sixski-warp": { pins: () => [{ id: "p1", name: "ลานกลาง", cat: "ปราสาท", x: 10, y: 20, z: 30 }] },
    "Portkey_Dormitory": { houseOf: (p) => ({ acc4: "Ravenclaw" })[p.accountId] || "", members: () => [{ key: "acc4", name: "Luna", house: "Ravenclaw", at: 1, lastSeen: 5 }, { key: "acc9", name: "Olga", house: "Slytherin", at: 1, lastSeen: 7 }] } };
  const ctx = { require, console: { log() {}, warn() {}, error: (...m) => errors.push(m.join(" ")) }, process: { cwd: () => root }, Events: { on: (n, f) => { (on[n] = on[n] || []).push(f); }, onClient: (n, f) => { cl[n] = f; } }, Exports: { get: (r) => X[r] || null, register: (n, a) => { X.me = a; } },
    PlayerManager: { getAll: () => players }, setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {}, JSON, Date, Math };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8") + "\n;globalThis.__X = { can, rk, menu };", ctx, { filename: "main.js" });
  X.me.registerPage({ id: "bag", resource: "Portkey_Bag", state: () => ({}), act: (p, t, d) => { calls.push([t, d]); return "ok"; } });
  const mk = (id, name) => { const p = { id, nickname: name, accountId: "acc" + id, hp: 100, health: 400, maxHealth: 1000, got: [], isDead: () => false, emit(e, d) { p.got.push([e, JSON.parse(d)]); }, setHealth(v) { p.health = v; }, setPosition(...a) { p.pos = a; }, teleport(...a) { p.pos = a; }, kick(r) { p.kicked = r; } }; p.position = { x: id, y: 0, z: 0 }; players.push(p); return p; };
  return { ...ctx.__X, ctx, api: () => X.me, reg: (x) => X.me.registerPage(x), calls, errors, mk, muted, act: (p, type, d = {}) => { p.got.length = 0; cl["sixski:act"](p, JSON.stringify({ type, ...d })); }, data: (p, k) => p.got.filter((g) => g[0] === "sixski:data" && g[1].kind === k).map((g) => g[1].data).pop(), notes: (p) => p.got.filter((g) => /notify/.test(g[0])).map((g) => g[1].msg).join("|") };
}
{
  const w = world(), boss = w.mk(1, "Boss"), ann = w.mk(2, "Ann"), hal = w.mk(3, "Hal"), luna = w.mk(4, "Luna");
  const P = (p, k) => w.can(p, k);
  ok("upgrade: Admin gets the dashboard, Helper does not", P(ann, "dash") && P(boss, "dash") && !P(hal, "dash"));
  ok("Helper keeps exactly the 6", ["heal", "revive", "goto", "bring", "warn", "kick"].every((k) => P(hal, k)) && !["needs", "ban", "godmode", "invisible", "fly", "Portkey_Bag.items", "Portkey_Bag.money", "Portkey_Bag.viewBag", "Portkey_Mic.manage"].some((k) => P(hal, k)));
  w.act(hal, "heal", { targetId: 4 }); ok("Helper: heal works", luna.health === 1000, w.notes(hal));
  const n0 = w.calls.length;
  for (const [t, d] of [["needs", {}], ["giveMoney", { cur: "s", amount: 5 }], ["bagOpen", { mode: "box" }], ["bagMove", { dir: "in", itemId: "bread", qty: 1 }], ["bagGive", { itemId: "bread", qty: 1 }], ["mute", { on: true }], ["sendTo", { place: "p1" }], ["ban", { reason: "x", mins: 0 }]]) { w.act(hal, t, { targetId: 4, ...d }); ok(`Helper: ${t} refused`, w.calls.length === n0 && !w.data(hal, "plBag") && !luna.pos && !luna.kicked && !w.muted.size, w.notes(hal)); }
  for (const t of ["dash", "plAll", "bans"]) { w.act(hal, t); ok(`Helper: ${t} data not sent`, !w.data(hal, t)); }
  w.act(hal, "hist", { targetId: 4 }); ok("Helper: history not sent", !w.data(hal, "hist"));
  w.act(hal, "plInfo", { targetId: 4 }); { const i = w.data(hal, "plInfo"); ok("Helper: status without money", i && i.hp === 100 && !("money" in i), i); }
  w.act(hal, "plInfo", { acc: "acc9" }); ok("Helper: nothing about offline people", !w.data(hal, "plInfo"));
  w.act(luna, "plInfo", { targetId: 2 }); ok("player without a rank gets nothing", !luna.got.some((g) => g[0] === "sixski:data"));
  w.act(ann, "dash"); { const d = w.data(ann, "dash"); ok("dashboard: counts", d && d.online === 4 && d.houses.find((h) => h.id === "Ravenclaw").online === 1 && d.houses.find((h) => h.id === "Slytherin").members === 1, d); }
  w.act(ann, "plAll"); { const l = w.data(ann, "plAll"); ok("everyone: online first, offline from the house list", l && l[0].id && l.find((x) => x.nickname === "Olga" && !x.id && x.house === "Slytherin"), l); }
  w.act(ann, "plInfo", { targetId: 4 }); { const i = w.data(ann, "plInfo"); ok("Admin: money + house", i.money === 1250 && i.galleon === 3 && i.house === "Ravenclaw" && i.muted === false, i); }
  w.act(ann, "mute", { targetId: 4, on: true }); ok("mute on + fresh status", w.muted.has(4) && w.data(ann, "plInfo").muted === true); w.act(ann, "mute", { targetId: 1, on: true }); ok("cannot mute a higher rank", !w.muted.has(1));
  w.act(ann, "plPins"); ok("places listed", w.data(ann, "plPins").length === 1); w.act(ann, "sendTo", { targetId: 4, place: "zz" }); ok("unknown place refused", !luna.pos && /ไม่พบสถานที่/.test(w.notes(ann)));
  w.act(ann, "sendTo", { targetId: 4, place: "p1" }); ok("sent to the place", !!luna.pos || /ส่ง/.test(w.notes(ann)), w.notes(ann));
  w.act(ann, "bagMove", { targetId: 4, dir: "in", itemId: "bread", qty: 2 }); { const b = w.data(ann, "plBag"); ok("bag move passed on, window refreshed", w.calls.at(-1)[0] === "boxMove" && b && b.done.n === 2, b); }
  w.act(ann, "bagGive", { targetId: 4, itemId: "bread", qty: 3 }); ok("give item passed on", w.calls.at(-1)[0] === "item" && w.calls.at(-1)[1].qty === 3 && w.data(ann, "plBag").mode === "give"); w.act(ann, "bagGive", { targetId: 4, itemId: "bread", qty: -3 }); ok("negative give refused", w.calls.at(-1)[1].qty === 3);
  // v1.35.0 ปุ่มรายคนของระบบอื่น: ใครถูกส่งไปให้ระบบอื่น และ Helper สั่งไม่ได้
  { const seen = [], did = []; w.reg({ id: "dorm", resource: "Portkey_Dormitory", state: (p, o) => { seen.push(o && o.who ? { ...o.who } : null); return { ok: 1 }; }, act: (p, t) => { did.push([p.id, t]); return "ok"; } });
    const get = (p, who) => { seen.length = 0; w.act(p, "xGet", { ext: "dorm", opts: { who } }); return seen[0]; };
    const a = get(ann, { sid: 4 }); ok("who: online person resolved by the server", a && a.sid === "4" && a.acc === "acc4", a);
    const f = get(ann, { acc: "acc9", key: "c1", sid: "" }); ok("who: offline person by account, client key ignored", f && f.acc === "acc9" && f.sid === "" && f.key !== "c1", f);
    ok("who: left the game", get(ann, { sid: 77 }).gone === true); ok("who: Helper gets nobody", !get(hal, { sid: 4 }), seen);
    w.act(hal, "xAct", { ext: "dorm", t: "move", data: { key: "acc4", house: "Gryffindor" } }); ok("who: Helper cannot act", !did.length, did);
    w.act(ann, "xAct", { ext: "dorm", t: "move", data: { key: "acc4", house: "Gryffindor" } }); ok("who: Admin can", did.length === 1, [did, w.notes(ann)]); }
  // v1.38.0 ยศเท่ากันช่วยงานกันได้ ลงโทษกันไม่ได้ · เลือดจาก Pvp.getVitals
  { const bea = w.mk(5, "Bea"); w.rk.members.acc5 = { rank: "admin", name: "Bea" }; const pos = (p) => p.pos || p.tp;
    w.act(ann, "bring", { targetId: 5 }); ok("same rank: bring works", !/ไม่ได้/.test(w.notes(ann)), w.notes(ann));
    for (const t of ["warn", "kick", "ban", "mute"]) { w.act(ann, t, { targetId: 5, on: true, reason: "x" }); ok(`same rank: ${t} still refused`, /จัดการคนที่ยศเท่าหรือสูงกว่า/.test(w.notes(ann)), w.notes(ann)); }
    w.act(ann, "bring", { targetId: 1 }); ok("higher rank: bring refused", /ยศสูงกว่า/.test(w.notes(ann)), w.notes(ann));
    ok("api.notAbove", w.api().notAbove(ann, bea) && !w.api().notAbove(ann, boss) && w.api().notAbove(boss, ann) && w.api().notAbove(ann, luna) && !w.api().notAbove(luna, ann) && !w.api().notAbove(luna, luna));
    bea.health = undefined; bea.maxHealth = undefined; w.act(ann, "plInfo", { targetId: 5 }); ok("hp unknown = -", w.data(ann, "plInfo").hp === null);
    w.ctx.Pvp = { getVitals: (id) => (id === 5 ? { hp: 320, max: 500 } : null) }; w.act(ann, "plInfo", { targetId: 5 }); ok("hp from the game vitals", w.data(ann, "plInfo").hp === 64, w.data(ann, "plInfo")); }
  ok("server: no errors", !w.errors.some((e) => !/WATCH/.test(e)), w.errors.join("|"));
}

// ---------------- หน้า ----------------
const IT = (id, label, icon, count, x = {}) => ({ id, label, icon, image: "", count, max: 20, ...x });
const BAG = (o = {}) => ({ sid: "4", name: "Luna Hazel", weight: 42, maxWeight: 100, canTake: true, canGive: true, mode: "box", box: [IT("apple", "แอปเปิล", "🍎", 40), IT("old", "ของเก่า", "📦", 2, { gone: true })], items: [IT("bread", "ขนมปัง", "🍞", 6), IT("pie", "พายฟักทอง", "🥧", 3), IT("apple", "แอปเปิล", "🍎", 12), IT("coin", "ของติดตัว", "🪙", 1, { fixed: true }), IT("rod", "เบ็ด", "🎣", 1)], ...o });
const CATALOG = ["แอปเปิล:🍎", "ขนมปัง:🍞", "พายฟักทอง:🥧", "น้ำผลไม้:🧃", "น้ำยา:🧪", "สมุนไพร:🌿", "ฟักทอง:🎃", "ไม้กวาด:🧹", "เทียน:🕯️", "ปลา:🐟", "เบ็ดตกปลา:🎣", "ไม้กายสิทธิ์:🪄", "หนังสือ:📖", "ผ้าพันคอ:🧣", "ชีส:🧀"].map((s, i) => { const [label, icon] = s.split(":"); return { id: i === 1 ? "bread" : "it" + i, label, icon, image: "", category: i < 4 ? "food" : "other", max: 20 }; });
const DASH = { online: 23, max: 100, total: 217, noHouse: 14, banned: 2, wxAuto: true, houses: [["Gryffindor", 7, 52], ["Slytherin", 5, 48], ["Ravenclaw", 6, 55], ["Hufflepuff", 5, 48]].map(([id, online, members]) => ({ id, online, members })), todo: [{ kind: "frozen", tag: "ตั้งค่าค้าง", color: "b", title: "เวลาในเกมหยุดอยู่", sub: "หยุดที่ 12:00", page: "settings" }] };
(async () => {
  const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 800 }, deviceScaleFactor: 2 });
  page.setDefaultTimeout(4000); const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.route("**/*", (r) => { const u = new URL(r.request().url()); if (u.host !== "sx.test") return r.abort(); const f = path.join(/^\/(Portkey_|sixski-)/.test(u.pathname) ? REPO : path.join(REPO, "sixski-admin"), u.pathname); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: "" }); return r.fulfill({ body: fs.readFileSync(f), contentType: { ".css": "text/css", ".html": "text/html", ".js": "application/javascript", ".png": "image/png", ".ttf": "font/ttf", ".woff2": "font/woff2" }[path.extname(f)] || "application/octet-stream" }); });
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; if (d) window.sent.push(d); }; });
  await page.goto("http://sx.test/ui/index.html");
  const fire = (n, d) => page.evaluate(([e, x]) => window.dispatchEvent(new CustomEvent(e, { detail: x })), [n, d]), data = (kind, d) => fire("ui:data", { kind, data: d });
  const last = (a) => page.evaluate((x) => window.sent.filter((s) => s.action === x).pop() || null, a), text = () => page.$eval("#content", (e) => e.innerText), px = (k) => page.click(`[data-px="${k}"]`);
  const shot = async (n) => { if (!OUT) return; await page.waitForTimeout(120); await page.screenshot({ path: path.join(OUT, `${n}.png`) }); await fire("ui:dark", { on: true }); await page.waitForTimeout(120); await page.screenshot({ path: path.join(OUT, `${n}-dark.png`) }); await fire("ui:dark", { on: false }); };
  const PL = [{ id: "1", nickname: "Ivy Willow", sub: "ivy.w", rank: "Head_Admin", color: "#b8860b", lv: 0, house: "" }, { id: "4", nickname: "Luna Hazel", sub: "lunahz", lv: 99, warns: 1, house: "Ravenclaw" }, { id: "7", nickname: "Tom Ashford", sub: "tom_ash", lv: 99, house: "Gryffindor", down: true }];
  const menu = { items: [["dash", "แดชบอร์ด"], ["players", "ผู้เล่น"], ["give", "แจกของ"], ["adminbox", "กล่องแอดมิน"], ["announce", "ประกาศ"], ["settings", "ตั้งค่าเซิร์ฟ"]].map(([id, name]) => ({ id, kind: "page", page: id, name, ranks: [] })), shortcuts: {} };
  const exts = [{ id: "adminbox", name: "กล่องแอดมิน", script: "/Portkey_Bag/ui/adminbox.js", style: "/Portkey_Bag/ui/adminbox.css" }, { id: "pkcreator", name: "สร้างตัวละคร" }];
  await fire("ui:boot", { pos: null, head: true, perms: {}, me: { name: "Ivy Willow", id: "1" }, state: { god: true }, players: PL, bans: 1, menu, exts });
  ok("dashboard opens first and asks for data", (await page.evaluate(() => S.page)) === "dash" && !!(await last("dash")));
  await data("dash", DASH); let t = await text();
  ok("dashboard: greeting, rank, numbers, houses, todo", /สวัสดี\s*Ivy Willow\s*Head_Admin/.test(t) && /23 \/ 100/.test(t) && /217/.test(t) && /สมาชิก 55 คน/.test(t) && /เวลาในเกมหยุดอยู่/.test(t) && !/undefined|NaN/.test(t), t);
  ok("four houses in one row with real crests", await page.$$eval(".adm-dash-h button", (l) => l.length === 4 && new Set(l.map((x) => x.getBoundingClientRect().top)).size === 1 && l.every((x) => x.querySelector("img").naturalWidth > 20)));
  await shot("dash");
  await px("invisible"); ok("quick command", !!(await last("invisible"))); await px("self"); ok("⋯ asks own status", !!(await last("plInfo")));
  await data("plInfo", { id: "1", hp: 64, food: 80, water: 71, warns: 0, money: 1250, galleon: 3, level: 2, down: false, muted: false }); await data("ext", { id: "pkcreator", data: { form: { on: false, busy: false, ok: true, has: true, to: "หญิง" } } });
  t = await text(); ok("own panel: no punish, no go/bring for self", /เลือด 64%/.test(t) && /สลับเป็นหญิง/.test(t) && !/ลงโทษ|ไปหา|ดึงมา/.test(t), t); await shot("self");
  await page.fill("#adm-pl-amt", "500"); await px("money"); { const m = await last("giveMoney"); ok("money to self", m.amount === 500 && m.cur === "s" && m.targetId === "1", m); }
  await page.click('.adm-dash-go [data-nav-go="settings"]'); ok("time card opens settings", (await page.evaluate(() => S.page)) === "settings"); await page.evaluate(() => go("dash")); await data("dash", DASH);
  await px("dashhouse:Ravenclaw"); ok("house card = player page, everyone, that house", (await page.evaluate(() => [S.page, PX.tab, PX.house].join())) === "players,all,Ravenclaw" && !!(await last("plAll")));
  await data("plAll", PL.map((p) => ({ acc: "a" + p.id, ...p, seen: 0 })).concat([{ acc: "z1", id: "", nickname: "Lucas Brown", sub: "lucasb", house: "Ravenclaw", seen: Date.now() - 7200e3, lv: 99, warns: 0 }, { acc: "z2", id: "", nickname: "Old Ghost", sub: "", house: "", seen: 0, lv: 99, warns: 0, banned: true }]));
  const names = () => page.$$eval("[data-px-row]", (l) => l.map((x) => x.dataset.pxRow).join());
  ok("house filter shows only that house", (await names()) === "i4,az1" && /เรเวนคลอ 2 คน · ออนไลน์ 1 คน/.test(await text()), await names()); await shot("house");
  await px("house:"); ok("no-house filter", (await names()) === "i1,az2", await names()); await px("house:*"); ok("all houses", (await names()).split(",").length === 5);
  await page.fill("#adm-pl-q", "lucas"); ok("search finds offline people", (await names()) === "az1"); await page.fill("#adm-pl-q", "");
  await page.click('[data-px-row="az1"]'); ok("offline person: history + ban only", (await page.$$eval(".adm-pl.sel [data-px]", (l) => l.map((x) => x.dataset.px).join())) === "hist,banoff"); await px("hist"); ok("history by account", (await last("hist")).acc === "z1");
  await px("tab:on"); ok("online tab", (await names()) === "i1,i4,i7" && /สลบอยู่/.test(await text()));
  await page.click('[data-px-row="i4"]'); ok("click name = 3 buttons + ⋯", (await page.$$eval(".adm-pl.sel [data-px]", (l) => l.map((x) => x.dataset.px).join())) === "goto,bring,send,more"); await px("goto"); ok("go to", (await last("goto")).targetId === "4");
  await px("more"); await data("plInfo", { id: "4", hp: 64, food: 80, water: 71, warns: 1, money: 1250, galleon: 3, level: 2, created: Date.parse("2026-11-14T05:00:00Z"), house: "Ravenclaw", down: false, muted: false });
  t = await text(); ok("panel: status + created date + rows", /เลเวล 2 · สร้าง 14\/11\/2026/.test(t) && /เตือน 1 ครั้ง/.test(t) && ["เงิน", "ไอเท็ม", "ช่วยเหลือ", "ลงโทษ"].every((x) => t.includes(x)), t); await shot("open");
  await px("sign:-1"); await px("cur:g"); await page.fill("#adm-pl-amt", "0"); await px("money"); ok("amount 0 refused", (await last("giveMoney")).targetId === "1"); await page.fill("#adm-pl-amt", "1,000"); await px("money"); { const m = await last("giveMoney"); ok("take galleon", m.amount === -1000 && m.cur === "g" && m.targetId === "4", m); }
  await page.fill("#adm-pl-amt", "77"); await data("plInfo", { id: "4", hp: 50, food: 1, water: 1, money: 1, galleon: 1, house: "Ravenclaw" }); ok("typed amount survives a refresh", (await page.inputValue("#adm-pl-amt")) === "77");
  await px("mute"); ok("mute on", (await last("mute")).on === true); await data("plInfo", { id: "4", hp: 0, down: true, muted: true, house: "Ravenclaw", money: 1, galleon: 1 });
  ok("down: revive green, heal off, unmute", await page.evaluate(() => document.querySelector('[data-px="revive"]').classList.contains("hot") && document.querySelector('[data-px="heal"]').disabled && /เลิกใบ้/.test(document.querySelector('[data-px="mute"]').textContent))); await shot("down");
  await px("send"); await data("plPins", [{ id: "p1", name: "ลานกลาง", cat: "ปราสาท" }, { id: "p2", name: "สนามควิดดิช", cat: "" }]); await page.fill("#adm-pl-pq", "ควิด"); await page.click('#adm-pl-pins [data-pick]'); { const s = await last("sendTo"); ok("send to a place", s.place === "p2" && s.targetId === "4", s); }

  // ---------- ดูกระเป๋า ----------
  await px("bag"); ok("bag window asks the server", (await last("bagOpen")).mode === "box"); await data("plBag", BAG());
  const at = async (sel) => { const r = await (await page.$(sel)).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; }, C = (side, id) => `[data-bx-cell="${side}"][data-id="${id}"]`;
  const drag = async (a, to, shift) => { const p = await at(a), q = await at(to); await page.mouse.move(...p); await page.mouse.down(); await page.mouse.move(p[0] + 15, p[1] + 5); await page.mouse.move(...q, { steps: 4 }); if (shift) await page.keyboard.down("Shift"); await page.mouse.up(); if (shift) await page.keyboard.up("Shift"); };
  await drag(C("ply", "apple"), "#adm-pl-g-adm", true); { const m = await last("bagMove"); ok("Shift+drag = whole stack", m.dir === "in" && m.itemId === "apple" && m.qty === 12 && m.targetId === "4", m); }
  await page.evaluate(() => { window.sent = []; }); await drag(C("ply", "bread"), "#adm-pl-g-adm"); ok("plain drag asks the amount first", !(await last("bagMove")) && (await page.inputValue("#adm-pl-n")) === "1");
  await page.fill("#adm-pl-n", "4"); await page.keyboard.press("Enter"); ok("amount + Enter moves", (await last("bagMove")).qty === 4); await shot("box");
  await page.evaluate(() => { window.sent = []; }); await drag(C("ply", "coin"), "#adm-pl-g-adm", true); await drag(C("adm", "old"), "#adm-pl-g-ply", true); await drag(C("ply", "pie"), C("ply", "bread"), true); ok("fixed item, deleted item, same box: nothing moves", !(await last("bagMove")) && !(await page.$(".adm-pl-gh")));
  await drag(C("adm", "apple"), "#adm-pl-g-ply", true); ok("box to player", (await last("bagMove")).dir === "out" && (await last("bagMove")).qty === 40);
  await page.fill('[data-bx-q="ply"]', "พาย"); ok("search inside a box", (await page.$$('[data-bx-cell="ply"]')).length === 1); await data("plBag", { ...BAG(), sid: "9" }); ok("late answer about someone else ignored", /Luna Hazel/.test(await page.innerText("#sheet-box")));
  await data("plBag", BAG({ canTake: false, canGive: false })); await page.fill('[data-bx-q="ply"]', ""); await page.click(C("ply", "bread")); ok("no permission: no move button", !(await page.$('[data-bx="move"]')));
  await page.click("#sheet-box [data-cancel]"); await data("plBag", BAG()); ok("closed window stays closed", await page.evaluate(() => document.getElementById("sheet").classList.contains("hidden")));

  // ---------- ให้ไอเท็ม ----------
  await px("give"); await data("give", { available: true, items: CATALOG, cats: [{ id: "food", label: "อาหาร" }, { id: "other", label: "อื่นๆ" }, { id: "none", label: "ว่าง" }] }); await data("plBag", BAG({ mode: "give" }));
  ok("two separate windows, side by side, on screen", await page.evaluate(() => { const a = document.getElementById("sheet-box").getBoundingClientRect(), c = document.getElementById("adm-pl-win2").getBoundingClientRect(); return a.right <= c.left && a.left >= 0 && c.right <= innerWidth && a.bottom <= innerHeight && c.bottom <= innerHeight; }));
  ok("only used categories", (await page.$$eval('[data-gv^="cat:"]', (l) => l.map((x) => x.innerText.replace(/\s+/g, "")).join())) === "ทั้งหมด15,อาหาร4,อื่นๆ11"); await page.click('[data-gv="cat:food"]'); await page.click('[data-gv="sel:bread"]'); await page.click('[data-gv="max"]'); ok("full stack = what is missing", (await page.inputValue("#adm-pl-n")) === "14");
  await page.fill("#adm-pl-n", "1"); await page.click('[data-gv="give"]'); { const g = await last("bagGive"); ok("give", g.itemId === "bread" && g.qty === 1 && g.targetId === "4", g); }
  const bb = BAG({ mode: "give", done: { id: "bread", n: 1 } }); bb.items[0].count = 7; await data("plBag", bb); ok("their bag updates with +1", /✓ ให้ ขนมปัง ×1 แล้ว/.test(await page.innerText("#adm-pl-win2")) && (await page.innerText("#adm-pl-win2 .new em")) === "+1"); await page.click('[data-gv="cat:"]'); await shot("give");
  await page.fill("#adm-pl-gq", "ไม้"); ok("catalog search keeps typing", (await page.$$(".adm-pl-it")).length === 3 && (await page.evaluate(() => document.activeElement.id)) === "adm-pl-gq", await page.$$eval(".adm-pl-it", (l) => l.length));
  await page.keyboard.press("Escape").catch(() => {}); await page.evaluate(() => closeSheet()); ok("both windows close", !(await page.$("#adm-pl-win2")));

  // ---------- กล่องแอดมิน ----------
  await page.evaluate(() => go("adminbox")); const log = [{ t: Date.now(), k: "in", by: "Ivy Willow", to: "Luna Hazel", sid: "4", id: "apple", label: "แอปเปิล", n: 12, icon: "🍎" }, { t: Date.now() - 864e5, k: "out", by: "Rowan Pike", to: "Tom Ashford", sid: "7", id: "pie", label: "พายฟักทอง", n: 2, icon: "🥧" }, { t: Date.now() - 2 * 864e5, k: "burn", by: "Ivy Willow", n: 90, what: "เทียน x20, ปลา x70" }];
  await data("ext", { id: "adminbox", data: { head: true, items: BAG().box, log } }); ok("box page: history", /จาก \[4\] Luna Hazel/.test((await text()).replace(/\s+/g, " ")) && /ทั้งกล่อง รวม 90 ชิ้น/.test(await text()), await text()); await shot("boxlog");
  await page.click('[data-bagbx="kind:out"]'); ok("box page: filter", (await page.$$(".bagbx-log")).length === 1); await page.click('[data-bagbx="tab:items"]'); await shot("boxitems"); await page.click('[data-bagbx="burn"]'); await shot("burn");
  await page.fill("#bagbx-word", "ทำ"); await page.click("#sheet-box [data-ok]"); ok("wrong word: nothing sent", !(await last("xAct")) ); await page.fill("#bagbx-word", "ทำลาย"); await page.click("#sheet-box [data-ok]"); { const x = await last("xAct"); ok("burn sent", x && x.ext === "adminbox" && x.t === "burn" && x.data.word === "ทำลาย", x); }
  await data("ext", { id: "adminbox", data: { head: false, items: BAG().box, log } }); ok("Admin sees no burn button", !(await page.$('[data-bagbx="burn"]')));

  // ---------- Helper ----------
  const hp = { heal: true, revive: true, goto: true, bring: true, warn: true, kick: true };
  await fire("ui:boot", { pos: null, head: false, lv: 2, rank: { name: "Helper", color: "#4b6b8a" }, perms: hp, me: { name: "Hal", id: "1" }, state: {}, players: [{ ...PL[0], nickname: "Hal", rank: "Helper", lv: 2 }, PL[1], { ...PL[2], rank: "Admin", lv: 1 }], menu, exts: [] });
  ok("Helper starts at players, no dashboard", (await page.evaluate(() => S.page)) === "players" && (await page.evaluate(() => !visiblePage("dash") && !visiblePage("bans") && !visiblePage("give"))), await page.evaluate(() => S.page));
  ok("Helper: no tabs, no house filter", !(await page.$('[data-px^="tab:"]')) && !(await page.$('[data-px^="house:"]')));
  if (!(await page.$('[data-px="more"]'))) await page.click('[data-px-row="i4"]'); if (!(await page.$(".adm-pl-in"))) await px("more"); await data("plInfo", { id: "4", hp: 64, food: 80, water: 71, warns: 1, house: "Ravenclaw" });
  const btn = await page.$$eval("#adm-pl-list [data-px]", (l) => l.map((x) => x.dataset.px).sort().join()); ok("Helper: exactly the 6", btn === "bring,goto,heal,kick,more,revive,warn", btn); await shot("helper");
  await page.click('[data-px-row="i7"]'); ok("Helper: higher rank cannot be pulled or kicked", !(await page.$('.adm-pl.sel [data-px="bring"]')) && !(await page.$('#adm-pl-list [data-px="kick"]')));
  // ---------- v1.38.0 ยศเท่ากัน ----------
  await fire("ui:boot", { pos: null, head: false, lv: 1, rank: { name: "Admin", color: "#7a2e1c" }, perms: { ...hp, dash: true, needs: true, ban: true, mute: true, bagMoney: true, bagView: true, bagItems: true }, me: { name: "Ann", id: "1" }, state: {}, players: [{ ...PL[0], rank: "Admin", lv: 1 }, { ...PL[1], rank: "Admin", lv: 1 }, { ...PL[2], rank: "Head_Admin", lv: 0 }], menu, exts: [] });
  const keys = (id, lv) => page.evaluate(([id, lv]) => ["bring", "money", "bag", "give", "warn", "kick", "ban", "mute"].filter((k) => pxMay(k, { id, lv })).join(), [id, lv]);
  ok("same rank: help yes, punish no", (await keys("4", 1)) === "bring,money,bag,give", await keys("4", 1)); ok("higher rank: nothing", (await keys("7", 0)) === ""); ok("lower rank: all", (await keys("9", 99)).split(",").length === 8);
  ok("no page errors", !errs.length, errs.join(" | "));
  await b.close(); console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL", e.message.slice(0, 500)); process.exit(1); });
