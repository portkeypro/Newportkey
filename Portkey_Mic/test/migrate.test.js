// เทสย้ายค่าเดิม (v1.6.0): เซิร์ฟที่ยังใช้ม่านควันของเกม (ค่าเริ่มต้นเดิม) เปลี่ยนเป็นม่านควันสีตามวงครั้งเดียว
"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), "pkmic-mig-"));
process.env.PKMIC_DATA_DIR = DATA;
fs.writeFileSync(path.join(DATA, "config.json"), JSON.stringify({ whisper: 1.5, normal: 10, shout: 20, look: { smoke: "curtain", fx: "/Game/VFX/A.A" } }));
global.setTimeout = () => 0; global.clearTimeout = () => {}; global.setInterval = () => 0; global.clearInterval = () => {};
console.log = () => {}; console.warn = () => {}; console.error = () => {};
global.Events = { on() {}, onClient() {} };
global.PlayerManager = { getAll: () => [] };
global.Exports = { register() {}, get: () => null };
const S = require("../server/main.js");
let pass = 0;
function test(name, fn) { fn(); pass++; process.stdout.write(`ok - ${name}\n`); }
test("ม่านควันของเกม (ค่าเดิม) → ม่านควันสีตามวง · ควันที่เลือกไว้ยังจำไว้", () => {
  assert.strictEqual(S.config.look.smoke, "veil");
  assert.strictEqual(S.config.veilMigrated, true);
  assert.deepStrictEqual(S.config.look.fxs, ["/Game/VFX/A.A", "/Game/VFX/A.A", "/Game/VFX/A.A"]);
});
test("ย้ายแล้วครั้งเดียว: แอดมินเลือกม่านควันของเกมเองทีหลัง ไม่โดนเปลี่ยนกลับ", () => {
  S.setLook({ ...S.look(), smoke: "curtain" }, null);
  assert.strictEqual(S.config.look.smoke, "curtain");
  assert.strictEqual(S.config.veilMigrated, true);
});
console.info(`\n${pass} passed`);
