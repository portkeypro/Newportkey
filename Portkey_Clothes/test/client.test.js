// เทสฝั่งผู้เล่น Portkey_Clothes v1.1.0: node Portkey_Clothes/test/client.test.js
// F ที่ตู้ = เปิด · หน้าต่างร้าน/ตู้บอก resource อื่นว่าเปิดอยู่ (กระเป๋าไม่ซ้อน) · F4 วงล้อ · โหมดลองชุดของแอดมิน
const vm = require("vm"), fs = require("fs"), path = require("path");
const DIR = path.join(__dirname, "..");
let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info || ""); } };

const h = {}, keys = {}, sent = [], views = [], webOn = {}, webEmits = [], local = [], cams = [], timers = [];
let pos = { x: 5000, y: 0, z: 95 };
const ctx = {
  console: { log() {}, warn() {}, error() {} }, JSON, Math, Date, Number, String, Object, Array, Promise,
  setInterval: (f) => { timers.push(f); return timers.length; }, clearInterval() {}, setTimeout: (f) => { f(); return 0; }, clearTimeout() {},
  Events: { on: (n, f) => { (h[n] = h[n] || []).push(f); }, emit: (n, d) => { local.push([n, d]); (h[n] || []).forEach((f) => f(d)); }, emitServer: (n, d) => sent.push([n, d]) },
  Web: { createView: (url, o) => { views.push([url, o]); return views.length; }, emit: (id, n, d) => webEmits.push([id, n, d]), on: (id, n, f) => { webOn[`${id}:${n}`] = f; }, destroyView() {}, getScreenSize: () => ({ width: 1920, height: 1080 }) },
  Key: { bind: (k, f) => { keys[k] = f; }, unbind: (k) => { delete keys[k]; }, isDown: () => false },
  LocalPlayer: { getPosition: () => pos, getRotation: () => ({ yaw: 0 }), anchor: () => true, releaseAnchor() {}, stopPlayerInput() {}, restorePlayerInput() {} },
  Creator: { active: false, patches: [], schema: { categories: { hairStyle: { options: ["a", "b"] } } },
    begin() { this.active = true; return true; }, isActive() { return this.active; }, cancel() { this.active = false; this.cancelled = (this.cancelled || 0) + 1; },
    getSchema() { return this.schema; }, applyPatch(p) { this.patches.push(p); return 1; } },
  CreatorPreview: { setCamera: (c) => { cams.push(["set", c]); return true; }, restoreCamera: () => cams.push(["restore"]) },
  Game: { notify() {}, lockControls() {} },
};
vm.runInNewContext(fs.readFileSync(path.join(DIR, "client", "main.js"), "utf8"), ctx);
const fire = (n, d) => (h[n] || []).forEach((f) => f(typeof d === "string" ? d : JSON.stringify(d)));
const tick = () => timers.forEach((f) => { try { f(); } catch { /* บาง timer ต้องมีหน้าต่าง */ } });

ok("says hello to the server on start", sent.some((x) => x[0] === "pkclo:hello"));
fire("pkclo:me", { keys: { use: "f", wheel: "f4" }, rangeCm: 200, points: [{ id: "w1", kind: "wardrobe", name: "ตู้", x: 0, y: 0, z: 0, r: 200 }] });
ok("binds F and F4", !!keys.f && !!keys.f4, Object.keys(keys).join(","));
tick(); keys.f();
ok("F far from the wardrobe does nothing", !sent.some((x) => x[0] === "pkclo:open"));
pos = { x: 50, y: 0, z: 95 }; tick(); keys.f();
ok("F near the wardrobe asks the server to open it", JSON.stringify(sent[sent.length - 1]) === JSON.stringify(["pkclo:open", { id: "w1" }]), JSON.stringify(sent));

// หน้าร้านชุด (มาจาก NPC ของ Portkey_Shop) = หน้าต่าง wardrobe.html
fire("pkclo:ui", { mode: "shop", title: "ร้านชุด", items: [] });
const v = views.find((x) => /wardrobe\.html$/.test(x[0]));
ok("shop window opens Portkey_Clothes/ui/wardrobe.html", v && v[0] === "fw://resources/Portkey_Clothes/ui/wardrobe.html", JSON.stringify(views));
ok("tells others a window is open (uiOpen + shopOpen → bag stays closed)", local.some((x) => x[0] === "portkey:uiOpen" && x[1] === true) && local.some((x) => x[0] === "portkey:shopOpen" && x[1] === true));
const vid = views.indexOf(v) + 1;
webOn[`${vid}:pk:camera`]({ dist: 300, height: 60 });
ok("camera moves to show the whole body", cams.some((x) => x[0] === "set"));
webOn[`${vid}:pk:try`](JSON.stringify({ id: "Outfit_014_Common" }));
webOn[`${vid}:pk:buy`]({ id: "Outfit_014_Common" });
ok("try / buy go to the server", JSON.stringify(sent.slice(-2)) === JSON.stringify([["pkclo:try", { id: "Outfit_014_Common" }], ["pkclo:buy", { id: "Outfit_014_Common" }]]), JSON.stringify(sent.slice(-2)));
const n = sent.length; keys.f();
ok("F does nothing while the window is open", sent.length === n);
keys.f4();
ok("F4 does nothing while the shop is open", sent.length === n);
webOn[`${vid}:pk:close`]();
ok("closing tells the server + others", sent[sent.length - 1][0] === "pkclo:closed" && local.some((x) => x[0] === "portkey:shopOpen" && x[1] === false));
ok("camera back after closing", cams[cams.length - 1][0] === "restore");

// วงล้อ F4
keys.f4();
ok("F4 asks the server for the wheel", sent[sent.length - 1][0] === "pkclo:wheelOpen");
fire("pkclo:wheel", { slots: [] });
const wv = views.find((x) => /wheel\.html$/.test(x[0]));
ok("wheel window opens", !!wv);
const wid = views.indexOf(wv) + 1;
webOn[`${wid}:pk:off`]({ slot: "Head" });
ok("wheel click = take off (pkclo:off)", JSON.stringify(sent[sent.length - 1]) === JSON.stringify(["pkclo:off", { slot: "Head" }]));
const m = sent.length; keys.f4();
ok("F4 again closes the wheel (no server call)", sent.length === m);

// อีก resource เปิดหน้าต่าง → F ไม่เปิดตู้
fire("portkey:uiOpen", "true");
const k = sent.length; tick(); keys.f();
ok("F blocked while another window is open", sent.length === k);
fire("portkey:uiOpen", "false"); tick(); keys.f();
ok("F works again after that window closes", sent[sent.length - 1][0] === "pkclo:open");
fire("pkclo:closed", {});

// โหมดลองชุดของแอดมิน
const c0 = cams.length;
fire("pkclo:fit", { on: true });
ok("admin fit mode moves the camera", cams.slice(c0).some((x) => x[0] === "set"));
const f = sent.length; tick(); keys.f();
ok("F blocked during admin fit mode", sent.length === f);
fire("portkey:uiOpen", "false");
ok("closing the ADMIN menu ends fit mode (pkclo:fitEnd)", sent[sent.length - 1][0] === "pkclo:fitEnd" && cams[cams.length - 1][0] === "restore");
fire("pkclo:fit", { on: true }); fire("pkclo:fit", { on: false });
ok("fit off from the page also ends it", sent[sent.length - 1][0] === "pkclo:fitEnd");

// v1.1.0 👦/👧 สลับเพศชั่วคราวตอนลองชุด
const C = ctx.Creator;
fire("pkclo:fit", { gender: "F", real: "M" });
ok("no gender option in the game → tells the server it cannot swap", JSON.stringify(sent[sent.length - 1]) === JSON.stringify(["pkclo:fitGender", { g: "F", ok: false }]), JSON.stringify(sent[sent.length - 1]));
C.schema = { categories: { hairStyle: { options: ["a", "b"] }, bodyType: { options: ["Male", "Female"] } } };
fire("pkclo:fit", { gender: "F", real: "M" });
ok("gender option found → swaps to Female", JSON.stringify(C.patches[C.patches.length - 1]) === JSON.stringify({ bodyType: "Female" }) && sent[sent.length - 1][1].ok === true, JSON.stringify(C.patches));
fire("pkclo:fit", { gender: "M", real: "M" });
ok("back to Male (not 'Female' which contains 'male')", JSON.stringify(C.patches[C.patches.length - 1]) === JSON.stringify({ bodyType: "Male" }));
const cc = C.cancelled || 0;
fire("pkclo:fit", { on: false });
ok("fit off cancels the look editing (real body back)", (C.cancelled || 0) === cc + 1 && sent[sent.length - 1][0] === "pkclo:fitEnd");

// v1.2.1 /barbercheck: อ่านหมวดหน้าตาส่งให้เซิร์ฟ
C.schema = { categories: { hairStyle: { options: ["a", "b"] }, lipColour: { options: ["Blood Moon", "Rose", "Plum", "Nude"] } } };
C.active = false;
fire("pkclo:schemaDump", {});
let sd = sent[sent.length - 1];
ok("schemaDump replies with every category + option count + 3 samples", sd[0] === "pkclo:schema" && sd[1].how === "direct" && JSON.stringify(sd[1].cats) === JSON.stringify([{ k: "hairStyle", n: 2, s: ["a", "b"] }, { k: "lipColour", n: 4, s: ["Blood Moon", "Rose", "Plum"] }]), JSON.stringify(sd));
// อ่านตรงๆ ไม่ได้ → เปิดโหมดแต่งหน้าชั่วคราว อ่านแล้วยกเลิก
const realGet = C.getSchema;
C.getSchema = function () { return this.active ? { categories: { lipColour: { options: ["x"] } } } : null; };
const cz = C.cancelled || 0;
fire("pkclo:schemaDump", {});
sd = sent[sent.length - 1];
ok("no schema outside a session → begin, read, cancel", sd[1].how === "session" && sd[1].cats[0].k === "lipColour" && (C.cancelled || 0) === cz + 1 && !C.active, JSON.stringify(sd));
C.active = true; C.getSchema = () => null;
fire("pkclo:schemaDump", {});
ok("another look window open → busy (does not touch it)", sent[sent.length - 1][1].err === "busy" && C.active === true);
C.active = false; C.getSchema = realGet;

// v1.3.0 ร้านตัดผมแบบหน้าสร้างตัวละคร: แท็บแต่งหน้า = สีผิว → สีผิวมอด → สีแก้ม → กระ / ไฝ → รอย
C.getCapabilities = () => ({ session: true, schema: true, state: true, patch: true });
C.getState = () => ({ selections: { skin: "s30" } });
C.schema = { categories: { hairStyle: { options: ["a", "b"] }, skin: { options: Array.from({ length: 47 }, (_, i) => "s" + i) }, marking1: { options: ["m0", "m1"] }, marking0: { options: ["f0"] }, marking2: { options: ["r0"] }, marking3: { options: ["x"] } } };
C.active = false;
fire("pkclo:barber", { id: "b1", title: "ร้านตัดผม", seat: { x: 0, y: 0, z: 0, yaw: 0 } });
const bid = views.length;
if (webOn[`${bid}:pk:ready`]) webOn[`${bid}:pk:ready`]("{}");
const bd = [...webEmits].reverse().find((x) => x[0] === bid && x[1] === "pk:data");
const mk = bd && bd[2].tabs.find((t) => t.id === "makeup");
ok("barber makeup tab: skin / mod skin / cheek / freckles / marks (no marking3)", mk && JSON.stringify(mk.sections.map((x) => x.th)) === JSON.stringify(["สีผิว", "สีผิวมอด", "สีแก้ม", "กระ / ไฝ", "รอย / ลวดลายบนหน้า"]), JSON.stringify(mk && mk.sections.map((x) => x.th)));
ok("skin split at 24: base to 23, mod from 24, same index", mk && mk.sections[0].to === 23 && mk.sections[1].from === 24 && mk.sections[1].index === 30 && mk.sections[1].key === "skin");
if (webOn[`${bid}:pk:opt`]) webOn[`${bid}:pk:opt`](JSON.stringify({ key: "skin", index: 40 }));
ok("picking mod skin 41 patches skin", JSON.stringify(C.patches[C.patches.length - 1]) === JSON.stringify({ skin: "s40" }), JSON.stringify(C.patches[C.patches.length - 1]));

// v1.10.0 ค่าตัดผม: รอเซิร์ฟเก็บเงินก่อนค่อยใช้หน้าตาใหม่
ctx.setTimeout = () => 0;   // จากนี้เวลาไม่เดินเอง = เซิร์ฟยังไม่ตอบ
ok("price goes to the page", bd[2].price === 0);
const saves = () => sent.filter((x) => x[0] === "pkclo:barberSave").length, s0 = saves(); let commits = 0; C.commit = () => { commits++; C.active = false; };
webOn[`${bid}:pk:save`]("{}"); webOn[`${bid}:pk:save`]("{}");
ok("save asks the server once and waits", saves() === s0 + 1 && commits === 0);
webOn[`${bid}:pk:close`]("{}"); ok("cannot close while waiting for payment", !sent.slice(-1).some((x) => x[0] === "pkclo:closed"));
fire("pkclo:barberOk", { ok: false }); ok("refused: still open, button back", commits === 0 && webEmits.some((x) => x[0] === bid && x[1] === "pk:saveReady"));
webOn[`${bid}:pk:save`]("{}"); fire("pkclo:barberOk", { ok: true }); ok("paid: look committed", commits === 1 && saves() === s0 + 2);
fire("pkclo:barberOk", { ok: true }); ok("late answer after closing asks for a refund", sent[sent.length - 1][0] === "pkclo:barberCancel" && commits === 1);
C.active = false; fire("pkclo:barber", { id: "b1", title: "x", seat: { x: 0, y: 0, z: 0, yaw: 0 }, price: 200, money: 5, currency: "S" });
const b2 = views.length; if (webOn[`${b2}:pk:ready`]) webOn[`${b2}:pk:ready`]("{}"); webOn[`${b2}:pk:save`]("{}");
ok("nothing changed: closes without paying", b2 > bid && saves() === s0 + 2 && commits === 1);

console.log(`${pass}/${pass + fail} passed`); if (fail) process.exit(1);
