// เทส v2.34.0 กล่องแอดมิน: เก็บเข้า / ให้ผู้เล่น / ประวัติ / ทำลายทั้งกล่อง · node Portkey_Bag/test/v2340.test.js
const fs = require("fs"), path = require("path");
const { boot } = require("./pack-world.js");
let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i === undefined ? "" : JSON.stringify(i)); } };
const S = boot({ items: { bread: { label: "ขนมปัง", weight: 1, maxStack: 20, category: "food" }, rock: { label: "หิน", weight: 40, maxStack: 10, category: "other" } } });
// คนที่สอง = ผู้เล่น · คนแรก = แอดมิน
const grants = new Set(["viewBag", "items"]); let head = false;
Object.assign(S.p, {});
const t = { id: 2, nickname: "Luna", accountId: "a2", props: {}, location: () => ({ x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland" }), emit() {}, equipProp() {}, clearProp() {} };
S.R("globalThis").__t = t; S.R("globalThis").__g = grants; S.R("globalThis").__h = () => head;
S.R("target = (a, sid, perm) => !__g.has(perm) ? { error: 'ไม่มีสิทธิ์' } : { player: __t, sid: 2, name: 'Luna' };adapter.can = (p, k) => __g.has(k); { const h = host; host = () => ({ ...h(), isHead: () => __h() }); }");
const A = () => S.R("acct")(t), view = () => S.R("boxView")(S.p, 2), mv = (o) => S.R("boxMove")(S.p, { sid: 2, ...o });
S.R("addItem")(A(), "bread", 12); const n = (id) => A().items[id] || 0, inBox = (id) => (view().box.find((x) => x.id === id) || { count: 0 }).count;
ok("view: player bag + empty box", view().items.some((x) => x.id === "bread" && x.count === 12 && x.max === 20) && !view().box.length && view().canTake && view().canGive, view());
let r = mv({ dir: "in", itemId: "bread", qty: 5 }); ok("take 5 into the box", r.n === 5 && n("bread") === 7 && inBox("bread") === 5, r);
r = mv({ dir: "in", itemId: "bread", qty: 999 }); ok("asking for more than they have = all of it, no extra", r.n === 7 && n("bread") === 0 && inBox("bread") === 12, r);
ok("nothing left to take", !!mv({ dir: "in", itemId: "bread", qty: 1 }).error);
r = mv({ dir: "out", itemId: "bread", qty: 2 }); ok("give 2 back", r.n === 2 && n("bread") === 2 && inBox("bread") === 10, r);
for (const q of [0, -5, "x", 1.5e9]) ok(`bad amount ${q} refused`, !!mv({ dir: "out", itemId: "bread", qty: q }).error);
for (const id of ["__proto__", "constructor", "nope"]) ok(`bad item ${id} refused`, !!mv({ dir: "out", itemId: id, qty: 1 }).error && !!mv({ dir: "in", itemId: id, qty: 1 }).error);
ok("totals never change", n("bread") + inBox("bread") === 12);
// กระเป๋าเต็ม: ให้เท่าที่ใส่ได้ ที่เหลืออยู่ในกล่อง
S.R("box").items.rock = 9; r = mv({ dir: "out", itemId: "rock", qty: 9 });
ok("heavy item: only what fits, rest stays", r.n > 0 && r.n < 9 && n("rock") + inBox("rock") === 9, [r, n("rock"), inBox("rock")]);
ok("full bag: clear refusal, box untouched", (() => { const b = inBox("rock"), x = mv({ dir: "out", itemId: "rock", qty: 9 }); return !!x.error && inBox("rock") === b; })());
// สิทธิ์
grants.delete("items"); ok("no give permission: cannot take out", !!mv({ dir: "out", itemId: "bread", qty: 1 }).error && view().canGive === false); grants.add("items");
grants.delete("viewBag"); ok("no view permission: nothing", !!mv({ dir: "in", itemId: "bread", qty: 1 }).error && !!view().error); grants.add("viewBag");
// ประวัติ + ทำลาย
const pg = () => S.R("boxPage")(S.p); ok("history newest first, both directions", pg().log[0].k === "out" && pg().log.some((x) => x.k === "in" && x.n === 7 && x.label === "ขนมปัง") && pg().log.every((x) => x.by && x.to), pg().log.slice(0, 2));
ok("history shows no account ids", pg().log.every((x) => !("acc" in x) && !("ba" in x)));
const burn = (w) => S.R("boxBurn")(S.p, { word: w });
ok("burn: Admin refused", !!burn("ทำลาย").error); head = true; ok("burn: wrong word refused", !!burn("ทำล").error && inBox("bread") === 10);
ok("burn: everything gone + logged", /ทำลายของในกล่อง/.test(burn("ทำลาย")) && !view().box.length && pg().log[0].k === "burn" && /ขนมปัง/.test(pg().log[0].what), pg().log[0]);
ok("burn: empty box refused", !!burn("ทำลาย").error); ok("player bag untouched by burn", n("bread") === 2);
// เปิดใหม่ยังอยู่
mv({ dir: "in", itemId: "bread", qty: 1 }); S.R("flushAll()");
const f = path.join(S.data, "adminbox.json"); ok("saved to its own file", fs.existsSync(f) && JSON.parse(fs.readFileSync(f, "utf8")).items.bread === 1, fs.readdirSync(S.data));
console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
