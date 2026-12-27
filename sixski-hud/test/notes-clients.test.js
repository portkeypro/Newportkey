// เทส v3.2.0: client จริงของทุกระบบส่งแจ้งเตือนเข้าแจ้งเตือนกลาง และยังใช้แบบเดิมได้ถ้าไม่มี sixski-hud
// node sixski-hud/test/notes-clients.test.js
const fs = require("fs"), path = require("path"), vm = require("vm");
const REPO = path.join(__dirname, "..", "..");
let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i === undefined ? "" : i); } };
// API ของเกมที่เทสนี้ไม่ได้ดู = เรียกอะไรก็ได้ ไม่พัง
const any = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : k === "then" ? undefined : any()), apply: () => undefined, construct: () => ({}) });
function load(dir, central) {
  const h = {}, notes = [], game = [];
  const Events = { on: (n, f) => { (h[n] = h[n] || []).push(f); }, off() {}, emitServer() {}, emit: (n, d) => { if (n === "portkey:note") notes.push(JSON.parse(d)); }, listenerCount: (n) => (n === "portkey:note" && central ? 1 : 0) };
  const Game = new Proxy({ notify: (t) => game.push(t) }, { get: (o, k) => (k in o ? o[k] : () => undefined) });
  const base = { Events, Game, console: { log() {}, warn() {}, error() {}, info() {} }, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, setImmediate: () => 0, queueMicrotask() {}, RESOURCE_NAME: dir, GetCurrentResourceName: () => dir };
  const ctx = vm.createContext(new Proxy(base, { has: () => true, get: (o, k) => (k in o ? o[k] : k === Symbol.unscopables ? undefined : k in globalThis ? globalThis[k] : (o[k] = any())), set: (o, k, v) => { o[k] = v; return true; } }));
  const main = JSON.parse(fs.readFileSync(path.join(REPO, dir, "package.json"), "utf8"));
  const files = (Object.values(main).find((v) => v && v.clientScripts) || main).clientScripts || ["client/main.js"];
  // ฝากตัวส่งแจ้งเตือนของไฟล์ออกมาให้เทสเรียก (ส่วนใหญ่อยู่ในฟังก์ชันที่ห่อไว้)
  const open = (s) => s.replace(/^([ \t]*const note = .*\n)/m, (_, l) => `${l}Events.t = Events.t || { note, notify: (...a) => notify(...a) };\n`);
  for (const f of files) vm.runInContext(open(fs.readFileSync(path.join(REPO, dir, f), "utf8")), ctx, { filename: `${dir}/${f}` });
  const run = (c) => (Events.t ? new Function("note", "notify", "Game", c)(Events.t.note, Events.t.notify, Game) : vm.runInContext(c, ctx));
  return { run, notes, game, h };
}
const DIRS = ["sixski-warp", "Portkey_Bag", "Portkey_Book", "Portkey_BroomRace", "Portkey_Clothes", "Portkey_Emote", "Portkey_Farm", "Portkey_FishLab", "Portkey_Letter", "Portkey_Mic", "Portkey_Mounts", "Portkey_NPC", "Portkey_Props", "Portkey_School", "Portkey_Shop", "Portkey_Skills", "Portkey_creator", "Portkey_studenid", "sixski-dungeon", "sixski-pets", "Portkey_Fishing", "Portkey_Treasure", "Portkey_Potion", "Portkey_Dormitory", "sixski-admin"];
for (const d of DIRS) {
  try {
    const src = fs.readFileSync(path.join(REPO, d, "client", "main.js"), "utf8");
    const call = /function notify\(|const notify = \([^\n]*note\(/.test(src) ? `notify("ทดสอบ", false)` : `note({ text: "ทดสอบ", ok: false }) || Game.notify("ทดสอบ")`;
    const a = load(d, true), n0 = a.notes.length; a.run(call);
    const got = a.notes[n0] || {};
    ok(`${d}: เข้าแจ้งเตือนกลาง ไม่ขึ้นซ้ำแบบเดิม`, a.notes.length === n0 + 1 && got.res === d && got.text === "ทดสอบ" && got.ok === false && !a.game.length, JSON.stringify([a.notes, a.game]));
    const b = load(d, false); b.run(call);
    ok(`${d}: ไม่มี sixski-hud = แบบเดิม`, !b.notes.length && b.game.length === 1, JSON.stringify([b.notes, b.game]));
  } catch (e) { ok(`${d}: โหลดได้`, false, String(e && e.stack).split("\n").slice(0, 3).join(" ")); }
}
// ทุกชนิดที่ client ส่ง ต้องมีหน้าตาในแจ้งเตือนกลาง
const view = fs.readFileSync(path.join(__dirname, "..", "ui", "note", "notes.js"), "utf8");
for (const d of [...DIRS]) for (const f of fs.readdirSync(path.join(REPO, d, "client"))) for (const m of fs.readFileSync(path.join(REPO, d, "client", f), "utf8").matchAll(/\bev: "([^"]+)"/g)) ok(`${d}: มีหน้าตาของ ${m[1]}`, view.includes(`"${m[1]}"`) || new RegExp(`\\b${m[1]}[:,]`).test(view));
console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
