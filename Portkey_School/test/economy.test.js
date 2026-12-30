// เทสการตั้งราคาร้านไม้ให้ครั้งเดียว: node test/economy.test.js
"use strict";
const assert = require("node:assert"), fs = require("node:fs"), os = require("node:os"), path = require("node:path");
global.setTimeout = () => 1; global.clearTimeout = () => {}; global.setInterval = () => 1; global.clearInterval = () => {};
console.log = () => {}; const errors = []; console.error = (...a) => errors.push(a.join(" "));
global.PlayerManager = { getAll: () => [] };
const host = { registerPage: () => true, registerPerms: () => 1, can: (p) => p.head, log() {}, refreshPage() {}, rankOf: (p) => (p.head ? { id: "head" } : null), isHead: (p) => p.head };
global.Exports = { get: (n) => (n === "sixski-admin" ? host : null), register() {} };
const FILE = path.join(__dirname, "../server/main.js");
function boot(dir) {
  const on = {}; global.Events = { on: (n, f) => { (on[n] = on[n] || []).push(f); }, onClient() {}, emit() {} };
  process.env.PKSCHOOL_DATA_DIR = dir; delete require.cache[require.resolve(FILE)];
  const S = require(FILE); S.startUp();
  const chat = (t, head = true) => { const out = [], [c, ...a] = t.split(" "); (on.chatCommand || []).forEach((f) => f({ head, sendChat: (x) => out.push(x), emit() {} }, `/${t}`, c, a)); return out.join("\n"); };
  return { S, chat, stop: () => on.resourceStop.forEach((f) => f("Portkey_School")), disk: () => JSON.parse(fs.readFileSync(path.join(dir, "config.json"), "utf8")) };
}
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "pkeco-"));
const pr = (c, l, k) => c[l].find((x) => x.key === k).price;
let pass = 0; const test = (n, f) => { f(); pass++; process.stdout.write(`ok - ${n}\n`); };
/** เซิร์ฟเดิม v1.8.0: ให้ระบบสร้าง config ก่อน แล้วแก้ตาม fn */
function old(fn) { const d = tmp(), a = boot(d); a.stop(); fs.unlinkSync(path.join(d, "before-economy.json")); const c = a.disk(); c.wandRule = { ...c.wandRule, cur: "g", price: 7 }; c.wandStyles.forEach((x) => { x.price = 7; }); c.wandHandles.forEach((x) => { x.price = 0; }); fn(c); fs.writeFileSync(path.join(d, "config.json"), JSON.stringify(c)); return d; }

test("เกลเลียนราคาเดิม: เป็นซิกเกิ้ล ไม้แรก 1,500 ครบ 22 แบบ แบบที่เพิ่มเองไม่แตะ บันทึกลงไฟล์ · restart ไม่ทับของที่แก้ · คืนค่าได้", () => {
  const d = old((c) => c.wandStyles.push({ key: "x9", name: "ของฉัน", price: 77, on: true, colors: [{ code: "MY", name: "a", hex: "#112233" }] }));
  let w = boot(d), c = w.disk();
  assert.deepStrictEqual([c.wandRule.cur, c.wandRule.price, pr(c, "wandStyles", "spiral"), pr(c, "wandHandles", "regal"), pr(c, "wandHandles", "shell"), pr(c, "wandStyles", "x9")], ["s", 1500, 1500, 2500, 500, 77]);
  assert.ok([...c.wandStyles, ...c.wandHandles].every((x) => x.key === "x9" || x.price >= 500));
  assert.match(w.chat("economycheck"), /wand: OK[\s\S]*first wand 1500[\s\S]*22 style and handle prices set \(500-2500\), 1 kept/);
  assert.strictEqual(w.chat("economycheck", false), "");
  w.S.WAND_ACT.saveRule(null, { price: 999 }); w.stop();
  w = boot(d); assert.strictEqual(w.S.cfg.wandRule.price, 999);
  assert.match(w.chat("economyundo wand", false), /No permission/);
  assert.match(w.chat("economyundo wand"), /old values are back/); c = w.disk();
  assert.deepStrictEqual([c.wandRule.cur, c.wandRule.price, pr(c, "wandStyles", "spiral"), pr(c, "wandHandles", "regal")], ["g", 7, 7, 0]);
  w.stop(); assert.strictEqual(boot(d).S.cfg.wandRule.cur, "g", "คืนแล้ว restart ไม่ใส่ซ้ำ");
});
test("แอดมินตั้งซิกเกิ้ลและแก้ราคาเองไว้แล้ว: คงราคานั้น ใส่ให้เฉพาะช่องที่ยังเป็นราคาเก่า", () => {
  const c = boot(old((x) => { x.wandRule = { ...x.wandRule, cur: "s", price: 1200 }; x.wandHandles[0].price = 650; })).disk();
  assert.deepStrictEqual([c.wandRule.price, c.wandHandles[0].price, c.wandHandles[1].price, pr(c, "wandStyles", "classic")], [1200, 650, 500, 500]);
});
test("ไฟล์ตั้งค่าอ่านไม่ออก: ไม่แตะอะไร", () => {
  const d = tmp(); fs.writeFileSync(path.join(d, "config.json"), "{เสีย");
  const w = boot(d); assert.match(w.chat("economycheck"), /WAITING - config.json cannot be read/);
  assert.strictEqual(fs.readFileSync(path.join(d, "config.json"), "utf8"), "{เสีย");
});
assert.deepStrictEqual(errors, []);
process.stdout.write(`\n${pass} tests passed\n`);
