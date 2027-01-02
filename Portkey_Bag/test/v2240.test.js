// เทส v2.24.0 ไอเท็มถือ 6 ชิ้น + /fashioncheck: node Portkey_Bag/test/v2240.test.js
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info === undefined ? "" : JSON.stringify(info)); } };
const ROSE = "/Game/Portkey/RoseBouquet/SK_RoseBouquet.SK_RoseBouquet";
/** dir = เปิดเซิร์ฟซ้ำบนข้อมูลเดิม */
function boot({ items = {}, library, dir, models = "1.0.11", perms = true, refuse = "" } = {}) {
  const tmp = dir || fs.mkdtempSync(path.join(os.tmpdir(), "bag2240-")), resDir = path.join(tmp, "resources", "Portkey_Bag"), data = path.join(tmp, "data", "Portkey_Bag");
  if (!dir) {
    fs.mkdirSync(path.join(resDir, "defaults"), { recursive: true }); fs.mkdirSync(data, { recursive: true });
    fs.writeFileSync(path.join(resDir, "package.json"), "{}");
    fs.cpSync(path.join(ROOT, "ui", "shipped"), path.join(resDir, "ui", "shipped"), { recursive: true });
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
const IDS = { daisy_bouquet: "DaisyBouquet", lace_parasol: "LaceParasol", black_umbrella: "BlackUmbrella", lace_fan: "LaceFan", moon_lantern: "MoonLantern", doctor_bag: "DoctorBag", velvet_bag: "VelvetBag" };
const paks = path.join(ROOT, "..", "portkey_models", "paks");
{
  const S = boot({ library: { anims: [], props: [{ id: "x", name: "ช่อกุหลาบ", cat: "", path: ROSE, hold: { hand: "l", rp: 30, oz: -4, scale: 1.5 } }] } });
  for (const [id, n] of Object.entries(IDS)) {
    const it = S.R("catalog")[id], P = `/Game/Portkey/${n}/SK_${n}.SK_${n}`, lib = S.R("library.props").filter((x) => x.path === P);
    ok(`${id}: item with picture + one hold command`, it && fs.existsSync(path.join(ROOT, "ui", it.image)) && S.R("imageInLib")(it.image) && it.cmds.length === 1 && it.cmds[0].consume === 0 && it.cmds[0].effects[0].keep && it.cmds[0].effects[0].prop === P, it);
    ok(`${id}: in the hand library with the rose's tuned hold, size 1`, lib.length === 1 && lib[0].name === it.label && lib[0].hold.hand === "l" && lib[0].hold.rp === 30 && lib[0].hold.oz === -4 && lib[0].hold.scale === 1, lib);
    const toc = fs.readFileSync(path.join(paks, `portkey${n.toLowerCase()}.utoc`), "latin1");
    S.have(id); S.c("pkbag:use", { itemId: id, cmd: "i:hold" });
    const o = S.objs().find((x) => x.mesh === P), tex = Object.values((o && o.params) || {});
    ok(`${id}: held in the world with textures that are in the pak`, S.objs().length === 2 && tex.length === 3 && tex[2] === "/Game/Portkey/Shared/T_Flat_MROA.T_Flat_MROA" && tex.slice(0, 2).every((t) => toc.includes(`${t.split(".").pop()}.uasset`)) && toc.includes(`Portkey/${n}/`) && S.last("pkbag:hold")[1].on && S.R("acct")(S.p).items[id] === 2, tex);
  }
  ok("switching items leaves one in hand", S.objs().length === 2); S.c("pkbag:holdStop", {}); ok("X puts it away", S.objs().length === 0);
  S.R("for (const p of HANG) hangSet(p, true)");   // มุมกระเป๋าถือตั้งแล้ว (เทสใน v2290)
  ok("/fashioncheck: all good", /ครบ 7 ชิ้น/.test(S.say("fashioncheck")) && S.says.length === 8 && S.says.every((x) => x[1]), S.says);
  S.R("delete catalog.lace_fan; catalog.black_umbrella.label = 'นาฬิกาของฉัน'; library.props = library.props.filter((x) => !x.path.includes('LaceFan'))"); S.flush();
  const T = boot({ dir: S.tmp, models: "1.0.10" });
  ok("restart: deleted item stays deleted, edits kept, nothing doubled", !T.R("catalog.lace_fan") && T.R("catalog.black_umbrella.label") === "นาฬิกาของฉัน" && T.R("library.props").length === 7, T.R("library.props").length);
  ok("/fashioncheck: names the missing item and the old models", /พัดลูกไม้/.test(T.say("fashioncheck")) && /ต้องเป็น 1.0.11/.test(T.says[0][0]) && !T.says[0][1]);
}
{
  const S = boot({ items: { lace_fan: { label: "ของแอดมิน", cmds: [], category: "other", weight: 1, maxStack: 1, desc: "" } } });
  ok("an item that already uses the id is left alone", S.R("catalog.lace_fan.label") === "ของแอดมิน" && S.R("catalog.lace_fan.cmds").length === 0 && S.R("catalog.moon_lantern.cmds").length === 1);
  { const C = boot(), L = []; C.p.sendChat = (t) => L.push(t); ok("v2.38.1 answers go to the chat, not notifications", C.say("fashioncheck") === "" && L.length === 8 && C.say("lamp") === "" && L.length > 8 && C.say("bagstore") === "" && /กระเป๋าแยก/.test(L.join()), L); }
  const V = boot({ perms: false }); ok("players without the permission get nothing", V.say("fashioncheck") === "");
}
{ // v2.25.0 เซิร์ฟที่ได้ 2.24.0 ไปแล้ว รูปชี้ไปที่ ui/img ซึ่งไม่มีไฟล์
  const S = boot(); S.R("catalog.lace_fan.image = 'img/items/lace_fan.webp'; catalog.moon_lantern.image = 'img/items/mine.webp'; save('items')"); S.flush(); const T = boot({ dir: S.tmp });
  ok("old picture path is moved, admin's own picture is kept", T.R("catalog.lace_fan.image") === "shipped/lace_fan.webp" && T.R("catalog.moon_lantern.image") === "img/items/mine.webp" && T.R("imageInLib")("shipped/lace_fan.webp"));
  ok("updater skips every folder named img: shipped pictures are not in one", fs.readFileSync(path.join(ROOT, "..", "update-all.ps1"), "utf8").includes('"Portkey_Bag" = @("img")') && !fs.existsSync(path.join(ROOT, "ui", "img", "items", "lace_fan.webp")));
}
console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
