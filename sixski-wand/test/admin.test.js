// เทสหน้าแอดมิน sixski-wand v1.1.0 (Playwright + SX จำลอง): node sixski-wand/test/admin.test.js
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const JS = fs.readFileSync(path.join(__dirname, "..", "ui", "admin-page.js"), "utf8");
let pass = 0, fail = 0;
const t = async (name, fn) => { try { await fn(); pass++; console.log("ok  ", name); } catch (e) { fail++; console.log("FAIL", name, "-", e.message); } };
const ok = (v, m) => { if (!v) throw new Error(m || "expected true"); };
const ST = { version: "1.0.0", can: true, settings: { enabled: true, idleSec: 20, key: "mouse2", lockAim: true, mode: "lock", hint: true } };
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage(); const errs = []; pg.on("pageerror", (e) => errs.push(e.message));
  await pg.setContent(`<div id="root"></div>`);
  const load = (st) => pg.evaluate(([js, st]) => {
    window.__acts = []; window.__answer = null;
    const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
    window.SX = { esc, toast: (m) => { window.__toast = m; }, act: (id, t, d) => window.__acts.push([id, t, d]),
      row: (attrs, ic, a, b2, right) => `<div class="rw" ${attrs}>${ic}<div>${a}</div><div>${b2}</div>${right || ""}</div>`,
      sw: (on, attrs) => `<span class="sw${on ? " on" : ""}" ${attrs}></span>`,
      askText: (title, text, ph, fn) => { window.__asked = title; if (window.__answer !== null) fn(window.__answer); },
      registerPage: (id, p) => { window.__id = id; window.__page = p; } };
    (0, eval)(js); window.__page.data(st);
    const root = document.getElementById("root"); root.innerHTML = window.__page.render();
    root.onclick = (e) => window.__page.click(e);
  }, [JS, st]);
  await load(ST);
  await t("renders under id wandstow with key name in Thai", async () => { ok((await pg.evaluate(() => window.__id)) === "wandstow"); ok((await pg.textContent("#root")).includes("คลิกขวา")); ok(!(await pg.textContent("#root")).includes("ท่าเก็บ")); ok((await pg.textContent("#root")).includes("20 วิ")); });
  await t("switch sends set {enabled:false}", async () => { await pg.evaluate(() => document.querySelector('[data-k="enabled"]').click()); const a = await pg.evaluate(() => window.__acts.pop()); ok(JSON.stringify(a) === JSON.stringify(["wandstow", "set", { enabled: false }]), JSON.stringify(a)); });
  await t("idle seconds: bad value toasts, good value sends", async () => {
    await pg.evaluate(() => { window.__answer = "2"; }); await pg.click('[data-wd="idle"]'); ok((await pg.evaluate(() => window.__acts.length)) === 0);
    await pg.evaluate(() => { window.__answer = "45"; }); await pg.click('[data-wd="idle"]'); ok((await pg.evaluate(() => JSON.stringify(window.__acts.pop()))) === '["wandstow","set",{"idleSec":45}]');
  });
  await t("key: sends lower-case", async () => { await pg.evaluate(() => { window.__answer = " MOUSE4 "; }); await pg.click('[data-wd="key"]'); ok((await pg.evaluate(() => JSON.stringify(window.__acts.pop()))) === '["wandstow","set",{"key":"mouse4"}]'); });
  await t("lock mode row toggles to block", async () => { await pg.evaluate(() => document.querySelector('[data-wd="mode"]').click()); ok((await pg.evaluate(() => JSON.stringify(window.__acts.pop()))) === '["wandstow","set",{"mode":"block"}]'); });
  await t("read-only (no permission) has no clickable rows", async () => { await load({ ...ST, can: false }); ok((await pg.$$("[data-wd]")).length === 0); });
  await t("no page errors", async () => { ok(errs.length === 0, errs.join("; ")); });
  await b.close(); console.log(`${pass}/${pass + fail} passed`); if (fail) process.exit(1);
})();
