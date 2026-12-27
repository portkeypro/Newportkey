// เทสหน้า 🐎 พาหนะ ในเมนู ADMIN (ใช้หน้าเมนูจริงของ sixski-admin) · รัน: node Portkey_Mounts/test/ui.test.js
const path = require("path");
const { chromium } = require("playwright");

const ADMIN_UI = path.join(__dirname, "..", "..", "sixski-admin", "ui", "index.html");
const UI = path.join(__dirname, "..", "ui");
let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; console.log(`  ✓ ${name}`); } else { fail++; console.log(`  ✗ ${name}`); } };

const DATA = {
  version: "1.0.0", bag: true,
  zones: [{ id: "z1", name: "ห้องโถงใหญ่", r: 30, here: 2, d: 0 }, { id: "z2", name: "<b>ดันเจี้ยน</b>", r: 80, here: 0, d: 120 }],
  items: [{ id: "mount_hippogriff", label: "นกหวีดฮิปโปกริฟฟ์", icon: "🦅", game: "ฮิปโปกริฟฟ์", slot: "animal" }, { id: "mount_broom", label: "ไม้กวาดบิน", icon: "🧹", game: "ไม้กวาดประจำบ้าน", slot: "broom" }],
  game: [{ id: "HippogriffMount", name: "ฮิปโปกริฟฟ์", slot: "animal", img: "file://" + path.join(UI, "img", "UI_T_Mount_Hippogriff_M_Default.webp") }, { id: "BroomHouse", name: "ไม้กวาดประจำบ้าน", slot: "broom", img: "y.webp" }, { id: "BroomEmberDash", name: "Ember Dash", slot: "broom", img: "z.webp" }],
  tabs: ["animal", "broom", "race"],
};

(async () => {
  console.log("Portkey_Mounts ui");
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1280, height: 860 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; if (d) window.sent.push(d); }; });
  await page.goto("file://" + ADMIN_UI);
  const fire = (name, detail) => page.evaluate(([n, d]) => window.dispatchEvent(new CustomEvent(n, { detail: d })), [name, detail]);
  await fire("ui:boot", { pos: null, perms: {}, head: true, lv: 1, rank: { name: "Admin", color: "#7a2e1c" }, me: { name: "Admin", id: "1" }, state: {}, players: [],
    exts: [{ id: "mounts", script: "", style: "" }], menu: { items: [{ id: "mounts", kind: "page", page: "mounts", name: "พาหนะ" }], shortcuts: {} } });
  await page.addStyleTag({ path: path.join(UI, "admin-page.css") });
  await page.addScriptTag({ path: path.join(UI, "admin-page.js") });
  await page.evaluate(() => { S.page = "mounts"; renderAll(); });
  await fire("ui:data", { kind: "ext", data: { id: "mounts", data: DATA } });
  const text = await page.$eval("#content", (e) => e.textContent);
  ok("แสดงเขต 2 เขต + ระยะ + จำนวนคนในเขต", /ห้องโถงใหญ่/.test(text) && /รัศมี 30 ม\. · มีคนอยู่ในเขต 2 คน · คุณอยู่ในเขตนี้/.test(text) && /ห่าง 120 ม\./.test(text));
  ok("ชื่อเขตถูก escape (ไม่เป็นตัวหนา)", text.includes("<b>ดันเจี้ยน</b>") && !(await page.$("#content .mt b")));
  ok("v1.4.0 แท็บแรก = สัตว์วิเศษ: ไอเทมสัตว์ + รูปสัตว์ของเกม · ไม่มีของไม้กวาด", /นกหวีดฮิปโปกริฟฟ์/.test(text) && !/ไม้กวาดบิน/.test(text) && (await page.$$(".mt-card")).length === 1);
  ok("v1.4.0 ไม่มีสคริปต์สนามแข่ง = ไม่แสดงแท็บสนามแข่ง", (await page.$$(".mt-tab")).length === 2);
  ok("ไม่มีคำเตือนกระเป๋าเมื่อมีกระเป๋า", !(await page.$(".mt-warn")));
  await page.screenshot({ path: "/tmp/mounts-admin.png" });
  await page.click('[data-mt="tab"][data-tab="broom"]');
  const bt = await page.$eval("#content", (e) => e.textContent);
  ok("v1.4.0 แท็บไม้กวาด: ไอเทมไม้กวาด + รูปไม้กวาด 2 แบบ + เขตห้ามขี่ชุดเดียวกัน", /ขี่ ไม้กวาดประจำบ้าน/.test(bt) && !/นกหวีดฮิปโปกริฟฟ์/.test(bt) && (await page.$$(".mt-card")).length === 2 && /ห้องโถงใหญ่/.test(bt));

  await page.click('[data-mt="add"]');
  ok("ปุ่มเพิ่มเขต ส่ง zoneAdd", (await page.evaluate(() => window.sent)).some((x) => x.action === "xAct" && x.ext === "mounts" && x.t === "zoneAdd"));
  await page.click('[data-mt="goto"][data-id="z2"]');
  ok("ปุ่ม 📍 ส่ง zoneGoto", (await page.evaluate(() => window.sent)).some((x) => x.t === "zoneGoto" && x.data.id === "z2"));
  await page.click('[data-mt="edit"][data-id="z1"]');
  await page.click('[data-pick="r"]');
  await page.fill("#ask-in", "45");
  await page.click("[data-ok]");
  ok("แก้รัศมี ส่ง zoneSet r 45", (await page.evaluate(() => window.sent)).some((x) => x.t === "zoneSet" && x.data.id === "z1" && x.data.r === 45));
  await page.click('[data-mt="del"][data-id="z1"]');
  await page.click("[data-ok]");
  ok("ลบเขต ถามก่อนแล้วส่ง zoneDel", (await page.evaluate(() => window.sent)).some((x) => x.t === "zoneDel" && x.data.id === "z1"));

  await fire("ui:data", { kind: "ext", data: { id: "mounts", data: { ...DATA, bag: false, zones: [] } } });
  ok("ไม่มีกระเป๋า = เตือน · ไม่มีเขต = ข้อความว่าง", !!(await page.$(".mt-warn")) && /ยังไม่มีเขต · ขี่ได้ทุกที่/.test(await page.$eval("#content", (e) => e.textContent)));

  // v1.4.0 แท็บสนามแข่ง = หน้าของ Portkey_BroomRace
  await page.evaluate(() => { S.exts.broomrace = { id: "broomrace" }; });
  await page.addStyleTag({ path: path.join(__dirname, "..", "..", "Portkey_BroomRace", "ui", "admin-page.css") });
  await page.addScriptTag({ path: path.join(__dirname, "..", "..", "Portkey_BroomRace", "ui", "admin-page.js") });
  await fire("ui:data", { kind: "ext", data: { id: "mounts", data: DATA } });
  await fire("ui:data", { kind: "ext", data: { id: "broomrace", data: { version: "1.2.0", bag: true, dun: true, pad: "BRR_01", maxPoints: 60, me: null, tracks: [{ id: "t1", name: "หอดูดาว", raceId: "BRR_01", on: true, perRing: 5, finish: 50, record: 100, pay: "money", perDay: 3, limitSec: 300, points: [{ x: 0, y: 0, z: 0 }, { x: 1000, y: 0, z: 0 }, { x: 2000, y: 0, z: 0 }], sign: { x: 0, y: 0, z: 0 }, d: 1, lengthM: 20, best: [], racing: 0 }] } } });
  ok("v1.4.0 มีสคริปต์สนามแข่ง = 3 แท็บ", (await page.$$(".mt-tab")).length === 3);
  await page.click('[data-mt="tab"][data-tab="race"]');
  ok("v1.4.0 กดแท็บสนามแข่ง = ขอข้อมูลสนามแข่ง + วาดหน้าสนามแข่งในหน้าพาหนะ", (await page.evaluate(() => window.sent)).some((x) => x.action === "xGet" && x.ext === "broomrace") && /หอดูดาว/.test(await page.$eval("#content", (e) => e.textContent)) && (await page.evaluate(() => S.page)) === "mounts");
  await page.click('[data-br="test"]');
  ok("v1.4.0 คลิกในแท็บสนามแข่ง ส่งคำสั่งของ broomrace", (await page.evaluate(() => window.sent)).some((x) => x.action === "xAct" && x.ext === "broomrace" && x.t === "test" && x.data.id === "t1"));
  await page.screenshot({ path: "/tmp/mounts-race-tab.png" });
  await fire("ui:data", { kind: "ext", data: { id: "mounts", data: { ...DATA, tabs: ["race"], zones: [], items: [], game: [] } } });
  ok("v1.4.0 มีแค่สิทธิ์สนามแข่ง = เห็นแท็บเดียว", (await page.$$(".mt-tab")).length === 1 && /หอดูดาว/.test(await page.$eval("#content", (e) => e.textContent)));
  ok("ไม่มี error ในหน้า", errs.length === 0);
  if (errs.length) console.log(errs);
  await b.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
