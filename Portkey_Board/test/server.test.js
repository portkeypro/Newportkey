// เทสจำลองเซิร์ฟ: node test/server.test.js (ไม่ต้องเข้าเกม)
"use strict";
const assert = require("node:assert"), fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), "pkboard-"));
process.env.PKBOARD_DATA_DIR = DATA;
let timers = [], tid = 0;
global.setTimeout = (fn, ms) => { timers.push({ id: ++tid, fn, ms: ms || 0 }); return tid; };
global.clearTimeout = (id) => { timers = timers.filter((t) => t.id !== id); };
const intervals = []; global.setInterval = (fn) => { intervals.push(fn); return ++tid; }; global.clearInterval = () => {};
const flush = () => { for (let i = 0; i < 10 && timers.length; i++) { const run = timers; timers = []; run.forEach((t) => t.fn()); } };
console.log = () => {}; console.warn = () => {};
const errors = []; console.error = (...a) => errors.push(a.join(" "));
const realNow = Date.now; let skew = 0; Date.now = () => realNow() + skew;

const handlers = new Map(), client = new Map();
global.Events = { on: (n, f) => { if (!handlers.has(n)) handlers.set(n, []); handlers.get(n).push(f); }, onClient: (n, f) => client.set(n, f) };
const fire = (n, ...a) => (handlers.get(n) || []).forEach((f) => f(...a));
const from = (n, p, d) => client.get(n)(p, JSON.stringify(d || {}));
let players = []; global.PlayerManager = { getAll: () => players };
const chat = []; global.Chat = { sendToPlayer: (p, t) => chat.push([p.id, t]) };
global.Imports = { get: () => null };
const pages = new Map(), logs = []; let regs = 0;
const sx = { registerPerms: () => 1, registerPage: (d) => { regs++; pages.set(d.id, d); return true; }, unregisterPage: (id) => pages.delete(id), can: (p, k) => !!p.admin && k === "Portkey_Board.board", log: (...a) => logs.push(a), refreshPage() {}, charName: (p, n) => n };
let sxOn = true, api = null;
global.Exports = { get: (r) => (r === "sixski-admin" && sxOn ? sx : null), register: (n, a) => { api = a; } };
function mk(id, cid, at, o = {}) {
  const p = { id, nickname: `Nick${id}`, connected: true, sent: [], pos: { x: 0, y: 0, z: 100, yaw: 0, areaId: "Overland", ...at }, location() { return { ...this.pos }; }, emit(e, d) { assert(Buffer.byteLength(d) < 1048576, `${e} too big`); this.sent.push([e, JSON.parse(d)]); }, teleport(...a) { this.tp = a; }, ...o };
  players.push(p);
  if (cid) { fire("hmp:character:loaded", { player: p, character: { id: cid, firstName: "ชื่อ", lastName: String(cid) } }); flush(); }
  return p;
}
const last = (p, ev) => { for (let i = p.sent.length - 1; i >= 0; i--) if (p.sent[i][0] === ev) return p.sent[i][1]; return null; };
const M = require("../server/main.js");
let n = 0; const ok = (name, fn) => { fn(); n++; };
// JPEG ปลอมที่มีหัวไฟล์ถูกต้อง ขนาด w x h
const jpg = (w, h, size = 400) => { const b = Buffer.alloc(size, 1); Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, h >> 8, h & 255, w >> 8, w & 255]).copy(b); return b.toString("base64"); };
const img = (w = 800, h = 1000) => ({ full: jpg(w, h), thumb: jpg(224, 280) });
fire("resourceStart", "Portkey_Board"); flush();

const adm = mk(1, 100, { x: 0, y: 0, yaw: 0 }, { admin: true });
const act = (t, d) => pages.get("board").act(adm, t, d);
let B;
ok("แอดมินวางบอร์ด: ? อยู่ข้างหน้าคนตั้ง และเห็นค้างเฉพาะคนตั้ง", () => {
  assert(act("add", { scope: "nope" }).error);
  assert.match(act("add", { scope: "slytherin" }), /ตั้งบอร์ด/);
  B = M.cfg.boards[0];
  assert.deepEqual([B.x, B.y, B.z, B.see, B.use], [50, 0, 140, 400, 200]);
  assert.equal(last(adm, "pkboard:spots").edit, B.id);
});
ok("เลื่อน ? ตามทิศที่หันเข้าบอร์ด", () => {
  act("nudge", { id: B.id, dir: "r", cm: 10 }); assert.deepEqual([B.x, B.y], [50, 10]);
  act("nudge", { id: B.id, dir: "l", cm: 10 }); act("nudge", { id: B.id, dir: "u", cm: 30 }); assert.deepEqual([B.x, B.y, B.z], [50, 0, 170]);
  act("nudge", { id: B.id, dir: "d", cm: 30 }); act("nudge", { id: B.id, dir: "constructor" });
  B.yaw = 90; act("nudge", { id: B.id, dir: "f", cm: 10 }); assert.deepEqual([B.x, B.y], [50, 10]); act("nudge", { id: B.id, dir: "b", cm: 10 }); B.yaw = 0;
  assert.equal(act("done"), "บันทึกแล้ว"); assert.equal(last(adm, "pkboard:spots").edit, "");
});
ok("ตั้งระยะจากที่ยืน และกด F ไม่ไกลกว่าเห็น ?", () => {
  adm.pos.x = -550; assert.match(act("range", { id: B.id, which: "see", here: true }), /6 เมตร/); assert.equal(B.see, 600);
  act("range", { id: B.id, which: "see", m: 4 }); act("range", { id: B.id, which: "use", m: 6 }); assert.deepEqual([B.see, B.use], [600, 600]);
  act("range", { id: B.id, which: "see", m: 4 }); assert.deepEqual([B.see, B.use], [400, 400]); act("range", { id: B.id, which: "use", m: 2 });
  assert(act("range", { id: B.id, which: "use", m: "x" }).error);
  adm.pos.z = 900; assert(act("range", { id: B.id, which: "use", here: true }).error); adm.pos.z = 100; adm.pos.x = 0;
});
const a = mk(2, 200), b = mk(3, 300);
const open = (p, id = B.id) => { p.sent = []; from("pkboard:use", p, { id }); return last(p, "pkboard:open"); };
const post = (p, d) => { from("pkboard:post", p, { days: 7, ...d }); return last(p, "pkboard:result"); };
ok("แปะโดยไม่เปิดบอร์ดไม่ได้ · ไกลเกินเปิดไม่ได้ · คนละชั้น/แผนที่เปิดไม่ได้", () => {
  assert.equal(post(a, { title: "x" }).ok, false);
  a.pos.x = -900; assert.equal(open(a), null); a.pos.x = 0;
  a.pos.z = 600; assert.equal(open(a), null); a.pos.z = 100;
  a.pos.areaId = "Dungeon"; assert.equal(open(a), null); a.pos.areaId = "Overland";
  assert.equal(open(a).scope, "slytherin");
});
ok("แปะข้อความ: คนอื่นได้ ? · ตัวเองไม่ได้ · ไม่ส่งชื่อคนแปะ", () => {
  const r = post(a, { title: "  นัด\u202eรวม\n บ้าน ", text: "บรรทัด1\nบรรทัด2\n\n\n\nจบ<b>", days: 1 }); assert.equal(r.ok, true);
  const note = M.db.list[0]; assert.equal(note.title, "นัด รวม บ้าน"); assert.equal(note.text, "บรรทัด1\nบรรทัด2\n\nจบ<b>"); assert.equal(note.exp - note.at, M.DAY_MS);
  assert.equal(last(b, "pkboard:unread").slytherin, true); assert.equal(last(b, "pkboard:unread").common, false); assert.equal(last(a, "pkboard:unread").slytherin, false);
  const js = JSON.stringify(open(b)); assert(!js.includes("ชื่อ 200") && !js.includes("c200") && !js.includes("Nick2"));
  assert.equal(JSON.parse(js).notes[0].isNew, true); assert.equal(last(b, "pkboard:unread").slytherin, false);
  assert.equal(open(b).notes[0].isNew, false);
});
ok("จำตามตัวละคร: ออกแล้วเข้าใหม่ด้วยเลขผู้เล่นใหม่ ไม่ขึ้น ? ซ้ำ · ตัวละครใหม่ขึ้น", () => {
  from("pkboard:close", b); fire("playerDisconnect", b); players = players.filter((x) => x !== b);
  const b2 = mk(9, 300); assert.equal(last(b2, "pkboard:spots").unread.slytherin, false);
  const c = mk(10, 400); assert.equal(last(c, "pkboard:spots").unread.slytherin, true);
  fire("playerDisconnect", c); players = players.filter((x) => x !== c && x !== b2);
});
ok("ไม่เกินคนละ 3 แผ่นต่อบอร์ด · วันต้องเป็น 1/7/30 · ว่างไม่ได้", () => {
  open(a);
  assert.equal(post(a, { title: "x", days: 99 }).ok, false); assert.equal(post(a, { title: " \n " }).ok, false);
  assert.equal(post(a, { title: "2" }).ok, true); assert.equal(post(a, { text: "3", days: 30 }).ok, true);
  skew += 60000; assert.match(post(a, { title: "4" }).msg, /3 แผ่น/); assert.equal(M.ordered("slytherin").length, 3);
});
ok("แผ่นใหม่อยู่หน้าแรก · ปักอยู่บนสุด · ปักได้ 2 แผ่น · คนทั่วไปปักไม่ได้", () => {
  const ids = () => M.ordered("slytherin").map((x) => x.title || x.text);
  assert.deepEqual(ids(), ["3", "2", "นัด รวม บ้าน"]);
  const [t3, t2, t1] = M.ordered("slytherin");
  from("pkboard:pin", a, { id: t1.id, on: true }); assert.equal(t1.pin, false);
  open(adm); from("pkboard:pin", adm, { id: t1.id, on: true }); assert.deepEqual(ids(), ["นัด รวม บ้าน", "3", "2"]);
  assert.equal(act("notePin", { id: t2.id, on: true }), "ปักไว้บนสุดแล้ว"); assert(act("notePin", { id: t3.id, on: true }).error);
  act("notePin", { id: t2.id, on: false });
});
const c = mk(4, 500);
ok("ลบและแก้: ของตัวเองได้ ของคนอื่นไม่ได้ · แอดมินลบได้แต่แก้ข้อความคนอื่นไม่ได้", () => {
  open(c); const t2 = M.db.list.find((x) => x.title === "2");
  from("pkboard:del", c, { id: t2.id }); assert(M.db.list.includes(t2));
  from("pkboard:edit", c, { id: t2.id, title: "แฮก" }); assert.equal(t2.title, "2"); assert.equal(last(c, "pkboard:result").ok, false);
  from("pkboard:edit", adm, { id: t2.id, title: "แฮก" }); assert.equal(t2.title, "2");
  from("pkboard:edit", a, { id: t2.id, title: "สอง", text: "" }); assert.equal(t2.title, "สอง"); assert.equal(last(a, "pkboard:unread").slytherin, false);
  from("pkboard:del", adm, { id: t2.id }); assert(!M.db.list.includes(t2)); assert.equal(M.history.at(-1).act, "adminDel"); assert(logs.length);
  const t3 = M.db.list.find((x) => x.text === "3"); from("pkboard:del", a, { id: t3.id }); assert(!M.db.list.includes(t3)); assert.equal(M.history.at(-1).act, "del");
});
const files = () => fs.existsSync(M.IMG_DIR) ? fs.readdirSync(M.IMG_DIR).length : 0;
ok("รูป: เก็บ ส่ง เปลี่ยน เอาออก และลบไฟล์ตาม · ไฟล์ปลอม/ใหญ่เกินไม่รับ", () => {
  skew += 60000; open(c);
  for (const bad of [{ full: "aGVsbG8gd29ybGQgaGVsbG8gd29ybGQ=", thumb: jpg(10, 10) }, { full: jpg(9000, 9000), thumb: jpg(10, 10) }, { full: jpg(10, 10, 600 * 1024), thumb: jpg(10, 10) }, { full: jpg(10, 10) }]) { skew += 31000; assert.equal(post(c, { img: bad }).ok, false); }
  assert.equal(files(), 0); skew += 31000;
  assert.equal(post(c, { img: img() }).ok, true); assert.equal(files(), 2);
  const x = M.db.list.at(-1); assert.deepEqual([x.img.w, x.img.h], [800, 1000]);
  const seenBy = open(a).notes.find((y) => y.id === x.id); assert.equal(seenBy.img.w, 800);
  from("pkboard:img", a, { id: x.id }); assert.equal(last(a, "pkboard:img").b64, jpg(224, 280));
  from("pkboard:img", a, { id: x.id, full: true }); assert.equal(last(a, "pkboard:img").full, true);
  const v = x.img.v; from("pkboard:edit", c, { id: x.id, title: "ใหม่", img: img(500, 500) }); assert.notEqual(x.img.v, v); assert.equal(files(), 2);
  from("pkboard:edit", c, { id: x.id, title: "", text: "", noImg: true }); assert(x.img); assert.equal(files(), 2);
  from("pkboard:edit", c, { id: x.id, title: "ไม่มีรูป", noImg: true }); assert.equal(x.img, null); assert.equal(files(), 0);
  a.sent = []; from("pkboard:img", a, { id: x.id }); assert.equal(last(a, "pkboard:img"), null);
});
ok("รูปใหญ่สุดยังส่งผ่านได้ (ไม่เกิน 1 MB ต่อครั้ง)", () => { skew += 31000; assert.equal(post(c, { img: { full: jpg(1600, 1600, 480 * 1024), thumb: jpg(560, 560, 80 * 1024) } }).ok, true); from("pkboard:img", c, { id: M.db.list.at(-1).id, full: true }); assert(last(c, "pkboard:img").b64.length > 600000); });
ok("บอร์ดเดียวกันหลายจุด เห็นชุดเดียวกัน · บอร์ดอื่นแยกกัน · เปลี่ยนแผนที่ส่งจุดใหม่", () => {
  adm.pos.x = 5000; act("add", { scope: "slytherin" }); act("add", { scope: "common" }); act("done"); const [, B2, B3] = M.cfg.boards;
  a.pos.x = 5000; assert.equal(open(a, B2.id).notes.length, M.ordered("slytherin").length); assert.equal(open(a, B3.id).notes.length, 0);
  a.sent = []; a.pos.areaId = "Dungeon"; M.watchAreas(); assert.equal(last(a, "pkboard:spots").boards.length, 0); a.pos.areaId = "Overland"; M.watchAreas(); assert.equal(last(a, "pkboard:spots").boards.length, 3);
  assert.match(act("goto", { id: B.id }), /ไปที่บอร์ด/); assert.equal(adm.tp[0], -70);
  act("del", { id: B2.id }); act("del", { id: B3.id }); assert.equal(M.cfg.boards.length, 1); a.pos.x = 0;
});
ok("หมดเวลาแล้วหายเอง ทั้งแผ่น ไฟล์รูป และแผ่นที่ปัก", () => {
  assert(files() > 0); skew += 8 * M.DAY_MS; assert.equal(open(a).notes.length, 0); assert(M.tick() > 0); assert.equal(M.db.list.length, 0); assert.equal(files(), 0); assert(M.history.some((h) => h.act === "expire"));
});
ok("หน้าแอดมิน: มีชื่อคนแปะ · คนไม่มีสิทธิ์สั่งไม่ได้", () => {
  open(c); post(c, { title: "หาเพื่อน" }); const s = pages.get("board").state(adm); assert.equal(s.notes[0].name, "ชื่อ 500"); assert(s.log.length > 5);
  assert(pages.get("board").act(c, "del", { id: B.id }).error); assert.equal(pages.get("board").show(c), false); assert.equal(act("toString", {}), null);
});
ok("v1.5.0 📍 จุดเล่นเสียง 1 จุด ลงทะเบียนกับ Portkey_Effects · ส่งให้ผู้เล่นตอนเข้าเกม", () => {
  const old = global.Exports.get, regs = [], M = { flip: "wwise:ui_page_Play" };
  global.Exports.get = (r) => (r === "Portkey_Effects" ? { soundSlots: (res, list) => { regs.push([res, list]); return M; } } : old(r)); intervals.find((f) => f.name === "sndSlots")();
  assert.equal(regs[0][0], "Portkey_Board"); assert.equal(regs[0][1].map((x) => x.k).join(), "flip"); assert.match(regs[0][1][0].def, /^\/Portkey_Board\/ui\/sfx\/page-flip\.mp3$/);
  from("pkboard:hello", a); assert.deepEqual(last(a, "pkboard:snds"), M); global.Exports.get = old;
});
ok("/checkboard", () => { from("pkboard:close", a); skew += 31000; open(c); post(c, { title: "แผ่นสอง" }); fire("chatCommand", a, "/checkboard", "checkboard"); const t = chat.map((x) => x[1]).join("\n"); assert.match(t, /v1\.5\.0/); assert.match(t, /ใกล้สุด: สลิธีริน/); assert.match(t, /เห็น \? ใน 4 ม\. ✅/); });
ok("สลับตัวละคร = ปิดบอร์ดเดิม", () => { open(a); fire("hmp:character:loaded", { player: a, character: { id: 201 } }); assert(last(a, "pkboard:shut")); assert.equal(post(a, { title: "x" }).ok, false); });
ok("sixski-admin เปิดใหม่ = ลงทะเบียนหน้าใหม่ · ปิดแล้วข้อมูลอยู่ในไฟล์", () => {
  const r = regs; fire("resourceStop", "sixski-admin"); fire("resourceStart", "sixski-admin"); flush(); assert.equal(regs, r + 1);
  fire("resourceStop", "Portkey_Board"); assert.equal(pages.size, 0);
  assert.equal(JSON.parse(fs.readFileSync(path.join(DATA, "notes.json"), "utf8")).list.length, 2); assert.equal(JSON.parse(fs.readFileSync(path.join(DATA, "config.json"), "utf8")).boards.length, 1);
  sxOn = false; fire("chatCommand", a, "", "checkboard");
});
ok("Log ของเว็บ: ส่งทุกอย่างที่คนทำ ครั้งเดียว พร้อมรูป · sixski-admin เก่าหรือปิดอยู่ = ค้างไว้ส่งทีหลัง", () => {
  sxOn = true; players = [adm, a, b, c]; skew += 31000; fire("hmp:character:loaded", { player: b, character: { id: 300, firstName: "ชื่อ", lastName: "300" } }); fire("resourceStart", "Portkey_Board"); flush();
  assert(!M.history.some((h) => h.web), "sixski-admin รุ่นเก่า ไม่ส่ง"); const got = []; let up = true;
  // ประวัติแบบ v1.0.0 ของแผ่นที่ยังอยู่: ได้ข้อความเต็มและรูปคืน
  open(b); assert.equal(post(b, { title: "ยาว", text: "ย".repeat(400), img: img(), days: 30 }).ok, true); const n = M.db.list.at(-1), h = M.history.at(-1); for (const k of ["cid", "days", "pic"]) delete h[k]; h.text = h.text.slice(0, 200);
  sx.logBoard = (p, r) => { if (!up) return false; got.push({ p, r, files: r.pic ? fs.existsSync(r.pic.full) && fs.existsSync(r.pic.thumb) : null }); return true; };
  const want = M.history.filter((x) => x.act !== "expire").length; assert.equal(M.syncWeb(), want); assert.equal(M.syncWeb(), 0); assert.equal(got.length, want);
  const old = got.at(-1); assert.equal(old.p, null); assert.deepEqual([old.r.text.length, old.r.days, old.r.cid, old.files, old.r.owner], [400, 30, "300", true, "ชื่อ 300"]); assert(!got.some((x) => x.r.act === "expire"));
  got.length = 0; skew += 31000; open(b); from("pkboard:edit", b, { id: n.id, title: "แก้", text: "ใหม่" }); assert.deepEqual([got[0].p, got[0].r.act, got[0].r.text, got[0].files, got[0].r.cid], [b, "edit", "ใหม่", true, "300"]);
  open(adm); from("pkboard:pin", adm, { id: n.id, on: true }); from("pkboard:del", adm, { id: n.id }); assert.deepEqual(got.slice(1).map((x) => [x.r.act, x.r.owner, x.p, x.files]), [["pin", "ชื่อ 300", adm, true], ["adminDel", "ชื่อ 300", adm, true]], "ตอนลบ ไฟล์รูปต้องยังอยู่ให้ทำสำเนา"); assert.equal(fs.existsSync(got[2].r.pic.full), false);
  up = false; got.length = 0; assert.equal(post(b, { title: "ค้าง" }).ok, true); assert.equal(got.length, 0); up = true; fire("resourceStop", "sixski-admin"); fire("resourceStart", "sixski-admin"); flush(); assert.deepEqual(got.map((x) => x.r.title), ["ค้าง"]);
  const s = pages.get("board").state(adm); assert(s.log.every((x) => x.text.length <= 200 && !("cid" in x) && !("pic" in x))); fire("resourceStop", "Portkey_Board"); sxOn = false; delete sx.logBoard;
});
ok("v1.2.0 ประกาศจากระบบ: เรื่องละ 1 แผ่น แผ่นใหม่แทนแผ่นเก่า เปลี่ยนวันได้ หมดเวลาหายเอง", () => {
  const of = () => M.db.list.filter((n) => n.sys === "stars"), base = Date.now();
  assert.equal(api.notice("stars", { text: "" }), false); assert.equal(api.notice("bad tag!", { title: "x" }), false); assert.equal(api.notice("stars", { scope: "zzz", title: "x" }), false);
  assert.equal(api.notice("stars", { title: "นักเรียนดีเด่น มกราคม 2027", text: "กริฟฟินดอร์: A\nสลิธีริน: B", days: 14 }), true); assert.equal(of().length, 1); assert.equal(of()[0].scope, "common"); assert.equal(Math.round((of()[0].exp - base) / 86400000), 14);
  assert.equal(api.notice("stars", { title: "ก.พ.", text: "x", days: 999 }), true); assert.equal(of().length, 1); assert.equal(of()[0].title, "ก.พ."); assert.equal(of()[0].days, 31);
  assert.equal(api.noticeDays("stars", 7), true); assert.equal(of()[0].exp, of()[0].at + 7 * 86400000); assert.equal(api.noticeDays("none", 7), false);
  const keep = M.db.list.filter((n) => !n.sys).length; assert.ok(keep >= 0); skew += 7 * 86400000 + 1000; api.noticeDays("stars", 7); assert.equal(of().length, 0); skew -= 7 * 86400000 + 1000;
});
ok("กดถี่เกินไปถูกกัน", () => { skew += 31000; players = [a]; fire("resourceStart", "Portkey_Board"); a.sent = []; for (let i = 0; i < 40; i++) from("pkboard:use", a, { id: B.id }); assert.equal(a.sent.filter((x) => x[0] === "pkboard:open").length, 20); });
ok("v1.3.0 หน้าป้าย F: ครั้งแรกเก็บระยะรายบอร์ดเดิม · เปลี่ยนค่ากลาง = ทุกบอร์ดตาม", () => {
  const old = global.Exports.get; let cb = null, reg = null;
  global.Exports.get = (r) => (r === "sixski-hud" ? { fprompt: { register: (id, d) => { reg = [id, d.key, d.zCm]; cb = d.onChange; return { key: "f", text: "", zCm: -60, rangeM: 2 }; } } } : old(r));
  const b = M.cfg.boards[0]; b.use = 320; fire("resourceStart", "sixski-hud"); flush();
  assert.deepEqual(reg, ["Portkey_Board.read", "f", -60]); assert.equal(b.use, 320);
  cb({ key: "f", rangeM: 5 }); assert.ok(M.cfg.boards.every((x) => x.use === 500 && x.see >= 500));
  fire("resourceStop", "sixski-hud"); assert.ok(M.cfg.boards.every((x) => x.use === 500)); global.Exports.get = old;
});
ok("ไฟล์ข้อมูลเสีย: ไม่ล้ม และเก็บไฟล์เดิมไว้", () => {
  M.flushAll(); fs.writeFileSync(path.join(DATA, "notes.json"), "{พัง"); delete require.cache[require.resolve("../server/main.js")];
  const M2 = require("../server/main.js"); assert.equal(M2.db.list.length, 0); assert.equal(fs.readFileSync(path.join(DATA, "notes.broken.json"), "utf8"), "{พัง");
});
assert.deepEqual(errors, []);
fs.rmSync(DATA, { recursive: true, force: true });
process.stdout.write(`server.test: ${n} ผ่านทั้งหมด\n`);
