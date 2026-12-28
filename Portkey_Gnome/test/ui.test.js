// เทสหน้า โนม ในเมนู ADMIN จริง + แผงปักจุดและเสียง · รัน: node Portkey_Gnome/test/ui.test.js (SHOT=ไฟล์ = เก็บภาพ)
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const REPO = path.join(__dirname, "..", "..");
const ALL = [["pie", "พายฟักทอง", "🥧", "food"], ["candy", "ลูกอม", "🍬", "food"], ["wand", "ไม้กายสิทธิ์", "🪄", "other"]].map(([id, label, icon, cat]) => ({ id, label, icon, image: "", cat }));
const gd = (id, o) => ({ id, name: "สวนบ้านวีสลีย์", on: true, corners: 6, holes: 5, min: 10, max: 15, respMin: 10, respMax: 30, chance: 20, cry: "own", bag: true, mound: true, flat: false, items: [ALL[0]], ...o });
const st = (list, o) => ({ list, hasBag: true, all: null, cats: null, cries: [["own", "เสียงที่ส่งมา"], ["mandrake", "ถอนแมนเดรก"], ["scream", "แมนเดรกกรีดร้อง"], ["niffler", "นิฟเฟลอร์ร้องแหลม"], ["caught", "นิฟเฟลอร์โดนจับ"], ["squirrel", "กระรอกร้อง"], ["off", "ไม่มีเสียง"]], ...o });
const TYPES = { ".css": "text/css", ".html": "text/html", ".js": "application/javascript" };
(async () => {
  let pass = 0, fail = 0;
  const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i === undefined ? "" : JSON.stringify(i)); } };
  const b = await chromium.launch(), page = await b.newPage({ deviceScaleFactor: 2, viewport: { width: 1500, height: 1000 } }), errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  await page.route("http://sx.test/**", (route) => {
    const u = new URL(route.request().url()).pathname, f = u.startsWith("/Portkey_Gnome/") ? path.join(REPO, u) : path.join(REPO, "sixski-admin", u);
    return fs.existsSync(f) ? route.fulfill({ body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] || "application/octet-stream" }) : route.fulfill({ status: 404, body: "" });
  });
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, d) => window.sent.push([n, typeof d === "string" ? JSON.parse(d || "null") : d]); });
  await page.goto("http://sx.test/ui/index.html");
  const fire = (n, d) => page.evaluate(([k, x]) => window.dispatchEvent(new CustomEvent(k, { detail: x })), [n, d]);
  await fire("ui:boot", { head: true, perms: {}, me: { name: "Boss", id: "1" }, state: {}, players: [], exts: [{ id: "gnome", script: "/Portkey_Gnome/ui/admin-page.js", style: "/Portkey_Gnome/ui/admin-page.css" }], menu: { items: [{ id: "gnome", kind: "page", page: "gnome", name: "โนม", ranks: [] }] } });
  await page.waitForTimeout(500); await page.evaluate(() => go("gnome"));
  const data = (d) => fire("ui:data", { kind: "ext", data: { id: "gnome", data: d } }), text = () => page.$eval("#content", (e) => e.innerText), last = () => page.evaluate(() => JSON.stringify(window.sent.at(-1)));
  const shot = async (n) => {
    if (!process.env.SHOT) return;
    for (const dark of [false, true]) { await page.evaluate((d) => { if (!!win.dark !== d) document.getElementById("btn-dark").click(); }, dark); await page.waitForTimeout(150); await (await page.$("#win, .win, body")).screenshot({ path: `${process.env.SHOT}-${n}-${dark ? "dark" : "light"}.png` }); }
    await page.evaluate(() => { if (win.dark) document.getElementById("btn-dark").click(); });
  };
  let t, s;
  await data(st([])); t = await text(); ok("ยังไม่มีสวน", /ยังไม่มีสวนโนม/.test(t), t);
  await page.click("[data-gn='add']"); await page.fill("#ask-in", "สวน <b>ใหม่</b>"); await page.click("#sheet [data-ok]"); s = await last(); const id = (/"id":"(gd[a-z0-9]{4,20})"/.exec(s) || [])[1]; ok("เพิ่มสวน", !!id && /"add"/.test(s), s);
  await data(st([gd("gdaaaa1"), gd(id, { name: "สวน <b>ใหม่</b>", items: [], on: false, flat: true, corners: 4 })])); t = await text(); ok("สร้างเสร็จเปิดสวนใหม่ · ชื่อไม่กลายเป็น HTML", /4 มุม/.test(t) && t.includes("สวน <b>ใหม่</b> (ปิด)") && /วัดพื้นไม่ได้/.test(t), t);
  await page.click("[data-gn='sel'][data-id='gdaaaa1']"); t = await text(); ok("สลับสวน", /6 มุม · 5 รู/.test(t) && /พายฟักทอง/.test(t), t); await shot("page");
  await page.click("[data-gn='edit']"); s = await last(); ok("ปรับในเกม", /"edit"/.test(s) && /gdaaaa1/.test(s), s);
  await page.fill("#gnm-max", "18"); await page.evaluate(() => document.activeElement.blur()); s = await last(); ok("จำนวนโนม", /"k":"max"/.test(s) && /"v":"18"/.test(s), s);
  await page.click("[data-gn='cry'][data-k='niffler']"); s = await last(); ok("เลือกเสียงร้อง", /"cry"/.test(s) && /niffler/.test(s), s);
  await page.click("[data-gn='sw'][data-k='bag']"); s = await last(); ok("สวิตช์เก็บเข้ากระเป๋า", /"k":"bag"/.test(s) && /"v":false/.test(s), s);
  await page.click("[data-gn='items']"); s = await last(); ok("ขอรายการไอเทม", /"all":true/.test(s), s);
  await data(st([gd("gdaaaa1")], { all: ALL, cats: [{ id: "food", label: "อาหาร", icon: "🍎" }] })); ok("หน้าต่างเลือกของ", (await page.innerText("#gnm-done")) === "เสร็จ (1)"); await shot("items");
  await page.fill("#gnm-q", "ลูก"); ok("ค้นหา", (await page.$$("#gnm-grid .gi")).length === 1); await page.click("[data-pick='i:candy']"); s = await last(); ok("จิ้มรูป = ใส่", /"item":"candy"/.test(s) && /"on":true/.test(s) && (await page.innerText("#gnm-done")) === "เสร็จ (2)", s); await page.click("#gnm-done");
  await page.click("[data-gn='del']"); await page.click("#sheet [data-ok]"); s = await last(); ok("ลบสวน (ถามก่อน)", /"del"/.test(s), s);
  ok("หน้าไม่ล้นออกข้าง", await page.evaluate(() => { const c = document.getElementById("content"); return c.scrollWidth <= c.clientWidth + 1; })); ok("ไม่มี error", !errs.length, errs);

  const p2 = await b.newPage({ viewport: { width: 760, height: 420 }, deviceScaleFactor: 2 }); await p2.goto("file://" + path.join(REPO, "Portkey_Gnome/ui/garden.html")); await p2.evaluate(() => { document.body.style.background = "#6b7a5c"; });
  const set = (d) => p2.evaluate((x) => window.dispatchEvent(new CustomEvent("gn:set", { detail: x })), d);
  for (const [n, d, re] of [["corners", { pin: { name: "สวนบ้านวีสลีย์", corners: 5, holes: 0, closed: false }, dark: false }, /ปักมุมเขต · 5 มุม[\s\S]*บรรจบกัน/], ["holes", { pin: { name: "สวนบ้านวีสลีย์", corners: 6, holes: 3, closed: true }, dark: true }, /ปักรูโนม · 3 รู/]]) {
    await set(d); const x = await p2.innerText("body"); ok(`แผง ${n}`, re.test(x), x); if (process.env.SHOT) await p2.screenshot({ path: `${process.env.SHOT}-${n}.png` });
  }
  const played = await p2.evaluate(() => new Promise((res) => { const A = window.Audio; window.Audio = function (u) { const a = new A(u); a.addEventListener("loadedmetadata", () => res([a.volume, a.duration])); a.addEventListener("error", () => res("error")); return a; }; window.dispatchEvent(new CustomEvent("gn:cry", { detail: { who: 1, vols: [0.4], step: 60 } })); setTimeout(() => res("timeout"), 4000); }));
  ok("เสียงร้อง: ไฟล์เปิดได้ ดังตามที่สั่ง", Math.abs(played[0] - 0.4) < 0.01 && played[1] > 3 && played[1] < 4, played);
  const fade = await p2.evaluate(async () => { const A = window.Audio, all = []; window.Audio = function (u) { const a = new A(u); all.push(a); return a; }; window.dispatchEvent(new CustomEvent("gn:cry", { detail: { who: 1, vols: [0.8, 0.6, 0.4, 0.2, 0], step: 60 } })); const v = [all[0].volume]; for (let i = 0; i < 5; i++) { await new Promise((r) => setTimeout(r, 90)); v.push(all[0].volume); } return [v, all[0].paused]; });
  ok("ลอยออกไป: เบาลงแล้วหยุด", fade[0][0] > 0.7 && fade[0].every((x, i, l) => !i || x <= l[i - 1]) && fade[0].at(-1) < 0.3 && fade[1], fade);
  const loop = await p2.evaluate(async () => { const A = window.Audio, all = [], say = (d) => window.dispatchEvent(new CustomEvent("gn:cry", { detail: { who: 9, step: 60, ...d } })), nap = (ms) => new Promise((r) => setTimeout(r, ms)); window.Audio = function (u) { const a = new A(u); all.push(a); return a; };
    say({ vols: [0.8], loop: true }); await nap(150); say({ vols: [0.2], loop: true }); await nap(900); const one = [all.length, all[0].loop, all[0].paused, all[0].volume]; say({ off: true }); const off = all[0].paused; say({ vols: [0.5], loop: true }); await nap(2900); return [...one, off, all.length, all[1].paused]; });
  ok("ร้องวน: เสียงเดียว เลื่อนความดัง สั่งหยุดได้ และหยุดเองเมื่อเซิร์ฟเงียบ", loop[0] === 1 && loop[1] && !loop[2] && Math.abs(loop[3] - 0.2) < 0.05 && loop[4] && loop[5] === 2 && loop[6], loop);
  const walk = await p2.evaluate(() => new Promise((res) => { const A = window.Audio; window.Audio = function (u) { const a = new A(u); a.addEventListener("loadedmetadata", () => res([u, a.duration, a.loop])); a.addEventListener("error", () => res(["error"])); return a; }; window.dispatchEvent(new CustomEvent("gn:cry", { detail: { who: "g1", snd: "walk", vols: [0.4], step: 60 } })); setTimeout(() => res(["timeout"]), 4000); }));
  ok("เสียงตอนเดิน: ไฟล์เปิดได้ เล่นครั้งเดียว", walk[0] === "snd/walk.mp3" && walk[1] > 2 && walk[1] < 3 && !walk[2], walk);
  await set({}); ok("ไม่มีอะไร = ไม่เห็นอะไร", (await p2.innerText("body")).trim() === "");
  await b.close(); console.log(`${pass}/${pass + fail}`); process.exit(fail ? 1 : 0);
})();
