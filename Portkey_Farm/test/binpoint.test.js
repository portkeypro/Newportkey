// เทส v3.17.0 (เซิร์ฟจำลอง): 📍 ถังหมักแบบจุด (ไม่มีโมเดล) · 👁️ ชี้จุด
const { world, last, runner, eq, yes } = require("./world.js");
const { t, done } = runner();
const call = (w, p, ev, d) => w.farm.client[ev](p, d);
const page = (w) => w.pages.find((x) => x.id === "farm");
const RECIPE = { id: "r_leaf", label: "ปุ๋ยใบไม้", ings: [{ itemId: "leaf", n: 1 }], min: 30, out: "fert_gold", n: 1 };
function setup(compost = {}) {
  const made = [], gone = [];
  const WO = { create: (key, model, opts) => { made.push({ key, model, opts }); return { setVirtualWorld() {} }; }, destroy: (key) => { gone.push(key); } };
  const w = world({ perms: (p) => p.id === 99, farmCtx: { WorldObject: WO } });
  const B = w.B(); B.ensureItem("leaf", { label: "ใบไม้" }); B.ensureItem("fert_gold", { label: "ปุ๋ยทอง" });
  const admin = w.mkP(99, "Admin");
  page(w).act(admin, "settingsSave", { compost: { recipes: [RECIPE], perPlayer: 1, ...compost } });
  return { w, B, admin, made, gone };
}
const binMade = (made) => made.filter((m) => /-bin-/.test(m.key) && !/-ping$/.test(m.key));

t("ถังปกติ = สร้างโมเดลถังหมักของเกม", () => {
  const { w, admin, made } = setup();
  page(w).act(admin, "binPlace", {});
  eq(binMade(made).length, 1); yes(/DungComposter/.test(binMade(made)[0].model));
});
t("ถังนี้ตั้ง 📍 จุดอย่างเดียว = ลบโมเดล ไม่สร้างใหม่ · ปุ่ม F/หมักยังใช้ได้", () => {
  const { w, B, admin, made, gone } = setup();
  page(w).act(admin, "binPlace", {});
  const bin = w.farm.run("binData.list[0]");
  made.length = 0;
  const r = page(w).act(admin, "binSave", { id: bin.id, model: "none" });
  yes(!(r && r.error), JSON.stringify(r));
  eq(w.farm.run("binData.list[0].model"), "none");
  yes(gone.some((k) => /-bin-/.test(k)), "ลบโมเดลเดิม"); eq(binMade(made).length, 0);
  const pot = w.farm.run("clientState()").pots.find((x) => x.id === bin.id);
  yes(pot && pot.text === "หมักปุ๋ย", "ยังมีจุดกด");
  const p = w.mkP(1, "Harry", { x: 100, y: 0, z: 0 }); B.give(p, "leaf", 1);
  call(w, p, "pkfarm:open", { id: bin.id }); eq(last(p, "pkfarm:compost").mode, "compost");
  call(w, p, "pkfarm:compostStart", { id: bin.id, recipe: "r_leaf" });
  yes(w.farm.run("binData.list[0].job"), "เริ่มหมักได้"); eq(B.count(p, "leaf"), 0);
});
t("รีสตาร์ท: ถังแบบจุดไม่ถูกสร้างโมเดล", () => {
  const { w, admin, made } = setup();
  page(w).act(admin, "binPlace", {}); page(w).act(admin, "binPlace", {});
  page(w).act(admin, "binSave", { id: w.farm.run("binData.list[0].id"), model: "NONE" });
  made.length = 0;
  w.farm.run("(binData.list || []).forEach(showBin)");
  eq(binMade(made).length, 1, "เหลือแค่ถังที่ 2");
});
t("โมเดลกลางเป็น 📍 จุดอย่างเดียว = ถังที่ไม่ได้ตั้งเองเป็นจุดทั้งหมด · ถังที่ตั้งโมเดลเองยังมีโมเดล", () => {
  const { w, admin, made } = setup({ model: "none" });
  eq(w.farm.run("settings.compost.model"), "none");
  page(w).act(admin, "binPlace", {});
  eq(binMade(made).length, 0);
  const M = "/Game/Environment/Hogsmeade/BLDG_Honeydukes/Meshes/SM_Barrel_01.SM_Barrel_01";
  page(w).act(admin, "binSave", { id: w.farm.run("binData.list[0].id"), model: M });
  eq(binMade(made).length, 1); eq(binMade(made)[0].model, M);
  page(w).act(admin, "settingsSave", { compost: { recipes: [RECIPE], model: "" } });
  yes(/DungComposter/.test(w.farm.run("settings.compost.model")), "เลือกมีโมเดล = กลับเป็นค่าเริ่มต้น");
});
t("👁️ ชี้จุด = ถังเล็กไม่ชน 15 วินาที แล้วหาย · เฉพาะแอดมิน", () => {
  const { w, admin, made, gone } = setup();
  page(w).act(admin, "binPlace", {});
  const id = w.farm.run("binData.list[0].id");
  page(w).act(admin, "binSave", { id, model: "none" });
  const r = page(w).act(admin, "binPing", { id });
  yes(/15 วินาที/.test(String(r)), JSON.stringify(r));
  const pg = made.find((m) => /-ping$/.test(m.key));
  yes(pg && /DungComposter/.test(pg.model) && pg.opts.collision === false && pg.opts.ttl === 15 && pg.opts.scale < 1, JSON.stringify(pg));
  w.runTimers();
  yes(gone.some((k) => /-ping$/.test(k)), "หายเอง");
  const p = w.mkP(1, "Harry");
  const r2 = page(w).act(p, "binPing", { id });
  yes(r2 && r2.error, "คนทั่วไปใช้ไม่ได้");
});
t("หน้าแอดมินได้ค่า point + ownModel none", () => {
  const { w, admin } = setup();
  page(w).act(admin, "binPlace", {});
  page(w).act(admin, "binSave", { id: w.farm.run("binData.list[0].id"), model: "none" });
  const bins = w.farm.run("(binData.list || []).map((b) => ({ own: binModelOk(b.model) ? b.model : '', point: binIsPoint(b) }))");
  eq(bins, [{ own: "none", point: true }]);
});
done();
