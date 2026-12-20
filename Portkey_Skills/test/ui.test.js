// เทสหน้าแอดมิน (วาดได้ทุกแท็บ ไม่พัง) · รัน: node Portkey_Skills/test/ui.test.js
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const SRC = fs.readFileSync(path.join(__dirname, "..", "ui", "admin-page.js"), "utf8");
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
let page = null; const acts = [];
const SX = { esc, row: (at, ic, a, b, r) => `<div ${at}>${ic}${a}${b}${r || ""}</div>`, sw: (on, at, dis) => `<button class="sw${on ? " on" : ""}" ${at} ${dis ? "disabled" : ""}></button>`,
  act: (id, t, d) => acts.push([t, d]), get: () => {}, renderAll: () => {}, askText: (t, m, v, fn) => fn(), toast: () => {}, registerPage: (id, def) => { page = def; } };
vm.runInNewContext(SRC, { window: { SX }, document: {} });
const spells = [{ key: "accio", en: "Accio", th: "ดึง", cat: "force", forbidden: false, always: false, starter: false, scroll: true }, { key: "stupefy", en: "Stupefy", th: "สตัน", cat: "essential", always: false, starter: true, scroll: true }];
const talents = [{ key: "swift", en: "Swift", th: "หลบ", cat: "core", lv: 5, needs: null }];
const X = { version: "1.0.0", bag: true, perms: { skillsGrant: true, skillsScroll: true, skillsSettings: true }, spellCats: { essential: "พื้นฐาน", force: "ผลัก" }, talentCats: { core: "Core" },
  spells, talents, players: [{ sid: "2", name: "P2", char: "<b>x</b>", lv: 3 }], target: { sid: "2", name: "P2", char: "C", lv: 3, loaded: true, spells: ["stupefy"], talents: [] }, starter: ["stupefy"], zeroTalentPoints: true };
page.data(X);
let pass = 0;
const clickOn = (attrs) => page.click({ target: { closest: () => ({ dataset: attrs, classList: { contains: () => false } }) } });
for (const tab of ["players", "scroll", "settings"]) { clickOn({ sk: "tab", v: tab }); const h = page.render(); assert.ok(h.length > 100, tab); assert.ok(!h.includes("<b>x</b>"), "escaped"); pass++; }
clickOn({ sk: "tab", v: "players" }); clickOn({ sk: "pick", v: "2" }); clickOn({ sk: "set", k: "accio" });
assert.deepStrictEqual(JSON.parse(JSON.stringify(acts.pop())), ["set", { sid: "2", kind: "spell", key: "accio", on: true }]); pass++;
assert.ok(page.render().includes('data-k="stupefy"  disabled') || /data-k="stupefy"[^>]*disabled/.test(page.render()), "starter locked"); pass++;
assert.deepStrictEqual(JSON.parse(JSON.stringify(page.opts())), { sid: "2" }); pass++;
// 💾 บันทึกค่า: เห็นเฉพาะ Head_Admin
{
  page.data({ ...X, head: false, snapshot: null });
  assert.ok(!page.render().includes('data-v="snap"'), "no snap tab"); pass++;
  page.data({ ...X, head: true, snapshot: { at: 1766250000000, by: "<b>Head</b>", chars: 3 } });
  assert.ok(page.render().includes('data-v="snap"')); clickOn({ sk: "tab", v: "snap" });
  const h = page.render(); assert.ok(h.includes('data-sk="snapSave"') && h.includes('data-sk="snapRestore"') && !h.includes("<b>Head</b>")); pass++;
  clickOn({ sk: "snapSave" }); assert.deepStrictEqual(JSON.parse(JSON.stringify(acts.pop())), ["snapSave", {}]); pass++;
  clickOn({ sk: "snapRestore" }); assert.deepStrictEqual(JSON.parse(JSON.stringify(acts.pop())), ["snapRestore", {}]); pass++;
  page.data(X); clickOn({ sk: "tab", v: "players" });
}
// แถบคาถา (ui/skillbar.html)
{
  const html = fs.readFileSync(path.join(__dirname, "..", "ui", "skillbar.html"), "utf8");
  const js = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const el = { innerHTML: "" }, ls = {}, calls = [], iv = [];
  vm.runInNewContext(js, { document: { getElementById: () => el }, window: { addEventListener: (e, fn) => { ls[e] = fn; } },
    callEvent: (n) => calls.push(n), setInterval: (fn) => { iv.push(fn); return 1; }, clearInterval: () => { iv.length = 0; }, JSON, Math, String });
  assert.strictEqual(calls[0], "bar:ready"); iv[0](); assert.strictEqual(calls.length, 2); pass++;
  ls["bar:state"]({ detail: JSON.stringify({ set: 1, sets: 2, slots: [{ en: "Accio", cat: "control", img: "fw://x/spell_accio.png", cd: null },
    { en: "Bombarda", cat: "damage", img: "", cd: { left: 4.25, total: 8 } }, null, { en: "<img onerror=1>", cat: "", img: "", cd: { left: 12.2, total: 20 } }] }) });
  const h = el.innerHTML;
  assert.ok(h.includes("spell_accio.png") && h.includes("c-damage") && h.includes(">BO<"), "slots"); pass++;
  assert.ok(h.includes(">4.3<") || h.includes(">4.2<"), "cd tenths"); assert.ok(h.includes(">13<"), "cd seconds"); pass++;
  assert.ok(!h.includes("<img onerror"), "escaped"); pass++;
  assert.ok(!h.includes("<b>R</b>") && !h.includes("<b>T</b>"), "no R/T labels"); pass++;
  assert.strictEqual((h.match(/class="dot on/g) || []).length, 1); assert.strictEqual((h.match(/ off"/g) || []).length, 2); pass++;
  iv[0] && iv[0](); assert.strictEqual(calls.length, 2, "stop ready after data"); pass++;
}
console.log(`Portkey_Skills ui\n\n${pass} passed, 0 failed`);
