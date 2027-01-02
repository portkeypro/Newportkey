// เทสหน้า "หน้าสร้างตัวละคร" ในเมนู ADMIN (ใช้หน้าเมนูจริงของ sixski-admin) · รัน: NODE_PATH=$(npm root -g) node Portkey_creator/test/admin-ui.test.js
const path = require("path");
const { chromium } = require("playwright");
const ADMIN_UI = path.join(__dirname, "..", "..", "sixski-admin", "ui", "index.html"), UI = path.join(__dirname, "..", "ui");
let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; console.log(`  ✓ ${name}`); } else { fail++; console.log(`  ✗ ${name}`); } };
const DATA = { version: "1.24.0", canSet: true, canOpen: true, form: null, open: 1, done: 20, join: { ok: true }, foundations: { selectorOff: true, spawnSelectorOff: true }, cameras: ["near", "mid", "far"],
  points: [{ key: "join", spot: { x: 1, y: 2, z: 3, yaw: 0 }, place: "ห้องโถงใหญ่" }, { key: "newChar", spot: null, place: "" }], spotPlace: "ใกล้<b>สถานีรถไฟ</b>",
  groups: ["preset", "face", "cheek", "glasses", "hairStyle", "beard", "freckles", "moles", "scars", "mark", "eyes", "voice", "other", "newThing"],
  s: { enabled: true, letter: true, login: true, thai: true, thaiRequired: false, selfTime: true, isolate: true, clearWeather: true, spot: { x: 5, y: 6, z: 7, yaw: 90, name: "x" }, camera: "mid", hour: 9, presets: "1-5", hidden: ["moles"] } };

(async () => {
  console.log("Portkey_creator admin ui");
  const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1280, height: 860 } }), errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; if (d) window.sent.push(d); }; });
  await page.goto("file://" + ADMIN_UI);
  const fire = (n, d) => page.evaluate(([a, x]) => window.dispatchEvent(new CustomEvent(a, { detail: x })), [n, d]), push = (d) => fire("ui:data", { kind: "ext", data: { id: "pkcreator", data: d } });
  await fire("ui:boot", { pos: null, perms: {}, head: true, lv: 0, rank: { name: "Head_Admin", color: "#7a2e1c" }, me: { name: "HeadAdmin", id: "1" }, state: {}, players: [], exts: [{ id: "pkcreator", script: "", style: "" }], menu: { items: [{ id: "pkcreator", kind: "page", page: "pkcreator", name: "หน้าสร้างตัวละคร" }], shortcuts: {} } });
  await page.addStyleTag({ path: path.join(UI, "admin-page.css") }); await page.addScriptTag({ path: path.join(UI, "admin-page.js") });
  await page.evaluate(() => { S.page = "pkcreator"; renderAll(); }); await push(DATA);
  const text = () => page.$eval("#content", (e) => e.innerText), last = async () => (await page.evaluate(() => window.sent)).pop(), tab = (k) => page.click(`[data-pkc-tab="${k}"]`), fits = () => page.$eval("#content", (e) => e.scrollHeight - e.clientHeight);
  const shot = (n) => page.screenshot({ path: `/tmp/pkc-${n}.png` });
  let a;
  ok("4 แท็บ เปิดมาเจอ ตอนเข้าเกม ไม่ต้องเลื่อน", (await page.$$("[data-pkc-tab]")).length === 4 && /แต่งแล้ว\s*20 ตัวละคร/.test(await text()) && await fits() <= 1); await shot("1");
  await page.click('[data-pkc-toggle="letter"]'); a = await last(); ok("สวิตช์จดหมาย", a.t === "toggle" && a.data.key === "letter");
  await push({ ...DATA, foundations: {} }); ok("ไฟล์ตั้งค่าของเกมยังไม่ถูก = บอกวิธีแก้", /autoOpenOnJoin/.test(await text()) && /showSelector/.test(await text())); await push(DATA);
  await tab("at"); await shot("2"); let t = await text();
  ok("บอกชื่อสถานที่ของ 3 จุด · ไม่ได้ตั้ง · ชื่อแปลกถูก escape", /ตอนนี้: ห้องโถงใหญ่/.test(t) && /ตอนนี้: ยังไม่ได้ตั้ง/.test(t) && t.includes("ตอนนี้: ใกล้<b>สถานีรถไฟ</b>") && await fits() <= 1);
  ok("จุดที่ไม่ได้ตั้ง กดไปดูและลบไม่ได้", await page.$eval('[data-pkc-ptgo="newChar"]', (e) => e.disabled) && await page.$eval('[data-pkc-ptdel="newChar"]', (e) => e.disabled));
  await page.click('[data-pkc-pt="newChar"]'); a = await last(); ok("ตั้งจุดเกิดครั้งแรก", a.t === "pointHere" && a.data.key === "newChar"); await page.click('[data-pkc-ptgo="join"]'); a = await last(); ok("ไปดู", a.t === "pointGo" && a.data.key === "join");
  await page.click('[data-pkc-ptdel="join"]'); await page.click("#sheet-box [data-ok]"); a = await last(); ok("ลบ ถามก่อน", a.t === "pointClear" && a.data.key === "join");
  await page.click('[data-pkc="spotHere"]'); a = await last(); ok("ตั้งจุดสร้างตัวละครทันที ไม่ถามชื่อ", a.t === "spotHere"); await page.click('[data-pkc-cam="far"]'); a = await last(); ok("กล้อง", a.t === "camera" && a.data.camera === "far");
  await tab("on"); await shot("3"); await page.fill("[data-pkc-presets]", "1-3"); await page.click('[data-pkc="presets"]'); a = await last(); ok("แบบสำเร็จรูป", a.t === "presets" && a.data.text === "1-3");
  await page.$eval("[data-pkc-hour]", (e) => { e.value = "18"; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); }); a = await last(); ok("เวลา", a.t === "hour" && a.data.hour === 18 && /18:00/.test(await text()));
  await tab("cat"); await shot("4"); ok("หมวดครบ 14 รวมหมวดที่เกมเพิ่มใหม่ · ไฝปิดอยู่", (await page.$$("[data-pkc-hide]")).length === 14 && !(await page.$eval('[data-pkc-hide="moles"]', (e) => e.classList.contains("on"))));
  await page.click('[data-pkc-hide="moles"]'); a = await last(); ok("เปิดหมวด", a.t === "hide" && a.data.group === "moles");
  await tab("in"); await page.click('[data-pkc="reset"]'); await page.click("#sheet-box [data-ok]"); a = await last(); ok("คืนค่าเริ่มต้น ถามก่อน", a.t === "reset");
  await push({ ...DATA, canSet: false }); ok("ไม่มีสิทธิ์ตั้งค่า = กดไม่ได้", await page.$$eval("[data-pkc-toggle]", (l) => l.every((e) => e.disabled)) && !(await page.$('[data-pkc="reset"]')));
  ok("ไม่มี error ในหน้า", errs.length === 0); if (errs.length) console.log(errs);
  await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
