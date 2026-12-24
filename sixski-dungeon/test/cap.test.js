// เทสเลเวลตันตามชั้นปี (v1.8.0): node sixski-dungeon/test/cap.test.js
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os"), assert = require("assert");
const SRC = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "duncap-")), resDir = path.join(tmp, "resources", "sixski-dungeon");
fs.mkdirSync(resDir, { recursive: true }); fs.writeFileSync(path.join(resDir, "package.json"), "{}");
let cap = 20, api = null;
const p = { id: 1, accountId: "a1", nickname: "P", emit() {}, sendChat() {}, setHealth() {}, setMaxHealth() {}, health: 100, maxHealth: 100 };
const ctx = { require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"), console: { log() {}, warn() {}, error() {} },
  setInterval: () => 1, clearInterval() {}, setTimeout: () => 0, clearTimeout() {}, Date, Math, JSON,
  Events: { on() {}, onClient() {}, emit() {} }, PlayerManager: { getAll: () => [p] },
  Exports: { get: (r) => (r === "Portkey_Skills" ? { levelCap: () => cap } : null), register: (n, a) => { api = a; }, set() {} } };
vm.runInNewContext(SRC, ctx);
const lv = () => api.expOf(p).lv;
api.addExp(p, 1e7, "t"); assert.strictEqual(lv(), 20); assert.strictEqual(api.expOf(p).max, true);
api.addExp(p, 1e7, "t"); assert.strictEqual(lv(), 20);
cap = 0; assert.strictEqual(api.expOf(p).max, false); assert.strictEqual(api.expOf(p).exp, 0, "ไม่ได้เก็บ EXP ไว้ระหว่างตัน");
api.addExp(p, 1e7, "t"); assert.strictEqual(lv(), 50);
cap = 20; api.addExp(p, 500, "t"); assert.strictEqual(lv(), 50, "คนที่เกินอยู่แล้วไม่โดนลด");
console.log("cap ok");
