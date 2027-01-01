// เทสวาง/ปรับถังหมักด้วยลูกศร v3.20.0 (เซิร์ฟจำลอง): node Portkey_Farm/test/bingiz.test.js
const { world, last, runner, eq, yes } = require("./world.js");
const { t, done } = runner();
const call = (w, p, ev, d) => w.farm.client[ev](p, d);
const page = (w) => w.pages.find((x) => x.id === "farm");
const BIN = (id, x, z, extra) => ({ id, name: id, x, y: 0, z, yaw: 0, areaId: "Overland", model: "", scale: 1, job: null, ...(extra || {}) });
function mk(bins) {
  const objs = new Map();
  const WorldObject = { create: (k, m, o) => { objs.set(k, { m, ...o }); return { setVirtualWorld() {} }; }, destroy: (k) => { objs.delete(k); } };
  const w = world({ farmData: { "compost.json": { list: bins } }, farmCtx: { WorldObject } });
  return { w, objs, admin: w.mkP(7, "Admin", { x: 0, y: 0, z: 100 }) };
}
const bin = (w, id) => w.farm.run(`binById(${JSON.stringify(id)})`);
t("🎯 ปรับตำแหน่ง: เปิดลูกศรแบบถัง · ลากแล้วถังย้ายจริง · Enter บันทึก", () => {
  const { w, admin } = mk([BIN("b1", 500, 40)]);
  eq(page(w).act(admin, "buildStart", { kind: "bin", id: "b1" }), null);
  const g = last(admin, "pkfarm:giz");
  yes(g.on && g.bin && g.scaleOk && g.mode === "pot", JSON.stringify(g));
  call(w, admin, "pkfarm:gizSet", { pose: { f: 30, r: -20, u: 15, rot: 90, scale: 1.4 } });
  const b = bin(w, "b1");
  eq([b.x, b.y, b.z, b.yaw, b.scale], [530, -20, 55, 90, 1.4]);
  call(w, admin, "pkfarm:gizOp", { op: "done" });
  eq(last(admin, "pkfarm:giz").on, false);
  const saved = w.readData("compost.json").list[0];
  eq([saved.x, saved.z, saved.scale], [530, 55, 1.4]);
});
t("▲▼ ทีละ 5 ซม. · − + ย่อขยาย · 📏 สูงเท่าถังข้างๆ", () => {
  const { w, admin } = mk([BIN("b1", 500, 40), BIN("b2", 700, 80)]);
  page(w).act(admin, "buildStart", { kind: "bin", id: "b1" });
  eq(last(admin, "pkfarm:giz").near, "b2");
  call(w, admin, "pkfarm:gizOp", { op: "binStep", v: "1" }); call(w, admin, "pkfarm:gizOp", { op: "binStep", v: "1" }); call(w, admin, "pkfarm:gizOp", { op: "binStep", v: "-1" });
  eq(bin(w, "b1").z, 45);
  call(w, admin, "pkfarm:gizOp", { op: "binScale", v: "1" }); eq(bin(w, "b1").scale, 1.05);
  call(w, admin, "pkfarm:gizOp", { op: "binMatch" }); eq(bin(w, "b1").z, 80);
  eq(last(admin, "pkfarm:giz").z, 80);
});
t("ยกเลิก / ปิดแถบเล็กกลางทาง = ถังกลับที่เดิม", () => {
  const { w, admin } = mk([BIN("b1", 500, 40)]);
  page(w).act(admin, "buildStart", { kind: "bin", id: "b1" });
  call(w, admin, "pkfarm:gizSet", { pose: { f: 100, u: 50 } });
  call(w, admin, "pkfarm:gizOp", { op: "cancel" });
  eq([bin(w, "b1").x, bin(w, "b1").z], [500, 40]);
  page(w).act(admin, "buildStart", { kind: "bin", id: "b1" });
  call(w, admin, "pkfarm:gizSet", { pose: { u: 70 } });
  page(w).act(admin, "buildStop", {});
  eq(bin(w, "b1").z, 40);
});
t("📍 ย้ายมาหน้าตัว แล้วยกเลิก = กลับที่เดิมจริง (ไม่ใช่หน้าตัว)", () => {
  const { w, admin } = mk([BIN("b1", 5000, 40)]);
  page(w).act(admin, "buildStart", { kind: "bin", id: "b1", here: true });
  yes(Math.abs(bin(w, "b1").x - 5000) > 1000, "ย้ายมาหน้าตัวแล้ว");
  call(w, admin, "pkfarm:gizOp", { op: "cancel" });
  eq([bin(w, "b1").x, bin(w, "b1").z], [5000, 40]);
});
t("+ วางถัง: ถังใหม่เริ่มสูงเท่าถังข้างๆ · ยกเลิก = ไม่มีถังใหม่ · Enter = มีถังใหม่", () => {
  const { w, admin } = mk([BIN("b1", 150, 88)]);
  page(w).act(admin, "buildStart", { kind: "bin", add: true });
  eq(w.farm.run("binData.list.length"), 2);
  eq(w.farm.run("binData.list[1].z"), 88, "สูงเท่าถังในรัศมี 5 ม.");
  call(w, admin, "pkfarm:gizOp", { op: "cancel" });
  eq(w.farm.run("binData.list.length"), 1);
  page(w).act(admin, "buildStart", { kind: "bin", add: true });
  call(w, admin, "pkfarm:gizOp", { op: "done" });
  eq(w.readData("compost.json").list.length, 2);
});
t("ถังแบบจุด (ไม่มีโมเดล): ขึ้นถังตัวอย่างไม่ชนตอนลาก · ปิดแล้วหายไป", () => {
  const { w, objs, admin } = mk([BIN("b1", 500, 40, { model: "none" })]);
  page(w).act(admin, "buildStart", { kind: "bin", id: "b1" });
  const k = [...objs.keys()].find((x) => x.endsWith("-giz"));
  yes(k && objs.get(k).collision === false, JSON.stringify([...objs.keys()]));
  call(w, admin, "pkfarm:gizOp", { op: "done" });
  yes(![...objs.keys()].some((x) => x.endsWith("-giz")));
});
t("📏 แถวนี้สูงเท่ากัน: ถังในรัศมี 5 ม. สูงเท่ากัน · ถังไกลกว่านั้นไม่โดน · ช่องความสูงในตาราง", () => {
  const { w, admin } = mk([BIN("b1", 0, 100), BIN("b2", 200, 60), BIN("b3", 450, 130), BIN("far", 3000, 10)]);
  const r = page(w).act(admin, "binLevel", { id: "b1" });
  yes(/2 ถัง/.test(String(r)), String(r));
  eq(["b2", "b3", "far"].map((id) => bin(w, id).z), [100, 100, 10]);
  page(w).act(admin, "binSave", { id: "far", z: 222 }); eq(bin(w, "far").z, 222);
  yes(page(w).act(admin, "binLevel", { id: "b1" }).error, "ไม่มีถังให้ปรับแล้ว = แจ้ง");
});
t("ไม่มีสิทธิ์ = ลากไม่ได้", () => {
  const { w, admin } = mk([BIN("b1", 500, 40)]);
  const p = w.mkP(8, "Guest");
  w.perms && (w.perms.deny = true);
  page(w).act(admin, "buildStart", { kind: "bin", id: "b1" });
  call(w, p, "pkfarm:gizSet", { pose: { u: 50 } });
  eq(bin(w, "b1").z, 40, "ผู้เล่นที่ไม่ได้เปิดโหมดลากขยับไม่ได้");
});
done();
