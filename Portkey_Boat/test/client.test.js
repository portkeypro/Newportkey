// เทสฝั่งผู้เล่น · รัน: node Portkey_Boat/test/client.test.js
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const SRC = fs.readFileSync(path.join(__dirname, "..", "client", "main.js"), "utf8");
function make(o = {}) {
  let clock = 1e6, tid = 0; const timers = [], H = {}, W = {}, keys = {}, ui = [], out = [], local = [], cast = [], blips = [], errs = []; const me = { x: 0, y: 0, z: 0 };
  const add = (fn, ms, every) => { timers.push({ id: ++tid, fn, at: clock + ms, every: every ? ms : 0 }); return tid; };
  class FD extends Date { static now() { return clock; } }
  const ctx = { Date: FD, console: { log() {}, warn: (...a) => errs.push(a.join(" ")), error: (...a) => errs.push(a.join(" ")) }, setInterval: (f, ms) => add(f, ms, true), setTimeout: (f, ms) => add(f, ms), clearTimeout: (i) => { const k = timers.findIndex((t) => t.id === i); if (k >= 0) timers.splice(k, 1); },
    Events: { on: (n, f) => (H[n] = H[n] || []).push(f), emit: (n, d) => local.push([n, d]), emitServer: (n, d) => out.push([n, JSON.parse(d)]), listenerCount: (n) => (o.hub && n === "portkey:fShow" ? 1 : 0) },
    Web: { createView: () => 1, on: (i, n, f) => { W[n] = f; }, emit: (i, n, d) => ui.push([n, d]), destroyView() {}, hideView() {}, showView() {} }, Key: { bind: (k, s, f) => { keys[k] = f; }, unbind: (k, s, f) => { if (keys[k] === f) delete keys[k]; } },
    LocalPlayer: { getPosition: () => ({ ...me }), setCastingEnabled: (v) => cast.push(v) }, Game: { notify() {} }, Fonts: { register() {} }, World: { setLocalOverride: (v) => { ctx.sky = v; }, clearLocalOverride: () => { ctx.sky = null; } },
    Blips: { setMarker: (...a) => { blips.push(a); return true; }, setRoute: () => true, startGuide: () => { ctx.asked = (ctx.asked || 0) + 1; return true; }, isGuideActive: () => !!ctx.gold, stopGuide() {}, clearRoute() {}, remove: (k) => { ctx.removed = k; } } };
  vm.createContext(ctx); vm.runInContext(SRC, ctx); W["bo:ready"]();
  const run = (s) => { for (let i = 0; i < s * 20; i++) { clock += 50; for (const t of [...timers]) if (t.at <= clock && timers.includes(t)) { if (t.every) t.at += t.every; else timers.splice(timers.indexOf(t), 1); t.fn(); } } };
  return { ctx, me, keys, ui, out, local, cast, blips, errs, run, ev: (n, d) => H[n].forEach((f) => f(typeof d === "string" ? d : JSON.stringify(d || {}))), last: (n) => ui.filter(([e]) => e === n).map(([, d]) => d).pop(), sent: (n) => out.filter(([e]) => e === n).map(([, d]) => d) };
}
let pass = 0, fail = 0; const test = (n, f) => { try { f(); pass++; console.log(`  ✓ ${n}`); } catch (e) { fail++; console.log(`  ✗ ${n}\n    ${String(e.stack).split("\n").slice(0, 5).join("\n    ")}`); } };
console.log("Portkey_Boat client");
const SPOT = { guide: { x: 100, y: 0, z: 0, r: 4, text: "ไป" }, boat: null };
test("ป้าย F: มีตัวกลาง = ส่งให้ตัวกลาง · ไม่มี = วาดเองและกด F ได้ · เปิดเมนูอยู่กดไม่ได้", () => {
  const h = make({ hub: true }); h.ev("pkboat:spots", SPOT); h.run(0.3); assert.ok(h.local.some(([n, d]) => n === "portkey:fShow" && JSON.parse(d).id === "Portkey_Boat.guide")); h.ev("portkey:fPress", "Portkey_Boat.guide"); assert.deepStrictEqual(h.sent("pkboat:press"), [{ what: "guide" }]); h.me.x = 9000; h.run(0.3); assert.ok(JSON.parse(h.local.pop()[1]).off);
  const c = make(); c.ev("pkboat:spots", SPOT); c.run(0.3); assert.ok(c.last("bo:prompt").on); c.ev("portkey:uiOpen", "true"); c.run(0.3); c.keys.f(); assert.strictEqual(c.sent("pkboat:press").length, 0); c.ev("portkey:uiOpen", "false"); c.run(0.3); c.keys.f(); assert.strictEqual(c.sent("pkboat:press").length, 1);
});
test("เลือกบ้าน: ล็อกคาถา กด 3 = เรเวนคลอ แล้วคืนคาถาและปุ่ม · ไม่กด = หายเอง", () => { const c = make(); c.ev("pkboat:ask", { ms: 15000 }); assert.deepStrictEqual(c.cast, [false]); c.keys["3"](); assert.deepStrictEqual(c.sent("pkboat:house"), [{ house: "ravenclaw" }]); c.run(1); assert.deepStrictEqual(c.cast, [false, true]); assert.ok(!c.keys["1"]); c.ev("pkboat:ask", { ms: 15000 }); c.run(16); assert.strictEqual(c.cast.pop(), true); assert.strictEqual(c.last("bo:ask").on, false); });
test("ข้ามทางเดิน: กด K ครั้งเดียวไม่ข้าม · สองครั้งใน 4 วิ = ข้าม", () => { const c = make(); c.ev("pkboat:walk", { on: true }); c.keys.k(); c.run(5); c.keys.k(); assert.strictEqual(c.sent("pkboat:skip").length, 0); c.keys.k(); assert.strictEqual(c.sent("pkboat:skip").length, 1); c.ev("pkboat:walk", { on: false }); assert.ok(!c.keys.k); });
test("เสียงเบาตามระยะ", () => { const c = make(); c.ev("pkboat:say", { file: "gm01_follow", text: "x", ms: 1000, at: { x: 200, y: 0, z: 0 } }); assert.strictEqual(c.last("bo:say").v, 1); c.ev("pkboat:npc", { x: 2000, y: 0, z: 0 }); assert.ok(c.last("bo:vol").v < 0.5); });
test("บนเรือเป็นกลางคืน ขึ้นฝั่งกลับเวลาปกติ", () => { const c = make(); c.ev("pkboat:ride", { on: true, night: true }); assert.strictEqual(c.ctx.sky.hour, 22); c.ev("pkboat:ride", { on: false }); assert.strictEqual(c.ctx.sky, null); });
test("แสงทอง: เรียก ดับแล้วเรียกใหม่ ถึงแล้วหาย", () => { const c = make(); c.ev("pkboat:guide", { x: 9000, y: 0, z: 0, via: [] }); c.run(3); assert.strictEqual(c.ctx.asked, 1); c.ctx.gold = true; c.run(3); assert.deepStrictEqual(c.sent("pkboat:trail"), [{ mode: "gold" }]); c.ctx.gold = false; c.run(2); assert.strictEqual(c.ctx.asked, 2); c.me.x = 8800; c.run(2); assert.strictEqual(c.ctx.removed, "pkboat-goal"); assert.strictEqual(c.last("bo:hint").on, false); });
test("เกมหาทางไม่เจอ = ป้ายบอกระยะ พาไปทีละจุด", () => { const c = make(); c.ev("pkboat:guide", { x: 9000, y: 0, z: 0, via: [{ x: 3000, y: 0, z: 0 }] }); c.run(30); assert.deepStrictEqual(c.sent("pkboat:trail"), [{ mode: "sign" }]); let m = c.blips.pop(); assert.strictEqual(m[1], 3000); assert.ok(m[6] && m[7]); c.me.x = 2900; c.run(2); m = c.blips.pop(); assert.strictEqual(m[1], 9000); assert.deepStrictEqual(c.errs, []); });
console.log(`\n${pass} ผ่าน, ${fail} ไม่ผ่าน`); process.exit(fail ? 1 : 0);
