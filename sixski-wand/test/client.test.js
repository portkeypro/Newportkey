// เทสฝั่งผู้เล่น sixski-wand v1.0.1: node sixski-wand/test/client.test.js
const vm = require("vm"), fs = require("fs"), path = require("path");
const SRC = fs.readFileSync(path.join(__dirname, "..", "client", "main.js"), "utf8");
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log("ok  ", name); } catch (e) { fail++; console.log("FAIL", name, "-", e.message); } };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || ""} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`); };
function world(opt = {}) {
  let now = 1_000_000; const ev = {}, web = {}, keys = {}, calls = [], logs = [], toServer = [], toWeb = [], intervals = [], timeouts = [];
  const state = { broom: false, anchor: null };
  const LP = {
    setCastingEnabled: (v) => calls.push(["cast", v]), setAimEnabled: (v) => calls.push(["aim", v]),
    playClip: (c, o) => { calls.push(["clip", c.split("/").pop().split(".")[0], o]); return true; }, getAnchor: () => state.anchor,
    castingState: () => ({ holders: ["sixski-wand"] }),
  };
  if (opt.noApi) { delete LP.setCastingEnabled; delete LP.setAimEnabled; }
  const ctx = {
    console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => logs.push("W " + a.join(" ")), error: (...a) => logs.push("E " + a.join(" ")) },
    Date: { now: () => now }, Math, JSON, Number, String,
    setInterval: (f) => { intervals.push(f); return intervals.length; }, setTimeout: (f, ms) => { timeouts.push([now + ms, f]); return timeouts.length; }, clearTimeout: () => {},
    Events: { on: (n, f) => { ev[n] = f; }, emit: (n, v) => calls.push(["emit", n, v]), emitServer: (n, d) => toServer.push([n, JSON.parse(d)]) },
    Web: { createView: () => 7, on: (id, n, f) => { web[n] = f; }, emit: (id, n, d) => toWeb.push([n, d]), destroyView: () => calls.push(["destroy"]) },
    Key: { bind: (k, s, f) => { keys[k] = f; return true; }, unbind: (k) => { delete keys[k]; }, getLabel: (k) => k.toUpperCase() },
    LocalPlayer: LP, Broom: { isMounted: () => state.broom }, FlyingMount: { isMounted: () => false }, GroundMount: { isMounted: () => false },
  };
  vm.runInNewContext(SRC, ctx, { filename: "client.js" });
  const tick = (sec) => { for (let i = 0; i < sec; i++) { now += 1000; for (const t of timeouts.filter((x) => x[0] <= now)) { timeouts.splice(timeouts.indexOf(t), 1); t[1](); } intervals.forEach((f) => f()); } };
  const cfg = (d) => ev["pkwand:cfg"](JSON.stringify({ enabled: true, idleSec: 20, key: "mouse3", lockAim: true, anim: true, hint: true, ...d }));
  // เข้าเซิร์ฟ = ไม้เก็บ (v1.0.1) · drawn() = ตั้งค่าแล้วควักไม้ ล้างรายการเรียก
  const drawn = (d) => { cfg(d); keys[(d && d.key) || "mouse3"](); calls.length = 0; };
  return { ev, web, keys, calls, logs, toServer, toWeb, tick, cfg, drawn, state, ready: () => web["wh:ready"] && web["wh:ready"]() };
}
const casts = (w) => w.calls.filter((c) => c[0] === "cast").map((c) => c[1]);
t("says hello to server on start; nothing locked before cfg", () => { const w = world(); eq(w.toServer[0][0], "pkwand:hello"); w.tick(60); eq(casts(w), []); });
t("v1.0.1: joins with wand stowed, no clip played", () => { const w = world(); w.cfg(); eq(casts(w), [false]); eq(w.calls.some((c) => c[0] === "clip"), false); w.ready(); eq(w.toWeb.pop()[1].state, "on"); });
t("v1.0.1: clips never hold the last frame; cleared after 2s", () => {
  const w = world(); w.drawn(); w.tick(19); w.calls.length = 0; w.tick(1); const c = w.calls.find((x) => x[0] === "clip"); eq(c[2], { loop: false, hold: false });
  w.tick(2); eq(w.calls.some((x) => x[0] === "clip" && x[1] === ""), true);
});
t("v1.0.1: another clip within 2s is not cleared", () => { const w = world(); w.drawn(); w.tick(19); w.calls.length = 0; w.tick(1); w.ev["portkey:clipStart"](JSON.stringify({ by: "Portkey_Emote" })); w.tick(3); eq(w.calls.some((x) => x[0] === "clip" && x[1] === ""), false); });
t("idle 20s → stow: casting + aim off, stow clip, hint on", () => {
  const w = world(); w.drawn(); w.tick(19); eq(casts(w), []); w.tick(1);
  eq(casts(w), [false]); eq(w.calls.some((c) => c[0] === "aim" && c[1] === false), true);
  eq(w.calls.some((c) => c[0] === "clip" && c[1] === "Hu_BM_Wand_Unequip_anm" && c[2].loop === false), true);
  w.ready(); eq(w.toWeb.pop()[1].state, "on");
});
t("casting resets the timer", () => { const w = world(); w.drawn(); w.tick(15); w.ev["localSpellCast"]("x"); w.tick(15); eq(casts(w), []); w.tick(5); eq(casts(w), [false]); });
t("middle mouse draws: casting back on, draw clip, hint off, timer restarts", () => {
  const w = world(); w.drawn(); w.tick(20); w.keys.mouse3();
  eq(casts(w), [false, true]); eq(w.calls.some((c) => c[0] === "clip" && c[1] === "Hu_BM_Wand_Equip_anm"), true);
  w.ready(); eq(w.toWeb.pop()[1].state, "off"); w.tick(19); eq(casts(w), [false, true]); w.tick(1); eq(casts(w), [false, true, false]);
});
t("cast key while stowed flashes the hint", () => { const w = world(); w.cfg(); w.tick(20); w.ready(); w.keys.mouse1(); eq(w.toWeb.pop()[1].state, "flash"); });
t("no stow while on a broom or anchored; v1.0.1 stows right after getting off, no clip", () => {
  const w = world(); w.drawn(); w.state.broom = true; w.tick(60); eq(casts(w), []);
  w.state.broom = false; w.tick(1); eq(casts(w), [false]); eq(w.calls.some((c) => c[0] === "clip"), false);
  const w2 = world(); w2.drawn(); w2.state.anchor = { x: 1 }; w2.tick(60); eq(casts(w2), []);
  const w3 = world(); w3.state.broom = true; w3.cfg(); eq(casts(w3), []); w3.state.broom = false; w3.tick(1); eq(casts(w3), [false]);
});
t("another resource's clip (emote) → stow locks but plays no clip over it", () => {
  const w = world(); w.cfg(); w.ev["portkey:clipStart"](JSON.stringify({ by: "Portkey_Emote" })); w.tick(20);
  eq(casts(w), [false]); eq(w.calls.some((c) => c[0] === "clip"), false);
});
t("anim off / lockAim off respected", () => {
  const w = world(); w.cfg({ anim: false, lockAim: false }); w.tick(20);
  eq(w.calls.some((c) => c[0] === "clip"), false); eq(w.calls.filter((c) => c[0] === "aim").map((c) => c[1]), [true]);
});
t("admin turns off while stowed → unlocks; key change rebinds", () => {
  const w = world(); w.cfg(); w.tick(20); w.cfg({ enabled: false }); eq(casts(w), [false, true]); eq(!!w.keys.mouse3, false);
  w.cfg({ key: "g" }); eq(!!w.keys.g, true); eq(!!w.keys.mouse3, false);
});
t("no setCastingEnabled (old ArcaneMP) → never stows, logs once", () => {
  const w = world({ noApi: true }); w.cfg(); w.tick(60); eq(w.logs.filter((l) => /setCastingEnabled missing/.test(l)).length, 1);
  w.ev["pkwand:check"](); const r = w.toServer.pop(); eq(r[0], "pkwand:report"); eq(r[1].cast, false); eq(r[1].stowed, false);
});
t("/checkwand report", () => { const w = world(); w.cfg(); w.tick(20); w.ev["pkwand:check"](); const r = w.toServer.pop()[1]; eq([r.stowed, r.keyOk, r.cast, r.holders], [true, true, true, "sixski-wand"]); });
t("resource stop while stowed gives casting back", () => { const w = world(); w.cfg(); w.tick(20); w.ev["resourceStop"]("sixski-wand"); eq(casts(w), [false, true]); });
console.log(`${pass}/${pass + fail} passed`); if (fail) process.exit(1);
