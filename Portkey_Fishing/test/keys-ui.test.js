// v1.16.1 แป้นพิมพ์ไทยก็กดปุ่มในหน้าตกปลาได้ (หน้าจริงใน ui/hud.html): node Portkey_Fishing/test/keys-ui.test.js
const path = require("path"), { chromium } = require("playwright");
(async () => {
  let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i === undefined ? "" : JSON.stringify(i)); } };
  const b = await chromium.launch(), page = await b.newPage(), errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => window.sent.push([n, p ? JSON.parse(p) : null]); });
  await page.goto("file://" + path.join(__dirname, "..", "ui", "hud.html"));
  const fire = (n, d) => page.evaluate(([a, x]) => window.dispatchEvent(new CustomEvent(a, { detail: JSON.stringify(x) })), [n, d]);
  const key = (t, k, c) => page.evaluate(([t, k, c]) => { const e = new KeyboardEvent(t, { key: k, code: c, bubbles: true, cancelable: true }); document.body.dispatchEvent(e); return e.defaultPrevented; }, [t, k, c]);
  const names = () => page.evaluate(() => window.sent.map((s) => s[0]));
  const shop = { id: "s1", type: "bait", name: "ร้าน", baits: [], items: [], fish: [] };
  await fire("fish:shop", shop); await key("keydown", "ำ", "KeyE");
  ok("แป้นไทย ปุ่ม E ปิดร้าน", (await names()).includes("fish:shopClose"), await names());
  await fire("fish:shop", shop); await key("keydown", "e", "KeyE");
  ok("แป้นอังกฤษ ปุ่ม E ปิดร้านเหมือนเดิม", (await names()).filter((n) => n === "fish:shopClose").length === 2);
  await fire("fish:fight", { id: "f1", name: "ปลา", token: "t", secs: 20, speed: 1, zone: 0.3, need: 5, level: 1 });
  ok("แป้นไทย ปุ่ม A / D ใช้ได้ตอนสู้ปลา", await key("keydown", "ฟ", "KeyA") && await key("keydown", "ก", "KeyD"));
  await key("keyup", "ฟ", "KeyA"); await key("keyup", "ก", "KeyD");
  const n = (await names()).length; await key("keydown", "ป", "KeyX");
  ok("แป้นไทย ปุ่ม X เลิกสู้", (await names()).length > n, await names());
  ok("ไม่มี error ในหน้า", !errs.length, errs);
  await b.close(); console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
})();
