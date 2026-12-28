// =====================================================================
// Portkey_Book  v1.4.0  ⚔️ ตัวคุมการดวล 1 คู่ (เรียกจาก server/main.js)
//   ทั้งคู่กด F › นับ 3-2-1 › ชนะ 2 ใน 3 (แพ้ = คุกเข่า ไม่ตาย) › เสมอ 1:1 = ลำแสงชนกัน กด F รัวๆ
//   ใช้ของ ArcaneMP: Pvp.setPair / pvpDefeat / WandLink / World.setDuelingTable
//   ทุกอย่างเดินด้วย tick() ทุก 250 ms · จบแล้วคืนค่าดาเมจ การฟื้นเลือด และกติกา PvP เดิมเสมอ
// =====================================================================
"use strict";
module.exports = function createDuel(h) {
  const { RES, send, nameOf, posOf } = h;
  const ASK_MS = 45000, FIGHT_MS = 180000, REST_MS = 5000, LINK_WAIT_MS = 10000, LINK_MS = 20000, FAR = 6000;
  const PUSH = 0.02, MASH_PER_SEC = 14;
  const matches = new Map();   // player.id -> คู่ที่กำลังดวล (ทั้งสองคนชี้ตัวเดียวกัน)
  let timer = null, oldCurses = null, table = "game";

  const pvp = () => (typeof Pvp !== "undefined" && Pvp && typeof Pvp.setPair === "function" ? Pvp : null);
  const quiet = (what, fn) => { try { return fn(); } catch (e) { console.warn(`[${RES}] duel ${what}: ${e && e.message}`); return undefined; } };
  const call = (p, fn, ...a) => (p && typeof p[fn] === "function" ? quiet(fn, () => p[fn](...a)) : undefined);
  const list = () => [...new Set(matches.values())];
  const sideOf = (m, p) => (m.p[0].id === p.id ? 0 : 1);
  const dist = (a, b) => { const x = posOf(a), y = posOf(b); return x && y && x.world === y.world ? Math.hypot(x.x - y.x, x.y - y.y, x.z - y.z) : Infinity; };

  function why() {
    const P = pvp(); if (!P) return "ArcaneMP รุ่นนี้ยังไม่มีระบบดวล";
    const r = quiet("getRules", () => P.getRules()); if (r && r.enabled === false) return "เซิร์ฟปิด PvP ทั้งหมดอยู่";
    return "";
  }
  // v1.5.0 เสียงแพ้ชนะของตัวเกม ได้ยินเฉพาะสองคนที่ดวล
  const ring = (m, w) => { if (h.sound) m.p.forEach((p, i) => { if (p.connected !== false) quiet("sound", () => h.sound(p, i === w)); }); };
  function setTable(v) {
    if (typeof World === "undefined" || !World || typeof World.setDuelingTable !== "function") return false;
    if (quiet("table", () => World.setDuelingTable(v)) !== true) return false;
    table = v; return true;
  }
  // ---- ส่งหน้าจอ ----
  const view = (m, i, op, x) => send(m.p[i], "pkbook:duel", { op, vs: nameOf(m.p[1 - i]), me: m.score[i], foe: m.score[1 - i], round: m.round, test: m.test, ...x });
  const both = (m, op, f) => { for (const i of [0, 1]) view(m, i, op, typeof f === "function" ? f(i) : f); };
  const phase = (m, name, ms) => { m.phase = name; m.until = Date.now() + ms; if (m.onState) quiet("state", () => m.onState(m)); };

  /** เริ่มคู่ใหม่ · o: { test, linkOnly, onState(m), onEnd(m, ผู้ชนะ 0/1/null, เหตุผล) คืน [ข้อความ, ข้อความ] } */
  function start(a, b, o = {}) {
    const e = why(); if (e) return e;
    if (!a || !b || a.id === b.id) return "ต้องเลือกนักเรียน 2 คน";
    for (const p of [a, b]) {
      if (matches.has(p.id)) return `${nameOf(p)} กำลังดวลอยู่`;
      if (call(p, "isDead")) return `${nameOf(p)} หมดสติอยู่`;
    }
    if (dist(a, b) > FAR) return "สองคนนี้อยู่ไกลกันเกินไป";
    if (o.linkOnly && typeof WandLink === "undefined") return "ArcaneMP รุ่นนี้ยังไม่มีลำแสงชนกัน";
    const m = { p: [a, b], ok: [false, false], score: [0, 0], round: 0, link: null, linkAt: 0, mash: [{ t: 0, n: 0 }, { t: 0, n: 0 }], saved: null, test: !!o.test, linkOnly: !!o.linkOnly, onState: o.onState, onEnd: o.onEnd };
    matches.set(a.id, m); matches.set(b.id, m);
    if (!timer) timer = setInterval(() => { try { tick(); } catch (x) { console.warn(`[${RES}] duel tick: ${x && x.message}`); } }, 250);
    phase(m, "ask", ASK_MS); both(m, "ask", { left: ASK_MS });
    return null;
  }
  function onClient(p, d) {
    const m = matches.get(p.id); if (!m) return;
    const i = sideOf(m, p);
    if (m.phase === "ask") {
      if (d.ev === "no") return finish(m, null, `${nameOf(p)} ยังไม่พร้อม`);
      if (d.ev !== "ready" || m.ok[i]) return;
      m.ok[i] = true;
      if (m.ok[1 - i]) begin(m); else { view(m, i, "wait"); if (m.onState) m.onState(m); }
    } else if (d.ev === "mash" && m.phase === "link" && m.linkAt) {
      // จำกัดจำนวนครั้งต่อวินาที (กันโปรแกรมกดแทน)
      const now = Date.now(), k = m.mash[i], room = Math.floor(((now - k.t) / 1000) * MASH_PER_SEC);
      const n = Math.min(Math.max(0, Math.floor(Number(d.n) || 0)), room, MASH_PER_SEC); if (n < 1) return;
      k.t = now; k.n += n;
      quiet("push", () => m.link.push(p, PUSH * n * (1 + (now - m.linkAt) / 10000)));
      checkLink(m);
    }
  }
  function begin(m) {
    if (oldCurses === null) { const r = quiet("getRules", () => pvp().getRules()); oldCurses = (r && r.curses) || "on"; quiet("curses", () => pvp().configure({ curses: "off" })); }
    const max = m.p.map((p) => Number(p.maxHealth) || 0), low = Math.min(...max);
    // เลเวลไม่ช่วย: ดาเมจเท่ากัน และเลือดมากกว่าก็โดนแรงกว่าตามส่วน
    m.saved = m.p.map((p) => ({ g: Number(p.damageGivenMultiplier), t: Number(p.damageTakenMultiplier) }));
    m.p.forEach((p, i) => { call(p, "setDamageGivenMultiplier", 1); call(p, "setDamageTakenMultiplier", low > 0 ? max[i] / low : 1); });
    if (m.linkOnly) { m.round = 3; linkRound(m); } else nextRound(m);
  }
  function heal(m) { for (const p of m.p) { call(p, "endKneel"); call(p, "setHealth", "max"); call(p, "setHealthRecovery", false); } }
  function nextRound(m) {
    m.round++;
    if (m.score[0] === 1 && m.score[1] === 1 && !m.noLink) return linkRound(m);
    heal(m); m.n = 3; phase(m, "count", 3000); both(m, "count", { n: 3 });
    return undefined;
  }
  function setPair(m, on) { return quiet("setPair", () => pvp().setPair(m.p[0], m.p[1], on ? { hostile: true, aim: "lock", defeat: "kneel" } : null)); }
  function fight(m) {
    if (setPair(m, true) !== true) return finish(m, null, "เกมไม่ยอมเปิดการดวลของคู่นี้");
    phase(m, "fight", FIGHT_MS); both(m, "fight", { left: FIGHT_MS });
    return undefined;
  }
  function roundWon(m, i) {
    setPair(m, false); m.score[i]++;
    both(m, "round", (k) => ({ win: k === i })); ring(m, i);
    phase(m, "rest", REST_MS);
  }
  function linkRound(m) {
    heal(m);
    if (typeof WandLink === "undefined") { m.noLink = true; m.round--; return nextRound(m); }
    m.link = null; m.linkAt = 0; phase(m, "link", LINK_WAIT_MS); both(m, "link", { on: false });
    return undefined;
  }
  function checkLink(m, final) {
    const r = Number(m.link.ratio); let w = r >= 0.96 ? 0 : r <= 0.04 ? 1 : null;
    if (w === null && final) w = r > 0.5 ? 0 : r < 0.5 ? 1 : m.mash[0].n !== m.mash[1].n ? (m.mash[0].n > m.mash[1].n ? 0 : 1) : Math.random() < 0.5 ? 0 : 1;
    if (w === null) return;
    const l = m.link; m.link = null; quiet("link end", () => l.end(m.p[w])); roundWon(m, w);
  }
  function linkTick(m, now) {
    if (!m.link) {
      try { m.link = WandLink.start(m.p[0], m.p[1], { maxDistance: 4000 }); m.until = now + LINK_WAIT_MS; }
      catch (e) {
        if (now < m.until) { if (!m.told) { m.told = true; both(m, "link", { on: false, far: true }); } return; }
        console.warn(`[${RES}] duel link: ${e && e.message}`);
        if (m.linkOnly) { finish(m, null, "เปิดลำแสงไม่ได้ ยืนห่างกัน 2-40 เมตรแล้วลองใหม่"); return; }
        m.noLink = true; m.round--; nextRound(m);   // เปิดลำแสงไม่ได้ = ตัดสินด้วยยกปกติ
      }
      return;
    }
    if (!m.linkAt) {
      if (m.link.connected) { m.linkAt = now; m.until = now + LINK_MS; for (const k of m.mash) { k.t = now; k.n = 0; } both(m, "link", { on: true, ratio: 0.5, left: LINK_MS }); }
      else if (now >= m.until) finish(m, null, "ลำแสงไม่เชื่อมกัน");
      return;
    }
    if (now >= m.until) { checkLink(m, true); return; }
    const r = Number(m.link.ratio) || 0; both(m, "link", (i) => ({ on: true, ratio: i ? 1 - r : r, left: m.until - now }));
  }
  function tick() {
    const now = Date.now();
    for (const m of list()) {
      const gone = m.p.findIndex((p) => p.connected === false);
      if (gone >= 0) { finish(m, null, `${nameOf(m.p[gone])} หลุดจากเกม`); continue; }
      // อ่านตำแหน่งไม่ได้แวบเดียวไม่นับ ต้องไกลกันต่อเนื่อง 2 วิ
      if (dist(m.p[0], m.p[1]) > FAR) { m.farAt = m.farAt || now; if (now - m.farAt >= 2000) { finish(m, null, "อยู่ไกลกันเกินไป"); continue; } } else m.farAt = 0;
      if (m.phase === "ask") { if (now >= m.until) finish(m, null, "ไม่ได้กดพร้อมทั้งคู่"); continue; }
      if (m.phase === "count") { const n = Math.ceil((m.until - now) / 1000); if (n <= 0) fight(m); else if (n < m.n) { m.n = n; both(m, "count", { n }); } continue; }
      if (m.phase === "fight") {
        if (now - (m.rec || 0) >= 1000) { m.rec = now; for (const p of m.p) call(p, "setHealthRecovery", false); }   // HUD อาจเปิดกลับ
        if (now < m.until) continue;
        const v = m.p.map((p) => { const x = quiet("vitals", () => pvp().getVitals(p.id)); return x && x.max > 0 ? x.hp / x.max : 1; });
        if (v[0] === v[1]) m.until = now + 15000; else roundWon(m, v[0] > v[1] ? 0 : 1);   // หมดเวลา: เลือดเหลือมากกว่าชนะ
        continue;
      }
      if (m.phase === "rest") { if (now < m.until) continue; const w = m.linkOnly ? (m.score[0] ? 0 : 1) : m.score.indexOf(2); if (w >= 0) finish(m, w, ""); else nextRound(m); continue; }
      if (m.phase === "link") linkTick(m, now);
    }
  }
  /** จบคู่ (w = 0/1 ผู้ชนะ · null = ยกเลิก) */
  function finish(m, w, reason) {
    if (matches.get(m.p[0].id) !== m) return;
    for (const p of m.p) matches.delete(p.id);
    m.phase = "end";
    if (m.link) { const l = m.link; m.link = null; quiet("link cancel", () => l.end(null)); }
    if (m.saved) {
      setPair(m, false);
      m.p.forEach((p, i) => {
        if (p.connected === false) return;
        const s = m.saved[i]; call(p, "endKneel"); call(p, "setHealth", "max"); call(p, "setHealthRecovery", true);
        call(p, "setDamageGivenMultiplier", Number.isFinite(s.g) ? s.g : 1); call(p, "setDamageTakenMultiplier", Number.isFinite(s.t) ? s.t : 1);
      });
    }
    if (!matches.size) {
      if (timer) { clearInterval(timer); timer = null; }
      if (oldCurses !== null) { const c = oldCurses; oldCurses = null; quiet("curses", () => pvp().configure({ curses: c })); }
    }
    const t = (m.onEnd && quiet("end", () => m.onEnd(m, w, reason))) || [];
    both(m, "end", (i) => ({ win: w === null ? null : w === i, t: w === null ? reason : t[i] || "" }));
    if (w !== null) ring(m, w);
    if (w !== null && !m.test && h.log) quiet("log", () => h.log(m.p[w], m.p[1 - w], m.linkOnly ? "ลำแสงชนกัน" : `${m.score[w]}:${m.score[1 - w]}`));   // v1.9.0 Log ของเว็บ
  }
  function onDefeat(victim, killer) {
    const m = victim && killer && matches.get(victim.id);
    if (!m || m !== matches.get(killer.id) || m.phase !== "fight") return;
    roundWon(m, sideOf(m, killer));
  }
  /** ตายจริงระหว่างดวล (เช่น ตกจากที่สูง) = แพ้คู่นี้ */
  function onDied(p) {
    const m = p && matches.get(p.id); if (!m) return;
    if (m.phase === "fight") finish(m, 1 - sideOf(m, p), ""); else finish(m, null, `${nameOf(p)} หมดสติ`);
  }
  function onLinkEnded(link, winner, reason) {
    const m = list().find((x) => x.link && link && x.link.id === link.id); if (!m) return;   // เราสั่งจบเอง = link ถูกล้างก่อนแล้ว
    m.link = null; finish(m, null, reason === "playerLeft" ? "มีคนหลุดจากเกม" : "ลำแสงถูกยกเลิก");
  }
  const cancel = (p, reason) => { const m = p && matches.get(p.id); if (m) finish(m, null, reason); return !!m; };
  const stop = () => { for (const m of list()) finish(m, null, "ระบบดวลปิดชั่วคราว"); if (table !== "game") setTable("game"); };
  return { start, onClient, tick, onDefeat, onDied, onLinkEnded, cancel, stop, setTable, why, table: () => table, busy: (p) => !!(p && matches.has(p.id)), of: (p) => matches.get(p.id) || null };
};
