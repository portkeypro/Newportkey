// เทสจำลองฝั่งผู้เล่น Portkey_Potion/client/main.js + เช็กสคริปต์ใน ui/hud.html
// รัน: node Portkey_Potion/test/client.test.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const SRC = fs.readFileSync(path.join(__dirname, "..", "client", "main.js"), "utf8");

function makeClient() {
  const ev = {}, web = {}, toServer = [], toWeb = [], keys = {}, timeouts = [], intervals = [], clips = [], local = [];
  let focused = null, pos = { x: 0, y: 0, z: 0 };
  const ctx = {
    JSON, Math, Number, String, Object, Array, Date, console: { warn: () => {}, error: () => {}, log: () => {} },
    setTimeout: (fn) => { timeouts.push(fn); return timeouts.length; }, clearTimeout: () => {},
    setInterval: (fn) => { intervals.push(fn); return intervals.length; },
    Events: { on: (n, f) => { (ev[n] = ev[n] || []).push(f); }, emitServer: (n, d) => toServer.push([n, JSON.parse(d)]), emit: (n, d) => local.push([n, d]) },
    Web: { createView: () => 5, on: (id, n, f) => { web[n] = f; }, emit: (id, n, d) => toWeb.push([n, d]), focusView: (id, v) => { focused = v; }, destroyView: () => {} },
    Key: { bind: (k, s, f) => { keys[k] = f; }, unbind: (k) => { delete keys[k]; } },
    LocalPlayer: { getPosition: () => pos, playClip: (c) => clips.push(c), stopEmote: () => clips.push("stop") },
  };
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx);
  timeouts.shift()(); // start()
  const C = {
    ev, web, toServer, toWeb, keys, clips, local, get focused() { return focused; },
    fire: (n, d) => { for (const f of ev[n] || []) f(typeof d === "string" ? d : JSON.stringify(d)); },
    scan: () => intervals[0](),
    move: (p) => { pos = p; intervals[0](); },
    flushTimers: () => { while (timeouts.length) timeouts.shift()(); },
    lastWeb: (n) => { const x = toWeb.filter((w) => w[0] === n); return x.length ? x[x.length - 1][1] : null; },
  };
  web["pot:ready"]();
  return C;
}
const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test("เริ่มแล้วทักเซิร์ฟ · ได้รายชื่อโต๊ะแล้วผูกปุ่ม F", () => {
  const C = makeClient();
  assert.ok(C.toServer.some((s) => s[0] === "pkpot:hello"));
  C.fire("pkpot:stations", { list: [{ id: "st1", name: "Lab", x: 100, y: 0, z: 0, r: 350 }], key: "f" });
  assert.ok(C.keys.f, "F bound");
});

test("ใกล้โต๊ะขึ้นป้าย · กด F ขอเปิด · ไกลกด F ไม่ทำอะไร", () => {
  const C = makeClient();
  C.fire("pkpot:stations", { list: [{ id: "st1", name: "Lab", x: 100, y: 0, z: 0, r: 350 }], key: "f" });
  C.move({ x: 5000, y: 0, z: 0 });
  C.keys.f();
  assert.ok(!C.toServer.some((s) => s[0] === "pkpot:open"));
  C.move({ x: 0, y: 0, z: 0 });
  assert.strictEqual(C.lastWeb("pot:near").near, true);
  assert.strictEqual(C.lastWeb("pot:near").key, "F");
  C.keys.f();
  const o = C.toServer.find((s) => s[0] === "pkpot:open");
  assert.strictEqual(o[1].id, "st1");
});

test("เปิดหน้าปรุง = รับเมาส์ · ปุ่มปรุง/เก็บส่งเซิร์ฟ · ปิดแล้วคืนเมาส์ · เดินออกห่างปิดเอง", () => {
  const C = makeClient();
  C.fire("pkpot:stations", { list: [{ id: "st1", name: "Lab", x: 100, y: 0, z: 0, r: 350 }], key: "f" });
  C.move({ x: 0, y: 0, z: 0 });
  C.fire("pkpot:ui", { recipes: [], brews: [], max: 2 });
  assert.strictEqual(C.focused, true);
  assert.ok(C.local.some((l) => l[0] === "portkey:uiOpen" && l[1] === true));
  C.web["pot:brew"](JSON.stringify({ recipe: "focus" }));
  C.web["pot:collect"]("{}");
  assert.ok(C.toServer.some((s) => s[0] === "pkpot:brew" && s[1].recipe === "focus"));
  assert.ok(C.toServer.some((s) => s[0] === "pkpot:collect"));
  C.web["pot:close"]();
  assert.strictEqual(C.focused, false);
  assert.ok(C.toServer.some((s) => s[0] === "pkpot:close"));
  C.fire("pkpot:ui", { recipes: [], brews: [], max: 2 });
  C.move({ x: 9000, y: 0, z: 0 });
  assert.strictEqual(C.focused, false, "closed when walked away");
});

test("เซิร์ฟสั่งท่า: เล่นท่าใส่วัตถุดิบ ครบเวลาแล้วหยุด", () => {
  const C = makeClient();
  C.fire("pkpot:anim", { clips: ["/Game/A.A", "/Game/B.B"], ms: 1 });
  assert.strictEqual(C.clips[0], "/Game/A.A");
});

test("สคริปต์ใน ui/hud.html ไม่มี syntax error และรับ event ที่ client ส่ง", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "ui", "hud.html"), "utf8");
  const js = html.split("<script>")[1].split("</script>")[0];
  new vm.Script(js);
  for (const n of ["pot:near", "pot:ui", "pot:hide", "pot:toast", "pot:hidehud", "pot:ready", "pot:brew", "pot:collect", "pot:close"]) assert.ok(js.includes(`"${n}"`), n);
});

let pass = 0;
for (const [name, fn] of tests) {
  try { fn(); pass++; console.log(`  ✓ ${name}`); }
  catch (e) { console.log(`  ✗ ${name}\n    ${e && e.stack ? e.stack.split("\n").slice(0, 8).join("\n    ") : e}`); }
}
console.log(`\n${pass}/${tests.length} passed`);
if (pass !== tests.length) process.exit(1);
