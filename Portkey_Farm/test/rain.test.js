// เทสแบบรดน้ำ "ฝนของเกม" + เอฟเฟกต์ใส่ปุ๋ยของเกม v3.13.0 (เซิร์ฟจำลอง): node Portkey_Farm/test/rain.test.js
const { world, last, runner, eq, yes } = require("./world.js");
const { t, done } = runner();
const TYPE = { id: "t1", name: "มัลโลว์", enabled: true, size: "m", seed: "seed_test", night: true, stages: [{ model: "", scale: 1, sec: 600 }, { model: "", scale: 1, sec: 0 }], yields: [{ itemId: "crop_test", min: 1, max: 1, pct: 100 }] };
const POINT = { id: "pt1", name: "กระถาง", propId: "", model: "", x: 1000, y: 0, z: 0, yaw: 0, areaId: "Overland", slots: { s: [], m: [{ r: -20, f: 0, u: 30 }, { r: 20, f: 0, u: 30 }], l: [] } };
const call = (w, p, ev, d) => w.farm.client[ev](p, d);
const page = (w) => w.pages.find((x) => x.id === "farm");
function herb() {
  const log = [], live = new Map();
  return { log, live, Herbology: {
    place(size, x, y, z, opt) { const uid = 500 + log.length; log.push(["place", size, Math.round(x), Math.round(y), Math.round(z), opt]); live.set(uid, true); return uid; },
    plant(uid, id) { log.push(["plant", uid, id]); return true; },
    fertilize(uid, id) { log.push(["fert", uid, id]); return true; },
    remove(uid) { log.push(["remove", uid]); live.delete(uid); return true; },
    get: () => null, list: () => [], setGrowth: () => true, harvest: () => true, clear: () => true,
  } };
}
function setup(settings = {}, withHerb = true, extra = {}) {
  const h = herb();
  const w = world({ perms: (p) => p.id === 99, farmData: { "types.json": { list: [TYPE] }, "points.json": { list: [POINT] }, ...extra }, farmCtx: withHerb ? { Herbology: h.Herbology } : {} });
  const B = w.B(); B.ensureItem("seed_test", { label: "เมล็ด" }); B.ensureItem("crop_test", { label: "ผล" }); B.ensureItem("fert_a", { label: "ปุ๋ย" });
  const admin = w.mkP(99, "Admin", { x: 900, y: 0, z: 0 });
  page(w).act(admin, "settingsSave", { ferts: settings.gfert ? [{ itemId: "fert_a", label: "ปุ๋ย" }] : [], ...settings });
  w.farm.run("gameMinutes = () => 1200");
  const p = w.mkP(1, "Harry", { x: 900, y: 0, z: 0 }); B.give(p, "seed_test", 5); B.give(p, "fert_a", 5);
  return { w, h, B, p, admin };
}
const RAIN = { can: { style: "rain", rain: { size: "Medium_Plant", f: 0, r: 0, u: -30, sec: 5, plant: "Mandrake", clip: "/Game/Anim/Rain.Rain", clipSec: 2 } } };
t("ค่าเริ่มต้น = บัวรดน้ำ (ไม่แตะกระถางเกม) · ค่าแปลกถูกตัด", () => {
  const { w, h, p } = setup();
  eq(w.farm.run("settings.can.style"), "can");
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" }); w.runTimers(1000);
  eq(h.log.length, 0);
  const { w: w2 } = setup({ can: { style: "x", rain: { size: "Huge", u: 9999, sec: 99, plant: "a b;c", clip: "javascript:1" } } });
  const r = w2.farm.run("settings.can"); eq(r.style, "can"); eq([r.rain.size, r.rain.u, r.rain.sec, r.rain.plant, r.rain.clip], ["Small_Plant", 500, 20, "abc", ""]);
});
t("แบบฝน: ปลูก = วางกระถางเกมที่กระถางเรา (จมตามที่ตั้ง) + ปลูก + เอาออกตามวินาที · ไม่มีบัว · ท่าของแบบฝน", () => {
  const { w, h, p } = setup(RAIN);
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" });
  w.runTimers(1000);
  const pl = h.log.find((x) => x[0] === "place");
  yes(pl, JSON.stringify(h.log)); eq([pl[1], pl[2], pl[4]], ["Medium_Plant", 1000, -30]); eq(pl[5].hideReadyIcon, true);
  yes(h.log.some((x) => x[0] === "plant" && x[2] === "Mandrake"));
  eq(h.live.size, 1);
  w.runTimers(5000); eq(h.live.size, 0, "เอาออกแล้ว");
  eq(last(p, "pkfarm:clip").clip, "/Game/Anim/Rain.Rain");
  yes(!w.farm.run("cans.size"), "ไม่มีบัวลอย");
});
t("แบบฝน: กด F รดน้ำ = ฝน + ท่าแบบฝน", () => {
  const { w, h, p } = setup(RAIN);
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" }); w.runTimers(10000); h.log.length = 0;
  w.farm.run("plantsData.list.forEach((x) => { x.wDue = Date.now() - 60000; })");
  call(w, p, "pkfarm:water", { id: "pt1" });
  yes(/รดน้ำแล้ว 2 ต้น/.test(last(p, "pkfarm:toast").msg));
  yes(h.log.some((x) => x[0] === "place"), JSON.stringify(h.log));
  eq(last(p, "pkfarm:clip").clip, "/Game/Anim/Rain.Rain");
});
t("เอฟเฟกต์ใส่ปุ๋ยของเกม: ปลูกพร้อมปุ๋ย = วาง + ปลูก + ใส่ปุ๋ยของเกม (แม้ใช้แบบบัว) · ปิด = ไม่มี", () => {
  const { w, h, p } = setup({ gfert: { on: true, id: "MooncalfDungFertilizer", sec: 7 } });
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1", fert: "fert_a" });
  w.runTimers(2000);
  yes(h.log.some((x) => x[0] === "fert" && x[2] === "MooncalfDungFertilizer"), JSON.stringify(h.log));
  const { w: w2, h: h2, p: p2 } = setup({ gfert: { on: false } });
  call(w2, p2, "pkfarm:plant", { id: "pt1", type: "t1", fert: "fert_a" }); w2.runTimers(2000);
  eq(h2.log.length, 0);
});
t("เซิร์ฟไม่มีระบบกระถางเกม + เลือกแบบฝน = ใช้บัวแทน ไม่พัง", () => {
  const { w, p } = setup(RAIN, false);
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" });
  w.runTimers(1000);
  yes(/ปลูก/.test(last(p, "pkfarm:toast").msg));
});
t("ปุ่มลองในหน้าแอดมิน + /herbprobe rain ใช้กระถางฟาร์มใกล้สุด", () => {
  const { w, h, admin } = setup(RAIN);
  const r = page(w).act(admin, "previewCan", { can: { ...RAIN.can, rain: { ...RAIN.can.rain, size: "Large_Plant" } } });
  yes(!(r && r.error), JSON.stringify(r));
  const pl = h.log.find((x) => x[0] === "place"); eq([pl[1], pl[2]], ["Large_Plant", 1000]);
  h.log.length = 0; w.notes.length = 0;
  w.farm.fire("chatCommand", admin, "/herbprobe rain small 40", "herbprobe", ["rain", "small", "40"]);
  const p2 = h.log.find((x) => x[0] === "place"); eq([p2[1], p2[4]], ["Small_Plant", -40]);
  yes(w.notes.some((n) => /ฝนที่กระถางใกล้สุด/.test(n[1])), JSON.stringify(w.notes));
});
t("v3.13.1 แม่แบบเลือกฝนของเกมเอง: ค่ารวมเป็นบัว แต่จุดที่ใช้แม่แบบนี้ = ฝน · ไม่มีสิทธิ์ = ไม่ได้", () => {
  const TPL = { id: "tp1", name: "โต๊ะ", model: "", slots: POINT.slots, adj: {} };
  const { w, h, p, admin } = setup({}, true, { "templates.json": { list: [TPL] }, "points.json": { list: [{ ...POINT, tpl: "tp1" }] } });
  eq(w.farm.run("settings.can.style"), "can");
  const bad = page(w).act(p, "templateRain", { id: "tp1", style: "rain" }); yes(bad && bad.error);
  const r = page(w).act(admin, "templateRain", { id: "tp1", style: "rain", rain: { size: "Large_Plant", u: -20, sec: 3, plant: "Mandrake" } });
  yes(/ฝนของเกม/.test(String(r && (r.msg || r.message || r))), JSON.stringify(r));
  const tc = w.farm.run("tplById('tp1').can"); eq([tc.style, tc.rain.size, tc.rain.u], ["rain", "Large_Plant", -20]);
  eq(w.farm.run("settings.can.style"), "can", "ค่ารวมไม่เปลี่ยน");
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" }); w.runTimers(1000);
  const pl = h.log.find((x) => x[0] === "place"); yes(pl, JSON.stringify(h.log)); eq([pl[1], pl[4]], ["Large_Plant", -20]);
  page(w).act(admin, "templateRain", { id: "tp1", style: "can" });
  eq(w.farm.run("tplById('tp1').can.style"), "can");
});
t("v3.14.0 ตั้งฝนในเกม (ลูกศร): เปิด = ฝนตกที่กระถาง · ลากแล้วหยุด = ตกใหม่ตรงใหม่ · ◀ ▶ ขนาด · Enter บันทึกค่ารวม", () => {
  const { w, h, admin } = setup({});
  const r = page(w).act(admin, "buildStart", { kind: "rain", rain: { size: "Small_Plant", u: 0 } });
  yes(!(r && r.error), JSON.stringify(r));
  const gz = last(admin, "pkfarm:giz"); eq([gz.mode, gz.noRot, gz.base.x], ["rain", true, 1000]);
  eq(h.log.filter((x) => x[0] === "place").length, 1);
  call(w, admin, "pkfarm:gizSet", { pose: { f: 0, r: 40, u: -25 } });
  w.runTimers(400);
  const pls = h.log.filter((x) => x[0] === "place"); eq(pls.length, 2, JSON.stringify(h.log));
  eq([pls[1][3], pls[1][4]], [40, -25], "ขวา 40 จม 25");
  yes(h.log.some((x) => x[0] === "remove"), "เอาอันเก่าออกก่อน");
  call(w, admin, "pkfarm:gizOp", { op: "rstep", v: 1 });
  eq(last(admin, "pkfarm:giz").rain.size, "Medium_Plant");
  call(w, admin, "pkfarm:gizOp", { op: "rset", v: { k: "sec", val: 6 } });
  call(w, admin, "pkfarm:gizOp", { op: "done" });
  const c = w.farm.run("settings.can"); eq([c.style, c.rain.size, c.rain.r, c.rain.u, c.rain.sec], ["rain", "Medium_Plant", 40, -25, 6]);
  eq(h.live.size, 0, "ปิดแล้วไม่มีกระถางเกมค้าง");
  eq(last(admin, "pkfarm:giz").on, false);
});
t("v3.14.0 ตั้งฝนเฉพาะแม่แบบ: ต้องยืนใกล้กระถางของแม่แบบ · Enter = บันทึกที่แม่แบบ ค่ารวมไม่เปลี่ยน · Esc = ไม่เปลี่ยน", () => {
  const TPL = { id: "tp1", name: "โต๊ะ", model: "", slots: POINT.slots, adj: {} };
  const { w, h, admin } = setup({}, true, { "templates.json": { list: [TPL, { ...TPL, id: "tp2", name: "อื่น" }] }, "points.json": { list: [{ ...POINT, tpl: "tp1" }] } });
  const bad = page(w).act(admin, "buildStart", { kind: "rain", tplId: "tp2" }); yes(bad && bad.error, "ไม่มีกระถางของแม่แบบนี้ใกล้ ๆ");
  page(w).act(admin, "buildStart", { kind: "rain", tplId: "tp1" });
  call(w, admin, "pkfarm:gizSet", { pose: { f: 30, r: 0, u: -10 } }); w.runTimers(400);
  call(w, admin, "pkfarm:gizOp", { op: "cancel" });
  eq(w.farm.run("tplById('tp1').can.style"), "can", "ยกเลิก = ไม่เปลี่ยน (v3.18.0 แม่แบบได้สำเนาค่ารวมตั้งแต่เปิดเซิร์ฟ)");
  page(w).act(admin, "buildStart", { kind: "rain", tplId: "tp1" });
  call(w, admin, "pkfarm:gizSet", { pose: { f: 30, r: 0, u: -10 } }); w.runTimers(400);
  call(w, admin, "pkfarm:gizOp", { op: "done" });
  const tc = w.farm.run("tplById('tp1').can"); eq([tc.style, tc.rain.f, tc.rain.u], ["rain", 30, -10]);
  eq(w.farm.run("settings.can.style"), "can");
  eq(h.live.size, 0);
});
done();
