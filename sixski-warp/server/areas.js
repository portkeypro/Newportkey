// =====================================================================
// sixski-warp v1.5.0 จุดบนแผนที่ (ADMIN › สถานที่ › จุดบนแผนที่)
// - ผู้เล่นเดินเข้าพื้นที่ของเกมที่ยังไม่มีในรายการ = จดไว้ "รออนุมัติ" พร้อมชื่อแนะนำ คนเจอ และเวลา
// - อนุมัติแล้ว: เดินเข้า = กระดาษบอกชื่อ (ครั้งเดียว ออกแล้วเข้าใหม่ถึงขึ้นอีก) · ปักหมุดให้ตัวละครที่เคยไปเจอ
// - r = 0 ทั้งพื้นที่ของเกม (code) · r > 0 ระยะเป็นเมตรรอบจุด
// - ข้อมูล areas.json: { list: {id: จุด}, by: {c<id ตัวละคร>: [id ที่เคยไป]}, v } ผูกกับตัวละคร ไม่ใช่เลขผู้เล่น
// =====================================================================
"use strict";
const MAX_WAIT = 200, MAX_ALL = 800, NEW_GAP = 3000, OUT_CM = 300;
// พื้นที่ที่ใช้เป็นจุดเริ่มต้นของภารกิจ "หลงทางในปราสาท" (ตำแหน่งจากเตาของเกม)
const SEED = [["library", "FT_HW_Library", 25], ["clocktower", "FT_HW_ClockTowerCourtyard", 35], ["greenhouse", "FT_HW_Greenhouses", 35]];
// ชื่อที่ไม่มีเตาให้เทียบ
const TH = {
  hogwarts: ["ฮอกวอตส์", "Hogwarts"], hogwartscastle: ["ปราสาทฮอกวอตส์", "Hogwarts Castle"], hogsmeade: ["ฮอกส์มี้ด", "Hogsmeade"], hogsmeadevillage: ["หมู่บ้านฮอกส์มี้ด", "Hogsmeade Village"],
  threebroomsticks: ["ร้านไม้กวาดสามอัน", "The Three Broomsticks"], hogshead: ["ร้านหัวหมู", "Hog's Head"], honeydukes: ["ร้านฮันนี่ดุกส์", "Honeydukes"], zonkos: ["ร้านซองโก้", "Zonko's"], ollivanders: ["ร้านโอลลิแวนเดอร์", "Ollivanders"],
  forbiddenforest: ["ป่าต้องห้าม", "Forbidden Forest"], blacklake: ["ทะเลสาบดำ", "Black Lake"], kitchen: ["ห้องครัว", "Kitchen"], kitchens: ["ห้องครัว", "Kitchens"], dungeons: ["คุกใต้ดิน", "Dungeons"],
  hagridshut: ["กระท่อมแฮกริด", "Hagrid's Hut"], quidditchpitch: ["สนามควิดดิช", "Quidditch Pitch"], roomofrequirement: ["ห้องต้องประสงค์", "Room of Requirement"], owlery: ["โรงนกฮูก", "Owlery"],
};
const norm = (s) => String(s || "").replace(/[’']/g, "").replace(/[^A-Za-z0-9]/g, "").toLowerCase();
const bare = (code) => String(code).replace(/^(?:FT_)?(?:HW|HOG|HM|OL)_/i, "");
/** ชื่อพื้นที่ที่เกมส่งมา: รับเฉพาะตัวอักษรอังกฤษ */
const cleanCode = (v) => { const s = String(v == null ? "" : v).trim(); return /^[A-Za-z][A-Za-z0-9_ .'\-]{1,59}$/.test(s) && !/^(none|null|undefined)$/i.test(s) ? s : ""; };
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

function makeAreas(x) {
  const { FLAMES, all, posOf, send, keyOf, nameOf, save, clip, num, newId, onWait } = x;
  const D = x.data;
  if (!D.list || typeof D.list !== "object" || Array.isArray(D.list)) D.list = {};
  if (!D.by || typeof D.by !== "object" || Array.isArray(D.by)) D.by = {};
  const now = new Map();     // player.id -> Set(id ที่ยืนอยู่ตอนนี้)
  const code = new Map();    // player.id -> พื้นที่ที่ฝั่งผู้เล่นบอกล่าสุด
  const last = new Map();    // player.id -> { c, n } พื้นที่รอบก่อน (ต้องเหมือนกัน 2 รอบถึงนับ กันกระพริบตรงรอยต่อ)
  const who = new Map();     // player.id -> ตัวละครที่ใช้อยู่ (เพิ่งเลือกหรือสลับ = ส่งหมุดของตัวนั้น)
  const newAt = new Map();   // player.id -> เวลาที่เจอที่ใหม่ล่าสุด
  const flameOf = (c) => { const n = norm(bare(c)); return n ? FLAMES.find((f) => norm(bare(f.id)) === n || norm(f.en) === n) || null : null; };
  /** ชื่อแนะนำ: เตาของเกม › รายชื่อที่รู้จัก › แยกคำจากรหัส (ไทยยังไม่รู้ = ใส่อังกฤษไว้ก่อน) */
  function suggest(c) {
    const f = flameOf(c); if (f) return { th: f.name, en: f.en };
    const k = norm(bare(c)); if (own(TH, k)) return { th: TH[k][0], en: TH[k][1] };
    const en = clip(bare(c).replace(/_/g, " ").replace(/([a-z])([A-Z0-9])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").replace(/\s+/g, " "), 40) || c;
    return { th: en, en };
  }
  function seed() {
    if (Number(D.v) >= 1 || !FLAMES.length) return;
    for (const [id, ft, r] of SEED) {
      const f = FLAMES.find((y) => y.id === ft); if (!f || own(D.list, id)) continue;
      D.list[id] = { id, code: "", ft, th: f.name, en: f.en, st: "ok", paper: true, pin: true, x: f.x, y: f.y, z: f.z + 95, areaId: "Overland", r, by: "", at: Date.now() };
    }
    D.v = 1; save();
  }
  seed();
  const vals = () => Object.values(D.list);
  const get = (id) => (own(D.list, String(id)) ? D.list[String(id)] : null);
  const waiting = () => vals().filter((a) => a.st === "wait").length;
  const seenBy = (id) => Object.values(D.by).filter((l) => l.includes(id)).length;
  function visit(p, a) {
    const k = keyOf(p); if (!k) return false;
    const l = Array.isArray(D.by[k]) ? D.by[k] : (D.by[k] = []);
    if (l.includes(a.id)) return false;
    l.push(a.id); save(); return true;
  }
  /** หมุดของตัวละครนี้: เฉพาะที่อนุมัติแล้ว เปิดหมุด และเคยไปเจอ */
  function pinsOf(p) {
    const k = keyOf(p), l = k && Array.isArray(D.by[k]) ? D.by[k] : [];
    return l.map(get).filter((a) => a && a.st === "ok" && a.pin !== false && a.areaId === "Overland").map((a) => ({ id: a.id, x: a.x, y: a.y, z: a.z, n: a.en || a.th }));
  }
  const sent = new Map();    // player.id -> หมุดที่ส่งไปล่าสุด
  function pushPins(p, force) { const l = pinsOf(p), s = JSON.stringify(l); if (!force && sent.get(p.id) === s) return; sent.set(p.id, s); send(p, "pkwarp:pins", { list: l }); }
  /** เจอพื้นที่ของเกมที่ยังไม่มีในรายการ */
  function discover(p, c, at) {
    const f = flameOf(c), twin = f && vals().find((a) => a.ft === f.id && !a.code);
    if (twin) { twin.code = c; save(); return; }   // ที่เดียวกับจุดที่ตั้งไว้แล้ว = ผูกเข้าด้วยกัน ไม่ขึ้นสองใบ
    if (Date.now() - (newAt.get(p.id) || 0) < NEW_GAP || waiting() >= MAX_WAIT || vals().length >= MAX_ALL) return;
    newAt.set(p.id, Date.now());
    const s = suggest(c), a = { id: "a" + newId(), code: c, ft: f ? f.id : "", th: s.th, en: s.en, st: "wait", paper: true, pin: true, x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z), areaId: at.areaId, r: 0, by: nameOf(p), at: Date.now() };
    D.list[a.id] = a; save(); onWait();
  }
  const inR = (at, a, extra) => at.areaId === a.areaId && Math.hypot(at.x - a.x, at.y - a.y, at.z - a.z) <= a.r * 100 + (extra || 0);
  /** ทุก 1 วินาที: ใครเดินเข้าหรือออกจากที่ไหน */
  function tick() {
    for (const p of all()) {
      const k = keyOf(p); if (!k) continue;   // ยังไม่ได้เลือกตัวละคร
      if (who.get(p.id) !== k) { who.set(p.id, k); now.delete(p.id); last.delete(p.id); pushPins(p, true); }
      const at = posOf(p); if (!at) continue;
      const c = cleanCode(at.region) || code.get(p.id) || "", L = last.get(p.id);
      last.set(p.id, { c, n: L && L.c === c ? L.n + 1 : 1 });
      const firm = L && L.c === c, was = now.get(p.id) || new Set(), is = new Set();
      if (firm && c && !vals().some((a) => a.code === c)) discover(p, c, at);
      let ch = false;
      for (const a of vals()) {
        const here = a.r > 0 ? inR(at, a, was.has(a.id) ? OUT_CM : 0) : !!a.code && (firm ? a.code === c : was.has(a.id));
        if (!here) continue;
        is.add(a.id);
        if (visit(p, a)) ch = true;
      }
      now.set(p.id, is);
      // เดินเข้าพร้อมกันหลายที่ (จุดเล็กอยู่ในพื้นที่ใหญ่) = ขึ้นใบเดียว ที่เล็กสุด
      const fresh = [...is].filter((id) => !was.has(id)).map(get).filter((a) => a.st === "ok" && a.paper !== false).sort((a, b) => (a.r || 1e9) - (b.r || 1e9))[0];
      if (fresh) send(p, "pkwarp:area", { th: fresh.th, en: fresh.en });
      if (ch) pushPins(p);
    }
  }
  const pushAll = () => { for (const p of all()) if (sent.has(p.id)) pushPins(p); };
  function leave(p) { for (const m of [now, code, last, who, newAt, sent]) m.delete(p.id); }
  /** ผู้เล่นยืนอยู่ในที่นี้ไหม · null = ไม่มีที่นี้หรือยังไม่อนุมัติ */
  function isIn(p, id) { const a = get(id); if (!a || a.st !== "ok") return null; return !!(now.get(p.id) && now.get(p.id).has(a.id)); }

  // ---------- หน้าแอดมิน ----------
  const view = (dm) => vals().map((a) => ({ ...a, d: dm(a), n: seenBy(a.id) })).sort((a, b) => (b.st === "wait") - (a.st === "wait") || (a.st === "no") - (b.st === "no") || (a.st === "wait" ? b.at - a.at : String(a.th).localeCompare(String(b.th), "th")));
  const err = (m) => ({ error: m });
  const name = (a, p) => { if (p.th !== undefined) a.th = clip(p.th, 40) || a.th; if (p.en !== undefined) a.en = clip(p.en, 40); };
  const changed = () => { save(); pushAll(); onWait(); };
  const act = {
    arSet(actor, p) {
      const a = get(p.id); if (!a) return err("ไม่พบสถานที่นี้");
      name(a, p);
      if (p.st !== undefined && ["ok", "no"].includes(p.st)) a.st = p.st;
      if (p.paper !== undefined) a.paper = !!p.paper;
      if (p.pin !== undefined) a.pin = !!p.pin;
      if (p.r !== undefined) { const r = Math.round(num(p.r, 0, 500, a.r)); if (!r && !a.code) return err("จุดที่ปักเองต้องมีระยะอย่างน้อย 1 ม."); a.r = r; }
      if (p.here) { const at = posOf(actor); if (!at) return err("อ่านตำแหน่งไม่ได้"); Object.assign(a, { x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z), areaId: at.areaId }); }
      changed();
      return p.st === "ok" ? `อนุมัติ "${a.th}" แล้ว` : p.st === "no" ? `ไม่ใช้ "${a.th}" แล้ว · เปิดกลับได้ตลอด` : "บันทึกแล้ว";
    },
    arAdd(actor, p) {
      const at = posOf(actor), th = clip(p.th, 40); if (!at) return err("อ่านตำแหน่งไม่ได้"); if (!th) return err("ใส่ชื่อก่อน");
      if (vals().length >= MAX_ALL) return err(`จุดเต็ม (${MAX_ALL})`);
      const a = { id: "m" + newId(), code: "", ft: "", th, en: "", st: "ok", paper: true, pin: true, x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z), areaId: at.areaId, r: 25, by: nameOf(actor), at: Date.now() };
      D.list[a.id] = a; changed();
      return `เพิ่ม "${th}" แล้ว · ระยะ 25 ม.`;
    },
    arDel(actor, p) {
      const a = get(p.id); if (!a) return err("ไม่พบสถานที่นี้");
      if (a.code) return err("พื้นที่ของเกมลบไม่ได้ กด ไม่ใช้ แทน");
      delete D.list[a.id];
      for (const k of Object.keys(D.by)) if (D.by[k].includes(a.id)) D.by[k] = D.by[k].filter((id) => id !== a.id);
      changed();
      return `ลบ "${a.th}" แล้ว`;
    },
  };
  return {
    tick, leave, isIn, act, view, waiting, get, suggest, pushPins,
    region(p, v) { const c = cleanCode(v); if (c) code.set(p.id, c); else code.delete(p.id); },
    list: () => vals().filter((a) => a.st === "ok").map((a) => ({ id: a.id, name: a.th, en: a.en, x: a.x, y: a.y, z: a.z, r: a.r })),
    status(p) { const l = [...(now.get(p.id) || [])].map(get).filter(Boolean); return { total: vals().length, ok: vals().filter((a) => a.st === "ok").length, wait: waiting(), region: (last.get(p.id) || {}).c || "", here: l.map((a) => a.en || a.id), pins: pinsOf(p).length }; },
  };
}
module.exports = { makeAreas };
