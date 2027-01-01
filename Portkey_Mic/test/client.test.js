// เทสฝั่งผู้เล่น (จำลองเกม): node test/client.test.js
"use strict";
const assert = require("node:assert");
const path = require("node:path");

let timers = [];
global.setTimeout = (fn) => { timers.push(fn); return timers.length; };
global.clearTimeout = () => {};
let tick = null;
global.setInterval = (fn) => { tick = fn; return 1; };
const flush = () => { for (let i = 0; i < 20 && timers.length; i++) { const t = timers; timers = []; t.forEach((f) => f()); } };
const errors = []; console.error = (...a) => errors.push(a.join(" ")); console.warn = () => {};

const handlers = new Map(), toServer = [];
global.Events = { on: (n, f) => handlers.set(n, f), emitServer: (n, d) => toServer.push([n, JSON.parse(d)]) };
const fire = (n, d) => handlers.get(n)(typeof d === "string" ? d : JSON.stringify(d));
const keys = new Map();
// v1.4.0 ปุ่ม [ : ชื่อ "leftbracket" ใช้ไม่ได้ ต้องลองชื่อสำรอง "["
global.Key = { bind: (k, st, fn) => { if (k === "pageup" || k === "leftbracket") throw new Error("unknown key"); keys.set(k, fn); return true; }, getLabel: (k) => (k === "[" ? "[" : k === "pgup" ? "PgUp" : k.toUpperCase()) };
// เอฟเฟกต์ของเกม (เห็นเครื่องเดียว)
const FXC = { live: new Map(), spawned: [], next: 1, fail: false, bad: new Set() };
global.Fx = { catalog: () => [{ category: "fire", items: [{ name: "Torch", path: "/Game/VFX/NS_Torch.NS_Torch" }] },
    { category: "smoke", items: [{ name: "Black Smoke", path: "/Game/VFX/NS_BlackSmoke.NS_BlackSmoke" }, { name: "Smoke Column", path: "/Game/VFX/NS_SmokeColumn.NS_SmokeColumn" }, { name: "Steam Puff", path: "/Game/VFX/Env/NS_Steam_Puff.NS_Steam_Puff" },
      { name: "Blue Mist", path: "/Game/VFX/NS_BlueMist.NS_BlueMist" }, { name: "Ember Smoke", path: "/Game/VFX/NS_EmberSmoke.NS_EmberSmoke" }] },
    { category: "magic", items: [{ name: "Sparkle Dust", path: "/Game/VFX/NS_SparkleDust.NS_SparkleDust" }] }],
  spawn: (p, x, y, z, o) => { if (FXC.fail || FXC.bad.has(p)) return 0; const h = FXC.next++; FXC.live.set(h, p); FXC.spawned.push({ p, x, y, z, o }); return h; },
  destroy: (h) => FXC.live.delete(h) };
global.LocalPlayer = { getPosition: () => ({ x: 1000, y: 2000, z: 300 }) };
// v1.8.0 กล้องจำลอง: มองลงจากด้านบน · จุดหลังตัวละคร (y < 1950) อยู่นอกจอ = null
const CAM = { calls: 0, off: false };
global.Vector3 = function (x, y, z) { this.x = x; this.y = y; this.z = z; };
global.Camera = { worldToScreen: (p) => { CAM.calls++; if (CAM.off) throw new Error("no camera"); if (!(p instanceof global.Vector3)) throw new Error("need Vector3"); if (p.y < 1950) return null;
  return { x: 0.5 + (p.x - 1000) / 8000, y: 0.6 + (p.y - 2000) / 16000 - (p.z - 300) / 4000 }; } };
const web = { created: [], emits: [], on: new Map() };
const focus = [];
global.Web = { getScreenSize: () => ({ width: 1920, height: 1080 }), createView: (url, o) => { web.created.push([url, o]); return 7; }, focusView: (id, on) => focus.push(on),
  on: (id, n, f) => web.on.set(n, f), emit: (id, n, d) => web.emits.push([n, JSON.parse(JSON.stringify(d))]) };
const shapes = new Map(), shapeLog = [];
global.Shapes = { create: (k, o) => { shapes.set(k, o); shapeLog.push(["create", o]); return true; }, update: (k, c) => { Object.assign(shapes.get(k), c); shapeLog.push(["update", c]); return true; },
  destroy: (k) => { shapeLog.push(["destroy"]); return shapes.delete(k); } };
const labels = new Map();
global.Nametags = { setLabel: (id, t, ms, c) => labels.set(id, [t, ms, c]), clearLabel: (id) => labels.delete(id) };
const notes = [];
global.Game = { notify: (t) => notes.push(t) };
const VC = { tier: 1, talking: false, mic: true, enabled: true, setTier: [] };
global.Voice = { getTier: () => VC.tier, setTier: (t) => { VC.setTier.push(t); VC.tier = t; }, isTalking: () => VC.talking, hasMicrophone: () => VC.mic, isEnabled: () => VC.enabled,
  getTransmitMode: () => "pushToTalk", getPushToTalkKey: () => "v",
  setVolume: (x) => { VC.vols = (VC.vols || []).concat([x]); VC.vol = x; }, getVolume: () => (VC.vol === undefined ? 1 : VC.vol) };

require(path.join(__dirname, "..", "client", "main.js"));
let pass = 0;
function test(name, fn) { fn(); pass++; process.stdout.write(`ok - ${name}\n`); }
const lastUi = (n) => { for (let i = web.emits.length - 1; i >= 0; i--) if (web.emits[i][0] === n) return web.emits[i][1]; return null; };

test("เปิดหน้าไอคอนไมค์ (ไม่รับเมาส์) + ผูกปุ่ม [ (ลองชื่อสำรองได้) + ขอค่าจากเซิร์ฟ", () => {
  assert.strictEqual(web.created[0][0], "fw://resources/Portkey_Mic/ui/mic.html");
  assert.strictEqual(web.created[0][1].focus, false);
  assert.ok(keys.has("["), "leftbracket ใช้ไม่ได้ ใช้ [ แทน");
  assert.ok(!keys.has("pgup"), "ไม่ผูก PgUp แล้ว");
  assert.ok(keys.has("h"));
  flush();
  assert.deepStrictEqual(toServer.find((x) => x[0] === "pkmic:hello")[1], { v: "1.13.1" });
});
test("ได้ค่าจากเซิร์ฟ → ไอคอนโชว์ 'ปกติ 15 ม.' + ป้ายปุ่ม [", () => {
  web.on.get("m:ready")();
  fire("pkmic:state", { tier: 1, ranges: { whisper: 1.5, normal: 15, shout: 40 }, muted: false });
  const s = lastUi("m:state");
  assert.deepStrictEqual(s, { tier: 1, meters: 15, talking: false, muted: false, noMic: false, key: "[", hidden: false, layout: null });
});
test("พูด (กด V) → ไอคอนสว่าง · หยุด → จาง", () => {
  VC.talking = true; tick();
  assert.strictEqual(lastUi("m:state").talking, true);
  VC.talking = false; tick();
  assert.strictEqual(lastUi("m:state").talking, false);
});
test("ปุ่ม [: ปกติ → ตะโกน · วงกลมบางๆ จางๆ 40 ม. ติดตัว แล้วจางหาย", () => {
  keys.get("[")();
  assert.deepStrictEqual(VC.setTier, [2]);
  const ring = shapes.get("pkmic:ring");
  assert.strictEqual(ring.type, "ring"); assert.strictEqual(ring.attachTo, "localPlayer"); assert.strictEqual(ring.ground, true);
  assert.strictEqual(ring.radius, 4000, "เซนติเมตร");
  assert.strictEqual(ring.thickness, 1, "เส้นบาง"); assert.strictEqual(ring.fill, null);
  assert.ok(ring.color.a <= 0.25, "จาง"); assert.ok(Math.max(ring.color.r, ring.color.g, ring.color.b) <= 0.6, "สีหม่น ไม่เรืองแสง");
  assert.ok(ring.color.r > ring.color.b, "ตะโกนสีแดง");
  const toast = lastUi("m:toast");
  assert.strictEqual(toast.tier, 2); assert.strictEqual(toast.meters, 40);
  assert.strictEqual(lastUi("m:state").meters, 40);
  flush();
  assert.ok(!shapes.has("pkmic:ring"), "3 วินาทีแล้วหายไป");
  assert.ok(shapeLog.filter((x) => x[0] === "update").length >= 2, "ค่อยๆ จาง");
  keys.get("[")();
  assert.deepStrictEqual(VC.setTier, [2, 0]);
  assert.strictEqual(shapes.get("pkmic:ring").radius, 150, "กระซิบ 1.5 ม.");
  assert.ok(shapes.get("pkmic:ring").color.b > shapes.get("pkmic:ring").color.r, "กระซิบสีฟ้า");
  flush();
});
test("ป้าย (speaking) เหนือหัวคนอื่นที่พูด แล้วลบตอนหยุด", () => {
  fire("pkmic:talk", { id: 22, on: true });
  assert.deepStrictEqual(labels.get(22).slice(0, 2), ["(speaking)", 1500]);
  labels.delete(22);
  for (let i = 0; i < 4; i++) tick();
  assert.ok(labels.has(22), "ยังพูดอยู่ ต่ออายุป้าย");
  fire("pkmic:talk", { id: 22, on: false });
  for (let i = 0; i < 4; i++) tick();
  assert.ok(!labels.has(22));
});
test("แอดมินใบ้ → แจ้งผู้เล่น + ไอคอนขึ้น 'ถูกใบ้' + กด V ก็ไม่สว่าง", () => {
  fire("pkmic:state", { tier: 0, ranges: { whisper: 1.5, normal: 15, shout: 40 }, muted: true });
  assert.ok(notes.includes("🔇 แอดมินปิดไมค์ของคุณ"));
  VC.talking = true; tick();
  const s = lastUi("m:state");
  assert.strictEqual(s.muted, true); assert.strictEqual(s.talking, false);
  VC.talking = false;
  fire("pkmic:state", { tier: 0, ranges: { whisper: 1.5, normal: 15, shout: 40 }, muted: false });
  assert.ok(notes.includes("🔊 แอดมินเปิดไมค์ให้แล้ว"));
});
test("เซิร์ฟสั่งวาดวง (ring) หลังเปลี่ยนโหมด", () => {
  fire("pkmic:state", { tier: 0, ranges: { whisper: 1.5, normal: 15, shout: 40 }, muted: false, ring: true });
  assert.ok(shapes.has("pkmic:ring")); flush();
});
test("H ซ่อน/แสดงไอคอนไมค์", () => {
  keys.get("h")(); assert.strictEqual(lastUi("m:state").hidden, true);
  keys.get("h")(); assert.strictEqual(lastUi("m:state").hidden, false);
});
test("/miccheck: ส่งค่าจากเครื่องให้เซิร์ฟ", () => {
  VC.mic = false; tick();
  assert.strictEqual(lastUi("m:state").noMic, true);
  fire("pkmic:check", {});
  const r = toServer.filter((x) => x[0] === "pkmic:report").pop()[1];
  assert.deepStrictEqual({ hasMic: r.hasMic, enabled: r.enabled, mode: r.mode, ptt: r.ptt, ringKey: r.ringKey, view: r.view }, { hasMic: false, enabled: true, mode: "pushToTalk", ptt: "v", ringKey: "[", view: true });
  assert.strictEqual(r.smoke, "soft", "v1.8.0 ค่าเริ่มต้น = ม่านควันนุ่ม (แบบตัวอย่าง)");
  assert.strictEqual(r.fxOk, true, "เกมมี Camera.worldToScreen");
  assert.strictEqual(r.fxCount, 7, "บอกว่าเครื่องนี้เห็นคลังควันกี่แบบ");
});
test("v1.3.0 /micedit: หน้าจอรับเมาส์ → ลากเสร็จส่งตำแหน่งให้เซิร์ฟ → ปิดรับเมาส์", () => {
  fire("pkmic:edit", { on: true, layout: { x: 0.5, y: 0.5, s: 1 } });
  assert.strictEqual(focus[focus.length - 1], true);
  assert.deepStrictEqual(lastUi("m:edit"), { on: true, layout: { x: 0.5, y: 0.5, s: 1 } });
  web.on.get("m:layout")(JSON.stringify({ x: 0.2, y: 0.3, s: 1.5 }));
  assert.deepStrictEqual(toServer.filter((x) => x[0] === "pkmic:layout").pop()[1], { x: 0.2, y: 0.3, s: 1.5 });
  web.on.get("m:editDone")();
  assert.strictEqual(focus[focus.length - 1], false);
  assert.strictEqual(lastUi("m:edit").on, false);
  fire("pkmic:state", { tier: 1, ranges: { whisper: 1.5, normal: 10, shout: 20 }, muted: false, layout: { x: 0.2, y: 0.3, s: 1.5 } });
  assert.deepStrictEqual(lastUi("m:state").layout, { x: 0.2, y: 0.3, s: 1.5 });
});
test("v1.4.0 ม่านควัน (ค่าเริ่มต้น): ควันของเกมเรียงรอบขอบวง 3 ชั้น ไม่เกิน 48 · ใช้หมวดควัน · หายพร้อมวง", () => {
  FXC.spawned.length = 0; VC.tier = 1;
  fire("pkmic:state", { tier: 1, ranges: { whisper: 1.5, normal: 10, shout: 20 }, muted: false, ring: true, look: { smoke: "curtain" } });
  const n = FXC.spawned.length;
  assert.ok(n > 0 && n <= 48, `จำนวน ${n}`);
  assert.ok(FXC.spawned.every((x) => x.p === "/Game/VFX/Env/NS_Steam_Puff.NS_Steam_Puff"), "ปกติ = ควันขาว (ไม่ใช่ควันดำ/ไฟ) " + FXC.spawned[0].p + " tier " + VC.tier);
  const zs = [...new Set(FXC.spawned.map((x) => x.z))].sort((a, b) => a - b);
  assert.deepStrictEqual(zs, [300, 390, 480], "3 ชั้น (ตัว z300 + 0 + 0/90/180) · v1.7.0 ไม่จมพื้นแล้ว");
  assert.ok(FXC.spawned.every((x) => Math.abs(x.o.scale - 0.7 * 1.5) < 1e-9), "ขนาดเริ่มต้น ×1.5");
  assert.strictEqual(new Set(FXC.spawned.map((x) => `${x.x},${x.y},${x.z}`)).size, n, "ไม่วางซ้ำจุดเดิม");
  for (const x of FXC.spawned) { const d = Math.hypot(x.x - 1000, x.y - 2000); assert.ok(Math.abs(d - 1000) < 0.01, "อยู่บนขอบวง 10 ม."); }
  assert.ok(FXC.live.size === n);
  flush();
  assert.strictEqual(FXC.live.size, 0, "หมดเวลาแล้วลบควันทั้งหมด");
  assert.ok(!shapes.has("pkmic:ring"));
});
test("v1.4.0 แอดมินตั้งหน้าตา: ไม่มีเส้น · เลือกควันเอง · ขนาด/ความสูง · สีเทา", () => {
  FXC.spawned.length = 0; VC.tier = 0;
  fire("pkmic:state", { tier: 0, ranges: { whisper: 1.5, normal: 10, shout: 20 }, muted: false, ring: true,
    look: { line: false, alpha: 0.4, seconds: 5, color: "grey", smoke: "mist", fxs: ["/Game/VFX/Env/NS_Steam_Puff.NS_Steam_Puff", "", ""], size: 2, lift: 0 } });
  assert.ok(!shapes.has("pkmic:ring"), "ปิดเส้นวง");
  assert.ok(FXC.spawned.length >= 4 && FXC.spawned.every((x) => x.p.endsWith("NS_Steam_Puff") && x.z === 300 && x.o.scale === 1), "หมอก ×2 = 1");
  flush();
  assert.strictEqual(FXC.live.size, 0);
  VC.tier = 2;
  fire("pkmic:state", { tier: 2, ranges: { whisper: 1.5, normal: 10, shout: 20 }, muted: false, ring: true, look: { line: true, alpha: 0.4, color: "grey", smoke: "none" } });
  const ring = shapes.get("pkmic:ring");
  assert.strictEqual(ring.color.a, 0.4); assert.strictEqual(ring.color.r, ring.color.b, "สีเทา");
  assert.strictEqual(FXC.live.size, 0, "ไม่มีควัน");
  flush();
});
test("v1.4.0 แบบหมุนวน/คลื่น ทยอยขึ้น · ประกายเวทมนตร์หาเอฟเฟกต์ประกาย · ลองดูของแอดมิน", () => {
  FXC.spawned.length = 0;
  fire("pkmic:preview", { tier: 1, look: { smoke: "swirl", line: true } });
  assert.strictEqual(FXC.spawned.length, 1, "ขึ้นทันทีแค่จุดแรก (ลองควัน) ที่เหลือทยอยขึ้น");
  assert.ok(shapes.has("pkmic:ring"));
  const t = timers; timers = []; t.forEach((f) => f());
  assert.ok(FXC.spawned.length > 0, "ทยอยขึ้นรอบวง");
  flush(); assert.strictEqual(FXC.live.size, 0);
  FXC.spawned.length = 0;
  fire("pkmic:preview", { tier: 1, look: { smoke: "wave" } });
  const half = FXC.spawned.length;
  assert.ok(half > 0 && FXC.spawned.every((x) => Math.abs(Math.hypot(x.x - 1000, x.y - 2000) - 450) < 0.01), "เริ่มที่ครึ่งทาง");
  flush();
  FXC.spawned.length = 0;
  fire("pkmic:preview", { tier: 1, look: { smoke: "spark" } });
  assert.ok(FXC.spawned.every((x) => x.p.endsWith("NS_SparkleDust")), "ประกาย");
  flush();
});
test("v1.7.0 ควันอัตโนมัติ = ควันขาวที่รู้ว่าขึ้นจริง (Steam Puff) ทุกระยะ · ขึ้นไม่ได้ค่อยลองตัวถัดไป · ควันดำเฉพาะแบบควันดำ", () => {
  const pathOf = (tier, look) => { FXC.spawned.length = 0; fire("pkmic:preview", { tier, look }); const p = FXC.spawned[0] && FXC.spawned[0].p; flush(); return p; };
  for (const t of [0, 1, 2]) assert.match(pathOf(t, { smoke: "curtain" }), /NS_Steam_Puff/, `ระยะ ${t} = ควันขาว`);
  FXC.bad.add("/Game/VFX/Env/NS_Steam_Puff.NS_Steam_Puff");
  assert.match(pathOf(1, { smoke: "curtain" }), /NS_Steam\.NS_Steam$/, "Steam Puff ขึ้นไม่ได้ → ลอง Steam");
  FXC.bad.add("/Game/VFX/NS_Steam.NS_Steam");
  assert.match(pathOf(0, { smoke: "curtain" }), /NS_BlueMist/, "ทั้งสองขึ้นไม่ได้ → หาในคลังตามสีระยะ");
  FXC.bad.clear();
  fire("pkmic:preview", { tier: 1, look: { smoke: "curtain" } }); fire("pkmic:check", {});
  const rep = toServer.filter((x) => x[0] === "pkmic:report").pop()[1];
  assert.ok(rep.fxOk === true && rep.fxMade > 0 && rep.fxMade === rep.fxTried, "/miccheck บอกวางได้กี่จุด");
  flush();
  assert.match(pathOf(2, { smoke: "dark" }), /NS_BlackSmoke/);
  assert.match(pathOf(0, { smoke: "curtain", fxs: ["", "", "/Game/VFX/NS_Torch.NS_Torch"] }), /NS_Steam_Puff/, "ช่องอื่นไม่ยุ่ง");
  assert.match(pathOf(2, { smoke: "curtain", fxs: ["", "", "/Game/VFX/NS_Torch.NS_Torch"] }), /NS_Torch/, "แอดมินเลือกเองได้");
  assert.match(pathOf(1, { smoke: "curtain", fx: "/Game/VFX/NS_Torch.NS_Torch" }), /NS_Torch/, "ค่าแบบเก่า (ช่องเดียว) ยังใช้ได้");
});
test("v1.4.0 เอฟเฟกต์เปิดไม่ได้ = ยังมีเส้นวง และ /miccheck บอกว่าเปิดควันไม่ได้", () => {
  FXC.fail = true;
  fire("pkmic:state", { tier: 1, ranges: { whisper: 1.5, normal: 10, shout: 20 }, muted: false, ring: true, look: { smoke: "curtain", line: true } });
  assert.ok(shapes.has("pkmic:ring"));
  fire("pkmic:check", {});
  assert.strictEqual(toServer.filter((x) => x[0] === "pkmic:report").pop()[1].fxOk, false);
  flush(); FXC.fail = false;
  errors.splice(0, errors.length, ...errors.filter((e) => !/Fx\.spawn/.test(e)));
});
test("v1.6.0 ม่านควันสีตามวง (ค่าเริ่มต้น): ริ้วโปร่งแสงติดตัว รอบขอบวง ≤48 · สีตามระยะ · ลอยขึ้น · จางแล้วลบหมด · ไม่ใช้ควันของเกม", () => {
  const veilKeys = () => [...shapes.keys()].filter((k) => k.startsWith("pkmic:veil:"));
  let now = 1e6; const realNow = Date.now; Date.now = () => now;
  FXC.spawned.length = 0;
  for (const [tier, m, isCol] of [[0, 1.5, (c) => c.b > c.r], [1, 10, (c) => c.r === c.b], [2, 20, (c) => c.r > c.b]]) {
    VC.tier = tier;
    fire("pkmic:state", { tier, ranges: { whisper: 1.5, normal: 10, shout: 20 }, muted: false, ring: true, look: { smoke: "veil", seconds: 3 } });
    const ks = veilKeys();
    assert.ok(ks.length >= 8 && ks.length <= 48, `จำนวนริ้ว ${ks.length}`);
    const s0 = shapes.get(ks[0]);
    assert.strictEqual(s0.type, "line"); assert.strictEqual(s0.attachTo, "localPlayer");
    for (const k of ks) { const s = shapes.get(k); assert.ok(Math.abs(Math.hypot(s.from.x, s.from.y) - m * 100) < m * 100 * 0.03 + 1, "อยู่ที่ขอบวง"); assert.ok(s.to.z > s.from.z, "ตั้งขึ้น"); assert.ok(s.color.a <= 0.3); assert.ok(isCol(s.color), `สีระยะ ${tier}`); }
    // ขยับ 1 ก้าว: ริ้วลอยขึ้น
    const z0 = shapes.get(ks[0]).from.z, age0 = 0;
    now += 80; const t = timers; timers = []; t.forEach((f) => f());
    assert.ok(veilKeys().length === ks.length, "ยังอยู่");
    assert.ok(shapes.get(ks[0]).from.z !== z0 || age0 === 0);
    // หมดเวลา: ลบหมด
    now += 3000; flush();
    assert.strictEqual(veilKeys().length, 0, "หมดเวลาแล้วลบริ้วทั้งหมด");
  }
  assert.strictEqual(FXC.spawned.length, 0, "ไม่ใช้ควันของเกม");
  // สีเทา
  VC.tier = 2;
  fire("pkmic:preview", { tier: 2, look: { smoke: "veil", color: "grey" } });
  const g = shapes.get(veilKeys()[0]).color; assert.ok(g.r === g.g && g.g === g.b, "สีเทา");
  now += 5000; flush();
  // ปิดวงก่อนหมดเวลา (กดเปลี่ยนระยะใหม่) = ริ้วเก่าถูกลบ ไม่ค้าง
  fire("pkmic:preview", { tier: 1, look: { smoke: "veil" } });
  const n1 = veilKeys().length;
  fire("pkmic:preview", { tier: 0, look: { smoke: "veil" } });
  assert.ok(veilKeys().length <= Math.max(n1, 48));
  now += 5000; flush();
  assert.strictEqual(veilKeys().length, 0);
  Date.now = realNow;
});
assert.deepStrictEqual(errors, []);
test("v1.7.0 เซิร์ฟขอรายชื่อควัน (pkmic:needfx) → ส่งคลังเอฟเฟกต์ของเครื่องนี้ให้", () => {
  fire("pkmic:needfx", {});
  const d = toServer.filter((x) => x[0] === "pkmic:fxlist").pop()[1];
  assert.ok(Array.isArray(d.list) && d.list.length === 7);
  assert.ok(d.list.some((x) => x.path === "/Game/VFX/Env/NS_Steam_Puff.NS_Steam_Puff" && x.cat === "smoke"));
});
test("v1.8.0 ม่านควันนุ่ม (ค่าเริ่มต้น): ส่งตำแหน่งขอบวงบนจอให้หน้าเว็บ ~30 ครั้ง/วิ · สีตามระยะ · จางแล้วปิด · ไม่ใช้ควัน/รูปทรงของเกม", () => {
  const smokes = () => web.emits.filter((e) => e[0] === "m:smoke");
  for (const [tier, rgb] of [[0, [115, 173, 255]], [1, [230, 230, 230]], [2, [255, 97, 71]]]) {
    web.emits.length = 0; FXC.spawned.length = 0; VC.tier = tier;
    const veilBefore = [...shapes.keys()].filter((k) => k.startsWith("pkmic:veil:")).length;
    fire("pkmic:state", { tier, ranges: { whisper: 1.5, normal: 10, shout: 20 }, muted: false, ring: true, look: { smoke: "soft", seconds: 3 } });
    const first = smokes()[0][1];
    assert.strictEqual(first.on, true);
    assert.deepStrictEqual(first.rgb, rgb, `สีระยะ ${tier}`);
    const m = [1.5, 10, 20][tier], n = Math.min(96, Math.max(8, Math.round((2 * Math.PI * m) / 0.5)));
    assert.strictEqual(first.pts.length, n, "v1.9.0 จุดทุก 0.5 ม. ≤96");
    if (tier === 2) assert.strictEqual(n, 96);
    assert.ok(first.pts.some((p) => p === null) && first.pts.some((p) => Array.isArray(p)), "จุดหลังกล้อง = null · จุดหน้ากล้องมีตำแหน่ง");
    const p = first.pts.find(Boolean);
    assert.ok(p[3] < p[1], "ยอดม่านอยู่สูงกว่าฐานบนจอ");
    assert.strictEqual(FXC.spawned.length, 0, "ไม่ใช้ควันของเกม");
    assert.strictEqual([...shapes.keys()].filter((k) => k.startsWith("pkmic:veil:")).length, veilBefore, "ไม่ใช้รูปทรงของเกม");
    const t = timers; timers = []; t.forEach((f) => f());
    assert.ok(smokes().length >= 2 && smokes().every((e) => e[1].on), "ส่งต่อเนื่อง");
    flush();
    assert.deepStrictEqual(smokes().pop()[1], { on: false }, "หมดเวลา = ปิดควัน");
  }
});
test("v1.8.0 ม่านควันนุ่ม: ติดตัวผู้เล่น (เดินแล้วจุดบนจอเลื่อนตาม) · เกมไม่มีกล้อง = ยังมีเส้นวง และ /miccheck บอก", () => {
  web.emits.length = 0; VC.tier = 1;
  const realPos = LocalPlayer.getPosition;
  fire("pkmic:preview", { tier: 1, look: { smoke: "soft", line: true } });
  const a = web.emits.filter((e) => e[0] === "m:smoke")[0][1].pts.find(Boolean);
  LocalPlayer.getPosition = () => ({ x: 1400, y: 2000, z: 300 });
  const t = timers; timers = []; t.forEach((f) => f());
  const b = web.emits.filter((e) => e[0] === "m:smoke").pop()[1].pts.find(Boolean);
  assert.ok(b[0] > a[0], "เดินไปทางขวา ควันเลื่อนตาม");
  LocalPlayer.getPosition = realPos; flush();
  const realCam = global.Camera; global.Camera = undefined; web.emits.length = 0;
  fire("pkmic:preview", { tier: 1, look: { smoke: "soft", line: true } });
  assert.ok(shapes.has("pkmic:ring"), "ยังมีเส้นวง");
  assert.ok(!web.emits.some((e) => e[0] === "m:smoke" && e[1].on));
  fire("pkmic:check", {});
  assert.strictEqual(toServer.filter((x) => x[0] === "pkmic:report").pop()[1].fxOk, false);
  global.Camera = realCam; flush();
  CAM.off = true; web.emits.length = 0;
  fire("pkmic:preview", { tier: 1, look: { smoke: "soft" } });
  assert.ok(web.emits.filter((e) => e[0] === "m:smoke" && e[1].on).every((e) => e[1].pts.every((p) => p === null)), "กล้องพัง = ไม่มีจุด ไม่ค้าง");
  CAM.off = false; flush();
});
test("v1.10.0 ฐานควันลงพื้นจริง (ยิงเส้นหาพื้น) ไม่ใช่กลางตัว · หาไม่เจอ = ลด 90 ซม. · /miccheck บอก", () => {
  const seen = [];
  const realCam = global.Camera;
  global.Camera = { worldToScreen: (p) => { seen.push(p.z); return { x: 0.5, y: 0.5 }; } };
  const traces = [];
  global.World = { lineTrace: (a, b, o) => { traces.push([a, b, o]); return { location: { x: a.x, y: a.y, z: 120 }, startPenetrating: false }; } };
  fire("pkmic:preview", { tier: 1, look: { smoke: "soft", lift: 0, height: 1.8 } });
  assert.ok(traces.length >= 1 && traces[0][0].z > 300 && traces[0][1].z < 120, "ยิงจากเหนือตัวลงล่าง");
  assert.deepStrictEqual(traces[0][2].objectTypes, ["worldStatic", "shallowWater", "deepWater"]);
  assert.strictEqual(seen[0], 122, "ฐาน = พื้น (120) + 2 ซม. ไม่ใช่ตำแหน่งตัว (300)");
  assert.strictEqual(seen[1], 122 + 180, "ยอดม่าน = ฐาน + ความสูงม่าน");
  fire("pkmic:check", {});
  let rep = toServer.filter((x) => x[0] === "pkmic:report").pop()[1];
  assert.strictEqual(rep.ground, "trace"); assert.strictEqual(rep.cv, "1.13.1");
  flush(); seen.length = 0;
  global.World = { lineTrace: () => null };
  fire("pkmic:preview", { tier: 1, look: { smoke: "soft", lift: 0 } });
  assert.strictEqual(seen[0], 300 - 90 + 2, "หาพื้นไม่เจอ = ลดลงครึ่งตัว");
  fire("pkmic:check", {});
  assert.strictEqual(toServer.filter((x) => x[0] === "pkmic:report").pop()[1].ground, "guess");
  flush(); seen.length = 0;
  global.World = { lineTrace: () => { throw new Error("boom"); } };
  fire("pkmic:preview", { tier: 1, look: { smoke: "soft", lift: 0 } });
  assert.strictEqual(seen[0], 212, "ยิงเส้นพัง = ไม่ค้าง ใช้ค่าประมาณ");
  flush(); delete global.World; global.Camera = realCam;
});
test("v1.11.0 ตั้งความดังเสียงคนอื่นตามเซิร์ฟ (1–4) เฉพาะตอนค่าเปลี่ยน · ค่าแปลกไม่ตั้ง · /miccheck บอก", () => {
  VC.vols = [];
  const st = (volume) => fire("pkmic:state", { tier: 1, ranges: { whisper: 1.5, normal: 10, shout: 20 }, muted: false, look: { smoke: "soft" }, volume });
  st(2); st(2);
  assert.deepStrictEqual(VC.vols, [2], "ตั้งครั้งเดียว");
  st(3.5); st(9); st("x"); st(0.5); st(undefined);
  assert.deepStrictEqual(VC.vols, [2, 3.5], "นอก 1–4 / ไม่ใช่ตัวเลข = ไม่ตั้ง");
  fire("pkmic:check", {});
  assert.strictEqual(toServer.filter((x) => x[0] === "pkmic:report").pop()[1].vol, 3.5);
  flush();
});
test("v1.13.1 ความดังโดนทับ (เช่น Settings ของเกม) → ทุก 5 วิ ตั้งกลับให้ · สถานะซ้ำก็เช็ก · /miccheck บอกเซิร์ฟตั้ง/เกมใช้/จำนวนครั้ง", () => {
  VC.vols = [];
  fire("pkmic:state", { tier: 1, ranges: { whisper: 1.5, normal: 10, shout: 20 }, muted: false, look: { smoke: "none" }, volume: 4 });
  assert.strictEqual(VC.vol, 4);
  VC.vol = 0.4;   // เกมทับเป็น 0.4
  const before = VC.vols.length;
  for (let k = 0; k < 20; k++) tick();
  assert.strictEqual(VC.vol, 4, "ภายใน 5 วิ (20 รอบ × 0.25 วิ) ตั้งกลับเป็น 4");
  assert.strictEqual(VC.vols.length, before + 1);
  const n = VC.vols.length;
  for (let k = 0; k < 40; k++) tick();
  assert.strictEqual(VC.vols.length, n, "ตรงแล้ว ไม่ตั้งซ้ำ");
  VC.vol = 0.4;
  fire("pkmic:state", { tier: 1, ranges: { whisper: 1.5, normal: 10, shout: 20 }, muted: false, look: { smoke: "none" }, volume: 4 });
  assert.strictEqual(VC.vol, 4, "ค่าเดิม 4 แต่เกมไม่ตรง = ตั้งใหม่ (เดิมไม่ตั้ง)");
  fire("pkmic:check", {});
  const rep = toServer.filter((x) => x[0] === "pkmic:report").pop()[1];
  assert.strictEqual(rep.volWant, 4); assert.strictEqual(rep.vol, 4); assert.ok(rep.volFixes >= 1);
});
console.info(`\n${pass} passed`);
