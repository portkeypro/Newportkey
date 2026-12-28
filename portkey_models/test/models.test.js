// รัน: node portkey_models/test/models.test.js
const fs = require("fs"), path = require("path"), assert = require("assert");
const repo = path.join(__dirname, "..", ".."), root = path.join(__dirname, "..");
const pkgs = fs.readdirSync(repo).filter((d) => fs.existsSync(path.join(repo, d, "package.json")));
let ok = 0, n = 0;
const test = (name, fn) => { n++; try { fn(); ok++; console.log("✓", name); } catch (e) { console.log("✗", name, "\n ", e.message); } };

test("ทุก resource ที่มี paks: ชื่อโฟลเดอร์และชื่อใน package.json เป็นตัวพิมพ์เล็ก (กฎของเซิร์ฟ)", () => {
  const withPaks = pkgs.filter((d) => fs.existsSync(path.join(repo, d, "paks")));
  assert.ok(withPaks.includes("portkey_models"));
  for (const d of withPaks) { assert.match(d, /^[a-z0-9_-]+$/); assert.strictEqual(JSON.parse(fs.readFileSync(path.join(repo, d, "package.json"), "utf8")).name, d); }
});
test("โมเดลแต่ละชุดมีครบ .pak .ucas .utoc ไม่มีวัสดุที่ทำเอง และไม่เกิน 100 MB", () => {
  const files = fs.readdirSync(path.join(root, "paks")), sets = new Set(files.map((f) => f.replace(/\.\w+$/, "")));
  for (const s of sets) for (const e of ["pak", "ucas", "utoc"]) assert.ok(files.includes(`${s}.${e}`), `${s}.${e}`);
  for (const s of sets) assert.doesNotMatch(fs.readFileSync(path.join(root, "paks", `${s}.utoc`), "latin1"), /\bMI?_\w+\.uasset/, `${s} มีวัสดุที่ทำเอง`);
  for (const f of files) { const z = fs.statSync(path.join(root, "paks", f)).size; assert.ok(z > 100 && z < 100e6, f); }
});
test("ไฟล์ที่ package.json เรียกมีจริง · เลขเวอร์ชันตรงกัน", () => {
  const p = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  for (const f of [...p.mafiahub.serverScripts, ...p.mafiahub.clientScripts]) assert.ok(fs.readFileSync(path.join(root, f), "utf8").includes(`v${p.version}`), f);
  assert.ok(fs.readFileSync(path.join(root, "server/main.js"), "utf8").includes(`VERSION = "${p.version}"`));
  assert.ok(fs.readFileSync(path.join(root, "CHANGELOG.md"), "utf8").includes(`## v${p.version}`));
});
console.log(`${ok}/${n}`); process.exit(ok === n ? 0 : 1);
