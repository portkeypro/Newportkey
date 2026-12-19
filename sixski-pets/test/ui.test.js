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
console.log(`\n${pass}/${pass + fail} ผ่าน`);
process.exit(fail ? 1 : 0);
