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
const DATA = { version: "1.1.0", core: true, api: true, cats: CATS, list: LIST, found: 2,
  players: [{ id: 1, name: "HeadAdmin", me: true, transmog: "" }, { id: 7, name: "Pepper", me: false, transmog: "NearlyHeadlessNick" }] };

(async () => {
  console.log("Portkey_NPC morph ui");
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1280, height: 860 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; if (d) window.sent.push(d); }; });
  // หน้าแอดมินจริงโหลดรูปจาก /<resource>/… : ชี้มาที่โฟลเดอร์ในโปรเจกต์
  await page.route(/^file:\/\/\/(Portkey_NPC|sixski-pets)\//, (r) => r.fulfill({ path: path.join(__dirname, "..", "..", decodeURIComponent(new URL(r.request().url()).pathname)) }));
  await page.goto("file://" + ADMIN_UI);
  const fire = (name, detail) => page.evaluate(([n, d]) => window.dispatchEvent(new CustomEvent(n, { detail: d })), [name, detail]);
  await fire("ui:boot", { pos: null, perms: {}, head: true, lv: 0, rank: { name: "Head_Admin", color: "#7a2e1c" }, me: { name: "HeadAdmin", id: "1" }, state: {}, players: [],
    exts: [{ id: "morph", script: "", style: "" }], menu: { items: [{ id: "morph", kind: "page", page: "morph", name: "แปลงร่าง" }], shortcuts: {} } });
  await page.addStyleTag({ path: path.join(UI, "morph-page.css") });
  await page.addScriptTag({ path: path.join(UI, "morph-page.js") });
  await page.evaluate(() => { S.page = "morph"; renderAll(); });
  await fire("ui:data", { kind: "ext", data: { id: "morph", data: DATA } });
  const text = () => page.$eval("#content", (e) => e.textContent);
  const sent = () => page.evaluate(() => window.sent);
  ok("ตั้งต้นแปลงตัวเอง · ร่างเดิม · ปุ่มคืนร่างกดไม่ได้", /แปลง: HeadAdmin \(ตัวเอง\)/.test(await text()) && /ร่างตอนนี้: ร่างเดิม/.test(await text()) && await page.$eval('[data-mp="clear"]', (e) => e.disabled));
  ok("แสดงทุกตัว 8 ตัว + หมวด 7 ปุ่ม (รวมทั้งหมด)", (await page.$$(".mp-it")).length === 8 && (await page.$$(".mp-cat")).length === 7);
  ok("ชื่อไทยกำกับ + ชื่อแปลกถูก escape", /ศ\.ฟิก/.test(await text()) && (await text()).includes("<b>Odd</b>"));
  await page.screenshot({ path: "/tmp/pknpc-morph.png" });

  await page.click('.mp-cat[data-k="ghost"]');
  ok("กดหมวดผี เหลือ 1 ตัว", (await page.$$(".mp-it")).length === 1);
  await page.click('.mp-cat[data-k="all"]');
  await page.fill("#mp-q", "ฟิก");
  ok("ค้นหาภาษาไทย 'ฟิก' เหลือ 1", (await page.$$(".mp-it")).length === 1);
  await page.fill("#mp-q", "t3");
  ok("ค้นหา 't3' (ไม่สนตัวพิมพ์) เหลือ 3", (await page.$$(".mp-it")).length === 3);
  await page.fill("#mp-q", "zzz");
  ok("ค้นหาไม่เจอ = ข้อความว่าง", /ไม่พบตัวละคร "zzz"/.test(await text()));
  await page.fill("#mp-q", "");

  await page.click('.mp-it[data-id="EleazarFig"]');
  ok("กดตัวละคร ส่ง set target ตัวเอง", (await sent()).some((x) => x.action === "xAct" && x.ext === "morph" && x.t === "set" && x.data.target === 1 && x.data.id === "EleazarFig"));
  await page.click('[data-mp="pick"]');
  await page.click('[data-pick="7"]');
  ok("เลือกผู้เล่น Pepper · เห็นร่างตอนนี้ + ไฮไลต์ตัวที่ใช้อยู่", /แปลง: Pepper/.test(await text()) && /ร่างตอนนี้: นิกหัวเกือบขาด/.test(await text()) && !!(await page.$('.mp-it.on[data-id="NearlyHeadlessNick"]')));
  await page.click('[data-mp="clear"]');
  ok("คืนร่างเดิม ส่ง clear target 7", (await sent()).some((x) => x.t === "clear" && x.data.target === 7));
  await page.click('.mp-it[data-id="T3HouseElfMale1"]');
  ok("แปลง Pepper เป็นเอลฟ์ ส่ง set target 7", (await sent()).some((x) => x.t === "set" && x.data.target === 7 && x.data.id === "T3HouseElfMale1"));
  await page.click('[data-mp="rescan"]');
  ok("ปุ่ม ↻ ส่ง rescan", (await sent()).some((x) => x.t === "rescan"));

  await fire("ui:data", { kind: "ext", data: { id: "morph", data: { ...DATA, core: false, api: false, players: [DATA.players[0]] } } });
  ok("Pepper ออกไปแล้ว = กลับมาแปลงตัวเอง · ไม่มี hmp-core / setTransmog = เตือน 2 ข้อ", /แปลง: HeadAdmin/.test(await text()) && (await page.$$(".mp-warn")).length === 2);

  // ---------------- 🐸 กบแปลงร่าง (v1.5.0) ----------------
  const forms = require("../server/forms.js")({ readJson: () => ({ list: { Cow: { on: true, sec: 30 } } }), num: (v, lo, hi, d) => (Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Number(v))) : d) });
  const frog = forms.state(); frog.api = frog.bag = frog.audio = true; for (const f of frog.list) { f.ok = f.id !== "DW_Wolf"; if (f.id === "Kneazle") f.colors = [["Tabby", false]]; if (f.id === "Phoenix") { f.canFly = true; f.sounds = ["phoenix_call"]; } }
  const at = (id) => frog.list.find((f) => f.id === id);
  frog.now = [{ pid: 7, name: "Pepper", sub: "", id: "Owl", th: "นกฮูก", em: "🦉", left: 42000 }];
  const push = () => fire("ui:data", { kind: "ext", data: { id: "morph", data: { ...DATA, frog } } });
  const lastAct = async () => { const s = await sent(); return s[s.length - 1]; };
  await push();
  ok("4 แท็บ · แท็บตัวละครของเดิมอยู่ครบ", (await page.$$('[data-mp="tab"]')).length === 4 && (await page.$$(".mp-it")).length === 8);
  await page.click('[data-mp="tab"][data-k="list"]');
  ok("แท็บสัตว์: สัตว์ทั่วไป 14 ตัว · วัว 30 วินาที", (await page.$$(".an-r")).length === 14 && await page.$eval('[data-an="sec"][data-id="Cow"]', (e) => e.value) === "30");
  const sum = await page.$$eval("[data-chip]", (l) => l.reduce((t, e) => t + parseFloat(e.textContent.split("· ")[1]), 0));
  ok(`โอกาส 3 หมวดรวมได้ราว 100% (${sum})`, Math.abs(sum - 100) < 1.6);
  await page.waitForTimeout(400); ok("รูปสัตว์ในเมนูขึ้นครบ 14 รูป", await page.$$eval(".an-img", (l) => l.length) === 14);
  await page.screenshot({ path: "/tmp/pknpc-frog1.png" });
  await page.fill('[data-an="w"][data-id="Owl"]', "40"); await page.press('[data-an="w"][data-id="Owl"]', "Enter");
  let a = await lastAct(); ok("แก้น้ำหนัก ส่ง formSet w 40", a.t === "formSet" && a.data.id === "Owl" && a.data.w === 40);
  const before = await page.$eval('[data-bar="Owl"]', (e) => e.textContent);
  await page.focus('[data-an="sec"][data-id="Owl"]'); await page.keyboard.type("12"); at("Owl").w = 40; await push();
  ok("ข้อมูลใหม่มาตอนพิมพ์อยู่: % ขยับ แต่ที่พิมพ์ไม่หาย", await page.$eval('[data-an="sec"][data-id="Owl"]', (e) => e.value) === "12" && await page.$eval('[data-bar="Owl"]', (e) => e.textContent) !== before);
  await page.press('[data-an="sec"][data-id="Owl"]', "Enter"); a = await lastAct(); ok("วินาทีรายตัว ส่ง sec 12", a.data.sec === 12);
  let n = (await sent()).length; await page.fill('[data-an="w"][data-id="Owl"]', "abc"); await page.press('[data-an="w"][data-id="Owl"]', "Enter");
  ok("ใส่ตัวหนังสือ ไม่ส่ง และกลับเป็นค่าเดิม", (await sent()).length === n && await page.$eval('[data-an="w"][data-id="Owl"]', (e) => e.value) === "40");
  await page.click('[data-mp="ftog"][data-id="Fish"]'); a = await lastAct(); ok("สวิตช์ปลา ส่ง on true", a.data.id === "Fish" && a.data.on === true);
  await page.click('[data-mp="ftry"][data-id="Owl"]'); a = await lastAct(); ok("ปุ่มลอง ส่ง formTry", a.t === "formTry" && a.data.id === "Owl");
  await page.click('[data-mp="fcat"][data-k="beast"]'); await page.click('[data-mp="fmore"][data-id="Kneazle"]');
  ok("นีซเซิลเลือกลายแมวปราสาทได้ (สุ่ม + สีเกม 1 + ลายแมว 10)", (await page.$$('[data-an="color"] option')).length === 12);
  await page.selectOption('[data-an="color"]', "cat:Variation3"); a = await lastAct(); ok("เลือกสี ส่ง color", a.data.color === "cat:Variation3");
  ok("v1.6.0 ช่องเสียงร้อง + ปุ่มลองฟัง", !!(await page.$('[data-an="sounds"][data-id="Kneazle"]')) && !!(await page.$('[data-mp="fsnd"][data-id="Kneazle"]')));
  await page.fill('[data-an="sounds"][data-id="Kneazle"]', "cat_meow, cat_purr"); await page.click('[data-mp="fsnd"][data-id="Kneazle"]'); a = await lastAct();
  ok("v1.6.0 ลองฟังใช้ที่พิมพ์อยู่ ส่ง formSound", a.t === "formSound" && a.data.id === "Kneazle" && a.data.sounds === "cat_meow, cat_purr");
  await page.fill('[data-an="sounds"][data-id="Kneazle"]', "cat_meow"); await page.press('[data-an="sounds"][data-id="Kneazle"]', "Enter"); a = await lastAct();
  ok("v1.6.0 บันทึกเสียง ส่ง formSet sounds", a.t === "formSet" && a.data.sounds === "cat_meow");
  ok("v1.6.0 ฟีนิกซ์มีป้าย 🕊️ บินได้ + 🔊", /ฟีนิกซ์ 🕊️ 🔊/.test(await text()));
  await page.waitForTimeout(300); await page.screenshot({ path: "/tmp/pknpc-frog2.png" });
  await page.click('[data-mp="fcat"][data-k="enemy"]'); await page.waitForTimeout(400); await page.screenshot({ path: "/tmp/pknpc-frog7.png" }); ok("ตัวที่เซิร์ฟไม่มี ลองไม่ได้", await page.$eval('[data-mp="ftry"][data-id="DW_Wolf"]', (e) => e.disabled));
  await page.click('[data-mp="tab"][data-k="set"]'); await page.fill('[data-an="fsec"]', "90"); await page.press('[data-an="fsec"]', "Enter");
  a = await lastAct(); ok("ตั้งเวลารวม ส่ง frogSet sec 90", a.t === "frogSet" && a.data.sec === 90);
  await page.screenshot({ path: "/tmp/pknpc-frog3.png" });
  await page.click('[data-mp="fset"][data-k="human"]'); a = await lastAct(); ok("สวิตช์ /human", a.data.human === false);
  for (const k of ["fly", "attack", "sound"]) { await page.click(`[data-mp="fset"][data-k="${k}"]`); a = await lastAct(); ok(`v1.6.0 สวิตช์ ${k} ส่ง false`, a.t === "frogSet" && a.data[k] === false); }
  await page.fill('[data-an="fcryMax"]', "60"); await page.press('[data-an="fcryMax"]', "Enter"); a = await lastAct(); ok("v1.6.0 ร้องห่างสุด 60", a.data.cryMax === 60);
  await page.fill('[data-an="fcryM"]', "40"); await page.press('[data-an="fcryM"]', "Enter"); a = await lastAct(); ok("v1.6.0 ระยะได้ยิน 40", a.data.cryM === 40);
  await page.screenshot({ path: "/tmp/pknpc-frog3b.png", fullPage: true });
  await page.click('[data-mp="tab"][data-k="now"]'); ok("แปลงร่างอยู่: Pepper เป็นนกฮูก", /Pepper.*เป็นนกฮูก · เหลือ 4\d วินาที/.test(await text()));
  await page.screenshot({ path: "/tmp/pknpc-frog4.png" });
  await page.click('[data-mp="fback"]'); a = await lastAct(); ok("ปุ่มคืนร่าง ส่ง formBack 7", a.t === "formBack" && String(a.data.target) === "7");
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
