// เทสหน้าจอผู้เล่น (hud.html) และหน้า 🗺️ ล่าสมบัติ ในเมนู ADMIN จริง · รัน: node Portkey_Treasure/test/ui.test.js
const path = require("path");
const { chromium } = require("playwright");

const UI = path.join(__dirname, "..", "ui"), ADMIN_UI = path.join(__dirname, "..", "..", "sixski-admin", "ui", "index.html");
let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; console.log(`  ✓ ${name}`); } else { fail++; console.log(`  ✗ ${name}`); } };
const DATA = {
  version: "1.10.0", midEpicPct: 40, near: "", edit: null, mapWaitMin: { normal: 10, rare: 30 }, clockOn: true, clockRangeM: 200, clockVol: 50, stepColor: "#ffcd6e", openWith: "spell", currency: "ซิกเกิ้ล", bag: true, curfewNow: 600,
  grades: { common: { weight: 75, min: 60, max: 120, items: [{ id: "gem", n: 2, chance: 10 }] }, rare: { weight: 25, min: 200, max: 350, items: [] }, epic: { weight: 80, min: 700, max: 1100, items: [] }, legendary: { weight: 20, min: 1800, max: 2500, items: [] } },
  trapPct: 12, trailSec: 6, rareWaitSec: 15, biteDmgPct: 25, poisonPct: 3, poisonSec: 30, poisonRangeM: 5, curfew: { from: 22, to: 5 }, scramble: { normal: 30, rare: 80 }, openRangeM: 6, alertRangeM: 150, minRunM: 100, bundleMin: 10, fightMin: 5,
  lid: { on: true, z: 0, fwd: 0, open: -75 }, mobs: { common: "SpiderWoodlouse", rare: "SpiderVenomous", epic: "Inferius", legendary: "Troll_Forest" },
  spots: [{ id: "t1", name: "<b>สะพาน</b>", clue: "ใต้สะพาน", type: "both", kind: "ice", on: true, d: 12, busy: true }], zones: [{ id: "z1", name: "ค่าย", r: 30, d: 5 }],
  items: [{ id: "gem", label: "อัญมณี", icon: "💎" }],
  types: [["normal", "แผนที่สมบัติ"], ["rare", "แผนที่สมบัติหายาก"]], kinds: [["ice", "หีบน้ำแข็ง"], ["shadow", "หีบในเงามืด"], ["float", "หีบลอย"]],
  gradeNames: [["common", "Common", "normal"], ["rare", "Rare", "normal"], ["epic", "Epic", "rare"], ["legendary", "Legendary", "rare"]], hunting: [{ name: "Harry", spot: "สะพาน", type: "normal" }], carrying: [],
};
(async () => {
  console.log("Portkey_Treasure ui");
  const b = await chromium.launch(), errs = [];
  // ---------- HUD ----------
  const h = await b.newPage({ viewport: { width: 1920, height: 1080 } }); h.on("pageerror", (e) => errs.push(e.message));
  await h.addInitScript(() => { window.calls = []; window.callEvent = (n) => window.calls.push(n); });
  await h.goto("file://" + path.join(UI, "hud.html"));
  const hud = (n, d) => h.evaluate(([a, x]) => window.dispatchEvent(new CustomEvent(a, { detail: x })), [n, d]);
  const vis = (id) => h.isVisible(`#${id}`);
  ok("หน้าจอพร้อมแล้วบอกฝั่งเกม · เริ่มต้นไม่มีอะไรบัง", (await h.evaluate(() => window.calls[0])) === "tr:ready" && !(await vis("clue")) && !(await vis("carry")));
  // v1.13.0 📍 เสียงที่แอดมินเลือก
  await h.evaluate(() => { window.srcs = []; window.gs = []; const A = window.Audio; window.A0 = A; window.Audio = function (u) { window.srcs.push(u); const a = new A(); a.play = () => Promise.resolve(); return a; }; const c = window.callEvent; window.callEvent = (n, p) => { if (n === "tr:gsnd") window.gs.push(JSON.parse(p)); c(n, p); }; });
  await hud("tr:sound", { name: "near" }); await hud("tr:snds", { near: "wwise:diffindo_cast", coins: "/Portkey_Effects/ui/sounds/pop.mp3" }); await hud("tr:sound", { name: "near" }); await hud("tr:sound", { name: "coins" }); await hud("tr:sound", { name: "bite" });
  const sv = await h.evaluate(() => [window.srcs, window.gs]);
  ok("v1.13.0 เสียงเดิม · เลือกไฟล์จากคลัง · เลือกเสียงของเกม (ส่งให้เกมเล่น)", sv[0].join() === "sounds/sparkle.mp3,/Portkey_Effects/ui/sounds/pop.mp3,sounds/bite.mp3" && sv[1].length === 1 && sv[1][0].ev === "wwise:diffindo_cast", JSON.stringify(sv));
  await hud("tr:snds", {}); await h.evaluate(() => { window.Audio = window.A0; });
  await h.addStyleTag({ content: "body{background:#4a5a48 !important}" });
  const HUNT = { type: "rare", title: "แผนที่สมบัติหายาก", clue: "จงจุดไฟใต้สะพานที่นกฮูกมองไม่เห็น ในยามที่จันทร์ขึ้นตรงศีรษะ", phase: "hunt", hint: "หีบถูกแช่แข็ง ใช้ไฟละลาย (Incendio)", left: 125 };
  await hud("tr:state", { hunt: HUNT, carry: null });
  const lit = () => h.evaluate(() => { const c = document.getElementById("trail"); if (!c.width) return 0; const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++; return n; });
  // กล้องสูง 2 ม. มองไปข้างหน้า: รอยเท้าบนพื้นราบ
  const at = (x, y) => [0.5 + (x / y) * 0.6, 0.5 + (2 / y) * 1.07 - 0.12];
  const foot = (x, y, r, a = 1, fl = 0) => { const c = at(x, y), f = at(x, y + 0.3), s = at(x + 0.15, y); return [...c, f[0] - c[0], f[1] - c[1], s[0] - c[0], s[1] - c[1], a, fl, r]; };
  const P = Array.from({ length: 32 }, (_, i) => foot(0.4 + i * 0.03 + (i % 2 ? 0.1 : -0.1), 3.4 + i * 0.68, i % 2, 1, i > 28 ? 1 : 0));
  ok("ยังไม่กด V = ไม่มีคำใบ้ ไม่มีรอยเท้า", !(await vis("clue")) && (await lit()) === 0);
  await hud("tr:compass", { ms: 6000 }); await hud("tr:nav", { mode: "point", far: "far", close: false }); await hud("tr:steps", { c: "#ffcd6e", p: P });
  ok("เปิดเข็มทิศ: คำใบ้ ระยะ เวลาเคอร์ฟิว", (await vis("clue")) && /นกฮูก/.test(await h.textContent("#text")) && (await h.textContent("#far")) === "ไกลมาก" && /2:0\d/.test(await h.textContent("#left")));
  ok("รอยเท้าขึ้นบนจอ", (await lit()) > 1500);
  await h.waitForTimeout(700); await h.screenshot({ path: "/tmp/tr-hud1.png" });
  const blue = () => h.evaluate(() => { const c = document.getElementById("trail"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let b = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 40) b += d[i + 2] > d[i] + 20 ? 1 : 0; return b; });
  const b0 = await blue(); await hud("tr:steps", { c: "#7fd4ff", p: P }); ok("เปลี่ยนสีรอยเท้าได้", b0 < 50 && (await blue()) > 800);
  await hud("tr:steps", { c: "javascript", p: [foot(0, 4, 1, 0.5)] }); const one = await lit(); await hud("tr:steps", { p: [] }); ok("สีมั่วใช้สีตั้งต้น · ไม่มีรอยก็ไม่พัง", one > 200 && (await lit()) === 0);
  await hud("tr:nav", { mode: "point", far: "here", close: true }); ok("ใกล้หีบ: บอกคาถา · ป้ายไม่ทับคำใบ้", /อยู่แถวนี้/.test(await h.textContent("#far")) && /Incendio/.test(await h.textContent("#hint")) && await h.evaluate(() => document.getElementById("hint").getBoundingClientRect().top >= document.getElementById("clue").getBoundingClientRect().bottom));
  await hud("tr:steps", { c: "#ffcd6e", p: P }); await hud("tr:steps", { off: true }); ok("รอยเท้าหายหมด", (await lit()) === 0);
  await hud("tr:compass", { ms: 0 }); ok("ปิดหนังสือ = คำใบ้หาย แต่ยังบอกคาถา", !(await vis("clue")) && (await vis("hint")));
  await hud("tr:state", { hunt: null, carry: { grade: "epic", label: "Epic" } }); await hud("tr:poison", { sec: 30 }); await hud("tr:prompt", { on: true }); await hud("tr:toast", { msg: "<i>x</i> ทดสอบ", kind: "warn" }); await hud("tr:got", { list: ["700 ซิกเกิ้ล", "อัญมณี x2"] });
  await h.waitForTimeout(700); await h.screenshot({ path: "/tmp/tr-hud2.png" });
  ok("หิ้วห่อ / พิษ / ปุ่ม F / ข้อความ / ของที่ได้ แสดงครบ", (await vis("carry")) && (await vis("poison")) && (await vis("prompt")) && (await h.textContent("#toast")).includes("<i>x</i>") && (await h.$$("#got div")).length === 2 && !(await vis("hint")));
  await hud("tr:poison", { sec: 0 }); ok("หายพิษ = ป้ายหาย", !(await vis("poison")));

  // กรอบแบบหลอดเลือด
  const frame = () => h.evaluate(() => getComputedStyle(document.getElementById("toast"), "::after").borderImageSource);
  await hud("tr:toast", { msg: "ทดสอบ", kind: "bad", house: "Gryffindor" }); const f1 = await frame(); await hud("tr:toast", { msg: "ทดสอบ" }); const f2 = await frame(); await hud("tr:toast", { msg: "ทดสอบ", house: "" }); ok("กรอบเปลี่ยนตามบ้าน · ไม่ส่งบ้านมา = คงเดิม · ไม่มีบ้าน = กรอบกลาง", /frames\/g\./.test(f1) && f1 === f2 && /frames\/n\./.test(await frame()));
  ok("ไฟล์กรอบและเสียงมีจริง", ["g", "r", "s", "h", "n"].every((x) => require("fs").existsSync(path.join(UI, "frames", `${x}.webp`))) && ["tick", "tock"].every((x) => require("fs").existsSync(path.join(UI, "sounds", `${x}.mp3`))));
  await hud("tr:toast", { msg: "ข้อความยาวมาก ".repeat(25), kind: "warn" }); ok("ข้อความยาวไม่ล้นจอ", await h.evaluate(() => { const r = document.getElementById("toast").getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }));
  // เสียงนาฬิกา
  await h.evaluate(() => { window.beats = []; HTMLMediaElement.prototype.play = function () { window.beats.push([Date.now(), this.src.split("/").pop(), this.volume]); return Promise.resolve(); }; });
  const beats = async (d, ms) => { await h.evaluate(() => { window.beats = []; }); await hud("tr:clock", { d, vol: 50 }); await h.waitForTimeout(ms); return h.evaluate(() => window.beats); };
  const farB = await beats(100, 2600), nearB = await beats(3, 1300); await hud("tr:clock", { d: -1, vol: 50 }); const offB = await beats(-1, 500);
  ok("ยิ่งใกล้ยิ่งถี่และดังขึ้น · สลับติ๊กต๊อก · เงียบได้", farB.length >= 2 && farB.length <= 3 && nearB.length >= 6 && nearB[0][2] > farB[0][2] && nearB[0][1] !== nearB[1][1] && offB.length === 0);
  await hud("tr:clock", { d: 100, vol: 50 }); await h.evaluate(() => { window.beats = []; }); for (let i = 0; i < 14; i++) { await hud("tr:clock", { d: 100 - i, vol: 50 }); await h.waitForTimeout(200); } ok("ระยะเปลี่ยนรัว ๆ จังหวะไม่ขาด", (await h.evaluate(() => window.beats.length)) >= 2); await hud("tr:clock", { d: -1 });

  // ---------- ADMIN ----------
  const page = await b.newPage({ viewport: { width: 1280, height: 860 } }); page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; if (d) window.sent.push(d); }; });
  await page.goto("file://" + ADMIN_UI);
  const fire = (name, detail) => page.evaluate(([n, d]) => window.dispatchEvent(new CustomEvent(n, { detail: d })), [name, detail]);
  await fire("ui:boot", { pos: null, perms: {}, head: true, lv: 1, rank: { name: "Admin", color: "#7a2e1c" }, me: { name: "Admin", id: "1" }, state: {}, players: [], exts: [{ id: "treasure", script: "", style: "" }], menu: { items: [{ id: "treasure", kind: "page", page: "treasure", name: "ล่าสมบัติ" }], shortcuts: {} } });
  await page.addStyleTag({ path: path.join(UI, "admin-page.css") }); await page.addScriptTag({ path: path.join(UI, "admin-page.js") });
  await page.evaluate(() => { S.page = "treasure"; renderAll(); });
  await fire("ui:data", { kind: "ext", data: { id: "treasure", data: DATA } });
  const text = () => page.$eval("#content", (e) => e.textContent);
  const got = async (t, f) => (await page.evaluate(() => window.sent)).some((x) => x.action === "xAct" && x.ext === "treasure" && x.t === t && (!f || f(x.data)));
  ok("แท็บจุดซ่อน: ชื่อ escape · ชนิด · ระยะ · คนล่า", (await text()).includes("<b>สะพาน</b>") && /หีบน้ำแข็ง · มีคนล่าอยู่ · ห่าง 12 ม\./.test(await text()) && /Harry/.test(await text()));
  await page.screenshot({ path: "/tmp/tr-admin.png" });
  await page.click('[data-trs="spotAdd"]'); ok("เพิ่มจุด", await got("spotAdd"));
  await page.click('[data-trs="spot"]'); await page.click('[data-pick="clue"]'); await page.fill("#ask-in", "ข้างต้นไม้"); await page.click("[data-ok]"); ok("แก้คำใบ้", await got("spotEdit", (d) => d.id === "t1" && d.clue === "ข้างต้นไม้"));
  await page.click('[data-trs="spot"]'); await page.click('[data-pick="test"]'); await page.click('[data-pick="mimic"]'); ok("ลองจุดแบบเจอมิมิค", await got("spotTest", (d) => d.trap === "mimic"));
  const show = (d) => fire("ui:data", { kind: "ext", data: { id: "treasure", data: { ...DATA, ...d } } }), has = (q) => page.$(q).then((e) => !!e);
  await page.click('[data-trs="moveGo"]'); ok("หน้ารวม: ปุ่มขยับ", await got("moveGo", (d) => d.id === "t1"));
  const T2 = { ...DATA.spots[0], id: "t2", name: "หอคอย", busy: false }; await show({ near: "t2", spots: [DATA.spots[0], T2] });
  ok("ยืนใกล้หีบ: เห็นเฉพาะใบนั้น และขอหีบตัวอย่าง", (await got("moveStart", (d) => d.id === "t2")) && /หอคอย/.test(await text()) && !/สะพาน/.test(await text()) && !(await has('[data-trs="spotAdd"]')) && await page.$eval('[data-trs="move"]', (e) => e.disabled));
  await show({ near: "t2", spots: [DATA.spots[0], T2], edit: { id: "t2", dirty: false } }); await page.click('[data-trs="step"][data-v="100"]'); await page.click('[data-trs="move"][data-id="left"]'); await page.click('[data-trs="ground"]');
  ok("ขยับตามระยะที่เลือก · ยังไม่แก้ = บันทึกไม่ได้", (await got("move", (d) => d.to === "left" && d.step === 100)) && (await got("moveGround")) && await page.$eval('[data-trs="moveSave"]', (e) => e.disabled));
  await show({ near: "", spots: [DATA.spots[0], T2], edit: { id: "t2", dirty: true } }); await page.screenshot({ path: "/tmp/tr-move.png" }); await page.click('[data-trs="moveSave"]'); await page.click('[data-trs="moveReset"]'); ok("แก้ค้างไว้: เดินออกก็ยังอยู่หน้าเดิม บันทึก / ยกเลิกได้", (await got("moveSave")) && (await got("moveReset")));
  await page.click('[data-trs="spotDel"]'); await page.click("[data-ok]"); ok("ลบใบที่ยืนใกล้ หลังยืนยัน", await got("spotDel", (d) => d.id === "t2"));
  await show({ near: "t2", spots: [DATA.spots[0], T2], edit: { id: "t2", dirty: false } }); await page.click('[data-trs="all"]'); await show({ near: "t2", spots: [DATA.spots[0], T2] }); ok("ดูทุกจุด แล้วกลับมาหีบตรงหน้าได้", (await got("moveEnd")) && /สะพาน/.test(await text()) && await has('[data-trs="one"]')); await page.click('[data-trs="one"]'); ok("กลับมาแล้วเห็นใบเดียว", !/สะพาน/.test(await text()));
  await page.waitForTimeout(2200); ok("ถามตำแหน่งใหม่เองระหว่างเปิดเมนู", (await page.evaluate(() => window.sent)).some((x) => x.action === "xGet" && x.ext === "treasure"));
  await show({}); ok("เดินออกห่าง = กลับหน้ารวม", await has('[data-trs="spotAdd"]'));
  await page.click('[data-trs="tab"][data-id="loot"]'); ok("แท็บรางวัล: โอกาสจริง + ไอเทม", /75 \(โอกาสจริง 75%\)/.test(await text()) && /อัญมณี/.test(await text()));
  await page.click('[data-trs="itemAdd"][data-id="epic"]'); await page.click('[data-pick="gem"]'); await page.waitForSelector("#ask-in"); await page.fill("#ask-in", "3"); await page.click("[data-ok]"); await page.waitForFunction(() => /โอกาสได้/.test(document.getElementById("sheet-box").textContent)); await page.fill("#ask-in", "40"); await page.click("[data-ok]");
  ok("เพิ่มไอเทมในหีบ: จำนวนแล้วโอกาส", await got("itemSet", (d) => d.grade === "epic" && d.id === "gem" && d.n === 3 && d.chance === 40));
  ok("v1.10.0 ไม่มีแท็บราคา + ร้านแล้ว", !(await page.$('[data-trs="tab"][data-id="shop"]')));
  await page.click('[data-trs="tab"][data-id="set"]'); await page.click('[data-trs="set"][data-id="trapPct"]'); await page.fill("#ask-in", "15"); await page.click("[data-ok]"); await page.click('[data-trs="lid"][data-k="z"]');
  await page.click('[data-trs="openWith"][data-v="f"]'); ok("สลับวิธีเปิดหีบ", await got("settings", (d) => d.openWith === "f"));
  await page.click('[data-trs="set"][data-id="mapWait_rare"]'); await page.fill("#ask-in", "45"); await page.click("[data-ok]"); ok("ตั้งคูลดาวน์แผนที่", await got("settings", (d) => d.mapWait_rare === 45));
  await page.click('[data-trs="clockOn"][data-v=""]'); await page.click('[data-trs="set"][data-id="clockRangeM"]'); await page.fill("#ask-in", "150"); await page.click("[data-ok]"); ok("ตั้งเสียงนาฬิกา", (await got("settings", (d) => d.clockOn === false)) && (await got("settings", (d) => d.clockRangeM === 150)));
  await page.click('[data-trs="stepColor"][data-v="#7fd4ff"]'); await page.click('[data-trs="stepOther"]'); await page.fill("#ask-in", "zz"); await page.click("[data-ok]"); await page.fill("#ask-in", "12ab34"); await page.click("[data-ok]");
  ok("เลือกสีรอยเท้า + ใส่สีเอง", (await got("settings", (d) => d.stepColor === "#7fd4ff")) && (await got("settings", (d) => d.stepColor === "#12ab34")) && !(await got("settings", (d) => d.stepColor === "#zz")));
  ok("ตั้งโอกาสกับดัก + ขยับฝา", (await got("settings", (d) => d.trapPct === 15)) && (await got("lid", (d) => d.z === 5)) && !/undefined|NaN/.test(await text()));
  await page.screenshot({ path: "/tmp/tr-admin2.png" });
  await fire("ui:data", { kind: "ext", data: { id: "treasure", data: { ...DATA, bag: false, spots: [], curfewNow: null } } });
  ok("ไม่มีกระเป๋า = เตือน · อ่านเวลาไม่ได้ = เตือน", !!(await page.$(".trs-warn")) && /อ่านเวลาในเกมไม่ได้/.test(await text()));
  ok("ไม่มี error ในหน้า", errs.length === 0); if (errs.length) console.log(errs);
  await b.close();
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
