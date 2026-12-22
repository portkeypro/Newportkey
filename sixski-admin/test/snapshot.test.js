// เทส 💾 บันทึก / ↩ คืนค่า (sixski-admin v1.11.0) · node sixski-admin/test/snapshot.test.js
const fs = require("fs"), path = require("path"), os = require("os");
const { createSnapshots, FILES } = require("../server/snapshots.js");
let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i || ""); } };
const root = fs.mkdtempSync(path.join(os.tmpdir(), "snap-"));
const put = (rel, v) => { const p = path.join(root, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(v)); };
const get = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
put("sixski-hud/config.json", { a: 1 });
put("Portkey_Fishing/config.json", { price: 10 });
put("Portkey_Fishing/players.json", { bob: 5 });
put("Portkey_Bag/players.json", { bob: ["wand"] });
put("sixski-admin/security.json", { webhook: "secret" });
let t = Date.UTC(2026, 11, 20, 10, 0, 0);
const S = createSnapshots({ dataRoot: root, keep: 3, now: () => new Date(t), err: () => {} });
const s1 = S.save("Head", "ก่อนเบต้า<b>");
ok("save counts only settings files", s1.count === 2, JSON.stringify(s1));
ok("label cleaned", s1.label === "ก่อนเบต้าb");
const files = fs.readdirSync(path.join(S.dir, s1.id), { recursive: true }).map(String);
ok("player data not saved", !files.some((f) => f.includes("players.json")));
ok("webhook file not saved", !files.some((f) => f.includes("security.json")));
ok("FILES never lists player files", !Object.values(FILES).flat().some((f) => /players|characters|plants|cards|bans|security/.test(f)));
put("sixski-hud/config.json", { a: 2 });
put("Portkey_Fishing/config.json", { price: 99 });
put("Portkey_Fishing/players.json", { bob: 7 });
t += 1000;
const r = S.restore(s1.id, "Head");
ok("restore writes old settings", get("sixski-hud/config.json").a === 1 && get("Portkey_Fishing/config.json").price === 10);
ok("restore leaves player data", get("Portkey_Fishing/players.json").bob === 7);
ok("restore lists resources to restart", r.res.includes("sixski-hud") && r.res.includes("Portkey_Fishing") && r.res.length === 2, JSON.stringify(r.res));
ok("backup of current values made", !!r.backup && S.list().some((x) => x.id === r.backup && /ก่อนคืนค่า/.test(x.label)));
const bk = path.join(S.dir, r.backup, "sixski-hud", "config.json");
ok("backup holds pre-restore value", JSON.parse(fs.readFileSync(bk, "utf8")).a === 2);
for (let i = 0; i < 4; i++) { t += 1000; S.save("Head", "n" + i); }
ok("keeps newest 3", S.list().length === 3 && S.list()[0].label === "n3", JSON.stringify(S.list().map((x) => x.label)));
let threw = false; try { S.restore("../../etc", "x"); } catch { threw = true; }
ok("bad id refused", threw);
threw = false; try { S.restore("20990101-000000-000", "x"); } catch { threw = true; }
ok("missing id refused", threw);
// restore target that is the oldest must still work when the backup prunes it
const oldest = S.list()[2];
put("sixski-hud/config.json", { a: 50 });
t += 1000; const r2 = S.restore(oldest.id, "Head");
ok("restore of oldest survives prune", r2.count >= 1 && get("sixski-hud/config.json").a !== 50);
// server wiring
const src = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8");
ok("snap actions are in RANK_ACTIONS (Head only)", /snapSave\(player, d\)/.test(src) && src.indexOf("snapSave(player") > src.indexOf("const RANK_ACTIONS"));
ok("non-head snap call reported", /type\.startsWith\("snap"\)\) sec\.report/.test(src));
ok("snap logged to discord", /log\("snapSave"/.test(src) && /log\("snapRestore"/.test(src));
// v1.11.9 รอคืนค่า: ระบบที่เปิดอยู่เขียนค่าเก่าทับตอนปิด -> เขียนชุดที่คืนซ้ำหลังมันปิด
{
  const root2 = fs.mkdtempSync(path.join(os.tmpdir(), "snap2-"));
  const p2 = (rel, v) => { const p = path.join(root2, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(v)); };
  const g2 = (rel) => JSON.parse(fs.readFileSync(path.join(root2, rel), "utf8"));
  let t2 = Date.UTC(2026, 11, 22, 1, 0, 0);
  const mk = () => createSnapshots({ dataRoot: root2, keep: 5, now: () => new Date(t2), err: () => {} });
  const A = mk();
  p2("Portkey_Farm/points.json", { list: [1, 2] }); p2("Portkey_Farm/templates.json", { list: ["a"] });
  const good = A.save("Head", "ดี"); t2 += 1000;
  p2("Portkey_Farm/points.json", { list: [] }); p2("Portkey_Farm/templates.json", { list: [] });
  A.restore(good.id, "Head"); t2 += 1000;
  ok("restore marks pending", A.isPending("Portkey_Farm") && A.pendingList()[0].written === false);
  // Farm flushes its old memory on stop
  p2("Portkey_Farm/points.json", { list: [] });
  const r = A.afterStop("Portkey_Farm");
  ok("after stop the restored files are written again", r.count === 2 && g2("Portkey_Farm/points.json").list.length === 2);
  const B = mk();   // sixski-admin restarted meanwhile: pending kept on disk
  ok("pending survives restart", B.isPending("Portkey_Farm") && B.pendingList()[0].written === true);
  ok("start after write = done", B.onStart("Portkey_Farm").done === true && !B.isPending("Portkey_Farm"));
  // restart too fast: start before afterStop
  A.restore(good.id, "Head");
  const C = mk();
  p2("Portkey_Farm/points.json", { list: [] });
  const s2 = C.onStart("Portkey_Farm");
  ok("start before write = not done, stays pending, file rewritten", s2.done === false && C.isPending("Portkey_Farm") && g2("Portkey_Farm/points.json").list.length === 2);
  C.cancelPending();
  ok("cancel clears pending", !C.pendingList().length && !mk().pendingList().length);
  ok("unknown resource ignored", C.afterStop("nope") === null && C.onStart("nope") === null);
  fs.rmSync(root2, { recursive: true, force: true });
}
const msrc = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8");
ok("main rewrites after other resources stop (next tick)", /Events\.on\("resourceStop", \(name\) => \{\s*if \(!snaps\.isPending\(name\)\) return;/.test(msrc) && /setTimeout\(done, 0\)/.test(msrc));
ok("main checks on start", /snaps\.onStart\(name\)/.test(msrc));
fs.rmSync(root, { recursive: true, force: true });
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
