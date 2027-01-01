// เทสป้าย F ตัวกลาง sixski-hud v3.12.0 (เซิร์ฟจำลอง): node sixski-hud/test/fprompt.test.js
const fs = require("fs"), os = require("os"), path = require("path"), vm = require("vm"), assert = require("assert");
const SRC = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8");
function makeWorld(dataDir, opts = {}) {
  const handlers = {}, exportsReg = {}, pages = {}, refreshed = [];
  const admin = {
    can: () => opts.can !== false,
    registerPage: (def) => { pages[def.id] = def; return true; },
    unregisterPage: (id) => { delete pages[id]; },
    refreshPage: (id) => refreshed.push(id),
  };
  const ctx = {
    require, __dirname: path.join(__dirname, "..", "server"), process, JSON, Math, Number, String, Object, Array, Date, Map, Set, Error,
    console: { log: () => {}, warn: () => {}, error: () => {} },
    setInterval: () => 0, clearInterval: () => {}, setTimeout: () => 0, clearTimeout: () => {},
    Events: { on: (n, fn) => { (handlers[n] = handlers[n] || []).push(fn); }, onClient: (n, fn) => { (handlers[`c:${n}`] = handlers[`c:${n}`] || []).push(fn); } },
    Exports: { register: (name, api) => { exportsReg[name] = api; }, get: (res) => (res === "sixski-admin" ? admin : null) },
    PlayerManager: { getAll: () => [] },
  };
  ctx.globalThis = ctx; ctx.__SXHUD_DATA_DIR = dataDir;
  vm.createContext(ctx); vm.runInContext(SRC, ctx, { filename: "server/main.js" });
  return { fp: () => exportsReg.api.fprompt, pages, refreshed, emit: (ev, name) => (handlers[ev] || []).forEach((h) => h(name)), dataDir };
}
const tests = [], test = (n, f) => tests.push([n, f]);
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "sxfp-"));
const admin = { id: 1, nickname: "Admin" };
const FARM_LOOK = { style: "bar", hex: "#4ade80", ringSz: 1.4, ringW: 3, bg: "gold", bgImage: "", scale: 1.3 };

test("ลงทะเบียนครั้งแรก = จำค่าเดิมของระบบ (หน้าตาไม่เปลี่ยน) · หน้าตาแรกกลายเป็นค่ากลาง", () => {
  const w = makeWorld(tmp());
  const c = w.fp().register("Portkey_Farm.plant", { name: "ฟาร์ม · ปลูก", res: "Portkey_Farm", key: "e", text: "ปลูก", zCm: 60, rangeM: 2, look: FARM_LOOK });
  assert.deepStrictEqual([c.key, c.text, c.zCm, c.rangeM], ["e", "ปลูก", 60, 2]);
  assert.strictEqual(c.look.style, "bar"); assert.strictEqual(c.look.hex, "#4ade80"); assert.strictEqual(c.look.scale, 1.3);
  // ค่าที่ตรงค่ากลางไม่ต้องจำ (rangeM 2 = ค่ากลาง)
  const st = w.pages.fprompt.state();
  assert.deepStrictEqual(st.list[0].own, { key: "e", text: "ปลูก", zCm: 60 });
  // ระบบที่ 2 ไม่ทับหน้าตาที่ตั้งแล้ว
  w.fp().register("Portkey_Dormitory.reg", { name: "หอพัก", res: "Portkey_Dormitory", key: "f", look: { style: "ring", hex: "#ffffff" } });
  assert.strictEqual(w.fp().cfg("Portkey_Dormitory.reg").look.style, "bar");
  assert.strictEqual(w.fp().cfg("Portkey_Dormitory.reg").key, "f");
});
test("v3.14.0 เครื่องผู้เล่นขอค่า = ได้หน้าตาและค่าของทุกระบบ", () => {
  const w = makeWorld(tmp()), got = [];
  w.fp().register("A.x", { name: "A", res: "A", key: "e", text: "เปิด {ชื่อ}", rangeM: 4 });
  w.emit("c:sxhud:fpHello", { id: 1, isConnected: () => true, emit: (n, d) => got.push([n, JSON.parse(d)]) });
  assert.strictEqual(got[0][0], "sxhud:fp");
  const c = got[0][1].sys["A.x"]; assert.deepStrictEqual([c.key, c.text, c.zCm, c.rangeM], ["e", "เปิด {ชื่อ}", 45, 4]);
});
test("ลงทะเบียนซ้ำ (เปิด resource ใหม่) ไม่ทับค่าที่แอดมินตั้ง", () => {
  const w = makeWorld(tmp());
  w.fp().register("A.x", { name: "A", res: "A", key: "e" });
  w.pages.fprompt.act(admin, "saveSys", { id: "A.x", v: { key: "g", text: "กดเลย", zCm: "", rangeM: 5 } });
  const c = w.fp().register("A.x", { name: "A", res: "A", key: "e" });
  assert.deepStrictEqual([c.key, c.text, c.rangeM, c.zCm], ["g", "กดเลย", 5, 45]);
});
test("ช่องว่าง = ใช้ค่ากลาง · แก้ค่ากลางแล้วระบบที่ไม่ได้ตั้งเปลี่ยนตาม + แจ้ง onChange", () => {
  const w = makeWorld(tmp()); const got = [];
  w.fp().register("A.x", { name: "A", res: "A", onChange: (c) => got.push(["A", c.key]) });
  w.fp().register("B.y", { name: "B", res: "B", key: "q", onChange: (c) => got.push(["B", c.key]) });
  const r = w.pages.fprompt.act(admin, "saveDef", { look: { style: "ring", hex: "#ABCDEF", bg: "nope" }, def: { key: "R", text: "<b>x</b>", zCm: 9999, rangeM: 3 } });
  assert.ok(typeof r === "string", JSON.stringify(r));
  const a = w.fp().cfg("A.x"), b = w.fp().cfg("B.y");
  assert.deepStrictEqual([a.key, a.text, a.zCm, a.rangeM, a.look.hex, a.look.bg], ["r", "bx/b", 1000, 3, "#abcdef", "game"]);
  assert.strictEqual(b.key, "q");
  assert.deepStrictEqual(got.map((x) => x[0]).sort(), ["A", "B"]);
  // ↺ ใช้ค่ากลาง
  w.pages.fprompt.act(admin, "resetSys", { id: "B.y" });
  assert.strictEqual(w.fp().cfg("B.y").key, "r");
});
test("บันทึกลงไฟล์ · เปิดเซิร์ฟใหม่ยังอยู่ · รายการระบบยังอยู่แม้ resource ยังไม่เปิด", () => {
  const dir = tmp(); const w = makeWorld(dir);
  w.fp().register("A.x", { name: "A", res: "A", key: "e" });
  w.pages.fprompt.act(admin, "saveSys", { id: "A.x", v: { key: "t" } });
  const w2 = makeWorld(dir);
  assert.strictEqual(w2.fp().cfg("A.x").key, "t");
  const st = w2.pages.fprompt.state();
  assert.strictEqual(st.list.length, 1); assert.strictEqual(st.list[0].on, false);
  assert.ok(st.clash["A.x"], "ปุ่ม T ชนกับปุ่มของเกม");
  // ระบบที่ไม่ได้เปิด ลบออกจากรายการได้
  w2.pages.fprompt.act(admin, "forget", { id: "A.x" });
  assert.strictEqual(w2.pages.fprompt.state().list.length, 0);
});
test("resource ที่ปิด = ไม่อยู่ในรายการที่เปิด · ระบบที่เปิดอยู่ลบไม่ได้", () => {
  const w = makeWorld(tmp());
  w.fp().register("A.x", { name: "A", res: "A" });
  const e = w.pages.fprompt.act(admin, "forget", { id: "A.x" }); assert.ok(e && e.error);
  w.emit("resourceStop", "A");
  assert.strictEqual(w.pages.fprompt.state().list[0].on, false);
});
test("ไม่มีสิทธิ์ = แก้ไม่ได้ · หน้า ป้าย F ลงทะเบียนในเมนู", () => {
  const w = makeWorld(tmp(), { can: false });
  assert.ok(w.pages.fprompt, "มีหน้า ป้าย F"); assert.strictEqual(w.pages.fprompt.name, "ป้าย F");
  const r = w.pages.fprompt.act(admin, "saveDef", { def: { key: "g" } });
  assert.ok(r && r.error);
});
let fail = 0;
for (const [name, fn] of tests) { try { fn(); console.log(`ok   - ${name}`); } catch (e) { fail++; console.log(`FAIL - ${name}\n       ${e.message}`); } }
console.log(`\n${tests.length - fail}/${tests.length} passed`);
process.exit(fail ? 1 : 0);
