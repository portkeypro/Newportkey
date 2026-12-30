// v2.15.0 แกนลากของในมือ: หาทิศมือ 4 คลิก · ลาก · กล้อง · จำทิศข้ามท่า (เครื่องผู้เล่นจำลอง) + เซิร์ฟ: node --test Portkey_Bag/test/holdgizmo.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs"), path = require("path"), os = require("os"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
const W = 1920, H = 1080, RAD = Math.PI / 180;

// ---- คณิตของตัวจำลองเขียนแยกด้วย quaternion ไม่ใช้สูตรเดียวกับตัวที่ทดสอบ ----
const qm = ([a, b, c, d], [w, x, y, z]) => [a * w - b * x - c * y - d * z, a * x + b * w + c * z - d * y, a * y - b * z + c * w + d * x, a * z + b * y - c * x + d * w];
const qa = (ax, deg) => { const t = deg * RAD / 2, s = Math.sin(t); return [Math.cos(t), ax[0] * s, ax[1] * s, ax[2] * s]; };
const qv = (q, v) => qm(qm(q, [0, ...v]), [q[0], -q[1], -q[2], -q[3]]).slice(1);
const conj = ([w, x, y, z]) => [w, -x, -y, -z];
const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
// UE: หันรอบ z แล้วก้ม/เงย (เงย = หน้าขึ้น) แล้วตะแคง
const ue = (p, y, r) => qm(qm(qa(Z, y), qa(Y, -p)), qa(X, -r));
const ENGINE = { s: (o) => ue(o.pitch, o.yaw, o.roll), a: (o) => ue(-o.pitch, -o.yaw, -o.roll), p: (o) => ue(-o.pitch, o.yaw, -o.roll), y: (o) => ue(o.pitch, -o.yaw, o.roll), b: (o) => conj(ue(o.pitch, o.yaw, o.roll)) };
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const o3 = (p) => ({ x: p[0], y: p[1], z: p[2] });

/** เครื่องผู้เล่นจำลอง: มือหมุนไปทางไหนก็ได้ กระดูกติดมือ ของติดจุดถือ */
function game(opt = {}) {
  const on = {}, view = {}, sent = [], log = [], local = [], shapes = new Map(); let pose = null, tick = null, clock = 1e6, off = null;
  const g = { yaw: opt.yaw ?? 40, hand: opt.hand || qm(qa(Z, 70), qm(qa(Y, 35), qa(X, 110))), sock: opt.sock || qm(qa(X, 20), qa(Z, 160)), at: [500, -300, 120], mid: opt.mid || [0.5, 1, 6], engine: opt.engine || "a", bones: opt.bones !== false, sent, log, local, shapes, side: "r" };
  const BONES = { hand_r: [0, 0, 0], index_01_r: [9, 3, 1], pinky_01_r: [8, -3.5, 0.5], hand_l: [0, 0, 0], index_01_l: [9, 3, 1], pinky_01_l: [8, -3.5, 0.5] };
  const SOCK = [6, 0, -2];
  const boneAt = (n) => { if (/^SKT_(Right|Left)HandSocket$/.test(n)) return add(g.at, qv(g.hand, SOCK)); return g.bones && BONES[n] ? add(g.at, qv(g.hand, BONES[n])) : null; };
  const ctx = { Date: { now: () => clock }, Math, JSON, Number, Object, Array, String, console: { warn: (...a) => log.push(a.join(" ")), log() {} },
    setInterval: (f) => { tick = f; return 1; }, clearInterval: () => { tick = null; }, setTimeout() {}, clearTimeout() {},
    Events: { on: (n, f) => (on[n] ||= []).push(f), emit: (n, v) => { local.push([n, v]); (on[n] || []).forEach((f) => f(v)); }, emitServer: (n, d) => sent.push([n, JSON.parse(JSON.stringify(d))]) },
    Web: { createView: () => { if (opt.noView) throw new Error("no view"); return 9; }, destroyView: () => log.push("destroy"), on: (id, n, f) => { view[n] = f; }, emit: (id, n, d) => { if (n === "h:state") g.state = JSON.parse(JSON.stringify(d)); else if (n === "h:boot") g.boot = d; }, getScreenSize: () => ({ width: W, height: H }) },
    Camera: { activate: (p) => { pose = p; g.activated = (g.activated || 0) + 1; if (!(opt.stubborn && g.camOn)) g.stolen = false; if (opt.never) g.stolen = true; g.camOn = true; }, setPose: (p) => { pose = p; }, restore: () => { g.camOn = false; }, worldToScreen: (p) => { const q = px([p.x, p.y, p.z]); return q && { x: q.x / W, y: q.y / H }; } },
    Shapes: { create: (k, o) => { if (opt.oldLine && o.type === "line" && o.start) throw new Error("start"); shapes.set(k, o); }, update: (k, o) => shapes.set(k, { ...shapes.get(k), ...o }), destroy: (k) => shapes.delete(k) },
    World: { worldObjectState: (id) => g.kitState ? g.kitState(id) : null },
    Game: { lockControls: (v) => { g.locked = v; } },
    LocalPlayer: { getPosition: () => o3(g.at), getRotation: () => ({ pitch: 0, yaw: g.yaw, roll: 0 }), getBonePosition: (n) => { const p = boneAt(n); return p && o3(p); }, equipProp: (p, o) => { if (opt.noBall) return false; g.ball = o.offset; log.push("ball on"); return true; }, clearProp: () => { g.ball = null; log.push("ball off"); return true; },
      setPropOffset: (...a) => { if (typeof a[0] === "string") { if (!g.ball) return false; g.ball = { ...a[1] }; return true; } const [pitch, yaw, roll, x, y, z, scale] = a; off = { pitch, yaw, roll, x, y, z, scale }; return true; } } };
  // กล้องไล่ดูเดิมที่แย่งจอ: ห่าง 2.3 เมตร มองตัวละครตรงๆ
  const PREVIEW = { position: { x: 700, y: -190, z: 130 }, rotation: { pitch: -6, yaw: 209 } };
  function px(p) {
    const pose = g.stolen ? PREVIEW : g.pose();
    const y = pose.rotation.yaw * RAD, t = pose.rotation.pitch * RAD, d = [p[0] - pose.position.x, p[1] - pose.position.y, p[2] - pose.position.z];
    const dep = d[0] * Math.cos(t) * Math.cos(y) + d[1] * Math.cos(t) * Math.sin(y) + d[2] * Math.sin(t); if (dep < 3) return null;
    const k = W / 2 / Math.tan(35 * RAD) / dep;
    return { x: W / 2 + (d[1] * Math.cos(y) - d[0] * Math.sin(y)) * k, y: H / 2 - (d[2] * Math.cos(t) - (d[0] * Math.cos(y) + d[1] * Math.sin(y)) * Math.sin(t)) * k };
  }
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(ROOT, "client/holdgizmo.js"), "utf8"), ctx);
  g.pose = () => pose; g.px = px; g.cam = () => pose; g.off = () => off;
  g.sock3 = () => boneAt("SKT_RightHandSocket"); g.world = () => qm(g.hand, g.sock);   // ทิศจริงของจุดถือ
  /** กลางของจริงในโลก ตามที่เกมวาด */
  g.mir = (v) => (opt.mirror ? [v[0], v[1], -v[2]] : v);   // จุดถือที่เกมสะท้อนมา
  /** จุดที่คนจะคลิกตอนหาทิศ: กลางลูกบอล (จุดยึดไม่ตรงกลางพอดี) หรือปลายแท่ง */
  g.target = () => { const b = g.ball; if (!b) return g.middle(); const s = b.scale, local = typeof s === "number" ? [0.5, 0, 3] : [(opt.end || 1) * 12 * s.x, 0, 8 * s.z]; return add(g.sock3(), qv(g.world(), g.mir(add([b.x, b.y, b.z], qv(ENGINE[g.engine](b), local))))); };
  g.middle = () => add(g.sock3(), qv(g.world(), g.mir(add([off.x, off.y, off.z], qv(ENGINE[g.engine](off), g.mid), off.scale))));
  g.turn = () => qm(g.world(), ENGINE[g.engine](off));
  g.ev = (n, d) => (on[n] || []).forEach((f) => f(typeof d === "boolean" ? d : JSON.stringify(d)));
  g.v = (n, d) => view[n] && view[n](JSON.stringify(d || {}));
  g.wait = (ms = 1500) => { for (let t = 0; t < ms; t += 33) { clock += 33; if (tick) tick(); } };
  g.mouse = (n, p, x = {}) => g.v(n, { x: p.x / W, y: p.y / H, ...x });
  g.sh = (k) => shapes.get(`Portkey_Bag:hg:${k}`);
  g.open = (d = {}) => { g.ev("pkbag:gizmo", { on: true, name: "แก้ว", inLib: true, hold: { hand: "r" }, pose: "", defPose: "/Game/a.a", poses: [{ path: "/Game/p.p", name: "ดื่ม" }], axes: {}, mid: null, frozen: true, ...d }); g.v("h:ready"); g.wait(); };
  g.click = (err = [0, 0]) => { const p = px(g.target()); g.mouse("h:down", { x: p.x + err[0], y: p.y + err[1] }); g.v("h:up"); g.wait(); };
  g.calibrate = (noise = () => [0, 0]) => { let n = 0; do { g.click(noise(n)); n++; } while (g.state.cal && !g.state.cal.bad && n < 9); if (!g.state.cal) { g.v("h:op", { op: "mid" }); g.wait(); g.click(); g.click(); } return n; };   // แล้วตั้งจุดกลางของด้วย
  g.hub = () => { const c = g.sh("hub").center; return [c.x, c.y, c.z]; };
  g.tip = (k) => { const c = g.sh(`tip:${k}`).center; return [c.x, c.y, c.z]; };
  g.dragTo = (from, to, n = 12, shift = false) => { g.mouse("h:move", from); g.mouse("h:down", from); for (let i = 1; i <= n; i++) g.mouse("h:move", { x: from.x + (to.x - from.x) * i / n, y: from.y + (to.y - from.y) * i / n }, { shift }); g.v("h:up"); g.wait(100); };
  g.running = () => !!tick; g.last = (n) => { const m = sent.filter((x) => x[0] === n).pop(); return m && m[1]; };
  return g;
}
function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; }
const randQ = (r) => { const q = [0, 0, 0, 0].map(() => r() * 2 - 1), l = Math.hypot(...q); return q.map((v) => v / l); };
/** ลูกศรอยู่กลางของ และขยับของแล้วเกมวาดไปทางลูกศรจริงแค่ไหน */
function check(g) {
  const err = dist(g.hub(), g.middle()), c = g.middle(), t = g.tip("u"), way = add(t, g.hub(), -1), l = Math.hypot(...way), a = g.px(g.hub()), b = g.px(t);
  g.dragTo(b, { x: b.x + (b.x - a.x) * 0.5, y: b.y + (b.y - a.y) * 0.5 });
  const m = add(g.middle(), c, -1), ln = Math.hypot(...m);
  return { err, len: ln / (l * 0.5), ang: Math.acos(Math.min(1, m.reduce((s, v, i) => s + v * way[i], 0) / ln / l)) / RAD };
}

test("ลูกบอล 4 คลิก + แท่ง 2 คลิก: หาทิศมือถูกทุกแบบการหมุนของเกม และมือหันทางไหนก็ได้", () => {
  const r = rng(7); let bad = [], four = 0;
  for (let i = 0; i < 60; i++) {
    const engine = Object.keys(ENGINE)[i % 5], g = game({ engine, mirror: i % 3 === 0, end: i % 2 ? 1 : -1, hand: randQ(r), sock: randQ(r), yaw: r() * 360, mid: [r() * 4 - 2, r() * 4 - 2, 3 + r() * 8] });
    g.open(); if (g.calibrate() === 6) four++;
    if (g.state.cal) { bad.push([i, engine, "retry"]); continue; }
    const c = check(g); if (c.err > 0.6 || c.ang > 3 || Math.abs(c.len - 1) > 0.12) bad.push([i, engine, c]);
  }
  assert.ok(bad.length <= 1, JSON.stringify(bad));
  assert.ok(four >= 42, `six clicks ${four}/60`);
  assert.ok(bad.every((b) => b[2] === "retry"), JSON.stringify(bad));
});

test("มองไม่เห็นลูกบอล: กดย้ายไปอีกฝั่งหรือเปลี่ยนมุมกล้องกี่ครั้งก็ได้ ทิศยังถูก", () => {
  const r = rng(33); let solved = 0;
  for (let i = 0; i < 24; i++) {
    const g = game({ engine: Object.keys(ENGINE)[i % 5], mirror: i % 4 === 0, hand: randQ(r), sock: randQ(r), yaw: r() * 360 }); g.open();
    for (let n = 0; g.state.cal && !g.state.cal.bad && n < 9; n++) {
      const was = { ...g.ball }, yaw = g.cam().rotation.yaw, hops = Math.floor(r() * 4);
      for (let k = 0; k < hops; k++) { g.v("h:op", { op: "hop" }); g.wait(700); }
      if (n > 0 && n < 4) { const k = "xyz"[n - 1]; assert.equal(g.ball[k], hops % 2 ? -was[k] : was[k]); } else assert.deepEqual({ ...g.ball }, was);
      if (hops && (n === 0 || n > 3)) assert.notEqual(g.cam().rotation.yaw, yaw);
      const p = g.px(g.target()); assert.ok(p && p.x > 0 && p.x < W && p.y > 0 && p.y < H, `ลูกบอลอยู่ในจอ ${JSON.stringify(p)}`); g.click();
    }
    if (g.state.cal) continue; solved++;
    g.v("h:op", { op: "mid" }); g.wait(); g.click(); g.click(); const c = check(g); assert.ok(c.err < 0.6 && c.ang < 3, JSON.stringify([i, c]));
  }
  assert.ok(solved >= 20, `solved ${solved}/24`);
});

test("คลิกพลาดกลางของไปเล็กน้อย ลูกศรยังไปทางเดียวกับของ", () => {
  const r = rng(21), out = []; let retry = 0;
  for (let i = 0; i < 40; i++) {
    const g = game({ engine: i % 2 ? "a" : "s", hand: randQ(r), sock: randQ(r), yaw: r() * 360, mid: [0, 0, 6] });
    g.open(); g.calibrate(() => [(r() - 0.5) * 14, (r() - 0.5) * 14]);
    if (g.state.cal) { retry++; continue; }
    out.push(check(g).ang);
  }
  out.sort((a, b) => a - b);
  assert.ok(retry <= 4, `retry ${retry}`); assert.ok(out[Math.floor(out.length * 0.9)] < 8, `p90 ${out[Math.floor(out.length * 0.9)]}`); assert.ok(out.at(-1) < 20, `max ${out.at(-1)}`);
});

test("กล้องไล่ดูแย่งจอหลังเปิดแกน: ดึงกลับเอง แล้วหาทิศถูก", () => {
  for (const stubborn of [false, true]) {
    const g = game({ stubborn }); g.ev("pkbag:gizmo", { on: true, hold: { hand: "r" }, poses: [], axes: {}, frozen: true }); g.v("h:ready"); g.wait(40); g.stolen = true;
    g.wait(200); g.v("h:down", { x: 0.5, y: 0.5 }); assert.ok(!g.state.cal || g.state.cal.n === 1, "กล้องยังไม่ขึ้น ไม่รับคลิก");
    g.wait(3000); assert.equal(g.stolen, false, "ดึงกลับแล้ว"); assert.equal(g.state.cam, 1); assert.equal(g.calibrate(), 6);
    const c = check(g); assert.ok(c.err < 0.6 && c.ang < 3, JSON.stringify(c));
    // โดนแย่งระหว่างลาก แล้วหมุนกล้องได้ต่อ
    g.stolen = true; g.wait(3000); assert.equal(g.stolen, false); const n = g.activated; g.v("h:orbit", { dx: 200, dy: 40 }); g.wait(2000); assert.equal(g.activated, n, "ขึ้นจอแล้วไม่เปิดกล้องซ้ำ");
    g.ev("pkbag:holdcheck"); assert.equal(g.last("pkbag:holdcheck").saw, "yes"); assert.ok(g.last("pkbag:holdcheck").pulls > 0);
  }
  const x = game({ never: true }); x.open(); x.wait(6000); assert.equal(x.state.cam, -1); assert.equal(x.state.cal, null, "ไม่เริ่มให้คลิก");
  x.v("h:op", { op: "cancel" }); assert.ok(!x.running()); x.ev("pkbag:holdcheck"); assert.equal(x.last("pkbag:holdcheck").saw, "no");
});

test("มือที่สองไม่ต้องคลิกแท่ง · ซ่อนของจริงตอนหาทิศ · ลูกบอลหายหลังเสร็จ · ใส่ลูกบอลไม่ได้มีข้อความบอก", () => {
  const g = game(); g.open(); assert.equal(g.off().scale, 0.01); assert.ok(g.ball); assert.equal(g.state.cal.of, 6); assert.equal(g.calibrate(), 6); assert.equal(g.ball, null); assert.equal(g.off().scale, 1);
  const axes = { r: g.sent.find((x) => x[1].axes)[1].axes }, l = game(); l.open({ axes, hold: { hand: "l" } }); assert.equal(l.state.cal.of, 4);
  for (let i = 0; i < 4; i++) l.click(); assert.equal(l.state.cal, null);
  const c = game(); c.open(); c.v("h:op", { op: "cancel" }); assert.equal(c.ball, null, "ยกเลิกแล้วลูกบอลไม่ค้างในมือ");
  const n = game({ noBall: true }); n.open(); n.wait(7000); assert.equal(n.state.cal.lost, true); n.v("h:down", { x: 0.5, y: 0.5 }); assert.equal(n.state.cal.n, 1);
  g.ev("pkbag:holdcheck"); assert.ok(g.last("pkbag:holdcheck").cal.off < 0.5);
});

const ready = (opt, d) => { const g = game(opt); g.open(d); g.calibrate(); assert.equal(g.state.cal, null); return g; };
test("วงแหวน: ของหมุนตามเมาส์ กลางของอยู่ที่เดิม · จุดขาว: ขนาด · Shift ละเอียด", () => {
  for (const engine of ["a", "s", "b"]) {
    const g = ready({ engine });
    for (const k of ["yaw", "pitch", "roll"]) {
      const c = g.middle(), q0 = g.turn(), a = g.sh(`ring:${k}:3`).start, b = g.sh(`ring:${k}:6`).start, P = (p) => [p.x, p.y, p.z];
      const u = add(P(a), c, -1), v = add(P(b), c, -1), deg = Math.acos(u.reduce((s, n, i) => s + n * v[i], 0) / Math.hypot(...u) / Math.hypot(...v)) / RAD;
      g.dragTo(g.px(P(a)), g.px(P(b)), 25);
      assert.ok(dist(g.middle(), c) < 0.4, `${engine} ${k} กลางของเลื่อน ${dist(g.middle(), c)}`);
      // หมุนจริงในเกม: จุดที่จับไปอยู่จุดที่ปล่อย
      const d = qm(g.turn(), conj(q0)), w = qv(d, u); assert.ok(dist(w, v) < 1.2, `${engine} ${k} ${dist(w, v)} (${deg}°)`);
    }
  }
  const g = ready(), t = g.px(g.tip("size")), h = g.px(g.hub()), c = g.middle(), far = { x: t.x + (t.x - h.x) * 0.5, y: t.y + (t.y - h.y) * 0.5 };
  g.dragTo(t, far); assert.ok(g.state.hold.scale > 1.4 && g.state.hold.scale < 1.85, String(g.state.hold.scale)); assert.ok(dist(g.middle(), c) < 0.2);
  g.v("h:op", { op: "undo" }); g.wait(100); assert.equal(g.state.hold.scale, 1);
  const c1 = g.middle(), a = g.px(g.hub()), r = g.px(g.tip("r")), to = { x: r.x + (r.x - a.x) * 0.6, y: r.y + (r.y - a.y) * 0.6 };
  g.dragTo(r, to); const full = dist(g.middle(), c1); g.v("h:op", { op: "undo" }); g.wait(100); g.dragTo(r, to, 12, true); const fine = dist(g.middle(), c1);
  assert.ok(Math.abs(fine / full - 0.2) < 0.05, `${fine} / ${full}`);
});

test("ตัวเลข ย้อน เริ่มใหม่ บันทึก ยกเลิก", () => {
  const g = ready({}, { hold: { hand: "l", scale: 0.8, ox: 3, rp: 10 }, pose: "none" });
  assert.deepEqual(g.state.hold, { scale: 0.8, ox: 3, oy: 0, oz: 0, rp: 10, ry: 0, rr: 0 }, "ค่าที่บันทึกไว้เดิมยังอยู่หลังหาทิศ");
  g.v("h:op", { op: "num", k: "ox", v: 999 }); assert.equal(g.state.hold.ox, 50);
  g.v("h:op", { op: "num", k: "ox", v: "abc" }); assert.equal(g.state.hold.ox, 50);
  g.v("h:op", { op: "num", k: "__proto__", v: 1 });
  g.v("h:op", { op: "reset" }); assert.equal(g.state.hold.ox, 0); assert.equal(g.state.hold.scale, 1);
  g.v("h:op", { op: "undo" }); g.v("h:op", { op: "undo" }); assert.equal(g.state.hold.ox, 3); assert.equal(g.state.undo, 0);
  g.v("h:op", { op: "undo" }); assert.equal(g.state.hold.ox, 3);
  g.v("h:op", { op: "save" });
  assert.deepEqual(g.last("pkbag:gizmoDone"), { save: true, hold: { hand: "l", scale: 0.8, ox: 3, oy: 0, oz: 0, rp: 10, ry: 0, rr: 0 }, pose: "none" });
  assert.ok(!g.running() && !g.camOn && g.locked === false && g.shapes.size === 0 && g.log.includes("destroy"));
  const c = game(); c.open(); c.v("h:op", { op: "cancel" }); assert.equal(c.last("pkbag:gizmoDone").save, false); assert.ok(!c.running());
  const m = game(); m.open(); m.ev("portkey:uiOpen", false); assert.equal(m.last("pkbag:gizmoDone").save, false); assert.ok(!m.running() && !m.camOn);
  const f = game({ noView: true }); f.ev("pkbag:gizmo", { on: true, hold: {} }); assert.equal(f.last("pkbag:gizmoDone").failed, true); assert.ok(!f.camOn && !f.locked);
});

test("กล้อง: หมุนรอบมือได้ทุกมุม ซูมได้ มือไม่หลุดกลางจอ", () => {
  const g = ready(), mid = () => { const p = g.px(g.sock3()); return Math.hypot(p.x - W / 2, p.y - H / 2); };
  const far = () => dist([g.cam().position.x, g.cam().position.y, g.cam().position.z], g.sock3());
  for (const v of ["front", "back", "left", "right", "top"]) { g.v("h:op", { op: "view", v }); g.wait(66); assert.ok(mid() < 2, v); }
  assert.ok(g.cam().rotation.pitch < -80);
  g.v("h:orbit", { dx: 0, dy: -500 }); g.wait(66); assert.ok(g.cam().rotation.pitch > 40, "มองจากข้างล่าง"); assert.ok(mid() < 2);
  const y = g.cam().rotation.yaw; g.v("h:orbit", { dx: 300, dy: 0 }); g.wait(66); assert.notEqual(g.cam().rotation.yaw, y);
  const d = far(); g.v("h:zoom", { d: -1 }); g.wait(66); assert.ok(far() < d);
});

test("จำทิศ (ไม่มีของจิ๋ว): จำแยกตามท่า · อ่านกระดูกไม่ได้ = จำแยกตามท่า", () => {
  const g = ready(), axes = { r: g.sent.find((x) => x[0] === "pkbag:gizmoAxes" && x[1].hand)[1].axes }; assert.ok(axes.r.bones, "จำเทียบกับกระดูก");
  g.v("h:op", { op: "pose", v: "/Game/p.p" });
  assert.deepEqual(JSON.parse(g.local.find((x) => x[0] === "pkbag:preview")[1]), { clips: ["/Game/p.p"], seconds: 30, keep: true, freeze: true });
  g.hand = qm(qa(X, 75), g.hand); g.at = add(g.at, [10, 5, 30]); g.wait(5000);
  assert.ok(g.state.cal, "ท่าใหม่ไม่เชื่อทิศจากท่าเดิม");
  // เปิดใหม่อีกวัน ท่าอื่น ตัวหันทางอื่น
  const h = game({ yaw: -120, hand: qm(qa(Y, -80), qa(Z, 33)) }); h.open({ axes, mid: g.last("pkbag:gizmoAxes").mid || g.mid });
  assert.equal(h.state.cal, null); const k = check(h); assert.ok(k.ang < 3 && k.err < 0.6, JSON.stringify(k));
  // ไม่มีกระดูก
  const n = ready({ bones: false }), saved = { r: n.sent.find((x) => x[1].hand)[1].axes }; assert.ok(!saved.r.bones && saved.r.poses["-"]);
  n.v("h:op", { op: "pose", v: "/Game/p.p" }); n.wait(1500); assert.ok(n.state.cal, "ท่าใหม่ต้องหาใหม่");
  const z = game({ bones: false }); z.open({ axes: saved }); assert.equal(z.state.cal, null, "ท่าเดิมจำได้");
  // จำข้ามท่าไม่ได้จริง (จุดถือหมุนต่างจากกระดูก): หาใหม่แล้วจำแยกตามท่า ไม่วนถาม
  const w = game({ sock: qm(qa(X, 100), qa(Z, 10)) }); w.open({ axes, pose: "/Game/p.p" }); assert.ok(w.state.cal);
  w.calibrate(); const la = w.sent.filter((x) => x[1].hand).pop()[1].axes; assert.ok(la.loose && !la.bones && la.poses["/Game/p.p"]);
});

/** ของจิ๋วติดมือ: เกมวางตามทิศจริงของจุดถือ */
const kit = (g, how = "") => { g.kitState = (id) => { const i = id - 100, v = [0, 0, 0]; if (i < 0 || i > 3 || how === "missing") return null; if (i) v[i - 1] = 45; const w = how === "still" ? v : qv(g.world(), g.mir(v)); return { actorLive: true, actorPosition: o3(add(how === "far" ? [0, 0, 0] : g.sock3(), w)) }; }; return { hand: "r", ids: [100, 101, 102, 103] }; };
test("เกมบอกทิศเอง: ไม่ต้องคลิกลูกบอล เปลี่ยนท่าแล้วจุดถือหมุน แกนยังอยู่ที่ของ ทุกแบบการหมุน", () => {
  const r = rng(5);
  for (let i = 0; i < 40; i++) {
    const engine = Object.keys(ENGINE)[i % 5], g = game({ engine, mirror: i % 4 === 0, hand: randQ(r), sock: randQ(r), yaw: r() * 360, mid: [0, 0, 0] });
    g.open({ kit: kit(g), axes: { r: { bones: { names: ["hand_r", "index_01_r", "pinky_01_r"], d: [9.5, 8.7, 6.6], k: K, rot: engine, pose: "/Game/other.other" } } }, hold: { hand: "r", ox: 20, oy: -12, oz: 15, scale: 0.5 } });
    assert.equal(g.state.cal, null); let c = check(g); assert.ok(c.err < 0.1 && c.ang < 1, JSON.stringify([i, c]));
    g.v("h:op", { op: "pose", v: "/Game/p.p" }); g.sock = randQ(r); g.hand = randQ(r); g.wait(2500); assert.equal(g.state.cal, null); c = check(g); assert.ok(c.err < 0.1 && c.ang < 1, JSON.stringify([i, c]));
    g.hand = qm(qa(X, 20), g.hand); g.wait(100); assert.ok(dist(g.hub(), g.middle()) < 0.1, "มือขยับ แกนตาม");
  }
});
test("เกมบอกทิศเอง: ครั้งแรกคลิกแค่ปลายแท่ง · ของจิ๋วใช้ไม่ได้ = คลิกลูกบอลแบบเดิม · คลิกเองไว้ไม่ตรงกัน เชื่อที่คลิก", () => {
  for (const engine of Object.keys(ENGINE)) { const g = game({ engine, mid: [0, 0, 0] }); g.open({ kit: kit(g) }); assert.deepEqual([g.state.cal.n, g.state.cal.of, g.state.cal.rod], [1, 2, true]); let n = 0; while (g.state.cal && n++ < 5) g.click(); assert.equal(g.state.cal, null); const c = check(g); assert.ok(c.err < 0.6 && c.ang < 3, engine + JSON.stringify(c)); }
  for (const how of ["missing", "still", "far"]) { const g = game(); g.open({ kit: kit(g, how) }); g.wait(4000); assert.equal(g.state.cal.of, 6, how); assert.equal(g.state.cal.n, 1); g.calibrate(); assert.ok(check(g).err < 0.6); g.ev("pkbag:holdcheck"); assert.equal(g.last("pkbag:holdcheck").auto, how); }
  const a = ready(), axes = { r: a.sent.find((x) => x[1].axes)[1].axes }, b = game(), k = kit(b), real = b.kitState; b.kitState = (id) => { const s = real(id); if (s && id > 100) { const p = s.actorPosition, o = b.sock3(); s.actorPosition = o3(qv(qa(X, 90), [p.x - o[0], p.y - o[1], p.z - o[2]]).map((v, i) => v + o[i])); } return s; };
  b.open({ kit: k, axes, mid: b.mid }); assert.equal(b.state.cal, null); assert.ok(dist(b.hub(), b.middle()) < 0.6); b.ev("pkbag:holdcheck"); assert.equal(b.last("pkbag:holdcheck").auto, "differs");
});

test("เปลี่ยนมือ · ตั้งจุดกลางของ · ยกเลิกระหว่างคลิก · เกมรุ่นเส้นแบบเก่า", () => {
  const g = ready(); g.v("h:op", { op: "num", k: "oz", v: 5 }); g.v("h:op", { op: "hand", v: "l" });
  assert.equal(g.last("pkbag:gizmoHand").hand, "l"); assert.equal(g.last("pkbag:gizmoHand").hold.oz, 5); g.wait(1500); assert.ok(g.state.cal, "มือซ้ายยังไม่เคยหา");
  g.v("h:op", { op: "hand", v: "b" }); g.wait(1500); assert.equal(g.state.cal, null, "สองมือจับที่มือขวาซึ่งหาแล้ว");
  const axes = { r: g.sent.find((x) => x[1].hand && x[1].axes)[1].axes }, m = game({ mid: [1, 2, 9] }); m.open({ axes });
  assert.ok(dist(m.hub(), m.middle()) > 5, "ยังไม่รู้กลางของชิ้นใหม่"); m.v("h:op", { op: "mid" }); m.wait(); assert.equal(m.state.cal.of, 2); m.click(); m.click();
  assert.equal(m.state.cal, null); assert.ok(dist(m.hub(), m.middle()) < 0.6, String(dist(m.hub(), m.middle())));
  m.v("h:op", { op: "axes" }); m.v("h:op", { op: "cancel" }); assert.equal(m.state.cal, null); assert.ok(m.running(), "ยกเลิกการคลิกแล้วลากต่อได้"); m.wait(100); assert.equal(m.off().x, 0);
  const o = game({ oldLine: true }); o.open({ axes }); o.wait(200); assert.ok(o.sh("ax:f").from && o.sh("ring:yaw:3").from);
});

// ---------------------------------------------------------------------
// เซิร์ฟ
// ---------------------------------------------------------------------
function server(saved) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "baghg-")), dir = path.join(tmp, "resources", "Portkey_Bag");
  for (const d of ["defaults", "gamedata", "data"]) fs.mkdirSync(path.join(dir, d), { recursive: true });
  fs.writeFileSync(path.join(dir, "package.json"), "{}");
  for (const f of ["items.json", "library.json"]) fs.copyFileSync(path.join(ROOT, "defaults", f), path.join(dir, "defaults", f));
  for (const f of ["anims.tsv", "props.tsv"]) fs.copyFileSync(path.join(ROOT, "gamedata", f), path.join(dir, "gamedata", f));
  if (saved) for (const d of [path.join(dir, "data"), path.join(tmp, "data", "Portkey_Bag"), path.join(tmp, "data", "portkey_bag")]) { fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, "settings.json"), JSON.stringify(saved)); }
  const objs = { n: 100, live: new Map() }, pages = [], page = [], on = {}, cl = {}, perm = { ok: true };
  const host = { registerPage: (d) => { pages.push(d); return true; }, can: () => perm.ok, log() {}, notify() {}, sidOf: (p) => p.id, findPlayer: () => null, outranks: () => true, pageEvent: (p, id, ev, d) => page.push([ev, d]), release() {}, hold() {}, refreshPage() {}, registerPerms() {}, menuKey: () => "home" };
  const mk = (id) => ({ id, nickname: "A" + id, accountId: "a" + id, out: [], chat: [], equips: [], location: () => ({ x: 0, y: 0, z: 0, yaw: 0 }), emit(n, d) { this.out.push([n, JSON.parse(d)]); }, sendChat(t) { this.chat.push(t); }, clearProp() { this.held = null; }, equipProp(p, o) { this.held = [p, o]; this.equips.push([p, o]); } });
  const p = mk(7), q = mk(8);
  const ctx = { require, process: { cwd: () => tmp }, __dirname: path.join(dir, "server"), console: { log() {}, warn() {}, error() {} }, setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {}, Date, Math, JSON,
    Events: { on: (n, f) => (on[n] ||= []).push(f), onClient: (n, f) => { cl[n] = f; }, emit() {} }, Exports: { get: (r) => { if (r !== "sixski-admin") throw new Error("no"); return host; }, register() {} }, PlayerManager: { getAll: () => [p, q] }, WorldObject: { create(k, m, o) { if (objs.fail) return null; const x = { id: ++objs.n, key: k, ...o, attachTo(t, off, rot) { this.on = [t, off, rot]; return !objs.refuse; }, setVirtualWorld(w, a) { this.area = a; } }; objs.live.set(k, x); return x; }, destroy: (k) => objs.live.delete(k) }, Character: { create: () => ({}), destroy() {} } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "server/main.js"), "utf8"), ctx); vm.runInContext("startUp();", ctx);
  return { objs, p, q, page, perm, act: (t, d, who = p) => pages[0].act(who, t, d), cl: (n, d, who = p) => cl[n](who, d), ev: (n, ...a) => (on[n] || []).forEach((f) => f(...a)), run: (c) => JSON.parse(vm.runInContext(`JSON.stringify(${c})`, ctx) || "null"), gz: (who = p) => who.out.filter((x) => x[0] === "pkbag:gizmo").pop() };
}
const K = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
test("เซิร์ฟ: เปิด ปรับ จำทิศ บันทึกลงคลัง", () => {
  const s = server(), ent = s.run("library.props[0]"), poses = s.run("library.anims.length");
  s.act("gizmoStart", { prop: ent.path }); assert.equal(s.gz(), undefined, "ต้องเปิดไล่ดูก่อน");
  s.act("preview", { prop: ent.path, browse: true }); s.act("gizmoStart", { prop: ent.path, name: ent.name, hold: { hand: "b", ox: 4, scale: 0.5 }, pose: "none", frozen: true });
  const d = s.gz()[1]; assert.ok(d.on && d.inLib && d.poses.length === poses && d.hold.hand === "b"); assert.equal(s.p.held[1].socket, "SKT_RightHandSocket"); assert.equal(s.p.held[1].offset.x, 4);
  assert.deepEqual({ ...s.page.pop()[1] }, { on: true });
  s.cl("pkbag:gizmoHand", { hand: "l", hold: { oy: 2 } }); assert.equal(s.p.held[1].socket, "SKT_LeftHandSocket");
  const bones = { names: ["hand_r", "index_01_r", "pinky_01_r"], d: [9, 8, 6], k: K, rot: "a", pose: "-" };
  s.cl("pkbag:gizmoAxes", { hand: "r", axes: { bones, junk: 1 } }); s.cl("pkbag:gizmoAxes", { mid: [1, 2, 3] });
  assert.deepEqual(s.run("settings.handAxes"), { r: { bones } }); assert.deepEqual(s.run("settings.holdMids")[ent.path], [1, 2, 3]); assert.equal(s.run("bagApi.holdRot()"), "a"); assert.equal(server().run("bagApi.holdRot()"), "");
  for (const bad of [{ bones: { ...bones, rot: "zz" } }, { bones: { ...bones, names: ["a b", "c", "d"] } }, { bones: { ...bones, k: [[9, 0, 0], K[1], K[2]] } }, { poses: { "../x": { k: K, rot: "a" } } }, null, 5]) s.cl("pkbag:gizmoAxes", { hand: "r", axes: bad });
  s.cl("pkbag:gizmoAxes", { hand: "__proto__", axes: { bones } }); s.cl("pkbag:gizmoAxes", { mid: ["x", 1, 2] });
  assert.deepEqual(s.run("settings.handAxes"), { r: { bones } });
  s.cl("pkbag:gizmoDone", { save: true, hold: { hand: "r", scale: 0.7, ox: 99, ry: 45 }, pose: "none" });
  const e = s.run("library.props[0]"); assert.equal(e.hold.ox, 50); assert.equal(e.hold.scale, 0.7); assert.equal(e.hold.ry, 45); assert.equal(e.pose, "none");
  const done = s.page.pop()[1]; assert.ok(done.save && done.saved === e.name && done.prop === ent.path);
  s.cl("pkbag:gizmoDone", { save: true, hold: { scale: 3 } }); assert.equal(s.run("library.props[0]").hold.scale, 0.7, "ส่งซ้ำหลังปิดแล้วไม่มีผล");
  s.act("gizmoStart", { prop: ent.path, hold: {} }); assert.deepEqual(s.gz()[1].axes, { r: { bones } }); assert.deepEqual(s.gz()[1].mid, [1, 2, 3]);
  s.act("previewStop", {}); assert.equal(s.gz()[1].on, false);
});
test("เซิร์ฟ: ของจิ๋วบอกทิศมือ สร้างตอนเปิด ย้ายตามมือ ลบครบทุกทางออก สร้างไม่ได้ก็ยังเปิดได้", () => {
  const s = server(), prop = s.run("library.props[0]").path, L = () => [...s.objs.live.values()], open = () => { s.act("preview", { prop, browse: true }); s.act("gizmoStart", { prop, hold: { hand: "l" } }); return s.gz()[1].kit; };
  const k = open(); assert.equal(k.hand, "l"); assert.deepEqual(L().map((o) => o.id), k.ids); assert.equal(L()[0].on[1], "SKT_LeftHandSocket"); assert.ok(L()[0].physics && L().every((o) => o.scale === 0.01 && o.collision === false && o.yaw === 0)); assert.deepEqual(L().slice(1).map((o) => [o.on[0] === L()[0], o.on[1].x, o.on[1].y, o.on[1].z]), [[true, 45, 0, 0], [true, 0, 45, 0], [true, 0, 0, 45]]);
  s.cl("pkbag:gizmoHand", { hand: "r", hold: {} }); assert.equal(L().length, 4); assert.equal(L()[0].on[1], "SKT_RightHandSocket"); const m = s.p.out.filter((x) => x[0] === "pkbag:gizmoKit").pop()[1]; assert.equal(m.hand, "r"); assert.deepEqual(m.ids, L().map((o) => o.id));
  s.cl("pkbag:gizmoDone", { save: false }); assert.equal(L().length, 0); open(); s.act("previewStop", {}); assert.equal(L().length, 0); open(); s.ev("playerDisconnect", s.p); assert.equal(L().length, 0); open(); s.ev("resourceStop", "Portkey_Bag"); assert.equal(L().length, 0);
  s.objs.refuse = true; assert.equal(open(), null); assert.equal(L().length, 0); s.objs.refuse = false; s.objs.fail = true; assert.equal(open(), null); assert.equal(s.gz()[1].on, true);
});
test("เซิร์ฟ: ล้างทิศมือที่ 2.15.0 จำไว้ครั้งเดียว", () => {
  const old = { handAxes: { r: { x: 1 } }, holdMids: { a: [1, 2, 3] }, startMoney: 77 };
  const s = server(old); assert.equal(s.run("settings.handAxes || null"), null); assert.equal(s.run("settings.holdMids || null"), null); assert.equal(s.run("settings.startMoney"), 77);
  const t = server({ ...old, handAxesV2160: true }); assert.deepEqual(t.run("settings.handAxes"), old.handAxes);
});
test("เซิร์ฟ: ของที่ยังไม่อยู่ในคลัง ยกเลิก สองมือ ไม่มีสิทธิ์ /holdcheck", () => {
  const s = server(), path0 = "/Game/X/SM_New.SM_New", n = s.run("library.props.length");
  s.act("preview", { prop: path0, browse: true }); s.act("gizmoStart", { prop: path0, hold: {} }); assert.equal(s.gz()[1].inLib, false);
  s.cl("pkbag:gizmoDone", { save: true, hold: { hand: "b", ox: 2 }, pose: "" }); const d = s.page.pop()[1]; assert.ok(d.save && !d.saved && d.hold.l2.ox === 2); assert.equal(s.run("library.props.length"), n);
  const before = s.run("library.props[0]"); s.act("gizmoStart", { prop: before.path, hold: {} }); s.cl("pkbag:gizmoDone", { save: false, hold: { scale: 4 } }); assert.deepEqual(s.run("library.props[0]"), before); assert.equal(s.page.pop()[1].save, false);
  for (const ev of ["pkbag:gizmoHand", "pkbag:gizmoAxes", "pkbag:gizmoDone"]) for (const x of [{ hand: "r", hold: {}, mid: [1, 1, 1], save: true }, null, "x"]) s.cl(ev, x, s.q);
  assert.equal(s.q.equips.length, 0); assert.equal(s.run("settings.holdMids || null"), null);
  s.act("gizmoStart", { prop: before.path, hold: {} }); s.perm.ok = false; s.cl("pkbag:gizmoDone", { save: true, hold: { scale: 4 } }); assert.deepEqual(s.run("library.props[0]"), before, "ถูกถอดยศระหว่างปรับ บันทึกไม่ได้");
  s.act("gizmoStart", { prop: before.path, hold: {} }, s.q); assert.equal(s.gz(s.q), undefined);
  s.ev("chatCommand", s.p, "/holdcheck", "holdcheck"); assert.ok(s.p.out.some((x) => x[0] === "pkbag:holdcheck")); s.cl("pkbag:holdcheck", { r: true, l: true, br: 5, bl: 0, move: true, cam: true });
  assert.equal(s.p.chat.length, 4); assert.match(s.p.chat[0], /v2\.\d+\.\d+/); assert.match(s.p.chat[1], /ยังไม่เคยเปิด/); assert.match(s.p.chat[2], /5\/5/);
  s.cl("pkbag:holdcheck", { saw: "yes", pulls: 2, cal: { off: 0.8, rot: "a", flip: true } }); assert.match(s.p.chat[5], /ขึ้นจอแล้ว · ดึงกลับ 2 ครั้ง · หาทิศล่าสุดคลาด 0\.8 ซม\. แบบ a กลับด้าน · เกมบอกทิศเอง: ยังไม่ได้ลอง/); s.cl("pkbag:holdcheck", { auto: "far" }); assert.match(s.p.chat[9], /ไม่ติดมือ/);
  s.ev("playerDisconnect", s.p); assert.equal(s.run("gizmos.size"), 0);
});
test("กล้องไล่ดูเดิมหลีกให้แกนลาก แล้วกลับมาตอนปิด (client/main.js)", () => {
  const on = {}, log = []; const noop = () => {};
  const ctx = { console: { warn: noop, log: noop }, Math, JSON, setTimeout: (f) => { f(); return 1; }, clearTimeout: noop, setInterval: () => 1, clearInterval: noop,
    Events: { on: (n, f) => (on[n] ||= []).push(f), emit: (n) => log.push(n), emitServer: noop, listenerCount: () => 0 }, Key: { bind: noop, unbind: noop }, Game: { notify: noop, setKeySwallowed: noop }, Web: {},
    CreatorPreview: { setCamera: () => log.push("cam"), restoreCamera: () => log.push("back") }, LocalPlayer: { getPosition: () => ({ x: 0, y: 0, z: 0 }), getRotation: () => ({ yaw: 0 }), stopPlayerInput: noop, restorePlayerInput: () => log.push("input"), stopEmote: noop } };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(ROOT, "client/main.js"), "utf8"), ctx);
  const ev = (n, d) => { log.length = 0; on[n].forEach((f) => f(d)); return [...log]; };
  assert.ok(ev("pkbag:cam", '{"on":true}').includes("cam")); assert.deepEqual(ev("pkbag:camHold", true), ["back"]);
  assert.ok(!ev("pkbag:cam", '{"on":true,"zoom":1.2}').includes("cam")); assert.deepEqual(ev("pkbag:camHold", false), ["cam", "cam", "sixski:focus"]);
  assert.ok(ev("portkey:uiOpen", false).includes("input")); assert.ok(!ev("pkbag:camHold", false).includes("cam"));
});
