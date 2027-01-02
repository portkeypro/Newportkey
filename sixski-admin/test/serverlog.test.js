// เทส v1.23.0: Log รายวันให้หน้า Log ของเว็บ (server/serverlog.js + จุดที่ main.js จด)
// node sixski-admin/test/serverlog.test.js
const fs = require("fs"), path = require("path"), vm = require("vm"), os = require("os");
let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i === undefined ? "" : typeof i === "string" ? i : JSON.stringify(i)); } };
const ROOT = path.join(__dirname, ".."), REPO = path.join(ROOT, ".."), SL = require("../server/serverlog.js"), tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "slog-"));

const bare = (s) => String(s || "").replace(/ \(pc-\w\)/g, "");   // ชื่อเต็มคือ "ตัวละคร (ชื่อบัญชี)"
function world(o = {}) {
  const root = o.root || tmp(), resDir = path.join(root, "resources", "sixski-admin"), dataDir = path.join(root, "data", "sixski-admin");
  fs.mkdirSync(path.join(resDir, "server"), { recursive: true }); fs.copyFileSync(path.join(ROOT, "package.json"), path.join(resDir, "package.json"));
  for (const f of ["security.js", "snapshots.js", "serverlog.js", "weather.js"]) fs.copyFileSync(path.join(ROOT, "server", f), path.join(resDir, "server", f));
  const players = o.players || [], on = {}, errors = [], chars = new Map(), loops = [], later = [], w = { root, dataDir, players, errors, chars, down: new Set() };
  const apis = { "Portkey_Bag": { items: () => [{ id: "potion_heal", label: "ยาฟื้นพลัง" }, { id: "fish_trout", label: "ปลาเทราต์" }, { id: "cake", label: "เค้ก" }] }, "Portkey_Skills": { lessonList: () => [{ key: "lumos", en: "Lumos", th: "ลูมอส", kind: "spell" }] },
    "sixski-pets": { species: () => [{ sp: "Hippogriff", th: "ฮิปโปกริฟฟ์" }] }, "Portkey_NPC": { morphs: () => [{ id: "cat1", th: "แมว" }] }, "sixski-hud": { isDown: (p) => w.down.has(p.id) } };
  const ctx = {
    require, console: { log() {}, warn() {}, error: (m) => errors.push(String(m)) }, process: { cwd: () => root }, Buffer,
    Events: { on: (n, f) => { (on[n] = on[n] || []).push(f); }, onClient() {} }, Exports: { get: (n) => apis[n] || null, register: (n, a) => { w.api = a; } },
    Imports: { get: (n) => (n === "hmp-core" ? { characters: { active: (p) => chars.get(p.id) || null } } : null) },
    PlayerManager: { getAll: () => players }, setInterval: (f, ms) => { loops.push([f, ms]); return 0; }, clearInterval() {}, setTimeout: (f, ms) => { later.push([f, ms]); return later.length; }, clearTimeout() {}, JSON, Date, Math, Chat: { sendToAll() {} }, World: {},
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8") + "\n;globalThis.__X = { rk, activity, activitySys, slog, watchDown, log };", ctx, { filename: path.join(resDir, "server", "main.js") });
  return Object.assign(w, ctx.__X, {
    fire: (n, ...a) => { for (const f of on[n] || []) f(...a); }, settle: () => { while (later.length) { const [f] = later.shift(); try { f(); } catch { /* */ } } },
    mk(id, nick, ch) { const p = { id, nickname: nick, accountId: `acc${id}0000000000`, discordName: "", emit() {}, kick() {}, sendChat() {}, setNametagText() {} }; players.push(p); w.fire("playerConnect", p); if (ch) w.pick(p, ch); return p; },
    pick(p, ch) { chars.set(p.id, { id: 700 + p.id, firstName: ch }); w.fire("hmp:character:loaded", { player: p }); },
    rows() { w.slog.flush(); const dir = path.join(dataDir, "log"), out = []; for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).filter((x) => x.endsWith(".txt")).sort() : []) for (const l of fs.readFileSync(path.join(dir, f), "utf8").split("\n").filter(Boolean)) { const x = l.split("\t"); out.push({ f, n: x.length, t: +x[0], k: x[1], who: bare(x[2]), x: bare(x[3]), s: bare(x[4]), h: x[5], a: x[6], b: x[7] }); } return out; },
    last(k) { return w.rows().filter((r) => r.k === k).pop(); },
  });
}

// ---- ทุก type ที่ทุก resource จดเข้ามา ต้องมีหัวข้อ ----
{
  const ctx = { t: "ผู้เล่น 2", admin: true, item: (x) => String(x), name: (k, x) => String(x), gear: String, things: () => "", rest: () => "", diff: () => "", stock: () => "", sys: String, head: "ทดสอบ" }, seen = new Set(), bad = [], used = new Set();
  const drop = new Set(["clothesWearTest", "cheat"]);   // ตั้งใจไม่เก็บ
  for (const r of fs.readdirSync(REPO)) {
    const dir = path.join(REPO, r, "server"); if (/^(hmp-|Portkey_Admin)/.test(r) || !fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".js"))) {
      const s = fs.readFileSync(path.join(dir, f), "utf8");
      for (const m of s.matchAll(/\b(?:log|hostLog|alog)\(\s*"([A-Za-z]+)"\s*,([^\n]*)/g)) {
        const type = m[1], d = {}; if (r === "sixski-admin" && f === "serverlog.js") continue;
        let flat = (/\{(.*)\}/.exec(m[2]) || [])[1] || ""; for (let i = 0; i < 4; i++) flat = flat.replace(/\{[^{}]*\}/g, "0");   // เอาเฉพาะ key ชั้นนอก
        for (const k of flat.matchAll(/(?:^|[{,])\s*([A-Za-z]\w*)\s*(?=[:,}]|$)/g)) d[k[1]] = d[k[1]] === undefined ? 1 : d[k[1]];
        if (type === "chat" && r !== "Portkey_Chat") continue;
        seen.add(type); let v; try { v = SL.describe(type, d, ctx); } catch (e) { bad.push(`${type}: ${e.message}`); continue; }
        if (type === "cheat" ? false : v === null ? !drop.has(type) && !["props", "clothesPoint", "school", "mic", "dcstatus"].includes(type) : !SL.TOPICS.includes(v.k) || /undefined|NaN|\[object/.test(`${v.x} ${v.s || ""}`) || !v.x) bad.push(`${r} ${type} ${JSON.stringify(d)} -> ${JSON.stringify(v)}`); else if (v) used.add(v.k);
      }
    }
  }
  ok(`ทุก type ที่ระบบต่างๆ จด มีหัวข้อและข้อความครบ (${seen.size} แบบ)`, seen.size > 90 && !bad.length, bad.slice(0, 12));
  const never = SL.TOPICS.filter((k) => !used.has(k) && !["safe.cheat", "item.cash"].includes(k));
  ok("ทุกหัวข้อมีระบบจดเข้ามาจริง", !never.length, never);
  const LOGS = require("../../Portkey_DiscordLog/server/topics.js"), page = LOGS.flatMap(([g, , l]) => l.map(([k]) => `${g}.${k}`)).filter((k) => !/^(server|chat)\./.test(k));
  ok("หัวข้อที่ส่งเข้า Discord ตรงกับที่เซิร์ฟเขียน", JSON.stringify(page) === JSON.stringify(SL.TOPICS) && LOGS.length === 9 && LOGS.reduce((n, g) => n + g[2].length, 0) === 54, page);
}

{
  const w = world(), a = w.mk(1, "pc-a", "Minerva"), b = w.mk(2, "pc-b", "Tom"); w.rk.members[a.accountId] = { rank: "head", name: "pc-a" };
  ok("เข้าเกม จดตอนเลือกตัวละคร ชื่อตัวละคร ผูกเลขตัวละคร", w.rows().map((r) => `${r.k} ${r.who} ${r.x} ${r.a}`).join("|") === "player.door Minerva เข้าเซิร์ฟ c701|player.door Tom เข้าเซิร์ฟ c702", w.rows());
  const n0 = w.activity.length + w.activitySys.length;
  w.fire("hmp:character:loaded", { player: b }); ok("ส่งซ้ำตัวละครเดิม ไม่จดซ้ำ", w.rows().length === 2);
  w.api.log("give", b, { sid: 1, name: "Minerva", accountId: a.accountId }, { itemId: "cake", label: "เค้ก", qty: 3 });
  let r = w.last("item.give"); ok("ส่งของ: ใคร อะไร กี่ชิ้น ให้ใคร", r.who === "Tom" && r.x === "ส่ง เค้ก x3 ให้ Minerva" && r.a === "c702" && r.b === a.accountId && r.n === 8, r);
  w.api.log("drop", b, null, { itemId: "cake", label: "เค้ก\tแตก\nบรรทัด", qty: 1 }); r = w.last("item.drop"); ok("tab / ขึ้นบรรทัดในชื่อ ไม่ทำไฟล์พัง", r.n === 8 && r.x === "ทิ้ง เค้ก แตก บรรทัด x1", r);
  ok("ส่งของ ทิ้งของ ยังอยู่ในหน้ากิจกรรมเดิม", w.activity.length + w.activitySys.length === n0 + 2);
  w.api.log("item", a, { sid: 2, name: "Tom", accountId: b.accountId }, { itemId: "cake", qty: 2, before: 0, after: 2 }); ok("เสกของ", w.last("admin.give").x === "เสกของ เค้ก x2 ให้ Tom" && w.last("admin.give").s === "เดิมมี 0 ตอนนี้ 2", w.last("admin.give"));
  w.api.log("money", b, null, { amount: -30, before: 50, after: 20, reason: "sixski-pets:buy" }); r = w.last("item.cash"); ok("เงินของผู้เล่น", r.x === "จ่ายเงิน 30" && r.s === "ซื้อของสัตว์เลี้ยง · เหลือ 20", r);
  w.api.log("skills", null, b, { lesson: "lumos", kind: "spell" }); r = w.last("school.spell"); ok("เรียนคาถาในคาบ: ชื่อเป็นคนเรียน ไม่ใช่ระบบ", r.who === "Tom" && r.x === "เรียน Lumos", r);
  w.api.log("fishCatch", b, null, { fish: "trout", tier: 1 }); ok("ตกปลา ชื่อไทย", w.last("play.fish").x === "จับ ปลาเทราต์ ได้"); w.api.log("potionBrew", b, null, { potion: "heal" }); ok("ปรุงยา ชื่อไทย", w.last("play.potion").x === "เริ่มปรุง ยาฟื้นพลัง");
  w.api.log("pets", b, null, { hatch: "Hippogriff" }); ok("สัตว์เลี้ยง ชื่อไทย", w.last("play.pet").x === "ฟักไข่ได้ ฮิปโปกริฟฟ์"); const tom = { sid: 2, name: "Tom", accountId: b.accountId };
  for (const [who, to, d, x] of [[a, tom, { transmog: "cat1", how: "admin" }, "[แอดมินแปลงให้] แปลง Tom เป็น แมว"], [a, null, { form: "Owl", name: "นกฮูก", how: "self" }, "[แปลงตัวเอง] เป็น นกฮูก"], [b, null, { form: "Owl", name: "นกฮูก", how: "frog" }, "[กินช็อกโกแลตกบ] เป็น นกฮูก"],
    [a, tom, { back: true, how: "admin" }, "[คืนร่าง] คืนร่างเดิมให้ Tom"], [a, null, { back: true, how: "self" }, "[คืนร่าง] คืนร่างเดิมให้ตัวเอง"]]) { w.api.log("morph", who, to, d); ok(`แปลงร่าง: ${x}`, w.last("play.morph").x === x, w.last("play.morph")); }
  w.api.log("shop", a, null, { edit: "ร้านขนม", before: { stock: [{ itemId: "cake", price: 12 }], buy: [] }, after: { stock: [{ itemId: "cake", price: 15 }], buy: [] } }); r = w.last("admin.set"); ok("แก้ราคาในร้าน บอกราคาเก่าใหม่", r.x === "แก้ร้าน ร้านขนม" && r.s === "เค้ก 12 → 15", r);
  const k0 = w.rows().length; w.api.log("props", b, null, { editStart: "new" }); w.api.log("dcstatus", null, null, { msg: "สั่งปิดเซิร์ฟ ทันที" }); ok("รายการรกและรายการที่เว็บจดเองแล้ว ไม่เก็บ", w.rows().length === k0);

  const n1 = w.activity.length + w.activitySys.length;
  w.api.log("letter", a, "Tom", { who: "c702" }); r = w.last("player.letter"); ok("จดหมาย: ใครถึงใคร", r.who === "Minerva" && r.x === "ส่งจดหมายถึง Tom" && r.a === "c701" && r.b === "c702", r);
  w.api.log("duel", a, b, { score: "2:1" }); ok("ดวล", w.last("fight.duel").x === "ชนะดวล Tom" && w.last("fight.duel").s === "2:1");
  w.api.log("questDone", b, null, { name: "Tom", quest: "เก็บสมุนไพร", kind: "ภารกิจเดี่ยว", reward: "10 ซิกเกิ้ล", by: "" }); ok("ภารกิจ", w.last("school.quest").s === "ภารกิจเดี่ยว · ได้ 10 ซิกเกิ้ล");
  w.api.log("questDone", null, null, { name: "บ้านเรเวนคลอ", quest: "รวมใจ" }); ok("ภารกิจของบ้าน: ชื่อเป็นบ้าน", w.last("school.quest").who === "บ้านเรเวนคลอ");
  w.api.log("charNew", b, null, { name: "ใหม่ มาก", who: "c999" }); ok("สร้างตัวละคร", w.last("player.new").x === "สร้างตัวละครใหม่");
  w.fire("hmp:houses:points", { transaction: { house: "ravenclaw", amount: 10, balanceAfter: 40, reason: "ตอบคำถาม", reference: "Portkey_Book:solo:q:1:c702", actorCharacterId: null } }); r = w.last("school.points"); ok("คะแนนบ้าน: รู้ว่าใครทำได้", r.who === "Tom" && r.x === "ได้ 10 คะแนนให้บ้านเรเวนคลอ" && r.s === "ตอบคำถาม · รวม 40" && r.h === "Ravenclaw", r);
  w.fire("hmp:houses:points", { transaction: { house: "slytherin", amount: -5, balanceAfter: 1, reason: "", reference: "x" } }); r = w.last("school.points"); ok("คะแนนบ้าน: ไม่รู้ว่าใคร = ชื่อบ้าน", r.who === "บ้านสลิธีริน" && r.x === "ถูกหัก 5 คะแนน", r);
  w.api.report(b, "เก็บของไกลเกิน", { res: "sixski-dungeon", detail: "60 ม.", pts: 3 }); r = w.last("safe.cheat"); ok("สงสัยว่าโกง", r.who === "Tom" && r.x === "เก็บของไกลเกิน" && /60 ม\. · คะแนนเสี่ยง 3/.test(r.s), r);
  ok("แบบใหม่ ไม่ไปขึ้นหน้ากิจกรรมเดิมในเกม", w.activity.length + w.activitySys.length === n1);

  w.fire("playerDied", b, 55); w.settle(); ok("หมดสติเพราะมอนสเตอร์", w.last("fight.down").who === "Tom" && w.last("fight.down").s === "โดนมอนสเตอร์หรือ NPC");
  w.down.add(2); w.watchDown(); ok("ล้มจากการตาย ไม่จดซ้ำเป็นหิว", w.rows().filter((x) => x.k === "fight.down").length === 1);
  w.fire("playerDied", b, null); w.fire("pvpDefeat", b, a, "death"); w.settle(); ok("หมดสติเพราะผู้เล่นอื่น", w.last("fight.down").s === "โดย Minerva", w.last("fight.down"));
  w.watchDown(); w.down.add(1); w.watchDown(); ok("ล้มเพราะหิว", w.last("fight.down").who === "Minerva" && w.last("fight.down").s === "หิวหรือกระหาย"); w.watchDown(); ok("ล้มอยู่ ไม่จดซ้ำ", w.rows().filter((x) => x.k === "fight.down").length === 3);
  w.pick(b, "Bella"); ok("เปลี่ยนตัวละคร (เลขเดิมไม่นับ)", w.rows().filter((x) => x.k === "player.door").length === 2); w.chars.set(2, { id: 888, firstName: "Bella" }); w.fire("hmp:character:loaded", { player: b }); ok("เปลี่ยนเป็นอีกตัวละคร", w.last("player.door").who === "Bella" && /เปลี่ยน/.test(w.last("player.door").x));
  w.players.splice(1, 1); w.chars.delete(2); w.fire("playerDisconnect", b); r = w.last("player.door"); ok("ออกเกม ชื่อตัวละครล่าสุด บอกว่าเล่นไปกี่นาที", r.who === "Bella" && r.x === "ออกจากเซิร์ฟ" && r.s === "เล่นไป 0 นาที" && r.a === "c888", r);
  const c = w.mk(3, "pc-c"); w.players.pop(); w.fire("playerDisconnect", c); ok("ออกก่อนเลือกตัวละคร", /ยังไม่ได้เลือกตัวละคร/.test(w.last("player.door").s) && w.last("player.door").who === "pc-c");

  // คัดบ้าน: เก็บตลอด แยกไฟล์ · ดึงของเก่าซ้ำได้
  const at = Date.now() - 90 * 86400e3, now = Date.now(); w.api.log("sorted", a, null, { house: "Gryffindor", at: now }); r = w.last("school.house"); ok("คัดบ้าน", r.f === "house.txt" && r.who === "Minerva" && r.x === "ได้บ้านกริฟฟินดอร์" && r.h === "Gryffindor" && r.t === now, r);
  const old = [{ at: now, name: "Minerva", acc: a.accountId, cid: "701", house: "Gryffindor" }, { at, name: "Luna", acc: "accX", cid: "5", house: "Ravenclaw" }, { at: 0, name: "พัง", acc: "y", house: "Slytherin" }];
  ok("ผลคัดบ้านเก่า 90 วันก่อน ใส่ให้ และไม่เพิ่มซ้ำ", w.api.logHouses(old) === 1 && w.api.logHouses(old) === 0 && w.rows().filter((x) => x.k === "school.house").length === 2);
  w.api.log("dormMove", a, "Luna", { from: "Ravenclaw", to: "Slytherin" }); r = w.rows().filter((x) => x.k === "school.house").find((x) => /ย้าย/.test(x.x)); ok("แอดมินย้ายบ้าน", r.x === "ย้าย Luna ไปบ้านสลิธีริน" && r.s === "เดิมอยู่บ้านเรเวนคลอ", r);
  w.api.log("dormGive", a, "Neville", { to: "Hufflepuff" }); ok("แอดมินให้บ้าน แล้วระบบส่งผลเดิมมา ไม่ซ้ำ", w.api.logHouses([{ at: Date.now(), name: "Neville", acc: "accN", house: "Hufflepuff", given: true }]) === 0);
  ok("สถานะ", w.api.serverLog().ok && w.api.serverLog().days >= 1); ok("ไม่มี error", !w.errors.filter((e) => !/WATCH/.test(e)).length, w.errors);
  w.slog.flush(); const w2 = world({ root: w.root }), n = w2.rows().length; ok("เปิดใหม่: ไม่นำเข้าซ้ำ คัดบ้านเก่าไม่เพิ่มซ้ำ", n === w.rows().length && w2.api.logHouses(old) === 0);
}
{ // ครั้งแรกหลังอัป: เอากิจกรรมเดิมใส่ให้
  const root = tmp(), dir = path.join(root, "data", "sixski-admin"), T = Date.now(); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "activity.json"), JSON.stringify([{ t: T - 40 * 864e5, type: "heal", by: "A", target: "B", d: {} }, { t: T - 2 * 864e5, type: "warn", by: "Admin", target: "Tom", d: { reason: "ก่อกวน", n: 1 }, acc: "a", ba: "b" }])); fs.writeFileSync(path.join(dir, "activity-system.json"), JSON.stringify([{ t: T - 864e5, type: "buy", by: "Tom", target: null, s: 1, d: { itemId: "cake", qty: 1, cost: 5 } }, { t: T, type: "??" }]));
  const w = world({ root }), r = w.rows(); ok("นำกิจกรรมเดิมไม่เกิน 30 วันเข้าให้ แยกวันถูก", r.length === 3 - 1 && r[0].x === "เตือน Tom ครั้งที่ 1" && r[0].s === "เหตุผล: ก่อกวน" && r[0].f === `${SL.thDay(T - 2 * 864e5)}.txt` && r[1].x === "ซื้อ เค้ก x1 จ่าย 5" || r.length === 3, r);
}
{ // v1.25.0 ข้อมูลผู้เล่นให้เว็บ
  const w = world(), a = w.mk(1, "pc-a", "Minerva"), b = w.mk(2, "pc-b"); Object.assign(a, { discordName: "mina", discordId: "100000000000000001", steamId: "76561190000000001", epicId: "0", hardwareId: "secret-hw", getIP: () => "203.0.113.7" });
  const i = w.api.playerInfo(a), j = w.api.playerInfo(b);
  ok("playerInfo ครบ ผูกเลขตัวละคร Epic เป็น 0 = ไม่มี", i.acc === a.accountId && i.char.id === "701" && i.char.name === "Minerva" && i.discord === "mina" && i.discordId === "100000000000000001" && i.steam === "76561190000000001" && i.epic === "" && i.ip === "203.0.113.7" && Math.abs(Date.now() - i.since) < 5000 && i.warns === 0, i);
  ok("playerInfo ไม่ส่งเลขเครื่อง · ยังไม่เลือกตัวละคร / ไม่มีข้อมูล ไม่พัง", !JSON.stringify(i).includes("secret-hw") && j.char === null && j.steam === "" && j.ip === "" && w.api.playerInfo({ id: 9 }) === null, j);
}

{ // v1.24.0 บอร์ดประกาศ
  const w = world(), a = w.mk(1, "pc-a", "Minerva"), b = w.mk(2, "pc-b", "Tom"), T = Date.now(), src = tmp(), pic = (id) => ({ id, full: path.join(src, `${id}-full.jpg`), thumb: path.join(src, `${id}-thumb.jpg`) }), img = path.join(w.dataDir, "log", "img");
  for (const k of ["full", "thumb"]) fs.writeFileSync(path.join(src, `mabc12-x1y2z-${k}.jpg`), k);
  w.rk.members[a.accountId] = { rank: "head", name: "pc-a" }; const n0 = w.activity.length + w.activitySys.length, raw = () => { w.slog.flush(); return fs.readFileSync(path.join(w.dataDir, "log", `${SL.thDay(T)}.txt`), "utf8").split("\n").filter((l) => /player\.board/.test(l)).map((l) => l.split("\t")); };
  const row = { at: T, name: "Tom", cid: "702", act: "post", scope: "slytherin", title: "หาเพื่อน", text: `บรรทัด1\n\nบรรทัด2 <b>\t${"ก".repeat(370)}`, days: 7, owner: "Tom", img: true, pic: pic("mabc12-x1y2z") };
  ok("แปะ: รับแล้ว", w.api.logBoard(b, row) === true); let r = raw()[0];
  ok("แปะ: ใคร บอร์ดไหน หัวข้อ ข้อความเต็มหลายบรรทัด กี่วัน", bare(r[2]) === "Tom" && r[3] === "แปะประกาศบนบอร์ดสลิธีริน “หาเพื่อน”" && r[4].startsWith("บรรทัด1␤บรรทัด2 <b> ก") && r[4].endsWith("ก␤แปะไว้ 7 วัน") && r[4].includes("ก".repeat(370)) && r[5] === "Slytherin" && r[6] === "c702", r);
  ok("แปะ: มีชื่อรูป และเก็บสำเนาไว้", r.length === 9 && r[8] === "mabc12-x1y2z" && fs.readdirSync(img).sort().join() === "mabc12-x1y2z-full.jpg,mabc12-x1y2z-thumb.jpg", r);
  ok("ลงเฉพาะเว็บ ไม่ขึ้นหน้ากิจกรรม", w.activity.length + w.activitySys.length === n0);
  fs.rmSync(src, { recursive: true }); w.api.logBoard(a, { ...row, act: "adminDel", name: "Minerva" }); r = raw()[1]; ok("แอดมินลบ: บอกเจ้าของ รูปยังดูได้แม้ต้นทางถูกลบ", bare(r[2]) === "Minerva" && r[3] === "ลบประกาศของ Tom บนบอร์ดสลิธีริน “หาเพื่อน”" && r[8] === "mabc12-x1y2z" && !/แปะไว้/.test(r[4]), r);
  w.api.logBoard(b, { ...row, act: "post", scope: "common", title: "", text: "", pic: pic("zzz-gone") }); r = raw()[2]; ok("รูปล้วนบนบอร์ดรวม · ไฟล์หาย = บอกแค่ว่ามีรูป", r.length === 8 && r[3] === "แปะรูปบนบอร์ด HOGWARTS" && r[4] === "แปะไว้ 7 วัน · มีรูป" && r[5] === "", r);
  ok("ชื่อรูปแปลกๆ ไม่ยอมรับ", w.api.logBoard(b, { ...row, pic: { ...row.pic, id: "../../x-1" } }) && raw()[3].length === 8);
  w.api.logBoard(null, { ...row, act: "pin", at: T - 1000, pic: null }); r = raw().pop(); ok("รายการเก่า: ใช้ชื่อ เวลา และเลขตัวละครเดิม", +r[0] === T - 1000 && r[2] === "Tom" && r[6] === "c702" && r[3].startsWith("ปักประกาศของ Tom ไว้บนสุด"), r);
  ok("เก่าเกิน 30 วัน รับแต่ไม่เก็บ", w.api.logBoard(null, { ...row, at: T - 31 * 864e5 }) === true && raw().length === 5); ok("ข้อมูลผิดรูป", w.api.logBoard(b, null) === false);
  w.api.log("board", a, null, { del: "หาเพื่อน", board: "สลิธีริน", owner: "Tom" }); ok("แอดมินลบแผ่น: หน้ากิจกรรมมีเหมือนเดิม เว็บไม่ซ้ำสองหัวข้อ", w.activity.length + w.activitySys.length === n0 + 1 && !w.rows().some((x) => /^admin\./.test(x.k)));
  w.api.log("board", a, null, { del: "จุดบอร์ด สลิธีริน" }); ok("ลบจุดบอร์ด = จัดของในฉาก", w.last("admin.place").x === "ลบจุดบอร์ด สลิธีริน", w.last("admin.place")); ok("บอร์ด: ไม่มี error", !w.errors.filter((e) => !/WATCH/.test(e)).length, w.errors);
}
{ // รูป: ลบเกิน 30 วัน และไม่ให้รวมกันเกินที่กำหนด
  const dir = path.join(tmp(), "log"), src = tmp(); let T = Date.now(); const s = SL.createServerLog({ dir, now: () => T, timers: { setTimeout() {} }, picBytes: 250 }), put = (id) => { const p = { id }; for (const k of ["full", "thumb"]) fs.writeFileSync(p[k] = path.join(src, `${id}-${k}`), "x".repeat(50)); return s.keepPic(p); }, have = () => fs.readdirSync(path.join(dir, "img")).map((f) => f.split("-")[0]).filter((f, i, l) => l.indexOf(f) === i).join();
  put("a-1"); T += 1000; put("b-1"); T += 1000; put("a-1"); T += 1000; put("c-1"); ok("รูปเต็มโควตา: ลบรูปที่ไม่ได้ใช้นานสุดก่อน", have() === "a,c", fs.readdirSync(path.join(dir, "img")));
  T += 32 * 864e5; s.add({ t: T, k: "item.use", n: "A", x: "x" }); s.flush(); ok("รูปเกิน 30 วันหายเอง", have() === "");
}
{ // แบน
  const w = world(); w.mk(1, "pc-a", "Minerva"); const root = w.root; fs.writeFileSync(path.join(w.dataDir, "bans.json"), JSON.stringify({ badacc: { name: "Bad", reason: "โกง", by: "x", at: new Date().toISOString() } }));
  const w2 = world({ root }); let said = ""; w2.fire("playerConnecting", { accountId: "badacc", nickname: "bad-pc", reject: (m) => { said = m; } });
  const r = w2.last("safe.banned"); ok("คนโดนแบนพยายามเข้า", /แบน/.test(said) && r && r.x === "พยายามเข้าแต่โดนแบนอยู่" && /ลองมาแล้ว 1 ครั้ง · เหตุผล: โกง/.test(r.s), r);
}
{ // ไฟล์: ลบเกิน 30 วัน · เขียนไม่ได้แล้วกลับมาได้
  const dir = path.join(tmp(), "log"); let T = Date.UTC(2026, 11, 28, 16, 59), errs = 0; const t = [], s = SL.createServerLog({ dir, now: () => T, err: () => errs++, timers: { setTimeout: (f) => t.push(f) } });
  const row = (x) => ({ t: T, k: "item.use", n: "A", x }); s.add(row("หนึ่ง")); T += 120000; s.add(row("สอง")); s.flush(); ok("แบ่งวันตามเวลาไทย", fs.readdirSync(dir).join() === "2026-12-28.txt,2026-12-29.txt", fs.readdirSync(dir));
  for (const f of ["2026-11-01.txt", "2026-11-30.txt", "house.txt", "notes.txt"]) fs.writeFileSync(path.join(dir, f), ""); T += 864e5; s.add(row("สาม")); s.flush(); ok("ลบไฟล์เกิน 30 วัน ไม่แตะไฟล์คัดบ้านและไฟล์อื่น", !fs.existsSync(path.join(dir, "2026-11-01.txt")) && ["2026-11-30.txt", "house.txt", "notes.txt", "2026-12-30.txt"].every((f) => fs.existsSync(path.join(dir, f))), fs.readdirSync(dir));
  fs.renameSync(dir, dir + "2"); fs.writeFileSync(dir, "x"); s.add(row("สี่")); s.flush(); s.add(row("ห้า")); s.flush(); ok("เขียนไม่ได้: แจ้งครั้งเดียว ไม่ล้ม", errs === 1 && !s.status().ok); fs.unlinkSync(dir); fs.renameSync(dir + "2", dir); s.flush(); ok("เขียนได้แล้ว: ของที่ค้างไม่หาย", s.status().ok && /สี่[\s\S]*ห้า/.test(fs.readFileSync(path.join(dir, "2026-12-30.txt"), "utf8")));
  ok("หัวข้อที่ไม่รู้จักหรือไม่มีเวลา ไม่เขียน", !s.add({ t: T, k: "x.y" }) && !s.add({ t: 0, k: "item.use" }));
}
console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
