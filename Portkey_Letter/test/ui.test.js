// เทสหน้าจอ (Playwright): node Portkey_Letter/test/ui.test.js [โฟลเดอร์เก็บภาพ]
// หน้าเขียน/อ่าน (ui/letter.html) · นกฮูก (ui/owl.html) · ช่องจดหมายในหน้ากระเป๋าจริง (Portkey_Bag/ui/bag.html)
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const BAG = path.join(ROOT, "..", "Portkey_Bag");
const SHOT = process.argv[2] || "";
const BG = process.env.PKLETTER_BG || "";   // รูปฉากเกมไว้ใต้หน้าจอตอนถ่ายภาพ (ไม่ใส่ก็ได้)

(async () => {
  const b = await chromium.launch();
  let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info || ""); } };
  const errs = [];
  async function open(file, w = 1920, h = 1080) {
    const page = await b.newPage({ viewport: { width: w, height: h } });
    page.on("pageerror", (e) => errs.push(`${file}: ${e.message}`));
    page.on("requestfailed", (r) => errs.push(`${file}: failed ${r.url()}`));
    await page.addInitScript(() => { window.__sent = []; window.callEvent = (n, p) => window.__sent.push([n, p == null ? null : JSON.parse(p)]); });
    await page.goto("file://" + file);
    if (BG) await page.evaluate((bg) => { document.documentElement.style.background = `url("file://${bg}") center/cover`; }, BG);
    return page;
  }
  const emit = (page, n, d) => page.evaluate(([n, d]) => window.dispatchEvent(new CustomEvent(n, { detail: JSON.stringify(d) })), [n, d]);
  const sent = (page, op) => page.evaluate((op) => window.__sent.filter((x) => x[0] === "pl:act" && (!op || x[1].op === op)).map((x) => x[1]), op);
  const shot = async (page, name) => { if (SHOT) await page.screenshot({ path: path.join(SHOT, name) }); };

  // ---------------- หน้าเขียน ----------------
  const w = await open(path.join(ROOT, "ui", "letter.html"));
  ok("page says ready", (await w.evaluate(() => window.__sent.some((x) => x[0] === "pl:ready"))));
  await emit(w, "pl:write", { me: "Monela Bellavors Madevir", blanks: 4, maxLen: 800 });
  await w.waitForTimeout(400);
  ok("fonts Noto Serif Thai loaded (names SemiBold, text Regular)", await w.evaluate(async () => { await document.fonts.ready; return document.fonts.check('36px "Portkey"') && document.fonts.check('36px "Portkey Read"'); }));
  ok("paper image loaded", await w.evaluate(() => new Promise((r) => { const i = new Image(); i.onload = () => r(i.naturalWidth === 1970 && i.naturalHeight === 1630); i.onerror = () => r(false); i.src = "img/paper.webp"; })));
  ok("from = writer's own character name", (await w.textContent("#from")) === "Monela Bellavors Madevir");
  ok("shows blanks left", (await w.textContent("#left")).includes("4 ใบ"));
  ok("live Thai clock shown", /^\d\d:\d\d:\d\d \| \d\d\/\d\d\/\d{4}$/.test((await w.textContent("#time")).trim()));
  const box = await w.$eval("#wrap", (e) => { const r = e.getBoundingClientRect(); return { w: r.width, h: r.height, x: r.x, y: r.y }; });
  ok("letter fits on a 1080p screen", box.h <= 1080 && box.w <= 1920 && box.x >= 0 && box.y >= 0, JSON.stringify(box));
  await w.click("#body");
  await w.keyboard.type("ถึง Genevieve");
  await w.keyboard.press("Enter"); await w.keyboard.press("Enter");
  await w.keyboard.type("เราได้ยินมาว่าเธอถูกคัดเลือกเข้าบ้านแล้ว ยินดีด้วยนะ!");
  await w.keyboard.press("Enter");
  await w.keyboard.type("คืนวันศุกร์นี้มีงานเลี้ยงที่ห้องโถงใหญ่ หลังเลิกเรียนวิชาปรุงยา");
  await w.keyboard.press("Enter"); await w.keyboard.press("Enter");
  await w.keyboard.type("ด้วยความคิดถึง");
  const text = await w.evaluate(() => window.__pl.bodyText());
  ok("typed text keeps line breaks", text === "ถึง Genevieve\n\nเราได้ยินมาว่าเธอถูกคัดเลือกเข้าบ้านแล้ว ยินดีด้วยนะ!\nคืนวันศุกร์นี้มีงานเลี้ยงที่ห้องโถงใหญ่ หลังเลิกเรียนวิชาปรุงยา\n\nด้วยความคิดถึง", JSON.stringify(text));
  const hs = await w.$$eval("#body > div", (d) => d.map((x) => x.getBoundingClientRect().height));
  ok("blank lines are about half height", hs.length === 6 && hs[1] < hs[0] * 0.5 && hs[4] < hs[0] * 0.5, JSON.stringify(hs));
  ok("counter updates", (await w.textContent("#count")).startsWith(`${Array.from(text).length} / 800`), await w.textContent("#count"));
  // ส่งตอนยังไม่เลือกผู้รับ = เตือน ไม่ส่ง
  await w.click("#seal");
  ok("seal without recipient: warns, no send", (await sent(w, "send")).length === 0 && (await w.textContent("#note")).includes("ผู้รับ"));
  await w.click("#to"); await w.keyboard.type("Genev");
  await w.waitForTimeout(350);
  const finds = await sent(w, "find");
  ok("typing recipient asks server to find", finds.length >= 1 && finds[finds.length - 1].q === "Genev", JSON.stringify(finds));
  await emit(w, "pl:found", { q: "Genev", list: [{ cid: "202", name: "Genevieve Sinclair Delacroix", online: true }, { cid: "303", name: "Genevra Ollivander", online: false }] });
  await w.waitForTimeout(100);
  ok("dropdown shows names + online", (await w.isVisible("#dd")) && (await w.textContent("#dd")).includes("● ออนไลน์"));
  await shot(w, "1-write.png");
  await w.click('#dd [data-i="0"]');
  ok("picked recipient fills the box", (await w.inputValue("#to")) === "Genevieve Sinclair Delacroix" && !(await w.isVisible("#dd")));
  await w.click("#seal");
  const s = await sent(w, "send");
  ok("seal sends {to, body}", s.length === 1 && s[0].to === "202" && s[0].body === text, JSON.stringify(s));
  await w.click("#seal");
  ok("double click does not send twice", (await sent(w, "send")).length === 1);
  await emit(w, "pl:result", { ok: true, msg: "ส่งจดหมายถึง Genevieve Sinclair Delacroix แล้ว" });
  await w.waitForTimeout(400);
  ok("sent stamp shows", await w.$eval("#stamp", (e) => e.classList.contains("show")));
  await shot(w, "2-sent.png");
  await w.waitForTimeout(1300);
  ok("closes itself after sending", (await sent(w, "close")).length === 1);
  // ส่งไม่ผ่าน = เขียนต่อได้
  await emit(w, "pl:write", { me: "Monela Bellavors Madevir", blanks: 1, maxLen: 800 });
  await w.click("#body"); await w.keyboard.type("hi");
  await w.click("#to"); await w.keyboard.type("Gen"); await w.waitForTimeout(300);
  await emit(w, "pl:found", { q: "Gen", list: [{ cid: "202", name: "Genevieve Sinclair Delacroix", online: false }] });
  await w.keyboard.press("Enter");
  await w.click("#seal");
  await emit(w, "pl:result", { ok: false, msg: "รออีก 3 วินาทีค่อยส่งฉบับต่อไป" });
  await w.waitForTimeout(150);
  ok("failed send shows reason and allows retry", (await w.textContent("#note")).includes("รออีก") && !(await w.evaluate(() => window.__pl.state().sending)));
  await w.keyboard.press("Escape");
  ok("Esc closes", (await sent(w, "close")).length >= 2);
  await w.evaluate(() => { document.execCommand && 0; });

  // ---------------- หน้าอ่าน ----------------
  const r = await open(path.join(ROOT, "ui", "letter.html"));
  await emit(r, "pl:read", { letter: { id: "abc123", fromName: "Monela Bellavors Madevir", toName: "Genevieve Sinclair Delacroix", body: text, time: "21:15:08 | 20/12/2026" } });
  await r.waitForTimeout(400);
  ok("read: from/to/time", (await r.textContent("#from")) === "Monela Bellavors Madevir" && (await r.textContent("#to-name")) === "Genevieve Sinclair Delacroix" && (await r.textContent("#time")) === "21:15:08 | 20/12/2026");
  ok("read: cannot edit, no seal / recipient box", (await r.getAttribute("#body", "contenteditable")) === "false" && !(await r.isVisible("#seal")) && !(await r.isVisible("#to")));
  ok("read: body shown with half blank lines", (await r.$$eval("#body > div.e", (d) => d.length)) === 2);
  await r.evaluate(() => { document.getElementById("body").innerHTML += ""; });
  await emit(r, "pl:read", { letter: { id: "x2", fromName: "<b>x</b>", toName: "y", body: "<img src=x onerror=alert(1)>", time: "" } });
  ok("read: text is escaped (no html from letters)", (await r.$$("#body img")).length === 0 && (await r.textContent("#from")) === "<b>x</b>");
  await emit(r, "pl:read", { letter: { id: "abc123", fromName: "Monela Bellavors Madevir", toName: "Genevieve Sinclair Delacroix", body: text, time: "21:15:08 | 20/12/2026" } });
  await shot(r, "3-read.png");
  { const LB = "ถึง Genevieve\n\nเมื่อวานฉันเดินผ่านห้องสมุดแล้วเห็นหนังสือเล่มที่เธออยากอ่านวางอยู่บนชั้นบนสุด ฉันเลยยืมมาให้แล้วนะ เมื่อวานฉันเดินผ่านห้องสมุดแล้วเห็นหนังสือเล่มที่เธออยากอ่านวางอยู่บนชั้นบนสุด ฉันเลยยืมมาให้แล้วนะ เมื่อวานฉันเดินผ่านห้องสมุดแล้วเห็นหนังสือเล่มที่เธออยากอ่านวางอยู่บนชั้นบนสุด ฉันเลยยืมมาให้แล้วนะ เมื่อวานฉันเดินผ่านห้องสมุดแล้วเห็นหนังสือเล่มที่เธออยากอ่านวางอยู่บนชั้นบนสุด ฉันเลยยืมมาให้แล้วนะ เมื่อวานฉันเดินผ่านห้องสมุดแล้วเห็นหนังสือเล่มที่เธออยากอ่านวางอยู่บนชั้นบนสุด ฉันเลยยืมมาให้แล้วนะ \n\nส่วนเรื่องงานเลี้ยงคืนวันศุกร์ อย่าลืมแต่งตัวสวยๆ มาด้วยล่ะ ทุกคนรออยู่ ส่วนเรื่องงานเลี้ยงคืนวันศุกร์ อย่าลืมแต่งตัวสวยๆ มาด้วยล่ะ ทุกคนรออยู่ ส่วนเรื่องงานเลี้ยงคืนวันศุกร์ อย่าลืมแต่งตัวสวยๆ มาด้วยล่ะ ทุกคนรออยู่ ส่วนเรื่องงานเลี้ยงคืนวันศุกร์ อย่าลืมแต่งตัวสวยๆ มาด้วยล่ะ ทุกคนรออยู่ \n\nด้วยความคิดถึง".slice(0, 800);
    await emit(r, "pl:read", { letter: { id: "lg", fromName: "Monela Bellavors Madevir", toName: "Genevieve Sinclair Delacroix", body: LB, time: "21:15:08 | 20/12/2026" } });
    await r.waitForTimeout(200);
    ok("long letter: scrolls inside the box, bottom fades", await r.$eval("#body", (b) => b.scrollHeight > b.clientHeight && b.classList.contains("more-down") && !b.classList.contains("more-up")));
    await shot(r, "5-read-long.png");
    await r.$eval("#body", (b) => { b.scrollTop = b.scrollHeight; }); await r.waitForTimeout(150);
    ok("long letter: at the end the top fades instead", await r.$eval("#body", (b) => b.classList.contains("more-up") && !b.classList.contains("more-down")));
    await shot(r, "6-read-long-end.png");
    await emit(r, "pl:read", { letter: { id: "abc123", fromName: "Monela Bellavors Madevir", toName: "Genevieve Sinclair Delacroix", body: text, time: "21:15:08 | 20/12/2026" } }); }
  await r.click("#discard");
  ok("discard needs a second click", (await sent(r, "discard")).length === 0);
  await r.click("#discard");
  const dd = await sent(r, "discard");
  ok("second click discards that letter", dd.length === 1 && dd[0].id === "abc123");

  // ---------------- นกฮูก ----------------
  const o = await open(path.join(ROOT, "ui", "owl.html"));
  await emit(o, "pl:owl", { count: 1, from: "Monela Bellavors Madevir" });
  await o.waitForTimeout(700);
  ok("owl visible with sender", (await o.$eval("#owl", (e) => getComputedStyle(e).opacity)) === "1" && (await o.textContent("#f")).includes("Monela"));
  ok("owl says press G", (await o.textContent("#owl")).includes("กดเพื่อรับจดหมาย"));
  const ob = await o.$eval("#owl", (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; });
  ok("v1.3.0 owl small, top-left above the chat", ob.w < 300 && ob.h < 260 && ob.l < 60 && ob.t < 80, JSON.stringify(ob));
  ok("owl picture loaded", await o.$eval("#owl img", (i) => i.complete && i.naturalWidth > 0));
  await shot(o, "4-owl.png");
  await emit(o, "pl:owl", { count: 3, from: "Genevra Ollivander" });
  ok("owl counts many letters", (await o.textContent("#t")).includes("3 ฉบับ"));
  await emit(o, "pl:owl", { count: 0, from: "" });
  await o.waitForTimeout(600);
  ok("owl hides when claimed", (await o.$eval("#owl", (e) => getComputedStyle(e).opacity)) === "0");

  // ---------------- ช่องจดหมายในหน้ากระเป๋าจริง ----------------
  const g = await open(path.join(BAG, "ui", "bag.html"), 1600, 900);
  await emit(g, "pk:boot", { closeKey: "f5", openAnim: false, pos: null });
  const IMG = "file://" + path.join(ROOT, "ui", "img");
  const items = [
    { id: "paper1", count: 3, label: "จดหมาย", icon: "✉️", image: `${IMG}/letter-sealed.webp`, desc: "", weight: 0, max: 20, category: "other", cmds: [{ key: "x:letter:write", name: "เขียนจดหมาย" }], usable: true, fav: false, hot: -1 },
    { id: "v:letter:aaa", count: 1, label: "จดหมายที่ยังไม่เปิด จาก Monela Bellavors Madevir", icon: "✉️", image: `${IMG}/letter-sealed.webp`, desc: "ส่งเมื่อ 21:15:08 | 20/12/2026", weight: 0, max: 1, category: "other", cmds: [{ key: "v:read", name: "อ่าน" }], usable: false, fav: false, hot: -1, virtual: true },
    { id: "v:letter:bbb", count: 1, label: "จดหมายที่เปิดแล้ว จาก Genevra Ollivander", icon: "✉️", image: `${IMG}/letter-open.webp`, desc: "", weight: 0, max: 1, category: "other", cmds: [{ key: "v:read", name: "อ่าน" }], usable: false, fav: false, hot: -1, virtual: true },
  ];
  await emit(g, "pk:data", { sid: 1, name: "P", money: 100, currency: "ซิกเกิล", weight: 0, maxWeight: 100, galleon: 0, house: "gryffindor", categories: [{ id: "other", label: "อื่น ๆ" }], hot: [], look: { itemDrag: true }, custom: false, items });
  await g.waitForTimeout(600);
  ok("bag: each letter is its own slot", (await g.$$('.cell[data-item^="v:letter:"]')).length === 2);
  ok("bag: letter slot has no count badge", (await g.$$('.cell[data-item="v:letter:aaa"] .q')).length === 0);
  ok("bag: letter pictures load", await g.$$eval('.cell[data-item^="v:letter:"] img', (x) => x.length === 2 && x.every((i) => i.complete && i.naturalWidth > 0)));
  const cell = await g.$('.cell[data-item="v:letter:aaa"]'); const bx = await cell.boundingBox();
  await g.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2);
  await g.waitForTimeout(150);
  ok("bag: detail shows sender name", (await g.textContent("#detail")).includes("จดหมายที่ยังไม่เปิด จาก Monela Bellavors Madevir"));
  await g.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2, { button: "right" });
  const menu = await g.$$eval("#ctx button", (x) => x.map((y) => y.textContent.trim()));
  ok("bag: letter right-click = อ่าน + ไอเท็มโปรด (no give / drop / hotbar) · Portkey_Bag 2.8.0", JSON.stringify(menu) === JSON.stringify(["อ่าน", "ไอเท็มโปรด"]), JSON.stringify(menu));
  await shot(g, "5-bag.png");
  await g.click('#ctx button[data-cmd="v:read"]');
  const used = await g.evaluate(() => window.__sent.filter((x) => x[0] === "pk:use").map((x) => x[1]));
  ok("bag: อ่าน sends use with the letter id", used.length === 1 && used[0].itemId === "v:letter:aaa" && used[0].cmd === "v:read", JSON.stringify(used));
  const pc = await g.$('.cell[data-item="paper1"]'); const pb = await pc.boundingBox();
  await g.mouse.click(pb.x + pb.width / 2, pb.y + pb.height / 2, { button: "right" });
  const menu2 = await g.$$eval("#ctx button", (x) => x.map((y) => y.textContent.trim()));
  ok("bag: blank letter menu has เขียนจดหมาย + normal buttons", menu2[0] === "เขียนจดหมาย" && menu2.some((m) => m.startsWith("ให้")) && menu2.some((m) => m.startsWith("ทิ้ง")), JSON.stringify(menu2));
  await g.mouse.click(5, 5);
  // Portkey_Bag 2.8.0 ลากช่องจดหมายย้ายได้
  await g.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await g.mouse.down(); await g.mouse.move(bx.x + 200, bx.y + 10, { steps: 5 }); await g.mouse.up();
  ok("bag: letter slot can be dragged (Portkey_Bag 2.8.0)", (await g.evaluate(() => window.__sent.filter((x) => x[0] === "pk:move" && x[1].itemId === "v:letter:aaa").length)) === 1, await g.evaluate(() => window.__sent.filter((x) => x[0] === "pk:move")));

  ok("no page errors", errs.length === 0, errs.join(" | "));
  console.log(`${pass}/${pass + fail} passed`);
  await b.close();
  if (fail) process.exit(1);
})();
