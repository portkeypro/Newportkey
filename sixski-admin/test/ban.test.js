// เทสแบนทุกช่องทาง (v1.9.20): บัญชี + Steam + Epic + เครื่อง (+ IP ถ้าเลือก) · node sixski-admin/test/ban.test.js [ภาพ.png]
const fs = require("fs"), path = require("path"), vm = require("vm"), os = require("os");
const { chromium } = require("playwright");
let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i || ""); } };

function world(root) {
  root = root || fs.mkdtempSync(path.join(os.tmpdir(), "adm-"));
  const resDir = path.join(root, "resources", "sixski-admin"); fs.mkdirSync(resDir, { recursive: true });
  fs.copyFileSync(path.join(__dirname, "..", "package.json"), path.join(resDir, "package.json"));
  fs.mkdirSync(path.join(resDir, "server"), { recursive: true }); fs.copyFileSync(path.join(__dirname, "..", "server", "security.js"), path.join(resDir, "server", "security.js")); fs.copyFileSync(path.join(__dirname, "..", "server", "snapshots.js"), path.join(resDir, "server", "snapshots.js"));
  const errors = [], logs = [], players = [], on = {};
  const ctx = {
    require, console: { log: (m) => logs.push(String(m)), warn() {}, error: (m) => errors.push(String(m)) }, process: { cwd: () => root },
    Events: { on: (n, f) => { (on[n] = on[n] || []).push(f); }, onClient() {} },
    Exports: { get: () => null, register() {} },
    PlayerManager: { getAll: () => players }, setInterval: () => 0, clearInterval() {}, setTimeout: (f) => { try { f(); } catch { /* */ } return 0; }, clearTimeout() {}, JSON, Date, Math,
  };
  vm.createContext(ctx);
  const src = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8");
  vm.runInContext(src + "\n;outranks = () => true; globalThis.__A = ACTIONS; globalThis.__I = INFO_ACTIONS; globalThis.__bans = bans;", ctx, { filename: "main.js" });
  const mk = (id, name, extra = {}) => { const p = { id, nickname: name, accountId: "acc" + id + "0000000000", got: [], kicked: null, emit(e, d) { p.got.push([e, JSON.parse(d)]); }, kick(r) { p.kicked = r; }, ...extra }; players.push(p); return p; };
  const connect = (c) => { let rej = null; const con = { nickname: "x", rejected: null, reject(m) { rej = m; }, ...c }; for (const f of on.playerConnecting || []) f(con); return rej; };
  return { root, A: ctx.__A, I: ctx.__I, bans: ctx.__bans, errors, logs, mk, connect, on };
}
const notes = (p) => p.got.filter((g) => /notify/.test(g[0])).map((g) => g[1].msg).join("|");
const lastData = (p, kind) => p.got.filter((g) => g[0] === "sixski:data" && g[1].kind === kind).map((g) => g[1].data).pop();
const sidOf = (p) => p.got.length; // noop
{
  const w = world();
  const admin = w.mk(1, "Admin");
  const bad = w.mk(2, "Cheater", { steamId: "76561198000000001", epicId: "epicabc123", hardwareId: "HW-1234-5678", ip: "203.0.113.9" });
  w.A.players(admin, {});
  const list = lastData(admin, "players") || [];
  const sid = (list.find((x) => x.nickname === "Cheater" || x.name === "Cheater") || {}).id || 2;
  w.A.ban(admin, { targetId: sid, reason: "เสกของ" });
  const b = w.bans[bad.accountId];
  ok("ban stores steam/epic/hw, not ip by default", b && b.ids.steam === "76561198000000001" && b.ids.epic === "epicabc123" && b.ids.hw === "HW-1234-5678" && !b.ids.ip, JSON.stringify(b));
  ok("kicked with reason", /เสกของ/.test(bad.kicked || ""));
  ok("admin told what was banned", /Steam · Epic · เครื่อง/.test(notes(admin)), notes(admin));
  ok("same account refused", /ถูกแบน/.test(w.connect({ accountId: bad.accountId }) || ""));
  const r1 = w.connect({ accountId: "newacc999999999999", steamId: "76561198000000001", nickname: "Cheater2" });
  ok("new account, same Steam -> refused", /ถูกแบน/.test(r1 || ""));
  ok("new account remembered as alt", (b.alts || []).includes("newacc999999999999"));
  ok("logged what matched", w.logs.some((l) => /refused Cheater2 .*matched by steam/.test(l)), w.logs.join("\n"));
  ok("alt refused even without other ids", /ถูกแบน/.test(w.connect({ accountId: "newacc999999999999" }) || ""));
  ok("new account, same machine -> refused", /ถูกแบน/.test(w.connect({ accountId: "zzz111", hardwareId: "HW-1234-5678" }) || ""));
  ok("same IP only -> allowed (no IP ban)", w.connect({ accountId: "other1", ip: "203.0.113.9" }) === null);
  ok("unrelated player -> allowed", w.connect({ accountId: "good1", steamId: "76561198000000777", hardwareId: "HW-OTHER" }) === null);
  ok("empty / zero ids never match", w.connect({ accountId: "good2", steamId: "0", hardwareId: "", epicId: "  " }) === null);
  w.I.bans[1](admin, {});
  const row = lastData(admin, "bans")[0];
  ok("ban list shows what is banned", JSON.stringify(row.has) === JSON.stringify(["steam", "epic", "hw"]) && row.alts >= 2 && row.tries >= 4, JSON.stringify(row));
  // IP
  const bad2 = w.mk(3, "Griefer", { hardwareId: "HW-9", getIP: () => "198.51.100.4" });
  w.A.ban(admin, { targetId: 3, reason: "x", ip: true });
  ok("ip ban stores ip (getIP)", w.bans[bad2.accountId].ids.ip === "198.51.100.4", JSON.stringify(w.bans[bad2.accountId]));
  ok("ip ban: same IP new account refused", /ถูกแบน/.test(w.connect({ accountId: "q1", ip: "198.51.100.4" }) || ""));
  // แบนเก่า (ไม่มี ids) เก็บค่าเพิ่มตอนพยายามเข้า
  w.bans["oldacc0000000000"] = { name: "Old", reason: "เก่า", by: "A", at: new Date().toISOString() };
  ok("old ban still refused", /ถูกแบน/.test(w.connect({ accountId: "oldacc0000000000", steamId: "76561198000000555", hardwareId: "HW-OLD" }) || ""));
  ok("old ban picks up steam + machine", w.bans.oldacc0000000000.ids.steam === "76561198000000555" && w.bans.oldacc0000000000.ids.hw === "HW-OLD");
  ok("then new account on that machine refused", /ถูกแบน/.test(w.connect({ accountId: "fresh", hardwareId: "HW-OLD" }) || ""));
  // ปลดแบน = ปลดทุกอย่าง
  w.I.unban[1](admin, { acc: bad.accountId });
  ok("unban releases steam, machine and alts", w.connect({ accountId: "newacc999999999999", steamId: "76561198000000001", hardwareId: "HW-1234-5678" }) === null);
  ok("no errors", w.errors.length === 0, w.errors.join(" | "));
  // อยู่หลังรีเซิร์ฟ
  const w2 = world(w.root);
  ok("survives restart", /ถูกแบน/.test(w2.connect({ accountId: "abc", hardwareId: "HW-OLD" }) || ""));
  // แบนตัวเองไม่ได้
  const me2 = w2.mk(5, "Me");
  w2.A.ban(me2, { targetId: 5 });
  ok("cannot ban self", /แบนตัวเองไม่ได้/.test(notes(me2)) || /ไม่พบ/.test(notes(me2)), notes(me2));
}

(async () => {
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; if (d) window.sent.push(d); }; });
  await page.goto("file://" + path.join(__dirname, "..", "ui", "index.html"));
  const fire = (name, d) => page.evaluate(([n, x]) => window.dispatchEvent(new CustomEvent(n, { detail: x })), [name, d]);
  await fire("ui:boot", { pos: null, perms: { ban: true }, me: { name: "A", id: "1" }, state: {}, players: [{ id: 2, nickname: "Cheater", lv: 9 }] });
  await page.evaluate(() => go("bans"));
  await fire("ui:data", { kind: "bans", data: [{ acc: "acc20000000000", name: "Cheater", reason: "เสกของ", by: "Admin", at: new Date().toISOString(), has: ["steam", "epic", "hw"], alts: 2, ipBan: false, tries: 4 }] });
  const t = await page.$eval("#content", (e) => e.textContent);
  ok("ui: ban list shows Steam · Epic · เครื่อง + alts + tries", /แบน: บัญชี · Steam · Epic · เครื่อง/.test(t) && /บัญชีอื่น 2/.test(t) && /พยายามเข้า 4 ครั้ง/.test(t), t);
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  // ช่องแบน IP ในหน้าต่างแบน
  await page.evaluate(() => { const el = document.createElement("button"); el.dataset.pa = "ban"; el.id = "fakeban"; document.body.appendChild(el); });
  const hasFn = await page.evaluate(() => typeof askText === "function");
  ok("ui: askText exists", hasFn);
  await page.evaluate(() => askText("แบนผู้เล่น", "x", "เหตุผลที่แบน", (r) => emit("ban", { targetId: 2, reason: r, ip: !!($("ask-ip") && $("ask-ip").checked) }), { ok: "แบน", danger: true, check: { id: "ask-ip", label: "แบน IP ด้วย" } }));
  ok("ui: ip checkbox shown, off by default", await page.$eval("#ask-ip", (e) => !e.checked));
  await page.fill("#ask-in", "เสกของ"); await page.check("#ask-ip"); await page.click("#sheet-box [data-ok]");
  const s = (await page.evaluate(() => window.sent)).filter((x) => x.action === "ban").pop();
  ok("ui: ban sends ip:true when ticked", s && s.ip === true && s.reason === "เสกของ", JSON.stringify(s));
  const src = fs.readFileSync(path.join(__dirname, "..", "ui", "app.js"), "utf8");
  ok("ui: player ban button uses the ip checkbox", /d\.pa === "ban"\) return askText\([^\n]*check: \{ id: "ask-ip"/.test(src));
  ok("ui: no page errors", errs.length === 0, errs.join(" | "));
  await b.close();
  console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
