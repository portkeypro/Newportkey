// v2.6.0 ช่องลัด: ใส่ของลงช่อง · ส่งข้อมูลให้ HUD (hotView) · คูลดาวน์ของช่องลัด · ตั้งเวลาได้ในเมนูแอดมิน
// รัน: node Portkey_Bag/test/hotbar.test.js
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
const SRC = fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8");
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log("ok  ", name); } catch (e) { fail++; console.log("FAIL", name, "-", e.message); } };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || ""} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`); };

function world() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "baghot-"));
  const resDir = path.join(tmp, "resources", "Portkey_Bag");
  fs.mkdirSync(path.join(resDir, "defaults"), { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  fs.copyFileSync(path.join(ROOT, "defaults", "items.json"), path.join(resDir, "defaults", "items.json"));
  const pages = [], client = {}, sent = [];
  const host = {
    registerPage: (d) => { pages.push(d); return true; }, can: () => true, log: () => {}, notify: () => {}, sidOf: (p) => p.id + 100,
    findPlayer: () => null, outranks: () => true, pageEvent: () => {}, release: () => {}, hold: () => {}, refreshPage: () => {}, registerPerms: () => {}, menuKey: () => "home",
  };
  let now = 1_000_000;
  const FakeDate = class extends Date { static now() { return now; } };
  const ctx = {
    require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"),
    console: { log() {}, warn() {}, error() {} },
    setInterval: () => 0, clearInterval: () => {}, setTimeout: () => 0, clearTimeout: () => {}, Date: FakeDate, Math, JSON,
    Events: { on: () => {}, onClient: (n, f) => { client[n] = f; }, emit: () => {} },
    Exports: { get: (r) => { if (r === "Portkey_Skills" && ctx.__skills) return ctx.__skills; if (r !== "sixski-admin") throw new Error("no " + r); return host; }, register: (n, v) => { ctx.__api = v; }, set: () => {} },
    PlayerManager: { getAll: () => [me] },
    Character: { create: () => ({ setVirtualWorld() {} }), destroy: () => {}, isAllowed: () => true },
  };
  const me = { id: 1, nickname: "Luna", accountId: "acc1", health: 500, maxHealth: 1000, location: () => ({ x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland" }),
    emit: (ev, d) => sent.push([ev, typeof d === "string" ? JSON.parse(d) : d]), sendChat: (m) => sent.push(["chat", m]), setHealth(h) { this.health = h; }, clearProp() {} };
  vm.runInNewContext(SRC, ctx, { filename: "main.js" });
  vm.runInContext("startUp()", ctx);
  const api = ctx.__api;
  const healer = api.registerItem("hot_potion", { label: "ยาเลือด", icon: "🧪", image: "img/items/potion.png", category: "other" });
  vm.runInContext(`catalog.hot_potion.cmds = [{ id: "use", name: "ใช้", effects: [{ type: "heal", amount: 100 }], consume: 1, cooldown: 0, closeBag: false }];`, ctx);
  return { me, api, client, sent, ctx, healer, page: pages[0], tick: (ms) => { now += ms; }, run: (c) => vm.runInContext(c, ctx) };
}

t("ใส่ของลงช่องลัด แล้ว hotView ส่งรูป จำนวน ปุ่ม", () => {
  const w = world();
  w.api.give(w.me, "hot_potion", 3);
  w.client["pkbag:hot"](w.me, { itemId: "hot_potion", slot: 1 });
  const v = w.api.hotView(w.me);
  eq(v.length, 5);
  eq(v[0], { slot: 0, key: "ctrl+1", itemId: null });
  eq([v[1].itemId, v[1].label, v[1].icon, v[1].count, v[1].key], ["hot_potion", "ยาเลือด", "🧪", 3, "ctrl+2"]);
  eq(v[1].image, "fw://resources/Portkey_Bag/ui/img/items/potion.png", "รูปในกระเป๋า → ที่อยู่เต็มให้ HUD");
  eq([v[1].cdLeft, v[1].cdTotal], [0, 0]);
});
t("กดช่องลัด: ใช้ได้ ลด 1 ชิ้น แล้วรอ 3 วินาทีก่อนกดได้อีก", () => {
  const w = world();
  w.api.give(w.me, "hot_potion", 3);
  w.client["pkbag:hot"](w.me, { itemId: "hot_potion", slot: 0 });
  w.client["pkbag:useHot"](w.me, { slot: 0 });
  eq(w.api.count(w.me, "hot_potion"), 2);
  eq(w.me.health, 600, "ฮีล");
  const v = w.api.hotView(w.me)[0];
  eq([v.cdLeft, v.cdTotal], [3000, 3000]);
  w.client["pkbag:useHot"](w.me, { slot: 0 });
  eq(w.api.count(w.me, "hot_potion"), 2, "ยังไม่ครบเวลา ไม่ใช้ซ้ำ");
  w.tick(3001);
  w.client["pkbag:useHot"](w.me, { slot: 0 });
  eq(w.api.count(w.me, "hot_potion"), 1, "ครบเวลาแล้วใช้ได้");
});
t("v2.12.0 Talent Wiggenweld Potency: ไอเท็มเพิ่มเลือดแรงขึ้น 50%", () => {
  const w = world(); w.ctx.__skills = { healBonus: () => 50 };
  w.api.give(w.me, "hot_potion", 1); w.client["pkbag:hot"](w.me, { itemId: "hot_potion", slot: 0 }); w.client["pkbag:useHot"](w.me, { slot: 0 });
  eq(w.me.health, 650);
});
t("v2.12.1 api.use: ระบบอื่นสั่งใช้ไอเทมแทนผู้เล่น · ของหมด = false", () => {
  const w = world();
  w.api.give(w.me, "hot_potion", 1);
  eq(w.api.use(w.me, "hot_potion"), true);
  eq(w.api.count(w.me, "hot_potion"), 0, "หักของเหมือนกดใช้เอง");
  eq(w.api.use(w.me, "hot_potion"), false, "ไม่มีของ = false");
  eq(w.api.use(w.me, "nope"), false, "ไม่มีไอเทมนี้ = false");
});
t("ใช้ไม่สำเร็จ (ของหมด / ช่องว่าง) ไม่เริ่มคูลดาวน์", () => {
  const w = world();
  w.client["pkbag:useHot"](w.me, { slot: 2 });
  eq(w.api.hotView(w.me)[2].cdLeft, undefined, "ช่องว่าง");
  w.api.give(w.me, "hot_potion", 1);
  w.client["pkbag:hot"](w.me, { itemId: "hot_potion", slot: 2 });
  w.run(`catalog.hot_potion.cmds[0].effects = [{ type: "money", amount: -999999 }];`);
  w.client["pkbag:useHot"](w.me, { slot: 2 });
  eq(w.api.hotView(w.me)[2].cdLeft, 0, "เงินไม่พอ = ไม่ได้ใช้ ไม่นับคูลดาวน์");
});
t("แอดมินตั้งเวลาช่องลัดได้ (0 = ไม่รอ) · ค่าเริ่ม 3", () => {
  const w = world();
  eq(w.run("settings.hotCd"), 3);
  const r = w.page.act(w.me, "settingsSave", { ...w.run("JSON.parse(JSON.stringify(settings))"), hotCd: 0 });
  eq(w.run("settings.hotCd"), 0, JSON.stringify(r));
  w.api.give(w.me, "hot_potion", 2);
  w.client["pkbag:hot"](w.me, { itemId: "hot_potion", slot: 0 });
  w.client["pkbag:useHot"](w.me, { slot: 0 });
  w.client["pkbag:useHot"](w.me, { slot: 0 });
  eq(w.api.count(w.me, "hot_potion"), 0, "กดติดกันได้");
});
t("คูลดาวน์ของไอเทมเองนานกว่า → HUD แสดงเวลาของไอเทม", () => {
  const w = world();
  w.run(`catalog.hot_potion.cmds[0].cooldown = 10;`);
  w.api.give(w.me, "hot_potion", 2);
  w.client["pkbag:hot"](w.me, { itemId: "hot_potion", slot: 4 });
  w.client["pkbag:useHot"](w.me, { slot: 4 });
  const v = w.api.hotView(w.me)[4];
  eq([v.cdLeft, v.cdTotal], [10000, 10000]);
});
t("v2.6.1 ปุ่มเริ่มต้น Ctrl+1-5 · เซิร์ฟที่ใช้ numpad ค่าเริ่มเดิมเปลี่ยนให้ครั้งเดียว · ที่ตั้งเองไม่แตะ · บันทึก ctrl+1 ได้", () => {
  const w = world();
  eq(w.run("settings.keys.hot"), ["ctrl+1", "ctrl+2", "ctrl+3", "ctrl+4", "ctrl+5"]);
  w.page.act(w.me, "settingsSave", { ...w.run("JSON.parse(JSON.stringify(settings))"), keys: { bag: "f5", hot: ["shift+1", "Ctrl+9", "alt+1", "z", "numpad5"] } });
  eq(w.run("settings.keys.hot"), ["shift+1", "ctrl+9", "ctrl+3", "z", "numpad5"], "alt+1 ไม่รับ คงค่าเดิม");
  const mig = (hot, flag) => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "baghk-")), resDir = path.join(tmp, "resources", "Portkey_Bag"), data = path.join(tmp, "data", "Portkey_Bag");
    fs.mkdirSync(path.join(resDir, "defaults"), { recursive: true }); fs.mkdirSync(data, { recursive: true });
    fs.writeFileSync(path.join(resDir, "package.json"), "{}");
    fs.copyFileSync(path.join(ROOT, "defaults", "items.json"), path.join(resDir, "defaults", "items.json"));
    fs.writeFileSync(path.join(data, "settings.json"), JSON.stringify({ keys: { bag: "f5", hot }, ...(flag ? { hotKeysV261: true } : {}) }));
    const ctx = { require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"), console: { log() {}, warn() {}, error() {} }, setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {}, Date, Math, JSON,
      Events: { on() {}, onClient() {}, emit() {} }, Exports: { get: () => { throw new Error("no"); }, register() {} }, PlayerManager: { getAll: () => [] }, Character: { create: () => ({}), destroy() {} } };
    vm.runInNewContext(SRC, ctx);
    return vm.runInContext("settings.keys.hot", ctx);
  };
  eq(mig(["numpad1", "numpad2", "numpad3", "numpad4", "numpad5"]), ["ctrl+1", "ctrl+2", "ctrl+3", "ctrl+4", "ctrl+5"], "ค่าเริ่มเดิม → Ctrl");
  eq(mig(["z", "x", "c", "v", "b"]), ["z", "x", "c", "v", "b"], "ที่แอดมินตั้งเองไม่แตะ");
  eq(mig(["numpad1", "numpad2", "numpad3", "numpad4", "numpad5"], true), ["numpad1", "numpad2", "numpad3", "numpad4", "numpad5"], "เปลี่ยนแล้วครั้งเดียว แอดมินตั้งกลับ numpad ได้");
});
t("v2.6.1 client: Ctrl+1 ใช้ช่อง 1 · กด 1 เฉยๆ ไม่ใช้ · กด Ctrl ค้าง = เกมไม่เห็นปุ่ม 1-5 · ปล่อยแล้วคืน", () => {
  const binds = [], swallowedNow = new Set(), sent = []; let ctrl = false;
  const ctx = { console: { log() {}, warn() {}, error() {} }, JSON, Math, Date, setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {},
    Key: { bind: (k, st, h) => binds.push([k, typeof st === "function" ? "down" : st, typeof st === "function" ? st : h]), unbind() {}, isDown: (k) => (k === "ctrl" ? ctrl : false) },
    Game: { setKeySwallowed: (k, on) => (on ? swallowedNow.add(k) : swallowedNow.delete(k)), notify() {} },
    Events: { on() {}, emitServer: (n, d) => sent.push([n, d]) }, Web: {}, Camera: {}, LocalPlayer: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "client", "main.js"), "utf8"), ctx);
  const press = (k, st = "down") => binds.filter((b) => b[0] === k && (b[1] === st || b[1] === "both")).forEach((b) => b[2](k, st));
  press("1"); eq(sent.filter((x) => x[0] === "pkbag:useHot"), [], "1 เฉยๆ");
  ctrl = true; press("ctrl", "down");
  eq([...swallowedNow].sort(), ["1", "2", "3", "4", "5"]);
  press("3"); eq(sent.filter((x) => x[0] === "pkbag:useHot"), [["pkbag:useHot", { slot: 2 }]]);
  ctrl = false; press("ctrl", "up");
  eq([...swallowedNow], [], "ปล่อย Ctrl คืนปุ่มให้เกม");
});
t("v2.8.1 ปุ่มที่ใช้ไม่ได้ คงค่าเดิมแต่แจ้งว่าช่องไหน · ค่าที่ใช้ได้บันทึกปกติ", () => {
  const w = world();
  const base = w.run("JSON.parse(JSON.stringify(settings))");
  const r = w.page.act(w.me, "settingsSave", { ...base, keys: { bag: "f5", hot: ["ุ", "7", "8", "9", "0"] } });
  eq(w.run("settings.keys.hot"), ["ctrl+1", "7", "8", "9", "0"]);
  eq(typeof (r && r.error), "string", "แจ้งเป็น error");
  eq(/ช่อง 1/.test(r.error) && !/ช่อง 2/.test(r.error), true, r && r.error);
  const ok = w.page.act(w.me, "settingsSave", { ...base, keys: { bag: "f5", hot: ["6", "7", "8", "9", "0"] } });
  eq(ok, "บันทึกตั้งค่ากระเป๋าแล้ว");
  eq(w.run("settings.keys.hot"), ["6", "7", "8", "9", "0"]);
  const same = w.page.act(w.me, "settingsSave", { ...base, keys: { bag: "f5", hot: ["6", "7", "8", "9", "0"] } });
  eq(same, "บันทึกตั้งค่ากระเป๋าแล้ว", "ไม่ได้แก้ปุ่ม ไม่เตือน");
});
console.log(`${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
