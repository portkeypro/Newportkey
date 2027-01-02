// เทสเซิร์ฟจำลอง Portkey_Effects v3.0.0: node Portkey_Effects/test/server.test.js
// ชุดแบบเดียว · แปลงชุดเก่า · เล่นตามเวลา · สิทธิ์ · ผล เล่นชุด ในกระเป๋า · api ที่ฟาร์ม/แล็บตกปลาใช้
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
  if (!opts.noGame) { fs.mkdirSync(path.join(resDir, "gamedata"), { recursive: true }); fs.copyFileSync(path.join(ROOT, "gamedata", "sounds.tsv"), path.join(resDir, "gamedata", "sounds.tsv")); }
  const dataDir = path.join(tmp, "data", "Portkey_Effects"), setsFile = path.join(dataDir, "sets.json");
  if (opts.old !== undefined) { fs.mkdirSync(dataDir, { recursive: true }); fs.writeFileSync(setsFile, typeof opts.old === "string" ? opts.old : JSON.stringify(opts.old)); }
  const handlers = {}, clientOn = {}, fxMade = [], objMade = [];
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
    equip: (pl, prop, o) => equips.push([clock, prop, o.hand || ""]), items: () => [], count: () => opts.guard || 0, catalog: () => opts.catalog || {}, savedPose: (x) => (library.props.find((y) => y.path === x) || {}).pose || "", itemLabel: (x) => x,
    registerEffect: (d) => effects.set(d.type, d), unregisterEffect: (t) => effects.delete(t),
  };
  const sent = [], chats = [], played = [], stopped = []; let sid = 0;
  const Audio = { bankFor: (ev) => (/^zz_typed/i.test(ev) ? "Bank_Typed" : /^diffindo/i.test(ev) ? "Diffindo_Bank" : ""), playSoundForPlayer: (pl, ev, o) => { played.push([clock, "me", ev, o]); return ++sid; },
    playSoundAt: (ev, x, y, z, o) => { played.push([clock, "at", ev, o, [x, y, z]]); return ++sid; }, playSoundOnPlayer: (pl, ev, o) => { played.push([clock, "on", ev, o]); return ++sid; }, stopSound: (id) => { stopped.push(id); return true; } };
  const p = { id: 3, nickname: "Admin", accountId: "a3", health: 100, location: () => ({ x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland" }),
    emit: (ev, d) => sent.push([clock, ev, JSON.parse(d)]), sendChat: (m) => chats.push(m), clearProp: () => equips.push([clock, "(clear)"]), equipProp() {}, setHealth(h) { this.health = h; } };
  const ctx = { require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"), console: { log() {}, warn() {}, error() {} },
    setInterval: () => 0, clearInterval() {}, setTimeout: fakeSet, clearTimeout: (t) => { if (t) t.done = true; }, Date: { now: () => clock }, Math, JSON,
    Events: { on: (n, f) => (handlers[n] = handlers[n] || []).push(f), onClient: (n, f) => { clientOn[n] = f; }, emit() {} },
    Fx: { catalog: () => [], create: (k, pth, o) => { fxMade.push([clock, pth, o]); return {}; }, destroy() {} },
    WorldObject: { create: (k, m) => { objMade.push([clock, m]); return {}; }, destroy() {} },
    Exports: { get: (r) => { if (r === "sixski-admin" && !opts.noHost) return host; if (r === "Portkey_Bag" && !opts.noBag) return bag; throw new Error("no"); }, register() {} },
    PlayerManager: { getAll: () => [p] }, Buffer, ...(opts.noAudio ? {} : { Audio }) };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8"), ctx);
  vm.runInContext("startUp();", ctx);
  return { played, stopped, chats,  handlers, clientOn, fxMade, objMade, setsFile, dataDir, ctx, host, pages, perms, effects, equips, sent, p, run, tmp, R: (c) => vm.runInContext(c, ctx), act: (t, d) => pages[0].act(p, t, d) };
}

const J = (x) => JSON.parse(JSON.stringify(x));
const near = (a, b) => Math.abs(a - b) < 0.01;
const DRINK = "/Game/A/Drink.Drink", OPEN = "/Game/A/Open.Open", POSE = "/Game/A/HoldPose.HoldPose", BOTTLE = "/Game/P/Bottle.Bottle", BROOM = "/Game/P/Broom.Broom", GLOW = "/Game/FX/Glow.Glow";
const eq = (S) => S.equips.map(([t, a, h]) => `${t / 1000}:${a === "(clear)" ? "clear" : a.split("/").pop().split(".")[0] + (h ? ":" + h : "")}`).join(" ");
const reset = (S) => { S.run(700); S.equips.length = 0; S.sent.length = 0; S.fxMade.length = 0; S.objMade.length = 0; };
// เล่นแล้วคืนเวลาเทียบกับตอนเริ่ม
const play = (S, refs, sec = 60) => { const t0 = S.R("Date.now()"); const len = S.R("api").play(S.p, refs, { at: { x: 5, y: 5, z: 5, areaId: "Overland" } }); S.run(sec); for (const l of [S.equips, S.sent, S.fxMade, S.objMade]) for (const r of l) r[0] -= t0; return len; };

// ---- หน้า ADMIN / สิทธิ์ ----
let S = boot();
const pg = S.pages[0], VER = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).version;
ok("page data registered without its own menu", pg && pg.id === "effects" && pg.inMenu === false && pg.script === `/Portkey_Effects/ui/sixski-bridge.js?v=${VER}` && S.R("VERSION") === VER, pg && pg.script);
ok("perm fxLib kept", S.perms.some(([r, l, g]) => r === "Portkey_Effects" && l[0][0] === "fxLib" && g === "ชุดเอฟเฟกต์"));
const st = J(pg.state(S.p).ext);
ok("state: one list of sets + libraries", Array.isArray(st.sets) && st.sets.length === 5 && st.anims.length === 2 && st.props.length === 2 && st.sounds.length >= 7 && st.props[0].pose === POSE);
ok("user sound files still in library", ["sound-effect-287.mp3", "sound-effect-1674.mp3"].every((f) => st.sounds.some((x) => x.file === f)));
ok("v3.1.0 wand sounds in library with names", [["wand-perfect.mp3", "เพอร์เฟกต์ ร่ายมนต์"], ["wand-draw.mp3", "ลากไม้ร่ายมนต์"], ["harvest-diffindo.mp3", "เก็บพืช ดิฟฟินโด"]].every(([f, n]) => st.sounds.some((x) => x.file === f && x.name.includes(n))));
{ S.sent.length = 0; const A = S.R("api"); const r1 = A.playSound(S.p, "wand-perfect.mp3", { vol: 80 }), r2 = A.playSound(S.p, "nope.mp3"), r3 = A.playSound(S.p, "../x.mp3");
  const snd = S.sent.filter((x) => x[1] === "pkfx:snd");
  ok("v3.1.0 api.playSound plays a library file only", r1 === true && r2 === false && r3 === false && snd.length === 1 && snd[0][2].items[0].file === "wand-perfect.mp3" && snd[0][2].items[0].vol === 80, JSON.stringify(snd)); }
const S2 = boot({ can: (p, k) => k !== "Portkey_Effects.fxLib" });
ok("no perm: hidden, state null, every action refused", S2.pages[0].show(S2.p) === false && S2.pages[0].state(S2.p).ext === null && S2.R("api").canEdit(S2.p) === false && ["setSave", "setCopy", "setDelete", "setTry", "editStart"].every((a) => S2.act(a, { id: "x", set: {} }).error));

// ---- สร้าง / แก้ / สำเนา / ลบ ----
const cake = { name: "กินเค้ก", parts: [{ t: "hold", prop: BOTTLE, sec: 3, d: 0 }, { t: "snd", file: "pop.mp3", vol: 70, d: 0.5 }, { t: "fx", path: GLOW, d: 1, where: "me" }] };
ok("save new set", /สร้าง/.test(S.act("setSave", { set: cake })));
const id = S.R("data.sets[data.sets.length-1].id");
reset(S); let len = play(S, { combo: id });
ok("held item: hand/position/pose all from the item page", eq(S) === "0:Bottle 3:clear" && S.sent.some(([t, e, d]) => e === "pkfx:anim" && d.steps.length === 1 && d.steps[0].clip === POSE && d.steps[0].hold && d.steps[0].sec === 3) && len === 3, [eq(S), S.sent, len]);
ok("sound and effect start at their own time", S.sent.some(([t, e, d]) => e === "pkfx:snd" && d.items[0].d === 0.5) && S.fxMade.length === 1 && S.fxMade[0][0] === 1000);
S.act("setSave", { id, set: { ...cake, parts: [{ ...cake.parts[0], clip: DRINK, loop: 2, sec: 1.5 }] } }); reset(S); play(S, { combo: id });
ok("another pose can override the saved one", S.sent.find((x) => x[1] === "pkfx:anim")[2].steps[0].clip === DRINK && S.sent.find((x) => x[1] === "pkfx:anim")[2].steps[0].loop === 2 && eq(S) === "0:Bottle 3:clear");
ok("bad values are cleaned", (() => { const c = J(S.R("cleanSet")({ name: "x".repeat(99), parts: [{ t: "hold", clip: "javascript:x", prop: "../../etc", sec: 999, d: -5 }, { t: "snd", file: "../a.mp3" }, { t: "nope" }, null] })); return c.name.length === 40 && c.parts.length === 2 && c.parts[0].clip === "" && c.parts[0].prop === "" && c.parts[0].sec === 60 && c.parts[0].d === 0 && c.parts[1].file === ""; })());
S.act("setCopy", { id }); const n0 = S.R("data.sets.length");
ok("copy gets its own id", new Set(J(S.R("data.sets.map((s) => s.id)"))).size === n0 && /สำเนา/.test(S.R("data.sets[data.sets.length-1].name")));
S.act("setDelete", { id: S.R("data.sets[data.sets.length-1].id") }); ok("delete", S.R("data.sets.length") === n0 - 1);
ok("saving a set deleted by someone else = error, not a new set", S.act("setSave", { id: "gone", set: cake }).error && S.R("data.sets.length") === n0 - 1);

// ---- ท่า/ของซ้อนเวลา ----
const hold = (parts, sec) => { reset(S); const s = S.R("cleanSet")({ parts: parts.map((x) => ({ t: "hold", ...x })) }); S.R("data.sets").push(s); play(S, { combo: s.id }, sec); S.R("data.sets").pop(); const a = S.sent.find((x) => x[1] === "pkfx:anim"); return [eq(S), a ? a[2].steps.map((x) => `${x.clip.split(".").pop()} d${+x.d.toFixed(2)} s${+x.sec.toFixed(2)}`).join(", ") : ""]; };
let r = hold([{ prop: BOTTLE, clip: OPEN, sec: 2, d: 0 }, { prop: BOTTLE, clip: DRINK, sec: 2, d: 2 }]);
ok("same item across two parts: not dropped in between", r[0] === "0:Bottle 4:clear" && r[1] === "Open d0 s2, Drink d0 s2", r);
r = hold([{ prop: BOTTLE, sec: 2, d: 0 }, { prop: BROOM, sec: 2, d: 2 }]);
ok("item swap: old one cleared first", /^0:Bottle (2:clear )+2:Broom 4:clear$/.test(r[0]), r);
r = hold([{ prop: BOTTLE, sec: 4, d: 0 }, { prop: BROOM, sec: 2, d: 1 }]);
ok("overlap: the one still held comes back", r[0] === "0:Bottle 1:Broom 3:clear 3:Bottle 4:clear", r);
r = hold([{ clip: DRINK, sec: 3, d: 0 }, { prop: BOTTLE, sec: 3, d: 0 }]);
ok("chosen pose wins over the saved pose at the same time", r[1] === "Drink d0 s3", r);
r = hold([{ clip: DRINK, sec: 4, d: 0 }, { clip: OPEN, sec: 2, d: 1 }]);
ok("overlapping poses: next one cuts the first", r[1] === "Drink d0 s1, Open d0 s2", r);
r = hold([{ clip: DRINK, sec: 1, d: 0.5 }, { clip: OPEN, sec: 2, d: 4 }]);
ok("gap between poses kept", r[1] === "Drink d0.5 s1, Open d2.5 s2", r);

// ---- แปลงชุดเก่า ----
const old = { version: "2.1.6", starters: true,
  anim: [{ id: "a1", name: "ดื่มยา", auto: true, items: [{ clip: OPEN, sec: 2, loop: 1, d: 0, prop: BOTTLE, hand: "r", snd: "pop.mp3", vol: 80 }, { clip: DRINK, sec: 1.5, loop: 2, d: 0.5, prop: BOTTLE, hand: "r", fx: GLOW, fxScale: 2, fxWhere: "front" }, { clip: "", sec: 2, loop: 1, d: 0, prop: BOTTLE, hand: "l" }] }],
  snd: [{ id: "s1", name: "กรี๊ด", hear: "near", range: 20, items: [{ file: "scream.mp3", vol: 85, from: 0.5, to: 2, d: 2.2 }] }],
  fx: [{ id: "f1", name: "แสง", items: [{ path: GLOW, scale: 1.5, sec: 3, where: "spot", yaw: 90, pitch: 10, d: 1 }] }, { id: "dup", name: "ซ้ำ", items: [{ path: GLOW, d: 0 }] }],
  hand: [{ id: "h1", name: "ถือ", items: [{ prop: BOTTLE, hand: "r", scale: 1, sec: 4, d: 0 }] }, { id: "h2", name: "ถือปรับเอง", items: [{ prop: BROOM, hand: "both", scale: 1.5, sec: 2, d: 0, own: true, ox: 3, oy: 4, rp: 5, ry: 6 }] }],
  st: [{ id: "st1", name: "โดนกัด", chance: 25, noDie: false, guard: "glove", items: [{ k: "hp", v: 15, d: 0 }, { k: "anim", v: "a1", d: 1 }] }],
  obj: [{ id: "o1", name: "บัว", items: [{ model: "/Game/M/SM_Can.SM_Can", where: "spot", u: 50, sec: 5, move: "tilt", amt: 40, d: 0, att: [{ t: "fx", path: GLOW, fo: 40, fu: 10 }, { t: "snd", file: "water.mp3", d: 1 }] }] }],
  combo: [{ id: "c1", name: "รวม", items: [{ k: "anim", id: "a1", d: 1 }, { k: "snd", id: "s1", d: 0.5 }, { k: "st", id: "st1", d: 0 }, { k: "obj", id: "o1", d: 0 }, { k: "fx", id: "deleted", d: 0 }] },
    { id: "c2", name: "คลัง", items: [{ k: "snd", id: "lib:pop.mp3", d: 0 }, { k: "hand", id: `lib:${BOTTLE}`, hand: "l", d: 2 }] }, { id: "dup", name: "ซ้ำรวม", items: [{ k: "fx", id: "f1", d: 0 }] }] };
const M = boot({ old, catalog: { potion: { label: "น้ำยา", cmds: [{ name: "ดื่ม", effects: [{ type: "fxset", set: "anim:a1" }] }] }, cake: { label: "เค้ก", cmds: [{ name: "กิน", effects: [{ type: "fxset", set: "combo:c1" }] }] } } });
const A = M.R("api"), by = (x) => J(M.R("data.sets")).find((s) => s.id === x);
ok("every old set converted, same ids", ["a1", "s1", "f1", "h1", "h2", "st1", "o1", "c1", "c2", "dup"].every(by) && M.R("data.sets.length") === 11, J(M.R("data.sets")).map((s) => s.id));
ok("old file kept as backup, new file is the new form", JSON.parse(fs.readFileSync(path.join(M.dataDir, "sets-before-v3.json"), "utf8")).anim.length === 1 && Array.isArray(JSON.parse(fs.readFileSync(M.setsFile, "utf8")).sets));
let p = by("a1").parts;
ok("old pose steps become parts with real start times", p.map((x) => `${x.t}@${x.d}`).join(" ") === "hold@0 snd@0 hold@2.5 fx@2.5 hold@5.5" && p[1].vol === 80 && p[3].scale === 2 && p[3].where === "front" && p[3].sec === 3 && p[4].hand === "l" && !p[0].hand, p);
reset(M); play(M, { anim: "a1" });
ok("old pose set plays with the same timing", /^0:Bottle 2:clear 2.5:Bottle (5.5:clear )+5.5:Bottle:l 7.5:clear$/.test(eq(M)) && M.sent.find((x) => x[1] === "pkfx:anim")[2].steps.length === 3, eq(M));
p = by("s1").parts[0]; ok("sound: trim, hearing range kept", p.from === 0.5 && p.to === 2 && p.hear === "near" && p.range === 20 && p.d === 2.2, p);
p = by("f1").parts[0]; ok("effect: rotation, place, size kept", p.yaw === 90 && p.pitch === 10 && p.where === "spot" && p.scale === 1.5 && p.sec === 3, p);
p = by("h2").parts[0]; ok("own hold values kept until switched to the item page", p.own && p.ox === 3 && p.ry === 6 && p.hand === "both" && p.scale === 1.5, p);
p = by("st1"); ok("status: chance, can die, guard kept", p.chance === 25 && p.noDie === false && p.guard === "glove" && p.parts.length === 2, p);
p = by("o1").parts[0]; ok("object: move + attached effect/sound kept", p.move === "tilt" && p.amt === 40 && p.u === 50 && p.att.length === 2 && p.att[0].fo === 40, p);
p = by("c1"); ok("combined set: parts copied in with the offset, missing ones skipped", p.parts.filter((x) => x.t === "hold").map((x) => x.d).join() === "1,3.5,6.5" && p.parts.find((x) => x.file === "scream.mp3").d === 2.7 && p.chance === 25 && p.guard === "glove" && p.parts.filter((x) => x.t === "st").length === 2, p);
p = by("c2"); ok("combined set from libraries", p.parts[0].file === "pop.mp3" && p.parts[1].prop === BOTTLE && p.parts[1].hand === "l" && p.parts[1].d === 2, p);
ok("same id used by two kinds: both still found", A.get("combo", "dup").name === "ซ้ำรวม" && A.get("fx", "dup").name === "ซ้ำ");
const again = boot({ old: JSON.parse(fs.readFileSync(M.setsFile, "utf8")) });
ok("restart: nothing changes, not converted twice", JSON.stringify(again.R("data.sets")) === JSON.stringify(M.R("data.sets")) && !fs.existsSync(path.join(again.dataDir, "sets-before-v3.json")) && again.R("api").get("fx", "dup").name === "ซ้ำ");
const bad = boot({ old: "{broken" }); ok("broken file: kept aside, server still starts", fs.readFileSync(path.join(bad.dataDir, "sets-broken.json"), "utf8") === "{broken" && bad.pages.length === 1);

// ---- api ที่ฟาร์ม / แล็บตกปลา ใช้ ----
reset(M); play(M, { anim: "a1", snd: "s1", fx: "f1" });
ok("old-style call with several sets plays them together", M.sent.filter((x) => x[1] === "pkfx:snd").length === 2 && M.fxMade.length === 2 && M.sent.some((x) => x[1] === "pkfx:anim"), M.fxMade);
ok("list(kind) = only sets with that part, list() = all", A.list("st").map((x) => x.id).sort().join() === "c1,st1" && A.list("combo").length === 11 && A.list().length === 11 && A.list("obj").length === 2);
ok("get().items tells which parts exist", A.get("combo", "c1").items.map((x) => x.k).sort().join() === "anim,fx,hand,obj,snd,st" && A.get("combo", "s1").items.map((x) => x.k).join() === "snd" && A.get("combo", "zz") === null);
ok("comboStatus", A.comboStatus("c1") === "c1" && A.comboStatus("s1") === "");
reset(M); M.R("Math").random = () => 0; ok("status runs by id, play never runs it", A.status(M.p, "st1") === true); M.run(5);
ok("status: hp + next set", M.p.health === 85 && M.sent.some((x) => x[1] === "pkfx:anim"));
M.R("Math").random = () => 0.5; ok("status chance respected", A.status(M.p, "st1") === false);
A.registerUsage("Farm", () => [{ kind: "anim", id: "a1", where: "ฟาร์ม › แมนเดรก" }]);
ok("used-at list: items + farm", JSON.stringify(M.pages[0].state(M.p).ext.used.a1) === JSON.stringify(["ไอเท็ม น้ำยา", "ฟาร์ม › แมนเดรก"]), M.pages[0].state(M.p).ext.used);

// ---- ไอเท็มในกระเป๋า ----
const E = M.effects.get("fxset"), opts = J(E.fields[0].options());
ok("item choice: every set once + old value still shown by name", opts.filter((o) => o[0].startsWith("combo:")).length === 11 && opts.some((o) => o[0] === "anim:a1" && o[1] === "ดื่มยา"));
M.R("Math").random = () => 0; M.p.health = 100;
ok("item plays old and new values", E.check(M.p, { set: "anim:a1" }) === null && E.check(M.p, { set: "combo:c1" }) === null && /ถูกลบ/.test(E.check(M.p, { set: "combo:none" })));
reset(M); E.run(M.p, { set: "combo:c1" }); M.run(30); ok("item: status after the action", M.p.health === 85 && M.equips.length > 0 && M.objMade.length === 1);

// ---- ลอง + ปรับในเกม ----
reset(M); M.p.health = 100; M.act("setTry", { set: { parts: [{ t: "st", k: "hp", v: 5, d: 0 }] } }); M.run(1); ok("try a status-only set", M.p.health === 95);
M.act("editStart", { id: "f1", set: by("f1") });
ok("in-game edit: menu lent, panel opened, preview + ring shown", M.host.held && M.sent.some((x) => x[1] === "pkfx:edit" && x[2].set && x[2].set.id === "f1") && M.sent.some((x) => x[1] === "pkfx:edit" && x[2].ring && x[2].ring.part === "fx"));
const op = (d) => M.clientOn["pkfx:editOp"](M.p, JSON.stringify(d));
const ed = by("f1"); ed.parts[0].yaw = 45; ed.parts.push({ t: "hold", prop: BOTTLE, sec: 2, d: 0 });
op({ op: "sel", set: ed, i: 1, part: "obj" }); ok("hold part: no ring", M.sent[M.sent.length - 1][2].ring === null);
M.host.released = ""; op({ op: "save", set: { ...ed, id: "a1" } });
ok("save from the panel: right set, back to the bag page", by("f1").parts[0].yaw === 45 && by("f1").parts.length === 2 && by("a1").parts.length === 5 && M.host.released === "bag", M.host.released);
M.act("editStart", { id: "", set: { name: "ใหม่", parts: [] } }); const c0 = M.R("data.sets.length"); op({ op: "play", set: { parts: [] }, only: -1 }); op({ op: "save", set: { name: "ใหม่", parts: [] } });
ok("new set can be saved from the panel", M.R("data.sets.length") === c0 + 1);
M.act("editStart", { id: "f1", set: by("f1") }); M.host.released = ""; M.host.held.onMenuKey(M.p); ok("menu key = cancel, page comes back", M.host.released === "bag" && M.R("editing.size") === 0);

// ---- v3.3.0 🎮 เสียงของเกม ----
{
  const G = boot(), pe = () => G.pageEvents || [];
  const st0 = J(G.pages[0].state(G.p).ext), gs = st0.sounds.filter((x) => x.game);
  ok("game list loaded from gamedata (no _Stop names)", st0.gameTotal > 5400 && st0.gameTotal < 5600 && !G.R("gameList()").some((x) => /_stop$/i.test(x.ev)), st0.gameTotal);
  ok("7 game sounds in library with Thai names", gs.length === 7 && gs.some((x) => x.file === "wwise:diffindo_cast" && /ร่าย Diffindo/.test(x.name)) && gs.some((x) => x.file === "wwise:Nurturing_Herbology_Grow_Play" && x.folder === "Nurturing/Nurturing_Herbology/Herbology"), gs);
  ok("file sounds still there", st0.sounds.some((x) => x.file === "wand-perfect.mp3" && !x.game));
  ok("api.sounds() = files only (farm/fishing/fishlab play in a web page) · {game:true} = all", G.R("api").sounds().every((x) => !/^wwise:/.test(x.file)) && G.R("api").sounds({ game: true }).filter((x) => x.game).length === 7);
  G.evs = []; G.host.pageEvent = (p, id, ev, d) => { G.ev = [ev, d]; G.evs.push([ev, d]); };
  G.act("gsndFind", { q: "diffindo cast", top: "" });
  ok("search: words must all match, tells library state", G.ev[0] === "fx.gsnd" && G.ev[1].rows.every((r) => /diffindo/i.test(r.e) && /cast/i.test(r.e)) && G.ev[1].rows.length === 4 && G.ev[1].rows.find((r) => r.e === "diffindo_cast").in === true && G.ev[1].rows.find((r) => r.e === "diffindo_cast_motion").in === false, G.ev[1].rows);
  G.act("gsndFind", { q: "", top: "Music" });
  ok("search by top folder + folder counts + max 200 rows", G.ev[1].found > 250 && G.ev[1].rows.length === 200 && G.ev[1].rows.every((r) => /^Music/.test(r.f)) && G.ev[1].tops[0][0] === "MagicalCreatures", [G.ev[1].found, G.ev[1].tops[0]]);
  G.played.length = 0;
  const hr = G.act("gsndHear", { ev: "diffindo_cast" });
  ok("hear a game sound: only for me, loads its bank first, says so", /ชุดเสียง Diffindo_Bank/.test(hr) && G.played.length === 1 && G.played[0][1] === "me" && G.played[0][2] === "diffindo_cast" && G.played[0][3].duration === 30 && G.played[0][3].bank === "Diffindo_Bank", [hr, G.played]);
  const mc = G.R("gameList()").find((x) => x.stop);
  G.played.length = 0; G.act("gsndHear", { ev: mc.ev });
  ok("hear a _Play sound: posts its _Stop when it ends", G.played[0][3].stopEvent === mc.stop && G.stopped.length === 1, [mc, G.played[0]]);
  G.evs.length = 0; G.act("gsndHear", { ev: "diffindo_cast" });
  ok("v3.4.0 hear tells the page it started (for the play bar)", G.evs.some(([n, d]) => n === "fx.gplay" && d.ev === "diffindo_cast" && d.ok === true && d.max === 30), G.evs);
  const ns = G.stopped.length; ok("v3.4.0 ⏹ stops what I'm hearing", G.act("gsndStop", {}) === null && G.stopped.length === ns + 1);
  ok("v3.4.0 🚫 hide: gone from search, counted, kept", /ซ่อน/.test(G.act("gsndHide", { ev: "diffindo_cast" })) && (G.act("gsndFind", { q: "diffindo cast" }), !G.ev[1].rows.some((r) => r.e === "diffindo_cast") && G.ev[1].hidden === 1) && G.R("data.gsHide.length") === 1);
  ok("hide twice = once · unknown refused · unhide all", (G.act("gsndHide", { ev: "DIFFINDO_CAST" }), G.R("data.gsHide.length") === 1) && /ไม่มีเสียง/.test(G.act("gsndHide", { ev: "zz_unknown" }).error) && /คืน/.test(G.act("gsndHide", { all: true })) && G.R("data.gsHide.length") === 0);
  G.evs.length = 0; G.act("gsndHear", { ev: "zz_unknown" });
  ok("v3.5.0 refused sound: the play bar is told why (not stuck)", G.evs.some(([n, d]) => n === "fx.gplay" && d.ev === "zz_unknown" && d.ok === false && /ไม่รู้จัก/.test(d.why)), G.evs);
  { const gl = G.R("gameList()"), bad = gl.filter((x) => /^Ambience/i.test(x.folder) || /\/Ambiences?(\/|$)/i.test(x.folder) || /^Amb(3D|2D)?_/i.test(x.ev)), miss = G.R("GAME_STARTERS.filter(([e]) => !gameRow(e)).map(([e]) => e)");
    ok("v3.5.0 ambience sounds left out of the list, starters kept", !bad.length && gl.length > 5400 && !miss.length, [bad.slice(0, 3), gl.length, miss]); }
  { const n0 = G.R("data.sets.length"), A = G.R("api"), id = A.diffSet(), st = G.R(`data.sets.find((s) => s.id === "${id}")`);
    ok("v3.6.0 ✂️ Diffindo set made once on request: swipe pose + cast/whoosh/impact near", id === "c_diffindo" && G.R("data.sets.length") === n0 + 1 && st.parts[0].t === "hold" && /Diffindo_Swipe_R2L/.test(st.parts[0].clip) && st.parts.slice(1).map((x) => `${x.file}@${x.d}:${x.hear}`).join() === "wwise:diffindo_cast@0:near,wwise:diffindo_whoosh@0.3:near,wwise:diffindo_impact@0.6:near", st);
    G.act("setDelete", { id });
    ok("deleted Diffindo set stays deleted", A.diffSet() === "" && G.R("data.sets.length") === n0);
    const nid = A.saveSet({ name: "ของฟาร์ม", parts: [{ t: "snd", file: "pop.mp3", hear: "near" }] });
    ok("saveSet makes a new set, empty refused", !!nid && G.R(`data.sets.some((s) => s.id === "${nid}")`) && A.saveSet({ parts: [] }) === "");
    G.act("setDelete", { id: nid }); }
  { const A = G.R("api");
    const m0 = A.soundSlots("Portkey_Treasure", [{ k: "near", name: "ใกล้สมบัติ", def: "/Portkey_Treasure/ui/sounds/sparkle.mp3" }, { k: "bad key!", name: "x" }]);
    ok("v3.7.0 📍 register slots: bad keys dropped, nothing chosen = {}", JSON.stringify(m0) === "{}" && J(G.pages[0].state(G.p).ext).slots[0].list.length === 1);
    ok("slotSet: pick a file / a game sound / unknown refused / reset", /ใช้เสียงใหม่/.test(G.act("slotSet", { res: "Portkey_Treasure", k: "near", v: "pop.mp3" })) && A.soundSlots("Portkey_Treasure", [{ k: "near", name: "ใกล้สมบัติ" }]).near === "/Portkey_Effects/ui/sounds/pop.mp3"
      && /ใช้เสียงใหม่/.test(G.act("slotSet", { res: "Portkey_Treasure", k: "near", v: "wwise:diffindo_cast" })) && A.soundSlots("Portkey_Treasure", [{ k: "near", name: "ใกล้สมบัติ" }]).near === "wwise:diffindo_cast"
      && /ไม่มีเสียง/.test(G.act("slotSet", { res: "Portkey_Treasure", k: "near", v: "zz.mp3" }).error) && /ไม่มีจุด/.test(G.act("slotSet", { res: "Nope", k: "near", v: "pop.mp3" }).error)
      && /เดิม/.test(G.act("slotSet", { res: "Portkey_Treasure", k: "near", v: "" })) && JSON.stringify(A.soundSlots("Portkey_Treasure", [{ k: "near", name: "ใกล้สมบัติ" }])) === "{}");
  }
  {   // v3.8.0 🚫 ซ่อน Blueprint
    const BP = "/Game/Levels/WorldEvents/BP_X.BP_X_C";
    ok("v3.8.0 bpHide: hide once, shown in state, bad path refused, unhide all", /ซ่อน BP_X/.test(G.act("bpHide", { p: BP })) && (G.act("bpHide", { p: BP }), G.R("data.bpHide.length") === 1)
      && J(G.pages[0].state(G.p).ext).bpHide[0] === BP && /ไม่ถูกต้อง/.test(G.act("bpHide", { p: "../x" }).error) && /คืน Blueprint ที่ซ่อนไว้ 1/.test(G.act("bpHide", { all: true })) && G.R("data.bpHide.length") === 0);
  }
  ok("hear refuses unknown names", /ไม่มีเสียง/.test(G.act("gsndHear", { ev: "no_such_sound" }).error) && /ไม่มีเสียง/.test(G.act("gsndHear", { ev: "../x" }).error));
  ok("add with Thai name", /เข้าคลัง/.test(G.act("gsndAdd", { ev: "diffindo_cast_motion", name: "ร่ายไม้ (มือ)" })) && J(G.pages[0].state(G.p).ext).sounds.some((x) => x.file === "wwise:diffindo_cast_motion" && x.name === "ร่ายไม้ (มือ)"));
  ok("add without name shows English name", /เข้าคลัง/.test(G.act("gsndAdd", { ev: "DIFFINDO_PULSE" })) && J(G.pages[0].state(G.p).ext).sounds.some((x) => x.file === "wwise:diffindo_pulse" && x.name === "🎮 diffindo_pulse"));
  ok("rename = add again · no duplicate", /ตั้งชื่อ/.test(G.act("gsndAdd", { ev: "diffindo_pulse", name: "พัลส์" })) && G.R("data.gsnd.filter((g) => g.ev === 'diffindo_pulse').length") === 1);
  ok("typed name the game knows but not in list", /เข้าคลัง/.test(G.act("gsndAdd", { ev: "zz_typed_one" })) && /ไม่มีเสียง/.test(G.act("gsndAdd", { ev: "zz_unknown" }).error));
  // ชุดที่ใช้เสียงของเกม
  G.act("setSave", { set: { name: "ฟันไม้", parts: [{ t: "snd", file: "wwise:diffindo_cast", vol: 70, d: 0.5 }, { t: "snd", file: "wwise:diffindo_impact", d: 1.2, hear: "near", range: 20, to: 2 }, { t: "snd", file: "pop.mp3", d: 0 }] } });
  const gid = G.R("data.sets[data.sets.length-1].id");
  ok("set keeps game sound parts", G.R(`data.sets.find((s) => s.id === "${gid}").parts.filter((x) => /^wwise:/.test(x.file)).length`) === 2);
  G.run(700); G.played.length = 0; G.sent.length = 0; const t0 = G.R("Date.now()");
  G.R("api").play(G.p, { combo: gid }, { at: { x: 5, y: 6, z: 7, areaId: "Overland" } }); G.run(10);
  const pl = G.played.map(([t, k, ev, o, at]) => [(t - t0) / 1000, k, ev, o, at]);
  ok("play: game sound for me at its time, with its bank", pl.some(([t, k, ev, o]) => t === 0.5 && k === "me" && ev === "diffindo_cast" && o.bank === "Diffindo_Bank"), pl);
  ok("play: near game sound at the spot, range in cm, cut at 'to'", pl.some(([t, k, ev, o, at]) => t === 1.2 && k === "at" && ev === "diffindo_impact" && o.range === 2000 && o.duration === 2 && o.map === "Overland" && at.join() === "5,6,7"), pl);
  ok("play: mp3 still goes to the screen, game names do not", G.sent.filter((x) => x[1] === "pkfx:snd").every((x) => x[2].items.every((i) => !/^wwise:/.test(i.file))) && G.sent.some((x) => x[1] === "pkfx:snd" && x[2].items[0].file === "pop.mp3"));
  G.played.length = 0; G.stopped.length = 0; G.R("api").play(G.p, { combo: gid }); G.run(0.8); G.R("api").stop(G.p); const cut = G.R("Date.now()"); G.run(5);
  ok("stop: stops game sounds that started, later ones never start", G.played.length === 1 && G.stopped.length >= 1 && G.played.every(([t]) => t <= cut), [G.played, G.stopped]);
  ok("api.playSound plays a game sound in the library", G.R("api").playSound(G.p, "wwise:diffindo_cast") === true && G.R("api").playSound(G.p, "wwise:diffindo_projectile") === false);
  G.run(1); const d1 = G.act("gsndDel", { ev: "diffindo_cast" }), d2 = G.act("gsndDel", { ev: "diffindo_impact" }); G.played.length = 0; G.R("api").play(G.p, { combo: gid }); G.run(5);
  ok("remove from library: sets using it still play", /ออกจากคลัง/.test(d1) && /1 ชุด/.test(d2) && G.played.length === 2, [d1, d2, G.played]);
  G.R("flush()");
  const saved = JSON.parse(fs.readFileSync(G.setsFile, "utf8"));
  ok("library saved · starters not added twice after restart", saved.gsStarters === true && saved.gsnd.length === 8 && !saved.gsnd.some((g) => g.ev === "diffindo_cast"), saved.gsnd);
  const N = boot({ noAudio: true, noGame: true });
  ok("no Audio / no gamedata: page still works, nothing added", J(N.pages[0].state(N.p).ext).gameTotal === 0 && J(N.pages[0].state(N.p).ext).audioOn === false && /ไม่มีเสียง/.test(N.act("gsndHear", { ev: "diffindo_cast" }).error));
  // v3.4.0 📤 เพิ่มไฟล์เสียงจากเครื่อง
  const U = boot(), dir = path.join(U.tmp, "resources", "Portkey_Effects", "ui", "sounds");
  const mp3 = Buffer.concat([Buffer.from("ID3"), Buffer.alloc(250 * 1024, 7)]), CH = 96 * 1024, n = Math.ceil(mp3.length / CH);
  const rs = []; for (let i = 0; i < n; i++) rs.push(U.act("sndUp", { id: "u1", i, n, file: "My Sound!.mp3", name: "เสียงของฉัน", data: mp3.subarray(i * CH, (i + 1) * CH).toString("base64") }));
  const us = J(U.pages[0].state(U.p).ext).sounds.find((x) => x.file === "My-Sound.mp3");
  ok("upload in pieces: saved with a safe name + Thai name, marked as uploaded", rs.slice(0, -1).every((r) => r === null) && /เพิ่มเสียง "เสียงของฉัน"/.test(rs[n - 1]) && fs.readFileSync(path.join(dir, "My-Sound.mp3")).equals(mp3) && us && us.name === "เสียงของฉัน" && us.up === true, [rs[n - 1], us]);
  U.act("sndUp", { id: "u2", i: 0, n: 1, file: "My Sound.mp3", data: mp3.subarray(0, 2000).toString("base64") });
  ok("same name again = new file name, not overwritten", fs.existsSync(path.join(dir, "My-Sound-2.mp3")) && fs.readFileSync(path.join(dir, "My-Sound.mp3")).length === mp3.length);
  ok("not a sound file = refused", /ไม่ใช่ไฟล์เสียง/.test(U.act("sndUp", { id: "u3", i: 0, n: 1, file: "x.mp3", data: Buffer.from("<script>alert(1)</script>").toString("base64") }).error) && !fs.existsSync(path.join(dir, "x.mp3")));
  ok("out of order / too big = refused", /ไม่ครบ/.test(U.act("sndUp", { id: "u4", i: 1, n: 2, file: "a.mp3", data: "AAAA" }).error) && /ใหญ่เกิน|ไม่ครบ|เสียหาย/.test(JSON.stringify([...Array(25)].map((_, i) => U.act("sndUp", { id: "u5", i, n: 25, file: "big.mp3", data: Buffer.alloc(96 * 1024, 1).toString("base64") })).filter(Boolean).pop())));
  ok("ogg and wav by their header", /เพิ่ม/.test(U.act("sndUp", { id: "o", i: 0, n: 1, file: "b.ogg", data: Buffer.concat([Buffer.from("OggS"), Buffer.alloc(20)]).toString("base64") })) && /เพิ่ม/.test(U.act("sndUp", { id: "w", i: 0, n: 1, file: "c.wav", data: Buffer.concat([Buffer.from("RIFF0000WAVE"), Buffer.alloc(20)]).toString("base64") })) && fs.existsSync(path.join(dir, "b.ogg")) && fs.existsSync(path.join(dir, "c.wav")));
  ok("rename any library file (starter too) · empty = back to default", /ตั้งชื่อ/.test(U.act("sndName", { file: "pop.mp3", name: "ป๊อปใหม่" })) && J(U.pages[0].state(U.p).ext).sounds.find((x) => x.file === "pop.mp3").name === "ป๊อปใหม่" && (U.act("sndName", { file: "pop.mp3", name: "" }), !/ป๊อปใหม่/.test(J(U.pages[0].state(U.p).ext).sounds.find((x) => x.file === "pop.mp3").name)) && U.act("sndName", { file: "../x.mp3", name: "a" }).error);
  ok("delete only uploaded files", /ลบได้เฉพาะ/.test(U.act("sndDel", { file: "pop.mp3" }).error) && fs.existsSync(path.join(dir, "pop.mp3")) && /ลบไฟล์/.test(U.act("sndDel", { file: "My-Sound-2.mp3" })) && !fs.existsSync(path.join(dir, "My-Sound-2.mp3")));
  ok("uploaded file plays like any library file", (U.sent.length = 0, U.R("api").playSound(U.p, "My-Sound.mp3")) === true);
  const S3 = boot({ can: () => false });
  ok("no perm: game sound actions refused", ["gsndFind", "gsndHear", "gsndAdd", "gsndDel", "gsndStop", "gsndHide", "slotSet", "bpHide", "sndUp", "sndName", "sndDel"].every((k) => S3.act(k, { ev: "diffindo_cast" }).error));
}

// ---- /fxcheck ----
for (const f of M.handlers.chatCommand) f(M.p, "/fxcheck", "fxcheck");
ok("/fxcheck in plain English", M.chats.length === 6 && M.chats.every((x) => /^[\x20-\x7e]+$/.test(x)) && /converted: OK - 11/.test(M.chats[1]), M.chats);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
