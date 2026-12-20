// เทสหน้า 🧑‍🎓 คนในเกม ในเมนู ADMIN (ใช้หน้าเมนูจริงของ sixski-admin) · รัน: node Portkey_NPC/test/ui.test.js
const path = require("path");
const { chromium } = require("playwright");

const ADMIN_UI = path.join(__dirname, "..", "..", "sixski-admin", "ui", "index.html");
const UI = path.join(__dirname, "..", "ui");
let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; console.log(`  ✓ ${name}`); } else { fail++; console.log(`  ✗ ${name}`); } };

const DATA = {
  version: "1.0.0", on: true, myArea: "hogwarts", myZone: "z1",
  groups: [{ k: "students", label: "นักเรียน + พรีเฟ็ค", on: true }, { k: "townsfolk", label: "ชาวบ้าน คนงาน เด็ก", on: true }, { k: "professors", label: "ศาสตราจารย์", on: true },
    { k: "ghosts", label: "ผี", on: true }, { k: "vendors", label: "คนขายของของเกม", on: false }],
  areas: [{ k: "hogwarts", label: "ปราสาทฮอกวอตส์", icon: "🏰", on: true, d: 30, here: 6 }, { k: "hogsmeade", label: "ฮอกส์มี้ด", icon: "🏘️", on: true, d: 100, here: 3 },
    { k: "overland", label: "นอกเมือง / หมู่บ้านอื่น", icon: "🌲", on: false, d: 60, here: 0 }],
  zones: [{ id: "z1", name: "ห้องโถงใหญ่", r: 30, on: true, d: 0, here: 1, dist: 0 }, { id: "z2", name: "<b>ลานหน้าปราสาท</b>", r: 50, on: false, d: 40, here: 0, dist: 120 }],
};

(async () => {
  console.log("Portkey_NPC ui");
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1280, height: 860 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; if (d) window.sent.push(d); }; });
  await page.goto("file://" + ADMIN_UI);
  const fire = (name, detail) => page.evaluate(([n, d]) => window.dispatchEvent(new CustomEvent(n, { detail: d })), [name, detail]);
  await fire("ui:boot", { pos: null, perms: {}, head: true, lv: 1, rank: { name: "Admin", color: "#7a2e1c" }, me: { name: "Admin", id: "1" }, state: {}, players: [],
    exts: [{ id: "npc", script: "", style: "" }], menu: { items: [{ id: "npc", kind: "page", page: "npc", name: "คนในเกม" }], shortcuts: {} } });
  await page.addStyleTag({ path: path.join(UI, "admin-page.css") });
  await page.addScriptTag({ path: path.join(UI, "admin-page.js") });
  await page.evaluate(() => { S.page = "npc"; renderAll(); });
  await fire("ui:data", { kind: "ext", data: { id: "npc", data: DATA } });
  const text = await page.$eval("#content", (e) => e.textContent);
  const sent = () => page.evaluate(() => window.sent);
  ok("แสดงกลุ่มคน 5 กลุ่ม · คนขายของปิดอยู่", (await page.$$(".np-chip")).length === 5 && (await page.$$(".np-chip.on")).length === 4 && /✕ คนขายของของเกม/.test(text));
  ok("แสดงพื้นที่หลัก 3 ที่ + จำนวนคน + %", /ปราสาทฮอกวอตส์/.test(text) && /มีผู้เล่นอยู่ 6 คน/.test(text) && /30%/.test(text) && /นอกเมือง \/ หมู่บ้านอื่น/.test(text) && /ปิดอยู่/.test(text));
  ok("พื้นที่ย่อย: คุณอยู่ในเขตนี้ · ห่าง 120 ม. · ชื่อถูก escape", /คุณอยู่ในเขตนี้/.test(text) && /ห่าง 120 ม\./.test(text) && text.includes("<b>ลานหน้าปราสาท</b>"));
  ok("พื้นที่ปิด แถบ % กดไม่ได้", await page.$eval('[data-np-area="overland"]', (e) => e.disabled) && await page.$eval('[data-np-zone="z2"]', (e) => e.disabled));
  ok("ไม่มีคำเตือนปิดทั้งเซิร์ฟตอนเปิด", !(await page.$(".np-warn")));
  await page.screenshot({ path: "/tmp/pknpc-admin.png" });

  await page.click('.np-chip[data-k="vendors"]');
  ok("กดกลุ่มคนขายของ ส่ง group on", (await sent()).some((x) => x.action === "xAct" && x.ext === "npc" && x.t === "group" && x.data.k === "vendors" && x.data.on === true));
  await page.click('[data-np="area"][data-k="overland"]');
  ok("กดสวิตช์นอกเมือง ส่ง area on", (await sent()).some((x) => x.t === "area" && x.data.k === "overland" && x.data.on === true));
  await page.$eval('[data-np-area="hogwarts"]', (e) => { e.value = "55"; e.dispatchEvent(new Event("input", { bubbles: true })); });
  ok("ลากแถบ เลข % เปลี่ยนตาม (ยังไม่บันทึก)", (await page.$eval('[data-np-area="hogwarts"] + .np-pc', (e) => e.textContent)) === "55%" && !(await sent()).some((x) => x.t === "area" && x.data.d !== undefined));
  await page.$eval('[data-np-area="hogwarts"]', (e) => e.dispatchEvent(new Event("change", { bubbles: true })));
  ok("ปล่อยแถบ ส่ง area d 55", (await sent()).some((x) => x.t === "area" && x.data.k === "hogwarts" && x.data.d === 55));
  await page.$eval('[data-np-zone="z1"]', (e) => { e.value = "20"; e.dispatchEvent(new Event("change", { bubbles: true })); });
  ok("แถบพื้นที่ย่อย ส่ง zoneSet d 20", (await sent()).some((x) => x.t === "zoneSet" && x.data.id === "z1" && x.data.d === 20));
  await page.click('[data-np="zone"][data-id="z1"]');
  ok("สวิตช์พื้นที่ย่อย ส่ง zoneSet on false", (await sent()).some((x) => x.t === "zoneSet" && x.data.id === "z1" && x.data.on === false));
  await page.click('[data-np="add"]');
  ok("ปุ่มเพิ่มพื้นที่ย่อย ส่ง zoneAdd", (await sent()).some((x) => x.t === "zoneAdd"));
  await page.click('[data-np="goto"][data-id="z2"]');
  ok("ปุ่ม 📍 ส่ง zoneGoto", (await sent()).some((x) => x.t === "zoneGoto" && x.data.id === "z2"));
  await page.click('[data-np="edit"][data-id="z1"]');
  await page.click('[data-pick="r"]');
  await page.fill("#ask-in", "45");
  await page.click("[data-ok]");
  ok("แก้รัศมี ส่ง zoneSet r 45", (await sent()).some((x) => x.t === "zoneSet" && x.data.id === "z1" && x.data.r === 45));
  await page.click('[data-np="del"][data-id="z1"]');
  await page.click("[data-ok]");
  ok("ลบ ถามก่อนแล้วส่ง zoneDel", (await sent()).some((x) => x.t === "zoneDel" && x.data.id === "z1"));
  await page.click('[data-np="master"]');
  ok("สวิตช์ทั้งเซิร์ฟ ส่ง master on false", (await sent()).some((x) => x.t === "master" && x.data.on === false));

  await fire("ui:data", { kind: "ext", data: { id: "npc", data: { ...DATA, on: false, zones: [] } } });
  const t2 = await page.$eval("#content", (e) => e.textContent);
  ok("ปิดทั้งเซิร์ฟ = เตือน · ไม่มีพื้นที่ย่อย = ข้อความว่าง", !!(await page.$(".np-warn")) && /ยังไม่มีพื้นที่ย่อย/.test(t2));
  ok("ไม่มี error ในหน้า", errs.length === 0);
  if (errs.length) console.log(errs);
  await b.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
