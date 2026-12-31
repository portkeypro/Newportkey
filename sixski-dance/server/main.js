// =====================================================================
// sixski-dance (ฝั่งเซิร์ฟเวอร์)  v1.4.1 — 💃 ห้องเต้นตามจังหวะ
// - /dance เปิดหน้าต่างห้อง · สร้างห้อง · หัวห้อง 👑 ชวนคนใกล้ ๆ (สูงสุด 8 คน แอดมินตั้งได้) · หัวห้องเลือกเพลงและกดเริ่ม
// - เริ่มพร้อมกันทั้งห้อง นับ 3 2 1 · แต่ละรอบ (2 ห้อง × 4 จังหวะ) กดลูกศรตามลำดับ แล้วกด Space ตรง "4" ตัวที่สอง
// - กดโดน = ทุกคนที่โดนเต้นท่าเดียวกัน (ท่าของเกม เรียงตามที่แอดมินตั้ง) · พลาด = ยืนนิ่งรอบนั้น · คอมโบต่อเนื่อง
// - ท่อนขึ้น / ท่อนจบที่ลากยาวไม่มีรอบกด · จบเพลงทุกคนเล่นท่าจบพร้อมกัน แล้วขึ้นสรุปอันดับในห้อง
// - ปุ่ม U: อันดับคะแนนสะสมของทั้งเซิร์ฟ (ไม่มีรางวัล มีแค่อันดับ) · คะแนนผูกกับตัวละคร (accountId)
// - ผู้เล่นตัดสินจังหวะในเครื่องตัวเอง (ตามเสียงที่ได้ยิน) · เซิร์ฟคิดคะแนนเอง + ตรวจว่ารอบนั้นถึงเวลาจริง
// ข้อมูลอยู่ที่ data\sixski-dance\ (settings.json · scores.json)
// =====================================================================
const fs = require("fs");
const path = require("path");

const RES = "sixski-dance";
const VERSION = "1.4.1";
const HOST = "sixski-admin";
const PAGE_ID = "dance";

// ---------------------------------------------------------------------
// ไฟล์ข้อมูล
// ---------------------------------------------------------------------
function findResDir() {
  const tries = [];
  try { if (typeof __dirname === "string") tries.push(path.resolve(__dirname, "..")); } catch { /* ไม่มี */ }
  tries.push(path.join(process.cwd(), "resources", RES));
  for (const d of tries) if (fs.existsSync(path.join(d, "package.json"))) return d;
  return tries[tries.length - 1];
}
const RES_DIR = findResDir();
const DATA_DIR = path.join(path.resolve(RES_DIR, "..", ".."), "data", RES);
const SONG_DIR = path.join(RES_DIR, "ui", "songs");
function readJson(file, fallback) { try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); } catch { return fallback; } }
function writeJson(file, v) { fs.mkdirSync(path.dirname(file), { recursive: true }); const t = file + ".tmp"; fs.writeFileSync(t, JSON.stringify(v, null, 2)); fs.renameSync(t, file); }
const FILES = { settings: path.join(DATA_DIR, "settings.json"), scores: path.join(DATA_DIR, "scores.json") };

const H = "/Game/Animation/Human/";
const clipOf = (p) => { const n = p.split("/").pop(); return `${H}${p}.${n}`; };
// v1.2.0 ท่าเต้นสบาย ๆ ต่อเนื่อง 4 ท่า · กดติดเต้นท่าเดิมต่อ · พลาดหยุด แล้วกดติดครั้งถัดไปเริ่มท่าถัดไป
// rate = ความเร็วท่า (1 = ปกติของเกม)
const DEFAULT_MOVES = [
  ["เต้นรำ", "Ghosts/Stations/Silver/Katherine_Sanctuary/KATH_STN_STND_Dance_anm", 1],
  ["เต้นสเต็ป 2", "Stations/Silver/Hamlets/HU_STN_STND_FS_DancingShoes_v02_anm", 1],
  ["เต้นสเต็ป 4", "Stations/Silver/Hamlets/HU_STN_STND_FS_DancingShoes_v04_anm", 1],
  ["เต้นสเต็ป 6", "Stations/Silver/Hamlets/HU_STN_STND_FS_DancingShoes_v06_anm", 1],
].map(([name, p, rate]) => ({ name, clip: clipOf(p), rate }));
// ชุดท่าตั้งต้นของ v1.1.0 (ถ้าเซิร์ฟยังใช้ชุดนี้ เปลี่ยนเป็นชุดใหม่ให้เอง)
const V11_TAILS = ["Hu_Rct_Spell_Dance_anm", "GhostF_WEA_Stand_Dance_anm", "Cheering_Medium_HandsUp_v01_anm", "DancingShoes_v01_anm", "Cheering_Low_Clap_v01_anm", "Hu_Rct_Spell_Dance_v01_anm", "GhostM_WEA_Stand_Dance_anm", "Cheering_High_HandsSide_v01_anm", "KATH_STN_STND_Dance_anm", "DW_Cmbt_Celebrate_Kill_01_anm", "DancingShoes_v03_anm", "Fireworks_Crowd_01_Celebrate_anm"];
const isV11Default = (moves) => Array.isArray(moves) && moves.length === V11_TAILS.length && moves.every((m, i) => String(m && m.clip || "").split(".")[0].endsWith(V11_TAILS[i]));
const RATE_MIN = 0.5, RATE_MAX = 2.5, RATE_DEF = 1;
const cleanRate = (v) => { const n = Number(v); return Number.isFinite(n) ? Math.round(Math.min(RATE_MAX, Math.max(RATE_MIN, n)) * 10) / 10 : RATE_DEF; };
// v1.0.0 ใส่ที่อยู่ "เต้นสเต็ป" ผิดโฟลเดอร์ (Stations/Standing) ท่าจึงไม่เล่น · แก้ให้เองตอนโหลด
const fixClip = (c) => String(c || "").replace("/Stations/Standing/HU_STN_STND_FS_DancingShoes_", "/Stations/Silver/Hamlets/HU_STN_STND_FS_DancingShoes_");
const OLD_DEFAULT_CLIPS = ["v01", "v02", "v03", "v04", "KATH", "v05", "v06", "Spell", "v07", "v08"];
function isOldDefault(moves) {
  if (!Array.isArray(moves) || moves.length !== OLD_DEFAULT_CLIPS.length) return false;
  return moves.every((m, i) => { const c = String(m && m.clip || ""), k = OLD_DEFAULT_CLIPS[i];
    return k === "KATH" ? c.includes("KATH_STN_STND_Dance") : k === "Spell" ? c.includes("Hu_Rct_Spell_Dance_v01") : c.includes(`DancingShoes_${k}`); });
}
const DEFAULT_SETTINGS = {
  maxRoom: 8,         // คนต่อห้อง (2–16)
  nearM: 30,          // รายชื่อ "คนใกล้ ๆ" ให้ชวน
  inviteSec: 30,      // ตอบคำชวนภายในกี่วินาที
  rankKey: "u",       // ปุ่มเปิดอันดับทั้งเซิร์ฟ
  roomKey: "",        // ปุ่มเปิดหน้าต่างห้อง (ว่าง = ใช้ /dance อย่างเดียว)
  pts: { pf: 10, gr: 7, gd: 4 },
  comboStep: 5,       // คอมโบเพิ่มคะแนนกี่ % ต่อครั้ง
  comboMax: 20,       // คอมโบสูงสุดที่ยังเพิ่มคะแนน
  win: { pf: 80, gr: 150, gd: 250 }, // ms ห่างจากจังหวะ
  moveOrder: "order", // order = เรียงตามรายการ · shuffle = สุ่มทุกเพลง
  moves: DEFAULT_MOVES,
  endClip: "/Game/Animation/Human/Stations/Standing/HU_Stn_Stnd_FreeStanding_DragonFight_Cheer_2hands_v01_anm.HU_Stn_Stnd_FreeStanding_DragonFight_Cheer_2hands_v01_anm",
  volume: 80,
  songs: [{ id: "legasu", file: "legasu.mp3", name: "ร่ายมนตร์เลกาซู", bpm: 120, phase: 0.025, start: 10.525, beatEnd: 88.6, end: 95.5 }],
};
// v1.4.0 เพลงที่มากับระบบ: เพิ่มเข้ารายการให้เองครั้งเดียว (จำใน settings.bundled) · แอดมินลบหรือแก้แล้วไม่ใส่กลับ
// ไฟล์เพลงปรับความเร็วให้คงที่แล้ว ค่าเวลาจึงใช้กับไฟล์ชุดนี้เท่านั้น
const BUNDLED_SONGS = [
  { id: "march-legasu-f", file: "march-legasu-f.mp3", name: "มาร์ชเลกาซู (หญิง)", bpm: 136, phase: 0.423, start: 9.247, beatEnd: 213.95, end: 222.5 },
  { id: "march-legasu-m", file: "march-legasu-m.mp3", name: "มาร์ชเลกาซู (ชาย)", bpm: 133, phase: 0.289, start: 9.311, beatEnd: 204.2, end: 213 },
];
// v1.4.1 ไฟล์เพลงเปลี่ยน เวลาจึงเลื่อน · เซิร์ฟที่ยังใช้ค่าของ v1.4.0 อยู่ อัปเดตให้เอง (แอดมินแก้เองแล้วไม่แตะ)
const TIME_KEYS = ["bpm", "phase", "start", "beatEnd", "end"];
const V140_TIMES = { "march-legasu-f": [136, 0.381, 9.205, 213.91, 222.5], "march-legasu-m": [133, 0.228, 9.25, 204.14, 213] };
const settings = { ...JSON.parse(JSON.stringify(DEFAULT_SETTINGS)), ...readJson(FILES.settings, {}) };
for (const k of ["pts", "win"]) settings[k] = { ...DEFAULT_SETTINGS[k], ...(settings[k] || {}) };
let movesFixed = 0;
if (!Array.isArray(settings.moves) || !settings.moves.length || isOldDefault(settings.moves) || isV11Default(settings.moves)) settings.moves = DEFAULT_MOVES.map((m) => ({ ...m }));
else settings.moves = settings.moves.filter((m) => m && m.clip).map((m) => { const clip = fixClip(m.clip); if (clip !== m.clip) movesFixed++; return { name: String(m.name || "ท่าเต้น"), clip, rate: cleanRate(m.rate) }; });
if (!Array.isArray(settings.songs)) settings.songs = DEFAULT_SETTINGS.songs.slice();
let songsAdded = 0, songsRetimed = 0;
if (!Array.isArray(settings.bundled)) settings.bundled = [];
for (const b of BUNDLED_SONGS) {
  if (settings.bundled.includes(b.id)) continue;
  settings.bundled.push(b.id);
  if (!settings.songs.some((s) => s && (s.id === b.id || s.file === b.file))) { settings.songs.push({ ...b }); songsAdded++; }
}
for (const s of settings.songs) {
  const old = s && V140_TIMES[s.id], b = old && BUNDLED_SONGS.find((x) => x.id === s.id);
  if (b && s.file === b.file && TIME_KEYS.every((k, i) => Number(s[k]) === old[i])) { for (const k of TIME_KEYS) s[k] = b[k]; songsRetimed++; }
}
const scores = readJson(FILES.scores, {}); // acc -> { name, total, plays, best: { songId: n }, at }
const timers = {};
function save(name) {
  if (timers[name]) return;
  timers[name] = setTimeout(() => { timers[name] = null; try { writeJson(FILES[name], name === "settings" ? settings : scores); } catch (e) { console.error(`[${RES}] save ${name}: ${e.message}`); } }, 1000);
}

// ---------------------------------------------------------------------
// ตัวช่วย
// ---------------------------------------------------------------------
let hostApi = null;
function host() { if (!hostApi) { try { hostApi = Exports.get(HOST, "api"); } catch { hostApi = null; } } return hostApi && typeof hostApi.registerPage === "function" ? hostApi : null; }
const can = (p, perm) => { try { return !!(host() && host().can(p, `${RES}.${perm}`)); } catch { return false; } };
const log = (type, a, t, d) => { try { host() && host().log(type, a, t, d); } catch { /* ไม่เป็นไร */ } };
function send(p, ev, data) { try { p.emit(ev, JSON.stringify(data)); } catch { /* ออกไปแล้ว */ } }
const notify = (p, msg, ok = true) => send(p, "pkdance:notify", { msg, ok });
const all = () => { try { return PlayerManager.getAll(); } catch { return []; } };
const byId = (id) => all().find((p) => String(p.id) === String(id)) || null;
const accOf = (p) => String((p && (p.accountId || p.nickname)) || "");
const nameOf = (p) => String((p && p.nickname) || "ผู้เล่น");
const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const parseD = (d) => (typeof d === "string" ? (() => { try { return JSON.parse(d); } catch { return {}; } })() : d || {});
const dbg = (...a) => { try { console.log(`[${RES}]`, ...a); } catch { /* ไม่เป็นไร */ } };
const say = (p, t) => { try { p.sendChat(`[DANCE] ${t}`); } catch (e) { console.warn(`[${RES}] sendChat failed: ${e && e.message}`); } };
function posOf(p) {
  try { const l = typeof p.location === "function" ? p.location() : null; const at = l && (l.position && Number.isFinite(Number(l.position.x)) ? { ...l.position, areaId: l.areaId } : l); if (at && Number.isFinite(Number(at.x))) return { x: +at.x, y: +at.y, z: +at.z, areaId: String(at.areaId || "Overland") }; } catch { /* ไม่มี */ }
  try { const a = p.position; if (a && Number.isFinite(Number(a.x))) return { x: +a.x, y: +a.y, z: +a.z, areaId: "Overland" }; } catch { /* ไม่มี */ }
  return null;
}
const sameArea = (a, b) => !a || !b || !a.areaId || !b.areaId || a.areaId === b.areaId;
const distM = (a, b) => (a && b && sameArea(a, b) ? Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) / 100 : Infinity);
const maxRoom = () => Math.round(num(settings.maxRoom, 2, 16, 8));
const RB = 8;                 // จังหวะต่อรอบ (1 2 3 4 · 1 2 3 4)
const HIT_BEAT = 7;           // กด Space ที่จังหวะที่ 8 ("4" ตัวที่สอง)
const ARROWS = ["u", "d", "l", "r"];

// ---------------------------------------------------------------------
// เพลง
// ---------------------------------------------------------------------
function songFiles() { try { return fs.readdirSync(SONG_DIR).filter((f) => /\.(mp3|ogg|wav)$/i.test(f)).sort(); } catch { return []; } }
function cleanSong(s) {
  const bpm = num(s.bpm, 40, 240, 120), beat = 60 / bpm;
  const start = num(s.start, 0, 3600, 4), end = num(s.end, start + 1, 7200, start + 60), beatEnd = num(s.beatEnd, start + beat * RB, end, end);
  return { id: String(s.id || ""), file: String(s.file || ""), name: String(s.name || s.file || "เพลง").slice(0, 60), bpm, phase: num(s.phase, 0, 10, 0), start, beatEnd, end };
}
/** จำนวนรอบ: รอบสุดท้ายต้องกดก่อนท่อนจบ (beatEnd) */
function roundsOf(s) { const beat = 60 / s.bpm, len = RB * beat; return Math.max(1, Math.floor((s.beatEnd - s.start - HIT_BEAT * beat) / len) + 1); }
/** เวลา (วินาทีในเพลง) ที่ต้องกด Space ของรอบ r */
const hitAt = (s, r) => s.start + r * RB * (60 / s.bpm) + HIT_BEAT * (60 / s.bpm);
const songById = (id) => { const s = settings.songs.find((x) => x.id === id); return s ? cleanSong(s) : null; };
const playableSongs = () => { const files = new Set(songFiles()); return settings.songs.filter((s) => files.has(s.file)).map(cleanSong); };

// ---------------------------------------------------------------------
// ห้อง
// ---------------------------------------------------------------------
const rooms = new Map();    // roomId -> room
const roomOf = new Map();   // playerId -> roomId
const invites = new Map();  // targetId -> { room, from, until }
let seq = 0;
const getRoom = (p) => { const id = roomOf.get(p && p.id); return id != null ? rooms.get(id) || null : null; };
const membersOf = (room) => room.members.map(byId).filter(Boolean);

function createRoom(p) {
  const s = playableSongs()[0];
  const room = { id: ++seq, host: p.id, members: [p.id], song: s ? s.id : "", state: "lobby", game: null, last: null };
  rooms.set(room.id, room); roomOf.set(p.id, room.id);
  dbg(`room ${room.id} created by ${nameOf(p)}`);
  return room;
}
function leaveRoom(room, pid, why) {
  room.members = room.members.filter((x) => x !== pid); roomOf.delete(pid);
  if (room.game) room.game.left.add(pid);
  const p = byId(pid); if (p) { send(p, "pkdance:state", stateFor(p)); if (room.game) send(p, "pkdance:stop", { why: "ออกจากห้องแล้ว" }); }
  if (!room.members.length) { closeRoom(room); return; }
  if (room.host === pid) { room.host = room.members[0]; const h = byId(room.host); if (h) for (const m of membersOf(room)) notify(m, `👑 ${nameOf(h)} เป็นหัวห้องแล้ว`); }
  if (why) for (const m of membersOf(room)) notify(m, why);
  pushRoom(room);
}
function closeRoom(room) {
  if (room.game && room.game.timer) clearTimeout(room.game.timer);
  rooms.delete(room.id);
  for (const pid of room.members) { roomOf.delete(pid); const m = byId(pid); if (m) send(m, "pkdance:state", stateFor(m)); }
  for (const [tid, inv] of [...invites]) if (inv.room === room.id) invites.delete(tid);
  dbg(`room ${room.id} closed`);
}

function cfg() { return { rankKey: String(settings.rankKey || "u").toLowerCase(), roomKey: String(settings.roomKey || "").toLowerCase(), max: maxRoom(), volume: num(settings.volume, 0, 100, 80) }; }
function stateFor(p) {
  const room = getRoom(p), inv = invites.get(p.id);
  const invite = inv && inv.until > Date.now() ? { from: nameOf(byId(inv.from)), sec: Math.ceil((inv.until - Date.now()) / 1000) } : null;
  if (!room) return { room: null, invite, cfg: cfg() };
  return {
    room: {
      id: room.id, state: room.state, song: room.song, host: room.host, max: maxRoom(), me: p.id, isHost: room.host === p.id,
      members: room.members.map((id) => { const m = byId(id); return { id, name: m ? nameOf(m) : "?", host: id === room.host, me: id === p.id }; }),
      last: room.last,
    },
    songs: playableSongs().map((s) => ({ id: s.id, name: s.name, bpm: s.bpm, len: Math.round(s.end) })),
    invite, cfg: cfg(),
  };
}
function pushRoom(room) { for (const m of membersOf(room)) send(m, "pkdance:state", stateFor(m)); }
function nearbyFor(p) {
  const at = posOf(p), R = num(settings.nearM, 3, 500, 30);
  return all().filter((x) => x.id !== p.id).map((x) => ({ id: x.id, name: nameOf(x), d: distM(at, posOf(x)), busy: roomOf.has(x.id) }))
    .filter((x) => x.d <= R).sort((a, b) => a.d - b.d).slice(0, 20).map((x) => ({ ...x, d: Math.round(x.d) }));
}

// ---------------------------------------------------------------------
// เกม
// ---------------------------------------------------------------------
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function buildGame(room, s) {
  const R = roundsOf(s), rand = rng(Date.now() ^ (room.id * 2654435761));
  const seqs = [];
  for (let r = 0; r < R; r++) { const n = Math.min(8, 4 + Math.floor(r / 3)); seqs.push(Array.from({ length: n }, () => ARROWS[Math.floor(rand() * 4)])); }
  let mv = settings.moves.filter((m) => m && m.clip).map((m) => ({ name: String(m.name || "ท่าเต้น"), clip: String(m.clip), rate: cleanRate(m.rate) }));
  if (!mv.length) mv = DEFAULT_MOVES.slice();
  if (settings.moveOrder === "shuffle") for (let i = mv.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [mv[i], mv[j]] = [mv[j], mv[i]]; }
  // v1.2.0 ท่าไม่ผูกกับรอบแล้ว: ผู้เล่นแต่ละคนเดินลำดับท่าเองตามที่กดติด/พลาด
  return { song: s, rounds: R, seqs, cycle: mv, players: new Map(), left: new Set(), startAt: 0, timer: null };
}
const blankScore = (p) => ({ id: p.id, acc: accOf(p), name: nameOf(p), score: 0, combo: 0, maxc: 0, cnt: { pf: 0, gr: 0, gd: 0, ms: 0 }, done: new Set(), missed: false });
function board(room) {
  const g = room.game; if (!g) return [];
  return [...g.players.values()].map((x) => ({ id: x.id, name: x.name, score: x.score, combo: x.combo, missed: x.missed, left: g.left.has(x.id) })).sort((a, b) => b.score - a.score);
}
function pushBoard(room) { const b = board(room); for (const m of membersOf(room)) send(m, "pkdance:board", b); }
function scoreRound(x, res) {
  x.cnt[res]++;
  if (res === "ms") { x.combo = 0; x.missed = true; return 0; }
  x.combo++; x.maxc = Math.max(x.maxc, x.combo); x.missed = false;
  const step = num(settings.comboStep, 0, 100, 5) / 100, cap = num(settings.comboMax, 0, 999, 20);
  const pts = Math.round(num(settings.pts[res], 0, 10000, 0) * (1 + Math.min(x.combo, cap) * step));
  x.score += pts; return pts;
}
function startGame(room) {
  const s = songById(room.song);
  if (!s || !playableSongs().some((x) => x.id === s.id)) return "ยังไม่มีเพลง หรือไฟล์เพลงหาย (แอดมินดูที่ ADMIN › ห้องเต้น)";
  const g = buildGame(room, s);
  for (const m of membersOf(room)) g.players.set(m.id, blankScore(m));
  const LEAD = 4000; // นับ 3 2 1 + เผื่อเวลาส่งข้อมูล
  g.startAt = Date.now() + LEAD;
  room.game = g; room.state = "play"; room.last = null;
  const W = { pf: num(settings.win.pf, 10, 500, 80), gr: num(settings.win.gr, 10, 800, 150), gd: num(settings.win.gd, 10, 1200, 250) };
  for (const m of membersOf(room)) {
    send(m, "pkdance:begin", { song: { ...s, src: `songs/${s.file}` }, rounds: g.rounds, seqs: g.seqs, cycle: g.cycle, endClip: String(settings.endClip || ""), startIn: LEAD, win: W, volume: num(settings.volume, 0, 100, 80), board: board(room) });
  }
  g.timer = setTimeout(() => { try { endGame(room); } catch (e) { console.error(`[${RES}] end game: ${e.message}`); } }, LEAD + (s.end + 1.5) * 1000);
  dbg(`room ${room.id} start "${s.name}" ${g.rounds} rounds · ${room.members.length} dancers`);
  pushRoom(room);
  return null;
}
function onResult(p, d) {
  const room = getRoom(p), g = room && room.game; if (!g) return;
  const x = g.players.get(p.id); if (!x) return;
  const r = Math.floor(Number(d.r)); if (!(r >= 0 && r < g.rounds) || x.done.has(r)) return;
  const res = ["pf", "gr", "gd", "ms"].includes(d.res) ? d.res : "ms";
  // กันส่งล่วงหน้า: รอบนี้ต้องถึงเวลากดแล้ว (เผื่อหน่วงเน็ต 1.5 วิ)
  const due = g.startAt + hitAt(g.song, r) * 1000;
  if (res !== "ms" && Date.now() < due - 1500) { dbg(`early result ignored: ${x.name} round ${r} (${Math.round((due - Date.now()) / 1000)} s early)`); return; }
  // ข้ามรอบที่ไม่ได้ส่ง = พลาด
  for (let k = 0; k < r; k++) if (!x.done.has(k)) { x.done.add(k); scoreRound(x, "ms"); }
  x.done.add(r); scoreRound(x, res);
  pushBoard(room);
}
function endGame(room) {
  const g = room.game; if (!g) return;
  room.game = null; room.state = "lobby";
  const b = [];
  for (const x of g.players.values()) {
    for (let k = 0; k < g.rounds; k++) if (!x.done.has(k)) { x.done.add(k); if (!g.left.has(x.id)) scoreRound(x, "ms"); }
    if (g.left.has(x.id) || !x.acc) continue;
    const rec = scores[x.acc] || (scores[x.acc] = { name: x.name, total: 0, plays: 0, best: {} });
    rec.name = x.name; rec.total = Math.round((rec.total || 0) + x.score); rec.plays = (rec.plays || 0) + 1; rec.at = Date.now();
    rec.best = rec.best || {}; const prev = rec.best[g.song.id] || 0; if (x.score > prev) rec.best[g.song.id] = x.score;
    b.push({ id: x.id, name: x.name, score: x.score, maxc: x.maxc, cnt: { ...x.cnt }, total: rec.total, best: x.score > prev });
  }
  b.sort((a, c) => c.score - a.score);
  save("scores");
  room.last = { song: g.song.name, board: b.map((x) => ({ name: x.name, score: x.score })) };
  for (const m of membersOf(room)) { const mine = b.find((x) => x.id === m.id) || null; send(m, "pkdance:end", { board: b, mine, place: mine ? b.indexOf(mine) + 1 : null, rank: rankOf(accOf(m)) }); }
  dbg(`room ${room.id} end "${g.song.name}": ${b.map((x) => `${x.name} ${x.score}`).join(", ") || "-"}`);
  pushRoom(room);
  refreshSoon();
}

// ---------------------------------------------------------------------
// อันดับทั้งเซิร์ฟ
// ---------------------------------------------------------------------
function ranking() { return Object.entries(scores).filter(([, r]) => r && r.total > 0).map(([acc, r]) => ({ acc, name: String(r.name || "?"), total: Math.round(r.total) })).sort((a, b) => b.total - a.total); }
function rankOf(acc) { const l = ranking(); const i = l.findIndex((x) => x.acc === acc); return i < 0 ? null : { place: i + 1, total: l[i].total, of: l.length }; }
function rankFor(p) {
  const acc = accOf(p), l = ranking(), top = l.slice(0, 50).map((x, i) => ({ place: i + 1, name: x.name, total: x.total, me: x.acc === acc }));
  const me = rankOf(acc);
  return { top, me: me ? { ...me, name: nameOf(p) } : { place: null, total: 0, name: nameOf(p) }, cfg: cfg() };
}

// ---------------------------------------------------------------------
// คำสั่งจากผู้เล่น
// ---------------------------------------------------------------------
const ACT = {
  create(p) { if (getRoom(p)) return "คุณอยู่ในห้องเต้นแล้ว"; createRoom(p); return null; },
  invite(p, d) {
    const room = getRoom(p); if (!room) return "สร้างห้องก่อน";
    if (room.host !== p.id) return "เฉพาะหัวห้องที่ชวนได้";
    if (room.state !== "lobby") return "รอเพลงจบก่อนถึงชวนได้";
    if (room.members.length >= maxRoom()) return `ห้องเต็ม (${room.members.length}/${maxRoom()})`;
    const t = byId(d.id); if (!t || t.id === p.id) return "ไม่พบผู้เล่นคนนี้";
    if (roomOf.has(t.id)) return `${nameOf(t)} อยู่ในห้องเต้นอื่นแล้ว`;
    const ex = invites.get(t.id); if (ex && ex.until > Date.now()) return ex.from === p.id ? `ชวน ${nameOf(t)} ไปแล้ว รอเขาตอบ` : `${nameOf(t)} มีคำชวนค้างอยู่`;
    const sec = num(settings.inviteSec, 5, 300, 30);
    invites.set(t.id, { room: room.id, from: p.id, until: Date.now() + sec * 1000 });
    // v1.2.1 คนถูกชวนได้หน้าต่างพร้อมการ์ดคำชวน (client เปิดเองถ้าไม่ได้เปิดเมนูอื่นอยู่) + ข้อความในแชตเสมอ
    send(t, "pkdance:invited", { from: nameOf(p), sec, state: stateFor(t) });
    say(t, `${nameOf(p)} invited you to dance - type /dance to answer (${sec}s)`);
    notify(p, `✉️ ชวน ${nameOf(t)} มาเต้นแล้ว รอเขาตอบ ${sec} วิ`);
    console.log(`[${RES}] invite ${nameOf(p)} -> ${nameOf(t)} (room ${room.id}, ${sec}s)`);
    return null;
  },
  accept(p) {
    const inv = invites.get(p.id); invites.delete(p.id);
    if (!inv || inv.until <= Date.now()) return "คำชวนหมดเวลาแล้ว";
    if (roomOf.has(p.id)) return "คุณอยู่ในห้องเต้นอยู่แล้ว";
    const room = rooms.get(inv.room); if (!room) return "ห้องนี้ปิดไปแล้ว";
    if (room.state !== "lobby") return "ห้องนี้กำลังเต้นอยู่ รอเพลงจบแล้วให้หัวห้องชวนใหม่";
    if (room.members.length >= maxRoom()) return "ห้องเต็มแล้ว";
    room.members.push(p.id); roomOf.set(p.id, room.id);
    for (const m of membersOf(room)) notify(m, `💃 ${nameOf(p)} เข้าห้องแล้ว (${room.members.length}/${maxRoom()})`);
    { const f = byId(inv.from); if (f && f.id !== p.id) say(f, `${nameOf(p)} joined your dance room`); }
    pushRoom(room); return null;
  },
  decline(p) { const inv = invites.get(p.id); invites.delete(p.id); if (inv) { const f = byId(inv.from); if (f) { notify(f, `${nameOf(p)} ปฏิเสธคำชวน`, false); say(f, `${nameOf(p)} declined your dance invite`); } } send(p, "pkdance:state", stateFor(p)); return null; },
  leave(p) { const room = getRoom(p); if (!room) return null; leaveRoom(room, p.id, `${nameOf(p)} ออกจากห้อง`); return null; },
  kick(p, d) {
    const room = getRoom(p); if (!room || room.host !== p.id) return "เฉพาะหัวห้อง";
    const id = Number(d.id); if (!room.members.includes(id) || id === p.id) return "ไม่พบคนนี้ในห้อง";
    const t = byId(id); if (t) notify(t, "หัวห้องเชิญคุณออกจากห้องเต้น", false);
    leaveRoom(room, id, `${t ? nameOf(t) : "สมาชิก"} ถูกเชิญออก`); return null;
  },
  song(p, d) {
    const room = getRoom(p); if (!room || room.host !== p.id) return "เฉพาะหัวห้องที่เลือกเพลงได้";
    if (room.state !== "lobby") return "รอเพลงจบก่อน";
    const s = playableSongs().find((x) => x.id === String(d.id)); if (!s) return "ไม่พบเพลงนี้";
    room.song = s.id; for (const m of membersOf(room)) notify(m, `🎵 เพลง: ${s.name}`);
    pushRoom(room); return null;
  },
  start(p, d) {
    const room = getRoom(p); if (!room || room.host !== p.id) return "เฉพาะหัวห้องที่กดเริ่มได้";
    if (room.state !== "lobby") return "กำลังเต้นอยู่";
    return startGame(room);
  },
};
Events.onClient("pkdance:hello", (p) => send(p, "pkdance:state", stateFor(p)));
Events.onClient("pkdance:open", (p) => send(p, "pkdance:win", { ...stateFor(p), nearby: nearbyFor(p) }));
Events.onClient("pkdance:rank", (p) => send(p, "pkdance:rank", rankFor(p)));
Events.onClient("pkdance:res", (p, data) => { try { onResult(p, parseD(data)); } catch (e) { console.error(`[${RES}] result: ${e.message}`); } });
Events.onClient("pkdance:act", (p, data) => {
  const d = parseD(data), fn = ACT[d.type];
  if (d.type === "near") return send(p, "pkdance:win", { ...stateFor(p), nearby: nearbyFor(p), keep: true });
  if (!fn) return;
  let r = null; try { r = fn(p, d); } catch (e) { r = e.message; console.error(`[${RES}] act ${d.type}: ${e.message}`); }
  if (r) notify(p, r, false);
  send(p, "pkdance:win", { ...stateFor(p), nearby: nearbyFor(p), keep: true });
  refreshSoon();
});
Events.on("playerDisconnect", (p) => {
  invites.delete(p.id);
  for (const [tid, inv] of [...invites]) if (inv.from === p.id) invites.delete(tid);
  const room = getRoom(p); if (room) leaveRoom(room, p.id, `${nameOf(p)} ออกจากเกม`);
  refreshSoon();
});
Events.on("chatCommand", (p, message, command) => {
  const c = String(command || "").replace(/^\//, "").toLowerCase();
  if (c === "dance") return send(p, "pkdance:win", { ...stateFor(p), nearby: nearbyFor(p) });
  if (c === "dancerank") return send(p, "pkdance:rank", rankFor(p));
  if (c !== "checkdance") return;
  const files = songFiles(), ok = playableSongs(), room = getRoom(p), me = rankOf(accOf(p));
  say(p, `sixski-dance v${VERSION} - admin page: ${host() ? "OK" : "FAIL (sixski-admin not running)"} - songs: ${ok.length} ready / ${files.length} files`);
  for (const s of settings.songs) say(p, `${files.includes(s.file) ? "OK" : "FAIL file missing"} - ${s.name} (${s.file}) ${s.bpm} BPM, ${roundsOf(cleanSong(s))} rounds`);
  say(p, `moves: ${settings.moves.length} (${settings.moveOrder}, speed ${settings.moves.map((m) => m.rate).join('/')}) - room max ${maxRoom()} - rank key ${String(settings.rankKey || "u").toUpperCase()}`);
  say(p, room ? `your room #${room.id}: ${room.members.length} people, ${room.state}${room.host === p.id ? " (you are host)" : ""}` : "you are not in a dance room - type /dance");
  say(p, me ? `your rank: #${me.place} of ${me.of} - total ${me.total}` : "your rank: no score yet");
});

// ---------------------------------------------------------------------
// หน้าแอดมิน 💃 ห้องเต้น
// ---------------------------------------------------------------------
const PERMS = [["danceSongs", "เพลงและท่าเต้น (เพิ่ม / แก้ / ลบ)"], ["danceSettings", "ตั้งค่าห้องเต้นและคะแนน"], ["danceScores", "ดู / ล้าง อันดับคะแนน"]];
const anyPerm = (p) => PERMS.some(([k]) => can(p, k));
const err = (m) => ({ error: m });
function pageState(p) {
  if (!anyPerm(p)) return null;
  const files = songFiles();
  return {
    version: VERSION, perms: Object.fromEntries(PERMS.map(([k]) => [k, can(p, k)])),
    settings: { ...settings, songs: undefined, moves: undefined },
    songs: settings.songs.map((s) => { const c = cleanSong(s); return { ...c, ok: files.includes(c.file), rounds: roundsOf(c) }; }),
    files: files.filter((f) => !settings.songs.some((s) => s.file === f)),
    moves: settings.moves,
    rooms: [...rooms.values()].map((r) => ({ id: r.id, state: r.state, song: (songById(r.song) || {}).name || "-", members: r.members.map((id) => { const m = byId(id); return { name: m ? nameOf(m) : "?", host: id === r.host }; }) })),
    rank: ranking().slice(0, 100).map((x, i) => ({ place: i + 1, acc: x.acc, name: x.name, total: x.total, plays: (scores[x.acc] || {}).plays || 0 })),
  };
}
const SONG_FIELDS = [["bpm", 40, 240], ["phase", 0, 10], ["start", 0, 3600], ["beatEnd", 0, 7200], ["end", 0, 7200]];
const ADMIN = {
  songAdd(a, d) {
    if (!can(a, "danceSongs")) return err("คุณไม่มีสิทธิ์");
    const f = String(d.file || ""); if (!songFiles().includes(f)) return err("ไม่พบไฟล์นี้ในโฟลเดอร์ songs");
    if (settings.songs.some((s) => s.file === f)) return err("เพิ่มไฟล์นี้ไปแล้ว");
    let id = f.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "song"; while (settings.songs.some((s) => s.id === id)) id += "x";
    settings.songs.push({ id, file: f, name: f.replace(/\.[^.]+$/, ""), bpm: 120, phase: 0, start: 4, beatEnd: 60, end: 64 });
    save("settings"); log("dance", a, null, { songAdd: f }); return "เพิ่มเพลงแล้ว · ตั้ง BPM และเวลาให้ตรงเพลงก่อนใช้";
  },
  songSet(a, d) {
    if (!can(a, "danceSongs")) return err("คุณไม่มีสิทธิ์");
    const s = settings.songs.find((x) => x.id === String(d.id)); if (!s) return err("ไม่พบเพลง");
    if (d.name !== undefined) { const n = String(d.name || "").trim().slice(0, 60); if (!n) return err("ชื่อว่างไม่ได้"); s.name = n; }
    for (const [k, lo, hi] of SONG_FIELDS) if (d[k] !== undefined) { const n = Number(d[k]); if (!Number.isFinite(n) || n < lo || n > hi) return err(`ค่า ${k} ต้องอยู่ระหว่าง ${lo}–${hi}`); s[k] = Math.round(n * 1000) / 1000; }
    const c = cleanSong(s); if (c.end <= c.start) return err("เวลาจบเพลงต้องหลังรอบแรก");
    save("settings"); return `บันทึกแล้ว · ${roundsOf(c)} รอบ`;
  },
  songDel(a, d) {
    if (!can(a, "danceSongs")) return err("คุณไม่มีสิทธิ์");
    const i = settings.songs.findIndex((x) => x.id === String(d.id)); if (i < 0) return err("ไม่พบเพลง");
    const [s] = settings.songs.splice(i, 1); save("settings"); log("dance", a, null, { songDel: s.file }); return "ลบออกจากรายการแล้ว (ไฟล์ยังอยู่)";
  },
  moveAdd(a, d) {
    if (!can(a, "danceSongs")) return err("คุณไม่มีสิทธิ์");
    const clip = String(d.clip || "").trim(), name = String(d.name || "").trim().slice(0, 40);
    if (!/^\/Game\/.+\..+/.test(clip)) return err("ใส่ที่อยู่ท่าแบบ /Game/....anm.....anm");
    settings.moves.push({ name: name || "ท่าเต้น", clip: fixClip(clip), rate: cleanRate(d.rate) }); save("settings"); return "เพิ่มท่าแล้ว";
  },
  moveDel(a, d) { if (!can(a, "danceSongs")) return err("คุณไม่มีสิทธิ์"); const i = Number(d.i); if (!settings.moves[i]) return err("ไม่พบท่า"); if (settings.moves.length <= 1) return err("ต้องมีอย่างน้อย 1 ท่า"); settings.moves.splice(i, 1); save("settings"); return null; },
  moveUp(a, d) { if (!can(a, "danceSongs")) return err("คุณไม่มีสิทธิ์"); const i = Number(d.i); if (!(i > 0 && settings.moves[i])) return null; [settings.moves[i - 1], settings.moves[i]] = [settings.moves[i], settings.moves[i - 1]]; save("settings"); return null; },
  moveName(a, d) { if (!can(a, "danceSongs")) return err("คุณไม่มีสิทธิ์"); const m = settings.moves[Number(d.i)]; if (!m) return err("ไม่พบท่า"); const n = String(d.name || "").trim().slice(0, 40); if (!n) return err("ชื่อว่างไม่ได้"); m.name = n; save("settings"); return null; },
  moveRate(a, d) { if (!can(a, "danceSongs")) return err("คุณไม่มีสิทธิ์"); const m = settings.moves[Number(d.i)]; if (!m) return err("ไม่พบท่า"); const n = Number(d.rate); if (!Number.isFinite(n) || n < RATE_MIN || n > RATE_MAX) return err(`ความเร็ว ${RATE_MIN}–${RATE_MAX} เท่า`); m.rate = cleanRate(n); save("settings"); return null; },
  moveReset(a) { if (!can(a, "danceSongs")) return err("คุณไม่มีสิทธิ์"); settings.moves = DEFAULT_MOVES.map((m) => ({ ...m })); save("settings"); log("dance", a, null, { moveReset: settings.moves.length }); return `ใช้ชุดท่าตั้งต้น ${settings.moves.length} ท่าแล้ว`; },
  /** ▶ ลองท่าบนตัวแอดมิน 4 วินาที */
  tryClip(a, d) { if (!anyPerm(a)) return err("คุณไม่มีสิทธิ์"); const clip = String(d.clip || ""); if (!/^\/Game\//.test(clip)) return err("ไม่มีท่า"); send(a, "pkdance:try", { clip: fixClip(clip), rate: cleanRate(d.rate), sec: 4 }); return "กำลังเล่นท่าบนตัวคุณ 4 วินาที (ปิดเมนูเพื่อดู)"; },
  settings(a, d) {
    if (!can(a, "danceSettings")) return err("คุณไม่มีสิทธิ์");
    for (const [k, lo, hi] of [["maxRoom", 2, 16], ["nearM", 3, 500], ["inviteSec", 5, 300], ["comboStep", 0, 100], ["comboMax", 0, 999], ["volume", 0, 100]]) if (d[k] !== undefined) settings[k] = Math.round(num(d[k], lo, hi, settings[k]));
    for (const k of ["pf", "gr", "gd"]) { if (d["pts_" + k] !== undefined) settings.pts[k] = Math.round(num(d["pts_" + k], 0, 10000, settings.pts[k])); if (d["win_" + k] !== undefined) settings.win[k] = Math.round(num(d["win_" + k], 10, 1200, settings.win[k])); }
    if (d.moveOrder !== undefined) settings.moveOrder = d.moveOrder === "shuffle" ? "shuffle" : "order";
    for (const k of ["rankKey", "roomKey"]) if (d[k] !== undefined) { const v = String(d[k] || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 3); if (!v && k === "rankKey") return err("ปุ่มไม่ถูกต้อง"); settings[k] = v; }
    if (d.endClip !== undefined) { const c = String(d.endClip || "").trim(); if (c && !/^\/Game\//.test(c)) return err("ใส่ที่อยู่ท่าแบบ /Game/..."); settings.endClip = c; }
    save("settings");
    for (const p of all()) send(p, "pkdance:state", stateFor(p));
    return "บันทึกแล้ว";
  },
  scoreDel(a, d) { if (!can(a, "danceScores")) return err("คุณไม่มีสิทธิ์"); const acc = String(d.acc || ""); if (!scores[acc]) return err("ไม่พบ"); const n = scores[acc].name; delete scores[acc]; save("scores"); log("dance", a, null, { scoreDel: n }); return `ล้างคะแนนของ ${n} แล้ว`; },
  scoreReset(a) { if (!can(a, "danceScores")) return err("คุณไม่มีสิทธิ์"); const n = Object.keys(scores).length; for (const k of Object.keys(scores)) delete scores[k]; save("scores"); log("dance", a, null, { scoreReset: n }); return `ล้างอันดับทั้งเซิร์ฟแล้ว (${n} คน)`; },
  roomClose(a, d) { if (!can(a, "danceSettings")) return err("คุณไม่มีสิทธิ์"); const r = rooms.get(Number(d.id)); if (!r) return err("ไม่พบห้อง"); for (const m of membersOf(r)) { notify(m, "แอดมินปิดห้องเต้น", false); send(m, "pkdance:stop", { why: "แอดมินปิดห้อง" }); } closeRoom(r); return "ปิดห้องแล้ว"; },
};
let refTimer = null;
const refreshSoon = () => { if (!refTimer) refTimer = setTimeout(() => { refTimer = null; try { host() && host().refreshPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } }, 300); };
let warned = false;
function registerWithHost() {
  const api = host();
  if (!api) { if (!warned) console.warn(`[${RES}] ${HOST} not found: admin page off`); warned = true; return false; }
  warned = false;
  api.registerPerms(RES, PERMS, "ห้องเต้น");
  api.registerPage({ id: PAGE_ID, name: "ห้องเต้น", resource: RES, script: `/${RES}/ui/admin-page.js?v=${VERSION}`, style: `/${RES}/ui/admin-page.css?v=${VERSION}`, show: anyPerm, state: pageState,
    act(p, type, data) { const fn = ADMIN[type]; let r = null; try { r = fn ? fn(p, data || {}) : null; } catch (e) { console.error(`[${RES}] admin ${type}: ${e.message}`); r = err(e.message); } refreshSoon(); return r; } });
  return true;
}

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
let started = false, t1 = null;
function startUp() {
  if (started) return;
  started = true;
  if (!registerWithHost()) { let k = 0; const t = setInterval(() => { if (registerWithHost() || ++k > 30) clearInterval(t); }, 2000); }
  t1 = setInterval(() => {
    const now = Date.now();
    for (const [tid, inv] of [...invites]) if (inv.until <= now) { invites.delete(tid); const t = byId(tid); if (t) send(t, "pkdance:state", stateFor(t)); const f = byId(inv.from); if (f && t) { notify(f, `${nameOf(t)} ไม่ได้ตอบคำชวน`, false); say(f, `${nameOf(t)} did not answer your dance invite`); } }
  }, 1000);
  for (const p of all()) send(p, "pkdance:state", stateFor(p));
  const files = songFiles();
  for (const s of settings.songs) if (!files.includes(s.file)) console.warn(`[${RES}] song file missing: ui/songs/${s.file} (${s.name})`);
  console.log(`[${RES}] v${VERSION} ready · ${playableSongs().length} songs · ${settings.moves.length} moves · room max ${maxRoom()}`);
  if (songsRetimed) { console.log(`[${RES}] updated timing of ${songsRetimed} bundled song(s)`); save("settings"); }
  if (songsAdded) { console.log(`[${RES}] added ${songsAdded} bundled song(s)`); save("settings"); }
  if (movesFixed) { console.log(`[${RES}] fixed ${movesFixed} dance move path(s) (DancingShoes moved to Stations/Silver/Hamlets)`); save("settings"); }
}
Events.on("resourceStart", (name) => {
  if (name === RES) startUp();
  if (started && name === HOST) { hostApi = null; setTimeout(registerWithHost, 500); }
});
setTimeout(startUp, 2000);
Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  for (const r of [...rooms.values()]) { for (const m of membersOf(r)) send(m, "pkdance:stop", { why: "ระบบห้องเต้นปิด" }); closeRoom(r); }
  try { writeJson(FILES.settings, settings); writeJson(FILES.scores, scores); } catch { /* ไม่เป็นไร */ }
  try { host() && host().unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ }
  if (t1) clearInterval(t1);
  started = false;
});

// สำหรับเทส
if (typeof module !== "undefined") module.exports = { roundsOf, hitAt, cleanSong };
