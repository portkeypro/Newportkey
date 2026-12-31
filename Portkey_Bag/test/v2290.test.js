// เทส v2.29.0 กระเป๋าสะพายข้าง 2 ชิ้น (สาย + ตัวกระเป๋า) · กระเป๋าถือห้อยตรงใต้มือ: node Portkey_Bag/test/v2290.test.js
const vm = require("vm"), fs = require("fs"), path = require("path");
const { boot, axes, add, near } = require("./pack-world.js");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info === undefined ? "" : JSON.stringify(info)); } };
const neg = (v) => v.map((x) => -x), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
/** จุดบนโมเดลอยู่ตรงไหนในโลก */
const at = (S, n, v) => { const o = S.find(n), w = S.pose(o), z = o.o.scale; return add(w.at, [0, 1, 2].map((i) => (w.m[0][i] * v[0] + w.m[1][i] * v[1] + w.m[2][i] * v[2]) * z)); };
/** ปลายสาย 2 ข้างต้องชนห่วงกระเป๋า 2 ข้าง (แกน Y ของไฟล์เกมกลับด้านกับไฟล์ปั้น) */
const joined = (S) => { const ends = [[-21.4, -15, -28.6], [-21.4, 15, -28.6]].map((v) => at(S, "SatchelStrap", v)), rings = [[15, 4.6, 13.8], [-15, 4.6, 13.8]].map((v) => at(S, "BookSatchel", v)); return ends.every((e) => rings.some((r) => near(e, r, 1.2))) && !near(ends[0], ends[1], 5); };
{ // ---- สะพายข้าง ----
  const S = boot(); S.give({ travel_pack: 1, book_satchel: 1 });
  ok("item with its picture", fs.existsSync(path.join(ROOT, "ui", S.R("catalog.book_satchel.image"))) && S.R("catalog.book_satchel.maxStack") === 1);
  S.use("travel_pack", "x:pack:wear"); S.run(); ok("backpack on first", !!S.item());
  S.use("book_satchel", "x:pack:wear"); S.run(); const g = S.find("BookSatchel"), st = S.find("SatchelStrap");
  ok("satchel replaces the backpack, helpers cleaned up", g && st && !S.item() && S.world.size === 3 && S.acct().pack === "book_satchel" && S.acct().items.travel_pack === 1 && !S.busy(), [S.world.size, S.errs]);
  ok("coloured, flat shading map", [g, st].every((o) => o.params["MROA Map"].includes("T_Flat_MROA")) && g.params["Diffuse Map"].includes("T_BookSatchel_D") && st.params["Diffuse Map"].includes("T_SatchelStrap_D"));
  ok("bag and strap ride the same waist bone", g.to[0] === st.to[0] && g.to[0].to[1] === "Spine");
  const b = S.pose(g), hip = add(b.at, neg(S.bonePos.Hips));
  ok("bag hangs at the left hip, upright, front faces away from the leg", dot(hip, S.right) < -14 && Math.abs(dot(hip, S.fwd)) < 4 && hip[2] < 0 && hip[2] > -25 && near(b.m[2], [0, 0, 1], 0.01) && near(b.m[1], neg(S.right), 0.01), hip);
  ok("strap crosses to the right shoulder", (() => { const v = add(at(S, "SatchelStrap", [9, 0, 25.8]), neg(S.bonePos.Neck)); return dot(v, S.right) > 5 && Math.abs(v[2]) < 6; })());
  ok("strap ends meet the bag rings", joined(S));
  S.say("pack", "size", "90"); S.say("pack", "tilt", "8"); S.say("pack", "up", "3"); ok("/pack: still joined after size, tilt and up", joined(S) && S.find("BookSatchel").o.scale === 0.9 && S.world.size === 3);
  const y0 = dot(S.pose(S.find("BookSatchel")).at, S.fwd), s0 = S.pose(S.find("SatchelStrap")).at; S.say("pack", "bag", "back", "4");
  ok("/pack bag moves only the bag", Math.abs(y0 - dot(S.pose(S.find("BookSatchel")).at, S.fwd) - 4) < 0.1 && near(S.pose(S.find("SatchelStrap")).at, s0, 0.01));
  ok("/pack bag refuses nonsense", /เลื่อนเฉพาะ/.test(S.say("pack", "bag", "size", "50")) && /เลื่อนเฉพาะ/.test(S.say("pack", "bag", "constructor", "5")) && /เลื่อนเฉพาะ/.test(S.say("pack", "bag", "reset")) && S.R("settings.packAdjust")["book_satchel:female"].bback === 4);
  // ---- เดิน: เอว หลัง สะโพก บิดคนละทาง ----
  S.say("pack", "bag", "back", "-4"); ok("bag offset undone: joined again", joined(S));
  const before = S.pose(S.find("BookSatchel")).at, keep = { ...S.T }; const walk = () => { S.T.bone = axes(60, 60, -5); S.T.hip = axes(-50, 100, 30); S.T.waist = axes(45, -20, 40); S.bonePos.Spine2 = add(S.bonePos.Spine2, [4, 3, -2]); }, still = () => { S.T.bone = keep.bone; S.T.hip = keep.hip; S.T.waist = keep.waist; S.bonePos.Spine2 = add(S.bonePos.Spine2, [-4, -3, 2]); };
  walk(); ok("walking: strap never leaves the bag", joined(S) && !near(S.pose(S.find("BookSatchel")).at, before, 1)); still();
  for (const [to, bn, th] of [["hip", "Hips", "สะโพก"], ["back", "Spine2", "หลัง"], ["waist", "Spine", "เอว"]]) {
    S.say("pack", "on", to); S.run(); const g2 = S.find("BookSatchel"), same = near(S.pose(g2).at, before, 1); walk();
    ok(`/pack on ${to}: moved there, same place standing, joined while walking, /packcheck says so`, g2.to[0].to[1] === bn && S.find("SatchelStrap").to[0] === g2.to[0] && same && joined(S) && S.world.size === 3 && S.say("packcheck").includes(`เกาะ${th} (${bn})`), [g2.to[0].to[1], same, S.world.size, S.says]); still();
  }
  ok("/pack on nonsense changes nothing", /เกาะเอวอยู่/.test(S.say("pack", "on", "constructor")) && /เกาะเอวอยู่/.test(S.say("pack", "on")) && S.R("settings.packOn").book_satchel === "waist");
  S.say("pack", "on", "hip"); S.run();
  ok("backpack keeps its own values", !S.R("settings.packAdjust.female"));
  ok("/packcheck names the bag and the hip", /กระเป๋าตำราเวทอยู่.*เกาะสะโพก \(Hips\)/.test(S.say("packcheck")) && S.says.every((x) => x[1]), S.says);
  ok("menu: take off", S.R("bagView")(S.p).items.find((x) => x.id === "book_satchel").cmds.some((c) => c.name === "ถอดกระเป๋า"));
  S.p.area = "Hogwarts"; S.R("pack.follow()"); ok("another area: both pieces follow", S.find("BookSatchel").vw === "Hogwarts" && S.find("SatchelStrap").vw === "Hogwarts" && S.world.size === 3);
  S.p.area = "Overland"; S.flush(); const B = boot({ dir: S.tmp }); B.fire("loadingFinished", B.p); B.run(); ok("rejoin: back by itself with saved values", B.world.size === 3 && B.find("BookSatchel").o.scale === 0.9 && B.find("BookSatchel").to[0].to[1] === "Hips", B.world.size);
  B.use("book_satchel", "x:pack:wear"); ok("take off leaves nothing", B.world.size === 0 && !B.acct().pack);
  B.use("book_satchel", ""); B.run(); B.handlers["pkbag:drop"](B.p, { itemId: "book_satchel", qty: 1 }); ok("throwing it away takes it off", B.world.size === 0);
}
for (const [name, o] of [["no waist bone", { noWaist: true }], ["waist attach refused", { refuse: "Spine" }]]) {
  const S = boot(o); S.give({ book_satchel: 1 }); S.use("book_satchel", ""); S.run(100);
  ok(`${name}: both pieces on the back bone, still joined, /packcheck says so`, S.find("BookSatchel") && S.world.size === 3 && S.find("BookSatchel").to[0].to[1] === "Spine2" && joined(S) && /เกาะหลัง \(Spine2\) แทน/.test(S.say("packcheck")), [S.world.size, S.errs]);
}
{
  const T = boot(); T.give({ travel_pack: 1 }); T.use("travel_pack", "x:pack:wear"); T.run(); ok("backpack: always the back, /pack on is not for it", T.item().to[0].to[1] === "Spine2" && !/บันทึก/.test(T.say("pack", "on", "hip")) && !T.R("settings.packOn"));
  const F = boot({ stuck: "origin" }); F.give({ book_satchel: 1 }); F.use("book_satchel", ""); F.run(80); ok("cannot measure: two props", !!F.p.props.pkbag_pack && !!F.p.props.pkbag_pack2 && F.world.size === 0); F.use("book_satchel", ""); ok("both props come off", !F.p.props.pkbag_pack && !F.p.props.pkbag_pack2);
  const S = boot(); S.give({ book_satchel: 1 }); S.use("book_satchel", ""); S.run(1); S.handlers["pkbag:packFrame"](S.p, { k: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], k2: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], lowAt: [1e9, 0, 0] }); ok("faked waist distance is not used", S.find("BookSatchel").to[0].to[1] === "Spine2");
}
{ // ---- กระเป๋าถือ ----
  const P = "/Game/Portkey/DoctorBag/SK_DoctorBag.SK_DoctorBag", S = boot(); S.give({ doctor_bag: 1, velvet_bag: 1, lace_fan: 1 });
  ok("bare-hand pose from the start", S.R("catalog.doctor_bag.cmds")[0].effects[0].clips.length === 0 && S.R("poseOf")(P) === "none");
  ok("/fashioncheck asks for the angle", /ทรงหมอ: ยังไม่ได้ตั้งมุม/.test(S.say("fashioncheck")));
  S.use("doctor_bag", "i:hold"); ok("held at once", !!S.find("DoctorBag")); S.run(30);
  const hangs = (n) => { const w = S.pose(S.find(n)); return near(w.m[2], [0, 0, 1], 0.01) && near(w.m[1], S.right, 0.01) && near(w.m[0], S.fwd, 0.01); };
  ok("admin stands still: hangs straight under the hand, front outwards", hangs("DoctorBag") && S.world.size === 2, S.pose(S.find("DoctorBag")).m);
  ok("saved for everyone, told so", S.R("settings.hang")[P] === 1 && /ห้อยตรง/.test(S.says.map((x) => x[0]).join()) && /ทรงหมอ: ตั้งมุมห้อยใต้มือแล้ว/.test(S.say("fashioncheck")));
  S.handlers["pkbag:holdStop"](S.p, {}); ok("X puts it away", S.world.size === 0); S.use("doctor_bag", "i:hold"); ok("next time straight at once, not measured again", hangs("DoctorBag") && S.world.size === 2);
  const lib = S.R("library.props").find((x) => x.path === "/Game/Portkey/VelvetBag/SK_VelvetBag.SK_VelvetBag"); S.R("extActions").libSave(S.p, { kind: "props", id: lib.id, hold: { hand: "r", rp: 12 } }); S.use("velvet_bag", "i:hold"); S.run(30); ok("admin's own angle is never overwritten", S.R("holdOf")(lib.path).rp === 12 && S.world.size === 2);
  S.flush(); const T = boot({ dir: S.tmp }); T.give({ doctor_bag: 1 }); T.use("doctor_bag", "i:hold"); ok("remembered after a restart", near(T.pose(T.find("DoctorBag")).m[2], [0, 0, 1], 0.01) && T.world.size === 2);
}
{
  const S = boot({ perms: false }), P = "/Game/Portkey/DoctorBag/SK_DoctorBag.SK_DoctorBag"; S.give({ doctor_bag: 1, lace_fan: 1 }); S.use("doctor_bag", "i:hold"); S.run(30);
  ok("player before the admin: straight for them, nothing saved", near(S.pose(S.find("DoctorBag")).m[2], [0, 0, 1], 0.01) && !S.R("settings.hang") && S.world.size === 2);
  S.p.area = "Hogwarts"; S.R("rideFollow()"); ok("another area: still straight, no second measuring", near(S.pose(S.find("DoctorBag")).m[2], [0, 0, 1], 0.01) && S.world.size === 2);
  S.handlers["pkbag:hangFrame"](S.p, { n: 1, k: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] }); ok("unasked answer ignored", near(S.pose(S.find("DoctorBag")).m[2], [0, 0, 1], 0.01));
  S.use("lace_fan", "i:hold"); ok("other items are not measured", S.world.size === 2);
  const M = boot({ stuck: "missing" }); M.give({ doctor_bag: 1 }); M.use("doctor_bag", "i:hold"); M.run(80); ok("cannot measure: still held, helpers gone, /fashioncheck says why", !!M.find("DoctorBag") && M.world.size === 2 && /วัดไม่ได้/.test(M.say("fashioncheck")), [M.world.size, M.says]);
  const Q = boot(); Q.give({ doctor_bag: 1 }); Q.use("doctor_bag", "i:hold"); Q.run(2); Q.handlers["pkbag:holdStop"](Q.p, {}); Q.run(80); ok("put away while measuring: nothing left", Q.world.size === 0 && !Q.R("settings.hang") && !Q.busy());
}
{ // ---- เครื่องผู้เล่น: จากท่าถือแก้วมาเป็นมือเปล่า ----
  const h = {}, timers = []; let posing = null;
  const ctx = { console: { log() {}, warn() {}, error() {} }, setTimeout: (f) => timers.push(f), clearTimeout() {}, setInterval: () => 7, clearInterval() {}, JSON, Math, Number, Date, Object, String, Array,
    Events: { on: (e, f) => { h[e] = f; }, emit() {}, emitServer() {} }, Key: { bind() {}, unbind() {}, isDown: () => false }, Game: { notify() {} }, Web: { createView: () => 1, destroyView() {}, emit() {}, on() {} },
    LocalPlayer: { stopPlayerInput() {}, restorePlayerInput() {}, playClip: (c) => { posing = c; return true; }, stopEmote: () => { posing = null; } } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "client", "main.js"), "utf8"), ctx); const go = () => { for (const f of timers.splice(0)) f(); };
  h["pkbag:hold"](JSON.stringify({ on: true, label: "พัด", clips: ["/Game/A.A"] })); go(); ok("fan: posed", posing === "/Game/A.A");
  h["pkbag:hold"](JSON.stringify({ on: true, label: "กระเป๋า", clips: [] })); ok("hand bag: old pose is let go", posing === null); go(); ok("and stays free", posing === null);
}
console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
