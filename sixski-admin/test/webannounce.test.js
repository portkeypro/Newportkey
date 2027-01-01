// เทส v1.22.0: ประกาศจากเว็บ (api.announce) · โลกจำลองเดียวกับ names.test.js · เดิม: ชื่อตัวละคร + Discord ในหน้าแอดมินและบนหัว · จำชื่อคนที่ออกไปแล้ว · ป้ายไม่บังเมนูแอดมิน
// node sixski-admin/test/webannounce.test.js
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
    PlayerManager: { getAll: () => players }, setInterval: () => 0, clearInterval() {}, setTimeout: (f) => { try { f(); } catch { /* */ } return 0; }, clearTimeout() {}, JSON, Date, Math, Chat: { sendToAll: (t, o) => { w.line = [t, o.author]; } },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8") + "\n;outranks = (a, b) => a !== b; globalThis.__X = { ACTIONS, INFO_ACTIONS, playerList, nameOf, subOf, applyAllTags, actView, activity, sv, rk };", ctx, { filename: "main.js" });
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


{
  const w = world(), a = w.mk(1, "pc-a", { firstName: "Minerva", lastName: "M" }), b = w.mk(2, "pc-b", null), by = { acc: a.accountId, name: "Ann" };
  const got = (p) => p.got.filter((g) => g[0] === "sixski:announce").map((g) => g[1]);
  ok("ไม่มียศ = ไม่ส่ง", w.api.announce(by, { text: "x" }) === false && !got(b).length);
  w.rk.members[a.accountId] = { rank: "head", name: "pc-a" };
  ok("มีสิทธิ์ = ส่งถึงทุกคน ในแชทเป็นบรรทัดเดียว", w.api.announce(by, { text: " หนึ่ง\nสอง " }) === true && got(a).length === 1 && got(b)[0].message === "หนึ่ง\nสอง" && w.line[0] === "หนึ่ง สอง", w.line);
  ok("ข้อความว่างไม่ส่ง · ไม่มีบัญชีไม่ส่ง", !w.api.announce(by, { text: "  " }) && !w.api.announce(null, { text: "x" }) && !w.api.announce({ acc: "" }, { text: "x" }));
  w.leave(a); ok("คนสั่งไม่ออนไลน์ก็ประกาศได้", w.api.announce(by, { text: "จากเว็บ" }) === true && got(b).length === 2 && got(b)[1].sender === "Minerva M", got(b)[1]);
  w.rk.members[a.accountId].rank = "gone"; ok("ถอดยศแล้วส่งไม่ได้", w.api.announce(by, { text: "x" }) === false);
  w.ACTIONS.announce(b, { text: "ในเกม" }); ok("ประกาศในเมนูยังใช้ได้", got(b).length === 3 && b.got.some((g) => g[0] === "sixski:notify" && g[1].msg === "ส่งประกาศแล้ว")); w.ACTIONS.announce(b, { text: "" }); ok("เมนู: ข้อความว่างบอก", b.got.some((g) => g[0] === "sixski:notify" && g[1].msg === "ข้อความว่าง" && g[1].ok === false));
  ok("ไม่มี error", !w.errors.length, w.errors);
}
console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
