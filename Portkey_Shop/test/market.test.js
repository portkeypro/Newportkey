// เทสตลาดกลาง (v1.11.0) ฝั่งเซิร์ฟ: node Portkey_Shop/test/market.test.js · ใช้ Portkey_Bag + Portkey_Shop จริงในเซิร์ฟจำลอง
const fs = require("fs"), path = require("path");
const { world, last, runner, eq, yes } = require("./world");
const { t, done } = runner();
const ITEMS = { herb: { label: "ใบดิตตานี", icon: "🌿", weight: 1, maxStack: 100 }, fang: { label: "เขี้ยว", icon: "🦷", weight: 1, maxStack: 50 }, rock: { label: "หิน", icon: "🪨", weight: 30, maxStack: 50 }, gift: { label: "ของแจก", icon: "🎁", weight: 1, maxStack: 5, noGive: true } };
const SHOPS = { list: [{ id: "m1", name: "ตลาดกลาง", kind: "market", npc: "AlbieWeekes", x: 0, y: 0, z: 0 }, { id: "m2", name: "ตลาด 2", kind: "market", npc: "AlbieWeekes", x: 90000, y: 0, z: 0 }, { id: "s1", name: "ร้าน", npc: "AlbieWeekes", x: 0, y: 0, z: 0, stock: [], buy: [] }] };
function setup(o = {}) {
  const W = world({ bagData: { "items.json": ITEMS }, shopData: { "shops.json": SHOPS, ...(o.shopData || {}) }, ...o.world });
  const B = W.B(), a = W.mkP(1), b = W.mkP(2), c = W.mkP(3, { x: 90000, y: 0, z: 0 });
  for (const p of [a, b, c]) { B.takeMoney(p, B.money(p)); B.addMoney(p, 3000, "", true); }
  B.give(a, "herb", 32); B.give(a, "gift", 2);
  const mk = (p, op, d = {}, shopId = "m1") => { p.out.length = 0; W.shop.client["pkshop:mk"](p, { shopId, op, ...d }); const m = p.out.filter((x) => x[0] === "pkshop:msg" && !x[1].note).pop(); return m ? m[1] : null; };
  const open = (p, id = "m1") => { W.shop.client["pkshop:open"](p, { id }); return last(p, "pkshop:market"); };
  const data = () => W.shop.run("marketData"), page = W.pages.find((x) => x.id === "shop");
  return { W, B, a, b, c, mk, open, data, page, act: (p, ty, d) => page.act(p, ty, d) };
}
const DAY = 86400000;

t("open: market view, not the normal shop window", () => {
  const { a, open } = setup(); const d = open(a).data;
  yes(!last(a, "pkshop:ui")); eq([d.name, d.on, d.money, d.offers.length, d.wait], ["ตลาดกลาง", true, 3000, 0, 0]);
  eq(d.rule, { fee: 2, feeMin: 20, cut: 3, days: 3, slots: 10 });
  eq(d.bag.map((x) => [x.k, !!x.ban]), [["herb", false], ["gift", true]]);
});
t("list 10x100: pay 20, goods leave the bag, other markets see it", () => {
  const { a, c, B, mk, open } = setup();
  yes(mk(a, "list", { itemId: "herb", qty: 10, price: 100 }).ok);
  eq([B.money(a), B.count(a, "herb")], [2980, 22]);
  const d = open(c, "m2").data; eq(d.offers.map((o) => [o.k, o.n, o.p, o.who, !!o.mine]), [["herb", 10, 100, "P1", false]]);
});
t("fee: 2% rounded up, never under 20", () => {
  const { a, B, mk } = setup(); mk(a, "list", { itemId: "herb", qty: 1, price: 5 }); eq(B.money(a), 2980);
  mk(a, "list", { itemId: "herb", qty: 10, price: 1001 / 1 }); eq(B.money(a), 2980 - 201);
});
t("sold out: seller gets 950 net in total and it moves to the done list", () => {
  const { a, b, B, mk, open } = setup(); mk(a, "list", { itemId: "herb", qty: 10, price: 100 });
  const id = open(b).data.offers[0].id;
  yes(mk(b, "buy", { offer: id, qty: 10 }).ok); eq([B.money(b), B.count(b, "herb")], [2000, 10]);
  const d = open(a).data; eq([d.wait, d.mine.length, d.done, d.offers.length], [970, 0, [{ k: "herb", n: 10, p: 100, got: 970 }], 0]);
  yes(mk(a, "claim").ok); eq(B.money(a), 2980 + 970); eq(open(a).data.wait, 0);
  yes(!mk(a, "claim").ok); eq(B.money(a), 3950);
});
t("partial sale: money ready at once, rest stays, take back returns only what is left", () => {
  const { a, b, B, mk, open } = setup(); mk(a, "list", { itemId: "herb", qty: 5, price: 100 });
  const id = open(b).data.offers[0].id; mk(b, "buy", { offer: id, qty: 2 });
  let d = open(a).data; eq([d.wait, d.mine[0].sold, d.mine[0].n, d.mine[0].got], [194, 2, 5, 194]);
  yes(mk(a, "back", { id }).ok); eq(B.count(a, "herb"), 30);
  d = open(a).data; eq([d.wait, d.mine.length, d.done.length], [194, 0, 0]);
  yes(!mk(a, "back", { id }).ok); eq(B.count(a, "herb"), 30);
});
t("selling one by one costs the same 3% as selling all at once", () => {
  const { a, b, mk, open } = setup(); mk(a, "list", { itemId: "herb", qty: 20, price: 10 });
  const id = open(b).data.offers[0].id; for (let i = 0; i < 20; i++) mk(b, "buy", { offer: id, qty: 1 });
  eq(open(a).data.wait, 194);
});
t("cannot buy own goods, more than left, without money, or twice", () => {
  const { a, b, B, mk, open } = setup(); mk(a, "list", { itemId: "herb", qty: 5, price: 700 });
  const id = open(b).data.offers[0].id;
  yes(!mk(a, "buy", { offer: id, qty: 1 }).ok); yes(!mk(b, "buy", { offer: id, qty: 6 }).ok); yes(!mk(b, "buy", { offer: id, qty: 5 }).ok);
  for (const q of [0, -3, "x", null, 0.5, NaN]) yes(!mk(b, "buy", { offer: id, qty: q }).ok, String(q));
  eq([B.money(b), B.count(b, "herb"), open(a).data.wait], [3000, 0, 0]);
  yes(mk(b, "buy", { offer: id, qty: 4 }).ok); yes(!mk(b, "buy", { offer: id, qty: 2 }).ok); eq(B.money(b), 200);
});
t("full bag: buyer keeps money, seller goods wait at the market", () => {
  const { a, b, B, mk, open } = setup(); B.give(a, "rock", 3); yes(mk(a, "list", { itemId: "rock", qty: 3, price: 10 }).ok);
  B.give(b, "rock", 6); const id = open(b).data.offers[0].id;
  yes(!mk(b, "buy", { offer: id, qty: 1 }).ok); eq([B.money(b), B.count(b, "rock")], [3000, 6]);
  B.give(a, "rock", 5); yes(!mk(a, "back", { id }).ok); eq([B.count(a, "rock"), open(a).data.mine.length], [5, 1]);
  B.take(a, "rock", 5); yes(mk(a, "back", { id }).ok); eq(B.count(a, "rock"), 3);
});
t("list checks: qty, price, no-give item, money for the fee, 10 slots", () => {
  const { a, B, mk, data } = setup();
  for (const [q, p] of [[0, 5], [33, 5], [-1, 5], [1, 0], [1, -5], ["a", 5], [1, 2e9]]) yes(!mk(a, "list", { itemId: "herb", qty: q, price: p }).ok, `${q}/${p}`);
  yes(!mk(a, "list", { itemId: "gift", qty: 1, price: 50 }).ok); yes(!mk(a, "list", { itemId: "nope", qty: 1, price: 50 }).ok);
  B.takeMoney(a, 2990); yes(!mk(a, "list", { itemId: "herb", qty: 1, price: 5 }).ok); eq([B.money(a), B.count(a, "herb")], [10, 32]);
  B.addMoney(a, 2990, "", true); for (let i = 0; i < 10; i++) yes(mk(a, "list", { itemId: "herb", qty: 1, price: 50 }).ok);
  yes(!mk(a, "list", { itemId: "herb", qty: 1, price: 50 }).ok); eq([data().list.length, B.count(a, "herb")], [10, 22]);
});
t("must stand at a market NPC", () => {
  const { a, b, mk, data } = setup(); yes(!mk(a, "list", { itemId: "herb", qty: 1, price: 5 }, "m2").ok); yes(!mk(a, "list", { itemId: "herb", qty: 1, price: 5 }, "s1").ok);
  eq(data().list.length, 0); eq(mk(b, "constructor"), null); eq(mk(b, "__proto__"), null);
});
t("3 days later: not for sale, still in the 10 slots, seller takes it back", () => {
  const { W, a, b, B, mk, open, data } = setup(); mk(a, "list", { itemId: "herb", qty: 5, price: 100 });
  const l = data().list[0]; eq(l.end - l.at, 3 * DAY); l.end = Date.now() - 1;
  eq(W.shop.run("sweepMarket()"), 1); eq(W.shop.run("sweepMarket()"), 0);
  eq(open(b).data.offers.length, 0); yes(!mk(b, "buy", { offer: l.id, qty: 1 }).ok);
  eq(open(a).data.mine.map((m) => m.st), ["over"]); yes(mk(a, "back", { id: l.id }).ok); eq(B.count(a, "herb"), 32);
});
t("seller online anywhere gets a note at every sale, offline seller gets the money later", () => {
  const { W, a, b, mk, open } = setup(); mk(a, "list", { itemId: "herb", qty: 5, price: 100 }); const id = open(b).data.offers[0].id;
  a.out.length = 0; mk(b, "buy", { offer: id, qty: 1 }); const n = last(a, "pkshop:msg"); yes(n.note && n.msg.includes("x1") && n.msg.includes("97"), JSON.stringify(n));
  W.shop.run("PlayerManager").getAll().splice(0, 1); a.out.length = 0; mk(b, "buy", { offer: id, qty: 1 }); eq(a.out.length, 0);
  const again = W.mkP(9); again.accountId = "acc1"; eq(open(again).data.wait, 194);   // player id ใหม่ ตัวละครเดิม
});
t("open pages update when someone buys · closed pages do not", () => {
  const { W, a, b, c, mk, open } = setup(); mk(a, "list", { itemId: "herb", qty: 5, price: 100 }); open(c, "m2"); const id = open(b).data.offers[0].id;
  c.out.length = 0; mk(b, "buy", { offer: id, qty: 1 }); const u = last(c, "pkshop:market"); eq([u.upd, u.data.offers[0].n], [true, 4]);
  W.shop.client["pkshop:closed"](c); c.out.length = 0; mk(b, "buy", { offer: id, qty: 1 }); eq(c.out.length, 0);
});
t("admin rules: price range, ban, fee, close", () => {
  const { a, b, B, mk, open, act } = setup(); mk(a, "list", { itemId: "herb", qty: 2, price: 100 });
  yes(typeof act(a, "marketSave", { on: true, fee: 5, feeMin: 1, cut: 10, days: 2, slots: 3, rules: [{ itemId: "herb", lo: 5, hi: 50 }, { itemId: "herb", lo: 1 }, { itemId: "fang", ban: true }] }) === "string");
  yes(!mk(a, "list", { itemId: "herb", qty: 1, price: 51 }).ok); yes(!mk(a, "list", { itemId: "herb", qty: 1, price: 4 }).ok);
  const m = B.money(a); yes(mk(a, "list", { itemId: "herb", qty: 2, price: 50 }).ok); eq(B.money(a), m - 5);
  B.give(a, "fang", 1); yes(!mk(a, "list", { itemId: "fang", qty: 1, price: 5 }).ok);
  const L = open(b).data.offers; mk(b, "buy", { offer: L.find((x) => x.p === 100).id, qty: 1 }); eq(open(a).data.wait, 97);   // ลงไว้ก่อนเปลี่ยน = หักอัตราเดิม
  act(a, "marketSave", { on: false }); const d = open(b).data; eq([d.on, d.rule.fee], [false, 5]);
  yes(!mk(b, "buy", { offer: L[0].id, qty: 1 }).ok); yes(!mk(a, "list", { itemId: "herb", qty: 1, price: 10 }).ok);
  yes(mk(a, "claim").ok); yes(mk(a, "back", { id: L[0].id }).ok);
});
t("admin takes a listing down: buyers cannot buy, seller takes it back", () => {
  const { a, b, B, mk, open, act, page } = setup(); mk(a, "list", { itemId: "herb", qty: 5, price: 100 }); const id = open(b).data.offers[0].id;
  yes(typeof act(b, "marketDown", { id }) === "string"); yes(act(b, "marketDown", { id }).error);
  yes(!mk(b, "buy", { offer: id, qty: 1 }).ok); eq(open(a).data.mine[0].st, "down"); yes(mk(a, "back", { id }).ok); eq(B.count(a, "herb"), 32);
  eq(page.state(b).marketLog.map((x) => x.type), ["back", "down", "list"]);
});
t("no permission: no settings, no take down, no list of goods", () => {
  const { a, act, page, mk } = setup({ world: { perms: () => false } }); mk(a, "list", { itemId: "herb", qty: 1, price: 5 });
  yes(act(a, "marketSave", { fee: 0 }).error && act(a, "marketDown", { id: 1 }).error); const s = page.state(a); yes(!s.marketList && !s.marketLog);
});
t("old Portkey_Bag: market closed instead of guessing", () => {
  const { W, a, B, mk, open } = setup(); delete B.tradable; eq(open(a).data.on, false); yes(!mk(a, "list", { itemId: "herb", qty: 1, price: 5 }).ok); eq(B.count(a, "herb"), 32);
});
t("item deleted from the server leaves the market, money stays", () => {
  const { W, a, b, mk, open } = setup(); mk(a, "list", { itemId: "herb", qty: 5, price: 100 }); mk(b, "buy", { offer: open(b).data.offers[0].id, qty: 1 });
  yes(W.S().itemUses("herb").includes("มีคนวางขายในตลาดกลาง")); W.S().dropItems(["herb"]); const d = open(a).data; eq([d.mine.length, d.wait], [0, 97]);
});
t("saved to data/Portkey_Shop/market.json and read back after restart", () => {
  const { W, a, b, mk, open } = setup(); mk(a, "list", { itemId: "herb", qty: 5, price: 100 }); mk(b, "buy", { offer: open(b).data.offers[0].id, qty: 2 });
  W.shop.run("flushAll()"); const saved = JSON.parse(fs.readFileSync(path.join(W.dataDir("Portkey_Shop"), "market.json"), "utf8"));
  const Z = setup({ shopData: { "market.json": saved } }); const d = Z.open(Z.a).data; eq([d.wait, d.mine[0].sold, d.offers[0].n], [194, 2, 3]);
  Z.mk(Z.a, "list", { itemId: "herb", qty: 1, price: 50 }); eq(new Set(Z.data().list.map((x) => x.id)).size, 2);
});
t("a normal shop still works beside the market", () => {
  const { W, a } = setup(); W.shop.client["pkshop:open"](a, { id: "s1" }); yes(last(a, "pkshop:ui")); a.out.length = 0;
  W.shop.client["pkshop:buy"](a, { shopId: "m1", itemId: "herb", qty: 1 }); eq(last(a, "pkshop:msg").ok, false);
});
t("chat: /marketcheck and /markettest", () => {
  const { W, a, b, B, mk, open } = setup(); const cmd = (p, c, ...x) => { p.chat.length = 0; W.shop.on.chatCommand(p, `/${c} ${x.join(" ")}`, c, x); return p.chat.join("\n"); };
  const s = cmd(a, "marketcheck"); yes(/open - market NPCs: 2/.test(s) && /fee 2% \(min 20\)/.test(s), s); yes(!/[฀-๿]/.test(s));
  mk(a, "list", { itemId: "herb", qty: 5, price: 100 }); cmd(a, "markettest", "buy"); eq(open(a).data.wait, 97);
  cmd(a, "markettest", "add", "fang"); const o = open(a).data.offers.find((x) => x.k === "fang"); yes(mk(a, "buy", { offer: o.id, qty: 5 }).ok); eq(B.count(a, "fang"), 5);
  cmd(a, "markettest", "add", "fang"); cmd(a, "markettest", "clear"); eq(open(a).data.offers.length, 1);
  cmd(a, "markettest", "expire"); eq(open(a).data.mine[0].st, "over");
  const N = setup({ world: { perms: () => false } }); N.W.shop.on.chatCommand(N.a, "", "markettest", ["add", "fang"]); eq([N.a.chat[0], N.data().list.length], ["[Market] No permission.", 0]);
});
t("nothing is created or lost: 400 random actions", () => {
  const { W, a, b, B, mk, data } = setup(); B.give(b, "herb", 20); const P = [a, b]; let burn = 0, x = 7; const R = (n) => (x = (x * 1103515245 + 12345) % 2147483648) % n;
  const goods = () => P.reduce((s, p) => s + B.count(p, "herb"), 0) + data().list.reduce((s, l) => s + l.n - l.sold, 0);
  const cash = () => P.reduce((s, p) => s + B.money(p), 0) + Object.values(data().bal).reduce((s, v) => s + v, 0);
  const g0 = goods(); let c0 = cash();
  for (let i = 0; i < 400; i++) {
    const p = P[R(2)], L = data().list, l = L.length ? L[R(L.length)] : { id: 0 }, k = R(5);
    if (k < 2) mk(p, "list", { itemId: "herb", qty: 1 + R(6), price: 1 + R(90) }); else if (k === 2) mk(p, "buy", { offer: l.id, qty: 1 + R(4) }); else if (k === 3) mk(p, "back", { id: l.id }); else mk(p, "claim");
    const c = cash(); yes(c <= c0, "money created"); burn += c0 - c; c0 = c; eq(goods(), g0, `step ${i}`);
  }
  yes(burn > 0);
});
done();
