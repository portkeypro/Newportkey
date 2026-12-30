// เทสฝั่งผู้เล่น sixski-dance v1.1.0: node sixski-dance/test/client.test.js
const vm = require("vm"), fs = require("fs"), path = require("path");
const SRC = fs.readFileSync(path.join(__dirname, "..", "client", "main.js"), "utf8");
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log("ok  ", name); } catch (e) { fail++; console.log("FAIL", name, "-", e.message); } };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || ""} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`); };
function world(opt = {}) {
  const timers = [], ev = {}, web = {}, binds = [], toWeb = [], logs = [], clips = [], toServer = [], calls = [];
  let views = 0;
  const ctx = {
    console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => logs.push("W " + a.join(" ")), error: (...a) => logs.push("E " + a.join(" ")) },
    setTimeout: (f) => { timers.push(f); return timers.length; }, clearTimeout: () => {}, setInterval: () => 0, Date, Math, JSON, Number,
    Events: { on: (n, f) => { ev[n] = f; }, emit: () => {}, emitServer: (n, d) => toServer.push([n, d]) },
    Web: { createView: () => { views++; return views; }, on: (id, n, f) => { web[n] = f; }, emit: (id, n, d) => toWeb.push([n, d]), destroyView: () => calls.push("destroy") },
    Key: { bind: (k) => { binds.push(k); return true; }, unbind: () => true },
    Game: { notify: () => {} },
    LocalPlayer: {
      getPosition: () => ({ x: 10, y: 20, z: 195 }), getRotation: () => ({ yaw: 33 }),
      anchor: (o) => { calls.push(["anchor", o]); return !opt.noAnchor; }, releaseAnchor: () => calls.push("release"),
      stopPlayerInput: () => { calls.push("stopInput"); return true; }, restorePlayerInput: () => calls.push("restoreInput"),
      playClip: (c, o) => { clips.push([c, o]); return opt.clipFail ? opt.clipFail(c, o) : true; }, stopEmote: () => clips.push(["STOP"]),
    },
  };
  vm.runInNewContext(SRC, ctx, { filename: "client.js" });
  const flush = () => { for (let i = 0; i < 5 && timers.length; i++) for (const f of timers.splice(0)) f(); };
  flush();
  return { ctx, ev, web, binds, toWeb, logs, clips, toServer, calls, flush, views: () => views };
}
const begin = { song: { name: "S", src: "songs/s.mp3" }, rounds: 2, seqs: [["u"], ["d"]], moves: ["m1", "m2"], clips: ["/Game/A", "/Game/B"], rates: [1.4, 1], endClip: "/Game/End", startIn: 4000, yaw: 90 };
t("rank key U bound on start", () => { const w = world(); eq(w.binds.includes("u"), true); });
t("admin changes rank key → rebinds", () => { const w = world(); w.ev["pkdance:state"](JSON.stringify({ cfg: { rankKey: "k", roomKey: "" } })); eq(w.binds.slice(-1), ["k"]); });
t("begin: opens view, anchors facing host yaw (z - 95)", () => {
  const w = world(); w.ev["pkdance:begin"](JSON.stringify(begin));
  eq(w.views(), 1); const a = w.calls.find((c) => c[0] === "anchor"); eq(a[1], { x: 10, y: 20, z: 100, yaw: 90, camera: false });
});
t("no anchor → falls back to stopPlayerInput and logs", () => {
  const w = world({ noAnchor: true }); w.ev["pkdance:begin"](JSON.stringify(begin));
  eq(w.calls.includes("stopInput"), true); eq(w.logs.some((l) => /anchor not available/.test(l)), true);
});
t("hit plays that round's move, miss clears to stand still, result sent to server", () => {
  const w = world(); w.ev["pkdance:begin"](JSON.stringify(begin));
  w.web["dn:res"](JSON.stringify({ r: 0, res: "pf" })); eq(w.clips.pop(), ["/Game/A", { loop: true, rate: 1.4 }]);
  w.web["dn:res"](JSON.stringify({ r: 1, res: "ms" })); eq(w.clips.pop(), ["STOP"]);
  eq(w.toServer.filter((x) => x[0] === "pkdance:res").map((x) => x[1]), [{ r: 0, res: "pf" }, { r: 1, res: "ms" }]);
});
t("every hit restarts the move, even the same clip; rate 1 sends no rate", () => {
  const w = world(); w.ev["pkdance:begin"](JSON.stringify({ ...begin, clips: ["/Game/A", "/Game/A"], rates: [1.4, 1] }));
  w.web["dn:res"](JSON.stringify({ r: 0, res: "gd" })); w.web["dn:res"](JSON.stringify({ r: 1, res: "gr" }));
  eq(w.clips.slice(-2), [["/Game/A", { loop: true, rate: 1.4 }], ["/Game/A", { loop: true }]]);
});
t("clip refused with rate → retried without rate; refused again → logged", () => {
  const w = world({ clipFail: (c, o) => !(o && o.rate) && c !== "/Game/B" }); w.ev["pkdance:begin"](JSON.stringify({ ...begin, rates: [1.4, 1.4] }));
  w.web["dn:res"](JSON.stringify({ r: 0, res: "pf" })); eq(w.clips.slice(-2), [["/Game/A", { loop: true, rate: 1.4 }], ["/Game/A", { loop: true }]]);
  eq(w.logs.some((l) => /clip not played/.test(l)), false);
  w.web["dn:res"](JSON.stringify({ r: 1, res: "pf" })); eq(w.logs.some((l) => /clip not played \/Game\/B/.test(l)), true);
});
t("end: plays end clip once (hold), then releases after timer", () => {
  const w = world(); w.ev["pkdance:begin"](JSON.stringify(begin));
  w.ev["pkdance:end"](JSON.stringify({ board: [] }));
  eq(w.clips.pop(), ["/Game/End", { loop: false, hold: true }]); eq(w.calls.includes("release"), false);
  w.flush(); eq(w.calls.includes("release"), true); eq(w.clips.pop(), ["STOP"]);
});
t("view cannot be closed while dancing; can after stop", () => {
  const w = world(); w.ev["pkdance:begin"](JSON.stringify(begin));
  w.web["dn:act"](JSON.stringify({ type: "close" })); eq(w.calls.includes("destroy"), false);
  w.ev["pkdance:stop"](JSON.stringify({ why: "x" })); eq(w.calls.includes("release"), true);
  w.web["dn:act"](JSON.stringify({ type: "close" })); eq(w.calls.includes("destroy"), true);
});
t("host start adds own yaw", () => {
  const w = world(); w.ev["pkdance:win"](JSON.stringify({ room: null }));
  w.web["dn:act"](JSON.stringify({ type: "start" })); eq(w.toServer.pop(), ["pkdance:act", { type: "start", yaw: 33 }]);
});
t("admin ▶ try plays clip then stops", () => {
  const w = world(); w.ev["pkdance:try"](JSON.stringify({ clip: "/Game/T", rate: 1.4, sec: 4 }));
  eq(w.clips.pop(), ["/Game/T", { loop: true, rate: 1.4 }]); w.flush(); eq(w.clips.pop(), ["STOP"]);
});
console.log(`${pass}/${pass + fail} passed`); if (fail) process.exit(1);
