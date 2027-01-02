// เทสฝั่งเซิร์ฟ sixski-dance v1.5.0: node sixski-dance/test/server.test.js
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const SRC = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8");
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log("ok  ", name); } catch (e) { fail++; console.log("FAIL", name, "-", e.message); } };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || ""} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`); };
const ok = (v, m) => { if (!v) throw new Error(m || "expected true"); };

function world(opt = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "dance-"));
  const resDir = path.join(tmp, "resources", "sixski-dance"); fs.mkdirSync(path.join(resDir, "ui", "songs"), { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  if (!opt.noSong) fs.writeFileSync(path.join(resDir, "ui", "songs", "legasu.mp3"), "x");
  if (opt.march) for (const f of ["march-legasu-f.mp3", "march-legasu-m.mp3"]) fs.writeFileSync(path.join(resDir, "ui", "songs", f), "x");
  if (opt.extraFile) fs.writeFileSync(path.join(resDir, "ui", "songs", opt.extraFile), "x");
  if (opt.settings) { const dd = path.join(tmp, "data", "sixski-dance"); fs.mkdirSync(dd, { recursive: true }); fs.writeFileSync(path.join(dd, "settings.json"), JSON.stringify(opt.settings)); }
  if (opt.scores) { const dd = path.join(tmp, "data", "sixski-dance"); fs.mkdirSync(dd, { recursive: true }); fs.writeFileSync(path.join(dd, "scores.json"), JSON.stringify(opt.scores)); }
  const handlers = {}, client = {}, logs = [], timers = [], chat = [];
  let clock = 1_000_000;
  const players = [];
  const mkP = (id, name, x = 0) => { const out = []; const p = { id, nickname: name, accountId: "a" + id, location: () => ({ x: x * 100, y: 0, z: 0, areaId: "Overland" }), emit: (e, d) => out.push([e, JSON.parse(d)]), sendChat: (m) => chat.push([id, m]) }; p.out = out; players.push(p); return p; };
  const ctx = {
    require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"),
    console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => logs.push("W " + a.join(" ")), error: (...a) => logs.push("E " + a.join(" ")) },
    setInterval: () => 0, clearInterval: () => {}, setTimeout: (f, ms) => { timers.push({ f, at: clock + (ms || 0) }); return timers.length; }, clearTimeout: () => {},
    Date: { now: () => clock }, Math, JSON,
    Events: { on: (n, f) => { (handlers[n] = handlers[n] || []).push(f); }, onClient: (n, f) => { client[n] = f; } },
    Exports: { get: (r) => (r === "sixski-admin" ? { registerPage(d) { ctx.page = d; }, registerPerms() {}, can: () => true, log() {}, refreshPage() {} } : null), register() {} },
    PlayerManager: { getAll: () => players },
  };
  vm.runInNewContext(SRC, ctx, { filename: "main.js" });
  const act = (p, d) => client["pkdance:act"](p, JSON.stringify(d));
  const res = (p, r, v) => client["pkdance:res"](p, JSON.stringify({ r, res: v }));
  const last = (p, ev) => p.out.filter((e) => e[0] === ev).map((e) => e[1]).pop();
  const notes = (p) => p.out.filter((e) => e[0] === "pkdance:notify").map((e) => e[1].msg);
  const advance = (ms) => { clock += ms; for (;;) { const due = timers.filter((x) => x.at <= clock); if (!due.length) break; for (const x of due) { timers.splice(timers.indexOf(x), 1); x.f(); } } };
  const chatCmd = (p, c) => (handlers.chatCommand || []).forEach((f) => f(p, "/" + c, c));
  const admin = (p, type, d) => ctx.page.act(p, type, d || {});
  const pageState = (p) => ctx.page.state(p);
  advance(2100); // startUp
  return { ctx, client, logs, chat, mkP, act, res, last, notes, advance, chatCmd, admin, pageState, tmp, now: () => clock };
}
function room3(w) {
  const a = w.mkP(1, "A"), b = w.mkP(2, "B", 5), c = w.mkP(3, "C", 10);
  w.act(a, { type: "create" });
  w.act(a, { type: "invite", id: 2 }); w.act(b, { type: "accept" });
  w.act(a, { type: "invite", id: 3 }); w.act(c, { type: "accept" });
  return { a, b, c };
}
// เพลงเริ่มต้น: 120 BPM · รอบแรก 10.525 วิ · หนึ่งรอบ 4 วิ · กดที่ +3.5 วิ
const HIT0 = 10.525 + 3.5;

t("legasu: 19 rounds, last hit before outro (88.6 s)", () => {
  const w = world(); const st = w.pageState(w.mkP(9, "Admin"));
  eq(st.songs[0].rounds, 19); ok(10.525 + 18 * 4 + 3.5 <= 88.6);
});
t("create room → host, song preselected", () => {
  const w = world(); const a = w.mkP(1, "A"); w.act(a, { type: "create" });
  const s = w.last(a, "pkdance:win"); eq(s.room.isHost, true); eq(s.room.song, "legasu"); eq(s.songs.length, 1);
});
t("invite only nearby list; accept joins; room full blocks", () => {
  const w = world(); const { a } = room3(w);
  eq(w.last(a, "pkdance:state").room.members.length, 3);
  w.admin(a, "settings", { maxRoom: 3 });
  const d = w.mkP(4, "D", 2); w.act(a, { type: "invite", id: 4 });
  ok(w.notes(a).some((m) => /ห้องเต็ม/.test(m)), w.notes(a).join("|"));
});
t("only host can start / pick song / invite", () => {
  const w = world(); const { b } = room3(w);
  w.act(b, { type: "start" }); ok(w.notes(b).some((m) => /เฉพาะหัวห้อง/.test(m)));
});
t("start sends begin to all with same arrows and moves", () => {
  const w = world(); const { a, b, c } = room3(w);
  w.act(a, { type: "start", yaw: 90 });
  const ba = w.last(a, "pkdance:begin"), bb = w.last(b, "pkdance:begin"), bc = w.last(c, "pkdance:begin");
  ok(ba && bb && bc, "everyone got begin"); eq(ba.seqs, bb.seqs); eq(ba.cycle, bc.cycle); eq(ba.rounds, 19); eq(ba.song.src, "songs/legasu.mp3");
  eq(ba.seqs[0].length, 4); eq(ba.seqs[18].length, 8);
});
t("early result is ignored (anti-cheat)", () => {
  const w = world(); const { a } = room3(w); w.act(a, { type: "start" });
  w.res(a, 5, "pf"); // ยังไม่ถึงรอบ 5
  eq(w.last(a, "pkdance:board"), undefined, "no board update");
  ok(w.logs.some((l) => /early result ignored/.test(l)), w.logs.join("\n"));
});
t("scoring: PF 10 with combo bonus 5%, miss resets combo", () => {
  const w = world(); const { a, b } = room3(w); w.act(a, { type: "start" });
  w.advance(4000 + HIT0 * 1000); w.res(a, 0, "pf"); w.res(b, 0, "gd");
  w.advance(4000); w.res(a, 1, "pf"); w.res(b, 1, "ms");
  const bd = w.last(a, "pkdance:board"), A = bd.find((x) => x.name === "A"), B = bd.find((x) => x.name === "B");
  eq(A.score, Math.round(10 * 1.05) + Math.round(10 * 1.1)); eq(A.combo, 2);
  eq(B.score, Math.round(4 * 1.05)); eq(B.combo, 0); eq(B.missed, true);
  eq(bd[0].name, "A", "sorted by score");
});
t("duplicate result for same round ignored", () => {
  const w = world(); const { a } = room3(w); w.act(a, { type: "start" });
  w.advance(4000 + HIT0 * 1000); w.res(a, 0, "pf"); w.res(a, 0, "pf");
  eq(w.last(a, "pkdance:board").find((x) => x.name === "A").score, 11);
});
t("song end → totals saved per character, rank works, room back to lobby", () => {
  const w = world(); const { a, b, c } = room3(w); w.act(a, { type: "start" });
  w.advance(4000 + HIT0 * 1000); w.res(a, 0, "pf"); w.res(b, 0, "gr");
  w.advance(100000);
  const e = w.last(a, "pkdance:end"); ok(e, "end sent"); eq(e.board[0].name, "A"); eq(e.mine.score, 11); eq(e.place, 1); eq(e.mine.cnt.ms, 18);
  eq(w.last(c, "pkdance:end").mine.score, 0);
  eq(w.last(a, "pkdance:state").room.state, "lobby");
  w.client["pkdance:rank"](b); const r = w.last(b, "pkdance:rank");
  eq(r.top.map((x) => x.name), ["A", "B"]); eq(r.me.place, 2); ok(r.top[1].me);
  w.advance(2000);
  const saved = JSON.parse(fs.readFileSync(path.join(w.tmp, "data", "sixski-dance", "scores.json"), "utf8"));
  eq(saved.a1.total, 11); eq(saved.a1.best.legasu, 11);
});
t("total accumulates across songs", () => {
  const w = world({ scores: { a1: { name: "A", total: 100, plays: 3, best: {} } } }); const { a } = room3(w); w.act(a, { type: "start" });
  w.advance(4000 + HIT0 * 1000); w.res(a, 0, "pf"); w.advance(100000);
  eq(w.last(a, "pkdance:end").mine.total, 111);
});
t("leaver mid-song gets no score; host leaving passes host", () => {
  const w = world(); const { a, b } = room3(w); w.act(a, { type: "start" });
  w.advance(4000 + HIT0 * 1000); w.res(a, 0, "pf");
  w.act(a, { type: "leave" });
  ok(w.last(a, "pkdance:stop"), "leaver told to stop");
  eq(w.last(b, "pkdance:state").room.isHost, true);
  w.advance(100000);
  eq(w.last(b, "pkdance:end").board.map((x) => x.name), ["B", "C"]);
});
t("leave removes from room", () => {
  const w = world(); const { a, b } = room3(w);
  w.act(b, { type: "leave" }); eq(w.last(a, "pkdance:state").room.members.length, 2);
});
t("no song file → start refused with message", () => {
  const w = world({ noSong: true }); const a = w.mkP(1, "A"); w.act(a, { type: "create" }); w.act(a, { type: "start" });
  ok(w.notes(a).some((m) => /ยังไม่มีเพลง/.test(m)), w.notes(a).join("|"));
  ok(w.logs.some((l) => /song file missing/.test(l)));
});
t("admin: new mp3 shows up, add + set BPM/times, rounds recomputed", () => {
  const w = world({ extraFile: "Waltz Night.mp3" }); const ad = w.mkP(9, "Admin");
  eq(w.pageState(ad).files, ["Waltz Night.mp3"]);
  w.admin(ad, "songAdd", { file: "Waltz Night.mp3" });
  const s = w.pageState(ad).songs.find((x) => x.file === "Waltz Night.mp3"); ok(s);
  const r = w.admin(ad, "songSet", { id: s.id, bpm: 90, start: 8, beatEnd: 100, end: 110 });
  ok(/รอบ/.test(r), r);
  eq(w.pageState(ad).songs.find((x) => x.id === s.id).rounds, Math.floor((100 - 8 - 7 * (60 / 90)) / (8 * 60 / 90)) + 1);
  ok(w.admin(ad, "songSet", { id: s.id, bpm: 999 }).error);
});
t("admin: moves add/rename/up/delete, try sends clip to admin only", () => {
  const w = world(); const ad = w.mkP(9, "Admin");
  const n = w.pageState(ad).moves.length;
  ok(w.admin(ad, "moveAdd", { clip: "bad" }).error);
  w.admin(ad, "moveAdd", { clip: "/Game/X/Y_anm.Y_anm", name: "หมุน" }); eq(w.pageState(ad).moves.length, n + 1);
  w.admin(ad, "moveUp", { i: n }); eq(w.pageState(ad).moves[n - 1].name, "หมุน");
  w.admin(ad, "moveDel", { i: n - 1 }); eq(w.pageState(ad).moves.length, n);
  w.admin(ad, "tryClip", { clip: "/Game/X/Y_anm.Y_anm" }); eq(w.last(ad, "pkdance:try").clip, "/Game/X/Y_anm.Y_anm");
});
t("admin: settings change points + rank key pushed to players", () => {
  const w = world(); const a = w.mkP(1, "A"); const ad = w.mkP(9, "Admin");
  w.admin(ad, "settings", { pts_pf: 20, rankKey: "K" });
  eq(w.pageState(ad).settings.pts.pf, 20); eq(w.last(a, "pkdance:state").cfg.rankKey, "k");
});
t("admin: clear one player's score and all", () => {
  const w = world({ scores: { a1: { name: "A", total: 50 }, a2: { name: "B", total: 30 } } }); const ad = w.mkP(9, "Admin");
  eq(w.pageState(ad).rank.length, 2);
  w.admin(ad, "scoreDel", { acc: "a1" }); eq(w.pageState(ad).rank.map((x) => x.name), ["B"]);
  w.admin(ad, "scoreReset"); eq(w.pageState(ad).rank.length, 0);
});
t("/checkdance reports in English", () => {
  const w = world(); const a = w.mkP(1, "A"); w.chatCmd(a, "checkdance");
  ok(w.chat.some(([, m]) => /sixski-dance v1\.4\.1/.test(m)) && w.chat.some(([, m]) => /OK - ร่ายมนตร์เลกาซู/.test(m)), w.chat.map((x) => x[1]).join("\n"));
});
t("/dance opens the room window", () => { const w = world(); const a = w.mkP(1, "A"); w.chatCmd(a, "dance"); ok(w.last(a, "pkdance:win")); });

// ---- v1.1.0 ท่าเต้น ----
const OLD = "/Game/Animation/Human/Stations/Standing/";
const oldDefault = ["v01", "v02", "v03", "v04", "K", "v05", "v06", "S", "v07", "v08"].map((k) => ({ name: "x", clip: k === "K" ? "/Game/Animation/Human/Ghosts/Stations/Silver/Katherine_Sanctuary/KATH_STN_STND_Dance_anm.KATH_STN_STND_Dance_anm" : k === "S" ? "/Game/Animation/Human/Hu_Rct_Spell_Dance_v01_anm.Hu_Rct_Spell_Dance_v01_anm" : `${OLD}HU_STN_STND_FS_DancingShoes_${k}_anm.HU_STN_STND_FS_DancingShoes_${k}_anm` }));
const V11 = ["Hu_Rct_Spell_Dance_anm", "WorldEvents/Lets_Just_Stay_Here/GhostF_WEA_Stand_Dance_anm", "Stations/Standing/HUF_STN_STND_FS_Cheering_Medium_HandsUp_v01_anm", "Stations/Silver/Hamlets/HU_STN_STND_FS_DancingShoes_v01_anm", "Stations/Standing/HUF_STN_STND_FS_Cheering_Low_Clap_v01_anm", "Hu_Rct_Spell_Dance_v01_anm", "WorldEvents/Lets_Just_Stay_Here/GhostM_WEA_Stand_Dance_anm", "Stations/Standing/HUM_STN_STND_FS_Cheering_High_HandsSide_v01_anm", "Ghosts/Stations/Silver/Katherine_Sanctuary/KATH_STN_STND_Dance_anm", "DarkWizard/DW_Cmbt_Celebrate_Kill_01_anm", "Stations/Silver/Hamlets/HU_STN_STND_FS_DancingShoes_v03_anm", "WorldEvents/Fireworks/Hu_WE_Fireworks_Crowd_01_Celebrate_anm"].map((p) => ({ name: "x", rate: 1.4, clip: `/Game/Animation/Human/${p}.${p.split("/").pop()}` }));
t("default moves: เต้นรำ, สเต็ป 2/4/6, speed 1, no ghost", () => {
  const w = world(); const st = w.pageState(w.mkP(1, "A"));
  eq(st.moves.map((m) => m.name), ["เต้นรำ", "เต้นสเต็ป 2", "เต้นสเต็ป 4", "เต้นสเต็ป 6"]);
  ok(st.moves.every((m) => m.rate === 1 && m.clip.split("/").pop().split(".")[0] === m.clip.split(".").pop()), "rate/path");
  ok(/KATH_STN_STND_Dance/.test(st.moves[0].clip) && ["v02", "v04", "v06"].every((v, i) => st.moves[i + 1].clip.includes(`Silver/Hamlets/HU_STN_STND_FS_DancingShoes_${v}_anm`)), "clips");
  ok(!st.moves.some((m) => /Ghost[FM]_/.test(m.clip)), "no ghost dance");
});
t("old saved v1.0.0 / v1.1.0 default lists are replaced by new set", () => {
  for (const moves of [oldDefault, V11]) { const st = world({ settings: { moves } }).pageState({ id: 1, accountId: "a1", nickname: "A", emit() {} }); eq(st.moves.length, 4); eq(st.moves[0].name, "เต้นรำ"); }
});
t("edited move list keeps moves, fixes DancingShoes path, logs it", () => {
  const w = world({ settings: { moves: [oldDefault[0], { name: "mine", clip: "/Game/A/B_anm.B_anm", rate: 9 }] } }); const st = w.pageState(w.mkP(1, "A"));
  eq(st.moves.length, 2); ok(st.moves[0].clip.includes("/Stations/Silver/Hamlets/HU_STN_STND_FS_DancingShoes_v01"), st.moves[0].clip); eq(st.moves[1].rate, 2.5);
  ok(w.logs.some((l) => /fixed 1 dance move path/.test(l)), w.logs.join("\n"));
});
t("begin sends one move cycle (not per round), no yaw", () => {
  const w = world(); const a = w.mkP(1, "A"); w.act(a, { type: "create" }); w.act(a, { type: "start", yaw: 12 });
  const b = w.last(a, "pkdance:begin"); eq(b.cycle.map((m) => m.name), ["เต้นรำ", "เต้นสเต็ป 2", "เต้นสเต็ป 4", "เต้นสเต็ป 6"]); eq(b.cycle[1].rate, 1); eq("yaw" in b, false); eq("clips" in b, false);
});
t("admin moveRate / moveReset / tryClip rate", () => {
  const w = world(); const a = w.mkP(1, "A");
  w.admin(a, "moveRate", { i: 0, rate: 1.7 }); eq(w.pageState(a).moves[0].rate, 1.7);
  ok(/0\.5/.test(String(w.admin(a, "moveRate", { i: 0, rate: 9 }) && JSON.stringify(w.admin(a, "moveRate", { i: 0, rate: 9 })))), "range error");
  w.admin(a, "moveDel", { i: 0 }); eq(w.pageState(a).moves.length, 3); w.admin(a, "moveReset", {}); eq(w.pageState(a).moves.length, 4);
  w.admin(a, "tryClip", { clip: OLD + "HU_STN_STND_FS_DancingShoes_v02_anm.HU_STN_STND_FS_DancingShoes_v02_anm", rate: 1.4 });
  const tr = w.last(a, "pkdance:try"); eq(tr.rate, 1.4); ok(tr.clip.includes("Silver/Hamlets"), "try fixes path");
});
t("invite: target gets invited+state with invite card and a chat line; decline/accept tell inviter in chat", () => {
  const w = world(); const a = w.mkP(1, "A"), b = w.mkP(2, "B", 1), c = w.mkP(3, "C", 1);
  w.act(a, { type: "create" }); w.act(a, { type: "invite", id: 2 });
  const inv = w.last(b, "pkdance:invited"); eq(inv.from, "A"); eq(inv.state.invite.from, "A"); ok(inv.sec > 0);
  ok(w.chat.some(([id, m]) => id === 2 && /A invited you to dance - type \/dance/.test(m)), JSON.stringify(w.chat));
  w.act(b, { type: "decline" }); ok(w.chat.some(([id, m]) => id === 1 && /B declined your dance invite/.test(m)));
  w.act(a, { type: "invite", id: 2 }); w.act(b, { type: "accept" }); ok(w.chat.some(([id, m]) => id === 1 && /B joined your dance room/.test(m)));
});
// ---- v1.4.0 เพลงที่มากับระบบ ----
const LEG = { id: "legasu", file: "legasu.mp3", name: "ชื่อที่แก้เอง", bpm: 120, phase: 0.025, start: 10.525, beatEnd: 88.6, end: 95.5 };
const readSet = (w) => JSON.parse(fs.readFileSync(path.join(w.tmp, "data", "sixski-dance", "settings.json"), "utf8"));
t("bundled songs: fresh server has 3 songs, legasu still first, right rounds", () => {
  const w = world({ march: true }); const a = w.mkP(1, "A"); w.act(a, { type: "create" });
  const s = w.last(a, "pkdance:win"); eq(s.room.song, "legasu"); eq(s.songs.map((x) => x.name), ["ร่ายมนตร์เลกาซู", "มาร์ชเลกาซู (หญิง)", "มาร์ชเลกาซู (ชาย)"]);
  eq(w.pageState(a).songs.map((x) => x.rounds), [19, 58, 54]); eq(w.pageState(a).files, []);
  ok(w.logs.some((l) => /v1\.4\.1 ready · 3 songs/.test(l)), w.logs.join("\n"));
});
t("bundled songs: existing settings keep edits, songs added once and saved", () => {
  const w = world({ march: true, settings: { songs: [LEG], maxRoom: 5 }, scores: { a1: { name: "A", total: 70, plays: 1, best: { legasu: 70 } } } }); w.advance(2000);
  const j = readSet(w); eq(j.songs.map((x) => x.id), ["legasu", "march-legasu-f", "march-legasu-m"]); eq(j.songs[0].name, "ชื่อที่แก้เอง"); eq(j.maxRoom, 5); eq(j.bundled.length, 2);
  eq(w.pageState(w.mkP(1, "A")).rank[0].total, 70);
});
t("bundled songs: deleted by admin stays deleted after restart; edits kept", () => {
  const w = world({ march: true }); const ad = w.mkP(9, "Admin"); w.admin(ad, "songDel", { id: "march-legasu-m" }); w.admin(ad, "songSet", { id: "march-legasu-f", name: "X" }); w.advance(3000);
  const w2 = world({ march: true, settings: readSet(w) }); eq(w2.pageState(w2.mkP(1, "A")).songs.map((x) => x.name), ["ร่ายมนตร์เลกาซู", "X"]);
  ok(!w2.logs.some((l) => /bundled/.test(l)));
});
t("march: host picks it, plays 58 rounds to the end, last round scores, best saved", () => {
  const w = world({ march: true }); const { a, b } = room3(w); w.act(a, { type: "song", id: "march-legasu-f" }); w.act(a, { type: "start" });
  const g = w.last(b, "pkdance:begin"); eq(g.rounds, 58); eq(g.song.src, "songs/march-legasu-f.mp3"); eq(g.seqs[57].length, 8);
  const beat = 60 / 136; w.advance(4000 + (9.247 + 57 * 8 * beat + 7 * beat) * 1000); w.res(a, 57, "pf"); eq(w.last(a, "pkdance:board").find((x) => x.name === "A").score, 11);
  eq(w.last(a, "pkdance:end"), undefined); w.advance(20000); eq(w.last(a, "pkdance:end").mine.cnt.ms, 57);
  eq(w.last(a, "pkdance:state").room.state, "lobby");
});
t("bundled song files are in the repo and times fit inside the mp3", () => {
  for (const [f, end] of [["march-legasu-f.mp3", 222.5], ["march-legasu-m.mp3", 213]]) { const n = fs.statSync(path.join(__dirname, "..", "ui", "songs", f)).size; ok(n * 8 / 96000 >= end && n < 3e6, `${f} ${n}`);
    let h = fs.readFileSync(path.join(__dirname, "..", "ui", "songs", f)); if (h.toString("latin1", 0, 3) === "ID3") h = h.subarray(10 + ((h[6] << 21) | (h[7] << 14) | (h[8] << 7) | h[9])); ok(h[0] === 0xff && (h[1] & 0xfe) === 0xfa && ((h[2] >> 2) & 3) === 0, "MPEG1 layer3 44.1 kHz"); }
});
t("v1.4.1 retimes songs still on v1.4.0 numbers, once, keeps names; admin-edited times untouched", () => {
  const f = { id: "march-legasu-f", file: "march-legasu-f.mp3", name: "ชื่อใหม่", bpm: 136, phase: 0.381, start: 9.205, beatEnd: 213.91, end: 222.5 }, m = { id: "march-legasu-m", file: "march-legasu-m.mp3", name: "M", bpm: 133, phase: 0.228, start: 9.4, beatEnd: 204.14, end: 213 };
  const w = world({ march: true, settings: { songs: [LEG, f, m], bundled: ["march-legasu-f", "march-legasu-m"] } }); w.advance(2000); const j = readSet(w);
  eq(j.songs.length, 3); eq([j.songs[1].name, j.songs[1].phase, j.songs[1].start, j.songs[1].beatEnd], ["ชื่อใหม่", 0.423, 9.247, 213.95]); eq(j.songs[2], m); eq(j.songs[0], LEG);
  ok(w.logs.some((l) => /updated timing of 1 bundled/.test(l))); eq(w.pageState(w.mkP(1, "A")).songs.map((x) => x.rounds), [19, 58, 54]);
  ok(!world({ march: true, settings: j }).logs.some((l) => /updated timing/.test(l)));
});
console.log(`${pass}/${pass + fail} passed`); if (fail) process.exit(1);
