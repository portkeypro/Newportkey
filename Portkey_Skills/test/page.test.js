// v1.23.0 หน้าสกิลในเมนูแอดมินจริง (ข้อมูลจากเซิร์ฟจำลอง) · รัน: NODE_PATH=$(npm root -g) node Portkey_Skills/test/page.test.js [โฟลเดอร์รูป]
const { chromium } = require("playwright"), path = require("path"), fs = require("fs"), os = require("os"), { execFileSync } = require("child_process");
(async () => {
  let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i === undefined ? "" : JSON.stringify(i)); } };
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "skp-")), "s.json"); execFileSync(process.execPath, [path.join(__dirname, "server.test.js"), f]);
  const X = JSON.parse(fs.readFileSync(f, "utf8")), ui = path.join(__dirname, "..", "ui"), img = (k, x) => { x.img = "file://" + path.join(ui, "img", `${k}_${x.key}.png`); return x; };
  X.spells.forEach((s) => img("spell", s)); X.talents.forEach((t) => img("talent", t));
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1300, height: 900 }, deviceScaleFactor: process.argv[2] ? 2 : 1 });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.PKBagImg = (v) => v; window.callEvent = (n, p) => { if (p) window.sent.push(JSON.parse(p)); }; });
  await page.goto("file://" + path.join(__dirname, "..", "..", "sixski-admin", "ui", "index.html"));
  const fire = (n, d) => page.evaluate(([a, x]) => window.dispatchEvent(new CustomEvent(a, { detail: x })), [n, d]), last = () => page.evaluate(() => window.sent.filter((x) => x.action === "xAct").pop());
  await fire("ui:boot", { head: true, perms: {}, me: { name: "A", id: "1" }, state: {}, players: [], exts: [{ id: "skills", name: "สกิล", script: "file://" + path.join(ui, "admin-page.js"), style: "file://" + path.join(ui, "admin-page.css") }], menu: { items: [{ id: "skills", kind: "page", page: "skills", name: "สกิล", ranks: [] }] } });
  await page.waitForTimeout(300); await page.evaluate(() => go("skills"));
  const data = (d) => page.evaluate((x) => { S.extData = S.extData || {}; window.dispatchEvent(new CustomEvent("ui:ext", { detail: x })); window.dispatchEvent(new CustomEvent("ui:data", { detail: { kind: "ext", data: x } })); }, { ext: "skills", id: "skills", data: d });
  await data(X); if (/กำลังโหลด/.test(await page.$eval("#content", (e) => e.textContent))) { console.log("data event name?"); process.exit(1); }
  const shot = async (n) => { if (!process.argv[2]) return; for (const on of [false, true]) { await fire("ui:dark", { on }); await page.waitForTimeout(150); await page.screenshot({ path: path.join(process.argv[2], `skill-real-${n}-${on ? "dark" : "light"}.png`), clip: { x: 190, y: 100, width: 920, height: 680 } }); } await fire("ui:dark", { on: false }); };
  const set = async (sel, v) => { await page.fill(sel, String(v)); await page.press(sel, "Enter"); };
  ok("three tabs", (await page.$$("[data-sktab]")).length === 3); await set("#sk-num-y1Cap", 30); ok("setting sent", JSON.stringify(await last()) === '{"action":"xAct","ext":"skills","t":"num","data":{"key":"y1Cap","value":"30"}}', await last()); await shot("set");
  await page.click('[data-sktab="spell"]'); const n = [];
  for (let i = 0; i < 4; i++) { await page.click(`[data-sk="sg"][data-k="${i}"]`); n.push((await page.$$("[data-tip]")).length); ok(`spell group ${i}: no cut names, no overflow, pictures load`, await page.$eval("#content", (c) => c.scrollWidth <= c.clientWidth + 1 && [...c.querySelectorAll(".nm")].every((x) => x.scrollWidth <= x.clientWidth + 1)) && await page.$$eval("[data-tip] img", (l) => Promise.all(l.map((x) => x.decode().then(() => true, () => false))).then((r) => r.every(Boolean)))); await shot(`spell${i}`); }
  ok("6 / 8 / 8 / 11 spells", n.join() === "6,8,8,11", n);
  await page.click('[data-sk="sg"][data-k="2"]'); ok("blank shows the central cost", (await page.$eval("#sk-smana-expelliarmus", (e) => e.value + "|" + e.placeholder)) === "|5"); ok("own cost shown", (await page.inputValue("#sk-smana-avada")) === "40");
  await set("#sk-smana-expelliarmus", 6); ok("mana sent", (await last()).t === "spellMana" && (await last()).data.value === "6"); await set("#sk-smana-avada", ""); ok("blank sent = central", (await last()).data.key === "avada" && (await last()).data.value === "");
  const c = await page.evaluate(() => window.sent.length); await set("#sk-smana-crucio", "x"); ok("letters refused", (await page.evaluate(() => window.sent.length)) === c);
  await page.click('[data-sk="year"][data-k="accio"]', { timeout: 300 }).catch(() => {}); await page.click('[data-sk="year"][data-k="crucio"]'); ok("year sent", (await last()).t === "year" && (await last()).data.y1 === true);
  await page.click('[data-sk="starter"][data-k="crucio"]'); ok("starter sent", (await last()).t === "starter" && (await last()).data.on === true);
  await page.hover('[data-tip="spell|bombarda"] .nm'); ok("hover card", await page.$eval(".sk-tip", (t) => t.style.display === "flex" && /Bombarda.*ระเบิด.*ปี 2-7.*มานา 12/.test(t.textContent) && t.querySelector("img").offsetWidth === 84)); await shot("hover"); await page.hover("#page-title"); ok("card goes away", await page.$eval(".sk-tip", (t) => t.style.display === "none"));
  await page.click('[data-sk="rec"]'); ok("recommend list", /Crucio: มานา/.test(await page.$eval("#sheet-box", (e) => e.textContent))); await shot("rec"); await page.click("#sheet-box [data-ok]"); ok("recommend sent", (await last()).t === "recommend" && (await last()).data.tab === "spell" && (await last()).data.keys.includes("m:crucio"), await last());
  await page.click('[data-sktab="talent"]'); const m = []; for (const k of ["core", "spells", "room", "stealth", "dark"]) { await page.click(`[data-sk="tg"][data-k="${k}"]`); m.push((await page.$$("[data-tip]")).length); ok(`talent ${k}: no cut names`, await page.$eval("#content", (e) => e.scrollWidth <= e.clientWidth + 1 && [...e.querySelectorAll(".nm")].every((x) => x.scrollWidth <= x.clientWidth + 1))); if (k === "core") await shot("talent"); }
  ok("17 / 10 / 8 / 4 / 10 talents", m.join() === "17,10,8,4,10", m);
  await page.click('[data-sk="tg"][data-k="core"]'); await set("#sk-tlv-swift", 8); ok("level sent", (await last()).t === "talentLv"); await set("#sk-tmana-swift", 2); ok("talent mana sent", (await last()).t === "talentMana");
  await data({ ...X, head: false }); ok("year locked unless Head_Admin", await page.$$eval('[data-sk="year"]', (l) => l.every((x) => x.disabled)));
  await data({ ...X, perms: { skillsGrant: true } }); ok("without the settings permission: pointer to the player page", /หน้าผู้เล่น/.test(await page.$eval("#content", (e) => e.textContent)));
  ok("no page errors", !errs.length, errs); await b.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
