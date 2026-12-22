// เทส v1.4.0: ป้ายกดเปิดร้านเป็นกระดาษกลางล่างจอ (ปุ่ม E + ชื่อร้าน) · node Portkey_Shop/test/prompt.test.js
const vm = require("vm"), fs = require("fs"), path = require("path");
const SHOP = path.join(__dirname, "..");
let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info || ""); } };
const h = {}, webOn = {}, webEmits = [], timers = []; let pos = { x: 5000, y: 0, z: 0 };
const ctx = {
  console: { log() {}, warn() {}, error() {} }, JSON, Math, Date, String, Number, Object, setInterval: (f) => { timers.push(f); return timers.length; }, clearInterval() {}, setTimeout: () => 0, clearTimeout() {},
  Events: { on: (n, f) => { h[n] = f; }, emit() {}, emitServer() {} },
  Web: { createView: () => 7, emit: (id, n, d) => webEmits.push([n, d]), on: (id, n, f) => { webOn[n] = f; }, destroyView() {}, getScreenSize: () => ({ width: 1920, height: 1080 }) },
  Key: { bind() {}, unbind() {} }, Camera: { capture: () => null }, LocalPlayer: { getPosition: () => pos }, Game: { notify() {} },
};
vm.runInNewContext(fs.readFileSync(path.join(SHOP, "client", "main.js"), "utf8"), ctx);
h["pkshop:me"](JSON.stringify({ key: "e", shopRangeCm: 400, shops: [{ id: "w1", name: "ร้านไม้กายสิทธิ์", x: 0, y: 0, z: 0, sign: null }, { id: "s2", name: "ร้านขนม", x: 2000, y: 0, z: 0 }] }));
webOn["signs:ready"]();
const frame = () => timers.forEach((f) => f());
const prompts = () => webEmits.filter(([n]) => n === "signs:prompt").map(([, d]) => d);
frame();
ok("far from shops = no paper", prompts().pop().name === "", JSON.stringify(prompts()));
pos = { x: 150, y: 0, z: 0 }; frame();
ok("near = paper with E + shop name", JSON.stringify(prompts().pop()) === JSON.stringify({ key: "e", name: "ร้านไม้กายสิทธิ์" }), JSON.stringify(prompts()));
const n = prompts().length; frame(); frame();
ok("sends only when it changes", prompts().length === n);
pos = { x: 1900, y: 0, z: 0 }; frame();
ok("nearest shop name follows", prompts().pop().name === "ร้านขนม");
h["portkey:adminOpen"](true); frame();
ok("other window open = hidden", prompts().pop().name === "");
h["portkey:adminOpen"](false); frame();
ok("back again", prompts().pop().name === "ร้านขนม");
const html = fs.readFileSync(path.join(SHOP, "ui", "signs.html"), "utf8");
ok("signs.html has the paper prompt", /id="prompt"/.test(html) && /parchment\.webp/.test(html) && /\.slot \.pk-sub \{ display: none/.test(html));
ok("paper + font files shipped", fs.existsSync(path.join(SHOP, "ui", "img", "parchment.webp")) && fs.existsSync(path.join(SHOP, "ui", "fonts", "Pridi-SemiBold.ttf")));
console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
