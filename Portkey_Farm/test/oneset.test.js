// เทสชุดเอฟเฟกต์ช่องเดียว v3.23.0 (เซิร์ฟจำลอง): node Portkey_Farm/test/oneset.test.js
// ค่าเดิมชุดเดียว -> ช่องเดียว · เลือกหลายชุด/ท่าเดี่ยวคงเดิม · พืชเลือกเอง = ไม่โดนชุดค่ากลางทับ · หน้าต่างในเกมช่องเดียว
const { world, last, runner, eq, yes } = require("./world.js");
const fs = require("fs");
const { t, done } = runner();
const call = (w, p, ev, d) => w.farm.client[ev](p, d);
const ST = [{ model: "/Game/A/SM_X.SM_X", scale: 1, sec: 60 }, { model: "/Game/A/SM_Y.SM_Y", scale: 1, sec: 0 }];
const type = (id, fxSets) => ({ id, name: id, enabled: true, size: "m", seed: "seed_test", stages: ST, yields: [{ itemId: "crop_test", min: 1, max: 1 }], maxPerPlayer: 0, fxSets });
const CLIP = "clip:/Game/Animation/Hu_Wave.Hu_Wave";
function fx() {
  const plays = [], statuses = [], sets = { a1: ["ก้มเก็บ", ["anim"]], s1: ["กรี๊ด", ["snd"]], g1: ["แสง", ["fx"]], c1: ["ครบ", ["anim", "snd", "st"]], h1: ["ถือ", ["hand"]] };
  const get = (k, id) => (sets[id] ? { id, name: sets[id][0], items: sets[id][1].map((x) => ({ k: x, id })) } : null);
  return { plays, statuses, usage: null, oneKind: true, get, list: (k) => Object.entries(sets).filter(([, v]) => k === "combo" || v[1].includes(k)).map(([id, v]) => ({ id, name: v[0], len: 2 })), play: (p, r, o) => { plays.push(Object.fromEntries(Object.entries(r).filter(([, v]) => v))); return 2; }, stop() {}, status: (p, id) => { statuses.push(id); return true; }, comboStatus: (id) => (id === "c1" ? id : ""), registerUsage(n, f) { this.usage = f; }, unregisterUsage() {} };
}
const real = (o) => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v));
function mk(types, hv, can, extra) {
  const E = fx();
  const w = world({ effects: E, farmData: { "types.json": { list: types }, ...(extra || {}) } });
  w.farm.run(`delete settings.fxOne; typesData.list = ${JSON.stringify(types)}; settings.harvest.sets = ${JSON.stringify(hv || {})}; if (${JSON.stringify(can || null)}) settings.can.sets = ${JSON.stringify(can || {})}; registerFxUsage()`);
  return { E, w, me: w.mkP(3, "Hermione", undefined, "acc5"), T: (id) => real(w.farm.run(`typesData.list.find((x) => x.id === "${id}").fxSets`)), hv: () => real(w.farm.run("settings.harvest.sets")) };
}
t("ชุดเดียวแบบเดิม -> ช่องเดียว · เล่นชุดเดิม", () => {
  const m = mk([type("mand", { anim: "a1", snd: "-", st: "" }), type("dit", {}), type("off", { anim: "-", snd: "-", fx: "-", hand: "-", obj: "-", combo: "-" })], { anim: "a1" }, { anim: "a1", done: "g1" });
  eq(JSON.stringify(m.T("mand")), '{"combo":"a1"}'); eq(JSON.stringify(m.hv()), '{"combo":"a1"}'); eq(m.T("off").anim, "-");
  eq(JSON.stringify(real(m.w.farm.run("settings.can.sets"))), '{"done":"g1","combo":"a1"}');
  eq(JSON.stringify(real(m.w.farm.run('hvSets(typeById("dit"))'))), '{"combo":"a1"}'); eq(JSON.stringify(real(m.w.farm.run('hvSets(typeById("off"))'))), "{}");
  eq(m.E.usage().filter((x) => x.id === "a1").length, 3, "หน้าชุดบอกว่าใช้ที่ไหน");
});
t("เลือกไว้หลายชุด / ท่าเดี่ยวจากคลัง / ชุดที่ถูกลบ = ไม่แตะ เล่นครบเหมือนเดิม", () => {
  const m = mk([type("two", { anim: "a1", snd: "s1" }), type("clip", { anim: CLIP }), type("gone", { fx: "zzz" })], {});
  eq(JSON.stringify(m.T("two")), '{"anim":"a1","snd":"s1"}'); eq(m.T("clip").anim, CLIP); eq(m.T("gone").fx, "zzz");
});
t("เสียงของค่ากลางที่เล่นพร้อมท่าของพืช ไม่หายหลังแปลง", () => {
  const m = mk([type("mand", { anim: "a1" })], { snd: "s1" });
  eq(JSON.stringify(real(m.w.farm.run('hvSets(typeById("mand"))'))), '{"anim":"a1","snd":"s1"}');
});
t("พืชเลือกชุดเอง = ใช้ชุดของพืช ไม่โดนชุดค่ากลางทับ", () => {
  const m = mk([type("mand", { snd: "s1", anim: "a1" }), type("c", { combo: "h1" })], { combo: "c1" });
  eq(JSON.stringify(real(m.w.farm.run('hvSets(typeById("mand"))'))), '{"anim":"a1","snd":"s1"}'); eq(JSON.stringify(real(m.w.farm.run('hvSets(typeById("c"))'))), '{"combo":"h1"}');
});
t("แปลงครั้งเดียว: เลือกใหม่ทีหลังไม่โดนแก้", () => {
  const m = mk([type("mand", { anim: "a1" })], {}, { combo: "c1", done: "g1" });
  eq(m.w.farm.run("settings.can.sets.done"), "", "เดิมไม่เคยเล่นคู่กับชุดรวม");
  m.w.farm.run('settings.can.sets.done = "g1"; registerFxUsage()'); eq(m.w.farm.run("settings.can.sets.done"), "g1");
  eq(m.w.farm.run("cleanSettings({ reachM: 3 }, settings).fxOne"), true, "บันทึกหน้าตั้งค่าแล้วยังจำ");
});
t("ปลูก: ชุดเล่นตอนเริ่ม · ชุดตอนปลูกเสร็จเล่นตอนจบ · สถานะในชุดเล่นตอนจบ", () => {
  const m = mk([type("mand", {})], {});
  m.w.P = m.me; m.w.farm.run("globalThis.__p = null"); const f = m.w.farm.run("plantFx"); const r = f(m.me, { combo: "c1", done: "g1" }, { x: 0, y: 0, z: 0, areaId: "Overland" }, 1000);
  eq(r.anim, true); eq(JSON.stringify(m.E.plays), '[{"combo":"c1"}]'); m.w.runTimers(2000);
  eq(JSON.stringify(m.E.plays[1]), '{"fx":"g1"}'); eq(m.E.statuses.join(), "c1");
});
t("หน้าต่างในเกมตอนเก็บ: รายการเดียว · เลือกใหม่แทนของเดิม · บันทึก", () => {
  const m = mk([type("mand", { anim: "a1", snd: "s1", st: "c1" })], {});
  const pg = m.w.pages.find((x) => x.id === "farm"); const r = pg.act(m.me, "buildStart", { kind: "hva", typeId: "mand" });
  let d = last(m.me, "pkfarm:hva"); yes(d, JSON.stringify([r, m.me.out.map((x) => x[0])])); eq(d.list.filter((x) => !x.id.startsWith("clip:")).length, 5); eq(d.tl.length, 2); eq(d.tl[0].name, "ก้มเก็บ");
  call(m.w, m.me, "pkfarm:hvaOp", { op: "set", k: "one", v: "c1" }); d = last(m.me, "pkfarm:hva"); eq(JSON.stringify(real(d.sets)), '{"combo":"c1"}');
  call(m.w, m.me, "pkfarm:hvaOp", { op: "set", k: "one", v: "-" }); eq(JSON.stringify(real(m.w.farm.run('hvSets({ fxSets: builds.get(3).draft.mand })'))), "{}");
  call(m.w, m.me, "pkfarm:hvaOp", { op: "set", k: "one", v: CLIP }); eq(JSON.stringify(real(last(m.me, "pkfarm:hva").sets)), JSON.stringify({ anim: CLIP }));
  call(m.w, m.me, "pkfarm:hvaOp", { op: "set", k: "one", v: "h1" }); call(m.w, m.me, "pkfarm:hvaOp", { op: "save" }); eq(JSON.stringify(m.T("mand")), '{"combo":"h1"}');
});
done();
