// เทสหน้า 🏁 สนามแข่ง ในเมนู ADMIN (ใช้หน้าเมนูจริงของ sixski-admin) + HUD ผลการแข่ง · รัน: node Portkey_BroomRace/test/ui.test.js
const path = require("path");
const { chromium } = require("playwright");

const ADMIN_UI = path.join(__dirname, "..", "..", "sixski-admin", "ui", "index.html");
const UI = path.join(__dirname, "..", "ui");
let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; console.log(`  ✓ ${name}`); } else { fail++; console.log(`  ✗ ${name}`); } };

const T = (id, name, extra = {}) => ({ id, name, raceId: "BRR_01", on: true, perRing: 5, finish: 50, record: 100, pay: "money", perDay: 3, limitSec: 300, d: 2, racing: 0,
  sign: { x: 0, y: 0, z: 0 }, points: [{ x: 1000, y: 0, z: 2000, boost: false }, { x: 5000, y: 3000, z: 2500, boost: true }, { x: 9000, y: 1000, z: 2000, boost: false }, { x: 6000, y: -2000, z: 1500, boost: false }],
  best: [{ name: "Luna", time: "1:15.0" }], ...extra });
const DATA = { version: "1.0.0", bag: true, dun: false, pad: "BRR_01", maxPoints: 60, me: { x: 500, y: 0, z: 0 }, tracks: [T("t1", "หอดูดาว"), T("t2", "<b>หุบเขา</b>", { on: false, points: [], best: [] })] };

(async () => {
  console.log("Portkey_BroomRace ui");
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; if (d) window.sent.push(d); }; });
  await page.goto("file://" + ADMIN_UI);
  const fire = (name, detail) => page.evaluate(([n, d]) => window.dispatchEvent(new CustomEvent(n, { detail: d })), [name, detail]);
  await fire("ui:boot", { pos: null, perms: {}, head: true, lv: 1, rank: { name: "Admin", color: "#7a2e1c" }, me: { name: "Admin", id: "1" }, state: {}, players: [],
    exts: [{ id: "broomrace", script: "", style: "" }], menu: { items: [{ id: "broomrace", kind: "page", page: "broomrace", name: "สนามแข่ง" }], shortcuts: {} } });
  await page.addStyleTag({ path: path.join(UI, "admin-page.css") });
  await page.addScriptTag({ path: path.join(UI, "admin-page.js") });
  await page.evaluate(() => { S.page = "broomrace"; renderAll(); });
  await fire("ui:data", { kind: "ext", data: { id: "broomrace", data: DATA } });
  const text = await page.$eval("#content", (e) => e.textContent);
  ok("แท็บสนาม 2 สนาม + ปุ่มสร้างใหม่", /หอดูดาว/.test(text) && /⏸ <b>หุบเขา<\/b>/.test(text) && /สร้างสนามใหม่ตรงนี้/.test(text));
  ok("ชื่อสนามถูก escape", !(await page.$("#content .br-tab b")));
  ok("แผนที่วาดห่วง 4 วง + ฟองเร่ง 1 + ป้าย", (await page.$$(".br-map circle.ring")).length === 3 && (await page.$$(".br-map circle.fin")).length === 1 && (await page.$$(".br-map circle.bst")).length === 1 && /🏁/.test(await page.$eval(".br-map", (e) => e.textContent)));
  ok("ตั้งค่าแสดงพ้อยท์ / โบนัส / วันละ 3 รอบ / แท่น", /พ้อยท์ต่อห่วง5/.test(text) && /วันละ.*3 รอบ/.test(text) && /BRR_01 · ห่างคุณ 2 ม\./.test(text));
  ok("เตือนว่าไม่มี sixski-dungeon (EXP)", /ไม่พบ sixski-dungeon/.test(text));
  ok("5 อันดับแรก", /1\. Luna/.test(text) && /1:15\.0/.test(text));
  await page.screenshot({ path: "/tmp/broomrace-admin.png", fullPage: true });
  const last = async () => (await page.evaluate(() => window.sent)).filter((x) => x.action === "xAct" && x.ext === "broomrace").pop();
  await page.click('[data-br="add"]'); ok("📍 เพิ่มจุด ส่ง addPoint", (await last()).t === "addPoint");
  await page.click('[data-br="boost"][data-p="2"]'); const bo = await last(); ok("⚡ ที่จุด 3 ส่ง boost point 2", bo.t === "boost" && bo.data.point === 2);
  await page.click('[data-br="test"]'); ok("▶ ลองบิน ส่ง test", (await last()).t === "test");
  await page.click('[data-br="toggle"]'); const tg = await last(); ok("สวิตช์ปิดสนาม ส่ง on:false", tg.t === "set" && tg.data.on === false);
  await page.click('[data-br="edit"][data-k="perRing"]');
  await page.fill("#ask-in", "12"); await page.click("[data-ok]");
  const pr = await last(); ok("แก้พ้อยท์ต่อห่วง ส่ง perRing 12", pr.t === "set" && pr.data.perRing === 12);
  await page.click('[data-br="gameTrack"]'); await page.click("[data-ok]");
  const gt = await last(); ok("🎮 ใช้เส้นทางของเกม (มีจุดแล้ว = ถามก่อน) ส่ง gameTrack id t1", gt.t === "gameTrack" && gt.data.id === "t1");
  await page.click('[data-br="gameNew"]'); await page.fill("#ask-in", "ด่านเกม"); await page.click("[data-ok]");
  const gn = await last(); ok("🎮 สร้างจากด่านของเกม ส่ง gameTrack ชื่อใหม่", gn.t === "gameTrack" && gn.data.name === "ด่านเกม" && !gn.data.id);
  await page.click('[data-br="sel"][data-id="t2"]');
  ok("สลับไปสนามที่ยังไม่มีจุด = บอกให้เพิ่มจุด", /ยังไม่มีจุด/.test(await page.$eval("#content", (e) => e.textContent)));
  ok("ไม่มี error ในหน้า", errs.length === 0);
  if (errs.length) console.log(errs);

  // HUD
  const h = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const herr = []; h.on("pageerror", (e) => herr.push(e.message));
  let ready = false; await h.exposeFunction("__ready", () => { ready = true; });
  await h.addInitScript(() => { window.callEvent = (n) => { if (n === "br:ready") window.__ready(); }; });
  await h.goto("file://" + path.join(UI, "hud.html"));
  await h.waitForTimeout(100);
  ok("HUD ส่ง br:ready", ready);
  const hf = (n, d) => h.evaluate(([n, d]) => window.dispatchEvent(new CustomEvent(n, { detail: JSON.stringify(d) })), [n, d]);
  await hf("br:prompt", { on: true, key: "F", name: "หอดูดาว", rings: 4 });
  ok("ป้าย [F] ลงแข่ง", (await h.$eval("#prompt", (e) => !e.classList.contains("hide") && e.textContent)).includes("ลงแข่ง หอดูดาว"));
  await hf("br:lobby", { track: "หอดูดาว", sec: 10, names: ["P2", "<i>P3</i>"], first: true });
  ok("คิว นับถอยหลัง + รายชื่อ (escape)", /10/.test(await h.$eval("#lsec", (e) => e.textContent)) && (await h.$eval("#lw", (e) => e.textContent)).includes("<i>P3</i>"));
  await hf("br:result", { track: "หอดูดาว", finished: true, time: "1:12.6", record: true, rings: 12, total: 12, lines: [["ลอดห่วง 12 / 12", 60], ["โบนัสเข้าเส้นชัย", 50], ["ทำลายสถิติสนาม", 100]], payLabel: "210 เหรียญ", today: 1, perDay: 3,
    top: [{ n: 1, name: "<b>คุณ</b>", time: "1:12.6", me: true }, { n: 2, name: "Luna", time: "1:15.0" }] });
  const rt = await h.$eval("#result", (e) => e.textContent);
  ok("ผลการแข่ง: เวลา สถิติใหม่ รวม 210 รอบวันนี้ อันดับ", /1:12\.6/.test(rt) && /สถิติใหม่/.test(rt) && /\+210 เหรียญ/.test(rt) && /1 \/ 3 รอบ/.test(rt) && /<b>คุณ<\/b>/.test(rt));
  await h.screenshot({ path: "/tmp/broomrace-hud.png" });
  ok("HUD ไม่มี error", herr.length === 0);
  await b.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
