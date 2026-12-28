// เทสหน้าจอ (Playwright): node test/ui.test.js [โฟลเดอร์เก็บภาพ]
// สมุด (ui/book.html) + หน้า ADMIN 3 หน้า (ui/admin.js ในเมนูจำลองของ sixski-admin) · ข้อมูลเอาจากเซิร์ฟจำลอง (test/server.test.js)
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), os = require("os"), { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
const SHOT = process.argv[2] || "";

const dump = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pkbook-ui-")), "state.json");
execFileSync(process.execPath, [path.join(__dirname, "server.test.js")], { env: { ...process.env, PKBOOK_DUMP: dump }, stdio: "ignore" });
const X = JSON.parse(fs.readFileSync(dump, "utf8"));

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
  const b = await chromium.launch();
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

  await goTab(bk, "ภารกิจ");
  t = await txt(bk);
  ok("ภารกิจบ้าน: ภารกิจเดี่ยว + ภารกิจร่วม", /ภารกิจเดี่ยว/.test(t) && /ภารกิจร่วมของบ้าน/.test(t) && /บ้านตกปลา 3 ตัว/.test(t), t.slice(0, 400));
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

  // ================= v1.3.0 ห้องเรียน (อาจารย์) =================
  const K = X.cls, tb = await openBook(K.view);
  const feed = (d) => tb.evaluate((d) => window.dispatchEvent(new CustomEvent("book:cls", { detail: JSON.stringify(d) })), d);
  const lastCls = () => tb.evaluate(() => window.__sent.filter((x) => x[0] === "book:act" && x[1].op === "cls" && x[1].data.a !== "get").pop()?.[1].data);
  // รูปและจำนวนเท่าของจริง (คาถาหลายอัน นักเรียนเยอะ) เพื่อดูว่าไม่ล้นหน้า
  const IMG = "file://" + path.join(ROOT, "..", "Portkey_Skills", "ui", "img");
  const many = (d) => ({ ...d, items: ["protego", "lumos", "stupefy", "revelio", "levioso", "wingardium", "diffindo", "basic_cast"].map((k) => ({ id: `spell:${k}`, kind: "spell", en: k === "wingardium" ? "Wingardium Leviosa" : k, th: "", y1: true, img: `${IMG}/spell_${k}.png` })).concat(d.items.filter((x) => x.kind === "talent")),
    list: d.list.concat(d.live ? [] : Array.from({ length: 16 }, (_, i) => ({ key: `c9${i}`, name: `นักเรียนชื่อยาวมาก คนที่ ${i + 1}`, ok: true, txt: "พร้อม" }))) });
  await goTab(tb, "ห้องเรียน"); ok("เปิดหน้าห้องเรียน = ขอข้อมูลจากเซิร์ฟ", (await sent(tb, "cls")).length > 0);
  await feed(many(K.before)); await tb.waitForTimeout(300);
  ok("ห้องเรียน: เลือกวิชา บท คาถา และเห็นนักเรียน", /คาถา/.test(await txt(tb)) && /บท 1/.test(await txt(tb)) && /Harry/.test(await txt(tb)) && /ไม่อยู่ในห้อง/.test(await txt(tb)), await txt(tb));
  const fits = () => tb.evaluate(() => [...document.querySelectorAll("#pl .txt, #pr .txt")].map((e) => [e.scrollHeight - e.clientHeight, parseFloat(e.style.fontSize)]));
  let fz = await fits(); ok("ห้องเรียน: ไม่ล้นหน้า ตัวหนังสือไม่ถูกย่อ", fz.every((x) => x[0] <= 1 && x[1] === 17), JSON.stringify(fz));
  await shot(tb, "class-before.png");
  await tb.click('#pr .cn:has-text("Harry")'); await tb.click('[data-c="start"]');
  let d1 = await lastCls(); ok("กดเริ่มฝึก: ส่งเฉพาะคนที่ติ๊กไว้", d1.a === "start" && d1.items[0] === "spell:protego" && d1.keys.includes("c102") && !d1.keys.includes("c101"), JSON.stringify(d1));
  await feed(many(K.during)); await tb.waitForTimeout(200); await shot(tb, "class-during.png");
  ok("ระหว่างฝึก: เห็นสถานะ และเพิ่มคนมาสายได้", /กำลังฝึก · ครั้งที่ 1/.test(await txt(tb)) && /ผ่านแล้ว 0 จาก 2/.test(await txt(tb)), await txt(tb));
  await tb.click('[data-c="add"]'); d1 = await lastCls(); ok("กดให้คนมาสายเข้าฝึก", d1.a === "add" && d1.key === "c103", JSON.stringify(d1));
  await tb.click('[data-c="end"]'); ok("จบคาบต้องกด 2 ครั้ง", (await lastCls()).a === "add"); await tb.click('[data-c="end"]'); ok("กดซ้ำ = จบคาบ", (await lastCls()).a === "end");
  await feed(many(K.hist)); await tb.click('[data-c="tab"][data-v="1"]'); await tb.waitForTimeout(200); await shot(tb, "class-history.png");
  ok("ประวัติ: เห็นคาบเก่า ใครผ่าน ใครขาด", /ผ่าน 2\/3/.test(await txt(tb)) && /ยังไม่ผ่าน 1 คน/.test(await txt(tb)), await txt(tb));
  await feed({ ...K.hist, rec: { ...K.hist.rec, stu: K.hist.rec.stu.map((s) => ({ ...s, st: "fail", can: true })) } }); await tb.click('[data-c="makeup"]'); ok("กดสอบซ่อม", (await lastCls()).a === "makeup");
  // ================= v1.4.0 คาบดวลเวท =================
  const V2 = X.duel; await feed(V2.before); await tb.click('[data-c="tab"][data-v="0"]'); await tb.click('[data-c="kind"][data-v="duel"]'); await tb.waitForTimeout(150); await shot(tb, "duel-before.png");
  ok("ดวลเวท: เลือกขนาดเวที", /เวทียาว/.test(await txt(tb)) && /เปิดคาบดวล/.test(await txt(tb)), await txt(tb));
  await tb.click('[data-c="dsize"][data-v="short"]'); await tb.click('[data-c="dopen"]'); ok("กดเปิดคาบดวล", (await lastCls()).a === "dopen" && (await lastCls()).size === "short");
  const D2 = { ...V2.live, duel: { ...V2.live.duel, live: { ...V2.live.duel.live, m: null, res: V2.live.duel.live.res.concat([{ w: "นักเรียนชื่อยาวมากมาก", l: "Hermione Granger", s: "2:1" }]), stu: V2.live.duel.live.stu.map((s) => ({ ...s, ok: true })).concat(Array.from({ length: 14 }, (_, i) => ({ key: `z${i}`, name: `นักเรียนชื่อยาวมาก ${i}`, ok: true, st: "fail", txt: "มาเรียน ยังไม่ได้ดวล" }))) } } };
  await feed(D2); await tb.click('#pr [data-v="c101"]'); await tb.click('#pr [data-v="c102"]'); await tb.waitForTimeout(150); await shot(tb, "duel-pick.png");
  let fz2 = await fits(); ok("ดวลเวท: ไม่ล้นหน้า ตัวหนังสือไม่ถูกย่อ", fz2.every((x) => x[0] <= 1 && x[1] === 17), JSON.stringify(fz2));
  await tb.hover('#pr [data-v="c102"]'); ok("ชี้เมาส์ที่ชื่อ: พื้นหลังไม่เข้มทับตัวหนังสือ", /0\.2\)$/.test(await tb.evaluate(() => getComputedStyle(document.querySelector('#pr [data-v="c102"]')).backgroundColor)));
  await tb.click('[data-c="dpair"]'); d1 = await lastCls(); ok("กดเริ่มคู่", d1.a === "dpair" && d1.x === "c101" && d1.y === "c102", JSON.stringify(d1));
  await feed(V2.during); await tb.waitForTimeout(150); await shot(tb, "duel-during.png"); ok("ระหว่างดวล: เห็นคู่และหยุดได้", /กำลังดวล · ยกที่ 1/.test(await txt(tb)), await txt(tb)); await tb.click('[data-c="dstop"]'); ok("กดหยุดคู่", (await lastCls()).a === "dstop");
  await tb.close();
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

  await page.evaluate((d) => window.show("bookSet", d), X.set);
  c = await content();
  ok("ตั้งค่าสมุด: แท็บ กติกา อาจารย์", /ข้อมูลนักเรียน/.test(c) && /Prof Grey/.test(c), c.slice(0, 300));
  await page.fill("#bk-lsz", "75"); await page.fill("#bk-lsf", "20");
  await page.click('#content [data-bk="rsave"]');
  const rs = await page.evaluate(() => window.acts.filter((x) => x[1] === "rules").pop());
  ok("ตั้งค่าสมุด: ช่องขนาดสมุด / เสียงพลิกหน้า ส่งไปเซิร์ฟ", rs && rs[2].look.size === 75 && rs[2].look.sfx === 20, JSON.stringify(rs));
  await shot(page, "admin-set.png");
  await page.fill("#bk-chp2", "8"); await page.click('#content [data-bk="chsave"]'); await page.click('#content [data-bk="copen"]');
  await page.selectOption('#content [data-bk="csub"][data-v="talent:swift"]', "ปรุงยา");
  await page.fill("#bk-cwin", "9"); await page.click('#content [data-bk="cdsave"]'); ok("ตั้งแต้มดวล", await page.evaluate(() => window.acts.some((x) => x[1] === "cls" && x[2].win === 9 && x[2].lose === 2)));
  await page.fill("#bk-slose", ""); await page.click('#content [data-bk="csnd"]'); ok("ตั้งเสียงดวล", await page.evaluate(() => window.acts.some((x) => x[1] === "cls" && x[2].snd && x[2].snd.lose === "" && x[2].snd.sec === 4 && /DADAIntro/.test(x[2].snd.table))));
  const cs = await page.evaluate(() => window.acts.filter((x) => x[1] === "cls").map((x) => x[2]));
  ok("ตั้งค่าคาบฝึก: แต้มบ้าน และย้ายวิชา", cs[0].hp === 8 && cs[1].id === "talent:swift" && cs[1].sub === "ปรุงยา", JSON.stringify(cs));
  if (SHOT) await (await page.$('#content .bk-sec:has(#bk-chp2)')).screenshot({ path: path.join(SHOT, "admin-class.png") });

  ok("ไม่มี error ในหน้า", errs.length === 0, errs.join("\n"));
  await b.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
