// เทส v2.25.0 เป้สะพายหลัง (เซิร์ฟ + เครื่องผู้เล่น) · เดินถือของ · แสงโคมไฟ: node Portkey_Bag/test/v2250.test.js
const vm = require("vm"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info === undefined ? "" : JSON.stringify(info)); } };
const { boot, add, near } = require("./pack-world.js");
{ // ---- สะพาย: วัดทิศจากกระดูกที่หันเพี้ยน แล้วเป้ต้องอยู่หลังคนพอดี ----
  const S = boot(); S.give({ travel_pack: 1 });
  ok("item made once with its picture", S.R("catalog.travel_pack").maxStack === 1 && fs.existsSync(path.join(ROOT, "ui", S.R("catalog.travel_pack.image"))));
  ok("menu says wear", S.cmds().filter((x) => !x.includes("เปิดกระเป๋า"))[0] === "สะพาย", S.cmds());
  S.use("travel_pack", "x:pack:wear"); S.run();
  const o = S.item(), w = o && S.pose(o), d = w && add(w.at, S.bonePos.Spine2.map((v) => -v)), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  ok("worn as a coloured world object, helpers cleaned up", o && S.world.size === 2 && Object.values(o.params).join().includes("T_Backpack_D") && !S.busy(), [S.world.size, S.errs]);
  ok("sits 11 cm behind the back, centred, straps level with the neck", d && Math.abs(dot(d, S.fwd) + 11) < 0.3 && Math.abs(dot(d, S.right)) < 0.3 && Math.abs(d[2] + 20.2 * 0.85 - 27) < 0.3, d);
  ok("upright, outer side faces away from the body", w && near(w.m[2], [0, 0, 1], 0.01) && near(w.m[1], S.fwd.map((v) => -v), 0.01) && near(w.m[0], S.right, 0.01), w);
  ok("menu now says take off · item kept", S.cmds().filter((x) => !x.includes("เปิดกระเป๋า"))[0] === "ถอดเป้" && S.acct().items.travel_pack === 1);
  ok("/packcheck: all good", S.say("packcheck").includes("คนอื่นเห็นสี") && S.says.every((x) => x[1]), S.says);
  S.say("pack", "up", "3"); S.say("pack", "in", "2"); S.say("pack", "turn", "90"); S.say("pack", "size", "100");
  const a = S.pose(S.item()), e = add(a.at, S.bonePos.Spine2.map((v) => -v));
  ok("/pack moves it at once and saves", Math.abs(dot(e, S.fwd) + 9) < 0.3 && Math.abs(e[2] - (27 - 20.2 + 3)) < 0.3 && near(a.m[2], [0, 0, 1], 0.01) && Math.abs(dot(a.m[1], S.fwd)) < 0.01 && S.item().o.scale === 1 && S.world.size === 2, e);
  ok("/pack rejects nonsense", /ปรับเป้/.test(S.say("pack", "constructor", "5")) && /ปรับเป้/.test(S.say("pack", "up", "x")) && /ปรับเป้/.test(S.say("pack", "size", "9999")) && S.R("settings.packAdjust.female.size") === 100);
  ok("male keeps its own values", !S.R("settings.packAdjust.male"));
  S.p.area = "Hogwarts"; S.R("pack.follow()"); ok("follows to another area", S.item().vw === "Hogwarts" && S.world.size === 2);
  // ถือของพร้อมกัน + โคมไฟ
  S.give({ travel_pack: 1, moon_lantern: 1 }); S.use("moon_lantern", "i:hold");
  const l = [...S.lights.values()][0], lan = [...S.world.values()].find((x) => x.mesh.includes("MoonLantern"));
  ok("lantern and pack together", S.world.size === 4 && !!S.item());
  ok("lantern shines: warm, 5 m, no shadow, floats in front of the holder in the same area", l && l.kind === "point" && l.o.temperature === 2000 && l.o.radius === 500 && l.o.shadows === false && l.to[0] === S.p && l.to[1].x > 40 && l.o.intensity === 1 && l.o.specular === 0 && !!lan && l.vw === "Hogwarts", l && l.o);
  S.p.area = "Overland"; S.R("rideFollow()"); ok("area change: still one light", S.lights.size === 1);
  S.handlers["pkbag:holdStop"](S.p, {}); ok("X: light off, pack stays", S.lights.size === 0 && S.world.size === 2 && !!S.item());
  // เข้าใหม่
  S.flush(); const B = boot({ dir: S.tmp }); B.fire("loadingFinished", B.p); B.run();
  ok("rejoin: pack is back by itself, one of it", B.world.size === 2 && !!B.item() && B.R("catalog.travel_pack").label === "เป้นักเดินทาง", B.errs);
  B.fire("loadingFinished", B.p); ok("loading twice does not double it", B.world.size === 2);
  B.fire("playerDisconnect", B.p); ok("leaving cleans the world, still remembered", B.world.size === 0 && B.acct().pack === "travel_pack");
  B.fire("loadingFinished", B.p); B.run(); B.use("travel_pack", "x:pack:wear"); ok("take off", B.world.size === 0 && !B.acct().pack && B.sent.pop() && B.cmds().filter((x) => !x.includes("เปิดกระเป๋า"))[0] === "สะพาย");
  B.use("travel_pack", ""); B.run(); B.handlers["pkbag:drop"](B.p, { itemId: "travel_pack", qty: 1 }); ok("throwing it away takes it off", B.world.size === 0 && !B.acct().pack);
  B.R("delete catalog.travel_pack; save('items')"); B.flush(); const D = boot({ dir: S.tmp }); ok("deleted by admin stays deleted", !D.R("catalog.travel_pack") && /ถูกลบ/.test(D.say("packcheck")));
}
{ // ---- เดินไม่หยุด / วัดไม่ได้ ----
  const S = boot(); S.give({ travel_pack: 1 }); S.moving(true); S.use("travel_pack", ""); S.run(100); ok("walking: waits for the player to stand", !S.item()); S.moving(false); S.run(10); ok("stands still: worn", !!S.item() && S.world.size === 2);
  const M = boot(); M.give({ travel_pack: 1 }); M.moving(true); M.use("travel_pack", ""); M.run(300); ok("never stops: worn anyway after a while", !!M.item() && !M.busy());
  for (const [stuck, txt] of [["origin", "เกาะหลังไม่ได้"], ["still", "ไม่หมุนตามตัว"], ["missing", "ไม่มาถึง"]]) {
    const F = boot({ stuck }); F.give({ travel_pack: 1 }); F.use("travel_pack", ""); F.run(80); const q = F.p.props.pkbag_pack;
    ok(`${stuck}: falls back to a prop on the bone and says why`, q && q[0] === F.SK && q[1].socket === "Spine2" && q[1].materials[0].includes("MI_Backpack") && F.world.size === 0 && F.say("packcheck").includes(txt) && !F.busy(), F.says);
    F.use("travel_pack", ""); ok(`${stuck}: prop comes off`, !F.p.props.pkbag_pack);
  }
  const N = boot({ bones: false }); N.give({ travel_pack: 1 }); N.use("travel_pack", ""); N.run(400); ok("no back bone: nothing hangs, /packcheck says so", N.world.size === 0 && /ไม่พบกระดูก/.test(N.say("packcheck")) && !N.busy(), N.says);
  const X = boot({ refuse: "attach" }); X.give({ travel_pack: 1 }); X.use("travel_pack", ""); X.run(); ok("server refuses attach: prop instead", !!X.p.props.pkbag_pack && X.world.size === 0);
}
{ // ---- ค่าปลอมจากเครื่องผู้เล่น ----
  const S = boot(); S.give({ travel_pack: 1 }); S.handlers["pkbag:packFrame"](S.p, { k: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] }); S.handlers["pkbag:packBone"](S.p, { bone: "Spine2" }); ok("not wearing: ignored", S.world.size === 0);
  S.R("pack.sync")(S.p); S.acct().pack = "travel_pack"; S.R("packSync")(S.p); S.run(1); S.handlers["pkbag:packFrame"](S.p, { k: [[9, 0, 0], [0, 1, 0], [0, 0, 1]] }); ok("bad frame: never used, falls back", !S.item() && !!S.p.props.pkbag_pack);
  ok("wearing needs the item", (() => { const Q = boot(); Q.use("travel_pack", "x:pack:wear"); Q.R("pack.menu.run")(Q.p, "travel_pack"); return !Q.acct().pack; })());
  const V = boot({ perms: false }); ok("no permission: commands stay silent", V.say("packcheck") === "" && V.say("pack", "up", "5") === "" && !V.R("settings.packAdjust"));
  const O = boot({ models: "1.0.10" }); ok("/packcheck: old models named", /ต้องเป็น 1.0.11/.test(O.say("packcheck")) && !O.says[0][1]);
  const L = boot({ refuse: "light" }); L.give({ moon_lantern: 1 }); L.use("moon_lantern", "i:hold"); ok("no light: lantern is still held", L.world.size === 2 && L.lights.size === 0);
}
{ // ---- เครื่องผู้เล่น: แขนค้างตอนเดิน ----
  const h = {}, calls = [], down = new Set(), timers = []; let tick = null, posing = null, upper = false;
  const ctx = { console: { log() {}, warn() {}, error() {} }, setTimeout: (f, ms) => { timers.push([f, ms]); return timers.length; }, clearTimeout: (i) => { if (timers[i - 1]) timers[i - 1][0] = () => {}; }, setInterval: (f) => { tick = f; return 7; }, clearInterval: (i) => { if (i === 7) tick = null; }, JSON, Math, Number, Date, Object, String, Array,
    Events: { on: (e, f) => { h[e] = f; }, emit() {}, emitServer() {} }, Key: { bind() {}, unbind() {}, isDown: (k) => down.has(k) }, Game: { notify() {} }, Web: { createView: () => 1, destroyView() {}, emit() {}, on() {} },
    LocalPlayer: { stopPlayerInput: () => calls.push("lock"), restorePlayerInput() {}, playClip: (c, o) => { posing = c; upper = !!o.upperBody; calls.push(["clip", o]); return true; }, stopEmote: () => { posing = null; } } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "client", "main.js"), "utf8"), ctx);
  const flush = () => { for (const t of timers.splice(0)) t[0](); }, run = (n) => { for (let i = 0; i < n; i++) tick && tick(); }, CLIP = "/Game/Animation/Human/A.A";
  h["pkbag:hold"](JSON.stringify({ on: true, label: "ร่ม", clips: [CLIP], still: true })); flush();
  ok("hold: arm pose only, held still", posing === CLIP && upper && calls.at(-1)[1].hold === true && calls.at(-1)[1].loop === false && !calls.includes("lock"));
  down.add("w"); run(30); ok("walking and running: arm stays up, not restarted", posing === CLIP && calls.length === 1); 
  posing = null; h.localSpellCast("x"); h.localSpellCast("x"); ok("casting: arm is free at first", posing === null); flush(); ok("after the cast: arm comes back while walking", posing === CLIP && upper && calls.length === 2, calls);
  h["pkbag:used"](JSON.stringify({ label: "น้ำ", clips: ["/Game/B.B"], seconds: 3 })); posing = null; h.localSpellCast("x"); h["pkbag:hold"](JSON.stringify({ on: false })); flush(); ok("X: no pose returns", posing !== CLIP && tick === null);
}
console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
