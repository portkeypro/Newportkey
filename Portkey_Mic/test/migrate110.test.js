// เทสย้ายค่าเดิม (v1.10.0): ความเข้ม 80% → 150% · ความหนาริ้วต่ำกว่า ×1 → ×1.5 ครั้งเดียว
// (เดิม v1.7.0): เซิร์ฟที่ใช้ม่านรูปทรง (veil) + ความสูง −85 + ขนาด 1 (ค่าเริ่มต้นเดิม) เปลี่ยนเป็นควันจริงของเกม ความสูง 0 ขนาด 1.5 ครั้งเดียว
"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), "pkmic-mig110-"));
process.env.PKMIC_DATA_DIR = DATA;
fs.writeFileSync(path.join(DATA, "config.json"), JSON.stringify({ whisper: 1.5, normal: 10, shout: 20, look: { smoke: "soft", lift: 0, size: 0.4, strength: 0.8, height: 1.8 }, veilMigrated: true, smokeV17: true, smokeV18: true }));
global.setTimeout = () => 0; global.clearTimeout = () => {}; global.setInterval = () => 0; global.clearInterval = () => {};
console.log = () => {}; console.warn = () => {}; console.error = () => {};
global.Events = { on() {}, onClient() {} };
global.PlayerManager = { getAll: () => [] };
global.Exports = { register() {}, get: () => null };
const S = require("../server/main.js");
let pass = 0;
function test(name, fn) { fn(); pass++; process.stdout.write(`ok - ${name}\n`); }
test("v1.10.0 ค่าเดิม 80% · ×0.4 → 150% · ×1.5 ครั้งเดียว · ค่าอื่นไม่โดนแตะ", () => {
  assert.strictEqual(S.config.smokeV110, true);
  assert.deepStrictEqual([S.config.look.strength, S.config.look.size, S.config.look.lift, S.config.look.smoke], [1.5, 1.5, 0, "soft"]);
});
test("ย้ายแล้วครั้งเดียว: แอดมินตั้งกลับเป็น 80% · ×0.4 เองทีหลัง ไม่โดนเปลี่ยน", () => {
  S.setLook({ ...S.look(), strength: 0.8, size: 0.4 }, null);
  assert.deepStrictEqual([S.config.look.strength, S.config.look.size], [0.8, 0.4]);
});
console.info(`\n${pass} passed`);
