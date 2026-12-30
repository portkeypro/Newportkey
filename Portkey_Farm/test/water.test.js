// เทสรดน้ำพืช + คาถา Aguamenti v3.11.0 (เซิร์ฟจำลอง): node Portkey_Farm/test/water.test.js
const { world, last, runner, eq, yes } = require("./world.js");
const { t, done } = runner();
const TYPE = { id: "t1", name: "มัลโลว์", enabled: true, size: "m", seed: "seed_test", night: true, stages: [{ model: "", scale: 1, sec: 600 }, { model: "", scale: 1, sec: 0 }], yields: [{ itemId: "crop_test", min: 2, max: 2 }], seedReturnPct: 0, maxPerPlayer: 0 };
const POINT = { id: "pt1", name: "กระถางหลังปราสาท", propId: "", model: "", x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland", slots: { s: [], m: [{ r: -20, f: 0, u: 30 }, { r: 20, f: 0, u: 30 }], l: [] } };
const call = (w, p, ev, d) => w.farm.client[ev](p, d);
const page = (w) => w.pages.find((x) => x.id === "farm");
function setup(o = {}) {
  const defined = [], grants = [];
  const skills = { has: (p, k, key) => grants.some((g) => g[0] === p.id && g[1] === key), grant: (p, k, key) => { grants.push([p.id, key]); return ""; } };
  const w = world({ farmData: { "types.json": { list: [{ ...TYPE, ...(o.type || {}) }] }, "points.json": { list: [POINT] } }, skills,
    farmCtx: { Spells: { define: (d) => { defined.push(d); return { ...d, lock: "Spell_" + d.id }; } }, Pvp: { setSpellDamage() {} } } });
  const B = w.B(); B.ensureItem("seed_test", { label: "เมล็ด" }); B.ensureItem("crop_test", { label: "ผล" });
  page(w).act(w.mkP(99, "Admin"), "settingsSave", { ferts: [] });
  w.farm.run("gameMinutes = () => 1200");   // กลางคืน
  const p = w.mkP(1, "Harry"); B.give(p, "seed_test", 5);
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" });
  return { w, B, p, defined, grants };
}
const plants = (w) => w.farm.run("plantsData.list");
const tick = (w) => w.farm.run("tick()");

t("พืชกลางคืนเปิดรดน้ำให้เอง (ทุก 5 นาที ให้เวลา 3 นาที) · ปลูกแล้วมีรอบแรก · ส่งเวลาให้ป้าย", () => {
  const { w } = setup();
  const ty = w.farm.run("typeById('t1')");
  eq(ty.water.on, true); eq(ty.water.every, 5); eq(ty.water.win, 3);
  const ps = plants(w); eq(ps.length, 2);
  yes(Math.abs(ps[0].wDue - Date.now() - 5 * 60000) < 5000, String(ps[0].wDue - Date.now()));
  const st = w.farm.run("clientState()").plants.find((x) => x.id === ps[0].id);
  eq(st.wEnd - st.wDue, 3 * 60000);
});
t("พืชกลางวัน (ไม่ตั้ง) = ไม่ต้องรดน้ำ", () => {
  const { w } = setup({ type: { night: false } });
  eq(w.farm.run("typeById('t1')").water.on, false);
  yes(!plants(w)[0].wDue, "ไม่มีรอบรดน้ำ");
});
t("ไม่รดภายในเวลา = ต้นตาย + เจ้าของได้ข้อความ (ทั้งต้นที่สุกแล้ว)", () => {
  const { w, p } = setup();
  w.farm.run("plantsData.list.forEach((x) => { x.ripe = true; x.ripeAt = Date.now(); x.wDue = Date.now() - 4 * 60000; })");
  tick(w);
  eq(plants(w).length, 0);
  yes(/ตายแล้ว เพราะไม่ได้รดน้ำ/.test((last(p, "pkfarm:steal") || {}).msg || ""), JSON.stringify(last(p, "pkfarm:steal")));
});
t("เจ้าของออฟไลน์ตอนต้นตาย = ได้ข้อความตอนเข้าเกม", () => {
  const { w } = setup();
  w.farm.run("plantsData.list.forEach((x) => { x.owner = 'acc7|Ron'; x.wDue = Date.now() - 4 * 60000; })");
  tick(w);
  eq(plants(w).length, 0);
  eq(w.farm.run("stealBox.byOwner['acc7|Ron'].length"), 2);
});
t("ยังไม่ถึงเวลาตาย = ยังอยู่ · กด F รดน้ำ: ยังไม่ถึงรอบรดไม่ได้ · ถึงรอบรดได้ เลื่อนรอบถัดไป", () => {
  const { w, p } = setup();
  call(w, p, "pkfarm:water", { id: "pt1" });
  yes(/ยังไม่ต้องรดน้ำ/.test(last(p, "pkfarm:toast").msg), last(p, "pkfarm:toast").msg);
  w.farm.run("plantsData.list.forEach((x) => { x.wDue = Date.now() - 2 * 60000; })");
  tick(w); eq(plants(w).length, 2);
  call(w, p, "pkfarm:water", { id: "pt1" });
  yes(/รดน้ำแล้ว 2 ต้น/.test(last(p, "pkfarm:toast").msg), last(p, "pkfarm:toast").msg);
  yes(plants(w).every((x) => x.wDue > Date.now() + 4 * 60000), "รอบถัดไป");
  yes(last(p, "pkfarm:clip"), "มีท่าร่ายไม้");
});
t("คนอื่นรดน้ำแทนไม่ได้", () => {
  const { w } = setup();
  w.farm.run("plantsData.list.forEach((x) => { x.wDue = Date.now() - 60000; })");
  const r = w.mkP(2, "Ron");
  call(w, r, "pkfarm:water", { id: "pt1" });
  yes(/เฉพาะคนที่ปลูก/.test(last(r, "pkfarm:toast").msg), last(r, "pkfarm:toast").msg);
});
t("คาถา Aguamenti: สร้างตอนเปิดเซิร์ฟ (ไม่มีดาเมจ) · ให้ทุกคนผ่าน Portkey_Skills", () => {
  const { w, p, defined, grants } = setup();
  const d = defined[defined.length - 1];
  eq(d.id, "Aguamenti"); eq(d.stats.damage, 0); eq(d.parts.onHit, "none"); eq(d.category, "utility");
  yes(/Portkey_Farm\/ui\/img\/spell_aguamenti\.png/.test(d.icon), d.icon);
  call(w, p, "pkfarm:hello", {});
  w.runTimers(5000);
  yes(grants.some((g) => g[0] === 1 && g[1] === "aguamenti"), JSON.stringify(grants));
});
t("ร่าย Aguamenti ใส่ต้น = รดน้ำ (จุดที่เล็งโดน หรือแนวที่เล็ง) · เล็งผิดทาง = ไม่นับ", () => {
  const { w, p } = setup();
  w.farm.run("plantsData.list.forEach((x) => { x.wDue = Date.now() - 60000; })");
  const due0 = plants(w)[0].wDue;
  w.farm.fire("playerSpellCast", p, "Aguamenti", { aimYaw: 0, wand: { x: -800, y: 3000, z: 100 }, target: null });   // เล็งไปอีกทาง
  eq(plants(w)[0].wDue, due0);
  w.farm.fire("playerSpellCast", p, "Aguamenti", { aimYaw: 0, wand: { x: -800, y: 0, z: 100 }, target: null });   // ยิงไปทางกระถาง
  yes(plants(w).every((x) => x.wDue > Date.now() + 4 * 60000), "รดด้วยแนวที่เล็ง");
  w.farm.run("plantsData.list.forEach((x) => { x.wDue = Date.now() - 60000; })");
  w.farm.fire("playerSpellCast", p, "Aguamenti", { aimYaw: 90, wand: { x: 0, y: -500, z: 0 }, target: { kind: "point", id: null, point: { x: 10, y: 5, z: 30 } } });
  yes(plants(w).every((x) => x.wDue > Date.now() + 4 * 60000), "รดด้วยจุดที่เล็งโดน");
  const r = w.mkP(2, "Ron");
  w.farm.run("plantsData.list.forEach((x) => { x.wDue = Date.now() - 60000; })");
  w.farm.fire("playerSpellCast", r, "Aguamenti", { aimYaw: 0, wand: { x: -800, y: 0, z: 100 }, target: null });
  yes(plants(w).every((x) => x.wDue < Date.now()), "คนอื่นร่ายแทนไม่ได้");
});
t("หน้าพืช: บันทึกตั้งค่ารดน้ำ (ค่าแปลกถูกล้าง) · ตั้งค่าคาถาในหน้าตั้งค่าฟาร์ม", () => {
  const { w, defined } = setup();
  const a = w.mkP(99, "Admin");
  const ty = w.farm.run("clone(typeById('t1'))");
  page(w).act(a, "typeSave", { ...ty, water: { on: true, every: 0, win: 9999 } });
  const t2 = w.farm.run("typeById('t1')");
  eq(t2.water.every, 1); eq(t2.water.win, 600);
  const n = defined.length;
  page(w).act(a, "settingsSave", { aqua: { rangeM: 99, cd: 3, fx: "/Game/VFX/NS_Water.NS_Water", giveAll: false } });
  const q = w.farm.run("settings.aqua");
  eq(q.rangeM, 40); eq(q.cd, 3); eq(q.giveAll, false);
  yes(defined.length > n, "สร้างคาถาใหม่ตามค่าที่เปลี่ยน");
  eq(defined[defined.length - 1].parts.projectile, "/Game/VFX/NS_Water");
});
t("ราคาแนะนำใหม่: มัลโลว์สวีท 40 · รากชริเวลฟิก 60 · ผลชริเวลฟิก 150", () => {
  const { w } = setup();
  const E = w.farm.run("ECO_PLANTS");
  const m = E.find((x) => x.key === "Mallowsweet"), s = E.find((x) => x.key === "Shrivelfig");
  eq(m.y[0][4], 40); eq(s.y[0][4], 60); eq(s.y[1][4], 150);
});
done();
