// เทส /herbprobe v3.12.0 (เซิร์ฟจำลอง): node Portkey_Farm/test/herbprobe.test.js
const { world, last, runner, eq, yes } = require("./world.js");
const { t, done } = runner();
function mocks() {
  const plots = new Map(), pots = new Map(), calls = [];
  const Herbology = {
    place(size, x, y, z, opt) { calls.push(["place", size, opt]); const uid = 1000 + plots.size; plots.set(uid, { uid, plotSize: size, plantId: "", fertilizerId: "", state: 0, progress: 0 }); return uid; },
    plant(uid, id, g) { const p = plots.get(uid); if (!p || p.state) return false; Object.assign(p, { plantId: id, state: 1, progress: 0, gardenerId: g }); return true; },
    setGrowth(uid, st, pr) { const p = plots.get(uid); if (!p) return false; Object.assign(p, { state: st, progress: pr }); return true; },
    fertilize(uid, id) { const p = plots.get(uid); if (!p || !p.plantId || p.fertilizerId) return false; p.fertilizerId = id; return true; },
    harvest(uid) { const p = plots.get(uid); if (!p || p.state !== 2) return false; Object.assign(p, { state: 0, plantId: "" }); return true; },
    clear(uid) { const p = plots.get(uid); if (!p) return false; Object.assign(p, { state: 0, plantId: "" }); return true; },
    get: (uid) => plots.get(uid) || null, list: () => [...plots.values()],
    remove: (uid) => plots.delete(uid),
  };
  const Brewing = {
    place(uid, reg, x, y, z, yaw) { if (reg === "bad") return false; pots.set(uid, { uid, registryId: reg, state: 0, potionId: "", yield: 0, remainingMs: 0 }); return true; },
    set(uid, patch) { const c = pots.get(uid); if (!c) return false; Object.assign(c, patch); return true; },
    get: (uid) => pots.get(uid) || null, list: () => [...pots.values()], remove: (uid) => pots.delete(uid),
  };
  return { plots, pots, calls, ctx: { Herbology, Brewing } };
}
function setup() {
  const m = mocks();
  const w = world({ perms: (p) => p.id === 99, farmCtx: m.ctx });
  const admin = w.mkP(99, "Admin");
  const cmd = (p, line) => { w.notes.length = 0; const a = line.split(/\s+/).slice(1); w.farm.fire("chatCommand", p, line, "herbprobe", a); return w.notes.filter((n) => n[0] === p || true).map((n) => n[1]).join(" | "); };
  return { w, m, admin, cmd };
}
t("คนทั่วไปใช้ไม่ได้ · ไม่ใส่อะไร = วิธีใช้", () => {
  const { w, admin, cmd, m } = setup();
  const p = w.mkP(1, "Harry");
  yes(/แอดมิน/.test(cmd(p, "/herbprobe plot")), "ห้ามคนทั่วไป"); eq(m.plots.size, 0);
  yes(/กระถาง:.*หม้อ:/.test(cmd(admin, "/herbprobe")));
});
t("กระถาง: วาง · ปลูก · ตั้งความโต · โตเต็ม · เก็บ · ซ่อนป้าย", () => {
  const { m, admin, cmd } = setup();
  yes(/ยังไม่มีกระถาง/.test(cmd(admin, "/herbprobe plant Mandrake")));
  yes(/วางกระถาง Large_Plant แล้ว/.test(cmd(admin, "/herbprobe plot large hide")));
  eq(m.calls[0][2].hideReadyIcon, true);
  yes(/ปลูก Mandrake แล้ว.*กำลังโต/.test(cmd(admin, "/herbprobe plant Mandrake")));
  yes(/ปลูก Mandrake ไม่ได้ \(เกมไม่รับ\)/.test(cmd(admin, "/herbprobe plant Mandrake")), "ปลูกซ้ำไม่ได้");
  yes(/เก็บไม่ได้/.test(cmd(admin, "/herbprobe harvest")));
  yes(/ความโต 50%/.test(cmd(admin, "/herbprobe grow 50")));
  yes(/50%/.test(cmd(admin, "/herbprobe state")));
  yes(/ใส่ปุ๋ย Fert1 แล้ว/.test(cmd(admin, "/herbprobe fert Fert1")));
  yes(/โตเต็มแล้ว/.test(cmd(admin, "/herbprobe ripe")));
  yes(/^.*เก็บแล้ว/.test(cmd(admin, "/herbprobe harvest")));
});
t("หม้อ: วาง + ตั้งของ/เวลา · เสร็จ · รหัสผิด · off เอาออกหมด", () => {
  const { m, admin, cmd } = setup();
  yes(/ต้องใส่รหัสหม้อ/.test(cmd(admin, "/herbprobe cauldron")));
  yes(/วางหม้อ bad ไม่ได้/.test(cmd(admin, "/herbprobe cauldron bad")));
  const r = cmd(admin, "/herbprobe cauldron PotionStation Fertilizer_Gold 2");
  yes(/วางหม้อ PotionStation แล้ว/.test(r) && /อีก 2 นาที/.test(r), r);
  const c = [...m.pots.values()][0];
  eq([c.state, c.potionId, c.remainingMs, c.yield], [1, "Fertilizer_Gold", 120000, 1]);
  yes(/เสร็จแล้ว/.test(cmd(admin, "/herbprobe cdone"))); eq(c.state, 2);
  yes(/เสร็จแล้ว/.test(cmd(admin, "/herbprobe cstate")));
  cmd(admin, "/herbprobe plot");
  yes(/เอาของทดลองออกแล้ว 2 ชิ้น/.test(cmd(admin, "/herbprobe off")));
  eq(m.plots.size + m.pots.size, 0);
});
t("list = ชื่อพืชจาก plants.json · ids = ถามเครื่องคนพิมพ์ แล้วผลขึ้นแชต", () => {
  const { w, admin, cmd } = setup();
  yes(/Asphodel/.test(cmd(admin, "/herbprobe list")));
  cmd(admin, "/herbprobe ids");
  yes(!!last(admin, "pkfarm:herbIds"));
  w.notes.length = 0;
  w.farm.client["pkfarm:herbIdsRes"](admin, JSON.stringify({ lines: ["รหัสของในห้อง 1 ชื่อ:", "PotionStation_01"] }));
  yes(w.notes.some((n) => /PotionStation_01/.test(n[1])));
});
t("เซิร์ฟไม่มีระบบนี้ = บอกตรงๆ ไม่พัง", () => {
  const w = world({ perms: (p) => p.id === 99 });
  const admin = w.mkP(99, "Admin"); w.notes.length = 0;
  w.farm.fire("chatCommand", admin, "/herbprobe plot", "herbprobe", ["plot"]);
  yes(w.notes.some((n) => /ไม่มีระบบ Herbology/.test(n[1])), JSON.stringify(w.notes));
});
done();
