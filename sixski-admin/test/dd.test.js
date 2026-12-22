// เทส dropdown วาดเอง (v1.9.13) · node sixski-admin/test/dd.test.js [ภาพ.png]
const { chromium } = require("playwright");
const path = require("path");
(async () => {
  let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i || ""); } };
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; if (d) window.sent.push(d); }; });
  await page.goto("file://" + path.join(__dirname, "..", "ui", "index.html"));
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent("ui:boot", { detail: { pos: null, perms: {}, head: true, me: { name: "A", id: "1" }, state: {}, players: [], exts: [{ id: "tst", name: "เทส" }] } }));
  });
  // หน้าเสริมแบบร้านค้า: select สินค้า (ยาว) + select สั้น
  await page.evaluate(() => {
    window.got = [];
    const items = Array.from({ length: 30 }, (_, i) => [`it${i}`, i === 7 ? "🥟 กะหรี่ปั๊บ (rice)" : `ไอเท็ม ${i}`]);
    window.SX.registerPage("tst", {
      render: () => `<select id="long" data-x="1">${items.map(([v, l]) => `<option value="${v}" ${v === "it0" ? "selected" : ""}>${l}</option>`).join("")}</select>
        <select id="short"><option value="a">เอ</option><option value="b" disabled>บี</option><option value="c">ซี</option></select>
        <select id="dis" disabled><option>x</option></select>`,
      change(e) { window.got.push([e.target.id, e.target.value]); return true; },
    });
    window.SX.S.page = "tst"; window.SX.renderAll();
  });
  ok("ext page rendered", await page.$("#content #long") !== null, await page.$eval("#content", (c) => c.innerHTML.slice(0, 200)));
  await page.click("#long");
  ok("click opens custom list", await page.$(".dd-box") !== null);
  ok("long list has search box focused", await page.evaluate(() => document.activeElement && document.activeElement.classList.contains("dd-search")));
  ok("list shows all 30", (await page.$$(".dd-item")).length === 30);
  ok("current marked", (await page.$eval(".dd-item.on", (d) => d.textContent)) === "ไอเท็ม 0");
  const pos = await page.evaluate(() => { const s = document.getElementById("long").getBoundingClientRect(), x = document.querySelector(".dd-box").getBoundingClientRect(); return { s: [s.left, s.bottom], x: [x.left, x.top] }; });
  ok("list sits under the select", Math.abs(pos.s[0] - pos.x[0]) < 3 && Math.abs(pos.s[1] + 2 - pos.x[1]) < 3, JSON.stringify(pos));
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  await page.keyboard.type("กะหรี่");
  ok("search filters", (await page.$$eval(".dd-item", (a) => a.map((d) => d.textContent))).join() === "🥟 กะหรี่ปั๊บ (rice)");
  await page.click(".dd-item");
  ok("pick closes list", await page.$(".dd-box") === null);
  ok("select value changed", (await page.$eval("#long", (s) => s.value)) === "it7");
  ok("page got change event", JSON.stringify(await page.evaluate(() => window.got)) === JSON.stringify([["long", "it7"]]));
  // สั้น: ไม่มีช่องค้นหา, ข้ามตัวที่ปิด
  await page.click("#short");
  ok("short list no search", await page.$(".dd-search") === null && (await page.$$(".dd-item")).length === 3);
  await page.click(".dd-item.off");
  ok("disabled option not picked, list stays open", (await page.$eval("#short", (s) => s.value)) === "a" && await page.$(".dd-box") !== null);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  ok("keyboard skips disabled + Enter picks", (await page.$eval("#short", (s) => s.value)) === "c" && await page.$(".dd-box") === null);
  // Esc ปิดรายการ ไม่ปิดเมนู
  await page.click("#short");
  await page.keyboard.press("Escape");
  ok("Esc closes list only", await page.$(".dd-box") === null && !(await page.evaluate(() => window.sent.some((x) => x.action === "close"))));
  // คลิกที่อื่นปิด / คลิกซ้ำปิด
  await page.click("#short"); await page.mouse.click(1500, 850);
  ok("click outside closes", await page.$(".dd-box") === null);
  await page.click("#short"); await page.click("#short");
  ok("click select again closes", await page.$(".dd-box") === null);
  await page.click("#dis", { force: true });
  ok("disabled select stays closed", await page.$(".dd-box") === null);
  // ซูม 80%: รายการยังอยู่ใต้ช่องและหดตาม
  await page.click("#btn-zoom-out"); await page.click("#btn-zoom-out");
  await page.click("#long");
  const pz = await page.evaluate(() => { const s = document.getElementById("long").getBoundingClientRect(), x = document.querySelector(".dd-box").getBoundingClientRect(); return { s: [s.left, s.bottom, s.width], x: [x.left, x.top, x.width] }; });
  ok("zoomed: list under select, width matches", Math.abs(pz.s[0] - pz.x[0]) < 3 && Math.abs(pz.s[1] + 2 - pz.x[1]) < 3 && pz.x[2] >= pz.s[2] - 2, JSON.stringify(pz));
  ok("list fits on screen", await page.$eval(".dd-box", (x) => { const r = x.getBoundingClientRect(); return r.bottom <= innerHeight + 1 && r.top >= 0; }));
  // v1.11.12 หน้าวาดใหม่ระหว่างเปิด -> ยังเปิดอยู่ (ผูกกับช่องใหม่ id เดียวกัน)
  await page.evaluate(() => window.SX.renderAll());
  await page.waitForTimeout(400);
  ok("re-render keeps list open", await page.$(".dd-box") !== null);
  await page.evaluate(() => window.SXdd.close());
  // ดูในมุมมองยศ: เปิดไม่ได้
  await page.evaluate(() => { window.SX.S.viewAs = { name: "x" }; });
  await page.click("#short");
  ok("view-only mode: no list", await page.$(".dd-box") === null);
  ok("no page errors", errs.length === 0, errs.join(" | "));
  console.log(`\n${pass} passed, ${fail} failed`);
  await b.close(); process.exit(fail ? 1 : 0);
})();
