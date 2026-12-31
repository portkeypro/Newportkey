// เทส v2.27.0 รูปเงาเรียบ · แสงโคมและ /lamp · 🎯 ใช้ท่าของไอเท็ม บันทึกแล้วขยับทันที · เลิกใช้นาฬิกาพก: node Portkey_Bag/test/v2270.test.js
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info === undefined ? "" : JSON.stringify(info)); } };
const M = (n) => `/Game/Portkey/${n}/SK_${n}.SK_${n}`, ROSE = M("RoseBouquet"), CUP = "/Game/Animation/Human/Cup.Cup", FAN = "/Game/Animation/Human/Fan.Fan", OFFER = "/Game/Animation/Human/Hu_BM_Inv_Mallowsweet_Offer_anm.Hu_BM_Inv_Mallowsweet_Offer_anm";
const rose = (clips) => ({ herb_roses: { label: "ดอกกุหลาบ", cmds: [{ id: "a", name: "ถือ", consume: 0, effects: [{ type: "anim", clips, prop: "/Game/Old.Old", seconds: 10, keep: true }] }] } });
function boot({ dir, items = {}, players, settings, refuse, anims = [{ id: "c", name: "ยืนถือแก้วมือเดียว", cat: "", path: CUP }] } = {}) {
  const tmp = dir || fs.mkdtempSync(path.join(os.tmpdir(), "bag2270-")), res = path.join(tmp, "resources", "Portkey_Bag"), data = path.join(tmp, "data", "Portkey_Bag");
  if (!dir) {
    fs.mkdirSync(path.join(res, "defaults"), { recursive: true }); fs.mkdirSync(data, { recursive: true }); fs.writeFileSync(path.join(res, "package.json"), "{}");
    fs.cpSync(path.join(ROOT, "server"), path.join(res, "server"), { recursive: true }); fs.cpSync(path.join(ROOT, "ui", "shipped"), path.join(res, "ui", "shipped"), { recursive: true });
    fs.writeFileSync(path.join(data, "items.json"), JSON.stringify(items)); if (players) fs.writeFileSync(path.join(data, "players.json"), JSON.stringify(players)); if (settings) fs.writeFileSync(path.join(data, "settings.json"), JSON.stringify(settings));
    fs.writeFileSync(path.join(data, "library.json"), JSON.stringify({ anims, props: [] }));
  }
  const timers = [], says = [], out = [], h = {}, ev = {}, world = new Map(), lights = new Map();
  const p = { id: 1, nickname: "P", accountId: "a1", area: "O", location: () => ({ x: 1, y: 2, z: 3, yaw: 0, areaId: "O" }), emit: (e, d) => out.push([e, JSON.parse(d)]), equipProp() {}, clearProp() {} };
  const host = { registerPage: () => true, can: () => host.yes, log() {}, notify: (_, t) => says.push(t), say: (_, t) => says.push(t), sidOf: (x) => x.id, findPlayer: () => null, outranks: () => true, pageEvent() {}, release() {}, refreshPage() {}, refreshMenus() {}, sendToAdminUI() {}, registerPerms() {}, menuKey: () => "home" };
  host.yes = true; const ctx = { require, process: { cwd: () => tmp }, __dirname: path.join(res, "server"), console: { log() {}, warn() {}, error: (...a) => says.push(a.join(" ")) }, setInterval: () => 0, clearInterval() {}, setTimeout: (f) => { timers.push(f); return 0; }, clearTimeout() {}, Date, Math, JSON,
    WorldObject: { create: (k, mesh) => { const o = { mesh, params: {}, setMaterialParam(s, n, v) { if (n === refuse) return false; this.params[n] = v; return true; }, setVirtualWorld() {}, attachTo(...x) { this.to = x; return true; } }; world.set(k, o); return o; }, destroy: (k) => world.delete(k) },
    Light: { create: (k, kind, o) => { const l = { ...o, attachTo(...x) { this.to = x; return true; }, setVirtualWorld() {} }; lights.set(k, l); return l; }, destroy: (k) => lights.delete(k) },
    Events: { on: (n, f) => { (ev[n] = ev[n] || []).push(f); }, onClient: (n, f) => { h[n] = f; }, emit() {} }, Exports: { get: (r) => { if (r === "sixski-admin") return host; if (r === "portkey_models") return { version: "1.0.10" }; throw new Error("no"); }, register() {} }, PlayerManager: { getAll: () => [p] }, Character: { create: () => ({}), destroy() {} } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8"), ctx);
  const R = (c) => vm.runInContext(c, ctx); R("startUp()");
  return { R, host, p, out, tmp, world, lights, timers, item: () => [...world.values()].find((o) => o.mesh.includes("/Portkey/")), act: (n, d) => R("extActions")[n](p, d), fx: (id) => R("catalog")[id].cmds[0].effects[0], lib: (n) => R("library.props").find((x) => x.path === M(n)), hold: (id) => { R("acct")(p).items = { [id]: 1 }; h["pkbag:use"](p, { itemId: id }); }, c: (n, d) => h[n](p, d),
    holds: () => out.filter((x) => x[0] === "pkbag:hold").map((x) => x[1]), flush: () => R("flushAll()"), say: (t, ...args) => { says.length = 0; for (const f of ev.chatCommand) f(p, "", t, args); return says.join("\n"); } };
}
{ // รูปเงา + แสง
  const S = boot({ items: rose([CUP]) }); S.hold("moon_lantern"); const l = [...S.lights.values()][0], q = S.item();
  ok("flat shading map on our model", q.params["MROA Map"] === "/Game/Portkey/Shared/T_Flat_MROA.T_Flat_MROA" && q.params["Diffuse Map"].includes("T_MoonLantern_D"));
  ok("candle light half a metre in front of the holder, no shine", l.intensity === 1 && l.specular === 0 && l.shadows === false && l.to[0] === S.p && l.to[1].x >= 40);
  ok("/lamp shows the value", /ตอนนี้ 1 /.test(S.say("lamp"))); S.say("lamp", "2.5"); ok("/lamp changes the held lantern at once", l.intensity === 2.5 && S.lights.size === 1);
  for (const bad of ["0", "99", "x", "-1"]) S.say("lamp", bad); ok("/lamp refuses nonsense", l.intensity === 2.5 && S.R("settings.lamp") === 2.5); S.flush();
  S.host.yes = false; ok("/lamp is for admins", S.say("lamp", "3") === "" && l.intensity === 2.5);
  const T = boot({ dir: S.tmp }); T.hold("moon_lantern"); ok("brightness remembered after a restart", [...T.lights.values()][0].intensity === 2.5 && /ความสว่างโคมไฟ 2.5/.test(T.say("fashioncheck")));
  T.c("pkbag:holdStop", {}); ok("X: light and lantern gone", !T.lights.size && !T.world.size); T.hold("lace_fan"); ok("other items give no light", !T.lights.size && !!T.item());
  const V = boot({ items: rose([CUP]), refuse: "MROA Map" }); V.hold("lace_fan"); ok("shading map refused: still held in colour", !!V.item() && !!V.item().params["Diffuse Map"]);
}
{ // 🎯
  const S = boot({ items: rose([CUP]) }), P = M("LaceFan"); S.fx("lace_fan").clips = [FAN]; S.hold("lace_fan"); const z = () => S.item().to[1].z, z0 = z();
  S.act("preview", { prop: P, browse: true, seconds: 30 }); ok("trying it uses the item's pose", String(S.out.filter((x) => x[0] === "pkbag:preview").at(-1)[1].clips) === FAN);
  S.act("gizmoStart", { prop: P, hold: { hand: "r" }, pose: "" }); ok("🎯 opens with the item's pose", S.out.filter((x) => x[0] === "pkbag:gizmo").at(-1)[1].defPose === FAN);
  S.c("pkbag:gizmoDone", { save: true, hold: { hand: "r", oz: 7 }, pose: FAN }); ok("still browsing: nothing put in the hand behind the panel", !S.item());
  S.act("previewStop", {}); ok("panel closed: held item is back at the new place", S.item() && z() === 7 && z0 !== 7);
  S.act("libSave", { kind: "props", id: S.lib("LaceFan").id, hold: { hand: "r", oz: 9 } }); ok("library save moves the held item at once", z() === 9 && S.world.size === 2);
  S.act("libSave", { kind: "props", id: S.lib("LaceParasol").id, hold: { hand: "r", oz: 3 } }); ok("other item's save leaves it", z() === 9);
  S.act("preview", { prop: M("LaceParasol"), seconds: 1 }); S.timers.at(-1)(); ok("short try ends: held item is back", S.item() && S.item().mesh === P);
  ok("poses agree: no warning", !/อาจเอียง/.test(S.say("fashioncheck"))); S.fx("lace_fan").clips = [CUP]; ok("/fashioncheck warns when they differ", /พัดลูกไม้: .*อาจเอียง/.test(S.say("fashioncheck")));
  S.R("catalog").other = { label: "x", cmds: [{ id: "q", name: "ถือ", effects: [{ type: "anim", clips: ["/Game/Z.Z"], prop: P, keep: true }] }] }; ok("two items, two poses: falls back to the library's", S.R("poseOf")(P) === FAN);
  S.c("pkbag:holdStop", {}); S.act("previewStop", {}); ok("holding nothing: hand stays empty", !S.item());
}
{ // นาฬิกาพก
  const w = { label: "นาฬิกาพก", category: "other", weight: 1, maxStack: 1, desc: "", cmds: [{ id: "hold", name: "ถือ", consume: 0, effects: [{ type: "anim", clips: [CUP], prop: M("PocketWatch"), seconds: 10, keep: true }] }] };
  const acc = () => ({ a1: { name: "P", money: 5, items: { pocket_watch: 2, lace_fan: 1 }, fav: ["pocket_watch"], hot: ["pocket_watch", "lace_fan", null, null, null] }, off: { name: "Q", money: 1, items: { pocket_watch: 1 } } });
  const S = boot({ items: { pocket_watch: w }, players: acc(), settings: { handheld: { pocket_watch: 1 } } }), a = S.R("accounts");
  ok("watch removed from items and every player, the rest kept", !S.R("catalog.pocket_watch") && !("pocket_watch" in a.a1.items) && !("pocket_watch" in a.off.items) && a.a1.items.lace_fan === 1 && !a.a1.fav.length && a.a1.hot[0] === null && a.a1.hot[1] === "lace_fan", a);
  S.flush(); S.R("catalog").pocket_watch = { label: "ใหม่", cmds: [] }; S.R("save('items')"); S.flush(); ok("done once", boot({ dir: S.tmp }).R("(catalog.pocket_watch || {}).label") === "ใหม่");
  const T = boot({ items: { pocket_watch: { ...w, label: "ของแอดมิน", cmds: [] } }, players: acc(), settings: { handheld: { pocket_watch: 1 } } }); ok("admin's own item with this id is left alone", T.R("catalog.pocket_watch.label") === "ของแอดมิน" && T.R("accounts.a1.items.pocket_watch") === 2);
}
console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
