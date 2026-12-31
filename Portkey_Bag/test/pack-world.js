// โลกจำลอง 1 ผู้เล่น (เซิร์ฟ + client/pack.js) ใช้ร่วมกันใน v2250 / v2290
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
const RAD = Math.PI / 180, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => a.map((v) => v / Math.hypot(...a));
const axes = (p, y, r) => { const [cp, sp, cy, sy, cr, sr] = [Math.cos(p * RAD), Math.sin(p * RAD), Math.cos(y * RAD), Math.sin(y * RAD), Math.cos(r * RAD), Math.sin(r * RAD)]; return [[cp * cy, cp * sy, sp], [sr * sp * cy - cr * sy, sr * sp * sy + cr * cy, -sr * cp], [-(cr * sp * cy + sr * sy), cy * sr - cr * sp * sy, cr * cp]]; };
const out = (m, v) => [0, 1, 2].map((i) => m[0][i] * v[0] + m[1][i] * v[1] + m[2][i] * v[2]), add = (a, b) => a.map((v, i) => v + b[i]), near = (a, b, e = 0.6) => a.every((v, i) => Math.abs(v - b[i]) < e);
/** โลกจำลอง: ผู้เล่น 1 คน กระดูกหลังหันทางไหนก็ได้ */
function boot({ dir, items = {}, refuse = "", bones = true, stuck = "", yaw = 70, gender = "female", models = "1.0.11", perms = true, hipBone = "Hips", noHip = false, noWaist = false } = {}) {
  const tmp = dir || fs.mkdtempSync(path.join(os.tmpdir(), "bag2250-")), resDir = path.join(tmp, "resources", "Portkey_Bag"), data = path.join(tmp, "data", "Portkey_Bag");
  if (!dir) {
    fs.mkdirSync(path.join(resDir, "defaults"), { recursive: true }); fs.mkdirSync(data, { recursive: true }); fs.writeFileSync(path.join(resDir, "package.json"), "{}");
    fs.cpSync(path.join(ROOT, "server"), path.join(resDir, "server"), { recursive: true }); fs.cpSync(path.join(ROOT, "ui", "shipped"), path.join(resDir, "ui", "shipped"), { recursive: true });
    fs.writeFileSync(path.join(data, "items.json"), JSON.stringify(items));
  }
  const says = [], sent = [], handlers = {}, ev = {}, cev = {}, world = new Map(), lights = new Map(), errs = []; let ids = 100, now = 1e6, moving = false; const ivs = new Map(); let ivN = 0;
  const T = { at: [1000, 2000, 300], yaw, bone: axes(80, 33, -20), hip: axes(-70, 140, 15), waist: axes(60, -50, 25), hand: axes(-60, 20, 100) };
  const bonePos = { Spine2: add(T.at, [0, 0, 35]), Neck: add(T.at, [0, 0, 60]), ...(noWaist ? {} : { Spine: add(T.at, [1, 0, 12]) }), ...(noHip ? {} : { [hipBone]: add(T.at, [0, 0, 2]) }), SKT_RightHandSocket: add(T.at, [3, 24, -12]) }, right = [-Math.sin(yaw * RAD), Math.cos(yaw * RAD), 0], fwd = [Math.cos(yaw * RAD), Math.sin(yaw * RAD), 0];
  bonePos.LeftArm = add(bonePos.Neck, right.map((v) => v * -18)); bonePos.RightArm = add(bonePos.Neck, right.map((v) => v * 18));
  const p = { id: 1, nickname: "P", accountId: "a1", gender, area: "Overland", props: {}, location() { return { x: 1, y: 2, z: 3, yaw: 0, areaId: this.area }; },
    emit(e, d) { sent.push([e, JSON.parse(d)]); if (cev[e]) cev[e](d); }, equipProp(m, o) { this.props[(o && o.key) || ""] = [m, o]; }, clearProp(k) { delete this.props[k || ""]; } };
  const host = { registerPage: () => true, can: () => perms, log() {}, notify() {}, say: (_, t, g) => says.push([t, g]), sidOf: (x) => x.id, findPlayer: () => null, outranks: () => true, pageEvent() {}, release() {}, refreshPage() {}, registerPerms() {}, menuKey: () => "home" };
  host.notify = (_, t, g) => says.push([t, g]);
  const WorldObject = { create(key, mesh, o) { if (refuse === "create") throw new Error("no"); if (world.has(key)) throw new Error("dup"); const w = { id: ++ids, key, mesh, o, params: {}, setMaterialParam(s, n, v) { this.params[n] = v; return true; }, setVirtualWorld(_, a) { this.vw = a; }, attachTo(...a) { if (refuse === "attach" || refuse === a[1]) return false; this.to = a; return true; } }; world.set(key, w); return w; }, destroy: (k) => world.delete(k) };
  const Light = { create(id, kind, o) { if (refuse === "light") throw new Error("no lights"); const l = { id, kind, o, attachTo(...a) { this.to = a; return true; }, setVirtualWorld(_, a) { this.vw = a; } }; lights.set(id, l); return l; }, destroy: (id) => lights.delete(id) };
  /** ท่าจริงในโลกของของชิ้นหนึ่ง */
  const pose = (w) => { const [to, a, r] = w.to; if (to === p) return { at: stuck === "origin" ? T.at : bonePos[a], m: stuck === "still" ? axes(0, 0, 0) : a === hipBone ? T.hip : a === "Spine" ? T.waist : a === "SKT_RightHandSocket" ? T.hand : T.bone }; const b = pose(to); return { at: add(b.at, out(b.m, [a.x, a.y, a.z])), m: axes(r.pitch, r.yaw, r.roll).map((v) => out(b.m, v)) }; };
  const xyz = (v) => ({ x: v[0], y: v[1], z: v[2] });
  const ctx = { require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"), console: { log() {}, warn: (...a) => errs.push(a.join(" ")), error: (...a) => errs.push(a.join(" ")) }, setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {}, Date, Math, JSON, WorldObject, Light,
    Events: { on: (n, f) => { (ev[n] = ev[n] || []).push(f); }, onClient: (n, f) => { handlers[n] = f; }, emit() {} }, Exports: { get: (r) => { if (r === "sixski-admin") return host; if (r === "portkey_models" && models) return { version: models }; throw new Error("no"); }, register() {} }, PlayerManager: { getAll: () => [p] }, Character: { create: () => ({}), destroy() {} } };
  // เครื่องผู้เล่น
  const C = { console: ctx.console, Math, JSON, Number, Array, Object, Date: { now: () => now }, setInterval: (f) => { ivs.set(++ivN, f); return ivN; }, clearInterval: (i) => ivs.delete(i),
    Events: { on: (n, f) => { cev[n] = f; }, emitServer: (n, d) => handlers[n](p, d) }, World: { worldObjectState: (id) => { const w = [...world.values()].find((x) => x.id === id); return w && stuck !== "missing" ? { actorLive: true, actorPosition: xyz(pose(w).at) } : null; } },
    LocalPlayer: { getBonePosition: (n) => (bones && bonePos[n] ? xyz(bonePos[n]) : null), getPosition: () => { if (moving) T.at[0] += 40; return xyz(T.at); }, getRotation: () => ({ yaw }) } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "client", "pack.js"), "utf8"), C);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8"), ctx);
  const R = (c) => vm.runInContext(c, ctx), fire = (n, ...a) => (ev[n] || []).forEach((f) => f(...a));
  R("startUp()");
  const SK = "/Game/Portkey/Backpack/SK_Backpack.SK_Backpack";
  return { R, p, sent, says, errs, world, lights, tmp, data, fwd, right, bonePos, T, pose, SK, fire, handlers, busy: () => ivs.size, run: (n = 60) => { for (let i = 0; i < n; i++) { now += 200; for (const f of [...ivs.values()]) f(); } }, moving: (v) => { moving = v; }, flush: () => R("flushAll()"), find: (n) => [...world.values()].find((x) => x.mesh.includes(`/SK_${n}.`)), give: (o) => { R("acct")(p).items = o; }, acct: () => R("acct")(p),
    use: (id, cmd) => handlers["pkbag:use"](p, { itemId: id, cmd }), say: (t, ...args) => { says.length = 0; fire("chatCommand", p, `/${t} ${args.join(" ")}`, t); return says.map((x) => x[0]).join("\n"); }, cmds: () => R("bagView")(p).items.find((x) => x.id === "travel_pack").cmds.map((x) => x.name), item: () => [...world.values()].find((x) => x.mesh === SK) };
}
module.exports = { boot, axes, add, near, out };
