// เทสย้ายค่าเดิม (v1.7.0): เซิร์ฟที่ใช้ม่านรูปทรง (veil) + ความสูง −85 + ขนาด 1 (ค่าเริ่มต้นเดิม) เปลี่ยนเป็นควันจริงของเกม ความสูง 0 ขนาด 1.5 ครั้งเดียว
"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), "pkmic-mig-"));
process.env.PKMIC_DATA_DIR = DATA;
fs.writeFileSync(path.join(DATA, "config.json"), JSON.stringify({ whisper: 1.5, normal: 10, shout: 20, look: { smoke: "veil", fx: "/Game/VFX/A.A", lift: -85, size: 1 }, veilMigrated: true }));
global.setTimeout = () => 0; global.clearTimeout = () => {}; global.setInterval = () => 0; global.clearInterval = () => {};
console.log = () => {}; console.warn = () => {}; console.error = () => {};
global.Events = { on() {}, onClient() {} };
global.PlayerManager = { getAll: () => [] };
global.Exports = { register() {}, get: () => null };
const S = require("../server/main.js");
let pass = 0;
function test(name, fn) { fn(); pass++; process.stdout.write(`ok - ${name}\n`); }
test("ม่านรูปทรง (ค่าเดิม) → v1.7.0 ความสูง 0 · ขนาด 1.5 → v1.8.0 ม่านควันนุ่ม · ควันที่เลือกไว้ยังจำไว้", () => {
  assert.strictEqual(S.config.look.smoke, "soft");
  assert.strictEqual(S.config.smokeV18, true);
  assert.deepStrictEqual([S.config.look.lift, S.config.look.size], [0, 1.5]);
  assert.strictEqual(S.config.smokeV17, true);
  assert.deepStrictEqual(S.config.look.fxs, ["/Game/VFX/A.A", "/Game/VFX/A.A", "/Game/VFX/A.A"]);
});
test("ย้ายแล้วครั้งเดียว: แอดมินเลือกม่านรูปทรง/ความสูงเองทีหลัง ไม่โดนเปลี่ยนกลับ", () => {
  S.setLook({ ...S.look(), smoke: "veil", lift: -85 }, null);
  assert.strictEqual(S.config.look.smoke, "veil");
  assert.strictEqual(S.config.look.lift, -85);
  assert.strictEqual(S.config.smokeV18, true);
});
console.info(`\n${pass} passed`);
