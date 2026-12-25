// เทสหน้าแอดมิน "แชท": node test/admin-page.test.js
"use strict";
const assert = require("node:assert"), fs = require("node:fs"), path = require("node:path");
const acts = [], toasts = [], asks = [], els = {}; let def = null;
global.document = { createElement: () => ({}), head: { appendChild() {} }, getElementById: (id) => els[id] || null };
global.window = { SX: { esc: String, act: (...a) => acts.push(a), toast: (...a) => toasts.push(a), askText: (t, m, p, fn) => asks.push(fn), registerPage: (id, d) => { assert.strictEqual(id, "chat"); def = d; } } };
new Function(fs.readFileSync(path.join(__dirname, "..", "ui", "admin-page.js"), "utf8"))();
const btn = (pkc) => ({ target: { closest: () => ({ dataset: { pkc } }) } });
assert.match(def.render(), /กำลังโหลด/);
const D = { near: 1.5, mid: 10, far: 20, seconds: 6, height: -20, size: 22, x: 20, y: 42 };
def.data({ config: { ...D }, defaults: D, limits: { near: [0.5, 100], mid: [0.5, 100], far: [0.5, 100], seconds: [2, 20], height: [-60, 150], size: [12, 40], x: [0, 3000], y: [0, 800] }, oldChat: true });
assert.match(def.render(), /id="pkc-near"[^>]*value="1.5"/); assert.match(def.render(), /Portkey_THChat/);
for (const k of Object.keys(D)) els[`pkc-${k}`] = { value: String(D[k]) };
els["pkc-far"].value = "30"; assert.ok(def.input({ target: { id: "pkc-far" } })); assert.match(def.render(), /id="pkc-far"[^>]*value="30"/, "วาดใหม่แล้วค่าที่กำลังพิมพ์ไม่หาย");
def.click(btn("save")); assert.deepStrictEqual(acts.pop(), ["chat", "save", { ...D, far: 30 }]);
els["pkc-near"].value = "50"; def.click(btn("save")); assert.strictEqual(acts.length, 0); assert.strictEqual(toasts[0][1], false);
def.click(btn("reset")); assert.strictEqual(acts.length, 0); asks[0](); assert.deepStrictEqual(acts.pop(), ["chat", "reset", {}]);
assert.strictEqual(def.click({ target: { closest: () => null } }), false);
console.log("ok - admin page");
