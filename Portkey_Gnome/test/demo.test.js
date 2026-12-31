// จำลองเซิร์ฟ + เครื่องผู้เล่นต่อกัน · รัน: node Portkey_Gnome/test/demo.test.js
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
function world(o = {}) {
  const clock = { t: 1e6 }, jobs = [], objs = {}, made = [], errors = [], sv = {}, svc = {}, cl = {}, clips = [], wig = [], S = { admin: true, mute: false, ground: (x) => x * 0.05, wall: null };
  const at = (fn, ms, every) => { const j = { fn, at: clock.t + ms, every }; jobs.push(j); return j; }, off = (j) => { const i = jobs.indexOf(j); if (i >= 0) jobs.splice(i, 1); };
  const base = () => ({ JSON, Math, Number, String, Object, Array, Map, Set, Date: { now: () => clock.t }, console: { log() {}, warn: (...a) => errors.push(a.join(" ")), error: (...a) => errors.push(a.join(" ")) }, setTimeout: (f, ms) => at(f, ms), setInterval: (f, ms) => at(f, ms, ms), clearTimeout: off, clearInterval: off });
  const p = { id: 7, chat: [], props: {}, pos: { x: 1000, y: 2000, z: 145 }, area: "Overland", sendChat: (t) => p.chat.push(t), location: () => ({ ...p.pos, yaw: 0, areaId: p.area }), equipProp: (m, q) => { p.props[q.key] = { m, ...q }; }, clearProp: (k) => { delete p.props[k]; }, emit: (e, d) => { if (!S.mute) (cl[e] || []).forEach((f) => f(d)); } };
  const s = base(); Object.assign(s, {
    Events: { on: (n, f) => (sv[n] = sv[n] || []).push(f), onClient: (n, f) => { svc[n] = f; } }, Exports: { register() {}, get: (n) => (n === "Portkey_Bag" ? S.bag : { can: () => S.admin, registerPerms() {}, registerPage() {} }) }, PlayerManager: { getAll: () => [p] },
    require: (n) => { if (n === "fs") return { existsSync: () => true, readFileSync() { throw new Error("ENOENT"); }, mkdirSync() {}, writeFileSync() {}, renameSync() {} }; if (n === "./economy.js") return () => ({ start() {}, stop() {}, view: () => ({ status: "pending", data: null }) }); if (n !== "./garden.js") return require(n); const m = { exports: {} }; vm.runInNewContext(`(function(module){${read("server/garden.js")}\n})`, s)(m); return m.exports; }, process: { cwd: () => "/x" },
    WorldObject: { create(key, model, q) { if (S.fail) throw new Error("boom"); const x = { key, model, ...q, id: made.length + 1, params: {}, setMaterialParam(s, n, v) { this.params[n] = v; return true; }, path: [], setScale(v) { this.scale = v; return true; }, set position(v) { this.path.push({ ...v, t: clock.t }); }, rots: [], set rotation(v) { this.rot = v; this.rots.push(v); }, setVirtualWorld(w, a) { this.area = a; }, attachTo(t, a, b) { if (S.refuse) return false; this.on = { t, a, b }; if (t.on && t.on.t === p) { this.held = p.props.pkgn_hold = { m: this.model, socket: t.on.a, offset: { ...a, ...b, scale: this.scale } }; } return true; } }; objs[key] = x; made.push(x); return x; }, destroy: (k) => { if (objs[k] && objs[k].held && p.props.pkgn_hold === objs[k].held) delete p.props.pkgn_hold; delete objs[k]; } } });
  const c = base(); Object.assign(c, {
    Events: { on: (n, f) => (cl[n] = cl[n] || []).push(f), emitServer: (n, d) => svc[n](p, S.tamper ? S.tamper(d) : d) }, Camera: { capture: () => ({ rotation: { yaw: S.yaw || 0, pitch: S.pitch || 0 } }) },
    Key: { bind: (k, st, f) => { p.key = [k, st]; p.click = f; return true; } }, LocalPlayer: { setCastingEnabled: (v) => { p.cast = v; }, getPosition: () => (S.run ? { ...p.pos, x: (p.pos.x = 1000 + ((clock.t - S.run) * 0.6)) } : p.pos), playClip: (x, q) => { clips.push(x); p.clip = q; (p.clipAt = p.clipAt || []).push(clock.t); return true; }, getRotation: () => ({ pitch: 0, yaw: S.body || 0, roll: 0 }), stopEmote: () => { p.stops = (p.stops || 0) + 1; return true; }, setPropOffset: (k, q) => { wig.push(q); return true; } },
    World: { worldObjectState: (id) => (S.seen === "missing" ? null : S.seen === "failed" ? { actorLive: false, spawnFailed: true } : { actorLive: made.some((x) => x.id === id), material: S.mat === undefined ? "/Game/A/MI_Hat.MI_Hat" : S.mat, slotMaterials: [] }), lineTrace(a, b) { if (S.noGround) return null; if (S.wall && (a.x - S.wall) * (b.x - S.wall) < 0) return { location: { x: S.wall, y: a.y, z: a.z } }; const ga = a.z - S.ground(a.x), gb = b.z - S.ground(b.x); if (ga < 0 || gb > 0) return null; const k = ga / (ga - gb || 1); return { location: { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k } }; } } });
  vm.runInNewContext(read("server/main.js"), s); vm.runInNewContext(read("client/main.js"), c);
  const loose = (l) => l.filter((x) => !x.physics && !x.on);   // ไม่นับตัวที่เกาะมือ
  return { S, p, objs, all: made, get made() { return loose(made); }, errors, clips, wig, jobs, live: () => loose(Object.values(objs)), alive: () => Object.values(objs), last: () => p.chat[p.chat.length - 1], cmd: (t) => sv.chatCommand.forEach((f) => f(p, `/${t}`, t.split(" ")[0], t.split(" ").slice(1))), fire: (n, ...a) => (sv[n] || []).forEach((f) => f(...a)), wait(ms) { const end = clock.t + ms; for (;;) { const j = jobs.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0]; if (!j) break; clock.t = j.at; if (j.every) j.at += j.every; else off(j); j.fn(); } clock.t = end; } };
}
const T = [], test = (n, f) => T.push([n, f]);
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ""} ${a} vs ${b}`);
const anim = (o) => o.animation.split(".").pop();

test("ไม่มีสิทธิ์ใช้ไม่ได้ · พิมพ์เปล่าบอกวิธีใช้", () => { const w = world(); w.S.admin = false; w.cmd("gnome walk"); assert.strictEqual(w.made.length, 0); assert.match(w.last(), /Admins only/); w.S.admin = true; w.cmd("gnome"); assert.strictEqual(w.p.chat.filter((x) => /\/gnome/.test(x)).length, 10); });
test("ยืน: เท้าติดพื้น หันหาเรา ท่ายืน", () => { const w = world(); w.cmd("gnome stand"); const [o] = w.live(); assert.strictEqual(anim(o), "A_Gnome_Idle"); near(o.x, 1200, 1); near(o.z, 60, 1); near(((o.yaw + 90) % 360 + 360) % 360, 180, 1); assert.deepStrictEqual(w.errors, []); });
test("เดินแบบ A: วนสี่เหลี่ยม หัวหันตามทางเดิน ช่วงถัดไปต่อจากช่วงก่อน มีตัวเดียว", () => {
  const w = world(); w.cmd("gnome walk"); w.wait(60000);
  assert.ok(w.made.length >= 5); w.made.forEach((o) => { near(o.yaw, o.motion.heading - 90, 0.01); assert.ok(o.motion.followGround); });
  for (let i = 1; i < 5; i++) { const a = w.made[i - 1], b = w.made[i], h = a.motion.heading * Math.PI / 180; near(a.x + Math.cos(h) * 300, b.x, 1); near(a.y + Math.sin(h) * 300, b.y, 1); near(b.z, w.S.ground(b.x), 1); }
  assert.strictEqual(w.live().length, 1); w.cmd("gnome off"); w.wait(5000); assert.strictEqual(w.live().length, 0); assert.strictEqual(w.jobs.filter((j) => j.every !== 5000 && j.every !== 200).length, 0);
});
test("เดินแบบ B: ตัวเดิมตลอด ความเร็วคงที่ แนบพื้น", () => {
  const w = world(); w.cmd("gnome glide"); w.wait(60000); assert.strictEqual(w.made.length, 1); const P = w.made[0].path; assert.ok(P.length > 590);
  let slow = 0; for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y); assert.ok(d <= 2.3, String(d)); if (d < 2.2) slow++; near(P[i].z, w.S.ground(P[i].x), 1); } assert.ok(slow <= 12);
});
test("วิ่ง: เปลี่ยนความเร็วได้และถูกจำกัด", () => { const w = world(); w.cmd("gnome run"); assert.strictEqual(w.live()[0].motion.speed, 125); assert.strictEqual(anim(w.live()[0]), "A_Gnome_Run"); w.cmd("gnome run 99999"); assert.strictEqual(w.live()[0].motion.speed, 900); assert.strictEqual(w.live().length, 1); w.cmd("gnome run abc"); assert.strictEqual(w.live()[0].motion.speed, 125); });
test("ถือแบบสำรอง (เกาะมือไม่ได้): อยู่ในมือขวาและส่าย · ปรับตำแหน่งได้ · เลิกแล้วหาย หยุดส่าย", () => { const w = world(); w.S.refuse = true; w.cmd("gnome hold 1 2 3"); w.wait(1000); assert.strictEqual(w.p.props.pkgn_hold.offset.y, 2); assert.ok(w.wig.length >= 19 && new Set(w.wig.map((x) => x.roll)).size > 10); w.cmd("gnome off"); const n = w.wig.length; w.wait(1000); assert.strictEqual(w.wig.length, n); assert.deepStrictEqual(w.p.props, {}); });
test("เหวี่ยง: หลุดจากมือ ลอยโค้งไปจุดตกบนพื้น ยืนต่อ แล้วหายเอง", () => {
  const w = world(); w.S.ground = () => 50; w.cmd("gnome throw"); assert.ok(w.p.props.pkgn_hold); assert.match(w.clips[0], /Throw_R2L/); assert.match(w.p.props.pkgn_hold.socket, /Right/); w.wait(600); assert.match(w.p.props.pkgn_hold.socket, /Left/); w.wait(400); assert.match(w.clips[1], /Throw_Hold_Loop/); w.wait(1000); assert.strictEqual(w.clips.length, 2); w.wait(400); assert.match(w.clips[2], /Throw_Fwd_Long/); w.clips.shift(); assert.ok(w.p.props.pkgn_hold); assert.strictEqual(w.made.length, 1); assert.strictEqual(w.made[0].scale, 0.01); assert.strictEqual(w.made[0].path.length, 0); w.wait(200); assert.strictEqual(w.made[0].scale, 0.5); assert.ok(!w.p.props.pkgn_hold); w.wait(4800); const Z = w.made[0].rots.at(-1); near(axis(Z, [0, 0, 1])[2], 1, 1e-6);
  assert.deepStrictEqual(w.p.props, {}); const P = w.made[0].path, e = P[P.length - 1]; near(e.z, 50, 3); assert.ok(Math.max(...P.map((q) => q.z)) > 500); const far = Math.hypot(e.x - 1060, e.y - 2000) / 100; assert.ok(far > 35 && far < 45, String(far));
  assert.match(w.last(), /Thrown \d+\.\d m/); assert.strictEqual(anim(w.live()[0]), "A_Gnome_Idle"); near(w.live()[0].z, 50, 3); w.wait(12000); assert.strictEqual(w.live().length, 0);
});
test("เหวี่ยงชนกำแพง: หยุดที่กำแพง", () => { const w = world(); w.S.ground = () => 50; w.S.wall = 2000; w.cmd("gnome throw"); w.wait(3900); const P = w.made[0].path; near(P[P.length - 1].x, 2000, 5); });
test("ที่ไม่มีพื้น / ค่าปลอม / เกมไม่ตอบ: บอกเหตุผลและไม่ค้าง", () => {
  const w = world(); w.S.noGround = true; w.cmd("gnome walk"); assert.match(w.last(), /No ground/); w.cmd("gnome throw"); w.wait(2200); assert.match(w.last(), /open place/); assert.deepStrictEqual(w.p.props, {});
  w.S.noGround = false; w.S.tamper = (d) => { const x = JSON.parse(d); if (x.pts) x.pts[3].x += 1e6; if (x.v) x.v.x = 9e5; return JSON.stringify(x); }; w.cmd("gnome walk"); assert.match(w.last(), /No ground/); w.cmd("gnome throw"); w.wait(2200); assert.match(w.last(), /open place/); assert.strictEqual(w.made.length, 0);
  w.S.mute = true; w.cmd("gnome walk"); w.wait(5000); assert.match(w.last(), /did not answer/);
});
test("ในอาคารไปอยู่แมพเดียวกัน · สร้างไม่ได้บอกเหตุผล · ออกเกม / ปิด resource เก็บหมด", () => {
  const w = world(); w.p.area = "Hogwarts"; w.cmd("gnome stand"); assert.strictEqual(w.live()[0].area, "Hogwarts"); w.fire("playerDisconnect", w.p); assert.strictEqual(w.live().length, 0);
  w.cmd("gnome glide"); w.fire("resourceStop", "Portkey_Gnome"); assert.strictEqual(w.live().length, 0); w.wait(7000); assert.strictEqual(w.jobs.length, 0);
  w.S.fail = true; w.cmd("gnome stand"); assert.match(w.last(), /boom/);
});
test("ไฟล์โมเดลมีครบทุกชื่อที่โค้ดเรียก · เลขเวอร์ชันตรงกัน", () => {
  const pak = fs.readFileSync(path.join(__dirname, "..", "..", "portkey_models", "paks", "portkeygnome.utoc")), src = read("server/main.js"), v = JSON.parse(read("package.json")).version;
  for (const [, n] of src.matchAll(/asset\("(\w+)"\)/g)) assert.ok(pak.includes(`${n}.uasset`), n);
  for (const e of ["pak", "ucas"]) assert.ok(fs.statSync(path.join(__dirname, "..", "..", "portkey_models", "paks", `portkeygnome.${e}`)).size > 100, e);
  assert.ok(src.includes(`VERSION = "${v}"`) && read("CHANGELOG.md").includes(`v${v}`));
});
test("ยืนแล้วบอกว่าโมเดลขึ้นในเครื่องไหม ครั้งเดียว", () => { for (const [seen, re] of [["", /Model: OK/], ["failed", /FAILED/], ["missing", /never reached/]]) { const w = world(); w.S.seen = seen; w.cmd("gnome stand"); w.wait(8000); assert.strictEqual(w.p.chat.filter((x) => /Model:/.test(x)).length, 1); assert.match(w.last(), re); } });
test("โมเดลเปล่า: ไม่เรียกท่า และบอกผล", () => { const w = world(); w.cmd("gnome mesh"); w.wait(8000); assert.strictEqual(w.live()[0].animation, undefined); assert.match(w.last(), /Model: OK/); assert.deepStrictEqual(w.errors, []); });
test("สี: ใส่วัสดุของเกมและรูปของโนมทุกท่า · เลือกวัสดุเองได้ · โมเดลเปล่าไม่ใส่ · บอกวัสดุที่ขึ้นจริง", () => {
  const w = world(); for (const m of ["stand", "walk", "glide", "run"]) { w.cmd(`gnome ${m}`); const [o] = w.live(); assert.match(o.material, /^\/Game\/.*MI_SortingHat\.MI_SortingHat$/); assert.match(o.params["Diffuse Map"], /T_Gnome_D/); assert.match(o.params["Normal Map"], /T_Gnome_N/); assert.match(o.params["MROA Map"], /Shared\/T_Flat_MROA/); }
  w.S.mat = "MI_SortingHat"; w.cmd("gnome stand"); w.wait(8000); assert.match(w.last(), /Material: MI_SortingHat/);
  w.cmd("gnome skin /Game/B/MI_X.MI_X"); assert.strictEqual(w.live()[0].material, "/Game/B/MI_X.MI_X"); w.cmd("gnome skin xx"); assert.match(w.last(), /not a material/);
  w.S.mat = ""; w.cmd("gnome mesh"); w.wait(8000); assert.ok(!("material" in w.live()[0])); assert.deepStrictEqual(w.live()[0].params, {}); assert.match(w.last(), /Material: none/); assert.deepStrictEqual(w.errors, []);
});
test("ขนาด: เริ่มครึ่งหนึ่ง ปรับแล้วขึ้นตัวใหม่ จำกัดช่วง ใช้กับในมือด้วย", () => {
  const w = world(); w.cmd("gnome stand"); assert.strictEqual(w.live()[0].scale, 0.5); w.cmd("gnome size 0.4"); assert.strictEqual(w.live().length, 1); assert.strictEqual(w.live()[0].scale, 0.4); assert.ok(w.p.chat.some((x) => /29 cm/.test(x)));
  w.cmd("gnome size 99"); assert.strictEqual(w.live()[0].scale, 1.5); w.cmd("gnome size abc"); assert.match(w.last(), /Ground 1\.5/); assert.strictEqual(w.live().length, 0); w.cmd("gnome size 0.4"); w.cmd("gnome hold"); w.wait(200); assert.strictEqual(w.p.props.pkgn_hold.offset.scale, 0.3); w.cmd("gnome size hand 0.25"); w.wait(200); assert.strictEqual(w.p.props.pkgn_hold.offset.scale, 0.25); w.cmd("gnome stand"); assert.strictEqual(w.live()[0].scale, 0.4); w.cmd("gnome size"); assert.match(w.last(), /Ground 0\.4/);
});
const axis = (q, v) => { const { w, x, y, z } = q, [a, b, c] = v, t = [2 * (y * c - z * b), 2 * (z * a - x * c), 2 * (x * b - y * a)]; return [a + w * t[0] + y * t[2] - z * t[1], b + w * t[1] + z * t[0] - x * t[2], c + w * t[2] + x * t[1] - y * t[0]]; };
test("เหวี่ยง: ไปด้านหน้าตัวละครแม้กล้องหันไปทางอื่น · ท่าไม่ค้าง สั่งเลิกท่าครั้งเดียว", () => {
  const w = world(); w.S.ground = () => 50; w.S.yaw = 20; w.S.pitch = -80; w.S.body = 200; w.cmd("gnome throw"); w.wait(2200); assert.strictEqual(w.p.clip.hold, false); assert.strictEqual(w.p.clip.loop, false);
  w.wait(2300); assert.ok(!w.p.stops); w.wait(8000); assert.strictEqual(w.p.stops, 1);
  const P = w.made[0].path, a = P[0], b = P[P.length - 1]; near(((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI + 360) % 360, 200, 0.5); assert.deepStrictEqual(w.errors, []);
});
test("มุมตอนเลื่อน: ตัวตั้งตรง หน้าไปทางที่เดิน · ตอนลอยม้วนไปข้างหน้า ไม่เอียงข้าง", () => {
  const w = world(); w.cmd("gnome glide"); w.wait(2000); const o = w.made[0], P = o.path, d = [P[9].x - P[8].x, P[9].y - P[8].y], L = Math.hypot(...d), up = axis(o.rot, [0, 0, 1]), f = axis(o.rot, [0, 1, 0]); near(up[2], 1, 1e-6); near(f[0] * d[0] / L + f[1] * d[1] / L, 1, 0.01);
  const v = world(); v.S.ground = () => 50; v.cmd("gnome throw"); v.wait(2800); const q = v.made[0].rot, s = axis(q, [1, 0, 0]); near(s[2], 0, 1e-6); near(Math.abs(s[1]), 1, 1e-6); const r = v.made[0].rots[1], t = axis(r, [0, 0, 1]), n = axis(r, [0, 1, 0]); assert.ok(t[2] < 0.99 && t[0] > 0.05 && n[2] < -0.05, "ม้วนไปข้างหน้า");
});
test("เลิกตอนกำลังชู: ท่าหยุด ไม่เหวี่ยง ไม่มีโนมค้าง", () => { const w = world(); w.cmd("gnome throw"); w.wait(1500); w.cmd("gnome off"); assert.strictEqual(w.p.stops, 1); w.wait(8000); assert.strictEqual(w.clips.length, 2); assert.strictEqual(w.made.length, 0); assert.deepStrictEqual(w.p.props, {}); assert.strictEqual(w.p.stops, 1); });
test("ในมือ: ใช้ค่าที่ลากแกนบันทึกไว้ในกระเป๋า · ไม่ได้เพิ่มในคลัง / ไม่มีกระเป๋า = ค่าเดิม · พิมพ์เลขทับได้", () => {
  const w = world(), M = "/Game/Portkey/Gnome/SK_Gnome.SK_Gnome", O = () => w.p.props.pkgn_hold; w.cmd("gnome hold"); assert.strictEqual(O().offset.z, -15); assert.strictEqual(O().offset.scale, 0.3);
  const lib = { props: [] }; w.S.bag = { library: () => lib, holdOf: () => ({ hand: "l", scale: 0.35, ox: 1, oy: 2, oz: 3, rp: 40, ry: 50, rr: 60 }) }; w.cmd("gnome hold"); assert.strictEqual(O().offset.z, -15);
  lib.props.push({ path: M }); for (const c of ["gnome hold", "gnome throw"]) { w.wig.length = 0; w.cmd(c); w.wait(100); assert.deepStrictEqual(JSON.parse(JSON.stringify(O().offset)), { x: 1, y: 2, z: 3, pitch: 40, yaw: 50, roll: 60, scale: 0.35 }); assert.match(O().socket, /Left/); }
  w.cmd("gnome hold 9"); assert.strictEqual(O().offset.x, 9); assert.strictEqual(O().offset.y, 2); assert.match(w.p.chat.at(-2), /saved in the bag/); w.cmd("gnome size hand 0.2"); assert.strictEqual(O().offset.scale, 0.2); assert.deepStrictEqual(w.errors, []);
});
test("ถือ: ตัวแบบเดียวกับบนพื้น (มีสี มีท่าทาง) เกาะมือ · ขว้าง / เลิก / ออกเกม ไม่เหลือของค้าง", () => {
  const w = world(), solo = () => w.alive().filter((o) => o.physics || o.on); w.S.ground = () => 50;
  for (const c of ["hold", "live"]) {
    w.cmd(`gnome ${c}`); assert.strictEqual(solo().length, 2); const g = solo().find((o) => /SK_Gnome/.test(o.model)), r = solo().find((o) => o !== g); assert.strictEqual(r.on.t, w.p); assert.match(r.on.a, /RightHand/); assert.strictEqual(r.physics, true); assert.strictEqual(g.on.t, r); assert.strictEqual(g.on.a.z, -15); assert.strictEqual(anim(g), "A_Gnome_Struggle"); assert.match(g.params["Diffuse Map"], /T_Gnome_D/); assert.strictEqual(w.p.props.pkgn_hold.materials, undefined);
    w.wait(3000); assert.strictEqual(w.wig.length, 0); w.p.click(); w.wait(460); assert.strictEqual(solo().length, 4, "สลับมือ: ตัวเก่ายังอยู่แวบหนึ่ง"); w.wait(240); assert.strictEqual(solo().length, 2); assert.match(solo().find((o) => o.physics).on.a, /LeftHand/); w.wait(2000); assert.strictEqual(solo().length, 0); w.wait(20000); assert.match(w.last(), /Thrown/); assert.strictEqual(w.alive().length, 0);
  }
  w.cmd("gnome hold"); w.cmd("gnome off"); assert.strictEqual(w.alive().length, 0); w.cmd("gnome hold"); w.fire("playerDisconnect", w.p); assert.strictEqual(w.alive().length, 0);
  w.cmd("gnome hold"); w.p.click(); w.wait(470); w.cmd("gnome off"); assert.strictEqual(w.alive().length, 0, "เลิกตอนกำลังสลับมือ"); w.wait(5000); assert.deepStrictEqual(w.errors, []);
});
test("เกาะมือไม่ได้: กลับไปถือแบบเดิม มีสีในเครื่องตัวเอง ไม่เหลือของค้าง", () => { const w = world(); w.S.refuse = true; for (const c of ["hold", "throw"]) { w.cmd(`gnome ${c}`); assert.match(w.p.props.pkgn_hold.materials[0], /MI_Gnome$/); assert.strictEqual(w.alive().length, 0); } assert.match(w.errors[0], /using a prop/); });
test("ถือข้ามแผนที่: สร้างใหม่ในแผนที่นั้น ตำแหน่งในมือเหมือนเดิม", () => { const w = world(); w.cmd("gnome hold 1 2 3"); w.p.area = "Hogwarts"; w.wait(1000); const o = w.alive(); assert.strictEqual(o.length, 2); assert.ok(o.every((x) => x.area === "Hogwarts")); assert.strictEqual(w.p.props.pkgn_hold.offset.y, 2); w.wait(3000); assert.strictEqual(w.all.length, 4); w.cmd("gnome off"); assert.strictEqual(w.alive().length, 0); });
test("ถือตามท่าที่บันทึก: แขนเล่นท่า เดินได้ เลิกแล้วท่าหาย · บันทึกขนาดใหม่ชนะเลขที่เคยพิมพ์ · เหวี่ยงไม่โดนท่าถือกวน", () => {
  const w = world(), M = "/Game/Portkey/Gnome/SK_Gnome.SK_Gnome", e = { path: M }, h = { hand: "r", scale: 0.5, rp: 10 }; let pose = "/Game/A/Arm.Arm";
  w.S.bag = { library: () => ({ props: [e] }), holdOf: () => ({ ...h }), poseOf: () => pose };
  w.cmd("gnome size hand 0.3"); w.cmd("gnome hold"); w.wait(500); assert.strictEqual(w.p.props.pkgn_hold.offset.scale, 0.3); assert.strictEqual(w.clips.at(-1), pose); assert.strictEqual(w.p.clip.upperBody, true); assert.strictEqual(w.p.clip.hold, true);
  h.scale = 0.45; w.cmd("gnome hold"); assert.strictEqual(w.p.props.pkgn_hold.offset.scale, 0.45);
  const n = w.p.stops || 0; w.cmd("gnome off"); assert.strictEqual(w.p.stops, n + 1); pose = ""; w.cmd("gnome hold"); assert.match(w.clips.at(-1), /Mallowsweet_Offer/); w.cmd("gnome off");
  e.pose = "none"; const c = w.clips.length; w.cmd("gnome hold"); assert.strictEqual(w.clips.length, c); w.cmd("gnome off"); delete e.pose;
  w.S.ground = () => 50; w.cmd("gnome hold"); w.clips.length = 0; const s = w.p.stops; w.cmd("gnome throw"); assert.match(w.clips.at(-1), /Throw_R2L/); w.wait(2200); assert.match(w.clips.at(-1), /Throw_Fwd/); assert.strictEqual(w.p.stops - s, 0); w.wait(9000); assert.strictEqual(w.p.stops - s, 1); assert.deepStrictEqual(w.errors, []);
});
test("ดิ้นในมือ: แรงพอ บิดกับส่ายข้าง ไม่โยกหน้าหลัง ทุกแบบการหมุน และจุดที่มือจับอยู่กับที่", () => {
  const D = Math.PI / 180, mul = (a, b) => a.map((r) => b[0].map((_, j) => r.reduce((s, v, k) => s + v * b[k][j], 0))), tr = (m) => m[0].map((_, j) => m.map((r) => r[j]));
  const Rx = (a) => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]], Ry = (a) => [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]], Rz = (a) => [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]];
  const ue = (p, y, r) => mul(mul(Rz(y * D), Ry(-p * D)), Rx(-r * D)), E = { s: (o) => ue(o.pitch, o.yaw, o.roll), a: (o) => ue(-o.pitch, -o.yaw, -o.roll), p: (o) => ue(-o.pitch, o.yaw, -o.roll), y: (o) => ue(o.pitch, -o.yaw, o.roll), b: (o) => tr(ue(o.pitch, o.yaw, o.roll)) };
  for (const rot of ["s", "a", "p", "y", "b", ""]) {
    const w = world(), M = "/Game/Portkey/Gnome/SK_Gnome.SK_Gnome", h = { hand: "r", scale: 0.5, rp: 35, ry: -110, rr: 70, ox: 4, oy: -6, oz: 9 };
    w.S.bag = { library: () => ({ props: [{ path: M }] }), holdOf: () => h, poseOf: () => "", holdRot: () => rot };
    w.cmd("gnome hold"); const q0 = w.p.props.pkgn_hold.offset, A = ue(q0.pitch, q0.yaw, q0.roll), B = E[rot || "s"]({ pitch: 35, yaw: -110, roll: 70 }); A.forEach((l, i) => l.forEach((v, k) => near(v, B[i][k], 1e-6, `ตัวในโลกหันเท่ากับที่บันทึก ${rot}`)));
    w.S.refuse = true; w.cmd("gnome hold"); w.wait(12000); assert.ok(w.wig.length > 280);
    const e = E[rot || "s"], R0 = e({ pitch: 35, yaw: -110, roll: 70 }), grip = (R, q) => tr(R).map((r) => r[0] * q.x + r[1] * q.y + r[2] * q.z), g0 = grip(R0, { x: 4, y: -6, z: 9 }); let side = 0, turn = 0, nod = 0;
    for (const q of w.wig) {
      const R = e(q), L = mul(tr(R0), R), up = L.map((r) => r[2]), g = grip(R, q);   // L = หมุนไปจากท่าที่บันทึกเท่าไร ในแกนของโนม
      assert.ok(g.every((v, i) => Math.abs(v - g0[i]) < 1e-6), "จุดที่มือจับ"); side = Math.max(side, Math.abs(Math.asin(up[0])) / D); nod = Math.max(nod, Math.abs(Math.asin(up[1])) / D); turn = Math.max(turn, Math.abs(Math.atan2(L[1][0], L[1][1])) / D);
    }
    assert.ok(side > 20 && side < 33 && turn > 18 && turn < 34 && nod < 0.01, JSON.stringify([rot, side, turn, nod]));
  }
});
test("เหวี่ยง: บันทึกมือซ้าย = ไม่ต้องส่งมือ · เลิกตอนกำลังส่งมือ ไม่ค้าง โนมไม่โผล่กลับมา", () => {
  const w = world(), M = "/Game/Portkey/Gnome/SK_Gnome.SK_Gnome", h = { hand: "l", scale: 0.5 }; w.S.ground = () => 50; w.S.bag = { library: () => ({ props: [{ path: M }] }), holdOf: () => h, poseOf: () => "" };
  w.cmd("gnome throw"); assert.match(w.clips[0], /Throw_Hold_Loop/); assert.match(w.p.props.pkgn_hold.socket, /Left/); w.wait(1300); assert.match(w.clips.at(-1), /Throw_Fwd/); w.wait(15000); assert.strictEqual(w.live().length, 0);
  h.hand = "r"; w.cmd("gnome throw"); w.wait(200); const s = w.p.stops, n = w.clips.length; w.cmd("gnome off"); assert.strictEqual(w.p.stops, s + 1); w.wait(5000); assert.strictEqual(w.clips.length, n); assert.deepStrictEqual(w.p.props, {}); assert.deepStrictEqual(w.errors, []);
});
test("ถือค้าง: ไม่หมดเวลา ร่ายคาถาไม่ได้ · คลิกซ้ายขว้างตัวเดิม ไม่หยิบใหม่ · คลิกซ้ำไม่ขว้างซ้อน · จบแล้วร่ายได้", () => {
  const w = world(), M = "/Game/Portkey/Gnome/SK_Gnome.SK_Gnome"; w.S.ground = () => 50; w.S.bag = { library: () => ({ props: [{ path: M }] }), holdOf: () => ({ hand: "l", scale: 0.5 }), poseOf: () => "/Game/A/Can.Can" };
  w.p.click(); w.wait(3000); assert.strictEqual(w.clips.length, 0); assert.deepStrictEqual(w.p.key, ["mouse1", "down"]);
  w.cmd("gnome hold"); assert.match(w.last(), /Left click/); w.wait(120000); assert.ok(w.p.props.pkgn_hold); assert.strictEqual(w.clips.length, 1); assert.strictEqual(w.p.cast, false);
  const s = w.p.stops || 0; w.p.click(); assert.strictEqual(w.p.stops || 0, s, "แขนไม่ตกก่อนชู"); assert.ok(w.p.props.pkgn_hold); assert.match(w.clips.at(-1), /Throw_Hold_Loop/); w.p.click(); w.wait(600); w.p.click(); w.wait(700); assert.match(w.clips.at(-1), /Throw_Fwd/); assert.strictEqual(w.clips.length, 3); assert.strictEqual(w.p.cast, false);
  w.wait(6000); assert.strictEqual(w.p.cast, true); assert.match(w.last(), /Thrown/); assert.deepStrictEqual(w.p.props, {}); w.p.click(); w.wait(12000); assert.strictEqual(w.clips.length, 3); assert.strictEqual(w.live().length, 0);
  w.cmd("gnome hold"); assert.strictEqual(w.p.cast, false); w.cmd("gnome off"); assert.strictEqual(w.p.cast, true); w.cmd("gnome hold"); w.cmd("gnome throw"); assert.match(w.clips.at(-1), /Throw_Hold_Loop/); w.wait(500); w.cmd("gnome off"); assert.strictEqual(w.p.cast, true); w.wait(5000); assert.deepStrictEqual(w.errors, []);
});
test("วิ่งไปขว้างไป: แขนอย่างเดียว ขาวิ่งต่อ · ไกลจากจุดที่หยิบก็ขว้างได้ โนมออกจากตรงตัวเรา · ออกวิ่งตอนกำลังชู ท่าไม่หลุด", () => {
  const w = world(), clk = () => w.p.pos.x; w.S.ground = () => 50; w.S.run = 1e6; w.cmd("gnome hold"); w.wait(20000); assert.ok(clk() > 12000); w.p.click(); assert.strictEqual(w.p.clip.upperBody, true); w.wait(2150); assert.strictEqual(w.p.clip.upperBody, true); assert.match(w.clips.at(-1), /Throw_Fwd/);
  w.wait(450); const at = 1000 + 0.6 * (20000 + 2100 + 450) + 60; near(w.made[0].x, at, 40); w.wait(5000); assert.match(w.last(), /Thrown/);
  const v = world(); v.S.ground = () => 50; v.cmd("gnome hold"); v.wait(1000); v.p.click(); v.wait(1200); assert.ok(!v.p.clip.upperBody); v.S.run = 1e6 + 2200; v.wait(500); assert.strictEqual(v.p.clip.upperBody, true); assert.match(v.clips.at(-1), /Throw_Hold_Loop/); assert.deepStrictEqual([...w.errors, ...v.errors], []);
});
let bad = 0; for (const [n, f] of T) { try { f(); console.log(`✓ ${n}`); } catch (e) { bad++; console.log(`✗ ${n}\n  ${e.stack.split("\n").slice(0, 4).join("\n  ")}`); } }
console.log(`${T.length - bad}/${T.length}`); process.exit(bad ? 1 : 0);
