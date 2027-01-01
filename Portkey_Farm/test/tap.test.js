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
t("v3.26.0 ✂️ เก็บแบบร่าย Diffindo: เสียงจากคลังเสียง (คนรอบๆ ได้ยิน) + ท่าร่ายไม้ · พืชมีท่าเองใช้ของพืช · ปิด = ไม่มีเสียง", () => {
  const snd = [];
  const effects = { version: "3.1.0", playSound: (p, f, o) => { snd.push([p.id, f, o.near]); return true; }, sounds: () => [{ file: "harvest-diffindo.mp3", name: "✂️ เก็บพืช ดิฟฟินโด" }], play() { return 0; }, registerUsage() {}, list: () => [] };
  const w = world({ farmData: { "types.json": { list: [{ ...TYPE, harvestClip: "" }] }, "points.json": { list: [POINT] }, "plants.json": { list: [PLANT] } }, effects });
  const B = w.B(); B.ensureItem("seed_test", { label: "เมล็ด" }); B.ensureItem("crop_test", { label: "ผล" });
  w.farm.run('settings.harvest.mode = "tap"; settings.harvest.who = "all"');
  const me = w.mkP(3, "Hermione", undefined, "acc5");
  eq(w.farm.run("settings.harvest.diff"), { on: true, clip: "", snd: "harvest-diffindo.mp3", fx: "" });
  call(w, me, "pkfarm:harvestBegin", { id: "pt1" });
  eq(snd, [[3, "harvest-diffindo.mp3", true]]);
  yes(/HoldWand_Cast/.test(last(me, "pkfarm:clip").clip), JSON.stringify(last(me, "pkfarm:clip")));
  eq(last(me, "pkfarm:tapLock").sec, 2, "ยังล็อกจนท่าจบ");
  w.farm.run("harvesting.clear(); typeById('t1').harvestClip = '/Game/A/Chop.Chop'");
  call(w, me, "pkfarm:harvestBegin", { id: "pt1" });
  eq(last(me, "pkfarm:clip").clip, "/Game/A/Chop.Chop", "พืชตั้งท่าเอง = ใช้ท่าของพืช");
  w.farm.run("harvesting.clear(); settings.harvest.diff.on = false");
  const n = snd.length; call(w, me, "pkfarm:harvestBegin", { id: "pt1" });
  eq(snd.length, n, "ปิด = ไม่มีเสียง");
  const a = w.mkP(99, "Admin");
  page(w).act(a, "settingsSave", { harvest: { diff: { on: true, snd: "../evil.mp3", clip: "nope", fx: "/Game/VFX/NS_Cut.NS_Cut" } } });
  eq(w.farm.run("settings.harvest.diff"), { on: true, clip: "", snd: "harvest-diffindo.mp3", fx: "/Game/VFX/NS_Cut.NS_Cut" });
  yes(w.pages.find((x) => x.id === "farm").state(a).ext.sounds.length === 1, "หน้าแอดมินได้รายการคลังเสียง");
});
done();
