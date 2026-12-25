// เทสเซิร์ฟจำลอง Portkey_Effects v2.1.0: node Portkey_Effects/test/server.test.js
// หน้า ADMIN (sixski-admin) · สิทธิ์ · ชุดท่าทางซ้อน ของ/เอฟเฟกต์/เสียง · ผล 🎬 เล่นชุด ในกระเป๋า · api ที่ฟาร์มใช้
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info === undefined ? "" : JSON.stringify(info)); } };

function boot(opts) {
  opts = opts || {};
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pkfx-"));
  const resDir = path.join(tmp, "resources", "Portkey_Effects");
  fs.mkdirSync(path.join(resDir, "server"), { recursive: true });
  fs.mkdirSync(path.join(resDir, "ui", "sounds"), { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  for (const f of fs.readdirSync(path.join(ROOT, "ui", "sounds"))) fs.copyFileSync(path.join(ROOT, "ui", "sounds", f), path.join(resDir, "ui", "sounds", f));
  const pages = [], perms = [], effects = new Map(), equips = [], pageEvents = [];
  let clock = 0; const timers = [];
  const fakeSet = (fn, ms) => { const t = { at: clock + (ms || 0), fn, id: timers.length + 1 }; timers.push(t); return t; };
  const run = (sec) => { const end = clock + sec * 1000; for (;;) { timers.sort((a, b) => a.at - b.at); const t = timers.find((x) => !x.done && x.at <= end); if (!t) break; t.done = true; clock = t.at; t.fn(); } clock = end; };
  const host = {
    registerPage: (d) => { pages.push(d); return true; }, unregisterPage() {}, refreshPage() {},
    can: (p, k) => (opts.can ? opts.can(p, k) : true), log() {}, notify() {}, sidOf: (p) => p.id, menuKey: () => "home",
    pageEvent: (p, id, ev, d) => pageEvents.push([id, ev, d]), hold: (p, o) => { host.held = o; }, release: (p, page) => { host.released = page || "(none)"; },
    registerPerms: (res, list, group) => perms.push([res, list, group]),
  };
  const library = { anims: [{ name: "ดื่ม", path: "/Game/A/Drink.Drink", cat: "กิน" }, { name: "เปิดขวด", path: "/Game/A/Open.Open", cat: "กิน" }],
    props: [{ name: "ขวดยา", path: "/Game/P/Bottle.Bottle", pose: "/Game/A/HoldPose.HoldPose" }, { name: "ไม้กวาด", path: "/Game/P/Broom.Broom" }] };
  const bag = {
    library: () => library, holdOf: () => ({ hand: "r", scale: 1, ox: 0, oy: 0, rp: 0, ry: 0 }),
    equip: (pl, prop, o) => equips.push([clock, prop, o.hand]), items: () => [], count: () => 0, itemLabel: (x) => x,
    registerEffect: (d) => effects.set(d.type, d), unregisterEffect: (t) => effects.delete(t),
  };
  const sent = [];
  const p = { id: 3, nickname: "Admin", accountId: "a3", health: 100, location: () => ({ x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland" }),
    emit: (ev, d) => sent.push([clock, ev, JSON.parse(d)]), clearProp: () => equips.push([clock, "(clear)"]), equipProp() {}, setHealth(h) { this.health = h; } };
  const ctx = { require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"), console: { log() {}, warn() {}, error() {} },
    setInterval: () => 0, clearInterval() {}, setTimeout: fakeSet, clearTimeout: (t) => { if (t) t.done = true; }, Date: { now: () => clock }, Math, JSON,
    Events: { on() {}, onClient() {}, emit() {} },
    Exports: { get: (r) => { if (r === "sixski-admin" && !opts.noHost) return host; if (r === "Portkey_Bag" && !opts.noBag) return bag; throw new Error("no"); }, register() {} },
    PlayerManager: { getAll: () => [p] } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8"), ctx);
  vm.runInContext("startUp();", ctx);
  return { ctx, host, pages, perms, effects, equips, sent, p, run, tmp, R: (c) => vm.runInContext(c, ctx), act: (t, d) => pages[0].act(p, t, d) };
}

// ---- หน้า ADMIN / สิทธิ์ ----
let S = boot();
const pg = S.pages[0];
ok("registers page 🎬 ชุดเอฟเฟกต์ on sixski-admin", pg && pg.id === "effects" && pg.name === "ชุดเอฟเฟกต์" && /\/Portkey_Effects\/ui\/sixski-bridge\.js\?v=2\.1\.5$/.test(pg.script), pg && pg.script);
ok("perm fxLib under group ชุดเอฟเฟกต์", S.perms.some(([r, l, g]) => r === "Portkey_Effects" && l[0][0] === "fxLib" && g === "ชุดเอฟเฟกต์"));
const st = pg.state(S.p);
ok("state: sets + library anims/props + sounds", st.ext && st.ext.sets && st.ext.anims.length === 2 && st.ext.props.length === 2 && st.ext.sounds.length >= 7 && st.perms.fxLib === true);
// v2.1.2 เสียงที่ผู้ใช้ส่งมา 4 ไฟล์ อยู่ในคลังเสียงเลือกได้
ok("sounds: 4 user files in library", ["sound-effect-287.mp3", "sound-effect-1674.mp3", "sound-effect-3006.mp3", "sound-effect-3007.mp3"].every((f) => st.ext.sounds.some((x) => x.file === f)));
// v2.1.3 api.sounds() ให้ระบบอื่นเลือกเสียงจากคลังกลาง
{ const A0 = S.R("api"), sl = A0 && typeof A0.sounds === "function" ? JSON.parse(JSON.stringify(A0.sounds())) : null; ok("api.sounds(): file + Thai name", sl && sl.some((x) => x.file === "water.mp3" && /น้ำ/.test(x.name)) && sl.some((x) => x.file === "sound-effect-287.mp3")); ok("v2.1.5 fish splash sounds named", sl && sl.some((x) => x.file === "fish-splash.mp3" && /ปลากระโดดน้ำ/.test(x.name))); }
ok("starter sets made (sound + status)", st.ext.sets.snd.length >= 5 && st.ext.sets.st.length >= 2);
const S2 = boot({ can: (p, k) => k !== "Portkey_Effects.fxLib" });
ok("no perm: page hidden, state null, actions refused", S2.pages[0].show(S2.p) === false && S2.pages[0].state(S2.p).ext === null && S2.act("setSave", { kind: "anim", set: {} }).error);
ok("bridge-style prefix fxlib.xxx still works", !S.act("fxlib.stopTry", {}));

// ---- ชุดท่าทาง ซ้อน ของ/เอฟเฟกต์/เสียง ----
const set = { name: "ดื่มยา", auto: false, items: [
  { clip: "/Game/A/Open.Open", sec: 2, loop: 1, d: 0, prop: "/Game/P/Bottle.Bottle", hand: "r", snd: "pop.mp3", vol: 80 },
  { clip: "/Game/A/Drink.Drink", sec: 1.5, loop: 2, d: 0.5, prop: "/Game/P/Bottle.Bottle", fx: "/Game/FX/Glow.Glow", fxScale: 2, fxWhere: "front" },
  { clip: "", sec: 2, loop: 1, d: 0, prop: "/Game/P/Bottle.Bottle", hand: "l" },
  { clip: "/Game/A/Drink.Drink", sec: 1, loop: 1, d: 0 },
  { clip: "javascript:x", prop: "../../etc", snd: "../x.mp3", fx: "bad", sec: 99, loop: 9, d: -1 },
] };
const r = S.act("setSave", { kind: "anim", set });
ok("save anim set", typeof r === "string" && /ดื่มยา/.test(r), r);
const saved = S.R("data.anim[data.anim.length - 1]");
ok("step extras kept (prop/hand/snd/vol/fx/fxScale/fxWhere)", saved.items[0].prop === "/Game/P/Bottle.Bottle" && saved.items[0].snd === "pop.mp3" && saved.items[0].vol === 80 && saved.items[1].fx === "/Game/FX/Glow.Glow" && saved.items[1].fxScale === 2 && saved.items[1].fxWhere === "front" && saved.items[2].hand === "l", saved.items.slice(0, 3));
const bad = saved.items[4];
ok("bad values cleaned (paths, ranges)", bad.clip === "" && !bad.prop && !bad.snd && !bad.fx && bad.sec === 15 && bad.loop === 5 && bad.d === 0, bad);
ok("set length = steps one after another", Math.abs(S.R(`setLength("anim", data.anim[data.anim.length-1])`) - (2 + 0.5 + 3 + 2 + 1 + 75)) < 1e-9);
S.R("data.anim[data.anim.length-1].items.pop(); 0");
S.sent.length = 0; S.equips.length = 0;
const len = S.R(`play(PlayerManager.getAll()[0], { anim: data.anim[data.anim.length-1].id }, {})`);
ok("play returns set length", Math.abs(len - 8.5) < 1e-9, len);
const anim = S.sent.find((x) => x[1] === "pkfx:anim");
ok("anims sent in order, empty-clip step uses prop's hold pose", anim && anim[2].steps.map((x) => x.clip).join(",") === "/Game/A/Open.Open,/Game/A/Drink.Drink,/Game/A/HoldPose.HoldPose,/Game/A/Drink.Drink", anim && anim[2].steps);
ok("anim gaps (d) match real start times", anim && anim[2].steps.map((x) => x.d).join(",") === "0,0.5,0,0", anim && anim[2].steps.map((x) => x.d));
S.run(20);
const eq = S.equips.map(([t, a, h]) => `${t / 1000}:${a === "(clear)" ? "clear" : a.split("/").pop() + ":" + h}`);
ok("prop: equip at 0 (right), switch to left hand at step 3 (5.5s), cleared when step 4 starts (7.5s)", eq.join(" ") === "0:clear 0:Bottle.Bottle:r 5.5:clear 5.5:Bottle.Bottle:l 7.5:clear", eq);
const snd = S.sent.filter((x) => x[1] === "pkfx:snd");
ok("sound of step 1 plays at 0s with its volume", snd.length === 1 && snd[0][0] === 0 && snd[0][2].items[0].file === "pop.mp3" && snd[0][2].items[0].vol === 80, snd);
ok("auto name joins anim + prop", S.R(`cleanSet("anim", { auto: true, items: [{ clip: "/Game/A/Drink.Drink", prop: "/Game/P/Bottle.Bottle" }, { prop: "/Game/P/Broom.Broom" }] }).name`) === "ดื่ม + ขวดยา › ไม้กวาด");
ok("old anim sets (clip only) still play as before", (() => { S.sent.length = 0; S.R(`data.anim.push(cleanSet("anim", { name: "x", items: [{ clip: "/Game/A/Drink.Drink", sec: 2, loop: 1, d: 0 }] }))`); S.R(`play(PlayerManager.getAll()[0], { anim: data.anim[data.anim.length-1].id }, {})`); const a = S.sent.find((x) => x[1] === "pkfx:anim"); return a && a[2].steps.length === 1; })());

// ---- ผล 🎬 เล่นชุด ในกระเป๋า ----
const fxset = S.effects.get("fxset");
ok("registers bag effect 🎬 fxset with a set picker", fxset && fxset.icon === "🎬" && fxset.fields[0].kind === "select");
const optsList = fxset.fields[0].options();
ok("picker lists anim sets and combos", optsList.some(([v, t]) => v === `anim:${saved.id}` && /ดื่มยา/.test(t)));
ok("check: missing set -> message", fxset.check(S.p, { set: "anim:nope" }) && fxset.check(S.p, { set: `anim:${saved.id}` }) === null);
S.sent.length = 0;
fxset.run(S.p, { set: `anim:${saved.id}` });
ok("run plays the set", S.sent.some((x) => x[1] === "pkfx:anim"));
S.R("data.st[0].chance = 100; 0"); S.R(`data.combo.push(cleanSet("combo", { name: "c", items: [{ k: "anim", id: ${JSON.stringify(saved.id)}, d: 0 }, { k: "st", id: data.st[0].id }] }))`);
const cid = S.R("data.combo[data.combo.length-1].id");
S.sent.length = 0;
fxset.run(S.p, { set: `combo:${cid}` });
S.run(30);
ok("combo: plays then its status after the set ends", S.sent.some((x) => x[1] === "pkfx:anim") && S.sent.some((x) => x[1] === "pkfx:screen" && x[0] >= 8500));
S.R("startUp.call && 0");
// ---- api ที่ฟาร์มใช้ ----
const api = S.R("api");
ok("api: list/get/length/play/stop/status/comboStatus/registerUsage", ["list", "get", "length", "play", "stop", "status", "comboStatus", "registerUsage"].every((k) => typeof api[k] === "function") && api.list("anim").length >= 1);
api.registerUsage("Portkey_Farm", () => [{ kind: "anim", id: saved.id, where: "ฟาร์ม › แมนเดรก" }]);
ok("usage shows in state", (pg.state(S.p).ext.used[saved.id] || []).includes("ฟาร์ม › แมนเดรก"));
// ---- 🎛️ ตั้งค่าในเกม: ยืมจอเมนู ----
S.act("__mini", {});
ok("__mini: holds the menu", !!S.host.held && typeof S.host.held.onMenuKey === "function");
S.act("editStart", { kind: "snd", set: { name: "x", items: [{ file: "pop.mp3" }] } });
ok("edit opens in-game panel", S.sent.some((x) => x[1] === "pkfx:edit" && x[2].kind === "snd"));
S.host.held.onMenuKey(S.p);
ok("menu key during edit: closes panel and reopens page", S.sent.some((x) => x[1] === "pkfx:edit" && x[2].close) && S.host.released === "effects");
// ---- v2.1.0 🧩 ชุดรวมเลือกจาก 📚 คลังได้ ----
{
  const L = boot();
  const r = L.act("setSave", { kind: "combo", set: { name: "ลองคลัง", items: [
    { k: "anim", id: "lib:/Game/A/Drink.Drink", d: 0 }, { k: "snd", id: "lib:pop.mp3", d: 0.5 }, { k: "hand", id: "lib:/Game/P/Bottle.Bottle", d: 0 },
    { k: "fx", id: "lib:/Game/FX/Glow.Glow", d: 1 }, { k: "obj", id: "lib:/Game/X/Y.Y", d: 0 } ] } });
  const c = L.R(`JSON.stringify(data.combo.find((x) => x.name === "ลองคลัง"))`);
  const cs = JSON.parse(c || "null");
  ok("combo saves lib: ids for anim/snd/hand/fx", cs && cs.items.length === 5 && cs.items[0].id === "lib:/Game/A/Drink.Drink" && cs.items[1].id === "lib:pop.mp3" && cs.items[3].id === "lib:/Game/FX/Glow.Glow", c);
  ok("lib: not allowed for ของโผล่ (cleared)", cs && cs.items[4].id === "");
  L.act("setSave", { kind: "combo", set: { name: "แย่", items: [{ k: "snd", id: "lib:../../evil.mp3" }, { k: "anim", id: "lib:C:/x" }] } });
  ok("bad lib: ids cleared", JSON.parse(L.R(`JSON.stringify(data.combo.find((x) => x.name === "แย่").items.map((x) => x.id))`)).every((x) => x === ""));
  L.sent.length = 0; L.equips.length = 0;
  const len = L.R(`api.play(PlayerManager.getAll()[0], { combo: ${JSON.stringify(cs.id)} })`);
  L.run(5);
  ok("play: lib anim sent", L.sent.some((x) => x[1] === "pkfx:anim" && x[2].steps.some((y) => y.clip === "/Game/A/Drink.Drink")));
  ok("play: lib sound sent at 0.5s", L.sent.some((x) => x[1] === "pkfx:snd" && x[0] === 500 && JSON.stringify(x[2]).includes("pop.mp3")), L.sent.filter((x) => x[1] === "pkfx:snd"));
  ok("play: lib prop held then cleared", L.equips.some((x) => x[1] === "/Game/P/Bottle.Bottle") && L.equips.some((x) => x[1] === "(clear)"));
  ok("combo length counts lib parts (3s)", len >= 3, len);
  L.sent.length = 0;
  L.act("setTry", { kind: "combo", set: { name: "x", items: [{ k: "anim", id: "lib:/Game/A/Open.Open", d: 0 }] } });
  ok("▶ ลองส่วนเดียว (setTry combo with one lib part)", L.sent.some((x) => x[1] === "pkfx:anim" && x[2].steps.some((y) => y.clip === "/Game/A/Open.Open")));
}
// ---- v2.1.1 ✋ ของในมือจากคลังในชุดรวม เลือกมือได้ ----
{
  const L = boot();
  const P = "lib:/Game/P/Bottle.Bottle";
  const save = (name, hand) => { L.act("setSave", { kind: "combo", set: { name, items: [{ k: "hand", id: P, d: 0, ...(hand === undefined ? {} : { hand }) }] } }); return JSON.parse(L.R(`JSON.stringify(data.combo.find((x) => x.name === ${JSON.stringify(name)}))`)); };
  const handOf = (c) => { L.equips.length = 0; L.R(`api.play(PlayerManager.getAll()[0], { combo: ${JSON.stringify(c.id)} })`); L.run(1); const e = L.equips.find((x) => x[1] === "/Game/P/Bottle.Bottle"); return e ? e[2] : "(none)"; };
  const c0 = save("ตามคลัง"), cL = save("ซ้าย", "l"), cB = save("สองมือ", "both"), cX = save("แปลก", "zzz");
  ok("saved hand: default = '' (ตามคลัง)", c0.items[0].hand === "", c0.items[0]);
  ok("saved hand: l / both kept, bad value -> ''", cL.items[0].hand === "l" && cB.items[0].hand === "both" && cX.items[0].hand === "");
  ok("ตามคลัง: no hand override sent to bag (bag uses library hand)", handOf(c0) === undefined, handOf(c0));
  ok("มือซ้าย: bag.equip gets hand l", handOf(cL) === "l");
  ok("สองมือ: bag.equip gets hand b", handOf(cB) === "b");
  L.act("setSave", { kind: "combo", set: { name: "ชุดเอง", items: [{ k: "snd", id: "lib:pop.mp3", d: 0, hand: "l" }] } });
  ok("hand field only kept on ✋ lib rows", JSON.parse(L.R(`JSON.stringify(data.combo.find((x) => x.name === "ชุดเอง").items[0])`)).hand === undefined);
  L.equips.length = 0;
  L.act("setTry", { kind: "combo", set: { name: "x", items: [{ k: "hand", id: P, d: 0, hand: "l" }] } });
  L.run(1);
  ok("▶ ลองส่วนนี้ uses chosen hand", L.equips.some((x) => x[1] === "/Game/P/Bottle.Bottle" && x[2] === "l"), L.equips);
  // ชุดของในมือที่สร้างเอง ตั้งสองมือ = ส่ง b ให้กระเป๋า (เดิมกลายเป็นมือขวา)
  L.act("setSave", { kind: "hand", set: { name: "ถือสองมือ", items: [{ prop: "/Game/P/Box.Box", hand: "both", sec: 2, d: 0 }] } });
  const hs = JSON.parse(L.R(`JSON.stringify(data.hand.find((x) => x.name === "ถือสองมือ"))`));
  L.equips.length = 0; L.R(`api.play(PlayerManager.getAll()[0], { hand: ${JSON.stringify(hs.id)} })`); L.run(1);
  ok("hand set with 🙌 สองมือ -> bag hand b", L.equips.some((x) => x[1] === "/Game/P/Box.Box" && x[2] === "b"), L.equips);
}
// ---- ไม่มีกระเป๋า / ไม่มี sixski-admin ----
const S3 = boot({ noBag: true });
ok("no Portkey_Bag: still starts, page works, no libraries", S3.pages.length === 1 && S3.pages[0].state(S3.p).ext.anims.length === 0);
const S4 = boot({ noHost: true });
ok("no sixski-admin: starts without page (api still there)", S4.pages.length === 0 && typeof S4.R("api.play") === "function");
ok("data saved to data/Portkey_Effects/sets.json (not in resource folder)", (() => { S.R("flush()"); return fs.existsSync(path.join(S.tmp, "data", "Portkey_Effects", "sets.json")); })());
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
