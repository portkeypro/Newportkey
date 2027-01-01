// เทส Portkey_Clothes v1.0.0: node Portkey_Clothes/test/clothes.test.js
// รัน Portkey_Bag + Portkey_Shop + Portkey_Clothes จริงในเซิร์ฟจำลอง (test/world.js)
const fs = require("fs"), path = require("path");
const { world, last, flush, runner, eq, yes, GEAR } = require("./world");
const { t, done } = runner();

const SHOP = (o = {}) => ({ id: "s1", name: "ร้านชุดมาดาม", npc: "X", x: 0, y: 0, z: 0, areaId: "Overland", stock: [], buy: [], signCfg: {}, kind: "clothes", ...o });
const LINES = { s1: [{ id: "Outfit_014_Common", name: "ชุดนักเรียนฤดูหนาว", price: 450, houses: [] }, { id: "Back_003_Common", name: "ผ้าคลุมขนสัตว์", price: 300, houses: ["Slytherin"] }] };
function setup(o = {}) {
  const w = world({ shops: o.shops || [SHOP()], clothesData: { "lines.json": o.lines || LINES, ...(o.data || {}) }, ...o });
  const admin = w.mkP(1, { name: "Admin" });
  const p = w.mkP(2, { name: "Harry", house: o.house || "Gryffindor", at: o.far ? { x: 99999, y: 0, z: 95 } : { x: 50, y: 0, z: 95 } });
  const money = (pl, n) => { w.bag.run("acct")(pl).money = n; };
  money(p, o.money === undefined ? 1000 : o.money);
  const act = (type, d, who = admin) => w.page("clothes").act(who, type, d || {});
  const open = (pl = p) => w.shop.client["pkshop:open"](pl, { id: "s1" });
  const cli = (ev, pl, d) => w.clo.client[ev](pl, d || {});
  return { w, admin, p, money, act, open, cli };
}

// ---------------- เชื่อมกับร้านค้า ----------------
t("Portkey_Shop: clothes shop opens the Clothes shop window (not the normal shop window)", async () => {
  const { w, p, open } = setup();
  open();
  const ui = last(p, "pkclo:ui");
  yes(ui && ui.mode === "shop", JSON.stringify(p.out.map((x) => x[0])));
  eq(ui.title, "ร้านชุดมาดาม");
  eq(ui.items.map((x) => x.id), ["Outfit_014_Common"], "Slytherin-only cape hidden for a Gryffindor");
  eq(last(p, "pkshop:ui"), undefined, "normal shop window not opened");
  w.shop.client["pkshop:hello"](p);
  eq(last(p, "pkshop:me").shops[0].name, "ร้านชุดมาดาม");
  eq(w.S().shops()[0].kind, "clothes");
});
t("Portkey_Shop: normal shop still opens the normal window", async () => {
  const { p, open } = setup({ shops: [SHOP({ kind: undefined })] });
  open();
  yes(last(p, "pkshop:ui"), "normal window");
  eq(last(p, "pkclo:ui"), undefined);
});
t("Portkey_Shop: clothes shop without Portkey_Clothes says it is closed", async () => {
  const w = world({ shops: [SHOP()], noClothes: true });
  const p = w.mkP(2, { at: { x: 10, y: 0, z: 95 } });
  w.shop.client["pkshop:open"](p, { id: "s1" });
  yes(/ร้านชุดปิดอยู่/.test(last(p, "pkshop:msg").msg), JSON.stringify(last(p, "pkshop:msg")));
});
t("Portkey_Shop: buy / sell refused at a clothes shop", async () => {
  const { w, p } = setup({ shops: [SHOP({ stock: [{ itemId: "apple", price: 1, limited: false, qty: 0 }] })] });
  w.shop.client["pkshop:buy"](p, { shopId: "s1", itemId: "apple", qty: 1 });
  eq(last(p, "pkshop:msg").msg, "ร้านนี้เป็นร้านชุด");
  w.shop.client["pkshop:sell"](p, { shopId: "s1", itemId: "apple", qty: 1 });
  yes(/ร้านชุด/.test(last(p, "pkshop:msg").msg));
});
t("Portkey_Shop admin: shopEdit sets / clears the kind; admin state shows kind + count", async () => {
  const { w, admin } = setup({ shops: [SHOP({ kind: undefined })] });
  const sa = (type, d) => w.page("shop").act(admin, type, d);
  sa("shopEdit", { id: "s1", kind: "clothes" });
  eq(w.S().shops()[0].kind, "clothes");
  const st = w.page("shop").state(admin);
  eq([st.shops[0].kind, st.shops[0].lines, st.clothesOk], ["clothes", 2, true]);
  sa("shopEdit", { id: "s1", kind: "" });
  eq(w.S().shops()[0].kind, "");
  sa("shopEdit", { id: "s1", kind: "hack" });
  eq(w.S().shops()[0].kind, "", "unknown kind ignored");
});

// ---------------- ซื้อ ----------------
t("buy: takes money, saved on the character, gives the gear, cannot buy twice", async () => {
  const { w, p, open, cli } = setup();
  open();
  cli("pkclo:buy", p, { id: "Outfit_014_Common" });
  await flush();
  eq(w.bag.run("acct")(p).money, 550);
  eq(w.clo.run("playersData")["c:1002"].owned, ["Outfit_014_Common"]);
  yes(p.inv.has("Outfit_014_Common"), "in game inventory");
  yes(/ซื้อชุดนักเรียนฤดูหนาวแล้ว/.test(last(p, "pkclo:toast").msg), JSON.stringify(last(p, "pkclo:toast")));
  cli("pkclo:buy", p, { id: "Outfit_014_Common" });
  await flush();
  eq(w.bag.run("acct")(p).money, 550, "not charged twice");
  yes(/มีชุดนี้แล้ว/.test(last(p, "pkclo:toast").msg));
  yes(w.adminLog.some((x) => x.type === "clothesBuy"));
});
t("buy: not enough money / far away / other house refused", async () => {
  const { w, p, open, cli, money } = setup();
  money(p, 10);
  open();
  cli("pkclo:buy", p, { id: "Outfit_014_Common" });
  await flush();
  yes(/ไม่พอ/.test(last(p, "pkclo:toast").msg));
  cli("pkclo:buy", p, { id: "Back_003_Common" });
  yes(/บ้านอื่น/.test(last(p, "pkclo:toast").msg));
  money(p, 1000);
  p.at.x = 99999;
  cli("pkclo:buy", p, { id: "Outfit_014_Common" });
  yes(/ต้องอยู่ที่ร้านชุด/.test(last(p, "pkclo:toast").msg));
  eq(w.bag.run("acct")(p).money, 1000);
});
t("data is tied to the character: same character after rejoin (new player id) still owns it; another character does not", async () => {
  const { w, p, open, cli } = setup();
  open(); cli("pkclo:buy", p, { id: "Outfit_014_Common" }); await flush();
  const again = w.mkP(77, { cid: 1002, acc: "acc2", at: { x: 10, y: 0, z: 95 } });
  yes(w.clo.run("owns")(again, "Outfit_014_Common"), "same character, new id");
  const alt = w.mkP(78, { cid: 5555, acc: "acc2", at: { x: 10, y: 0, z: 95 } });
  yes(!w.clo.run("owns")(alt, "Outfit_014_Common"), "other character of the same account");
});
t("no character loaded yet (Foundations present) → shop does not open", async () => {
  const { w } = setup();
  const p = w.mkP(9, { cid: null, at: { x: 10, y: 0, z: 95 } });
  w.shop.client["pkshop:open"](p, { id: "s1" });
  yes(/ยังโหลดไม่เสร็จ/.test(last(p, "pkshop:msg").msg));
  eq(last(p, "pkclo:ui"), undefined);
});

// ---------------- ลองใส่ ----------------
t("try on, then close the shop: old outfit back, trial piece removed", async () => {
  const { p, open, cli } = setup();
  p.inv.set("Outfit_001_Basic", 1); p.worn.Outfit = "Outfit_001_Basic";
  open();
  cli("pkclo:try", p, { id: "Outfit_014_Common" }); await flush();
  eq(p.worn.Outfit, "Outfit_014_Common");
  eq(last(p, "pkclo:ui").trying, "Outfit_014_Common");
  eq(last(p, "pkclo:ui").items[0].owned, false, "trying ≠ owning");
  cli("pkclo:closed", p); await flush();
  eq(p.worn.Outfit, "Outfit_001_Basic");
  yes(!p.inv.has("Outfit_014_Common"), "trial removed");
});
t("try on then buy: keeps wearing it", async () => {
  const { p, open, cli } = setup();
  open();
  cli("pkclo:try", p, { id: "Outfit_014_Common" }); await flush();
  cli("pkclo:buy", p, { id: "Outfit_014_Common" }); await flush();
  cli("pkclo:closed", p); await flush();
  eq(p.worn.Outfit, "Outfit_014_Common");
  yes(p.inv.has("Outfit_014_Common"));
});
t("left the game while trying: trial piece removed on next load", async () => {
  const { w, p, open, cli } = setup();
  open();
  cli("pkclo:try", p, { id: "Outfit_014_Common" }); await flush();
  w.fire("Portkey_Clothes", "playerDisconnect", p);
  yes(w.clo.run("playersData")["c:1002"].trial, "trial remembered");
  w.fire("Portkey_Clothes", "hmp:character:loaded", { session: { player: p }, character: { id: 1002 } });
  await flush();
  yes(!p.inv.has("Outfit_014_Common"), "removed");
  eq(w.clo.run("playersData")["c:1002"].trial, null);
});

// ---------------- ตู้เสื้อผ้า / เซต / วงล้อ ----------------
const WARD = { "points.json": { list: [{ id: "w1", kind: "wardrobe", name: "ตู้หอพัก", x: 50, y: 0, z: 0, areaId: "Overland", rangeCm: 200 }] } };
t("wardrobe: open near, wear owned gear, refuse gear you do not own", async () => {
  const { p, cli } = setup({ data: WARD });
  p.inv.set("Head_010_Common", 1);
  cli("pkclo:open", p, { id: "w1" });
  const ui = last(p, "pkclo:ui");
  eq(ui.mode, "wardrobe"); eq(ui.items.map((x) => x.id), ["Head_010_Common"]);
  cli("pkclo:wear", p, { id: "Head_010_Common" }); await flush();
  eq(p.worn.Head, "Head_010_Common");
  cli("pkclo:wear", p, { id: "Face_004_Common" }); await flush();
  yes(/ไม่มีชุดนี้/.test(last(p, "pkclo:toast").msg));
  p.at.x = 5000;
  cli("pkclo:open", p, { id: "w1" });
  yes(/ไกล/.test(last(p, "pkclo:toast").msg));
});
t("sets: save plain + bag, bag shows a virtual item, wear from the bag, delete removes it", async () => {
  const { w, p, cli } = setup({ data: WARD });
  p.inv.set("Head_010_Common", 1); p.worn.Head = "Head_010_Common";
  p.inv.set("Outfit_001_Basic", 1); p.worn.Outfit = "Outfit_001_Basic";
  cli("pkclo:open", p, { id: "w1" });
  cli("pkclo:setSave", p, { name: "ชุดที่ 1", bag: false });
  cli("pkclo:setSave", p, { name: "ชุดไปเรียน", bag: true });
  const sets = last(p, "pkclo:ui").sets;
  eq(sets.map((x) => [x.name, x.count, x.inBag]), [["ชุดที่ 1", 2, false], ["ชุดไปเรียน", 2, true]]);
  const v = w.bag.run("virtualView")(p).filter((x) => x.id.startsWith("v:clothes:"));
  eq(v.map((x) => x.label), ["ชุดไปเรียน"], "only bag sets in the bag");
  // ถอดหมด แล้วใส่เซตจากกระเป๋า
  delete p.worn.Head; delete p.worn.Outfit;
  w.bag.run("runVirtual")(p, v[0].id, "v:wear"); await flush();
  eq([p.worn.Head, p.worn.Outfit], ["Head_010_Common", "Outfit_001_Basic"]);
  eq(w.clo.run("playersData")["c:1002"].lastSet, sets[1].id, "remembers last set");
  cli("pkclo:setDel", p, { id: sets[1].id });
  eq(w.bag.run("virtualView")(p).filter((x) => x.id.startsWith("v:clothes:")).length, 0);
  eq(w.clo.run("playersData")["c:1002"].lastSet, undefined);
});
t("sets belong to the character: another character cannot wear / delete them", async () => {
  const { w, p, cli } = setup({ data: WARD });
  p.inv.set("Head_010_Common", 1); p.worn.Head = "Head_010_Common";
  cli("pkclo:open", p, { id: "w1" });
  cli("pkclo:setSave", p, { name: "A", bag: true });
  const id = last(p, "pkclo:ui").sets[0].id;
  const other = w.mkP(3, { at: { x: 50, y: 0, z: 95 } });
  cli("pkclo:open", other, { id: "w1" });
  cli("pkclo:setDel", other, { id });
  yes(w.clo.run("setsData")[id], "still there");
  eq(w.bag.run("virtualView")(other).filter((x) => x.id.startsWith("v:clothes:")).length, 0);
});
t("last set is worn again after the character loads", async () => {
  const { w, p, cli } = setup({ data: WARD });
  p.inv.set("Neck_005_Common", 1); p.worn.Neck = "Neck_005_Common";
  cli("pkclo:open", p, { id: "w1" });
  cli("pkclo:setSave", p, { name: "A", bag: false });
  const id = last(p, "pkclo:ui").sets[0].id;
  cli("pkclo:setWear", p, { id }); await flush();
  delete p.worn.Neck;
  w.fire("Portkey_Clothes", "hmp:character:loaded", { session: { player: p }, character: { id: 1002 } });
  await flush();
  eq(p.worn.Neck, "Neck_005_Common");   // v1.4.0 ใส่ตามชุดที่จำไว้ (เซตที่ใส่ล่าสุดถูกจำไว้แล้ว)
});
t("wheel F4: take off one piece, put it back", async () => {
  const { p, cli } = setup();
  p.inv.set("Head_010_Common", 1); p.worn.Head = "Head_010_Common";
  cli("pkclo:wheelOpen", p);
  eq(last(p, "pkclo:wheel").slots.find((s) => s.id === "Head").item.id, "Head_010_Common");
  cli("pkclo:off", p, { slot: "Head" }); await flush();
  eq(p.worn.Head, undefined);
  eq(last(p, "pkclo:wheel").slots.find((s) => s.id === "Head").item.back, true);
  cli("pkclo:on", p, { slot: "Head" }); await flush();
  eq(p.worn.Head, "Head_010_Common");
});

// ---------------- v1.4.0 จำชุดที่ใส่ไว้กับตัวละคร ----------------
t("v1.4.0 outfit remembered: cloak taken off on F4 stays off after rejoin, other pieces come back", async () => {
  const { w, p, cli } = setup();
  p.inv.set("Back_003_Common", 1); p.inv.set("Head_010_Common", 1);
  p.worn.Back = "Back_003_Common"; p.worn.Head = "Head_010_Common";
  const api = w.clo.run("api");
  eq(api.keepsLook(p), false, "nothing remembered yet");
  cli("pkclo:off", p, { slot: "Back" }); await flush();
  eq(p.worn.Back, undefined);
  const look = w.clo.run("playersData")["c:1002"].look;
  eq([look.Back, look.Head, look.Outfit], ["", "Head_010_Common", ""]);
  eq(api.keepsLook(p), true);
  // เข้าเกมใหม่: เกม/หอพักใส่ผ้าคลุมคืน และหมวกหลุด
  p.worn.Back = "Back_003_Common"; delete p.worn.Head;
  w.fire("Portkey_Clothes", "hmp:character:loaded", { session: { player: p }, character: { id: 1002 } });
  await flush(); await flush();
  eq(p.worn.Back, undefined, "cloak stays off");
  eq(p.worn.Head, "Head_010_Common", "hat back on");
});
t("v1.4.0 outfit remembered: wardrobe wear / off, buy after trying, noteLook from other resources", async () => {
  const { w, p, cli, open } = setup({ data: WARD });
  p.inv.set("Neck_005_Common", 1);
  cli("pkclo:open", p, { id: "w1" });
  cli("pkclo:wear", p, { id: "Neck_005_Common" }); await flush();
  const r = () => w.clo.run("playersData")["c:1002"];
  eq(r().look.Neck, "Neck_005_Common");
  cli("pkclo:off", p, { slot: "Neck" }); await flush();
  eq(r().look.Neck, "");
  cli("pkclo:closed", p);
  open(); cli("pkclo:try", p, { id: "Outfit_014_Common" }); await flush();
  eq(r().look.Outfit, "", "trying does not count");
  cli("pkclo:buy", p, { id: "Outfit_014_Common" }); await flush();
  eq(r().look.Outfit, "Outfit_014_Common", "bought while trying = keeps it on and remembers");
  cli("pkclo:closed", p); await flush();
  p.worn.Neck = "Neck_005_Common";
  w.clo.run("api").noteLook(p);
  eq(r().look.Neck, "Neck_005_Common");
});
t("v1.4.0 no remembered outfit = last set as before; /clothescheck shows the remembered outfit", async () => {
  const { w, p } = setup();
  w.fire("Portkey_Clothes", "chatCommand", p, "/clothescheck", "clothescheck");
  yes(w.chat.some((x) => /ชุดที่จำไว้: ยังไม่มี/.test(x[1])));
  w.clo.run("api").noteLook(p);
  w.fire("Portkey_Clothes", "chatCommand", p, "/clothescheck", "clothescheck");
  yes(w.chat.some((x) => /ชุดที่จำไว้: ชุด ถอดไว้/.test(x[1]) && /✅/.test(x[1])), w.chat.map((x) => x[1]).join("\n"));
  yes(w.chat.some((x) => /รูปไอคอน: วงล้อ F4 ตั้งแล้ว 0\/8 ช่อง/.test(x[1])));
});

// ---------------- v1.4.0 รูปไอคอนจากคลังรูปของกระเป๋า ----------------
t("v1.4.0 icons: admin picks a bag library picture for F4 slots and outfit sets in the bag", async () => {
  const { w, p, act, cli } = setup({ data: WARD });
  w.bag.run(`imageList = [{ path: "img/icons/cape.png", cat: "icons", file: "cape.png", name: "ผ้าคลุม" }, { path: "img/items/set.webp", cat: "items", file: "set.webp", name: "" }]`);
  const st = () => w.page("clothes").state(w.mkP(1, { name: "Admin" }));
  eq(st().bagImages.map((x) => x.path), ["img/icons/cape.png", "img/items/set.webp"]);
  yes(act("iconSet", { kind: "wheel", slot: "Back", path: "img/icons/nope.png" }).error, "not in the library");
  yes(act("iconSet", { kind: "wheel", slot: "Back", path: "../x.png" }).error, "bad path");
  yes(act("iconSet", { kind: "wheel", slot: "Nope", path: "img/icons/cape.png" }).error, "bad slot");
  yes(/ตั้งไอคอนวงล้อช่องผ้าคลุมแล้ว/.test(act("iconSet", { kind: "wheel", slot: "Back", path: "img/icons/cape.png" })));
  eq(st().settings.icons.wheel.Back, "img/icons/cape.png");
  cli("pkclo:wheelOpen", p);
  const sl = last(p, "pkclo:wheel").slots;
  eq(sl.find((s) => s.id === "Back").img, "fw://resources/Portkey_Bag/ui/img/icons/cape.png");
  eq(sl.find((s) => s.id === "Head").img, "img/wheel/hat.png", "v1.8.0 not set = default gold icon");
  eq(sl.length, 8); eq(sl.find((s) => s.id === "Head").def, "img/wheel/hat.png");
  // ชุดเซตในกระเป๋า
  p.inv.set("Head_010_Common", 1); p.worn.Head = "Head_010_Common";
  cli("pkclo:open", p, { id: "w1" });
  cli("pkclo:setSave", p, { name: "A", bag: true });
  const vi = () => w.bag.run("virtualView")(p).find((x) => x.id.startsWith("v:clothes:"));
  eq([vi().icon, vi().image], ["👔", ""]);
  act("iconSet", { kind: "set", path: "img/items/set.webp" });
  eq(vi().image, "img/items/set.webp");
  yes(/กลับไปใช้อีโมจิ/.test(act("iconSet", { kind: "set", path: "" })));
  eq(vi().image, "");
  act("iconSet", { kind: "wheel", slot: "Back", path: "" });
  eq(st().settings.icons.wheel.Back, undefined);
  yes(act("iconSet", { kind: "set", path: "img/items/set.webp" }, p).error, "no permission");
});

// ---------------- ร้านตัดผม ----------------
const BARBER = { "points.json": { list: [{ id: "b1", kind: "barber", name: "ร้านตัดผม 1", x: 50, y: 0, z: 0, areaId: "Overland", rangeCm: 150, seat: { x: 50, y: 0, z: 0, yaw: 0 } }] } };
t("barber: sit, save → look saved on the character (keeps the pronoun from Portkey_creator)", async () => {
  const { w, p, cli } = setup({ data: BARBER, oldLook: { version: 5, pronoun: "wizard", presets: { a: 1 } } });
  cli("pkclo:open", p, { id: "b1" });
  eq(last(p, "pkclo:barber").id, "b1");
  cli("pkclo:barberSave", p);
  w.fire("Portkey_Clothes", "playerAppearanceChanged", p, { version: 5, presets: { hairStyle: "x" } });
  await flush();
  const m = w.meta.pop();
  eq([m[0], m[1], m[2].pronoun, m[2].presets.hairStyle], [1002, "look", "wizard", "x"]);
  yes(/บันทึกหน้าตาใหม่แล้ว/.test(last(p, "pkclo:toast").msg));
});
t("barber v1.10.0: price is charged once on save, refused when poor, refunded when the look is not saved", async () => {
  const look = { version: 5, presets: { hairStyle: "x" } };
  const { w, p, cli, money, act, admin } = setup({ data: BARBER });
  const has = () => w.bag.run("acct")(p).money;
  cli("pkclo:open", p, { id: "b1" });
  eq([last(p, "pkclo:barber").price, last(p, "pkclo:barber").money], [200, 1000]);
  cli("pkclo:barberSave", p); cli("pkclo:barberSave", p);
  eq(has(), 800, "charged once"); eq(last(p, "pkclo:barberOk"), { ok: true });
  w.fire("Portkey_Clothes", "playerAppearanceChanged", p, look); await flush();
  yes(/-200/.test(last(p, "pkclo:toast").msg)); eq(has(), 800); eq(w.meta.length, 1);
  cli("pkclo:barberCancel", p); eq(has(), 800, "no refund after it was saved");
  cli("pkclo:closed", p); cli("pkclo:barberSave", p); eq(has(), 800, "not in the chair");
  // เงินไม่พอ
  money(p, 199); cli("pkclo:open", p, { id: "b1" }); cli("pkclo:barberSave", p);
  eq(last(p, "pkclo:barberOk"), { ok: false }); eq(has(), 199); yes(/ไม่พอ/.test(last(p, "pkclo:toast").msg));
  w.fire("Portkey_Clothes", "playerAppearanceChanged", p, look); await flush(); eq(w.meta.length, 1, "unpaid look not saved");
  // หน้าต่างโดนปิดก่อนได้คำตอบ = คืนเงิน
  money(p, 500); cli("pkclo:barberSave", p); eq(has(), 300); cli("pkclo:barberCancel", p); eq(has(), 500); cli("pkclo:barberCancel", p); eq(has(), 500); cli("pkclo:closed", p);
  // แอดมินตั้งฟรี
  act("settingsSave", { keys: { use: "f", wheel: "f4" }, barberPrice: 0 }); eq(w.clo.run("settings.barberPrice"), 0);
  act("settingsSave", { keys: { use: "f", wheel: "f4" }, barberPrice: "abc" }); eq(w.clo.run("settings.barberPrice"), 0);
  cli("pkclo:open", p, { id: "b1" }); cli("pkclo:barberSave", p); eq(has(), 500); eq(last(p, "pkclo:barberOk"), { ok: true });
});
t("barber: seat in use by someone else", async () => {
  const { w, p, cli } = setup({ data: BARBER });
  const q = w.mkP(3, { at: { x: 50, y: 0, z: 95 } });
  cli("pkclo:open", p, { id: "b1" });
  cli("pkclo:open", q, { id: "b1" });
  yes(/มีคนนั่ง/.test(last(q, "pkclo:toast").msg));
  cli("pkclo:closed", p);
  cli("pkclo:open", q, { id: "b1" });
  eq(last(q, "pkclo:barber").id, "b1");
});

// ---------------- หน้าแอดมิน ----------------
t("admin: add / edit / move / remove a line; bad code refused; non-clothes shop refused", async () => {
  const { w, act, admin, p, open } = setup({ lines: {} });
  yes(/วางขาย/.test(act("lineSave", { shop: "s1", id: "Head_010_Common", name: "หมวกพ่อมด", price: 200, houses: ["Gryffindor", "Nope"] })));
  act("lineSave", { shop: "s1", id: "Neck_005_Common", price: "120" });
  eq(w.clo.run("linesData").s1.map((x) => [x.id, x.name, x.price, x.houses]), [["Head_010_Common", "หมวกพ่อมด", 200, ["Gryffindor"]], ["Neck_005_Common", "Neck 005 Common", 120, []]]);
  yes(/แก้/.test(act("lineSave", { shop: "s1", id: "Head_010_Common", name: "หมวก", price: 250, houses: [] })));
  act("lineMove", { shop: "s1", id: "Neck_005_Common", dir: "up" });
  eq(w.clo.run("linesData").s1.map((x) => x.id), ["Neck_005_Common", "Head_010_Common"]);
  yes(act("lineSave", { shop: "s1", id: "Wand_Oak", price: 1 }).error, "not a clothes slot");
  yes(act("lineSave", { shop: "nope", id: "Head_010_Common", price: 1 }).error);
  open();
  act("lineDel", { shop: "s1", id: "Neck_005_Common" });
  eq(last(p, "pkclo:ui").items.map((x) => x.id), ["Head_010_Common"], "open shop window refreshed");
  const st = w.page("clothes").state(admin);
  eq(st.shops.map((x) => [x.id, x.lines.length]), [["s1", 1]]);
  eq(st.gear.Outfit, ["Outfit_001_Basic", "Outfit_014_Common", "Outfit_022_Common", "Outfit_076_Legendary", "Outfit_030_Common", "Outfit_031_Basic", "Vest1_Common"], "gear list from Portkey_Dormitory");
});
t("admin: no permission → refused", async () => {
  const { act } = setup({ perms: () => false });
  yes(act("lineSave", { shop: "s1", id: "Head_010_Common", price: 1 }).error);
});
t("admin try-on before selling: worn on the admin, ending puts the old piece back", async () => {
  const { w, act, admin } = setup();
  admin.inv.set("Head_010_Common", 1); admin.worn.Head = "Head_010_Common";
  act("tryOn", { id: "Head_010_Common" }); await flush();
  act("fitView", { on: true });
  eq(last(admin, "pkclo:fit").on, true);
  act("tryOn", { id: "Back_003_Common" }); await flush();
  eq(admin.worn.Back, "Back_003_Common");
  act("fitView", { on: false }); await flush();
  eq(admin.worn.Back, undefined);
  yes(!admin.inv.has("Back_003_Common"), "trial piece removed from the admin");
  eq(admin.worn.Head, "Head_010_Common");
});
t("admin try-on that does not show → says so, not hidden by itself (v1.12.0); hidden only when the admin hides it", async () => {
  const { w } = setup();
  const a2 = w.mkP(5, { name: "Admin2", invisible: ["Face_004_Common"] });
  w.page("clothes").act(a2, "tryOn", { id: "Face_004_Common" }); await flush();
  eq(w.hidden.M, []);
  yes(w.toasts.some((x) => /ลองใส่ Face_004_Common ไม่ได้/.test(x[1])), JSON.stringify(w.toasts));
  yes(!a2.inv.has("Face_004_Common"), "removed again");
  w.page("clothes").act(a2, "gearHide", { id: "Face_004_Common", g: "M" });
  eq(w.page("clothes").state(a2).hidden.M, ["Face_004_Common"]);
});
t("v1.19.0 ระยะมาจากหน้าป้าย F ที่เดียว: ค่ารายจุดเดิมไม่มีผล · ตู้กับร้านตัดผมคนละค่า", async () => {
  const { w, act } = setup();
  act("here", { kind: "wardrobe" }); act("here", { kind: "barber" });
  const pts = w.clo.run("pointsData").list, r = () => pts.map((x) => w.clo.run(`rangeOf(pointsData.list.find((x) => x.id === "${x.id}"))`));
  pts[0].rangeCm = 300; act("ptSave", { id: pts[0].id, name: "ตู้หอ", rangeCm: 900 });
  const set = (k, m) => w.clo.run(`fpLive["Portkey_Clothes.${k}"] = { key: "g", rangeM: ${m} }; fpChanged("Portkey_Clothes.${k}")`);
  set("wardrobe", 2); set("barber", 1.5); eq(r(), [200, 150]);
  set("wardrobe", 4); eq(r(), [400, 150]);
  w.clo.run('delete fpLive["Portkey_Clothes.wardrobe"]'); eq(r(), [400, 150]);   // sixski-hud ปิดอยู่ = ใช้ค่าล่าสุดที่จำไว้
});
t("admin points: create here, rename, range, delete; settings: bad key refused", async () => {
  const { w, act } = setup();
  yes(/ตู้เสื้อผ้า 1/.test(act("here", { kind: "wardrobe" })));
  act("here", { kind: "barber" });
  const pts = w.clo.run("pointsData").list;
  eq(pts.map((x) => x.kind), ["wardrobe", "barber"]);
  yes(pts[1].seat, "barber has a seat");
  act("ptSave", { id: pts[0].id, name: "ตู้หอ" });
  eq(pts[0].name, "ตู้หอ");
  act("ptDel", { id: pts[0].id });
  eq(w.clo.run("pointsData").list.length, 1);
  yes(act("settingsSave", { keys: { wheel: "t" } }).error, "T = chat");
  yes(act("settingsSave", { keys: { wheel: "e" } }).error, "E = shop key");
  yes(act("settingsSave", { keys: { wheel: w.clo.run("settings").keys.use } }).error, "same key");
  eq(act("settingsSave", { keys: { use: "g", wheel: "f7" }, rangeCm: 250, maxSets: 5, camera: false }), "บันทึกการตั้งค่าแล้ว");
  eq(w.clo.run("[settings.keys.use, settings.keys.wheel, settings.rangeCm, settings.maxSets, settings.camera]"), ["f", "f7", 200, 5, false]);
});
t("admin page: clothes shop list comes from Portkey_Shop (only kind = clothes)", async () => {
  const { w, admin } = setup({ shops: [SHOP(), SHOP({ id: "s2", name: "ร้านขนม", kind: undefined })] });
  eq(w.page("clothes").state(admin).shops.map((x) => x.name), ["ร้านชุดมาดาม"]);
  eq(w.perms.find((x) => x[0] === "Portkey_Clothes")[1], ["manage"]);
});

// ---------------- /clothescheck ----------------
t("/clothescheck prints the state in chat", async () => {
  const { w, p, open, cli } = setup({ data: WARD });
  open(); cli("pkclo:buy", p, { id: "Outfit_014_Common" }); await flush();
  w.fire("Portkey_Clothes", "chatCommand", p, "/clothescheck", "clothescheck");
  const text = w.chat.filter((x) => x[0] === 2).map((x) => x[1]).join("\n");
  const ver = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf8")).version;
  yes(text.includes(`clothescheck · Portkey_Clothes v${ver}`), text);
  yes(/ตัวละคร #1002 ✅/.test(text), text);
  yes(/ชุดที่ซื้อแล้ว 1 ชิ้น/.test(text), text);
  yes(/ร้านชุด 1 ร้าน \(ชุดที่ขายรวม 2\)/.test(text), text);
  yes(/ตู้หอพัก 0\.0 ม\. \(อยู่ในระยะ/.test(text), text);
});

// ---------------- v1.2.1 /barbercheck ----------------
t("/barbercheck asks the game for face categories and lists them (lip colour found)", async () => {
  const { w, p, cli } = setup();
  w.fire("Portkey_Clothes", "chatCommand", p, "/barbercheck", "barbercheck");
  yes(p.out.some((x) => x[0] === "pkclo:schemaDump"), JSON.stringify(p.out.map((x) => x[0])));
  cli("pkclo:schema", p, { how: "direct", caps: ["schema", "patch"], cats: [
    { k: "hairStyle", n: 40, s: ["H1"] }, { k: "marking1", n: 12, s: ["M1"] }, { k: "skinTone", n: 8, s: ["S1"] },
    { k: "lipColour", n: 55, s: ["Blood Moon", "Moonkissed", "Rose"] }, { k: "eyeColour", n: 20, s: ["E1"] },
  ] });
  const text = w.chat.filter((x) => x[0] === 2).map((x) => x[1]).join("\n");
  yes(/barbercheck · Portkey_Clothes v/.test(text), text);
  yes(/หมวดหน้าตาในเกมมี 5 หมวด/.test(text), text);
  yes(/✂️ hairStyle \(40 แบบ\)/.test(text) && /• skinTone \(8 แบบ\)/.test(text), text);
  yes(/💋 lipColour \(55 แบบ\) เช่น Blood Moon, Moonkissed, Rose/.test(text), text);
  yes(!/💋 marking1/.test(text), "barber key not listed as missing");
});
t("/barbercheck: no lip category / errors / replies nobody asked for", async () => {
  const { w, p, cli } = setup();
  const said = () => w.chat.filter((x) => x[0] === 2).map((x) => x[1]).join("\n");
  cli("pkclo:schema", p, { cats: [{ k: "lipColour", n: 3, s: [] }] });
  yes(!/หมวดหน้าตาในเกม/.test(said()), "unasked reply ignored");
  w.fire("Portkey_Clothes", "chatCommand", p, "/barbercheck", "barbercheck");
  cli("pkclo:schema", p, { cats: [{ k: "hairStyle", n: 4, s: [] }] });
  yes(/ไม่เจอหมวดสีปาก/.test(said()), said());
  w.fire("Portkey_Clothes", "chatCommand", p, "/barbercheck", "barbercheck");
  w.fire("Portkey_Clothes", "chatCommand", p, "/barbercheck", "barbercheck");
  yes(/กำลังอ่านอยู่/.test(said()), "second ask (no reply yet) waits");
  w.clo.run("schemaWait.clear()");
  w.fire("Portkey_Clothes", "chatCommand", p, "/barbercheck", "barbercheck");
  cli("pkclo:schema", p, { err: "busy" });
  yes(/อ่านหมวดหน้าตาไม่ได้ ❌ มีหน้าต่างแต่งตัว/.test(said()), said());
});

// ---------------- เก็บไฟล์ ----------------
t("data saved under data/Portkey_Clothes (not in the resource folder)", async () => {
  const { w, act } = setup({ lines: {} });
  act("lineSave", { shop: "s1", id: "Head_010_Common", price: 5 });
  yes(fs.existsSync(path.join(w.dataDir("Portkey_Clothes"), "lines.json")));
  yes(!fs.existsSync(path.join(w.tmp, "resources", "Portkey_Clothes", "data")));
});
t("works without Portkey_Dormitory: reads the game gear list itself", async () => {
  const { w, admin } = setup({ noDorm: true });
  eq(w.page("clothes").state(admin).gear.Back, ["Back_003_Common"]);
  eq(w.page("clothes").state(admin).dormOk, false);
});

// ---------------- v1.1.0 ขายเฉพาะปี ----------------
t("year-only line: other years do not see it / cannot buy; admin sees it marked; no Portkey_School = sold to all", async () => {
  const lines = { s1: [{ id: "Outfit_014_Common", name: "ชุดปี 5", price: 100, houses: [], years: [5, 6] }, { id: "Head_010_Common", name: "หมวก", price: 50, houses: [] }] };
  const { w, p, open, cli, admin, act } = setup({ lines, school: true });
  p.year = 3; open();
  eq(last(p, "pkclo:ui").items.map((x) => x.id), ["Head_010_Common"], "year 3 sees only the free-for-all hat");
  cli("pkclo:buy", p, { id: "Outfit_014_Common" }); await flush();
  yes(/ขายเฉพาะปี 5 \/ ปี 6/.test(last(p, "pkclo:toast").msg), last(p, "pkclo:toast").msg);
  p.year = 5; open();
  eq(last(p, "pkclo:ui").items.map((x) => x.id), ["Outfit_014_Common", "Head_010_Common"]);
  eq(last(p, "pkclo:ui").year, 5);
  cli("pkclo:buy", p, { id: "Outfit_014_Common" }); await flush();
  yes(w.clo.run("playersData")["c:1002"].owned.includes("Outfit_014_Common"));
  admin.at = p.at; w.shop.client["pkshop:open"](admin, { id: "s1" });
  const a = last(admin, "pkclo:ui").items.find((x) => x.id === "Outfit_014_Common");
  yes(a && a.other === true && JSON.stringify(a.years) === "[5,6]", "admin sees it marked");
  act("lineSave", { shop: "s1", id: "Neck_005_Common", price: 1, years: [8, 9, "2", 0] });
  eq(w.clo.run("linesData").s1.find((x) => x.id === "Neck_005_Common").years, [2, 8], "years cleaned");
  const w2 = setup({ lines });
  w2.p.year = 3; w2.open();
  eq(last(w2.p, "pkclo:ui").items.length, 2, "no Portkey_School → everyone sees it");
});

// ---------------- v1.1.0 ชุดประจำปี ----------------
t("year outfit: admin sets per year (+house override); goes into the wardrobe by itself; first sight does not change clothes", async () => {
  const { w, p, act, admin } = setup({ lines: {}, school: true });
  yes(/ปี 1/.test(act("yearSet", { year: 1, house: "", id: "Outfit_001_Basic" })));
  act("yearSet", { year: 1, house: "", id: "Neck_005_Common" });
  act("yearSet", { year: 1, house: "Gryffindor", id: "Neck_012_Gryf" });
  act("yearSet", { year: 2, house: "", id: "Outfit_022_Common" });
  yes(act("yearSet", { year: 9, id: "Outfit_001_Basic" }).error, "bad year");
  yes(act("yearSet", { year: 1, id: "Wand_Oak" }).error, "not gear");
  eq(w.clo.run("yearOutfit")(1, "Gryffindor"), { Outfit: "Outfit_001_Basic", Neck: "Neck_012_Gryf" });
  eq(w.page("clothes").state(admin).yearOutfits["1"].all.Neck, "Neck_005_Common");
  p.year = 1;
  await w.clo.run("checkYear")(p); await flush();
  const r = w.clo.run("playersData")["c:1002"];
  yes(r.owned.includes("Outfit_001_Basic") && r.owned.includes("Neck_012_Gryf") && !r.owned.includes("Neck_005_Common"), JSON.stringify(r.owned));
  eq(r.year, 1);
  eq(p.worn.Outfit, undefined, "first time: not worn, only in the wardrobe");
  yes(w.chat.some((c) => /ชุดประจำปี 1 2 ชิ้น อยู่ในตู้/.test(c[1])), JSON.stringify(w.chat));
  // แอดมินเพิ่มชิ้นทีหลัง = เข้าตู้ในรอบเช็กถัดไป
  act("yearSet", { year: 1, house: "", id: "Head_010_Common" });
  await w.clo.run("checkYear")(p); await flush();
  yes(r.owned.includes("Head_010_Common"));
  act("yearSet", { year: 1, house: "", slot: "Head", id: "" });
  eq(w.clo.run("yearOutfit")(1, ""), { Outfit: "Outfit_001_Basic", Neck: "Neck_005_Common" }, "clear one slot");
});
t("year outfit: promotion (year on the card changes) → new year outfit worn right away, old one stays in the wardrobe, last set forgotten", async () => {
  const { w, p, act } = setup({ lines: {}, school: true });
  act("yearSet", { year: 1, id: "Outfit_001_Basic" });
  act("yearSet", { year: 2, id: "Outfit_022_Common" });
  act("yearSet", { year: 2, id: "Head_010_Common" });
  p.year = 1; await w.clo.run("checkYear")(p); await flush();
  const r = w.clo.run("playersData")["c:1002"];
  r.lastSet = "sOLDSET01";
  p.year = 2; await w.clo.run("checkYear")(p); await flush();
  eq(p.worn.Outfit, "Outfit_022_Common"); eq(p.worn.Head, "Head_010_Common");
  yes(r.owned.includes("Outfit_001_Basic") && r.owned.includes("Outfit_022_Common"), "old year outfit still owned");
  eq(r.year, 2); eq(r.lastSet, undefined);
  yes(w.chat.some((c) => /เลื่อนเป็นปี 2 แล้ว เปลี่ยนเป็นชุดประจำปี 2 ให้แล้ว/.test(c[1])), JSON.stringify(w.chat.map((c) => c[1])));
  yes(w.adminLog.some((x) => x.type === "clothesYear" && x.d.from === 1 && x.d.to === 2));
  // เช็กซ้ำ ปีเดิม = ไม่ทำอะไร
  const n = w.chat.length; p.worn.Outfit = "Outfit_001_Basic";
  await w.clo.run("checkYear")(p); await flush();
  eq(p.worn.Outfit, "Outfit_001_Basic"); eq(w.chat.length, n);
  // ปีที่ไม่มีชุด
  p.year = 3; await w.clo.run("checkYear")(p); await flush();
  yes(w.chat.some((c) => /เลื่อนเป็นปี 3 แล้ว \(ยังไม่มีชุดประจำปีนี้\)/.test(c[1])));
  // เลื่อนตอนออฟไลน์: เข้าเกมใหม่ = เปลี่ยนให้หลังโหลดตัวละคร
  act("yearSet", { year: 4, id: "Outfit_014_Common" });
  p.year = 4; delete p.worn.Outfit;
  w.fire("Portkey_Clothes", "hmp:character:loaded", { session: { player: p }, character: { id: 1002 } });
  await flush(); await flush();
  eq(p.worn.Outfit, "Outfit_014_Common");
});
t("v1.6.0 year outfit per gender: everyone < gender < house < house+gender; old data without gender still used", async () => {
  const { w, act } = setup({ lines: {}, school: true });
  act("yearSet", { year: 1, id: "Outfit_001_Basic" });
  act("yearSet", { year: 1, g: "F", id: "Outfit_014_Common" });
  act("yearSet", { year: 1, house: "Gryffindor", id: "Neck_005_Common" });
  act("yearSet", { year: 1, house: "Gryffindor", g: "F", id: "Neck_012_Gryf" });
  const fit = w.clo.run("yearOutfit");
  eq(fit(1, "Gryffindor", "M"), { Outfit: "Outfit_001_Basic", Neck: "Neck_005_Common" });
  eq(fit(1, "Gryffindor", "F"), { Outfit: "Outfit_014_Common", Neck: "Neck_012_Gryf" });
  eq(fit(1, "", "F"), { Outfit: "Outfit_014_Common" });
  act("yearSet", { year: 1, g: "F", slot: "Outfit", id: "" });
  eq(fit(1, "", "F"), { Outfit: "Outfit_001_Basic" }, "cleared = back to both");
  eq(["all", "all:F", "Gryffindor:M", "x:F", "all:Z", "Foo"].map((k) => w.clo.run("YEAR_KEY")(k)), [true, true, true, false, false, false]);
});
t("v1.6.0 slot the new year leaves empty goes back to the base school outfit (only if still wearing the old year piece)", async () => {
  const { w, p, act } = setup({ lines: {}, school: true, base: { M: { Outfit: "Outfit_022_Common", Head: "Head_010_Common" } } });
  p.houseName = "Gryffindor";
  act("yearSet", { year: 1, id: "Outfit_001_Basic" }); act("yearSet", { year: 1, id: "Head_010_Common" });
  act("yearSet", { year: 2, id: "Neck_005_Common" });
  p.year = 1; await w.clo.run("checkYear")(p); await flush();
  p.inventory.give("Outfit_001_Basic", 1, {}, () => {}); p.worn.Outfit = "Outfit_001_Basic"; delete p.worn.Head;
  p.year = 2; await w.clo.run("checkYear")(p); await flush();
  eq([p.worn.Outfit, p.worn.Neck, p.worn.Head], ["Outfit_022_Common", "Neck_005_Common", undefined]);
});
t("year outfit: tied to the character, not the player id; trying on in a shop = wait", async () => {
  const { w, p, act, open, cli } = setup({ school: true });
  act("yearSet", { year: 2, id: "Outfit_022_Common" });
  p.year = 1; await w.clo.run("checkYear")(p);
  open(); cli("pkclo:try", p, { id: "Outfit_014_Common" }); await flush();
  p.year = 2; await w.clo.run("checkYear")(p); await flush();
  eq(w.clo.run("playersData")["c:1002"].year, 1, "not while trying on");
  cli("pkclo:closed", p); await flush();
  await w.clo.run("checkYear")(p); await flush();
  eq(p.worn.Outfit, "Outfit_022_Common");
  const p2 = w.mkP(9, { name: "Ron", cid: 1002 }); p2.year = 2;   // ตัวละครเดิม เลข player ใหม่
  await w.clo.run("checkYear")(p2); await flush();
  eq(p2.worn.Outfit, undefined, "same character, already year 2 = no change");
});

// ---------------- v1.1.0 ลองชุดเป็นเพศอื่น ----------------
t("admin 👦/👧: list + hidden use the chosen gender; client told to swap; report saved; fit end = real gender again", async () => {
  const { w, act, admin } = setup();
  eq(w.page("clothes").state(admin).myG, "M");
  act("fitGender", { g: "F" });
  eq(last(admin, "pkclo:fit"), { gender: "F", real: "M" });
  eq(w.page("clothes").state(admin).myG, "F");
  eq(w.page("clothes").state(admin).who.g, "F", "pictures use the chosen gender");
  act("gearHide", { id: "Face_004_Common" });
  eq(w.hidden.F, ["Face_004_Common"]); eq(w.hidden.M, []);
  w.clo.client["pkclo:fitGender"](admin, { g: "F", ok: false });
  eq(w.page("clothes").state(admin).swapCap, false);
  yes(w.toasts.some((x) => /เกมยังสลับเพศตัวละครไม่ได้/.test(x[1])));
  w.clo.client["pkclo:fitEnd"](admin, {}); await flush();
  eq(w.page("clothes").state(admin).myG, "M");
  act("fitGender", { g: "F" }); act("fitView", { on: false }); await flush();
  eq(w.page("clothes").state(admin).myG, "M", "shrinking back also ends it");
  const pl = w.mkP(4, { name: "Neville" });
  w.clo.client["pkclo:fitGender"](pl, { g: "F", ok: true });
  eq(w.page("clothes").state(admin).swapCap, false, "non-admin report ignored");
});
t("/clothescheck shows the year + year outfit", async () => {
  const { w, p, act } = setup({ school: true });
  act("yearSet", { year: 3, id: "Outfit_022_Common" });
  p.year = 3; await w.clo.run("checkYear")(p);
  w.fire("Portkey_Clothes", "chatCommand", p, "/clothescheck", "clothescheck");
  const text = w.chat.filter((c) => c[0] === p.id).map((c) => c[1]).join("\n");
  yes(/ชั้นปี: ปี 3 · ชุดประจำปี 1 ชิ้น เข้าตู้แล้ว 1\/1 ✅/.test(text), text);
  yes(/ลงทะเบียนเรียน ✅/.test(text));
});

// ---------------- v1.2.0 ชุดการบิน ----------------
const useFly = (w, pl) => w.bag.client["pkbag:use"](pl, { itemId: "clothes_flying", cmd: "x:pkclothes_fly:fly" });
t("flying outfit: item made in the bag; admin sets male/female; use = wear only the set slots, again = old clothes back", async () => {
  const { w, p, act, admin } = setup({ lines: {} });
  const cat = w.bag.run("catalog");
  yes(cat.clothes_flying && cat.clothes_flying.category === "clothes" && cat.clothes_flying.label === "ชุดการบิน", JSON.stringify(cat.clothes_flying));
  yes(/ชุดการบินผู้ชาย/.test(act("flySet", { g: "M", id: "Outfit_022_Common" })));
  act("flySet", { g: "M", id: "Hand_002_Common" });
  act("flySet", { g: "F", id: "Outfit_014_Common" });
  yes(act("flySet", { g: "M", id: "Wand_Oak" }).error);
  eq(w.page("clothes").state(admin).flying.M, { Outfit: "Outfit_022_Common", Hand: "Hand_002_Common" });
  // ผู้เล่นใส่ชุดของตัวเองอยู่: หมวก + ชุด
  p.inv.set("Outfit_001_Basic", 1); p.inv.set("Head_010_Common", 1); p.worn.Outfit = "Outfit_001_Basic"; p.worn.Head = "Head_010_Common";
  w.clo.run("rec")(p).owned.push("Outfit_001_Basic", "Head_010_Common");
  w.bag.run("acct")(p).items.clothes_flying = 1;
  const menu = w.bag.run("dynamicCmds")(p, "clothes_flying");
  eq(menu.map((x) => x.name), ["🧹 ใส่ชุดการบิน"]);
  useFly(w, p); await flush(); await flush();
  eq(p.worn.Outfit, "Outfit_022_Common"); eq(p.worn.Hand, "Hand_002_Common");
  eq(p.worn.Head, "Head_010_Common", "slot not set = not changed");
  yes(!w.clo.run("wardrobeItems")(p).some((x) => x.id === "Outfit_022_Common"), "flying pieces not in the wardrobe");
  eq(w.bag.run("dynamicCmds")(p, "clothes_flying").map((x) => x.name), ["🧹 ถอดชุดการบิน"]);
  eq(w.bag.run("acct")(p).items.clothes_flying, 1, "item not used up");
  useFly(w, p); await flush(); await flush();
  eq(p.worn.Outfit, "Outfit_001_Basic"); eq(p.worn.Hand, undefined, "empty slot before = empty again"); eq(p.worn.Head, "Head_010_Common");
  yes(!p.inv.has("Outfit_022_Common") && !p.inv.has("Hand_002_Common"), "lent pieces taken back");
  yes(w.adminLog.some((x) => x.type === "clothesFly" && x.d.on === true));
});
t("flying outfit: female character gets the female outfit; nothing set = says so; survives rejoin (character), item gone = taken off", async () => {
  const { w, act } = setup({ lines: {} });
  const f = w.mkP(6, { name: "Hermione", gender: "female", cid: 2006 });
  w.bag.run("acct")(f).items.clothes_flying = 1;
  useFly(w, f); await flush();
  yes(/ยังไม่ได้ตั้งชุดการบินของผู้หญิง/.test(last(f, "pkclo:toast").msg), last(f, "pkclo:toast").msg);
  act("flySet", { g: "F", id: "Outfit_014_Common" });
  useFly(w, f); await flush(); await flush();
  eq(f.worn.Outfit, "Outfit_014_Common");
  // เข้าเกมใหม่ เลข player ใหม่ ตัวละครเดิม = ยังใส่อยู่ กดอีกครั้งถอดได้
  const f2 = w.mkP(16, { name: "Hermione", gender: "female", cid: 2006 });
  f2.inv.set("Outfit_014_Common", 1); f2.worn.Outfit = "Outfit_014_Common";
  w.bag.run("acct")(f2).items.clothes_flying = 1;
  eq(w.clo.run("flying")(f2), true);
  // ไอเท็มหาย (ให้คนอื่น) = ถอดให้เอง
  w.bag.run("acct")(f2).items.clothes_flying = 0;
  for (const p of [f2]) if (w.clo.run("flying")(p) && w.clo.run("flyCount")(p) <= 0) await w.clo.run("flyOff")(p, "item");
  await flush();
  eq(f2.worn.Outfit, undefined); yes(!f2.inv.has("Outfit_014_Common"));
  yes(/ไม่มีไอเท็มชุดการบินแล้ว/.test(last(f2, "pkclo:toast").msg));
});
t("flying outfit: effect for other items + /clothescheck line", async () => {
  const { w, p, act } = setup({ lines: {} });
  const fx = w.bag.run("customEffects").get("clothesFly");
  yes(fx && fx.label === "ใส่ / ถอดชุดการบิน");
  yes(/ยังไม่ได้ตั้ง/.test(fx.check(p) || ""));
  act("flySet", { g: "M", id: "Back_003_Common" });
  eq(fx.check(p), null);
  w.bag.run("acct")(p).items.clothes_flying = 1;
  fx.run(p, {}, {}); await flush(); await flush();
  eq(p.worn.Back, "Back_003_Common");
  w.fire("Portkey_Clothes", "chatCommand", p, "/clothescheck", "clothescheck");
  const text = w.chat.filter((c) => c[0] === p.id).map((c) => c[1]).join("\n");
  yes(/ชุดการบิน: ไอเท็มในกระเป๋า 1 ชิ้น · ใส่อยู่ 🧹 · ชุดของผู้ชาย 1 ช่อง/.test(text), text);
});

// ---------------- v1.5.0 ของตกแต่งจากม็อด (หูแมว ปีก หน้ากาก) ----------------
const CAT = "Head_CatWhite_Common", CAT2 = "Head_CatBlack_Common", WM = "WhiteMWings_Common", WF = "WhiteFWings_Common", MM = "VictorianMaskM1_Common";
const CH_LINES = { s1: [CAT, CAT2, WM, WF, MM].map((id) => ({ id, name: "", price: 100, houses: [] })) };
const load = (w, pl) => w.fire("Portkey_Clothes", "hmp:character:loaded", { session: { player: pl }, character: { id: pl.cid } });
const chat = (w, pl, msg, args) => w.fire("Portkey_Clothes", "chatCommand", pl, msg, msg.replace("/", "").split(" ")[0], args);
t("accessories: shop shows only pieces for this body; try shows it, closing takes it off, no game item is given", async () => {
  const { w, p, open, cli } = setup({ lines: CH_LINES });
  open();
  const ui = last(p, "pkclo:ui");
  eq(ui.items.map((x) => x.id), [CAT, CAT2, WM, MM]); eq(ui.items[0].name, "หูแมวสีขาว"); eq(ui.items[0].slot, "Ears");
  cli("pkclo:try", p, { id: CAT }); await flush();
  eq(p.cos, { pkclo_ears: CAT }); eq(p.inv.size, 0);
  cli("pkclo:try", p, { id: WM }); await flush();
  eq(p.cos, { pkclo_wings: WM }, "one trial at a time");
  cli("pkclo:try", p, { id: WF }); await flush();
  eq(p.cos, { pkclo_wings: WM }, "female wings refused");
  cli("pkclo:closed", p); await flush();
  eq(p.cos, {});
  eq(w.logs.filter((x) => /^E /.test(x)), []);
});
t("accessories: buy, wear all three with a hat, swap ears, take off in the wardrobe, F4 off / on", async () => {
  const { w, admin, p, act, open, cli } = setup({ lines: { s1: [...CH_LINES.s1, { id: "Head_010_Common", name: "หมวก", price: 10, houses: [] }] } });
  open();
  cli("pkclo:try", p, { id: CAT }); await flush();
  cli("pkclo:buy", p, { id: CAT }); await flush();
  eq(p.cos, { pkclo_ears: CAT }, "keeps wearing after buying");
  cli("pkclo:buy", p, { id: CAT }); await flush();
  for (const id of [CAT2, WM, MM, "Head_010_Common"]) { cli("pkclo:buy", p, { id }); await flush(); }
  cli("pkclo:buy", p, { id: WF }); await flush();
  eq(w.C().owned(p), [CAT, CAT2, WM, MM, "Head_010_Common"]); eq(w.B().money(p), 590);
  cli("pkclo:closed", p); await flush();
  act("here", { kind: "wardrobe" });
  Object.assign(p.at, admin.at);
  const pt = w.page("clothes").state(admin).points[0].id;
  cli("pkclo:open", p, { id: pt });
  eq(last(p, "pkclo:ui").items.filter((x) => x.slot === "Ears").map((x) => [x.id, x.worn]), [[CAT, true], [CAT2, false]]);
  for (const id of [WM, MM, "Head_010_Common", CAT2]) { cli("pkclo:wear", p, { id }); await flush(); }
  eq(p.cos, { pkclo_ears: CAT2, pkclo_wings: WM, pkclo_mask: MM }); eq(p.worn.Head, "Head_010_Common");
  cli("pkclo:wear", p, { id: WF }); await flush(); eq(p.cos.pkclo_wings, WM);
  cli("pkclo:off", p, { slot: "Mask" }); await flush();
  eq(p.cos, { pkclo_ears: CAT2, pkclo_wings: WM });
  cli("pkclo:closed", p); await flush();
  cli("pkclo:off", p, { slot: "Ears" }); await flush();
  // v1.8.0 วงล้อ 8 ช่อง: หน้ากากอยู่ช่องแว่นตา (Face) · หูแมวช่อง Ears · ปีกช่อง Wings
  const wh = last(p, "pkclo:wheel").slots; eq(["Face", "Ears", "Wings"].map((id) => { const s = wh.find((x) => x.id === id); return [id, s.item ? !!s.item.back : null]; }), [["Face", true], ["Ears", true], ["Wings", false]]);
  eq(p.cos, { pkclo_wings: WM });
  cli("pkclo:on", p, { slot: "Ears" }); await flush();
  eq(p.cos.pkclo_ears, CAT2);
});
t("accessories: come back after rejoin (new player id), not on another character; hidden when the body changes", async () => {
  const data = { "players.json": { "c:55": { name: "H", owned: [CAT, WM], trial: null, charms: { Ears: CAT, Wings: WM } } } };
  const { w } = setup({ data });
  const a = w.mkP(31, { cid: 55 }), b = w.mkP(32, { cid: 56 }), f = w.mkP(33, { cid: 55, gender: "female" });
  load(w, a); load(w, b); await flush();
  eq(a.cos, { pkclo_ears: CAT, pkclo_wings: WM }); eq(b.cos, {});
  load(w, f); await flush(); eq(f.cos, { pkclo_ears: CAT });
  w.fire("Portkey_Clothes", "hmp:character:unloading", { player: a }); eq(a.cos, {}, "character switch clears the body");
  load(w, a); await flush(); eq(Object.keys(a.cos).length, 2);
  w.fire("Portkey_Clothes", "resourceStop", "Portkey_Clothes"); eq(a.cos, {});
});
t("accessories: old ArcaneMP without setCosmetic → no money taken, nothing owned", async () => {
  const { w, cli } = setup({ lines: CH_LINES });
  const p = w.mkP(9, { at: { x: 50, y: 0, z: 95 }, noCosmetic: true }); w.bag.run("acct")(p).money = 500;
  w.shop.client["pkshop:open"](p, { id: "s1" });
  cli("pkclo:buy", p, { id: CAT }); await flush();
  eq(w.B().money(p), 500); eq(w.C().owned(p), []);
  chat(w, p, "/clothescheck"); yes(w.chat.some((c) => c[0] === 9 && /Accessories: NOT AVAILABLE/.test(c[1])));
});
t("accessories admin: list, try, sell by code; not usable as year / flying outfit", async () => {
  const { w, admin, act } = setup({ lines: {} });
  const st = w.page("clothes").state(admin);
  eq(st.charms.filter((c) => !c.mod).length, 10); eq(st.charmOk, true);
  eq(st.charms.filter((c) => c.mod).length, 39, "v1.8.0 mod gear listed as accessories too");
  act("tryOn", { id: CAT }); await flush(); eq(admin.cos, { pkclo_ears: CAT });
  eq(w.hidden, { M: [], F: [] });
  act("fitView", { on: false }); await flush(); eq(admin.cos, {});
  yes(/วางขาย/.test(act("lineSave", { shop: "s1", id: WM, price: 50 })));
  eq(w.page("clothes").state(admin).shops[0].lines[0].slot, "Wings");
  yes(act("yearSet", { year: 1, id: CAT }).error); yes(act("flySet", { g: "M", id: CAT }).error);
});
t("/wear: admin only; wears + keeps, m / f, off, help; args or plain message", async () => {
  const { w, admin, p } = setup();
  const lastChat = () => w.chat[w.chat.length - 1][1];
  chat(w, p, "/wear cat white"); await flush(); eq(p.cos, {}); yes(/admins only/.test(lastChat()));
  chat(w, admin, "/wear cat white"); await flush(); eq(admin.cos, { pkclo_ears: CAT });
  chat(w, admin, "/wear wings white", ["wings", "white"]); await flush(); eq(admin.cos.pkclo_wings, WM);
  chat(w, admin, "/wear mask m"); await flush(); eq(admin.cos.pkclo_mask, MM);
  chat(w, admin, "/wear mask f"); await flush(); yes(/female/.test(lastChat())); eq(admin.cos.pkclo_mask, MM);
  chat(w, admin, "/wear dragon"); yes(/Use: \/wear/.test(lastChat()));
  yes(w.C().owned(admin).includes(MM));
  chat(w, admin, "/clothescheck"); yes(w.chat.some((c) => /Accessories: OK .*owned 3 .*Ears=Head_CatWhite_Common \(on\)/.test(c[1])), JSON.stringify(w.chat.slice(-12)));
  chat(w, admin, "/wear off"); await flush(); eq(admin.cos, {}); eq(w.C().owned(admin).length, 3);
});

// ---------------- v1.7.0 รหัสชุดจากม็อด ----------------
t("v1.7.0 mod gear: built-in slots + Thai names; admin add / edit / delete / restore; kept in data", async () => {
  const { w, act } = setup({ lines: {} });
  const slot = w.clo.run("slotOf"), name = w.clo.run("gearName");
  // v1.8.0 ใส่แบบของตกแต่ง: ช่องของตกแต่ง Mod<ช่องของเกม>
  eq(["Varsity_Gryff1_Common", "Varsity_Hog3_Common", "NifflerPerry_Common", "Gothicoutfit_male02_Common", "FlowerCrown_Dark_Common", "SkullMask_Common", "Sleep_Token_Mask_male_Common", "Jacket1_Common", "Outfit_Dementor_Common"].map(slot),
    ["ModBack", "ModBack", "ModOutfit", "ModOutfit", "ModHead", "ModFace", "ModFace", "ModOutfit", "ModOutfit"]);
  eq(name("Varsity_Rav2_Common"), "แจ็กเก็ตเรเวนคลอ 2"); eq(name("Outfit_Dementor_Flames_Common"), "ชุดผู้คุมวิญญาณ (มีแสงไฟ)");
  eq(w.C().modSlots()["Varsity_Sly1_Common"], "Back"); eq(w.C().genderOnly("MaskPS_male_Common"), "M");
  let st = w.page("clothes").state(w.mkP(9, { name: "A2" })).mods;
  eq(st.rows.length, 39); eq(st.charmOk, true);
  // เพิ่มใหม่
  yes(act("modSave", { id: "bad id!", slot: "Back" }).error); yes(act("modSave", { id: "Cape_X_Common", slot: "Nope" }).error);
  yes(/เพิ่ม ผ้าคลุมใหม่ \(ช่องผ้าคลุม · เฉพาะหญิง\)/.test(act("modSave", { id: "Cape_X_Common", slot: "Back", g: "F", name: "ผ้าคลุมใหม่" })));
  eq(slot("Cape_X_Common"), "ModBack"); eq(w.C().genderOnly("Cape_X_Common"), "F");
  // แก้รหัสตั้งต้น → ↩️ คืน
  act("modSave", { id: "SkullMask_Common", slot: "Head", name: "กะโหลก" }); eq(slot("SkullMask_Common"), "ModHead");
  st = w.page("clothes").state(w.mkP(9, { name: "A2" })).mods; eq(st.rows.find((r) => r.id === "SkullMask_Common").edited, true);
  act("modRestore", { id: "SkullMask_Common" }); eq(slot("SkullMask_Common"), "ModFace"); eq(name("SkullMask_Common"), "หน้ากากกะโหลก");
  // ลบตั้งต้น = ซ่อน (คืนได้) · ลบของที่เพิ่มเอง = หายไปเลย
  act("modDel", { id: "Varsity_Hog1_Common" }); eq(slot("Varsity_Hog1_Common"), "");
  st = w.page("clothes").state(w.mkP(9, { name: "A2" })).mods; eq(st.removed.map((r) => r.id), ["Varsity_Hog1_Common"]);
  act("modRestore", { id: "Varsity_Hog1_Common" }); eq(slot("Varsity_Hog1_Common"), "ModBack");
  act("modDel", { id: "Cape_X_Common" }); eq(slot("Cape_X_Common"), "");
  yes(act("modRestore", { id: "Cape_X_Common" }).error);
  // ไฟล์ข้อมูล
  act("modSave", { id: "Cape_Y_Common", slot: "Back" });
  const f = JSON.parse(fs.readFileSync(path.join(w.dataDir("Portkey_Clothes"), "modgear.json"), "utf8"));
  eq(f.add.Cape_Y_Common, { slot: "Back", g: "", name: "" }); eq(f.off, []);
  // ของตกแต่งตั้งช่องเองไม่ได้
  yes(act("modSave", { id: "Head_CatWhite_Common", slot: "Head" }).error);
});
t("v1.7.0 male-only mod gear: hidden from a girl in the shop, wardrobe; boys see it", async () => {
  const add = ["Gothicoutfit_male01_Common", "Varsity_Gryff1_Common"];
  const lines = { s1: add.map((id) => ({ id, name: "", price: 10, houses: [] })) };
  const { w, p, open } = setup({ lines });
  const girl = w.mkP(3, { name: "Hermione", at: { x: 50, y: 0, z: 95 } }); girl.gender = "female";
  w.bag.run("acct")(girl).money = 1000;
  open(); eq(last(p, "pkclo:ui").items.map((x) => x.id).sort(), [...add].sort());
  open(girl); eq(last(girl, "pkclo:ui").items.map((x) => x.id), ["Varsity_Gryff1_Common"]);
  const r = w.clo.run("fitsBody");
  eq([r(p, add[0]), r(girl, add[0]), r(girl, add[1])], [true, false, true]);
  w.clo.run("rec")(girl).owned.push(add[0]);
  yes(!JSON.stringify(w.clo.run("wardrobeItems")(girl)).includes(add[0]), "wardrobe hides male-only");
});
// ---------------- v1.8.0 ชุดจากม็อดใส่แบบของตกแต่ง ----------------
const NIF = "NifflerOutfit_Common", VAR = "Varsity_Gryff1_Common";
t("v1.8.0 mod outfit in the shop: try = shown as accessory + game outfit taken off; leave = outfit back; buy = kept", async () => {
  const lines = { s1: [{ id: NIF, name: "", price: 100, houses: [] }, { id: "Outfit_014_Common", name: "", price: 10, houses: [] }] };
  const { w, p, open, cli } = setup({ lines });
  p.inv.set("Outfit_022_Common", 1); p.worn.Outfit = "Outfit_022_Common";
  w.clo.run("rec")(p).owned.push("Outfit_022_Common");
  open();
  const ui = last(p, "pkclo:ui");
  eq(ui.items.find((x) => x.id === NIF).slot, "ModOutfit");
  eq(ui.charmSlots.find((x) => x.id === "ModOutfit").nat, "Outfit");
  cli("pkclo:try", p, { id: NIF }); await flush();
  eq(p.cos, { pkclo_mod_outfit: NIF }); eq(p.worn.Outfit, undefined, "game outfit off under it");
  // ลองชุดของเกมช่องเดียวกัน = ชุดม็อดหลบไปก่อน
  cli("pkclo:try", p, { id: "Outfit_014_Common" }); await flush();
  eq(p.cos, {}); eq(p.worn.Outfit, "Outfit_014_Common");
  cli("pkclo:closed", p); await flush();
  eq(p.cos, {}); eq(p.worn.Outfit, "Outfit_022_Common", "own outfit back after leaving");
  open(); cli("pkclo:try", p, { id: NIF }); await flush();
  cli("pkclo:buy", p, { id: NIF }); await flush();
  cli("pkclo:closed", p); await flush();
  eq(p.cos, { pkclo_mod_outfit: NIF }); eq(p.worn.Outfit, undefined);
  eq(w.clo.run("rec")(p).natHide.Outfit.itemId, "Outfit_022_Common");
  eq(w.B().money(p), 900);
});
t("v1.8.0 wardrobe + F4: wear mod jacket hides the cape, wheel takes it off (cape back), again = jacket on; game cape wins", async () => {
  const { w, admin, p, act, cli } = setup({ lines: {} });
  const r = w.clo.run("rec")(p);
  p.inv.set("Back_003_Common", 1); p.worn.Back = "Back_003_Common"; r.owned.push("Back_003_Common", VAR);
  act("here", { kind: "wardrobe" }); Object.assign(p.at, admin.at);
  cli("pkclo:open", p, { id: w.page("clothes").state(admin).points[0].id });
  const it = last(p, "pkclo:ui").items.find((x) => x.id === VAR);
  eq([it.slot, it.worn], ["ModBack", false]);
  cli("pkclo:wear", p, { id: VAR }); await flush();
  eq(p.cos, { pkclo_mod_back: VAR }); eq(p.worn.Back, undefined);
  cli("pkclo:closed", p); await flush();
  cli("pkclo:wheelOpen", p);
  let sl = last(p, "pkclo:wheel").slots.find((x) => x.id === "Back");
  eq([sl.item.id, !!sl.item.back, sl.th], [VAR, false, "ถอดผ้าคลุม"]);
  cli("pkclo:segOff", p, { slot: "Back" }); await flush();
  eq(p.cos, {}); eq(p.worn.Back, "Back_003_Common", "game cape back");
  sl = last(p, "pkclo:wheel").slots.find((x) => x.id === "Back"); eq(sl.item.id, "Back_003_Common");
  cli("pkclo:segOff", p, { slot: "Back" }); await flush();
  eq(p.worn.Back, undefined, "second press = cape off too");
  cli("pkclo:segOn", p, { slot: "Back" }); await flush();
  eq(p.cos, { pkclo_mod_back: VAR }, "put back = jacket"); eq(p.worn.Back, undefined);
  // ใส่ผ้าคลุมของเกมจากตู้ = เลิกใส่แจ็กเก็ต
  cli("pkclo:open", p, { id: w.page("clothes").state(admin).points[0].id });
  cli("pkclo:wear", p, { id: "Back_003_Common" }); await flush();
  eq(p.cos, {}); eq(p.worn.Back, "Back_003_Common");
});
t("v1.8.0 mod gear comes back after rejoin with the game outfit still hidden; /clothescheck says so", async () => {
  const data = { "players.json": { "c:55": { name: "H", owned: ["Outfit_022_Common", NIF], trial: null, charms: { ModOutfit: NIF }, natHide: { Outfit: { itemId: "Outfit_022_Common" } }, look: { Outfit: "Outfit_022_Common" } } } };
  const { w } = setup({ data });
  const a = w.mkP(31, { cid: 55 });
  a.inv.set("Outfit_022_Common", 1); a.worn.Outfit = "Outfit_022_Common";   // เกมใส่ชุดเดิมกลับมาตอนเข้า
  load(w, a); await flush(); await flush();
  eq(a.cos, { pkclo_mod_outfit: NIF }); eq(a.worn.Outfit, undefined, "hidden again under the niffler");
  w.fire("Portkey_Clothes", "chatCommand", a, "/clothescheck", "clothescheck");
  const text = w.chat.filter((x) => x[0] === a.id).map((x) => x[1]).join("\n");
  yes(/Mod gear: 39 codes, worn as accessories ✅ · wearing: NifflerOutfit_Common · game clothes hidden under it: Outfit=Outfit_022_Common/.test(text), text);
});

t("v1.7.1 /weartest: admin only; shows a mod code as a cosmetic (keeps the code's case); off; old ArcaneMP says so", async () => {
  const { w, admin, p } = setup({ lines: {} });
  const said = (pl) => w.chat.filter((x) => x[0] === pl.id).map((x) => x[1]).join("\n");
  chat(w, p, "/weartest NifflerOutfit_Common", ["NifflerOutfit_Common"]);
  yes(/admins only/.test(said(p))); eq(p.cos, {});
  chat(w, admin, "/weartest", []); yes(/Use: \/weartest/.test(said(admin)));
  chat(w, admin, "/weartest bad!", ["bad!"]); yes(/not a gear code/.test(said(admin)));
  chat(w, admin, "/weartest NifflerOutfit_Common", ["NifflerOutfit_Common"]);
  eq(admin.cos, { pkclo_test: "NifflerOutfit_Common" });
  yes(/sent NifflerOutfit_Common .*item list: no/.test(said(admin)), said(admin));
  eq(w.C().owned(admin).length, 0, "nothing owned");
  chat(w, admin, "/weartest Varsity_Gryff1_Common", ["Varsity_Gryff1_Common"]);
  eq(admin.cos, { pkclo_test: "Varsity_Gryff1_Common" }, "one test at a time");
  chat(w, admin, "/weartest off", ["off"]); eq(admin.cos, {}); yes(/taken off/.test(said(admin)));
  const old = w.mkP(5, { name: "Admin2", noCosmetic: true });
  chat(w, old, "/weartest SkullMask_Common", ["SkullMask_Common"]); yes(/update ArcaneMP/.test(said(old)));
});

// ---------------- v1.12.0 ชุดกั๊ก: หน้าตา 076 ผ่านชุดตัวแทน ----------------
const VEST = "Outfit_076_Legendary", REFUSE = { noNative: [VEST] };
const vestSaid = (w, pl) => w.chat.filter((x) => x[0] === pl.id).map((x) => x[1]).join("\n");
const vestSet = (o = {}) => { const x = setup({ lines: { s1: [{ id: VEST, name: "ชุดกั๊ก", price: 500, houses: [] }] }, ...o }); x.adm = x.w.mkP(8, { name: "Admin8", ...REFUSE, ...(o.adm || {}) }); return x; };
const READY = { "settings.json": { lookHosts: { [VEST]: "Outfit_030_Common" } } };
const shows = (p, h = "Outfit_030_Common") => { eq([p.worn.Outfit, p.ov.Outfit], [h, VEST]); eq(p.inv.get(h), 1, "one piece only"); yes(!p.inv.has(VEST), "real 076 not held"); };

t("v1.12.0 /vesttest: admin only; real 076 refused by the game → finds a stand-in, wears it, off puts the old outfit back", async () => {
  const { w, p, adm } = vestSet();
  chat(w, p, "/vesttest", []); await flush(); yes(/admins only/.test(vestSaid(w, p)));
  adm.inv.set("Outfit_022_Common", 1); adm.worn.Outfit = "Outfit_022_Common"; adm.setCosmetic("pkclo_test", { gear: VEST });
  chat(w, adm, "/vesttest", []); await flush(80);
  const text = vestSaid(w, adm);
  yes(/real 076: NATIVE_APPLY_FAILED/.test(text) && /stand-in Outfit_014_Common: OK/.test(text) && /vesttest: OK, worn through Outfit_014_Common/.test(text), text);
  shows(adm, "Outfit_014_Common"); eq(w.C().owned(adm), []);
  chat(w, adm, "/vesttest off", ["off"]); await flush();
  eq(adm.worn.Outfit, "Outfit_022_Common"); yes(!adm.inv.has("Outfit_014_Common"), "stand-in removed");
  chat(w, adm, "/vesttest reset", ["reset"]); await flush(); yes(/reset is not allowed/.test(vestSaid(w, adm)), "on sale = no reset");
});
t("v1.12.0 stand-in is never a piece in use (sold, owned, worn, hidden, starter); refused ones are skipped", async () => {
  const { w, adm } = vestSet({ lines: { s1: [{ id: "Outfit_014_Common", name: "x", price: 1, houses: [] }] }, data: { "players.json": { "c:77": { name: "Z", owned: ["Outfit_022_Common"], trial: null } } }, adm: { noNative: [VEST, "Outfit_030_Common"] } });
  chat(w, adm, "/vesttest", []); await flush(80);
  const text = vestSaid(w, adm);
  yes(!/Outfit_0(01|14|22)_/.test(text), text); yes(/stand-in Outfit_030_Common: NATIVE_APPLY_FAILED/.test(text) && /worn through Outfit_031_Basic/.test(text), text);
});
t("v1.12.0 the game does not show the look → FAILED, nothing kept, shop refuses to sell or list it (no money taken)", async () => {
  const { w, p, adm, act, open, cli } = vestSet({ adm: { noOverride: true } });
  adm.inv.set("Outfit_022_Common", 1); adm.worn.Outfit = "Outfit_022_Common";
  chat(w, adm, "/vesttest", []); await flush(80);
  yes(/LOOK_NOT_SHOWN/.test(vestSaid(w, adm)) && /FAILED, the game refused every way/.test(vestSaid(w, adm)), vestSaid(w, adm));
  eq([...adm.inv.keys()], ["Outfit_022_Common"]); eq(adm.worn.Outfit, "Outfit_022_Common");
  yes(/ลองใส่/.test(act("lineSave", { shop: "s1", id: VEST, price: 5 }).error));
  open(); cli("pkclo:buy", p, { id: VEST }); await flush();
  eq(w.C().owned(p), []); eq(w.B().money(p), 1000);
});
t("v1.12.0 real 076 accepted by the game = used directly", async () => {
  const { w, admin } = vestSet();
  chat(w, admin, "/vesttest", []); await flush(80);
  yes(/real 076: OK/.test(vestSaid(w, admin))); eq(admin.worn.Outfit, VEST);
});
t("v1.12.0 admin menu 👁 finds the stand-in by itself; an old hide does not hide the vest; stand-in cannot be sold", async () => {
  const { w, adm } = vestSet(); w.hidden.F.push(VEST);
  eq(w.page("clothes").state(adm).hidden.F, []);
  const a = (ty, d) => w.page("clothes").act(adm, ty, d);
  a("tryOn", { id: VEST }); await flush(80); shows(adm, "Outfit_014_Common");
  yes(!(a("lineSave", { shop: "s1", id: VEST, name: "ชุดกั๊ก", price: 500 }) || {}).error);
  yes(/ตัวแทน/.test(a("lineSave", { shop: "s1", id: "Outfit_014_Common", price: 5 }).error));
  a("tryEnd", {}); await flush(); yes(!adm.inv.has("Outfit_014_Common"));
});
t("v1.12.0 player: try, close = old outfit back; buy = one vest in the wardrobe under its own name; swap and wear again keeps the look", async () => {
  const { w, open, cli } = vestSet({ data: READY });
  const g = w.mkP(9, { name: "Luna", gender: "female", house: "Ravenclaw", at: { x: 50, y: 0, z: 95 }, ...REFUSE }); w.bag.run("acct")(g).money = 1000;
  g.inv.set("Outfit_022_Common", 1); g.worn.Outfit = "Outfit_022_Common";
  open(g); cli("pkclo:try", g, { id: VEST }); await flush(); shows(g);
  cli("pkclo:closed", g); await flush(); eq(g.worn.Outfit, "Outfit_022_Common"); yes(!g.inv.has("Outfit_030_Common"));
  open(g); cli("pkclo:buy", g, { id: VEST }); await flush(); eq(w.C().owned(g), [VEST]); eq(w.B().money(g), 500);
  const run = (c) => w.clo.run(c);
  const items = run("wardrobeItems")(g).filter((x) => x.slot === "Outfit").map((x) => x.id).sort();
  eq(items, ["Outfit_022_Common", VEST], "no stand-in in the wardrobe");
  await run("wear")(g, VEST); shows(g); run("snapLook")(g);
  await run("wear")(g, "Outfit_022_Common"); eq(g.worn.Outfit, "Outfit_022_Common");
  await run("wear")(g, VEST); shows(g);
  await run("wear")(g, VEST); shows(g);
});
t("v1.12.0 rejoin: the game brings the stand-in back without the look → the vest look is put back (character, not player id)", async () => {
  const { w } = vestSet({ data: { ...READY, "players.json": { "c:55": { name: "L", owned: [VEST], trial: null, look: { Outfit: VEST } } } } });
  const a = w.mkP(31, { cid: 55, ...REFUSE }); a.inv.set("Outfit_030_Common", 1); a.worn.Outfit = "Outfit_030_Common";
  w.fire("Portkey_Clothes", "hmp:character:loaded", { session: { player: a }, character: { id: 55 } }); await flush(80);
  shows(a);
  w.fire("Portkey_Clothes", "chatCommand", a, "/clothescheck", "clothescheck"); yes(/Vest \(076 look\): ready, worn through Outfit_030_Common · owned · wearing ✅/.test(vestSaid(w, a)), vestSaid(w, a));
  const b = w.mkP(32, { cid: 56, ...REFUSE }); eq(w.C().owned(b), []);
});
t("v1.12.0 left the game while trying the vest: stand-in removed on next load; F4 off / on keeps the look", async () => {
  const { w } = vestSet({ data: { ...READY, "players.json": { "c:55": { name: "L", owned: [], trial: { id: VEST, had: false } }, "c:56": { name: "M", owned: [VEST], trial: null, look: { Outfit: VEST } } } } });
  const a = w.mkP(31, { cid: 55, ...REFUSE }); a.inv.set("Outfit_030_Common", 1); a.worn.Outfit = "Outfit_030_Common";
  w.fire("Portkey_Clothes", "hmp:character:loaded", { session: { player: a }, character: { id: 55 } }); await flush(80);
  yes(!a.inv.has("Outfit_030_Common"));
  const b = w.mkP(32, { cid: 56, ...REFUSE });
  w.fire("Portkey_Clothes", "hmp:character:loaded", { session: { player: b }, character: { id: 56 } }); await flush(80); shows(b);
  w.clo.client["pkclo:off"](b, { slot: "Outfit" }); await flush(); eq(b.worn.Outfit, undefined);
  w.clo.client["pkclo:on"](b, { slot: "Outfit" }); await flush(); shows(b);
});

// ---------------- v1.12.1 ชุดกั๊ก: เกมตอบช้า / ตอบว่าไม่สำเร็จ ----------------
const DIRECT = { "settings.json": { lookHosts: { [VEST]: VEST } } };
const girl = (o = {}) => { const x = vestSet({ data: DIRECT }); x.g = x.w.mkP(9, { name: "Luna", gender: "female", house: "Slytherin", at: { x: 50, y: 0, z: 95 }, ...o }); x.w.bag.run("acct")(x.g).money = 1000; x.g.inv.set("Outfit_022_Common", 1); x.g.worn.Outfit = "Outfit_022_Common"; return x; };
const lastToast = (w, p) => (w.toasts.concat([]).filter((x) => x[0] === p.id).pop() || last(p, "pkclo:toast") || "");
t("v1.12.1 try: the game puts it on late, or says NATIVE_APPLY_FAILED while it is on → kept on, given once", async () => {
  for (const o of [{ lag: 6 }, { sayFail: true }, { sayFail: true, native: () => [{ itemId: VEST, equipped: true, appearanceOverride: "" }] }]) {
    const { w, g, open, cli } = girl(o); open(g); cli("pkclo:try", g, { id: VEST }); await flush(80);
    eq(g.worn.Outfit, VEST, JSON.stringify(o)); eq(g.inv.get(VEST), 1); eq(g.gives, 1); eq(w.clo.run("trials").get(9).id, VEST);
  }
});
t("v1.12.1 try: refused once → tried again by itself; got the piece but not worn → put on directly", async () => {
  let x = girl({ failGive: 1 }); x.g.inventory.gearCapacity = null; x.open(x.g); x.cli("pkclo:try", x.g, { id: VEST }); await flush(80);
  eq(x.g.worn.Outfit, VEST); eq(x.g.gives, 2); eq(x.g.inventory.gearCapacity, 200);
  x = girl({ unworn: true }); x.open(x.g); x.cli("pkclo:try", x.g, { id: VEST }); await flush(80); eq(x.g.worn.Outfit, VEST); eq(x.g.gives, 1);
});
t("v1.12.1 the server says worn but the player's game says no → not counted as worn; old outfit back; reason kept for /vesttest", async () => {
  const { w, g, admin, open, cli } = girl({ sayFail: true, native: () => [{ itemId: "Outfit_022_Common", equipped: true }] });
  open(g); cli("pkclo:try", g, { id: VEST }); await flush(150);
  eq(g.worn.Outfit, "Outfit_022_Common"); yes(!g.inv.has(VEST)); eq(g.gives, 2); yes(!w.clo.run("trials").has(9));
  chat(w, admin, "/vesttest", []); await flush(80); const text = vestSaid(w, admin);
  yes(/last failure = Luna: NATIVE_APPLY_FAILED, then NATIVE_APPLY_FAILED .*game shows it: no/.test(text), text); yes(!/[^\x20-\x7e]/.test(text.split("\n")[1].replace(/^.*?vesttest/, "vesttest")), "no Thai in game chat");
});
t("v1.12.1 buy without a working try: worn first, then charged; cannot be worn → not charged, not owned", async () => {
  let x = girl({ lag: 4 }); x.open(x.g); x.cli("pkclo:buy", x.g, { id: VEST }); await flush(120);
  eq(x.w.C().owned(x.g), [VEST]); eq(x.w.B().money(x.g), 500); eq(x.g.worn.Outfit, VEST); yes(!x.w.clo.run("trials").has(9));
  x = girl({ noNative: [VEST] }); x.open(x.g); x.cli("pkclo:buy", x.g, { id: VEST }); await flush(150);
  eq(x.w.C().owned(x.g), []); eq(x.w.B().money(x.g), 1000); eq(x.g.worn.Outfit, "Outfit_022_Common"); yes(!x.g.inv.has(VEST));
  yes(/ยังใส่ชุดนี้ไม่ขึ้น/.test(JSON.stringify([lastToast(x.w, x.g), x.g.out])), "Thai message, no code");
});
t("v1.15.0 summer vest set (076) is for both: a male sees it, tries it, buys it and wears it; every house can", async () => {
  const x = girl(), m = x.w.mkP(10, { name: "Tom", gender: "male", at: { x: 50, y: 0, z: 95 } }); x.w.bag.run("acct")(m).money = 1000; m.inv.set("Outfit_022_Common", 1); m.worn.Outfit = "Outfit_022_Common";
  const see = (p) => x.w.clo.run("shopView")(p, "s1").items.map((i) => i.id); eq(see(m), [VEST]); eq(see(x.g), [VEST]);
  x.open(m); x.cli("pkclo:buy", m, { id: VEST }); await flush(120); eq(x.w.B().money(m), 500); eq(x.w.C().owned(m), [VEST]); eq(m.worn.Outfit, VEST);
});
t("v1.12.1 left the game while the vest is being put on: nothing charged, no crash", async () => {
  const x = girl({ noNative: [VEST] }); x.open(x.g); x.g.connected = false; x.cli("pkclo:buy", x.g, { id: VEST }); await flush(80); eq(x.w.B().money(x.g), 1000); eq(x.w.C().owned(x.g), []);
});

// ---------------- v1.8.1 ถอดชุดแล้วเกมใส่ชุดตั้งต้นให้เอง (Outfit_001_Common) ----------------
const DEF = "Outfit_001_Common";
function autoDefault(p) { const orig = p.gear.unequip; p.gear.unequip = (slot, cb) => orig(slot, (e) => { if (!e && slot === "Outfit") { p.inv.set(DEF, 1); p.worn.Outfit = DEF; } cb(e); }); }
const wheelOutfit = (p) => last(p, "pkclo:wheel").slots.find((x) => x.id === "Outfit").item;
t("v1.8.1 F4: take off uniform, game puts its default outfit on, press again = uniform back", async () => {
  const { w, p, cli } = setup({ lines: {} });
  const r = w.clo.run("rec")(p);
  p.inv.set("Outfit_022_Common", 1); p.worn.Outfit = "Outfit_022_Common"; r.owned.push("Outfit_022_Common");
  autoDefault(p);
  cli("pkclo:wheelOpen", p);
  cli("pkclo:segOff", p, { slot: "Outfit" }); await flush();
  eq(p.worn.Outfit, DEF, "game default on");
  eq([wheelOutfit(p).id, !!wheelOutfit(p).back], ["Outfit_022_Common", true], "wheel offers the uniform back");
  // กดถอดซ้ำ (เผื่อ) = ไม่ถอดชุดตั้งต้น ไม่ลืมชุดนักเรียน
  cli("pkclo:segOff", p, { slot: "Outfit" }); await flush();
  eq(w.clo.run("offOf")(p).Outfit, "Outfit_022_Common");
  w.fire("Portkey_Clothes", "chatCommand", p, "/clothescheck", "clothescheck");
  const text = w.chat.filter((x) => x[0] === p.id).map((x) => x[1]).join("\n");
  yes(/ถอดค้างไว้รอใส่คืน: ชุด Outfit 022 Common \(เกมใส่ Outfit 001 Common แทน\)/.test(text), text);
  cli("pkclo:segOn", p, { slot: "Outfit" }); await flush();
  eq(p.worn.Outfit, "Outfit_022_Common", "uniform back over the default");
  eq([wheelOutfit(p).id, !!wheelOutfit(p).back], ["Outfit_022_Common", false]);
  eq(w.clo.run("offOf")(p).auto, {});
  // ถอดอีกรอบ / ใส่คืนอีกรอบ ยังได้
  cli("pkclo:segOff", p, { slot: "Outfit" }); await flush(); eq(p.worn.Outfit, DEF);
  cli("pkclo:segOn", p, { slot: "Outfit" }); await flush(); eq(p.worn.Outfit, "Outfit_022_Common");
});
t("v1.8.1 wardrobe off / on buttons: same, uniform comes back over the game's default", async () => {
  const { w, p, cli } = setup({ lines: {} });
  const r = w.clo.run("rec")(p);
  p.inv.set("Outfit_022_Common", 1); p.worn.Outfit = "Outfit_022_Common"; r.owned.push("Outfit_022_Common");
  autoDefault(p);
  cli("pkclo:off", p, { slot: "Outfit" }); await flush();
  eq(p.worn.Outfit, DEF);
  cli("pkclo:on", p, { slot: "Outfit" }); await flush();
  eq(p.worn.Outfit, "Outfit_022_Common");
});
t("v1.8.1 mod outfit over a uniform when the game refills the slot: uniform is remembered (not the default) and comes back", async () => {
  const { w, admin, p, act, cli } = setup({ lines: {} });
  const r = w.clo.run("rec")(p);
  p.inv.set("Outfit_022_Common", 1); p.worn.Outfit = "Outfit_022_Common"; r.owned.push("Outfit_022_Common", NIF);
  autoDefault(p);
  act("here", { kind: "wardrobe" }); Object.assign(p.at, admin.at);
  cli("pkclo:open", p, { id: w.page("clothes").state(admin).points[0].id });
  cli("pkclo:wear", p, { id: NIF }); await flush();
  eq(p.cos, { pkclo_mod_outfit: NIF }); eq(p.worn.Outfit, DEF);
  eq(r.natHide.Outfit.itemId, "Outfit_022_Common"); eq(r.natHide.Outfit.auto, DEF);
  await w.clo.run("syncNat")(p);
  eq(r.natHide.Outfit.itemId, "Outfit_022_Common", "a second sync keeps the uniform");
  cli("pkclo:closed", p); await flush();
  cli("pkclo:wheelOpen", p);
  cli("pkclo:segOff", p, { slot: "Outfit" }); await flush();
  eq(p.cos, {}); eq(p.worn.Outfit, "Outfit_022_Common", "uniform back over the default");
});

// ---------------- v1.13.0 ชุดเอี๊ยม + ผ้าคลุมไหล่ + เบเรต์ ----------------
const PIN = ["Outfit_106_Epic", "Back_006_Common", "Head_046_Common"], PGEAR = [...PIN, "Outfit_106_Legendary"];
const pinSet = (o = {}) => { const x = setup({ gear: PGEAR, lines: { s1: PIN.map((id, i) => ({ id, name: "p" + i, price: 100, houses: [] })) }, ...o }); x.g = x.w.mkP(9, { name: "Luna", gender: "female", house: "Slytherin", at: { x: 50, y: 0, z: 95 }, ...(o.g || {}) }); x.w.bag.run("acct")(x.g).money = 1000; x.adm = x.w.mkP(8, { name: "Admin8", gender: "female", ...(o.adm || {}) }); return x; };
const wornAll = (p) => ["Outfit", "Back", "Head"].map((s) => p.worn[s] || "");
t("v1.13.0 /settest: admin only; wears all three at once, off puts the old clothes back and takes the lent pieces out", async () => {
  const { w, p, adm } = pinSet();
  chat(w, p, "/settest", []); await flush(); yes(/admins only/.test(vestSaid(w, p)));
  adm.inv.set("Outfit_022_Common", 1); adm.worn.Outfit = "Outfit_022_Common"; w.clo.run("rec")(adm).owned.push("Outfit_022_Common");
  chat(w, adm, "/settest", []); await flush(200);
  const text = vestSaid(w, adm); yes(/Dress: OK, Outfit_106_Epic[\s\S]*Cape: OK, Back_006_Common[\s\S]*Beret: OK, Head_046_Common[\s\S]*3 of 3 worn/.test(text), text); yes(!/[^\x20-\x7e\n]/.test(text), "no Thai in the game chat");
  eq(wornAll(adm), PIN); eq(w.C().owned(adm), ["Outfit_022_Common", ...PIN]);
  chat(w, adm, "/settest", ["off"]); await flush(100);
  eq(wornAll(adm), ["Outfit_022_Common", "", ""]); eq(w.C().owned(adm), ["Outfit_022_Common"]); for (const id of PIN) yes(!adm.inv.has(id), id);
  chat(w, adm, "/settest", ["off"]); await flush(); yes(/nothing to take off/.test(vestSaid(w, adm)));
});
t("v1.13.0 /settest: one piece refused → says so and uses a stand-in, the others are worn; repeat keeps the real old clothes", async () => {
  const { w, adm } = pinSet({ adm: { noNative: ["Back_006_Common"] } });
  adm.inv.set("Outfit_022_Common", 1); adm.worn.Outfit = "Outfit_022_Common"; w.clo.run("rec")(adm).owned.push("Outfit_022_Common");
  for (let i = 0; i < 2; i++) { chat(w, adm, "/settest", []); await flush(300); }
  const text = vestSaid(w, adm); yes(/Cape: real Back_006_Common: NATIVE_APPLY_FAILED/.test(text) && /Cape: OK, Back_006_Common worn through Back_003_Common/.test(text), text);
  eq(adm.worn.Back, "Back_003_Common"); eq(adm.ov.Back, "Back_006_Common");
  chat(w, adm, "/settest", ["off"]); await flush(100); eq(wornAll(adm), ["Outfit_022_Common", "", ""]);
});
t("v1.13.0 /settest: pieces missing from the game list, and a piece the admin already owns is kept after off", async () => {
  let x = setup({}); const a = x.w.mkP(8, { name: "AdminM", gender: "male" }); chat(x.w, a, "/settest", []); await flush(60);
  yes(/boys' set/.test(vestSaid(x.w, a)) && /Dress: FAILED, not in the game/.test(vestSaid(x.w, a)) && /0 of 3/.test(vestSaid(x.w, a)), vestSaid(x.w, a));
  x = pinSet(); x.w.clo.run("rec")(x.adm).owned.push(PIN[2]); chat(x.w, x.adm, "/settest", []); await flush(200); chat(x.w, x.adm, "/settest", ["off"]); await flush(100); eq(x.w.C().owned(x.adm), [PIN[2]]);
});
t("v1.13.0 shop: girls can try and buy all three and wear them together, men too (v1.14.0); refused = no money taken", async () => {
  let x = pinSet(); const { open, cli } = x;
  const m = x.w.mkP(10, { name: "M", gender: "male", at: { x: 50, y: 0, z: 95 } }); x.w.bag.run("acct")(m).money = 1000;
  const see = (q) => x.w.clo.run("shopView")(q, "s1").items.map((i) => i.id); eq(see(m), PIN); eq(see(x.g), PIN);
  open(x.g); for (const id of PIN) { cli("pkclo:buy", x.g, { id }); await flush(100); }
  eq(wornAll(x.g), PIN); eq(x.w.C().owned(x.g), PIN); eq(x.w.B().money(x.g), 700);
  open(m); cli("pkclo:buy", m, { id: PIN[0] }); await flush(100); eq(x.w.B().money(m), 900); eq(m.worn.Outfit, PIN[0]);
  const q = x.w.mkP(11, { name: "Q", gender: "female", noNative: [PIN[0]], at: { x: 50, y: 0, z: 95 } }); x.w.bag.run("acct")(q).money = 1000; open(q); cli("pkclo:buy", q, { id: PIN[0] }); await flush(150); eq(x.w.B().money(q), 1000); eq(x.w.C().owned(q), []);
});
t("v1.13.0 someone who already had the game's old pieces keeps wearing them (men too), also after joining again", async () => {
  const { w } = pinSet({ data: { "players.json": { "c:55": { name: "L", owned: [...PIN], trial: null, look: { Outfit: PIN[0], Back: PIN[1], Head: PIN[2] } } } } });
  const a = w.mkP(31, { cid: 55, gender: "male" }); w.fire("Portkey_Clothes", "hmp:character:loaded", { session: { player: a }, character: { id: 55 } }); await flush(200);
  eq(wornAll(a), PIN); await w.clo.run("wear")(a, PIN[0]); eq(a.worn.Outfit, PIN[0]); eq(a.inv.get(PIN[0]), 1);
});
t("v1.13.0 admin: cannot sell before trying on, can after; /clothescheck names every piece", async () => {
  const { w, adm } = pinSet({ lines: {} }); const act = (k, d) => w.page("clothes").act(adm, k, d);
  const r = act("lineSave", { shop: "s1", id: PIN[0], name: "x", price: 5 }); yes(/ลองใส่/.test((r && r.error) || ""), JSON.stringify(r));
  act("tryOn", { id: PIN[0] }); await flush(120); eq(adm.worn.Outfit, PIN[0]); yes(!(act("lineSave", { shop: "s1", id: PIN[0], name: "x", price: 5 }) || {}).error);
  w.fire("Portkey_Clothes", "chatCommand", adm, "/clothescheck", "clothescheck"); yes(/Pinafore set: Dress Outfit_106_Epic ready, wearing ✅ · Cape Back_006_Common not tested, type \/dress2 · Beret/.test(vestSaid(w, adm)), vestSaid(w, adm));
});

// ---------------- v1.16.0 /dress1 /dress2 /dress3 ----------------
const LONGV = "Outfit_054_Common", dressSet = (o = {}) => pinSet({ gear: [...PGEAR, LONGV], ...o });
const OLD = "Outfit_022_Common", wearOld = (w, a) => { a.inv.set(OLD, 1); a.worn.Outfit = OLD; w.clo.run("rec")(a).owned.push(OLD); };
t("v1.16.0 /dress1 → /dress2 → /dress3 → /dress off: each puts the whole set on, nothing left from the one before, old clothes back", async () => {
  const { w, p, adm } = dressSet(); wearOld(w, adm);
  for (const c of ["dress1", "dress2", "dress3", "dress"]) { chat(w, p, "/" + c, []); await flush(); } eq((vestSaid(w, p).match(/admins only/g) || []).length, 4); eq(w.C().owned(p), []);
  chat(w, adm, "/dress1", []); await flush(200); eq(wornAll(adm), [VEST, "", ""]); yes(/dress1: girls' set: summer vest dress[\s\S]*dress1: 1 of 1 worn[\s\S]*\/dress1 off/.test(vestSaid(w, adm)), vestSaid(w, adm));
  chat(w, adm, "/dress2", []); await flush(300); eq(wornAll(adm), PIN); yes(!adm.inv.has(VEST)); yes(/dress2: 3 of 3 worn/.test(vestSaid(w, adm)));
  chat(w, adm, "/dress 3", ["3"]); await flush(200); eq(wornAll(adm), [LONGV, "", ""]); yes(/dress3: girls' set: vest dress, long sleeves, tights[\s\S]*dress3: 1 of 1 worn/.test(vestSaid(w, adm))); eq(w.C().owned(adm), [OLD, LONGV]);
  chat(w, adm, "/dress off", ["off"]); await flush(100); eq(wornAll(adm), [OLD, "", ""]); eq(w.C().owned(adm), [OLD]); yes(!/[^\x20-\x7e\n]/.test(vestSaid(w, adm).replace(/·/g, "")), "no Thai in the game chat");
});
t("v1.16.0 /dress1 through a stand-in, off takes the stand-in out; args missing = read from the message; wrong number = list", async () => {
  const { w, adm } = dressSet({ adm: REFUSE }); wearOld(w, adm);
  chat(w, adm, "/dress1", []); await flush(300); yes(/worn through/.test(vestSaid(w, adm)), vestSaid(w, adm)); eq(adm.ov.Outfit, VEST); const host = adm.worn.Outfit;
  chat(w, adm, "/dress1 off"); await flush(100); eq(adm.worn.Outfit, OLD); yes(!adm.inv.has(host)); yes(!adm.inv.has(VEST));
  for (const m of ["/dress9", "/dress"]) { const n = w.chat.length; chat(w, adm, m); await flush(); yes(/\/dress1 .*\/dress2 .*\/dress3/.test(w.chat[n][1])); } eq(adm.worn.Outfit, OLD);
  chat(w, adm, "/dressup", []); await flush(); eq(adm.worn.Outfit, OLD);
});
t("v1.16.0 long sleeve dress: sold to girls only, tried before selling, a boy who already has it keeps wearing it; /clothescheck shows it", async () => {
  const x = dressSet({ lines: { s1: [{ id: LONGV, name: "long", price: 100, houses: [] }] } }), { w, open, cli } = x;
  const m = w.mkP(10, { name: "M", gender: "male", at: { x: 50, y: 0, z: 95 } }); w.bag.run("acct")(m).money = 1000;
  const see = (q) => w.clo.run("shopView")(q, "s1").items.map((i) => i.id); eq(see(m), []); eq(see(x.g), [LONGV]);
  open(m); cli("pkclo:buy", m, { id: LONGV }); await flush(100); eq(w.B().money(m), 1000); eq(w.C().owned(m), []);
  open(x.g); cli("pkclo:buy", x.g, { id: LONGV }); await flush(150); eq(w.B().money(x.g), 900); eq(x.g.worn.Outfit, LONGV);
  w.clo.run("rec")(m).owned.push(LONGV); await w.clo.run("wear")(m, LONGV); eq(m.worn.Outfit, LONGV);
  w.fire("Portkey_Clothes", "chatCommand", x.adm, "/clothescheck", "clothescheck"); yes(/Long sleeve dress: Outfit_054_Common not tested, type \/dress3/.test(vestSaid(w, x.adm)));
  const b = w.mkP(12, { name: "AdminB", gender: "male" }); w.clo.run("rec")(b); chat(w, b, "/dress3", []); await flush(150); if (/admins only/.test(vestSaid(w, b))) throw new Error("admin expected"); yes(/winter sweater/.test(vestSaid(w, b)), vestSaid(w, b));
});

// ---------------- v1.16.1 ชุดตั้งต้นที่เกมใส่ให้ทีหลัง · จำชุดที่ถอดไว้กับตัวละคร ----------------
t("v1.16.1 F4: the game puts its default outfit on LATE (after the take-off) → still offered back, press = uniform back", async () => {
  const { w, p, cli } = setup({ lines: {} });
  const r = w.clo.run("rec")(p);
  p.inv.set("Outfit_022_Common", 1); p.worn.Outfit = "Outfit_022_Common"; r.owned.push("Outfit_022_Common");
  cli("pkclo:segOff", p, { slot: "Outfit" }); await flush();
  eq(p.worn.Outfit, undefined);
  p.inv.set(DEF, 1); p.worn.Outfit = DEF;   // เกมใส่ชุดตั้งต้นทีหลัง
  cli("pkclo:wheelOpen", p);
  eq([wheelOutfit(p).id, !!wheelOutfit(p).back], ["Outfit_022_Common", true]);
  cli("pkclo:segOff", p, { slot: "Outfit" }); await flush();
  eq(w.clo.run("offOf")(p).Outfit, "Outfit_022_Common", "pressing off again does not forget the uniform");
  cli("pkclo:segOn", p, { slot: "Outfit" }); await flush();
  eq(p.worn.Outfit, "Outfit_022_Common");
  eq(w.clo.run("offOf")(p).Outfit, undefined);
});
t("v1.16.1 the dormitory's basic uniform filled in later also counts as empty", async () => {
  const { w, p, cli } = setup({ lines: {}, base: { M: { Outfit: "Outfit_014_Common" }, F: {} } });
  const r = w.clo.run("rec")(p);
  p.inv.set("Outfit_022_Common", 1); p.worn.Outfit = "Outfit_022_Common"; r.owned.push("Outfit_022_Common");
  cli("pkclo:segOff", p, { slot: "Outfit" }); await flush();
  p.inv.set("Outfit_014_Common", 1); p.worn.Outfit = "Outfit_014_Common";
  cli("pkclo:wheelOpen", p);
  eq([wheelOutfit(p).id, !!wheelOutfit(p).back], ["Outfit_022_Common", true]);
  cli("pkclo:segOn", p, { slot: "Outfit" }); await flush();
  eq(p.worn.Outfit, "Outfit_022_Common");
});
t("v1.16.1 leave the game after taking it off: the character still remembers it, F4 puts it back after rejoining", async () => {
  const { w, p, cli } = setup({ lines: {} });
  const r = w.clo.run("rec")(p);
  p.inv.set("Outfit_022_Common", 1); p.worn.Outfit = "Outfit_022_Common"; r.owned.push("Outfit_022_Common");
  p.inv.set("Neck_005_Common", 1); p.worn.Neck = "Neck_005_Common"; r.owned.push("Neck_005_Common");
  autoDefault(p);
  cli("pkclo:segOff", p, { slot: "Outfit" }); await flush();
  cli("pkclo:segOff", p, { slot: "Neck" }); await flush();
  w.fire("Portkey_Clothes", "playerDisconnect", p);
  yes(w.clo.run("playersData")["c:1002"].off.Outfit === "Outfit_022_Common", "saved with the character");
  load(w, p); await flush(); await flush();
  eq([p.worn.Outfit, p.worn.Neck], [DEF, undefined], "comes back as it was left");
  cli("pkclo:wheelOpen", p);
  eq([wheelOutfit(p).id, !!wheelOutfit(p).back], ["Outfit_022_Common", true]);
  eq(last(p, "pkclo:wheel").slots.find((x) => x.id === "Neck").item.back, true);
  cli("pkclo:segOn", p, { slot: "Outfit" }); await flush();
  cli("pkclo:segOn", p, { slot: "Neck" }); await flush();
  eq([p.worn.Outfit, p.worn.Neck], ["Outfit_022_Common", "Neck_005_Common"]);
  w.fire("Portkey_Clothes", "chatCommand", p, "/clothescheck", "clothescheck");
  const text = w.chat.filter((x) => x[0] === p.id).map((x) => x[1]).join("\n");
  yes(/ถอดค้างไว้รอใส่คืน: ไม่มี/.test(text), text);
});
t("v1.16.1 another character does not get this character's taken-off outfit", async () => {
  const { w, p, cli } = setup({ lines: {} });
  const r = w.clo.run("rec")(p);
  p.inv.set("Outfit_022_Common", 1); p.worn.Outfit = "Outfit_022_Common"; r.owned.push("Outfit_022_Common");
  cli("pkclo:segOff", p, { slot: "Outfit" }); await flush();
  const o = w.mkP(5);
  o.inv.set(DEF, 1); o.worn.Outfit = DEF;
  cli("pkclo:wheelOpen", o);
  eq(last(o, "pkclo:wheel").slots.find((x) => x.id === "Outfit").item.id, DEF);
  cli("pkclo:segOn", o, { slot: "Outfit" }); await flush();
  eq(o.worn.Outfit, DEF);
});
t("v1.16.1 wearing something new in that slot (wardrobe, set) = the old taken-off piece is forgotten", async () => {
  const { w, p, cli } = setup({ data: WARD });
  const r = w.clo.run("rec")(p);
  p.inv.set("Outfit_022_Common", 1); p.worn.Outfit = "Outfit_022_Common"; r.owned.push("Outfit_022_Common");
  p.inv.set(DEF, 1); r.owned.push(DEF);
  autoDefault(p);
  cli("pkclo:segOff", p, { slot: "Outfit" }); await flush();
  eq(w.clo.run("offOf")(p).Outfit, "Outfit_022_Common");
  // ใส่ชุดตั้งต้นเองจากตู้ = เลือกเอง ลืมชุดเก่า วงล้อขึ้นว่าใส่ชุดนี้อยู่
  cli("pkclo:open", p, { id: "w1" });
  cli("pkclo:wear", p, { id: DEF }); await flush();
  eq(w.clo.run("offOf")(p).Outfit, undefined);
  cli("pkclo:closed", p); await flush();
  cli("pkclo:wheelOpen", p);
  eq([wheelOutfit(p).id, !!wheelOutfit(p).back], [DEF, false]);
  // เซต
  p.worn.Outfit = "Outfit_022_Common";
  cli("pkclo:segOff", p, { slot: "Outfit" }); await flush();
  eq(w.clo.run("offOf")(p).Outfit, "Outfit_022_Common");
  w.clo.run("setsData").sx = { owner: "c:1002", name: "X", gear: { Outfit: DEF }, inBag: false };
  await w.clo.run("wearSet")(p, "sx", true);
  eq(w.clo.run("offOf")(p).Outfit, undefined, "set forgets it");
});
t("v1.16.1 sold / lost since: not put back, forgotten", async () => {
  const { w, p, cli } = setup({ lines: {} });
  const r = w.clo.run("rec")(p);
  p.inv.set("Outfit_022_Common", 1); p.worn.Outfit = "Outfit_022_Common"; r.owned.push("Outfit_022_Common");
  autoDefault(p);
  cli("pkclo:segOff", p, { slot: "Outfit" }); await flush();
  r.owned.splice(r.owned.indexOf("Outfit_022_Common"), 1); p.inv.delete("Outfit_022_Common");
  cli("pkclo:wheelOpen", p);
  eq(wheelOutfit(p).id, DEF, "nothing to put back");
  cli("pkclo:segOn", p, { slot: "Outfit" }); await flush();
  eq(p.worn.Outfit, DEF);
});

// v1.18.0 ชุดที่คนอื่นเห็น (look.gear) ต้องตรงกับที่ใส่จริง
function seenSetup(stuck) {
  const x = setup({ lines: {} }), { w, p } = x, ga = () => Object.values(p.worn).map((id) => "GA_" + id.split("_").slice(0, 2).join("_") + "_M");
  for (const id of ["Outfit_014_Common", "Back_003_Common"]) { p.inv.set(id, 1); p.worn[id.split("_")[0]] = id; }
  p.look = { presets: { hairStyle: "H1" }, gear: ga() }; p.getLook = () => p.look; p.ops = [];
  const eqp = p.gear.equip, un = p.gear.unequip, pub = () => { if (!stuck) p.look = { ...p.look, gear: ga() }; };
  p.gear.equip = (id, o, cb) => { p.ops.push("+" + id); eqp(id, o, (e) => { pub(); cb(e); }); };
  p.gear.unequip = (s, cb) => { p.ops.push("-" + s); un(s, (e) => { pub(); cb(e); }); };
  return { ...x, event: async () => { w.fire("Portkey_Clothes", "playerAppearanceChanged", p, p.look); await flush(60); }, diff: () => w.clo.run("shownDiff")(p) };
}
t("v1.18.0 old outfit in the saved look: only that slot is sent again, then stops", async () => {
  const { p, event, diff } = seenSetup();
  await event(); eq(p.ops, [], "same = nothing happens");
  p.look = { ...p.look, gear: ["GA_Outfit_030_M", "GA_Back_003_M_Hufflepuff"] };
  eq(diff(), [{ slot: "Outfit", real: "Outfit_014_Common", seen: "GA_Outfit_030_M" }]);
  await event(); eq(p.ops, ["-Outfit", "+Outfit_014_Common"]); eq(diff(), []); eq([p.worn.Outfit, p.worn.Back], ["Outfit_014_Common", "Back_003_Common"]);
});
t("v1.18.0 others see a hat the player does not wear: one piece moves, outfit kept", async () => {
  const { p, event, diff } = seenSetup();
  p.look = { ...p.look, gear: [...p.look.gear, "GA_Head_010"] }; await event();
  eq(p.ops, ["-Back", "+Back_003_Common"]); eq(diff(), []);
});
t("v1.18.0 game never updates: two tries, no endless undressing", async () => {
  const { p, w, event } = seenSetup(true);
  p.look = { ...p.look, gear: ["GA_Outfit_030", "GA_Back_003"] };
  for (let i = 0; i < 5; i++) await event();
  eq(p.ops.filter((x) => x[0] === "-").length, 2); eq(p.worn.Outfit, "Outfit_014_Common"); yes(w.logs.some((l) => /still differs/.test(l)));
});
t("v1.18.0 not while shopping / before the look is ready / default underwear and glasses are fine", async () => {
  const { p, w, event, diff } = seenSetup(), good = p.look;
  p.look = { presets: {}, gear: [] }; eq(diff(), null); await event(); eq(p.ops, []);
  p.look = { ...good, gear: ["GA_Outfit_030", "GA_Back_003"] };
  w.clo.run("openUi").set(p.id, { mode: "wardrobe" }); await event(); eq(p.ops, []);
  w.clo.client["pkclo:closed"](p, {}); await flush(60); eq(p.ops, ["-Outfit", "+Outfit_014_Common"], "checked again when closed");
  delete p.worn.Outfit; p.look = { ...good, gear: ["GA_Outfit_001", "GA_Back_003", "GA_Face_004"] }; eq(diff(), []);
});
t("v1.18.0 /clothescheck tells if others see the same outfit", async () => {
  const { p, w } = seenSetup(), lines = () => w.clo.run("checkLines")(p).find((l) => l.startsWith("Others see"));
  yes(/same as you wear/.test(lines())); p.look = { ...p.look, gear: ["GA_Outfit_030", "GA_Back_003"] }; yes(/DIFFERENT.*Outfit_014_Common.*GA_Outfit_030/.test(lines()), lines());
});

done();
