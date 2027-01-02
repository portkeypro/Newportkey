// เทสรดน้ำพืช + คาถา Aguamenti v3.11.0 (เซิร์ฟจำลอง): node Portkey_Farm/test/water.test.js
const { world, last, runner, eq, yes } = require("./world.js");
const { t, done } = runner();
const TYPE = { id: "t1", name: "มัลโลว์", enabled: true, size: "m", seed: "seed_test", night: true, stages: [{ model: "", scale: 1, sec: 600 }, { model: "", scale: 1, sec: 0 }], yields: [{ itemId: "crop_test", min: 2, max: 2 }], seedReturnPct: 0, maxPerPlayer: 0 };
const POINT = { id: "pt1", name: "กระถางหลังปราสาท", propId: "", model: "", x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland", slots: { s: [], m: [{ r: -20, f: 0, u: 30 }, { r: 20, f: 0, u: 30 }], l: [] } };
const call = (w, p, ev, d) => w.farm.client[ev](p, d);
const page = (w) => w.pages.find((x) => x.id === "farm");
function setup(o = {}) {
  const defined = [], grants = [], chat = [], removed = [], refreshed = [];
  const skills = { refresh: (q) => refreshed.push(q.id), has: (p, k, key) => grants.some((g) => g[0] === p.id && g[1] === key), grant: (p, k, key) => { if (o.noChar && o.noChar()) return "character not loaded"; grants.push([p.id, key]); return ""; },
    revoke: (p, k, key) => { for (let i = grants.length - 1; i >= 0; i--) if (grants[i][0] === p.id && grants[i][1] === key) grants.splice(i, 1); return ""; } };
  const w = world({ farmData: { "types.json": { list: [{ ...TYPE, ...(o.type || {}) }] }, "points.json": { list: [POINT] } }, skills, ...(o.perms ? { perms: o.perms } : {}),
    farmCtx: { Spells: { remove: (id) => { removed.push(id); return true; }, define: (d) => { if (o.defineFail && o.defineFail(d)) throw new Error("unknown part"); defined.push(d); return { ...d, lock: "Spell_" + d.id }; },
      get: (id) => { const d = defined.filter((x) => x.id === id).pop(); return d ? { ...d, lock: "Spell_" + d.id } : null; } }, Pvp: { setSpellDamage() {} },
      ...(o.chat === false ? {} : { Chat: { sendToPlayer: (pl, text, op) => chat.push([pl.id, text, op]) } }) } });
  const B = w.B(); B.ensureItem("seed_test", { label: "เมล็ด" }); B.ensureItem("crop_test", { label: "ผล" });
  page(w).act(w.mkP(99, "Admin"), "settingsSave", { ferts: [] });
  w.farm.run("gameMinutes = () => 1200");   // กลางคืน
  const p = w.mkP(1, "Harry"); B.give(p, "seed_test", 5);
  call(w, p, "pkfarm:plant", { id: "pt1", type: "t1" });
  return { w, B, p, defined, grants, chat, removed, refreshed };
}
const plants = (w) => w.farm.run("plantsData.list");
const tick = (w) => w.farm.run("tick()");

t("พืชกลางคืนเปิดรดน้ำให้เอง (ทุก 5 นาที ให้เวลา 3 นาที) · ปลูกแล้วมีรอบแรก · ส่งเวลาให้ป้าย", () => {
  const { w } = setup();
  const ty = w.farm.run("typeById('t1')");
  eq(ty.water.on, true); eq(ty.water.every, 5); eq(ty.water.win, 3);
  const ps = plants(w); eq(ps.length, 2);
  yes(Math.abs(ps[0].wDue - Date.now() - 5 * 60000) < 5000, String(ps[0].wDue - Date.now()));
  const st = w.farm.run("clientState()").plants.find((x) => x.id === ps[0].id);
  eq(st.wEnd - st.wDue, 3 * 60000);
});
t("พืชกลางวัน (ไม่ตั้ง) = ไม่ต้องรดน้ำ", () => {
  const { w } = setup({ type: { night: false } });
  eq(w.farm.run("typeById('t1')").water.on, false);
  yes(!plants(w)[0].wDue, "ไม่มีรอบรดน้ำ");
});
t("ไม่รดภายในเวลา = ต้นตาย + เจ้าของได้ข้อความ (ทั้งต้นที่สุกแล้ว)", () => {
  const { w, p } = setup();
  w.farm.run("plantsData.list.forEach((x) => { x.ripe = true; x.ripeAt = Date.now(); x.wDue = Date.now() - 4 * 60000; })");
  tick(w);
  eq(plants(w).length, 0);
  yes(/ตายแล้ว เพราะไม่ได้รดน้ำ/.test((last(p, "pkfarm:steal") || {}).msg || ""), JSON.stringify(last(p, "pkfarm:steal")));
});
t("เจ้าของออฟไลน์ตอนต้นตาย = ได้ข้อความตอนเข้าเกม", () => {
  const { w } = setup();
  w.farm.run("plantsData.list.forEach((x) => { x.owner = 'acc7|Ron'; x.wDue = Date.now() - 4 * 60000; })");
  tick(w);
  eq(plants(w).length, 0);
  eq(w.farm.run("stealBox.byOwner['acc7|Ron'].length"), 2);
});
t("ยังไม่ถึงเวลาตาย = ยังอยู่ · กด F รดน้ำ: ยังไม่ถึงรอบรดไม่ได้ · ถึงรอบรดได้ เลื่อนรอบถัดไป", () => {
  const { w, p } = setup();
  call(w, p, "pkfarm:water", { id: "pt1" });
  yes(/ยังไม่ต้องรดน้ำ/.test(last(p, "pkfarm:toast").msg), last(p, "pkfarm:toast").msg);
  w.farm.run("plantsData.list.forEach((x) => { x.wDue = Date.now() - 2 * 60000; })");
  tick(w); eq(plants(w).length, 2);
  call(w, p, "pkfarm:water", { id: "pt1" });
  yes(/รดน้ำแล้ว 2 ต้น/.test(last(p, "pkfarm:toast").msg), last(p, "pkfarm:toast").msg);
  yes(plants(w).every((x) => x.wDue > Date.now() + 4 * 60000), "รอบถัดไป");
  yes(last(p, "pkfarm:clip"), "มีท่าร่ายไม้");
});
t("คนอื่นรดน้ำแทนไม่ได้", () => {
  const { w } = setup();
  w.farm.run("plantsData.list.forEach((x) => { x.wDue = Date.now() - 60000; })");
  const r = w.mkP(2, "Ron");
  call(w, r, "pkfarm:water", { id: "pt1" });
  yes(/เฉพาะคนที่ปลูก/.test(last(r, "pkfarm:toast").msg), last(r, "pkfarm:toast").msg);
});
t("คาถา Aguamenti: สร้างตอนเปิดเซิร์ฟ (ไม่มีดาเมจ) · ให้ทุกคนผ่าน Portkey_Skills", () => {
  const { w, p, defined, grants, removed } = setup();
  const d = defined[defined.length - 1];
  eq(d.id, "PortkeyAguamenti"); eq(d.name, "Aguamenti"); eq(removed.join(), "Aguamenti"); eq(d.stats.damage, 0); eq(d.parts.onHit, "none"); eq(d.category, "utility");
  yes(/Portkey_Farm\/ui\/img\/spell_aguamenti\.png/.test(d.icon), d.icon);
  call(w, p, "pkfarm:hello", {});
  w.runTimers(5000);
  yes(grants.some((g) => g[0] === 1 && g[1] === "aguamenti"), JSON.stringify(grants));
});
t("v3.28.1 ยังไม่เลือกตัวละคร = ให้คาถาเองทีหลัง (ไม่ให้ซ้ำ) · สร้างคาถาใหม่แล้วส่งสิทธิ์ให้คนออนไลน์", () => {
  let wait = true;
  const { w, p, grants, refreshed } = setup({ noChar: () => wait });
  call(w, p, "pkfarm:hello", {}); w.runTimers(5000);
  eq(grants.length, 0);
  wait = false; w.farm.run("aquaGiveAt = 0"); tick(w);
  eq(grants.filter((g) => g[0] === 1).length, 1);
  w.farm.run("aquaGiveAt = 0"); tick(w);
  eq(grants.filter((g) => g[0] === 1).length, 1);
  w.farm.run("defineAqua(true)"); w.runTimers(5000);
  yes(refreshed.includes(1), JSON.stringify(refreshed));
});
t("v3.28.1 รหัสคาถาในฟาร์มตรงกับ Portkey_Skills", () => {
  const src = require("fs").readFileSync(require("path").join(__dirname, "../../Portkey_Skills/server/main.js"), "utf8");
  const id = setup().w.farm.run("AQUA_ID");
  yes(new RegExp(`\\["aguamenti",[^\\n]*"${id}"\\]`).test(src), id);
});
t("v3.28.1 /aquacheck cast ฝั่งเกม: ไม้ไม่มีคาถา = ล็อกแล้วปลดใหม่ วางช่องเดิม ลองอีกครั้ง · ร่ายได้ตามปกติ = ไม่แตะล็อก · ไม่มีสิทธิ์ = ไม่ปลดให้", () => {
  const src = require("fs").readFileSync(require("path").join(__dirname, "../client/main.js"), "utf8");
  const a = src.indexOf("let aquaWatch = null;"), b = src.indexOf('Events.on("pkfarm:diag"', a);
  const go = (o) => {
    const on = {}, sent = [], locks = [], slots = [], q = []; let fixed = false;
    const Events = { on: (n, f) => { on[n] = f; }, emitServer: (n, d) => sent.push([n, d]) };
    const Spells = { loadout: () => ({ slots: ["PortkeyAguamenti", null, null, null] }), setLoadoutSlot: (...x) => { slots.push(x); return true; },
      cast: () => { if (o.ok || (fixed && o.heal)) { on.localSpellCast("PortkeyAguamenti"); return { accepted: true }; } return { accepted: false, reason: "assigned spell record is unavailable on the wand" }; }, castRecord: () => ({ accepted: false, reason: "x" }) };
    const Doors = { isUnlocked: () => o.unlocked !== false, setLock: (l, v) => { locks.push([l, v]); if (v) fixed = true; return true; } };
    new Function("Events", "Spells", "Doors", "setTimeout", src.slice(a, b))(Events, Spells, Doors, (f) => q.push(f));
    on["pkfarm:aquaProbe"](JSON.stringify({ id: "PortkeyAguamenti", lock: "Spell_PortkeyAguamenti", cast: true }));
    while (q.length) q.shift()();
    eq(sent.length, 1); return { d: sent[0][1], locks, slots };
  };
  const h = go({ heal: true }); eq(JSON.stringify(h.locks), '[["Spell_PortkeyAguamenti",false],["Spell_PortkeyAguamenti",true]]'); eq(h.slots[0][0], 0); eq(h.slots[0][1], "PortkeyAguamenti"); eq(h.d.again, "รับ"); eq(h.d.fired, "PortkeyAguamenti");
  const n = go({}); yes(/ไม่รับ/.test(n.d.again), n.d.again); eq(n.d.fired, "ไม่มี");
  const k = go({ ok: true }); eq(k.locks.length, 0); eq(k.d.again, undefined); eq(k.d.fired, "PortkeyAguamenti");
  eq(go({ unlocked: false }).locks.length, 0);
});
t("ร่าย Aguamenti ใส่ต้น = รดน้ำ (จุดที่เล็งโดน หรือแนวที่เล็ง) · เล็งผิดทาง = ไม่นับ", () => {
  const { w, p } = setup();
  w.farm.run("plantsData.list.forEach((x) => { x.wDue = Date.now() - 60000; })");
  const due0 = plants(w)[0].wDue;
  w.farm.fire("playerSpellCast", p, "PortkeyAguamenti", { aimYaw: 0, wand: { x: -800, y: 3000, z: 100 }, target: null });   // เล็งไปอีกทาง
  eq(plants(w)[0].wDue, due0);
  w.farm.fire("playerSpellCast", p, "PortkeyAguamenti", { aimYaw: 0, wand: { x: -800, y: 0, z: 100 }, target: null });   // ยิงไปทางกระถาง
  yes(plants(w).every((x) => x.wDue > Date.now() + 4 * 60000), "รดด้วยแนวที่เล็ง");
  w.farm.run("plantsData.list.forEach((x) => { x.wDue = Date.now() - 60000; })");
  w.farm.fire("playerSpellCast", p, "PortkeyAguamenti", { aimYaw: 90, wand: { x: 0, y: -500, z: 0 }, target: { kind: "point", id: null, point: { x: 10, y: 5, z: 30 } } });
  yes(plants(w).every((x) => x.wDue > Date.now() + 4 * 60000), "รดด้วยจุดที่เล็งโดน");
  const r = w.mkP(2, "Ron");
  w.farm.run("plantsData.list.forEach((x) => { x.wDue = Date.now() - 60000; })");
  w.farm.fire("playerSpellCast", r, "PortkeyAguamenti", { aimYaw: 0, wand: { x: -800, y: 0, z: 100 }, target: null });
  yes(plants(w).every((x) => x.wDue < Date.now()), "คนอื่นร่ายแทนไม่ได้");
});
t("หน้าพืช: บันทึกตั้งค่ารดน้ำ (ค่าแปลกถูกล้าง) · ตั้งค่าคาถาในหน้าตั้งค่าฟาร์ม", () => {
  const { w, defined } = setup();
  const a = w.mkP(99, "Admin");
  const ty = w.farm.run("clone(typeById('t1'))");
  page(w).act(a, "typeSave", { ...ty, water: { on: true, every: 0, win: 9999 } });
  const t2 = w.farm.run("typeById('t1')");
  eq(t2.water.every, 1); eq(t2.water.win, 600);
  const n = defined.length;
  page(w).act(a, "settingsSave", { aqua: { rangeM: 99, cd: 3, fx: "/Game/VFX/NS_Water.NS_Water", giveAll: false } });
  const q = w.farm.run("settings.aqua");
  eq(q.rangeM, 40); eq(q.cd, 3); eq(q.giveAll, false);
  yes(defined.length > n, "สร้างคาถาใหม่ตามค่าที่เปลี่ยน");
  eq(defined[defined.length - 1].parts.projectile, "/Game/VFX/NS_Water");
});
t("v3.25.0 คำสั่งเช็กขึ้นในแชท (ไม่ใช่แจ้งเตือนกลาง) · ไม่มีแชท = แจ้งเตือนแทน", () => {
  const { w, p, chat } = setup();
  const n0 = w.notes.length;
  w.farm.fire("chatCommand", p, "/farmcheck", "farmcheck", []);
  yes(chat.some((c) => c[0] === 1 && /💧 ต้องรดน้ำ/.test(c[1]) && /\/aquacheck/.test(c[1])), JSON.stringify(chat.map((c) => c[1])));
  eq(w.notes.slice(n0).filter((x) => /💧 ต้องรดน้ำ/.test(x[1])).length, 0);
  const s2 = setup({ chat: false });
  s2.w.farm.fire("chatCommand", s2.p, "/farmcheck", "farmcheck", []);
  yes(s2.w.notes.some((x) => /💧 ต้องรดน้ำ/.test(x[1])), "ไม่มีแชท ใช้แจ้งเตือน");
});
t("v3.25.0 /aquacheck: บอกผลสร้างคาถา · ตัวละครมีไหม · ถามฝั่งเกม · ผลจากเกมขึ้นแชท", () => {
  const { w, p, chat } = setup();
  call(w, p, "pkfarm:hello", {}); w.runTimers(5000);
  w.farm.fire("chatCommand", p, "/aquacheck", "aquacheck", []);
  const txt = chat.map((c) => c[1]).join("\n");
  yes(/\[1\].*สร้างแล้ว.*Spell_PortkeyAguamenti/.test(txt), txt);
  yes(/\[2\].*ผ่าน \(Confringo/.test(txt), txt);
  yes(/\[3\].*มีแล้ว/.test(txt), txt);
  const pr = last(p, "pkfarm:aquaProbe"); eq(pr.lock, "Spell_PortkeyAguamenti"); eq(pr.cast, false);
  call(w, p, "pkfarm:aquaProbeRes", JSON.stringify({ slots: "Aguamenti, ว่าง", slot: 0, unlocked: false }));
  yes(/\[4\].*อยู่ช่อง 1.*ยังล็อกอยู่/.test(chat[chat.length - 2][1]), chat[chat.length - 2][1]);
  w.farm.fire("chatCommand", p, "/aquacheck cast", "aquacheck", ["cast"]);
  eq(last(p, "pkfarm:aquaProbe").cast, true);
  call(w, p, "pkfarm:aquaProbeRes", { slot: 0, unlocked: true, cast: true, castRes: "ไม่รับ (locked)", recRes: "รับ", fired: "ไม่มี", blocked: "Aguamenti" });
  yes(/\[5\].*ไม่รับ \(locked\).*ถูกห้าม: Aguamenti/.test(chat[chat.length - 1][1]), chat[chat.length - 1][1]);
});
t("v3.25.0 /aquacheck: สร้างไม่ผ่าน = บอกข้อความที่เกมตอบ · base เปลี่ยนต้นแบบ · plain สร้างแบบเรียบ · give ให้ใหม่", () => {
  let fail = true;
  const { w, p, chat, defined, grants } = setup({ defineFail: (d) => fail && d.base === "Confringo" });
  w.farm.fire("chatCommand", p, "/aquacheck", "aquacheck", []);
  let txt = chat.map((c) => c[1]).join("\n");
  yes(/\[1\].*ยังไม่ได้สร้าง/.test(txt), txt);
  yes(/\[2\].*ไม่ผ่านทุกแบบ.*unknown part/.test(txt), txt);
  const a = w.mkP(99, "Admin");
  w.farm.fire("chatCommand", a, "/aquacheck base incendio", "aquacheck", ["base", "incendio"]);
  eq(w.farm.run("settings.aqua.base"), "Incendio");
  eq(defined[defined.length - 1].base, "Incendio");
  yes(/สร้างคาถาใหม่จาก Incendio แล้ว/.test(chat[chat.length - 1][1]), chat[chat.length - 1][1]);
  eq(w.readData("settings.json").aqua.base, "Incendio");
  w.farm.fire("chatCommand", a, "/aquacheck base Bombarda", "aquacheck", ["base", "Bombarda"]);
  yes(/ต้นแบบที่ใช้ได้/.test(chat[chat.length - 1][1]), "ชื่อแปลก = ไม่เปลี่ยน"); eq(w.farm.run("settings.aqua.base"), "Incendio");
  w.farm.fire("chatCommand", a, "/aquacheck plain on", "aquacheck", ["plain", "on"]);
  const d = defined[defined.length - 1]; eq(d.name, "Aguamenti"); yes(!d.stats && !d.parts, JSON.stringify(d));
  grants.push([99, "aguamenti"]);
  w.farm.fire("chatCommand", a, "/aquacheck give", "aquacheck", ["give"]);
  eq(grants.filter((g) => g[0] === 99).length, 1);
  yes(/ให้คาถา Aguamenti ตัวเองใหม่แล้ว/.test(chat[chat.length - 1][1]), chat[chat.length - 1][1]);
});
t("v3.25.0 /aquacheck: ผู้เล่นทั่วไปดูผลได้ แต่แก้ไม่ได้", () => {
  const { w: w2, chat } = setup({ perms: (p) => p.id !== 5 });
  const r = w2.mkP(5, "Neville");
  w2.farm.fire("chatCommand", r, "/aquacheck base Incendio", "aquacheck", ["base", "Incendio"]);
  eq(w2.farm.run("settings.aqua.base"), "Confringo");
  yes(/เฉพาะแอดมินฟาร์ม/.test(chat[chat.length - 1][1]), chat[chat.length - 1][1]);
  w2.farm.fire("chatCommand", r, "/aquacheck", "aquacheck", []);
  yes(chat.some((c) => c[0] === 5 && /\[1\]/.test(c[1])), "ดูผลได้");
});
t("v3.25.0 ร่ายแล้วไม่โดนต้น = บอกเหตุผล (ไม่มีต้นถึงรอบ · ต้นคนอื่น · เล็งไม่โดน) · ไม่ขึ้นรัว", () => {
  const { w, p } = setup();
  w.farm.fire("playerSpellCast", p, "PortkeyAguamenti", { aimYaw: 0, wand: { x: -800, y: 0, z: 100 }, target: null });
  yes(/ยังไม่มีต้นที่ต้องรดน้ำ/.test(last(p, "pkfarm:toast").msg), last(p, "pkfarm:toast").msg);
  const n = p.out.length;
  w.farm.fire("playerSpellCast", p, "PortkeyAguamenti", { aimYaw: 0, wand: { x: -800, y: 0, z: 100 }, target: null });
  eq(p.out.length, n);
  w.farm.run("plantsData.list.forEach((x) => { x.wDue = Date.now() - 60000; })");
  const r = w.mkP(2, "Ron");
  w.farm.fire("playerSpellCast", r, "PortkeyAguamenti", { aimYaw: 0, wand: { x: -800, y: 0, z: 100 }, target: null });
  yes(/เป็นของคนอื่น/.test(last(r, "pkfarm:toast").msg), last(r, "pkfarm:toast").msg);
  w.farm.run("aquaMissAt.clear()");
  w.farm.fire("playerSpellCast", p, "PortkeyAguamenti", { aimYaw: 0, wand: { x: -800, y: 3000, z: 100 }, target: null });
  yes(/ไม่โดนต้นที่ต้องรดน้ำ/.test(last(p, "pkfarm:toast").msg), last(p, "pkfarm:toast").msg);
});
t("ราคาแนะนำใหม่: มัลโลว์สวีท 40 · รากชริเวลฟิก 60 · ผลชริเวลฟิก 150", () => {
  const { w } = setup();
  const E = w.farm.run("ECO_PLANTS");
  const m = E.find((x) => x.key === "Mallowsweet"), s = E.find((x) => x.key === "Shrivelfig");
  eq(m.y[0][4], 40); eq(s.y[0][4], 60); eq(s.y[1][4], 150);
});
done();
