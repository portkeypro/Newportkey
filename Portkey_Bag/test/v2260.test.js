// เทส v2.26.0 ท่าถือขยับได้ · ท่าไอเท็มตามคลัง · 6 ชิ้นใช้ท่าดอกกุหลาบ: node Portkey_Bag/test/v2260.test.js
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info === undefined ? "" : JSON.stringify(info)); } };
const M = (n) => `/Game/Portkey/${n}/SK_${n}.SK_${n}`, ROSE = M("RoseBouquet"), CUP = "/Game/Animation/Human/Cup.Cup", FAN = "/Game/Animation/Human/Fan.Fan", OFFER = "/Game/Animation/Human/Hu_BM_Inv_Mallowsweet_Offer_anm.Hu_BM_Inv_Mallowsweet_Offer_anm";
const rose = (clips) => ({ herb_roses: { label: "ดอกกุหลาบ", cmds: [{ id: "a", name: "ถือ", consume: 0, effects: [{ type: "anim", clips, prop: "/Game/Old.Old", seconds: 10, keep: true }] }] } });
function boot({ dir, items = {}, anims = [{ id: "c", name: "ยืนถือแก้วมือเดียว", cat: "", path: CUP }] } = {}) {
  const tmp = dir || fs.mkdtempSync(path.join(os.tmpdir(), "bag2260-")), res = path.join(tmp, "resources", "Portkey_Bag"), data = path.join(tmp, "data", "Portkey_Bag");
  if (!dir) {
    fs.mkdirSync(path.join(res, "defaults"), { recursive: true }); fs.mkdirSync(data, { recursive: true }); fs.writeFileSync(path.join(res, "package.json"), "{}");
    fs.cpSync(path.join(ROOT, "server"), path.join(res, "server"), { recursive: true }); fs.cpSync(path.join(ROOT, "ui", "shipped"), path.join(res, "ui", "shipped"), { recursive: true });
    fs.writeFileSync(path.join(data, "items.json"), JSON.stringify(items)); fs.writeFileSync(path.join(data, "library.json"), JSON.stringify({ anims, props: [] }));
  }
  const says = [], out = [], h = {}, ev = {};
  const p = { id: 1, nickname: "P", accountId: "a1", area: "O", location: () => ({ x: 1, y: 2, z: 3, yaw: 0, areaId: "O" }), emit: (e, d) => out.push([e, JSON.parse(d)]), equipProp() {}, clearProp() {} };
  const host = { registerPage: () => true, can: () => true, log() {}, notify: (_, t) => says.push(t), say: (_, t) => says.push(t), sidOf: (x) => x.id, findPlayer: () => null, outranks: () => true, pageEvent() {}, release() {}, refreshPage() {}, refreshMenus() {}, sendToAdminUI() {}, registerPerms() {}, menuKey: () => "home" };
  const ctx = { require, process: { cwd: () => tmp }, __dirname: path.join(res, "server"), console: { log() {}, warn() {}, error: (...a) => says.push(a.join(" ")) }, setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {}, Date, Math, JSON,
    WorldObject: { create: () => ({ setMaterialParam: () => true, setVirtualWorld() {}, attachTo: () => true }), destroy() {} }, Light: { create: () => ({ attachTo() {}, setVirtualWorld() {} }), destroy() {} },
    Events: { on: (n, f) => { (ev[n] = ev[n] || []).push(f); }, onClient: (n, f) => { h[n] = f; }, emit() {} }, Exports: { get: (r) => { if (r === "sixski-admin") return host; if (r === "portkey_models") return { version: "1.0.9" }; throw new Error("no"); }, register() {} }, PlayerManager: { getAll: () => [p] }, Character: { create: () => ({}), destroy() {} } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8"), ctx);
  const R = (c) => vm.runInContext(c, ctx); R("startUp()");
  return { R, p, out, tmp, act: (n, d) => R("extActions")[n](p, d), fx: (id) => R("catalog")[id].cmds[0].effects[0], lib: (n) => R("library.props").find((x) => x.path === M(n)), hold: (id) => { R("acct")(p).items = { [id]: 1 }; h["pkbag:use"](p, { itemId: id }); }, c: (n, d) => h[n](p, d),
    holds: () => out.filter((x) => x[0] === "pkbag:hold").map((x) => x[1]), flush: () => R("flushAll()"), say: (t) => { says.length = 0; for (const f of ev.chatCommand) f(p, "", t); return says.join("\n"); } };
}
const IDS = ["daisy_bouquet", "lace_parasol", "black_umbrella", "lace_fan", "moon_lantern", "pocket_watch"];
{ // เซิร์ฟที่ใช้ 2.25.0 มาแล้ว: ร่มแอดมินตั้งท่าเอง พัดบันทึกท่าไว้ในคลังอย่างเดียว
  const A = boot({ items: rose([OFFER]) }); ok("rose still on the offer pose: nothing to copy, tries again later", IDS.every((i) => A.fx(i).clips[0] === OFFER) && !A.R("settings.handheldPose"));
  A.fx("herb_roses").clips = [CUP]; A.fx("lace_parasol").clips = ["/Game/Mine.Mine"]; A.lib("LaceFan").pose = FAN; A.R("save('items'); save('library')"); A.flush();
  const S = boot({ dir: A.tmp });
  ok("system poses follow the rose", ["daisy_bouquet", "black_umbrella", "moon_lantern", "pocket_watch"].every((i) => String(S.fx(i).clips) === CUP), S.fx("pocket_watch"));
  ok("pose saved with 🎯 earlier wins, admin's own item pose is kept", String(S.fx("lace_fan").clips) === FAN && S.fx("lace_parasol").clips[0] === "/Game/Mine.Mine");
  const t = S.say("fashioncheck"); ok("/fashioncheck names the pose", /ยืนถือแก้วมือเดียว \(ขยับ\): .*ดอกกุหลาบ/.test(t), t);
  S.act("itemSave", { id: "daisy_bouquet", cmds: [{ ...S.R("catalog.daisy_bouquet.cmds[0]"), effects: [{ ...S.fx("daisy_bouquet"), clips: [OFFER] }] }] }); S.flush();
  ok("done once: choosing the offer pose afterwards sticks", String(boot({ dir: S.tmp }).fx("daisy_bouquet").clips) === OFFER);
}
{ // บันทึก 🎯 / คลัง
  const S = boot({ items: rose([CUP]) }); S.hold("black_umbrella"); ok("hold is sent as moving", S.holds().at(-1).on && S.holds().at(-1).still === false && String(S.holds().at(-1).clips) === CUP);
  S.R("gizmos").set(1, { prop: M("BlackUmbrella") }); S.c("pkbag:gizmoDone", { save: true, hold: { hand: "r" }, pose: FAN });
  ok("🎯 save changes the item, holder gets it at once", String(S.fx("black_umbrella").clips) === FAN && String(S.holds().at(-1).clips) === FAN && String(S.fx("lace_parasol").clips) === CUP);
  S.fx("black_umbrella").clips = [CUP]; S.act("libSave", { kind: "props", id: S.lib("BlackUmbrella").id, name: "ร่ม", pose: FAN }); ok("library edit without a pose change leaves the item", String(S.fx("black_umbrella").clips) === CUP);
  S.R("gizmos").set(1, { prop: M("BlackUmbrella") }); S.c("pkbag:gizmoDone", { save: true, hold: { hand: "r" }, pose: "" }); ok("🎯 with the default pose leaves the item", String(S.fx("black_umbrella").clips) === CUP);
  ok("message names the item", /ร่มลูกไม้/.test(S.act("libSave", { kind: "props", id: S.lib("LaceParasol").id, pose: FAN })));
  S.act("libSave", { kind: "props", id: S.lib("LaceFan").id, pose: "none" }); ok("empty hand pose works", S.fx("lace_fan").clips.length === 0 && S.fx("lace_fan").keep);
  const n = S.holds().length, cmd = S.R("catalog.black_umbrella.cmds[0]"); S.act("itemSave", { id: "black_umbrella", label: "ร่ม" }); ok("renaming does not restart the pose", S.holds().length === n);
  S.act("itemSave", { id: "black_umbrella", cmds: [{ ...cmd, effects: [{ ...cmd.effects[0], still: "1" }] }] }); ok("still option saved and sent", S.fx("black_umbrella").still === true && S.holds().at(-1).still === true);
  S.act("itemSave", { id: "black_umbrella", cmds: [{ ...cmd, effects: [{ ...cmd.effects[0], still: "" }] }] }); ok("back to moving", !("still" in S.fx("black_umbrella")) && S.holds().at(-1).still === false);
  S.c("pkbag:holdStop", {}); const k = S.holds().length; S.act("itemSave", { id: "black_umbrella", cmds: [] }); ok("nobody holding: nothing sent", S.holds().length === k);
}
{ // เครื่องผู้เล่น
  const run = (still, refuse) => { const h = {}, calls = [], t = []; const ctx = { console: { log() {}, warn() {}, error() {} }, setTimeout: (f) => t.push(f), clearTimeout() {}, setInterval: () => 1, clearInterval() {}, JSON, Math, Number, Date, Object, String, Array, Events: { on: (e, f) => { h[e] = f; }, emit() {}, emitServer() {} }, Key: { bind() {}, unbind() {}, isDown: () => false }, Game: { notify() {} }, Web: { createView: () => 1, destroyView() {}, emit() {}, on() {} }, LocalPlayer: { stopPlayerInput() {}, restorePlayerInput() {}, playClip: (c, o) => { calls.push({ ...o }); return !(refuse && o.upperBody); }, stopEmote() {} } };
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, "client", "main.js"), "utf8"), ctx); h["pkbag:hold"](JSON.stringify({ on: true, label: "x", clips: [CUP], still })); for (const f of t.splice(0)) f(); return calls; };
  const a = run(false)[0], b = run(true)[0], c = run(false, true); ok("moving: loops on the upper body only", a.loop === true && a.upperBody === true); ok("still: frozen", b.loop === false && b.hold === true && b.upperBody === true); ok("upper body refused: full body loop", c.length === 2 && c[1].loop && !c[1].upperBody);
}
console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
