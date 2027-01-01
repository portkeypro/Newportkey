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
for (const N of ["RoseBouquet", "DaisyBouquet", "LaceParasol", "BlackUmbrella", "LaceFan", "MoonLantern", "Backpack", "BookSatchel", "SatchelStrap", "DoctorBag", "VelvetBag", "ManRobeG", "ManRobeH", "ManRobeR", "ManRobeS"]) test(`${N}: ทุกชิ้นตรงกับสารบัญ และมีค่าที่ Hogwarts Legacy ต้องอ่านเพิ่ม`, () => {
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
/** ทุกชิ้นในชุดไฟล์ (ตรวจแฮชทีละชิ้น) → [{ id, type, b }] */
function chunksOf(name) {
  const t = fs.readFileSync(path.join(root, `paks/${name}.utoc`)), u = fs.readFileSync(path.join(root, `paks/${name}.ucas`)), n = t.readUInt32LE(24), bs = t.readUInt32LE(44), at = 144 + 12 * n, bl = at + 10 * n, meta = t.length - 33 * n;
  return Array.from({ length: n }, (_, i) => {
    const off = t.readUIntBE(at + 10 * i, 5), len = t.readUIntBE(at + 10 * i + 5, 5), out = [];
    for (let k = off / bs; k < Math.ceil((off + len) / bs); k++) { const p = bl + 12 * k, o = t.readUIntLE(p, 5), z = t.readUIntLE(p + 5, 3); assert.strictEqual(t[p + 11], 0); assert.ok(o + z <= u.length); out.push(u.subarray(o, o + z)); }
    const b = Buffer.concat(out).subarray(0, len);
    assert.ok(require("crypto").createHash("sha1").update(b).digest().equals(t.subarray(meta + 33 * i, meta + 33 * i + 20)), `ชิ้น ${i} เสีย`);
    return { id: t.readBigUInt64LE(144 + 12 * i), type: t[144 + 12 * i + 11], b };
  });
}
const importsOf = (b) => { const a = b.readInt32LE(40), z = b.readInt32LE(44), out = []; for (let p = a; p < z; p += 8) out.push(b.readBigUInt64LE(p)); return out; };
const CL = "/Game/RiggedObjects/Characters/Human/Clothing/", VF = `${CL}Upper_F/Jacket_ArcaneVest01/`, VM = `${CL}Upper_M/Jacket_ArcaneVest01/`, GA76 = "/Game/Data/GearAppearances/Outfit/DA_GA_Outfit_076_F";
/** ชื่อทั้งหมดในไฟล์หนึ่งชิ้น */
const namesOf = (b) => { const out = [], end = b.readInt32LE(24) + b.readInt32LE(28); for (let p = b.readInt32LE(24); p < end;) { const l = b.readUInt16BE(p); out.push(b.toString("latin1", p + 2, p + 2 + l)); p += 2 + l; } return out; };
const VESTP = ["portkeyvest_p", "portkeyvestboy_p"], vestPkgs = (n = VESTP) => n.flatMap((k) => chunksOf(k)).filter((x) => x.type === 2).map((x) => ({ ...x, names: namesOf(x.b) }));
const pubOf = (b) => { const out = []; for (let p = b.readInt32LE(44); p < b.readInt32LE(48); p += 72) out.push(b.readBigUInt64LE(p + 56)); return out.filter((v) => v !== 0xffffffffffffffffn); };
test("ชุดกั๊ก: ทับไฟล์เดิมของ 076 ครบสาย ไม่มีไฟล์ชื่อใหม่ และไม่แตะ 052", () => {
  const all = vestPkgs(), toc = VESTP.map((k) => fs.readFileSync(path.join(root, `paks/${k}.utoc`), "latin1")).join("");
  const want = [GA76, GA76.replace(/F$/, "M"), `${VM}DA_HUM_M_Upp_ArcaneVest01_Master`, `${VF}DA_HUM_F_Upp_ArcaneVest01_Master`, `${VF}SK_HUM_F_Upp_ArcaneVest01_Master`, `${VF}SK_HUM_F_Upp_ArcaneVest01_Master_A`, ...["", "_A", "_B"].map((k) => `${VM}SK_HUM_M_Upp_ArcaneVest01_Master${k}`), ...["D", "N", "MROA"].map((k) => `${VM}Textures/T_HUM_M_Upp_ArcaneVest01_${k}`)];
  assert.strictEqual(all.length, want.length);
  for (const w of want) { const f = w.split("/").pop(); assert.ok(toc.includes(`${f}.uasset`), f); assert.ok(all.some((x) => x.names.includes(w) && x.names.includes(f)), w); }
  for (const x of all) assert.ok(!x.names.some((n) => /Portkey|Outfit_052|CasualShirt|StuUni/.test(n)), x.names[0]);
  for (const f of fs.readdirSync(path.join(root, "paks")).filter((x) => x.endsWith(".ucas") && !VESTP.includes(x.slice(0, -5)))) assert.ok(!fs.readFileSync(path.join(root, "paks", f)).includes("GearAppearances/Outfit/DA_GA_Outfit_076"), f);
  assert.strictEqual(VESTP.flatMap((k) => chunksOf(k)).filter((x) => x.type === 3).length, 3); // ลาย 3
  const ids = VESTP.flatMap((k) => chunksOf(k)).filter((x) => x.type !== 10).map((x) => `${x.id}-${x.type}`); assert.strictEqual(new Set(ids).size, ids.length, "สองไฟล์ทับชิ้นเดียวกัน");
  for (const f of fs.readdirSync(path.join(root, "paks"))) assert.ok(fs.statSync(path.join(root, "paks", f)).size < 95e6, `${f} ใหญ่เกินที่ GitHub รับ`);
});
for (const [G, pak, nSk] of [["F", "portkeyvest_p", 2], ["M", "portkeyvestboy_p", 3]]) test(`ชุดกั๊ก ${G}: ชุด → ชิ้นส่วน → โมเดล → เนื้อผ้าเดิม ต่อกันครบ · แขนสั้น · ค่าสีต่างกันทุกบ้าน`, () => {
  const all = vestPkgs([pak]), id = GA76.replace(/F$/, G);
  const da = all.find((x) => x.names.includes("CharacterPieceType")), ga = all.find((x) => x.names.includes("OutfitItems")), sk = all.filter((x) => x.names.some((n) => new RegExp(`^SK_HUM_${G}`).test(n)) && x !== da); assert.ok(ga.names.includes(id)); assert.strictEqual(sk.length, nSk);
  assert.ok(importsOf(ga.b).includes(pubOf(da.b)[0])); for (const s of sk) { assert.ok(pubOf(s.b).some((v) => importsOf(da.b).includes(v))); assert.ok(s.names.includes(`${VM}Materials/MI_HUM_M_Upp_ArcaneVest01`)); }
  // v1.0.23 ผิวแขน: เกมเลือกแขนเปล่าตามช่อง SleeveLength ของเสื้อ (ไม่มีช่องนี้ = แขนยาว ต้นแขนหาย) · ต้องเป็นของเสื้อเอง ไม่ใช่ของกฎเสื้อคลุม
  const N = (d, ...k) => Buffer.concat(k.map((n) => { const o = Buffer.alloc(8), q = d.names.indexOf(n); assert.ok(q >= 0, n); o.writeUInt32LE(q, 0); return o; })), body = da.b.readInt32LE(56), sl = da.b.indexOf(N(da, "SleeveLength", "EnumProperty"), body);
  assert.strictEqual(sl, da.b.indexOf(N(da, "DefaultMesh", "ObjectProperty"), body) - 41); assert.ok(da.b.subarray(sl + 33, sl + 41).equals(N(da, "ESleeveLengthEnum::SLEEVE_LENGTH_SHORT")));
  // ใส่เสื้อคลุมแบบไหนก็ต้องมีโมเดล (เดิมคลุมแบบปิดซ่อนเสื้อ แต่กางเกง/กระโปรงอยู่ในเสื้อแล้ว)
  const mk = N(da, "Mesh", "ObjectProperty"); let meshes = 0; for (let p = da.b.indexOf(mk, body); p >= 0; p = da.b.indexOf(mk, p + 8)) { meshes++; assert.ok(da.b.readInt32LE(p + 25) < 0, "กฎเสื้อคลุมไม่มีโมเดล"); } assert.ok(meshes >= 2);
  // UV scale: ค่าตั้งต้น 1 (กริฟฟินดอร์) + 4 บ้านไม่ซ้ำกัน
  const i = ga.names.indexOf("UV scale"); assert.ok(i >= 0); const key = Buffer.alloc(8); key.writeUInt32LE(i, 0); const v = []; for (let p = ga.b.indexOf(key, ga.b.readInt32LE(56)); p >= 0; p = ga.b.indexOf(key, p + 8)) v.push(ga.b.readFloatLE(p + 8));
  assert.strictEqual(v.length, 5); assert.strictEqual(v[0], 1); assert.strictEqual(v[1], 1); assert.strictEqual(new Set(v.slice(1)).size, 4); assert.ok(v.every((x) => x >= 1 && x < 1.02));
  // รองเท้ารวมในโมเดลชุดแล้ว ช่องรองเท้าเดิมต้องไม่มี ไม่งั้นซ้อนสองคู่ · เหลือ เสื้อ + ถุงเท้า
  const has = (n) => { const j = ga.names.indexOf(n), k = Buffer.alloc(8); if (j < 0) return false; k.writeUInt32LE(j, 0); return ga.b.indexOf(k, ga.b.readInt32LE(56)) >= 0; }; assert.ok(has("Upper") && !has("Socks") && !has("Shoes") && !has("Lower"), "v1.0.24 ถุงน่องเดิมต้องไม่มี ไม่งั้นขาจริงไม่ขึ้น");
  for (const h of ["GRYFFINDOR", "HUFFLEPUFF", "RAVENCLAW", "SLYTHERIN"]) assert.ok(ga.names.includes(`EGearHouseID::HOUSE_${h}`), h);
});
// ---- v1.0.18 ชุดเอี๊ยม + ผ้าคลุมไหล่ + เบเรต์ ----
const SETP = {
  portkeypinafore_p: { ga: "/Game/Data/GearAppearances/Outfit/DA_GA_Outfit_106_F", dir: `${CL}Upper_F/Jacket_PeriodDress01/`, sk: ["", "_A", "_B", "_C"].map((k) => `SK_HUM_F_Upp_PeriodDress01_Master${k}`), tx: ["D", "N", "SRO", "I", "IB"].map((k) => `T_HUM_F_Upp_PeriodDress01_${k}`) },
  portkeyboyset_p: { ga: "/Game/Data/GearAppearances/Outfit/DA_GA_Outfit_106_M", dir: `${CL}Upper_M/Jacket_PortraitJacket01/`, sk: ["", "_A", "_B", "_C"].map((k) => `SK_HUM_M_Upp_PortraitJacket01_Master${k}`), tx: ["D", "N", "SRO", "I", "IB"].map((k) => `T_HUM_M_Upp_PortraitJacket01_${k}`) },
  portkeycapelet_p: { ga: "/Game/Data/GearAppearances/Back/DA_GA_Back_006_F", dir: `${CL}Robe_F/DruidCape/`, ga2: "DA_GA_Back_006_M", sk: ["SK_hum_f_robe_druidcape_master_clothjoint", "sk_hum_m_robe_druidcape_master_clothjoint"], tx: ["D", "N", "MRO"].map((k) => `T_HUM_F_Robe_DruidCape_${k}`) },
  portkeyberet_p: { ga: "/Game/Data/GearAppearances/Head/DA_GA_Head_046_F", dir: `${CL}Hat_F/Beret01/`, ga2: "DA_GA_Head_046_M", sk: ["SK_HUM_F_Hat_Beret01_Master", "SK_HUM_M_Hat_Beret01_Master"], da: ["DA_HUM_F_Hat_Beret01_Master", "DA_HUM_M_Hat_Beret01_Master"], tx: ["D", "N", "SRO", "I", "IB"].map((k) => `T_HUM_F_Hat_Beret01_${k}`) },
};
const pkgsOf = (n) => chunksOf(n).filter((x) => x.type === 2).map((x) => ({ ...x, names: namesOf(x.b), low: namesOf(x.b).map((y) => y.toLowerCase()) }));
for (const [n, c] of Object.entries(SETP)) test(`${n}: ทุกชิ้นไม่เสีย · ทับไฟล์เดิมของเกมครบ ไม่มีชื่อใหม่ · ไม่ซ้ำกับไฟล์ชุดอื่น`, () => {
  const all = pkgsOf(n), toc = fs.readFileSync(path.join(root, `paks/${n}.utoc`), "latin1").toLowerCase(), files = [...c.sk, ...c.tx, c.ga.split("/").pop(), ...(c.ga2 ? [c.ga2] : []), ...(c.da || [])];
  assert.strictEqual(all.length, files.length); assert.strictEqual(chunksOf(n).filter((x) => x.type === 3).length, c.tx.length);
  for (const f of files) { assert.ok(toc.includes(`${f.toLowerCase()}.uasset`), f); assert.ok(all.some((x) => x.low.includes(f.toLowerCase())), f); }
  for (const x of all) assert.ok(!x.names.some((y) => /Portkey/i.test(y)), x.names[0]);
  // โมเดลยังใช้เนื้อผ้าเดิมของเกมในโฟลเดอร์เดียวกัน
  for (const k of c.sk) { const m = all.find((x) => x.low.includes(k.toLowerCase()) && x.names.includes("SkeletalMeshLODInfo")); assert.ok(m && m.low.some((y) => y.startsWith(`${c.dir}materials/mi_`.toLowerCase())), k); }
  const idsOf = (o) => { const u = fs.readFileSync(path.join(root, `paks/${o}.utoc`)); return Array.from({ length: u.readUInt32LE(24) }, (_, i) => u.subarray(144 + 12 * i, 156 + 12 * i)).filter((x) => x[11] !== 10).map((x) => x.toString("hex")); }, ids = new Set(idsOf(n));
  for (const o of fs.readdirSync(path.join(root, "paks")).filter((x) => x.endsWith(".utoc") && x !== `${n}.utoc`)) for (const x of idsOf(o.slice(0, -5))) assert.ok(!ids.has(x), `${o} ทับชิ้นเดียวกัน`);
  for (const e of ["pak", "ucas", "utoc"]) assert.ok(fs.statSync(path.join(root, `paks/${n}.${e}`)).size < 95e6);
});
test("v1.0.26 เบเรต์: แบบหมวก C ทั้งหญิงและชาย ผมไม่สลับเป็นทรงใส่หมวก · ยังซ่อนหมวกตอนใส่ฮู้ด", () => {
  for (const n of SETP.portkeyberet_p.da) {
    const d = pkgsOf("portkeyberet_p").find((x) => x.names.includes("HatType") && x.low.some((y) => y.endsWith(`/${n.toLowerCase()}`))); assert.ok(d, n);
    const key = (...k) => Buffer.concat(k.map((y) => { const b = Buffer.alloc(8), i = d.names.indexOf(y); assert.ok(i >= 0, y); b.writeUInt32LE(i, 0); return b; }));
    const body = d.b.readInt32LE(56), head = key("HatType", "EnumProperty"), at = d.b.indexOf(head, body), own = d.b.indexOf(key("DefaultMesh", "ObjectProperty"), body);
    assert.ok(at > 0 && own === at + 41, "ช่องแบบหมวกต้องอยู่ระดับเดียวกับโมเดล ไม่ใช่ในกฎ"); assert.ok(d.b.subarray(at + 33, at + 41).equals(key("EHatTypeEnum::HAT_TYPE_C")));
    assert.ok(d.names.includes("CC.Rules.HoodUp"));
  }
});
test("ชุดเอี๊ยม ผ้าคลุม เบเรต์: มีสีครบ 4 บ้าน · รองเท้าอยู่ในชุดแล้ว · ผ้าคลุมเลื่อนลายไม่ซ้ำกัน", () => {
  const floats = (ga, name) => { const i = ga.names.indexOf(name), key = Buffer.alloc(8), v = []; assert.ok(i >= 0, name); key.writeUInt32LE(i, 0); for (let p = ga.b.indexOf(key, ga.b.readInt32LE(56)); p >= 0; p = ga.b.indexOf(key, p + 8)) v.push(ga.b.readFloatLE(p + 8)); return v; };
  for (const [n, c] of Object.entries(SETP)) {
    const ga = pkgsOf(n).find((x) => x.names.includes("OutfitItems") && x.names.includes(c.ga)); assert.ok(ga, n);
    for (const h of ["GRYFFINDOR", "HUFFLEPUFF", "RAVENCLAW", "SLYTHERIN"]) assert.ok(ga.names.includes(`EGearHouseID::HOUSE_${h}`), `${n} ${h}`);
    if (n === "portkeycapelet_p") { const v = floats(ga, "UV scale"); assert.strictEqual(v.length, 5); assert.strictEqual(new Set(v.slice(1)).size, 4); assert.ok(v.every((x) => x >= 1 && x < 1.01)); }
    if (n === "portkeypinafore_p") { const has = (k) => { const j = ga.names.indexOf(k), b = Buffer.alloc(8); if (j < 0) return false; b.writeUInt32LE(j, 0); return ga.b.indexOf(b, ga.b.readInt32LE(56)) >= 0; }; assert.ok(has("Upper") && !has("Socks") && !has("Shoes"), "ถุงเท้าเดิมต้องไม่มี ไม่งั้นขาจริงไม่ขึ้น"); }
    if (n === "portkeyboyset_p") { const has = (k) => { const j = ga.names.indexOf(k), b = Buffer.alloc(8); if (j < 0) return false; b.writeUInt32LE(j, 0); return ga.b.indexOf(b, ga.b.readInt32LE(56)) >= 0; }; assert.ok(has("Upper") && !has("Shoes") && !has("Socks") && !has("Lower"), "รองเท้าและกางเกงอยู่ในชุดแล้ว ต้องไม่ซ้อน"); }
    if (n === "portkeypinafore_p" || n === "portkeyboyset_p") { const v = floats(ga, "Overlay_Opacity[1]"); assert.ok(v.length >= 1 && v.every((x) => x === 0), `${n} ผ้าเทาของเกมต้องไม่ทับสี ${v}`); }
  }
});
test("ชุดเอี๊ยม: ทุกช่องสีในแผ่นลาย (รวมตราบ้าน) มีสีกำหนดครบทุกบ้าน · ตราแต่ละบ้านไม่เหมือนกัน", () => {
  const all = pkgsOf("portkeypinafore_p"), ga = all.find((x) => x.names.includes("OutfitItems")), map = chunksOf("portkeypinafore_p").filter((x) => x.type === 3).map((x) => x.b).find((b) => b.length === 1392640);
  assert.ok(map, "แผ่นช่องสี"); const used = new Set(map.subarray(0, 1024 * 1024)), look = [0, 1, 2, 3].map(() => []); assert.ok(used.size > 5 && !used.has(0) && Math.max(...used) <= 15);
  for (const z of used) for (const k of ["Color_Tint_High", "Color_Tint_Low"]) {
    const i = ga.names.indexOf(`${k}[${z}]`), key = Buffer.alloc(8), v = []; assert.ok(i >= 0, `${k}[${z}]`); key.writeUInt32LE(i, 0);
    for (let p = ga.b.indexOf(key, ga.b.readInt32LE(56)); p >= 0; p = ga.b.indexOf(key, p + 8)) if (ga.b.readFloatLE(p + 20) === 1) /* ท้ายค่าสีเป็น 1 เสมอ ไม่ใช่เลขขนาดข้อมูลที่บังเอิญตรงกับลำดับชื่อ */ v.push([0, 4, 8].map((o) => ga.b.readFloatLE(p + 8 + o)));
    assert.strictEqual(v.length, 5, `${k}[${z}] ต้องมีค่าตั้งต้น + 4 บ้าน`); assert.ok(v.flat().every((x) => x >= 0 && x <= 1));
    const light = v.slice(1).map((c) => c[0] + c[1] + c[2] > 1.8); if (![1, 3, 5, 7].includes(z)) light.forEach((x, h) => look[h].push(x ? 1 : 0));
  }
  assert.strictEqual(new Set(look.map((x) => x.join(""))).size, 4, "ตรา 4 บ้านต้องต่างกัน");
});
// ---- v1.0.24 ชุดกั๊กแขนยาว + ถุงน่อง (ทับ 054) ----
test("portkeylongvest_p: ทับไฟล์เดิมครบ ไม่ซ้ำไฟล์ชุดอื่น · หญิงมีถุงน่อง ไม่มีรองเท้า/กระโปรงซ้อน · แขนยาว · ชายยังต่อกันครบ", () => {
  const n = "portkeylongvest_p", all = pkgsOf(n), d = (g) => `${CL}Upper_${g}/Jacket_WinterSweater/`, ga = (g) => `/Game/Data/GearAppearances/Outfit/DA_GA_Outfit_054_${g}`, toc = fs.readFileSync(path.join(root, `paks/${n}.utoc`), "latin1").toLowerCase();
  const want = [ga("F"), ga("M"), `${d("F")}DA_HUM_F_Upp_WinterSweater_Master`, ...["F", "M"].flatMap((g) => ["", "_A"].map((k) => `${d(g)}SK_HUM_${g}_Upp_WinterSweater_Master${k}`))];
  assert.strictEqual(all.length, 12); assert.strictEqual(chunksOf(n).filter((x) => x.type === 3).length, 7); // ลาย 5 + โมเดลชาย 2 (เกมเก็บ LOD แยก)
  for (const w of want) { assert.ok(toc.includes(`${w.split("/").pop().toLowerCase()}.uasset`), w); assert.ok(all.some((x) => x.low.includes(w.toLowerCase())), w); }
  for (const x of all) assert.ok(!x.names.some((y) => /Portkey/i.test(y)), x.names[0]);
  const idsOf = (o) => chunksOf(o).filter((x) => x.type !== 10).map((x) => `${x.id}-${x.type}`), ids = new Set(idsOf(n)); assert.strictEqual(ids.size, 19);
  for (const o of fs.readdirSync(path.join(root, "paks")).filter((x) => x.endsWith(".utoc") && x !== `${n}.utoc`)) { const u = fs.readFileSync(path.join(root, "paks", o)); for (let i = 0; i < u.readUInt32LE(24); i++) assert.ok(!ids.has(`${u.readBigUInt64LE(144 + 12 * i)}-${u[144 + 12 * i + 11]}`), `${o} ทับชิ้นเดียวกัน`); }
  const gf = all.find((x) => x.names.includes(ga("F")) && x.names.includes("OutfitItems")), da = all.find((x) => x.names.includes("CharacterPieceType")), has = (x, k) => { const j = x.names.indexOf(k), b = Buffer.alloc(8); if (j < 0) return false; b.writeUInt32LE(j, 0); return x.b.indexOf(b, x.b.readInt32LE(56)) >= 0; };
  assert.ok(has(gf, "Upper") && has(gf, "Socks") && !has(gf, "Shoes") && !has(gf, "Lower")); assert.ok(importsOf(gf.b).includes(pubOf(da.b)[0]));
  for (const h of ["GRYFFINDOR", "HUFFLEPUFF", "RAVENCLAW", "SLYTHERIN"]) assert.ok(gf.names.includes(`EGearHouseID::HOUSE_${h}`), h);
  const body = da.b.readInt32LE(56), key = (k) => { const b = Buffer.alloc(8); b.writeUInt32LE(da.names.indexOf(k), 0); return b; };
  assert.notStrictEqual(da.b.readUInt32LE(da.b.indexOf(key("DefaultMesh"), body) - 8), da.names.indexOf("ESleeveLengthEnum::SLEEVE_LENGTH_SHORT"), "แขนยาวต้องไม่ตั้งเป็นแขนสั้น");
  for (const e of ["pak", "ucas", "utoc"]) assert.ok(fs.statSync(path.join(root, `paks/${n}.${e}`)).size < 95e6);
});
/** เซิร์ฟ + เครื่องผู้เล่นจำลองของ /vestcheck */
function vest(o = {}) {
  const vm = require("vm"), chat = [], sv = {}, cl = {}, spawned = [], gone = [], timers = [];
  const p = { id: 7, house: "Ravenclaw", gender: "female", gear: { equipped: () => (o.gear === undefined ? { Outfit: { itemId: "Outfit_076_Epic" } } : o.gear) }, emit: (n, d) => { if (!o.silent) cl[n](d); }, ...o.p };
  const con = { log() {}, warn() {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, "server/main.js"), "utf8"), { console: con, Date, Exports: { register() {} }, Chat: { sendToPlayer: (_, t, x) => chat.push([t, x.color === 0xe0b04fff]) }, Events: { on: (n, f) => { const old = sv[n]; sv[n] = old ? (...x) => { old(...x); f(...x); } : f; }, onClient: (n, f) => { sv[n] = f; } } });
  vm.runInNewContext(fs.readFileSync(path.join(root, "client/main.js"), "utf8"), { console: con, Math, Number, setTimeout: (f) => timers.push(f), clearTimeout() {}, LocalPlayer: { getPosition: () => { if (o.noPos) throw new Error("x"); return { x: 0, y: 0, z: 100 }; }, getRotation: () => ({ yaw: 0 }) }, Blueprints: { spawnMesh: (m, ...a) => { spawned.push([m, a]); return (o.load || [11])[spawned.length - 1] || 0; }, destroy: (h) => gone.push(h) }, Events: { on: (n, f) => { cl[n] = f; }, emitServer: (n, d) => sv[n](p, d) } });
  return { p, sv, chat, spawned, gone, timers, text: () => chat.map((x) => x[0]).join("\n") };
}
test("/vestcheck: บอกรุ่น ชุด บ้าน และโมเดลเปิดได้ · ของโชว์หายเองครบ", () => {
  const w = vest(); w.sv.chatCommand(w.p, "/vestcheck", "vestcheck");
  assert.match(w.text(), /v1\.0\.\d+[\s\S]*Outfit_076_Epic OK[\s\S]*Ravenclaw[\s\S]*Red vest dress with SHORT sleeves[\s\S]*new files OK/); assert.ok(w.chat.every((x) => x[1]));
  assert.ok(!/[^\x20-\x7e\n]/.test(w.text()), "แชทในเกมไม่มีฟอนต์ไทย"); assert.strictEqual(w.spawned[0][1][2], 10); w.timers[0](); assert.deepStrictEqual([...w.gone], [11]);
  const utoc = fs.readFileSync(path.join(root, "paks/portkeyvest_p.ucas")); for (const [m] of w.spawned) assert.ok(utoc.includes(m.split(".")[0]), m);
});
test("/vestcheck: ใส่ชุดอื่น ไม่มีบ้าน ตัวละครชาย โมเดลไม่โหลด หรือเครื่องลองไม่ได้ = บอกตรงจุด", () => {
  let w = vest({ gear: { Outfit: { itemId: "Outfit_030_Common" } }, p: { house: "Unaffiliated", gender: "male" }, load: [0] }); w.sv.chatCommand(w.p, "", "vestcheck");
  for (const r of [/wear Outfit 076/, /House: none/, /Files: NOT loaded/]) assert.match(w.text(), r);
  w = vest({ gear: {} }); w.sv.chatCommand(w.p, "", "vestcheck"); assert.match(w.text(), /Outfit: none/);
  w = vest({ p: { gear: null }, noPos: true }); w.sv.chatCommand(w.p, "", "vestcheck"); assert.match(w.text(), /could not read it[\s\S]*could not test on your PC/);
});
test("v1.0.23 /vestcheck ตัวละครชาย: โชว์โมเดลของผู้ชาย มีในไฟล์ของเราจริง", () => {
  const w = vest({ p: { gender: "male" } }); w.sv.chatCommand(w.p, "/vestcheck", "vestcheck"); assert.match(w.text(), /boys' model[\s\S]*shorts above the knee/); assert.ok(w.chat.every((x) => x[1]), w.text()); assert.ok(!/[^\x20-\x7e\n]/.test(w.text()));
  assert.strictEqual(w.spawned.length, 1); const m = w.spawned[0][0]; assert.match(m, /Upper_M\/Jacket_ArcaneVest01\/SK_HUM_M_/); assert.ok(vestPkgs(["portkeyvestboy_p"]).some((x) => x.names.includes(m.split(".")[0])), m);
});
test("/vestcheck: ใส่ผ่านชุดตัวแทนที่โชว์หน้าตา 076 = OK · ตัวแทนที่ไม่ได้ใส่อยู่ไม่นับ", () => {
  const gear = { Outfit: { itemId: "Outfit_030_Common" } }, row = (equipped) => ({ inventory: { list: () => [null, { itemId: "Outfit_030_Common", equipped, appearanceOverride: "Outfit_076_Legendary" }] } });
  let w = vest({ gear, p: row(true) }); w.sv.chatCommand(w.p, "", "vestcheck"); assert.match(w.text(), /Outfit_076_Legendary OK/);
  w = vest({ gear, p: row(false) }); w.sv.chatCommand(w.p, "", "vestcheck"); assert.match(w.text(), /wear Outfit 076/);
});
test("/vestcheck: คำสั่งอื่นไม่ทำอะไร · คำตอบที่ไม่ได้ถาม ส่งซ้ำ หรือข้อมูลเพี้ยน ไม่ทำให้พังหรือแชทรก", () => {
  const w = vest({ silent: true }); w.sv.chatCommand(w.p, "", "other"); w.sv["pkmodels:vest"](w.p, { ok: true }); assert.strictEqual(w.chat.length, 0);
  w.sv.chatCommand(w.p, "", "vestcheck"); const n = w.chat.length; w.sv["pkmodels:vest"](w.p, "{bad"); w.sv["pkmodels:vest"](w.p, { ok: true }); assert.strictEqual(w.chat.length, n + 1);
  w.sv.chatCommand(w.p, "", "vestcheck"); const k = w.chat.length; w.sv.playerDisconnected(w.p); w.sv["pkmodels:vest"](w.p, { ok: true }); assert.strictEqual(w.chat.length, k);
});
const WORE = { Outfit: { itemId: "Outfit_106_Epic" }, Back: { itemId: "Back_006_Common" }, Head: { itemId: "Head_046_Basic" } };
test("/setcheck: ใส่ครบ 3 ชิ้น = OK หมด · โมเดลโชว์ตรงกับไฟล์ในชุด หายเองครบ", () => {
  const w = vest({ gear: WORE, load: [11, 12, 13] }); w.sv.chatCommand(w.p, "/setcheck", "setcheck");
  assert.match(w.text(), /v1\.0\.\d+[\s\S]*Dress: Outfit_106_Epic OK[\s\S]*Cape: Back_006_Common OK[\s\S]*Beret: Head_046_Basic OK[\s\S]*Files: 3 models[\s\S]*crest at chest height/); assert.ok(w.chat.every((x) => x[1]), w.text()); assert.ok(!/[^\x20-\x7e\n]/.test(w.text()));
  assert.match(w.text(), /your hairstyle should stay the same/);
  assert.strictEqual(w.spawned.length, 3); w.timers[0](); assert.deepStrictEqual([...w.gone], [11, 12, 13]);
  const names = Object.keys(SETP).flatMap((n) => pkgsOf(n).flatMap((x) => x.low)); for (const [m] of w.spawned) assert.ok(names.includes(m.split(".")[0].toLowerCase()), m);
});
test("/setcheck: ชิ้นที่ไม่ได้ใส่ ตัวแทน โมเดลไม่โหลด ผู้ชาย เครื่องลองไม่ได้ ข้อมูลเพี้ยน = บอกตรงจุด ไม่พัง", () => {
  let w = vest({ gear: { Back: { itemId: "Back_003_Common" } }, load: [11, 0, 13], p: { gender: "male", inventory: { list: () => [null, { itemId: "Back_003_Common", equipped: true, appearanceOverride: "Back_006_Common" }] } } }); w.sv.chatCommand(w.p, "", "setcheck");
  assert.ok(!/female/.test(w.text())); for (const r of [/Dress: none -> wear Outfit 106/, /Cape: Back_006_Common OK/, /Beret: none/, /NOT loaded: Cape ->/]) assert.match(w.text(), r);
  w = vest({ p: { gear: null }, noPos: true }); w.sv.chatCommand(w.p, "", "setcheck"); assert.match(w.text(), /Dress: could not read it[\s\S]*could not test on your PC/);
  w = vest({ silent: true }); w.sv["pkmodels:set"](w.p, { ok: [true] }); assert.strictEqual(w.chat.length, 0); w.sv.chatCommand(w.p, "", "setcheck"); const k = w.chat.length; w.sv["pkmodels:set"](w.p, "{bad"); w.sv["pkmodels:set"](w.p, { ok: [] }); assert.strictEqual(w.chat.length, k + 1);
});
test("v1.0.22 /setcheck ตัวละครชาย: โชว์โมเดลของผู้ชาย มีในไฟล์ของเราจริง", () => {
  const w = vest({ gear: WORE, load: [11, 12, 13], p: { gender: "male" } }); w.sv.chatCommand(w.p, "/setcheck", "setcheck");
  assert.match(w.text(), /3 boys' models[\s\S]*vest with a crest[\s\S]*trousers[\s\S]*full-width house crest right below it/); assert.ok(w.chat.every((x) => x[1]), w.text()); assert.ok(!/[^\x20-\x7e\n]/.test(w.text()));
  const names = Object.keys(SETP).flatMap((n) => pkgsOf(n).flatMap((x) => x.low)); assert.strictEqual(w.spawned.length, 3);
  for (const [m] of w.spawned) { assert.match(m, /_M\//); assert.ok(names.includes(m.split(".")[0].toLowerCase()), m); }
});
test("v1.0.24 /dresscheck1 2 3: โชว์โมเดลตรงชุด ตรงเพศ มีในไฟล์ของเราจริง · ใส่ผิดชุดบอกรหัสถูก · ชื่อเดิมได้ผลเหมือนกัน", () => {
  const long = pkgsOf("portkeylongvest_p").flatMap((x) => x.low);
  for (const g of ["female", "male"]) {
    const w = vest({ gear: { Outfit: { itemId: "Outfit_054_Common" } }, p: { gender: g } }); w.sv.chatCommand(w.p, "/dresscheck3", "dresscheck3");
    assert.match(w.text(), g === "male" ? /Outfit_054_Common OK[\s\S]*winter sweater for boys/ : /Outfit_054_Common OK[\s\S]*LONG sleeves/); assert.ok(w.chat.every((x) => x[1]), w.text()); assert.ok(!/[^\x20-\x7e\n]/.test(w.text()));
    assert.strictEqual(w.spawned.length, 1); assert.match(w.spawned[0][0], g === "male" ? /SK_HUM_M_/ : /SK_HUM_F_/); assert.ok(long.includes(w.spawned[0][0].split(".")[0].toLowerCase())); w.timers[0](); assert.deepStrictEqual([...w.gone], [11]);
  }
  const w = vest(); w.sv.chatCommand(w.p, "", "dresscheck3"); assert.match(w.text(), /Outfit_076_Epic -> wear Outfit 054/);
  for (const [a, b, o] of [["vestcheck", "dresscheck1", {}], ["setcheck", "dresscheck2", { gear: WORE, load: [11, 12, 13] }]]) { const x = vest(o), y = vest(o); x.sv.chatCommand(x.p, "", a); y.sv.chatCommand(y.p, "", b); assert.ok(x.chat.length > 3); assert.strictEqual(x.text(), y.text()); }
});
/** เซิร์ฟจำลองของ /maleshow */
function show(o = {}) {
  const sv = {}, chat = [], made = [], gone = [];
  const p = { id: 7, virtualWorld: o.world || 0, location: () => { if (o.noPos) throw new Error("x"); return { x: 1000, y: 2000, z: 590, yaw: o.yaw || 0, areaId: o.area }; } };
  require("vm").runInNewContext(fs.readFileSync(path.join(root, "server/main.js"), "utf8"), { console: { log() {}, warn() {} }, Date, Math, Number, Exports: { register() {}, get: () => (o.noAdmin ? null : { can: (_, k) => k === "Portkey_Clothes.manage" && o.can !== false }) }, Chat: { sendToPlayer: (_, t, x) => chat.push([t, x.color === 0xe0b04fff]) },
    WorldObject: { create: (k, m, q) => { const r = { k, m, q, par: {}, setVirtualWorld: (...v) => { r.vw = v; }, setMaterialParam: (_, a, b) => { r.par[a] = b; return !(o.refuse || "").includes(a) || !o.refuse; } }; if (made.length === o.failAt) { made.push(null); return undefined; } made.push(r); return r; }, destroy: (k) => gone.push(k) },
    Events: { on: (n, f) => { const old = sv[n]; sv[n] = old ? (...x) => { old(...x); f(...x); } : f; }, onClient() {} } });
  return { p, sv, chat, made, gone, text: () => chat.map((x) => x[0]).join("\n"), cmd: (m, a) => sv.chatCommand(p, m, "maleshow", a) };
}
test("/maleshow: หุ่น 4 บ้านเรียงตรงหน้า หันหาคนเรียก สีมาจากไฟล์ในชุด หมดเวลาเอง", () => {
  for (const yaw of [0, 90, -135]) {
    const w = show({ yaw }); w.cmd("/maleshow"); assert.strictEqual(w.made.length, 4); assert.ok(w.chat.every((x) => x[1]), w.text()); assert.ok(!/[^\x20-\x7e\n]/.test(w.text()));
    const mx = w.made.reduce((a, r) => a + r.q.x, 0) / 4 - 1000, my = w.made.reduce((a, r) => a + r.q.y, 0) / 4 - 2000, f = yaw * Math.PI / 180;
    assert.ok(Math.abs(mx - 280 * Math.cos(f)) < 1e-6 && Math.abs(my - 280 * Math.sin(f)) < 1e-6);
    for (const r of w.made) { assert.strictEqual(r.q.z, 500); assert.ok(r.q.ttl === 300 && r.q.collision === false); const g = (r.q.yaw - 90) * Math.PI / 180; assert.ok(Math.cos(g) * Math.cos(f) + Math.sin(g) * Math.sin(f) < -0.999, "หุ่นไม่หันหาคนเรียก"); }
    for (let i = 1; i < 4; i++) assert.ok(Math.hypot(w.made[i].q.x - w.made[i - 1].q.x, w.made[i].q.y - w.made[i - 1].q.y) > 100, "หุ่นชนกัน");
  }
  const w = show(); w.cmd("/maleshow"); const shared = fs.readdirSync(path.join(root, "paks")).filter((x) => x.endsWith(".ucas")).map((x) => fs.readFileSync(path.join(root, "paks", x)));
  for (const r of w.made) for (const a of [r.m, ...Object.values(r.par)]) assert.ok(shared.some((u) => u.includes(a.split(".")[0])), a);
  assert.strictEqual(new Set(w.made.map((r) => r.m)).size, 4); assert.ok(w.made.every((r) => Object.keys(r.par).length === 3 && !r.vw));
});
test("/maleshow: เรียกซ้ำ = เก็บชุดเก่าก่อน · off และออกเกม = เก็บครบ · ในอาคาร / โลกแยกเห็นด้วย", () => {
  const w = show({ area: "Hogwarts", world: 3 }); w.cmd("/maleshow"); assert.deepStrictEqual([...w.made[0].vw], [3, "Hogwarts"]); w.cmd("/maleshow"); assert.strictEqual(w.gone.length, 4); assert.strictEqual(new Set(w.made.map((r) => r.k)).size, 8);
  w.cmd("/maleshow off", ["off"]); assert.strictEqual(w.gone.length, 8); w.cmd("/maleshow off"); assert.strictEqual(w.gone.length, 8); assert.strictEqual(w.made.length, 8); assert.match(w.text(), /removed[\s\S]*nothing to remove/);
  w.cmd("/maleshow"); w.sv.playerDisconnected(w.p); assert.strictEqual(w.gone.length, 12);
});
test("/maleshow: ไม่ใช่แอดมิน อ่านตำแหน่งไม่ได้ สร้างไม่ได้บางตัว สีไม่เข้า = บอกตรงจุด ไม่พัง", () => {
  for (const o of [{ can: false }, { noAdmin: true }]) { const w = show(o); w.cmd("/maleshow"); assert.strictEqual(w.made.length, 0); assert.match(w.text(), /admins only/); }
  let w = show({ noPos: true }); w.cmd("/maleshow"); assert.strictEqual(w.made.length, 0); assert.match(w.text(), /could not read/);
  w = show({ failAt: 1 }); w.cmd("/maleshow"); assert.match(w.text(), /FAILED: Hufflepuff[\s\S]*3 mannequins/); w.cmd("/maleshow off"); assert.strictEqual(w.gone.length, 3);
  w = show({ refuse: "Diffuse Map" }); w.cmd("/maleshow"); assert.match(w.text(), /FAILED: Gryffindor, Hufflepuff, Ravenclaw, Slytherin/); w.cmd("/maleshow off"); assert.strictEqual(w.gone.length, 4);
});
test("ประกาศ exports api ไว้ ไม่งั้นระบบอื่นอ่านเลขเวอร์ชันไม่ได้", () => { assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).mafiahub.exports, ["api"]); });
test("ไฟล์ที่ package.json เรียกมีจริง · เลขเวอร์ชันตรงกัน", () => {
  const p = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  for (const f of [...p.mafiahub.serverScripts, ...p.mafiahub.clientScripts]) assert.ok(fs.readFileSync(path.join(root, f), "utf8").includes(`v${p.version}`), f);
  assert.ok(fs.readFileSync(path.join(root, "server/main.js"), "utf8").includes(`VERSION = "${p.version}"`));
  assert.ok(fs.readFileSync(path.join(root, "CHANGELOG.md"), "utf8").includes(`## v${p.version}`));
});
console.log(`${ok}/${n}`); process.exit(ok === n ? 0 : 1);
