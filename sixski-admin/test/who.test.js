// เทส v1.35.0 ปุ่มรายคนของระบบอื่นในหน้าผู้เล่น (บ้าน เลเวล สกิล แต่งตัว บัตร วิชา ไม้ ผงฟลู สัตว์) ใช้หน้าจริงของทุกระบบ · node sixski-admin/test/who.test.js [โฟลเดอร์เก็บรูป]
const fs = require("fs"), path = require("path"); const { chromium } = require("playwright");
const REPO = path.join(__dirname, "..", ".."), OUT = process.argv[2];
let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i === undefined ? "" : JSON.stringify(i).slice(0, 500)); } };
const SP = (key, en, th, cat, x = {}) => ({ key, en, th, cat, forbidden: false, always: false, starter: false, scroll: true, img: "", scrollImg: "", y1: false, ...x });
const STATE = {
  dorm: { perms: { reset: true, outfit: true, view: true }, who: { key: "acc4", online: true, house: "Ravenclaw", at: 1798380000000, scores: { Gryffindor: 1, Ravenclaw: 9 }, note: "" } },
  dungeon: { perms: {}, maxLv: 50, settings: {}, list: [], who: { acc: "acc4", lv: 12, exp: 300, need: 1200 } },
  skills: { perms: { skillsGrant: true, skillsScroll: true }, bag: true, spellCats: { force: "ผลัก", essential: "พื้นฐาน" }, talentCats: { core: "Core" }, spells: [SP("accio", "Accio", "ดึง", "force"), SP("stupefy", "Stupefy", "สตัน", "essential", { starter: true }), SP("depulso", "Depulso", "ผลัก", "force")],
    talents: [{ key: "swift", en: "Swift", th: "หลบ", cat: "core", lv: 5, needs: null, y1: true, img: "" }], who: { sid: "4", lv: 12, year: 2, loaded: true, spells: ["stupefy", "accio"], talents: [], bagSpells: ["depulso"], bagTalents: [] } },
  pkcreator: { canOpen: true, s: {}, form: null },
  studenid: { list: [], settings: {}, who: { key: "c77", name: "Luna", year: 2, house: "Ravenclaw", studentId: "482913", dob: "12 March", nationality: "British", given: true, photo: true, role: "student" } },
  school: { pending: [], who: { key: "c77", year: 2, enrolled: { 1: ["คาถา"], 2: ["ปรุงยา", "บินไม้กวาด"] } } },
  wand: { styles: [{ name: "เรียบ", colors: [{ code: "s1", name: "ดำ" }] }], handles: [{ name: "เกลียว", colors: [{ code: "h1", name: "ทอง" }] }], who: { key: "c77", online: true, wand: "ไม้โอ๊ก แกนขนหางยูนิคอร์น", got: true, look: "เรียบ ดำ", skin: false } },
  warp: { perms: {}, houses: [["Gryffindor", "กริฟฟินดอร์"]], total: 2, stations: [{ id: "f1", name: "ห้องโถงใหญ่", floo: true, on: true, cat: "ปราสาท", house: "" }, { id: "f2", name: "ฮอกส์มี้ด", floo: true, on: true, cat: "หมู่บ้าน", house: "" }], who: { acc: "acc4", ids: ["f1"] } },
  pets: { perms: {}, comp: {}, wild: [], who: { sid: "4", today: 3, old: 0, pets: [{ id: "b1", name: "ฟู <b>", th: "พัฟสคีน", em: "🐾", img: "", star: 2, feed: 80, guard: false, happy: 70, mood: "ร่าเริง", lv: 3, out: true }] } },
};
const SCRIPT = { dorm: "Portkey_Dormitory/ui/admin-page", dungeon: "sixski-dungeon/ui/admin-page", skills: "Portkey_Skills/ui/admin-page", pkcreator: "Portkey_creator/ui/admin-page", studenid: "Portkey_studenid/ui/admin-page", school: "Portkey_School/ui/admin-school", wand: "Portkey_School/ui/admin-wand", warp: "sixski-warp/ui/admin-page", pets: "sixski-pets/ui/admin-page" };
const PERM = ["dash", "warp", "heal", "revive", "needs", "goto", "bring", "warn", "kick", "ban", "whoDorm", "whoLevel", "whoSkill", "whoScroll", "whoDress", "whoCard", "whoSchool", "whoWand", "whoFloo", "whoPets"];
(async () => {
  const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 860 }, deviceScaleFactor: OUT ? 2 : 1 });
  page.setDefaultTimeout(4000); const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.route("**/*", (r) => { const u = new URL(r.request().url()); if (u.host !== "sx.test") return r.abort(); const f = path.join(/^\/(Portkey_|sixski-)/.test(u.pathname) ? REPO : path.join(REPO, "sixski-admin"), u.pathname); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: "" });
    return r.fulfill({ body: fs.readFileSync(f), contentType: { ".css": "text/css", ".html": "text/html", ".js": "application/javascript", ".png": "image/png" }[path.extname(f)] || "application/octet-stream" }); });
  await page.addInitScript((ST) => {
    window.sent = []; window.gets = []; window.STATE = ST;
    window.fire = (n, d) => window.dispatchEvent(new CustomEvent(n, { detail: d }));
    window.push = (id) => fire("ui:data", { kind: "ext", data: { id, data: JSON.parse(JSON.stringify(window.STATE[id])) } });
    window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; if (!d) return; if (d.action === "xGet") { window.gets.push([d.ext, d.opts]); setTimeout(() => window.push(d.ext), 5); } if (d.action === "xAct") window.sent.push([d.ext, d.t, d.data]); };
  }, STATE);
  await page.goto("http://sx.test/ui/index.html");
  const exts = Object.keys(SCRIPT).map((id) => ({ id, script: `/${SCRIPT[id]}.js`, style: fs.existsSync(path.join(REPO, `${SCRIPT[id].replace(/admin-(school|wand)$/, "admin-page")}.css`)) ? `/${SCRIPT[id].replace(/admin-(school|wand)$/, "admin-page")}.css` : "" }));
  await page.evaluate(([ex, pm]) => fire("ui:boot", { head: false, lv: 1, perms: Object.fromEntries(pm.map((k) => [k, true])), me: { name: "Ann", id: "2" }, state: {}, exts: ex,
    players: [{ id: "2", nickname: "Ann", lv: 1 }, { id: "4", nickname: "Luna Hazel", lv: 99, sub: "Discord: luna" }], menu: { items: [{ id: "players", kind: "page", page: "players", name: "ผู้เล่น" }], shortcuts: {} } }), [exts, PERM]);
  await page.waitForTimeout(500);
  await page.evaluate(() => { go("players"); fire("ui:data", { kind: "plInfo", data: { id: "4", hp: 80, food: 50, water: 60, money: 1250, galleon: 3, warns: 0, house: "Ravenclaw" } }); });
  const shot = async (n) => { if (!OUT) return; await page.screenshot({ path: path.join(OUT, `who-${n}-light.png`) }); await page.evaluate(() => fire("ui:dark", { on: true })); await page.waitForTimeout(100); await page.screenshot({ path: path.join(OUT, `who-${n}-dark.png`) }); await page.evaluate(() => fire("ui:dark", { on: false })); };
  const T = (s) => page.$eval(s, (e) => e.innerText).catch(() => ""), sent = () => page.evaluate(() => window.sent.splice(0)), wait = (ms = 60) => page.waitForTimeout(ms);
  const same = (n, a, w) => ok(n, JSON.stringify(a) === JSON.stringify(w), a);
  await page.click('[data-px-row="i4"]'); await page.click('[data-px="more"]'); await wait();
  { const t = await T(".adm-pl-in"); ok("แผงมีครบ 9 ปุ่ม เรียงเป็นแถว", ["🏰 บ้าน", "⭐ เลเวล", "✨ สกิล", "🪞 แต่งตัวใหม่", "🎓 ข้อมูลนักเรียน", "📚 วิชาเรียน", "🪄 ไม้กายสิทธิ์", "🔥 ผงฟลู", "🐶 สัตว์เลี้ยง"].every((x) => t.includes(x)) && t.indexOf("ตัวละคร") < t.indexOf("การเรียน") && t.indexOf("การเรียน") < t.indexOf("อื่นๆ") && t.indexOf("อื่นๆ") < t.indexOf("ลงโทษ"), t); }
  await shot("panel");
  const open = async (id) => { await page.click(`[data-px="who:${id}"]`); await wait(); };
  const close = async () => { await page.click("#sheet-box [data-cancel]"); await wait(30); };
  // 🏰 บ้าน
  await open("dorm"); same("ขอข้อมูลด้วยเลข ID ในเกม", await page.evaluate(() => gets.at(-1)), ["dorm", { who: { sid: "4" } }]);
  ok("บ้าน: ตราจริง 4 บ้าน บ้านปัจจุบันกดไม่ได้", (await page.$$eval(".adm-wh-cr img", (l) => l.filter((i) => i.naturalWidth > 20).length)) === 4 && await page.$eval(".adm-wh-cr .now", (e) => e.disabled && /เรเวนคลอ/.test(e.innerText)));
  ok("บ้าน: ยังไม่เลือก = กดย้ายไม่ได้", await page.$eval('[data-wh="save"]', (e) => e.disabled));
  await page.click('[data-wh="pick|Gryffindor"]'); ok("บ้าน: บอกว่าย้ายจากไหนไปไหน", /เรเวนคลอ ➡ กริฟฟินดอร์/.test(await T("#sheet-box"))); await shot("dorm");
  await page.click('[data-wh="save"]'); same("บ้าน: ย้าย", await sent(), [["dorm", "move", { key: "acc4", house: "Gryffindor" }]]);
  await page.click('[data-wh="reset"]'); same("ปุ่มอันตราย: กดครั้งแรกยังไม่ส่ง", await sent(), []); ok("ปุ่มถามให้กดซ้ำ", /กดอีกครั้ง/.test(await T('[data-wh="reset"]')));
  await page.click('[data-wh="reset"]'); same("กดซ้ำจึงส่ง", await sent(), [["dorm", "reset", { key: "acc4" }]]);
  await page.evaluate(() => { STATE.dorm.who = { key: "acc4", online: true, house: "", note: "ยังไม่ได้คัดสรร" }; push("dorm"); }); ok("ยังไม่มีบ้าน: ข้อความและปุ่มใส่บ้าน", /ยังไม่มีบ้าน/.test(await T("#sheet-box")) && /ใส่บ้านให้/.test(await T("#sheet-box")) && !(await page.$('[data-wh="reset"]'))); await shot("nohouse");
  await page.click('[data-wh="pick|Slytherin"]'); await page.click('[data-wh="save"]'); same("ใส่บ้าน", await sent(), [["dorm", "give", { key: "acc4", house: "Slytherin" }]]); await close();
  // ⭐ เลเวล
  await open("dungeon"); await page.fill("#dn-w-exp", "500"); await page.evaluate(() => push("dungeon")); ok("ข้อมูลมาใหม่ ช่องที่พิมพ์อยู่ไม่หาย", await page.$eval("#dn-w-exp", (e) => e.value) === "500"); await shot("level");
  await page.click('[data-wh="exp|-1"]'); same("หัก EXP", await sent(), [["dungeon", "expAdd", { acc: "acc4", n: -500 }]]);
  await page.fill("#dn-w-lv", "99"); await page.click('[data-wh="lv"]'); same("เลเวลเกินเพดาน = ไม่ส่ง", await sent(), []); await page.fill("#dn-w-lv", "20"); await page.click('[data-wh="lv"]'); same("ตั้งเลเวล", await sent(), [["dungeon", "lvSet", { acc: "acc4", lv: 20 }]]); await close();
  // ✨ สกิล
  await open("skills"); await shot("skills"); await page.click('[data-wh="set|accio|0"]'); await page.click('[data-wh="scroll|depulso"]'); same("ถอนและให้คัมภีร์", await sent(), [["skills", "set", { sid: "4", kind: "spell", key: "accio", on: false }], ["skills", "scroll", { sid: "4", kind: "spell", key: "depulso", count: 1 }]]);
  ok("คาถาเริ่มต้นถอนไม่ได้", !(await page.$('[data-wh^="set|stupefy"]'))); await page.click("#sk-w-q"); await page.keyboard.type("depu", { delay: 5 }); ok("ค้นหาแล้วพิมพ์ต่อได้ ไม่หลุดช่อง", await page.$eval("#sk-w-q", (e) => e.value) === "depu" && !/Accio/.test(await T("#sheet-box"))); await page.fill("#sk-w-q", "");
  await page.click('[data-wh="kind|talent"]'); await page.click('[data-wh="bulk|core|1"]'); await page.click('[data-wh="bulk|core|1"]'); same("ให้ Talent ทั้งหมวด", await sent(), [["skills", "bulk", { sid: "4", kind: "talent", cat: "core", on: true }]]); await close();
  // 🪞 แต่งตัวใหม่
  await page.click('[data-px="who:pkcreator"]'); await wait(); await page.click("#sheet-box [data-ok]"); same("แต่งตัวใหม่ ถามก่อนแล้วส่ง", await sent(), [["pkcreator", "openFor", { id: "4" }]]);
  // 🎓 📚 🪄
  await open("studenid"); await page.click('[data-wh="year|4"]'); ok("ข้ามชั้น: เตือน", /ข้าม 2 ชั้น/.test(await T("#sheet-box"))); await shot("student"); await page.click('[data-wh="save"]'); await page.click('[data-wh="pos|prefect"]'); same("ตั้งปีและตำแหน่ง", await sent(), [["studenid", "setYear", { keys: ["c77"], year: 4 }], ["studenid", "setPos", { keys: ["c77"], pos: "prefect" }]]); await close();
  await open("school"); await shot("school"); await page.click('[data-wh="un|2|1"]'); await page.click('[data-wh="un|2|1"]'); same("เอาวิชาออก", await sent(), [["school", "unenroll", { key: "c77", year: 2, subject: "บินไม้กวาด" }]]); await close();
  await open("wand"); await shot("wand"); await page.click('[data-wh="give"]'); same("ไม่เลือกสกิน = ไม่ส่ง", await sent(), []); await page.evaluate(() => { const e = document.getElementById("wd-w-style"); e.value = "s1"; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); }); await page.click('[data-wh="give"]'); same("ให้สกินไม้", await sent(), [["wand", "giveSkin", { key: "c77", style: "s1", handle: "" }]]); await close();
  // 🔥 🐶
  await open("warp"); await shot("floo"); await page.click('[data-wh="pToggle|f2"]'); await page.click('[data-wh="pReset"]'); await page.click('[data-wh="pReset"]'); same("ผงฟลู", await sent(), [["warp", "pToggle", { acc: "acc4", place: "f2" }], ["warp", "pReset", { acc: "acc4" }]]); await close();
  await open("pets"); await shot("pets"); ok("ชื่อสัตว์ไม่ถูกรันเป็นโค้ด", /ฟู <b>/.test(await T("#sheet-box"))); await page.click('[data-wh="compKill|b1"]'); await page.click('[data-wh="compKill|b1"]'); same("ลบสัตว์", await sent(), [["pets", "compKill", { sid: "4", id: "b1" }]]);
  await page.evaluate(() => { STATE.pets.who = { gone: true }; push("pets"); }); ok("ผู้เล่นออกเกมระหว่างเปิดดู", /ออกไปแล้ว/.test(await T("#sheet-box"))); await close();
  // คนที่ไม่ออนไลน์
  await page.evaluate(() => { fire("ui:data", { kind: "plAll", data: [{ acc: "acc9", id: "", nickname: "Olga", house: "Slytherin", lv: 99, seen: 1 }] }); }); await page.click('[data-px="tab:all"]'); await page.click('[data-px-row="aacc9"]'); await wait(); if (!(await page.$(".adm-pl-in"))) await page.click('[data-px="more"]'); await wait();
  { const t = await T(".adm-pl-in"); ok("ออฟไลน์: เหลือเฉพาะที่ทำได้", ["🏰 บ้าน", "⭐ เลเวล", "🎓", "📚", "🪄", "🔥"].every((x) => t.includes(x)) && !/สกิล|แต่งตัว|สัตว์|เตือน|กระเป๋า/.test(t), t); } await shot("offline");
  await open("dungeon"); same("ออฟไลน์: ขอด้วยบัญชี", await page.evaluate(() => gets.at(-1)), ["dungeon", { who: { acc: "acc9" } }]); await close();
  // Helper ไม่เห็นปุ่มพวกนี้ แม้มีสิทธิ์ของระบบอื่น
  await page.evaluate(() => { S.perms = { ...S.perms, dash: false }; PX.tab = "on"; PX.open = PX.more = "i4"; renderAll(); }); ok("Helper: ไม่มีปุ่มของระบบอื่น", !(await page.$('[data-px^="who:"]')) && !!(await page.$('[data-px="heal"]')));
  // หน้าเดิมของแต่ละระบบยังเปิดได้ ไม่พังเมื่อไม่มีรายชื่อแล้ว
  ok("ไม่มี error ในหน้า", !errs.length, errs);
  await b.close(); console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
})();
