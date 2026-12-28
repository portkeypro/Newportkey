// =====================================================================
// Portkey_Book  v1.7.0  🎓 คาบเรียนในหน้า "การเรียน (อาจารย์)" (เรียกจาก server/main.js)
//   🪄 ภารกิจ "ฝึกวาดคาถา / Talent": อาจารย์กดเริ่มฝึก › นักเรียนที่ลงวิชาและอยู่ในห้องได้มินิเกม (Portkey_Skills 1.19.0+)
//      วาดผ่าน = ผ่านเลย / รออาจารย์อนุมัติ ตามที่ตั้งในภารกิจ · ยังไม่ได้ตราและคาถา (คาถาเข้าตอนได้ตราบทนั้น)
//   ⚔️ ภารกิจ "ดวลเวท": อาจารย์เปิดคาบ เวทีขึ้น › เลือกคู่ / สุ่มคู่ (ไฟแดงกระโดดบนหัว) · ตัวคุมคู่ดวลอยู่ใน server/duel.js
//   เวทีมีอันเดียวทั้งเซิร์ฟ = เปิดคาบดวลได้ทีละคาบ ดวลทีละคู่
// =====================================================================
"use strict";
module.exports = function createLesson(h) {
  const { RES, send, toast, nameOf, posOf, keyOf, recOf, playerByKey, onlineByKey, onlinePlayers, PL, QDB, settings, save, refreshTeach, skillsApi, regOf, lessonIds, lessonRec, goalOf, finishLesson, pushBook, duel } = h;
  const MAX_MS = 2 * 3600000, AWAY_MS = 5 * 60000, TABLE_RANGE = 3000, FX_RANGE = 4000;
  const draws = new Map();      // เลขตัวละครของอาจารย์ -> คาบวาดที่เปิดอยู่
  let dc = null, seq = 1;       // dc = คาบดวลที่เปิดอยู่ · seq = เลขคาบ / เลขเอฟเฟกต์

  const stamps = (r, sub) => Number(r && r.stamps && r.stamps[sub]) || 0;
  const recIn = (r, S) => (r && r.lq[`${S.sub}|${S.ch}|${S.qid}`]) || { c: 0, done: 0 };
  const near = (a, b, cm) => !!(a && b && a.world === b.world && Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) <= cm);
  /** อยู่ในห้อง = ใกล้อาจารย์ หรือใกล้จุดที่อาจารย์เปิดคาบ */
  function inRoom(S, p) { const x = posOf(p), T = playerByKey(S.tk), r = settings.classRadius * 100; return near(x, T && posOf(T), r) || near(x, S.at, r); }
  const questOf = (S) => { const q = QDB.list[S.qid]; return q && lessonIds(S.sub, S.ch).includes(q.id) && q.cond.type === S.type && (S.type !== "draw" || q.cond.v === S.v) ? q : null; };
  const late = (S, now) => { if (playerByKey(S.tk)) S.away = 0; else if (!S.away) S.away = now; return now - S.t > MAX_MS || (S.away && now - S.away > AWAY_MS); };

  /** นับผลของนักเรียน 1 คน แล้วบอกว่าต้องรออะไรต่อ */
  function count(S, key, q) {
    const r = PL[key], x = lessonRec(r, S.sub, S.ch, q.id), stamped = stamps(r, S.sub) >= S.ch, draw = q.cond.type === "draw";
    if (!x.done && !x.wait) {
      x.c = Math.min(goalOf(q), x.c + 1);
      if (x.c >= goalOf(q)) { if (q.cond.ok === "teacher") x.wait = Date.now(); else finishLesson(playerByKey(key), key, r, { sub: S.sub, ch: S.ch, q }); }
      save("players");
    }
    const p = playerByKey(key); if (p) pushBook(p);
    if (x.wait) return "ส่งให้อาจารย์ตรวจแล้ว รออนุมัติ";
    if (!x.done) return `นับแล้ว ${x.c}/${goalOf(q)} ครั้ง`;
    return stamped ? "ภารกิจผ่านแล้ว" : draw ? `จะได้${S.item.kind === "talent" ? " Talent" : "คาถา"}เมื่ออาจารย์ประทับตราบทที่ ${S.ch}` : `ภารกิจผ่านแล้ว รอตราประทับบทที่ ${S.ch}`;
  }

  // ------------------------------------------------------------------
  // 🪄 คาบวาด
  // ------------------------------------------------------------------
  const drawOf = (key) => { for (const S of draws.values()) if (S.stu[key] && !["out", "pass"].includes(S.stu[key].st)) return S; return null; };
  /** ติดอะไรถึงฝึกไม่ได้ (null = ฝึกได้) */
  function drawWhy(S, key, p) {
    if (!p) return "ออฟไลน์";
    if (key === S.tk) return "อาจารย์";
    if (regOf(key, p, S.sub) !== true) return "ยังไม่ได้ลงวิชานี้";
    if (!inRoom(S, p)) return "ไม่อยู่ในห้อง";
    const r = recOf(p); if (!r) return "ตัวละครยังโหลดไม่เสร็จ";
    if (stamps(r, S.sub) < S.ch - 1) return `ยังไม่ได้ตราบท ${S.ch - 1}`;
    const x = recIn(r, S); if (x.done) return "ผ่านแล้ว"; if (x.wait) return "รอตรวจ";
    const o = drawOf(key); if (o && o !== S) return "อยู่ในคาบอื่น";
    return duel.busy(p) ? "กำลังดวลอยู่" : null;
  }
  function invite(S, key, state) {
    const p = playerByKey(key), s = skillsApi(), x = S.stu[key], q = questOf(S); if (!p || !s || !q) return false;
    const e = s.lessonOpen(p, { kind: S.item.kind, key: S.item.key, state, give: false, chase: settings.cls.chase[q.cond.lv] || settings.cls.chase.normal,
      sub: `อาจารย์เปิดฝึก${S.item.kind === "talent" ? " Talent" : "คาถา"} · วิชา${S.sub} บทที่ ${S.ch}` }, (ev, d) => onDraw(S, key, ev, d));
    x.st = e ? "err" : "wait"; x.err = e || ""; return !e;
  }
  function onDraw(S, key, ev, d) {
    const x = S.stu[key]; if (!x || draws.get(S.tk) !== S) return null;
    if (ev === "start") { x.st = "run"; x.tries++; }
    else if (ev === "later" || ev === "fail" || ev === "left") x.st = ev;
    else if (ev === "err") { x.st = "err"; x.err = String((d && d.reason) || "").slice(0, 80); }
    else if (ev === "pass") {
      const q = questOf(S); if (!q || !PL[key]) return null;
      x.st = "pass"; const t = count(S, key, q); refreshTeach(); return { t };
    }
    refreshTeach(); return null;
  }
  /** คนที่เข้าห้องมาใหม่ได้มินิเกมเอง */
  function drawJoin(S) {
    let n = 0;
    for (const [key, p] of Object.entries(onlineByKey())) {
      const x = S.stu[key]; if (x && !["out", "left"].includes(x.st)) continue;
      if (drawWhy(S, key, p)) continue;
      S.stu[key] = { tries: x ? x.tries : 0, st: "wait", err: "" }; if (invite(S, key, x && x.st === "left" ? "later" : undefined)) n++;
    }
    return n;
  }
  function drawEnd(S, msg) {
    if (draws.get(S.tk) !== S) return; draws.delete(S.tk);
    const s = skillsApi(); for (const [k, x] of Object.entries(S.stu)) { const p = playerByKey(k); if (p && s && !["pass", "out", "left"].includes(x.st)) s.lessonClose(p, msg || "🎓 อาจารย์ปิดการฝึกแล้ว"); }
    refreshTeach();
  }
  function drawStart(actor, by, sub, ch, q) {
    const k = keyOf(actor), s = skillsApi(); if (!k) return "ตัวละครยังโหลดไม่เสร็จ";
    if (!s) return "ต้องเปิด Portkey_Skills 1.19.0 ขึ้นไปก่อน";
    if (draws.has(k) || (dc && dc.tk === k)) return "คุณมีคาบที่เปิดอยู่แล้ว จบคาบเดิมก่อน";
    const it = h.items().find((x) => `${x.kind}:${x.key}` === q.cond.v); if (!it) return "ไม่พบคาถานี้ในระบบสกิล";
    const S = { id: seq++, type: "draw", v: q.cond.v, item: { kind: it.kind, key: it.key, en: it.en }, tk: k, by, sub, ch, qid: q.id, t: Date.now(), at: posOf(actor), away: 0, stu: {} };
    draws.set(k, S); const n = drawJoin(S); refreshTeach();
    toast(actor, n ? `🪄 เริ่มฝึก ${it.en} แล้ว ส่งให้นักเรียน ${n} คน` : `🪄 เริ่มฝึก ${it.en} แล้ว ยังไม่มีนักเรียนที่ฝึกได้ในห้อง ใครเดินเข้ามาจะได้เอง`);
    return null;
  }
  const DRAW_ST = { wait: "ยังไม่กดเข้าฝึก", later: "ไว้ก่อน", run: "กำลังวาด", fail: "ยังไม่ผ่าน", left: "หลุดจากเกม", err: "เปิดมินิเกมไม่ได้", out: "ออกจากห้อง" };
  /** สถานะสดของนักเรียนคนนี้ในภารกิจนี้ ("" = ไม่ได้อยู่ในคาบ) */
  function liveText(key, qid, sub, ch) {
    for (const S of draws.values()) {
      const x = S.qid === qid && S.sub === sub && S.ch === ch && S.stu[key]; if (!x || x.st === "pass") continue;
      return x.st === "run" ? `${DRAW_ST.run} ครั้งที่ ${x.tries}` : DRAW_ST[x.st] + (x.err ? ` (${x.err})` : "");
    }
    return "";
  }

  // ------------------------------------------------------------------
  // ✨ เอฟเฟกต์สุ่มคู่บนหัว (ui/pair.html) ทุกคนในห้องเห็นพร้อมกัน
  // ------------------------------------------------------------------
  // วินาทีของแต่ละช่วงกระโดด รวม 10: 0-5 เร็ว · 5-8 ช้าลง · 8-10 ลุ้น
  const STEP = Array(19).fill(0.26).concat([0.33, 0.4, 0.48, 0.56, 0.64, 0.7, 0.9, 1.05]);
  let fx = null;   // { id, to: Set(player.id) }
  const any = (n, no) => { const a = Array.from({ length: n }, (_, i) => i).filter((i) => !no.includes(i)); return a.length ? a[Math.floor(Math.random() * a.length)] : 0; };
  /** ลำดับหัวที่ไฟ 2 ดวงไปอยู่ จบที่คู่ (a, b) พอดี และไม่ซ้อนหัวเดียวกัน */
  function plan(n, a, b, ms) {
    const sum = STEP.reduce((x, y) => x + y, 0), tt = [0]; for (const s of STEP) tt.push(tt[tt.length - 1] + (s / sum) * ms);
    const s = [[a, b]]; for (let i = 0; i < STEP.length; i++) { const [x, y] = s[0], u = n > 2 ? any(n, [x]) : y; s.unshift([u, n > 2 ? any(n, [y, u]) : x]); }
    return { tt: tt.map(Math.round), a: s.map((x) => x[0]), b: s.map((x) => x[1]) };
  }
  function fxSend(at, d) {
    if (!fx) return;
    for (const p of onlinePlayers()) { if (near(posOf(p), at, FX_RANGE)) fx.to.add(p.id); if (fx.to.has(p.id)) send(p, "pkbook:pair", { id: fx.id, ...d }); }
  }
  const fxOff = () => { if (fx) { fxSend(null, { op: "off" }); fx = null; } };
  function fxRoll(at, list, a, b, ms) { fxOff(); fx = { id: seq++, to: new Set() }; const L = list.slice(0, 40); fxSend(at, { op: "roll", ms, heads: L.map((p) => p.id), ...plan(L.length, L.indexOf(a), L.indexOf(b), ms), snd: settings.cls.snd.hop }); }
  function fxPair(at, a, b) { if (!fx) fx = { id: seq++, to: new Set() }; fxSend(at, { op: "pair", a: a.id, b: b.id, snd: settings.cls.snd.pick }); }

  // ------------------------------------------------------------------
  // ⚔️ คาบดวล
  // ------------------------------------------------------------------
  /** ยก / เก็บเวทีพร้อมเสียง (ดังรอบจุด at 30 เมตร) */
  function moveTable(v, at) {
    const same = duel.table() === v, ok = duel.setTable(v), S = settings.cls.snd;
    if (!ok || same || !at || !S.table) return ok;
    try { if (typeof Audio !== "undefined" && Audio && typeof Audio.playSoundAt === "function") Audio.playSoundAt(S.table, at.x, at.y, at.z, { range: TABLE_RANGE, duration: S.sec, virtualWorld: at.world }); }
    catch (e) { console.warn(`[${RES}] table sound: ${e && e.message}`); }
    return ok;
  }
  /** นักเรียนที่ลงวิชานี้และอยู่ในห้องตอนนี้ [[key, player]] */
  const room = (S) => Object.entries(onlineByKey()).filter(([k, p]) => k !== S.tk && regOf(k, p, S.sub) === true && inRoom(S, p));
  const stu = (S, k) => S.stu[k] || (S.stu[k] = { name: (PL[k] && PL[k].name) || "?", w: 0, l: 0 });
  const PH = { ask: "รอทั้งคู่กด F", count: "กำลังนับถอยหลัง", fight: "กำลังดวล", rest: "พักระหว่างยก", link: "ลำแสงชนกัน" };
  function duelWhy(S, key, p) {
    if (!p) return "ออฟไลน์";
    if (key === S.tk || regOf(key, p, S.sub) !== true) return "ยังไม่ได้ลงวิชานี้";
    if (!inRoom(S, p)) return "ไม่อยู่ในห้อง";
    if (!recOf(p)) return "ตัวละครยังโหลดไม่เสร็จ";
    return drawOf(key) ? "กำลังฝึกวาดคาถา" : null;
  }
  function pair(S, a, b) {
    const on = onlineByKey(), P = [on[a], on[b]], names = [stu(S, a).name, stu(S, b).name], q = questOf(S);
    const D = { a, b, names, m: null }; S.m = D;
    const e = duel.start(P[0], P[1], {
      onState: (m) => { D.m = m; if (m.phase === "count") fxOff(); refreshTeach(); },
      onEnd: (m, w, reason) => {
        if (S.m === D) S.m = null; fxOff();
        let t = [reason, reason]; const T = playerByKey(S.tk);
        if (w === null) { if (T) toast(T, `การดวลถูกยกเลิก: ${reason}`, false); }
        else {
          stu(S, w ? b : a).w++; stu(S, w ? a : b).l++;
          t = [a, b].map((k, i) => (!q || questOf(S) !== q ? "" : stamps(PL[k], S.sub) < S.ch - 1 ? `ยังไม่ได้ตราบท ${S.ch - 1} ครั้งนี้ไม่นับภารกิจ` : q.cond.win && i !== w ? "ภารกิจนี้ต้องชนะถึงจะนับ" : count(S, k, q)));
          const s = { w: names[w], l: names[1 - w], s: m.score[w] === 2 ? `2:${m.score[1 - w]}` : "อีกฝ่ายหมดสติ" }; S.res.push(s); if (S.res.length > 60) S.res.shift();
          for (const [k, p] of Object.entries(onlineByKey())) if (k !== a && k !== b && (k === S.tk || inRoom(S, p))) toast(p, `⚔️ ${s.w} ชนะ ${s.l} ${s.s}`);
        }
        refreshTeach(); return t;
      },
    });
    if (e) { S.m = null; fxOff(); } else fxPair(S.at, P[0], P[1]);
    refreshTeach(); return e;
  }
  const busyDuel = (S) => (S.m ? "มีคู่ที่กำลังดวลอยู่ รอให้จบก่อน" : S.roll ? "กำลังสุ่มคู่อยู่" : null);
  function duelPair(S, a, b) {
    const e = busyDuel(S); if (e) return e;
    if (!a || !b || a === b) return "เลือกนักเรียน 2 คน";
    const on = onlineByKey(); for (const k of [a, b]) { const w = duelWhy(S, k, on[k]); if (w) return `${(PL[k] && PL[k].name) || "นักเรียน"}: ${w}`; }
    return pair(S, a, b);
  }
  function duelRandom(S) {
    const e = busyDuel(S); if (e) return e;
    // คนที่ยังไม่ผ่านภารกิจ และดวลน้อยที่สุด ได้ก่อน
    const list = room(S).filter(([k, p]) => !duelWhy(S, k, p) && !(typeof p.isDead === "function" && p.isDead())).map(([k, p]) => { const x = recIn(PL[k], S), s = stu(S, k); return { k, p, d: x.done || x.wait ? 1 : 0, n: s.w + s.l, r: Math.random() }; }).sort((x, y) => x.d - y.d || x.n - y.n || x.r - y.r);
    if (list.length < 2) return "ต้องมีนักเรียนในห้องอย่างน้อย 2 คน";
    const [a, b] = list, ms = settings.cls.roll * 1000;
    if (list.length < 3 || ms <= 0) return pair(S, a.k, b.k);
    const R = S.roll = {};
    fxRoll(S.at, list.map((x) => x.p), a.p, b.p, ms); refreshTeach();
    setTimeout(() => {
      if (dc !== S || S.roll !== R) return; S.roll = null;
      const err = duelPair(S, a.k, b.k), T = playerByKey(S.tk);
      if (err) { fxOff(); refreshTeach(); if (T) toast(T, `${err} · กดสุ่มใหม่อีกครั้ง`, false); }
    }, ms);
    return null;
  }
  function duelStop(S) {
    if (S.roll) { S.roll = null; fxOff(); refreshTeach(); return null; }
    if (!S.m) return "ไม่มีคู่ที่กำลังดวล";
    duel.cancel(playerByKey(S.m.a) || playerByKey(S.m.b), "อาจารย์หยุดการดวล"); return null;
  }
  function duelOpen(actor, by, sub, ch, q) {
    const k = keyOf(actor); if (!k) return "ตัวละครยังโหลดไม่เสร็จ";
    if (draws.has(k)) return "คุณมีคาบที่เปิดอยู่แล้ว จบคาบเดิมก่อน";
    if (dc) return dc.tk === k ? "คุณเปิดคาบดวลอยู่แล้ว" : "มีคาบดวลของอาจารย์คนอื่นเปิดอยู่";
    const e = duel.why(); if (e) return e;
    dc = { id: seq++, type: "duel", tk: k, by, sub, ch, qid: q.id, t: Date.now(), at: posOf(actor), away: 0, stu: {}, res: [], m: null, roll: null };
    const ok = moveTable(q.cond.size === "short" ? "short" : "long", dc.at); refreshTeach();
    toast(actor, ok ? "⚔️ เปิดคาบดวลแล้ว เวทีกำลังขึ้น" : "เปิดคาบแล้ว แต่เกมไม่ยอมยกเวทีขึ้น ดวลบนพื้นได้ตามปกติ", ok);
    return null;
  }
  function duelEnd(msg) {
    const S = dc; if (!S) return;
    S.roll = null;
    if (S.m) duel.cancel(playerByKey(S.m.a) || playerByKey(S.m.b) || (S.m.m && S.m.m.p[0]), msg || "จบคาบแล้ว");
    fxOff(); dc = null; moveTable("game", S.at); refreshTeach();
  }
  function duelView(S, key) {
    const D = S.m;
    return {
      qid: S.qid, mine: S.tk === key, by: S.by, sub: S.sub, ch: S.ch, table: duel.table() !== "game", roll: !!S.roll,
      m: D ? { a: D.names[0], b: D.names[1], sa: D.m ? D.m.score[0] : 0, sb: D.m ? D.m.score[1] : 0, round: D.m ? D.m.round : 0, txt: PH[D.m ? D.m.phase : "ask"] || "" } : null,
      res: S.res.slice(-6).reverse(),
      stu: room(S).map(([k, p]) => { const s = stu(S, k), why = duelWhy(S, k, p), x = recIn(PL[k], S); return { key: k, name: nameOf(p), ok: !why, txt: why || (s.w + s.l ? `ชนะ ${s.w} แพ้ ${s.l}` : x.done ? "ผ่านแล้ว" : "ยังไม่ได้ดวล") }; }),
    };
  }

  // ------------------------------------------------------------------
  function tick() {
    const now = Date.now(), s = skillsApi();
    if (dc && (late(dc, now) || !questOf(dc))) duelEnd();
    for (const S of [...draws.values()]) {
      if (late(S, now) || !questOf(S)) { drawEnd(S); continue; }
      let ch = false;
      for (const [k, x] of Object.entries(S.stu)) {   // เดินออกจากห้อง = เก็บการ์ด (กำลังวาดอยู่ปล่อยให้จบ)
        const p = ["wait", "later", "fail", "err"].includes(x.st) && playerByKey(k);
        if (p && posOf(p) && !inRoom(S, p)) { x.st = "out"; ch = true; if (s) s.lessonClose(p); }
      }
      if (drawJoin(S) || ch) refreshTeach();
    }
  }
  return {
    draws, drawStart, drawEnd, liveText, tick, moveTable, duelOpen, duelPair, duelRandom, duelStop, duelEnd, duelView, fxOff, plan,
    duelCls: () => dc, drawOf: (key) => draws.get(key) || null,
    /** ภารกิจถูกลบ / แก้คาถา = ปิดคาบนั้น */
    check() { if (dc && !questOf(dc)) duelEnd("ภารกิจนี้ถูกเอาออกแล้ว"); for (const S of [...draws.values()]) if (!questOf(S)) drawEnd(S, "ภารกิจนี้ถูกเอาออกแล้ว"); },
    gone(key) { for (const S of draws.values()) { const x = S.stu[key]; if (x && !["pass", "out"].includes(x.st)) { x.st = "left"; refreshTeach(); } } },
    /** กลับเข้าเกม: คาบยังเปิดอยู่ = ได้การ์ดคืน */
    back() { for (const S of draws.values()) if (drawJoin(S)) refreshTeach(); },
    /** อาจารย์ให้วาดใหม่: อยู่ในคาบ = ได้มินิเกมทันที */
    redo(key, sub, ch, qid) { for (const S of draws.values()) if (S.qid === qid && S.sub === sub && S.ch === ch && S.stu[key]) { delete S.stu[key]; drawJoin(S); } },
    /** ระบบสกิลเปิดใหม่กลางคาบ */
    reinvite() { for (const S of draws.values()) for (const [k, x] of Object.entries(S.stu)) if (!["pass", "out", "left"].includes(x.st)) invite(S, k, "later"); },
    /** /pairtest: ดูเอฟเฟกต์สุ่มคู่กับคนที่อยู่ใกล้ (อยู่คนเดียวก็ดูได้) */
    fxTest(player) {
      if (dc) return "ตอนนี้มีคาบดวลจริงเปิดอยู่";
      const at = posOf(player); if (!at) return "หาตำแหน่งของคุณไม่ได้";
      const L = onlinePlayers().filter((p) => near(posOf(p), at, FX_RANGE)).sort(() => Math.random() - 0.5).slice(0, 40), a = L[0], b = L[1] || L[0], ms = Math.max(1, settings.cls.roll) * 1000;
      fxRoll(at, L, a, b, ms); const id = fx.id;
      setTimeout(() => { if (fx && fx.id === id) { fxPair(at, a, b); setTimeout(() => { if (fx && fx.id === id) fxOff(); }, 8000); } }, ms);
      return null;
    },
    stop() { for (const S of [...draws.values()]) drawEnd(S, "ระบบสมุดปิดชั่วคราว"); duelEnd("ระบบสมุดปิดชั่วคราว"); fxOff(); },
  };
};
