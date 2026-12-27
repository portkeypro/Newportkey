// เทสหน้าแอดมิน (วาดได้ทุกแท็บ ไม่พัง) · รัน: node Portkey_Skills/test/ui.test.js
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const SRC = fs.readFileSync(path.join(__dirname, "..", "ui", "admin-page.js"), "utf8");
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
let page = null; const acts = [];
const SX = { esc, row: (at, ic, a, b, r) => `<div ${at}>${ic}${a}${b}${r || ""}</div>`, sw: (on, at, dis) => `<button class="sw${on ? " on" : ""}" ${at} ${dis ? "disabled" : ""}></button>`,
  act: (id, t, d) => acts.push([t, d]), get: () => {}, renderAll: () => {}, askText: (t, m, v, fn) => fn(), toast: () => {}, registerPage: (id, def) => { page = def; } };
vm.runInNewContext(SRC, { window: { SX }, document: {} });
const spells = [{ key: "accio", en: "Accio", th: "ดึง", cat: "force", forbidden: false, always: false, starter: false, scroll: true, y1: false }, { key: "stupefy", en: "Stupefy", th: "สตัน", cat: "essential", always: false, starter: true, scroll: true, y1: true }];
const talents = [{ key: "swift", en: "Swift", th: "หลบ", cat: "core", lv: 5, needs: null, y1: true, mana: 1, manaOwn: false }];
const X = { version: "1.0.0", bag: true, perms: { skillsGrant: true, skillsScroll: true, skillsSettings: true }, spellCats: { essential: "พื้นฐาน", force: "ผลัก" }, talentCats: { core: "Core" },
  spells, talents, players: [{ sid: "2", name: "P2", char: "<b>x</b>", lv: 3 }], target: { sid: "2", name: "P2", char: "C", lv: 3, loaded: true, spells: ["stupefy"], talents: [], bagSpells: ["accio"], bagTalents: [], year: 1 }, nums: { y1Cap: 20, healPct1: 25, healPct2: 50, manaGain: 15, manaCd: 10 }, starter: ["stupefy"], zeroTalentPoints: true };
page.data(X);
let pass = 0;
const clickOn = (attrs) => page.click({ target: { closest: () => ({ dataset: attrs, classList: { contains: () => false } }) } });
for (const tab of ["players", "scroll", "settings"]) { clickOn({ sk: "tab", v: tab }); const h = page.render(); assert.ok(h.length > 100, tab); assert.ok(!h.includes("<b>x</b>"), "escaped"); pass++; }
clickOn({ sk: "tab", v: "players" }); clickOn({ sk: "pick", v: "2" }); clickOn({ sk: "set", k: "accio" });
assert.deepStrictEqual(JSON.parse(JSON.stringify(acts.pop())), ["set", { sid: "2", kind: "spell", key: "accio", on: true }]); pass++;
assert.ok(page.render().includes('data-k="stupefy"  disabled') || /data-k="stupefy"[^>]*disabled/.test(page.render()), "starter locked"); pass++;
assert.deepStrictEqual(JSON.parse(JSON.stringify(page.opts())), { sid: "2" }); pass++;
// v1.8.0 แจกคัมภีร์แยกชั้นปี + สถานะ + ตั้งค่าตัวเลข
{
  page.data({ ...X, head: true });
  assert.ok(!page.render().includes('data-v="snap"'), "แท็บบันทึกค่าย้ายไป sixski-admin แล้ว"); pass++;
  clickOn({ sk: "tab", v: "scroll" });
  const h = page.render(), a = h.indexOf("คัมภีร์คาถา ปี 1 "), b = h.indexOf("คัมภีร์คาถา ปี 2 ถึงปี 7");
  assert.ok(a > 0 && b > a && h.indexOf("Stupefy") > a && h.indexOf("Stupefy") < b && h.indexOf("Accio") > b); pass++;
  assert.ok(h.includes("เรียนแล้ว</span>") && h.includes("มีคัมภีร์ในกระเป๋า ยังไม่กดเรียน")); pass++;
  clickOn({ sk: "missing", y1: "1" }); assert.deepStrictEqual(JSON.parse(JSON.stringify(acts.pop())), ["scrollMissing", { sid: "2", kind: "spell", y1: true }]); pass++;
  clickOn({ sk: "tab", v: "settings" }); assert.ok(page.render().includes("เลเวลตันของปี 1") && page.render().includes("เลเวล 5")); pass++;
  assert.ok(page.render().includes("💧 1 (ค่ากลาง)") && page.render().includes("Talent ใช้มานา (ค่ากลาง)")); clickOn({ sk: "tmana", k: "swift" }); assert.strictEqual(acts.pop()[0], "talentMana"); pass++;
  page.data(X); clickOn({ sk: "tab", v: "players" });
}
// แถบคาถา (ui/skillbar.html)
{
  const html = fs.readFileSync(path.join(__dirname, "..", "ui", "skillbar.html"), "utf8");
  const js = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const el = { innerHTML: "", style: {} }, ls = {}, calls = [], iv = [], to = [];
  vm.runInNewContext(js, { document: { getElementById: () => el }, window: { innerHeight: 1080, addEventListener: (e, fn) => { ls[e] = fn; } },
    callEvent: (n) => calls.push(n), setInterval: (fn) => { iv.push(fn); return 1; }, clearInterval: () => { iv.length = 0; }, setTimeout: (fn, ms) => { to.push([fn, ms]); return to.length; }, clearTimeout: (i) => { to[i - 1] = null; }, JSON, Math, String });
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
  // v1.9.0 ซ่อนเองใน 1 นาที · bar:show = ขึ้นใหม่และนับใหม่ · แค่คูลดาวน์ขยับ ไม่นับใหม่
  const live = () => to.filter(Boolean);
  assert.strictEqual(live().length, 1); assert.strictEqual(live()[0][1], 60000); live()[0][0](); assert.strictEqual(el.className, "hide"); pass++;
  ls["bar:show"]({}); assert.strictEqual(el.className, ""); const last = to.length; pass++;
  const st = (cd) => ls["bar:state"]({ detail: JSON.stringify({ set: 1, sets: 2, slots: [{ en: "Accio", cat: "control", img: "", cd }, null, null, null] }) });
  st(null); const n1 = to.length; assert.ok(n1 > last, "วางคาถาใหม่ = ขึ้น"); st({ left: 3, total: 8 }); assert.strictEqual(to.length, n1); pass++;
}
// v1.15.0 รูปครบทุกคาถา / Talent · ไฟล์ที่สมุดเรียกใช้มีจริง
{
  const ui = path.join(__dirname, "..", "ui"), src = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8");
  const block = (name) => { const i = src.indexOf(`const ${name} = [`); assert.ok(i > 0, name); return src.slice(i, src.indexOf("\n]", i)); };
  const keys = (name) => [...block(name).matchAll(/^\s*\["(\w+)"/gm)].map((m) => m[1]);
  const sp = keys("SPELLS"), ta = keys("TALENTS"); assert.ok(sp.length >= 34 && ta.length >= 49, `${sp.length} / ${ta.length}`);
  const miss = [...sp.map((k) => `spell_${k}.png`), ...ta.map((k) => `talent_${k}.png`)].filter((f) => !fs.existsSync(path.join(ui, "img", f)));
  assert.deepStrictEqual(miss, []); pass++;
  const book = fs.readFileSync(path.join(ui, "spellbook.html"), "utf8");
  const files = [...book.matchAll(/url\((?!')([^)]+)\)|snd\("([^"]+)"/g)].map((m) => m[1] || m[2]);
  assert.ok(files.includes("img/cover.webp") && files.includes("page-flip.mp3"));
  for (const f of files) assert.ok(fs.existsSync(path.join(ui, f)), f); pass++;
}
console.log(`Portkey_Skills ui\n\n${pass} passed, 0 failed`);
