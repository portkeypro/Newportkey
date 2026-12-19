// เทสแผงคำแนะนำตอนวางในเกม (ui/labels.html) v3.0.0: node Portkey_Farm/test/labels-mini.test.js
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(require.resolve("playwright", { paths: [process.env.PW_PATH || "/tmp/pw/node_modules"] }))); }
const fs = require("fs"), path = require("path");
const UI = path.join(__dirname, "..", "ui");
(async () => {
  let b;
  try { b = await chromium.launch(); } catch { b = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome" }); }
  const page = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.route("http://ui.test/**", (route) => {
    const f = path.join(UI, new URL(route.request().url()).pathname.slice(1));
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith(".css") ? "text/css" : f.endsWith(".js") ? "application/javascript" : "text/html" });
  });
  await page.goto("http://ui.test/labels.html");
  let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info || ""); } };
  const fire = (d) => page.evaluate((x) => window.dispatchEvent(new CustomEvent("labels:mini", { detail: JSON.stringify(x) })), d);
  await fire({ on: true, title: "🚚 ลากย้ายกระถาง", label: "<b>กระถาง</b>", info: "เริ่ม", lines: [["Enter", "เสร็จ"], ["Backspace", "ยกเลิก"]], seconds: 0, key: "home" });
  const txt = await page.$eval("#mini", (e) => e.innerText);
  ok("แผงขึ้น มีหัวข้อ ปุ่ม และ Home = เสร็จ", /ลากย้ายกระถาง/.test(txt) && /Enter/.test(txt) && /Home เสร็จ/.test(txt), txt);
  ok("ชื่อแสดงเป็นข้อความ (ไม่แปลงเป็น HTML)", (await page.$eval("#mini", (e) => e.querySelector("b"))) === null && /<b>กระถาง<\/b>/.test(txt));
  ok("แผงอยู่บนจอ", await page.$eval("#mini", (e) => getComputedStyle(e).display === "flex"));
  await fire({ on: true, info: "วางแล้ว 2 ช่อง" });
  ok("อัปเดตบรรทัดสถานะได้", /วางแล้ว 2 ช่อง/.test(await page.$eval("#mini", (e) => e.innerText)));
  await fire({ on: false });
  ok("ปิดแผง", await page.$eval("#mini", (e) => getComputedStyle(e).display === "none"));
  await fire({ on: true, info: "หลังปิด" });
  ok("ส่งแค่สถานะตอนแผงปิด = ไม่โผล่", await page.$eval("#mini", (e) => getComputedStyle(e).display === "none"));
  await fire({ on: true, title: "▶ ลอง", seconds: 5, key: "home" });
  ok("แบบมีเวลา: บอกเวลาที่เหลือ + Home หยุด", /อีก \d วินาที/.test(await page.$eval("#mini", (e) => e.innerText)) && /Home หยุด/.test(await page.$eval("#mini", (e) => e.innerText)));
  ok("ไม่มี error", !errs.length, errs.join(" | "));
  await b.close();
  console.log(`${pass}/${pass + fail} passed`);
  if (fail) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
