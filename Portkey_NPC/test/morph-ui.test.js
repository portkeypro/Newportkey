// เทสหน้า 🎭 แปลงร่าง ในเมนู ADMIN (ใช้หน้าเมนูจริงของ sixski-admin) · รัน: node Portkey_NPC/test/morph-ui.test.js
const path = require("path");
const { chromium } = require("playwright");

const ADMIN_UI = path.join(__dirname, "..", "..", "sixski-admin", "ui", "index.html");
const UI = path.join(__dirname, "..", "ui");
let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; console.log(`  ✓ ${name}`); } else { fail++; console.log(`  ✗ ${name}`); } };

const LIST = [
  { id: "EleazarFig", cat: "prof", th: "ศ.ฟิก" }, { id: "MatildaWeasley", cat: "prof", th: "ศ.วีสลีย์ (รองครูใหญ่)" },
  { id: "SebastianSallow", cat: "student", th: "เซบาสเตียน แซลโลว์" }, { id: "T3StudentMale4", cat: "student", th: "" },
  { id: "T3TownspersonMale3", cat: "town", th: "" }, { id: "NearlyHeadlessNick", cat: "ghost", th: "นิกหัวเกือบขาด" },
  { id: "T3HouseElfMale1", cat: "creature", th: "" }, { id: "<b>Odd</b>", cat: "other", th: "" },
];
const CATS = [["prof", "ศาสตราจารย์ / ผู้ใหญ่ในปราสาท", "🎓"], ["student", "นักเรียน", "🧑‍🎓"], ["town", "ชาวบ้าน / คนขายของ", "🏘️"], ["ghost", "ผี", "👻"], ["creature", "เอลฟ์ / ก็อบลิน / ตัวพิเศษ", "🧝"], ["other", "อื่น ๆ (เจอในเกม)", "✨"]]
  .map(([k, label, icon]) => ({ k, label, icon, n: LIST.filter((m) => m.cat === k).length }));
const DATA = { version: "1.10.0", core: true, api: true, cats: CATS, list: LIST, fav: ["EleazarFig", "a:Owl", "Gone"],
  players: [{ id: 1, name: "HeadAdmin", me: true, transmog: "" }, { id: 7, name: "Pepper", me: false, transmog: "", form: { id: "Owl", th: "นกฮูก", left: 42000 } }] };

(async () => {
  console.log("Portkey_NPC morph ui");
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1280, height: 860 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; if (d) window.sent.push(d); }; });
  // หน้าแอดมินจริงโหลดรูปจาก /<resource>/… : ชี้มาที่โฟลเดอร์ในโปรเจกต์
  await page.route(/^file:\/\/\/(Portkey_NPC|sixski-pets|Portkey_Gnome)\//, (r) => r.fulfill({ path: path.join(__dirname, "..", "..", decodeURIComponent(new URL(r.request().url()).pathname)) }));
  await page.goto("file://" + ADMIN_UI);
  const fire = (name, detail) => page.evaluate(([n, d]) => window.dispatchEvent(new CustomEvent(n, { detail: d })), [name, detail]);
  await fire("ui:boot", { pos: null, perms: {}, head: true, lv: 0, rank: { name: "Head_Admin", color: "#7a2e1c" }, me: { name: "HeadAdmin", id: "1" }, state: {}, players: [],
    exts: [{ id: "morph", script: "", style: "" }], menu: { items: [{ id: "morph", kind: "page", page: "morph", name: "แปลงร่าง" }], shortcuts: {} } });
  await page.addStyleTag({ path: path.join(UI, "morph-page.css") });
  await page.addScriptTag({ path: path.join(UI, "morph-page.js") });
  await page.evaluate(() => { S.page = "morph"; renderAll(); });
  const text = () => page.$eval("#content", (e) => e.innerText), sent = () => page.evaluate(() => window.sent), lastAct = async () => (await sent()).pop();
  const names = () => page.$$eval(".nmo-it button:first-child", (l) => l.map((e) => e.querySelector(":scope > span:last-child").innerText.trim())), cat = (k) => page.click(`[data-mp="cat"][data-k="${k}"]`);
  const shot = (n) => page.screenshot({ path: `/tmp/pknpc-${n}.png` });
  const forms = require("../server/forms.js")({ readJson: () => ({ list: { Cow: { on: true, sec: 30 } } }), apiOf: () => ({}), WorldObject: { create() {} }, now: Date.now, num: (v, lo, hi, d) => (Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Number(v))) : d) });
  const frog = forms.state(); frog.api = frog.bag = frog.audio = true; for (const f of frog.list) { f.ok = f.id !== "DW_Wolf"; if (f.id === "Kneazle") f.colors = [["Tabby", false]]; if (f.id === "Phoenix") f.canFly = true; }
  const at = (id) => frog.list.find((f) => f.id === id); frog.now = [{ pid: 7, name: "Pepper", sub: "", id: "Owl", th: "นกฮูก", em: "🦉", by: "frog", left: 42000 }];
  const D2 = { ...DATA, frog }, push = (d = D2) => fire("ui:data", { kind: "ext", data: { id: "morph", data: d } });
  await push(); await page.waitForTimeout(150);
  ok("เปิดมาเจอใช้บ่อย · แปลงให้ตัวเอง · ร่างเดิม · คืนร่างกดไม่ได้", /แปลงให้\s*HeadAdmin/.test(await text()) && /ตอนนี้เป็น\s*ร่างเดิม/.test(await text()) && await page.$eval('[data-mp="clear"]', (e) => e.disabled) && (await names()).join() === "ศ.ฟิก,นกฮูก");
  ok("ปุ่มตั้งค่ากบและคนที่แปลงอยู่ อยู่ข้างช่องค้นหา", await page.evaluate(() => { const a = document.querySelector("#mp-q").getBoundingClientRect(), b = document.querySelector('[data-mp="view"][data-k="set"]').getBoundingClientRect(); return Math.abs(a.top - b.top) < 4 && b.left > a.right; }) && /คนที่แปลงอยู่ 1/.test(await text()));
  await shot("m1");
  await cat("ghost"); ok("หมวดผี 1 ตัว", (await names()).join() === "นิกหัวเกือบขาด"); await cat("other"); ok("ชื่อแปลกถูก escape", (await text()).includes("<b>Odd</b>"));
  await cat("extra"); ok("ตัวประกอบเป็นปุ่มเลข ชื่อไทย", /นักเรียนชาย/.test(await text()) && /เอลฟ์ชาย/.test(await text()) && (await page.$$(".nmo-x button")).length === 3); await shot("m2");
  await page.click('.nmo-x [data-id="T3StudentMale4"]'); let a = await lastAct(); ok("กดเลข = แปลงทันที", a.t === "set" && a.data.target === 1 && a.data.id === "T3StudentMale4");
  await page.fill("#mp-q", "ฟิก"); ok("ค้นหา ฟิก เหลือ 1", (await names()).join() === "ศ.ฟิก"); await page.fill("#mp-q", "ฮูก"); ok("ค้นหาเจอสัตว์ด้วย", (await names()).join() === "นกฮูก");
  await page.fill("#mp-q", "t3"); ok("ค้นหา t3 ไม่สนตัวพิมพ์", (await names()).length === 3); await push(); ok("ข้อมูลใหม่มาตอนพิมพ์: ช่องค้นหาไม่หลุด", await page.evaluate(() => document.activeElement.id === "mp-q" && document.activeElement.value === "t3"));
  await page.fill("#mp-q", "zzz"); ok("ไม่เจอ = บอก", /ไม่พบ "zzz"/.test(await text())); await page.fill("#mp-q", "");
  await cat("prof"); await page.click('.nmo-it [data-mp="fav"][data-id="MatildaWeasley"]'); a = await lastAct(); ok("กดดาว ส่ง fav ไม่แปลง", a.t === "fav" && a.data.id === "MatildaWeasley");
  await cat("animal"); ok("สัตว์ทั่วไป 14 ตัว + โนม", (await names()).length === 15 && (await names())[0] === "โนม"); await page.waitForTimeout(400); ok("รูปสัตว์ขึ้นครบ", await page.$$eval(".nmo-img", (l) => l.filter((e) => e.naturalWidth).length) === 15); await shot("m3");
  await page.click('[data-mp="pick"]'); await page.click('[data-pick="7"]'); ok("เลือก Pepper · ตอนนี้เป็นนกฮูก · การ์ดนกฮูกติดสี", /แปลงให้\s*Pepper/.test(await text()) && /ตอนนี้เป็น\s*นกฮูก/.test(await text()) && /นกฮูก/.test(await page.$eval(".nmo-it.on", (e) => e.innerText)));
  await page.click('.nmo-it [data-mp="set"][data-id="a:Gnome"]'); a = await lastAct(); ok("แปลงคนอื่นเป็นโนม", a.t === "animal" && a.data.target === 7 && a.data.id === "Gnome");
  await page.click('[data-mp="clear"]'); a = await lastAct(); ok("คืนร่างเดิม", a.t === "clear" && a.data.target === 7);
  await page.click('[data-mp="beast"][data-k="enemy"]'); ok("ตัวที่เซิร์ฟไม่มี ไม่ขึ้น", !(await names()).includes("หมาป่า DW") && (await names()).includes("หมาป่า"));
  await page.click('[data-mp="view"][data-k="now"]'); ok("คนที่แปลงอยู่: กินกบ เหลือเวลา", /Pepper\s*นกฮูก · กินช็อกโกแลตกบ เหลือ (4|3)\d วินาที/.test(await text())); await shot("m4");
  await page.click('[data-mp="clear"][data-pid="7"]'); a = await lastAct(); ok("คืนร่างจากรายชื่อ", a.t === "clear" && String(a.data.target) === "7"); await page.click('[data-mp="view"][data-k=""]'); ok("ปุ่มกลับ", !!(await page.$("#mp-q")));

  await page.click('[data-mp="view"][data-k="set"]'); await shot("m5"); ok("ตั้งค่ารวมพอดีจอ ไม่ต้องเลื่อน", await page.$eval("#content", (e) => e.scrollHeight <= e.clientHeight + 1));
  for (const [k, v, key] of [["fsec", "90", "sec"], ["fcryMax", "60", "cryMax"], ["fcryM", "40", "cryM"]]) { await page.fill(`[data-an="${k}"]`, v); await page.press(`[data-an="${k}"]`, "Enter"); a = await lastAct(); ok(`ตั้ง ${key} ${v}`, a.t === "frogSet" && a.data[key] === Number(v)); }
  for (const k of ["on", "human", "slow", "noDungeon", "fly", "attack", "sound"]) { await page.click(`[data-mp="fset"][data-k="${k}"]`); a = await lastAct(); ok(`สวิตช์ ${k}`, a.t === "frogSet" && a.data[k] === !frog[k]); }
  await page.click('[data-mp="view"][data-k="list"]'); ok("สัตว์ที่สุ่มได้ 14 แถว · วัว 30 วินาที", (await page.$$(".nmo-t:not(.h)")).length === 14 && await page.$eval('[data-an="sec"][data-id="Cow"]', (e) => e.value) === "30"); await shot("m6");
  await page.fill('[data-an="w"][data-id="Owl"]', "40"); await page.press('[data-an="w"][data-id="Owl"]', "Enter"); a = await lastAct(); ok("แก้น้ำหนัก", a.t === "formSet" && a.data.w === 40);
  const before = await page.$eval('[data-bar="Owl"]', (e) => e.textContent); await page.focus('[data-an="sec"][data-id="Owl"]'); await page.keyboard.type("12"); at("Owl").w = 40; await push();
  ok("ข้อมูลใหม่มาตอนพิมพ์: โอกาสขยับ ที่พิมพ์ไม่หาย", await page.$eval('[data-an="sec"][data-id="Owl"]', (e) => e.value) === "12" && await page.$eval('[data-bar="Owl"]', (e) => e.textContent) !== before);
  await page.press('[data-an="sec"][data-id="Owl"]', "Enter"); a = await lastAct(); ok("วินาทีรายตัว", a.data.sec === 12);
  const n = (await sent()).length; await page.fill('[data-an="w"][data-id="Owl"]', "abc"); await page.press('[data-an="w"][data-id="Owl"]', "Enter"); ok("ใส่ตัวหนังสือ ไม่ส่ง กลับค่าเดิม", (await sent()).length === n && await page.$eval('[data-an="w"][data-id="Owl"]', (e) => e.value) === "40");
  await page.click('[data-mp="ftog"][data-id="Fish"]'); a = await lastAct(); ok("เปิดปลา", a.data.id === "Fish" && a.data.on === true); await page.click('[data-mp="ftry"][data-id="Owl"]'); a = await lastAct(); ok("ปุ่มลอง", a.t === "formTry" && a.data.id === "Owl");
  await page.click('[data-mp="fall"][data-v=""]'); a = await lastAct(); ok("ปิดทั้งหมวด", a.t === "formCat" && a.data.cat === "wild" && a.data.on === false);
  await page.click('[data-mp="fcat"][data-k="beast"]'); await page.click('[data-mp="fmore"][data-id="Kneazle"]'); ok("ลายแมวปราสาทของนีซเซิล", (await page.$$('[data-an="color"] option')).length === 12); await shot("m7");
  await page.selectOption('[data-an="color"]', "cat:Variation3"); a = await lastAct(); ok("เลือกสี", a.data.color === "cat:Variation3");
  await page.fill('[data-an="sounds"][data-id="Kneazle"]', "cat_meow, cat_purr"); await page.click('[data-mp="fsnd"]'); a = await lastAct(); ok("ลองฟังใช้ที่พิมพ์อยู่", a.t === "formSound" && a.data.sounds === "cat_meow, cat_purr");
  await page.click('[data-mp="fcat"][data-k="enemy"]'); ok("ตัวที่เซิร์ฟไม่มี ลองไม่ได้", await page.$eval('[data-mp="ftry"][data-id="DW_Wolf"]', (e) => e.disabled));

  await page.click('[data-mp="view"][data-k=""]'); await cat("fav"); await push({ ...DATA, core: false, api: false, fav: [], players: [DATA.players[0]] });
  ok("Pepper ออก = กลับมาตัวเอง · เตือน 2 ข้อ · ใช้บ่อยว่างบอกวิธี", /แปลงให้\s*HeadAdmin/.test(await text()) && (await page.$$(".nmo-w")).length === 2 && /กดดาว/.test(await text()));
  await push({ ...D2, players: [{ ...DATA.players[0], transmog: "EleazarFig" }, DATA.players[1]] }); await fire("ui:dark", { on: true }); await shot("m8"); ok("โหมดมืด: ดาวบนการ์ดที่เลือกอ่านออก", await page.$eval(".nmo-it.on .st", (e) => getComputedStyle(e).color) === "rgb(75, 55, 48)");
  const hud = await b.newPage({ viewport: { width: 1280, height: 720 } }); hud.on("pageerror", (e) => errs.push(e.message));
  await hud.goto("file://" + path.join(UI, "form.html")); await hud.evaluate(() => { document.body.style.background = "#456"; dispatchEvent(new CustomEvent("form:show", { detail: { th: "นกฮูก", em: "🦉", img: "img/forms/owl.webp", left: 45000 } })); });
  await hud.waitForTimeout(700); ok("ป้ายมุมจอ: นกฮูก + เวลาที่เหลือ", /นกฮูก4\dวินาที/.test((await hud.textContent("#box")).replace(/\s/g, ""))); await hud.screenshot({ path: "/tmp/pknpc-frog5.png" });

  ok("ป้ายใช้รูปจริง ไม่ใช่อีโมจิ", await hud.$eval("#pic", (e) => !e.hidden && e.naturalWidth > 0) && await hud.$eval("#em", (e) => e.hidden));
  await hud.evaluate(() => { dispatchEvent(new CustomEvent("form:dark", { detail: { on: true } })); dispatchEvent(new CustomEvent("form:show", { detail: { th: "แมงมุมวูดเลาส์ตัวใหญ่", em: "🕷️", img: "img/forms/none.webp", left: 4000, dark: true } })); });
  await hud.waitForTimeout(700); ok("ไม่มีรูป = อีโมจิ · ใกล้หมดเวลาเป็นสีแดง · โหมดมืด", await hud.$eval("#em", (e) => !e.hidden) && await hud.$eval("#box", (e) => e.classList.contains("low")) && await hud.$eval("body", (e) => e.classList.contains("dark")));
  await hud.screenshot({ path: "/tmp/pknpc-frog6.png" });
  ok("ไม่มี error ในหน้า", errs.length === 0);
  if (errs.length) console.log(errs);
  await b.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
