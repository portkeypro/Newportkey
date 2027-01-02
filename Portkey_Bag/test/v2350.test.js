// v2.35.0 หน้า แจกของ: แพ็กเกจ · แจกทั้งเซิร์ฟ · โค้ด (เซิร์ฟจำลอง)
const { boot } = require("./pack-world.js"), vm = require("vm");
let pass = 0, fail = 0; const ok = (n, c, x) => { c ? pass++ : fail++; if (!c) console.log("FAIL", n, x === undefined ? "" : JSON.stringify(x)); };
const ITEMS = { bread: { label: "ขนมปัง", icon: "🍞", category: "food", weight: 1, maxStack: 20 }, potion: { label: "ยา", icon: "🧪", category: "other", weight: 2, maxStack: 5 } };
const S = boot({ items: ITEMS }), G = S.R("gifts"), P = S.R("accounts");
const act = (t, d, who) => G.act(who || S.p, t, d), st = () => G.state(S.p), acc = () => S.R("acct")(S.p);
S.R("host()").outranks = () => true;
// แพ็กเกจ
ok("no name refused", /ชื่อ/.test((act("packSave", { items: [{ itemId: "bread", n: 1 }] }) || {}).error));
ok("empty refused", !!act("packSave", { name: "x" }).error);
ok("unknown item dropped -> empty refused", !!act("packSave", { name: "x", items: [{ itemId: "__proto__", n: 1 }, { itemId: "nope", n: 2 }] }).error);
ok("create", /สร้าง/.test(act("packSave", { name: "ของ<b>ขวัญ", icon: "🎁", items: [{ itemId: "bread", n: 10 }, { itemId: "potion", n: 99 }, { itemId: "bread", n: 3 }], money: 500, galleon: 2 })));
let p = st().packs[0];
ok("sanitized, qty capped, no duplicate", p.name === "ของbขวัญ" && p.items.length === 2 && p.items[1].n === 5, p);
const gid = `gift_${p.id}`;
ok("box is a catalog item, hidden from the picker", !!S.R("catalog")[gid] && !st().catalog[gid]);
ok("box cannot be put in a box", !!act("packSave", { name: "y", items: [{ itemId: gid, n: 1 }] }).error);
// โค้ด
ok("bad code refused", !!act("codeSave", { code: "a b", pack: p.id }).error && !!act("codeSave", { code: "ABC", pack: p.id }).error);
ok("code needs pack", !!act("codeSave", { code: "NEWYEAR", pack: 99 }).error);
ok("create code", /สร้าง/.test(act("codeSave", { code: "newyear27", pack: p.id, limit: 1, once: true })));
ok("same code refused", !!act("codeSave", { code: "NEWYEAR27", pack: p.id }).error);
ok("pack in use by code can't be deleted", /โค้ด/.test(act("packDel", { id: p.id }).error));
const had = acc().items[gid] || 0;
ok("/code in chat works, any case", /สำเร็จ/.test(S.say("code", "NewYear27")) && acc().items[gid] === had + 1, S.says);
ok("second use refused", /ใช้โค้ดนี้ไปแล้ว/.test(S.say("code", "newyear27")));
{ // v2.39.0 หน้าต่างกรอกโค้ด
  const got = [], real = S.p.emit; S.p.emit = (e, d) => got.push([e, JSON.parse(d)]);
  S.says.length = 0; const t = S.say("code"); ok("/code alone opens the window, says nothing", !t && got.some(([e, d]) => e === "pkbag:ui" && d.view === "code"), got);
  const win = (c) => { got.length = 0; S.handlers["pkbag:code"](S.p, { code: c }); return (got.find(([e]) => e === "pkbag:codeDone") || [])[1]; };
  act("codeSave", { code: "WINDOW1", pack: p.id, once: false }); const n = acc().items[gid]; const a = win(" window1 ");
  ok("window: box received, name shown", a.ok === true && a.text === "ได้รับ ของbขวัญ แล้ว" && acc().items[gid] === n + 1, a);
  ok("window: wrong / empty / odd input", win("NOPE99").text === "ไม่มีโค้ดนี้ ตรวจตัวสะกดอีกครั้ง" && win("").ok === false && win({ x: 1 }).ok === false);
  S.p.emit = real; acc().items[gid] = n;
}
let H = S.R("host()"); H.charId = () => "77";
ok("another character: limit reached", /ครบจำนวน/.test(S.say("code", "NEWYEAR27")));
H.charId = () => ""; ok("character not ready", /รอตัวละคร/.test(S.say("code", "NEWYEAR27"))); H.charId = () => "77";
const real = Date.now();
act("codeSave", { code: "LATER1", pack: p.id, from: real + 36e5, to: real + 72e5 }); ok("not yet", /ใช้ได้ตั้งแต่ \d\d\/\d\d \d\d:\d\d/.test(S.say("code", "LATER1")));
ok("end before start refused", !!act("codeSave", { code: "BADTIME", pack: p.id, from: real + 72e5, to: real + 36e5 }).error);
act("codeSave", { code: "GONE11", pack: p.id, to: Date.now() + 15 }); { const t = Date.now() + 25; while (Date.now() < t); }
ok("expired", /หมดอายุ/.test(S.say("code", "GONE11")));
act("codeSave", { code: "AGAIN", pack: p.id, once: false }); S.say("code", "AGAIN"); ok("reusable twice", /สำเร็จ/.test(S.say("code", "AGAIN")));
const c0 = st().codes.find((c) => c.code === "AGAIN"); acc().items[gid] = 99; const say = S.say("code", "AGAIN");
ok("bag full: right not used", /ยังไม่เสียสิทธิ์/.test(say) && st().codes.find((c) => c.code === "AGAIN").used === c0.used, say);
// เปิดกล่อง
acc().items = { [gid]: 2 }; const m0 = acc().money, g0 = acc().galleon || 0;
S.use(gid); ok("open gives everything", acc().items.bread === 10 && acc().items.potion === 5 && acc().money === m0 + 500 && acc().galleon === g0 + 2 && acc().items[gid] === 1, acc());
S.use(gid); ok("no room: nothing changes", acc().items[gid] === 1 && acc().items.bread === 10 && acc().items.potion === 5 && acc().money === m0 + 500, acc());
// แจก
acc().items = {};
H.findPlayer = (sid) => (Number(sid) === 1 ? S.p : null);
const r1 = act("packSend", { id: p.id, sids: [1, 1, 5] }); ok("send once per person", /แล้ว 1 คน/.test(r1) && acc().items[gid] === 1, r1);
ok("nobody online selected", !!act("packSend", { id: p.id, sids: [5] }).error);
const r2 = act("allSend", { itemId: "bread", n: 500, who: "online" }); ok("whole server, qty capped to stack", acc().items.bread === 20, r2);
const r3 = act("allSend", { itemId: "bread", n: 5, who: "online" }); ok("full: waits", /1 คนกระเป๋าเต็ม/.test(r3) && acc().items.bread === 20, r3);
G.tick(); ok("still waiting, still 20", acc().items.bread === 20); acc().items.bread = 1; G.tick(); ok("given when room", acc().items.bread === 6); G.tick(); ok("never twice", acc().items.bread === 6);
act("allSend", { itemId: "potion", n: 1, who: "all", days: 3 }); ok("everyone until date", acc().items.potion === 1 && !st().drops[0].done && st().drops[0].all);
H.charId = () => ""; const late = { ...S.p, accountId: "a2", nickname: "L" };
ok("character not chosen: not yet", G.tick() === 0); H.charId = () => "77";
ok("stop", /หยุด/.test(act("dropStop", { id: st().drops[0].id })) && !!act("dropStop", { id: st().drops[0].id }).error);
// ลบ
for (const c of st().codes) act("codeDel", { id: c.id });
acc().items[gid] = 1; ok("delete pack", /ลบ/.test(act("packDel", { id: p.id })) && !st().packs.length); ok("held box still opens", !!S.R("catalog")[gid]); acc().items = { [gid]: 1 }; S.use(gid); ok("opened after delete", acc().items.bread === 10 && !acc().items[gid]);
S.R("gifts").setup(); ok("catalog cleaned when none left", !S.R("catalog")[gid]);
// สิทธิ์
H.can = (_, k) => k.endsWith(".items"); ok("no money right: cash refused", /เงิน/.test(act("packSave", { name: "c", money: 5 }).error)); ok("items only ok", /สร้าง/.test(act("packSave", { name: "c", items: [{ itemId: "bread", n: 1 }] })));
H.can = () => false; ok("no right", /สิทธิ์/.test(act("packSave", { name: "z", items: [{ itemId: "bread", n: 1 }] }).error)); ok("unknown act", act("constructor", {}) === null);
// กันเดาโค้ด
for (let i = 0; i < 5; i++) S.say("code", `WRONG${i}`); ok("guess limit", /หลายครั้ง/.test(S.say("code", "WRONG9")));
{ const e = S.errs.filter((x) => !/gamedata/.test(x)); ok("no errors", !e.length, e); };
console.log(`v2350 server: ${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
