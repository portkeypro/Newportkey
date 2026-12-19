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
console.log(`\n${pass}/${pass + fail} ผ่าน`);
process.exit(fail ? 1 : 0);
