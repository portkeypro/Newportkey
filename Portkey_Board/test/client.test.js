// เทสจำลองเครื่องผู้เล่น: node test/client.test.js (ไม่ต้องเข้าเกม)
"use strict";
const assert = require("node:assert"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const on = new Map(), web = new Map(), views = new Map(), server = [], local = []; let vid = 0, tick = null, keyF = null, now = 1e6;
const g = {
  console: { warn() {}, log() {} }, Math, JSON, Number, String, Array, Object, Date: { now: () => now }, setInterval: (f) => { tick = f; }, 
  Events: { on: (n, f) => { if (!on.has(n)) on.set(n, []); on.get(n).push(f); }, emit: (n, d) => local.push([n, d]), emitServer: (n, d) => server.push([n, d]), listenerCount: () => 0 },
  Web: { createView: (u, o) => { views.set(++vid, { u, o, got: [] }); return vid; }, destroyView: (i) => views.delete(i), focusView() {}, emit: (i, e, d) => views.get(i).got.push([e, d]), on: (i, e, f) => web.set(`${i}|${e}`, f), getScreenSize: () => ({ width: 1920, height: 1080 }) },
  LocalPlayer: { pos: { x: 0, y: 0, z: 100 }, getPosition() { return this.pos; } }, Key: { bind: (k, d, f) => { keyF = f; } }, Game: { notify() {} },
  // กล้องมองไปทาง +X
  Camera: { worldToScreen: (p) => { const x = p.x - (g.LocalPlayer.pos.x - 300); return x < 10 ? null : { x: 0.5 + p.y / x / 2, y: 0.5 - ((p.z - 150) / x) * 0.89 }; } },
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../client/main.js"), "utf8"), g);
const fire = (n, d) => (on.get(n) || []).forEach((f) => f(typeof d === "string" ? d : JSON.stringify(d)));
const page = (i, e, d) => web.get(`${i}|${e}`)(d === undefined ? null : JSON.stringify(d));
const state = () => { now += 16; tick(); return views.get(1).got.at(-1)[1]; };
let n = 0; const ok = (_, f) => { f(); n++; };
page(1, "ov:ready");
const spot = { id: "b1", scope: "slytherin", x: 500, y: 0, z: 140, yaw: 0, see: 400, use: 200 };
fire("pkboard:spots", { boards: [spot], unread: { slytherin: true }, edit: "" });
ok("ไกลกว่า 4 เมตร ไม่เห็น ? และกด F ไม่ได้", () => { const s = state(); assert.equal(s.marks.length, 0); assert.equal(s.prompt, false); keyF(); assert(!server.some((x) => x[0] === "pkboard:use")); });
ok("ใน 4 เมตรเห็น ? แต่ยังกด F ไม่ได้", () => { g.LocalPlayer.pos = { x: 150, y: 0, z: 100 }; const s = state(); assert.equal(s.marks.length, 1); assert.equal(s.prompt, false); });
ok("ใกล้ 2 เมตร ขึ้นป้าย F และกดได้ · ? ใหญ่ขึ้น", () => { const h = state().marks[0].h; g.LocalPlayer.pos = { x: 350, y: 0, z: 100 }; const s = state(); assert.equal(s.prompt, true); assert(s.marks[0].h > h); });
ok("อ่านแล้วไม่มี ? แต่ยังกด F ได้", () => { fire("pkboard:unread", { slytherin: false }); const s = state(); assert.equal(s.marks.length, 0); assert.equal(s.prompt, true); fire("pkboard:unread", { slytherin: true }); });
ok("หลังบอร์ดหรือคนละชั้น ไม่เห็น", () => { g.LocalPlayer.pos = { x: 650, y: 0, z: 100 }; assert.equal(state().marks.length, 0); g.LocalPlayer.pos = { x: 350, y: 0, z: 600 }; const s = state(); assert.equal(s.marks.length + s.prompt, 0); });
ok("แอดมินกำลังเลื่อน เห็นแม้อยู่ไกล", () => { fire("pkboard:spots", { boards: [spot], unread: {}, edit: "b1" }); g.LocalPlayer.pos = { x: -300, y: 0, z: 100 }; assert.equal(state().marks.length, 1); fire("pkboard:spots", { boards: [spot], unread: { slytherin: true }, edit: "" }); });
ok("ของอื่นที่ใกล้กว่าได้ปุ่ม F ก่อน", () => { g.LocalPlayer.pos = { x: 350, y: 0, z: 100 }; fire("portkey:fClaim", { res: "Portkey_X", d: 20 }); assert.equal(state().prompt, false); now += 300; assert.equal(state().prompt, true); });
ok("เมนูอื่นเปิดหรือกด H ซ่อน HUD", () => { on.get("portkey:uiOpen")[0](true); assert.equal(state().prompt, false); keyF(); assert(!server.some((x) => x[0] === "pkboard:use")); on.get("portkey:uiOpen")[0](false); on.get("portkey:hudHide")[0](true); assert.equal(state().marks.length, 0); on.get("portkey:hudHide")[0](false); });
ok("กด F เปิดหน้า ส่งข้อมูลหลังหน้าพร้อม และปิดคืนปุ่ม", () => {
  state(); keyF(); assert.equal(server.at(-1)[1].id, "b1"); now += 500;
  fire("pkboard:open", { scope: "slytherin", notes: [] }); const v = views.get(2); assert.equal(v.got.length, 0); fire("pkboard:img", { id: "x" }); page(2, "b:ready"); assert.deepEqual(v.got.map((x) => x[0]), ["b:data", "b:img"]);
  assert.equal(state().marks.length, 0); page(2, "b:post", { title: "x", days: 1 }); assert.equal(server.at(-1)[0], "pkboard:post"); assert.equal(server.at(-1)[1].title, "x");
  page(2, "b:close"); assert(!views.has(2)); assert.equal(server.at(-1)[0], "pkboard:close"); assert.deepEqual(local.filter((x) => x[0] === "portkey:uiOpen").map((x) => x[1]), [true, false]); assert.equal(state().prompt, true);
});
ok("v1.5.0 📍 เสียงที่แอดมินเลือกถึงหน้าบอร์ด · หน้าขอให้เกมเล่นเสียงของเกม", () => {
  fire("pkboard:snds", { flip: "wwise:ui_page_Play" }); now += 500; state(); keyF(); fire("pkboard:open", { scope: "slytherin", notes: [] });
  const id = [...views.keys()].pop(), v = views.get(id); page(id, "b:ready"); assert.deepEqual(v.got.map((x) => x[0]).slice(0, 2), ["b:snds", "b:data"]); assert.deepEqual(v.got[0][1], { flip: "wwise:ui_page_Play" });
  page(id, "b:gsnd", { ev: "wwise:ui_page_Play", k: "flip", sec: 3 }); const g = local.filter((x) => x[0] === "portkey:gsnd").pop(); assert.ok(g && JSON.parse(g[1]).ev === "wwise:ui_page_Play");
  page(id, "b:close");
});
ok("ไฟล์ที่ประกาศใช้มีครบ", () => { const root = path.join(__dirname, ".."), h = ["ui/board.html", "ui/overlay.html"].map((f) => fs.readFileSync(path.join(root, f), "utf8")).join("\n"); for (const m of h.matchAll(/["'`]((?:img|fonts|sfx)\/[\w.-]+)["'`]/g)) assert(fs.existsSync(path.join(root, "ui", m[1])), m[1]); for (const s of ["gryffindor", "slytherin", "ravenclaw", "hufflepuff", "common"]) for (const k of ["board", "emblem"]) assert(fs.existsSync(path.join(root, `ui/img/${k}-${s}.webp`))); });
// ---- หน้าแอดมิน ----
{
  const acts = [], asks = [], els = { "bd-pick": { value: "common" }, "bd-see-b1": { value: "5" } }; let def, dock = false;
  const esc = (x) => String(x).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const ctx = { setInterval() {}, Date, Math, Number, String, document: { getElementById: (k) => els[k] || null, body: { classList: { toggle: (c, v) => { dock = v; }, remove() { dock = false; } } } },
    window: { SX: { S: { page: "board" }, esc, act: (i, t, d) => acts.push(JSON.parse(JSON.stringify([i, t, d || {}]))), askText: (...a) => asks.push(a), renderAll() {}, registerPage: (i, d) => { def = d; } } } };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../ui/admin-page.js"), "utf8"), ctx);
  const click = (d) => def.click({ target: { closest: () => ({ dataset: d }) } });
  const X = { scopes: [["slytherin", "สลิธีริน"], ["common", "HOGWARTS"]], edit: "", maxPins: 2, boards: [{ id: "b1", scope: "slytherin", see: 4, use: 2, away: null }], notes: [{ id: "n1", scope: "slytherin", title: "<img onerror=x>", text: "<b>", name: "<i>", at: now, exp: now + 1e9, pin: true }], log: [{ t: now, act: "adminDel", scope: "common", title: "", text: "<u>", img: true, by: "แอดมิน", owner: "x" }] };
  ok("หน้าแอดมิน: ทุกแท็บวาดได้ ข้อความผู้เล่นไม่กลายเป็นโค้ด ปุ่มส่งคำสั่งถูก", () => {
    assert.match(def.render(), /กำลังโหลด/); def.data(X);
    assert.match(def.render(), /ตั้งตรงนี้/); click({ bd: "add" }); assert.deepEqual(acts.at(-1), ["board", "add", { scope: "common" }]);
    click({ bd: "range", w: "see", id: "b1" }); assert.deepEqual(acts.at(-1)[2], { id: "b1", which: "see", m: 5 });
    click({ bd: "rangeHere", w: "use", id: "b1" }); assert.equal(acts.at(-1)[2].here, true);
    for (const t of ["notes", "log"]) { click({ bd: "tab", v: t }); assert(!/<img onerror|<i>|<u>/.test(def.render())); }
    click({ bd: "noteDel", id: "n1", name: "x" }); assert.equal(acts.at(-1)[1], "range"); asks[0][3](); assert.equal(acts.at(-1)[1], "noteDel");
    X.edit = "b1"; assert.match(def.render(), /เลื่อน \? ให้อยู่กลางบอร์ด/); assert.equal(dock, true); click({ bd: "nudge", dir: "l", id: "b1" }); assert.deepEqual(acts.at(-1)[2], { id: "b1", dir: "l", cm: 10 });
    X.edit = ""; def.render(); assert.equal(dock, false);
  });
}
process.stdout.write(`client.test: ${n} ผ่านทั้งหมด\n`);
