// เทสหน้าแอดมิน "ไมค์" (จำลองหน้าเมนู sixski-admin): node test/admin-page.test.js
"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const acts = [], toasts = [], asks = [];
let def = null;
const els = {};
global.document = { createElement: () => ({}), head: { appendChild() {} }, getElementById: (id) => els[id] || null };
global.window = { SX: { esc: (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), act: (id, t, d) => acts.push([id, t, d]), toast: (m, ok) => toasts.push([m, ok]),
  askText: (t, m, ph, fn) => asks.push([m, fn]), renderAll() {}, registerPage: (id, d) => { assert.strictEqual(id, "mic"); def = d; } } };
new Function(fs.readFileSync(path.join(__dirname, "..", "ui", "admin-page.js"), "utf8"))();
let pass = 0;
function test(name, fn) { fn(); pass++; process.stdout.write(`ok - ${name}\n`); }
const btn = (data) => ({ target: { closest: (sel) => (sel === "[data-mic]" ? { disabled: false, dataset: data } : null) } });

test("ลงหน้าแล้ว ยังไม่มีข้อมูล = กำลังโหลด", () => { assert.ok(def); assert.match(def.render(), /กำลังโหลด/); });
const D = { ranges: { whisper: 1.5, normal: 15, shout: 40 }, defaults: { whisper: 1.5, normal: 15, shout: 40 },
  limits: { whisper: [0.5, 10], normal: [5, 60], shout: [10, 120] }, voice: true,
  online: [{ key: "c1", sid: 3, name: "<b>Hermione</b>", tier: 1, muted: false, talking: true, loaded: true },
    { key: "c2", sid: 12, name: "Ron", tier: 2, muted: true, talking: false, loaded: true },
    { key: "", sid: 7, name: "Luna", tier: 0, muted: false, talking: false, loaded: false }],
  offMuted: [{ key: "c9", name: "Draco", mutedBy: "Ada" }] };
test("แสดงระยะ 3 โหมด + รายชื่อ + ชื่อถูก escape", () => {
  def.data(D);
  const h = def.render();
  assert.match(h, /id="mic-whisper" min="0.5" max="10" step="0.5" value="1.5"/);
  assert.match(h, /15 ม\./); assert.match(h, /40 ม\./);
  assert.ok(h.includes("&#60;b&#62;Hermione") && !h.includes("<b>Hermione"));
  assert.match(h, /mic-dot on/);
  assert.match(h, /🔇 ถูกใบ้/);
  assert.match(h, /กำลังโหลดตัวละคร/);
  assert.match(h, /ใบ้ไว้ \(ออฟไลน์อยู่\) 1 คน/);
});
test("บันทึกระยะจากแถบเลื่อน", () => {
  els["mic-whisper"] = { value: "2" }; els["mic-normal"] = { value: "20" }; els["mic-shout"] = { value: "50" };
  def.input({ target: { id: "mic-normal", value: "20" } });
  def.click(btn({ mic: "save" }));
  assert.deepStrictEqual(acts.pop(), ["mic", "ranges", { whisper: 2, normal: 20, shout: 50 }]);
});
test("ระยะไม่เรียง ไม่ส่ง", () => {
  els["mic-whisper"] = { value: "9" }; els["mic-normal"] = { value: "5" };
  def.click(btn({ mic: "save" }));
  assert.strictEqual(toasts.pop()[1], false);
  assert.strictEqual(acts.length, 0);
});
test("ใบ้ต้องยืนยันก่อน · เลิกใบ้กดได้เลย · คืนค่าเริ่มต้นต้องยืนยัน", () => {
  def.click(btn({ mic: "mute", key: "c1", on: "1", name: "Hermione" }));
  assert.strictEqual(acts.length, 0);
  asks.pop()[1]();
  assert.deepStrictEqual(acts.pop(), ["mic", "mute", { key: "c1", on: true }]);
  def.click(btn({ mic: "mute", key: "c9", on: "0", name: "Draco" }));
  assert.deepStrictEqual(acts.pop(), ["mic", "mute", { key: "c9", on: false }]);
  def.click(btn({ mic: "reset" }));
  asks.pop()[1]();
  assert.deepStrictEqual(acts.pop(), ["mic", "reset", {}]);
});
test("ปุ่มที่ไม่ใช่ของหน้านี้ไม่ยุ่ง", () => {
  assert.strictEqual(def.click({ target: { closest: () => null } }), false);
  assert.strictEqual(def.input({ target: { id: "other" } }), false);
});
test("v1.4.0 การ์ดวงไมค์ & ควัน: แบบควัน 9 แบบ · ควันในเกมแบ่งหมวด · ชื่อเอฟเฟกต์ถูก escape", () => {
  def.data({ ...D, look: { line: true, alpha: 0.25, seconds: 3, color: "tier", smoke: "curtain", fxs: ["", "/Game/VFX/NS_Sp.NS_Sp", ""], size: 1, lift: -85 },
    lookDefaults: { smoke: "curtain" }, lookLimits: { alpha: [0.05, 0.8], seconds: [1, 10], size: [0.3, 2.5], lift: [-200, 200] },
    styles: [["none", "ไม่มีควัน"], ["curtain", "ม่านควันบางสูง"], ["mist", "หมอกบางเรี่ยพื้น"]],
    fx: [{ cat: "smoke", name: "<i>Steam</i>", path: "/Game/VFX/NS_Steam.NS_Steam" }, { cat: "magic", name: "Sparkle", path: "/Game/VFX/NS_Sp.NS_Sp" }] });
  const h = def.render();
  assert.match(h, /💨 วงไมค์ &amp; ควัน|💨 วงไมค์ & ควัน/);
  assert.match(h, /<option value="curtain" selected>ม่านควันบางสูง \(ค่าเริ่มต้น\)/);
  assert.match(h, /optgroup label="💨 ควัน"/); assert.match(h, /optgroup label="✨ เวทมนตร์"/);
  assert.ok(h.includes("&#60;i&#62;Steam") && !h.includes("<i>Steam"));
  assert.match(h, /id="mic-l-alpha" min="0.05" max="0.8"/);
  assert.match(h, /ปุ่ม PgUp/);
  assert.match(h, /🔊 ความดังเสียง/); assert.match(h, /id="mic-vol"[^>]*min="1" max="4"/);
  // v1.5.0 ควันแยก 3 ระยะ
  assert.match(h, /id="mic-l-fx0"/); assert.match(h, /id="mic-l-fx1"/); assert.match(h, /id="mic-l-fx2"/);
  assert.match(h, /อัตโนมัติ: หาควันโทนฟ้า/); assert.match(h, /อัตโนมัติ: หาควันโทนแดงส้ม/);
  assert.ok(/id="mic-l-fx1"[^]*?value="\/Game\/VFX\/NS_Sp\.NS_Sp" selected/.test(h), "ช่องปกติเลือกไว้");
});
test("v1.4.0 ลองดู ส่งค่าที่ยังไม่บันทึก · บันทึก · คืนค่าต้องยืนยัน", () => {
  const vals = { "mic-l-line": { checked: false }, "mic-l-alpha": { value: "0.5" }, "mic-l-seconds": { value: "4" }, "mic-l-color": { value: "grey" },
    "mic-l-smoke": { value: "mist" }, "mic-l-fx0": { value: "" }, "mic-l-fx1": { value: "/Game/VFX/NS_Steam.NS_Steam" }, "mic-l-fx2": { value: "/Game/VFX/NS_Sp.NS_Sp" }, "mic-l-size": { value: "1.5" }, "mic-l-lift": { value: "-40" }, "mic-l-tier": { value: "2" } };
  Object.assign(els, vals);
  acts.length = 0;
  assert.ok(def.click(btn({ mic: "preview" })));
  assert.deepStrictEqual(acts.pop(), ["mic", "preview", { look: { line: false, alpha: 0.5, seconds: 4, color: "grey", smoke: "mist", fxs: ["", "/Game/VFX/NS_Steam.NS_Steam", "/Game/VFX/NS_Sp.NS_Sp"], size: 1.5, lift: -40 }, tier: 2 }]);
  assert.match(def.render(), /บันทึก \*/, "มีค่าที่ยังไม่บันทึก");
  assert.ok(def.click(btn({ mic: "lookSave" })));
  assert.strictEqual(acts.pop()[1], "look");
  asks.length = 0;
  assert.ok(def.click(btn({ mic: "lookReset" })));
  assert.strictEqual(acts.length, 0, "ยังไม่ส่งจนกว่าจะยืนยัน");
  asks.pop()[1]();
  assert.deepStrictEqual(acts.pop(), ["mic", "lookReset", {}]);
  for (const k of Object.keys(vals)) delete els[k];
});
test("v1.6.0 แบบม่านควันสีตามวง: โชว์แถบความเข้ม/ความสูงม่าน แทนช่องควันของเกม · เปลี่ยนแบบแล้ววาดใหม่", () => {
  def.data({ ...D, look: { line: true, alpha: 0.25, seconds: 3, color: "tier", smoke: "veil", fxs: ["", "", ""], size: 1, lift: -85, height: 1.8, strength: 0.8 },
    lookDefaults: { smoke: "veil" }, lookLimits: { alpha: [0.05, 0.8], seconds: [1, 10], size: [0.3, 2.5], lift: [-200, 200], height: [0.3, 4], strength: [0.1, 1.5] },
    styles: [["veil", "ม่านควันสีตามวง"], ["curtain", "ม่านควันบางสูง (ควันของเกม)"]], fx: [] });
  const h = def.render();
  assert.match(h, /<option value="veil" selected>ม่านควันสีตามวง \(ค่าเริ่มต้น\)/);
  assert.match(h, /id="mic-l-strength" min="0.1" max="1.5"/); assert.match(h, /id="mic-l-height" min="0.3" max="4"/);
  assert.match(h, /ความหนาริ้ว/);
  assert.ok(!/id="mic-l-fx0"/.test(h), "ไม่โชว์ช่องควันของเกม");
  let drawn = 0; window.SX.renderAll = () => { drawn++; };
  els["mic-l-smoke"] = { id: "mic-l-smoke", value: "curtain" };
  assert.ok(def.change({ target: els["mic-l-smoke"] }));
  assert.strictEqual(drawn, 1, "เปลี่ยนแบบแล้ววาดหน้าใหม่");
  assert.match(def.render(), /id="mic-l-fx0"/, "แบบควันของเกม = มีช่องควันของเกม");
  delete els["mic-l-smoke"];
});
console.info(`\n${pass} passed`);
