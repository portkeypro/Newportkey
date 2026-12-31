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
test("โมเดลแต่ละชุดมีครบ .pak .ucas .utoc ไม่มีวัสดุแม่ที่ทำเอง และไม่เกิน 100 MB", () => {
  const files = fs.readdirSync(path.join(root, "paks")), sets = new Set(files.map((f) => f.replace(/\.\w+$/, "")));
  for (const s of sets) for (const e of ["pak", "ucas", "utoc"]) assert.ok(files.includes(`${s}.${e}`), `${s}.${e}`);
  for (const s of sets) assert.doesNotMatch(fs.readFileSync(path.join(root, "paks", `${s}.utoc`), "latin1"), /\bM_\w+\.uasset/, `${s} มีวัสดุที่ทำเอง`);
  for (const f of files) { const z = fs.statSync(path.join(root, "paks", f)).size; assert.ok(z > 100 && z < 100e6, f); }
});
test("โนม: ข้อมูลในไฟล์ตรงกับสารบัญ และมีค่าที่ Hogwarts Legacy ต้องอ่านเพิ่มในโมเดล", () => {
  const t = fs.readFileSync(path.join(root, "paks/portkeygnome.utoc")), u = fs.readFileSync(path.join(root, "paks/portkeygnome.ucas"));
  const n = t.readUInt32LE(24), nb = t.readUInt32LE(28), bs = t.readUInt32LE(44), at = 144 + 12 * n, bl = at + 10 * n, meta = t.length - 33 * n;
  /** ข้อมูลของชิ้นที่ i (เฉพาะชิ้นที่ไม่ได้บีบอัด) */
  const chunk = (i) => {
    const off = t.readUIntBE(at + 10 * i, 5), len = t.readUIntBE(at + 10 * i + 5, 5), out = [];
    for (let k = off / bs; k < Math.ceil((off + len) / bs); k++) {
      const p = bl + 12 * k; assert.ok(k < nb); if (t[p + 11]) return null;
      const o = t.readUIntLE(p, 5), z = t.readUIntLE(p + 5, 3); assert.ok(o + z <= u.length); out.push(u.subarray(o, o + z));
    }
    const b = Buffer.concat(out).subarray(0, len);
    assert.strictEqual(b.length, len);
    assert.ok(require("crypto").createHash("sha1").update(b).digest().equals(t.subarray(meta + 33 * i, meta + 33 * i + 20)), `ชิ้น ${i} เสีย`);
    return b;
  };
  const open = Array.from({ length: n }, (_, i) => [i, chunk(i)]).filter(([, b]) => b), mesh = open.find(([, b]) => b.length > 1e6), head = open.find(([i]) => t[144 + 12 * i + 11] === 10);
  assert.ok(mesh && head);
  // section เดียว: เงา = 1, ค่าที่เกมเพิ่ม = 1, จุดเริ่ม 0, ไม่มีผ้า, กระดูก 21 ท่อน
  const sec = Buffer.from([1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 21, 0, 0, 0]);
  assert.ok(mesh[1].subarray(0, 20000).includes(sec), "ไม่มีค่าที่เกมต้องอ่าน");
  const id = t.subarray(144 + 12 * mesh[0], 144 + 12 * mesh[0] + 8), k = (head[1].indexOf(id) - 32) / 8, cnt = head[1].readUInt32LE(28);
  assert.strictEqual(Number(head[1].readBigUInt64LE(32 + 8 * cnt + 4 + 32 * k)), mesh[1].length, "ขนาดในสารบัญไม่ตรง");
});
test("โนม: ท่าทางใช้ไฟล์ตั้งค่าการบีบอัดของเราที่อยู่ในชุด", () => {
  const u = fs.readFileSync(path.join(root, "paks/portkeygnome.ucas")).toString("latin1"), t = fs.readFileSync(path.join(root, "paks/portkeygnome.utoc")).toString("latin1");
  for (const n of ["GnomeBoneCompression", "GnomeCurveCompression"]) assert.ok(t.includes(`${n}.uasset`), n);
  assert.strictEqual(u.split("/Game/Portkey/Gnome/GnomeCurveCompression.GnomeCurveCompression:CurveCompressionCodec").length - 1, 4);
  assert.ok(!u.includes("DefaultAnimCurveCompressionSettings:CurveCompressionCodec"));
});
test("โนม: วัสดุ MI_Gnome อยู่ในชุด ใช้รูปสีของโนม และไม่มี shader ของตัวเอง", () => {
  const u = fs.readFileSync(path.join(root, "paks/portkeygnome.ucas")), t = fs.readFileSync(path.join(root, "paks/portkeygnome.utoc")).toString("latin1");
  assert.ok(t.includes("MI_Gnome.uasset")); const at = u.indexOf("/Game/Portkey/Gnome/MI_Gnome"), b = u.subarray(at, at + 1000).toString("latin1");
  for (const s of ["Diffuse Map", "Normal Map", "Parent", "TextureParameterValues"]) assert.ok(b.includes(s), s);
  assert.ok(!b.includes("bHasStaticPermutationResource"));
  // หัวแพ็กเกจอยู่ก่อนรายชื่อ 66 ไบต์ · ข้อมูลวัสดุ: ... + มี GUID ไหม (4) + แฮชของเกม (20)
  const h = at - 66, ex = h + u.readInt32LE(h + 44), start = Number(u.readBigUInt64LE(ex)), size = Number(u.readBigUInt64LE(ex + 8));
  assert.strictEqual(size, 401); assert.ok(u.subarray(h + start + size - 24, h + start + size).every((x) => x === 0));
});
test("โนม: โมเดลใช้วัสดุ MI_Gnome ในตัว ไม่ต้องสั่งใส่สีทีหลัง", () => {
  const u = fs.readFileSync(path.join(root, "paks/portkeygnome.ucas")), head = (n) => { const at = u.indexOf(`/Game/Portkey/Gnome/${n}`) - 66; assert.ok(at >= 0, n); return at; };
  // MI_Gnome อยู่ก่อนในรายชื่อของตัวเอง แต่ SK_Gnome_PhysicsAsset / Skeleton มีชื่อ SK_Gnome ด้วย จึงหาแพ็กเกจที่มีชื่อ SkeletalMeshLODInfo
  const mi = head("MI_Gnome"), hash = u.readBigUInt64LE(mi + u.readInt32LE(mi + 44) + 48 + 8);
  const lod = u.indexOf("SkeletalMeshLODInfo"), sk = u.lastIndexOf("/Game/Portkey/Gnome/SK_Gnome\0", lod) - 66, at = sk >= 0 ? sk : u.lastIndexOf("/Game/Portkey/Gnome/SK_Gnome", u.lastIndexOf("/Game/Portkey/Gnome/SK_Gnome_PhysicsAsset", lod) - 1) - 66;
  const imp = at + u.readInt32LE(at + 40), exp = at + u.readInt32LE(at + 44), last = u.readBigUInt64LE(exp - 8), slot = -((exp - imp) / 8), data = at + u.readInt32LE(at + 52) + u.readInt32LE(at + 56);
  assert.strictEqual(last, hash, "โมเดลไม่ได้ชี้ไปที่ MI_Gnome"); assert.strictEqual(u.readInt32LE(data + 2070), slot, "ช่องวัสดุว่าง");
});
for (const N of ["RoseBouquet", "DaisyBouquet", "LaceParasol", "BlackUmbrella", "LaceFan", "MoonLantern", "Backpack", "BookSatchel", "SatchelStrap", "DoctorBag", "VelvetBag"]) test(`${N}: ทุกชิ้นตรงกับสารบัญ และมีค่าที่ Hogwarts Legacy ต้องอ่านเพิ่ม`, () => {
  const t = fs.readFileSync(path.join(root, `paks/portkey${N.toLowerCase()}.utoc`)), u = fs.readFileSync(path.join(root, `paks/portkey${N.toLowerCase()}.ucas`)), names = t.toString("latin1");
  for (const f of [`SK_${N}`, `MI_${N}`, `T_${N}_D`, `T_${N}_N`, `SK_${N}_Skeleton`]) assert.ok(names.includes(`${f}.uasset`), f);
  const n = t.readUInt32LE(24), bs = t.readUInt32LE(44), at = 144 + 12 * n, bl = at + 10 * n, meta = t.length - 33 * n, got = [];
  for (let i = 0; i < n; i++) {
    const off = t.readUIntBE(at + 10 * i, 5), len = t.readUIntBE(at + 10 * i + 5, 5), out = [];
    for (let k = off / bs; k < Math.ceil((off + len) / bs); k++) { const p = bl + 12 * k, o = t.readUIntLE(p, 5), z = t.readUIntLE(p + 5, 3); assert.strictEqual(t[p + 11], 0); assert.ok(o + z <= u.length); out.push(u.subarray(o, o + z)); }
    const b = Buffer.concat(out).subarray(0, len);
    assert.ok(require("crypto").createHash("sha1").update(b).digest().equals(t.subarray(meta + 33 * i, meta + 33 * i + 20)), `ชิ้น ${i} เสีย`); got.push(b);
  }
  const has = (b, s) => b.includes(Buffer.from(s, "latin1"));
  const mesh = got.find((b) => has(b, "SkeletalMeshLODInfo")), mi = got.find((b) => has(b, "TextureParameterValues"));
  assert.ok(mesh.subarray(0, 20000).includes(Buffer.from([1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])), "ไม่มีค่าที่เกมต้องอ่านในโมเดล");
  for (const s of ["Diffuse Map", "Normal Map", "Parent"]) assert.ok(has(mi, s), s);
  assert.ok(!has(mi, "bHasStaticPermutationResource"));
  const start = mi.readInt32LE(52) + mi.readInt32LE(56), size = Number(mi.readBigUInt64LE(mi.readInt32LE(44) + 8));   // ข้อมูลเริ่มต่อจากหัวแพ็กเกจ
  assert.strictEqual(start + size, mi.length); assert.ok(mi.subarray(start + size - 24, start + size).every((x) => x === 0), "ท้ายวัสดุไม่มี 20 ไบต์");
});
test("รูปเงาเรียบ: ทุกชิ้นตรงกับสารบัญ ชื่อตรงกับที่ระบบอื่นเรียก", () => {
  const t = fs.readFileSync(path.join(root, "paks/portkeyshared.utoc")), u = fs.readFileSync(path.join(root, "paks/portkeyshared.ucas")), n = t.readUInt32LE(24), bs = t.readUInt32LE(44), at = 144 + 12 * n, bl = at + 10 * n, meta = t.length - 33 * n;
  assert.strictEqual(n, 3); assert.ok(t.includes("Portkey/Shared/") && t.includes("T_Flat_MROA.uasset") && t.includes("T_Flat_MROA.ubulk") && u.includes("/Game/Portkey/Shared/T_Flat_MROA"));
  for (let i = 0; i < n; i++) {
    const off = t.readUIntBE(at + 10 * i, 5), len = t.readUIntBE(at + 10 * i + 5, 5), out = [];
    for (let k = off / bs; k < Math.ceil((off + len) / bs); k++) { const p = bl + 12 * k, o = t.readUIntLE(p, 5); out.push(u.subarray(o, o + t.readUIntLE(p + 5, 3))); }
    assert.ok(require("crypto").createHash("sha1").update(Buffer.concat(out).subarray(0, len)).digest().equals(t.subarray(meta + 33 * i, meta + 33 * i + 20)), `ชิ้น ${i} เสีย`);
  }
  for (const f of ["Portkey_Bag/server/main.js", "Portkey_Gnome/server/main.js"]) assert.ok(fs.readFileSync(path.join(repo, f), "utf8").includes('"/Game/Portkey/Shared/T_Flat_MROA.T_Flat_MROA"'), f);
});
test("ประกาศ exports api ไว้ ไม่งั้นระบบอื่นอ่านเลขเวอร์ชันไม่ได้", () => { assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).mafiahub.exports, ["api"]); });
test("ไฟล์ที่ package.json เรียกมีจริง · เลขเวอร์ชันตรงกัน", () => {
  const p = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  for (const f of [...p.mafiahub.serverScripts, ...p.mafiahub.clientScripts]) assert.ok(fs.readFileSync(path.join(root, f), "utf8").includes(`v${p.version}`), f);
  assert.ok(fs.readFileSync(path.join(root, "server/main.js"), "utf8").includes(`VERSION = "${p.version}"`));
  assert.ok(fs.readFileSync(path.join(root, "CHANGELOG.md"), "utf8").includes(`## v${p.version}`));
});
console.log(`${ok}/${n}`); process.exit(ok === n ? 0 : 1);
