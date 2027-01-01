// เทสฟาร์มใช้ป้าย F ตัวกลางของ sixski-hud v3.19.0 (เซิร์ฟจำลอง): node Portkey_Farm/test/fprompt.test.js
const fs = require("fs"), os = require("os"), path = require("path");
const { world, runner, eq, yes } = require("./world.js");
const { createFPrompt } = require("../../sixski-hud/server/fprompt.js");
const { t, done } = runner();
function hudFp() {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pkfp-")), "fprompt.json");
  const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
  const writeJson = (f, v) => fs.writeFileSync(f, JSON.stringify(v));
  const admin = { can: () => true, registerPage: () => true, unregisterPage() {}, refreshPage() {} };
  return createFPrompt({ file, readJson, writeJson, res: "sixski-hud", version: "3.12.0", api: (r) => (r === "sixski-admin" ? admin : null), nameOf: (p) => p.nickname || "?" });
}
const SET = { keys: { plant: "e", harvest: "r" }, reachM: 3, prompt: { plantText: "ลงดิน", plantZ: 60, harvestZ: 70, scale: 1.2, harvestScale: 1.2 }, harvest: { style: "bar", hex: "#4ade80", ringSz: 1.4, ringW: 3, bg: "gold", text: "เก็บ" } };
t("ไม่มีตัวกลาง = ใช้ค่าในฟาร์มเหมือนเดิม", () => {
  const w = world({ farmData: { "settings.json": SET } });
  const s = w.farm.run("fpState()");
  eq(s.fpShared, false); eq([s.keys.plant, s.keys.harvest, s.plantText, s.plantZ, s.reachCm], ["e", "r", "ลงดิน", 60, 300]);
});
t("ลงทะเบียน 4 ระบบ · ครั้งแรกจำค่าเดิมของฟาร์ม (ในเกมไม่เปลี่ยน)", () => {
  const fp = hudFp();
  const w = world({ farmData: { "settings.json": SET }, fprompt: fp.api });
  const ids = fp.state().list.map((r) => r.id).sort();
  eq(ids, ["Portkey_Farm.bin", "Portkey_Farm.harvest", "Portkey_Farm.plant", "Portkey_Farm.water"]);
  const s = w.farm.run("fpState()");
  eq(s.fpShared, true);
  eq([s.keys.plant, s.keys.harvest, s.keys.water, s.keys.bin], ["e", "r", "e", "e"]);
  eq([s.plantText, s.plantZ, s.harvestZ, s.reachCm], ["ลงดิน", 60, 70, 300]);
  eq([s.hv.style, s.hv.hex, s.hv.bg, s.promptScale], ["bar", "#4ade80", "gold", 1.2]);
});
t("แอดมินแก้ในหน้า ป้าย F → ฟาร์มเปลี่ยนตามทันที (ปุ่ม ชื่อ ความสูง ระยะ หน้าตา)", () => {
  const fp = hudFp();
  const w = world({ farmData: { "settings.json": SET }, fprompt: fp.api });
  const A = { id: 1, nickname: "A" };
  fp.act(A, "saveSys", { id: "Portkey_Farm.water", v: { key: "g", text: "รดเลย", zCm: 20, rangeM: 6 } });
  fp.act(A, "saveDef", { look: { style: "ring", hex: "#ffffff", bg: "game", scale: 2 }, def: {} });
  w.runTimers(3000);
  const s = w.farm.run("fpState()");
  eq([s.keys.water, s.waterText, s.waterZ, s.reachBy.water], ["g", "รดเลย", 20, 600]);
  eq(s.keys.plant, "e", "ระบบอื่นไม่เปลี่ยน");
  eq([s.hv.style, s.hv.hex, s.promptScale], ["ring", "#ffffff", 2]);
  eq(w.farm.run("reachMaxCm()"), 600, "หาจุดใกล้สุดใช้ระยะที่ไกลสุด");
});
t("ระบบที่ลบค่าเอง (↺) ใช้ค่ากลาง · ปิด sixski-hud = กลับไปใช้ค่าฟาร์ม", () => {
  const fp = hudFp();
  const w = world({ farmData: { "settings.json": SET }, fprompt: fp.api });
  fp.act({ id: 1, nickname: "A" }, "resetSys", { id: "Portkey_Farm.plant" });
  eq(w.farm.run("fpState().keys.plant"), "f");
  eq(w.farm.run("fpState().plantText"), "", "ชื่อป้ายค่ากลางว่าง");
  w.farm.fire("resourceStop", "sixski-hud");
  eq(w.farm.run("fpState().fpShared"), false); eq(w.farm.run("fpState().keys.plant"), "e");
});
t("หน้าตั้งค่าฟาร์มบอกว่าย้ายไปหน้า ป้าย F แล้ว", () => {
  const w = world({ farmData: { "settings.json": SET }, fprompt: hudFp().api });
  const st = w.pages.find((x) => x.id === "farm").state(w.mkP(7, "Admin"));
  eq(st.ext.fpShared, true);
  const src = fs.readFileSync(path.join(__dirname, "..", "ui", "admin-ext.js"), "utf8");
  yes(/FP_NOTE/.test(src) && /ป้าย F/.test(src));
});
done();
