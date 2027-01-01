'use strict';
// rp-needs v1.7.0 — ค่าที่แอดมินตั้งต้องอยู่รอดหลัง restart และหลังอัปเดตที่เขียน config.json ทับ
// รัน: node --test test/
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const SRC = path.join(__dirname, '..');

function setup() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rpn-set-'));
  const res = path.join(root, 'resources', 'rp-needs');
  fs.mkdirSync(res, { recursive: true });
  fs.cpSync(path.join(SRC, 'server'), path.join(res, 'server'), { recursive: true });
  for (const f of ['config.json', 'package.json']) fs.copyFileSync(path.join(SRC, f), path.join(res, f));
  return { root, res };
}
const logs = [];
const apis = [];
test.after(() => { for (const a of apis) try { a._stop(); } catch (_) { /* ok */ } });
function boot(env) {
  const prev = process.cwd();
  process.chdir(env.root);
  globalThis.Events = { on() {}, onClient() {}, emitClient() {} };
  globalThis.Exports = { register() {} };
  const oldLog = console.log, oldErr = console.error;
  console.log = (...a) => logs.push(a.join(' ')); console.error = (...a) => logs.push('ERR ' + a.join(' '));
  try {
    for (const k of Object.keys(require.cache)) if (k.startsWith(env.res)) delete require.cache[k];
    require(path.join(env.res, 'server', 'main.js'));
    apis.push(globalThis.rpNeeds);
    return globalThis.rpNeeds;
  } finally { console.log = oldLog; console.error = oldErr; process.chdir(prev); }
}

test('ตั้งค่าแล้ว restart ค่ายังอยู่', () => {
  const env = setup();
  let api = boot(env);
  const r = api.setConfig({ warnAt: 45, critAt: 15, decayPerMinute: { food: 2.5 } });
  assert.strictEqual(r.ok, true);
  api._stop();
  api = boot(env);
  const c = api.getConfig();
  assert.strictEqual(c.warnAt, 45);
  assert.strictEqual(c.critAt, 15);
  assert.strictEqual(c.decayPerMinute.food, 2.5);
  api._stop();
});

test('อัปเดตเขียน config.json ทับ ค่าที่ตั้งในเกมยังอยู่', () => {
  const env = setup();
  let api = boot(env);
  api.setConfig({ warnAt: 40, decayPerMinute: { water: 3 } });
  // ค่าเก่าจากรุ่นก่อน (ของกิน + กินฟรี) ในไฟล์เดิม: ข้ามไป ไม่พัง
  const sf = path.join(env.root, 'data', 'rp-needs', 'settings.json'), old = JSON.parse(fs.readFileSync(sf, 'utf8'));
  fs.writeFileSync(sf, JSON.stringify({ ...old, freeConsume: true, items: { bread: { label: 'ขนมปัง', food: 20 } } }));
  api._stop();
  fs.copyFileSync(path.join(SRC, 'config.json'), path.join(env.res, 'config.json')); // เหมือน update-all / git ทับไฟล์
  api = boot(env);
  const c = api.getConfig();
  assert.strictEqual(c.warnAt, 40);
  assert.strictEqual(c.decayPerMinute.water, 3);
  assert.strictEqual(c.decayPerMinute.food, JSON.parse(fs.readFileSync(path.join(SRC, 'config.json'), 'utf8')).decayPerMinute.food);
  assert.ok(!('items' in c) && !('freeConsume' in c));
  assert.ok(fs.existsSync(path.join(env.root, 'data', 'rp-needs', 'settings.json')), 'settings.json อยู่ใน data/rp-needs');
  api._stop();
});

test('บันทึกไม่ได้ = แจ้งกลับ ไม่เงียบ', () => {
  const env = setup();
  const api = boot(env);
  const dir = path.join(env.root, 'data', 'rp-needs', 'settings.json');
  fs.mkdirSync(dir, { recursive: true }); // เป็นโฟลเดอร์ เขียนไฟล์ทับไม่ได้
  const oldErr = console.error; console.error = (...a) => logs.push('ERR ' + a.join(' '));
  let r; try { r = api.setConfig({ warnAt: 33 }); } finally { console.error = oldErr; }
  assert.strictEqual(r.ok, false);
  assert.match(r.error, /บันทึกค่าไม่ได้/);
  assert.ok(logs.some((l) => l.startsWith('ERR') && l.includes('save settings failed')));
  api._stop();
});

test('settings.json เสีย = ใช้ config.json และแจ้งใน console', () => {
  const env = setup();
  fs.mkdirSync(path.join(env.root, 'data', 'rp-needs'), { recursive: true });
  fs.writeFileSync(path.join(env.root, 'data', 'rp-needs', 'settings.json'), '{oops');
  const api = boot(env);
  assert.strictEqual(api.getConfig().warnAt, JSON.parse(fs.readFileSync(path.join(SRC, 'config.json'), 'utf8')).warnAt);
  assert.ok(logs.some((l) => l.includes('settings.json is broken')));
  api._stop();
});
