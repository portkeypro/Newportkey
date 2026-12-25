// เทสหน้าไอคอนไมค์ (ui/mic.html) ด้วย DOM จำลอง: node test/ui.test.js
"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "..", "ui", "mic.html"), "utf8");
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const els = {};
const elListen = new Map();
// v1.8.0 แคนวาสจำลอง (ม่านควันนุ่ม): จดว่าวาดอะไรไปบ้าง
const ctxLog = [];
const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (...args) => { ctxLog.push([k, args]); return k === "createRadialGradient" ? { addColorStop: (s, c) => ctxLog.push(["stop", [s, c]]) } : undefined; }),
  set: (o, k, v) => { o[k] = v; ctxLog.push(["set:" + String(k), [v]]); return true; } });
els.fx = { id: "fx", width: 0, height: 0, style: {}, getContext: () => ctx, addEventListener() {} };
for (const id of ["mic", "top", "sub", "toast", "panel", "scale", "scaleV", "done", "cancel", "def"]) {
  els[id] = { id, className: "", textContent: "", innerHTML: "", value: "100", style: {}, rect: { left: 1700, top: 900, width: 150, height: 40 },
    getBoundingClientRect() { return this.rect; }, addEventListener: (n, h) => elListen.set(`${id}:${n}`, h) };
}
const listeners = new Map(), called = [];
const target = { innerWidth: 1920, innerHeight: 1080, addEventListener: (n, h) => { if (!listeners.has(n)) listeners.set(n, []); listeners.get(n).push(h); } };
global.window = target;
const body = { className: "" };
global.document = { body, getElementById: (id) => els[id] || null, addEventListener: target.addEventListener };
const winFire = (n, e) => (listeners.get(n) || []).forEach((h) => h(e));
const sent = (n) => called.filter((c) => c[0] === n).map((c) => (c[1] == null ? null : JSON.parse(c[1])));
global.callEvent = (n, p) => called.push([n, p]);
global.setTimeout = (fn) => { fn.later = true; return 1; };
global.clearTimeout = () => {};
new Function(script)();
const emit = (n, d) => { const e = { detail: JSON.stringify(d) }; (listeners.get(n) || []).forEach((h) => h(e)); };
let pass = 0;
function test(name, fn) { fn(); pass++; process.stdout.write(`ok - ${name}\n`); }

test("โหลดแล้วบอก client ว่าพร้อม", () => { assert.deepStrictEqual(called[0], ["m:ready", null]); });
test("ปกติ 15 ม. + ป้าย PgUp เปลี่ยนระยะ (ไม่ซ้ำ event ที่ส่งมาทั้ง window และ document)", () => {
  emit("m:state", { tier: 1, meters: 15, talking: false, muted: false, noMic: false, key: "PgUp", hidden: false });
  assert.strictEqual(els.top.textContent, "ปกติ · 15 ม.");
  assert.strictEqual(els.sub.innerHTML, "<kbd>PgUp</kbd> เปลี่ยนระยะ");
  assert.strictEqual(els.mic.className, "out t1 on");
});
test("กระซิบ 1.5 ม. กำลังพูด", () => {
  emit("m:state", { tier: 0, meters: 1.5, talking: true, muted: false, noMic: false, key: "PgUp", hidden: false });
  assert.strictEqual(els.top.textContent, "กระซิบ · 1.5 ม.");
  assert.strictEqual(els.mic.className, "out t0 on talk");
});
test("ถูกใบ้ / ไม่มีไมค์ / ซ่อน", () => {
  emit("m:state", { tier: 2, meters: 40, talking: false, muted: true, noMic: false, key: "PgUp", hidden: false });
  assert.strictEqual(els.top.textContent, "ถูกใบ้"); assert.match(els.mic.className, / off$/);
  emit("m:state", { tier: 2, meters: 40, talking: false, muted: false, noMic: true, key: "PgUp", hidden: true });
  assert.strictEqual(els.top.textContent, "ไม่มีไมค์"); assert.strictEqual(els.mic.className, "out t2 off");
});
test("ชื่อปุ่มถูก escape", () => {
  emit("m:state", { tier: 1, meters: 15, key: "<b>", hidden: false });
  assert.strictEqual(els.sub.innerHTML, "<kbd>&#60;b&#62;</kbd> เปลี่ยนระยะ");
});
test("ป้ายเด้งตอนเปลี่ยนระยะ", () => {
  emit("m:toast", { tier: 2, meters: 40 });
  assert.strictEqual(els.toast.textContent, "ระยะเสียง: ตะโกน 40 ม.");
  assert.strictEqual(els.toast.className, "out show");
});
test("ฟอนต์ไทยอยู่ในโฟลเดอร์ ui", () => {
  for (const f of ["sarabun-600-thai.woff2", "sarabun-600-latin.woff2"]) assert.ok(fs.existsSync(path.join(__dirname, "..", "ui", "fonts", f)));
});
test("ตำแหน่งที่จัดไว้ (จากเซิร์ฟ) ใช้กับไอคอน: ซ้ายบน + ขนาด", () => {
  emit("m:state", { tier: 1, meters: 10, key: "PgUp", hidden: false, layout: { x: 0.1, y: 0.2, s: 1.5 } });
  const st = els.mic.style;
  assert.deepStrictEqual([st.left, st.top, st.right, st.bottom, st.transform, st.transformOrigin], ["10vw", "20vh", "auto", "auto", "scale(1.5)", "top left"]);
  emit("m:state", { tier: 1, meters: 10, key: "PgUp", hidden: false, layout: null });
  assert.deepStrictEqual([st.left, st.right, st.transform], ["", "", ""], "ไม่มีตำแหน่ง = มุมขวาล่าง ขนาดปกติ");
});
test("/micedit: ลากไอคอน + ย่อขยาย + เสร็จ = ส่งตำแหน่ง", () => {
  emit("m:edit", { on: true, layout: null });
  assert.strictEqual(body.className, "edit");
  assert.strictEqual(els.scaleV.textContent, "100%");
  elListen.get("mic:pointerdown")({ clientX: 1710, clientY: 910 });   // จับห่างมุมซ้ายบน 10,10
  winFire("pointermove", { clientX: 210, clientY: 110 });
  winFire("pointerup", {});
  assert.strictEqual(els.mic.style.left, `${(200 / 1920) * 100}vw`);
  elListen.get("scale:input")({ target: { value: "150" } });
  assert.strictEqual(els.scaleV.textContent, "150%");
  assert.strictEqual(els.mic.style.transform, "scale(1.5)");
  elListen.get("done:click")();
  const l = sent("m:layout").pop();
  assert.ok(Math.abs(l.x - 200 / 1920) < 1e-9 && Math.abs(l.y - 100 / 1080) < 1e-9 && l.s === 1.5, JSON.stringify(l));
  assert.ok(sent("m:editDone").length === 1);
  assert.strictEqual(body.className, "");
});
test("ลากออกนอกจอไม่ได้ · ยกเลิก = กลับที่เดิม ไม่ส่ง", () => {
  emit("m:edit", { on: true, layout: { x: 0.1, y: 0.1, s: 1 } });
  elListen.get("mic:pointerdown")({ clientX: 1710, clientY: 910 });
  winFire("pointermove", { clientX: 99999, clientY: -500 });
  const d = window.__mic.state().draft;
  assert.ok(d.x <= 1 - 150 / 1920 + 1e-9 && d.y === 0, JSON.stringify(d));
  const n = sent("m:layout").length;
  winFire("keydown", { key: "Escape" });
  assert.strictEqual(sent("m:layout").length, n);
  assert.strictEqual(els.mic.style.left, "10vw");
});
test("ปุ่มมุมขวาล่าง + เสร็จ = ล้างตำแหน่ง", () => {
  emit("m:edit", { on: true, layout: { x: 0.1, y: 0.1, s: 1.2 } });
  elListen.get("def:click")();
  assert.strictEqual(els.mic.style.left, "");
  elListen.get("done:click")();
  assert.deepStrictEqual(sent("m:layout").pop(), { reset: true });
});
test("เข้าแล้วกดเสร็จเลย (ไม่ได้ขยับ) ไม่ส่งอะไร", () => {
  const n = sent("m:layout").length;
  emit("m:edit", { on: true, layout: null });
  elListen.get("done:click")();
  assert.strictEqual(sent("m:layout").length, n);
});
assert.ok(!called.some((c) => c[0] === "m:error"), JSON.stringify(called));
test("v1.8.0 ม่านควันนุ่ม: ได้ตำแหน่งขอบวงแล้ววาดริ้วควันเบลอ สีตามที่ส่งมา · ปิดแล้วจางหมด หยุดวาด", () => {
  const frames = []; let clock = 1000;
  global.requestAnimationFrame = (f) => frames.push(f);
  const run = (n, dt) => { for (let k = 0; k < n && frames.length; k++) { clock += dt; frames.shift()(clock); } };
  const orig = Math.random; Math.random = () => 0.3;
  emit("m:smoke", { on: true, pts: [[0.5, 0.7, 0.5, 0.4], null, [0.3, 0.65, 0.3, 0.45]], rgb: [115, 173, 255], a: 0.8, size: 1.5, fade: 1 });
  assert.strictEqual(frames.length, 1, "เริ่มวาด");
  run(30, 80);
  assert.strictEqual(els.fx.width, 1920); assert.strictEqual(els.fx.height, 1080);
  const fx = window.__mic.fx;
  assert.ok(fx.parts.length > 0 && fx.parts.every((p) => p.i !== 1), "จุดที่อยู่นอกจอไม่มีควัน");
  assert.ok(ctxLog.some(([k, a]) => k === "stop" && /rgba\(115,173,255,0\.\d+/.test(a[1])), "สีตามระยะ");
  assert.ok(ctxLog.some(([k, a]) => k === "scale" && a[1] === 2.2), "ริ้วยืดสูงน้อยลง (ม่านฟุ้ง)");
  assert.ok(fx.parts.some((p) => p.f > 0 && p.f < 1), "v1.9.0 ควันเกิดระหว่างจุด");
  assert.ok(ctxLog.some(([k]) => k === "lineTo"), "v1.10.0 แถบเรืองแสงตามขอบวง");
  assert.ok(ctxLog.some(([k]) => k === "stroke"), "v1.10.0 วาดแถบ");
  emit("m:smoke", { on: false });
  run(200, 80);
  assert.strictEqual(fx.parts.length, 0, "ปิดแล้วควันจางหมด");
  assert.strictEqual(frames.length, 0, "หยุดวาด");
  assert.strictEqual(fx.run, false);
  Math.random = orig;
});
test("v1.8.0 ม่านควันนุ่ม: ค่าแปลกไม่ทำหน้าพัง (จุดมั่ว · สีมั่ว · ไม่มีจุด)", () => {
  const frames = []; global.requestAnimationFrame = (f) => frames.push(f);
  emit("m:smoke", { on: true, pts: "x", rgb: ["a", 999, -5], a: "zz", size: 99 });
  const fx = window.__mic.fx;
  assert.deepStrictEqual(fx.rgb, [0, 255, 0]); assert.strictEqual(fx.size, 2.5); assert.deepStrictEqual(fx.pts, []);
  for (let k = 0; k < 5 && frames.length; k++) frames.shift()(5000 + k * 80);
  emit("m:smoke", { on: false });
  for (let k = 0; k < 50 && frames.length; k++) frames.shift()(6000 + k * 80);
  assert.strictEqual(frames.length, 0);
});
console.info(`\n${pass} passed`);
