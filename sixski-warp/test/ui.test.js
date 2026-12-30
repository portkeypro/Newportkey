// เทส v1.3.0 หน้าจอจริงในเบราว์เซอร์: หน้าต่างเตา ป้าย F หน้าแอดมิน และ client · node sixski-warp/test/ui.test.js [โฟลเดอร์ภาพ]
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), vm = require("vm");
const REPO = path.join(__dirname, "..", ".."), SHOT = process.argv[2];
let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i === undefined ? "" : i); } };
const PL = (n, state, cat = "ปราสาท") => ({ id: "p" + n, name: state === "lock" ? "???" : n, cat, state });
const DATA = { station: { id: "s", name: "เรือนกระจก" }, places: [PL("เตาฟลูหน้าปราสาท", "ok"), PL("เรือนกระจก", "here"), PL("ห้องอาหาร", "ok"), PL("ฮอกส์มี้ด <b>x</b>", "ok", "หมู่บ้าน"), PL("a", "lock", "หมู่บ้าน"), PL("b", "lock", "ธรรมชาติ")], cats: ["ปราสาท", "หมู่บ้าน", "ธรรมชาติ"], powder: 2, item: { label: "ผงฟลู", image: "fw://resources/sixski-warp/ui/img/powder.png" }, bag: true, found: 4, total: 6, testAll: false, pos: null };

function client() {
  const h = {}, t = { emits: [], srv: [], webs: [], bus: [], game: [], hide: [], views: {}, keys: {}, timers: {}, now: 1000, pos: { x: 100, y: 0, z: 95 }, hud: true };
  let id = 0;
  const Events = { on: (n, f) => { (h[n] ||= []).push(f); }, emitServer: (n, d) => t.srv.push([n, d]), emit: (n, d) => t.bus.push([n, d]), listenerCount: () => (t.hud ? 1 : 0) };
  const Web = { createView: (u) => { t.views[++id] = { u, on: {} }; return id; }, destroyView: (i) => { delete t.views[i]; }, on: (i, n, f) => { t.views[i].on[n] = f; }, emit: (i, n, d) => t.webs.push([i, n, d]), hideView: (i) => t.hide.push(["h", i]), showView: (i) => t.hide.push(["s", i]), getScreenSize: () => ({ width: 1920, height: 1080 }) };
  const D = class extends Date { static now() { return t.now; } };
  const ctx = { Events, Web, Date: D, Game: { notify: (x) => t.game.push(x), setKeySwallowed: (k, v) => { t.sw = v; }, swallowedKeys: () => t.taken || [] }, Key: { isDown: () => !!t.down, bind: (k, _, f) => { t.keys[k] = f; } }, LocalPlayer: { getPosition: () => t.pos }, Camera: { capture: () => ({ position: { x: -400, y: 0, z: 150 }, rotation: { yaw: 0, pitch: 0 }, lens: { fov: 90 } }) },
    console: { log() {}, warn: (...a) => t.game.push(a.join(" ")), error: (...a) => t.game.push(a.join(" ")) }, setInterval: (f, ms) => { t.timers[ms] = f; }, setTimeout: (f) => f(), clearTimeout() {} };
  vm.runInNewContext(fs.readFileSync(path.join(REPO, "sixski-warp/client/main.js"), "utf8"), ctx);
  t.fire = (n, d) => (h[n] || []).forEach((f) => f(d)); t.view = (n) => Object.entries(t.views).find(([, v]) => v.u.endsWith(n + ".html"));
  t.view("hud")[1].on["hud:ready"]();
  t.fire("pkwarp:stations", JSON.stringify({ list: [{ id: "s1", name: "เตา", x: 0, y: 0, z: 0, lz: 130 }], range: 2.5, look: { rangeM: 30, fade: 50 } }));
  t.label = () => { t.timers[33](); return t.webs.filter((x) => x[1] === "hud:labels").at(-1)[2][0]; };
  return t;
}
(async () => {
  // ---------------- client ----------------
  const t = client();
  ok("client: ใกล้เตา = ป้าย F และบอกระยะให้ระบบอื่น", t.label().near === true && t.bus.some((x) => x[0] === "portkey:fClaim" && x[1].d < 250));
  const lk = (rangeM, x) => { const c = client(); c.fire("pkwarp:stations", JSON.stringify({ list: [{ id: "s1", name: "เตา", x: 0, y: 0, z: 0, lz: 130 }], range: 2.5, look: { rangeM, fade: 50 } })); c.pos = { x, y: 0, z: 95 }; c.timers[250](); return c.label(); };
  ok("client: ตั้งระยะ 2 ม. ยืนหน้าเตา ป้ายไม่หายและชัดเต็มที่ (กล้องห่าง 4 ม.)", lk(2, 100) && lk(2, 100).a === 1 && lk(2, 240).a === 1);
  ok("client: ตั้งระยะ 5 ม. วัดจากตัวละคร: 6 ม. ไม่เห็น 4 ม. จางครึ่งทาง", !lk(5, 600) && Math.abs(lk(5, 400).a - 0.4) < 0.01, JSON.stringify([lk(5, 600), lk(5, 400)]));
  t.fire("portkey:fClaim", JSON.stringify({ res: "Portkey_Farm", d: 10 })); t.keys.f();
  ok("client: มีป้าย F อื่นใกล้กว่า = ไม่ขึ้นปุ่มและกดไม่ติด", t.label().near === false && !t.srv.some((x) => x[0] === "pkwarp:open"));
  t.now += 1000; t.keys.f(); ok("client: ป้ายอื่นหายไป กด F ได้", t.srv.at(-1)[0] === "pkwarp:open");
  t.fire("portkey:dark", "true"); t.fire("pkwarp:list", JSON.stringify(DATA)); t.view("warp")[1].on["warp:ready"]();
  ok("client: เปิดหน้าต่างพร้อมโหมดมืด", t.webs.some((x) => x[1] === "warp:dark" && x[2].on === true) && t.webs.at(-1)[1] === "warp:data");
  t.fire("portkey:dark", false); ok("client: สลับโหมดตอนเปิดอยู่", t.webs.at(-1)[2].on === false);
  t.view("warp")[1].on["warp:act"](JSON.stringify({ type: "go", id: "p1" })); ok("client: ส่งคำขอเดินทาง", t.srv.at(-1)[0] === "pkwarp:go" && t.srv.at(-1)[1].id === "p1");
  const notes = () => t.bus.filter((x) => x[0] === "portkey:note").map((x) => JSON.parse(x[1]));
  t.fire("pkwarp:done", "{}"); t.fire("pkwarp:notify", JSON.stringify({ msg: "ถึงฮอกส์มี้ดแล้ว", ok: true })); t.fire("pkwarp:notify", JSON.stringify({ msg: "ไม่มีผงฟลูในกระเป๋า", ok: false })); t.fire("pkwarp:found", JSON.stringify({ name: "ฮอกส์มี้ด" }));
  ok("client: เดินทางแล้วหน้าต่างปิด แจ้งเตือนอย่างละครั้ง ไม่ซ้อน", !t.view("warp") && notes().length === 3 && !t.game.length, JSON.stringify([notes(), t.game]));
  const C = require("../../sixski-hud/ui/note/core.js"), L = C.merged({}), cl = notes().map((n) => { const c = C.classify(L, n); return `${c.rule.id}:${C.fill(c.rule.text, c.vars)}`; });
  ok("แจ้งเตือนกลางรู้จักทั้งสามแบบ", cl.join("|") === "floogo:ถึงฮอกส์มี้ดแล้ว|floono:ไม่มีผงฟลูในกระเป๋า|floofound:ค้นพบ ฮอกส์มี้ด", cl.join("|"));
  t.hud = false; t.fire("pkwarp:found", JSON.stringify({ name: "A" })); ok("client: ไม่มี sixski-hud = แจ้งเตือนของเกม", t.game.length === 1);
  t.fire("portkey:hudHide", true); t.fire("portkey:hudHide", false); ok("client: กด H ซ่อนและคืนป้าย", t.hide.map((x) => x[0]).join("") === "hs");
  t.fire("pkwarp:list", JSON.stringify(DATA)); t.pos = { x: 9000, y: 0, z: 95 }; t.timers[250](); ok("client: เดินออกจากเตา = ปิดหน้าต่าง", !t.view("warp") && t.srv.at(-1)[0] === "pkwarp:close");

  // ---------------- เตาผงฟลู (Alt) ----------------
  {
    const c = client(), opens = () => c.srv.filter((x) => x[0] === "pkwarp:open").length, B = { x: 0, y: 0, z: 0, lz: 130 };
    const set = (list) => c.fire("pkwarp:stations", JSON.stringify({ list, range: 2.5, look: { rangeM: 30, fade: 50 } }));
    const AD = JSON.stringify({ ...DATA, station: { id: "s1", name: "เตา" } });
    c.keys.alt(); ok("Alt: สถานีธรรมดากด Alt ไม่เกิดอะไร ไม่แย่งปุ่ม", opens() === 0 && !c.sw);
    set([{ id: "s1", name: "เตา", ...B, alt: true }]); c.bus.length = 0;
    ok("Alt: เตาไม่มีป้าย ไม่จองปุ่ม F", c.label() === undefined && !c.bus.some((x) => x[0] === "portkey:fClaim") && c.sw === true);
    c.now += 1000; c.keys.f(); ok("Alt: กด F ที่เตาไม่เกิดอะไร", opens() === 0);
    c.taken = [{ key: "alt", holders: ["sixski-warp", "Portkey_Chess"] }]; c.keys.alt(); ok("Alt: เล็งโต๊ะหมากรุกอยู่ = ไม่เปิดผงฟลู", opens() === 0);
    c.taken = [{ key: "alt", holders: ["sixski-warp"] }]; c.keys.alt(); c.keys.alt(); ok("Alt: กดแล้วเปิดครั้งเดียว", opens() === 1);
    c.fire("pkwarp:list", AD); c.now += 1000; c.keys.f(); ok("Alt: F ไม่ปิดหน้าต่างเตา", !!c.view("warp"));
    const h = c.view("warp")[1].on["warp:act"]; h(JSON.stringify({ type: "alt" })); c.keys.alt(); ok("Alt: กดอีกครั้ง = ปิด ไม่เปิดกลับ", !c.view("warp") && opens() === 1);
    c.now += 1000; c.keys.alt(); ok("Alt: เปิดใหม่ได้", opens() === 2);
    c.fire("pkwarp:list", AD); c.pos = { x: 900, y: 0, z: 95 }; c.timers[250](); ok("Alt: เดินออก = ปิดและคืนปุ่ม Alt ให้เกม", !c.view("warp") && c.sw === false);
    c.now += 1000; c.keys.alt(); ok("Alt: อยู่ไกลเตากดไม่ติด", opens() === 2);
    c.pos = { x: 10, y: 0, z: 95 }; c.fire("portkey:uiOpen", true); c.keys.alt(); ok("Alt: มีหน้าต่างอื่นเปิดอยู่กดไม่ติด", opens() === 2);
    c.fire("portkey:uiOpen", false); set([{ id: "s1", name: "เตา", ...B, alt: true }, { id: "s2", name: "เสา", ...B, x: 200 }]); c.pos = { x: 180, y: 0, z: 95 }; c.timers[250]();
    c.now += 1000; c.keys.f(); ok("Alt: เสาข้างเตายังมีป้ายและกด F", c.label().id === "s2" && c.srv.at(-1)[1].id === "s2");
    c.pos = { x: 10, y: 0, z: 95 }; c.timers[250](); c.fire("resourceStop", "sixski-warp"); ok("Alt: ปิด resource คืนปุ่ม", c.sw === false);
  }

  // ---------------- หน้าต่าง ----------------
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 860 }, deviceScaleFactor: SHOT ? 2 : 1 });
  const errs = [], miss = [];
  const MIME = { ".css": "text/css", ".html": "text/html", ".js": "application/javascript", ".png": "image/png", ".webp": "image/webp" };
  await ctx.route("**/*", (route) => {
    const u = new URL(route.request().url()); if (u.host !== "sx.test") return route.abort();
    const f = /^\/(Portkey_|sixski-)/.test(u.pathname) ? path.join(REPO, u.pathname) : path.join(REPO, "sixski-admin", u.pathname);
    if (!fs.existsSync(f)) { miss.push(u.pathname); return route.fulfill({ status: 404, body: "" }); }
    return route.fulfill({ body: fs.readFileSync(f), contentType: MIME[path.extname(f)] || "application/octet-stream" });
  });
  await ctx.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => window.sent.push([n, p ? JSON.parse(p) : null]); });
  const open = async (u) => { const p = await ctx.newPage(); p.setDefaultTimeout(4000); p.on("pageerror", (e) => errs.push(e.message)); await p.goto("http://sx.test" + u); return p; };
  const ev = (p, n, d) => p.evaluate(([n, d]) => window.dispatchEvent(new CustomEvent(n, { detail: d })), [n, d]);
  const p = await open("/sixski-warp/ui/warp.html"), last = () => p.evaluate(() => window.sent.at(-1));
  await ev(p, "warp:data", DATA); await p.waitForTimeout(250);
  if (SHOT) { await p.addStyleTag({ content: "html{background:#6d7a63!important}" }); await p.screenshot({ path: path.join(SHOT, "floo-game-light.png") }); }
  const txt = () => p.$eval("#win", (e) => e.innerText);
  ok("หัวหน้าต่างและจำนวนผงฟลู", /เตาผงฟลู/.test(await txt()) && /เลือกเตาผงฟลูที่ต้องการจะไป/.test(await txt()) && (await p.$eval("#chip", (e) => e.textContent)) === "2" && /4 \/ 6/.test(await txt()));
  ok("ปุ่มเดินทาง 3 ที่ · ที่อยู่ตอนนี้และที่ยังไม่ค้นพบไม่มีปุ่ม", (await p.$$("[data-go]")).length === 3 && (await p.$$(".r.on button, .r.lk button")).length === 0);
  ok("ชื่อที่มีโค้ดหน้าเว็บไม่ถูกรัน ไม่มีอีโมจิ ไม่มีคำว่าวาร์ป", (await txt()).includes("<b>x</b>") && !/[\u{1F300}-\u{1FAFF}]|วาร์ป/u.test(await txt()));
  ok("รูปโหลดครบ", await p.evaluate(() => [...document.images].every((i) => i.naturalWidth > 0)));
  await p.click('[data-cat="หมู่บ้าน"]'); ok("แท็บหมวดกรองรายชื่อ", (await p.$$(".r")).length === 2); await p.click('[data-cat=""]');
  await p.click('[data-go="pห้องอาหาร"]'); ok("กดเดินทางส่งถูกที่ และกดซ้ำไม่ได้", (await last())[1].id === "pห้องอาหาร" && (await p.$$("[data-go]:not(:disabled)")).length === 0);
  await ev(p, "warp:data", { ...DATA, powder: 0 }); ok("ไม่มีผงฟลู = เห็นรายชื่อ แต่ปุ่มกดไม่ได้", (await p.$$("[data-go]")).length === 0 && (await p.$$(".r.po")).length === 3 && /ผงฟลูไม่พอ/.test(await txt()));
  if (SHOT) await p.screenshot({ path: path.join(SHOT, "floo-game-none.png") });
  await ev(p, "warp:dark", { on: true }); await ev(p, "warp:data", DATA); await p.waitForTimeout(150);
  ok("โหมดมืดเปลี่ยนพื้นและรูปเตา", await p.evaluate(() => getComputedStyle(win).backgroundColor === "rgb(21, 21, 12)" && getComputedStyle(document.querySelector(".fl")).backgroundImage.includes("hearth-dark")));
  if (SHOT) await p.screenshot({ path: path.join(SHOT, "floo-game-dark.png") });
  await p.mouse.move(560, 160); const r0 = await p.$eval("#hd", (e) => { const r = e.getBoundingClientRect(); return [r.x + 200, r.y + 20]; });
  await p.mouse.move(...r0); await p.mouse.down(); await p.mouse.move(r0[0] - 300, r0[1] - 40); await p.mouse.up(); ok("ลากย้ายแล้วจำตำแหน่ง", (await last())[1].type === "pos" && (await last())[1].x < 20);
  await p.click("[data-r]"); ok("กลับกลางจอ", (await last())[1].x === null);
  await ev(p, "warp:data", { ...DATA, places: Array.from({ length: 40 }, (_, i) => PL("ที่ " + i, "ok")), cats: ["ปราสาท"] });
  ok("สถานที่เยอะ = เลื่อนในรายชื่อ ไม่ล้นจอ", await p.evaluate(() => win.offsetHeight <= innerHeight * .87 && list.scrollHeight > list.clientHeight && document.querySelector(".r").offsetHeight === 58));
  await p.waitForTimeout(550); await p.evaluate(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Alt", repeat: true }))); const l0 = (await last())[1].type;
  await p.keyboard.press("Alt"); ok("กด Alt ในหน้าต่างส่งคำขอปิด (กดค้างไม่นับ)", l0 !== "alt" && (await last())[1].type === "alt");
  await p.keyboard.press("Escape"); ok("Esc ปิด", (await last())[1].type === "close");

  // ---------------- ป้าย ----------------
  const q = await open("/sixski-warp/ui/hud.html"); await ev(q, "hud:labels", [{ id: "a", name: "เรือนกระจก", x: .3, y: .5, s: 1, a: 1, near: true }, { id: "b", name: "ฮอกส์มี้ด", x: .7, y: .5, s: .8, a: 1, near: false }]); await q.waitForTimeout(250);
  ok("ป้ายใกล้มี F ป้ายไกลมีแค่ชื่อ", (await q.$eval(".lb.near", (e) => e.innerText.replace(/\s+/g, " "))) === "F เรือนกระจก เลือกที่หมายผงฟลู" && (await q.$eval(".lb:not(.near)", (e) => e.innerText.trim())) === "ฮอกส์มี้ด");
  if (SHOT) { await q.addStyleTag({ content: "html{background:#6d7a63!important}" }); await q.screenshot({ path: path.join(SHOT, "floo-game-sign.png"), clip: { x: 250, y: 300, width: 900, height: 180 } }); }
  await ev(q, "hud:labels", []); ok("ออกห่างแล้วป้ายหาย", (await q.$$(".lb")).length === 0);

  // ---------------- หน้าแอดมิน ----------------
  const S = { version: "1.3.0", bag: true, dorm: true, houses: [["Gryffindor", "กริฟฟินดอร์"], ["Slytherin", "สลิธีริน"], ["Ravenclaw", "เรเวนคลอ"], ["Hufflepuff", "ฮัฟเฟิลพัฟ"]], charApi: true, objApi: true, perms: { warpManage: true, warpPlayers: true, warpSettings: true }, stations: [], places: [{ id: "p1", name: "หอเรเวนคลอ", icon: "📍", cat: "ปราสาท", house: "Ravenclaw", found: 2, d: 5 }, { id: "p2", name: "ฮอกส์มี้ด", icon: "📍", cat: "ปราสาท", price: 50, found: 1, d: 9 }],
    cats: ["ปราสาท"], looks: [], presets: [], settings: { discoverM: 5, testAll: false }, look: { rangeM: 30, fromProps: true }, players: [], total: 2, pdetail: null };
  const a = await open("/ui/index.html"), push = (s) => a.evaluate((s) => window.dispatchEvent(new CustomEvent("ui:data", { detail: { kind: "ext", data: { id: "warp", data: s } } })), s);
  await ev(a, "ui:boot", { head: true, perms: {}, me: { name: "Boss", id: "1" }, state: {}, players: [{ id: "1", nickname: "Boss", lv: 0 }], exts: [{ id: "warp", name: "สถานีวาร์ป", script: "/sixski-warp/ui/admin-page.js", style: "/sixski-warp/ui/admin-page.css" }] });
  await a.waitForTimeout(400); await a.evaluate(() => go("warp")); await push(S); await a.click('[data-wp="tab"][data-v="pl"]'); await a.waitForTimeout(100);
  const at = () => a.$eval("#content", (e) => e.innerText);
  ok("แอดมิน: บอกเตาเฉพาะบ้าน ไม่มีราคา", /เฉพาะเรเวนคลอ/.test(await at()) && !/ฟรี|💰|50/.test(await at()) && /5 ม\. = ค้นพบ/.test(await at()));
  await a.click('[data-wp="pledit"][data-id="p2"]'); await a.waitForTimeout(80); if (SHOT) await a.screenshot({ path: path.join(SHOT, "floo-admin.png") });
  ok("แอดมิน: ไม่มีช่องค่าวาร์ป", !(await a.$('[data-pick="price"]')) && !!(await a.$('[data-pick="house"]')));
  await a.click('[data-pick="house"]'); await a.waitForTimeout(80); await a.click('[data-pick="Slytherin"]'); await a.waitForTimeout(60);
  const lastA = async () => (await a.evaluate(() => window.sent.filter((x) => x[1] && x[1].action === "xAct").at(-1)))[1].data;
  ok("แอดมิน: ตั้งเฉพาะบ้าน", (await lastA()).id === "p2" && (await lastA()).house === "Slytherin");
  await a.click('[data-wp="pledit"][data-id="p1"]'); await a.waitForTimeout(80); await a.click('[data-pick="house"]'); await a.waitForTimeout(80); await a.click('[data-pick="all"]'); await a.waitForTimeout(60);
  ok("แอดมิน: กลับเป็นทุกบ้าน", (await lastA()).id === "p1" && (await lastA()).house === "");
  {
    const ST = { id: "s9", name: "เตาโถง", look: "label", labelCm: 130, on: true, d: 1, lookName: "" };
    await push({ ...S, stations: [ST] }); await a.click('[data-wp="tab"][data-v="st"]'); await a.click('[data-wp="stedit"]'); await a.waitForTimeout(80);
    await a.click('[data-pick="floo"]'); await a.waitForTimeout(60); ok("แอดมิน: เปิดสวิตช์เตาผงฟลู", (await lastA()).id === "s9" && (await lastA()).floo === true);
    await push({ ...S, stations: [{ ...ST, floo: true }] }); await a.waitForTimeout(60); ok("แอดมิน: รายการบอกว่าเป็นเตา Alt", /เตา · Alt/.test(await at()));
    await a.click('[data-wp="stedit"]'); await a.waitForTimeout(80); if (SHOT) await a.screenshot({ path: path.join(SHOT, "floo-admin-alt.png") }); await a.click('[data-pick="floo"]'); await a.waitForTimeout(60); ok("แอดมิน: ปิดสวิตช์กลับเป็น F", (await lastA()).floo === false);
    await push(S);
  }
  for (const v of ["st", "pp", "set"]) { await a.click(`[data-wp="tab"][data-v="${v}"]`); await a.waitForTimeout(40); }
  await push({ ...S, bag: false, dorm: false }); await a.waitForTimeout(60); ok("แอดมิน: เตือนเมื่อระบบกระเป๋าหรือบ้านหาย", /Portkey_Bag/.test(await at()) && /Portkey_Dormitory/.test(await at()));
  ok("ไม่มี error ในหน้า ไฟล์ครบ", !errs.length && !miss.filter((m) => m.includes("sixski-warp")).length, errs.concat(miss).join());
  await b.close(); console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
})();
