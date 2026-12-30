// เทสหน้าจอ (Playwright): node test/ui.test.js [โฟลเดอร์เก็บภาพ]
// สมุด (ui/book.html) + หน้า ADMIN 3 หน้า (ui/admin.js ในเมนูจำลองของ sixski-admin) · ข้อมูลเอาจากเซิร์ฟจำลอง (test/server.test.js)
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), os = require("os"), { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
const SHOT = process.argv[2] || "";

const dump = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pkbook-ui-")), "state.json");
execFileSync(process.execPath, [path.join(__dirname, "server.test.js")], { env: { ...process.env, PKBOOK_DUMP: dump }, stdio: "ignore" });
const X = JSON.parse(fs.readFileSync(dump, "utf8"));

const HQ = X.book.tabs.find((x) => x.t === "hq").n;   // server.test.js เปลี่ยนชื่อแท็บไว้
const SHELL = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/Portkey_Book/ui/admin.css"></head><body style="background:#18181b;color:#eee;font-family:sans-serif">
<div id="content"></div>
<script>
  window.acts = []; window.gets = []; window.toasts = [];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  window.PAGES = {}; window.CUR = "";
  window.SX = { esc, toast: (m, ok) => window.toasts.push([m, ok]), act: (id, t, d) => window.acts.push([id, t, d]), get: (id) => window.gets.push(id),
    askText: (t, m, fn) => fn && fn(""), sw: (on, attrs) => '<span class="sw' + (on ? ' on' : '') + '" ' + (attrs || '') + '></span>',
    renderAll: () => { const P = window.PAGES[window.CUR]; if (P) document.getElementById("content").innerHTML = P.render(); },
    registerPage: (id, def) => { window.PAGES[id] = def; } };
  for (const ev of ["click", "input", "change", "keydown"]) document.getElementById("content").addEventListener(ev, (e) => { const P = window.PAGES[window.CUR]; P && P[ev] && P[ev](e); });
  window.show = (id, d) => { window.CUR = id; window.PAGES[id].data(d); window.SX.renderAll(); };
</script>
<script src="/Portkey_Book/ui/admin.js"></script></body></html>`;

(async () => {
  const b = await chromium.launch({ args: ["--allow-file-access-from-files"] });
  let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info || ""); } };
  const errs = [];
  const shot = async (page, name) => { if (SHOT) await page.screenshot({ path: path.join(SHOT, name) }); };

  // ================= สมุด =================
  async function openBook(d) {
    const page = await b.newPage({ viewport: { width: 1600, height: 900 } });
    page.on("pageerror", (e) => errs.push(`book: ${e.message}`));
    page.on("requestfailed", (r) => errs.push(`book: failed ${r.url()}`));
    await page.addInitScript(() => { window.__sent = []; window.callEvent = (n, p) => window.__sent.push([n, p == null ? null : JSON.parse(p)]); });
    await page.goto("file://" + path.join(ROOT, "ui", "book.html"));
    await page.evaluate((d) => window.dispatchEvent(new CustomEvent("book:open", { detail: JSON.stringify(d) })), d);
    await page.waitForTimeout(2200);
    return page;
  }
  const sent = (page, op) => page.evaluate((op) => window.__sent.filter((x) => x[0] === "book:act" && (!op || x[1].op === op)).map((x) => x[1]), op);
  const txt = (page) => page.evaluate(() => document.getElementById("pl").innerText + "\n" + document.getElementById("pr").innerText);
  const goTab = async (page, n) => { await page.click(`.bm:has-text("${n}")`); await page.waitForTimeout(1400); };

  /** พลิกอ่านภารกิจทุกหน้า: ข้อความรวม · หน้าไหนล้นกระดาษหรือมีแถบเลื่อน = จดไว้ */
  const over = [];
  const allHq = async (page, name) => {
    let all = "";
    for (let i = 0; i < 14; i++) {
      all += "\n" + (await txt(page)); if (name) await shot(page, `${name}-${i + 1}.png`);
      over.push(...(await page.evaluate(() => [...document.querySelectorAll("#pl .txt, #pr .txt")].filter((e) => e.scrollHeight - e.clientHeight > 2).map((e) => `${e.scrollHeight}>${e.clientHeight} ${e.innerText.slice(0, 60)}`))));
      if (!(await page.isVisible("#next")) || (await page.evaluate(() => !document.querySelector(".bm.on em, .bm[aria-selected=true] em, .bm.cur em")))) { if (!(await page.isVisible("#next"))) break; }
      await page.click("#next"); await page.waitForTimeout(1300);
      if (/ได้แต้มจาก/.test(await txt(page))) break;
    }
    return all;
  };
  const bk = await openBook(X.book);
  ok("หน้าสมุดบอกว่าพร้อม", await bk.evaluate(() => window.__sent.some((x) => x[0] === "book:ready")));
  const bms = await bk.$$eval(".bm em", (x) => x.map((e) => e.textContent));
  ok("ที่คั่นตามแท็บที่แอดมินตั้ง", JSON.stringify(bms) === JSON.stringify(X.book.tabs.map((t) => t.n)), JSON.stringify(bms));
  ok("ปกและที่คั่นสีบ้าน (กริฟฟินดอร์)", await bk.evaluate(() => document.getElementById("bookimg").src.endsWith("open-wm-gryffindor.webp") && [...document.querySelectorAll(".bm img")].every((i) => /tab4-gryffindor/.test(i.src))));
  let t = await txt(bk);
  ok("หน้าข้อมูลนักเรียน: ชื่อ บ้าน หน่วยกิต", /Harry Potter/.test(t) && /กริฟฟินดอร์/.test(t) && /3 หน่วยกิต/.test(t), t.slice(0, 300));
  await shot(bk, "book-info.png");

  await goTab(bk, "การเรียน");
  const potion = X.book.subjects.findIndex((s) => s.name === "ปรุงยา");
  await bk.click(`[data-subj="${potion}"]`); await bk.waitForTimeout(200);
  const st = await bk.$$eval("#pr .stamp", (x) => ({ n: x.length, on: x.filter((e) => e.classList.contains("on")).length }));
  const ps = X.book.subjects[potion];
  ok("ตราประทับเท่าจำนวนบทที่อาจารย์ตั้ง", st.n === ps.total && st.on === ps.stamps, JSON.stringify([st, ps.total, ps.stamps]));
  await bk.click(`[data-subj="${X.book.subjects.findIndex((s) => s.name === "คาถา")}"]`); await bk.waitForTimeout(200);
  ok("วิชาที่ยังไม่ตั้ง = 10 บท", (await bk.$$eval("#pr .stamp", (x) => x.length)) === 10);
  await shot(bk, "book-study.png");

  await goTab(bk, HQ);
  t = await txt(bk);
  ok("ภารกิจบ้าน: ภารกิจเดี่ยว + ภารกิจร่วม", /ภารกิจบนจอ/.test(t) && /จัดตำแหน่งบนจอ/.test(t) && /บ้านตกปลา 3 ตัว/.test(await allHq(bk)), t.slice(0, 400));
  await shot(bk, "book-hq.png");

  await goTab(bk, "โน้ต");
  await bk.fill("#notes", "ทดสอบโน้ต");
  await bk.click("#nsave");
  const nt = await sent(bk, "notes");
  ok("บันทึกโน้ตส่งไปเซิร์ฟ", nt.length && nt[nt.length - 1].text === "ทดสอบโน้ต", JSON.stringify(nt));
  await bk.keyboard.press("Escape"); await bk.waitForTimeout(900);
  ok("Esc ปิดสมุด", (await sent(bk, "close")).length === 1);
  await bk.close();

  // สมุดของรอน: มีภารกิจส่งของในบทเรียน
  const rb = await openBook(X.bookRon);
  await goTab(rb, "การเรียน");
  await rb.click(`[data-subj="${X.bookRon.subjects.findIndex((s) => s.name === "ปรุงยา")}"]`); await rb.waitForTimeout(200);
  const gb = await rb.$("#pr [data-give]");
  ok("ภารกิจส่งของมีปุ่มส่งของ", !!gb);
  if (gb) { await gb.click(); const g = await sent(rb, "give"); ok("กดส่งของ = ส่งรหัสภารกิจ + บท", g.length === 1 && g[0].lesson === "ปรุงยา|1", JSON.stringify(g)); }
  await shot(rb, "book-ron.png");
  await rb.close();

  // v3.0.0 สมุดพลิกหน้า: แบ่งกลุ่มเป็นหน้า ไม่มีแถบเลื่อน · ปัก · กลุ่ม · แต้มขยัน
  const pk = await openBook(X.pack.party); ok("หน้าข้อมูล: แต้มขยันเดือนนี้", /แต้มขยันเดือนนี้/.test(await txt(pk)));
  await goTab(pk, HQ); t = await txt(pk);
  ok("หน้าแรก: ซ้ายภารกิจบนจอ ขวาภารกิจวันนี้", /ภารกิจบนจอ/.test(t) && new RegExp(`${X.pack.party.pins.length}/5`).test(t) && /วันนี้/.test(t), t.slice(0, 500));
  await pk.click("#pl [data-pin]"); ok("เอาออก = ส่งรหัสข้อที่ปัก", (await sent(pk, "pin"))[0].qid === X.pack.party.pins[0].id); await pk.click("#pr [data-pin]"); ok("ปักจากหน้าวันนี้", (await sent(pk, "pin")).length === 2);
  t = await allHq(pk, "pack-hq");
  ok("พลิกแล้วเห็นครบทุกข้อ", [...X.pack.party.solo, ...X.pack.party.team, ...X.pack.party.group].every((q) => t.includes(q.name)), [...X.pack.party.solo, ...X.pack.party.team, ...X.pack.party.group].filter((q) => !t.includes(q.name)).map((q) => q.name).join());
  ok("แบ่งกลุ่มตามหัวข้อ", /ร่วมของบ้าน/.test(t) && /กลุ่ม/.test(t) && /สัปดาห์นี้/.test(t) && /คนใหม่/.test(t) && /ของหายาก/.test(t)); ok("กำลังทำกับปาร์ตี้: เห็นชื่อคน", /P601/.test(t) && /P602/.test(t));
  await goTab(pk, "แต้มขยัน"); t = await txt(pk); ok("แต้มขยัน: แต้มตัวเอง ที่มา อันดับ ไม่บอกนักเรียนดีเด่น", /ได้แต้มจาก/.test(t) && /ภารกิจกลุ่ม/.test(t) && /อันดับ/.test(t) && !/ดีเด่น/.test(t), t.slice(0, 400)); await shot(pk, "pack-dil.png");
  await goTab(pk, HQ); await pk.click("[data-mv]"); ok("จัดตำแหน่งบนจอ", (await sent(pk, "pos")).length === 1); await pk.close();
  const np = await openBook(X.pack.noparty); await goTab(np, HQ);
  for (let i = 0; i < 6 && !(await np.$("[data-go]")); i++) { await np.click("#next"); await np.waitForTimeout(1300); }
  ok("ยังเริ่มไม่ได้: ปุ่มกดไม่ได้ บอกเหตุผล", await np.evaluate(() => { const e = document.querySelector("[data-go]"); return !!e && e.disabled; }) && /ยังไม่มีปาร์ตี้/.test(await txt(np)), await txt(np)); await shot(np, "party-none.png"); await np.close();
  // ส่งของทั้งหมวด: เลือกชิ้นเอง
  const gp = await openBook(X.pack.book); await goTab(gp, HQ); for (let i = 0; i < 6 && !(await gp.$("[data-opts]")); i++) { await gp.click("#next"); await gp.waitForTimeout(1300); }
  await gp.click("[data-opts]"); await gp.waitForTimeout(200); await shot(gp, "pack-give.png"); const its = await gp.$$eval("[data-item]", (x) => x.map((e) => e.dataset.item)); ok("ส่งอาหาร: มีปุ่มให้เลือกชิ้น", its.includes("rice") && its.includes("water"), JSON.stringify(its));
  await gp.click('[data-item="water"]'); const gv = await sent(gp, "give"); ok("กดแล้วส่งรหัสของที่เลือก", gv.length === 1 && gv[0].item === "water", JSON.stringify(gv)); await gp.close();
  ok("ทุกหน้าไม่ล้นกระดาษ ไม่มีแถบเลื่อน", !over.length, over.join(" | "));

  // v3.0.0 กล่องภารกิจบนจอ
  for (const [w, h] of [[1920, 1080], [1280, 720]]) {
    const hp = await b.newPage({ viewport: { width: w, height: h } }); hp.on("pageerror", (e) => errs.push(`hud: ${e.message}`)); hp.on("requestfailed", (r) => errs.push(`hud: failed ${r.url()}`));
    await hp.addInitScript(() => { window.__s = []; window.callEvent = (n, p) => window.__s.push([n, p == null ? null : JSON.parse(p)]); }); await hp.goto("file://" + path.join(ROOT, "ui", "quests.html"));
    const ev = (n, d) => hp.evaluate(([n, d]) => window.dispatchEvent(new CustomEvent(n, { detail: JSON.stringify(d) })), [n, d]), box = () => hp.evaluate(() => { const r = document.getElementById("hud").getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; });
    const pins = [1, 2, 3, 4, 5].map((i) => ({ id: `q${i}`, name: `ภารกิจชื่อยาวข้อที่ ${i}`, text: "ตกปลาเทราต์สีรุ้งรวมกัน 30 ตัว", c: i, g: 5, done: i === 5 })); if (SHOT) await hp.evaluate(() => { document.body.style.background = "#3d5a4a"; });
    await ev("hud:data", { pins }); await hp.waitForTimeout(700); let r = await box(); ok(`${w}: 5 ข้ออยู่ในจอ นับข้อที่เสร็จ`, r.x > 0 && r.r <= w && r.y > 0 && r.b <= h && /เสร็จ 1\/5/.test(await hp.innerText("#hud")), JSON.stringify(r)); await shot(hp, `hud-${w}.png`);
    const drag = async (x, y) => { const q = await box(); await hp.mouse.move(q.x + 60, q.y + 60); await hp.mouse.down(); await hp.mouse.move(x, y, { steps: 5 }); await hp.mouse.up(); };
    await drag(100, 100); ok(`${w}: ไม่ได้กดจัดตำแหน่ง = ลากไม่ได้`, Math.abs((await box()).x - r.x) < 1);
    await ev("hud:edit", { on: true }); await shot(hp, `hud-edit-${w}.png`); await drag(0, 0); r = await box(); ok(`${w}: ลากชนขอบไม่หลุดจอ`, r.x >= 0 && r.y >= 0 && r.x < 5, JSON.stringify(r)); await drag(w, h); r = await box(); ok(`${w}: ลากไปมุมล่างไม่หลุดจอ`, r.r <= w + 1 && r.b <= h + 1, JSON.stringify(r));
    const sv = await hp.evaluate(() => window.__s.filter((x) => x[0] === "hud:save").at(-1)[1]); ok(`${w}: จำตำแหน่ง`, sv.x === 1 && sv.y === 1, JSON.stringify(sv)); await hp.keyboard.press("Escape"); ok(`${w}: Esc จบการจัดตำแหน่ง`, await hp.evaluate(() => window.__s.at(-1)[0] === "hud:done" && !document.getElementById("hud").classList.contains("edit")));
    await ev("hud:fold", {}); await hp.waitForTimeout(100); r = await box(); ok(`${w}: J หุบเหลือหัวข้อ`, r.h < 50 && r.b <= h + 1, JSON.stringify(r)); await ev("hud:hide", { on: true }); ok(`${w}: H ซ่อน`, await hp.evaluate(() => document.getElementById("hud").classList.contains("off"))); await hp.close();
  }

  // v1.0.1 จอใหญ่: สมุดขยายตามความสูงจอ (เดิมหยุดที่ 1030px)
  const big = await b.newPage({ viewport: { width: 2560, height: 1440 } });
  big.on("pageerror", (e) => errs.push(`book-big: ${e.message}`));
  await big.addInitScript(() => { window.callEvent = () => {}; });
  await big.goto("file://" + path.join(ROOT, "ui", "book.html"));
  await big.evaluate((d) => window.dispatchEvent(new CustomEvent("book:open", { detail: JSON.stringify(d) })), X.book);
  await big.waitForTimeout(2200);
  const bw = await big.evaluate(() => document.getElementById("book").getBoundingClientRect());
  ok("จอ 2560×1440: สมุดสูงเกือบเต็มจอ ไม่ล้นจอ", bw.height > 1250 && bw.height <= 1440 && bw.width <= 2560, JSON.stringify(bw));
  const fs2 = await big.evaluate(() => document.querySelector("#pl .zone").getBoundingClientRect().height);
  ok("จอใหญ่: หน้ากระดาษขยายตาม", fs2 > 600, fs2);
  await big.waitForTimeout(1500); await shot(big, "book-2560.png");
  // v1.0.2 แอดมินตั้งขนาด 60% + ปิดเสียง
  await big.evaluate((d) => window.dispatchEvent(new CustomEvent("book:data", { detail: JSON.stringify({ ...d, look: { size: 60, sfx: 0 } }) })), X.book);
  await big.waitForTimeout(300);
  const sm = await big.evaluate(() => ({ h: document.getElementById("book").getBoundingClientRect().height, v: document.getElementById("sfx").volume }));
  ok("ตั้งขนาด 60% = สมุดเล็กลงตาม · เสียง 0 = ปิด", Math.abs(sm.h / bw.height - 0.6) < 0.02 && sm.v === 0, JSON.stringify(sm));
  await big.evaluate((d) => window.dispatchEvent(new CustomEvent("book:data", { detail: JSON.stringify({ ...d, look: { size: 100, sfx: 40 } }) })), X.book);
  await big.waitForTimeout(300);
  ok("เสียง 40% = ความดัง 0.4", (await big.evaluate(() => document.getElementById("sfx").volume)) === 0.4);
  await big.close();

  const nb = await openBook(X.bookNew);
  ok("ยังไม่มีบ้าน: ปกสีม่วงเดิม · เห็นเฉพาะแท็บที่ทุกคนเห็น", await nb.evaluate((n) => document.getElementById("bookimg").src.endsWith("open-wm.webp") && document.querySelectorAll(".bm").length === n, X.bookNew.tabs.length) && !X.bookNew.tabs.some((t) => t.t === "study" || t.t === "hq"));
  ok("ยังไม่มีบ้าน: ข้อมูลล็อกไว้", /ยังไม่ปลดล็อค/.test(await txt(nb)));
  await shot(nb, "book-nohouse.png");
  await nb.close();

  // ================= v1.7.0 เอฟเฟกต์สุ่มคู่ดวล =================
  const fxp = await b.newPage({ viewport: { width: 1280, height: 720 } }); fxp.on("pageerror", (e) => errs.push(`pair: ${e.message}`)); fxp.on("requestfailed", (r) => errs.push(`pair: failed ${r.url()}`));
  await fxp.addInitScript(() => { window.__sent = []; window.callEvent = (n) => window.__sent.push(n); }); await fxp.goto("file://" + path.join(ROOT, "ui", "pair.html"));
  const fxs = (n, d) => fxp.evaluate(([n, d]) => window.dispatchEvent(new CustomEvent(n, { detail: JSON.stringify(d) })), [n, d]);
  const feedPos = () => fxp.evaluate(() => { clearInterval(window.__p); window.__p = setInterval(() => window.dispatchEvent(new CustomEvent("pair:pos", { detail: JSON.stringify({ 2: [0.3, 0.5, 0.3], 3: [0.7, 0.4, 0.2], 4: null }) })), 16); });
  /** ความทึบรวมของภาพรอบจุด (สัดส่วนจอ) */
  const ink = (x, y) => fxp.evaluate(([x, y]) => { const c = document.getElementById("c"), d = c.getContext("2d").getImageData(c.width * x - 60, c.height * y - 60, 120, 120).data; let s = 0; for (let i = 3; i < d.length; i += 4) s += d[i]; return s / (d.length / 4); }, [x, y]);
  ok("เอฟเฟกต์สุ่มคู่: หน้าบอกว่าพร้อม", await fxp.evaluate(() => window.__sent.includes("pair:ready"))); await feedPos();
  await fxs("pair:set", { op: "roll", at: 0, heads: [2, 3, 4], tt: [0, 60000], a: [0, 0], b: [1, 1] }); await fxp.waitForTimeout(600); await shot(fxp, "pair-roll.png");
  ok("ช่วงสุ่ม: ไฟแดงอยู่บนหัว 2 คน ที่อื่นว่าง", (await ink(0.3, 0.5)) > 8 && (await ink(0.7, 0.4)) > 8 && (await ink(0.5, 0.85)) === 0, JSON.stringify([await ink(0.3, 0.5), await ink(0.7, 0.4)]));
  await fxs("pair:set", { op: "pair", at: 0, a: 2, b: 3 }); await fxp.waitForTimeout(900); await shot(fxp, "pair-pick.png");
  ok("ได้คู่: ไม้ไขว้ + ควันบนหัวทั้งคู่", (await ink(0.3, 0.5)) > 20 && (await ink(0.7, 0.4)) > 10);
  await fxs("pair:off", {}); await fxp.waitForTimeout(800); ok("ปิดแล้วจอว่าง", (await ink(0.3, 0.5)) === 0); await fxp.close();
  const dp = await b.newPage({ viewport: { width: 1920, height: 1080 } }); dp.on("pageerror", (e) => errs.push(`duel: ${e.message}`)); await dp.goto("file://" + path.join(ROOT, "ui", "duel.html")); await dp.evaluate(() => { document.body.style.background = "#3a4048"; });
  let di = 0; for (const [d, re] of [[{ op: "ask", vs: "Ron Weasley" }, /พร้อม/], [{ op: "count", n: 3 }, /3/], [{ op: "link", on: true, ratio: 0.62, left: 12000, round: 3 }, /กด F รัวๆ/], [{ op: "end", win: true, t: "ประทับตราบทที่ 1 แล้ว · +5 แต้มบ้าน" }, /คุณชนะ/]]) {
    await dp.evaluate((d) => window.dispatchEvent(new CustomEvent("duel:state", { detail: JSON.stringify(d) })), { vs: "Ron Weasley", me: 1, foe: 1, round: 2, ...d }); await dp.waitForTimeout(350);
    ok(`การ์ดดวล ${d.op}`, re.test(await dp.textContent("body"))); await shot(dp, `dcard-${di++}.png`);
  }
  await dp.close();

  // ================= หน้า ADMIN =================
  const page = await b.newPage({ viewport: { width: 1280, height: 900 } });
  page.on("pageerror", (e) => errs.push(`admin: ${e.message}`));
  await page.route("http://sx.test/**", (route) => {
    const u = new URL(route.request().url());
    if (u.pathname === "/") return route.fulfill({ body: SHELL, contentType: "text/html" });
    const f = path.join(ROOT, u.pathname.replace(/^\/Portkey_Book\//, ""));
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith(".css") ? "text/css" : "application/javascript" });
  });
  await page.goto("http://sx.test/");
  await page.waitForFunction(() => window.PAGES && window.PAGES.bookQuest && window.PAGES.bookTeach && window.PAGES.bookSet);
  ok("ลงหน้า 3 หน้าในเมนู", true);
  const content = () => page.textContent("#content");

  await page.evaluate((d) => window.show("bookQuest", d), X.quest);
  let c = await content();
  ok("ภารกิจ: เห็นคลังภารกิจ", /ตกปลาเทราต์/.test(c), c.slice(0, 300));
  await shot(page, "admin-quest.png");
  const clicks = await page.$$eval("#content [data-bk]", (x) => [...new Set(x.map((e) => e.dataset.bk))]);
  ok("ภารกิจ: มีปุ่มสร้าง / แท็บต่างๆ", clicks.length > 3, JSON.stringify(clicks));
  for (const k of ["qnew"]) { const el = await page.$(`#content [data-bk="${k}"]`); if (el) { await el.click(); await page.waitForTimeout(100); } }
  c = await content();
  ok("กดสร้างภารกิจใหม่ = เปิดฟอร์ม", /เงื่อนไข/.test(c), c.slice(0, 400));
  // เปิดดูทุกแท็บย่อยของหน้า
  for (const v of await page.$$eval('#content [data-bk="qp"]', (x) => x.map((e) => e.dataset.v))) {
    await page.click(`#content [data-bk="qp"][data-v="${v}"]`); await page.waitForTimeout(100);
    await shot(page, `admin-quest-${v}.png`);
  }
  c = await content();

  // v2.0.0 ชุดภารกิจในเมนูแอดมิน
  const click = async (sel) => { await page.click(`#content ${sel}`); await page.waitForTimeout(80); };
  await page.evaluate((d) => window.show("bookQuest", d), X.pack.quest); await click('[data-bk="qp"][data-v="lib"]'); c = await content();
  ok("คลังภารกิจ: บอกข้อที่รอตั้งจุด และชุดของสัปดาห์", /รอตั้งจุด/.test(c) && /ชุด 1/.test(c) && /ชุด 2/.test(c));
  const qid = (n) => X.pack.quest.quests.find((q) => q.name === n).id;
  await click(`[data-bk="qpick"][data-v="${qid("ตามรอยแซลมอน")}"]`); await click('[data-bk="qwk"][data-v="1"]'); await shot(page, "admin-pack-week.png"); await click('[data-bk="qsave"]');
  let sv = await page.evaluate(() => window.acts.at(-1)); ok("สลับสัปดาห์: เลือกชุดแล้วบันทึก", sv[1] === "save" && sv[2].wk === 1 && sv[2].rw.some((r) => r.t === "dp" && r.n === 30), JSON.stringify(sv).slice(0, 300));
  await click(`[data-bk="qpick"][data-v="${qid("แบ่งข้าวให้เพื่อน")}"]`); ok("เงื่อนไขส่งของ: เลือกทั้งหมวดอาหารและเครื่องดื่ม", (await page.$eval('#content [data-bk="cv"]', (e) => e.selectedOptions[0].textContent)) === "ทั้งหมวดอาหารและเครื่องดื่ม"); await shot(page, "admin-pack-food.png");
  await page.evaluate((d) => window.show("bookSet", d), X.pack.set); await page.fill("#bk-dcap", "150"); await click('[data-bk="rsave"]');
  sv = await page.evaluate(() => window.acts.at(-1)); ok("ตั้งค่าแต้มขยัน / เพดาน", sv[1] === "rules" && JSON.stringify(sv[2].dil) === JSON.stringify({ cap: 150, cls: 40, clsMax: 3, min: 600, days: 30 }), JSON.stringify(sv)); await shot(page, "admin-pack-set.png");

  await page.evaluate((d) => window.show("bookTeach", d), X.teach);
  c = await content();
  ok("หน้าอาจารย์: วิชาตัวเอง + จำนวนบท + รายชื่อนักเรียน", /ปรุงยา/.test(c) && /Harry/.test(c) && !/เข้าใช้เป็น/.test(c), c.slice(0, 400));
  await shot(page, "admin-teach.png");
  const pick = await page.$('#content [data-bk="tpick"]:not([disabled])');
  if (pick) { await pick.click(); await page.waitForTimeout(100); }
  const stampBtn = await page.$('#content [data-bk="tgo"]');
  if (stampBtn) { await stampBtn.click(); }
  const a = await page.evaluate(() => window.acts.filter((x) => x[1] === "stamp"));
  ok("หน้าอาจารย์: เลือกนักเรียนแล้วกดประทับ = ส่งไปเซิร์ฟ", a.length === 1 && a[0][2].sub === "ปรุงยา" && Array.isArray(a[0][2].keys), JSON.stringify(a));
  await page.evaluate((d) => window.show("bookTeach", d), X.teachAdm);
  c = await content();
  ok("แอดมิน: มีช่องเข้าใช้เป็นอาจารย์", /เข้าใช้เป็น/.test(c) && /Prof Grey/.test(c), c.slice(0, 300));
  await shot(page, "admin-teach-as.png");

  // v3.0.0 ภารกิจกลุ่มในเมนูแอดมิน · วันแสดงประกาศ
  await page.evaluate((d) => window.show("bookQuest", d), X.pack.quest3); await click('[data-bk="qp"][data-v="lib"]'); await click('[data-bk="qk"][data-v="party"]'); c = await content(); ok("คลังภารกิจกลุ่ม 12 ข้อ", X.pack.quest3.quests.filter((q) => q.kind === "party").every((q) => c.includes(q.name)) && X.pack.quest3.quests.filter((q) => q.kind === "party").length === 12);
  await click(`[data-bk="qpick"][data-v="${X.pack.quest3.quests.find((q) => q.pk === "party_fish").id}"]`); await page.fill('[data-bk="qpmax"]', "6"); await page.dispatchEvent('[data-bk="qpmax"]', "change"); await shot(page, "admin-party.png");
  ok("ภารกิจกลุ่มเลือกส่งของ / วาดคาถาไม่ได้", !(await page.$$eval('[data-bk="ctype"] option', (x) => x.map((o) => o.value))).some((v) => ["give", "draw", "manual"].includes(v)));
  await click('[data-bk="qsave"]'); sv = await page.evaluate(() => window.acts.at(-1)); ok("แก้จำนวนคนต่อปาร์ตี้", sv[1] === "save" && sv[2].kind === "party" && sv[2].pmin === 2 && sv[2].pmax === 6, JSON.stringify(sv));
  await click('[data-bk="qnew"]'); await click('[data-bk="qsave"]'); sv = await page.evaluate(() => window.acts.at(-1)); ok("สร้างภารกิจกลุ่มใหม่", sv[2].kind === "party" && sv[2].id === "" && sv[2].pmax === 4, JSON.stringify(sv));
  await click('[data-bk="qp"][data-v="rnd"]'); c = await content(); ok("สุ่มภารกิจกลุ่มประจำสัปดาห์", /กลุ่ม/.test(c)); await shot(page, "admin-party-rnd.png");
  await page.evaluate((d) => window.show("bookSet", d), X.pack.set3); await page.fill("#bk-ddays", "7"); await click('[data-bk="rsave"]'); sv = await page.evaluate(() => window.acts.at(-1)); ok("ตั้งวันแสดงประกาศนักเรียนดีเด่น", sv[2].dil.days === 7);
  await page.evaluate((d) => window.show("bookSet", d), X.set);
  c = await content();
  ok("ตั้งค่าสมุด: แท็บ กติกา อาจารย์", /ข้อมูลนักเรียน/.test(c) && /Prof Grey/.test(c), c.slice(0, 300));
  await page.fill("#bk-lsz", "75"); await page.fill("#bk-lsf", "20");
  await page.click('#content [data-bk="rsave"]');
  const rs = await page.evaluate(() => window.acts.filter((x) => x[1] === "rules").pop());
  ok("ตั้งค่าสมุด: ช่องขนาดสมุด / เสียงพลิกหน้า ส่งไปเซิร์ฟ", rs && rs[2].look.size === 75 && rs[2].look.sfx === 20, JSON.stringify(rs));
  await shot(page, "admin-set.png");
  await page.fill("#bk-ch-hard", "3"); await page.click('#content [data-bk="chsave"]'); await page.click('#content [data-bk="copen"]');
  await page.selectOption('#content [data-bk="csub"][data-v="talent:swift"]', "ปรุงยา");
  await page.fill("#bk-roll", "8"); await page.click('#content [data-bk="cdsave"]');
  await page.fill("#bk-slose", ""); await page.click('#content [data-bk="csnd"]');
  const cs = await page.evaluate(() => window.acts.filter((x) => x[1] === "cls").map((x) => x[2]));
  ok("ตั้งค่าคาบเรียน: วินาทีไฟแดง · ย้ายวิชา · วินาทีสุ่มคู่", cs[0].chase.hard === 3 && cs[0].chase.easy === 9 && cs[1].id === "talent:swift" && cs[1].sub === "ปรุงยา" && cs[2].roll === 8, JSON.stringify(cs));
  ok("ตั้งเสียงดวล", cs[3].snd.lose === "" && cs[3].snd.sec === 4 && /living_book/.test(cs[3].snd.hop) && /Sword/.test(cs[3].snd.pick), JSON.stringify(cs[3]));
  if (SHOT) await (await page.$('#content .bk-sec:has(#bk-roll)')).screenshot({ path: path.join(SHOT, "admin-class.png") });

  // ================= v1.7.0 หน้าอาจารย์: ภารกิจวาดคาถา / ดวลเวท =================
  const lastAct = () => page.evaluate(() => window.acts[window.acts.length - 1]), tclick = (k, v) => page.click(`#content [data-bk="${k}"]${v === undefined ? "" : `[data-v="${v}"]`}`);
  await page.evaluate((d) => window.show("bookTeach", d), { ...X.teachDraw, draw: null });
  await tclick("lqnew"); await page.selectOption('#content [data-bk="ctype"]', "draw"); await page.fill('#content [data-bk="nqname"]', "ฝึก Protego");
  c = await content(); ok("เงื่อนไขวาดคาถา: ความยาก 3 ระดับ (ปกติเป็นค่าเริ่มต้น) + ผ่านเลย / รออนุมัติ", /ง่าย 9 วิ/.test(c) && /ยาก 4 วิ/.test(c) && /รออาจารย์อนุมัติ/.test(c) && (await page.textContent('#content [data-bk="clv"].on')) === "ปกติ 6 วิ");
  await tclick("nqadd"); ok("ยังไม่เลือกคาถา = เตือน ไม่ส่ง", await page.evaluate(() => /เลือกคาถา/.test(window.toasts.pop()[0]))); await page.selectOption('#content [data-bk="cv"]', "spell:protego"); await tclick("clv", "easy"); await tclick("cok", "teacher"); await shot(page, "teach-draw-form.png");
  await tclick("nqadd"); let la = await lastAct(); ok("มอบภารกิจวาด = ส่งค่าครบ", la[1] === "lessonAdd" && la[2].quest.cond.v === "spell:protego" && la[2].quest.cond.lv === "easy" && la[2].quest.cond.ok === "teacher", JSON.stringify(la));
  const dq = X.teachDraw.lessons.find((q) => q.cond.v === "spell:protego").id; await tclick("drawStart", dq); la = await lastAct(); ok("กดเริ่มฝึก", la[1] === "drawStart" && la[2].id === dq);
  await page.evaluate((d) => window.show("bookTeach", d), X.teachDraw); await shot(page, "teach-draw.png"); c = await content(); ok("กำลังฝึก: เห็นสถานะนักเรียน", /กำลังฝึกวาด Lumos/.test(c) && /รอตรวจ/.test(c) && /ปิดการฝึก/.test(c), c.slice(0, 900));
  await tclick("clsOk"); la = await lastAct(); ok("กดอนุมัติ", la[1] === "ok" && la[2].key === "c101"); await tclick("clsRedo"); ok("กดวาดใหม่", (await lastAct())[1] === "redo"); await tclick("drawEnd"); ok("กดปิดการฝึก", (await lastAct())[1] === "drawEnd");
  await page.evaluate((d) => window.show("bookTeach", d), X.teachDuel); await shot(page, "teach-duel-roll.png"); ok("ระหว่างสุ่ม: บอกสถานะ กดเริ่มคู่ไม่ได้", /กำลังสุ่มคู่/.test(await content()) && await page.isDisabled('#content [data-bk="duelPair"]'));
  await page.evaluate((d) => window.show("bookTeach", d), { ...X.teachDuel, duel: { ...X.teachDuel.duel, roll: false } }); await page.selectOption('#content [data-bk="dA"]', "c101"); await page.selectOption('#content [data-bk="dB"]', "c102"); await tclick("duelPair"); la = await lastAct(); ok("เลือกคู่เอง", la[1] === "duelPair" && la[2].x === "c101" && la[2].y === "c102", JSON.stringify(la));
  await tclick("duelRandom"); ok("กดสุ่มคู่", (await lastAct())[1] === "duelRandom"); await shot(page, "teach-duel.png"); await tclick("duelEnd"); ok("กดจบคาบ", (await lastAct())[1] === "duelEnd");
  await page.evaluate((d) => window.show("bookTeach", d), { ...X.teachDuel, lessons: [], duel: null }); if (!(await page.$('#content [data-bk="ctype"]'))) await tclick("lqnew"); await page.selectOption('#content [data-bk="ctype"]', "duel"); await tclick("cwin", "1"); await tclick("csize", "short"); await page.fill('#content [data-bk="nqname"]', "ดวลครั้งแรก"); await tclick("nqadd"); la = await lastAct();
  ok("มอบภารกิจดวล = ส่งค่าครบ", la[2].quest.cond.type === "duel" && la[2].quest.cond.win === true && la[2].quest.cond.size === "short" && la[2].quest.cond.ok === "auto", JSON.stringify(la));
  { // v3.1.0 หลายที่ + เลือกจากหน้าสถานที่
    const Z = X.pack.quest4, id = Z.quests.find((q) => q.pk === "new_library").id; Z.areas.push({ id: "gh", name: "ห้องโถงใหญ่", en: "Great Hall", x: 5, y: 5, z: 5, r: 0 });
    await page.evaluate((d) => window.show("bookQuest", d), Z); await click('[data-bk="qp"][data-v="lib"]'); await click('[data-bk="qk"][data-v="solo"]'); await click(`[data-bk="qpick"][data-v="${id}"]`); await shot(page, "admin-places.png");
    ok("ภารกิจไปหลายที่: เห็น 3 ที่", (await page.$$('#content [data-bk="plx"]')).length === 3 && /ต้องไปให้ครบทุกที่/.test(await content()));
    await page.selectOption('#content [data-bk="parea"]', "gh"); ok("เพิ่มจากหน้าสถานที่", (await page.$$('#content [data-bk="plx"]')).length === 4 && /ห้องโถงใหญ่/.test(await content())); await click('[data-bk="plx"][data-j="0"]'); ok("เอาออกทีละที่", (await page.$$('#content [data-bk="plx"]')).length === 3 && !/หอสมุดใหญ่<\/b>/.test(await page.innerHTML("#content")));
  }
  await page.evaluate((d) => window.show("bookQuest", d), X.quest); await page.click('#content [data-bk="qp"][data-v="lib"]'); if (!(await page.$('#content [data-bk="ctype"]'))) await tclick("qnew");
  ok("ภารกิจบ้านเลือกวาดคาถา / ดวลไม่ได้", !(await page.$$eval('#content [data-bk="ctype"] option', (x) => x.map((o) => o.value))).some((v) => v === "draw" || v === "duel"));

  ok("ไม่มี error ในหน้า", errs.length === 0, errs.join("\n"));
  await b.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
