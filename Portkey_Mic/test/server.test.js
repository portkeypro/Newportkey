// เทสจำลองเซิร์ฟ: node test/server.test.js
"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const DATA = fs.mkdtempSync(path.join(os.tmpdir(), "pkmic-"));
process.env.PKMIC_DATA_DIR = DATA;
// v1.1.0 เซิร์ฟที่ยังใช้ค่าเริ่มต้นเดิม (1.5 / 15 / 40) ต้องเปลี่ยนเป็นค่าใหม่ให้เอง
fs.writeFileSync(path.join(DATA, "config.json"), JSON.stringify({ whisper: 1.5, normal: 15, shout: 40 }));

// ---- ตัวจับเวลา: เก็บไว้ แล้วสั่งรันเอง ----
let timers = [];
global.setTimeout = (fn) => { timers.push(fn); return timers.length; };
global.clearTimeout = () => {};
global.setInterval = () => 0; global.clearInterval = () => {};
const flush = () => { for (let i = 0; i < 10 && timers.length; i++) { const t = timers; timers = []; t.forEach((f) => f()); } };
console.log = () => {}; console.warn = () => {};
const errors = []; console.error = (...a) => errors.push(a.join(" "));

// ---- ของปลอมจากเกม ----
const handlers = new Map(), client = new Map();
global.Events = { on: (n, f) => { if (!handlers.has(n)) handlers.set(n, []); handlers.get(n).push(f); }, onClient: (n, f) => client.set(n, f) };
const fire = (n, ...a) => (handlers.get(n) || []).forEach((f) => f(...a));
let players = [];
global.PlayerManager = { getAll: () => players };
const chat = [];
global.Chat = { sendToPlayer: (p, text) => chat.push([p.id, text]) };
const active = new Map();   // player.id -> character id
global.Imports = { get: (n) => (n === "hmp-core" ? { characters: { active: (p) => (active.has(p.id) ? { id: active.get(p.id) } : null) } } : null) };
// Voice ของเกม (หน่วยเซนติเมตร ตามคู่มือ)
const V = { range: 2500, tiers: [800, 2500, 6000], ptier: new Map(), muted: new Map(), calls: [] };
global.Voice = {
  getRange: () => V.range, setRange: (r) => { V.range = r; V.calls.push(["setRange", r]); },
  getTierRange: (t) => V.tiers[t], setTierRange: (t, r) => { V.tiers[t] = r; V.calls.push(["setTierRange", t, r]); },
  getPlayerTier: (p) => (V.ptier.has(p.id) ? V.ptier.get(p.id) : 1), setPlayerTier: (p, t) => { V.ptier.set(p.id, t); V.calls.push(["setPlayerTier", p.id, t]); },
  setPlayerMuted: (p, m) => { V.muted.set(p.id, m); V.calls.push(["setPlayerMuted", p.id, m]); }, isPlayerMuted: (p) => !!V.muted.get(p.id),
};
function mkPlayer(id, nick, cid, admin) {
  const p = { id, nickname: nick, connected: true, admin: !!admin, sent: [], emit(ev, data) { this.sent.push([ev, JSON.parse(data)]); } };
  if (cid) active.set(id, cid);
  return p;
}
const last = (p, ev) => { for (let i = p.sent.length - 1; i >= 0; i--) if (p.sent[i][0] === ev) return p.sent[i][1]; return null; };
const count = (p, ev) => p.sent.filter((s) => s[0] === ev).length;
// sixski-admin
const perms = new Set(), pages = new Map(); let refreshed = 0; const logs = [];
const sixski = { registerPerms: (res, list) => { for (const [k] of list) perms.add(`${res}.${k}`); return 1; },
  registerPage: (def) => { pages.set(def.id, def); return true; }, unregisterPage: (id) => pages.delete(id),
  can: (p, perm) => !!p.admin && perms.has(perm), log: (...a) => logs.push(a), refreshPage: () => { refreshed++; }, sidOf: (p) => p.id + 100,
  findPlayer: (id) => players.find((p) => String(p.id + 100) === String(id)) || null, outranks: (a, b) => !!a.head && !b.head };
const exported = {};
global.Exports = { register: (n, v) => { exported[n] = v; }, get: (res) => ({ "sixski-admin": sixski })[res] || null };

let nowShift = 0; const realNow = Date.now; Date.now = () => realNow() + nowShift;
const lastLayoutReset = () => { nowShift += 1000; };
// v1.4.0 คลังเอฟเฟกต์ของเกม
global.Fx = { catalog: () => [{ category: "fire", items: [{ name: "Torch", path: "/Game/VFX/NS_Torch.NS_Torch" }] },
  { category: "smoke", items: [{ name: "Steam Puff", path: "/Game/VFX/Env/NS_Steam_Puff.NS_Steam_Puff" }, { name: "Bad", path: "C:/evil.exe" }] }] };
const S = require("../server/main.js");
let pass = 0;
function test(name, fn) { fn(); pass++; process.stdout.write(`ok - ${name}\n`); }
const act = (p, type, data) => pages.get("mic").act(p, type, data);

test("เปิด resource: ค่าเริ่มต้นเดิมเปลี่ยนเป็น 1.5 / 10 / 20 ม. เป็นเซนติเมตร + ลงหน้า Home + สิทธิ์ + api", () => {
  flush();
  assert.strictEqual(S.unitNow(), 100);
  assert.deepStrictEqual(V.tiers, [150, 1000, 2000]);
  assert.strictEqual(V.range, 1000);
  assert.ok(pages.has("mic"));
  assert.strictEqual(pages.get("mic").name, "ไมค์");
  assert.ok(perms.has("Portkey_Mic.manage"));
  assert.strictEqual(typeof exported.api.tierOf, "function");
  { const c = JSON.parse(fs.readFileSync(path.join(DATA, "config.json"), "utf8")); assert.deepStrictEqual({ whisper: c.whisper, normal: c.normal, shout: c.shout }, { whisper: 1.5, normal: 10, shout: 20 }); }
});
test("เปิดซ้ำหลังตั้งแล้ว (เกมอ่านได้ 1000) ยังรู้ว่าเป็นเซนติเมตร · เกมที่ใช้เมตร (อ่านได้ 25) ตั้งเป็นเมตร", () => {
  assert.strictEqual(S.detectUnit(), 100);
  V.range = 25;
  assert.strictEqual(S.detectUnit(), 1);
  S.applyRanges();
  assert.deepStrictEqual(V.tiers, [1.5, 10, 20]);
  V.range = 2500; S.detectUnit(); S.applyRanges();
  assert.deepStrictEqual(V.tiers, [150, 1000, 2000]);
});

const A = mkPlayer(1, "Admin", "900", true);
const B = mkPlayer(2, "Bob", "42");
const C = mkPlayer(3, "Cat", "77");
players = [A, B, C];
test("ตัวละครโหลด: ส่งสถานะไมค์ (โหมดปกติ ระยะ ไม่ถูกใบ้)", () => {
  fire("hmp:character:loaded", { player: B, character: { id: 42, firstName: "Bob", lastName: "Ogden" } });
  fire("hmp:character:loaded", { player: A, character: { id: 900, firstName: "Ada", lastName: "Min" } });
  fire("hmp:character:loaded", { player: C, character: { id: 77, firstName: "Cat", lastName: "Lee" } });
  flush();
  const s = last(B, "pkmic:state");
  assert.deepStrictEqual({ tier: s.tier, muted: s.muted, ring: s.ring }, { tier: 1, muted: false, ring: false });
  assert.deepStrictEqual(s.ranges, { whisper: 1.5, normal: 10, shout: 20 });
});
test("กด PgUp (เกมแจ้งเปลี่ยนโหมด) → จำโหมดไว้กับตัวละคร + สั่งวาดวงระยะ", () => {
  V.ptier.set(B.id, 2);
  fire("playerVoiceTierChange", B, 2);
  assert.strictEqual(S.players.c42.tier, 2);
  assert.strictEqual(S.players.c42.name, "Bob Ogden");
  const s = last(B, "pkmic:state");
  assert.strictEqual(s.tier, 2); assert.strictEqual(s.ring, true);
  fire("playerVoiceTierChange", B, 7);   // ค่าแปลกไม่บันทึก
  assert.strictEqual(S.players.c42.tier, 2);
});
test("ออกแล้วเข้าใหม่ (player id ใหม่ ตัวละครเดิม) ได้โหมดเดิมคืน", () => {
  fire("playerDisconnect", B);
  const B2 = mkPlayer(12, "Bob", "42");
  players = [A, B2, C];
  fire("hmp:character:loaded", { player: B2, character: { id: 42, firstName: "Bob", lastName: "Ogden" } });
  flush();
  assert.ok(V.calls.some((c) => c[0] === "setPlayerTier" && c[1] === 12 && c[2] === 2));
  assert.strictEqual(last(B2, "pkmic:state").tier, 2);
});
const B2 = () => players.find((p) => p.id === 12);
test("ใบ้ผู้เล่น: เกมปิดเสียง + ผู้เล่นรู้ + จำไว้ เข้าใหม่ก็ยังโดน", () => {
  const msg = act(A, "mute", { key: "c42", on: true });
  assert.match(msg, /ใบ้ Bob Ogden/);
  assert.strictEqual(V.muted.get(12), true);
  assert.strictEqual(last(B2(), "pkmic:state").muted, true);
  assert.strictEqual(S.players.c42.muted, true);
  assert.strictEqual(S.players.c42.mutedBy, "Ada Min");
  assert.ok(logs.some((l) => l[0] === "mic"));
  fire("playerDisconnect", B2());
  const B3 = mkPlayer(22, "Bob", "42");
  players = [A, B3, C];
  fire("hmp:character:loaded", { player: B3, character: { id: 42 } });
  flush();
  assert.strictEqual(V.muted.get(22), true);
  assert.strictEqual(last(B3, "pkmic:state").muted, true);
  // ออฟไลน์อยู่ยังเห็นในหน้าแอดมิน
  players = [A, C];
  assert.deepStrictEqual(S.pageState().offMuted.map((x) => x.key), ["c42"]);
  // เลิกใบ้ตอนออฟไลน์ได้
  assert.match(act(A, "mute", { key: "c42", on: false }), /เลิกใบ้/);
  assert.strictEqual(S.players.c42.muted, false);
  players = [A, B3, C];
  S.applyPlayer(B3);
  assert.strictEqual(V.muted.get(22), false);
  assert.strictEqual(last(B3, "pkmic:state").muted, false);
});
test("ใบ้ตัวเอง / คนไม่มีสิทธิ์ / แอดมินยศสูงกว่า ไม่ได้", () => {
  assert.deepStrictEqual(act(A, "mute", { key: "c900", on: true }), { error: "ใบ้ตัวเองไม่ได้" });
  assert.deepStrictEqual(act(C, "mute", { key: "c42", on: true }), { error: "คุณไม่มีสิทธิ์ตั้งค่าไมค์" });
  C.head = true;
  assert.deepStrictEqual(act(A, "mute", { key: "c77", on: true }), { error: "ใบ้แอดมินที่ยศสูงกว่าไม่ได้" });
  C.head = false;
  assert.deepStrictEqual(act(A, "mute", { key: "c999", on: true }), { error: "ไม่พบตัวละครนี้" });
  assert.strictEqual(act(A, "nope", {}), null);
});
test("ตั้งระยะ: ตรวจค่า + เรียงลำดับ + บันทึก + ส่งให้ทุกคน", () => {
  assert.ok(act(A, "ranges", { whisper: 0.1, normal: 15, shout: 40 }).error);
  assert.ok(act(A, "ranges", { whisper: 3, normal: 2, shout: 40 }).error);
  assert.ok(act(A, "ranges", { whisper: 9, normal: 8, shout: 40 }).error);
  assert.ok(act(A, "ranges", { whisper: "x", normal: 15, shout: 40 }).error);
  assert.deepStrictEqual(V.tiers, [150, 1000, 2000], "ค่าผิดไม่เปลี่ยนของเกม");
  const before = count(C, "pkmic:state");
  assert.match(act(A, "ranges", { whisper: 2, normal: 20, shout: 50 }), /กระซิบ 2 ม\. · ปกติ 20 ม\. · ตะโกน 50 ม\./);
  assert.deepStrictEqual(V.tiers, [200, 2000, 5000]);
  assert.strictEqual(V.range, 2000);
  assert.strictEqual(count(C, "pkmic:state"), before + 1);
  assert.deepStrictEqual(last(C, "pkmic:state").ranges, { whisper: 2, normal: 20, shout: 50 });
  S.flushAll();
  { const c = JSON.parse(fs.readFileSync(path.join(DATA, "config.json"), "utf8")); assert.deepStrictEqual({ whisper: c.whisper, normal: c.normal, shout: c.shout }, { whisper: 2, normal: 20, shout: 50 }); }
  assert.match(act(A, "reset", {}), /คืนค่าระยะเริ่มต้นแล้ว \(1\.5 \/ 10 \/ 20 ม\.\)/);
  assert.deepStrictEqual(V.tiers, [150, 1000, 2000]);
});
test("ใครพูด: บอกคนอื่น (ป้ายเหนือหัว) + บอกตัวเอง · ออกกลางประโยคก็ปิดป้าย", () => {
  const B3 = players.find((p) => p.id === 22);
  fire("playerVoiceStart", B3);
  assert.deepStrictEqual(last(A, "pkmic:talk"), { id: 22, on: true });
  assert.deepStrictEqual(last(C, "pkmic:talk"), { id: 22, on: true });
  assert.strictEqual(count(B3, "pkmic:talk"), 0, "ไม่ส่งป้ายให้ตัวเอง");
  assert.deepStrictEqual(last(B3, "pkmic:self"), { on: true });
  assert.strictEqual(exported.api.isTalking(B3), true);
  const n = count(A, "pkmic:talk");
  fire("playerVoiceStart", B3);   // ซ้ำ ไม่ส่งซ้ำ
  assert.strictEqual(count(A, "pkmic:talk"), n);
  // คนเพิ่งเข้าเกมได้รู้ว่าใครพูดอยู่
  const D = mkPlayer(4, "Dan", "55"); players.push(D);
  client.get("pkmic:hello")(D);
  assert.deepStrictEqual(last(D, "pkmic:talk"), { id: 22, on: true });
  assert.ok(last(D, "pkmic:state"));
  fire("playerVoiceStop", B3);
  assert.deepStrictEqual(last(A, "pkmic:talk"), { id: 22, on: false });
  fire("playerVoiceStart", C);
  fire("playerDisconnect", C);
  assert.deepStrictEqual(last(A, "pkmic:talk"), { id: 3, on: false });
  players = players.filter((p) => p !== C && p !== D);
});
test("/miccheck: เซิร์ฟตอบทันที + ขอค่าจากเครื่องผู้เล่น + ตอบกลับเป็นภาษาคน", () => {
  const B3 = players.find((p) => p.id === 22);
  chat.length = 0;
  S.onChat(B3, "/miccheck", "miccheck");
  const text = chat.map((c) => c[1]).join("\n");
  assert.match(text, /Portkey_Mic v1\.13\.1/);
  assert.match(text, /โหมดตอนนี้: ตะโกน 20 ม\./);
  assert.match(text, /เกมตั้งไว้ 150 \/ 1000 \/ 2000 ซม\./);
  assert.ok(!/แอดมิน\]/.test(text), "คนธรรมดาไม่เห็นบรรทัดแอดมิน");
  assert.ok(last(B3, "pkmic:check"));
  chat.length = 0;
  client.get("pkmic:report")(B3, JSON.stringify({ hasMic: false, enabled: true, mode: "pushToTalk", ptt: "v", ringKey: "PgUp", view: true }));
  assert.match(chat[0][1], /ไมค์ ❌ ไม่พบ/);
  assert.match(chat[0][1], /กดค้าง V/);
  assert.match(chat[1][1], /ปุ่มเปลี่ยนระยะ: PGUP/);
  chat.length = 0;
  client.get("pkmic:report")(B3, "{}");   // ไม่ได้สั่ง /miccheck = ไม่ตอบ
  assert.strictEqual(chat.length, 0);
  S.onChat(A, "/miccheck", "miccheck");
  assert.ok(chat.some((c) => /\[แอดมิน\] หน่วยระยะของเกม: เซนติเมตร/.test(c[1])));
  chat.length = 0;
  S.onChat(A, "/other", "other");
  assert.strictEqual(chat.length, 0);
});
test("หน้าแอดมิน: รายชื่อออนไลน์ เรียงตาม ID พร้อมโหมด / พูดอยู่ / ใบ้", () => {
  const st = S.pageState();
  assert.deepStrictEqual(st.online.map((o) => o.sid), [101, 122]);
  const bob = st.online.find((o) => o.key === "c42");
  assert.strictEqual(bob.tier, 2); assert.strictEqual(bob.muted, false); assert.strictEqual(bob.name, "Bob Ogden");
  assert.deepStrictEqual(st.ranges, { whisper: 1.5, normal: 10, shout: 20 });
  assert.strictEqual(st.voice, true);
});
test("v1.3.0 /micedit /micreset /micsetdefault + จำตำแหน่งกับตัวละคร", () => {
  const B3 = players.find((p) => p.id === 22);
  chat.length = 0;
  S.onChat(B3, "/micedit", "micedit");
  assert.deepStrictEqual(last(B3, "pkmic:edit"), { on: true, layout: null });
  assert.match(chat.pop()[1], /ลากไอคอนไมค์/);
  // ค่าผิดไม่บันทึก
  for (const bad of [{ x: 2, y: 0.5, s: 1 }, { x: 0.5, y: 0.5, s: 9 }, { x: "a", y: 0, s: 1 }, null]) { lastLayoutReset(); S.onLayout(B3, JSON.stringify(bad)); }
  assert.strictEqual(S.players.c42.layout, undefined);
  lastLayoutReset();
  S.onLayout(B3, JSON.stringify({ x: 0.12345, y: 0.5, s: 1.333 }));
  assert.deepStrictEqual(S.players.c42.layout, { x: 0.123, y: 0.5, s: 1.33 });
  assert.deepStrictEqual(last(B3, "pkmic:state").layout, { x: 0.123, y: 0.5, s: 1.33 });
  // ออกแล้วเข้าใหม่ ตำแหน่งเดิม
  fire("playerDisconnect", B3);
  const B4 = mkPlayer(32, "Bob", "42"); players = [A, B4];
  fire("hmp:character:loaded", { player: B4, character: { id: 42 } }); flush();
  assert.deepStrictEqual(last(B4, "pkmic:state").layout, { x: 0.123, y: 0.5, s: 1.33 });
  // คนธรรมดาตั้งค่าเริ่มต้นไม่ได้
  chat.length = 0;
  S.onChat(B4, "/micsetdefault", "micsetdefault");
  assert.match(chat.pop()[1], /สำหรับแอดมิน/);
  assert.ok(!S.config.layout);
  // แอดมินจัดเองแล้วตั้งเป็นค่าเริ่มต้น: คนที่จัดเองไว้ไม่เปลี่ยน
  S.onLayout(A, { x: 0.8, y: 0.7, s: 0.8 });
  S.onChat(A, "/micsetdefault", "micsetdefault");
  assert.deepStrictEqual(S.config.layout, { x: 0.8, y: 0.7, s: 0.8 });
  assert.deepStrictEqual(last(B4, "pkmic:state").layout, { x: 0.123, y: 0.5, s: 1.33 });
  // B4 รีเซ็ต = ใช้ค่าเริ่มต้นของเซิร์ฟ
  chat.length = 0;
  S.onChat(B4, "/micreset", "micreset");
  assert.strictEqual(S.players.c42.layout, undefined);
  assert.deepStrictEqual(last(B4, "pkmic:state").layout, { x: 0.8, y: 0.7, s: 0.8 });
  assert.match(chat.pop()[1], /ตำแหน่งเริ่มต้นของเซิร์ฟ/);
  // ส่ง reset จากหน้าจอ
  lastLayoutReset();
  S.onLayout(B4, { x: 0.3, y: 0.3, s: 1 });
  assert.ok(S.players.c42.layout);
  lastLayoutReset();
  S.onLayout(B4, { reset: true });
  assert.strictEqual(S.players.c42.layout, undefined);
  // แอดมินเลิกจัดเอง แล้ว setdefault = กลับเป็นมุมขวาล่าง
  lastLayoutReset();
  S.onLayout(A, { reset: true });
  S.onChat(A, "/micsetdefault", "micsetdefault");
  assert.strictEqual(S.config.layout, null);
  assert.strictEqual(last(B4, "pkmic:state").layout, null);
  // ตัวละครยังไม่โหลด
  const N = mkPlayer(40, "New"); players.push(N);
  chat.length = 0;
  S.onChat(N, "/micedit", "micedit");
  assert.match(chat.pop()[1], /ยังโหลดไม่เสร็จ/);
  players = players.filter((p) => p !== N);
  fire("playerDisconnect", B4);
  const B5 = mkPlayer(22, "Bob", "42"); players = [A, B5];
  fire("hmp:character:loaded", { player: B5, character: { id: 42, firstName: "Bob", lastName: "Ogden" } }); flush();
});
test("ปิด resource: ปลดใบ้ที่ resource นี้ใบ้ไว้ + ลบหน้าแอดมิน + เซฟไฟล์", () => {
  const B3 = players.find((p) => p.id === 22);
  act(A, "mute", { key: "c42", on: true });
  assert.strictEqual(V.muted.get(22), true);
  fire("resourceStop", "Portkey_Mic");
  assert.strictEqual(V.muted.get(22), false);
  assert.ok(!pages.has("mic"));
  const saved = JSON.parse(fs.readFileSync(path.join(DATA, "players.json"), "utf8"));
  assert.strictEqual(saved.c42.muted, true, "ยังจำว่าใบ้ไว้ เปิดใหม่ใบ้อีก");
  assert.strictEqual(saved.c42.tier, 2);
  assert.ok(!JSON.stringify(saved).includes('"22"'), "ไม่เก็บ player id");
  assert.ok(B3);
});
test("console pkmic mute <ID>", () => {
  fire("resourceStart", "Portkey_Mic"); flush();
  const B3 = players.find((p) => p.id === 22);
  assert.strictEqual(V.muted.get(22), true, "เปิดใหม่ใบ้คืน");
  fire("consoleCommand", "pkmic", ["unmute", "122"]);
  assert.strictEqual(V.muted.get(22), false);
  assert.strictEqual(S.players.c42.muted, false);
  assert.ok(B3);
});
test("v1.4.0 ค่าเริ่มต้นวงไมค์ = ม่านควัน · ส่งให้ผู้เล่นพร้อมสถานะ", () => {
  assert.deepStrictEqual(S.look(), S.LOOK_DEFAULTS);
  assert.strictEqual(S.look().smoke, "soft", "v1.8.0 ค่าเริ่มต้น = ม่านควันนุ่ม (แบบตัวอย่าง)");
  assert.deepStrictEqual([S.look().lift, S.look().size], [0, 1.5], "v1.7.0 ไม่จมพื้น · ใหญ่ขึ้น");
  const p = players.find((x) => x.id === 22);
  S.applyPlayer(p);
  assert.strictEqual(last(p, "pkmic:state").look.smoke, "soft");
  assert.strictEqual(last(p, "pkmic:state").version, "1.13.1");
});
test("v1.4.0 ตรวจค่าหน้าตา: ตัดค่าเกิน · แบบควันมั่ว/path มั่ว ใช้ค่าเดิม", () => {
  const l = S.cleanLook({ line: false, alpha: 9, seconds: 0, color: "pink", smoke: "lava", fx: "C:/evil.exe", size: 0.01, lift: 999 }, S.LOOK_DEFAULTS);
  assert.deepStrictEqual(l, { line: false, alpha: 0.8, seconds: 1, color: "tier", smoke: "soft", fxs: ["", "", ""], size: 0.3, lift: 200, height: 1.8, strength: 1.5 });
  assert.deepStrictEqual([S.cleanLook({ height: 99, strength: 0 }).height, S.cleanLook({ height: 99, strength: 0 }).strength], [4, 0.1], "ตัดค่าเกิน");
  // v1.5.0 ค่าแบบเก่า (fx ช่องเดียว) = ใช้กับทุกระยะ · แยก 3 ช่อง · path มั่วในช่องเดียวใช้ค่าเดิมช่องนั้น
  assert.deepStrictEqual(S.cleanLook({ fx: "/Game/VFX/Env/NS_Steam_Puff.NS_Steam_Puff" }).fxs, Array(3).fill("/Game/VFX/Env/NS_Steam_Puff.NS_Steam_Puff"));
  assert.deepStrictEqual(S.cleanLook({ fxs: ["/Game/A.A", "C:/x", ""] }, { fxs: ["", "/Game/B.B", "/Game/C.C"] }).fxs, ["/Game/A.A", "/Game/B.B", ""]);
  assert.ok(!("fx" in S.cleanLook({ fx: "/Game/A.A" })), "ไม่เก็บช่องเก่าซ้ำ");
});
test("v1.4.0 เมนูแอดมิน: รายการควันในเกม (หมวดควันก่อน ตัด path แปลก) · บันทึก · ลองดูเห็นคนเดียว · ไม่มีสิทธิ์ทำไม่ได้", () => {
  const A2 = players.find((x) => x.admin), P = players.find((x) => !x.admin);
  S.resetFxCache();
  const st = pages.get("mic").state();
  assert.deepStrictEqual(st.fx.map((x) => x.cat), ["smoke", "fire"]);
  assert.ok(!st.fx.some((x) => x.path.includes("evil")));
  assert.ok(st.styles.some(([k]) => k === "curtain"));
  assert.strictEqual(st.look.smoke, "soft");
  assert.strictEqual(st.styles[0][0], "soft", "แบบใหม่อยู่บนสุด");
  const before = P.sent.length;
  const r = act(A2, "preview", { look: { smoke: "dark", line: false }, tier: 2 });
  assert.match(String(r), /ลองดู|ดูวง/);
  assert.deepStrictEqual(last(A2, "pkmic:preview"), { look: { ...S.LOOK_DEFAULTS, smoke: "dark", line: false }, tier: 2 });
  assert.strictEqual(P.sent.length, before, "คนอื่นไม่ได้อะไร");
  assert.strictEqual(S.look().smoke, "soft", "ลองดูไม่บันทึก");
  act(A2, "look", { ...S.look(), smoke: "mist", fxs: ["", "/Game/VFX/Env/NS_Steam_Puff.NS_Steam_Puff", ""], color: "grey" });
  assert.strictEqual(S.config.look.smoke, "mist");
  assert.deepStrictEqual(last(P, "pkmic:state").look.fxs, ["", "/Game/VFX/Env/NS_Steam_Puff.NS_Steam_Puff", ""], "ส่งให้ทุกคน");
  assert.ok(logs.some((l) => JSON.stringify(l).includes("หมอกบางเรี่ยพื้น")));
  assert.deepStrictEqual(act(P, "look", { smoke: "none" }), { error: "คุณไม่มีสิทธิ์ตั้งค่าไมค์" });
  act(A2, "lookReset", {});
  assert.deepStrictEqual(S.config.look, S.LOOK_DEFAULTS);
});
test("v1.4.0 /miccheck บอกเรื่องควันจากเครื่องผู้เล่น", () => {
  const lines = S.clientLines({ hasMic: true, enabled: true, ringKey: "[", view: true, smoke: "curtain", fxName: "Steam Puff", fxOk: true });
  assert.match(lines.join("\n"), /ปุ่มเปลี่ยนระยะ: \[/);
  assert.match(lines.join("\n"), /ควันรอบวง: curtain · ใช้ Steam Puff/);
  assert.match(S.clientLines({ smoke: "curtain", fxOk: false }).join("\n"), /เปิดเอฟเฟกต์ควันไม่ได้/);
});
test("v1.7.0 เซิร์ฟอ่านคลังเอฟเฟกต์ไม่ได้ → ขอรายชื่อจากเครื่องแอดมิน · คนไม่มีสิทธิ์ส่งไม่ได้ · เก็บไว้ใช้หลัง restart", () => {
  const A2 = players.find((x) => x.admin), P = players.find((x) => !x.admin);
  const realCat = global.Fx.catalog; global.Fx.catalog = () => [];
  S.resetFxCache();
  assert.strictEqual(pages.get("mic").state().fx.length, 0);
  nowShift += 5000; client.get("pkmic:hello")(A2);
  assert.ok(A2.sent.some(([e]) => e === "pkmic:needfx"), "แอดมินเข้าเกม = เซิร์ฟขอรายชื่อ");
  nowShift += 5000; const n0 = P.sent.length; client.get("pkmic:hello")(P);
  assert.ok(!P.sent.slice(n0).some(([e]) => e === "pkmic:needfx"), "คนทั่วไปไม่ถูกขอ");
  const list = [{ cat: "smoke", name: "Steam Puff", path: "/Game/VFX/Env/NS_Steam_Puff.NS_Steam_Puff" }, { cat: "fire", name: "Torch", path: "/Game/VFX/NS_Torch.NS_Torch" },
    { cat: "smoke", name: "Evil", path: "C:/evil.exe" }, { cat: "smoke", name: "Dup", path: "/Game/VFX/NS_Torch.NS_Torch" }];
  client.get("pkmic:fxlist")(P, JSON.stringify({ list }));
  assert.strictEqual(pages.get("mic").state().fx.length, 0, "ไม่มีสิทธิ์ = ไม่รับ");
  client.get("pkmic:fxlist")(A2, JSON.stringify({ list }));
  const fx = pages.get("mic").state().fx;
  assert.deepStrictEqual(fx.map((x) => x.name), ["Steam Puff", "Torch"], "ตัด path แปลก/ซ้ำ · หมวดควันก่อน");
  client.get("pkmic:fxlist")(A2, JSON.stringify({ list: list.slice(0, 1) }));
  assert.strictEqual(pages.get("mic").state().fx.length, 2, "รายการสั้นกว่าเดิมไม่ทับ");
  nowShift += 5000; const n1 = A2.sent.length; client.get("pkmic:hello")(A2);
  assert.ok(!A2.sent.slice(n1).some(([e]) => e === "pkmic:needfx"), "มีรายชื่อแล้วไม่ขอซ้ำ");
  global.Fx.catalog = realCat; S.resetFxCache();
});
test("v1.10.0 /miccheck บอกฐานควันลงพื้น + เตือนเครื่องยังใช้รุ่นเก่า", () => {
  const t = S.clientLines({ smoke: "soft", fxOk: true, ground: "trace", cv: "1.13.1" }).join("\n");
  assert.match(t, /ฐานควันลงพื้น ✅/); assert.doesNotMatch(t, /รุ่นเก่า|ยังใช้ v/);
  assert.match(S.clientLines({ smoke: "soft", fxOk: true, ground: "guess" }).join("\n"), /หาพื้นไม่เจอ ใช้ค่าประมาณ/);
  assert.match(S.clientLines({ smoke: "soft", fxOk: true, cv: "1.9.0" }).join("\n"), /เครื่องคุณยังใช้ v1\.9\.0 \(ออกเกมแล้วเข้าใหม่\)/);
});
test("v1.8.0 /miccheck แบบม่านควันนุ่ม: วาดบนจอ / แปลงตำแหน่งไม่ได้", () => {
  assert.match(S.clientLines({ smoke: "soft", fxOk: true }).join("\n"), /ควันรอบวง: soft · วาดบนจอ ✅/);
  const bad = S.clientLines({ smoke: "soft", fxOk: false }).join("\n");
  assert.match(bad, /แปลงตำแหน่งบนจอไม่ได้/); assert.ok(!/เปิดเอฟเฟกต์ควันไม่ได้/.test(bad));
});
test("v1.7.0 /miccheck บอกวางควันได้กี่จุด + จำนวนคลังควัน", () => {
  const t = S.clientLines({ smoke: "curtain", fxOk: true, fxName: "Steam Puff", fxMade: 30, fxTried: 32, fxCount: 120 }).join("\n");
  assert.match(t, /ใช้ Steam Puff · วางได้ 30\/32 จุด/);
  assert.match(t, /เครื่องคุณเห็น 120 แบบ/);
  assert.match(S.clientLines({ smoke: "curtain", fxOk: null, fxName: "" }).join("\n"), /เครื่องคุณอ่านไม่ได้/);
});
assert.deepStrictEqual(errors, []);
test("v1.11.0/v1.12.1 ความดัง: ค่าเริ่มต้น 4 เท่า · /micvol จำกับตัวละคร · แอดมินเปลี่ยนค่าเริ่มต้น คนตั้งเองไม่เปลี่ยน", () => {
  const C = mkPlayer(40, "Cara", "77"); players = [A, C];
  fire("hmp:character:loaded", { player: C, character: { id: 77 } }); flush();
  assert.strictEqual(S.config.volume, 4);
  assert.strictEqual(S.config.volV121, true);
  assert.strictEqual(last(C, "pkmic:state").volume, 4, "v1.12.1 ค่าเริ่มต้น 4 เท่า");
  chat.length = 0;
  S.onChat(C, "/micvol", "micvol");
  assert.match(chat.pop()[1], /ตอนนี้: 4 เท่า \(ค่าเริ่มต้นของเซิร์ฟ\)/);
  S.onChat(C, "/micvol 2.55", "micvol");
  assert.strictEqual(S.players.c77.vol, 2.6); assert.strictEqual(last(C, "pkmic:state").volume, 2.6);
  assert.match(chat.pop()[1], /2\.6 เท่าแล้ว/);
  S.onChat(C, "/micvol 9", "micvol");
  assert.strictEqual(S.players.c77.vol, 4, "เกิน = ดังสุด 4");
  assert.match(chat.pop()[1], /ปรับได้ 1–4/);
  S.onChat(C, "/micvol abc", "micvol");
  assert.strictEqual(S.players.c77.vol, 4, "ไม่ใช่ตัวเลข = ไม่เปลี่ยน");
  assert.match(chat.pop()[1], /พิมพ์ตัวเลข 1–4/);
  // แอดมินเปลี่ยนค่าเริ่มต้น: คนที่ตั้งเองไม่เปลี่ยน · แอดมินเองได้ค่าใหม่
  assert.match(S.ADMIN.volume(A, { volume: 3 }), /3 เท่า/);
  assert.strictEqual(last(C, "pkmic:state").volume, 4);
  assert.strictEqual(last(A, "pkmic:state").volume, 3);
  assert.strictEqual(S.pageState().volume, 3); assert.ok(S.pageState().volOwn >= 1);
  assert.ok(String(S.ADMIN.volume(A, { volume: "x" })).length > 0);
  assert.strictEqual(S.config.volume, 3, "ค่าผิดไม่บันทึก");
  // ออกแล้วเข้าใหม่ยังจำ · reset กลับค่าเริ่มต้นเซิร์ฟ
  fire("playerDisconnect", C);
  const C2 = mkPlayer(41, "Cara", "77"); players = [A, C2];
  fire("hmp:character:loaded", { player: C2, character: { id: 77 } }); flush();
  assert.strictEqual(last(C2, "pkmic:state").volume, 4, "จำกับตัวละคร ไม่ใช่ player id");
  S.onChat(C2, "/micvol reset", "micvol");
  assert.strictEqual(S.players.c77.vol, undefined); assert.strictEqual(last(C2, "pkmic:state").volume, 3);
  assert.match(S.clientLines({ vol: 2.5 }).join("\n"), /ความดังเสียงคนอื่น: 2\.5 เท่า/);
  S.ADMIN.volume(A, { volume: 4 });
});
test("v1.13.1 /miccheck ความดัง: เซิร์ฟตั้ง vs เกมใช้อยู่ · ไม่ตรง = เตือน · โดนทับกี่ครั้ง", () => {
  const ok = S.clientLines({ vol: 4, volWant: 4, volFixes: 0 }).join("\n");
  assert.match(ok, /เซิร์ฟตั้ง 4 เท่า · เกมใช้อยู่ 4 เท่า ✅/); assert.doesNotMatch(ok, /โดนทับ/);
  const bad = S.clientLines({ vol: 0.4, volWant: 4, volFixes: 2 }).join("\n");
  assert.match(bad, /เกมใช้อยู่ 0\.4 เท่า ⚠ ไม่ตรง/); assert.match(bad, /โดนทับแล้วตั้งกลับ 2 ครั้ง/);
  assert.match(S.clientLines({ vol: 2.5 }).join("\n"), /ความดังเสียงคนอื่น: 2\.5 เท่า/, "เครื่องรุ่นเก่า (ไม่ส่ง volWant) ยังอ่านได้");
});
console.info(`\n${pass} passed`);
