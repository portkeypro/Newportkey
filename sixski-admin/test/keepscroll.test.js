// เทส v1.12.1: หน้าวาดใหม่แล้วกล่องที่เลื่อนได้ไม่เด้งขึ้นบน · ข้อมูลซ้ำไม่วาดหน้าใหม่ · node sixski-admin/test/keepscroll.test.js
const { chromium } = require("playwright");
const path = require("path");
(async () => {
  let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i || ""); } };
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1400, height: 800 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; if (d) window.sent.push(d); }; });
  await page.goto("file://" + path.join(__dirname, "..", "ui", "index.html"));
  const fire = (name, d) => page.evaluate(([n, x]) => window.dispatchEvent(new CustomEvent(n, { detail: x })), [name, d]);
  await fire("ui:boot", { head: true, perms: {}, me: { name: "Boss", id: "1" }, state: {}, players: [], exts: [{ id: "bag", script: "", style: "" }], menu: { items: [{ id: "self", kind: "page", page: "self", name: "คำสั่งตัวเอง", ranks: [] }, { id: "bag", kind: "page", page: "bag", name: "ไอเท็ม", ranks: [] }], shortcuts: {} } });
  // หน้าเสริมแบบกระเป๋า: กล่องเลื่อนได้ข้างใน
  await page.evaluate(() => {
    window.draws = 0;
    SX.registerPage("bag", { render() { window.draws++; return `<div class="box"><div class="gal wgal" style="max-height:200px;overflow:auto">${Array.from({ length: 80 }, (_, i) => `<div style="height:40px">รูป ${i}</div>`).join("")}</div></div>`; } });
    go("bag");
  });
  await page.$eval(".wgal", (e) => { e.scrollTop = 900; });
  await page.evaluate(() => renderAll());
  ok("inner box keeps scroll after redraw", (await page.$eval(".wgal", (e) => e.scrollTop)) === 900, await page.$eval(".wgal", (e) => e.scrollTop));
  await page.evaluate(() => go("self"));
  await page.evaluate(() => go("bag"));
  ok("new page visit starts at top", (await page.$eval(".wgal", (e) => e.scrollTop)) === 0);
  // ข้อมูลซ้ำ
  const n0 = await page.evaluate(() => window.draws);
  const P = { perms: {}, head: true, lv: 0, rank: null };
  await fire("ui:perms", P); const n1 = await page.evaluate(() => window.draws);
  await fire("ui:perms", P); await fire("ui:perms", P);
  ok("same perms again: no redraw", (await page.evaluate(() => window.draws)) === n1, `${n0} ${n1} ${await page.evaluate(() => window.draws)}`);
  await fire("ui:perms", { ...P, lv: 1 });
  ok("changed perms: redraw", (await page.evaluate(() => window.draws)) > n1);
  const n2 = await page.evaluate(() => window.draws);
  await fire("ui:playersList", [{ id: "1", nickname: "A" }]); await fire("ui:playersList", [{ id: "1", nickname: "A" }]);
  ok("same player list twice: one redraw", (await page.evaluate(() => window.draws)) === n2 + 1);
  await fire("ui:exts", [{ id: "bag", script: "", style: "" }]); const n3 = await page.evaluate(() => window.draws);
  await fire("ui:exts", [{ id: "bag", script: "", style: "" }]);
  ok("same exts: no redraw", (await page.evaluate(() => window.draws)) === n3);
  await fire("ui:boot", { head: true, perms: {}, me: { name: "Boss", id: "1" }, state: {}, players: [], exts: [{ id: "bag" }] });
  const n4 = await page.evaluate(() => window.draws);
  await fire("ui:perms", P);
  ok("after reopen, first push draws again", (await page.evaluate(() => window.draws)) > n4);
  ok("no page errors", errs.length === 0, errs.join(" | "));
  await b.close();
  console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
