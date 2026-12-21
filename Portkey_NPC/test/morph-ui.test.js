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
  ok("ไม่มี error ในหน้า", errs.length === 0);
  if (errs.length) console.log(errs);
  await b.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
