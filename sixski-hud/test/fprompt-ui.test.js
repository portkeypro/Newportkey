// เทสหน้า "ป้าย F" ในเมนูแอดมิน (เบราว์เซอร์จำลอง): node sixski-hud/test/fprompt-ui.test.js
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const JS = fs.readFileSync(path.join(__dirname, "..", "ui", "admin-fprompt.js"), "utf8");
const CSS = fs.readFileSync(path.join(__dirname, "..", "ui", "admin-fprompt.css"), "utf8");
const STATE = { version: "3.12.0", look: { style: "ring", hex: "#f5d27a", ringSz: 1, ringW: 2, bg: "game", bgImage: "", scale: 1 }, def: { key: "f", text: "", zCm: 45, rangeM: 2 }, gameKeys: ["t", "w"], clash: {}, err: "",
  list: [{ id: "Portkey_Farm.plant", name: "ฟาร์ม · ปลูก", res: "Portkey_Farm", on: true, own: { text: "ปลูก" }, eff: { key: "f", text: "ปลูก", zCm: 45, rangeM: 2 } },
    { id: "Old.x", name: "ของเก่า", res: "Old", on: false, own: {}, eff: { key: "f", text: "", zCm: 45, rangeM: 2 } }] };
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log(`ok   ${n}`); } else { fail++; console.log(`FAIL ${n} ${x || ""}`); } };
(async () => {
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.setContent(`<html><head><style>${CSS}</style></head><body><div id="content"></div></body></html>`);
  await page.evaluate(() => {
    window.acts = []; const EXT = {};
    const draw = () => { const x = EXT.fprompt; document.getElementById("content").innerHTML = x.render(); };
    window.SX = { act: (id, t, d) => window.acts.push([id, t, JSON.parse(JSON.stringify(d))]), registerPage: (id, d) => { EXT[id] = d; }, renderAll: draw };
    window.__EXT = EXT; window.__draw = draw;
    for (const ev of ["click", "input", "change"]) document.addEventListener(ev, (e) => { const x = EXT.fprompt; if (x && x[ev] && x[ev](e) === true) e.stopImmediatePropagation(); }, true);
  });
  await page.addScriptTag({ content: JS });
  await page.evaluate((s) => { window.__EXT.fprompt.data(s); window.__draw(); }, STATE);
  const txt = await page.textContent("#content");
  ok("เห็นค่ากลาง + ตัวอย่าง + รายการระบบ", /ค่ากลาง/.test(txt) && /ตัวอย่าง/.test(txt) && /ฟาร์ม · ปลูก/.test(txt) && (await page.$$(".fpv")).length === 2);
  ok("ระบบที่ยังไม่เปิด มีปุ่มลบ · ที่เปิดอยู่ไม่มี", !!(await page.$("[data-fpx-forget='Old.x']")) && !(await page.$("[data-fpx-forget='Portkey_Farm.plant']")));
  ok("ช่องที่ระบบตั้งเอง = ตัวสีทอง (own) · ช่องว่างขึ้นค่ากลาง", await page.$eval("[data-fpx-sys='Portkey_Farm.plant:text']", (e) => e.classList.contains("own") && e.value === "ปลูก") && /\(กลาง\)/.test(await page.getAttribute("[data-fpx-sys='Portkey_Farm.plant:key']", "placeholder")));
  // แก้ค่ากลาง
  await page.click("[data-fpx-look='style:bar']");
  await page.fill("[data-fpx-def='key']", "G"); await page.dispatchEvent("[data-fpx-def='key']", "change");
  await page.fill("[data-fpx-def='rangeM']", "3"); await page.dispatchEvent("[data-fpx-def='rangeM']", "change");
  ok("แก้แล้วปุ่มบันทึกค่ากลางกดได้", await page.$eval("[data-fpx-defsave]", (e) => !e.disabled));
  await page.click("[data-fpx-defsave]");
  const a = await page.evaluate(() => window.acts.find((x) => x[1] === "saveDef"));
  ok("บันทึกค่ากลาง = saveDef พร้อมหน้าตาและค่าเริ่มต้น", !!a && a[2].look.style === "bar" && a[2].def.key === "g" && a[2].def.rangeM === 3, JSON.stringify(a));
  ok("ปุ่ม T = ขึ้นเตือนชน", await (async () => { await page.fill("[data-fpx-def='key']", "T"); await page.dispatchEvent("[data-fpx-def='key']", "change"); return /เกมหรือสคริปต์อื่นใช้อยู่/.test(await page.textContent("#content")); })());
  // แก้ระบบ
  await page.fill("[data-fpx-sys='Portkey_Farm.plant:key']", "E"); await page.dispatchEvent("[data-fpx-sys='Portkey_Farm.plant:key']", "change");
  await page.fill("[data-fpx-sys='Portkey_Farm.plant:text']", ""); await page.dispatchEvent("[data-fpx-sys='Portkey_Farm.plant:text']", "change");
  await page.click("[data-fpx-syssave='Portkey_Farm.plant']");
  const s = await page.evaluate(() => window.acts.find((x) => x[1] === "saveSys"));
  ok("บันทึกระบบ = saveSys · ลบช่องข้อความ = กลับไปใช้ค่ากลาง", !!s && s[2].id === "Portkey_Farm.plant" && s[2].v.key === "e" && !("text" in s[2].v), JSON.stringify(s));
  await page.click("[data-fpx-sysreset='Portkey_Farm.plant']");
  ok("↺ = resetSys", (await page.evaluate(() => window.acts.map((x) => x[1]))).includes("resetSys"));
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + "/fprompt.png", fullPage: true });
  ok("ไม่มี error ในหน้า", !errs.length, errs.join("; "));
  await b.close();
  console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
})();
