// เทสโหมดมืดของหน้าต่างผู้เล่น (ร้านค้า ท่าทาง พาหนะ การ์ดนกฮูก) ใช้หน้าจริงของแต่ละระบบ
// node sixski-hud/test/windows-dark.test.js   (SHOT=โฟลเดอร์ = เก็บภาพสว่าง/มืด)
const { chromium } = require("playwright");
const path = require("path"), fs = require("fs");
const REPO = path.join(__dirname, "..", "..");
const img = (r) => "file://" + path.join(REPO, r);
const IT = (i, o) => ({ itemId: `i${i}`, label: ["เมล็ดดิตทานี", "ปุ๋ยเร่งโตสูตรพิเศษของสเปราต์", "น้ำผึ้ง", "ไข่สัตว์"][i % 4], icon: "🌱", price: 5 + i, owned: i, dayLimit: 0, left: null, desc: "ของดีประจำร้าน", ...o });
const M = (i, k, n, cur) => ({ itemId: `m${i}`, kind: k, name: n, img: "", src: "bag", cur });
const W = [
  { n: "shop", dir: "Portkey_Shop", page: "shop.html", ev: "pk:dark", box: ".shopwin", fire: [["pk:data", { id: "s1", name: "ร้านค้า", currency: "ซิกเกิ้ล", money: 340, weight: 12, maxWeight: 200, stock: [0, 1, 2, 3, 4, 5].map((i) => IT(i)), buy: [IT(6)] }]] },
  { n: "emote", dir: "Portkey_Emote", page: "menu.html", ev: "pk:dark", box: ".panel", fire: [["pk:boot", { keys: { menu: "f3", stop: "x", place: "g" } }], ["pk:data", { cats: [["fav", "โปรด"], ["emote", "ท่าทาง"], ["dance", "เต้น"], ["sit", "นั่ง"], ["pose", "โพส"], ["other", "อื่น ๆ"]].map(([id, label]) => ({ id, label, icon: "★" })), favs: ["e1"], list: Array.from({ length: 14 }, (_, i) => ({ id: `e${i}`, cat: "emote", name: `โบกมือแบบที่ ${i + 1}` })) }], ["pk:state", { playing: "e2" }]] },
  { n: "mounts", dir: "Portkey_Mounts", page: "picker.html", ev: "mq:dark", box: "#p", fire: [["mq:list", { tab: "broom", broom: [M(1, "broom", "ไม้กวาดไวลด์ไฟร์", true), M(2, "broom", "ไม้กวาดมูนทริมเมอร์")], animal: [M(3, "animal", "ฮิปโปกริฟฟ์")], fav: ["m2"] }]] },
  { n: "owl", dir: "Portkey_Letter", page: "owl.html", ev: "pl:dark", box: ".card", fire: [["pl:owl", { count: 2, from: "แฮร์รี่" }]] },
];
(async () => {
  let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i === undefined ? "" : JSON.stringify(i)); } };
  const b = await chromium.launch();
  for (const w of W) {
    const page = await b.newPage({ viewport: { width: 1600, height: 900 } }), errs = [];
    page.on("pageerror", (e) => errs.push(e.message)); page.on("requestfailed", (r) => { if (!r.url().startsWith("fw:")) errs.push(r.url()); });
    await page.addInitScript(() => { window.sent = []; window.callEvent = (n) => window.sent.push(n); });
    await page.goto(img(`${w.dir}/ui/${w.page}`)); await page.addStyleTag({ content: "body{background:#6f7f68!important}" });
    const fire = (n, d) => page.evaluate(([a, x]) => window.dispatchEvent(new CustomEvent(a, { detail: JSON.stringify(x) })), [n, d]);
    const look = () => page.$eval(w.box, (e) => { const s = getComputedStyle(e); return s.backgroundColor + s.backgroundImage + s.color; });
    for (const [n, d] of w.fire) await fire(n, d);
    if (w.n === "shop") await page.click("[data-pick]");
    await page.waitForTimeout(700);
    const light = await look(); if (process.env.SHOT) await page.screenshot({ path: path.join(process.env.SHOT, `${w.n}-light.png`) });
    await fire(w.ev, { on: true }); await page.waitForTimeout(100);
    const dark = await look(); if (process.env.SHOT) await page.screenshot({ path: path.join(process.env.SHOT, `${w.n}-dark.png`) });
    await fire(w.ev, { on: false });
    ok(`${w.n}: มืดเปลี่ยนสี แล้วกลับสว่างได้`, light !== dark && (await look()) === light);
    ok(`${w.n}: อยู่ในจอ ไม่มี error`, !errs.length && await page.$eval(w.box, (e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }), errs);
    await page.close();
  }
  await b.close();
  // ฝั่ง client: ถามค่าตอนเริ่ม และส่งต่อให้หน้าที่เปิดอยู่
  for (const [d, ev] of [["Portkey_Shop", "pk:dark"], ["Portkey_Emote", "pk:dark"], ["Portkey_Mounts", "mq:dark"], ["Portkey_Letter", "pl:dark"], ["Portkey_Farm", "pick:dark"]]) {
    const s = fs.readFileSync(path.join(REPO, d, "client", "main.js"), "utf8");
    ok(`${d}: client ฟัง portkey:dark ถามค่าเริ่มต้น และส่ง ${ev} ตอนหน้าพร้อม`, s.includes('Events.on("portkey:dark"') && s.includes('Events.emit("portkey:darkWho"') && s.split(`"${ev}"`).length === 3);
    ok(`${d}: หน้าเว็บรับ ${ev}`, fs.readdirSync(path.join(REPO, d, "ui")).some((f) => /\.(js|html)$/.test(f) && fs.readFileSync(path.join(REPO, d, "ui", f), "utf8").includes(`"${ev}"`)));
  }
  console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
})();
