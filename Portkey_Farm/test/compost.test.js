// เทสถังหมักปุ๋ย v3.8.0 (เซิร์ฟจำลอง): node Portkey_Farm/test/compost.test.js
const { world, last, runner, eq, yes } = require("./world.js");
const { t, done } = runner();
const call = (w, p, ev, d) => w.farm.client[ev](p, d);
const page = (w) => w.pages.find((x) => x.id === "farm");
const RECIPE = { id: "r_leaf", label: "ปุ๋ยใบไม้", ings: [{ itemId: "leaf", n: 3 }, { itemId: "dung", n: 1 }], min: 30, out: "fert_gold", n: 2 };
function setup(harvest = {}) {
  const w = world({ perms: (p) => p.id === 99 });   // แอดมิน = 99 · ผู้เล่นทั่วไปไม่มีสิทธิ์ลบต้น (ข้ามกติกาเก็บไม่ได้)
  const B = w.B();
  B.ensureItem("leaf", { label: "ใบไม้แห้ง" }); B.ensureItem("dung", { label: "มูลมังกร" }); B.ensureItem("fert_gold", { label: "ปุ๋ยทอง" });
  const admin = w.mkP(99, "Admin");
  page(w).act(admin, "settingsSave", { compost: { recipes: [RECIPE], perPlayer: 1 }, harvest: { mode: "tap", who: "all", ...harvest, steal: { on: true, offline: true, name: "show" } } });
  w.farm.run(`settings.harvest.mode = "tap"; settings.harvest.who = ${JSON.stringify(harvest.who || "all")}; settings.harvest.whoMin = ${Number(harvest.whoMin || 0)}`);
  const r = page(w).act(admin, "binPlace", {});
  yes(!(r && r.error), JSON.stringify(r));
  const bin = w.readData("compost.json").list[0];
  return { w, B, admin, bin };
}
const ready = (w) => w.farm.run("binData.list[0].job.readyAt = Date.now() - 1000");
const harvest = (w, p, id) => { call(w, p, "pkfarm:harvestBegin", { id }); call(w, p, "pkfarm:harvest", { id }); w.runTimers(2000); };   // v3.22.0 กดทีเดียว = ได้ของตอนจบท่า

t("แอดมินวางถัง: บันทึกไฟล์ + ส่งเป็นจุดกดในแมพ (ข้อความปุ่ม หมักปุ๋ย)", () => {
  const { w, bin } = setup();
  yes(/^bin_/.test(bin.id), bin.id);
  eq(bin.name, "ถังหมัก 1");
  const st = w.farm.run("clientState()");
  const pot = st.pots.find((x) => x.id === bin.id);
  eq(pot.state, "free"); eq(pot.text, "หมักปุ๋ย");
  yes(pot.z > bin.z, "ปุ่มอยู่เหนือฝาถัง");
});
t("กดที่ถัง: เปิดหน้าต่าง (สูตร · ของที่มี/ต้องใช้) · ของไม่พอ = เริ่มไม่ได้", () => {
  const { w, B, bin } = setup();
  const p = w.mkP(1, "Harry", { x: 100, y: 0, z: 0 });
  B.give(p, "leaf", 2);
  call(w, p, "pkfarm:open", { id: bin.id });
  const d = last(p, "pkfarm:compost");
  eq(d.mode, "compost"); eq(d.recipes.length, 1);
  eq(d.recipes[0].ok, false);
  eq(d.recipes[0].ings.map((g) => [g.itemId, g.count, g.need]), [["leaf", 2, 3], ["dung", 0, 1]]);
  call(w, p, "pkfarm:compostStart", { id: bin.id, recipe: "r_leaf" });
  yes(/ของไม่พอ/.test(last(p, "pkfarm:compostWarn").text), JSON.stringify(last(p, "pkfarm:compostWarn")));
  eq(B.count(p, "leaf"), 2, "ไม่หักของ");
});
t("เริ่มหมัก: หักของ · ถังไม่ว่าง · ป้ายเวลา · ยังไม่เสร็จเก็บไม่ได้ · เสร็จแล้วเก็บได้ปุ๋ย", () => {
  const { w, B, bin } = setup();
  const p = w.mkP(1, "Harry", { x: 100, y: 0, z: 0 });
  B.give(p, "leaf", 5); B.give(p, "dung", 1);
  call(w, p, "pkfarm:compostStart", { id: bin.id, recipe: "r_leaf" });
  eq(B.count(p, "leaf"), 2); eq(B.count(p, "dung"), 0);
  yes(last(p, "pkfarm:compostDone"), "ปิดหน้าต่าง");
  const job = w.readData("compost.json").list[0].job;
  eq(job.owner, "acc1|Harry"); eq(job.out, "fert_gold"); eq(job.readyAt - job.start, 30 * 60000);
  let st = w.farm.run("clientState()");
  eq(st.pots.find((x) => x.id === bin.id).state, "grow");
  const lab = st.plants.find((x) => x.pot === bin.id);
  yes(lab && lab.total === 30 * 60000 && !lab.ripe, JSON.stringify(lab));
  yes(st.styles[lab.type] && st.styles[lab.type].frame === "magic", "ป้ายแบบถังหมัก (v3.10.0)");
  harvest(w, p, bin.id);
  eq(B.count(p, "fert_gold"), 0, "ยังไม่เสร็จ");
  ready(w);
  st = w.farm.run("clientState()");
  eq(st.pots.find((x) => x.id === bin.id).state, "ripe");
  harvest(w, p, bin.id);
  eq(B.count(p, "fert_gold"), 2);
  eq(w.readData("compost.json").list[0].job, null, "ถังว่าง");
  eq(last(p, "pkfarm:got").items[0].qty, 2);
});
t("1 ถังทีละคน + 1 คนหมักได้ 1 ถัง (ตั้งได้)", () => {
  const { w, B, admin, bin } = setup();
  page(w).act(admin, "binPlace", {});
  const bin2 = w.readData("compost.json").list[1];
  const a = w.mkP(1, "Harry", { x: 100, y: 0, z: 0 }), b = w.mkP(2, "Ron", { x: 100, y: 0, z: 0 });
  for (const p of [a, b]) { B.give(p, "leaf", 9); B.give(p, "dung", 3); }
  call(w, a, "pkfarm:compostStart", { id: bin.id, recipe: "r_leaf" });
  call(w, b, "pkfarm:compostStart", { id: bin.id, recipe: "r_leaf" });
  yes(/ไม่ว่าง/.test(last(b, "pkfarm:compostWarn").text), "ถังมีคนใช้");
  call(w, a, "pkfarm:open", { id: bin2.id });
  yes(/สูงสุด 1 ถัง/.test(last(a, "pkfarm:compost").busy), JSON.stringify(last(a, "pkfarm:compost")));
  call(w, a, "pkfarm:compostStart", { id: bin2.id, recipe: "r_leaf" });
  yes(/สูงสุด 1 ถัง/.test(last(a, "pkfarm:compostWarn").text));
  eq(B.count(a, "leaf"), 6, "หักแค่รอบแรก");
});
t("ขโมยได้ (ทุกคนเก็บได้) + เจ้าของออฟไลน์ได้ข้อความตอนเข้าเกม", () => {
  const { w, B, bin } = setup();
  const own = w.mkP(1, "Harry", { x: 100, y: 0, z: 0 });
  B.give(own, "leaf", 3); B.give(own, "dung", 1);
  call(w, own, "pkfarm:compostStart", { id: bin.id, recipe: "r_leaf" });
  ready(w);
  const thief = w.mkP(2, "Draco", { x: 100, y: 0, z: 0 });
  w.farm.run('onlinePlayers = () => PlayerManager.getAll().filter((x) => x.id !== 1)');
  harvest(w, thief, bin.id);
  eq(B.count(thief, "fert_gold"), 2, "ขโมยได้");
  const s = w.readData("steal.json").byOwner["acc1|Harry"] || [];
  yes(s.length === 1 && /ถังหมัก 1/.test(s[0].msg) && /Draco/.test(s[0].msg) && /ปุ๋ยทอง 2 ถุง/.test(s[0].msg), JSON.stringify(s));
});
t("เจ้าของเท่านั้น (who=owner): คนอื่นเก็บไม่ได้", () => {
  const { w, B, bin } = setup({ who: "owner" });
  const own = w.mkP(1, "Harry", { x: 100, y: 0, z: 0 }), other = w.mkP(2, "Draco", { x: 100, y: 0, z: 0 });
  B.give(own, "leaf", 3); B.give(own, "dung", 1);
  call(w, own, "pkfarm:compostStart", { id: bin.id, recipe: "r_leaf" });
  ready(w);
  harvest(w, other, bin.id);
  eq(B.count(other, "fert_gold"), 0);
  harvest(w, own, bin.id);
  eq(B.count(own, "fert_gold"), 2);
});
t("อยู่ไกลเกิน = ใช้ถังไม่ได้", () => {
  const { w, B, bin } = setup();
  const p = w.mkP(1, "Harry", { x: 5000, y: 0, z: 0 });
  B.give(p, "leaf", 3); B.give(p, "dung", 1);
  call(w, p, "pkfarm:compostStart", { id: bin.id, recipe: "r_leaf" });
  yes(/ไกล/.test(last(p, "pkfarm:compostWarn").text));
  eq(B.count(p, "leaf"), 3);
});
t("ตั้งสูตร: ล้างค่าแปลก (ของเกิน 4 · เวลา · จำนวน)", () => {
  const w = world();
  page(w).act(w.mkP(99, "Admin"), "settingsSave", { compost: { text: "", perPlayer: 0, recipes: [{ label: "x", ings: [1, 2, 3, 4, 5].map((i) => ({ itemId: "i" + i, n: 500 })), min: -3, out: "bad id!", n: 0 }] } });
  const cp = w.farm.run("settings.compost");
  eq(cp.text, "หมักปุ๋ย"); eq(cp.perPlayer, 1);
  const r = cp.recipes[0];
  eq(r.ings.length, 4); eq(r.ings[0].n, 99); eq(r.min, 0.1); eq(r.out, ""); eq(r.n, 1);
});
t("แอดมิน: ย้าย · ตั้งชื่อ · ล้าง · ลบ + หน้าแอดมินเห็นสถานะถัง", () => {
  const { w, B, admin, bin } = setup();
  const p = w.mkP(1, "Harry", { x: 100, y: 0, z: 0 });
  B.give(p, "leaf", 3); B.give(p, "dung", 1);
  call(w, p, "pkfarm:compostStart", { id: bin.id, recipe: "r_leaf" });
  const st = page(w).state(admin).ext;
  eq(st.bins.length, 1); eq(st.bins[0].job.ownerName, "Harry"); eq(st.bins[0].ready, false);
  page(w).act(admin, "binSave", { id: bin.id, name: "ถังหน้าบ้าน", scale: 1.5 });
  eq(w.readData("compost.json").list[0].name, "ถังหน้าบ้าน");
  page(w).act(admin, "binClear", { id: bin.id });
  eq(w.readData("compost.json").list[0].job, null);
  page(w).act(admin, "binDelete", { id: bin.id });
  eq(w.readData("compost.json").list.length, 0);
});
t("ของในถังอยู่ต่อหลังรีสตาร์ท (อ่านจากไฟล์)", () => {
  const { w, B, bin } = setup();
  const p = w.mkP(1, "Harry", { x: 100, y: 0, z: 0 });
  B.give(p, "leaf", 3); B.give(p, "dung", 1);
  call(w, p, "pkfarm:compostStart", { id: bin.id, recipe: "r_leaf" });
  w.farm.run("flushAll()");
  const fs = require("fs"), path = require("path");
  const saved = JSON.parse(fs.readFileSync(path.join(w.dataDir("Portkey_Farm"), "compost.json"), "utf8"));
  eq(saved.list[0].job.owner, "acc1|Harry");
});
t("v3.10.0 ถังแบบเก่า (ถังไม้) ย้ายไปถังหมักของเกม + ตั้งโมเดลรายถัง + ป้ายถัง (ความสูง · ใกล้/ไกล · ระยะ)", () => {
  const { w, admin, bin } = setup();
  const OLD = w.farm.run("BIN_OLD"), NEW = w.farm.run("BIN_MODEL");
  yes(/BP_Sanc_DungComposter_01_Hbgst/.test(NEW), NEW);
  w.farm.run(`binData.list[0].model = ${JSON.stringify(OLD)}`);
  eq(w.farm.run("binModel(binData.list[0])"), NEW);
  page(w).act(admin, "binSave", { id: bin.id, model: "/Game/X/BP_Other.BP_Other_C" });
  eq(w.farm.run("binModel(binData.list[0])"), "/Game/X/BP_Other.BP_Other_C");
  page(w).act(admin, "settingsSave", { compost: { model: OLD, label: { zCm: 5000, promptZ: 80, near: 0.1, far: 2, rangeM: 99 } } });
  const cp = w.farm.run("settings.compost");
  eq(cp.model, NEW); eq(cp.label.zCm, 1000); eq(cp.label.promptZ, 80); eq(cp.label.near, 0.2); eq(cp.label.far, 2); eq(cp.label.rangeM, 50);
  const st = w.farm.run("clientState()");
  eq(st.binLabel.near, 0.2); eq(st.binLabel.far, 2); eq(st.binLabel.rangeCm, 5000);
  const pot = st.pots.find((x) => x.id === bin.id);
  eq(Math.round(pot.z - bin.z), 80);
});
t("v3.10.0 /binprobe: แอดมินเท่านั้น · ส่งคำสั่งไปเครื่องคนพิมพ์ · ผลขึ้นแชต", () => {
  const { w, admin } = setup();
  const p = w.mkP(1, "Harry");
  w.farm.fire("chatCommand", p, "/binprobe", "binprobe", []);
  yes(!last(p, "pkfarm:probe"), "คนทั่วไปใช้ไม่ได้");
  w.farm.fire("chatCommand", admin, "/binprobe", "binprobe", []);
  const d = last(admin, "pkfarm:probe");
  eq(d.op, "scan"); yes(/DungComposter/.test(d.path), d.path);
  w.farm.fire("chatCommand", admin, "/binprobe set bShowWidget false", "binprobe", ["set", "bShowWidget", "false"]);
  const s = last(admin, "pkfarm:probe"); eq(s.op, "set"); eq(s.name, "bShowWidget"); eq(s.value, "false");
  w.farm.fire("chatCommand", admin, "/binprobe /Game/A/BP_Pot.BP_Pot_C", "binprobe", ["/Game/A/BP_Pot.BP_Pot_C"]);
  eq(last(admin, "pkfarm:probe").path, "/Game/A/BP_Pot.BP_Pot_C");
  w.notes.length = 0;
  call(w, admin, "pkfarm:probeRes", JSON.stringify({ lines: ["เจอ 2 ชื่อ", "bShowWidget=true"], ok: true }));
  yes(w.notes.some((n) => /bShowWidget=true/.test(n[1])), JSON.stringify(w.notes));
});
done();
