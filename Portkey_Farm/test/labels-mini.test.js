// เทสแผงคำแนะนำตอนวางในเกม + ป้าย F (ui/labels.html) v3.2.0: node Portkey_Farm/test/labels-mini.test.js
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(require.resolve("playwright", { paths: [process.env.PW_PATH || "/tmp/pw/node_modules"] }))); }
const fs = require("fs"), path = require("path");
const UI = path.join(__dirname, "..", "ui");
(async () => {
  let b;
  try { b = await chromium.launch(); } catch { b = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome" }); }
  const page = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.route("http://ui.test/**", (route) => {
    const u = new URL(route.request().url()).pathname.slice(1), f = u.startsWith("sixski-hud/") ? path.join(UI, "..", "..", u) : path.join(UI, u);
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith(".css") ? "text/css" : f.endsWith(".js") ? "application/javascript" : f.endsWith(".webp") ? "image/webp" : f.endsWith(".ttf") ? "font/ttf" : "text/html" });
  });
  await page.goto("http://ui.test/labels.html");
  let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info || ""); } };
  const fire = (d) => page.evaluate((x) => window.dispatchEvent(new CustomEvent("labels:mini", { detail: JSON.stringify(x) })), d);
  await fire({ on: true, title: "🚚 ลากย้ายกระถาง", label: "<b>กระถาง</b>", info: "เริ่ม", lines: [["Enter", "เสร็จ"], ["Backspace", "ยกเลิก"]], seconds: 0, key: "home" });
  const txt = await page.$eval("#mini", (e) => e.innerText);
  ok("แผงขึ้น มีหัวข้อ ปุ่ม และ Home = เสร็จ", /ลากย้ายกระถาง/.test(txt) && /Enter/.test(txt) && /Home เสร็จ/.test(txt), txt);
  ok("ชื่อแสดงเป็นข้อความ (ไม่แปลงเป็น HTML)", (await page.$eval("#mini", (e) => e.querySelector("b"))) === null && /<b>กระถาง<\/b>/.test(txt));
  ok("แผงอยู่บนจอ", await page.$eval("#mini", (e) => getComputedStyle(e).display === "flex"));
  await fire({ on: true, info: "วางแล้ว 2 ช่อง" });
  ok("อัปเดตบรรทัดสถานะได้", /วางแล้ว 2 ช่อง/.test(await page.$eval("#mini", (e) => e.innerText)));
  await fire({ on: false });
  ok("ปิดแผง", await page.$eval("#mini", (e) => getComputedStyle(e).display === "none"));
  await fire({ on: true, info: "หลังปิด" });
  ok("ส่งแค่สถานะตอนแผงปิด = ไม่โผล่", await page.$eval("#mini", (e) => getComputedStyle(e).display === "none"));
  await fire({ on: true, title: "▶ ลอง", seconds: 5, key: "home" });
  ok("แบบมีเวลา: บอกเวลาที่เหลือ + Home หยุด", /อีก \d วินาที/.test(await page.$eval("#mini", (e) => e.innerText)) && /Home หยุด/.test(await page.$eval("#mini", (e) => e.innerText)));
  // v3.2.0 หน้าต่างวางกระถางเปิด = ซ่อนแผงนี้ ปิดแล้วกลับมา
  await fire({ on: true, title: "วาง", lines: [["G", "วาง"]] });
  const hide = (h) => page.evaluate((x) => window.dispatchEvent(new CustomEvent("labels:miniHide", { detail: JSON.stringify({ hide: x }) })), h);
  await hide(true);
  ok("หน้าต่างวางกระถางเปิด = ซ่อนแผง", await page.$eval("#mini", (e) => getComputedStyle(e).display === "none"));
  await hide(false);
  ok("หน้าต่างปิด = แผงกลับมา", await page.$eval("#mini", (e) => getComputedStyle(e).display === "flex"));
  await fire({ on: false });
  // v3.2.0 ป้าย F แบบจุดลงทะเบียนเรียน (กระดาษ + Pridi + ปุ่มเขียว)
  const ev = (n, d) => page.evaluate(([a, b]) => window.dispatchEvent(new CustomEvent(a, { detail: JSON.stringify(b) })), [n, d]);
  await ev("labels:defs", { offset: 0, styles: {}, plants: [], imageBase: "/Portkey_Bag/ui/", hv: { style: "ring", color: "gold", bg: "game", text: "เก็บ {ชื่อ}" } });
  await ev("labels:frame", { items: [], prompts: [{ kind: "plant", key: "F", text: "ปลูกพืช", x: 0.4, y: 0.5, s: 1 }, { kind: "harvest", key: "F", name: "แมนเดรก", prog: 0.5, x: 0.6, y: 0.5, s: 1 }] });
  await page.waitForTimeout(300);
  const st = await page.$$eval(".fprompt", (els) => els.map((e) => { const k = e.querySelector(".key"), l = e.querySelector(".lbl"), fg = e.querySelector(".kr .fg");
    return { bg: getComputedStyle(e).backgroundImage, key: getComputedStyle(k).backgroundColor, font: getComputedStyle(l).fontFamily, col: getComputedStyle(l).color, txt: l.textContent, ring: fg ? getComputedStyle(fg).stroke : "" }; }));
  ok("ป้ายปลูก: พื้นกระดาษ + ปุ่ม F เขียว + ฟอนต์กลาง สีน้ำตาล", st[0] && /parchment\.webp/.test(st[0].bg) && st[0].key === "rgb(31, 122, 58)" && /^Portkey/.test(st[0].font) && st[0].col === "rgb(58, 36, 18)", JSON.stringify(st[0]));
  ok("ป้ายเก็บ: กระดาษ + ปุ่มเขียว + วงกดค้างสีเขียว + ชื่อพืช", st[1] && /parchment\.webp/.test(st[1].bg) && st[1].key === "rgb(31, 122, 58)" && st[1].ring === "rgb(47, 168, 86)" && /แมนเดรก/.test(st[1].txt), JSON.stringify(st[1]));
  ok("ฟอนต์กลางโหลดได้", await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].some((f) => f.family === "Portkey" && f.status === "loaded"); }));
  await page.screenshot({ path: process.env.SHOT || "/tmp/farm-prompt.png", clip: { x: 340, y: 240, width: 600, height: 160 } });
  // v3.22.0 กดทีเดียว: ป้ายเก็บไม่มีวงกดค้าง
  await ev("labels:defs", { offset: 0, styles: {}, plants: [], imageBase: "/Portkey_Bag/ui/", hv: { mode: "tap", style: "ring", color: "gold", bg: "game", text: "เก็บ {ชื่อ}" } });
  await ev("labels:frame", { items: [], prompts: [{ kind: "harvest", key: "F", name: "แมนเดรก", prog: 0, x: 0.6, y: 0.5, s: 1 }] });
  await page.waitForTimeout(800);
  const tp = await page.$$eval(".fprompt", (els) => els.filter((e) => e.style.display !== "none").map((e) => ({ ring: !!e.querySelector(".kr"), bar: !!e.querySelector(".hold"), txt: (e.querySelector(".lbl") || {}).textContent || "" })));
  ok("v3.22.0 กดทีเดียว: ป้ายเก็บไม่มีวงกลม/แถบ · มีชื่อพืช", tp.length === 1 && !tp[0].ring && !tp[0].bar && /แมนเดรก/.test(tp[0].txt), JSON.stringify(tp));
  // v3.10.0 ป้ายแบบถังหมัก: กำลังโต (แถบไหล + เวลา + ชื่อ) / พร้อมเก็บ (กรอบจริง + ไฟ + พร้อมเก็บ) / ถังพร้อมเก็บ (ชื่ออย่างเดียว)
  const T = Date.now();
  await ev("labels:defs", { offset: 0, styles: { mandrake: { frame: "magic", image: "", yieldImage: "" }, bin: { frame: "magic", image: "", yieldImage: "" } }, imageBase: "/Portkey_Bag/ui/", hv: {},
    plants: [{ id: "a", type: "mandrake", name: "แมนเดรก", done: 0, cur: 60000, from: T - 30000, total: 60000 }, { id: "b", type: "mandrake", name: "แมนเดรก", ripe: true }, { id: "c", type: "bin", name: "ปุ๋ยทอง", ripe: true, bin: true }] });
  await ev("labels:frame", { list: [{ id: "a", x: 0.2, y: 0.5, s: 1, a: 1 }, { id: "b", x: 0.5, y: 0.5, s: 1, a: 1 }, { id: "c", x: 0.8, y: 0.5, s: 1, a: 1, c: 1 }], prompts: [] });
  await page.waitForTimeout(500);
  const mg = await page.$$eval(".pl.magic", (els) => els.map((e) => ({ ripe: e.classList.contains("ripe"), fr: !!e.querySelector("img.mgr"), flame: e.querySelectorAll("path").length, t: (e.querySelector(".mgt") || {}).textContent || "", tv: e.querySelector(".mgt") ? getComputedStyle(e.querySelector(".mgt")).display : "", nm: (e.querySelector(".nm") || {}).textContent || "" })));
  ok("ป้ายถังหมัก: ขึ้นครบ 3 ป้าย", mg.length === 3, JSON.stringify(mg));
  ok("กำลังโต: เวลา + ชื่อพืช ไม่มีกรอบพร้อมเก็บ", mg[0] && !mg[0].ripe && !mg[0].fr && /\d+s/.test(mg[0].t) && mg[0].nm === "แมนเดรก", JSON.stringify(mg[0]));
  ok("พืชพร้อมเก็บ: กรอบจริง + ไฟ + พร้อมเก็บ + ชื่อ", mg[1] && mg[1].ripe && mg[1].fr && mg[1].flame > 3 && mg[1].t === "พร้อมเก็บ" && mg[1].nm === "แมนเดรก", JSON.stringify(mg[1]));
  ok("ถังพร้อมเก็บ: ชื่ออย่างเดียว (ไม่มีคำพร้อมเก็บ)", mg[2] && mg[2].ripe && mg[2].tv === "none" && mg[2].nm === "ปุ๋ยทอง", JSON.stringify(mg[2]));
  ok("รูปกรอบพร้อมเก็บโหลดได้", await page.$eval(".pl.magic.ripe img.mgr", (e) => e.complete && e.naturalWidth > 0));
  await page.screenshot({ path: "/tmp/farm-magic.png", clip: { x: 150, y: 220, width: 980, height: 280 } });
  // v3.11.0 ถึงรอบรดน้ำ = 💧 รดน้ำ + เวลาที่เหลือก่อนต้นตาย (ทั้งแบบถังหมักและแบบในเกม)
  await ev("labels:defs", { offset: 0, styles: { mandrake: { frame: "magic", image: "", yieldImage: "" }, g: { frame: "game", image: "", yieldImage: "" } }, imageBase: "/Portkey_Bag/ui/", hv: {},
    plants: [{ id: "w1", type: "mandrake", name: "มัลโลว์", done: 0, cur: 600000, from: T, total: 600000, wDue: T - 1000, wEnd: T + 125000 }, { id: "w2", type: "g", name: "มัลโลว์", ripe: true, wDue: T - 1000, wEnd: T + 65000 }] });
  await ev("labels:frame", { list: [{ id: "w1", x: 0.3, y: 0.5, s: 1, a: 1 }, { id: "w2", x: 0.7, y: 0.5, s: 1, a: 1 }], prompts: [{ kind: "water", key: "F", text: "💧 รดน้ำ", x: 0.3, y: 0.7, s: 1 }] });
  await page.waitForTimeout(300);
  const th = await page.evaluate(() => ({ m: document.querySelector(".pl.magic .mgt").textContent, mc: document.querySelector(".pl.magic .mgt").classList.contains("thirst"), g: document.querySelector(".pl.game").textContent, gc: document.querySelector(".pl.game").classList.contains("thirst"), pr: [...document.querySelectorAll(".fprompt")].find((e) => e.style.display !== "none" && /รดน้ำ/.test(e.textContent)) ? 1 : 0 }));
  ok("ถึงรอบรดน้ำ: ป้ายบอก 💧 รดน้ำ + เวลาเหลือ (ตัวฟ้า)", /💧 รดน้ำ 2m/.test(th.m) && th.mc && /💧 รดน้ำ/.test(th.g) && th.gc, JSON.stringify(th));
  ok("ปุ่ม F รดน้ำขึ้น", th.pr === 1, JSON.stringify(th));
  await ev("labels:frame", { list: [], prompts: [] });
  // v3.3.0 แผงวางหลายจุด (ui/gizmo.html): รายชื่อแม่แบบ อันที่เลือกเป็นแถบทอง + จำนวนที่วาง + สถานะข้ามลากปรับ
  const gp = await b.newPage({ viewport: { width: 1280, height: 720 } });
  gp.on("pageerror", (e) => errs.push("gizmo: " + e.message));
  await gp.route("http://ui.test/**", (route) => { const f = path.join(UI, new URL(route.request().url()).pathname.slice(1)); return fs.existsSync(f) ? route.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith(".css") ? "text/css" : "text/html" }) : route.fulfill({ status: 404, body: "" }); });
  await gp.goto("http://ui.test/gizmo.html");
  const gst = (d) => gp.evaluate((x) => window.dispatchEvent(new CustomEvent("g:state", { detail: JSON.stringify(x) })), d);
  await gst({ setup: false, mode: "place", walk: true, title: "🔁 วางหลายจุด · แปลงเล็ก", pose: {}, multi: { list: [{ id: "a", name: "แปลงเล็ก", prop: false }, { id: "b", name: "<i>โต๊ะ</i>", prop: true }], idx: 1, n: 3, skip: false } });
  const mb = await gp.$eval("#multiBox", (e) => ({ vis: getComputedStyle(e).display !== "none", txt: e.innerText, on: (e.querySelector(".mi.on") || {}).textContent || "", tags: e.querySelectorAll("i").length }));
  ok("แผงวางหลายจุด: เห็นรายชื่อแม่แบบ · ตัวที่เลือกเป็นแถบทอง · นับ 3 จุด · ชื่อไม่แปลงเป็น HTML", mb.vis && /วางแล้ว 3 จุด/.test(mb.txt) && /<i>โต๊ะ<\/i>/.test(mb.on) && !mb.tags && /ปิด/.test(mb.txt), JSON.stringify(mb));
  await gst({ multi: { list: [{ id: "a", name: "แปลงเล็ก" }], idx: 0, n: 3, skip: true } });
  ok("กด X แล้วขึ้นว่า ข้ามขั้นลากปรับ: เปิด", /เปิด \(G = บันทึกเลย\)/.test(await gp.$eval("#multiBox", (e) => e.innerText)));
  await gst({ mode: "place", multi: null });
  ok("วางทีละจุดแบบเดิม = ไม่มีแผงรายชื่อ", await gp.$eval("#multiBox", (e) => getComputedStyle(e).display === "none"));
  // v3.14.0 แผงตั้งฝนของเกม: เห็นแผงฝน (ไม่ใช่แผงกระถาง) · ขนาดที่เลือกเป็นแถบทอง · ค่าตำแหน่ง · ◀ ▶ = เปลี่ยนขนาด · ปุ่ม + = ตั้งค่า
  await gp.evaluate(() => { window.sent = []; window.callEvent = (n, p) => window.sent.push([n, JSON.parse(p || "null")]); });
  await gst({ setup: false, mode: "rain", noRot: true, title: "🌧️ ตั้งฝนของเกม", pose: { f: 10, r: -20, u: -30 }, rain: { size: "Medium_Plant", f: 10, r: -20, u: -30, sec: 4, plant: "Mandrake", clip: "", clipSec: 3 }, saveTo: "ค่ารวม (ตั้งค่าฟาร์ม)", anims: [{ path: "/Game/A.A", name: "ท่า A" }] });
  const rp = await gp.evaluate(() => ({ rain: getComputedStyle(document.querySelector('[data-show="rain"]')).display !== "none", pot: getComputedStyle(document.querySelector('[data-show="pot"]')).display !== "none",
    on: (document.querySelector("#rSizes .on") || {}).textContent || "", vals: document.getElementById("rVals").textContent, save: document.getElementById("rSave").textContent, clips: document.querySelectorAll("#rClip option").length }));
  ok("แผงตั้งฝน: เห็นแผงฝน ซ่อนแผงกระถาง · ขนาดกลางเป็นแถบทอง · บอกตำแหน่ง + ที่บันทึก · มีรายการท่า", rp.rain && !rp.pot && rp.on === "กลาง" && /ซ้าย-ขวา -20/.test(rp.vals) && /ค่ารวม/.test(rp.save) && rp.clips === 2, JSON.stringify(rp));
  await gp.keyboard.press("ArrowRight");
  await gp.click('[data-rstep="sec:0.5"]');
  const sent = await gp.evaluate(() => window.sent.filter((x) => x[0] === "g:op").map((x) => x[1]));
  ok("แผงตั้งฝน: ▶ = rstep +1 · ปุ่ม + ฝนขึ้นนาน = rset sec 4.5", sent.some((x) => x.op === "rstep" && x.v === 1) && sent.some((x) => x.op === "rset" && x.v.k === "sec" && x.v.val === 4.5), JSON.stringify(sent));
  // v3.20.0 แผงลากถังหมัก: ปุ่ม ▲▼ − + 📏 · บอกความสูง/ถังใกล้สุด · ล้อเมาส์ = ย่อขยาย
  await gp.evaluate(() => { window.sent = []; });
  await gst({ setup: false, mode: "pot", bin: true, scaleOk: true, rain: null, title: "🎯 ปรับถัง · ถัง 1", pose: { f: 0, r: 0, u: 0, rot: 0, scale: 1 }, z: 120, scale: 1, near: "ถัง 2" });
  const bp = await gp.evaluate(() => ({ vis: getComputedStyle(document.querySelector('[data-show="bin"]')).display !== "none", info: document.getElementById("binInfo").textContent, help: document.getElementById("potHelp").textContent, dis: document.getElementById("binMatch").disabled }));
  ok("v3.20.0 แผงลากถัง: เห็นปุ่มถัง · บอกความสูงและถังใกล้สุด", bp.vis && /ความสูง 120/.test(bp.info) && /ถัง 2/.test(bp.info) && /ขยับถัง/.test(bp.help) && !bp.dis, JSON.stringify(bp));
  await gp.click('[data-op="binStep"][data-v="1"]'); await gp.click('[data-op="binMatch"]'); await gp.mouse.move(600, 300); await gp.mouse.wheel(0, -100);
  const bs = await gp.evaluate(() => window.sent.map((x) => [x[0], x[1]]));
  ok("v3.20.0 แผงลากถัง: ▲ = binStep +1 · 📏 = binMatch · ล้อเมาส์ = ย่อขยาย", bs.some((x) => x[1] && x[1].op === "binStep" && x[1].v === "1") && bs.some((x) => x[1] && x[1].op === "binMatch") && bs.some((x) => x[0] === "g:scale"), JSON.stringify(bs));
  await gst({ setup: false, mode: "pot", bin: false, scaleOk: false, title: "🪴 ย้ายกระถาง" });
  ok("v3.20.0 ย้ายกระถางปกติ = ไม่มีปุ่มถัง", await gp.evaluate(() => getComputedStyle(document.querySelector('[data-show="bin"]')).display === "none"));
  await gp.close();
  ok("ไม่มี error", !errs.length, errs.join(" | "));
  await b.close();
  console.log(`${pass}/${pass + fail} passed`);
  if (fail) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
