// เทส v2.23.0 ช่อกุหลาบ: ผูกกับไอเท็มเดิม · เกาะมือเป็นตัวในโลก · /rosecheck /roseundo: node Portkey_Bag/test/v2230.test.js
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info === undefined ? "" : JSON.stringify(info)); } };
const ROSE = "/Game/Portkey/RoseBouquet/SK_RoseBouquet.SK_RoseBouquet", OLD = "/Game/Gameplay/Nurturing/Herbology/Herbs/Meshes/SM_Roses_Stage4.SM_Roses_Stage4";
const item = (more) => ({ label: "ดอกกุหลาบ", desc: "สำหรับให้คนพิเศษ", icon: "🌹", image: "img/items/rose.png", weight: 1, maxStack: 10, category: "other", price: 50, ...more });
const cmd = (effects, more) => ({ id: "use", name: "ใช้", effects, consume: 1, cooldown: 0, closeBag: true, ...more });
const anim = (more) => ({ type: "anim", clips: ["/Game/A/Drink.Drink"], prop: OLD, seconds: 3, ...more });
/** dir = เปิดเซิร์ฟซ้ำบนข้อมูลเดิม */
function boot({ items = {}, library, dir, models = "1.0.7", perms = true, refuse = "" } = {}) {
  const tmp = dir || fs.mkdtempSync(path.join(os.tmpdir(), "bag2230-")), resDir = path.join(tmp, "resources", "Portkey_Bag"), data = path.join(tmp, "data", "Portkey_Bag");
  if (!dir) {
    fs.mkdirSync(path.join(resDir, "defaults"), { recursive: true }); fs.mkdirSync(data, { recursive: true });
    fs.writeFileSync(path.join(resDir, "package.json"), "{}");
    fs.writeFileSync(path.join(data, "items.json"), JSON.stringify(items));
    if (library) fs.writeFileSync(path.join(data, "library.json"), JSON.stringify(library));
  }
  const says = [], out = [], handlers = {}, ev = {}, ivs = [], world = new Map(), errs = [];
  const p = { id: 1, nickname: "P", accountId: "a1", area: "Overland", props: [],
    location() { return { x: 1, y: 2, z: 3, yaw: 0, areaId: this.area }; }, emit: (e, d) => out.push([e, JSON.parse(d)]),
    equipProp(m, o) { this.props = [[m, o]]; }, clearProp() { this.props = []; } };
  const host = { registerPage: () => true, can: () => perms, log() {}, notify: (_, t, good) => says.push([t, good]), sidOf: (x) => x.id, findPlayer: () => null, outranks: () => true, pageEvent() {}, release() {}, refreshPage() {}, registerPerms() {}, menuKey: () => "home" };
  const WorldObject = { create: (key, mesh, o) => {
    if (refuse === "create") throw new Error("no"); if (world.has(key)) throw new Error("dup");
    const w = { key, mesh, o, params: {}, setMaterialParam(s, n, v) { this.params[n] = v; return true; }, setVirtualWorld(_, a) { this.vw = a; }, attachTo(...a) { if (refuse === "attach") return false; this.to = a; return true; } }; world.set(key, w); return w;
  }, destroy: (k) => world.delete(k) };
  const ctx = { require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"), console: { log() {}, warn: (...a) => errs.push(a.join(" ")), error: (...a) => errs.push(a.join(" ")) },
    setInterval: (f) => { ivs.push(f); return ivs.length; }, clearInterval() {}, setTimeout: () => 0, clearTimeout() {}, Date, Math, JSON, WorldObject,
    Events: { on: (n, f) => { ev[n] = f; }, onClient: (n, f) => { handlers[n] = f; }, emit() {} },
    Exports: { get: (r) => { if (r === "sixski-admin") return host; if (r === "portkey_models" && models) return { version: models }; throw new Error("no"); }, register() {} },
    PlayerManager: { getAll: () => [p] }, Character: { create: () => ({}), destroy() {} } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8"), ctx);
  const R = (c) => vm.runInContext(c, ctx);
  R("startUp()");
  return { R, p, out, ev, world, says, errs, tmp, data, flush: () => R("flushAll()"), tick: () => R("rideFollow()"), c: (n, d) => handlers[n](p, d), say: (t) => { says.length = 0; ev.chatCommand(p, "", t); return says.map((x) => x[0]).join("\n"); },
    file: (n) => JSON.parse(fs.readFileSync(path.join(data, n), "utf8")), objs: () => [...world.values()], last: (n) => out.filter((x) => x[0] === n).pop(), have: (id) => { R("acct")(p).items = { [id]: 2 }; } };
}
{ // ไอเท็มเดิมมีคำสั่งถือดอกของเกม พร้อมองศาที่ปรับไว้
  const S = boot({ items: { r1: item({ cmds: [cmd([anim()]), cmd([{ type: "heal", amount: 5 }], { id: "h", name: "กิน" })] }) }, library: { anims: [], props: [{ id: "p1", name: "กุหลาบ", cat: "", path: OLD, hold: { hand: "l", rp: 90, oz: -10 } }] } });
  const it = S.R("catalog.r1"), c = it.cmds;
  ok("old hold command now holds the bouquet, kept, not consumed", c.length === 2 && c[0].name === "ถือ" && c[0].consume === 0 && c[0].effects[0].prop === ROSE && c[0].effects[0].keep === true && c[0].effects[0].clips[0].includes("Mallowsweet_Offer"), c);
  ok("the other command is untouched", c[1].name === "กิน" && c[1].effects[0].type === "heal" && c[1].consume === 1);
  ok("name, picture, price, description unchanged", it.label === "ดอกกุหลาบ" && it.image === "img/items/rose.png" && it.price === 50 && it.maxStack === 10 && it.desc === "สำหรับให้คนพิเศษ");
  ok("backup has the old commands", S.file("before-rose.json").cmds[0].effects[0].prop === OLD);
  const e = S.R("library.props").find((x) => x.path === ROSE);
  ok("library entry starts from the old hand + angle, no offset", e && e.name === "ช่อกุหลาบ" && e.hold.hand === "l" && e.hold.rp === 90 && e.hold.oz === 0, e);
  S.have("r1"); S.c("pkbag:use", { itemId: "r1", cmd: "i:use" });
  const [root, o] = S.objs();
  ok("two world objects: tiny physics root on the left hand + bouquet on it", S.objs().length === 2 && root.o.physics === true && root.o.scale === 0.01 && root.to[0] === S.p && root.to[1] === "SKT_LeftHandSocket" && o.mesh === ROSE && o.to[0] === root && o.to[2].pitch === 90, S.objs().map((x) => x.o));
  ok("bouquet shows our textures on the game's material, walk-through", o.o.material.includes("MI_SortingHat") && o.params["Diffuse Map"].includes("T_RoseBouquet_D") && o.params["Normal Map"].includes("T_RoseBouquet_N") && o.o.collision === false && root.o.collision === false);
  ok("no second bouquet as a prop · hold chip on · item kept", S.p.props.length === 0 && S.last("pkbag:hold")[1].on === true && S.R("acct")(S.p).items.r1 === 2);
  S.tick(); ok("same map: nothing rebuilt", S.objs()[0] === root);
  S.p.area = "Hogwarts"; S.tick();
  ok("another map: rebuilt there, old ones gone", S.objs().length === 2 && S.objs()[0] !== root && S.objs().every((x) => x.vw === "Hogwarts"));
  ok("/rosecheck: ok + 1 holding", /ถือ ได้แล้ว/.test(S.say("rosecheck")) && S.says.every((x) => x[1]) && /ตอนนี้ 1 คน/.test(S.says[2][0]), S.says);
  S.c("pkbag:holdStop", {}); ok("X: objects removed", S.objs().length === 0 && S.last("pkbag:hold")[1].on === false);
  for (let i = 0; i < 3; i++) S.c("pkbag:use", { itemId: "r1", cmd: "i:use" });
  ok("use again and again: still one bouquet", S.objs().length === 2);
  S.R("extActions").preview(S.p, { prop: OLD }); ok("admin preview of another prop replaces it", S.objs().length === 0 && S.p.props[0][0] === OLD);
  S.R("extActions").preview(S.p, { prop: ROSE }); ok("preview / 🎯 of the bouquet = real prop with its colour material", S.objs().length === 0 && S.p.props[0][0] === ROSE && S.p.props[0][1].materials[0].includes("MI_RoseBouquet"), S.p.props);
  S.R("extActions").preview(S.p, { prop: OLD }); ok("game props get no material", !S.p.props[0][1].materials);
  S.c("pkbag:use", { itemId: "r1", cmd: "i:use" }); S.ev.playerDisconnect(S.p); ok("disconnect: objects removed", S.objs().length === 0);
  S.c("pkbag:use", { itemId: "r1", cmd: "i:use" });
  ok("/roseundo: old commands back, held bouquet put away", /คืนคำสั่งเดิม/.test(S.say("roseundo")) && S.R("catalog.r1.cmds[0].effects[0].prop") === OLD && S.R("catalog.r1.cmds[0].consume") === 1 && S.objs().length === 0);
  ok("/roseundo twice: says nothing to undo", /ไม่มีอะไร/.test(S.say("roseundo")));
  S.flush(); const T = boot({ dir: S.tmp });
  ok("restart after undo: stays undone, library not doubled", T.R("catalog.r1.cmds[0].effects[0].prop") === OLD && T.R("library.props").filter((x) => x.path === ROSE).length === 1 && /คืนค่าเดิมแล้ว/.test(T.say("rosecheck")));
}
{ // เปิดซ้ำ: ไม่ทำซ้ำ ไม่ทับไฟล์สำรอง แม้ค่าตั้งยังไม่ทันบันทึก
  const S = boot({ items: { r1: item({ cmds: [cmd([])] }) } });
  ok("empty command becomes hold", S.R("catalog.r1.cmds").length === 1 && S.R("catalog.r1.cmds[0].effects[0].prop") === ROSE && S.R("catalog.r1.cmds[0].consume") === 0);
  S.R("delete settings.rose"); S.flush(); const T = boot({ dir: S.tmp });
  ok("restart: backup not overwritten", T.file("before-rose.json").cmds[0].effects.length === 0 && T.R("settings.rose.status") === "on" && T.R("catalog.r1.cmds").length === 1);
}
{
  const S = boot({ items: { r1: item({ cmds: [cmd([{ type: "heal", amount: 5 }])] }) } });
  ok("command with another effect kept, hold added first", S.R("catalog.r1.cmds").length === 2 && S.R("catalog.r1.cmds[0].effects[0].prop") === ROSE && S.R("catalog.r1.cmds[1].effects[0].type") === "heal");
  const T = boot({ items: { f: item({ desc: "จากฟาร์ม", cmds: [] }), r1: item({ cmds: [] }) } });
  ok("two roses: only the one for someone special", T.R("catalog.r1.cmds").length === 1 && T.R("catalog.f.cmds").length === 0);
  const U = boot({ items: { a: item({ cmds: [] }), b: item({ cmds: [] }) } });
  ok("two alike: nothing changed, /rosecheck says why", U.R("catalog.a.cmds").length + U.R("catalog.b.cmds").length === 0 && /หลายชิ้น/.test(U.say("rosecheck")) && !fs.existsSync(path.join(U.data, "before-rose.json")));
  const V = boot({ items: { w: item({ label: "น้ำ" }) }, models: "" });
  ok("no rose item + old models: /rosecheck says both", /ไม่พบไอเท็ม/.test(V.say("rosecheck")) && /restart portkey_models/.test(V.says[0][0]) && V.R("library.props").some((x) => x.path === ROSE));
  const W = boot({ items: { r1: item({ cmds: [] }) }, perms: false });
  ok("players without the permission get nothing", W.say("rosecheck") === "" && W.say("roseundo") === "" && W.R("catalog.r1.cmds").length === 1);
}
for (const refuse of ["create", "attach"]) {
  const S = boot({ items: { r1: item({ cmds: [] }) }, refuse }); S.have("r1");
  S.c("pkbag:use", { itemId: "r1", cmd: "i:rosehold" });
  ok(`${refuse} refused: falls back to a prop with colour, nothing left behind`, S.objs().length === 0 && S.p.props.length === 1 && S.p.props[0][1].materials[0].includes("MI_RoseBouquet"), S.p.props);
  S.c("pkbag:holdStop", {}); ok(`${refuse} refused: X clears the prop`, S.p.props.length === 0);
}
console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
