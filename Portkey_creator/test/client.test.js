// เทสจำลองฝั่งผู้เล่น: node test/client.test.js
"use strict";
const assert = require("node:assert");
const path = require("node:path");

const errors = [];
console.error = (...a) => errors.push(a.join(" "));
const handlers = new Map(), toServer = [], views = new Map(), toView = [];
let nextView = 1;
global.Events = { on: (n, f) => handlers.set(n, f), emit() {}, emitServer: (n, d) => toServer.push([n, d]) };
global.Game = { notify() {}, lockControls(on) { Game.locked = on; } };
const keys = new Set();
global.Key = { isDown: (k) => keys.has(k) };
global.Web = {
  createView: (url) => { const id = nextView++; views.set(id, { url, on: new Map() }); return id; },
  on: (id, ev, fn) => views.get(id).on.set(ev, fn),
  emit: (id, ev, d) => toView.push([id, ev, d]),
  destroyView: (id) => views.delete(id),
};
const ui = (ev, d) => { const [id, v] = [...views.entries()].pop(); v.on.get(ev)(JSON.stringify(d || {})); return id; };
let active = false;
const sel = { hairStyle: "H1", hairColour: "C2", eyeColour: "E1", glassesStyle: "G0", someNewThing: "N1", presetFace: "P3", skin: "S1" };
const outside = { faceGear: "", facialHair: "", facialHairColor: "" };
const patches = [];
global.Creator = {
  getCapabilities: () => ({ session: true, schema: true, state: true, patch: true, pronoun: true }),
  setName(f, l) { Creator.name = [f, l]; },
  setVoice(v) { Creator.voice = v; }, previewVoice() { Creator.previewed = true; },
  isActive: () => active,
  begin: () => { active = true; return true; },
  cancel: () => { active = false; Creator.cancelled = true; },
  commit: () => { active = false; Creator.committed = true; return true; },
  getSchema: () => ({ categories: {
    hairStyle: { options: ["H0", "H1", "H2"] }, hairColour: { options: ["C0", "C1", "C2", "C3"] }, facialHair: { options: ["B1", "B2"] },
    eyeColour: { options: ["E0", "E1"] }, skin: { options: ["S0", "S1"] }, glasses: { options: ["GL1"] }, glassesStyle: { options: ["G0", "G1"] }, someNewThing: { options: ["N0", "N1"] }, presetFace: { options: ["P0", "P1", "P2", "P3"] }, empty: { options: [] },
  } }),
  getState: () => ({ selections: { ...sel }, ...outside, voice: { tone: 1, pitch: -1 } }),
  applyPatch: (p) => { patches.push(p); for (const [k, v] of Object.entries(p)) { if (k === "glasses") outside.faceGear = v; else if (k in outside) outside[k] = v; else sel[k] = v; } return 1; },
  exportLook: () => ({ version: 5, presets: { ...sel }, gear: [], pronoun: "witch" }),
};
global.CreatorPreview = { setCamera(c) { CreatorPreview.cam = c; }, restoreCamera() { CreatorPreview.restored = true; } };
global.World = { setLocalOverride(o) { World.o = o; }, clearLocalOverride() { World.o = null; } };
const anchors = [];
global.LocalPlayer = {
  getPosition: () => ({ x: 1, y: 2, z: 195 }), getRotation: () => ({ yaw: 45 }),
  anchor: (a) => { anchors.push(a); return true; }, releaseAnchor() { LocalPlayer.released = true; },
  stopPlayerInput() { LocalPlayer.stopped = true; }, restorePlayerInput() { LocalPlayer.stopped = false; },
};

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
require(path.join(__dirname, "..", "client", "main.js"));
const lastView = (ev) => [...toView].reverse().find((x) => x[1] === ev);

test("เห็นหน้าสร้างตัวละครของคนอื่น (Foundations) = บอกเซิร์ฟ", async () => {
  active = true;
  await wait(1100);
  assert.ok(toServer.some((x) => x[0] === "pkcreator:sawCreator"));
  active = false;
});

test("เปิด: begin + ล็อกตัว + กล้อง + เวลา + หน้าต่าง แบ่งหมวดเป็น I–VI และซ่อนหมวดที่แอดมินปิด", async () => {
  handlers.get("pkcreator:open")(JSON.stringify({ spot: { x: 5, y: 6, z: 7, yaw: 90 }, camera: { dist: 200, height: 45, pitch: -3, fov: 34 }, hour: 18, selfTime: true, clearWeather: true, hidden: ["glasses"], thai: true, thaiRequired: false, name: "Harry" }));
  assert.ok(active);
  assert.strictEqual(LocalPlayer.stopped, true);
  assert.deepStrictEqual(World.o, { hour: 18, minute: 0, weather: "Clear" });
  assert.strictEqual(CreatorPreview.cam, undefined, "camera waits for the window (like the barber)");
  const origPos = LocalPlayer.getPosition;
  LocalPlayer.getPosition = () => ({ x: 5, y: 6, z: 102 });   // วาร์ปถึงจุดแล้ว
  await wait(400);
  LocalPlayer.getPosition = origPos;
  assert.deepStrictEqual(anchors.pop(), { x: 5, y: 6, z: 7, yaw: 90 }, "anchor where we really stand after arriving");
  ui("ck:ready");
  assert.strictEqual(CreatorPreview.cam.dist, 200);
  ui("ck:cam", { shift: 37 });
  assert.strictEqual(CreatorPreview.cam.shift, 37, "page sends the side shift");
  const d = lastView("ck:data")[2];
  const tab = (id) => d.tabs.find((t) => t.id === id).sections.map((s) => s.key);
  assert.deepStrictEqual(d.tabs.map((t) => t.roman), ["I", "II", "III", "IV", "V", "VI"]);
  assert.ok(!d.tabs.some((t) => t.id === "makeup"), "v1.9.0 ไม่มีแถบแต่งหน้า");
  assert.strictEqual(d.height, 100); assert.strictEqual(d.undo, 0);
  assert.deepStrictEqual(tab("preset"), ["presetFace"]);
  assert.deepStrictEqual(tab("face"), ["skin"], "glasses hidden");
  assert.strictEqual(d.tabs.find((t) => t.id === "face").sections[0].color, true, "skin is a colour");
  assert.deepStrictEqual(tab("hair").sort(), ["facialHair", "hairColour", "hairStyle"]);
  assert.deepStrictEqual(tab("eyes"), ["eyeColour"]);
  assert.deepStrictEqual(tab("final"), ["someNewThing"]);
  const hc = d.tabs.find((t) => t.id === "hair").sections.find((s) => s.key === "hairColour");
  assert.strictEqual(hc.color, true); assert.strictEqual(hc.index, 2); assert.strictEqual(hc.count, 4);
  const fh = d.tabs.find((t) => t.id === "hair").sections.find((s) => s.key === "facialHair");
  assert.strictEqual(fh.count, 3); assert.strictEqual(fh.index, 0);
  assert.strictEqual(d.create, false);
  assert.deepStrictEqual(d.voice, { tone: 1, pitch: -1 });
});

test("เลือกตัวเลือก: หนวดช่องแรก = ไม่มี · หมวดที่ซ่อนแก้ไม่ได้ · เลขนอกช่วงไม่สน", () => {
  ui("ck:opt", { key: "facialHair", index: 2 });
  assert.deepStrictEqual(patches.pop(), { facialHair: "B2" });
  ui("ck:opt", { key: "facialHair", index: 0 });
  assert.deepStrictEqual(patches.pop(), { facialHair: "" });
  ui("ck:opt", { key: "glassesStyle", index: 1 });
  ui("ck:opt", { key: "hairStyle", index: 9 });
  ui("ck:opt", { key: "nope", index: 0 });
  assert.strictEqual(patches.length, 0);
});

test("ผู้เล่นเลื่อนเวลา / หมุนตัว / ซูม", () => {
  ui("ck:hour", { hour: 6 });
  assert.strictEqual(World.o.hour, 6);
  ui("ck:hour", { hour: 40 });
  assert.strictEqual(World.o.hour, 6);
  ui("ck:rotate", { yaw: 30 });
  assert.strictEqual(anchors.pop().yaw, 120);
  ui("ck:zoom", { d: -500 });
  assert.strictEqual(CreatorPreview.cam.dist, 80);
});

test("ตัวละครเดิม: หน้า VI มีเพศ (ดึงของเดิมมา) · ไม่ถ่ายรูปจากในเกม", () => {
  const d = lastView("ck:data")[2];
  assert.strictEqual(d.create, false);
  assert.strictEqual(d.pronoun, true);
  assert.strictEqual(d.currentPronoun, "witch");
  assert.ok(!views.size || !toView.some((x) => x[1] === "ck:thumb"));
});

test("Space / Ctrl (จากหน้าต่าง) ยกกล้องขึ้นลง มีขอบ · A D จากหน้าต่างหมุนตัว · พิมพ์อยู่ = ไม่ทำงาน", async () => {
  const h0 = CreatorPreview.cam.height;
  ui("ck:keys", { up: true }); await wait(100); ui("ck:keys", {});
  const h1 = CreatorPreview.cam.height;
  assert.ok(h1 > h0, `up ${h0} -> ${h1}`);
  ui("ck:keys", { down: true }); await wait(100); ui("ck:keys", {});
  assert.ok(CreatorPreview.cam.height < h1, "down");
  ui("ck:keys", { down: true }); await wait(2500); ui("ck:keys", {});
  assert.strictEqual(CreatorPreview.cam.height, 5, "low limit (waist)");
  anchors.length = 0;
  ui("ck:keys", { r: true }); await wait(100); ui("ck:keys", {});
  assert.ok(anchors.length > 0, "D turns");
  ui("ck:typing", { on: true });
  anchors.length = 0;
  ui("ck:keys", { up: true, r: true }); await wait(100);
  assert.strictEqual(CreatorPreview.cam.height, 5, "typing blocks keys");
  assert.strictEqual(anchors.length, 0);
  ui("ck:typing", { on: false });
  ui("ck:keys", { up: true }); await wait(60); ui("ck:keys", {});
  assert.ok(CreatorPreview.cam.height > 5);
});

test("/creatorcam: ตอบปุ่มล่าสุด / สถานะกล้อง · พังแล้วแจ้งเซิร์ฟครั้งเดียว", () => {
  ui("ck:keys", { up: true, k: "Space" }); ui("ck:keys", { k: "Space" });
  handlers.get("pkcreator:diag")("{}");
  const d = toServer.filter((x) => x[0] === "pkcreator:diag").pop()[1];
  assert.strictEqual(d.open, true); assert.strictEqual(d.lastKey, "Space"); assert.strictEqual(d.camOk, true); assert.ok(d.camCalls > 0);
  const set = CreatorPreview.setCamera;
  CreatorPreview.setCamera = () => { throw new Error("boom"); };
  ui("ck:zoom", { d: 20 }); ui("ck:zoom", { d: 20 });
  CreatorPreview.setCamera = set;
  const errs = toServer.filter((x) => x[0] === "pkcreator:clientError" && x[1].msg.includes("set camera failed"));
  assert.strictEqual(errs.length, 1, "reported once");
});

test("บันทึก: ส่งคำอ่านไทยไปเซิร์ฟ · เซิร์ฟสั่ง commit · ปิดแล้วคืนทุกอย่าง", () => {
  ui("ck:save", { thai: "แฮร์รี่", pronoun: "wizard" });
  assert.deepStrictEqual(toServer.pop(), ["pkcreator:save", { thai: "แฮร์รี่", pronoun: "wizard", needPronoun: true }]);
  handlers.get("pkcreator:commit")("{}");
  assert.ok(Creator.committed);
  handlers.get("pkcreator:close")("{}");
  assert.ok(!Creator.cancelled, "no cancel after commit");
  assert.ok(CreatorPreview.restored && LocalPlayer.released);
  assert.strictEqual(World.o, null);
  assert.strictEqual(LocalPlayer.stopped, false);
  assert.strictEqual(views.size, 0);
});

test("เปิดไม่ได้ (ArcaneMP เก่า): ขึ้น error และบอกเซิร์ฟ", () => {
  const caps = Creator.getCapabilities;
  Creator.getCapabilities = () => null;
  errors.length = 0;
  handlers.get("pkcreator:open")("{}");
  Creator.getCapabilities = caps;
  assert.ok(errors.some((e) => e.includes("Creator API missing")));
  assert.strictEqual(toServer.pop()[0], "pkcreator:openFailed");
});

test("ข้าม: บอกเซิร์ฟ · ปิด = cancel คืนหน้าตาเดิม", () => {
  handlers.get("pkcreator:open")(JSON.stringify({ hour: 12, hidden: [] }));
  ui("ck:ready");
  ui("ck:skip");
  assert.strictEqual(toServer.pop()[0], "pkcreator:skip");
  Creator.cancelled = false;
  handlers.get("pkcreator:close")("{}");
  assert.ok(Creator.cancelled);
});

test("สร้างตัวละครใหม่: หน้า VI มีชื่อ + แม่มด/พ่อมด · เสียง · commit ตั้งชื่อก่อน", () => {
  handlers.get("pkcreator:open")(JSON.stringify({ hour: 12, hidden: [], create: true }));
  ui("ck:ready");
  const d = lastView("ck:data")[2];
  assert.strictEqual(d.create, true); assert.strictEqual(d.pronoun, true);
  ui("ck:voice", { tone: 1, pitch: 5 });
  assert.deepStrictEqual(Creator.voice, { tone: 1, pitch: 2 }); assert.ok(Creator.previewed);
  ui("ck:save", { first: "Harry", last: "Potter", pronoun: "wizard", thai: "แฮร์รี่", birthDay: 31, birthMonth: 7, nationality: "British" });
  assert.deepStrictEqual(toServer.pop(), ["pkcreator:save", { thai: "แฮร์รี่", pronoun: "wizard", needPronoun: true, birthDay: 31, birthMonth: 7, nationality: "British", first: "Harry", last: "Potter" }]);
  Creator.committed = false;
  handlers.get("pkcreator:commit")(JSON.stringify({ first: "Harry", last: "Potter" }));
  assert.deepStrictEqual(Creator.name, ["Harry", "Potter"]);
  assert.ok(Creator.committed);
  handlers.get("pkcreator:close")("{}");
});

test("แอดมินตั้งจุด: ส่งตำแหน่งเท้าและทิศ", () => {
  handlers.get("pkcreator:where")("{}");
  assert.deepStrictEqual(toServer.pop(), ["pkcreator:where", { x: 1, y: 2, z: 100, yaw: 45 }]);
});

test("รีสกินตรงที่ยืน (ไม่มีจุด): ตรึงทันทีตรงที่ยืน · ปิดแล้วตกเกิน 3 ม. = ขอเซิร์ฟพากลับ", async () => {
  anchors.length = 0;
  handlers.get("pkcreator:open")(JSON.stringify({ spot: null, camera: { dist: 200, height: 45, pitch: -3, fov: 34 }, hour: 18, hidden: [], name: "Harry" }));
  assert.deepStrictEqual(anchors[0], { x: 1, y: 2, z: 100, yaw: 45 }, "anchor at once where we stand");
  handlers.get("pkcreator:close")("{}");
  const orig = LocalPlayer.getPosition;
  LocalPlayer.getPosition = () => ({ x: 1, y: 2, z: -500 });
  await wait(450);
  LocalPlayer.getPosition = orig;
  const f = toServer.filter((x) => x[0] === "pkcreator:fell");
  assert.strictEqual(f.length, 1);
  assert.deepStrictEqual(f[0][1], { x: 1, y: 2, z: 195, yaw: 45 });
});

test("ปิดแล้วยืนปกติ = ไม่ขอพากลับ", async () => {
  toServer.length = 0;
  handlers.get("pkcreator:open")(JSON.stringify({ spot: null, camera: { dist: 200, height: 45, pitch: -3, fov: 34 }, hour: 18, hidden: [], name: "Harry" }));
  handlers.get("pkcreator:close")("{}");
  await wait(450);
  assert.ok(!toServer.some((x) => x[0] === "pkcreator:fell"));
});

test("v1.3.0 ตัวละครใหม่ (letter): จดหมายขึ้นก่อน ยังไม่ begin · กด ✕ แล้วค่อยเปิดหน้าสร้างตัวละคร", () => {
  active = false;
  const before = views.size;
  handlers.get("pkcreator:open")(JSON.stringify({ hour: 12, hidden: [], create: true, letter: true }));
  const [lid, lv] = [...views.entries()].pop();
  assert.strictEqual(views.size, before + 1);
  assert.match(lv.url, /ui\/letter\.html$/);
  assert.strictEqual(active, false, "ยังไม่เปิด Creator ระหว่างอ่านจดหมาย");
  lv.on.get("lt:close")("{}");
  assert.ok(!views.has(lid), "ปิดหน้าจดหมายแล้ว");
  assert.strictEqual(active, true, "เปิดหน้าสร้างตัวละครต่อ");
  const [, cv] = [...views.entries()].pop();
  assert.match(cv.url, /ui\/creator\.html$/);
  lv.on.get("lt:close")("{}");   // กดซ้ำไม่เปิดซ้อน
  assert.strictEqual([...views.values()].filter((v) => /creator\.html$/.test(v.url)).length, 1);
  handlers.get("pkcreator:close")("{}");
});
test("v1.25.0 📍 เสียงที่แอดมินเลือกส่งให้หน้าจดหมายทางที่อยู่หน้า · หน้าขอให้เกมเล่นเสียงของเกม", () => {
  active = false;
  handlers.get("pkcreator:open")(JSON.stringify({ hour: 12, hidden: [], create: true, letter: true, snds: { flip: "wwise:ui_page_Play" } }));
  const [, lv] = [...views.entries()].pop();
  assert.match(lv.url, /ui\/letter\.html\?flip=wwise%3Aui_page_Play$/);
  assert.ok(lv.on.has("lt:gsnd")); lv.on.get("lt:gsnd")(JSON.stringify({ ev: "wwise:ui_page_Play", k: "flip", sec: 3 }));
  lv.on.get("lt:close")("{}"); handlers.get("pkcreator:close")("{}");
});
test("v1.3.0 ไม่มี letter (แอดมินสั่งแต่งตัวใหม่): เปิดหน้าสร้างตัวละครเลย", () => {
  handlers.get("pkcreator:open")(JSON.stringify({ hour: 12, hidden: [], name: "Harry" }));
  const [, v] = [...views.entries()].pop();
  assert.match(v.url, /creator\.html$/);
  assert.ok(![...views.values()].some((x) => /letter\.html$/.test(x.url)));
  handlers.get("pkcreator:close")("{}");
});
test("v1.3.0 เซิร์ฟสั่งปิดระหว่างอ่านจดหมาย: ปิดจดหมาย ไม่เปิดหน้าสร้าง", () => {
  active = false;
  handlers.get("pkcreator:open")(JSON.stringify({ hour: 12, hidden: [], create: true, letter: true }));
  handlers.get("pkcreator:close")("{}");
  assert.ok(![...views.values()].some((x) => /letter\.html$/.test(x.url)));
  assert.strictEqual(active, false);
});
test("v1.3.0 สร้างหน้าจดหมายไม่ได้: ข้ามไปหน้าสร้างตัวละครเลย (ไม่ค้าง)", () => {
  active = false;
  const orig = Web.createView;
  let n = 0;
  Web.createView = (url) => { if (/letter/.test(url)) { n++; throw new Error("no view"); } return orig(url); };
  handlers.get("pkcreator:open")(JSON.stringify({ hour: 12, hidden: [], create: true, letter: true }));
  Web.createView = orig;
  assert.strictEqual(n, 1);
  assert.strictEqual(active, true);
  handlers.get("pkcreator:close")("{}");
  errors.length = 0;
});

test("v1.3.1 ตรึงไม่ได้ครั้งเดียว = เลิกตรึง หมุนด้วย CreatorPreview.rotate · ปิดแล้วขอวางลงพื้น", async () => {
  const origAnchor = LocalPlayer.anchor;
  let tries = 0;
  LocalPlayer.anchor = () => { tries++; return false; };
  const rot = [];
  CreatorPreview.rotate = (d) => rot.push(d);
  toServer.length = 0;
  handlers.get("pkcreator:open")(JSON.stringify({ spot: null, camera: { dist: 200, height: 45, pitch: -3, fov: 34 }, hour: 18, hidden: [], name: "Harry" }));
  assert.strictEqual(tries, 1);
  ui("ck:rotate", { yaw: 30 });
  ui("ck:rotate", { yaw: 30 });
  assert.strictEqual(tries, 1, "ไม่ตรึงซ้ำ");
  assert.deepStrictEqual(rot, [30, 30]);
  handlers.get("pkcreator:close")("{}");
  const st = toServer.find((x) => x[0] === "pkcreator:settle");
  assert.ok(st, "ขอเซิร์ฟวางลงพื้น");
  assert.strictEqual(st[1].z, 195);
  LocalPlayer.anchor = origAnchor;
  delete CreatorPreview.rotate;
  await wait(50);
});

test("v1.3.2 สีผิว 47 แบบ: แยก สีผิว (1–24) / สีผิวมอด (25+) · สีแก้มอยู่ใต้สีผิวมอด · ปิดกลุ่มสีแก้มได้", async () => {
  const origSchema = Creator.getSchema, origState = Creator.getState;
  const skins = Array.from({ length: 47 }, (_, i) => "SK" + i);
  Creator.getSchema = () => ({ categories: { faceShape: { options: ["F0", "F1"] }, skin: { options: skins }, marking1: { options: ["M0", "M1"] }, glasses: { options: ["GL1"] } } });
  Creator.getState = () => ({ selections: { skin: "SK30", faceShape: "F1", marking1: "M1" }, faceGear: "" });
  const openNoSpot = (hidden) => { handlers.get("pkcreator:open")(JSON.stringify({ spot: null, camera: { dist: 200, height: 45, pitch: -3, fov: 34 }, hour: 18, hidden, name: "Harry" })); ui("ck:ready"); return lastView("ck:data")[2]; };
  let d = openNoSpot([]);
  const face = d.tabs.find((t) => t.id === "face").sections;
  assert.deepStrictEqual(face.map((x) => x.th), ["รูปหน้า", "สีผิว", "สีผิวมอด", "สีแก้ม", "แว่นตา"]);
  assert.strictEqual(face[1].to, 23); assert.strictEqual(face[1].from, undefined);
  assert.strictEqual(face[2].from, 24); assert.strictEqual(face[2].key, "skin"); assert.strictEqual(face[2].index, 30);
  assert.ok(!d.tabs.find((t) => t.id === "skin").sections.some((x) => x.key === "marking1"), "ไม่อยู่หน้า IV แล้ว");
  handlers.get("pkcreator:close")("{}");
  d = openNoSpot(["cheek"]);
  assert.ok(!d.tabs.find((t) => t.id === "face").sections.some((x) => x.key === "marking1"), "แอดมินปิดสีแก้มได้");
  handlers.get("pkcreator:close")("{}");
  Creator.getSchema = () => ({ categories: { skin: { options: skins.slice(0, 20) } } });
  d = openNoSpot([]);
  assert.deepStrictEqual(d.tabs.find((t) => t.id === "face").sections.map((x) => x.th), ["สีผิว"], "ไม่มีมอด = หมวดเดียว");
  handlers.get("pkcreator:close")("{}");
  Creator.getSchema = origSchema; Creator.getState = origState;
  await wait(50);
});

test("v1.3.2 รูปการ์ดแผลเป็น / ลวดลาย: ช่อง 5→รูป 9, 6→5, 7→6, 8→7, 9→8 · ช่องอื่นรูปเดิม", () => {
  const html = require("node:fs").readFileSync(path.join(__dirname, "..", "ui", "creator.html"), "utf8");
  const pick = (re) => html.match(re)[0];
  const code = [pick(/const IMG = .*;/), pick(/const IMG_ORDER = .*;/), pick(/function imgFor\(sec, i\) .*\n/)].join("\n");
  const imgFor = new Function(code + "; return imgFor;")();
  const got = Array.from({ length: 10 }, (_, i) => imgFor({ key: "marking2" }, i).match(/(\d+)\.png/)[1]);
  assert.deepStrictEqual(got, ["01", "02", "03", "04", "09", "05", "06", "07", "08", "10"]);
  assert.strictEqual(imgFor({ key: "hairStyle" }, 4), "", "v1.14.0 ทรงผมไม่มีรูปแล้ว");
  assert.strictEqual(imgFor({ key: "preset" }, 4), "", "v1.14.0 แบบสำเร็จรูปไม่มีรูปแล้ว");
});

test("v1.9.0 ไม่มีแต่งหน้า (marking3) · เลือกสีเอง (สีผม คิ้ว หนวด) · ย้อนกลับ · ส่วนสูง · /hairinfo", async () => {
  const origSchema = Creator.getSchema, origState = Creator.getState, origCaps = Creator.getCapabilities, origPatch = Creator.applyPatch;
  const st = { marking3: "A", hairColour: "#aa3322", browColour: "hair", hairStyle: "HS_Mod_Bob", preset: "P0" };
  const out = { facialHairColor: "", facialHair: "" };
  Creator.getSchema = () => ({ categories: { marking3: { options: ["A", "B"] }, hairColour: { options: ["C0", "C1"] }, browColour: { options: ["W0"] }, facialHairColor: { options: ["F0"] }, hairStyle: { options: ["HS_A", "HS_Mod_Bob"] }, facialHair: { options: ["B1"] }, preset: { options: ["P0", "P1"] } } });
  Creator.getState = () => ({ selections: { ...st }, ...out });
  Creator.getCapabilities = () => ({ session: true, schema: true, state: true, patch: true, hairColourHex: true, browColourHex: true, facialHair: true });
  Creator.applyPatch = (p) => { patches.push(p); for (const [k, v] of Object.entries(p)) { if (k in out) out[k] = v; else st[k] = v; if (k === "preset") { st.hairStyle = "HS_A"; st.hairColour = "C0"; } } return 1; };
  handlers.get("pkcreator:open")(JSON.stringify({ spot: null, camera: { dist: 200, height: 45, pitch: -3, fov: 34 }, hour: 18, hidden: [], name: "Harry", height: 104, heightOk: true }));
  ui("ck:ready");
  let d = lastView("ck:data")[2];
  const secs = Object.fromEntries([].concat(...d.tabs.map((t) => t.sections.map((x) => [x.key, { ...x, tab: t.id }]))));
  assert.ok(!secs.marking3, "แต่งหน้าทั้งหน้าเอาออกแล้ว");
  assert.strictEqual(d.height, 104, "ส่วนสูงเดิมของตัวละคร");
  assert.ok(secs.hairColour.hexPick && secs.hairColour.hex === "#aa3322" && secs.hairColour.index === -1);
  assert.ok(secs.browColour.hexPick && secs.browColour.hex === "hair");
  assert.ok(secs.facialHairColor.hexPick);
  patches.length = 0;
  ui("ck:hex", { key: "hairColour", value: "#11AA22" });
  ui("ck:hex", { key: "hairColour", value: "#11AA33" });   // ลากต่อเนื่อง = ย้อนกลับขั้นเดียว
  ui("ck:hex", { key: "browColour", value: "hair" });
  ui("ck:hex", { key: "hairColour", value: "red" });
  ui("ck:hex", { key: "eyeColour", value: "#112233" });
  assert.deepStrictEqual(patches, [{ hairColour: "#11aa22" }, { hairColour: "#11aa33" }, { browColour: "hair" }], "ค่าแปลก / สีตาที่เกมไม่รับ ไม่ส่ง");
  ui("ck:opt", { key: "marking3", index: 1 });
  assert.strictEqual(st.marking3, "A", "เลือกแต่งหน้าทั้งหน้าไม่ได้แล้ว");
  // ส่วนสูง: ส่งเซิร์ฟ · นอกช่วงไม่ส่ง
  toServer.length = 0;
  ui("ck:height", { pct: 108 });
  ui("ck:height", { pct: 130 });
  { const h = toServer.filter((x) => x[0] === "pkcreator:height").map((x) => x[1]);
    assert.strictEqual(h.length, 1); assert.strictEqual(h[0].pct, 108);
    assert.ok(!h[0].look, "v1.18.0 ส่งแค่ส่วนสูง ไม่ส่งหน้าตา / เสื้อผ้า"); }
  // ย้อนกลับ: ส่วนสูง → สีผม (ลากทั้งหมด = ขั้นเดียว)
  ui("ck:opt", { key: "preset", index: 1 });
  assert.strictEqual(st.hairStyle, "HS_A");
  assert.strictEqual(lastView("ck:data") && (await wait(200), lastView("ck:data")[2].undo), 4);
  toServer.length = 0;
  ui("ck:undo");
  assert.strictEqual(st.preset, "P0"); assert.strictEqual(st.hairStyle, "HS_Mod_Bob", "แบบสำเร็จรูปย้อน = กลับหน้าตาเดิมทั้งหมด"); assert.strictEqual(st.hairColour, "#11aa33");
  ui("ck:undo");
  { const h = toServer.pop(); assert.strictEqual(h[0], "pkcreator:height"); assert.strictEqual(h[1].pct, 104); }
  ui("ck:undo");
  assert.strictEqual(st.browColour, "hair");
  ui("ck:undo");
  assert.strictEqual(st.hairColour, "#aa3322", "ย้อนกลับก่อนลากสี");
  patches.length = 0;
  ui("ck:undo");
  assert.strictEqual(patches.length, 0, "ไม่มีขั้นให้ย้อนแล้ว");
  // /hairinfo
  toServer.length = 0;
  handlers.get("pkcreator:hairinfo")("{}");
  const r = toServer.pop();
  assert.strictEqual(r[0], "pkcreator:hairinfo");
  assert.strictEqual(r[1].open, true); assert.strictEqual(r[1].hex.hairColour, true);
  const hs = r[1].items.find((x) => x.key === "hairStyle");
  assert.deepStrictEqual([hs.id, hs.n, hs.count], ["HS_Mod_Bob", 1, 2]);
  handlers.get("pkcreator:close")("{}");
  Creator.getSchema = origSchema; Creator.getState = origState; Creator.getCapabilities = origCaps; Creator.applyPatch = origPatch;
  handlers.get("pkcreator:hairinfo")("{}");
  assert.strictEqual(toServer.pop()[1].open, false);
  await wait(50);
});

test("v1.11.0 ปรับส่วนสูงแล้วเกมเปลี่ยนเป็นตัวผู้ชาย = ใส่ตัวที่แต่งไว้กลับ · ก่อนบันทึกเช็กอีกครั้ง", async () => {
  const origSchema = Creator.getSchema, origState = Creator.getState, origPatch = Creator.applyPatch, origExport = Creator.exportLook;
  const st = { preset: "F1", hairStyle: "HairFemale040", skin: "S1" };
  const imported = [];
  Creator.importLook = (l) => { imported.push(l); gender = l.gender; Object.assign(st, l.presets); };
  let gender = "female";
  Creator.getSchema = () => ({ categories: { preset: { options: ["M1", "F1"] }, hairStyle: { options: ["HairMale001", "HairFemale040", "HairFemale041"] }, skin: { options: ["S0", "S1"] } } });
  Creator.getState = () => ({ selections: { ...st } });
  Creator.applyPatch = (p) => { patches.push(p); for (const [k, v] of Object.entries(p)) { st[k] = v; if (k === "preset") gender = v[0] === "F" ? "female" : "male"; } return 1; };
  Creator.exportLook = () => ({ version: 5, gender, presets: { ...st }, scale: 1 });
  handlers.get("pkcreator:open")(JSON.stringify({ spot: null, camera: { dist: 200, height: 45, pitch: -3, fov: 34 }, hour: 18, hidden: [], create: true, height: 100, heightOk: true }));
  ui("ck:ready");
  ui("ck:opt", { key: "hairStyle", index: 2 });
  await wait(350);
  // ย่อขยายตัว: เกมสร้างตัวใหม่จากหน้าตาเก่าของเซิร์ฟ (ตัวผู้ชายของเกม)
  ui("ck:height", { pct: 106 });
  Object.assign(st, { preset: "M1", hairStyle: "HairMale001" }); gender = "male";
  handlers.get("pkcreator:rescaled")("{}");
  await wait(600);
  assert.deepStrictEqual([st.preset, st.hairStyle, gender], ["F1", "HairFemale041", "female"], "ใส่ตัวที่แต่งไว้กลับ");
  assert.ok(imported.length >= 1 && imported[0].gender === "female" && imported[0].scale === 1.06 && imported[0].presets.hairStyle === "HairFemale041", "v1.12.0 ใส่ทั้งตัวกลับ ส่วนสูงตามแถบ");
  // เลือกผมใหม่หลังปรับส่วนสูงไม่นาน = จำด้วย ไม่ย้อนกลับ
  ui("ck:opt", { key: "hairStyle", index: 1 });
  await wait(1000);
  assert.strictEqual(st.hairStyle, "HairFemale040");
  // ก่อนบันทึก: หน้าตาเปลี่ยนไปอีก = ใส่กลับก่อน แล้วค่อยส่งบันทึก
  Object.assign(st, { preset: "M1", hairStyle: "HairMale001" }); gender = "male";
  toServer.length = 0;
  ui("ck:save", { first: "Luna", last: "Love", pronoun: "witch" });
  assert.ok(!toServer.some((x) => x[0] === "pkcreator:save"), "รอเกมใส่ให้ก่อน");
  assert.deepStrictEqual([st.preset, st.hairStyle, gender], ["F1", "HairFemale040", "female"]);
  await wait(600);
  const sv = toServer.find((x) => x[0] === "pkcreator:save");
  assert.ok(sv && sv[1].gender === "female");
  handlers.get("pkcreator:close")("{}");
  assert.ok(toServer.some((x) => x[0] === "pkcreator:restoreReport" && x[1].kept === "female"), "ปิดหน้าแล้วแจ้งผล");
  Creator.getSchema = origSchema; Creator.getState = origState; Creator.applyPatch = origPatch; Creator.exportLook = origExport; delete Creator.importLook;
  await wait(50);
});

test("v1.18.0 ปรับส่วนสูง: ส่งแค่ส่วนสูง · ให้เห็นอย่างเดียว = เช็กทีละหมวด ไม่ใส่ทั้งตัว · ร่างผิดเพศ = ใส่ทั้งตัว โดยใช้เสื้อผ้าที่ใส่อยู่ตอนนี้", async () => {
  const origSchema = Creator.getSchema, origState = Creator.getState, origPatch = Creator.applyPatch, origExport = Creator.exportLook;
  const st = { preset: "F1", hairStyle: "HairFemale040" };
  let gender = "female", gear = [{ slot: "Outfit", id: "SkirtA" }];
  const imported = [];
  Creator.importLook = (l) => { imported.push(l); gender = l.gender; Object.assign(st, l.presets); };
  Creator.getSchema = () => ({ categories: { preset: { options: ["M1", "F1"] }, hairStyle: { options: ["HairMale001", "HairFemale040", "HairFemale041"] } } });
  Creator.getState = () => ({ selections: { ...st } });
  Creator.applyPatch = (p) => { for (const [k, v] of Object.entries(p)) { st[k] = v; if (k === "preset") gender = v[0] === "F" ? "female" : "male"; } return 1; };
  Creator.exportLook = () => ({ version: 5, gender, presets: { ...st }, gear: gear.slice(), scale: 1 });
  handlers.get("pkcreator:open")(JSON.stringify({ spot: null, camera: { dist: 200, height: 45, pitch: -3, fov: 34 }, hour: 18, hidden: [], create: true, height: 100, heightOk: true }));
  gear = [{ slot: "Outfit", id: "PantsMale" }];   // ตอนเปิด: ชุดเริ่มต้นผู้ชาย
  ui("ck:ready");
  gear = [{ slot: "Outfit", id: "SkirtA" }];      // เกมใส่ชุดตามเพศที่เลือก
  ui("ck:opt", { key: "hairStyle", index: 2 });
  await wait(350);
  toServer.length = 0;
  ui("ck:height", { pct: 106 });
  const h = toServer.filter((x) => x[0] === "pkcreator:height").pop()[1];
  assert.deepStrictEqual(h, { pct: 106 });
  // ให้เห็นอย่างเดียว ร่างยังตรง = ไม่ใส่ทั้งตัว
  handlers.get("pkcreator:rescaled")(JSON.stringify({ pct: 106, visual: true }));
  await wait(600);
  assert.strictEqual(imported.length, 0, "ไม่ใส่ทั้งตัว (ไม่แตะเสื้อผ้า)");
  // ร่างกลายเป็นผู้ชาย = ใส่หมวดที่แต่งไว้กลับ (แบบสำเร็จรูปผู้หญิง) ไม่ใส่ทั้งตัว
  Object.assign(st, { preset: "M1" }); gender = "male";
  handlers.get("pkcreator:rescaled")(JSON.stringify({ pct: 106, visual: true }));
  await wait(600);
  assert.deepStrictEqual([st.preset, gender, imported.length], ["F1", "female", 0]);
  // แบบเดิม (ไม่ใช่ให้เห็นอย่างเดียว) = ใส่ทั้งตัว แต่เสื้อผ้าตามที่ใส่อยู่ ไม่ใช่ชุดผู้ชายตอนเปิด
  handlers.get("pkcreator:rescaled")(JSON.stringify({ pct: 106 }));
  await wait(600);
  assert.ok(imported.length >= 1);
  assert.deepStrictEqual([imported[0].gender, imported[0].gear[0].id, imported[0].scale], ["female", "SkirtA", 1.06]);
  handlers.get("pkcreator:close")("{}");
  Creator.getSchema = origSchema; Creator.getState = origState; Creator.applyPatch = origPatch; Creator.exportLook = origExport; delete Creator.importLook;
  await wait(50);
});

test("v1.12.0 เกมบอกว่าหน้าตาตรง แต่ตัวบนจอเป็นตัวเก่า = ยังใส่ทั้งตัวกลับ · แบบสำเร็จรูปเฉพาะที่แอดมินเลือก", async () => {
  const origSchema = Creator.getSchema, origState = Creator.getState, origPatch = Creator.applyPatch, origExport = Creator.exportLook;
  const st = { preset: "P0", hairStyle: "H1" };
  const imported = [];
  Creator.getSchema = () => ({ categories: { preset: { options: ["P0", "P1", "P2", "P3", "P4", "P5"] }, hairStyle: { options: ["H0", "H1"] } } });
  Creator.getState = () => ({ selections: { ...st } });
  Creator.applyPatch = (p) => { patches.push(p); Object.assign(st, p); return 1; };
  Creator.exportLook = () => ({ version: 5, gender: "female", presets: { ...st } });
  Creator.importLook = (l) => { imported.push(l); };
  handlers.get("pkcreator:open")(JSON.stringify({ spot: null, camera: { dist: 200, height: 45, pitch: -3, fov: 34 }, hour: 18, hidden: [], name: "Harry", height: 100, heightOk: true, presets: [0, 4, 5] }));
  ui("ck:ready");
  const d = lastView("ck:data")[2];
  const pre = d.tabs.find((t) => t.id === "preset").sections[0];
  assert.deepStrictEqual(pre.only, [0, 4, 5]);
  patches.length = 0;
  ui("ck:opt", { key: "preset", index: 2 });
  assert.strictEqual(patches.length, 0, "แบบที่ซ่อนเลือกไม่ได้");
  ui("ck:opt", { key: "preset", index: 5 });
  assert.deepStrictEqual(patches.pop(), { preset: "P5" });
  await wait(350);
  ui("ck:height", { pct: 103 });
  handlers.get("pkcreator:rescaled")("{}");
  await wait(600);
  assert.strictEqual(imported.length, 1, "ใส่ทั้งตัวแม้เกมบอกว่าตรง");
  assert.strictEqual(imported[0].presets.preset, "P5");
  patches.length = 0;
  ui("ck:save", { pronoun: "witch" });
  assert.strictEqual(imported.length, 2, "ก่อนบันทึกใส่ทั้งตัวอีกรอบ");
  handlers.get("pkcreator:close")("{}");
  Creator.getSchema = origSchema; Creator.getState = origState; Creator.applyPatch = origPatch; Creator.exportLook = origExport; delete Creator.importLook;
  await wait(1100);
});

test("v1.13.0 แปลงร่าง: สลับเป็นแบบ BodyMale ตัวแรก · จำร่างเดิม = ใส่เลย · บันทึกระหว่างสลับไม่ได้ · เกมไม่สลับ = บอก", async () => {
  const o = [Creator.getSchema, Creator.getState, Creator.applyPatch, Creator.exportLook];
  const st = { preset: "BodyFemale01", hairStyle: "HF" }; let gender = "female", stuck = false; const imported = [];
  Creator.getSchema = () => ({ categories: { preset: { options: ["BodyFemale01", "BodyMale01", "BodyMale02"] }, hairStyle: { options: ["HF", "HM"] } } });
  Creator.getState = () => ({ selections: { ...st } });
  Creator.applyPatch = (p) => { patches.push(p); if (p.preset && !stuck) setTimeout(() => { st.preset = p.preset; gender = /^BodyMale/.test(p.preset) ? "male" : "female"; }, 200); return 1; };
  Creator.exportLook = () => ({ version: 5, gender, presets: { ...st } });
  Creator.importLook = (l) => { imported.push(l); gender = l.gender; Object.assign(st, l.presets); };
  const go = (form) => { patches.length = 0; handlers.get("pkcreator:open")(JSON.stringify({ spot: null, camera: { dist: 200, height: 45, pitch: -3, fov: 34 }, hour: 18, hidden: [], name: "Luna", height: 100, heightOk: true, form })); ui("ck:ready"); };
  go({ gender: "male", look: null, on: false });
  assert.deepStrictEqual(patches, [{ preset: "BodyMale01" }]);
  toServer.length = 0; ui("ck:save", {}); assert.ok(!toServer.some((x) => x[0] === "pkcreator:save"), "รอสลับร่างก่อน");
  await wait(1000); ui("ck:save", {}); await wait(600);
  const sv = toServer.find((x) => x[0] === "pkcreator:save"); assert.ok(sv && sv[1].gender === "male"); handlers.get("pkcreator:close")("{}");
  gender = "female"; Object.assign(st, { preset: "BodyFemale01", hairStyle: "HF" });
  go({ gender: "male", look: { gender: "male", presets: { preset: "BodyMale02", hairStyle: "HM" } }, on: false });
  assert.strictEqual(imported.length, 1); assert.strictEqual(patches.length, 0); await wait(1000); handlers.get("pkcreator:close")("{}");
  go({ gender: "male", look: null, on: true }); assert.strictEqual(patches.length, 0, "แปลงอยู่แล้ว ไม่สลับซ้ำ"); handlers.get("pkcreator:close")("{}");
  gender = "female"; st.preset = "BodyFemale01"; stuck = true; go({ gender: "male", look: null, on: false }); await wait(5800);
  toServer.length = 0; ui("ck:save", {}); await wait(600); assert.ok(toServer.some((x) => x[0] === "pkcreator:save"), "ไม่ค้าง"); handlers.get("pkcreator:close")("{}");
  [Creator.getSchema, Creator.getState, Creator.applyPatch, Creator.exportLook] = o; delete Creator.importLook;
});

test("v1.22.0 บัตรศัลยกรรม: เห็นและเลือกได้เฉพาะหมวดศัลยกรรม ไม่มีช่องเพศ ชื่อไทย", async () => {
  if (views.size) handlers.get("pkcreator:close")("{}");
  const real = Creator.getSchema;
  Creator.getSchema = () => { const s = real(); s.categories.faceShape = { options: ["F0", "F1"] }; s.categories.marking2 = { options: ["M0", "M1"] }; s.categories.marking1 = { options: ["C0", "C1"] }; return s; };
  handlers.get("pkcreator:open")(JSON.stringify({ surgery: true, spot: null, camera: { dist: 200, height: 45, pitch: -3, fov: 34 }, hour: 12, hidden: [], thai: false, name: "A B", height: 100, heightOk: true }));
  ui("ck:ready"); await wait(50);
  const d = lastView("ck:data")[2];
  assert.ok(d.surgery); assert.strictEqual(d.pronoun, false); assert.ok(d.voice && d.heightOk);
  assert.deepStrictEqual(d.tabs.flatMap((t) => t.sections.map((x) => x.key)).sort(), ["eyeColour", "faceShape", "marking2", "skin"]);
  assert.deepStrictEqual(d.tabs.map((t) => t.roman), ["I", "II", "III", "IV"]);
  const n = patches.length;
  for (const key of ["hairStyle", "hairColour", "marking1", "presetFace", "glasses"]) ui("ck:opt", { key, index: 1 });
  ui("ck:hex", { key: "hairColour", value: "#112233" });
  assert.strictEqual(patches.length, n, "หมวดอื่นเลือกไม่ได้");
  ui("ck:opt", { key: "faceShape", index: 0 }); assert.deepStrictEqual(patches.at(-1), { faceShape: "F0" });
  handlers.get("pkcreator:close")("{}"); Creator.getSchema = real;
});

(async () => {
  let failed = 0;
  for (const [name, fn] of tests) {
    try { await fn(); process.stdout.write(`✓ ${name}\n`); }
    catch (e) { failed++; process.stdout.write(`✗ ${name}\n  ${e && e.stack}\n`); }
  }
  process.stdout.write(`\nclient: ${tests.length - failed}/${tests.length} passed\n`);
  process.exit(failed ? 1 : 0);
})();
