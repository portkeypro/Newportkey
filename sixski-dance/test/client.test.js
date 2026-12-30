// เทสฝั่งผู้เล่น sixski-dance v1.3.0: node sixski-dance/test/client.test.js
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
    Events: { on: (n, f) => { ev[n] = f; }, emit: (n, v) => { if (ev[n]) ev[n](v); }, emitServer: (n, d) => toServer.push([n, d]) },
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
const begin = { song: { name: "S", src: "songs/s.mp3" }, rounds: 2, seqs: [["u"], ["d"]], cycle: [{ name: "m1", clip: "/Game/A", rate: 1 }, { name: "m2", clip: "/Game/B", rate: 1.4 }], endClip: "/Game/End", startIn: 4000, yaw: 90 };
t("rank key U bound on start", () => { const w = world(); eq(w.binds.includes("u"), true); });
t("admin changes rank key → rebinds", () => { const w = world(); w.ev["pkdance:state"](JSON.stringify({ cfg: { rankKey: "k", roomKey: "" } })); eq(w.binds.slice(-1), ["k"]); });
t("dark mode: asked on start, sent when window is ready, updates live", () => {
  const w = world(); w.ev["portkey:dark"]("true"); w.ev["pkdance:win"](JSON.stringify({ room: null })); eq(w.toWeb.length, 0);
  w.web["dn:ready"](); eq(w.toWeb.map((x) => x[0]), ["dn:dark", "dn:win"]); eq(w.toWeb[0][1], { on: true });
  w.ev["portkey:dark"](false); eq(w.toWeb.at(-1), ["dn:dark", { on: false }]);
});
t("begin: opens view, anchors without turning (no yaw, z - 95)", () => {
  const w = world(); w.ev["pkdance:begin"](JSON.stringify(begin));
  eq(w.views(), 1); const a = w.calls.find((c) => c[0] === "anchor"); eq(a[1], { x: 10, y: 20, z: 100, camera: false });
});
t("no anchor → falls back to stopPlayerInput and logs", () => {
  const w = world({ noAnchor: true }); w.ev["pkdance:begin"](JSON.stringify(begin));
  eq(w.calls.includes("stopInput"), true); eq(w.logs.some((l) => /anchor not available/.test(l)), true);
});
const hit = (w, r, res) => w.web["dn:res"](JSON.stringify({ r, res }));
const moveMsgs = (w) => (w.web["dn:ready"] && w.web["dn:ready"](), w.toWeb).filter((x) => x[0] === "dn:move").map((x) => x[1]);
t("hit keeps dancing the same move without restart; result sent to server", () => {
  const w = world(); w.ev["pkdance:begin"](JSON.stringify(begin));
  hit(w, 0, "pf"); hit(w, 1, "gr"); hit(w, 2, "gd");
  eq(w.clips.filter((c) => c[0] !== "STOP"), [["/Game/A", { loop: true }]], "played once, keeps looping");
  eq(w.toServer.filter((x) => x[0] === "pkdance:res").map((x) => x[1]), [{ r: 0, res: "pf" }, { r: 1, res: "gr" }, { r: 2, res: "gd" }]);
  eq(moveMsgs(w), [{ name: "m1", on: true }]);
});
t("miss stops dancing; next hit starts the next move; cycle wraps", () => {
  const w = world(); w.ev["pkdance:begin"](JSON.stringify(begin));
  hit(w, 0, "pf"); hit(w, 1, "ms"); eq(w.clips.slice(-1), [["STOP"]]);
  hit(w, 2, "ms"); eq(w.clips.length, 2, "second miss does nothing more");
  hit(w, 3, "gr"); eq(w.clips.slice(-1), [["/Game/B", { loop: true, rate: 1.4 }]]);
  hit(w, 4, "ms"); hit(w, 5, "pf"); eq(w.clips.slice(-1), [["/Game/A", { loop: true }]], "wraps to first");
  eq(moveMsgs(w).map((m) => [m.name, m.on]), [["m1", true], ["m2", false], ["m2", true], ["m1", false], ["m1", true]]);
});
t("miss before ever dancing keeps the first move", () => {
  const w = world(); w.ev["pkdance:begin"](JSON.stringify(begin));
  hit(w, 0, "ms"); hit(w, 1, "pf"); eq(w.clips.slice(-1), [["/Game/A", { loop: true }]]);
});
t("clip refused with rate → retried without rate; refused again → logged", () => {
  const w = world({ clipFail: (c, o) => !(o && o.rate) && c !== "/Game/B" }); w.ev["pkdance:begin"](JSON.stringify(begin));
  hit(w, 0, "pf"); eq(w.logs.some((l) => /clip not played/.test(l)), false);
  hit(w, 1, "ms"); hit(w, 2, "pf"); eq(w.clips.slice(-2), [["/Game/B", { loop: true, rate: 1.4 }], ["/Game/B", { loop: true }]]);
  eq(w.logs.some((l) => /clip not played \/Game\/B/.test(l)), true);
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
t("host start sends no yaw", () => {
  const w = world(); w.ev["pkdance:win"](JSON.stringify({ room: null }));
  w.web["dn:act"](JSON.stringify({ type: "start" })); eq(w.toServer.pop(), ["pkdance:act", { type: "start" }]);
});
t("admin ▶ try plays clip then stops", () => {
  const w = world(); w.ev["pkdance:try"](JSON.stringify({ clip: "/Game/T", rate: 1.4, sec: 4 }));
  eq(w.clips.pop(), ["/Game/T", { loop: true, rate: 1.4 }]); w.flush(); eq(w.clips.pop(), ["STOP"]);
});
const invited = { from: "A", sec: 30, state: { room: null, invite: { from: "A", sec: 30 } } };
t("invited with window closed, no other menu → opens window with invite card", () => {
  const w = world(); w.ev["pkdance:invited"](JSON.stringify(invited)); eq(w.views(), 1);
  w.web["dn:ready"](); const win = w.toWeb.filter((x) => x[0] === "dn:win").map((x) => x[1]).pop(); eq(win.invite.from, "A"); eq(win.invited, true);
});
t("invited while another menu is open → no window, logged", () => {
  const w = world(); w.ev["portkey:uiOpen"](true); w.ev["pkdance:invited"](JSON.stringify(invited)); eq(w.views(), 0);
  eq(w.logs.some((l) => /another menu is open/.test(l)), true);
  w.ev["portkey:uiOpen"](false); w.ev["pkdance:invited"](JSON.stringify(invited)); eq(w.views(), 1);
});
t("own window open/close does not count as another menu", () => {
  const w = world(); w.ev["pkdance:win"](JSON.stringify({ room: null })); w.web["dn:act"](JSON.stringify({ type: "close" }));
  w.ev["pkdance:invited"](JSON.stringify(invited)); eq(w.views(), 2);
});
t("invited with window open → card in window, no second window", () => {
  const w = world(); w.ev["pkdance:win"](JSON.stringify({ room: null })); w.web["dn:ready"](); w.ev["pkdance:invited"](JSON.stringify(invited));
  eq(w.views(), 1); eq(w.toWeb.some((x) => x[0] === "dn:state" && x[1].invite) && w.toWeb.some((x) => x[0] === "dn:invited"), true);
});
console.log(`${pass}/${pass + fail} passed`); if (fail) process.exit(1);
