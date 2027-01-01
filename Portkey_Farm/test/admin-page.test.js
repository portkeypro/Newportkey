// เทสหน้า ADMIN › 🌱 ฟาร์ม (Playwright) v3.0.0: node Portkey_Farm/test/admin-page.test.js [ภาพ.png]
// จำลองเมนู ADMIN ของ sixski-admin (window.SX) แล้วโหลด sixski-bridge.js + admin-ext.js จริง · ข้อมูลหน้าเอาจากเซิร์ฟจำลอง (vm)
// ต้องมี playwright (npm i playwright) · ถ้าไม่มี chromium ของ playwright จะลองใช้ Chrome ของเครื่อง (CHROME=พาธ)
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(require.resolve("playwright", { paths: [process.env.PW_PATH || "/tmp/pw/node_modules"] }))); }
const fs = require("fs"), path = require("path");
const { world } = require("./world.js");
const ROOT = path.join(__dirname, "..");

const TYPE = { id: "t1", name: "มะเขือ", enabled: true, size: "m", seed: "seed_test", stages: [{ model: "", scale: 1, sec: 60 }, { model: "", scale: 1, sec: 0 }], yields: [{ itemId: "crop_test", min: 1, max: 2 }] };
const POINT = { id: "pt1", name: "กระถางทดสอบ", propId: "", model: "", x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland", slots: { s: [], m: [{ r: 0, f: 0, u: 30 }], l: [] } };
const TPL = { id: "tp1", name: "กระถางไม้", model: "/Game/Test/SM_Pot.SM_Pot", scale: 1, slots: { s: [], m: [{ r: 0, f: 0, u: 30 }], l: [] }, adj: {} };
function serverState() {
  const w = world({ farmData: { "types.json": { list: [TYPE] }, "points.json": { list: [POINT] }, "templates.json": { list: [TPL] }, "compost.json": { list: [{ id: "bin_t1", name: "ถังทดสอบ", x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland", model: "", scale: 1, job: null }] } } });
  const p = w.mkP(7, "Admin");
  return w.pages.find((x) => x.id === "farm").state(p);
}

const SHELL = `<!doctype html><html><head><meta charset="utf-8"></head><body style="background:#345">
<div id="app" class="app"><main><section id="content" class="content" style="height:760px;overflow:auto"></section></main></div>
<script>
  window.acts = [];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  window.SX = { esc, S: { page: "farm" }, toast: (m, ok) => (window.toasts = (window.toasts || []).concat([[m, ok]])), act: (id, t, d) => window.acts.push([id, t, d]),
    registerPage: (id, def) => { window.PAGE = def; } };
  // ปุ่ม Esc / Home ของเมนู ADMIN = ปิดเมนู (แบบ sixski-admin ui/app.js)
  window.addEventListener("keydown", (e) => { if (e.key === "Escape" || e.key === "Home") window.menuClosed = (window.menuClosed || 0) + 1; });
  for (const ev of ["click", "input", "change", "keydown"]) document.addEventListener(ev, (e) => { const x = window.PAGE; if (x && x[ev] && document.getElementById("content").contains(e.target)) { if (x[ev](e) === true) e.stopImmediatePropagation(); } }, true);
  // โหลดสไตล์ของหน้า (แบบ setExts ของ sixski-admin)
  const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "/Portkey_Farm/ui/sixski-bridge.css?v=3.0.1"; document.head.appendChild(l);
</script>
<script src="/Portkey_Farm/ui/sixski-bridge.js?v=9.9.9"></script></body></html>`;

(async () => {
  const state = serverState();
  let b;
  try { b = await chromium.launch(); } catch { b = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome" }); }
  const page = await b.newPage({ viewport: { width: 1280, height: 820 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.route("http://sx.test/**", (route) => {
    const u = new URL(route.request().url());
    if (u.pathname === "/") return route.fulfill({ body: SHELL, contentType: "text/html" });
    const f = path.join(ROOT, decodeURIComponent(u.pathname).replace(/^\/Portkey_Farm\//, ""));
    if (!u.pathname.startsWith("/Portkey_Farm/") || !fs.existsSync(f)) return route.fulfill({ status: 404, body: "" });
    const type = f.endsWith(".css") ? "text/css" : f.endsWith(".js") ? "application/javascript" : f.endsWith(".png") ? "image/png" : "application/octet-stream";
    return route.fulfill({ body: fs.readFileSync(f), contentType: type });
  });
  await page.goto("http://sx.test/");
  let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info || ""); } };
  // ส่งข้อมูลแบบ sixski-admin: data() ครั้งแรกคืน true = เมนูวาดหน้าใหม่ (เรียก render)
  const feed = (st) => page.evaluate((s) => { const c = document.getElementById("content"); if (window.PAGE.data(s) === true) c.innerHTML = window.PAGE.render(); }, st);
  await page.waitForFunction(() => !!window.PAGE && !!window.PKAdmin);
  await feed(state);
  await page.waitForFunction(() => document.querySelector(".pkf-tabs button"), null, { timeout: 8000 }).catch(() => {});
  await page.evaluate(() => { const c = document.getElementById("content"); c.innerHTML = window.PAGE.render(); });
  const subs = await page.$$eval(".pkf-tabs button", (bs) => bs.map((x) => x.textContent.trim()));
  ok("แท็บย่อยครบ 5 หน้า", subs.length === 5 && /แม่แบบ/.test(subs[0]) && subs.some((s) => /ตั้งค่าพืช/.test(s)) && subs.some((s) => /จุดปลูก/.test(s)) && subs.some((s) => /ตั้งค่าฟาร์ม/.test(s)) && subs.some((s) => /ต้นที่ปลูก/.test(s)), JSON.stringify(subs));
  for (let i = 0; i < subs.length; i++) {
    await page.click(`.pkf-tabs button:nth-child(${i + 1})`);
    await page.waitForTimeout(80);
    const html = await page.$eval("#pkf-page", (e) => e.innerHTML);
    ok(`เปิดหน้า ${subs[i]} ได้ ไม่มี error`, html.length > 200 && !/แสดงหน้านี้ไม่ได้/.test(html) && !errs.length, errs.join(" | ") || html.slice(0, 200));
    if (process.argv[2] && i === 0) await page.screenshot({ path: process.argv[2] });
  }
  // แม่แบบ › 📍 วางกระถางจากแม่แบบ = สั่งวาง แล้วขอให้เซิร์ฟปิดเมนูชั่วคราว (buildStop)
  await page.click(".pkf-tabs button:nth-child(1)");
  await page.evaluate(() => { window.acts = []; });
  const place = await page.$("[data-fp-tplplace='tp1']:not([disabled])");
  if (!place) { const sel = await page.$("[data-fp-tplsel='tp1'], [data-fp-tpl='tp1']"); if (sel) await sel.click(); }
  await page.click("[data-fp-tplplace='tp1']:not([disabled])");
  const a1 = await page.evaluate(() => window.acts);
  ok("วางจากแม่แบบ: ส่ง templatePlace ก่อน แล้ว __mini (stop = buildStop)", a1.length >= 2 && a1[0][0] === "farm" && a1[0][1] === "templatePlace" && a1.some((a) => a[1] === "__mini" && a[2].stop && a[2].stop.type === "farm.buildStop"), JSON.stringify(a1));
  const mini = a1.find((a) => a[1] === "__mini");
  ok("__mini มีหัวข้อ + คำแนะนำปุ่มให้แผงในเกม", mini && /วางกระถาง/.test(mini[2].title) && mini[2].lines.length > 0 && mini[2].seconds === 0, JSON.stringify(mini));
  ok("ตอนเก็บคำสั่ง buildStop ไม่ได้ส่ง buildStop จริงออกไป", !a1.some((a) => a[1] === "buildStop"), JSON.stringify(a1));
  // 👁 ดูแม่แบบตรงหน้า = เมนูหด (ไม่ปิด) · Esc = หยุด (previewStop) ไม่ปิดเมนู
  await page.evaluate(() => { window.acts = []; window.menuClosed = 0; });
  const pv = await page.$("[data-fp-tplpv='tp1']");
  if (pv) {
    await pv.click();
    ok("ดูตัวอย่าง: เมนูหดเป็นแผงขวา ไม่ขอปิดเมนู", !!(await page.$("#pkf-shrink")) && !(await page.evaluate(() => window.acts.some((a) => a[1] === "__mini"))), JSON.stringify(await page.evaluate(() => window.acts)));
    ok("ดูตัวอย่าง: เนื้อหาเมนูถูกซ่อน", await page.evaluate(() => getComputedStyle(document.getElementById("app")).visibility === "hidden"));
    await page.keyboard.press("Escape");
    const a2 = await page.evaluate(() => window.acts);
    const st2 = { stop: a2.some((a) => a[1] === "previewStop"), panel: !!(await page.$("#pkf-shrink")), closed: await page.evaluate(() => window.menuClosed) };
    ok("Esc = หยุดดู (previewStop) แผงหาย เมนูไม่ปิด", st2.stop && !st2.panel && !st2.closed, JSON.stringify(st2));
  } else ok("มีปุ่ม 👁 ดูแม่แบบ", false);
  // v3.13.1 แม่แบบ: กล่องแบบรดน้ำ · เลือกฝน → ขนาด/ขยับ · ลอง = previewCan แบบฝน + ย่อจอ · บันทึก = templateRain
  {
    const sel = await page.$("[data-fp-tplsel='tp1'], [data-fp-tpl='tp1']"); if (sel) { await sel.click(); await page.waitForTimeout(40); }
    ok("แม่แบบ: มีกล่องแบบรดน้ำของแม่แบบ", !!(await page.$("[data-fp-trst='style:rain']")));
    await page.click("[data-fp-trst='style:rain']"); await page.waitForTimeout(40);
    ok("แม่แบบ: เลือกฝน = ขนาด 3 ปุ่ม + ช่องขยับ", (await page.$$("[data-fp-trst^='size:']")).length === 3 && (await page.$$("[data-fp-trn]")).length >= 6);
    await page.click("[data-fp-trst='size:Large_Plant']"); await page.waitForTimeout(30);
    await page.fill("[data-fp-trn='u']", "-25"); await page.waitForTimeout(20);
    await page.evaluate(() => { window.acts = []; });
    await page.click("[data-fp-trtry='tp1']"); await page.waitForTimeout(40);
    const at = await page.evaluate(() => window.acts.find((x) => x[1] === "previewCan"));
    ok("แม่แบบ: ลองฝน = previewCan แบบฝน ค่าที่แก้ + ย่อจอ", !!at && at[2].can.style === "rain" && at[2].can.rain.size === "Large_Plant" && at[2].can.rain.u === -25 && (!!(await page.$("#pkf-shrink")) || (await page.evaluate(() => window.acts.some((a) => a[1] === "__mini")))), JSON.stringify(at));
    await page.keyboard.press("Escape"); await page.waitForTimeout(40);
    await page.evaluate(() => { window.acts = []; });
    await page.click("[data-fp-trsave='tp1']"); await page.waitForTimeout(40);
    const as = await page.evaluate(() => window.acts.find((x) => x[1] === "templateRain"));
    ok("แม่แบบ: บันทึก = templateRain", !!as && as[2].id === "tp1" && as[2].style === "rain" && as[2].rain.u === -25, JSON.stringify(as));
    await page.evaluate(() => { window.acts = []; });
    await page.click("[data-fp-tplrain='tp1']"); await page.waitForTimeout(40);
    const ab = await page.evaluate(() => window.acts.find((x) => x[1] === "buildStart"));
    ok("v3.14.0 แม่แบบ: 🌧️ ปรับฝนในเกม = buildStart kind rain + ย่อจอ", !!ab && ab[2].kind === "rain" && ab[2].tplId === "tp1" && (!!(await page.$("#pkf-shrink")) || (await page.evaluate(() => window.acts.some((a) => a[1] === "__mini")))), JSON.stringify(ab));
    await page.keyboard.press("Escape"); await page.waitForTimeout(40);
    await page.evaluate(() => { window.menuClosed = 0; });
  }
  // เหตุการณ์ค้างตอนเมนูปิด (วางเสร็จ → เปิดจุดปลูก) มากับข้อมูลรอบถัดไป
  await feed({ ...state, events: [["farm.open", { kind: "point", id: "pt1" }]] });
  await page.waitForTimeout(80);
  const on = await page.$eval(".pkf-tabs button.on", (e) => e.textContent);
  ok("เหตุการณ์ farm.open ที่ค้างไว้ → เปิดหน้าจุดปลูก", /จุดปลูก/.test(on), on);
  // ช่องเลือกแบบวาดเอง (ไม่ใช้ dropdown พื้นขาวของเกม)
  await page.click(".pkf-tabs button:nth-child(4)");
  await page.waitForTimeout(80);
  await page.click("[data-fp-settab='fert']"); await page.waitForTimeout(60);   // v3.18.0 ช่องเลือกไอเทมปุ๋ยย้ายมาแท็บปุ๋ย
  const sel = await page.$("#pkf-page select");
  if (sel) {
    await sel.dispatchEvent("mousedown");
    ok("กดช่องเลือก = รายการแบบวาดเองโผล่", !!(await page.$(".pkf-dd .pkf-ddo")));
    await page.keyboard.press("Escape");
    const st3 = { dd: !!(await page.$(".pkf-dd")), closed: await page.evaluate(() => window.menuClosed) };
    ok("Esc ปิดรายการ ไม่ปิดเมนู", !st3.dd && !st3.closed, JSON.stringify(st3));
  } else ok("หน้าตั้งค่าฟาร์มมีช่องเลือก", false);
  if (await page.$("#pkf-modal.show")) { await page.click("#pkf-no"); await page.waitForTimeout(60); }
  await page.click("[data-fp-settab='mana']"); await page.waitForTimeout(60);
  if (await page.$("#pkf-modal.show")) { await page.click("#pkf-no"); await page.waitForTimeout(60); }
  // v3.18.0 แท็บใหม่: มานา · ปุ๋ย · ดูแลพืช · ไม่มีแท็บบัว/ถังหมักแยกแล้ว
  {
    const tabs = await page.$$eval("[data-fp-settab]", (els) => els.map((e) => e.dataset.fpSettab));
    ok("v3.18.0 แท็บตั้งค่า = มานา ปุ๋ย ดูแลพืช เก็บเกี่ยว ป้าย ทั่วไป", JSON.stringify(tabs) === JSON.stringify(["mana", "fert", "care", "hv", "lbl", "gen"]), JSON.stringify(tabs));
    const manaTxt = await page.textContent("#pkf-page");
    ok("v3.18.0 แท็บมานาไม่มีตารางปุ๋ยแล้ว", /มานาที่ใช้ปลูก/.test(manaTxt) && !(await page.$("[data-fp-fadd]")));
  }
  // v3.24.0 แท็บเก็บเกี่ยว: ไม่มีกล่อง 🎁 แจ้งเตือนตอนเก็บแล้ว · ยังมี ✨ เอฟเฟกต์ตอนเก็บเสร็จ
  {
    await page.click("[data-fp-settab='hv']"); await page.waitForTimeout(60);
    if (await page.$("#pkf-modal.show")) { await page.click("#pkf-no"); await page.waitForTimeout(60); }
    const hvTxt = await page.textContent("#pkf-page");
    ok("v3.24.0 เก็บเกี่ยว: ไม่มีกล่องแจ้งเตือนตอนเก็บ/ตำแหน่งการ์ด · มีเอฟเฟกต์ตอนเก็บเสร็จ", !/แจ้งเตือนตอนเก็บ/.test(hvTxt) && !(await page.$("[data-fp-gotpos]")) && !(await page.$("[data-fp-gotsec]")) && /เอฟเฟกต์ตอนเก็บเสร็จ/.test(hvTxt) && !!(await page.$("select[data-fp-hv='fx']")));
    ok("v3.26.0 เก็บเกี่ยว: มีกล่อง ✂️ เก็บแบบร่าย Diffindo (ท่า · เสียง · เอฟเฟกต์)", /เก็บแบบร่าย Diffindo/.test(hvTxt) && !!(await page.$("[data-fp-hvd='snd']")) && !!(await page.$("[data-fp-hvd='clip']")));
    await page.click("[data-fp-hvdt='0']"); await page.waitForTimeout(40);
    ok("v3.26.0 ปิด Diffindo = ซ่อนช่องท่า/เสียง", !(await page.$("[data-fp-hvd='snd']")));
    await page.click("[data-fp-hvdt='1']"); await page.waitForTimeout(40);
    await page.click("[data-fp-settab='mana']"); await page.waitForTimeout(60);
    if (await page.$("#pkf-modal.show")) { await page.click("#pkf-no"); await page.waitForTimeout(60); }
  }
  // v3.8.0 ถังหมักปุ๋ย · v3.18.0 อยู่ในแท็บ 🧪 ปุ๋ย รวมกับปุ๋ยที่ใช้ปลูก + เอฟเฟกต์ปุ๋ย
  if (await page.$("[data-fp-settab='fert']")) {
    await page.click("[data-fp-settab='fert']"); await page.waitForTimeout(60);
    if (await page.$("#pkf-modal.show")) { await page.click("#pkf-no"); await page.waitForTimeout(60); }
    const ft = await page.textContent("#pkf-page");
    ok("v3.18.0 แท็บปุ๋ย: ปุ๋ยที่ใช้ปลูก + เอฟเฟกต์ปุ๋ย + ถังในแมพ + สูตร + ตำแหน่งป้ายบนถัง", /ปุ๋ยที่ใช้ตอนปลูก/.test(ft) && /เอฟเฟกต์ใส่ปุ๋ยของเกม/.test(ft) && /ถังในแมพ/.test(ft) && /สูตรทำปุ๋ย/.test(ft) && /ตำแหน่งป้ายบนถัง/.test(ft) && !!(await page.$("[data-fp-fadd]")));
    ok("v3.18.0 แท็บปุ๋ยไม่มีคาถา/โนม/รูน", !/Aguamenti/.test(ft) && !/โนมมากินพืช/.test(ft) && !/ลากเส้นรูน/.test(ft));
    await page.evaluate(() => { window.acts = []; });
    await page.click("[data-fp-tryfert]"); await page.waitForTimeout(40);
    const tf = await page.evaluate(() => window.acts.find((x) => x[1] === "previewCan"));
    ok("v3.18.0 ลองเอฟเฟกต์ปุ๋ย = previewCan ใช้แม่แบบกระถางที่ใกล้ที่สุด", !!tf && tf[2].nearTpl === true && tf[2].fert === true && tf[2].gfert.on === true, JSON.stringify(tf));
    await page.keyboard.press("Escape"); await page.waitForTimeout(40);
    await page.evaluate(() => { window.acts = []; });
    await page.click("[data-fp-binadd]"); await page.waitForTimeout(40);
    ok("v3.20.0 กดวางถัง = เมนูย่อ + ลากวางในเกม (buildStart kind bin add)", (await page.evaluate(() => window.acts)).some((x) => x[1] === "buildStart" && x[2].kind === "bin" && x[2].add === true));
    await page.keyboard.press("Escape"); await page.waitForTimeout(40);
    await page.evaluate(() => { window.acts = []; });
    await page.click("[data-fp-bingiz='bin_t1']"); await page.waitForTimeout(40);
    await page.keyboard.press("Escape"); await page.waitForTimeout(40);
    await page.click("[data-fp-binhere='bin_t1']"); await page.waitForTimeout(40);
    await page.keyboard.press("Escape"); await page.waitForTimeout(40);
    await page.click("[data-fp-binlevel='bin_t1']"); await page.waitForTimeout(40);
    await page.fill("[data-fp-binz='bin_t1']", "155"); await page.dispatchEvent("[data-fp-binz='bin_t1']", "change"); await page.waitForTimeout(40);
    const a20 = await page.evaluate(() => window.acts);
    ok("v3.20.0 🎯 ปรับตำแหน่ง · 📍 ย้ายมาหน้าตัว = ลากในเกม · 📏 แถวนี้สูงเท่ากัน · ช่องความสูง", a20.some((x) => x[1] === "buildStart" && x[2].kind === "bin" && x[2].id === "bin_t1" && !x[2].here) && a20.some((x) => x[1] === "buildStart" && x[2].here === true) && a20.some((x) => x[1] === "binLevel" && x[2].id === "bin_t1") && a20.some((x) => x[1] === "binSave" && x[2].z === 155), JSON.stringify(a20));
    await page.evaluate(() => { window.acts = []; });   // v3.17.0 📍 ถังแบบจุด · 👁️ ชี้จุด
    await page.click("[data-fp-binnone='bin_t1:1']"); await page.click("[data-fp-binping='bin_t1']"); await page.waitForTimeout(40);
    const a17 = await page.evaluate(() => window.acts);
    ok("v3.17.0 ถังนี้ 📍 จุดอย่างเดียว = binSave model none · 👁️ ชี้จุด = binPing", a17.some((x) => x[1] === "binSave" && x[2].id === "bin_t1" && x[2].model === "none") && a17.some((x) => x[1] === "binPing" && x[2].id === "bin_t1"), JSON.stringify(a17));
    await page.click("[data-fp-cpradd]"); await page.waitForTimeout(40);
    ok("เพิ่มสูตร = แถวใหม่ + ช่องของที่ต้องใส่ + ปุ่มบันทึกขึ้น", (await page.$$("[data-fp-cprdel]")).length === 1 && (await page.$$("[data-fp-cpi]")).length >= 2 && !(await page.$eval(".msave", (e) => e.classList.contains("clean"))));
    await page.click("[data-fp-cpiadd='0']"); await page.waitForTimeout(40);
    ok("เพิ่มของในสูตร", (await page.$$("[data-fp-cpidel]")).length === 2);
    await page.click("[data-fp-cpnone='1']"); await page.waitForTimeout(40);   // v3.17.0 📍 ถังแบบจุด
    ok("v3.17.0 เลือก 📍 จุดอย่างเดียว = ช่องพาธโมเดลกลางหายไป + มีคำอธิบาย", !(await page.$("[data-fp-cps='model']")) && /จุดอย่างเดียว/.test(await page.textContent("#pkf-page")));
    // v3.15.0 ✍️ ลากเส้นรูน · 🐾 โนม · 💧 ใครรดน้ำ · v3.18.0 อยู่ในแท็บ 🌙 ดูแลพืช (ร่างตั้งค่าเดียวกัน ไม่ถามบันทึก)
    await page.evaluate(() => { window.acts = []; }); await page.click("[data-fp-setsave]"); await page.waitForTimeout(60);
    { const sv0 = (await page.evaluate(() => window.acts)).find((x) => x[1] === "settingsSave");
      ok("v3.17.0 กดบันทึก = ส่งโมเดลกลาง none", !!sv0 && sv0[2].compost && sv0[2].compost.model === "none", JSON.stringify(sv0 && sv0[2].compost)); }
    await page.click("[data-fp-settab='care']"); await page.waitForTimeout(60);
    if (await page.$("#pkf-modal.show")) { await page.click("#pkf-no"); await page.waitForTimeout(60); }
    const txt15 = await page.textContent("#pkf-page");
    ok("v3.26.0 เห็นกล่องร่ายมนต์ก่อนปลูก + โนม + ใครรดน้ำได้", /ร่ายมนต์ก่อนปลูก/.test(txt15) && /เพอร์เฟกต์ทุกจุด โตเร็วขึ้น/.test(txt15) && /โนมมากินพืชกลางคืน/.test(txt15) && /ใครรดน้ำได้/.test(txt15));
    if (process.env.SHOT) { const el = await page.$("[data-fp-aqw]"); await el.scrollIntoViewIfNeeded(); await page.screenshot({ path: process.env.SHOT + "/admin-night.png" }); }
    await page.click("[data-fp-aqw='all']"); await page.click("[data-fp-rut='on:0']"); await page.click("[data-fp-rupat='zig']");
    await page.fill("[data-fp-ru='bonus']", "8"); await page.dispatchEvent("[data-fp-ru='bonus']", "change");
    await page.fill("[data-fp-ru='sec']", "6.5"); await page.dispatchEvent("[data-fp-ru='sec']", "change");
    await page.selectOption("[data-fp-rus='draw']", ""); await page.waitForTimeout(40); await page.click("[data-fp-gnt='who:all']");
    await page.fill("[data-fp-gn='chance']", "40"); await page.dispatchEvent("[data-fp-gn='chance']", "input"); await page.dispatchEvent("[data-fp-gn='chance']", "change"); await page.waitForTimeout(40);
    await page.evaluate(() => { window.acts = []; }); await page.click("[data-fp-setsave]"); await page.waitForTimeout(60);
    const allActs = await page.evaluate(() => window.acts); const sv = allActs.find((x) => x[1] === "settingsSave");
    const d15 = sv && sv[2];
    ok("v3.26.0 กดบันทึก = ส่งค่ามินิเกม (โบนัส · เวลา · เสียง)/โนม/ใครรดน้ำไปด้วย", !!d15 && d15.aqua.who === "all" && d15.rune.on === false && !d15.rune.pats.includes("zig") && d15.rune.bonus === 8 && d15.rune.sec === 6.5 && d15.rune.draw === "" && d15.gnome.who === "all" && d15.gnome.chance === 40, JSON.stringify(d15 && { a: d15.aqua, r: d15.rune, g: d15.gnome }));
  } else ok("มีแท็บปุ๋ย", false);
  // คำสั่งไปหน้ากระเป๋า (สแกนรูป) ส่งเข้าหน้า bag
  await page.evaluate(() => { window.acts = []; window.PKAdmin.act("bag.imagesRescan", {}); window.PKAdmin.act("farm.settingsSave", { a: 1 }); });
  const a3 = await page.evaluate(() => window.acts);
  ok("คำสั่ง bag.xxx ไปหน้า bag · farm.xxx ไปหน้า farm (ตัดคำนำหน้า)", a3[0][0] === "bag" && a3[0][1] === "imagesRescan" && a3[1][0] === "farm" && a3[1][1] === "settingsSave", JSON.stringify(a3));
  // เมนูถูกปิด-เปิดใหม่ (วางในเกมเสร็จ) = กลับมาแท็บย่อยเดิม
  await page.click(".pkf-tabs button:nth-child(3)");
  await page.reload();
  await page.waitForFunction(() => !!window.PAGE && !!window.PKAdmin);
  await feed(state);
  await page.waitForFunction(() => document.querySelector(".pkf-tabs button.on"), null, { timeout: 8000 }).catch(() => {});
  await page.evaluate(() => { document.getElementById("content").innerHTML = window.PAGE.render(); });
  const on2 = await page.$eval(".pkf-tabs button.on", (e) => e.textContent).catch(() => "");
  ok("เปิดเมนูใหม่ = อยู่แท็บย่อยเดิม (จุดปลูก)", /จุดปลูก/.test(on2), on2);
  // v3.2.1 คลิกการ์ด/แถว (ไม่ใช่ปุ่ม) ต้องติด แม้เมนู Home รับคลิกก่อน (ตัวจับคลิกแบบ capture ใน SHELL)
  ok("หน้าแอดมินโหลดด้วยเลขเวอร์ชันจริง (ไม่ใช่ 3.0.1 ตายตัว)", await page.evaluate(() => [...document.scripts].some((x) => /admin-ext\.js\?v=9\.9\.9$/.test(x.src)) && [...document.querySelectorAll("link")].some((x) => /admin-ext\.css\?v=9\.9\.9$/.test(x.href))));
  const tabIdx = async (re) => (await page.$$eval(".pkf-tabs button", (bs) => bs.map((x) => x.textContent))).findIndex((t) => re.test(t)) + 1;
  await page.click(`.pkf-tabs button:nth-child(${await tabIdx(/ตั้งค่าพืช/)})`);
  await page.waitForTimeout(80);
  if (await page.$("[data-fp-tview='cards']")) await page.click("[data-fp-tview='cards']");
  await page.waitForTimeout(80);
  const tile = await page.$("[data-fp-tick]");
  if (tile) {
    const id = await tile.getAttribute("data-fp-tick");
    await page.click(`[data-fp-tick="${id}"] .fp-ck`);
    await page.waitForTimeout(80);
    const st4 = await page.evaluate((i) => ({ sel: !!document.querySelector(`[data-fp-tick="${i}"].sel`), btn: (document.querySelector("[data-fp-allowsel]") || {}).textContent || "" }), id);
    ok("ติ๊กการ์ดพืชที่ยังไม่เปิด = ติ๊กติด + ปุ่มอนุญาตนับ 1", st4.sel && /\(1\)/.test(st4.btn), JSON.stringify(st4));
    await page.click(`[data-fp-tick="${id}"] b`);
    await page.waitForTimeout(80);
    ok("คลิกซ้ำ = เอาติ๊กออก", !(await page.$(`[data-fp-tick="${id}"].sel`)));
  } else ok("มีการ์ดพืชที่ยังไม่เปิด", false);
  await page.click(`.pkf-tabs button:nth-child(${await tabIdx(/จุดปลูก/)})`);
  await page.waitForTimeout(80);
  const row = await page.$("[data-fp-pt]:not(button)");
  if (row) { await row.click(); await page.waitForTimeout(80); ok("คลิกแถวจุดปลูก = เปิดจุดนั้น ไม่มี error", !errs.length && (await page.$eval("#pkf-page", (e) => e.innerHTML)).includes("กระถางทดสอบ"), errs.join(" | ")); }
  const all = await page.$("[data-fp-ptickall]");
  if (all) {
    await all.click(); await page.waitForTimeout(80);
    ok("ช่องติ๊กทั้งหมดบนหัวรายการจุดปลูก กดแล้วติ๊กทุกแถว", await page.evaluate(() => { const r = [...document.querySelectorAll("[data-fp-ptick]")]; return r.length > 0 && r.every((x) => /✓/.test(x.textContent)); }));
  } else console.log("skip  ไม่มีช่องติ๊กทั้งหมดของจุดปลูกในข้อมูลเทส");
  // v3.3.0 🔁 วางหลายจุด: ส่ง templateMulti แล้วขอปิดเมนู (__mini stop = buildStop)
  await page.click(".pkf-tabs button:nth-child(1)");
  await page.waitForTimeout(80);
  await page.evaluate(() => { window.acts = []; });
  if (!(await page.$("[data-fp-tplmulti='tp1']"))) { const sel = await page.$("[data-fp-tplsel='tp1'], [data-fp-tpl='tp1']"); if (sel) await sel.click(); }
  await page.click("[data-fp-tplmulti='tp1']");
  const am = await page.evaluate(() => window.acts);
  ok("ปุ่ม 🔁 วางหลายจุด: templateMulti + __mini ปิดเมนู", am[0] && am[0][1] === "templateMulti" && am[0][2].tplId === "tp1" && am.some((a) => a[1] === "__mini" && a[2].stop && /buildStop$/.test(a[2].stop.type) && /วางหลายจุด/.test(a[2].title)), JSON.stringify(am));
  // v3.4.2 หน้าต่างเลือกรูป: ข้อมูลอัปเดต (วาดหน้าใหม่) แล้วไม่เด้งกลับขึ้นบน + คำค้นหาไม่หาย
  {
    const many = JSON.parse(JSON.stringify(state));
    many.ext.images = Array.from({ length: 160 }, (_, i) => ({ path: `img/items/x${i}.png`, file: `x${i}.png`, name: `รูป ${i}`, cat: "items" }));
    await feed(many);
    const tab = subs.findIndex((x) => /ตั้งค่าพืช/.test(x));
    await page.click(`.pkf-tabs button:nth-child(${tab + 1})`);
    await page.waitForTimeout(80);
    if (await page.$("[data-fp-tview='table']")) { await page.click("[data-fp-tview='table']"); await page.waitForTimeout(80); }
    const opener = await page.$("[data-fp-timg], [data-fp-imgpick]");
    if (opener) {
      await opener.click(); await page.waitForTimeout(80);
      const box = await page.evaluate(() => { const g = document.querySelector(".fp-imggrid"); let el = g; while (el && el.scrollHeight <= el.clientHeight + 2) el = el.parentElement; if (!el) return null; el.scrollTop = 600; return el.scrollTop; });
      await page.fill("#fp-imgq", "รูป 1");
      await page.evaluate(() => document.activeElement && document.activeElement.blur());
      await page.evaluate(() => { document.getElementById("fp-imgq").value = ""; });   // จำลองว่าเลื่อนอยู่แล้วข้อมูลมาใหม่ (ไม่ได้พิมพ์)
      await page.evaluate(() => { const g = document.querySelector(".fp-imggrid"); let el = g; while (el && el.scrollHeight <= el.clientHeight + 2) el = el.parentElement; el.scrollTop = 600; });
      await page.evaluate(() => window.PKAdmin.render());
      const after = await page.evaluate(() => { const g = document.querySelector(".fp-imggrid"); let el = g; while (el && el.scrollHeight <= el.clientHeight + 2) el = el.parentElement; return el ? el.scrollTop : -1; });
      ok("หน้าต่างเลือกรูป: วาดใหม่แล้วตำแหน่งเลื่อนเดิม ไม่เด้งขึ้นบน", box > 0 && after === box, `before=${box} after=${after}`);
      await page.fill("#fp-imgq", "รูป 15");
      await page.evaluate(() => { document.activeElement.blur(); window.PKAdmin.render(); });
      const q = await page.evaluate(() => [document.getElementById("fp-imgq").value, [...document.querySelectorAll(".fp-imggrid [data-q]")].filter((x) => x.style.display !== "none").length]);
      ok("หน้าต่างเลือกรูป: วาดใหม่แล้วคำค้นหายังอยู่และยังกรองอยู่", q[0] === "รูป 15" && q[1] === 11, JSON.stringify(q));
    } else console.log("skip  ไม่มีปุ่มเลือกรูปในข้อมูลเทส");
  }
  ok("ไม่มี error ในหน้า", !errs.length, errs.join(" | "));
  await b.close();
  console.log(`${pass}/${pass + fail} passed`);
  if (fail) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
