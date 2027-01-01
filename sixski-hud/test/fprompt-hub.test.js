// เทสป้ายกดปุ่มตัวกลางฝั่งผู้เล่น + ทุกระบบที่ต่ออยู่ (client จริงของแต่ละ resource): node sixski-hud/test/fprompt-hub.test.js
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const ROOT = path.join(__dirname, "..", "..");
const HUB = ["sixski-hud/client/fprompt.js"];
/** เครื่องผู้เล่นจำลอง: ทุก resource ใช้ Events เดียวกัน · tick() = เรียก setInterval ทุกตัว 1 รอบ */
function rig(files, pos = { x: 50, y: 0, z: 95 }) {
  const h = {}, keys = [], r = { srv: [], timers: [], web: [], errs: [], pos, views: {}, now: 100000, behind: false };
  const boot = []; let vid = 0;
  const fire = (n, ...a) => (h[n] || []).slice().forEach((f) => f(...a));
  const any = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : any()), apply: () => undefined });
  const mk = () => {
    const D = class extends Date { static now() { return r.now; } };
    const ctx = {
      console: { log() {}, warn: (...a) => r.errs.push(a.join(" ")), error: (...a) => r.errs.push(a.join(" ")) }, Date: D,
      setInterval: (f) => { r.timers.push(f); return r.timers.length; }, clearInterval() {}, setTimeout: (f, ms) => { if (ms >= 3000 && ms <= 3500) boot.push(f); return 0; }, clearTimeout() {},
      Events: { on: (n, f) => { (h[n] = h[n] || []).push(f); }, off() {}, emit: fire, emitServer: (n, d) => r.srv.push([n, typeof d === "string" ? JSON.parse(d || "{}") : d]), listenerCount: (n) => (h[n] || []).length },
      Web: { createView: (u) => { r.views[++vid] = { u, on: {} }; return vid; }, destroyView() {}, on: (i, n, f) => { r.views[i].on[n] = f; }, emit: (i, n, d) => r.web.push([r.views[i] && r.views[i].u, n, d]), hideView() {}, showView() {}, focusView() {}, getScreenSize: () => ({ width: 1920, height: 1080 }) },
      Key: { bind: (k, a, b) => keys.push([k, b || a]), unbind: (k, a, b) => { const i = keys.findIndex((x) => x[0] === k && x[1] === (b || a)); if (i >= 0) keys.splice(i, 1); }, isDown: () => false },
      LocalPlayer: { getPosition: () => r.pos, getRotation: () => ({ yaw: 0, pitch: 0, roll: 0 }), isMounted: () => false },
      Camera: { worldToScreen: (p) => (r.behind ? null : { x: 0.5, y: 0.5 - p.z / 2000 }), capture: () => ({ position: { x: -400, y: 0, z: 150 }, rotation: { pitch: 0, yaw: 0, roll: 0 }, lens: { fov: 90 } }) },
      World: { lineTrace: () => null }, Game: new Proxy({}, { get: (_, k) => (k === "swallowedKeys" ? () => [] : () => undefined) }), Blips: any(),
    };
    return vm.createContext(new Proxy(ctx, { has: () => true, get: (t, k) => (k in t ? t[k] : k in globalThis ? globalThis[k] : k === Symbol.unscopables ? undefined : any()) }));
  };
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), mk(), { filename: f });
  boot.splice(0).forEach((f) => f());
  r.ready = () => { for (const v of Object.values(r.views)) if (!v.done) { v.done = true; for (const [n, f] of Object.entries(v.on)) if (/ready$/.test(n)) f({}); } };
  r.fire = (n, d) => fire(n, d === undefined || typeof d === "string" ? d : JSON.stringify(d));
  r.tick = (ms = 50, n = 3) => { r.ready(); for (let i = 0; i < n; i++) { r.now += ms; r.timers.forEach((f) => f()); } };
  r.key = (k) => { r.now += 1000; r.tick(1, 1); keys.filter((x) => x[0] === k).slice().forEach((x) => x[1]()); };
  r.list = () => { const l = r.web.filter((x) => x[1] === "fp:list" && /fprompt\.html/.test(x[0])); return l.length ? l[l.length - 1][2] : []; };
  r.sent = (n) => r.srv.filter((x) => x[0] === n);
  return r;
}
const eq = (a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m);
const tests = [], test = (n, f) => tests.push([n, f]);
const P = { id: "a1", name: "จุดทดสอบ", x: 0, y: 0, z: 0 };
/** [ระบบ, ไฟล์, ส่งข้อมูลจุดไปที่เครื่อง, id ป้าย, ข้อความ, ปุ่ม, event ที่ส่งเซิร์ฟตอนกด] */
const SYS = [
  ["Portkey_School", "main", (r) => r.fire("pkschool:spots", { spots: [{ ...P, r: 200 }] }), "enroll", "ลงทะเบียนเรียน", "f", "pkschool:use"],
  ["Portkey_Dormitory", "main", (r) => r.fire("dorm:conf", { show: true, key: "F", radiusCm: 500, point: P }), "register", "ลงทะเบียนคัดสรร", "f", "dorm:open"],
  ["Portkey_Props", "rites", (r) => r.fire("pkprops:rites", { list: [P], range: 200 }), "rite", "เริ่ม จุดทดสอบ", "f", null],
  ["Portkey_Shop", "main", (r) => r.fire("pkshop:me", { key: "e", shops: [P], shopRangeCm: 400 }), "shop", "จุดทดสอบ", "e", "pkshop:open"],
  ["Portkey_Clothes", "main", (r) => r.fire("pkclo:me", { keys: { use: "f", wheel: "f4" }, points: [{ ...P, kind: "wardrobe", name: "ตู้เสื้อผ้า หอ", r: 200 }] }), "wardrobe", "ตู้เสื้อผ้า หอ", "f", "pkclo:open"],
  ["Portkey_Clothes", "main", (r) => r.fire("pkclo:me", { keys: { use: "f", wheel: "f4" }, points: [{ ...P, kind: "barber", r: 150 }] }), "barber", "ร้านตัดผม จุดทดสอบ", "f", "pkclo:open"],
  ["Portkey_Board", "main", (r) => r.fire("pkboard:spots", { boards: [{ ...P, yaw: 0, see: 400, use: 200 }] }), "read", "อ่านบอร์ดประกาศ", "f", "pkboard:use"],
  ["Portkey_Potion", "main", (r) => r.fire("pkpot:stations", { list: [{ ...P, r: 350 }], key: "f" }), "table", "ปรุงยา", "f", "pkpot:open"],
  ["Portkey_Treasure", "main", (r) => r.fire("pktr:drops", { list: [P], r: 250 }), "drop", "เก็บห่อสมบัติ", "f", null],
  ["Portkey_Treasure", "main", (r) => { r.fire("pktr:state", { hunt: { phase: "hunt" } }); r.fire("pktr:nav", { mode: "x", close: true, f: { x: 0, y: 0, z: 0 } }); }, "chest", "เปิดหีบ", "f", "pktr:open"],
  ["Portkey_BroomRace", "main", (r) => r.fire("pkrace:signs", [{ ...P, r: 550 }]), "sign", "ลงแข่ง จุดทดสอบ", "f", null],
  ["sixski-warp", "main", (r) => r.fire("pkwarp:stations", { list: [{ ...P, lz: 130, r: 250 }], range: 2.5, look: { rangeM: 30, fade: 50 } }), "post", "จุดทดสอบ", "f", null],
  ["sixski-dungeon", "main", (r) => r.fire("pkdun:entrances", { list: [P], range: 2.5 }), "enter", "จุดทดสอบ", "f", null],
];
for (const [res, file, feed, id, text, key, ev] of SYS) test(`${res}.${id}: ขึ้นป้าย · กดแล้วทำงานครั้งเดียว · ตั้งปุ่ม/ชื่อใหม่มีผล · เดินออก = หาย`, () => {
  const r = rig([...HUB, `${res}/client/${file}.js`]), full = `${res}.${id}`;
  feed(r); r.tick(50, 6);
  eq(r.list().map((x) => [x.key, x.text]), [[key, text]], r.errs.join("\n"));
  let n0 = r.srv.length; r.key(key); const hit = r.srv.slice(n0);
  assert.strictEqual(hit.length, 1, JSON.stringify(hit)); if (ev) assert.strictEqual(hit[0][0], ev);
  const r2 = rig([...HUB, `${res}/client/${file}.js`]); feed(r2);
  r2.fire("sxhud:fp", { look: {}, sys: { [full]: { key: "g", text: "ทดสอบ {ชื่อ}", zCm: 200, rangeM: 3 } } }); r2.tick(50, 6);
  assert.strictEqual(r2.list()[0].key, "g"); assert.ok(r2.list()[0].text.startsWith("ทดสอบ"));
  n0 = r2.srv.length; r2.key(key); assert.strictEqual(r2.srv.length, n0, "ปุ่มเดิมต้องไม่ทำงานแล้ว"); r2.key("g"); assert.strictEqual(r2.srv.length, n0 + 1, "ปุ่มใหม่");
  r2.pos = { x: 9000, y: 0, z: 95 }; if (id === "chest") r2.fire("pktr:nav", { mode: "x", close: false });   // ระยะหีบเซิร์ฟเป็นคนบอก
  r2.tick(50, 4); eq(r2.list(), []);
});
for (const [res, file, feed, id, , key, ev] of SYS) test(`${res}.${id}: ไม่มี sixski-hud = ปุ่มเดิมยังใช้ได้`, () => {
  const r = rig([`${res}/client/${file}.js`]); feed(r); r.tick(50, 6);
  const n0 = r.srv.length; r.key(key); const hit = r.srv.slice(n0);
  assert.strictEqual(hit.length, 1, JSON.stringify(hit) + r.errs.join("\n")); if (ev) assert.strictEqual(hit[0][0], ev);
});
const show = (r, res, d, o = {}) => r.fire("portkey:fShow", { res, id: `${res}.x`, x: 0, y: 0, z: 0, d, key: "f", text: res, ...o });
test("ปุ่มเดียวกัน = ใกล้สุดป้ายเดียว · คนละปุ่มขึ้นพร้อมกัน", () => {
  const r = rig(HUB), got = []; show(r, "A", 100); show(r, "B", 60); show(r, "C", 90, { key: "e" }); r.tick(16, 1);
  eq(r.list().map((x) => x.text).sort(), ["B", "C"]);
});
test("ฟาร์มใกล้กว่า = หลบให้ฟาร์ม · ฟาร์มไกลกว่า = บอกฟาร์มให้หลบ", () => {
  const r = rig(HUB); show(r, "A", 100); r.fire("portkey:fClaim", { res: "Portkey_Farm", d: 50 }); r.tick(16, 1); eq(r.list(), []);
  const r2 = rig(["Portkey_Farm/client/main.js", ...HUB]); show(r2, "A", 40); r2.fire("portkey:fClaim", { res: "Portkey_Farm", d: 80 }); r2.tick(16, 1);
  assert.strictEqual(r2.list()[0].text, "A");
});
test("หันหลังให้จุด = ป้ายลงกลางล่างจอ · ไม่ส่งต่อ = หายเองใน 0.7 วิ · HUD ซ่อน = ไม่มีป้าย", () => {
  const r = rig(HUB); r.behind = true; show(r, "A", 100); r.tick(16, 1); eq([r.list()[0].x, r.list()[0].y], [0.5, 0.82]);
  r.tick(800, 1); eq(r.list(), []);
  show(r, "A", 100); r.fire("portkey:hudHide", "true"); r.tick(16, 1); eq(r.list(), []);
});
test("เซิร์ฟของทั้ง 11 ระบบลงทะเบียน id เดียวกับที่เครื่องผู้เล่นส่ง", () => {
  for (const [res, , , id] of SYS) assert.ok(fs.readFileSync(path.join(ROOT, res, "server/main.js"), "utf8").includes(`"${res}.${id}": () =>`), `${res}.${id}`);
});
let pass = 0;
for (const [n, f] of tests) { try { f(); pass++; console.log("ok  ", n); } catch (e) { console.log("FAIL", n, "\n    ", String(e && e.stack || e).split("\n").slice(0, 6).join(" | ").slice(0, 400)); } }
console.log(`${pass}/${tests.length} passed`); process.exit(pass === tests.length ? 0 : 1);
