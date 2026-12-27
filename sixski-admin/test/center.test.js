// เทส v1.14.0 หน้ากลางในเมนู ADMIN จริง: 🏪 ร้านค้า รวมร้านของ ตกปลา / สัตว์เลี้ยง · 🎓 ชุดนักเรียน รวมชุดพื้นฐาน + ชุดประจำปี · ปุ่มลัดระหว่างหน้า
// node sixski-admin/test/center.test.js [โฟลเดอร์ภาพ]
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const REPO = path.join(__dirname, "..", "..");
let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i === undefined ? "" : i); } };
const EXT = { shop: ["Portkey_Shop", "admin-shop"], fishing: ["Portkey_Fishing", "admin-page"], pets: ["sixski-pets", "admin-page"], dorm: ["Portkey_Dormitory", "admin-page"], clothes: ["Portkey_Clothes", "admin-clothes"] };
const GEAR = { Outfit: ["Outfit_001_Basic", "Outfit_014_Common"], Neck: ["Neck_005_Common"] };
const shopOf = (id, name, type) => ({ id, name, type, npc: "N", stall: { style: "a", pole: true, yaw: 0, fwd: 0, side: 0, z: 0 }, d: 12.4, status: { npc: "ok", stall: "ok" } });
const STATE = {
  shop: { bagOk: true, perms: { shopManage: true, restock: true, shopSettings: true }, shops: [{ id: "s1", name: "ร้านป้าแมว", npc: "AlbieWeekes", kind: "", stock: [], buy: [], sign: {} }], catalog: {}, cats: [], images: [], npcList: [["AlbieWeekes", "Albie"]], settings: { key: "e", shopRangeM: 3 }, imgBase: "", buildKeys: {}, clothesOk: true, wandOk: true },
  fishing: { bag: true, npcApi: true, objApi: true, currency: "ซิกเกิ้ล", shopRangeM: 3, shops: [shopOf("p1", "ร้านเหยื่อ <b>ลุง</b>", "bait")], types: [["bait", "ร้านขายเหยื่อ"], ["fish", "ร้านรับซื้อปลา"], ["both", "ร้านรวม"]], stalls: [["a", "แผง"]], npcs: [["N", "ลุง"]], baits: [], fish: [], spots: [], bagItems: [], bagCats: [], timing: {} },
  pets: { bag: true, currency: "ซิกเกิ้ล", perms: { petsFarm: true, petsManage: true }, npcs: [{ id: "n1", kind: "buyer", name: "รับซื้อสัตว์", look: "L", lookName: "ป้า", d: null }], looks: [["L", "ป้า"]], species: [], raising: [], wild: [], zones: [], comp: { list: [] }, drop: {}, settings: {}, look: {} },
  dorm: { perms: { outfit: true, setpoint: true }, myG: "M", outfits: { School: { M: { Outfit: "Outfit_001_Basic" }, F: {} }, None: { M: {}, F: {} } }, outfitSlots: [["Outfit", "ชุด", "👕"], ["Neck", "คอ", "🧣"]], outfitSets: [["School", "x"], ["None", "y"]], colorHouses: [], gearList: GEAR, gearAll: true, gearHidden: { M: [], F: [] }, points: {}, queueList: [], testingList: [], results: [] },
  clothes: { perms: { manage: true }, schoolOk: true, shops: [], slots: [{ id: "Outfit", th: "ชุด", icon: "👕" }, { id: "Neck", th: "คอ", icon: "🧣" }], charmSlots: [], charms: [], gear: GEAR, hidden: { M: [], F: [] }, houses: [["Gryffindor", "กริฟฟินดอร์"], ["Slytherin", "สลิธีริน"]], years: [[1, "ปี 1"], [2, "ปี 2"]], yearOutfits: { 1: { all: { Outfit: "Outfit_001_Basic" }, "all:F": { Outfit: "Outfit_014_Common" } } }, flying: {}, who: { g: "M", house: "" }, points: [], settings: {} },
};
(async () => {
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1400, height: 860 } });
  page.setDefaultTimeout(4000); const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if (u.host !== "sx.test") return route.abort();
    const f = /^\/(Portkey_|sixski-)/.test(u.pathname) ? path.join(REPO, u.pathname) : path.join(REPO, "sixski-admin", u.pathname);
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ body: fs.readFileSync(f), contentType: { ".css": "text/css", ".html": "text/html", ".js": "application/javascript" }[path.extname(f)] || "application/octet-stream" });
  });
  await page.addInitScript((ST) => {
    window.sent = []; window.STATE = ST; window.gets = [];
    window.push = (id) => window.dispatchEvent(new CustomEvent("ui:data", { detail: { kind: "ext", data: { id, data: JSON.parse(JSON.stringify(window.STATE[id])) } } }));
    window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; if (!d) return; if (d.action === "xGet") { window.gets.push(d.ext); setTimeout(() => window.push(d.ext), 5); } if (d.action === "xAct") window.sent.push([d.ext, d.t, d.data]); };
  }, STATE);
  await page.goto("http://sx.test/ui/index.html");
  const fire = (n, d) => page.evaluate(([e, x]) => window.dispatchEvent(new CustomEvent(e, { detail: x })), [n, d]);
  const boot = (ids) => fire("ui:boot", { head: true, perms: {}, me: { name: "Boss", id: "1" }, state: {}, players: [{ id: "1", nickname: "Boss", lv: 0 }], exts: ids.map((id) => ({ id, script: `/${EXT[id][0]}/ui/${EXT[id][1]}.js`, style: `/${EXT[id][0]}/ui/${EXT[id][1]}.css` })),
    menu: { items: ["self", "give", "fit", ...Object.keys(EXT)].map((id) => ({ id, kind: "page", page: id, name: id, ranks: [] })) } });
  await boot(Object.keys(EXT)); await page.waitForTimeout(500);
  const go = async (id) => { await page.evaluate((x) => go(x), id); await page.waitForTimeout(60); };
  const text = () => page.$eval("#content", (e) => e.textContent), last = () => page.evaluate(() => window.sent[window.sent.length - 1]);
  const shot = (n) => (process.argv[2] ? page.screenshot({ path: path.join(process.argv[2], n + ".png") }) : null);

  // ---------- 🏪 ร้านค้า ----------
  await go("shop"); await shot("shop");
  ok("shop lists every system's shops", /ร้านป้าแมว/.test(await text()) && /ร้านเหยื่อ <b>ลุง<\/b>/.test(await text()) && /รับซื้อสัตว์/.test(await text()));
  ok("kinds of every system in one dropdown", (await page.$$eval("#shop-new-kind option", (o) => o.map((x) => x.value))).join() === ",clothes,wand,fishing:bait,fishing:fish,fishing:both,pets:both,pets:shop,pets:buyer");
  await page.selectOption("#shop-new-kind", "pets:shop"); await page.fill("#shop-new-name", "ฟาร์มลูน่า"); await page.click("[data-shop-onew]");
  ok("create pets shop with its name", JSON.stringify(await last()) === JSON.stringify(["pets", "npcAdd", { kind: "shop", name: "ฟาร์มลูน่า" }]), JSON.stringify(await last()));
  await page.selectOption("#shop-new-kind", "fishing:fish"); await page.click("[data-shop-onew]");
  ok("create fishing shop", (await last()).slice(0, 2).join() === "fishing,shopAdd" && (await last())[2].type === "fish");
  const at = (ext, a) => `[data-shop-oa="${a}"][data-ext="${ext}"]`;
  await page.click(at("fishing", "go")); ok("warp", JSON.stringify(await last()) === JSON.stringify(["fishing", "shopGo", { id: "p1" }]));
  await page.click(at("pets", "move")); ok("move asks first", (await last())[1] === "shopGo");
  await page.click("#pks-yes"); await page.waitForTimeout(30); ok("move pets NPC here", JSON.stringify(await last()) === JSON.stringify(["pets", "npcSet", { id: "n1", here: true }]), JSON.stringify(await last()));
  await page.click(at("fishing", "del")); await page.click("#pks-no"); await page.waitForTimeout(30); ok("cancel delete sends nothing", (await last())[1] === "npcSet");
  await page.click(at("fishing", "del")); await page.click("#pks-yes"); await page.waitForTimeout(30); ok("delete", JSON.stringify(await last()) === JSON.stringify(["fishing", "shopDel", { id: "p1" }]));
  await page.click(at("fishing", "rename")); await page.fill("#ask-in", "ร้านใหม่"); await page.click("#sheet-box [data-ok]");
  ok("rename", JSON.stringify(await last()) === JSON.stringify(["fishing", "shopEdit", { id: "p1", name: "ร้านใหม่" }]), JSON.stringify(await last()));
  await page.focus("#shop-new-name"); await page.fill("#shop-new-name", "พิมพ์ค้าง"); await page.evaluate(() => push("fishing")); await page.waitForTimeout(40);
  ok("data from another system does not wipe typing", (await page.$eval("#shop-new-name", (e) => e.value)) === "พิมพ์ค้าง" && await page.evaluate(() => document.activeElement.id === "shop-new-name"));

  await page.click(at("fishing", "open")); await page.waitForTimeout(80); await shot("fishing-detail");
  ok("details opens that shop on the fishing page", (await page.evaluate(() => S.page)) === "fishing" && /ขยับแผง/.test(await text()));
  await page.click('[data-pf="back"]'); await page.waitForTimeout(60);
  ok("back returns to ร้านค้า", (await page.evaluate(() => S.page)) === "shop");
  await go("fishing");
  ok("fishing page: no shop tab, no create button, link + range still there", !(await page.$('[data-pf="tab"][data-v="shop"]')) && !(await page.$('[data-pf="add"]')) && !!(await page.$('[data-nav-go="shop"]')) && !!(await page.$('[data-pf="range"]')));
  await go("shop"); await page.click(at("pets", "open")); await page.waitForTimeout(120); await shot("pets-detail");
  ok("details opens the pets NPC editor", (await page.evaluate(() => S.page)) === "pets" && /แก้ NPC/.test(await page.$eval("#sheet-box", (e) => e.textContent)));
  await page.click("#sheet-box [data-cancel]"); await page.evaluate(() => push("pets")); await page.waitForTimeout(40);
  ok("editor does not pop up again", await page.$eval("#sheet", (e) => e.classList.contains("hidden")) && !(await page.$('[data-pt="npcAdd"]')));

  // ---------- 🎓 ชุดนักเรียน ----------
  await go("fit"); await shot("fit-base");
  ok("fit: base outfit first, both systems loaded", /ช่องชุด/.test(await text()) && /Outfit_001_Basic/.test(await text()) && await page.evaluate(() => gets.includes("dorm") && gets.includes("clothes")));
  const pickBase = async () => { await page.click('[data-pd="opick"][data-v="Neck"]'); await page.click('#sheet-box [data-pick="Neck_005_Common"]'); await page.waitForTimeout(40); };
  await pickBase(); await page.click('[data-pd="osave"]');
  ok("fit: save base outfit", JSON.stringify(await last()) === JSON.stringify(["dorm", "outfitSet", { set: "School", g: "M", slot: "Neck", id: "Neck_005_Common" }]), JSON.stringify(await last()));
  await page.waitForTimeout(400); ok("fit: window stays docked while trying clothes", await page.evaluate(() => document.body.classList.contains("pd-dock")));
  await page.click('[data-pd="odock"]');
  await page.click('[data-fit="year"][data-v="1"]'); await shot("fit-year");
  ok("fit: year 1 shows the year outfit + count", /ชุดประจำปี 1 · ทุกบ้าน · ชายและหญิง/.test(await text()) && /ปี 1 \(2\)/.test(await text()));
  await page.click('[data-fit="house"][data-v="Gryffindor"]'); await page.click('[data-fit="g"][data-v="F"]');
  ok("fit: empty slot says where it comes from", /ใช้ของ ทุกบ้าน \(หญิง\): Outfit_014_Common/.test(await text()), await text());
  await page.click('[data-pkc="ypick"][data-v="Neck"]'); await page.waitForTimeout(40);
  await page.keyboard.press("ArrowDown"); await page.waitForTimeout(350); await page.keyboard.press("Enter"); await page.waitForTimeout(60);
  ok("fit: pick sends year + house + gender", JSON.stringify(await page.evaluate(() => sent.filter((x) => x[1] === "yearSet").pop())) === JSON.stringify(["clothes", "yearSet", { year: 1, house: "Gryffindor", g: "F", slot: "Neck", id: "Neck_005_Common" }]), JSON.stringify(await page.evaluate(() => sent.slice(-4))));
  await page.evaluate(() => { document.body.classList.remove("pkc-dock"); }); await go("clothes");
  ok("clothes page: year tab moved away, link there", !(await page.$('[data-pkc="tab"][data-v="year"]')) && !!(await page.$('[data-nav-go="fit"]')));
  await go("dorm"); ok("dorm page: outfit tab moved away, link there", !(await page.$('[data-pd="tab"][data-v="fit"]')) && !!(await page.$('[data-nav-go="fit"]')));

  // ---------- ระบบร้านค้าปิดอยู่: หน้าเดิมต้องสร้างร้านได้เอง ----------
  await boot(["fishing", "pets"]); await page.waitForTimeout(80); await go("fishing");
  ok("no ร้านค้า page: fishing keeps its own shop tab", !!(await page.$('[data-pf="tab"][data-v="shop"]')));
  await page.click('[data-pf="tab"][data-v="shop"]'); ok("…and can create", !!(await page.$('[data-pf="add"]')));
  ok("no page errors", !errs.length, errs.join(" | "));
  await b.close(); console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
