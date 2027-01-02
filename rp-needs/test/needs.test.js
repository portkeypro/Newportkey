'use strict';
// rp-needs v1.0.0 — ทดสอบด้วย: node --test test/
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const core = require('../server/needs-core.js');
const { start } = require('../server/needs-server.js');
const { createStorage } = require('../server/storage.js');

const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'config.json'), 'utf8'));
// v1.6.0: config.json บนเซิร์ฟถูกแอดมินแก้ได้ (ความเร็วที่ลด) · เทสใช้ค่าคงที่ของตัวเอง ไม่ขึ้นกับค่าที่ตั้งในเกม
cfg.decayPerMinute = { food: 1, water: 1.4, energy: 0.5 };
cfg.restRegenPerMinute = 8; cfg.restDecayFactor = 0.5; cfg.warnAt = 30; cfg.critAt = 10;

test('ลดค่าตามเวลา และไม่ต่ำกว่า 0', () => {
  const n = core.tick(core.createNeeds(), 10, cfg);
  assert.strictEqual(n.food, 90);
  assert.strictEqual(n.water, 86);
  assert.strictEqual(core.tick(n, 1000, cfg).food, 0);
});

test('พักแล้วพลังงานเพิ่ม และอาหารลดช้าลง', () => {
  const n = core.tick({ food: 50, water: 50, energy: 20 }, 2, cfg, { resting: true });
  assert.strictEqual(n.energy, 36);
  assert.strictEqual(n.food, 49);
});

test('ระดับ ok / warn / crit / out', () => {
  assert.deepStrictEqual([50, 29, 9, 0].map((v) => core.level(v, cfg)), ['ok', 'warn', 'crit', 'out']);
});

function sim(extra = {}) {
  const handlers = {};
  const sent = [];
  const chats = [];
  let clock = 0;
  const bridge = {
    onJoin: (f) => (handlers.join = f),
    onLeave: (f) => (handlers.leave = f),
    onCommand: (f) => (handlers.cmd = f),
    chat: (p, m) => chats.push(m),
    name: (p) => p.nickname,
    key: (p) => p.accountId,
    toClient: (p, e, d) => sent.push({ e, d }),
    setSlow: () => {},
  };
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rpn-')), 'players.json');
  const storage = createStorage(file);
  const api = start({
    bridge, cfg: { ...cfg, admins: ['admin1'], hudMode: 'hud', ...extra }, storage,
    now: () => clock, setIntervalFn: () => 0
  });
  return { bridge, handlers, sent, chats, api, storage, advance: (min) => (clock += min * 60000), file };
}

test('เซิร์ฟเวอร์จำลอง: เข้า → ลด → กิน → ออกแล้วบันทึก', () => {
  const s = sim();
  const p = { accountId: 'acc-1', nickname: 'Luna' };
  s.handlers.join(p);
  assert.deepStrictEqual(s.sent.at(-1).d, { food: 100, water: 100, energy: 100 });

  s.advance(55); s.api._tickAll();
  assert.strictEqual(s.chats.length, 0, 'v1.13.0 ไม่แจ้งเตือนเองแล้ว (sixski-hud เตือนที่เดียว)');
  assert.strictEqual(s.sent.at(-1).d.water, 23);

  // v1.11.0 ไม่มี /eat /drink /use แล้ว: พิมพ์แล้วค่าไม่เปลี่ยน ไม่มีข้อความ
  const said = s.chats.length;
  for (const c of ['eat', 'drink', 'use']) s.handlers.cmd(p, c, ['butterbeer']);
  assert.strictEqual(s.sent.at(-1).d.water, 23); assert.strictEqual(s.chats.length, said);
  assert.strictEqual(s.api.consume, undefined);
  s.api.add(p, 'water', 25);   // ไอเท็มในกระเป๋าเติมผ่าน api.add เหมือนเดิม
  assert.strictEqual(s.sent.at(-1).d.water, 48);

  s.handlers.leave(p);
  const saved = JSON.parse(fs.readFileSync(s.file, 'utf8'))['acc-1'];
  assert.strictEqual(saved.water, 48);
  s.api._stop();
});

test('v1.10.0: ค่าหมด = ค้างที่ 0 ไม่หมดสติเอง · ไม่มีช่องหมดสติเหลือ', () => {
  const s = sim();
  const p = { accountId: 'acc-3', nickname: 'Dean' };
  s.handlers.join(p);
  s.advance(80); s.api._tickAll();
  assert.ok(!s.chats.some((m) => m.includes('หมดสติ')));
  assert.strictEqual(s.api.get(p).water, 0);
  assert.strictEqual(s.api.getConfig().faint, undefined);
  assert.strictEqual(s.api.setFaintSuppressed, undefined);
  assert.strictEqual(s.api.setConfig({ faint: { resetTo: 50 }, warnAt: 40 }).ok, true);
  assert.strictEqual(s.api.getConfig().faint, undefined);
});

test('/setneeds ใช้ได้เฉพาะแอดมิน', () => {
  const s = sim();
  const a = { accountId: 'admin1', nickname: 'Admin' };
  const p = { accountId: 'acc-3', nickname: 'Ginny' };
  s.handlers.join(a); s.handlers.join(p);
  s.handlers.cmd(p, 'setneeds', ['Ginny', '1', '1', '1']);
  assert.ok(s.chats.at(-1).includes('แอดมิน'));
  s.handlers.cmd(a, 'setneeds', ['Ginny', '50', '40', '30']);
  assert.deepStrictEqual(s.sent.at(-1).d, { food: 50, water: 40, energy: 30 });
});

test('โหมด chat: ไม่ส่งไป HUD แต่แจ้งสถานะในแชท', () => {
  const s = sim({ hudMode: 'chat', chatStatusMinutes: 5, chatStatusOnlyLow: false });
  const p = { accountId: 'acc-4', nickname: 'Hermione' };
  s.handlers.join(p);
  assert.strictEqual(s.sent.length, 0, 'ไม่ควรส่งอะไรไป client');
  assert.ok(s.chats.at(-1).includes('อาหาร 100%'));
  s.advance(20); s.api._tickAll(); s.api._statusAll();
  assert.ok(s.chats.at(-1).includes('น้ำ 72%'));
  s.handlers.cmd(p, 'needs', []);
  assert.ok(s.chats.at(-1).startsWith('🍗'));
});

test('โหมด chat + chatStatusOnlyLow: แจ้งเฉพาะตอนค่าต่ำ', () => {
  const s = sim({ hudMode: 'chat', chatStatusOnlyLow: true });
  const p = { accountId: 'acc-5', nickname: 'Draco' };
  s.handlers.join(p);
  const before = s.chats.length;
  s.api._statusAll();
  assert.strictEqual(s.chats.length, before, 'ค่ายังสูง ไม่ควรแจ้ง');
  s.advance(55); s.api._tickAll(); s.api._statusAll();
  assert.ok(s.chats.at(-1).startsWith('🍗'));
});

test('v1.8.0 setFrozen (อมตะของแอดมิน): ข้าวน้ำไม่ลด · ปิดแล้วลดต่อจากค่าเดิม ไม่ลดย้อนหลัง', () => {
  const s = sim();
  const p = { accountId: 'acc-g', nickname: 'Admin' };
  s.handlers.join(p);
  assert.strictEqual(s.api.setFrozen(p, true), true);
  assert.strictEqual(s.api.isFrozen(p), true);
  s.advance(120); s.api._tickAll();
  assert.deepStrictEqual(s.api.get(p).food, 100);
  assert.deepStrictEqual(s.api.get(p).water, 100);
  s.api.setFrozen(p, false);
  s.advance(1); s.api._tickAll();
  assert.ok(s.api.get(p).water < 100 && s.api.get(p).water > 90, `ลดแค่ 1 นาที: ${s.api.get(p).water}`);
  assert.strictEqual(s.api.setFrozen({ accountId: 'nobody' }, true), false);
});

test('v1.9.0 ลดตามกิจกรรม: ยืน 0.5 · เดิน 1 · วิ่ง 1.25 · ทำงานอยู่กับที่ 1.25 · ไม้กวาด / วาร์ป / อ่านตำแหน่งไม่ได้ = 1', () => {
  const P = (x, area = 'O') => ({ x, y: 0, z: 0, area });
  assert.strictEqual(core.activityOf(P(0), P(10), 2, false), 'idle');
  assert.strictEqual(core.activityOf(P(0), P(400), 2, false), 'walk');
  assert.strictEqual(core.activityOf(P(0), P(1200), 2, false), 'run');
  assert.strictEqual(core.activityOf(P(0), P(9000), 2, false), 'walk');
  assert.strictEqual(core.activityOf(P(0), P(0, 'H'), 2, false), 'walk');
  assert.strictEqual(core.activityOf(null, P(0), 2, false), 'walk');
  assert.strictEqual(core.activityOf(P(0), P(0), 2, true), 'run');
  const s = sim(), p = { accountId: 'acc-9', nickname: 'Neville' };
  s.bridge.pos = () => p.at; p.at = P(0);
  s.handlers.join(p); s.api._tickAll();
  const food = () => s.api.get(p).food;
  s.advance(20); s.api._tickAll(); assert.strictEqual(food(), 90, 'ยืนเฉยๆ 20 นาที');
  s.api.work(p, 300); s.advance(4); s.api._tickAll(); assert.strictEqual(food(), 85, 'ทำงาน 4 นาที');
  s.advance(10); s.api._tickAll(); assert.strictEqual(food(), 80, 'เลิกทำงานแล้วยืนเฉยๆ');
});

test('v1.9.0 ตั้งตัวคูณได้ · ค่าผิดใช้ค่าเดิม · config เก่าที่ไม่มีช่องนี้ได้ค่าเริ่มต้น', () => {
  const s = sim({ activity: undefined });
  assert.deepStrictEqual(s.api.getConfig().activity, { idle: 0.5, walk: 1, run: 1.25 });
  s.api.setConfig({ activity: { run: 2 } });
  assert.deepStrictEqual(s.api.getConfig().activity, { idle: 0.5, walk: 1, run: 2 });
  s.api.setConfig({ activity: { idle: 'abc', walk: -5 } });
  assert.deepStrictEqual(s.api.getConfig().activity, { idle: 0.5, walk: 0, run: 2 });
});

test('v1.9.1 restart ตอนมีคนออนไลน์: ได้ค่าเดิมกลับมาเอง · ปิดแล้วบันทึกค่าล่าสุด · เข้าซ้ำไม่พัง', () => {
  const H = {}, player = { accountId: 'a1', nickname: 'H' }, data = {};
  const bridge = { onJoin: (f) => (H.join = f), onLeave() {}, onCommand() {}, onStop: (f) => (H.stop = f), all: () => [player, null], chat() {}, name: (p) => p.nickname, key: (p) => p.accountId, toClient() {}, setSlow() {} };
  const storage = { load() {}, get: (k) => data[k], set: (k, v) => (data[k] = v), save: () => (H.saved = true) };
  const go = () => start({ bridge, cfg: { ...cfg, hudMode: 'hud' }, storage, now: () => 0, setIntervalFn: () => 0 });
  const a = go(); assert.strictEqual(a.get(player).food, 100); a.add(player, 'food', -60); H.stop(); assert.ok(H.saved);
  const b = go(); assert.strictEqual(b.get(player).food, 40); H.join(player); assert.strictEqual(b.get(player).food, 40);
});

test('v1.13.1 คำสั่งผ่าน chatCommand ตอบในแชท · ออกเกม (playerDisconnected) = เลิกลดค่า · สิทธิ์และเลขบนหัวจาก sixski-admin', () => {
  const H = {}, old = { Events: globalThis.Events, Exports: globalThis.Exports };
  globalThis.Events = { on: (n, f) => (H[n] = f) };
  globalThis.Exports = { get: () => ({ can: (p, k) => k === 'needs' && p.accountId === 'a', sidOf: (p) => (p.accountId === 'a' ? 1 : 2) }) };
  try {
    const bridge = require('../server/bridge.js'), mk = (id) => ({ accountId: id, nickname: id + ' name', chat: [], ev: [], sendChat(m) { this.chat.push(m); }, emit(e, d) { this.ev.push([e, d]); } });
    bridge.all = () => [];
    const api = start({ bridge, cfg: { ...cfg, admins: [], hudMode: 'hud' }, storage: { load() {}, get: () => undefined, set() {}, save() {} }, now: () => 0, setIntervalFn: () => 0 });
    const a = mk('a'), b = mk('b'); H.playerConnect(a); H.playerConnect(b);
    H.chatCommand(b, '/needs', 'needs'); assert.match(b.chat.at(-1), /^\[needs\] .*อาหาร/);
    H.chatCommand(b, '/setneeds 2 5 5 5', 'setneeds'); assert.match(b.chat.at(-1), /สำหรับแอดมิน/);
    H.chatCommand(a, '/setneeds 2 50 40 30', 'setneeds'); assert.match(a.chat.at(-1), /ตั้งค่าให้ b name/); assert.strictEqual(api.get(b).water, 40);
    H.chatCommand(a, '/setneeds 2 x 40 30', 'setneeds'); assert.match(a.chat.at(-1), /ใช้: /); assert.strictEqual(api.get(b).water, 40);
    H.chatCommand(a, '/rest', 'rest'); assert.match(a.chat.at(-1), /นั่งพัก/);
    assert.ok(![...a.ev, ...b.ev].some(([e]) => e === 'rp-needs:notice'));
    H.playerDisconnected(b); assert.strictEqual(api.get(b), null);
  } finally { Object.assign(globalThis, old); }
});
