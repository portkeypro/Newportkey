// เทสหน้ามินิเกมร่ายมนต์ v3.26.0 (หน้าจริงใน ui/rune.html): node Portkey_Farm/test/rune-ui.test.js   (SHOT=โฟลเดอร์ = เก็บภาพ)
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
  const sent = (n) => page.evaluate((x) => window.sent.filter((s) => s[0] === x), n);
  const shot = async (n) => { if (process.env.SHOT) await page.screenshot({ path: path.join(process.env.SHOT, `${n}.png`) }); };
  const STEPS = [
    { name: "ขุดดิน", shape: "zig", mirror: false, rev: false, marks: [0.3, 0.55, 0.8], sec: 2 },
    { name: "กลบดิน", shape: "heart", mirror: true, rev: true, marks: [0.25, 0.5, 0.9], sec: 2 },
    { name: "เรียกฝน", shape: "spiral", mirror: false, rev: true, marks: [0.35, 0.6, 0.85], sec: 2 },
  ];
  // กด Space ตอนเวลาที่ปลายไม้ถึงจุด (off = กดเลื่อนไปกี่ส่วนของเส้น)
  const playStep = async (i, off = 0) => {
    await page.keyboard.press("Space");
    await page.evaluate(([marks, sec, o]) => new Promise((res) => {
      const base = t0;
      marks.forEach((m) => setTimeout(() => dispatchEvent(new KeyboardEvent("keydown", { code: "Space", key: " " })), Math.max(0, base + (m + o) * sec * 1000 - performance.now())));
      setTimeout(res, base + sec * 1000 * 1.05 - performance.now() + 50);
    }), [STEPS[i].marks, STEPS[i].sec, off]);
    await page.waitForTimeout(1000);
  };

  await open();
  ok("บอกว่าพร้อมแล้ว", (await sent("rune:ready")).length === 1);
  await fire("rune:init", { tok: "a", steps: STEPS, win: 0.07, bonus: 5, name: "มัลโลว์", perf: "", draw: "", vol: 80 });
  ok("ป้ายกระดาษ: ร่ายมนต์ให้ทันทุกจุด + โบนัส 5 นาที + ชื่อขั้น", /ร่ายมนต์ให้ทันทุกจุด/.test(await page.textContent("#ban")) && /ลดเวลาโต 5 นาที/.test(await page.textContent("#sub")));
  await page.waitForTimeout(100);
  ok("ก่อนเริ่ม: กด Space เพื่อเริ่ม", /กด\s*Space\s*เพื่อเริ่ม/.test(await page.textContent("#bhow")));
  await shot("wand-start");
  await playStep(0);
  ok("ขั้นที่ 1 ตรงทุกจุด · ไปขั้นที่ 2", (await page.evaluate(() => st)) === 1);
  await playStep(1);
  await shot("wand-step3");
  await playStep(2);
  const okMsg = await sent("rune:ok");
  ok("ครบ 3 รูป = ส่งผลกดไปให้เซิร์ฟนับ (9 ครั้ง บอกขั้นและตำแหน่ง)", okMsg.length === 1 && okMsg[0][1].presses.length === 9 && okMsg[0][1].presses.every((x) => Math.abs(x[1] - STEPS[x[0]].marks.find((m) => Math.abs(m - x[1]) < 0.07)) < 0.07), okMsg[0] && okMsg[0][1]);
  await fire("rune:res", { hits: 9, all: 9, perfect: true, bonus: 5 });
  await page.waitForTimeout(400); await shot("wand-perfect");
  await page.waitForTimeout(2600);
  ok("ขึ้นผลแล้วปิดหน้าเอง", (await sent("rune:close")).length === 1);

  await open(); await fire("rune:init", { tok: "b", steps: STEPS.slice(0, 1), win: 0.07, bonus: 5 });
  await playStep(0, 0.15);
  const miss = await sent("rune:ok");
  ok("กดไม่ตรงจุด = ยังปลูกได้ (ส่งผลกดไปให้เซิร์ฟตัดสิน)", miss.length === 1 && miss[0][1].presses.length === 3);
  ok("กดไม่ตรง = ในหน้าไม่นับเป็นจุดโดน", (await page.evaluate(() => hits.filter(Boolean).length)) === 0);

  // v3.28.0 เสียงของเกม: หน้าไม่เล่นเอง ส่งชื่อให้เกมเล่น
  await open(); await page.evaluate(() => { window.sent = []; });
  await fire("rune:init", { tok: "g", steps: STEPS.slice(0, 1), win: 0.07, bonus: 5, perf: "wwise:diffindo_cast", draw: "wwise:Nurturing_Herbology_Grow_Play", vol: 80 });
  await playStep(0);
  const gs = await sent("rune:gsnd"), gstop = await sent("rune:gsndStop");
  ok("เสียงของเกม: เริ่มลาก = ส่งชื่อเสียงลาก (พร้อมวินาที) · ตรงจุด = ส่งชื่อเสียงเพอร์เฟกต์ 3 ครั้ง · จบ = สั่งหยุดเสียงลาก",
    gs.length === 4 && gs[0][1].ev === "Nurturing_Herbology_Grow_Play" && gs[0][1].k === "draw" && gs[0][1].sec === 2 && gs.slice(1).every((x) => x[1].ev === "diffindo_cast" && x[1].k === "perf") && gstop.length >= 1 && gstop[0][1].k === "draw", [gs, gstop]);
  await open(); await fire("rune:init", { tok: "c", steps: STEPS, bonus: 5 });
  await page.keyboard.press("Escape");
  ok("Esc = ยกเลิกการปลูก", (await sent("rune:cancel")).length === 1 && (await sent("rune:ok")).length === 0);
  await open(); await fire("rune:init", { steps: [{ shape: "nope", marks: ["x", 9], sec: 999 }], win: 5, bonus: 0 });
  ok("ค่าแปลก = ใช้ค่าปลอดภัย (รูปซิกแซก · เวลาไม่เกิน 12 วิ · ระยะกดไม่เกิน 0.2)", (await page.evaluate(() => [S.length, S[0].sec, win, S[0].marks.length])).join() === "1,12,0.2,2");
  ok("ไม่มีโบนัส = ไม่บอกเรื่องโบนัส", !/โบนัส/.test(await page.textContent("#sub")));
  ok("ไม่มี error ในหน้า", errs.length === 0, errs);
  await b.close();
  console.log(`${pass}/${pass + fail} passed`); if (fail) process.exit(1);
})();
