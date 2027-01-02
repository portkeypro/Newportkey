// v2.5.2 แอดมินให้เงิน / ไอเท็มตัวเองจากหน้า ADMIN › ผู้เล่น ได้ (เดิมขึ้น "จัดการคนที่ยศเท่าหรือสูงกว่าคุณไม่ได้")
// สาเหตุ: เซิร์ฟคืนตัวแปรผู้เล่นตัวใหม่ทุกครั้ง (findPlayer / getAll) เลยเทียบด้วย === ไม่ได้
// รัน: node Portkey_Bag/test/self-give.test.js
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
const SRC = fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8");
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log("ok  ", name); } catch (e) { fail++; console.log("FAIL", name, "-", e.message); } };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || ""} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`); };

let PEER = false;
function world() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bagself-"));
  const resDir = path.join(tmp, "resources", "Portkey_Bag");
  fs.mkdirSync(path.join(resDir, "defaults"), { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  fs.copyFileSync(path.join(ROOT, "defaults", "items.json"), path.join(resDir, "defaults", "items.json"));
  const base = [], pages = [];
  // แบบเซิร์ฟจริง: ทุกครั้งที่ขอผู้เล่น ได้ตัวแปรใหม่ (id เดิม)
  const copy = (p) => (p ? { ...p } : null);
  const host = {
    registerPage: (d) => { pages.push(d); return true; }, can: () => true, log: () => {}, notify: () => {}, sidOf: (p) => p.id + 100,
    findPlayer: (sid) => copy(base.find((p) => p.id + 100 === Number(sid))),
    ...(PEER ? { notAbove: (a, b) => a.rank >= b.rank } : {}),
    outranks: (a, b) => a.rank > b.rank,   // ยศเท่ากัน (รวมตัวเอง) = ไม่ผ่าน
    pageEvent: () => {}, release: () => {}, hold: () => {}, refreshPage: () => {}, registerPerms: () => {}, menuKey: () => "home",
  };
  const ctx = {
    require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"),
    console: { log() {}, warn() {}, error() {} },
    setInterval: () => 0, clearInterval: () => {}, setTimeout: (f) => { f(); return 0; }, clearTimeout: () => {}, Date, Math, JSON,
    Events: { on: () => {}, onClient: () => {}, emit: () => {} },
    Exports: { get: (r) => { if (r !== "sixski-admin") throw new Error("no " + r); return host; }, register: (n, v) => { ctx.__api = v; }, set: () => {} },
    PlayerManager: { getAll: () => base.map(copy) },
    Character: { create: () => ({ setVirtualWorld() {} }), destroy: () => {}, isAllowed: () => true },
  };
  vm.runInNewContext(SRC, ctx, { filename: "main.js" });
  vm.runInContext("startUp()", ctx);
  const mkP = (id, rank) => { const p = { id, rank, nickname: "P" + id, accountId: "acc" + id, location: () => ({ x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland" }), emit() {}, sendChat() {}, clearProp() {} }; base.push(p); return p; };
  const act = (actor, type, data) => pages[0].act(copy(actor), type, data);
  return { mkP, act, api: () => ctx.__api };
}

t("ให้เงินตัวเองได้ แม้ตัวแปรผู้เล่นเป็นคนละตัว", () => {
  const w = world(); const me = w.mkP(1, 5);
  const before = w.api().money(me);
  const r = w.act(me, "money", { sid: 101, cur: "s", amount: 500 });
  eq(r && r.error, undefined, "ต้องไม่ error");
  eq(w.api().money(me) - before, 500);
  eq(w.act(me, "money", { sid: 101, cur: "g", amount: 3 }) && undefined, undefined);
  eq(w.api().galleon(me), 3, "เกลเลียน");
});
t("ให้ไอเท็มตัวเองได้", () => {
  const w = world(); const me = w.mkP(1, 5);
  const r = w.act(me, "item", { sid: 101, itemId: "water", qty: 2 });
  eq(r && r.error, undefined, "ต้องไม่ error");
  eq(w.api().count(me, "water"), 2);
});
t("ยศเท่ากันให้กันได้ ยศสูงกว่าไม่ได้ (sixski-admin 1.38.0)", () => {
  PEER = true; const w = world(); PEER = false; const me = w.mkP(1, 5), eqp = w.mkP(2, 5); w.mkP(3, 9);
  const r = w.act(me, "item", { sid: 102, itemId: "water", qty: 1 }); eq(r && r.error, undefined); eq(w.api().count(eqp, "water"), 1);
  eq(w.act(me, "money", { sid: 103, cur: "s", amount: 10 }), { error: "จัดการคนที่ยศสูงกว่าคุณไม่ได้" });
});
t("เมนูแอดมินรุ่นเก่า: ยังให้คนที่ยศเท่ากันไม่ได้", () => {
  const w = world(); const me = w.mkP(1, 5); w.mkP(2, 5);
  eq(w.act(me, "money", { sid: 102, cur: "s", amount: 10 }), { error: "จัดการคนที่ยศสูงกว่าคุณไม่ได้" });
});
t("ให้คนยศต่ำกว่าได้", () => {
  const w = world(); const me = w.mkP(1, 5); const low = w.mkP(2, 1);
  const r = w.act(me, "item", { sid: 102, itemId: "water", qty: 1 });
  eq(r && r.error, undefined); eq(w.api().count(low, "water"), 1);
});
console.log(`${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
