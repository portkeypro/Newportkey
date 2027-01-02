// เทสฝั่งผู้เล่น sixski-party v1.2.0 (ปุ่ม L · เปลี่ยนปุ่ม · รูปหน้า): node sixski-party/test/client.test.js
const vm = require("vm"), fs = require("fs"), path = require("path");
const SRC = fs.readFileSync(path.join(__dirname, "..", "client", "main.js"), "utf8");
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log("ok  ", name); } catch (e) { fail++; console.log("FAIL", name, "-", e.message); } };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || ""} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`); };
function world(opt = {}) {
  const timers = [], ev = {}, web = {}, binds = [], unbinds = [], toWeb = [], logs = [], caps = [];
  let nextView = 1, busy = false, result = "";
  const ctx = {
    console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => logs.push("W " + a.join(" ")), error: (...a) => logs.push("E " + a.join(" ")) },
    setTimeout: (f, ms) => { timers.push(f); return timers.length; }, setInterval: () => 0, Date, Math, JSON,
    Events: { on: (n, f) => { ev[n] = f; }, emit: () => {}, emitServer: () => {} },
    Web: { createView: () => nextView++, on: (id, n, f) => { web[id + n] = f; }, emit: (id, n, d) => toWeb.push([id, n, d]), destroyView: () => {}, getScreenSize: () => ({ width: 1920, height: 1080 }) },
    Key: { bind: (k, s, f) => { binds.push(k); return true; }, unbind: (k) => { unbinds.push(k); return true; } },
    Game: { notify: () => {} },
    Camera: { capture: () => null },
    Portrait: opt.noPortrait ? undefined : { capture: (o) => { caps.push(o); busy = true; result = ""; return true; }, busy: () => busy, result: () => result, lastImage: () => "data:image/png;base64,AAA" },
  };
  vm.runInNewContext(SRC, ctx, { filename: "client.js" });
  const flush = (n = 5) => { for (let i = 0; i < n && timers.length; i++) { const fs2 = timers.splice(0); for (const f of fs2) f(); } };
  return { ctx, ev, web, binds, unbinds, toWeb, logs, caps, flush, finish: () => { busy = false; result = "OK"; } };
}
const state = (key) => JSON.stringify({ party: null, cfg: { key } });
t("binds L by default", () => { const w = world(); w.flush(1); w.ev["pkparty:state"](state("l")); eq(w.binds, ["l"]); });
t("admin changes key → old unbound, new bound, no restart", () => {
  const w = world(); w.flush(1); w.ev["pkparty:state"](state("l")); w.ev["pkparty:state"](state("o"));
  eq(w.binds, ["l", "o"]); eq(w.unbinds, ["l"]);
  if (!w.logs.some((l) => /key = O/.test(l))) throw new Error(w.logs.join("\n"));
});
t("same key again → no rebind", () => { const w = world(); w.flush(1); w.ev["pkparty:state"](state("l")); w.ev["pkparty:state"](state("L")); eq(w.binds, ["l"]); });
const win = { party: { id: 1, leader: 1, size: 2, max: 4, members: [{ id: 1, name: "A", me: true, on: true }, { id: 2, name: "B", on: true }, { id: 3, name: "C", on: false }] }, cfg: { key: "l" } };
t("opening window captures me (no subjectId) then mate (subjectId), skips offline", () => {
  const w = world(); w.flush(1); w.ev["pkparty:win"](JSON.stringify(win));
  eq(w.caps.length, 1); eq(w.caps[0].subjectId, undefined); eq(w.caps[0].framing, "face");
  w.finish(); w.flush(3);
  eq(w.caps.length, 2); eq(w.caps[1].subjectId, 2);
  w.finish(); w.flush(3); eq(w.caps.length, 2, "C offline not captured");
});
t("faces sent to window once it is ready", () => {
  const w = world(); w.flush(1); w.ev["pkparty:win"](JSON.stringify(win)); w.finish(); w.flush(3);
  w.web["2pt:ready"](); const faces = w.toWeb.filter((x) => x[1] === "pt:face"); eq(faces.map((x) => x[2].id), [1]);
});
t("cached faces not re-captured on reopen", () => {
  const w = world(); w.flush(1); w.ev["pkparty:win"](JSON.stringify(win)); w.finish(); w.flush(3); w.finish(); w.flush(3);
  const n = w.caps.length; w.ev["pkparty:win"](JSON.stringify(win)); w.flush(3); eq(w.caps.length, n);
});
t("no Portrait API → window still opens, no crash", () => { const w = world({ noPortrait: true }); w.flush(1); w.ev["pkparty:win"](JSON.stringify(win)); eq(w.caps.length, 0); });
console.log(`${pass}/${pass + fail} passed`); if (fail) process.exit(1);
