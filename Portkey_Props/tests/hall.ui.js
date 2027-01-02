// เทสแท็บ 🎉 อีเวนต์ ในหน้า 🏛 ห้องโถงใหญ่ (เมนู ADMIN จริง) + แผงปักมุม
// รัน: node Portkey_Props/tests/hall.ui.js   (SHOT=ไฟล์ = เก็บภาพ)
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const REPO = path.join(__dirname, "..", "..");
const ALL = [["pie", "พายฟักทอง", "🥧", "food"], ["candy", "ลูกอม", "🍬", "food"], ["wand", "ไม้กายสิทธิ์", "🪄", "other"]].map(([id, label, icon, cat]) => ({ id, label, icon, image: "", cat }));
const ev = (id, o) => ({ id, name: "งานเลี้ยงฮาโลวีน", icon: "🎃", need: "table", items: [ALL[0], ALL[1]], min: 5, long: 20, when: { on: false, days: [], time: "20:00" }, ribbon: true, banner: "", last: "", why: "", ...o });
const hall = (o) => ({
  list: [
    ev("eva"),
    ev("evb", { name: "ประกาศคะแนนบ้าน", icon: "🏆", long: 15, items: [], when: { on: true, days: [5], time: "20:00" } }),
    ev("evc", { name: "งานเต้นรำยูลบอล", icon: "💃", need: "dance", long: 30, why: "ยังไม่ได้ปักขอบเขตห้อง" }),
  ],
  run: null, zone: null, bag: true, all: null, cats: null, ...o,
});
const state = (h) => ({ perms: { propsMeals: true, propsSeats: true, propsEvents: true }, total: 0, max: 100, near: [], found: 0, recent: [], flags: {}, settings: { keys: {}, labels: {} }, key: "home", rangeM: 100, meal: null, seats: null, hall: h });
const TYPES = { ".css": "text/css", ".html": "text/html", ".js": "application/javascript" };

(async () => {
  let pass = 0, fail = 0;
  const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i === undefined ? "" : JSON.stringify(i)); } };
  const b = await chromium.launch(), page = await b.newPage({ deviceScaleFactor: 2, viewport: { width: 1500, height: 1000 } }), errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  await page.route("http://sx.test/**", (route) => {
    const u = new URL(route.request().url()).pathname, f = u.startsWith("/Portkey_Props/") ? path.join(REPO, u) : path.join(REPO, "sixski-admin", u);
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] || "application/octet-stream" });
  });
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => window.sent.push([n, p ? JSON.parse(p) : null]); });
  await page.goto("http://sx.test/ui/index.html");
  const fire = (n, d) => page.evaluate(([k, x]) => window.dispatchEvent(new CustomEvent(k, { detail: x })), [n, d]);
  await fire("ui:boot", {
    head: true, perms: {}, me: { name: "Boss", id: "1" }, state: {}, players: [],
    exts: [{ id: "hall", script: "/Portkey_Props/ui/sixski-props.js", style: "/Portkey_Props/ui/sixski-props.css" }],
    menu: { items: [{ id: "hall", kind: "page", page: "hall", name: "ห้องโถงใหญ่", ranks: [] }] },
  });
  await page.waitForTimeout(500);
  await page.evaluate(() => go("hall"));
  const data = (h, id = "hall") => fire("ui:data", { kind: "ext", data: { id, data: state(h) } });
  const text = () => page.$eval("#content", (e) => e.innerText);
  const last = () => page.evaluate(() => JSON.stringify(window.sent.at(-1)));
  const count = () => page.evaluate(() => window.sent.length);
  const blur = () => page.evaluate(() => document.activeElement.blur());
  const shot = async (n) => {
    if (!process.env.SHOT) return;
    for (const dark of [false, true]) {
      await page.evaluate((d) => { if (!!win.dark !== d) document.getElementById("btn-dark").click(); }, dark);
      await page.waitForTimeout(150);
      await (await page.$("#win, .win, body")).screenshot({ path: `${process.env.SHOT}-${n}-${dark ? "dark" : "light"}.png` });
    }
    await page.evaluate(() => { if (win.dark) document.getElementById("btn-dark").click(); });
  };

  let t, s, k;
  await data(hall()); await page.waitForTimeout(200);
  await page.click("[data-pp='tab'][data-v='event']");
  t = await text(); ok("รายการ: เวลา ความยาว และเหตุผลที่เริ่มไม่ได้", /เริ่มเอง · นาน 20 นาที/.test(t) && /ศุกร์ 20:00 · นาน 15 นาที/.test(t) && /ยังไม่ได้ปักขอบเขตห้อง/.test(t), t);
  await page.click("[data-pp='evstart'][data-id='eva']"); s = await last(); ok("เริ่มเลย", /hallStart/.test(s) && /"eva"/.test(s) && /"ext":"hall"/.test(s), s);
  await data(hall({ run: { id: "eva", left: 12, joined: 18, done: 4 } }));
  t = await text(); ok("กำลังจัด: งานอื่นกดเริ่มไม่ได้", /เหลือ 12 นาที · ร่วมแล้ว 18 คน · ได้รางวัล 4 คน/.test(t) && (await page.$$("[data-pp='evstart'][disabled]")).length === 2, t);
  await shot("list");
  await page.click("[data-pp='evend']"); await page.click("#sheet [data-ok]"); s = await last(); ok("จบงาน (ถามก่อน)", /hallEnd/.test(s), s);

  await data(hall()); await page.click("[data-pp='evopen'][data-id='eva']");
  t = await text(); ok("หน้าแก้: ของที่ไม่ค่อยใช้พับไว้", /ผู้เล่นต้องทำอะไร/.test(t) && /พายฟักทอง/.test(t) && /ธงบ้านไม่เปลี่ยน/.test(t) && !/จัดงานนาน|ขอบเขตห้อง/.test(t), t);
  await shot("edit");
  await page.click("[data-pp='evneed'][data-v='room']"); s = await last(); ok("เลือกเงื่อนไข", /hallSet/.test(s) && /"need":"room"/.test(s) && /"id":"eva"/.test(s), s);
  await data(hall({ list: [ev("eva", { need: "room", why: "ยังไม่ได้ปักขอบเขตห้อง" })] }));
  await page.click("[data-pp='evzone']"); s = await last(); ok("ปักมุมห้อง", /hallZone/.test(s), s);
  await shot("zone");
  await data(hall({ zone: { n: 4, here: true }, list: [ev("eva", { need: "room", min: 30 })] }));
  t = await text(); ok("ปักแล้ว + เตือนเวลาเกิน", /ปักแล้ว 4 มุม · ตอนนี้คุณอยู่ในห้อง/.test(t) && /นานกว่าเวลาจัดงาน/.test(t), t);

  await data(hall()); await page.click("[data-pp='evstep'][data-k='min'][data-v='1']"); s = await last(); ok("กด ＋", /"min":6/.test(s), s);
  await page.click("[data-pp='evmore']"); await page.fill("#ev-long", "45"); await blur(); s = await last(); ok("พิมพ์ความยาว", /"long":45/.test(s), s);
  k = await count(); await page.fill("#ev-long", "0"); await blur(); ok("ค่าผิดไม่ส่ง", (await count()) === k);
  await page.click("[data-pp='evwhen'][data-v='1']"); s = await last(); ok("ตามเวลา", s.includes('"when":{"on":true}'), s);
  await data(hall({ list: [ev("eva", { banner: "Gryffindor", when: { on: true, days: [5, 6], time: "20:00" } })] }));
  t = await text(); ok("สรุปวันและธง", /ศ ส 20:00/.test(t) && /ธงบ้าน กริฟฟินดอร์/.test(t), t);
  await shot("more");
  await page.click("[data-pp='evday'][data-v='5']"); s = await last(); ok("เอาวันออก", s.includes('"days":[6]'), s);
  await page.click("[data-pp='evday'][data-v='all']"); s = await last(); ok("ทุกวัน", s.includes('"days":[]'), s);
  await page.fill("#ev-time", "9.30"); await blur(); s = await last(); ok("พิมพ์เวลา", /"time":"09:30"/.test(s), s);
  k = await count(); await page.fill("#ev-time", "25:00"); await blur(); ok("เวลาผิดไม่ส่ง", (await count()) === k && (await page.inputValue("#ev-time")) === "20:00");
  await page.click("[data-pp='evflag']"); await page.click("[data-pick='Slytherin']"); s = await last(); ok("ธงบ้าน", /"banner":"Slytherin"/.test(s), s);
  await page.click("[data-pp='evrib']"); s = await last(); ok("ปิดริบบิ้น", /"ribbon":false/.test(s), s);
  await page.click("[data-pp='evicon']"); await page.click("[data-pick='🎄']"); s = await last(); ok("ไอคอน", /"icon":"🎄"/.test(s), s);

  // v1.15.0 🪑 โต๊ะ
  await data(hall({ zone: { n: 4, here: true }, list: [ev("eva", { need: "room" })] }));
  await page.locator("[data-pp='evnpc']").last().scrollIntoViewIfNeeded(); await shot("room");
  await page.click("[data-pp='evnpc'][data-v='hall']"); s = await last(); ok("ซ่อน NPC ในห้องโถง", /hallSet/.test(s) && /"npc":"hall"/.test(s), s);
  await data(hall({ npc: false, list: [ev("eva", { npc: "hall" })] })); t = await text(); ok("งานนั่งโต๊ะซ่อน NPC ได้ + ปักห้อง + เตือนไม่มี Portkey_NPC", /ต้องใช้ Portkey_NPC/.test(t) && /ขอบเขตห้อง/.test(t), t);
  await data(hall({ npc: true, zone: { n: 4, here: true }, tables: { found: 0 }, list: [ev("eva", { need: "room", npc: "map" })] })); t = await text(); ok("ทั้งแมป + เตือนยังไม่ค้นหาโต๊ะ", /ทุกคนไม่เห็น NPC/.test(t) && /ค้นหาโต๊ะในแท็บโต๊ะ/.test(t), t);
  await data(hall({ zone: { n: 4, here: true }, list: [ev("eva", { need: "room" })] }));
  { const x = await page.$("[data-pp='evhush']"); await x.click(); const m = await page.evaluate(() => JSON.stringify(window.sent.at(-1))); ok("ปิดเสียงคนในห้องโถง", /"hush":false/.test(m), m); }
  ok("ไม่ซ่อน NPC = ไม่มีสวิตช์ล้าง", !(await page.$("[data-pp='evsweep']"))); await data(hall({ zone: { n: 4, here: true }, list: [ev("eva", { need: "room", npc: "hall" })] })); await page.locator("[data-pp='evsweep']").scrollIntoViewIfNeeded(); await shot("sweep"); await page.click("[data-pp='evsweep']"); s = await last(); ok("ปิดล้างคนนั่ง", /"sweep":false/.test(s), s);
  await page.click("[data-pp='evtables']"); s = await last(); ok("สวิตช์เก็บโต๊ะระหว่างงาน", /"tables":true/.test(s), s);
  await data(hall()); ok("งานนั่งโต๊ะไม่มีสวิตช์", !(await page.$("[data-pp='evtables']")));
  const kind = (group, label, n, on) => ({ id: `${group}:${label}`, label, group, n, on }), tb = (o) => ({ api: true, found: 412, n: 396, out: false, event: "", people: 0, scanning: false, groups: [{ id: "main", kinds: [kind("main", "SM_HW_GH_BenchFrame", 96, true), kind("main", "SM_HW_GH_Table", 48, true), kind("main", "SM_HW_GH_TableRunnerGryff", 12, true)] }, { id: "top", kinds: [kind("top", "SM_HW_Plate_Gold", 240, true), kind("top", "SM_HW_Goblet_A", 96, false)] }, { id: "staff", kinds: [kind("staff", "SM_HW_GH_Chair_Faculty", 16, false)] }], ...o });
  await data(hall({ tables: tb({ found: 0, n: 0, groups: [] }) })); await page.click("[data-pp='tab'][data-v='tables']");
  t = await text(); ok("โต๊ะ: ยังไม่ปักห้อง ค้นหาไม่ได้", /ปักมุมห้อง/.test(t) && !!(await page.$("[data-pp='tbscan'][disabled]")) && !/เก็บโต๊ะ/.test(t), t);
  await page.click("[data-pp='tbzone']"); s = await last(); ok("โต๊ะ: ปักมุมห้อง", /hallZone/.test(s), s);
  const Z = { n: 4, here: true };
  await data(hall({ zone: Z, tables: tb({ found: 0, n: 0, groups: [] }) })); await page.click("[data-pp='tbscan']"); s = await last(); ok("โต๊ะ: ค้นหา", /tableScan/.test(s), s);
  await data(hall({ zone: Z, tables: tb() })); await page.click("[data-pp='tbopen'][data-v='main']");
  t = await text(); ok("โต๊ะ: ชื่อไทยและจำนวน", /ม้านั่ง/.test(t) && /ผ้าปูโต๊ะกริฟฟินดอร์/.test(t) && /396 ชิ้นที่เลือกไว้/.test(t) && /เก็บ 1 จาก 2 ชนิด/.test(t), t);
  await shot("tables");
  await page.click("[data-pp='tbkind'][data-id='main:SM_HW_GH_Table']"); s = await last(); ok("โต๊ะ: ติ๊กชนิด", /tablePick/.test(s) && /"id":"main:SM_HW_GH_Table"/.test(s) && /"on":false/.test(s), s);
  await page.click("[data-pp='tbgroup'][data-v='staff']"); s = await last(); ok("โต๊ะ: ติ๊กทั้งหมวด", /"group":"staff"/.test(s) && /"on":true/.test(s), s);
  await page.click("[data-pp='tbout']"); s = await last(); ok("โต๊ะ: เก็บ", /tableOut/.test(s), s);
  await data(hall({ zone: Z, tables: tb({ out: true, people: 7 }) })); await shot("tables-out"); await page.click("[data-pp='tbback']"); t = await page.$eval("#sheet", (e) => e.innerText); await page.click("#sheet [data-ok]"); s = await last(); ok("โต๊ะ: คืน (เตือนคนในห้อง)", /7 คน/.test(t) && /tableBack/.test(s), [t, s]);
  await data(hall()); await page.click("[data-pp='tab'][data-v='event']"); await page.waitForTimeout(100);

  await page.click(".gi.add"); s = await last(); ok("ขอรายการไอเทมของอีเวนต์", /"hallAll":true/.test(s) && /"mealAll":false/.test(s), s);
  await data(hall({ all: ALL, cats: [{ id: "food", label: "อาหาร", icon: "🍎" }, { id: "other", label: "อื่นๆ", icon: "" }] })); await page.waitForTimeout(100);
  ok("หน้าต่างเลือกรางวัล", /เลือกรางวัล/.test(await page.innerText("#sheet-box")) && (await page.innerText("#ml-done")) === "เสร็จ (2)");
  await page.click("[data-pick='i:candy']"); s = await last(); ok("จิ้มรูป = เอาออก", /hallItem/.test(s) && /"item":"candy"/.test(s) && /"on":false/.test(s) && /"id":"eva"/.test(s), s);
  await page.click("#ml-done");

  await data(hall()); await page.click("[data-pp='evdel']"); await page.click("#sheet [data-ok]"); s = await last(); ok("ลบ", /hallDel/.test(s), s);
  await data(hall({ list: [] })); t = await text(); ok("ยังไม่มีอีเวนต์", /ยังไม่มีอีเวนต์/.test(t), t);
  await page.click("[data-pp='evnew']"); await page.fill("#ask-in", "<b>งานใหม่</b>"); await page.click("#sheet [data-ok]");
  s = await last(); const id = (/"id":"(ev[a-z0-9]{4,20})"/.exec(s) || [])[1]; ok("สร้าง", !!id && /hallNew/.test(s), s);
  await data(hall({ list: [ev(id, { name: "<b>งานใหม่</b>", items: [] })] }));
  t = await text(); ok("สร้างเสร็จเปิดหน้าแก้เลย · ชื่อไม่กลายเป็น HTML", /ผู้เล่นต้องทำอะไร/.test(t) && t.includes("<b>งานใหม่</b>"), t);
  await data(null, "props"); ok("ข้อมูลหน้าพร็อพไม่ทับหน้านี้", /ผู้เล่นต้องทำอะไร/.test(await text()));

  // v1.24.0 รางวัลสุ่ม + แบบที่นั่งที่บันทึกไว้
  await data(hall({ list: [ev("eva", { pick: "all", count: 1 })] })); await page.click("[data-pp='evback']").catch(() => {}); await page.click("[data-pp='evopen']"); t = await text(); ok("ผู้เล่นได้: เริ่มที่ครบทุกอย่าง", /ผู้เล่นได้/.test(t) && !/สุ่มกี่ชิ้น/.test(t));
  await page.click("[data-pp='evget'][data-v='random']"); s = await last(); ok("เลือกสุ่ม", /hallSet/.test(s) && /"pick":"random"/.test(s), s);
  await data(hall({ list: [ev("eva", { pick: "random", count: 1 })] })); await shot("random"); await page.click("[data-pp='evcount'][data-v='1']"); s = await last(); ok("สุ่ม 2 ชิ้น", /"count":2/.test(s), s);
  await data(hall({ list: [ev("eva", { pick: "random", count: 9 })] })); k = await count(); await page.click("[data-pp='evcount'][data-v='1']"); ok("สุ่มเกินจำนวนของไม่ได้", (await count()) === k || !/"count":(3|10)/.test(await last()), await last());
  const T = (id, name, o) => ({ id, name, pose: "eat", group: "table", lift: 4, gap: 60, meal: true, n: 184, ...o });
  const seats = (o) => ({ list: [], clusters: [], open: null, total: 0, prop: "", poses: [{ id: "eat", group: "table", th: "นั่งกินข้าว" }, { id: "up", group: "table", th: "นั่งตัวตรง" }, { id: "sit", group: "bench", th: "นั่งไขว่ห้าง" }], groups: [["table", "🍽 โต๊ะอาหาร"], ["bench", "🪑 ม้านั่ง"]], mine: "", like: null, undo: "", copy: null, pull: null, row: null, tpls: [T("t1", "โต๊ะยาว<b>บ้าน"), T("t2", "โต๊ะอาจารย์", { pose: "up", lift: 8, gap: 90, n: 12 }), T("t3", "ม้านั่งดูงาน", { pose: "sit", group: "bench", lift: 0, gap: 70, meal: false, n: 20 })], ...o });
  const sd = (o) => fire("ui:data", { kind: "ext", data: { id: "hall", data: { ...state(hall()), seats: seats(o) } } });
  await sd(); await page.click("[data-pp='tab'][data-v='seats']"); ok("ที่นั่งทั้งหมดก่อน", !/โต๊ะอาจารย์/.test(await text())); await page.click("[data-pp='sview'][data-v='tpl']"); await sd(); t = await text(); await shot("tpl");
  ok("แบบที่บันทึกไว้ · ชื่อไม่กลายเป็น HTML", t.includes("โต๊ะยาว<b>บ้าน") && /นั่งกินข้าว · สูง \+4 ซม. · ห่าง 60 ซม./.test(t) && /ได้อาหาร · ใช้อยู่ 184 ที่/.test(t), t);
  k = await count(); await page.click("[data-pp='tpnew']"); ok("ยังไม่ได้นั่ง = บอกให้ไปนั่ง", (await count()) === k && /ไปนั่ง/.test(await page.innerText("#toast")));
  await sd({ mine: "s1" }); await page.click("[data-pp='tpnew']"); await page.fill("#ask-in", "ใหม่"); await page.click("#sheet [data-ok]"); s = await last(); ok("บันทึกแบบ", /seatTplNew/.test(s) && /ใหม่/.test(s), s);
  await page.click("[data-pp='tpput'][data-id='t2']"); s = await last(); ok("วางทีละที่", /seatTplPut/.test(s) && /"t2"/.test(s), s); await page.click("[data-pp='tprow'][data-id='t2']"); s = await last(); ok("วางเป็นแถว", /seatTplRow/.test(s) && /"op":"start"/.test(s), s);
  await sd({ row: { id: "t2", name: "โต๊ะอาจารย์", head: false, n: 0 } }); await page.click("[data-pp='tprow'][data-v='head']"); await sd({ row: { id: "t2", name: "โต๊ะอาจารย์", head: true, n: 3 } }); await shot("row"); await page.click("[data-pp='tprow'][data-v='tail']"); s = await last(); ok("ปักท้ายแถว", /"op":"tail"/.test(s), s); await sd();
  await page.click("[data-pp='tpedit'][data-id='t1']"); await page.fill("#tp-lift", "9"); await page.click("#sheet [data-pick='m:0']"); await page.click("#sheet [data-pick='pose']"); await page.click("#sheet [data-pick='p:up']"); await shot("edit"); ok("เลือกท่าแล้วค่าที่พิมพ์ยังอยู่", (await page.inputValue("#tp-lift")) === "9"); await page.fill("#tp-gap", "5"); k = await count(); await page.click("#sheet [data-ok]"); ok("ระยะห่างผิด = ไม่ส่ง", (await count()) === k);
  await page.fill("#tp-gap", "75"); await page.click("#sheet [data-ok]"); s = await last(); ok("แก้แบบ", /seatTplSet/.test(s) && /"lift":9,"gap":75,"meal":false/.test(s) && /"pose":"up"/.test(s), s);
  await page.click("[data-pp='tpdel'][data-id='t1']"); ok("ลบ บอกว่าที่นั่งยังอยู่", /184 ที่ยังอยู่/.test(await page.innerText("#sheet-box"))); await page.click("#sheet [data-ok]"); ok("ลบแบบ", /seatTplDel/.test(await last()));

  // แผงบอกปุ่มตอนปักมุม
  const p2 = await b.newPage({ viewport: { width: 340, height: 330 }, deviceScaleFactor: 2 });
  await p2.goto("file://" + path.join(REPO, "Portkey_Props/ui/hall.html"));
  for (const [n, dark] of [[4, false], [2, true]]) {
    await p2.evaluate((d) => { document.body.style.background = "#777"; window.dispatchEvent(new CustomEvent("hall:set", { detail: d })); }, { n, dark });
    const x = await p2.evaluate(() => [document.getElementById("m").innerText, document.getElementById("save").className, document.body.className].join("|"));
    ok(`แผงปักมุม ${n} มุม`, x === (dark ? "ปักแล้ว 2 มุม · อย่างน้อย 3 มุม|k off|dark" : "ปักแล้ว 4 มุม|k|"), x);
    if (process.env.SHOT) await p2.screenshot({ path: `${process.env.SHOT}-pin-${dark ? "dark" : "light"}.png` });
  }
  ok("หน้าไม่ error", !errs.length, errs);
  await b.close();
  console.log(`\n${pass}/${pass + fail} passed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
