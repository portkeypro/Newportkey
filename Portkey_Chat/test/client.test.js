// เทสฝั่งผู้เล่น (จำลองเกม) + ต่อกับ Skills / จดหมาย / บัตรนักเรียน: node test/client.test.js
"use strict";
const assert = require("node:assert");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const ROOT = path.join(__dirname, "..", "..");
const read = (r) => fs.readFileSync(path.join(ROOT, r, "client", "main.js"), "utf8");

function game(opts = {}) {
  const g = { on: new Map(), server: [], keys: {}, views: [], chat: { visible: true, open: false, sent: [] }, swallowed: {}, timers: [], ticks: [], errors: [], fonts: [], bookFails: !!opts.bookFails, size: { width: 1920, height: 1080 } };
  g.fire = (n, ...a) => (g.on.get(n) || []).slice().forEach((f) => f(...a));
  g.press = (k) => { if (g.views.some((v) => v.focus && !v.dead)) return; (g.keys[k] || []).forEach((f) => f()); };   // หน้าที่โฟกัสอยู่กินปุ่มทั้งหมด
  g.run = () => { const t = g.timers; g.timers = []; t.forEach((x) => x.fn()); };
  g.view = (part) => g.views.filter((v) => v.url.includes(part) && !v.dead).pop();
  g.load = (res) => {
    const ctx = {
      console: { log() {}, warn() {}, error: (...a) => g.errors.push(a.join(" ")) },
      setTimeout: (fn, ms) => { const t = { fn, ms }; g.timers.push(t); return t; }, clearTimeout: (t) => { g.timers = g.timers.filter((x) => x !== t); },
      setInterval: (fn, ms) => { g.ticks.push({ fn, ms, res }); return g.ticks.length; }, clearInterval() {},
      Events: { on: (n, f) => { if (!g.on.has(n)) g.on.set(n, []); g.on.get(n).push(f); }, emit: (n, ...a) => g.fire(n, ...a), emitServer: (n, d) => g.server.push([n, typeof d === "string" ? JSON.parse(d) : d]) },
      Key: { bind: (k, s, f) => { (g.keys[k] = g.keys[k] || []).push(f || s); return true; }, getLabel: (k) => k },
      Chat: { setUIVisible: (v) => { g.chat.visible = v; }, isUIVisible: () => g.chat.visible, isOpen: () => g.chat.open, close: () => { g.chat.open = false; }, send: (t) => g.chat.sent.push(t) },
      Game: { notify() {}, setClipboard: (t) => { g.clip = t; return !opts.clipBusy; }, setKeySwallowed: (k, v) => { g.swallowed[k] = v; }, setActionScreenEnabled: () => { if (g.bookFails) throw new Error("no screen"); } },
      Fonts: { register: (n, f) => g.fonts.push([n, f]) },
      Web: { getScreenSize: () => g.size, createView: (url, o) => { if (opts.noWeb) return -1; const v = { url, o, focus: !!o.focus, h: {}, sent: [], dead: false }; g.views.push(v); return g.views.length; },
        on: (id, n, f) => { g.views[id - 1].h[n] = f; }, emit: (id, n, d) => g.views[id - 1].sent.push([n, typeof d === "string" ? d : JSON.parse(JSON.stringify(d))]), focusView: (id, f = true) => { g.views[id - 1].focus = f; }, destroyView: (id) => { g.views[id - 1].dead = true; g.views[id - 1].focus = false; },
        resizeView: (id, w, h) => { g.views[id - 1].size = [w, h]; }, setViewPosition: (id, x, y) => { g.views[id - 1].pos = [x, y]; } },
      Settings: { getHud: () => ({}), setHud() {} },
    };
    vm.runInContext(read(res), vm.createContext(ctx));
  };
  return g;
}
const start = (opts) => { const g = game(opts); g.load("Portkey_Chat"); g.v = g.view("chat.html"); g.v.h["c:ready"](); g.v.sent = []; return g; };
const last = (v, n) => { const a = v.sent.filter((s) => s[0] === n); return a.length ? a[a.length - 1][1] : null; };
let pass = 0; const test = (n, f) => { f(); pass++; process.stdout.write(`ok - ${n}\n`); };

test("พร้อมแล้ว: ซ่อนแชทของเกม · ลงฟอนต์ที่มีไฟล์จริง · ไม่แย่งเมาส์", () => {
  const g = start(); assert.strictEqual(g.chat.visible, false); assert.strictEqual(g.v.o.focus, false); assert.strictEqual(g.swallowed.t, true);
  assert.ok(fs.existsSync(path.join(ROOT, "Portkey_Chat", g.fonts[0][1].regular)));
  assert.strictEqual(g.fonts[0][0], "PortkeyChat"); assert.deepStrictEqual(g.errors, []);
});
test("T เปิด · Esc ปิด · Enter ในเกมไม่เปิด", () => {
  const g = start(); g.press("enter"); assert.strictEqual(g.v.focus, false);
  g.press("t"); assert.ok(g.v.focus); assert.ok(last(g.v, "c:open")); g.v.h["c:opened"]();
  g.v.h["c:close"](); assert.strictEqual(g.v.focus, false); assert.ok(last(g.v, "c:closed"));
});
test("ส่ง: ข้อความใช้โหมดที่เลือก · /me /do /ooc ชนะโหมด · คำสั่งอื่นเข้าเกม · ว่างไม่ส่ง", () => {
  const g = start(); const send = (d) => { g.server.length = 0; g.press("t"); g.v.h["c:send"](JSON.stringify(d)); return g.server.filter((s) => s[0] === "pkchat:say").map((s) => s[1])[0]; };
  assert.deepStrictEqual(send({ text: " สวัสดี ", mode: "me", range: 2 }), { mode: "me", text: "สวัสดี", range: 2 });
  assert.deepStrictEqual(send({ text: "/DO ลมพัด", mode: "me", range: 0 }), { mode: "do", text: "ลมพัด", range: 0 });
  assert.strictEqual(send({ text: "/weartest off", mode: "me", range: 0 }), undefined); assert.deepStrictEqual(g.chat.sent, []); assert.deepStrictEqual(last({ sent: g.server }, "pkchat:cmd"), { text: "/weartest off" });
  g.fire("pkchat:run", JSON.stringify({ text: "/weartest off" })); g.fire("pkchat:run", "{}"); assert.deepStrictEqual(g.chat.sent, ["/weartest off"]); assert.deepStrictEqual(last(g.v, "c:cmd"), { name: "/weartest" });
  assert.strictEqual(send({ text: "/meow", mode: "me", range: 0 }), undefined); assert.deepStrictEqual(last({ sent: g.server }, "pkchat:cmd"), { text: "/meow" });
  assert.strictEqual(send({ text: "  ", mode: "me", range: 0 }), undefined); assert.strictEqual(g.v.focus, false);
});
test("v1.7.0 ก๊อบ: เฉพาะคนมียศ · คลิปบอร์ดไม่ว่างบอกว่าไม่ได้", () => {
  for (const busy of [false, true]) {
    const g = start({ clipBusy: busy }), cfg = (staff) => g.fire("pkchat:config", JSON.stringify({ mode: "say", range: 1, staff })), copy = () => g.v.h["c:copy"](JSON.stringify({ text: "ก\nข" }));
    copy(); cfg(false); copy(); assert.strictEqual(g.clip, undefined); assert.strictEqual(last(g.v, "c:copied"), null);
    cfg(true); assert.strictEqual(last(g.v, "c:config").staff, true); copy(); assert.strictEqual(g.clip, "ก\nข"); assert.deepStrictEqual(last(g.v, "c:copied"), { ok: !busy });
  }
});
test("กำลังพิมพ์: ส่งต่อให้เซิร์ฟ · ปิด/ส่งแล้วบอกเลิกครั้งเดียว · ช่องปิดอยู่ไม่ส่ง", () => {
  const g = start(); const t = () => g.server.filter((s) => s[0].startsWith("pkchat:") && /typing|say/.test(s[0])).map((s) => (s[0] === "pkchat:say" ? "say" : s[1].on));
  g.v.h["c:typing"]('{"on":true}'); assert.deepStrictEqual(t(), []);
  g.press("t"); g.v.h["c:close"](); assert.deepStrictEqual(t(), []);
  g.press("t"); g.v.h["c:typing"]('{"on":true}'); g.v.h["c:send"](JSON.stringify({ text: "hi", mode: "say", range: 1 })); assert.deepStrictEqual(t(), [true, false, "say"]);
});
test("ไม่แสดงคนเข้า/ออก แต่คำตอบคำสั่ง ประกาศ และผู้เล่นที่พิมพ์ประโยคนั้นยังขึ้น", () => {
  const g = start(); const n = () => g.v.sent.filter((s) => s[0] === "c:line").length;
  g.fire("chatMessage", { author: "", text: "Player sixski666 has left the session!", color: 0 });
  g.fire("chatMessage", { author: "", text: "Player a b has joined the session!", color: 0 }); assert.strictEqual(n(), 0);
  g.fire("chatMessage", { author: "", text: "[HUD] ok", color: 0 }); g.fire("chatMessage", { author: "📢 ประกาศ", text: "x", color: 1 });
  g.fire("pkchat:line", JSON.stringify({ mode: "say", name: "A", text: "Player x has left the session!" })); assert.strictEqual(n(), 3);
});
test("ข้อความก่อนหน้าโหลดเสร็จไม่หาย", () => {
  const g = game(); g.load("Portkey_Chat"); g.fire("chatMessage", { author: "", text: "hi", color: 0 });
  const v = g.view("chat.html"); v.h["c:ready"](); assert.strictEqual(last(v, "c:line").text, "hi");
});
test("หน้าไม่โหลด / สร้างไม่ได้ = คืนแชทของเกม · หน้าไม่ตอบตอนเปิด = คืนปุ่ม", () => {
  const g = game(); g.load("Portkey_Chat"); g.chat.visible = false; g.run(); assert.strictEqual(g.chat.visible, true); assert.strictEqual(g.view("chat.html"), undefined);
  const h = game({ noWeb: true }); h.load("Portkey_Chat"); h.chat.visible = false; for (let i = 0; i < 6; i++) h.run(); assert.strictEqual(h.chat.visible, true);
  const k = start(); k.press("t"); k.run(); assert.strictEqual(k.v.focus, false);
});
test("ตำแหน่งกล่อง: แอดมินย้าย = ย้ายทันที · ขยายตามจอ · เลขมากไปไม่หลุดจอ · ค่าเพี้ยนไม่ขยับ", () => {
  const g = start(); const cfg = (pos) => g.fire("pkchat:config", JSON.stringify({ mode: "say", range: 1, ranges: [1.5, 10, 20], pos }));
  assert.deepStrictEqual([g.v.o.x, g.v.o.y, g.v.o.width, g.v.o.height], [20, 42, 460, 276]);
  cfg({ x: 100, y: 300 }); assert.deepStrictEqual(g.v.pos, [100, 300]);
  cfg({ x: 3000, y: 800 }); assert.deepStrictEqual(g.v.pos, [1460, 800]);
  g.size = { width: 1280, height: 720 }; g.ticks.forEach((t) => t.fn()); assert.deepStrictEqual(g.v.pos, [1280 - 307, 533]);
  cfg(undefined); cfg({ x: "a" }); assert.deepStrictEqual(g.v.pos, [973, 533]); assert.deepStrictEqual(g.errors, []);
});
test("หน้าจออื่นเปิด = ซ่อน+ปิดช่องพิมพ์ · จอเปลี่ยนขนาด · แชทเกมโผล่ = ซ่อนอีก · ปิด resource คืนแชทเกม", () => {
  const g = start(); g.press("t"); g.fire("portkey:uiOpen", true); assert.strictEqual(g.v.focus, false); assert.deepStrictEqual(last(g.v, "c:hide"), { hide: true });
  g.fire("portkey:uiOpen", false); assert.deepStrictEqual(last(g.v, "c:hide"), { hide: false });
  g.size = { width: 3840, height: 2160 }; g.chat.visible = true; g.ticks.forEach((t) => t.fn()); assert.deepStrictEqual(g.v.size, [920, 552]); assert.strictEqual(g.chat.visible, false);
  g.fire("resourceStop", "Portkey_Chat"); assert.strictEqual(g.chat.visible, true);
});
for (const chatFirst of [true, false]) test(`คู่กับ Portkey_Skills (${chatFirst ? "แชท" : "สกิล"}เปิดก่อน): เปิด/ปิดสมุดคาถา แชทเกมไม่กลับมา`, () => {
  const g = game(); const order = ["Portkey_Chat", "Portkey_Skills"]; if (!chatFirst) order.reverse(); order.forEach(g.load);
  g.view("chat.html").h["c:ready"](); g.fire("pkskills:apply", JSON.stringify({ talents: [] }));
  g.press("i"); const book = g.views.find((v) => v.o.zIndex === 118); assert.ok(book, "สมุดเปิด");
  assert.deepStrictEqual(last(g.view("chat.html"), "c:hide"), { hide: true });
  book.h["bk:close"](); assert.strictEqual(g.chat.visible, false); assert.deepStrictEqual(last(g.view("chat.html"), "c:hide"), { hide: false });
  g.press("t"); assert.ok(g.view("chat.html").focus);
});
for (const chatFirst of [true, false]) test(`สมุดคาถาเปิดไม่ได้ (${chatFirst ? "แชท" : "สกิล"}เปิดก่อน): T เป็นของเกม แชทใช้ Enter`, () => {
  const g = game({ bookFails: true }); const order = ["Portkey_Chat", "Portkey_Skills"]; if (!chatFirst) order.reverse(); order.forEach(g.load);
  const v = g.view("chat.html"); v.h["c:ready"](); g.fire("pkskills:apply", JSON.stringify({ talents: [] }));
  assert.ok(!g.swallowed.t); g.press("t"); assert.strictEqual(v.focus, false); g.press("enter"); assert.ok(v.focus);
});
test("จดหมาย + บัตรนักเรียน: ส่งแชทแล้วปุ่ม Backspace ปิดบัตรได้ทันที", () => {
  const g = game(); g.load("Portkey_studenid"); g.load("Portkey_Letter"); g.load("Portkey_Chat"); const c = g.view("chat.html"); c.h["c:ready"]();
  const ev = [...g.on.keys()].find((k) => /^pksid:/.test(k)); assert.ok(ev);
  g.fire("pksid:show", JSON.stringify({ mode: "own", card: {} })); const card = g.view("card.html"); assert.ok(card, `บัตรเปิด (${[...g.on.keys()].filter((k) => k.startsWith("pksid"))})`);
  g.press("t"); c.h["c:send"](JSON.stringify({ text: "hi", mode: "say", range: 1 })); g.press("backspace"); assert.ok(card.dead);
  assert.ok(!g.errors.length, g.errors.join("\n"));
});
process.stdout.write(`${pass} passed\n`);
