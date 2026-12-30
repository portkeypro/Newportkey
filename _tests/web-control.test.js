// เทสเว็บควบคุมเซิร์ฟ: รัน PkWeb.cs จริงใน PowerShell แล้วยิง HTTP · node _tests/web-control.test.js [โฟลเดอร์รูป]
// มี playwright = เทสหน้าเว็บด้วย · Windows ใช้ PowerShell 5.1 ตัวเดียวกับเครื่องเซิร์ฟ
"use strict";
const assert = require("node:assert"), fs = require("node:fs"), os = require("node:os"), path = require("node:path"), http = require("node:http"), net = require("node:net");
const { spawn } = require("node:child_process");
const REPO = path.join(__dirname, ".."), PORT = 18377, dir = fs.mkdtempSync(path.join(os.tmpdir(), "pkweb-"));
const f = (n) => path.join(dir, /^web-/.test(n) && !n.endsWith("png") ? `data/x/${n}` : n), write = (n, t) => fs.writeFileSync(f(n), t), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// repo จำลอง: หน้าเว็บจริง + update-all ปลอมที่เขียนผลตามไฟล์ update.txt
const FAKE = f("repo"); fs.mkdirSync(FAKE); fs.mkdirSync(f("data/x"), { recursive: true });
for (const p of ["web-control", "docs/join", "sixski-admin/ui/pridi.css", "sixski-admin/ui/announce.js", "sixski-admin/ui/announce.css", "sixski-hud/ui/note", "start-server.ps1", "base-update.ps1", "Portkey_Emote/gamedata", "Portkey_Emote/defaults", "Portkey_Bag/gamedata", "Portkey_Bag/defaults"]) fs.cpSync(path.join(REPO, p), path.join(FAKE, p), { recursive: true });
fs.writeFileSync(path.join(FAKE, "update-all.ps1"), `param($ResourcesDir,$ResultFile,[switch]$NoPull,[switch]$List,$Only)
[IO.File]::WriteAllText("$PSScriptRoot/args.txt", "$ResourcesDir"); [IO.File]::AppendAllText("$PSScriptRoot/calls.txt", "list=$List nopull=$NoPull only=$Only\`n"); Start-Sleep -Milliseconds 500
if (Test-Path "$PSScriptRoot/update.txt") { $t = [IO.File]::ReadAllText("$PSScriptRoot/update.txt"); if ($List) { $t = $t -replace '(?m)^changed', 'found' } else { $n = $Only -split ','; $t = (@($t -split "\`n" | Where-Object { $n -contains ($_ -split "\`t")[1] }) -join "\`n") + "\`n" }; [IO.File]::WriteAllText($ResultFile, $t) }
exit 7
`);
const LOG = f("server.log"), OUT = f("out.txt");
write("host.ps1", `param($Repo,$Dir)
$ErrorActionPreference='Stop'
$quiet = @{}; if ($PSVersionTable.PSVersion.Major -gt 5) { $quiet.IgnoreWarnings = $true; $quiet.WarningAction = 'SilentlyContinue' }
Add-Type @quiet -TypeDefinition ([IO.File]::ReadAllText("$Repo/web-control/PkWeb.cs"))
[PkWeb]::Shell=(Get-Process -Id $PID).Path; [PkWeb]::TagHost='http://127.0.0.1:1'; [PkWeb]::SteamHost='http://127.0.0.1:18378'; [PkWeb]::SampleMs=300; [PkWeb]::Start("$Dir/data/x", "$Dir/server.log", $Repo, ${PORT}); [PkWeb]::MarkStarted(65); [PkWeb]::LoadWaitSec=3; [PkWeb]::GamePid=$PID
# พิมพ์ log แบบเซิร์ฟจริง (รูปแบบจาก hogwarts-mp.log)
function Has($file, $name) { (Test-Path "$Dir/$file") -and ("$(Get-Content -Raw "$Dir/$file")" -split '\\s+') -contains $name }
function Log($s) { $m = ''; foreach ($l in @($s)) { $m += "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss.fff')] $l\`n" }; [IO.File]::AppendAllText("$Dir/server.log", $m) }
function Fake-Server($c) {
  if ($c -notmatch '^(ensure|start) (.+)$') { return }
  $k = $Matches[1]; $n = $Matches[2]; if (Has 'silent' $n) { return }
  Log "[Scripting] [info] Stopped JS resource: $n"; if (Has 'drags' $n) { Log '[Scripting] [info] Stopped JS resource: Portkey_Left' }
  Start-Sleep -Milliseconds 100
  if (Has 'broken' $n) { Log @('[Scripting] [error] [sixski-admin] WATCH somebody', '[Server] [error] Failed to ping masterlist server: x'); if ($k -eq 'start') { Log "[Scripting] [error] [$n] SyntaxError: Unexpected token\`n    at main.js:3" } }
  else { Log "[Scripting] [info] Started JS resource: $n" }
  Log "[Server] [info] \${k}: '$n'"
}
$last=''
while (-not (Test-Path "$Dir/quit")) {
  try { $s=[IO.File]::ReadAllText("$Dir/set-state"); if ($s -and $s -ne $last) { $last=$s; [PkWeb]::State=$s } } catch {}
  if (Test-Path "$Dir/down") { $k = [IO.File]::ReadAllText("$Dir/down"); Remove-Item "$Dir/down"; [PkWeb]::Closed($k); [PkWeb]::MarkStarted(0); [PkWeb]::GamePid=$PID }
  if (Test-Path "$Dir/fresh") { Remove-Item "$Dir/fresh"; [PkWeb]::MarkStarted(0) }
  while ($c=[PkWeb]::NextCommand()) { [IO.File]::AppendAllText("$Dir/out.txt", "cmd $c\`n"); Fake-Server $c }
  $p=[PkWeb]::NextPower(); if ($p) { [IO.File]::AppendAllText("$Dir/out.txt", "power $($p[0]) by $($p[1]) mins $($p[2]) why $($p[3])\`n") }
  Start-Sleep -Milliseconds 50
}
[PkWeb]::Stop()
`);
let host;
async function up() {
  fs.rmSync(f("quit"), { force: true });
  host = spawn(process.env.PWSH || (process.platform === "win32" ? "powershell" : "pwsh"), ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", f("host.ps1"), FAKE, dir], { stdio: "inherit" });
  for (let i = 0; i < 150; i++) { try { await req("GET", "/"); return; } catch { await sleep(200); } }
  throw new Error("host did not start");
}
const down = () => new Promise((r) => { host.on("exit", r); write("quit", ""); });
function req(method, url, { body, cookie, ip, pk = true, headers = {} } = {}) {
  return new Promise((ok, no) => {
    const h = { ...headers }; if (pk) h["X-Pk"] = "1"; if (cookie) h.Cookie = `a=1; pk=${cookie}`; if (ip) h["X-Forwarded-For"] = ip; if (body !== undefined) h["Content-Length"] = Buffer.byteLength(body);
    const q = http.request({ host: "127.0.0.1", port: PORT, method, path: url, headers: h, agent: false }, (r) => { const c = []; r.on("data", (d) => c.push(d)); r.on("end", () => { const t = Buffer.concat(c).toString(); let j = null; try { j = JSON.parse(t); } catch { /* ไม่ใช่ json */ } ok({ code: r.statusCode, t, j, set: String(r.headers["set-cookie"] || ""), h: r.headers }); }); });
    q.on("error", no); q.end(body);
  });
}
const code = (c, acc, ms = 300000) => fs.appendFileSync(f("web-codes.txt"), `${c}\t${acc}\t${Date.now() + ms}\n`);
const access = (o) => write("web-access.txt", Object.entries(o).map(([a, r]) => `${a}\t${a.toUpperCase()}\t${r}\n`).join(""));
async function login(c, ip) { const r = await req("POST", "/api/login", { body: c, ip }); return { ...r, token: (/pk=([0-9a-f]{64});/.exec(r.set) || [])[1] }; }
const out = async (re) => { for (let i = 0; i < 40; i++) { try { if (re.test(fs.readFileSync(OUT, "utf8"))) return true; } catch { /* ยังไม่มี */ } await sleep(50); } return false; };
const live = (plan) => write("web-live.json", JSON.stringify({ plan, max: 32, next: "18:00", players: [{ n: "Aurora", h: "Gryffindor" }, { n: "<b>Tom</b>", h: "Slytherin" }, { n: "Mia", h: "" }] }));
let nextCode = 100000;
const state = async (t, q = "") => (await req("GET", `/api/state${q}`, { cookie: t })).j;
const enter = async (acc) => { const c = String(++nextCode); code(c, acc); return (await login(c, `ok-${c}`)).token; };

const tests = [];
const test = (n, fn) => tests.push([n, fn]);
test("หน้าเว็บ ฟอนต์ ไอคอน เปิดได้ · ไฟล์อื่นเปิดไม่ได้ · มีหัวความปลอดภัย", async () => {
  const r = await req("GET", "/", { pk: false }); assert.strictEqual(r.code, 200); assert.match(r.t, /ควบคุมเซิร์ฟ/); assert.match(r.h["content-security-policy"], /frame-ancestors 'none'/);
  for (const u of ["/finder.html", "/finder.js", "/app.js", "/plex.css", ...["castle", "Gryffindor", "Slytherin", "Ravenclaw", "Hufflepuff"].map((x) => `/img/${x}.webp`), "/pridi.css", "/icon.png", "/announce.js", "/announce.css", ...["core.js", "ribbon.js", "pridi-x.css", "band.png", "left.png", "right.png"].map((x) => `/sixski-hud/ui/note/${x}`)]) assert.strictEqual((await req("GET", u)).code, 200, u);
  for (const u of ["/PkWeb.cs", "/../start-server.ps1", "/web-codes.txt", "/%2e%2e/x", "/sixski-hud/ui/note/notes.js", "/base-update.ps1"]) assert.strictEqual((await req("GET", u)).code, 404, u);
});
test("ยังไม่เข้า = ทำอะไรไม่ได้ · เว็บอื่นสั่งแทนไม่ได้", async () => {
  for (const [m, u] of [["GET", "/api/state"], ["POST", "/api/cmd"], ["POST", "/api/power"]]) assert.strictEqual((await req(m, u, { body: "stop" })).code, 401);
  assert.strictEqual((await req("GET", "/api/state", { cookie: "a".repeat(64) })).code, 401);
  const t = await enter("full"); assert.strictEqual((await req("POST", "/api/cmd", { cookie: t, body: "x", pk: false })).code, 400);
});
const RD1 = "AD_STN_STND_Reading_Loop_ANM", RDP = `/Game/Animation/Human/Stations/Standing/${RD1}.${RD1}`;
test("ค้นหาท่าและของ: รายชื่อต้องเข้าเว็บก่อน · ชื่ออื่นเปิดไม่ได้ · เลขบัญชีไม่หลุด · กฎเดาตรงกับในเกม", async () => {
  const get = (k, o) => req("GET", `/api/finder?${k}`, o), all = ["anims", "props", "library", "emotes", "posebook", "posenotes", "propnotes"];
  for (const k of all) { assert.strictEqual((await get(k)).code, 401, k); assert.strictEqual((await get(k, { cookie: "a".repeat(64) })).code, 401, k); }
  assert.ok(!(await req("GET", "/finder.html", { pk: false })).t.includes("/Game/Animation"));
  code("555501", "none"); assert.strictEqual((await login("555501", "fn")).j.error, "rights");
  const t = await enter("view"); assert.strictEqual((await get("anims", { cookie: t, pk: false })).code, 400);
  assert.ok((await get("anims", { cookie: t })).t.includes(RDP)); assert.ok((await get("library", { cookie: t })).j.anims.length); assert.strictEqual((await get("posenotes", { cookie: t })).t, "{}");
  for (const k of ["", "x", "../Portkey_Status/web-logins", "anims/../x", "ANIMS"]) assert.strictEqual((await get(k, { cookie: t })).code, 404, k);
  const z = await get("props", { cookie: t, headers: { "Accept-Encoding": "gzip, br" } }); assert.strictEqual(z.h["content-encoding"], "gzip"); assert.ok(Number(z.h["content-length"]) < 900000, z.h["content-length"]);
  fs.mkdirSync(f("data/Portkey_Emote"), { recursive: true }); fs.writeFileSync(f("data/Portkey_Emote/posenotes.json"), JSON.stringify({ [RDP]: { own: true, name: "อ่านเล่มโปรด", by: "ก", byId: "SECRETACC", at: "x" }, b: { v: "ok", byId: "SECRETACC" } }, null, 2));
  const n = await get("posenotes", { cookie: t }); assert.strictEqual(n.j[RDP].name, "อ่านเล่มโปรด", n.t); assert.strictEqual(n.j.b.v, "ok"); assert.ok(!n.t.includes("SECRETACC"));
  const E = fs.readFileSync(path.join(REPO, "Portkey_Emote/server/main.js"), "utf8"), F = fs.readFileSync(path.join(REPO, "web-control/finder.js"), "utf8");
  for (const k of ["POSE_LAYER", "POSE_LATER", "GUESS_B", "GUESS_OWN"]) { const x = (s) => new RegExp(`^const ${k}\\s*=\\s*(.*?);\\s*(//.*)?$`, "m").exec(s)[1]; assert.strictEqual(x(F), x(E), k); }
});
test("เลขเข้าเว็บ: ใช้ได้ครั้งเดียว หมดอายุ ไม่มีสิทธิ์ · คุกกี้ปลอดภัย", async () => {
  code("111111", "full"); const r = await login("111111", "a"); assert.strictEqual(r.code, 200); assert.match(r.set, /HttpOnly; Secure; SameSite=Strict/);
  assert.strictEqual((await login("111111", "a")).code, 403); code("222222", "full", -1000); assert.strictEqual((await login("222222", "a")).j.error, "code");
  code("333333", "none"); assert.strictEqual((await login("333333", "a")).j.error, "rights");
  assert.ok(!fs.readFileSync(f("web-sessions.txt"), "utf8").includes(r.token), "ต้องไม่เก็บ token ตรงๆ");
});
test("เดาเลข: ผิด 5 ครั้งล็อกที่อยู่นั้น คนอื่นยังเข้าได้", async () => {
  for (let i = 0; i < 5; i++) assert.strictEqual((await login("000000", "bad")).code, 403);
  code("444444", "full"); assert.strictEqual((await login("444444", "bad")).code, 429); assert.strictEqual((await login("444444", "good")).code, 200);
});
test("สิทธิ์ตามยศ: ดูอย่างเดียว / กดปุ่ม / พิมพ์คำสั่ง · ถอดสิทธิ์มีผลทันที", async () => {
  const v = await enter("view"), p = await enter("pow"), c = await enter("cmd");
  assert.strictEqual((await req("GET", "/api/state", { cookie: v })).j.name, "VIEW");
  for (const [t, w, n] of [[v, 403, 403], [p, 403, 200], [c, 200, 403]]) {
    assert.strictEqual((await req("POST", "/api/cmd", { cookie: t, body: "status" })).code, w);
    assert.strictEqual((await req("POST", "/api/power", { cookie: t, body: "restart\n0\nx" })).code, n);
  }
  assert.ok(await out(/power restart by POW/)); assert.ok(await out(/cmd status/));
  access({ view: "v", cmd: "v", full: "vpc" }); assert.strictEqual((await req("POST", "/api/cmd", { cookie: c, body: "status" })).code, 403);
  assert.strictEqual((await req("GET", "/api/state", { cookie: p })).j.error, "rights"); access({ view: "v", pow: "vp", cmd: "vc", full: "vpc" });
});
test("คำสั่ง: ภาษาไทยได้ · ขึ้นบรรทัดใหม่แอบสั่งซ้อนไม่ได้ · ยาวเกินไม่รับ · มีประวัติ", async () => {
  const t = await enter("full"); assert.strictEqual((await req("POST", "/api/cmd", { cookie: t, body: "say สวัสดี\r\nstop\u2028x" })).code, 200);
  assert.ok(await out(/cmd say สวัสดี stop x\n/)); assert.strictEqual((await req("POST", "/api/cmd", { cookie: t, body: " \n" })).code, 400);
  await assert.rejects(req("POST", "/api/cmd", { cookie: t, body: "x".repeat(5000) }));
  const a = (await req("GET", "/api/state", { cookie: t })).j.audit[0]; assert.deepStrictEqual(a.slice(1), ["FULL", "> say สวัสดี stop x"]);
});
test("ปุ่มตามสถานะ: เปิดได้เฉพาะตอนปิด · ตอนปิดพิมพ์คำสั่งไม่ได้", async () => {
  const t = await enter("full"), go = async (b) => (await req("POST", "/api/power", { cookie: t, body: b })).code;
  assert.strictEqual(await go("start"), 409); assert.strictEqual(await go("rm"), 400);
  write("set-state", "off"); await sleep(300); assert.strictEqual(await go("stop\n0\nx"), 409); assert.strictEqual((await req("POST", "/api/cmd", { cookie: t, body: "x" })).code, 409);
  assert.strictEqual(await go("start"), 200); assert.ok(await out(/power start by FULL/)); write("set-state", "on"); await sleep(300);
});
test("รี / ปิดเซิร์ฟ: เลือกนาทีกับเหตุผล · มีแผนอยู่แล้วสั่งซ้อนไม่ได้ · ยกเลิกได้ · ประวัติเก็บเหตุผล", async () => {
  const t = await enter("full"), go = async (b) => { const r = await req("POST", "/api/power", { cookie: t, body: b }); await sleep(120); return r.j.error || r.code; }; live();
  for (const b of ["restart\n2", "restart\n16\nx", "stop\n-1", "restart\nabc", "cancel\n99"]) assert.strictEqual(await go(b), "what", b);
  for (const b of ["restart", "stop", "restart\n5", "stop\n0\n", "restart\n1\n \t\u200b "]) assert.strictEqual(await go(b), "why", b);
  assert.strictEqual(await go("restart\n15\nแก้\tบัค\nstop\u2028" + "ก".repeat(300)), 200); assert.ok(await out(/power restart by FULL mins 15 why แก้ บัค stop ก+\n/)); const a = (await state(t)).audit[0]; assert.match(a[2], /^restart 15: แก้ บัค stop ก+$/); assert.ok(a[2].length < 140);
  assert.strictEqual(await go("stop\n\nซ่อม"), 200); assert.ok(await out(/power stop by FULL mins 0 why ซ่อม\n/)); assert.strictEqual((await state(t)).audit[0][2], "stop: ซ่อม");
  live({ kind: "stop", left: 60, mins: 1 }); assert.strictEqual(await go("restart\n1\nx"), "plan"); assert.strictEqual(await go("stop\n0\nx"), "plan"); assert.strictEqual(await go("cancel"), 200); assert.ok(await out(/power cancel by FULL mins 0/)); live(); assert.strictEqual(await go("restart\n1\nx"), 200);
  const v = await enter("view"); assert.strictEqual((await req("POST", "/api/power", { cookie: v, body: "cancel" })).code, 403);
  write("set-state", "pending"); await sleep(250); assert.strictEqual(await go("cancel"), 200); assert.strictEqual(await go("restart\n1\nx"), "state"); write("set-state", "off"); await sleep(250); assert.strictEqual(await go("cancel"), "state"); write("set-state", "on"); await sleep(250);
});
test("หน้าจอเซิร์ฟ: ต่อบรรทัดใหม่ ไม่ตัดกลางบรรทัด · ไฟล์หมุนเริ่มใหม่ · ไฟล์ใหญ่เอาแค่ท้าย", async () => {
  const t = await enter("full"), get = async (p) => (await req("GET", `/api/state${p === undefined ? "" : `?pos=${p}`}`, { cookie: t })).j.log;
  fs.rmSync(LOG, { force: true }); assert.strictEqual(await get(), null);
  fs.writeFileSync(LOG, "\u001b[32mหนึ่ง\u001b[0m \"q\" \\\r\nครึ่ง"); let l = await get(); assert.strictEqual(l.text, "หนึ่ง \"q\" \\\n");
  fs.appendFileSync(LOG, "บรรทัด\n"); l = await get(l.pos); assert.deepStrictEqual([l.text, l.fresh], ["ครึ่งบรรทัด\n", false]); assert.strictEqual((await get(l.pos)).text, "");
  fs.writeFileSync(LOG, "ใหม่\n"); l = await get(l.pos); assert.deepStrictEqual([l.text, l.fresh], ["ใหม่\n", true]);
  fs.writeFileSync(LOG, "ก".repeat(30) + "\n" + "แถว\n".repeat(50000)); l = await get(); assert.ok(l.text.length < 60000 && /^(แถว\n)+$/.test(l.text));
});
test("รีสตาร์ทตัวเปิดเซิร์ฟ: ยังไม่ต้องเข้าใหม่ · ออกจากเว็บแล้วใช้ต่อไม่ได้", async () => {
  const t = await enter("full"); await down(); await up(); live(); const s = (await req("GET", "/api/state", { cookie: t })).j; assert.strictEqual(s.name, "FULL"); assert.ok(s.up >= 65 && s.up < 90); assert.strictEqual(s.live.players.length, 3); assert.ok(s.audit.length > 3);
  await req("POST", "/api/logout", { cookie: t }); assert.strictEqual((await req("GET", "/api/state", { cookie: t })).code, 401);
});
test("ต่อค้างไว้เฉยๆ หลายสาย คนอื่นยังใช้ได้", async () => {
  const s = []; for (let i = 0; i < 40; i++) { const c = net.connect(PORT, "127.0.0.1"); c.on("error", () => {}); c.write("GET / HT"); s.push(c); }
  await sleep(200); assert.strictEqual((await req("GET", "/")).code, 200); s.forEach((c) => c.destroy());
});
const setPw = (t, u, p) => req("POST", "/api/password", { cookie: t, body: `${u}\n${p}` });
test("รหัสผ่านคิดเอง: ตั้ง เข้า ผิด ชื่อซ้ำ รหัสอ่อน · เก็บแบบเข้ารหัส · เปลี่ยนรหัสเตะเครื่องอื่น", async () => {
  access({ view: "v", pow: "vp", cmd: "vc", full: "vpcu" });
  const a = await enter("full"), a2 = await enter("full"), b = await enter("view");
  for (const [u, p, why] of [["ab", "longpassword1", "user"], ["123456", "longpassword1", "user"], ["a\tb c", "longpassword1", "user"], ["บอส", "short", "weak"], ["บอส", "xxบอสxxxxxxxx", "weak"]]) assert.strictEqual((await setPw(a, u, p)).j.error, why, u);
  assert.strictEqual((await setPw(a, "บอส", "รหัส ยาวๆ 99!")).code, 200); assert.strictEqual((await state(a)).login, "บอส"); assert.strictEqual((await state(a2)).error, "login", "เครื่องอื่นของคนเดิมต้องหลุด");
  assert.strictEqual((await setPw(b, "บอส", "longpassword1")).j.error, "taken"); assert.ok(!fs.readFileSync(f("web-logins.txt"), "utf8").includes("ยาวๆ"));
  const r = await login("บอส\nรหัส ยาวๆ 99!", "p1"); assert.strictEqual(r.code, 200); assert.strictEqual((await state(r.token)).name, "FULL");
  assert.strictEqual((await login("บอส\nรหัส ยาวๆ 98!", "p1")).j.error, "password"); assert.strictEqual((await login("nobody\nรหัส ยาวๆ 99!", "p1")).j.error, "password");
  await setPw(b, "Viewer", "longpassword1"); assert.strictEqual((await login("viewer\nlongpassword1", "p1")).code, 200);
  await down();   // เข้าไว้นานแล้ว = เปลี่ยนรหัสไม่ได้ (คนอื่นมาใช้เครื่องที่เปิดทิ้งไว้)
  fs.writeFileSync(f("web-sessions.txt"), fs.readFileSync(f("web-sessions.txt"), "utf8").replace(/\t(\d+)(?=\n)/g, (m, t) => `\t${Number(t) - 3600000}`)); await up();
  assert.strictEqual((await setPw(r.token, "บอส", "newpassword22")).j.error, "old"); assert.strictEqual((await login("บอส\nรหัส ยาวๆ 99!", "p2")).code, 200, "รหัสต้องอยู่ข้ามการเปิดใหม่");
  const c = await enter("full"); assert.strictEqual((await setPw(c, "บอส", "newpassword22")).code, 200, "ลืมรหัส = เข้าด้วยเลขแล้วตั้งใหม่ได้"); assert.strictEqual((await login("บอส\nรหัส ยาวๆ 99!", "p2")).code, 403);
  access({ view: "v", pow: "vp", cmd: "vc" }); assert.strictEqual((await login("บอส\nnewpassword22", "p2")).j.error, "rights", "ถอดยศแล้วรหัสใช้ไม่ได้"); access({ view: "v", pow: "vp", cmd: "vc", full: "vpcu" });
});
test("เดารหัสผ่าน: ยิงพร้อมกันก็โดนล็อก · เข้าถูกไม่กินโควตา", async () => {
  for (let i = 0; i < 6; i++) assert.strictEqual((await login("บอส\nnewpassword22", "good2")).code, 200);
  const r = await Promise.all(Array.from({ length: 12 }, (_, i) => login(`บอส\nwrongpass${i}xx`, "bad2"))); assert.strictEqual(r.filter((x) => x.code === 403).length, 5); assert.strictEqual(r.filter((x) => x.code === 429).length, 7);
  assert.strictEqual((await login("บอส\nnewpassword22", "bad2")).code, 429);
});
const UPD = path.join(FAKE, "update.txt"), updated = async (t) => { for (let i = 0; i < 200; i++) { const u = (await state(t)).update; if (!u.busy) return u; await sleep(50); } throw new Error("still updating"); };
const check = async (t, text) => { if (text != null) fs.writeFileSync(UPD, text); assert.strictEqual((await req("POST", "/api/update", { cookie: t, body: "" })).code, 200); return updated(t); };
const install = async (t, which) => { assert.strictEqual((await req("POST", "/api/apply", { cookie: t, body: which })).code, 200); return updated(t); };
const pull = async (t, text) => { const u = await check(t, text); return !u.error && u.pending.length ? install(t, "*") : u; };
const calls = () => fs.readFileSync(path.join(FAKE, "calls.txt"), "utf8").trim().split("\n");
const sent = () => { try { return fs.readFileSync(OUT, "utf8").split("\n").filter((l) => /^cmd (ensure|refresh|start)/.test(l)).map((l) => l.slice(4)); } catch { return []; } };
const RES = f("resources"), pkg = (dir, name, version, needs = []) => { fs.mkdirSync(path.join(dir, name), { recursive: true }); fs.writeFileSync(path.join(dir, name, "package.json"), JSON.stringify({ name, version, mafiahub: { resourceDependencies: needs.map((n) => ({ name: n, version: ">=1" })) } }, null, 2)); };
test("อัปทั้งหมด: ต้องมีสิทธิ์ · กดซ้อนไม่ได้ · ของใหม่ refresh ก่อน · โหลดเฉพาะที่เปลี่ยน · บอกสาเหตุที่พัง", async () => {
  const t = await enter("full"), c = await enter("cmd"); assert.strictEqual((await state(c)).update, undefined); fs.writeFileSync(LOG, "");
  for (const u of ["update", "apply"]) assert.strictEqual((await req("POST", `/api/${u}`, { cookie: c, body: "*" })).code, 403);
  fs.writeFileSync(UPD, "failed\tPortkey_Bag\nchanged\tPortkey_Mic\t1.0.0\t1.1.0\told\nchanged\tPortkey_New\t\t0.1.0\tnew\nchanged\tbad;stop\t1\t2\told\n"); let n = sent().length;
  assert.strictEqual((await req("POST", "/api/update", { cookie: t, body: "" })).code, 200); assert.strictEqual((await req("POST", "/api/update", { cookie: t, body: "" })).code, 409); assert.strictEqual((await req("POST", "/api/apply", { cookie: t, body: "*" })).code, 409);
  let u = await updated(t); assert.deepStrictEqual([u.failed, u.pending.map((p) => p[4]), sent().length], [["Portkey_Bag"], ["find", "find"], n], "เช็กอย่างเดียว ยังไม่ลง"); u = await install(t, "*"); assert.deepStrictEqual([u.failed, u.pending, u.error, u.stale], [[], [["Portkey_Mic", "1.0.0", "1.1.0", "old", "ok", "", ""], ["Portkey_New", "", "0.1.0", "new", "ok", "", ""]], "", false]);
  assert.deepStrictEqual(sent().slice(n), ["refresh", "ensure Portkey_Mic", "ensure Portkey_New"]); assert.ok((await state(t)).audit.some((a) => a[1] === "FULL" && a[2] === "> ensure Portkey_Mic"));
  const to = fs.readFileSync(path.join(FAKE, "args.txt"), "utf8"); assert.strictEqual(path.basename(to), "resources"); assert.strictEqual(fs.realpathSync.native(path.dirname(to)), fs.realpathSync.native(dir));
  assert.strictEqual((await req("POST", "/api/apply", { cookie: t, body: "*" })).j.error, "what", "โหลดแล้วไม่ต้องโหลดซ้ำ"); n = sent().length;
  u = await pull(t, ""); assert.deepStrictEqual([u.pending, sent().length], [[], n], "ไม่มีของใหม่ = ไม่แตะอะไร");
  u = await pull(t, "error\tgit pull failed: x\n"); assert.strictEqual(u.error, "git pull failed: x"); assert.strictEqual(sent().length, n);
  fs.rmSync(UPD); await req("POST", "/api/update", { cookie: t, body: "" }); assert.match((await updated(t)).error, /code 7/);
  fs.appendFileSync(path.join(FAKE, "start-server.ps1"), "# new"); assert.strictEqual((await state(t)).update.stale, true); fs.cpSync(path.join(REPO, "start-server.ps1"), path.join(FAKE, "start-server.ps1")); assert.strictEqual((await state(t)).update.stale, false);
});
test("เช็กก่อนแล้วเลือกอัป: ทีละตัวไม่แตะตัวอื่น · บอกว่าแก้อะไร · คัดลอกไม่ได้กลับไปรอ · เปิดเซิร์ฟใหม่รายการยังอยู่", async () => {
  const t = await enter("full"), list = "changed\tPortkey_A\t1.0.0\t1.1.0\told\nchanged\tPortkey_B\t2.0.0\t2.1.0\told\nchanged\tPortkey_C\t\t0.1.0\tnew\n"; let n = sent().length;
  fs.mkdirSync(path.join(FAKE, "Portkey_A"), { recursive: true }); fs.writeFileSync(path.join(FAKE, "Portkey_A/CHANGELOG.md"), "# x\n- ไม่ใช่อันนี้\n\n## v1.1.0\n- **แก้** `ไมค์` ดังขึ้น\n- อีกข้อ\n\n## v1.0.0\n- เก่า\n");
  let u = await check(t, list); assert.deepStrictEqual(u.pending[0], ["Portkey_A", "1.0.0", "1.1.0", "old", "find", "", "แก้ ไมค์ ดังขึ้น"]); assert.strictEqual(calls().pop(), "list=True nopull=False only="); assert.strictEqual(sent().length, n);
  // รายละเอียดเต็ม: ทุกข้อ ทุกรุ่นที่ข้าม บรรทัดที่ต่อกัน และไฟล์ .txt
  const NA = path.join(FAKE, "Portkey_A/CHANGELOG.md"), keep = fs.readFileSync(NA, "utf8"), long = "ยาว".repeat(150), notes = async () => (await req("GET", "/api/notes", { cookie: t })).j;
  fs.writeFileSync(NA, `# x\n\n## v1.1.0 (ใหม่)\r\n- **แก้** \`ไมค์\`\n  ดังขึ้น\n- ${long}\n\n## 1.0.10\n- รุ่นกลาง\n  - ข้อย่อย\n\n## v1.0.0\n- เก่า\n`);
  fs.mkdirSync(path.join(FAKE, "Portkey_C"), { recursive: true }); fs.writeFileSync(path.join(FAKE, "Portkey_C/CHANGELOG.txt"), "v0.1.0 (ใหม่)\n- เปิดตัว\n\nv0.0.9\n- ก่อนหน้า\n");
  assert.deepStrictEqual(await notes(), { Portkey_A: ["แก้ ไมค์ ดังขึ้น", long, "รุ่นกลาง", "ข้อย่อย"], Portkey_B: [], Portkey_C: ["เปิดตัว"] });
  fs.writeFileSync(NA, "## v1.1.0\n" + "- ข้อ\n".repeat(70)); assert.deepStrictEqual((await notes()).Portkey_A.slice(59), ["ข้อ", "และอีก 10 ข้อ"]); fs.writeFileSync(NA, keep); fs.rmSync(path.join(FAKE, "Portkey_C"), { recursive: true });
  assert.strictEqual((await req("GET", "/api/notes", { cookie: await enter("view") })).code, 403);
  u = await install(t, "Portkey_B"); assert.deepStrictEqual(u.pending.map((p) => p[4]), ["find", "ok", "find"]); assert.deepStrictEqual(sent().slice(n), ["ensure Portkey_B"]); assert.strictEqual(calls().pop(), "list=False nopull=True only=Portkey_B"); assert.ok((await state(t)).audit.some((a) => a[2] === "update Portkey_B"));
  for (const x of ["Portkey_B", "Portkey_Z", "Portkey_A,Portkey_C"]) assert.strictEqual((await req("POST", "/api/apply", { cookie: t, body: x })).j.error, "what", x);
  fs.writeFileSync(UPD, "failed\tPortkey_A\n" + list.split("\n").slice(2).join("\n")); n = sent().length; u = await install(t, "*"); assert.deepStrictEqual([u.failed, u.pending.map((p) => p[4])], [["Portkey_A"], ["find", "ok", "ok"]]); assert.deepStrictEqual(sent().slice(n), ["refresh", "ensure Portkey_C"], "ตัวที่คัดลอกไม่ได้ต้องไม่โหลด");
  fs.writeFileSync(UPD, "error\tFolder not found\n"); fs.renameSync(path.join(FAKE, "update-all.ps1"), path.join(FAKE, "gone.ps1")); u = await install(t, "Portkey_A"); assert.ok(u.error); assert.strictEqual(u.pending[0][4], "find"); fs.renameSync(path.join(FAKE, "gone.ps1"), path.join(FAKE, "update-all.ps1"));
  u = await check(t); assert.strictEqual(u.error, "Folder not found"); assert.strictEqual(u.pending.length, 3, "เช็กไม่ได้ รายการเดิมไม่หาย");
  // ตัวที่ยังไม่อัป หยุดตามตัวที่เพิ่งอัป = เปิดรุ่นเดิมคืน และยังรออัปอยู่
  write("drags", "Portkey_B"); await check(t, list.replaceAll("Portkey_C", "Portkey_Left")); n = sent().length; u = await install(t, "Portkey_B"); assert.deepStrictEqual(sent().slice(n), ["ensure Portkey_B", "ensure Portkey_Left"]); assert.deepStrictEqual(u.pending.map((p) => p.slice(4, 6)), [["find", ""], ["ok", ""], ["find", ""]]);
  write("broken", "Portkey_Left"); await check(t, list.replaceAll("Portkey_C", "Portkey_Left")); u = await install(t, "Portkey_B"); const left = u.pending.find((p) => p[0] === "Portkey_Left"); assert.strictEqual(left[4], "find"); assert.match(left[5], /SyntaxError/); write("broken", ""); write("drags", "");
  write("fresh", ""); await sleep(400); u = (await state(t)).update; assert.deepStrictEqual([u.at, u.pending.map((p) => p[0])], [0, ["Portkey_A", "Portkey_Left"]]);
  fs.rmSync(path.join(FAKE, "Portkey_A"), { recursive: true }); await check(t, "");
});
test("โหลดไม่ขึ้น: บอก error ของตัวนั้น ตัวอื่นยังโหลดต่อ · ลองใหม่ได้ · เซิร์ฟเงียบก็ไม่ค้าง", async () => {
  const t = await enter("full"); write("broken", "Portkey_Bad"); write("silent", "Portkey_Mute"); let n = sent().length;
  let u = await pull(t, "changed\tPortkey_Bad\t1.0.0\t1.1.0\told\nchanged\tPortkey_Mic\t1.1.0\t1.2.0\told\nchanged\tPortkey_Mute\t1\t2\told\n");
  assert.deepStrictEqual(u.pending.map((p) => [p[0], p[4]]), [["Portkey_Bad", "bad"], ["Portkey_Mic", "ok"], ["Portkey_Mute", "bad"]]);
  assert.match(u.pending[0][5], /SyntaxError: Unexpected token at main\.js:3/); assert.ok(!/WATCH|masterlist/.test(u.pending[0][5]), "error ของตัวอื่นไม่เกี่ยว"); assert.strictEqual(u.pending[2][5], "");
  assert.deepStrictEqual(sent().slice(n), ["ensure Portkey_Bad", "start Portkey_Bad", "ensure Portkey_Mic", "ensure Portkey_Mute"]);
  write("broken", ""); write("silent", ""); n = sent().length; assert.strictEqual((await req("POST", "/api/apply", { cookie: t, body: "Portkey_Bad" })).code, 200); u = await updated(t); assert.strictEqual(u.pending[0][4], "ok"); assert.deepStrictEqual(sent().slice(n), ["ensure Portkey_Bad"]);
  u = await pull(t, "changed\tPortkey_Mute\t2\t3\told\n"); assert.deepStrictEqual(u.pending, [["Portkey_Mute", "1", "3", "old", "ok", "", ""]], "ตัวที่ค้างโหลดพร้อมรอบใหม่ เลขรุ่นนับจากที่เซิร์ฟใช้อยู่");
});
test("ลำดับ: sixski-admin ก่อน แล้วตามที่ต้องพึ่งกัน · ตัวที่หยุดตามต้องเปิดคืน", async () => {
  const t = await enter("full"); pkg(RES, "Portkey_AFarm", "1.0.0", ["Portkey_Bag", "sixski-admin"]); pkg(RES, "Portkey_Bag", "1.0.0", ["sixski-admin"]); pkg(RES, "sixski-admin", "1.0.0"); write("drags", "sixski-admin Portkey_Left"); const n = sent().length;
  const u = await pull(t, ["Portkey_AFarm", "Portkey_Bag", "sixski-admin"].map((x) => `changed\t${x}\t1\t2\told\n`).join("")); write("drags", "");
  assert.deepStrictEqual(sent().slice(n), ["ensure sixski-admin", "ensure Portkey_Bag", "ensure Portkey_AFarm", "ensure Portkey_Left"]); assert.deepStrictEqual(u.pending.find((p) => p[0] === "Portkey_Left").slice(3), ["dep", "ok", "", ""]);
  fs.rmSync(RES, { recursive: true });
});
test("ลงไฟล์ด้วย update-all.bat ไว้แล้วแต่ยังไม่โหลด: เว็บเจอเอง · ไฟล์ที่แอดมินแก้ในเกมไม่นับ", async () => {
  const t = await enter("full"), at = (file, ms) => { for (const d of [FAKE, RES]) fs.utimesSync(path.join(d, file), new Date(ms), new Date(ms)); }, now = Date.now();
  const stamp = (ms) => { const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60000); return `[${d.toISOString().slice(0, 23).replace("T", " ")}]`; };
  for (const n of ["Portkey_Old", "Portkey_Disk", "Portkey_Typed", "Portkey_Edited"]) { pkg(FAKE, n, "2.0.0"); pkg(RES, n, "2.0.0"); at(`${n}/package.json`, now - 1000); }
  at("Portkey_Old/package.json", now - 86400000); fs.writeFileSync(path.join(RES, "Portkey_Edited/package.json"), "{ }"); fs.writeFileSync(path.join(RES, "Portkey_Old/made-by-server.json"), "x");
  fs.writeFileSync(LOG, `${stamp(now)} [Scripting] [info] Started JS resource: Portkey_Typed\n${stamp(now - 20000)} [Scripting] [info] Started JS resource: Portkey_Disk\n`); const n = sent().length;
  let u = await pull(t, ""); assert.deepStrictEqual(u.pending, [["Portkey_Disk", "", "2.0.0", "disk", "ok", "", ""]]); assert.deepStrictEqual(sent().slice(n), ["refresh", "ensure Portkey_Disk"]);
  u = await pull(t, ""); assert.deepStrictEqual(u.pending, [], "โหลดแล้วไม่โหลดซ้ำ");
  for (const x of ["Portkey_Old", "Portkey_Disk", "Portkey_Typed", "Portkey_Edited"]) fs.rmSync(path.join(FAKE, x), { recursive: true }); fs.rmSync(RES, { recursive: true });
});
test("เซิร์ฟปิดอยู่: ลงไฟล์อย่างเดียว ไม่พิมพ์คำสั่ง · เซิร์ฟดับกลางทางไม่ค้าง", async () => {
  const t = await enter("full"), n = sent().length; write("set-state", "off"); await sleep(300);
  let u = await pull(t, "changed\tPortkey_Mic\t1\t2\told\n"); assert.strictEqual(u.pending[0][4], "wait"); assert.strictEqual(sent().length, n); assert.strictEqual((await req("POST", "/api/apply", { cookie: t, body: "*" })).j.error, "what", "ลงไฟล์แล้ว รอเปิดเซิร์ฟ");
  write("set-state", "on"); await sleep(300); write("silent", "Portkey_Mic"); await req("POST", "/api/apply", { cookie: t, body: "*" }); await sleep(400); write("set-state", "off"); u = await updated(t); assert.strictEqual(u.pending[0][4], "wait");
  write("silent", ""); write("set-state", "on"); await sleep(300); await req("POST", "/api/apply", { cookie: t, body: "*" }); assert.strictEqual((await updated(t)).pending[0][4], "ok");
});
test("หน้าจอเซิร์ฟซ่อน debug · เลือกดูทั้งหมดได้", async () => {
  const t = await enter("full"), d = "[2026-12-26 06:46:03.188] [Scripting] [debug] [] Imported 8 exports\n";
  fs.writeFileSync(LOG, d + "[2026-12-26 06:46:04.000] [Server] [info] พูดว่า [debug] ได้\n  at line 2\n" + d + d);
  const l = (await state(t)).log; assert.strictEqual(l.text, "[2026-12-26 06:46:04.000] [Server] [info] พูดว่า [debug] ได้\n  at line 2\n"); assert.strictEqual(l.pos, fs.statSync(LOG).size);
  assert.strictEqual((await state(t, "?all=1")).log.text.split("\n").length, 6);
});
test("ประกาศ: ต้องมีสิทธิ์ · มีคนออนไลน์ · ข้อความกับสีผิดรูปแบบไม่รับ · ส่งถี่ไม่ได้", async () => {
  access({ view: "v", full: "vpcuba" }); const t = await enter("full"), v = await enter("view"), F = f("web-announce.request"), go = async (b, c = t) => { const r = await req("POST", "/api/announce", { cookie: c, body: b }); return r.j.error || r.code; }; fs.rmSync(F, { force: true }); live();
  assert.deepStrictEqual([(await state(t)).ann, (await state(v)).ann, (await state(v)).base], [true, false, undefined]); assert.strictEqual(await go("[]\nx", v), "rights");
  for (const [b, e] of [["x", "empty"], ["[]\n  \n", "empty"], ["[]\n" + "ก".repeat(301), "empty"], ["{}\nx", "what"], ['[[1,"b",1,"red"],]\nx', "what"], ['[[1,"b",1,"a\"b"]]\nx', "what"], ['[[1,"b",1,"red"]],"x":1\nx', "what"]]) assert.strictEqual(await go(b), e, b.slice(0, 40));
  assert.ok(!fs.existsSync(F)); const st = "[" + Array(300).fill('[1,"b",1,"purple"]').join(",") + "]"; assert.strictEqual(await go(`${st}\n${"ก".repeat(149)}\t"${"ข".repeat(149)}`), 200, "ยาวสุดต้องส่งได้");
  const d = JSON.parse(fs.readFileSync(F, "utf8")); assert.deepStrictEqual([d.acc, d.name, d.st.length, d.text], ["full", "FULL", 300, `${"ก".repeat(149)} "${"ข".repeat(149)}`]); assert.strictEqual(await go("[]\nx"), "slow"); fs.rmSync(F);
  write("web-live.json", '{"max":32,"next":"","players":[]}'); assert.strictEqual(await go("[]\nx"), "noone"); write("set-state", "off"); await sleep(250); assert.strictEqual(await go("[]\nx"), "off"); write("set-state", "on"); await sleep(250); live();
  assert.strictEqual((await req("POST", "/api/base", { cookie: v, body: "cancel" })).code, 403); access({ view: "v", pow: "vp", cmd: "vc", full: "vpcu" });
});
let pw = null; try { pw = require("playwright"); } catch { /* ไม่มี = ข้าม */ }
test("รีจากในเกม: ขึ้นในประวัติพร้อมชื่อ เวลา เหตุผล · บรรทัดเสียข้ามไป · ไม่เก็บซ้ำ", async () => {
  const t = await enter("full"), at = Date.now() - 5000; write("web-game.log", `${at}\tMia (ในเกม)\trestart 5: แก้บัค\nเสีย\n${at + 1000}\tMia (ในเกม)\tcancel\n`);
  for (let i = 0; i < 40 && fs.existsSync(f("web-game.log")); i++) await sleep(100); await sleep(200);
  const a = (await state(t)).audit; assert.deepStrictEqual(a.slice(0, 2), [[at + 1000, "Mia (ในเกม)", "cancel"], [at, "Mia (ในเกม)", "restart 5: แก้บัค"]]); assert.ok(!fs.existsSync(f("web-game.log")) && !fs.existsSync(f("web-game.log.now"))); assert.match(fs.readFileSync(f("web-audit.log"), "utf8"), /แก้บัค/);
  await sleep(1200); assert.strictEqual((await state(t)).audit.filter((x) => x[2] === "cancel" && x[1].startsWith("Mia")).length, 1);
});
const thDay = (t) => new Date(t + 7 * 3600e3).toISOString().slice(0, 10);
test("ข้อผิดพลาดในสคริปต์ เก็บจากหน้าจอเซิร์ฟลง web-errors ให้ Portkey_DiscordLog รวมที่ซ้ำ · ไม่เอา WATCH และของระบบ", async () => {
  const read = () => { try { return fs.readFileSync(f(`data/x/web-errors/${thDay(Date.now())}.txt`), "utf8").trim().split("\n").map((l) => l.split("\t")).filter((x) => /โมดูลพัง/.test(x[2])).map((x) => x.slice(1)); } catch { return []; } }; await sleep(2300);
  const e = (r, x) => `[2026-12-29 05:00:00.000] [Scripting] [error] [${r}] ${x}\n`; fs.appendFileSync(LOG, e("Portkey_Bag", "[Portkey_Bag] โมดูลพัง 12") + e("Portkey_Bag", "[Portkey_Bag] โมดูลพัง 13") + e("sixski-admin", "WATCH โมดูลพัง") + "[x] [Server] [error] โมดูลพัง\n" + "\u001b[31m" + e("Portkey_Shop", "โมดูลพัง\tแท็บ"));
  let r = []; for (let i = 0; i < 60 && r.length < 2; i++) { await sleep(100); r = read(); } assert.deepStrictEqual(r, [["Portkey_Bag", "โมดูลพัง 12", "2"], ["Portkey_Shop", "โมดูลพัง แท็บ", "1"]]);
  fs.appendFileSync(LOG, e("Portkey_Bag", "[Portkey_Bag] โมดูลพัง 99")); for (let i = 0; i < 60 && (r[0] || [])[2] !== "3"; i++) { await sleep(100); r = read(); } assert.deepStrictEqual(r.map((x) => x[2]), ["3", "1"]);
});
test("หน้า Log และประวัติแชทออกจากเว็บแล้ว: ที่อยู่เดิมไม่มี สิทธิ์ l h ไม่มีผล", async () => {
  access({ full: "vpcubhali" }); const t = await enter("full"), s = await state(t); assert.ok(!("slog" in s) && !("clog" in s) && !("chat" in s)); assert.strictEqual((await req("POST", "/api/chat", { cookie: t, body: "9\n\n\n" })).code, 404);
  assert.strictEqual((await req("POST", "/api/log", { cookie: t, body: "9\n\n\n0\n" })).code, 404); assert.strictEqual((await req("GET", "/api/logimg?a-b-full", { cookie: t })).code, 404); access({ view: "v", pow: "vp", cmd: "vc", full: "vpcu" });
});
test("สถานะเครื่อง: ต้องเข้าเว็บ · CPU แรม ปิง เซิร์ฟกระตุก · จำเปิด / เด้ง · เปิดหน้าต่างใหม่รู้ว่าเคยดับ", async () => {
  assert.strictEqual((await req("GET", "/api/health")).code, 401); const t = await enter("view"), get = async () => (await req("GET", "/api/health", { cookie: t })).j; await sleep(2300);
  fs.appendFileSync(LOG, "[2026-12-30 05:00:00.000] [Server] [warning] Server tick took 367 ms against a 17 ms budget (2 slow tick(s) since the last warning): scripts 365 ms, replication 1 ms\n[2026-12-30 05:00:01.000] [Server] [warning] Server tick took 120 ms against a 17 ms budget (1 slow tick(s) since the last warning): x\n[x] [Scripting] [info] Server tick took 9999 ms against a 17 ms budget (9 slow tick(s) since)\n");
  let h; const sum = () => [h.slow[0] + h.mins.reduce((s, m) => s + m[4], 0), Math.max(h.slow[1], ...h.mins.map((m) => m[5]))]; for (let i = 0; i < 60; i++) { h = await get(); if (sum()[0] >= 3 && h.cpu >= 0) break; await sleep(100); }
  assert.deepStrictEqual(sum(), [3, 367]); assert.ok(h.cpu >= 0 && h.cpu <= 100 && h.ram > 20 && h.cores > 0 && h.disk[2] >= h.disk[1] && h.disk[1] > 0, JSON.stringify(h)); if (process.platform === "win32") assert.ok(h.host[0] >= 0 && h.host[1] > 0 && h.host[2] > h.host[1], JSON.stringify(h.host));
  assert.strictEqual(h.moments.at(-1)[1], "on"); const s = await state(t); assert.ok(s.cmds && s.health.ram > 20);
  write("web-live.json", JSON.stringify({ max: 32, next: "", players: [], plan: null, ping: 42 })); const m = Math.floor(Date.now() / 60000); for (let i = 0; i < 640 && !(h.mins.some((x) => x[0] >= m * 60000)); i++) { await sleep(100); if (i % 50 === 0) live0(); h = await get(); }
  const row = h.mins.at(-1); assert.ok(row[1] >= 0 && row[2] > 20 && row[3] === 42, JSON.stringify(row)); assert.ok(fs.existsSync(f("web-health.txt")));
  write("down", "crash"); for (let i = 0; i < 40 && h.moments.at(-2)?.[1] !== "crash"; i++) { await sleep(100); h = await get(); } assert.deepStrictEqual(h.moments.slice(-3).map((x) => x[1]), ["on", "crash", "on"]);
  await down(); await up(); h = await get(); assert.deepStrictEqual(h.moments.slice(-2).map((x) => x[1]), ["gone", "on"]); assert.ok(h.moments.every((x, i, a) => !i || x[0] >= a[i - 1][0]), "เวลาเรียงกัน"); live();
});
const live0 = () => write("web-live.json", JSON.stringify({ max: 32, next: "", players: [], plan: null, ping: 42 }));
test("คำสั่งในเกม: ต้องเข้าเว็บ · ทุกคำสั่งในรายการมีในสคริปต์จริง ไม่ซ้ำ", async () => {
  assert.strictEqual((await req("GET", "/api/commands")).code, 401); const G = (await req("GET", "/api/commands", { cookie: await enter("view") })).j, all = G.flatMap((g) => g[1]); assert.ok(G.length >= 10 && all.length >= 137);
  assert.strictEqual(new Set(all.map((c) => c[0])).size, all.length); assert.ok(all.every((c) => c.length === 5 && c[0][0] === "/" && c[2] && "pastc".includes(c[3])));
  const code = fs.readdirSync(REPO).flatMap((d) => ["server", "client", "shared"].flatMap((s) => { try { return fs.readdirSync(path.join(REPO, d, s)).filter((x) => x.endsWith(".js")).map((x) => fs.readFileSync(path.join(REPO, d, s, x), "utf8")); } catch { return []; } })).join("\n");
  const missing = [...new Set(all.map((c) => c[0].slice(1).split(" ")[0]))].filter((n) => !new RegExp(`(?<![A-Za-z])${n}(?![A-Za-z])`, "i").test(code)); assert.deepStrictEqual(missing, []);
  assert.deepStrictEqual(all.filter((c) => c[3] === "p").map((c) => c[0]).sort(), ["/do", "/me", "/offdark", "/ondark", "/ooc"]);
});
if (pw) test("หน้าเว็บจริงในเบราว์เซอร์: ใส่เลข พิมพ์คำสั่ง ยืนยันปิด ถอดสิทธิ์", async () => {
  const b = await pw.chromium.launch(), p = await b.newPage({ viewport: { width: 1060, height: 1120 } }), errs = []; p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/status of 4/.test(m.text())) errs.push(m.text()); });
  const shot = async (n) => { if (process.argv[2]) await p.screenshot({ path: path.join(process.argv[2], n) }); };
  try {
    fs.writeFileSync(LOG, "[06:40:01] Server successfully started\n[06:40:02] [Portkey_Status] v1.3.0 ready\n"); live(); access({ view: "v", pow: "vp", cmd: "vc", full: "vpcu" });
    await p.goto(`http://localhost:${PORT}/`); await p.waitForSelector("#lf"); assert.ok(!(await p.isVisible("#pf"))); await p.fill("#code", "999999"); await p.click("#lf button"); await p.waitForFunction(() => /ไม่ถูกต้อง/.test(document.querySelector("#lm").textContent)); await shot("web-login.png");
    code("555555", "full"); await p.fill("#code", "555555"); await p.click("#lf button"); await p.waitForSelector("#app:not([hidden])");
    assert.match(await p.innerText("#s"), /ออนไลน์/); assert.strictEqual(await p.innerText("#n"), "3 / 32"); assert.strictEqual(await p.innerText("#nx"), "18:00 น."); assert.match(await p.innerText("#ps"), /^กริฟฟินดอร์\s*1 คน\s*สลิธีริน\s*1 คน\s*เรเวนคลอ\s*0 คน\s*ฮัฟเฟิลพัฟ\s*0 คน\s*🎩 ยังไม่มีบ้าน\s*1 คน$/u); assert.ok(await p.evaluate(() => [...document.querySelectorAll("img")].every((i) => i.naturalWidth > 0) && document.fonts.check("16px Plex", "ก")));
    await p.click('#ps [data-h="Slytherin"]'); assert.strictEqual(await p.innerText("#wl"), "<b>Tom</b>"); await p.click('#wt button:has-text("ทุกบ้าน")'); assert.strictEqual(await p.locator("#wl div").count(), 3); await p.fill("#wq", "auro"); assert.strictEqual(await p.innerText("#wl"), "Aurora"); await p.fill("#wq", "zzz"); assert.match(await p.innerText("#wl"), /ไม่เจอชื่อนี้/);
    write("web-live.json", JSON.stringify({ max: 200, next: "18:00", players: Array.from({ length: 150 }, (_, i) => ({ n: `ผู้เล่น ${i + 1}`, h: ["Gryffindor", "Slytherin", "Ravenclaw", "Hufflepuff"][i % 4] })) })); await p.fill("#wq", ""); await p.waitForFunction(() => document.querySelectorAll("#wl div").length === 150); await p.click('#wt button:has-text("เรเวนคลอ")'); await shot("web-players.png"); await p.click("#wp [data-close]"); live(); await p.waitForFunction(() => document.querySelector("#n").textContent === "3 / 32"); assert.match(await p.innerText("#l"), /v1\.3\.0 ready/);
    await p.fill("#c", "restart Portkey_Status"); await p.press("#c", "Enter"); assert.ok(await out(/cmd restart Portkey_Status/)); fs.appendFileSync(LOG, "[06:41:10] ใหม่ <i>x</i>\n"); await p.waitForFunction(() => /<i>x/.test(document.querySelector("#l").textContent)); live(); await shot("web-app.png");
    await p.fill("#c", "stop"); await p.press("#c", "Enter"); assert.match(await p.innerText("#qt"), /ปิดทั้งเซิร์ฟ/); await p.click("#no"); assert.ok(!/cmd stop\n/.test(fs.readFileSync(OUT, "utf8")));
    await p.click("#off"); assert.match(await p.innerText("#rp"), /ไม่เปิดเอง.*ผู้เล่น 3 คน/); await p.click("#rn"); await p.click("#re"); assert.doesNotMatch(await p.innerText("#rp"), /ไม่เปิดเอง/); await p.selectOption("#rm", "5"); await p.fill("#rw", "  "); await p.click("#ry"); assert.match(await p.innerText("#rr"), /ใส่เหตุผลก่อน/); assert.ok(await p.isVisible("#rd")); await p.fill("#rw", "แก้บัค"); if (process.argv[2]) await p.screenshot({ path: path.join(process.argv[2], "web-ask.png") }); await p.click("#ry"); assert.ok(await out(/power restart by FULL mins 5 why แก้บัค/));
    await p.waitForFunction(() => /รีเซิร์ฟ ในอีก 5 นาที.*เหตุผล: แก้บัค/.test(document.querySelector("#tl").textContent)); assert.ok(!(await p.isVisible("#ca"))); await p.click("#ho"); assert.match(await p.innerText("#h"), /รีเซิร์ฟ ในอีก 5 นาที\s+เหตุผล: แก้บัค\s+FULL/); await shot("web-history.png"); await p.click("#wh [data-close]"); assert.ok(!(await p.isVisible("#co")), "ไม่มีสิทธิ์ = ไม่มีเมนูแชท");
    live({ kind: "restart", left: 272, mins: 5 }); await p.waitForFunction(() => /จะรีในอีก 4:\d\d/.test(document.querySelector("#s").textContent)); assert.ok((await p.isDisabled("#re")) && (await p.isDisabled("#off"))); assert.strictEqual(await p.innerText("#ca"), "ยกเลิกการรีเซิร์ฟ"); if (process.argv[2]) await p.screenshot({ path: path.join(process.argv[2], "web-plan.png") });
    await p.click("#ca"); assert.ok(await out(/power cancel by FULL/)); live(); await p.waitForSelector("#ca", { state: "hidden" }); assert.ok(!(await p.isDisabled("#re")));
    write("set-state", "off"); await p.waitForFunction(() => /ปิดอยู่/.test(document.querySelector("#s").textContent)); assert.ok(await p.isEnabled("#on")); assert.ok(await p.isDisabled("#send")); write("set-state", "on");
    await p.reload(); await p.waitForSelector("#app:not([hidden])"); await p.setViewportSize({ width: 390, height: 800 }); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 390);
    await p.setViewportSize({ width: 1060, height: 1120 }); fs.rmSync(f("web-logins.txt"), { force: true }); await down(); await up();
    code("565656", "full"); await p.context().clearCookies(); await p.waitForSelector("#lf"); await p.fill("#code", "565656"); await p.click("#lf button"); await p.waitForSelector("#app:not([hidden])");
    await p.click("#pb"); await p.fill("#nu", "Boss"); await p.fill("#np", "correct horse 1"); await p.fill("#nq", "correct horse 2"); await p.click("#ps2 .p"); await p.waitForFunction(() => /ไม่ตรงกัน/.test(document.querySelector("#pm").textContent)); await shot("web-password.png");
    await p.fill("#nq", "correct horse 1"); await p.click("#ps2 .p"); await p.waitForFunction(() => /ตั้งรหัสผ่านแล้ว/.test(document.querySelector("#msg").textContent));
    await p.click("#out"); await p.waitForSelector("#pf"); assert.strictEqual(await p.inputValue("#pu"), "Boss"); await shot("web-login.png"); await p.fill("#pp", "wrong wrong 1"); await p.press("#pp", "Enter"); await p.waitForFunction(() => /ไม่ถูกต้อง/.test(document.querySelector("#lm").textContent)); await p.fill("#pp", "correct horse 1"); await p.press("#pp", "Enter"); await p.waitForSelector("#app:not([hidden])");
    fs.writeFileSync(UPD, "changed\tPortkey_Mic\t1.4.0\t1.5.0\told\nchanged\tPortkey_Quiz\t\t1.0.0\tnew\nchanged\tPortkey_Shop\t1.8.0\t1.9.0\told\n"); write("broken", "Portkey_Shop"); live(); for (const n of ["Portkey_Mic", "Portkey_Quiz", "Portkey_Shop"]) { fs.mkdirSync(path.join(FAKE, n), { recursive: true }); fs.writeFileSync(path.join(FAKE, n, "CHANGELOG.md"), `## v1\n- ${{ Portkey_Mic: "ความดังเสียงคนอื่นเริ่มต้น 2 → 4 เท่า", Portkey_Quiz: "ระบบตอบคำถามในห้องเรียน", Portkey_Shop: "ร้านค้าแสดงของตามหมวด" }[n]}\n${n === "Portkey_Mic" ? `- ${"รายละเอียดยาวมากที่เคยเบียดปุ่ม ".repeat(12)}จบครบ\n`.repeat(9) : ""}`); }
    // หน้าเว็บใหม่กับตัวเปิดเซิร์ฟเก่า (ลงไฟล์แล้วยังไม่ได้เปิดหน้าต่างใหม่): ปุ่มเดิม ถามก่อนลงทั้งหมด
    await p.route("**/api/state*", async (x) => { const y = await x.fetch(), j = await y.json(); if (j.update) delete j.update.pick; await x.fulfill({ response: y, json: j }); }); await p.waitForFunction(() => last && last.update && !last.update.pick); await p.click("#ub"); assert.match(await p.innerText("#qt"), /อัปเดตสคริปต์แล้วโหลดเข้าเซิร์ฟเลย/); await p.click("#no"); await p.click("#ux"); await p.unroute("**/api/state*"); await p.waitForFunction(() => last.update.pick);
    await p.click("#ub"); await p.waitForFunction(() => /มีของใหม่ 3 ตัว/.test(document.querySelector("#ut").textContent)); assert.match(await p.innerText("#ul"), /Portkey_Mic\s+1\.4\.0 → 1\.5\.0\s+ความดัง/); assert.strictEqual(await p.locator("#ul button").count(), 3); await p.waitForFunction(() => document.querySelectorAll("#ul .r:first-child li").length === 10); assert.match(await p.innerText("#ul .r:first-child li:last-child"), /จบครบ$/);
    for (const [w, h] of [[390, 800], [360, 640], [1060, 1120], [1060, 600]]) { await p.setViewportSize({ width: w, height: h }); const m = await p.evaluate(() => { const l = document.querySelector("#ul"), a = document.querySelector("#ua").getBoundingClientRect(); return { h: [...document.querySelectorAll("#ul button")].map((x) => x.offsetHeight), side: l.scrollWidth - l.clientWidth, foot: a.bottom <= innerHeight && a.top > l.getBoundingClientRect().bottom - 1 }; }); assert.ok(Math.max(...m.h) < 50 && m.side <= 0 && m.foot, JSON.stringify([w, h, m])); if (w === 390) await shot("web-update-m.png"); } await p.setViewportSize({ width: 1060, height: 1120 }); assert.ok((await p.locator("#ut").boundingBox()).y > (await p.locator("#ul").boundingBox()).y, "แถบสรุปอยู่ใต้รายชื่อ"); await p.click("#ux"); assert.ok(!(await p.isVisible("#up"))); await sleep(1700); assert.ok(!(await p.isVisible("#up")));
    await p.click("#ub"); await p.waitForFunction(() => /มีของใหม่ 3 ตัว/.test(document.querySelector("#ut").textContent) && !document.querySelector("#ub").disabled); await p.click("#ul .r:nth-child(1) button"); await p.waitForFunction(() => /มีของใหม่ 2 ตัว/.test(document.querySelector("#ut").textContent) && !document.querySelector("#ub").disabled, null, { timeout: 20000 }); live(); await sleep(1700); await shot("web-update.png");
    await p.click("#ua"); assert.match(await p.innerText("#qt"), /อัป 2 ตัว\? โหลดเข้าเซิร์ฟเลย/); await p.click("#yes"); await p.waitForFunction(() => /เปิดไม่ขึ้น 1 ตัว/.test(document.querySelector("#ut").textContent), null, { timeout: 20000 });
    assert.match(await p.innerText("#ul"), /Portkey_Mic\s+1\.4\.0 → 1\.5\.0\s+ความดัง[\s\S]*จบครบ\s+✅[\s\S]*Portkey_Quiz\s+1\.0\.0 \(ใหม่\)\s+ระบบ[^\n]*\s+✅[\s\S]*Portkey_Shop\s+1\.8\.0 → 1\.9\.0\s+ร้านค้า[^\n]*\s+SyntaxError[\s\S]*ลองใหม่/); live(); await sleep(1700); await shot("web-app.png");
    write("broken", ""); await p.click("#ul .r button"); await p.waitForFunction(() => /เสร็จแล้ว/.test(document.querySelector("#ut").textContent)); assert.strictEqual(await p.locator("#ul button").count(), 0);
    await p.click("#ux"); fs.appendFileSync(LOG, "[x] [Scripting] [debug] ลับ\n"); await sleep(1700); assert.ok(!/ลับ/.test(await p.innerText("#l"))); await p.check("#all"); await p.waitForFunction(() => /ลับ/.test(document.querySelector("#l").textContent)); await p.uncheck("#all"); await p.waitForFunction(() => !/ลับ/.test(document.querySelector("#l").textContent));
    await p.setViewportSize({ width: 390, height: 800 }); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 390); await shot("web-phone.png");
    access({ full: "v" }); await p.waitForSelector("#f", { state: "hidden" }); for (const b of ["#re", "#on", "#off", "#ub", "#up"]) assert.ok(!(await p.isVisible(b)), b); access({}); await p.waitForSelector("#pf"); assert.match(await p.innerText("#lm"), /ไม่มีสิทธิ์/); assert.deepStrictEqual(errs, []);
  } finally { await b.close(); }
});
if (pw) test("หน้าเว็บ: พิมพ์ประกาศ · Update Database ทุกช่วง ทันที ตั้งเวลา ยกเลิก ย้อนรุ่น", async () => {
  const b = await pw.chromium.launch(), p = await b.newPage({ viewport: { width: 1060, height: 960 }, deviceScaleFactor: 2 }), errs = []; p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/status of 4/.test(m.text())) errs.push(m.text()); });
  const shot = async (n) => { if (process.argv[2]) await p.screenshot({ path: path.join(process.argv[2], n) }); }, text = (s) => p.innerText(s), see = (s, re) => p.waitForFunction(([s, r]) => new RegExp(r).test(document.querySelector(s).innerText), [s, re.source]);
  // ช่วงต่างๆ ของ Update Database จำลองที่ state · คำสั่งที่กดเก็บไว้ดู (ตัวจริงเทสใน web-power.test.js)
  let base = null, version = "1.20.0"; const posts = []; await p.route("**/api/state*", async (x) => { const y = await x.fetch(), j = await y.json(); if (j.name && j.base) { j.ver = version; j.base = { ...j.base, latest: "1.20.1", ...base }; } await x.fulfill({ response: y, json: j }); });
  await p.route("**/api/base", async (x) => { posts.push(x.request().postData()); await x.fulfill({ json: {} }); });
  try {
    access({ full: "vpcuba" }); live(); fs.rmSync(f("web-logins.txt"), { force: true }); fs.rmSync(f("web-announce.request"), { force: true }); code("575757", "full"); await p.goto(`http://localhost:${PORT}/`); if (await p.isVisible("#pf")) await p.click("#sw"); await p.fill("#code", "575757"); await p.click("#lf button"); await p.waitForSelector("#ao");
    await p.click("#ao"); await p.waitForSelector("#tx"); assert.ok(await p.isDisabled("#an .ft .p")); await p.click("#tx"); await p.keyboard.type("คืนนี้ 21:00 น. มีเรียนวิชาปรุงยา"); await p.keyboard.press("Enter"); await p.keyboard.type("เจอกันที่ห้องใต้ดินนะคะ"); await see("#an .ft .p", /ส่งให้ 3 คน/); await see("#ban", /ประกาศจากอาจารย์ใหญ่/); assert.ok(!(await text("#an")).includes("ลองดูในเกม"));
    assert.ok(await p.evaluate(() => [...document.querySelectorAll("#ban img")].every((i) => i.naturalWidth > 0))); await sleep(300); await shot("web-announce.png"); await p.setViewportSize({ width: 390, height: 800 }); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= 390 && document.querySelector("#an").scrollWidth <= document.querySelector("#an").clientWidth + 1)); await shot("web-announce-phone.png"); await p.setViewportSize({ width: 1060, height: 960 });
    write("web-announce.request", "{}"); await p.click("#an .ft .p"); await see("#am", /ลองบ่อย/); assert.match(await text("#tx"), /ปรุงยา\nเจอกัน/, "ส่งไม่ได้ ข้อความต้องไม่หาย"); fs.rmSync(f("web-announce.request")); await p.click("#an .ft .p"); await see("#msg", /ส่งประกาศแล้ว/);
    const d = JSON.parse(fs.readFileSync(f("web-announce.request"), "utf8")); assert.strictEqual(d.text, "คืนนี้ 21:00 น. มีเรียนวิชาปรุงยา\nเจอกันที่ห้องใต้ดินนะคะ"); await see("#tl", /ประกาศ "คืนนี้/); fs.rmSync(f("web-announce.request"));
    write("web-live.json", '{"max":32,"next":"","players":[]}'); await p.click("#ao"); await see("#am", /ไม่มีผู้เล่นออนไลน์/); await p.click("#ac"); live(); await see("#n", /3 \/ 32/);

    const L = `https://api.mafiahub.dev/mods/da40b75a-7565-4e9f-8af4-4af34fe93a5f/builds/${"9ec6bd40-9d03-43c2-9d52-1d547f0c0da3"}/download`;
    assert.strictEqual(await text("#v"), "1.20.0"); assert.ok(!(await p.isVisible("#bx"))); assert.match(await p.textContent("#bn"), /มีรุ่นใหม่ 1\.20\.1/); await p.click("#bb"); await see("#bt", /มีรุ่นใหม่ 1\.20\.1/); await p.click("#bf .p"); await see("#le", /วางลิงก์ก่อน/); await p.fill("#lk", "https://evil.example/a.zip"); await p.click("#bm"); await see("#le", /ไม่ใช่ของ ArcaneMP/); await p.fill("#lk", L); assert.strictEqual(await p.innerText("#le"), ""); await shot("web-base.png");
    await p.click("#bf .p"); assert.match(await text("#qt"), /1\.20\.1 ทันที.*ผู้เล่น 3 คน/); await p.click("#yes"); await p.waitForFunction(() => document.querySelector("#lk").value === ""); assert.strictEqual(posts.pop(), `go\n${L}\n0`);
    await p.fill("#lk", L); await p.click("#bm"); await see("#tp", /อีก 15 นาที\)/); await p.click('#tq [data-m="60"]'); assert.match(await text("#tp"), /อีก 1 ชม\.\)/); await shot("web-base-time.png"); await p.click("#ty"); await p.waitForFunction(() => document.querySelector("#lk").value === ""); assert.match(posts.pop(), /\n3(600|599)$/);
    await p.fill("#lk", L); await p.click("#bm"); const at = new Date(Date.now() - 5 * 60000); await p.fill("#ti", `${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")}`); assert.match(await text("#tp"), /อีก 23 ชม\. 5\d นาที/, "เวลาที่ผ่านไปแล้ว = พรุ่งนี้"); await p.click("#tn");
    base = { job: 1, step: "load", got: 200 * 1048576, size: 430 * 1048576 }; await see("#bl", /200 \/ 430 MB/); assert.ok(!(await p.isVisible("#bf")));
    base = { job: 1, step: "wait", to: "1.20.1", left: 754 }; await see("#bs", /12:\d\d/); await see("#bt", /จะอัปเป็น 1\.20\.1 เวลา \d\d:\d\d น\./); await shot("web-base-wait.png"); await p.click('#bk button:has-text("เปลี่ยนเวลา")'); await p.click('#tq [data-m="5"]'); await p.click("#ty"); await sleep(100); assert.match(posts.pop(), /^time\n(300|299)$/); await p.click('#bk button:has-text("ยกเลิก")'); await sleep(100); assert.strictEqual(posts.pop(), "cancel"); await p.click('#bk button:has-text("อัปทันที")'); await p.click("#yes"); await sleep(100); assert.strictEqual(posts.pop(), "time\n0");
    base = { job: 1, step: "swap", to: "1.20.1" }; await see("#bs", /อย่าปิดหน้าต่างเซิร์ฟ/); assert.strictEqual(await text("#bk"), "ปิด");
    base = { job: 1, step: "bad", to: "1.20.1", error: "exit 3221225781 4" }; await see("#bt", /ใส่รุ่น 1\.20\.0 คืนให้แล้ว/); await see("#be", /ปิดเองหลังเปิด 4 วินาที/); await shot("web-base-bad.png");
    base = { job: 1, step: "error", error: "same" }; await see("#be", /รุ่นเดียวกับ/); assert.ok(await p.isVisible("#bf"));
    version = "1.20.1"; base = { job: 2, step: "ok", to: "1.20.1", back: "1.20.0" }; await see("#bt", /อัปเป็น 1\.20\.1 แล้ว/); await shot("web-base-ok.png"); await p.click('#bk button:has-text("ย้อนกลับเป็น 1.20.0")'); await p.click("#yes"); await sleep(100); assert.strictEqual(posts.pop(), "back"); await p.click('#bk button:has-text("ปิด")'); await p.waitForSelector("#bx", { state: "hidden" });
    await p.click("#bb"); await see("#bt", /ล่าสุดแล้ว/); await p.setViewportSize({ width: 390, height: 800 }); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 390); await shot("web-base-phone.png");
    access({ full: "v" }); await p.waitForSelector("#bb", { state: "hidden" }); for (const x of ["#ao", "#bx"]) assert.ok(!(await p.isVisible(x)), x); assert.deepStrictEqual(errs, []);
  } finally { await b.close(); access({ view: "v", pow: "vp", cmd: "vc", full: "vpcu" }); }
});
const openPage = async (b, o, right, num) => { const c = await b.newContext({ deviceScaleFactor: 2, permissions: ["clipboard-read", "clipboard-write"], ...o }), p = await c.newPage(); p.errs = []; p.setDefaultTimeout(9000); p.on("pageerror", (e) => p.errs.push(e.message)); p.on("console", (m) => /Content Security/.test(m.text()) && p.errs.push(m.text()));
  access({ full: right }); live(); code(num, "full"); await p.goto(`http://localhost:${PORT}/`); await sleep(300); if (await p.isVisible("#pf")) await p.click("#sw"); await p.fill("#code", num); await p.click("#lf button"); await p.waitForSelector("#mh"); await sleep(300); p.shot = async (n) => { if (process.argv[2]) await p.screenshot({ path: path.join(process.argv[2], n) }); }; return p; };
if (pw) test("หน้าเว็บ: แถบบนพอดีจอทุกขนาด ปุ่มครบ ออกจากเว็บไม่โดนตัด", async () => {
  const b = await pw.chromium.launch();
  try {
    pkg(RES, "Portkey_Status", "1.12.0"); const p = await openPage(b, { viewport: { width: 1366, height: 900 } }, "vpcubhai", "686868"); assert.deepStrictEqual(await p.locator(".menu button:visible b").allInnerTexts(), ["ค้นหาท่าและของ", "คำสั่งในเกม", "ประกาศ", "ใครทำอะไรล่าสุด"]); assert.deepStrictEqual(await p.locator(".st .mv button:visible b").allInnerTexts(), ["Update Script", "Update Database"]); assert.strictEqual(await p.textContent("#wut"), "Update Script"); assert.strictEqual(await p.locator("#co,#wc").count(), 0);
    const at = await p.evaluate(() => { const r = (q) => document.querySelector(q).getBoundingClientRect(); return [r(".mv").top - r(".act").bottom, Math.abs(r(".mv").right - r(".act").right)]; }); assert.ok(at[0] > 0 && at[0] < 60 && at[1] < 2, `ใต้ปุ่มรีเซิร์ฟ ชิดขวา: ${at}`);
    for (const w of [1920, 1641, 1640, 1536, 1440, 1401, 1400, 1366, 1280, 1101, 1100, 1024, 901, 900, 768, 390, 360]) {
      await p.setViewportSize({ width: w, height: 900 }); await sleep(120); const bad = await p.evaluate(() => { const r = (e) => e.getBoundingClientRect(), v = [...document.querySelectorAll("header button,header p,header h1,.st>*,.mv button,.act button")].filter((e) => r(e).width), out = v.filter((e) => r(e).right > innerWidth || r(e).left < 0 || e.scrollWidth > e.clientWidth + 1).map((e) => e.id || e.tagName);
        const top = [...document.querySelectorAll("header button,#me,h1")].filter((e) => r(e).width); for (const a of top) for (const c of top) if (a !== c && r(a).left < r(c).right - 1 && r(c).left < r(a).right - 1 && r(a).top < r(c).bottom - 1 && r(c).top < r(a).bottom - 1) out.push(`${a.id}x${c.id}`); if (document.documentElement.scrollWidth > innerWidth) out.push("scroll"); return out; });
      assert.deepStrictEqual(bad, [], `กว้าง ${w}`); if ([1920, 1366, 390].includes(w)) await p.shot(`web-top-${w}.png`);
    }
    assert.deepStrictEqual(p.errs, []);
  } finally { await b.close(); access({ view: "v", pow: "vp", cmd: "vc", full: "vpcu" }); }
});
if (pw) test("หน้าเว็บ: สถานะเครื่อง ข้อมูลจริงขึ้น · กราฟ ชี้ดูค่า · เด้งกี่โมง · เพิ่งเริ่ม / ปิดอยู่ ไม่พัง · มือถือ", async () => {
  const b = await pw.chromium.launch();
  try {
    const p = await openPage(b, { viewport: { width: 1366, height: 1130 } }, "v", "676767"), txt = () => p.innerText("#wz"), has = (re) => p.waitForFunction((r) => new RegExp(r).test(document.querySelector("#wz").innerText), re.source); await p.waitForFunction(() => /CPU \d+% · แรม [\d.]+ GB/.test(document.querySelector("#mc").textContent));
    await p.click("#mh"); await has(/ออนไลน์ [\d.]+%/); assert.match(await txt(), /ดิสก์ .*[\s\S]*เหลือ \d+ GB/); await p.click("#wz [data-close]");
    const now = Date.now(), M = 60000, mins = Array.from({ length: 60 }, (_, i) => [now - (60 - i) * M, i === 20 || i === 21 ? -1 : 15 + (i * 7) % 9, 2900 + i * 9, i < 5 ? -1 : 38 + (i * 5) % 11, i === 12 ? 1 : i === 35 ? 2 : 0, i === 12 ? 108 : i === 35 ? 367 : 0]), H = 3600e3;
    let data = { now, cpu: 18, ram: 3481, cores: 2, host: [31, 9420, 16384], disk: ["C:", 71, 120], slow: [0, 0], mins, moments: [[now - 30 * H, "on"], [now - 14 * H, "restart"], [now - 14 * H + M, "on"], [now - 7 * H, "crash"], [now - 7 * H + 2 * M, "on"], [now - 2 * H, "restart"], [now - 2 * H + M, "on"]] };
    await p.route("**/api/health", (r) => r.fulfill({ json: data })); await p.click("#mh"); await has(/ออนไลน์ 99\.7%/); await has(/รี \/ ปิดเซิร์ฟเอง 2 ครั้ง/); await has(/เซิร์ฟเด้งเอง 1 ครั้ง · \d\d:\d\d น\./); await has(/3 ครั้ง ใน 1 ชม\./); await has(/9\.2 \/ 16 GB/); await p.evaluate(() => document.activeElement.blur()); await p.shot("web-status.png");
    assert.strictEqual(await p.locator("#gs path").count(), 2); assert.strictEqual((await p.locator("#gu path").getAttribute("d")).split("M").length - 1, 2, "ช่วงไม่มีข้อมูล = เส้นขาด"); const q = await p.locator("#gs svg").boundingBox(); await p.mouse.move(q.x + q.width * (48 + (35 / 60) * 370) / 440, q.y + 60); await has(/ค้างนานสุด 367 มิลลิวินาที/); await p.shot("web-status-hover.png");
    await p.mouse.move(5, 5); await p.focus("#gu svg"); await p.keyboard.press("ArrowLeft"); assert.match(await p.innerText("#gu .tip"), /น\. · \d+%/);
    await p.setViewportSize({ width: 390, height: 844 }); await sleep(150); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= 390 && document.querySelector("#wz").scrollWidth <= document.querySelector("#wz").clientWidth)); await p.shot("web-status-phone.png");
    data = { now, cpu: -1, ram: -1, cores: 2, host: [-1, -1, -1], disk: ["", -1, -1], slow: [0, 0], mins: [], moments: [] }; await has(/เพิ่งเริ่มเก็บข้อมูล/); await has(/ไม่กระตุกเลย/); assert.ok(!/NaN|undefined|-1/.test(await txt())); assert.deepStrictEqual(p.errs, []);
  } finally { await b.close(); access({ view: "v", pow: "vp", cmd: "vc", full: "vpcu" }); }
});
if (pw) test("หน้าเว็บ: คำสั่งในเกม หมวด ค้นหา ผู้เล่นใช้ได้ คัดลอก · มือถือ", async () => {
  const b = await pw.chromium.launch();
  try {
    const p = await openPage(b, { viewport: { width: 1366, height: 900 } }, "vpcubhai", "656565"), n = () => p.locator("#kl .kr").count(); await p.click("#cb"); await p.waitForSelector("#kl .kr"); assert.ok(await n() >= 137); await p.evaluate(() => document.activeElement.blur()); await p.shot("web-commands.png");
    await p.click('#kw [data-w="p"]'); assert.strictEqual(await n(), 5); await p.click('#kw [data-w=""]'); await p.click("#kn button:nth-child(2)"); assert.strictEqual(await p.locator("#kl h3").count(), 1); await p.fill("#kq", "potioncheck"); assert.ok(await n() >= 1); await p.locator("#kl button").first().click(); await p.waitForFunction(() => /คัดลอกแล้ว/.test(document.querySelector("#kl").innerText)); assert.match(await p.evaluate(() => navigator.clipboard.readText()), /^\/potioncheck/);
    await p.fill("#kq", "ไม่มีหรอก"); assert.match(await p.innerText("#kl"), /ไม่เจอคำสั่ง/); await p.fill("#kq", "/discordcheck"); assert.strictEqual(await n(), 2); await p.fill("#kq", "");
    await p.setViewportSize({ width: 390, height: 844 }); await sleep(150); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= 390 && ["#wk", "#kl"].every((s) => document.querySelector(s).scrollWidth <= document.querySelector(s).clientWidth + 1))); await p.shot("web-commands-phone.png"); assert.deepStrictEqual(p.errs, []);
  } finally { await b.close(); access({ view: "v", pow: "vp", cmd: "vc", full: "vpcu" }); }
});

if (pw) test("หน้าเว็บ: ค้นหาท่าและของ · ยังไม่เข้า = ไม่เห็นรายชื่อ · ชื่อที่ยืนยันในเกมขึ้นเลย", async () => {
  fs.mkdirSync(f("data/Portkey_Emote"), { recursive: true }); fs.writeFileSync(f("data/Portkey_Emote/posenotes.json"), JSON.stringify({ [RDP]: { own: true, name: "อ่านเล่มโปรด", by: "ก", byId: "S", at: "x" } }, null, 2));
  const b = await pw.chromium.launch(), c = await b.newContext({ viewport: { width: 1366, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] }), p = await c.newPage(), errs = []; p.setDefaultTimeout(9000); p.on("pageerror", (e) => errs.push(e.message));
  const shot = async (q, n) => { if (process.argv[2]) await q.screenshot({ path: path.join(process.argv[2], n) }); };
  try {
    await p.goto(`http://localhost:${PORT}/finder.html`); await p.waitForSelector('#n a[href="/"]'); assert.strictEqual(await p.locator("#list li").count(), 0);
    code("737373", "full"); await p.goto(`http://localhost:${PORT}/`); await sleep(300); if (await p.isVisible("#pf")) await p.click("#sw"); await p.fill("#code", "737373"); await p.click("#lf button"); await p.waitForSelector("#fb"); await shot(p, "web-find-menu.png");
    const pop = c.waitForEvent("page"); await p.click("#fb"); const q = await pop; q.setDefaultTimeout(9000); q.on("pageerror", (e) => errs.push(e.message)); q.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
    await q.waitForFunction(() => /พบ [\d,]+ ท่า/.test(document.querySelector("#n").textContent)); assert.strictEqual(await q.locator("#list li").count(), 100);
    await q.fill("#q", "เล่มโปรด"); await q.waitForFunction(() => document.querySelectorAll("#list li").length === 1); assert.match(await q.innerText("#list li"), /อ่านเล่มโปรด[^]*มีของ/); await shot(q, "web-find.png");
    await q.locator("#list button").first().click(); await sleep(200); assert.strictEqual(await q.evaluate(() => navigator.clipboard.readText()), RDP);
    await q.click("#t1"); await q.fill("#q", "ตะกร้า"); await q.waitForFunction(() => /พบ [\d,]+ ชิ้น/.test(document.querySelector("#n").textContent)); assert.match(await q.innerText("#list li:first-child"), /basket/i); await shot(q, "web-find-props.png");
    await q.setViewportSize({ width: 390, height: 800 }); await sleep(150); assert.ok(await q.evaluate(() => document.documentElement.scrollWidth <= 390)); await shot(q, "web-find-phone.png"); assert.deepStrictEqual(errs, []);
  } finally { await b.close(); }
});

// ---- ข้อมูลผู้เล่น ----
const KEY = "0123456789ab", ACC = "0123456789abcdef0123456789abcdef", SID = "76561190000000001", person = (o = {}) => ({ acc: ACC, char: { id: "7", name: "ตัวละคร ก" }, rank: "", since: Date.now() - 5040e3, discord: "player_one", discordId: "100000000000000001", steam: SID, epic: "fedcba9876543210fedcba9876543210", ip: "203.0.113.7", warns: 1, warnAt: Date.now(), cash: [[12, "เกลเลียน"], [1450, "ซิกเกิ้ล"]], ...o });
const people = (o, steam = SID, k = KEY) => { write("web-people.txt", `ffffffffffff\t\t{"acc":"other"}\n${k}\t${steam}\t${JSON.stringify(person({ steam, ...o }))}\n`); write("web-live.json", JSON.stringify({ max: 32, next: "18:00", players: [{ n: "ผู้เล่น 1", h: "Ravenclaw", k }, { n: "ผู้เล่น 2", h: "Ravenclaw", k: "ffffffffffff" }, { n: "รุ่นเก่า", h: "" }] })); };
let steamHits = [], steamDown = false;
const steam = http.createServer((q, r) => { steamHits.push(q.url); if (steamDown) { r.statusCode = 503; return r.end(); } setTimeout(() => r.end(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><profile>\n\t<steamID64>${SID}</steamID64>\n\t<steamID><![CDATA[Player<b>"One" ก]]></steamID>\n${"x".repeat(60000)}`), 200); });
const steamUp = () => new Promise((ok) => (steam.listening ? ok() : steam.listen(18378, "127.0.0.1", ok)));
test("ข้อมูลผู้เล่น: ต้องมีสิทธิ์ i · ได้เฉพาะคนที่ขอ · ชื่อ Steam ถามครั้งเดียว ล่มก็ยังดูได้ · ไฟล์เก่าหรือปิดเซิร์ฟ = ไม่ให้", async () => {
  await steamUp(); access({ full: "vpcubahl", see: "vi" }); const no = await enter("full"), t = await enter("see"), ask = (k, c = t) => req("POST", "/api/player", { cookie: c, body: k }); people();
  assert.strictEqual((await ask(KEY, no)).code, 403); assert.strictEqual((await req("POST", "/api/player", { body: KEY })).code, 401); assert.strictEqual((await req("GET", "/api/player", { cookie: t })).code, 404);
  const a = await state(no), b = await state(t); assert.deepStrictEqual([a.info, b.info], [undefined, true]); assert.ok(!JSON.stringify([a, b]).includes(ACC) && !JSON.stringify([a, b]).includes("203.0.113.7"), "ข้อมูลส่วนตัวไม่อยู่ใน state"); fs.rmSync(path.join(RES, "Portkey_Status"), { recursive: true, force: true }); assert.strictEqual((await state(no)).web, ""); pkg(RES, "Portkey_Status", "1.10.0"); assert.strictEqual((await state(no)).web, "1.10.0");
  for (const k of ["", "x", "0123456789a", `${KEY}\n`.repeat(2), "ffffffffff00", ".*"]) assert.strictEqual((await ask(k)).code, 404, k);
  let r = await ask(KEY); assert.deepStrictEqual([r.code, r.j.p.acc, r.j.steam, r.j.wait], [200, ACC, "", true]); assert.ok(!r.t.includes('"other"'));
  for (let i = 0; i < 40 && r.j.wait; i++) { await sleep(50); r = await ask(KEY); } assert.strictEqual(r.j.steam, 'Player<b>"One" ก'); await ask(KEY); assert.deepStrictEqual(steamHits, [`/profiles/${SID}?xml=1`]);
  steamDown = true; people({}, "76561190000000002"); for (let i = 0; i < 40; i++) { r = await ask(KEY); if (!r.j.wait) break; await sleep(50); } assert.deepStrictEqual([r.j.steam, r.j.wait], ["", false]); await ask(KEY); assert.strictEqual(steamHits.length, 2, "ล่มแล้วไม่ถามรัว"); steamDown = false;
  people({}, ""); r = await ask(KEY); assert.deepStrictEqual([r.j.steam, r.j.wait], ["", false]);
  const old = new Date(Date.now() - 30000); fs.utimesSync(f("web-people.txt"), old, old); assert.strictEqual((await ask(KEY)).j.error, "gone"); people(); write("set-state", "off"); await sleep(250); assert.strictEqual((await ask(KEY)).code, 404); write("set-state", "on"); await sleep(250); assert.strictEqual((await ask(KEY)).code, 200); live();
});
if (pw) test("หน้าเว็บ: กดชื่อ → ข้อมูลผู้เล่น · IP ซ่อนก่อน · เงินขยับเอง · ออกเกม / ถอดสิทธิ์ · มือถือ", async () => {
  await steamUp(); pkg(RES, "Portkey_Status", "1.10.0"); const b = await pw.chromium.launch(), c = await b.newContext({ viewport: { width: 1366, height: 940 }, deviceScaleFactor: 2, permissions: ["clipboard-read", "clipboard-write"] }), p = await c.newPage(), errs = []; p.setDefaultTimeout(9000); p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => /Content Security/.test(m.text()) && errs.push(m.text()));
  const shot = async (n) => { if (process.argv[2]) await p.screenshot({ path: path.join(process.argv[2], n) }); }, val = (k) => p.locator("#wd div", { has: p.locator(`dt:text-is("${k}")`) }), see = (re) => p.waitForFunction(([s, fl]) => new RegExp(s, fl).test(document.querySelector("#wi").innerText), [re.source, re.flags]);
  try {
    access({ full: "vpcubhai" }); people(); code("727272", "full"); await p.goto(`http://localhost:${PORT}/`); await sleep(300); if (await p.isVisible("#pf")) await p.click("#sw"); await p.fill("#code", "727272"); await p.click("#lf button"); await p.waitForSelector("#mh"); await p.waitForFunction(() => /^เวอร์ชัน \d+\.\d+\.\d+$/.test(document.querySelector("#wv").textContent)); await sleep(300); await shot("web-player-0.png");
    await p.click('#ps [data-h="Ravenclaw"]'); assert.strictEqual(await p.locator("#wl button").count(), 2); await p.locator("#wt button").first().click(); assert.strictEqual(await p.locator("#wl div").count(), 1, "ไม่มีคีย์ = กดไม่ได้"); await shot("web-player-1.png");
    await p.locator("#wl button", { hasText: "ผู้เล่น 1" }).click(); await see(/Player<b>"One" ก/); await see(/เรเวนคลอ · ผู้เล่นทั่วไป · ออนไลน์มา 1 ชม\. 24 นาที/);
    assert.deepStrictEqual(await p.locator("#wd dt").allInnerTexts(), ["เลขบัญชีเกม", "ตัวละคร", "เงินในเกม", "ชื่อ Discord", "เลข Discord", "ชื่อ Steam", "เลข Steam", "เลข Epic", "เลข IP", "ประวัติเตือน"]); assert.match(await val("ตัวละคร").innerText(), /ตัวละคร ก \(เลข 7\)/); assert.match(await val("เงินในเกม").innerText(), /12 เกลเลียน · 1,450 ซิกเกิ้ล/);
    assert.ok(!(await p.innerText("#wi")).includes("203.0.113.7")); await shot("web-player-2.png"); await val("เลข IP").locator("button").click(); await see(/203\.0\.113\.7/); await val("เลข IP").locator("button").click(); assert.ok(!(await p.innerText("#wi")).includes("203.0.113.7"));
    await val("เลข Epic").locator("button").click(); await see(/คัดลอกแล้ว/); assert.strictEqual(await p.evaluate(() => navigator.clipboard.readText()), "fedcba9876543210fedcba9876543210");
    const pop = c.waitForEvent("page"); await val("ชื่อ Steam").locator("button").click(); const tab = await pop; await tab.close();
    people({ cash: [[13, "เกลเลียน"], [0, "ซิกเกิ้ล"]], epic: "", warns: 0 }); await see(/13 เกลเลียน · 0 ซิกเกิ้ล/); assert.match(await val("เลข Epic").innerText(), /ไม่มีข้อมูล$/); assert.ok(!(await val("เลข Epic").locator("button").isVisible())); await see(/ไม่เคยโดนเตือน/);
    await p.setViewportSize({ width: 390, height: 844 }); await sleep(300); console.log("phone", await p.evaluate(() => { const d = document.querySelector("#wi"); return [d.scrollHeight, d.clientHeight, d.scrollWidth, d.clientWidth]; })); assert.ok(await p.evaluate(() => { const d = document.querySelector("#wi"); return d.scrollWidth <= d.clientWidth && d.scrollHeight <= d.clientHeight + 1 && document.documentElement.scrollWidth <= 390; }), "มือถือเห็นครบ ไม่ต้องเลื่อน"); await shot("web-player-m.png"); await p.setViewportSize({ width: 1366, height: 940 });
    await p.click("#wi [data-close]"); await p.click("#wp [data-close]");
    people(); await sleep(1800); await p.click('#ps [data-h="Ravenclaw"]'); await p.locator("#wl button", { hasText: "ผู้เล่น 1" }).click(); await see(/fedcba/); people({}, SID, "aaaaaaaaaaaa"); await see(/ออกจากเซิร์ฟแล้ว/); await see(/fedcba/);
    access({ full: "vp" }); await p.waitForSelector("#wi", { state: "hidden" }); await p.waitForFunction(() => !document.querySelector("#wl button")); assert.ok(!(await p.content()).includes(ACC), "ปิดแล้วไม่ทิ้งข้อมูลไว้"); assert.deepStrictEqual(errs, []);
  } finally { await b.close(); live(); fs.rmSync(path.join(RES, "Portkey_Status"), { recursive: true, force: true }); access({ view: "v", pow: "vp", cmd: "vc", full: "vpcu" }); }
});

// ---- ปิงรายคน ----
test("ปิงรายคน: ต้องเข้าเว็บ · ขอจากเซิร์ฟเฉพาะตอนมีคนเปิด · หลายคนใช้ชุดเดียวกัน · เซิร์ฟปิด = ไม่ขอ", async () => {
  const t = await enter("full"), ask = async () => (await req("GET", "/api/pings", { cookie: t })), REQ = f("web-ping.request"), J = f("web-ping.json"); for (const x of [REQ, J]) fs.rmSync(x, { force: true });
  assert.strictEqual((await req("GET", "/api/pings")).code, 401); await state(t); assert.ok(!fs.existsSync(REQ), "แค่เปิดเว็บไม่ขอปิง");
  assert.deepStrictEqual((await ask()).j, { wait: true }); assert.ok(fs.existsSync(REQ)); fs.rmSync(REQ);
  const list = { at: Date.now(), list: [["", "ก", 40]] }; write("web-ping.json", JSON.stringify(list)); assert.deepStrictEqual([(await ask()).j, (await ask()).j], [list, list]); assert.ok(!fs.existsSync(REQ), "ของเพิ่งได้ ไม่ขอซ้ำ");
  const old = new Date(Date.now() - 9000); fs.utimesSync(J, old, old); assert.deepStrictEqual((await ask()).j, { wait: true }); assert.ok(fs.existsSync(REQ)); fs.rmSync(REQ);
  write("set-state", "off"); await sleep(250); assert.strictEqual((await ask()).code, 409); assert.ok(!fs.existsSync(REQ)); write("set-state", "on"); await sleep(250); fs.rmSync(J, { force: true });
});
if (pw) test("หน้าเว็บ: ปิงหลังชื่อ โหลดตอนเปิดหน้า · ปิดแล้วหยุดขอ · สี · ไม่ตกบรรทัด · มือถือ", async () => {
  const b = await pw.chromium.launch(), REQ = f("web-ping.request"); let ms = 42, game = null;
  try {
    const K = (i) => String(i).padStart(12, "0"), P = Array.from({ length: 24 }, (_, i) => ({ n: `ผู้เล่น ${i + 1}`, h: ["Gryffindor", "Slytherin", "Ravenclaw", "Hufflepuff"][i % 4], k: K(i) })); P[1].n = "ชื่อยาวมากจริงๆ ของผู้เล่นคนหนึ่ง"; delete P[2].k;
    const put = () => write("web-live.json", JSON.stringify({ max: 32, next: "18:00", players: P })); put(); for (const x of [REQ, f("web-ping.json")]) fs.rmSync(x, { force: true });
    const p = await openPage(b, { viewport: { width: 1366, height: 900 } }, "vpcubai", "717171"); let asks = 0; p.on("request", (r) => { if (/api\/pings/.test(r.url())) asks++; }); await sleep(1700); assert.ok(!asks && !fs.existsSync(REQ), "ยังไม่เปิดหน้า = ไม่ขอ");
    game = setInterval(() => { put(); if (!fs.existsSync(REQ)) return; fs.rmSync(REQ, { force: true }); write("web-ping.json", JSON.stringify({ at: Date.now(), list: P.slice(0, 23).map((x, i) => [x.k || "", x.n, [ms, 99, 100, 199, 200][i % 5]]) })); }, 400);
    await p.click("#ps .ho"); assert.match(await p.innerText("#wg"), /กำลังโหลด/); await p.click("#wt button:first-child"); await p.waitForFunction(() => document.querySelectorAll("#wl em").length === 23); assert.match(await p.innerText("#wg"), /โหลดเมื่อ \d\d:\d\d น\./);
    const got = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll("#wl em")].map((e) => [e.parentNode.querySelector("span").textContent, [e.textContent, e.className]]))); assert.deepStrictEqual([got["ผู้เล่น 1"], got["ผู้เล่น 3"], got["ผู้เล่น 4"], got["ผู้เล่น 5"]], [["42 ms", "pg"], ["100 ms", "py"], ["199 ms", "py"], ["200 ms", "px"]]); assert.ok(!got["ผู้เล่น 24"], "ไม่รู้ปิง = ไม่ใส่เลข");
    for (const [w, h] of [[1366, 900], [900, 800], [390, 844], [360, 640]]) { await p.setViewportSize({ width: w, height: h }); await sleep(120); const m = await p.evaluate(() => ({ side: document.querySelector("#wl").scrollWidth - document.querySelector("#wl").clientWidth, page: document.documentElement.scrollWidth - innerWidth, tall: Math.max(...[...document.querySelectorAll("#wl em")].map((e) => e.offsetHeight)) })); assert.ok(m.side <= 0 && m.page <= 0 && m.tall < 30, JSON.stringify([w, m])); if (process.argv[2] && (w === 1366 || w === 390)) await p.screenshot({ path: path.join(process.argv[2], `web-ping-${w}.png`) }); }
    await p.click("#wp [data-close]"); const was = asks; await sleep(1700); assert.strictEqual(asks, was, "ปิดหน้าแล้วไม่ขอต่อ");
    ms = 77; const old = new Date(Date.now() - 9000); fs.utimesSync(f("web-ping.json"), old, old); await p.click("#ps .ho"); await p.waitForFunction(() => /77 ms/.test(document.querySelector("#wl").textContent));
  } finally { clearInterval(game); await b.close(); for (const x of [REQ, f("web-ping.json")]) fs.rmSync(x, { force: true }); live(); }
});

(async () => {
  let n = 0;
  access({ view: "v", pow: "vp", cmd: "vc", full: "vpcu" }); write("web-codes.txt", ""); write("server.log", "");
  await up();
  for (const [name, fn] of tests.filter(([n]) => !process.env.ONLY || new RegExp(process.env.ONLY).test(n))) { try { await fn(); n++; console.log(`ok - ${name}`); } catch (e) { console.log(`FAIL - ${name}\n${e.stack}`); process.exitCode = 1; } }
  await down(); steam.close(); fs.rmSync(dir, { recursive: true, force: true });
  console.log(`${n}/${tests.length} passed`);
})();
