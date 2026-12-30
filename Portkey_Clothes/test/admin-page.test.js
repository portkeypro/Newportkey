// เทสหน้า ADMIN › 👗 ร้านชุด (Playwright) Portkey_Clothes v1.2.0: node Portkey_Clothes/test/admin-page.test.js [ภาพ.png]
// จำลองเมนู ADMIN ของ sixski-admin (window.SX) แล้วโหลด admin-clothes.js จริง · ข้อมูลหน้าเอาจากเซิร์ฟจำลอง (Bag + Shop + Clothes)
// แล้วเทสปุ่ม ประเภทร้าน ในหน้า 🏪 ร้านค้า ของ Portkey_Shop ด้วย
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { world } = require("./world");
const REPO = path.join(__dirname, "..", "..");

const SHOPS = [
  { id: "s1", name: "ร้านชุดมาดาม", npc: "X", x: 0, y: 0, z: 0, areaId: "Overland", stock: [], buy: [], signCfg: {}, kind: "clothes" },
  { id: "s2", name: "ร้านของชำ", npc: "X", x: 9, y: 0, z: 0, areaId: "Overland", stock: [], buy: [], signCfg: {} },
];
const LINES = { s1: [{ id: "Outfit_014_Common", name: "ชุดนักเรียนฤดูหนาว", price: 450, houses: [] }, { id: "Back_003_Common", name: "ผ้าคลุมขนสัตว์", price: 300, houses: ["Slytherin"] }] };
const W = world({ shops: SHOPS, clothesData: { "lines.json": LINES }, school: true });
const admin = W.mkP(7, { name: "Admin" });
const PAGE = W.page("clothes");
const SPAGE = W.pages.find((x) => x.id === "shop");

const shell = (res, file, id) => `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/${res}/ui/${file}.css"></head><body style="background:#18181b">
<div id="app" class="app"><main class="main"><div id="content"></div></main></div>
<div id="sheet" class="hidden"><div id="sheet-box"></div></div>
<script>
  window.acts = []; window.toasts = [];
  const $ = (i) => document.getElementById(i);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const row = (attrs, icon, a, b, right, click = true) => '<div class="rw' + (click ? " click" : "") + '" ' + attrs + '>' + (icon || "") + '<div class="t"><div class="a">' + a + '</div>' + (b ? '<div class="b">' + b + '</div>' : "") + '</div>' + (right == null ? "" : right) + '</div>';
  const sw = (on, attrs) => '<button class="sw' + (on ? " on" : "") + '" ' + attrs + '></button>';
  let sheetFn = null;
  const openSheet = (html, fn) => { $("sheet-box").innerHTML = html; sheetFn = fn; $("sheet").classList.remove("hidden"); };
  const closeSheet = () => { $("sheet").classList.add("hidden"); sheetFn = null; };
  $("sheet").addEventListener("click", (e) => { const el = e.target.closest("[data-pick],[data-ok]"); if (!el || !sheetFn) return; if (sheetFn(el.dataset.pick !== undefined ? el.dataset.pick : null) !== false) closeSheet(); });
  window.SX = { esc, openSheet, closeSheet, row, sw, S: { page: "${id}" },
    toast: (m) => window.toasts.push(m), act: (pid, t, d) => window.acts.push([pid, t, d]),
    renderAll: () => { $("content").innerHTML = window.PAGE.render(); },
    pickList: (title, opts, cur, fn) => openSheet("<h4>" + esc(title) + "</h4>" + opts.map(([v, l]) => '<div class="op" data-pick="' + esc(v) + '">' + esc(l) + "</div>").join(""), (v) => (v == null ? false : fn(v))),
    askText: (title, text, ph, fn, o = {}) => openSheet("<h4>" + esc(title) + "</h4>" + (ph != null ? '<input id="ask-in" value="' + esc(o.value || "") + '">' : "") + '<button data-ok>ok</button>', () => fn(ph != null ? $("ask-in").value.trim() : "")),
    registerPage: (pid, def) => { window.PAGE = def; window.PAGE_ID = pid; } };
  for (const ev of ["click", "input", "change", "keydown"]) $("content").addEventListener(ev, (e) => window.PAGE && window.PAGE[ev] && window.PAGE[ev](e));
</script>
<script src="/${res}/ui/${file}.js"></script></body></html>`;

(async () => {
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const errs = [], bad = []; page.on("pageerror", (e) => errs.push(e.message));
  page.on("response", (r) => { if (r.status() >= 400 && !/deniz|\/Portkey_Bag\/ui\/img\/(icons\/cape|items\/set)/.test(r.url())) bad.push(r.url()); });
  const asked = []; page.on("request", (q) => asked.push(q.url()));
  let html = shell("Portkey_Clothes", "admin-clothes", "clothes");
  await page.route("https://cdn.tools.deniz.cyou/**", (route) => route.fulfill({ status: 404, body: "" }));
  await page.route("http://sx.test/**", (route) => {
    const u = new URL(route.request().url());
    if (u.pathname === "/") return route.fulfill({ body: html, contentType: "text/html" });
    const f = path.join(REPO, decodeURIComponent(u.pathname));
    if (!f.startsWith(REPO) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith(".css") ? "text/css" : f.endsWith(".js") ? "application/javascript" : "application/octet-stream" });
  });
  let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info || ""); } };
  const load = (st) => page.evaluate((st) => { if (window.PAGE.data(st)) document.getElementById("content").innerHTML = window.PAGE.render(); }, st);
  const acts = () => page.evaluate(() => window.acts);
  const text = () => page.textContent("#content");

  await page.goto("http://sx.test/");
  await page.waitForFunction(() => window.PAGE);
  ok("page id = clothes", (await page.evaluate(() => window.PAGE_ID)) === "clothes");
  await load(PAGE.state(admin));
  const tabs = await page.$$eval("#content .pkc > .tabs:first-child button", (x) => x.map((y) => y.textContent));
  ok("tabs: ชุดที่ขาย · ตู้ / ร้านตัดผม · ตั้งค่า", JSON.stringify(tabs) === JSON.stringify(["👗 ชุดที่ขาย", "🎓 ชุดประจำปี", "🧹 ชุดการบิน", "📍 ตู้ / ร้านตัดผม", "⚙️ ตั้งค่า"]), JSON.stringify(tabs));
  ok("only clothes shops listed (ร้านของชำ is not)", (await text()).includes("ร้านชุดมาดาม") && !(await text()).includes("ร้านของชำ"));
  ok("lines shown with price + houses", (await text()).includes("ชุดนักเรียนฤดูหนาว") && (await text()).includes("450") && (await text()).includes("สลิธีริน"), await text());
  ok("pictures try the gear web first", asked.some((s) => /cdn\.tools\.deniz\.cyou\/icons\/items\/gear\/UI_T_GA_Outfit_014/.test(s)));
  await page.waitForTimeout(300);
  ok("no picture on the web → slot icon instead", (await page.$$("img[data-pkc-chain]")).length === 0);

  // เลือกชุดจากรายการของเกม → ลองใส่ → วางขาย
  const pickBtns = await page.$$eval('[data-pkc="pick"]', (x) => x.map((y) => y.textContent));
  ok("picker buttons per slot (game list, sold ones left out)", pickBtns.length >= 4 && pickBtns.some((t) => /ชุด/.test(t)), JSON.stringify(pickBtns));
  await page.click('[data-pkc="pick"][data-v="Head"]');
  ok("picture grid opens (not the text list)", !!(await page.$("#pkc-grid .pkc-gt")) && (await page.$eval("#sheet", (e) => e.classList.contains("hidden"))));
  ok("grid rows keep their size when the list is long (no squashing)", (await page.$eval("#pkc-grid .pkc-gb", (e) => getComputedStyle(e).gridAutoRows)) === "max-content");
  ok("grid tiles try the gear web pictures", (await page.$$("#pkc-grid .pkc-gt img[data-pkc-chain]")).length > 0 || (await page.$$("#pkc-grid .pkc-gt .ic")).length > 0);
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(350);
  const tried = (await acts()).find((a) => a[1] === "tryOn");
  ok("↓ in the list tries the piece on (menu docks right)", tried && /^Head_/.test(tried[2].id) && (await acts()).some((a) => a[1] === "fitView" && a[2].on === true) && (await page.evaluate(() => document.body.classList.contains("pkc-dock"))), JSON.stringify(await acts()));
  await page.keyboard.press("e");
  ok("E turns the character", (await acts()).some((a) => a[1] === "fitView" && a[2].turn === 45));
  if (process.argv[3]) await page.screenshot({ path: process.argv[3] });
  ok("grid follows the docked menu (3 columns)", (await page.$eval("#pkc-grid", (e) => e.style.getPropertyValue("--cols"))) === "3");
  await page.keyboard.press("Enter");
  ok("Enter picks it → draft box, grid closed", !!(await page.$("#pkc-dprice")) && !(await page.$("#pkc-grid")));
  await page.fill("#pkc-dprice", "250"); await page.dispatchEvent("#pkc-dprice", "input");
  await page.fill("#pkc-dname", "หมวกพ่อมด"); await page.dispatchEvent("#pkc-dname", "input");
  await page.click('[data-pkc="dhouse"][data-v="Gryffindor"]');
  await page.click('[data-pkc="dyear"][data-v="5"]'); await page.click('[data-pkc="dyear"][data-v="3"]');
  ok("draft: year buttons (ทุกปี + ปี 1-7 + จบแล้ว)", (await page.$$('[data-pkc="dyear"]')).length === 9);
  await page.click('[data-pkc="dsave"]');
  const save = (await acts()).find((a) => a[1] === "lineSave");
  ok("วางขาย sends shop + gear + name + price + houses", save && save[2].shop === "s1" && save[2].id === tried[2].id && save[2].name === "หมวกพ่อมด" && save[2].price === 250 && JSON.stringify(save[2].houses) === '["Gryffindor"]' && JSON.stringify(save[2].years) === "[3,5]", JSON.stringify(save));
  const r = PAGE.act(admin, "lineSave", save[2]);
  await load(PAGE.state(admin));
  ok("server accepts it and the list shows it", typeof r === "string" && (await text()).includes("หมวกพ่อมด"), String(r));
  ok("line row shows the years", (await text()).includes("ปี 3 / ปี 5"));
  ok("docked: boy/girl buttons", !!(await page.$('[data-pkc="fitg"][data-v="F"]')));
  await page.click('[data-pkc="fitg"][data-v="F"]');
  ok("girl button sends fitGender F", (await acts()).some((a) => a[1] === "fitGender" && a[2].g === "F"));
  PAGE.act(admin, "fitGender", { g: "F" });
  W.clo.client["pkclo:fitGender"](admin, { g: "F", ok: false });
  await load(PAGE.state(admin));
  ok("chosen gender shown + game cannot swap note", (await text()).includes("ลองเป็นหญิง") && (await text()).includes("สลับร่างไม่ได้"), await text());
  await page.click('[data-pkc="dock"]');
  ok("ขยายกลับ ends try-on (fitView off)", (await acts()).some((a) => a[1] === "fitView" && a[2].on === false) && !(await page.evaluate(() => document.body.classList.contains("pkc-dock"))));
  if (process.argv[2]) await page.screenshot({ path: process.argv[2], fullPage: true });

  // ลบ / เลื่อน
  await page.click('[data-pkc="down"][data-v="Outfit_014_Common"]');
  ok("↓ moves a line", (await acts()).some((a) => a[1] === "lineMove" && a[2].dir === "down" && a[2].id === "Outfit_014_Common"));
  await page.click('[data-pkc="del"][data-v="Back_003_Common"]'); await page.click("[data-ok]");
  ok("ลบ asks then sends lineDel", (await acts()).some((a) => a[1] === "lineDel" && a[2].id === "Back_003_Common"));

  // ชุดประจำปี
  await page.click('[data-pkc="tab"][data-v="year"]');
  ok("year tab: years 1-7 + จบแล้ว, houses, slots", (await page.$$('[data-pkc="yy"]')).length === 8 && (await page.$$('[data-pkc="yh"]')).length === 5 && (await page.$$('[data-pkc="ypick"]')).length === 6);
  await page.click('[data-pkc="yy"][data-v="2"]'); await page.click('[data-pkc="yh"][data-v="Slytherin"]');
  await page.click('[data-pkc="ypick"][data-v="Outfit"]');
  await page.keyboard.press("ArrowDown"); await page.waitForTimeout(350);
  ok("year pick: down arrow tries on", (await acts()).filter((a) => a[1] === "tryOn").length >= 2);
  await page.keyboard.press("Enter");
  const ys = (await acts()).find((a) => a[1] === "yearSet");
  ok("Enter sets year 2 Slytherin Outfit", ys && ys[2].year === 2 && ys[2].house === "Slytherin" && ys[2].slot === "Outfit" && /^Outfit_/.test(ys[2].id), JSON.stringify(ys));
  ok("server saves it", /ปี 2/.test(PAGE.act(admin, "yearSet", ys[2])));
  await load(PAGE.state(admin));
  ok("year tab shows the piece + count on the year button", (await text()).includes(ys[2].id) && (await page.textContent('[data-pkc="yy"][data-v="2"]')).includes("(1)"));
  await page.click('[data-pkc="yclear"][data-v="Outfit"]');
  ok("clear sends yearSet with no id", (await acts()).some((a) => a[1] === "yearSet" && a[2].id === "" && a[2].slot === "Outfit"));
  // ชุดการบิน
  await page.click('[data-pkc="tab"][data-v="fly"]');
  ok("fly tab: male/female + slots + item note", (await page.$$('[data-pkc="fg"]')).length === 2 && (await page.$$('[data-pkc="fpick"]')).length === 6 && (await text()).includes("clothes_flying"));
  await page.click('[data-pkc="fg"][data-v="M"]');
  await page.click('[data-pkc="fpick"][data-v="Back"]');
  await page.click("#pkc-grid .pkc-gt");
  await page.waitForTimeout(350);
  await page.click("#pkc-grid [data-gok]");
  const fs1 = (await acts()).find((a) => a[1] === "flySet");
  ok("click a picture + เลือกชิ้นนี้ = flySet male Back", fs1 && fs1[2].g === "M" && /^Back_/.test(fs1[2].id), JSON.stringify(fs1));
  ok("server saves the flying piece", /ชุดการบินผู้ชาย/.test(PAGE.act(admin, "flySet", fs1[2])));
  await load(PAGE.state(admin));
  ok("fly tab shows it", (await text()).includes(fs1[2].id));
  // จุด
  await page.click('[data-pkc="tab"][data-v="pt"]');
  await page.click('[data-pkc="here"][data-v="wardrobe"]');
  ok("➕ ตู้เสื้อผ้าตรงนี้ → here(wardrobe)", (await acts()).some((a) => a[1] === "here" && a[2].kind === "wardrobe"));
  // ตั้งค่า
  await page.click('[data-pkc="tab"][data-v="set"]');
  ok("settings show keys F / F4", (await text()).includes("F4") && (await text()).includes("/clothescheck"));
  await page.click('[data-pkc="setcam"]');
  ok("camera switch sends settingsSave", (await acts()).some((a) => a[1] === "settingsSave" && a[2].camera === false));
  // v1.4.0 รูปไอคอนวงล้อ / ชุดเซต จากคลังรูปของกระเป๋า
  await load({ ...PAGE.state(admin), bagImages: [{ path: "img/icons/cape.png", name: "ผ้าคลุม", cat: "icons" }, { path: "img/items/set.webp", name: "เซต", cat: "items" }] });
  ok("settings v1.4.0: 8 wheel icon rows (v1.8.0) + set picture row", (await page.$$('[data-pkc="icon"][data-k="wheel"]')).length === 8 && !!(await page.$('[data-pkc="icon"][data-k="set"]')) && (await text()).includes("รูปชุดเซตในกระเป๋า"));
  await page.click('[data-pkc="icon"][data-k="wheel"][data-v="Back"]');
  ok("icon picker shows the bag pictures", (await page.$$("#pkc-imgs [data-ipath]")).length === 2);
  await page.fill("#pkc-iq", "เซต");
  ok("icon picker search", (await page.$$("#pkc-imgs [data-ipath]")).length === 1);
  await page.fill("#pkc-iq", "");
  await page.click('#pkc-imgs [data-ipath="img/icons/cape.png"]');
  ok("pick = iconSet wheel Back + picker closes", (await acts()).some((a) => a[1] === "iconSet" && a[2].kind === "wheel" && a[2].slot === "Back" && a[2].path === "img/icons/cape.png") && !(await page.$("#pkc-imgs")));
  await page.click('[data-pkc="icon"][data-k="set"]');
  await page.click("#pkc-imgs [data-inone]");
  ok("ไม่ใช้รูป = iconSet set with no path", (await acts()).some((a) => a[1] === "iconSet" && a[2].kind === "set" && a[2].path === ""));
  // v1.7.0 รหัสชุดจากม็อด
  await load(PAGE.state(admin));
  ok("mods v1.8.0: built-in rows marked ✨ ของตกแต่ง + add row", (await page.$$('[data-pkc="medit"]')).length === 39 && (await text()).includes("แจ็กเก็ตกริฟฟินดอร์ 1") && (await text()).includes("✨ ของตกแต่ง") && !!(await page.$('[data-pkc="madd"]')));
  await page.click('[data-pkc="madd"]');
  await page.click('[data-pkc="mid"]'); await page.fill("#ask-in", "Cape_New_Common"); await page.click("#sheet [data-ok]");
  await page.click('[data-pkc="mslot"][data-v="Back"]'); await page.click('[data-pkc="mg"][data-v="F"]');
  await page.click('[data-pkc="mname"]'); await page.fill("#ask-in", "ผ้าคลุมใหม่"); await page.click("#sheet [data-ok]");
  await page.click('[data-pkc="msave"]');
  ok("add mod code → modSave with slot / gender / name", (await acts()).some((a) => a[1] === "modSave" && a[2].id === "Cape_New_Common" && a[2].slot === "Back" && a[2].g === "F" && a[2].name === "ผ้าคลุมใหม่"));
  await page.click('[data-pkc="medit"][data-v="SkullMask_Common"]');
  ok("edit opens the form with the code's slot", (await text()).includes("SkullMask_Common") && !!(await page.$('[data-pkc="mslot"][data-v="Face"].on')));
  await page.click('[data-pkc="mcancel"]');
  await page.click('[data-pkc="mdel"][data-v="Varsity_Hog1_Common"]'); await page.click("#sheet [data-ok]");
  ok("delete → modDel", (await acts()).some((a) => a[1] === "modDel" && a[2].id === "Varsity_Hog1_Common"));
  // ช่องเลือกชุด: ชุดเฉพาะชายไม่ขึ้นตอนลองเป็นหญิง
  {
    const st = PAGE.state(admin), g2 = { ...st.gear, Outfit: [...(st.gear.Outfit || []), "Gothicoutfit_male01_Common"] };
    const n = async (myG) => { await load({ ...st, gear: g2, myG }); await page.click('[data-pkc="tab"][data-v="shop"]'); return page.textContent('[data-pkc="pick"][data-v="Outfit"]'); };
    const m = await n("M"), f = await n("F");
    const num = (t) => Number((String(t).match(/\((\d+)\)/) || [])[1]);
    ok("male-only mod outfits (2 gothic, sold as accessories) counted for 👦, not for 👧", num(m) === num(f) + 2, `${m} / ${f}`);
    await page.click('[data-pkc="tab"][data-v="set"]');
  }
  // ไม่มีสิทธิ์
  await load({ ...PAGE.state(admin), perms: { manage: false } });
  ok("no permission → says so", (await text()).includes("ไม่มีสิทธิ์"));
  // ไม่มีร้านชุด
  await load({ ...PAGE.state(admin), perms: { manage: true }, shops: [] });
  await page.click('[data-pkc="tab"][data-v="shop"]');
  ok("no clothes shop yet → tells where to set the shop type", (await text()).includes("ประเภทร้าน"));

  // ---------- หน้า 🏪 ร้านค้า ของ Portkey_Shop: ปุ่มประเภทร้าน ----------
  html = shell("Portkey_Shop", "admin-shop", "shop");
  await page.goto("http://sx.test/");
  await page.waitForFunction(() => window.PAGE);
  await load(SPAGE.state(admin));
  ok("shop list marks the clothes shop", (await text()).includes("👗 ร้านชุด") && (await text()).includes("ชุด"), await text());
  await page.click('[data-shop-edit="s2"]');
  // Portkey_Shop 1.3.0+ ระบบร้านเป็นดรอปดาวน์
  ok("editor has shop system dropdown", !!(await page.$('#shop-kind')) && (await page.$$eval('#shop-kind option', (o) => o.map((x) => x.value))).includes("clothes"));
  await page.selectOption('#shop-kind', "clothes");
  await page.click('[data-shop-save="1"]');
  const se = (await acts()).find((a) => a[1] === "shopEdit");
  ok("save sends kind = clothes", se && se[2].kind === "clothes", JSON.stringify(se));
  SPAGE.act(admin, "shopEdit", se[2]);
  ok("server saved the kind", W.S().shops().find((s) => s.id === "s2").kind === "clothes");

  // v1.5.0 ของตกแต่งจากม็อด: ค้นชื่อไทย / รหัส → เลือก → วางขาย
  {
    html = shell("Portkey_Clothes", "admin-clothes", "clothes");
    await page.goto("http://sx.test/"); await page.waitForFunction(() => window.PAGE); await load(PAGE.state(admin));
    ok("accessories: button with the male list (4 ears, 2 wings, 1 mask)", (await page.textContent('[data-pkc="cpick"]')) === "✨ ของตกแต่ง (7)");
    await page.fill("#pkc-find", "WhiteMWings_Common");
    ok("accessories: found by code", (await page.textContent('[data-pkc="cpick"]')).includes("(1)"));
    await page.fill("#pkc-find", "หูแมว");
    ok("accessories: found by Thai name", (await page.textContent('[data-pkc="cpick"]')).includes("(4)"));
    await page.click('[data-pkc="cpick"]');
    ok("accessories: tiles show Thai names", (await page.textContent("#pkc-grid")).includes("หูแมวสีขาว"));
    if (process.argv[3]) await page.screenshot({ path: process.argv[3] });
    await page.click('#pkc-grid [data-gi="0"]'); await page.keyboard.press("Delete"); 
    ok("accessories: cannot be hidden", (await page.$$("#pkc-grid [data-gi]")).length === 4 && !(await acts()).some((a) => a[1] === "gearHide"));
    await page.keyboard.press("Enter");
    ok("accessories: draft gets the Thai name", (await page.inputValue("#pkc-dname")) === "หูแมวสีขาว");
    await page.fill("#pkc-dprice", "250"); await page.click('[data-pkc="dsave"]');
    const sv = (await acts()).filter((a) => a[1] === "lineSave").pop();
    ok("accessories: put on sale", sv && sv[2].id === "Head_CatWhite_Common" && sv[2].price === 250, JSON.stringify(sv));
    PAGE.act(admin, "lineSave", sv[2]); await page.fill("#pkc-find", ""); await page.evaluate(() => document.activeElement.blur()); await load(PAGE.state(admin));
    ok("accessories: sold one listed with its own slot, gone from the picker", /หูแมว · 250/.test(await text()) && (await page.textContent('[data-pkc="cpick"]')).includes("(6)"));
  }
  // v1.11.0 ราคาที่แนะนำ
  {
    const set = (id, price) => PAGE.act(admin, "lineSave", { shop: "s1", id, name: id, price, houses: [] });
    set("Outfit_014_Common", 450); set("Back_003_Common", 9000); set("Head_001_Common", 600); await page.evaluate(() => document.activeElement.blur()); await load(PAGE.state(admin));
    await page.click('[data-pkc="rec"]'); const box = await page.innerText("#sheet-box");
    ok("recommended: old → new by type, already right ones hidden", /450 → 3,000/.test(box) && /9,000 → 1,500/.test(box) && !/Head_001/.test(box), box);
    const ticks = () => page.$$eval(".pkc-rec .op", (l) => l.map((e) => e.innerText.replace(/\s+/g, " ")).filter((x) => /9,000|450/.test(x)).map((x) => x.trim()[0]).join(""));
    ok("recommended: dearer ones start unticked", (await ticks()) === "☑☐" || (await ticks()) === "☐☑", await ticks());
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
    await page.click('#pkc-recok'); const r = (await acts()).filter((a) => a[1] === "lineRec").pop();
    ok("recommended: sends ticked only", r && r[2].items.includes("s1|Outfit_014_Common") && !r[2].items.includes("s1|Back_003_Common"), JSON.stringify(r));
    PAGE.act(admin, "lineRec", { items: ["s1|Outfit_014_Common", "s1|nope"], price: 1 }); const l = PAGE.state(admin).shops[0].lines;
    ok("recommended: server sets its own price, others untouched", l.find((x) => x.id === "Outfit_014_Common").price === 3000 && l.find((x) => x.id === "Back_003_Common").price === 9000);
    ok("recommended: nothing picked → error", !!PAGE.act(admin, "lineRec", {}).error);
  }
  ok("no missing files", !bad.length, bad.join(", "));
  ok("no page errors", errs.length === 0, errs.join(" | "));
  console.log(`${pass}/${pass + fail} passed`); await b.close(); if (fail) process.exit(1);
})();
