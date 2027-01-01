// เทส v3.16.0 (เซิร์ฟจำลอง): 🔇 /soundfind · /soundtest · /soundmute
const { world, runner, eq, yes } = require("./world.js");
const { t, done } = runner();
const KNOWN = new Set(["mooncalf_vox_idle_play", "cre_mooncalf_eat", "groundfeeder_release", "amb_2d_hogwarts_lerp_location_loop_start"]);
function mkAudio(pre = []) {
  const a = { mutedEvents: pre.slice(), played: [], sets: 0,
    bankFor: (ev) => (KNOWN.has(String(ev).toLowerCase()) ? "Bank_Test" : ""),
    setMutedEvents(l) { if (l.length > 64) throw new RangeError("too many"); a.sets++; a.mutedEvents = l.map((x) => x.toLowerCase()); return a.mutedEvents; },
    playSoundForPlayer(p, ev, o) { a.played.push([p.id, ev, o && o.duration]); return 1; } };
  return a;
}
function setup(o = {}) {
  const audio = o.audio || mkAudio(o.pre);
  const w = world({ perms: (p) => p.id === 99, farmData: o.farmData, farmCtx: { Audio: audio } });
  return { w, audio, admin: w.mkP(99, "Admin"), p: w.mkP(1, "Harry") };
}
const cmd = (w, p, line) => { const parts = line.slice(1).split(/\s+/); w.farm.fire("chatCommand", p, line, parts[0], parts.slice(1)); };
const lastNote = (w, p) => { const n = w.notes.filter((x) => x[0] === p.id).pop(); return n ? n[1] : ""; };

t("คนทั่วไปใช้ไม่ได้", () => {
  const { w, audio, p } = setup();
  cmd(w, p, "/soundmute mooncalf_vox_idle_play");
  yes(/เฉพาะแอดมิน/.test(lastNote(w, p)), lastNote(w, p)); eq(audio.sets, 0);
});
t("/soundfind ค่าเริ่มต้น (มูนคาล์ฟ/รางอาหาร) เจอชื่อที่มีในเกม พร้อมเลข", () => {
  const { w, admin } = setup();
  cmd(w, admin, "/soundfind");
  const m = lastNote(w, admin);
  yes(/เจอ 3 ชื่อ/.test(m), m);
  yes(/mooncalf_vox_idle_play/.test(m) && /cre_mooncalf_eat/.test(m) && /groundfeeder_release/.test(m), m);
});
t("/soundfind คำที่ไม่มีเลย = บอกว่าไม่เจอ", () => {
  const { w, admin } = setup();
  cmd(w, admin, "/soundfind dragonzzz");
  yes(/ไม่เจอ/.test(lastNote(w, admin)), lastNote(w, admin));
});
t("/soundtest เลข = เล่นเสียงให้คนพิมพ์ฟัง 5 วินาที · ชื่อที่ไม่มีเล่นไม่ได้", () => {
  const { w, audio, admin } = setup();
  cmd(w, admin, "/soundfind mooncalf");
  cmd(w, admin, "/soundtest 1");
  eq(audio.played.length, 1); eq(audio.played[0][0], 99); eq(audio.played[0][2], 5);
  yes(KNOWN.has(audio.played[0][1]));
  cmd(w, admin, "/soundtest nope_x");
  yes(/ไม่มีเสียง/.test(lastNote(w, admin))); eq(audio.played.length, 1);
});
t("/soundmute ชื่อ = ปิด · ไม่ลบรายการของ resource อื่น (ห้องโถงของ Props) · บันทึกลงไฟล์", () => {
  const { w, audio, admin } = setup({ pre: ["amb_2d_hogwarts_lerp_location_loop_start"] });
  cmd(w, admin, "/soundmute MoonCalf_Vox_Idle_Play");
  eq(audio.mutedEvents, ["amb_2d_hogwarts_lerp_location_loop_start", "mooncalf_vox_idle_play"]);
  eq(w.farm.run("settings.soundMute"), ["mooncalf_vox_idle_play"]);
  w.runTimers();
  eq(w.readData("settings.json").soundMute, ["mooncalf_vox_idle_play"]);
  cmd(w, admin, "/soundmute mooncalf_vox_idle_play");
  yes(/ปิดอยู่แล้ว/.test(lastNote(w, admin)));
  cmd(w, admin, "/soundmute not_a_sound");
  yes(/ไม่มีเสียงชื่อ/.test(lastNote(w, admin))); eq(w.farm.run("settings.soundMute.length"), 1);
});
t("/soundmute เลขจาก /soundfind · list · off (ชื่อหรือเลข) · clear", () => {
  const { w, audio, admin } = setup({ pre: ["amb_2d_hogwarts_lerp_location_loop_start"] });
  cmd(w, admin, "/soundfind mooncalf groundfeeder");
  cmd(w, admin, "/soundmute 1"); cmd(w, admin, "/soundmute 2");
  eq(w.farm.run("settings.soundMute.length"), 2);
  cmd(w, admin, "/soundmute list");
  yes(/2 ชื่อ/.test(lastNote(w, admin)), lastNote(w, admin));
  const first = w.farm.run("settings.soundMute[0]");
  cmd(w, admin, "/soundmute off 1");
  yes(!w.farm.run("settings.soundMute").includes(first)); yes(!audio.mutedEvents.includes(first));
  yes(audio.mutedEvents.includes("amb_2d_hogwarts_lerp_location_loop_start"), "ของห้องโถงยังอยู่");
  cmd(w, admin, "/soundmute clear");
  eq(w.farm.run("settings.soundMute"), []); eq(audio.mutedEvents, ["amb_2d_hogwarts_lerp_location_loop_start"]);
});
t("รีสตาร์ท: รายการที่บันทึกไว้ถูกปิดอีกครั้งตอนเริ่ม", () => {
  const { w, audio } = setup({ farmData: { "settings.json": { soundMute: ["cre_mooncalf_eat", "BAD name!"] } } });
  yes(audio.mutedEvents.includes("cre_mooncalf_eat"), JSON.stringify(audio.mutedEvents));
});
t("ตั้งค่าหน้าแอดมินไม่ลบรายการปิดเสียง · /farmcheck บอกจำนวน", () => {
  const { w, admin } = setup();
  cmd(w, admin, "/soundmute cre_mooncalf_eat");
  w.pages.find((x) => x.id === "farm").act(admin, "settingsSave", { ferts: [] });
  eq(w.farm.run("settings.soundMute"), ["cre_mooncalf_eat"]);
  cmd(w, admin, "/farmcheck");
  yes(w.notes.some((n) => /🔇 ปิดเสียง: 1 ชื่อ/.test(n[1])), "farmcheck");
});
t("ไม่มีระบบเสียง = บอกตรงๆ ไม่พัง", () => {
  const w = world({ perms: (p) => p.id === 99 });
  const admin = w.mkP(99, "Admin");
  cmd(w, admin, "/soundmute x");
  yes(/ไม่มีระบบเสียง/.test(lastNote(w, admin)), lastNote(w, admin));
});
done();
