// เทสหน้า UI ของ sixski-pets (v1.4.0 รูปสัตว์) · รัน: node sixski-pets/test/ui.test.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");
const UI = path.join(__dirname, "..", "ui");
let pass = 0, fail = 0;
function test(name, fn) { try { fn(); pass++; console.log(`  ✓ ${name}`); } catch (e) { fail++; console.log(`  ✗ ${name}\n    ${e.message}`); } }
const scriptOf = (f) => { const h = fs.readFileSync(path.join(UI, f), "utf8"); return [...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n"); };
const helpers = (src) => { const lines = src.split("\n").filter((l) => /^\s*const (esc|icon) = /.test(l)).join("\n"); const c = {}; vm.createContext(c); vm.runInContext(`${lines}\nthis.esc = esc; this.icon = icon;`, c); return c; };

console.log("sixski-pets ui");
for (const f of ["shop.html", "hud.html", "labels.html"]) test(`${f}: สคริปต์ไม่มี syntax error`, () => { new vm.Script(scriptOf(f), { filename: f }); });
test("admin-page.js: ไม่มี syntax error", () => { new vm.Script(fs.readFileSync(path.join(UI, "admin-page.js"), "utf8")); });
for (const f of ["shop.html", "hud.html"]) {
  test(`${f}: มีรูป = <img> · ไม่มีรูป = อีโมจิ · กันโค้ดแปลก`, () => {
    const { icon } = helpers(scriptOf(f));
    assert.strictEqual(icon({ em: "🦡", img: "fw://resources/sixski-pets/ui/img/pet_niffler.webp" }), '<img class="pi" src="fw://resources/sixski-pets/ui/img/pet_niffler.webp" alt="">');
    assert.strictEqual(icon({ em: "🦡", img: "" }), "🦡");
    assert.strictEqual(icon({ em: "<b>" }), "&lt;b&gt;");
    assert.ok(!icon({ img: '"><script>' }).includes('"><script>'));
  });
}
test("admin-page.js: ใช้ icon() ทุกจุดที่เคยโชว์อีโมจิสัตว์", () => {
  const s = fs.readFileSync(path.join(UI, "admin-page.js"), "utf8");
  assert.ok(!/esc\((r|w|s)\.em\)/.test(s)); assert.strictEqual((s.match(/icon\((r|w|s)\)/g) || []).length, 5);
});
test("shop.html / hud.html: ใช้ icon() แทนอีโมจิสัตว์", () => {
  assert.ok(!/esc\(s\.em\)/.test(scriptOf("shop.html"))); assert.ok(!/esc\(st\.em\)/.test(scriptOf("hud.html")));
});
// v1.5.0
test("hud.html: การ์ดพื้นใส + ปุ่มให้อาหาร/น้ำ ส่ง feed ไปเซิร์ฟ", () => {
  const h = fs.readFileSync(path.join(UI, "hud.html"), "utf8");
  assert.ok(/\.card, \.card\.pet \{ background: transparent;/.test(h));
  assert.ok(h.includes('data-f="food"') && h.includes('data-f="water"'));
  assert.ok(h.includes('send("feed", { kind: f.dataset.f })'));
});
test("hud.html: รูปสัตว์ 56px · ไม่มีไอคอนพืช · หลอดบาง · ไม่มีบรรทัดขายได้ที่ NPC", () => {
  const h = fs.readFileSync(path.join(UI, "hud.html"), "utf8");
  assert.ok(h.includes(".card.pet .ch .ic img.pi { width: 56px; height: 56px; }"));
  assert.ok(!h.includes("🌱 การเจริญเติบโต")); assert.ok(h.includes(".card .bar { height: 5px;"));
  assert.ok(!h.includes("ที่ NPC รับซื้อ</span>"));
});
test("labels.html: ป้ายเขตไม่มีบรรทัดกด F", () => {
  const h = fs.readFileSync(path.join(UI, "labels.html"), "utf8");
  assert.ok(h.includes('.zone .f { display: none !important; }')); assert.ok(h.includes('zone: "📍"'));
});
test("admin-page.js: มีแท็บ 📍 เขตเลี้ยง และปุ่ม เพิ่ม/แก้/ไป/ลบ", () => {
  const s = fs.readFileSync(path.join(UI, "admin-page.js"), "utf8");
  for (const k of ["zoneAdd", "zoneEdit", "zoneGoto", "zoneDel"]) assert.ok(s.includes(`a === "${k}"`), k);
});
// v1.6.0
test("hud.html: ไม่บอกรอบให้อาหารตอนกำลังโต · ปุ่มให้อาหาร/น้ำมีรูป", () => {
  const h = fs.readFileSync(path.join(UI, "hud.html"), "utf8");
  assert.ok(!h.includes("ให้อาหารรอบ ${st.round"), "ลบบรรทัด ให้อาหารรอบ 1 ✓ · รอบ 2 ตอน 50%");
  assert.ok(!h.includes("ปุ่มจะขึ้นตอนถึงรอบ"));
  assert.ok(h.includes("st.foodImg") && h.includes("st.waterImg"));
});
test("shop.html: แถวอาหาร / น้ำ ใช้รูป (ไม่มีรูป = อีโมจิ)", () => {
  assert.ok(scriptOf("shop.html").includes('icon({ img: o.img, em: k === "food" ? "🥕" : "💧" })'));
});
// v1.7.0
function domRun(file) {
  const els = [], listeners = {};
  const mk = () => ({ style: { props: {}, setProperty(k, v) { this.props[k] = v; } }, classList: { toggle() {}, add() {}, remove() {} }, remove() {}, offsetWidth: 10, offsetHeight: 10, innerHTML: "", className: "" });
  const ctx = { window: { innerWidth: 1920, innerHeight: 1080, addEventListener: (n, f) => { listeners[n] = f; } }, document: { body: { appendChild: (e) => els.push(e) }, createElement: () => mk() }, JSON, String, Array, Object, Number, Math, RegExp, Set };
  vm.createContext(ctx); vm.runInContext(scriptOf(file), ctx);
  return { els, fire: (n, d) => listeners[n]({ detail: JSON.stringify(d) }) };
}
test("labels.html: ป้ายของดรอป (v1.7.3) = ชื่อ + กด F เก็บ · ไม่มีรูปถุง/ไอคอน · พื้นใส · ซ่อนบรรทัดคำอธิบาย", () => {
  const L = domRun("labels.html");
  L.fire("labels:defs", [{ id: "drop_a", kind: "drop", name: "ขนพัฟสกีน", img: "fw://resources/sixski-pets/ui/img/drop_puffskein.webp" }, { id: "drop_b", kind: "drop", name: "<b>x", img: '"><script>' }]);
  assert.strictEqual(L.els[0].className, "lb drop");
  assert.ok(!L.els[0].innerHTML.includes("<img") && !L.els[0].innerHTML.includes("🎁"), L.els[0].innerHTML);
  assert.ok(L.els[0].innerHTML.includes('<div class="t">ขนพัฟสกีน</div>') && L.els[0].innerHTML.includes("<b>F</b> เก็บ"), L.els[0].innerHTML);
  assert.ok(!L.els[1].innerHTML.includes("<script>") && L.els[1].innerHTML.includes("&lt;b&gt;x"));
  const h = fs.readFileSync(path.join(UI, "labels.html"), "utf8");
  assert.ok(h.includes(".drop .bx { background: transparent; border: 0;") && h.includes(".drop .s { display: none; }"));
});
test("labels.html: ป้าย NPC ยังมีไอคอนเหมือนเดิม", () => {
  const L = domRun("labels.html");
  L.fire("labels:defs", [{ id: "n1", kind: "buyer", name: "รับซื้อ" }, { id: "z1", kind: "zone", name: "เขต" }]);
  assert.ok(L.els[0].innerHTML.includes('<div class="t">💰 รับซื้อ</div>') && L.els[1].innerHTML.includes("📍 เขต"));
});
test("shop.html: หมวดของจากสัตว์ + ปุ่มขายทีละชิ้น (sellDrop)", () => {
  const sc = scriptOf("shop.html");
  assert.ok(sc.includes('data-selld="${esc(s.item || s.sp)}"') && sc.includes('send("sellDrop", { item: sd.dataset.selld, qty: 1 })'));
  assert.ok(sc.includes("ของจากสัตว์") && sc.includes("(D.sell || []).concat(D.drops || [])"));
});
test("client: ของดรอปอยู่ในป้าย + หาของใกล้ตัว · กด F ใกล้ของ = pets:pick", () => {
  const c = fs.readFileSync(path.join(__dirname, "..", "client", "main.js"), "utf8");
  new vm.Script(c);
  assert.ok(c.includes('Events.emitServer(near.kind === "drop" ? "pets:pick" : "pets:npc", { id: near.id })'));
  assert.ok(c.includes("for (const n of npcs.concat(drops))") && c.includes('on("pets:drops"'));
});
test("admin-page.js: ปุ่มใช้ราคาแนะนำ + ตั้งค่าดรอป + คอลัมน์ราคาของดรอป", () => {
  const s = fs.readFileSync(path.join(UI, "admin-page.js"), "utf8");
  assert.ok(s.includes('a === "preset"') && s.includes('act("preset", {})'));
  for (const k of ["chance", "lifeSec", "glow", "zCm"]) assert.ok(s.includes(`act("dropCfg", { ${k}: n })`), k);
  assert.ok(s.includes('"sell", "dropPrice", "weight"'));
});
// v1.7.1
test("hud.html: หลอดเหลือแค่ % · ไม่มีคำว่าการเจริญเติบโต / เวลา · แถวรอบเหลือแค่ 🥕 💧", () => {
  const h = fs.readFileSync(path.join(UI, "hud.html"), "utf8");
  assert.ok(h.includes('<div class="bl"><span></span><span>${st.pct}%</span></div>'));
  for (const x of ["การเจริญเติบโต", "หยุดโต", "ตายใน", "totalLeftMs", "รอบ ${st.round}:"]) assert.ok(!h.includes(x), x);
  assert.ok(h.includes('🥕 ${st.food ? "✔" : "✖"}') && h.includes('💧 ${st.water ? "✔" : "✖"}'));
});
test("admin-page.js: ตั้งระยะห่างสูงสุดของสัตว์ได้ (0 = ปิด)", () => {
  const s = fs.readFileSync(path.join(UI, "admin-page.js"), "utf8");
  assert.ok(s.includes('r("maxDistM"') && s.includes('act("settings", { maxDistM: n })'));
});
// v1.7.2
test("labels.html: วงแสงของดรอป = สีตามที่ส่งมา · สีแปลกใช้สีสำรอง · มีประกาย", () => {
  const L = domRun("labels.html");
  L.fire("labels:defs", [{ id: "drop_a_g", kind: "glow", color: "#c58bff" }, { id: "drop_b_g", kind: "glow", color: "red;}" }]);
  assert.strictEqual(L.els[0].className, "lb glow");
  assert.ok(L.els[0].innerHTML.includes('class="h"') && (L.els[0].innerHTML.match(/class="sp"/g) || []).length === 3);
  assert.strictEqual(L.els[0].style.props["--c"], "#c58bff"); assert.strictEqual(L.els[1].style.props["--c"], "#ffd98a");
});
test("client: ส่งวงแสงไปหน้าเว็บ · ไม่เช็กว่าพื้นบัง · ย่อตามระยะ", () => {
  const c = fs.readFileSync(path.join(__dirname, "..", "client", "main.js"), "utf8");
  assert.ok(c.includes('drops.map((d) => ({ ...d, id: `${d.id}_g`, kind: "glow" }))') && c.includes("npcs.concat(zones, drops, glows())"));
  assert.ok(c.includes('if (n.kind === "glow") seen.visible = true;') && c.includes("500 / Math.max(1, dist)"));
});
test("admin-page.js: ตั้งโอกาสของดี / ของหายาก", () => {
  const s = fs.readFileSync(path.join(UI, "admin-page.js"), "utf8");
  assert.ok(s.includes('act("dropCfg", { good: n })') && s.includes('act("dropCfg", { rare: n })'));
});
// v1.9.0 📖 สมุดสัตว์เลี้ยง
test("book.html: สคริปต์ไม่มี syntax error · รูปที่ใช้มีครบใน ui/book · v1.12.0 สมุดพลิกหน้า 13 ชนิด", () => {
  const h = fs.readFileSync(path.join(UI, "book", "book.html"), "utf8");
  new vm.Script(scriptOf("book/book.html"), { filename: "book.html" });
  const used = new Set([...h.matchAll(/["'(`]([a-z_]+\.webp)/g)].map((m) => m[1]));
  for (const f of ["book_closed.webp", "cover_fur.webp", "cover_fur_m.webp", "egg_nest.webp", "logo_hogwhat.webp"]) assert.ok(used.has(f), f);
  assert.ok(h.includes('<div class="ofl">หนังสือเล่มนี้เป็นของ</div><div class="owner">${esc(D.owner || "นักเรียนฮอกวอตส์")}</div>'), "v1.12.2 ชื่อตัวละครใต้ สมุดสัตว์วิเศษ (กันโค้ดแปลก)");
  assert.ok(/class="epx"><img class="elogo"[^>]*>.*class="plate paper".*class="hint"/.test(h), "v1.12.2 ปกด้านใน: โลโก้บน · ป้ายกลาง · คำแนะนำล่าง");
  for (const f of used) assert.ok(fs.existsSync(path.join(UI, "book", f)), `ไม่มีไฟล์ ${f}`);
  assert.ok(h.includes("img: `sk_${sp.toLowerCase()}.webp`"), "รูปร่างแต่ละชนิด = sk_<ชนิด>.webp");
  const SPN = { puffskein: "Puffskein", jobberknoll: "Jobberknoll", fwooper: "Fwooper", giantpurpletoad: "GiantPurpleToad", mooncalf: "Mooncalf", kneazle: "Kneazle", diricawl: "Diricawl", niffler: "Niffler", graphorn: "Graphorn", hippogriff: "Hippogriff", unicorn: "Unicorn", thestral: "Thestral", phoenix: "Phoenix" };
  for (const sp of ["puffskein", "jobberknoll", "fwooper", "giantpurpletoad", "mooncalf", "kneazle", "diricawl", "niffler", "graphorn", "hippogriff", "unicorn", "thestral", "phoenix"]) {
    assert.ok(h.includes(`[${JSON.stringify(SPN[sp])},`), sp); assert.ok(fs.existsSync(path.join(UI, "book", `sk_${sp}.webp`)), sp);
  }
  for (const f of ["cover.webp", "list.webp", "hatch.webp", "card_puffskein.webp"]) assert.ok(!fs.existsSync(path.join(UI, "book", f)), `ลบรูปเก่า ${f}`);
  assert.ok(fs.existsSync(path.join(UI, "book", "egg_wing.webp")), "ไข่มุมจอยังใช้รูปเดิม");
});
test("book.html: ปุ่มดูแลส่งไปเซิร์ฟ · ฟักไข่รอเซิร์ฟสุ่ม · ไม่ใช้ prompt / ฟอนต์จากเน็ต · กันโค้ดแปลกในชื่อ · ไม่โชว์ %", () => {
  const h = fs.readFileSync(path.join(UI, "book", "book.html"), "utf8"), js = scriptOf("book/book.html");
  assert.ok(js.includes('["feed", "play", "brush", "med", "collect", "toggle", "perch"].includes(t)') && js.includes("send(t)"));
  for (const b of ["collect", "toggle", "release", "med", "pick"]) assert.ok(h.includes(`data-b="${b}"`), b);
  assert.ok(js.includes('send("start")') && js.includes('onEv("book:live"') && !js.includes("mock") && !h.includes('id="demo"'));
  assert.ok(js.includes('send("hatch")') && js.includes('onEv("book:hatch"') && js.includes('send("name", { name: v })'));
  assert.ok(!/prompt\(|confirm\(|alert\(/.test(js)); assert.ok(!h.includes("fonts.googleapis"));
  assert.ok(js.includes("${esc(c.name)}") && !/\$\{c\.name\}<|>\$\{c\.name\}/.test(js));
  assert.ok(js.includes('callEvent("book:ready"') && js.includes('send("close")') && js.includes('e.key === "Escape"'));
  assert.ok(!/pct\(|\$\{[^}]*\.w\}%/.test(js), "ไม่แสดงเปอร์เซ็นต์โอกาส");
});
test("hud.html: ปุ่ม 📖 สมุด · shop.html: แถวไข่ / ยา", () => {
  assert.ok(fs.readFileSync(path.join(UI, "hud.html"), "utf8").includes('data-a="book"'));
  const sh = fs.readFileSync(path.join(UI, "shop.html"), "utf8"); assert.ok(sh.includes('["egg", "ไข่สัตว์วิเศษ"') && sh.includes('["med", "ยารักษาสัตว์"'));
});
test("client/main.js: เปิดสมุด · ปุ่มสมุดผูก/ถอดตามแอดมิน · ปิดตอน resource หยุด", () => {
  const c = fs.readFileSync(path.join(UI, "..", "client", "main.js"), "utf8");
  new vm.Script(c);
  assert.ok(c.includes('URL("book/book")') && c.includes('on("pets:book"') && c.includes('Events.emitServer("pets:bookAct", a)'));
  assert.ok(c.includes("if (bookKey) bindKey(bookKey, toggleBook)") && c.includes("shopClose(); bookClose();"));
});
test("v1.9.1 client: ไข่มุมจอ (egg.html กดไม่ได้ ซ่อนตอนเปิดหน้าต่างอื่น) · สมุดเปิดค้างขออัปเดตทุก 15 วิ", () => {
  const c = fs.readFileSync(path.join(UI, "..", "client", "main.js"), "utf8"), e = fs.readFileSync(path.join(UI, "egg.html"), "utf8");
  assert.ok(c.includes('on("pets:eggReady"') && c.includes('URL("egg")') && c.includes("eggReady && book === null && shop === null && !hudInteractive && !otherUi"));
  assert.ok(c.includes('{ type: "live" }') && c.includes('Web.emit(book, "book:live"'));
  assert.ok(e.includes("pointer-events:none") && e.includes("book/egg_wing.webp") && fs.existsSync(path.join(UI, "book", "egg_wing.webp")));
});
test("v1.9.2 book.html: เก็บของกดได้ตลอด ไม่มีของ = บอกเวลา", () => {
  const js = scriptOf("book/book.html");
  assert.ok(js.includes('t === "collect" && !(c.stored || []).length') && js.includes("c.nextDropMin"));
});
test("v1.10.0 book.html: หลายตัว (◀ ▶ · กดรูปในหน้าสัตว์ของฉัน · ตัวในสมุดกดพาออกมา = pick) · โอกาสจริงในหน้าฟักไข่", () => {
  const js = scriptOf("book/book.html");
  assert.ok(js.includes("data-sel") && js.includes("data-jump") && js.includes('send("pick", { i: +b.dataset.i })'));
  assert.ok(js.includes('send("release", i >= 0 ? { confirm: c.name, i } : { confirm: c.name })') && js.includes("D.full") && js.includes("D.odds"));
  assert.ok(fs.readFileSync(path.join(UI, "admin-page.js"), "utf8").includes('r("maxComp"'));
});
test("v1.12.0 book.html: ลากมุมพลิกหน้า · ปกเปิดด้วยรอยเท้า · วงล้อหยุดที่ตัวที่เซิร์ฟสุ่ม · เสียงเกมตั้งไว้ = ไม่เล่นเสียงในสมุด · ปิดเสียงได้", () => {
  const h = fs.readFileSync(path.join(UI, "book", "book.html"), "utf8"), js = scriptOf("book/book.html");
  assert.ok(h.includes('id="paw"') && h.includes('id="bx"') && h.includes('id="mute"'));
  assert.ok(!h.includes('id="prev"') && !h.includes('id="next"') && !h.includes("navb"), "v1.12.1 ไม่มีปุ่ม ◀ ▶ (ลากมุม / ปุ่มลูกศรคีย์บอร์ด)");
  assert.ok(js.includes("const SIZE = 0.8;") && js.includes("SIZE * Math.min("), "v1.12.1 สมุดเล็กลง");
  assert.ok(js.includes("function spinTo(sp)") && js.includes("REEL[N_] = sp"), "วงล้อหยุดที่ตัวที่เซิร์ฟสุ่มมา");
  assert.ok(js.includes('if (!G("crack"))') && js.includes('if (!G("born"))') && js.includes('if (!G("start"))') && js.includes('if (!G("ready"))'));
  assert.ok(js.includes('"ArrowRight"') && js.includes('"ArrowLeft"') && js.includes("sixski-pets.mute"));
  // v1.12.3 เสียงปกเปิด / พลิกหน้า / ลากมุม / ปิดปก
  for (const k of ["page(", "rustle(", "coverOpen(", "coverClose("]) assert.ok(js.includes(k), k);
  assert.ok(js.includes("hinge(1, 2900); SFX.coverOpen(2.9);") && js.includes("if (dir < 0) SFX.coverClose(") && js.includes("SFX.page(0.55);") && js.includes("SFX.rustle(0.08)"));
});
test("v1.12.0 admin-page.js: โอกาส / ชั้นปี 13 ชนิด · เปิดปิดสุ่มตามปี · ชื่อเสียงของเกม 4 จังหวะ", () => {
  const s = fs.readFileSync(path.join(UI, "admin-page.js"), "utf8");
  new vm.Script(s);
  assert.ok(s.includes("(C.eggSp || []).map") && s.includes('data-v="year:') && s.includes('data-v="odds:'));
  assert.ok(s.includes('act("compCfg", { years: { [sp]: n } })') && s.includes('act("compCfg", { byYear:') && s.includes('act("compCfg", { snd: { [k]:'));
  for (const k of ["start", "ready", "crack", "born"]) assert.ok(s.includes(`["${k}",`), k);
});
test("admin-page.js: ตั้งค่า hatchMin + หลอด", () => {
  const s = fs.readFileSync(path.join(UI, "admin-page.js"), "utf8");
  for (const k of ["hatchMin", "gFeed", "gPlay", "gBrush", "careAdd", "bandLo", "bandHi", "happyUp", "happyDown"]) assert.ok(s.includes(`r("${k}"`) && s.includes(`${k}: [`), k);
});
test("admin-page.js: ตั้งค่าไข่ / สัตว์คู่ใจ + ลบสัตว์คู่ใจ", () => {
  const s = fs.readFileSync(path.join(UI, "admin-page.js"), "utf8");
  assert.ok(s.includes('act("compCfg", { odds: { [sp]: n } })') && s.includes('act("compKill", { sid: d.sid })'));
});
test("v1.13.0 book.html: ปุ่มเกาะบ่า / ลงเดิน (โชว์เฉพาะตอนพาออกมา) · admin-page.js: ระยะเก็บเข้าสมุด + ท่าเดินรายชนิด", () => {
  const h = fs.readFileSync(path.join(__dirname, "..", "ui", "book", "book.html"), "utf8");
  assert.ok(h.includes('${c.out ? `<button class="btn" data-b="perch">${c.perch ? "🚶 ลงเดิน" : "🦜 เกาะบ่า"}</button>` : ""}'));
  const a = fs.readFileSync(path.join(__dirname, "..", "ui", "admin-page.js"), "utf8");
  assert.ok(a.includes('r("leashM", "📏"') && a.includes('leashM: ["เดินห่างเกินเท่านี้ = เก็บเข้าสมุด", "เมตร", 3, 500]'));
  assert.ok(a.includes('data-v="gait:${esc(e.sp)}"') && a.includes('G[(G.indexOf(e.gait || "jog") + 1) % 3]'));
});
test("v1.13.1 book.html: หลอดฟักวิ่งทุกวินาทีจาก leftS/totalS · ใกล้ครบบอกวินาที · ครบแล้วขอข้อมูลเซิร์ฟ", () => {
  const h = fs.readFileSync(path.join(__dirname, "..", "ui", "book", "book.html"), "utf8");
  assert.ok(h.includes('<em id="hbar"') && h.includes('<span id="hleft">${hLeftTxt()}</span>'));
  assert.ok(h.includes("1 - hLeftS() / hTotalS()") && h.includes('`อีก ${t} วินาที`') && h.includes('send("live")'));
  assert.ok(!h.includes("อีก ${h.left} นาที"), "ไม่ใช้นาทีเต็มแบบเดิม");
});
test("v1.13.2 book.html: วงล้อหยุดแล้วรูปไม่หลุดจากแถว · กลางกรอบ · หมุนอยู่พลิกหน้าไม่ได้", () => {
  const h = fs.readFileSync(path.join(UI, "book", "book.html"), "utf8"), js = scriptOf("book/book.html");
  assert.ok(js.includes('ri.classList.add("won")') && !js.includes('ri.classList.add("hit")') && h.includes(".ri.won img"));
  assert.ok(!/(^|[}\n])\.won\{/.test(h), "won ต้องไม่มีสไตล์อื่นที่ย้ายรูปออกจากแถว");
  assert.ok(h.includes(".ri{flex:0 0 94px;min-width:0;") && h.includes("display:flex;gap:10px") && js.includes("it = 104") && js.includes("x0 = cw / 2 - 47"));
  assert.ok(js.includes("function startTurn(dir, corner) {\n  if (HS.spin) return false;") && js.includes("if (busy() || HS.spin) return;"));
});
test("v1.13.2 book.html: ชิ้นเปลือก + เปลือกล่างปิดรูปไข่ครบ ไม่ทับกัน · รอยร้าวตรงกับขอบชิ้น", () => {
  const js = scriptOf("book/book.html"), a = js.indexOf("const EW = 831"), b = js.indexOf("function crackSvg");
  const G = new vm.Script(`(() => { ${js.slice(a, b)}; return { EW, EH, CUP, SHARDS, CRACKS, EV, ring, edge, clipOf }; })()`).runInNewContext({ Math });
  const area = (p) => Math.abs(p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0) / 2);
  const sum = [G.CUP, ...G.SHARDS].reduce((s, v) => s + area(G.ring(v)), 0);
  assert.ok(Math.abs(sum - G.EW * G.EH) < 1, `พื้นที่รวม ${sum} ต้องเท่ารูปเต็ม ${G.EW * G.EH}`);
  assert.deepStrictEqual(JSON.stringify(G.edge("P", "M")), JSON.stringify(G.edge("M", "P").slice().reverse()), "ขอบเดียวกันไม่ว่าไล่จากไหน");
  const cut = new Set(); for (const v of [G.CUP, ...G.SHARDS]) [...v].forEach((c, i) => cut.add([c, v[(i + 1) % v.length]].sort().join("")));
  for (const [, v] of G.CRACKS) for (let i = 1; i < v.length; i++) assert.ok(cut.has([v[i - 1], v[i]].sort().join("")), `รอยร้าว ${v}`);
  assert.deepStrictEqual([...new Set(G.CRACKS.map((c) => c[0]))].join(), "0,1,2,3");
});
test("v1.13.2 book.html: เสียงเปลือกไข่ ไม่แตกพร่า ไม่เงียบ · ปิดได้เมื่อใช้เสียงเกม", () => {
  const js = scriptOf("book/book.html"), a = js.indexOf("function eggWave"), b = js.indexOf("\n}\n", a) + 2;
  const f = new vm.Script(`(${js.slice(a, b)})`).runInNewContext({ Math, Float32Array });
  for (const sr of [44100, 48000]) for (const k of ["crackle", "crack", "shatter"]) {
    let mx = 0; for (const v of f(k, sr)) { assert.ok(Number.isFinite(v)); mx = Math.max(mx, Math.abs(v)); }
    assert.ok(mx > 0.1 && mx <= 0.901, `${k} ${sr}: ${mx}`);
  }
  assert.ok(js.includes('if (!G("crack")) SFX.crack(') && js.includes('if (!G("born")) { SFX.shatter();') && js.includes("[4300, 4720, 5120]") && js.includes("}, 5500);"));
  assert.ok(!js.includes("SFX.burst"));
});
console.log(`\n${pass}/${pass + fail} ผ่าน`);
process.exit(fail ? 1 : 0);
