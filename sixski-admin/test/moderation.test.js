// เทส v1.14.0: แบนมีกำหนดเวลา · ใบเตือน · แบนคนที่เพิ่งออก · ประวัติ · กิจกรรมแอดมิน · จัดหมวดเมนูเก่า · อมตะหลัง rp-needs รีสตาร์ท
// node sixski-admin/test/moderation.test.js
const fs = require("fs"), path = require("path"), vm = require("vm"), os = require("os");
let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i || ""); } };
let now = Date.parse("2026-12-24T12:00:00Z");
class Clock extends Date { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } }

function world(o = {}) {
  const root = o.root || fs.mkdtempSync(path.join(os.tmpdir(), "adm-"));
  const resDir = path.join(root, "resources", "sixski-admin"); fs.mkdirSync(path.join(resDir, "server"), { recursive: true });
  fs.copyFileSync(path.join(__dirname, "..", "package.json"), path.join(resDir, "package.json"));
  for (const f of ["security.js", "snapshots.js", "serverlog.js", "weather.js"]) fs.copyFileSync(path.join(__dirname, "..", "server", f), path.join(resDir, "server", f));
  const data = path.join(root, "data", "sixski-admin"); fs.mkdirSync(data, { recursive: true });
  for (const [f, v] of Object.entries(o.files || {})) fs.writeFileSync(path.join(data, f), JSON.stringify(v));
  const errors = [], players = [], on = {}, w = { needs: null, root, data };
  const ctx = {
    require, console: { log() {}, warn() {}, error: (m) => errors.push(String(m)) }, process: { cwd: () => root },
    Events: { on: (n, f) => { (on[n] = on[n] || []).push(f); }, onClient() {} },
    Exports: { get: (r) => (r === "rp-needs" ? w.needs : null), register: (n, a) => { w.api = a; } },
    PlayerManager: { getAll: () => players }, setInterval: () => 0, clearInterval() {}, setTimeout: (f) => { try { f(); } catch { /* */ } return 0; }, clearTimeout() {}, JSON, Date: Clock, Math,
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8") + "\n;if (" + !o.realRanks + ") { can = () => true; outranks = (a, b) => a !== b; } globalThis.__X = { ACTIONS, INFO_ACTIONS, MENU_ACTIONS, bans, menu, log, keepFrozen, expireBans, activity, todoOf, sv, rk, playerList };", ctx, { filename: "main.js" });
  Object.assign(w, ctx.__X, {
    errors, players,
    fire: (n, ...a) => { for (const f of on[n] || []) f(...a); },
    mk: (id, name, x = {}) => { const p = { id, nickname: name, accountId: "acc" + id + "0000000000", got: [], kicked: null, emit(e, d) { p.got.push([e, JSON.parse(d)]); }, kick(r) { p.kicked = r; }, setDamageTakenMultiplier() {}, ...x }; players.push(p); return p; },
    connect: (c) => { let rej = null; for (const f of on.playerConnecting || []) f({ nickname: "x", reject(m) { rej = m; }, ...c }); return rej; },
    leave: (p) => { players.splice(players.indexOf(p), 1); w.fire("playerDisconnect", p); },
  });
  return w;
}
const data = (p, kind) => p.got.filter((g) => g[0] === "sixski:data" && g[1].kind === kind).map((g) => g[1].data).pop();
const notes = (p) => p.got.filter((g) => /notify/.test(g[0])).map((g) => g[1].msg).join("|");
const H = 3600e3;

{ // แบนมีกำหนด
  const w = world(), admin = w.mk(1, "Admin"), bad = w.mk(2, "Draco", { steamId: "76561198000000001" });
  w.ACTIONS.ban(admin, { targetId: 2, reason: "ก่อกวน", mins: 60 });
  const b = w.bans[bad.accountId];
  ok("timed ban stores end time", b && b.until === now + H, JSON.stringify(b));
  ok("kick text says when it ends", /ก่อกวน/.test(bad.kicked) && /20:00/.test(bad.kicked), bad.kicked); // 13:00 UTC = 20:00 ไทย
  const r = w.connect({ accountId: bad.accountId });
  ok("refused while banned, shows end time", /ถูกแบน/.test(r || "") && /20:00/.test(r || ""), r);
  now += H - 1000; ok("still banned 1 s before", !!w.connect({ accountId: bad.accountId }));
  now += 2000; ok("let in by itself after the time is up", w.connect({ accountId: bad.accountId, steamId: "76561198000000001" }) === null && !w.bans[bad.accountId]);
  w.INFO_ACTIONS.hist[1](admin, { acc: bad.accountId });
  const h = data(admin, "hist");
  ok("history keeps the ban after it ended", h && h.rows.some((x) => x.type === "ban" && x.reason === "ก่อกวน" && x.by === "Admin"), JSON.stringify(h));
  const done = new Set();
  for (const mins of [-5, "x", 1e9, NaN]) { const t = w.mk(50 + w.players.length, "T"); const sid = w.playerList().find((x) => x.nickname === "T" && !w.bans[t.accountId] && !done.has(String(x.id))).id; done.add(String(sid)); w.ACTIONS.ban(admin, { targetId: sid, reason: "x", mins }); const v = w.bans[t.accountId]; ok(`odd length ${mins} never crashes or bans in the past`, v && (!v.until || v.until > now), JSON.stringify(v)); }
  ok("no errors", !w.errors.length, w.errors.join("|"));
}
{ // ใบเตือน + เพิ่งออกไป + อยู่หลังรีสตาร์ท
  const w = world(), admin = w.mk(1, "Admin"), p = w.mk(2, "Pansy", { ip: "203.0.113.9" });
  w.ACTIONS.warn(admin, { targetId: 2, reason: "" });
  ok("warning needs a reason", !(w.playerList().find((x) => String(x.nickname) === "Pansy") || {}).warns, notes(admin));
  w.ACTIONS.warn(admin, { targetId: 2, reason: "พูดจาไม่สุภาพ" }); w.ACTIONS.warn(admin, { targetId: 2, reason: "อีกครั้ง" });
  ok("player is told", /พูดจาไม่สุภาพ/.test(JSON.stringify(p.got)));
  ok("player list shows 2 warnings", w.playerList().find((x) => x.nickname === "Pansy").warns === 2);
  w.leave(p);
  w.INFO_ACTIONS.bans[1](admin, {});
  const m = data(admin, "mods");
  ok("recently left listed with warnings, no IP sent", m.left.length === 1 && m.left[0].name === "Pansy" && m.left[0].warns === 2 && !JSON.stringify(m).includes("203.0.113"), JSON.stringify(m));
  w.fire("resourceStop", "sixski-admin");
  const w2 = world({ root: w.root }), a2 = w2.mk(1, "Admin");
  w2.INFO_ACTIONS.bans[1](a2, {});
  ok("warnings and recently-left survive restart", data(a2, "mods").left.length === 1 && data(a2, "mods").warns[0].n === 2, JSON.stringify(data(a2, "mods")));
  w2.ACTIONS.banLeft(a2, { acc: "someoneElse", reason: "x", mins: 60 });
  ok("cannot ban an account that was not here", !w2.bans.someoneElse);
  w2.ACTIONS.banLeft(a2, { acc: p.accountId, reason: "หนีไปก่อน", mins: 1440 });
  ok("ban someone who left", /ถูกแบน/.test(w2.connect({ accountId: p.accountId }) || ""));
  now += 25 * H; const a3 = w2.mk(3, "Admin2"); w2.INFO_ACTIONS.bans[1](a3, {});
  ok("left list forgets after 24 h", data(a3, "mods").left.length === 0);
  ok("no errors (2)", !w.errors.length && !w2.errors.length, w.errors.concat(w2.errors).join("|"));
}
{ // v1.32.0 ลบหน้ากิจกรรม: ประวัติรายคนยังอยู่ ไม่โดนของระบบดัน
  const w = world({ files: { "ranks.json": { ranks: [], members: { acc10000000000: { rank: "head", name: "Admin" } }, topics: [], topicOf: {} } } }), admin = w.mk(1, "Admin"), t = w.mk(2, "Luna");
  w.ACTIONS.ban(admin, { targetId: 2, reason: "ทดสอบ", mins: 0 });
  for (let i = 0; i < 700; i++) w.log("item", null, t, { itemId: "a", label: "ขนมปัง", qty: 1 });
  w.INFO_ACTIONS.hist[1](admin, { acc: t.accountId });
  const h = data(admin, "hist"); ok("history per player still has the ban", h.rows.some((x) => x.type === "ban" && x.reason === "ทดสอบ"), JSON.stringify(h));
  ok("old pages are gone", ["overview", "activity"].every((k) => !w.INFO_ACTIONS[k] && !w.MENU_ACTIONS[k]));
}
{ // v1.32.0 ต้องจัดการ ในหน้า คำสั่งตัวเอง · เฉพาะเรื่องที่คนนั้นมีสิทธิ์
  const A = "sixski-admin.", ranks = { ranks: [{ id: "mod", name: "Mod", color: "#333333", perms: [A + "ban", A + "dash", A + "logs"] }, { id: "aid", name: "Aid", color: "#333333", perms: [A + "heal", A + "logs"] }],
    members: { acc10000000000: { rank: "head", name: "Head" }, acc20000000000: { rank: "mod", name: "Mod" }, acc30000000000: { rank: "aid", name: "Aid" } }, topics: [], topicOf: {} };
  const w = world({ realRanks: true, files: { "ranks.json": ranks } }), head = w.mk(1, "Head"), mod = w.mk(2, "Mod"), aid = w.mk(3, "Aid"), bad = w.mk(4, "Bad");
  const todo = (p) => { w.INFO_ACTIONS.dash[1](p, {}); return data(p, "dash").todo.map((x) => x.kind); };
  ok("nothing pending = empty", !todo(mod).length && !todo(aid).length, JSON.stringify([todo(mod), todo(aid)]));
  ok("head sees perms no rank has", todo(head).includes("perms"));
  w.ACTIONS.ban(head, { targetId: bad.id, reason: "x", mins: 0 }); w.sv.frozen = true;
  ok("head: ban today + frozen time", ["bans", "frozen"].every((k) => todo(head).includes(k)), JSON.stringify(todo(head)));
  ok("mod: only the ban", todo(mod).join() === "bans", JSON.stringify(todo(mod)));
  ok("no permission = nothing", !todo(aid).length, JSON.stringify(todo(aid)));
  ok("unused permission removed from ranks", w.rk.ranks.every((r) => !r.perms.includes(A + "logs")) && w.rk.ranks[0].perms.includes(A + "ban") && !fs.readFileSync(path.join(w.data, "ranks.json"), "utf8").includes(A + "logs"));
}
{ // v1.32.0 เมนูที่บันทึกไว้: เอา ภาพรวม / กิจกรรมแอดมิน ออก ของอื่นเหมือนเดิม
  const pg = (id, name) => ({ id, kind: "page", page: id, name, ranks: [] });
  const w = world({ files: { "menu.json": { layout: 2, items: [pg("self", "ของฉัน"), pg("overview", "สรุป"), pg("bag", "ไอเท็ม"), pg("activity", "กิจกรรมแอดมิน")], shortcuts: {} } } });
  const ids = (l) => l.items.map((i) => i.page || i.id), sv = ids(JSON.parse(fs.readFileSync(path.join(w.data, "menu.json"), "utf8")));
  ok("removed pages gone from menu and file", [ids(w.menu), sv].every((l) => !l.includes("overview") && !l.includes("activity")), JSON.stringify(sv));
  ok("own names kept", w.menu.items[0].page === "dash" && !w.menu.items.some((i) => i.page === "self") && w.menu.items.find((i) => i.page === "bag").name === "ไอเท็ม");
  ok("second start changes nothing", JSON.stringify(ids(world({ root: w.root }).menu)) === JSON.stringify(sv));
}
{ // เมนูเก่าจัดหมวดครั้งเดียว ของที่ตั้งเองอยู่ครบ
  const items = [{ id: "self", kind: "page", page: "self", name: "ของฉัน", ranks: [] }, { id: "g1", kind: "group", name: "กลุ่มเก่า" }, { id: "farm", kind: "page", page: "farm", name: "ฟาร์มจ้า", ranks: ["mod"] },
    { id: "bans", kind: "page", page: "bans", name: "รายชื่อแบน", ranks: [], hidden: true }, { id: "zz", kind: "page", page: "myOwn", name: "ระบบใหม่", ranks: [] }, { id: "sc1", kind: "short", name: "ปุ่มลัดฉัน", ranks: [] }];
  const w = world({ files: { "menu.json": { items, shortcuts: { sc1: { buttons: [] } } } } });
  const by = (id) => w.menu.items.find((i) => i.page === id || i.id === id);
  ok("custom names, hidden and ranks kept", !by("self") && !!by("dash") && by("farm").name === "ฟาร์มจ้า" && by("farm").ranks[0] === "mod" && by("bans").hidden === true);
  ok("unknown page and shortcuts kept", !!by("myOwn") && !!by("sc1") && !!w.menu.shortcuts.sc1);
  const at = (id) => w.menu.items.indexOf(by(id));
  ok("farm sits under กิจกรรม", at("farm") > at("mg4") && at("farm") < at("mg5"));
  ok("new pages added", !!by("give") && !!by("fit") && at("fit") > at("mg2") && at("fit") < at("mg3"));
  ok("old menu backed up", JSON.parse(fs.readFileSync(path.join(w.data, "menu.before-1.14.json"), "utf8")).items.length === items.length);
  const saved = JSON.parse(fs.readFileSync(path.join(w.data, "menu.json"), "utf8"));
  const w2 = world({ root: w.root });
  ok("second start changes nothing", JSON.stringify(w2.menu.items) === JSON.stringify(saved.items));
}
{ // v1.27.1 เมนู วาร์ป -> สถานที่ · ชื่อที่ตั้งเองคงเดิม
  const nm = (name) => world({ files: { "menu.json": { layout: 2, items: [{ id: "warp", kind: "page", page: "warp", name, ranks: ["mod"] }], shortcuts: {} } } }).menu.items.find((i) => i.page === "warp");
  ok("warp menu renamed, ranks kept", nm("วาร์ป").name === "สถานที่" && nm("วาร์ป").ranks[0] === "mod"); ok("custom warp name kept", nm("ทางลัด").name === "ทางลัด");
  ok("fresh menu uses new name", world().menu.items.find((i) => i.page === "warp").name === "สถานที่");
}
{ // v1.18.0 หน้าเสริม inMenu:false (สนามแข่ง เป็นแท็บในหน้าพาหนะ) ไม่อยู่ในเมนูซ้าย · เอาออกถ้าเคยอยู่ · กลับมาได้
  const pg = (id, name) => ({ id, kind: "page", page: id, name, ranks: [] });
  const items = [pg("self", "คำสั่งตัวเอง"), { id: "mg4", kind: "group", name: "กิจกรรม" }, pg("mounts", "พาหนะ"), { id: "mg5", kind: "group", name: "โลกในเกม" }, pg("broomrace", "สนามแข่ง")];
  const w = world({ files: { "menu.json": { layout: 2, items, shortcuts: {} } } });
  const has = (id) => w.menu.items.some((i) => i.page === id);
  const def = (inMenu) => ({ id: "broomrace", name: "สนามแข่ง", resource: "Portkey_BroomRace", inMenu, state: () => ({}), act: () => null });
  ok("inMenu:false registers", w.api.registerPage(def(false)) === true);
  ok("inMenu:false removed from side menu + saved", !has("broomrace") && !JSON.parse(fs.readFileSync(path.join(w.data, "menu.json"), "utf8")).items.some((i) => i.page === "broomrace"));
  w.api.registerPage(def(true));
  ok("inMenu back on = placed again", has("broomrace"));
  w.MENU_ACTIONS.mnReset && w.api.registerPage(def(false));
  ok("no errors", !w.errors.length, w.errors.join("|"));
}
{ // ปุ่ม อมตะ เปิดค้าง แล้ว rp-needs รีสตาร์ท
  const w = world(), p = w.mk(1, "Seamus"), calls = [];
  w.needs = { setFrozen: (pl, on) => { calls.push(on); return true; } };
  w.ACTIONS.godmode(p, {});
  w.needs = { setFrozen: (pl, on) => { calls.push("new:" + on); return true; } }; // ตัวใหม่จำสถานะเก่าไม่ได้
  w.keepFrozen();
  ok("god mode freezes food again after rp-needs restarts", calls.join() === "true,new:true", calls.join());
  w.ACTIONS.godmode(p, {}); w.keepFrozen();
  ok("off = stays off", calls.join() === "true,new:true,new:false", calls.join());
}
{ // /admincheck
  const w = world({ files: { "ranks.json": { ranks: [], members: { acc10000000000: { rank: "head", name: "Admin" } }, topics: [], topicOf: {} } } }), chat = [];
  const a = w.mk(1, "Admin", { sendChat: (t) => chat.push(t) }), n = w.mk(2, "Luna", { sendChat: () => chat.push("LEAK") });
  fs.mkdirSync(path.join(w.root, "resources", "Portkey_Shop"), { recursive: true }); fs.writeFileSync(path.join(w.root, "resources", "Portkey_Shop", "package.json"), '{"version":"1.6.0"}');
  w.fire("chatCommand", n, "/admincheck", "admincheck"); ok("/admincheck: players without a rank see nothing", !chat.length);
  w.needs = { setFrozen: () => true }; w.ACTIONS.godmode(a, {}); w.fire("chatCommand", a, "/admincheck", "admincheck");
  ok("/admincheck: version, god mode, old systems", chat.length === 8 && chat[0].includes("v" + require("../package.json").version) && /God mode: ON.*stop: OK/.test(chat[1]) && /OLD Portkey_Shop 1\.6\.0 \(need 1\.14\.0\)/.test(chat[7]) && /Web log: OK/.test(chat[6]) && /Weather: RANDOM/.test(chat[5]) && !/[\u0E00-\u0E7F]/.test(chat.join("")), chat.join(" | "));
}
console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
