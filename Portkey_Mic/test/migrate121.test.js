// เทสย้ายค่าเดิม (v1.12.1): ความดัง 2 → 4 เท่า · ล้าง /micvol ครั้งเดียว
// (เดิม v1.10.0): ความเข้ม 80% → 150% · ความหนาริ้วต่ำกว่า ×1 → ×1.5 ครั้งเดียว
// (เดิม v1.7.0): เซิร์ฟที่ใช้ม่านรูปทรง (veil) + ความสูง −85 + ขนาด 1 (ค่าเริ่มต้นเดิม) เปลี่ยนเป็นควันจริงของเกม ความสูง 0 ขนาด 1.5 ครั้งเดียว
"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), "pkmic-mig121-"));
process.env.PKMIC_DATA_DIR = DATA;
fs.writeFileSync(path.join(DATA, "players.json"), JSON.stringify({ c5: { name: "A", tier: 1, muted: false, vol: 1.5 }, c6: { name: "B", tier: 2, muted: true } }));
fs.writeFileSync(path.join(DATA, "config.json"), JSON.stringify({ whisper: 1.5, normal: 10, shout: 20, look: { smoke: "soft", lift: 0, size: 0.4, strength: 0.8, height: 1.8 }, veilMigrated: true, smokeV17: true, smokeV18: true, smokeV110: true, volume: 2 }));
global.setTimeout = () => 0; global.clearTimeout = () => {}; global.setInterval = () => 0; global.clearInterval = () => {};
console.log = () => {}; console.warn = () => {}; console.error = () => {};
global.Events = { on() {}, onClient() {} };
global.PlayerManager = { getAll: () => [] };
global.Exports = { register() {}, get: () => null };
const S = require("../server/main.js");
let pass = 0;
function test(name, fn) { fn(); pass++; process.stdout.write(`ok - ${name}\n`); }
test("v1.12.1 เซิร์ฟที่ยังเป็น 2 เท่า → 4 · ล้าง /micvol ที่ตั้งไว้ · ข้อมูลอื่นของตัวละครอยู่ครบ", () => {
  assert.strictEqual(S.config.volume, 4);
  assert.strictEqual(S.config.volV121, true);
  assert.strictEqual(S.players.c5.vol, undefined);
  assert.deepStrictEqual([S.players.c5.name, S.players.c6.tier, S.players.c6.muted], ["A", 2, true]);
});
test("ย้ายแล้วครั้งเดียว: แอดมินตั้ง 2 เท่าเองทีหลัง ไม่โดนเปลี่ยนกลับ", () => {
  S.setVolume(2, null);
  assert.strictEqual(S.config.volume, 2);
});
console.info(`\n${pass} passed`);
