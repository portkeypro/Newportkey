// เทส v1.11.8: หน้าเมนูวาดใหม่เอง ค่าที่กำลังแก้ (ยังไม่กดบันทึก) ไม่เด้งกลับ · node sixski-admin/test/keepform.test.js
const path = require("path");
(async () => {
  const { chromium } = require("playwright");
  let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i || ""); } };
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1400, height: 800 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; if (d) window.sent.push(d); }; });
  await page.goto("file://" + path.join(__dirname, "..", "ui", "index.html"));
  const fire = (name, d) => page.evaluate(([n, x]) => window.dispatchEvent(new CustomEvent(n, { detail: x })), [name, d]);
  await fire("ui:boot", { perms: { heal: true }, me: { name: "A", id: "1" }, state: {}, players: [], exts: [{ id: "tx", name: "ทดสอบ" }], menu: { items: [{ kind: "page", page: "tx", name: "ทดสอบ" }, { kind: "page", page: "players", name: "ตัวเอง" }], shortcuts: {} } });
  // หน้าเสริมแบบกระเป๋า: วาด #content เองด้วย innerHTML ทุกครั้งที่ข้อมูลมา
  await page.evaluate(() => {
    window.srv = { key: "ctrl+1", tone: "dark", anim: true, show: true, sw: false };
    window.draw = () => {
      const s = window.srv;
      document.getElementById("content").innerHTML = `<input id="k" value="${s.key}"><select id="tone"><option value="dark" ${s.tone === "dark" ? "selected" : ""}>d</option><option value="house" ${s.tone === "house" ? "selected" : ""}>h</option></select>
        <input type="checkbox" id="anim" ${s.anim ? "checked" : ""}><input type="checkbox" data-look-show="price" ${s.show ? "checked" : ""}>
        <input type="checkbox" id="sw" ${s.sw ? "checked" : ""}><button data-a="settingsSave">บันทึก</button>`;
    };
    SX.registerPage("tx", { render: () => { setTimeout(() => window.draw(), 0); return "<div>...</div>"; }, change(e) { if (e.target.id === "sw") SX.act("tx", "toggle", {}); return true; } });
    go("tx");
  });
  await page.waitForTimeout(50);
  const set = (sel, v) => page.evaluate(([s, x]) => { const el = document.querySelector(s); if (el.type === "checkbox") el.checked = x; else el.value = x; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); }, [sel, v]);
  const get = () => page.evaluate(() => ({ k: document.querySelector("#k").value, tone: document.querySelector("#tone").value, anim: document.querySelector("#anim").checked, show: document.querySelector("[data-look-show]").checked, sw: document.querySelector("#sw").checked }));
  const redraw = async () => { await page.evaluate(() => window.draw()); await page.waitForTimeout(20); };
  await set("#k", "6"); await set("#tone", "house"); await set("#anim", false); await set("[data-look-show]", false); await set("#sw", true);
  await page.waitForTimeout(20);
  await redraw();
  let v = await get();
  ok("text kept after self redraw", v.k === "6", JSON.stringify(v));
  ok("select kept", v.tone === "house", JSON.stringify(v));
  ok("checkbox with id kept", v.anim === false, JSON.stringify(v));
  ok("checkbox without id (data-*) kept", v.show === false, JSON.stringify(v));
  ok("instant switch follows server", v.sw === false, JSON.stringify(v));
  // core renderAll path too
  await fire("ui:playersList", []);
  await page.waitForTimeout(20);
  v = await get();
  ok("kept after renderAll", v.k === "6" && v.tone === "house" && v.anim === false, JSON.stringify(v));
  // server gets the value -> stop remembering
  await page.evaluate(() => { window.srv.tone = "house"; });
  await redraw();
  await page.evaluate(() => { window.srv.tone = "dark"; });
  await redraw();
  v = await get();
  ok("value equal to server once = forgotten (later server change shows)", v.tone === "dark", JSON.stringify(v));
  // save click -> next redraw shows server (e.g. rejected key)
  await page.click("button[data-a=settingsSave]");
  await redraw();
  v = await get();
  ok("after บันทึก the server value shows", v.k === "ctrl+1" && v.anim === true, JSON.stringify(v));
  // page change forgets
  await set("#k", "9"); await page.waitForTimeout(20);
  await page.evaluate(() => go("players")); await page.waitForTimeout(20); await page.evaluate(() => go("tx")); await page.waitForTimeout(50);
  v = await get();
  ok("leaving the page forgets edits", v.k === "ctrl+1", JSON.stringify(v));
  ok("no page errors", !errs.length, errs.join(" | "));
  await b.close();
  console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
