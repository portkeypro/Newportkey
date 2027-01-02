// เทส v3.15.0 (เซิร์ฟจำลอง): ✍️ ลากเส้นรูนก่อนปลูก · 🐾 โนมมากินพืชกลางคืน · 💧 ใครรดน้ำได้ · node Portkey_Farm/test/night.test.js
const { world, last, runner, eq, yes } = require("./world.js");
const { t, done } = runner();
const TYPE = { id: "t1", name: "มัลโลว์", enabled: true, size: "m", seed: "seed_test", night: true, stages: [{ model: "", scale: 1, sec: 600 }, { model: "", scale: 1, sec: 0 }], yields: [{ itemId: "crop_test", min: 4, max: 4 }], seedReturnPct: 0 };
const POINT = { id: "pt1", name: "กระถางหลังปราสาท", propId: "", model: "", x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland", slots: { s: [], m: [{ r: -20, f: 0, u: 30 }, { r: 20, f: 0, u: 30 }], l: [] } };
const call = (w, p, ev, d) => w.farm.client[ev](p, d);
const page = (w) => w.pages.find((x) => x.id === "farm");
function mockGnome() {
  const g = { raids: [], ended: [], raid(o) { const r = { ...o, id: 900 + g.raids.length }; g.raids.push(r); return { id: r.id }; }, raidEnd(id) { g.ended.push(id); return true; } };
  return g;
}
function setup(o = {}) {
  const gnome = o.noGnome ? null : mockGnome();
  const w = world({ farmData: { "types.json": { list: [{ ...TYPE, ...(o.type || {}) }] }, "points.json": { list: [POINT] } }, rune: o.rune, gnome, perms: o.perms });
  const B = w.B(); B.ensureItem("seed_test", { label: "เมล็ด" }); B.ensureItem("crop_test", { label: "ผล" });
  page(w).act(w.mkP(99, "Admin"), "settingsSave", { ferts: [], ...(o.settings || {}) });
  w.farm.run("gameMinutes = () => 1200");   // กลางคืน
  const p = w.mkP(1, "Harry"); B.give(p, "seed_test", 5);
  return { w, B, p, gnome };
}
const plants = (w) => w.farm.run("plantsData.list");
const tick = (w) => w.farm.run("tick()");

// ---------------- ✍️ ลากเส้นรูน ----------------
t("v3.26.0 ค่าเริ่มต้น: มินิเกมเปิด · กดเริ่มปลูก = ขึ้นมินิเกม 3 รูปสุ่ม (จุด 3 จุดต่อรูป ห่างกันพอ) ยังไม่หักเมล็ด", () => {
  const { w, B, p } = setup({ rune: true });
  eq(w.farm.run("settings.rune.on"), true);
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" });
  const r = last(p, "pkfarm:rune");
  yes(r && r.tok && r.steps.length === 3, JSON.stringify(r));
  eq(r.steps.map((x) => x.name), ["ขุดดิน", "กลบดิน", "เรียกฝน"]);
  yes(r.steps.every((x) => ["zig", "wave", "spiral", "heart", "star", "eight", "tri"].includes(x.shape) && x.marks.length === 3 && x.marks[1] - x.marks[0] > 0.17 && x.marks[2] - x.marks[1] > 0.17 && x.sec >= 4 && x.sec <= 6), JSON.stringify(r.steps));
  yes(r.steps[0].shape !== r.steps[1].shape && r.steps[1].shape !== r.steps[2].shape, "รูปไม่ซ้ำติดกัน");
  eq(r.bonus, 5); eq(r.name, "มัลโลว์");
  yes(/^fw:\/\/resources\/Portkey_Effects\/ui\/sounds\/wand-perfect\.mp3$/.test(r.perf) && /wand-draw\.mp3$/.test(r.draw), r.perf);
  yes(/HoldWand_Cast/.test(r.clip), "ท่าโบกไม้");
  eq(plants(w).length, 0); eq(B.count(p, "seed_test"), 5);
});
const perfectPresses = (r) => r.steps.flatMap((x, i) => x.marks.map((m) => [i, m + 0.03]));
const growLeft = (w) => w.farm.run("(() => { const p = plantsData.list[0], t = typeById(p.type); let s = 0; for (let i = p.stage; i < growStages(t); i++) s += plantStageMs(p, t, i); return s - (Date.now() - p.stageAt); })()");
t("v3.26.0 กดตรงครบ 9 จุด (เวลาผ่านจริง) = โตเร็วขึ้น 5 นาที · ฝนของเกมตก · ผลส่งกลับ", () => {
  const { w, p } = setup({ rune: true });
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" });
  const r = last(p, "pkfarm:rune");
  w.farm.run(`runes.get(1).at -= 20000`);
  call(w, p, "pkfarm:runeOk", { tok: r.tok, presses: perfectPresses(r) });
  eq(plants(w).length, 2);
  const res = last(p, "pkfarm:runeRes"); eq(res.hits, 9); eq(res.perfect, true);
  const left = growLeft(w); yes(left > 0 && left <= 5 * 60000 + 2000, String(left));   // พืชในเทสโต 10 นาที · ลด 5 = ครึ่งหนึ่งพอดี
  yes(/โตเร็วขึ้น 5 นาที/.test(last(p, "pkfarm:toast").msg), last(p, "pkfarm:toast").msg);
});
t("v3.26.0 กดพลาด / กดรัว / จบเร็วเกินจริง = ปลูกได้แต่ไม่มีโบนัส", () => {
  const cases = [
    (r) => perfectPresses(r).slice(1),                                    // พลาด 1 จุด
    (r) => [...perfectPresses(r), ...Array.from({ length: 20 }, (_, i) => [0, i / 20])],   // กดรัว
  ];
  for (const mk of cases) {
    const { w, p } = setup({ rune: true });
    call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" });
    const r = last(p, "pkfarm:rune"); w.farm.run(`runes.get(1).at -= 20000`);
    call(w, p, "pkfarm:runeOk", { tok: r.tok, presses: mk(r) });
    eq(plants(w).length, 2); eq(last(p, "pkfarm:runeRes").perfect, false);
    yes(growLeft(w) > 9 * 60000, "ไม่ลดเวลา");
  }
  const { w, p } = setup({ rune: true });
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" });
  const r = last(p, "pkfarm:rune");
  call(w, p, "pkfarm:runeOk", { tok: r.tok, presses: perfectPresses(r) });   // ส่งทันที ไม่รอเวลาวาด
  eq(last(p, "pkfarm:runeRes").perfect, false); eq(last(p, "pkfarm:runeRes").hits, 9);
});
t("v3.26.0 โบนัสไม่เกินครึ่งหนึ่งของเวลาโต · ตั้งโบนัส 0 = ไม่ลด", () => {
  const { w, p } = setup({ rune: true });
  w.farm.run("settings.rune.bonus = 60");
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" });
  const r = last(p, "pkfarm:rune"); w.farm.run(`runes.get(1).at -= 20000`);
  call(w, p, "pkfarm:runeOk", { tok: r.tok, presses: perfectPresses(r) });
  const left = growLeft(w); yes(left >= 5 * 60000 - 2000, String(left));
  const b = setup({ rune: true });
  b.w.farm.run("settings.rune.bonus = 0");
  call(b.w, b.p, "pkfarm:plant", { id: "pt1", type: "t1" });
  const r2 = last(b.p, "pkfarm:rune"); b.w.farm.run(`runes.get(1).at -= 20000`);
  call(b.w, b.p, "pkfarm:runeOk", { tok: r2.tok, presses: perfectPresses(r2) });
  eq(last(b.p, "pkfarm:runeRes").perfect, false); yes(growLeft(b.w) > 9 * 60000, "ไม่ลด");
});
t("ลากผ่าน = ปลูกจริง (หักเมล็ด · บัว/ฝน/ท่า ตามเดิม) · ใช้ตั๋วซ้ำไม่ได้", () => {
  const { w, B, p } = setup({ rune: true });
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" });
  const tok = last(p, "pkfarm:rune").tok;
  call(w, p, "pkfarm:runeOk", { tok });
  eq(plants(w).length, 2); eq(B.count(p, "seed_test"), 3);
  yes(last(p, "pkfarm:pickDone"), "ปิดหน้าต่างปลูก");
  call(w, p, "pkfarm:runeOk", { tok });
  eq(B.count(p, "seed_test"), 3, "ตั๋วใช้ได้ครั้งเดียว");
});
t("ตั๋วผิด / ยกเลิก (Esc) = ไม่ปลูก เมล็ดไม่หาย", () => {
  const { w, B, p } = setup({ rune: true });
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" });
  call(w, p, "pkfarm:runeOk", { tok: "fake" });
  eq(plants(w).length, 0);
  call(w, p, "pkfarm:runeCancel", {});
  call(w, p, "pkfarm:runeOk", { tok: last(p, "pkfarm:rune").tok });
  eq(plants(w).length, 0); eq(B.count(p, "seed_test"), 5);
});
t("ระหว่างลากเส้นเอาเมล็ดออกจากกระเป๋า = ลากเสร็จก็ปลูกไม่ได้ (เช็กซ้ำ)", () => {
  const { w, B, p } = setup({ rune: true });
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" });
  B.take(p, "seed_test", 5);
  call(w, p, "pkfarm:runeOk", { tok: last(p, "pkfarm:rune").tok });
  eq(plants(w).length, 0);
});
t("พืชตั้ง 'ไม่ต้องลาก' หรือปิดในหน้าตั้งค่า = ปลูกทันที · ค่าตั้งเก็บถูก", () => {
  const a = setup({ rune: true, type: { noRune: true } });
  call(a.w, a.p, "pkfarm:plant", { id: "pt1", type: "t1" });
  eq(plants(a.w).length, 2); yes(!last(a.p, "pkfarm:rune"), "ไม่มีหน้าลากเส้น");
  const b = setup({ rune: true, settings: { rune: { on: false, tol: 999, pats: ["zig", "nope"], sec: 99, bonus: -3, perf: "../x.mp3", draw: "", clip: "bad" } } });
  eq(b.w.farm.run("settings.rune"), { on: false, pats: ["zig"], sec: 9, bonus: 0, clip: "", perf: "wand-perfect.mp3", draw: "", vol: 80 });
  call(b.w, b.p, "pkfarm:plant", { id: "pt1", type: "t1" });
  eq(plants(b.w).length, 2);
});
t("v3.28.0 เสียงมินิเกมเป็นเสียงของเกมได้ (wwise:ชื่อ) · ส่งชื่อไปให้หน้ามินิเกม ไม่ต่อที่อยู่ไฟล์", () => {
  const { w, p } = setup({ rune: true, settings: { rune: { perf: "wwise:diffindo_cast", draw: "wwise:bad name!" } } });
  eq(w.farm.run("settings.rune.perf"), "wwise:diffindo_cast"); eq(w.farm.run("settings.rune.draw"), "wand-draw.mp3");
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" });
  const r = last(p, "pkfarm:rune");
  eq(r.perf, "wwise:diffindo_cast"); yes(/Portkey_Effects\/ui\/sounds\/wand-draw\.mp3$/.test(r.draw), r.draw);
});
t("หน้าแอดมินบันทึก 'ไม่ต้องลาก' ของพืชได้", () => {
  const { w } = setup({ rune: true });
  page(w).act(w.mkP(99, "Admin"), "typeSave", { ...TYPE, noRune: true });
  eq(w.farm.run("typeById('t1').noRune"), true);
});

// ---------------- 💧 ใครรดน้ำได้ ----------------
t("ใครรดน้ำได้: ค่าเริ่มต้นเฉพาะคนปลูก · ตั้งทุกคน = คนอื่นรดแทนได้ (กด F และคาถา)", () => {
  const { w, p } = setup();
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" });
  eq(w.farm.run("settings.aqua.who"), "owner");
  w.farm.run("plantsData.list.forEach((x) => { x.wDue = Date.now() - 60000; })");
  const r = w.mkP(2, "Ron");
  call(w, r, "pkfarm:water", { id: "pt1" });
  yes(/เฉพาะคนที่ปลูก/.test(last(r, "pkfarm:toast").msg), last(r, "pkfarm:toast").msg);
  page(w).act(w.mkP(99, "Admin"), "settingsSave", { aqua: { who: "all" } });
  call(w, r, "pkfarm:water", { id: "pt1" });
  yes(/รดน้ำแล้ว 2 ต้น/.test(last(r, "pkfarm:toast").msg), last(r, "pkfarm:toast").msg);
  w.farm.run("plantsData.list.forEach((x) => { x.wDue = Date.now() - 60000; })");
  const n = r.out.length;
  w.farm.fire("playerSpellCast", r, "PortkeyAguamenti", { wand: { x: -300, y: 0, z: 0 }, target: { point: { x: -20, y: 0, z: 30 } } });
  yes(r.out.slice(n).some((e) => e[0] === "pkfarm:toast" && /รดน้ำแล้ว/.test(e[1].msg)), "คาถาของคนอื่นรดได้");
});

// ---------------- 🐾 โนม ----------------
t("ค่าเริ่มต้นโนม + ค่าผิดถูกตัด", () => {
  const { w } = setup({ settings: { gnome: { chance: 500, sec: 1, who: "x", safeM: 99, eatPct: -5 } } });
  eq(w.farm.run("settings.gnome"), { on: true, who: "owner", everyMin: 3, chance: 100, sec: 10, safeM: 30, eatPct: 0 });
});
t("กลางคืน + ลุ้นติด = โนมโผล่ข้างกระถาง · เจ้าของได้ข้อความเตือน · กระถางเดียวมีทีละตัว", () => {
  const { w, p, gnome } = setup({ settings: { gnome: { chance: 100, everyMin: 1 } } });
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" });
  tick(w); eq(gnome.raids.length, 0, "รอบแรกแค่ตั้งเวลา");
  w.farm.run("raidNext.set('pt1', Date.now() - 1)"); tick(w);
  eq(gnome.raids.length, 1);
  const r = gnome.raids[0];
  yes(Math.abs(Math.hypot(r.x, r.y) - 70) < 1, `${r.x},${r.y}`); eq(r.sec, 60); eq(r.safeCm, 400); eq(r.face, { x: 0, y: 0 });
  yes(/มีโนมมากินมัลโลว์ที่ กระถางหลังปราสาท/.test((last(p, "pkfarm:steal") || {}).msg || ""), JSON.stringify(last(p, "pkfarm:steal")));
  w.farm.run("raidNext.set('pt1', Date.now() - 1)"); tick(w);
  eq(gnome.raids.length, 1, "ยังมีตัวเดิมอยู่");
});
t("กลางวัน / ปิดระบบ / พืชกลางวัน / ไม่มี Portkey_Gnome = ไม่มีโนม", () => {
  const day = setup({ settings: { gnome: { chance: 100 } } });
  call(day.w, day.p, "pkfarm:plant", { id: "pt1", type: "t1" });
  day.w.farm.run("gameMinutes = () => 720; raidNext.set('pt1', Date.now() - 1)"); tick(day.w); eq(day.gnome.raids.length, 0);
  const off = setup({ settings: { gnome: { chance: 100, on: false } } });
  call(off.w, off.p, "pkfarm:plant", { id: "pt1", type: "t1" });
  off.w.farm.run("raidNext.set('pt1', Date.now() - 1)"); tick(off.w); eq(off.gnome.raids.length, 0);
  const dayPlant = setup({ type: { night: false }, settings: { gnome: { chance: 100 } } });
  call(dayPlant.w, dayPlant.p, "pkfarm:plant", { id: "pt1", type: "t1" });
  dayPlant.w.farm.run("raidNext.set('pt1', Date.now() - 1)"); tick(dayPlant.w); eq(dayPlant.gnome.raids.length, 0);
  const none = setup({ noGnome: true, settings: { gnome: { chance: 100 } } });
  call(none.w, none.p, "pkfarm:plant", { id: "pt1", type: "t1" });
  none.w.farm.run("raidNext.set('pt1', Date.now() - 1)"); tick(none.w);
  yes(!none.w.logs.some((l) => /^E \[Portkey_Farm\]/.test(l) && !/economy\.js/.test(l)), none.w.logs.join("\n"));
});
t("ใครไล่ได้: ค่าเริ่มต้นเฉพาะเจ้าของ (แอดมินฟาร์มก็ได้) · ตั้งทุกคน = ใครก็ได้", () => {
  const { w, p, gnome } = setup({ settings: { gnome: { chance: 100 } }, perms: (pl) => pl.id === 99 });
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" });
  w.farm.run("raidStart(pointById('pt1'))");
  const who = gnome.raids[0].who, r = w.mkP(2, "Ron");
  eq(who(p), true); eq(who(w.mkP(99, "Admin")), true, "แอดมินฟาร์มไล่ได้");
  eq(who(r), false); eq(gnome.raids[0].deny, "ไล่โนมได้เฉพาะเจ้าของต้น");
  page(w).act(w.mkP(99, "Admin"), "settingsSave", { gnome: { who: "all" } });
  eq(who(r), true);
});
t("ไล่ทัน = ผลผลิตครบ · คนอื่นช่วยไล่ เจ้าของได้ข้อความ", () => {
  const { w, B, p, gnome } = setup({ settings: { gnome: { who: "all" } } });
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" });
  w.farm.run("raidStart(pointById('pt1'))");
  const r = w.mkP(2, "Ron");
  gnome.raids[0].onChase(r);
  yes(/ไล่โนมไปแล้ว/.test(last(r, "pkfarm:toast").msg), last(r, "pkfarm:toast").msg);
  yes(/Ron ช่วยไล่โนม/.test(last(p, "pkfarm:steal").msg), last(p, "pkfarm:steal").msg);
  eq(w.farm.run("raidsByPot.size"), 0);
  w.farm.run("plantsData.list.forEach((x) => { x.ripe = true; x.ripeAt = Date.now(); x.wDue = Date.now() + 600000; })");
  w.farm.run("settings.harvest.mode = 'tap'");
  call(w, p, "pkfarm:harvestBegin", { id: "pt1" }); call(w, p, "pkfarm:harvest", { id: "pt1" }); w.runTimers(2000);   // v3.22.0 กดทีเดียว = ได้ของตอนจบท่า
  eq(B.count(p, "crop_test"), 8);
});
t("ไล่ไม่ทัน = ผลผลิตหาย 50% (ต้นละครั้ง ไม่มาซ้ำ) · เจ้าของได้ข้อความ", () => {
  const { w, B, p, gnome } = setup({ settings: { gnome: { chance: 100 } } });
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" });
  w.farm.run("raidStart(pointById('pt1'))");
  gnome.raids[0].onEat();
  yes(/โนมกินมัลโลว์ที่ กระถางหลังปราสาท ไป 50%/.test(last(p, "pkfarm:steal").msg), last(p, "pkfarm:steal").msg);
  yes(plants(w).every((x) => x.gnomeAte && x.gnomeMul === 0.5), JSON.stringify(plants(w)));
  eq(w.readData("plants.json").list.filter((x) => x.gnomeAte).length, 2, "บันทึกลงไฟล์");
  eq(w.farm.run("raidStart(pointById('pt1'))"), "กระถางนี้ไม่มีพืชกลางคืนให้โนมกิน");
  w.farm.run("plantsData.list.forEach((x) => { x.ripe = true; x.ripeAt = Date.now(); x.wDue = Date.now() + 600000; })");
  w.farm.run("settings.harvest.mode = 'tap'");
  call(w, p, "pkfarm:harvestBegin", { id: "pt1" }); call(w, p, "pkfarm:harvest", { id: "pt1" }); w.runTimers(2000);   // v3.22.0 กดทีเดียว = ได้ของตอนจบท่า
  eq(B.count(p, "crop_test"), 4);
});
t("เก็บต้นไปก่อนโนมกิน = เอาโนมออก", () => {
  const { w, gnome, p } = setup({ settings: { gnome: { chance: 100 } } });
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" });
  w.farm.run("raidStart(pointById('pt1'))");
  w.farm.run("plantsData.list.slice().forEach((x) => removePlant(x, null))");
  tick(w);
  eq(gnome.ended, [900]); eq(w.farm.run("raidsByPot.size"), 0);
});
t("/gnomeraid: แอดมินเรียกโนมที่กระถางใกล้ตัวทันที · ไม่มีสิทธิ์ = ไม่ได้", () => {
  const { w, p, gnome } = setup({ perms: (pl) => pl.id === 99 });
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" });
  w.farm.run("gameMinutes = () => 720");   // กลางวันก็เรียกได้
  const a = w.mkP(99, "Admin");
  w.farm.fire("chatCommand", a, "/gnomeraid", "gnomeraid");
  eq(gnome.raids.length, 1);
  yes(w.notes.some((n) => /โนมโผล่ที่ กระถางหลังปราสาท/.test(n[1])), JSON.stringify(w.notes.slice(-2)));
  w.farm.fire("chatCommand", p, "/gnomeraid", "gnomeraid");
  eq(gnome.raids.length, 1);
});
t("/farmcheck บอกสถานะโนม ลากเส้น ใครรดน้ำ", () => {
  const { w, p } = setup({ rune: true });
  w.farm.fire("chatCommand", p, "/farmcheck", "farmcheck");
  const txt = w.notes.map((x) => x[1]).join("\n");
  yes(/🐾 โนมกินพืชกลางคืน: เปิด · Portkey_Gnome พร้อม/.test(txt) && /🪄 ร่ายมนต์ก่อนปลูก: เปิด \(รูปละ 5 วิ · เพอร์เฟกต์ลด 5 นาที\)/.test(txt) && /✂️ เก็บแบบ Diffindo: เปิด/.test(txt) && /ใครรดน้ำได้: คนปลูก/.test(txt), txt);
});
t("ใบเหี่ยว: ฟาร์มสร้างไอเท็มพร้อมรูปจากกระเป๋า", () => {
  const { w, B } = setup();
  w.farm.run("ecoApply()");
  eq(B.item("herb_withered_leaf").image, "shipped/withered_leaf_01.webp");
});
t("กระเป๋า 2.30.0: ใบเหี่ยวเดิมที่ไม่มีรูป ได้รูปแบบที่ 1 ครั้งเดียว · ตั้งรูปเองไว้ = ไม่แตะ · รูป 12 แบบอยู่ในคลัง", () => {
  const { w, B } = setup();
  B.ensureItem("herb_withered_leaf", { label: "ใบเหี่ยว", icon: "🍂" });
  w.bag.run("settings.leafImg = false; leafImageSetup()");
  eq(B.item("herb_withered_leaf").image, "shipped/withered_leaf_01.webp");
  w.bag.run("catalog.herb_withered_leaf.image = ''; leafImageSetup()");
  eq(B.item("herb_withered_leaf").image, "", "ทำครั้งเดียว");
  const lib = w.bag.run("IMG_NAMES");
  eq(Object.keys(lib).filter((k) => /withered_leaf_\d\d\.webp$/.test(k)).length, 12);
  eq(lib["shipped/withered_leaf_12.webp"], "ใบเหี่ยว 12");
});
done();
