// =====================================================================
// Portkey_Props (ฝั่งเซิร์ฟ) — 🧱 /hallblock หาตัวที่ขวางหลังเก็บโต๊ะ โดยลองเดินจริง (v1.19.0)
// พาแอดมินเดินตรงไปข้างหน้า → ติด = ให้เครื่องแอดมินอ่านของที่อยู่ตรงนั้น → ซ่อนผู้ต้องสงสัยทั้งหมดแล้วเดินใหม่
// → ผ่าน = ค่อยๆ คืนทีละกลุ่มจนเหลือเฉพาะตัวที่ขวางจริง → เก็บเข้าชุดโต๊ะ · ไม่ผ่าน = คืนหมดแล้วบอกว่าเจออะไร
// ของที่ซ่อนชั่วคราวจดลงไฟล์ (hold) ปิดกลางทาง เปิดใหม่ก็คืนให้
// v1.21.0 /findblock: ใช้ได้ทุกที่ ซ่อนเฉพาะตัวตรงหน้า เก็บเข้ารายการของเดิมในเกม (job.free)
// =====================================================================
const OWNER = "Portkey_Props:hallblock", GOAL = 300, PASS = 200, SPEED = 250;   // ซม. · ซม./วิ
const SETTLE_MS = 900, WALK_MS = 2900, ASK_MS = 10000, CAP_MS = 180000, MAX_CAND = 16;
const NEVER = /navoct|navm|levelbounds|culldist|virtualtexture|spatialaudio|spline|sound|audio|light|fog|decal|probe|camera|reverb|postprocess|sky/i;
const ROOM = /floor|wall|stair|column|pillar|ceil|door|window|arch|roof/i, ZONE = /trigger|vfx/i;
// /findblock นอกห้องโถง: โครงสร้างที่ห้ามแตะ (ซ่อนแล้วตก / ทะลุออกนอกแมพ) เว้นแต่ชื่อบอกว่าเป็นกระถาง
const BUILD = /balcony|bridge|airlock|dome|frame|pane|glass|grate|fence|rail|step|pond|terrain|landscape|cliff|rock|ladder|elevator|chamber|hill|stones|border|ground|water|lake|tower|building|exterior|interior|gate|foundation|platform/i, POT = /planter|plantingpot|plantpot/i;
const FREE_HALF = 1000, FREE_GAIN = 60, FREE_SLACK = 30;   // ซม. ใหญ่กว่า 20 ม. ไม่แตะ · หลังกระถางมักเป็นกำแพง จึงดูว่าเดินได้ไกลขึ้นแทนระยะตายตัว
const built = (s) => !POT.test(s) && (ROOM.test(s) || BUILD.test(s));

module.exports = function createProbe(o) {
  const { RES, clock, posOf, onlineById, say, send, api, KEY_RX, isOut, inHall, inZone, floorZ, cover, taken, takeVfx, keep, keepFree, hold, standUp } = o;
  let job = null;
  const call = (fn, k) => { try { return api()[fn](k); } catch (e) { console.warn(`[${RES}] hallblock ${fn} ${k}: ${e.message}`); return false; } };
  const clean = (s, n = 80) => String(s || "").replace(/[^\w\-]/g, "").slice(0, n) || "?";
  /** ให้ซ่อนชั่วคราวเฉพาะชุดนี้ ที่เหลือคืน */
  function only(list) {
    const want = new Set(list.map((c) => c.key));
    hold([...new Set([...job.on, ...want])]);
    for (const k of [...job.on]) if (!want.has(k)) { job.on.delete(k); if (!taken(k)) call("show", k); }
    for (const k of want) if (!job.on.has(k) && call("hide", k) !== false) job.on.add(k);
    hold([...job.on]);
  }
  function end(lines) {
    const p = onlineById(job.id);
    only([]);
    if (p) { try { p.stopMoving(OWNER); } catch { /* ไม่เป็นไร */ } for (const t of lines) say(p, t); }
    job = null;
  }
  function walk(p, phase) {
    job.phase = phase; job.step = "settle"; job.at = clock();
    const b = job.back; try { p.teleport(b.x, b.y, b.z, { yaw: b.yaw, snapToGround: true }); } catch (e) { console.warn(`[${RES}] hallblock teleport: ${e.message}`); }
  }
  function ask(p, step, yaw) { job.step = step; job.at = clock(); send(p, "pkprops:hblock", yaw === undefined ? {} : { yaw }); }

  /** คืนข้อความถ้าเริ่มไม่ได้ */
  function start(p, free = false) {
    if (job) return job.id === p.id ? "กำลังหาอยู่ รอสักครู่" : "แอดมินอีกคนกำลังหาอยู่";
    if (!api()) return "เซิร์ฟรุ่นนี้ซ่อนของในเกมไม่ได้";
    if (!free && !isOut()) return "เก็บโต๊ะก่อน แล้วไปยืนชิดจุดที่เดินผ่านไม่ได้ หันหน้าเข้าหา พิมพ์ /hallblock";
    if (!free && !inHall(p)) return "ไปยืนในห้องโถงใหญ่ก่อน";
    if (typeof p.moveTo !== "function") return "เซิร์ฟรุ่นนี้สั่งให้ตัวละครเดินไม่ได้";
    job = { free, id: p.id, t0: clock(), on: new Set(), cands: [], hits: [], hid: 0, err: "" };
    standUp(p); ask(p, "ask1"); return "";
  }
  /** นอกห้องโถง: ไม่ใช่โครงสร้าง ไม่ใหญ่เกิน · ตัวที่เส้นชนตรงๆ มาก่อน แล้วชิ้นเล็กก่อน */
  function pickFree(hits) {
    const out = new Map();
    for (const h of hits) {
      const { key, label, n } = h;
      if (!KEY_RX.test(key) || out.has(key) || taken(key) || h.hidden || NEVER.test(label)) continue;
      if (h.type === "pack" ? !h.kit.length || h.kit.some(built) : built(label)) continue;
      if (h.type !== "pack" && (n[3] > FREE_HALF || n[4] > FREE_HALF || n[5] > FREE_HALF)) continue;
      out.set(key, { key, label, n, rank: (h.near ? 0 : 2) - Math.max(n[3], n[4]) / FREE_HALF });
    }
    return [...out.values()].sort((a, b) => b.rank - a.rank).slice(0, MAX_CAND);
  }
  function pick(hits) {
    const out = new Map();
    for (const c of takeVfx()) out.set(c.key, { ...c, rank: 1 });   // ที่รุ่นก่อนเก็บไว้ลองดู เอามาพิสูจน์ใหม่
    for (const h of hits) {
      const { key, label, n } = h, zone = ZONE.test(label), cov = cover(n[0], n[1], n[3], n[4]);
      if (!KEY_RX.test(key) || out.has(key) || taken(key) || h.hidden || NEVER.test(label)) continue;
      if (h.type === "pack" ? !h.kit.length || h.kit.some((m) => ROOM.test(m)) : ROOM.test(label)) continue;
      const vfx = /vfx/i.test(label) && !h.near;
      if (!vfx && !inZone(n[0], n[1], zone ? floorZ() : n[2])) continue;
      if (!vfx && h.type !== "pack" && (n[3] > 1000 || n[4] > 1000) && cov < 0.5) continue;
      if (!zone && n[5] > 300) continue;
      out.set(key, { key, label, n, cov, rank: (h.near ? 0 : 2) + cov });
    }
    return [...out.values()].sort((a, b) => b.rank - a.rank).slice(0, MAX_CAND);
  }
  /** ของที่เครื่องแอดมินอ่านเจอ */
  function answer(p, d) {
    if (!job || job.id !== p.id || !d || (job.step !== "ask1" && job.step !== "ask2")) return;
    if (job.step === "ask1") {
      const at = posOf(p), yaw = Number(d.yaw); if (!at || d.yaw === null || !Number.isFinite(yaw)) return end(["อ่านตำแหน่งไม่ได้ ลองใหม่อีกครั้ง"]);
      job.back = { x: at.x, y: at.y, z: at.z, yaw }; job.dir = [Math.cos(yaw * Math.PI / 180), Math.sin(yaw * Math.PI / 180)];
      say(p, "กำลังหาตัวขวาง ตัวละครจะเดินเองหลายรอบ ไม่เกิน 3 นาที"); return walk(p, "base");
    }
    job.hits = (Array.isArray(d.hits) ? d.hits : []).filter((h) => h && typeof h === "object").slice(0, 40).map((h) => ({ key: String(h.key || ""), label: clean(h.label), type: clean(h.type, 20), near: !!h.near, hidden: !!h.hidden, ent: clean(h.ent, 20), h: Math.round(Number(h.h) || 0), kit: (Array.isArray(h.kit) ? h.kit : []).slice(0, 60).map((m) => clean(m)), n: [h.x, h.y, h.z, h.ex, h.ey, h.ez].map((v) => Number(v) || 0) }));
    job.hid = Math.max(0, Math.round(Number(d.hid) || 0)); job.err = String(d.err || "").replace(/[^\w .:\-]/g, "").slice(0, 120);
    job.cands = job.free ? pickFree(job.hits) : pick(job.hits);
    if (!job.cands.length) return end(report("ไม่มีตัวไหนตรงหน้าที่ซ่อนได้"));
    only(job.cands); walk(p, "all");
  }
  function report(head) {
    const out = [`หาตัวขวางไม่สำเร็จ · ${head}`], names = (l) => [...new Set(l)].join(", ");
    for (const h of job.hits.filter((x) => !x.near).slice(0, 9)) out.push(`${h.label} (${h.type} ${Math.round(h.n[3] / 50)}×${Math.round(h.n[4] / 50)} ม. สูง ${h.h} ซม.)${h.hidden || taken(h.key) ? " · ซ่อนแล้วแต่ยังขวาง" : !h.key ? " · เกมไม่ให้ซ่อน" : ""}`);
    if (job.cands.length) out.push(`ลองซ่อนแล้วไม่ช่วย: ${names(job.cands.map((c) => c.label)).slice(0, 300)}`);
    out.push(`ของที่ซ่อนแล้วแถวนี้ ${job.hid} ชิ้น${job.err ? ` · เกมแจ้งว่า: ${job.err}` : ""}`);
    return out;
  }
  const without = () => job.need.filter((_, i) => i < job.i || i >= job.i + job.chunk);
  function cut(p) {
    while (job.need.length > 1) {
      if (job.i >= job.need.length) { if (job.chunk === 1) break; job.chunk = Math.ceil(job.chunk / 2); job.i = 0; }
      if (job.chunk < job.need.length) { only(without()); return walk(p, "cut"); }
      job.chunk = Math.ceil(job.need.length / 2);
    }
    const found = job.need, names = [...new Set(found.map((c) => c.label))].join(", ");
    only([]);   // เลิกแบบชั่วคราว แล้วเก็บเข้าชุดโต๊ะจริง
    if (job.free) {
      const n = keepFree(p, found);
      return end([n ? `เจอตัวขวางแล้ว: ${names} · ซ่อนให้แล้ว ลองเดินดู` : `เจอตัวขวางแล้ว: ${names} · แต่ซ่อนไม่ได้`, ...(n ? ["คืนได้ที่ ADMIN › พร็อพ › 🪄 ของในเกม · จุดอื่นที่ยังติด ไปยืนตรงนั้นแล้วพิมพ์ /findblock"] : [])]);
    }
    const n = keep(p, found);
    end(n ? [`เจอตัวขวางแล้ว: ${names} · เก็บเข้าชุดโต๊ะให้แล้ว`, "กำลังหาแบบเดียวกันที่โต๊ะตัวอื่น"] : [`เจอตัวขวางแล้ว: ${names} · แต่เก็บไม่ได้`]);
  }
  function result(p, far) {
    let ok = far >= PASS;
    if (job.free) {
      if (job.phase === "base") job.far0 = Math.max(0, far);
      else if (job.phase === "all") { ok = far >= Math.min(PASS, job.far0 + FREE_GAIN); job.pass = Math.min(PASS, Math.max(job.far0 + FREE_GAIN, far - FREE_SLACK)); }
      else ok = far >= job.pass;
    }
    if (job.phase === "base") return ok ? end(["เดินไปข้างหน้า 2 ม. ได้ ไม่มีอะไรขวาง · ยืนให้ชิดจุดที่ติด หันหน้าเข้าหา แล้วลองใหม่"]) : ask(p, "ask2", job.back.yaw);
    if (job.phase === "all") { if (!ok) return end(report("ซ่อนทุกตัวที่ซ่อนได้แล้วยังเดินไม่ผ่าน")); job.need = job.cands; job.i = 0; job.chunk = Math.ceil(job.need.length / 2); return cut(p); }
    if (ok) job.need = without(); else job.i += job.chunk;
    cut(p);
  }
  function tick(now = clock()) {
    if (!job) return;
    const p = onlineById(job.id), past = now - job.at;
    if (!p) return end([]);
    if (!job.free && !isOut()) return end(["หยุดหาแล้ว เพราะโต๊ะถูกคืน"]);
    if (now - job.t0 > CAP_MS) return end(["ใช้เวลานานเกินไป หยุดหาแล้ว ลองใหม่อีกครั้ง"]);
    if (job.step === "ask1" || job.step === "ask2") { if (past >= ASK_MS) end(["เกมไม่ตอบ ออกเกมแล้วเข้าใหม่ แล้วลองอีกครั้ง"]); return; }
    const b = job.back;
    if (job.step === "settle") {
      if (past < SETTLE_MS) return;
      let ok = false; try { ok = p.moveTo(b.x + job.dir[0] * GOAL, b.y + job.dir[1] * GOAL, b.z, { owner: OWNER, path: "direct", speed: SPEED, acceptRadius: 50, ttlMs: WALK_MS }); } catch (e) { console.warn(`[${RES}] hallblock walk: ${e.message}`); }
      if (ok === false) return end(["ตัวละครเดินตอนนี้ไม่ได้ ลุกขึ้นยืน ลงจากไม้กวาด แล้วลองใหม่"]);
      job.step = "walk"; job.at = now; return;
    }
    if (past < WALK_MS) return;
    const at = posOf(p); if (!at) return end(["อ่านตำแหน่งไม่ได้ ลองใหม่อีกครั้ง"]);
    result(p, (at.x - b.x) * job.dir[0] + (at.y - b.y) * job.dir[1]);
  }
  return { start, answer, tick, busy: (id) => !!job && job.id === id, leave: (id) => { if (job && job.id === id) end([]); }, stop: () => { if (job) end([]); } };
};
