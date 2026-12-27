// เทส Portkey_Mounts/client/main.js กับ Broom / FlyingMount / GroundMount จำลอง
// รัน: node Portkey_Mounts/test/client.test.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const SRC = fs.readFileSync(path.join(__dirname, "..", "client", "main.js"), "utf8");
const J = (v) => JSON.parse(JSON.stringify(v));

function mountApi(opts = {}) {
  const m = { calls: [], mounted: false, equipped: null, settleAfter: opts.settleAfter ?? 1, mountCalls: 0,
    equip(id) { this.calls.push(["equip", id]); this.equipped = id; return true; },
    mount() { this.calls.push(["mount"]); this.mountCalls++; if (opts.never) return false; if (this.mountCalls >= this.settleAfter) this.mounted = true; return true; },
    dismount(graceful) { this.calls.push(["dismount", !!graceful]); if (opts.noGraceful && graceful) return false; this.mounted = false; return true; },
    isMounted() { return this.mounted; }, canMount() { return opts.canMount ?? true; }, isEquipped() { return !!this.equipped; }, summoning() { return false; },
    state() { return { mountSettled: this.mounted }; } };
  return m;
}
function makeClient(opts = {}) {
  const handlers = {}, intervals = [], toServer = [], notes = [], wheel = [];
  const keys = {}, down = new Set(), swallowed = new Set(), views = [], webOn = {}, webSent = [], timeouts = [];
  const A = { Broom: mountApi(opts.broom), FlyingMount: mountApi(opts.fly), GroundMount: mountApi(opts.ground) };
  const ctx = {
    JSON, Number, String, Object, Array, Math,
    console: { log() {}, warn() {} },
    setInterval: (fn) => { intervals.push(fn); return intervals.length; }, clearInterval: (i) => { intervals[i - 1] = null; },
    Events: { on: (n, fn) => { handlers[n] = fn; }, emitServer: (n, d) => toServer.push([n, d]) },
    Game: { notify: (t) => notes.push(t), setToolWheelEnabled: (on) => wheel.push(on), setKeySwallowed: (k, on) => (on ? swallowed.add(k) : swallowed.delete(k)) },
    setTimeout: (fn) => { timeouts.push(fn); return timeouts.length; },
    Key: { bind: (k, st, h) => { keys[k] = { st, h }; }, unbind: (k) => { delete keys[k]; }, isDown: (k) => down.has(k) },
    Web: { createView: (url, o) => { views.push({ url, o }); return views.length; }, destroyView: (id) => { views[id - 1].gone = true; },
      on: (id, ev, fn) => { webOn[`${id}:${ev}`] = fn; }, emit: (id, ev, d) => webSent.push([id, ev, J(d)]) },
    ...(opts.noFly ? { Broom: A.Broom, GroundMount: A.GroundMount } : A),
  };
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx);
  const fire = (n, d) => handlers[n](JSON.stringify(d));
  const tick = (n = 1) => { for (let k = 0; k < n; k++) intervals.forEach((fn) => fn && fn()); };
  const press = (k, state) => { if (state === "down") down.add(k); else down.delete(k); const b = keys[k]; if (b && (b.st === "both" || b.st === state)) b.h(k, state); };
  return { A, fire, tick, toServer, notes, wheel, handlers, keys, press, swallowed, views, webOn, webSent, timeouts, down };
}

let pass = 0, fail = 0;
function test(name, fn) { try { fn(); pass++; console.log(`  ✓ ${name}`); } catch (e) { fail++; console.log(`  ✗ ${name}\n    ${e.stack.split("\n").slice(0, 4).join("\n    ")}`); } }
console.log("Portkey_Mounts client");

test("ขี่ฮิปโปกริฟฟ์: equip + mount แล้วแจ้งเมื่อขึ้นแล้ว", () => {
  const c = makeClient();
  c.fire("pkmount:ride", { id: "HippogriffMount", kind: "fly", name: "ฮิปโปกริฟฟ์" });
  c.tick(2);
  assert.deepStrictEqual(J(c.A.FlyingMount.calls), [["equip", "HippogriffMount"], ["equip", "HippogriffMount"], ["mount"]]);
  assert.strictEqual(c.notes[0], "ขี่ฮิปโปกริฟฟ์แล้ว · ใช้ไอเทมอีกครั้งเพื่อลง");
});

test("กำลังขี่อยู่ ใช้อีกครั้ง = ลง (ลงแบบปกติ)", () => {
  const c = makeClient();
  c.A.Broom.mounted = true;
  c.fire("pkmount:ride", { id: "HippogriffMount", kind: "fly", name: "ฮิปโปกริฟฟ์" });
  assert.deepStrictEqual(J(c.A.Broom.calls), [["dismount", true]]);
  assert.deepStrictEqual(c.A.FlyingMount.calls, []);
  assert.strictEqual(c.notes[0], "ลงจากพาหนะแล้ว");
});

test("ลงแบบปกติไม่ได้ = ลงทันที", () => {
  const c = makeClient({ ground: { noGraceful: true } });
  c.A.GroundMount.mounted = true;
  c.fire("pkmount:ride", { id: "GraphornMount", kind: "ground" });
  assert.deepStrictEqual(J(c.A.GroundMount.calls), [["dismount", true], ["dismount", false]]);
});

test("ที่นี่ขี่ไม่ได้ (canMount false) = แจ้ง + ส่งเหตุผลให้เซิร์ฟ", () => {
  const c = makeClient({ fly: { canMount: false } });
  c.fire("pkmount:ride", { id: "HippogriffMount", kind: "fly" });
  assert.strictEqual(c.notes[0], "ขี่พาหนะตรงนี้ไม่ได้ ลองไปที่โล่ง ๆ");
  assert.deepStrictEqual(J(c.toServer), [["pkmount:fail", { id: "HippogriffMount", reason: "canMount false" }]]);
});

test("เรียกไม่ขึ้น 8 วิ = เลิกลอง + บอกว่าต้องมี DLC (ตัวที่ต้องมี)", () => {
  const c = makeClient({ fly: { never: true } });
  c.fire("pkmount:ride", { id: "ThestralMount", kind: "fly", name: "เทสตรัล" });
  c.tick(20);
  assert.strictEqual(c.notes[0], "เรียกเทสตรัลไม่ขึ้น (ตัวนี้ต้องมี DLC ของเกม)");
  assert.deepStrictEqual(J(c.toServer), [["pkmount:fail", { id: "ThestralMount", reason: "mount timeout" }]]);
  const n = c.A.FlyingMount.mountCalls; c.tick(5);
  assert.strictEqual(c.A.FlyingMount.mountCalls, n, "หยุดลองแล้ว");
});

test("ไม่มี API ของพาหนะชนิดนั้น = แจ้ง ไม่พัง", () => {
  const c = makeClient({ noFly: true });
  c.fire("pkmount:ride", { id: "HippogriffMount", kind: "fly" });
  assert.strictEqual(c.notes[0], "เซิร์ฟนี้ยังเรียกพาหนะแบบนี้ไม่ได้");
});

test("เข้าเขตห้ามขี่: ลง + ปิดวงล้อ · ออกเขต: เปิดวงล้อ", () => {
  const c = makeClient();
  c.A.FlyingMount.mounted = true;
  c.fire("pkmount:zone", { in: true, name: "Castle" });
  assert.strictEqual(c.A.FlyingMount.mounted, false);
  assert.deepStrictEqual(c.wheel, [false]);
  assert.strictEqual(c.notes[0], 'เขต "Castle" ห้ามขี่พาหนะ · ลงจากพาหนะแล้ว');
  c.fire("pkmount:zone", { in: false, name: "Castle" });
  assert.deepStrictEqual(c.wheel, [false, true]);
});

test("revoke: ลงเฉพาะชนิดนั้น", () => {
  const c = makeClient();
  c.A.Broom.mounted = true;
  c.fire("pkmount:revoke", { kind: "fly", why: "item" });
  assert.strictEqual(c.A.Broom.mounted, true);
  c.fire("pkmount:revoke", { kind: "broom", why: "item" });
  assert.strictEqual(c.A.Broom.mounted, false);
  assert.strictEqual(c.notes[0], "ไม่มีไอเทมพาหนะแล้ว ลงจากพาหนะ");
});

test("/checkmount: ตอบสถานะกลับเซิร์ฟ · ปิด resource คืนวงล้อ", () => {
  const c = makeClient();
  c.A.Broom.mounted = true;
  c.fire("pkmount:zone", { in: true, name: "X" });
  c.fire("pkmount:check", {});
  assert.deepStrictEqual(J(c.toServer[0]), ["pkmount:state", { broom: false, fly: false, ground: false, canMount: true, wheel: false }]);
  c.handlers.resourceStop("Portkey_Mounts");
  assert.deepStrictEqual(c.wheel, [false, true]);
});


// ---------------- v1.1.0 ปุ่มลัด Tab+2 / Tab+3 ----------------
test("กด Tab ค้าง: ขอข้อมูลช่อง · เปิดหน้าช่อง (ไม่แย่งเมาส์) · กลืนปุ่ม 1 / 2 / 3 · ปล่อยแล้วคืน", () => {
  const c = makeClient();
  c.press("tab", "down");
  assert.deepStrictEqual(J(c.toServer), [["pkmount:slots", {}]]);
  assert.strictEqual(c.views.length, 1);
  assert.strictEqual(c.views[0].url, "fw://resources/Portkey_Mounts/ui/quick.html");
  assert.strictEqual(c.views[0].o.focus, false);
  assert.deepStrictEqual([...c.swallowed].sort(), ["1", "2", "3"]);
  c.webOn["1:mq:ready"]();
  c.fire("pkmount:slots", { animal: { has: true, name: "A" }, broom: { has: false, name: "B" } });
  assert.deepStrictEqual(c.webSent.pop(), [1, "mq:data", { show: true, slots: { animal: { has: true, name: "A" }, broom: { has: false, name: "B" } }, riding: {} }]);
  c.press("tab", "up");
  assert.deepStrictEqual([...c.swallowed], []);
  assert.strictEqual(c.webSent.pop()[2].show, false);
  c.press("tab", "down");
  assert.strictEqual(c.views.length, 1, "เปิดหน้าเดิมซ้ำ ไม่สร้างใหม่");
});

test("Tab+2 = ขอขี่สัตว์ · Tab+3 = ขอขี่ไม้กวาด · กด 2 เฉย ๆ = ไม่ทำอะไร (ให้เกมร่ายเวท)", () => {
  const c = makeClient();
  c.press("2", "down");
  assert.deepStrictEqual(c.toServer, []);
  c.press("tab", "down");
  c.press("2", "down"); c.press("2", "up");
  c.press("3", "down");
  assert.deepStrictEqual(J(c.toServer.slice(1)), [["pkmount:quick", { slot: "animal" }], ["pkmount:quick", { slot: "broom" }]]);
});

test("กำลังขี่อยู่ กด Tab+2 / Tab+3 = ลง ไม่ขอขี่ใหม่ · ช่องที่ขี่อยู่เรืองทอง", () => {
  const c = makeClient();
  c.A.FlyingMount.mounted = true;
  c.press("tab", "down");
  c.webOn["1:mq:ready"]();
  assert.deepStrictEqual(c.webSent.pop()[2].riding, { animal: true });
  c.press("3", "down");
  assert.strictEqual(c.A.FlyingMount.mounted, false);
  assert.deepStrictEqual(J(c.toServer), [["pkmount:slots", {}]]);
  assert.strictEqual(c.notes[0], "ลงจากพาหนะแล้ว");
});

test("ปิด resource: เลิกกลืนปุ่ม · ปิดหน้าช่อง · ถอดปุ่ม", () => {
  const c = makeClient();
  c.press("tab", "down");
  c.handlers.resourceStop("Portkey_Mounts");
  assert.deepStrictEqual([...c.swallowed], []);
  assert.strictEqual(c.views[0].gone, true);
  assert.strictEqual(c.keys.tab, undefined);
});


// ---------------- v1.2.0 หน้าเลือกพาหนะ ----------------
test("Tab+1 = เปิดหน้าเลือก (แย่งเมาส์) · ส่งรายการให้หน้า · Esc / ปิด = ปิดหน้า", () => {
  const c = makeClient();
  c.press("tab", "down"); c.press("1", "down");
  const v = c.views.find((x) => x.url.endsWith("/picker.html"));
  assert.ok(v && v.o.focus === true);
  const id = c.views.indexOf(v) + 1;
  assert.deepStrictEqual(J(c.toServer.pop()), ["pkmount:pickerOpen", {}]);
  c.webOn[`${id}:mq:ready`]();
  c.fire("pkmount:picker", { open: true, broom: [{ itemId: "mount_broom" }], animal: [], fav: [] });
  assert.deepStrictEqual(c.webSent.pop(), [id, "mq:list", { tab: "broom", open: true, broom: [{ itemId: "mount_broom" }], animal: [], fav: [] }]);
  c.webOn[`${id}:mq:close`]();
  assert.strictEqual(v.gone, true);
});
test("/mounts เปิดแท็บสัตว์ · คลิกตอนไม่ได้ขี่ = ขอขี่ทันที · ขี่อยู่ = ลงก่อนแล้วค่อยขอ", () => {
  const c = makeClient();
  c.fire("pkmount:pickerKey", { tab: "animal" });
  let id = c.views.length;
  c.webOn[`${id}:mq:ready`]();
  c.fire("pkmount:picker", { broom: [], animal: [], fav: [] });
  assert.strictEqual(c.webSent.pop()[2].tab, "animal");
  c.webOn[`${id}:mq:pick`](JSON.stringify({ itemId: "mount_graphorn" }));   // หน้าเว็บส่งเป็นข้อความ JSON
  assert.deepStrictEqual(J(c.toServer.pop()), ["pkmount:pick", { itemId: "mount_graphorn" }]);
  c.A.Broom.mounted = true;
  c.fire("pkmount:pickerKey", { tab: "broom" });
  id = c.views.length;
  c.webOn[`${id}:mq:tab`](JSON.stringify({ tab: "fav" }));
  c.webOn[`${id}:mq:ready`](); c.fire("pkmount:picker", { broom: [], animal: [], fav: [] });
  assert.strictEqual(c.webSent.pop()[2].tab, "fav", "จำแท็บที่กดในหน้า");
  c.webOn[`${id}:mq:fav`](JSON.stringify({ itemId: "mount_broom", on: true }));
  assert.deepStrictEqual(J(c.toServer.pop()), ["pkmount:fav", { itemId: "mount_broom", on: true }]);
  c.webOn[`${id}:mq:pick`](JSON.stringify({ itemId: "game:BroomEmberDash" }));
  assert.strictEqual(c.A.Broom.mounted, false);
  assert.notDeepStrictEqual(J(c.toServer[c.toServer.length - 1]), ["pkmount:pick", { itemId: "game:BroomEmberDash" }]);
  c.timeouts.forEach((fn) => fn());
  assert.deepStrictEqual(J(c.toServer.pop()), ["pkmount:pick", { itemId: "game:BroomEmberDash" }]);
});

test("v1.4.2 Tab ค้าง (เปิดหน้าเลือก / แชท) = ปล่อยปุ่ม 1 2 3 คืนให้เกม", () => {
  const c = makeClient();
  c.press("tab", "down");
  assert.ok(c.swallowed.has("1") && c.swallowed.has("2"));
  c.press("1", "down");   // Tab+1 เปิดหน้าเลือก (หน้าเว็บแย่งปุ่ม ไม่ได้ยินตอนปล่อย Tab)
  assert.strictEqual(c.swallowed.size, 0, "เปิดหน้าเลือก = ปล่อยเลย");
  const d = makeClient();
  d.press("tab", "down");
  d.tick();
  assert.ok(d.swallowed.has("3"), "ยังกด Tab อยู่ = ยังกันปุ่ม");
  d.down.delete("tab");   // ปล่อย Tab ตอนแชทเปิด: ไม่มี "up" มา แต่ Key.isDown = false
  d.tick();
  assert.strictEqual(d.swallowed.size, 0, "รอบเช็กปล่อยปุ่มคืนเอง");
});

test("v1.4.2 สลับพาหนะตอนลงจอดนาน = รอลงเสร็จก่อนค่อยขอขึ้นตัวใหม่", () => {
  const c = makeClient({ broom: { noGraceful: false } });
  c.A.Broom.mounted = true;
  c.A.Broom.dismount = function (g) { this.calls.push(["dismount", !!g]); return true; };   // ลงจอดยังไม่เสร็จ
  c.fire("pkmount:pickerKey", { tab: "broom" });
  const id = c.views.length;
  c.webOn[`${id}:mq:pick`](JSON.stringify({ itemId: "game:BroomEmberDash" }));
  c.timeouts.shift()();
  assert.ok(!c.toServer.some(([n]) => n === "pkmount:pick"), "ยังขี่อยู่ = ยังไม่ขอ");
  c.A.Broom.mounted = false;
  while (c.timeouts.length) c.timeouts.shift()();
  assert.deepStrictEqual(J(c.toServer.filter(([n]) => n === "pkmount:pick")), [["pkmount:pick", { itemId: "game:BroomEmberDash" }]]);
});


console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
