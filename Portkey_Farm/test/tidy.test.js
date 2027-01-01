// เทสจัดหน้าตั้งค่าฟาร์ม v3.18.0 (เซิร์ฟจำลอง): node Portkey_Farm/test/tidy.test.js
const { world, runner, eq, yes } = require("./world.js");
const { t, done } = runner();
const POINT = { id: "pt1", name: "กระถาง", propId: "", model: "", tpl: "tp1", x: 1000, y: 0, z: 0, yaw: 0, areaId: "Overland", slots: { s: [], m: [{ r: 0, f: 0, u: 30 }], l: [] } };
const TPL = (id, can) => ({ id, name: id, model: "", scale: 1, slots: { s: [], m: [{ r: 0, f: 0, u: 30 }], l: [] }, adj: {}, ...(can ? { can } : {}) });
const page = (w) => w.pages.find((x) => x.id === "farm");
function herb() {
  const log = [];
  return { log, Herbology: { place(size, x, y, z, opt) { log.push(["place", size, Math.round(x), Math.round(y), Math.round(z), opt]); return 700 + log.length; }, plant: () => true, fertilize(uid, id) { log.push(["fert", uid, id]); return true; }, remove: () => true, get: () => null, list: () => [], setGrowth: () => true, harvest: () => true, clear: () => true } };
}
t("ครั้งแรก: แม่แบบที่ยังใช้ค่ารวมได้สำเนาแบบรดน้ำไปเป็นของตัวเอง · แม่แบบที่ตั้งเองไว้ไม่ถูกทับ · ทำครั้งเดียว", () => {
  const own = { model: "", noWater: true, sec: 1, style: "rain", rain: { size: "Large_Plant", clip: "/Game/A.A" } };
  const w = world({ farmData: { "settings.json": { can: { clip: "/Game/Old.Old", clipSec: 4 } }, "templates.json": { list: [TPL("tp1"), TPL("tp2", own)] } } });
  const l = w.farm.run("tplData.list");
  eq(l[0].can.clip, "/Game/Old.Old"); eq(l[1].can.style, "rain"); eq(l[1].can.rain.size, "Large_Plant");
  eq(w.farm.run("settings.canTplV"), 1);
  w.farm.run("settings.can.clip = '/Game/New.New'; migrate()");
  eq(w.farm.run("tplData.list[0].can.clip"), "/Game/Old.Old", "ย้ายครั้งเดียว ไม่ทับซ้ำ");
});
t("แม่แบบใหม่ได้แบบรดน้ำเริ่มต้นเป็นของตัวเอง", () => {
  const w = world({ farmData: { "templates.json": { list: [] } } });
  const c = w.farm.run("cleanTpl({ name: 'x' })");
  yes(c.can && c.can.style === "can", JSON.stringify(c.can));
});
t("ท่าตอนปลูก: ไม่ใช้ชุดเฉพาะพืชแล้ว · แบบฝนตัดท่าในชุดของบัวออก", () => {
  const w = world({});
  const r1 = w.farm.run("plantSetsOf({ plantSets: { anim: 'a:own', snd: 's:own' } }, { sets: { anim: 'a:can', snd: 's:can' } })");
  eq([r1.anim, r1.snd], ["a:can", "s:can"]);
  const r2 = w.farm.run("plantSetsOf({ plantSets: { anim: 'a:own' } }, { style: 'rain', sets: { anim: 'a:can', snd: 's:can' } })");
  eq([r2.anim, r2.snd], ["", "s:can"]);
});
t("ลองเอฟเฟกต์ปุ๋ย (แท็บปุ๋ย) = ใช้ฝนของแม่แบบกระถางที่ใกล้ที่สุด", () => {
  const h = herb();
  const w = world({ perms: (p) => p.id === 99, farmData: { "points.json": { list: [POINT] }, "templates.json": { list: [TPL("tp1", { style: "can", rain: { size: "Large_Plant", u: -40 } })] } }, farmCtx: { Herbology: h.Herbology } });
  const admin = w.mkP(99, "Admin", { x: 900, y: 0, z: 0 });
  const e = page(w).act(admin, "previewCan", { nearTpl: true, can: { style: "rain", rain: { size: "Small_Plant" } }, gfert: { on: true, id: "MooncalfDungFertilizer", sec: 5 }, fert: true });
  yes(!e || !e.error, JSON.stringify(e));
  w.runTimers(3000);
  const pl = h.log.find((x) => x[0] === "place");
  yes(pl, JSON.stringify(h.log)); eq([pl[1], pl[2], pl[4]], ["Large_Plant", 1000, -40]);
  yes(h.log.some((x) => x[0] === "fert" && x[2] === "MooncalfDungFertilizer"));
});
done();
