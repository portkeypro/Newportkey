// เทส v1.21.0: ชื่อตัวละคร + Discord ในหน้าแอดมินและบนหัว · จำชื่อคนที่ออกไปแล้ว · ป้ายไม่บังเมนูแอดมิน
// node sixski-admin/test/names.test.js
const fs = require("fs"), path = require("path"), vm = require("vm"), os = require("os");
let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i === undefined ? "" : typeof i === "string" ? i : JSON.stringify(i)); } };
const ROOT = path.join(__dirname, "..");

function world(o = {}) {
  const root = o.root || fs.mkdtempSync(path.join(os.tmpdir(), "names-"));
  const resDir = path.join(root, "resources", "sixski-admin"); fs.mkdirSync(path.join(resDir, "server"), { recursive: true });
  fs.copyFileSync(path.join(ROOT, "package.json"), path.join(resDir, "package.json"));
  for (const f of ["security.js", "snapshots.js", "serverlog.js", "weather.js"]) fs.copyFileSync(path.join(ROOT, "server", f), path.join(resDir, "server", f));
  const players = [], on = {}, onC = {}, errors = [], labels = [], chars = new Map(), w = { root };
  class TextLabel {
    static create(x, y, z, text, opts) { if (Buffer.byteLength(text) > 1024) throw new Error("too long"); const l = new TextLabel(); Object.assign(l, { text, ...opts, updates: 0 }); labels.push(l); return l; }
    update(p) { Object.assign(this, p); this.updates++; }
    destroy() { labels.splice(labels.indexOf(this), 1); }
  }
  const ctx = {
    require, console: { log() {}, warn() {}, error: (m) => errors.push(String(m)) }, process: { cwd: () => root }, Buffer, TextLabel,
    Events: { on: (n, f) => { (on[n] = on[n] || []).push(f); }, onClient: (n, f) => { (onC[n] = onC[n] || []).push(f); } },
    Exports: { get: () => null, register: (n, a) => { w.api = a; } },
    Imports: { get: (n) => (n === "hmp-core" ? { characters: { active: (p) => chars.get(p.id) || null } } : null) },
    PlayerManager: { getAll: () => players }, setInterval: () => 0, clearInterval() {}, setTimeout: (f) => { try { f(); } catch { /* */ } return 0; }, clearTimeout() {}, JSON, Date, Math,
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8") + "\n;can = () => true; outranks = (a, b) => a !== b; globalThis.__X = { ACTIONS, INFO_ACTIONS, playerList, nameOf, subOf, applyAllTags, actView, activity, sv, rk };", ctx, { filename: "main.js" });
  Object.assign(w, ctx.__X, {
    players, labels, errors, chars,
    fire: (n, ...a) => { for (const f of on[n] || []) f(...a); },
    client: (n, p, d) => { for (const f of onC[n] || []) f(p, d === undefined ? undefined : JSON.stringify(d)); },
    mk(id, nick, ch, x = {}) {
      const p = { id, nickname: nick, accountId: "acc" + id + "0000000000", discordName: "", got: [], chat: [], emit(e, d) { p.got.push([e, JSON.parse(d)]); }, kick() {}, sendChat(t) { p.chat.push(t); }, setNametagText(t) { if (Buffer.byteLength(t) > 64) throw new Error("too long"); p.tag = t; }, ...x };
      if (ch) chars.set(id, { id: 700 + id, ...ch });
      players.push(p); w.fire("playerConnect", p); return p;
    },
    leave(p) { players.splice(players.indexOf(p), 1); chars.delete(p.id); w.fire("playerDisconnect", p); },
  });
  return w;
}
const data = (p, kind) => p.got.filter((g) => g[0] === "sixski:data" && g[1].kind === kind).map((g) => g[1].data).pop();

{ // ชื่อสองบรรทัด
  const w = world();
  const a = w.mk(1, "adminpc", { firstName: "Minerva", lastName: "McGonagall" }, { discordName: "minnie" });
  w.rk.members[a.accountId] = { rank: "head", name: "adminpc" };
  const b = w.mk(2, "pc-b", { firstName: "Elena", middleName: "Rose", lastName: "Whitmore" }, { discordName: "pepm8etter" });
  const c = w.mk(3, "pc-c", { firstName: "Tom", lastName: "Riddle" });
  const d = w.mk(4, "pc-d", null);
  w.applyAllTags();
  const row = (n) => w.playerList().find((x) => x.nickname === n);
  ok("name from character creation, Discord on line 2", row("Elena Rose Whitmore") && row("Elena Rose Whitmore").sub === "Discord: pepm8etter", w.playerList());
  ok("no Discord = game account name", row("Tom Riddle").sub === "บัญชีเกม: pc-c");
  ok("character not loaded yet = game account name, no crash", row("pc-d") && row("pc-d").sub === "บัญชีเกม: pc-d");
  ok("other systems: by player, account, account|name, character key", [b, b.accountId, b.accountId + "|pc-b", "c702"].every((x) => w.api.subOf(x) === "Discord: pepm8etter"), [b, b.accountId, b.accountId + "|pc-b", "c702"].map((x) => w.api.subOf(x)));
  ok("unknown person", w.api.subOf("nobody") === "ไม่พบ Discord" && w.api.subOf("nobody", "oldname") === "บัญชีเกม: oldname" && w.api.charName("nobody", "Old Name") === "Old Name");
  ok("odd keys never crash", [null, undefined, "", 0, {}, "__proto__", "constructor", "c99999"].every((x) => typeof w.api.subOf(x) === "string"));

  // ป้ายบนหัว
  ok("head tag shows the character name", b.tag === "[2] Elena Rose Whitmore" && c.tag === "[3] Tom Riddle", [b.tag, c.tag]);
  const long = w.mk(5, "x", { firstName: "ก".repeat(30), lastName: "ข".repeat(30) }); w.applyAllTags();
  ok("long Thai name fits the game limit and is not cut mid-letter", long.tag && Buffer.byteLength(long.tag) <= 64 && !long.tag.includes("\uFFFD"), long.tag);
  const lb = () => w.labels.find((l) => l.attachTo === b);
  ok("Discord tag shown to admins only", w.labels.every((l) => l.showTo.every((id) => id === 1)) && lb() && lb().text === "\npepm8etter" && lb().showTo.length === 1, w.labels.map((l) => l.showTo));
  const u = lb().updates; w.applyAllTags(); ok("nothing resent when nothing changed", lb().updates === u);
  w.client("sixski:cover", a, { on: true }); ok("menu open: Discord tags hidden from that admin", w.labels.every((l) => !l.showTo.length));
  w.client("sixski:cover", a, { on: false }); ok("menu closed: tags are back", lb().showTo.length === 1);
  w.client("sixski:cover", b, { on: false }); w.client("sixski:cover", b, "junk"); w.client("sixski:cover", b);
  ok("a player cannot make the tags appear for themselves", lb().showTo.length === 1 && w.labels.every((l) => !l.showTo.includes(2)));
  const mine = w.rk.members[a.accountId]; delete w.rk.members[a.accountId]; w.applyAllTags(); ok("rank removed: tags gone", w.labels.every((l) => !l.showTo.length)); w.rk.members[a.accountId] = mine; w.applyAllTags();
  w.fire("chatCommand", b, "/tagheight 20", "tagheight"); ok("/tagheight: players cannot use it", !b.chat.length && !w.sv.tagHeight);
  w.fire("chatCommand", a, "/tagheight -15", "tagheight"); ok("/tagheight moves it at once", lb().offset.z === -15 && /-15 cm - saved/.test(a.chat.join()), a.chat);
  w.fire("chatCommand", a, "/tagheight 9999", "tagheight"); ok("/tagheight refuses odd numbers", w.sv.tagHeight === -15 && /usage/.test(a.chat.pop()));
  w.fire("chatCommand", a, "/admincheck", "admincheck"); ok("/admincheck reports names", a.chat.some((t) => /Names: 4\/5 online from character creation - Discord: 2\/5 read, 2 remembered - head tags: \d/.test(t)), a.chat);

  // ประวัติ เตือน แบน
  w.ACTIONS.warn(a, { targetId: 2, reason: "พูดจาไม่สุภาพ" });
  w.ACTIONS.ban(a, { targetId: 3, reason: "ก่อกวน", mins: 60 });
  w.leave(b); w.leave(c);
  ok("tag removed when the player leaves", !w.labels.some((l) => l.attachTo === b || l.attachTo === c));
  w.INFO_ACTIONS.bans[1](a, {}); const m = data(a, "mods");
  const wr = m.warns[0], left = m.left.find((x) => x.acc === b.accountId);
  ok("warnings: both names after leaving, and who warned", wr.name === "Elena Rose Whitmore" && wr.sub === "Discord: pepm8etter" && wr.by === "Minerva McGonagall (minnie)", wr);
  ok("recently left: both names", left && left.name === "Elena Rose Whitmore" && left.sub === "Discord: pepm8etter", m.left);
  const bans = data(a, "bans"); ok("ban list: both names", bans && bans[0].name === "Tom Riddle" && bans[0].sub === "บัญชีเกม: pc-c" && bans[0].by === "Minerva McGonagall (minnie)", m);
  w.INFO_ACTIONS.hist[1](a, { acc: b.accountId }); ok("history: both names", data(a, "hist").sub === "Discord: pepm8etter");

  // จำข้ามรีสตาร์ท + Discord ปิดอยู่
  w.fire("resourceStop", "sixski-admin"); ok("tags cleaned up on stop", !w.labels.length);
  const w2 = world({ root: w.root });
  ok("offline people remembered after restart", w2.api.subOf("c702") === "Discord: pepm8etter" && w2.api.charName(b.accountId, "x") === "Elena Rose Whitmore");
  const b2 = w2.mk(9, "pc-b", { id: 702, firstName: "Elena", lastName: "Whitmore" }, { accountId: b.accountId }); w2.applyAllTags();
  ok("Discord not open today = last one seen", w2.playerList()[0].sub === "Discord: pepm8etter");
  b2.discordName = "newname"; w2.applyAllTags(); ok("Discord name changed = updated", w2.api.subOf(b.accountId) === "Discord: newname");
  ok("no errors", !w.errors.length && !w2.errors.length, w.errors.concat(w2.errors));
}
{ // เมนูแอดมินฝั่งเครื่องผู้เล่น: ป้ายชื่อซ่อนตอนเปิดเต็มจอ
  const src = fs.readFileSync(path.join(ROOT, "client", "main.js"), "utf8");
  ok("client hides the game's name tags while the menu is open", /tagView\.show && !\(view && !mini\)/.test(src) && (src.match(/\bcover\(/g) || []).length === 4);
}
console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
