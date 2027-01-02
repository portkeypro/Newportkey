// เทสฝั่งเซิร์ฟ Portkey_Farm v3.0.0 (เซิร์ฟจำลอง): node Portkey_Farm/test/server.test.js
// เมนู ADMIN (sixski-admin) · สิทธิ์ · มานา (sixski-hud) · ผูกตัวละคร · ย้ายข้อมูลเก่า · โหมดวางในเกม · /farmcheck
const { world, last, runner, eq, yes } = require("./world.js");
const fs = require("fs"), path = require("path");
const { t, done } = runner();

const TYPE = { id: "t1", name: "มะเขือ", enabled: true, size: "m", seed: "seed_test", stages: [{ model: "", scale: 1, sec: 60 }, { model: "", scale: 1, sec: 0 }], yields: [{ itemId: "crop_test", min: 2, max: 2 }], seedReturnPct: 0, maxPerPlayer: 0 };
const POINT = { id: "pt1", name: "กระถางทดสอบ", propId: "", model: "", x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland", slots: { s: [], m: [{ r: -20, f: 0, u: 30 }, { r: 20, f: 0, u: 30 }], l: [] } };
const OLD_PLANT = { id: "pOld", type: "t1", owner: "acc5", ownerName: "Hermione", x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland", stage: 1, stageAt: 0, plantedAt: 0, ripe: true, ripeAt: Date.now(), fert: null, point: { id: "pt1", size: "m", slot: 0 } };
const base = (extra = {}) => ({ "types.json": { list: [TYPE] }, "points.json": { list: [POINT] }, ...extra });
const call = (w, p, ev, d) => w.farm.client[ev](p, d);
const page = (w) => w.pages.find((x) => x.id === "farm");
const items = (w) => { const B = w.B(); B.ensureItem("seed_test", { label: "เมล็ดทดสอบ" }); B.ensureItem("crop_test", { label: "ผลทดสอบ" }); };
const noFert = (w) => page(w).act(w.mkP(99, "Admin"), "settingsSave", { ferts: [] });

t("หน้า 🌱 ฟาร์ม ลงทะเบียนกับเมนู ADMIN (sixski-admin) + สคริปต์ตัวเชื่อม", () => {
  const w = world();
  const pg = page(w);
  yes(pg, "no farm page");
  eq(pg.name, "ฟาร์ม");
  yes(/\/Portkey_Farm\/ui\/sixski-bridge\.js/.test(pg.script), pg.script);
  yes(/sixski-bridge\.css/.test(pg.style), pg.style);
  yes(w.logs.some((l) => /v3\.29\.1 ready/.test(l)), w.logs.join("\n"));
});
t("สิทธิ์ลงหัวข้อ ฟาร์ม ใน 👑 จัดการยศ และเช็กด้วยคีย์ Portkey_Farm.xxx", () => {
  const asked = [];
  const w = world({ perms: (p, k) => { asked.push(k); return k === "Portkey_Farm.farmView"; } });
  const pr = w.perms.find((x) => x[0] === "Portkey_Farm");
  eq(pr[1], ["farmTypes", "farmPoints", "farmView", "farmRemove", "farmSettings"]);
  eq(pr[2], "ฟาร์ม");
  const p = w.mkP(1);
  const st = page(w).state(p);
  eq(st.perms.farmView, true); eq(st.perms.farmTypes, false);
  yes(page(w).show(p), "show with farmView");
  const r = page(w).act(p, "settingsSave", { maxTotal: 5 });
  yes(r && r.error, "settingsSave must be denied: " + JSON.stringify(r));
  yes(asked.every((k) => k.startsWith("Portkey_Farm.")), asked.join(","));
});
t("คนไม่มียศ ไม่เห็นหน้าฟาร์ม", () => {
  const w = world({ perms: () => false });
  eq(page(w).show(w.mkP(1)), false);
});
t("ปลูก: หักเมล็ดจากกระเป๋า + หักมานาจาก sixski-hud + เจ้าของ = ตัวละคร (บัญชี|ชื่อ)", () => {
  const w = world({ farmData: base() });
  items(w); noFert(w);
  const p = w.mkP(1, "Harry");
  w.B().give(p, "seed_test", 5);
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" });
  eq(w.B().count(p, "seed_test"), 3, "seeds");
  const cost = w.farm.run("manaCost(\"m\")");
  eq(w.mana.get(p.id), 100 - 2 * cost, "mana");
  const pl = w.readData("plants.json").list;
  eq(pl.length, 2);
  eq(pl[0].owner, "acc1|Harry");
  eq(pl[0].ownerName, "Harry");
});
t("ไม่มี sixski-hud = ปลูกได้โดยไม่ใช้มานา", () => {
  const w = world({ farmData: base(), noHud: true });
  items(w); noFert(w);
  const p = w.mkP(1, "Harry");
  w.B().give(p, "seed_test", 2);
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" });
  eq(w.readData("plants.json").list.length, 2);
});
t("มานาไม่พอ = ไม่ปลูก ไม่เสียเมล็ด", () => {
  const w = world({ farmData: base(), mana: 0 });
  items(w); noFert(w);
  const p = w.mkP(1, "Harry");
  w.B().give(p, "seed_test", 2);
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" });
  eq(w.readData("plants.json").list.length, 0);
  eq(w.B().count(p, "seed_test"), 2);
});
t("ข้อมูลเก่า: เจ้าของต้นไม้แบบบัญชี → ตัวละคร (บัญชี|ชื่อตัวละคร)", () => {
  const w = world({ farmData: base({ "plants.json": { list: [OLD_PLANT, { ...OLD_PLANT, id: "pNick", owner: "nick:Ron", ownerName: "Ron", point: { id: "pt1", size: "m", slot: 1 } }] } }) });
  const pl = w.readData("plants.json").list;
  eq(pl.find((x) => x.id === "pOld").owner, "acc5|Hermione");
  eq(pl.find((x) => x.id === "pNick").owner, "noacc|Ron");
  yes(w.logs.some((l) => /updated \d+ old records/.test(l)), "migration log");
});
t("ข้อมูลเก่า: จุดปลูก ชนิดพืช ยังอยู่ครบ + ย้ายซ้ำไม่เปลี่ยนอีก", () => {
  const w = world({ farmData: base({ "plants.json": { list: [OLD_PLANT] } }) });
  eq(w.readData("points.json").list.map((x) => x.id), ["pt1"]);
  eq(w.readData("types.json").list.map((x) => x.id), ["t1"]);
  const fs = require("fs"), path = require("path");
  const w2 = world({ farmData: Object.fromEntries(fs.readdirSync(w.dataDir("Portkey_Farm")).filter((f) => f.endsWith(".json")).map((f) => [f, JSON.parse(fs.readFileSync(path.join(w.dataDir("Portkey_Farm"), f), "utf8"))])) });
  eq(w2.readData("plants.json").list[0].owner, "acc5|Hermione");
});
t("เก็บเกี่ยว: เจ้าของ (ตัวละครเดียวกัน) เก็บได้ · ตัวละครอื่นในบัญชีเดียวกันถูกนับเป็นคนอื่น", () => {
  const w = world({ farmData: base({ "plants.json": { list: [OLD_PLANT] } }), perms: (p) => p.id === 99 });
  items(w);
  page(w).act(w.mkP(99, "Admin"), "settingsSave", { harvest: { who: "owner" } });
  w.farm.run('settings.harvest.mode = "tap"');
  const alt = w.mkP(2, "Ginny", undefined, "acc5");
  const me = w.mkP(3, "Hermione", undefined, "acc5");
  call(w, alt, "pkfarm:harvestBegin", { id: "pt1" });
  yes(/เป็นของ Hermione/.test(JSON.stringify(alt.out)), "alt char must be denied: " + JSON.stringify(alt.out.slice(-2)));
  call(w, me, "pkfarm:harvestBegin", { id: "pt1" });
  call(w, me, "pkfarm:harvest", { id: "pt1" }); w.runTimers(2000);   // v3.22.0 กดทีเดียว = ได้ของตอนจบท่า
  eq(w.B().count(me, "crop_test"), 2, "crop");
  eq(w.readData("plants.json").list.length, 0);
});
t("ของค้างส่งจากเวอร์ชันเก่า (เก็บตามเลขบัญชี) ส่งให้ตัวละครของบัญชีนั้นตอนเข้าเกม", () => {
  const w = world({ farmData: base({ "steal.json": { byOwner: { acc7: [{ msg: "ถูกเก็บ", at: 1 }] }, refund: { acc7: { seed_test: 3 } } } }) });
  items(w);
  const p = w.mkP(7, "Luna");
  call(w, p, "pkfarm:hello", {});
  eq(w.B().count(p, "seed_test"), 3);
  const s = w.readData("steal.json");
  eq(s.refund, {}); eq(s.byOwner, {});
});
t("แจ้งถูกขโมยตอนออฟไลน์: เก็บตามตัวละคร", () => {
  const w = world({ farmData: base({ "plants.json": { list: [OLD_PLANT] } }) });
  items(w);
  page(w).act(w.mkP(99, "Admin"), "settingsSave", { harvest: { who: "all", steal: { on: true, offline: true } } });
  w.farm.run('settings.harvest.mode = "tap"; settings.harvest.who = "all"; settings.harvest.steal.on = true; settings.harvest.steal.offline = true');
  const thief = w.mkP(2, "Draco");
  call(w, thief, "pkfarm:harvestBegin", { id: "pt1" });
  call(w, thief, "pkfarm:harvest", { id: "pt1" }); w.runTimers(2000);   // v3.22.0 กดทีเดียว = ได้ของตอนจบท่า
  const s = w.readData("steal.json");
  yes(s.byOwner["acc5|Hermione"] && s.byOwner["acc5|Hermione"].length === 1, JSON.stringify(s));
});
t("โหมดวางในเกม: ปิดเมนู (hold) · ปุ่ม Home = สั่ง buildStop แล้วเปิดหน้าฟาร์มกลับ", () => {
  const w = world({ farmData: base() });
  const p = w.mkP(1);
  const acts = [];
  const pg = page(w);
  w.farm.run("extActions.buildStop = ((f) => function (a, d) { globalThis.__stops = (globalThis.__stops || 0) + 1; return f(a, d); })(extActions.buildStop)");
  pg.act(p, "__mini", { stop: { type: "farm.buildStop", data: {} }, title: "🚚 ย้าย", lines: [["Enter", "เสร็จ"]] });
  eq(w.held.length, 1);
  const mini = last(p, "pkfarm:mini");
  eq(mini.on, true); eq(mini.title, "🚚 ย้าย"); eq(mini.key, "home");
  w.held[0][1].onMenuKey(p);
  eq(w.farm.run("globalThis.__stops"), 1, "buildStop called");
  eq(w.released.pop(), [1, "farm"]);
  eq(last(p, "pkfarm:mini").on, false);
  void acts;
});
t("โหมดวางในเกม: วางเสร็จ (miniDone) = เปิดหน้าฟาร์มกลับ + เหตุการณ์ที่ค้างส่งตอนเปิดเมนู", () => {
  const w = world({ farmData: base() });
  const p = w.mkP(1);
  const pg = page(w);
  pg.act(p, "__mini", { stop: { type: "farm.buildStop", data: {} } });
  w.farm.run("admin().sendToAdminUI");
  w.farm.run(`admin().sendToAdminUI(PlayerManager.getAll()[0], "farm.open", { kind: "point", id: "pt1" })`);
  eq(w.pageEvents.length, 0, "not sent while menu closed");
  w.farm.run(`admin().miniDone(PlayerManager.getAll()[0])`);
  eq(w.released.pop(), [1, "farm"]);
  const st = pg.state(p);
  eq(st.events, [["farm.open", { kind: "point", id: "pt1" }]]);
  eq(pg.state(p).events, [], "events sent once");
  w.farm.run(`admin().sendToAdminUI(PlayerManager.getAll()[0], "farm.open", { kind: "tpl", id: "x" })`);
  eq(w.pageEvents.length, 1, "menu open = page event");
});
t("โหมดลองแบบมีเวลา: หมดเวลา = สั่ง end แล้วเปิดเมนูกลับ", () => {
  const w = world({ farmData: base() });
  const p = w.mkP(1);
  w.farm.run("extActions.previewStop = function () { globalThis.__pv = (globalThis.__pv || 0) + 1; return null; }");
  page(w).act(p, "__mini", { stop: { type: "farm.previewStop" }, end: { type: "farm.previewStop" }, seconds: 5 });
  w.runTimers(5000);
  eq(w.farm.run("globalThis.__pv"), 1);
  eq(w.released.pop(), [1, "farm"]);
});
t("ออกเกมระหว่างโหมดวาง: ล้างค่าที่ค้าง", () => {
  const w = world({ farmData: base() });
  const p = w.mkP(1);
  page(w).act(p, "__mini", { stop: { type: "farm.buildStop" } });
  w.farm.fire("playerDisconnect", p);
  eq(w.farm.run("minis.size"), 0);
});
t("/farmcheck: บอกเวอร์ชัน + จำนวนจุดปลูก/ต้น (ภาษาไทยผ่านแจ้งเตือน)", () => {
  const w = world({ farmData: base({ "plants.json": { list: [OLD_PLANT] } }) });
  const p = w.mkP(1);
  w.farm.fire("chatCommand", p, "/farmcheck", "farmcheck");
  call(w, p, "pkfarm:diagRes", { st: true, view: true, viewReady: true });
  const txt = w.notes.map((x) => x[1]).join("\n");
  yes(/ฟาร์ม v3\.29\.1/.test(txt), txt);
  yes(/จุดปลูก 1/.test(txt) && /ต้น 1/.test(txt), txt);
  yes(/🪣 ถังหมักปุ๋ย 0 ถัง/.test(txt), "v3.8.0 บอกถังหมัก: " + txt);
});
t("กระเป๋า: มีหมวด 🌱 ฟาร์ม และเมล็ดอยู่ในหมวดนั้น", () => {
  const w = world({ farmData: base() });
  page(w).act(w.mkP(99, "Admin"), "settingsSave", { ferts: [{ itemId: "fert_test", label: "ปุ๋ยทดสอบ" }] });
  w.farm.run("registerWithBag()");
  const it = w.B().items().find((x) => x.id === "fert_test");
  yes(it, "fert item");
  eq(it.category, "farm");
});
t("ไม่มี sixski-admin: ปลูก/เก็บยังทำงาน (แค่ไม่มีหน้าแอดมิน)", () => {
  const w = world({ farmData: base(), noHost: true });
  items(w);
  w.farm.run("settings.ferts = []");
  const p = w.mkP(1, "Harry");
  w.B().give(p, "seed_test", 1);
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" });
  eq(w.readData("plants.json").list.length, 1);
  yes(w.logs.some((l) => /sixski-admin v1\.9\.1\+ not found/.test(l)), w.logs.join("\n"));
});
t("หน้าแอดมิน: state ส่งข้อมูลฟาร์ม + ปุ่มเมนู", () => {
  const w = world({ farmData: base() });
  const st = page(w).state(w.mkP(1));
  yes(st.ext && Array.isArray(st.ext.types) && Array.isArray(st.ext.points), Object.keys(st.ext || {}).join(","));
  eq(st.menuKey, "home");
  eq(st.ext.statusOn, true);
});
t("v3.2.0 สร้างแม่แบบใหม่: กด G แล้วเข้าขั้นลากปรับ (วงหมุน) ก่อน · Enter = ไปตั้งช่องปลูก จุดชั่วคราวยังอยู่", () => {
  const w = world({ farmData: base() });
  const p = w.mkP(1, "Admin");
  const r = page(w).act(p, "templateNew", { noProp: true, name: "แปลงใหม่" });
  yes(!(r && r.error), JSON.stringify(r));
  eq(w.farm.run(`builds.get(${p.id}).kind`), "place");
  call(w, p, "pkfarm:placeOp", { op: "drop" });
  eq(w.farm.run(`builds.get(${p.id}).kind`), "giz", "G → ขั้นลากปรับ");
  eq(last(p, "pkfarm:giz").on !== false, true, "เปิดลูกศร/วงหมุน");
  const ptId = w.farm.run(`builds.get(${p.id}).pointId`);
  yes(w.farm.run(`!!pointById("${ptId}")`), "temp point exists");
  call(w, p, "pkfarm:gizOp", { op: "done" });
  eq(w.farm.run(`builds.get(${p.id}).kind`), "setup", "Enter → ตั้งช่องปลูก");
  eq(w.farm.run(`builds.get(${p.id}).step`), 2);
  yes(w.farm.run(`!!pointById("${ptId}")`), "จุดชั่วคราวต้องไม่ถูกลบตอนเปลี่ยนขั้น");
  eq(w.farm.run(`builds.get(${p.id}).temp.pointId`), ptId);
});
t("v3.2.0 ขั้นลากปรับ: ยกเลิก = กลับไปตั้งช่องปลูก · ปิดโหมดกลางทาง = ลบจุดชั่วคราว", () => {
  const w = world({ farmData: base() });
  const p = w.mkP(1, "Admin");
  page(w).act(p, "templateNew", { noProp: true, name: "แปลง2" });
  call(w, p, "pkfarm:placeOp", { op: "drop" });
  call(w, p, "pkfarm:gizOp", { op: "cancel" });
  eq(w.farm.run(`builds.get(${p.id}).kind`), "setup");
  const w2 = world({ farmData: base() });
  const p2 = w2.mkP(1, "Admin");
  page(w2).act(p2, "templateNew", { noProp: true, name: "แปลง3" });
  call(w2, p2, "pkfarm:placeOp", { op: "drop" });
  const id = w2.farm.run(`builds.get(${p2.id}).pointId`);
  w2.farm.run(`stopBuild(PlayerManager.getAll()[0])`);
  eq(w2.farm.run(`!!pointById("${id}")`), false, "temp point removed");
});
t("v3.3.0 🔁 วางหลายจุด: วาง › ลากปรับ › Enter แล้วกลับมาเล็งต่อ · Z/C เปลี่ยนแม่แบบ · X ข้ามลากปรับ · Backspace จบ", () => {
  const T1 = { id: "tg1", name: "แปลงเล็ก", model: "", scale: 1, slots: { s: [{ r: 0, f: 0, u: 0 }], m: [], l: [] }, adj: {} };
  const T2 = { id: "tg2", name: "แปลงใหญ่", model: "", scale: 1, slots: { s: [], m: [{ r: 0, f: 0, u: 0 }], l: [] }, adj: {} };
  const w = world({ farmData: base({ "templates.json": { list: [T1, T2] } }) });
  const p = w.mkP(1, "Admin");
  const B = () => w.farm.run(`(() => { const b = builds.get(${p.id}); return b ? { kind: b.kind, tpl: b.tplId, m: b.multi && { n: b.multi.n, idx: b.multi.idx, skip: b.multi.skip } } : null; })()`);
  const nPts = () => w.farm.run("pointsData.list.length");
  const r = page(w).act(p, "templateMulti", { tplId: "tg1" });
  yes(!(r && r.error), JSON.stringify(r));
  eq(B().kind, "place"); eq(B().tpl, "tg1");
  const pl = last(p, "pkfarm:place");
  yes(pl.on && pl.multi && pl.multi.list.length === 2 && pl.multi.idx === 0, JSON.stringify(pl));
  const before = nPts();
  call(w, p, "pkfarm:placeOp", { op: "drop" });
  eq(B().kind, "giz", "G → ลากปรับ");
  call(w, p, "pkfarm:gizOp", { op: "done" });
  eq(B().kind, "place", "Enter → กลับไปเล็งต่อ (ไม่ปิดโหมด)");
  eq(B().m.n, 1); eq(nPts(), before + 1, "บันทึกจุดแรกแล้ว");
  call(w, p, "pkfarm:placeOp", { op: "tpl", v: 1 });
  eq(B().tpl, "tg2", "C → แม่แบบถัดไป"); eq(last(p, "pkfarm:place").multi.idx, 1);
  call(w, p, "pkfarm:placeOp", { op: "tpl", v: 1 });
  eq(B().tpl, "tg1", "วนกลับแม่แบบแรก");
  call(w, p, "pkfarm:placeOp", { op: "skip" });
  eq(B().m.skip, true); eq(last(p, "pkfarm:placeMulti").skip, true);
  call(w, p, "pkfarm:placeOp", { op: "drop" });
  eq(B().kind, "place", "ข้ามลากปรับ: G = บันทึกแล้วเล็งต่อ");
  eq(B().m.n, 2); eq(nPts(), before + 2);
  call(w, p, "pkfarm:placeOp", { op: "skip" });
  call(w, p, "pkfarm:placeOp", { op: "drop" });
  call(w, p, "pkfarm:gizOp", { op: "cancel" });
  eq(B().kind, "place", "ยกเลิกตอนลากปรับ = ลบแค่จุดนั้น แล้วเล็งต่อ");
  eq(nPts(), before + 2, "จุดที่ยกเลิกถูกลบ");
  call(w, p, "pkfarm:placeOp", { op: "cancel" });
  eq(B(), null, "Backspace ตอนเล็ง = จบ");
  eq(nPts(), before + 2);
  yes(w.farm.run("pointsData.list.every((x) => !x.temp)"), "ไม่มีจุดชั่วคราวค้าง");
});
t("v3.3.0 วางหลายจุด: ไม่มีแม่แบบ = แจ้งเตือน · ไม่มีสิทธิ์จุดปลูก = ไม่ได้", () => {
  const w = world({ farmData: base() });
  const r = page(w).act(w.mkP(1, "Admin"), "templateMulti", {});
  yes(r && r.error, JSON.stringify(r));
  const w2 = world({ farmData: base({ "templates.json": { list: [{ id: "x", name: "x", model: "", slots: { s: [{ r: 0, f: 0, u: 0 }], m: [], l: [] }, adj: {} }] } }), perms: () => false });
  const r2 = page(w2).act(w2.mkP(1), "templateMulti", { tplId: "x" });
  yes(r2 && r2.error, JSON.stringify(r2));
});
// ---------------- v3.4.0 หน้าต่างปลูกแบบใหม่ ----------------
t("v3.4.0 เปิดหน้าต่างปลูกได้แม้มานาไม่พอ + ส่งรายละเอียด (รูปในหน้าต่างปลูก ผลผลิต ขนาด/ฝั่งหน้าต่าง)", () => {
  const w = world({ farmData: base({ "types.json": { list: [{ ...TYPE, yieldImage: "img/items/pot_t1.png" }] } }), mana: 0 });
  items(w); noFert(w);
  const p = w.mkP(1, "Harry");
  w.B().give(p, "seed_test", 3);
  call(w, p, "pkfarm:open", { id: "pt1" });
  const d = last(p, "pkfarm:picker");
  yes(d, "picker must open even with 0 mana: " + JSON.stringify(p.out.map((x) => x[0])));
  eq(d.manaOn, true); eq(d.mana, 0);
  const sd = d.seeds[0];
  eq(sd.why, "", "mana must not gray out the seed");
  eq(sd.max, 2, "2 free slots"); eq(sd.free, 2);
  yes(/img\/items\/pot_t1\.png$/.test(sd.pickImage), sd.pickImage);
  eq(sd.yields.map((y) => y.itemId), ["crop_test"]);
  eq(d.ui, { scale: 100, side: "right" });
});
t("v3.4.0 ตั้งขนาด/ฝั่งหน้าต่างปลูก (แอดมิน) · ค่าเกินถูกจำกัด 60–120%", () => {
  const w = world({ farmData: base() });
  const a = w.mkP(99, "Admin");
  page(w).act(a, "settingsSave", { pickScale: 500, pickSide: "left" });
  eq(w.farm.run("settings.pickScale"), 120); eq(w.farm.run("settings.pickSide"), "left");
  page(w).act(a, "settingsSave", { pickScale: 10, pickSide: "xx" });
  eq(w.farm.run("settings.pickScale"), 60); eq(w.farm.run("settings.pickSide"), "right");
});
t("v3.4.0 มานาไม่พอสำหรับทุกต้น = ป้ายเตือนกลางจอ ไม่ปลูก ไม่เสียอะไร", () => {
  const w = world({ farmData: base() });
  items(w); noFert(w);
  const p = w.mkP(1, "Harry");
  const cost = w.farm.run("manaCost(\"m\")");
  w.mana.set(p.id, cost);   // พอแค่ 1 ต้น แต่จะลง 2 ต้น
  w.B().give(p, "seed_test", 2);
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" });
  eq(last(p, "pkfarm:pickWarn"), { text: "คุณมีมานาไม่พอ\nไม่สามารถปลูกได้" });
  eq(w.readData("plants.json").list.length, 0);
  eq(w.B().count(p, "seed_test"), 2); eq(w.mana.get(p.id), cost);
});
t("v3.4.0 เมล็ดไม่เต็มกระถาง = มานาคิดเท่าที่ปลูกจริง + ปลูกสำเร็จปิดหน้าต่าง", () => {
  const w = world({ farmData: base() });
  items(w); noFert(w);
  const p = w.mkP(1, "Harry");
  const cost = w.farm.run("manaCost(\"m\")");
  w.mana.set(p.id, cost);
  w.B().give(p, "seed_test", 1);
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" });
  eq(w.readData("plants.json").list.length, 1);
  eq(w.mana.get(p.id), 0);
  yes(last(p, "pkfarm:pickDone"), "pickDone");
});
t("v3.4.0 ตั้งปุ๋ยไว้แต่ไม่ได้เลือก/ไม่มีปุ๋ย = เตือนกลางจอ ไม่ปลูก", () => {
  const w = world({ farmData: base() });
  items(w);
  const p = w.mkP(1, "Harry");
  w.B().give(p, "seed_test", 2);
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" });
  eq(last(p, "pkfarm:pickWarn"), { text: "คุณไม่มีปุ๋ย\nไม่สามารถปลูกได้" });
  eq(w.readData("plants.json").list.length, 0);
});
t("v3.4.0 ต้นโปร่งในกระถางตอนเลือกเมล็ด: ขึ้นตามจำนวนต้น · ปิดหน้าต่าง = หาย", () => {
  const MT = { ...TYPE, stages: [{ model: "/Game/Test/SM_Plant.SM_Plant", scale: 1, sec: 60 }, { model: "/Game/Test/SM_Plant.SM_Plant", scale: 1, sec: 0 }] };
  const w = world({ farmData: base({ "types.json": { list: [MT] } }) });
  const p = w.mkP(1, "Harry");
  call(w, p, "pkfarm:pickPrev", { id: "pt1", type: "t1", n: 1 });
  eq(w.farm.run(`pickGhosts.get(${p.id}).ghosts.size`), 1);
  call(w, p, "pkfarm:pickPrev", { id: "pt1", type: "t1", n: 2 });
  eq(w.farm.run(`pickGhosts.get(${p.id}).ghosts.size`), 2);
  call(w, p, "pkfarm:pickPrev", {});
  eq(w.farm.run(`pickGhosts.has(${p.id})`), false);
});
t("v3.6.0 หน้าต่างปลูก: ไฟล์ครบ (ลายกระดาษ ภาพประกอบ) + สคริปต์ไม่มี syntax error", () => {
  const fs = require("fs"), path = require("path"), ui = path.join(__dirname, "..", "ui");
  for (const f of ["emb.webp", "art-left.webp", "art-right.webp", "art-trowel.webp"]) yes(fs.existsSync(path.join(ui, "img", "picker", f)), f);
  const css = fs.readFileSync(path.join(ui, "picker.css"), "utf8");
  for (const m of css.matchAll(/url\("(img\/[^"]+)"\)/g)) yes(fs.existsSync(path.join(ui, m[1])), m[1]);
  new Function(fs.readFileSync(path.join(ui, "picker.js"), "utf8"));
});

// ---------------- v3.4.1 ไฟล์อ่านไม่ได้ ไม่เขียนทับ ----------------
t("v3.4.1 templates.json เสีย = แจ้ง console + เก็บสำเนา + ไม่เขียนทับตอนบันทึก/ปิด · ไฟล์อื่นบันทึกปกติ", () => {
  const bad = '{ "list": [ { "id": "t1", "name": "กระถางกลาง" ';   // ตัดกลางไฟล์
  const w = world({ farmRaw: { "templates.json": bad }, farmData: { "points.json": { list: [] } } });
  yes(w.logs.some((l) => l.startsWith("E ") && l.includes("templates.json can't be read") && l.includes("NOT writing")), w.logs.join("\n"));
  const dir = w.dataDir("Portkey_Farm");
  yes(fs.readdirSync(dir).some((f) => f.startsWith("templates.json.bad-")), "copy kept");
  w.farm.run("save('templates'); flushAll()");
  eq(fs.readFileSync(path.join(dir, "templates.json"), "utf8"), bad, "broken file untouched");
  yes(w.logs.some((l) => l.includes("templates.json is not saved")), "save refused is logged");
  w.farm.run("pointsData.list.push({ id: 'x' }); save('points'); flushAll()");
  eq(JSON.parse(fs.readFileSync(path.join(dir, "points.json"), "utf8")).list.length, 1, "other files still save");
  eq(w.farm.run("brokenStores"), ["templates"]);
});


// ---------------- v3.5.0 ----------------
t("v3.5.0 ผลผลิต % โอกาสออก: บันทึก/จำกัด 0–100 · ไม่ใส่ = 100", () => {
  const w = world({ farmData: base(), perms: (p) => p.id === 99 });
  items(w);
  const r = page(w).act(w.mkP(99, "Admin"), "typeSave", { ...TYPE, yields: [{ itemId: "crop_test", min: 1, max: 1, pct: 10 }, { itemId: "seed_test", min: 1, max: 2, pct: 250 }, { itemId: "crop_test", min: 1, max: 1 }] });
  const ty = w.readData("types.json").list.find((x) => x.id === "t1");
  eq(ty.yields.map((y) => y.pct), [10, 100, 100], JSON.stringify(r));
});
t("v3.5.0 เก็บ: โอกาส 0% = ไม่ได้ผลผลิตแถวนั้น · ไม่ได้อะไรเลย = รอบนี้ไม่ได้ผลผลิต · 100% ได้ทุกครั้ง", () => {
  const T0 = { ...TYPE, yields: [{ itemId: "crop_test", min: 1, max: 1, pct: 0 }] };
  const w = world({ farmData: base({ "types.json": { list: [T0] }, "plants.json": { list: [{ ...OLD_PLANT, owner: "acc3|Hermione" }] } }) });
  items(w);
  w.farm.run('settings.harvest.mode = "tap"');
  const me = w.mkP(3, "Hermione", undefined, "acc3");
  call(w, me, "pkfarm:harvestBegin", { id: "pt1" }); call(w, me, "pkfarm:harvest", { id: "pt1" }); w.runTimers(2000);   // v3.22.0 กดทีเดียว = ได้ของตอนจบท่า
  eq(w.B().count(me, "crop_test"), 0);
  eq(last(me, "pkfarm:got").bad, "รอบนี้ไม่ได้ผลผลิต");
  const T1 = { ...TYPE, yields: [{ itemId: "crop_test", min: 1, max: 1, pct: 0 }, { itemId: "seed_test", min: 2, max: 2, pct: 100 }] };
  const w2 = world({ farmData: base({ "types.json": { list: [T1] }, "plants.json": { list: [{ ...OLD_PLANT, owner: "acc3|Hermione" }] } }) });
  items(w2); w2.farm.run('settings.harvest.mode = "tap"');
  const me2 = w2.mkP(3, "Hermione", undefined, "acc3");
  call(w2, me2, "pkfarm:harvestBegin", { id: "pt1" }); call(w2, me2, "pkfarm:harvest", { id: "pt1" }); w2.runTimers(2000);   // v3.22.0 กดทีเดียว = ได้ของตอนจบท่า
  eq(w2.B().count(me2, "crop_test"), 0); eq(w2.B().count(me2, "seed_test"), 2);
});
t("v3.5.0 หน้าต่างปลูก: ผลผลิตส่ง % · รูปใช้รูปต้นในตาราง (ไม่ตั้ง = รูปไอเท็มผลผลิตหลัก)", () => {
  const T2 = { ...TYPE, yieldImage: "", yields: [{ itemId: "crop_test", min: 1, max: 1, pct: 25 }] };
  const w = world({ farmData: base({ "types.json": { list: [T2] } }) });
  items(w); w.B().setItem("crop_test", { image: "img/items/crop.png" });
  const p = w.mkP(1, "Harry"); w.B().give(p, "seed_test", 1);
  call(w, p, "pkfarm:open", { id: "pt1" });
  const sd = last(p, "pkfarm:picker").seeds[0];
  eq(sd.yields[0].pct, 25);
  yes(/img\/items\/crop\.png$/.test(sd.pickImage), sd.pickImage);
});
t("v3.5.0 แก้แม่แบบ: มีกระถางของแม่แบบนี้ใกล้ตัว = แก้ที่กระถางนั้น (ไม่วางใหม่) · บันทึกแล้วกระถางอื่นอัปเดต + ลงไฟล์", () => {
  const TP = { id: "tp1", name: "แม่แบบ", model: "", scale: 1, slots: POINT.slots, adj: {} };
  const near = { ...POINT, tpl: "tp1" }, far = { ...POINT, id: "pt2", name: "กระถางไกล", x: 50000, tpl: "tp1" };
  const w = world({ farmData: base({ "points.json": { list: [near, far] }, "templates.json": { list: [TP] } }), perms: (p) => p.id === 99 });
  items(w);
  const admin = w.mkP(99, "Admin");
  const r = page(w).act(admin, "templateEdit", { tplId: "tp1" });
  yes(/กระถางทดสอบ/.test(String(r)), String(r));
  eq(w.farm.run("pointsData.list.length"), 2, "no temp pot placed");
  eq(w.farm.run("builds.get(99).kind"), "setup"); eq(w.farm.run("builds.get(99).pointId"), "pt1");
  w.farm.run('pointById("pt1").slots.m.push({ r: 0, f: 30, u: 30 })');
  call(w, admin, "pkfarm:setupOp", { op: "done", v: { apply: true } });
  const pts = w.readData("points.json").list;
  eq(pts.length, 2);
  eq(pts.find((x) => x.id === "pt2").slots.m.length, 3, "other pot updated + saved to file");
  eq(w.readData("templates.json").list[0].slots.m.length, 3);
  yes(!pts.some((x) => x.temp), "no temp left");
});
t("v3.5.0 แก้แม่แบบ: ไม่มีกระถางของแม่แบบนี้ใกล้ตัว = วางกระถางชั่วคราวเหมือนเดิม", () => {
  const TP = { id: "tp1", name: "แม่แบบ", model: "", scale: 1, slots: POINT.slots, adj: {} };
  const w = world({ farmData: base({ "points.json": { list: [{ ...POINT, x: 50000, tpl: "tp1" }] }, "templates.json": { list: [TP] } }), perms: (p) => p.id === 99 });
  items(w);
  const admin = w.mkP(99, "Admin");
  page(w).act(admin, "templateEdit", { tplId: "tp1" });
  eq(w.farm.run("builds.get(99).kind"), "place");
});
t("v3.5.0 บันทึกตั้งค่าพืช (typeSave) ลงไฟล์ได้ ไม่สะดุด", () => {
  const w = world({ farmData: base(), perms: (p) => p.id === 99 });
  items(w);
  page(w).act(w.mkP(99, "Admin"), "typeSave", { ...TYPE, maxPerPlayer: 7, yieldLabel: "ผลใหม่" });
  eq(w.readData("types.json").list[0].maxPerPlayer, 7);
});
// ---------------- v3.5.1 ----------------
t("v3.5.1 หน้าต่างปลูก: ลงได้ไม่ครบช่อง = บอกสาเหตุจริง (เมล็ด / จำกัดต่อคน)", () => {
  const w = world({ farmData: base({ "types.json": { list: [{ ...TYPE, maxPerPlayer: 1 }] } }) });
  items(w); noFert(w);
  const p = w.mkP(1, "Harry"); w.B().give(p, "seed_test", 5);
  call(w, p, "pkfarm:open", { id: "pt1" });
  let sd = last(p, "pkfarm:picker").seeds[0];
  eq(sd.max, 1); eq(sd.free, 2);
  yes(/สูงสุด 1 ต้นต่อคน ปลูกอยู่ 0/.test(sd.lim), sd.lim);
  const w2 = world({ farmData: base() });
  items(w2); noFert(w2);
  const p2 = w2.mkP(1, "Harry"); w2.B().give(p2, "seed_test", 1);
  call(w2, p2, "pkfarm:open", { id: "pt1" });
  sd = last(p2, "pkfarm:picker").seeds[0];
  eq(sd.max, 1); eq(sd.lim, "มีเมล็ด 1 เมล็ด");
  const p3 = w2.mkP(2, "Ron"); w2.B().give(p3, "seed_test", 9);
  call(w2, p3, "pkfarm:open", { id: "pt1" });
  eq(last(p3, "pkfarm:picker").seeds[0].lim, "", "ลงครบทุกช่อง = ไม่มีข้อความ");
});
// ---------------- v3.9.0 ----------------
t("v3.9.0 จำกัดปลูกรวมทุกชนิดต่อคน: บอกสาเหตุ และปลูกเกินไม่ได้", () => {
  const w = world({ farmData: base() });
  items(w); noFert(w);
  w.farm.run("settings.maxPerOwner = 1");
  const p = w.mkP(1, "Harry"); w.B().give(p, "seed_test", 5);
  call(w, p, "pkfarm:open", { id: "pt1" });
  const sd = last(p, "pkfarm:picker").seeds[0];
  eq(sd.max, 1); yes(/ปลูกรวมทุกชนิดได้ 1 ต้นต่อคน/.test(sd.lim), sd.lim);
  w.farm.run('plantsData.list.push({ id: "x1", owner: acctKey(PlayerManager.getAll().find((q) => q.id === 1)), typeId: "other", pointId: "far" })');
  call(w, p, "pkfarm:open", { id: "pt1" });
  const s2 = last(p, "pkfarm:picker").seeds[0];
  eq(s2.max, 0); yes(/ปลูกรวมได้สูงสุด/.test(s2.why), s2.why);
  w.farm.run("settings.maxPerOwner = 0");
  call(w, p, "pkfarm:open", { id: "pt1" });
  eq(last(p, "pkfarm:picker").seeds[0].max, 2, "0 = ไม่จำกัด");
});
t("v3.9.0 พืชกลางคืน: ปลูกได้ 18:00-06:00 เท่านั้น", () => {
  const w = world({ farmData: base({ "types.json": { list: [{ ...TYPE, night: true }] } }) });
  items(w); noFert(w);
  const p = w.mkP(1, "Harry"); w.B().give(p, "seed_test", 5);
  for (const [m, n] of [[1079, 0], [1080, 2], [0, 2], [359, 2], [360, 0]]) {
    w.farm.run(`gameMinutes = () => ${m}`);
    call(w, p, "pkfarm:open", { id: "pt1" });
    const sd = last(p, "pkfarm:picker").seeds[0];
    eq(sd.max, n, `นาทีที่ ${m}`); if (!n) yes(/กลางคืน/.test(sd.why), sd.why);
  }
});
done();
