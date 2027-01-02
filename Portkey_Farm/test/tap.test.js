// เทสเก็บแบบกดทีเดียว v3.22.0 (เซิร์ฟจำลอง): node Portkey_Farm/test/tap.test.js
// กด F ทีเดียว = เล่นท่า + ขยับไม่ได้ tapSec วินาที · จบท่าแล้วค่อยได้ของ · ออกเกม / เริ่มใหม่ระหว่างท่า = ไม่ได้
const { world, last, runner, eq, yes } = require("./world.js");
const { t, done } = runner();
const TYPE = { id: "t1", name: "มะเขือ", enabled: true, size: "m", seed: "seed_test", stages: [{ model: "", scale: 1, sec: 60 }, { model: "", scale: 1, sec: 0 }], yields: [{ itemId: "crop_test", min: 2, max: 2 }], seedReturnPct: 0, maxPerPlayer: 0, harvestClip: "/Game/Anim/A_Pick.A_Pick" };
const POINT = { id: "pt1", name: "กระถาง", propId: "", model: "", x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland", slots: { s: [], m: [{ r: 0, f: 0, u: 30 }], l: [] } };
const PLANT = { id: "p1", type: "t1", owner: "acc5|Hermione", ownerName: "Hermione", x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland", stage: 1, stageAt: 0, plantedAt: 0, ripe: true, ripeAt: Date.now(), fert: null, point: { id: "pt1", size: "m", slot: 0 } };
const call = (w, p, ev, d) => w.farm.client[ev](p, d);
const page = (w) => w.pages.find((x) => x.id === "farm");
function mk(tapSec) {
  const w = world({ farmData: { "types.json": { list: [TYPE] }, "points.json": { list: [POINT] }, "plants.json": { list: [PLANT] } } });
  const B = w.B(); B.ensureItem("seed_test", { label: "เมล็ด" }); B.ensureItem("crop_test", { label: "ผล" });
  w.farm.run(`settings.harvest.mode = "tap"; settings.harvest.who = "all"${tapSec ? `; settings.harvest.tapSec = ${tapSec}` : ""}`);
  return { w, me: w.mkP(3, "Hermione", undefined, "acc5") };
}
const tapTimer = (w) => w.timers.find((x) => x.f && x.ms === w.farm.run("tapSec()") * 1000);
t("กดทีเดียว: ยังไม่ได้ของทันที · ล็อกขยับตามเวลาท่า · ท่าเล่นนานเท่าเวลาที่ตั้ง · จบท่าแล้วได้ของ + ปลดล็อก", () => {
  const { w, me } = mk(3);
  call(w, me, "pkfarm:harvestBegin", { id: "pt1" });
  call(w, me, "pkfarm:harvest", { id: "pt1" });   // ตัวเกมเก่ายังส่งมาทันที = ไม่นับ
  eq(w.B().count(me, "crop_test"), 0, "ยังไม่ได้ของระหว่างเล่นท่า");
  eq(last(me, "pkfarm:tapLock").sec, 3);
  eq(last(me, "pkfarm:clip").seconds, 3.5);
  const tm = tapTimer(w); yes(tm, "มีตัวจับเวลา 3 วิ");
  tm.f();
  eq(w.B().count(me, "crop_test"), 2);
  eq(last(me, "pkfarm:tapLock").sec, 0, "ปลดล็อก");
  yes(last(me, "pkfarm:got").items.length === 1);
});
t("ระหว่างเล่นท่า: กดซ้ำ / ปล่อยปุ่มไม่ยกเลิก · ออกเกม = ไม่ได้ของ และผลผลิตยังอยู่", () => {
  const { w, me } = mk();
  call(w, me, "pkfarm:harvestBegin", { id: "pt1" });
  const n = me.out.filter((e) => e[0] === "pkfarm:tapLock").length;
  call(w, me, "pkfarm:harvestBegin", { id: "pt1" });
  call(w, me, "pkfarm:harvestCancel", {});
  eq(me.out.filter((e) => e[0] === "pkfarm:tapLock").length, n, "กดซ้ำไม่เริ่มใหม่");
  w.farm.fire("playerDisconnect", me);
  tapTimer(w).f();
  eq(w.B().count(me, "crop_test"), 0);
  eq(w.farm.run("plantsData.list.length"), 1, "ต้นยังอยู่");
});
t("กระถางถูกเก็บไปก่อนจบท่า = ไม่ได้ของซ้ำ", () => {
  const { w, me } = mk();
  const other = w.mkP(4, "Ron");
  call(w, me, "pkfarm:harvestBegin", { id: "pt1" });
  call(w, other, "pkfarm:harvestBegin", { id: "pt1" });
  const [a, b] = w.timers.filter((x) => x.f && x.ms === 2000);
  b.f(); a.f();
  eq(w.B().count(other, "crop_test") + w.B().count(me, "crop_test"), 2, "ได้คนเดียว");
});
t("v3.24.0 การ์ด \"ได้รับ\" ขึ้นทุกครั้ง แม้ค่าเก่าตั้งปิดไว้", () => {
  const { w, me } = mk();
  w.farm.run("settings.harvest.got.on = false");
  call(w, me, "pkfarm:harvestBegin", { id: "pt1" }); w.runTimers(2000);
  eq(last(me, "pkfarm:got").items.length, 1);
});
t("กดค้าง (hold) ยังเหมือนเดิม: ไม่ล็อก · ได้ของตอนครบเวลา", () => {
  const { w, me } = mk();
  w.farm.run('settings.harvest.mode = "hold"; settings.harvest.holdSec = 0');
  call(w, me, "pkfarm:harvestBegin", { id: "pt1" });
  yes(!last(me, "pkfarm:tapLock"));
  call(w, me, "pkfarm:harvest", { id: "pt1" });
  eq(w.B().count(me, "crop_test"), 2);
});
t("ตั้งค่า: ท่าเก็บยาว 0.5-15 วิ (ค่าเริ่มต้น 2) · บันทึกจากหน้า ADMIN", () => {
  const { w } = mk();
  const A = w.mkP(99, "Admin");
  page(w).act(A, "settingsSave", { harvest: { mode: "tap", tapSec: 99 } }); eq(w.farm.run("settings.harvest.tapSec"), 15);
  page(w).act(A, "settingsSave", { harvest: { mode: "tap", tapSec: 0 } }); eq(w.farm.run("settings.harvest.tapSec"), 0.5);
  page(w).act(A, "settingsSave", { harvest: { mode: "tap", tapSec: "x" } }); eq(w.farm.run("settings.harvest.tapSec"), 2);
});
t("v3.29.0 ✂️ Diffindo = ชุดในคลังเอฟเฟกต์: ยังไม่ตั้งชุดตอนเก็บ → ใช้ชุด ✂️ · ค่าเดิมที่ตั้งเอง → สร้างชุดจากค่านั้น · ตั้งชุดไว้แล้ว/ปิด = ไม่แตะ", () => {
  const mk = (extra) => { const made = [], plays = []; const effects = { version: "3.6.0", diffSet: () => "c_diffindo", saveSet: (p) => (made.push(p), "c_mine"), playSound: () => true, sounds: () => [], play(pl, r) { plays.push(r); return 1.5; }, registerUsage() {}, list: () => [], ...(extra || {}) }; return { effects, made, plays }; };
  const base = (settings) => ({ farmData: { "types.json": { list: [{ ...TYPE, harvestClip: "" }] }, "points.json": { list: [POINT] }, "plants.json": { list: [PLANT] }, ...(settings ? { "settings.json": settings } : {}) } });
  // 1. ค่าเริ่มต้น
  let m = mk(), w = world({ ...base(), effects: m.effects });
  w.farm.run("migrateDiff()");
  eq(w.farm.run("settings.harvest.sets.combo"), "c_diffindo"); eq(w.farm.run("settings.harvest.diffMoved"), true);
  const B = w.B(); B.ensureItem("seed_test", { label: "เมล็ด" }); B.ensureItem("crop_test", { label: "ผล" });
  w.farm.run('settings.harvest.mode = "tap"; settings.harvest.who = "all"');
  const me = w.mkP(3, "Hermione", undefined, "acc5");
  call(w, me, "pkfarm:harvestBegin", { id: "pt1" });
  yes(m.plays.some((r) => r.combo === "c_diffindo"), JSON.stringify(m.plays));
  eq(w.farm.run("migrateDiff()"), false, "ครั้งเดียว");
  const a = w.mkP(99, "Admin");
  page(w).act(a, "settingsSave", { harvest: { diffMoved: false, sets: { combo: "c_diffindo" } } });
  eq(w.farm.run("settings.harvest.diffMoved"), true, "หน้าแอดมินค้างของเก่า ไม่ย้ายซ้ำ");
  // 2. เคยตั้งท่า / เสียง / เอฟเฟกต์เอง
  m = mk(); w = world({ ...base({ harvest: { diff: { on: true, clip: "/Game/A/Chop.Chop", snd: "pop.mp3", fx: "/Game/VFX/NS_Cut.NS_Cut" } } }), effects: m.effects });
  w.farm.run("migrateDiff()");
  eq(w.farm.run("settings.harvest.sets.combo"), "c_mine");
  eq(m.made[0].parts.map((x) => x.t + ":" + (x.clip || x.file || x.path)).join(), "hold:/Game/A/Chop.Chop,snd:pop.mp3,fx:/Game/VFX/NS_Cut.NS_Cut");
  // 3. ตั้งชุดตอนเก็บไว้แล้ว = ไม่แตะ · 4. ปิดไว้ = ไม่ตั้ง
  m = mk(); w = world({ ...base({ harvest: { sets: { combo: "c_old" } } }), effects: m.effects }); w.farm.run("migrateDiff()");
  eq(w.farm.run("settings.harvest.sets.combo"), "c_old"); eq(w.farm.run("settings.harvest.diffMoved"), true);
  // v3.29.1 ตั้งชุดไว้แล้วก็ยังขอให้คลังสร้างชุด ✂️ (ครั้งเดียว) · ชุดที่เลือกไม่เปลี่ยน
  let asked = 0; m = mk({ diffSet: () => (asked++, "c_diffindo") }); w = world({ ...base({ harvest: { sets: { combo: "c_old" } } }), effects: m.effects });
  w.farm.run("migrateDiff(); askDiff(); askDiff()"); eq(asked, 1, "ขอครั้งเดียว"); eq(w.farm.run("settings.harvest.sets.combo"), "c_old");
  let boom = 0; m = mk({ diffSet: () => { boom++; throw new Error("x"); } }); w = world({ ...base({ harvest: { sets: { combo: "c_old" } } }), effects: m.effects });
  w.farm.run("askDiff(); askDiff()"); eq(boom, 1, "คลังพังไม่ถามวน");
  m = mk(); w = world({ ...base({ harvest: { diff: { on: false } } }), effects: m.effects }); w.farm.run("migrateDiff()");
  eq(w.farm.run("settings.harvest.sets.combo"), ""); eq(w.farm.run("settings.harvest.diffMoved"), true);
  // 5. Portkey_Effects รุ่นเก่า = รอไว้ก่อน
  m = mk({ diffSet: undefined }); w = world({ ...base(), effects: m.effects }); w.farm.run("migrateDiff()");
  eq(w.farm.run("settings.harvest.diffMoved"), false);
  yes(!/✂️ เก็บแบบร่าย Diffindo/.test(require("fs").readFileSync(require("path").join(__dirname, "..", "ui", "admin-ext.js"), "utf8")), "กล่องเดิมเอาออกแล้ว");
});
done();
