// เทสหน้าลากเส้นรูน v3.15.0 (หน้าจริงใน ui/rune.html): node Portkey_Farm/test/rune-ui.test.js   (SHOT=โฟลเดอร์ = เก็บภาพ)
const { chromium } = require("playwright");
const path = require("path");
const UI = path.join(__dirname, "..", "ui");
(async () => {
  let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i === undefined ? "" : JSON.stringify(i)); } };
  const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message)); page.on("requestfailed", (r) => errs.push(r.url()));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => window.sent.push([n, p ? JSON.parse(p) : null]); });
  const open = async () => { await page.goto("file://" + path.join(UI, "rune.html")); await page.waitForTimeout(50); };
  const fire = (n, d) => page.evaluate(([a, x]) => window.dispatchEvent(new CustomEvent(a, { detail: JSON.stringify(x) })), [n, d]);
  const sent = (n) => page.evaluate((x) => window.sent.filter((s) => s[0] === x).length, n);
  const path0 = () => page.evaluate(() => pts.map((q) => [q.x, q.y]));
  const drag = async (list, o = {}) => {
    const [x0, y0] = list[0]; await page.mouse.move(x0, y0); await page.mouse.down();
    const stop = o.stopAt ? Math.floor(list.length * o.stopAt) : list.length;
    for (let i = 1; i < stop; i++) { const [x, y] = list[i]; await page.mouse.move(x + (o.wobble ? Math.sin(i) * o.wobble : 0), y + (o.off || 0)); }
    await page.mouse.up(); await page.waitForTimeout(800);
  };
  const shot = async (n) => { if (process.env.SHOT) await page.screenshot({ path: path.join(process.env.SHOT, `${n}.png`) }); };

  await open();
  ok("บอกว่าพร้อมแล้ว", (await sent("rune:ready")) === 1);
  for (const pat of ["arc", "s", "zig", "loop", "v", "wave"]) {
    await open(); await fire("rune:init", { pat, tol: 70, name: "มัลโลว์" });
    ok(`ลาย ${pat}: หัวข้อบอกชื่อพืช`, (await page.textContent("#ttl")).includes("มัลโลว์"));
    if (pat === "s") { await page.waitForTimeout(300); await shot("rune-s"); }
    await drag(await path0(), { wobble: 25 });
    ok(`ลาย ${pat}: ลากตามเส้น (มือสั่นนิดหน่อย) = ผ่าน`, (await sent("rune:ok")) === 1);
  }
  await open(); await fire("rune:init", { pat: "zig", tol: 70 });
  await drag(await path0(), { stopAt: 0.5 });
  ok("ปล่อยเมาส์กลางทาง = ไม่ผ่าน บอกให้ลองใหม่", (await sent("rune:ok")) === 0 && /ลองใหม่/.test(await page.textContent("#msg")));
  await drag(await path0(), { off: 200 });
  ok("ลากห่างเส้นมาก = ไม่ผ่าน", (await sent("rune:ok")) === 0);
  const p = await path0(); await drag(p.slice().reverse());
  ok("ลากย้อนจากปลายเส้น = ไม่ผ่าน (ต้องเริ่มที่ดาว)", (await sent("rune:ok")) === 0);
  await drag(await path0());
  ok("ลองใหม่ได้ไม่จำกัด แล้วผ่าน", (await sent("rune:ok")) === 1);
  await open(); await fire("rune:init", { pat: "arc", tol: 70 });
  await page.keyboard.press("Escape");
  ok("Esc = ยกเลิก", (await sent("rune:cancel")) === 1 && (await sent("rune:ok")) === 0);
  await open(); await fire("rune:init", { pat: "arc", tol: 70 }); await page.click("#x");
  ok("ปุ่ม ✕ = ยกเลิก", (await sent("rune:cancel")) === 1);
  await open(); await fire("rune:init", { pat: "nope", tol: 9999 });
  ok("ลายแปลก / ค่าแปลก = ใช้ค่าปลอดภัย", (await page.evaluate(() => [pat, tolBase])).join() === "arc,140");
  await fire("rune:dark", { on: true }); ok("โหมดมืด", await page.evaluate(() => document.documentElement.classList.contains("dark")));
  ok("ไม่มี error ในหน้า", errs.length === 0, errs);
  await b.close();
  console.log(`${pass}/${pass + fail} passed`); if (fail) process.exit(1);
})();
