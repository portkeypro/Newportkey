// เทส v1.11.10: วาดหน้าใหม่ระหว่างพิมพ์ เคอร์เซอร์อยู่ที่เดิม ไม่เด้งไปท้ายช่อง · node sixski-admin/test/caret.test.js
const path = require("path");
(async () => {
  const { chromium } = require("playwright");
  let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i || ""); } };
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1400, height: 800 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.callEvent = () => {}; });
  await page.goto("file://" + path.join(__dirname, "..", "ui", "index.html"));
  const fire = (name, d) => page.evaluate(([n, x]) => window.dispatchEvent(new CustomEvent(n, { detail: x })), [name, d]);
  await fire("ui:boot", { perms: {}, me: { name: "A", id: "1" }, state: {}, players: [], exts: [{ id: "tx", name: "ทดสอบ" }, { id: "ty", name: "ทดสอบ2" }], menu: { items: [{ kind: "page", page: "tx", name: "ทดสอบ" }, { kind: "page", page: "ty", name: "ทดสอบ2" }], shortcuts: {} } });
  // หน้าแบบช่องค้นหา: พิมพ์แล้ว renderAll ทั้งหน้า + บังคับเคอร์เซอร์ไปท้าย (แบบหน้าเดิมๆ)
  await page.evaluate(() => {
    window.q = "";
    SX.registerPage("tx", {
      render: () => `<input id="find" value="${window.q}"><input data-x="name" value="ab"><textarea id="note">hello</textarea>`,
      input(e) { if (e.target.id === "find") { window.q = e.target.value; SX.renderAll(); const n = document.getElementById("find"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); return true; } return false; },
    });
    // หน้าแบบวาดเอง (innerHTML) ทุกครั้งที่ข้อมูลมา
    SX.registerPage("ty", { render: () => `<input data-k="a" value="abc">` });
    go("tx");
  });
  await page.waitForTimeout(30);
  // พิมพ์ abcd แล้วเลื่อนเคอร์เซอร์ไปหลัง a แล้วพิมพ์ X
  await page.click("#find"); await page.keyboard.type("abcd");
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowLeft");
  await page.keyboard.type("X"); await page.waitForTimeout(20);
  let v = await page.evaluate(() => { const el = document.getElementById("find"); return { v: el.value, s: el.selectionStart, f: document.activeElement === el }; });
  ok("search box: typing in the middle stays in the middle", v.v === "aXbcd" && v.s === 2 && v.f, JSON.stringify(v));
  await page.keyboard.type("Y"); await page.waitForTimeout(20);
  v = await page.evaluate(() => document.getElementById("find").value);
  ok("search box: next letter goes at the cursor", v === "aXYbcd", v);
  // ช่องไม่มี id (data-*) + ข้อมูลใหม่มาระหว่างพิมพ์
  await page.click("[data-x=name]"); await page.keyboard.press("Home"); await page.keyboard.type("Z"); await page.waitForTimeout(20);
  await fire("ui:playersList", []); await page.waitForTimeout(20);
  v = await page.evaluate(() => { const el = document.querySelector("[data-x=name]"); return { v: el.value, s: el.selectionStart, f: document.activeElement === el }; });
  ok("field without id: cursor kept after a background redraw", v.v === "Zab" && v.s === 1 && v.f, JSON.stringify(v));
  await page.keyboard.type("W"); await page.waitForTimeout(20);
  v = await page.evaluate(() => document.querySelector("[data-x=name]").value);
  ok("field without id: keeps typing at the cursor", v === "ZWab", v);
  // textarea
  await page.click("#note"); await page.evaluate(() => document.getElementById("note").setSelectionRange(2, 2)); await page.keyboard.type("_"); await page.waitForTimeout(10);
  await page.evaluate(() => SX.renderAll()); await page.waitForTimeout(20);
  v = await page.evaluate(() => { const el = document.getElementById("note"); return { v: el.value, s: el.selectionStart }; });
  ok("textarea cursor kept", v.v === "he_llo" && v.s === 3, JSON.stringify(v));
  // หน้าวาดเองด้วย innerHTML
  await page.evaluate(() => go("ty")); await page.waitForTimeout(30);
  await page.click("[data-k=a]"); await page.keyboard.press("Home"); await page.keyboard.press("ArrowRight"); await page.keyboard.type("Q"); await page.waitForTimeout(10);
  await page.evaluate(() => { document.getElementById("content").innerHTML = `<input data-k="a" value="abc">`; }); await page.waitForTimeout(20);
  v = await page.evaluate(() => { const el = document.querySelector("[data-k=a]"); return { v: el.value, s: el.selectionStart, f: document.activeElement === el }; });
  ok("self-drawn page: value + cursor + focus kept", v.v === "aQbc" && v.s === 2 && v.f, JSON.stringify(v));
  // ไม่แย่งโฟกัสจากหน้าต่างถาม
  await page.evaluate(() => askText && openSheet(`<input id="ask">`)); await page.click("#ask");
  await page.evaluate(() => { document.getElementById("content").innerHTML = `<input data-k="a" value="abc">`; }); await page.waitForTimeout(20);
  v = await page.evaluate(() => document.activeElement && document.activeElement.id);
  ok("does not steal focus from a popup", v === "ask", v);
  ok("no page errors", !errs.length, errs.join(" | "));
  await b.close();
  console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
})();
