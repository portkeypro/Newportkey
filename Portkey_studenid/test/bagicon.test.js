// เทสจำลองเซิร์ฟ v1.3.0: รูปบัตรในกระเป๋าตามบ้าน (Portkey_Bag 2.7.0+ ไอเท็มเฉพาะตัว) · node test/bagicon.test.js
"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const DATA = fs.mkdtempSync(path.join(os.tmpdir(), "pksid-icon-"));
const BAGDIR = fs.mkdtempSync(path.join(os.tmpdir(), "pksid-icon-bag-"));
fs.writeFileSync(path.join(BAGDIR, "package.json"), "{}");
process.env.PKSID_DATA_DIR = DATA;
process.env.PKSID_BAG_DIR = BAGDIR;
// คนที่ได้บัตรแบบเดิม (ไอเท็มธรรมดา) ไปแล้วตอน v1.2.0
fs.writeFileSync(path.join(DATA, "cards.json"), JSON.stringify({ c303: { name: "Old Card", year: 2, photo: "", house: "Ravenclaw", given: true, at: 1 } }));

let timers = [];
global.setTimeout = (fn) => { timers.push(fn); return timers.length; };
global.clearTimeout = () => {};
const flush = () => { for (let i = 0; i < 10 && timers.length; i++) { const t = timers; timers = []; t.forEach((f) => f()); } };
console.log = () => {};
const warns = []; console.warn = (...a) => warns.push(a.join(" "));
const errors = []; console.error = (...a) => errors.push(a.join(" "));

const handlers = new Map(), client = new Map();
global.Events = { on: (n, f) => { if (!handlers.has(n)) handlers.set(n, []); handlers.get(n).push(f); }, onClient: (n, f) => client.set(n, f) };
const fire = (n, ...a) => (handlers.get(n) || []).forEach((f) => f(...a));
let players = [];
global.PlayerManager = { getAll: () => players };
const chat = [];
global.Chat = { sendToPlayer: (p, text) => chat.push([p.id, text]) };
const active = new Map();
global.Imports = { get: (n) => (n === "hmp-core" ? { characters: { active: (p) => (active.has(p.id) ? { id: active.get(p.id) } : null) } } : null) };
function mkPlayer(id, nick, acc, cid) {
  const p = { id, nickname: nick, accountId: acc, connected: true, sent: [], position: { x: 0, y: 0, z: 0 }, emit(ev, data) { this.sent.push([ev, JSON.parse(data)]); } };
  if (cid) active.set(id, cid);
  return p;
}
const perms = new Set(), pages = new Map();
const sixski = { registerPerms: (res, list) => { for (const [k] of list) perms.add(`${res}.${k}`); return 1; },
  registerPage: (def) => { pages.set(def.id, def); return true; }, unregisterPage: (id) => pages.delete(id),
  can: (p, perm) => !!p.admin && perms.has(perm), log() {}, refreshPage() {}, sidOf: (p) => p.id, findPlayer: () => null };

// Portkey_Bag 2.7.0 (ทำตามของจริง: ensureItem ไม่ทับของเดิม, setItem, take, images, registerVirtualItems)
const catalog = {}, inv = new Map(), menus = new Map(), virt = new Map(); let refreshes = 0;
let lib = [{ path: "img/items/apple.png", cat: "items", file: "apple.png", name: "แอปเปิล" }, { path: "img/items/gry-crest.png", cat: "items", file: "gry-crest.png", name: "ตราสิงโต" }];
const bagInv = (p) => { if (!inv.has(p.accountId)) inv.set(p.accountId, {}); return inv.get(p.accountId); };
const bagApi = {
  imageBase: "/Portkey_Bag/ui/",
  registerItem: (id, def) => { catalog[id] = { ...(catalog[id] || {}), ...def, image: def.image || (catalog[id] || {}).image || "" }; return true; },
  ensureItem: (id, def) => { if (!catalog[id]) catalog[id] = { ...def }; return true; },
  item: (id) => (catalog[id] ? { id, ...catalog[id] } : null),
  setItem: (id, p) => { if (!catalog[id]) return false; if (p.image !== undefined) catalog[id].image = p.image; if (p.label !== undefined) catalog[id].label = p.label; return true; },
  images: () => lib,
  count: (p, id) => bagInv(p)[id] || 0,
  give: (p, id, n) => { const b = bagInv(p); b[id] = (b[id] || 0) + n; return { ok: true }; },
  take: (p, id, n) => { const b = bagInv(p); if ((b[id] || 0) < n) return false; b[id] -= n; if (!b[id]) delete b[id]; refreshes++; return true; },
  refreshBag: () => { refreshes++; },
  closeBag() {}, registerItemMenu: (id, m) => menus.set(id, m), unregisterItemMenu: (id) => menus.delete(id),
  registerVirtualItems: (id, p) => { virt.set(id, p); return true; }, unregisterVirtualItems: (id) => virt.delete(id),
};
// กระเป๋าตัวจริงแสดงไอเท็มเฉพาะตัวแบบนี้
const bagView = (p) => [...virt.entries()].flatMap(([vid, prov]) => prov.list(p).map((x) => ({ id: `v:${vid}:${x.key}`, ...x })));
const houses = new Map(); let sortedFn = null;
const dormApi = { houseOf: (p) => houses.get(active.get(p.id)) || "", onSorted: (n, fn) => { sortedFn = fn; }, offSorted: () => { sortedFn = null; } };
global.Exports = { register() {}, get: (res) => ({ "sixski-admin": sixski, Portkey_Bag: bagApi, Portkey_Dormitory: dormApi })[res] || null };

const S = require("../server/main.js");
let pass = 0;
function test(name, fn) { fn(); pass++; process.stdout.write(`ok - ${name}\n`); }

test("เปิด resource: ลงบัตรเฉพาะตัวกับกระเป๋า + ไอเท็มแม่แบบ 4 บ้าน + คัดลอกรูปเข้าคลัง", () => {
  flush();
  assert.ok(virt.has("studenid"));
  assert.strictEqual(S.linkState().virtualOk, true);
  for (const h of ["Gryffindor", "Ravenclaw", "Hufflepuff", "Slytherin"]) {
    const t = catalog[S.TPL_ID[h]];
    assert.ok(t, `แม่แบบ ${h}`);
    assert.strictEqual(t.image, S.BAG_IMG[h]);
    assert.ok(fs.existsSync(path.join(BAGDIR, "ui", ...S.BAG_IMG[h].split("/"))), `คัดลอกรูป ${h}`);
  }
  assert.ok(fs.existsSync(path.join(__dirname, "..", "ui", "img", "bag-gryffindor.png")));
});
test("ยังไม่ restart กระเป๋า (รูปเริ่มต้นยังไม่อยู่ในคลัง): ใช้รูปจาก Portkey_studenid ไปก่อน", () => {
  assert.strictEqual(S.tplOf("Gryffindor").url, S.OWN_IMG.Gryffindor);
  lib = lib.concat(["gryffindor", "ravenclaw", "hufflepuff", "slytherin"].map((h) => ({ path: `img/items/studenid-${h}.png`, cat: "items", file: `studenid-${h}.png`, name: "" })));
  assert.strictEqual(S.tplOf("Gryffindor").url, "img/items/studenid-gryffindor.png");
});

const alice = mkPlayer(1, "Alice", "acc-a", 101);
test("ยังไม่มีบ้าน: กระเป๋าไม่มีบัตร", () => {
  players = [alice];
  fire("hmp:character:loaded", { player: alice, character: { id: 101, firstName: "Alice", lastName: "Smith" } });
  flush();
  assert.deepStrictEqual(bagView(alice), []);
});
test("หมวกประกาศบ้าน: ได้บัตรรูปของบ้านนั้นทันที ไม่ใช่ไอเท็มธรรมดา", () => {
  houses.set(101, "Slytherin");
  sortedFn(alice, "Slytherin");
  flush();
  const v = bagView(alice);
  assert.strictEqual(v.length, 1);
  assert.strictEqual(v[0].id, "v:studenid:card");
  assert.strictEqual(v[0].image, "img/items/studenid-slytherin.png");
  assert.deepStrictEqual(v[0].cmds.map((c) => c.key), ["use", "edit"]);
  assert.strictEqual(bagApi.count(alice, S.ITEM_ID), 0, "ไม่ใส่ไอเท็มธรรมดาแล้ว");
  assert.ok(S.cards.c101.given);
  assert.ok(alice.sent.some(([ev, d]) => ev === "pksid:msg" && /ได้รับบัตรนักเรียน/.test(d.msg)));
  assert.strictEqual(S.giveCard(alice, false).ok, false);
  assert.strictEqual(bagView(alice).length, 1, "มีใบเดียวเสมอ");
});
test("คลิกขวา ใช้ / แก้ไขบัตร ผ่านกระเป๋า", () => {
  alice.sent = [];
  assert.strictEqual(virt.get("studenid").run(alice, "card", "use"), true);
  assert.ok(alice.sent.some(([ev, d]) => ev === "pksid:show" && d.mode === "own" && d.card.house === "Slytherin"));
  alice.sent = [];
  virt.get("studenid").run(alice, "card", "edit");
  assert.ok(alice.sent.some(([ev]) => ev === "pksid:edit"));
  assert.strictEqual(virt.get("studenid").run(alice, "nope", "use"), false);
  client.get("pksid:photo")(alice, { url: "https://cdn.example.com/me.png" });
  assert.strictEqual(S.cards.c101.photo, "https://cdn.example.com/me.png", "แก้รูปได้ (มีบัตรในกระเป๋า)");
});
test("บัตรแบบเดิมในกระเป๋า: เปลี่ยนเป็นแบบใหม่ให้เอง", () => {
  const old = mkPlayer(3, "Old Card", "acc-old", 303);
  houses.set(303, "Ravenclaw");
  bagInv(old)[S.ITEM_ID] = 1;
  players.push(old);
  fire("hmp:character:loaded", { player: old, character: { id: 303, name: "Old Card" } });
  flush();
  assert.strictEqual(bagApi.count(old, S.ITEM_ID), 0, "เอาบัตรเดิมออก");
  const v = bagView(old);
  assert.strictEqual(v.length, 1);
  assert.strictEqual(v[0].image, "img/items/studenid-ravenclaw.png");
  // เปิดกระเป๋าแล้วยังเจอไอเท็มเก่า (เช่น แอดมินแจกแม่แบบเอง) ก็ย้ายให้
  bagInv(old)[S.TPL_ID.Ravenclaw] = 1;
  bagView(old); flush();
  assert.strictEqual(bagApi.count(old, S.TPL_ID.Ravenclaw), 0);
  assert.strictEqual(bagView(old).length, 1);
});
test("แอดมินตั้งรูปบ้านจากคลังรูปกระเป๋า · ผู้เล่นบ้านนั้นเห็นรูปใหม่", () => {
  const boss = mkPlayer(9, "Boss", "acc-boss", 909); boss.admin = true; players.push(boss);
  const page = pages.get("studenid");
  const st = page.state(boss);
  assert.strictEqual(st.bag.ok, true);
  assert.strictEqual(st.bag.virtual, true);
  assert.deepStrictEqual(st.bag.houses.map((x) => x.house), ["Gryffindor", "Ravenclaw", "Hufflepuff", "Slytherin"]);
  assert.ok(st.bag.houses.every((x) => !x.custom && x.url.startsWith("/Portkey_Bag/ui/img/items/studenid-")));
  assert.ok(st.bag.lib.some((x) => x.path === "img/items/apple.png"));
  assert.match(page.act(boss, "setBagImage", { house: "Slytherin", path: "img/items/gry-crest.png" }), /ตั้งรูปบัตร Slytherin/);
  assert.strictEqual(bagView(alice)[0].image, "img/items/gry-crest.png");
  assert.strictEqual(bagView(players.find((p) => p.id === 3))[0].image, "img/items/studenid-ravenclaw.png", "บ้านอื่นไม่เปลี่ยน");
  assert.ok(page.state(boss).bag.houses.find((x) => x.house === "Slytherin").custom);
  // รูปที่ไม่อยู่ในคลัง / บ้านที่ไม่มี = ไม่ได้
  assert.ok(page.act(boss, "setBagImage", { house: "Slytherin", path: "../../secret.png" }).error);
  assert.ok(page.act(boss, "setBagImage", { house: "Durmstrang", path: "img/items/apple.png" }).error);
  // ตั้งในหน้า ADMIN › กระเป๋า › ไอเท็ม (เหมือนของในร้าน) ก็ได้ผลเหมือนกัน
  bagApi.setItem(S.TPL_ID.Ravenclaw, { image: "img/items/apple.png" });
  assert.strictEqual(bagView(players.find((p) => p.id === 3))[0].image, "img/items/apple.png");
  // กลับไปรูปเริ่มต้น
  assert.match(page.act(boss, "setBagImage", { house: "Slytherin", path: "" }), /รูปเริ่มต้น/);
  assert.strictEqual(bagView(alice)[0].image, "img/items/studenid-slytherin.png");
  // ไม่มีสิทธิ์ = สั่งไม่ได้
  assert.ok(page.act(alice, "setBagImage", { house: "Slytherin", path: "img/items/apple.png" }).error);
});
test("ย้ายบ้าน: รูปบัตรเปลี่ยนตาม", () => {
  houses.set(101, "Hufflepuff");
  sortedFn(alice, "Hufflepuff"); flush();
  assert.strictEqual(bagView(alice)[0].image, "img/items/studenid-hufflepuff.png");
});
test("restart กระเป๋า: ไม่ทับรูปที่แอดมินตั้ง และไม่คัดลอกรูปซ้ำ", () => {
  fire("resourceStop", "Portkey_Bag");
  assert.strictEqual(S.linkState().virtualOk, false);
  fire("resourceStart", "Portkey_Bag"); flush();
  assert.strictEqual(S.linkState().virtualOk, true);
  assert.strictEqual(catalog[S.TPL_ID.Ravenclaw].image, "img/items/apple.png");
  assert.strictEqual(S.copyImagesToBag(), 0);
});
test("/checkid บอกรูปบัตรตามบ้าน", () => {
  chat.length = 0;
  fire("chatCommand", alice, "/checkid", "checkid");
  const text = chat.map(([, t]) => t).join("\n");
  assert.match(text, /อยู่ในกระเป๋า ✅/);
  assert.match(text, /บัตรในกระเป๋า: รูปตามบ้าน ✅ · รูปบ้าน Hufflepuff: รูปเริ่มต้น/);
  chat.length = 0;
  fire("chatCommand", players.find((p) => p.id === 9), "/checkid", "checkid");
  assert.ok(chat.some(([, t]) => /\[แอดมิน\] รูปบัตรในกระเป๋า: .*Ravenclaw ตั้งเอง/.test(t)));
});
test("ปิด resource: เอาบัตรเฉพาะตัวออกจากกระเป๋า", () => {
  fire("resourceStop", "Portkey_studenid");
  assert.ok(!virt.has("studenid"));
});
assert.deepStrictEqual(errors, []);
assert.ok(!warns.some((w) => /older than 2\.7\.0/.test(w)));
process.stdout.write(`\n${pass} tests passed\n`);
