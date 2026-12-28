// เทสจำลองฝั่งผู้เล่น Portkey_Potion/client/main.js + เช็กสคริปต์ใน ui/hud.html
// รัน: node Portkey_Potion/test/client.test.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const SRC = fs.readFileSync(path.join(__dirname, "..", "client", "main.js"), "utf8");

function makeClient() {
  const ev = {}, web = {}, toServer = [], toWeb = [], keys = {}, timeouts = [], intervals = [], clips = [], local = [];
  let focused = null, pos = { x: 0, y: 0, z: 0 }, cam = () => null;
  const ctx = {
    JSON, Math, Number, String, Object, Array, Date, console: { warn: () => {}, error: () => {}, log: () => {} },
    setTimeout: (fn) => { timeouts.push(fn); return timeouts.length; }, clearTimeout: () => {},
    setInterval: (fn) => { intervals.push(fn); return intervals.length; },
    Events: { on: (n, f) => { (ev[n] = ev[n] || []).push(f); }, emitServer: (n, d) => toServer.push([n, JSON.parse(d)]), emit: (n, d) => local.push([n, d]) },
    Web: { createView: () => 5, on: (id, n, f) => { web[n] = f; }, emit: (id, n, d) => toWeb.push([n, d]), focusView: (id, v) => { focused = v; }, destroyView: () => {} },
    Key: { bind: (k, s, f) => { keys[k] = f; }, unbind: (k) => { delete keys[k]; } },
    Camera: { worldToScreen: (p) => cam(p) },
    LocalPlayer: { getPosition: () => pos, playClip: (c) => clips.push(c), stopEmote: () => clips.push("stop") },
  };
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx);
  timeouts.shift()(); // start()
  const C = {
    ctx, ev, web, toServer, toWeb, keys, clips, local, get focused() { return focused; },
    fire: (n, d) => { for (const f of ev[n] || []) f(typeof d === "string" ? d : JSON.stringify(d)); },
    scan: () => intervals[0](),
    tags: () => intervals[1](), setCam: (f) => { cam = f; },
    move: (p) => { pos = p; intervals[0](); },
    flushTimers: () => { while (timeouts.length) timeouts.shift()(); },
    lastWeb: (n) => { const x = toWeb.filter((w) => w[0] === n); return x.length ? x[x.length - 1][1] : null; },
  };
  web["pot:ready"]();
  return C;
}
const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test("v1.8.0 ปรุงสำเร็จ เซิร์ฟสั่งปิด: ท่าใส่วัตถุดิบเล่นจนจบ · ปิดแบบเงียบ · ป้ายเหนือหม้อฉายลงจอ (ใกล้เห็น ไกลไม่เห็น · ซ่อนตอนเปิดการ์ด)", () => {
  const ST = { list: [{ id: "st1", name: "Lab", x: 100, y: 0, z: 0, r: 350 }], key: "f", anims: { enter: "/Game/E.E", loop: "/Game/L.L", exit: "/Game/X.X", enterMs: 1, exitMs: 1 } };
  const C = makeClient();
  C.fire("pkpot:stations", ST); C.move({ x: 0, y: 0, z: 0 });
  C.fire("pkpot:ui", { recipes: [], brews: [], max: 2 }); C.flushTimers();
  C.fire("pkpot:anim", { clips: ["/Game/Add.Add"], ms: 1, back: true });
  C.fire("pkpot:close", { brewed: true });
  assert.ok(C.toWeb.some((w) => w[0] === "pot:quiet"), "quiet close");
  assert.ok(C.toWeb.some((w) => w[0] === "pot:hide"));
  assert.strictEqual(C.clips[C.clips.length - 1], "/Game/Add.Add", "add not cut");
  assert.strictEqual(C.focused, false);
  C.flushTimers();
  assert.ok(C.clips.slice(C.clips.indexOf("/Game/Add.Add")).includes("/Game/X.X"), "exit after add");
  assert.ok(!C.toServer.some((x) => x[0] === "pkpot:close"), "server already knows");
  // ป้าย: ใกล้ (≤ 15 ม.) ฉายลงจอ · ไกลไม่ส่ง · หลังกล้อง (null) ไม่ส่ง · เปิดการ์ด = ซ่อน
  C.setCam((p) => (p.y > 100 ? null : { x: 0.5, y: 0.4 }));
  const it = { label: "ยาวิกเกนเวลด์", who: "Mira", left: 30, total: 60 };
  C.fire("pkpot:tags", { range: 1500, list: [{ st: "st1", x: 100, y: 0, z: 170, items: [it] }, { st: "st2", x: 9000, y: 0, z: 0, items: [it] }, { st: "st3", x: 200, y: 500, z: 0, items: [it] }] });
  let T = C.lastWeb("pot:tags");
  assert.strictEqual(JSON.stringify(T.list.map((x) => x.st)), "[\"st1\"]");
  assert.strictEqual(T.list[0].x, 0.5); assert.strictEqual(T.list[0].items[0].who, "Mira");
  C.fire("pkpot:ui", { recipes: [], brews: [], max: 2 });
  C.tags();
  assert.strictEqual(C.lastWeb("pot:tags").list.length, 0, "hidden while card open");
  const n = C.toWeb.filter((w) => w[0] === "pot:tags").length;
  C.web["pot:close"](); C.move({ x: 9000, y: 9000, z: 0 }); C.tags(); C.tags();
  assert.strictEqual(C.toWeb.filter((w) => w[0] === "pot:tags").length, n, "nothing to show = no spam");
});

test("v1.15.0 วัดพื้นให้เซิร์ฟ: ปกติได้ความสูง · ชัน/น้ำ/ไม่โหลด = null · น้ำตื้นใช้ได้เฉพาะปลิง", () => {
  const C = makeClient(), up = { x: 0, y: 0, z: 1 };
  C.ctx.World = { lineTrace: (a, b, o) => {
    if (a.x === 1) return { location: { z: 12.4 }, normal: up, objectType: "worldStatic" };
    if (a.x === 2) return { location: { z: 0 }, normal: { x: 0.9, y: 0, z: 0.4 }, objectType: "worldStatic" };
    if (a.x === 3) return o.objectTypes.includes("shallowWater") ? { location: { z: 0 }, normal: up, objectType: "shallowWater" } : { location: { z: -30 }, normal: up, objectType: "worldStatic" };
    if (a.x === 4) throw new Error("bad");
    return null;
  } };
  const ask = (wet) => { C.fire("pkpot:fgask", { id: "a", x: 1, y: 0, z: 0, wet, pts: [[1, 0], [2, 0], [3, 0], [4, 0], [5, 0]] }); return C.toServer[C.toServer.length - 1]; };
  assert.strictEqual(JSON.stringify(ask(false)), JSON.stringify(["pkpot:fgpts", { id: "a", c: 12, z: [12, null, null, null, null] }]));
  assert.strictEqual(ask(true)[1].z[2], -30);
});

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
  for (const n of ["pot:near", "pot:ui", "pot:hide", "pot:toast", "pot:hidehud", "pot:ready", "pot:brew", "pot:collect", "pot:close", "pot:cancel", "pot:pos"]) assert.ok(js.includes(`"${n}"`), n);
});

// v1.6.0 หน้าโต๊ะปรุงยาแบบใหม่ เทสด้วย Chromium จริงใน test/ui.test.js

test("v1.6.0 F ระหว่างเปิดหน้า = ไม่ปิด (หน้าเว็บใช้ F ปรุงยา) · ยกเลิก/ตำแหน่ง ส่งต่อเซิร์ฟ", () => {
  const C = makeClient();
  C.fire("pkpot:stations", { list: [{ id: "st1", name: "Lab", x: 100, y: 0, z: 0, r: 350 }], key: "f" });
  C.move({ x: 0, y: 0, z: 0 });
  C.fire("pkpot:ui", { recipes: [], brews: [], max: 2 });
  C.keys.f();
  assert.strictEqual(C.focused, true, "still open");
  assert.ok(!C.toServer.some((s) => s[0] === "pkpot:close"));
  C.web["pot:cancel"](JSON.stringify({ i: 1 }));
  C.web["pot:pos"](JSON.stringify({ x: 0.3, y: 0.6 }));
  C.web["pot:pos"](JSON.stringify({ reset: true }));
  assert.ok(C.toServer.some((s) => s[0] === "pkpot:cancel" && s[1].i === 1));
  assert.ok(C.toServer.some((s) => s[0] === "pkpot:pos" && s[1].x === 0.3 && s[1].y === 0.6));
  assert.ok(C.toServer.some((s) => s[0] === "pkpot:pos" && s[1].reset === true));
  C.web["pot:close"]();
  assert.strictEqual(C.focused, false);
});

test("v1.1.0 ท่าที่โต๊ะ: เปิดหน้า = เข้าโต๊ะ → คนหม้อ · ใส่วัตถุดิบแล้วกลับมาคน · ปิด = ออกจากโต๊ะ → หยุด", () => {
  const C = makeClient();
  C.fire("pkpot:stations", { list: [{ id: "st1", name: "Lab", x: 100, y: 0, z: 0, r: 350 }], key: "f", anims: { enter: "/Game/E.E", loop: "/Game/L.L", exit: "/Game/X.X", enterMs: 1, exitMs: 1 } });
  C.move({ x: 0, y: 0, z: 0 });
  C.fire("pkpot:ui", { recipes: [], brews: [], max: 2 });
  assert.strictEqual(C.clips[C.clips.length - 1], "/Game/E.E");
  C.flushTimers();
  assert.strictEqual(C.clips[C.clips.length - 1], "/Game/L.L");
  C.fire("pkpot:anim", { clips: ["/Game/Add.Add"], ms: 1, back: true });
  assert.strictEqual(C.clips[C.clips.length - 1], "/Game/Add.Add");
  C.flushTimers(); C.flushTimers();
  assert.strictEqual(C.clips[C.clips.length - 1], "/Game/L.L", "back to stirring");
  C.web["pot:close"]();
  assert.strictEqual(C.clips[C.clips.length - 1], "/Game/X.X");
  C.flushTimers();
  assert.strictEqual(C.clips[C.clips.length - 1], "stop");
});

test("v1.5.1 ปิดหน้าต่างระหว่างใส่วัตถุดิบ: ท่าเล่นต่อจนจบแล้วค่อยออกจากโต๊ะ · เปิดใหม่ = กลับไปคน · เดินออกห่าง = ตัดทันที", () => {
  const ST = { list: [{ id: "st1", name: "Lab", x: 100, y: 0, z: 0, r: 350 }], key: "f", anims: { enter: "/Game/E.E", loop: "/Game/L.L", exit: "/Game/X.X", enterMs: 1, exitMs: 1 } };
  const last = (C) => C.clips[C.clips.length - 1];
  // 1) ปิดหน้าต่างระหว่างใส่วัตถุดิบ
  const C = makeClient();
  C.fire("pkpot:stations", ST); C.move({ x: 0, y: 0, z: 0 });
  C.fire("pkpot:ui", { recipes: [], brews: [], max: 2 }); C.flushTimers();
  C.fire("pkpot:anim", { clips: ["/Game/Add.Add"], ms: 1, back: true });
  C.web["pot:close"]();
  assert.strictEqual(last(C), "/Game/Add.Add", "add animation not cut on close");
  assert.ok(!C.clips.includes("/Game/X.X"), "no exit yet");
  assert.strictEqual(C.focused, false, "mouse released at once");
  C.flushTimers();
  assert.strictEqual(last(C), "stop", "exit played after add finished, then stop");
  assert.ok(C.clips.slice(C.clips.indexOf("/Game/Add.Add")).includes("/Game/X.X"), "exit after add");
  // 2) ปิดแล้วเปิดใหม่ระหว่างใส่วัตถุดิบ
  const D = makeClient();
  D.fire("pkpot:stations", ST); D.move({ x: 0, y: 0, z: 0 });
  D.fire("pkpot:ui", { recipes: [], brews: [], max: 2 }); D.flushTimers();
  D.fire("pkpot:anim", { clips: ["/Game/Add.Add"], ms: 1, back: true });
  D.web["pot:close"]();
  D.fire("pkpot:ui", { recipes: [], brews: [], max: 2 });
  assert.strictEqual(last(D), "/Game/Add.Add", "reopen does not restart enter");
  D.flushTimers();
  assert.strictEqual(last(D), "/Game/L.L", "back to stirring");
  assert.ok(!D.clips.slice(D.clips.indexOf("/Game/Add.Add")).includes("/Game/X.X"), "no exit");
  // 3) เดินออกห่างโต๊ะ = ตัดทันที
  const W = makeClient();
  W.fire("pkpot:stations", ST); W.move({ x: 0, y: 0, z: 0 });
  W.fire("pkpot:ui", { recipes: [], brews: [], max: 2 }); W.flushTimers();
  W.fire("pkpot:anim", { clips: ["/Game/Add.Add"], ms: 1, back: true });
  W.move({ x: 9000, y: 0, z: 0 });
  assert.strictEqual(last(W), "/Game/X.X", "walk away = exit now");
  W.flushTimers();
  assert.strictEqual(last(W), "stop");
  assert.strictEqual(W.clips.filter((c) => c === "/Game/Add.Add").length, 1, "add not replayed");
});

test("ไม่ได้ตั้งท่าเข้าโต๊ะ: เปิดหน้าแล้วคนหม้อเลย · ไม่มีท่าเลย = ไม่ยุ่งกับตัวละคร", () => {
  const C = makeClient();
  C.fire("pkpot:stations", { list: [{ id: "st1", name: "Lab", x: 100, y: 0, z: 0, r: 350 }], key: "f", anims: { enter: "", loop: "/Game/L.L", exit: "" } });
  C.move({ x: 0, y: 0, z: 0 });
  C.fire("pkpot:ui", { recipes: [], brews: [], max: 2 });
  assert.strictEqual(C.clips[C.clips.length - 1], "/Game/L.L");
  const C2 = makeClient();
  C2.fire("pkpot:stations", { list: [{ id: "st1", name: "Lab", x: 100, y: 0, z: 0, r: 350 }], key: "f", anims: { enter: "", loop: "", exit: "" } });
  C2.move({ x: 0, y: 0, z: 0 });
  C2.fire("pkpot:ui", { recipes: [], brews: [], max: 2 });
  C2.web["pot:close"]();
  assert.strictEqual(C2.clips.length, 0);
});

test("ui/admin-page.js ไม่มี syntax error และลงทะเบียนหน้า potion", () => {
  const js = fs.readFileSync(path.join(__dirname, "..", "ui", "admin-page.js"), "utf8");
  const reg = {};
  const ctx = { document: { addEventListener: () => {} }, window: { SX: { esc: (x) => String(x), act: () => {}, registerPage: (id, def) => { reg[id] = def; }, row: (...a) => a.join(""), sw: () => "", renderAll: () => {} } } };
  vm.createContext(ctx); vm.runInContext(js, ctx);
  assert.ok(reg.potion, "registered");
  assert.ok(reg.potion.render().includes("กำลังโหลด"));
  reg.potion.data({ bag: true, objApi: true, key: "F", radiusM: 2.5, maxBrews: 2, stations: [{ id: "st1", name: "Lab", model: "table", cauldron: "copper", parts: { cauldron: { on: true, z: 92, fwd: 0, side: 0, yaw: 0 }, rack: { on: false }, pipes: { on: false } }, d: 1, status: { table: "ok" } }],
    models: [["table", "t"], ["game", "g"]], cauldrons: [["copper", "c"]], parts: [["cauldron", "หม้อ"], ["rack", "ชั้นวาง"], ["pipes", "ท่อ"]], anims: [{ k: "loop", label: "l", path: "/Game/L.L", name: "L", isDef: true }], secs: { enterSec: 1, stirSec: 4, exitSec: 1, drinkSec: 2 }, search: { q: "x", list: [["/Game/A.A", "A"]], total: 1 } });
  assert.ok(reg.potion.render().includes("Lab"));
  const ev = (pp, ds) => ({ target: { closest: () => ({ dataset: { pp, ...(ds || {}) } }) } });
  reg.potion.click(ev("tab", { v: "pot" }));
  assert.ok(reg.potion.render().includes("ขยับ"), "pot tab");
  reg.potion.data({ bag: true, objApi: true, key: "F", radiusM: 2.5, maxBrews: 2,
    stations: [{ id: "st1", name: "Lab", model: "custom", modelName: "SM_Desk", cauldron: "platinum", game: false, parts: { cauldron: { on: true, z: 92, fwd: 0, side: 0, yaw: 0 }, rack: { on: false }, pipes: { on: false } }, d: 1, status: { table: "ok" } }],
    models: [["table", "ธรรมดา", "ธรรมดา"], ["dwiz1", "สายมืด ระดับ 1", "ห้องต้องประสงค์"], ["custom", "ค้นเอง", "ค้นเอง"]], cauldrons: [["platinum", "หม้อแพลทินัม", "ห้องต้องประสงค์"], ["none", "ไม่มีหม้อ", ""]],
    parts: [["cauldron", "หม้อ"]], anims: [{ k: "loop", label: "l", path: "/Game/L.L", name: "L", isDef: true }], secs: { enterSec: 1, stirSec: 4, exitSec: 1, drinkSec: 2 }, search: { q: "x", list: [["/Game/A.A", "A"]], total: 1 }, msearch: { q: "desk", list: [["/Game/X/SM_Desk.SM_Desk", "SM_Desk"]], total: 9 } });
  const h2 = reg.potion.render();
  assert.ok(h2.includes("สายมืด ระดับ 1") && h2.includes("ห้องต้องประสงค์") && h2.includes("🔍 SM_Desk") && h2.includes("ใช้เป็นหม้อ") && h2.includes("/Game/X/SM_Desk.SM_Desk"), "model chips + search");
  assert.ok(!h2.includes('data-v="custom"'), "custom not a chip");
  assert.ok(h2.includes("น้ำเดือดที่เราใส่เอง") && h2.includes("📦"), "boil row + SM icon");
  const acts = []; ctx.window.SX.act = (id, t, d) => acts.push([t, d]);
  reg.potion.click(ev("boil", { v: "on" })); acts.length = 0;
  reg.potion.click(ev("mdl", { v: "dwiz1" }));
  reg.potion.click(ev("muse", { k: "cauldronPath", p: "/Game/X/SM_Desk.SM_Desk" }));
  assert.strictEqual(JSON.stringify(acts), JSON.stringify([["stationEdit", { id: "st1", model: "dwiz1" }], ["stationEdit", { id: "st1", cauldronPath: "/Game/X/SM_Desk.SM_Desk" }]]));
  // v1.9.0 ตำแหน่งโต๊ะ: ปุ่มขยับ/หมุน/หันเข้าหาฉัน
  assert.ok(h2.includes("🪵 ตำแหน่งโต๊ะ") && h2.includes('data-pp="tmove"') && h2.includes('data-pp="tturn"') && h2.includes("หันหน้าเข้าหาฉัน"), "place rows");
  acts.length = 0;
  reg.potion.click(ev("tmove", { k: "fwd", v: "5" }));
  reg.potion.click(ev("tturn", { v: "-15" }));
  reg.potion.click(ev("tface"));
  assert.strictEqual(JSON.stringify(acts), JSON.stringify([["stationEdit", { id: "st1", move: { fwd: 5 } }], ["stationEdit", { id: "st1", turn: -15 }], ["stationEdit", { id: "st1", faceMe: true }]]));
  // v1.9.1 ปุ่ม 0.1 + ✎ พิมพ์ค่าเอง
  assert.ok(h2.includes('data-v="0.1"') && h2.includes('data-v="-0.1"') && h2.includes('data-pp="tmoveask"') && h2.includes('data-pp="tturnask"'), "0.1 + typed value buttons");
  let asked = null; ctx.window.SX.askText = (t, sub, cur, fn) => { asked = fn; }; ctx.window.SX.toast = () => {};
  acts.length = 0;
  reg.potion.click(ev("tmoveask", { k: "side", l: "ซ้าย/ขวา" })); asked("-0.3");
  reg.potion.click(ev("tturnask")); asked("2.5");
  reg.potion.click(ev("nudgeask", { k: "z", l: "สูง/ต่ำ" })); asked("0.2");
  assert.strictEqual(asked("abc"), false, "not a number");
  assert.strictEqual(JSON.stringify(acts), JSON.stringify([["stationEdit", { id: "st1", move: { side: -0.3 } }], ["stationEdit", { id: "st1", turn: 2.5 }], ["stationEdit", { id: "st1", part: "cauldron", nudge: { z: 0.2 } }]]));
  // v1.10.0 หลายหม้อต่อโต๊ะ
  reg.potion.data({ bag: true, objApi: true, key: "F", radiusM: 2.5, maxBrews: 2,
    stations: [{ id: "st1", name: "Lab", model: "table", cauldron: "copper", game: false, parts: { cauldron: { on: true, z: 92, fwd: 0, side: 0, yaw: 0 } }, pots: [{ n: 2, cauldron: "copper", name: "หม้อทองแดง", fwd: 0, side: 45, z: 92, yaw: 0, on: true }], potsMax: 4, d: 1, status: { table: "ok" } }],
    models: [["table", "t", "ธรรมดา"]], cauldrons: [["copper", "หม้อทองแดง", "ธรรมดา"], ["brass", "หม้อทองเหลือง", "ธรรมดา"], ["none", "ไม่มีหม้อ", ""]], parts: [["cauldron", "หม้อ"]],
    anims: [{ k: "loop", label: "l", path: "/Game/L.L", name: "L", isDef: true }], secs: { enterSec: 1, stirSec: 4, exitSec: 1, drinkSec: 2 }, search: { q: "x", list: [["/Game/A.A", "A"]], total: 1 } });
  const h3 = reg.potion.render();
  assert.ok(h3.includes("หม้อบนโต๊ะ (2/4)") && h3.includes('data-pp="padd"') && h3.includes('data-pp="pdel"') && h3.includes('data-v="pot2"'), "pots rows");
  acts.length = 0;
  reg.potion.click(ev("padd"));
  reg.potion.click(ev("part", { v: "pot2" }));
  const h4 = reg.potion.render();
  assert.ok(h4.includes("หม้อ 2"), "pot2 selected");
  reg.potion.click(ev("caul", { v: "brass" }));
  reg.potion.click(ev("nudge", { k: "z", v: "0.1" }));
  ctx.window.SX.askText = (t, sub, cur, fn) => { fn(); };
  reg.potion.click(ev("pdel", { v: "2" }));
  assert.strictEqual(JSON.stringify(acts), JSON.stringify([["stationEdit", { id: "st1", addPot: true }], ["stationEdit", { id: "st1", pot: 2, cauldron: "brass" }], ["stationEdit", { id: "st1", part: "pot2", nudge: { z: 0.1 } }], ["stationEdit", { id: "st1", delPot: 2 }]]));
  // v1.19.0 📜 สูตร = ไอเท็มที่ได้
  reg.potion.data({ bag: true, objApi: true, key: "F", radiusM: 2.5, maxBrews: 2, stations: [], models: [], cauldrons: [], parts: [], anims: [{ k: "loop", label: "l", path: "/Game/L.L", name: "L", isDef: true }], secs: {}, search: { q: "x", list: [["/Game/A.A", "A"]], total: 1 }, ingMax: 4, cmdApi: true,
    recipes: [{ id: "potion_007", item: "potion_007", label: "น้ำยาเพิ่มเลือด(เล็ก)", icon: "🧪", img: "", off: false, secs: 60, yield: 1, cat: "heal", gone: false, problem: "", cmds: [{ name: "ใช้", fx: "เลือด +30" }], noFx: false,
      ings: [{ id: "horklump", n: 1, label: "น้ำเห็ดฮอร์กลัมป์", icon: "🍄", item: "bait_horklump", bait: true, img: "/Portkey_Bag/ui/img/items/h.webp" }, { id: "dittany", n: 2, label: "ใบดิตทานี", icon: "🌿", item: "ing_dittany", img: "" }],
      def: { ings: "น้ำเห็ดฮอร์กลัมป์ ×1 · ใบดิตทานี ×1", secs: 60, yield: 1 }, changed: true },
      { id: "my_tonic", item: "my_tonic", label: "ยาบำรุง", icon: "💊", img: "", off: true, secs: 300, yield: 1, cat: "sp", gone: false, problem: "ยังไม่มีวัตถุดิบ", cmds: [], noFx: true, ings: [], def: null, changed: false }],
    bagCats: [["potioning", "วัตถุดิบปรุงยา", "🌿"], ["other", "อื่น ๆ", "📦"]], bagItems: [["food_apple", "แอปเปิล", "🍎", "", "other"], ["ing_dittany", "ใบดิตทานี", "🌿", "fw://resources/Portkey_Fishing/ui/img/d.webp", "potioning"], ["potion_007", "น้ำยาเพิ่มเลือด(เล็ก)", "🧪", "", "other"]] });
  reg.potion.click(ev("tab", { v: "recipe" }));
  const h5 = reg.potion.render();
  assert.ok(h5.includes("📜 สูตร") && h5.includes("น้ำเห็ดฮอร์กลัมป์ ×1") && h5.includes("ใบดิตทานี ×2") && h5.includes("ค่าเริ่มต้น:") && h5.includes("แอปเปิล") && h5.includes('data-pp-isel="1" data-search="1"') && h5.includes("<optgroup") && h5.includes("✓ ใบดิตทานี"), "recipe tab");
  assert.ok(h5.includes("เลือด +30") && h5.includes("ADMIN › กระเป๋า") && h5.includes('data-pp="rdel"') && h5.includes('data-pp="rnew"') && h5.includes('data-pp="rkind"'), "item effects + new/delete/category");
  assert.ok(!h5.includes('data-pp="rname"') && !h5.includes('data-k="heal"') && !h5.includes('data-pp="rcure"'), "old name/effect fields removed");
  acts.length = 0; ctx.window.SX.askText = (t, sub, cur, fn) => { asked = fn; };
  assert.strictEqual(reg.potion.change({ target: { dataset: { ppIsel: "1" }, value: "food_apple" } }), true);
  assert.strictEqual(reg.potion.change({ target: { dataset: {}, value: "x" } }), false);
  reg.potion.click(ev("rcat", { v: "potioning" }));
  const h6 = reg.potion.render();
  assert.ok(!h6.includes("<optgroup") && !h6.includes(">แอปเปิล (") && h6.includes("ใบดิตทานี (ing_dittany)"), "category filter");
  reg.potion.click(ev("rcat", { v: "" }));
  reg.potion.click(ev("ringn", { k: "dittany", v: "1" }));
  reg.potion.click(ev("ringask", { k: "horklump", v: "1", l: "x" })); asked("5");
  reg.potion.click(ev("rnum", { k: "secs" })); asked("30");
  reg.potion.click(ev("rkind", { v: "fight" }));
  reg.potion.click(ev("roff"));
  reg.potion.click(ev("rreset")); asked();
  // เปลี่ยนไอเท็มที่ได้
  reg.potion.click(ev("plink"));
  assert.ok(reg.potion.render().includes('data-pp-isel="potion"'), "item picker for output");
  reg.potion.change({ target: { dataset: { ppIsel: "potion" }, value: "food_apple" } });
  // ＋ สร้างสูตรใหม่
  reg.potion.click(ev("rnew"));
  const h7 = reg.potion.render();
  assert.ok(h7.includes('data-pp-isel="new"') && h7.includes("✓ น้ำยาเพิ่มเลือด(เล็ก)"), "create picker marks items that have a recipe");
  reg.potion.change({ target: { dataset: { ppIsel: "new" }, value: "food_apple" } });
  assert.ok(!reg.potion.render().includes('data-pp-isel="new"'), "picker closes after create");
  reg.potion.click(ev("rsel", { v: "my_tonic" }));
  const h8 = reg.potion.render();
  assert.ok(h8.includes("ยังปรุงไม่ได้") && h8.includes("ยังไม่มีผลตอนใช้") && !h8.includes("ค่าเริ่มต้น:"), "warnings for own recipe");
  reg.potion.click(ev("roff"));
  reg.potion.click(ev("rdel")); asked();
  assert.strictEqual(JSON.stringify(acts), JSON.stringify([["recipeEdit", { id: "potion_007", addItem: "food_apple" }], ["recipeEdit", { id: "potion_007", ing: "dittany", n: 1 }], ["recipeEdit", { id: "potion_007", ing: "horklump", n: 5 }],
    ["recipeEdit", { id: "potion_007", secs: 30 }], ["recipeEdit", { id: "potion_007", cat: "fight" }], ["recipeEdit", { id: "potion_007", off: true }], ["recipeEdit", { id: "potion_007", reset: true }],
    ["recipeEdit", { id: "potion_007", potion: "food_apple" }], ["recipeEdit", { create: "food_apple" }], ["recipeEdit", { id: "my_tonic", off: false }], ["recipeEdit", { id: "my_tonic", del: true }]]));
  reg.potion.click(ev("tab", { v: "anim" }));
  assert.ok(reg.potion.render().includes("/Game/A.A"), "anim tab");
  reg.potion.click(ev("tab", { v: "fx" }));
  assert.ok(reg.potion.render().includes("pp-warn"), "fx tab without data is safe");
  reg.potion.data({ bag: true, objApi: true, key: "F", radiusM: 2.5, maxBrews: 2, stations: [], models: [], cauldrons: [], parts: [], anims: [], secs: {}, search: { q: "", list: [], total: 0 },
    fx: { on: true, total: 3, boil: "/Game/VFX/NS_Boil.NS_Boil", boilName: "Boil", burst: "", burstName: "", boilZ: 30, boilScale: 1, repeatSec: 0, burstScale: 1, burstSec: 3, q: "", list: [["/Game/VFX/NS_Steam.NS_Steam", "Steam"]], near: "Lab" } });
  const h = reg.potion.render();
  assert.ok(h.includes("Boil") && h.includes("/Game/VFX/NS_Steam.NS_Steam"), "fx tab shows slots + results");
});

let pass = 0;
for (const [name, fn] of tests) {
  try { fn(); pass++; console.log(`  ✓ ${name}`); }
  catch (e) { console.log(`  ✗ ${name}\n    ${e && e.stack ? e.stack.split("\n").slice(0, 8).join("\n    ") : e}`); }
}
console.log(`\n${pass}/${tests.length} passed`);
if (pass !== tests.length) process.exit(1);
