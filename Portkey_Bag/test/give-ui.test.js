// v2.35.0 หน้า แจกของ ในเมนู ADMIN จริง ต่อกับเซิร์ฟจำลองจริง (server/gifts.js) · node Portkey_Bag/test/give-ui.test.js [โฟลเดอร์ภาพ]
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const { boot } = require("./pack-world.js"), REPO = path.join(__dirname, "..", "..");
let pass = 0, fail = 0; const ok = (n, c, x) => { c ? pass++ : fail++; if (!c) console.log("FAIL", n, x === undefined ? "" : JSON.stringify(x)); };
(async () => {
  const lib = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "defaults", "items.json"), "utf8"));
  const S = boot({ items: lib }), G = S.R("gifts"); const H = S.R("host()"); H.charId = () => "5"; H.findPlayer = (s) => (Number(s) === 1 ? S.p : null);
  const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 820 }, deviceScaleFactor: process.argv[2] ? 2 : 1 });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.route("http://sx.test/**", (r) => { const u = new URL(r.request().url()), m = /^\/Portkey_Bag\/(.*)$/.exec(u.pathname), f = m ? path.join(REPO, "Portkey_Bag", m[1]) : path.join(REPO, "sixski-admin", u.pathname);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: "" }); return r.fulfill({ body: fs.readFileSync(f), contentType: { ".css": "text/css", ".html": "text/html", ".js": "application/javascript" }[path.extname(f)] || "application/octet-stream" }); });
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; if (d) window.sent.push(d); }; });
  await page.goto("http://sx.test/ui/index.html");
  const fire = (n, d) => page.evaluate(([n, x]) => window.dispatchEvent(new CustomEvent(n, { detail: x })), [n, d]);
  const P = [{ id: "1", nickname: "Ivy Willow", sub: "ivy.w", rank: "Head_Admin", color: "#b8860b", lv: 0 }, { id: "4", nickname: "Luna Hazel", sub: "lunahz", lv: 99 }, { id: "7", nickname: "Tom Ashford", sub: "tom_ash", lv: 99 }];
  const menu = { items: [["dash", "แดชบอร์ด"], ["players", "ผู้เล่น"], ["give", "แจกของ"]].map(([id, name]) => ({ id, kind: "page", page: id, name, ranks: [] })) };
  await fire("ui:boot", { pos: null, head: true, perms: {}, me: { name: "Ivy Willow", id: "1" }, state: {}, players: P, bans: 0, menu });
  await page.addStyleTag({ url: "http://sx.test/Portkey_Bag/ui/give.css" }); await page.addScriptTag({ url: "http://sx.test/Portkey_Bag/ui/give.js?v=t" });
  await page.waitForFunction(() => window.PKItemPick);
  const push = () => page.evaluate((d) => { S.extData.give = d; renderAll(); }, JSON.parse(JSON.stringify(G.state(S.p))));
  const run = async () => { const l = await page.evaluate(() => { const x = window.sent.filter((s) => s.action === "xAct" && s.ext === "give"); window.sent = []; return x; }); let r = null; for (const x of l) r = G.act(S.p, x.t, JSON.parse(JSON.stringify(x.data))); await push(); return r; };
  const txt = (s) => page.$eval(s, (e) => e.textContent), click = (k) => page.click(`[data-baggv="${k}"]`), up = () => page.evaluate(() => !document.getElementById("sheet").classList.contains("hidden"));
  const shot = async (n) => { if (!process.argv[2]) return; for (const dark of [0, 1]) { await page.evaluate((d) => { document.documentElement.dataset.dark = d ? "1" : "0"; }, dark); await page.waitForTimeout(250); await page.screenshot({ path: path.join(process.argv[2], `${n}-${dark ? "dark" : "light"}.png`) }); } await page.evaluate(() => { document.documentElement.dataset.dark = "0"; }); };
  await page.evaluate(() => { S.exts.give = true; go("give"); }); await push();
  ok("empty", /ยังไม่มีแพ็กเกจ/.test(await txt("#content")), await txt("#content"));
  await click("tab:codes"); await click("cnew"); ok("code needs a package first", !(await up())); await click("tab:packs");
  // สร้างแพ็กเกจ
  await click("new"); await page.click("#sheet [data-ok]"); ok("no name: stays open", await up());
  await page.fill('[data-baggv-f="name"]', "ของขวัญปีใหม่"); await page.click("#sheet [data-ok]"); ok("empty: stays open", await up());
  for (let i = 0; i < 3; i++) { await page.click('#sheet [data-baggv="add"]'); await page.click(`#bagpk .bagpk-it:not([disabled]) >> nth=${i * 2}`); }
  ok("typed name kept after adding", (await page.inputValue('[data-baggv-f="name"]')) === "ของขวัญปีใหม่" && (await page.$$(".baggv-its > div")).length === 3);
  await page.fill('[data-baggv-f="it1"]', "9999"); await page.click("#sheet [data-ok]"); ok("too many: refused", await up()); await page.fill('[data-baggv-f="it1"]', "2");
  await page.click('#sheet [data-baggv="icon:🧰"]'); await page.fill('[data-baggv-f="money"]', "1,500"); await shot("pack"); await page.click("#sheet [data-ok]");
  ok("created", /สร้าง/.test(await run()) && !(await up()) && /ของขวัญปีใหม่/.test(await txt("#baggv-body")) && /1,500/.test(await txt("#baggv-body")));
  const id = G.state(S.p).packs[0].id; ok("saved right", G.state(S.p).packs[0].money === 1500 && G.state(S.p).packs[0].icon === "🧰" && G.state(S.p).packs[0].items[1].n === 2, G.state(S.p).packs[0]);
  await click(`edit:${id}`); ok("edit prefilled", (await page.inputValue('[data-baggv-f="money"]')) === "1500"); await page.click('#sheet [data-baggv="rm:0"]'); await page.click("#sheet [data-ok]"); ok("edited", /บันทึก/.test(await run()) && G.state(S.p).packs[0].items.length === 2);
  // แจก
  await click(`send:${id}`); ok("button off until chosen", await page.$eval("#sheet [data-ok]", (e) => e.disabled)); await page.type('[data-baggv-f="q"]', "ivy"); ok("search keeps typing", (await page.inputValue('[data-baggv-f="q"]')) === "ivy" && (await page.$$(".baggv-who button")).length === 1);
  await page.click('#sheet [data-baggv="who:1"]'); await page.fill('[data-baggv-f="q"]', ""); await shot("send"); await page.click("#sheet [data-ok]"); ok("sent", /แล้ว 1 คน/.test(await run()) && /ส่งไปแล้ว 1/.test(await txt("#baggv-body"))); await shot("list");
  // ทั้งเซิร์ฟ
  await click("tab:all"); await click("asend"); ok("nothing chosen: refused", !(await up())); await click("aitem"); await page.click("#bagpk .bagpk-it >> nth=0"); await page.fill('[data-baggv-f="n"]', "1"); await click("awho:all"); await page.fill('[data-baggv-f="days"]', "3"); await click("asend"); await page.waitForTimeout(60);
  ok("asks first", /ทุกคนที่เข้าเกมภายใน 3 วัน/.test(await txt("#sheet-box"))); await page.click("#sheet [data-ok]"); ok("started", /เริ่มแจก/.test(await run()) && /ได้แล้ว 1 คน/.test(await txt("#content"))); await shot("all");
  await page.click('[data-baggv^="stop:"]'); await page.waitForTimeout(60); await page.click("#sheet [data-ok]"); ok("stopped", /หยุด/.test(await run()) && /จบแล้ว/.test(await txt("#content")));
  // โค้ด
  await click("tab:codes"); await click("cnew"); await page.click('#sheet [data-baggv="rnd"]'); ok("random code", /^[A-Z0-9]{10}$/.test(await page.inputValue('[data-baggv-f="code"]')));
  await page.fill('[data-baggv-f="code"]', "newyear2027"); await page.evaluate((v) => { const s = document.querySelector('#sheet select[data-baggv-f="pack"]'); s.value = v; s.dispatchEvent(new Event("change", { bubbles: true })); }, String(id));
  await page.click('#sheet [data-baggv="lim:1"]'); await page.click('#sheet [data-baggv="from:1"]'); await page.click('#sheet [data-baggv="to:1"]');
  await page.fill('[data-baggv-f="fd"]', "01/01/2030"); await page.fill('[data-baggv-f="td"]', "31/02/2030"); ok("31 Feb refused", /ไม่ถูกต้อง/.test(await txt("#baggv-sum"))); await page.click("#sheet [data-ok]"); ok("stays open", await up());
  await page.fill('[data-baggv-f="td"]', "07/01/2030"); ok("summary", /1 ม.ค. 00:00 ถึง 7 ม.ค. 23:59/.test(await txt("#baggv-sum")), await txt("#baggv-sum")); await shot("code"); await page.click("#sheet [data-ok]");
  ok("code saved", /สร้างโค้ด NEWYEAR2027/.test(await run())); const c = G.state(S.p).codes[0]; ok("Thai time, limit", c.from === Date.UTC(2029, 11, 31, 17) && c.to === Date.UTC(2030, 0, 7, 16, 59) && c.limit === 100 && c.once, c); await shot("codes");
  await click(`cedit:${c.id}`); ok("times prefilled", (await page.inputValue('[data-baggv-f="th"]')) === "23:59"); await page.click('#sheet [data-pick="del"]'); await page.waitForTimeout(60); ok("asks before delete", await up()); await page.click("#sheet [data-ok]"); ok("code deleted", /ลบโค้ด/.test(await run()) && !G.state(S.p).codes.length);
  await click("tab:packs"); await click(`edit:${id}`); await page.click('#sheet [data-pick="del"]'); await page.waitForTimeout(60); await page.click("#sheet [data-ok]"); ok("pack deleted", /ลบ/.test(await run()) && !G.state(S.p).packs.length);
  ok("no page errors", !errs.length, errs);
  console.log(`give-ui: ${pass}/${pass + fail} passed`); await b.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e.message); process.exit(1); });
