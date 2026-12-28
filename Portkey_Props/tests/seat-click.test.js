// จำลองเครื่องผู้เล่น: นั่งด้วยคลิกขวา (client/seats.js) · รัน: node --test tests/seat-click.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs"), path = require("path"), vm = require("vm");
const SRC = fs.readFileSync(path.join(__dirname, "..", "client", "seats.js"), "utf8");
const P = [{ id: "t1", group: "table", th: "กิน", path: "/a" }, { id: "t2", group: "table", th: "ดื่ม", path: "/b" }];
const seat = (id, x, y = 0) => ({ id, x, y, z: 0, yaw: 0, group: "table", pose: "t1" });

// ปุ่มจำลอง: เกมเห็นการกดเฉพาะตอนไม่ได้ถูกกัน
function client(opts = {}) {
  let now = 1e6;
  const ev = {}, web = {}, keys = {}, down = new Set(), swallowed = new Set(), timers = [], out = [], toGame = [], clips = [], notes = [];
  const c = { ev, out, toGame, swallowed, notes, clips, focus: false, last: null, set: null, look: 0, me: { x: 0, y: 0, z: 95 }, anchored: null };
  class D extends Date { static now() { return now; } }
  const ctx = {
    Date: D, console: { log() {}, warn: (...a) => notes.push(a.join(" ")), error: (...a) => notes.push(a.join(" ")) },
    setInterval: (f, ms) => { timers.push({ f, ms, at: now + ms }); }, setTimeout: (f, ms) => { timers.push({ f, once: true, at: now + ms }); }, clearTimeout() {},
    Events: { on: (n, f) => (ev[n] ||= []).push(f), emit() {}, emitServer: (n, d) => out.push([n, d]), listenerCount: () => 0 },
    Game: { notify: (t) => notes.push(t), setKeySwallowed: (k, v) => { if (opts.old) throw new Error("no"); v ? swallowed.add(k) : swallowed.delete(k); } },
    Key: { bind: (k, s, f) => { (keys[k + ":" + s] ||= []).push(f); }, isDown: (k) => !c.focus && down.has(k) },
    Web: { createView: () => 1, on: (v, n, f) => { web[n] = f; }, emit: (v, n, d) => { if (n === "seat:pts") c.last = JSON.parse(JSON.stringify(d)); else c.set = d; }, focusView: (v, on) => { c.focus = on; }, hideView() {}, showView() {}, destroyView() {} },
    LocalPlayer: { getPosition: () => c.me, anchor: (o) => { c.anchored = o; return true; }, getAnchor: () => c.anchored, releaseAnchor: () => { c.anchored = null; }, playClip: (p) => clips.push(p), stopEmote() {} },
    // กล้องจำลอง: x ของโลก 100 ซม. = 0.2 ของจอ · c.look = จุดที่มองอยู่
    Camera: { worldToScreen: (p) => { const x = 0.5 + (p.x - c.look) / 500; return x < 0 || x > 1 ? null : { x, y: 0.6 }; } },
    CombatEvents: { arm() {} },
  };
  vm.createContext(ctx); vm.runInContext(SRC, ctx);
  c.run = (ms) => { const end = now + ms; while (now < end) { now += 4; for (const t of [...timers]) if (now >= t.at) { if (t.once) timers.splice(timers.indexOf(t), 1); else t.at = now + t.ms; t.f(); } } };
  c.fire = (n, ...a) => (ev[n] || []).forEach((f) => f(...a));
  c.web = (n, d) => web[n](d === undefined ? null : d);
  c.press = (k) => { down.add(k); if (c.focus) return; if (!swallowed.has(k)) toGame.push(k + " down"); (keys[k + ":down"] || []).forEach((f) => f()); };
  c.release = (k) => { down.delete(k); if (c.focus) return; if (!swallowed.has(k)) toGame.push(k + " up"); (keys[k + ":up"] || []).forEach((f) => f()); };
  c.chat = (v) => { c.focus = v; };
  c.sits = () => out.filter((x) => x[0] === "pkprops:sit").map((x) => x[1].id);
  c.seats = (list, busy = []) => c.fire("pkprops:seats", JSON.stringify({ list, busy, poses: P, groups: [["table", "โต๊ะ"]], range: 150, barFadeSec: 5 }));
  c.run(3100);
  c.seats(opts.seats || [seat("a", -60), seat("b", 0), seat("c", 60), seat("far", 400)], opts.busy);
  c.run(300); c.web("seat:ready", { aspect: 16 / 9 }); c.run(50);
  return c;
}

test("ไม่กด = ไม่มีเพชร · กดค้าง = เพชรเฉพาะที่นั่งว่างในระยะ · หันแล้วเปลี่ยนจุด", () => {
  const c = client({ busy: ["c"] });
  assert.deepEqual([c.last.pts, c.last.on, c.last.mode], [[], null, "idle"]);
  c.press("mouse2"); c.run(30);
  assert.deepEqual(c.last.pts.map((p) => p.id), ["a", "b"]);
  assert.deepEqual([c.last.on, c.last.mode], ["b", "hold"]);
  c.look = -60; c.run(30);
  assert.equal(c.last.on, "a");
  c.release("mouse2"); c.run(30); assert.deepEqual(c.last.pts.map((p) => p.id), ["a"], "เลือกแล้วเหลือจุดเดียว");
  c.web("seat:close"); c.run(700); assert.deepEqual(c.last.pts, []);
  c.me = { x: 2000, y: 0, z: 95 }; c.run(400);
  assert.deepEqual(c.last.pts, []);
  assert.equal(c.swallowed.size, 0);
});
test("คลิกขวาค้าง → หัน → ปล่อย → คลิกนั่ง: ได้จุดที่เลือก และเกมไม่เห็นคลิกเลย", () => {
  const c = client();
  c.press("mouse2"); c.run(100);
  assert.equal(c.last.mode, "hold");
  c.look = 60; c.run(300); c.release("mouse2"); c.run(50);
  assert.deepEqual([c.last.on, c.last.mode, c.focus], ["c", "menu", true]);
  assert.deepEqual(c.sits(), []);
  c.web("seat:pick"); assert.equal(c.focus, false);
  assert.deepEqual(c.sits(), ["c"]);
  c.press("mouse1"); c.run(50); c.release("mouse1");          // คลิกรัวหลังเมนูปิด
  assert.deepEqual(c.toGame, []);
  c.fire("pkprops:sitok", JSON.stringify({ ...seat("c", 60) })); c.run(700);
  assert.deepEqual(c.clips, ["/a"]);
  assert.equal(c.swallowed.size, 0, "นั่งแล้วคืนปุ่มให้เกมทั้งหมด");
  assert.deepEqual(c.last.pts, []);
  c.press("right"); c.release("right");
  assert.deepEqual(c.clips, ["/a", "/b"]);
  c.press("e"); c.release("e");
  assert.equal(c.out.at(-1)[0], "pkprops:stand");
});
test("E ไม่นั่งแล้ว", () => { const c = client(); c.press("e"); c.run(100); assert.deepEqual(c.sits(), []); });
test("ปล่อยตรงที่ไม่มีเพชร / ปิดเมนู = ไม่นั่ง คืนเมาส์", () => {
  const c = client();
  c.press("mouse2"); c.run(50); c.look = 900; c.run(50); c.release("mouse2"); c.run(50);
  assert.equal(c.focus, false);
  c.look = 0; c.run(50); c.press("mouse2"); c.run(20); c.release("mouse2"); assert.equal(c.focus, true);
  c.web("seat:close"); assert.equal(c.focus, false);
  c.run(700); assert.deepEqual([...c.swallowed], ["mouse2"]); assert.deepEqual(c.sits(), []);
});
test("เล็งคาถาก่อนแล้วหันมาเจอที่นั่ง: เกมได้ทั้งกดและปล่อย ไม่ค้างท่าเล็ง ไม่ขึ้นเมนู", () => {
  const c = client(); c.look = 900; c.run(50);
  c.press("mouse2"); c.run(50); c.look = 0; c.run(100);
  assert.equal(c.swallowed.has("mouse2"), false);
  c.release("mouse2"); c.run(50);
  assert.deepEqual(c.toGame, ["mouse2 down", "mouse2 up"]);
  assert.equal(c.focus, false);
  assert.equal(c.swallowed.has("mouse2"), true);
});
test("ร่ายคาถา / โดนตี = พัก 10 วิ · Lumos Revelio ไม่พัก · โดนคนอื่นไม่พัก", () => {
  const c = client(), ready = () => c.swallowed.has("mouse2");
  c.fire("localSpellCast", "/x/DA_Lumos"); c.fire("localSpellCast", "Revelio"); c.fire("damageReceived", 5, "n", 3, false); c.run(50);
  assert.equal(ready(), true);
  c.fire("localSpellCast", "/x/DA_Stupefy"); c.run(50); assert.equal(ready(), false);
  c.press("mouse2"); c.run(50); assert.equal(c.last.pts.length, 0); c.release("mouse2"); assert.equal(c.toGame.length, 2);
  c.run(10100); assert.equal(ready(), true);
  c.fire("damageReceived", 5, "me", 0, true); c.run(50); assert.equal(ready(), false);
});
test("ที่นั่งถูกแย่งตอนเมนูขึ้น / มีหน้าต่างอื่นเปิด = เมนูปิดเอง คืนเมาส์", () => {
  const c = client();
  const open = () => { c.press("mouse2"); c.run(20); c.release("mouse2"); assert.equal(c.focus, true); };
  open(); c.seats([seat("a", -60), seat("b", 0)], ["b"]); c.run(50); assert.equal(c.focus, false);
  c.seats([seat("a", -60), seat("b", 0)]); c.run(300); open();
  c.fire("portkey:uiOpen", true); c.run(50); assert.equal(c.focus, false); assert.equal(c.last.pts.length, 0);
  c.fire("portkey:uiOpen", false); c.run(50); assert.equal(c.swallowed.has("mouse2"), true);
});
test("เปิดแชทตอนกดค้าง (ไม่มีสัญญาณปล่อย) = ยกเลิก ไม่ค้าง", () => {
  const c = client(); c.press("mouse2"); c.run(50); c.chat(true); c.release("mouse2"); c.run(400); c.chat(false); c.run(50);
  assert.equal(c.last.mode, "idle"); assert.deepEqual(c.sits(), []);
});
test("เก้าอี้พิธี (lock): ไม่มีเพชร E ลุกไม่ได้ · เกมเก่ากันปุ่มไม่ได้ = ไม่พัง", () => {
  const c = client(); c.fire("pkprops:sitok", JSON.stringify({ ...seat("b", 0), lock: true })); c.run(100);
  assert.deepEqual(c.last.pts, []); c.press("e"); assert.ok(!c.out.some((x) => x[0] === "pkprops:stand"));
  const o = client({ old: true }); o.press("mouse2"); o.run(50); o.release("mouse2"); assert.equal(o.focus, false);
});
test("/seatcheck ตอบสถานะจริง", () => {
  const c = client(); c.fire("pkprops:seatcheck", "{}");
  const d = c.out.at(-1)[1]; assert.deepEqual([d.all, d.near, d.rangeCm, d.swallow], [4, 3, 150, true]); assert.match(d.why, /พร้อม/);
});
