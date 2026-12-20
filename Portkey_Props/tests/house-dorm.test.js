// v1.6.17 มี Portkey_Dormitory = Props ไม่ตั้งบ้านเก่าจากไฟล์ของตัวเองทับ · Dormitory ล้างผลแล้วลบบ้านใน Props ได้
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");

const RES_SRC = path.join(__dirname, "..");
function loadServer(opts = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "pkprops-h-"));
  const res = path.join(root, "resources", "Portkey_Props");
  fs.mkdirSync(res, { recursive: true });
  fs.cpSync(path.join(RES_SRC, "package.json"), path.join(res, "package.json"));
  fs.cpSync(path.join(RES_SRC, "server"), path.join(res, "server"), { recursive: true });
  const data = path.join(root, "data", "Portkey_Props");
  fs.mkdirSync(data, { recursive: true });
  fs.writeFileSync(path.join(data, "houses.json"), JSON.stringify({ byAcc: opts.houses || {} }));
  const handlers = { on: {}, onClient: {} };
  const exported = {};
  const ctx = {
    require, process, Buffer, URL,
    console: { log() {}, warn() {}, error() {} },
    __dirname: path.join(res, "server"),
    setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
    Events: { on: (n, f) => { (handlers.on[n] ||= []).push(f); }, onClient: (n, f) => { handlers.onClient[n] = f; }, emit() {} },
    Exports: { get: (r) => (r === "Portkey_Dormitory" && opts.dorm ? {} : null), register: (n, v) => { exported[n] = v; } },
    PlayerManager: { getAll: () => opts.players || [] },
    WorldObject: { create: () => ({ destroy() {} }) },
    Chat: { sendToPlayer() {} },
  };
  vm.createContext(ctx);
  const file = path.join(res, "server", "main.js");
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
  (handlers.on.resourceStart || []).forEach((f) => f("Portkey_Props"));
  return { handlers, exported, data };
}
const player = () => ({ id: 1, nickname: "anna", accountId: "acc1", house: "Slytherin", emit() {} });
const OLD = { acc1: { house: "Gryffindor", name: "anna", at: 1, by: "test" } };

test("มี Dormitory: Props เริ่มใหม่แล้วไม่ตั้งบ้านเก่าทับ", () => {
  const sv = loadServer({ dorm: true, houses: OLD });
  const p = player();
  sv.handlers.onClient["pkprops:hello"](p, "{}");
  sv.handlers.onClient["pkprops:ritesHello"](p, "{}");
  assert.equal(p.house, "Slytherin");
});

test("ไม่มี Dormitory: Props ยังตั้งบ้านจากไฟล์ของตัวเองเหมือนเดิม", () => {
  const sv = loadServer({ dorm: false, houses: OLD });
  const p = player();
  sv.handlers.onClient["pkprops:hello"](p, "{}");
  assert.equal(p.house, "Gryffindor");
});

test("clearHouse: ลบบ้านที่ Props จดไว้ (ด้วยรหัสบัญชีหรือตัวผู้เล่น)", () => {
  const sv = loadServer({ dorm: true, houses: { ...OLD, acc2: { house: "Ravenclaw", name: "ben" } } });
  const api = sv.exported.api;
  assert.equal(api.houseOf(player()), "Gryffindor");
  assert.equal(api.clearHouse("acc1"), true);
  assert.equal(api.houseOf(player()), "");
  assert.equal(api.clearHouse("acc1"), false);
  assert.equal(api.clearHouse({ accountId: "acc2" }), true);
  assert.equal(api.houseOf({ accountId: "acc2" }), "");
});
