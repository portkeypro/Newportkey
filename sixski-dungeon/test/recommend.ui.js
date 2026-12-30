// เทสปุ่ม 🎁 ใช้ของดรอปที่แนะนำ ในเมนู ADMIN จริง: node sixski-dungeon/test/recommend.ui.js   (SHOT=ไฟล์.png = เก็บภาพ)
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), REPO = path.join(__dirname, "..", "..");
const money = { item: "__money", min: 100, max: 200, chance: 100 };
const rec = { own: 1, lost: ["ing_stench"], rows: [{ key: "d1|a", dun: "ถ้ำหมาป่า", enemy: "WolfBlack", boss: false, drops: [{ item: "ing_mongrel", min: 1, max: 1, chance: 40 }] }, { key: "d1|boss", dun: "ถ้ำหมาป่า", enemy: "จ่าฝูง", boss: true, drops: [{ item: "ing_mongrel", min: 1, max: 1, chance: 40 }, money] }] };
const state = (r) => ({ perms: { dunManage: true, dunLevels: true, dunSettings: true }, npcApi: true, bag: true, currency: "ซิกเกิ้ล", live: 0, items: [{ id: "ing_mongrel", label: "ขนสุนัขพันทาง", icon: "🐕" }], groups: [], lootDefaults: {}, settings: {}, levels: [], game: [], points: [], rec: r,
  list: [{ id: "d1", name: "ถ้ำหมาป่า", icon: "⚔️", radiusM: 40, spawns: [], boss: null, entrances: [], st: { alive: 0, total: 0 }, d: 1 }] });
(async () => {
  let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i || ""); } };
  const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1300, height: 860 } }), errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.route("http://sx.test/**", (route) => { const u = new URL(route.request().url()).pathname, f = u.startsWith("/sixski-dungeon/") ? path.join(REPO, u) : path.join(REPO, "sixski-admin", u);
    return fs.existsSync(f) ? route.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith(".css") ? "text/css" : f.endsWith(".html") ? "text/html" : f.endsWith(".js") ? "application/javascript" : "application/octet-stream" }) : route.fulfill({ status: 404, body: "" }); });
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => window.sent.push([n, p ? JSON.parse(p) : null]); });
  await page.goto("http://sx.test/ui/index.html");
  const fire = (n, d) => page.evaluate(([k, x]) => window.dispatchEvent(new CustomEvent(k, { detail: x })), [n, d]);
  await fire("ui:boot", { head: true, perms: {}, me: { name: "Boss", id: "1" }, state: {}, players: [], exts: [{ id: "dungeon", script: "/sixski-dungeon/ui/admin-page.js", style: "/sixski-dungeon/ui/admin-page.css" }], menu: { items: [{ id: "dungeon", kind: "page", page: "dungeon", name: "ดันเจียน", ranks: [] }] } });
  await page.waitForTimeout(500); await page.evaluate(() => go("dungeon"));
  const data = (r) => fire("ui:data", { kind: "ext", data: { id: "dungeon", data: state(r) } });
  await data(rec); await page.waitForTimeout(300); await page.click("[data-dn='rec']"); const t = await page.innerText("#sheet-box");
  ok("เห็นของที่จะใส่ เงินเฉพาะบอส และจุดที่ไม่แตะ", /WolfBlack/.test(t) && /100–200/.test(t) && /ตั้งเองไว้แล้ว 1 จุด/.test(t) && /ยังไม่มีไอเท็ม กลิ่นศพ/.test(t), t);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  await page.click(".dn-rec [data-pick='r:0']"); ok("ติ๊กออก", /ใส่ให้ 1 จุด/.test(await page.innerText("#dn-recok")));
  await page.click("#dn-recok"); const s = await page.evaluate(() => JSON.stringify(window.sent.at(-1))); ok("ส่งเฉพาะที่ติ๊ก แล้วปิด", /dropRec/.test(s) && /d1\|boss/.test(s) && !/d1\|a/.test(s) && !(await page.isVisible("#dn-recok")), s);
  await data({ rows: [], own: 0, lost: [] }); await page.click("[data-dn='rec']"); ok("ไม่มีอะไรต้องใส่", /ไม่มีจุดเกิดที่ต้องใส่เพิ่ม/.test(await page.innerText("#sheet-box")));
  ok("หน้าไม่ error", !errs.length, errs.join(" | ")); console.log(`${pass}/${pass + fail} passed`); await b.close(); if (fail) process.exit(1);
})();
