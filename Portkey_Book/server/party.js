// =====================================================================
// Portkey_Book v3.0.0: ภารกิจกลุ่ม (ต้องตั้งปาร์ตี้ใน sixski-party ก่อน)
// - หัวหน้ากด "เริ่มภารกิจ" = ล็อกรายชื่อ (เก็บเป็นเลขตัวละคร) ทุกข้อของสัปดาห์เริ่มนับพร้อมกัน
// - คนในปาร์ตี้ต้องเป็นชุดเดิมเท่านั้น มีคนหาย = หยุดนับ รอครบชุดเดิม 10 นาที · มีคนนอกรายชื่อเข้ามา = เริ่มใหม่
// - ทำเองอย่างน้อย 10% ของเป้าถึงได้รางวัล · รางวัลข้อละ 1 ครั้งต่อสัปดาห์ต่อตัวละคร
// - แบบพร้อมกัน (นั่งโต๊ะอาหาร / อยู่ในพื้นที่): นับนาทีเฉพาะตอนที่อยู่ครบทุกคน
// ข้อมูล: ST.runs = [{ round, keys, names, wait, q: { ภารกิจ: { c, done, h, seen, at } } }] · ตัวละคร pq = { w, got: { ภารกิจ: เวลา } }
// =====================================================================
"use strict";
const GRACE = 10 * 60000, SEEN = 90000, STEP = 45000;
const TOGETHER = ["dine", "online"];                                   // นับเป็นนาทีที่อยู่พร้อมกัน
const NOT_PARTY = ["manual", "give", "place", "stamp", "draw", "duel"];  // เงื่อนไขที่ใช้กับภารกิจกลุ่มไม่ได้

function makeParty(x) {
  const { ST, PL } = x;
  const runs = () => (Array.isArray(ST.runs) ? ST.runs : (ST.runs = []));
  const api = () => { const a = x.getApi("sixski-party"); return a && typeof a.partyOf === "function" ? a : null; };
  const needOf = (q) => Math.max(1, Math.ceil(x.goalOf(q) * 0.1));
  const together = (q) => TOGETHER.includes(q.cond.type);
  const fits = (q, n) => n >= (q.pmin || 2) && n <= (q.pmax || 4);
  /** ปาร์ตี้ตอนนี้ของผู้เล่น: { leader, players, keys } · key ว่าง = ตัวละครยังโหลดไม่เสร็จ */
  function partyOf(player) {
    const a = api(); if (!a) return null;
    let P = null; try { P = a.partyOf(player); } catch { return null; }
    if (!P || !Array.isArray(P.members)) return null;
    const all = x.onlinePlayers(), players = P.members.map((id) => all.find((p) => p.id === id)).filter(Boolean);
    return { leader: P.leader, players, keys: players.map((p) => x.keyOf(p)) };
  }
  const runOf = (key) => runs().find((r) => r.keys.includes(key)) || null;
  const same = (a, b) => a.length === b.length && a.every((k) => b.includes(k));
  const tell = (r, msg, ok) => { for (const k of r.keys) { const p = x.playerByKey(k); if (p) x.toast(p, msg, ok); } };
  const push = (r) => { for (const k of r.keys) { const p = x.playerByKey(k); if (p) x.pushBook(p); } };
  function end(r, why, msg) {
    const i = runs().indexOf(r); if (i < 0) return;
    runs().splice(i, 1);
    for (const [id, t] of Object.entries(r.q)) {
      const q = x.QDB.list[id];
      if (q && t.c > 0 && !t.done) x.addLog({ key: "", name: r.keys.map((k) => r.names[k]).join(", "), h: "", q: q.name, kind: "party", st: "fail", rw: "-", by: `${why} · ได้ ${t.c}/${x.goalOf(q)}` });
    }
    x.save("state");
    if (msg) tell(r, msg, false);
    push(r);
  }
  /** เทียบรายชื่อที่ล็อกไว้กับปาร์ตี้ตอนนี้ คืน true = ครบชุดเดิม นับได้ */
  function sync(r, now = Date.now()) {
    if (!api()) return false;   // ระบบปาร์ตี้ยังไม่เปิด: หยุดนับไว้ก่อน ยังไม่จับเวลา
    let full = false; const over = Object.values(r.q).every((t) => t.done);   // ทำครบทุกข้อแล้ว = แยกย้ายได้ ไม่ต้องรอใคร
    for (const k of r.keys) {
      const p = x.playerByKey(k), P = p ? partyOf(p) : null; if (!P) continue;
      if (P.keys.some((m) => m && !r.keys.includes(m))) { end(r, "เปลี่ยนคนในปาร์ตี้", over ? "" : "👥 คนในปาร์ตี้เปลี่ยน ภารกิจกลุ่มต้องเริ่มใหม่"); return false; }
      if (same(P.keys, r.keys)) full = true;
    }
    if (full) {
      if (r.wait) { r.wait = 0; x.save("state"); tell(r, "👥 ครบทุกคนแล้ว ภารกิจกลุ่มนับต่อ"); push(r); }
      return true;
    }
    if (over) end(r, "ทำครบแล้ว");
    else if (!r.wait) { r.wait = now + GRACE; x.save("state"); tell(r, "⏳ ปาร์ตี้ไม่ครบ ภารกิจกลุ่มหยุดรอ 10 นาที", false); push(r); }
    else if (now >= r.wait) end(r, "รอเพื่อนเกิน 10 นาที", "👥 รอครบ 10 นาทีแล้ว ภารกิจกลุ่มต้องเริ่มใหม่");
    return false;
  }
  function gotRec(rec) { const w = x.weekRound(); if (!rec.pq || rec.pq.w !== w) rec.pq = { w, got: {} }; return rec.pq.got; }
  function gotOf(rec, id) { return rec.pq && rec.pq.w === x.weekRound() && rec.pq.got ? Number(rec.pq.got[id]) || 0 : 0; }
  /** เริ่มไม่ได้เพราะอะไร ("" = เริ่มได้) */
  function why(player, P = partyOf(player)) {
    if (!api()) return "ระบบปาร์ตี้ยังไม่เปิด";
    if (!P || P.players.length < 2) return "ยังไม่มีปาร์ตี้";
    const n = P.players.length, qs = x.active();
    if (!qs.length) return "ยังไม่มีภารกิจกลุ่ม";
    if (!qs.some((q) => fits(q, n))) { const mx = Math.max(...qs.map((q) => q.pmax || 4)); return n > mx ? `ปาร์ตี้เกิน ${mx} คน` : `ต้องมีอย่างน้อย ${Math.min(...qs.map((q) => q.pmin || 2))} คน`; }
    if (P.keys.some((k) => !k)) return "รอเพื่อนโหลดตัวละคร";
    if (P.leader !== player.id) return "รอหัวหน้ากดเริ่ม";
    return "";
  }
  function start(player) {
    const P = partyOf(player), key = x.keyOf(player), e = why(player, P);
    if (e) { x.pushBook(player); return x.toast(player, `เริ่มไม่ได้: ${e}`, false); }
    const old = runOf(key); if (old && same(old.keys, P.keys)) return x.pushBook(player);
    for (const k of P.keys) { const r = runOf(k); if (r) end(r, "เริ่มกับปาร์ตี้ใหม่"); }
    const r = { round: x.weekRound(), keys: P.keys.slice(), names: {}, wait: 0, q: {} };
    P.players.forEach((p) => { x.recOf(p); r.names[x.keyOf(p)] = x.nameOf(p); });
    for (const q of x.active()) if (fits(q, r.keys.length)) r.q[q.id] = { c: 0, done: 0, h: {} };
    runs().push(r); x.save("state");
    tell(r, `👥 เริ่มภารกิจกลุ่มแล้ว: ${r.keys.map((k) => r.names[k]).join(" · ")}`);
    push(r);
  }
  function finish(r, q, t) {
    t.done = Date.now();
    const need = together(q) ? 0 : needOf(q);
    for (const k of r.keys) {
      const rec = PL[k], p = x.playerByKey(k); if (!rec) continue;
      const mine = Number(t.h[k]) || 0, got = gotRec(rec);
      if (got[q.id]) { if (p) x.toast(p, `✅ ภารกิจกลุ่มสำเร็จ: ${q.name} · สัปดาห์นี้คุณรับรางวัลไปแล้ว`); continue; }
      if (mine < need) { if (p) x.toast(p, `ภารกิจกลุ่ม ${q.name} สำเร็จ แต่คุณช่วยไม่ถึง ${need} ${x.unitOf(q)} จึงไม่ได้รางวัล`, false); continue; }
      got[q.id] = t.done;
      x.grant(k, q.rw, { ref: `party:${q.id}:${r.round}`, text: q.name }, { cap: true });
      x.addLog({ key: k, name: rec.name, h: rec.house, q: q.name, kind: "party", st: "done", rw: x.rwText(q.rw), by: `ระบบ · ปาร์ตี้ ${r.keys.length} คน` });
      x.doneLog(p, rec.name, k, q.name, "ภารกิจกลุ่ม", q.rw);
      if (p) x.toast(p, `✅ ภารกิจกลุ่มสำเร็จ: ${q.name}${q.rw.length ? ` · ได้ ${x.rwText(q.rw)}` : ""}`);
    }
    x.save("players");
  }
  /** ผู้เล่นทำอะไรสักอย่าง: ok(q) = ภารกิจนี้นับไหม · คืนจำนวนภารกิจที่ขยับ */
  function hit(player, n, ok) {
    const key = x.keyOf(player), r = key && runOf(key);
    if (!r || r.round !== x.weekRound()) return 0;
    const qs = x.active().filter((q) => r.q[q.id] && !r.q[q.id].done && ok(q));
    if (!qs.length || !sync(r)) return 0;
    const now = Date.now(); let moved = 0;
    for (const q of qs) {
      const t = r.q[q.id];
      if (together(q)) {
        if (!t.seen) t.seen = {};
        const wasOff = off(r, t, now).join();
        t.seen[key] = now;
        const miss = off(r, t, now);
        if (miss.join() !== wasOff) moved++;
        if (miss.length || now - (t.at || 0) < STEP) continue;
        t.at = now; t.c++; for (const k of r.keys) t.h[k] = (t.h[k] || 0) + 1;
      } else { t.c = Math.min(x.goalOf(q), t.c + n); t.h[key] = (t.h[key] || 0) + n; }
      moved++;
      if (t.c >= x.goalOf(q)) finish(r, q, t);
    }
    if (moved) { x.save("state"); push(r); }
    return moved;
  }
  /** แบบพร้อมกัน: ใครยังไม่อยู่ตรงนั้น */
  function off(r, t, now = Date.now()) { return r.keys.filter((k) => !(t.seen && now - (t.seen[k] || 0) < SEEN)); }
  function tick(now = Date.now()) {
    for (const r of runs().slice()) {
      if (r.round !== x.weekRound(now)) { end(r, "ขึ้นสัปดาห์ใหม่"); continue; }
      sync(r, now);
    }
  }
  /** เซิร์ฟเพิ่งเปิด: ปาร์ตี้หายหมดแล้ว ให้เวลารวมกลุ่มใหม่เต็ม 10 นาที */
  function boot() { for (const r of runs()) r.wait = 0; }
  /** ส่วนหัวของหน้าภารกิจกลุ่ม */
  function view(player, key) {
    const r = runOf(key), P = partyOf(player), now = Date.now();
    if (r) {
      const here = P ? P.keys : [key];
      return { on: true, who: r.keys.map((k) => r.names[k]), wait: r.keys.filter((k) => !here.includes(k)).map((k) => r.names[k]), left: r.wait ? Math.max(0, r.wait - now) : 0 };
    }
    return { on: false, n: P ? P.players.length : 0, why: why(player, P) };
  }
  /** ความคืบหน้า 1 ข้อของตัวละครนี้ */
  function questOf(key, rec, q) {
    const r = runOf(key), t = r && r.q[q.id], got = gotOf(rec, q.id), g = x.goalOf(q), size = `ทำได้ ${q.pmin || 2}-${q.pmax || 4} คน`;
    if (!t) return { c: got ? g : 0, done: got, note: r && !got ? size : "" };
    const o = { c: t.c, done: t.done, note: "" };
    if (t.done) return o;
    if (got) o.note = "สัปดาห์นี้รับแล้ว ช่วยเพื่อนได้";
    else if (!together(q)) { const need = needOf(q); o.note = `คุณทำแล้ว ${Math.min(Number(t.h[key]) || 0, need)}/${need}`; }
    if (together(q) && !r.wait) { const miss = off(r, t); if (miss.length && miss.length < r.keys.length) o.note = `หยุดเวลา รอ ${miss.map((k) => r.names[k]).join(", ")}`; }
    return o;
  }
  return { start, hit, tick, boot, view, questOf, runOf, partyOf, sync, end, runs, ok: () => !!api() };
}
module.exports = { makeParty, NOT_PARTY };
